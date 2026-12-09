// a10 — ストローひと吹き道あけ：入力、進行、お手本、描画
'use strict';
(function (A) {
  const U = A.U, cam = A.cam, S = A.S, air = A.air, SC = A.SC, TH = A.TH, B = A.B, ST = A.ST, H = A.H;

  const canvas = document.getElementById('stage');
  const ctx = canvas.getContext('2d');

  // ---------------------------------------------------------
  // ゲームの状態
  // ---------------------------------------------------------
  const G = {
    t: 0,               // 経過時間
    phase: 'play',      // play / cleared / dip / ready / grow / rise / after
    phaseT: 0,
    assist: 1,
    sweepAll: false,
    lastInput: 0,
    lastDemoEnd: 0,
    firstInput: -1,
    lock: null,
    demo: null,
    demoCount: 0,
    grow: 0,
    film: 0,
    bigAt: -1,          // 大きなシャボン玉が浮かんだ時刻
    clearedAt: -1,
    rollSpeed: 0,
    tapsOnCup: 0,
    autoBig: false,
    afterBubbles: 0,
  };
  A.G = G;

  let dands = [], cups = [], dish = null, bottle = null;
  let vignette = null;

  function setupWorld() {
    dands = [
      new TH.Dandelion(-0.19, 0.25, Math.PI * 0.92, 11),
      new TH.Dandelion(0.03, 0.31, Math.PI * 0.72, 23),
    ];
    // ばらばらに落ちている綿毛
    for (let i = 0; i < 9; i++) {
      TH.addSeed({ x: U.srand(-0.12, -0.01), y: 0.006, z: U.srand(0.18, 0.27) }, { x: 0, y: 0, z: 0 });
      const s = TH.seeds[TH.seeds.length - 1]; s.st = 'rest'; s.rot = U.srand(0, 6);
    }
    cups = [
      new TH.Cup(0.17, 0.43, { col: [242, 150, 170], dots: true }),
      new TH.Cup(-0.23, 0.50, { col: [140, 208, 190], lying: true, heading: -Math.PI * 0.62, roll: 0.5 }),
      new TH.Cup(-0.03, 0.58, { col: [250, 214, 110], dots: false }),
    ];
    B.list = [];
    B.add(0.06, 0, 0.69, 0.036, 'dome');
    B.add(0.19, 0, 0.73, 0.030, 'dome');
    B.add(0.23, 0, 0.64, 0.022, 'dome');
    B.add(-0.12, 0.12, 0.68, 0.030, 'hover');
    B.add(0.27, 0.17, 0.62, 0.024, 'hover');
    dish = new TH.Dish(0.25, 0.20);
    bottle = new TH.Bottle(0.33, 0.37);
  }

  function clutterCount() {
    let n = 0;
    for (const d of dands) n += d.clutter();
    for (const c of cups) n += (c.gone || c.st === 'fall') ? 0 : 6;
    n += B.clutter() * 3;
    const rest = TH.restingSeeds();
    n += rest > 3 ? rest : 0;
    return n;
  }

  // ---------------------------------------------------------
  // 画面サイズ
  // ---------------------------------------------------------
  // 画素数の上限（動きがかくつく端末では自動で下げる）
  let budget = 2.4e6;
  function resize() {
    const W = window.innerWidth, H0 = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (W * H0 * dpr * dpr > budget) dpr = Math.sqrt(budget / (W * H0));
    dpr = Math.max(1, dpr);
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H0 * dpr);
    canvas.style.width = W + 'px'; canvas.style.height = H0 + 'px';
    cam.dpr = dpr;
    cam.setup(W, H0);
    SC.build();
    // 周辺減光
    vignette = U.canvas(W * dpr * 0.5, H0 * dpr * 0.5);
    const vg = vignette.getContext('2d');
    const gr = vg.createRadialGradient(vignette.width / 2, vignette.height * 0.45, Math.min(vignette.width, vignette.height) * 0.35, vignette.width / 2, vignette.height * 0.5, Math.hypot(vignette.width, vignette.height) * 0.62);
    gr.addColorStop(0, 'rgba(20,12,5,0)'); gr.addColorStop(1, 'rgba(20,12,5,0.42)');
    vg.fillStyle = gr; vg.fillRect(0, 0, vignette.width, vignette.height);
  }

  // ---------------------------------------------------------
  // ねらう相手を選ぶ
  // ---------------------------------------------------------
  function candidates() {
    const list = [];
    if (G.phase === 'play' || G.phase === 'cleared') {
      for (const d of dands) if (!d.gone && !d.fall) list.push(d);
      for (const c of cups) if (!c.gone && c.st !== 'fall') list.push(c);
    }
    for (const b of B.list) if ((b.st === 'dome' || b.st === 'hover' || b.st === 'air') && b.p.z < SC.WALLZ - 0.05) list.push(b);
    if (G.phase === 'after' && B.big.st !== 'none') list.push(B.big);
    return list;
  }
  function pickPtsOf(o) {
    if (o.pickPts) return o.pickPts();
    return [{ p: o.p, r: o.r * 1.3 }];
  }
  function pick(sx, sy) {
    const thr = Math.max(34, Math.min(cam.W, cam.H) * 0.075);
    let best = null, bd = 1e9;
    for (const o of candidates()) {
      for (const q of pickPtsOf(o)) {
        const p = cam.P(q.p);
        const d = Math.hypot(p.x - sx, p.y - sy) - q.r * p.k;
        // 大きいものを少し選びやすく、ちいさな綿毛のはげた茎は選びにくく
        const bias = (o.kind === 'dand' && o.bald) ? 18 : 0;
        if (d + bias < bd) { bd = d + bias; best = o; }
      }
    }
    if (best && bd < thr) return best;
    return null;
  }
  // 物のどこをねらうか（吹き所）
  function aimFor(o, sx, sy, lock) {
    if (o === B.big) {
      return { aim: { x: o.p.x, y: o.p.y - o.r * 0.3, z: o.p.z }, stand: o.r + 0.06 };
    }
    if (o.kind === 'dand') return { aim: o.aimAt(), stand: o.R + 0.045 };
    if (o.kind === 'cup') {
      let u = lock && lock.u !== undefined ? lock.u : 0.8;
      if (!lock && sy !== undefined && (o.st === 'up' || o.st === 'tip')) {
        const f = o.frame();
        const pb = cam.P(f.B), pt = cam.P({ x: f.B.x + f.a.x * TH.CUP.CH, y: f.B.y + f.a.y * TH.CUP.CH, z: f.B.z + f.a.z * TH.CUP.CH });
        u = U.clamp((sy - pb.y) / (pt.y - pb.y || 1), 0.05, 1.0);
        // 上のほうへそっと寄せる（強く押すほど倒れやすい所）
        const help = U.clamp(0.35 + o.hits * 0.15 + (G.assist - 1), 0, 1);
        u = U.lerp(u, 0.85, help);
      }
      const aim = o.aimAt(u);
      return { aim, stand: TH.CUP.RT + 0.045, u };
    }
    // シャボン玉：少し下から
    const r = o.r;
    if (o.st === 'dome') return { aim: { x: o.p.x, y: r * 0.45, z: o.p.z - r * 0.4 }, stand: r + 0.05 };
    return { aim: { x: o.p.x, y: o.p.y - r * 0.5, z: o.p.z }, stand: r + 0.05 };
  }
  function aimEmpty(sx, sy) {
    let h = cam.hitPlane(sx, sy, 0.012);
    if (!h || h.z > SC.TABLE.z1 || h.z < 0.04) {
      // テーブルの外（窓のあたり）なら、空中をねらう
      const zz = h && h.z < 0.04 ? 0.08 : 0.62;
      h = cam.hitZ(sx, sy, zz);
      h.y = U.clamp(h.y, 0.012, 0.6);
    }
    h.x = U.clamp(h.x, -0.7, 0.7);
    return { aim: h, stand: 0.05 };
  }

  // ---------------------------------------------------------
  // 入力
  // ---------------------------------------------------------
  const ptr = { id: null, x: 0, y: 0, down: false, sx: 0, sy: 0, virtual: false };

  function startPress(sx, sy, virtual) {
    ptr.down = true; ptr.x = sx; ptr.y = sy; ptr.sx = sx; ptr.sy = sy; ptr.virtual = !!virtual;
    if (!virtual) {
      G.lastInput = G.t;
      if (G.firstInput < 0) G.firstInput = G.t;
      if (G.demo) endDemo(true);
    }
    if (G.phase === 'ready' || G.phase === 'grow') {
      ST.press();
      if (G.phase === 'ready') setPhase('grow');
      return;
    }
    if (G.phase === 'dip' || G.phase === 'cleared' || G.phase === 'rise') { ST.press(); return; }
    retarget(sx, sy);
    ST.press();
    if (G.phase === 'after') G.afterEmit = 0;
  }
  function retarget(sx, sy) {
    const o = pick(sx, sy);
    if (o) {
      const a = aimFor(o, sx, sy, null);
      G.lock = { o, u: a.u, sx, sy };
      if (o.kind === 'cup') { o.hits++; G.tapsOnCup++; }
    } else {
      const a = aimEmpty(sx, sy);
      G.lock = { o: null, aim: a.aim, stand: a.stand, sx, sy };
    }
    updateAim();
  }
  function updateAim() {
    if (!G.lock) return;
    let a;
    if (G.lock.o) {
      const o = G.lock.o;
      if (o.gone || o.st === 'gone' || o.st === 'fall' || o.st === 'out') { G.lock.o = null; G.lock.aim = ST.tgtAim || ST.tip; G.lock.stand = 0.05; return; }
      a = aimFor(o, G.lock.sx, G.lock.sy, G.lock);
    } else a = { aim: G.lock.aim, stand: G.lock.stand };
    ST.tgtAim = a.aim;
    ST.tgt = ST.tipFor(a.aim, a.stand);
  }
  function movePress(sx, sy) {
    ptr.x = sx; ptr.y = sy;
    if (!ptr.virtual) G.lastInput = G.t;
    if (G.phase !== 'play' && G.phase !== 'after') return;
    // 指が大きく動いたら相手を選びなおす
    if (Math.hypot(sx - ptr.sx, sy - ptr.sy) > Math.max(18, cam.H * 0.03)) {
      ptr.sx = sx; ptr.sy = sy;
      retarget(sx, sy);
    }
  }
  function endPress() {
    if (!ptr.down) return;
    ptr.down = false;
    if (!ptr.virtual) G.lastInput = G.t;
    ST.release();
  }

  canvas.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    S.init();
    if (ptr.id !== null && ptr.down && !ptr.virtual) return;
    ptr.id = e.pointerId;
    try { canvas.setPointerCapture(e.pointerId); } catch (_) { /* なし */ }
    startPress(e.clientX, e.clientY, false);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerId !== ptr.id || !ptr.down || ptr.virtual) return;
    movePress(e.clientX, e.clientY);
  });
  const up = (e) => { if (e.pointerId !== ptr.id) return; if (!ptr.virtual) endPress(); ptr.id = null; };
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('lostpointercapture', up);
  window.addEventListener('contextmenu', (e) => e.preventDefault());
  document.addEventListener('gesturestart', (e) => e.preventDefault());
  document.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });

  // ---------------------------------------------------------
  // お手本（しばらく触らないと、手が出てきて吹いてみせる）
  // ---------------------------------------------------------
  function nextDemoTarget() {
    const d = dands.find((x) => !x.gone && !x.bald && x.left > 0);
    const cUp = cups.find((x) => !x.gone && x.st === 'up');
    const cLy = cups.find((x) => !x.gone && x.st === 'lying');
    const bb = B.list.find((b) => b.clutter && (b.st === 'dome' || b.st === 'hover'));
    const restS = TH.seeds.filter((s) => s.st === 'rest');
    // 種類ごとに吹き方を変えて見せる：綿毛はちょん、コップは長く、シャボン玉はそっと
    const kinds = [];
    if (d) kinds.push({ o: d, hold: 0.25 });
    if (cUp || cLy) kinds.push({ o: cUp || cLy, hold: 1.7 });
    if (bb) kinds.push({ o: bb, hold: 0.25 });
    if (!kinds.length && restS.length) {
      const s = restS[0];
      kinds.push({ pt: { x: s.p.x, y: 0.01, z: s.p.z }, hold: 0.5 });
    }
    if (!kinds.length) return null;
    return kinds[G.demoCount % kinds.length];
  }
  function screenOf(tg) {
    if (tg.o) {
      if (tg.o.kind === 'cup') { const f = tg.o.frame(); return cam.P({ x: f.B.x + f.a.x * 0.07, y: f.B.y + f.a.y * 0.07, z: f.B.z + f.a.z * 0.07 }); }
      if (tg.o.kind === 'dand') return cam.P(tg.o.head());
      return cam.P(tg.o.p);
    }
    return cam.P(tg.pt);
  }
  function startDemo(kind) {
    let tg;
    if (kind === 'big') tg = { pt: { x: ST.tip.x, y: ST.tip.y + 0.03, z: ST.tip.z + 0.05 }, hold: 3.2, big: true };
    else if (kind === 'after') tg = { o: B.big, hold: 0.8 };
    else tg = nextDemoTarget();
    if (!tg) return;
    const p0 = screenOf(tg);
    G.demo = { tg, t: 0, st: 'in', from: { x: cam.W * 0.78, y: cam.H * 1.15 }, x: cam.W * 0.78, y: cam.H * 1.15, a: 0, press: 0, pressT: 0, target: p0 };
    G.demoCount++;
  }
  function endDemo(cancel) {
    if (!G.demo) return;
    if (G.demo.st === 'press' && ptr.virtual) { endPress(); }
    if (cancel) G.demo = null;
    else { G.demo.st = 'out'; G.demo.t = 0; }
  }
  function updateDemo(dt) {
    const D = G.demo;
    if (!D) return;
    D.t += dt;
    const tgt = screenOf(D.tg);
    if (D.st === 'in') {
      const k = U.easeInOut(D.t / 0.9);
      D.x = U.lerp(D.from.x, tgt.x, k); D.y = U.lerp(D.from.y, tgt.y, k);
      D.a = Math.min(1, D.t / 0.4);
      if (D.t >= 0.95) {
        D.st = 'press'; D.t = 0;
        startPress(tgt.x, tgt.y, true);
      }
    } else if (D.st === 'press') {
      D.x = tgt.x; D.y = tgt.y;
      D.press = Math.min(1, D.t / 0.12);
      if (ptr.down && ptr.virtual) { ptr.x = tgt.x; ptr.y = tgt.y; }
      if (D.t >= D.tg.hold) {
        if (ptr.virtual) endPress();
        D.st = 'out'; D.t = 0;
      }
    } else if (D.st === 'out') {
      D.press = Math.max(0, 1 - D.t / 0.15);
      D.a = Math.max(0, 1 - D.t / 0.7);
      D.y -= dt * 20;
      if (D.t > 0.75) { G.demo = null; G.lastDemoEnd = G.t; }
    }
  }

  // ---------------------------------------------------------
  // 進行
  // ---------------------------------------------------------
  function setPhase(p) { G.phase = p; G.phaseT = 0; }

  // ストローの自動の動き（シャボン液にひたす）
  let tween = null;
  function dipSequence(done, quick) {
    const sp = quick ? 0.6 : 1;
    const dp = dish.pos;
    const above = { x: dp.x, y: 0.08, z: dp.z - 0.02 };
    const inLiq = { x: dp.x + 0.005, y: 0.006, z: dp.z };
    const M = ST.mouth();
    const tipAbove = U.add(above, U.mul(U.norm(U.sub(above, M)), -0.0));
    tween = {
      keys: [
        { at: 0.0, p: { ...ST.tip } },
        { at: 0.7 * sp, p: tipAbove },
        { at: 1.05 * sp, p: inLiq, fx: () => { S.dip(); dish.ripple = 1; } },
        { at: 1.45 * sp, p: inLiq },
        { at: 1.85 * sp, p: { x: dp.x - 0.02, y: 0.06, z: dp.z } },
        { at: 2.6 * sp, p: G.phase === 'after' ? { ...ST.tip } : bubbleTip() },
      ],
      t: 0, done,
    };
  }
  function bubbleTip() {
    const M = ST.mouth();
    const aim = { x: -0.04, y: 0.07, z: 0.45 };
    return ST.tipFor(aim, 0, M, 0.24);
  }
  function updateTween(dt) {
    if (!tween) return false;
    tween.t += dt;
    const K = tween.keys;
    let i = 0;
    while (i < K.length - 1 && tween.t > K[i + 1].at) {
      i++;
      if (K[i].fx && !K[i].fired) { K[i].fired = true; K[i].fx(); }
    }
    if (i >= K.length - 1) {
      ST.tgt = { ...K[K.length - 1].p };
      const d = tween.done; tween = null; d && d();
      return true;
    }
    const a = K[i], b = K[i + 1];
    const k = U.easeInOut((tween.t - a.at) / (b.at - a.at));
    ST.tgt = { x: U.lerp(a.p.x, b.p.x, k), y: U.lerp(a.p.y, b.p.y, k), z: U.lerp(a.p.z, b.p.z, k) };
    if (K[i].fx && !K[i].fired) { K[i].fired = true; K[i].fx(); }
    return true;
  }

  // 最後のひと吹き（どうしても片付かないとき）
  function sweepAll() {
    G.sweepAll = true;
    G.sweepT = 0;
    const dir = { x: 0, y: 0, z: 1 };
    for (const d of dands) if (!d.gone) d.sweep(dir);
    for (const c of cups) if (!c.gone && c.st !== 'fall') c.sweep();
    ST.tgt = ST.tipFor({ x: 0, y: 0.03, z: 0.5 }, 0.0, null, 0.3);
    ST.press(); ST.holdT = 1.2;
    G.sweepRelease = 1.4;
  }

  function update(dt) {
    G.t += dt;
    G.phaseT += dt;
    G.rollSpeed = 0;
    SC.update(dt);

    // 時間がたつと少しずつ吹く力が効きやすくなる
    if (G.phase === 'play') {
      G.assist = 1 + 0.6 * U.sstep(18, 36, G.t);
    } else G.assist = 1;
    air.boost = 1 + (G.assist - 1) * 0.5;

    // お手本
    if (!G.demo && !ptr.down && !tween) {
      const idle = G.t - Math.max(G.lastInput, G.lastDemoEnd);
      if (G.phase === 'play') {
        const wait = G.firstInput < 0 ? (G.demoCount === 0 ? 3.2 : 2.6) : (G.t > 30 ? 3.5 : 6.5);
        if (idle > wait) startDemo('play');
      } else if (G.phase === 'ready' && idle > 2.2 && G.phaseT > 1.5) {
        startDemo('big');
      } else if (G.phase === 'grow' && G.phaseT > 1 && idle > 2.4) {
        startDemo('big');
      } else if (G.phase === 'after' && idle > 14 && G.phaseT > 6) {
        startDemo('after');
      }
    }
    updateDemo(dt);

    // 押している間は相手を追いかける
    if (ptr.down && G.lock && (G.phase === 'play' || G.phase === 'after')) updateAim();
    if (!ptr.down && !tween && (G.phase === 'play' || G.phase === 'after') && ST.S < 0.05) {
      // しばらく吹かないと、ストローは手元にもどる
      const rest = G.t - G.lastInput;
      if (rest > 2.2 && !G.demo) ST.tgt = ST.home(G.t);
    }

    updateTween(dt);
    ST.update(dt, G);
    air.update(dt);
    air.updateDust(dt);

    for (const d of dands) d.update(dt, G);
    for (const c of cups) c.update(dt, G);
    TH.collide(cups, G);
    // ころがるコップがシャボン玉に当たると割れる
    for (const c of cups) {
      if (c.gone || c.st !== 'lying') continue;
      const cc = c.center();
      for (const b of B.list) if (b.st === 'dome' && Math.hypot(b.p.x - cc.x, b.p.z - cc.z) < b.r + 0.035) B.pop(b);
    }
    TH.updateSeeds(dt, G);
    B.update(dt, G);
    B.bigUpdate(dt, G);
    dish.update(dt); bottle.update(dt);
    S.rolling(Math.min(1, G.rollSpeed * 1.4));

    // 息の音
    S.breath(G.phase === 'grow' ? ST.S * 0.5 : ST.S, ST.dir.y);

    // ---- 進行 ----
    if (G.phase === 'play') {
      G.clutter = clutterCount();
      if (G.t > 41 && !G.sweepAll) sweepAll();
      if (G.sweepAll) {
        G.sweepT += dt;
        if (G.sweepRelease > 0) { G.sweepRelease -= dt; if (G.sweepRelease <= 0) ST.release(); }
        for (const b of B.list) if (b.clutter && (b.st === 'dome' || b.st === 'hover')) { b.st = 'air'; b.v = { x: U.rand(-0.1, 0.1), y: 0.4, z: 0.45 }; }
      }
      if (G.clutter === 0) {
        // 小さなものの残りもまとめて
        for (const s of TH.seeds) if (s.st === 'rest') { s.st = 'air'; s.v = { x: U.rand(-0.1, 0.1), y: 0.4, z: 0.4 }; }
        for (const d of dands) if (!d.gone && !d.fall) { d.stemV.x = 0; d.stemV.z = 0.9; }
        G.clearedAt = G.t;
        setPhase('cleared');
        S.clear();
        if (G.demo) endDemo(true);
      }
    } else if (G.phase === 'cleared') {
      if (G.phaseT > 0.9 && (!ptr.down || G.phaseT > 2.5)) {
        setPhase('dip');
        ST.release();
        dipSequence(() => { G.film = 1; ST.wet = 1; setPhase('ready'); ST.follow = 9; });
      }
    } else if (G.phase === 'ready') {
      ST.bubbleMode = true;
      if (ptr.down) { setPhase('grow'); }
    } else if (G.phase === 'grow') {
      ST.bubbleMode = true;
      ST.tgt = bubbleTip();
      if (ptr.down) {
        G.grow = Math.min(1, G.grow + dt / 2.7);
      }
      B.bigGrow(ST.tip, ST.dir, G.grow);
      S.grow(G.grow, ptr.down);
      // 手を離してもしばらくそのまま。十分大きければ自然にはなれる
      const idle = G.t - G.lastInput;
      if (G.grow >= 1 || (!ptr.down && G.grow > 0.6 && idle > 1.3 && !G.demo)) {
        B.bigRelease(ST.dir);
        S.grow(1, false);
        S.big();
        G.bigAt = G.t;
        setPhase('rise');
        ST.release();
        G.film = 0;
        if (G.demo) endDemo(false);
      }
    } else if (G.phase === 'rise') {
      ST.bubbleMode = false;
      if (G.phaseT > 2.2) { setPhase('after'); air.calm = 1; ST.follow = 14; G.film = 12; }
    }
    if (G.phase === 'after') afterPlay(dt);

    // 明るさ（大きなシャボン玉のあと、部屋が明るくなる）
    const glowT = G.bigAt > 0 ? U.smooth((G.t - G.bigAt) / 2.5) : 0;
    SC.glow = glowT;
    SC.sunK = 0.80 + 0.42 * glowT;
    air.calm = Math.max(air.calm, glowT);
    S.ambient(glowT);
    if (G.bigAt > 0 && Math.random() < dt / 1.8) S.twinkle();
  }

  // 大きなシャボン玉のあと：吹くと小さなシャボン玉がでる。外から綿毛も飛んでくる
  function afterPlay(dt) {
    if (ptr.down && ST.S > 0.2 && !tween) {
      G.afterEmit = (G.afterEmit || 0) - dt;
      if (G.afterEmit <= 0 && G.film > 0) {
        G.afterEmit = 0.16 + Math.random() * 0.1;
        const r = U.rand(0.008, 0.02);
        const b = B.add(ST.tip.x + ST.dir.x * (r + 0.004), ST.tip.y + ST.dir.y * (r + 0.004) + r * 0.2, ST.tip.z + ST.dir.z * (r + 0.004), r, 'air', { free: true, life: U.rand(4, 9) });
        b.v = { x: ST.dir.x * 0.5 + U.rand(-0.08, 0.08), y: 0.12 + U.rand(0, 0.15), z: ST.dir.z * 0.5 };
        b.f = Math.random() * 20;
        G.film--;
        S.blowSmall();
      }
    }
    if (!ptr.down && G.film < 5 && !tween && G.t - G.lastInput > 0.5 && !G.demo) {
      dipSequence(() => { G.film = 12; ST.wet = 1; }, true);
    }
    // 外から綿毛がふわふわ
    if (Math.random() < dt / 7) {
      TH.addSeed({ x: U.rand(-0.7, -0.15), y: U.rand(0.35, 0.8), z: SC.WALLZ + 0.2 }, { x: U.rand(-0.05, 0.1), y: -0.03, z: -0.25 });
      const s = TH.seeds[TH.seeds.length - 1];
      s.inbound = 2.5;
    }
    for (const s of TH.seeds) {
      if (s.inbound > 0) { s.inbound -= dt; s.v.z = Math.min(s.v.z, -0.12); }
    }
  }

  // ---------------------------------------------------------
  // 描く
  // ---------------------------------------------------------
  let dustGlow = null;
  function render() {
    const W = cam.W, H0 = cam.H, dpr = cam.dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;

    // 外
    SC.drawOutside(ctx);
    for (const s of TH.seeds) if (s.st === 'out') TH.drawSeed(ctx, s);
    for (const b of B.list) if (b.st === 'out') B.drawOne(ctx, b);
    B.drawPops(ctx, true);
    // 部屋
    SC.drawRoom(ctx);
    SC.drawCurtain(ctx);
    B.drawWet(ctx);
    // 接地の影
    for (const d of dands) d.contact(ctx);
    for (const c of cups) c.contact(ctx);
    dish.contact(ctx); bottle.contact(ctx);
    // 日ざしと影
    SC.drawLight(ctx, (g) => {
      for (const d of dands) d.shadow(g);
      for (const c of cups) c.shadow(g);
      bottle.shadow(g);
      B.shadow(g);
      // ストローの影
      const M = ST.mouth();
      const s0 = SC.shadowOnTable(U.add(ST.tip, U.mul(ST.dir, -0.12))), s1 = SC.shadowOnTable(ST.tip);
      const p0 = cam.P({ x: s0.x, y: 0, z: s0.z }), p1 = cam.P({ x: s1.x, y: 0, z: s1.z });
      g.strokeStyle = 'rgba(0,0,0,0.35)'; g.lineWidth = Math.max(1, 0.006 * p1.k); g.lineCap = 'round';
      g.beginPath(); g.moveTo(p0.x, p0.y); g.lineTo(p1.x, p1.y); g.stroke();
      void M;
      // 大きなシャボン玉の影（うすい輪）
      if (B.big.st !== 'none') {
        const s = SC.shadowOnTable(B.big.p);
        const p = cam.P({ x: s.x, y: 0, z: s.z });
        g.strokeStyle = 'rgba(0,0,0,0.10)'; g.lineWidth = Math.max(1, B.big.r * p.k * 0.12);
        g.beginPath(); g.ellipse(p.x, p.y, B.big.r * p.k, B.big.r * p.k * 0.55, 0, 0, U.TAU); g.stroke();
      }
    });
    B.drawCaustics(ctx);
    B.drawRainbow(ctx, SC.glow);
    SC.drawShafts(ctx);
    // ほこり
    if (!dustGlow) dustGlow = A.T.glow('255,244,220');
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const d of air.dust) {
      const sun = SC.inSun(d.p.x, d.p.y, d.p.z);
      if (sun < 0.3) continue;
      const p = cam.P(d.p);
      const tw = 0.5 + 0.5 * Math.sin(G.t * 2.3 + d.tw * 5);
      const s = Math.max(1.5, 0.0025 * p.k) * d.sz;
      ctx.globalAlpha = 0.35 * sun * tw * (0.8 + SC.glow * 0.4);
      ctx.drawImage(dustGlow, p.x - s, p.y - s, s * 2, s * 2);
    }
    ctx.restore();

    // 奥から順に
    const list = [];
    for (const d of dands) if (!d.gone) list.push({ d: d.depth(), f: () => d.draw(ctx, G) });
    for (const c of cups) if (!c.gone) list.push({ d: c.depth(), f: () => c.draw(ctx) });
    list.push({ d: dish.depth(), f: () => dish.draw(ctx) });
    list.push({ d: bottle.depth(), f: () => bottle.draw(ctx) });
    for (const b of B.list) if (b.st !== 'gone' && b.st !== 'out') list.push({ d: cam.P(b.p).d, f: () => B.drawOne(ctx, b) });
    for (const s of TH.seeds) if (s.st !== 'out') list.push({ d: cam.P(s.p).d, f: () => TH.drawSeed(ctx, s) });
    if (B.big.st !== 'none') list.push({ d: cam.P(B.big.p).d, f: () => B.drawBig(ctx) });
    for (const seg of ST.segments(5)) list.push({ d: seg.d, f: () => ST.drawSeg(ctx, seg, G) });
    list.sort((a, b) => b.d - a.d);
    for (const it of list) it.f();

    // 膜
    if (G.phase === 'ready' || (G.phase === 'grow' && G.grow < 0.03)) B.drawFilm(ctx, ST.tip, ST.dir, 1, G.t);
    ST.drawAir(ctx);
    B.drawPops(ctx, false);

    // 明るさの変化
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.drawImage(vignette, 0, 0, canvas.width, canvas.height);
    if (SC.glow > 0) {
      ctx.globalCompositeOperation = 'soft-light';
      ctx.fillStyle = `rgba(255,214,160,${0.35 * SC.glow})`;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = `rgba(60,45,25,${0.06 * SC.glow})`;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    } else {
      ctx.fillStyle = 'rgba(25,30,45,0.07)';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    ctx.restore();

    // お手本の手
    if (G.demo) {
      const D = G.demo;
      const size = Math.min(W, H0) * 0.16;
      if (D.st === 'press') H.drawRing(ctx, D.x, D.y, (G.t * (D.tg.hold > 0.5 ? 0.9 : 1.6)) % 1, D.a, size);
      H.draw(ctx, D.x, D.y, D.a * 0.78, D.press, size);
    }
  }

  // ---------------------------------------------------------
  // ループ
  // ---------------------------------------------------------
  let last = performance.now();
  const pace = { n: 0, sum: 0, cuts: 0 };
  function frame(now) {
    let dt = (now - last) / 1000;
    last = now;
    // かくつくときは解像度を少し下げる（最初のうちに数回まで）
    if (dt < 0.25 && G.t > 1.5 && pace.cuts < 3) {
      pace.n++; pace.sum += dt;
      if (pace.n >= 90) {
        if (pace.sum / pace.n > 1 / 42 && budget > 0.9e6) { budget = Math.max(0.9e6, budget * 0.68); pace.cuts++; resize(); }
        else if (pace.sum / pace.n <= 1 / 50) pace.cuts = 3; // じゅうぶん速い
        pace.n = 0; pace.sum = 0;
      }
    }
    if (dt > 0.1) dt = 0.1;
    // こまかく分けて計算（物理を安定させる）
    const steps = dt > 1 / 45 ? 2 : 1;
    for (let i = 0; i < steps; i++) update(dt / steps);
    render();
    requestAnimationFrame(frame);
  }

  // テスト用の入口
  A.debug = {
    G, get dands() { return dands; }, get cups() { return cups; },
    render: () => render(),
    step(sec, fps) { fps = fps || 60; const n = Math.round(sec * fps); for (let i = 0; i < n; i++) update(1 / fps); render(); },
    press: (x, y) => { S.init(); ptr.id = 'test'; startPress(x, y, false); },
    move: (x, y) => movePress(x, y),
    release: () => { endPress(); ptr.id = null; },
    clutter: () => clutterCount(),
    pickAt: (x, y) => { const o = pick(x, y); return o ? o.kind : null; },
    screen: (o) => o.kind === 'cup' ? cam.P(o.center()) : o.kind === 'dand' ? cam.P(o.head()) : cam.P(o.p),
  };

  // 開始
  SC.init();
  TH.init();
  B.init();
  B.initRainbow();
  air.initDust();
  setupWorld();
  resize();
  ST.tip = ST.home(0); ST.tgt = { ...ST.tip };
  window.addEventListener('resize', () => { resize(); });
  if (!/[?&]paused/.test(location.search)) requestAnimationFrame(frame);
  else render();
})(window.A);
