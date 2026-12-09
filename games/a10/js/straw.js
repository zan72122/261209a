// a10 — ストロー（口から先へのびる。押した所へ先を向けて吹く）
'use strict';
(function (A) {
  const U = A.U, cam = A.cam, air = A.air;
  const ST = {
    tip: { x: 0, y: 0.07, z: 0.12 },
    tgt: { x: 0, y: 0.07, z: 0.12 },
    dir: { x: 0, y: -0.2, z: 1 },
    S: 0,            // 息の強さ 0..1
    hold: false,
    holdT: 0,
    tail: 0,
    shake: 0,
    film: 0,         // 先にシャボン液の膜がついている
    wet: 0,          // 先がぬれて光る
    bubbleMode: false,
    follow: 18,
    pendingPuff: false,
  };

  ST.mouth = function () {
    return { x: cam.C.x + 0.015, y: cam.C.y - 0.12, z: cam.C.z + 0.04 };
  };
  ST.home = function (t) {
    const M = ST.mouth();
    const aim = { x: 0.13 + Math.sin(t * 0.4) * 0.008, y: 0.02 + Math.sin(t * 0.9) * 0.004, z: 0.32 };
    return ST.tipFor(aim, 0.0, M, 0.36);
  };
  // 目標点 aim の手前 standoff の所に先を置く
  ST.LMAX = 0.47;   // ストローの見える長さの上限（のり出して届くくらい）
  ST.range = 0.085; // 先からねらった所までの距離
  ST.tipFor = function (aim, standoff, M, fixedLen) {
    M = M || ST.mouth();
    const u = U.norm(U.sub(aim, M));
    if (fixedLen) { ST.tgtRange = 0.085; return U.add(M, U.mul(u, fixedLen)); }
    const D = U.dist(aim, M);
    const L = U.clamp(D - standoff, 0.12, ST.LMAX);
    ST.tgtRange = Math.max(0.06, D - L);
    return U.add(M, U.mul(u, L));
  };

  ST.press = function () { ST.hold = true; ST.holdT = 0; ST.arrivedT = 0; ST.tail = 0; ST.pendingPuff = false; };
  ST.release = function () {
    if (!ST.hold) return;
    ST.hold = false;
    if (ST.holdT < 0.2) { ST.tail = Math.max(0.12, 0.2 - ST.arrivedT); ST.pendingPuff = true; }
  };
  ST.arrivedT = 0;

  ST.update = function (dt, G) {
    // 先が目標に向かってすっと動く
    const k = 1 - Math.exp(-ST.follow * dt);
    ST.tip.x += (ST.tgt.x - ST.tip.x) * k;
    ST.tip.y += (ST.tgt.y - ST.tip.y) * k;
    ST.tip.z += (ST.tgt.z - ST.tip.z) * k;
    const M = ST.mouth();
    ST.dir = U.norm(U.sub(ST.tip, M));
    // 先がねらった所に着いてから吹く
    const gap = U.dist(ST.tip, ST.tgt);
    const arrived = gap < 0.02;
    // 息
    let target = 0;
    if (ST.hold) {
      ST.holdT += dt;
      if (arrived) ST.arrivedT += dt;
      target = arrived ? 0.32 + 0.68 * U.smooth(ST.holdT / 1.15) : 0;
    } else if (ST.tail > 0) {
      if (arrived || !ST.pendingPuff) { ST.tail -= dt; target = 0.34; ST.pendingPuff = false; }
    }
    if (target > ST.S) ST.S = Math.min(target, ST.S + dt * 9);
    else ST.S = Math.max(target, ST.S - dt * 7);
    ST.shake = ST.S > 0.6 ? (ST.S - 0.6) * 0.002 : 0;
    ST.range = U.damp(ST.range, ST.tgtRange || 0.085, 10, dt);
    if (!ST.bubbleMode && ST.S > 0.02) {
      air.emit(ST.tip, ST.dir, ST.S, dt, ST.range);
    }
    ST.wet = Math.max(0, ST.wet - dt * 0.15);
    void G;
  };

  // ---- 描く ----
  // 画面上の帯（t0..t1）だけを描く：奥行きの順に分けて描くため
  ST.geom = function () {
    const M = ST.mouth();
    const T = { x: ST.tip.x + (Math.random() - 0.5) * ST.shake, y: ST.tip.y + (Math.random() - 0.5) * ST.shake, z: ST.tip.z };
    const N = 14;
    const pts = [];
    for (let i = 0; i <= N; i++) {
      const t = i / N;
      // 口の近くは画面の外。近すぎる所は描かない
      const q = { x: U.lerp(M.x, T.x, t), y: U.lerp(M.y, T.y, t), z: U.lerp(M.z, T.z, t) };
      const p = cam.proj(q.x, q.y, q.z);
      if (p.d < 0.07) continue;
      pts.push({ q, p, t });
    }
    return { M, T, pts };
  };
  ST.segments = function (n) {
    // 奥行きでいくつかに分ける
    const g = ST.geom();
    const segs = [];
    if (g.pts.length < 2) return segs;
    const t0 = g.pts[0].t;
    for (let i = 0; i < n; i++) {
      const a = U.lerp(t0, 1, i / n), b = U.lerp(t0, 1, (i + 1) / n);
      const mid = { x: U.lerp(g.M.x, g.T.x, (a + b) / 2), y: U.lerp(g.M.y, g.T.y, (a + b) / 2), z: U.lerp(g.M.z, g.T.z, (a + b) / 2) };
      segs.push({ a, b, d: cam.proj(mid.x, mid.y, mid.z).d, g });
    }
    return segs;
  };
  const R0 = 0.004;
  ST.drawSeg = function (ctx, seg, G) {
    const g = seg.g;
    const pts = g.pts;
    if (pts.length < 2) return;
    // 帯の切り口で clip
    const cut = (t) => {
      const q = { x: U.lerp(g.M.x, g.T.x, t), y: U.lerp(g.M.y, g.T.y, t), z: U.lerp(g.M.z, g.T.z, t) };
      const q2 = { x: U.lerp(g.M.x, g.T.x, t + 0.01), y: U.lerp(g.M.y, g.T.y, t + 0.01), z: U.lerp(g.M.z, g.T.z, t + 0.01) };
      const p = cam.proj(q.x, q.y, q.z), p2 = cam.proj(q2.x, q2.y, q2.z);
      const dx = p2.x - p.x, dy = p2.y - p.y; const l = Math.hypot(dx, dy) || 1;
      return { p, nx: -dy / l, ny: dx / l, dx: dx / l, dy: dy / l };
    };
    const ca = cut(seg.a), cb = cut(seg.b);
    const big = 4000;
    ctx.save();
    ctx.beginPath();
    const eA = seg.a <= pts[0].t + 1e-6 ? 1 : 0; // 最初の帯は下まで
    ctx.moveTo(ca.p.x + ca.nx * big - ca.dx * eA * big, ca.p.y + ca.ny * big - ca.dy * eA * big);
    ctx.lineTo(ca.p.x - ca.nx * big - ca.dx * eA * big, ca.p.y - ca.ny * big - ca.dy * eA * big);
    const eB = seg.b >= 0.999 ? 1 : 0;
    ctx.lineTo(cb.p.x - cb.nx * big + cb.dx * eB * big, cb.p.y - cb.ny * big + cb.dy * eB * big);
    ctx.lineTo(cb.p.x + cb.nx * big + cb.dx * eB * big, cb.p.y + cb.ny * big + cb.dy * eB * big);
    ctx.closePath();
    ctx.clip();
    if (!g.img) ST.prerender(g, G);
    const o = g.img;
    if (o) ctx.drawImage(o.cv, 0, 0, o.w, o.h, o.x, o.y, o.w / o.sc, o.h / o.sc);
    ctx.restore();
  };
  // ストロー全体を一度だけ別の画用紙に描いておく
  let buf = null;
  ST.prerender = function (g, G) {
    const pts = g.pts;
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const q of pts) {
      const w = R0 * q.p.k * 1.3 + 2;
      x0 = Math.min(x0, q.p.x - w); x1 = Math.max(x1, q.p.x + w);
      y0 = Math.min(y0, q.p.y - w); y1 = Math.max(y1, q.p.y + w);
    }
    x0 = Math.max(x0, -4); y0 = Math.max(y0, -4);
    x1 = Math.min(x1, cam.W + 4); y1 = Math.min(y1, cam.H + 4);
    if (x1 <= x0 || y1 <= y0) { g.img = null; return; }
    const sc = cam.dpr || 1;
    const w = Math.ceil((x1 - x0) * sc), h = Math.ceil((y1 - y0) * sc);
    if (!buf || buf.width < w || buf.height < h) buf = U.canvas(Math.max(w, buf ? buf.width : 0), Math.max(h, buf ? buf.height : 0));
    const b = buf.getContext('2d');
    b.setTransform(1, 0, 0, 1, 0, 0);
    b.clearRect(0, 0, w + 2, h + 2);
    b.setTransform(sc, 0, 0, sc, -x0 * sc, -y0 * sc);
    ST.drawWhole(b, g, G);
    g.img = { cv: buf, x: x0, y: y0, w, h, sc };
  };

  ST.drawWhole = function (ctx, g, G) {
    const pts = g.pts;
    const n = pts.length;
    // 画面上のふち
    const L = [], Rr = [];
    for (let i = 0; i < n; i++) {
      const a = pts[Math.max(0, i - 1)].p, b = pts[Math.min(n - 1, i + 1)].p;
      const dx = b.x - a.x, dy = b.y - a.y; const l = Math.hypot(dx, dy) || 1;
      const nx = -dy / l, ny = dx / l;
      const w = R0 * pts[i].p.k;
      L.push({ x: pts[i].p.x + nx * w, y: pts[i].p.y + ny * w, nx, ny, w, c: pts[i].p });
      Rr.push({ x: pts[i].p.x - nx * w, y: pts[i].p.y - ny * w });
    }
    const tipP = pts[n - 1].p;
    // 白い半透明のプラスチック（区間ごとに、その場所の太さで陰影をつける）
    const quad = (i) => { ctx.beginPath(); ctx.moveTo(L[i].x, L[i].y); ctx.lineTo(L[i + 1].x, L[i + 1].y); ctx.lineTo(Rr[i + 1].x, Rr[i + 1].y); ctx.lineTo(Rr[i].x, Rr[i].y); ctx.closePath(); };
    for (let i = 0; i < n - 1; i++) {
      quad(i);
      const gr = ctx.createLinearGradient(L[i].x, L[i].y, Rr[i].x, Rr[i].y);
      gr.addColorStop(0, '#cdc8c3');
      gr.addColorStop(0.25, '#ffffff');
      gr.addColorStop(0.45, '#faf8f5');
      gr.addColorStop(1, '#aaa5a5');
      ctx.fillStyle = gr;
      ctx.fill();
      ctx.strokeStyle = ctx.fillStyle; ctx.lineWidth = 0.6; ctx.stroke();
    }
    // 円周上の角度にあるしまを、見える幅に直して帯で描く
    const stripes = [0.5, 2.6, 4.7];
    const hw = 0.32; // しまの角度の幅（ラジアン）
    for (const a0 of stripes) {
      const f0 = Math.sin(a0 - hw), f1 = Math.sin(a0 + hw);
      const vis = Math.cos(a0);
      if (vis < -0.1) continue;
      ctx.fillStyle = `rgba(236,104,146,${0.75 + 0.2 * Math.max(0, vis)})`;
      ctx.beginPath();
      for (let i = 0; i < n; i++) { const q = L[i]; ctx.lineTo(q.c.x + q.nx * q.w * f0, q.c.y + q.ny * q.w * f0); }
      for (let i = n - 1; i >= 0; i--) { const q = L[i]; ctx.lineTo(q.c.x + q.nx * q.w * f1, q.c.y + q.ny * q.w * f1); }
      ctx.closePath();
      ctx.fill();
    }
    // 円柱の陰（しまの上からも）
    for (let i = 0; i < n - 1; i++) {
      quad(i);
      const gs = ctx.createLinearGradient(L[i].x, L[i].y, Rr[i].x, Rr[i].y);
      gs.addColorStop(0, 'rgba(80,60,60,0.22)');
      gs.addColorStop(0.3, 'rgba(255,255,255,0)');
      gs.addColorStop(0.65, 'rgba(0,0,0,0)');
      gs.addColorStop(1, 'rgba(60,40,40,0.38)');
      ctx.fillStyle = gs; ctx.fill();
    }
    // つやの線
    ctx.strokeStyle = 'rgba(255,255,255,0.8)';
    ctx.beginPath();
    for (let i = 0; i < n; i++) { const q = L[i]; const x = q.c.x + q.nx * q.w * 0.6, y = q.c.y + q.ny * q.w * 0.6; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
    ctx.lineWidth = Math.max(0.8, L[0].w * 0.12);
    ctx.stroke();
    // 先の切り口
    const tl = L[n - 1];
    const ang = Math.atan2(tl.ny, tl.nx);
    const v = Math.abs(ST.dir.y) * 0.4 + 0.35;
    ctx.fillStyle = '#d9d4cf';
    ctx.beginPath(); ctx.ellipse(tipP.x, tipP.y, tl.w * 1.02, tl.w * v, ang, 0, U.TAU); ctx.fill();
    ctx.fillStyle = 'rgba(120,110,110,0.75)';
    ctx.beginPath(); ctx.ellipse(tipP.x, tipP.y, tl.w * 0.72, tl.w * v * 0.7, ang, 0, U.TAU); ctx.fill();
    // ぬれて光る
    if (ST.wet > 0.01) {
      ctx.fillStyle = `rgba(255,255,255,${ST.wet * 0.6})`;
      ctx.beginPath(); ctx.ellipse(tipP.x - tl.nx * tl.w * 0.4, tipP.y - tl.ny * tl.w * 0.4, tl.w * 0.5, tl.w * 0.25, ang, 0, U.TAU); ctx.fill();
    }
    void G;
  };

  // 息の流れ（うっすら見える筋）
  ST.drawAir = function (ctx) {
    const P = air.parcels;
    if (!P.length) return;
    ctx.save();
    ctx.lineCap = 'round';
    for (const q of P) {
      const sp = Math.hypot(q.v.x, q.v.y, q.v.z);
      if (sp < 0.4) continue;
      const a = cam.proj(q.p.x, q.p.y, q.p.z);
      const b = cam.proj(q.p.x - q.v.x * 0.02, q.p.y - q.v.y * 0.02, q.p.z - q.v.z * 0.02);
      if (a.d < 0.05) continue;
      const al = Math.min(0.10, sp * 0.02) * Math.max(0, 1 - q.age / 0.6);
      if (al < 0.005) continue;
      ctx.strokeStyle = `rgba(255,255,255,${al})`;
      ctx.lineWidth = Math.max(1, q.r * a.k * 0.5);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
    ctx.restore();
  };

  A.ST = ST;
})(window.A);
