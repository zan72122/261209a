// 水鉄砲ジェット — 共通の小道具
'use strict';
window.A02 = window.A02 || {};
(function (A) {
  const U = {};
  U.clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  U.lerp = (a, b, t) => a + (b - a) * t;
  U.smooth = (a, b, v) => { const t = U.clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  U.rand = (a, b) => a + Math.random() * (b - a);
  U.hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
  U.hash2 = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
  U.angDiff = (a, b) => { let d = b - a; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; };
  U.len = (x, y) => Math.sqrt(x * x + y * y);
  // なめらかな値ノイズ（CPU用・軽い）
  U.vnoise = (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y);
    const xf = x - xi, yf = y - yi;
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    const a = U.hash2(xi, yi), b = U.hash2(xi + 1, yi), c = U.hash2(xi, yi + 1), d = U.hash2(xi + 1, yi + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
  // 臨界減衰ばね（カメラなど）
  U.spring = (cur, vel, target, k, dt) => {
    const w = k, x = cur - target;
    const exp = Math.exp(-w * dt);
    const nx = (x + (vel + w * x) * dt) * exp;
    const nv = (vel - w * (vel + w * x) * dt) * exp;
    return [target + nx, nv];
  };
  U.rgba = (r, g, b, a) => 'rgba(' + (r | 0) + ',' + (g | 0) + ',' + (b | 0) + ',' + a + ')';
  A.U = U;
})(window.A02);
