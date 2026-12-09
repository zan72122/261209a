'use strict';
// ---- 動かない背景（地面・植え込み・すべり台・砂場・洗い場・水道）を一度だけ描く ----
Scene.buildBG = function () {
  const [c, x] = U.canvas(G.W * G.dpr, G.H * G.dpr);
  Scene.bg = c; Scene.bgCtx = x;
  G.worldTransform(x);
  const rnd = U.mulberry32(2024);
  const X0 = G.vx0 - 20, X1 = G.vx1 + 20, Y1 = G.vy1 + 20;

  // 公園の土の地面
  let g = x.createLinearGradient(0, 450, 0, 650);
  g.addColorStop(0, '#b4a684'); g.addColorStop(1, '#cbb991');
  x.fillStyle = g; x.fillRect(X0, 448, X1 - X0, 210);
  for (let i = 0; i < 3500; i++) {
    const px = X0 + rnd() * (X1 - X0), py = 452 + rnd() * 200;
    x.fillStyle = rnd() > 0.5 ? 'rgba(120,100,70,0.22)' : 'rgba(235,225,200,0.25)';
    x.fillRect(px, py, 1 + rnd() * 2, 1 + rnd() * 1.4);
  }
  // 草
  for (let i = 0; i < 900; i++) {
    const side = rnd();
    const px = side < 0.4 ? X0 + rnd() * 260 : side < 0.8 ? X1 - rnd() * 260 : X0 + rnd() * (X1 - X0);
    const py = side < 0.8 ? 470 + rnd() * 160 : 458 + rnd() * 22;
    x.strokeStyle = U.rgba(U.mix([70, 120, 50], [140, 180, 80], rnd()), 0.8);
    x.lineWidth = 1.4;
    x.beginPath(); x.moveTo(px, py); x.lineTo(px + (rnd() - 0.5) * 5, py - 5 - rnd() * 8); x.stroke();
  }

  // 植え込み（奥の境界）
  x.fillStyle = 'rgba(40,50,30,0.35)';
  x.fillRect(X0, 452, X1 - X0, 10);
  for (let bx = X0 - 30; bx < X1 + 30; bx += 46 + rnd() * 20) {
    for (let k = 0; k < 4; k++) {
      const px = bx + rnd() * 40, py = 432 + rnd() * 18, r = 18 + rnd() * 16;
      const base = U.mix([50, 92, 50], [92, 140, 70], rnd());
      const gg = x.createRadialGradient(px - r * 0.3, py - r * 0.4, r * 0.1, px, py, r);
      gg.addColorStop(0, U.rgba(base, 1, 1.2)); gg.addColorStop(1, U.rgba(base, 1, 0.7));
      x.fillStyle = gg; x.beginPath(); x.arc(px, py, r, 0, Math.PI * 2); x.fill();
    }
  }

  Scene.paintSlide(x);
  Scene.paintSandbox(x, rnd);
  Scene.paintPad(x, rnd, X0, X1, Y1);
  Scene.paintFaucet(x);
};

Scene.paintSlide = function (x) {
  // 地面の影
  x.fillStyle = 'rgba(60,50,35,0.22)';
  x.beginPath(); x.ellipse(1320, 612, 170, 14, 0, 0, Math.PI * 2); x.fill();
  x.lineCap = 'round';
  // はしご
  x.strokeStyle = '#2f6fb3'; x.lineWidth = 6;
  x.beginPath(); x.moveTo(1178, 614); x.lineTo(1196, 438); x.moveTo(1214, 614); x.lineTo(1232, 438); x.stroke();
  x.strokeStyle = '#d9dde2'; x.lineWidth = 4;
  for (let i = 1; i < 8; i++) {
    const t = i / 8;
    x.beginPath(); x.moveTo(U.lerp(1178, 1196, t), U.lerp(614, 438, t)); x.lineTo(U.lerp(1214, 1232, t), U.lerp(614, 438, t)); x.stroke();
  }
  // 支柱
  x.strokeStyle = '#2f6fb3'; x.lineWidth = 6;
  x.beginPath(); x.moveTo(1262, 446); x.lineTo(1262, 612); x.moveTo(1356, 528); x.lineTo(1356, 612); x.moveTo(1444, 596); x.lineTo(1444, 612); x.stroke();
  // 台
  x.fillStyle = '#c94a3d'; x.fillRect(1188, 432, 80, 12);
  x.fillStyle = '#9e3329'; x.fillRect(1188, 444, 80, 4);
  // 手すり
  x.strokeStyle = '#f2c230'; x.lineWidth = 5;
  x.beginPath(); x.moveTo(1192, 434); x.lineTo(1192, 404); x.quadraticCurveTo(1192, 392, 1204, 392); x.lineTo(1252, 392); x.quadraticCurveTo(1264, 392, 1264, 404); x.lineTo(1264, 434); x.stroke();
  // すべる面（ステンレス）
  x.beginPath();
  x.moveTo(1258, 430); x.bezierCurveTo(1320, 440, 1380, 560, 1462, 580);
  x.lineTo(1462, 602); x.bezierCurveTo(1376, 584, 1314, 464, 1258, 454); x.closePath();
  const st = x.createLinearGradient(1258, 430, 1300, 470);
  st.addColorStop(0, '#f4f6f8'); st.addColorStop(0.5, '#b8bec6'); st.addColorStop(1, '#e8ecef');
  x.fillStyle = st; x.fill();
  x.strokeStyle = '#e8792f'; x.lineWidth = 6;
  x.beginPath(); x.moveTo(1258, 428); x.bezierCurveTo(1320, 438, 1380, 558, 1462, 578); x.stroke();
  x.strokeStyle = '#c65f22'; x.lineWidth = 4;
  x.beginPath(); x.moveTo(1258, 455); x.bezierCurveTo(1314, 465, 1376, 585, 1462, 603); x.stroke();
  x.strokeStyle = 'rgba(255,255,255,0.7)'; x.lineWidth = 2;
  x.beginPath(); x.moveTo(1268, 440); x.bezierCurveTo(1326, 452, 1384, 566, 1456, 586); x.stroke();
};

Scene.SB = { bl: 236, br: 716, by: 506, fl: 184, fr: 768, fy: 588 };

Scene.paintSandbox = function (x, rnd) {
  const S = Scene.SB;
  // 砂
  x.beginPath();
  x.moveTo(S.bl, S.by); x.lineTo(S.br, S.by); x.lineTo(S.fr, S.fy + 4); x.lineTo(S.fl, S.fy + 4); x.closePath();
  const g = x.createLinearGradient(0, S.by, 0, S.fy);
  g.addColorStop(0, '#d4bf95'); g.addColorStop(1, '#e2cea6');
  x.fillStyle = g; x.fill();
  x.save(); x.clip();
  for (let i = 0; i < 3800; i++) {
    const px = S.fl + rnd() * (S.fr - S.fl), py = S.by + rnd() * (S.fy - S.by + 6);
    const v = rnd();
    x.fillStyle = v < 0.4 ? 'rgba(150,120,80,0.3)' : v < 0.8 ? 'rgba(250,240,215,0.35)' : 'rgba(110,90,60,0.3)';
    x.fillRect(px, py, 1 + rnd() * 1.6, 1 + rnd());
  }
  // 掘ったあと（しめった砂）
  x.fillStyle = 'rgba(140,112,74,0.45)';
  x.beginPath(); x.ellipse(360, 532, 34, 9, 0, 0, Math.PI * 2); x.fill();
  x.fillStyle = 'rgba(90,70,45,0.35)';
  x.beginPath(); x.ellipse(362, 534, 22, 5, 0, 0, Math.PI * 2); x.fill();
  // 足あと
  for (let i = 0; i < 14; i++) {
    const px = 260 + rnd() * 440, py = 520 + rnd() * 60;
    x.fillStyle = 'rgba(150,125,85,0.28)';
    x.beginPath(); x.ellipse(px, py, 7, 3, 0, 0, Math.PI * 2); x.fill();
  }
  x.restore();
  // 砂山とトンネル
  let m = x.createRadialGradient(440, 530, 10, 452, 548, 90);
  m.addColorStop(0, '#ead8b2'); m.addColorStop(0.7, '#d6c094'); m.addColorStop(1, 'rgba(190,165,120,0)');
  x.fillStyle = m; x.beginPath(); x.ellipse(452, 550, 86, 34, 0, Math.PI, 0); x.ellipse(452, 550, 86, 8, 0, 0, Math.PI); x.fill();
  x.fillStyle = '#4a3a28';
  x.beginPath(); x.ellipse(452, 553, 15, 12, 0, Math.PI, 0); x.lineTo(467, 556); x.lineTo(437, 556); x.fill();
  // プリン型の砂
  for (const [px, py] of [[592, 546], [624, 552]]) {
    x.fillStyle = '#c9b184';
    x.beginPath(); x.moveTo(px - 15, py); x.lineTo(px - 11, py - 18); x.lineTo(px + 11, py - 18); x.lineTo(px + 15, py); x.closePath(); x.fill();
    x.fillStyle = '#dcc69c'; x.beginPath(); x.ellipse(px, py - 18, 11, 3.5, 0, 0, Math.PI * 2); x.fill();
    x.fillStyle = 'rgba(120,95,60,0.3)'; x.fillRect(px + 4, py - 17, 9, 17);
  }
  // 赤いバケツ
  const bx = 676, by = 566;
  x.fillStyle = 'rgba(80,60,40,0.3)'; x.beginPath(); x.ellipse(bx + 6, by + 2, 24, 6, 0, 0, Math.PI * 2); x.fill();
  const bg = x.createLinearGradient(bx - 20, 0, bx + 20, 0);
  bg.addColorStop(0, '#ef5d4f'); bg.addColorStop(0.4, '#e2392d'); bg.addColorStop(1, '#a5231b');
  x.fillStyle = bg;
  x.beginPath(); x.moveTo(bx - 20, by - 34); x.lineTo(bx + 20, by - 34); x.lineTo(bx + 15, by); x.lineTo(bx - 15, by); x.closePath(); x.fill();
  x.fillStyle = '#8c1d16'; x.beginPath(); x.ellipse(bx, by - 34, 20, 6, 0, 0, Math.PI * 2); x.fill();
  x.fillStyle = '#c9b184'; x.beginPath(); x.ellipse(bx, by - 33, 16, 4, 0, 0, Math.PI * 2); x.fill();
  x.strokeStyle = '#f0f0f0'; x.lineWidth = 2;
  x.beginPath(); x.arc(bx, by - 30, 20, Math.PI * 1.1, Math.PI * 1.9); x.stroke();
  // 黄色いスコップ
  x.save(); x.translate(296, 574); x.rotate(-0.35);
  x.fillStyle = 'rgba(80,60,40,0.25)'; x.beginPath(); x.ellipse(4, 4, 30, 6, 0, 0, Math.PI * 2); x.fill();
  x.fillStyle = '#f6c62c'; x.beginPath(); x.ellipse(-12, 0, 14, 8, 0, 0, Math.PI * 2); x.fill();
  x.fillStyle = '#d9a514'; x.fillRect(0, -2.5, 30, 5);
  x.beginPath(); x.ellipse(32, 0, 5, 4, 0, 0, Math.PI * 2); x.fill();
  x.restore();
  // 奥と左右の木枠
  const wood = (x0, y0, x1, y1, x2, y2, x3, y3, col) => {
    x.fillStyle = col; x.beginPath(); x.moveTo(x0, y0); x.lineTo(x1, y1); x.lineTo(x2, y2); x.lineTo(x3, y3); x.closePath(); x.fill();
  };
  wood(S.bl - 8, S.by - 8, S.br + 8, S.by - 8, S.br + 8, S.by - 1, S.bl - 8, S.by - 1, '#c7a77a');
  wood(S.bl - 8, S.by - 1, S.br + 8, S.by - 1, S.br + 8, S.by + 5, S.bl - 8, S.by + 5, '#8b6c47');
  wood(S.bl - 8, S.by - 8, S.bl, S.by - 8, S.fl + 8, S.fy, S.fl - 8, S.fy, '#b8966a');
  wood(S.br, S.by - 8, S.br + 8, S.by - 8, S.fr + 8, S.fy, S.fr - 8, S.fy, '#a88660');
};

// 砂場の手前の木枠（中の子どもより手前に毎フレーム描く）
Scene.drawSandboxFront = function (ctx) {
  const S = Scene.SB;
  ctx.fillStyle = '#d2b385';
  ctx.fillRect(S.fl - 10, S.fy - 4, S.fr - S.fl + 20, 9);
  const g = ctx.createLinearGradient(0, S.fy + 5, 0, S.fy + 30);
  g.addColorStop(0, '#a6825a'); g.addColorStop(1, '#7d5f3e');
  ctx.fillStyle = g;
  ctx.fillRect(S.fl - 10, S.fy + 5, S.fr - S.fl + 20, 25);
  ctx.strokeStyle = 'rgba(70,50,30,0.35)'; ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 0; i < 3; i++) { ctx.moveTo(S.fl - 6, S.fy + 11 + i * 7); ctx.lineTo(S.fr + 6, S.fy + 11 + i * 7 + (i - 1)); }
  ctx.stroke();
  ctx.fillStyle = 'rgba(40,30,20,0.25)';
  ctx.fillRect(S.fl - 10, S.fy + 30, S.fr - S.fl + 20, 5);
};

Scene.paintPad = function (x, rnd, X0, X1, Y1) {
  const top = 640;
  // 縁石
  x.fillStyle = '#d6d3cc'; x.fillRect(X0, top - 10, X1 - X0, 8);
  x.fillStyle = '#a8a59e'; x.fillRect(X0, top - 2, X1 - X0, 8);
  // コンクリート
  const g = x.createLinearGradient(0, top, 0, 1000);
  g.addColorStop(0, '#b3b1aa'); g.addColorStop(1, '#c9c7c0');
  x.fillStyle = g; x.fillRect(X0, top + 6, X1 - X0, Y1 - top);
  for (let i = 0; i < 26; i++) {
    const px = X0 + rnd() * (X1 - X0), py = top + 20 + rnd() * (Y1 - top - 20), r = 30 + rnd() * 90;
    const sg = x.createRadialGradient(px, py, 0, px, py, r);
    const dark = rnd() > 0.4;
    sg.addColorStop(0, dark ? 'rgba(90,88,80,0.07)' : 'rgba(240,238,230,0.08)'); sg.addColorStop(1, 'rgba(0,0,0,0)');
    x.save(); x.translate(px, py); x.scale(1, 0.4); x.translate(-px, -py);
    x.fillStyle = sg; x.beginPath(); x.arc(px, py, r, 0, Math.PI * 2); x.fill(); x.restore();
  }
  const n = Math.round((X1 - X0) * (Y1 - top) / 60);
  for (let i = 0; i < n; i++) {
    const px = X0 + rnd() * (X1 - X0), py = top + 6 + rnd() * (Y1 - top);
    const v = rnd();
    x.fillStyle = v < 0.45 ? 'rgba(100,98,92,0.28)' : v < 0.9 ? 'rgba(232,230,224,0.3)' : 'rgba(70,68,62,0.35)';
    const sz = 0.8 + rnd() * 1.8 * (0.6 + (py - top) / 700);
    x.fillRect(px, py, sz, sz * 0.8);
  }
  // 目地（遠近）
  x.lineWidth = 2;
  const vpX = 800, vpY = -500;
  for (let k = -5; k <= 4; k++) {
    const xb = 800 + 560 * (k + 0.5);
    const xt = vpX + (xb - vpX) * (top + 6 - vpY) / (1000 - vpY);
    const xe = vpX + (xb - vpX) * (Y1 - vpY) / (1000 - vpY);
    x.strokeStyle = 'rgba(85,82,76,0.45)';
    x.beginPath(); x.moveTo(xt, top + 6); x.lineTo(xe, Y1); x.stroke();
  }
  for (const jy of [775, 905]) {
    x.fillStyle = 'rgba(85,82,76,0.4)'; x.fillRect(X0, jy, X1 - X0, 2);
    x.fillStyle = 'rgba(240,238,232,0.35)'; x.fillRect(X0, jy + 2, X1 - X0, 1);
  }
  // 側溝（グレーチング）
  const gy = 950;
  x.fillStyle = 'rgba(60,58,54,0.25)'; x.fillRect(X0, gy - 5, X1 - X0, 5);
  x.fillStyle = '#2c2d2f'; x.fillRect(X0, gy, X1 - X0, 32);
  x.fillStyle = '#8d9196'; x.fillRect(X0, gy, X1 - X0, 4);
  x.fillStyle = '#6c7075'; x.fillRect(X0, gy + 28, X1 - X0, 4);
  for (let bx = Math.floor(X0 / 11) * 11; bx < X1; bx += 11) {
    const bg = x.createLinearGradient(0, gy + 4, 0, gy + 28);
    bg.addColorStop(0, '#a3a7ab'); bg.addColorStop(1, '#5f6368');
    x.fillStyle = bg; x.fillRect(bx, gy + 4, 5, 24);
    x.fillStyle = 'rgba(255,255,255,0.35)'; x.fillRect(bx, gy + 4, 1.5, 24);
  }
  x.fillStyle = 'rgba(40,40,40,0.3)'; x.fillRect(X0, gy + 32, X1 - X0, 3);
};

Scene.FAUCET = { x: 1500, y: 652 };

Scene.paintFaucet = function (x) {
  const cx = 1500;
  x.fillStyle = 'rgba(50,50,48,0.28)';
  x.beginPath(); x.ellipse(cx + 26, 774, 44, 9, 0, 0, Math.PI * 2); x.fill();
  const g = x.createLinearGradient(cx - 24, 0, cx + 24, 0);
  g.addColorStop(0, '#d8d5cf'); g.addColorStop(0.5, '#bdbab3'); g.addColorStop(1, '#8f8c86');
  x.fillStyle = g; x.fillRect(cx - 22, 612, 44, 162);
  x.fillStyle = '#e2dfd9'; x.fillRect(cx - 26, 604, 52, 9);
  x.fillStyle = '#9d9a94'; x.fillRect(cx - 26, 613, 52, 3);
  for (let i = 0; i < 160; i++) {
    x.fillStyle = Math.random() > 0.5 ? 'rgba(90,88,84,0.3)' : 'rgba(240,238,232,0.3)';
    x.fillRect(cx - 21 + Math.random() * 42, 616 + Math.random() * 156, 1.5, 1.5);
  }
  // 蛇口（真ちゅう）
  const b = x.createLinearGradient(cx - 8, 0, cx + 8, 0);
  b.addColorStop(0, '#f0d58a'); b.addColorStop(0.5, '#c99d3e'); b.addColorStop(1, '#8a6a22');
  x.fillStyle = b;
  x.fillRect(cx - 6, 616, 12, 30);
  x.fillRect(cx - 3, 604, 6, 14);
  x.fillStyle = '#b88a2f'; x.fillRect(cx - 16, 600, 32, 6);
  x.fillStyle = '#f4dc9a'; x.fillRect(cx - 16, 600, 32, 2);
  // ホースのつなぎ目
  x.fillStyle = '#e8892c'; x.fillRect(cx - 8, 642, 16, 12);
  x.fillStyle = '#ffb25a'; x.fillRect(cx - 8, 642, 4, 12);
};
