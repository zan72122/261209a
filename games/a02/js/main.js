// 水鉄砲ジェット — 起動・入力・カメラ・お手本の手・ループ
'use strict';
(function (A) {
  const U = A.U, C = A.C, W = A.world;
  let glCanvas = document.getElementById('water');
  const fx = document.getElementById('fx');
  const ctx = fx.getContext('2d');
  let cssW = 1, cssH = 1, dpr = 1, quality = 1;
  const cam = { x: 5.6, y: 3.0, S: 120, W: 1, H: 1, view: 6, vx: 0, vy: 0, vv: 0 };

  W.init();
  A.art.init();
  let water;
  try {
    water = new A.WaterGL(glCanvas, W.sim, W.wet);
  } catch (e) {
    const c2 = document.createElement('canvas');
    c2.id = 'water';
    glCanvas.parentNode.replaceChild(c2, glCanvas);
    glCanvas = c2;
    water = new A.Water2D(glCanvas);
  }

  let firstSize = true;
  function resize() {
    cssW = Math.max(1, window.innerWidth); cssH = Math.max(1, window.innerHeight);
    dpr = Math.min(2, window.devicePixelRatio || 1);
    // 画素がとても多い画面は、水の描画を少し粗くして始める（あとで自動調整）
    if (firstSize) { firstSize = false; if (cssW * cssH * dpr * dpr > 3.6e6) quality = 0.8; }
    fx.width = Math.round(cssW * dpr); fx.height = Math.round(cssH * dpr);
    fx.style.width = cssW + 'px'; fx.style.height = cssH + 'px';
    sizeWater();
    cam.W = cssW; cam.H = cssH;
  }
  function sizeWater() {
    glCanvas.width = Math.max(1, Math.round(cssW * dpr * quality));
    glCanvas.height = Math.max(1, Math.round(cssH * dpr * quality));
    glCanvas.style.width = cssW + 'px'; glCanvas.style.height = cssH + 'px';
  }
  window.addEventListener('resize', resize);
  resize();

  // ---------------------------------------------------------------
  // カメラ：女の子の浮き輪を中心に、近くの「列」も入るように
  // ---------------------------------------------------------------
  function camTarget() {
    const P = W.player;
    let x0 = P.x - 1.7, x1 = P.x + 1.7, y0 = P.y - 1.5, y1 = P.y + 1.5;
    const inc = (b) => { x0 = Math.min(x0, b.x - b.R - 0.35); x1 = Math.max(x1, b.x + b.R + 0.35); y0 = Math.min(y0, b.y - b.R - 0.55); y1 = Math.max(y1, b.y + b.R + 0.35); };
    if (W.phase !== 'linked') {
      for (const r of W.row) if (Math.hypot(r.x - P.x, r.y - P.y) < 4.6) inc(r);
    } else {
      for (const r of W.train) { inc(r); x0 = Math.min(x0, r.x - r.R - 0.7); x1 = Math.max(x1, r.x + r.R + 0.7); y1 = Math.max(y1, r.y + r.R + 0.6); }
    }
    const a = cssW / cssH;
    const bw = x1 - x0, bh = y1 - y0;
    const need = a >= 1 ? Math.max(bh, bw / a) : Math.max(bw, bh * a);
    const zmax = W.phase === 'linked' ? (a >= 1 ? 8.2 : 6.2) : (a >= 1 ? 6.2 : 5.6);
    const view = U.clamp(need, 5.2, zmax);
    const vw = a >= 1 ? view * a : view, vh = a >= 1 ? view : view / a;
    let tx = (x0 + x1) / 2, ty = (y0 + y1) / 2;
    tx = U.clamp(tx, P.x - vw / 2 + 1.1, P.x + vw / 2 - 1.1);
    ty = U.clamp(ty, P.y - vh / 2 + 1.1, P.y + vh / 2 - 1.1);
    const mx = 1.5, myTop = 1.9, myBot = 1.4;
    if (vw >= C.PW + 2 * mx) tx = C.PW / 2; else tx = U.clamp(tx, -mx + vw / 2, C.PW + mx - vw / 2);
    if (vh >= C.PH + myTop + myBot) ty = C.PH / 2 + (myBot - myTop) / 2; else ty = U.clamp(ty, -myTop + vh / 2, C.PH + myBot - vh / 2);
    return [tx, ty, view];
  }
  function updateCamera(dt, snap) {
    const [tx, ty, tv] = camTarget();
    if (snap) { cam.x = tx; cam.y = ty; cam.view = tv; cam.vx = cam.vy = cam.vv = 0; }
    else {
      [cam.x, cam.vx] = U.spring(cam.x, cam.vx, tx, 1.9, dt);
      [cam.y, cam.vy] = U.spring(cam.y, cam.vy, ty, 1.9, dt);
      [cam.view, cam.vv] = U.spring(cam.view, cam.vv, tv, 1.1, dt);
    }
    cam.S = Math.min(cssW, cssH) / cam.view;
  }
  function toWorld(sx, sy) { return [cam.x + (sx - cssW / 2) / cam.S, cam.y + (sy - cssH / 2) / cam.S]; }
  function toScreen(x, y, z) { return [(x - cam.x) * cam.S + cssW / 2, (y - cam.y - (z || 0) * C.K) * cam.S + cssH / 2]; }

  // ---------------------------------------------------------------
  // 入力（タップとドラッグだけ）
  // ---------------------------------------------------------------
  let activeId = null, fingerX = 0, fingerY = 0, lastInputT = 0, everTouched = false;
  function onDown(e) {
    e.preventDefault();
    if (A.audio) A.audio.init();
    hintCancel();
    activeId = e.pointerId;
    try { fx.setPointerCapture(e.pointerId); } catch (_) { /* なし */ }
    fingerX = e.clientX; fingerY = e.clientY;
    const [x, y] = toWorld(fingerX, fingerY);
    W.press(x, y);
    lastInputT = W.t; everTouched = true;
  }
  function onMove(e) {
    if (e.pointerId !== activeId) return;
    e.preventDefault();
    fingerX = e.clientX; fingerY = e.clientY;
    lastInputT = W.t;
  }
  function onUp(e) {
    if (e.pointerId !== activeId) return;
    activeId = null;
    W.release();
    lastInputT = W.t;
  }
  fx.addEventListener('pointerdown', onDown);
  fx.addEventListener('pointermove', onMove);
  fx.addEventListener('pointerup', onUp);
  fx.addEventListener('pointercancel', onUp);
  fx.addEventListener('lostpointercapture', onUp);
  // 画面が隠れたら音を止める（水流の音が鳴りっぱなしにならないように）
  document.addEventListener('visibilitychange', () => {
    const a = A.audio;
    if (!a || !a.ctx) return;
    if (document.hidden) { if (activeId !== null) { activeId = null; W.release(); } a.ctx.suspend(); }
    else a.ctx.resume();
  });
  const stop = (e) => e.preventDefault();
  document.addEventListener('touchmove', stop, { passive: false });
  document.addEventListener('gesturestart', stop);
  document.addEventListener('contextmenu', stop);
  document.addEventListener('dblclick', stop);

  // ---------------------------------------------------------------
  // お手本の手：しばらくさわらないと、浮き輪のうしろを押して見せる
  // ---------------------------------------------------------------
  const hint = { on: false, t: 0, x: 0, y: 0, pressed: false, count: 0 };
  function hintCancel() {
    if (hint.on && hint.pressed) W.release();
    hint.on = false; hint.pressed = false;
  }
  function hintStart() {
    const P = W.player;
    let gx, gy;
    if (W.phase === 'solo' || W.phase === 'wind') {
      const A0 = W.row[0];
      const tx = A0.x, ty = A0.y + 1.0;
      gx = tx - P.x; gy = ty - P.y;
      if (Math.hypot(gx, gy) < 1.4) { gx = C.PW / 2 - P.x; gy = C.PH / 2 - P.y; }
    } else {
      gx = C.PW / 2 - P.x + Math.sin(W.t) * 2; gy = C.PH / 2 - P.y + Math.cos(W.t * 0.7) * 1.2;
    }
    const gl = Math.hypot(gx, gy) || 1;
    gx /= gl; gy /= gl;
    // 進みたい向きの反対がわを押す
    let hx = P.x - gx * 2.1, hy = P.y - gy * 2.1;
    // 画面の中に入れる
    const [sx, sy] = toScreen(hx, hy, 0);
    const m = 60;
    const cx = U.clamp(sx, m, cssW - m), cy = U.clamp(sy, m, cssH - m * 1.6);
    [hx, hy] = toWorld(cx, cy);
    if (Math.hypot(hx - P.x, hy - P.y) < 1.0) return false;
    hint.on = true; hint.t = 0; hint.x = hx; hint.y = hy; hint.pressed = false; hint.count++;
    return true;
  }
  function updateHint(dt) {
    const idle = W.t - lastInputT;
    if (!hint.on) {
      const wait = hint.count === 0 ? 3.5 : (everTouched ? 12 : 8);
      if (activeId === null && idle > wait && W.phase !== 'grab' && !(W.phase === 'linked' && W.t - W.tLink < 4)) {
        if (!hintStart()) lastInputT = W.t - wait + 2;
      }
      return;
    }
    hint.t += dt;
    const t = hint.t;
    if (t > 0.7 && !hint.pressed && t < 2.4) { W.press(hint.x, hint.y); hint.pressed = true; }
    if (hint.pressed) W.move(hint.x, hint.y);
    if (t > 2.4 && hint.pressed) { W.release(); hint.pressed = false; }
    if (t > 3.0) { hint.on = false; lastInputT = W.t; }
  }
  function drawHint() {
    if (!hint.on) return;
    const t = hint.t;
    const a = U.smooth(0, 0.45, t) * (1 - U.smooth(2.5, 3.0, t));
    const press = U.smooth(0.5, 0.7, t) * (1 - U.smooth(2.3, 2.5, t));
    const [sx, sy] = toScreen(hint.x, hint.y, 0);
    const slide = (1 - U.smooth(0, 0.6, t)) * 40;
    A.art.drawHand(ctx, sx + slide, sy + slide, press, a * 0.9, Math.max(70, Math.min(cssW, cssH) * 0.13));
  }

  // ---------------------------------------------------------------
  // ループ
  // ---------------------------------------------------------------
  let lastNow = performance.now(), acc = 0;
  let perfAcc = 0, perfN = 0, perfT = 0, perfDown = 0;
  function render() {
    water.render({
      cam, time: W.t, PW: C.PW, PH: C.PH, D: C.D, K: C.K, ZD: C.ZD, cssW, cssH,
      objs: W.shadowList(), wind: W.wind, cloud: W.cloud, tree: W.tree, sunI: W.sunI,
    });
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cssW, cssH);
    A.art.drawScene(ctx, cam, W, W.t);
    drawHint();
  }
  function stepOnce(dt) {
    if (activeId !== null) { const [x, y] = toWorld(fingerX, fingerY); W.move(x, y); }
    W.step(dt);
  }
  let paused = false;
  function frame(nowMs) {
    let dt = (nowMs - lastNow) / 1000;
    lastNow = nowMs;
    if (paused) { requestAnimationFrame(frame); return; }
    if (!(dt > 0)) dt = 0;
    if (dt > 0.1) dt = 0.1;
    acc += dt;
    let n = 0;
    while (acc >= C.DT && n < 4) { stepOnce(C.DT); acc -= C.DT; n++; }
    if (n >= 4) acc = 0;
    updateHint(dt);
    updateCamera(dt, false);
    // 重いときは水の解像度を下げる（描く前に変えるので、黒いコマは出ない）
    perfAcc += dt; perfN++; perfT += dt;
    if (perfT > 2.5) {
      const avg = perfAcc / perfN;
      if (avg > 0.024 && quality > 0.55) { quality = Math.max(0.55, quality - 0.15); perfDown++; sizeWater(); }
      else if (avg < 0.0175 && quality < 1 && perfDown < 2) { quality = Math.min(1, quality + 0.05); sizeWater(); }
      perfAcc = 0; perfN = 0; perfT = 0;
    }
    render();
    requestAnimationFrame(frame);
  }
  updateCamera(0, true);
  requestAnimationFrame((t) => { lastNow = t; requestAnimationFrame(frame); });

  // 確認用（画面には何も出さない）
  A.debug = {
    advance(sec) { const n = Math.round(sec / C.DT); for (let i = 0; i < n; i++) { stepOnce(C.DT); updateHint(C.DT); updateCamera(C.DT, false); } render(); },
    pressScreen(sx, sy) { fingerX = sx; fingerY = sy; activeId = 'dbg'; hintCancel(); const [x, y] = toWorld(sx, sy); W.press(x, y); lastInputT = W.t; everTouched = true; },
    moveScreen(sx, sy) { fingerX = sx; fingerY = sy; lastInputT = W.t; },
    releaseScreen() { activeId = null; W.release(); lastInputT = W.t; },
    screenOf(x, y, z) { return toScreen(x, y, z); },
    state() { const P = W.player; return { t: W.t, phase: W.phase, px: P.x, py: P.y, pv: Math.hypot(P.vx, P.vy), quality, view: cam.view, hint: hint.on, jet: W.jet.length }; },
    snapCam() { updateCamera(0, true); render(); },
    pause(v) { paused = !!v; },
  };
})(window.A02);
