// a10 — テーブルの上のもの：たんぽぽの綿毛、紙コップ、シャボン液の皿とボトル
'use strict';
(function (A) {
  const U = A.U, cam = A.cam, T = A.T, air = A.air, SC = A.SC;
  const TH = {};
  const P = (x, y, z) => cam.proj(x, y, z);
  const tw = { x: 0, y: 0, z: 0 };

  TH.onTable = (x, z, m) => x > SC.TABLE.x0 + (m || 0) && x < SC.TABLE.x1 - (m || 0) && z > -0.05 && z < SC.TABLE.z1 - (m || 0);

  let pappusImg = null, glowImg = null;
  TH.init = function () {
    pappusImg = T.pappus();
    glowImg = T.glow('255,250,235');
  };

  // =========================================================
  // たんぽぽの綿毛（テーブルに寝かせてある）
  // =========================================================
  TH.seeds = []; // はなれた種
  function Dandelion(x, z, stemAng, seed) {
    const r = U.rng(seed);
    this.kind = 'dand';
    this.R = 0.024;
    this.base = { x, y: this.R * 0.82, z };
    this.off = { x: 0, y: 0, z: 0 };
    this.offV = { x: 0, y: 0, z: 0 };
    this.stemAng = stemAng;
    this.stemLen = 0.14;
    this.list = [];
    const N = 150;
    const sd = { x: Math.cos(stemAng), y: -0.25, z: Math.sin(stemAng) };
    for (let i = 0; i < N * 2 && this.list.length < N; i++) {
      // フィボナッチ球面
      const k = i / (N * 2);
      const y = 1 - 2 * ((i + 0.5) / (N * 2));
      const rr = Math.sqrt(1 - y * y);
      const a = i * 2.39996;
      const d = { x: Math.cos(a) * rr, y, z: Math.sin(a) * rr };
      if (d.y < -0.55) continue;
      if (U.dot(d, U.norm(sd)) > 0.82) continue;
      void k;
      this.list.push({ d, l: 0.86 + r() * 0.16, ph: r() * 10, on: true });
    }
    this.left = this.list.length;
    this.total = this.list.length;
    this.bald = false;
    this.stemV = { x: 0, z: 0 };
    this.gone = false;
    this.fall = null;
    this.touched = 0;
  }
  Dandelion.prototype.head = function () {
    return { x: this.base.x + this.off.x, y: this.base.y + this.off.y, z: this.base.z + this.off.z };
  };
  Dandelion.prototype.clutter = function () { return this.gone ? 0 : this.left; };
  Dandelion.prototype.update = function (dt, G) {
    if (this.gone) return;
    if (this.fall) {
      const f = this.fall;
      f.vy -= 9.8 * dt;
      this.base.x += this.stemV.x * dt; this.base.z += this.stemV.z * dt; this.base.y += f.vy * dt;
      f.rot += dt * 4;
      if (this.base.y < -0.6) this.gone = true;
      return;
    }
    const h = this.head();
    air.jet(h.x, h.y, h.z, tw);
    const amb = air.ambient(h.x, 0.05, h.z, { x: 0, y: 0, z: 0 });
    const wl = Math.sqrt(tw.x * tw.x + tw.y * tw.y + tw.z * tw.z);
    // 頭のゆれ（茎がばねになる）
    const kS = 220, c = 9;
    const t = G.t;
    const ax = tw.x * wl * 0.12 + amb.x * 0.3 + Math.sin(t * 2.1 + this.stemAng) * 0.004;
    const az = tw.z * wl * 0.12 + amb.z * 0.3;
    this.offV.x += (ax * 40 - kS * this.off.x - c * this.offV.x) * dt;
    this.offV.z += (az * 40 - kS * this.off.z - c * this.offV.z) * dt;
    this.offV.y += (Math.max(0, tw.y) * 2 - kS * this.off.y - c * this.offV.y) * dt;
    this.off.x += this.offV.x * dt; this.off.y += this.offV.y * dt; this.off.z += this.offV.z * dt;
    this.off.x = U.clamp(this.off.x, -0.012, 0.012); this.off.z = U.clamp(this.off.z, -0.012, 0.012); this.off.y = U.clamp(this.off.y, -0.003, 0.008);

    if (!this.bald) {
      // 種がはなれる
      let n = 0;
      const boost = G.assist;
      const thr = 0.35 / boost;
      if (wl > thr) {
        const wd = { x: tw.x / wl, y: tw.y / wl, z: tw.z / wl };
        for (const s of this.list) {
          if (!s.on) continue;
          const lee = U.dot(s.d, wd);
          // 残りが少なくなると、まとめてはなれやすい
          const few = this.left < this.total * 0.3 ? 2.5 : 1;
          const rate = (wl - thr) * 4.6 * boost * few * (0.55 + 0.45 * lee);
          if (Math.random() < rate * dt) {
            s.on = false; this.left--; n++;
            const p = { x: h.x + s.d.x * this.R * s.l, y: h.y + s.d.y * this.R * s.l, z: h.z + s.d.z * this.R * s.l };
            const sp = 0.45 + Math.min(wl, 3) * 0.25;
            TH.addSeed(p, {
              x: wd.x * sp + s.d.x * 0.25 + U.rand(-0.1, 0.1),
              y: Math.abs(wd.y) * sp * 0.2 + 0.25 + s.d.y * 0.15 + U.rand(0, 0.25),
              z: wd.z * sp + s.d.z * 0.25 + U.rand(-0.1, 0.1),
            });
          }
        }
        if (n) { A.S.seeds(n); this.touched = G.t; }
      }
      if (this.left <= 0) { this.bald = true; this.left = 0; }
    } else {
      // 茎だけになったら軽い。息でころころ転がっていく
      const ww = Math.hypot(tw.x, tw.z);
      if (ww > 0.35) {
        this.stemV.x += tw.x * ww * 0.9 * dt;
        this.stemV.z += tw.z * ww * 0.9 * dt;
        if (Math.random() < dt * 6) A.S.stem();
      }
      const sp = Math.hypot(this.stemV.x, this.stemV.z);
      if (sp > 0) {
        const dec = Math.min(sp, 0.5 * dt);
        this.stemV.x -= (this.stemV.x / sp) * dec; this.stemV.z -= (this.stemV.z / sp) * dec;
      }
      this.base.x += this.stemV.x * dt; this.base.z += this.stemV.z * dt;
      this.roll = (this.roll || 0) + sp * dt / 0.003;
      if (!TH.onTable(this.base.x, this.base.z)) { this.fall = { vy: 0, rot: 0 }; A.S.fall(0.25); }
    }
  };
  Dandelion.prototype.sweep = function (dir) {
    // 最後のひと吹きでまとめて飛ばす
    for (const s of this.list) {
      if (!s.on) continue;
      s.on = false;
      const h = this.head();
      TH.addSeed({ x: h.x + s.d.x * this.R, y: h.y + s.d.y * this.R, z: h.z + s.d.z * this.R }, { x: dir.x * 0.5 + U.rand(-0.15, 0.15), y: 0.35 + U.rand(0, 0.3), z: 0.5 + U.rand(-0.1, 0.2) });
    }
    this.left = 0; this.bald = true;
    this.stemV.x = dir.x * 0.6; this.stemV.z = 0.7;
  };
  Dandelion.prototype.depth = function () { return P(this.base.x, this.base.y, this.base.z).d; };
  Dandelion.prototype.aimAt = function () { const h = this.head(); return { x: h.x, y: h.y + 0.004, z: h.z }; };
  Dandelion.prototype.pickPts = function () {
    const h = this.head();
    return [{ p: h, r: this.R * (this.bald ? 0.6 : 1.25) }];
  };
  Dandelion.prototype.stemPts = function () {
    const h = this.head();
    const ang = this.stemAng + (this.roll ? Math.sin(this.roll * 0.02) * 0.1 : 0);
    const pts = [];
    const ex = h.x + Math.cos(ang) * this.stemLen, ez = h.z + Math.sin(ang) * this.stemLen;
    for (let i = 0; i <= 8; i++) {
      const t = i / 8;
      const bend = Math.sin(t * Math.PI) * 0.012;
      pts.push({
        x: U.lerp(h.x, ex, t) - Math.sin(ang) * bend,
        y: U.lerp(h.y - this.R * 0.15, 0.0035, Math.min(1, t * 2.2)),
        z: U.lerp(h.z, ez, t) + Math.cos(ang) * bend,
      });
    }
    return pts;
  };
  Dandelion.prototype.contact = function (ctx) {
    if (this.gone || this.fall) return;
    const h = this.head();
    const p = P(h.x, 0, h.z);
    const r = this.R * p.k * (this.bald ? 0.3 : 1);
    ctx.fillStyle = 'rgba(60,40,20,0.20)';
    ctx.beginPath(); ctx.ellipse(p.x, p.y, r * 1.1, r * 0.35, 0, 0, U.TAU); ctx.fill();
  };
  Dandelion.prototype.shadow = function (g) {
    if (this.gone || this.fall) return;
    const h = this.head();
    const sh = SC.shadowOnTable(h);
    const p = P(sh.x, 0, sh.z), p0 = P(h.x, 0, h.z);
    const r = this.R * p.k * (this.bald ? 0.25 : 0.95);
    U.blurFill(g, (gg) => { gg.ellipse(p.x, p.y, r, r * 0.55, 0, 0, U.TAU); gg.moveTo(p0.x, p0.y); gg.ellipse(p0.x, p0.y, r * 0.8, r * 0.3, 0, 0, U.TAU); }, `rgba(0,0,0,${this.bald ? 0.3 : 0.32})`, r * 0.6 + 2);
    // 茎の影
    const sp = this.stemPts().map((q) => { const s = SC.shadowOnTable(q); return P(s.x, 0, s.z); });
    g.strokeStyle = 'rgba(0,0,0,0.5)'; g.lineWidth = Math.max(1, 0.003 * p.k);
    g.beginPath(); sp.forEach((q, i) => (i ? g.lineTo(q.x, q.y) : g.moveTo(q.x, q.y))); g.stroke();
  };
  Dandelion.prototype.draw = function (ctx, G) {
    if (this.gone) return;
    const h = this.head();
    const hp = P(h.x, h.y, h.z);
    const sun = SC.inSun(h.x, h.y, h.z);
    // 茎
    const sp = this.stemPts().map((q) => P(q.x, q.y, q.z));
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#8aa35a';
    ctx.lineWidth = Math.max(1.2, 0.0045 * hp.k);
    ctx.beginPath(); sp.forEach((q, i) => (i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y))); ctx.stroke();
    ctx.strokeStyle = 'rgba(220,235,180,0.5)';
    ctx.lineWidth = Math.max(0.6, 0.0015 * hp.k);
    ctx.beginPath(); sp.forEach((q, i) => (i ? ctx.lineTo(q.x, q.y - 0.6) : ctx.moveTo(q.x, q.y - 0.6))); ctx.stroke();
    // 花托（種がついていた台）
    ctx.fillStyle = this.bald ? '#b49a6a' : '#7a6a48';
    ctx.beginPath(); ctx.arc(hp.x, hp.y, Math.max(1.5, 0.0045 * hp.k), 0, U.TAU); ctx.fill();
    if (this.bald) {
      ctx.fillStyle = 'rgba(255,255,255,0.4)';
      for (let i = 0; i < 6; i++) { const a = i * 1.1; ctx.fillRect(hp.x + Math.cos(a) * 0.003 * hp.k, hp.y + Math.sin(a) * 0.003 * hp.k, 1, 1); }
      return;
    }
    // 光のにじみ（逆光の綿毛）
    const rr = this.R * hp.k;
    const lit = 0.35 + sun * 0.65;
    const frac = this.left / this.total;
    ctx.globalAlpha = 0.16 * lit * frac;
    ctx.drawImage(glowImg, hp.x - rr * 1.7, hp.y - rr * 1.7, rr * 3.4, rr * 3.4);
    ctx.globalAlpha = 1;
    // 種（後ろ→手前の順）：数が変わったときだけ作り直す絵にしておく
    const sc = cam.dpr || 1;
    const ext = rr * 1.42;
    const kq = Math.round(hp.k / 40);
    const c = this.cache || (this.cache = { cv: null, left: -1, kq: -1, at: -9 });
    if (c.kq !== kq || (c.left !== this.left && G.t - c.at > 0.06)) {
      c.kq = kq; c.left = this.left; c.at = G.t;
      const S = Math.ceil(ext * 2 * sc) + 4;
      if (!c.cv || c.cv.width < S || c.cv.width > S * 1.6) c.cv = U.canvas(S, S);
      const g = c.cv.getContext('2d');
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, c.cv.width, c.cv.height);
      c.S = c.cv.width;
      g.setTransform(sc, 0, 0, sc, c.S / 2, c.S / 2);
      this.drawHead(g, hp.k);
    }
    const breathe = 1 + Math.sin(G.t * 1.3 + this.base.x * 9) * 0.008;
    const dw = (c.S / sc) * breathe;
    ctx.globalAlpha = (0.5 + 0.35 * lit) / 0.85;
    ctx.drawImage(c.cv, hp.x - dw / 2, hp.y - dw / 2, dw, dw);
    ctx.globalAlpha = 1;
  };
  // 頭の部分（中心 0,0 / 画面の縮尺 k）
  Dandelion.prototype.drawHead = function (g, k) {
    const R = this.R;
    const frac = this.left / this.total;
    const pw = R * 0.62 * k;
    const tips = [];
    // 画面の見え方：カメラの傾きに合わせて y を少しつぶす
    const cp = cam.c, spt = cam.s;
    for (const s of this.list) {
      if (!s.on) continue;
      const L = R * s.l * k;
      const sx = s.d.x * L;
      const sy = -(s.d.y * cp + s.d.z * spt) * L;
      tips.push({ x: sx, y: sy, mx: sx * 0.18, my: sy * 0.18, dz: s.d.z * cp - s.d.y * spt });
    }
    tips.sort((a, b) => b.dz - a.dz);
    g.lineCap = 'round';
    g.lineWidth = Math.max(0.4, 0.00045 * k);
    g.strokeStyle = 'rgba(245,242,232,0.62)';
    g.beginPath();
    for (const q of tips) { g.moveTo(q.mx, q.my); g.lineTo(q.x, q.y); }
    g.stroke();
    g.fillStyle = `rgba(120,100,70,${0.5 * frac + 0.2})`;
    g.beginPath(); g.arc(0, 0, Math.max(1.5, 0.006 * k * (0.5 + frac * 0.5)), 0, U.TAU); g.fill();
    g.globalAlpha = 0.85;
    for (const q of tips) {
      const w = pw * (0.92 - q.dz * 0.12);
      g.drawImage(pappusImg, q.x - w / 2, q.y - w / 2, w, w);
    }
    g.globalAlpha = 1;
  };

  // ---- はなれた種 ----
  TH.addSeed = function (p, v) {
    TH.seeds.push({ p: { x: p.x, y: p.y, z: p.z }, v: { x: v.x, y: v.y, z: v.z }, st: 'air', life: 0, rot: U.rand(0, U.TAU), spin: U.rand(-2, 2), fade: 1, rest: 0 });
  };
  const ta = { x: 0, y: 0, z: 0 };
  TH.updateSeeds = function (dt, G) {
    const S = TH.seeds;
    for (let i = S.length - 1; i >= 0; i--) {
      const s = S[i];
      s.life += dt;
      if (s.st === 'rest') {
        air.jet(s.p.x, 0.01, s.p.z, tw);
        const w = Math.hypot(tw.x, tw.y, tw.z);
        s.rest += dt;
        // 窓からのそよ風で、ときどき自然にふわっと浮く
        const breeze = s.rest > 4 && Math.random() < dt * 0.08 * (G.assist + (s.p.z > 0.6 ? 1 : 0));
        if (w > 0.3 / G.assist || (G.sweepAll && s.rest > 0.1) || breeze) {
          s.st = 'air';
          s.v = { x: tw.x * 0.5, y: 0.3 + w * 0.12, z: tw.z * 0.5 + 0.1 };
          if (G.sweepAll || breeze) s.v = { x: U.rand(-0.1, 0.1), y: 0.45, z: 0.45 };
        }
        continue;
      }
      if (s.st === 'out') {
        // 窓の外：ゆっくり空へのぼっていく
        s.v.x += (0.18 - s.v.x) * dt * 0.5; s.v.y += (0.12 - s.v.y) * dt * 0.5; s.v.z += (0.25 - s.v.z) * dt * 0.5;
        s.p.x += s.v.x * dt; s.p.y += s.v.y * dt; s.p.z += s.v.z * dt;
        s.fade -= dt * 0.12;
        if (s.fade <= 0) S.splice(i, 1);
        continue;
      }
      air.jet(s.p.x, s.p.y, s.p.z, tw);
      air.ambient(s.p.x, s.p.y, s.p.z, ta);
      const fall = 0.11;
      const tx = tw.x + ta.x + Math.sin(s.life * 3.1 + s.rot) * 0.03;
      const ty = tw.y + ta.y - fall + Math.sin(s.life * 2.3 + s.rot * 2) * 0.02;
      const tz = tw.z + ta.z;
      const k = Math.min(1, dt / 0.14);
      s.v.x += (tx - s.v.x) * k; s.v.y += (ty - s.v.y) * k; s.v.z += (tz - s.v.z) * k;
      s.p.x += s.v.x * dt; s.p.y += s.v.y * dt; s.p.z += s.v.z * dt;
      s.rot += s.spin * dt;
      // テーブルに落ちた
      if (s.p.y < 0.006 && TH.onTable(s.p.x, s.p.z)) { s.p.y = 0.006; s.st = 'rest'; s.rest = 0; s.v = { x: 0, y: 0, z: 0 }; continue; }
      // 窓
      if (s.p.z > SC.WALLZ - 0.01) {
        if (s.p.x > SC.OPEN.x0 && s.p.x < SC.OPEN.x1 && s.p.y > SC.WIN.y0 && s.p.y < SC.WIN.y1) { s.st = 'out'; continue; }
        s.p.z = SC.WALLZ - 0.01; s.v.z = -Math.abs(s.v.z) * 0.3; s.v.x += (SC.OPEN.x0 + 0.3 - s.p.x) * 0.5; s.v.y += 0.05;
      }
      if (s.p.y < -0.5 || s.p.z < -0.6 || s.p.y > 1.6 || Math.abs(s.p.x) > 1.6) S.splice(i, 1);
      else if (s.p.y < 0 && !TH.onTable(s.p.x, s.p.z)) { s.fade -= dt; if (s.fade <= 0) S.splice(i, 1); }
    }
  };
  TH.restingSeeds = function () { let n = 0; for (const s of TH.seeds) if (s.st === 'rest') n++; return n; };
  // 種の絵は、大きさ・向きごとに作りおきして使い回す
  const seedSprites = new Map();
  function seedSprite(wpx, ai, rest, lit) {
    const key = wpx + '|' + ai + '|' + (rest ? 1 : 0) + (lit ? 1 : 0);
    let c = seedSprites.get(key);
    if (c) return c;
    const w = wpx;
    const S = Math.ceil(w * (lit ? 2.5 : 1.9)) + 4;
    c = U.canvas(S, S);
    const g = c.getContext('2d');
    const cx = S / 2, cy = S / 2;
    const ang = rest ? (ai / 16) * U.TAU : Math.PI / 2 + (ai - 4) * 0.1;
    const L = w * 0.6875, k = w / 0.016;
    if (lit) { g.globalAlpha = 0.3; g.drawImage(glowImg, cx - w * 1.2, cy - w * 1.2, w * 2.4, w * 2.4); g.globalAlpha = 1; }
    const bx = cx + Math.cos(ang) * L, by = cy + Math.sin(ang) * L;
    g.strokeStyle = 'rgba(240,236,225,0.8)';
    g.lineWidth = Math.max(0.5, 0.0005 * k);
    g.beginPath(); g.moveTo(cx, cy); g.lineTo(bx, by); g.stroke();
    g.fillStyle = '#a28c69';
    g.beginPath(); g.ellipse(bx + Math.cos(ang) * 0.002 * k, by + Math.sin(ang) * 0.002 * k, Math.max(0.7, 0.0008 * k), Math.max(1.0, 0.0021 * k), ang - Math.PI / 2, 0, U.TAU); g.fill();
    if (rest) g.drawImage(pappusImg, cx - w / 2, cy - w * 0.35, w, w * 0.6);
    else g.drawImage(pappusImg, cx - w / 2, cy - w / 2, w, w);
    c.S = S;
    seedSprites.set(key, c);
    return c;
  }
  TH.drawSeed = function (ctx, s) {
    const p = P(s.p.x, s.p.y, s.p.z);
    if (p.d < 0.05) return;
    const sun = s.st === 'out' ? 1 : SC.inSun(s.p.x, s.p.y, s.p.z);
    const rest = s.st === 'rest';
    const sc = cam.dpr || 1;
    const w = Math.max(4, 0.016 * p.k) * (rest ? 0.9 : 1) * sc;
    // 大きさは約 8% きざみ
    const wb = Math.round(Math.log(w) / 0.077);
    const wq = Math.exp(wb * 0.077);
    const ai = rest ? ((Math.round(((s.rot * 0.3 + 1.2) / U.TAU) * 16) % 16) + 16) % 16 : Math.round(U.clamp(Math.sin(s.rot) * 0.4 / 0.1, -4, 4)) + 4;
    const img = seedSprite(wq, ai, rest, sun > 0.5 && !rest);
    const d = img.S / sc;
    ctx.globalAlpha = Math.max(0, Math.min(1, s.fade)) * (0.75 + 0.25 * sun);
    ctx.drawImage(img, p.x - d / 2, p.y - d / 2, d, d);
    ctx.globalAlpha = 1;
  };

  // =========================================================
  // 紙コップ
  // =========================================================
  const RT = 0.036, RB = 0.026, CH = 0.08;
  const ALPHA = Math.atan((RT - RB) / CH);
  const APEX = (RB * CH) / (RT - RB); // 底から頂点まで
  const RC = APEX + CH / 2;            // 頂点から中心まで

  function Cup(x, z, opt) {
    this.kind = 'cup';
    this.col = opt.col; this.dots = opt.dots;
    this.pos = { x, z };
    this.st = opt.lying ? 'lying' : 'up';
    this.tilt = { x: 0, z: 0 }; this.tiltV = { x: 0, z: 0 };
    this.th = opt.heading || 0;   // 横倒しのとき：底→口 の向き
    this.vn = 0; this.va = 0;      // 転がる向き・軸の向きの速さ
    this.roll = opt.roll || 0;
    this.tip = null;
    this.fall = null;
    this.gone = false;
    this.hits = 0;
    this.wob = 0;
    this.lastWob = 0;
  }
  Cup.prototype.clutter = function () { return this.gone ? 0 : 1; };
  // 3D の姿勢：底の中心 B と軸 a
  Cup.prototype.frame = function () {
    if (this.st === 'up') {
      const tx = this.tilt.x, tz = this.tilt.z;
      const ph = Math.hypot(tx, tz);
      if (ph < 1e-5) return { B: { x: this.pos.x, y: 0, z: this.pos.z }, a: { x: 0, y: 1, z: 0 } };
      const dx = tx / ph, dz = tz / ph;
      const pv = { x: this.pos.x + dx * RB, z: this.pos.z + dz * RB };
      return {
        B: { x: pv.x - dx * RB * Math.cos(ph), y: RB * Math.sin(ph), z: pv.z - dz * RB * Math.cos(ph) },
        a: { x: dx * Math.sin(ph), y: Math.cos(ph), z: dz * Math.sin(ph) },
      };
    }
    if (this.st === 'tip') {
      const t = this.tip;
      const ph = t.ph, dx = t.dx, dz = t.dz;
      const pv = t.pv;
      return {
        B: { x: pv.x - dx * RB * Math.cos(ph), y: RB * Math.sin(ph), z: pv.z - dz * RB * Math.cos(ph) },
        a: { x: dx * Math.sin(ph), y: Math.cos(ph), z: dz * Math.sin(ph) },
      };
    }
    if (this.st === 'fall') {
      const f = this.fall;
      return { B: { x: f.p.x, y: f.p.y, z: f.p.z }, a: U.norm({ x: Math.cos(this.th) * Math.cos(f.pitch), y: Math.sin(f.pitch), z: Math.sin(this.th) * Math.cos(f.pitch) }) };
    }
    // 横倒し：pos は軸の中心の床への投影
    const dx = Math.cos(this.th), dz = Math.sin(this.th);
    const ca = Math.cos(ALPHA), sa = Math.sin(ALPHA);
    const a = { x: dx * ca, y: sa, z: dz * ca };
    const B = { x: this.pos.x - dx * CH / 2 * ca, y: RB * ca, z: this.pos.z - dz * CH / 2 * ca };
    return { B, a };
  };
  Cup.prototype.center = function () {
    const f = this.frame();
    return { x: f.B.x + f.a.x * CH / 2, y: f.B.y + f.a.y * CH / 2, z: f.B.z + f.a.z * CH / 2 };
  };
  Cup.prototype.update = function (dt, G) {
    if (this.gone) return;
    const boost = G.assist;
    if (this.st === 'up') {
      const f = this.frame();
      const top = { x: f.B.x + f.a.x * CH * 0.85, y: f.B.y + f.a.y * CH * 0.85, z: f.B.z + f.a.z * CH * 0.85 };
      air.jet(top.x, top.y, top.z, tw);
      let fx = tw.x * Math.hypot(tw.x, tw.z), fz = tw.z * Math.hypot(tw.x, tw.z);
      const mid = { x: f.B.x + f.a.x * CH * 0.5, y: CH * 0.5, z: f.B.z + f.a.z * CH * 0.5 };
      air.jet(mid.x, mid.y, mid.z, tw);
      fx += tw.x * Math.hypot(tw.x, tw.z) * 0.5; fz += tw.z * Math.hypot(tw.x, tw.z) * 0.5;
      fx *= boost * boost; fz *= boost * boost;
      const Ks = 360, Kw = 11.5 * (1 + Math.min(4, this.hits) * 0.1), c = 7;
      this.tiltV.x += (Kw * fx - Ks * this.tilt.x - c * this.tiltV.x) * dt;
      this.tiltV.z += (Kw * fz - Ks * this.tilt.z - c * this.tiltV.z) * dt;
      this.tilt.x += this.tiltV.x * dt; this.tilt.z += this.tiltV.z * dt;
      // 下には傾かない（床がある）…手前へは倒れにくい
      const ph = Math.hypot(this.tilt.x, this.tilt.z);
      const fmag = Math.hypot(fx, fz);
      if (fmag > 0.5) this.wob = Math.max(this.wob, Math.min(1, fmag / 5));
      if (ph > 0.04 && G.t - this.lastWob > 0.18 && Math.hypot(this.tiltV.x, this.tiltV.z) > 0.6) { A.S.wobble(Math.min(1, ph * 3)); this.lastWob = G.t; }
      if (ph > 0.42) {
        const dx = this.tilt.x / ph, dz = this.tilt.z / ph;
        this.st = 'tip';
        this.tip = { ph, w: Math.hypot(this.tiltV.x, this.tiltV.z) * 0.5, dx, dz, pv: { x: this.pos.x + dx * RB, z: this.pos.z + dz * RB } };
      }
      return;
    }
    if (this.st === 'tip') {
      const t = this.tip;
      t.w += 16 * Math.sin(t.ph) * dt;
      t.ph += t.w * dt;
      const end = Math.PI / 2 - ALPHA;
      if (t.ph >= end) {
        // 倒れた
        t.ph = end;
        this.st = 'lying';
        this.th = Math.atan2(t.dz, t.dx);
        const ca = Math.cos(ALPHA);
        this.pos = { x: t.pv.x - t.dx * RB + t.dx * CH / 2 * ca, z: t.pv.z - t.dz * RB + t.dz * CH / 2 * ca };
        this.va = 0.25; this.vn = U.rand(-0.05, 0.05);
        A.S.tip();
        G.onTip && G.onTip(this);
      }
      return;
    }
    if (this.st === 'fall') {
      const fl = this.fall;
      fl.v.y -= 9.8 * dt;
      fl.p.x += fl.v.x * dt; fl.p.y += fl.v.y * dt; fl.p.z += fl.v.z * dt;
      fl.pitch -= dt * 3;
      this.roll += dt * 8;
      if (fl.p.y < -0.75) { this.gone = true; }
      return;
    }
    // 横倒し：風で転がる・すべる
    const f = this.frame();
    const d = { x: Math.cos(this.th), z: Math.sin(this.th) };
    const n = { x: -d.z, z: d.x };
    let fn = 0, fa = 0;
    const pts = [[0.1, 0.6], [0.5, 1.0], [0.92, 0.8]];
    for (const [u, wgt] of pts) {
      const q = { x: f.B.x + f.a.x * CH * u, y: f.B.y + f.a.y * CH * u + 0.005, z: f.B.z + f.a.z * CH * u };
      air.jet(q.x, q.y, q.z, tw);
      const w = Math.hypot(tw.x, tw.z);
      fn += (tw.x * n.x + tw.z * n.z) * w * wgt;
      fa += (tw.x * d.x + tw.z * d.z) * w * wgt * 0.8;
    }
    // 口に息が入ると帆のように押される
    const mouth = { x: f.B.x + f.a.x * CH * 1.02, y: f.B.y + f.a.y * CH, z: f.B.z + f.a.z * CH * 1.02 };
    air.jet(mouth.x, mouth.y, mouth.z, tw);
    const into = -(tw.x * d.x + tw.z * d.z);
    if (into > 0) fa -= into * into * 1.1;
    const bb = boost * boost;
    fn *= 0.16 * bb; fa *= 0.16 * bb;
    // 少しずつ端へ向かう（手助け：吹かれたことがあるときだけ）
    if (this.hits > 0) {
      const ex = this.pos.x < 0 ? -1 : 1;
      const edge = { x: ex * 0.35, z: 0.9 };
      const el = Math.hypot(edge.x, edge.z);
      fn += ((edge.x * n.x + edge.z * n.z) / el) * 0.05 * Math.min(1, this.hits * 0.5);
      fa += ((edge.x * d.x + edge.z * d.z) / el) * 0.05 * Math.min(1, this.hits * 0.5);
    }
    this.vn += fn * dt;
    this.va += fa * dt;
    // ころがり抵抗は小さく、すべり摩擦は大きい
    const rr = 0.10 * dt, mu = 0.9 * dt;
    this.vn = Math.abs(this.vn) <= rr ? 0 : this.vn - Math.sign(this.vn) * rr;
    this.va = Math.abs(this.va) <= mu ? 0 : this.va - Math.sign(this.va) * mu;
    this.vn = U.clamp(this.vn, -0.9, 0.9); this.va = U.clamp(this.va, -0.7, 0.7);
    // 円すいなので頂点のまわりを回る
    this.th += (this.vn / RC) * dt;
    this.roll += (this.vn / ((RT + RB) / 2)) * dt;
    this.pos.x += (n.x * this.vn + d.x * this.va) * dt;
    this.pos.z += (n.z * this.vn + d.z * this.va) * dt;
    G.rollSpeed = Math.max(G.rollSpeed || 0, Math.abs(this.vn) + Math.abs(this.va) * 0.5);
    // そよ風で少しゆれる
    this.roll += Math.sin(G.t * 1.3 + this.pos.x * 9) * 0.02 * dt;
    // テーブルから出たら落ちる
    const c = this.center();
    if (!TH.onTable(c.x, c.z, -0.01)) {
      this.st = 'fall';
      const vx = n.x * this.vn + d.x * this.va, vz = n.z * this.vn + d.z * this.va;
      this.fall = { p: { x: f.B.x, y: f.B.y, z: f.B.z }, v: { x: vx * 0.9, y: 0.1, z: vz * 0.9 + 0.05 }, pitch: ALPHA };
      A.S.fall(0.32);
      G.onCupGone && G.onCupGone(this);
    }
  };
  Cup.prototype.sweep = function () {
    // 最後のひと吹き
    if (this.st === 'up' || this.st === 'tip') {
      const dx = this.pos.x * 0.6, dz = 1;
      const l = Math.hypot(dx, dz);
      this.st = 'tip';
      this.tip = { ph: 0.05, w: 2, dx: dx / l, dz: dz / l, pv: { x: this.pos.x + dx / l * RB, z: this.pos.z + dz / l * RB } };
    }
    this.hits = 6;
    this.va = 0.8; this.vn = (this.pos.x < 0 ? -1 : 1) * 0.3;
  };
  Cup.prototype.depth = function () { const c = this.center(); return P(c.x, c.y, c.z).d; };
  // ねらう場所：立っていれば上のほう、倒れていれば口
  Cup.prototype.aimAt = function (touchY) {
    const f = this.frame();
    if (this.st === 'up' || this.st === 'tip') {
      const u = touchY === undefined ? 0.8 : touchY;
      return { x: f.B.x + f.a.x * CH * u, y: f.B.y + f.a.y * CH * u, z: f.B.z + f.a.z * CH * u };
    }
    // 口が手前を向いていれば口、そうでなければ真ん中
    const c = this.center();
    const tocam = U.norm({ x: cam.C.x - c.x, y: 0, z: cam.C.z - c.z });
    const facing = f.a.x * tocam.x + f.a.z * tocam.z;
    const u = facing > 0.3 ? 0.95 : 0.4;
    return { x: f.B.x + f.a.x * CH * u, y: f.B.y + f.a.y * CH * u + 0.01, z: f.B.z + f.a.z * CH * u };
  };
  Cup.prototype.pickPts = function () {
    const f = this.frame();
    const pts = [];
    for (const u of [0.1, 0.5, 0.9]) pts.push({ p: { x: f.B.x + f.a.x * CH * u, y: f.B.y + f.a.y * CH * u, z: f.B.z + f.a.z * CH * u }, r: 0.045, u });
    return pts;
  };
  // 円すい台の輪郭
  Cup.prototype.rings = function (N) {
    const f = this.frame();
    const a = f.a;
    let e1 = U.cross(a, { x: 0, y: 1, z: 0 });
    if (U.len(e1) < 0.1) e1 = { x: 1, y: 0, z: 0 };
    e1 = U.norm(e1);
    const e2 = U.norm(U.cross(a, e1));
    const bot = [], top = [];
    const T3 = { x: f.B.x + a.x * CH, y: f.B.y + a.y * CH, z: f.B.z + a.z * CH };
    for (let i = 0; i < N; i++) {
      const ang = (i / N) * U.TAU;
      const c = Math.cos(ang), s = Math.sin(ang);
      const dir = { x: e1.x * c + e2.x * s, y: e1.y * c + e2.y * s, z: e1.z * c + e2.z * s };
      bot.push({ x: f.B.x + dir.x * RB, y: f.B.y + dir.y * RB, z: f.B.z + dir.z * RB, n: dir, ang });
      top.push({ x: T3.x + dir.x * RT, y: T3.y + dir.y * RT, z: T3.z + dir.z * RT, n: dir, ang });
    }
    return { f, e1, e2, bot, top, T3 };
  };
  Cup.prototype.contact = function (ctx) {
    if (this.gone || this.st === 'fall') return;
    const f = this.frame();
    if (this.st === 'lying') {
      const p0 = P(f.B.x, 0, f.B.z), p1 = P(f.B.x + f.a.x * CH, 0, f.B.z + f.a.z * CH);
      ctx.strokeStyle = 'rgba(50,30,15,0.25)'; ctx.lineCap = 'round';
      ctx.lineWidth = Math.max(2, 0.018 * p0.k);
      ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke();
    } else {
      const p = P(this.pos.x, 0, this.pos.z);
      ctx.fillStyle = 'rgba(50,30,15,0.28)';
      ctx.beginPath(); ctx.ellipse(p.x, p.y, RB * 1.25 * p.k, RB * 0.4 * p.k, 0, 0, U.TAU); ctx.fill();
    }
  };
  Cup.prototype.shadow = function (g) {
    if (this.gone || this.st === 'fall') return;
    const R = this.rings(16);
    const pts = R.bot.concat(R.top).map((q) => { const s = SC.shadowOnTable(q); return P(s.x, 0, s.z); });
    const hull = convexHull(pts);
    const k = P(this.pos.x, 0, this.pos.z).k;
    U.blurFill(g, (gg) => { hull.forEach((q, i) => (i ? gg.lineTo(q.x, q.y) : gg.moveTo(q.x, q.y))); gg.closePath(); }, 'rgba(0,0,0,0.62)', 0.012 * k + 1);
  };
  Cup.prototype.draw = function (ctx) {
    if (this.gone) return;
    const N = 28;
    const R = this.rings(N);
    const toCam = (q) => U.norm({ x: cam.C.x - q.x, y: cam.C.y - q.y, z: cam.C.z - q.z });
    const pb = R.bot.map((q) => P(q.x, q.y, q.z)), pt = R.top.map((q) => P(q.x, q.y, q.z));
    const T3 = R.T3;
    const a = R.f.a;
    const vT = toCam(T3), vB = toCam(R.f.B);
    const mouthVis = U.dot(a, vT) > 0;     // 口の中が見える
    const baseVis = U.dot(a, vB) < 0;       // 底が見える
    const hull = convexHull(pb.concat(pt));
    const col = this.col;
    const sun = SC.inSun(T3.x, T3.y, T3.z);
    // 側面
    ctx.beginPath(); hull.forEach((q, i) => (i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y))); ctx.closePath();
    ctx.fillStyle = `rgb(${col[0]},${col[1]},${col[2]})`;
    ctx.fill();
    // 円柱の陰影：光の向きに対する明るさを帯で塗る
    ctx.save();
    ctx.clip();
    const L = { x: -SC.L.x, y: -SC.L.y, z: -SC.L.z };
    for (let i = 0; i < N; i++) {
      const j = (i + 1) % N;
      const nrm = R.bot[i].n;
      const vis = U.dot(nrm, toCam(R.bot[i]));
      if (vis < -0.05) continue;
      const lam = Math.max(0, U.dot(nrm, L)) * sun;
      const amb = 0.5 + 0.25 * (nrm.y + 1) * 0.5 + 0.15 * U.dot(nrm, toCam(R.bot[i]));
      const b = amb + lam * 0.55;
      const shade = b < 1 ? `rgba(40,25,30,${(1 - b) * 0.75})` : `rgba(255,250,240,${(b - 1) * 0.8})`;
      ctx.fillStyle = shade;
      ctx.beginPath();
      ctx.moveTo(pb[i].x, pb[i].y); ctx.lineTo(pb[j].x, pb[j].y); ctx.lineTo(pt[j].x, pt[j].y); ctx.lineTo(pt[i].x, pt[i].y); ctx.closePath();
      ctx.fill();
    }
    // 水玉もよう
    if (this.dots) {
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      for (let row = 0; row < 3; row++) {
        const u = 0.25 + row * 0.25;
        for (let k = 0; k < 7; k++) {
          const ang = (k / 7) * U.TAU + this.roll + row * 0.45;
          const c = Math.cos(ang), s = Math.sin(ang);
          const dir = { x: R.e1.x * c + R.e2.x * s, y: R.e1.y * c + R.e2.y * s, z: R.e1.z * c + R.e2.z * s };
          const rr = U.lerp(RB, RT, u);
          const q = { x: R.f.B.x + a.x * CH * u + dir.x * rr, y: R.f.B.y + a.y * CH * u + dir.y * rr, z: R.f.B.z + a.z * CH * u + dir.z * rr };
          const vis = U.dot(dir, toCam(q));
          if (vis < 0.15) continue;
          const p = P(q.x, q.y, q.z);
          const dr = 0.0055 * p.k;
          // 斜めから見ると細くなる
          const sq = U.clamp(vis, 0.2, 1);
          const ax = P(q.x + a.x * 0.01, q.y + a.y * 0.01, q.z + a.z * 0.01);
          const ang2 = Math.atan2(ax.y - p.y, ax.x - p.x);
          ctx.beginPath(); ctx.ellipse(p.x, p.y, dr, dr * sq, ang2, 0, U.TAU); ctx.fill();
        }
      }
    }
    // 縁の近くの白い帯
    ctx.restore();
    // 底
    if (baseVis) {
      ctx.beginPath(); pb.forEach((q, i) => (i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y))); ctx.closePath();
      ctx.fillStyle = `rgb(${col[0] * 0.85 | 0},${col[1] * 0.85 | 0},${col[2] * 0.85 | 0})`; ctx.fill();
      // 紙の底（少し奥まった白い円）
      const cB = P(R.f.B.x + a.x * 0.004, R.f.B.y + a.y * 0.004, R.f.B.z + a.z * 0.004);
      ctx.save();
      ctx.translate(cB.x, cB.y);
      const pb0 = pb[0], pbq = pb[(N / 4) | 0];
      const ex = { x: pb0.x - cB.x, y: pb0.y - cB.y }, ey = { x: pbq.x - cB.x, y: pbq.y - cB.y };
      ctx.transform(ex.x, ex.y, ey.x, ey.y, 0, 0);
      ctx.beginPath(); ctx.arc(0, 0, 0.86, 0, U.TAU);
      const sun2 = 0.75 + 0.25 * SC.inSun(R.f.B.x, R.f.B.y, R.f.B.z);
      ctx.fillStyle = `rgb(${230 * sun2 | 0},${224 * sun2 | 0},${214 * sun2 | 0})`; ctx.fill();
      ctx.restore();
      ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 1; ctx.stroke();
    }
    // 口
    if (mouthVis) {
      ctx.beginPath(); pt.forEach((q, i) => (i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y))); ctx.closePath();
      ctx.fillStyle = '#e9e4dc'; ctx.fill();
      // 内側の影
      ctx.save(); ctx.clip();
      const cB = P(R.f.B.x, R.f.B.y, R.f.B.z), cT = P(T3.x, T3.y, T3.z);
      const gr = ctx.createLinearGradient(cT.x, cT.y, cB.x + (cB.x - cT.x) * 0.3, cB.y + (cB.y - cT.y) * 0.3);
      gr.addColorStop(0, 'rgba(120,110,100,0.05)'); gr.addColorStop(1, 'rgba(70,60,50,0.55)');
      ctx.fillStyle = gr; ctx.fillRect(cT.x - 200, cT.y - 200, 400, 400);
      // 内側の底
      ctx.beginPath(); pb.forEach((q, i) => (i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y))); ctx.closePath();
      ctx.fillStyle = 'rgba(150,140,130,0.35)'; ctx.fill();
      ctx.restore();
    }
    // 縁（くるっと巻いたふち）
    ctx.beginPath(); pt.forEach((q, i) => (i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y))); ctx.closePath();
    ctx.strokeStyle = 'rgba(255,255,255,0.95)'; ctx.lineWidth = Math.max(1.2, 0.0022 * pt[0].k); ctx.stroke();
    ctx.strokeStyle = 'rgba(0,0,0,0.10)'; ctx.lineWidth = 0.8;
    ctx.beginPath(); hull.forEach((q, i) => (i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y))); ctx.closePath(); ctx.stroke();
  };

  function convexHull(pts) {
    const p = pts.slice().sort((a, b) => a.x - b.x || a.y - b.y);
    const cr = (o, a, b) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
    const lo = [], hi = [];
    for (const q of p) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
    for (let i = p.length - 1; i >= 0; i--) { const q = p[i]; while (hi.length >= 2 && cr(hi[hi.length - 2], hi[hi.length - 1], q) <= 0) hi.pop(); hi.push(q); }
    hi.pop(); lo.pop();
    return lo.concat(hi);
  }
  TH.convexHull = convexHull;

  // コップどうし・コップとほかのものがぶつかる
  TH.collide = function (cups, G) {
    const circles = (c) => {
      if (c.gone || c.st === 'fall') return [];
      if (c.st === 'up' || c.st === 'tip') return [{ x: c.pos.x, z: c.pos.z, r: RT }];
      const f = c.frame();
      return [0.2, 0.55, 0.9].map((u) => ({ x: f.B.x + f.a.x * CH * u, z: f.B.z + f.a.z * CH * u, r: U.lerp(RB, RT, u) }));
    };
    for (let i = 0; i < cups.length; i++) for (let j = i + 1; j < cups.length; j++) {
      const A1 = cups[i], B1 = cups[j];
      const ca = circles(A1), cb = circles(B1);
      for (const a of ca) for (const b of cb) {
        const dx = b.x - a.x, dz = b.z - a.z;
        const d = Math.hypot(dx, dz), m = a.r + b.r;
        if (d < m && d > 1e-5) {
          const nx = dx / d, nz = dz / d, pen = m - d;
          const push = (c, s) => {
            if (c.st === 'lying') {
              c.pos.x += nx * pen * 0.5 * s; c.pos.z += nz * pen * 0.5 * s;
              const dd = { x: Math.cos(c.th), z: Math.sin(c.th) }, n = { x: -dd.z, z: dd.x };
              const imp = 0.4 * pen / Math.max(dt0, 0.008) * 0.05;
              c.vn += (n.x * nx + n.z * nz) * imp * s; c.va += (dd.x * nx + dd.z * nz) * imp * s;
            } else if (c.st === 'up') {
              c.tiltV.x += nx * s * 4; c.tiltV.z += nz * s * 4;
              c.hits++;
            }
          };
          push(A1, -1); push(B1, 1);
        }
      }
    }
    void G;
  };
  const dt0 = 1 / 60;

  // =========================================================
  // シャボン液の皿とボトル（片付けない道具）
  // =========================================================
  function Dish(x, z) { this.kind = 'dish'; this.pos = { x, z }; this.R = 0.062; this.ripple = 0; this.t = 0; }
  Dish.prototype.update = function (dt) { this.t += dt; this.ripple = Math.max(0, this.ripple - dt * 0.8); };
  Dish.prototype.depth = function () { return P(this.pos.x, 0, this.pos.z).d; };
  Dish.prototype.contact = function (ctx) {
    const p = P(this.pos.x, 0, this.pos.z);
    ctx.fillStyle = 'rgba(40,25,10,0.22)';
    ctx.beginPath(); ctx.ellipse(p.x, p.y + 1, this.R * 0.85 * p.k, this.R * 0.85 * p.k * 0.3, 0, 0, U.TAU); ctx.fill();
  };
  Dish.prototype.shadow = function () {};
  Dish.prototype.ellipse = function (y, r) {
    const pts = [];
    for (let i = 0; i < 40; i++) { const a = (i / 40) * U.TAU; pts.push(P(this.pos.x + Math.cos(a) * r, y, this.pos.z + Math.sin(a) * r)); }
    return pts;
  };
  Dish.prototype.draw = function (ctx) {
    const pl = (pts) => { ctx.beginPath(); pts.forEach((q, i) => (i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y))); ctx.closePath(); };
    // 白い陶器の小皿
    const outer = this.ellipse(0.014, this.R), foot = this.ellipse(0.0, this.R * 0.6);
    const hull = convexHull(outer.concat(foot));
    pl(hull); ctx.fillStyle = '#dcd8d0'; ctx.fill();
    pl(outer); ctx.fillStyle = '#f6f3ee'; ctx.fill();
    const inner = this.ellipse(0.012, this.R * 0.86);
    pl(inner);
    const c = P(this.pos.x, 0.012, this.pos.z);
    const gr = ctx.createLinearGradient(0, c.y - this.R * c.k * 0.3, 0, c.y + this.R * c.k * 0.3);
    gr.addColorStop(0, '#e3dfd8'); gr.addColorStop(1, '#fbfaf7');
    ctx.fillStyle = gr; ctx.fill();
    // シャボン液（うすい虹色のつや）
    const liq = this.ellipse(0.009, this.R * 0.72);
    pl(liq);
    ctx.fillStyle = 'rgba(205,225,235,0.55)'; ctx.fill();
    ctx.save(); pl(liq); ctx.clip();
    const t = this.t;
    for (let i = 0; i < 4; i++) {
      const hx = c.x + Math.sin(t * 0.3 + i * 1.7) * this.R * c.k * 0.35, hy = c.y + Math.cos(t * 0.25 + i) * this.R * c.k * 0.08;
      const rg = ctx.createRadialGradient(hx, hy, 0, hx, hy, this.R * c.k * 0.4);
      const hue = ['255,170,220', '170,255,210', '255,235,150', '160,200,255'][i];
      rg.addColorStop(0, `rgba(${hue},0.35)`); rg.addColorStop(1, `rgba(${hue},0)`);
      ctx.fillStyle = rg; ctx.fillRect(c.x - 300, c.y - 300, 600, 600);
    }
    // 窓の映り込み
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.beginPath(); ctx.ellipse(c.x - this.R * c.k * 0.2, c.y - this.R * c.k * 0.08, this.R * c.k * 0.22, this.R * c.k * 0.05, -0.1, 0, U.TAU); ctx.fill();
    // 波紋
    if (this.ripple > 0) {
      const rr = (1 - this.ripple) * this.R * 0.7;
      ctx.strokeStyle = `rgba(255,255,255,${this.ripple * 0.8})`; ctx.lineWidth = 1.2;
      const rp = this.ellipse(0.0095, rr);
      pl(rp); ctx.stroke();
    }
    ctx.restore();
    pl(outer); ctx.strokeStyle = 'rgba(160,150,140,0.5)'; ctx.lineWidth = 1; ctx.stroke();
  };

  function Bottle(x, z) { this.kind = 'bottle'; this.pos = { x, z }; this.t = 0; }
  Bottle.prototype.update = function (dt) { this.t += dt; };
  Bottle.prototype.depth = function () { return P(this.pos.x, 0.05, this.pos.z).d; };
  Bottle.prototype.contact = function (ctx) {
    const p = P(this.pos.x, 0, this.pos.z);
    ctx.fillStyle = 'rgba(40,25,10,0.3)';
    ctx.beginPath(); ctx.ellipse(p.x, p.y, 0.03 * p.k, 0.03 * p.k * 0.3, 0, 0, U.TAU); ctx.fill();
  };
  Bottle.prototype.shadow = function (g) {
    const pts = [];
    for (const y of [0, 0.10, 0.125]) for (let i = 0; i < 12; i++) {
      const a = (i / 12) * U.TAU, r = y > 0.11 ? 0.012 : 0.027;
      const s = SC.shadowOnTable({ x: this.pos.x + Math.cos(a) * r, y, z: this.pos.z + Math.sin(a) * r });
      pts.push(P(s.x, 0, s.z));
    }
    const hull = convexHull(pts);
    const k = P(this.pos.x, 0, this.pos.z).k;
    U.blurFill(g, (gg) => { hull.forEach((q, i) => (i ? gg.lineTo(q.x, q.y) : gg.moveTo(q.x, q.y))); gg.closePath(); }, 'rgba(0,0,0,0.6)', 0.01 * k);
  };
  Bottle.prototype.draw = function (ctx) {
    const x = this.pos.x, z = this.pos.z;
    const b = P(x, 0, z), t1 = P(x, 0.095, z), t2 = P(x, 0.108, z), cap = P(x, 0.128, z);
    const r = 0.027 * b.k;
    // 本体（半透明の水色プラスチック）
    ctx.fillStyle = 'rgba(120,190,225,0.85)';
    ctx.beginPath();
    ctx.moveTo(b.x - r, b.y);
    ctx.lineTo(t1.x - r, t1.y);
    ctx.quadraticCurveTo(t1.x - r, t2.y, t2.x - r * 0.45, t2.y);
    ctx.lineTo(t2.x + r * 0.45, t2.y);
    ctx.quadraticCurveTo(t1.x + r, t2.y, t1.x + r, t1.y);
    ctx.lineTo(b.x + r, b.y);
    ctx.ellipse(b.x, b.y, r, r * 0.28, 0, 0, Math.PI);
    ctx.closePath(); ctx.fill();
    // 中の液
    const lq = P(x, 0.07, z);
    ctx.fillStyle = 'rgba(200,235,250,0.35)';
    ctx.fillRect(b.x - r * 0.9, lq.y, r * 1.8, b.y - lq.y);
    // 陰影
    const sg = ctx.createLinearGradient(b.x - r, 0, b.x + r, 0);
    sg.addColorStop(0, 'rgba(255,255,255,0.35)'); sg.addColorStop(0.25, 'rgba(255,255,255,0.05)'); sg.addColorStop(0.7, 'rgba(0,40,80,0.10)'); sg.addColorStop(1, 'rgba(0,40,80,0.35)');
    ctx.fillStyle = sg; ctx.fillRect(b.x - r, t2.y, r * 2, b.y - t2.y);
    // シャボン玉の絵（丸だけ）
    for (const [dx, dy, rr] of [[-0.3, 0.45, 0.32], [0.25, 0.6, 0.22], [0.05, 0.28, 0.16]]) {
      const cx = b.x + dx * r * 2 * 0.5, cy = U.lerp(t1.y, b.y, dy);
      ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = Math.max(1, r * 0.06);
      ctx.beginPath(); ctx.arc(cx, cy, rr * r, 0, U.TAU); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.fill();
    }
    // ふた（ピンク）
    const cr = r * 0.55;
    ctx.fillStyle = '#ef8fb0';
    ctx.fillRect(t2.x - cr, cap.y, cr * 2, t2.y - cap.y + 1);
    ctx.beginPath(); ctx.ellipse(cap.x, cap.y, cr, cr * 0.3, 0, 0, U.TAU); ctx.fillStyle = '#f7b5cb'; ctx.fill();
    ctx.fillStyle = 'rgba(120,30,60,0.25)'; ctx.fillRect(t2.x + cr * 0.4, cap.y, cr * 0.6, t2.y - cap.y);
  };

  TH.Dandelion = Dandelion;
  TH.Cup = Cup;
  TH.Dish = Dish;
  TH.Bottle = Bottle;
  TH.CUP = { RT, RB, CH };
  A.TH = TH;
})(window.A);
