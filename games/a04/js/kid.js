'use strict';
// こども（服・顔・泥の層）
// ローカル座標：足元の中心が (0,0)、上がマイナス。身長およそ 385。
const KID_W = 300, KID_H = 440, KID_OX = 150, KID_OY = 420;
const MINI = 0.5; // 泥の量をはかる小さいキャンバスの倍率

const Mud = (() => {
  let tex = null;
  function texture() {
    if (tex) return tex;
    const c = U.makeCanvas(128, 128);
    const x = c.getContext('2d');
    x.fillStyle = '#6a4526'; x.fillRect(0, 0, 128, 128);
    const cols = ['#5a3a1e', '#7b5433', '#4a2f18', '#8a6440', '#634023', '#3e2612'];
    // 大きなむら
    for (let i = 0; i < 40; i++) {
      const px = Math.random() * 128, py = Math.random() * 128, r = 8 + Math.random() * 18;
      const g = x.createRadialGradient(px, py, 0, px, py, r);
      const c0 = i % 2 ? 'rgba(130,95,60,0.35)' : 'rgba(50,30,14,0.3)';
      g.addColorStop(0, c0); g.addColorStop(1, 'rgba(0,0,0,0)');
      x.fillStyle = g;
      for (const [ox, oy] of [[0, 0], [128, 0], [-128, 0], [0, 128], [0, -128]]) { x.beginPath(); x.arc(px + ox, py + oy, r, 0, U.TAU); x.fill(); }
    }
    for (let i = 0; i < 1000; i++) {
      x.fillStyle = cols[i % cols.length];
      x.globalAlpha = 0.15 + Math.random() * 0.3;
      const px = Math.random() * 128, py = Math.random() * 128, r = 0.4 + Math.random() * 2.4;
      x.beginPath(); x.arc(px, py, r, 0, U.TAU); x.fill();
      // 端をまたいでもつながるように
      if (px < 4 || px > 124 || py < 4 || py > 124) {
        x.beginPath(); x.arc((px + 64) % 128, (py + 64) % 128, r, 0, U.TAU); x.fill();
      }
    }
    x.globalAlpha = 1;
    tex = c;
    return tex;
  }
  return { texture };
})();

class Kid {
  constructor(cfg, idx) {
    this.cfg = cfg; this.idx = idx;
    this.x = 0; this.y = 0; this.s = 1; this.dpr = 1;
    this.t = Math.random() * 10; this.ph = Math.random() * U.TAU;
    this.state = 'clean';
    this.jumpY = 0; this.squash = 1; this.lean = 0;
    this.blinkT = U.rand(1, 4); this.blink = 0;
    this.react = 0; this.reactKind = 0;
    this.cheer = 0; this.cheerTarget = 0;
    this.hops = []; this.jumpPlan = null;
    this.mouthOpen = 0; this.squint = 0;
    this.lookT = 0; this.look = 0; this.lookTarget = 0;
    this.cov = 0; this.cov0 = 1; this.progress = 1;
    this.dirty = false; this.measureT = 0;
    this.mudQueue = []; this.fadeMud = 0;
    this.muddyPts = [];
    this.wet = 0; this.sparkleT = 0; this.happyT = 0;
    this.mini = U.makeCanvas(KID_W * MINI, KID_H * MINI);
    this.mini.getContext('2d', { willReadFrequently: true });
    this.cvs = null; this.mud = null; this.mask = null; this.maskCount = 1;
    this.buildMask();
  }

  setScale(s, dpr) {
    const old = this.mud;
    this.s = s; this.dpr = dpr;
    const k = s * dpr;
    this.cvs = U.makeCanvas(KID_W * k, KID_H * k);
    this.mud = U.makeCanvas(KID_W * k, KID_H * k);
    if (old) this.mud.getContext('2d').drawImage(old, 0, 0, this.mud.width, this.mud.height);
  }

  // 体の形（あたり判定と泥の量の計算用）
  buildMask() {
    const c = U.makeCanvas(KID_W * MINI, KID_H * MINI);
    const x = c.getContext('2d');
    x.setTransform(MINI, 0, 0, MINI, KID_OX * MINI, KID_OY * MINI);
    this.drawBody(x, this.restPose());
    const d = x.getImageData(0, 0, c.width, c.height).data;
    this.mask = new Uint8Array(c.width * c.height);
    let n = 0;
    for (let i = 0; i < this.mask.length; i++) if (d[i * 4 + 3] > 128) { this.mask[i] = 1; n++; }
    this.maskCount = n;
  }

  restPose() { return { br: 0, armL: 0.12, armR: 0.12, tilt: 0, squint: 0, mouth: 0, blink: 0, hairSwing: 0 }; }

  onBody(lx, ly) {
    const mx = Math.round((lx + KID_OX) * MINI), my = Math.round((ly + KID_OY) * MINI);
    const w = this.mini.width, h = this.mini.height;
    if (mx < 0 || my < 0 || mx >= w || my >= h) return false;
    return this.mask[my * w + mx] === 1;
  }

  // 画面座標 → ローカル座標
  toLocal(sx, sy) {
    const dx = sx - this.x, dy = sy - (this.y + this.jumpY);
    const c = Math.cos(-this.lean), s = Math.sin(-this.lean);
    return [(dx * c - dy * s) / this.s, (dx * s + dy * c) / this.s / this.squash];
  }
  toScreen(lx, ly) {
    const X = lx * this.s, Y = ly * this.s * this.squash;
    const c = Math.cos(this.lean), s = Math.sin(this.lean);
    return [this.x + X * c - Y * s, this.y + this.jumpY + X * s + Y * c];
  }

  // 近くをタップしたら体の上の点に吸いよせる（正確さはいらない）
  aim(sx, sy) {
    let [lx, ly] = this.toLocal(sx, sy);
    if (lx < -110 || lx > 110 || ly < -430 || ly > 30) return null;
    for (let i = 0; i < 24; i++) {
      if (this.onBody(lx, ly)) return [lx, ly];
      lx *= 0.85;
      ly = U.lerp(ly, -200, 0.12);
    }
    return [0, -220];
  }

  // ---------- 泥の操作 ----------
  mudDo(fn) {
    const k = this.s * this.dpr;
    const a = this.mud.getContext('2d');
    a.setTransform(k, 0, 0, k, KID_OX * k, KID_OY * k);
    fn(a, false);
    a.setTransform(1, 0, 0, 1, 0, 0);
    a.globalCompositeOperation = 'source-over'; a.globalAlpha = 1;
    const b = this.mini.getContext('2d');
    b.setTransform(MINI, 0, 0, MINI, KID_OX * MINI, KID_OY * MINI);
    fn(b, true);
    b.setTransform(1, 0, 0, 1, 0, 0);
    b.globalCompositeOperation = 'source-over'; b.globalAlpha = 1;
    this.dirty = true;
  }

  // 水たまりにジャンプ → 泥だらけ（下から順番に付く）
  planMud(seed) {
    const rnd = U.seeded(seed);
    const ops = [];
    const big = [[0, -30, 70], [-22, -100, 50], [22, -105, 50], [0, -165, 60], [-30, -60, 40], [30, -60, 40]];
    for (const [x, y, r] of big) ops.push({ k: 'blob', x: x + (rnd() - 0.5) * 10, y, r, sd: rnd() * 1e9 });
    let faceDots = 0;
    for (let i = 0; i < 46; i++) {
      const u = Math.pow(rnd(), 1.9);
      const y = -10 - u * 375;
      const x = (rnd() * 2 - 1) * (y < -290 ? 60 : 75);
      // 顔は汚さない（ほっぺやおでこに小さなはねだけ）
      const r = U.lerp(40, 15, u) * (0.7 + rnd() * 0.5);
      if (Math.abs(x) < 46 + r * 0.5 && y < -290 + r * 0.6 && y > -372 - r * 0.6) continue;
      ops.push({ k: 'blob', x, y, r, sd: rnd() * 1e9 });
    }
    for (let i = 0; i < 150; i++) {
      const y = -5 - rnd() * 385, x = (rnd() * 2 - 1) * 80;
      const face = Math.abs(x) < 46 && y < -292 && y > -372;
      if (face && (faceDots > 6 || (Math.abs(x) < 26 && y > -345 && y < -300))) continue;
      if (face) faceDots++;
      ops.push({ k: 'dot', x, y, r: face ? 1.5 + rnd() * 2.5 : 1.5 + rnd() * 5, sd: rnd() * 1e9 });
    }
    for (let i = 0; i < 26; i++) {
      const y = -60 - Math.pow(rnd(), 1.3) * 250, x = (rnd() * 2 - 1) * 60;
      ops.push({ k: 'drip', x, y, len: 15 + rnd() * 45, w: 3 + rnd() * 5, sd: rnd() * 1e9 });
    }
    for (let i = 0; i < 50; i++) {
      const y = -5 - rnd() * 380, x = (rnd() * 2 - 1) * 70;
      ops.push({ k: 'gloss', x, y, r: 2 + rnd() * 5, sd: rnd() * 1e9 });
    }
    ops.sort((a, b) => b.y - a.y);
    this.mudQueue = ops;
    this.mudQueueRate = ops.length / 0.4;
  }

  runMudOps(n) {
    if (!this.mudQueue.length) return;
    const ops = this.mudQueue.splice(0, Math.max(1, n | 0));
    const tex = Mud.texture();
    this.mudDo((c, mini) => {
      const pat = c.createPattern(tex, 'repeat');
      for (const o of ops) {
        const rnd = U.seeded(o.sd | 0);
        if (o.k === 'blob') {
          c.globalCompositeOperation = 'source-over';
          // うすい泥のふち → こい泥
          c.globalAlpha = 0.45;
          c.fillStyle = pat;
          U.blobPath(c, o.x, o.y + 1, o.r * 1.18, 12, 0.3, rnd);
          c.fill();
          c.globalAlpha = 1;
          const r2 = U.seeded(o.sd | 0);
          U.blobPath(c, o.x, o.y, o.r, 10, 0.32, r2);
          c.fill();
          c.globalAlpha = 1;
        } else if (o.k === 'dot') {
          c.globalCompositeOperation = 'source-over';
          c.fillStyle = pat;
          c.beginPath(); c.ellipse(o.x, o.y, o.r, o.r * (0.7 + rnd() * 0.5), rnd() * 3, 0, U.TAU); c.fill();
        } else if (o.k === 'drip') {
          c.globalCompositeOperation = 'source-over';
          c.strokeStyle = pat; c.lineCap = 'round'; c.lineWidth = o.w;
          c.beginPath(); c.moveTo(o.x, o.y); c.quadraticCurveTo(o.x + (rnd() - 0.5) * 4, o.y + o.len * 0.5, o.x + (rnd() - 0.5) * 3, o.y + o.len); c.stroke();
          c.fillStyle = pat;
          c.beginPath(); c.arc(o.x, o.y + o.len, o.w * 0.75, 0, U.TAU); c.fill();
        } else if (o.k === 'gloss' && !mini) {
          // ぬれた泥のつや
          c.globalCompositeOperation = 'source-atop';
          c.fillStyle = 'rgba(255,240,220,0.28)';
          c.beginPath(); c.ellipse(o.x, o.y, o.r, o.r * 0.45, -0.6 + rnd() * 0.4, 0, U.TAU); c.fill();
          c.fillStyle = 'rgba(40,24,10,0.25)';
          c.beginPath(); c.ellipse(o.x + o.r * 0.4, o.y + o.r * 0.5, o.r * 0.9, o.r * 0.35, -0.6, 0, U.TAU); c.fill();
        }
      }
    });
  }

  // やわらかく洗い流す（ホース）
  wash(lx, ly, r, a) {
    this.mudDo((c) => {
      c.globalCompositeOperation = 'destination-out';
      const g = c.createRadialGradient(lx, ly, 0, lx, ly, r);
      g.addColorStop(0, `rgba(0,0,0,${a})`);
      g.addColorStop(0.6, `rgba(0,0,0,${a * 0.6})`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = g;
      c.beginPath(); c.arc(lx, ly, r, 0, U.TAU); c.fill();
    });
  }
  // 泥が下へ流れる筋
  streak(lx, ly, len, w, a) {
    const sd = Math.random() * 1e9;
    this.mudDo((c) => {
      const rnd = U.seeded(sd);
      c.globalCompositeOperation = 'destination-out';
      c.strokeStyle = `rgba(0,0,0,${a})`; c.lineCap = 'round'; c.lineWidth = w;
      c.beginPath(); c.moveTo(lx, ly);
      c.bezierCurveTo(lx + (rnd() - 0.5) * 8, ly + len * 0.3, lx + (rnd() - 0.5) * 10, ly + len * 0.7, lx + (rnd() - 0.5) * 6, ly + len);
      c.stroke();
    });
  }
  // 風船がバシャッ：大きくはがれ落ちる
  burst(lx, ly, r) {
    const sd = Math.random() * 1e9;
    this.mudDo((c) => {
      c.globalCompositeOperation = 'destination-out';
      let rnd = U.seeded(sd);
      c.fillStyle = 'rgba(0,0,0,0.55)';
      U.blobPath(c, lx, ly, r * 1.3, 13, 0.3, rnd); c.fill();
      rnd = U.seeded(sd + 1);
      c.fillStyle = 'rgba(0,0,0,1)';
      U.blobPath(c, lx, ly, r, 11, 0.35, rnd); c.fill();
      // 飛び散ったあと
      for (let i = 0; i < 8; i++) {
        const a = rnd() * U.TAU, d = r * (0.9 + rnd() * 0.5);
        c.beginPath(); c.arc(lx + Math.cos(a) * d, ly + Math.sin(a) * d, r * (0.12 + rnd() * 0.15), 0, U.TAU); c.fill();
      }
      // 下へ流れる
      for (let i = 0; i < 4; i++) {
        const x0 = lx + (rnd() - 0.5) * r * 1.2;
        c.strokeStyle = 'rgba(0,0,0,0.7)'; c.lineWidth = 6 + rnd() * 8; c.lineCap = 'round';
        c.beginPath(); c.moveTo(x0, ly); c.lineTo(x0 + (rnd() - 0.5) * 6, ly + r * (1 + rnd() * 1.2)); c.stroke();
      }
    });
  }
  mudAt(lx, ly) {
    // 直近の計測データから泥の濃さをみる
    if (!this.lastData) return 0;
    const w = this.mini.width;
    const mx = Math.round((lx + KID_OX) * MINI), my = Math.round((ly + KID_OY) * MINI);
    let sum = 0, n = 0;
    for (let dy = -6; dy <= 6; dy += 3) for (let dx = -6; dx <= 6; dx += 3) {
      const X = mx + dx, Y = my + dy;
      if (X < 0 || Y < 0 || X >= w || Y >= this.mini.height) continue;
      sum += this.lastData[(Y * w + X) * 4 + 3]; n++;
    }
    return n ? sum / n / 255 : 0;
  }

  clearMud() {
    this.mud.getContext('2d').clearRect(0, 0, this.mud.width, this.mud.height);
    this.mini.getContext('2d').clearRect(0, 0, this.mini.width, this.mini.height);
    this.dirty = true;
  }

  measure() {
    const c = this.mini.getContext('2d');
    const d = c.getImageData(0, 0, this.mini.width, this.mini.height).data;
    this.lastData = d;
    let n = 0;
    const pts = [];
    const w = this.mini.width;
    for (let i = 0; i < this.mask.length; i += 2) {
      if (this.mask[i] && d[i * 4 + 3] > 70) {
        n++;
        if ((i & 63) === 0) pts.push(i);
      }
    }
    this.cov = (n * 2) / this.maskCount;
    this.muddyPts = pts.map((i) => [(i % w) / MINI - KID_OX, Math.floor(i / w) / MINI - KID_OY]);
    this.dirty = false;
  }

  randomMuddyPoint(preferLow) {
    if (!this.muddyPts.length) return null;
    if (preferLow) {
      const p = this.muddyPts[Math.floor(Math.pow(Math.random(), 0.5) * this.muddyPts.length)];
      return p;
    }
    return U.pick(this.muddyPts);
  }

  // ---------- 動き ----------
  hop(h, dur, delay = 0) { this.hops.push({ t: -delay, h, dur }); }

  jumpInto(delay, onLand) {
    this.jumpPlan = { t: -delay, crouch: 0.34, air: 0.58, height: 120, landed: false, onLand };
  }

  hit(kind) {
    this.react = 1; this.reactKind = kind;
    this.wet = 1;
    if (Math.random() < 0.5) this.lookTarget = U.rand(-0.12, 0.12);
  }

  update(dt) {
    this.t += dt;
    // まばたき
    this.blinkT -= dt;
    if (this.blinkT <= 0) { this.blink = 1; this.blinkT = U.rand(2, 5); }
    this.blink = Math.max(0, this.blink - dt * 7);
    // よそ見
    this.lookT -= dt;
    if (this.lookT <= 0) { this.lookT = U.rand(1.5, 4); this.lookTarget = U.rand(-0.09, 0.09); }
    this.look += (this.lookTarget - this.look) * Math.min(1, dt * 3);
    this.react = Math.max(0, this.react - dt * 1.4);
    this.wet = Math.max(0, this.wet - dt * 0.3);
    this.cheer += (this.cheerTarget - this.cheer) * Math.min(1, dt * 6);

    let jy = 0, sq = 1;
    // ぴょんぴょん
    for (const h of this.hops) {
      h.t += dt;
      if (h.t < 0) continue;
      const u = h.t / h.dur;
      if (u < 1) jy -= Math.sin(Math.PI * u) * h.h * this.s;
      if (u < 0.12) sq *= 1 - 0.06 * Math.sin((u / 0.12) * Math.PI);
    }
    this.hops = this.hops.filter((h) => h.t < h.dur + 0.1);

    // 水たまりへジャンプ
    const J = this.jumpPlan;
    if (J) {
      J.t += dt;
      const t = J.t;
      if (t > 0) {
        if (t < J.crouch) { sq *= 1 - 0.12 * U.smooth(t / J.crouch); }
        else if (t < J.crouch + J.air) {
          const u = (t - J.crouch) / J.air;
          jy -= Math.sin(Math.PI * u) * J.height * this.s;
          sq *= u < 0.15 ? 1.06 : 1 + 0.03 * Math.sin(Math.PI * u);
        } else {
          if (!J.landed) { J.landed = true; if (J.onLand) J.onLand(this); }
          const u = (t - J.crouch - J.air) / 0.3;
          sq *= 1 - 0.13 * Math.sin(Math.PI * Math.min(1, u));
          if (u >= 1) this.jumpPlan = null;
        }
      }
    }
    this.jumpY = jy;
    this.squash = sq;
    const sway = Math.sin(this.t * 0.9 + this.ph) * 0.018;
    const shake = this.react * Math.sin(this.t * 38) * 0.035 * (this.reactKind === 1 ? 1 : 0.5);
    const dance = this.state === 'happy' ? Math.sin(this.t * 4 + this.ph) * 0.05 * this.cheer : 0;
    this.lean = sway + shake + dance;

    // 泥がつく
    if (this.mudQueue.length) this.runMudOps(this.mudQueueRate * dt + 1);
    // きれいになったら残りをすっと消す
    if (this.fadeMud > 0) {
      this.fadeMud -= dt;
      const k = Math.min(1, dt * 5);
      this.mudDo((c) => { c.globalCompositeOperation = 'destination-out'; c.fillStyle = `rgba(0,0,0,${k})`; c.fillRect(-KID_OX, -KID_OY, KID_W, KID_H); });
      if (this.fadeMud <= 0) this.clearMud();
    }
    this.measureT -= dt;
    if (this.dirty && this.measureT <= 0) { this.measure(); this.measureT = 0.2; }
    if (this.state === 'happy') this.happyT += dt;
  }

  pose() {
    const br = Math.sin(this.t * 2.3 + this.ph);
    const laugh = Math.max(this.react, this.state === 'happy' ? 0.7 : 0, this.state === 'clean' ? 0.35 : 0);
    const wave = Math.sin(this.t * 7 + this.ph) * 0.25 * this.cheer;
    const flinch = this.react * 0.35;
    return {
      br,
      armL: 0.12 + flinch + this.cheer * 2.35 + wave + Math.sin(this.t * 1.1 + this.ph) * 0.03,
      armR: 0.12 + flinch + this.cheer * 2.35 - wave + Math.sin(this.t * 1.3 + this.ph) * 0.03,
      tilt: this.look + Math.sin(this.t * 0.7 + this.ph) * 0.03,
      squint: Math.min(1, this.react * 1.6 + (this.state === 'happy' ? 0.8 : 0)),
      mouth: laugh,
      blink: this.blink,
      hairSwing: Math.sin(this.t * 3 + this.ph) * 0.05 + this.jumpY * 0.0015 + this.react * Math.sin(this.t * 30) * 0.1,
    };
  }

  // キャンバスに描く（体 → 泥 → 顔のパーツ）
  render() {
    const c = this.cvs.getContext('2d');
    const k = this.s * this.dpr;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalCompositeOperation = 'source-over';
    c.clearRect(0, 0, this.cvs.width, this.cvs.height);
    c.setTransform(k, 0, 0, k, KID_OX * k, KID_OY * k);
    const P = this.pose();
    this.drawBody(c, P);
    // 泥（体の上だけに）
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalCompositeOperation = 'source-atop';
    c.drawImage(this.mud, 0, 0);
    c.globalCompositeOperation = 'source-over';
    c.setTransform(k, 0, 0, k, KID_OX * k, KID_OY * k);
    this.drawFace(c, P);
    // ぬれたつや
    if (this.wet > 0.05) {
      c.globalCompositeOperation = 'source-atop';
      c.fillStyle = `rgba(255,255,255,${0.1 * this.wet})`;
      c.beginPath(); c.ellipse(-25, -250, 22, 70, 0.1, 0, U.TAU); c.fill();
      c.globalCompositeOperation = 'source-over';
    }
  }

  // ---------- 体の描画 ----------
  headT(c, P) {
    const hb = -P.br * 2;
    c.translate(0, -296 + hb); c.rotate(P.tilt); c.translate(0, 296);
  }

  drawBody(c, P) {
    const K = this.cfg;
    const by = -P.br * 1.2;
    // 後ろの髪
    c.save(); this.headT(c, P); this.drawHairBack(c, P); c.restore();
    // 足
    for (const sx of [-1, 1]) {
      c.fillStyle = shadeX(c, K.skin, sx * 20 - 12, sx * 20 + 12);
      c.beginPath(); U.roundRect(c, sx * 20 - 11, -168, 22, 104, 10); c.fill();
    }
    // 長ぐつ
    for (const sx of [-1, 1]) this.drawBoot(c, sx * 21, K.boots);
    // ズボン・スカート
    c.save(); c.translate(0, by * 0.3);
    if (K.bottom === 'shorts') this.drawShorts(c, K.bottomCol);
    else if (K.bottom === 'skirt') this.drawSkirt(c, K.bottomCol);
    c.restore();
    // 首
    c.save(); c.translate(0, by);
    c.fillStyle = U.shade(K.skin, -0.12);
    c.beginPath(); U.roundRect(c, -12, -312, 24, 26, 8); c.fill();
    // 上の服
    if (K.top === 'dress') this.drawDress(c, K);
    else this.drawShirt(c, K);
    // うで
    this.drawArm(c, -1, P.armL, K);
    this.drawArm(c, 1, P.armR, K);
    c.restore();
    // 頭
    c.save(); this.headT(c, P);
    this.drawHead(c, P);
    c.restore();
  }

  drawBoot(c, x, col) {
    c.save();
    c.fillStyle = shadeX(c, col, x - 20, x + 20);
    c.beginPath(); U.roundRect(c, x - 19, -86, 38, 80, 7); c.fill();
    c.beginPath(); c.ellipse(x + Math.sign(x) * 3, -10, 23, 11, 0, 0, U.TAU); c.fill();
    // 口のふち
    c.fillStyle = U.shade(col, -0.35);
    c.beginPath(); c.ellipse(x, -86, 19, 5, 0, 0, U.TAU); c.fill();
    c.fillStyle = U.shade(col, 0.15);
    c.beginPath(); U.roundRect(c, x - 20, -84, 40, 7, 3); c.fill();
    // 底
    c.fillStyle = '#2e2b29';
    c.beginPath(); c.ellipse(x + Math.sign(x) * 3, -3, 24, 5.5, 0, 0, U.TAU); c.fill();
    // つや
    c.fillStyle = 'rgba(255,255,255,0.45)';
    c.beginPath(); U.roundRect(c, x - 12, -74, 5, 50, 2.5); c.fill();
    c.fillStyle = 'rgba(255,255,255,0.25)';
    c.beginPath(); c.ellipse(x - 6, -14, 8, 3, -0.2, 0, U.TAU); c.fill();
    c.restore();
  }

  drawShorts(c, col) {
    c.beginPath();
    c.moveTo(-50, -206); c.lineTo(50, -206);
    c.lineTo(56, -146); c.quadraticCurveTo(30, -140, 4, -146);
    c.lineTo(0, -166); c.lineTo(-4, -146);
    c.quadraticCurveTo(-30, -140, -56, -146); c.closePath();
    c.fillStyle = col; c.fill();
    overlayShade(c, -56, 56);
    c.strokeStyle = U.shade(col, -0.3, 0.6); c.lineWidth = 2;
    c.beginPath(); c.moveTo(0, -200); c.lineTo(0, -168); c.stroke();
    c.beginPath(); c.moveTo(-36, -184); c.quadraticCurveTo(-28, -176, -18, -180); c.stroke();
  }

  drawSkirt(c, col) {
    c.beginPath();
    c.moveTo(-48, -206); c.lineTo(48, -206);
    c.lineTo(70, -140); c.quadraticCurveTo(0, -128, -70, -140); c.closePath();
    c.fillStyle = col; c.fill();
    c.save(); c.clip();
    c.strokeStyle = U.shade(col, -0.35, 0.45); c.lineWidth = 2.5;
    for (let x = -40; x <= 40; x += 20) { c.beginPath(); c.moveTo(x * 0.7, -204); c.lineTo(x * 1.2, -132); c.stroke(); }
    c.restore();
    overlayShade(c, -70, 70);
  }

  torsoPath(c) {
    c.beginPath();
    c.moveTo(-28, -298); c.quadraticCurveTo(0, -284, 28, -298);
    c.lineTo(50, -292); c.quadraticCurveTo(57, -286, 56, -272);
    c.lineTo(53, -198); c.quadraticCurveTo(0, -191, -53, -198);
    c.lineTo(-56, -272); c.quadraticCurveTo(-57, -286, -50, -292);
    c.closePath();
  }

  drawShirt(c, K) {
    this.torsoPath(c);
    c.fillStyle = K.topCol; c.fill();
    c.save(); this.torsoPath(c); c.clip();
    this.drawPattern(c, K, -60, 60, -300, -190);
    c.restore();
    this.torsoPath(c); overlayShade(c, -57, 57);
    // えり
    c.strokeStyle = U.shade(K.topCol, -0.2); c.lineWidth = 4;
    c.beginPath(); c.moveTo(-28, -297); c.quadraticCurveTo(0, -283, 28, -297); c.stroke();
    // あごの影
    c.fillStyle = 'rgba(0,0,0,0.08)';
    c.beginPath(); c.ellipse(0, -290, 26, 7, 0, 0, U.TAU); c.fill();
  }

  dressPath(c) {
    c.beginPath();
    c.moveTo(-28, -298); c.quadraticCurveTo(0, -284, 28, -298);
    c.lineTo(48, -292); c.quadraticCurveTo(55, -286, 53, -270);
    c.lineTo(46, -222); c.lineTo(78, -138);
    c.quadraticCurveTo(0, -122, -78, -138);
    c.lineTo(-46, -222); c.lineTo(-53, -270);
    c.quadraticCurveTo(-55, -286, -48, -292);
    c.closePath();
  }

  drawDress(c, K) {
    this.dressPath(c);
    c.fillStyle = K.topCol; c.fill();
    c.save(); this.dressPath(c); c.clip();
    this.drawPattern(c, K, -80, 80, -300, -120);
    // ひだ
    c.strokeStyle = 'rgba(0,0,0,0.1)'; c.lineWidth = 3;
    for (let x = -50; x <= 50; x += 25) { c.beginPath(); c.moveTo(x * 0.5, -220); c.lineTo(x * 1.3, -126); c.stroke(); }
    c.restore();
    this.dressPath(c); overlayShade(c, -78, 78);
    // 胸のきりかえ
    c.strokeStyle = U.shade(K.topCol, -0.25); c.lineWidth = 3;
    c.beginPath(); c.moveTo(-46, -222); c.quadraticCurveTo(0, -216, 46, -222); c.stroke();
    c.strokeStyle = U.shade(K.topCol, -0.2); c.lineWidth = 4;
    c.beginPath(); c.moveTo(-28, -297); c.quadraticCurveTo(0, -283, 28, -297); c.stroke();
  }

  drawPattern(c, K, x0, x1, y0, y1) {
    const pc = K.patCol || '#ffffff';
    if (K.pattern === 'stripes') {
      c.fillStyle = pc;
      for (let y = y0 + 6; y < y1; y += 17) c.fillRect(x0, y, x1 - x0, 7);
    } else if (K.pattern === 'dots') {
      c.fillStyle = pc;
      let row = 0;
      for (let y = y0 + 8; y < y1; y += 17, row++) {
        for (let x = x0 + (row % 2) * 9; x < x1; x += 18) { c.beginPath(); c.arc(x, y, 4.2, 0, U.TAU); c.fill(); }
      }
    } else if (K.pattern === 'flower') {
      // 胸に大きな花のプリント
      const cx = 0, cy = -248;
      c.fillStyle = pc;
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * U.TAU - Math.PI / 2;
        c.beginPath(); c.ellipse(cx + Math.cos(a) * 11, cy + Math.sin(a) * 11, 9, 7, a, 0, U.TAU); c.fill();
      }
      c.fillStyle = K.patCol2 || '#ff9f1c';
      c.beginPath(); c.arc(cx, cy, 7, 0, U.TAU); c.fill();
    }
  }

  drawArm(c, sx, ang, K) {
    c.save();
    c.translate(sx * 49, -284);
    c.rotate(sx < 0 ? ang : -ang);
    // うで
    c.fillStyle = shadeX(c, K.skin, -10, 10);
    c.beginPath(); U.roundRect(c, -9.5, 16, 19, 78, 9.5); c.fill();
    // 手
    c.fillStyle = U.shade(K.skin, 0.03);
    c.beginPath(); c.ellipse(0, 98, 11.5, 13, 0, 0, U.TAU); c.fill();
    c.fillStyle = 'rgba(0,0,0,0.06)';
    c.beginPath(); c.ellipse(3, 102, 6, 8, 0, 0, U.TAU); c.fill();
    // そで
    const sw = K.top === 'dress' ? 19 : 17;
    c.fillStyle = K.topCol;
    c.beginPath(); U.roundRect(c, -sw, -8, sw * 2, K.top === 'dress' ? 34 : 40, 13); c.fill();
    c.save(); c.beginPath(); U.roundRect(c, -sw, -8, sw * 2, K.top === 'dress' ? 34 : 40, 13); c.clip();
    if (K.pattern === 'stripes') { c.fillStyle = K.patCol || '#fff'; for (let y = -2; y < 40; y += 17) c.fillRect(-sw, y, sw * 2, 7); }
    if (K.pattern === 'dots') { c.fillStyle = K.patCol || '#fff'; for (let y = 2; y < 34; y += 17) for (let x = -12; x < 14; x += 18) { c.beginPath(); c.arc(x, y, 4.2, 0, U.TAU); c.fill(); } }
    const g = c.createLinearGradient(-sw, 0, sw, 0);
    g.addColorStop(0, sx < 0 ? 'rgba(255,255,255,0.15)' : 'rgba(0,0,0,0.05)');
    g.addColorStop(1, sx < 0 ? 'rgba(0,0,0,0.1)' : 'rgba(0,0,0,0.22)');
    c.fillStyle = g; c.fillRect(-sw, -8, sw * 2, 42);
    c.restore();
    c.strokeStyle = U.shade(K.topCol, -0.2); c.lineWidth = 3;
    c.beginPath(); c.moveTo(-sw + 2, K.top === 'dress' ? 25 : 31); c.lineTo(sw - 2, K.top === 'dress' ? 25 : 31); c.stroke();
    c.restore();
  }

  drawHairBack(c, P) {
    const K = this.cfg;
    c.fillStyle = K.hair;
    if (K.hairStyle === 'pigtails') {
      for (const sx of [-1, 1]) {
        c.save();
        c.translate(sx * 46, -360);
        c.rotate(sx * 0.35 + P.hairSwing * sx);
        const g = c.createLinearGradient(-14, 0, 14, 0);
        g.addColorStop(0, U.shade(K.hair, 0.2)); g.addColorStop(1, U.shade(K.hair, -0.3));
        c.fillStyle = g;
        c.beginPath();
        c.moveTo(-8, -6);
        c.bezierCurveTo(sx * 30 - 8, 4, sx * 22 + 14, 54, sx * 6, 62);
        c.bezierCurveTo(sx * -6, 52, -4, 20, 8, -6);
        c.closePath(); c.fill();
        c.restore();
      }
    } else if (K.hairStyle === 'bob') {
      const g = c.createLinearGradient(-58, 0, 58, 0);
      g.addColorStop(0, U.shade(K.hair, 0.15)); g.addColorStop(1, U.shade(K.hair, -0.3));
      c.fillStyle = g;
      c.beginPath();
      c.moveTo(-56, -306);
      c.bezierCurveTo(-68, -432, 68, -432, 56, -306);
      c.quadraticCurveTo(50, -296, 38, -300);
      c.lineTo(-38, -300);
      c.quadraticCurveTo(-50, -296, -56, -306);
      c.fill();
    }
  }

  drawHead(c, P) {
    const K = this.cfg;
    // 耳
    for (const sx of [-1, 1]) {
      c.fillStyle = U.shade(K.skin, -0.06);
      c.beginPath(); c.ellipse(sx * 45, -334, 9, 12, 0, 0, U.TAU); c.fill();
      c.fillStyle = 'rgba(180,90,70,0.18)';
      c.beginPath(); c.ellipse(sx * 46, -334, 4.5, 7, 0, 0, U.TAU); c.fill();
    }
    // 顔
    const g = c.createRadialGradient(-16, -356, 8, 0, -338, 62);
    g.addColorStop(0, U.shade(K.skin, 0.12));
    g.addColorStop(0.65, K.skin);
    g.addColorStop(1, U.shade(K.skin, -0.16));
    c.fillStyle = g;
    c.beginPath(); c.ellipse(0, -338, 46, 48, 0, 0, U.TAU); c.fill();
    // ほっぺ
    for (const sx of [-1, 1]) {
      const cg = c.createRadialGradient(sx * 28, -318, 1, sx * 28, -318, 13);
      cg.addColorStop(0, 'rgba(255,120,120,0.42)'); cg.addColorStop(1, 'rgba(255,120,120,0)');
      c.fillStyle = cg; c.beginPath(); c.arc(sx * 28, -318, 13, 0, U.TAU); c.fill();
    }
    this.drawHairFront(c, P);
  }

  drawHairFront(c, P) {
    const K = this.cfg;
    const g = c.createLinearGradient(-50, -390, 50, -330);
    g.addColorStop(0, U.shade(K.hair, 0.25)); g.addColorStop(0.5, K.hair); g.addColorStop(1, U.shade(K.hair, -0.3));
    c.fillStyle = g;
    c.beginPath();
    if (K.hairStyle === 'short') {
      c.moveTo(-49, -334);
      c.bezierCurveTo(-58, -416, 58, -416, 49, -334);
      c.lineTo(45, -346);
      c.quadraticCurveTo(34, -366, 22, -356);
      c.quadraticCurveTo(10, -368, -2, -358);
      c.quadraticCurveTo(-16, -370, -28, -357);
      c.quadraticCurveTo(-40, -364, -45, -346);
      c.closePath();
    } else if (K.hairStyle === 'bob') {
      c.moveTo(-52, -318);
      c.bezierCurveTo(-60, -428, 60, -428, 52, -318);
      c.lineTo(44, -322);
      c.lineTo(43, -352);
      c.quadraticCurveTo(0, -346, -43, -352);
      c.lineTo(-44, -322);
      c.closePath();
    } else {
      c.moveTo(-48, -338);
      c.bezierCurveTo(-56, -418, 56, -418, 48, -338);
      c.lineTo(44, -348);
      c.quadraticCurveTo(26, -372, 4, -362);
      c.quadraticCurveTo(-22, -370, -44, -348);
      c.closePath();
    }
    c.fill();
    // 髪のつや
    c.strokeStyle = 'rgba(255,255,255,0.22)'; c.lineWidth = 4; c.lineCap = 'round';
    c.beginPath(); c.arc(-4, -340, 40, Math.PI * 1.18, Math.PI * 1.42); c.stroke();
    // かざり
    if (K.hairStyle === 'pigtails') {
      for (const sx of [-1, 1]) {
        c.fillStyle = K.accent;
        c.beginPath(); c.arc(sx * 47, -362, 7, 0, U.TAU); c.fill();
        c.fillStyle = 'rgba(255,255,255,0.5)';
        c.beginPath(); c.arc(sx * 47 - 2, -364, 2.4, 0, U.TAU); c.fill();
      }
    } else if (K.hairStyle === 'bob') {
      c.save(); c.translate(26, -366); c.rotate(-0.3);
      c.fillStyle = K.accent;
      c.beginPath(); c.moveTo(0, 0); c.lineTo(-10, -7); c.lineTo(-10, 7); c.closePath(); c.fill();
      c.beginPath(); c.moveTo(0, 0); c.lineTo(10, -7); c.lineTo(10, 7); c.closePath(); c.fill();
      c.beginPath(); c.arc(0, 0, 3.5, 0, U.TAU); c.fill();
      c.restore();
    }
  }

  drawFace(c, P) {
    const K = this.cfg;
    c.save(); this.headT(c, P);
    const sq = P.squint, bl = Math.max(P.blink, 0);
    // まゆ
    c.strokeStyle = U.shade(K.hair, 0.1, 0.75); c.lineWidth = 2.6; c.lineCap = 'round';
    const browY = -357 - P.mouth * 3;
    for (const sx of [-1, 1]) {
      c.beginPath(); c.moveTo(sx * 10, browY + 1); c.quadraticCurveTo(sx * 18, browY - 3, sx * 26, browY + 1); c.stroke();
    }
    // 目
    for (const sx of [-1, 1]) {
      const ex = sx * 17, ey = -336;
      if (sq > 0.5 || bl > 0.5) {
        c.strokeStyle = '#2b1d14'; c.lineWidth = 3;
        c.beginPath();
        if (sq > 0.5) { c.moveTo(ex - 7, ey + 2); c.quadraticCurveTo(ex, ey - 7, ex + 7, ey + 2); }
        else { c.moveTo(ex - 7, ey); c.quadraticCurveTo(ex, ey + 4, ex + 7, ey); }
        c.stroke();
      } else {
        c.fillStyle = '#2b1d14';
        c.beginPath(); c.ellipse(ex, ey, 6.2, 7.6, 0, 0, U.TAU); c.fill();
        c.fillStyle = '#5a3a22';
        c.beginPath(); c.ellipse(ex, ey + 2, 3.5, 4, 0, 0, U.TAU); c.fill();
        c.fillStyle = '#ffffff';
        c.beginPath(); c.arc(ex - 2, ey - 3, 2.3, 0, U.TAU); c.fill();
        c.beginPath(); c.arc(ex + 2.2, ey + 2.5, 1, 0, U.TAU); c.fill();
      }
    }
    // 鼻
    c.strokeStyle = U.shade(K.skin, -0.28, 0.7); c.lineWidth = 2;
    c.beginPath(); c.moveTo(-2.5, -322); c.quadraticCurveTo(0, -319, 2.5, -322); c.stroke();
    // 口
    if (P.mouth > 0.3) {
      const o = U.clamp((P.mouth - 0.3) / 0.7, 0, 1);
      const mh = 8 + o * 8;
      c.fillStyle = '#7a2a24';
      c.beginPath();
      c.moveTo(-12, -312);
      c.quadraticCurveTo(0, -309, 12, -312);
      c.quadraticCurveTo(11, -312 + mh, 0, -311 + mh + 1);
      c.quadraticCurveTo(-11, -312 + mh, -12, -312);
      c.fill();
      c.fillStyle = '#ffffff';
      c.beginPath(); U.roundRect(c, -8, -311.5, 16, 3.2, 1.5); c.fill();
      c.fillStyle = '#ff8a8a';
      c.beginPath(); c.ellipse(0, -311 + mh - 2, 6, 3, 0, 0, U.TAU); c.fill();
    } else {
      c.strokeStyle = '#8a3b2e'; c.lineWidth = 2.8;
      c.beginPath(); c.moveTo(-10, -312); c.quadraticCurveTo(0, -303, 10, -312); c.stroke();
    }
    c.restore();
  }
}

function shadeX(c, col, x0, x1) {
  const g = c.createLinearGradient(x0, 0, x1, 0);
  g.addColorStop(0, U.shade(col, 0.12));
  g.addColorStop(0.45, col);
  g.addColorStop(1, U.shade(col, -0.2));
  return g;
}
function overlayShade(c, x0, x1) {
  const g = c.createLinearGradient(x0, 0, x1, 0);
  g.addColorStop(0, 'rgba(255,255,255,0.16)');
  g.addColorStop(0.35, 'rgba(255,255,255,0)');
  g.addColorStop(0.7, 'rgba(0,0,0,0.06)');
  g.addColorStop(1, 'rgba(0,0,0,0.24)');
  c.fillStyle = g;
  c.fill();
}
