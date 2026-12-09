'use strict';
// うちわを持つ手（左：自分、右：相手）
(function () {
  const G = window.G;

  function fanPath(ctx, R) {
    ctx.beginPath();
    const a0 = Math.PI / 2 + 0.42, a1 = Math.PI / 2 - 0.42 + G.TAU;
    ctx.arc(0, 0, R, a0, a1);
    ctx.quadraticCurveTo(R * 0.22, R * 0.98, R * 0.06, R * 1.08);
    ctx.lineTo(-R * 0.06, R * 1.08);
    ctx.quadraticCurveTo(-R * 0.22, R * 0.98, Math.cos(a0) * R, Math.sin(a0) * R);
    ctx.closePath();
  }

  // うちわの面（模様）を作る
  function makeFace(kind, R) {
    const D = R * 2.4;
    const o = G.scene.off(D, D), x = o.x;
    x.translate(D / 2, D / 2 - R * 0.1);
    fanPath(x, R);
    x.save(); x.clip();
    if (kind === 'P') {
      // 水色の地に金魚
      const g = x.createLinearGradient(0, -R, 0, R);
      g.addColorStop(0, '#e9f6fb'); g.addColorStop(1, '#a8d6ea');
      x.fillStyle = g; x.fillRect(-R * 1.2, -R * 1.2, R * 2.4, R * 2.4);
      x.strokeStyle = 'rgba(255,255,255,0.85)'; x.lineWidth = R * 0.025; x.lineCap = 'round';
      for (let k = 0; k < 5; k++) {
        const yy = -R * 0.6 + k * R * 0.36;
        x.beginPath();
        x.moveTo(-R * (0.9 - k * 0.05), yy);
        x.quadraticCurveTo(-R * 0.4, yy - R * 0.08, 0, yy);
        x.quadraticCurveTo(R * 0.4, yy + R * 0.08, R * 0.9, yy);
        x.stroke();
      }
      const fish = (fx, fy, s, ang) => {
        x.save(); x.translate(fx, fy); x.rotate(ang); x.scale(s, s);
        const bg = x.createRadialGradient(-6, -4, 2, 0, 0, 30);
        bg.addColorStop(0, '#ff8a6a'); bg.addColorStop(1, '#d4241c');
        x.fillStyle = bg;
        x.beginPath(); x.ellipse(0, 0, 26, 15, 0, 0, G.TAU); x.fill();
        x.fillStyle = 'rgba(230,50,40,0.75)';
        x.beginPath(); x.moveTo(20, 0);
        x.bezierCurveTo(44, -26, 62, -18, 56, 0); x.bezierCurveTo(62, 18, 44, 26, 20, 0); x.fill();
        x.beginPath(); x.moveTo(-2, 10); x.quadraticCurveTo(6, 28, 14, 12); x.fill();
        x.fillStyle = '#fff'; x.beginPath(); x.arc(-16, -4, 4, 0, G.TAU); x.fill();
        x.fillStyle = '#1a1a1a'; x.beginPath(); x.arc(-17, -4, 2.2, 0, G.TAU); x.fill();
        x.restore();
      };
      fish(-R * 0.18, -R * 0.15, R / 70, -0.25);
      fish(R * 0.35, R * 0.4, R / 110, 0.35);
      x.fillStyle = 'rgba(60,140,80,0.8)';
      for (let k = 0; k < 3; k++) {
        x.beginPath(); x.ellipse(-R * 0.62 + k * R * 0.08, R * 0.55 - k * R * 0.2, R * 0.05, R * 0.14, 0.3, 0, G.TAU); x.fill();
      }
    } else {
      // 紺の地に花火
      const g = x.createRadialGradient(0, -R * 0.2, R * 0.1, 0, 0, R * 1.1);
      g.addColorStop(0, '#2c3f78'); g.addColorStop(1, '#141d40');
      x.fillStyle = g; x.fillRect(-R * 1.2, -R * 1.2, R * 2.4, R * 2.4);
      const burst = (bx, by, br, col) => {
        x.strokeStyle = col; x.fillStyle = col; x.lineCap = 'round';
        for (let k = 0; k < 18; k++) {
          const a = (k / 18) * G.TAU;
          x.lineWidth = br * 0.04;
          x.beginPath();
          x.moveTo(bx + Math.cos(a) * br * 0.25, by + Math.sin(a) * br * 0.25);
          x.lineTo(bx + Math.cos(a) * br * 0.85, by + Math.sin(a) * br * 0.85);
          x.stroke();
          x.beginPath(); x.arc(bx + Math.cos(a) * br, by + Math.sin(a) * br, br * 0.05, 0, G.TAU); x.fill();
        }
      };
      burst(-R * 0.25, -R * 0.25, R * 0.42, '#fff3c4');
      burst(R * 0.42, R * 0.15, R * 0.3, '#f4a6b8');
      burst(-R * 0.35, R * 0.5, R * 0.2, '#bfe3ff');
    }
    // 骨（竹ひごが透けて見える）
    x.strokeStyle = 'rgba(90,70,40,0.16)'; x.lineWidth = R * 0.012;
    for (let k = 0; k <= 34; k++) {
      const a = Math.PI + (k / 34) * Math.PI * 1.0 - 0.0;
      const aa = -Math.PI * 0.95 + (k / 34) * Math.PI * 0.9;
      x.beginPath(); x.moveTo(0, R * 1.05);
      x.lineTo(Math.cos(aa) * R * 1.1, R * 0.2 + Math.sin(aa) * R * 1.3);
      x.stroke();
    }
    // 紙の質感
    const r = G.rng(kind === 'P' ? 5 : 9);
    for (let k = 0; k < 500; k++) {
      x.fillStyle = r() < 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.05)';
      x.fillRect((r() - 0.5) * 2 * R, (r() - 0.5) * 2 * R, R * 0.02, R * 0.006);
    }
    x.restore();
    // ふち
    fanPath(x, R);
    x.strokeStyle = kind === 'P' ? '#cf3a35' : '#0d1330'; x.lineWidth = R * 0.05; x.stroke();
    return { c: o.c, D, off: R * 0.1 };
  }

  function makeTile(base, dot, kind, u) {
    const s = Math.max(8, Math.round(46 * u * G.L.dpr)) / G.L.dpr;
    const o = G.scene.off(s, s), x = o.x;
    x.fillStyle = G.col(base); x.fillRect(0, 0, s, s);
    if (kind === 'P') {
      // なでしこのような小花
      const flower = (fx, fy, fr) => {
        x.fillStyle = G.col(dot, 1, 0.95);
        for (let k = 0; k < 5; k++) {
          const a = (k / 5) * G.TAU;
          x.beginPath(); x.arc(fx + Math.cos(a) * fr, fy + Math.sin(a) * fr, fr * 0.7, 0, G.TAU); x.fill();
        }
        x.fillStyle = '#f6d36b'; x.beginPath(); x.arc(fx, fy, fr * 0.5, 0, G.TAU); x.fill();
      };
      flower(s * 0.25, s * 0.25, s * 0.07); flower(s * 0.75, s * 0.72, s * 0.06);
    } else {
      // 水玉もよう（大小のまるい点）
      const dotc = (cx, cy, r, a) => { x.fillStyle = G.col(dot, 1, a); x.beginPath(); x.arc(cx, cy, r, 0, G.TAU); x.fill(); };
      dotc(s * 0.25, s * 0.3, s * 0.085, 0.9); dotc(s * 0.75, s * 0.78, s * 0.07, 0.9);
      dotc(s * 0.72, s * 0.22, s * 0.035, 0.7); dotc(s * 0.2, s * 0.8, s * 0.03, 0.7);
    }
    return o.c;
  }

  class Fanner {
    constructor(side) {
      this.side = side;
      this.stroke = -1; this.dur = 0.44; this.big = false; this.emitted = false; this.queue = 0;
      this.onApex = null;
      this.hint = 0;
      this.ph = side === 'P' ? 0 : 2;
    }
    build() {
      const u = G.L.u;
      this.R = 100 * u * (this.side === 'P' ? 0.95 : 1.05);
      this.face = makeFace(this.side, this.R);
      if (this.side === 'P') {
        this.skin = [252, 208, 178];
        this.sleeve = [232, 112, 134];
        this.tile = makeTile(this.sleeve, [255, 245, 240], 'P', u);
      } else {
        this.skin = [240, 196, 160];
        this.sleeve = [36, 50, 92];
        this.tile = makeTile(this.sleeve, [236, 236, 240], 'Q', u);
      }
      this.pattern = null;
    }
    start(big) {
      if (this.stroke >= 0 && this.stroke < 0.6) { this.queue = Math.min(1, this.queue + 1); return; }
      this.stroke = 0; this.emitted = false; this.big = !!big;
      this.dur = big ? 0.62 : 0.44;
      G.audio.flap(this.side === 'P' ? -0.6 : 0.6);
    }
    get busy() { return this.stroke >= 0; }
    update(dt) {
      if (this.stroke >= 0) {
        this.stroke += dt / this.dur;
        if (!this.emitted && this.stroke >= 0.5) { this.emitted = true; if (this.onApex) this.onApex(this.big); }
        if (this.stroke >= 1) {
          this.stroke = -1;
          if (this.queue > 0) { this.queue--; this.start(false); }
        }
      }
    }
    // うちわの角度と、面の見え方（回すと細く見える）
    pose(t) {
      const rest = -0.1 + Math.sin(t * 1.2 + this.ph) * 0.035 + Math.sin(t * 0.37 + this.ph) * 0.02;
      let th = rest, sx = 1, push = 0;
      // 自分の番：うちわが「あおいでみて」と小さくゆれる
      if (this.hint > 0.3 && this.stroke < 0) {
        const env = Math.pow(Math.max(0, Math.sin(t * 2.1)), 6);
        th += Math.sin(t * 13) * 0.07 * env * this.hint;
      }
      if (this.stroke >= 0) {
        const s = this.stroke;
        const back = this.big ? -0.62 : -0.45, fwd = this.big ? 1.0 : 0.72;
        if (s < 0.3) th = G.lerp(rest, back, G.easeInOut(s / 0.3));
        else if (s < 0.55) th = G.lerp(back, fwd, G.easeInOut((s - 0.3) / 0.25));
        else th = G.lerp(fwd, rest, G.easeOut((s - 0.55) / 0.45));
        sx = 1 - 0.5 * Math.sin(Math.PI * G.clamp((s - 0.22) / 0.45, 0, 1));
        push = Math.sin(Math.PI * G.clamp((s - 0.25) / 0.5, 0, 1));
      }
      return { th, sx, push };
    }
    // 風の出る位置（世界座標）
    mouth(t) {
      const L = G.L, R = this.R, th = 0.72;
      const dir = this.side === 'P' ? 1 : -1;
      const gx = this.side === 'P' ? L.gripPX : L.gripQX;
      return { x: gx + dir * (Math.sin(th) * R * 1.62 + R * 0.55), y: L.gripY - Math.cos(th) * R * 1.62 };
    }
    draw(ctx, t) {
      const L = G.L, u = L.u, R = this.R;
      const p = this.pose(t);
      ctx.save();
      if (this.side === 'Q') { ctx.translate(L.W, 0); ctx.scale(-1, 1); }
      const gxw = this.side === 'P' ? L.gripPX : L.W - L.gripQX;
      const gx = gxw + p.push * 18 * u, gy = L.gripY - p.push * 6 * u + Math.sin(t * 1.2 + this.ph) * 2 * u;
      // 手首（握りこぶしの後ろ）
      const wr = { x: gx - Math.cos(p.th) * R * 0.1 - Math.sin(p.th) * R * 0.2, y: gy + Math.cos(p.th) * R * 0.28 - Math.sin(p.th) * R * 0.1 };
      const fl = R * (this.side === 'P' ? 1.75 : 1.9);
      const ex = wr.x - 0.5 * fl, ey = wr.y + 0.87 * fl;
      let dx = wr.x - ex, dy = wr.y - ey; const dl = Math.hypot(dx, dy); dx /= dl; dy /= dl;
      const nx = dy, ny = -dx; // 上側
      // 腕
      const aw = R * 0.36;
      const ag = ctx.createLinearGradient(wr.x + nx * aw, wr.y + ny * aw, wr.x - nx * aw, wr.y - ny * aw);
      ag.addColorStop(0, G.col(this.skin, 1.05)); ag.addColorStop(0.6, G.col(this.skin, 0.95)); ag.addColorStop(1, G.col(this.skin, 0.72));
      ctx.fillStyle = ag;
      ctx.beginPath();
      ctx.moveTo(ex + nx * aw * 1.2, ey + ny * aw * 1.2);
      ctx.lineTo(wr.x + nx * aw * 0.55, wr.y + ny * aw * 0.55);
      ctx.quadraticCurveTo(wr.x + dx * aw * 0.4, wr.y + dy * aw * 0.4, wr.x - nx * aw * 0.6, wr.y - ny * aw * 0.6);
      ctx.lineTo(ex - nx * aw * 1.2, ey - ny * aw * 1.2);
      ctx.closePath(); ctx.fill();
      // うちわ（柄と面）
      ctx.save();
      ctx.translate(gx, gy); ctx.rotate(p.th);
      // 柄
      const hg = ctx.createLinearGradient(-R * 0.05, 0, R * 0.05, 0);
      hg.addColorStop(0, '#8a6a3a'); hg.addColorStop(0.5, '#d9bd82'); hg.addColorStop(1, '#8a6a3a');
      ctx.fillStyle = hg;
      ctx.fillRect(-R * 0.045, -R * 0.62, R * 0.09, R * 1.05);
      // 面
      if (this.side === 'P' && this.hint > 0.01) {
        const a = this.hint * (0.35 + 0.25 * Math.sin(t * 4));
        const hgl = ctx.createRadialGradient(0, -R * 1.62, R * 0.7, 0, -R * 1.62, R * 1.45);
        hgl.addColorStop(0, 'rgba(255,255,240,' + a + ')'); hgl.addColorStop(1, 'rgba(255,255,240,0)');
        ctx.fillStyle = hgl;
        ctx.beginPath(); ctx.arc(0, -R * 1.62, R * 1.45, 0, G.TAU); ctx.fill();
      }
      ctx.save();
      ctx.translate(0, -R * 1.62);
      ctx.scale(p.sx, 1);
      // 面の裏側が見えると少し暗い
      ctx.drawImage(this.face.c, -this.face.D / 2, -this.face.D / 2 + this.face.off, this.face.D, this.face.D);
      if (p.sx < 0.98) {
        fanPath(ctx, R);
        ctx.fillStyle = 'rgba(30,20,10,' + (1 - p.sx) * 0.4 + ')';
        ctx.fill();
      }
      ctx.restore();
      // 握りこぶし
      const sk = this.skin;
      const fg = ctx.createRadialGradient(-R * 0.06, -R * 0.06, R * 0.02, 0, R * 0.06, R * 0.32);
      fg.addColorStop(0, G.col(sk, 1.08)); fg.addColorStop(0.65, G.col(sk, 0.98)); fg.addColorStop(1, G.col(sk, 0.8));
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.moveTo(-R * 0.2, R * 0.3);
      ctx.bezierCurveTo(-R * 0.3, R * 0.05, -R * 0.2, -R * 0.2, R * 0.02, -R * 0.2);
      ctx.bezierCurveTo(R * 0.26, -R * 0.2, R * 0.27, -R * 0.08, R * 0.24, R * 0.06);
      ctx.bezierCurveTo(R * 0.22, R * 0.22, R * 0.14, R * 0.32, -R * 0.2, R * 0.3);
      ctx.fill();
      // 指の重なり（やわらかい線）
      ctx.strokeStyle = G.col(sk, 0.72, 0.55); ctx.lineWidth = R * 0.014; ctx.lineCap = 'round';
      for (let k = 0; k < 3; k++) {
        const fy = -R * 0.04 + k * R * 0.09;
        ctx.beginPath(); ctx.moveTo(R * 0.08, fy); ctx.quadraticCurveTo(R * 0.2, fy + R * 0.01, R * 0.245, fy + R * 0.03); ctx.stroke();
      }
      // 指の関節のつや
      ctx.fillStyle = G.col(sk, 1.15, 0.5);
      for (let k = 0; k < 4; k++) { ctx.beginPath(); ctx.ellipse(R * 0.2, -R * 0.08 + k * R * 0.09, R * 0.03, R * 0.018, 0.2, 0, G.TAU); ctx.fill(); }
      // 親指
      const tg = ctx.createLinearGradient(-R * 0.1, -R * 0.2, R * 0.15, -R * 0.08);
      tg.addColorStop(0, G.col(sk, 0.95)); tg.addColorStop(1, G.col(sk, 1.08));
      ctx.fillStyle = tg;
      ctx.beginPath(); ctx.ellipse(R * 0.04, -R * 0.13, R * 0.15, R * 0.06, -0.35, 0, G.TAU); ctx.fill();
      ctx.fillStyle = G.col(sk, 1.25, 0.7);
      ctx.beginPath(); ctx.ellipse(R * 0.14, -R * 0.17, R * 0.04, R * 0.025, -0.35, 0, G.TAU); ctx.fill();
      ctx.restore();
      // 袖（浴衣のたもと）
      const op = { x: G.lerp(ex, wr.x, 0.3), y: G.lerp(ey, wr.y, 0.3) };
      const sw = aw * 1.9;
      const far = 900 * u;
      const A = { x: op.x + nx * sw, y: op.y + ny * sw };
      const B = { x: op.x - nx * sw, y: op.y - ny * sw };
      const hang = R * 1.15;
      const C = { x: B.x - dx * R * 0.25, y: B.y + hang };
      if (!this.pattern) this.pattern = ctx.createPattern(this.tile, 'repeat');
      ctx.beginPath();
      ctx.moveTo(A.x, A.y);
      ctx.lineTo(A.x - dx * far, A.y - dy * far);
      ctx.lineTo(C.x - dx * far, C.y - dy * far + hang);
      ctx.lineTo(C.x - dx * R * 0.4, C.y + R * 0.1);
      ctx.quadraticCurveTo(C.x + dx * R * 0.25, C.y + dy * R * 0.25, B.x, B.y);
      ctx.quadraticCurveTo(op.x + dx * R * 0.12, op.y + dy * R * 0.12, A.x, A.y);
      ctx.closePath();
      ctx.save();
      ctx.fillStyle = this.pattern;
      if (this.pattern.setTransform && window.DOMMatrix) this.pattern.setTransform(new DOMMatrix().scale(1 / L.dpr));
      ctx.fill();
      ctx.clip();
      // ひだの陰影
      const sg = ctx.createLinearGradient(A.x, A.y, C.x, C.y);
      sg.addColorStop(0, 'rgba(255,255,255,0.18)'); sg.addColorStop(0.4, 'rgba(0,0,0,0)'); sg.addColorStop(1, 'rgba(0,0,0,0.35)');
      ctx.fillStyle = sg; ctx.fillRect(-L.W, -L.H, L.W * 3, L.H * 3);
      ctx.strokeStyle = 'rgba(0,0,0,0.18)'; ctx.lineWidth = 5 * u;
      for (let k = 1; k <= 2; k++) {
        const fx = G.lerp(A.x, B.x, k / 3), fy = G.lerp(A.y, B.y, k / 3);
        ctx.beginPath(); ctx.moveTo(fx, fy); ctx.quadraticCurveTo(fx - dx * 80 * u, fy + 50 * u, fx - dx * 200 * u, fy + 120 * u); ctx.stroke();
      }
      // 袖口の内側の影
      ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.lineWidth = 6 * u;
      ctx.beginPath(); ctx.moveTo(B.x, B.y); ctx.quadraticCurveTo(op.x + dx * R * 0.12, op.y + dy * R * 0.12, A.x, A.y); ctx.stroke();
      ctx.restore();
      ctx.restore();
    }
  }
  G.Fanner = Fanner;
})();
