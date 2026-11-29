// NEON CLASH — main loop and screen state machine.
// Screens: loading -> title -> select -> versus -> battle -> over.
// Online screens: title -> online-menu -> online-host / online-join
//   -> online-lobby -> versus -> battle -> over (rematch / back to lobby).
// Shot mode (?shot=fight|select|ultimate|ko) renders one frozen tableau
// for screenshots. Self-test mode (?selftest=1) runs scripted combat
// checks and reports SELFTEST PASS/FAIL in the console and page title.
import { FIGHTERS, RANDOM_CHAR, buffedFighter, fighterById, randomFighterId, resolveFighterId, resolveStageId, stageById } from './config.js';
import { Input } from './input.js';
import { Sound } from './audio.js';
import { createMatch, updateMatch } from './combat.js';
import { CPU } from './ai.js';
import { drawMatch, drawOnlineHost, drawOnlineJoin, drawOnlineLobby, drawOnlineMenu, drawOver, drawSelect, drawTitle, drawVersus, preloadAssets } from './render.js';
import { applyShot } from './shots.js';
import { Net } from './net.js';
import { createOnlineDriver } from './online.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const shotName = params.get('shot');
const shotSeed = Number(params.get('seed') || 1);
const selftest = params.get('selftest') === '1';

const input = new Input(canvas);
const sound = new Sound();
window.addEventListener('pointerdown', () => sound.unlock(), { once: false });
window.addEventListener('keydown', () => sound.unlock(), { once: false });

// Fullscreen toggle (DOM button #fsBtn in index.html, at the right end of
// the hint bar below the canvas, so it never covers game art). Button only — the F key is P1's first attack, so there is
// no keyboard shortcut. The button blurs itself after a click so later
// Enter/Space presses do not re-trigger it.
const fsBtn = document.getElementById('fsBtn');
function syncFsLabel() {
  if (fsBtn) fsBtn.textContent = document.fullscreenElement ? '⛶ EXIT FULLSCREEN' : '⛶ FULLSCREEN';
}
if (fsBtn) {
  fsBtn.addEventListener('click', () => {
    fsBtn.blur();
    try {
      if (document.fullscreenElement) {
        const p = document.exitFullscreen();
        if (p && p.catch) p.catch(() => {});
      } else if (document.documentElement.requestFullscreen) {
        const p = document.documentElement.requestFullscreen();
        if (p && p.catch) p.catch(() => {
          fsBtn.textContent = '⛶ UNAVAILABLE';
          setTimeout(syncFsLabel, 2000);
        });
      }
    } catch (e) { /* fullscreen not supported in this browser */ }
  });
  document.addEventListener('fullscreenchange', syncFsLabel);
  syncFsLabel();
}

// Empty input for the remote side (online only; never read for the local
// fighter, but keeps the shape updateMatch expects).
const EMPTY_IN = Object.freeze({
  left: false, right: false, jump: false, crouch: false,
  a1: false, a2: false, a3: false, ult: false,
});

const game = {
  screen: 'loading',
  ui: { mode: 'local', difficulty: 'normal' },
  sel: freshSel('local'),
  versus: null,
  versusT: 0,
  match: null,
  cpu: null,
  buttons: [],
  assetsReady: false,
  error: '',
  errorT: 0,
  // Online state. `online` is null outside the online flow; the driver
  // (netcode) only exists while a fight is running.
  lobby: null,
  online: null,
  rematchWaiting: false,
};
// Debug hook (also handy for the parent's verification runs).
window.__game = game;

function freshSel(mode) {
  return {
    mode, difficulty: 'normal', step: 1,
    cursor1: 'kaze', cursor2: 'kaze',
    pick1: null, pick2: null, stage: 'neon',
  };
}

function freshLobby() {
  return {
    cursor: 'kaze', joinCode: '', error: '', connecting: false,
    code: null, returned: false, state: Net._lobbyState(),
  };
}

// First fighter in the roster that is not `taken` (used to park the P2
// cursor away from P1's pick so a mirror match can never be confirmed).
function firstOtherFighter(taken) {
  const f = FIGHTERS.find((x) => x.id !== taken);
  return f ? f.id : 'kaze';
}

function startFight() {
  const sel = game.sel;
  const p1Id = resolveFighterId(sel.pick1 || sel.cursor1, null);
  let p2Id = resolveFighterId(sel.pick2 || sel.cursor2, p1Id);
  // Mirror matches are refused: a P2 pick equal to P1 falls back to random.
  if (p2Id === p1Id) p2Id = randomFighterId(p1Id);
  const stageId = resolveStageId(sel.stage);
  const stage = stageById(stageId);
  const d1 = buffedFighter(fighterById(p1Id), stageId);
  const d2 = buffedFighter(fighterById(p2Id), stageId);
  game.match = createMatch(d1, d2, stage, sel.mode);
  game.cpu = sel.mode === 'cpu' ? new CPU(sel.difficulty) : null;
  game.versus = { p1: p1Id, p2: p2Id, stage: stageId, stageName: stage.name, round: 1 };
  game.versusT = 0;
  game.screen = 'versus';
  sound.confirm();
}

function rematch() {
  const m = game.match;
  if (!m) return;
  game.match = createMatch(m.defs[0], m.defs[1], m.stage, m.mode);
  game.screen = 'battle';
  sound.confirm();
}

function backToSelect() {
  game.sel = freshSel(game.ui.mode);
  game.sel.difficulty = game.ui.difficulty;
  game.sel.stage = 'neon';
  game.screen = 'select';
}

// ---------------- online flow ----------------

// Net's callbacks are owned by main.js (not by the driver): main.js
// routes lobby-level messages ('start', 'tolobby') and forwards the rest
// to the running driver. (Re)installed whenever the lobby is entered and
// whenever a fight ends, because the driver never touches Net callbacks.
function installNetHandlers() {
  Net.onLobby = (state) => {
    if (game.lobby) game.lobby.state = state;
    if (game.screen === 'online-host' && state.connected) enterLobbyScreen();
    else if (game.screen === 'online-join' && state.connected) enterLobbyScreen();
  };
  Net.onMessage = (msg) => {
    if (!msg || typeof msg !== 'object') return;
    if (msg.t === 'start') {
      if (['online-lobby', 'online-host', 'online-join'].includes(game.screen)) {
        startOnlineFight(msg.hostChar, msg.guestChar, msg.stage);
      }
      return;
    }
    if (msg.t === 'tolobby') {
      if (game.online) {
        game.online.driver.stop();
        game.online = null;
        game.match = null;
        game.rematchWaiting = false;
        enterLobbyScreen();
      }
      return;
    }
    if (game.online) game.online.driver.handleMessage(msg);
  };
  Net.onPeerLeft = () => {
    if (game.online) {
      game.online.driver.peerLeft = true;
    } else if (game.lobby && ['online-host', 'online-join', 'online-lobby'].includes(game.screen)) {
      game.lobby.error = 'OPPONENT LEFT THE ROOM';
    }
  };
  Net.onError = (msg) => {
    if (game.lobby && ['online-join', 'online-host', 'online-lobby'].includes(game.screen)) {
      game.lobby.error = msg;
      game.lobby.connecting = false;
    }
  };
}

function startHostFlow() {
  game.lobby = freshLobby();
  game.screen = 'online-host';
  installNetHandlers();
  Net.createRoom('random', 'neon', (code) => {
    if (game.lobby) game.lobby.code = code;
  });
}

function startJoinFlow() {
  game.lobby = freshLobby();
  game.screen = 'online-join';
  installNetHandlers();
}

function submitJoin() {
  if (!game.lobby || game.lobby.joinCode.length !== 6 || game.lobby.connecting) return;
  game.lobby.connecting = true;
  game.lobby.error = '';
  Net.joinRoom(game.lobby.joinCode, 'random', 'neon');
}

function enterLobbyScreen() {
  game.lobby = game.lobby || freshLobby();
  game.lobby.error = '';
  game.lobby.returned = true;
  game.lobby.state = Net._lobbyState();
  game.screen = 'online-lobby';
  installNetHandlers();
}

// Leave the room entirely: tell the peer, destroy the connection, and
// go back to the title screen.
function leaveOnlineRoom() {
  if (game.online) {
    game.online.driver.stop();
    game.online = null;
  }
  try { Net.send({ t: 'bye' }); } catch (e) { /* peer already gone */ }
  Net.destroy();
  game.match = null;
  game.rematchWaiting = false;
  game.screen = 'title';
  installNetHandlers();
}

// Back to the lobby after a match: keep the same connection alive, tell
// the peer, and let Net apply the loser's stage pick for next time.
function backToOnlineLobby() {
  if (!game.online) return;
  const m = game.match;
  const drv = game.online.driver;
  const loserSide = (m && (m.winner === 0 || m.winner === 1)) ? (m.winner === 0 ? 1 : 0) : null;
  drv.sendTolobby(loserSide, m ? m.stage.id : 'neon');
  drv.stop();
  game.online = null;
  game.match = null;
  game.rematchWaiting = false;
  enterLobbyScreen();
}

// Start an online fight from the resolved 'start' message. Both sides
// build the exact same match; the driver owns the snapshot/hit sync.
function startOnlineFight(hostChar, guestChar, stageId) {
  const side = Net.role === 'host' ? 0 : 1;
  const d1 = buffedFighter(fighterById(hostChar), stageId);
  const d2 = buffedFighter(fighterById(guestChar), stageId);
  game.match = createMatch(d1, d2, stageById(stageId), 'online');
  const driver = createOnlineDriver(game.match, side, Net, sound);
  driver.lastFight = { p1Id: hostChar, p2Id: guestChar, stageId };
  driver.onRematchAgreed = doOnlineRematch;
  game.online = { side, driver };
  game.rematchWaiting = false;
  driver.start();
  game.versus = { p1: hostChar, p2: guestChar, stage: stageId, stageName: stageById(stageId).name, round: 1 };
  game.versusT = 0;
  game.screen = 'versus';
  sound.confirm();
}

// The peer also pressed rematch: restart the same matchup on the same
// stage, on the same connection.
function doOnlineRematch() {
  if (!game.online) return;
  const drv = game.online.driver;
  const lf = drv.lastFight;
  if (!lf) return;
  drv.stop();
  game.rematchWaiting = false;
  startOnlineFight(lf.p1Id, lf.p2Id, lf.stageId);
}

function onlineRematch() {
  if (!game.online || game.rematchWaiting) return;
  game.rematchWaiting = true;
  game.online.driver.sendRematch();
  sound.confirm();
}

function moveLobbyCursor(delta) {
  const lobby = game.lobby;
  if (!lobby) return;
  const idx = FIGHTERS.findIndex((f) => f.id === lobby.cursor);
  const next = (idx + delta + FIGHTERS.length) % FIGHTERS.length;
  lobby.cursor = FIGHTERS[next].id;
  sound.select();
}

// Select-screen cursor (local / CPU modes): move the P1 (side 1) or P2
// (side 2) cursor across the 12-fighter grid, wrapping around; ±6 jumps a row.
function moveCursor(sel, side, delta) {
  const key = side === 1 ? 'cursor1' : 'cursor2';
  const idx = FIGHTERS.findIndex((f) => f.id === sel[key]);
  const next = (idx + delta + FIGHTERS.length) % FIGHTERS.length;
  sel[key] = FIGHTERS[next].id;
  sound.select();
}

// ---------------- input handlers ----------------

function setError(msg) {
  game.error = msg;
  game.errorT = performance.now();
}

function handleTitleKeys() {
  if (input.wasPressed('Digit1')) { game.ui.mode = 'local'; game.sel = freshSel('local'); game.screen = 'select'; sound.confirm(); }
  else if (input.wasPressed('Digit2')) { game.ui.mode = 'cpu'; game.sel = freshSel('cpu'); game.screen = 'select'; sound.confirm(); }
  else if (input.wasPressed('Digit3')) { game.screen = 'online-menu'; sound.confirm(); }
  else if (input.wasPressed('Enter') || input.wasPressed('Space')) {
    game.sel = freshSel(game.ui.mode);
    game.screen = 'select';
    sound.confirm();
  }
  if (input.wasPressed('KeyM')) sound.toggleMute();
}

function handleTitleClick(id) {
  if (id === 'mode-local') { game.ui.mode = 'local'; game.sel = freshSel('local'); game.screen = 'select'; sound.confirm(); }
  else if (id === 'mode-cpu') { game.ui.mode = 'cpu'; game.sel = freshSel('cpu'); game.screen = 'select'; sound.confirm(); }
  else if (id === 'mode-online') { game.screen = 'online-menu'; sound.confirm(); }
  else if (id && id.startsWith('diff-')) { game.ui.difficulty = id.slice(5); sound.select(); }
}

function handleOnlineMenuKeys() {
  // Without WebRTC online is impossible — refuse before touching PeerJS.
  // The menu already shows the notice; the block sound is the feedback.
  if (input.wasPressed('Digit1')) { if (Net.webrtcSupported()) { startHostFlow(); sound.confirm(); } else sound.block(); }
  else if (input.wasPressed('Digit2')) { if (Net.webrtcSupported()) { startJoinFlow(); sound.confirm(); } else sound.block(); }
  else if (input.wasPressed('Escape')) { game.screen = 'title'; sound.select(); }
  if (input.wasPressed('KeyM')) sound.toggleMute();
}

function handleOnlineMenuClick(id) {
  if (id === 'create-room') { if (Net.webrtcSupported()) { startHostFlow(); sound.confirm(); } else sound.block(); }
  else if (id === 'join-room') { if (Net.webrtcSupported()) { startJoinFlow(); sound.confirm(); } else sound.block(); }
  else if (id === 'online-back') { game.screen = 'title'; sound.select(); }
}

function handleOnlineHostKeys() {
  if (input.wasPressed('Escape')) { leaveOnlineRoom(); return; }
  if (input.wasPressed('KeyM')) sound.toggleMute();
}

function handleOnlineHostClick(id) {
  if (id === 'copy-code') {
    try { if (navigator.clipboard && Net.code) navigator.clipboard.writeText(Net.code); } catch (e) { /* clipboard unavailable */ }
  } else if (id === 'cancel-host') { leaveOnlineRoom(); }
}

function handleOnlineJoinKeys() {
  if (input.wasPressed('Escape')) {
    Net.destroy();
    if (game.lobby) { game.lobby.connecting = false; game.lobby.error = ''; }
    game.screen = 'title';
    return;
  }
  if (input.wasPressed('Enter') && game.lobby && game.lobby.joinCode.length === 6 && !game.lobby.connecting) {
    submitJoin();
    return;
  }
  if (input.wasPressed('Backspace') && game.lobby) {
    game.lobby.joinCode = game.lobby.joinCode.slice(0, -1);
  }
  if (input.wasPressed('KeyM')) sound.toggleMute();
}

function handleOnlineJoinClick(id) {
  if (id === 'join-go') submitJoin();
  else if (id === 'cancel-join') {
    Net.destroy();
    if (game.lobby) { game.lobby.connecting = false; game.lobby.error = ''; }
    game.screen = 'title';
  }
}

function handleOnlineLobbyKeys() {
  const lobby = game.lobby;
  if (!lobby) return;
  if (input.wasPressed('Escape')) { leaveOnlineRoom(); return; }
  if (input.wasPressed('KeyM')) { sound.toggleMute(); return; }
  if (input.wasPressed('Enter')) {
    Net.setReady(!Net.myReady);
    sound.confirm();
    return;
  }
  const side = Net.role === 'host' ? 0 : 1;
  const moveKey = side === 0 ? ['KeyA', 'KeyD'] : ['ArrowLeft', 'ArrowRight'];
  const confirmKey = side === 0 ? 'KeyF' : 'KeyJ';
  if (input.wasPressed(moveKey[0])) moveLobbyCursor(-1);
  else if (input.wasPressed(moveKey[1])) moveLobbyCursor(1);
  else if (side === 1 && input.wasPressed('ArrowUp')) moveLobbyCursor(-6);
  else if (side === 1 && input.wasPressed('ArrowDown')) moveLobbyCursor(6);
  else if (input.wasPressed(confirmKey)) {
    if (lobby.cursor === Net.oppChar) { lobby.error = 'TAKEN — PICK ANOTHER'; sound.block(); return; }
    Net.setChar(lobby.cursor);
    sound.confirm();
  } else if (input.wasPressed('KeyR')) {
    Net.setRandom();
    sound.select();
  } else if (input.wasPressed('KeyC')) {
    if (Net.stageChooserSide === side) {
      const order = ['neon', 'volcano', 'ruins', 'ice', 'storm', 'shrine', 'random'];
      const cur = Net.myStage;
      Net.setStage(order[(order.indexOf(cur) + 1) % order.length]);
      sound.select();
    }
  }
}

function handleOnlineLobbyClick(id) {
  const lobby = game.lobby;
  if (!id || !lobby) return;
  if (id === 'copy-code') {
    try { if (navigator.clipboard && Net.code) navigator.clipboard.writeText(Net.code); } catch (e) { /* clipboard unavailable */ }
    return;
  }
  if (id === 'leave-room') { leaveOnlineRoom(); return; }
  if (id === 'ready') { Net.setReady(!Net.myReady); sound.confirm(); return; }
  if (id === 'card-random') { Net.setRandom(); sound.select(); return; }
  if (id.startsWith('card-')) {
    const fid = id.slice(5);
    lobby.cursor = fid;
    if (fid === Net.oppChar) { lobby.error = 'TAKEN — PICK ANOTHER'; sound.block(); return; }
    Net.setChar(fid);
    sound.select();
    return;
  }
  if (id.startsWith('stage-')) {
    const side = Net.role === 'host' ? 0 : 1;
    if (Net.stageChooserSide === side) {
      Net.setStage(id.slice(6));
      sound.select();
    }
    return;
  }
}

function handleSelectKeys() {
  const sel = game.sel;
  const active = sel.step === 1 ? 1 : 2;
  if (input.wasPressed('Escape')) {
    if (sel.step === 2) { sel.step = 1; sound.select(); }
    else game.screen = 'title';
    return;
  }
  if (input.wasPressed('KeyM')) { sound.toggleMute(); return; }
  // Stage cycling (C = change stage).
  if (input.wasPressed('KeyC')) {
    const order = ['neon', 'volcano', 'ruins', 'ice', 'storm', 'shrine', 'random'];
    const i = order.indexOf(sel.stage);
    sel.stage = order[(i + 1) % order.length];
    sound.select();
    return;
  }
  if (active === 1) {
    if (input.wasPressed('KeyA')) moveCursor(sel, 1, -1);
    else if (input.wasPressed('KeyD')) moveCursor(sel, 1, 1);
    else if (input.wasPressed('KeyF')) {
      sel.pick1 = sel.cursor1;
      sel.step = 2;
      sel.cursor2 = firstOtherFighter(sel.pick1);
      if (sel.mode === 'cpu') { sel.pick2 = 'random'; }
      sound.confirm();
    } else if (input.wasPressed('KeyR')) {
      sel.pick1 = 'random';
      sel.step = 2;
      sel.cursor2 = 'kaze';
      if (sel.mode === 'cpu') { sel.pick2 = 'random'; }
      sound.confirm();
    }
  } else {
    if (input.wasPressed('ArrowLeft')) moveCursor(sel, 2, -1);
    else if (input.wasPressed('ArrowRight')) moveCursor(sel, 2, 1);
    else if (input.wasPressed('ArrowUp')) moveCursor(sel, 2, -6);
    else if (input.wasPressed('ArrowDown')) moveCursor(sel, 2, 6);
    else if (input.wasPressed('KeyJ')) {
      const pick = sel.cursor2;
      if (pick === sel.pick1) { setError('TAKEN — PICK ANOTHER'); sound.block(); return; }
      sel.pick2 = pick;
      startFight();
    } else if (input.wasPressed('KeyR')) {
      sel.pick2 = 'random';
      startFight();
    } else if (input.wasPressed('Enter')) {
      const pick = sel.pick2 || sel.cursor2;
      if (pick === sel.pick1 && pick !== 'random') { setError('TAKEN — PICK ANOTHER'); sound.block(); return; }
      sel.pick2 = pick;
      startFight();
    }
  }
}

function handleSelectClick(id) {
  const sel = game.sel;
  if (!id) return;
  if (id === 'back') { game.screen = 'title'; sound.select(); return; }
  if (id === 'confirm') {
    if (sel.step === 1) {
      sel.pick1 = sel.pick1 || sel.cursor1;
      sel.step = 2;
      sel.cursor2 = firstOtherFighter(sel.pick1);
      if (sel.mode === 'cpu') { sel.pick2 = 'random'; }
      sound.confirm();
    } else {
      const pick = sel.pick2 || sel.cursor2;
      if (pick === sel.pick1 && pick !== 'random') { setError('TAKEN — PICK ANOTHER'); sound.block(); return; }
      sel.pick2 = pick;
      startFight();
    }
    return;
  }
  if (id === 'card-random') {
    if (sel.step === 1) sel.pick1 = 'random';
    else sel.pick2 = 'random';
    sound.select();
    return;
  }
  if (id.startsWith('card-')) {
    const fid = id.slice(5);
    if (sel.step === 1) { sel.cursor1 = fid; sel.pick1 = fid; }
    else {
      if (fid === sel.pick1) { setError('TAKEN — PICK ANOTHER'); sound.block(); return; }
      sel.cursor2 = fid;
      sel.pick2 = fid;
    }
    sound.select();
    return;
  }
  if (id.startsWith('stage-')) {
    sel.stage = id.slice(6);
    sound.select();
  }
}

function handleBattleKeys() {
  if (input.wasPressed('KeyM')) { sound.toggleMute(); return; }
  // Online: leaving a fight drops the whole room (the peer is told).
  if (game.match && game.match.mode === 'online' && game.online) {
    if (input.wasPressed('Escape')) { leaveOnlineRoom(); return; }
    return;
  }
  if (input.wasPressed('Escape')) { backToSelect(); return; }
  if (game.match && game.match.phase === 'over' && input.wasPressed('KeyR')) rematch();
}

function handleOverKeys() {
  if (game.match && game.match.mode === 'online' && game.online) {
    if (input.wasPressed('KeyR')) { onlineRematch(); return; }
    if (input.wasPressed('Escape')) { backToOnlineLobby(); return; }
    if (input.wasPressed('KeyM')) { sound.toggleMute(); return; }
    return;
  }
  if (input.wasPressed('KeyR')) rematch();
  else if (input.wasPressed('Escape')) backToSelect();
  else if (input.wasPressed('KeyM')) sound.toggleMute();
}

function handleOverClick(id) {
  if (game.match && game.match.mode === 'online' && game.online) {
    if (id === 'rematch') onlineRematch();
    else if (id === 'lobby') backToOnlineLobby();
    return;
  }
  if (id === 'rematch') rematch();
  else if (id === 'select') backToSelect();
}

let last = performance.now();

function frame(now) {
  const dt = Math.min(50, now - last);
  last = now;
  game.buttons = [];
  if (game.screen === 'loading') {
    ctx.fillStyle = '#070a18';
    ctx.fillRect(0, 0, 1280, 720);
    ctx.textAlign = 'center';
    ctx.font = "900 40px 'Arial Black', sans-serif";
    ctx.fillStyle = '#ffffff';
    ctx.fillText('LOADING…', 640, 360);
  } else if (game.screen === 'title') {
    handleTitleKeys();
    drawTitle(ctx, game.ui, game.buttons);
    handleTitleClick(input.consumeClick(game.buttons));
  } else if (game.screen === 'online-menu') {
    handleOnlineMenuKeys();
    drawOnlineMenu(ctx, game.buttons, Net.webrtcSupported());
    handleOnlineMenuClick(input.consumeClick(game.buttons));
  } else if (game.screen === 'online-host') {
    handleOnlineHostKeys();
    drawOnlineHost(ctx, Net.registered ? Net.code : null, game.lobby ? game.lobby.error : '', game.buttons);
    handleOnlineHostClick(input.consumeClick(game.buttons));
  } else if (game.screen === 'online-join') {
    handleOnlineJoinKeys();
    drawOnlineJoin(ctx, game.lobby ? game.lobby.joinCode : '', game.lobby ? game.lobby.error : '', game.lobby ? game.lobby.connecting : false, game.buttons);
    handleOnlineJoinClick(input.consumeClick(game.buttons));
  } else if (game.screen === 'online-lobby') {
    handleOnlineLobbyKeys();
    if (game.lobby) {
      drawOnlineLobby(ctx, { state: game.lobby.state, side: Net.role === 'host' ? 0 : 1, cursor: game.lobby.cursor, error: game.lobby.error, returned: game.lobby.returned }, game.buttons);
      handleOnlineLobbyClick(input.consumeClick(game.buttons));
    }
  } else if (game.screen === 'select') {
    handleSelectKeys();
    drawSelect(ctx, game.sel, game.buttons);
    handleSelectClick(input.consumeClick(game.buttons));
    if (game.error && now - game.errorT < 1600) {
      ctx.textAlign = 'center';
      ctx.font = "900 26px 'Arial Black', sans-serif";
      ctx.fillStyle = '#f87171';
      ctx.fillText(game.error, 640, 620);
    }
  } else if (game.screen === 'versus') {
    drawVersus(ctx, game.versus, game.buttons);
    game.versusT += dt;
    if (game.versusT > 1300) game.screen = 'battle';
  } else if (game.screen === 'battle') {
    handleBattleKeys();
    const m = game.match;
    if (m) {
      if (m.mode === 'online' && game.online) {
        const drv = game.online.driver;
        input.arrowsToP2 = false;
        m.netStatus = { connected: Net.connected, peerLeft: drv.peerLeft };
        updateMatch(m, input.p1(), EMPTY_IN, dt, sound, drv.netHooks);
        if (m.phase === 'over') {
          if (!drv.declared) { drv.declared = true; drv.sendWinner(m.winner, m.wins); }
          game.screen = 'over';
        }
      } else {
        input.arrowsToP2 = m.mode === 'local';
        if (!shotName) {
          const in2 = m.mode === 'cpu' && game.cpu ? game.cpu.input(m.fighters[1], m.fighters[0], m.time) : input.p2();
          updateMatch(m, input.p1(), in2, dt, sound);
          if (m.phase === 'over') game.screen = 'over';
        }
      }
      drawMatch(ctx, m, game.buttons);
      // Peer-left banner: never freeze — the player can always Esc out.
      if (m.mode === 'online' && game.online && game.online.driver.peerLeft && m.phase !== 'over') {
        ctx.fillStyle = 'rgba(2,6,23,0.82)';
        ctx.fillRect(340, 300, 600, 76);
        ctx.textAlign = 'center';
        ctx.font = "900 26px 'Arial Black', sans-serif";
        ctx.fillStyle = '#ef4444';
        ctx.fillText('OPPONENT LEFT', 640, 332);
        ctx.font = '700 16px sans-serif';
        ctx.fillStyle = '#ffffff';
        ctx.fillText('PRESS ESC TO LEAVE THE ROOM', 640, 358);
      }
    }
  } else if (game.screen === 'over') {
    handleOverKeys();
    if (game.match) {
      drawMatch(ctx, game.match, game.buttons);
      const online = game.match.mode === 'online' && game.online;
      drawOver(ctx, game.match, game.buttons, online
        ? { localSide: game.online.side, online: true, waiting: game.rematchWaiting }
        : { localSide: game.match.mode === 'cpu' ? 0 : null });
      if (online && game.online.driver.peerLeft) {
        ctx.textAlign = 'center';
        ctx.font = "900 22px 'Arial Black', sans-serif";
        ctx.fillStyle = '#ef4444';
        ctx.fillText('OPPONENT LEFT — REMATCH IS NOT AVAILABLE', 640, 636);
      }
    }
    handleOverClick(input.consumeClick(game.buttons));
  }
  input.endFrame();
  requestAnimationFrame(frame);
}

async function selfTest() {
  const log = [];
  const ok = (name, cond) => log.push(`${cond ? 'PASS' : 'FAIL'} ${name}`);
  try {
    const in1 = { left: false, right: false, jump: false, crouch: false, a1: true, a2: false, a3: false, ult: false };
    const in2 = { left: false, right: false, jump: false, crouch: false, a1: false, a2: false, a3: false, ult: false };
    const idle = { ...in2 };
    const m = createMatch(
      buffedFighter(fighterById('kaze'), 'neon'),
      buffedFighter(fighterById('gouki'), 'neon'),
      stageById('neon'), 'cpu');
    m.phase = 'fight';
    m.fighters[0].x = 500; m.fighters[1].x = 600;
    const hpBefore = m.fighters[1].hp;
    for (let i = 0; i < 60; i++) updateMatch(m, i === 0 ? in1 : idle, idle, 16.7, null);
    ok('attack reduces foe HP', m.fighters[1].hp < hpBefore);
    ok('attacker gains meter', m.fighters[0].energy > 0);
    m.fighters[1].hp = 10;
    m.fighters[0].x = 500; m.fighters[1].x = 560;
    m.fighters[1].hitT = 0; m.fighters[0].atk = ''; m.fighters[0].cooldownUntil = [0, 0, 0];
    for (let i = 0; i < 120; i++) updateMatch(m, i === 0 ? in1 : idle, idle, 16.7, null);
    ok('KO sets round winner', m.roundWinner === 0);
    for (let i = 0; i < 400; i++) updateMatch(m, idle, idle, 16.7, null);
    ok('round advances after KO', m.round === 2 || m.phase === 'over');
    const m2 = createMatch(fighterById('shuo'), fighterById('zero'), stageById('neon'), 'cpu');
    m2.phase = 'fight';
    m2.fighters[0].hp = 800;
    m2.fighters[0].energy = 100;
    const ultIn = { ...idle, ult: true };
    for (let i = 0; i < 10; i++) updateMatch(m2, i === 0 ? ultIn : idle, idle, 16.7, null);
    ok('heal ult restores HP', m2.fighters[0].hp > 800);
    ok('ult drains meter', m2.fighters[0].energy === 0);
    const m3 = createMatch(fighterById('yulan'), fighterById('zero'), stageById('neon'), 'cpu');
    m3.phase = 'fight';
    m3.fighters[0].energy = 100;
    m3.fighters[1].energy = 100;
    for (let i = 0; i < 10; i++) updateMatch(m3, i === 0 ? ultIn : idle, idle, 16.7, null);
    ok('ultlock seals foe ult', m3.fighters[1].ultLockUntil > m3.time);
    const foeEnergy = m3.fighters[1].energy;
    for (let i = 0; i < 10; i++) updateMatch(m3, idle, i === 0 ? ultIn : idle, 16.7, null);
    ok('sealed ult does not fire', m3.fighters[1].atk !== 'ult' && m3.fighters[1].energy === foeEnergy);
    for (const s of ['fight', 'select', 'ultimate', 'ko']) applyShot(game, s, 1);
    ok('all 4 shots apply', true);
  } catch (e) {
    log.push(`FAIL exception: ${e && e.message}`);
  }
  const pass = log.every((l) => l.startsWith('PASS'));
  console.log(`SELFTEST ${pass ? 'PASS' : 'FAIL'}`);
  log.forEach((l) => console.log(l));
  document.title = `SELFTEST ${pass ? 'PASS' : 'FAIL'}`;
}

// Join-code typing: letter/digit keys append to the 6-character code
// while the join screen is showing (Backspace is handled in
// handleOnlineJoinKeys). Installed here, not in Input, because it needs
// the game screen.
input.onKey = (code) => {
  if (game.screen === 'online-join' && game.lobby && !game.lobby.connecting) {
    const m = /^Key([A-Z])$/.exec(code) || /^Digit([0-9])$/.exec(code);
    if (m && game.lobby.joinCode.length < 6) game.lobby.joinCode += m[1];
  }
};

installNetHandlers();

const allFighters = FIGHTERS.map((f) => f.id);
const allStages = ['neon', 'volcano', 'ruins', 'ice', 'storm', 'shrine'];
preloadAssets(allFighters, allStages).then(() => {
  game.assetsReady = true;
  if (selftest) {
    selfTest().then(() => requestAnimationFrame(frame));
  } else if (shotName) {
    applyShot(game, shotName, shotSeed);
    requestAnimationFrame(frame);
  } else {
    game.screen = 'title';
    requestAnimationFrame(frame);
  }
});
