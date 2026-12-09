'use strict';
// ---- 表情 ----
// eyes: open / happy / wink / wide / sleepy / closed / down
// mouth: small / smile / grin / giggle / laugh / o / yawn
// hands: rest / cheeks / mouth / clap / wave / hair / chin
const EXPR = {
  sleepy:  { eyes: 'sleepy', mouth: 'small',  brows: 'soft', blush: 0.12, tilt: 0.05, hands: 'rest' },
  yawn:    { eyes: 'closed', mouth: 'yawn',   brows: 'soft', blush: 0.12, tilt: -0.06, hands: 'mouth' },
  wow:     { eyes: 'wide',   mouth: 'o',      brows: 'up',   blush: 0.55, tilt: 0,    hands: 'cheeks' },
  hope:    { eyes: 'open',   mouth: 'smile',  brows: 'up',   blush: 0.35, tilt: 0.1,  hands: 'rest' },
  smile:   { eyes: 'open',   mouth: 'smile',  brows: 'normal', blush: 0.45, tilt: 0.06, hands: 'hair' },
  grin:    { eyes: 'happy',  mouth: 'grin',   brows: 'normal', blush: 0.6, tilt: -0.05, hands: 'rest' },
  giggle:  { eyes: 'happy',  mouth: 'giggle', brows: 'up',   blush: 0.75, tilt: 0.09, hands: 'mouth', shake: 1 },
  wink:    { eyes: 'wink',   mouth: 'grin',   brows: 'normal', blush: 0.55, tilt: 0.13, hands: 'wave' },
  proud:   { eyes: 'happy',  mouth: 'smile',  brows: 'up',   blush: 0.4, tilt: -0.1,  hands: 'hair', chin: 1 },
  shy:     { eyes: 'down',   mouth: 'small',  brows: 'soft', blush: 1.0, tilt: 0.16,  hands: 'chin' },
  laugh:   { eyes: 'happy',  mouth: 'laugh',  brows: 'up',   blush: 0.7, tilt: 0,     hands: 'clap', bob: 1 },
  match:   { eyes: 'happy',  mouth: 'grin',   brows: 'up',   blush: 0.85, tilt: 0.16, hands: 'wave', lean: 1 },
  nope:    { eyes: 'happy',  mouth: 'smile',  brows: 'up',   blush: 0.5, tilt: 0,     hands: 'rest', shake: 2 },
};
const NONMATCH = ['smile', 'grin', 'giggle', 'wink', 'proud', 'shy', 'laugh'];
// 自分の髪飾り a と相手の髪飾り b の組み合わせで表情が決まる（a を固定すると b ごとに全部ちがう）
function comboExpr(a, b) { return NONMATCH[(a * 3 + (b < 0 ? 6 : b) * 5 + 1) % 7]; }

// ---- 髪の房の物理（Verlet + 形状復元ばね） ----
class Chain {
  constructor(local, w0, w1, kind) { this.local = local; this.w0 = w0; this.w1 = w1; this.kind = kind; this.p = null; }
  reset(rest) { this.p = rest.map(q => ({ x: q.x, y: q.y, px: q.x, py: q.y })); }
  step(rest, k, wind, grav) {
    const p = this.p;
    if (!p) { this.reset(rest); return; }
    p[0].x = p[0].px = rest[0].x; p[0].y = p[0].py = rest[0].y;
    for (let i = 1; i < p.length; i++) {
      const q = p[i], r = rest[i];
      const vx = (q.x - q.px) * 0.93, vy = (q.y - q.py) * 0.93;
      q.px = q.x; q.py = q.y;
      const f = i / (p.length - 1);
      q.x += vx + (r.x - q.x) * k + wind * f;
      q.y += vy + (r.y - q.y) * k + grav;
    }
    for (let it = 0; it < 2; it++) {
      for (let i = 1; i < p.length; i++) {
        const a = p[i - 1], b = p[i];
        const L = Math.hypot(rest[i].x - rest[i - 1].x, rest[i].y - rest[i - 1].y);
        const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1;
        b.x = a.x + dx / d * L; b.y = a.y + dy / d * L;
      }
    }
  }
  kick(vx, vy) {
    if (!this.p) return;
    const n = this.p.length;
    for (let i = 1; i < n; i++) { const f = i / (n - 1); this.p[i].px -= vx * f; this.p[i].py -= vy * f; }
  }
}

// 房の静止形（頭ローカル座標）。m は外側の向き（左の子 -1 / 右の子 +1）
function tailDefs(style, m) {
  const M = pts => pts.map(([x, y]) => [x * m, y]);
  switch (style) {
    case 'pony': return [new Chain(M([[50, -92], [92, -106], [134, -90], [158, -52], [166, -6], [162, 42], [152, 90], [138, 132]]), 48, 14, 'pony')];
    case 'twin': return [-1, 1].map(s => new Chain(
      [[-84, -32], [-108, -16], [-122, 18], [-128, 60], [-128, 102], [-122, 144], [-112, 182]].map(([x, y]) => [x * -s, y]), 42, 12, 'twin'));
    case 'braid': return [new Chain(M([[70, 30], [80, 68], [86, 106], [88, 144], [86, 182], [80, 218]]), 34, 20, 'braid')];
    default: return [];
  }
}

class Girl {
  constructor(o) {
    Object.assign(this, o); // side, x, y, hair, skin, cloth, eyeC
    this.m = this.side;
    this.style = 'messy'; this.item = -1;
    this.hx = this.x; this.hy = this.y; this.rot = 0; this.sc = 1;
    this.bo = 0; this.bv = 0;
    this.expr = 'sleepy'; this.next = null; this.nextAt = 0;
    this.blinkT = rand(1, 3); this.blinkP = -1; this.blinkV = 0;
    this.lookX = 0; this.lookY = 0; this.lookAt = null; this.wander = { x: 0, y: 0, t: 0 };
    this.lean = 0; this.blush = 0.12; this.tilt = 0;
    this.puff = 0; this.T = rand(0, 20); this.breath = 0;
    this.chains = [];
    this.hands = [{ x: this.x - 62, y: 806 }, { x: this.x + 62, y: 806 }];
    this.reach = null; this.reachHand = 0;
    this.yawnT = rand(5, 9); this.yawnV = 0;
    this.sy = this.y + 126;
  }
  toW(lx, ly) {
    const c = Math.cos(this.rot), s = Math.sin(this.rot), k = this.sc;
    return { x: this.hx + (lx * c - ly * s) * k, y: this.hy + (lx * s + ly * c) * k };
  }
  setStyle(style) {
    this.style = style;
    this.chains = tailDefs(style, this.m);
    this.chains.forEach(c => c.reset(c.local.map(([x, y]) => this.toW(x, y))));
    this.puff = 1;
    this.bv -= 260;
  }
  setExpr(name, thenName, hold) {
    this.expr = name;
    this.next = thenName || null;
    this.nextAt = (window.NOW || 0) + (hold || 0.9);
  }
  kickHair(vx, vy) { this.chains.forEach(c => c.kick(vx, vy)); this.bv -= 120; }
  shoulders() { return [{ x: this.x - 108, y: this.sy + 34 }, { x: this.x + 108, y: this.sy + 34 }]; }

  update(dt, now, wind) {
    this.T += dt;
    const T = this.T;
    if (this.next && now >= this.nextAt) { this.expr = this.next; this.next = null; }
    const E = EXPR[this.expr];
    const k1 = 1 - Math.exp(-dt * 3), k2 = 1 - Math.exp(-dt * 5);
    this.bv += (-this.bo * 170 - this.bv * 9) * dt; this.bo += this.bv * dt;
    this.lean = lerp(this.lean, E.lean || 0, k1);
    this.blush = lerp(this.blush, E.blush, 1 - Math.exp(-dt * 2));
    this.tilt = lerp(this.tilt, E.tilt || 0, k2);
    this.breath = Math.sin(T * 1.5);
    let ox = Math.sin(T * 0.45) * 4 + this.lean * (-this.side) * 30;
    let oy = this.breath * 2.2 + this.bo;
    let rot = Math.sin(T * 0.37) * 0.025 + this.tilt * (-this.side);
    if (E.shake === 1) { rot += Math.sin(T * 13) * 0.03; oy -= Math.abs(Math.sin(T * 6.5)) * 3; }
    if (E.shake === 2) { rot += Math.sin(T * 11) * 0.07; }
    if (E.bob) oy -= Math.abs(Math.sin(T * 6)) * 7;
    if (E.chin) oy -= 4;
    if (this.expr === 'sleepy') { rot += Math.sin(T * 0.7) * 0.05; oy += Math.max(0, Math.sin(T * 0.5)) * 5; }
    this.hx = this.x + ox; this.hy = this.y + oy; this.rot = rot;
    this.sy = this.y + 126 + this.breath * 1.6;
    this.puff = Math.max(0, this.puff - dt * 1.8);
    this.sc = 1 + Math.sin(this.puff * Math.PI) * 0.05;

    // まばたき
    this.blinkT -= dt;
    if (this.blinkT <= 0 && this.blinkP < 0) { this.blinkP = 0; }
    if (this.blinkP >= 0) {
      this.blinkP += dt / 0.17;
      this.blinkV = Math.sin(Math.min(1, this.blinkP) * Math.PI);
      if (this.blinkP >= 1) { this.blinkP = -1; this.blinkV = 0; this.blinkT = rand(2, 5.5); if (Math.random() < 0.2) this.blinkT = 0.25; }
    }
    // ねむいときのあくび
    if (this.expr === 'sleepy' || this.expr === 'yawn') {
      this.yawnT -= dt;
      if (this.yawnT <= 0 && this.expr === 'sleepy') { this.setExpr('yawn', 'sleepy', 1.8); this.yawnT = rand(7, 11); }
    }
    this.yawnV = lerp(this.yawnV, this.expr === 'yawn' ? 1 : 0, k2);

    // 視線
    let tx = 0, ty = 0;
    this.wander.t -= dt;
    if (this.wander.t <= 0) { this.wander = { x: rand(-0.25, 0.25), y: rand(-0.2, 0.15), t: rand(1.5, 4) }; }
    if (this.lookAt) {
      tx = clamp((this.lookAt.x - this.hx) / 240, -1, 1);
      ty = clamp((this.lookAt.y - this.hy) / 240, -1, 1);
    } else { tx = this.wander.x; ty = this.wander.y; }
    if (E.eyes === 'down') { tx = -this.side * 0.6; ty = 0.9; }
    this.lookX = lerp(this.lookX, tx, 1 - Math.exp(-dt * 9));
    this.lookY = lerp(this.lookY, ty, 1 - Math.exp(-dt * 9));

    // 髪の房
    let acc = dt;
    while (acc > 0) {
      const h = Math.min(acc, 1 / 60); acc -= h;
      const s = h * 60;
      for (const c of this.chains) {
        const rest = c.local.map(([x, y]) => this.toW(x, y));
        c.step(rest, 0.07 * s, wind * s, 0.35 * s);
      }
    }

    // 手
    const targets = this.handTargets(T, E);
    if (this.reach) targets[this.reachHand] = this.reach;
    for (let i = 0; i < 2; i++) {
      const kk = 1 - Math.exp(-dt * (this.reach && i === this.reachHand ? 14 : 7));
      this.hands[i].x = lerp(this.hands[i].x, targets[i].x, kk);
      this.hands[i].y = lerp(this.hands[i].y, targets[i].y, kk);
    }
  }

  handTargets(T, E) {
    const x = this.x;
    let t = [{ x: x - 62 + Math.sin(T * 0.8) * 3, y: 806 }, { x: x + 62 + Math.sin(T * 0.9 + 1) * 3, y: 806 }];
    const inner = this.side < 0 ? 1 : 0, outer = 1 - inner;
    switch (E.hands) {
      case 'cheeks': t[0] = this.toW(-80, 48); t[1] = this.toW(80, 48); break;
      case 'mouth': t[inner] = this.toW(-this.side * 14, 74); break;
      case 'clap': { const k = Math.abs(Math.sin(T * 7)); t[0] = { x: x - 16 - k * 30, y: 690 }; t[1] = { x: x + 16 + k * 30, y: 690 }; break; }
      case 'wave': t[inner] = { x: x - this.side * 150 + Math.sin(T * 9) * 16, y: 520 + Math.cos(T * 9) * 6 }; break;
      case 'hair': t[outer] = this.toW(this.m * 96, -14); break;
      case 'chin': t[0] = this.toW(-18, 104); t[1] = this.toW(18, 104); break;
    }
    return t;
  }
}
