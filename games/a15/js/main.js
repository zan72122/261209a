'use strict';
// 進行・物理・入力・カメラ・描画ループ
(function () {
  const A15 = window.A15;
  const P = A15.POOL;
  const { clamp, lerp, smooth } = A15;
  const glc = document.getElementById('gl');
  const fx = document.getElementById('fx');
  const ctx = fx.getContext('2d');
  const water = A15.createWater(glc);
  const fallback = water ? null : glc.getContext('2d');
  const params = new URLSearchParams(location.search);
  const qFixed = parseFloat(params.get('q')) || 0;
  const speed = parseFloat(params.get('speed')) || 1;

  // ---------- 2人 ----------
  const kidP = A15.makeKid({
    x: 0, z: 0, R: 0.345, tube: 0.082, size: 1.0, facing: 1, ringRot: 0.06,
    ringA: A15.tones('#ff4f86'), ringB: A15.tones('#fff6ee'), suit: A15.tones('#ff6f9c'),
  });
  const kidQ = A15.makeKid({
    x: 0, z: 0, R: 0.33, tube: 0.078, size: 0.93, facing: -1, ringRot: 0.12,
    ringA: A15.tones('#2f8fe6'), ringB: A15.tones('#fffdf2'), suit: A15.tones('#36bfa6'),
  });
  const D0 = kidP.R + kidQ.R;            // 浮き輪どうしがくっつく距離
  kidP.z = kidP.R + 0.22;
  kidQ.z = kidP.z + D0;
  const QZ0 = kidQ.z;
  const QZEND = P.Z1 - kidQ.R - 0.005;   // 向こう岸にとどいた位置
  const NPUSH = 5;
  const DRAG = 0.8;

  const S = (A15.state = {
    mode: 'intro', t: 0, modeT: 0, push: 0, pusher: null, contact: false,
    idle: 0, sun: 0, bow: 0, finaleT: -1, flash: 0, endCam: 0,
    camM: (kidP.z + kidQ.z) / 2, kickOn: false, kickDelay: 0, kickSide: 1, kickAcc: 0,
    bobP: 0, bobQ: 0.7, wakeP: 0, wakeQ: 0, freeNext: 6, lastTap: -9, dragT: 0,
  });

  // ---------- サイズ ----------
  let W = 0, H = 0, dpr = 1, glScale = 1, glCap = 1.25;
  function resizeGL() {
    if (!water && !fallback) return;
    let s = qFixed || glScale;
    const maxPx = 1.1e6;
    if (W * H * s * s > maxPx) s = Math.sqrt(maxPx / (W * H));
    glScale = s;
    const w = Math.max(16, Math.round(W * s)), h = Math.max(16, Math.round(H * s));
    if (water) water.resize(w, h);
    else { glc.width = w; glc.height = h; }
  }
  function resize() {
    W = window.innerWidth; H = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    fx.width = Math.round(W * dpr); fx.height = Math.round(H * dpr);
    for (const c of [fx, glc]) { c.style.width = W + 'px'; c.style.height = H + 'px'; }
    A15.setViewport(W, H);
    glScale = qFixed || Math.min(dpr, glCap);
    resizeGL();
  }
  window.addEventListener('resize', resize);
  resize();

  // ---------- 押す ----------
  function startPush(who) {
    S.mode = 'push';
    S.modeT = 0;
    S.pusher = who;
    S.contact = false;
    S.idle = 0;
    kidQ.halo = 0;
    kidP.reachRel = null;
    kidQ.reachRel = null;
  }
  function contact() {
    S.contact = true;
    // 押した手は、そのときの位置（自分から見た前）にのこす
    if (S.pusher === 'P') kidP.reachRel = kidQ.z - (kidQ.R - kidQ.tube) * 0.98 - kidP.z;
    else kidQ.reachRel = kidP.z + (kidP.R - kidP.tube) * 0.98 - kidQ.z;
    const free = S.push >= NPUSH;
    let vQ, vP;
    if (free) {
      vQ = 0.15; vP = -0.85;
    } else {
      const i = S.push + 1;
      const target = i >= NPUSH ? QZEND + 0.3 : QZ0 + (QZEND - QZ0) * (i / NPUSH);
      vQ = (target - kidQ.z) * DRAG;
      vP = -vQ * 0.7;
    }
    kidQ.vz = vQ;
    kidP.vz = vP;
    S.kickOn = false;
    S.kickDelay = 0.55;
    const cz = (kidP.z + kidQ.z) / 2;
    A15.addRipple(0, cz, S.t, 0.03);
    A15.addRipple(kidQ.x, kidQ.z, S.t, 0.022);
    A15.addRipple(kidP.x, kidP.z, S.t, 0.02);
    A15.splash(0.16, cz, 14, 1.9, 0.5, 0, 0, S.t);
    A15.splash(-0.16, cz, 14, 1.9, 0.5, 0, 0, S.t);
    A15.sfx.push();
    kidQ.mouth = 1;
    if (S.pusher === 'Q') kidQ.giggle = 1;
  }

  function startFinale() {
    S.mode = 'finale';
    S.finaleT = 0;
    S.modeT = 0;
    A15.sfx.finale();
    for (const k of [kidP, kidQ]) {
      A15.splash(k.x, k.z, 40, 2.6, 0.9, 0, 0, S.t);
      A15.addRipple(k.x, k.z, S.t, 0.035);
    }
  }

  // ---------- 入力 ----------
  const pointers = new Map();
  function kidHit(sx, sy) {
    for (const k of [kidQ, kidP]) {
      const c = A15.project(k.x, k.y + 0.25 * k.size, k.z, {});
      if (!c.ok) continue;
      const r = Math.max(40, (k.R + 0.12) * c.s);
      if (Math.hypot(sx - c.x, sy - c.y) < r) return k;
    }
    return null;
  }
  function waterTap(sx, sy, big) {
    const w = A15.screenToWater(sx, sy);
    if (!w || !A15.inPool(w.x, w.z, 0.05)) return;
    A15.addRipple(w.x, w.z, S.t, big ? 0.022 : 0.012);
    if (big) {
      A15.splash(w.x, w.z, 12, 1.5, 0.4, 0, 0, S.t);
      A15.sfx.tap();
    }
  }
  fx.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    A15.audioStart();
    try { fx.setPointerCapture(e.pointerId); } catch (err) { /* なし */ }
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, t: S.t });
    S.idle = 0;
    const hit = kidHit(e.clientX, e.clientY);
    if (S.mode === 'intro' || S.mode === 'ready') { startPush('P'); return; }
    if (S.mode === 'free' && hit && S.t - S.lastTap > 0.2) { startPush('P'); S.lastTap = S.t; return; }
    if (hit === kidQ) { kidQ.giggle = 1; A15.sfx.giggle(); }
    waterTap(e.clientX, e.clientY, true);
  }, { passive: false });
  fx.addEventListener('pointermove', (e) => {
    const p = pointers.get(e.pointerId);
    if (!p) return;
    e.preventDefault();
    if (Math.hypot(e.clientX - p.x, e.clientY - p.y) > 18 && S.t - p.t > 0.07) {
      p.x = e.clientX; p.y = e.clientY; p.t = S.t;
      waterTap(e.clientX, e.clientY, false);
    }
  }, { passive: false });
  const up = (e) => { pointers.delete(e.pointerId); };
  fx.addEventListener('pointerup', up);
  fx.addEventListener('pointercancel', up);
  fx.addEventListener('contextmenu', (e) => e.preventDefault());
  document.addEventListener('gesturestart', (e) => e.preventDefault());
  document.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });

  // ---------- 更新 ----------
  function bob(k, t) {
    const h = A15.waterH(k.x, k.z, t);
    const hx = A15.waterH(k.x + 0.3, k.z, t) - A15.waterH(k.x - 0.3, k.z, t);
    const hz = A15.waterH(k.x, k.z + 0.3, t) - A15.waterH(k.x, k.z - 0.3, t);
    k.y = h * 0.75 + 0.012 * Math.sin(t * 1.7 + k.ph);
    k.roll = hx * 1.2 + 0.03 * Math.sin(t * 1.1 + k.ph);
    k.pitch = hz * 1.2 + 0.025 * Math.sin(t * 0.9 + k.ph * 2) - k.vz * 0.03;
  }

  function physics(dt) {
    const t = S.t;
    // 相手（向こうの子）：すーっとすべってだんだん止まる
    kidQ.vz *= Math.exp(-DRAG * dt);
    kidQ.z += kidQ.vz * dt;
    if (kidQ.z > QZEND) {
      kidQ.z = QZEND;
      if (kidQ.vz > 0.05) {
        A15.sfx.wall();
        A15.addRipple(kidQ.x, P.Z1 - 0.05, t, 0.025);
        A15.splash(kidQ.x, P.Z1 - 0.08, 22, 1.8, 0.6, 0, -1, t);
      }
      kidQ.vz = -Math.abs(kidQ.vz) * 0.18;
    }
    // 手前の子：押し返されてから、バタ足で追いつく
    if (S.kickDelay > 0) { S.kickDelay -= dt; if (S.kickDelay <= 0) S.kickOn = true; }
    const gap = kidQ.z - kidP.z;
    let want = 0;
    if (S.kickOn) {
      want = clamp((gap - D0 - 0.015) * 1.5 + kidQ.vz * 0.9, -0.2, 0.95);
      const acc = 1.7;
      kidP.vz += clamp(want - kidP.vz, -acc * dt, acc * dt);
    } else {
      kidP.vz *= Math.exp(-DRAG * 1.4 * dt);
    }
    kidP.z += kidP.vz * dt;
    if (kidP.z < kidP.R + 0.02) { kidP.z = kidP.R + 0.02; kidP.vz = Math.max(0, kidP.vz); }
    const kTarget = S.kickOn && (Math.abs(want) > 0.06 || Math.abs(kidP.vz) > 0.08) ? 1 : 0;
    kidP.kick = lerp(kidP.kick, kTarget, 1 - Math.exp(-dt * 6));
    kidP.kickPh += dt * 11 * (0.3 + kidP.kick);
    // バタ足のしぶき
    if (kidP.kick > 0.45) {
      S.kickAcc += dt;
      if (S.kickAcc > 0.29) {
        S.kickAcc = 0;
        S.kickSide = -S.kickSide;
        const kx = kidP.x + S.kickSide * 0.1, kz = kidP.z - 0.42;
        A15.splash(kx, kz, 7, 1.5, 0.35, 0, -0.6, t);
        A15.addRipple(kx, kz, t, 0.012);
        A15.sfx.kick();
      }
    }
    // ぶつかる
    const g2 = kidQ.z - kidP.z;
    if (g2 < D0) {
      const vrel = kidP.vz - kidQ.vz;
      if (vrel > 0) {
        const j = vrel * 1.25 / 2;
        kidP.vz -= j;
        if (kidQ.z < QZEND - 0.001) kidQ.vz += j; else kidP.vz -= j;
      }
      const ov = D0 - g2;
      if (kidQ.z < QZEND - 0.001) { kidQ.z += ov / 2; kidP.z -= ov / 2; } else kidP.z -= ov;
    }
    // 波紋（ゆれ・動いたあと）
    S.bobP -= dt; S.bobQ -= dt; S.wakeP -= dt; S.wakeQ -= dt;
    if (S.bobP < 0) { S.bobP = 1.3 + Math.random() * 0.6; A15.addRipple(kidP.x, kidP.z, t, 0.004); }
    if (S.bobQ < 0) { S.bobQ = 1.3 + Math.random() * 0.6; A15.addRipple(kidQ.x, kidQ.z, t, 0.004); }
    if (Math.abs(kidQ.vz) > 0.2 && S.wakeQ < 0) { S.wakeQ = 0.16; A15.addRipple(kidQ.x, kidQ.z + Math.sign(kidQ.vz) * 0.2, t, 0.006 * Math.min(2, Math.abs(kidQ.vz))); }
    if (Math.abs(kidP.vz) > 0.2 && S.wakeP < 0) { S.wakeP = 0.2; A15.addRipple(kidP.x, kidP.z + Math.sign(kidP.vz) * 0.2, t, 0.005 * Math.min(2, Math.abs(kidP.vz))); }
    // 横のふらつき（レーンの中）
    for (const k of [kidP, kidQ]) {
      const tx = 0.06 * Math.sin(t * 0.21 + k.ph);
      k.x += (tx - k.x) * (1 - Math.exp(-dt * 0.8));
    }
  }

  function updateMode(dt) {
    S.modeT += dt;
    const t = S.t;
    switch (S.mode) {
      case 'intro':
        if (S.modeT > 1.0) { S.mode = 'ready'; S.modeT = 0; S.idle = 0; }
        break;
      case 'ready':
        S.idle += dt;
        kidQ.halo = lerp(kidQ.halo, S.idle > 0.6 ? 1 : 0, 1 - Math.exp(-dt * 3));
        if (S.idle > 3.0) startPush('Q');
        break;
      case 'push': {
        const pusher = S.pusher === 'P' ? kidP : kidQ;
        const m = S.modeT;
        pusher.ext = m < 0.3 ? smooth(0, 0.28, m) : m < 0.45 ? 1 : 1 - smooth(0.45, 0.85, m);
        if (!S.contact && m >= 0.3) contact();
        if (m > 0.9) { pusher.ext = 0; S.mode = 'glide'; S.modeT = 0; }
        break;
      }
      case 'glide': {
        const gap = kidQ.z - kidP.z;
        if (S.kickOn && gap < D0 + 0.03 && Math.abs(kidQ.vz) < 0.12 && Math.abs(kidP.vz - kidQ.vz) < 0.3) {
          A15.sfx.bump();
          A15.addRipple(0, (kidP.z + kidQ.z) / 2, t, 0.01);
          S.kickOn = false;
          if (S.push < NPUSH) S.push++;
          if (S.push >= NPUSH && S.finaleT < 0) startFinale();
          else { S.mode = S.finaleT < 0 ? 'ready' : 'free'; S.modeT = 0; S.idle = 0; }
        }
        break;
      }
      case 'finale':
        if (S.modeT > 7.5) { S.mode = 'free'; S.modeT = 0; S.freeNext = 4; }
        break;
      case 'free':
        S.freeNext -= dt;
        if (S.freeNext < 0) {
          S.freeNext = 5 + Math.random() * 5;
          const who = Math.random() < 0.6 ? kidQ : kidP;
          who.splashT = 0;
          who.armSide = Math.random() < 0.5 ? -1 : 1;
        }
        break;
    }
    // 日がさす（大きな変化：一度だけ）
    if (S.finaleT >= 0) {
      S.finaleT += dt;
      const f = S.finaleT;
      S.sun = smooth(0.2, 3.2, f);
      S.bow = smooth(1.4, 4.6, f);
      S.endCam = smooth(0.4, 5.5, f);
      S.flash = f < 2.5 ? Math.sin(clamp((f - 0.3) / 2.2, 0, 1) * Math.PI) * 0.35 : 0;
      const ch = f < 6.5 ? smooth(0, 0.4, f) : 1 - smooth(6.5, 7.5, f);
      kidP.cheer = ch; kidQ.cheer = ch;
      if (f < 6.5 && Math.random() < dt * 12) A15.spawnGlint(t);
      else if (Math.random() < dt * 2.5) A15.spawnGlint(t);
    }
    // 水しぶきあそび（自由時間）
    for (const k of [kidP, kidQ]) {
      if (k.splashT != null) {
        k.splashT += dt;
        const st = k.splashT;
        k.splash = st < 0.25 ? smooth(0, 0.25, st) : 1 - smooth(0.25, 0.7, st);
        if (st >= 0.25 && !k.splashed) {
          k.splashed = true;
          const hx = k.x + k.armSide * 0.2, hz = k.z + k.facing * 0.42;
          A15.splash(hx, hz, 26, 2.2, 0.35, 0, k.facing, t);
          A15.addRipple(hx, hz, t, 0.02);
          A15.sfx.tap();
          const o = k === kidP ? kidQ : kidP;
          o.giggle = 1;
        }
        if (st > 0.75) { k.splashT = null; k.splashed = false; k.splash = 0; }
      }
    }
    // 表情
    kidQ.blinkT -= dt;
    if (kidQ.blinkT < 0) { kidQ.blink = 1; if (kidQ.blinkT < -0.13) { kidQ.blink = 0; kidQ.blinkT = 2 + Math.random() * 3; } }
    kidQ.mouth = Math.max(0, kidQ.mouth - dt * 1.2);
    kidQ.giggle = Math.max(0, kidQ.giggle - dt * 0.9);
    kidQ.look = Math.sin(t * 0.4) * 0.5;
    if (S.mode !== 'ready') kidQ.halo = Math.max(0, kidQ.halo - dt * 4);
  }

  // カメラ：はじめと向こう岸についたあとは空まで見える広い画（同じ構図で前後を見くらべられる）
  const camPos = [0, 0, 0], camTgt = [0, 0, 0];
  function updateCamera(dt) {
    const t = S.t;
    const M = (kidP.z + kidQ.z) / 2;
    S.camM += (M - S.camM) * (1 - Math.exp(-dt * 1.5));
    const m = S.camM;
    const wide = Math.max(1 - smooth(0.6, 3.4, t), S.endCam);
    const asp = clamp((W / H - 0.6) / 0.9, 0, 1);   // 縦長の画面では子どもの方を向く
    const play = [0.78, 1.95, m - 2.6, -0.1, 0.3, m + 1.6];
    const far = [-2.3, 1.38, m - 3.0, lerp(3.7, 2.05, asp), 0.15, m + 6.6];
    for (let i = 0; i < 3; i++) {
      camPos[i] = lerp(play[i], far[i], wide);
      camTgt[i] = lerp(play[i + 3], far[i + 3], wide);
    }
    camPos[0] += Math.sin(t * 0.31) * 0.03;
    camPos[1] += Math.sin(t * 0.23) * 0.02;
    A15.setCamera(camPos, camTgt);
  }

  // ---------- 描画 ----------
  function drawFallback() {
    const g = fallback;
    const w = glc.width, h = glc.height;
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, S.sun > 0.5 ? '#8fc6ee' : '#c3c9cf');
    gr.addColorStop(0.18, '#6d8f6a');
    gr.addColorStop(0.22, '#d9d6cf');
    gr.addColorStop(0.3, S.sun > 0.5 ? '#4fc4dc' : '#6fa4ad');
    gr.addColorStop(1, S.sun > 0.5 ? '#1f8fb8' : '#3e7d8c');
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
  }

  // 手前のプールサイドに隠れる部分を切り取る
  function clipNearWall() {
    const a = A15.project(-P.X, P.DECK, P.Z0, {}), b = A15.project(P.X, P.DECK, P.Z0, {});
    if (!a.ok || !b.ok) return;
    if (a.y > H + 50 && b.y > H + 50) return;
    const dx = b.x - a.x, dy = b.y - a.y;
    const k = dy / dx;
    const yL = a.y + (-200 - a.x) * k, yR = a.y + (W + 200 - a.x) * k;
    ctx.beginPath();
    ctx.moveTo(-200, -200);
    ctx.lineTo(W + 200, -200);
    ctx.lineTo(W + 200, yR);
    ctx.lineTo(-200, yL);
    ctx.closePath();
    ctx.clip();
  }

  const kidItem = { kind: 'kids', z: 0 };
  function render() {
    const t = S.t;
    if (water) water.render({ time: t, sun: S.sun, bow: S.bow, kids: [kidP, kidQ] });
    else drawFallback();

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const items = A15.flowerItems();
    const ld = A15.ladderItem();
    if (ld.ok) items.push(ld);
    const fl = A15.ropeFloats(t);
    for (const f of fl) items.push(f);
    kidItem.z = A15.project(kidP.x, 0, kidP.z, {}).z;
    items.push(kidItem);
    items.sort((a, b) => b.z - a.z);
    ctx.save();
    clipNearWall();
    for (const it of items) {
      if (it.kind === 'float') A15.drawFloat(ctx, it);
      else if (it.kind === 'flower') A15.drawFlower(ctx, it, t, S.sun);
      else if (it.kind === 'ladder') A15.drawLadder(ctx);
      else if (it.kind === 'kids') A15.drawKids(ctx, kidP, kidQ, t);
    }
    A15.drawDrops(ctx);
    ctx.restore();
    // 光の色合わせ（くもり→晴れ）
    ctx.save();
    ctx.globalCompositeOperation = 'source-atop';
    if (S.sun < 0.999) { ctx.fillStyle = `rgba(92,104,120,${0.26 * (1 - S.sun)})`; ctx.fillRect(0, 0, W, H); }
    if (S.sun > 0.001) { ctx.fillStyle = `rgba(255,232,190,${0.08 * S.sun})`; ctx.fillRect(0, 0, W, H); }
    ctx.restore();
    A15.drawGlints(ctx, t);
    if (S.flash > 0.002) {
      ctx.fillStyle = `rgba(255,250,225,${S.flash})`;
      ctx.fillRect(0, 0, W, H);
    }
  }

  // ---------- ループ ----------
  let last = performance.now();
  let slow = 0, fast = 0, ema = 1 / 60;
  function frame(now) {
    let dt = (now - last) / 1000;
    last = now;
    ema = ema * 0.95 + Math.min(dt, 0.2) * 0.05;
    dt = Math.min(dt, 0.05) * speed;
    if (A15.paused) dt = 0;
    S.t += dt;
    updateMode(dt);
    physics(dt);
    bob(kidP, S.t);
    bob(kidQ, S.t);
    A15.updateDrops(dt, S.t);
    updateCamera(dt);
    if (A15.audioSun) A15.audioSun(S.sun);
    render();
    // 重いときは水の解像度を下げる
    if (!qFixed && water) {
      if (ema > 1 / 38) { slow += dt; fast = 0; } else if (ema < 1 / 57) { fast += dt; slow = 0; } else { slow = 0; fast = 0; }
      if (slow > 1.5 && glScale > 0.4) { glScale *= 0.85; glCap = glScale; resizeGL(); slow = 0; }
      if (fast > 5 && glScale < Math.min(dpr, 1.25)) { glScale = Math.min(glScale * 1.1, Math.min(dpr, 1.25)); resizeGL(); fast = 0; }
    }
    requestAnimationFrame(frame);
  }
  updateCamera(0);
  requestAnimationFrame(frame);
})();
