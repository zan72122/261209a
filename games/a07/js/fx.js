'use strict';
// ---- 泡・シャボン玉・しぶき・きらきら・あわの山 ----
const FX = { bubbles: [], drops: [], rings: [], sparks: [], blobs: [], patches: [], stuck: [] };
let foamPat = null;

function addBubble(x, y, r, vx = rand(-25, 25), vy = rand(-90, -40)) {
  if (FX.bubbles.length > 170) { const b = FX.bubbles.find(b => !b.dead); if (b) b.dead = true; }
  FX.bubbles.push({ x, y, r, vx, vy, life: 0, max: rand(4, 9), spr: (Math.random() * SPR.bubbles.length) | 0, ph: rand(0, TAU), grow: 0, dead: false });
}
function popBubble(b, loud) {
  if (b.dead) return;
  b.dead = true;
  const n = 5 + Math.min(10, b.r / 3);
  for (let i = 0; i < n; i++) {
    const a = rand(0, TAU), sp = rand(60, 170) * (0.6 + b.r / 40);
    FX.drops.push({ x: b.x + Math.cos(a) * b.r, y: b.y + Math.sin(a) * b.r, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 40, life: 0, max: rand(0.3, 0.55), r: rand(0.8, 2) });
  }
  FX.rings.push({ x: b.x, y: b.y, r: b.r, life: 0 });
  auPop(b.r, loud ? 1 : 0.35);
}
function addSparks(x, y, w, h, n) {
  for (let i = 0; i < n; i++) FX.sparks.push({ x: x + rand(-w, w), y: y + rand(-h, h), life: -rand(0, 0.8), max: rand(0.6, 1.1), s: rand(6, 14), rot: rand(0, 1) });
}
// 背中からたれる泡・投げた泡
function addBlob(x, y, vx, vy, r, mode, extra) {
  if (FX.blobs.length > 60) FX.blobs.shift();
  FX.blobs.push(Object.assign({ x, y, vx, vy, r, mode, life: 0, land: rand(700, 730) }, extra || {}));
}
function addPatch(x, y, r) {
  for (const p of FX.patches) {
    if (Math.abs(p.x - x) < p.r * 1.1 && Math.abs(p.y - y) < 16) { p.r = Math.min(48, p.r + r * 0.3); p.pop = 1; return; }
  }
  if (FX.patches.length > 40) return;
  FX.patches.push({ x, y, r: r * 1.1, pop: 1, seed: Math.random() * 100 });
}

function updateFX(dt) {
  const t = G.t;
  for (const b of FX.bubbles) {
    if (b.dead) continue;
    b.life += dt; b.grow = Math.min(1, b.grow + dt * 5);
    b.vx += (Math.sin(t * 0.6 + b.ph) * 14 - b.vx) * dt * 0.8;
    b.vy += ((-30 + b.r * 0.3) - b.vy) * dt * 0.7;
    b.x += b.vx * dt; b.y += b.vy * dt;
    if (b.life > b.max || b.y < G.y0 + b.r) popBubble(b, false);
  }
  FX.bubbles = FX.bubbles.filter(b => !b.dead);
  for (const d of FX.drops) { d.life += dt; d.vy += 900 * dt; d.x += d.vx * dt; d.y += d.vy * dt; }
  FX.drops = FX.drops.filter(d => d.life < d.max);
  for (const r of FX.rings) r.life += dt;
  FX.rings = FX.rings.filter(r => r.life < 0.16);
  for (const s of FX.sparks) s.life += dt;
  FX.sparks = FX.sparks.filter(s => s.life < s.max);
  for (const p of FX.patches) p.pop = Math.max(0, p.pop - dt * 3);
  for (const b of FX.blobs) {
    b.life += dt;
    if (b.mode === 'drip') {
      // 背中をつたって落ちる → 床にたまる
      b.vy += (b.life < 0.5 ? 120 : 1300) * dt; b.y += b.vy * dt; b.x += b.vx * dt;
      if (b.y > b.land) { b.dead = true; addPatch(b.x, b.land, b.r); }
    } else {
      b.vy += 900 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.rot = (b.rot || 0) + dt * 3;
      if (b.target && !b.target.dead) {
        const k = b.target;
        if (b.vy > 0 && Math.abs(b.x - k.cx) < 70 && b.y > 205 && b.y < 300) {
          b.dead = true; k.hatBoost = Math.min(2, k.hatBoost + 1); k.bounceT = t; k.laugh = 1;
          auGiggle(k.id ? 1.15 : 1); auSplash(0.5);
          for (let i = 0; i < 4; i++) addBubble(k.cx + rand(-40, 40), 230, rand(5, 12));
        }
      }
      if (b.vy > 0 && S.fe > 0.5 && b.y > frontY(b.x) + 6) { b.dead = true; auSplash(0.35); }
      if (b.y > G.y1 + 60) b.dead = true;
    }
  }
  FX.blobs = FX.blobs.filter(b => !b.dead);
}

function drawPatches(c) {
  for (const p of FX.patches) {
    const s = 1 + p.pop * 0.12;
    c.globalAlpha = 0.5; c.drawImage(SPR.puffsD[0], p.x - p.r * 1.5, p.y - p.r * 0.32, p.r * 3, p.r * 0.7); c.globalAlpha = 1;
    for (let i = 0; i < 4; i++) {
      const r = p.r * (0.45 + 0.25 * hash2(i, p.seed)) * s * (1 + 0.03 * Math.sin(G.t * 2 + i + p.seed));
      const ox = (i - 1.5) * p.r * 0.5, oy = -r * 0.3 + (i === 1 || i === 2 ? -p.r * 0.1 : 0);
      c.drawImage(SPR.puffs[i % 3], p.x + ox - r * 1.2, p.y + oy - r * 0.55, r * 2.4, r * 1.1);
    }
  }
}
function drawBlobs(c) {
  for (const b of FX.blobs) {
    const st = b.mode === 'drip' ? 1 + clamp(b.vy / 900, 0, 0.5) : 1;
    c.drawImage(SPR.puffs[(b.r | 0) % 3], b.x - b.r, b.y - b.r * st, b.r * 2, b.r * 2 * st);
  }
}
function drawStuck(c) {
  for (const s of FX.stuck) {
    const k = easeOutBack(clamp((G.t - s.t0) / 0.4, 0, 1));
    if (k <= 0) continue;
    const r = s.r * k;
    c.drawImage(SPR.puffs[s.i], s.x - r, s.y - r * 0.8, r * 2, r * 1.7);
    c.drawImage(SPR.puffs[(s.i + 1) % 3], s.x - r * 0.35 + r * 0.3, s.y + r * 0.55, r * 0.7, r * 0.62);
  }
}
function drawBubbles(c) {
  const t = G.t;
  for (const b of FX.bubbles) {
    const r = b.r * (0.3 + 0.7 * b.grow), w = 1 + 0.05 * Math.sin(t * 7 + b.ph);
    c.save(); c.translate(b.x, b.y); c.rotate(b.ph + t * 0.4);
    c.drawImage(SPR.bubbles[b.spr], -r * w * 1.067, -r / w * 1.067, r * 2.133 * w, r * 2.133 / w);
    c.restore();
  }
  c.fillStyle = 'rgba(225,240,250,0.85)';
  for (const d of FX.drops) { c.globalAlpha = 1 - d.life / d.max; circle(c, d.x, d.y, d.r); c.fill(); }
  c.globalAlpha = 1;
  for (const r of FX.rings) {
    c.strokeStyle = `rgba(255,255,255,${0.7 * (1 - r.life / 0.16)})`; c.lineWidth = 1.5;
    circle(c, r.x, r.y, r.r * (1 + r.life * 4)); c.stroke();
  }
}
function drawSparks(c) {
  for (const s of FX.sparks) {
    if (s.life < 0) continue;
    const k = Math.sin(clamp(s.life / s.max, 0, 1) * Math.PI), sz = s.s * k;
    c.save(); c.translate(s.x, s.y); c.rotate(s.rot + s.life);
    c.globalAlpha = k * 0.7; c.drawImage(SPR.glow, -sz * 1.6, -sz * 1.6, sz * 3.2, sz * 3.2);
    c.globalAlpha = k; c.fillStyle = '#fffdf0';
    c.beginPath();
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, rr = i % 2 ? sz * 0.22 : sz; c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
    c.closePath(); c.fill();
    c.restore();
  }
  c.globalAlpha = 1;
}

// あわの山の輪郭
function frontY(x) {
  const t = G.t, e = S.fe;
  let post = 446 + Math.sin(x * 0.012 + t * 0.7) * 9 + Math.sin(x * 0.033 - t * 1.05) * 5;
  post -= clamp((250 - x) / 140, 0, 1) * 75;
  post -= smooth((x - 690) / 130) * 78;
  for (const k of KIDS) { const d = (x - k.cx) / 95; post -= 24 * Math.exp(-d * d); }
  return lerp(G.y1 + 80, post, e);
}
function backY(x) {
  const t = G.t;
  let y = 400 + Math.sin(x * 0.016 - t * 0.6) * 10 + Math.sin(x * 0.041 + t * 0.9) * 5;
  y -= clamp((270 - x) / 150, 0, 1) * 95;
  y -= smooth((x - 680) / 150) * 100;
  return lerp(G.y1 + 80, y, S.fbe);
}

// lowFn: これより下は手前の泡で隠れるので塗らない（奥の泡用）
function drawFoamBank(c, yFn, pr, dark, lowFn) {
  if (!foamPat) foamPat = c.createPattern(SPR.foamTex, 'repeat');
  const X0 = G.x0 - 60, X1 = G.x1 + 60, Yb = G.y1 + 20, step = 30;
  let top = 1e9;
  c.beginPath(); c.moveTo(X0, Yb);
  for (let x = X0; x <= X1 + 15; x += 15) { const y = yFn(x) + pr * 0.4; top = Math.min(top, y); c.lineTo(x, y); }
  if (lowFn) for (let x = X1 + 15; x >= X0; x -= 30) c.lineTo(x, Math.min(Yb, lowFn(x) + 60));
  else { c.lineTo(X1 + 15, Yb); }
  c.closePath();
  const g = c.createLinearGradient(0, top, 0, top + 380);
  if (dark) { g.addColorStop(0, '#e3eaf1'); g.addColorStop(1, '#b9c7d4'); }
  else { g.addColorStop(0, '#fbfdff'); g.addColorStop(1, '#d4dee8'); }
  c.fillStyle = g; c.fill();
  c.save(); c.clip(); c.globalAlpha = dark ? 0.35 : 0.55; c.fillStyle = foamPat;
  c.fillRect(X0, top, X1 - X0 + 15, Yb - top); c.restore();
  const sprs = dark ? SPR.puffsD : SPR.puffs, n = sprs.length;
  for (let row = dark ? 1 : 2; row >= 0; row--) {
    const st = step * (row ? 1.25 : 1);
    const i0 = Math.floor(X0 / st) - 1, i1 = Math.ceil(X1 / st) + 1;
    for (let i = i0; i <= i1; i++) {
      const h = hash2(i, 3.7 + row), h2 = hash2(i, 9.1 + row);
      const x = i * st + (h - 0.5) * st * 0.8 + row * st * 0.37;
      const rr = pr * (0.5 + h2 * 0.75) * (1 + 0.05 * Math.sin(G.t * 1.3 + i * 1.7)) * (1 - row * 0.06);
      const y = yFn(x) + rr * 0.3 + row * pr * 0.5 - (h - 0.5) * pr * 0.35;
      c.drawImage(sprs[(((i + row) % n) + n) % n], x - rr, y - rr, rr * 2, rr * 2);
    }
  }
}
