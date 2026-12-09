'use strict';
// 共通ユーティリティ
const U = (() => {
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const rand = (a = 0, b = 1) => a + Math.random() * (b - a);
  const randi = (a, b) => Math.floor(rand(a, b + 1));
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const easeOut = (t) => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
  const easeInOut = (t) => { t = clamp(t, 0, 1); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
  const smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

  function hexToRgb(h) {
    h = h.replace('#', '');
    if (h.length === 3) h = h.split('').map((c) => c + c).join('');
    const n = parseInt(h, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  const rgba = (r, g, b, a = 1) => `rgba(${r | 0},${g | 0},${b | 0},${a})`;
  // amt > 0 明るく、amt < 0 暗く
  function shade(hex, amt, a = 1) {
    const [r, g, b] = hexToRgb(hex);
    if (amt >= 0) return rgba(r + (255 - r) * amt, g + (255 - g) * amt, b + (255 - b) * amt, a);
    const k = 1 + amt;
    return rgba(r * k, g * k, b * k, a);
  }
  function mix(h1, h2, t, a = 1) {
    const A = hexToRgb(h1), B = hexToRgb(h2);
    return rgba(lerp(A[0], B[0], t), lerp(A[1], B[1], t), lerp(A[2], B[2], t), a);
  }
  function hsl(h, s, l, a = 1) { return `hsla(${h},${s}%,${l}%,${a})`; }

  // シード付き乱数
  function seeded(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // ぐにゃっとした塊の輪郭
  function blobPath(ctx, cx, cy, r, lobes = 9, irr = 0.3, rnd = Math.random, sy = 1) {
    const pts = [];
    const rot = rnd() * TAU;
    for (let i = 0; i < lobes; i++) {
      const a = rot + (i / lobes) * TAU;
      const rr = r * (1 + irr * (rnd() * 2 - 1));
      pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * sy]);
    }
    ctx.beginPath();
    const m0 = [(pts[0][0] + pts[lobes - 1][0]) / 2, (pts[0][1] + pts[lobes - 1][1]) / 2];
    ctx.moveTo(m0[0], m0[1]);
    for (let i = 0; i < lobes; i++) {
      const p = pts[i], q = pts[(i + 1) % lobes];
      ctx.quadraticCurveTo(p[0], p[1], (p[0] + q[0]) / 2, (p[1] + q[1]) / 2);
    }
    ctx.closePath();
  }

  function makeCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w));
    c.height = Math.max(1, Math.round(h));
    return c;
  }

  function roundRect(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  // 値のゆらぎ（なめらかなノイズ）
  function wobble(t, seed) {
    return (Math.sin(t * 1.0 + seed) * 0.5 + Math.sin(t * 2.3 + seed * 1.7) * 0.3 + Math.sin(t * 4.1 + seed * 0.3) * 0.2);
  }

  return { TAU, clamp, lerp, rand, randi, pick, easeOut, easeInOut, smooth, hexToRgb, rgba, shade, mix, hsl, seeded, blobPath, makeCanvas, roundRect, wobble };
})();
