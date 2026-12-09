'use strict';
// ---- 友だち（描画） ----
Kid.prototype.drawShadow = function (ctx) {
  const S = this.S;
  const baseY = this.state === 'play' ? this.y + 4 : this.y;
  if (this.state === 'play' && this.sink > 30) return;
  const lit = G.lit(this.y);
  const j = 1 - Math.min(0.55, this.jump / 160);
  ctx.save();
  ctx.translate(this.x, baseY);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 62 * S * j);
  g.addColorStop(0, `rgba(30,32,40,${0.36 - lit * 0.08})`); g.addColorStop(1, 'rgba(30,32,40,0)');
  ctx.fillStyle = g;
  ctx.save(); ctx.scale(1, 0.24); ctx.beginPath(); ctx.arc(0, 0, 62 * S * j, 0, Math.PI * 2); ctx.fill(); ctx.restore();
  if (lit > 0.02) {
    ctx.scale(S, S);
    ctx.transform(1, 0, -0.42, 0.3, 0, 0);
    ctx.translate(0, -this.jump / S);
    ctx.fillStyle = `rgba(36,42,60,${0.24 * lit})`;
    ctx.beginPath();
    ctx.rect(-32, -168, 64, 166);
    ctx.rect(-50, -300, 100, 140);
    ctx.ellipse(0, -342, 47, 50, 0, 0, Math.PI * 2);
    if (this.armsUp < 0.3) { ctx.rect(-72, -290, 22, 118); ctx.rect(50, -290, 22, 118); }
    ctx.fill();
  }
  ctx.restore();
};

Kid.prototype.drawGloss = function (ctx, part, x0, y0, y1) {
  const a = 0.22 * this.shine + 0.18 * this.wet;
  if (a > 0.02) {
    ctx.strokeStyle = `rgba(255,255,255,${a})`;
    ctx.lineWidth = 2.6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x0 + 0.6, y1); ctx.stroke();
  }
  if (this.wet > 0.05) {
    for (const b of this.beads) {
      if (b.part !== part) continue;
      ctx.fillStyle = `rgba(210,235,250,${0.45 * this.wet})`;
      ctx.beginPath(); ctx.arc(b.x, b.y, b.s, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = `rgba(255,255,255,${0.9 * this.wet})`;
      ctx.beginPath(); ctx.arc(b.x - b.s * 0.35, b.y - b.s * 0.35, b.s * 0.38, 0, Math.PI * 2); ctx.fill();
    }
  }
};

Kid.prototype.drawLeg = function (ctx, part, x, ang, skin) {
  ctx.save();
  ctx.translate(x, -165); ctx.rotate(ang);
  ctx.beginPath();
  ctx.moveTo(-12.5, -8);
  ctx.bezierCurveTo(-14.5, 40, -12, 84, -10.5, 108);
  ctx.bezierCurveTo(-10, 126, -8.6, 140, -8, 151);
  ctx.lineTo(8, 151);
  ctx.bezierCurveTo(8.6, 140, 10, 126, 10.5, 108);
  ctx.bezierCurveTo(12, 84, 14.5, 40, 12.5, -8);
  ctx.closePath();
  ctx.fillStyle = U.limbGrad(ctx, -14, 14, skin);
  ctx.fill();
  const kg = ctx.createRadialGradient(-2, 104, 0, -2, 104, 9);
  kg.addColorStop(0, U.rgba(skin, 0.5, 1.08)); kg.addColorStop(1, U.rgba(skin, 0, 1.08));
  ctx.fillStyle = kg; ctx.fillRect(-11, 95, 18, 18);
  // 足（はだし）
  const fx = x < 0 ? -3 : 3;
  const fg = ctx.createRadialGradient(fx - 4, 153, 1, fx, 158, 16);
  fg.addColorStop(0, U.rgba(skin, 1, 1.08)); fg.addColorStop(1, U.rgba(skin, 1, 0.82));
  ctx.fillStyle = fg;
  ctx.beginPath(); ctx.ellipse(fx, 158, 14.5, 8.5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = U.rgba(skin, 1, 0.92);
  for (let i = 0; i < 4; i++) {
    ctx.beginPath(); ctx.ellipse(fx - 8 + i * 5.2 * (x < 0 ? 1 : 1), 164, 2.6, 2.2, 0, 0, Math.PI * 2); ctx.fill();
  }
  this.dirt.draw(ctx, part);
  this.drawGloss(ctx, part, -6, 6, 138);
  ctx.restore();
};

Kid.prototype.drawBottom = function (ctx, pants) {
  const L = this.L;
  if (L.bottom === 'skirt') {
    ctx.beginPath();
    ctx.moveTo(-40, -216); ctx.lineTo(40, -216);
    ctx.bezierCurveTo(52, -184, 62, -152, 66, -134);
    const n = 6;
    for (let i = 0; i < n; i++) {
      const xa = 66 - (132 / n) * i, xb = 66 - (132 / n) * (i + 1);
      ctx.quadraticCurveTo((xa + xb) / 2, -124 + Math.sin(G.t * 2 + i) * 1.5, xb, -134);
    }
    ctx.bezierCurveTo(-62, -152, -52, -184, -40, -216);
    ctx.closePath();
    ctx.fillStyle = U.limbGrad(ctx, -66, 66, pants);
    ctx.fill();
    ctx.save(); ctx.clip();
    this.drawPattern(ctx, -70, -220, 140, 100);
    ctx.strokeStyle = U.rgba(pants, 0.5, 0.78); ctx.lineWidth = 2;
    for (const fx of [-34, -10, 16, 40]) {
      ctx.beginPath(); ctx.moveTo(fx * 0.6, -205); ctx.quadraticCurveTo(fx * 0.9, -170, fx * 1.1, -132); ctx.stroke();
    }
    ctx.restore();
  } else {
    ctx.beginPath();
    ctx.moveTo(-45, -216); ctx.lineTo(45, -216);
    ctx.lineTo(48, -148); ctx.quadraticCurveTo(27, -142, 3, -148);
    ctx.lineTo(0, -168); ctx.lineTo(-3, -148);
    ctx.quadraticCurveTo(-27, -142, -48, -148); ctx.closePath();
    ctx.fillStyle = U.limbGrad(ctx, -48, 48, pants);
    ctx.fill();
    ctx.strokeStyle = U.rgba(pants, 0.7, 0.72); ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-47, -156); ctx.quadraticCurveTo(-26, -150, -4, -156);
    ctx.moveTo(47, -156); ctx.quadraticCurveTo(26, -150, 4, -156);
    ctx.moveTo(0, -200); ctx.lineTo(0, -168);
    ctx.stroke();
  }
};

Kid.prototype.drawPattern = function (ctx, x, y, w, h) {
  const L = this.L;
  if (L.pattern === 'stripe') {
    ctx.fillStyle = U.rgba(U.mix(L.stripe, SAND, this.grime * 0.3));
    for (let sy = y; sy < y + h; sy += 16) ctx.fillRect(x, sy, w, 7);
  } else if (L.pattern === 'dots') {
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (let sy = y + 6, r = 0; sy < y + h; sy += 17, r++) {
      for (let sx = x + (r % 2 ? 8 : 0); sx < x + w; sx += 17) {
        ctx.beginPath(); ctx.arc(sx, sy, 3.4, 0, Math.PI * 2); ctx.fill();
      }
    }
  }
};

Kid.prototype.drawTorso = function (ctx, shirt, breathe) {
  const w = 48 + breathe * 0.4;
  ctx.beginPath();
  ctx.moveTo(-25, -299);
  ctx.quadraticCurveTo(0, -287, 25, -299);
  ctx.quadraticCurveTo(44, -297, 50, -284);
  ctx.lineTo(w, -206);
  ctx.quadraticCurveTo(0, -199, -w, -206);
  ctx.lineTo(-50, -284);
  ctx.quadraticCurveTo(-44, -297, -25, -299);
  ctx.closePath();
  ctx.fillStyle = U.limbGrad(ctx, -50, 50, shirt);
  ctx.fill();
  ctx.save(); ctx.clip();
  this.drawPattern(ctx, -56, -300, 112, 100);
  // 腕のかげ
  ctx.fillStyle = 'rgba(40,30,30,0.10)';
  ctx.fillRect(-52, -290, 10, 90); ctx.fillRect(42, -290, 10, 90);
  ctx.restore();
  ctx.strokeStyle = U.rgba(shirt, 0.9, 0.78); ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(-24, -297); ctx.quadraticCurveTo(0, -285, 24, -297); ctx.stroke();
};

Kid.prototype.drawArm = function (ctx, part, px, py, ang, skin, shirt, side) {
  ctx.save();
  ctx.translate(px, py); ctx.rotate(ang);
  ctx.beginPath();
  ctx.moveTo(-8.5, 8); ctx.bezierCurveTo(-9.8, 40, -8.2, 74, -7, 100);
  ctx.lineTo(7, 100); ctx.bezierCurveTo(8.2, 74, 9.8, 40, 8.5, 8); ctx.closePath();
  ctx.fillStyle = U.limbGrad(ctx, -10, 10, skin);
  ctx.fill();
  const hg = ctx.createRadialGradient(-3, 104, 1, 0, 108, 13);
  hg.addColorStop(0, U.rgba(skin, 1, 1.07)); hg.addColorStop(1, U.rgba(skin, 1, 0.84));
  ctx.fillStyle = hg;
  ctx.beginPath(); ctx.ellipse(0, 108, 10, 11.5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(side * 7.5, 102, 3.6, 6, side * 0.5, 0, Math.PI * 2); ctx.fill();
  if (this.state === 'play' && part === 'armR') {
    // スコップ
    ctx.fillStyle = '#e0a816'; ctx.fillRect(-2.5, 108, 5, 26);
    ctx.fillStyle = '#f6c62c'; ctx.beginPath(); ctx.ellipse(0, 142, 8, 12, 0, 0, Math.PI * 2); ctx.fill();
  }
  // そで
  ctx.beginPath();
  ctx.moveTo(-13, -8); ctx.quadraticCurveTo(0, -16, 13, -8);
  ctx.lineTo(15.5, 36); ctx.quadraticCurveTo(0, 41, -15.5, 36); ctx.closePath();
  ctx.fillStyle = U.limbGrad(ctx, -16, 16, shirt);
  ctx.fill();
  ctx.save(); ctx.clip(); this.drawPattern(ctx, -18, -20, 36, 62); ctx.restore();
  ctx.strokeStyle = U.rgba(shirt, 0.8, 0.78); ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-15, 35); ctx.quadraticCurveTo(0, 40, 15, 35); ctx.stroke();
  this.dirt.draw(ctx, part);
  this.drawGloss(ctx, part, -4, 46, 96);
  ctx.restore();
};

Kid.prototype.drawHairBack = function (ctx, hair) {
  const L = this.L, t = G.t;
  if (L.style === 'twin') {
    for (const s of [-1, 1]) {
      ctx.save();
      ctx.translate(s * 44, -362);
      ctx.rotate(-s * (0.62 + Math.sin(t * 2.2 + this.id + s) * 0.07) + U.clamp(this.jv * 0.0004, -0.3, 0.3) * s);
      const g = ctx.createLinearGradient(-12, 0, 12, 0);
      g.addColorStop(0, U.rgba(hair, 1, 1.35)); g.addColorStop(1, U.rgba(hair, 1, 0.85));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(0, -4); ctx.bezierCurveTo(16, 16, 12, 44, 0, 56); ctx.bezierCurveTo(-12, 44, -16, 16, 0, -4);
      ctx.fill();
      ctx.fillStyle = U.rgba(L.tie);
      ctx.beginPath(); ctx.arc(0, 2, 6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.6)';
      ctx.beginPath(); ctx.arc(-2, 0, 2, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  } else if (L.style === 'bob') {
    const g = ctx.createLinearGradient(-54, 0, 54, 0);
    g.addColorStop(0, U.rgba(hair, 1, 1.25)); g.addColorStop(1, U.rgba(hair, 1, 0.82));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-54, -344);
    ctx.bezierCurveTo(-60, -410, 60, -410, 54, -344);
    ctx.bezierCurveTo(56, -320, 56, -306, 46, -298);
    ctx.lineTo(-46, -298);
    ctx.bezierCurveTo(-56, -306, -56, -320, -54, -344);
    ctx.fill();
  }
};

Kid.prototype.drawFace = function (ctx, skin, hair) {
  const ex = 16, ey = -340;
  const lx = this.lookX * 2.6, ly = this.lookY * 2.6;
  const squint = this.giggle > 0.42 || this.armsUp > 0.45 || (this.state === 'clean' && this.jump > 6);
  ctx.lineCap = 'round';
  if (squint) {
    ctx.strokeStyle = '#2b1d16'; ctx.lineWidth = 3.2;
    for (const s of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(s * ex - 6.5, ey + 2); ctx.quadraticCurveTo(s * ex, ey - 7, s * ex + 6.5, ey + 2); ctx.stroke();
    }
  } else {
    const open = Math.max(0.1, 1 - this.blink);
    for (const s of [-1, 1]) {
      ctx.fillStyle = '#2b1d16';
      ctx.beginPath(); ctx.ellipse(s * ex + lx, ey + ly, 5.4, 7 * open, 0, 0, Math.PI * 2); ctx.fill();
      if (open > 0.5) {
        ctx.fillStyle = '#fff';
        ctx.beginPath(); ctx.arc(s * ex + lx - 1.8, ey + ly - 2.6, 2, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(s * ex + lx + 1.6, ey + ly + 2.2, 0.9, 0, Math.PI * 2); ctx.fill();
      }
    }
  }
  // まゆ
  const up = this.giggle * 3 + (this.lookY < -0.5 ? 2 : 0);
  ctx.strokeStyle = U.rgba(hair, 0.8); ctx.lineWidth = 2.4;
  for (const s of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(s * ex - 6, -354 - up); ctx.quadraticCurveTo(s * ex, -358 - up, s * ex + 6, -354 - up); ctx.stroke();
  }
  // はな
  ctx.strokeStyle = U.rgba(skin, 0.7, 0.76); ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.arc(0, -330, 3, 0.4, Math.PI - 0.4); ctx.stroke();
  // くち
  const open = Math.max(this.giggle * 0.95, this.happy > 0.7 ? 0.45 + (this.jump > 3 ? 0.3 : 0) : 0, this.lookY < -0.6 ? 0.4 : 0);
  if (open < 0.28) {
    ctx.strokeStyle = '#8a3b32'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(-8, -317); ctx.quadraticCurveTo(0, -310, 8, -317); ctx.stroke();
  } else {
    const w = 7 + open * 5, h = 4 + open * 9, y0 = -319;
    ctx.beginPath();
    ctx.moveTo(-w, y0); ctx.quadraticCurveTo(0, y0 + 1.5, w, y0);
    ctx.quadraticCurveTo(w * 0.8, y0 + h, 0, y0 + h); ctx.quadraticCurveTo(-w * 0.8, y0 + h, -w, y0);
    ctx.closePath();
    ctx.fillStyle = '#8c2f2a'; ctx.fill();
    ctx.save(); ctx.clip();
    ctx.fillStyle = '#ec7a78'; ctx.beginPath(); ctx.ellipse(0, y0 + h, w * 0.62, h * 0.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fbfaf6'; ctx.fillRect(-w * 0.7, y0 - 1, w * 1.4, 2.6);
    ctx.restore();
  }
};

Kid.prototype.drawHairFront = function (ctx, hair) {
  const L = this.L;
  const g = ctx.createLinearGradient(0, -396, 0, -330);
  g.addColorStop(0, U.rgba(hair, 1, 1.3)); g.addColorStop(1, U.rgba(hair, 1, 0.9));
  ctx.fillStyle = g;
  ctx.beginPath();
  if (this.back) {
    ctx.ellipse(0, -348, 47, 49, 0, 0, Math.PI * 2);
    if (L.style === 'bob') { ctx.moveTo(-54, -344); ctx.rect(-54, -344, 108, 46); }
    ctx.fill();
  } else {
    ctx.moveTo(-46, -328);
    ctx.bezierCurveTo(-53, -374, -30, -396, 0, -396);
    ctx.bezierCurveTo(30, -396, 53, -374, 46, -328);
    if (L.style === 'bob') {
      ctx.lineTo(42, -350);
      for (let i = 0; i <= 8; i++) ctx.lineTo(42 - i * 10.5, -352 + (i % 2) * 3);
      ctx.lineTo(-46, -328);
    } else if (L.style === 'twin') {
      ctx.quadraticCurveTo(40, -352, 22, -354);
      ctx.quadraticCurveTo(14, -350, 6, -358);
      ctx.quadraticCurveTo(-6, -348, -16, -356);
      ctx.quadraticCurveTo(-30, -352, -40, -340);
      ctx.lineTo(-46, -328);
    } else {
      ctx.lineTo(42, -344);
      for (let i = 0; i <= 7; i++) ctx.quadraticCurveTo(38 - i * 11, -364 + (i % 2) * 4, 32 - i * 11, -358 + (i % 2) * 2);
      ctx.lineTo(-42, -344);
      ctx.lineTo(-46, -328);
    }
    ctx.fill();
    if (L.style === 'spiky') {
      ctx.beginPath();
      for (let i = 0; i < 5; i++) {
        const bx = -30 + i * 15;
        ctx.moveTo(bx - 9, -388); ctx.lineTo(bx + 2, -404 - (i % 2) * 5); ctx.lineTo(bx + 9, -386);
      }
      ctx.fill();
    }
  }
  if (L.style === 'twin') {
    ctx.fillStyle = U.rgba(L.tie);
    for (const s of [-1, 1]) { ctx.beginPath(); ctx.arc(s * 44, -362, 5, 0, Math.PI * 2); ctx.fill(); }
  }
  // 天使の輪（きれいになると強く光る）
  const a = 0.12 + 0.4 * this.shine + 0.18 * this.wet;
  ctx.strokeStyle = `rgba(255,255,255,${a})`; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(-4, -360, 30, Math.PI * 1.13, Math.PI * 1.55); ctx.stroke();
};

Kid.prototype.drawHead = function (ctx, skin, hair) {
  ctx.save();
  ctx.translate(0, -300); ctx.rotate(this.tilt); ctx.translate(0, 300);
  ctx.fillStyle = U.rgba(skin, 1, 0.9);
  ctx.fillRect(-10, -314, 20, 22);
  ctx.fillStyle = 'rgba(60,30,20,0.16)';
  ctx.beginPath(); ctx.ellipse(0, -300, 12, 5, 0, 0, Math.PI * 2); ctx.fill();
  for (const s of [-1, 1]) {
    ctx.fillStyle = U.rgba(skin, 1, 0.94);
    ctx.beginPath(); ctx.ellipse(s * 43, -336, 8, 11, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = U.rgba(skin, 0.6, 0.78); ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(s * 43, -336, 4.5, s > 0 ? -1.2 : Math.PI - 1.9 + 0.7, s > 0 ? 1.2 : Math.PI + 1.2); ctx.stroke();
  }
  const fg = ctx.createRadialGradient(-14, -358, 6, 0, -342, 54);
  fg.addColorStop(0, U.rgba(skin, 1, 1.08)); fg.addColorStop(0.7, U.rgba(skin)); fg.addColorStop(1, U.rgba(skin, 1, 0.86));
  ctx.fillStyle = fg;
  ctx.beginPath(); ctx.ellipse(0, -342, 44, 46, 0, 0, Math.PI * 2); ctx.fill();
  if (!this.back) {
    for (const s of [-1, 1]) {
      const cg = ctx.createRadialGradient(s * 25, -322, 0, s * 25, -322, 13);
      cg.addColorStop(0, `rgba(255,120,120,${0.32 + this.happy * 0.12})`); cg.addColorStop(1, 'rgba(255,120,120,0)');
      ctx.fillStyle = cg; ctx.beginPath(); ctx.arc(s * 25, -322, 13, 0, Math.PI * 2); ctx.fill();
    }
    this.drawFace(ctx, skin, hair);
    this.dirt.draw(ctx, 'head');
    if (this.shine > 0.05) {
      ctx.fillStyle = `rgba(255,255,255,${0.35 * this.shine})`;
      ctx.beginPath(); ctx.ellipse(-26, -330, 4, 2.5, -0.4, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(-18, -376, 6, 3, -0.3, 0, Math.PI * 2); ctx.fill();
    }
  }
  this.drawHairFront(ctx, hair);
  ctx.restore();
};

Kid.prototype.draw = function (ctx) {
  const L = this.L, S = this.S, g = this.grime, t = G.t;
  ctx.save();
  ctx.translate(this.x, this.drawY);
  ctx.scale(S, S);
  ctx.rotate(Math.sin(t * 0.8 + this.id * 2) * 0.012 * (1 - this.walking));
  const skin = U.mix(L.skin, SAND, g * 0.22);
  const shirt = U.mix(L.shirt, SAND, g * 0.36);
  const pants = U.mix(L.pants, SAND, g * 0.36);
  const hair = U.mix(L.hair, [18, 14, 12], this.wet * 0.35);
  const walkS = Math.sin(this.walkPh) * this.walking;
  const gig = this.giggle;
  let aL = 0.09 + Math.sin(t * 1.1 + this.id) * 0.025 + gig * 0.5 + walkS * 0.22;
  let aR = 0.09 + Math.sin(t * 1.1 + this.id + 1) * 0.025 + gig * 0.5 - walkS * 0.22;
  aL = U.lerp(aL, 2.7, Math.min(1, this.armsUp * 1.4));
  aR = U.lerp(aR, 2.7, Math.min(1, this.armsUp * 1.4));
  if (this.wave > 0) aR = U.lerp(aR, 2.45 + Math.sin(t * 12) * 0.35, U.clamp(this.wave * 2, 0, 1));
  if (this.state === 'play') aR = 0.55 + Math.sin(t * 5 + this.id * 1.3) * 0.45;
  if (this.state === 'dirty' && Math.sin(G.t * 0.5 + this.id * 3) > 0.85) aL = 0.9; // 手の砂を見る
  const lL = walkS * 0.22, lR = -walkS * 0.22;
  const bob = Math.abs(Math.sin(this.walkPh)) * 6 * this.walking;
  const shoulder = gig * 6;
  ctx.translate(0, -bob);

  this.drawHairBack(ctx, hair);
  this.drawLeg(ctx, 'legL', -17, lL, skin);
  this.drawLeg(ctx, 'legR', 17, lR, skin);
  if (L.bottom === 'skirt') {
    this.drawTorso(ctx, shirt, Math.sin(this.breath));
    this.drawBottom(ctx, pants);
  } else {
    this.drawBottom(ctx, pants);
    this.drawTorso(ctx, shirt, Math.sin(this.breath));
  }
  this.dirt.draw(ctx, 'body');
  this.drawArm(ctx, 'armL', -46, -283 - shoulder, aL, skin, shirt, 1);
  this.drawArm(ctx, 'armR', 46, -283 - shoulder, -aR, skin, shirt, -1);
  this.drawHead(ctx, skin, hair);
  W.drawKidParticles(ctx, this);
  ctx.restore();
};
