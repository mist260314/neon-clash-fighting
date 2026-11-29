// Online match driver for NEON CLASH: the P2P fight itself.
// Design: each machine simulates only its own fighter. The opponent on
// your screen is a puppet driven by snapshots (~20 per second) sent by
// the other machine: position, HP, meter, facing, crouch, current attack
// and timed-effect timers. Hits are attacker-authoritative — when your
// attack lands on your screen you send a hit event and the other machine
// applies the damage once, using its own fighter's real state (block,
// crit, invincibility, mirror). That way both machines always agree on
// who got hit, and a lost snapshot can never delete a hit. Meter for the
// attacker comes back as a hitack confirmation from the defender.
import { GROUND } from './config.js';
import { moveOf, atkDuration, atkStartup } from './moves.js';
import {
  addFloater, applyDamage, applyRawDamage, endRoundByKo, spawnParticles,
} from './combat.js';

const SNAP_MS = 50;
const ULT_CINE_MS = 1150;

export function createOnlineDriver(m, side, net, sound) {
  const driver = {
    m, side, net, sound,
    remoteSnap: null, appliedSnap: null,
    lastRemoteSeq: -1, remoteAtkStart: 0,
    pendingStrike: null,
    hitProcessed: new Set(), remoteAtkSeen: new Map(),
    hitAckSeen: new Set(), effectSeen: new Set(),
    syncTimer: null,
    rematchMine: false, rematchTheirs: false,
    declared: false, peerLeft: false,
    lastFight: null,
    onRematchAgreed: null, // () => void — both sides pressed rematch

    get localIdx() { return this.side; },
    get remoteIdx() { return 1 - this.side; },

    // The object updateMatch() takes as its 6th argument in online mode.
    get netHooks() {
      return {
        side: this.side,
        onHit: (atk, seq, foe) => this.sendHit(atk, seq, foe),
        onEffect: (effect, dur, seq) => this.sendEffect(effect, dur, seq),
        onReflect: (dmg) => this.net.send({ t: 'reflectdmg', dmg }),
        applyRemote: (mm, sdt, realDt) => this.applyRemote(mm, sdt, realDt),
      };
    },

    start() {
      // Net callbacks stay owned by main.js (it routes lobby messages and
      // forwards fight messages here); the driver only runs the timer.
      this.stopTimer();
      this.syncTimer = setInterval(() => this.sendSnapshot(), SNAP_MS);
    },
    stop() {
      this.stopTimer();
    },
    stopTimer() {
      if (this.syncTimer) { clearInterval(this.syncTimer); this.syncTimer = null; }
    },

    // One snapshot of the local fighter. Effect timers go out as
    // milliseconds remaining, so the puppet shows the same countdowns.
    snapshot() {
      const f = this.m.fighters[this.side];
      const t = this.m.time;
      return {
        x: Math.round(f.x), y: Math.round(f.y),
        hp: Math.round(f.hp), energy: Math.round(f.energy),
        facing: f.facing, crouch: f.crouch, atk: f.atk, seq: f.atkSeq,
        ko: f.ko, hitT: Math.round(f.hitT),
        eff: {
          inv: Math.max(0, Math.round(f.invUntil - t)),
          bst: Math.max(0, Math.round(f.atkBoostUntil - t)),
          ref: Math.max(0, Math.round(f.reflectUntil - t)),
          lok: Math.max(0, Math.round(f.ultLockUntil - t)),
          frz: Math.max(0, Math.round(f.frozenUntil - t)),
        },
      };
    },
    sendSnapshot() {
      if (!this.m || this.m.phase === 'over') return;
      this.net.send({ t: 'snap', snap: this.snapshot() });
    },

    // Drive the puppet from the latest snapshot. Position eases toward
    // the snapshot (snaps straight to it when far off); hitstun decays
    // on real time so a frozen hit flash always clears, even while an
    // ultimate cinematic slows the world down.
    applyRemote(mm, sdt, realDt) {
      const f = mm.fighters[this.remoteIdx];
      const local = mm.fighters[this.side];
      f.hitT = Math.max(0, f.hitT - realDt);
      f.pushVx = 0;
      if (f.poisonUntil > 0 && f.poisonUntil < mm.time) f.poisonUntil = 0;
      const snap = this.remoteSnap;
      if (!snap) return;
      const dx = snap.x - f.x;
      const k = Math.abs(dx) > 200 ? 1 : 1 - Math.exp(-sdt / 38);
      f.moving = Math.abs(dx) > 5 && snap.y === 0;
      if (f.moving) f.walkPhase += sdt * 0.02 * (f.def.walkSpeed / 4.8);
      f.x += dx * k;
      f.y = snap.y;
      f.hp = snap.hp;
      f.energy = snap.energy;
      f.facing = snap.facing >= 0 ? 1 : -1;
      f.crouch = snap.crouch;
      f.ko = snap.ko;
      if (snap !== this.appliedSnap) {
        this.appliedSnap = snap;
        if (typeof snap.hitT === 'number') f.hitT = Math.max(0, Math.min(480, snap.hitT));
        if (snap.eff) {
          const e = snap.eff;
          // Effect timers only ever extend, never shorten: an older
          // snapshot must not switch an effect off early.
          if (e.inv) f.invUntil = Math.max(f.invUntil, mm.time + e.inv);
          if (e.bst) f.atkBoostUntil = Math.max(f.atkBoostUntil, mm.time + e.bst);
          if (e.ref) f.reflectUntil = Math.max(f.reflectUntil, mm.time + e.ref);
          if (e.lok) f.ultLockUntil = Math.max(f.ultLockUntil, mm.time + e.lok);
          if (e.frz) f.frozenUntil = Math.max(f.frozenUntil, mm.time + e.frz);
        }
      }
      f.frozen = f.frozenUntil > mm.time;
      // The puppet's HP hitting zero ends the round, same as a local KO.
      if (f.hp <= 0 && !f.ko) {
        f.ko = true;
        f.atk = '';
        endRoundByKo(mm, f);
      }
      const atk = snap.atk || '';
      if (snap.seq !== this.lastRemoteSeq) {
        this.lastRemoteSeq = snap.seq;
        this.remoteAtkStart = performance.now();
        if (atk) {
          const mv = moveOf(f.def, atk);
          this.remoteAtkSeen.set(snap.seq, performance.now());
          if (atk === 'ult' && mm.phase === 'fight') {
            mm.ultCine = { idx: this.remoteIdx, seq: snap.seq, start: performance.now(), dur: ULT_CINE_MS };
            if (this.sound) this.sound.ult();
          }
          if (mv && mm.phase === 'fight') {
            if (mv.kind === 'projectile') {
              mm.projectiles.push({
                x: snap.x + f.facing * 96, y: 185 + snap.y, vx: f.facing * mv.range,
                owner: this.remoteIdx, move: mv, color: f.def.color, accent: f.def.accent,
                dead: false, atk, seq: snap.seq,
              });
              spawnParticles(mm, snap.x + f.facing * 96, GROUND - snap.y - 185, f.def.accent, 6, 2);
            } else if (mv.kind === 'strike') {
              // A sky strike lands a moment after it starts: remember it
              // and draw the bolt when its startup has passed. Damage
              // still comes only from the attacker's hit event.
              this.pendingStrike = { atk, at: mm.time + atkStartup(atk), x: snap.x, facing: f.facing };
            }
          }
        }
      }
      f.atk = atk;
      f.atkT = atk ? performance.now() - this.remoteAtkStart : 0;
      // If snapshots stop arriving mid-attack, the puppet must not stay
      // frozen in its attack pose forever.
      if (f.atk && f.atkT > atkDuration(f.atk) + 150) { f.atk = ''; f.atkT = 0; }
      const pend = this.pendingStrike;
      if (pend && mm.time >= pend.at) {
        this.pendingStrike = null;
        const mv = moveOf(f.def, pend.atk);
        if (mv && mv.kind === 'strike') {
          mm.strikes.push({
            x: mv.range >= 900 ? local.x : pend.x + pend.facing * mv.range * 0.8,
            life: 0, color: f.def.color, big: pend.atk === 'ult',
          });
        }
      }
    },

    // My attack landed on my screen: tell the defender, and show the
    // hit feedback locally. Damage is applied on the defender's machine
    // only — never here — so a hit can never count twice.
    sendHit(atk, seq, foe) {
      if (!this.net) return;
      this.net.send({ t: 'hit', atk, seq });
      if (foe) spawnParticles(this.m, foe.x, GROUND - foe.y - 225, '#ffffff', 10, 3);
      if (this.sound) this.sound.hit(atk === 'ult');
    },

    // A foe-side ultimate effect (time stop / ultimate seal) goes to the
    // other machine as its own message, so it lands even if the next
    // snapshot is late.
    sendEffect(effect, dur, seq) {
      if (!this.net) return;
      this.net.send({ t: 'effect', effect, dur, seq });
    },

    handleRemoteHit(msg) {
      const m = this.m;
      if (!m || m.phase !== 'fight') return;
      const atk = msg.atk, seq = msg.seq;
      if (atk !== 'a1' && atk !== 'a2' && atk !== 'a3' && atk !== 'ult') return;
      if (typeof seq !== 'number' || this.hitProcessed.has(seq)) return;
      const seenAt = this.remoteAtkSeen.get(seq);
      if (typeof seenAt === 'number' && performance.now() - seenAt > 5000) return;
      this.hitProcessed.add(seq);
      const rf = m.fighters[this.remoteIdx];
      const local = m.fighters[this.side];
      const mv = moveOf(rf.def, atk);
      if (mv && !local.ko) {
        // Attacker meter comes back as a confirmation: the defender
        // works out what the attacker earned (+9 per normal hit, +0 for
        // an ultimate, +0 when invincible or mirroring blocked it) and
        // sends it over; the attacker adds it on its own machine.
        const gain = (local.invUntil > m.time || local.reflectUntil > m.time) ? 0 : (atk === 'ult' ? 0 : 9);
        applyDamage(m, rf, local, mv, atk === 'ult', this.sound, {
          onReflect: (dmg) => this.net.send({ t: 'reflectdmg', dmg }),
        });
        this.net.send({ t: 'hitack', seq, gain });
      }
    },

    handleHitAck(msg) {
      const m = this.m;
      if (!m || m.phase !== 'fight') return;
      const seq = msg.seq, gain = msg.gain;
      if (typeof seq !== 'number' || typeof gain !== 'number' || gain < 0 || gain > 9) return;
      if (this.hitAckSeen.has(seq)) return;
      this.hitAckSeen.add(seq);
      if (gain > 0) {
        const me = m.fighters[this.side];
        me.energy = Math.min(100, me.energy + gain);
      }
    },

    handleEffect(msg) {
      const m = this.m;
      if (!m || m.phase !== 'fight') return;
      const key = `${msg.effect}:${msg.seq}`;
      if (this.effectSeen.has(key)) return;
      this.effectSeen.add(key);
      const me = m.fighters[this.side];
      // True invincibility is judged on the machine that would suffer
      // the effect: an invincible fighter shrugs off time stop and seals.
      if (me.invUntil > m.time) {
        addFloater(m, me, 'INVINCIBLE! EFFECT BLOCKED', '#facc15', true);
        return;
      }
      if (msg.effect === 'timestop') {
        me.frozenUntil = m.time + (msg.dur || 2000);
        me.frozen = true;
        addFloater(m, me, 'TIME STOP!', '#67e8f9', true);
      } else if (msg.effect === 'ultlock') {
        me.ultLockUntil = m.time + (msg.dur || 10000);
        addFloater(m, me, 'ULTIMATE SEALED!', '#facc15', true);
      }
    },

    handleMessage(msg) {
      if (!msg || typeof msg !== 'object') return;
      const m = this.m;
      if (msg.t === 'snap') {
        this.remoteSnap = msg.snap;
      } else if (msg.t === 'hit') {
        this.handleRemoteHit(msg);
      } else if (msg.t === 'hitack') {
        this.handleHitAck(msg);
      } else if (msg.t === 'effect') {
        this.handleEffect(msg);
      } else if (msg.t === 'reflectdmg') {
        if (m && typeof msg.dmg === 'number' && msg.dmg > 0) {
          applyRawDamage(m, m.fighters[this.side], msg.dmg);
        }
      } else if (msg.t === 'winner') {
        const wIdx = msg.winner === 'host' ? 0 : 1;
        if (m && m.phase !== 'over') {
          if (Array.isArray(msg.wins) && msg.wins.length === 2) m.wins = [msg.wins[0] | 0, msg.wins[1] | 0];
          m.winner = wIdx;
          m.roundWinner = wIdx;
          m.phase = 'over';
          m.overT = 0;
        }
      } else if (msg.t === 'rematch') {
        this.rematchTheirs = true;
        if (this.rematchMine && this.onRematchAgreed) this.onRematchAgreed();
      }
      // 'tolobby' is intercepted by main.js (it owns the lobby), so it
      // never reaches this handler.
    },

    sendWinner(winnerIdx, wins) {
      if (!this.net) return;
      this.net.send({ t: 'winner', winner: winnerIdx === 0 ? 'host' : 'guest', wins: [wins[0], wins[1]] });
    },

    sendRematch() {
      this.rematchMine = true;
      if (this.net) this.net.send({ t: 'rematch' });
      if (this.rematchTheirs && this.onRematchAgreed) this.onRematchAgreed();
    },

    sendTolobby(loserSide, stageId) {
      if (!this.net) return;
      this.net.applyReturnState(loserSide, stageId);
      this.net.send({ t: 'tolobby', loser: loserSide, stage: stageId, tie: false });
      this.net.sendLobby();
    },

    // Fresh state for a rematch on the same connection: the hit/effect
    // dedupe sets must not carry over, or the new fight's first attacks
    // would be swallowed as replays of the last fight's.
    resetForRematch() {
      this.remoteSnap = null;
      this.appliedSnap = null;
      this.lastRemoteSeq = -1;
      this.remoteAtkStart = 0;
      this.pendingStrike = null;
      this.hitProcessed = new Set();
      this.remoteAtkSeen = new Map();
      this.hitAckSeen = new Set();
      this.effectSeen = new Set();
      this.rematchMine = false;
      this.rematchTheirs = false;
      this.declared = false;
      this.peerLeft = false;
    },
  };
  return driver;
}
