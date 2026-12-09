'use strict';
// 庭：ひまわり・植え込み・草
(function () {
  const G = window.G;
  const GD = (G.garden = {});
  let headC = null, headBackC = null;
  const flowers = [];
  const shrubs = [];
  const tufts = [];

  function makeHead(D) {
    const o = G.scene.off(D, D), x = o.x;
    const c = D / 2, R = D / 2;
    const r = G.rng(808);
    // 花びら（後ろの列 → 前の列）
    for (let row = 0; row < 2; row++) {
      const n = 22;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * G.TAU + row * (Math.PI / n) + (r() - 0.5) * 0.08;
        const len = R * (0.56 + r() * 0.08) * (row ? 0.95 : 1);
        const w = R * 0.11;
        x.save();
        x.translate(c, c); x.rotate(a);
        const g = x.createLinearGradient(R * 0.3, 0, R * 0.3 + len, 0);
        const base = row ? [252, 196, 30] : [226, 160, 20];
        g.addColorStop(0, G.col(base, 0.75));
        g.addColorStop(0.4, G.col(base, 1.0));
        g.addColorStop(1, G.col(base, 1.08));
        x.fillStyle = g;
        x.beginPath();
        x.moveTo(R * 0.3, 0);
        x.bezierCurveTo(R * 0.3 + len * 0.3, -w * 1.2, R * 0.3 + len * 0.8, -w * 0.9, R * 0.3 + len, (r() - 0.5) * w * 0.4);
        x.bezierCurveTo(R * 0.3 + len * 0.8, w * 0.9, R * 0.3 + len * 0.3, w * 1.2, R * 0.3, 0);
        x.fill();
        x.strokeStyle = G.col(base, 0.8, 0.35); x.lineWidth = R * 0.008;
        x.beginPath(); x.moveTo(R * 0.34, 0); x.lineTo(R * 0.3 + len * 0.85, 0); x.stroke();
        x.restore();
      }
    }
    // 花芯（種がらせんに並ぶ）
    const cr = R * 0.4;
    const dg = x.createRadialGradient(c - cr * 0.2, c - cr * 0.2, 0, c, c, cr);
    dg.addColorStop(0, '#5a3a12'); dg.addColorStop(0.7, '#3d2508'); dg.addColorStop(1, '#2a1904');
    x.fillStyle = dg; x.beginPath(); x.arc(c, c, cr, 0, G.TAU); x.fill();
    const ga = Math.PI * (3 - Math.sqrt(5));
    const N = 420;
    for (let i = 0; i < N; i++) {
      const rr = cr * 0.97 * Math.sqrt(i / N), a = i * ga;
      const px = c + Math.cos(a) * rr, py = c + Math.sin(a) * rr;
      const inner = rr / cr;
      x.fillStyle = inner < 0.35 ? 'rgba(120,130,40,0.55)' : inner < 0.75 ? 'rgba(98,62,20,0.8)' : 'rgba(150,100,30,0.7)';
      x.beginPath(); x.arc(px, py, cr * 0.035, 0, G.TAU); x.fill();
    }
    const sh = x.createRadialGradient(c, c, cr * 0.6, c, c, cr);
    sh.addColorStop(0, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(0,0,0,0.35)');
    x.fillStyle = sh; x.beginPath(); x.arc(c, c, cr, 0, G.TAU); x.fill();
    return o.c;
  }

  function makeShrub(w, h, seed, u) {
    const o = G.scene.off(w, h), x = o.x;
    const r = G.rng(seed);
    const cx = w / 2;
    const n = (w * h) / (u * u * 9);
    x.fillStyle = '#23361c';
    x.beginPath(); x.ellipse(cx, h * 0.62, w * 0.47, h * 0.42, 0, Math.PI, 0); x.lineTo(w * 0.97, h); x.lineTo(w * 0.03, h); x.fill();
    for (let i = 0; i < n; i++) {
      const a = Math.PI + r() * Math.PI, d = Math.sqrt(r());
      const px = cx + Math.cos(a) * w * 0.46 * d, py = h * 0.62 + Math.sin(a) * h * 0.55 * d + r() * h * 0.35;
      if (py > h) continue;
      const lit = G.clamp(0.55 - (px - cx) / w * 0.6 - (py / h) * 0.6 + r() * 0.3, 0, 1);
      x.fillStyle = G.col(G.mix([30, 56, 26], [116, 150, 64], lit), 1, 0.9);
      x.beginPath(); x.ellipse(px, py, 2.6 * u, 1.5 * u, r() * 3, 0, G.TAU); x.fill();
    }
    return o.c;
  }

  GD.build = function () {
    const L = G.L, u = L.u;
    headC = makeHead(140 * u);
    flowers.length = 0; shrubs.length = 0; tufts.length = 0;
    const r = G.rng(3);
    // 植え込み
    const ns = Math.max(3, Math.round(L.W / (330 * u)));
    for (let i = 0; i < ns; i++) {
      const w = (150 + r() * 80) * u, h = w * 0.5;
      shrubs.push({ c: makeShrub(w, h, 60 + i, u), w, h, x: (i + 0.2 + r() * 0.5) / ns * L.W - w / 2, y: L.fenceBot + 6 * u - h, ph: r() * 10 });
    }
    // ひまわり（左右の奥）
    const spots = L.portrait ? [[0.1, 1.0], [0.9, 0.95]] : [[0.07, 1.0], [0.17, 0.86], [0.88, 0.95]];
    spots.forEach(([fx, s], i) => {
      flowers.push({ x: fx * L.W, gy: L.fenceBot + 10 * u, h: (210 + i * 14) * u * s, s, ph: i * 2.3, tilt: (fx < 0.5 ? 0.12 : -0.12), sway: 0, v: 0 });
    });
    // 草
    const nt = Math.round(L.W / (16 * u));
    for (let i = 0; i < nt; i++) {
      const gy = L.fenceBot + 4 * u + Math.pow(r(), 0.8) * (L.yE - L.fenceBot);
      const depth = (gy - L.fenceBot) / (L.yE - L.fenceBot);
      const blades = [];
      const nb = 4 + ((r() * 4) | 0);
      for (let k = 0; k < nb; k++) blades.push([(r() - 0.5) * 12 * u, (10 + r() * 16) * u * (0.6 + depth * 0.8), (r() - 0.5) * 0.5, r()]);
      tufts.push({ x: r() * L.W, y: gy, blades, depth, ph: r() * 10 });
    }
    tufts.sort((a, b) => a.y - b.y);
  };

  function leaf(ctx, x, y, ang, len, wid, droop) {
    ctx.save();
    ctx.translate(x, y); ctx.rotate(ang);
    const g = ctx.createLinearGradient(0, 0, len, 0);
    g.addColorStop(0, '#2f5a22'); g.addColorStop(0.6, '#4f8a33'); g.addColorStop(1, '#6a9e3e');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(len * 0.2, -wid, len * 0.75, -wid * 0.8 + droop, len, droop * 1.4);
    ctx.bezierCurveTo(len * 0.75, wid * 0.9 + droop, len * 0.2, wid * 0.9, 0, 0);
    ctx.fill();
    ctx.strokeStyle = 'rgba(190,220,140,0.45)'; ctx.lineWidth = Math.max(0.8, wid * 0.06);
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(len * 0.5, droop * 0.4, len * 0.95, droop * 1.3); ctx.stroke();
    ctx.restore();
  }

  GD.update = function (dt, t) {
    const L = G.L;
    for (const f of flowers) {
      const w = G.wind.at(f.x, f.gy - f.h);
      const target = (w.vx * 0.12 + G.sn(t * 0.35 + f.ph) * (0.02 + G.S.breeze * 0.12));
      f.v += (target - f.sway) * 6 * dt - f.v * 2.2 * dt;
      f.sway += f.v * dt;
    }
  };

  GD.drawBack = function (ctx, t) {
    const L = G.L, u = L.u, S = G.S;
    for (const s of shrubs) {
      const k = G.sn(t * 0.5 + s.ph) * 0.01 * (1 + S.breeze * 3);
      const base = s.y + s.h;
      ctx.setTransform(L.dpr, 0, k * L.dpr, L.dpr, -k * base * L.dpr, 0);
      ctx.drawImage(s.c, s.x, s.y, s.w, s.h);
    }
    ctx.setTransform(L.dpr, 0, 0, L.dpr, 0, 0);
    // ひまわり
    for (const f of flowers) {
      const s = f.s * u;
      const hx = f.x + Math.sin(f.sway) * f.h * 0.5, hy = f.gy - f.h * Math.cos(f.sway * 0.5);
      const mx = f.x + Math.sin(f.sway) * f.h * 0.12, my = f.gy - f.h * 0.55;
      ctx.strokeStyle = '#4b7a2a'; ctx.lineWidth = 7 * s; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(f.x, f.gy); ctx.quadraticCurveTo(mx, my, hx, hy + 20 * s); ctx.stroke();
      ctx.strokeStyle = 'rgba(160,200,110,0.5)'; ctx.lineWidth = 2 * s;
      ctx.beginPath(); ctx.moveTo(f.x - 2 * s, f.gy); ctx.quadraticCurveTo(mx - 2 * s, my, hx - 2 * s, hy + 20 * s); ctx.stroke();
      // 葉
      for (let k = 0; k < 4; k++) {
        const tt = 0.25 + k * 0.17;
        const p = G.qb({ x: f.x, y: f.gy }, { x: mx, y: my }, { x: hx, y: hy + 20 * s }, tt);
        const side = k % 2 ? 1 : -1;
        const flap = G.sn(t * 1.1 + f.ph + k) * 0.08 * (1 + S.breeze * 4) + f.sway * 0.6;
        const ang = side > 0 ? -0.35 + flap : Math.PI + 0.35 + flap;
        leaf(ctx, p.x, p.y, ang, (70 - k * 8) * s, (26 - k * 2) * s, 16 * s * (side > 0 ? 1 : -1) * -0.6 + 10 * s);
      }
      // 花
      ctx.save();
      ctx.translate(hx, hy);
      ctx.rotate(f.tilt + f.sway * 0.8);
      ctx.scale(0.92, 1);
      const D = 140 * s;
      ctx.fillStyle = 'rgba(60,80,20,0.6)';
      ctx.beginPath(); ctx.ellipse(4 * s, 6 * s, D * 0.3, D * 0.3, 0, 0, G.TAU); ctx.fill();
      ctx.drawImage(headC, -D / 2, -D / 2, D, D);
      ctx.restore();
    }
  };

  GD.drawTufts = function (ctx, t) {
    const L = G.L, S = G.S;
    ctx.lineCap = 'round';
    for (const tf of tufts) {
      const w = G.wind.at(tf.x, tf.y);
      const bend = (G.sn(t * 0.9 + tf.ph) * (0.08 + S.breeze * 0.25) + w.vx * 0.25);
      for (const b of tf.blades) {
        const bx = tf.x + b[0], h = b[1];
        const lean = b[2] + bend * (0.7 + b[3] * 0.6);
        ctx.strokeStyle = G.col(G.mix([58, 90, 30], [150, 176, 80], b[3] * (0.5 + tf.depth * 0.5)), 1, 0.95);
        ctx.lineWidth = (1 + tf.depth * 1.4) * L.u;
        ctx.beginPath();
        ctx.moveTo(bx, tf.y);
        ctx.quadraticCurveTo(bx + lean * h * 0.3, tf.y - h * 0.6, bx + lean * h, tf.y - h * Math.cos(lean * 0.8));
        ctx.stroke();
      }
    }
  };
})();
