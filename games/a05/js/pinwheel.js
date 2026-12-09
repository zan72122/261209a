'use strict';
// 紙の風車（かざぐるま）：物理と描画
(function () {
  const G = window.G;

  class Pinwheel {
    constructor(o) {
      this.x = o.x; this.baseY = o.baseY; this.stick = o.stick; // 棒の根元と長さ
      this.r = o.r;
      this.colors = o.colors.map(G.hex);
      this.back = G.hex(o.back || '#fbf6ea');
      this.bead = G.hex(o.bead || '#d63a2f');
      this.angle = o.angle !== undefined ? o.angle : Math.random() * G.TAU;
      this.omega = 0;
      this.gain = o.gain || 30;      // 風の強さ → 回転の速さ
      this.drag = o.drag || 0.35;    // 惰性で回る具合
      this.bend = 0; this.bendV = 0; // 棒のしなり
      this.rock = 0; this.rockV = 0; // 微風でのゆらぎ
      this.wind = 0;
      this.ph = Math.random() * 100;
      this.blur = 0;
      this.stickCol = o.stickCol || [196, 170, 110];
    }
    get hx() { return this.x + this.bend * this.stick * 0.18; }
    get hy() { return this.baseY - this.stick + Math.abs(this.bend) * this.stick * 0.02; }

    kick(w) { this.omega = Math.min(60, this.omega + w); this.bendV += w * 0.03; }

    update(dt, wind, push) {
      // wind: 風車に当たる風の強さ（0〜1以上） push: 横向きの風（棒のしなり用）
      this.wind = wind;
      const target = wind * this.gain;
      if (target > this.omega) this.omega += (target - this.omega) * Math.min(1, 2.2 * dt);
      else this.omega += (target - this.omega) * Math.min(1, this.drag * dt);
      if (this.omega < 0.05 && target < 0.05) this.omega = 0;
      this.angle = (this.angle + this.omega * dt) % G.TAU;
      // 弱い風ではカタカタ揺れるだけ
      const jig = G.sn(G.S.t * 1.7 + this.ph) * wind;
      this.rockV += (jig * 3 - this.rock * 18) * dt - this.rockV * 3 * dt;
      this.rock += this.rockV * dt;
      // 棒のしなり（ばね）
      const bt = push * 0.25 + G.sn(G.S.t * 0.8 + this.ph) * 0.01;
      this.bendV += ((bt - this.bend) * 40) * dt - this.bendV * 5 * dt;
      this.bend += this.bendV * dt;
    }

    drawStick(ctx, u) {
      const hx = this.hx, hy = this.hy;
      const cxp = this.x + this.bend * this.stick * 0.04, cyp = this.baseY - this.stick * 0.5;
      ctx.lineCap = 'round';
      ctx.strokeStyle = G.col(this.stickCol, 0.62);
      ctx.lineWidth = this.r * 0.075;
      ctx.beginPath(); ctx.moveTo(this.x, this.baseY); ctx.quadraticCurveTo(cxp, cyp, hx, hy); ctx.stroke();
      ctx.strokeStyle = G.col(this.stickCol, 1.1, 0.8);
      ctx.lineWidth = this.r * 0.025;
      ctx.beginPath(); ctx.moveTo(this.x - this.r * 0.015, this.baseY); ctx.quadraticCurveTo(cxp - this.r * 0.015, cyp, hx - this.r * 0.015, hy); ctx.stroke();
    }

    // 羽根4枚を1回描く
    drawBlades(ctx, ang, alpha) {
      const R = this.r;
      const Q = Math.PI / 2;
      for (let k = 0; k < 4; k++) {
        const a = ang + k * Q;
        const col = this.colors[k % this.colors.length];
        // 光の向きで明るさが変わる
        const lit = 0.86 + 0.18 * Math.cos(a + Q * 0.5 + 2.3);
        const c1x = Math.cos(a + Q) * R, c1y = Math.sin(a + Q) * R;        // 残る角
        const ex = Math.cos(a + Q * 0.5) * R * 0.707, ey = Math.sin(a + Q * 0.5) * R * 0.707; // 辺の中ほど
        const e2x = G.lerp(c1x, ex, 1.25), e2y = G.lerp(c1y, ey, 1.25);
        // 平らな部分
        const g = ctx.createLinearGradient(0, 0, c1x, c1y);
        g.addColorStop(0, G.col(col, 0.7 * lit, alpha));
        g.addColorStop(0.55, G.col(col, 1.0 * lit, alpha));
        g.addColorStop(1, G.col(col, 1.1 * lit, alpha));
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(c1x, c1y);
        ctx.lineTo(e2x, e2y);
        ctx.quadraticCurveTo(Math.cos(a + 0.15) * R * 0.55, Math.sin(a + 0.15) * R * 0.55, 0, 0);
        ctx.fill();
        // 折り返し（裏の色が見えるふくらみ）
        const tipx = Math.cos(a + 0.12) * R * 0.86, tipy = Math.sin(a + 0.12) * R * 0.86;
        const g2 = ctx.createLinearGradient(0, 0, tipx, tipy);
        g2.addColorStop(0, G.col(this.back, 0.62, alpha));
        g2.addColorStop(0.45, G.col(this.back, 0.95 * lit, alpha));
        g2.addColorStop(1, G.col(this.back, 1.1 * lit, alpha));
        ctx.fillStyle = g2;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(Math.cos(a - 0.25) * R * 0.75, Math.sin(a - 0.25) * R * 0.75, tipx, tipy);
        ctx.quadraticCurveTo(Math.cos(a + 0.5) * R * 0.75, Math.sin(a + 0.5) * R * 0.75, e2x, e2y);
        ctx.quadraticCurveTo(Math.cos(a + 0.15) * R * 0.55, Math.sin(a + 0.15) * R * 0.55, 0, 0);
        ctx.fill();
        // ふくらみのふち
        ctx.strokeStyle = G.col(this.back, 0.6, 0.35 * alpha);
        ctx.lineWidth = R * 0.012;
        ctx.beginPath();
        ctx.moveTo(tipx, tipy);
        ctx.quadraticCurveTo(Math.cos(a + 0.5) * R * 0.75, Math.sin(a + 0.5) * R * 0.75, e2x, e2y);
        ctx.stroke();
        // 折り目のかげ
        ctx.strokeStyle = G.col(col, 0.45, 0.35 * alpha);
        ctx.lineWidth = R * 0.018;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(Math.cos(a + 0.15) * R * 0.55, Math.sin(a + 0.15) * R * 0.55, e2x, e2y);
        ctx.stroke();
      }
    }

    sprite() {
      if (this._spr && this._sprR === this.r) return this._spr;
      const R = this.r, d = G.L.dpr, S2 = Math.ceil(R * 2.1 * d);
      const c = G.mkCanvas(S2, S2), x = c.getContext('2d');
      x.translate(S2 / 2, S2 / 2); x.scale(d, d);
      this.drawBlades(x, 0, 1);
      this._spr = c; this._sprR = R; c.half = S2 / 2 / d;
      return c;
    }

    draw(ctx, u, dt) {
      const hx = this.hx, hy = this.hy, R = this.r;
      this.drawStick(ctx, u);
      ctx.save();
      ctx.translate(hx, hy);
      // 回転面が少しだけ斜めを向いている
      ctx.scale(0.94, 1);
      const w = Math.abs(this.omega);
      const ang = this.angle + this.rock;
      // 速く回ると色がまざった円盤に見える
      const disc = G.clamp((w - 9) / 24, 0, 0.8);
      if (disc > 0) {
        const avg = this.colors.reduce((s, c) => [s[0] + c[0], s[1] + c[1], s[2] + c[2]], [0, 0, 0]).map((v) => v / this.colors.length);
        const g = ctx.createRadialGradient(0, 0, R * 0.08, 0, 0, R * 0.97);
        g.addColorStop(0, G.col(this.back, 0.8, disc * 0.9));
        g.addColorStop(0.35, G.col(G.mix(avg, this.back, 0.35), 1, disc * 0.8));
        g.addColorStop(0.75, G.col(avg, 1.05, disc * 0.65));
        g.addColorStop(1, G.col(avg, 1, 0));
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(0, 0, R, 0, G.TAU); ctx.fill();
      }
      const span = Math.min(1.57, w * (1 / 60) * 1.8);
      if (span < 0.05) {
        this.drawBlades(ctx, ang, 1);
      } else {
        // 回転のぶれ：同じ絵を少しずつ回して薄く重ねる
        const spr = this.sprite(), hf = spr.half;
        const n = Math.min(14, 3 + Math.floor(span * 9));
        const a1 = G.clamp(2.0 / n, 0.1, 0.7) * (1 - disc * 0.45);
        for (let i = n - 1; i >= 0; i--) {
          ctx.save();
          ctx.rotate(ang - span * (i / (n - 1)));
          ctx.globalAlpha = i === 0 ? Math.min(1, a1 * 1.6) : a1;
          ctx.drawImage(spr, -hf, -hf, hf * 2, hf * 2);
          ctx.restore();
        }
        ctx.globalAlpha = 1;
      }
      // 中心の玉とピン
      const bg = ctx.createRadialGradient(-R * 0.03, -R * 0.03, 0, 0, 0, R * 0.09);
      bg.addColorStop(0, G.col(this.bead, 1.5)); bg.addColorStop(0.5, G.col(this.bead)); bg.addColorStop(1, G.col(this.bead, 0.55));
      ctx.fillStyle = bg;
      ctx.beginPath(); ctx.arc(0, 0, R * 0.085, 0, G.TAU); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.8)';
      ctx.beginPath(); ctx.arc(-R * 0.025, -R * 0.03, R * 0.022, 0, G.TAU); ctx.fill();
      ctx.restore();
    }
  }
  G.Pinwheel = Pinwheel;

  // ガラスびん（縁側の風車を立てる）
  G.drawBottle = function (ctx, x, y, s, t, light) {
    // x,y: 底の中心  s: 単位
    const w = 34 * s, h = 96 * s, neck = 12 * s;
    // 床の影と、光が集まった明るい点
    ctx.fillStyle = 'rgba(40,20,8,0.28)';
    ctx.beginPath(); ctx.ellipse(x + 26 * s, y + 4 * s, w * 1.5, 8 * s, 0, 0, G.TAU); ctx.fill();
    const cg = ctx.createRadialGradient(x + 30 * s, y + 4 * s, 0, x + 30 * s, y + 4 * s, 16 * s);
    cg.addColorStop(0, 'rgba(255,250,220,' + (0.25 + 0.35 * light) + ')'); cg.addColorStop(1, 'rgba(255,250,220,0)');
    ctx.fillStyle = cg;
    ctx.beginPath(); ctx.ellipse(x + 30 * s, y + 4 * s, 16 * s, 5 * s, 0, 0, G.TAU); ctx.fill();
    // びんの形
    const path = () => {
      ctx.beginPath();
      ctx.moveTo(x - w / 2, y - 6 * s);
      ctx.quadraticCurveTo(x - w / 2, y, x - w / 2 + 6 * s, y);
      ctx.lineTo(x + w / 2 - 6 * s, y);
      ctx.quadraticCurveTo(x + w / 2, y, x + w / 2, y - 6 * s);
      ctx.lineTo(x + w / 2, y - h * 0.62);
      ctx.bezierCurveTo(x + w / 2, y - h * 0.8, x + neck / 2, y - h * 0.82, x + neck / 2, y - h * 0.92);
      ctx.lineTo(x + neck / 2 + 2 * s, y - h);
      ctx.lineTo(x - neck / 2 - 2 * s, y - h);
      ctx.lineTo(x - neck / 2, y - h * 0.92);
      ctx.bezierCurveTo(x - neck / 2, y - h * 0.82, x - w / 2, y - h * 0.8, x - w / 2, y - h * 0.62);
      ctx.closePath();
    };
    path();
    const g = ctx.createLinearGradient(x - w / 2, 0, x + w / 2, 0);
    g.addColorStop(0, 'rgba(120,170,160,0.55)');
    g.addColorStop(0.2, 'rgba(200,235,225,0.18)');
    g.addColorStop(0.6, 'rgba(170,215,205,0.12)');
    g.addColorStop(1, 'rgba(90,140,130,0.55)');
    ctx.fillStyle = g; ctx.fill();
    // 水
    ctx.save();
    path(); ctx.clip();
    const wl = y - h * 0.38 + Math.sin(t * 1.3) * 0.6 * s;
    const wg = ctx.createLinearGradient(0, wl, 0, y);
    wg.addColorStop(0, 'rgba(170,220,230,0.35)'); wg.addColorStop(1, 'rgba(120,180,200,0.3)');
    ctx.fillStyle = wg; ctx.fillRect(x - w, wl, w * 2, y - wl);
    ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.fillRect(x - w, wl, w * 2, 1.4 * s);
    ctx.restore();
    // ふち・ハイライト
    path();
    ctx.strokeStyle = 'rgba(70,110,100,0.55)'; ctx.lineWidth = 1.4 * s; ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x - w * 0.36, y - h * 0.6, 4 * s, h * 0.5, 2 * s) : ctx.rect(x - w * 0.36, y - h * 0.6, 4 * s, h * 0.5); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.fillRect(x + w * 0.24, y - h * 0.55, 2 * s, h * 0.4);
  };
})();
