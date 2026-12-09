/* a14 たいこポンッと豆はこび — 舞台（和室の畳・障子、太鼓、お皿） */
(function () {
  'use strict';
  const TAU = Math.PI * 2;
  const SIN = 0.55, COS = Math.sqrt(1 - SIN * SIN);
  const S = {
    TAU: TAU, SIN: SIN, COS: COS,
    H: 1.05,        // 太鼓の皮の高さ（皮の半径 = 1）
    BR: 0.066,      // 豆の半径
    MARK_R: 0.17,   // シールの当たり半径
    sc: 100, ox: 0, oy: 0, W: 0, Hp: 0, dpr: 1, L: {}
  };

  // 斜め上から見下ろす平行投影
  S.P = function (x, y, z) { return [S.ox + x * S.sc, S.oy + (z * SIN - y * COS) * S.sc]; };
  S.depth = function (x, y, z) { return z * COS + y * SIN; };
  S.toHead = function (sx, sy) {
    const x = (sx - S.ox) / S.sc, v = (sy - S.oy) / S.sc;
    return [x, (v + S.H * COS) / SIN];
  };
  S.drumR = function (y) {
    const u = Math.max(0, Math.min(1, y / S.H));
    return 1 + 0.075 * Math.sin(Math.PI * u);
  };

  let seed = 1;
  function srand(s) { seed = s; }
  function sr() { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }
  function norm(x, z) { const d = Math.hypot(x, z) || 1; return [x / d, z / d]; }
  function makeCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h));
    return c;
  }

  S.layout = function (W, Hp, dpr) {
    S.W = W; S.Hp = Hp; S.dpr = dpr;
    const L = S.L, land = W >= Hp * 1.05;
    L.land = land;
    if (land) {
      L.plate = { x: 2.05, z: 0.35 };
      const m = norm(0.97, 0.22); L.mark = { x: m[0] * 0.72, z: m[1] * 0.72 };
      L.masu0 = { x: -0.45, z: -0.4 };
      L.masuFloor = { x: -1.55, z: -0.35 };
      L.beans0 = [[-0.62, 0.28], [-0.2, 0.52], [0.02, -0.4]];
      L.home = { x: 0.35, z: 0.05 };
    } else {
      L.plate = { x: 0.3, z: 2.05 };
      const m = norm(0.2, 1); L.mark = { x: m[0] * 0.72, z: m[1] * 0.72 };
      L.masu0 = { x: -0.35, z: -0.48 };
      L.masuFloor = { x: -1.0, z: 1.5 };
      L.beans0 = [[-0.55, 0.1], [0.45, -0.3], [0.05, -0.05]];
      L.home = { x: 0.3, z: 0.0 };
    }
    // 画面に収める
    let umin = 1e9, umax = -1e9, vmin = 1e9, vmax = -1e9;
    function add(x, y, z) {
      const u = x, v = z * SIN - y * COS;
      if (u < umin) umin = u; if (u > umax) umax = u;
      if (v < vmin) vmin = v; if (v > vmax) vmax = v;
    }
    for (let a = 0; a < TAU; a += TAU / 24) {
      add(Math.cos(a), S.H, Math.sin(a));
      add(Math.cos(a) * 1.075, S.H * 0.5, Math.sin(a));
      add(Math.cos(a), 0, Math.sin(a));
    }
    add(0, S.H + 0.75, -0.9);
    const p = L.plate;
    add(p.x - 0.6, 0, p.z); add(p.x + 0.6, 0, p.z); add(p.x, 0, p.z - 0.6); add(p.x, 0, p.z + 0.62);
    const f = L.masuFloor;
    add(f.x - 0.26, 0, f.z); add(f.x + 0.26, 0.45, f.z + 0.6); add(f.x - 0.26, 0.45, f.z);
    const bw = umax - umin, bh = vmax - vmin;
    S.sc = Math.min(W * 0.9 / bw, Hp * 0.82 / bh);
    S.ox = W / 2 - (umin + umax) / 2 * S.sc;
    S.oy = Hp * (land ? 0.55 : 0.53) - (vmin + vmax) / 2 * S.sc;
    const headTop = S.P(0, S.H, -1)[1];
    S.wallBase = Math.min(headTop - 0.15 * S.sc, Math.max(Hp * 0.12, S.oy - 1.75 * S.sc));
    S.wallBase = Math.max(Hp * 0.06, S.wallBase);
    S.build();
  };

  /* ---------- 背景（静止部分はまとめて1枚に焼き込む） ---------- */
  S.build = function () {
    const d = S.dpr;
    const bg = makeCanvas(S.W * d, S.Hp * d);
    const g = bg.getContext('2d');
    g.setTransform(d, 0, 0, d, 0, 0);
    drawShoji(g);
    drawFloor(g);
    drawDrumShadow(g);
    drawDrum(g);
    drawPlate(g);
    S.bg = bg;
    S.leaf = makeLeaves();
    initMotes();
  };

  function bar(g, x, y, w, h, vertical) {
    const gr = vertical ? g.createLinearGradient(x, 0, x + w, 0) : g.createLinearGradient(0, y, 0, y + h);
    gr.addColorStop(0, '#b39469'); gr.addColorStop(0.3, '#dcc59d');
    gr.addColorStop(0.7, '#cfb588'); gr.addColorStop(1, '#9c7d54');
    g.fillStyle = 'rgba(110,90,60,0.12)';
    if (vertical) g.fillRect(x + w, y, Math.max(1.5, w * 0.6), h);
    else g.fillRect(x, y + h, w, Math.max(1.5, h * 0.6));
    g.fillStyle = gr; g.fillRect(x, y, w, h);
  }

  function drawShoji(g) {
    const W = S.W, Hp = S.Hp, wb = S.wallBase;
    const rail = Math.max(6, Hp * 0.018);
    const bot = wb - rail;
    S.shojiBot = bot;
    let gr = g.createLinearGradient(0, 0, 0, bot);
    gr.addColorStop(0, '#fcf8ee'); gr.addColorStop(1, '#eee3cb');
    g.fillStyle = gr; g.fillRect(0, 0, W, bot);
    gr = g.createLinearGradient(0, 0, W, 0);
    gr.addColorStop(0, 'rgba(255,248,226,0.6)'); gr.addColorStop(0.65, 'rgba(255,248,226,0)');
    g.fillStyle = gr; g.fillRect(0, 0, W, bot);
    // 和紙の繊維
    srand(7); g.lineWidth = 1;
    const nf = Math.min(1600, W * bot / 700);
    for (let i = 0; i < nf; i++) {
      const x = sr() * W, y = sr() * bot, l = 3 + sr() * 12, a = sr() * TAU;
      g.strokeStyle = sr() < 0.5 ? 'rgba(170,150,110,0.07)' : 'rgba(255,255,255,0.18)';
      g.beginPath(); g.moveTo(x, y);
      g.quadraticCurveTo(x + Math.cos(a) * l * 0.5 + (sr() - 0.5) * 4, y + Math.sin(a) * l * 0.5, x + Math.cos(a) * l, y + Math.sin(a) * l);
      g.stroke();
    }
    const n = W > Hp ? 4 : 2, pw = W / n;
    const fw = Math.max(5, Math.min(pw * 0.045, 16)), kw = Math.max(2, fw * 0.32);
    S.shojiFw = fw;
    const cols = 3, rowH = pw / cols * 1.2;
    const railTop = bot - fw * 1.6;
    for (let i = 0; i < n; i++) {
      const x0 = i * pw;
      for (let y = railTop - rowH; y > -rowH; y -= rowH) bar(g, x0, y - kw / 2, pw, kw, false);
      for (let c = 1; c < cols; c++) bar(g, x0 + c * pw / cols - kw / 2, 0, kw, railTop, true);
      bar(g, x0, 0, fw, bot, true);
      bar(g, x0 + pw - fw, 0, fw, bot, true);
    }
    bar(g, 0, railTop, W, fw * 1.6, false);
    // 敷居
    gr = g.createLinearGradient(0, bot, 0, wb);
    gr.addColorStop(0, '#9a7a52'); gr.addColorStop(0.4, '#7d5f3c'); gr.addColorStop(1, '#5c4329');
    g.fillStyle = gr; g.fillRect(0, bot, W, rail);
    g.fillStyle = 'rgba(255,235,200,0.35)'; g.fillRect(0, bot, W, 1.2);
  }

  function drawFloor(g) {
    const W = S.W, y0 = S.wallBase, y1 = S.Hp, fh = y1 - y0;
    const vx = W * 0.5, vy = y0 - fh * 1.5;
    const xAt = function (bx, y) { return vx + (bx - vx) * (y - vy) / (y1 - vy); };
    let gr = g.createLinearGradient(0, y0, 0, y1);
    gr.addColorStop(0, '#d6c995'); gr.addColorStop(0.45, '#c4b47a'); gr.addColorStop(1, '#a8975c');
    g.fillStyle = gr; g.fillRect(0, y0, W, fh);
    // い草の目（短辺に平行な筋が奥へすぼまる）
    const step = Math.max(4, W / 95);
    for (let bx = -W * 1.2, k = 0; bx < W * 2.2; bx += step, k++) {
      g.strokeStyle = k % 2 ? 'rgba(90,80,40,0.08)' : 'rgba(255,250,210,0.07)';
      g.lineWidth = Math.max(1, step * 0.45);
      g.beginPath(); g.moveTo(xAt(bx, y0), y0); g.lineTo(bx, y1); g.stroke();
    }
    // 細かいざらつき
    srand(3);
    const ns = Math.min(2600, W * fh / 260);
    for (let i = 0; i < ns; i++) {
      const y = y0 + sr() * fh, x = sr() * W;
      const s = (y - vy) / (y1 - vy);
      g.fillStyle = sr() < 0.5 ? 'rgba(80,70,30,0.07)' : 'rgba(255,250,215,0.08)';
      g.fillRect(x, y, 1 + s * 2.5, Math.max(0.6, s * 1.2));
    }
    // 畳のつなぎ目と縁（へり）
    const rows = [0.16, 0.72];
    const seams = [[W * 0.2], [W * 0.66], [W * 0.38]];
    let prev = y0;
    for (let r = 0; r <= rows.length; r++) {
      const yb = r < rows.length ? y0 + rows[r] * fh : y1;
      seams[r].forEach(function (bx) {
        g.strokeStyle = 'rgba(70,60,30,0.35)'; g.lineWidth = 1.2;
        g.beginPath(); g.moveTo(xAt(bx, prev), prev); g.lineTo(xAt(bx, yb), yb); g.stroke();
      });
      prev = yb;
    }
    rows.forEach(function (f) {
      const y = y0 + f * fh, s = (y - vy) / (y1 - vy);
      const th = Math.max(3, fh * 0.03 * s);
      const hg = g.createLinearGradient(0, y - th / 2, 0, y + th / 2);
      hg.addColorStop(0, '#2c281f'); hg.addColorStop(0.5, '#4a4232'); hg.addColorStop(1, '#221e17');
      g.fillStyle = hg; g.fillRect(0, y - th / 2, W, th);
      g.fillStyle = 'rgba(255,240,200,0.12)';
      for (let x = 0; x < W; x += Math.max(3, 6 * s)) g.fillRect(x, y - th / 2, 1, th);
      g.fillStyle = 'rgba(0,0,0,0.18)'; g.fillRect(0, y + th / 2, W, Math.max(1, th * 0.25));
    });
    // 壁ぎわの影と奥からの光
    gr = g.createLinearGradient(0, y0, 0, y0 + fh * 0.1);
    gr.addColorStop(0, 'rgba(50,35,15,0.38)'); gr.addColorStop(1, 'rgba(50,35,15,0)');
    g.fillStyle = gr; g.fillRect(0, y0, W, fh * 0.1);
    gr = g.createLinearGradient(0, y0, 0, y0 + fh * 0.55);
    gr.addColorStop(0, 'rgba(255,246,220,0.22)'); gr.addColorStop(1, 'rgba(255,246,220,0)');
    g.fillStyle = gr; g.fillRect(0, y0, W, fh * 0.55);
    // 手前の周辺減光
    gr = g.createRadialGradient(W / 2, y0 + fh * 0.3, fh * 0.2, W / 2, y0 + fh * 0.3, Math.max(W, fh) * 0.9);
    gr.addColorStop(0, 'rgba(40,25,10,0)'); gr.addColorStop(1, 'rgba(40,25,10,0.3)');
    g.fillStyle = gr; g.fillRect(0, y0, W, fh);
  }

  function softEllipse(g, cx, cy, rx, ry, alpha) {
    if (rx <= 0 || ry <= 0) return;
    g.save(); g.translate(cx, cy); g.scale(1, ry / rx);
    const gr = g.createRadialGradient(0, 0, 0, 0, 0, rx);
    gr.addColorStop(0, 'rgba(35,22,10,' + alpha + ')');
    gr.addColorStop(0.55, 'rgba(35,22,10,' + (alpha * 0.65) + ')');
    gr.addColorStop(1, 'rgba(35,22,10,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(0, 0, rx, 0, TAU); g.fill();
    g.restore();
  }
  S.softEllipse = softEllipse;

  function drawDrumShadow(g) {
    const sc = S.sc;
    let c = S.P(0.25, 0, 0.5); softEllipse(g, c[0], c[1], 1.5 * sc, 1.3 * sc * SIN, 0.26);
    c = S.P(0, 0, 0.04); softEllipse(g, c[0], c[1], 1.24 * sc, 1.2 * sc * SIN, 0.5);
    const p = S.L.plate;
    c = S.P(p.x + 0.1, 0, p.z + 0.14); softEllipse(g, c[0], c[1], 0.72 * sc, 0.66 * sc * SIN, 0.26);
    c = S.P(p.x, 0, p.z + 0.02); softEllipse(g, c[0], c[1], 0.5 * sc, 0.47 * sc * SIN, 0.4);
  }

  // 胴の見える面（y0〜y1 の帯）
  function bodyPath(g, y0, y1) {
    const n = 20;
    g.beginPath();
    for (let i = 0; i <= n; i++) {
      const y = y1 + (y0 - y1) * i / n, p = S.P(-S.drumR(y), y, 0);
      if (i) g.lineTo(p[0], p[1]); else g.moveTo(p[0], p[1]);
    }
    const c0 = S.P(0, y0, 0), r0 = S.drumR(y0);
    g.ellipse(c0[0], c0[1], r0 * S.sc, r0 * S.sc * SIN, 0, Math.PI, 0, true);
    for (let i = 0; i <= n; i++) {
      const y = y0 + (y1 - y0) * i / n, p = S.P(S.drumR(y), y, 0);
      g.lineTo(p[0], p[1]);
    }
    const c1 = S.P(0, y1, 0), r1 = S.drumR(y1);
    g.ellipse(c1[0], c1[1], r1 * S.sc, r1 * S.sc * SIN, 0, 0, Math.PI, false);
    g.closePath();
  }

  function drawDrum(g) {
    const sc = S.sc, H = S.H;
    const xl = S.ox - 1.08 * sc, xr = S.ox + 1.08 * sc;
    // 胴（欅の漆塗り）
    g.save();
    bodyPath(g, 0, H);
    let gr = g.createLinearGradient(xl, 0, xr, 0);
    gr.addColorStop(0, '#1c0904'); gr.addColorStop(0.12, '#4d1f0d'); gr.addColorStop(0.28, '#8e411e');
    gr.addColorStop(0.4, '#7b3517'); gr.addColorStop(0.7, '#4a1c0a'); gr.addColorStop(1, '#150602');
    g.fillStyle = gr; g.fill();
    g.clip();
    const yt = S.P(0, H, -1)[1], yb = S.P(0, 0, 1.08)[1];
    srand(11);
    for (let i = 0; i < 60; i++) {
      const a0 = 0.05 + sr() * (Math.PI - 0.1), ph = sr() * 6, amp = 0.01 + sr() * 0.03;
      g.strokeStyle = sr() < 0.6 ? 'rgba(15,4,0,0.22)' : 'rgba(255,190,140,0.07)';
      g.lineWidth = Math.max(0.6, sc * (0.002 + sr() * 0.004));
      g.beginPath();
      for (let k = 0; k <= 16; k++) {
        const y = H * k / 16, a = a0 + amp * Math.sin(y * 9 + ph), r = S.drumR(y);
        const p = S.P(r * Math.cos(a), y, r * Math.sin(a));
        if (k) g.lineTo(p[0], p[1]); else g.moveTo(p[0], p[1]);
      }
      g.stroke();
    }
    gr = g.createLinearGradient(S.ox - 0.66 * sc, 0, S.ox - 0.26 * sc, 0);
    gr.addColorStop(0, 'rgba(255,225,200,0)'); gr.addColorStop(0.5, 'rgba(255,225,200,0.2)'); gr.addColorStop(1, 'rgba(255,225,200,0)');
    g.fillStyle = gr; g.fillRect(S.ox - 0.66 * sc, yt, 0.4 * sc, yb - yt);
    gr = g.createLinearGradient(0, yt, 0, yb);
    gr.addColorStop(0, 'rgba(255,220,180,0.06)'); gr.addColorStop(0.55, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,0.4)');
    g.fillStyle = gr; g.fillRect(xl, yt, xr - xl, yb - yt);
    g.restore();
    skinBand(g, H - 0.13, H, 1, true);
    skinBand(g, 0, 0.1, 0.7, false);
    tacks(g, H - 0.093);
    tacks(g, 0.068);
    ring(g, 0.06 * Math.PI);
    ring(g, 0.94 * Math.PI);
    drawHead(g);
  }

  function skinBand(g, y0, y1, light, edgeBelow) {
    const sc = S.sc, xl = S.ox - 1.08 * sc, xr = S.ox + 1.08 * sc;
    bodyPath(g, y0, y1);
    const gr = g.createLinearGradient(xl, 0, xr, 0);
    gr.addColorStop(0, '#5e4f36'); gr.addColorStop(0.15, '#b3a078'); gr.addColorStop(0.32, '#e8d9b6');
    gr.addColorStop(0.52, '#d6c39b'); gr.addColorStop(0.8, '#9c865f'); gr.addColorStop(1, '#43372a');
    g.fillStyle = gr; g.fill();
    if (light < 1) { g.fillStyle = 'rgba(20,10,0,' + (1 - light) * 0.8 + ')'; g.fill(); }
    const yy = edgeBelow ? y0 : y1, c = S.P(0, yy, 0), r = S.drumR(yy);
    g.strokeStyle = 'rgba(40,22,8,0.55)'; g.lineWidth = Math.max(1, sc * 0.006);
    g.beginPath(); g.ellipse(c[0], c[1], r * sc, r * sc * SIN, 0, 0, Math.PI, false); g.stroke();
  }

  function tacks(g, y) {
    const sc = S.sc, r = S.drumR(y) * 1.004, n = 76, sz = sc * 0.021;
    for (let i = 0; i < n; i++) {
      const a = (i + 0.5) / n * TAU, s = Math.sin(a);
      if (s < 0.05) continue;
      const p = S.P(r * Math.cos(a), y, r * s);
      const rx = sz * (0.3 + 0.7 * s), ry = sz;
      const gr = g.createRadialGradient(p[0] - rx * 0.35, p[1] - ry * 0.4, 0, p[0], p[1], ry * 1.1);
      gr.addColorStop(0, '#d8d0c0'); gr.addColorStop(0.25, '#5e564b'); gr.addColorStop(1, '#141210');
      g.fillStyle = gr; g.beginPath(); g.ellipse(p[0], p[1], rx, ry, 0, 0, TAU); g.fill();
    }
  }

  function ring(g, a) {
    const sc = S.sc, y = S.H * 0.6, r = S.drumR(y) * 1.01;
    const p = S.P(r * Math.cos(a), y, r * Math.sin(a));
    const sz = sc * 0.05, side = Math.cos(a) > 0 ? 1 : -1;
    g.fillStyle = '#231e19';
    g.beginPath(); g.ellipse(p[0], p[1], sz * 0.35, sz * 0.5, 0, 0, TAU); g.fill();
    g.lineWidth = Math.max(1.5, sc * 0.017);
    g.strokeStyle = '#2b2520';
    g.beginPath(); g.ellipse(p[0] + side * sz * 0.25, p[1] + sz * 0.95, sz * 0.6, sz * 0.8, side * 0.25, 0, TAU); g.stroke();
    g.lineWidth = Math.max(0.8, sc * 0.006);
    g.strokeStyle = 'rgba(200,190,170,0.6)';
    g.beginPath(); g.ellipse(p[0] + side * sz * 0.25, p[1] + sz * 0.95, sz * 0.6, sz * 0.8, side * 0.25, Math.PI * 1.05, Math.PI * 1.5); g.stroke();
  }

  function drawHead(g) {
    const sc = S.sc, c = S.P(0, S.H, 0);
    g.save();
    g.translate(c[0], c[1]); g.scale(1, SIN);
    g.beginPath(); g.arc(0, 0, sc, 0, TAU);
    let gr = g.createRadialGradient(-0.25 * sc, -0.3 * sc, 0, 0, 0, 1.03 * sc);
    gr.addColorStop(0, '#f7eed9'); gr.addColorStop(0.45, '#ebddbd'); gr.addColorStop(0.85, '#dac69d'); gr.addColorStop(1, '#bca377');
    g.fillStyle = gr; g.fill();
    g.clip();
    gr = g.createRadialGradient(0.05 * sc, 0.08 * sc, 0, 0.05 * sc, 0.08 * sc, 0.45 * sc);
    gr.addColorStop(0, 'rgba(125,95,60,0.17)'); gr.addColorStop(1, 'rgba(125,95,60,0)');
    g.fillStyle = gr; g.fillRect(-sc, -sc, 2 * sc, 2 * sc);
    srand(23);
    for (let i = 0; i < 190; i++) {
      const a = sr() * TAU, rr = Math.sqrt(sr()) * sc, s = (0.015 + sr() * 0.07) * sc;
      g.fillStyle = sr() < 0.55 ? 'rgba(150,118,75,0.04)' : 'rgba(255,252,240,0.06)';
      g.beginPath(); g.ellipse(Math.cos(a) * rr, Math.sin(a) * rr, s, s * (0.5 + sr() * 0.5), sr() * 3, 0, TAU); g.fill();
    }
    gr = g.createRadialGradient(0, 0, 0.8 * sc, 0, 0, sc);
    gr.addColorStop(0, 'rgba(95,68,36,0)'); gr.addColorStop(1, 'rgba(95,68,36,0.3)');
    g.fillStyle = gr; g.fillRect(-sc, -sc, 2 * sc, 2 * sc);
    g.restore();
    g.lineWidth = Math.max(1, sc * 0.012);
    g.strokeStyle = 'rgba(255,250,236,0.6)';
    g.beginPath(); g.ellipse(c[0], c[1], sc * 0.993, sc * 0.993 * SIN, 0, Math.PI * 1.02, Math.PI * 1.98); g.stroke();
    g.lineWidth = Math.max(1, sc * 0.006);
    g.strokeStyle = 'rgba(90,62,34,0.35)';
    g.beginPath(); g.ellipse(c[0], c[1], sc, sc * SIN, 0, 0.05, Math.PI - 0.05); g.stroke();
  }

  function ellPath(g, x, y, z, r) {
    const c = S.P(x, y, z);
    g.beginPath(); g.ellipse(c[0], c[1], r * S.sc, r * S.sc * SIN, 0, 0, TAU);
  }

  function drawPlate(g) {
    const sc = S.sc, p = S.L.plate;
    // 縁の厚み
    ellPath(g, p.x, 0.04, p.z, 0.55);
    g.fillStyle = '#b9bec2'; g.fill();
    // 上面
    const c = S.P(p.x, 0.075, p.z);
    g.save(); g.translate(c[0], c[1]); g.scale(1, SIN);
    g.beginPath(); g.arc(0, 0, 0.55 * sc, 0, TAU);
    let gr = g.createRadialGradient(0, 0.06 * sc, 0.3 * sc, 0, 0, 0.56 * sc);
    gr.addColorStop(0, '#dcdedd'); gr.addColorStop(0.55, '#f2f2ef'); gr.addColorStop(1, '#fbfbf9');
    g.fillStyle = gr; g.fill();
    g.restore();
    gr = g.createLinearGradient(0, c[1] - 0.55 * sc * SIN, 0, c[1] + 0.55 * sc * SIN);
    gr.addColorStop(0, 'rgba(110,120,135,0.16)'); gr.addColorStop(0.6, 'rgba(110,120,135,0)');
    ellPath(g, p.x, 0.075, p.z, 0.55); g.fillStyle = gr; g.fill();
    // 見込み（くぼみ）
    const w = S.P(p.x, 0.035, p.z);
    g.save(); g.translate(w[0], w[1]); g.scale(1, SIN);
    g.beginPath(); g.arc(0, 0, 0.38 * sc, 0, TAU);
    gr = g.createRadialGradient(-0.08 * sc, -0.1 * sc, 0, 0, 0, 0.4 * sc);
    gr.addColorStop(0, '#fbfbf8'); gr.addColorStop(0.8, '#eeeeea'); gr.addColorStop(1, '#d9dbda');
    g.fillStyle = gr; g.fill();
    g.restore();
    // 染付の線
    g.strokeStyle = 'rgba(40,70,140,0.85)'; g.lineWidth = Math.max(1, sc * 0.014);
    ellPath(g, p.x, 0.075, p.z, 0.5); g.stroke();
    g.lineWidth = Math.max(0.7, sc * 0.006);
    ellPath(g, p.x, 0.075, p.z, 0.455); g.stroke();
    g.strokeStyle = 'rgba(40,70,140,0.5)';
    ellPath(g, p.x, 0.035, p.z, 0.2); g.stroke();
    // つや
    g.strokeStyle = 'rgba(255,255,255,0.9)'; g.lineWidth = Math.max(1.5, sc * 0.022);
    g.beginPath(); g.ellipse(c[0], c[1], 0.52 * sc, 0.52 * sc * SIN, 0, Math.PI * 1.12, Math.PI * 1.42); g.stroke();
    g.strokeStyle = 'rgba(255,255,255,0.55)'; g.lineWidth = Math.max(1, sc * 0.008);
    g.beginPath(); g.ellipse(c[0], c[1], 0.55 * sc, 0.55 * sc * SIN, 0, Math.PI * 0.15, Math.PI * 0.85); g.stroke();
  }

  /* ---------- 皮に貼った花のシール ---------- */
  S.drawSticker = function (g, pulse) {
    const m = S.L.mark, c = S.P(m.x, S.H, m.z), k = (1 + 0.14 * pulse) * S.sc;
    g.save(); g.translate(c[0], c[1]); g.scale(1, SIN);
    function petals(dx, dy) {
      g.beginPath();
      for (let i = 0; i < 5; i++) {
        const a = -Math.PI / 2 + i * TAU / 5;
        const px = Math.cos(a) * 0.078 * k + dx, py = Math.sin(a) * 0.078 * k + dy;
        g.moveTo(px + 0.068 * k, py); g.arc(px, py, 0.068 * k, 0, TAU);
      }
    }
    petals(0.006 * k, 0.012 * k); g.fillStyle = 'rgba(90,55,25,0.2)'; g.fill();
    petals(0, 0);
    let gr = g.createRadialGradient(-0.05 * k, -0.06 * k, 0, 0, 0, 0.16 * k);
    gr.addColorStop(0, '#ffc2d3'); gr.addColorStop(0.55, '#f2789d'); gr.addColorStop(1, '#d9507c');
    g.fillStyle = gr; g.fill();
    g.beginPath(); g.arc(0, 0, 0.052 * k, 0, TAU);
    gr = g.createRadialGradient(-0.015 * k, -0.018 * k, 0, 0, 0, 0.055 * k);
    gr.addColorStop(0, '#fff6b8'); gr.addColorStop(1, '#f2be35');
    g.fillStyle = gr; g.fill();
    g.strokeStyle = 'rgba(255,255,255,0.55)'; g.lineWidth = 0.012 * k;
    g.beginPath(); g.arc(-0.02 * k, -0.03 * k, 0.11 * k, Math.PI * 1.1, Math.PI * 1.45); g.stroke();
    g.restore();
  };

  /* ---------- 障子にうつる木の葉の影・スズメ・ほこり ---------- */
  function makeLeaves() {
    const w = Math.round(Math.max(120, S.W * 0.55)), h = Math.round(Math.max(60, S.shojiBot * 1.0));
    const sharp = makeCanvas(w, h), s = sharp.getContext('2d');
    srand(5);
    s.fillStyle = '#000'; s.strokeStyle = '#000'; s.lineCap = 'round';
    for (let b = 0; b < 3; b++) {
      const x0 = sr() * w * 0.3, y0 = -10, x1 = w * (0.45 + 0.55 * sr()), y1 = h * (0.35 + 0.5 * sr());
      const cx = (x0 + x1) / 2 + (sr() - 0.5) * w * 0.3, cy = (y0 + y1) / 2 - h * 0.1;
      s.lineWidth = 2 + sr() * 4;
      s.beginPath(); s.moveTo(x0, y0); s.quadraticCurveTo(cx, cy, x1, y1); s.stroke();
      for (let t = 0.1; t <= 1; t += 0.045) {
        const u = 1 - t, px = u * u * x0 + 2 * u * t * cx + t * t * x1, py = u * u * y0 + 2 * u * t * cy + t * t * y1;
        for (let k = 0; k < 2; k++) {
          const a = sr() * TAU, len = h * (0.04 + sr() * 0.04);
          const lx = px + Math.cos(a) * len * 0.8, ly = py + Math.sin(a) * len * 0.8;
          s.beginPath(); s.ellipse(lx, ly, len, len * 0.38, a, 0, TAU); s.fill();
        }
      }
    }
    const c = makeCanvas(w, h), g = c.getContext('2d');
    const blur = Math.max(2, h * 0.012);
    if (typeof g.filter === 'string') {
      g.filter = 'blur(' + blur + 'px)'; g.drawImage(sharp, 0, 0); g.filter = 'none';
    } else {
      g.globalAlpha = 1 / 9;
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) g.drawImage(sharp, i * blur, j * blur);
      g.globalAlpha = 1;
    }
    return c;
  }

  let motes = [];
  function initMotes() {
    motes = [];
    for (let i = 0; i < 28; i++) {
      motes.push({ x: Math.random() * S.W, y: Math.random() * (S.wallBase + (S.Hp - S.wallBase) * 0.4),
        vx: (Math.random() - 0.5) * 6, vy: (Math.random() - 0.5) * 4, ph: Math.random() * TAU, r: 0.8 + Math.random() * 1.4 });
    }
  }

  const bird = { on: false, next: 10 + Math.random() * 6, x: 0, dir: 1, mode: '', t: 0, hopT: 0, pecks: 3, tx: 0, fly: 0, turned: false };
  function birdSize() { return Math.max(10, S.sc * 0.2); }

  S.ambientUpdate = function (dt, t, audio) {
    const W = S.W, maxY = S.wallBase + (S.Hp - S.wallBase) * 0.4;
    for (const m of motes) {
      m.vx += (Math.random() - 0.5) * 10 * dt; m.vy += (Math.random() - 0.5) * 10 * dt - 0.4 * dt;
      m.vx *= 0.99; m.vy *= 0.99;
      m.x += m.vx * dt; m.y += m.vy * dt; m.ph += dt * 0.8;
      if (m.x < -5) m.x = W + 5; if (m.x > W + 5) m.x = -5;
      if (m.y < -5) m.y = maxY; if (m.y > maxY) m.y = -5;
    }
    if (!bird.on) {
      bird.next -= dt;
      if (bird.next <= 0) {
        bird.on = true; bird.dir = Math.random() < 0.5 ? 1 : -1;
        bird.x = bird.dir > 0 ? -birdSize() * 2 : W + birdSize() * 2;
        bird.tx = W * (0.2 + Math.random() * 0.6);
        bird.mode = 'hop'; bird.hopT = 0; bird.t = 0; bird.fly = 0; bird.turned = false;
      }
      return;
    }
    bird.t += dt;
    const size = birdSize();
    if (bird.mode === 'hop') {
      bird.hopT += dt;
      if (bird.hopT >= 0.34) {
        bird.hopT -= 0.34; bird.x += bird.dir * size * 0.9;
        if ((bird.dir > 0 && bird.x >= bird.tx) || (bird.dir < 0 && bird.x <= bird.tx)) {
          bird.mode = 'peck'; bird.t = 0; bird.pecks = 3 + Math.floor(Math.random() * 3);
          if (audio) audio.chirp();
        }
      }
    } else if (bird.mode === 'peck') {
      if (!bird.turned && bird.t > bird.pecks * 0.3) { bird.turned = true; if (Math.random() < 0.5) bird.dir *= -1; }
      if (bird.t > bird.pecks * 0.6 + 0.4) { bird.mode = 'fly'; bird.t = 0; if (audio) audio.chirp(); }
    } else {
      bird.fly += dt;
      bird.x += bird.dir * W * 0.55 * dt;
      if (bird.x < -size * 4 || bird.x > W + size * 4 || bird.fly > 3) { bird.on = false; bird.next = 14 + Math.random() * 16; }
    }
  };

  function drawBird(g, x, y, dir, size, peck, flap) {
    g.save(); g.translate(x, y); g.scale(dir, 1);
    g.beginPath(); g.ellipse(0, -size * 0.38, size * 0.5, size * 0.3, -0.15, 0, TAU); g.fill();
    g.beginPath(); g.moveTo(-size * 0.35, -size * 0.42); g.lineTo(-size * 0.98, -size * 0.66);
    g.lineTo(-size * 0.92, -size * 0.5); g.lineTo(-size * 0.3, -size * 0.26); g.closePath(); g.fill();
    const hx = size * 0.42, hy = -size * 0.64 + peck * size * 0.38;
    g.beginPath(); g.arc(hx, hy, size * 0.22, 0, TAU); g.fill();
    g.beginPath(); g.moveTo(hx + size * 0.17, hy - size * 0.05); g.lineTo(hx + size * 0.36, hy + size * 0.02);
    g.lineTo(hx + size * 0.16, hy + size * 0.07); g.closePath(); g.fill();
    if (flap === null) {
      g.lineWidth = Math.max(1, size * 0.05);
      g.beginPath(); g.moveTo(-size * 0.02, -size * 0.12); g.lineTo(-size * 0.08, 0);
      g.moveTo(size * 0.12, -size * 0.12); g.lineTo(size * 0.1, 0); g.stroke();
    } else {
      const wy = Math.sin(flap) * size * 0.7;
      g.beginPath(); g.moveTo(-size * 0.15, -size * 0.45); g.lineTo(size * 0.2, -size * 0.45);
      g.lineTo(-size * 0.1, -size * 0.45 - wy); g.closePath(); g.fill();
    }
    g.restore();
  }

  S.drawShojiFx = function (g, t, sun) {
    const bot = S.shojiBot;
    g.save();
    g.beginPath(); g.rect(0, 0, S.W, bot); g.clip();
    // 雲の流れでかわる明るさ
    const k = Math.max(0, Math.min(1, (sun - 0.8) / 0.4));
    g.fillStyle = 'rgba(255,240,200,' + (0.18 * k) + ')';
    g.fillRect(0, 0, S.W, bot);
    if (sun < 0.9) { g.fillStyle = 'rgba(70,75,95,' + ((0.9 - sun) * 0.5) + ')'; g.fillRect(0, 0, S.W, bot); }
    // 木の葉の影
    const lf = S.leaf, la = 0.05 + 0.13 * k;
    if (lf) {
      const sw = Math.sin(t * 0.7) * S.W * 0.008 + Math.sin(t * 1.9 + 1) * S.W * 0.003 + Math.sin(t * 0.23) * S.W * 0.01;
      g.globalAlpha = la;
      g.save(); g.translate(S.W * 0.02 + sw, -bot * 0.08); g.rotate(Math.sin(t * 0.5) * 0.012);
      g.drawImage(lf, 0, 0); g.restore();
      g.save(); g.translate(S.W * 0.98 - sw * 0.8, -bot * 0.12); g.scale(-1, 1); g.rotate(Math.sin(t * 0.6 + 2) * 0.015);
      g.drawImage(lf, 0, 0, lf.width * 0.8, lf.height * 0.8); g.restore();
      g.globalAlpha = 1;
    }
    // スズメの影
    if (bird.on) {
      const size = birdSize(), by = bot - S.shojiFw * 1.7;
      let y = by, peck = 0, flap = null;
      if (bird.mode === 'hop') y -= Math.sin(Math.PI * bird.hopT / 0.34) * size * 0.35;
      else if (bird.mode === 'peck') peck = Math.max(0, Math.sin(bird.t * Math.PI / 0.3));
      else { y -= bird.fly * size * 4 + bird.fly * bird.fly * size * 3; flap = bird.fly * 40; }
      g.fillStyle = 'rgba(60,50,35,' + (0.16 + 0.16 * k) + ')';
      g.strokeStyle = g.fillStyle;
      drawBird(g, bird.x, y, bird.dir, size, peck, flap);
    }
    g.restore();
  };

  S.drawMotes = function (g, t, sun) {
    g.save(); g.globalCompositeOperation = 'lighter';
    for (const m of motes) {
      const a = (0.08 + 0.22 * Math.pow(Math.sin(m.ph + t * 0.6), 2)) * Math.max(0.3, sun - 0.4);
      g.fillStyle = 'rgba(255,240,210,' + a + ')';
      g.beginPath(); g.arc(m.x, m.y, m.r, 0, TAU); g.fill();
    }
    g.restore();
  };

  window.A14Scene = S;
})();
