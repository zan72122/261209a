'use strict';
// ゲームの進行・入力・水のかけ方
const KID_CFGS = [
  { hairStyle: 'pigtails', hair: '#3b2416', skin: '#f6d3b3', top: 'dress', topCol: '#ff6fae', pattern: 'dots', patCol: '#ffffff', bottom: 'none', boots: '#ffcc1f', accent: '#ff3b6b' },
  { hairStyle: 'short', hair: '#20160f', skin: '#e7b48a', top: 'tee', topCol: '#2f8fe8', pattern: 'stripes', patCol: '#ffffff', bottom: 'shorts', bottomCol: '#ff8a1f', boots: '#e8333f', accent: '#ffffff' },
  { hairStyle: 'bob', hair: '#6b4424', skin: '#f3cfae', top: 'tee', topCol: '#ffd21f', pattern: 'flower', patCol: '#ffffff', patCol2: '#ff7a1f', bottom: 'skirt', bottomCol: '#e8394a', boots: '#2f7de1', accent: '#2fbf71' },
];
const BALLOON_COLS = ['#ff4d6d', '#3fa9f5', '#ffd23a', '#7bd389', '#c77dff', '#ff9f1c'];

const Game = {
  L: null,
  kids: [],
  state: 'intro', stateT: 0, time: 0, round: 0,
  balloons: [], hoses: new Map(), oldHoses: [],
  tasks: [],
  shake: 0, lastInput: -100,
  screenSplats: [],
  rainbow: 0, sprOn: 0, sprAng: 0, sprEmit: 0, sprSoundT: 0,
  hint: null, hintCooldown: 0,
  restNozzle: { x: 0, ang: -0.5 },
  dripSoundT: 0,
};

Game.init = function () {
  this.kids = KID_CFGS.map((c, i) => new Kid(c, i));
};

Game.layout = function (W, H, dpr) {
  const portrait = H > W;
  const unit = Math.min(W, H);
  const horizonY = H * (portrait ? 0.38 : 0.36);
  const fenceTop = horizonY - H * (portrait ? 0.1 : 0.14);
  const lawnTop = horizonY + Math.max(8, H * 0.03);
  const feetY = H * (portrait ? 0.75 : 0.8);
  const s = Math.min(H * 0.55 / 400, W / (3.2 * 165));
  const spacing = Math.min(W * 0.31, 200 * s);
  const kidX = [-1, 0, 1].map((k) => W / 2 + k * spacing);
  const puddle = { cx: W / 2, cy: feetY + 4 * s, rx: spacing + 100 * s, ry: 30 * s + 8 };
  const sprinkler = { x: W / 2, y: Math.min(H - unit * 0.05, feetY + (H - feetY) * 0.6) };
  const spray = Math.max(unit, H * 0.6);
  const L = { W, H, dpr, unit, spray, horizonY, fenceTop, lawnTop, feetY, s, spacing, kidX, puddle, sprinkler };
  this.L = L;
  this.restNozzle.x = W * 0.86;
  BG.build(L);
  FX.setLayout(L, (p, inP) => this.onParticleLand(p, inP));
  this.kids.forEach((k, i) => {
    k.setScale(s, dpr);
    k.x = kidX[i];
    k.y = feetY + (i === 1 ? -2 : 3) * s;
  });
};

// ---------- 小さな予定表 ----------
Game.after = function (delay, fn) { this.tasks.push({ t: delay, fn }); };

Game.setState = function (s) { this.state = s; this.stateT = 0; };

// ---------- 進行 ----------
Game.update = function (dt) {
  this.time += dt;
  this.stateT += dt;
  const L = this.L;

  for (let i = this.tasks.length - 1; i >= 0; i--) {
    const tk = this.tasks[i];
    tk.t -= dt;
    if (tk.t <= 0) { this.tasks.splice(i, 1); tk.fn(); }
  }

  switch (this.state) {
    case 'intro':
      // きれいな服でわくわく → 水たまりへジャンプ
      if (this.stateT > 2.9) this.startJump();
      break;
    case 'jumping':
      if (this.kids.every((k) => k.state === 'muddy' && !k.mudQueue.length && !k.dirty && !k.needCov0)) {
        this.setState('play');
        this.lastInput = Math.max(this.lastInput, this.time - 3);
        this.hintCooldown = 0;
      }
      break;
    case 'play':
      this.updatePlay(dt);
      break;
    case 'allclean':
      if (this.stateT > 1.3) this.startFinale();
      break;
    case 'finale':
      this.updateFinale(dt);
      if (this.stateT > 12) { this.setState('after'); this.sprOn = 0; }
      break;
    case 'after':
      this.rainbow = Math.max(0, this.rainbow - dt * 0.35);
      if (this.stateT > 1.5) this.kids.forEach((k) => (k.cheerTarget = 0));
      if (this.stateT > 5.5) { this.kids.forEach((k) => { k.state = 'clean'; k.happyT = 0; }); this.setState('intro'); this.stateT = 1.6; }
      break;
  }
  if (this.state === 'finale') this.rainbow = Math.min(1, this.rainbow + dt * 0.5);

  for (const k of this.kids) {
    k.update(dt);
    if (k.needCov0 && !k.mudQueue.length && !k.dirty) { k.cov0 = Math.max(0.15, k.cov); k.needCov0 = false; }
  }
  this.updateBalloons(dt);
  this.updateHoses(dt);
  this.updateSprinkler(dt);
  this.updateHint(dt);

  // 画面についた泥
  for (let i = this.screenSplats.length - 1; i >= 0; i--) {
    const sp = this.screenSplats[i];
    sp.life += dt;
    if (sp.life > 0) sp.y += sp.vy * dt;
    if (sp.life > sp.max) this.screenSplats.splice(i, 1);
  }
  this.shake = Math.max(0, this.shake - dt * 2.5);
  this.dripSoundT -= dt;
  this.restNozzle.ang = -0.45 + Math.sin(this.time * 0.8) * 0.04;
  FX.update(dt);
  BG.update(dt, this.time);
  Sound.update(dt);
};

Game.startJump = function () {
  this.setState('jumping');
  this.round++;
  this.kids.forEach((k, i) => {
    k.cheerTarget = 0;
    k.state = 'jumping';
    k.jumpInto(i === 1 ? 0 : 0.1 + (i === 2 ? 0.08 : 0), (kid) => this.landInPuddle(kid));
  });
};

Game.landInPuddle = function (kid) {
  const L = this.L, u = L.unit, s = L.s;
  kid.state = 'muddy';
  kid.planMud(1234 + kid.idx * 77 + this.round * 999);
  kid.needCov0 = true;
  kid.hit(1);
  // 大きなどろしぶき
  for (let i = 0; i < 55; i++) {
    const side = Math.random() < 0.5 ? -1 : 1;
    const x = kid.x + side * U.rand(10, 70) * s;
    FX.mud(x, kid.y - U.rand(0, 8) * s, side * U.rand(0.1, 1.0) * u, -U.rand(0.5, 1.6) * u, u * U.rand(0.004, 0.011), kid.y + U.rand(-0.03, 0.08) * u);
  }
  for (let i = 0; i < 20; i++) {
    FX.water(kid.x + U.rand(-60, 60) * s, kid.y - 5, U.rand(-0.7, 0.7) * u, -U.rand(0.5, 1.3) * u, u * U.rand(0.004, 0.009), kid.y + U.rand(0, 0.05) * u);
  }
  FX.ripple(kid.x, kid.y, 130 * s, 1.2);
  FX.ripple(kid.x, kid.y, 80 * s, 1);
  this.shake = Math.max(this.shake, 0.8);
  if (kid.idx === 1) {
    Sound.splash(1.6); Sound.plop(0.45);
    // カメラにもピチャッ
    for (let i = 0; i < 4; i++) {
      this.screenSplats.push({ x: U.rand(0.05, 0.95) * L.W, y: U.rand(0.05, 0.6) * L.H, r: u * U.rand(0.018, 0.04), life: -U.rand(0, 0.15), max: U.rand(1.1, 1.6), vy: u * U.rand(0.02, 0.05), sd: Math.random() * 1e6 });
    }
  } else Sound.splash(1.0);
  this.after(0.35, () => Sound.giggle(kid.idx, true));
};

Game.updatePlay = function (dt) {
  for (const k of this.kids) {
    if (k.state !== 'muddy' || k.needCov0) continue;
    k.progress = U.clamp(1 - k.cov / k.cov0, 0, 1);
    if (k.progress >= 0.84) this.kidClean(k);
    // ぽたぽた垂れる泥
    k.dripT = (k.dripT || 0) - dt;
    if (k.dripT <= 0) {
      k.dripT = U.rand(0.5, 1.3);
      const p = k.randomMuddyPoint(true);
      if (p) {
        const [sx, sy] = k.toScreen(p[0], p[1] + 6);
        FX.drip(sx, sy, this.L.unit * U.rand(0.004, 0.007), k.y + U.rand(-2, 6) * this.L.s);
      }
    }
    // ときどき足ぶみでピチャピチャ
    k.stompT = (k.stompT === undefined ? U.rand(4, 9) : k.stompT) - dt;
    if (k.stompT <= 0 && !k.hops.length) {
      k.stompT = U.rand(6, 12);
      k.hop(16, 0.34);
      this.after(0.34, () => this.stomp(k));
    }
  }
  if (this.kids.every((k) => k.state === 'happy')) this.setState('allclean');
};

Game.stomp = function (k) {
  const u = this.L.unit, s = this.L.s;
  for (let i = 0; i < 10; i++) {
    FX.mud(k.x + U.rand(-30, 30) * s, k.y - 2, U.rand(-0.35, 0.35) * u, -U.rand(0.25, 0.6) * u, u * U.rand(0.004, 0.009), k.y + U.rand(-0.01, 0.04) * u);
  }
  FX.ripple(k.x, k.y, 70 * s, 0.9);
  Sound.plop(0.18);
};

Game.randomBodyPoint = function (k) {
  for (let i = 0; i < 40; i++) {
    const lx = U.rand(-60, 60), ly = U.rand(-380, -15);
    if (k.onBody(lx, ly)) return [lx, ly];
  }
  return [0, -200];
};

Game.kidClean = function (k) {
  k.state = 'happy';
  k.happyT = 0;
  k.fadeMud = 0.7;
  k.cheerTarget = 1;
  k.hop(42, 0.5, 0.05); k.hop(36, 0.48, 0.62); k.hop(30, 0.45, 1.16);
  Sound.chime(k.idx);
  this.after(0.15, () => Sound.giggle(k.idx, true));
  for (let i = 0; i < 18; i++) {
    const [lx, ly] = this.randomBodyPoint(k);
    const [sx, sy] = k.toScreen(lx, ly);
    FX.spark(sx, sy, this.L.unit * U.rand(0.02, 0.045), U.rand(0.5, 0.9), U.rand(0, 0.9));
  }
  this.after(2.8, () => { if (k.state === 'happy') k.cheerTarget = 0.35; });
};

// ---------- フィナーレ：虹色の水しぶき ----------
Game.startFinale = function () {
  this.setState('finale');
  this.sprOn = 1;
  Sound.finale();
  const L = this.L, u = L.unit, sp = L.sprinkler;
  for (let i = 0; i < 260; i++) {
    const a = -Math.PI / 2 + U.rand(-0.75, 0.75);
    const v = L.spray * U.rand(0.9, 2.3);
    FX.rainbow(sp.x, sp.y - u * 0.02, Math.cos(a) * v, Math.sin(a) * v, u * U.rand(0.006, 0.014), U.rand(L.lawnTop + u * 0.05, L.H - 5), U.rand(0, 360));
  }
  this.kids.forEach((k, i) => {
    k.cheerTarget = 1;
    for (let j = 0; j < 9; j++) k.hop(30 + Math.random() * 12, 0.46, 0.2 + i * 0.18 + j * 1.25);
  });
  this.after(0.3, () => this.kids.forEach((k) => Sound.giggle(k.idx, true)));
  this.after(4, () => this.kids.forEach((k) => Sound.giggle(k.idx, true)));
};

Game.updateFinale = function (dt) {
  // 子どもたちのまわりもきらきら
  if (Math.random() < dt * 8) {
    const k = U.pick(this.kids);
    const [lx, ly] = this.randomBodyPoint(k);
    const [sx, sy] = k.toScreen(lx, ly);
    FX.spark(sx, sy, this.L.unit * U.rand(0.015, 0.035), 0.6);
  }
};

Game.updateSprinkler = function (dt) {
  const L = this.L, u = L.unit, sp = L.sprinkler, su = L.spray;
  if (this.sprOn) this.sprAng = Math.sin(this.time * 1.3) * 0.85;
  else this.sprAng += (0 - this.sprAng) * Math.min(1, dt * 2);
  if (!this.sprOn) return;
  this.sprEmit += dt * 170;
  const tubeL = u * 0.07;
  while (this.sprEmit >= 1) {
    this.sprEmit -= 1;
    const off = U.rand(-0.5, 0.5);
    const a = -Math.PI / 2 + this.sprAng * 0.75 + off * 0.5 + U.rand(-0.08, 0.08);
    const v = su * U.rand(1.15, 1.75);
    const x = sp.x + off * tubeL;
    const floorY = U.rand(L.lawnTop + u * 0.04, L.H - 4);
    const hue = (U.clamp(off + 0.5, 0, 1) * 300 + this.time * 60) % 360;
    if (Math.random() < 0.8) FX.rainbow(x, sp.y - u * 0.03, Math.cos(a) * v, Math.sin(a) * v, u * U.rand(0.005, 0.011), floorY, hue);
    else FX.water(x, sp.y - u * 0.03, Math.cos(a) * v, Math.sin(a) * v, u * U.rand(0.004, 0.008), floorY, { g: 0.8, drag: 0.4 });
  }
  this.sprSoundT -= dt;
  if (this.sprSoundT <= 0) { this.sprSoundT = 0.14; Sound.sprinkle(); }
};

// ---------- 着地した粒 ----------
Game.onParticleLand = function (p, inP) {
  if ((p.k === 'drip' || p.k === 'mud') && inP && this.dripSoundT <= 0) {
    this.dripSoundT = 0.18;
    Sound.drip(p.k === 'mud' ? 0.05 : 0.035);
  }
};

// ---------- 入力 ----------
Game.pointerDown = function (id, x, y) {
  Sound.init();
  this.lastInput = this.time;
  if (this.hint) this.hint.fade = true;
  this.hoses.set(id, { id, x, y, x0: x, y0: y, t0: this.time, mode: 'pending', nx: x, parts: [], emit: 0, hitN: 0, aimX: x, aimY: y });
};

Game.pointerMove = function (id, x, y) {
  const h = this.hoses.get(id);
  if (!h) return;
  h.x = x; h.y = y;
  this.lastInput = this.time;
  if (h.mode === 'pending' && Math.hypot(x - h.x0, y - h.y0) > this.L.unit * 0.035) h.mode = 'hose';
};

Game.pointerUp = function (id, x, y) {
  const h = this.hoses.get(id);
  if (!h) return;
  this.hoses.delete(id);
  this.lastInput = this.time;
  if (h.mode === 'pending') {
    this.tap(h.x0, h.y0);
  } else {
    h.mode = 'off';
    this.oldHoses.push(h);
  }
};

Game.tap = function (x, y) {
  if (this.state === 'finale') { this.rainbowBurst(x, y); return; }
  this.throwBalloon(x, y);
};

Game.findTarget = function (x, y, strict) {
  let best = null, bestD = 1e9;
  for (const k of this.kids) {
    const a = k.aim(x, y);
    if (!a) continue;
    if (strict) {
      const [lx, ly] = k.toLocal(x, y);
      if (Math.abs(lx) > 85 || ly < -405 || ly > 12) continue;
    }
    const d = Math.abs(x - k.x);
    if (d < bestD) { bestD = d; best = { kid: k, lx: a[0], ly: a[1] }; }
  }
  return best;
};

// ---------- 水風船 ----------
Game.throwBalloon = function (x, y, small = false, hint = false) {
  const L = this.L;
  const tgt = this.findTarget(x, y, false);
  const x0 = U.clamp(x + U.rand(-0.03, 0.03) * L.W, 20, L.W - 20);
  const dist = Math.hypot(x - x0, y - L.H);
  this.balloons.push({
    x0, y0: L.H + L.unit * 0.06, tx: x, ty: y, tgt, t: 0, dur: 0.38 + dist / L.unit * 0.22, peak: L.unit * 0.12 + dist * 0.12,
    col: U.pick(BALLOON_COLS), r: L.unit * (small ? 0.026 : 0.036), small, hint, spin: U.rand(-3, 3), x: x0, y: L.H + 40,
  });
  Sound.tossWhoosh && Sound.tossWhoosh();
};

Game.updateBalloons = function (dt) {
  for (let i = this.balloons.length - 1; i >= 0; i--) {
    const b = this.balloons[i];
    b.t += dt;
    const u = Math.min(1, b.t / b.dur);
    let tx = b.tx, ty = b.ty;
    if (b.tgt) [tx, ty] = b.tgt.kid.toScreen(b.tgt.lx, b.tgt.ly);
    const px = b.x, py = b.y;
    b.x = U.lerp(b.x0, tx, u);
    b.y = U.lerp(b.y0, ty, u) - Math.sin(Math.PI * u) * b.peak;
    b.vx = (b.x - px) / Math.max(dt, 1e-3); b.vy = (b.y - py) / Math.max(dt, 1e-3);
    b.scale = U.lerp(1.25, 0.9, u);
    if (u >= 1) { this.balloons.splice(i, 1); this.burstBalloon(b, tx, ty); }
  }
};

Game.burstBalloon = function (b, x, y) {
  const L = this.L, u = L.unit, s = L.s;
  const k = b.tgt && b.tgt.kid;
  const big = b.small ? 0.6 : 1;
  Sound.pop(); Sound.splash(1.1 * big);
  const floor = (spread) => (k ? k.y + U.rand(-0.01, 0.05) * u : U.clamp(y, L.lawnTop + 4, L.H) + U.rand(0, spread) * u);
  for (let i = 0; i < 46 * big; i++) {
    const a = U.rand(0, U.TAU), v = u * U.rand(0.3, 1.5) * big;
    FX.water(x, y, Math.cos(a) * v, Math.sin(a) * v * 0.8 - u * 0.5, u * U.rand(0.005, 0.013), y < L.lawnTop ? U.rand(L.lawnTop + 5, L.H) : floor(0.06));
  }
  if (k) {
    // お手本の風船は少しだけ（きれいにするのは自分の手で）
    const weak = b.hint && k.progress > 0.35;
    const mudAmt = weak ? 0 : k.mudAt(b.tgt.lx, b.tgt.ly);
    if (!weak) k.burst(b.tgt.lx, b.tgt.ly, (b.hint ? 40 : 72) * (b.hint ? 1 : big));
    k.hit(1);
    Sound.giggle(k.idx, true);
    if (k.state === 'happy' || k.state === 'clean') k.hop(20, 0.35);
    const n = Math.round((4 + 22 * mudAmt) * big);
    for (let i = 0; i < n; i++) {
      const a = U.rand(0, U.TAU), v = u * U.rand(0.25, 1.0);
      FX.mud(x + Math.cos(a) * 20 * s, y + Math.sin(a) * 20 * s, Math.cos(a) * v, Math.sin(a) * v * 0.7 - u * 0.4, u * U.rand(0.004, 0.011), k.y + U.rand(-0.01, 0.05) * u);
    }
    if (mudAmt > 0.25) {
      Sound.plop(0.2);
      for (let i = 0; i < 4; i++) {
        const [sx, sy] = k.toScreen(b.tgt.lx + U.rand(-40, 40), b.tgt.ly + U.rand(20, 60));
        FX.drip(sx, sy, u * U.rand(0.005, 0.008), k.y + U.rand(-2, 6) * s);
      }
      // あらわれた服がきらり
      for (let i = 0; i < 3; i++) {
        const [sx, sy] = k.toScreen(b.tgt.lx + U.rand(-35, 35), b.tgt.ly + U.rand(-35, 35));
        FX.spark(sx, sy, u * U.rand(0.018, 0.03), 0.6, 0.15 + i * 0.12);
      }
    }
  } else if (BG.inPuddle(x, y)) {
    FX.ripple(x, y, u * 0.12, 1.1);
    for (let i = 0; i < 12; i++) FX.mud(x, y, U.rand(-0.4, 0.4) * u, -U.rand(0.3, 0.8) * u, u * U.rand(0.004, 0.009), y + U.rand(-0.01, 0.03) * u);
    Sound.plop(0.25);
  } else if (y > L.lawnTop) {
    FX.wetGround(x, y, u * 0.07);
  }
};

Game.rainbowBurst = function (x, y) {
  const L = this.L, u = L.unit;
  for (let i = 0; i < 70; i++) {
    const a = U.rand(0, U.TAU), v = u * U.rand(0.3, 1.4);
    FX.rainbow(x, y, Math.cos(a) * v, Math.sin(a) * v - u * 0.5, u * U.rand(0.006, 0.013), U.rand(Math.max(y, L.lawnTop) + 5, L.H), U.rand(0, 360));
  }
  for (let i = 0; i < 6; i++) FX.spark(x + U.rand(-1, 1) * u * 0.08, y + U.rand(-1, 1) * u * 0.08, u * U.rand(0.02, 0.04), 0.7, i * 0.05);
  Sound.splash(0.8); Sound.chime(U.randi(0, 2));
  const t = this.findTarget(x, y, true);
  if (t) { t.kid.hit(0); t.kid.hop(24, 0.4); Sound.giggle(t.kid.idx); }
};

// ---------- ホース ----------
Game.nozzleBaseY = function () { return this.L.H - this.L.unit * 0.05; };
Game.nozzleTip = function (h) {
  const L = this.L, by = this.nozzleBaseY();
  const ang = Math.atan2(h.aimY - by, h.aimX - h.nx);
  const len = L.unit * 0.115;
  return { x: h.nx + Math.cos(ang) * len, y: by + Math.sin(ang) * len, ang };
};

Game.updateHoses = function (dt) {
  const L = this.L;
  let active = 0;
  const all = [...this.hoses.values(), ...this.oldHoses];
  for (const h of all) {
    if (h.mode === 'pending' && this.time - h.t0 > 0.28) h.mode = 'hose';
    if (h.mode === 'hose') {
      active++;
      h.nx += (U.clamp(h.x, L.W * 0.08, L.W * 0.92) - h.nx) * Math.min(1, dt * 6);
      h.aimX += (h.x - h.aimX) * Math.min(1, dt * 14);
      h.aimY += (h.y - h.aimY) * Math.min(1, dt * 14);
      h.emit += dt * 75;
      const tip = this.nozzleTip(h);
      while (h.emit >= 1) {
        h.emit -= 1;
        const j = L.unit * 0.012;
        const ex = h.aimX + U.rand(-j, j), ey = h.aimY + U.rand(-j, j);
        const d = Math.hypot(ex - tip.x, ey - tip.y);
        h.parts.push({ sx: tip.x, sy: tip.y, ex, ey, cx: (tip.x + ex) / 2, cy: (tip.y + ey) / 2 - d * 0.18, u: 0, dur: 0.12 + d / L.unit * 0.22, r: L.unit * U.rand(0.006, 0.01), x: tip.x, y: tip.y, hue: (this.time * 220) % 360 });
      }
    }
    let hitting = false;
    for (let i = h.parts.length - 1; i >= 0; i--) {
      const p = h.parts[i];
      p.u += dt / p.dur;
      const u = Math.min(1, p.u);
      const iu = 1 - u;
      p.x = iu * iu * p.sx + 2 * iu * u * p.cx + u * u * p.ex;
      p.y = iu * iu * p.sy + 2 * iu * u * p.cy + u * u * p.ey;
      if (p.u >= 1) {
        h.parts.splice(i, 1);
        if (this.hoseHit(h, p)) hitting = true;
      }
    }
    h.hitting = hitting || (h.hitting && Math.random() < 0.9);
  }
  this.oldHoses = this.oldHoses.filter((h) => h.parts.length > 0);
  Sound.hose(active ? 1 : 0);
  Sound.hoseHit(all.some((h) => h.hitting));
};

Game.hoseHit = function (h, p) {
  const L = this.L, u = L.unit, s = L.s;
  const rainbowMode = this.state === 'finale';
  const t = this.findTarget(p.ex, p.ey, true);
  const sprayBack = (x, y, floorY, n) => {
    for (let i = 0; i < n; i++) {
      const vx = U.rand(-0.5, 0.5) * u, vy = -U.rand(0.1, 0.45) * u;
      if (rainbowMode) FX.rainbow(x, y, vx, vy, u * U.rand(0.004, 0.008), floorY, p.hue + U.rand(-30, 30));
      else FX.water(x, y, vx, vy, u * U.rand(0.003, 0.007), floorY, { max: 1.2 });
    }
  };
  if (t) {
    const k = t.kid;
    const [lx, ly] = k.toLocal(p.ex, p.ey);
    const hx = k.onBody(lx, ly) ? lx : t.lx, hy = k.onBody(lx, ly) ? ly : t.ly;
    const mud = k.state === 'muddy' ? k.mudAt(hx, hy) : 0;
    k.wash(hx, hy, 24, 0.22);
    h.hitN++;
    if (h.hitN % 4 === 0) k.streak(hx + U.rand(-8, 8), hy + 6, U.rand(30, 100), U.rand(4, 9), 0.4);
    const [sx, sy] = k.toScreen(hx, hy);
    sprayBack(sx, sy, k.y + U.rand(-0.01, 0.04) * u, Math.random() < 0.6 ? 1 : 2);
    if (mud > 0.15) {
      if (Math.random() < 0.3) {
        const [dx, dy] = k.toScreen(hx + U.rand(-10, 10), hy + U.rand(8, 20));
        FX.drip(dx, dy, u * U.rand(0.004, 0.007), k.y + U.rand(-2, 6) * s);
      }
      if (Math.random() < 0.08) FX.mud(sx, sy, U.rand(-0.3, 0.3) * u, -U.rand(0.1, 0.3) * u, u * U.rand(0.003, 0.007), k.y + U.rand(0, 0.03) * u);
      if (Math.random() < 0.02) FX.spark(sx + U.rand(-20, 20) * s, sy + U.rand(-20, 20) * s, u * 0.022, 0.5);
    }
    if (k.react < 0.6) k.hit(0);
    Sound.giggle(k.idx);
    return true;
  }
  const inP = BG.inPuddle(p.ex, p.ey);
  if (p.ey < L.lawnTop) {
    // 空へ向けた水はそのまま落ちてくる
    const vx = (p.ex - p.cx) * 2 / p.dur, vy = (p.ey - p.cy) * 2 / p.dur;
    if (rainbowMode) FX.rainbow(p.ex, p.ey, vx * 0.5, vy * 0.5, p.r, U.rand(L.lawnTop + 5, L.H), p.hue);
    else FX.water(p.ex, p.ey, vx * 0.5, vy * 0.5, p.r, U.rand(L.lawnTop + 5, L.H), { max: 3 });
  } else {
    if (inP && Math.random() < 0.35) FX.ripple(p.ex, p.ey, u * 0.04, 0.7);
    if (!inP && Math.random() < 0.15) FX.wetGround(p.ex, p.ey, u * 0.03);
    if (Math.random() < 0.5) sprayBack(p.ex, p.ey, p.ey + 1, 1);
  }
  return false;
};

// ---------- ヒント（手が出てきてお手本） ----------
Game.updateHint = function (dt) {
  const L = this.L;
  if (this.hint) {
    const hn = this.hint;
    hn.t += dt;
    if (hn.t > 1.0 && !hn.tapped && !hn.fade) {
      hn.tapped = true;
      const [x, y] = hn.kid.toScreen(hn.lx, hn.ly);
      this.throwBalloon(x, y, true, true);
    }
    if (hn.t > 2.2 || (hn.fade && (hn.fadeT = (hn.fadeT || 0) + dt) > 0.3)) this.hint = null;
    return;
  }
  if (this.state !== 'play') return;
  if (this.time - this.lastInput < 6 || this.hoses.size) return;
  this.hintCooldown -= dt;
  if (this.hintCooldown > 0) return;
  this.hintCooldown = 6;
  const muddy = this.kids.filter((k) => k.state === 'muddy');
  if (!muddy.length) return;
  const kid = muddy.reduce((a, b) => (b.cov > a.cov ? b : a));
  const p = kid.randomMuddyPoint(false) || [0, -200];
  this.hint = { t: 0, kid, lx: p[0], ly: p[1], tapped: false };
};

// ---------- デバッグ用 ----------
Game.debugCleanAll = function () {
  this.kids.forEach((k) => { if (k.state === 'muddy') { k.clearMud(); k.measure(); this.kidClean(k); } });
};
