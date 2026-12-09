'use strict';
// ---- 共通ユーティリティ ----
const VW = 1000, VH = 800;          // 仮想座標の基準サイズ
const FLOOR_Y = 560;                // 壁と床の境目
const CEIL_Y = -90;                 // 天井の境目
const TAU = Math.PI * 2;
const G = { W: 0, H: 0, dpr: 1, s: 1, ox: 0, oy: 0, x0: 0, y0: 0, x1: VW, y1: VH, t: 0, dt: 0, bg: null };

const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const easeOut = t => { t = clamp(t, 0, 1); return 1 - Math.pow(1 - t, 3); };
const easeOutBack = t => {
  t = clamp(t, 0, 1); const c1 = 1.70158, c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
};

function mkCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h));
  return c;
}

// 再現性のある乱数
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0; let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function hash2(a, b) { const s = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return s - Math.floor(s); }
function noise1(x) {
  const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f);
  return lerp(hash2(i, 0.5), hash2(i + 1, 0.5), u);
}

function rrect(c, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}
// 先細りカプセル（腕など）
function capsule(c, x1, y1, x2, y2, r1, r2) {
  const a = Math.atan2(y2 - y1, x2 - x1);
  c.beginPath();
  c.arc(x1, y1, r1, a + Math.PI / 2, a + Math.PI * 1.5);
  c.arc(x2, y2, r2, a - Math.PI / 2, a + Math.PI / 2);
  c.closePath();
}
function ellipse(c, x, y, rx, ry, rot = 0) { c.beginPath(); c.ellipse(x, y, Math.max(0.01, rx), Math.max(0.01, ry), rot, 0, TAU); }
function circle(c, x, y, r) { c.beginPath(); c.arc(x, y, Math.max(0.01, r), 0, TAU); }

function chromeGrad(c, x0, y0, x1, y1) {
  const g = c.createLinearGradient(x0, y0, x1, y1);
  g.addColorStop(0, '#7b838a'); g.addColorStop(0.25, '#f7f9fa'); g.addColorStop(0.5, '#a8afb5');
  g.addColorStop(0.75, '#e8ebed'); g.addColorStop(1, '#858d94');
  return g;
}
function softBlob(c, x, y, r, col0, col1) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, col0); g.addColorStop(1, col1);
  c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2);
}
