'use strict';
// ---- 世界の寸法と物理 ----
// 座標は「手前の線」上の 2D（x右, y下）。奥行き d(0..1) は (DX,DY)*d だけずらして描く。
const W = 1600, H = 900;
const DX = 24, DY = -56;            // 奥行き1つ分の画面上のずれ
const BD = 0.5;                     // ボールが転がる奥行き
const BOX = DX * BD, BOY = DY * BD; // ボール描画オフセット
const G = 2000, R = 28;
const DECK_Y = 550, DECK_X = 400, GY = 720;
const D_LIP_L = 700, D_IN_L = 712, D_IN_R = 872, D_LIP_R = 884, D_BOT = 856, D_WATER = 800;
const BED_X = 1530, BED_Y = 676;
const POT_X = 100;
const PILE_L = 1160, PILE_R = 1450;
const PLANK_LEN = 300, PLANK_T = 12, PLANK_HR = PLANK_T / 2;

// 固定の当たり面
const STATIC = [
  { ax: POT_X, ay: DECK_Y, bx: POT_X, by: 380, m: 'pot' },
  { ax: -600, ay: DECK_Y, bx: DECK_X, by: DECK_Y, m: 'wood' },
  { ax: DECK_X, ay: DECK_Y, bx: DECK_X, by: GY, m: 'wood' },
  { ax: DECK_X, ay: GY, bx: D_LIP_L, by: GY, m: 'grass' },
  { ax: D_LIP_L, ay: GY, bx: D_IN_L, by: GY, m: 'concrete' },
  { ax: D_IN_L, ay: GY, bx: D_IN_L, by: D_BOT, m: 'concrete' },
  { ax: D_IN_L, ay: D_BOT, bx: D_IN_R, by: D_BOT, m: 'concrete' },
  { ax: D_IN_R, ay: D_BOT, bx: D_IN_R, by: GY, m: 'concrete' },
  { ax: D_IN_R, ay: GY, bx: D_LIP_R, by: GY, m: 'concrete' },
  { ax: D_LIP_R, ay: GY, bx: BED_X, by: GY, m: 'grass' },
  { ax: BED_X, ay: GY, bx: BED_X, by: BED_Y, m: 'brick' },
  { ax: BED_X, ay: BED_Y, bx: 2600, by: BED_Y, m: 'brick' },
];

// 板の「置き場所」2つ：溝に水平（橋）／段差に斜め（坂）
function computeHomes() {
  const bridge = { cx: (D_IN_L + D_IN_R) / 2, cy: GY - PLANK_HR, ang: 0 };
  // 坂：板の下面が段差の角に触れ、下端が芝に乗る角度を求める
  let best = null;
  for (let a = 0.3; a < 0.9; a += 0.0005) {
    const c = Math.cos(a), s = Math.sin(a);
    const nx = s, ny = -c; // 上向き法線
    const ax = DECK_X + PLANK_HR * nx - 2 * c, ay = DECK_Y + PLANK_HR * ny - 2 * s;
    const by = ay + PLANK_LEN * s;
    const err = Math.abs(by - (GY - PLANK_HR));
    if (!best || err < best.err) best = { err, a, ax, ay, bx: ax + PLANK_LEN * c, by };
  }
  const slope = { cx: (best.ax + best.bx) / 2, cy: (best.ay + best.by) / 2, ang: best.a };
  return { bridge, slope };
}
const HOMES = computeHomes();

const Plank = {
  home: 'bridge',
  cx: HOMES.bridge.cx, cy: HOMES.bridge.cy, ang: 0, lift: 0,
  state: 'placed',   // placed | drag | anim
  anim: null, grabU: 0, moves: 0, lastMoveT: -99,
  segs: [],
  ends() {
    const c = Math.cos(this.ang), s = Math.sin(this.ang), h = PLANK_LEN / 2;
    return { ax: this.cx - c * h, ay: this.cy - s * h, bx: this.cx + c * h, by: this.cy + s * h, c, s };
  },
  // 当たり判定を作り直す（置かれているときだけ）
  rebuild() {
    this.segs = [];
    if (this.state !== 'placed') return;
    const e = this.ends();
    const nx = e.s, ny = -e.c; // 上面の法線
    const tAx = e.ax + nx * PLANK_HR, tAy = e.ay + ny * PLANK_HR;
    const tBx = e.bx + nx * PLANK_HR, tBy = e.by + ny * PLANK_HR;
    this.segs.push({ cap: true, ax: e.ax, ay: e.ay, bx: e.bx, by: e.by, r: PLANK_HR, m: 'wood' });
    if (this.home === 'bridge') {
      this.segs.push({ ax: tAx - 26, ay: GY, bx: tAx - 2, by: tAy, m: 'wood' });
      this.segs.push({ ax: tBx + 2, ay: tBy, bx: tBx + 26, by: GY, m: 'wood' });
    } else {
      this.segs.push({ ax: tAx - 30, ay: DECK_Y, bx: tAx + 2, by: tAy + 1, m: 'wood' });
      this.segs.push({ ax: tBx - 2, ay: tBy, bx: tBx + 24, by: GY, m: 'wood' });
    }
  },
  topAt(x) { // 置かれた板の上面の高さ（なければ null）
    if (this.state !== 'placed') return null;
    const e = this.ends();
    const x0 = Math.min(e.ax, e.bx), x1 = Math.max(e.ax, e.bx);
    if (x < x0 || x > x1) return null;
    const t = (x - e.ax) / (e.bx - e.ax);
    return e.ay + (e.by - e.ay) * t - PLANK_HR / Math.cos(this.ang);
  },
};
Plank.rebuild();

function waterY(x, t) {
  return D_WATER + Math.sin(t * 2.1 + x * 0.05) * 1.6 + Math.sin(t * 3.3 - x * 0.09) * 1.0 + World.ripple(x, t);
}

// 真下の面の高さ（影・葉の着地用）
function surfaceBelow(x, y) {
  let best = 1e9, mat = 'grass';
  for (const s of STATIC) {
    if (s.ax === s.bx) continue;
    const x0 = Math.min(s.ax, s.bx), x1 = Math.max(s.ax, s.bx);
    if (x < x0 || x > x1) continue;
    const sy = s.ay + (s.by - s.ay) * (x - s.ax) / (s.bx - s.ax);
    if (sy >= y - 2 && sy < best) { best = sy; mat = s.m; }
  }
  if (x > D_IN_L && x < D_IN_R) {
    const wy = waterY(x, World.t);
    if (wy >= y - 2 && wy < best) { best = wy; mat = 'water'; }
  }
  const pt = Plank.topAt(x);
  if (pt !== null && pt >= y - 2 && pt < best) { best = pt; mat = 'wood'; }
  return { y: best, m: mat };
}

const BALL_COLORS = ['#d8352a', '#f0b922', '#2c6fc4'];

class Ball {
  constructor(x, y, i) {
    this.x = x; this.y = y; this.vx = 0; this.vy = 0; this.i = i;
    this.color = BALL_COLORS[i % 3];
    this.ang = Math.random() * 6; this.av = 0;
    this.contact = null; this.contactT = 0; this.wet = 0;
    this.held = false; this.tossT = 0; this.rest = 0; this.squash = 0; this.sqAng = 0;
    this.inWater = false; this.where = 'deck'; this.whereT = 0; this.lastImpact = 0;
  }
  speed() { return Math.hypot(this.vx, this.vy); }
}

const World = {
  t: 0, balls: [], particles: [], ripples: [], events: [],
  wind: 0, gust: 0, gustT: -99, gustX: -400,
  init() {
    this.balls = [new Ball(175, DECK_Y - R, 2), new Ball(250, DECK_Y - R, 1), new Ball(325, DECK_Y - R, 0)];
  },
  ripple(x, t) {
    let v = 0;
    for (const r of this.ripples) {
      const age = t - r.t0; if (age < 0 || age > 2.5) continue;
      const d = Math.abs(x - r.x) - age * 140;
      if (Math.abs(d) < 30) v += Math.cos(d * 0.2) * r.a * (1 - age / 2.5) * (1 - Math.abs(d) / 30);
    }
    return v;
  },
  emit(type, data) { this.events.push(Object.assign({ type }, data)); },
  windAt(x) {
    const base = 0.35 + 0.25 * Math.sin(this.t * 0.37) + 0.15 * Math.sin(this.t * 1.13 + x * 0.004);
    let g = 0;
    if (this.gust > 0) {
      const front = this.gustX;
      const d = front - x;
      if (d > -100 && d < 900) g = this.gust * U.smooth((d + 100) / 200) * (1 - U.smooth((d - 500) / 400));
    }
    return base + g;
  },
  startGust(power) {
    this.gust = power; this.gustT = this.t; this.gustX = -300;
    Snd.gust();
  },
  step(dt) {
    this.t += dt;
    // 突風の前線が左から右へ
    if (this.gust > 0) {
      this.gustX += dt * 900;
      if (this.gustX > 2600) this.gust = 0;
    }
    this.ripples = this.ripples.filter(r => this.t - r.t0 < 2.6);
    const sub = 4, h = dt / sub;
    for (let k = 0; k < sub; k++) this.substep(h);
    for (const b of this.balls) this.classify(b, dt);
    this.stepParticles(dt);
  },
  substep(h) {
    const balls = this.balls;
    for (const b of balls) {
      if (b.held) continue;
      // 重力（接地中は転がり慣性で接線成分を 5/7 に）
      let ax = 0, ay = G;
      if (b.contact && this.t - b.contactT < 0.03) {
        const nx = b.contact.nx, ny = b.contact.ny;
        const tx = -ny, ty = nx;
        const gt = ax * tx + ay * ty, gn = ax * nx + ay * ny;
        ax = nx * gn + tx * gt * (5 / 7); ay = ny * gn + ty * gt * (5 / 7);
      }
      // 浮力
      b.inWater = false;
      if (b.x > D_IN_L && b.x < D_IN_R) {
        const wy = waterY(b.x, this.t);
        const sub = U.clamp((b.y + R - wy) / (2 * R), 0, 1);
        if (sub > 0) {
          b.inWater = true;
          ay -= G * 2.5 * sub;
          const drag = 1 - Math.min(0.5, 3.2 * sub * h);
          b.vx *= drag; b.vy *= drag;
          b.av *= (1 - 2 * h);
          b.wet = 1;
        }
      }
      b.vx += ax * h; b.vy += ay * h;
      b.x += b.vx * h; b.y += b.vy * h;
      b.angPrev = b.ang;
      b.ang += b.av * h;
      this.collideStatic(b, h);
    }
    // ボール同士
    for (let i = 0; i < balls.length; i++) for (let j = i + 1; j < balls.length; j++) {
      const a = balls[i], b = balls[j];
      if (a.tossT > 0 || b.tossT > 0) continue;
      const dx = b.x - a.x, dy = b.y - a.y, d2 = dx * dx + dy * dy;
      if (d2 >= 4 * R * R || d2 < 1e-6) continue;
      const d = Math.sqrt(d2), nx = dx / d, ny = dy / d, pen = 2 * R - d;
      const wa = a.held ? 0 : (b.held ? 1 : 0.5), wb = 1 - wa;
      a.x -= nx * pen * wa; a.y -= ny * pen * wa; b.x += nx * pen * wb; b.y += ny * pen * wb;
      const rv = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
      if (rv < 0) {
        const e = Math.abs(rv) > 80 ? 0.7 : 0.1;
        const j2 = -(1 + e) * rv;
        if (!a.held) { a.vx -= nx * j2 * (b.held ? 1 : 0.5); a.vy -= ny * j2 * (b.held ? 1 : 0.5); }
        if (!b.held) { b.vx += nx * j2 * (a.held ? 1 : 0.5); b.vy += ny * j2 * (a.held ? 1 : 0.5); }
        if (Math.abs(rv) > 120) this.emit('hit', { b: a, s: Math.abs(rv) * 0.6, m: 'concrete', ball: true });
      }
    }
    for (const b of balls) if (b.tossT > 0) { b.tossT -= h; }
  },
  collideStatic(b, h) {
    let hits = 0;
    if (b.tossT > 0 && b.vy < 0) return 0;
    const segs = Plank.segs;
    const test = (s) => {
      const r = s.r || 0;
      const c = U.closest(b.x, b.y, s.ax, s.ay, s.bx, s.by);
      const dx = b.x - c.x, dy = b.y - c.y, d2 = dx * dx + dy * dy, rr = R + r;
      if (d2 >= rr * rr) return;
      const d = Math.sqrt(d2) || 0.0001;
      let nx = dx / d, ny = dy / d;
      if (d < 0.001) { nx = 0; ny = -1; }
      const pen = rr - d;
      b.x += nx * pen; b.y += ny * pen;
      const vn = b.vx * nx + b.vy * ny;
      const tx = -ny, ty = nx;
      let vt = b.vx * tx + b.vy * ty;
      if (vn < 0) {
        // 投げ戻したボールは着地でやわらかく止まる
        if (b.tossing && ny < -0.7) { b.tossing = false; vt *= 0.2; b.vx = tx * vt + nx * vn; b.vy = ty * vt + ny * vn; }
        const imp = -vn;
        let e = 0.62;
        if (s.m === 'grass') e = imp < 350 ? 0.3 : 0.5;
        if (s.m === 'wood') e = 0.58;
        if (s.m === 'concrete') e = 0.35;
        if (imp < 70) e = 0;
        if (b.inWater) e = 0.1;
        // 衝突時の摩擦で接線速度を回転と一致する方向に寄せる
        const roll = b.av * R;
        vt = vt + (roll - vt) * Math.min(0.35, imp / 2500);
        const nvn = imp * e;
        b.vx = tx * vt + nx * nvn; b.vy = ty * vt + ny * nvn;
        if (imp > 90 && this.t - b.lastImpact > 0.06) {
          b.lastImpact = this.t;
          b.squash = Math.min(0.28, imp / 2600); b.sqAng = Math.atan2(ny, nx);
          this.emit('hit', { b, s: imp, m: s.m, x: c.x, y: c.y, nx, ny });
        }
      }
      // 転がり抵抗
      let mu = 40;
      if (s.m === 'grass') mu = 95; else if (s.m === 'wood') mu = 30;
      if (b.x > PILE_L - 160 && b.x < BED_X && s.m === 'grass' && Leaves.carpet > 0) mu += 220 * Leaves.carpet;
      vt = b.vx * tx + b.vy * ty;
      const dv = mu * h;
      const nvt = Math.abs(vt) <= dv ? 0 : vt - Math.sign(vt) * dv;
      const vnn = b.vx * nx + b.vy * ny;
      b.vx = tx * nvt + nx * vnn; b.vy = ty * nvt + ny * vnn;
      b.av = nvt / R;
      b.contact = { nx, ny, m: s.m }; b.contactT = this.t;
      hits++;
    };
    for (const s of STATIC) test(s);
    for (const s of segs) test(s);
    return hits;
  },
  classify(b, dt) {
    const sp = b.speed();
    if (sp < 12 && !b.held) b.rest += dt; else b.rest = 0;
    let w = 'air';
    if (b.inWater) w = 'water';
    else if (b.y < DECK_Y && b.x < DECK_X + 6 && this.t - b.contactT < 0.1) w = 'deck';
    else if (this.t - b.contactT < 0.1) w = b.x > D_LIP_R ? (b.x > PILE_L - 120 ? 'far' : 'mid') : 'near';
    if (w !== b.where) { b.where = w; b.whereT = this.t; }
    if (b.y > 1400 || b.x < -700 || b.x > 2700) { b.x = 200; b.y = 300; b.vx = 0; b.vy = 0; }
    b.squash *= Math.pow(0.0005, dt);
    b.wet = Math.max(0, b.wet - dt * 0.05);
  },
  // ボールをデッキへ投げ戻す（放物線）
  toss(b) {
    // デッキの上の空いている場所をねらう
    let tx = 250, bestD = -1;
    for (const cx of [150, 205, 260, 315]) {
      let m = 1e9;
      for (const o of this.balls) if (o !== b && o.where === 'deck') m = Math.min(m, Math.abs(o.x - cx));
      if (m > bestD) { bestD = m; tx = cx; }
    }
    const ty = DECK_Y - R;
    const dist = Math.hypot(tx - b.x, ty - b.y);
    const T = 0.85 + dist / 2400;
    b.vx = (tx - b.x) / T;
    b.vy = (ty - b.y - 0.5 * G * T * T) / T;
    b.av = -6; b.tossT = T * 0.7; b.rest = 0; b.tossing = true;
    b.y -= 2;
    Snd.whoosh();
    if (b.inWater) { this.splash(b.x, 0.5); }
  },
  push(b) {
    b.vx = Math.max(b.vx + 120, 420); b.av = b.vx / R; b.rest = 0;
    b.squash = 0.12; b.sqAng = Math.PI;
  },
  // ---- 粒子（しぶき・土ぼこり・草） ----
  splash(x, k) {
    const n = 18 + (k * 40 | 0);
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + U.rand(-1.0, 1.0);
      const v = U.rand(150, 520) * (0.5 + k);
      this.particles.push({ kind: 'drop', x: x + U.rand(-20, 20), y: D_WATER - 4, d: U.rand(0.25, 0.75),
        vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: U.rand(0.6, 1.2), age: 0, r: U.rand(2, 5) });
    }
    this.ripples.push({ x, t0: this.t, a: 3 + 6 * k });
    this.ripples.push({ x, t0: this.t + 0.25, a: 2 + 3 * k });
  },
  dust(x, y, n, col) {
    for (let i = 0; i < n; i++) {
      this.particles.push({ kind: 'dust', x: x + U.rand(-30, 30), y: y - U.rand(0, 6), d: U.rand(0.2, 0.8),
        vx: U.rand(-60, 60), vy: U.rand(-70, -10), life: U.rand(0.6, 1.3), age: 0, r: U.rand(5, 12), col });
    }
  },
  grassBits(x, y, n) {
    for (let i = 0; i < n; i++) {
      this.particles.push({ kind: 'grass', x: x + U.rand(-14, 14), y, d: U.rand(0.3, 0.7),
        vx: U.rand(-90, 90), vy: U.rand(-260, -80), life: U.rand(0.5, 0.9), age: 0, r: U.rand(3, 6), rot: U.rand(0, 6) });
    }
  },
  stepParticles(dt) {
    for (const p of this.particles) {
      p.age += dt;
      if (p.kind === 'drop') {
        p.vy += G * 0.8 * dt; p.x += p.vx * dt; p.y += p.vy * dt;
        if (p.y > D_WATER && p.vy > 0 && p.x > D_IN_L && p.x < D_IN_R) p.age = p.life;
        if (p.y > GY && p.vy > 0 && (p.x < D_IN_L || p.x > D_IN_R)) p.age = p.life;
      } else if (p.kind === 'dust') {
        p.vx *= (1 - 2 * dt); p.vy *= (1 - 2 * dt); p.x += p.vx * dt; p.y += p.vy * dt; p.r += dt * 14;
      } else if (p.kind === 'grass') {
        p.vy += G * 0.5 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += dt * 8;
      }
    }
    this.particles = this.particles.filter(p => p.age < p.life);
  },
};
