/* おしりドンッと押し出しっこ (a16)
 * 公園の広場の体操マット。子どもたちはおしりをぶつけ合って相手を前へ押し進める。
 * 文字は一切描画しない。タップとドラッグのみ。
 */
(() => {
'use strict';

// ====================================================================
// utils
// ====================================================================
const TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => t * t * (3 - 2 * t);
const rnd = (a, b) => a + (b - a) * Math.random();
function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function hex(h) {
  h = h.replace('#', '');
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}
const mixc = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const css = (c, a = 1) => (a >= 1
  ? `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})`
  : `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a.toFixed(3)})`);
const WARM = [255, 247, 228], COOL = [30, 34, 66];
const tint = (c, k) => (k >= 0 ? mixc(c, WARM, k) : mixc(c, COOL, -k));
const tc = (c, k, a = 1) => css(tint(c, k), a);

// ====================================================================
// world constants
// ====================================================================
const DW = 1600, DH = 900;
const VPX = 800, PK = 0.0016;
const sAt = (gy) => 1 + (gy - 650) * PK;
const pxAt = (wx, gy) => VPX + (wx - VPX) * sAt(gy);
const MAT = { x0: 200, x1: 1250, g0: 608, g1: 722, th: 22 };
const CONTACT = 88;
const MINX = 252, MAXX = 1198;
const GRAV = 2400, FRIC = 1900, V_PUSH = 620, V_HOP = 260, REST_E = 0.85;
const GROUND_TOP = 346;
const KID_SCALE = 1.0;

// ====================================================================
// canvas & view
// ====================================================================
const canvas = document.getElementById('c');
const ctx = canvas.getContext('2d');
let W = 0, H = 0, DPR = 1, VS = 1, OX = 0, OY = 0;
let viewL = 0, viewR = DW, viewT = 0, viewB = DH;

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h));
  return c;
}
// sprite drawn in design units, rendered at device resolution
function makeSprite(w, h, fn) {
  const c = makeCanvas(w * VS, h * VS);
  const g = c.getContext('2d');
  g.scale(VS, VS);
  fn(g);
  c.dw = w; c.dh = h;
  return c;
}

// ====================================================================
// leaf sprites (ginkgo)
// ====================================================================
const LEAF = [];   // canvases 64x64
let LEAF_SHADOW = null;
function drawGinkgo(g, S, hue, sat, lig, notch, seed) {
  const R2 = mulberry32(seed);
  g.save();
  g.translate(S / 2, S * 0.74);
  const h = S * 0.46;
  const A = 1.08; // half fan angle
  // stem
  g.strokeStyle = `hsl(${hue - 4},${sat - 25}%,${lig - 16}%)`;
  g.lineWidth = S * 0.032; g.lineCap = 'round';
  g.beginPath(); g.moveTo(0, -h * 0.05); g.quadraticCurveTo(S * 0.03, S * 0.09, -S * 0.01, S * 0.2); g.stroke();
  // blade
  const path = new Path2D();
  path.moveTo(0, 0);
  const lx = -Math.sin(A) * h * 0.96, ly = -Math.cos(A) * h * 0.96;
  path.quadraticCurveTo(lx * 0.35, ly * 0.62 - h * 0.06, lx, ly);
  const N = 26;
  for (let k = 0; k <= N; k++) {
    const u = k / N;
    const ang = lerp(-A, A, u);
    let rr = h * (1 + 0.035 * Math.sin(u * TAU * 4 + seed) + (R2() - 0.5) * 0.03);
    if (notch) { const d = Math.abs(u - 0.5); if (d < 0.07) rr *= 0.74 + 0.26 * (d / 0.07); }
    path.lineTo(Math.sin(ang) * rr, -Math.cos(ang) * rr * 0.98);
  }
  const rx = Math.sin(A) * h * 0.96;
  path.quadraticCurveTo(rx * 0.35, ly * 0.62 - h * 0.06, 0, 0);
  path.closePath();
  const gr = g.createRadialGradient(0, 0, 1, 0, -h * 0.4, h * 1.05);
  gr.addColorStop(0, `hsl(${hue + 6},${sat - 10}%,${lig - 8}%)`);
  gr.addColorStop(0.45, `hsl(${hue},${sat}%,${lig}%)`);
  gr.addColorStop(0.9, `hsl(${hue - 3},${sat}%,${lig + 4}%)`);
  gr.addColorStop(1, `hsl(${hue - 8},${sat}%,${lig - 6}%)`);
  g.fillStyle = gr;
  g.fill(path);
  // veins
  g.save();
  g.clip(path);
  g.strokeStyle = `hsla(${hue - 10},${sat}%,${lig - 22}%,0.22)`;
  g.lineWidth = S * 0.008;
  for (let k = 0; k < 15; k++) {
    const ang = lerp(-A * 0.95, A * 0.95, k / 14);
    g.beginPath(); g.moveTo(0, 0);
    g.lineTo(Math.sin(ang) * h * 1.1, -Math.cos(ang) * h * 1.1);
    g.stroke();
  }
  // light sheen
  const sh = g.createLinearGradient(-h, -h, h * 0.4, 0);
  sh.addColorStop(0, 'rgba(255,255,235,0.28)');
  sh.addColorStop(1, 'rgba(255,255,235,0)');
  g.fillStyle = sh; g.fillRect(-h * 1.2, -h * 1.2, h * 2.4, h * 1.3);
  g.restore();
  // edge
  g.strokeStyle = `hsla(${hue - 10},${sat}%,${lig - 25}%,0.35)`;
  g.lineWidth = S * 0.012;
  g.stroke(path);
  g.restore();
}
function makeLeafSprites() {
  const S = 64;
  const R2 = mulberry32(777);
  for (let i = 0; i < 20; i++) {
    const c = makeCanvas(S, S);
    const g = c.getContext('2d');
    let hue = 45 + R2() * 7, sat = 88 + R2() * 10, lig = 52 + R2() * 9;
    if (i % 10 === 3) { hue = 58; sat = 62; lig = 47; }
    if (i % 10 === 7) { hue = 36; sat = 72; lig = 44; }
    if (i % 10 === 9) { hue = 40; sat = 90; lig = 50; }
    drawGinkgo(g, S, hue, sat, lig, i % 3 !== 0, i * 13 + 5);
    LEAF.push(c);
  }
  LEAF_SHADOW = makeCanvas(S, S);
  const sg = LEAF_SHADOW.getContext('2d');
  sg.drawImage(LEAF[0], 0, 0);
  sg.globalCompositeOperation = 'source-in';
  sg.fillStyle = '#2a2015'; sg.fillRect(0, 0, S, S);
}

// ====================================================================
// layers
// ====================================================================
let L = {}; // layers & sprites
let groundCtx = null;
const TREES = [];
const CLOUDS = [];
const PILE = {
  R: { cx: 1405, gy: 668, w: 300, h: 125, alpha: 1, ver: 0 },
  Rf: { cx: 1405, gy: 670, w: 360, h: 58, alpha: 0, ver: 0 },
  L: { cx: 158, gy: 668, w: 236, h: 84, alpha: 0, ver: 0 },
};
const SETTLED = [];       // settled leaves (for rebake)
const BAKE_Q = [];        // settled but not yet baked into the ground layer (drawn live meanwhile)
let bakeT = 0;
function flushBake() {
  for (const s of BAKE_Q) bakeLeaf(s);
  BAKE_Q.length = 0; bakeT = 0;
}
function drawPendingLeaf(g, s) {
  const sc = sAt(s.gy);
  const sx = VPX + (s.x - VPX) * sc, sy = s.gy - s.h * sc;
  const dw = 26 * sc * s.sc * VS / AT_FILL;
  let ri = Math.round(s.rot / TAU * AT_ROT) % AT_ROT; if (ri < 0) ri += AT_ROT;
  const idx = ((s.si % AT_N) * AT_ROT + ri) * AT_FLIP + 1;
  g.drawImage(ATLAS, (idx % AT_COLS) * AT_SZ, ((idx / AT_COLS) | 0) * AT_SZ, AT_SZ, AT_SZ,
    OX + sx * VS - dw / 2, OY + sy * VS - dw / 2, dw, dw);
}
const SETTLED_MAX = 7500;

function buildLayers() {
  L = {};
  L.sky = makeCanvas(W, H);
  drawSky(L.sky.getContext('2d'));
  L.far = makeCanvas(W, H);
  drawFar(L.far.getContext('2d'));
  L.ground = makeCanvas(W, H);
  groundCtx = L.ground.getContext('2d');
  drawGround(groundCtx);
  drawMid(groundCtx);
  buildLeafAtlas();
  L.vig = makeCanvas(W, H);
  drawVignette(L.vig.getContext('2d'));
  // tree canopies
  for (const t of TREES) {
    t.full = makeCanopy(t, false);
    t.thin = makeCanopy(t, true);
  }
  // clouds
  for (const c of CLOUDS) c.spr = makeCloud(c);
  // piles
  for (const k of Object.keys(PILE)) makePile(PILE[k], k === 'R' ? 11 : k === 'Rf' ? 23 : 37);
  // rebake settled leaves
  BAKE_Q.length = 0;
  for (const s of SETTLED) bakeLeaf(s);
}

function setWorldTransform(g) { g.setTransform(VS, 0, 0, VS, OX, OY); }

// ---------------------------- sky
function drawSky(g) {
  setWorldTransform(g);
  const top = viewT - 10, bot = 420;
  const gr = g.createLinearGradient(0, Math.min(top, -300), 0, bot);
  gr.addColorStop(0, '#3f7fc4');
  gr.addColorStop(0.35, '#6aa3db');
  gr.addColorStop(0.7, '#a9cbe8');
  gr.addColorStop(0.9, '#dbe7ec');
  gr.addColorStop(1, '#eee9dc');
  g.fillStyle = gr;
  g.fillRect(viewL - 10, top, viewR - viewL + 20, bot - top);
  // sun glow (sun is up-left, outside the frame)
  const sg = g.createRadialGradient(80, -120, 10, 80, -120, 900);
  sg.addColorStop(0, 'rgba(255,250,232,0.75)');
  sg.addColorStop(0.35, 'rgba(255,246,222,0.25)');
  sg.addColorStop(1, 'rgba(255,246,222,0)');
  g.fillStyle = sg;
  g.fillRect(viewL - 10, top, viewR - viewL + 20, bot - top);
}

// ---------------------------- clouds
function initClouds() {
  CLOUDS.length = 0;
  const R2 = mulberry32(99);
  const top = Math.max(viewT, -900) + 20;
  const n = 7 + Math.round((30 - top) / 160);
  for (let i = 0; i < n; i++) {
    CLOUDS.push({
      x: lerp(viewL - 300, viewR + 100, (i * 0.618) % 1) + R2() * 120,
      y: i < 7 ? 30 + R2() * 170 : lerp(top, 30, R2()),
      w: 240 + R2() * 220, h: 80 + R2() * 60,
      v: 4 + R2() * 6, seed: 300 + i * 17,
    });
  }
}
function makeCloud(c) {
  return makeSprite(c.w + 40, c.h + 40, (g) => {
    const R2 = mulberry32(c.seed);
    const puffs = [];
    const n = 16 + ((c.w / 30) | 0);
    for (let i = 0; i < n; i++) {
      const u = R2();
      const x = 20 + c.w * (0.08 + 0.84 * u);
      const hump = Math.sin(u * Math.PI);
      const r = (c.h * 0.22 + R2() * c.h * 0.25) * (0.6 + 0.6 * hump);
      const y = 20 + c.h - r * 0.75 - hump * c.h * 0.32 * R2();
      puffs.push({ x, y, r });
    }
    puffs.sort((a, b) => a.y - b.y);
    for (const p of puffs) {
      const gr = g.createRadialGradient(p.x - p.r * 0.35, p.y - p.r * 0.45, p.r * 0.1, p.x, p.y, p.r * 1.05);
      gr.addColorStop(0, 'rgba(255,255,255,0.97)');
      gr.addColorStop(0.55, 'rgba(250,252,255,0.92)');
      gr.addColorStop(0.85, 'rgba(226,234,245,0.7)');
      gr.addColorStop(1, 'rgba(215,226,240,0)');
      g.fillStyle = gr;
      g.beginPath(); g.arc(p.x, p.y, p.r * 1.05, 0, TAU); g.fill();
    }
    g.globalCompositeOperation = 'source-atop';
    const sh = g.createLinearGradient(0, 20, 0, 20 + c.h);
    sh.addColorStop(0, 'rgba(255,255,255,0)');
    sh.addColorStop(0.6, 'rgba(160,178,205,0.05)');
    sh.addColorStop(1, 'rgba(140,160,195,0.35)');
    g.fillStyle = sh; g.fillRect(0, 0, c.w + 40, c.h + 40);
  });
}

// ---------------------------- far (buildings + trunks)
function initTrees() {
  TREES.length = 0;
  for (let n = -6; n <= 14; n++) {
    const R2 = mulberry32(1000 + n * 31);
    const x = n * 205 + (R2() - 0.5) * 70;
    const r = R2();
    const type = r < 0.64 ? 'g' : r < 0.84 ? 'z' : 'e';
    const w = type === 'g' ? 150 + R2() * 50 : type === 'z' ? 230 + R2() * 70 : 190 + R2() * 50;
    const h = type === 'g' ? 240 + R2() * 60 : type === 'z' ? 200 + R2() * 50 : 180 + R2() * 40;
    const base = 236 + R2() * 26; // canopy bottom (screen y)
    TREES.push({ x, type, w, h, base, seed: 5000 + n * 7, ph: R2() * TAU, shake: 0, thinMix: 0 });
  }
}
function drawFar(g) {
  setWorldTransform(g);
  // distant buildings (hazy)
  const R2 = mulberry32(4242);
  for (let x = Math.floor((viewL - 300) / 260) * 260; x < viewR + 300; x += 180 + R2() * 160) {
    const bw = 140 + R2() * 170, bh = 110 + R2() * 120;
    const y0 = GROUND_TOP - 10 - bh;
    const col = mixc([178, 192, 208], [214, 224, 232], R2() * 0.5);
    g.fillStyle = css(col);
    g.fillRect(x, y0, bw, bh + 20);
    // side face
    g.fillStyle = css(tint(col, -0.08));
    g.fillRect(x + bw, y0 + 6, 18, bh + 14);
    // roof line
    g.fillStyle = css(tint(col, 0.15));
    g.fillRect(x - 2, y0 - 3, bw + 4, 4);
    // windows / balconies (just rows)
    g.fillStyle = css(tint(col, -0.1), 0.7);
    for (let yy = y0 + 12; yy < y0 + bh; yy += 17) {
      g.fillRect(x + 6, yy, bw - 12, 3);
      for (let xx = x + 10; xx < x + bw - 10; xx += 22) g.fillRect(xx, yy - 8, 12, 7);
    }
  }
  // haze over buildings
  const hz = g.createLinearGradient(0, 120, 0, GROUND_TOP);
  hz.addColorStop(0, 'rgba(220,232,240,0.35)');
  hz.addColorStop(1, 'rgba(236,236,228,0.55)');
  g.fillStyle = hz;
  g.fillRect(viewL, 100, viewR - viewL, GROUND_TOP - 100);
  // trunks
  for (const t of TREES) {
    if (t.x < viewL - 300 || t.x > viewR + 300) continue;
    const tw = t.type === 'z' ? 11 : 9;
    const gr = g.createLinearGradient(t.x - tw, 0, t.x + tw, 0);
    gr.addColorStop(0, '#8a7867'); gr.addColorStop(0.5, '#6a5848'); gr.addColorStop(1, '#4a3d33');
    g.fillStyle = gr;
    g.beginPath();
    g.moveTo(t.x - tw * 1.25, GROUND_TOP - 2);
    g.quadraticCurveTo(t.x - tw * 0.8, (GROUND_TOP + t.base) / 2, t.x - tw * 0.6, t.base - 20);
    g.lineTo(t.x + tw * 0.6, t.base - 20);
    g.quadraticCurveTo(t.x + tw * 0.8, (GROUND_TOP + t.base) / 2, t.x + tw * 1.25, GROUND_TOP - 2);
    g.closePath(); g.fill();
  }
}

function canopyInside(t, x, y) {
  // x,y relative: x in [-w/2,w/2], y in [-h,0] (0 = canopy bottom)
  const yn = -y / t.h; // 0..1 bottom→top
  if (yn < 0 || yn > 1) return false;
  let hw;
  if (t.type === 'g') hw = t.w / 2 * Math.pow(Math.sin(Math.PI * Math.pow(yn, 0.85)), 0.8) * (1 - 0.18 * yn);
  else if (t.type === 'z') hw = t.w / 2 * Math.pow(Math.sin(Math.PI * Math.pow(yn, 0.6)), 0.7);
  else hw = t.w / 2 * Math.pow(Math.sin(Math.PI * yn), 0.6);
  return Math.abs(x) < hw;
}
function makeCanopy(t, thin) {
  const pad = 22;
  return makeSprite(t.w + pad * 2, t.h + pad * 2, (g) => {
    const R2 = mulberry32(t.seed + (thin ? 1 : 0));
    const cx = t.w / 2 + pad, by = t.h + pad;
    // branches
    g.lineCap = 'round';
    const nb = thin ? 11 : 7;
    for (let i = 0; i < nb; i++) {
      const a = -Math.PI / 2 + (R2() - 0.5) * (t.type === 'z' ? 1.9 : 1.2);
      const len = t.h * (0.3 + R2() * 0.5);
      g.strokeStyle = i % 2 ? '#5e4d40' : '#4f4036';
      g.lineWidth = 4.2 - i * 0.22;
      g.beginPath(); g.moveTo(cx, by + 4);
      const ex = cx + Math.cos(a) * len, ey = by + Math.sin(a) * len;
      g.quadraticCurveTo(cx + Math.cos(a) * len * 0.3, by + Math.sin(a) * len * 0.6, ex, ey);
      g.stroke();
      // twigs
      g.lineWidth = 1.4;
      for (let j = 0; j < 3; j++) {
        const u = 0.4 + R2() * 0.5;
        const bx = lerp(cx, ex, u), byy = lerp(by, ey, u);
        const a2 = a + (R2() - 0.5) * 1.6;
        g.beginPath(); g.moveTo(bx, byy); g.lineTo(bx + Math.cos(a2) * 22, byy + Math.sin(a2) * 22); g.stroke();
      }
    }
    // palette
    let hue, sat, l0, l1;
    if (t.type === 'g') { hue = 47; sat = 90; l0 = 36; l1 = 72; }
    else if (t.type === 'z') { hue = 26; sat = 62; l0 = 28; l1 = 60; }
    else { hue = 105; sat = 28; l0 = 16; l1 = 42; }
    const nc = Math.round((t.w * t.h) / (thin ? 1400 : 520));
    const clusters = [];
    let guard = 0;
    while (clusters.length < nc && guard++ < nc * 30) {
      const x = (R2() - 0.5) * t.w, y = -R2() * t.h;
      if (!canopyInside(t, x, y)) continue;
      clusters.push({ x, y, r: 10 + R2() * 12 });
    }
    clusters.sort((a, b) => a.y - b.y);
    for (const c of clusters) {
      const nx = c.x / (t.w / 2), ny = -c.y / t.h; // -1..1, 0..1
      const light = clamp(0.55 - 0.3 * nx + 0.35 * (ny - 0.5) + (R2() - 0.5) * 0.25, 0, 1);
      const nb2 = thin ? 7 : 13;
      for (let k = 0; k < nb2; k++) {
        const a = R2() * TAU, d = Math.sqrt(R2()) * c.r;
        const bx = cx + c.x + Math.cos(a) * d, byy = by + c.y + Math.sin(a) * d * 0.85;
        // within-cluster sphere shading (lit upper-left)
        const loc = clamp(0.5 - Math.cos(a) * (d / c.r) * 0.35 - Math.sin(a) * (d / c.r) * 0.35, 0, 1);
        const lig = lerp(l0, l1, clamp(light * 0.7 + loc * 0.45 - 0.1, 0, 1));
        g.fillStyle = `hsl(${hue + (R2() - 0.5) * 8},${sat + (R2() - 0.5) * 10}%,${lig}%)`;
        const rr = 3.2 + R2() * 4.2;
        g.beginPath(); g.ellipse(bx, byy, rr, rr * 0.8, R2() * 3, 0, TAU); g.fill();
      }
    }
  });
}

// ---------------------------- ground (pavers, hedge, mat)
const PAVER = [[198, 190, 176], [190, 184, 174], [206, 198, 184], [184, 174, 160], [196, 188, 172], [180, 168, 152], [188, 180, 168]];
function drawGround(g) {
  setWorldTransform(g);
  const R2 = mulberry32(2024);
  // joint base
  g.fillStyle = '#9d9282';
  g.fillRect(viewL - 10, GROUND_TOP, viewR - viewL + 20, viewB - GROUND_TOP + 10);
  // pavers
  let y = GROUND_TOP + 6, row = 0;
  while (y < viewB + 5) {
    const s0 = sAt(y);
    const rh = Math.max(4, 15.5 * s0);
    const y1 = y + rh;
    const s1 = sAt(y1);
    const bw = 44;
    const off = row % 2 ? bw / 2 : 0;
    // world x range covering view at this depth
    const wl = VPX + (viewL - VPX) / s0 - bw, wr = VPX + (viewR - VPX) / s0 + bw;
    for (let wx = Math.floor((wl - off) / bw) * bw + off; wx < wr; wx += bw) {
      const gap = 1.1;
      const xa0 = VPX + (wx - VPX) * s0 + gap * s0, xb0 = VPX + (wx + bw - VPX) * s0 - gap * s0;
      const xa1 = VPX + (wx - VPX) * s1 + gap * s1, xb1 = VPX + (wx + bw - VPX) * s1 - gap * s1;
      let c = PAVER[(R2() * PAVER.length) | 0];
      c = tint(c, (R2() - 0.5) * 0.08);
      g.fillStyle = css(c);
      g.beginPath();
      g.moveTo(xa0, y + gap * 0.5 * s0); g.lineTo(xb0, y + gap * 0.5 * s0);
      g.lineTo(xb1, y1 - gap * 0.5 * s1); g.lineTo(xa1, y1 - gap * 0.5 * s1);
      g.closePath(); g.fill();
      // bevel highlight (top edge) and shade (bottom edge)
      g.fillStyle = css(tint(c, 0.16), 0.45);
      g.fillRect(xa0, y + gap * 0.5 * s0, xb0 - xa0, Math.max(0.6, 1.1 * s0));
      g.fillStyle = css(tint(c, -0.2), 0.45);
      g.fillRect(xa1, y1 - gap * 0.5 * s1 - 1.2 * s1, xb1 - xa1, 1.2 * s1);
    }
    y = y1; row++;
  }
  // grain texture
  for (let i = 0; i < 9000; i++) {
    const xx = viewL + R2() * (viewR - viewL), yy = GROUND_TOP + R2() * (viewB - GROUND_TOP);
    const s = sAt(yy);
    g.fillStyle = R2() < 0.5 ? 'rgba(60,50,40,0.10)' : 'rgba(255,255,245,0.12)';
    g.fillRect(xx, yy, 1.4 * s, 1.1 * s);
  }
  // lighting over ground: brighter mid, darker far edge & near bottom
  const lg = g.createLinearGradient(0, GROUND_TOP, 0, viewB);
  lg.addColorStop(0, 'rgba(70,80,70,0.22)');
  lg.addColorStop(0.12, 'rgba(70,80,70,0.0)');
  lg.addColorStop(0.7, 'rgba(255,240,210,0.04)');
  lg.addColorStop(1, 'rgba(40,30,20,0.18)');
  g.fillStyle = lg;
  g.fillRect(viewL - 10, GROUND_TOP, viewR - viewL + 20, viewB - GROUND_TOP + 10);
  // curb
  g.fillStyle = '#b8b2a6';
  g.fillRect(viewL - 10, GROUND_TOP - 2, viewR - viewL + 20, 7);
  g.fillStyle = 'rgba(255,255,250,0.35)';
  g.fillRect(viewL - 10, GROUND_TOP - 2, viewR - viewL + 20, 1.5);
  // hedge
  drawHedge(g, R2);
  // static shadows of bench & lamp (sun from front-left: shadows go back-right)
  g.fillStyle = 'rgba(40,35,30,0.16)';
  g.beginPath(); g.ellipse(pxAt(150, 530) + 26, 524, 105, 9, -0.05, 0, TAU); g.fill();
  g.beginPath(); g.ellipse(pxAt(1500, 548) + 14, 545, 12, 5, 0, 0, TAU); g.fill();
  // swing frame shadow (soft)
  // mat
  drawMat(g);
  // a few fallen leaves (before)
  const R3 = mulberry32(55);
  for (let i = 0; i < 70; i++) {
    let x, gy;
    if (i < 40) { x = viewL + R3() * (viewR - viewL); gy = GROUND_TOP + 8 + Math.pow(R3(), 2.2) * 120; }
    else if (i < 58) { x = 1260 + R3() * 340; gy = 610 + R3() * 120; }
    else { x = viewL + R3() * (viewR - viewL); gy = 740 + R3() * 140; }
    if (x > MAT.x0 - 10 && x < MAT.x1 + 10 && gy > MAT.g0 - 6 && gy < MAT.g1 + 6) continue;
    drawFlatLeaf(g, x, gy, 0, (R3() * LEAF.length) | 0, R3() * TAU, 0.85 + R3() * 0.4);
  }
}
function drawHedge(g, R2) {
  const top = 306, bot = GROUND_TOP;
  const hg = g.createLinearGradient(0, top - 8, 0, bot);
  hg.addColorStop(0, '#4f7a3a'); hg.addColorStop(0.6, '#355c2a'); hg.addColorStop(1, '#22401d');
  g.fillStyle = hg;
  g.beginPath();
  g.moveTo(viewL - 10, bot);
  for (let x = viewL - 10; x <= viewR + 10; x += 14) g.lineTo(x, top + Math.sin(x * 0.05) * 3 + R2() * 4);
  g.lineTo(viewR + 10, bot); g.closePath(); g.fill();
  for (let i = 0; i < (viewR - viewL) * 1.4; i++) {
    const x = viewL + R2() * (viewR - viewL), yy = top + 2 + R2() * (bot - top - 4);
    const l = lerp(40, 22, (yy - top) / (bot - top)) + (R2() - 0.5) * 12 + (x < 800 ? 3 : 0);
    g.fillStyle = `hsl(${95 + R2() * 25},${35 + R2() * 15}%,${l}%)`;
    g.beginPath(); g.ellipse(x, yy, 2.5 + R2() * 2.5, 1.8 + R2() * 1.5, R2() * 3, 0, TAU); g.fill();
  }
}
function matPt(wx, gy, h) { const s = sAt(gy); return [VPX + (wx - VPX) * s, gy - h * s]; }
function drawMat(g) {
  const { x0, x1, g0, g1, th } = MAT;
  const TL = matPt(x0, g0, th), TR = matPt(x1, g0, th), BR = matPt(x1, g1, th), BL = matPt(x0, g1, th);
  const FL = matPt(x0, g1, 0), FR = matPt(x1, g1, 0);
  // cast shadow (back-right) + contact occlusion
  g.fillStyle = 'rgba(35,30,25,0.22)';
  g.beginPath();
  g.moveTo(TL[0] + 10, TL[1] + 4); g.lineTo(TR[0] + 30, TR[1] - 8); g.lineTo(BR[0] + 30, BR[1] + 6);
  g.lineTo(FR[0] + 8, FR[1] + 2); g.lineTo(FL[0], FL[1]); g.closePath(); g.fill();
  const oc = g.createLinearGradient(0, FL[1] - 2, 0, FL[1] + 14);
  oc.addColorStop(0, 'rgba(20,18,15,0.45)'); oc.addColorStop(1, 'rgba(20,18,15,0)');
  g.fillStyle = oc;
  g.fillRect(FL[0] - 6, FL[1] - 2, FR[0] - FL[0] + 16, 16);
  // front face
  const ff = g.createLinearGradient(0, BL[1], 0, FL[1]);
  ff.addColorStop(0, '#2a5bab'); ff.addColorStop(0.35, '#22498f'); ff.addColorStop(1, '#173469');
  g.fillStyle = ff;
  g.beginPath(); g.moveTo(BL[0], BL[1]); g.lineTo(BR[0], BR[1]); g.lineTo(FR[0], FR[1]); g.lineTo(FL[0], FL[1]); g.closePath(); g.fill();
  // top surface
  const tg = g.createLinearGradient(TL[0], TL[1], BR[0], BR[1]);
  tg.addColorStop(0, '#4c86da'); tg.addColorStop(0.5, '#3a74cb'); tg.addColorStop(1, '#2f63b6');
  g.fillStyle = tg;
  g.beginPath(); g.moveTo(TL[0], TL[1]); g.lineTo(TR[0], TR[1]); g.lineTo(BR[0], BR[1]); g.lineTo(BL[0], BL[1]); g.closePath(); g.fill();
  // vinyl sheen
  g.save();
  g.beginPath(); g.moveTo(TL[0], TL[1]); g.lineTo(TR[0], TR[1]); g.lineTo(BR[0], BR[1]); g.lineTo(BL[0], BL[1]); g.closePath();
  g.clip();
  const sh = g.createRadialGradient(560, 610, 20, 560, 640, 520);
  sh.addColorStop(0, 'rgba(255,255,255,0.20)'); sh.addColorStop(0.5, 'rgba(255,255,255,0.06)'); sh.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = sh; g.fillRect(TL[0] - 50, TL[1] - 10, BR[0] - TL[0] + 100, BR[1] - TL[1] + 20);
  // pebble texture
  const R2 = mulberry32(31);
  for (let i = 0; i < 2600; i++) {
    const wx = lerp(x0, x1, R2()), gy = lerp(g0, g1, R2());
    const p = matPt(wx, gy, th);
    g.fillStyle = R2() < 0.5 ? 'rgba(10,25,60,0.10)' : 'rgba(255,255,255,0.07)';
    g.fillRect(p[0], p[1], 1.6, 1.2);
  }
  // panel seams
  for (let k = 1; k < 4; k++) {
    const wx = lerp(x0, x1, k / 4);
    const a = matPt(wx, g0, th), b = matPt(wx, g1, th);
    g.strokeStyle = 'rgba(15,35,80,0.45)'; g.lineWidth = 2.2;
    g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke();
    g.strokeStyle = 'rgba(255,255,255,0.16)'; g.lineWidth = 1.2;
    g.beginPath(); g.moveTo(a[0] + 2.5, a[1]); g.lineTo(b[0] + 2.8, b[1]); g.stroke();
  }
  g.restore();
  // seams on front face + handles
  for (let k = 0; k < 4; k++) {
    if (k > 0) {
      const wx = lerp(x0, x1, k / 4);
      const a = matPt(wx, g1, th), b = matPt(wx, g1, 0);
      g.strokeStyle = 'rgba(8,20,50,0.5)'; g.lineWidth = 1.8;
      g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke();
    }
    const cxw = lerp(x0, x1, (k + 0.5) / 4);
    const hA = matPt(cxw - 28, g1, th * 0.62), hB = matPt(cxw + 28, g1, th * 0.62);
    g.strokeStyle = '#122a55'; g.lineWidth = 4; g.lineCap = 'round';
    g.beginPath(); g.moveTo(hA[0], hA[1]); g.quadraticCurveTo((hA[0] + hB[0]) / 2, hA[1] + 9, hB[0], hB[1]); g.stroke();
    g.strokeStyle = 'rgba(120,150,210,0.35)'; g.lineWidth = 1.2;
    g.beginPath(); g.moveTo(hA[0], hA[1] - 1.5); g.quadraticCurveTo((hA[0] + hB[0]) / 2, hA[1] + 7.5, hB[0], hB[1] - 1.5); g.stroke();
  }
  // piping / rounded edges
  g.lineCap = 'round';
  g.strokeStyle = 'rgba(190,215,250,0.55)'; g.lineWidth = 2;
  g.beginPath(); g.moveTo(BL[0], BL[1] + 0.5); g.lineTo(BR[0], BR[1] + 0.5); g.stroke();
  g.strokeStyle = 'rgba(170,200,245,0.35)'; g.lineWidth = 1.5;
  g.beginPath(); g.moveTo(TL[0], TL[1]); g.lineTo(TR[0], TR[1]); g.stroke();
  g.beginPath(); g.moveTo(TL[0], TL[1]); g.lineTo(BL[0], BL[1]); g.stroke();
  g.strokeStyle = 'rgba(10,25,60,0.45)'; g.lineWidth = 1.5;
  g.beginPath(); g.moveTo(TR[0], TR[1]); g.lineTo(BR[0], BR[1]); g.lineTo(FR[0], FR[1]); g.stroke();
}

// ---------------------------- mid (bench, lamp, swing frame)
function drawMid(g) {
  setWorldTransform(g);
  drawSwingFrame(g);
  drawBench(g, 150, 530);
  drawLamp(g, 1500, 548);
}
const SWING = { x0: 360, x1: 540, gy: 452, hgt: 165 };
function drawSwingFrame(g) {
  const s = sAt(SWING.gy);
  const ax = pxAt(SWING.x0, SWING.gy), bx = pxAt(SWING.x1, SWING.gy);
  const topY = SWING.gy - SWING.hgt * s;
  g.lineCap = 'round';
  // shadows
  g.fillStyle = 'rgba(40,35,30,0.14)';
  g.beginPath(); g.ellipse((ax + bx) / 2 + 30, SWING.gy - 4, (bx - ax) / 2 + 30, 6, 0, 0, TAU); g.fill();
  for (const x of [ax, bx]) {
    for (const d of [-1, 1]) {
      g.strokeStyle = '#b8402f'; g.lineWidth = 6 * s;
      g.beginPath(); g.moveTo(x + d * 26 * s, SWING.gy + d * 5); g.lineTo(x, topY); g.stroke();
      g.strokeStyle = 'rgba(255,220,200,0.45)'; g.lineWidth = 1.6 * s;
      g.beginPath(); g.moveTo(x + d * 26 * s - 1.5, SWING.gy + d * 5); g.lineTo(x - 1.5, topY); g.stroke();
    }
  }
  g.strokeStyle = '#c94a36'; g.lineWidth = 7 * s;
  g.beginPath(); g.moveTo(ax - 6, topY); g.lineTo(bx + 6, topY); g.stroke();
  g.strokeStyle = 'rgba(255,225,205,0.55)'; g.lineWidth = 2 * s;
  g.beginPath(); g.moveTo(ax - 6, topY - 2 * s); g.lineTo(bx + 6, topY - 2 * s); g.stroke();
}
function drawBench(g, wx, gy) {
  const s = sAt(gy);
  const cx = pxAt(wx, gy);
  const w = 210 * s;
  const seatY = gy - 44 * s;
  // legs
  g.fillStyle = '#34363a';
  for (const d of [-1, 1]) {
    g.fillRect(cx + d * w * 0.42 - 4 * s, seatY, 7 * s, 44 * s);
    g.fillRect(cx + d * w * 0.42 - 4 * s, seatY - 50 * s, 6 * s, 52 * s);
  }
  // backrest slats
  for (let i = 0; i < 3; i++) {
    const yy = seatY - 48 * s + i * 14 * s;
    const gr = g.createLinearGradient(0, yy, 0, yy + 10 * s);
    gr.addColorStop(0, '#b4835a'); gr.addColorStop(1, '#7e5636');
    g.fillStyle = gr;
    g.fillRect(cx - w / 2, yy, w, 10 * s);
  }
  // seat slats (seen slightly from above)
  for (let i = 0; i < 3; i++) {
    const yy = seatY - 6 * s + i * 4.5 * s;
    g.fillStyle = i === 2 ? '#7a5234' : i === 1 ? '#a67650' : '#bd8f64';
    g.fillRect(cx - w / 2 - 4 * s, yy, w + 8 * s, 4.2 * s);
  }
  g.fillStyle = 'rgba(255,240,220,0.25)';
  g.fillRect(cx - w / 2 - 4 * s, seatY - 6 * s, w + 8 * s, 1.2 * s);
}
function drawLamp(g, wx, gy) {
  const s = sAt(gy);
  const x = pxAt(wx, gy);
  const top = gy - 330 * s;
  const gr = g.createLinearGradient(x - 5 * s, 0, x + 5 * s, 0);
  gr.addColorStop(0, '#4c6a5a'); gr.addColorStop(0.5, '#2e4a3c'); gr.addColorStop(1, '#1d3228');
  g.fillStyle = gr;
  g.fillRect(x - 4.5 * s, top, 9 * s, 330 * s);
  g.fillRect(x - 9 * s, gy - 16 * s, 18 * s, 16 * s);
  // lantern
  g.fillStyle = '#2a4236';
  g.beginPath(); g.moveTo(x - 20 * s, top); g.lineTo(x + 20 * s, top); g.lineTo(x + 8 * s, top - 14 * s); g.lineTo(x - 8 * s, top - 14 * s); g.closePath(); g.fill();
  const lg = g.createLinearGradient(x - 14 * s, 0, x + 14 * s, 0);
  lg.addColorStop(0, 'rgba(240,245,240,0.95)'); lg.addColorStop(1, 'rgba(190,200,200,0.9)');
  g.fillStyle = lg;
  g.beginPath(); g.moveTo(x - 15 * s, top + 2); g.lineTo(x + 15 * s, top + 2); g.lineTo(x + 10 * s, top + 30 * s); g.lineTo(x - 10 * s, top + 30 * s); g.closePath(); g.fill();
  g.fillStyle = '#2a4236';
  g.fillRect(x - 11 * s, top + 30 * s, 22 * s, 4 * s);
  g.beginPath(); g.moveTo(x - 6 * s, top - 14 * s); g.lineTo(x + 6 * s, top - 14 * s); g.lineTo(x, top - 26 * s); g.closePath(); g.fill();
}
function drawVignette(g) {
  g.setTransform(1, 0, 0, 1, 0, 0);
  const r = Math.hypot(W, H) / 2;
  const vg = g.createRadialGradient(W / 2, H * 0.55, r * 0.45, W / 2, H * 0.55, r * 1.05);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(30,22,12,0.28)');
  g.fillStyle = vg; g.fillRect(0, 0, W, H);
}

// ---------------------------- leaves on ground (bake)
function drawFlatLeaf(g, x, gy, h, si, rot, sc) {
  const s = sAt(gy);
  const sx = VPX + (x - VPX) * s, sy = gy - h * s;
  const size = 26 * s * sc;
  const c = Math.cos(rot), sn = Math.sin(rot);
  const flat = 0.55;
  // shadow
  g.save();
  g.setTransform(VS * c * size / 64, VS * sn * size / 64 * flat, -VS * sn * size / 64, VS * c * size / 64 * flat,
    OX + (sx + 1.2 * s) * VS, OY + (sy + 1.0 * s) * VS);
  g.globalAlpha = 0.18;
  g.drawImage(LEAF_SHADOW, -32, -32);
  g.globalAlpha = 1;
  g.setTransform(VS * c * size / 64, VS * sn * size / 64 * flat, -VS * sn * size / 64, VS * c * size / 64 * flat,
    OX + sx * VS, OY + sy * VS);
  g.drawImage(LEAF[si], -32, -32);
  g.restore();
}
function bakeLeaf(s) {
  if (!groundCtx) return;
  drawFlatLeaf(groundCtx, s.x, s.gy, s.h, s.si, s.rot, s.sc);
}

// ---------------------------- piles
function pileSurface(p, x) {
  const u = (x - p.cx) / (p.w / 2);
  if (Math.abs(u) >= 1) return 0;
  return p.h * Math.pow(1 - u * u, 0.8);
}
function makePile(p, seed) {
  const pad = 40;
  const sw = p.w + pad * 2, shh = p.h + pad * 2 + 20;
  const R2 = mulberry32(seed);
  const leaves = [];
  const n = Math.round(p.w * p.h / 26);
  for (let i = 0; i < n; i++) {
    const u = (R2() * 2 - 1) * 1.02;
    const maxH = p.h * Math.pow(Math.max(0, 1 - u * u), 0.8);
    const v = Math.pow(R2(), 0.45);
    const hh = maxH * v;
    const dz = (R2() * 2 - 1) * 26 * Math.sqrt(Math.max(0, 1 - u * u));
    leaves.push({ x: sw / 2 + u * p.w / 2, y: p.h + pad - hh + dz * 0.45 + 4, rot: R2() * TAU, si: (R2() * LEAF.length) | 0, sc: 0.8 + R2() * 0.5, fl: 0.55 + R2() * 0.45, hh, u });
  }
  leaves.sort((a, b) => a.y - b.y);
  const baseY = p.h + pad + 4;
  const draw = (g, front) => {
    if (!front) {
      // shadow under pile (back-right)
      const sg = g.createRadialGradient(sw / 2 + 22, baseY, 4, sw / 2 + 22, baseY, p.w * 0.62);
      sg.addColorStop(0, 'rgba(40,30,15,0.38)'); sg.addColorStop(1, 'rgba(40,30,15,0)');
      g.fillStyle = sg;
      g.beginPath(); g.ellipse(sw / 2 + 22, baseY, p.w * 0.62, 20, 0, 0, TAU); g.fill();
    }
    for (const lf of leaves) {
      if (front && !(lf.y > baseY - p.h * 0.55 && Math.abs(lf.u) < 0.8)) continue;
      const size = 24 * lf.sc;
      g.save();
      g.translate(lf.x, lf.y); g.rotate(lf.rot); g.scale(1, lf.fl);
      g.drawImage(LEAF[lf.si], -size / 2, -size / 2, size, size);
      g.restore();
    }
    g.globalCompositeOperation = 'source-atop';
    const dg = g.createLinearGradient(0, pad, 0, baseY);
    dg.addColorStop(0, 'rgba(255,250,220,0.10)');
    dg.addColorStop(0.55, 'rgba(120,70,0,0.0)');
    dg.addColorStop(1, 'rgba(110,60,0,0.38)');
    g.fillStyle = dg; g.fillRect(0, 0, sw, shh);
    const lg = g.createLinearGradient(sw / 2 - p.w / 2, 0, sw / 2 + p.w / 2, 0);
    lg.addColorStop(0, 'rgba(255,245,200,0.12)'); lg.addColorStop(1, 'rgba(90,50,0,0.22)');
    g.fillStyle = lg; g.fillRect(0, 0, sw, shh);
    g.globalCompositeOperation = 'source-over';
  };
  p.back = makeSprite(sw, shh, (g) => draw(g, false));
  p.front = makeSprite(sw, shh, (g) => draw(g, true));
  p.ox = sw / 2; p.oy = baseY; p.sw = sw; p.sh = shh;
}
function drawPilePart(g, p, front) {
  if (p.alpha <= 0.01) return;
  const s = sAt(p.gy);
  const x = pxAt(p.cx, p.gy), y = p.gy;
  g.globalAlpha = p.alpha;
  const grow = p.grow == null ? 1 : p.grow;
  g.drawImage(front ? p.front : p.back, x - p.ox * s, y - p.oy * s * grow, p.sw * s, p.sh * s * grow);
  g.globalAlpha = 1;
}

// ====================================================================
// audio (Web Audio, synthesized)
// ====================================================================
let AC = null, master = null, NB = null, ambOn = false;
function audioInit() {
  try {
    if (AC) { if (AC.state === 'suspended') AC.resume(); return; }
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    AC = new Ctx();
    master = AC.createGain(); master.gain.value = 0.75;
    const comp = AC.createDynamicsCompressor();
    comp.threshold.value = -16; comp.ratio.value = 4; comp.attack.value = 0.004; comp.release.value = 0.2;
    master.connect(comp); comp.connect(AC.destination);
    NB = AC.createBuffer(1, AC.sampleRate * 2, AC.sampleRate);
    const d = NB.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    startAmbient();
  } catch (e) { AC = null; }
}
const now = () => AC.currentTime;
function tone(type, f0, f1, dur, vol, when = 0, att = 0.004, out = master) {
  if (!AC) return;
  const t = now() + when;
  const o = AC.createOscillator(), gn = AC.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  gn.gain.setValueAtTime(0.0001, t);
  gn.gain.exponentialRampToValueAtTime(vol, t + att);
  gn.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(gn); gn.connect(out);
  o.start(t); o.stop(t + dur + 0.05);
}
function noise(dur, vol, ftype, f0, f1, q = 1, when = 0, att = 0.005) {
  if (!AC) return;
  const t = now() + when;
  const src = AC.createBufferSource(); src.buffer = NB;
  src.playbackRate.value = 0.8 + Math.random() * 0.4;
  const f = AC.createBiquadFilter(); f.type = ftype; f.Q.value = q;
  f.frequency.setValueAtTime(f0, t);
  if (f1 !== f0) f.frequency.exponentialRampToValueAtTime(f1, t + dur);
  const gn = AC.createGain();
  gn.gain.setValueAtTime(0.0001, t);
  gn.gain.exponentialRampToValueAtTime(vol, t + att);
  gn.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f); f.connect(gn); gn.connect(master);
  src.start(t, Math.random() * 1.0); src.stop(t + dur + 0.05);
}
const PENTA = [523.3, 587.3, 659.3, 784.0, 880.0, 1046.5, 1174.7, 1318.5, 1568.0, 1760.0];
function sChime(i, vol = 0.09, when = 0) {
  const f = PENTA[clamp(i, 0, PENTA.length - 1)];
  tone('sine', f, f, 0.9, vol, when, 0.003);
  tone('sine', f * 4, f * 4, 0.25, vol * 0.25, when, 0.002);
  tone('triangle', f * 2, f * 2, 0.35, vol * 0.18, when, 0.002);
}
function sBump(str = 1) {
  tone('sine', 150, 45, 0.28, 0.55 * str, 0, 0.003);
  noise(0.1, 0.22 * str, 'lowpass', 600, 200, 0.7);
  tone('triangle', 240, 420, 0.09, 0.07 * str, 0.01);
  tone('triangle', 420, 300, 0.12, 0.06 * str, 0.1);
}
function sHop() { tone('sine', 380, 720, 0.1, 0.05); }
function sLand(v = 1) { noise(0.07, 0.06 * v, 'lowpass', 400, 200, 0.7); tone('sine', 95, 60, 0.08, 0.08 * v); }
function sSqueak() { noise(0.09, 0.025, 'bandpass', 2400, 1900, 6); }
function sRustle(v = 1, dur = 0.35) { noise(dur, 0.07 * v, 'highpass', 2200, 3200, 0.6); noise(dur * 0.8, 0.04 * v, 'bandpass', 5200, 4200, 1.2); }
function sTom(when = 0) { tone('sine', 200, 120, 0.18, 0.22, when, 0.003); noise(0.05, 0.05, 'lowpass', 900, 400, 1, when); }
function sWhoosh() { noise(0.55, 0.16, 'bandpass', 350, 1800, 1.2, 0, 0.12); }
function sBurst() {
  tone('sine', 85, 38, 0.6, 0.6, 0, 0.004);
  noise(0.25, 0.25, 'lowpass', 900, 200, 0.7);
  noise(1.8, 0.2, 'highpass', 1800, 3800, 0.5, 0.02, 0.02);
  noise(1.4, 0.12, 'bandpass', 4500, 3000, 1.0, 0.05, 0.03);
}
function sGust() {
  noise(3.6, 0.22, 'lowpass', 300, 1100, 0.8, 0, 0.6);
  noise(3.2, 0.1, 'highpass', 2500, 4500, 0.5, 0.3, 0.8);
}
function sSparkle() {
  const seq = [6, 7, 8, 9, 7, 8, 9];
  seq.forEach((n, i) => sChime(n, 0.05, 0.25 + i * 0.13));
}
function sFlap() { for (let i = 0; i < 6; i++) noise(0.05, 0.05, 'bandpass', 900, 700, 1.5, i * 0.07); }
function sCoo() {
  if (!AC) return;
  const t = now();
  [[0, 0.32, 560], [0.38, 0.22, 500]].forEach(([d, len, f]) => {
    const o = AC.createOscillator(), gn = AC.createGain(), lfo = AC.createOscillator(), lg = AC.createGain();
    const lp = AC.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900;
    o.type = 'sine'; o.frequency.value = f;
    lfo.frequency.value = 22; lg.gain.value = 18; lfo.connect(lg); lg.connect(o.frequency);
    gn.gain.setValueAtTime(0.0001, t + d); gn.gain.exponentialRampToValueAtTime(0.035, t + d + 0.05);
    gn.gain.exponentialRampToValueAtTime(0.0001, t + d + len);
    o.connect(lp); lp.connect(gn); gn.connect(master);
    o.start(t + d); lfo.start(t + d); o.stop(t + d + len + 0.05); lfo.stop(t + d + len + 0.05);
  });
}
function sBird() {
  const n = 2 + ((Math.random() * 3) | 0);
  const base = 2900 + Math.random() * 1200;
  for (let i = 0; i < n; i++) tone('sine', base, base * (1.15 + Math.random() * 0.2), 0.07, 0.018, i * 0.11, 0.006);
}
function startAmbient() {
  if (!AC || ambOn) return;
  ambOn = true;
  const src = AC.createBufferSource(); src.buffer = NB; src.loop = true;
  const f = AC.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 380;
  const gn = AC.createGain(); gn.gain.value = 0.022;
  const lfo = AC.createOscillator(), lg = AC.createGain();
  lfo.frequency.value = 0.08; lg.gain.value = 0.012; lfo.connect(lg); lg.connect(gn.gain);
  src.connect(f); f.connect(gn); gn.connect(master);
  src.start(); lfo.start();
}

// ====================================================================
// leaves (dynamic)
// ====================================================================
const LEAVES = [];
const LEAF_MAX = 1900;
function spawnLeaf(o) {
  if (LEAVES.length >= LEAF_MAX) return null;
  const lf = {
    x: o.x, gy: o.gy, h: o.h, vx: o.vx || 0, vh: o.vh || 0, vz: o.vz || 0,
    rot: o.rot != null ? o.rot : rnd(0, TAU), vr: o.vr != null ? o.vr : rnd(-4, 4),
    fl: rnd(0, TAU), vf: rnd(3, 8), sw: rnd(0, TAU), sws: rnd(1.5, 3.2), swa: rnd(20, 55),
    term: rnd(70, 130), si: (Math.random() * LEAF.length) | 0, sc: rnd(0.8, 1.25),
    kind: 'leaf', settle: o.settle !== false, life: 0, storm: !!o.storm,
  };
  LEAVES.push(lf);
  return lf;
}
function floorAt(x, gy) {
  if (x > MAT.x0 && x < MAT.x1 && gy > MAT.g0 && gy < MAT.g1) return MAT.th;
  return 0;
}
function updateLeaves(dt, wind) {
  for (let i = LEAVES.length - 1; i >= 0; i--) {
    const lf = LEAVES[i];
    lf.life += dt;
    const k = Math.min(1, 2.2 * dt);
    lf.vx += (wind + G.localWind(lf) - lf.vx) * k;
    if (lf.vh > -lf.term) {
      lf.vh -= 900 * dt;
      if (lf.vh < -lf.term) lf.vh = -lf.term;
    } else lf.vh += (-lf.term - lf.vh) * Math.min(1, 3 * dt);
    lf.vh += G.liftAt(lf) * dt;
    lf.sw += lf.sws * dt;
    const flutter = Math.cos(lf.sw) * lf.swa;
    lf.x += (lf.vx + flutter) * dt;
    lf.h += lf.vh * dt + Math.sin(lf.sw * 2) * 8 * dt;
    lf.gy += lf.vz * dt;
    lf.vz *= Math.exp(-0.25 * dt);
    if (lf.gy < GROUND_TOP + 6) { lf.gy = GROUND_TOP + 6; lf.vz = Math.abs(lf.vz) * 0.5; }
    if (lf.gy > viewB + 60) lf.gy = viewB + 60;
    lf.rot += (lf.vr + flutter * 0.03) * dt;
    lf.fl += lf.vf * dt;
    const fh = floorAt(lf.x, lf.gy);
    if (lf.h <= fh && lf.vh <= 0) {
      LEAVES.splice(i, 1);
      if (lf.settle && lf.x > viewL - 40 && lf.x < viewR + 40 && lf.gy < viewB + 30) {
        // during the gust many more leaves come down than we simulate: add companions
        const extra = lf.storm ? 3 : 0;
        for (let e = 0; e <= extra; e++) {
          const x = lf.x + (e ? rnd(-34, 34) : 0), gy = clamp(lf.gy + (e ? rnd(-14, 14) : 0), GROUND_TOP + 4, viewB + 20);
          const s = { x, gy, h: floorAt(x, gy), si: e ? (Math.random() * AT_N) | 0 : lf.si % AT_N, rot: e ? rnd(0, TAU) : lf.rot, sc: lf.sc * rnd(0.85, 1.0) };
          if (SETTLED.length < SETTLED_MAX) SETTLED.push(s);
          BAKE_Q.push(s);
        }
      }
      continue;
    }
    if (lf.x < viewL - 300 || lf.x > viewR + 300) LEAVES.splice(i, 1);
  }
}
// pre-rotated / pre-flipped leaf atlas: each airborne leaf is one scaled blit
const AT_ROT = 16, AT_FLIP = 5, AT_N = 12, AT_FILL = 0.82;
const AT_FLIPS = [1, 0.62, 0.24, -0.42, -0.85];
let ATLAS = null, AT_SZ = 32, AT_COLS = 1;
function buildLeafAtlas() {
  AT_SZ = Math.max(16, Math.ceil(34 * VS));
  const frames = AT_N * AT_ROT * AT_FLIP;
  AT_COLS = Math.ceil(Math.sqrt(frames));
  ATLAS = makeCanvas(AT_COLS * AT_SZ, Math.ceil(frames / AT_COLS) * AT_SZ);
  const g = ATLAS.getContext('2d');
  const k = (AT_SZ * AT_FILL) / 64;
  let i = 0;
  for (let n = 0; n < AT_N; n++) for (let r = 0; r < AT_ROT; r++) for (let f = 0; f < AT_FLIP; f++) {
    const cx = (i % AT_COLS) * AT_SZ + AT_SZ / 2, cy = ((i / AT_COLS) | 0) * AT_SZ + AT_SZ / 2;
    const a = r / AT_ROT * TAU, c = Math.cos(a), sn = Math.sin(a), fy = AT_FLIPS[f];
    g.setTransform(c * k, sn * k, -sn * k * fy, c * k * fy, cx, cy);
    g.drawImage(LEAF[n], -32, -32);
    i++;
  }
}
function drawLeaf(g, lf) {
  const s = sAt(lf.gy);
  const sx = VPX + (lf.x - VPX) * s, sy = lf.gy - lf.h * s;
  const dw = 26 * s * lf.sc * VS / AT_FILL;
  let ri = Math.round(lf.rot / TAU * AT_ROT) % AT_ROT; if (ri < 0) ri += AT_ROT;
  const fy = Math.cos(lf.fl);
  const fi = fy > 0.82 ? 0 : fy > 0.43 ? 1 : fy > -0.1 ? 2 : fy > -0.62 ? 3 : 4;
  const idx = ((lf.si % AT_N) * AT_ROT + ri) * AT_FLIP + fi;
  g.drawImage(ATLAS, (idx % AT_COLS) * AT_SZ, ((idx / AT_COLS) | 0) * AT_SZ, AT_SZ, AT_SZ,
    OX + (sx + G.shx) * VS - dw / 2, OY + (sy + G.shy) * VS - dw / 2, dw, dw);
}

// ====================================================================
// particles (soft puffs, ripples)
// ====================================================================
const PUFFS = [];
function puff(x, gy, h, n, size, col) {
  for (let i = 0; i < n; i++) {
    PUFFS.push({ kind: 'puff', x: x + rnd(-10, 10), gy: gy + rnd(-6, 6), h: h + rnd(0, 30), vx: rnd(-60, 60), vh: rnd(10, 70), r: size * rnd(0.6, 1.1), life: 0, max: rnd(0.45, 0.8), col: col || '255,255,255' });
  }
}
function ripple(x, gy, h, r) { PUFFS.push({ kind: 'ripple', x, gy, h, r, life: 0, max: 0.45 }); }
function updatePuffs(dt) {
  for (let i = PUFFS.length - 1; i >= 0; i--) {
    const p = PUFFS[i];
    p.life += dt;
    if (p.life > p.max) { PUFFS.splice(i, 1); continue; }
    if (p.kind === 'puff') { p.x += p.vx * dt; p.h += p.vh * dt; p.vx *= 0.95; }
  }
}
function drawPuff(g, p) {
  const s = sAt(p.gy);
  const x = pxAt(p.x, p.gy), y = p.gy - p.h * s;
  const u = p.life / p.max;
  if (p.kind === 'puff') {
    const r = p.r * s * (0.5 + u * 1.2);
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, `rgba(${p.col},${0.28 * (1 - u)})`);
    gr.addColorStop(1, `rgba(${p.col},0)`);
    g.fillStyle = gr;
    g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
  } else if (p.kind === 'ring') {
    const e = 1 - (1 - u) * (1 - u);
    g.strokeStyle = `rgba(255,255,255,${0.75 * (1 - u)})`;
    g.lineWidth = (5 - 4 * u) * s;
    g.beginPath(); g.ellipse(x, y, p.r * s * (0.25 + 0.75 * e), p.r * s * (0.32 + 0.9 * e), 0, 0, TAU); g.stroke();
  } else {
    g.strokeStyle = `rgba(10,30,70,${0.22 * (1 - u)})`;
    g.lineWidth = 3 * s * (1 - u) + 0.5;
    g.beginPath(); g.ellipse(x, y, p.r * s * (0.4 + u), p.r * s * 0.22 * (0.4 + u), 0, 0, TAU); g.stroke();
  }
}

// ====================================================================
// kids
// ====================================================================
const POSE_KEYS = ['f', 'crouch', 'hip', 'lean', 'aL', 'aR', 'bL', 'bR', 'spread', 'fx0', 'fx1', 'fl0', 'fl1', 'sit', 'tilt', 'mouth', 'brow', 'look'];
function makePose() {
  const p = {};
  for (const k of POSE_KEYS) p[k] = 0;
  p.aL = p.aR = 0.16; p.bL = p.bR = 0.25; p.spread = 0.15;
  return p;
}
const KID_DEFS = [
  { name: 'pink', jacket: '#ef7fa8', pants: '#3b4677', shoe: '#de3f48', hair: '#2a1c15', skin: '#f7d2bb', style: 'pig', tie: '#ffd84d', gy: 672 },
  { name: 'blue', jacket: '#4b95dc', pants: '#c7b48e', shoe: '#2b3b63', hair: '#1d1612', skin: '#f0c6a4', style: 'short', gy: 652 },
  { name: 'green', jacket: '#5fbd98', pants: '#8b909b', shoe: '#f19abb', hair: '#5a3a22', skin: '#f6cfb3', style: 'bob', gy: 686 },
  { name: 'orange', jacket: '#f39437', pants: '#2f3a52', shoe: '#3b86d4', hair: '#3b2719', skin: '#eebf9d', style: 'short2', gy: 662 },
];
const KIDS = [];

class Kid {
  constructor(i, def, x) {
    this.i = i; this.def = def;
    this.pal = { jacket: hex(def.jacket), pants: hex(def.pants), shoe: hex(def.shoe), hair: hex(def.hair), skin: hex(def.skin), tie: def.tie ? hex(def.tie) : null };
    this.x = x; this.gy = def.gy; this.y = 0; this.vx = 0; this.vy = 0;
    this.floor = MAT.th;
    this.pose = makePose(); this.tgt = makePose();
    this.squash = 1; this.squashV = 0;
    this.state = 'idle'; this.st = 0;
    this.laugh = 0; this.blink = 0; this.blinkT = rnd(1, 4);
    this.ph = rnd(0, TAU);
    this.stepPh = 0;
    this.fid = null; this.fidT = rnd(2, 5); this.fidS = 0;
    this.eyes = 'open';
    this.arrived = false;
    this.hatLeaves = [];
    this.lookAt = 0;
    this.hair = 0; // pigtail swing
  }
  phys() { return this.state === 'idle' || this.state === 'pushed' || this.state === 'recover' || this.state === 'after' || this.state === 'cheer'; }
  free() { return (this.state === 'idle' || this.state === 'recover' || this.state === 'cheer') && this.y <= 0.01 && Math.abs(this.vx) < 30; }
  atRest() { return this.phys() && this.state !== 'pushed' && this.y <= 0.01 && Math.abs(this.vx) < 4; }
  setState(s) { this.state = s; this.st = 0; }

  startBump(target, dir) {
    this.target = target; this.dir = dir;
    this.setState('windup');
    this.vx = 0;
    target.lookAt = -dir; // look back at who's coming
  }
  push(vx, vy, laugh = 1.4) {
    this.vx = vx; if (this.y <= 0.01) this.vy = vy;
    this.setState('pushed');
    this.laugh = Math.max(this.laugh, laugh);
    this.pushDir = Math.sign(vx) || 1;
    this.squashV -= 2.2;
  }
  contact() {
    const t = this.target, dir = this.dir;
    const strength = this.hopCount > 0 ? 1.05 : 0.95;
    t.push(dir * V_PUSH * strength * rnd(0.95, 1.05), V_HOP);
    this.setState('after');
    this.y = 0; this.vx = 0; this.vy = 0;
    this.squashV -= 3.5;
    this.laugh = 1.2;
    // contact fx
    const cx = (this.x + t.x) / 2;
    puff(cx, (this.gy + t.gy) / 2, this.floor + 60, 5, 26);
    PUFFS.push({ kind: 'ring', x: this.x + dir * 50, gy: (this.gy + t.gy) / 2 + 1, h: this.floor + 74, r: 70, life: 0, max: 0.28 });
    G.shake = Math.max(G.shake, 5);
    sBump(strength);
    const prog = G.progress();
    sChime(Math.round(prog * 7) + 1, 0.08, 0.04);
    if (G.bigDone) G.kickLeaves(cx, (this.gy + t.gy) / 2, 6);
    G.lastBumpT = G.t;
    G.busy = false;
  }
  update(dt) {
    this.st += dt;
    const T = this.tgt, t = G.t;
    // ---- default (idle) targets
    T.f = 0.06 * Math.sin(t * 0.7 + this.ph) + this.lookAt * 0.22;
    T.crouch = 0.03 + 0.025 * Math.sin(t * 2.2 + this.ph);
    T.hip = 0; T.lean = 0.02 * Math.sin(t * 0.9 + this.ph);
    T.aL = 0.17 + 0.04 * Math.sin(t * 1.3 + this.ph); T.aR = 0.17 + 0.04 * Math.sin(t * 1.3 + this.ph + 1);
    T.bL = T.bR = 0.28; T.spread = 0.15;
    T.fx0 = T.fx1 = T.fl0 = T.fl1 = 0; T.sit = 0;
    T.tilt = 0.04 * Math.sin(t * 0.6 + this.ph) + this.lookAt * 0.06;
    T.brow = 0; T.look = this.lookAt;
    T.mouth = 0;
    this.laugh = Math.max(0, this.laugh - dt);
    if (this.laugh > 0) T.mouth = 0.45 + 0.25 * Math.sin(t * 21 + this.ph);
    this.eyes = this.laugh > 0.25 ? 'happy' : 'open';
    let rate = 12;
    const s = this.state;
    if (s === 'idle' || s === 'cheer') {
      this.idleFidget(dt, T);
      if (s === 'cheer') {
        T.aR = 2.45 + 0.35 * Math.sin(t * 9 + this.ph); T.bR = 0.35;
        T.aL = 0.5; T.f = -0.22 * G.dir; T.look = -G.dir; T.mouth = Math.max(T.mouth, 0.35);
        this.eyes = 'happy';
      }
    } else if (s === 'windup') {
      const d = this.dir;
      T.f = -0.72 * d; T.crouch = 0.5; T.hip = 1; T.lean = -d * 0.28;
      T.aL = d > 0 ? 0.75 : -0.45; T.aR = d > 0 ? -0.45 : 0.75; T.bL = T.bR = 0.6;
      T.look = d; T.tilt = d * 0.12; T.spread = 0.35; T.mouth = 0.2; this.eyes = 'open';
      T.hip = 1 + 0.28 * Math.sin(this.st * 34);
      rate = 20;
      if (this.st > 0.3) this.beginHops();
    } else if (s === 'hop') {
      const d = this.dir;
      T.f = -0.72 * d; T.crouch = 0.2; T.hip = 1; T.lean = -d * 0.22;
      T.aL = d > 0 ? 1.2 : -0.1; T.aR = d > 0 ? -0.1 : 1.2; T.bL = T.bR = 0.7;
      T.fl0 = 9; T.fl1 = 11; T.look = d; T.tilt = d * 0.12; T.mouth = 0.3; this.eyes = 'open';
      rate = 18;
      this.updateHop(dt);
    } else if (s === 'thrust') {
      const d = this.dir;
      T.f = -0.72 * d; T.crouch = 0.55; T.hip = 1.25; T.lean = -d * 0.32;
      T.aL = d > 0 ? 0.9 : -0.3; T.aR = d > 0 ? -0.3 : 0.9; T.look = d;
      rate = 22;
      const goal = this.target.x - d * CONTACT;
      this.x = lerp(this.x, goal, Math.min(1, dt * 18));
      if (this.st > 0.09 || d * (this.target.x - this.x) <= CONTACT + 1) this.contact();
    } else if (s === 'after') {
      const d = this.dir;
      T.f = lerp(-0.72 * d, 0, smooth(clamp(this.st / 0.45, 0, 1)));
      T.hip = lerp(1.1, 0, clamp(this.st / 0.35, 0, 1)); T.crouch = 0.25;
      T.lean = -d * 0.15 * (1 - this.st / 0.45);
      T.aL = 0.6; T.aR = 0.6; T.look = d * 0.6; T.mouth = 0.6;
      this.eyes = 'happy';
      if (this.st > 0.45) this.setState(G.isArrived(this) ? 'cheer' : 'idle');
    } else if (s === 'pushed') {
      const d = this.pushDir;
      const e = clamp(this.st / 0.3, 0, 1);
      T.f = 0.35 * d;
      T.lean = lerp(-d * 0.34, d * 0.1, e);
      T.aL = 1.35 + 0.65 * Math.sin(this.st * 17); T.aR = 1.35 + 0.65 * Math.sin(this.st * 17 + 2);
      T.bL = T.bR = 0.55;
      T.mouth = this.st < 0.12 ? 0.35 : 0.55 + 0.25 * Math.sin(t * 22);
      T.brow = this.st < 0.25 ? 1 : 0;
      this.eyes = this.st < 0.14 ? 'open' : 'happy';
      if (this.y > 0.5) { T.fl0 = 7; T.fl1 = 14; T.crouch = 0.15; }
      else {
        const sp = this.stepPh;
        T.fx0 = 9 * Math.sin(sp) * d; T.fx1 = -9 * Math.sin(sp) * d;
        T.fl0 = Math.max(0, Math.sin(sp)) * 9; T.fl1 = Math.max(0, -Math.sin(sp)) * 9;
        T.crouch = 0.25;
      }
      T.look = -d * 0.3;
      rate = 20;
      if (this.st > 0.15 && this.y <= 0.01 && Math.abs(this.vx) < 4) { this.vx = 0; this.setState('recover'); }
    } else if (s === 'recover') {
      T.mouth = Math.max(T.mouth, 0.4);
      this.eyes = 'happy';
      if (this.st > 0.5) this.setState(G.isArrived(this) ? 'cheer' : 'idle');
    } else if (s === 'fin_cheer') {
      T.aL = 2.5 + 0.3 * Math.sin(t * 10 + this.ph); T.aR = 2.5 + 0.3 * Math.sin(t * 10 + this.ph + 1.6);
      T.bL = T.bR = 0.3; T.mouth = 0.65; this.eyes = 'happy';
      this.vertical(dt);
    } else if (s === 'fin_turn' || s === 'fin_bounce') {
      const d = G.finDir;
      T.f = -0.72 * d; T.look = d; T.tilt = d * 0.12; T.hip = 0.8;
      T.aL = 0.7; T.aR = 0.7; T.bL = T.bR = 0.5; T.mouth = 0.3; this.eyes = 'open';
      T.lean = -d * 0.12;
      if (s === 'fin_bounce') {
        const ph = this.st / 0.5;
        T.crouch = 0.4 - 0.38 * Math.cos(ph * TAU);
        rate = 22;
      }
    } else if (s === 'leap') {
      const d = G.finDir;
      T.f = -0.6 * d; T.look = d * 0.5; T.hip = 0.6;
      T.aL = 2.6; T.aR = 2.6; T.bL = T.bR = 0.2; T.mouth = 0.75; this.eyes = 'happy';
      const u = clamp(this.st / this.leapDur, 0, 1);
      T.sit = smooth(clamp((u - 0.35) / 0.6, 0, 1));
      T.crouch = 0;
      rate = 14;
      this.x = lerp(this.lx0, this.lx1, u);
      this.floor = lerp(this.lf0, this.lf1, u);
      this.y = this.leapH * 4 * u * (1 - u);
      this.gy = lerp(this.lg0, this.lg1, u);
      if (u >= 1) { this.y = 0; this.setState('pile'); this.squashV -= 3; }
    } else if (s === 'pile') {
      const d = G.finDir;
      T.sit = 1; T.f = -0.55 * d; T.look = 0; T.hip = 0.4;
      T.aL = 2.2 + 0.5 * Math.sin(t * 7 + this.ph); T.aR = 2.2 + 0.5 * Math.sin(t * 7 + this.ph + 2.2);
      T.bL = T.bR = 0.4; T.mouth = 0.55 + 0.25 * Math.sin(t * 20 + this.ph); this.eyes = 'happy';
      this.y = Math.max(0, Math.sin(t * 5 + this.ph)) * 6;
      if (Math.random() < dt * 1.6 && G.bigDone) G.toss(this);
    } else if (s === 'climb') {
      const u = clamp(this.st / this.leapDur, 0, 1);
      const hu = u * this.nHop;
      const hi = Math.min(this.nHop - 1, Math.floor(hu)), hf = hu - hi;
      T.sit = 1 - smooth(clamp(hu / 0.6, 0, 1));
      T.aL = 1.9; T.aR = 1.9; T.mouth = 0.5; this.eyes = 'happy';
      T.f = 0.3 * Math.sign(this.lx1 - this.lx0);
      T.fl0 = 6; T.fl1 = 8;
      this.x = lerp(this.lx0, this.lx1, u);
      this.floor = lerp(this.lf0, this.lf1, clamp(hu, 0, 1));
      this.gy = lerp(this.lg0, this.lg1, clamp(hu, 0, 1));
      this.y = (hi === 0 ? this.leapH : this.leapH * 0.55) * 4 * hf * (1 - hf);
      if (hi !== this.lastHi) { this.lastHi = hi; this.squashV -= 1.4; sLand(0.4); }
      rate = 14;
      if (u >= 1) { this.y = 0; this.floor = MAT.th; this.setState('idle'); this.squashV -= 2; sLand(0.6); }
    }
    // blink
    this.blinkT -= dt;
    if (this.blinkT < 0) { this.blink = 0.14; this.blinkT = rnd(2, 5.5); }
    if (this.blink > 0) this.blink -= dt;
    // pose interpolation
    const P = this.pose, kk = 1 - Math.exp(-rate * dt);
    for (const key of POSE_KEYS) P[key] += (T[key] - P[key]) * kk;
    // squash spring
    const sk = 260, sd = 16;
    this.squashV += (-(this.squash - 1) * sk - this.squashV * sd) * dt;
    this.squash += this.squashV * dt;
    this.squash = clamp(this.squash, 0.78, 1.2);
    // pigtail swing
    this.hair += ((-this.vx * 0.0011) - this.hair) * Math.min(1, dt * 6);
    this.lookAt *= Math.exp(-dt * 0.8);
  }
  vertical(dt) {
    // simple vertical-only physics for celebratory hops
    if (this.y > 0 || this.vy > 0) {
      this.vy -= GRAV * dt; this.y += this.vy * dt;
      if (this.y <= 0) { this.y = 0; this.vy = 0; this.squashV -= 1.8; }
    }
  }
  idleFidget(dt, T) {
    this.fidT -= dt;
    if (!this.fid && this.fidT < 0) {
      const r = Math.random();
      this.fid = r < 0.35 ? 'look' : r < 0.65 ? 'wiggle' : r < 0.85 ? 'bounce' : 'sway';
      this.fidS = 0; this.fidLook = Math.random() < 0.5 ? -1 : 1;
      if (this.fid === 'bounce' && this.y <= 0) { this.vy = 170; }
    }
    // the back-most kid invites with a butt wiggle at the start
    if (!this.fid && G.phase === 'play' && G.isBackmost(this) && G.t - G.lastInput > 1.4 && G.t - G.lastBumpT > 1.2 && G.round === 1) {
      const c = (G.t % 2.2);
      if (c < 0.9) {
        const d = G.dir;
        T.f = -0.45 * d; T.hip = 0.55 + 0.35 * Math.sin(G.t * 14); T.look = d; T.crouch = 0.25; T.lean = -d * 0.12;
        T.mouth = 0.15;
      }
    }
    if (this.fid) {
      this.fidS += dt;
      const u = this.fidS;
      if (this.fid === 'look') { T.f = 0.3 * this.fidLook; T.look = this.fidLook; T.tilt = this.fidLook * 0.08; if (u > 1.6) this.endFid(); }
      else if (this.fid === 'wiggle') { T.f = -0.35 * this.fidLook; T.hip = 0.45 + 0.3 * Math.sin(u * 13); T.look = this.fidLook; T.mouth = 0.2; if (u > 0.9) this.endFid(); }
      else if (this.fid === 'bounce') { T.aL = T.aR = 0.6; if (u > 0.6) this.endFid(); }
      else if (this.fid === 'sway') { T.lean = 0.08 * Math.sin(u * 5); T.f = 0.12 * Math.sin(u * 5); if (u > 1.3) this.endFid(); }
    }
  }
  endFid() { this.fid = null; this.fidT = rnd(2.5, 6); }
  beginHops() {
    const d = this.dir;
    const goal = this.target.x - d * CONTACT;
    const gap = (goal - this.x) * d;
    this.hopCount = 0;
    if (gap <= 6) { this.setState('thrust'); return; }
    this.hopsLeft = Math.ceil(gap / 135);
    this.startHop();
  }
  startHop() {
    this.setState('hop');
    this.hx0 = this.x;
    const d = this.dir;
    const goal = this.target.x - d * CONTACT;
    const rem = (goal - this.x) * d;
    this.hopLen = rem / this.hopsLeft;
    this.hopDur = 0.2 + 0.1 * clamp(this.hopLen / 135, 0, 1);
    this.hopH = 16 + this.hopLen * 0.12;
    sHop();
  }
  updateHop(dt) {
    const d = this.dir;
    const u = clamp(this.st / this.hopDur, 0, 1);
    let xe;
    if (this.hopsLeft <= 1) xe = this.target.x - d * CONTACT;
    else xe = this.hx0 + d * this.hopLen;
    this.x = lerp(this.hx0, xe, u);
    this.y = this.hopH * 4 * u * (1 - u);
    if (this.hopsLeft <= 1 && d * (this.target.x - this.x) <= CONTACT + 0.5) { this.contact(); return; }
    if (u >= 1) {
      this.y = 0; this.hopCount++;
      if (this.hopsLeft <= 1) { this.contact(); return; }
      this.hopsLeft--;
      this.squashV -= 1.6;
      sLand(0.4);
      if (G.bigDone) G.kickLeaves(this.x, this.gy, 2);
      this.startHop();
    }
  }
}

// ---------------------------- kid drawing
function drawKidShadow(g, k) {
  if (k.state === 'pile' || k.floor > MAT.th + 2) return;
  const s = sAt(k.gy);
  const x = pxAt(k.x, k.gy), y = k.gy - k.floor * s;
  const hf = clamp(1 - k.y / 220, 0.3, 1);
  g.save();
  g.translate(x + 24 * s, y - 9 * s); g.rotate(-0.12);
  const gr = g.createRadialGradient(0, 0, 2, 0, 0, 52 * s);
  gr.addColorStop(0, `rgba(10,20,45,${0.3 * hf})`); gr.addColorStop(1, 'rgba(10,20,45,0)');
  g.fillStyle = gr; g.scale(1, 0.24);
  g.beginPath(); g.arc(0, 0, 52 * s * (0.8 + 0.2 * hf), 0, TAU); g.fill();
  g.restore();
  g.fillStyle = `rgba(8,18,40,${0.34 * clamp(1 - k.y / 70, 0, 1)})`;
  g.beginPath(); g.ellipse(x, y + 1, 27 * s, 6 * s, 0, 0, TAU); g.fill();
}

function drawKid(g, k) {
  const P = k.pose, pal = k.pal;
  const s = sAt(k.gy) * KID_SCALE;
  const sx = pxAt(k.x, k.gy);
  const sy = k.gy - (k.floor + k.y) * sAt(k.gy);
  g.save();
  g.translate(sx, sy);
  const q = k.squash;
  g.scale(s / Math.sqrt(q), s * q);
  const f = clamp(P.f, -0.85, 0.85);
  const th = f;
  const ct = Math.cos(th), st = Math.sin(th);
  const nearI = f > 0.05 ? -1 : f < -0.05 ? 1 : 0;
  let hy = -80 + 17 * P.crouch;
  hy = lerp(hy, -34, P.sit);
  const hipShift = -st * 7 * P.hip;
  const lean = P.lean;
  const J = pal.jacket, PA = pal.pants;

  const hw = Math.sqrt((30 * ct) ** 2 + (23 * st) ** 2);
  const cx = 0;
  const shY = -52, neckY = -60, hemY = 12;

  function upper(fn) {
    g.save(); g.translate(hipShift, hy); g.rotate(lean); fn(); g.restore();
  }
  function arm(i, far) {
    const shx = cx + i * hw * (far ? 0.78 : 0.9), shy = shY + 7;
    const a = i < 0 ? P.aL : P.aR, b = i < 0 ? P.bL : P.bR;
    const L1 = 25, L2 = 22;
    const ex = shx + i * Math.sin(a) * L1, ey = shy + Math.cos(a) * L1;
    const a2 = a + b;
    const hx = ex + i * Math.sin(a2) * L2, hy2 = ey + Math.cos(a2) * L2;
    const col = far ? tint(J, -0.25) : J;
    g.lineCap = 'round'; g.lineJoin = 'round';
    g.strokeStyle = css(col); g.lineWidth = 16;
    g.beginPath(); g.moveTo(shx, shy); g.lineTo(ex, ey); g.lineTo(hx, hy2); g.stroke();
    if (!far) {
      g.strokeStyle = css(tint(J, 0.25), 0.55); g.lineWidth = 4;
      g.beginPath(); g.moveTo(shx - 3, shy - 1); g.lineTo(ex - 3, ey - 1); g.stroke();
    }
    // cuff
    const cxp = lerp(ex, hx, 0.78), cyp = lerp(ey, hy2, 0.78);
    g.fillStyle = css(tint(col, -0.15));
    g.beginPath(); g.arc(cxp, cyp, 7.6, 0, TAU); g.fill();
    // hand
    const hc = far ? tint(pal.skin, -0.18) : pal.skin;
    const hg = g.createRadialGradient(hx - 2.5, hy2 - 2.5, 1, hx, hy2, 8.5);
    hg.addColorStop(0, css(tint(hc, 0.15))); hg.addColorStop(1, css(tint(hc, -0.15)));
    g.fillStyle = hg;
    g.beginPath(); g.arc(hx + i * Math.sin(a2) * 2, hy2 + Math.cos(a2) * 2, 7.4, 0, TAU); g.fill();
  }
  function leg(i, far) {
    const hjx = i * 10 * ct + hipShift, hjy = hy + 6;
    const idx = i < 0 ? 0 : 1;
    let fx = i * (11 + 12 * P.spread) * Math.max(0.42, ct) + (idx ? P.fx1 : P.fx0) + st * 2;
    let fy = -(idx ? P.fl1 : P.fl0);
    const sgn = f >= 0 ? 1 : -1;
    if (P.sit > 0.01) {
      fx = lerp(fx, sgn * 50 + i * 8 * ct, P.sit);
      fy = lerp(fy, hy - 14 + i * 3, P.sit);
    }
    const lift = idx ? P.fl1 : P.fl0;
    const bend = P.crouch * 0.9 + lift / 18 + P.sit * 0.6;
    const mx = (hjx + fx) / 2, my = (hjy + fy - 8) / 2;
    const kx = mx + (st * 15 + (P.sit > 0.01 ? sgn * 6 : 0)) * bend + i * ct * 5 * bend;
    const ky = my - 3 * bend - P.sit * 10;
    const col = far ? tint(PA, -0.22) : PA;
    g.lineCap = 'round'; g.lineJoin = 'round';
    g.strokeStyle = css(col); g.lineWidth = 19;
    g.beginPath(); g.moveTo(hjx, hjy); g.lineTo(kx, ky); g.lineTo(fx, fy - 9); g.stroke();
    g.strokeStyle = css(tint(PA, 0.22), far ? 0.15 : 0.35); g.lineWidth = 5;
    g.beginPath(); g.moveTo(hjx - 5, hjy); g.lineTo(kx - 5, ky); g.lineTo(fx - 5, fy - 9); g.stroke();
    // shoe
    const shoeX = fx + st * 5, shoeY = fy - 6;
    const rx = 13 + 3.5 * Math.abs(st), ry = 7.6;
    const sc = far ? tint(pal.shoe, -0.2) : pal.shoe;
    g.fillStyle = '#f3f1ea';
    g.beginPath(); g.ellipse(shoeX, shoeY + 2.2, rx + 0.8, ry * 0.85, 0, 0, TAU); g.fill();
    const sg = g.createLinearGradient(shoeX - rx, shoeY - ry, shoeX + rx, shoeY + ry);
    sg.addColorStop(0, css(tint(sc, 0.25))); sg.addColorStop(1, css(tint(sc, -0.2)));
    g.fillStyle = sg;
    g.beginPath(); g.ellipse(shoeX, shoeY, rx, ry, 0, Math.PI * 1.02, Math.PI * 1.98); g.closePath(); g.fill();
    g.beginPath(); g.ellipse(shoeX, shoeY - 0.5, rx, ry * 0.75, 0, 0, Math.PI); g.fill();
    // velcro strap
    g.strokeStyle = css(tint(sc, -0.3), 0.8); g.lineWidth = 2.2;
    g.beginPath(); g.moveTo(shoeX - rx * 0.55, shoeY - ry * 0.45); g.lineTo(shoeX + rx * 0.45, shoeY - ry * 0.65); g.stroke();
  }
  function butt() {
    const vis = clamp((Math.abs(f) - 0.08) / 0.45, 0, 1);
    if (vis <= 0.01) return;
    const r = 19 + 5 * clamp(P.hip, 0, 1.3);
    const bx = hipShift - st * (15 + 27 * P.hip), by = hy + 5 - 2 * P.hip;
    const gr = g.createRadialGradient(bx - 6, by - 7, 2, bx, by, r * 1.25);
    gr.addColorStop(0, css(tint(PA, 0.2))); gr.addColorStop(0.65, css(PA)); gr.addColorStop(1, css(tint(PA, -0.32)));
    g.fillStyle = gr;
    g.beginPath(); g.ellipse(bx, by, r * (0.92 + 0.12 * vis), r, 0, 0, TAU); g.fill();
    g.strokeStyle = css(tint(PA, -0.4), 0.45 * vis); g.lineWidth = 1.6;
    g.beginPath(); g.moveTo(bx + st * 5, by - r * 0.55); g.quadraticCurveTo(bx + st * 8, by + 2, bx + st * 4, by + r * 0.75); g.stroke();
  }
  function torso() {
    const p = new Path2D();
    p.moveTo(cx - hw * 1.08, hemY);
    p.bezierCurveTo(cx - hw * 1.16, hemY - 26, cx - hw * 1.1, shY + 8, cx - hw * 0.93, shY - 1);
    p.quadraticCurveTo(cx - hw * 0.62, neckY - 3, cx - 10 * ct + st * 4, neckY);
    p.lineTo(cx + 10 * ct + st * 4, neckY);
    p.quadraticCurveTo(cx + hw * 0.62, neckY - 3, cx + hw * 0.93, shY - 1);
    p.bezierCurveTo(cx + hw * 1.1, shY + 8, cx + hw * 1.16, hemY - 26, cx + hw * 1.08, hemY);
    p.quadraticCurveTo(cx, hemY + 6, cx - hw * 1.08, hemY);
    p.closePath();
    const gr = g.createLinearGradient(cx - hw, 0, cx + hw, 0);
    gr.addColorStop(0, css(tint(J, 0.24))); gr.addColorStop(0.42, css(J)); gr.addColorStop(1, css(tint(J, -0.3)));
    g.fillStyle = gr; g.fill(p);
    g.save(); g.clip(p);
    const vg = g.createLinearGradient(0, shY, 0, hemY + 6);
    vg.addColorStop(0, 'rgba(255,250,235,0.16)'); vg.addColorStop(0.5, 'rgba(255,255,255,0)'); vg.addColorStop(1, 'rgba(20,20,50,0.16)');
    g.fillStyle = vg; g.fillRect(cx - hw * 1.3, shY - 10, hw * 2.6, hemY - shY + 20);
    // quilting
    for (const yq of [-36, -17, 2]) {
      g.strokeStyle = 'rgba(20,20,50,0.13)'; g.lineWidth = 1.6;
      g.beginPath(); g.moveTo(cx - hw * 1.2, yq); g.quadraticCurveTo(cx + st * 10, yq + 4, cx + hw * 1.2, yq); g.stroke();
      g.strokeStyle = 'rgba(255,255,250,0.13)'; g.lineWidth = 1.4;
      g.beginPath(); g.moveTo(cx - hw * 1.2, yq - 2.5); g.quadraticCurveTo(cx + st * 10, yq + 1.5, cx + hw * 1.2, yq - 2.5); g.stroke();
    }
    // zipper
    if (ct > 0.2) {
      const zx = cx + st * hw * 0.95;
      g.strokeStyle = css(tint(J, -0.4), 0.7); g.lineWidth = 1.8;
      g.beginPath(); g.moveTo(zx, neckY + 3); g.lineTo(zx + st * 2, hemY + 4); g.stroke();
      g.fillStyle = '#e6e6e6';
      g.fillRect(zx - 1.6, neckY + 6, 3.2, 6);
      // pockets
      for (const i of [-1, 1]) {
        const pxp = cx + (i * 0.55 * ct + st * 0.9) * hw;
        if (Math.abs(pxp - zx) < 6) continue;
        g.strokeStyle = css(tint(J, -0.35), 0.5); g.lineWidth = 1.6;
        g.beginPath(); g.moveTo(pxp - 5 * i, -12); g.lineTo(pxp + 3 * i, -1); g.stroke();
      }
    }
    g.restore();
    // collar
    g.fillStyle = css(tint(J, -0.14));
    g.beginPath(); g.ellipse(cx + st * 5, neckY + 1, 15.5, 6.5, 0, 0, TAU); g.fill();
    // chin shadow on collar
    g.fillStyle = 'rgba(40,20,20,0.18)';
    g.beginPath(); g.ellipse(cx + st * 6, neckY - 1, 12, 4, 0, 0, TAU); g.fill();
  }
  function head() {
    g.save();
    g.translate(cx + st * 4, neckY);
    g.rotate(P.tilt);
    const hx0 = 0, hy0 = -38;
    const R = 35, Ry = 37;
    const SK = pal.skin, HA = pal.hair;
    const proj = (phi) => Math.sin(phi + th);
    const dep = (phi) => Math.cos(phi + th);
    const style = k.def.style;
    // --- back hair
    g.fillStyle = css(HA);
    if (style === 'bob') {
      const hg = g.createLinearGradient(-40, 0, 40, 0);
      hg.addColorStop(0, css(tint(HA, 0.15))); hg.addColorStop(1, css(tint(HA, -0.2)));
      g.fillStyle = hg;
      g.beginPath(); g.ellipse(hx0 - st * 6, hy0 + 3, 40.5, 38, 0, 0, TAU); g.fill();
      g.beginPath(); g.ellipse(hx0 - st * 9, hy0 + 20, 38, 18, 0, 0, Math.PI); g.fill();
    } else {
      g.beginPath(); g.ellipse(hx0 - st * 6, hy0 - 2, 37.5, 36, 0, 0, TAU); g.fill();
    }
    if (style === 'pig') {
      for (const i of [-1, 1]) {
        const phi = i * (Math.PI / 2 + 0.5);
        const ppx = hx0 + 37 * proj(phi), ppy = hy0 + 12;
        if (dep(phi) > 0.35) continue;
        g.save(); g.translate(ppx, ppy);
        g.rotate(i * 0.35 + k.hair + Math.sin(G.t * 2.3 + k.ph) * 0.04);
        const pg = g.createLinearGradient(-9, 0, 9, 0);
        pg.addColorStop(0, css(tint(HA, 0.18))); pg.addColorStop(1, css(tint(HA, -0.2)));
        g.fillStyle = pg;
        g.beginPath(); g.moveTo(0, -2);
        g.bezierCurveTo(i * 14, 2, i * 12, 24, i * 3, 30);
        g.bezierCurveTo(-i * 4, 22, -i * 6, 6, 0, -2); g.fill();
        g.fillStyle = css(pal.tie || [230, 70, 90]);
        g.beginPath(); g.arc(0, 0, 4.2, 0, TAU); g.fill();
        g.fillStyle = 'rgba(255,255,255,0.5)';
        g.beginPath(); g.arc(-1.2, -1.3, 1.3, 0, TAU); g.fill();
        g.restore();
      }
    }
    // --- ears (behind)
    const ears = [];
    for (const i of [-1, 1]) {
      const phi = i * Math.PI / 2;
      const d = dep(phi);
      if (d < -0.55) continue;
      ears.push({ x: hx0 + 33.5 * proj(phi), d, i });
    }
    const drawEar = (e) => {
      const w = 6.5 * (0.45 + 0.55 * Math.abs(Math.sin(Math.acos(clamp(e.d, -1, 1)))));
      g.fillStyle = css(tint(SK, -0.06));
      g.beginPath(); g.ellipse(e.x, hy0 + 4, Math.max(3, w), 8.5, 0, 0, TAU); g.fill();
      g.fillStyle = css(tint(SK, -0.22), 0.6);
      g.beginPath(); g.ellipse(e.x + e.i * 1.2, hy0 + 4.5, Math.max(1.5, w * 0.45), 4.5, 0, 0, TAU); g.fill();
    };
    for (const e of ears) if (e.d < 0.2) drawEar(e);
    // --- head
    const hg = g.createRadialGradient(hx0 - 13, hy0 - 12, 3, hx0 - 2, hy0, 50);
    hg.addColorStop(0, css(tint(SK, 0.2))); hg.addColorStop(0.55, css(SK)); hg.addColorStop(1, css(tint(SK, -0.25)));
    g.fillStyle = hg;
    g.beginPath(); g.ellipse(hx0, hy0, R, Ry, 0, 0, TAU); g.fill();
    for (const e of ears) if (e.d >= 0.2) drawEar(e);
    // --- face
    const eyeY = hy0 + 4;
    const lk = clamp(P.look, -1, 1);
    for (const i of [-1, 1]) {
      const phi = i * 0.41;
      const d = dep(phi);
      if (d < 0.1) continue;
      const ex = hx0 + 32 * proj(phi) + lk * 1.4;
      const w = 0.3 + 0.7 * d;
      // cheek
      const cphi = i * 0.78, cd = dep(cphi);
      if (cd > 0.05) {
        const chx = hx0 + 30 * proj(cphi), chy = hy0 + 14;
        const cg = g.createRadialGradient(chx, chy, 0, chx, chy, 9.5 * (0.5 + 0.5 * cd));
        cg.addColorStop(0, 'rgba(255,110,110,0.34)'); cg.addColorStop(1, 'rgba(255,110,110,0)');
        g.fillStyle = cg; g.beginPath(); g.arc(chx, chy, 10, 0, TAU); g.fill();
      }
      // brow
      g.strokeStyle = css(tint(HA, 0.1), 0.55); g.lineWidth = 1.8; g.lineCap = 'round';
      const by = eyeY - 11 - P.brow * 3;
      g.beginPath(); g.moveTo(ex - 4.5 * w, by + 1); g.quadraticCurveTo(ex, by - 2, ex + 4.5 * w, by + 1); g.stroke();
      // eye
      if (k.blink > 0) {
        g.strokeStyle = '#2a1a14'; g.lineWidth = 2;
        g.beginPath(); g.moveTo(ex - 4.4 * w, eyeY + 1); g.quadraticCurveTo(ex, eyeY + 3.2, ex + 4.4 * w, eyeY + 1); g.stroke();
      } else if (k.eyes === 'happy') {
        g.strokeStyle = '#2a1a14'; g.lineWidth = 2.3;
        g.beginPath(); g.moveTo(ex - 4.6 * w, eyeY + 1.8); g.quadraticCurveTo(ex, eyeY - 4.5, ex + 4.6 * w, eyeY + 1.8); g.stroke();
      } else {
        g.fillStyle = '#2b1a13';
        g.beginPath(); g.ellipse(ex, eyeY, 4.3 * w, 5.6 + P.brow * 0.8, 0, 0, TAU); g.fill();
        g.fillStyle = 'rgba(255,255,255,0.95)';
        g.beginPath(); g.arc(ex - 1.3 * w + lk * 0.5, eyeY - 2.1, 1.7, 0, TAU); g.fill();
        g.fillStyle = 'rgba(255,255,255,0.6)';
        g.beginPath(); g.arc(ex + 1.4 * w, eyeY + 1.9, 0.8, 0, TAU); g.fill();
      }
    }
    // nose
    if (dep(0) > 0.05) {
      const nx = hx0 + 34 * proj(0), ny = hy0 + 11;
      g.strokeStyle = 'rgba(185,105,85,0.5)'; g.lineWidth = 1.6;
      g.beginPath(); g.moveTo(nx - 1.8, ny); g.quadraticCurveTo(nx + st * 2.5, ny + 2.2, nx + 1.8, ny); g.stroke();
    }
    // mouth
    if (dep(0.05) > 0.12) {
      const mx = hx0 + 33 * proj(0.05), my = hy0 + 20;
      const mw = 7 * (0.4 + 0.6 * ct);
      const o = P.mouth;
      if (o < 0.12) {
        g.strokeStyle = '#8b3a3a'; g.lineWidth = 2; g.lineCap = 'round';
        g.beginPath(); g.moveTo(mx - mw, my - 1); g.quadraticCurveTo(mx, my + 4.5, mx + mw, my - 1); g.stroke();
      } else {
        const mp = new Path2D();
        mp.moveTo(mx - mw * 1.08, my - 2);
        mp.quadraticCurveTo(mx, my + 0.6, mx + mw * 1.08, my - 2);
        mp.quadraticCurveTo(mx + mw * 0.75, my + 3 + 10 * o, mx, my + 3.5 + 10 * o);
        mp.quadraticCurveTo(mx - mw * 0.75, my + 3 + 10 * o, mx - mw * 1.08, my - 2);
        g.fillStyle = '#6d1f2b'; g.fill(mp);
        g.save(); g.clip(mp);
        g.fillStyle = '#e57f8c';
        g.beginPath(); g.ellipse(mx, my + 3 + 10 * o, mw * 0.72, 3.5 + 3 * o, 0, 0, TAU); g.fill();
        if (o > 0.35) { g.fillStyle = 'rgba(255,255,255,0.9)'; g.fillRect(mx - mw * 0.7, my - 2.5, mw * 1.4, 2.4); }
        g.restore();
      }
    }
    // --- bangs / side hair
    const a0 = Math.max(-1.4, -Math.PI / 2 - th + 0.12), a1 = Math.min(1.4, Math.PI / 2 - th - 0.12);
    if (a1 > a0) {
      const bp = new Path2D();
      const N = 14;
      const bangLow = style === 'short' || style === 'short2' ? -21 : -17;
      for (let j = 0; j <= N; j++) {
        const phi = lerp(a0, a1, j / N);
        const x = hx0 + 34.5 * proj(phi);
        const y = hy0 - 34 + 4 * (phi / 1.4) ** 2;
        if (j === 0) bp.moveTo(x, y); else bp.lineTo(x, y);
      }
      for (let j = N; j >= 0; j--) {
        const phi = lerp(a0, a1, j / N);
        const x = hx0 + 34.5 * proj(phi) * 0.99;
        const side = Math.abs(phi) > 1.0;
        let y = hy0 + bangLow + 5 * (phi / 1.4) ** 2 + (j % 2 ? 2.5 : -1);
        if (side && (style === 'bob' || style === 'pig')) y = hy0 + (style === 'bob' ? 22 : 8);
        bp.lineTo(x, y);
      }
      bp.closePath();
      const bg = g.createLinearGradient(hx0 - 35, hy0 - 30, hx0 + 35, hy0 - 10);
      bg.addColorStop(0, css(tint(HA, 0.2))); bg.addColorStop(1, css(tint(HA, -0.15)));
      g.fillStyle = bg; g.fill(bp);
      g.strokeStyle = css(tint(HA, 0.35), 0.35); g.lineWidth = 1.2;
      g.beginPath(); g.moveTo(hx0 + 34 * proj(a0 * 0.6) , hy0 - 27); g.quadraticCurveTo(hx0 + 34 * proj(0), hy0 - 24, hx0 + 34 * proj(a1 * 0.6), hy0 - 27); g.stroke();
    }
    // --- brim shadow on face
    g.save();
    g.beginPath(); g.ellipse(hx0, hy0, R, Ry, 0, 0, TAU); g.clip();
    const bs = g.createLinearGradient(0, hy0 - 34, 0, hy0 - 8);
    bs.addColorStop(0, 'rgba(70,40,15,0.42)'); bs.addColorStop(1, 'rgba(70,40,15,0)');
    g.fillStyle = bs; g.fillRect(hx0 - R - 2, hy0 - 40, R * 2 + 4, 34);
    g.restore();
    // --- hat
    const bcx = hx0 + st * 2, bcy = hy0 - 27;
    g.fillStyle = '#c99300';
    g.beginPath(); g.ellipse(bcx, bcy + 2.6, 52, 12.5, 0, 0, TAU); g.fill();
    const brg = g.createLinearGradient(bcx - 52, bcy - 12, bcx + 40, bcy + 12);
    brg.addColorStop(0, '#ffe679'); brg.addColorStop(0.55, '#ffd21f'); brg.addColorStop(1, '#efb700');
    g.fillStyle = brg;
    g.beginPath(); g.ellipse(bcx, bcy, 52, 11.6, 0, 0, TAU); g.fill();
    const ccx = hx0 + st * 1.2, ctop = bcy - 40;
    const cp = new Path2D();
    cp.moveTo(ccx - 36, bcy - 1);
    cp.bezierCurveTo(ccx - 39, ctop + 9, ccx - 22, ctop, ccx, ctop);
    cp.bezierCurveTo(ccx + 22, ctop, ccx + 39, ctop + 9, ccx + 36, bcy - 1);
    cp.ellipse(ccx, bcy - 1, 36, 8.5, 0, 0, Math.PI, false);
    cp.closePath();
    const cg2 = g.createRadialGradient(ccx - 13, ctop + 11, 3, ccx - 4, ctop + 18, 52);
    cg2.addColorStop(0, '#fff3a6'); cg2.addColorStop(0.45, '#ffd422'); cg2.addColorStop(1, '#dc9c00');
    g.fillStyle = cg2; g.fill(cp);
    g.strokeStyle = '#e9a800'; g.lineWidth = 6.5;
    g.beginPath(); g.ellipse(ccx, bcy - 5, 36.6, 8.6, 0, 0.06, Math.PI - 0.06); g.stroke();
    g.strokeStyle = 'rgba(255,245,190,0.55)'; g.lineWidth = 1.2;
    g.beginPath(); g.ellipse(ccx, bcy - 8.5, 36.3, 8.6, 0, 0.35, Math.PI - 0.35); g.stroke();
    // stitched rings on crown
    g.strokeStyle = 'rgba(190,130,0,0.28)'; g.lineWidth = 1;
    g.beginPath(); g.ellipse(ccx, bcy - 19, 33, 7.5, 0, 0.2, Math.PI - 0.2); g.stroke();
    // vent eyelet
    const vphi = -0.9, vd = dep(vphi);
    if (vd > 0.15) {
      g.fillStyle = 'rgba(150,100,0,0.6)';
      g.beginPath(); g.ellipse(ccx + 30 * proj(vphi), ctop + 20, 1.8 * vd + 0.6, 1.8, 0, 0, TAU); g.fill();
    }
    // leaves on hat (after the big change)
    for (const hl of k.hatLeaves) {
      g.save(); g.translate(ccx + hl.dx, ctop + 6 + hl.dy); g.rotate(hl.rot); g.scale(1, 0.7);
      g.drawImage(LEAF[hl.si], -11, -11, 22, 22);
      g.restore();
    }
    g.restore();
  }

  // ---- draw order
  const frontView = Math.abs(f) < 0.22;
  if (!frontView) upper(() => arm(nearI === -1 ? 1 : -1, true));
  if (nearI === 0) { leg(-1, false); leg(1, false); }
  else { leg(-nearI, true); leg(nearI, false); }
  butt();
  upper(() => {
    torso();
    head();
    if (frontView) { arm(-1, false); arm(1, false); }
    else arm(nearI, false);
  });
  g.restore();
}

// ====================================================================
// pigeons
// ====================================================================
const PIGEONS = [];
function initPigeons() {
  PIGEONS.length = 0;
  const spots = [[420, 790, 1], [1020, 835, -1], [760, 566, 1], [1330, 575, -1]];
  for (const [x, gy, f] of spots) {
    PIGEONS.push({ kind: 'pigeon', x, gy, face: f, state: 'walk', t: 0, tx: x, tgy: gy, y: 0, vx: 0, vy: 0, head: 0, peck: 0, wing: 0, ph: rnd(0, TAU), home: [x, gy], timer: rnd(1, 3), awayT: 0, col: rnd(-0.06, 0.06) });
  }
}
function pigeonRegion(p) { return p.home[1] > 700 ? [150, 1450, 760, 860] : [80, 1520, 550, 588]; }
function updatePigeons(dt) {
  for (const p of PIGEONS) {
    p.t += dt; p.timer -= dt;
    if (p.state === 'walk' || p.state === 'peck' || p.state === 'stand') {
      if (p.state === 'walk') {
        const dx = p.tx - p.x, dg = p.tgy - p.gy;
        const d = Math.hypot(dx, dg);
        if (d < 2) { p.state = Math.random() < 0.6 ? 'peck' : 'stand'; p.timer = rnd(1.2, 3); }
        else {
          const sp = 30;
          p.x += dx / d * sp * dt; p.gy += dg / d * sp * dt * 0.6;
          p.face = dx >= 0 ? 1 : -1;
          p.head = (p.t * 3.2) % 1; // bob cycle
        }
      } else if (p.state === 'peck') {
        p.peck = Math.max(0, Math.sin(p.t * 9)) ;
        if (p.timer < 0) { p.peck = 0; newPigeonTarget(p); }
      } else {
        p.peck = 0;
        if (p.timer < 0) newPigeonTarget(p);
      }
    } else if (p.state === 'flutter') {
      p.vy -= 1300 * dt; p.y += p.vy * dt; p.x += p.vx * dt;
      p.wing += dt * 26;
      if (p.y <= 0) { p.y = 0; p.state = 'stand'; p.timer = rnd(0.8, 2); }
    } else if (p.state === 'fly') {
      p.vy += 120 * dt; p.y += p.vy * dt; p.x += p.vx * dt;
      p.wing += dt * 24;
      if (p.y > 900) { p.state = 'away'; p.awayT = rnd(9, 16); }
    } else if (p.state === 'away') {
      p.awayT -= dt;
      if (p.awayT < 0) {
        p.state = 'land';
        const R2 = pigeonRegion(p);
        p.x = rnd(R2[0], R2[1]); p.gy = rnd(R2[2], R2[3]);
        p.y = 700; p.lx = p.x; p.x -= 500 * (Math.random() < 0.5 ? -1 : 1); p.ly0 = 700; p.lt = 0; p.lx0 = p.x;
        p.face = p.lx > p.x ? 1 : -1;
      }
    } else if (p.state === 'land') {
      p.lt += dt / 2.2;
      const u = clamp(p.lt, 0, 1);
      p.x = lerp(p.lx0, p.lx, smooth(u));
      p.y = p.ly0 * (1 - u) * (1 - u);
      p.wing += dt * (u < 0.8 ? 10 : 24);
      if (u >= 1) { p.y = 0; p.state = 'stand'; p.timer = rnd(1, 2); sCooMaybe(0.3); }
    }
  }
}
function sCooMaybe(pr) { if (Math.random() < pr) sCoo(); }
function newPigeonTarget(p) {
  const R2 = pigeonRegion(p);
  p.tx = clamp(p.x + rnd(-160, 160), R2[0], R2[1]);
  p.tgy = clamp(p.gy + rnd(-20, 20), R2[2], R2[3]);
  p.state = 'walk';
}
function scarePigeons(big) {
  for (const p of PIGEONS) {
    if (p.state === 'away' || p.state === 'fly') continue;
    if (big) { p.state = 'fly'; p.vy = rnd(380, 520); p.vx = rnd(-260, 260) || 150; p.face = p.vx > 0 ? 1 : -1; }
  }
  sFlap();
}
function drawPigeonShadow(g, p) {
  if (p.state === 'away') return;
  const s = sAt(p.gy) * 0.95;
  const x = pxAt(p.x, p.gy);
  const a = clamp(1 - p.y / 200, 0, 1);
  if (a <= 0) return;
  g.fillStyle = `rgba(30,25,20,${0.22 * a})`;
  g.beginPath(); g.ellipse(x + 6 * s, p.gy - 2 * s, 15 * s, 3.5 * s, 0, 0, TAU); g.fill();
}
function drawPigeon(g, p) {
  if (p.state === 'away') return;
  const s = sAt(p.gy) * 0.95;
  const x = pxAt(p.x, p.gy), y = p.gy - p.y * s;
  g.save();
  g.translate(x, y); g.scale(p.face * s, s);
  const flying = p.state === 'fly' || p.state === 'flutter' || (p.state === 'land' && p.y > 2);
  const body = tint([150, 156, 166], p.col);
  if (!flying) {
    // legs
    g.strokeStyle = '#d77f7f'; g.lineWidth = 1.8; g.lineCap = 'round';
    const step = p.state === 'walk' ? Math.sin(p.t * 12) * 3 : 0;
    g.beginPath(); g.moveTo(-1, -9); g.lineTo(-2 + step, 0); g.moveTo(3, -9); g.lineTo(4 - step, 0); g.stroke();
  }
  // tail
  g.fillStyle = '#5d626c';
  g.beginPath(); g.moveTo(-10, -15); g.lineTo(-27, -11); g.lineTo(-26, -17); g.closePath(); g.fill();
  g.fillStyle = '#2f3238';
  g.beginPath(); g.moveTo(-23, -11.7); g.lineTo(-27, -11); g.lineTo(-26.4, -16.5); g.lineTo(-22.6, -16); g.closePath(); g.fill();
  // far wing when flying
  if (flying) {
    const a = Math.sin(p.wing) * 1.1;
    g.save(); g.translate(-2, -19); g.rotate(-0.4 - a);
    g.fillStyle = css(tint(body, -0.15));
    g.beginPath(); g.ellipse(-12, 0, 16, 5, 0.2, 0, TAU); g.fill();
    g.restore();
  }
  // body
  const bg = g.createLinearGradient(0, -26, 0, -6);
  bg.addColorStop(0, css(tint(body, 0.12))); bg.addColorStop(1, css(tint(body, -0.2)));
  g.fillStyle = bg;
  g.beginPath(); g.ellipse(0, -16, 15, 9.5, flying ? 0 : -0.15, 0, TAU); g.fill();
  // wing
  if (!flying) {
    g.fillStyle = css(tint(body, 0.1));
    g.beginPath(); g.ellipse(-4, -17, 11, 6, -0.1, 0, TAU); g.fill();
    g.strokeStyle = '#3e4148'; g.lineWidth = 1.6;
    g.beginPath(); g.moveTo(-10, -18); g.lineTo(-3, -16); g.moveTo(-11, -14.5); g.lineTo(-4, -12.6); g.stroke();
  } else {
    const a = Math.sin(p.wing) * 1.1;
    g.save(); g.translate(-2, -19); g.rotate(-0.2 + a);
    g.fillStyle = css(tint(body, 0.12));
    g.beginPath(); g.ellipse(-12, 0, 17, 5.5, 0.2, 0, TAU); g.fill();
    g.fillStyle = '#41444b';
    g.beginPath(); g.ellipse(-24, 1, 6, 3.6, 0.2, 0, TAU); g.fill();
    g.restore();
  }
  // neck & head
  const bob = p.state === 'walk' ? (p.head < 0.5 ? p.head * 2 : 1) * 4 - 2 : 0;
  const pk = p.peck;
  const nx = 9 + bob * 0.5, ny = -22 + pk * 8;
  const ng = g.createLinearGradient(nx - 5, ny - 6, nx + 5, ny + 6);
  ng.addColorStop(0, '#6fae8a'); ng.addColorStop(0.5, '#7c6a9c'); ng.addColorStop(1, '#5d6470');
  g.fillStyle = ng;
  g.beginPath(); g.ellipse(nx, ny, 6, 7.5, 0.3, 0, TAU); g.fill();
  const hx = 13 + bob, hy = -29 + pk * 16;
  g.fillStyle = css(tint([118, 124, 136], p.col));
  g.beginPath(); g.arc(hx, hy, 5.3, 0, TAU); g.fill();
  g.fillStyle = '#e9902f'; g.beginPath(); g.arc(hx + 1.6, hy - 1, 1.5, 0, TAU); g.fill();
  g.fillStyle = '#111'; g.beginPath(); g.arc(hx + 1.8, hy - 1, 0.7, 0, TAU); g.fill();
  g.fillStyle = '#3b3b3e';
  g.beginPath(); g.moveTo(hx + 4.5, hy - 0.6); g.lineTo(hx + 9, hy + 0.8); g.lineTo(hx + 4.5, hy + 1.4); g.closePath(); g.fill();
  g.fillStyle = '#f4f2ee'; g.beginPath(); g.arc(hx + 5, hy - 0.6, 1.1, 0, TAU); g.fill();
  g.restore();
}

// ====================================================================
// game controller
// ====================================================================
const G = {
  t: 0, dir: 1, round: 1, phase: 'play', bigDone: false, busy: false,
  lastInput: -10, lastBumpT: 0, nextAuto: 2.2, restT: 0, queue: [],
  shake: 0, shx: 0, shy: 0, wind: 0, gust: 0, gustT: -1, warm: 0, rays: 0,
  finT: 0, finDir: 1, big: false, events: [], drags: [],
  order() {
    const d = this.dir;
    return KIDS.slice().sort((a, b) => (a.x - b.x) * d);
  },
  isBackmost(k) { return this.order()[0] === k; },
  endX() { return this.dir > 0 ? MAXX : MINX; },
  arrivedFlags() {
    const o = this.order();
    const E = this.endX(), d = this.dir;
    const fl = new Array(o.length).fill(false);
    for (let j = o.length - 1; j >= 0; j--) {
      const k = o[j];
      if (j === o.length - 1) fl[j] = Math.abs(E - k.x) < 10;
      else fl[j] = fl[j + 1] && d * (o[j + 1].x - k.x) < CONTACT + 16;
    }
    return { o, fl };
  },
  isArrived(k) {
    const { o, fl } = this.arrivedFlags();
    return fl[o.indexOf(k)];
  },
  progress() {
    const d = this.dir;
    let p = 0;
    for (const k of KIDS) p += d > 0 ? (k.x - MINX) / (MAXX - MINX) : (MAXX - k.x) / (MAXX - MINX);
    return clamp(p / KIDS.length, 0, 1);
  },
  // choose a bump for a tap / autoplay
  requestBump(bumper, target) {
    this.queue.push({ bumper, target, t: this.t });
    if (this.queue.length > 2) this.queue.shift();
  },
  defaultPair() {
    const o = this.order();
    return [o[0], o[1]];
  },
  pairFor(k) {
    const o = this.order();
    const i = o.indexOf(k);
    if (i < o.length - 1) return [k, o[i + 1]];
    return [o[i - 1], k];
  },
  processQueue() {
    if (this.busy || this.phase !== 'play' || !this.queue.length) return;
    const q = this.queue[0];
    if (this.t - q.t > 2.5) { this.queue.shift(); return; }
    let { bumper, target } = q;
    if (!bumper) { [bumper, target] = this.defaultPair(); }
    // re-resolve target as the neighbour ahead (order may have shifted)
    const o = this.order();
    const i = o.indexOf(bumper);
    if (i < o.length - 1) target = o[i + 1];
    else return void this.queue.shift();
    if (!bumper.free()) return;
    this.queue.shift();
    this.busy = true;
    this.busyT = this.t;
    bumper.startBump(target, this.dir);
  },
  localWind(lf) {
    let w = 0;
    for (const d of this.drags) {
      const s = sAt(lf.gy);
      const lx = pxAt(lf.x, lf.gy), ly = lf.gy - lf.h * s;
      const dd = Math.hypot(lx - d.x, ly - d.y);
      if (dd < 140) w += d.vx * (1 - dd / 140) * 1.2;
    }
    return w;
  },
  liftAt(lf) {
    let l = 0;
    for (const d of this.drags) {
      const s = sAt(lf.gy);
      const lx = pxAt(lf.x, lf.gy), ly = lf.gy - lf.h * s;
      const dd = Math.hypot(lx - d.x, ly - d.y);
      if (dd < 140) l += (Math.abs(d.vx) + Math.abs(d.vy)) * (1 - dd / 140) * 2.2;
    }
    return l;
  },
  kickLeaves(x, gy, n) {
    for (let i = 0; i < n; i++) {
      spawnLeaf({ x: x + rnd(-40, 40), gy: gy + rnd(-20, 20), h: floorAt(x, gy) + 2, vx: rnd(-90, 90), vh: rnd(160, 380), vz: rnd(-30, 30) });
    }
  },
  toss(k) {
    for (let i = 0; i < 3; i++) {
      spawnLeaf({ x: k.x + rnd(-30, 30), gy: k.gy + rnd(-10, 10), h: k.floor + 120, vx: rnd(-120, 120), vh: rnd(250, 520), vz: rnd(-20, 40) });
    }
  },
  activePile() { return this.finDir > 0 ? (this.bigDone ? PILE.Rf : PILE.R) : PILE.L; },

  startFinale() {
    this.phase = 'finale'; this.finT = 0; this.finDir = this.dir;
    this.big = !this.bigDone;
    this.events.push(['finale', this.t, this.big]);
    const pile = this.activePile();
    const o = this.order(); // back-most first
    const d = this.dir;
    const n = o.length;
    // landing spots: back-most lands nearest
    o.forEach((k, j) => {
      k.setState('fin_cheer');
      k.vy = 260 + j * 15; k.vx = 0;
      const u = n === 1 ? 0.5 : j / (n - 1);
      const lx = d > 0 ? lerp(pile.cx - pile.w * 0.36, pile.cx + pile.w * 0.3, u) : lerp(pile.cx + pile.w * 0.28, pile.cx - pile.w * 0.3, u);
      k.lx1 = lx;
      k.lg1 = pile.gy + (k.def.gy - 668) * 0.6;
    });
    sChime(5, 0.08); sChime(7, 0.08, 0.12); sChime(9, 0.08, 0.24);
  },
  updateFinale(dt) {
    this.finT += dt;
    const t = this.finT, big = this.big, d = this.finDir;
    const pile = this.activePile();
    if (t > 0.9 && KIDS[0].state === 'fin_cheer') { for (const k of KIDS) { k.setState('fin_turn'); k.y = 0; } }
    if (t > 1.3 && KIDS[0].state === 'fin_turn') { for (const k of KIDS) k.setState('fin_bounce'); sTom(0.1); sTom(0.6); }
    if (t > 2.3 && KIDS[0].state === 'fin_bounce') {
      for (const k of KIDS) {
        k.setState('leap');
        k.lx0 = k.x; k.lf0 = MAT.th; k.lg0 = k.gy;
        const ps = pileSurface(pile, k.lx1);
        k.lf1 = Math.max(6, ps * 0.42);
        k.leapDur = 0.66; k.leapH = 130 + Math.abs(k.lx1 - k.lx0) * 0.12;
      }
      sWhoosh();
    }
    if (t > 2.96 && !this.landed) {
      this.landed = true;
      if (big) this.bigChange(); else this.smallPuff(pile);
    }
    const climbAt = big ? 7.2 : 4.7;
    if (t > climbAt && KIDS[0].state === 'pile') {
      // hop back onto the mat, packed at this end. The one who landed nearest (the pusher)
      // becomes the back-most for the new direction, so paths never cross.
      const nd = -d;
      const E = d > 0 ? MAXX : MINX;
      const seq = KIDS.slice().sort((a, b) => Math.abs(a.x - E) - Math.abs(b.x - E));
      seq.forEach((k, j) => {
        k.setState('climb');
        k.lx0 = k.x; k.lf0 = k.floor; k.lg0 = k.gy;
        k.lx1 = E + nd * CONTACT * j;
        k.lf1 = MAT.th; k.lg1 = k.def.gy;
        k.nHop = Math.max(1, Math.ceil(Math.abs(k.lx1 - k.lx0) / 170));
        k.leapDur = 0.42 * k.nHop; k.leapH = 74; k.lastHi = 0;
        k.st = -j * 0.15;
      });
      sHop();
    }
    if (t > climbAt + 1.2 && KIDS.every((k) => k.state === 'idle')) {
      this.phase = 'play';
      this.dir = -d; this.round++;
      if (big) this.bigDone = true;
      this.landed = false;
      this.nextAuto = this.t + 3.2;
      this.lastBumpT = this.t;
      this.events.push(['round', this.t, this.round]);
    }
  },
  bigChange() {
    this.events.push(['big', this.t]);
    const p = PILE.R;
    sBurst(); setTimeout(sSparkle, 200);
    this.shake = 14;
    // pile bursts
    this.flash = 1;
    for (let i = 0; i < 560; i++) {
      const u = rnd(-1, 1);
      spawnLeaf({ x: p.cx + u * p.w * 0.45, gy: p.gy + rnd(-30, 30), h: rnd(10, p.h), vx: rnd(-420, 300) + u * 120, vh: rnd(380, 1350), vz: rnd(-60, 160), vr: rnd(-9, 9), storm: true });
    }
    puff(p.cx, p.gy, 60, 10, 70, '255,240,200');
    p.alpha = 0; PILE.Rf.alpha = 1;
    // leaves stick on hats
    for (const k of KIDS) {
      const n = 1 + ((Math.random() * 2) | 0);
      for (let j = 0; j < n; j++) k.hatLeaves.push({ si: (Math.random() * LEAF.length) | 0, rot: rnd(0, TAU), dx: rnd(-20, 20), dy: rnd(-4, 8) });
    }
    scarePigeons(true);
    this.gustT = 0.25;
    setTimeout(sGust, 250);
  },
  smallPuff(pile) {
    sRustle(1.4, 0.7);
    sLand(1);
    this.shake = 5;
    for (let i = 0; i < 70; i++) {
      const u = rnd(-1, 1);
      spawnLeaf({ x: pile.cx + u * pile.w * 0.4, gy: pile.gy + rnd(-20, 20), h: rnd(5, pile.h * 0.9 + 5), vx: rnd(-200, 200), vh: rnd(250, 700), vz: rnd(-30, 60) });
    }
    sChime(8, 0.06, 0.1); sChime(9, 0.06, 0.22);
  },
  updateGust(dt) {
    if (this.gustT < 0) return;
    this.gustT += dt;
    const t = this.gustT;
    const env = t < 0.4 ? t / 0.4 : Math.max(0, 1 - (t - 0.4) / 3.6);
    this.gust = env;
    // tree leaves fly
    if (t < 3.4) {
      const n = Math.round(dt * 340 * Math.min(1, t * 2.5 + 0.2));
      for (let i = 0; i < n; i++) {
        // leaves torn from the row of trees (including those beyond the right edge)
        const x = rnd(viewL - 50, viewR + 900);
        const h = (GROUND_TOP - rnd(60, 300)) * -1 / 0.5 + 0;
        const gy0 = GROUND_TOP + rnd(4, 30);
        const hh = rnd(140, 560);
        const target = lerp(GROUND_TOP + 12, Math.min(viewB, 920), Math.pow(Math.random(), 0.85));
        const fall = hh / 95 + 0.4;
        spawnLeaf({ x, gy: gy0, h: hh, vx: rnd(-500, -200), vh: rnd(-40, 80), vz: (target - gy0) / fall * 1.25, storm: true });
      }
    }
    // left pile forms
    if (t > 1.0) PILE.L.alpha = clamp((t - 1.0) / 2.6, 0, 1);
    PILE.L.grow = 0.35 + 0.65 * PILE.L.alpha;
    for (const tr of TREES) tr.thinMix = Math.min(1, Math.max(tr.thinMix, (t - 0.3) / 2.5));
    this.warm = Math.min(1, Math.max(this.warm, t / 2.0));
    this.rays = t < 1 ? t : Math.max(0, 1 - (t - 1) / 5);
    if (t > 6) { this.gustT = -1; this.gust = 0; }
  },
  update(dt) {
    this.t += dt;
    // wind
    const base = 10 * Math.sin(this.t * 0.13) + 7 * Math.sin(this.t * 0.41 + 1) - 3;
    this.updateGust(dt);
    this.wind = base - 620 * this.gust * (0.85 + 0.15 * Math.sin(this.t * 7));
    // drags decay
    for (let i = this.drags.length - 1; i >= 0; i--) { const d = this.drags[i]; d.life -= dt; if (d.life <= 0) this.drags.splice(i, 1); }
    // play logic
    if (this.phase === 'play') {
      if (this.busy && this.t - this.busyT > 3) this.busy = false;
      this.processQueue();
      // arrival detection
      const { o, fl } = this.arrivedFlags();
      o.forEach((k, j) => {
        const was = k.arrived;
        k.arrived = fl[j] && k.atRest();
        if (k.arrived && !was) { sChime(6 + (o.length - 1 - j), 0.05); }
        if (k.arrived && k.state === 'idle') k.setState('cheer');
        if (!fl[j] && k.state === 'cheer') k.setState('idle');
      });
      const all = fl.every(Boolean) && KIDS.every((k) => k.atRest()) && !this.busy && !this.queue.length;
      if (all) { this.restT += dt; if (this.restT > 0.45) { this.restT = 0; this.startFinale(); } }
      else this.restT = 0;
      // autoplay: the world keeps going even without input
      const idle = this.t - Math.max(this.lastInput, this.lastBumpT);
      const urgent = !this.bigDone && this.t > 38;
      const gapNeed = this.bigDone ? 3.2 : 2.3;
      if (!this.busy && !this.queue.length && !all && ((idle > gapNeed && this.t > this.nextAuto) || (urgent && this.t - this.lastBumpT > 1.3))) {
        const [b, tg] = this.defaultPair();
        if (b.free()) { this.requestBump(b, tg); this.nextAuto = this.t + 0.5; }
      }
    } else if (this.phase === 'finale') {
      this.updateFinale(dt);
    }
    // shake
    this.flash = Math.max(0, (this.flash || 0) - dt * 1.6);
    this.shake *= Math.exp(-dt * 9);
    this.shx = (Math.random() - 0.5) * this.shake; this.shy = (Math.random() - 0.5) * this.shake;
    // ambient tree leaf fall
    const rate = this.bigDone ? 1.4 : 0.45;
    if (Math.random() < dt * rate) {
      const tr = TREES[(Math.random() * TREES.length) | 0];
      if (tr.type !== 'e' && tr.x > viewL - 100 && tr.x < viewR + 100) {
        spawnLeaf({ x: tr.x + rnd(-tr.w * 0.4, tr.w * 0.4), gy: GROUND_TOP + rnd(4, 40), h: (GROUND_TOP - tr.base + rnd(20, tr.h * 0.7)) / 0.5, vx: rnd(-20, 20), vh: 0, vz: rnd(30, 140) });
      }
    }
    // after the change, breeze sometimes lifts a settled leaf
    if (this.bigDone && Math.random() < dt * 0.9) {
      const x = rnd(viewL, viewR), gy = rnd(GROUND_TOP + 40, Math.min(viewB, 880));
      spawnLeaf({ x, gy, h: floorAt(x, gy) + 1, vx: rnd(-60, -10), vh: rnd(60, 160), vz: rnd(-10, 20) });
    }
    // light warmth relaxes to a steady warm level after the change
    if (this.bigDone && this.gustT < 0) this.warm = Math.max(this.warm, 0.85);
    this.rays = Math.max(0, this.rays - dt * 0.05);
  },
};

// ====================================================================
// physics (fixed step)
// ====================================================================
function physStep(dt) {
  for (const k of KIDS) {
    if (!k.phys()) continue;
    if (k.y > 0 || k.vy > 0) {
      k.vy -= GRAV * dt; k.y += k.vy * dt;
      if (k.y <= 0) {
        const imp = -k.vy;
        k.y = 0; k.vy = 0;
        if (imp > 150) { k.squashV -= imp / 180; sLand(clamp(imp / 400, 0.3, 1)); ripple(k.x, k.gy, k.floor, 50); if (G.bigDone) G.kickLeaves(k.x, k.gy, 3); }
      }
    } else if (k.vx !== 0) {
      const dec = FRIC * dt;
      if (Math.abs(k.vx) <= dec) k.vx = 0; else k.vx -= Math.sign(k.vx) * dec;
      if (Math.abs(k.vx) > 150 && Math.random() < dt * 6) sSqueak();
    }
    k.x += k.vx * dt;
    k.stepPh += Math.abs(k.vx) * dt * 0.075;
  }
  // collisions between neighbours (only kids that are physically simulated;
  // a kid mid-hop or mid-leap passes by in depth and does not shove anyone)
  const o = KIDS.filter((k) => k.phys()).sort((a, b) => a.x - b.x);
  for (let it = 0; it < 4; it++) {
    for (let i = 0; i < o.length - 1; i++) {
      const a = o[i], b = o[i + 1];
      const dd = b.x - a.x;
      if (dd >= CONTACT) continue;
      const ov = CONTACT - dd;
      const rel = a.vx - b.vx;
      if (rel > 0 && it === 0) {
        {
          const e = REST_E;
          const imp = (1 + e) * rel / 2;
          a.vx -= imp; b.vx += imp;
          if (imp > 70) {
            const hit = b.vx > 0 ? b : a;
            const pushed = b.vx > Math.abs(a.vx) ? b : a;
            if (pushed.state !== 'pushed') pushed.push(pushed.vx, Math.min(150, imp * 0.3), 1.1);
            else { pushed.laugh = Math.max(pushed.laugh, 1.1); pushed.squashV -= 1.2; }
            sBump(clamp(imp / 600, 0.25, 0.6));
            puff((a.x + b.x) / 2, (a.gy + b.gy) / 2, a.floor + 60, 2, 20);
            if (G.bigDone) G.kickLeaves((a.x + b.x) / 2, (a.gy + b.gy) / 2, 2);
            hit.lookAt = 0;
          }
        }
      }
      a.x -= ov / 2; b.x += ov / 2;
    }
    // clamp to mat ends
    for (const k of o) {
      if (!k.phys()) continue;
      if (k.x > MAXX) {
        k.x = MAXX;
        if (k.vx > 0) { if (k.vx > 120) endBump(k, 1); k.vx = -k.vx * 0.1; }
      } else if (k.x < MINX) {
        k.x = MINX;
        if (k.vx < 0) { if (k.vx < -120) endBump(k, -1); k.vx = -k.vx * 0.1; }
      }
    }
  }
}
function endBump(k, side) {
  // bumping into the soft end: leaves rustle if there is a pile
  k.squashV -= 1.5;
  k.laugh = Math.max(k.laugh, 1);
  const pile = side > 0 ? (G.bigDone ? PILE.Rf : PILE.R) : PILE.L;
  if (pile.alpha > 0.3) {
    sRustle(0.8);
    for (let i = 0; i < 8; i++) spawnLeaf({ x: k.x + side * rnd(50, 110), gy: k.gy + rnd(-20, 20), h: rnd(5, 40), vx: side * rnd(20, 160), vh: rnd(150, 380), vz: rnd(-20, 30) });
  }
}

// ====================================================================
// input
// ====================================================================
const pointers = new Map();
function toDesign(e) {
  const r = canvas.getBoundingClientRect();
  const sx = (e.clientX - r.left) * DPR, sy = (e.clientY - r.top) * DPR;
  return [(sx - OX) / VS, (sy - OY) / VS];
}
function kidAt(x, y) {
  let best = null, bd = 1e9;
  for (const k of KIDS) {
    const s = sAt(k.gy);
    const kx = pxAt(k.x, k.gy);
    const feet = k.gy - (k.floor + k.y) * s;
    const top = feet - 248 * s;
    if (y < top - 20 || y > feet + 30) continue;
    const dx = Math.abs(x - kx);
    if (dx > 62 * s) continue;
    const d = dx + Math.abs(y - (feet + top) / 2) * 0.3 - k.gy * 0.05;
    if (d < bd) { bd = d; best = k; }
  }
  return best;
}
function pigeonAt(x, y) {
  for (const p of PIGEONS) {
    if (p.state === 'away') continue;
    const s = sAt(p.gy);
    const px = pxAt(p.x, p.gy), py = p.gy - (p.y + 16) * s;
    if (Math.hypot(x - px, y - py) < 45 * s) return p;
  }
  return null;
}
function pileAt(x, y) {
  for (const p of [PILE.R, PILE.Rf, PILE.L]) {
    if (p.alpha < 0.4) continue;
    const s = sAt(p.gy);
    const cx = pxAt(p.cx, p.gy);
    const u = (x - cx) / (p.w / 2 * s);
    if (Math.abs(u) > 1) continue;
    const top = p.gy - p.h * Math.pow(1 - u * u, 0.8) * s - 12;
    if (y > top && y < p.gy + 26) return p;
  }
  return null;
}
function treeAt(x, y) {
  if (y > GROUND_TOP - 30) return null;
  let best = null, bd = 1e9;
  for (const t of TREES) {
    const dx = Math.abs(x - t.x);
    if (dx < t.w / 2 && y > t.base - t.h - 10 && y < t.base + 40 && dx < bd) { bd = dx; best = t; }
  }
  return best;
}
function handleTap(x, y) {
  G.lastInput = G.t;
  const k = kidAt(x, y);
  if (G.phase !== 'play') {
    if (k) { k.laugh = 1.2; k.squashV -= 2; if (k.state === 'fin_cheer' || k.state === 'pile') k.vy = 200; sTom(); }
    else tapScenery(x, y, true);
    return;
  }
  if (k) {
    if (G.isArrived(k) && !KIDS.every((kk) => G.isArrived(kk))) {
      // an arrived kid calls the others: hop & wave, and the pusher goes
      if (k.y <= 0) k.vy = 220;
      k.laugh = 1;
      G.requestBump(null, null);
      return;
    }
    const [b, t] = G.pairFor(k);
    G.requestBump(b, t);
    return;
  }
  if (tapScenery(x, y, false)) return;
  G.requestBump(null, null);
}
function tapScenery(x, y, always) {
  const p = pigeonAt(x, y);
  if (p) {
    if (p.state !== 'flutter' && p.state !== 'fly') { p.state = 'flutter'; p.vy = 420; p.vx = rnd(-90, 90); p.face = p.vx >= 0 ? 1 : -1; sFlap(); }
    return true;
  }
  const pl = pileAt(x, y);
  if (pl) {
    sRustle(1);
    for (let i = 0; i < 16; i++) spawnLeaf({ x: pl.cx + rnd(-pl.w * 0.3, pl.w * 0.3), gy: pl.gy + rnd(-15, 15), h: rnd(10, pl.h * 0.9 + 5), vx: rnd(-160, 160), vh: rnd(220, 600), vz: rnd(-20, 50) });
    return true;
  }
  const tr = treeAt(x, y);
  if (tr) {
    tr.shake = 1;
    sRustle(0.6, 0.5);
    if (tr.type !== 'e') for (let i = 0; i < 6; i++) spawnLeaf({ x: tr.x + rnd(-tr.w * 0.35, tr.w * 0.35), gy: GROUND_TOP + rnd(4, 30), h: (GROUND_TOP - tr.base + rnd(20, tr.h * 0.6)) / 0.5, vx: rnd(-30, 30), vh: rnd(0, 60), vz: rnd(40, 160) });
    return true;
  }
  if (always && G.bigDone && y > GROUND_TOP) {
    const gy = y; const x2 = VPX + (x - VPX) / sAt(gy);
    G.kickLeaves(x2, gy, 5);
    sRustle(0.5, 0.3);
    return true;
  }
  return false;
}
canvas.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  audioInit();
  const [x, y] = toDesign(e);
  pointers.set(e.pointerId, { x, y, lx: x, ly: y, t: G.t, moved: 0 });
  handleTap(x, y);
}, { passive: false });
canvas.addEventListener('pointermove', (e) => {
  const p = pointers.get(e.pointerId);
  if (!p) return;
  e.preventDefault();
  const [x, y] = toDesign(e);
  const dx = x - p.lx, dy = y - p.ly;
  const d = Math.hypot(dx, dy);
  if (d < 4) return;
  p.moved += d;
  const dtp = Math.max(0.016, G.t - p.t);
  p.t = G.t;
  G.drags.push({ x, y, vx: clamp(dx / dtp, -900, 900), vy: clamp(dy / dtp, -900, 900), life: 0.25 });
  if (G.drags.length > 30) G.drags.shift();
  G.lastInput = G.t;
  // drag through leaves on the ground lifts some (after the big change)
  if (G.bigDone && y > GROUND_TOP && Math.random() < Math.min(1, d / 25)) {
    const x2 = VPX + (x - VPX) / sAt(y);
    spawnLeaf({ x: x2, gy: y, h: floorAt(x2, y) + 2, vx: dx * 4, vh: rnd(120, 300), vz: rnd(-10, 20) });
    if (Math.random() < 0.15) sRustle(0.35, 0.25);
  }
  // pigeons near the drag flutter
  const pg = pigeonAt(x, y);
  if (pg && pg.state !== 'flutter' && pg.state !== 'fly') { pg.state = 'flutter'; pg.vy = 380; pg.vx = clamp(dx * 6, -150, 150); pg.face = pg.vx >= 0 ? 1 : -1; sFlap(); }
  p.lx = x; p.ly = y;
}, { passive: false });
const endPtr = (e) => { pointers.delete(e.pointerId); audioInit(); };
canvas.addEventListener('pointerup', endPtr);
canvas.addEventListener('pointercancel', endPtr);
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
document.addEventListener('gesturestart', (e) => e.preventDefault());
document.addEventListener('visibilitychange', () => {
  if (!AC) return;
  if (document.hidden) AC.suspend(); else AC.resume();
});

// ====================================================================
// render
// ====================================================================
const DRAW = [];
function render() {
  const g = ctx;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.fillStyle = '#b9cfe0'; g.fillRect(0, 0, W, H);
  const shx = G.shx * VS, shy = G.shy * VS;
  g.drawImage(L.sky, shx * 0.3, shy * 0.3);
  // clouds
  g.setTransform(VS, 0, 0, VS, OX + shx * 0.3, OY + shy * 0.3);
  for (const c of CLOUDS) g.drawImage(c.spr, c.x, c.y, c.spr.dw, c.spr.dh);
  // far layer
  g.setTransform(1, 0, 0, 1, shx * 0.6, shy * 0.6);
  g.drawImage(L.far, 0, 0);
  // canopies
  g.setTransform(VS, 0, 0, VS, OX + shx * 0.6, OY + shy * 0.6);
  for (const t of TREES) {
    if (t.x < viewL - 260 || t.x > viewR + 260) continue;
    const sway = Math.sin(G.t * 0.7 + t.ph) * 0.012 + Math.sin(G.t * 1.9 + t.ph) * 0.004 - G.gust * (0.06 + 0.02 * Math.sin(G.t * 9 + t.ph)) + t.shake * Math.sin(G.t * 30) * 0.03;
    t.shake *= 0.94;
    g.save();
    g.translate(t.x, GROUND_TOP);
    g.rotate(sway * 0.3);
    g.translate(0, t.base - GROUND_TOP);
    g.rotate(sway);
    const spr = t.full, pad = 22;
    if (t.thinMix < 1) g.drawImage(spr, -t.w / 2 - pad, -t.h - pad, spr.dw, spr.dh);
    if (t.thinMix > 0) { g.globalAlpha = t.thinMix; g.drawImage(t.thin, -t.w / 2 - pad, -t.h - pad, spr.dw, spr.dh); g.globalAlpha = 1; }
    g.restore();
  }
  // ground (+ baked leaves)
  g.setTransform(1, 0, 0, 1, shx, shy);
  g.drawImage(L.ground, 0, 0);
  if (BAKE_Q.length) {
    g.setTransform(1, 0, 0, 1, shx, shy);
    for (const s of BAKE_Q) drawPendingLeaf(g, s);
  }
  // world transform
  g.setTransform(VS, 0, 0, VS, OX + shx, OY + shy);
  drawSwings(g);
  // shadows
  for (const k of KIDS) drawKidShadow(g, k);
  for (const p of PIGEONS) drawPigeonShadow(g, p);
  // sorted dynamic
  DRAW.length = 0;
  for (const k of KIDS) DRAW.push({ gy: k.gy, o: k, t: 0 });
  for (const p of PIGEONS) DRAW.push({ gy: p.gy, o: p, t: 1 });
  for (const key of ['R', 'Rf', 'L']) {
    const p = PILE[key];
    if (p.alpha <= 0.01) continue;
    DRAW.push({ gy: p.gy - 40, o: p, t: 2 });
    DRAW.push({ gy: p.gy + 46, o: p, t: 3 });
  }
  for (const lf of LEAVES) DRAW.push({ gy: lf.gy, o: lf, t: 4 });
  for (const pf of PUFFS) DRAW.push({ gy: pf.gy + 1, o: pf, t: 5 });
  DRAW.sort((a, b) => a.gy - b.gy);
  let ident = false;
  for (const d of DRAW) {
    if (d.t === 4) { if (!ident) { g.setTransform(1, 0, 0, 1, 0, 0); ident = true; } drawLeaf(g, d.o); continue; }
    ident = false;
    g.setTransform(VS, 0, 0, VS, OX + shx, OY + shy);
    if (d.t === 0) drawKid(g, d.o);
    else if (d.t === 1) drawPigeon(g, d.o);
    else if (d.t === 2) drawPilePart(g, d.o, false);
    else if (d.t === 3) drawPilePart(g, d.o, true);
    else drawPuff(g, d.o);
  }
  // light
  g.setTransform(1, 0, 0, 1, 0, 0);
  if (G.rays > 0.01 && !HOOK.noRays) drawRays(g);
  if (G.flash > 0.01) {
    const p = PILE.R, s = sAt(p.gy);
    const fx = OX + pxAt(p.cx, p.gy) * VS, fy = OY + (p.gy - 60 * s) * VS;
    const fr = 700 * VS * (1.2 - G.flash * 0.4);
    const fg = g.createRadialGradient(fx, fy, 0, fx, fy, fr);
    fg.addColorStop(0, `rgba(255,236,160,${0.55 * G.flash})`);
    fg.addColorStop(0.4, `rgba(255,220,120,${0.22 * G.flash})`);
    fg.addColorStop(1, 'rgba(255,220,120,0)');
    g.globalCompositeOperation = 'lighter';
    g.fillStyle = fg; g.fillRect(0, 0, W, H);
    g.globalCompositeOperation = 'source-over';
  }
  if (G.warm > 0.01 && !HOOK.noWarm) {
    g.globalCompositeOperation = 'multiply';
    g.fillStyle = `rgba(255,222,168,${0.5 * G.warm})`;
    g.fillRect(0, 0, W, H);
    g.globalCompositeOperation = 'source-over';
  }
  g.drawImage(L.vig, 0, 0);
}
function drawSwings(g) {
  const s = sAt(SWING.gy);
  const topY = SWING.gy - SWING.hgt * s;
  for (let i = 0; i < 2; i++) {
    const wx = lerp(SWING.x0, SWING.x1, 0.3 + i * 0.4);
    const x = pxAt(wx, SWING.gy);
    const ang = Math.sin(G.t * 1.6 + i * 1.9) * 0.05 - G.gust * 0.25 + Math.sin(G.t * 0.37 + i) * 0.03;
    const len = (SWING.hgt - 34) * s;
    const bx = x + Math.sin(ang) * len, by = topY + Math.cos(ang) * len;
    g.strokeStyle = '#8f949b'; g.lineWidth = 1.4;
    g.beginPath(); g.moveTo(x - 12 * s, topY); g.lineTo(bx - 12 * s, by); g.moveTo(x + 12 * s, topY); g.lineTo(bx + 12 * s, by); g.stroke();
    g.fillStyle = '#2f3237';
    g.beginPath(); g.moveTo(bx - 16 * s, by); g.lineTo(bx + 16 * s, by); g.lineTo(bx + 14 * s, by + 5 * s); g.lineTo(bx - 14 * s, by + 5 * s); g.closePath(); g.fill();
    g.fillStyle = 'rgba(30,25,20,0.12)';
    g.beginPath(); g.ellipse(bx + 14, SWING.gy - 2, 18 * s, 3 * s, 0, 0, TAU); g.fill();
  }
}
function drawRays(g) {
  g.save();
  g.globalCompositeOperation = 'lighter';
  const a = 0.1 * G.rays;
  for (let i = 0; i < 6; i++) {
    const ang = 0.35 + i * 0.09 + Math.sin(G.t * 0.3 + i) * 0.01;
    const x0 = OX + (80 + i * 40) * VS, y0 = OY - 200 * VS;
    const len = 1800 * VS, w = (40 + i * 12) * VS;
    const gr = g.createLinearGradient(x0, y0, x0 + Math.sin(ang) * len, y0 + Math.cos(ang) * len);
    gr.addColorStop(0, `rgba(255,235,170,${a})`); gr.addColorStop(1, 'rgba(255,235,170,0)');
    g.fillStyle = gr;
    g.beginPath();
    g.moveTo(x0, y0);
    g.lineTo(x0 + Math.sin(ang) * len - Math.cos(ang) * w, y0 + Math.cos(ang) * len + Math.sin(ang) * w);
    g.lineTo(x0 + Math.sin(ang) * len + Math.cos(ang) * w, y0 + Math.cos(ang) * len - Math.sin(ang) * w);
    g.closePath(); g.fill();
  }
  g.restore();
}

// ====================================================================
// main loop
// ====================================================================
let lastT = 0, acc = 0;
const HOOK = { paused: false };
const STEP = 1 / 120;
function updateAll(dt) {
  G.update(dt);
  acc += dt;
  let n = 0;
  while (acc >= STEP && n < 12) { physStep(STEP); acc -= STEP; n++; }
  if (n >= 12) acc = 0;
  for (const k of KIDS) k.update(dt);
  updatePigeons(dt);
  updateLeaves(dt, G.wind);
  bakeT += dt;
  if (BAKE_Q.length && (bakeT > 0.7 || BAKE_Q.length > 500)) flushBake();
  updatePuffs(dt);
  for (const c of CLOUDS) {
    c.x += c.v * dt;
    if (c.x > viewR + 60) c.x = viewL - c.w - 60;
  }
  // ambient sounds
  if (AC) {
    if (Math.random() < dt / 6) sBird();
    if (Math.random() < dt / 14) sCooMaybe(1);
  }
}
const PERF = { avg: 1 / 60, t: 0, res: 1 };
function frame(ts) {
  const tsec = ts / 1000;
  let dt = lastT ? tsec - lastT : 1 / 60;
  lastT = tsec;
  // adaptive resolution: if the device cannot keep up, render fewer pixels
  if (dt > 0 && dt < 0.25 && !HOOK.paused) {
    PERF.avg = PERF.avg * 0.96 + dt * 0.04; PERF.t += dt;
    if (PERF.t > 3 && PERF.avg > 0.036 && PERF.res > 0.5 && DPR > 1.05) {
      PERF.res *= 0.75; PERF.t = 0; PERF.avg = 1 / 60; doResize();
    }
  }
  dt = clamp(dt, 0, 1 / 20);
  if (!HOOK.paused) updateAll(dt);
  render();
  requestAnimationFrame(frame);
}

// ====================================================================
// init
// ====================================================================
let resizeTimer = 0;
function doResize() {
  DPR = Math.max(1, Math.min(window.devicePixelRatio || 1, 2) * PERF.res);
  const cw = window.innerWidth, ch = window.innerHeight;
  W = Math.max(1, Math.round(cw * DPR)); H = Math.max(1, Math.round(ch * DPR));
  canvas.width = W; canvas.height = H;
  VS = Math.min(W / DW, H / DH);
  if (H > W) VS *= 1.12; // portrait: zoom in a little, trimming the far sides
  OX = (W - DW * VS) / 2;
  OY = (H - DH * VS) * (H > W ? 0.45 : 0.5);
  viewL = -OX / VS; viewR = (W - OX) / VS; viewT = -OY / VS; viewB = (H - OY) / VS;
  initClouds();
  buildLayers();
}
function init() {
  makeLeafSprites();
  initTrees();
  initPigeons();
  const xs = [270, 420, 570, 720];
  KID_DEFS.forEach((d, i) => KIDS.push(new Kid(i, d, xs[i])));
  doResize();
  window.addEventListener('resize', () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(doResize, 150); });
  requestAnimationFrame(frame);
}
init();

// hidden hooks for automated checks (no on-screen effect)
Object.assign(HOOK, {
  G, KIDS, LEAVES, SETTLED,
  ff(sec, step = 1 / 60) { for (let t = 0; t < sec; t += step) updateAll(step); },
  tapWorld(x, y) { handleTap(x, y); },
  tapKid(i) { const k = KIDS[i]; handleTap(pxAt(k.x, k.gy), k.gy - 120); },
  benchU(n) { const t0 = performance.now(); for (let i = 0; i < n; i++) updateAll(1 / 60); return (performance.now() - t0) / n; },
  benchR(n) { const t0 = performance.now(); for (let i = 0; i < n; i++) render(); return (performance.now() - t0) / n; },
  bench(n) {
    const t0 = performance.now();
    for (let i = 0; i < n; i++) { updateAll(1 / 60); render(); }
    return (performance.now() - t0) / n;
  },
});
window.__a16 = HOOK;
})();
