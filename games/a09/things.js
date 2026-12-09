// スコップ・ボール・アヒル・ホース・落ち葉・粒
(function (root) {
  'use strict';
  const SIM = root.SIM;
  const NX = SIM.NX, NY = SIM.NY;
  const SND = () => root.SND;
  const ENV = { L: [-0.55, -0.55, 0.63], handleDir: [0.55, 0.83], time: 0 };

  function ground(x, y) { return SIM.bilin(SIM.T, x, y); }
  function depth(x, y) { return SIM.bilin(SIM.W, x, y); }
  function grad(arr, x, y, e) {
    return [(SIM.bilin(arr, x + e, y) - SIM.bilin(arr, x - e, y)) / (2 * e), (SIM.bilin(arr, x, y + e) - SIM.bilin(arr, x, y - e)) / (2 * e)];
  }
  function inBox(x, y, m) { return x > m && y > m && x < NX - m && y < NY - m; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function rnd(a, b) { return a + Math.random() * (b - a); }

  // ---------------- 粒 ----------------
  const parts = [];
  function sandColor(wet) {
    const t = clamp(wet, 0, 1);
    return [Math.round(224 - t * 85), Math.round(201 - t * 86), Math.round(160 - t * 78)];
  }
  function spray(x, y, z, n, spd, wet, dir) {
    const c = sandColor(wet);
    for (let i = 0; i < n; i++) {
      let a = rnd(0, Math.PI * 2);
      if (dir) a = Math.atan2(dir[1], dir[0]) + rnd(-0.9, 0.9);
      const s = rnd(0.3, 1) * spd;
      parts.push({ k: 0, x, y, z: z + rnd(0, 0.6), vx: Math.cos(a) * s, vy: Math.sin(a) * s, vz: rnd(4, 11), r: rnd(0.22, 0.55), c: c, life: 2 });
    }
  }
  function splash(x, y, z, n, spd) {
    for (let i = 0; i < n; i++) {
      const a = rnd(0, Math.PI * 2), s = rnd(0.2, 1) * spd;
      parts.push({ k: 1, x, y, z, vx: Math.cos(a) * s, vy: Math.sin(a) * s, vz: rnd(5, 13), r: rnd(0.18, 0.4), life: 1.5 });
    }
    parts.push({ k: 3, x, y, z, r: 1, life: 0.8, max: 0.8 });
  }
  function puff(x, y, z, wet) {
    const c = sandColor(wet);
    for (let i = 0; i < 6; i++) parts.push({ k: 2, x: x + rnd(-2, 2), y: y + rnd(-2, 2), z: z + 0.5, vx: rnd(-1.5, 1.5), vy: rnd(-1.5, 1.5), vz: rnd(0.5, 1.5), r: rnd(1.2, 2.4), c: c, life: 0.7, max: 0.7 });
  }
  // 飛んでいく砂のかたまり
  const clods = [];
  function throwClod(x0, y0, z0, x1, y1, amount, wet, rad) {
    clods.push({ x0, y0, z0, x1, y1, t: 0, dur: 0.42, amount, wet, rad, x: x0, y: y0, z: z0 });
  }

  function updateParts(dt) {
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      p.life -= dt;
      if (p.life <= 0) { parts.splice(i, 1); continue; }
      if (p.k === 0 || p.k === 1) {
        p.vz -= 38 * dt;
        p.x += p.vx * dt * 3; p.y += p.vy * dt * 3; p.z += p.vz * dt;
        const gz = inBox(p.x, p.y, 0.5) ? ground(p.x, p.y) + depth(p.x, p.y) : 9.6;
        if (p.z < gz) { if (p.k === 1) { parts.splice(i, 1); continue; } p.z = gz; p.vx *= 0.3; p.vy *= 0.3; p.vz = 0; p.life = Math.min(p.life, 0.35); }
      } else if (p.k === 2) {
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.r += dt * 2.5;
      }
    }
    for (let i = clods.length - 1; i >= 0; i--) {
      const c = clods[i];
      c.t += dt / c.dur;
      const t = Math.min(1, c.t);
      c.x = c.x0 + (c.x1 - c.x0) * t; c.y = c.y0 + (c.y1 - c.y0) * t;
      const gz = ground(c.x1, c.y1);
      c.z = c.z0 + (gz - c.z0) * t + Math.sin(t * Math.PI) * 9;
      if (c.t >= 1) {
        SIM.deposit(c.x1, c.y1, c.amount, c.rad, c.wet);
        puff(c.x1, c.y1, gz + 1, c.wet);
        spray(c.x1, c.y1, gz + 1.5, 10, 3.5, c.wet);
        if (depth(c.x1, c.y1) > 0.3) splash(c.x1, c.y1, gz + depth(c.x1, c.y1), 12, 4);
        SND() && SND().thud(Math.min(1, c.amount / 300));
        clods.splice(i, 1);
      }
    }
  }

  // ---------------- スコップ ----------------
  const shovel = { bypassN: 0, x: 92, y: 98, z: 0.4, ang: -2.2, tilt: 0, load: 0, loadWet: 0.3, mode: 'rest', t: 0, tx: 92, ty: 98, plan: null, lastX: 0, lastY: 0, carveAcc: 0, busy: 0, pokes: 0, sx: 0, sy: 0 };
  shovel.ang = Math.atan2(-ENV.handleDir[1], -ENV.handleDir[0]);

  function nearestPath(x, y) {
    const P = SIM.PATH; let best = 1e9, bi = 0;
    for (let i = 0; i < P.length; i++) { const d = (P[i][0] - x) ** 2 + (P[i][1] - y) ** 2; if (d < best) { best = d; bi = i; } }
    const a = P[Math.max(0, bi - 1)], b = P[Math.min(P.length - 1, bi + 1)];
    const tx = b[0] - a[0], ty = b[1] - a[1], tl = Math.hypot(tx, ty) || 1;
    return { x: P[bi][0], y: P[bi][1], d: Math.sqrt(best), tx: tx / tl, ty: ty / tl };
  }
  function digPlan(x, y) {
    // 押した場所から、どう掘るかを決める（ねらいが少しずれても大丈夫なように）
    const M = SIM.MOUNT;
    let lenR = 5.6, widR = 5.6, px = x, py = y, ax = 1, ay = 0;
    const np = nearestPath(x, y);
    const dm = Math.hypot(x - M.x, y - M.y);
    let onMount = false;
    if (dm < M.r + 3) {
      // 砂山：溝の線にそって、まんなかを長く掘る
      onMount = true;
      const q = nearestPath(x + (M.x - x) * 0.2, y);
      px = x + (q.x - x) * 0.6; py = y + (q.y - y) * 0.6;
      ax = q.tx; ay = q.ty; lenR = 12.5; widR = 5.6;
    }
    px = clamp(px, 2, NX - 2); py = clamp(py, 2, NY - 2);
    // 盛る場所：溝から遠ざかる向き
    let ox, oy;
    if (onMount) { const sd = Math.sign((y - np.y) * np.tx - (x - np.x) * np.ty) || (Math.random() < 0.5 ? -1 : 1); ox = -np.ty * sd; oy = np.tx * sd; }
    else if (np.d > 2.5) { ox = (x - np.x) / np.d; oy = (y - np.y) / np.d; }
    else { const sd = Math.random() < 0.5 ? -1 : 1; ox = -np.ty * sd; oy = np.tx * sd; }
    const dist = widR + (onMount ? 9.5 : 7.5);
    let qx = clamp(px + ox * dist + rnd(-2, 2), 6, NX - 6), qy = clamp(py + oy * dist + rnd(-2, 2), 6, NY - 6);
    let guard = 0;
    while (SIM.isRock(qx, qy) && guard++ < 12) { qx = clamp(qx + ox * 3, 4, NX - 4); qy = clamp(qy + oy * 3, 4, NY - 4); }
    return { x: px, y: py, lenR, widR, ax, ay, strength: 1, dx: qx, dy: qy };
  }

  // 岩の脇をまわる道
  function bypassPts(side) {
    const RK = SIM.ROCK;
    const a = nearestPath(RK.x - RK.rx - 5, RK.y), c = nearestPath(RK.x + RK.rx + 6, RK.y);
    const mid = [RK.x + 1, RK.y + side * (RK.ry + 4.2)];
    const pts = [];
    for (let t = 0; t <= 1.0001; t += 0.1) {
      const u = 1 - t;
      const bx = 2 * mid[0] - (a.x + c.x) / 2, by = 2 * mid[1] - (a.y + c.y) / 2;
      pts.push([u * u * a.x + 2 * u * t * bx + t * t * c.x, u * u * a.y + 2 * u * t * by + t * t * c.y]);
    }
    return pts;
  }
  function nearRockSide(x, y) {
    const RK = SIM.ROCK;
    const e = Math.hypot((x - RK.x) / (RK.rx + 9), (y - RK.y) / (RK.ry + 9));
    return e < 1;
  }
  function rockSide(x, y) {
    const side = Math.sign(y - SIM.ROCK.y) || (Math.random() < 0.5 ? -1 : 1);
    return { side, pts: bypassPts(side) };
  }

  function press(x, y) {
    shovel.tx = x; shovel.ty = y;
    if (shovel.mode === 'rest' || shovel.mode === 'hint' || shovel.mode === 'settle') { shovel.mode = 'hover'; }
    shovel.held = true;
    shovel.lastX = x; shovel.lastY = y; shovel.carveAcc = 0;
  }
  function move(x, y) {
    shovel.tx = x; shovel.ty = y;
  }
  function dragTo(x, y) {
    // 溝をひく
    shovel.tx = x; shovel.ty = y;
    if (shovel.mode !== 'drag') { shovel.mode = 'drag'; shovel.lastX = shovel.x; shovel.lastY = shovel.y; }
  }
  function release() { shovel.held = false; if (shovel.mode === 'drag' || shovel.mode === 'hover') shovel.mode = 'settle'; }

  function tapDig(x, y, auto) {
    if (shovel.mode === 'scoop' || shovel.mode === 'clink') { shovel.queue = { x, y, auto }; return; }
    shovel.held = false;
    if (SIM.isRock(x, y)) {
      shovel.mode = 'clink'; shovel.t = 0; shovel.sx = shovel.x; shovel.sy = shovel.y;
      shovel.cx = x; shovel.cy = y; shovel.next = rockSide(x, y);
      return;
    }
    if (nearRockSide(x, y) && !auto && shovel.bypassN < 2) {
      startBypass(rockSide(x, y));
      return;
    }
    shovel.plan = digPlan(x, y);
    shovel.mode = 'scoop'; shovel.t = 0; shovel.sx = shovel.x; shovel.sy = shovel.y; shovel.sz = shovel.z; shovel.done = false; shovel.thrown = false;
  }

  function startBypass(rs) {
    const s = shovel;
    s.bypassN = (s.bypassN || 0) + 1;
    s.mode = 'bypass'; s.t = 0; s.bp = rs.pts; s.bside = rs.side; s.bi = 0; s.sx = s.x; s.sy = s.y; s.sz = s.z;
  }
  function hintPoke(x, y) {
    if (shovel.mode !== 'rest' && shovel.mode !== 'hint') return;
    shovel.mode = 'hint'; shovel.t = 0; shovel.sx = shovel.x; shovel.sy = shovel.y; shovel.hx = x; shovel.hy = y;
  }

  function easeInOut(t) { return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }

  function updateShovel(dt) {
    const s = shovel;
    const hd = ENV.handleDir;
    const baseAng = Math.atan2(-hd[1], -hd[0]); // 刃の先が指の場所、柄は手前
    const gz = (x, y) => inBox(x, y, 0.5) ? Math.max(ground(x, y), ground(x, y) + depth(x, y) * 0.2) : 9.6;
    if (s.mode === 'hover') {
      s.x += (s.tx - s.x) * Math.min(1, dt * 18); s.y += (s.ty - s.y) * Math.min(1, dt * 18);
      s.z += (gz(s.x, s.y) + 5 - s.z) * Math.min(1, dt * 12);
      s.ang += angDiff(s.ang, baseAng) * Math.min(1, dt * 10);
      s.tilt += (0.25 - s.tilt) * Math.min(1, dt * 10);
    } else if (s.mode === 'drag') {
      const ox = s.x, oy = s.y;
      s.x += (s.tx - s.x) * Math.min(1, dt * 22); s.y += (s.ty - s.y) * Math.min(1, dt * 22);
      const mvx = s.x - ox, mvy = s.y - oy, ml = Math.hypot(mvx, mvy);
      const onRock = inBox(s.x, s.y, 0.5) && SIM.isRock(s.x, s.y);
      const tz = onRock ? ground(s.x, s.y) + 1.5 : gz(s.x, s.y) + 0.2;
      s.z += (tz - s.z) * Math.min(1, dt * 16);
      if (ml > 0.05) {
        const a = Math.atan2(mvy, mvx);
        // 刃を進む向きへ
        s.ang += angDiff(s.ang, a) * Math.min(1, dt * 6);
      }
      s.tilt += (0.6 - s.tilt) * Math.min(1, dt * 10);
      const d = Math.hypot(s.x - s.lastX, s.y - s.lastY);
      if (d > 1.4) {
        if (onRock) {
          if (!s.rockClinked) { SND() && SND().clink(); s.rockClinked = true; }
        } else {
          s.rockClinked = false;
          const r = SIM.carve(s.lastX, s.lastY, s.x, s.y, 3.7);
          if (r.amount > 0.5) {
            const nx = -(s.y - s.lastY) / d, ny = (s.x - s.lastX) / d;
            spray(s.x, s.y, s.z + 0.5, 3, 2.5, r.wet, [nx, ny]);
            spray(s.x, s.y, s.z + 0.5, 3, 2.5, r.wet, [-nx, -ny]);
            SND() && SND().scrape(Math.min(1, r.amount / 25));
            if (depth(s.x, s.y) > 0.3 && Math.random() < 0.4) splash(s.x, s.y, gz(s.x, s.y) + depth(s.x, s.y), 4, 2);
          }
        }
        s.lastX = s.x; s.lastY = s.y;
      }
    } else if (s.mode === 'settle' || s.mode === 'rest') {
      const tz = gz(s.x, s.y) + 0.4;
      s.z += (tz - s.z) * Math.min(1, dt * 6);
      s.tilt += (0 - s.tilt) * Math.min(1, dt * 6);
      if (s.mode === 'settle' && Math.abs(s.z - tz) < 0.1) s.mode = 'rest';
    } else if (s.mode === 'scoop') {
      s.t += dt;
      const P = s.plan;
      const t = s.t;
      const gzP = gz(P.x, P.y);
      if (t < 0.16) {
        const u = easeInOut(t / 0.16);
        s.x = s.sx + (P.x - s.sx) * u; s.y = s.sy + (P.y - s.sy) * u;
        s.z = s.sz + (gzP + 6 - s.sz) * u;
        s.ang += angDiff(s.ang, baseAng) * 0.3;
        s.tilt = 0.3;
      } else if (t < 0.28) {
        const u = (t - 0.16) / 0.12;
        s.x = P.x; s.y = P.y;
        s.z = gzP + 6 - u * 6.5;
        s.tilt = 0.3 + u * 0.6;
      } else if (!s.done) {
        s.done = true;
        const r = SIM.scoop(P.x, P.y, P.ax, P.ay, P.lenR, P.widR, P.strength);
        s.load = r.amount; s.loadWet = r.wet;
        spray(P.x, P.y, gzP + 0.5, 18, 4, r.wet);
        if (depth(P.x, P.y) > 0.3) splash(P.x, P.y, gzP + depth(P.x, P.y), 10, 3.5);
        SND() && SND().dig(Math.min(1, r.amount / 300));
        root.GAME && root.GAME.onDig(P.x, P.y);
      } else if (t < 0.5) {
        const u = easeInOut((t - 0.28) / 0.22);
        s.z = ground(P.x, P.y) + u * 9;
        s.tilt = 0.9 - u * 0.9;
        s.x = P.x + (P.dx - P.x) * u * 0.35; s.y = P.y + (P.dy - P.y) * u * 0.35;
      } else if (!s.thrown) {
        s.thrown = true;
        if (s.load > 1) {
          const rad = clamp(Math.sqrt(s.load) * 0.42, 4, 9);
          throwClod(s.x, s.y, s.z + 1, P.dx, P.dy, s.load, s.loadWet, rad);
          SND() && SND().whoosh();
        }
        s.load = 0;
      } else if (t < 0.75) {
        const u = (t - 0.5) / 0.25;
        s.tilt = -0.5 * Math.sin(u * Math.PI);
        s.z += (gz(s.x, s.y) + 3 - s.z) * Math.min(1, dt * 8);
      } else {
        s.mode = s.held ? 'hover' : 'settle';
        if (s.queue) { const q = s.queue; s.queue = null; tapDig(q.x, q.y, q.auto); }
      }
    } else if (s.mode === 'clink') {
      s.t += dt;
      const t = s.t;
      const rz = ground(s.cx, s.cy);
      if (t < 0.14) {
        const u = easeInOut(t / 0.14);
        s.x = s.sx + (s.cx - s.sx) * u; s.y = s.sy + (s.cy - s.sy) * u; s.z = rz + 5 - u * 4.6; s.tilt = 0.6;
      } else if (!s.clinked) {
        s.clinked = true;
        SND() && SND().clink();
        parts.push({ k: 4, x: s.cx, y: s.cy, z: rz + 0.3, r: 1, life: 0.35, max: 0.35 });
        for (let i = 0; i < 5; i++) parts.push({ k: 0, x: s.cx, y: s.cy, z: rz + 0.3, vx: rnd(-2, 2), vy: rnd(-2, 2), vz: rnd(6, 10), r: rnd(0.15, 0.3), c: [150, 146, 140], life: 1 });
      } else if (t < 0.42) {
        const u = (t - 0.14) / 0.28;
        s.z = rz + 0.4 + Math.sin(u * Math.PI) * 6;
        s.ang += Math.sin(t * 60) * 0.04;
        s.tilt = 0.6 - u;
        const p0 = s.next.pts[0];
        s.x = s.cx + (p0[0] - s.cx) * easeInOut(u); s.y = s.cy + (p0[1] - s.cy) * easeInOut(u);
      } else {
        s.clinked = false;
        startBypass(s.next);
      }
    } else if (s.mode === 'bypass') {
      // 岩の脇をぐるっと掘る
      s.t += dt;
      const P = s.bp;
      if (s.t < 0.2) {
        const u = easeInOut(s.t / 0.2);
        s.x = s.sx + (P[0][0] - s.sx) * u; s.y = s.sy + (P[0][1] - s.sy) * u; s.z = s.sz + (gz(P[0][0], P[0][1]) + 1 - s.sz) * u;
        s.lastX = P[0][0]; s.lastY = P[0][1];
      } else {
        const f = Math.min(P.length - 1, (s.t - 0.2) / 1.1 * (P.length - 1));
        const i = Math.floor(f), fr = f - i;
        const a = P[i], b = P[Math.min(P.length - 1, i + 1)];
        s.x = a[0] + (b[0] - a[0]) * fr; s.y = a[1] + (b[1] - a[1]) * fr;
        s.z += (gz(s.x, s.y) + 0.2 - s.z) * Math.min(1, dt * 16);
        s.ang += angDiff(s.ang, Math.atan2(b[1] - a[1], b[0] - a[0])) * Math.min(1, dt * 8);
        s.tilt = 0.6;
        const d = Math.hypot(s.x - s.lastX, s.y - s.lastY);
        if (d > 1.2) {
          const nx = -(s.y - s.lastY) / d, ny = (s.x - s.lastX) / d;
          // 外側（岩と反対）へ盛る
          const out = (nx * (s.x - SIM.ROCK.x) + ny * (s.y - SIM.ROCK.y)) >= 0 ? 1 : -1;
          const r = SIM.carve(s.lastX, s.lastY, s.x, s.y, 5.6, 4.2, out);
          spray(s.x, s.y, s.z + 0.5, 5, 3, r.wet, [nx * out, ny * out]);
          SND() && SND().scrape(1);
          if (Math.random() < 0.5) SND() && SND().dig(0.4);
          s.lastX = s.x; s.lastY = s.y;
        }
        if (f >= P.length - 1) { s.mode = s.held ? 'hover' : 'settle'; root.GAME && root.GAME.onDig(s.x, s.y); }
      }
    } else if (s.mode === 'hint') {
      s.t += dt;
      const t = s.t;
      const tgz = gz(s.hx, s.hy);
      if (t < 0.6) {
        const u = easeInOut(t / 0.6);
        s.x = s.sx + (s.hx - s.sx) * u; s.y = s.sy + (s.hy - s.sy) * u;
        s.z = tgz + 3 + Math.sin(u * Math.PI) * 7;
        s.ang += angDiff(s.ang, baseAng) * 0.1;
      } else if (t < 2.4) {
        const u = (t - 0.6) / 1.8;
        s.x = s.hx; s.y = s.hy;
        s.z = tgz + 1 + Math.abs(Math.sin(u * Math.PI * 3)) * 3.5;
        s.tilt = 0.5 * Math.abs(Math.sin(u * Math.PI * 3));
        if (Math.sin(u * Math.PI * 3) * Math.sin((u - dt / 1.8) * Math.PI * 3) <= 0 && u > 0.05) { SND() && SND().tick(); spray(s.hx, s.hy, tgz + 0.3, 3, 1.5, 0.3); }
      } else { s.mode = 'settle'; }
    }
  }
  function angDiff(a, b) { let d = b - a; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; }

  // ---------------- ボール ----------------
  const ball = { x: 34, y: 60, z: 7, vx: 0, vy: 0, vz: 0, r: 5.0, Q: [1, 0, 0, 0, 1, 0, 0, 0, 1], held: false, air: false, floating: false, spin: 0 };
  function rotQ(ax, ay, az, th) {
    const c = Math.cos(th), s = Math.sin(th), t = 1 - c;
    const R = [t * ax * ax + c, t * ax * ay - s * az, t * ax * az + s * ay,
      t * ax * ay + s * az, t * ay * ay + c, t * ay * az - s * ax,
      t * ax * az - s * ay, t * ay * az + s * ax, t * az * az + c];
    const Q = ball.Q, M = new Array(9);
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) M[i * 3 + j] = R[i * 3] * Q[j] + R[i * 3 + 1] * Q[3 + j] + R[i * 3 + 2] * Q[6 + j];
    // 正規直交化
    const a = [M[0], M[3], M[6]], b = [M[1], M[4], M[7]];
    let l = Math.hypot(a[0], a[1], a[2]); a[0] /= l; a[1] /= l; a[2] /= l;
    const dd = a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    b[0] -= dd * a[0]; b[1] -= dd * a[1]; b[2] -= dd * a[2];
    l = Math.hypot(b[0], b[1], b[2]); b[0] /= l; b[1] /= l; b[2] /= l;
    const c3 = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    ball.Q = [a[0], b[0], c3[0], a[1], b[1], c3[1], a[2], b[2], c3[2]];
  }

  function moveFloater(o, dt, r, minDepth, follow) {
    // 水に浮いているものを流れにのせる。岸にはのりあげない
    let wx = 0, wy = 0, n = 0;
    for (let a = 0; a < 5; a++) {
      const px = a === 0 ? o.x : o.x + Math.cos(a * 1.57) * r * 0.6, py = a === 0 ? o.y : o.y + Math.sin(a * 1.57) * r * 0.6;
      if (!inBox(px, py, 0.5)) continue;
      wx += SIM.bilin(SIM.VX, px, py); wy += SIM.bilin(SIM.VY, px, py); n++;
    }
    if (n) { wx /= n; wy /= n; }
    const k = Math.min(1, follow * dt);
    o.vx += (wx * 0.8 + (o.wx || 0) - o.vx) * k; o.vy += (wy * 0.8 + (o.wy || 0) - o.vy) * k;
    const sp = Math.hypot(o.vx, o.vy);
    if (sp > 9) { o.vx *= 9 / sp; o.vy *= 9 / sp; }
    stepBlocked(o, dt, r, (x, y) => depth(x, y) < minDepth && ground(x, y) > ground(o.x, o.y) - 0.2);
  }
  function stepBlocked(o, dt, r, blocked) {
    let nx = o.x + o.vx * dt, ny = o.y + o.vy * dt;
    const sp = Math.hypot(o.vx, o.vy);
    if (sp > 0.001) {
      const lx = nx + o.vx / sp * r * 0.8, ly = ny + o.vy / sp * r * 0.8;
      if (!inBox(lx, ly, 0.6) || blocked(lx, ly)) {
        // 進めない：斜面の向きで反射
        const g = inBox(lx, ly, 2) ? grad(SIM.T, lx, ly, 1.2) : [lx < 1 ? -1 : lx > NX - 1 ? 1 : 0, ly < 1 ? -1 : ly > NY - 1 ? 1 : 0];
        let gl = Math.hypot(g[0], g[1]);
        if (gl < 1e-4) { o.vx *= -0.3; o.vy *= -0.3; return; }
        const ux = g[0] / gl, uy = g[1] / gl;
        const vd = o.vx * ux + o.vy * uy;
        if (vd > 0) { o.vx -= 1.5 * vd * ux; o.vy -= 1.5 * vd * uy; }
        nx = o.x + o.vx * dt; ny = o.y + o.vy * dt;
        const lx2 = nx + ux * 0, ly2 = ny;
        if (!inBox(lx2, ly2, r * 0.5) || blocked(nx, ny)) return;
      }
    }
    o.x = clamp(nx, r * 0.6, NX - r * 0.6); o.y = clamp(ny, r * 0.6, NY - r * 0.6);
  }

  function updateBall(dt) {
    const b = ball;
    if (b.held) {
      const ox = b.x, oy = b.y;
      b.x += (b.tx - b.x) * Math.min(1, dt * 14); b.y += (b.ty - b.y) * Math.min(1, dt * 14);
      b.x = clamp(b.x, b.r * 0.7, NX - b.r * 0.7); b.y = clamp(b.y, b.r * 0.7, NY - b.r * 0.7);
      const tz = Math.max(ground(b.x, b.y) + depth(b.x, b.y), ground(b.x, b.y)) + b.r + 7;
      b.z += (tz - b.z) * Math.min(1, dt * 10);
      b.vx = (b.x - ox) / dt; b.vy = (b.y - oy) / dt;
      const sp = Math.hypot(b.vx, b.vy);
      if (sp > 0.01) rotQ(-b.vy / sp, b.vx / sp, 0, sp * dt / b.r * 0.4);
      b.air = true; b.vz = 0;
      return;
    }
    const g = ground(b.x, b.y), d = depth(b.x, b.y);
    const surf = g + d;
    const floating = d > b.r * 0.38;
    const restZ = floating ? surf + b.r * 0.3 : g + b.r;
    if (b.air) {
      b.vz -= 40 * dt;
      b.z += b.vz * dt;
      const sp0 = Math.hypot(b.vx, b.vy);
      if (sp0 > 14) { b.vx *= 14 / sp0; b.vy *= 14 / sp0; }
      b.x = clamp(b.x + b.vx * dt, b.r * 0.6, NX - b.r * 0.6); b.y = clamp(b.y + b.vy * dt, b.r * 0.6, NY - b.r * 0.6);
      if (b.z <= restZ) {
        if (floating) { splash(b.x, b.y, surf, 14, 4); SND() && SND().splash(0.6); b.air = false; b.z = restZ; b.vz = 0; b.vx *= 0.4; b.vy *= 0.4; }
        else if (b.vz < -7) { b.z = restZ; b.vz = -b.vz * 0.42; SND() && SND().bounce(Math.min(1, -b.vz / 15)); spray(b.x, b.y, g, 6, 2, SIM.bilin(SIM.WET, b.x, b.y)); }
        else { b.air = false; b.z = restZ; b.vz = 0; }
      }
      const sp = Math.hypot(b.vx, b.vy);
      if (sp > 0.01) rotQ(-b.vy / sp, b.vx / sp, 0, sp * dt / b.r);
      return;
    }
    if (floating) {
      // ビーチボールは風で少しずつ流される
      const wa = 0.25 * Math.sin(ENV.time * 0.05);
      b.wx = Math.cos(wa) * 0.12; b.wy = Math.sin(wa) * 0.12;
      moveFloater(b, dt, b.r, 0.8, 1.6);
      b.z += (restZ + Math.sin(ENV.time * 2.1) * 0.12 - b.z) * Math.min(1, dt * 6);
      const sp = Math.hypot(b.vx, b.vy);
      if (sp > 0.01) rotQ(-b.vy / sp, b.vx / sp, 0, sp * dt / b.r * 0.6);
      rotQ(0, 0, 1, dt * 0.15 * Math.sin(ENV.time * 0.3));
    } else {
      const gr = grad(SIM.T, b.x, b.y, 1.6);
      const G = 26;
      b.vx -= gr[0] * G * dt; b.vy -= gr[1] * G * dt;
      const fr = Math.exp(-(d > 0.2 ? 2.2 : 1.1) * dt);
      b.vx *= fr; b.vy *= fr;
      if (d > 0.2) { // 浅い水の流れにも押される
        b.vx += (SIM.bilin(SIM.VX, b.x, b.y) - b.vx) * Math.min(1, dt * 1.6);
        b.vy += (SIM.bilin(SIM.VY, b.x, b.y) - b.vy) * Math.min(1, dt * 1.6);
      }
      const sp = Math.hypot(b.vx, b.vy);
      if (sp < 0.05) { b.vx = 0; b.vy = 0; }
      const z0 = g;
      stepBlocked(b, dt, b.r, (x, y) => ground(x, y) - z0 > b.r * 0.9);
      b.z = ground(b.x, b.y) + b.r;
      if (sp > 0.01) rotQ(-b.vy / sp, b.vx / sp, 0, sp * dt / b.r);
    }
  }

  // ---------------- アヒル ----------------
  const duck = { x: 171, y: 65, z: 1, yaw: 2.4, vx: 0, vy: 0, vz: 0, sc: 1.1, pitch: 0.06, floating: false, held: false, jump: 0, wander: Math.random() * 10, spin: 0 };
  function updateDuck(dt) {
    const k = duck;
    if (k.held) {
      const ox = k.x, oy = k.y;
      k.x += (k.tx - k.x) * Math.min(1, dt * 14); k.y += (k.ty - k.y) * Math.min(1, dt * 14);
      k.x = clamp(k.x, 5, NX - 5); k.y = clamp(k.y, 5, NY - 5);
      k.vx = (k.x - ox) / dt; k.vy = (k.y - oy) / dt;
      k.z += (ground(k.x, k.y) + depth(k.x, k.y) + 6 - k.z) * Math.min(1, dt * 10);
      k.pitch += (Math.sin(ENV.time * 6) * 0.05 - k.pitch) * 0.2;
      k.air = true;
      return;
    }
    const g = ground(k.x, k.y), d = depth(k.x, k.y);
    const surf = g + d;
    const floating = d > 1.25;
    const restZ = floating ? surf - 1.25 + Math.sin(ENV.time * 1.6 + 1) * 0.12 : g - 0.2;
    if (k.air) {
      k.vz -= 40 * dt; k.z += k.vz * dt;
      k.x = clamp(k.x + k.vx * dt, 5, NX - 5); k.y = clamp(k.y + k.vy * dt, 5, NY - 5);
      if (k.z <= restZ) {
        k.air = false; k.z = restZ; k.vz = 0; k.vx *= 0.3; k.vy *= 0.3;
        if (floating) { splash(k.x, k.y, surf, 12, 3.5); SND() && SND().splash(0.5); } else SND() && SND().bounce(0.5);
      }
      return;
    }
    if (floating) {
      if (!k.floating) { k.floating = true; root.GAME && root.GAME.onDuckFloat(); }
      moveFloater(k, dt, 5, 1.0, 0.9);
      k.wander += dt * 0.2;
      const sp = Math.hypot(k.vx, k.vy);
      // ゆっくり向きをかえる
      const target = sp > 0.6 ? Math.atan2(k.vy, k.vx) : k.yaw + Math.sin(k.wander) * 0.4;
      k.yaw += angDiff(k.yaw, target) * Math.min(1, dt * 0.4) + k.spin * dt;
      k.spin *= Math.exp(-dt * 1.2);
      k.z += (restZ - k.z) * Math.min(1, dt * 4);
      k.pitch = Math.sin(ENV.time * 1.3) * 0.04;
    } else {
      k.floating = false;
      k.vx *= 0.8; k.vy *= 0.8;
      k.z += (restZ - k.z) * Math.min(1, dt * 4);
      k.pitch += (0.08 - k.pitch) * 0.1;
      k.yaw += k.spin * dt; k.spin *= Math.exp(-dt * 2);
    }
    if (k.jump > 0) k.jump -= dt;
  }
  function pokeDuck() {
    const k = duck;
    k.vz = 9; k.air = true; k.z += 0.2; k.spin = (Math.random() < 0.5 ? -1 : 1) * 2.5;
    SND() && SND().squeak();
  }

  // ---------------- 落ち葉 ----------------
  const leaves = [];
  let leafTimer = 6;
  function addLeaf(x, y) {
    const hue = Math.random();
    const col = hue < 0.4 ? [196, 150, 40] : hue < 0.75 ? [176, 96, 38] : [120, 140, 50];
    leaves.push({ x: x !== undefined ? x : rnd(20, NX - 10), y: y !== undefined ? y : rnd(10, NY - 10), z: 60, vz: -4, ph: rnd(0, 6), rot: rnd(0, 6), spin: rnd(-1, 1), col, s: rnd(1.6, 2.4), state: 'fall', age: 0, alpha: 1 });
  }
  function updateLeaves(dt, dtr) {
    leafTimer -= dtr;
    if (leafTimer <= 0) { leafTimer = rnd(9, 18); if (leaves.length < 9) addLeaf(); }
    for (let i = leaves.length - 1; i >= 0; i--) {
      const l = leaves[i];
      l.age += dtr;
      if (l.state === 'fall') {
        l.ph += dtr * 2.2;
        l.z -= dtr * 5.5;
        l.x += Math.sin(l.ph) * dtr * 6; l.y += Math.cos(l.ph * 0.7) * dtr * 3;
        l.rot += dtr * l.spin * 2 + Math.sin(l.ph) * dtr;
        const gz = inBox(l.x, l.y, 0.5) ? ground(l.x, l.y) + depth(l.x, l.y) : 9.6;
        if (l.z <= gz) { l.z = gz; l.state = 'land'; if (inBox(l.x, l.y, 0.5) && depth(l.x, l.y) > 0.15) parts.push({ k: 3, x: l.x, y: l.y, z: gz, r: 0.4, life: 0.8, max: 0.8 }); }
      } else {
        if (inBox(l.x, l.y, 1) && depth(l.x, l.y) > 0.12) {
          const o = { x: l.x, y: l.y, vx: l.vx || 0, vy: l.vy || 0 };
          moveFloater(o, dt, 1, 0.05, 2.5);
          l.x = o.x; l.y = o.y; l.vx = o.vx; l.vy = o.vy;
          l.rot += dt * 0.3 * Math.sin(l.age * 0.5 + l.ph);
          l.z = ground(l.x, l.y) + depth(l.x, l.y);
        }
        if (l.age > 70) l.alpha -= dtr * 0.2;
        if (l.alpha <= 0) leaves.splice(i, 1);
      }
    }
  }

  // ---------------- 描画（2D、世界座標） ----------------
  function shadowOff(z) { const L = ENV.L; const k = 1 / L[2]; return [-L[0] * z * k, -L[1] * z * k]; }

  function drawShadowBlob(ctx, x, y, rx, ry, rot, a) {
    ctx.save();
    ctx.translate(x, y); ctx.rotate(rot); ctx.scale(rx, ry);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0, `rgba(40,28,15,${a})`); g.addColorStop(1, 'rgba(40,28,15,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 1, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function shovelPath(ctx) {
    // 刃（先が x=0、柄の方が +x）
    ctx.beginPath();
    ctx.moveTo(-0.3, 0);
    ctx.bezierCurveTo(0.4, -2.2, 3.0, -3.4, 6.8, -3.1);
    ctx.bezierCurveTo(8.8, -2.9, 10.0, -1.6, 10.4, -0.8);
    ctx.lineTo(10.4, 0.8);
    ctx.bezierCurveTo(10.0, 1.6, 8.8, 2.9, 6.8, 3.1);
    ctx.bezierCurveTo(3.0, 3.4, 0.4, 2.2, -0.3, 0);
    ctx.closePath();
  }
  function drawShovel(ctx) {
    const s = shovel;
    const gz = inBox(s.x, s.y, 0.5) ? ground(s.x, s.y) : 9.6;
    const h = Math.max(0, s.z - gz);
    const so = shadowOff(h + 1.2);
    const sc = 1 + h * 0.012;
    // 影
    ctx.save();
    ctx.translate(s.x + so[0], s.y + so[1]); ctx.rotate(s.ang); ctx.scale(sc * (1 - s.tilt * 0.15), sc);
    ctx.globalAlpha = Math.max(0.12, 0.38 - h * 0.012);
    ctx.filter = `blur(${(0.25 + h * 0.03).toFixed(2)}px)`;
    ctx.fillStyle = '#2a1c0e';
    shovelPath(ctx); ctx.fill();
    ctx.fillRect(10, -0.6, 3, 1.2);
    roundRect(ctx, 12.6, -1.25, 11.5, 2.5, 1.25); ctx.fill();
    ctx.restore();
    // 本体
    ctx.save();
    ctx.translate(s.x, s.y); ctx.rotate(s.ang); ctx.scale(sc * (1 - s.tilt * 0.15), sc);
    // 柄（木）
    const hg = ctx.createLinearGradient(0, -1.25, 0, 1.25);
    hg.addColorStop(0, '#e7c48f'); hg.addColorStop(0.35, '#d1a265'); hg.addColorStop(1, '#8a5f31');
    ctx.fillStyle = hg;
    roundRect(ctx, 12.6, -1.25, 11.5, 2.5, 1.25); ctx.fill();
    ctx.strokeStyle = 'rgba(110,70,30,0.35)'; ctx.lineWidth = 0.12;
    for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(13.5 + i * 2.5, -0.5 + i * 0.3); ctx.lineTo(17 + i * 2.6, -0.3 + i * 0.3); ctx.stroke(); }
    // 首（金属）
    const ng = ctx.createLinearGradient(0, -0.7, 0, 0.7);
    ng.addColorStop(0, '#d9dde0'); ng.addColorStop(0.5, '#9aa1a6'); ng.addColorStop(1, '#5c6267');
    ctx.fillStyle = ng; ctx.fillRect(10, -0.7, 3.0, 1.4);
    ctx.fillStyle = '#7b8287'; ctx.fillRect(12.2, -1.0, 0.7, 2.0);
    // 刃（赤くぬった鉄）
    const bg = ctx.createRadialGradient(5.5, -0.8, 0.5, 5.2, 0, 5);
    bg.addColorStop(0, '#f2584a'); bg.addColorStop(0.55, '#d0302a'); bg.addColorStop(1, '#8e1712');
    ctx.fillStyle = bg; shovelPath(ctx); ctx.fill();
    // へこみの陰
    ctx.save(); shovelPath(ctx); ctx.clip();
    const cg = ctx.createLinearGradient(0, -3, 0, 3);
    cg.addColorStop(0, 'rgba(255,255,255,0.28)'); cg.addColorStop(0.3, 'rgba(255,255,255,0)'); cg.addColorStop(0.75, 'rgba(0,0,0,0.0)'); cg.addColorStop(1, 'rgba(0,0,0,0.3)');
    ctx.fillStyle = cg; ctx.fillRect(-1, -4, 12, 8);
    // 先のはげた銀色
    ctx.fillStyle = 'rgba(205,210,214,0.85)';
    ctx.beginPath(); ctx.ellipse(0.6, 0, 1.3, 1.9, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    ctx.strokeStyle = 'rgba(90,15,10,0.6)'; ctx.lineWidth = 0.18; shovelPath(ctx); ctx.stroke();
    // すくった砂
    if (s.load > 1 || (s.mode === 'drag' && s.z - gz < 1)) {
      const amt = s.mode === 'drag' ? 0.35 : Math.min(1, s.load / 250);
      const c = sandColor(s.mode === 'drag' ? 0.3 : s.loadWet);
      const lg = ctx.createRadialGradient(4.8, -0.8, 0.3, 5.2, 0, 3.2 + amt);
      lg.addColorStop(0, `rgb(${c[0] + 18},${c[1] + 16},${c[2] + 12})`); lg.addColorStop(1, `rgb(${c[0] - 30},${c[1] - 30},${c[2] - 26})`);
      ctx.fillStyle = lg;
      ctx.beginPath(); ctx.ellipse(5.4, 0, 3.2 + amt * 1.2, 2.2 + amt * 0.8, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = `rgba(${c[0] - 50},${c[1] - 50},${c[2] - 45},0.5)`;
      for (let i = 0; i < 8; i++) { ctx.beginPath(); ctx.arc(3.5 + (i * 37 % 7) * 0.55, -1.4 + (i * 53 % 6) * 0.5, 0.18, 0, Math.PI * 2); ctx.fill(); }
    }
    ctx.restore();
  }
  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.arc(x + w - r, y + r, r, -Math.PI / 2, Math.PI / 2); ctx.lineTo(x + r, y + h); ctx.arc(x + r, y + r, r, Math.PI / 2, Math.PI * 1.5); ctx.closePath();
  }

  // ホース
  const HOSEPTS = [[-36, 6], [-22, 13], [-10, 21], [-2, 27], [4.5, 31.5], [11, 35.2]];
  function drawHose(ctx, time, flow) {
    const H = SIM.HOSE;
    const so = shadowOff(1.6);
    ctx.save();
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const path = () => { ctx.beginPath(); ctx.moveTo(HOSEPTS[0][0], HOSEPTS[0][1]); for (let i = 1; i < HOSEPTS.length - 1; i++) { const a = HOSEPTS[i], b = HOSEPTS[i + 1]; ctx.quadraticCurveTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); } const e = HOSEPTS[HOSEPTS.length - 1]; ctx.lineTo(e[0], e[1]); };
    ctx.save(); ctx.translate(so[0], so[1]); ctx.strokeStyle = 'rgba(40,28,15,0.3)'; ctx.lineWidth = 3.2; ctx.filter = 'blur(0.6px)'; path(); ctx.stroke(); ctx.restore();
    ctx.strokeStyle = '#1f6b2a'; ctx.lineWidth = 2.8; path(); ctx.stroke();
    ctx.strokeStyle = '#2f8f3a'; ctx.lineWidth = 2.0; path(); ctx.stroke();
    ctx.save(); ctx.translate(-0.45, -0.55); ctx.strokeStyle = 'rgba(190,240,190,0.55)'; ctx.lineWidth = 0.55; path(); ctx.stroke(); ctx.restore();
    // ノズル（真ちゅう）
    const e = HOSEPTS[HOSEPTS.length - 1], p = HOSEPTS[HOSEPTS.length - 2];
    const a = Math.atan2(e[1] - p[1], e[0] - p[0]);
    ctx.save(); ctx.translate(e[0], e[1]); ctx.rotate(a);
    const ng = ctx.createLinearGradient(0, -1.4, 0, 1.4);
    ng.addColorStop(0, '#f6dc8a'); ng.addColorStop(0.45, '#c9a13f'); ng.addColorStop(1, '#7c5c1c');
    ctx.fillStyle = ng; roundRect(ctx, -1.2, -1.5, 4.2, 3.0, 0.8); ctx.fill();
    ctx.fillStyle = '#5e4413'; ctx.beginPath(); ctx.ellipse(3.0, 0, 0.45, 1.0, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    // 水のすじ
    const nx = e[0] + Math.cos(a) * 3.2, ny = e[1] + Math.sin(a) * 3.2;
    const fz = 0.35 + 0.65 * flow;
    ctx.save();
    for (let i = 0; i < 3; i++) {
      ctx.strokeStyle = i === 0 ? `rgba(200,225,240,${0.35 * fz})` : `rgba(255,255,255,${0.45 * fz})`;
      ctx.lineWidth = i === 0 ? 1.7 : 0.45;
      ctx.beginPath();
      const j = i === 0 ? 0 : (i - 1.5) * 0.5;
      ctx.moveTo(nx, ny + j * 0.3);
      ctx.quadraticCurveTo((nx + H.x) / 2 + 1, (ny + H.y) / 2 - 1.5 + j, H.x + j, H.y + j * 0.4);
      ctx.stroke();
    }
    // きらきら流れる粒
    for (let i = 0; i < 6; i++) {
      const t = (time * 2.2 + i / 6) % 1;
      const u = 1 - t;
      const cx = (nx + H.x) / 2 + 1, cy = (ny + H.y) / 2 - 1.5;
      const x = u * u * nx + 2 * u * t * cx + t * t * H.x, y = u * u * ny + 2 * u * t * cy + t * t * H.y;
      ctx.fillStyle = `rgba(255,255,255,${0.7 * fz})`;
      ctx.beginPath(); ctx.arc(x, y, 0.35, 0, Math.PI * 2); ctx.fill();
    }
    // 落ちるところの輪
    for (let i = 0; i < 3; i++) {
      const t = (time * 1.4 + i / 3) % 1;
      ctx.strokeStyle = `rgba(255,255,255,${(1 - t) * 0.5 * fz})`; ctx.lineWidth = 0.3;
      ctx.beginPath(); ctx.ellipse(H.x, H.y, 1 + t * 4.5, 1 + t * 4.5, 0, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.fillStyle = `rgba(255,255,255,${0.35 * fz})`;
    ctx.beginPath(); ctx.arc(H.x, H.y, 1.4 + Math.sin(time * 20) * 0.2, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    ctx.restore();
  }

  function drawLeaf(ctx, l) {
    const gz = inBox(l.x, l.y, 0.5) ? ground(l.x, l.y) + depth(l.x, l.y) : 9.6;
    const h = Math.max(0, l.z - gz);
    const so = shadowOff(h + 0.2);
    ctx.save();
    ctx.globalAlpha = l.alpha;
    ctx.save(); ctx.translate(l.x + so[0], l.y + so[1]); ctx.rotate(l.rot);
    ctx.fillStyle = `rgba(40,28,15,${Math.max(0.08, 0.3 - h * 0.006)})`;
    ctx.beginPath(); ctx.ellipse(0, 0, l.s * 1.3, l.s * 0.6, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    ctx.translate(l.x, l.y); ctx.rotate(l.rot);
    const flip = l.state === 'fall' ? Math.cos(l.ph * 1.3) : 1;
    ctx.scale(1, 0.35 + 0.65 * Math.abs(flip));
    const c = l.col;
    ctx.fillStyle = `rgb(${c[0]},${c[1]},${c[2]})`;
    ctx.beginPath();
    ctx.moveTo(-l.s * 1.4, 0);
    ctx.quadraticCurveTo(0, -l.s * 1.0, l.s * 1.4, 0);
    ctx.quadraticCurveTo(0, l.s * 1.0, -l.s * 1.4, 0);
    ctx.fill();
    ctx.strokeStyle = `rgba(${c[0] - 60},${c[1] - 60},${c[2] - 30},0.7)`; ctx.lineWidth = 0.12;
    ctx.beginPath(); ctx.moveTo(-l.s * 1.9, 0); ctx.lineTo(l.s * 1.2, 0); ctx.stroke();
    ctx.restore();
  }

  function drawParts(ctx) {
    for (const p of parts) {
      if (p.k === 0) {
        const gz = inBox(p.x, p.y, 0.5) ? ground(p.x, p.y) : 9.6;
        const so = shadowOff(Math.max(0, p.z - gz));
        ctx.fillStyle = 'rgba(40,28,15,0.2)';
        ctx.beginPath(); ctx.arc(p.x + so[0], p.y + so[1], p.r, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = `rgb(${p.c[0]},${p.c[1]},${p.c[2]})`;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
      } else if (p.k === 1) {
        ctx.fillStyle = 'rgba(235,245,255,0.8)';
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
      } else if (p.k === 2) {
        const a = p.life / p.max;
        ctx.fillStyle = `rgba(${p.c[0]},${p.c[1]},${p.c[2]},${0.35 * a})`;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
      } else if (p.k === 3) {
        const t = 1 - p.life / p.max;
        ctx.strokeStyle = `rgba(255,255,255,${0.6 * (1 - t)})`; ctx.lineWidth = 0.35;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r + t * 6, 0, Math.PI * 2); ctx.stroke();
      } else if (p.k === 4) {
        const t = 1 - p.life / p.max;
        ctx.fillStyle = `rgba(255,255,240,${0.8 * (1 - t)})`;
        ctx.beginPath(); ctx.arc(p.x, p.y, 1 + t * 3, 0, Math.PI * 2); ctx.fill();
      }
    }
    for (const c of clods) {
      const gz = ground(c.x, c.y);
      const so = shadowOff(Math.max(0, c.z - gz));
      const r = Math.min(4, 1.5 + Math.sqrt(c.amount) * 0.12);
      drawShadowBlob(ctx, c.x + so[0], c.y + so[1], r * 1.3, r * 1.1, 0, 0.35);
      const col = sandColor(c.wet);
      const g = ctx.createRadialGradient(c.x - r * 0.3, c.y - r * 0.3, r * 0.2, c.x, c.y, r);
      g.addColorStop(0, `rgb(${col[0] + 20},${col[1] + 18},${col[2] + 14})`); g.addColorStop(1, `rgb(${col[0] - 35},${col[1] - 35},${col[2] - 30})`);
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.ellipse(c.x, c.y, r, r * 0.85, c.t * 3, 0, Math.PI * 2); ctx.fill();
    }
  }

  // ヒントの光の輪
  const hint = { x: 0, y: 0, a: 0, on: false, t: 0 };
  function drawHint(ctx, time) {
    if (hint.a <= 0.01) return;
    for (let i = 0; i < 2; i++) {
      const t = (time * 0.7 + i * 0.5) % 1;
      ctx.strokeStyle = `rgba(255,255,235,${hint.a * 0.55 * (1 - t)})`;
      ctx.lineWidth = 0.9 * (1 - t) + 0.2;
      ctx.beginPath(); ctx.arc(hint.x, hint.y, 3 + t * 9, 0, Math.PI * 2); ctx.stroke();
    }
  }

  function separate() {
    // ボールとアヒルが重ならないように
    const b = ball, k = duck;
    if (b.held || k.held) return;
    const dx = b.x - k.x, dy = b.y - k.y, d = Math.hypot(dx, dy) || 0.01;
    const min = b.r + 4.6 * k.sc;
    if (d < min && Math.abs(b.z - k.z - 2) < 6) {
      const push = (min - d) * 0.5, ux = dx / d, uy = dy / d;
      b.x += ux * push; b.y += uy * push; k.x -= ux * push; k.y -= uy * push;
      const rv = (b.vx - k.vx) * ux + (b.vy - k.vy) * uy;
      if (rv < 0) { b.vx -= rv * ux; b.vy -= rv * uy; k.vx += rv * ux * 0.5; k.vy += rv * uy * 0.5; }
    }
  }
  function update(dt, dtr, time, flow) {
    ENV.time = time;
    updateShovel(dtr);
    updateBall(dt);
    updateDuck(dt);
    separate();
    updateParts(dtr);
    updateLeaves(dt, dtr);
    hint.a += ((hint.on ? 1 : 0) - hint.a) * Math.min(1, dtr * 3);
  }

  function drawUnder(ctx, time, flow) {
    for (const l of leaves) if (l.state !== 'fall') drawLeaf(ctx, l);
    drawHose(ctx, time, flow);
    drawHint(ctx, time);
  }
  function drawOver(ctx, time) {
    drawParts(ctx);
    drawShovel(ctx);
    for (const l of leaves) if (l.state === 'fall') drawLeaf(ctx, l);
  }

  root.THINGS = { ENV, bypassPts, nearestPath, shovel, ball, duck, leaves, hint, parts, press, move, dragTo, release, tapDig, hintPoke, pokeDuck, addLeaf, update, drawUnder, drawOver, splash, spray, ground, depth };
})(window);
