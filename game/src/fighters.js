// Fighter state and per-frame movement for NEON CLASH.
// A fighter is plain data; updateFighter steps it one frame. Combat hooks
// (hit attempts, projectiles, strikes, ultimate effects) are supplied by
// combat.js so this file never needs the match object itself.
import { GRAVITY, MAX_X, MIN_X } from './config.js';
import { moveOf, atkDuration, atkStartup } from './moves.js';

const EMPTY_INPUT = { left: false, right: false, jump: false, crouch: false, a1: false, a2: false, a3: false, ult: false };

export function makeFighter(def, x, facing) {
  return {
    def, x, y: 0, vy: 0, pushVx: 0,
    hp: def.maxHp, energy: 0, facing, crouch: false, moving: false, walkPhase: 0,
    atk: '', atkT: 0, atkSeq: 0, hitDone: false, cooldownUntil: [0, 0, 0],
    hitT: 0, poisonUntil: 0, nextPoisonTick: 0, ko: false,
    prevInput: { ...EMPTY_INPUT },
    // Render-side pose blending (filled in by render.js).
    rPose: 'idle', rPrev: 'idle', rBlend: 1, rLastT: 0,
    rAnchorX: -1, rRelH: -1, rAspect: -1,
    // Timed ultimate effects, all in match time (ms).
    invUntil: 0, atkBoostUntil: 0, reflectUntil: 0, ultLockUntil: 0,
    frozenUntil: 0, frozen: false, _lockMsgT: 0,
    baseH: (def.id === 'titan' || def.id === 'pan') ? 320 : 300,
  };
}

// Which animation frame a fighter shows right now.
export function poseFor(f) {
  if (f.ko) return 'ko';
  if (f.frozen) return 'idle';
  if (f.hitT > 40) return 'hurt';
  if (f.atk) {
    const mv = moveOf(f.def, f.atk);
    const st = atkStartup(f.atk);
    if (f.atkT < st) {
      if (f.atk === 'ult' || (mv && (mv.kind === 'projectile' || mv.kind === 'strike' || mv.kind === 'buff'))) return 'charge';
      if (mv && mv.kind === 'dash') return 'crouch';
      return 'idle';
    }
    if (f.atkT > atkDuration(f.atk) * 0.78) return 'idle';
    if (mv) {
      if (mv.kind === 'dash') return 'lunge';
      if (mv.kind === 'projectile' || mv.kind === 'strike' || mv.kind === 'buff') return 'cast';
    }
    return f.atkSeq % 2 === 0 ? 'punch' : 'kick';
  }
  if (f.y > 0) return 'jump';
  if (f.crouch) return 'crouch';
  if (f.moving) {
    const s = Math.floor(f.walkPhase / 1.55) % 4;
    return s === 0 ? 'walk1' : s === 2 ? 'walk2' : 'idle';
  }
  return 'idle';
}

// Try to start an attack. Returns true when it started.
// now = match time in ms. hooks: { applyUltEffect, onUltCinematic, sound }.
export function startAttack(f, atk, now, hooks) {
  if (f.atk || f.ko || f.hitT > 0) return false;
  if (atk === 'ult') {
    // A sealed ultimate cannot fire at all — and costs no meter.
    if (f.ultLockUntil > now) {
      if (now - (f._lockMsgT || 0) > 700) {
        f._lockMsgT = now;
        if (hooks.onFloat) hooks.onFloat(f, 'ULTIMATE SEALED!', '#facc15', false);
      }
      return false;
    }
    if (f.energy < 100) return false;
    f.energy = 0;
    if (hooks.sound) hooks.sound.ult();
    const u = f.def.ult;
    if (u && u.kind === 'buff' && hooks.applyUltEffect) hooks.applyUltEffect(f, u);
  } else {
    const idx = atk === 'a1' ? 0 : atk === 'a2' ? 1 : 2;
    if (now < (f.cooldownUntil[idx] || 0)) return false;
    const mv = f.def.moves[idx];
    if (mv) f.cooldownUntil[idx] = now + mv.cooldownMs;
    if (hooks.sound) hooks.sound.swing();
  }
  f.atk = atk;
  f.atkT = 0;
  f.hitDone = false;
  f.atkSeq += 1;
  f.crouch = false;
  if (atk === 'ult' && hooks.onUltCinematic) hooks.onUltCinematic(f);
  return true;
}

// Step one fighter one frame. dt is real milliseconds (already time-scaled).
// hooks: { tryHit, spawnProjectile, spawnStrike, startAttack (bound), sound,
//          onLand, onJump }.
export function updateFighter(f, foe, input, dt, now, hooks) {
  const step = dt / 16.7;
  if (f.poisonUntil > now && !f.ko && now >= f.nextPoisonTick) {
    f.nextPoisonTick = now + 500;
    if (f.invUntil <= now) {
      f.hp = Math.max(1, f.hp - 6);
      if (hooks.onFloat) hooks.onFloat(f, 'POISON', '#a3e635', false);
    }
  }
  f.hitT = Math.max(0, f.hitT - dt);
  f.frozen = f.frozenUntil > now;
  if (f.frozen) {
    f.moving = false;
    f.crouch = false;
    f.prevInput = { ...input };
    return;
  }
  if (f.atk) {
    const mv = moveOf(f.def, f.atk);
    f.atkT += dt;
    if (mv && mv.kind === 'dash') f.x += f.facing * 11.3 * step;
    if (mv && !f.hitDone && f.atkT >= atkStartup(f.atk)) {
      f.hitDone = true;
      if (mv.kind === 'buff') {
        // Buff ultimates already applied their effect at startAttack.
      } else if (mv.kind === 'projectile') {
        if (hooks.spawnProjectile) hooks.spawnProjectile(f, mv);
      } else if (mv.kind === 'strike') {
        if (hooks.spawnStrike) hooks.spawnStrike(f, mv);
      } else if (hooks.tryHit) {
        hooks.tryHit(f, foe, mv, f.atk === 'ult');
      }
    }
    if (f.atkT >= atkDuration(f.atk)) f.atk = '';
  }
  const canAct = !f.atk && f.hitT <= 0 && !f.ko;
  f.moving = false;
  if (canAct) {
    f.crouch = input.crouch && f.y === 0;
    if (input.jump && !f.prevInput.jump && f.y === 0 && !f.crouch) {
      f.vy = f.def.jumpPower;
      f.y = 0.1;
      if (hooks.onJump) hooks.onJump(f);
    }
    if (!f.crouch) {
      if (input.left) { f.x -= f.def.walkSpeed * step; f.moving = true; }
      if (input.right) { f.x += f.def.walkSpeed * step; f.moving = true; }
    }
    if (input.a1 && !f.prevInput.a1) startAttack(f, 'a1', now, hooks);
    else if (input.a2 && !f.prevInput.a2) startAttack(f, 'a2', now, hooks);
    else if (input.a3 && !f.prevInput.a3) startAttack(f, 'a3', now, hooks);
    else if (input.ult && !f.prevInput.ult) startAttack(f, 'ult', now, hooks);
  } else {
    f.crouch = false;
  }
  if (f.moving && f.y === 0) f.walkPhase += dt * 0.02 * (f.def.walkSpeed / 4.8);
  if (f.y > 0 || f.vy > 0) {
    f.y += f.vy * step;
    f.vy -= GRAVITY * step;
    if (f.y <= 0) {
      f.y = 0; f.vy = 0;
      if (hooks.onLand) hooks.onLand(f);
    }
  }
  if (Math.abs(f.pushVx) > 0.05) {
    f.x += f.pushVx * step;
    f.pushVx *= Math.pow(0.82, step);
  } else {
    f.pushVx = 0;
  }
  f.x = Math.max(MIN_X, Math.min(MAX_X, f.x));
  if (!f.atk) f.facing = foe.x >= f.x ? 1 : -1;
  f.prevInput = { ...input };
}
