'use strict';
// ---- 共通ユーティリティとグローバル状態 ----
const U = {
  clamp: (v, a, b) => (v < a ? a : v > b ? b : v),
  lerp: (a, b, t) => a + (b - a) * t,
  ease(t) { t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * (3 - 2 * t); },
  rand: (a, b) => a + Math.random() * (b - a),
  gauss() { return (Math.random() + Math.random() + Math.random() - 1.5) / 1.5; },
  pick: (arr) => arr[(Math.random() * arr.length) | 0],
  mix: (c1, c2, t) => [c1[0] + (c2[0] - c1[0]) * t, c1[1] + (c2[1] - c1[1]) * t, c1[2] + (c2[2] - c1[2]) * t],
  mul: (c, k) => [c[0] * k, c[1] * k, c[2] * k],
  rgba(c, a = 1, k = 1) {
    const r = Math.max(0, Math.min(255, Math.round(c[0] * k)));
    const g = Math.max(0, Math.min(255, Math.round(c[1] * k)));
    const b = Math.max(0, Math.min(255, Math.round(c[2] * k)));
    return `rgba(${r},${g},${b},${a})`;
  },
  approach: (cur, target, rate, dt) => cur + (target - cur) * (1 - Math.exp(-rate * dt)),
  dist: (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by),
  mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  },
  canvas(w, h) {
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h));
    return [c, c.getContext('2d')];
  },
  // 立体感のある横方向グラデーション（左上から光）
  limbGrad(ctx, x0, x1, base, lit = 1) {
    const g = ctx.createLinearGradient(x0, 0, x1, 0);
    g.addColorStop(0, U.rgba(base, 1, 1.0 + 0.10 * lit));
    g.addColorStop(0.35, U.rgba(base, 1, 1.0 + 0.04 * lit));
    g.addColorStop(0.75, U.rgba(base, 1, 0.93));
    g.addColorStop(1, U.rgba(base, 1, 0.80));
    return g;
  },
};

// ゲーム全体の状態（ワールド座標は 1600 x 1000 を基準）
const G = {
  W: 0, H: 0, dpr: 1, s: 1, ox: 0, oy: 0,
  vx0: 0, vx1: 1600, vy0: 0, vy1: 1000,
  t: 0, dt: 0,
  sun: 0,            // 0 = くもり, 1 = 晴れ
  sunEdge: 1500,     // 雲の影の境界（ワールドy）。これより手前（下）が日なた
  changed: false,    // 大きな変化（太陽が出る）が起きたか
  kids: [],
  lookUp: 0,         // みんなが空（虹）を見上げる度合い
};
G.lit = (y) => U.clamp((y - G.sunEdge) / 260 + 0.5, 0, 1);
G.toWorld = (px, py) => [(px - G.ox) / G.s, (py - G.oy) / G.s];
G.worldTransform = (ctx) => ctx.setTransform(G.dpr * G.s, 0, 0, G.dpr * G.s, G.dpr * G.ox, G.dpr * G.oy);
// 奥行き（足元のy）から大きさを決める
G.depthScale = (y) => U.clamp(U.lerp(0.5, 1.0, (y - 560) / 320), 0.45, 1.06);
