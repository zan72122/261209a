'use strict';
// ---- 事前に描いておく素材（泡・シャボン玉・スポンジ・アヒル） ----
const SPR = {};

function makePuff(seed, tint) {
  const S = 256, c = mkCanvas(S, S), x = c.getContext('2d'), R = 124, C = 128, r = rng(seed);
  const g = x.createRadialGradient(C - 10, C - 34, 8, C, C, R);
  if (tint) {
    g.addColorStop(0, '#f2f6fa'); g.addColorStop(0.6, '#e2e9f0'); g.addColorStop(1, '#c9d4df');
  } else {
    g.addColorStop(0, '#ffffff'); g.addColorStop(0.6, '#f9fbfd'); g.addColorStop(1, '#e6edf3');
  }
  x.fillStyle = g; circle(x, C, C, R); x.fill();
  // 上は明るく、下は影
  x.globalCompositeOperation = 'source-atop';
  const v = x.createLinearGradient(0, C - R, 0, C + R);
  v.addColorStop(0, 'rgba(255,255,255,0.7)'); v.addColorStop(0.45, 'rgba(255,255,255,0)');
  v.addColorStop(0.75, 'rgba(150,170,192,0.12)'); v.addColorStop(1, tint ? 'rgba(120,140,165,0.42)' : 'rgba(140,160,185,0.32)');
  x.fillStyle = v; x.fillRect(0, 0, S, S);
  x.globalCompositeOperation = 'source-over';
  // こまかい泡のつぶ
  for (let i = 0; i < 300; i++) {
    const a = r() * TAU, d = Math.sqrt(r()) * R * 0.9, bx = C + Math.cos(a) * d, by = C + Math.sin(a) * d;
    const br = 1.5 + r() * r() * 10;
    x.strokeStyle = `rgba(140,162,184,${0.1 + 0.18 * (d / R)})`; x.lineWidth = 0.9;
    circle(x, bx, by, br); x.stroke();
    x.fillStyle = 'rgba(255,255,255,0.8)'; circle(x, bx - br * 0.35, by - br * 0.4, br * 0.28); x.fill();
  }
  // 光の照り返し
  const h = x.createRadialGradient(C - 40, C - 48, 0, C - 40, C - 48, 50);
  h.addColorStop(0, 'rgba(255,255,255,0.9)'); h.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = h; circle(x, C - 40, C - 48, 50); x.fill();
  // ふちをやわらかく
  const m = x.createRadialGradient(C, C, 0, C, C, R);
  m.addColorStop(0, 'rgba(0,0,0,1)'); m.addColorStop(0.86, 'rgba(0,0,0,1)'); m.addColorStop(1, 'rgba(0,0,0,0)');
  x.globalCompositeOperation = 'destination-in'; x.fillStyle = m; x.fillRect(0, 0, S, S);
  x.globalCompositeOperation = 'source-over';
  return c;
}

function makeFoamTex() {
  const S = 256, c = mkCanvas(S, S), x = c.getContext('2d'), r = rng(99);
  x.fillStyle = '#f4f8fb'; x.fillRect(0, 0, S, S);
  for (let i = 0; i < 520; i++) {
    const bx = r() * S, by = r() * S, br = 1.2 + r() * r() * 11;
    for (const dx of [-S, 0, S]) for (const dy of [-S, 0, S]) {
      const px = bx + dx, py = by + dy;
      if (px < -br || px > S + br || py < -br || py > S + br) continue;
      x.fillStyle = 'rgba(255,255,255,0.55)'; circle(x, px, py, br); x.fill();
      x.strokeStyle = 'rgba(150,172,194,0.32)'; x.lineWidth = 0.8; circle(x, px, py, br); x.stroke();
      x.fillStyle = 'rgba(255,255,255,0.95)'; circle(x, px - br * 0.35, py - br * 0.4, br * 0.25); x.fill();
    }
  }
  return c;
}

// シャボン玉（薄膜の虹色）
function makeBubble(k) {
  const S = 128, C = 64, R = 60, c = mkCanvas(S, S), x = c.getContext('2d');
  const film = mkCanvas(S, S), f = film.getContext('2d');
  const hue0 = k * 53;
  if (f.createConicGradient) {
    const cg = f.createConicGradient(k * 0.9, C, C);
    for (let i = 0; i <= 8; i++) cg.addColorStop(i / 8, `hsl(${(hue0 + i * 45) % 360},95%,${i % 2 ? 70 : 62}%)`);
    f.fillStyle = cg;
  } else {
    const lg = f.createLinearGradient(0, 0, S, S);
    for (let i = 0; i <= 6; i++) lg.addColorStop(i / 6, `hsl(${(hue0 + i * 60) % 360},95%,66%)`);
    f.fillStyle = lg;
  }
  f.fillRect(0, 0, S, S);
  const m = f.createRadialGradient(C, C, 0, C, C, R);
  m.addColorStop(0, 'rgba(0,0,0,0.03)'); m.addColorStop(0.65, 'rgba(0,0,0,0.07)');
  m.addColorStop(0.88, 'rgba(0,0,0,0.34)'); m.addColorStop(0.97, 'rgba(0,0,0,0.75)'); m.addColorStop(1, 'rgba(0,0,0,0)');
  f.globalCompositeOperation = 'destination-in'; f.fillStyle = m; f.fillRect(0, 0, S, S);
  x.drawImage(film, 0, 0);
  x.strokeStyle = 'rgba(255,255,255,0.45)'; x.lineWidth = 1.1; circle(x, C, C, R - 1); x.stroke();
  // 窓の映り込み
  x.save(); x.translate(C - R * 0.4, C - R * 0.42); x.rotate(-0.7);
  const hg = x.createRadialGradient(0, 0, 0, 0, 0, R * 0.32);
  hg.addColorStop(0, 'rgba(255,255,255,0.95)'); hg.addColorStop(0.6, 'rgba(255,255,255,0.5)'); hg.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = hg; ellipse(x, 0, 0, R * 0.32, R * 0.16); x.fill();
  x.restore();
  x.fillStyle = 'rgba(255,255,255,0.6)'; ellipse(x, C + R * 0.45, C + R * 0.5, R * 0.1, R * 0.05, -0.7); x.fill();
  return c;
}

function makeFoamBit() {
  const S = 64, C = 32, R = 30, c = mkCanvas(S, S), x = c.getContext('2d');
  const g = x.createRadialGradient(C - 6, C - 8, 2, C, C, R);
  g.addColorStop(0, 'rgba(255,255,255,0.95)'); g.addColorStop(0.7, 'rgba(244,248,252,0.85)');
  g.addColorStop(0.92, 'rgba(170,188,206,0.85)'); g.addColorStop(1, 'rgba(170,188,206,0)');
  x.fillStyle = g; circle(x, C, C, R); x.fill();
  x.fillStyle = 'rgba(255,255,255,1)'; circle(x, C - 10, C - 11, 5); x.fill();
  return c;
}

function makeSponge() {
  const c = mkCanvas(180, 124), x = c.getContext('2d'), r = rng(5);
  const g = x.createLinearGradient(0, 12, 0, 112);
  g.addColorStop(0, '#ffe680'); g.addColorStop(0.5, '#fbc94a'); g.addColorStop(1, '#de9f28');
  x.fillStyle = g; rrect(x, 12, 12, 156, 100, 30); x.fill();
  x.save(); rrect(x, 12, 12, 156, 100, 30); x.clip();
  x.fillStyle = 'rgba(180,110,20,0.22)'; x.fillRect(0, 86, 180, 40);
  for (let i = 0; i < 520; i++) {
    const px = 12 + r() * 156, py = 12 + r() * 100, rx = 0.8 + r() * r() * 4.5, ry = rx * (0.55 + r() * 0.5);
    x.fillStyle = `rgba(150,92,12,${0.22 + r() * 0.3})`; ellipse(x, px, py, rx, ry, r() * 3); x.fill();
    x.fillStyle = 'rgba(255,244,190,0.35)'; ellipse(x, px - 0.6, py - ry - 0.4, rx * 0.8, 0.6); x.fill();
  }
  const h = x.createLinearGradient(0, 12, 0, 50);
  h.addColorStop(0, 'rgba(255,255,230,0.55)'); h.addColorStop(1, 'rgba(255,255,230,0)');
  x.fillStyle = h; x.fillRect(0, 12, 180, 40);
  x.restore();
  x.strokeStyle = 'rgba(170,105,20,0.4)'; x.lineWidth = 2; rrect(x, 12, 12, 156, 100, 30); x.stroke();
  return c;
}

function makeDuck() {
  const c = mkCanvas(200, 160), x = c.getContext('2d');
  const yel = (cx, cy, r) => {
    const g = x.createRadialGradient(cx - r * 0.35, cy - r * 0.45, r * 0.1, cx, cy, r * 1.05);
    g.addColorStop(0, '#fff5a8'); g.addColorStop(0.45, '#ffd935'); g.addColorStop(1, '#e49b00');
    return g;
  };
  // しっぽと胴
  x.fillStyle = yel(110, 110, 70);
  x.beginPath(); x.moveTo(40, 112);
  x.bezierCurveTo(40, 70, 120, 66, 150, 84); x.bezierCurveTo(165, 70, 178, 56, 184, 62);
  x.bezierCurveTo(186, 92, 178, 128, 140, 140); x.bezierCurveTo(100, 150, 50, 146, 40, 112);
  x.fill();
  // 羽
  x.strokeStyle = 'rgba(205,130,0,0.55)'; x.lineWidth = 4; x.lineCap = 'round';
  x.beginPath(); x.moveTo(98, 104); x.bezierCurveTo(118, 126, 146, 120, 156, 100); x.stroke();
  x.fillStyle = 'rgba(255,240,150,0.45)'; ellipse(x, 126, 104, 26, 12, -0.2); x.fill();
  // 頭
  x.fillStyle = yel(66, 56, 38); circle(x, 66, 58, 36); x.fill();
  // くちばし
  const bg = x.createLinearGradient(0, 56, 0, 84);
  bg.addColorStop(0, '#ffa040'); bg.addColorStop(1, '#e8601a');
  x.fillStyle = bg; x.beginPath(); x.moveTo(40, 62);
  x.bezierCurveTo(22, 58, 6, 64, 8, 72); x.bezierCurveTo(10, 82, 30, 84, 44, 78); x.closePath(); x.fill();
  x.strokeStyle = 'rgba(160,60,10,0.5)'; x.lineWidth = 1.5;
  x.beginPath(); x.moveTo(11, 72); x.lineTo(40, 71); x.stroke();
  // 目
  x.fillStyle = '#1b130c'; ellipse(x, 56, 46, 6, 7.5); x.fill();
  x.fillStyle = '#fff'; circle(x, 54, 43, 2.4); x.fill();
  // つや
  x.fillStyle = 'rgba(255,255,255,0.6)'; ellipse(x, 78, 34, 10, 5, -0.5); x.fill();
  return c;
}

function makeSoft(size, col) {
  const c = mkCanvas(size, size), x = c.getContext('2d'), h = size / 2;
  const g = x.createRadialGradient(h, h, 0, h, h, h);
  g.addColorStop(0, col); g.addColorStop(1, col.replace(/[\d.]+\)$/, '0)'));
  x.fillStyle = g; x.fillRect(0, 0, size, size);
  return c;
}

function buildSprites() {
  const b = mkCanvas(64, 64), bx = b.getContext('2d');
  const g = bx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(0.45, 'rgba(0,0,0,0.75)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  bx.fillStyle = g; bx.fillRect(0, 0, 64, 64);
  SPR.brush = b;
  SPR.puffs = [makePuff(11), makePuff(23), makePuff(37)];
  SPR.puffsD = [makePuff(51, true), makePuff(63, true)];
  SPR.foamTex = makeFoamTex();
  SPR.bubbles = [0, 1, 2, 3, 4, 5].map(makeBubble);
  SPR.fbit = makeFoamBit();
  SPR.sponge = makeSponge();
  SPR.duck = makeDuck();
  SPR.steam = makeSoft(128, 'rgba(255,255,255,0.5)');
  SPR.glow = makeSoft(128, 'rgba(255,247,220,0.9)');
}
