'use strict';
// ---- 女の子の描画 ----
// 前髪（左→右の点列。y が大きいほど下＝毛先）。m=+1 用、m=-1 では左右反転。
const BANGS = {
  messy:    [[-94, 18], [-86, -6], [-74, -30], [-64, -8], [-50, -40], [-36, -20], [-24, -46], [-8, -12], [6, -40], [20, -22], [34, -46], [50, -10], [62, -36], [76, -16], [86, -32], [92, 0], [94, 18]],
  straight: [[-92, 16], [-84, -8], [-72, -34], [-60, -18], [-46, -35], [-32, -19], [-17, -36], [-2, -20], [13, -36], [28, -19], [43, -35], [57, -18], [70, -33], [84, -6], [92, 16]],
  pony:     [[-92, 10], [-84, -16], [-70, -44], [-52, -26], [-34, -48], [-12, -28], [8, -48], [30, -24], [52, -42], [70, -14], [82, -28], [90, 0], [92, 14]],
  twin:     [[-92, 14], [-82, -10], [-70, -34], [-56, -17], [-42, -36], [-26, -19], [-12, -37], [4, -18], [20, -36], [36, -18], [50, -35], [64, -16], [74, -32], [84, -8], [92, 14]],
  bun:      [[-90, 6], [-80, -24], [-64, -46], [-48, -32], [-30, -50], [-12, -33], [6, -50], [24, -33], [42, -50], [58, -31], [72, -44], [82, -22], [90, 6]],
  braid:    [[-92, 12], [-84, -14], [-72, -42], [-58, -25], [-40, -44], [-22, -25], [-4, -42], [14, -21], [34, -38], [52, -16], [66, -30], [80, -6], [92, 14]],
  bob:      [[-92, 16], [-86, -4], [-74, -20], [-60, -8], [-44, -26], [-24, -12], [-6, -32], [14, -22], [30, -44], [50, -34], [66, -52], [80, -30], [90, -6], [92, 16]],
};
function bangsFor(style, m) {
  const b = BANGS[style];
  return m > 0 ? b : b.map(([x, y]) => [-x, y]).reverse();
}
function capPath(ctx, bangs) {
  const first = bangs[0], last = bangs[bangs.length - 1];
  ctx.beginPath();
  ctx.moveTo(last[0], last[1]);
  ctx.bezierCurveTo(106, -62, 62, -120, 0, -120);
  ctx.bezierCurveTo(-62, -120, -106, -62, first[0], first[1]);
  for (let i = 1; i < bangs.length; i++) {
    const A = bangs[i - 1], B = bangs[i];
    let cx, cy;
    if (B[1] > A[1]) { cx = A[0] + (B[0] - A[0]) * 0.85; cy = A[1] + (B[1] - A[1]) * 0.25; }
    else { cx = A[0] + (B[0] - A[0]) * 0.15; cy = A[1] + (B[1] - A[1]) * 0.75; }
    ctx.quadraticCurveTo(cx, cy, B[0], B[1]);
  }
  ctx.closePath();
}
function facePath(ctx) {
  ctx.beginPath();
  ctx.moveTo(0, -90);
  ctx.bezierCurveTo(52, -90, 88, -52, 88, 4);
  ctx.bezierCurveTo(88, 58, 60, 93, 0, 93);
  ctx.bezierCurveTo(-60, 93, -88, 58, -88, 4);
  ctx.bezierCurveTo(-88, -52, -52, -90, 0, -90);
  ctx.closePath();
}
// 後ろ髪（頭ローカル）
function backHairPts(style, sway) {
  const S = (pts) => pts.map(([x, y]) => ({ x: x + sway * Math.max(0, y) / 240, y }));
  switch (style) {
    case 'messy': return S([[0, -114], [70, -104], [114, -52], [126, 10], [140, 70], [156, 112], [136, 150], [152, 198], [116, 214], [122, 250], [72, 236], [32, 258], [0, 242], [-32, 258], [-72, 236], [-122, 250], [-116, 214], [-152, 198], [-136, 150], [-156, 112], [-140, 70], [-126, 10], [-114, -52], [-70, -104]]);
    case 'straight': return S([[0, -112], [80, -98], [114, -40], [120, 40], [124, 120], [126, 190], [120, 240], [96, 256], [60, 250], [20, 258], [-20, 258], [-60, 250], [-96, 256], [-120, 240], [-126, 190], [-124, 120], [-120, 40], [-114, -40], [-80, -98]]);
    case 'bob': return S([[0, -112], [80, -98], [112, -40], [118, 20], [120, 62], [108, 90], [80, 100], [40, 94], [0, 98], [-40, 94], [-80, 100], [-108, 90], [-120, 62], [-118, 20], [-112, -40], [-80, -98]]);
    default: return S([[0, -112], [70, -100], [98, -50], [100, 10], [92, 60], [60, 84], [0, 90], [-60, 84], [-92, 60], [-100, 10], [-98, -50], [-70, -100]]);
  }
}
// もみあげ・横の髪（s=+1 の形。s=-1 は反転）
function sideLock(style, s, m) {
  if (style === 'messy' || style === 'straight') return [[96, -24], [110, 60], [98, 150], [80, 60], [74, -16]];
  if (style === 'bob') return [[98, -24], [112, 40], [102, 94], [82, 50], [76, -12]];
  if (style === 'braid' && s === m) return [[96, -24], [104, 16], [84, 48], [74, 20], [74, -14]];
  return [[94, -20], [99, 28], [88, 72], [79, 26], [76, -14]];
}

Girl.prototype.hairGrad = function (ctx, y0, y1) {
  const h = this.hair, g = ctx.createLinearGradient(0, y0, 0, y1);
  g.addColorStop(0, h.light); g.addColorStop(0.3, h.base); g.addColorStop(1, h.dark);
  return g;
};
Girl.prototype.withHead = function (ctx, fn) {
  ctx.save();
  ctx.translate(this.hx, this.hy); ctx.rotate(this.rot); ctx.scale(this.sc, this.sc);
  fn();
  ctx.restore();
};

// 後ろ髪・うしろの房・首・からだ
Girl.prototype.drawBack = function (ctx, t) {
  const h = this.hair;
  const sway = Math.sin(this.T * 0.9) * 4 + (this.hx - this.x) * 0.4;
  this.withHead(ctx, () => {
    const pts = backHairPts(this.style, sway);
    ctx.beginPath(); smoothPath(ctx, pts, true);
    ctx.fillStyle = this.hairGrad(ctx, -110, 260); ctx.fill();
    ctx.save(); ctx.clip();
    ctx.lineWidth = 2.2;
    for (let i = -7; i <= 7; i++) {
      const x0 = i * 17;
      ctx.strokeStyle = i % 2 ? rgba(h.dk2 || '#000000', 0.22) : rgba('#ffffff', 0.07);
      ctx.beginPath(); ctx.moveTo(x0 * 0.4, -100);
      ctx.quadraticCurveTo(x0 * 1.35, 60, x0 * 1.15 + sway, 260); ctx.stroke();
    }
    ctx.restore();
  });
  for (const c of this.chains) if (c.kind === 'pony') this.drawTail(ctx, c);
  this.drawBody(ctx);
};

Girl.prototype.drawBody = function (ctx) {
  const x = this.x, sy = this.sy, cl = this.cloth, sk = this.skin;
  // 首
  const nk = ctx.createLinearGradient(0, this.hy + 50, 0, sy + 20);
  nk.addColorStop(0, shade(sk.base, -0.28)); nk.addColorStop(0.5, shade(sk.base, -0.1)); nk.addColorStop(1, sk.base);
  ctx.fillStyle = nk;
  ctx.beginPath();
  ctx.moveTo(this.hx - 22, this.hy + 60); ctx.lineTo(this.hx + 22, this.hy + 60);
  ctx.lineTo(x + 25, sy + 16); ctx.lineTo(x - 25, sy + 16); ctx.closePath(); ctx.fill();
  // 胴
  ctx.beginPath();
  ctx.moveTo(x - 34, sy);
  ctx.quadraticCurveTo(x - 82, sy + 2, x - 114, sy + 26);
  ctx.quadraticCurveTo(x - 142, sy + 52, x - 144, sy + 124);
  ctx.lineTo(x - 152, 820); ctx.lineTo(x + 152, 820);
  ctx.lineTo(x + 144, sy + 124);
  ctx.quadraticCurveTo(x + 142, sy + 52, x + 114, sy + 26);
  ctx.quadraticCurveTo(x + 82, sy + 2, x + 34, sy);
  ctx.quadraticCurveTo(x, sy + 16, x - 34, sy);
  ctx.closePath();
  const g = ctx.createLinearGradient(x - 150, 0, x + 150, 0);
  g.addColorStop(0, cl.dark); g.addColorStop(0.25, cl.main); g.addColorStop(0.55, cl.light); g.addColorStop(0.8, cl.main); g.addColorStop(1, cl.dark);
  ctx.fillStyle = g; ctx.fill();
  ctx.save(); ctx.clip();
  if (cl.kind === 'cardigan') {
    // 編み目
    ctx.strokeStyle = rgba('#5a1a30', 0.09); ctx.lineWidth = 3;
    for (let xx = x - 150; xx < x + 150; xx += 9) { ctx.beginPath(); ctx.moveTo(xx, sy); ctx.lineTo(xx + (xx - x) * 0.08, 820); ctx.stroke(); }
    // 中の白いシャツ
    const tg = ctx.createLinearGradient(0, sy, 0, sy + 160);
    tg.addColorStop(0, '#f4f1ee'); tg.addColorStop(1, '#ddd6d2');
    ctx.fillStyle = tg;
    ctx.beginPath();
    ctx.moveTo(x - 40, sy - 2); ctx.lineTo(x - 16, sy + 200); ctx.lineTo(x + 16, sy + 200); ctx.lineTo(x + 40, sy - 2);
    ctx.quadraticCurveTo(x, sy + 14, x - 40, sy - 2); ctx.fill();
    ctx.strokeStyle = rgba('#b0a8a4', 0.6); ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(x - 30, sy + 4); ctx.quadraticCurveTo(x, sy + 26, x + 30, sy + 4); ctx.stroke();
    // 前立て
    ctx.strokeStyle = cl.dark; ctx.lineWidth = 7;
    for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(x + s * 42, sy); ctx.lineTo(x + s * 18, sy + 200); ctx.stroke(); }
    for (let i = 0; i < 3; i++) {
      const by = sy + 70 + i * 52, bx = x - 18 - (200 - (by - sy)) * 0.12;
      const bg = ctx.createRadialGradient(bx - 2, by - 2, 0.5, bx, by, 6);
      bg.addColorStop(0, '#ffffff'); bg.addColorStop(1, '#d9c9cf');
      ctx.fillStyle = bg; ctx.beginPath(); ctx.arc(bx, by, 5.5, 0, TAU); ctx.fill();
    }
  } else {
    // ワンピースの丸えり
    ctx.fillStyle = rgba('#1d4a42', 0.2);
    for (const s of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(x, sy + 14);
      ctx.bezierCurveTo(x + s * 12, sy + 50, x + s * 64, sy + 50, x + s * 70, sy + 18);
      ctx.lineTo(x + s * 30, sy + 6); ctx.closePath(); ctx.fill();
    }
    for (const s of [-1, 1]) {
      const cg = ctx.createLinearGradient(0, sy, 0, sy + 44);
      cg.addColorStop(0, '#ffffff'); cg.addColorStop(1, '#e4e6e4');
      ctx.fillStyle = cg;
      ctx.beginPath(); ctx.moveTo(x, sy + 10);
      ctx.bezierCurveTo(x + s * 10, sy + 44, x + s * 62, sy + 44, x + s * 68, sy + 12);
      ctx.quadraticCurveTo(x + s * 44, sy - 6, x + s * 22, sy - 2);
      ctx.quadraticCurveTo(x + s * 10, sy + 6, x, sy + 10); ctx.fill();
      ctx.strokeStyle = rgba('#9aa8a4', 0.6); ctx.lineWidth = 1.5; ctx.stroke();
    }
    // 布のしわ
    ctx.strokeStyle = rgba('#ffffff', 0.12); ctx.lineWidth = 10;
    ctx.beginPath(); ctx.moveTo(x - 60, sy + 80); ctx.quadraticCurveTo(x - 50, sy + 140, x - 62, 820); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x + 54, sy + 90); ctx.quadraticCurveTo(x + 66, sy + 150, x + 56, 820); ctx.stroke();
  }
  // 首元の影
  const sh = ctx.createRadialGradient(x, sy + 4, 4, x, sy + 10, 70);
  sh.addColorStop(0, 'rgba(60,20,20,0.18)'); sh.addColorStop(1, 'rgba(60,20,20,0)');
  ctx.fillStyle = sh; ctx.fillRect(x - 80, sy - 20, 160, 100);
  ctx.restore();
};

Girl.prototype.drawHead = function (ctx, t) {
  const h = this.hair, sk = this.skin, m = this.m, E = EXPR[this.expr];
  const bangs = bangsFor(this.style, m);
  this.withHead(ctx, () => {
    // 耳
    for (const s of [-1, 1]) {
      ctx.fillStyle = shade(sk.base, -0.06);
      ctx.beginPath(); ctx.ellipse(s * 84, 14, 13, 19, s * 0.15, 0, TAU); ctx.fill();
      ctx.fillStyle = rgba('#c0705a', 0.35);
      ctx.beginPath(); ctx.ellipse(s * 86, 15, 6, 10, s * 0.15, 0, TAU); ctx.fill();
    }
    // 顔
    facePath(ctx);
    const fg = ctx.createRadialGradient(-16, -4, 8, 0, 10, 118);
    fg.addColorStop(0, sk.light); fg.addColorStop(0.55, sk.base); fg.addColorStop(1, shade(sk.base, -0.16));
    ctx.fillStyle = fg; ctx.fill();
    ctx.save(); ctx.clip();
    const bs = ctx.createLinearGradient(0, -60, 0, 0);
    bs.addColorStop(0, 'rgba(90,40,30,0.22)'); bs.addColorStop(1, 'rgba(90,40,30,0)');
    ctx.fillStyle = bs; ctx.fillRect(-90, -90, 180, 90);
    ctx.restore();
    // ほっぺ
    if (this.blush > 0.02) {
      for (const s of [-1, 1]) {
        ctx.save(); ctx.translate(s * 52, 40); ctx.scale(1, 0.58);
        const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 24);
        g.addColorStop(0, `rgba(255,105,120,${0.5 * this.blush})`); g.addColorStop(1, 'rgba(255,105,120,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 24, 0, TAU); ctx.fill();
        ctx.restore();
      }
    }
    this.drawFeatures(ctx, E);
    // おだんご（前髪のうしろ）
    if (this.style === 'bun') this.drawBun(ctx);
    // 前髪とてっぺん
    capPath(ctx, bangs);
    ctx.fillStyle = this.hairGrad(ctx, -120, 10); ctx.fill();
    ctx.save(); ctx.clip();
    // 天使の輪（つやの帯）
    ctx.strokeStyle = rgba(h.hl, 0.22); ctx.lineWidth = 16;
    ctx.beginPath(); ctx.ellipse(0, -22, 88, 82, 0, Math.PI * 1.18, Math.PI * 1.82); ctx.stroke();
    ctx.strokeStyle = rgba(h.hl, 0.32); ctx.lineWidth = 6;
    ctx.beginPath(); ctx.ellipse(0, -24, 88, 82, 0, Math.PI * 1.22, Math.PI * 1.78); ctx.stroke();
    // 毛すじ
    ctx.lineWidth = 2;
    const cx = m * 14;
    bangs.forEach(([bx, by], i) => {
      ctx.strokeStyle = i % 2 ? rgba(h.dk2, 0.38) : rgba('#ffffff', 0.08);
      ctx.beginPath(); ctx.moveTo(cx, -118); ctx.quadraticCurveTo(bx * 1.1, -70, bx, by - 4); ctx.stroke();
    });
    ctx.restore();
    // もみあげ
    for (const s of [-1, 1]) {
      const L = sideLock(this.style, s, m).map(([x, y]) => [x * s, y]);
      ctx.beginPath();
      ctx.moveTo(L[0][0], L[0][1]);
      ctx.quadraticCurveTo(L[1][0], L[1][1], L[2][0], L[2][1]);
      ctx.quadraticCurveTo(L[3][0], L[3][1], L[4][0], L[4][1]);
      ctx.closePath();
      ctx.fillStyle = this.hairGrad(ctx, -30, 150); ctx.fill();
      ctx.strokeStyle = rgba(h.dk2, 0.3); ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo((L[0][0] + L[4][0]) / 2, -10); ctx.quadraticCurveTo(L[1][0] * 0.95, L[1][1], L[2][0], L[2][1] - 6); ctx.stroke();
    }
    if (this.style === 'messy') this.drawMessy(ctx);
    // 頭につける髪飾り（房より奥）
    if (this.item >= 0) {
      const it = ITEMS[this.item];
      if (it.kind === 'headband') drawHeadbandArc(ctx, it.c, 0, 4, 96, 108, Math.PI * 1.13, Math.PI * 1.87, 13);
      if (it.kind === 'clips') {
        ctx.save(); ctx.translate(m * 40, -62); ctx.rotate(-m * 0.62); ctx.scale(m * 0.6, 0.6); drawClip(ctx, it.c); ctx.restore();
        ctx.save(); ctx.translate(m * 60, -44); ctx.rotate(-m * 0.72); ctx.scale(m * 0.6, 0.6); drawClip(ctx, it.c); ctx.restore();
      }
      if (it.kind === 'flower') { ctx.save(); ctx.translate(m * 76, -44); ctx.rotate(m * 0.3); ctx.scale(0.62, 0.62); drawFlower(ctx, t); ctx.restore(); }
    }
  });
  // 前にたれる房
  for (const c of this.chains) if (c.kind !== 'pony') this.drawTail(ctx, c);
  if (this.item >= 0) {
    const it = ITEMS[this.item];
    this.withHead(ctx, () => {
      if (it.kind === 'bow') { ctx.save(); ctx.translate(m * 50, -96); ctx.rotate(m * 0.35); ctx.scale(0.74, 0.74); drawBow(ctx, it.c, t, this.lookX); ctx.restore(); }
      if (it.kind === 'scrunchie') for (const s of [-1, 1]) { ctx.save(); ctx.translate(s * 84, -32); ctx.rotate(-s * 1.05); ctx.scale(0.82, 0.82); drawScrunchie(ctx, it.c, true); ctx.restore(); }
      if (it.kind === 'tie') {
        ctx.strokeStyle = shade(it.c, -0.3); ctx.lineWidth = 8; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.ellipse(0, -100, 32, 10, 0, 0.1, Math.PI - 0.1); ctx.stroke();
        ctx.strokeStyle = shade(it.c, 0.15); ctx.lineWidth = 3;
        ctx.beginPath(); ctx.ellipse(0, -102, 32, 10, 0, 0.3, Math.PI - 0.3); ctx.stroke();
        drawBead(ctx, m * 30, -96, 12, it.c);
        drawBead(ctx, m * 44, -84, 12, it.c);
      }
    });
  }
  // 変身の光
  if (this.puff > 0) {
    const a = Math.sin(this.puff * Math.PI) * 0.55;
    const g = ctx.createRadialGradient(this.hx, this.hy - 20, 10, this.hx, this.hy - 20, 190);
    g.addColorStop(0, `rgba(255,252,235,${a})`); g.addColorStop(1, 'rgba(255,252,235,0)');
    ctx.fillStyle = g; ctx.fillRect(this.hx - 200, this.hy - 220, 400, 400);
  }
};

Girl.prototype.drawBun = function (ctx) {
  const h = this.hair;
  const g = ctx.createRadialGradient(-12, -140, 4, 0, -122, 44);
  g.addColorStop(0, h.light); g.addColorStop(0.5, h.base); g.addColorStop(1, h.dark);
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(0, -124, 40, 0, TAU); ctx.fill();
  ctx.lineWidth = 2;
  for (let k = 0; k < 6; k++) {
    ctx.strokeStyle = k % 2 ? rgba(h.dk2, 0.35) : rgba(h.hl, 0.3);
    ctx.beginPath(); ctx.arc(-2 + k, -124 + k * 0.5, 10 + k * 5, k * 0.9, k * 0.9 + 2.4); ctx.stroke();
  }
};

Girl.prototype.drawMessy = function (ctx) {
  const h = this.hair, T = this.T;
  const strand = (x0, y0, cx, cy, x1, y1, w) => {
    ctx.fillStyle = h.base;
    ctx.beginPath(); ctx.moveTo(x0 - w, y0);
    ctx.quadraticCurveTo(cx, cy, x1, y1);
    ctx.quadraticCurveTo(cx + w * 0.8, cy + w, x0 + w, y0);
    ctx.closePath(); ctx.fill();
  };
  const s = Math.sin(T * 2) * 3;
  strand(8, -112, 22, -150, 2 + s, -160, 5);
  strand(-16, -110, -44, -136, -50 + s, -128, 4.5);
  strand(40, -100, 70, -124, 86 + s, -118, 4);
  strand(-96, 0, -124, 8, -136, -6 + s, 4);
  strand(96, 30, 124, 34, 132, 20 + s, 4);
};

Girl.prototype.drawFeatures = function (ctx, E) {
  const look = { x: this.lookX, y: this.lookY };
  let open = 1 - this.blinkV;
  let eyes = E.eyes;
  if (eyes === 'sleepy') open *= 0.42 + Math.sin(this.T * 0.9) * 0.08;
  if (eyes === 'down') open *= 0.72;
  for (const s of [-1, 1]) {
    let kind = eyes;
    if (eyes === 'wink') kind = (s === -this.side) ? 'happy' : 'open';
    if (eyes === 'yawn') kind = 'closed';
    this.drawEye(ctx, s * 31, 12, kind, open, look, s);
  }
  // まゆ
  const by = E.brows === 'up' ? -22 : -16;
  ctx.strokeStyle = rgba(this.hair.dark, 0.55); ctx.lineWidth = 3.4; ctx.lineCap = 'round';
  for (const s of [-1, 1]) {
    ctx.beginPath();
    if (E.brows === 'soft') { ctx.moveTo(s * 18, by - 3); ctx.quadraticCurveTo(s * 30, by - 3, s * 42, by + 2); }
    else { ctx.moveTo(s * 18, by); ctx.quadraticCurveTo(s * 30, by - 6, s * 43, by - 1); }
    ctx.stroke();
  }
  // 鼻
  ctx.strokeStyle = 'rgba(190,110,90,0.55)'; ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.moveTo(-3, 34); ctx.quadraticCurveTo(0, 37, 3, 34); ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.beginPath(); ctx.ellipse(-1, 28, 2.5, 3.5, 0, 0, TAU); ctx.fill();
  this.drawMouth(ctx, E);
};

Girl.prototype.drawEye = function (ctx, cx, cy, kind, open, look, s) {
  const line = '#2b1a12';
  ctx.lineCap = 'round';
  if (kind === 'happy') {
    ctx.strokeStyle = line; ctx.lineWidth = 4.6;
    ctx.beginPath(); ctx.moveTo(cx - 14, cy + 5); ctx.quadraticCurveTo(cx, cy - 12, cx + 14, cy + 5); ctx.stroke();
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(cx + s * 13, cy + 3); ctx.lineTo(cx + s * 19, cy - 1); ctx.stroke();
    return;
  }
  if (kind === 'closed' || open < 0.14) {
    ctx.strokeStyle = line; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(cx - 14, cy + 2); ctx.quadraticCurveTo(cx, cy + 10, cx + 14, cy + 2); ctx.stroke();
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(cx + s * 13, cy + 3); ctx.lineTo(cx + s * 18, cy + 6); ctx.stroke();
    return;
  }
  const wide = kind === 'wide';
  const rx = wide ? 16.5 : 15, RY = wide ? 22 : 19.5, ry = RY * open;
  const top = cy + RY - 2 * ry; // まぶたは上から閉じる
  const ecy = (top + cy + RY) / 2;
  ctx.save();
  ctx.beginPath(); ctx.ellipse(cx, ecy, rx, ry, 0, 0, TAU); ctx.clip();
  const wg = ctx.createLinearGradient(0, ecy - ry, 0, ecy + ry);
  wg.addColorStop(0, '#d9dbe6'); wg.addColorStop(0.4, '#fbfbfd'); wg.addColorStop(1, '#ffffff');
  ctx.fillStyle = wg; ctx.fillRect(cx - rx, ecy - ry, rx * 2, ry * 2);
  const ir = wide ? 14 : 13;
  const ix = cx + look.x * 5, iy = cy + 2 + look.y * 4;
  const ig = ctx.createRadialGradient(ix, iy + ir * 0.4, 1, ix, iy, ir);
  ig.addColorStop(0, this.eyeC.light); ig.addColorStop(0.55, this.eyeC.base); ig.addColorStop(1, this.eyeC.dark);
  ctx.fillStyle = ig; ctx.beginPath(); ctx.arc(ix, iy, ir, 0, TAU); ctx.fill();
  ctx.fillStyle = '#120906'; ctx.beginPath(); ctx.arc(ix, iy, 6, 0, TAU); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(ix - 4.5, iy - 5, wide ? 5 : 4.4, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.arc(ix + 4.5, iy + 4.5, 2, 0, TAU); ctx.fill();
  const sh = ctx.createLinearGradient(0, ecy - ry, 0, ecy - ry + 10);
  sh.addColorStop(0, 'rgba(60,30,20,0.35)'); sh.addColorStop(1, 'rgba(60,30,20,0)');
  ctx.fillStyle = sh; ctx.fillRect(cx - rx, ecy - ry, rx * 2, 12);
  ctx.restore();
  // 上まぶたの線とまつげ
  ctx.strokeStyle = line; ctx.lineWidth = 4.2;
  ctx.beginPath(); ctx.ellipse(cx, ecy, rx + 0.5, ry + 0.5, 0, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
  ctx.lineWidth = 2.6;
  const ex = cx + s * (rx * 0.92), ey = ecy - ry * 0.38;
  ctx.beginPath(); ctx.moveTo(ex, ey); ctx.lineTo(ex + s * 6, ey - 5); ctx.stroke();
  ctx.strokeStyle = 'rgba(60,30,20,0.25)'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.ellipse(cx, ecy, rx, ry, 0, Math.PI * 0.2, Math.PI * 0.8); ctx.stroke();
};

Girl.prototype.drawMouth = function (ctx, E) {
  const T = this.T;
  const lip = '#b5504e', inside = '#7c2a33', tongue = '#e57c86';
  ctx.lineCap = 'round';
  let mouth = E.mouth;
  const yawn = this.yawnV;
  if (mouth === 'yawn' || yawn > 0.05) {
    const hgt = 4 + 15 * yawn;
    ctx.fillStyle = inside; ctx.beginPath(); ctx.ellipse(0, 58, 9 + 2 * yawn, hgt, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = tongue; ctx.beginPath(); ctx.ellipse(0, 58 + hgt * 0.6, 6, hgt * 0.35, 0, 0, TAU); ctx.fill();
    return;
  }
  const dmouth = (w, hh, teeth) => {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(-w, 48); ctx.quadraticCurveTo(0, 53, w, 48);
    ctx.quadraticCurveTo(w * 0.85, 48 + hh, 0, 49 + hh); ctx.quadraticCurveTo(-w * 0.85, 48 + hh, -w, 48);
    ctx.closePath();
    ctx.fillStyle = inside; ctx.fill();
    ctx.clip();
    ctx.fillStyle = tongue; ctx.beginPath(); ctx.ellipse(0, 50 + hh, w * 0.6, hh * 0.45, 0, 0, TAU); ctx.fill();
    if (teeth) { ctx.fillStyle = '#ffffff'; ctx.fillRect(-w * 0.7, 46, w * 1.4, 4.5); }
    ctx.restore();
  };
  switch (mouth) {
    case 'small':
      ctx.strokeStyle = lip; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-8, 52); ctx.quadraticCurveTo(0, 57, 8, 52); ctx.stroke(); break;
    case 'smile':
      ctx.strokeStyle = lip; ctx.lineWidth = 3.4;
      ctx.beginPath(); ctx.moveTo(-16, 47); ctx.quadraticCurveTo(0, 62, 16, 47); ctx.stroke();
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-18, 45); ctx.lineTo(-15, 49); ctx.moveTo(18, 45); ctx.lineTo(15, 49); ctx.stroke(); break;
    case 'grin': dmouth(17, 19, true); break;
    case 'giggle': dmouth(10, 8 + Math.abs(Math.sin(T * 13)) * 5, false); break;
    case 'laugh': dmouth(20, 20 + Math.abs(Math.sin(T * 6)) * 6, true); break;
    case 'o':
      ctx.fillStyle = inside; ctx.beginPath(); ctx.ellipse(0, 56, 8, 10, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = tongue; ctx.beginPath(); ctx.ellipse(0, 61, 5, 4, 0, 0, TAU); ctx.fill(); break;
  }
};

// 房を描く（ワールド座標）
Girl.prototype.drawTail = function (ctx, c) {
  const p = c.p; if (!p) return;
  const h = this.hair, n = p.length;
  const nrm = [], Ls = [], Rs = [];
  for (let i = 0; i < n; i++) {
    const a = p[Math.max(0, i - 1)], b = p[Math.min(n - 1, i + 1)];
    const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1;
    nrm.push({ x: -dy / d, y: dx / d });
  }
  const width = i => {
    const f = i / (n - 1);
    let w = lerp(c.w0, c.w1, f) * (1 + Math.sin(f * Math.PI) * (c.kind === 'braid' ? 0 : 0.3));
    return w * this.sc;
  };
  if (c.kind === 'braid') { this.drawBraid(ctx, c, nrm, width); return; }
  for (let i = 0; i < n; i++) {
    const w = width(i) / 2;
    Ls.push({ x: p[i].x + nrm[i].x * w, y: p[i].y + nrm[i].y * w });
    Rs.push({ x: p[i].x - nrm[i].x * w, y: p[i].y - nrm[i].y * w });
  }
  const last = p[n - 1], prev = p[n - 2];
  const dl = Math.hypot(last.x - prev.x, last.y - prev.y) || 1;
  const tip = { x: last.x + (last.x - prev.x) / dl * 16, y: last.y + (last.y - prev.y) / dl * 16 };
  const outline = Ls.concat([tip], Rs.reverse());
  ctx.beginPath(); smoothPath(ctx, outline, true);
  const g = ctx.createLinearGradient(p[0].x, p[0].y, last.x, last.y);
  g.addColorStop(0, h.light); g.addColorStop(0.35, h.base); g.addColorStop(1, h.dark);
  ctx.fillStyle = g; ctx.fill();
  ctx.save(); ctx.clip();
  ctx.lineWidth = 1.8;
  [-0.38, -0.15, 0.08, 0.3].forEach((f, k) => {
    const pts = p.map((q, i) => ({ x: q.x + nrm[i].x * width(i) * f, y: q.y + nrm[i].y * width(i) * f }));
    pts.push(tip);
    ctx.strokeStyle = k % 2 ? rgba(h.dk2, 0.35) : rgba(h.hl, 0.22);
    ctx.beginPath(); smoothPath(ctx, pts, false); ctx.stroke();
  });
  // ツヤ
  ctx.strokeStyle = rgba(h.hl, 0.35); ctx.lineWidth = 5;
  const hp = p.slice(0, Math.ceil(n * 0.5)).map((q, i) => ({ x: q.x - nrm[i].x * width(i) * 0.12, y: q.y - nrm[i].y * width(i) * 0.12 }));
  ctx.beginPath(); smoothPath(ctx, hp, false); ctx.stroke();
  ctx.restore();
};

Girl.prototype.drawBraid = function (ctx, c, nrm, width) {
  const p = c.p, h = this.hair, n = p.length;
  // 等間隔にサンプリング
  const cum = [0];
  for (let i = 1; i < n; i++) cum.push(cum[i - 1] + Math.hypot(p[i].x - p[i - 1].x, p[i].y - p[i - 1].y));
  const total = cum[n - 1];
  const at = d => {
    let i = 1; while (i < n - 1 && cum[i] < d) i++;
    const f = clamp((d - cum[i - 1]) / ((cum[i] - cum[i - 1]) || 1), 0, 1);
    return { x: lerp(p[i - 1].x, p[i].x, f), y: lerp(p[i - 1].y, p[i].y, f), nx: lerp(nrm[i - 1].x, nrm[i].x, f), ny: lerp(nrm[i - 1].y, nrm[i].y, f), w: lerp(width(i - 1), width(i), f) };
  };
  const step = 15 * this.sc;
  let k = 0;
  for (let d = 0; d < total - 8; d += step, k++) {
    const q = at(d), s = k % 2 ? 1 : -1;
    const ang = Math.atan2(q.ny, q.nx) + Math.PI / 2;
    ctx.save();
    ctx.translate(q.x + q.nx * s * q.w * 0.2, q.y + q.ny * s * q.w * 0.2);
    ctx.rotate(ang + s * 0.55);
    const g = ctx.createLinearGradient(0, -14, 0, 14);
    g.addColorStop(0, h.light); g.addColorStop(0.45, h.base); g.addColorStop(1, h.dark);
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.ellipse(0, 0, 15 * this.sc, q.w * 0.5, Math.PI / 2, 0, TAU); ctx.fill();
    ctx.strokeStyle = rgba(h.dk2, 0.3); ctx.lineWidth = 1.2; ctx.stroke();
    ctx.strokeStyle = rgba(h.hl, 0.3); ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(0, 0, 9 * this.sc, q.w * 0.28, Math.PI / 2, Math.PI * 1.1, Math.PI * 1.6); ctx.stroke();
    ctx.restore();
  }
  // 毛先とゴム
  const e = at(total - 4), last = p[n - 1], prev = p[n - 2];
  const dir = Math.atan2(last.y - prev.y, last.x - prev.x);
  ctx.save(); ctx.translate(e.x, e.y); ctx.rotate(dir);
  ctx.fillStyle = h.base;
  ctx.beginPath(); ctx.moveTo(0, -7); ctx.quadraticCurveTo(22, -12, 30, 0); ctx.quadraticCurveTo(22, 12, 0, 7); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = rgba(h.dk2, 0.4); ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(2, 0); ctx.lineTo(26, 0); ctx.stroke();
  ctx.fillStyle = '#e9e4dc'; rrect(ctx, -4, -8, 7, 16, 3); ctx.fill();
  ctx.restore();
};

// 腕（テーブルより手前）
function solveArm(S, Hd, L1, L2, side) {
  let dx = Hd.x - S.x, dy = Hd.y - S.y, d = Math.hypot(dx, dy);
  const maxd = L1 + L2 - 2;
  let hx = Hd.x, hy = Hd.y;
  if (d > maxd) { hx = S.x + dx / d * maxd; hy = S.y + dy / d * maxd; d = maxd; }
  d = Math.max(d, 40);
  const a = Math.atan2(hy - S.y, hx - S.x);
  const b = Math.acos(clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1));
  const E1 = { x: S.x + Math.cos(a + b) * L1, y: S.y + Math.sin(a + b) * L1 };
  const E2 = { x: S.x + Math.cos(a - b) * L1, y: S.y + Math.sin(a - b) * L1 };
  // ひじは外側・下側へ
  const score = q => (q.x - S.x) * side + (q.y - S.y) * 0.9;
  const E = score(E1) > score(E2) ? E1 : E2;
  return { E, H: { x: hx, y: hy } };
}
Girl.prototype.drawArms = function (ctx) {
  const sh = this.shoulders(), cl = this.cloth, sk = this.skin;
  for (let i = 0; i < 2; i++) {
    const side = i === 0 ? -1 : 1;
    const S = sh[i];
    const { E, H: Hd } = solveArm(S, this.hands[i], 140, 150, side);
    const fd = Math.atan2(Hd.y - E.y, Hd.x - E.x);
    const wr = { x: Hd.x - Math.cos(fd) * 14, y: Hd.y - Math.sin(fd) * 14 };
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const limb = (w, col) => { ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(S.x, S.y); ctx.lineTo(E.x, E.y); ctx.lineTo(wr.x, wr.y); ctx.stroke(); };
    if (cl.kind === 'cardigan') {
      limb(34, cl.dark); limb(29, cl.main);
      ctx.strokeStyle = rgba('#ffffff', 0.18); ctx.lineWidth = 10;
      ctx.beginPath(); ctx.moveTo(S.x - side * 4, S.y - 6); ctx.lineTo(E.x - side * 6, E.y - 6); ctx.stroke();
      ctx.strokeStyle = cl.dark; ctx.lineWidth = 29;
      const cx0 = { x: wr.x - Math.cos(fd) * 16, y: wr.y - Math.sin(fd) * 16 };
      ctx.beginPath(); ctx.moveTo(cx0.x, cx0.y); ctx.lineTo(wr.x, wr.y); ctx.stroke();
    } else {
      ctx.strokeStyle = shade(sk.base, -0.18); ctx.lineWidth = 25;
      ctx.beginPath(); ctx.moveTo(S.x, S.y); ctx.lineTo(E.x, E.y); ctx.lineTo(wr.x, wr.y); ctx.stroke();
      ctx.strokeStyle = sk.base; ctx.lineWidth = 21.5; ctx.stroke();
      ctx.strokeStyle = rgba('#ffffff', 0.2); ctx.lineWidth = 7;
      ctx.beginPath(); ctx.moveTo((S.x + E.x) / 2 - side * 4, (S.y + E.y) / 2); ctx.lineTo(E.x, E.y - 4); ctx.lineTo((E.x + wr.x) / 2, (E.y + wr.y) / 2 - 4); ctx.stroke();
      // ふくらんだ袖
      const ua = Math.atan2(E.y - S.y, E.x - S.x);
      ctx.save(); ctx.translate(S.x + Math.cos(ua) * 14, S.y + Math.sin(ua) * 14); ctx.rotate(ua);
      const pg = ctx.createRadialGradient(-6, -10, 4, 0, 0, 40);
      pg.addColorStop(0, cl.light); pg.addColorStop(0.6, cl.main); pg.addColorStop(1, cl.dark);
      ctx.fillStyle = pg; ctx.beginPath(); ctx.ellipse(0, 0, 36, 27, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.ellipse(0, 0, 36, 27, 0, -0.5, 0.5); ctx.stroke();
      ctx.restore();
    }
    // 手
    ctx.save(); ctx.translate(Hd.x, Hd.y); ctx.rotate(fd);
    const hg = ctx.createRadialGradient(0, -4, 2, 4, 0, 20);
    hg.addColorStop(0, sk.light); hg.addColorStop(1, shade(sk.base, -0.12));
    ctx.fillStyle = hg;
    ctx.beginPath(); ctx.ellipse(4, 0, 17, 14, 0, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(-2, -side * 11, 8, 5.5, -side * 0.6, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(170,100,80,0.35)'; ctx.lineWidth = 1.3;
    for (let f = -1; f <= 1; f++) { ctx.beginPath(); ctx.moveTo(12, f * 5); ctx.lineTo(19, f * 5.5); ctx.stroke(); }
    ctx.restore();
  }
};
