// a10 — 共通の道具（数学・乱数・ノイズ・色）
'use strict';
window.A = window.A || {};

(function (A) {
  const U = {};

  U.clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  U.lerp = (a, b, t) => a + (b - a) * t;
  U.smooth = (t) => { t = U.clamp(t, 0, 1); return t * t * (3 - 2 * t); };
  U.sstep = (a, b, v) => U.smooth((v - a) / (b - a));
  U.easeOut = (t) => 1 - Math.pow(1 - U.clamp(t, 0, 1), 3);
  U.easeInOut = (t) => { t = U.clamp(t, 0, 1); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
  U.damp = (cur, target, rate, dt) => cur + (target - cur) * (1 - Math.exp(-rate * dt));
  U.TAU = Math.PI * 2;

  // 3次元ベクトル（小さなオブジェクト）
  U.v3 = (x, y, z) => ({ x, y, z });
  U.add = (a, b) => ({ x: a.x + b.x, y: a.y + b.y, z: a.z + b.z });
  U.sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
  U.mul = (a, s) => ({ x: a.x * s, y: a.y * s, z: a.z * s });
  U.dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;
  U.len = (a) => Math.sqrt(a.x * a.x + a.y * a.y + a.z * a.z);
  U.norm = (a) => { const l = U.len(a) || 1; return { x: a.x / l, y: a.y / l, z: a.z / l }; };
  U.cross = (a, b) => ({ x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x });
  U.dist = (a, b) => Math.sqrt((a.x - b.x) ** 2 + (a.y - b.y) ** 2 + (a.z - b.z) ** 2);

  // 乱数（シード付き）
  U.rng = function (seed) {
    let s = seed >>> 0;
    return function () {
      s = (s + 0x6D2B79F5) >>> 0;
      let t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
  const R = U.rng(1207);
  U.rand = (a = 0, b = 1) => a + (b - a) * Math.random();
  U.srand = (a = 0, b = 1) => a + (b - a) * R();
  U.pick = (arr) => arr[(Math.random() * arr.length) | 0];

  // 値ノイズ
  const P = new Uint8Array(512);
  (function () {
    const r = U.rng(99);
    const p = [];
    for (let i = 0; i < 256; i++) p.push(i);
    for (let i = 255; i > 0; i--) { const j = (r() * (i + 1)) | 0; const t = p[i]; p[i] = p[j]; p[j] = t; }
    for (let i = 0; i < 512; i++) P[i] = p[i & 255];
  })();
  const hash2 = (x, y) => P[(P[x & 255] + y) & 511] / 255;
  U.noise2 = function (x, y) {
    const xi = Math.floor(x), yi = Math.floor(y);
    const xf = x - xi, yf = y - yi;
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    const a = hash2(xi, yi), b = hash2(xi + 1, yi), c = hash2(xi, yi + 1), d = hash2(xi + 1, yi + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
  U.fbm2 = function (x, y, oct = 4) {
    let s = 0, amp = 0.5, f = 1, n = 0;
    for (let i = 0; i < oct; i++) { s += amp * U.noise2(x * f, y * f); n += amp; amp *= 0.5; f *= 2.03; }
    return s / n;
  };
  // ゆっくりした揺らぎ（-1..1）
  U.wobble = (t, seed) => Math.sin(t * 1.13 + seed) * 0.5 + Math.sin(t * 0.71 + seed * 2.3) * 0.3 + Math.sin(t * 2.37 + seed * 0.7) * 0.2;

  U.rgba = (r, g, b, a) => `rgba(${r | 0},${g | 0},${b | 0},${a})`;
  U.mixc = (c1, c2, t) => [c1[0] + (c2[0] - c1[0]) * t, c1[1] + (c2[1] - c1[1]) * t, c1[2] + (c2[2] - c1[2]) * t];

  U.canvas = function (w, h) {
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.ceil(w));
    c.height = Math.max(1, Math.ceil(h));
    return c;
  };

  // ぼかした影を描く（Safari でも動くよう shadowBlur を使う）
  U.blurFill = function (ctx, pathFn, color, blur) {
    ctx.save();
    const m = ctx.getTransform();
    const sc = Math.hypot(m.a, m.b) || 1;
    ctx.shadowColor = color;
    ctx.shadowBlur = blur * sc;
    ctx.shadowOffsetX = 20000 * sc;
    ctx.shadowOffsetY = 0;
    ctx.translate(-20000 / (m.a / sc), 0);
    ctx.fillStyle = '#000';
    ctx.beginPath();
    pathFn(ctx);
    ctx.fill();
    ctx.restore();
  };

  A.U = U;
})(window.A);
