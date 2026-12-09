'use strict';
// ---- お部屋 ----
const WIN = { x0: 630, x1: 970, y0: 84, y1: 420 };
const TRAYS_POS = [{ cx: 470, cy: 900 }, { cx: 1130, cy: 900 }];
const VELVET = ['#8a3556', '#2e6d68'];
function slotPos(tray, i) {
  const c = i % 3, r = Math.floor(i / 3);
  return { x: tray.cx + (c - 1) * 106, y: tray.cy + (r - 0.5) * 72 };
}

const Scene = {
  bg: null, fg: null, view: null,
  build(view) {
    this.view = view;
    this.bg = this.layer(view, ctx => this.paintWall(ctx, view));
    this.fg = this.layer(view, ctx => this.paintTable(ctx, view));
  },
  layer(v, fn) {
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.ceil((v.x1 - v.x0) * v.px));
    c.height = Math.max(1, Math.ceil((v.y1 - v.y0) * v.px));
    const ctx = c.getContext('2d');
    ctx.setTransform(v.px, 0, 0, v.px, -v.x0 * v.px, -v.y0 * v.px);
    fn(ctx);
    return c;
  },
  blit(ctx, c) { const v = this.view; ctx.drawImage(c, v.x0, v.y0, v.x1 - v.x0, v.y1 - v.y0); },

  // ---------- 壁（静的） ----------
  paintWall(ctx, v) {
    const rnd = mulberry32(7);
    const g = ctx.createLinearGradient(0, v.y0, 0, TABLE_Y);
    g.addColorStop(0, '#e8d6c3'); g.addColorStop(0.5, '#f3e5d4'); g.addColorStop(1, '#ead8c4');
    ctx.fillStyle = g; ctx.fillRect(v.x0, v.y0, v.x1 - v.x0, TABLE_Y + 60 - v.y0);
    // ストライプの壁紙
    for (let x = Math.floor(v.x0 / 48) * 48; x < v.x1; x += 48) {
      ctx.fillStyle = 'rgba(255,255,255,0.22)'; ctx.fillRect(x, v.y0, 22, TABLE_Y + 60 - v.y0);
      ctx.fillStyle = 'rgba(190,150,120,0.08)'; ctx.fillRect(x + 22, v.y0, 2, TABLE_Y + 60 - v.y0);
      for (let y = Math.floor(v.y0 / 70) * 70 + ((x / 48) % 2) * 35; y < TABLE_Y + 60; y += 70) {
        ctx.fillStyle = 'rgba(214,140,150,0.25)';
        for (let k = 0; k < 5; k++) { const a = k / 5 * TAU; ctx.beginPath(); ctx.arc(x + 35 + Math.cos(a) * 3.2, y + Math.sin(a) * 3.2, 2.2, 0, TAU); ctx.fill(); }
        ctx.fillStyle = 'rgba(150,170,110,0.25)';
        ctx.beginPath(); ctx.ellipse(x + 40, y + 6, 4, 1.8, 0.6, 0, TAU); ctx.fill();
      }
    }
    // 窓まわりの影と窓枠
    softShadow(ctx, 800, 260, 230, 210, 0.12);
    ctx.save();
    ctx.fillStyle = '#f7f3ee';
    rrect(ctx, WIN.x0 - 22, WIN.y0 - 22, WIN.x1 - WIN.x0 + 44, WIN.y1 - WIN.y0 + 40, 6); ctx.fill();
    ctx.strokeStyle = 'rgba(150,130,110,0.35)'; ctx.lineWidth = 2; ctx.stroke();
    ctx.restore();
    // 窓のくり抜き
    ctx.clearRect(WIN.x0, WIN.y0, WIN.x1 - WIN.x0, WIN.y1 - WIN.y0);
    // ガラスの映り込み
    ctx.save();
    ctx.beginPath(); ctx.rect(WIN.x0, WIN.y0, WIN.x1 - WIN.x0, WIN.y1 - WIN.y0); ctx.clip();
    ctx.fillStyle = 'rgba(255,255,255,0.07)';
    for (const [x, w] of [[660, 40], [720, 14], [860, 50]]) {
      ctx.beginPath(); ctx.moveTo(x, WIN.y1); ctx.lineTo(x + w, WIN.y1); ctx.lineTo(x + w + 160, WIN.y0); ctx.lineTo(x + 160, WIN.y0); ctx.fill();
    }
    ctx.restore();
    // 桟
    const frame = (x, y, w, h) => {
      const fg = ctx.createLinearGradient(x, y, x + w, y + h);
      fg.addColorStop(0, '#ffffff'); fg.addColorStop(1, '#dcd5cc');
      ctx.fillStyle = fg; ctx.fillRect(x, y, w, h);
    };
    frame(795, WIN.y0, 10, WIN.y1 - WIN.y0);
    frame(WIN.x0, 246, WIN.x1 - WIN.x0, 9);
    ctx.strokeStyle = 'rgba(120,110,100,0.4)'; ctx.lineWidth = 2;
    ctx.strokeRect(WIN.x0, WIN.y0, WIN.x1 - WIN.x0, WIN.y1 - WIN.y0);
    // 窓台
    const sg = ctx.createLinearGradient(0, WIN.y1, 0, WIN.y1 + 22);
    sg.addColorStop(0, '#ffffff'); sg.addColorStop(1, '#d5cdc2');
    ctx.fillStyle = sg; rrect(ctx, WIN.x0 - 36, WIN.y1 + 2, WIN.x1 - WIN.x0 + 72, 20, 4); ctx.fill();
    softShadow(ctx, 800, WIN.y1 + 30, 220, 14, 0.18);
    // 小さなサボテン鉢（窓台）
    this.paintPot(ctx, 700, WIN.y1 + 2);

    // 左の棚とくま
    this.paintShelf(ctx, 70, 330);
    // 右の絵
    this.paintPicture(ctx, 1330, 150);
    // カーテンレール
    const rg = ctx.createLinearGradient(0, 56, 0, 70);
    rg.addColorStop(0, '#f0e6da'); rg.addColorStop(0.5, '#c9b49a'); rg.addColorStop(1, '#8e7a62');
    ctx.fillStyle = rg; rrect(ctx, 570, 56, 460, 12, 6); ctx.fill();
    for (const x of [566, 1034]) {
      const kg = ctx.createRadialGradient(x - 3, 59, 1, x, 62, 11);
      kg.addColorStop(0, '#fff8ee'); kg.addColorStop(1, '#a08868');
      ctx.fillStyle = kg; ctx.beginPath(); ctx.arc(x, 62, 11, 0, TAU); ctx.fill();
    }
    // 机の奥の影
    const tg = ctx.createLinearGradient(0, TABLE_Y - 40, 0, TABLE_Y);
    tg.addColorStop(0, 'rgba(80,50,30,0)'); tg.addColorStop(1, 'rgba(80,50,30,0.18)');
    ctx.fillStyle = tg; ctx.fillRect(v.x0, TABLE_Y - 40, v.x1 - v.x0, 40);
  },
  paintPot(ctx, x, y) {
    const pg = ctx.createLinearGradient(x - 18, 0, x + 18, 0);
    pg.addColorStop(0, '#b4552f'); pg.addColorStop(0.4, '#e38a5a'); pg.addColorStop(1, '#9c4526');
    ctx.fillStyle = pg;
    ctx.beginPath(); ctx.moveTo(x - 18, y - 30); ctx.lineTo(x + 18, y - 30); ctx.lineTo(x + 14, y); ctx.lineTo(x - 14, y); ctx.fill();
    ctx.fillRect(x - 21, y - 36, 42, 8);
    const cg = ctx.createLinearGradient(x - 12, 0, x + 12, 0);
    cg.addColorStop(0, '#3f7d3a'); cg.addColorStop(0.5, '#79b86a'); cg.addColorStop(1, '#356a30');
    ctx.fillStyle = cg;
    ctx.beginPath(); ctx.ellipse(x, y - 56, 13, 22, 0, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(x + 15, y - 50, 7, 11, 0.5, 0, TAU); ctx.fill();
    ctx.fillStyle = '#ff9fb8'; ctx.beginPath(); ctx.arc(x, y - 79, 5, 0, TAU); ctx.fill();
  },
  paintShelf(ctx, x, y) {
    // 本
    const books = [['#5b8fd0', 18, 88], ['#e8b04a', 14, 80], ['#d0607a', 20, 94], ['#7cbf8a', 15, 84]];
    let bx = x + 150;
    books.forEach(([c, w, h], i) => {
      const g = ctx.createLinearGradient(bx, 0, bx + w, 0);
      g.addColorStop(0, shade(c, -0.25)); g.addColorStop(0.4, shade(c, 0.15)); g.addColorStop(1, shade(c, -0.3));
      ctx.fillStyle = g; ctx.save(); ctx.translate(bx, y); ctx.rotate(i === 3 ? 0.12 : 0); ctx.fillRect(0, -h, w, h);
      ctx.fillStyle = 'rgba(255,255,255,0.4)'; ctx.fillRect(0, -h + 12, w, 3); ctx.fillRect(0, -16, w, 3);
      ctx.restore(); bx += w + 1;
    });
    // くまのぬいぐるみ
    this.paintBear(ctx, x + 75, y);
    // 板
    const g = ctx.createLinearGradient(0, y, 0, y + 16);
    g.addColorStop(0, '#e7c9a0'); g.addColorStop(1, '#a9824f');
    softShadow(ctx, x + 115, y + 26, 130, 14, 0.25);
    ctx.fillStyle = g; rrect(ctx, x - 10, y, 250, 16, 3); ctx.fill();
    ctx.fillStyle = '#b89268';
    ctx.beginPath(); ctx.moveTo(x + 20, y + 16); ctx.lineTo(x + 30, y + 16); ctx.lineTo(x + 30, y + 50); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(x + 200, y + 16); ctx.lineTo(x + 210, y + 16); ctx.lineTo(x + 200, y + 50); ctx.closePath(); ctx.fill();
  },
  paintBear(ctx, x, y) {
    const fur = (cx, cy, rx, ry) => {
      const g = ctx.createRadialGradient(cx - rx * 0.3, cy - ry * 0.35, 2, cx, cy, Math.max(rx, ry) * 1.1);
      g.addColorStop(0, '#d9a877'); g.addColorStop(0.6, '#b07a4a'); g.addColorStop(1, '#7c5230');
      ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, TAU); ctx.fill();
    };
    softShadow(ctx, x, y - 2, 52, 8, 0.3);
    fur(x - 34, y - 12, 15, 11); fur(x + 34, y - 12, 15, 11); // 足
    fur(x, y - 40, 40, 36); // 体
    fur(x - 38, y - 52, 12, 18); fur(x + 38, y - 52, 12, 18); // 手
    fur(x - 28, y - 112, 14, 14); fur(x + 28, y - 112, 14, 14); // 耳
    fur(x, y - 88, 36, 32); // 頭
    ctx.fillStyle = '#e8c49c';
    ctx.beginPath(); ctx.ellipse(x - 28, y - 112, 7, 7, 0, 0, TAU); ctx.ellipse(x + 28, y - 112, 7, 7, 0, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(x, y - 76, 15, 11, 0, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(x, y - 36, 22, 20, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#2a1a10';
    ctx.beginPath(); ctx.arc(x - 13, y - 92, 4, 0, TAU); ctx.arc(x + 13, y - 92, 4, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(x, y - 80, 5.5, 4, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.beginPath(); ctx.arc(x - 14.5, y - 93.5, 1.4, 0, TAU); ctx.arc(x + 11.5, y - 93.5, 1.4, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#2a1a10'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(x, y - 76); ctx.lineTo(x, y - 71); ctx.quadraticCurveTo(x - 5, y - 67, x - 8, y - 70); ctx.moveTo(x, y - 71); ctx.quadraticCurveTo(x + 5, y - 67, x + 8, y - 70); ctx.stroke();
    // 首のリボン
    ctx.fillStyle = '#6aa6d8';
    ctx.beginPath(); ctx.moveTo(x, y - 60); ctx.lineTo(x - 16, y - 68); ctx.lineTo(x - 16, y - 52); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(x, y - 60); ctx.lineTo(x + 16, y - 68); ctx.lineTo(x + 16, y - 52); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.arc(x, y - 60, 4.5, 0, TAU); ctx.fill();
  },
  paintPicture(ctx, x, y) {
    softShadow(ctx, x + 100, y + 190, 110, 14, 0.15);
    const fg = ctx.createLinearGradient(x, y, x + 200, y + 180);
    fg.addColorStop(0, '#e9cfa6'); fg.addColorStop(1, '#a98457');
    ctx.fillStyle = fg; ctx.fillRect(x, y, 200, 180);
    ctx.fillStyle = '#fffdf7'; ctx.fillRect(x + 14, y + 14, 172, 152);
    const rnd = mulberry32(3);
    const crayon = (pts, col, w) => {
      ctx.strokeStyle = col; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      for (let k = 0; k < 3; k++) {
        ctx.globalAlpha = 0.45;
        ctx.beginPath();
        pts.forEach(([px, py], i) => { const jx = px + (rnd() - 0.5) * 2.5, jy = py + (rnd() - 0.5) * 2.5; i ? ctx.lineTo(jx, jy) : ctx.moveTo(jx, jy); });
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    };
    const ox = x + 14, oy = y + 14;
    // 太陽
    const sun = []; for (let a = 0; a <= TAU + 0.1; a += 0.4) sun.push([ox + 38 + Math.cos(a) * 16, oy + 34 + Math.sin(a) * 16]);
    crayon(sun, '#f0a020', 4);
    for (let a = 0; a < TAU; a += TAU / 8) crayon([[ox + 38 + Math.cos(a) * 22, oy + 34 + Math.sin(a) * 22], [ox + 38 + Math.cos(a) * 30, oy + 34 + Math.sin(a) * 30]], '#f0a020', 3);
    // 草
    crayon([[ox + 6, oy + 140], [ox + 60, oy + 136], [ox + 120, oy + 141], [ox + 166, oy + 137]], '#4caf50', 5);
    // 花
    crayon([[ox + 120, oy + 138], [ox + 122, oy + 96]], '#4caf50', 3);
    const fl = []; for (let a = 0; a <= TAU + 0.1; a += 0.3) fl.push([ox + 122 + Math.cos(a) * (10 + 5 * Math.abs(Math.sin(a * 2.5))), oy + 86 + Math.sin(a) * (10 + 5 * Math.abs(Math.sin(a * 2.5)))]);
    crayon(fl, '#e95a8a', 4);
    // ふたりの女の子
    for (const [cx, c] of [[64, '#e95a8a'], [92, '#3fb6a0']]) {
      const hd = []; for (let a = 0; a <= TAU + 0.1; a += 0.5) hd.push([ox + cx + Math.cos(a) * 9, oy + 92 + Math.sin(a) * 9]);
      crayon(hd, '#6b4a2a', 3);
      crayon([[ox + cx - 10, oy + 130], [ox + cx, oy + 102], [ox + cx + 10, oy + 130], [ox + cx - 10, oy + 130]], c, 4);
    }
    crayon([[ox + 72, oy + 112], [ox + 84, oy + 112]], '#6b4a2a', 2);
  },

  // ---------- 机とトレイ（静的） ----------
  paintTable(ctx, v) {
    const rnd = mulberry32(11);
    const y0 = TABLE_Y, y1 = v.y1;
    const g = ctx.createLinearGradient(0, y0, 0, y1);
    g.addColorStop(0, '#c99662'); g.addColorStop(0.15, '#dcad78'); g.addColorStop(1, '#e8bd8a');
    ctx.fillStyle = g; ctx.fillRect(v.x0, y0, v.x1 - v.x0, y1 - y0);
    // 木目
    ctx.save();
    for (let i = 0; i < 70; i++) {
      const yy = y0 + rnd() * (y1 - y0), amp = 2 + rnd() * 5;
      ctx.strokeStyle = rnd() < 0.5 ? 'rgba(130,80,40,0.14)' : 'rgba(255,240,210,0.12)';
      ctx.lineWidth = 0.8 + rnd() * 2.2;
      ctx.beginPath(); ctx.moveTo(v.x0, yy);
      for (let x = v.x0; x <= v.x1; x += 40) ctx.lineTo(x, yy + Math.sin(x * 0.006 + i) * amp * (0.5 + (yy - y0) / 300));
      ctx.stroke();
    }
    for (let i = 0; i < 4; i++) { // 節
      const kx = v.x0 + rnd() * (v.x1 - v.x0), ky = y0 + 40 + rnd() * 150;
      ctx.strokeStyle = 'rgba(120,70,35,0.15)'; ctx.lineWidth = 1.5;
      for (let r = 4; r < 22; r += 5) { ctx.beginPath(); ctx.ellipse(kx, ky, r * 2.2, r * 0.6, 0, 0, TAU); ctx.stroke(); }
    }
    ctx.restore();
    // 奥の縁
    ctx.fillStyle = 'rgba(90,55,25,0.45)'; ctx.fillRect(v.x0, y0, v.x1 - v.x0, 3);
    ctx.fillStyle = 'rgba(255,235,200,0.35)'; ctx.fillRect(v.x0, y0 + 3, v.x1 - v.x0, 2);
    // まんなかのレース
    ctx.save(); ctx.translate(800, 905); ctx.scale(1, 0.42);
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath();
    for (let a = 0; a <= TAU + 0.01; a += TAU / 72) { const r = 112 + Math.sin(a * 18) * 7; a ? ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r) : ctx.moveTo(r, 0); }
    ctx.fill();
    ctx.strokeStyle = 'rgba(210,195,180,0.8)'; ctx.lineWidth = 2;
    for (let r = 30; r < 110; r += 18) { ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.stroke(); }
    for (let k = 0; k < 18; k++) { const a = k / 18 * TAU; ctx.beginPath(); ctx.moveTo(Math.cos(a) * 30, Math.sin(a) * 30); ctx.lineTo(Math.cos(a) * 106, Math.sin(a) * 106); ctx.stroke(); }
    ctx.restore();
    // ヘアブラシ
    this.paintBrush(ctx, 790, 878, -0.25);
    // くし
    this.paintComb(ctx, 820, 952, 0.12);
    for (let k = 0; k < 2; k++) this.paintTray(ctx, TRAYS_POS[k], VELVET[k], rnd);
    // 手前の暗がり
    const ng = ctx.createLinearGradient(0, y1 - 60, 0, y1);
    ng.addColorStop(0, 'rgba(60,30,10,0)'); ng.addColorStop(1, 'rgba(60,30,10,0.2)');
    ctx.fillStyle = ng; ctx.fillRect(v.x0, y1 - 60, v.x1 - v.x0, 60);
  },
  paintBrush(ctx, x, y, r) {
    softShadow(ctx, x + 6, y + 14, 90, 22, 0.3);
    ctx.save(); ctx.translate(x, y); ctx.rotate(r);
    const hg = ctx.createLinearGradient(0, -10, 0, 10);
    hg.addColorStop(0, '#f6d7c3'); hg.addColorStop(0.5, '#eab79c'); hg.addColorStop(1, '#b97c62');
    ctx.fillStyle = hg; rrect(ctx, 10, -9, 80, 18, 9); ctx.fill();
    const bg = ctx.createRadialGradient(-30, -8, 4, -24, 0, 44);
    bg.addColorStop(0, '#fbe3d2'); bg.addColorStop(1, '#c78a6d');
    ctx.fillStyle = bg; ctx.beginPath(); ctx.ellipse(-24, 0, 42, 28, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#5a4a48'; ctx.beginPath(); ctx.ellipse(-24, 0, 34, 21, 0, 0, TAU); ctx.fill();
    for (let i = -28; i <= 28; i += 7) for (let j = -16; j <= 16; j += 7) {
      if ((i * i) / (30 * 30) + (j * j) / (18 * 18) > 1) continue;
      ctx.fillStyle = '#2a2222'; ctx.beginPath(); ctx.arc(-24 + i, j, 1.8, 0, TAU); ctx.fill();
      ctx.fillStyle = '#f3efe8'; ctx.beginPath(); ctx.arc(-24 + i - 0.6, j - 1.2, 1.3, 0, TAU); ctx.fill();
    }
    ctx.restore();
  },
  paintComb(ctx, x, y, r) {
    softShadow(ctx, x, y + 8, 64, 10, 0.25);
    ctx.save(); ctx.translate(x, y); ctx.rotate(r);
    ctx.fillStyle = 'rgba(236,140,170,0.85)';
    rrect(ctx, -60, -12, 120, 10, 4); ctx.fill();
    for (let i = -56; i <= 54; i += 6) ctx.fillRect(i, -4, 3, 14);
    ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.fillRect(-56, -10, 110, 2);
    ctx.restore();
  },
  paintTray(ctx, P, vel, rnd) {
    const { cx, cy } = P, w = 344, h = 172;
    softShadow(ctx, cx, cy + h / 2 + 8, w * 0.58, 26, 0.35);
    // 手前の板（厚み）
    const fg = ctx.createLinearGradient(0, cy + h / 2 - 6, 0, cy + h / 2 + 18);
    fg.addColorStop(0, '#d6b48e'); fg.addColorStop(1, '#8f6a45');
    ctx.fillStyle = fg; rrect(ctx, cx - w / 2, cy - h / 2 + 10, w, h + 8, 18); ctx.fill();
    // ふち
    const rg = ctx.createLinearGradient(0, cy - h / 2, 0, cy + h / 2);
    rg.addColorStop(0, '#fff3e2'); rg.addColorStop(1, '#e2c39c');
    ctx.fillStyle = rg; rrect(ctx, cx - w / 2, cy - h / 2, w, h, 18); ctx.fill();
    // ベルベット
    const iw = w - 26, ih = h - 26;
    ctx.save();
    rrect(ctx, cx - iw / 2, cy - ih / 2, iw, ih, 10); ctx.clip();
    const vg = ctx.createRadialGradient(cx, cy - 10, 20, cx, cy, iw * 0.65);
    vg.addColorStop(0, shade(vel, 0.18)); vg.addColorStop(1, shade(vel, -0.3));
    ctx.fillStyle = vg; ctx.fillRect(cx - iw / 2, cy - ih / 2, iw, ih);
    for (let i = 0; i < 900; i++) {
      ctx.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.07)';
      ctx.fillRect(cx - iw / 2 + rnd() * iw, cy - ih / 2 + rnd() * ih, 1.6, 1.6);
    }
    // 内側の影
    const ig = ctx.createLinearGradient(0, cy - ih / 2, 0, cy - ih / 2 + 22);
    ig.addColorStop(0, 'rgba(0,0,0,0.45)'); ig.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = ig; ctx.fillRect(cx - iw / 2, cy - ih / 2, iw, 22);
    // しきり
    const div = (x0, y0, x1, y1) => {
      ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.lineWidth = 9;
      ctx.beginPath(); ctx.moveTo(x0 + 2, y0 + 3); ctx.lineTo(x1 + 2, y1 + 3); ctx.stroke();
      ctx.strokeStyle = '#f2dcc0'; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
    };
    div(cx - 53, cy - ih / 2, cx - 53, cy + ih / 2);
    div(cx + 53, cy - ih / 2, cx + 53, cy + ih / 2);
    div(cx - iw / 2, cy, cx + iw / 2, cy);
    ctx.restore();
    ctx.strokeStyle = 'rgba(120,80,40,0.35)'; ctx.lineWidth = 1.5;
    rrect(ctx, cx - iw / 2, cy - ih / 2, iw, ih, 10); ctx.stroke();
  },

  // ---------- 窓の外（動的） ----------
  drawWindow(ctx, now, S) {
    const L = S.light;
    ctx.save();
    ctx.beginPath(); ctx.rect(WIN.x0, WIN.y0, WIN.x1 - WIN.x0, WIN.y1 - WIN.y0); ctx.clip();
    const g = ctx.createLinearGradient(0, WIN.y0, 0, WIN.y1);
    g.addColorStop(0, mix('#3d4a80', '#4f9fe3', L)); g.addColorStop(0.7, mix('#9c8fb8', '#b9dcf6', L)); g.addColorStop(1, mix('#e0b0a8', '#e8f4fb', L));
    ctx.fillStyle = g; ctx.fillRect(WIN.x0, WIN.y0, WIN.x1 - WIN.x0, WIN.y1 - WIN.y0);
    // 太陽の光
    const sg = ctx.createRadialGradient(650, 120, 5, 650, 120, 220);
    sg.addColorStop(0, `rgba(255,250,225,${0.95 * L})`); sg.addColorStop(0.2, `rgba(255,240,200,${0.5 * L})`); sg.addColorStop(1, 'rgba(255,240,200,0)');
    ctx.fillStyle = sg; ctx.fillRect(WIN.x0, WIN.y0, 340, 336);
    // 雲
    for (const c of S.clouds) {
      const x = WIN.x0 - 120 + ((c.x + now * c.v) % 600);
      ctx.fillStyle = `rgba(${Math.round(lerp(170, 255, L))},${Math.round(lerp(160, 255, L))},${Math.round(lerp(200, 255, L))},${0.75})`;
      for (const [dx, dy, r] of [[0, 0, 22], [24, -10, 26], [50, 0, 20], [26, 6, 20]]) {
        ctx.beginPath(); ctx.arc(x + dx * c.s, c.y + dy * c.s, r * c.s, 0, TAU); ctx.fill();
      }
    }
    // 鳥
    for (const b of S.birds) {
      const f = Math.sin(now * 18 + b.ph);
      ctx.strokeStyle = mix('#3a3a50', '#4a4a58', L); ctx.lineWidth = 2.4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(b.x - 9, b.y - f * 6); ctx.quadraticCurveTo(b.x - 4, b.y - 2, b.x, b.y); ctx.quadraticCurveTo(b.x + 4, b.y - 2, b.x + 9, b.y - f * 6); ctx.stroke();
    }
    // 遠くの家並みと電柱
    const hc = mix('#4a4f70', '#a9b6c8', L), rc = mix('#3e4262', '#6c86a6', L), rc2 = mix('#4a3e58', '#b77a64', L);
    const houses = [[625, 350, 70, 70, rc], [690, 370, 60, 50, rc2], [745, 340, 80, 80, rc], [830, 365, 70, 55, rc2], [895, 345, 85, 75, rc]];
    for (const [x, y, w, h, roof] of houses) {
      ctx.fillStyle = hc; ctx.fillRect(x, y, w, h);
      ctx.fillStyle = roof; ctx.beginPath(); ctx.moveTo(x - 8, y + 4); ctx.lineTo(x + w / 2, y - 22); ctx.lineTo(x + w + 8, y + 4); ctx.closePath(); ctx.fill();
      ctx.fillStyle = mix('#6c7090', '#e8f2fa', L * 0.8);
      ctx.fillRect(x + w * 0.2, y + 14, 12, 10); ctx.fillRect(x + w * 0.6, y + 14, 12, 10);
    }
    ctx.fillStyle = mix('#3a3a50', '#7a7a80', L);
    ctx.fillRect(868, 250, 6, 175); ctx.fillRect(852, 268, 38, 4);
    ctx.strokeStyle = mix('#3a3a50', '#5a5a64', L); ctx.lineWidth = 1.3;
    ctx.beginPath(); ctx.moveTo(WIN.x0, 300); ctx.quadraticCurveTo(760, 318, 871, 270); ctx.quadraticCurveTo(930, 290, WIN.x1, 284); ctx.stroke();
    // 木の枝
    const sway = Math.sin(now * 0.9) * 0.03 + Math.sin(now * 2.3) * 0.01 * (0.5 + S.wind);
    ctx.save(); ctx.translate(985, 140); ctx.rotate(sway);
    ctx.strokeStyle = mix('#2c2a3a', '#6a4a30', L); ctx.lineWidth = 9; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(-60, 10, -130, 40); ctx.stroke();
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(-70, 18); ctx.quadraticCurveTo(-90, -10, -120, -14); ctx.stroke();
    const leaves = [[-130, 40], [-120, -14], [-100, 30], [-84, 0], [-60, 20], [-140, 20], [-104, -20], [-40, 12]];
    leaves.forEach(([lx, ly], i) => {
      const a = Math.sin(now * 2 + i) * 0.2 + i;
      const lg = ctx.createLinearGradient(lx - 12, ly - 12, lx + 12, ly + 12);
      lg.addColorStop(0, mix('#2e3c40', '#9ad46a', L)); lg.addColorStop(1, mix('#1e2a30', '#3d8a3a', L));
      ctx.fillStyle = lg;
      ctx.beginPath(); ctx.ellipse(lx, ly, 16, 8, a, 0, TAU); ctx.fill();
    });
    ctx.restore();
    ctx.restore();
  },

  drawCurtains(ctx, now, S) {
    const o = S.curtain, wind = S.wind;
    const left = { x0: 588, x1: lerp(803, 672, o) }, right = { x0: lerp(797, 928, o), x1: 1012 };
    this.curtain(ctx, left.x0, left.x1, -1, o, now, S.light, wind);
    this.curtain(ctx, right.x0, right.x1, 1, o, now, S.light, wind);
    // 閉じているとき：すきまの朝の光
    if (o < 0.95) {
      const a = (1 - o) * 0.45;
      const gg = ctx.createLinearGradient(780, 0, 820, 0);
      gg.addColorStop(0, 'rgba(255,230,190,0)'); gg.addColorStop(0.5, `rgba(255,236,200,${a})`); gg.addColorStop(1, 'rgba(255,230,190,0)');
      ctx.fillStyle = gg; ctx.fillRect(760, 66, 80, 390);
    }
  },
  curtain(ctx, x0, x1, side, open, now, L, wind) {
    const top = 66, bot = 452, w = x1 - x0;
    const nf = 9, swing = (Math.sin(now * 0.8 + side) * 4 + Math.sin(now * 1.9) * 2) * (0.4 + wind);
    const tie = open > 0.5;
    const bx0 = x0 + swing * (side < 0 ? 0.3 : 1), bx1 = x1 + swing * (side < 0 ? 1 : 0.3);
    const tieY = 300;
    const pinch = tie ? (open - 0.5) * 2 : 0;
    ctx.beginPath();
    ctx.moveTo(x0, top); ctx.lineTo(x1, top);
    const inner1 = side < 0 ? x1 - pinch * w * 0.25 : x1;
    const inner0 = side > 0 ? x0 + pinch * w * 0.25 : x0;
    ctx.quadraticCurveTo(inner1 + (side < 0 ? 4 : 0), tieY - 60, inner1, tieY);
    ctx.quadraticCurveTo(lerp(inner1, bx1, 0.5) + (side < 0 ? 10 * pinch : 0), (tieY + bot) / 2, bx1, bot);
    for (let i = nf; i >= 0; i--) { const xx = lerp(bx0, bx1, i / nf); ctx.lineTo(xx, bot + (i % 2 ? 6 : 0)); }
    ctx.quadraticCurveTo(lerp(inner0, bx0, 0.5) - (side > 0 ? 10 * pinch : 0), (tieY + bot) / 2, inner0, tieY);
    ctx.quadraticCurveTo(inner0 - (side > 0 ? 4 : 0), tieY - 60, x0, top);
    ctx.closePath();
    const base = '#f2c3ae';
    const g = ctx.createLinearGradient(x0, 0, x1, 0);
    for (let i = 0; i <= nf; i++) {
      const f = i / nf;
      g.addColorStop(Math.min(1, f), i % 2 ? shade(base, -0.18 - open * 0.08) : shade(base, 0.22));
    }
    ctx.fillStyle = g; ctx.fill();
    // 逆光（閉じているとき）
    ctx.save(); ctx.clip();
    const bl = (1 - open) * 0.35;
    if (bl > 0.01) {
      const lg = ctx.createRadialGradient(800, 250, 20, 800, 250, 260);
      lg.addColorStop(0, `rgba(255,220,180,${bl})`); lg.addColorStop(1, 'rgba(255,220,180,0)');
      ctx.fillStyle = lg; ctx.fillRect(x0 - 20, top, w + 40, bot - top + 10);
    }
    ctx.fillStyle = 'rgba(120,60,40,0.12)'; ctx.fillRect(x0 - 20, top, w + 40, 12);
    ctx.restore();
    // リング
    ctx.fillStyle = '#c9b49a';
    for (let i = 0; i <= 6; i++) { ctx.beginPath(); ctx.arc(lerp(x0 + 6, x1 - 6, i / 6), top + 2, 4, 0, TAU); ctx.fill(); }
    // タッセル
    if (tie) {
      const tx = side < 0 ? lerp(x0, inner1, 0.5) : lerp(inner0, x1, 0.5);
      ctx.fillStyle = '#d28a6e'; rrect(ctx, tx - w * 0.5 * (1 - pinch * 0.3) - 4, tieY - 7, w * (1 - pinch * 0.3) + 8, 14, 6); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.3)'; ctx.fillRect(tx - w * 0.4, tieY - 4, w * 0.8, 3);
    }
  },

  // ---------- 光（動的） ----------
  drawLight(ctx, now, S) {
    const v = this.view, L = S.light;
    const sun = (0.82 + 0.18 * Math.sin(now * 0.21) * Math.sin(now * 0.13 + 1)) * L;
    if (sun > 0.01) {
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      const beams = [[650, 90, 760, 90, 1080, 1000, 820, 1000, 0.16], [790, 100, 900, 100, 1340, 1000, 1110, 1000, 0.12], [910, 250, 965, 250, 1500, 1000, 1390, 1000, 0.07]];
      for (const [ax, ay, bx, by, cx2, cy2, dx, dy, a] of beams) {
        const g = ctx.createLinearGradient(ax, ay, dx, dy);
        g.addColorStop(0, `rgba(255,240,205,${a * sun})`); g.addColorStop(1, 'rgba(255,240,205,0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.lineTo(cx2, cy2); ctx.lineTo(dx, dy); ctx.closePath(); ctx.fill();
      }
      // 机に落ちた窓の形の光
      ctx.fillStyle = `rgba(255,236,190,${0.13 * sun})`;
      ctx.beginPath(); ctx.moveTo(930, 800); ctx.lineTo(1170, 800); ctx.lineTo(1300, 990); ctx.lineTo(980, 990); ctx.closePath(); ctx.fill();
      ctx.restore();
      // ほこりのきらめき
      for (const p of S.motes) {
        const a = (0.35 + 0.65 * Math.abs(Math.sin(now * p.f + p.ph))) * sun * p.a;
        ctx.fillStyle = `rgba(255,250,230,${a})`;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, TAU); ctx.fill();
      }
    }
    // 夜明け前の暗さ（青っぽく）
    const dark = 1 - L;
    if (dark > 0.001) {
      ctx.save();
      ctx.globalCompositeOperation = 'multiply';
      ctx.fillStyle = mix('#ffffff', '#7480b4', dark * 0.9);
      ctx.fillRect(v.x0, v.y0, v.x1 - v.x0, v.y1 - v.y0);
      ctx.restore();
      const gg = ctx.createRadialGradient(800, 260, 10, 800, 260, 420);
      gg.addColorStop(0, `rgba(255,215,180,${0.16 * dark})`); gg.addColorStop(1, 'rgba(255,215,180,0)');
      ctx.fillStyle = gg; ctx.fillRect(v.x0, v.y0, v.x1 - v.x0, v.y1 - v.y0);
    }
    // あたたかい色味
    ctx.fillStyle = `rgba(255,214,160,${0.05 * L})`;
    ctx.fillRect(v.x0, v.y0, v.x1 - v.x0, v.y1 - v.y0);
    // 周辺減光
    const vg = ctx.createRadialGradient(800, 520, 420, 800, 520, 1050);
    vg.addColorStop(0, 'rgba(40,20,10,0)'); vg.addColorStop(1, `rgba(40,20,10,${0.32 - 0.1 * L})`);
    ctx.fillStyle = vg; ctx.fillRect(v.x0, v.y0, v.x1 - v.x0, v.y1 - v.y0);
  },
};
