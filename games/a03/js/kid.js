'use strict';
// ---- 友だち（ロジック） ----
const SAND = [196, 170, 122];
const PIV = { legL: [-17, -165], legR: [17, -165], armL: [-46, -283], armR: [46, -283], body: [0, 0], head: [0, -300] };
const KID_LOOKS = [
  { skin: [248, 214, 188], hair: [62, 38, 26], style: 'twin', shirt: [240, 112, 124], pattern: null, bottom: 'shorts', pants: [74, 112, 166], tie: [255, 204, 52] },
  { skin: [236, 196, 160], hair: [30, 25, 24], style: 'short', shirt: [246, 246, 244], pattern: 'stripe', stripe: [50, 94, 184], bottom: 'shorts', pants: [190, 162, 116] },
  { skin: [246, 208, 178], hair: [86, 54, 32], style: 'bob', shirt: [250, 204, 70], pattern: 'dots', dot: [255, 255, 255], bottom: 'skirt', pants: [250, 204, 70], tie: [232, 82, 96] },
  { skin: [226, 182, 146], hair: [44, 31, 24], style: 'spiky', shirt: [82, 168, 108], pattern: null, bottom: 'shorts', pants: [52, 64, 98] },
];

class Kid {
  static get CLEAN_AT() { return 0.34; }
  constructor(id) {
    this.id = id; this.L = KID_LOOKS[id];
    this.state = 'play'; this.st = 0; this.delay = 0;
    this.x = 0; this.y = 0; this.S = 1;
    this.spotX = 800; this.spotY = 880; this.homeX = 400; this.homeY = 570;
    this.grime = 1; this.wet = 0; this.shine = 0; this.giggle = 0; this.happy = 0.3;
    this.jump = 0; this.jv = 0; this.armsUp = 0; this.wave = 0;
    this.walkPh = 0; this.walking = 0; this.back = false; this.sink = 70;
    this.blink = 0; this.nextBlink = U.rand(1, 4); this.breath = Math.random() * 6;
    this.lookX = 0; this.lookY = 0; this.tilt = 0; this.nextJump = U.rand(3, 6);
    this.rinse = false; this.rinseT = 0; this.lastStepPh = 0;
    this.measureT = 0; this.regrowT = 0;
    this.dirt = new Dirt(this);
    const r = U.mulberry32(40 + id);
    this.beads = [];
    for (const part of ['legL', 'legR', 'armL', 'armR']) {
      const leg = part.startsWith('leg');
      for (let i = 0; i < (leg ? 7 : 4); i++) {
        this.beads.push({ part, x: (r() - 0.5) * (leg ? 16 : 11), y: leg ? 10 + r() * 135 : 14 + r() * 80, s: 1.4 + r() * 1.6 });
      }
    }
  }

  remaining() { return this.dirt.frac; }

  get drawY() { return this.y - this.jump + this.sink * this.S; }
  local(wx, wy) { return [(wx - this.x) / this.S, (wy - this.drawY) / this.S]; }
  toWorld(lx, ly) { return [this.x + lx * this.S, this.drawY + ly * this.S]; }

  contains(lx, ly, m) {
    const hx = lx / (50 + m), hy = (ly + 342) / (52 + m);
    if (hx * hx + hy * hy <= 1) return true;
    if (Math.abs(lx) <= 52 + m && ly >= -298 && ly <= -140) return true;
    if (Math.abs(lx) <= 40 + m && ly >= -170 && ly <= 4 + m * 0.3) return true;
    if (Math.abs(lx) <= 74 + m && ly >= -292 && ly <= -160) return true;
    return false;
  }

  setState(s, delay = 0) {
    this.state = s; this.st = 0; this.delay = delay;
    if (s === 'arrive') { this.dirt.reset(); this.dirt.measure(); this.dirt.frac = 1; }
  }

  // 水が当たった
  wash(lx, ly, power) {
    const before = this.giggle;
    this.giggle = Math.min(1, this.giggle + 0.08);
    this.wet = Math.min(1, this.wet + 0.03);
    if (before < 0.3 && this.giggle >= 0.3) SFX.pop();
    if (this.state === 'dirty' || this.state === 'arrive') {
      const res = this.dirt.wash(lx, ly, power);
      if (res.amt > 0.1 && Math.random() < 0.35 + res.amt * 0.6) W.spawnGrain(this, lx, ly, 12);
    } else if (this.state === 'clean') {
      if (Math.random() < 0.12) W.spark(this, lx, ly);
    }
  }

  becomeClean() {
    this.state = 'clean'; this.st = 0;
    this.rinse = true; this.rinseT = 0;
    this.jv = 560; this.armsUp = 1; this.happy = 1;
    W.sparkleBurst(this, 44);
    SFX.sparkle(true);
    let n = 0;
    for (const o of G.kids) {
      if (o !== this && o.state === 'clean') {
        W.sparkleBurst(o, 16); o.jv = Math.max(o.jv, 380); o.armsUp = 0.8; n++;
      }
    }
    Game.onKidClean(this, n);
  }

  walkTo(tx, ty, dt) {
    const dx = tx - this.x, dy = ty - this.y, d = Math.hypot(dx, dy);
    const sp = 240 * this.S;
    if (d <= sp * dt) { this.x = tx; this.y = ty; return true; }
    this.x += dx / d * sp * dt; this.y += dy / d * sp * dt;
    this.walking = U.approach(this.walking, 1, 10, dt);
    this.walkPh += dt * 9.5;
    if (Math.floor(this.walkPh / Math.PI) !== Math.floor(this.lastStepPh / Math.PI)) SFX.step();
    this.lastStepPh = this.walkPh;
    return false;
  }

  update(dt) {
    this.st += dt;
    this.nextBlink -= dt;
    if (this.nextBlink <= 0) { this.blink = 1; this.nextBlink = U.rand(2, 5.5); }
    this.blink = Math.max(0, this.blink - dt * 7);
    this.breath += dt * 2.1;
    this.giggle = Math.max(0, this.giggle - dt * 1.1);
    this.wet = Math.max(0, this.wet - dt * 0.035);
    this.armsUp = Math.max(0, this.armsUp - dt * 0.55);
    this.wave = Math.max(0, this.wave - dt);
    if (this.jv !== 0 || this.jump > 0) {
      this.jv -= 1900 * dt; this.jump += this.jv * dt;
      if (this.jump <= 0) { this.jump = 0; this.jv = 0; }
    }
    if (this.rinse) {
      this.rinseT += dt;
      this.dirt.rinseStep(dt);
      if (Math.random() < dt * 40) {
        const lx = U.rand(-40, 40), ly = U.rand(-230, -10);
        if (this.contains(lx, ly, 0)) W.spawnGrain(this, lx, ly, 10);
      }
      if (this.rinseT > 0.9) { this.dirt.clear(); this.rinse = false; }
    }
    if (this.state === 'dirty' || this.state === 'arrive') {
      this.measureT -= dt;
      if (this.measureT <= 0) {
        this.measureT = 0.15;
        this.dirt.frac = this.dirt.measure() / this.dirt.sum0;
        if (this.state === 'dirty' && this.dirt.frac < Kid.CLEAN_AT) this.becomeClean();
      }
    }
    let moving = false;
    switch (this.state) {
      case 'play': {
        this.sink = U.approach(this.sink, 70, 5, dt);
        this.happy = U.approach(this.happy, 0.45, 1, dt);
        this.shine = Math.max(0, this.shine - dt * 0.12);
        this.regrowT -= dt;
        if (this.regrowT <= 0) { this.regrowT = 0.4; this.dirt.regrow(0.2); this.dirt.frac = Math.min(1, this.dirt.frac + 0.12); }
        if (Math.random() < dt * 1.4) W.sandPuff(this);
        break;
      }
      case 'arrive': {
        this.sink = U.approach(this.sink, 0, 7, dt);
        if (this.sink < 6) moving = !this.walkTo(this.spotX, this.spotY, dt);
        else moving = true;
        if (!moving && this.sink < 6) { this.state = 'dirty'; this.st = 0; this.wave = 1.8; }
        this.happy = U.approach(this.happy, 0.35, 2, dt);
        break;
      }
      case 'dirty': {
        this.happy = U.approach(this.happy, 0.25, 2, dt);
        break;
      }
      case 'clean': {
        this.happy = U.approach(this.happy, 1, 2, dt);
        this.shine = Math.min(1, this.shine + dt * 0.8);
        this.nextJump -= dt;
        if (this.nextJump <= 0 && this.jump === 0) { this.jv = 330; this.armsUp = Math.max(this.armsUp, 0.55); this.nextJump = U.rand(4, 8); }
        break;
      }
      case 'leave': {
        if (this.delay > 0) { this.delay -= dt; break; }
        this.back = true;
        moving = !this.walkTo(this.homeX, this.homeY, dt);
        if (!moving) { this.back = false; this.setState('play'); }
        break;
      }
    }
    if (!moving) { this.walking = U.approach(this.walking, 0, 8, dt); }
    this.S = G.depthScale(this.y);
    this.grime = U.approach(this.grime, Math.min(1, this.remaining() * 1.15), 3, dt);

    // 視線：水の先かシャワーを見る。虹のときは空を見上げる
    let lx = 0, ly = 0.2;
    if (W.sh.flow > 0.3) {
      const [tx, ty] = [W.sh.tx, W.sh.ty];
      const [hx, hy] = this.toWorld(0, -340);
      lx = U.clamp((tx - hx) / 300, -1, 1); ly = U.clamp((ty - hy) / 300, -1, 1);
    } else {
      const [hx] = this.toWorld(0, -340);
      lx = U.clamp((W.sh.hx - hx) / 600, -1, 1) * 0.6; ly = 0.5;
    }
    if (this.state === 'play') { lx = 0; ly = 1; }
    if (this.state === 'dirty' && Math.sin(G.t * 0.5 + this.id * 3) > 0.85) { lx = -0.6; ly = 1; } // 手の砂を見る
    ly = U.lerp(ly, -1, G.lookUp);
    this.lookX = U.approach(this.lookX, lx, 6, dt);
    this.lookY = U.approach(this.lookY, ly, 6, dt);
    this.tilt = U.approach(this.tilt, this.lookX * 0.06 + (this.giggle > 0.4 ? Math.sin(G.t * 9) * 0.05 : 0), 5, dt);
  }
}
