'use strict';
// ---- 動かない背景（タイルの壁・床・窓・鏡・シャワー・棚・湯船） ----

function renderBG() {
  const c = G.bg; c.width = Math.round(G.W * G.dpr); c.height = Math.round(G.H * G.dpr);
  const x = c.getContext('2d');
  x.setTransform(G.dpr * G.s, 0, 0, G.dpr * G.s, G.dpr * G.ox, G.dpr * G.oy);
  const X0 = G.x0 - 4, X1 = G.x1 + 4, Y0 = G.y0 - 4, Y1 = G.y1 + 4;
  drawWall(x, X0, X1, Y0);
  drawFloor(x, X0, X1, Y1);
  drawWindowStatic(x);
  drawMirror(x);
  drawShelf(x);
  drawShower(x);
  drawTubStatic(x, X1);
  // 窓からのやわらかい光
  let g = x.createRadialGradient(210, 120, 20, 210, 120, 950);
  g.addColorStop(0, 'rgba(255,250,232,0.32)'); g.addColorStop(0.45, 'rgba(255,248,230,0.08)'); g.addColorStop(1, 'rgba(255,248,230,0)');
  x.fillStyle = g; x.fillRect(X0, Y0, X1 - X0, Y1 - Y0);
  // 周辺減光
  g = x.createRadialGradient(500, 400, 320, 500, 420, Math.max(X1 - X0, Y1 - Y0) * 0.78);
  g.addColorStop(0, 'rgba(30,40,50,0)'); g.addColorStop(1, 'rgba(30,40,50,0.3)');
  x.fillStyle = g; x.fillRect(X0, Y0, X1 - X0, Y1 - Y0);
}

function drawWall(x, X0, X1, Y0) {
  const T = 50, top = Math.max(Y0, CEIL_Y);
  if (Y0 < CEIL_Y) {
    const g = x.createLinearGradient(0, Y0, 0, CEIL_Y);
    g.addColorStop(0, '#e4e6e3'); g.addColorStop(1, '#d3d6d3');
    x.fillStyle = g; x.fillRect(X0, Y0, X1 - X0, CEIL_Y - Y0);
    if (CEIL_Y - 70 > Y0) {
      softBlob(x, 520, CEIL_Y - 55, 220, 'rgba(255,250,235,0.7)', 'rgba(255,250,235,0)');
      x.fillStyle = '#fffdf6'; ellipse(x, 520, CEIL_Y - 45, 85, 16); x.fill();
      x.strokeStyle = 'rgba(150,150,140,0.35)'; x.lineWidth = 2; x.stroke();
    }
  }
  x.fillStyle = '#c5cac6'; x.fillRect(X0, top, X1 - X0, FLOOR_Y - top);
  for (let ty = Math.floor(top / T) * T; ty < 500; ty += T) {
    for (let tx = Math.floor(X0 / T) * T; tx < X1; tx += T) {
      const h = hash2(tx, ty), b = 232 + h * 9;
      const g = x.createLinearGradient(tx, ty, tx + T * 0.6, ty + T);
      g.addColorStop(0, `rgb(${b + 9 | 0},${b + 11 | 0},${b + 8 | 0})`);
      g.addColorStop(1, `rgb(${b - 7 | 0},${b - 4 | 0},${b - 7 | 0})`);
      x.fillStyle = g; rrect(x, tx + 1.4, ty + 1.4, T - 2.8, T - 2.8, 2.5); x.fill();
      x.fillStyle = 'rgba(255,255,255,0.5)'; x.fillRect(tx + 5, ty + 3.5, T - 16, 1.5);
    }
  }
  // 床近くの小さなモザイクタイル
  const M = 25;
  for (let ty = 500; ty < FLOOR_Y; ty += M) {
    for (let tx = Math.floor(X0 / M) * M; tx < X1; tx += M) {
      const h = hash2(tx * 3.1, ty * 1.7);
      const col = h < 0.33 ? '168,206,214' : h < 0.66 ? '186,220,226' : '154,196,206';
      x.fillStyle = `rgb(${col})`; rrect(x, tx + 1.2, ty + 1.2, M - 2.4, M - 2.4, 2); x.fill();
      x.fillStyle = 'rgba(255,255,255,0.45)'; x.fillRect(tx + 3, ty + 2.6, M - 9, 1.2);
    }
  }
  const g = x.createLinearGradient(0, FLOOR_Y - 60, 0, FLOOR_Y);
  g.addColorStop(0, 'rgba(40,50,60,0)'); g.addColorStop(1, 'rgba(40,50,60,0.2)');
  x.fillStyle = g; x.fillRect(X0, FLOOR_Y - 60, X1 - X0, 60);
}

function drawFloor(x, X0, X1, Y1) {
  const HZ = 300, D = FLOOR_Y - HZ, VPX = 500, TW = 64;
  x.fillStyle = '#a9b3ba'; x.fillRect(X0, FLOOR_Y, X1 - X0, Y1 - FLOOR_Y);
  const rows = [];
  for (let k = 0; k < 9; k++) { const y = HZ + D / (1 - 0.105 * k); rows.push(y); if (y > Y1) break; }
  const iMin = Math.floor((X0 - VPX) / TW) - 1, iMax = Math.ceil((X1 - VPX) / TW) + 1;
  for (let r = 0; r < rows.length - 1; r++) {
    const ya = rows[r], yb = rows[r + 1], fa = (ya - HZ) / D, fb = (yb - HZ) / D;
    for (let i = iMin; i <= iMax; i++) {
      const xa0 = VPX + i * TW * fa, xa1 = VPX + (i + 1) * TW * fa, xb0 = VPX + i * TW * fb, xb1 = VPX + (i + 1) * TW * fb;
      if (Math.max(xa1, xb1) < X0 || Math.min(xa0, xb0) > X1) continue;
      const v = 172 + hash2(i, r) * 12;
      const g = x.createLinearGradient(0, ya, 0, yb);
      g.addColorStop(0, `rgb(${v - 4 | 0},${v + 4 | 0},${v + 10 | 0})`);
      g.addColorStop(1, `rgb(${v - 12 | 0},${v - 4 | 0},${v + 2 | 0})`);
      x.fillStyle = g;
      x.beginPath(); x.moveTo(xa0, ya); x.lineTo(xa1, ya); x.lineTo(xb1, yb); x.lineTo(xb0, yb); x.closePath(); x.fill();
    }
  }
  // 目地
  x.strokeStyle = 'rgba(110,122,132,0.75)';
  for (let r = 0; r < rows.length; r++) { x.lineWidth = 1.2 + r * 0.5; x.beginPath(); x.moveTo(X0, rows[r]); x.lineTo(X1, rows[r]); x.stroke(); }
  for (let i = iMin; i <= iMax; i++) {
    const yb = Math.max(Y1, rows[rows.length - 1]);
    x.lineWidth = 1.6; x.beginPath(); x.moveTo(VPX + i * TW, FLOOR_Y); x.lineTo(VPX + i * TW * (yb - HZ) / D, yb); x.stroke();
  }
  // すべり止めのつぶつぶ
  const r = rng(17);
  for (let i = 0; i < 2600; i++) {
    const px = X0 + r() * (X1 - X0), py = FLOOR_Y + r() * (Y1 - FLOOR_Y), s = 0.6 + (py - FLOOR_Y) / 260;
    x.fillStyle = r() < 0.5 ? 'rgba(255,255,255,0.13)' : 'rgba(40,50,60,0.08)';
    x.fillRect(px, py, s, s * 0.6);
  }
  // ぬれた床の映り込み（窓）
  x.save(); x.translate(205, 600); x.scale(1, 3.2);
  softBlob(x, 0, 0, 85, 'rgba(255,253,240,0.2)', 'rgba(255,253,240,0)');
  x.restore();
  // 壁ぎわの影
  let g = x.createLinearGradient(0, FLOOR_Y, 0, FLOOR_Y + 45);
  g.addColorStop(0, 'rgba(40,50,60,0.25)'); g.addColorStop(1, 'rgba(40,50,60,0)');
  x.fillStyle = g; x.fillRect(X0, FLOOR_Y, X1 - X0, 45);
  x.fillStyle = '#c9d0d4'; x.fillRect(X0, FLOOR_Y - 3, X1 - X0, 4);
  // 排水口
  x.save(); x.translate(470, 772);
  x.fillStyle = chromeGrad(x, -36, 0, 36, 0); ellipse(x, 0, 0, 36, 9); x.fill();
  x.fillStyle = '#5f676d'; ellipse(x, 0, 0, 29, 6.5); x.fill();
  x.strokeStyle = '#c3c9cd'; x.lineWidth = 2;
  for (let i = -3; i <= 3; i++) { x.beginPath(); x.moveTo(i * 7.5, -5.5 + Math.abs(i) * 0.6); x.lineTo(i * 7.5, 5.5 - Math.abs(i) * 0.6); x.stroke(); }
  x.restore();
}

function drawWindowStatic(x) {
  x.fillStyle = 'rgba(60,70,80,0.16)'; rrect(x, 98, 30, 216, 182, 7); x.fill();
  let g = x.createLinearGradient(0, 34, 0, 202);
  g.addColorStop(0, '#f6f7f5'); g.addColorStop(1, '#c9cecc');
  x.fillStyle = g; rrect(x, 104, 34, 204, 168, 5); x.fill();
  g = x.createLinearGradient(0, 46, 0, 190);
  g.addColorStop(0, '#eef7ff'); g.addColorStop(0.6, '#fbfbf2'); g.addColorStop(1, '#fff0cf');
  x.fillStyle = g; x.fillRect(116, 46, 180, 144);
  const r = rng(3);
  for (let i = 0; i < 1100; i++) {
    x.fillStyle = r() < 0.55 ? 'rgba(255,255,255,0.3)' : 'rgba(150,165,175,0.07)';
    x.fillRect(116 + r() * 180, 46 + r() * 144, 1.3, 1.3);
  }
  x.fillStyle = chromeGrad(x, 200, 0, 213, 0); x.fillRect(200, 46, 13, 144);
  x.fillStyle = '#b4bbc0'; rrect(x, 197, 112, 19, 12, 4); x.fill();
  x.fillStyle = 'rgba(255,255,255,0.7)'; x.fillRect(199, 113, 15, 2);
  x.fillStyle = 'rgba(0,0,0,0.12)'; x.fillRect(104, 202, 204, 6);
}

function drawMirror(x) {
  const mx = 392, my = 112, mw = 176, mh = 222;
  x.fillStyle = 'rgba(40,50,60,0.18)'; rrect(x, mx - 1, my + 5, mw + 6, mh + 4, 8); x.fill();
  x.fillStyle = chromeGrad(x, mx, my, mx + mw, my + mh); rrect(x, mx, my, mw, mh, 7); x.fill();
  x.save(); rrect(x, mx + 5, my + 5, mw - 10, mh - 10, 4); x.clip();
  const clear = x.createLinearGradient(mx, my, mx + mw, my + mh);
  clear.addColorStop(0, '#c8d5db'); clear.addColorStop(0.5, '#aebfc7'); clear.addColorStop(1, '#93a6b0');
  x.fillStyle = clear; x.fillRect(mx, my, mw, mh);
  softBlob(x, 470, 150, 70, 'rgba(255,250,235,0.7)', 'rgba(255,250,235,0)');
  softBlob(x, 430, 300, 60, 'rgba(240,200,170,0.35)', 'rgba(240,200,170,0)');
  softBlob(x, 530, 300, 60, 'rgba(240,200,170,0.35)', 'rgba(240,200,170,0)');
  // くもり
  x.fillStyle = 'rgba(234,240,243,0.74)'; x.fillRect(mx, my, mw, mh);
  // くもりに指でかいたにこにこ
  x.strokeStyle = clear; x.lineCap = 'round'; x.lineWidth = 8;
  circle(x, 480, 190, 34); x.stroke();
  x.lineWidth = 9; x.beginPath(); x.moveTo(468, 180); x.lineTo(468, 182); x.moveTo(492, 180); x.lineTo(492, 182); x.stroke();
  x.lineWidth = 7; x.beginPath(); x.arc(480, 192, 17, 0.25 * Math.PI, 0.75 * Math.PI); x.stroke();
  // しずくのすじ
  x.lineWidth = 2.2;
  for (const [sx, sy, len] of [[452, 216, 46], [503, 214, 70], [480, 226, 30]]) {
    x.beginPath(); x.moveTo(sx, sy); x.lineTo(sx + 1, sy + len); x.stroke();
    x.fillStyle = 'rgba(255,255,255,0.75)'; circle(x, sx + 1, sy + len + 2, 2.6); x.fill();
  }
  const r = rng(8);
  for (let i = 0; i < 160; i++) {
    const px = mx + r() * mw, py = my + r() * mh, s = 0.5 + r() * 1.6;
    x.fillStyle = 'rgba(255,255,255,0.55)'; circle(x, px, py, s); x.fill();
    x.fillStyle = 'rgba(120,140,150,0.25)'; circle(x, px + s * 0.3, py + s * 0.4, s * 0.6); x.fill();
  }
  const sh = x.createLinearGradient(mx, my, mx + 80, my + 120);
  sh.addColorStop(0, 'rgba(255,255,255,0.25)'); sh.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = sh; x.fillRect(mx, my, mw, mh);
  x.restore();
}

function bottle(x, cx, base, w, h, col, colL, colD, mark) {
  x.fillStyle = 'rgba(40,50,60,0.12)'; rrect(x, cx - w / 2 + 3, base - h + 4, w, h, 9); x.fill();
  let g = x.createLinearGradient(cx - w / 2, 0, cx + w / 2, 0);
  g.addColorStop(0, colD); g.addColorStop(0.28, col); g.addColorStop(0.45, colL); g.addColorStop(1, colD);
  x.fillStyle = g; rrect(x, cx - w / 2, base - h, w, h, 9); x.fill();
  // ポンプ
  x.fillStyle = chromeGrad(x, cx - 6, 0, cx + 6, 0); x.fillRect(cx - 5, base - h - 16, 10, 18);
  g = x.createLinearGradient(0, base - h - 28, 0, base - h - 16);
  g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#d6d8d8');
  x.fillStyle = g; rrect(x, cx - 11, base - h - 28, 22, 12, 4); x.fill();
  x.fillRect(cx - 24, base - h - 25, 16, 6);
  // ラベル（絵だけ）
  x.fillStyle = 'rgba(255,255,255,0.88)'; rrect(x, cx - w / 2 + 5, base - h * 0.68, w - 10, h * 0.42, 5); x.fill();
  const my = base - h * 0.47;
  if (mark === 'flower') {
    x.fillStyle = colD;
    for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; circle(x, cx + Math.cos(a) * 5, my + Math.sin(a) * 5, 3.8); x.fill(); }
    x.fillStyle = '#ffd34d'; circle(x, cx, my, 3); x.fill();
  } else {
    x.fillStyle = colD; x.beginPath(); x.moveTo(cx, my - 9);
    x.quadraticCurveTo(cx + 8, my + 1, cx, my + 7); x.quadraticCurveTo(cx - 8, my + 1, cx, my - 9); x.fill();
  }
  x.fillStyle = 'rgba(255,255,255,0.45)'; rrect(x, cx - w / 2 + 6, base - h + 6, 4, h - 14, 2); x.fill();
}

function drawShelf(x) {
  bottle(x, 136, 329, 34, 80, '#f5a3b5', '#ffd2dc', '#d07790', 'flower');
  bottle(x, 182, 329, 34, 88, '#93d6c1', '#c9f0e2', '#62a990', 'drop');
  bottle(x, 230, 329, 30, 62, '#f3e4c4', '#fff6e2', '#c9b48c', 'flower');
  let g = x.createLinearGradient(0, 328, 0, 338);
  g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#d9dcda');
  x.fillStyle = g; rrect(x, 100, 328, 196, 10, 3); x.fill();
  x.fillStyle = 'rgba(30,40,50,0.14)'; x.fillRect(104, 338, 188, 5);
}

function drawShower(x) {
  // スライドバー
  x.fillStyle = 'rgba(40,50,60,0.12)'; rrect(x, 66, 146, 12, 300, 6); x.fill();
  x.fillStyle = chromeGrad(x, 62, 0, 74, 0); rrect(x, 62, 140, 12, 300, 6); x.fill();
  for (const y of [140, 432]) { x.fillStyle = chromeGrad(x, 56, 0, 80, 0); rrect(x, 56, y - 6, 24, 16, 5); x.fill(); }
  // ホース
  x.lineCap = 'round'; x.lineJoin = 'round';
  const hose = () => { x.beginPath(); x.moveTo(86, 238); x.bezierCurveTo(70, 430, 40, 540, 110, 540); x.bezierCurveTo(150, 540, 130, 490, 112, 470); };
  x.strokeStyle = 'rgba(40,50,60,0.15)'; x.lineWidth = 10; x.save(); x.translate(3, 4); hose(); x.stroke(); x.restore();
  x.strokeStyle = '#8f989f'; x.lineWidth = 9; hose(); x.stroke();
  x.strokeStyle = '#e7ebee'; x.lineWidth = 3; x.save(); x.translate(-1.5, -1); hose(); x.stroke(); x.restore();
  // ホルダーとヘッド
  x.fillStyle = chromeGrad(x, 60, 0, 92, 0); rrect(x, 60, 168, 32, 18, 6); x.fill();
  x.save(); x.translate(88, 210); x.rotate(-0.12);
  x.fillStyle = chromeGrad(x, -8, 0, 8, 0); rrect(x, -7, -44, 14, 76, 7); x.fill();
  x.restore();
  x.save(); x.translate(94, 158); x.rotate(-0.35);
  x.fillStyle = chromeGrad(x, -30, -12, 30, 12); ellipse(x, 0, 0, 30, 15); x.fill();
  x.fillStyle = '#d9dfe3'; ellipse(x, 2, 4, 24, 9); x.fill();
  x.fillStyle = 'rgba(90,100,110,0.6)';
  for (let i = -3; i <= 3; i++) for (let j = -1; j <= 1; j++) { circle(x, 2 + i * 5.5, 4 + j * 3.5, 0.9); x.fill(); }
  x.restore();
  // 混合水栓
  x.fillStyle = 'rgba(40,50,60,0.15)'; rrect(x, 114, 456, 192, 26, 12); x.fill();
  x.fillStyle = chromeGrad(x, 0, 449, 0, 477); rrect(x, 112, 449, 192, 28, 13); x.fill();
  for (const [kx, col] of [[108, '#e2524f'], [306, '#4f8fe2']]) {
    const g = x.createRadialGradient(kx - 5, 458, 2, kx, 463, 19);
    g.addColorStop(0, '#ffffff'); g.addColorStop(0.5, '#c7cdd2'); g.addColorStop(1, '#7f878e');
    x.fillStyle = g; circle(x, kx, 463, 19); x.fill();
    x.strokeStyle = 'rgba(90,100,110,0.45)'; x.lineWidth = 1.2;
    for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; x.beginPath(); x.moveTo(kx + Math.cos(a) * 12, 463 + Math.sin(a) * 12); x.lineTo(kx + Math.cos(a) * 18, 463 + Math.sin(a) * 18); x.stroke(); }
    x.fillStyle = col; circle(x, kx, 463, 4); x.fill();
  }
  x.fillStyle = chromeGrad(x, 199, 0, 216, 0); rrect(x, 199, 472, 17, 18, 5); x.fill();
  x.fillStyle = '#4c555c'; ellipse(x, 207.5, 490, 6, 2.2); x.fill();
}

function drawTubStatic(x, X1) {
  const L = 742, BR = 762, top = 457, base = 706, W = X1 - L + 30;
  let g = x.createLinearGradient(0, base - 6, 0, base + 26);
  g.addColorStop(0, 'rgba(30,40,50,0.35)'); g.addColorStop(1, 'rgba(30,40,50,0)');
  x.fillStyle = g; x.fillRect(L + 2, base - 6, W + 20, 32);
  // 手すり
  x.fillStyle = 'rgba(40,50,60,0.14)'; rrect(x, 812, 330, 160, 13, 6); x.fill();
  x.fillStyle = chromeGrad(x, 0, 322, 0, 336); rrect(x, 808, 322, 160, 13, 6); x.fill();
  for (const mx of [808, 960]) { x.fillStyle = chromeGrad(x, mx - 6, 0, mx + 10, 0); ellipse(x, mx + 2, 328, 9, 13); x.fill(); }
  // 奥のふち・内壁
  x.fillStyle = '#f2efe7'; x.fillRect(BR, 414, W, 12);
  x.fillStyle = 'rgba(255,255,255,0.7)'; x.fillRect(BR, 414, W, 2);
  g = x.createLinearGradient(0, 425, 0, 436);
  g.addColorStop(0, '#cdc8bd'); g.addColorStop(1, '#e2ddd3');
  x.fillStyle = g; x.fillRect(BR, 425, W, 10);
  // 左の端面
  g = x.createLinearGradient(L, 0, BR, 0);
  g.addColorStop(0, '#f7f5ef'); g.addColorStop(1, '#ddd9cf');
  x.fillStyle = g; x.beginPath(); x.moveTo(L, top); x.lineTo(BR, 414); x.lineTo(BR + 14, 414); x.lineTo(L + 16, top); x.closePath(); x.fill();
  // 手前のふちとエプロン
  g = x.createLinearGradient(0, top - 2, 0, top + 24);
  g.addColorStop(0, '#fffdf8'); g.addColorStop(0.5, '#f1eee6'); g.addColorStop(1, '#ddd8ce');
  x.fillStyle = g; rrect(x, L, top - 2, W, 26, 11); x.fill();
  g = x.createLinearGradient(0, top + 22, 0, base);
  g.addColorStop(0, '#efebe3'); g.addColorStop(0.7, '#e2ded5'); g.addColorStop(1, '#cbc6bb');
  x.fillStyle = g; x.fillRect(L + 3, top + 22, W, base - top - 22);
  g = x.createLinearGradient(L, 0, L + 40, 0);
  g.addColorStop(0, 'rgba(255,255,255,0.5)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(L + 3, top + 22, 40, base - top - 22);
  x.strokeStyle = 'rgba(120,110,95,0.14)'; x.lineWidth = 2;
  x.beginPath(); x.moveTo(L + 3, top + 24); x.lineTo(X1 + 30, top + 24); x.moveTo(L + 3, base - 14); x.lineTo(X1 + 30, base - 14); x.stroke();
  x.fillStyle = 'rgba(255,255,255,0.85)'; x.fillRect(L + 10, top + 1, W, 2.5);
}
