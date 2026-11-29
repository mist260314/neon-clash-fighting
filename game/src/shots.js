// Deterministic screenshot states for NEON CLASH.
// Each shot sets up one frozen tableau from the game's own code and state —
// no compositing, no borrowed images. A seeded PRNG makes the particle
// layout reproducible across runs.
import { GROUND, buffedFighter, fighterById, stageById } from './config.js';
import { createMatch, spawnParticles } from './combat.js';

function seededRandom(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// game is the object owned by main.js: { screen, sel, match, versus, cpu }.
export function applyShot(game, name, seed) {
  const realRandom = Math.random;
  Math.random = seededRandom(seed || 1);
  try {
    if (name === 'fight') {
      const m = createMatch(
        buffedFighter(fighterById('kaze'), 'neon'),
        buffedFighter(fighterById('gouki'), 'neon'),
        stageById('neon'), 'local');
      game.match = m;
      game.screen = 'battle';
      m.phase = 'fight';
      m.timer = 42;
      m.round = 2;
      m.wins = [1, 0];
      const [f0, f1] = m.fighters;
      f0.x = 560; f1.x = 740;
      f0.hp = 950; f1.hp = 720;
      f0.energy = 62; f1.energy = 84;
      f0.atk = 'a1'; f0.atkT = 150; f0.atkSeq = 2; f0.hitDone = true;
      f1.hitT = 200; f1.pushVx = 3;
      spawnParticles(m, f1.x, GROUND - 225, '#fde047', 18, 4);
      m.floaters.push({ x: f1.x, y: GROUND - 285, text: '68', life: 0, color: '#ffffff', big: true });
    } else if (name === 'select') {
      game.screen = 'select';
      game.sel = {
        mode: 'local', difficulty: 'normal', step: 2,
        cursor1: 'gouki', cursor2: 'yuki', pick1: 'gouki', pick2: null, stage: 'neon',
      };
    } else if (name === 'ultimate') {
      const m = createMatch(
        buffedFighter(fighterById('raiden'), 'storm'), fighterById('sakura'),
        stageById('storm'), 'local');
      game.match = m;
      game.screen = 'battle';
      m.phase = 'fight';
      m.timer = 35;
      m.round = 2;
      m.wins = [1, 1];
      const [f0, f1] = m.fighters;
      f0.x = 520; f1.x = 700;
      f0.hp = 800; f1.hp = 500;
      f0.energy = 0; f1.energy = 100;
      f0.atk = 'ult'; f0.atkT = 320; f0.atkSeq = 1; f0.hitDone = true;
      f1.hitT = 420; f1.pushVx = 6;
      m.shake = 12;
      m.flash = 0.2;
      m.ultCine = { idx: 0, seq: 1, start: performance.now() - 500, dur: 1150 };
      m.timeScale = 0.14;
      // Hit burst on the victim's lower body, BELOW the cinematic band
      // (band ends at y=480): the tableau is frozen, so a burst spawned at
      // the usual hit height (GROUND-225) never disperses and renders as one
      // bright square sitting under the name line, reading as a stray dot.
      spawnParticles(m, f1.x, GROUND - 80, '#fde047', 30, 5);
      m.floaters.push({ x: f1.x, y: GROUND - 295, text: 'CRIT 412!', life: 0, color: '#fde047', big: true });
    } else if (name === 'ko') {
      const m = createMatch(
        buffedFighter(fighterById('gouki'), 'volcano'),
        fighterById('yuki'),
        stageById('volcano'), 'local');
      game.match = m;
      game.screen = 'over';
      m.phase = 'over';
      m.round = 3;
      m.timer = 23;
      m.wins = [2, 1];
      m.winner = 0;
      m.roundWinner = 0;
      const [f0, f1] = m.fighters;
      f0.x = 560; f1.x = 760;
      f0.hp = 620; f1.hp = 0;
      f1.ko = true;
      f0.energy = 40; f1.energy = 100;
    }
  } finally {
    Math.random = realRandom;
  }
}
