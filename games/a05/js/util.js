'use strict';
// 共通ヘルパー（数学・乱数・ノイズ・色）
(function () {
  const G = (window.G = {});
  G.TAU = Math.PI * 2;
  G.clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  G.lerp = (a, b, t) => a + (b - a) * t;
  G.smooth = (t) => { t = G.clamp(t, 0, 1); return t * t * (3 - 2 * t); };
  G.easeOut = (t) => { t = G.clamp(t, 0, 1); return 1 - (1 - t) * (1 - t) * (1 - t); };
  G.easeInOut = (t) => { t = G.clamp(t, 0, 1); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
  G.rand = (a, b) => a + (b - a) * Math.random();

  // 再現可能な乱数（テクスチャ生成用）
  G.rng = function (seed) {
    let s = (seed >>> 0) || 1;
    return function () {
      s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0;
      return s / 4294967296;
    };
  };

  // 1次元バリューノイズ
  const perm = new Float32Array(1024);
  { const r = G.rng(99); for (let i = 0; i < 1024; i++) perm[i] = r(); }
  G.noise = function (x) {
    const i = Math.floor(x), f = x - i, t = f * f * (3 - 2 * f);
    return perm[i & 1023] * (1 - t) + perm[(i + 1) & 1023] * t;
  };
  G.fbm = (x) => G.noise(x) * 0.5 + G.noise(x * 2.03 + 17.1) * 0.3 + G.noise(x * 4.1 + 41.3) * 0.2;
  // -1..1 にしたもの
  G.sn = (x) => G.fbm(x) * 2 - 1;

  // 2次元ハッシュとバリューノイズ
  G.hash2 = function (x, y) {
    let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  };
  G.vnoise2 = function (x, y) {
    const xi = Math.floor(x), yi = Math.floor(y);
    const xf = x - xi, yf = y - yi;
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    const a = G.hash2(xi, yi), b = G.hash2(xi + 1, yi);
    const c = G.hash2(xi, yi + 1), d = G.hash2(xi + 1, yi + 1);
    return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v;
  };

  G.mkCanvas = function (w, h) {
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.ceil(w));
    c.height = Math.max(1, Math.ceil(h));
    return c;
  };

  // 色は [r,g,b] の配列で扱う
  G.hex = function (h) {
    h = h.replace('#', '');
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
  };
  G.col = function (c, f, a) {
    f = f === undefined ? 1 : f;
    a = a === undefined ? 1 : a;
    let r = c[0] * f, g = c[1] * f, b = c[2] * f;
    if (f > 1) { // 明るくする時は白へ寄せる
      const k = Math.min(1, f - 1);
      r = c[0] + (255 - c[0]) * k; g = c[1] + (255 - c[1]) * k; b = c[2] + (255 - c[2]) * k;
    }
    return 'rgba(' + (G.clamp(r, 0, 255) | 0) + ',' + (G.clamp(g, 0, 255) | 0) + ',' + (G.clamp(b, 0, 255) | 0) + ',' + a + ')';
  };
  G.mix = (c1, c2, t) => [G.lerp(c1[0], c2[0], t), G.lerp(c1[1], c2[1], t), G.lerp(c1[2], c2[2], t)];

  // 2次ベジェ
  G.qb = function (a, b, c, t) {
    const m = 1 - t;
    return { x: m * m * a.x + 2 * m * t * b.x + t * t * c.x, y: m * m * a.y + 2 * m * t * b.y + t * t * c.y };
  };
  G.qbd = function (a, b, c, t) {
    return { x: 2 * (1 - t) * (b.x - a.x) + 2 * t * (c.x - b.x), y: 2 * (1 - t) * (b.y - a.y) + 2 * t * (c.y - b.y) };
  };

  // 柔らかい円（ふちがぼけた丸）
  G.softDot = function (ctx, x, y, r, color, alpha, hard) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    const h = hard === undefined ? 0.35 : hard;
    g.addColorStop(0, G.col(color, 1, alpha));
    g.addColorStop(h, G.col(color, 1, alpha * 0.85));
    g.addColorStop(1, G.col(color, 1, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, G.TAU);
    ctx.fill();
  };

  // 状態（main.js で中身を入れる）
  G.S = {};
  G.L = {};
})();
