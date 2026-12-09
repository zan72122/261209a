'use strict';
// ---- 水：シャワー・しぶき・霧・したたり・流れる砂・きらきら ----
const W = {
  drops: [], splashes: [], mist: [], drips: [], grains: [], flows: [], sparks: [], puffs: [],
  sh: { hx: 800, hy: 1010, ang: -1.75, flow: 0, on: false, tx: 800, ty: 700, power: 1 },
  emitAcc: 0, hitting: 0, hitAcc: 0, idleDripT: 1.5, fountainT: 0, glint: null,
};

W.init = function () {
  if (W.glint) return;
  const [c, x] = U.canvas(128, 128);
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 26);
  g.addColorStop(0, 'rgba(255,255,250,1)'); g.addColorStop(0.3, 'rgba(255,250,220,0.6)'); g.addColorStop(1, 'rgba(255,240,200,0)');
  x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  const ray = (ang, len, wid, a) => {
    x.save(); x.translate(64, 64); x.rotate(ang);
    const rg = x.createLinearGradient(-len, 0, len, 0);
    rg.addColorStop(0, 'rgba(255,255,255,0)'); rg.addColorStop(0.5, `rgba(255,255,255,${a})`); rg.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = rg;
    x.beginPath(); x.moveTo(-len, 0); x.lineTo(0, -wid); x.lineTo(len, 0); x.lineTo(0, wid); x.closePath(); x.fill();
    x.restore();
  };
  ray(0, 62, 3.2, 1); ray(Math.PI / 2, 62, 3.2, 1);
  ray(Math.PI / 4, 30, 2, 0.6); ray(-Math.PI / 4, 30, 2, 0.6);
  W.glint = c;
};

W.restY = () => Math.min(G.vy1 - 52, 1050);

W.update = function (dt) {
  const sh = W.sh;
  const fountain = W.fountainT > 0;
  const on = sh.on || fountain;
  sh.flow = U.approach(sh.flow, on ? 1 : 0, on ? 10 : 7, dt);
  let tx = sh.tx, ty = sh.ty;
  if (fountain) { tx = FX.RB.cx; ty = 420; }
  const restY = W.restY();
  const thx = U.clamp(800 + (tx - 800) * 0.42, G.vx0 + 90, G.vx1 - 90);
  sh.hx = U.approach(sh.hx, on ? thx : sh.hx, 7, dt);
  sh.hy = U.approach(sh.hy, on ? restY - 46 : restY, 6, dt);
  const want = on ? Math.atan2(ty - sh.hy, tx - sh.hx) : -Math.PI / 2 - 0.2;
  let da = want - sh.ang;
  while (da > Math.PI) da -= Math.PI * 2;
  while (da < -Math.PI) da += Math.PI * 2;
  sh.ang += da * (1 - Math.exp(-12 * dt));
  if (sh.flow > 0.05) {
    W.emitAcc += (fountain ? 170 : 120) * sh.flow * dt;
    while (W.emitAcc >= 1) { W.emitAcc -= 1; W.emitDrop(fountain); }
  } else {
    W.emitAcc = 0;
    W.idleDripT -= dt;
    if (W.idleDripT <= 0) {
      W.idleDripT = U.rand(1.4, 3.2);
      W.splashes.push({ x: sh.hx + Math.cos(sh.ang) * 20, y: sh.hy + Math.sin(sh.ang) * 10, vx: 0, vy: 20, gy: sh.hy + 70, life: 2, r: 2.2, stamp: true });
    }
  }
  W.fountainT = Math.max(0, W.fountainT - dt);
  W.hitting = U.approach(W.hitting, W.hitAcc > 0 ? 1 : 0, 6, dt);
  W.hitAcc = 0;
  SFX.setSpray(sh.flow, W.hitting);

  // 飛んでいる水
  for (let i = W.drops.length - 1; i >= 0; i--) {
    const d = W.drops[i];
    d.t += dt / d.dur;
    if (d.t >= 1) { W.resolve(d); W.drops.splice(i, 1); }
  }
  // しぶき・落ちるしずく
  for (let i = W.splashes.length - 1; i >= 0; i--) {
    const p = W.splashes[i];
    p.vy += 1500 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt;
    if ((p.y >= p.gy && p.vy > 0) || p.life <= 0) {
      if (p.stamp && p.y >= p.gy) {
        Wet.stamp(p.x, p.gy, 14, 0.12);
        if (p.r > 2) SFX.drip();
      }
      W.splashes.splice(i, 1);
    }
  }
  for (let i = W.mist.length - 1; i >= 0; i--) {
    const m = W.mist[i];
    m.x += m.vx * dt; m.y += m.vy * dt; m.r += m.grow * dt; m.life -= dt;
    if (m.life <= 0) W.mist.splice(i, 1);
  }
  // 体をつたう水
  for (let i = W.drips.length - 1; i >= 0; i--) {
    const d = W.drips[i];
    d.v = Math.min(230, d.v + 240 * dt); d.ly += d.v * dt; d.lx += Math.sin(G.t * 7 + d.ph) * 6 * dt;
    if (d.ly >= -3 || d.k.state === 'play') {
      const [wx] = d.k.toWorld(d.lx, 0);
      W.addFlow(wx, d.k.y + U.rand(-2, 6), false);
      W.drips.splice(i, 1);
    }
  }
  // 流れ落ちる砂
  for (let i = W.grains.length - 1; i >= 0; i--) {
    const g = W.grains[i];
    g.vy = Math.min(260, g.vy + 300 * dt); g.ly += g.vy * dt; g.lx += g.vx * dt;
    if (g.ly >= -2 || g.k.state === 'play') {
      const [wx] = g.k.toWorld(g.lx, 0);
      W.addFlow(wx, g.k.y + U.rand(-2, 8), true, g.c);
      W.grains.splice(i, 1);
    }
  }
  // 地面を流れて側溝へ
  for (let i = W.flows.length - 1; i >= 0; i--) {
    const f = W.flows[i];
    f.vy = U.approach(f.vy, f.y < 640 ? 0 : 75, 2, dt);
    f.x += (f.vx + Math.sin(G.t * 3 + f.ph) * 10) * dt; f.y += f.vy * dt; f.life -= dt;
    if (Math.random() < dt * 5) Wet.stamp(f.x, f.y, f.sandy ? 9 : 12, f.sandy ? 0.035 : 0.06, f.sandy ? [150, 128, 92] : null);
    if (f.y >= 958 || f.life <= 0) W.flows.splice(i, 1);
  }
  for (let i = W.sparks.length - 1; i >= 0; i--) {
    const s = W.sparks[i];
    if (s.delay > 0) { s.delay -= dt; continue; }
    s.life -= dt; s.x += s.vx * dt; s.y += s.vy * dt;
    if (s.life <= 0) W.sparks.splice(i, 1);
  }
  for (let i = W.puffs.length - 1; i >= 0; i--) {
    const p = W.puffs[i];
    p.vy += 600 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt;
    if (p.life <= 0 || (p.vy > 0 && p.y > p.gy)) W.puffs.splice(i, 1);
  }
  // きれいになった友だちはときどききらり（人数が増えるほど多く）
  const clean = G.kids.filter((k) => k.state === 'clean');
  for (const k of clean) {
    if (Math.random() < dt * (1.2 + clean.length * 0.9)) {
      W.spark(k);
      if (Math.random() < 0.15) SFX.twinkle();
    }
  }
  if (W.drops.length > 700) W.drops.splice(0, W.drops.length - 700);
  if (W.flows.length > 500) W.flows.splice(0, W.flows.length - 500);
  if (W.mist.length > 220) W.mist.splice(0, W.mist.length - 220);
};

W.emitDrop = function (fountain) {
  const sh = W.sh;
  const ca = Math.cos(sh.ang), sa = Math.sin(sh.ang);
  const off = (Math.random() - 0.5) * 26;
  const sx = sh.hx + ca * 18 - sa * off, sy = sh.hy + sa * 12 + ca * off * 0.5;
  let tx, ty, dur, arc;
  if (fountain) {
    const th = Math.PI * (1.15 + Math.random() * 0.7);
    const R = FX.RB.r + U.gauss() * 60;
    tx = FX.RB.cx + Math.cos(th) * R; ty = FX.RB.cy + Math.sin(th) * R;
    const d = Math.hypot(tx - sx, ty - sy);
    dur = 0.3 + d / 1600; arc = d * 0.2;
  } else {
    const d0 = Math.hypot(sh.tx - sx, sh.ty - sy);
    const spr = 12 + d0 * 0.055;
    tx = sh.tx + U.gauss() * spr; ty = sh.ty + U.gauss() * spr * 0.8;
    const d = Math.hypot(tx - sx, ty - sy);
    dur = 0.1 + d / 1500; arc = 14 + d * 0.1;
  }
  W.drops.push({ sx, sy, tx, ty, t: 0, dur, arc, w: U.rand(0.7, 1.3), f: fountain, power: sh.power });
};

W.pickKid = function (x, y) {
  const list = G.kids.slice().sort((a, b) => b.y - a.y);
  for (const k of list) {
    if (k.state === 'play' && (y > Scene.SB.fy - 4 || k.sink > 20)) {
      // 砂場の中の子は木枠より上だけ
      if (y > Scene.SB.fy - 4) continue;
    }
    const [lx, ly] = k.local(x, y);
    if (k.contains(lx, ly, 0)) return [k, lx, ly];
  }
  for (const k of list) {
    if (k.state !== 'dirty') continue;
    const [lx, ly] = k.local(x, y);
    if (k.contains(lx, ly, 34)) return [k, U.clamp(lx, -40, 40), U.clamp(ly, -385, -6)];
  }
  return null;
};

W.resolve = function (d) {
  if (d.f) {
    const vx = (d.tx - d.sx) / d.dur, vy = (d.ty - d.sy) / d.dur + d.arc * 4 / d.dur;
    W.splashes.push({ x: d.tx, y: d.ty, vx: vx * 0.25, vy: vy * 0.2, gy: U.rand(640, 940), life: 3, r: 1.8, stamp: true });
    if (Math.random() < 0.6) {
      W.mist.push({ x: d.tx, y: d.ty, r: U.rand(45, 85), a: U.rand(0.35, 0.6), vx: U.rand(-6, 6), vy: U.rand(-4, 5), grow: 7, life: U.rand(5, 7.5), max: 7.5 });
    }
    return;
  }
  const hit = W.pickKid(d.tx, d.ty);
  if (hit) {
    const [k, lx, ly] = hit;
    k.wash(lx, ly, d.power);
    W.hitAcc++;
    for (let i = 0; i < 2; i++) {
      W.splashes.push({ x: d.tx, y: d.ty, vx: U.rand(-140, 140), vy: U.rand(-220, -50), gy: k.y + U.rand(-4, 14), life: 1, r: U.rand(1.2, 2.2), stamp: false });
    }
    if (Math.random() < 0.12) W.drips.push({ k, lx, ly, v: 30, ph: Math.random() * 6 });
    if (Math.random() < 0.22) W.mist.push({ x: d.tx, y: d.ty, r: U.rand(20, 40), a: 0.3, vx: U.rand(-10, 10), vy: U.rand(-14, -4), grow: 12, life: 2.6, max: 2.6 });
    SFX.splash(0.7);
  } else if (d.ty >= 630) {
    Wet.stamp(d.tx, d.ty, 24, 0.09);
    for (let i = 0; i < 2; i++) {
      W.splashes.push({ x: d.tx, y: d.ty, vx: U.rand(-90, 90), vy: U.rand(-170, -40), gy: d.ty + U.rand(-3, 3), life: 1, r: U.rand(1, 1.8), stamp: false });
    }
    if (Math.random() < 0.2) W.addFlow(d.tx, d.ty, false);
    if (Math.random() < 0.1) W.mist.push({ x: d.tx, y: d.ty - 10, r: U.rand(20, 36), a: 0.25, vx: U.rand(-8, 8), vy: -8, grow: 10, life: 2.2, max: 2.2 });
    SFX.splash(0.35);
  } else {
    const vx = (d.tx - d.sx) / d.dur;
    W.splashes.push({ x: d.tx, y: d.ty, vx: vx * 0.15, vy: 60, gy: U.rand(Math.max(d.ty + 20, 600), 660), life: 2, r: 1.5, stamp: true });
  }
};

W.addFlow = function (x, y, sandy, c) {
  W.flows.push({ x, y, vx: U.rand(-8, 8), vy: 20, sandy, c: c || [200, 225, 240], life: U.rand(5, 9), ph: Math.random() * 6, r: sandy ? U.rand(1.2, 2.4) : U.rand(1.5, 2.5) });
};

W.spawnGrain = function (k, lx, ly, r) {
  const pal = [[198, 170, 120], [170, 140, 96], [224, 206, 166], [140, 112, 76]];
  W.grains.push({ k, lx: lx + (Math.random() - 0.5) * r * 1.6, ly: ly + (Math.random() - 0.5) * r, vx: U.rand(-6, 6), vy: U.rand(10, 50), c: U.pick(pal), sz: U.rand(1.6, 3.2) });
};

W.spark = function (k, lx, ly) {
  for (let tries = 0; lx === undefined && tries < 6; tries++) {
    const cx = U.rand(-60, 60), cy = U.rand(-395, -5);
    if (k.contains(cx, cy, 0)) { lx = cx; ly = cy; }
  }
  if (lx === undefined) return;
  const [x, y] = k.toWorld(lx, ly);
  W.sparks.push({ x, y, vx: 0, vy: -6, s: U.rand(14, 30) * k.S, life: 0.9, max: 0.9, rot: Math.random(), delay: 0 });
};

W.sparkleBurst = function (k, n) {
  for (let i = 0; i < n; i++) {
    let lx = 0, ly = -200;
    for (let tries = 0; tries < 6; tries++) {
      const cx = U.rand(-75, 75), cy = U.rand(-410, 0);
      if (k.contains(cx, cy, 18)) { lx = cx; ly = cy; break; }
    }
    const [x, y] = k.toWorld(lx, ly);
    const a = Math.random() * Math.PI * 2;
    const sp = U.rand(10, 70) * k.S;
    const max = U.rand(0.6, 1.2);
    W.sparks.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 20, s: U.rand(20, 44) * k.S, life: max, max, rot: Math.random(), delay: Math.random() * 0.7 });
  }
};

W.sandPuff = function (k) {
  const [x, y] = k.toWorld(U.rand(20, 70), U.rand(-140, -100));
  for (let i = 0; i < 5; i++) {
    W.puffs.push({ x, y, vx: U.rand(-60, 60), vy: U.rand(-160, -60), gy: y + 30, life: 0.8, c: U.pick([[214, 192, 146], [190, 162, 116], [232, 216, 180]]) });
  }
};

// ---- 描画 ----
W.drawKidParticles = function (ctx, k) {
  for (const d of W.drips) {
    if (d.k !== k) continue;
    ctx.fillStyle = 'rgba(200,228,246,0.6)';
    ctx.beginPath(); ctx.ellipse(d.lx, d.ly, 2.4, 3.8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath(); ctx.arc(d.lx - 0.8, d.ly - 1.2, 0.9, 0, Math.PI * 2); ctx.fill();
  }
  for (const g of W.grains) {
    if (g.k !== k) continue;
    ctx.fillStyle = U.rgba(g.c);
    ctx.fillRect(g.lx, g.ly, g.sz, g.sz);
  }
};

W.drawGround = function (ctx) {
  for (const f of W.flows) {
    const a = Math.min(1, f.life);
    if (f.sandy) {
      ctx.fillStyle = U.rgba(f.c, 0.85 * a);
      ctx.fillRect(f.x, f.y, f.r, f.r * 0.8);
    } else {
      ctx.fillStyle = `rgba(235,245,252,${0.5 * a})`;
      ctx.fillRect(f.x, f.y, f.r * 1.6, 1.1);
    }
  }
  for (const p of W.puffs) {
    ctx.fillStyle = U.rgba(p.c, Math.min(1, p.life * 2));
    ctx.fillRect(p.x, p.y, 2.2, 2.2);
  }
};

W.drawAir = function (ctx) {
  const sh = W.sh;
  ctx.lineCap = 'round';
  // シャワーの水の束（うっすら見える水柱）
  if (sh.flow > 0.08 && W.fountainT <= 0) {
    const sx = sh.hx + Math.cos(sh.ang) * 18, sy = sh.hy + Math.sin(sh.ang) * 12;
    const d = Math.hypot(sh.tx - sx, sh.ty - sy);
    const mx = (sx + sh.tx) / 2, my = (sy + sh.ty) / 2 - (14 + d * 0.1) * 2;
    for (const [lw, a] of [[30, 0.07], [16, 0.09], [6, 0.12]]) {
      ctx.strokeStyle = `rgba(225,242,255,${a * sh.flow})`;
      ctx.lineWidth = lw;
      ctx.beginPath(); ctx.moveTo(sx, sy); ctx.quadraticCurveTo(mx, my, sh.tx, sh.ty); ctx.stroke();
    }
  }
  // 水の筋
  for (const d of W.drops) {
    const t = d.t, t0 = Math.max(0, t - 0.1);
    const x1 = U.lerp(d.sx, d.tx, t), y1 = U.lerp(d.sy, d.ty, t) - d.arc * 4 * t * (1 - t);
    const x0 = U.lerp(d.sx, d.tx, t0), y0 = U.lerp(d.sy, d.ty, t0) - d.arc * 4 * t0 * (1 - t0);
    const w = U.lerp(4.2, 1.6, t) * d.w;
    ctx.strokeStyle = `rgba(214,236,252,${0.62 + 0.25 * (1 - t)})`;
    ctx.lineWidth = w;
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillRect(x1 - w * 0.3, y1 - w * 0.3, w * 0.6, w * 0.6);
  }
  for (const p of W.splashes) {
    ctx.fillStyle = 'rgba(225,242,252,0.8)';
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
  }
  // 霧（白いもや）
  for (const m of W.mist) {
    const k = m.life / m.max;
    const a = m.a * (k < 0.3 ? k / 0.3 : 1) * 0.13;
    ctx.globalAlpha = a;
    ctx.drawImage(FX.blob, m.x - m.r, m.y - m.r, m.r * 2, m.r * 2);
  }
  ctx.globalAlpha = 1;
};

W.drawSparks = function (ctx) {
  ctx.globalCompositeOperation = 'lighter';
  for (const s of W.sparks) {
    if (s.delay > 0) continue;
    const p = 1 - s.life / s.max;
    const sz = s.s * Math.sin(Math.PI * p);
    if (sz <= 0.5) continue;
    ctx.save();
    ctx.translate(s.x, s.y); ctx.rotate(s.rot + p * 0.6);
    ctx.globalAlpha = 0.95;
    ctx.drawImage(W.glint, -sz, -sz, sz * 2, sz * 2);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
};

W.drawHose = function (ctx, front) {
  const sh = W.sh;
  const F = Scene.FAUCET;
  if (front) {
    // 子どもの足より手前の部分だけを、子どもの上にもう一度描く
    ctx.save();
    ctx.beginPath(); ctx.rect(G.vx0 - 10, 905, G.vx1 - G.vx0 + 20, G.vy1 - 905 + 200); ctx.clip();
  }
  const hbx = sh.hx + 16, hby = sh.hy + 96;
  // ホース（影→本体→つや）
  const path = () => {
    ctx.beginPath();
    ctx.moveTo(F.x, F.y);
    ctx.bezierCurveTo(F.x + 4, F.y + 80, F.x + 40, F.y + 120, F.x - 20, 800);
    ctx.bezierCurveTo(F.x - 120, 870, hbx + 260, hby + 40, hbx, hby);
  };
  ctx.lineCap = 'round';
  ctx.save(); ctx.translate(4, 8); path(); ctx.strokeStyle = 'rgba(30,30,30,0.22)'; ctx.lineWidth = 15; ctx.stroke(); ctx.restore();
  path(); ctx.strokeStyle = '#1f6b3a'; ctx.lineWidth = 13; ctx.stroke();
  ctx.save(); ctx.translate(-2, -3); path(); ctx.strokeStyle = 'rgba(140,220,160,0.55)'; ctx.lineWidth = 3.5; ctx.stroke(); ctx.restore();
  if (front) ctx.restore();
};

W.drawShower = function (ctx) {
  const sh = W.sh;
  W.drawHose(ctx, true);
  ctx.save();
  ctx.translate(sh.hx, sh.hy);
  // にぎり
  ctx.strokeStyle = '#ef8a1e'; ctx.lineWidth = 26;
  ctx.beginPath(); ctx.moveTo(4, 12); ctx.lineTo(16, 96); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,200,120,0.75)'; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(-3, 16); ctx.lineTo(8, 94); ctx.stroke();
  ctx.strokeStyle = 'rgba(150,70,10,0.35)'; ctx.lineWidth = 2;
  for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.moveTo(-6 + i * 1.6, 40 + i * 11); ctx.lineTo(20 + i * 1.6, 37 + i * 11); ctx.stroke(); }
  // ヘッド（水の出る方へ向く）
  ctx.rotate(sh.ang + Math.PI / 2);
  ctx.fillStyle = '#c96a10';
  ctx.beginPath(); ctx.ellipse(0, 6, 32, 14, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillRect(-32, -6, 64, 12);
  const hg = ctx.createLinearGradient(-32, 0, 32, 0);
  hg.addColorStop(0, '#ffb54a'); hg.addColorStop(0.5, '#f39a24'); hg.addColorStop(1, '#c46a12');
  ctx.fillStyle = hg;
  ctx.beginPath(); ctx.ellipse(0, -6, 32, 14, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#d9dde0';
  ctx.beginPath(); ctx.ellipse(0, -7, 24, 10, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#7d858c';
  for (let r = 0; r < 3; r++) {
    for (let i = 0; i < 6 + r * 4; i++) {
      const a = (i / (6 + r * 4)) * Math.PI * 2;
      ctx.fillRect(Math.cos(a) * (6 + r * 6) - 0.8, -7 + Math.sin(a) * (2.5 + r * 2.5) - 0.8, 1.6, 1.6);
    }
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.ellipse(0, -6, 30, 12.5, 0, Math.PI * 1.1, Math.PI * 1.6); ctx.stroke();
  ctx.restore();
};
