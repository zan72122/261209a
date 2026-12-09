// ループ・入力・画面の向き・ヒント・60秒以内の大きな変化
(function () {
  'use strict';
  const SIM = window.SIM, TH = window.THINGS, SND = window.SND;
  const NX = SIM.NX, NY = SIM.NY;
  const glc = document.getElementById('gl');
  const fx = document.getElementById('fx');
  const ctx = fx.getContext('2d');
  SIM.init();

  let R = null;
  try { R = window.GLR.create(glc, SIM); } catch (e) { console.error(e); R = null; }

  // ---------- 表示の変換 ----------
  const V = { W: 1, H: 1, sc: 1, a: 1, b: 0, c: 0, d: 1, e: 0, f: 0, portrait: false, glScale: 1, dpr: 1 };
  let quality = 1;
  function resize() {
    const W = window.innerWidth, H = window.innerHeight;
    V.W = W; V.H = H;
    V.portrait = H > W * 1.05;
    const span = [NX + 26, NY + 26];
    if (!V.portrait) {
      V.sc = Math.min(W / span[0], H / span[1]);
      V.a = V.sc; V.b = 0; V.c = 0; V.d = V.sc; V.e = W / 2 - NX / 2 * V.sc; V.f = H / 2 - NY / 2 * V.sc;
    } else {
      V.sc = Math.min(W / span[1], H / span[0]);
      V.a = 0; V.b = V.sc; V.c = -V.sc; V.d = 0; V.e = W / 2 + NY / 2 * V.sc; V.f = H / 2 - NX / 2 * V.sc;
    }
    V.dpr = Math.min(window.devicePixelRatio || 1, 2);
    V.glScale = Math.min(window.devicePixelRatio || 1, 1.3) * quality;
    glc.width = Math.round(W * V.glScale); glc.height = Math.round(H * V.glScale);
    glc.style.width = W + 'px'; glc.style.height = H + 'px';
    fx.width = Math.round(W * V.dpr); fx.height = Math.round(H * V.dpr);
    fx.style.width = W + 'px'; fx.style.height = H + 'px';
    // 光は画面の左上から
    const ld = screenDirToWorld(-0.6, -0.8);
    const el = 0.79, hz = Math.sqrt(1 - el * el);
    TH.ENV.L = [ld[0] * hz, ld[1] * hz, el];
    TH.ENV.handleDir = screenDirToWorld(0.42, 0.91);
    if (TH.shovel.mode === 'rest') { const hd = TH.ENV.handleDir; TH.shovel.ang = Math.atan2(-hd[1], -hd[0]); }
    if (!R) fallbackInit();
  }
  function screenToWorld(sx, sy) {
    const det = V.a * V.d - V.b * V.c;
    const x = sx - V.e, y = sy - V.f;
    return [(V.d * x - V.c * y) / det, (-V.b * x + V.a * y) / det];
  }
  function screenDirToWorld(dx, dy) {
    const det = V.a * V.d - V.b * V.c;
    const x = (V.d * dx - V.c * dy) / det, y = (-V.b * dx + V.a * dy) / det;
    const l = Math.hypot(x, y); return [x / l, y / l];
  }
  function glMatrix() {
    const det = V.a * V.d - V.b * V.c;
    const i00 = V.d / det, i01 = -V.c / det, i10 = -V.b / det, i11 = V.a / det;
    const g = V.glScale, H = V.H;
    // fx, fy は下からの画素
    const m00 = i00 / g, m01 = -i01 / g, m02 = -i00 * V.e + i01 * (H - V.f);
    const m10 = i10 / g, m11 = -i11 / g, m12 = -i10 * V.e + i11 * (H - V.f);
    return new Float32Array([m00, m10, 0, m01, m11, 0, m02, m12, 1]);
  }
  window.addEventListener('resize', resize);
  window.addEventListener('orientationchange', () => setTimeout(resize, 200));

  // ---------- ゲームの流れ ----------
  const G = {
    t: 0, lastInput: -100, touched: false, breached: false, breachT: 0, rockOpen: false, rockT: 0, pointerDown: false,
    hintT: 5.5, autoStage: 0, hoseBoost: 0, digs: 0,
    onDig() { G.digs++; },
    onDuckFloat() { SND.pop(); },
  };
  window.GAME = G;

  function updateGame(dtr) {
    G.t += dtr;
    const idle = G.t - G.lastInput;
    const sh = TH.shovel;
    // 砂山がくずれて水が流れ出したら（大きな変化）
    if (!G.breached && SIM.state.flowMt > 4.5) {
      G.breached = true; G.breachT = G.t;
      TH.hint.on = false;
      SND.splash(1); SND.whoosh();
    }
    if (G.breached && !G.rockOpen && SIM.state.flowRk > 4) {
      G.rockOpen = true; G.rockT = G.t;
      TH.hint.on = false;
      
      SND.splash(0.7);
    }
    // ヒント：砂山のまんなか → 岩の脇
    if (!G.breached) {
      const ready = (G.t > 5.5 && idle > 6.5) || (!G.touched && G.t > 4.5);
      if (ready && G.t > G.hintT && sh.mode === 'rest') {
        G.hintT = G.t + 8.5;
        TH.hint.x = SIM.MOUNT.x + 1; TH.hint.y = SIM.MOUNT.y; TH.hint.on = true;
        TH.hintPoke(SIM.MOUNT.x + 1, SIM.MOUNT.y - 1);
      }
      if (idle < 0.5) TH.hint.on = false;
      // 60秒以内にかならず：スコップがひとりで掘ってみせる
      if (G.autoStage === 0 && G.t > 34 && !G.pointerDown && (sh.mode === 'rest' || sh.mode === 'settle' || sh.mode === 'hint')) {
        G.autoStage = 1; sh.mode = 'rest';
        TH.hint.x = SIM.MOUNT.x; TH.hint.y = SIM.MOUNT.y; TH.hint.on = true;
        TH.tapDig(SIM.MOUNT.x - 6, SIM.MOUNT.y - 1, true);
        TH.tapDig(SIM.MOUNT.x + 6, SIM.MOUNT.y + 1, true);
      }
      if (G.autoStage === 1 && G.t > 42) {
        G.autoStage = 2;
        if (!G.pointerDown) TH.tapDig(SIM.MOUNT.x, SIM.MOUNT.y, true);
        else slumpAxis();
      }
      if (G.autoStage === 2 && G.t > 49) { G.autoStage = 3; slumpAxis(); }
    } else if (!G.rockOpen) {
      const since = G.t - G.breachT;
      if (since > 10 && idle > 9 && G.t > G.hintT && sh.mode === 'rest') {
        G.hintT = G.t + 10;
        const side = G.hintSide = -(G.hintSide || 1);
        const hx = SIM.ROCK.x + 1, hy = SIM.ROCK.y + side * (SIM.ROCK.ry + 4.5);
        TH.hint.x = hx; TH.hint.y = hy; TH.hint.on = true;
        TH.hintPoke(hx, hy);
      }
      if (idle < 0.5) TH.hint.on = false;
    } else {
      TH.hint.on = false;
    }
    if (TH.hint.on && G.t - Math.max(G.lastInput, 0) > 0 && sh.mode !== 'hint' && sh.mode !== 'rest' && sh.mode !== 'scoop') TH.hint.on = false;
    G.hoseBoost = Math.max(0, G.hoseBoost - dtr);
  }
  function slumpAxis() {
    // 水がしみて砂山のまんなかがくずれる（保険）
    const M = SIM.MOUNT;
    for (let x = M.x - 16; x <= M.x + 16; x += 4) {
      SIM.scoop(x, M.y, 1, 0, 6, 5, 1.2);
      TH.spray(x, M.y, SIM.bilin(SIM.T, x, M.y) + 1, 6, 3, 0.6);
    }
    SND.thud(1);
  }

  // ---------- 入力 ----------
  let pid = null, downS = null, downW = null, mode = null, moved = false;
  function worldOf(e) { return screenToWorld(e.clientX, e.clientY); }
  fx.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    SND.ensure();
    if (pid !== null) return;
    pid = e.pointerId;
    try { fx.setPointerCapture(pid); } catch (_) { }
    G.touched = true; G.lastInput = G.t; G.pointerDown = true;
    TH.hint.on = false;
    const w = worldOf(e);
    downS = [e.clientX, e.clientY]; downW = w; moved = false;
    const b = TH.ball, k = TH.duck;
    const db = Math.hypot(w[0] - b.x, w[1] - b.y);
    const dk = Math.hypot(w[0] - k.x, w[1] - k.y);
    const nozzle = [13, 36.5];
    if (db < b.r * 1.8) { mode = 'ball'; }
    else if (dk < 7.5) { mode = 'duck'; }
    else if (Math.hypot(w[0] - nozzle[0], w[1] - nozzle[1]) < 6 || (w[0] < 0 && Math.hypot(w[0] - nozzle[0], w[1] - nozzle[1]) < 14)) { mode = 'hose'; }
    else if (w[0] < -0.5 || w[1] < -0.5 || w[0] > NX + 0.5 || w[1] > NY + 0.5) { mode = 'none'; }
    else { mode = 'dig'; TH.press(w[0], w[1]); }
  });
  fx.addEventListener('pointermove', (e) => {
    if (e.pointerId !== pid) return;
    e.preventDefault();
    G.lastInput = G.t;
    const w = worldOf(e);
    const ds = Math.hypot(e.clientX - downS[0], e.clientY - downS[1]);
    if (!moved && ds > 12) moved = true;
    const cx = Math.min(NX - 1, Math.max(1, w[0])), cy = Math.min(NY - 1, Math.max(1, w[1]));
    if (mode === 'dig') { if (moved) TH.dragTo(cx, cy); else TH.move(cx, cy); }
    else if (mode === 'ball' && moved) { const b = TH.ball; if (!b.held) { b.held = true; SND.pop(); } b.tx = cx; b.ty = cy; }
    else if (mode === 'duck' && moved) { const k = TH.duck; if (!k.held) { k.held = true; SND.squeak(); } k.tx = cx; k.ty = cy; }
  });
  function up(e) {
    SND.ensure();
    if (e.pointerId !== pid) return;
    pid = null; G.pointerDown = false; G.lastInput = G.t;
    const w = worldOf(e);
    if (mode === 'dig') { if (!moved) TH.tapDig(downW[0], downW[1]); else TH.release(); }
    else if (mode === 'ball') {
      const b = TH.ball;
      if (b.held) { b.held = false; b.air = true; b.vz = 6; }
      else { // ポンとはねる
        b.air = true; b.vz = 14; const a = Math.atan2(b.y - w[1], b.x - w[0]); b.vx += Math.cos(a) * 3; b.vy += Math.sin(a) * 3; SND.bounce(0.6);
      }
    } else if (mode === 'duck') {
      const k = TH.duck;
      if (k.held) { k.held = false; k.air = true; k.vz = 4; }
      else TH.pokeDuck();
    } else if (mode === 'hose') {
      G.hoseBoost = 2.5; TH.splash(SIM.HOSE.x, SIM.HOSE.y, SIM.bilin(SIM.T, SIM.HOSE.x, SIM.HOSE.y) + SIM.bilin(SIM.W, SIM.HOSE.x, SIM.HOSE.y), 16, 4); SND.splash(0.8);
    }
    mode = null;
  }
  fx.addEventListener('pointerup', up);
  fx.addEventListener('pointercancel', up);
  document.addEventListener('contextmenu', e => e.preventDefault());
  document.addEventListener('gesturestart', e => e.preventDefault());

  // ---------- WebGL がないときの簡易表示 ----------
  let fb = null;
  function fallbackInit() {
    glc.style.display = 'none';
    if (!fb) { fb = document.createElement('canvas'); fb.width = NX; fb.height = NY; fb.ctx = fb.getContext('2d'); fb.img = fb.ctx.createImageData(NX, NY); }
  }
  function fallbackDraw() {
    const d = fb.img.data, S = SIM.S, Rk = SIM.R, W = SIM.W, WET = SIM.WET, T = SIM.T;
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
      const k = j * NX + i, o = k * 4;
      const sl = i > 0 && j > 0 ? (T[k] - T[k - 1 - NX]) * 0.25 : 0;
      const wv = Math.min(1, WET[k]);
      let r = 224 - wv * 85, g = 201 - wv * 86, b = 160 - wv * 78;
      if (Rk[k] > 0) { r = 140; g = 138; b = 132; }
      const l = 1 + sl; r *= l; g *= l; b *= l;
      if (W[k] > 0.05) { const a = Math.min(0.8, W[k] * 0.4 + 0.2); r = r * (1 - a) + 120 * a; g = g * (1 - a) + 150 * a; b = b * (1 - a) + 160 * a; }
      d[o] = r; d[o + 1] = g; d[o + 2] = b; d[o + 3] = 255;
    }
    fb.ctx.putImageData(fb.img, 0, 0);
    ctx.fillStyle = '#7a6a50'; ctx.fillRect(-20, -20, NX + 40, NY + 40);
    ctx.fillStyle = '#8b6b48'; ctx.fillRect(-7, -7, NX + 14, NY + 14);
    ctx.imageSmoothingEnabled = true; ctx.drawImage(fb, 0, 0, NX, NY);
    const b = TH.ball;
    ctx.fillStyle = '#d33'; ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.fill();
    const k = TH.duck;
    ctx.fillStyle = '#fc2'; ctx.beginPath(); ctx.ellipse(k.x, k.y, 5.4, 3.9, k.yaw, 0, Math.PI * 2); ctx.fill();
  }

  // ---------- ループ ----------
  let last = performance.now(), time = 0;
  let perfAcc = 0, perfN = 0;
  function sunAt(t) {
    const c = 0.5 + 0.5 * Math.sin(t * 0.045) * Math.sin(t * 0.017 + 1.3);
    return 1.0 - 0.16 * Math.max(0, c - 0.45) / 0.55;
  }
  function frame(now) {
    const dtr = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
    last = now;
    time += dtr;
    const simDt = Math.min(0.2, dtr * 9);
    const sub = Math.max(1, Math.ceil(simDt / 0.055));
    SIM.update(simDt, sub);
    if (G.hoseBoost > 0) {
      const H = SIM.HOSE; const k = SIM.idx(H.x, H.y); SIM.W[k] += 3 * simDt;
    }
    updateGame(dtr);
    const hoseFlow = Math.min(1, SIM.state.srcQ / 74) * 0.7 + 0.3 + (G.hoseBoost > 0 ? 0.5 : 0);
    TH.update(simDt, dtr, time, hoseFlow);
    SND.setFlow(hoseFlow, Math.min(1, (Math.abs(SIM.state.flowMt) + Math.abs(SIM.state.flowRk)) / 30));

    if (R) {
      R.upload();
      const b = TH.ball, k = TH.duck;
      const tree = screenToWorld(V.W + 30 * V.sc, -25 * V.sc);
      R.draw({ M: glMatrix(), time, L: TH.ENV.L, sun: sunAt(time), ball: [b.x, b.y, b.z, b.r], ballR: b.Q, duck: [k.x, k.y, k.z, k.yaw], duckP: [k.pitch, k.sc], tree });
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, fx.width, fx.height);
    const p = V.dpr;
    ctx.setTransform(V.a * p, V.b * p, V.c * p, V.d * p, V.e * p, V.f * p);
    if (!R) fallbackDraw();
    TH.drawUnder(ctx, time, hoseFlow);
    TH.drawOver(ctx, time);

    // 重いときは解像度を下げる
    perfAcc += dtr; perfN++;
    if (perfN >= 90) {
      const avg = perfAcc / perfN;
      if (avg > 0.024 && quality > 0.55) { quality *= 0.85; resize(); }
      perfAcc = 0; perfN = 0;
    }
    requestAnimationFrame(frame);
  }
  resize();
  requestAnimationFrame(frame);
  function ff(sec) {
    // 画面の確認用：時間を早送りする
    const n = Math.round(sec * 60);
    for (let i = 0; i < n; i++) {
      const dtr = 1 / 60; time += dtr;
      SIM.update(0.15, 3); updateGame(dtr);
      TH.update(0.15, dtr, time, 1);
    }
  }
  window.__dbg = { ff, SIM, TH, G, V, screenToWorld, world2screen: (x, y) => [V.a * x + V.c * y + V.e, V.b * x + V.d * y + V.f] };
})();
