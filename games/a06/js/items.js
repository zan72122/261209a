'use strict';
// ---- 髪飾り6種 ----
// style: その髪飾りをつけた子の髪型
const ITEMS = [
  { kind: 'bow',       style: 'pony',     c: '#d42a3f' }, // 赤いサテンの大きなリボン → ポニーテール
  { kind: 'scrunchie', style: 'twin',     c: '#f39bbb' }, // ピンクの水玉シュシュ2こ → ツインテール
  { kind: 'headband',  style: 'straight', c: '#f6c53a' }, // 黄色いカチューシャ → さらさらロング
  { kind: 'clips',     style: 'bob',      c: '#4aa3e6' }, // 水色のヘアピン2本 → ボブ
  { kind: 'flower',    style: 'braid',    c: '#ffffff' }, // 白い花のヘアクリップ → 横みつあみ
  { kind: 'tie',       style: 'bun',      c: '#8f55d6' }, // むらさきのぼんぼんゴム → おだんご
];

function drawBow(ctx, c, t, swing) {
  const dk = shade(c, -0.55), md = c, lt = shade(c, 0.32);
  swing = swing || 0;
  // しっぽ（ループのうしろ）
  for (const s of [-1, 1]) {
    ctx.save();
    ctx.rotate(s * 0.3 + Math.sin(t * 1.7 + s) * 0.06 + swing * 0.2);
    const g = ctx.createLinearGradient(s * -6, 0, s * 20, 0);
    g.addColorStop(0, dk); g.addColorStop(0.35, md); g.addColorStop(0.62, lt); g.addColorStop(1, dk);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(s * -6, 4);
    ctx.bezierCurveTo(s * -4, 24, s * 2, 44, s * 1, 64);
    ctx.lineTo(s * 10, 55);
    ctx.lineTo(s * 21, 66);
    ctx.bezierCurveTo(s * 19, 44, s * 13, 22, s * 11, 4);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  // ループ
  for (const s of [-1, 1]) {
    const g = ctx.createRadialGradient(s * 32, -12, 3, s * 30, -4, 50);
    g.addColorStop(0, lt); g.addColorStop(0.5, md); g.addColorStop(1, dk);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(s * 6, -7);
    ctx.bezierCurveTo(s * 22, -46, s * 66, -44, s * 61, -8);
    ctx.bezierCurveTo(s * 64, 26, s * 24, 25, s * 6, 8);
    ctx.closePath(); ctx.fill();
    // 内側の折り目
    ctx.fillStyle = rgba('#3a0008', 0.28);
    ctx.beginPath();
    ctx.moveTo(s * 8, -3);
    ctx.quadraticCurveTo(s * 32, -16, s * 50, -6);
    ctx.quadraticCurveTo(s * 30, 2, s * 8, 5);
    ctx.closePath(); ctx.fill();
    // サテンのつや
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 3; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(s * 16, -24); ctx.quadraticCurveTo(s * 34, -36, s * 52, -24); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.2)';
    ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(s * 20, 14); ctx.quadraticCurveTo(s * 40, 18, s * 54, 6); ctx.stroke();
  }
  // むすび目
  const kg = ctx.createLinearGradient(-11, 0, 11, 0);
  kg.addColorStop(0, dk); kg.addColorStop(0.45, lt); kg.addColorStop(1, dk);
  ctx.fillStyle = kg;
  rrect(ctx, -11, -14, 22, 27, 8); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-3, -9); ctx.lineTo(-3, 7); ctx.stroke();
}

function drawScrunchie(ctx, c, flat) {
  const rx = flat ? 26 : 29, ry = flat ? 13 : 20, n = 16;
  const dk = shade(c, -0.4), lt = shade(c, 0.4);
  const bump = (a, r) => {
    const x = Math.cos(a) * rx, y = Math.sin(a) * ry;
    const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.45, r * 0.1, x, y, r * 1.05);
    g.addColorStop(0, lt); g.addColorStop(0.55, c); g.addColorStop(1, dk);
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
    return { x, y };
  };
  for (let i = 0; i < n; i++) { const a = Math.PI + (i / n) * Math.PI; bump(a, flat ? 10 : 11); }
  if (!flat) {
    ctx.fillStyle = shade(c, -0.62);
    ctx.beginPath(); ctx.ellipse(0, 1, rx * 0.42, ry * 0.36, 0, 0, TAU); ctx.fill();
  }
  const front = [];
  for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI; front.push(bump(a, flat ? 11 : 12)); }
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  front.forEach((p, i) => { if (i % 2 === 0) { ctx.beginPath(); ctx.arc(p.x + 2, p.y - 2, 2.4, 0, TAU); ctx.fill(); } });
}

function drawHeadbandArc(ctx, c, cx, cy, rx, ry, a0, a1, w) {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = shade(c, -0.45); ctx.lineWidth = w + 3;
  ctx.beginPath(); ctx.ellipse(cx, cy + 2, rx, ry, 0, a0, a1); ctx.stroke();
  const g = ctx.createLinearGradient(0, cy - ry - w, 0, cy - ry * 0.3);
  g.addColorStop(0, shade(c, 0.45)); g.addColorStop(0.5, c); g.addColorStop(1, shade(c, -0.25));
  ctx.strokeStyle = g; ctx.lineWidth = w;
  ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, a0, a1); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = w * 0.22;
  ctx.beginPath(); ctx.ellipse(cx, cy - w * 0.18, rx, ry, 0, a0 + 0.25, a1 - 0.6); ctx.stroke();
  // 水玉
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  for (let a = a0 + 0.18; a < a1 - 0.1; a += 0.24) {
    ctx.beginPath(); ctx.arc(cx + Math.cos(a) * rx, cy + Math.sin(a) * ry + w * 0.12, w * 0.13, 0, TAU); ctx.fill();
  }
  ctx.restore();
}

function drawClip(ctx, c) {
  ctx.fillStyle = '#b9bec6';
  rrect(ctx, -30, -4, 60, 12, 6); ctx.fill();
  const g = ctx.createLinearGradient(0, -9, 0, 5);
  g.addColorStop(0, shade(c, 0.5)); g.addColorStop(0.45, c); g.addColorStop(1, shade(c, -0.45));
  ctx.fillStyle = g;
  rrect(ctx, -30, -9, 60, 13, 6.5); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 2; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-24, -6); ctx.lineTo(12, -6); ctx.stroke();
  const rg = ctx.createRadialGradient(20, -4.5, 0.5, 21, -2.5, 6);
  rg.addColorStop(0, '#ffffff'); rg.addColorStop(0.5, '#d8f0ff'); rg.addColorStop(1, '#7fb8e0');
  ctx.fillStyle = rg;
  ctx.beginPath(); ctx.arc(21, -2.5, 5.5, 0, TAU); ctx.fill();
}

function drawFlower(ctx, t) {
  // 葉
  for (const s of [-1, 1]) {
    ctx.save();
    ctx.translate(s * 22, 16); ctx.rotate(s * 0.7);
    const g = ctx.createLinearGradient(0, -8, 0, 8);
    g.addColorStop(0, '#8fcf6a'); g.addColorStop(1, '#3f8a3a');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.ellipse(0, 0, 18, 7.5, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(230,255,210,0.5)'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(-14, 0); ctx.lineTo(14, 0); ctx.stroke();
    ctx.restore();
  }
  // 花びら
  const n = 12;
  for (let i = 0; i < n; i++) {
    ctx.save();
    ctx.rotate((i / n) * TAU + 0.1);
    const g = ctx.createLinearGradient(0, -6, 0, -38);
    g.addColorStop(0, '#e9e1d6'); g.addColorStop(0.35, '#fbf8f3'); g.addColorStop(1, '#ffffff');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.ellipse(0, -21, 7.5, 16, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(150,135,120,0.35)'; ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();
  }
  // 花芯
  const cg = ctx.createRadialGradient(-3, -3, 1, 0, 0, 12);
  cg.addColorStop(0, '#ffe680'); cg.addColorStop(0.6, '#f2b21f'); cg.addColorStop(1, '#c67d10');
  ctx.fillStyle = cg;
  ctx.beginPath(); ctx.arc(0, 0, 11.5, 0, TAU); ctx.fill();
  ctx.fillStyle = 'rgba(140,80,0,0.45)';
  for (let i = 0; i < 14; i++) {
    const a = i * 2.4, r = Math.sqrt(i / 14) * 9;
    ctx.beginPath(); ctx.arc(Math.cos(a) * r, Math.sin(a) * r, 1.1, 0, TAU); ctx.fill();
  }
}

function drawBead(ctx, x, y, r, c) {
  const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.08, x, y, r);
  g.addColorStop(0, shade(c, 0.75)); g.addColorStop(0.4, c); g.addColorStop(1, shade(c, -0.55));
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
  // 底の照り返し
  ctx.fillStyle = rgba('#ffffff', 0.22);
  ctx.beginPath(); ctx.ellipse(x + r * 0.15, y + r * 0.5, r * 0.5, r * 0.25, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  ctx.beginPath(); ctx.ellipse(x - r * 0.38, y - r * 0.42, r * 0.22, r * 0.15, -0.6, 0, TAU); ctx.fill();
}

function drawTie(ctx, c) {
  ctx.strokeStyle = shade(c, -0.35); ctx.lineWidth = 5;
  ctx.beginPath(); ctx.ellipse(0, 8, 25, 12, 0, 0, TAU); ctx.stroke();
  ctx.strokeStyle = shade(c, 0.2); ctx.lineWidth = 2;
  ctx.beginPath(); ctx.ellipse(0, 7, 25, 12, 0, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
  drawBead(ctx, -15, -8, 13, c);
  drawBead(ctx, 14, -11, 13, c);
}

// 単体描画（トレイ／飛行中）。原点中心。
function drawItem(ctx, idx, t, swing) {
  const it = ITEMS[idx];
  switch (it.kind) {
    case 'bow': drawBow(ctx, it.c, t, swing); break;
    case 'scrunchie':
      ctx.save(); ctx.translate(-20, -8); ctx.scale(0.78, 0.78); drawScrunchie(ctx, it.c, false); ctx.restore();
      ctx.save(); ctx.translate(22, 10); ctx.scale(0.78, 0.78); drawScrunchie(ctx, it.c, false); ctx.restore();
      break;
    case 'headband': drawHeadbandArc(ctx, it.c, 0, 30, 48, 44, Math.PI * 1.08, Math.PI * 1.92, 12); break;
    case 'clips':
      ctx.save(); ctx.translate(-2, -11); ctx.rotate(-0.12); drawClip(ctx, it.c); ctx.restore();
      ctx.save(); ctx.translate(4, 12); ctx.rotate(0.1); drawClip(ctx, it.c); ctx.restore();
      break;
    case 'flower': drawFlower(ctx, t); break;
    case 'tie': drawTie(ctx, it.c); break;
  }
}
