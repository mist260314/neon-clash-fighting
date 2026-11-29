// Combat core for NEON CLASH: the match state, damage rules, projectiles,
// strikes, ultimate effects, body collision, rounds and the timer.
// Phases: intro (READY/SET/FIGHT) -> fight -> roundEnd -> intro (next round)
// or over (match decided, first to 2 round wins).
import { BODY_SEP, GRAVITY, GROUND, MAX_X, MIN_X, ROUNDS_TO_WIN, ROUND_TIME, W } from './config.js';
import { makeFighter, updateFighter } from './fighters.js';
import { ENERGY_ON_HIT_DEALT, ENERGY_ON_HIT_TAKEN, moveOf } from './moves.js';

const INTRO_MS = 1500;
const ROUND_END_MS = 1700;
const ULT_CINE_MS = 1150;

export function createMatch(p1Def, p2Def, stage, mode) {
  return {
    defs: [p1Def, p2Def], stage, mode,
    fighters: [makeFighter(p1Def, 380, 1), makeFighter(p2Def, 900, -1)],
    projectiles: [], particles: [], floaters: [], strikes: [],
    time: 0, timer: ROUND_TIME, phase: 'intro', introT: 0, roundEndT: 0, overT: 0,
    round: 1, wins: [0, 0], shake: 0, flash: 0, hitstop: 0, timeScale: 1,
    ultCine: null, roundWinner: null, winner: null, draw: false,
  };
}

export function resetFightersForRound(m) {
  m.fighters = [makeFighter(m.defs[0], 380, 1), makeFighter(m.defs[1], 900, -1)];
  m.projectiles = [];
  m.strikes = [];
  m.timer = ROUND_TIME;
  m.introT = 0;
  m.phase = 'intro';
  m.roundWinner = null;
  m.draw = false;
}

export function spawnParticles(m, x, y, color, n, power) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = (0.4 + Math.random()) * power;
    m.particles.push({
      x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 1,
      life: 0, max: 260 + Math.random() * 300, color, size: 2 + Math.random() * 3.5, grav: 0.12,
    });
  }
}

export function addFloater(m, f, text, color, big) {
  m.floaters.push({ x: f.x, y: GROUND - f.y - 230, text, life: 0, color, big: !!big });
}

// Direct damage that skips every secondary effect except invincibility
// (used for mirror-reflected damage).
export function applyRawDamage(m, target, dmg) {
  if (!target || target.ko || m.phase !== 'fight') return;
  if (target.invUntil > m.time) {
    addFloater(m, target, 'INVINCIBLE!', '#facc15', false);
    return;
  }
  target.hp = Math.max(0, target.hp - Math.max(1, Math.round(dmg)));
  spawnParticles(m, target.x, GROUND - target.y - 210, '#e0e7ff', 16, 3.4);
  addFloater(m, target, `REFLECT ${Math.round(dmg)}`, '#e0e7ff', true);
  if (target.hp <= 0 && !target.ko) endRoundByKo(m, target);
}

export function applyDamage(m, attacker, defender, move, isUlt, sound, net) {
  if (defender.ko || m.phase !== 'fight') return;
  // True invincibility: no damage, no hitstun, no knockback, no poison.
  if (defender.invUntil > m.time) {
    addFloater(m, defender, 'INVINCIBLE!', '#facc15', false);
    spawnParticles(m, defender.x, GROUND - defender.y - 210, '#facc15', 8, 2.2);
    return;
  }
  const atkMul = (0.72 + attacker.def.stats.atk * 0.055) * (attacker.atkBoostUntil > m.time ? 2 : 1);
  let dmg = move.damage * atkMul * (1 - defender.def.stats.def * 0.02);
  const blocking = defender.crouch && defender.y === 0;
  if (blocking) dmg *= 0.45;
  let crit = false;
  if (attacker.def.id === 'sakura' && (isUlt || move.alwaysCrit || Math.random() < 0.22)) {
    dmg *= 1.6;
    crit = true;
  }
  dmg = Math.round(dmg);
  // Mirror barrier: the defender takes nothing, the attacker eats it all.
  // Online, the damage goes back to the attacker's own machine as a
  // reflect message instead of hitting the puppet on this machine.
  if (defender.reflectUntil > m.time) {
    defender.energy = Math.min(100, defender.energy + ENERGY_ON_HIT_TAKEN);
    addFloater(m, defender, 'MIRROR!', '#e0e7ff', false);
    spawnParticles(m, defender.x, GROUND - defender.y - 210, '#e0e7ff', 12, 2.6);
    if (net && net.onReflect) net.onReflect(dmg);
    else applyRawDamage(m, attacker, dmg);
    return;
  }
  defender.hp = Math.max(0, defender.hp - dmg);
  attacker.energy = Math.min(100, attacker.energy + (isUlt ? 0 : ENERGY_ON_HIT_DEALT));
  defender.energy = Math.min(100, defender.energy + ENERGY_ON_HIT_TAKEN);
  if (!blocking) {
    defender.hitT = isUlt ? 480 : 240;
    defender.pushVx = attacker.facing * move.knockback * 1.2;
    if (defender.y > 0) defender.vy = Math.max(defender.vy, 2.7);
  }
  if (attacker.def.id === 'sakura' && move.poison) {
    defender.poisonUntil = m.time + 3000;
    defender.nextPoisonTick = m.time + 500;
  }
  const fy = GROUND - defender.y - 225;
  spawnParticles(m, defender.x, fy, crit ? '#fde047' : attacker.def.accent, isUlt ? 34 : 14, isUlt ? 5 : 3);
  if (sound) { if (blocking) sound.block(); else sound.hit(isUlt || move.damage >= 88); }
  addFloater(m, defender, blocking ? `BLOCKED ${dmg}` : crit ? `CRIT ${dmg}!` : `${dmg}`, crit ? '#fde047' : isUlt ? '#fca5a5' : '#ffffff', isUlt || crit);
  if (isUlt) { m.shake = 14; m.flash = 0.35; m.hitstop = Math.max(m.hitstop, 140); }
  else { m.hitstop = Math.max(m.hitstop, 70); if (move.damage >= 88) m.shake = Math.max(m.shake, 6); }
  if (defender.hp <= 0 && !defender.ko) endRoundByKo(m, defender);
}

export function endRoundByKo(m, loser) {
  loser.ko = true;
  loser.atk = '';
  m.roundWinner = loser === m.fighters[0] ? 1 : 0;
  m.overT = 0;
}

// Timed ultimate effects (kind "buff"). Self effects apply at once;
// foe effects respect the foe's invincibility.
export function applyUltEffect(m, f, u, sound) {
  const idx = m.fighters.indexOf(f);
  const foe = m.fighters[idx === 0 ? 1 : 0];
  const dur = u.durationMs || 0;
  const float = (target, text, color, big) => addFloater(m, target, text, color, big);
  switch (u.effect) {
    case 'heal': {
      const amt = Math.round(f.def.maxHp * 0.15);
      f.hp = Math.min(f.def.maxHp, f.hp + amt);
      float(f, `HEAL +${amt}`, '#4ade80', true);
      spawnParticles(m, f.x, GROUND - f.y - 200, '#4ade80', 26, 3.4);
      break;
    }
    case 'timestop':
      if (foe.invUntil > m.time) { float(foe, 'INVINCIBLE! TIME STOP BLOCKED', '#facc15', true); break; }
      foe.frozenUntil = m.time + (dur || 2000);
      foe.frozen = true;
      float(foe, 'TIME STOP!', '#67e8f9', true);
      spawnParticles(m, foe.x, GROUND - foe.y - 200, '#67e8f9', 22, 3);
      break;
    case 'invincible':
      f.invUntil = m.time + (dur || 3000);
      float(f, 'INVINCIBLE!', '#facc15', true);
      spawnParticles(m, f.x, GROUND - f.y - 200, '#facc15', 22, 3);
      break;
    case 'atkboost':
      f.atkBoostUntil = m.time + (dur || 5000);
      float(f, 'ATTACK x2!', '#f87171', true);
      spawnParticles(m, f.x, GROUND - f.y - 200, '#f87171', 22, 3);
      break;
    case 'reflect':
      f.reflectUntil = m.time + (dur || 3000);
      float(f, 'MIRROR BARRIER!', '#e0e7ff', true);
      spawnParticles(m, f.x, GROUND - f.y - 200, '#e0e7ff', 22, 3);
      break;
    case 'ultlock':
      if (foe.invUntil > m.time) { float(foe, 'INVINCIBLE! SEAL BLOCKED', '#facc15', true); break; }
      foe.ultLockUntil = m.time + (dur || 10000);
      float(foe, 'ULTIMATE SEALED!', '#facc15', true);
      spawnParticles(m, foe.x, GROUND - foe.y - 200, '#facc15', 22, 3);
      break;
    default:
      break;
  }
  if (sound) sound.ult();
}

function resolveBodyCollision(m) {
  const [a, b] = m.fighters;
  if (!a || !b || a.ko || b.ko) return;
  if (a.y > 0 || b.y > 0) return; // either airborne: jumping over is allowed
  let d = b.x - a.x;
  if (Math.abs(d) >= BODY_SEP) return;
  const dir = d === 0 ? 1 : Math.sign(d);
  const overlap = BODY_SEP - Math.abs(d);
  a.x -= dir * overlap / 2;
  b.x += dir * overlap / 2;
  a.x = Math.max(MIN_X, Math.min(MAX_X, a.x));
  b.x = Math.max(MIN_X, Math.min(MAX_X, b.x));
  d = b.x - a.x;
  if (Math.abs(d) < BODY_SEP) {
    const dir2 = d === 0 ? dir : Math.sign(d);
    b.x = Math.max(MIN_X, Math.min(MAX_X, b.x + dir2 * (BODY_SEP - Math.abs(d))));
    d = b.x - a.x;
    if (Math.abs(d) < BODY_SEP) {
      const dir3 = d === 0 ? dir : Math.sign(d);
      a.x = Math.max(MIN_X, Math.min(MAX_X, a.x - dir3 * (BODY_SEP - Math.abs(d))));
    }
  }
}

// One simulation step. in1/in2 are held-input snapshots. sound may be null.
// net is null for local/VS CPU play; in online mode it is the online
// driver's hooks { side, onHit, onEffect, onReflect, applyRemote }:
// only the local fighter is stepped here, the remote fighter is a puppet
// driven by snapshots, and local hits are sent to the defender instead of
// being applied to the puppet.
export function updateMatch(m, in1, in2, dt, sound, net) {
  const realDt = Math.min(50, dt);
  // Ultimate cinematic: slow the world down, then ramp back to normal.
  if (m.ultCine) {
    const el = performance.now() - m.ultCine.start;
    if (el >= ULT_CINE_MS || m.phase === 'over') {
      m.ultCine = null;
      m.timeScale = 1;
    } else if (el < 180) m.timeScale = 0.06;
    else if (el < 700) m.timeScale = 0.14;
    else { const p = (el - 700) / Math.max(1, ULT_CINE_MS - 700); m.timeScale = 0.14 + (1 - 0.14) * p * p; }
  } else {
    m.timeScale = 1;
  }
  const sdt = realDt * m.timeScale;
  // Hitstop freezes the simulation (but the frame still renders).
  if (m.hitstop > 0) {
    m.hitstop -= realDt;
    return;
  }
  m.time += sdt;
  if (m.phase === 'intro') {
    m.introT += sdt;
    if (m.introT >= INTRO_MS) m.phase = 'fight';
    return;
  }
  if (m.phase === 'fight') {
    m.timer -= sdt / 1000;
    if (m.timer <= 0) {
      m.timer = 0;
      const [f0, f1] = m.fighters;
      const r0 = f0.hp / f0.def.maxHp;
      const r1 = f1.hp / f1.def.maxHp;
      if (f0.hp === f1.hp) {
        m.draw = true;
        m.roundWinner = null;
      } else {
        m.roundWinner = r0 > r1 ? 0 : 1;
        const loser = m.fighters[m.roundWinner === 0 ? 1 : 0];
        loser.ko = true;
        loser.atk = '';
      }
      m.phase = 'roundEnd';
      m.roundEndT = 0;
      if (sound) sound.count(true);
      return;
    }
  }
  if (m.phase === 'roundEnd') {
    m.roundEndT += sdt;
    if (m.roundEndT >= ROUND_END_MS) {
      if (m.draw) {
        // A drawn round is replayed with no win awarded.
        resetFightersForRound(m);
        return;
      }
      m.wins[m.roundWinner] += 1;
      if (m.wins[m.roundWinner] >= ROUNDS_TO_WIN) {
        m.winner = m.roundWinner;
        m.phase = 'over';
        m.overT = 0;
        if (sound) sound.ko();
      } else {
        m.round += 1;
        resetFightersForRound(m);
      }
    }
    return;
  }
  if (m.phase === 'over') {
    m.overT += sdt;
    return;
  }

  const hooksFor = (idx) => {
    const f = m.fighters[idx];
    const foe = m.fighters[idx === 0 ? 1 : 0];
    return {
      sound,
      onFloat: (target, text, color, big) => addFloater(m, target, text, color, big),
      applyUltEffect: (who, u) => {
        applyUltEffect(m, who, u, sound);
        // Foe-side ultimate effects travel as their own message so they
        // land on the defender's machine even if snapshots are late.
        if (net && (u.effect === 'timestop' || u.effect === 'ultlock')) {
          net.onEffect(u.effect, u.durationMs || 0, who.atkSeq);
        }
      },
      onUltCinematic: (who) => {
        m.ultCine = { idx: m.fighters.indexOf(who), seq: who.atkSeq, start: performance.now(), dur: ULT_CINE_MS };
      },
      tryHit: (att, def, move, isUlt) => {
        const reach = move.kind === 'dash' ? 112 : move.range;
        const inFront = (def.x - att.x) * att.facing >= -40;
        if (inFront && Math.abs(def.x - att.x) <= reach + 62 && Math.abs(def.y - att.y) < 145) {
          if (net && m.fighters.indexOf(att) === net.side) {
            // Online: the attacker decides the hit on its own screen and
            // tells the defender; the defender applies it once. No damage
            // is applied to the puppet here.
            net.onHit(att.atk, att.atkSeq, def);
          } else {
            applyDamage(m, att, def, move, isUlt, sound);
          }
        }
      },
      spawnProjectile: (att, move) => {
        m.projectiles.push({
          x: att.x + att.facing * 96, y: 185 + att.y, vx: att.facing * move.range,
          owner: m.fighters.indexOf(att), move, color: att.def.color, accent: att.def.accent, dead: false,
          atk: att.atk, seq: att.atkSeq,
        });
        spawnParticles(m, att.x + att.facing * 96, GROUND - att.y - 185, att.def.accent, 6, 2);
      },
      spawnStrike: (att, move) => {
        const tx = move.range >= 900 ? foe.x : att.x + att.facing * move.range * 0.8;
        m.strikes.push({ x: tx, life: 0, color: att.def.color, big: att.atk === 'ult' });
        const inR = move.range >= 900 || Math.abs(foe.x - att.x) <= move.range + 35;
        if (inR && foe.y <= 82) {
          if (net && m.fighters.indexOf(att) === net.side) {
            net.onHit(att.atk, att.atkSeq, foe);
          } else {
            applyDamage(m, att, foe, move, att.atk === 'ult', sound);
          }
        }
      },
      onJump: (who) => { spawnParticles(m, who.x, GROUND, '#94a3b8', 5, 1.4); if (sound) sound.jump(); },
      onLand: (who) => { spawnParticles(m, who.x, GROUND, '#94a3b8', 4, 1.2); },
    };
  };

  if (net) {
    // Online: step only the local fighter (in1 is always the local
    // player's input, whichever side they are); the remote one is a
    // puppet driven by snapshots (applyRemote), never by local input.
    const localIdx = net.side;
    const remoteIdx = 1 - net.side;
    updateFighter(m.fighters[localIdx], m.fighters[remoteIdx], in1, sdt, m.time, hooksFor(localIdx));
    net.applyRemote(m, sdt, realDt);
  } else {
    updateFighter(m.fighters[0], m.fighters[1], in1, sdt, m.time, hooksFor(0));
    updateFighter(m.fighters[1], m.fighters[0], in2, sdt, m.time, hooksFor(1));
  }
  resolveBodyCollision(m);

  for (const p of m.projectiles) {
    p.x += p.vx * (sdt / 16.7);
    if (p.x < -40 || p.x > W + 40) { p.dead = true; continue; }
    const target = m.fighters[p.owner === 0 ? 1 : 0];
    const ownerF = m.fighters[p.owner];
    if (!target || !ownerF) continue;
    if (Math.abs(p.x - target.x) < 72 && Math.abs(p.y - (185 + target.y)) < 144) {
      if (net) {
        // Online: a local projectile that touches the puppet sends a hit
        // event; a remote projectile is only a visual copy — its damage
        // arrives as the attacker's hit event, never twice.
        p.dead = true;
        spawnParticles(m, target.x, GROUND - target.y - 185, p.accent, 8, 2.4);
        if (p.owner === net.side && p.atk && typeof p.seq === 'number') {
          net.onHit(p.atk, p.seq, target);
        }
        continue;
      }
      p.dead = true;
      applyDamage(m, ownerF, target, p.move, false, sound);
    }
  }
  m.projectiles = m.projectiles.filter((p) => !p.dead);
  for (const pt of m.particles) {
    pt.life += sdt;
    pt.x += pt.vx * (sdt / 16.7);
    pt.y += pt.vy * (sdt / 16.7);
    pt.vy += pt.grav * (sdt / 16.7);
  }
  m.particles = m.particles.filter((p) => p.life < p.max);
  for (const fl of m.floaters) { fl.life += sdt; fl.y -= sdt * 0.03; }
  m.floaters = m.floaters.filter((f) => f.life < 800);
  for (const s of m.strikes) s.life += sdt;
  m.strikes = m.strikes.filter((s) => s.life < 380);
  m.shake = Math.max(0, m.shake - sdt * 0.03);
  m.flash = Math.max(0, m.flash - sdt * 0.0012);

  // A KO during the fight ends the round after a short beat.
  if (m.roundWinner !== null && m.phase === 'fight') {
    m.overT += sdt;
    if (m.overT > 1000) {
      m.phase = 'roundEnd';
      m.roundEndT = 0;
      if (sound) sound.ko();
    }
  }
}
