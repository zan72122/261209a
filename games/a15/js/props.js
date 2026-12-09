'use strict';
// コースロープ・ひまわり・はしご・しぶき・きらきら
(function () {
  const A15 = window.A15;
  const TAU = Math.PI * 2;
  const P = A15.POOL;
  const pr = {};

  // ---------- コースロープ ----------
  const ROPE_STEP = 0.13;
  function floatColor(z, i) {
    if (z < 1.4 || z > P.Z1 - 1.4) return ['#e8453c', '#ff8a7a', '#9c241d'];
    return (Math.floor(i / 3) % 2) ? ['#f4f4f0', '#ffffff', '#a9b2b5'] : ['#2f7fd8', '#7fb8f2', '#1a4b8a'];
  }
  A15.ropeFloats = function (t) {
    const items = [];
    for (const x of [-P.ROPE_X, P.ROPE_X]) {
      let i = 0;
      for (let z = 0.1; z < P.Z1 - 0.05; z += ROPE_STEP, i++) {
        const h = A15.waterH(x, z, t) * 0.9 + 0.012;
        const p = A15.project(x, h, z, {});
        if (!p.ok) continue;
        items.push({ kind: 'float', z: p.z, p, c: floatColor(z, i) });
      }
    }
    return items;
  };
  A15.drawFloat = function (ctx, it) {
    const p = it.p, c = it.c;
    const rx = Math.max(0.7, 0.052 * p.s), ry = rx * 0.95;
    // 水の中の下半分
    ctx.fillStyle = c[2];
    ctx.globalAlpha = 0.35;
    ctx.beginPath(); ctx.ellipse(p.x, p.y, rx, ry, 0, 0, Math.PI); ctx.fill();
    ctx.globalAlpha = 1;
    // 水の上の上半分
    ctx.fillStyle = c[0];
    ctx.beginPath(); ctx.ellipse(p.x, p.y, rx, ry, 0, Math.PI, TAU); ctx.closePath(); ctx.fill();
    if (rx > 2) {
      ctx.fillStyle = c[1];
      ctx.beginPath(); ctx.ellipse(p.x - rx * 0.25, p.y - ry * 0.55, rx * 0.45, ry * 0.22, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(235,250,255,0.5)';
      ctx.lineWidth = Math.max(0.6, rx * 0.12);
      ctx.beginPath(); ctx.moveTo(p.x - rx, p.y); ctx.lineTo(p.x + rx, p.y); ctx.stroke();
    }
  };

  // ---------- ひまわり ----------
  const flowers = [];
  (function () {
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let x = -7.6; x <= 7.6; x += 1.25) {
      flowers.push({ x: x + (rnd() - 0.5) * 0.5, z: P.FZ1 - 0.35 - rnd() * 0.25, h: 1.35 + rnd() * 0.6, r: 0.15 + rnd() * 0.05, ph: rnd() * 10 });
    }
  })();
  A15.flowerItems = function () {
    return flowers.map((f) => {
      const p = A15.project(f.x, P.DECK, f.z, {});
      return { kind: 'flower', z: p.z, f, ok: p.ok };
    }).filter((i) => i.ok);
  };
  A15.drawFlower = function (ctx, it, t, sun) {
    const f = it.f;
    const sway = Math.sin(t * 0.9 + f.ph) * 0.04 + Math.sin(t * 2.1 + f.ph * 2) * 0.012;
    const droop = (1 - sun) * 0.12;
    const base = A15.project(f.x, P.DECK, f.z, pr);
    const bx = base.x, by = base.y;
    const top = A15.project(f.x + sway, P.DECK + f.h - droop * 0.5, f.z, {});
    if (!top.ok) return;
    const s = top.s;
    // くき
    ctx.strokeStyle = '#4f7a2a';
    ctx.lineWidth = Math.max(1, 0.035 * s);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.quadraticCurveTo(bx + (top.x - bx) * 0.2, (by + top.y) / 2, top.x, top.y);
    ctx.stroke();
    // 葉っぱ
    for (let i = 0; i < 3; i++) {
      const tt = 0.3 + i * 0.2;
      const lx = bx + (top.x - bx) * tt, ly = by + (top.y - by) * tt;
      const side = i % 2 ? 1 : -1;
      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(side * (0.9 + 0.1 * Math.sin(t * 1.3 + f.ph + i)) + droop * side);
      ctx.fillStyle = i % 2 ? '#4c8a2c' : '#5e9c35';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(0.09 * s, -0.08 * s, 0, -0.2 * s);
      ctx.quadraticCurveTo(-0.09 * s, -0.08 * s, 0, 0);
      ctx.fill();
      ctx.restore();
    }
    // 花
    ctx.save();
    ctx.translate(top.x, top.y);
    ctx.rotate(sway * 1.5);
    ctx.scale(1, 0.92 - droop * 1.6);
    const R = f.r * s;
    for (let ring = 0; ring < 2; ring++) {
      const n = 16;
      for (let i = 0; i < n; i++) {
        const a = (i + ring * 0.5) / n * TAU + f.ph;
        ctx.save();
        ctx.rotate(a);
        ctx.fillStyle = ring ? '#ffd21f' : '#f3b310';
        ctx.beginPath();
        ctx.ellipse(R * 0.78, 0, R * 0.42, R * 0.14, 0, 0, TAU);
        ctx.fill();
        ctx.restore();
      }
    }
    const cg = ctx.createRadialGradient(-R * 0.1, -R * 0.1, R * 0.05, 0, 0, R * 0.52);
    cg.addColorStop(0, '#7a4a1c'); cg.addColorStop(0.7, '#4a2a10'); cg.addColorStop(1, '#2e1a0a');
    ctx.fillStyle = cg;
    ctx.beginPath(); ctx.arc(0, 0, R * 0.5, 0, TAU); ctx.fill();
    if (R > 6) {
      ctx.fillStyle = 'rgba(160,110,50,0.6)';
      for (let i = 0; i < 18; i++) {
        const a = i * 2.39996, rr = Math.sqrt(i / 18) * R * 0.42;
        ctx.beginPath(); ctx.arc(Math.cos(a) * rr, Math.sin(a) * rr, R * 0.035, 0, TAU); ctx.fill();
      }
    }
    ctx.restore();
  };

  // ---------- はしご（向こう岸） ----------
  A15.ladderItem = function () {
    const p = A15.project(2.6, 0, P.Z1, {});
    return { kind: 'ladder', z: p.z, ok: p.ok };
  };
  function railPts(x) {
    const Z = P.Z1;
    return [
      [x, P.DECK, Z + 0.42], [x, P.DECK + 0.55, Z + 0.36], [x, P.DECK + 0.78, Z + 0.22], [x, P.DECK + 0.8, Z + 0.02],
      [x, P.DECK + 0.62, Z - 0.13], [x, 0.25, Z - 0.17], [x, 0.0, Z - 0.17],
    ];
  }
  A15.drawLadder = function (ctx) {
    const under = [];
    for (const x of [2.35, 2.85]) {
      const pts = railPts(x).map((q) => A15.project(q[0], q[1], q[2], {}));
      if (pts.some((p) => !p.ok)) return;
      const w = 0.045 * pts[4].s;
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      for (const [col, lw, dy] of [['#6d7880', 1.0, 0], ['#c9d3d8', 0.62, 0], ['#ffffff', 0.22, -0.18]]) {
        ctx.strokeStyle = col;
        ctx.lineWidth = w * lw;
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y + dy * w);
        for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y + dy * w);
        ctx.stroke();
      }
      under.push(pts[6]);
      const deep = A15.project(x, -0.55, P.Z1 - 0.15, {});
      under.push(deep);
    }
    // 水の中の部分
    ctx.save();
    ctx.globalAlpha = 0.35;
    ctx.strokeStyle = '#b8c8cc';
    ctx.lineWidth = 0.03 * under[0].s;
    ctx.beginPath();
    ctx.moveTo(under[0].x, under[0].y); ctx.lineTo(under[1].x, under[1].y);
    ctx.moveTo(under[2].x, under[2].y); ctx.lineTo(under[3].x, under[3].y);
    for (const d of [-0.2, -0.45]) {
      const a = A15.project(2.35, d, P.Z1 - 0.13, {}), b = A15.project(2.85, d, P.Z1 - 0.13, {});
      ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y);
    }
    ctx.stroke();
    ctx.restore();
  };

  // ---------- しぶき ----------
  const drops = (A15.drops = []);
  A15.splash = function (x, z, n, power, spread, dirx, dirz, t) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU;
      const sp = spread * (0.3 + Math.random() * 0.7);
      drops.push({
        x: x + Math.cos(a) * 0.05, y: 0.02, z: z + Math.sin(a) * 0.05,
        vx: Math.cos(a) * sp + (dirx || 0) * power * 0.5,
        vy: power * (0.55 + Math.random() * 0.6),
        vz: Math.sin(a) * sp + (dirz || 0) * power * 0.5,
        r: 0.007 + Math.random() * 0.014,
      });
    }
    if (drops.length > 420) drops.splice(0, drops.length - 420);
  };
  let ripBudget = 0;
  A15.updateDrops = function (dt, t) {
    ripBudget = Math.min(ripBudget + dt * 6, 3);
    for (let i = drops.length - 1; i >= 0; i--) {
      const d = drops[i];
      d.vy -= 9.8 * dt;
      d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt;
      if (d.y < 0) {
        if (ripBudget >= 1 && d.r > 0.014 && A15.inPool(d.x, d.z)) { A15.addRipple(d.x, d.z, t, 0.006); ripBudget -= 1; }
        drops.splice(i, 1);
      }
    }
  };
  A15.drawDrops = function (ctx) {
    for (const d of drops) {
      const p = A15.project(d.x, d.y, d.z, pr);
      if (!p.ok) continue;
      const r = Math.max(0.8, d.r * p.s);
      ctx.fillStyle = 'rgba(228,248,255,0.82)';
      ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, TAU); ctx.fill();
      if (r > 2) {
        ctx.fillStyle = 'rgba(255,255,255,0.95)';
        ctx.beginPath(); ctx.arc(p.x - r * 0.3, p.y - r * 0.3, r * 0.35, 0, TAU); ctx.fill();
      }
    }
  };

  // ---------- きらきら ----------
  const glints = (A15.glints = []);
  A15.spawnGlint = function (t) {
    const cam = A15.cam;
    const sx = Math.random() * cam.W, sy = cam.H * (0.35 + Math.random() * 0.65);
    const w = A15.screenToWater(sx, sy);
    if (!w || !A15.inPool(w.x, w.z, 0.2)) return;
    glints.push({ x: w.x, z: w.z, t0: t, life: 0.35 + Math.random() * 0.4, r: 0.04 + Math.random() * 0.06 });
  };
  A15.drawGlints = function (ctx, t) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = glints.length - 1; i >= 0; i--) {
      const g = glints[i];
      const a = (t - g.t0) / g.life;
      if (a > 1) { glints.splice(i, 1); continue; }
      const p = A15.project(g.x, 0.01, g.z, pr);
      if (!p.ok) continue;
      const k = Math.sin(a * Math.PI);
      const r = g.r * p.s * k;
      ctx.strokeStyle = `rgba(255,252,230,${0.9 * k})`;
      ctx.lineWidth = Math.max(0.8, r * 0.12);
      ctx.beginPath();
      ctx.moveTo(p.x - r, p.y); ctx.lineTo(p.x + r, p.y);
      ctx.moveTo(p.x, p.y - r * 0.8); ctx.lineTo(p.x, p.y + r * 0.8);
      ctx.stroke();
      ctx.fillStyle = `rgba(255,255,240,${0.8 * k})`;
      ctx.beginPath(); ctx.arc(p.x, p.y, r * 0.18, 0, TAU); ctx.fill();
    }
    ctx.restore();
  };
})();
