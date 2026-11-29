// Rendering for NEON CLASH: real anime frames on canvas, stage art, HUD,
// title / select / versus / match-over screens. All text is English.
import { BATTLE_SPRITES, FIGHTERS, FRAMES, GROUND, H, PORTRAITS, STAGES, W, fighterById, stageById } from './config.js';
import { poseFor } from './fighters.js';

const imgCache = new Map();

export function getImage(src) {
  let im = imgCache.get(src);
  if (!im) {
    im = new Image();
    im.src = src;
    imgCache.set(src, im);
  }
  return im.complete && im.naturalWidth > 0 ? im : null;
}

function decodeOne(src) {
  const im = new Image();
  im.src = src;
  const loaded = new Promise((res) => {
    if (im.complete && im.naturalWidth > 0) res();
    else { im.onload = () => res(); im.onerror = () => res(); }
  });
  return loaded.then(() => { if (im.decode) return im.decode().catch(() => {}); });
}

// Load every frame, portrait and stage up front so the fight never flashes.
export function preloadAssets(fighterIds, stageIds) {
  const jobs = [];
  for (const id of fighterIds) {
    for (const pose of Object.keys(FRAMES[id] || {})) jobs.push(decodeOne(`assets/anim/${id}-${pose}.webp`));
    jobs.push(decodeOne(PORTRAITS[id]));
    jobs.push(decodeOne(BATTLE_SPRITES[id]));
  }
  for (const s of stageIds) {
    const st = stageById(s);
    jobs.push(decodeOne(st.src));
    jobs.push(decodeOne(st.thumb));
  }
  return Promise.all(jobs);
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function wrapText(ctx, text, maxWidth) {
  const words = text.split(' ');
  const lines = [];
  let cur = '';
  for (const w of words) {
    const t = cur ? cur + ' ' + w : w;
    if (ctx.measureText(t).width > maxWidth && cur) { lines.push(cur); cur = w; }
    else cur = t;
  }
  if (cur) lines.push(cur);
  return lines;
}

function drawPortraitCover(ctx, src, x, y, w, h) {
  const im = getImage(src);
  if (!im) return false;
  const iw = im.naturalWidth, ih = im.naturalHeight;
  const scale = Math.max(w / iw, h / ih);
  const sw = w / scale, sh = h / scale;
  const sx = (iw - sw) / 2, sy = Math.max(0, (ih - sh) * 0.28);
  ctx.drawImage(im, sx, sy, sw, sh, x, y, w, h);
  return true;
}

function drawSpriteContain(ctx, src, x, y, w, h) {
  const im = getImage(src);
  if (!im) return false;
  const scale = Math.min(w / im.naturalWidth, h / im.naturalHeight);
  const dw = im.naturalWidth * scale, dh = im.naturalHeight * scale;
  ctx.drawImage(im, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
  return true;
}

// ---------- fighters ----------

function frameImage(id, pose) {
  return getImage(`assets/anim/${id}-${pose}.webp`);
}

export function drawFighter(ctx, f, time) {
  const feetY = GROUND - f.y;
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.beginPath();
  ctx.ellipse(f.x, GROUND + 8, Math.max(40, 92 - f.y * 0.2), 12, 0, 0, Math.PI * 2);
  ctx.fill();
  const baseH = f.baseH;
  const frames = FRAMES[f.def.id] || FRAMES.kaze;
  const pose = poseFor(f);
  let effPose = pose;
  if (!frameImage(f.def.id, pose) && f.rPose !== pose && frameImage(f.def.id, f.rPose)) effPose = f.rPose;
  const frame = frames[effPose] || frames.idle;
  // Full-meter aura.
  if (f.energy >= 100 && !f.ko) {
    const pulse = 0.55 + Math.sin(time * 0.012) * 0.25;
    const g = ctx.createRadialGradient(f.x, feetY - baseH * 0.5, 8, f.x, feetY - baseH * 0.5, 150);
    g.addColorStop(0, `rgba(255,201,60,${0.32 * pulse + 0.14})`);
    g.addColorStop(1, 'rgba(255,201,60,0)');
    ctx.fillStyle = g;
    ctx.fillRect(f.x - 150, feetY - baseH - 26, 300, baseH + 52);
  }
  if (f.poisonUntil > time && !f.ko) {
    ctx.fillStyle = 'rgba(163,230,53,0.14)';
    ctx.beginPath();
    ctx.arc(f.x, feetY - baseH * 0.5, 96, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Ultimate-effect status visuals.
  if (!f.ko) {
    if (f.atkBoostUntil > time) {
      const g2 = ctx.createRadialGradient(f.x, feetY - baseH * 0.5, 8, f.x, feetY - baseH * 0.5, 145);
      g2.addColorStop(0, 'rgba(248,113,113,0.30)');
      g2.addColorStop(1, 'rgba(248,113,113,0)');
      ctx.fillStyle = g2;
      ctx.fillRect(f.x - 145, feetY - baseH - 20, 290, baseH + 40);
    }
    if (f.invUntil > time) {
      ctx.strokeStyle = 'rgba(250,204,21,0.9)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(f.x, feetY - baseH * 0.52, 112, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (f.reflectUntil > time) {
      ctx.strokeStyle = 'rgba(224,231,255,0.85)';
      ctx.lineWidth = 3;
      ctx.setLineDash([12, 9]);
      ctx.beginPath();
      ctx.arc(f.x, feetY - baseH * 0.52, 102, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    if (f.frozenUntil > time) {
      ctx.fillStyle = 'rgba(103,232,249,0.22)';
      ctx.fillRect(f.x - 76, feetY - baseH - 8, 152, baseH + 8);
      ctx.strokeStyle = 'rgba(165,243,252,0.8)';
      ctx.lineWidth = 2;
      ctx.strokeRect(f.x - 76, feetY - baseH - 8, 152, baseH + 8);
      ctx.font = '26px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('❄', f.x, feetY - baseH - 16);
    }
    if (f.ultLockUntil > time) {
      ctx.font = '22px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('🔒', f.x + 44, feetY - baseH - 14);
    }
  }
  const img = frameImage(f.def.id, effPose);
  if (!img) {
    const legacy = getImage(BATTLE_SPRITES[f.def.id]);
    if (!legacy) {
      ctx.fillStyle = f.def.color;
      ctx.globalAlpha = 0.5;
      ctx.fillRect(f.x - 34, feetY - baseH, 68, baseH);
      ctx.globalAlpha = 1;
      return;
    }
    const asp = legacy.naturalWidth / legacy.naturalHeight;
    ctx.save();
    ctx.translate(f.x, feetY);
    ctx.scale(f.facing, 1);
    if (f.hitT > 60) ctx.filter = 'brightness(2.4) saturate(0.35)';
    else if (f.ko) ctx.filter = 'grayscale(0.65) brightness(0.72)';
    ctx.drawImage(legacy, -baseH * asp / 2, -baseH, baseH * asp, baseH);
    ctx.filter = 'none';
    ctx.restore();
    return;
  }
  const dtDraw = f.rLastT > 0 ? Math.min(80, time - f.rLastT) : 16;
  f.rLastT = time;
  if (effPose !== f.rPose) {
    const loco = ['idle', 'walk1', 'walk2', 'crouch'];
    const instant = loco.includes(effPose) && loco.includes(f.rPose);
    f.rPrev = f.rPose;
    f.rPose = effPose;
    f.rBlend = instant ? 1 : 0;
  }
  f.rBlend = Math.min(1, f.rBlend + dtDraw / 40);
  const easeK = 1 - Math.exp(-dtDraw / 55);
  // Frame geometry is [relH, anchorX, aspect] (see config.js FRAMES).
  if (f.rAnchorX < 0) {
    f.rAnchorX = frame[1]; f.rRelH = frame[0]; f.rAspect = frame[2];
  } else {
    f.rAnchorX += (frame[1] - f.rAnchorX) * easeK;
    f.rRelH += (frame[0] - f.rRelH) * easeK;
    f.rAspect += (frame[2] - f.rAspect) * easeK;
  }
  const atkP = f.atk ? Math.min(1, f.atkT / 720) : 0;
  const striking = effPose === 'punch' || effPose === 'kick' || effPose === 'cast';
  const lunge = striking ? Math.sin(Math.min(1, atkP * 1.15) * Math.PI) * (f.atk === 'ult' ? 21 : 13) : 0;
  const bob = effPose === 'idle' && f.y === 0 && !f.ko ? Math.sin(time * 0.004 + f.x * 0.05) * 2.4 : 0;
  const walkBob = f.moving && f.y === 0 && !f.ko ? Math.abs(Math.sin((f.walkPhase / 1.55) * Math.PI)) * 3.2 : 0;
  const hitShake = f.hitT > 60 ? (Math.random() - 0.5) * 6.5 : 0;
  const drawPose = (p, alpha) => {
    const fr = frames[p] || frame;
    const im = frameImage(f.def.id, p);
    if (!im || !fr) return;
    const drawH = baseH * f.rRelH;
    const drawW = drawH * f.rAspect;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(f.x + hitShake, feetY - bob - walkBob);
    ctx.scale(f.facing, 1);
    ctx.translate(lunge, 0);
    if (f.hitT > 60) ctx.filter = 'brightness(2.4) saturate(0.35)';
    else if (f.ko) ctx.filter = 'grayscale(0.65) brightness(0.72)';
    else if (f.atk === 'ult' && striking) ctx.filter = 'brightness(1.18) saturate(1.25)';
    ctx.drawImage(im, -f.rAnchorX * drawW, -drawH, drawW, drawH);
    ctx.filter = 'none';
    ctx.restore();
  };
  if (f.rBlend < 1 && f.rPrev !== f.rPose) {
    drawPose(f.rPrev, 1 - f.rBlend);
    drawPose(f.rPose, f.rBlend);
  } else {
    drawPose(f.rPose, 1);
  }
}

// ---------- arena ----------

function drawStage(ctx, stage) {
  const bg = getImage(stage.src);
  if (bg) {
    const iw = bg.naturalWidth, ih = bg.naturalHeight;
    const scale = Math.max((W + 40) / iw, (H + 40) / ih);
    const dw = iw * scale, dh = ih * scale;
    const dx = -20 - (dw - (W + 40)) / 2;
    const dy = -20 - (dh - (H + 40)) * 0.62;
    ctx.drawImage(bg, dx, dy, dw, dh);
    const shade = ctx.createLinearGradient(0, 0, 0, H);
    shade.addColorStop(0, `rgba(5,6,16,${stage.shadeTop})`);
    shade.addColorStop(0.6, 'rgba(5,6,16,0.05)');
    shade.addColorStop(1, `rgba(5,6,16,${stage.shadeBot})`);
    ctx.fillStyle = shade;
    ctx.fillRect(-20, -20, W + 40, H + 40);
  } else {
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#070a18');
    sky.addColorStop(0.55, '#191038');
    sky.addColorStop(1, '#2b1030');
    ctx.fillStyle = sky;
    ctx.fillRect(-20, -20, W + 40, H + 40);
  }
  ctx.fillStyle = stage.glowL;
  ctx.fillRect(-20, GROUND + 2, 420, 3);
  ctx.fillStyle = stage.glowR;
  ctx.fillRect(W - 400, GROUND + 2, 420, 3);
}

function drawFx(ctx, m) {
  for (const s of m.strikes) {
    const p = s.life / 380;
    ctx.save();
    ctx.globalAlpha = 1 - p;
    ctx.strokeStyle = s.color;
    ctx.lineWidth = s.big ? 9 : 5;
    ctx.beginPath();
    let lx = s.x + (s.big ? -18 : -8);
    ctx.moveTo(lx, 30);
    for (let yy = 30; yy < GROUND - 50; yy += 54) {
      lx += (Math.random() - 0.5) * 34;
      ctx.lineTo(lx, yy);
    }
    ctx.lineTo(s.x, GROUND - 8);
    ctx.stroke();
    ctx.fillStyle = s.color;
    ctx.beginPath();
    ctx.ellipse(s.x, GROUND - 2, (s.big ? 120 : 68) * (0.5 + p * 0.7), 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  for (const p of m.projectiles) {
    const py = GROUND - p.y;
    const g = ctx.createRadialGradient(p.x, py, 2, p.x, py, 28);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.35, p.accent);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(p.x, py, 28, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, py, 10, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const pt of m.particles) {
    ctx.globalAlpha = 1 - pt.life / pt.max;
    ctx.fillStyle = pt.color;
    ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'center';
  for (const fl of m.floaters) {
    ctx.globalAlpha = Math.max(0, 1 - fl.life / 800);
    ctx.font = fl.big ? "900 34px 'Arial Black', sans-serif" : '700 20px sans-serif';
    ctx.fillStyle = fl.color;
    ctx.strokeStyle = 'rgba(0,0,0,0.7)';
    ctx.lineWidth = 4;
    ctx.strokeText(fl.text, fl.x, fl.y);
    ctx.fillText(fl.text, fl.x, fl.y);
  }
  ctx.globalAlpha = 1;
  if (m.flash > 0) {
    ctx.fillStyle = `rgba(255,240,200,${m.flash})`;
    ctx.fillRect(-20, -20, W + 40, H + 40);
  }
}

function hpColor(r) {
  if (r > 0.5) return '#4ade80';
  if (r > 0.25) return '#facc15';
  return '#f87171';
}

function drawHUD(ctx, m) {
  const [f0, f1] = m.fighters;
  const d0 = m.defs[0], d1 = m.defs[1];
  // P1 side.
  ctx.save();
  rr(ctx, 16, 16, 64, 64, 8);
  ctx.clip();
  drawPortraitCover(ctx, PORTRAITS[d0.id], 16, 16, 64, 64);
  ctx.restore();
  ctx.strokeStyle = d0.color;
  ctx.lineWidth = 3;
  rr(ctx, 16, 16, 64, 64, 8);
  ctx.stroke();
  ctx.textAlign = 'left';
  ctx.font = "900 21px 'Arial Black', sans-serif";
  ctx.fillStyle = d0.accent;
  ctx.fillText(`P1 · ${d0.name}`, 92, 34);
  if (d0.stageBuff) {
    const nameW = ctx.measureText(`P1 · ${d0.name}`).width;
    ctx.font = '700 13px sans-serif';
    ctx.fillStyle = '#facc15';
    ctx.fillText('HOME +5%', 92 + nameW + 12, 33);
  }
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  rr(ctx, 92, 40, 460, 22, 6);
  ctx.fill();
  const r0 = Math.max(0, f0.hp / f0.def.maxHp);
  ctx.fillStyle = hpColor(r0);
  if (r0 > 0) { rr(ctx, 92, 40, 460 * r0, 22, 6); ctx.fill(); }
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  rr(ctx, 92, 66, 460, 8, 4);
  ctx.fill();
  ctx.fillStyle = f0.energy >= 100 ? '#ffd94d' : '#f59e0b';
  if (f0.energy > 0) { rr(ctx, 92, 66, 460 * (f0.energy / 100), 8, 4); ctx.fill(); }
  ctx.font = '700 12px sans-serif';
  ctx.fillStyle = '#e5e7eb';
  ctx.fillText(`${Math.round(f0.energy)}%`, 92, 90);
  for (let i = 0; i < 2; i++) {
    ctx.beginPath();
    ctx.arc(170 + i * 22, 86, 7, 0, Math.PI * 2);
    ctx.fillStyle = m.wins[0] > i ? '#ffd94d' : 'rgba(255,255,255,0.18)';
    ctx.fill();
  }
  // P2 side (mirrored).
  ctx.save();
  rr(ctx, 1200, 16, 64, 64, 8);
  ctx.clip();
  drawPortraitCover(ctx, PORTRAITS[d1.id], 1200, 16, 64, 64);
  ctx.restore();
  ctx.strokeStyle = d1.color;
  ctx.lineWidth = 3;
  rr(ctx, 1200, 16, 64, 64, 8);
  ctx.stroke();
  ctx.textAlign = 'right';
  ctx.font = "900 21px 'Arial Black', sans-serif";
  ctx.fillStyle = d1.accent;
  ctx.fillText(`${d1.name} · P2`, 1188, 34);
  if (d1.stageBuff) {
    const nameW = ctx.measureText(`${d1.name} · P2`).width;
    ctx.font = '700 13px sans-serif';
    ctx.fillStyle = '#facc15';
    ctx.fillText('HOME +5%', 1188 - nameW - 12, 33);
  }
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  rr(ctx, 728, 40, 460, 22, 6);
  ctx.fill();
  const r1 = Math.max(0, f1.hp / f1.def.maxHp);
  ctx.fillStyle = hpColor(r1);
  if (r1 > 0) { rr(ctx, 728 + 460 * (1 - r1), 40, 460 * r1, 22, 6); ctx.fill(); }
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  rr(ctx, 728, 66, 460, 8, 4);
  ctx.fill();
  ctx.fillStyle = f1.energy >= 100 ? '#ffd94d' : '#f59e0b';
  if (f1.energy > 0) { rr(ctx, 728 + 460 * (1 - f1.energy / 100), 66, 460 * (f1.energy / 100), 8, 4); ctx.fill(); }
  ctx.font = '700 12px sans-serif';
  ctx.fillStyle = '#e5e7eb';
  ctx.fillText(`${Math.round(f1.energy)}%`, 1188, 90);
  for (let i = 0; i < 2; i++) {
    ctx.beginPath();
    ctx.arc(1110 - i * 22, 86, 7, 0, Math.PI * 2);
    ctx.fillStyle = m.wins[1] > i ? '#ffd94d' : 'rgba(255,255,255,0.18)';
    ctx.fill();
  }
  // Timer.
  ctx.fillStyle = 'rgba(2,6,23,0.72)';
  rr(ctx, 596, 12, 88, 66, 10);
  ctx.fill();
  ctx.strokeStyle = '#22d3ee';
  ctx.lineWidth = 2;
  rr(ctx, 596, 12, 88, 66, 10);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.font = "900 40px 'Arial Black', sans-serif";
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`${Math.ceil(m.timer)}`, 640, 58);
  ctx.font = '700 13px sans-serif';
  ctx.fillStyle = '#9aa3c7';
  ctx.fillText(`ROUND ${m.round}`, 640, 96);
  // Timed-effect countdown chips.
  const items = [];
  [f0, f1].forEach((f) => {
    const n = f.def.name;
    if (f.invUntil > m.time) items.push([`🛡 ${n} INVINCIBLE ${Math.ceil((f.invUntil - m.time) / 1000)}s`, '#facc15']);
    if (f.atkBoostUntil > m.time) items.push([`🔥 ${n} ATTACK x2 ${Math.ceil((f.atkBoostUntil - m.time) / 1000)}s`, '#f87171']);
    if (f.reflectUntil > m.time) items.push([`🪞 ${n} MIRROR ${Math.ceil((f.reflectUntil - m.time) / 1000)}s`, '#e0e7ff']);
    if (f.ultLockUntil > m.time) items.push([`🔒 ${n} ULT SEALED ${Math.ceil((f.ultLockUntil - m.time) / 1000)}s`, '#facc15']);
    if (f.frozenUntil > m.time) items.push([`⏸ ${n} TIME STOP ${Math.ceil((f.frozenUntil - m.time) / 1000)}s`, '#67e8f9']);
  });
  if (items.length) {
    ctx.font = '700 14px sans-serif';
    let totalW = 0;
    const widths = items.map(([t]) => ctx.measureText(t).width + 20);
    totalW = widths.reduce((a, b) => a + b + 8, -8);
    let cx = 640 - totalW / 2;
    items.forEach(([t, c], i) => {
      ctx.fillStyle = 'rgba(2,6,23,0.8)';
      rr(ctx, cx, 108, widths[i], 26, 13);
      ctx.fill();
      ctx.fillStyle = c;
      ctx.textAlign = 'left';
      ctx.fillText(t, cx + 10, 126);
      cx += widths[i] + 8;
    });
  }
  // Bottom hints (hidden on the match-over screen, which has its own footer).
  if (m.phase !== 'over') {
    ctx.textAlign = 'center';
    ctx.font = '700 14px sans-serif';
    ctx.fillStyle = '#9aa3c7';
    if (m.mode === 'online') {
      ctx.fillText('YOU: A/D MOVE · W JUMP · S CROUCH · F/G/H ATTACK · T ULTIMATE', 640, 688);
      ctx.fillText('ARROWS ALSO MOVE · R REMATCH · ESC LEAVE ROOM · M MUTE', 640, 710);
    } else {
      ctx.fillText('P1: A/D MOVE · W JUMP · S CROUCH · F/G/H ATTACK · T ULTIMATE', 640, 688);
      ctx.fillText('P2: ARROWS MOVE/JUMP/CROUCH · J/K/L ATTACK · I ULTIMATE · R REMATCH · ESC SELECT · M MUTE', 640, 710);
    }
  }
  // Online connection indicator (main.js keeps m.netStatus current).
  if (m.mode === 'online' && m.netStatus) {
    ctx.textAlign = 'left';
    ctx.font = '700 13px sans-serif';
    if (m.netStatus.peerLeft) {
      ctx.fillStyle = '#ef4444';
      ctx.fillText('●  OPPONENT LEFT', 16, 700);
    } else if (m.netStatus.connected) {
      ctx.fillStyle = '#4ade80';
      ctx.fillText('●  ONLINE', 16, 700);
    } else {
      ctx.fillStyle = '#facc15';
      ctx.fillText('●  CONNECTING…', 16, 700);
    }
  }
}

function drawBanner(ctx, text, sub, color) {
  ctx.textAlign = 'center';
  ctx.font = "900 84px 'Arial Black', sans-serif";
  ctx.lineWidth = 10;
  ctx.strokeStyle = 'rgba(0,0,0,0.75)';
  ctx.strokeText(text, 640, 330);
  ctx.fillStyle = color || '#ffffff';
  ctx.fillText(text, 640, 330);
  if (sub) {
    ctx.font = '700 26px sans-serif';
    ctx.lineWidth = 6;
    ctx.strokeStyle = 'rgba(0,0,0,0.75)';
    ctx.strokeText(sub, 640, 380);
    ctx.fillStyle = '#e5e7eb';
    ctx.fillText(sub, 640, 380);
  }
}

function drawUltCine(ctx, m) {
  const c = m.ultCine;
  if (!c) return;
  const f = m.fighters[c.idx];
  const def = f.def;
  const fromLeft = c.idx === 0;
  ctx.fillStyle = 'rgba(2,6,23,0.82)';
  ctx.fillRect(0, 240, W, 240);
  ctx.fillStyle = def.color;
  ctx.fillRect(0, 240, W, 4);
  ctx.fillRect(0, 476, W, 4);
  const px = fromLeft ? 90 : 990;
  drawSpriteContain(ctx, BATTLE_SPRITES[def.id], px, 250, 200, 220);
  ctx.textAlign = fromLeft ? 'left' : 'right';
  const tx = fromLeft ? 320 : 960;
  ctx.font = '700 22px sans-serif';
  ctx.fillStyle = '#facc15';
  ctx.fillText('⚡ ULTIMATE', tx, 290);
  ctx.font = "900 44px 'Arial Black', sans-serif";
  ctx.fillStyle = def.accent;
  ctx.fillText(`${def.name} · ${def.title.toUpperCase()}`, tx, 350);
  ctx.font = "900 34px 'Arial Black', sans-serif";
  ctx.fillStyle = '#ffffff';
  ctx.fillText(def.ult.name.toUpperCase(), tx, 405);
  ctx.font = '400 18px sans-serif';
  ctx.fillStyle = '#cbd5e1';
  const lines = wrapText(ctx, def.ult.desc, 600);
  lines.forEach((ln, i) => ctx.fillText(ln, tx, 440 + i * 24));
}

// ---------- match ----------

export function drawMatch(ctx, m, buttons) {
  const shX = m.shake > 0 ? (Math.random() - 0.5) * m.shake : 0;
  const shY = m.shake > 0 ? (Math.random() - 0.5) * m.shake * 0.6 : 0;
  ctx.save();
  ctx.translate(shX, shY);
  drawStage(ctx, m.stage);
  for (const f of m.fighters) drawFighter(ctx, f, m.time);
  drawUltCine(ctx, m);
  drawFx(ctx, m);
  ctx.restore();
  drawHUD(ctx, m);
  if (m.phase === 'intro') {
    const t = m.introT < 600 ? 'READY' : m.introT < 1200 ? 'SET' : 'FIGHT!';
    drawBanner(ctx, t, m.stage.name, t === 'FIGHT!' ? '#4ade80' : '#ffffff');
  } else if (m.phase === 'roundEnd') {
    if (m.draw) drawBanner(ctx, 'DRAW!', 'THE ROUND IS REPLAYED', '#facc15');
    else {
      const w = m.defs[m.roundWinner];
      drawBanner(ctx, `ROUND ${m.round} — ${w.name} WINS`, m.wins[m.roundWinner] + 1 >= 2 ? 'MATCH POINT REACHED' : 'NEXT ROUND', w.accent);
    }
  }
}

// ---------- title ----------

export function drawTitle(ctx, ui, buttons) {
  const stage = stageById('neon');
  drawStage(ctx, stage);
  ctx.fillStyle = 'rgba(2,6,23,0.55)';
  ctx.fillRect(0, 0, W, H);
  drawSpriteContain(ctx, BATTLE_SPRITES.gouki, 60, 300, 300, 380);
  drawSpriteContain(ctx, BATTLE_SPRITES.yuki, 920, 300, 300, 380);
  ctx.textAlign = 'center';
  ctx.font = "900 104px 'Arial Black', sans-serif";
  ctx.shadowColor = '#ff2d78';
  ctx.shadowBlur = 34;
  ctx.fillStyle = '#ffffff';
  ctx.fillText('NEON CLASH', 640, 210);
  ctx.shadowBlur = 0;
  ctx.font = "900 34px 'Arial Black', sans-serif";
  ctx.fillStyle = '#22d3ee';
  ctx.fillText('T W O - P L A Y E R   F I G H T I N G', 640, 262);
  ctx.font = '700 19px sans-serif';
  ctx.fillStyle = '#cbd5e1';
  ctx.fillText('12 FIGHTERS · 2P VERSUS · VS CPU · ONLINE · BEST OF 3 · 6 STAGES', 640, 306);
  const btn = (id, x, y, w, h, label, active, color) => {
    ctx.fillStyle = active ? color : 'rgba(2,6,23,0.85)';
    rr(ctx, x, y, w, h, 12);
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = active ? 4 : 2;
    rr(ctx, x, y, w, h, 12);
    ctx.stroke();
    ctx.font = "900 26px 'Arial Black', sans-serif";
    ctx.fillStyle = active ? '#0b1020' : '#ffffff';
    ctx.textAlign = 'center';
    ctx.fillText(label, x + w / 2, y + h / 2 + 9);
    buttons.push({ id, x, y, w, h });
  };
  btn('mode-local', 440, 330, 400, 60, '▶  2P VERSUS', ui.mode === 'local', '#22d3ee');
  btn('mode-cpu', 440, 400, 400, 60, '🤖  VS CPU', ui.mode === 'cpu', '#facc15');
  btn('mode-online', 440, 470, 400, 60, '🌐  ONLINE PLAY', ui.mode === 'online', '#4ade80');
  ctx.font = '700 16px sans-serif';
  ctx.fillStyle = '#9aa3c7';
  ctx.fillText('CPU DIFFICULTY', 640, 556);
  const diffs = [['diff-easy', 'EASY', 440], ['diff-normal', 'NORMAL', 580], ['diff-hard', 'HARD', 720]];
  diffs.forEach(([id, label, x]) => {
    const on = ui.difficulty === id.slice(5);
    ctx.fillStyle = on ? '#facc15' : 'rgba(2,6,23,0.85)';
    rr(ctx, x, 570, 120, 36, 10);
    ctx.fill();
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = on ? 3 : 1.5;
    rr(ctx, x, 570, 120, 36, 10);
    ctx.stroke();
    ctx.font = "900 17px 'Arial Black', sans-serif";
    ctx.fillStyle = on ? '#0b1020' : '#ffffff';
    ctx.fillText(label, x + 60, 594);
    buttons.push({ id, x, y: 570, w: 120, h: 36 });
  });
  ctx.font = '700 15px sans-serif';
  ctx.fillStyle = '#9aa3c7';
  ctx.fillText('PRESS 1 FOR 2P VERSUS · 2 FOR VS CPU · 3 FOR ONLINE · ENTER TO START · M MUTE', 640, 634);
  ctx.fillText('P1: A/D MOVE · W JUMP · S CROUCH · F/G/H ATTACK · T ULTIMATE', 640, 658);
  ctx.fillText('P2: ARROWS MOVE/JUMP/CROUCH · J/K/L ATTACK · I ULTIMATE', 640, 682);
}

// ---------- online ----------

function onlineShell(ctx, stageId) {
  const stage = stageById(stageId || 'neon');
  drawStage(ctx, stage);
  ctx.fillStyle = 'rgba(2,6,23,0.62)';
  ctx.fillRect(0, 0, W, H);
}

function onlineButton(ctx, buttons, id, x, y, w, h, label, color, filled) {
  ctx.fillStyle = filled ? color : 'rgba(2,6,23,0.85)';
  rr(ctx, x, y, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.lineWidth = filled ? 4 : 2;
  rr(ctx, x, y, w, h, 12);
  ctx.stroke();
  ctx.font = "900 24px 'Arial Black', sans-serif";
  ctx.fillStyle = filled ? '#0b1020' : '#ffffff';
  ctx.textAlign = 'center';
  ctx.fillText(label, x + w / 2, y + h / 2 + 8);
  buttons.push({ id, x, y, w, h });
}

export function drawOnlineMenu(ctx, buttons, webrtcOk) {
  onlineShell(ctx, 'neon');
  ctx.textAlign = 'center';
  ctx.font = "900 64px 'Arial Black', sans-serif";
  ctx.shadowColor = '#4ade80';
  ctx.shadowBlur = 26;
  ctx.fillStyle = '#ffffff';
  ctx.fillText('ONLINE PLAY', 640, 150);
  ctx.shadowBlur = 0;
  ctx.font = "900 26px 'Arial Black', sans-serif";
  ctx.fillStyle = '#22d3ee';
  ctx.fillText('FIGHT A REAL OPPONENT OVER THE INTERNET', 640, 200);
  ctx.font = '700 17px sans-serif';
  ctx.fillStyle = '#cbd5e1';
  ctx.fillText('Direct browser-to-browser (P2P) — no account, no game server stores your match.', 640, 240);
  ctx.fillText('The host opens a room and shares a 6-letter code. The host must keep the page open.', 640, 268);
  onlineButton(ctx, buttons, 'create-room', 440, 330, 400, 64, '🏠  CREATE ROOM', '#22d3ee', true);
  onlineButton(ctx, buttons, 'join-room', 440, 410, 400, 64, '🔑  JOIN WITH A CODE', '#facc15', false);
  onlineButton(ctx, buttons, 'online-back', 440, 500, 400, 56, '← BACK', '#64748b', false);
  if (webrtcOk === false) {
    ctx.font = '700 17px sans-serif';
    ctx.fillStyle = '#fca5a5';
    ctx.fillText('Online play is not available in this browser —', 640, 600);
    ctx.fillText('please open this page in Chrome, Edge, Firefox or Safari.', 640, 624);
  } else {
    ctx.font = '700 15px sans-serif';
    ctx.fillStyle = '#9aa3c7';
    ctx.fillText('PRESS 1 TO CREATE · 2 TO JOIN · ESC BACK', 640, 610);
  }
}

export function drawOnlineHost(ctx, code, error, buttons) {
  onlineShell(ctx, 'neon');
  ctx.textAlign = 'center';
  ctx.font = "900 54px 'Arial Black', sans-serif";
  ctx.fillStyle = '#ffffff';
  ctx.fillText('YOUR ROOM CODE', 640, 150);
  ctx.font = '700 18px sans-serif';
  ctx.fillStyle = '#cbd5e1';
  ctx.fillText('Send this code to your friend — they enter it on the title screen.', 640, 190);
  if (code) {
    ctx.fillStyle = 'rgba(2,6,23,0.85)';
    rr(ctx, 390, 240, 500, 130, 16);
    ctx.fill();
    ctx.strokeStyle = '#4ade80';
    ctx.lineWidth = 4;
    rr(ctx, 390, 240, 500, 130, 16);
    ctx.stroke();
    ctx.font = "900 84px 'Arial Black', sans-serif";
    ctx.fillStyle = '#4ade80';
    const spaced = code.split('').join(' ');
    ctx.fillText(spaced, 640, 330);
    onlineButton(ctx, buttons, 'copy-code', 540, 400, 200, 52, '📋  COPY CODE', '#4ade80', false);
    ctx.font = '700 20px sans-serif';
    ctx.fillStyle = '#facc15';
    ctx.fillText('WAITING FOR YOUR OPPONENT TO JOIN…', 640, 510);
    ctx.font = '700 15px sans-serif';
    ctx.fillStyle = '#9aa3c7';
    ctx.fillText('Keep this page open — closing it ends the room.', 640, 544);
  } else {
    ctx.font = "900 34px 'Arial Black', sans-serif";
    ctx.fillStyle = '#facc15';
    ctx.fillText('CREATING ROOM…', 640, 300);
  }
  if (error) {
    ctx.font = '700 18px sans-serif';
    ctx.fillStyle = '#f87171';
    ctx.fillText(error, 640, 590);
  }
  onlineButton(ctx, buttons, 'cancel-host', 540, 620, 200, 52, 'CANCEL', '#64748b', false);
}

export function drawOnlineJoin(ctx, joinCode, error, connecting, buttons) {
  onlineShell(ctx, 'neon');
  ctx.textAlign = 'center';
  ctx.font = "900 54px 'Arial Black', sans-serif";
  ctx.fillStyle = '#ffffff';
  ctx.fillText('JOIN A ROOM', 640, 150);
  ctx.font = '700 18px sans-serif';
  ctx.fillStyle = '#cbd5e1';
  ctx.fillText('Type the 6-letter code your friend sent you.', 640, 190);
  for (let i = 0; i < 6; i++) {
    const x = 400 + i * 86, y = 250, w = 72, h = 88;
    ctx.fillStyle = 'rgba(2,6,23,0.85)';
    rr(ctx, x, y, w, h, 12);
    ctx.fill();
    ctx.strokeStyle = i < joinCode.length ? '#4ade80' : '#64748b';
    ctx.lineWidth = 3;
    rr(ctx, x, y, w, h, 12);
    ctx.stroke();
    ctx.font = "900 56px 'Arial Black', sans-serif";
    ctx.fillStyle = '#ffffff';
    ctx.fillText(joinCode[i] || '·', x + w / 2, y + 64);
  }
  if (connecting) {
    ctx.font = "900 26px 'Arial Black', sans-serif";
    ctx.fillStyle = '#facc15';
    ctx.fillText('CONNECTING…', 640, 420);
  } else {
    onlineButton(ctx, buttons, 'join-go', 440, 380, 400, 60, 'JOIN ROOM →', joinCode.length === 6 ? '#4ade80' : '#64748b', joinCode.length === 6);
  }
  if (error) {
    ctx.font = '700 18px sans-serif';
    ctx.fillStyle = '#f87171';
    const lines = wrapText(ctx, error, 900);
    lines.forEach((ln, i) => ctx.fillText(ln, 640, 500 + i * 24));
  }
  onlineButton(ctx, buttons, 'cancel-join', 540, 620, 200, 52, 'CANCEL', '#64748b', false);
  ctx.font = '700 15px sans-serif';
  ctx.fillStyle = '#9aa3c7';
  ctx.fillText('TYPE THE CODE · BACKSPACE TO DELETE · ENTER TO JOIN · ESC BACK', 640, 590);
}

// Shared online lobby: both players pick their own fighter and the stage
// chooser picks the arena, then both press READY. lobby =
// { state, side, cursor, error, returned } — state is Net's lobby state.
// Shared online lobby: both players pick their own fighter and the stage
// chooser picks the arena, then both press READY. lobby =
// { state, side, cursor, error, returned } — state is Net's lobby state.
export function drawOnlineLobby(ctx, lobby, buttons) {
  const st = lobby.state;
  const side = lobby.side; // 0 = host, 1 = guest
  const myColor = side === 0 ? '#ff4d2e' : '#22d3ee';
  const oppColor = side === 0 ? '#22d3ee' : '#ff4d2e';
  const myName = side === 0 ? 'HOST' : 'GUEST';
  const oppName = side === 0 ? 'GUEST' : 'HOST';
  ctx.fillStyle = '#070a18';
  ctx.fillRect(0, 0, W, H);
  const effStageId = st.stageChooserSide === side ? st.myStage : (st.oppStage || st.myStage);
  const stage = stageById(effStageId === 'random' ? 'neon' : effStageId);
  const bg = getImage(stage.src);
  if (bg) {
    ctx.globalAlpha = 0.22;
    const scale = Math.max(W / bg.naturalWidth, H / bg.naturalHeight);
    ctx.drawImage(bg, (W - bg.naturalWidth * scale) / 2, (H - bg.naturalHeight * scale) / 2, bg.naturalWidth * scale, bg.naturalHeight * scale);
    ctx.globalAlpha = 1;
  }
  // Header: room code + copy button.
  ctx.textAlign = 'left';
  ctx.font = "900 30px 'Arial Black', sans-serif";
  ctx.fillStyle = '#ffffff';
  ctx.fillText('ONLINE ROOM', 36, 42);
  ctx.font = '700 16px sans-serif';
  ctx.fillStyle = '#9aa3c7';
  ctx.fillText(`YOU ARE THE ${myName}`, 36, 66);
  ctx.textAlign = 'right';
  ctx.font = "900 24px 'Arial Black', sans-serif";
  ctx.fillStyle = '#4ade80';
  ctx.fillText(`CODE  ${st.code || '······'}`, 1244, 38);
  ctx.fillStyle = 'rgba(2,6,23,0.85)';
  rr(ctx, 1070, 48, 174, 32, 8);
  ctx.fill();
  ctx.strokeStyle = '#4ade80';
  ctx.lineWidth = 2;
  rr(ctx, 1070, 48, 174, 32, 8);
  ctx.stroke();
  ctx.font = "900 15px 'Arial Black', sans-serif";
  ctx.fillStyle = '#4ade80';
  ctx.fillText('📋  COPY CODE', 1157, 69);
  buttons.push({ id: 'copy-code', x: 1070, y: 48, w: 174, h: 32 });
  // Player panels.
  const panel = (x, label, charId, ready, color) => {
    ctx.fillStyle = 'rgba(10,14,38,0.9)';
    rr(ctx, x, 84, 400, 56, 10);
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    rr(ctx, x, 84, 400, 56, 10);
    ctx.stroke();
    if (charId && charId !== 'random' && fighterById(charId)) {
      ctx.save();
      rr(ctx, x + 8, 92, 40, 40, 8);
      ctx.clip();
      drawPortraitCover(ctx, PORTRAITS[charId], x + 8, 92, 40, 40);
      ctx.restore();
    }
    ctx.textAlign = 'left';
    ctx.font = "900 18px 'Arial Black', sans-serif";
    ctx.fillStyle = color;
    const pickName = !charId ? 'WAITING…' : charId === 'random' ? 'RANDOM (?)' : fighterById(charId).name;
    ctx.fillText(`${label} · ${pickName}`, x + 58, 112);
    ctx.font = '700 14px sans-serif';
    ctx.fillStyle = ready ? '#4ade80' : '#facc15';
    ctx.fillText(ready ? '✓ READY' : '… NOT READY YET', x + 58, 132);
  };
  panel(36, 'YOU', st.myChar, st.myReady, myColor);
  panel(844, oppName, st.oppChar, st.oppReady, oppColor);
  // Fighter cards (compact grid: 132px rows).
  const gy = 152, ch = 132;
  FIGHTERS.forEach((def, i) => {
    const col = i % 6, row = Math.floor(i / 6);
    const r = { x: GRID_X + col * (CARD_W + CARD_GAP), y: gy + row * (ch + CARD_GAP), w: CARD_W, h: ch };
    ctx.fillStyle = 'rgba(10,14,38,0.9)';
    rr(ctx, r.x, r.y, r.w, r.h, 10);
    ctx.fill();
    drawPortraitCover(ctx, PORTRAITS[def.id], r.x + 4, r.y + 4, r.w - 8, r.h - 42);
    ctx.textAlign = 'center';
    ctx.font = "900 16px 'Arial Black', sans-serif";
    ctx.fillStyle = def.accent;
    ctx.fillText(def.name, r.x + r.w / 2, r.y + r.h - 20);
    ctx.font = '700 10px sans-serif';
    ctx.fillStyle = '#9aa3c7';
    ctx.fillText(def.title.toUpperCase(), r.x + r.w / 2, r.y + r.h - 6);
    if (lobby.cursor === def.id) {
      ctx.strokeStyle = myColor;
      ctx.lineWidth = 3;
      rr(ctx, r.x - 2, r.y - 2, r.w + 4, r.h + 4, 12);
      ctx.stroke();
    }
    if (st.myChar === def.id) {
      ctx.strokeStyle = myColor;
      ctx.lineWidth = 5;
      rr(ctx, r.x - 3, r.y - 3, r.w + 6, r.h + 6, 12);
      ctx.stroke();
    }
    if (st.oppChar === def.id) {
      ctx.strokeStyle = oppColor;
      ctx.lineWidth = 5;
      rr(ctx, r.x + 3, r.y + 3, r.w - 6, r.h - 6, 12);
      ctx.stroke();
    }
    buttons.push({ id: `card-${def.id}`, x: r.x, y: r.y, w: r.w, h: r.h });
  });
  // Random card.
  const rx = GRID_X, ry = gy + 2 * (ch + CARD_GAP) + 4;
  const randomOn = st.myChar === 'random';
  ctx.fillStyle = randomOn ? '#facc15' : 'rgba(10,14,38,0.9)';
  rr(ctx, rx, ry, 200, 40, 10);
  ctx.fill();
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = randomOn ? 4 : 2;
  rr(ctx, rx, ry, 200, 40, 10);
  ctx.stroke();
  ctx.font = "900 20px 'Arial Black', sans-serif";
  ctx.fillStyle = randomOn ? '#0b1020' : '#facc15';
  ctx.textAlign = 'center';
  ctx.fillText('🎲  RANDOM', rx + 100, ry + 28);
  buttons.push({ id: 'card-random', x: rx, y: ry, w: 200, h: 40 });
  ctx.font = '700 13px sans-serif';
  ctx.fillStyle = '#9aa3c7';
  ctx.textAlign = 'left';
  ctx.fillText('Random stays hidden until the fight starts.', rx + 214, ry + 18);
  ctx.fillText('Pick another fighter any time to change it.', rx + 214, ry + 36);
  // Detail panel (right) for the cursor fighter.
  const px = 856, pw = 388;
  ctx.fillStyle = 'rgba(10,14,38,0.92)';
  rr(ctx, px, gy, pw, 330, 12);
  ctx.fill();
  if (st.myChar === 'random') {
    ctx.textAlign = 'center';
    ctx.font = "900 90px 'Arial Black', sans-serif";
    ctx.fillStyle = '#facc15';
    ctx.fillText('?', px + pw / 2, gy + 140);
    ctx.font = "900 22px 'Arial Black', sans-serif";
    ctx.fillStyle = '#ffffff';
    ctx.fillText('RANDOM FIGHTER', px + pw / 2, gy + 190);
    ctx.font = '400 15px sans-serif';
    ctx.fillStyle = '#cbd5e1';
    const lines = wrapText(ctx, 'Your fighter is a mystery until the fight starts. Pick another card any time to change it.', pw - 40);
    lines.forEach((ln, i) => ctx.fillText(ln, px + pw / 2, gy + 222 + i * 22));
  } else {
    const def = fighterById(lobby.cursor);
    drawSpriteContain(ctx, BATTLE_SPRITES[def.id], px + 12, gy + 8, 150, 190);
    ctx.textAlign = 'left';
    ctx.font = "900 26px 'Arial Black', sans-serif";
    ctx.fillStyle = def.accent;
    ctx.fillText(def.name, px + 176, gy + 48);
    ctx.font = '700 16px sans-serif';
    ctx.fillStyle = '#e5e7eb';
    ctx.fillText(def.title, px + 176, gy + 72);
    if (def.special) {
      ctx.font = '700 13px sans-serif';
      ctx.fillStyle = '#facc15';
      ctx.fillText('✦ SPECIAL — NO STAGE BUFF', px + 176, gy + 94);
    } else if (def.homeStage) {
      ctx.font = '700 13px sans-serif';
      ctx.fillStyle = '#facc15';
      ctx.fillText(`⚡ HOME: ${stageById(def.homeStage).name} +5%`, px + 176, gy + 94);
    }
    ctx.font = '400 14px sans-serif';
    ctx.fillStyle = '#cbd5e1';
    const lines = wrapText(ctx, def.desc, pw - 24);
    lines.forEach((ln, i) => ctx.fillText(ln, px + 12, gy + 214 + i * 18));
  }
  // Stage strip.
  const iAmChooser = st.stageChooserSide === side;
  ctx.textAlign = 'left';
  ctx.font = "900 18px 'Arial Black', sans-serif";
  ctx.fillStyle = '#ffffff';
  ctx.fillText('STAGE', 36, 500);
  ctx.font = '700 13px sans-serif';
  ctx.fillStyle = iAmChooser ? '#4ade80' : '#9aa3c7';
  ctx.fillText(iAmChooser ? 'YOU PICK THE STAGE' : `${oppName} PICKS THE STAGE`, 120, 499);
  const stages = [...STAGES, { id: 'random', name: 'RANDOM', thumb: null }];
  stages.forEach((s, i) => {
    const x = 36 + i * (160 + 8), y = 510, w = 160, h = 60;
    const on = effStageId === s.id;
    if (s.thumb) {
      const im = getImage(s.thumb);
      if (im) ctx.drawImage(im, x, y, w, h);
      else { ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fillRect(x, y, w, h); }
    } else {
      ctx.fillStyle = 'rgba(10,14,38,0.9)';
      ctx.fillRect(x, y, w, h);
      ctx.font = "900 32px 'Arial Black', sans-serif";
      ctx.fillStyle = '#facc15';
      ctx.textAlign = 'center';
      ctx.fillText('?', x + w / 2, y + 42);
    }
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(x, y + h - 20, w, 20);
    ctx.font = '700 12px sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.fillText(s.name, x + w / 2, y + h - 6);
    if (on) {
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 4;
      ctx.strokeRect(x - 2, y - 2, w + 4, h + 4);
    }
    if (!iAmChooser) {
      ctx.fillStyle = 'rgba(2,6,23,0.45)';
      ctx.fillRect(x, y, w, h);
    }
    buttons.push({ id: `stage-${s.id}`, x, y, w, h });
  });
  // Bottom bar: leave / status / ready.
  onlineButton(ctx, buttons, 'leave-room', 36, 584, 160, 48, '← LEAVE', '#64748b', false);
  const readyOn = st.myReady;
  onlineButton(ctx, buttons, 'ready', 1020, 584, 224, 48, readyOn ? '✓ READY' : 'PRESS READY', readyOn ? '#4ade80' : '#22d3ee', readyOn);
  ctx.font = '700 14px sans-serif';
  ctx.fillStyle = '#9aa3c7';
  ctx.textAlign = 'center';
  const status = !st.connected
    ? 'WAITING FOR YOUR OPPONENT TO JOIN…'
    : !st.oppChar ? 'OPPONENT JOINED — PICK YOUR FIGHTER'
    : st.myReady && st.oppReady ? 'BOTH READY — STARTING…'
    : st.myReady ? 'WAITING FOR YOUR OPPONENT TO PRESS READY…'
    : 'PICK A FIGHTER, THEN PRESS READY';
  ctx.fillText(status, 640, 656);
  if (st.hasPlayed) {
    ctx.fillStyle = '#facc15';
    ctx.fillText('BACK IN THE ROOM — SAME OPPONENT, NO NEW CODE NEEDED.', 640, 676);
  }
  if (lobby.error) {
    ctx.font = '700 16px sans-serif';
    ctx.fillStyle = '#f87171';
    ctx.fillText(lobby.error, 640, 640);
  }
  ctx.font = '700 13px sans-serif';
  ctx.fillStyle = '#9aa3c7';
  ctx.fillText('PICK WITH A/D OR ARROWS · F/J CONFIRM · R RANDOM · C STAGE · ENTER READY · ESC LEAVE', 640, 698);
}

// ---------- select ----------

const CARD_W = 126, CARD_H = 148, CARD_GAP = 8, GRID_X = 36, GRID_Y = 76;

export function cardRect(i) {
  const col = i % 6, row = Math.floor(i / 6);
  return { x: GRID_X + col * (CARD_W + CARD_GAP), y: GRID_Y + row * (CARD_H + CARD_GAP), w: CARD_W, h: CARD_H };
}

function drawStatBar(ctx, x, y, w, label, value, color) {
  ctx.textAlign = 'left';
  ctx.font = '700 13px sans-serif';
  ctx.fillStyle = '#9aa3c7';
  ctx.fillText(label, x, y + 10);
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  rr(ctx, x + 64, y, w - 100, 12, 6);
  ctx.fill();
  ctx.fillStyle = color;
  rr(ctx, x + 64, y, (w - 100) * (value / 10), 12, 6);
  ctx.fill();
  ctx.fillStyle = '#e5e7eb';
  ctx.textAlign = 'right';
  ctx.fillText(`${value}`, x + w, y + 10);
}

export function drawSelect(ctx, sel, buttons) {
  ctx.fillStyle = '#070a18';
  ctx.fillRect(0, 0, W, H);
  const stage = stageById(sel.stage === 'random' ? 'neon' : sel.stage);
  const bg = getImage(stage.src);
  if (bg) {
    ctx.globalAlpha = 0.22;
    const scale = Math.max(W / bg.naturalWidth, H / bg.naturalHeight);
    ctx.drawImage(bg, (W - bg.naturalWidth * scale) / 2, (H - bg.naturalHeight * scale) / 2, bg.naturalWidth * scale, bg.naturalHeight * scale);
    ctx.globalAlpha = 1;
  }
  ctx.textAlign = 'center';
  ctx.font = "900 40px 'Arial Black', sans-serif";
  ctx.fillStyle = '#ffffff';
  const stepLabel = sel.mode === 'cpu'
    ? (sel.step === 1 ? 'CHOOSE YOUR FIGHTER' : 'PICK THE CPU FIGHTER')
    : (sel.step === 1 ? 'P1 — CHOOSE YOUR FIGHTER' : 'P2 — CHOOSE YOUR FIGHTER');
  ctx.fillText(stepLabel, 640, 54);
  ctx.font = '700 15px sans-serif';
  ctx.fillStyle = '#9aa3c7';
  const hint = sel.mode === 'cpu'
    ? (sel.step === 1 ? 'P1: A/D MOVE · F CONFIRM · R RANDOM' : 'ARROWS MOVE · J CONFIRM · R RANDOM FOR CPU (DEFAULT)')
    : (sel.step === 1 ? 'P1: A/D MOVE · F CONFIRM · R RANDOM' : 'P2: ARROWS MOVE · J CONFIRM · R RANDOM');
  ctx.fillText(hint, 640, 76);
  // Fighter cards.
  const list = FIGHTERS;
  list.forEach((def, i) => {
    const r = cardRect(i);
    const isCursor1 = sel.cursor1 === def.id;
    const isCursor2 = sel.cursor2 === def.id;
    const isPick1 = sel.pick1 === def.id;
    const isPick2 = sel.pick2 === def.id;
    ctx.fillStyle = 'rgba(10,14,38,0.9)';
    rr(ctx, r.x, r.y, r.w, r.h, 10);
    ctx.fill();
    drawPortraitCover(ctx, PORTRAITS[def.id], r.x + 4, r.y + 4, r.w - 8, r.h - 42);
    ctx.textAlign = 'center';
    ctx.font = "900 16px 'Arial Black', sans-serif";
    ctx.fillStyle = def.accent;
    ctx.fillText(def.name, r.x + r.w / 2, r.y + r.h - 20);
    ctx.font = '700 10px sans-serif';
    ctx.fillStyle = '#9aa3c7';
    ctx.fillText(def.title.toUpperCase(), r.x + r.w / 2, r.y + r.h - 6);
    if (isCursor1 || isCursor2) {
      ctx.strokeStyle = isCursor1 ? '#ff4d2e' : '#22d3ee';
      ctx.lineWidth = isCursor1 && isCursor2 ? 5 : 3;
      rr(ctx, r.x - 2, r.y - 2, r.w + 4, r.h + 4, 12);
      ctx.stroke();
    }
    const tag = (txt, color, tx) => {
      ctx.font = "900 13px 'Arial Black', sans-serif";
      const tw = ctx.measureText(txt).width + 12;
      ctx.fillStyle = color;
      rr(ctx, tx, r.y + 6, tw, 22, 6);
      ctx.fill();
      ctx.fillStyle = '#0b1020';
      ctx.textAlign = 'left';
      ctx.fillText(txt, tx + 6, r.y + 22);
    };
    if (isPick1) tag(sel.mode === 'cpu' ? 'YOU' : 'P1', '#ff4d2e', r.x + 6);
    if (isPick2) tag(sel.mode === 'cpu' ? 'CPU' : 'P2', '#22d3ee', r.x + r.w - 52);
    if (sel.mode === 'local' && sel.step === 2 && sel.pick1 === def.id) {
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      rr(ctx, r.x, r.y, r.w, r.h, 10);
      ctx.fill();
      ctx.font = "900 18px 'Arial Black', sans-serif";
      ctx.fillStyle = '#f87171';
      ctx.textAlign = 'center';
      ctx.fillText('TAKEN', r.x + r.w / 2, r.y + r.h / 2);
    }
    buttons.push({ id: `card-${def.id}`, x: r.x, y: r.y, w: r.w, h: r.h });
  });
  // Random card.
  const rx = GRID_X, ry = GRID_Y + 2 * (CARD_H + CARD_GAP) + 4;
  const activePick = sel.step === 1 ? sel.pick1 : sel.pick2;
  const randomOn = activePick === 'random';
  ctx.fillStyle = randomOn ? '#facc15' : 'rgba(10,14,38,0.9)';
  rr(ctx, rx, ry, 200, 56, 10);
  ctx.fill();
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = randomOn ? 4 : 2;
  rr(ctx, rx, ry, 200, 56, 10);
  ctx.stroke();
  ctx.font = "900 22px 'Arial Black', sans-serif";
  ctx.fillStyle = randomOn ? '#0b1020' : '#facc15';
  ctx.textAlign = 'center';
  ctx.fillText('🎲  RANDOM', rx + 100, ry + 36);
  buttons.push({ id: 'card-random', x: rx, y: ry, w: 200, h: 56 });
  ctx.font = '700 13px sans-serif';
  ctx.fillStyle = '#9aa3c7';
  ctx.textAlign = 'left';
  ctx.fillText('Random stays hidden until the fight starts.', rx + 214, ry + 24);
  ctx.fillText('Pick another fighter any time to change it.', rx + 214, ry + 44);
  // Detail panel (right).
  const px = 856, pw = 388;
  ctx.fillStyle = 'rgba(10,14,38,0.92)';
  rr(ctx, px, GRID_Y, pw, 372, 12);
  ctx.fill();
  const activeCursor = sel.step === 1 ? sel.cursor1 : sel.cursor2;
  if (randomOn) {
    ctx.textAlign = 'center';
    ctx.font = "900 110px 'Arial Black', sans-serif";
    ctx.fillStyle = '#facc15';
    ctx.fillText('?', px + pw / 2, 250);
    ctx.font = "900 24px 'Arial Black', sans-serif";
    ctx.fillStyle = '#ffffff';
    ctx.fillText('RANDOM FIGHTER', px + pw / 2, 300);
    ctx.font = '400 15px sans-serif';
    ctx.fillStyle = '#cbd5e1';
    const lines = wrapText(ctx, 'Your fighter is a mystery until the fight starts. Pick another card any time to change it.', pw - 40);
    lines.forEach((ln, i) => ctx.fillText(ln, px + pw / 2, 332 + i * 22));
  } else {
    const def = fighterById(activeCursor);
    drawSpriteContain(ctx, BATTLE_SPRITES[def.id], px + 12, GRID_Y + 8, 150, 210);
    ctx.textAlign = 'left';
    ctx.font = "900 26px 'Arial Black', sans-serif";
    ctx.fillStyle = def.accent;
    ctx.fillText(def.name, px + 176, GRID_Y + 52);
    ctx.font = '700 16px sans-serif';
    ctx.fillStyle = '#e5e7eb';
    ctx.fillText(def.title, px + 176, GRID_Y + 78);
    if (def.special) {
      ctx.font = '700 13px sans-serif';
      ctx.fillStyle = '#facc15';
      ctx.fillText('✦ SPECIAL — NO STAGE BUFF', px + 176, GRID_Y + 102);
    } else if (def.homeStage) {
      ctx.font = '700 13px sans-serif';
      ctx.fillStyle = '#facc15';
      ctx.fillText(`⚡ HOME: ${stageById(def.homeStage).name} +5%`, px + 176, GRID_Y + 102);
    }
    ctx.font = '400 14px sans-serif';
    ctx.fillStyle = '#cbd5e1';
    const lines = wrapText(ctx, def.desc, pw - 24);
    lines.forEach((ln, i) => ctx.fillText(ln, px + 12, GRID_Y + 248 + i * 19));
    const sy = GRID_Y + 248 + lines.length * 19 + 8;
    drawStatBar(ctx, px + 12, sy, pw - 24, 'ATK', def.stats.atk, '#ff4d2e');
    drawStatBar(ctx, px + 12, sy + 20, pw - 24, 'DEF', def.stats.def, '#22d3ee');
    drawStatBar(ctx, px + 12, sy + 40, pw - 24, 'SPD', def.stats.spd, '#a3e635');
    drawStatBar(ctx, px + 12, sy + 60, pw - 24, 'HP', def.stats.hp, '#f472b6');
  }
  // Stage strip.
  ctx.textAlign = 'left';
  ctx.font = "900 18px 'Arial Black', sans-serif";
  ctx.fillStyle = '#ffffff';
  ctx.fillText('STAGE', 36, 486);
  ctx.font = '700 13px sans-serif';
  ctx.fillStyle = '#9aa3c7';
  const curStage = sel.stage === 'random' ? null : stageById(sel.stage);
  ctx.fillText(curStage ? `${curStage.name} — ${curStage.desc}` : 'Random stage — a different arena every fight.', 120, 485);
  const stages = [...STAGES, { id: 'random', name: 'RANDOM', thumb: null }];
  stages.forEach((s, i) => {
    const x = 36 + i * (160 + 8), y = 496, w = 160, h = 90;
    const on = sel.stage === s.id;
    if (s.thumb) {
      const im = getImage(s.thumb);
      if (im) ctx.drawImage(im, x, y, w, h);
      else { ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fillRect(x, y, w, h); }
    } else {
      ctx.fillStyle = 'rgba(10,14,38,0.9)';
      ctx.fillRect(x, y, w, h);
      ctx.font = "900 40px 'Arial Black', sans-serif";
      ctx.fillStyle = '#facc15';
      ctx.textAlign = 'center';
      ctx.fillText('?', x + w / 2, y + 52);
    }
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(x, y + h - 24, w, 24);
    ctx.font = '700 12px sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.fillText(s.name, x + w / 2, y + h - 8);
    if (on) {
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 4;
      ctx.strokeRect(x - 2, y - 2, w + 4, h + 4);
    }
    buttons.push({ id: `stage-${s.id}`, x, y, w, h });
  });
  // Bottom bar.
  const backBtn = { id: 'back', x: 36, y: 632, w: 140, h: 48 };
  ctx.fillStyle = 'rgba(2,6,23,0.85)';
  rr(ctx, backBtn.x, backBtn.y, backBtn.w, backBtn.h, 10);
  ctx.fill();
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 2;
  rr(ctx, backBtn.x, backBtn.y, backBtn.w, backBtn.h, 10);
  ctx.stroke();
  ctx.font = "900 18px 'Arial Black', sans-serif";
  ctx.fillStyle = '#e5e7eb';
  ctx.textAlign = 'center';
  ctx.fillText('← BACK', backBtn.x + 70, backBtn.y + 31);
  buttons.push(backBtn);
  const confirmLabel = sel.step === 1
    ? (sel.mode === 'cpu' ? 'NEXT — PICK CPU →' : 'NEXT — P2 PICKS →')
    : 'START FIGHT →';
  const cBtn = { id: 'confirm', x: 1060, y: 632, w: 184, h: 48 };
  ctx.fillStyle = '#22d3ee';
  rr(ctx, cBtn.x, cBtn.y, cBtn.w, cBtn.h, 10);
  ctx.fill();
  ctx.font = "900 18px 'Arial Black', sans-serif";
  ctx.fillStyle = '#0b1020';
  ctx.fillText(confirmLabel, cBtn.x + cBtn.w / 2, cBtn.y + 31);
  buttons.push(cBtn);
  ctx.font = '700 14px sans-serif';
  ctx.fillStyle = '#9aa3c7';
  ctx.fillText('CLICK A CARD TO PICK · CLICK A STAGE TO CHANGE ARENA', 640, 662);
}

// ---------- versus ----------

export function drawVersus(ctx, v, buttons) {
  const stage = stageById(v.stage);
  drawStage(ctx, stage);
  ctx.fillStyle = 'rgba(2,6,23,0.6)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.font = "900 30px 'Arial Black', sans-serif";
  ctx.fillStyle = '#9aa3c7';
  ctx.fillText(v.stageName, 640, 90);
  drawSpriteContain(ctx, BATTLE_SPRITES[v.p1], 130, 130, 320, 420);
  drawSpriteContain(ctx, BATTLE_SPRITES[v.p2], 830, 130, 320, 420);
  ctx.font = "900 44px 'Arial Black', sans-serif";
  ctx.fillStyle = fighterById(v.p1).accent;
  ctx.fillText(fighterById(v.p1).name, 290, 600);
  ctx.fillStyle = fighterById(v.p2).accent;
  ctx.fillText(fighterById(v.p2).name, 990, 600);
  ctx.font = "900 110px 'Arial Black', sans-serif";
  ctx.fillStyle = '#ffffff';
  ctx.shadowColor = '#ff2d78';
  ctx.shadowBlur = 30;
  ctx.fillText('VS', 640, 360);
  ctx.shadowBlur = 0;
  ctx.font = '700 22px sans-serif';
  ctx.fillStyle = '#e5e7eb';
  ctx.fillText(`ROUND ${v.round} — FIRST TO 2`, 640, 660);
}

// ---------- match over ----------

export function drawOver(ctx, m, buttons, opts) {
  const localSide = opts ? opts.localSide : null; // null = local 2P (no verdict)
  const online = !!(opts && opts.online);
  const waiting = !!(opts && opts.waiting);
  ctx.fillStyle = 'rgba(2,6,23,0.78)';
  ctx.fillRect(0, 0, W, H);
  const w = m.defs[m.winner];
  ctx.textAlign = 'center';
  if (localSide !== null && localSide !== undefined) {
    const playerWon = m.winner === localSide;
    ctx.font = "900 64px 'Arial Black', sans-serif";
    ctx.fillStyle = playerWon ? '#4ade80' : '#ef4444';
    ctx.fillText(playerWon ? 'WIN' : 'LOSE', 640, 130);
  }
  ctx.font = "900 120px 'Arial Black', sans-serif";
  ctx.shadowColor = '#facc15';
  ctx.shadowBlur = 30;
  ctx.fillStyle = '#ffffff';
  ctx.fillText('K.O.', 640, 250);
  ctx.shadowBlur = 0;
  drawSpriteContain(ctx, BATTLE_SPRITES[w.id], 540, 280, 200, 240);
  ctx.font = "900 40px 'Arial Black', sans-serif";
  ctx.fillStyle = w.accent;
  ctx.fillText(`${w.name} WINS`, 640, 570);
  ctx.font = '700 18px sans-serif';
  ctx.fillStyle = '#cbd5e1';
  ctx.fillText(`ROUNDS  ${m.wins[0]} — ${m.wins[1]}   ·   ${m.stage.name}`, 640, 606);
  if (waiting) {
    ctx.font = "900 22px 'Arial Black', sans-serif";
    ctx.fillStyle = '#facc15';
    ctx.fillText('WAITING FOR YOUR OPPONENT…', 640, 640);
  }
  if (online) {
    const rb = { id: 'rematch', x: 330, y: 656, w: 280, h: 56 };
    ctx.fillStyle = '#22d3ee';
    rr(ctx, rb.x, rb.y, rb.w, rb.h, 12);
    ctx.fill();
    ctx.font = "900 22px 'Arial Black', sans-serif";
    ctx.fillStyle = '#0b1020';
    ctx.fillText('REMATCH  (R)', rb.x + rb.w / 2, rb.y + 37);
    buttons.push(rb);
    const lb = { id: 'lobby', x: 670, y: 656, w: 280, h: 56 };
    ctx.fillStyle = 'rgba(2,6,23,0.85)';
    rr(ctx, lb.x, lb.y, lb.w, lb.h, 12);
    ctx.fill();
    ctx.strokeStyle = '#22d3ee';
    ctx.lineWidth = 2;
    rr(ctx, lb.x, lb.y, lb.w, lb.h, 12);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.fillText('BACK TO LOBBY', lb.x + lb.w / 2, lb.y + 37);
    buttons.push(lb);
    ctx.font = '700 15px sans-serif';
    ctx.fillStyle = '#9aa3c7';
    ctx.fillText('ESC BACK TO LOBBY · M MUTE', 640, 712);
    return;
  }
  const rb = { id: 'rematch', x: 440, y: 630, w: 400, h: 56 };
  ctx.fillStyle = '#22d3ee';
  rr(ctx, rb.x, rb.y, rb.w, rb.h, 12);
  ctx.fill();
  ctx.font = "900 24px 'Arial Black', sans-serif";
  ctx.fillStyle = '#0b1020';
  ctx.fillText('REMATCH  (R)', 640, rb.y + 38);
  buttons.push(rb);
  ctx.font = '700 15px sans-serif';
  ctx.fillStyle = '#9aa3c7';
  ctx.fillText('PRESS ESC FOR SELECT', 640, 712);
  buttons.push({ id: 'select', x: 440, y: 690, w: 400, h: 24 });
}
