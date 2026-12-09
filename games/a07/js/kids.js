'use strict';
// ---- ふたりの子ども（背中・よごれ・泡・頭・顔・洗う腕） ----
const BX0 = -110, BY0 = 370, BW = 220, BH = 190, FS = 2;
const KIDS = [];

function torsoPath(c, s = 0) {
  c.beginPath();
  c.moveTo(-23, 380 - s);
  c.bezierCurveTo(-40, 386 - s, -62, 388 - s, -76, 393 - s);
  c.bezierCurveTo(-91, 398 - s, -97, 412 - s, -95, 430 - s * 0.5);
  c.bezierCurveTo(-92, 462, -86, 500, -85, 552);
  c.lineTo(85, 552);
  c.bezierCurveTo(86, 500, 92, 462, 95, 430 - s * 0.5);
  c.bezierCurveTo(97, 412 - s, 91, 398 - s, 76, 393 - s);
  c.bezierCurveTo(62, 388 - s, 40, 386 - s, 23, 380 - s);
  c.closePath();
}

function makeKid(id, cx, o) {
  const k = Object.assign({
    id, cx, clean: 0, done: false, doneT: -99, dirtA: 1, tickle: 0, bounceT: -99, lean: 0, leanT: 0,
    flip: 0, armBusy: false, armSide: 0, phase: id * 2.1 + 0.4, shakeX: 0, bounceY: 0, breath: 0, tilt: 0, tiltT: 0,
    hat: 0, hatBoost: 0, laugh: 0, blink: 0, sway: 0, lastMeasure: 0,
  }, o);
  k.dirtC = mkCanvas(BW, BH); k.dx = k.dirtC.getContext('2d', { willReadFrequently: true });
  k.dx.setTransform(1, 0, 0, 1, -BX0, -BY0);
  k.foamC = mkCanvas(BW * FS, BH * FS); k.fx = k.foamC.getContext('2d');
  k.fx.setTransform(FS, 0, 0, FS, -BX0 * FS, -BY0 * FS); torsoPath(k.fx, 0); k.fx.clip();
  genDirt(k);
  k.cellSum = new Float32Array(25);
  k.dirt0 = measure(k); k.cell0 = Float32Array.from(k.cellSum);
  k.towelSpr = makeTowel(k); k.stoolSpr = makeStool();
  return k;
}

function initKids() {
  KIDS.push(makeKid(0, 360, {
    style: 'buns', skin: '#f1c6a4', skinL: '#fbdfc7', skinD: '#d39a78',
    hair: '#2b1d16', hairL: '#57402f', hairD: '#140c08', tie: '#ff6f9c',
    towel: '#f6a7bc', towelL: '#ffd3de', towelD: '#d47c95',
  }));
  KIDS.push(makeKid(1, 612, {
    style: 'bob', skin: '#f6d1b4', skinL: '#fee7d4', skinD: '#dcaa89',
    hair: '#5e3722', hairL: '#93613f', hairD: '#3a2013', tie: '#ffd23f',
    towel: '#84cde3', towelL: '#c2ebf6', towelD: '#559fbd',
  }));
}

// 公園の砂場で遊んだあとの泥よごれ
function genDirt(k) {
  const c = k.dx, r = rng(k.id * 101 + 7);
  c.save(); torsoPath(c, 0); c.clip();
  const mud = (a) => `rgba(${128 + r() * 20 | 0},${92 + r() * 16 | 0},${56 + r() * 12 | 0},${a})`;
  // うすい砂ぼこり
  for (let j = 0; j < 30; j++) {
    const x = (r() - 0.5) * 170, y = 395 + r() * 150, R = 18 + r() * 26;
    softBlob(c, x, y, R, `rgba(160,128,86,${0.1 + r() * 0.08})`, 'rgba(160,128,86,0)');
  }
  // やわらかい泥のよごれ（ぬりつけたような横長のしみ）
  const spots = [];
  for (let i = 0; i < 6; i++) spots.push([lerp(-55, 55, (i % 2)) + (r() - 0.5) * 40, lerp(410, 530, Math.floor(i / 2) / 2) + (r() - 0.5) * 24]);
  for (const [bx, by] of spots) {
    for (let j = 0; j < 9; j++) {
      const ox = (r() - 0.5) * 34, oy = (r() - 0.5) * 16, R = 9 + r() * 11;
      c.save(); c.translate(bx + ox, by + oy); c.scale(1.6, 0.8);
      softBlob(c, 0, 0, R, mud(0.22 + r() * 0.12), 'rgba(128,92,56,0)');
      c.restore();
    }
  }
  // 泥んこの手のあと
  const hx = (k.id ? -34 : 30), hy = 462, hs = 0.9;
  c.fillStyle = mud(0.42);
  ellipse(c, hx, hy, 13 * hs, 15 * hs); c.fill();
  for (let i = 0; i < 4; i++) { capsule(c, hx - 9 + i * 6.2, hy - 10, hx - 12 + i * 7.5, hy - 27 - (i === 1 || i === 2 ? 4 : 0), 3.2, 2.8); c.fill(); }
  capsule(c, hx + 11, hy - 2, hx + 21, hy - 12, 3.4, 3); c.fill();
  // 砂つぶ
  for (let j = 0; j < 260; j++) {
    const [bx, by] = spots[(r() * spots.length) | 0], a = r() * TAU, d = Math.sqrt(r()) * 36;
    c.fillStyle = r() < 0.6 ? 'rgba(176,146,102,0.75)' : 'rgba(120,92,60,0.6)';
    circle(c, bx + Math.cos(a) * d * 1.4, by + Math.sin(a) * d * 0.7, 0.5 + r() * 0.9); c.fill();
  }
  c.restore();
}

function measure(k) {
  const d = k.dx.getImageData(0, 0, BW, BH).data, cs = k.cellSum;
  let s = 0; cs.fill(0);
  for (let y = 0; y < BH; y += 2) {
    const row = ((y / BH * 5) | 0) * 5;
    for (let x = 0; x < BW; x += 2) {
      const a = d[(y * BW + x) * 4 + 3];
      if (a > 40) { s += a; cs[row + ((x / BW * 5) | 0)] += a; }
    }
  }
  return s;
}

function scrubAt(k, lx, ly, power) {
  const c = k.dx, R = 42;
  c.save(); c.globalCompositeOperation = 'destination-out'; c.globalAlpha = clamp(power, 0, 1);
  c.drawImage(SPR.brush, lx - R, ly - R, R * 2, R * 2); c.restore();
  const f = k.fx;
  f.globalAlpha = 0.22; f.drawImage(SPR.steam, lx - 30, ly - 26, 60, 52);
  for (let i = 0; i < 3; i++) {
    const a = rand(0, TAU), d = rand(0, 26), r = rand(1.8, 6.5);
    f.globalAlpha = rand(0.55, 1);
    f.drawImage(SPR.fbit, lx + Math.cos(a) * d - r, ly + Math.sin(a) * d - r, r * 2, r * 2);
  }
  f.globalAlpha = 1;
}

function kidToWorld(k, lx, ly) {
  const c = Math.cos(k.lean), s = Math.sin(k.lean), dy = ly - 640;
  return { x: k.cx + k.shakeX + lx * c - dy * s, y: k.bounceY + 640 + lx * s + dy * c };
}
function worldToKid(k, wx, wy) {
  const x = wx - k.cx - k.shakeX, y = wy - k.bounceY - 640, c = Math.cos(-k.lean), s = Math.sin(-k.lean);
  return { x: x * c - y * s, y: 640 + x * s + y * c };
}
function onBack(k, wx, wy) {
  const p = worldToKid(k, wx, wy);
  return Math.abs(p.x) < 100 && p.y > 378 && p.y < 560 ? p : null;
}

function updateKids(dt) {
  const t = G.t;
  for (const k of KIDS) {
    k.breath = Math.sin(t * 1.7 + k.phase);
    k.tickle = Math.max(0, k.tickle - dt * 1.4);
    k.shakeX = Math.sin(t * 34 + k.phase) * 2.2 * k.tickle + k.sway;
    const bt = t - k.bounceT;
    k.bounceY = bt < 1.3 ? -Math.abs(Math.sin(bt * 9)) * 12 * Math.exp(-bt * 3) : 0;
    k.lean += (k.leanT - k.lean) * Math.min(1, dt * 6);
    k.tiltT *= Math.exp(-dt * 1.5);
    k.tilt = Math.sin(t * 0.5 + k.phase) * 0.035 + k.tickle * 0.1 * Math.sin(t * 10 + k.phase) + k.tiltT;
    if (k.done) k.dirtA = Math.max(0, 1 - (t - k.doneT) / 1.2);
    k.blink = ((t + k.phase * 3) % 3.7) < 0.13 ? 1 : 0;
    if (S.phase !== 'wash') {
      k.sway = Math.sin(t * 0.9 + k.phase) * 4;
      k.laugh = Math.max(k.laugh - dt * 0.5, ((t * 0.37 + k.phase) % 1) < 0.4 ? 1 : 0);
      k.hatBoost *= Math.exp(-dt * 0.4);
    }
  }
}

function makeTowel(k) {
  const S2 = 3, c = mkCanvas(232 * S2, 150 * S2), x = c.getContext('2d'), r = rng(k.id + 40);
  x.scale(S2, S2); x.translate(116, -514);
  x.beginPath(); x.moveTo(-86, 528);
  x.bezierCurveTo(-96, 560, -112, 610, -109, 648); x.quadraticCurveTo(0, 660, 109, 648);
  x.bezierCurveTo(112, 610, 96, 560, 86, 528); x.quadraticCurveTo(0, 518, -86, 528); x.closePath();
  const g = x.createLinearGradient(-112, 0, 112, 0);
  g.addColorStop(0, k.towelD); g.addColorStop(0.3, k.towel); g.addColorStop(0.5, k.towelL); g.addColorStop(0.75, k.towel); g.addColorStop(1, k.towelD);
  x.fillStyle = g; x.fill();
  x.save(); x.clip();
  for (let i = 0; i < 1800; i++) {
    x.fillStyle = r() < 0.5 ? 'rgba(255,255,255,0.16)' : 'rgba(0,0,0,0.07)';
    circle(x, -112 + r() * 224, 516 + r() * 146, 0.6 + r() * 0.8); x.fill();
  }
  x.strokeStyle = 'rgba(0,0,0,0.08)'; x.lineWidth = 5;
  for (const fx of [-60, -18, 30, 70]) { x.beginPath(); x.moveTo(fx * 0.85, 540); x.quadraticCurveTo(fx * 1.05, 600, fx * 1.15, 650); x.stroke(); }
  const top = x.createLinearGradient(0, 520, 0, 546);
  top.addColorStop(0, 'rgba(255,255,255,0.3)'); top.addColorStop(1, 'rgba(0,0,0,0.08)');
  x.fillStyle = top; x.fillRect(-120, 518, 240, 28);
  x.fillStyle = 'rgba(255,255,255,0.18)';
  x.beginPath(); x.moveTo(30, 530); x.lineTo(74, 528); x.lineTo(62, 590); x.closePath(); x.fill();
  x.restore();
  return c;
}

function makeStool() {
  const S2 = 3, c = mkCanvas(176 * S2, 92 * S2), x = c.getContext('2d');
  x.scale(S2, S2); x.translate(88, -622);
  const wood = x.createLinearGradient(-80, 0, 80, 0);
  wood.addColorStop(0, '#c4935c'); wood.addColorStop(0.35, '#ecca98'); wood.addColorStop(0.7, '#dcb37c'); wood.addColorStop(1, '#b0814c');
  x.fillStyle = 'rgba(60,40,20,0.4)'; x.fillRect(-56, 640, 112, 34);
  x.fillStyle = wood;
  rrect(x, -76, 634, 24, 74, 4); x.fill(); rrect(x, 52, 634, 24, 74, 4); x.fill();
  rrect(x, -82, 626, 164, 16, 5); x.fill();
  x.strokeStyle = 'rgba(130,85,40,0.28)'; x.lineWidth = 0.8;
  for (let i = 0; i < 6; i++) {
    x.beginPath(); x.moveTo(-72 + i * 3.5, 644); x.lineTo(-71 + i * 3.4, 706); x.stroke();
    x.beginPath(); x.moveTo(56 + i * 3.5, 644); x.lineTo(57 + i * 3.4, 706); x.stroke();
    x.beginPath(); x.moveTo(-78, 629 + i * 2.2); x.lineTo(78, 629.5 + i * 2.2); x.stroke();
  }
  x.fillStyle = 'rgba(0,0,0,0.12)'; x.fillRect(-76, 642, 152, 3);
  return c;
}

function drawKidShadow(c, k) {
  c.save(); c.translate(k.cx, 710); c.scale(1, 0.15);
  softBlob(c, 0, 0, 125, 'rgba(30,40,50,0.38)', 'rgba(30,40,50,0)');
  c.restore();
}

function armSeg(c, k, x1, y1, x2, y2, r1, r2) {
  const a = Math.atan2(y2 - y1, x2 - x1), nx = -Math.sin(a), ny = Math.cos(a);
  const mx = (x1 + x2) / 2, my = (y1 + y2) / 2, R = Math.max(r1, r2);
  const g = c.createLinearGradient(mx - nx * R, my - ny * R, mx + nx * R, my + ny * R);
  g.addColorStop(0, k.skinD); g.addColorStop(0.4, k.skin); g.addColorStop(0.65, k.skinL); g.addColorStop(1, k.skinD);
  c.fillStyle = g; capsule(c, x1, y1, x2, y2, r1, r2); c.fill();
}

function drawKid(c, k) {
  c.save();
  c.translate(k.cx + k.shakeX, k.bounceY);
  const under = S.fe > 0.97;
  if (!under) c.drawImage(k.stoolSpr, -88, 622, 176, 92);
  c.translate(0, 640); c.rotate(k.lean); c.translate(0, -640);
  if (!under) c.drawImage(k.towelSpr, -116, 514, 232, 150);
  const lift = k.breath * 1.8 + k.tickle * 4;
  const sx = Math.abs(Math.cos(k.flip * Math.PI));
  c.save(); c.scale(Math.max(0.03, sx), 1);
  if (k.flip <= 0.5) drawBack(c, k, lift); else drawFront(c, k, lift);
  c.restore();
  c.restore();
}

function drawNeck(c, k, lift) {
  const g = c.createLinearGradient(-24, 0, 24, 0);
  g.addColorStop(0, k.skinD); g.addColorStop(0.45, k.skin); g.addColorStop(1, k.skinD);
  c.fillStyle = g; rrect(c, -23, 318 - lift, 46, 78, 18); c.fill();
}

function drawBack(c, k, lift) {
  if (!(k.armBusy && k.armSide < 0)) armSeg(c, k, -89, 414 - lift, -101, 522, 20, 17);
  if (!(k.armBusy && k.armSide > 0)) armSeg(c, k, 89, 414 - lift, 101, 522, 20, 17);
  drawNeck(c, k, lift);
  torsoPath(c, lift);
  let g = c.createLinearGradient(-96, 0, 96, 0);
  g.addColorStop(0, k.skinD); g.addColorStop(0.2, k.skin); g.addColorStop(0.4, k.skinL); g.addColorStop(0.75, k.skin); g.addColorStop(1, k.skinD);
  c.fillStyle = g; c.fill();
  c.save(); c.clip();
  g = c.createLinearGradient(0, 380, 0, 552);
  g.addColorStop(0, 'rgba(255,240,225,0.2)'); g.addColorStop(0.6, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(110,60,40,0.2)');
  c.fillStyle = g; c.fillRect(-100, 370, 200, 190);
  g = c.createLinearGradient(-9, 0, 9, 0);
  g.addColorStop(0, 'rgba(150,90,60,0)'); g.addColorStop(0.5, 'rgba(150,90,60,0.13)'); g.addColorStop(1, 'rgba(150,90,60,0)');
  c.fillStyle = g; c.fillRect(-9, 405, 18, 150);
  for (const s of [-1, 1]) {
    softBlob(c, s * 40, 438, 34, 'rgba(255,245,235,0.16)', 'rgba(255,245,235,0)');
    softBlob(c, s * 44, 472, 26, 'rgba(140,80,50,0.07)', 'rgba(140,80,50,0)');
  }
  if (k.dirtA > 0.01) { c.globalAlpha = k.dirtA; c.drawImage(k.dirtC, BX0, BY0, BW, BH); c.globalAlpha = 1; }
  c.drawImage(k.foamC, BX0, BY0, BW, BH);
  // きれいになった瞬間のきらっ
  const st = G.t - k.doneT;
  if (st > 0 && st < 1.6) {
    const yy = lerp(360, 580, st / 1.6);
    g = c.createLinearGradient(0, yy - 40, 0, yy + 40);
    g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,255,255,0.55)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g; c.fillRect(-100, yy - 40, 200, 80);
  }
  c.fillStyle = 'rgba(255,255,255,0.22)';
  ellipse(c, -52, 410, 16, 5, -0.4); c.fill();
  c.restore();
  drawHead(c, k, lift, false);
}

function drawFront(c, k, lift) {
  armSeg(c, k, -89, 414 - lift, -101, 522, 20, 17);
  armSeg(c, k, 89, 414 - lift, 101, 522, 20, 17);
  drawNeck(c, k, lift);
  torsoPath(c, lift);
  const g = c.createLinearGradient(-96, 0, 96, 0);
  g.addColorStop(0, k.skinD); g.addColorStop(0.3, k.skin); g.addColorStop(0.5, k.skinL); g.addColorStop(0.7, k.skin); g.addColorStop(1, k.skinD);
  c.fillStyle = g; c.fill();
  c.strokeStyle = 'rgba(150,90,60,0.12)'; c.lineWidth = 3; c.lineCap = 'round';
  c.beginPath(); c.moveTo(-14, 400 - lift); c.quadraticCurveTo(-40, 396 - lift, -64, 402 - lift);
  c.moveTo(14, 400 - lift); c.quadraticCurveTo(40, 396 - lift, 64, 402 - lift); c.stroke();
  drawHead(c, k, lift, true);
}

function hairGrad(c, k) {
  const g = c.createRadialGradient(-20, 250, 6, 0, 284, 74);
  g.addColorStop(0, k.hairL); g.addColorStop(0.5, k.hair); g.addColorStop(1, k.hairD);
  return g;
}
function sheen(c, r) {
  c.lineCap = 'round';
  c.strokeStyle = 'rgba(255,255,255,0.05)'; c.lineWidth = 16;
  c.beginPath(); c.arc(0, 284, r, Math.PI * 1.1, Math.PI * 1.5); c.stroke();
  c.strokeStyle = 'rgba(255,255,255,0.09)'; c.lineWidth = 7;
  c.beginPath(); c.arc(0, 284, r, Math.PI * 1.15, Math.PI * 1.42); c.stroke();
}
function ear(c, k, x, y) {
  c.fillStyle = k.skin; ellipse(c, x, y, 10, 16); c.fill();
  c.fillStyle = 'rgba(190,110,90,0.35)'; ellipse(c, x * 1.02, y + 1, 5, 9); c.fill();
}
function bun(c, k, x, y) {
  c.fillStyle = hairGrad(c, k);
  c.save(); c.translate(x, y);
  const g = c.createRadialGradient(-8, -9, 2, 0, 0, 27);
  g.addColorStop(0, k.hairL); g.addColorStop(0.6, k.hair); g.addColorStop(1, k.hairD);
  c.fillStyle = g; circle(c, 0, 0, 25); c.fill();
  c.strokeStyle = 'rgba(255,255,255,0.1)'; c.lineWidth = 2;
  for (let i = 0; i < 3; i++) { c.beginPath(); c.arc(0, 0, 8 + i * 5, i, i + 2.4); c.stroke(); }
  c.restore();
  c.fillStyle = k.tie; ellipse(c, x * 0.86, y + 20, 13, 6, x > 0 ? 0.5 : -0.5); c.fill();
  c.fillStyle = 'rgba(255,255,255,0.5)'; ellipse(c, x * 0.86 - 3, y + 18, 5, 2, x > 0 ? 0.5 : -0.5); c.fill();
}

function drawHead(c, k, lift, front) {
  c.save();
  c.translate(0, 340 - lift); c.rotate(k.tilt); c.translate(0, -340);
  if (k.style === 'buns') {
    ear(c, k, -60, 300); ear(c, k, 60, 300);
    bun(c, k, -36, 226); bun(c, k, 36, 226);
    if (!front) {
      c.fillStyle = k.skin; circle(c, 0, 284, 60); c.fill();
      c.fillStyle = hairGrad(c, k);
      c.beginPath(); c.arc(0, 282, 64, Math.PI * 0.86, Math.PI * 2.14);
      c.bezierCurveTo(40, 320, 18, 330, 0, 331); c.bezierCurveTo(-18, 330, -40, 320, -58, 307); c.closePath(); c.fill();
      c.strokeStyle = 'rgba(0,0,0,0.16)'; c.lineWidth = 1.3;
      for (const i of [-3, -2, -1, 1, 2, 3]) {
        const sx = i * 15, ex = (i < 0 ? -1 : 1) * 30;
        c.beginPath(); c.moveTo(sx, 322 - Math.abs(i) * 4); c.bezierCurveTo(sx * 1.05, 290, ex * 0.9, 262, ex, 246); c.stroke();
      }
      c.strokeStyle = 'rgba(0,0,0,0.22)'; c.lineWidth = 1.6;
      c.beginPath(); c.moveTo(0, 326); c.lineTo(0, 238); c.stroke();
      sheen(c, 46);
    } else {
      drawFaceBase(c, k);
      c.fillStyle = hairGrad(c, k);
      c.beginPath(); c.arc(0, 286, 64, Math.PI * 1.0, Math.PI * 2.0);
      c.lineTo(58, 268); c.quadraticCurveTo(44, 274, 30, 258); c.quadraticCurveTo(15, 270, 0, 256);
      c.quadraticCurveTo(-15, 270, -30, 258); c.quadraticCurveTo(-44, 274, -58, 268); c.closePath(); c.fill();
      sheen(c, 48);
      drawFace(c, k);
    }
  } else {
    if (!front) {
      c.fillStyle = hairGrad(c, k);
      c.beginPath(); c.moveTo(-68, 344); c.lineTo(-68, 284); c.arc(0, 284, 68, Math.PI, Math.PI * 2);
      c.lineTo(68, 344); c.quadraticCurveTo(0, 354, -68, 344); c.closePath(); c.fill();
      c.strokeStyle = 'rgba(0,0,0,0.13)'; c.lineWidth = 1.4;
      for (let i = -5; i <= 5; i++) { c.beginPath(); c.moveTo(i * 4, 222); c.quadraticCurveTo(i * 12, 270, i * 12.5, 346); c.stroke(); }
      sheen(c, 50);
      drawClip(c, k, 40, 258);
    } else {
      c.fillStyle = hairGrad(c, k);
      c.beginPath(); c.moveTo(-70, 346); c.lineTo(-70, 284); c.arc(0, 284, 70, Math.PI, Math.PI * 2); c.lineTo(70, 346); c.closePath(); c.fill();
      drawFaceBase(c, k);
      c.fillStyle = hairGrad(c, k);
      c.beginPath(); c.arc(0, 284, 68, Math.PI * 1.0, Math.PI * 2.0); c.lineTo(60, 266);
      c.quadraticCurveTo(0, 272, -60, 266); c.closePath(); c.fill();
      for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * 68, 284); c.lineTo(s * 56, 280); c.quadraticCurveTo(s * 52, 320, s * 56, 346); c.lineTo(s * 70, 346); c.closePath(); c.fill(); }
      sheen(c, 50);
      drawClip(c, k, 40, 258);
      drawFace(c, k);
    }
  }
  if (k.hat > 0.01) drawHat(c, k);
  c.restore();
}

function drawClip(c, k, x, y) {
  c.save(); c.translate(x, y); c.rotate(-0.5);
  c.fillStyle = 'rgba(0,0,0,0.18)'; rrect(c, -15, -4, 30, 11, 5); c.fill();
  c.fillStyle = k.tie; rrect(c, -15, -6, 30, 11, 5); c.fill();
  c.fillStyle = '#fff';
  for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; circle(c, 4 + Math.cos(a) * 3.5, -0.5 + Math.sin(a) * 3.5, 2.6); c.fill(); }
  c.fillStyle = '#ff9d2e'; circle(c, 4, -0.5, 2); c.fill();
  c.restore();
}

function drawFaceBase(c, k) {
  ear(c, k, -59, 296); ear(c, k, 59, 296);
  const g = c.createRadialGradient(-16, 270, 8, 0, 290, 66);
  g.addColorStop(0, k.skinL); g.addColorStop(0.65, k.skin); g.addColorStop(1, k.skinD);
  c.fillStyle = g; ellipse(c, 0, 290, 59, 58); c.fill();
}

function drawFace(c, k) {
  const t = G.t, laughing = k.laugh > 0.5;
  for (const s of [-1, 1]) softBlob(c, s * 34, 309, 15, 'rgba(255,110,120,0.38)', 'rgba(255,110,120,0)');
  c.strokeStyle = '#3a2316'; c.fillStyle = '#2a170d'; c.lineCap = 'round';
  for (const s of [-1, 1]) {
    if (laughing || k.blink) {
      c.lineWidth = 4.2; c.beginPath(); c.arc(s * 21, 297, 8, Math.PI * 1.15, Math.PI * 1.85); c.stroke();
    } else {
      ellipse(c, s * 21, 291, 6.2, 8.2); c.fill();
      c.fillStyle = '#fff'; circle(c, s * 21 - 2, 288, 2.3); c.fill(); c.fillStyle = '#2a170d';
    }
  }
  c.strokeStyle = 'rgba(170,100,80,0.5)'; c.lineWidth = 2;
  c.beginPath(); c.arc(0, 303, 3, 0.2, Math.PI - 0.2); c.stroke();
  const open = laughing ? 0.65 + 0.35 * Math.abs(Math.sin(t * 13)) : 0.45;
  c.beginPath(); c.moveTo(-13, 314); c.quadraticCurveTo(0, 311, 13, 314);
  c.quadraticCurveTo(10, 314 + 18 * open, 0, 315 + 18 * open); c.quadraticCurveTo(-10, 314 + 18 * open, -13, 314); c.closePath();
  c.fillStyle = '#a3313f'; c.fill();
  c.save(); c.clip(); c.fillStyle = '#ff8c96'; ellipse(c, 0, 316 + 16 * open, 8, 5); c.fill(); c.restore();
}

function drawHat(c, k) {
  const n = 3 + Math.round(k.hat * 2 + k.hatBoost * 3);
  const s = (0.7 + 0.3 * k.hat) * (1 + k.hatBoost * 0.25);
  for (let i = 0; i < n; i++) {
    const a = Math.PI * (1.15 + 0.7 * (i + 0.5) / n);
    const r = (20 + hash2(i, k.id) * 12) * s;
    const px = Math.cos(a) * 54, py = 278 + Math.sin(a) * 62 - (k.style === 'buns' ? 8 : 0);
    const wob = 1 + 0.04 * Math.sin(G.t * 3 + i);
    c.drawImage(SPR.puffs[i % 3], px - r * wob, py - r, r * 2 * wob, r * 2);
  }
  const r = 26 * s;
  c.drawImage(SPR.puffs[1], -r, 212 - r * 0.6 - (k.style === 'buns' ? 4 : 0), r * 2, r * 2);
}

// 相手の背中に届く腕（2関節IK）と手
function drawWashArm(c, w, tx, ty) {
  const side = w.armSide, lift = w.breath * 1.8;
  const p = kidToWorld(w, side * 86, 412 - lift);
  const L1 = 124, L2 = 126, maxd = L1 + L2 - 3;
  let dx = tx - p.x, dy = ty - p.y, d = Math.hypot(dx, dy) || 1, hx = tx, hy = ty;
  if (d > maxd) { hx = p.x + dx / d * maxd; hy = p.y + dy / d * maxd; d = maxd; }
  d = Math.max(d, 45);
  const a0 = Math.atan2(hy - p.y, hx - p.x);
  const A = Math.acos(clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1));
  let ex = p.x + Math.cos(a0 + A) * L1, ey = p.y + Math.sin(a0 + A) * L1;
  const ex2 = p.x + Math.cos(a0 - A) * L1, ey2 = p.y + Math.sin(a0 - A) * L1;
  if (ey2 > ey) { ex = ex2; ey = ey2; }
  armSeg(c, w, p.x, p.y, ex, ey, 19, 15);
  armSeg(c, w, ex, ey, hx, hy, 15, 12);
  const fa = Math.atan2(hy - ey, hx - ex);
  c.save(); c.translate(hx, hy); c.rotate(fa);
  const g = c.createRadialGradient(-4, -5, 2, 0, 0, 18);
  g.addColorStop(0, w.skinL); g.addColorStop(1, w.skinD);
  c.fillStyle = g; ellipse(c, 2, 0, 16, 13); c.fill();
  for (let i = -1; i <= 1; i++) { circle(c, 15, i * 7.5, 6.2); c.fill(); }
  c.restore();
}
