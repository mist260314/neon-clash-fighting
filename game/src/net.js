// Online rooms for NEON CLASH: PeerJS (WebRTC P2P, direct browser to browser).
// PeerJS Cloud (0.peerjs.com) is only the free public signalling service
// that swaps connection offers; all game data travels directly between the
// two players' browsers and never passes through a game server. The host
// creates a room and gets a 6-digit invite code; the guest types the code
// to join. The host must keep the page open; if the host closes it, the
// room ends. Returning to the lobby after a match keeps the same
// connection — no new code is needed.
import { fighterExists, resolveFighterId, resolveStageId } from './config.js';

const PEER_PREFIX = 'neon-clash-v1-';
const CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

// Plain-English message for browsers that cannot do WebRTC at all
// (some in-app webviews). PeerJS reports those as 'browser-incompatible',
// which means nothing to a player.
const WEBRTC_MSG = 'Online play needs WebRTC, which this browser does not provide. Please open this page in Chrome, Edge, Firefox or Safari.';

function randomCode() {
  let s = '';
  for (let i = 0; i < 6; i++) s += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
  return s;
}

export const Net = {
  peer: null, conn: null, role: null, code: null,
  // True only once the PeerJS cloud has actually registered this peer
  // (the 'open' event). The room code is meaningless before that — it
  // must not be shown or shared until registration succeeds.
  registered: false,
  connected: false,
  myChar: 'random', oppChar: null, myReady: false, oppReady: false,
  myStage: 'neon', oppStage: null,
  // Which side picks the stage: 0 = host, 1 = guest. First match: host.
  // After a match the loser picks the next stage (see applyReturnState).
  stageChooserSide: 0, lastLoserSide: null, hasPlayed: false, lastRoundTie: false,
  myRandom: true, oppRandom: false, _startSent: false,
  // Snapshot sequence numbers live on the connection, not on one match:
  // after returning to the lobby and starting a new fight the numbers
  // keep climbing, so the receiver never mistakes a fresh snapshot for
  // a stale one from the previous fight.
  _snapOut: 0, _snapN: -1,
  onLobby: null,   // (state) => void
  onMessage: null, // (msg) => void (battle / start / return-to-lobby)
  onPeerLeft: null,
  onError: null,

  get side() { return this.role === 'host' ? 0 : 1; },

  _fail(msg) { if (this.onError) this.onError(msg); },

  // True only when this browser can do WebRTC at all. Check before
  // touching PeerJS so a browser without it gets a plain message instead
  // of the library's cryptic 'browser-incompatible' error.
  webrtcSupported() {
    return typeof window !== 'undefined' && typeof window.RTCPeerConnection === 'function';
  },

  // Turn a PeerJS error into something a player can act on.
  _friendlyError(prefix, err) {
    if (err && err.type === 'browser-incompatible') return WEBRTC_MSG;
    if (err && (err.type === 'network' || err.type === 'server-error')) return 'Cannot reach the connection service — check your network and try again';
    return prefix + ': ' + (err && err.type ? err.type : 'unknown error');
  },
  _lobbyState() {
    return {
      code: this.code, role: this.role,
      myChar: this.myChar, oppChar: this.oppChar,
      myReady: this.myReady, oppReady: this.oppReady,
      connected: this.connected,
      myStage: this.myStage, oppStage: this.oppStage,
      myRandom: this.myRandom, oppRandom: this.oppRandom,
      stageChooserSide: this.stageChooserSide, lastLoserSide: this.lastLoserSide,
      hasPlayed: this.hasPlayed, lastRoundTie: this.lastRoundTie,
    };
  },
  _emitLobby() { if (this.onLobby) this.onLobby(this._lobbyState()); },

  // Send one message. Snapshots are stamped here with a connection-wide
  // increasing sequence number, and a snapshot is dropped outright when
  // the channel is already backed up — a stale snapshot queued behind
  // newer ones would only drag the puppet backwards.
  send(obj) {
    try {
      if (!(this.conn && this.conn.open)) return;
      if (obj && obj.t === 'snap' && obj.snap) obj.snap.n = ++this._snapOut;
      if (obj && obj.t === 'snap' && typeof this.conn.bufferSize === 'number' && this.conn.bufferSize > 16384) return;
      this.conn.send(obj);
    } catch (e) { /* sending to a dead connection is not fatal */ }
  },
  sendLobby() {
    this.send({
      t: 'lobby', char: this.myChar, ready: this.myReady, stage: this.myStage,
      chooser: this.stageChooserSide, lastLoser: this.lastLoserSide, hasPlayed: this.hasPlayed,
    });
  },

  // State transfer for returning to the lobby after a match (run by the
  // side that pressed the button locally, and by the other side when the
  // tolobby message arrives — same logic, same result, idempotent):
  // ready states and the start flag reset, the next match needs both
  // players ready again, and stage-picking moves to the last match's
  // loser (a tie, or no loser, leaves it with the host). When the
  // chooser changes, the new chooser keeps the last match's stage as
  // their starting pick.
  applyReturnState(loserSide, battleStageId) {
    const prevChooser = this.stageChooserSide === 1 ? 1 : 0;
    const hasLoser = loserSide === 0 || loserSide === 1;
    const newChooser = hasLoser ? loserSide : 0;
    const mySide = this.role === 'host' ? 0 : 1;
    this.lastLoserSide = hasLoser ? loserSide : null;
    this.lastRoundTie = !hasLoser;
    this.hasPlayed = true;
    this.stageChooserSide = newChooser;
    if (newChooser !== prevChooser && mySide === newChooser && typeof battleStageId === 'string' && battleStageId) {
      this.myStage = battleStageId;
    }
    this.myReady = false;
    this.oppReady = false;
    this._startSent = false;
  },

  _setupConn(conn) {
    this.conn = conn;
    this._snapN = -1;
    this._snapOut = 0;
    conn.on('open', () => {
      this.connected = true;
      this.sendLobby();
      this._emitLobby();
    });
    conn.on('data', (msg) => {
      if (!msg || typeof msg !== 'object') return;
      // Stale snapshots are dropped: only a newer sequence number wins,
      // so a delayed old state can never drag the puppet backwards.
      if (msg.t === 'snap' && msg.snap && typeof msg.snap.n === 'number') {
        if (msg.snap.n <= this._snapN) return;
        this._snapN = msg.snap.n;
      }
      if (msg.t === 'lobby') {
        // The opponent's current picks, taken as they are: random is a
        // state that can still change, not a lock.
        this.oppChar = msg.char;
        this.oppRandom = msg.char === 'random';
        this.oppReady = !!msg.ready;
        if (typeof msg.stage === 'string') this.oppStage = msg.stage;
        if (msg.chooser === 0 || msg.chooser === 1) this.stageChooserSide = msg.chooser;
        if ('lastLoser' in msg) this.lastLoserSide = (msg.lastLoser === 0 || msg.lastLoser === 1) ? msg.lastLoser : null;
        if (typeof msg.hasPlayed === 'boolean') this.hasPlayed = msg.hasPlayed;
        this._emitLobby();
        this._maybeStart();
      } else if (msg.t === 'start') {
        // Only concrete fighters may start a fight: a start carrying a
        // random marker or an unknown id is treated as a bad packet.
        const okChar = (v) => typeof v === 'string' && v !== 'random' && fighterExists(v);
        if (!okChar(msg.hostChar) || !okChar(msg.guestChar)) return;
        if (this.onMessage) this.onMessage(msg);
      } else if (msg.t === 'tolobby') {
        this.applyReturnState((msg.loser === 0 || msg.loser === 1) ? msg.loser : null,
          typeof msg.stage === 'string' ? msg.stage : null);
        if (this.onMessage) this.onMessage(msg);
      } else if (msg.t === 'bye') {
        if (this.onPeerLeft) this.onPeerLeft();
      } else if (this.onMessage) {
        this.onMessage(msg);
      }
    });
    conn.on('close', () => {
      this.connected = false;
      if (this.onPeerLeft) this.onPeerLeft();
    });
    conn.on('error', () => {
      this._fail('Connection error — check your network and try again');
    });
  },

  // Host only: when both players are ready, the host resolves any random
  // picks and the stage right now and sends one start message, so both
  // sides fight the exact same fighters on the exact same stage. The
  // guest's random is resolved against the host's pick, so a random can
  // never land on the same fighter the host already has.
  _maybeStart() {
    if (this.role !== 'host') return;
    if (this._startSent) return;
    if (!(this.connected && this.myReady && this.oppReady && this.oppChar)) return;
    const stageSel = this.stageChooserSide === 1 ? (this.oppStage || this.myStage) : this.myStage;
    const hostChar = resolveFighterId(this.myChar, null);
    const msg = {
      t: 'start',
      hostChar,
      guestChar: resolveFighterId(this.oppChar, hostChar),
      stage: resolveStageId(stageSel),
    };
    this._startSent = true;
    this.send(msg);
    if (this.onMessage) this.onMessage(msg);
  },

  // Random is a pick like any other: it stays changeable until the fight
  // starts, and only the host's start message resolves it.
  setChar(id) {
    if (id === 'random') { this.setRandom(); return; }
    this.myChar = id;
    this.myRandom = false;
    this.sendLobby();
    this._emitLobby();
  },
  setRandom() {
    this.myChar = 'random';
    this.myRandom = true;
    this.sendLobby();
    this._emitLobby();
  },
  setStage(id) {
    this.myStage = id;
    this.sendLobby();
    this._emitLobby();
  },
  setReady(r) {
    this.myReady = r;
    this.sendLobby();
    this._emitLobby();
    this._maybeStart();
  },

  createRoom(charId, stageId, onCode) {
    this.destroy();
    if (typeof Peer === 'undefined') {
      this._fail('Connection module failed to load (PeerJS) — check your network and reload the page');
      return;
    }
    if (!this.webrtcSupported()) {
      this._fail(WEBRTC_MSG);
      return;
    }
    this.role = 'host';
    this.myChar = charId || 'random';
    this.myRandom = (charId || 'random') === 'random';
    this.myStage = stageId || 'neon';
    this.oppChar = null;
    this.oppStage = null;
    this.myReady = false;
    this.oppReady = false;
    this.connected = false;
    this.stageChooserSide = 0;
    this.lastLoserSide = null;
    this.hasPlayed = false;
    this.lastRoundTie = false;
    this._startSent = false;
    const tryOnce = (attempt) => {
      const code = randomCode();
      this.code = code;
      const peer = new Peer(PEER_PREFIX + code);
      this.peer = peer;
      peer.on('open', () => {
        this.registered = true;
        if (onCode) onCode(code);
        this._emitLobby();
      });
      peer.on('connection', (conn) => { this._setupConn(conn); });
      peer.on('error', (err) => {
        if (err && err.type === 'unavailable-id' && attempt < 5) {
          try { peer.destroy(); } catch (e) { /* ignore */ }
          tryOnce(attempt + 1);
          return;
        }
        this.registered = false;
        this._fail(this._friendlyError('Could not create the room', err));
      });
    };
    tryOnce(0);
  },

  joinRoom(code, charId, stageId) {
    this.destroy();
    if (typeof Peer === 'undefined') {
      this._fail('Connection module failed to load (PeerJS) — check your network and reload the page');
      return;
    }
    if (!this.webrtcSupported()) {
      this._fail(WEBRTC_MSG);
      return;
    }
    code = (code || '').trim().toUpperCase();
    this.role = 'guest';
    this.code = code;
    this.myChar = charId || 'random';
    this.myRandom = (charId || 'random') === 'random';
    this.myStage = stageId || 'neon';
    this.oppChar = null;
    this.oppStage = null;
    this.myReady = false;
    this.oppReady = false;
    this.connected = false;
    this.stageChooserSide = 0;
    this.lastLoserSide = null;
    this.hasPlayed = false;
    this.lastRoundTie = false;
    this._startSent = false;
    const peer = new Peer();
    this.peer = peer;
    const timer = setTimeout(() => {
      if (!this.connected) this._fail('Room not found — check the invite code and make sure the host still has the page open');
    }, 12000);
    peer.on('open', () => {
      const conn = peer.connect(PEER_PREFIX + code, { reliable: true });
      this._setupConn(conn);
    });
    peer.on('error', (err) => {
      clearTimeout(timer);
      if (err && err.type === 'peer-unavailable') {
        this._fail('Room not found — check the invite code and make sure the host still has the page open');
        return;
      }
      this._fail(this._friendlyError('Could not join the room', err));
    });
  },

  destroy() {
    try { if (this.conn) this.conn.close(); } catch (e) { /* ignore */ }
    try { if (this.peer) this.peer.destroy(); } catch (e) { /* ignore */ }
    this.peer = null;
    this.conn = null;
    this.registered = false;
    this.connected = false;
    this.oppChar = null;
    this.oppStage = null;
    this.myReady = false;
    this.oppReady = false;
    this._snapN = -1;
    this._snapOut = 0;
    this.myRandom = false;
    this.oppRandom = false;
    this._startSent = false;
    this.stageChooserSide = 0;
    this.lastLoserSide = null;
    this.hasPlayed = false;
    this.lastRoundTie = false;
  },
};
