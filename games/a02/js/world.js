// 水鉄砲ジェット — 世界（浮き輪・水流・ロープ・おもちゃ・トンボ）と進行
'use strict';
(function (A) {
  const U = A.U;
  const C = A.C = { PW: 12, PH: 7, D: 0.7, K: 0.55, KW: 0.389, ZD: 0.12, G: 9.8, DT: 1 / 60 };
  const W = A.world = {};
  const sfx = (name, ...args) => { const a = A.audio; if (a && a.ready && a[name]) a[name](...args); };
  W.sfx = sfx;

  // 水鉄砲：届かせたい距離 → 必要な水の速さ（表で逆引き）
  const ALPHA = 0.24, H0 = 0.17;
  const RANGE = [];
  for (let v = 1.2; v <= 9.6; v += 0.02) {
    const s = Math.sin(ALPHA) * v, c = Math.cos(ALPHA) * v;
    RANGE.push([v, c * (s + Math.sqrt(s * s + 2 * C.G * H0)) / C.G]);
  }
  function speedForRange(d) {
    for (let i = 0; i < RANGE.length; i++) if (RANGE[i][1] >= d) return RANGE[i][0];
    return RANGE[RANGE.length - 1][0];
  }
  const VMIN = 2.3, VMAX = 8.4;

  function makeRing(x, y, R, pattern, o) {
    o = o || {};
    return {
      kind: 'ring', x, y, vx: 0, vy: 0, fx: 0, fy: 0, rot: Math.random() * 6.283, av: 0,
      R, r: R * 0.30, cr: R * 0.97, mass: o.mass || 1.2, lin: o.lin || 0.8, quad: o.quad || 2.0,
      pattern, isPlayer: !!o.player, ztop: 0.13, bobPh: Math.random() * 6.283, z: 0, zPrev: 0,
      bounce: 0, windK: o.windK != null ? o.windK : 1, op: pattern === 'glitter' ? 0.35 : 0.72,
    };
  }

  W.init = function () {
    W.t = 0;
    W.sim = new A.WaterSim(C.PW, C.PH, 20);
    W.wet = new A.WetMap(-4, -4, C.PW + 8, C.PH + 8, 8);
    W.bodies = []; W.ropes = []; W.jet = []; W.drops = []; W.glows = [];
    W.seq = 0;
    W.phase = 'solo'; W.rowTouched = false; W.tRelease = 30; W.tWind = 0; W.tLink = -1;
    W.wind = { x: 1, y: 0, a: 0, travel: 0 };
    W.cloud = { x: 3.1, y: 1.7, amt: 0.95 };
    W.tree = { x: C.PW + 1.6, y: -2.3, sway: 0.3 };
    W.sunI = 1;
    W.input = { down: false, x: 0, y: 0, self: false };
    W.audioStat = { water: 0, deck: 0, hit: 0 };
    W.bumpCool = new Map();
    W.grad = [0, 0];

    // ぼく／わたしの浮き輪（女の子が乗っている）
    const P = W.player = makeRing(3.1, 3.7, 0.40, 'stripe', { player: true, mass: 22, lin: 4, quad: 18, windK: 0.1 });
    P.rot = 0.4; P.op = 1;
    P.child = {
      phi: -0.25, targetPhi: -0.25, pressure: 0, v: 4, dist: 2, emitAcc: 0, minSpray: 0, lastTx: 0, lastTy: 0,
      pump: 0, kickT: 1, kick: 0, blinkT: 2, blink: 0, idleT: 0, lookT: 2, splash: 0, grab: null, happy: 0, reach: 0,
    };
    W.bodies.push(P);

    // プールのはしにつながれた、浮き輪の列
    const pats = ['donut', 'orange', 'duck', 'melon', 'glitter', 'dots'];
    const radii = [0.38, 0.37, 0.38, 0.40, 0.37, 0.38];
    W.row = [];
    let x = 5.05;
    for (let i = 0; i < 6; i++) {
      const R = radii[i];
      if (i > 0) x += radii[i - 1] + R + 0.20;
      const r = makeRing(x, 0.47 + (i % 2) * 0.05, R, pats[i], { mass: 1.2, lin: 0.8, quad: 2.0 });
      r.rowIndex = i;
      W.row.push(r); W.bodies.push(r);
    }
    for (let i = 0; i < 5; i++) W.ropes.push(makeRope(W.row[i], W.row[i + 1], 0.24));
    W.anchor = { anchor: true, x: 4.52, y: 0.03 };
    W.moor = makeRope(W.anchor, W.row[0], 0.50);
    W.ropes.push(W.moor);

    // おもちゃ
    W.ball = {
      kind: 'ball', x: 8.4, y: 4.3, vx: 0, vy: 0, fx: 0, fy: 0, R: 0.22, cr: 0.22, mass: 0.45, lin: 0.35, quad: 0.9,
      ztop: 0.36, z: 0, zPrev: 0, bobPh: 1, rot: 0, av: 0, windK: 0.5, op: 0.95,
      M: [1, 0, 0, 0, 0, -1, 0, 1, 0], spin: 0,
    };
    W.bodies.push(W.ball);
    W.ducks = [];
    const mkDuck = (x, y, L, rot) => {
      const d = { kind: 'duck', x, y, vx: 0, vy: 0, fx: 0, fy: 0, L, R: L * 0.45, cr: L * 0.42, mass: L > 0.2 ? 0.25 : 0.1,
        lin: 0.15, quad: 0.6, ztop: 0.14, z: 0, zPrev: 0, bobPh: Math.random() * 6, rot, av: 0, windK: 0.3, op: 0.8, squeakCool: 0 };
      W.ducks.push(d); W.bodies.push(d); return d;
    };
    mkDuck(6.1, 5.75, 0.27, 2.6);
    mkDuck(6.6, 6.1, 0.15, 2.9);
    mkDuck(10.4, 3.1, 0.27, 0.8);
    W.leaves = [];
    for (let i = 0; i < 4; i++) addLeaf(U.rand(1, C.PW - 1), U.rand(1, C.PH - 1), 0);

    // トンボ
    W.df = { x: 7.5, y: 3.0, z: 0.7, vx: 0, vy: 0, vz: 0, state: 'hover', t: 1.5, tx: 7.5, ty: 3, tz: 0.7, heading: 2, perch: null, wing: 0 };
  };

  function addLeaf(x, y, z) {
    const l = { kind: 'leaf', x, y, vx: 0, vy: 0, fx: 0, fy: 0, R: 0.035, cr: 0.03, mass: 0.02, lin: 0.06, quad: 0.4, ztop: 0.01,
      z: z, vz: 0, zPrev: 0, bobPh: Math.random() * 6, rot: Math.random() * 6.28, av: (Math.random() - 0.5) * 0.3, windK: 1.4,
      hue: Math.random(), size: U.rand(0.055, 0.08), falling: z > 0, op: 0 };
    W.leaves.push(l);
    if (!l.falling) W.bodies.push(l);
    return l;
  }

  // ---------------------------------------------------------------
  // ロープ（見た目は水に浮く紐、動きは「これ以上は離れない」制約）
  // ---------------------------------------------------------------
  function attachOffset(b) { return b.anchor ? 0 : b.R - b.r * 0.55; }
  function attachPoint(b, toward, out) {
    if (b.anchor) { out[0] = b.x; out[1] = b.y; return out; }
    let dx = toward[0] - b.x, dy = toward[1] - b.y;
    const d = Math.hypot(dx, dy) || 1;
    const o = attachOffset(b);
    out[0] = b.x + dx / d * o; out[1] = b.y + dy / d * o;
    return out;
  }
  function makeRope(a, b, len) {
    const N = 8, pts = [];
    for (let i = 0; i < N; i++) {
      const t = i / (N - 1);
      const x = U.lerp(a.x, b.x, t), y = U.lerp(a.y, b.y, t) + Math.sin(t * Math.PI) * 0.02;
      pts.push({ x, y, px: x, py: y });
    }
    return { a, b, len, pts, freeA: false, pinLerp: 1, pinFrom: null };
  }
  const _pa = [0, 0], _pb = [0, 0];
  function ropeBodyConstraint(rp) {
    if (rp.freeA) return;
    const a = rp.a, b = rp.b;
    const dmax = attachOffset(a) + attachOffset(b) + rp.len;
    const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
    if (d <= dmax || d < 1e-6) return;
    const nx = dx / d, ny = dy / d;
    const wa = a.anchor ? 0 : 1 / a.mass, wb = 1 / b.mass;
    const corr = (d - dmax) / (wa + wb);
    if (!a.anchor) { a.x += nx * corr * wa; a.y += ny * corr * wa; }
    b.x -= nx * corr * wb; b.y -= ny * corr * wb;
    const vr = (b.vx - (a.vx || 0)) * nx + (b.vy - (a.vy || 0)) * ny;
    if (vr > 0) {
      const j = vr / (wa + wb);
      if (!a.anchor) { a.vx += nx * j * wa; a.vy += ny * j * wa; }
      b.vx -= nx * j * wb; b.vy -= ny * j * wb;
    }
  }
  function ropeVisual(rp, dt) {
    const pts = rp.pts, N = pts.length, seg = rp.len / (N - 1);
    for (let i = 0; i < N; i++) {
      const p = pts[i];
      const vx = (p.x - p.px) * 0.86, vy = (p.y - p.py) * 0.86;
      p.px = p.x; p.py = p.y;
      p.x += vx; p.y += vy;
      if (W.wind.a > 0) { p.x += W.wind.x * W.wind.a * 0.25 * dt; p.y += W.wind.y * W.wind.a * 0.25 * dt; }
    }
    const pin = () => {
      if (!rp.freeA) {
        attachPoint(rp.a, [pts[1].x, pts[1].y], _pa);
        if (rp.pinLerp < 1 && rp.pinFrom) {
          _pa[0] = U.lerp(rp.pinFrom[0], _pa[0], rp.pinLerp); _pa[1] = U.lerp(rp.pinFrom[1], _pa[1], rp.pinLerp);
        }
        pts[0].x = _pa[0]; pts[0].y = _pa[1];
      }
      attachPoint(rp.b, [pts[N - 2].x, pts[N - 2].y], _pb);
      pts[N - 1].x = _pb[0]; pts[N - 1].y = _pb[1];
    };
    for (let it = 0; it < 6; it++) {
      pin();
      for (let i = 0; i < N - 1; i++) {
        const p = pts[i], q = pts[i + 1];
        const dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy) || 1e-6;
        const diff = (d - seg) / d * 0.5;
        const fa = (i === 0 && !rp.freeA) ? 0 : 1, fb = (i + 1 === N - 1) ? 0 : 1;
        const s = fa + fb || 1;
        p.x += dx * diff * (fa / s) * 2; p.y += dy * diff * (fa / s) * 2;
        q.x -= dx * diff * (fb / s) * 2; q.y -= dy * diff * (fb / s) * 2;
      }
    }
    pin();
  }

  // ---------------------------------------------------------------
  // 入力（main.js から呼ばれる）。座標はプールの水面上（メートル）
  // ---------------------------------------------------------------
  W.press = function (x, y) {
    const P = W.player, inp = W.input, ch = P.child;
    inp.down = true; inp.x = x; inp.y = y;
    const d = Math.hypot(x - P.x, y - P.y);
    if (d < P.R + 0.12 && !ch.grab) {
      inp.self = true;
      ch.splash = 0.7; ch.kickT = 0;
      for (let i = 0; i < 10; i++) {
        const a = Math.random() * 6.283;
        W.drops.push({ x: P.x + Math.cos(a) * 0.45, y: P.y + Math.sin(a) * 0.45, z: 0.02, vx: Math.cos(a) * U.rand(0.3, 0.9), vy: Math.sin(a) * U.rand(0.3, 0.9), vz: U.rand(1.0, 2.2), r: U.rand(0.008, 0.016) });
      }
      W.sim.ringWave(P.x, P.y, P.R + 0.04, -0.006);
      P.bounce = 1;
      sfx('splash', 0.6);
    } else {
      inp.self = false;
      ch.minSpray = 0.32;
      ch.lastTx = x; ch.lastTy = y;
      ch.pressure = Math.max(ch.pressure, 0.15);
      sfx('pump');
    }
  };
  W.move = function (x, y) {
    const inp = W.input, P = W.player;
    inp.x = x; inp.y = y;
    if (inp.self && Math.hypot(x - P.x, y - P.y) > P.R + 0.2) { inp.self = false; P.child.minSpray = 0.1; }
  };
  W.release = function () { W.input.down = false; W.input.self = false; };

  // ---------------------------------------------------------------
  // 1コマぶん進める
  // ---------------------------------------------------------------
  W.step = function (dt) {
    W.t += dt;
    const t = W.t, P = W.player, ch = P.child, sim = W.sim;
    for (const b of W.bodies) { b.fx = 0; b.fy = 0; }

    director(dt);
    stepChild(dt);
    stepForces(dt);
    integrate(dt);
    for (let it = 0; it < 4; it++) {
      for (const rp of W.ropes) ropeBodyConstraint(rp);
      collide(it === 0);
    }
    walls();
    for (const rp of W.ropes) ropeVisual(rp, dt);
    stepJet(dt);
    stepDrops(dt);
    stepWaterCoupling(dt);
    stepLeaves(dt);
    stepDragonfly(dt);
    sim.step(dt);
    W.wet.dry(dt);
    for (let i = W.glows.length - 1; i >= 0; i--) { W.glows[i].t += dt; if (W.glows[i].t > W.glows[i].life) W.glows.splice(i, 1); }
    for (const b of W.bodies) if (b.bounce > 0) b.bounce = Math.max(0, b.bounce - dt * 1.6);
    // 空と木
    W.cloud.x += dt * 0.010; W.cloud.y += dt * 0.004;
    W.tree.sway = 0.3 + W.wind.a * 1.2;
    W.wind.travel += dt * (0.6 + W.wind.a * 1.8);
    // 音の素
    const as = W.audioStat;
    sfx('jet', ch.pressure * (ch.grab ? 0 : 1), (ch.v - VMIN) / (VMAX - VMIN));
    sfx('impacts', as.water, as.deck, as.hit);
    sfx('windLevel', W.wind.a);
    as.water *= 0.85; as.deck *= 0.85; as.hit *= 0.85;
  };

  // ---------------------------------------------------------------
  // 進行：ひとりの浮き輪 →（風）→ 浮き輪の列がつながる
  // ---------------------------------------------------------------
  function director(dt) {
    const t = W.t, P = W.player, A0 = W.row[0];
    if (W.phase === 'solo') {
      if (t > W.tRelease || (W.rowTouched && t > 4)) release();
    } else if (W.phase === 'wind') {
      const k = U.smooth(0, 2.5, t - W.tWind);
      // 風は「列の先頭 → 女の子」の向きに吹く（少しうねる）
      const fe = W.moor.pts[0];
      let dx = P.x - fe.x, dy = P.y - fe.y;
      const d = Math.hypot(dx, dy) || 1;
      dx /= d; dy /= d;
      const sw = Math.sin(t * 0.7) * 0.25;
      const wx = dx * Math.cos(sw) - dy * Math.sin(sw), wy = dx * Math.sin(sw) + dy * Math.cos(sw);
      W.wind.x = U.lerp(W.wind.x, wx, Math.min(1, dt * 2));
      W.wind.y = U.lerp(W.wind.y, wy, Math.min(1, dt * 2));
      const wl = Math.hypot(W.wind.x, W.wind.y) || 1; W.wind.x /= wl; W.wind.y /= wl;
      const late = U.smooth(14, 22, t - W.tWind);
      W.wind.a = k * (0.8 + 0.2 * Math.sin(t * 1.3));
      // 列の先頭に引っぱり（ロープの端が風をうける）
      const ax = P.x - A0.x, ay = P.y - A0.y, ad = Math.hypot(ax, ay) || 1;
      A0.fx += ax / ad * (0.9 + 2.5 * late) * k;
      A0.fy += ay / ad * (0.9 + 2.5 * late) * k;
      // ロープの端は軽いので先に流れてくる
      const pts = W.moor.pts, e = pts[0];
      const ex = P.x - e.x, ey = P.y - e.y, ed = Math.hypot(ex, ey) || 1;
      const pull = (0.7 + 2.5 * late) * k * dt;
      e.x += ex / ed * pull; e.y += ey / ed * pull;
      if (late > 0.5) { P.fx -= ax / ad * 6 * late; P.fy -= ay / ad * 6 * late; }
      // それでも届かないときは、ロープがほどけてのびてくる
      if (t - W.tWind > 19) W.moor.len = Math.min(4.5, W.moor.len + dt * 1.0);
      // つかめる距離？
      const gap = Math.hypot(A0.x - P.x, A0.y - P.y) - A0.R - P.R;
      if ((ed < P.R + 0.42 || gap < 0.18) && !P.child.grab) startGrab();
    } else if (W.phase === 'linked') {
      W.wind.a = Math.max(0, W.wind.a - dt * 0.35);
      const lt = t - W.tLink;
      // 列のひとつずつが順に跳ねて、波の輪が広がる
      const k = Math.floor((lt - 0.45) / 0.24);
      if (k >= 0 && k < W.train.length && k >= W.cascade) {
        const r = W.train[k];
        r.bounce = 1;
        W.sim.ringWave(r.x, r.y, r.R + 0.05, 0.007);
        W.sim.disturb(r.x, r.y, r.R * 0.8, -0.006);
        W.glows.push({ x: r.x, y: r.y, t: 0, life: 1.2, R: r.R });
        sfx('chime', k);
        W.cascade = k + 1;
        if (k === W.train.length - 1) sfx('fanfare');
      }
    }
    // つないだロープをたぐり寄せる
    if (W.reel) {
      const rl = W.reel;
      rl.t += dt;
      const u = U.smooth(0, rl.dur, rl.t);
      rl.rope.len = U.lerp(rl.from, 0.26, u);
      rl.rope.pinLerp = U.smooth(0, 0.35, rl.t);
      if (rl.t > rl.dur + 0.1) W.reel = null;
    }
  }
  function release() {
    W.phase = 'wind'; W.tWind = W.t;
    W.moor.freeA = true;
    W.moor.len = 0.9;
    const e = W.moor.pts[0];
    W.sim.disturb(e.x, Math.max(0.1, e.y), 0.12, -0.008);
    W.drops.push({ x: e.x, y: e.y + 0.05, z: 0.3, vx: 0.2, vy: 0.4, vz: 0.6, r: 0.012 });
    sfx('pop');
  }
  function startGrab() {
    const ch = W.player.child;
    ch.grab = { t: 0, x: W.moor.pts[0].x, y: W.moor.pts[0].y, done: false };
    W.phase = 'grab';
  }
  function finishGrab() {
    const P = W.player, rp = W.moor;
    const e = rp.pts[0];
    rp.pinFrom = [e.x, e.y];
    rp.a = P; rp.freeA = false; rp.pinLerp = 0;
    const d = Math.hypot(rp.b.x - P.x, rp.b.y - P.y) - attachOffset(P) - attachOffset(rp.b);
    rp.len = Math.max(rp.len, d + 0.05);
    W.reel = { rope: rp, from: rp.len, t: 0, dur: 1.2 + Math.max(0, rp.len - 0.6) * 0.45 };
    W.phase = 'linked'; W.tLink = W.t; W.cascade = 0;
    W.train = [P].concat(W.row);
    for (const r of W.row) { r.windK = 0.5; }
    sfx('tie');
  }

  // ---------------------------------------------------------------
  // 女の子：向き・水鉄砲・足のバタバタ・まばたき
  // ---------------------------------------------------------------
  function stepChild(dt) {
    const P = W.player, ch = P.child, inp = W.input, t = W.t;
    let want = false;
    if (inp.down && !inp.self) { want = true; ch.lastTx = inp.x; ch.lastTy = inp.y; }
    else if (ch.minSpray > 0) want = true;
    ch.minSpray -= dt;
    if (ch.grab) want = false;
    if (want) {
      ch.targetPhi = Math.atan2(ch.lastTy - P.y, ch.lastTx - P.x);
      ch.dist = Math.hypot(ch.lastTx - P.x, ch.lastTy - P.y);
      ch.idleT = 0;
    } else {
      ch.idleT += dt;
      // ひまなときは、あちこちを見る
      ch.lookT -= dt;
      if (ch.lookT < 0 && ch.idleT > 1.2 && !ch.grab) {
        ch.lookT = U.rand(2.5, 5);
        const cands = [W.ball, W.ducks[0], W.ducks[2], W.row[2], W.df];
        const c = cands[(Math.random() * cands.length) | 0];
        ch.targetPhi = Math.atan2(c.y - P.y, c.x - P.x);
      }
    }
    if (ch.grab) {
      const g = ch.grab;
      g.t += dt;
      const e = W.moor.pts[0];
      g.x = e.x; g.y = e.y;
      ch.targetPhi = Math.atan2(g.y - P.y, g.x - P.x);
      ch.reach = U.smooth(0, 0.35, g.t);
      if (g.t > 0.45 && !g.done) { g.done = true; finishGrab(); }
      if (g.t > 0.9) { ch.grab = null; }
    } else {
      ch.reach = Math.max(0, ch.reach - dt * 3);
    }
    const dphi = U.angDiff(ch.phi, ch.targetPhi);
    const rate = want || ch.grab ? 7.5 : 1.6;
    const turn = U.clamp(dphi, -rate * dt, rate * dt);
    ch.phi += turn;
    P.av -= turn * 0.9;

    if (want) ch.pressure = Math.min(1, ch.pressure + dt / 0.2);
    else ch.pressure = Math.max(0, ch.pressure - dt / 0.13);
    const dn = Math.max(0.25, ch.dist - 0.57);
    const vt = U.clamp(speedForRange(dn), VMIN, VMAX);
    ch.v += (vt - ch.v) * Math.min(1, dt * 9);
    const strength = (ch.v - VMIN) / (VMAX - VMIN);
    ch.happy += ((ch.pressure > 0.3 && strength > 0.45 ? 1 : 0) - ch.happy) * Math.min(1, dt * 3);

    if (ch.pressure > 0.02) {
      ch.pump += dt * (3 + 6 * strength) * ch.pressure;
      ch.emitAcc += dt * (55 + 75 * ch.pressure);
      let n = 0;
      while (ch.emitAcc >= 1) { ch.emitAcc -= 1; n++; }
      for (let i = 0; i < n; i++) emitJet(P, ch, (i + 0.5) / n * dt);
      const F = 30 * (0.12 + 0.88 * (ch.v / VMAX) ** 2) * ch.pressure;
      P.fx -= Math.cos(ch.phi) * F;
      P.fy -= Math.sin(ch.phi) * F;
    } else {
      ch.pump += (Math.round(ch.pump) - ch.pump) * Math.min(1, dt * 6);
    }
    // 足のバタ足（波紋）
    ch.kickT -= dt;
    ch.kick += dt * (ch.pressure > 0.2 ? 9 : 4);
    if (ch.kickT <= 0) {
      ch.kickT = ch.splash > 0 ? 0.15 : U.rand(0.9, 2.4);
      const side = Math.random() < 0.5 ? -1 : 1;
      const fx = Math.cos(ch.phi), fy = Math.sin(ch.phi);
      const kx = P.x + fx * 0.12 - fy * 0.07 * side, ky = P.y + fy * 0.12 + fx * 0.07 * side;
      W.sim.disturb(kx, ky, 0.11, ch.splash > 0 ? 0.008 : 0.003);
      if (ch.splash > 0) {
        for (let i = 0; i < 3; i++) W.drops.push({ x: kx + fx * 0.3, y: ky + fy * 0.3, z: 0.02, vx: fx * U.rand(0.2, 0.8) + U.rand(-0.4, 0.4), vy: fy * U.rand(0.2, 0.8) + U.rand(-0.4, 0.4), vz: U.rand(1, 2), r: U.rand(0.008, 0.015) });
        sfx('splash', 0.35);
      }
    }
    ch.splash = Math.max(0, ch.splash - dt);
    ch.blinkT -= dt;
    if (ch.blinkT < 0) { ch.blink = 0.14; ch.blinkT = U.rand(2.2, 5.5); }
    ch.blink = Math.max(0, ch.blink - dt);
  }

  function emitJet(P, ch, adv) {
    const phi = ch.phi, fx = Math.cos(phi), fy = Math.sin(phi);
    const v = ch.v * (0.55 + 0.45 * ch.pressure);
    const a = ALPHA + (Math.random() - 0.5) * 0.012;
    const yaw = phi + (Math.random() - 0.5) * 0.010;
    const p = {
      x: P.x + fx * 0.57, y: P.y + fy * 0.57, z: H0 + P.z,
      vx: Math.cos(yaw) * Math.cos(a) * v + P.vx, vy: Math.sin(yaw) * Math.cos(a) * v + P.vy, vz: Math.sin(a) * v,
      seq: W.seq++, age: 0, broken: false, w: 0.55 + 0.45 * (ch.v - VMIN) / (VMAX - VMIN), sp: v,
    };
    p.x += p.vx * adv; p.y += p.vy * adv; p.z += p.vz * adv;
    W.jet.push(p);
  }

  function inPool(x, y) { return x > 0 && x < C.PW && y > 0 && y < C.PH; }

  function stepJet(dt) {
    const jet = W.jet, as = W.audioStat;
    for (let i = jet.length - 1; i >= 0; i--) {
      const p = jet[i];
      p.vz -= C.G * dt;
      const dr = 1 - 0.10 * dt;
      p.vx *= dr; p.vy *= dr;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      p.age += dt;
      if (!p.broken && ((p.vz < -1.2 && Math.random() < 0.10) || p.age > 1.1)) {
        p.broken = true;
        p.vx += U.rand(-0.25, 0.25); p.vy += U.rand(-0.25, 0.25); p.vz += U.rand(-0.2, 0.3);
      }
      let gone = false;
      // 物に当たる
      if (p.z < 0.4) {
        for (const b of W.bodies) {
          if (b.isPlayer || b.kind === 'leaf' && p.z > 0.02) continue;
          if (p.z > b.ztop + b.z) continue;
          const dx = p.x - b.x, dy = p.y - b.y;
          if (dx * dx + dy * dy > b.cr * b.cr) continue;
          const J = 0.0042;
          b.vx += (p.vx - b.vx) * J / b.mass * 2.2;
          b.vy += (p.vy - b.vy) * J / b.mass * 2.2;
          b.av += ((dx * p.vy - dy * p.vx) / (b.cr + 0.05)) * J / b.mass * 1.5;
          if (b.kind === 'ball') b.spin += (Math.random() - 0.5) * 0.4;
          if (Math.random() < 0.45) W.drops.push({ x: p.x, y: p.y, z: b.ztop * 0.8, vx: -p.vx * 0.12 + U.rand(-0.5, 0.5), vy: -p.vy * 0.12 + U.rand(-0.5, 0.5), vz: U.rand(0.6, 1.6), r: U.rand(0.006, 0.012) });
          as.hit += 1;
          if (b.kind === 'duck' && b.squeakCool <= 0 && Math.random() < 0.02) { sfx('squeak', b.L); b.squeakCool = 1.5; }
          gone = true; break;
        }
      }
      if (!gone) {
        const ip = inPool(p.x, p.y);
        if (ip && p.z <= 0) {
          const s = p.sp / VMAX;
          W.sim.disturb(p.x, p.y, 0.07 + 0.03 * s, -0.0011 - 0.0018 * s);
          W.sim.addFoam(p.x, p.y, 0.07 + 0.05 * s, 0.10 + 0.12 * s);
          if (Math.random() < 0.55) {
            const n = Math.random() < 0.3 ? 2 : 1;
            for (let k = 0; k < n; k++) W.drops.push({ x: p.x, y: p.y, z: 0.01, vx: p.vx * 0.12 + U.rand(-0.35, 0.35), vy: p.vy * 0.12 + U.rand(-0.35, 0.35), vz: U.rand(0.5, 1.3) * (0.6 + s), r: U.rand(0.005, 0.012) });
          }
          as.water += 1; gone = true;
        } else if (!ip && p.z <= C.ZD) {
          W.wet.add(p.x, p.y, 0.10, 0.10);
          if (Math.random() < 0.4) W.drops.push({ x: p.x, y: p.y, z: C.ZD + 0.01, vx: p.vx * 0.15 + U.rand(-0.3, 0.3), vy: p.vy * 0.15 + U.rand(-0.3, 0.3), vz: U.rand(0.4, 0.9), r: U.rand(0.005, 0.01) });
          as.deck += 1; gone = true;
        } else if (p.z < -1) gone = true;
      }
      if (gone) jet.splice(i, 1);
    }
  }

  function stepDrops(dt) {
    const d = W.drops;
    if (d.length > 420) d.splice(0, d.length - 420);
    for (let i = d.length - 1; i >= 0; i--) {
      const p = d[i];
      p.vz -= C.G * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      const ip = inPool(p.x, p.y);
      if (ip && p.z <= 0) {
        W.sim.disturb(p.x, p.y, 0.04, -0.0007);
        d.splice(i, 1);
      } else if (!ip && p.z <= C.ZD) {
        W.wet.add(p.x, p.y, 0.05, 0.08);
        d.splice(i, 1);
      }
    }
  }

  // ---------------------------------------------------------------
  // 力：水の抵抗・風・波の斜面・プールのゆるい流れ
  // ---------------------------------------------------------------
  function stepForces(dt) {
    const sim = W.sim, g = W.grad, t = W.t;
    for (const b of W.bodies) {
      if (b.kind === 'leaf' && b.falling) continue;
      sim.grad(b.x, b.y, g);
      const wk = b.isPlayer ? 0.25 : 1;
      b.fx -= g[0] * C.G * b.mass * 0.9 * wk;
      b.fy -= g[1] * C.G * b.mass * 0.9 * wk;
      // 風
      if (W.wind.a > 0) {
        const area = b.kind === 'ring' ? 1.3 : b.kind === 'ball' ? 0.6 : 0.12;
        b.fx += W.wind.x * W.wind.a * area * b.windK;
        b.fy += W.wind.y * W.wind.a * area * b.windK;
      }
      // ゆるい循環（放っておいても少しずつ動く）
      if (!b.isPlayer) {
        const cx = Math.sin(t * 0.05 + b.y * 0.4) * 0.03 + (b.y < 1.4 ? 0.035 : 0);
        const cy = Math.cos(t * 0.043 + b.x * 0.3) * 0.025;
        b.fx += (cx - b.vx) * b.lin * 0.6;
        b.fy += (cy - b.vy) * b.lin * 0.6;
      }
    }
  }
  function integrate(dt) {
    for (const b of W.bodies) {
      if (b.kind === 'leaf' && b.falling) continue;
      const sp = Math.hypot(b.vx, b.vy);
      const drag = (b.lin + b.quad * sp) / b.mass;
      b.vx = (b.vx + b.fx / b.mass * dt) / (1 + drag * dt);
      b.vy = (b.vy + b.fy / b.mass * dt) / (1 + drag * dt);
      b.x += b.vx * dt; b.y += b.vy * dt;
      b.av *= Math.exp(-dt * (b.kind === 'ring' ? 1.2 : 1.8));
      b.rot += b.av * dt;
      b.zPrev = b.z;
      b.z = Math.sin(W.t * 2.1 + b.bobPh) * 0.006 + Math.sin(W.t * 3.3 + b.bobPh * 2) * 0.003;
      if (b.squeakCool > 0) b.squeakCool -= dt;
      if (b.kind === 'duck') {
        if (sp > 0.05) b.rot += U.angDiff(b.rot, Math.atan2(b.vy, b.vx)) * Math.min(1, dt * sp * 4);
      }
      if (b.kind === 'ball') stepBallSpin(b, dt);
    }
  }
  function stepBallSpin(b, dt) {
    const r = b.R;
    let wx = -b.vy / r * 0.7, wy = b.vx / r * 0.7, wz = b.spin;
    b.spin *= Math.exp(-dt * 0.8);
    const wl = Math.hypot(wx, wy, wz);
    if (wl < 1e-5) return;
    const ang = wl * dt, ax = wx / wl, ay = wy / wl, az = wz / wl;
    const c = Math.cos(ang), s = Math.sin(ang), C1 = 1 - c;
    const R = [c + ax * ax * C1, ax * ay * C1 - az * s, ax * az * C1 + ay * s,
      ay * ax * C1 + az * s, c + ay * ay * C1, ay * az * C1 - ax * s,
      az * ax * C1 - ay * s, az * ay * C1 + ax * s, c + az * az * C1];
    const M = b.M, N = new Array(9);
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) N[i * 3 + j] = R[i * 3] * M[j] + R[i * 3 + 1] * M[3 + j] + R[i * 3 + 2] * M[6 + j];
    b.M = N;
  }

  function collide(first) {
    const bs = W.bodies, n = bs.length;
    for (let i = 0; i < n; i++) {
      const a = bs[i];
      if (a.kind === 'leaf' && a.falling) continue;
      for (let j = i + 1; j < n; j++) {
        const b = bs[j];
        if (b.kind === 'leaf' && b.falling) continue;
        if (a.kind === 'leaf' && b.kind === 'leaf') continue;
        const dx = b.x - a.x, dy = b.y - a.y;
        const md = a.cr + b.cr;
        const d2 = dx * dx + dy * dy;
        if (d2 >= md * md) continue;
        const d = Math.sqrt(d2) || 1e-4, nx = dx / d, ny = dy / d;
        const wa = 1 / a.mass, wb = 1 / b.mass;
        const ov = (md - d) / (wa + wb);
        a.x -= nx * ov * wa; a.y -= ny * ov * wa;
        b.x += nx * ov * wb; b.y += ny * ov * wb;
        const vr = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
        if (vr < 0) {
          const e = 0.35;
          const jn = -(1 + e) * vr / (wa + wb);
          a.vx -= nx * jn * wa; a.vy -= ny * jn * wa;
          b.vx += nx * jn * wb; b.vy += ny * jn * wb;
          // こすれて回る
          const vt = (b.vx - a.vx) * -ny + (b.vy - a.vy) * nx;
          a.av += vt * 0.6 * wa / (wa + wb); b.av -= vt * 0.6 * wb / (wa + wb);
          if (first && -vr > 0.12) bumpSound(a, b, -vr, (a.x + b.x) / 2, (a.y + b.y) / 2);
        }
        if (W.phase === 'solo' && ((a.isPlayer && b.rowIndex != null) || (b.isPlayer && a.rowIndex != null))) W.rowTouched = true;
      }
    }
  }
  function bumpSound(a, b, v, x, y) {
    const key = a.kind + b.kind;
    const now = W.t;
    const last = W.bumpCool.get(a) || -9;
    if (now - last < 0.18) return;
    W.bumpCool.set(a, now);
    const kinds = [a.kind, b.kind];
    const vol = U.clamp(v / 1.2, 0.1, 1);
    if (kinds.includes('duck')) {
      const d = a.kind === 'duck' ? a : b;
      if (d.squeakCool <= 0) { sfx('squeak', d.L); d.squeakCool = 0.8; }
    } else if (kinds.includes('ball')) sfx('pon', vol);
    else if (kinds.includes('leaf')) return;
    else sfx('bump', vol, a.isPlayer || b.isPlayer ? 0.8 : 1.15);
    W.sim.disturb(x, y, 0.1, -0.004 * vol);
  }
  function walls() {
    for (const b of W.bodies) {
      if (b.kind === 'leaf' && b.falling) continue;
      const r = b.cr;
      let hit = 0;
      if (b.x < r) { hit = Math.max(hit, -b.vx); b.x = r; if (b.vx < 0) b.vx = -b.vx * 0.3; }
      if (b.x > C.PW - r) { hit = Math.max(hit, b.vx); b.x = C.PW - r; if (b.vx > 0) b.vx = -b.vx * 0.3; }
      if (b.y < r) { hit = Math.max(hit, -b.vy); b.y = r; if (b.vy < 0) b.vy = -b.vy * 0.3; }
      if (b.y > C.PH - r) { hit = Math.max(hit, b.vy); b.y = C.PH - r; if (b.vy > 0) b.vy = -b.vy * 0.3; }
      if (hit > 0.18 && b.kind !== 'leaf') {
        const now = W.t, last = W.bumpCool.get(b) || -9;
        if (now - last > 0.25) {
          W.bumpCool.set(b, now);
          const vol = U.clamp(hit / 1.2, 0.1, 1);
          if (b.kind === 'ring') sfx('wall', vol); else if (b.kind === 'ball') sfx('pon', vol * 0.7);
          W.sim.disturb(b.x, b.y, b.R, -0.006 * vol);
          for (let i = 0; i < Math.round(vol * 8); i++) {
            const ex = U.clamp(b.x, 0.02, C.PW - 0.02), ey = U.clamp(b.y, 0.02, C.PH - 0.02);
            const wx = b.x - r < 0.05 ? -1 : b.x + r > C.PW - 0.05 ? 1 : 0;
            const wy = b.y - r < 0.05 ? -1 : b.y + r > C.PH - 0.05 ? 1 : 0;
            W.drops.push({ x: ex + wx * r, y: ey + wy * r, z: 0.03, vx: wx * U.rand(0.1, 0.7) + U.rand(-0.4, 0.4), vy: wy * U.rand(0.1, 0.7) + U.rand(-0.4, 0.4), vz: U.rand(0.8, 1.8), r: U.rand(0.006, 0.013) });
          }
        }
      }
    }
  }

  // 浮いている物が動くと波ができる／上下にゆれると小さな輪ができる
  function stepWaterCoupling(dt) {
    const sim = W.sim;
    for (const b of W.bodies) {
      if (b.kind === 'leaf') continue;
      const sp = Math.hypot(b.vx, b.vy);
      if (sp > 0.03) {
        const fx = b.vx / sp, fy = b.vy / sp, R = b.R;
        const amt = 0.22 * sp * dt * Math.min(1.2, R / 0.4 + 0.2);
        sim.disturb(b.x + fx * R * 0.92, b.y + fy * R * 0.92, R * 0.42, amt);
        sim.disturb(b.x - fx * R * 0.92, b.y - fy * R * 0.92, R * 0.48, -amt * 0.85);
        if (sp > 0.45 && b.kind === 'ring') sim.addFoam(b.x - fx * R * 1.0, b.y - fy * R * 1.0, R * 0.35, 0.03 * sp);
      }
      const dz = b.z - b.zPrev;
      if (Math.abs(dz) > 1e-5) sim.disturb(b.x, b.y, b.R * 0.9, -dz * 0.18);
    }
  }

  // 葉っぱ：ときどき木から落ちてきて、浮いて流れる
  let leafTimer = 9;
  function stepLeaves(dt) {
    leafTimer -= dt;
    if (leafTimer < 0) {
      leafTimer = U.rand(14, 26);
      const floating = W.leaves.filter(l => !l.falling);
      if (floating.length > 7) {
        const old = floating[0];
        W.leaves.splice(W.leaves.indexOf(old), 1);
        W.bodies.splice(W.bodies.indexOf(old), 1);
      }
      const a = Math.random() * 6.283, r = Math.random() * 2.2;
      addLeaf(U.clamp(W.tree.x + Math.cos(a) * r - 1.4, 0.4, C.PW - 0.4), U.clamp(W.tree.y + Math.sin(a) * r + 2.6, 0.4, C.PH - 0.4), 2.2);
    }
    for (const l of W.leaves) {
      l.op = Math.min(1, l.op + dt * 1.5);
      if (l.falling) {
        l.vz = -0.45;
        l.z += l.vz * dt;
        l.x += Math.sin(W.t * 2.3 + l.bobPh) * 0.25 * dt + W.wind.x * W.wind.a * 0.6 * dt;
        l.y += Math.cos(W.t * 1.7 + l.bobPh) * 0.15 * dt + W.wind.y * W.wind.a * 0.6 * dt;
        l.rot += dt * 2.0;
        if (l.z <= 0) {
          l.z = 0; l.falling = false; W.bodies.push(l);
          if (inPool(l.x, l.y)) W.sim.ringWave(l.x, l.y, 0.05, 0.002);
        }
      }
    }
  }

  // トンボ：飛ぶ・止まる・浮き輪に止まる・水面にちょんと触れる
  function stepDragonfly(dt) {
    const d = W.df, P = W.player;
    d.t -= dt;
    d.wing += dt * 60;
    const nearJet = () => {
      for (let i = 0; i < W.jet.length; i += 3) {
        const p = W.jet[i];
        if (Math.abs(p.x - d.x) < 0.6 && Math.abs(p.y - d.y) < 0.6) return true;
      }
      return false;
    };
    const pickTarget = () => {
      const r = Math.random();
      const cx = U.clamp(P.x + U.rand(-2.6, 2.6), 0.5, C.PW - 0.5), cy = U.clamp(P.y + U.rand(-2.0, 2.0), 0.5, C.PH - 0.5);
      if (r < 0.22) {
        const rings = W.bodies.filter(b => b.kind === 'ring' && Math.hypot(b.vx, b.vy) < 0.15 && Math.hypot(b.x - P.x, b.y - P.y) < 4);
        if (rings.length) {
          const ring = rings[(Math.random() * rings.length) | 0];
          d.state = 'toPerch'; d.perch = { b: ring, a: Math.random() * 6.283 };
          return;
        }
      }
      if (r < 0.35) { d.state = 'toDip'; d.tx = cx; d.ty = cy; d.tz = 0.0; return; }
      d.state = 'fly'; d.tx = cx; d.ty = cy; d.tz = U.rand(0.35, 0.9);
    };
    let tx = d.tx, ty = d.ty, tz = d.tz;
    if (d.state === 'toPerch' || d.state === 'perch') {
      const b = d.perch.b, a = d.perch.a + b.rot;
      const rr = b.R - b.r;
      tx = b.x + Math.cos(a) * rr; ty = b.y + Math.sin(a) * rr; tz = b.ztop + b.z + 0.01;
    }
    if (d.state === 'perch') {
      d.x = tx; d.y = ty; d.z = tz; d.vx = d.vy = d.vz = 0;
      const b = d.perch.b;
      if (d.t < 0 || Math.hypot(b.vx, b.vy) > 0.3 || nearJet()) { d.t = U.rand(0.5, 1.2); d.state = 'fly'; d.tx = d.x + U.rand(-1.5, 1.5); d.ty = d.y + U.rand(-1.5, 1.5); d.tz = 0.8; }
      return;
    }
    if (d.state === 'hover') {
      d.vx *= 0.9; d.vy *= 0.9; d.vz *= 0.9;
      d.x += Math.sin(W.t * 7) * 0.002; d.z += Math.sin(W.t * 5) * 0.001;
      if (d.t < 0 || nearJet()) pickTarget();
      return;
    }
    // 目標へ（すっと加速して、ぴたっと止まる）
    const dx = tx - d.x, dy = ty - d.y, dz = tz - d.z;
    const dist = Math.hypot(dx, dy, dz);
    const maxV = 2.0;
    const want = Math.min(maxV, dist * 3.2);
    const k = Math.min(1, dt * 7);
    d.vx += (dx / (dist || 1) * want - d.vx) * k;
    d.vy += (dy / (dist || 1) * want - d.vy) * k;
    d.vz += (dz / (dist || 1) * want - d.vz) * k;
    d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt;
    const sp = Math.hypot(d.vx, d.vy);
    if (sp > 0.2) d.heading += U.angDiff(d.heading, Math.atan2(d.vy, d.vx)) * Math.min(1, dt * 10);
    if (dist < 0.04) {
      if (d.state === 'toPerch') { d.state = 'perch'; d.t = U.rand(4, 9); }
      else if (d.state === 'toDip') {
        if (inPool(d.x, d.y)) W.sim.ringWave(d.x, d.y, 0.03, 0.0025);
        d.state = 'fly'; d.tz = 0.6; d.tx = d.x + U.rand(-0.5, 0.5); d.ty = d.y + U.rand(-0.5, 0.5);
      } else { d.state = 'hover'; d.t = U.rand(0.6, 2.2); }
    }
  }

  // 影（シェーダへ渡す）
  W.shadowList = function () {
    const out = [];
    const push = (x, y, r, rin, op, soft) => out.push({ x, y, r, rin, op, soft });
    const P = W.player;
    push(P.x, P.y, P.R, 0, 0.78, 0.035);
    for (const b of W.bodies) {
      if (b === P) continue;
      if (b.kind === 'ring') push(b.x, b.y, b.R, b.R - b.r * 2, b.op, 0.03);
      else if (b.kind === 'ball') push(b.x, b.y, b.R, 0, 0.75, 0.04);
      else if (b.kind === 'duck') push(b.x, b.y, b.L * 0.40, 0, 0.45, 0.04);
    }
    const d = W.df;
    if (d.z < 0.3) push(d.x, d.y, 0.035, 0, 0.35, 0.03);
    return out.slice(0, 16);
  };

  W.VMIN = VMIN; W.VMAX = VMAX;
})(window.A02);
