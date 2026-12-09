'use strict';
// 進行：レイアウト・入力・相手の動き・最後の大きな風・描画ループ
(function () {
  const G = window.G;
  const S = G.S, WD = G.wind, P = G.props;
  const cv = document.getElementById('c');
  const ctx = cv.getContext('2d');

  const FINALE_AT = 7;      // 風が行き来した回数（自分→相手→自分…）
  const FORCE_FINALE = 44;  // 何もしなくてもこの秒数で必ず大きな変化

  Object.assign(S, {
    t: 0, exch: 0, lastSide: null, finale: false, finaleT: -1, burst: false,
    light: 0, lightTarget: 0, breeze: 0.03, breezeTarget: 0.03,
    lastPlayer: -10, lastAny: 0, partnerAt: 1.4, hint: 0, chimeQ: [],
  });

  const fanP = new G.Fanner('P');
  const fanQ = new G.Fanner('Q');
  let heroP = null, heroQ = null;
  let garden = [];

  const HERO_P = ['#e23b33', '#f6c21c', '#2f78d8', '#33a860'];
  const HERO_Q = ['#ff6c9c', '#8a5bd6', '#ff9a2e', '#1fb3bf'];
  const GARDEN_SETS = [
    ['#e94b3c', '#ffd23f', '#e94b3c', '#ffd23f'],
    ['#3d7be0', '#ffffff', '#3d7be0', '#ffffff'],
    ['#ff7aa8', '#ffe066', '#66c2ff', '#7ad37a'],
    ['#9b59d0', '#ff8fb1', '#9b59d0', '#ff8fb1'],
    ['#2bb3a6', '#f7b32b', '#e8505b', '#3a7bd5'],
    ['#ff9f1c', '#2ec4b6', '#ff9f1c', '#2ec4b6'],
    ['#e63946', '#f1faee', '#457b9d', '#f4a261'],
  ];

  function layout() {
    const W = window.innerWidth, H = window.innerHeight;
    let dpr = Math.min(2, window.devicePixelRatio || 1);
    if (W * H * dpr * dpr > 3.3e6) dpr = Math.max(1, Math.sqrt(3.3e6 / (W * H)));
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    cv.style.width = W + 'px'; cv.style.height = H + 'px';
    const portrait = H > W;
    const u = portrait ? Math.min(W / 740, H / 900) : Math.min(W / 1150, H / 700);
    const L = G.L;
    Object.assign(L, { W, H, dpr, u, portrait, cx: W / 2 });
    L.SW = Math.min(W, 1500 * u);
    L.yE = portrait ? H * 0.64 : H * 0.69;
    L.eaveB = G.clamp(H * 0.075, 40 * u, 72 * u);
    L.fenceBot = L.yE - 165 * u;
    L.fenceTop = L.fenceBot - 105 * u;
    L.yH = L.fenceBot;
    L.treeTop = L.fenceTop - 95 * u;
    L.sunX = W * (portrait ? 0.74 : 0.8);
    L.sunY = L.eaveB + Math.max(55 * u, (L.treeTop - L.eaveB) * 0.42 + 10 * u);
    L.pillarL = 24 * u; L.pillarR = W - 24 * u;
    L.gripPX = L.cx - 0.385 * L.SW; L.gripQX = L.cx + 0.385 * L.SW;
    L.gripY = L.yE - 30 * u;
    L.chimeX = L.cx + 0.03 * L.SW; L.chimeY = L.eaveB - 4 * u;
    L.coilX = L.cx; L.coilY = L.yE + 105 * u;

    G.scene.build();
    G.garden.build();
    fanP.build(); fanQ.build();

    // 縁側の2つの風車（状態は引き継ぐ）
    const mkHero = (x, cols, prev, bead) => {
      const p = new G.Pinwheel({ x, baseY: L.yE + 78 * u, stick: 300 * u, r: 92 * u, colors: cols, gain: 30, drag: 0.33, bead });
      if (prev) { p.angle = prev.angle; p.omega = prev.omega; }
      return p;
    };
    const ho = portrait ? 0.18 : 0.2;
    heroP = mkHero(L.cx - ho * L.SW, HERO_P, heroP, '#f2f2f2');
    heroQ = mkHero(L.cx + ho * L.SW, HERO_Q, heroQ, '#d63a2f');

    // 庭の風車
    const prev = garden;
    garden = [];
    const r = G.rng(77);
    const n = G.clamp(Math.round(W / (125 * u)), 7, 13);
    for (let i = 0; i < n; i++) {
      const depth = 0.15 + r() * 0.75;
      const gy = L.fenceBot + 8 * u + depth * (L.yE - L.fenceBot - 14 * u);
      const s = 0.55 + 0.35 * depth;
      const p = new G.Pinwheel({
        x: ((i + 0.5) / n) * W + (r() - 0.5) * 30 * u, baseY: gy, stick: (150 + r() * 70) * u * s, r: 64 * u * s,
        colors: GARDEN_SETS[i % GARDEN_SETS.length], gain: 46, drag: 0.4, stickCol: [120, 160, 90],
      });
      if (prev[i]) { p.angle = prev[i].angle; p.omega = prev[i].omega; }
      p.kickAt = -1;
      garden.push(p);
    }
    garden.sort((a, b) => a.baseY - b.baseY);
  }

  // ---------- 風を送る ----------
  function level() { return Math.min(S.exch, 8); }

  function sendGust(fromFan, side, big) {
    const L = G.L, u = L.u;
    const lv = level();
    const target = side === 'Q' ? heroQ : heroP;
    const m = fromFan.mouth(S.t);
    let to = { x: target.hx, y: target.hy };
    if (S.finale && big) to = { x: L.cx, y: Math.min(heroP.hy, heroQ.hy) - 40 * u };
    WD.send({
      from: m, to, arc: big ? 200 * u : 330 * u,
      dur: big ? 0.75 : 1.02 - Math.min(0.24, lv * 0.03),
      strength: big ? 1.0 : 0.5 + Math.min(0.45, lv * 0.065),
      side, big, flakes: big ? 8 : 2 + Math.min(5, lv),
      onArrive: big ? onBigArrive : onArrive,
    });
    const pan = side === 'Q' ? [-0.7, 0.7] : [0.7, -0.7];
    G.audio.whoosh(big ? 1 : 0.3 + lv * 0.08, pan[0], big ? 0 : pan[1], big ? 1.2 : 1.0);
  }

  fanP.onApex = (big) => {
    if (S.finale && big) { sendGust(fanP, 'Q', true); return; }
    const flying = WD.gusts.filter((g) => !g.arrived && g.side === 'Q').length;
    if (flying < 3) sendGust(fanP, 'Q', false);
  };
  fanQ.onApex = (big) => {
    if (S.finale && big) { sendGust(fanQ, 'P', true); return; }
    sendGust(fanQ, 'P', false);
  };

  function onArrive(g) {
    const pw = g.side === 'Q' ? heroQ : heroP;
    if (S.lastSide && g.side !== S.lastSide) S.exch++;
    S.lastSide = g.side;
    pw.kick(10 + level() * 3.6);
    pw.bendV += (g.side === 'Q' ? 1 : -1) * 0.8;
    if (g.side === 'Q') {
      if (!S.finale && S.exch >= FINALE_AT) startFinale(0.3);
      else if (S.partnerAt < 0) S.partnerAt = S.t + 0.5 + Math.random() * 0.25;
    } else {
      S.lastHitP = S.t;
    }
  }

  function startFinale(delay) {
    if (S.finale) return;
    S.finale = true;
    S.finaleT = S.t + (delay || 0);
    S.partnerAt = -1;
  }

  // 2つの大きな風が真ん中でぶつかって、庭いっぱいに広がる
  function onBigArrive(g) {
    if (S.burst) return;
    S.burst = true;
    const L = G.L, u = L.u;
    const cx = g.E.x, cy = g.E.y;
    WD.swirl(cx, cy);
    for (const p of garden) p.kickAt = S.t + Math.random() * 0.08;
    heroP.kick(28); heroQ.kick(28);
    S.breezeTarget = 0.62; S.lightTarget = 1;
    S.burstT = S.t;
    for (let i = 0; i < 46; i++) {
      const a = Math.random() * G.TAU, v = (150 + Math.random() * 380) * u;
      P.spawnFlake(cx + Math.cos(a) * 20 * u, cy + Math.sin(a) * 20 * u, Math.cos(a) * v, Math.sin(a) * v * 0.7 - 60 * u);
    }
    P.pokeChime(3.2);
    G.audio.whoosh(1.2, -0.3, 0.3, 2.2);
    const now = S.t;
    S.chimeQ = [0.05, 0.2, 0.38, 0.55, 0.8, 1.05, 1.4, 1.8].map((d, i) => ({ at: now + d, v: 1 - i * 0.08 }));
  }

  // ---------- 入力 ----------
  let drag = null;
  function playerFan() {
    if (S.finale && !S.burst) return; // みんなで大きくあおいでいる間は待つ
    fanP.start(false);
    S.lastPlayer = S.t; S.lastAny = S.t;
  }
  cv.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    G.audio.unlock();
    playerFan();
    drag = { x: e.clientX, y: e.clientY, acc: 0, id: e.pointerId };
  });
  cv.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    drag.acc += Math.hypot(e.clientX - drag.x, e.clientY - drag.y);
    drag.x = e.clientX; drag.y = e.clientY;
    if (drag.acc > 80 * G.L.u) { drag.acc = 0; playerFan(); }
  });
  const end = () => { drag = null; };
  cv.addEventListener('pointerup', end);
  cv.addEventListener('pointercancel', end);
  cv.addEventListener('contextmenu', (e) => e.preventDefault());
  document.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });
  document.addEventListener('touchend', () => G.audio.unlock());
  document.addEventListener('click', () => G.audio.unlock());
  document.addEventListener('gesturestart', (e) => e.preventDefault());

  // ---------- 更新 ----------
  function update(dt) {
    S.t += dt;
    const t = S.t, L = G.L, u = L.u;

    // 相手のうちわ
    if (!S.finale) {
      if (S.partnerAt > 0 && t >= S.partnerAt && !fanQ.busy) {
        S.partnerAt = -1;
        fanQ.start(false);
        S.lastAny = t;
      }
      if (S.partnerAt < 0 && !WD.inFlight() && !fanQ.busy && !fanP.busy && t - S.lastAny > 6) {
        S.partnerAt = t; // しばらく静かなら、相手からそっと送ってくれる
      }
      if (t >= FORCE_FINALE) startFinale(0);
    } else if (!S.finaleStarted && t >= S.finaleT && !fanQ.busy && !fanP.busy) {
      S.finaleStarted = true;
      fanP.start(true); fanQ.start(true);
    } else if (S.burst) {
      if (S.partnerAt > 0 && t >= S.partnerAt && !fanQ.busy) { S.partnerAt = -1; fanQ.start(false); S.lastAny = t; }
      if (S.partnerAt < 0 && !WD.inFlight() && !fanQ.busy && !fanP.busy && t - S.lastAny > 7) S.partnerAt = t;
      if (t - S.burstT > 5) S.breezeTarget = 0.46;
    }

    // 風が強まる・光
    if (!S.finale) S.breezeTarget = 0.03 + S.exch * 0.012;
    S.breeze += (S.breezeTarget - S.breeze) * Math.min(1, dt * (S.burst ? 1.4 : 0.6));
    S.light += (S.lightTarget - S.light) * Math.min(1, dt * 0.7);

    fanP.update(dt); fanQ.update(dt);
    WD.update(dt);
    for (const g of WD.gusts) {
      if (!g.poked && g.p > 0.45) { g.poked = true; P.pokeChime((g.side === 'Q' ? 1 : -1) * (0.5 + g.str * 0.6)); }
    }

    // 自分の番のときは、うちわがそっと光る
    const want = (S.lastSide === 'P' || t > 3.5) && t - S.lastPlayer > 2.6 && !WD.inFlight('Q') && !fanP.busy && !(S.finale && !S.burst);
    S.hint += ((want ? 1 : 0) - S.hint) * Math.min(1, dt * 2.5);
    fanP.hint = S.hint;

    // 風車
    for (const hp of [heroP, heroQ]) {
      const w = WD.at(hp.hx, hp.hy);
      hp.update(dt, Math.max(0, Math.abs(w.vx) - 0.2) * (S.burst ? 1.2 : 0.4), w.vx);
    }
    let gsum = 0;
    for (const p of garden) {
      if (p.kickAt > 0 && t >= p.kickAt) { p.kickAt = -1; p.kick(36 + Math.random() * 8); }
      const w = WD.at(p.hx, p.hy);
      const amb = S.breeze * (0.55 + 0.45 * G.sn(t * 0.35 + p.hx / (500 * u)));
      const eff = S.burst ? Math.max(0, Math.abs(w.vx) - 0.15) : Math.max(0, amb - 0.18);
      p.update(dt, eff, w.vx);
      // 微風では揺れるだけ
      p.rockV += (w.vx - amb) * 0.6 * dt * 10;
      gsum += p.omega;
    }
    G.scene.update(dt);
    G.garden.update(dt, t);
    P.updateChime(dt, t);
    P.updateSmoke(dt, t);
    P.updateFlakes(dt, t);
    while (S.chimeQ.length && S.chimeQ[0].at <= t) {
      const c = S.chimeQ.shift();
      G.audio.chime(c.v, (Math.random() - 0.5) * 1.4);
    }
    G.audio.update(heroP.omega, heroQ.omega, gsum / Math.max(1, garden.length), S.breeze);
  }

  // ---------- 描画 ----------
  function draw() {
    const L = G.L, u = L.u, t = S.t;
    ctx.setTransform(L.dpr, 0, 0, L.dpr, 0, 0);
    G.scene.drawSky(ctx, t);
    G.scene.drawTrees(ctx, t);
    G.garden.drawBack(ctx, t);
    for (const p of garden) p.draw(ctx, u);
    G.garden.drawTufts(ctx, t);
    G.scene.drawFloor(ctx, t);
    P.drawFlakes(ctx, true);
    G.scene.drawFrame(ctx);
    P.drawCoil(ctx, t);
    P.drawSmoke(ctx);
    for (const hp of [heroP, heroQ]) {
      hp.draw(ctx, u);
      G.drawBottle(ctx, hp.x, hp.baseY, u, t, S.light);
    }
    P.drawChime(ctx, t);
    WD.draw(ctx, t);
    P.drawFlakes(ctx, false);
    fanQ.draw(ctx, t);
    fanP.draw(ctx, t);
    G.scene.drawLight(ctx, t);
  }

  let last = performance.now();
  function frame(now) {
    let dt = (now - last) / 1000;
    last = now;
    if (dt > 0.05) dt = 0.05;
    if (dt < 0) dt = 0;
    update(dt);
    draw();
    requestAnimationFrame(frame);
  }

  let rt = 0;
  window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(layout, 120); });
  layout();
  requestAnimationFrame((n) => { last = n; requestAnimationFrame(frame); });

  // 確認用（画面には何も出さない）
  window.__a05 = { S, get heroP() { return heroP; }, get heroQ() { return heroQ; }, get garden() { return garden; }, fanP, fanQ };
})();
