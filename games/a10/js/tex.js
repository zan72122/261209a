// a10 — 手続き生成テクスチャ（木目、しっくい、シャボン膜の色、綿毛のかさ）
'use strict';
(function (A) {
  const U = A.U;
  const T = {};

  // ---- テーブル天板（明るいオーク材、板は左右方向）----
  // 横 = x（-0.8..0.8 m）、縦 = z（0..0.9 m）
  T.wood = function () {
    const W = 1024, H = 640;
    const c = U.canvas(W, H), g = c.getContext('2d');
    const img = g.createImageData(W, H), d = img.data;
    const boards = [0, 0.27, 0.52, 0.76, 1.0]; // 板の継ぎ目（z 方向の割合）
    const tones = [[206, 164, 114], [214, 172, 120], [200, 158, 108], [210, 168, 117]];
    for (let y = 0; y < H; y++) {
      const v = y / H;
      let bi = 0;
      while (bi < boards.length - 2 && v > boards[bi + 1]) bi++;
      const b0 = boards[bi], b1 = boards[bi + 1];
      const lv = (v - b0) / (b1 - b0);
      const tone = tones[bi];
      const seed = bi * 37.1;
      for (let x = 0; x < W; x++) {
        const u = x / W;
        // 年輪：板の中心線からの距離がゆがんだ縞になる
        const warp = U.fbm2(u * 3 + seed, lv * 2 + seed, 3) * 1.6 + U.noise2(u * 14 + seed, lv * 5) * 0.15;
        const ring = Math.sin((lv * 9 + warp * 5 + Math.sin(u * 2.2 + seed) * 0.8) * Math.PI * 2);
        const fine = U.noise2(u * 380 + seed, lv * 22) * 0.5 + U.noise2(u * 900, lv * 60 + seed) * 0.5;
        const late = Math.pow(Math.abs(ring), 6);
        let r = tone[0], gg = tone[1], bb = tone[2];
        const dk = late * 26 + (fine - 0.5) * 14 + (U.fbm2(u * 1.4 + seed, lv * 0.8, 2) - 0.5) * 20;
        r -= dk; gg -= dk * 1.05; bb -= dk * 1.1;
        // 板の継ぎ目の細い影
        const edge = Math.min(v - b0, b1 - v) * H;
        if (bi > 0 || v - b0 > 0.01) {
          if (edge < 2.2) { const k = 1 - edge / 2.2; r -= 60 * k; gg -= 55 * k; bb -= 48 * k; }
        }
        const i = (y * W + x) * 4;
        d[i] = U.clamp(r, 0, 255); d[i + 1] = U.clamp(gg, 0, 255); d[i + 2] = U.clamp(bb, 0, 255); d[i + 3] = 255;
      }
    }
    g.putImageData(img, 0, 0);
    return c;
  };

  // ---- しっくい壁（ほんのり温かい白）----
  T.wall = function () {
    const W = 256, H = 256;
    const c = U.canvas(W, H), g = c.getContext('2d');
    const img = g.createImageData(W, H), d = img.data;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const n = U.fbm2(x / 18, y / 18, 4) * 0.6 + U.noise2(x / 2.5, y / 2.5) * 0.4;
      const v = 236 + (n - 0.5) * 16;
      const i = (y * W + x) * 4;
      d[i] = v; d[i + 1] = v - 5; d[i + 2] = v - 13; d[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    return c;
  };

  // ---- 薄膜干渉の色（膜の厚さ nm → RGB）----
  function wl2rgb(w) {
    let r = 0, g = 0, b = 0;
    if (w < 440) { r = -(w - 440) / 60; b = 1; }
    else if (w < 490) { g = (w - 440) / 50; b = 1; }
    else if (w < 510) { g = 1; b = -(w - 510) / 20; }
    else if (w < 580) { r = (w - 510) / 70; g = 1; }
    else if (w < 645) { r = 1; g = -(w - 645) / 65; }
    else { r = 1; }
    let f = 1;
    if (w < 420) f = 0.3 + 0.7 * (w - 380) / 40;
    else if (w > 700) f = 0.3 + 0.7 * (780 - w) / 80;
    return [r * f, g * f, b * f];
  }
  T.filmLUT = (function () {
    const N = 512, maxT = 1100;
    const lut = new Float32Array(N * 3);
    const n = 1.33;
    let sum = [0, 0, 0];
    for (let w = 400; w <= 700; w += 6) { const c = wl2rgb(w); sum[0] += c[0]; sum[1] += c[1]; sum[2] += c[2]; }
    for (let i = 0; i < N; i++) {
      const t = (i / (N - 1)) * maxT;
      let r = 0, g = 0, b = 0;
      for (let w = 400; w <= 700; w += 6) {
        const ph = (4 * Math.PI * n * t) / w + Math.PI;
        const I = 0.5 - 0.5 * Math.cos(ph);
        const c = wl2rgb(w);
        r += c[0] * I; g += c[1] * I; b += c[2] * I;
      }
      r /= sum[0] * 0.5; g /= sum[1] * 0.5; b /= sum[2] * 0.5;
      // 彩度を少しだけ上げる
      const m = (r + g + b) / 3;
      lut[i * 3] = U.clamp(m + (r - m) * 1.5, 0, 1.4);
      lut[i * 3 + 1] = U.clamp(m + (g - m) * 1.5, 0, 1.4);
      lut[i * 3 + 2] = U.clamp(m + (b - m) * 1.5, 0, 1.4);
    }
    return { lut, N, maxT };
  })();
  T.film = function (thick, out) {
    const L = T.filmLUT;
    let i = (thick / L.maxT) * (L.N - 1);
    i = U.clamp(i, 0, L.N - 1) | 0;
    out[0] = L.lut[i * 3]; out[1] = L.lut[i * 3 + 1]; out[2] = L.lut[i * 3 + 2];
    return out;
  };

  // 周期的なノイズ（シャボン膜の流れに使う）
  T.noiseGrid = (function () {
    const N = 128;
    const a = new Float32Array(N * N);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      // タイル状につながるように4つ混ぜる
      const u = x / N, v = y / N;
      const f = (xx, yy) => U.fbm2(xx * 6, yy * 6, 4);
      const n = f(u, v) * (1 - u) * (1 - v) + f(u - 1, v) * u * (1 - v) + f(u, v - 1) * (1 - u) * v + f(u - 1, v - 1) * u * v;
      a[y * N + x] = n;
    }
    // 正規化
    let mn = 1, mx = 0;
    for (let i = 0; i < a.length; i++) { mn = Math.min(mn, a[i]); mx = Math.max(mx, a[i]); }
    for (let i = 0; i < a.length; i++) a[i] = (a[i] - mn) / (mx - mn);
    return { a, N };
  })();
  T.ng = function (x, y) {
    const G = T.noiseGrid, N = G.N;
    x = ((x % 1) + 1) % 1 * N; y = ((y % 1) + 1) % 1 * N;
    const xi = x | 0, yi = y | 0, xf = x - xi, yf = y - yi;
    const x1 = (xi + 1) % N, y1 = (yi + 1) % N;
    const a = G.a[yi * N + xi], b = G.a[yi * N + x1], c = G.a[y1 * N + xi], d = G.a[y1 * N + x1];
    return a + (b - a) * xf + (c - a) * yf + (a - b - c + d) * xf * yf;
  };

  // ---- シャボン玉の絵（球）を描く。big=大きいものは毎フレーム ----
  // ctx に (0,0)-(S,S) で描く。t=時間, seed=個体差, sun=逆光の強さ
  const tmpc = [0, 0, 0];
  T.bubbleImage = function (S, t, seed, opts) {
    opts = opts || {};
    const c = opts.canvas || U.canvas(S, S);
    if (c.width !== S) { c.width = S; c.height = S; }
    const g = c.getContext('2d');
    const img = g.createImageData(S, S), d = img.data;
    const R = S / 2 - 1;
    const rot = t * 0.03 + seed;
    const cr = Math.cos(rot), sr = Math.sin(rot);
    const base = opts.base || 520, amp = opts.amp || 300;
    const flow = t * 0.02;
    for (let y = 0; y < S; y++) {
      const ny = (y + 0.5 - S / 2) / R;
      for (let x = 0; x < S; x++) {
        const nx = (x + 0.5 - S / 2) / R;
        const r2 = nx * nx + ny * ny;
        if (r2 > 1) continue;
        const nz = Math.sqrt(1 - r2);
        // 球の表面の座標（なめらかな大きいうず）
        const ux = nx * cr - ny * sr, uy = nx * sr + ny * cr;
        const w1 = T.ng(ux * 0.16 + flow + seed * 0.13, uy * 0.16 - flow * 0.7);
        const w2 = T.ng(uy * 0.22 - flow * 0.9 + 0.5, ux * 0.22 + seed * 0.2);
        // 重力で下が厚い（横じまになる）＋うずでゆがむ
        const yy = ny + (w1 - 0.5) * 0.9 + (w2 - 0.5) * 0.5;
        let th = base + yy * amp;
        // てっぺんはとても薄い（色がぬける）
        th -= Math.max(0, -ny - 0.6) * 500;
        T.film(Math.max(60, th), tmpc);
        const edge = 1 - nz;
        const fres = 0.05 + 0.95 * Math.pow(edge, 3);
        let a = 0.07 + fres * 0.8;
        let r = tmpc[0], gg = tmpc[1], b = tmpc[2];
        // 中ほどは色をやわらげる
        const k0 = 0.55 + 0.45 * Math.min(1, edge * 2.2);
        r = 1 - (1 - r) * k0; gg = 1 - (1 - gg) * k0; b = 1 - (1 - b) * k0;
        // ふちの明るい輪（逆光）
        const rim = Math.pow(edge, 8);
        r += rim * 0.5; gg += rim * 0.5; b += rim * 0.55;
        // 窓の映り込み（左上の四角いハイライト）
        const hx = nx + 0.36, hy = ny + 0.42;
        if (hx > -0.15 && hx < 0.15 && hy > -0.19 && hy < 0.19) {
          const ex = 1 - Math.abs(hx) / 0.15, ey = 1 - Math.abs(hy) / 0.19;
          const bar = (Math.abs(hx) < 0.011 || Math.abs(hy) < 0.011) ? 0.3 : 1;
          const k = Math.min(1, Math.min(ex, ey) * 6) * bar * 0.92;
          r += k; gg += k; b += k; a = Math.max(a, k * 0.9);
        }
        // 右下の小さな映り込み
        const lx = nx - 0.46, ly = ny - 0.52;
        const ld = lx * lx * 1.6 + ly * ly;
        if (ld < 0.01) { const k = (1 - ld / 0.01) * 0.55; r += k; gg += k; b += k; a = Math.max(a, k * 0.6); }
        const i = (y * S + x) * 4;
        const edgeA = U.clamp((1 - Math.sqrt(r2)) * R * 1.2, 0, 1);
        d[i] = U.clamp(r * 255, 0, 255);
        d[i + 1] = U.clamp(gg * 255, 0, 255);
        d[i + 2] = U.clamp(b * 255, 0, 255);
        d[i + 3] = U.clamp(a * 255 * edgeA * (opts.alpha || 1), 0, 255);
      }
    }
    g.putImageData(img, 0, 0);
    return c;
  };

  // 小さなシャボン玉用：時間で少しずつ変わる絵を何枚か先に作る
  T.smallBubbles = function () {
    const frames = [];
    for (let i = 0; i < 20; i++) frames.push(T.bubbleImage(96, i * 9.0, 3.1, { base: 480, amp: 360 }));
    return frames;
  };

  // ---- たんぽぽの綿毛の「かさ」（冠毛）----
  T.pappus = function () {
    const S = 64;
    const c = U.canvas(S, S), g = c.getContext('2d');
    const cx = S / 2, cy = S / 2;
    const glow = g.createRadialGradient(cx, cy, 0, cx, cy, S / 2);
    glow.addColorStop(0, 'rgba(255,255,255,0.35)');
    glow.addColorStop(0.3, 'rgba(255,255,255,0.10)');
    glow.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = glow;
    g.fillRect(0, 0, S, S);
    const r = U.rng(5);
    g.lineCap = 'round';
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * U.TAU + r() * 0.12;
      const L = S * (0.40 + r() * 0.08);
      g.strokeStyle = `rgba(255,255,255,${0.45 + r() * 0.4})`;
      g.lineWidth = 0.7 + r() * 0.4;
      g.beginPath();
      g.moveTo(cx, cy);
      const mx = cx + Math.cos(a) * L * 0.5, my = cy + Math.sin(a) * L * 0.5 - 1.2;
      g.quadraticCurveTo(mx, my, cx + Math.cos(a) * L, cy + Math.sin(a) * L);
      g.stroke();
    }
    g.fillStyle = 'rgba(255,255,255,0.9)';
    g.beginPath(); g.arc(cx, cy, 1.4, 0, U.TAU); g.fill();
    return c;
  };

  // ---- 光の丸いぼかし ----
  T.glow = function (rgb) {
    const S = 64;
    const c = U.canvas(S, S), g = c.getContext('2d');
    const gr = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
    gr.addColorStop(0, `rgba(${rgb},1)`);
    gr.addColorStop(0.4, `rgba(${rgb},0.35)`);
    gr.addColorStop(1, `rgba(${rgb},0)`);
    g.fillStyle = gr;
    g.fillRect(0, 0, S, S);
    return c;
  };

  // ---- 木もれ日（葉の影のまだら）----
  T.dapple = function () {
    const W = 256, H = 256;
    const c = U.canvas(W, H), g = c.getContext('2d');
    const img = g.createImageData(W, H), d = img.data;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const u = x / W, v = y / H;
      const f = (xx, yy) => U.fbm2(xx * 5, yy * 5, 4);
      const n = f(u, v) * (1 - u) * (1 - v) + f(u - 1, v) * u * (1 - v) + f(u, v - 1) * (1 - u) * v + f(u - 1, v - 1) * u * v;
      const k = U.sstep(0.47, 0.58, n); // 1 = 葉の影
      const i = (y * W + x) * 4;
      d[i] = 0; d[i + 1] = 0; d[i + 2] = 0; d[i + 3] = k * 255;
    }
    g.putImageData(img, 0, 0);
    return c;
  };

  A.T = T;
})(window.A);
