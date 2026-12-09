/* a14 たいこポンッと豆はこび — 本体 */
(function () {
  'use strict';
  const S = window.A14Scene, A = window.A14Audio;
  const TAU = Math.PI * 2, SIN = S.SIN, COS = S.COS;
  const G = 12;
  const canvas = document.getElementById('c');
  const ctx = canvas.getContext('2d');
  let W = 0, Hp = 0, dpr = 1;

  const game = {
    t: 0, st: 'play', taps: 0, lastInput: -10, lastDemo: 0, firstDemo: false,
    plateCount: 0, slotNext: 0, doneT: 0, canReturn: false, chimed: false, seqI: 0,
    sun: 0.95, sunBoost: 0, shake: 0, stickerPulse: 0, rattleT: 0, happyT: 0
  };
  let beans = [];
  const ripples = [], glints = [];

  /* ---------- お皿の置き場所（中心から外へ、2段3段と山になる） ---------- */
  const slots = [];
  [{ n: 19, R: 0.31, k: 0 }, { n: 12, R: 0.2, k: 1 }, { n: 7, R: 0.1, k: 2 }].forEach(function (L) {
    for (let i = 0; i < L.n; i++) {
      const r = L.R * Math.sqrt((i + 0.5) / L.n), a = i * 2.39996 + L.k * 0.7;
      slots.push({ x: r * Math.cos(a), z: r * Math.sin(a), y: 0.035 + S.BR * 0.62 + L.k * S.BR * 0.95 + 0.02 * (1 - r / 0.35) });
    }
  });
  function slotPos(i) {
    const s = slots[Math.min(i, slots.length - 1)], p = S.L.plate;
    const extra = i >= slots.length ? (i - slots.length + 1) * S.BR * 0.5 : 0;
    return [p.x + s.x, s.y + extra, p.z + s.z];
  }

  function mkBean(x, z) {
    return {
      x: x, y: S.H, z: z, vx: 0, vy: 0, vz: 0, rot: Math.random() * TAU, vrot: 0,
      st: 'head', exitT: 0, slot: -1, settle: 9, wait: 0, fly: null,
      tone: Math.floor(Math.random() * 3), hil: Math.random() < 0.65
    };
  }

  /* ---------- 枡 ---------- */
  const MS = 0.42, MH = 0.3, MT = 0.035;
  const masu = { x: 0, y: 0, z: 0, tilt: 0, tv: 0, yaw: 0.05, hop: 0, hv: 0, state: 'sit', t: 0, content: 18, emitted: 0, wobDur: 0.5, fx0: 0, fz0: 0 };
  const heap = [];
  (function () {
    for (let i = 0; i < 12; i++) {
      const r = 0.135 * Math.sqrt((i + 0.5) / 12), a = i * 2.4;
      heap.push({ p: [r * Math.cos(a), MH - 0.01 + 0.02 * (1 - r / 0.14), r * Math.sin(a)], rot: Math.random() * TAU, tone: i % 3, hil: i % 2 === 0 });
    }
    for (let i = 0; i < 6; i++) {
      const r = 0.07 * Math.sqrt((i + 0.5) / 6), a = i * 2.4 + 1;
      heap.push({ p: [r * Math.cos(a), MH + 0.05, r * Math.sin(a)], rot: Math.random() * TAU, tone: (i + 1) % 3, hil: i % 2 === 1 });
    }
  })();
  function mxf(lx, ly, lz) {
    const c = Math.cos(masu.tilt), s = Math.sin(masu.tilt);
    const zr = lz - MS / 2;
    const y2 = ly * c - zr * s, z2 = ly * s + zr * c + MS / 2;
    const cy = Math.cos(masu.yaw), sy = Math.sin(masu.yaw);
    return [masu.x + lx * cy - z2 * sy, masu.y + masu.hop + y2, masu.z + lx * sy + z2 * cy];
  }
  function mrot(nx, ny, nz) {
    const c = Math.cos(masu.tilt), s = Math.sin(masu.tilt);
    const y2 = ny * c - nz * s, z2 = ny * s + nz * c;
    const cy = Math.cos(masu.yaw), sy = Math.sin(masu.yaw);
    return [nx * cy - z2 * sy, y2, nx * sy + z2 * cy];
  }
  function masuReset() {
    const m = S.L.masu0;
    masu.x = m.x; masu.z = m.z; masu.y = S.H; masu.tilt = 0; masu.tv = 0; masu.hop = 0; masu.hv = 0;
    masu.state = 'sit'; masu.t = 0; masu.content = heap.length; masu.emitted = 0; masu.yaw = 0.05;
  }

  /* ---------- ばち ---------- */
  const bachi = { hx: 0.5, hz: -0.5, hb: 0.6, since: 9 };

  const pointer = { down: false, x: 0, y: 0, lsx: 0, lsy: 0, lastT: -9 };

  function resize() {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    W = Math.max(1, window.innerWidth); Hp = Math.max(1, window.innerHeight);
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(Hp * dpr);
    canvas.style.width = W + 'px'; canvas.style.height = Hp + 'px';
    S.layout(W, Hp, dpr);
    if (masu.state === 'floor') { masu.x = S.L.masuFloor.x; masu.z = S.L.masuFloor.z; }
  }

  function init() {
    resize();
    masuReset();
    beans = S.L.beans0.map(function (p) { return mkBean(p[0], p[1]); });
    const h = S.L.home; bachi.hx = h.x + 0.2; bachi.hz = h.z - 0.5;
  }

  /* ---------- たたく ---------- */
  function insideBody(sx, sy) {
    const x = (sx - S.ox) / S.sc, v = (sy - S.oy) / S.sc;
    if (Math.abs(x) > 1.075) return false;
    const top = Math.sqrt(Math.max(0, 1 - x * x)) * SIN - S.H * COS;
    const bot = Math.sqrt(Math.max(0, 1.0 - x * x)) * SIN + 0.04;
    return v > top && v < bot;
  }

  function hitAt(sx, sy, power) {
    const h = S.toHead(sx, sy);
    let x = h[0], z = h[1];
    const r = Math.hypot(x, z);
    let rim = false;
    if (r > 0.97) {
      if (insideBody(sx, sy)) { rim = true; x = x / r * 0.99; z = z / r * 0.99; }
      else { x = x / r * 0.8; z = z / r * 0.8; }
    }
    strike(x, z, power, rim, false, true);
  }

  function strike(x, z, power, rim, demo, counted) {
    A.drum(power, rim);
    ripples.push({ x: x, z: z, t0: game.t, p: rim ? 0.35 : power });
    bachi.hx = x; bachi.hz = z; bachi.hb = 0; bachi.since = 0;
    if (counted) game.taps++;
    const pw = rim ? power * 0.65 : power;
    const mk = S.L.mark;
    for (const b of beans) {
      if (b.st !== 'head') continue;
      if (!demo && game.st === 'play' && Math.hypot(b.x - mk.x, b.z - mk.z) < S.MARK_R) { toPlate(b); continue; }
      if (b.y - S.H > 0.1) { b.vy += 0.8 * pw; continue; }
      const dTap = Math.hypot(b.x - x, b.z - z);
      const near = 1 - Math.min(1, dTap / 1.8) * 0.45;
      const hgt = (0.13 + Math.random() * 0.12) * pw * near + 0.04;
      const v0 = Math.sqrt(2 * G * hgt), T = 2 * v0 / G;
      let dx = 0, dz = 0;
      if (!demo) {
        const mx = mk.x - b.x, mz = mk.z - b.z, md = Math.hypot(mx, mz) || 1;
        const step = Math.min(md * 0.9 + 0.01, (0.1 + Math.random() * 0.07) * (0.6 + 0.4 * pw));
        dx = mx / md * step; dz = mz / md * step;
        const ja = Math.random() * TAU, jr = Math.random() * 0.05 * Math.min(1, md / 0.4);
        dx += Math.cos(ja) * jr; dz += Math.sin(ja) * jr;
        if (dTap > 0.01) {
          const k = 0.035 * (1 - Math.min(1, dTap / 1.2));
          dx += (b.x - x) / dTap * k; dz += (b.z - z) / dTap * k;
        }
      } else {
        const ja = Math.random() * TAU; dx = Math.cos(ja) * 0.02; dz = Math.sin(ja) * 0.02;
      }
      b.vx = dx / T; b.vz = dz / T; b.vy = v0; b.y = S.H + 0.001;
      b.vrot = (Math.random() - 0.5) * 16;
    }
    if (masu.state === 'sit') {
      masu.tv += (1.2 + Math.random() * 1.2) * pw;
      masu.hv = Math.max(masu.hv, 0.7 * pw);
      masu.yaw += (Math.random() - 0.5) * 0.06;
    }
  }

  /* ---------- 飛ぶ豆（放物線で目的地へ） ---------- */
  function launch(b, tx, ty, tz, T, dest) {
    b.st = 'fly';
    b.fly = { t: 0, T: T, dest: dest, tx: tx, ty: ty, tz: tz };
    b.vx = (tx - b.x) / T; b.vz = (tz - b.z) / T;
    b.vy = (ty - b.y) / T + 0.5 * G * T;
    b.vrot = (Math.random() - 0.5) * 18;
  }
  function toPlate(b) {
    b.slot = game.slotNext++;
    const p = slotPos(b.slot);
    const d = Math.hypot(p[0] - b.x, p[2] - b.z);
    launch(b, p[0], p[1], p[2], 0.42 + d * 0.09, 'plate');
    game.stickerPulse = 1;
    A.pop();
  }
  function headTarget(avoidMasu) {
    const mk = S.L.mark;
    for (let k = 0; k < 30; k++) {
      const a = Math.random() * TAU, r = 0.12 + Math.sqrt(Math.random()) * 0.7;
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      if (avoidMasu && Math.hypot(x - masu.x, z - masu.z) < 0.4) continue;
      if (Math.hypot(x - mk.x, z - mk.z) < 0.34) continue;
      let ok = true;
      for (const o of beans) if (o.st === 'fly' && o.fly.dest === 'head' && Math.hypot(o.fly.tx - x, o.fly.tz - z) < S.BR * 1.6) { ok = false; break; }
      if (ok) return [x, z];
    }
    return [-mk.x * 0.5, -mk.z * 0.5];
  }

  function emitFromMasu() {
    if (masu.content <= 0) return;
    masu.content--; masu.emitted++;
    const h = heap[masu.content];
    const p = mxf(h.p[0] + (Math.random() - 0.5) * 0.04, h.p[1], h.p[2]);
    const b = mkBean(p[0], p[2]);
    b.y = Math.max(p[1], S.H + 0.05); b.tone = h.tone; b.hil = h.hil; b.rot = h.rot;
    beans.push(b);
    const t = headTarget(true);
    launch(b, t[0], S.H, t[1], 0.3 + Math.random() * 0.25, 'head');
  }

  /* ---------- 更新 ---------- */
  function update(dt) {
    game.t += dt;
    const H = S.H, mk = S.L.mark;

    // 最初に一度だけ、ばちがお手本でたたく
    if (!game.firstDemo && game.t > 1.4) { game.firstDemo = true; strike(-0.15, 0.05, 0.8, false, false, false); }
    // しばらく触らないと、ばちがそっとたたいてみせる（豆はその場で跳ねるだけ）
    if (game.st === 'play' && game.t - game.lastInput > 8 && game.t - game.lastDemo > 8 && game.t > 4) {
      game.lastDemo = game.t;
      const a = Math.random() * TAU;
      strike(Math.cos(a) * 0.3, Math.sin(a) * 0.3, 0.45, false, true, false);
    }

    // 枡
    updateMasu(dt);

    // 豆
    for (const b of beans) {
      if (b.st === 'head') {
        if (b.y > H || b.vy > 0) {
          b.vy -= G * dt; b.x += b.vx * dt; b.z += b.vz * dt; b.y += b.vy * dt; b.rot += b.vrot * dt;
          if (b.y <= H) {
            b.y = H;
            if (b.vy < -0.9) {
              A.tick(Math.min(1, -b.vy / 3));
              b.vy = -b.vy * 0.3; b.vx *= 0.45; b.vz *= 0.45; b.vrot *= 0.5;
              if (b.vy < 0.5) b.vy = 0;
            } else { b.vy = 0; b.vx *= 0.25; b.vz *= 0.25; }
          }
        } else {
          const f = Math.exp(-14 * dt);
          b.vx *= f; b.vz *= f; b.vrot *= Math.exp(-10 * dt);
          b.x += b.vx * dt; b.z += b.vz * dt; b.rot += b.vrot * dt;
        }
        const r = Math.hypot(b.x, b.z), lim = 0.95 - S.BR;
        if (r > lim) {
          const nx = b.x / r, nz = b.z / r;
          b.x = nx * lim; b.z = nz * lim;
          const vr = b.vx * nx + b.vz * nz;
          if (vr > 0) { b.vx -= 1.6 * vr * nx; b.vz -= 1.6 * vr * nz; }
        }
        // シールに乗ったらお皿へ
        if (b.y - H < 0.15 && Math.hypot(b.x - mk.x, b.z - mk.z) < S.MARK_R) {
          b.exitT += dt;
          if (b.exitT > 0.1 && game.st !== 'return') toPlate(b);
        } else b.exitT = 0;
      } else if (b.st === 'fly') {
        const f = b.fly;
        f.t += dt;
        b.x += b.vx * dt; b.z += b.vz * dt; b.y += b.vy * dt - 0.5 * G * dt * dt; b.vy -= G * dt;
        b.rot += b.vrot * dt;
        if (f.t >= f.T) {
          b.x = f.tx; b.y = f.ty; b.z = f.tz;
          if (f.dest === 'plate') {
            b.st = 'plate'; b.settle = 0; game.plateCount++;
            A.clink(0.8 + Math.random() * 0.2);
          } else {
            b.st = 'head';
            const vy = b.vy;
            b.vy = vy < -0.9 ? -vy * 0.3 : 0; b.vx *= 0.45; b.vz *= 0.45; b.vrot *= 0.5;
            A.tick(Math.min(1, -vy / 3));
          }
          b.fly = null;
        }
      } else if (b.st === 'plate') {
        b.settle += dt;
      } else if (b.st === 'wait') {
        b.wait -= dt;
        if (b.wait <= 0) {
          const p = slotPos(b.slot);
          b.x = p[0]; b.y = p[1]; b.z = p[2];
          const t = headTarget(false);
          launch(b, t[0], H, t[1], 0.8 + Math.random() * 0.12, 'head');
          A.tick(0.6);
        }
      }
    }

    // 豆どうしが重ならないように
    for (let i = 0; i < beans.length; i++) {
      const a = beans[i];
      if (a.st !== 'head' || a.y - H > 0.03) continue;
      for (let j = i + 1; j < beans.length; j++) {
        const b = beans[j];
        if (b.st !== 'head' || b.y - H > 0.03) continue;
        const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz), m = S.BR * 1.85;
        if (d < m && d > 1e-5) {
          const push = (m - d) / 2, nx = dx / d, nz = dz / d;
          a.x -= nx * push; a.z -= nz * push; b.x += nx * push; b.z += nz * push;
        }
      }
      // 枡の中には入らない
      if (masu.state === 'sit' || masu.state === 'wobble') {
        const hw = MS / 2 + S.BR * 0.9;
        const ex = a.x - masu.x, ez = a.z - (masu.z + 0);
        if (Math.abs(ex) < hw && Math.abs(ez) < hw) {
          const px = hw - Math.abs(ex), pz = hw - Math.abs(ez);
          if (px < pz) a.x += Math.sign(ex || 1) * px; else a.z += Math.sign(ez || 1) * pz;
        }
      }
    }

    // ばち
    bachi.since += dt;
    const k = 1 - Math.exp(-dt * 10);
    if (bachi.since < 0.05) bachi.hb = 0;
    else if (bachi.since < 0.9) bachi.hb += (0.36 - bachi.hb) * k;
    else {
      const hm = S.L.home, idle = game.t - game.lastInput > 5;
      const bob = idle ? 0.12 * Math.abs(Math.sin(game.t * 2.6)) : 0.04 * Math.sin(game.t * 2.2);
      const kp = 1 - Math.exp(-dt * 3);
      bachi.hx += (hm.x + 0.2 - bachi.hx) * kp; bachi.hz += (hm.z - 0.5 - bachi.hz) * kp;
      bachi.hb += (0.58 + bob - bachi.hb) * kp;
    }

    // 演出の減衰
    game.stickerPulse = Math.max(0, game.stickerPulse - dt * 2.5);
    game.shake = Math.max(0, game.shake - dt * 2.5);
    for (let i = ripples.length - 1; i >= 0; i--) if (game.t - ripples[i].t0 > 0.7) ripples.splice(i, 1);
    for (let i = glints.length - 1; i >= 0; i--) { glints[i].t += dt; if (glints[i].t > glints[i].life) glints.splice(i, 1); }
    game.sunBoost = Math.max(game.st === 'done' ? 0.35 : 0, game.sunBoost - dt * 0.12);
    game.sun = 0.93 + 0.05 * Math.sin(game.t * 0.09) + 0.04 * Math.sin(game.t * 0.031 + 2) + game.sunBoost * 0.3;

    // 進行
    if (game.st === 'play' && masu.state === 'floor' && beans.length && beans.every(function (b) { return b.st === 'plate'; })) {
      game.st = 'done'; game.doneT = 0; game.canReturn = false; game.chimed = false; game.seqI = 0; game.happyT = 0;
    }
    if (game.st === 'done') {
      game.doneT += dt;
      const seq = [0.35, 0.7, 1.05, 1.22];
      while (game.seqI < seq.length && game.doneT >= seq[game.seqI]) {
        const a = game.seqI % 2 ? 0.1 : -0.12;
        strike(a, -0.05 + game.seqI * 0.04, 0.9, false, true, false);
        game.seqI++;
      }
      if (!game.chimed && game.doneT > 1.5) {
        game.chimed = true; A.chime(); game.sunBoost = 1; game.happyT = 0.01;
        for (let i = 0; i < 9; i++) glints.push({ i: Math.floor(Math.random() * beans.length), t: -i * 0.18, life: 1.2 + Math.random() * 0.6 });
      }
      if (game.doneT > 2.6) game.canReturn = true;
      if (game.happyT > 0) game.happyT += dt;
      if (game.doneT > 8 && (game.doneT % 7) < dt) { game.happyT = 0.01; }
    }
    if (game.st === 'return' && beans.every(function (b) { return b.st === 'head'; })) game.st = 'play';

    S.ambientUpdate(dt, game.t, A);
  }

  function updateMasu(dt) {
    const H = S.H;
    masu.t += dt;
    if (masu.state === 'sit') {
      masu.tv += (-70 * masu.tilt - 7 * masu.tv) * dt; masu.tilt += masu.tv * dt;
      if (masu.tilt < 0) { masu.tilt = 0; masu.tv = -masu.tv * 0.3; }
      masu.hv -= G * dt; masu.hop += masu.hv * dt;
      if (masu.hop < 0) { masu.hop = 0; if (masu.hv < -0.5) A.tick(0.5); masu.hv = masu.hv < -0.5 ? -masu.hv * 0.25 : 0; }
      const idle = game.t - game.lastInput > 2;
      if (game.plateCount >= 3 || game.taps >= 26 || game.t >= 38) {
        masu.state = 'wobble'; masu.t = 0;
        masu.wobDur = (game.t >= 38 && idle) ? 2.2 : 0.45;
      }
    } else if (masu.state === 'wobble') {
      const u = Math.min(1, masu.t / masu.wobDur);
      masu.tilt = 0.1 * Math.abs(Math.sin(masu.t * 26)) * (0.3 + 0.7 * u);
      masu.hop = 0.015 * Math.abs(Math.sin(masu.t * 31));
      game.rattleT -= dt;
      if (game.rattleT <= 0) { game.rattleT = 0.07 + Math.random() * 0.05; A.tick(0.45); }
      if (masu.t >= masu.wobDur) { masu.state = 'tip'; masu.t = 0; masu.hop = 0; A.rush(1.1); game.shake = 1; }
    } else if (masu.state === 'tip') {
      const u = Math.min(1, masu.t / 0.6);
      masu.tilt = 1.9 * u * u;
      const total = heap.length;
      while (masu.content > 0 && masu.tilt > 0.45 + masu.emitted * (1.25 / total)) emitFromMasu();
      if (u >= 1) {
        while (masu.content > 0) emitFromMasu();
        masu.state = 'fall'; masu.t = 0; masu.fx0 = masu.x; masu.fz0 = masu.z;
      }
    } else if (masu.state === 'fall') {
      const u = Math.min(1, masu.t / 0.55), e = u * u * u;
      const s = 1 - (1 - u) * (1 - u), f = S.L.masuFloor;
      masu.x = masu.fx0 + (f.x - masu.fx0) * s;
      masu.z = masu.fz0 + (f.z - masu.fz0) * s;
      masu.y = H * (1 - e) + 0.3 * Math.sin(Math.PI * u) * (1 - u);
      masu.tilt = 1.9 + (Math.PI / 2 - 1.9) * u;
      masu.yaw = 0.05 + (-0.4 - 0.05) * u;
      if (u >= 1) { masu.state = 'floor'; masu.t = 0; masu.y = 0; A.thud(1); game.shake = Math.max(game.shake, 0.4); }
    } else {
      masu.hop = 0.05 * Math.abs(Math.sin(masu.t * 16)) * Math.exp(-masu.t * 7);
    }
  }

  /* ---------- 描画 ---------- */
  const TONES = ['#e8cc93', '#e1c086', '#edd5a2'];
  function drawBean(g, sx, sy, rot, tone, hil, alpha) {
    const r = S.BR * S.sc, ry = r * 0.8;
    g.save(); g.translate(sx, sy);
    if (alpha < 1) g.globalAlpha = alpha;
    g.save(); g.rotate(rot); g.beginPath(); g.ellipse(0, 0, r, ry, 0, 0, TAU); g.restore();
    const gr = g.createRadialGradient(-r * 0.35, -r * 0.42, r * 0.05, 0, 0, r * 1.08);
    gr.addColorStop(0, '#fff6de'); gr.addColorStop(0.38, TONES[tone]); gr.addColorStop(0.78, '#cfa968'); gr.addColorStop(1, '#8a6436');
    g.fillStyle = gr; g.fill();
    if (hil) {
      g.save(); g.rotate(rot); g.beginPath(); g.ellipse(r * 0.12, -ry * 0.52, r * 0.32, r * 0.085, 0, 0, TAU);
      g.fillStyle = 'rgba(135,100,58,0.7)'; g.fill(); g.restore();
    }
    g.beginPath(); g.ellipse(-r * 0.36, -r * 0.38, r * 0.22, r * 0.12, -0.6, 0, TAU);
    g.fillStyle = 'rgba(255,255,255,0.5)'; g.fill();
    g.restore();
  }

  function beanShadow(g, b, support) {
    const h = Math.max(0, b.y - support - S.BR * 0.5);
    const k = Math.max(0, 1 - h / 0.6);
    if (k <= 0) return;
    const p = S.P(b.x + h * 0.18 + 0.012, support, b.z + h * 0.22 + 0.016);
    const r = S.BR * S.sc * (1.05 + h * 0.35);
    S.softEllipse(g, p[0], p[1], r, r * 0.7, 0.36 * k * k);
  }

  const LIGHT = (function () { const v = [-0.45, 0.75, -0.5], d = Math.hypot(v[0], v[1], v[2]); return [v[0] / d, v[1] / d, v[2] / d]; })();
  const CAM = [0, SIN, COS];
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function quad(g, pts) {
    g.beginPath();
    for (let i = 0; i < pts.length; i++) { const s = S.P(pts[i][0], pts[i][1], pts[i][2]); if (i) g.lineTo(s[0], s[1]); else g.moveTo(s[0], s[1]); }
    g.closePath();
  }
  function wood(n, k) {
    const d = Math.max(0, dot(n, LIGHT)), f = (0.6 + 0.45 * d) * (k || 1);
    return 'rgb(' + Math.round(Math.min(255, 228 * f)) + ',' + Math.round(Math.min(255, 196 * f)) + ',' + Math.round(Math.min(255, 140 * f)) + ')';
  }

  function drawMasu(g) {
    const h = MS / 2, i = h - MT;
    const faces = [
      { n: [0, -1, 0], c: [[-h, 0, -h], [h, 0, -h], [h, 0, h], [-h, 0, h]] },
      { n: [0, 0, 1], c: [[-h, 0, h], [h, 0, h], [h, MH, h], [-h, MH, h]] },
      { n: [0, 0, -1], c: [[-h, 0, -h], [-h, MH, -h], [h, MH, -h], [h, 0, -h]] },
      { n: [-1, 0, 0], c: [[-h, 0, -h], [-h, 0, h], [-h, MH, h], [-h, MH, -h]] },
      { n: [1, 0, 0], c: [[h, 0, -h], [h, MH, -h], [h, MH, h], [h, 0, h]] }
    ];
    g.lineJoin = 'round';
    for (const f of faces) {
      const n = mrot(f.n[0], f.n[1], f.n[2]);
      if (dot(n, CAM) <= 0.002) continue;
      const pts = f.c.map(function (c) { return mxf(c[0], c[1], c[2]); });
      quad(g, pts); g.fillStyle = wood(n); g.fill();
      g.save(); g.clip();
      g.strokeStyle = 'rgba(150,105,55,0.18)'; g.lineWidth = Math.max(0.6, S.sc * 0.004);
      for (let q = 1; q < 6; q++) {
        const t = q / 6, a = lerp3(pts[0], pts[3], t), b = lerp3(pts[1], pts[2], t + 0.03 * Math.sin(q * 3));
        const sa = S.P(a[0], a[1], a[2]), sb = S.P(b[0], b[1], b[2]);
        g.beginPath(); g.moveTo(sa[0], sa[1]); g.lineTo(sb[0], sb[1]); g.stroke();
      }
      g.restore();
      quad(g, pts); g.strokeStyle = 'rgba(110,75,35,0.45)'; g.lineWidth = Math.max(0.8, S.sc * 0.005); g.stroke();
    }
    const tn = mrot(0, 1, 0);
    if (dot(tn, CAM) > 0.002) {
      const o = [[-h, MH, -h], [h, MH, -h], [h, MH, h], [-h, MH, h]].map(function (c) { return mxf(c[0], c[1], c[2]); });
      const inn = [[-i, MH, -i], [i, MH, -i], [i, MH, i], [-i, MH, i]].map(function (c) { return mxf(c[0], c[1], c[2]); });
      quad(g, o); g.fillStyle = '#f3e1b9'; g.fill();
      g.strokeStyle = 'rgba(120,85,40,0.4)'; g.lineWidth = Math.max(0.8, S.sc * 0.005); g.stroke();
      g.save(); quad(g, inn); g.clip();
      const bot = [[-i, MT, -i], [i, MT, -i], [i, MT, i], [-i, MT, i]].map(function (c) { return mxf(c[0], c[1], c[2]); });
      quad(g, inn); g.fillStyle = '#8a6a40'; g.fill();
      quad(g, bot); g.fillStyle = wood(mrot(0, 1, 0), 0.82); g.fill();
      const walls = [
        { n: [0, 0, -1], c: [[-i, MT, i], [i, MT, i], [i, MH, i], [-i, MH, i]] },
        { n: [0, 0, 1], c: [[-i, MT, -i], [i, MT, -i], [i, MH, -i], [-i, MH, -i]] },
        { n: [1, 0, 0], c: [[-i, MT, -i], [-i, MT, i], [-i, MH, i], [-i, MH, -i]] },
        { n: [-1, 0, 0], c: [[i, MT, -i], [i, MT, i], [i, MH, i], [i, MH, -i]] }
      ];
      for (const w of walls) {
        const n = mrot(w.n[0], w.n[1], w.n[2]);
        if (dot(n, CAM) <= 0.002) continue;
        quad(g, w.c.map(function (c) { return mxf(c[0], c[1], c[2]); }));
        g.fillStyle = wood(n, 0.72); g.fill();
      }
      g.restore();
    }
    if (masu.content > 0) {
      const list = [];
      for (let k = 0; k < masu.content; k++) {
        const hp = heap[k], p = mxf(hp.p[0], hp.p[1], hp.p[2]);
        list.push({ p: p, d: S.depth(p[0], p[1], p[2]), hp: hp });
      }
      list.sort(function (a, b) { return a.d - b.d; });
      for (const it of list) {
        const s = S.P(it.p[0], it.p[1], it.p[2]);
        drawBean(g, s[0], s[1], it.hp.rot, it.hp.tone, it.hp.hil, 1);
      }
    }
  }
  function lerp3(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }

  function masuShadow(g) {
    const c = mxf(0, MH / 2, 0);
    const onHead = Math.hypot(c[0], c[2]) < 0.98 && masu.y > S.H * 0.6;
    const sup = onHead ? S.H : 0;
    const hgt = Math.max(0, masu.y + masu.hop - sup);
    const k = Math.max(0, 1 - hgt / 1.2);
    const p = S.P(c[0] + 0.04 + hgt * 0.2, sup, c[2] + 0.06 + hgt * 0.25);
    const ext = masu.state === 'floor' ? 0.34 : 0.3;
    S.softEllipse(g, p[0], p[1], ext * S.sc * (1 + hgt * 0.4), ext * S.sc * SIN * (1 + hgt * 0.4), 0.42 * k);
  }

  function roundStick(g, L, th) {
    const r = th / 2;
    g.beginPath(); g.moveTo(0, -r); g.lineTo(L, -r); g.arc(L, 0, r, -Math.PI / 2, Math.PI / 2);
    g.lineTo(0, r); g.arc(0, 0, r, Math.PI / 2, Math.PI * 1.5); g.closePath();
  }
  function drawBachi(g) {
    const b = bachi, sc = S.sc;
    const tip = S.P(b.hx, S.H + b.hb, b.hz);
    const ang = -0.85 - b.hb * 0.45, L = sc * 1.6, th = sc * 0.085;
    g.save(); g.translate(tip[0], tip[1]); g.rotate(ang);
    roundStick(g, L, th);
    const gr = g.createLinearGradient(0, -th / 2, 0, th / 2);
    gr.addColorStop(0, '#8e693d'); gr.addColorStop(0.28, '#ecd6aa'); gr.addColorStop(0.6, '#d3b17d'); gr.addColorStop(1, '#7f5a30');
    g.fillStyle = gr; g.fill();
    const g2 = g.createLinearGradient(0, 0, L * 0.25, 0);
    g2.addColorStop(0, 'rgba(110,80,45,0.35)'); g2.addColorStop(1, 'rgba(110,80,45,0)');
    g.fillStyle = g2; g.fill();
    g.restore();
  }
  function bachiShadow(g) {
    const b = bachi;
    if (Math.hypot(b.hx, b.hz) > 1.02) return;
    const p = S.P(b.hx + b.hb * 0.25, S.H, b.hz + b.hb * 0.3);
    const k = Math.max(0, 1 - b.hb / 0.9);
    S.softEllipse(g, p[0], p[1], S.sc * 0.08 * (1 + b.hb), S.sc * 0.055 * (1 + b.hb), 0.26 * k);
  }

  function drawRipples(g) {
    if (!ripples.length) return;
    const c = S.P(0, S.H, 0);
    g.save();
    g.beginPath(); g.ellipse(c[0], c[1], S.sc, S.sc * SIN, 0, 0, TAU); g.clip();
    for (const r of ripples) {
      const age = game.t - r.t0, u = age / 0.7, p = S.P(r.x, S.H, r.z);
      if (age < 0.16) {
        const a = 0.3 * r.p * (1 - age / 0.16), rad = S.sc * 0.35;
        g.save(); g.translate(p[0], p[1]); g.scale(1, SIN);
        const gr = g.createRadialGradient(0, 0, 0, 0, 0, rad);
        gr.addColorStop(0, 'rgba(255,250,235,' + a + ')'); gr.addColorStop(1, 'rgba(255,250,235,0)');
        g.fillStyle = gr; g.beginPath(); g.arc(0, 0, rad, 0, TAU); g.fill(); g.restore();
      }
      const rr = (0.1 + age * 2.6) * S.sc, a = (1 - u) * 0.24 * r.p;
      g.lineWidth = S.sc * 0.045 * (1 - u * 0.6);
      g.strokeStyle = 'rgba(255,250,236,' + a + ')';
      g.beginPath(); g.ellipse(p[0], p[1], rr, rr * SIN, 0, 0, TAU); g.stroke();
      g.strokeStyle = 'rgba(120,88,48,' + (a * 0.55) + ')';
      g.beginPath(); g.ellipse(p[0], p[1], Math.max(1, rr - S.sc * 0.06), Math.max(1, rr - S.sc * 0.06) * SIN, 0, 0, TAU); g.stroke();
    }
    g.restore();
  }

  function drawMarkHint(g) {
    if (game.st !== 'play') return;
    let any = false;
    for (const b of beans) if (b.st === 'head') { any = true; break; }
    if (!any) return;
    const m = S.L.mark, p = S.P(m.x, S.H, m.z);
    const ph = (game.t % 2.6) / 2.6, rr = (0.15 + ph * 0.3) * S.sc, a = 0.4 * (1 - ph);
    g.lineWidth = S.sc * 0.022;
    g.strokeStyle = 'rgba(255,170,200,' + a + ')';
    g.beginPath(); g.ellipse(p[0], p[1], rr, rr * SIN, 0, 0, TAU); g.stroke();
  }

  function plateGlow(g) {
    if (game.st !== 'done') return;
    const p = S.L.plate, c = S.P(p.x, 0.1, p.z);
    const a = Math.min(1, game.doneT / 1.5) * (0.22 + 0.08 * Math.sin(game.t * 2.4));
    g.save(); g.globalCompositeOperation = 'lighter';
    g.translate(c[0], c[1]); g.scale(1, 0.7);
    const rad = S.sc * 0.95, gr = g.createRadialGradient(0, 0, 0, 0, 0, rad);
    gr.addColorStop(0, 'rgba(255,220,150,' + a + ')'); gr.addColorStop(1, 'rgba(255,220,150,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(0, 0, rad, 0, TAU); g.fill();
    g.restore();
  }

  function plateBeanPos(b, idx) {
    const p = slotPos(b.slot);
    let off = 0;
    if (b.settle < 1) off += 0.045 * Math.abs(Math.sin(b.settle * 14)) * Math.exp(-b.settle * 7);
    if (game.st === 'done' && game.happyT > 0) {
      const ph = game.happyT * 7 - idx * 0.18;
      if (ph > 0 && ph < Math.PI) off += 0.08 * Math.sin(ph);
    }
    return [p[0], p[1] + off, p[2]];
  }

  function drawGlints(g) {
    if (!glints.length) return;
    g.save(); g.globalCompositeOperation = 'lighter';
    for (const gl of glints) {
      if (gl.t < 0) continue;
      const b = beans[gl.i]; if (!b || b.st !== 'plate') continue;
      const p = slotPos(b.slot), s = S.P(p[0] - S.BR * 0.3, p[1] + S.BR * 0.4, p[2]);
      const u = gl.t / gl.life, a = Math.sin(Math.PI * u), L = S.sc * 0.12 * a;
      g.strokeStyle = 'rgba(255,250,225,' + (0.85 * a) + ')'; g.lineWidth = Math.max(1, S.sc * 0.008);
      g.beginPath(); g.moveTo(s[0] - L, s[1]); g.lineTo(s[0] + L, s[1]); g.moveTo(s[0], s[1] - L); g.lineTo(s[0], s[1] + L); g.stroke();
      const gr = g.createRadialGradient(s[0], s[1], 0, s[0], s[1], L * 0.5 + 1);
      gr.addColorStop(0, 'rgba(255,255,240,' + a + ')'); gr.addColorStop(1, 'rgba(255,255,240,0)');
      g.fillStyle = gr; g.beginPath(); g.arc(s[0], s[1], L * 0.5 + 1, 0, TAU); g.fill();
    }
    g.restore();
  }

  function draw() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#2b2118'; ctx.fillRect(0, 0, W, Hp);
    if (game.shake > 0) {
      const a = game.shake * game.shake * S.sc * 0.03;
      ctx.translate((Math.random() - 0.5) * a, (Math.random() - 0.5) * a);
    }
    ctx.drawImage(S.bg, 0, 0, W, Hp);
    S.drawShojiFx(ctx, game.t, game.sun);

    masuShadow(ctx);
    drawRipples(ctx);
    S.drawSticker(ctx, game.stickerPulse);
    drawMarkHint(ctx);
    for (const b of beans) if (b.st === 'head') beanShadow(ctx, b, S.H);
    bachiShadow(ctx);

    // お皿の豆
    plateGlow(ctx);
    const pl = [];
    beans.forEach(function (b, idx) {
      if (b.st === 'plate' || b.st === 'wait') { const p = plateBeanPos(b, idx); pl.push({ p: p, d: S.depth(p[0], p[1], p[2]), b: b }); }
    });
    pl.sort(function (a, b) { return a.d - b.d; });
    for (const it of pl) { const s = S.P(it.p[0], it.p[1], it.p[2]); drawBean(ctx, s[0], s[1], it.b.rot, it.b.tone, it.b.hil, 1); }

    // 皮の上の豆と枡（奥から順に）
    const list = [];
    for (const b of beans) if (b.st === 'head') list.push({ d: S.depth(b.x, b.y, b.z), b: b });
    const mc = mxf(0, MH / 2, 0);
    list.push({ d: S.depth(mc[0], mc[1], mc[2]), m: true });
    list.sort(function (a, b) { return a.d - b.d; });
    for (const it of list) {
      if (it.m) drawMasu(ctx);
      else { const s = S.P(it.b.x, it.b.y, it.b.z); drawBean(ctx, s[0], s[1], it.b.rot, it.b.tone, it.b.hil, 1); }
    }

    // 飛んでいる豆
    for (const b of beans) {
      if (b.st !== 'fly') continue;
      const onHead = Math.hypot(b.x, b.z) < 0.98;
      beanShadow(ctx, b, onHead ? S.H : 0.05);
    }
    for (const b of beans) {
      if (b.st !== 'fly') continue;
      const s = S.P(b.x, b.y, b.z);
      drawBean(ctx, s[0], s[1], b.rot, b.tone, b.hil, 1);
    }

    drawBachi(ctx);
    drawGlints(ctx);
    S.drawMotes(ctx, game.t, game.sun);

    // 部屋全体の光
    const k = Math.max(0, Math.min(1, (game.sun - 0.9) / 0.3));
    if (k > 0) {
      const gr = ctx.createLinearGradient(0, 0, 0, Hp * 0.85);
      gr.addColorStop(0, 'rgba(255,238,200,' + (0.14 * k) + ')'); gr.addColorStop(1, 'rgba(255,238,200,0)');
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = gr; ctx.fillRect(-10, -10, W + 20, Hp + 20); ctx.restore();
    }
    if (game.sun < 0.9) { ctx.fillStyle = 'rgba(40,45,70,' + ((0.9 - game.sun) * 0.35) + ')'; ctx.fillRect(-10, -10, W + 20, Hp + 20); }
  }

  /* ---------- 入力 ---------- */
  function onDown(e) {
    e.preventDefault();
    A.unlock();
    if (canvas.setPointerCapture) { try { canvas.setPointerCapture(e.pointerId); } catch (er) { /* なし */ } }
    pointer.down = true; pointer.x = e.clientX; pointer.y = e.clientY;
    game.lastInput = game.t;
    if (game.st === 'done') {
      if (game.canReturn) startReturn();
      return;
    }
    if (game.st === 'return') return;
    hitAt(e.clientX, e.clientY, 1);
    pointer.lsx = e.clientX; pointer.lsy = e.clientY; pointer.lastT = game.t;
  }
  function onMove(e) {
    if (!pointer.down) return;
    e.preventDefault();
    pointer.x = e.clientX; pointer.y = e.clientY;
    game.lastInput = game.t;
    if (game.st !== 'play') return;
    const d = Math.hypot(e.clientX - pointer.lsx, e.clientY - pointer.lsy);
    if (d > S.sc * 0.14 && game.t - pointer.lastT > 0.09) {
      const h = S.toHead(e.clientX, e.clientY);
      if (Math.hypot(h[0], h[1]) < 1.05 || insideBody(e.clientX, e.clientY)) {
        hitAt(e.clientX, e.clientY, 0.6);
        pointer.lsx = e.clientX; pointer.lsy = e.clientY; pointer.lastT = game.t;
      }
    }
  }
  function onUp() { pointer.down = false; }

  function startReturn() {
    game.st = 'return';
    const pb = [];
    beans.forEach(function (b) { if (b.st === 'plate') pb.push(b); });
    pb.sort(function (a, b) { return slotPos(b.slot)[1] - slotPos(a.slot)[1]; });
    pb.forEach(function (b, i) { b.st = 'wait'; b.wait = 0.05 + i * 0.06; });
    game.plateCount = 0; game.slotNext = 0; glints.length = 0;
    strike(0, 0, 0.7, false, true, false);
  }

  canvas.addEventListener('pointerdown', onDown, { passive: false });
  canvas.addEventListener('pointermove', onMove, { passive: false });
  canvas.addEventListener('pointerup', onUp);
  canvas.addEventListener('pointercancel', onUp);
  canvas.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  document.addEventListener('gesturestart', function (e) { e.preventDefault(); });
  document.addEventListener('touchmove', function (e) { e.preventDefault(); }, { passive: false });
  let rz = null;
  window.addEventListener('resize', function () { clearTimeout(rz); rz = setTimeout(resize, 120); });

  /* ---------- ループ ---------- */
  init();
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    update(dt);
    draw();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  // 動作確認用（画面には何も出さない）
  window.__a14 = {
    game: game, masu: masu, S: S,
    beans: function () { return beans; },
    headToScreen: function (x, z) { return S.P(x, S.H, z); },
    plateToScreen: function () { const p = S.L.plate; return S.P(p.x, 0.05, p.z); }
  };
})();
