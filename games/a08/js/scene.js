'use strict';
// ---- 動かない背景を一度だけ描いておく（空・家・デッキ・塀・芝・土・溝） ----
const Scene = {
  s: 1, ox: 0, oy: 0, dpr: 1, cw: 0, ch: 0, v: null,
  sky: null, back: null, front: null, canopy: null, clouds: [],
  build(cw, ch, dpr) {
    this.cw = cw; this.ch = ch; this.dpr = dpr;
    // 見せたい範囲（家の植木鉢から花壇まで、空の一部から溝の底まで）
    const FX0 = 20, FX1 = 1580, FY0 = 90, FY1 = 890;
    const s = this.s = Math.min(cw / (FX1 - FX0), ch / (FY1 - FY0));
    this.ox = cw / 2 - (FX0 + FX1) / 2 * s;
    const extra = ch - (FY1 - FY0) * s;
    this.oy = -FY0 * s + extra * 0.8;
    this.v = { x0: -this.ox / s - 2, x1: (cw - this.ox) / s + 2, y0: -this.oy / s - 2, y1: (ch - this.oy) / s + 2 };
    const mk = () => { const c = U.makeCanvas(cw * dpr, ch * dpr); const g = c.getContext('2d'); g.setTransform(s * dpr, 0, 0, s * dpr, this.ox * dpr, this.oy * dpr); return [c, g]; };
    let g;
    [this.sky, g] = mk(); this.drawSky(g);
    [this.back, g] = mk(); this.drawBack(g);
    [this.front, g] = mk(); this.drawFront(g);
    this.buildCanopy();
    this.buildClouds();
  },
  toWorld(px, py) { return { x: (px - this.ox) / this.s, y: (py - this.oy) / this.s }; },
  P(x, y, d) { return [x + DX * d, y + DY * d]; },
  poly(g, pts) { g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); },
  drawSky(g) {
    const v = this.v;
    const gr = g.createLinearGradient(0, v.y0, 0, 560);
    gr.addColorStop(0, '#5f9fd6'); gr.addColorStop(0.55, '#9cc8ea'); gr.addColorStop(1, '#dbeaf2');
    g.fillStyle = gr; g.fillRect(v.x0, v.y0, v.x1 - v.x0, 700 - v.y0);
    const sun = g.createRadialGradient(80, -60, 10, 80, -60, 700);
    sun.addColorStop(0, 'rgba(255,250,225,0.95)'); sun.addColorStop(0.2, 'rgba(255,245,215,0.45)'); sun.addColorStop(1, 'rgba(255,245,215,0)');
    g.fillStyle = sun; g.fillRect(v.x0, v.y0, v.x1 - v.x0, 700 - v.y0);
  },
  drawBack(g) {
    this.drawDistant(g);
    this.drawFence(g);
    this.drawTreeTrunk(g);
    this.drawHouse(g);
    this.drawRake(g);
    this.drawLawn(g);
    this.drawDeck(g);
    this.drawSoil(g);
    this.drawDitchInside(g);
    this.drawBed(g);
    this.drawProps(g);
  },
  drawDistant(g) {
    const v = this.v, rnd = U.rng(11);
    // となりの家の屋根と壁
    g.fillStyle = '#e8dcc6'; g.fillRect(860, 420, 420, 120);
    g.fillStyle = '#c9bca5'; g.fillRect(860, 420, 420, 10);
    g.fillStyle = '#9fb3c0'; g.fillRect(940, 455, 70, 50); g.fillRect(1120, 455, 70, 50);
    g.fillStyle = '#4c5258';
    this.poly(g, [[830, 425], [1310, 425], [1250, 360], [890, 360]]); g.fill();
    g.strokeStyle = 'rgba(255,255,255,0.12)'; g.lineWidth = 2;
    for (let y = 368; y < 425; y += 9) { g.beginPath(); g.moveTo(880 - (y - 360) * 0.8, y); g.lineTo(1260 + (y - 360) * 0.8, y); g.stroke(); }
    // 遠くの木々
    for (let i = 0; i < 70; i++) {
      const x = v.x0 + (v.x1 - v.x0) * rnd(), y = 470 + rnd() * 70, r = 40 + rnd() * 60;
      if (x > 840 && x < 1300 && y < 520) continue;
      const k = 0.75 + rnd() * 0.3;
      const gr = g.createRadialGradient(x - r * 0.3, y - r * 0.4, r * 0.1, x, y, r);
      gr.addColorStop(0, U.rgba(110 * k, 150 * k, 95 * k, 1)); gr.addColorStop(1, U.rgba(52 * k, 84 * k, 55 * k, 1));
      g.fillStyle = gr; g.beginPath(); g.ellipse(x, y, r, r * 0.8, 0, 0, 7); g.fill();
    }
    // かすみ
    const hz = g.createLinearGradient(0, 400, 0, 560);
    hz.addColorStop(0, 'rgba(210,228,240,0.35)'); hz.addColorStop(1, 'rgba(210,228,240,0)');
    g.fillStyle = hz; g.fillRect(v.x0, 400, v.x1 - v.x0, 160);
  },
  drawFence(g) {
    const v = this.v, x0 = 430, x1 = v.x1, base = GY + DY, top = 512;
    const rnd = U.rng(5);
    for (let y = top; y < base; y += 17) {
      const k = 0.9 + rnd() * 0.15;
      const gr = g.createLinearGradient(0, y, 0, y + 15);
      gr.addColorStop(0, U.rgba(176 * k, 128 * k, 86 * k, 1)); gr.addColorStop(1, U.rgba(140 * k, 98 * k, 64 * k, 1));
      g.fillStyle = gr; g.fillRect(x0, y, x1 - x0, 15);
      g.strokeStyle = 'rgba(90,60,35,0.25)'; g.lineWidth = 1;
      for (let i = 0; i < 40; i++) { const xx = x0 + rnd() * (x1 - x0); g.beginPath(); g.moveTo(xx, y + 3 + rnd() * 9); g.lineTo(xx + 40 + rnd() * 80, y + 3 + rnd() * 9); g.stroke(); }
    }
    for (let x = 520; x < x1; x += 190) {
      g.fillStyle = '#7a5235'; g.fillRect(x, top - 6, 16, base - top + 6);
      g.fillStyle = 'rgba(255,230,200,0.18)'; g.fillRect(x, top - 6, 4, base - top + 6);
    }
    g.fillStyle = '#6b4a30'; g.fillRect(x0, top - 8, x1 - x0, 8);
    // 塀の足元の影
    const sh = g.createLinearGradient(0, base - 30, 0, base);
    sh.addColorStop(0, 'rgba(30,40,20,0)'); sh.addColorStop(1, 'rgba(30,40,20,0.35)');
    g.fillStyle = sh; g.fillRect(x0, base - 30, x1 - x0, 30);
  },
  drawTreeTrunk(g) {
    const bx = 1424, by = GY + DY + 2;
    const bark = (x0, y0, x1, y1, w0, w1) => {
      const ang = Math.atan2(y1 - y0, x1 - x0), nx = -Math.sin(ang), ny = Math.cos(ang);
      this.poly(g, [[x0 + nx * w0, y0 + ny * w0], [x1 + nx * w1, y1 + ny * w1], [x1 - nx * w1, y1 - ny * w1], [x0 - nx * w0, y0 - ny * w0]]);
      const gr = g.createLinearGradient(x0 + nx * w0, y0 + ny * w0, x0 - nx * w0, y0 - ny * w0);
      gr.addColorStop(0, '#4a3426'); gr.addColorStop(0.35, '#7a5c48'); gr.addColorStop(1, '#3a281d');
      g.fillStyle = gr; g.fill();
    };
    bark(bx, by, 1436, 420, 22, 15);
    bark(1436, 430, 1330, 300, 11, 5);
    bark(1436, 425, 1520, 270, 12, 5);
    bark(1440, 440, 1590, 360, 9, 4);
    bark(1436, 430, 1430, 230, 10, 4);
    bark(1340, 310, 1260, 280, 5, 2);
    g.fillStyle = 'rgba(40,30,20,0.35)'; g.beginPath(); g.ellipse(bx, by, 50, 9, 0, 0, 7); g.fill();
  },
  drawHouse(g) {
    const v = this.v, base = DECK_Y + DY, xr = 444;
    // 外壁（サイディング）
    const wg = g.createLinearGradient(v.x0, 0, xr, 0);
    wg.addColorStop(0, '#ece3d3'); wg.addColorStop(1, '#ded2bd');
    g.fillStyle = wg; g.fillRect(v.x0, v.y0, xr - v.x0, base - v.y0);
    g.strokeStyle = 'rgba(120,100,70,0.13)'; g.lineWidth = 2;
    for (let y = 100; y < base; y += 22) { g.beginPath(); g.moveTo(v.x0, y); g.lineTo(xr, y); g.stroke(); }
    // 軒と雨どい
    g.fillStyle = '#5a5048'; g.fillRect(v.x0, v.y0, xr + 40 - v.x0, 40 - v.y0);
    g.fillStyle = '#8b8178'; g.fillRect(v.x0, 40, xr + 40 - v.x0, 12);
    const es = g.createLinearGradient(0, 52, 0, 130);
    es.addColorStop(0, 'rgba(60,45,30,0.35)'); es.addColorStop(1, 'rgba(60,45,30,0)');
    g.fillStyle = es; g.fillRect(v.x0, 52, xr - v.x0, 80);
    g.fillStyle = '#b9b2a8'; g.fillRect(xr + 8, 52, 14, base - 52);
    g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(xr + 10, 52, 3, base - 52);
    // 掃き出し窓
    const wx0 = 60, wx1 = 390, wy0 = 210;
    g.fillStyle = '#d8d8d4'; g.fillRect(wx0 - 10, wy0 - 10, wx1 - wx0 + 20, base - wy0 + 10);
    const glass = g.createLinearGradient(wx0, wy0, wx1, base);
    glass.addColorStop(0, '#9fc5df'); glass.addColorStop(0.5, '#6e8fa6'); glass.addColorStop(1, '#4e6474');
    g.fillStyle = glass; g.fillRect(wx0, wy0, wx1 - wx0, base - wy0);
    // 室内のレースカーテン
    g.fillStyle = 'rgba(245,245,240,0.35)';
    for (let x = wx0 + 4; x < wx0 + 120; x += 12) { g.fillRect(x, wy0, 7, base - wy0); }
    g.fillStyle = 'rgba(245,245,240,0.25)'; g.fillRect(wx0, wy0, 125, base - wy0);
    // 反射
    g.fillStyle = 'rgba(255,255,255,0.28)';
    this.poly(g, [[wx0 + 150, wy0], [wx0 + 200, wy0], [wx0 + 120, base], [wx0 + 70, base]]); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.14)';
    this.poly(g, [[wx0 + 220, wy0], [wx0 + 236, wy0], [wx0 + 156, base], [wx0 + 140, base]]); g.fill();
    g.fillStyle = '#c4c4c0'; g.fillRect((wx0 + wx1) / 2 - 4, wy0, 8, base - wy0);
    g.fillRect(wx0, wy0 - 2, wx1 - wx0, 6);
  },
  drawRake(g) {
    // 塀に立てかけた熊手
    g.strokeStyle = '#c9a66b'; g.lineWidth = 6; g.lineCap = 'round';
    g.beginPath(); g.moveTo(1070, 640); g.lineTo(1150, 470); g.stroke();
    g.strokeStyle = '#a88850'; g.lineWidth = 2;
    for (let i = -6; i <= 6; i++) { g.beginPath(); g.moveTo(1066, 640); g.lineTo(1060 + i * 7, 664); g.stroke(); }
    g.lineCap = 'butt';
  },
  lawnBand(g, xa, xb) {
    const [bx0, by0] = this.P(xa, GY, 1), [bx1] = this.P(xb, GY, 1);
    this.poly(g, [[xa, GY], [xb, GY], [bx1, by0], [bx0, by0]]);
    const gr = g.createLinearGradient(0, by0, 0, GY);
    gr.addColorStop(0, '#8aa45a'); gr.addColorStop(1, '#6f9444');
    g.fillStyle = gr; g.fill();
    g.save(); g.clip();
    const rnd = U.rng(xa | 0);
    const n = (xb - xa) * 2.2;
    for (let i = 0; i < n; i++) {
      const d = rnd(), x = xa + rnd() * (xb - xa) + DX * d, y = GY + DY * d;
      const k = 0.75 + rnd() * 0.5, len = 4 + rnd() * 7 * (1 - d * 0.4);
      g.strokeStyle = U.rgba(95 * k, 140 * k, 60 * k, 0.8);
      g.lineWidth = 1.3;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rnd() - 0.4) * 4, y - len); g.stroke();
    }
    // 冬の枯れ色のまだら
    for (let i = 0; i < (xb - xa) / 30; i++) {
      const d = rnd(), x = xa + rnd() * (xb - xa) + DX * d, y = GY + DY * d;
      g.fillStyle = 'rgba(190,170,100,0.18)'; g.beginPath(); g.ellipse(x, y, 20 + rnd() * 30, 5 + rnd() * 5, 0, 0, 7); g.fill();
    }
    g.restore();
  },
  drawLawn(g) {
    this.lawnBand(g, DECK_X - 10, D_LIP_L);
    this.lawnBand(g, D_LIP_R, BED_X + 10);
    // デッキの影（日差しは左上から）
    const sh = g.createLinearGradient(DECK_X, 0, DECK_X + 90, 0);
    sh.addColorStop(0, 'rgba(20,35,10,0.42)'); sh.addColorStop(1, 'rgba(20,35,10,0)');
    g.fillStyle = sh;
    this.poly(g, [[DECK_X, GY], [DECK_X + 90, GY], [DECK_X + 90 + DX, GY + DY], [DECK_X + DX, GY + DY]]); g.fill();
  },
  drawDeck(g) {
    const v = this.v;
    // 上面：横に流れる板
    const nB = 6;
    for (let i = 0; i < nB; i++) {
      const d0 = i / nB, d1 = (i + 1) / nB - 0.012;
      const pts = [this.P(v.x0, DECK_Y, d0), this.P(DECK_X, DECK_Y, d0), this.P(DECK_X, DECK_Y, d1), this.P(v.x0, DECK_Y, d1)];
      this.poly(g, pts);
      const k = 0.92 + (i * 37 % 11) / 70;
      g.fillStyle = U.rgba(178 * k, 124 * k, 78 * k, 1); g.fill();
      g.save(); g.clip();
      const rnd = U.rng(i + 3);
      for (let j = 0; j < 30; j++) {
        const d = d0 + rnd() * (d1 - d0), x = v.x0 + rnd() * (DECK_X - v.x0);
        const [px, py] = this.P(x, DECK_Y, d);
        g.strokeStyle = `rgba(110,70,40,${0.15 + rnd() * 0.2})`; g.lineWidth = 1;
        g.beginPath(); g.moveTo(px, py); g.lineTo(px + 60 + rnd() * 120, py); g.stroke();
      }
      g.restore();
    }
    g.fillStyle = 'rgba(70,40,20,0.5)';
    for (let i = 1; i < nB; i++) { const [x0, y0] = this.P(v.x0, DECK_Y, i / nB - 0.012); g.fillRect(x0, y0 - 0.5, DECK_X + DX - x0, 1.2); }
    // 右側面（段差の面）
    this.poly(g, [[DECK_X, DECK_Y], this.P(DECK_X, DECK_Y, 1), this.P(DECK_X, GY, 1), [DECK_X, GY]]);
    g.fillStyle = '#7d5434'; g.fill();
    g.strokeStyle = 'rgba(40,20,10,0.45)'; g.lineWidth = 1.5;
    for (let y = DECK_Y + 28; y < GY; y += 28) { g.beginPath(); g.moveTo(DECK_X, y); g.lineTo(DECK_X + DX, y + DY); g.stroke(); }
    // 正面の幕板
    const fg = g.createLinearGradient(0, DECK_Y, 0, GY);
    fg.addColorStop(0, '#a26d43'); fg.addColorStop(1, '#7c5133');
    g.fillStyle = fg; g.fillRect(v.x0, DECK_Y, DECK_X - v.x0, GY - DECK_Y);
    g.fillStyle = 'rgba(40,20,10,0.5)';
    for (let y = DECK_Y + 28; y < GY; y += 28) g.fillRect(v.x0, y, DECK_X - v.x0, 2);
    g.fillStyle = 'rgba(255,220,170,0.35)'; g.fillRect(v.x0, DECK_Y, DECK_X - v.x0, 3);
    const rnd = U.rng(77);
    g.strokeStyle = 'rgba(80,45,20,0.25)'; g.lineWidth = 1;
    for (let j = 0; j < 80; j++) { const x = v.x0 + rnd() * (DECK_X - v.x0), y = DECK_Y + 6 + rnd() * (GY - DECK_Y - 8); g.beginPath(); g.moveTo(x, y); g.lineTo(x + 50 + rnd() * 90, y + (rnd() - 0.5) * 2); g.stroke(); }
    // デッキの角の明るい縁
    g.strokeStyle = 'rgba(255,225,180,0.5)'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(v.x0, DECK_Y); g.lineTo(DECK_X, DECK_Y); g.lineTo(DECK_X + DX, DECK_Y + DY); g.stroke();
  },
  drawSoil(g) {
    const v = this.v;
    const gr = g.createLinearGradient(0, GY, 0, v.y1);
    gr.addColorStop(0, '#5b4330'); gr.addColorStop(0.15, '#6b4f37'); gr.addColorStop(1, '#3f2e21');
    g.fillStyle = gr; g.fillRect(v.x0, GY, v.x1 - v.x0, v.y1 - GY);
    const rnd = U.rng(31);
    for (let i = 0; i < 900; i++) {
      const x = v.x0 + rnd() * (v.x1 - v.x0), y = GY + 4 + rnd() * (v.y1 - GY);
      const k = rnd();
      g.fillStyle = k < 0.5 ? 'rgba(30,20,12,0.25)' : 'rgba(150,120,90,0.22)';
      g.beginPath(); g.ellipse(x, y, 1 + rnd() * 3, 1 + rnd() * 2, 0, 0, 7); g.fill();
    }
    for (let i = 0; i < 40; i++) { // 小石
      const x = v.x0 + rnd() * (v.x1 - v.x0), y = GY + 20 + rnd() * (v.y1 - GY);
      const r = 4 + rnd() * 9, sg = g.createRadialGradient(x - r * 0.3, y - r * 0.3, 1, x, y, r);
      sg.addColorStop(0, '#b4a898'); sg.addColorStop(1, '#6f6558');
      g.fillStyle = sg; g.beginPath(); g.ellipse(x, y, r, r * 0.7, rnd() * 3, 0, 7); g.fill();
    }
    g.strokeStyle = 'rgba(200,180,140,0.25)'; g.lineWidth = 1;
    for (let i = 0; i < 160; i++) { // 草の根
      const x = DECK_X + rnd() * (v.x1 - DECK_X); if (x > D_LIP_L - 5 && x < D_LIP_R + 5) continue;
      g.beginPath(); g.moveTo(x, GY); g.quadraticCurveTo(x + (rnd() - 0.5) * 10, GY + 10, x + (rnd() - 0.5) * 14, GY + 8 + rnd() * 18); g.stroke();
    }
    // 芝の縁の暗い帯
    const tg = g.createLinearGradient(0, GY, 0, GY + 14);
    tg.addColorStop(0, 'rgba(40,30,15,0.6)'); tg.addColorStop(1, 'rgba(40,30,15,0)');
    g.fillStyle = tg; g.fillRect(v.x0, GY, v.x1 - v.x0, 14);
  },
  drawDitchInside(g) {
    // 溝の内側：奥の暗がり、左の内壁、底
    const top = GY, bot = D_BOT;
    g.save();
    this.poly(g, [[D_IN_L, bot], [D_IN_R, bot], [D_IN_R, top], this.P(D_IN_R, top, 1), this.P(D_IN_L, top, 1), [D_IN_L, top]]);
    g.clip();
    this.poly(g, [[D_IN_L, top], [D_IN_R, top], this.P(D_IN_R, top, 1), this.P(D_IN_L, top, 1)]);
    g.fillStyle = '#4d5350'; g.fill();
    // 正面から見える内部（奥の壁）
    const ig = g.createLinearGradient(0, top, 0, bot);
    ig.addColorStop(0, '#6d726d'); ig.addColorStop(1, '#3e4441');
    g.fillStyle = ig; g.fillRect(D_IN_L, top, D_IN_R - D_IN_L, bot - top);
    // 左の内壁（日の当たらない面）
    this.poly(g, [[D_IN_L, top], this.P(D_IN_L, top, 1), this.P(D_IN_L, bot, 1), [D_IN_L, bot]]);
    const lg = g.createLinearGradient(D_IN_L, 0, D_IN_L + DX, 0);
    lg.addColorStop(0, '#9a9d97'); lg.addColorStop(1, '#7d817b');
    g.fillStyle = lg; g.fill();
    // 濡れたしみ
    this.poly(g, [[D_IN_L, D_WATER - 6], this.P(D_IN_L, D_WATER - 6, 1), this.P(D_IN_L, bot, 1), [D_IN_L, bot]]);
    g.fillStyle = 'rgba(40,60,50,0.35)'; g.fill();
    // 奥の暗い口
    const [qx, qy] = this.P(D_IN_L, top, 1);
    const mg = g.createLinearGradient(0, qy, 0, qy + bot - top);
    mg.addColorStop(0, '#505852'); mg.addColorStop(0.5, '#2f3634'); mg.addColorStop(1, '#1f2524');
    g.fillStyle = mg; g.fillRect(qx, qy, D_IN_R - D_IN_L, bot - top);
    // 塀の下をくぐる暗い口
    g.fillStyle = 'rgba(15,18,18,0.6)';
    g.beginPath(); g.ellipse(qx + (D_IN_R - D_IN_L) / 2, qy + 70, 60, 40, 0, Math.PI, 0); g.rect(qx + (D_IN_R - D_IN_L) / 2 - 60, qy + 70, 120, 80); g.fill();
    g.restore();
    // 縁（左右のふち）
    for (const [a, b] of [[D_LIP_L, D_IN_L], [D_IN_R, D_LIP_R]]) {
      this.poly(g, [[a, top], [b, top], this.P(b, top, 1), this.P(a, top, 1)]);
      g.fillStyle = '#b7b8b1'; g.fill();
    }
    // 底の小石
    const rnd = U.rng(3);
    for (let i = 0; i < 14; i++) {
      const x = D_IN_L + 10 + rnd() * (D_IN_R - D_IN_L - 20), y = bot - 4 - rnd() * 6;
      g.fillStyle = `rgba(${120 + rnd() * 60},${110 + rnd() * 50},${90 + rnd() * 40},0.9)`;
      g.beginPath(); g.ellipse(x, y, 4 + rnd() * 7, 3 + rnd() * 3, 0, 0, 7); g.fill();
    }
  },
  drawBed(g) {
    const v = this.v;
    // 花壇：上面の土と正面のレンガ
    this.poly(g, [[BED_X, BED_Y], [v.x1, BED_Y], [v.x1, BED_Y + DY], this.P(BED_X, BED_Y, 1)]);
    g.fillStyle = '#4a3526'; g.fill();
    this.poly(g, [[BED_X, BED_Y], this.P(BED_X, BED_Y, 1), this.P(BED_X, GY, 1), [BED_X, GY]]);
    g.fillStyle = '#8c3f2a'; g.fill();
    for (let y = BED_Y; y < GY; y += 11) {
      for (let x = BED_X + ((y / 11) % 2) * 18; x < v.x1; x += 36) {
        const k = 0.85 + U.hash2(x, y) * 0.3;
        g.fillStyle = U.rgba(170 * k, 78 * k, 52 * k, 1); g.fillRect(x + 1, y + 1, 34, 9);
      }
    }
    g.fillStyle = 'rgba(255,220,200,0.25)'; g.fillRect(BED_X, BED_Y, v.x1 - BED_X, 2);
  },
  drawProps(g) {
    // デッキの上の植木鉢
    const px = 70 + DX * 0.5, py = DECK_Y + DY * 0.5;
    const pg = g.createLinearGradient(px - 40, 0, px + 40, 0);
    pg.addColorStop(0, '#c0643a'); pg.addColorStop(0.4, '#d97c4c'); pg.addColorStop(1, '#8e4426');
    g.fillStyle = pg;
    this.poly(g, [[px - 42, py - 92], [px + 42, py - 92], [px + 32, py], [px - 32, py]]); g.fill();
    g.fillStyle = '#b25a34'; g.fillRect(px - 46, py - 100, 92, 14);
    g.fillStyle = '#3f2c1d'; g.beginPath(); g.ellipse(px, py - 100, 42, 7, 0, 0, 7); g.fill();
    // ちいさなオリーブの木
    g.strokeStyle = '#6b5440'; g.lineWidth = 5; g.beginPath(); g.moveTo(px, py - 100); g.lineTo(px + 4, py - 190); g.stroke();
    const rnd = U.rng(9);
    for (let i = 0; i < 90; i++) {
      const a = rnd() * 6.28, r = rnd() * 60;
      g.fillStyle = rnd() < 0.5 ? '#6f8a5a' : '#9aae84';
      g.beginPath(); g.ellipse(px + 4 + Math.cos(a) * r, py - 215 + Math.sin(a) * r * 0.75, 7, 3, a, 0, 7); g.fill();
    }
    // 子どものサンダル
    for (const sx of [250, 282]) {
      const [x, y] = this.P(sx, DECK_Y, 0.82);
      g.fillStyle = '#f08aa8'; g.beginPath(); g.ellipse(x, y, 13, 5, 0, 0, 7); g.fill();
      g.strokeStyle = '#e25d86'; g.lineWidth = 3; g.beginPath(); g.arc(x, y - 1, 8, Math.PI * 1.1, Math.PI * 1.9); g.stroke();
    }
    // ジョウロ（芝の奥）
    const [jx, jy] = this.P(1010, GY, 0.85);
    const jg = g.createLinearGradient(jx - 30, 0, jx + 30, 0);
    jg.addColorStop(0, '#8fb7c9'); jg.addColorStop(0.4, '#cfe3ec'); jg.addColorStop(1, '#6d93a5');
    g.fillStyle = jg; g.fillRect(jx - 26, jy - 46, 52, 46);
    g.beginPath(); g.ellipse(jx, jy - 46, 26, 6, 0, 0, 7); g.fill();
    g.strokeStyle = '#7da3b5'; g.lineWidth = 5;
    g.beginPath(); g.moveTo(jx + 22, jy - 18); g.lineTo(jx + 62, jy - 62); g.stroke();
    g.beginPath(); g.arc(jx - 8, jy - 52, 18, Math.PI, 0); g.stroke();
    g.fillStyle = 'rgba(30,40,20,0.25)'; g.beginPath(); g.ellipse(jx + 10, jy, 36, 6, 0, 0, 7); g.fill();
  },
  drawFront(g) {
    // 溝（U字溝）の手前の切り口
    const c = '#a9aaa3';
    const cg = g.createLinearGradient(0, GY, 0, D_BOT + 14);
    cg.addColorStop(0, '#bdbeb6'); cg.addColorStop(1, '#8c8d86');
    g.fillStyle = cg;
    g.fillRect(D_LIP_L, GY, D_IN_L - D_LIP_L, D_BOT - GY + 14);
    g.fillRect(D_IN_R, GY, D_LIP_R - D_IN_R, D_BOT - GY + 14);
    g.fillRect(D_LIP_L, D_BOT, D_LIP_R - D_LIP_L, 14);
    g.fillStyle = 'rgba(255,255,255,0.35)';
    g.fillRect(D_LIP_L, GY, D_IN_L - D_LIP_L, 2); g.fillRect(D_IN_R, GY, D_LIP_R - D_IN_R, 2);
    g.fillStyle = 'rgba(0,0,0,0.18)';
    g.fillRect(D_IN_L - 2, GY, 2, D_BOT - GY); g.fillRect(D_IN_R, GY, 2, D_BOT - GY);
    const rnd = U.rng(2);
    for (let i = 0; i < 60; i++) {
      const side = rnd() < 0.45 ? 0 : rnd() < 0.5 ? 1 : 2;
      const x = side === 0 ? D_LIP_L + rnd() * 12 : side === 1 ? D_IN_R + rnd() * 12 : D_LIP_L + rnd() * (D_LIP_R - D_LIP_L);
      const y = side === 2 ? D_BOT + rnd() * 14 : GY + rnd() * (D_BOT - GY);
      g.fillStyle = rnd() < 0.5 ? 'rgba(80,80,75,0.35)' : 'rgba(230,230,225,0.3)';
      g.fillRect(x, y, 1.5, 1.5);
    }
    void c;
  },
};
