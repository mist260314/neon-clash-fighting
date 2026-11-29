// VS CPU brain for NEON CLASH — a simple, readable opponent.
// It thinks on an interval, then follows one plan until the next think:
// approach, attack at range, block sometimes, jump away from incoming
// projectiles and sky strikes, and fire its ultimate when it is ready.
// It never plans an ultimate while sealed — a sealed AI that only wants
// its ultimate would freeze for the whole 10 seconds.
import { moveOf } from './moves.js';

const EMPTY = { left: false, right: false, jump: false, crouch: false, a1: false, a2: false, a3: false, ult: false };

const CFG = {
  easy: { think: 430, block: 0.08, aggro: 0.55, blockRange: 175, evade: 0, combo: 0, ultRange: 420, closeRange: 128 },
  normal: { think: 260, block: 0.28, aggro: 0.75, blockRange: 175, evade: 0, combo: 0, ultRange: 420, closeRange: 128 },
  hard: { think: 95, block: 0.8, aggro: 1, blockRange: 235, evade: 0.4, combo: 0.85, ultRange: 610, closeRange: 180 },
};

export class CPU {
  constructor(difficulty) {
    this.cfg = CFG[difficulty] || CFG.normal;
    this.nextThink = 0;
    this.plan = { ...EMPTY };
    this.planUntil = 0;
  }

  input(me, foe, now) {
    const cfg = this.cfg;
    if (now >= this.nextThink) {
      this.nextThink = now + cfg.think * (0.7 + Math.random() * 0.6);
      const plan = { ...EMPTY };
      const dist = foe.x - me.x;
      const adist = Math.abs(dist);
      const dirRight = dist > 0;
      const moves = me.def.moves;
      const foeMove = foe.atk ? moveOf(foe.def, foe.atk) : null;
      const pick = (kind) => {
        const i = moves.findIndex((mm) => mm.kind === kind);
        if (i < 0) return false;
        if (i === 0) plan.a1 = true; else if (i === 1) plan.a2 = true; else plan.a3 = true;
        return true;
      };
      const anyAttack = () => {
        const p = Math.random();
        if (p < 0.45) plan.a1 = true; else if (p < 0.75) plan.a2 = true; else plan.a3 = true;
      };
      if (cfg.combo > 0 && foe.hitT > 0 && adist < 200 && Math.random() < cfg.combo) {
        anyAttack();
      } else if (foe.atk && adist < cfg.blockRange && Math.random() < cfg.block) {
        plan.crouch = true;
      } else if (cfg.evade > 0 && foe.atk && foeMove && (foeMove.kind === 'strike' || foeMove.kind === 'projectile') && Math.random() < cfg.evade) {
        plan.jump = true;
      } else if (me.energy >= 100 && me.ultLockUntil <= now
        && (adist < cfg.ultRange || me.def.ult.kind === 'strike'
          || (me.def.ult.kind === 'buff' && (me.def.ult.effect !== 'heal' || me.hp < me.def.maxHp * 0.85)))) {
        plan.ult = true;
      } else if (adist > 400) {
        if (dirRight) plan.right = true; else plan.left = true;
        if (Math.random() < 0.45 * cfg.aggro) pick('projectile') || pick('strike');
        if (Math.random() < 0.18) plan.jump = true;
      } else if (adist > cfg.closeRange) {
        if (dirRight) plan.right = true; else plan.left = true;
        if (Math.random() < 0.5 * cfg.aggro) pick('dash');
        if (Math.random() < 0.1) plan.jump = true;
      } else if (Math.random() < cfg.aggro) {
        anyAttack();
      } else if (Math.random() < 0.15) {
        if (dirRight) plan.left = true; else plan.right = true;
      } else {
        plan.crouch = Math.random() < 0.5;
      }
      this.plan = plan;
      this.planUntil = now + cfg.think * 0.9;
    }
    return now <= this.planUntil ? this.plan : { ...EMPTY };
  }
}
