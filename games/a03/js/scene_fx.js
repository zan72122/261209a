'use strict';
// ---- 濡れた地面・光（雲の影）・虹・チョウ ----
const Wet = {
  X: -700, Y: 420, WW: 3000, WH: 1100, K: 0.4, c: null, x: null, fadeT: 0,
  init() {
    [this.c, this.x] = U.canvas(this.WW * this.K, this.WH * this.K);
  },
  // 地面に水がしみる（遠近で横長のだ円）
  stamp(wx, wy, r, a, col) {
    if (wy < 448) return;
    const x = this.x, K = this.K;
    const px = (wx - this.X) * K, py = (wy - this.Y) * K, pr = r * K * G.depthScale(wy);
    const g = x.createRadialGradient(px, py, 0, px, py, pr);
    const c = col || [46, 50, 56];
    g.addColorStop(0, U.rgba(c, a)); g.addColorStop(1, U.rgba(c, 0));
    x.save(); x.translate(px, py); x.scale(1, 0.38); x.translate(-px, -py);
    x.fillStyle = g; x.beginPath(); x.arc(px, py, pr, 0, Math.PI * 2); x.fill();
    x.restore();
  },
  update(dt) {
    this.fadeT += dt;
    if (this.fadeT > 0.8) {
      this.fadeT = 0;
      const x = this.x;
      x.globalCompositeOperation = 'destination-out';
      x.fillStyle = 'rgba(0,0,0,0.035)';
      x.fillRect(0, 0, this.c.width, this.c.height);
      x.globalCompositeOperation = 'source-over';
    }
  },
  draw(ctx) {
    ctx.drawImage(this.c, this.X, this.Y, this.WW, this.WH);
  },
};

const FX = {
  mistC: null, mistX: null, mk: 1 / 3,
  init() {
    [this.mistC, this.mistX] = U.canvas(G.W * this.mk + 2, G.H * this.mk + 2);
    if (!this.blob) {
      const [c, x] = U.canvas(64, 64);
      const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
      g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.5, 'rgba(255,255,255,0.5)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      x.fillStyle = g; x.fillRect(0, 0, 64, 64);
      this.blob = c;
    }
  },
};

// 雲の影の境界（奥へ流れていく）と日ざし
FX.drawLight = function (ctx) {
  const w = G.vx1 - G.vx0 + 20;
  const e = G.sunEdge;
  if (e > G.vy0 - 160) {
    ctx.globalCompositeOperation = 'multiply';
    const g = ctx.createLinearGradient(0, e - 150, 0, e + 150);
    g.addColorStop(0, 'rgba(178,186,202,1)');
    g.addColorStop(1, 'rgba(178,186,202,0)');
    ctx.fillStyle = g;
    ctx.fillRect(G.vx0 - 10, G.vy0 - 10, w, Math.min(e + 150, G.vy1 + 10) - G.vy0 + 10);
    ctx.globalCompositeOperation = 'source-over';
  }
  if (G.sun > 0.01) {
    ctx.globalCompositeOperation = 'soft-light';
    ctx.fillStyle = `rgba(255,214,150,${0.22 * U.ease(G.sun)})`;
    ctx.fillRect(G.vx0 - 10, G.vy0 - 10, w, G.vy1 - G.vy0 + 20);
    ctx.globalCompositeOperation = 'source-over';
  }
  // ふちを少しだけ暗く（写真のような奥行き）
  const cx = (G.vx0 + G.vx1) / 2, cy = (G.vy0 + G.vy1) / 2;
  const R = Math.hypot(G.vx1 - G.vx0, G.vy1 - G.vy0) / 2;
  const v = ctx.createRadialGradient(cx, cy, R * 0.55, cx, cy, R * 1.05);
  v.addColorStop(0, 'rgba(20,20,30,0)'); v.addColorStop(1, 'rgba(20,20,30,0.22)');
  ctx.fillStyle = v;
  ctx.fillRect(G.vx0 - 10, G.vy0 - 10, w, G.vy1 - G.vy0 + 20);
};

// 虹：太陽を背にしたとき、霧のあるところにだけ見える（中心は太陽の反対側）
FX.RB = { cx: 880, cy: 1190, r: 710 };
FX.drawRainbow = function (ctx, mist) {
  if (G.sun < 0.05 || mist.length === 0) return;
  const x = this.mistX, k = this.mk;
  x.setTransform(1, 0, 0, 1, 0, 0);
  x.globalCompositeOperation = 'source-over';
  x.clearRect(0, 0, this.mistC.width, this.mistC.height);
  x.setTransform(k * G.s, 0, 0, k * G.s, k * G.ox, k * G.oy);
  for (const m of mist) {
    const a = m.a * (m.life / m.max < 0.3 ? m.life / m.max / 0.3 : 1);
    if (a <= 0.005) continue;
    x.globalAlpha = Math.min(1, a);
    x.drawImage(this.blob, m.x - m.r, m.y - m.r, m.r * 2, m.r * 2);
  }
  x.globalAlpha = 1;
  x.globalCompositeOperation = 'source-in';
  const { cx, cy, r } = FX.RB;
  // 主虹（内側が紫・外側が赤）と、うすい副虹（色が逆）
  const r0 = r - 70, r1 = r * 1.26 + 76;
  const g = x.createRadialGradient(cx, cy, r0, cx, cy, r1);
  const P = (rad) => U.clamp((rad - r0) / (r1 - r0), 0, 1);
  const cols = [[150, 80, 230], [70, 110, 255], [60, 200, 120], [250, 235, 80], [255, 160, 50], [240, 50, 50]];
  const addBand = (rr, w, alpha, rev) => {
    const cs = rev ? cols.slice().reverse() : cols;
    g.addColorStop(P(rr - w), 'rgba(255,255,255,0)');
    cs.forEach((c, i) => g.addColorStop(P(rr - w + (0.12 + i * 0.152) * 2 * w), U.rgba(c, alpha)));
    g.addColorStop(P(rr + w), 'rgba(255,255,255,0)');
  };
  addBand(r, 62, 0.85, false);
  addBand(r * 1.26, 70, 0.32, true);
  x.fillStyle = g;
  x.beginPath(); x.arc(cx, cy, r1, 0, Math.PI * 2); x.arc(cx, cy, r0, 0, Math.PI * 2, true); x.fill();
  x.globalCompositeOperation = 'source-over';
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = U.ease(G.sun) * 0.82;
  ctx.drawImage(this.mistC, 0, 0, this.mistC.width / k * G.dpr, this.mistC.height / k * G.dpr);
  ctx.restore();
};

// モンシロチョウ（晴れると飛んでくる）
FX.drawButterfly = function (ctx) {
  const a = U.clamp((G.sun - 0.6) / 0.4, 0, 1);
  if (a <= 0) return;
  const t = G.t;
  const bx = 820 + 520 * Math.sin(t * 0.11) + 110 * Math.sin(t * 0.67);
  const by = 470 + 80 * Math.sin(t * 0.29) + 36 * Math.sin(t * 1.9);
  const flap = Math.abs(Math.sin(t * 16));
  const dir = Math.cos(t * 0.11) >= 0 ? 1 : -1;
  ctx.save();
  ctx.globalAlpha = a;
  ctx.translate(bx, by); ctx.scale(dir * 0.9, 0.9);
  ctx.fillStyle = 'rgba(40,40,40,0.15)';
  for (const s of [-1, 1]) {
    ctx.save(); ctx.scale(s * (0.25 + 0.75 * flap), 1);
    ctx.fillStyle = '#f7f6ee';
    ctx.beginPath(); ctx.ellipse(8, -6, 9, 7, -0.5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(6, 4, 6, 5, 0.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#4d4d4d';
    ctx.beginPath(); ctx.arc(13, -10, 2.2, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(9, -5, 1.5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = '#3a3a3a';
  ctx.beginPath(); ctx.ellipse(0, 0, 1.6, 7, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
};
