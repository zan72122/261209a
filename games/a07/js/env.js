'use strict';
// ---- 動く環境（窓の木もれ日・湯船の水面・アヒル・しずく・湯気・洗面器） ----
const ENV = {
  duck: { x: 860, y: 446, vy: 0, jy: 0, rot: 0, phase: 0 },
  drip: { t: 2.5, size: 0, y: 0, falling: false, vy: 0 },
  ripples: [],     // 湯船の波紋
  bowlRip: [],     // 洗面器の波紋
  steam: [],
  sun: 0.6,
};
const BOWL = { x: 212, rim: 664, bot: 714, rx: 68, ry: 16 };

function initEnv() {
  for (let i = 0; i < 8; i++) ENV.steam.push(newSteam(true));
}
function newSteam(initial) {
  const fromTub = Math.random() < 0.7;
  return {
    x: fromTub ? rand(770, Math.max(800, G.x1)) : rand(150, 700),
    y: initial ? rand(150, 460) : (fromTub ? 440 : rand(560, 700)),
    s: rand(80, 140), vy: rand(-14, -6), vx: rand(-4, 4), a: 0, life: initial ? rand(0, 10) : 0, max: rand(10, 18),
  };
}

function updateEnv(dt) {
  const t = G.t, d = ENV.duck;
  ENV.sun = 0.55 + 0.45 * noise1(t * 0.07);
  // アヒル
  d.vy += 1600 * dt; d.jy += d.vy * dt;
  if (d.jy > 0) {
    if (d.vy > 200) { if (!ENV.duckOnFoam) ENV.ripples.push({ x: d.x, r: 4, a: 1 }); auSplash(0.6); }
    d.jy = 0; d.vy = 0;
  }
  if (S.fe > 0) d.x = lerp(d.x, 880 + Math.sin(t * 0.21) * 40, dt * 0.5);
  else d.x = 862 + Math.sin(t * 0.13) * 42;
  const water = 446 + Math.sin(t * 1.6) * 1.6;
  const foamTop = S.fe > 0 ? frontY(d.x) - 24 + Math.sin(t * 1.3) * 2 : 1e9;
  ENV.duckOnFoam = foamTop < water;
  d.y = Math.min(water, foamTop) + d.jy;
  d.rot = Math.sin(t * 1.1) * 0.06 + clamp(d.vy * 0.0004, -0.2, 0.2);
  for (const r of ENV.ripples) { r.r += dt * 40; r.a -= dt * 0.8; }
  ENV.ripples = ENV.ripples.filter(r => r.a > 0);
  if (Math.random() < dt * 0.4 && !ENV.duckOnFoam) ENV.ripples.push({ x: d.x + rand(-20, 30), r: 2, a: 0.5 });
  // じゃ口のしずく
  const dr = ENV.drip;
  if (!dr.falling) {
    dr.t -= dt; dr.size = clamp(1 - dr.t / 2.5, 0, 1);
    if (dr.t <= 0) { dr.falling = true; dr.y = 494; dr.vy = 0; }
  } else {
    dr.vy += 1400 * dt; dr.y += dr.vy * dt;
    if (dr.y > BOWL.rim + 6) {
      dr.falling = false; dr.t = rand(2.5, 4.5); dr.size = 0;
      if (S.fe < 0.3) { ENV.bowlRip.push({ r: 2, a: 1 }); auDrip(0.7); for (let i = 0; i < 4; i++) FX.drops.push({ x: 207, y: BOWL.rim + 4, vx: rand(-50, 50), vy: rand(-160, -80), life: 0, max: 0.35, r: 1.3 }); }
    }
  }
  for (const r of ENV.bowlRip) { r.r += dt * 30; r.a -= dt * 1.1; }
  ENV.bowlRip = ENV.bowlRip.filter(r => r.a > 0);
  // 湯気
  for (let i = 0; i < ENV.steam.length; i++) {
    const s = ENV.steam[i];
    s.life += dt; s.y += s.vy * dt; s.x += (s.vx + Math.sin(t * 0.3 + i) * 5) * dt; s.s += dt * 3;
    s.a = Math.sin(clamp(s.life / s.max, 0, 1) * Math.PI);
    if (s.life > s.max) ENV.steam[i] = newSteam(false);
  }
}

function drawWindowDyn(c) {
  const t = G.t;
  c.save(); c.beginPath(); c.rect(116, 46, 180, 144); c.clip();
  c.fillStyle = `rgba(255,252,228,${0.25 * ENV.sun})`; c.fillRect(116, 46, 180, 144);
  // 外の木の葉のかげ（ぼんやり揺れる）
  const leaves = [[150, 70, 46], [190, 96, 38], [255, 64, 52], [280, 120, 40], [132, 140, 36], [232, 150, 30]];
  for (let i = 0; i < leaves.length; i++) {
    const [lx, ly, lr] = leaves[i];
    const sw = Math.sin(t * 0.8 + i * 1.3) * 7 + (noise1(t * 0.4 + i * 5) - 0.5) * 16;
    softBlob(c, lx + sw, ly + sw * 0.3, lr, `rgba(96,128,104,${0.15 + 0.08 * (1 - ENV.sun)})`, 'rgba(96,128,104,0)');
  }
  c.restore();
}

function drawLightRays(c) {
  const a = 0.05 + 0.06 * ENV.sun;
  c.save(); c.globalCompositeOperation = 'lighter';
  c.translate(205, 170); c.rotate(1.12); c.translate(300, 0); c.scale(3.4, 1);
  softBlob(c, 0, 0, 100, `rgba(255,246,215,${a})`, 'rgba(255,246,215,0)');
  c.restore();
}

function drawTubWater(c) {
  const t = G.t, top = 431, bot = 457, X1 = G.x1 + 6;
  c.save();
  c.beginPath(); c.moveTo(764, top); c.lineTo(X1, top); c.lineTo(X1, bot); c.lineTo(749, bot); c.closePath(); c.clip();
  const g = c.createLinearGradient(0, top, 0, bot);
  g.addColorStop(0, '#86bec6'); g.addColorStop(0.4, '#a6d4d8'); g.addColorStop(1, '#c3e4e3');
  c.fillStyle = g; c.fillRect(745, top, X1 - 745, bot - top);
  // 奥の壁の映り込み
  c.fillStyle = 'rgba(255,255,255,0.18)'; c.fillRect(745, top, X1 - 745, 3);
  // ゆらめく光
  c.strokeStyle = 'rgba(255,255,255,0.55)'; c.lineWidth = 1.1;
  const span = Math.max(60, X1 - 760);
  for (let i = 0; i < 18; i++) {
    const y = top + 4 + (i % 6) * 3.6;
    const xs = 760 + ((i * 97 + t * (10 + i * 1.7)) % span);
    const w = 14 + (i % 4) * 6;
    c.beginPath(); c.moveTo(xs, y); c.quadraticCurveTo(xs + w / 2, y - 1.4 + Math.sin(t * 2 + i) * 0.8, xs + w, y); c.stroke();
  }
  // 波紋
  for (const r of ENV.ripples) {
    c.strokeStyle = `rgba(255,255,255,${0.6 * r.a})`; c.lineWidth = 1.2;
    ellipse(c, r.x, 448, r.r, r.r * 0.22); c.stroke();
  }
  c.restore();
}

function drawDuck(c, clipWater) {
  const d = ENV.duck;
  c.save();
  if (clipWater) {
    c.beginPath(); c.rect(G.x0 - 10, G.y0 - 10, G.x1 - G.x0 + 20, 458 - G.y0 + 10); c.clip();
    c.fillStyle = 'rgba(255,215,60,0.25)'; ellipse(c, d.x + 4, 452, 36, 3); c.fill();
  }
  c.translate(d.x, d.y); c.rotate(d.rot);
  c.drawImage(SPR.duck, -50, -52, 100, 80);
  c.restore();
}

function drawDrip(c) {
  const dr = ENV.drip;
  const r = dr.falling ? 3.2 : 1 + dr.size * 2.4;
  const y = dr.falling ? dr.y : 491 + dr.size * 2.5;
  const g = c.createRadialGradient(206, y - r * 0.4, 0.3, 207.5, y, r);
  g.addColorStop(0, 'rgba(255,255,255,0.95)'); g.addColorStop(1, 'rgba(150,190,210,0.6)');
  c.fillStyle = g; ellipse(c, 207.5, y, r * 0.85, r * (dr.falling ? 1.3 : 1)); c.fill();
}

function drawBowl(c, part) {
  const b = BOWL, t = G.t;
  if (part === 'back') {
    c.save(); c.translate(b.x, 0);
    const g = c.createRadialGradient(-10, b.rim - 4, 4, 0, b.rim, b.rx);
    g.addColorStop(0, '#f2d3cf'); g.addColorStop(1, '#d9a9a2');
    c.fillStyle = g; ellipse(c, 0, b.rim, b.rx, b.ry); c.fill();
    // 石けん水
    const w = c.createLinearGradient(0, b.rim - 10, 0, b.rim + 12);
    w.addColorStop(0, '#d5e9ee'); w.addColorStop(1, '#b8d8e0');
    c.fillStyle = w; ellipse(c, 0, b.rim + 4, b.rx - 7, b.ry - 4.5); c.fill();
    for (const r of ENV.bowlRip) { c.strokeStyle = `rgba(255,255,255,${0.7 * r.a})`; c.lineWidth = 1.1; ellipse(c, -5, b.rim + 4, r.r, r.r * 0.24); c.stroke(); }
    // 水面の泡
    const n = 9 + Math.floor(S.bowlFoam * 14);
    for (let i = 0; i < n; i++) {
      const a = hash2(i, 9) * TAU, rr = Math.sqrt(hash2(i, 4)) * (b.rx - 14);
      const px = Math.cos(a) * rr, py = b.rim + 4 + Math.sin(a) * rr * 0.2, s = 5 + hash2(i, 2) * 8 + Math.sin(t * 2 + i) * 0.6;
      c.drawImage(SPR.puffs[i % 3], px - s, py - s * 0.7, s * 2, s * 1.4);
    }
    c.restore();
  } else {
    c.save(); c.translate(b.x, 0);
    c.beginPath();
    c.moveTo(-b.rx, b.rim);
    c.lineTo(-b.rx + 15, b.bot);
    c.ellipse(0, b.bot, b.rx - 15, 10, 0, Math.PI, 0, true);
    c.lineTo(b.rx, b.rim);
    c.ellipse(0, b.rim, b.rx, b.ry, 0, 0, Math.PI, false);
    c.closePath();
    const g = c.createLinearGradient(-b.rx, 0, b.rx, 0);
    g.addColorStop(0, '#ffd2ca'); g.addColorStop(0.3, '#ffe1db'); g.addColorStop(0.7, '#f3b2a8'); g.addColorStop(1, '#d98c82');
    c.fillStyle = g; c.fill();
    c.strokeStyle = '#ffece8'; c.lineWidth = 5;
    c.beginPath(); c.ellipse(0, b.rim, b.rx - 1, b.ry - 1, 0, 0, Math.PI, false); c.stroke();
    c.strokeStyle = 'rgba(190,120,110,0.35)'; c.lineWidth = 1.5;
    c.beginPath(); c.ellipse(0, b.rim + 3, b.rx - 1, b.ry - 1, 0, 0.15, Math.PI - 0.15, false); c.stroke();
    c.fillStyle = 'rgba(255,255,255,0.4)'; rrect(c, -b.rx + 18, b.rim + 12, 8, 26, 4); c.fill();
    c.restore();
  }
}

function drawBowlShadow(c) {
  c.save(); c.translate(BOWL.x, BOWL.bot + 2); c.scale(1, 0.18);
  softBlob(c, 0, 0, 90, 'rgba(30,40,50,0.35)', 'rgba(30,40,50,0)');
  c.restore();
}

function drawSteam(c) {
  for (const s of ENV.steam) {
    c.globalAlpha = s.a * (0.1 + S.fe * 0.04);
    c.drawImage(SPR.steam, s.x - s.s, s.y - s.s, s.s * 2, s.s * 2);
  }
  c.globalAlpha = 1;
}
