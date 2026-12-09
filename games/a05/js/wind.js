'use strict';
// 風：うちわから飛んでいく風のかたまり（目に見える筋と花びら）と、風の場
(function () {
  const G = window.G;
  const WD = (G.wind = { gusts: [], swirls: [] });
  const out = { vx: 0, vy: 0 };

  class Gust {
    constructor(o) {
      this.S = o.from; this.E = o.to;
      const mx = (this.S.x + this.E.x) / 2, my = (this.S.y + this.E.y) / 2;
      this.C = { x: mx, y: my - o.arc };
      this.dur = o.dur || 1.05;
      this.p = 0;               // 0→1 で到着、その後 1.4 まで余韻
      this.str = o.strength || 0.7;
      this.side = o.side;
      this.onArrive = o.onArrive;
      this.arrived = false;
      this.big = !!o.big;
      this.ph = Math.random() * 10;
      this.carry = [];
      const n = o.flakes || 0;
      for (let i = 0; i < n; i++) {
        G.props.spawnFlake(this.S.x, this.S.y, 0, 0);
        const f = G.props.flakes[G.props.flakes.length - 1];
        f.carried = 99;
        this.carry.push({ f, off: (Math.random() - 0.5) * 2, lag: Math.random() * 0.22 });
      }
    }
    pt(s) { return G.qb(this.S, this.C, this.E, G.clamp(s, 0, 1)); }
    tan(s) {
      const d = G.qbd(this.S, this.C, this.E, G.clamp(s, 0, 1));
      const l = Math.hypot(d.x, d.y) || 1;
      return { x: d.x / l, y: d.y / l };
    }
    update(dt) {
      this.p += dt / this.dur;
      const u = G.L.u;
      for (const c of this.carry) {
        const s = G.clamp(this.p - c.lag, 0, 1);
        const q = this.pt(s), tg = this.tan(s);
        const off = c.off * 34 * u + Math.sin(this.p * 9 + c.off * 5) * 8 * u;
        c.f.x = q.x - tg.y * off; c.f.y = q.y + tg.x * off;
        c.f.rot += dt * 6; c.f.flip += dt * 9;
        if (this.p - c.lag >= 1 && c.f.carried > 0) {
          c.f.carried = 0;
          c.f.vx = tg.x * 260 * u * (0.6 + Math.random() * 0.6);
          c.f.vy = tg.y * 200 * u - 40 * u * Math.random();
        }
      }
      if (!this.arrived && this.p >= 1) {
        this.arrived = true;
        if (this.onArrive) this.onArrive(this);
      }
      return this.p < 1.45;
    }
    fade() { return this.p < 1 ? G.smooth(this.p / 0.12) : Math.max(0, 1 - (this.p - 1) / 0.45); }
    head() { return this.pt(Math.min(this.p, 1)); }
    draw(ctx, t) {
      const u = G.L.u;
      const fd = this.fade();
      if (fd <= 0) return;
      const n = this.big ? 10 : 7;
      const tail = this.big ? 0.42 : 0.34;
      const hp = Math.min(this.p, 1.0);
      const spread = this.p > 1 ? 1 + (this.p - 1) * 2.2 : 1;
      ctx.lineCap = 'round';
      // 空気のかたまり（うっすら白い帯）
      {
        const s1 = hp, s0 = Math.max(0, hp - tail * 0.8);
        if (s1 > 0.02) {
          ctx.beginPath();
          for (let i = 0; i <= 10; i++) {
            const q = this.pt(G.lerp(s0, s1, i / 10));
            i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y);
          }
          const q0 = this.pt(s0), q1 = this.pt(s1);
          const g = ctx.createLinearGradient(q0.x, q0.y, q1.x, q1.y);
          g.addColorStop(0, 'rgba(255,255,255,0)');
          g.addColorStop(1, 'rgba(255,255,255,' + 0.16 * fd + ')');
          ctx.strokeStyle = g;
          ctx.lineWidth = (this.big ? 120 : 70) * u * spread;
          ctx.stroke();
        }
      }
      for (let k = 0; k < n; k++) {
        const kk = k / (n - 1) - 0.5;
        const lag = Math.abs(kk) * 0.08 + (G.hash2(k, 3) * 0.06);
        const s1 = hp - lag, s0 = Math.max(0, s1 - tail * (0.7 + G.hash2(k, 5) * 0.5));
        if (s1 <= 0.01) continue;
        const base = kk * (this.big ? 90 : 56) * u * spread;
        ctx.beginPath();
        let x0 = 0, y0 = 0, x1 = 0, y1 = 0;
        const N = 14;
        for (let i = 0; i <= N; i++) {
          const s = G.lerp(s0, s1, i / N);
          const q = this.pt(s), tg = this.tan(s);
          const off = base + Math.sin(s * 14 + t * 7 + k * 1.7 + this.ph) * 7 * u;
          const px = q.x - tg.y * off, py = q.y + tg.x * off;
          if (i === 0) { ctx.moveTo(px, py); x0 = px; y0 = py; } else ctx.lineTo(px, py);
          x1 = px; y1 = py;
        }
        const a = (0.55 + this.str * 0.35) * fd * (1 - Math.abs(kk) * 0.7);
        const g = ctx.createLinearGradient(x0, y0, x1, y1);
        g.addColorStop(0, 'rgba(255,255,255,0)');
        g.addColorStop(0.6, 'rgba(250,253,255,' + a * 0.6 + ')');
        g.addColorStop(1, 'rgba(255,255,255,' + a + ')');
        ctx.strokeStyle = g;
        ctx.lineWidth = (2.6 + this.str * 3 - Math.abs(kk) * 2) * u * (this.big ? 1.4 : 1);
        ctx.stroke();
      }
      // 先頭の小さな渦
      if (this.p < 1.1) {
        const h = this.head();
        const rr = (14 + this.str * 10) * u * (this.big ? 1.6 : 1);
        ctx.strokeStyle = 'rgba(255,255,255,' + 0.6 * fd + ')';
        ctx.lineWidth = 2.4 * u;
        for (let k = 0; k < 2; k++) {
          const a0 = t * 9 + k * Math.PI + this.ph;
          ctx.beginPath(); ctx.arc(h.x, h.y, rr * (0.6 + k * 0.4), a0, a0 + 2.0); ctx.stroke();
        }
      }
    }
  }
  G.Gust = Gust;

  WD.send = function (o) { const g = new Gust(o); WD.gusts.push(g); return g; };

  // 最後の大きなつむじ風（中心から庭いっぱいに広がる）
  WD.swirl = function (x, y) {
    WD.swirls.push({ x, y, t: 0, dur: 3.2, ph: Math.random() * 10 });
  };

  WD.update = function (dt) {
    WD.gusts = WD.gusts.filter((g) => g.update(dt));
    for (const s of WD.swirls) s.t += dt;
    WD.swirls = WD.swirls.filter((s) => s.t < s.dur);
  };

  WD.inFlight = function (side) {
    return WD.gusts.some((g) => !g.arrived && (!side || g.side === side));
  };

  // その場所の風（vx,vy はおおよそ 0〜1）
  WD.at = function (x, y) {
    const L = G.L, S = G.S, u = L.u;
    let vx = 0, vy = 0;
    const sig2 = 2 * (120 * u) * (120 * u);
    for (const g of WD.gusts) {
      const fd = g.fade();
      if (fd <= 0) continue;
      const s = Math.min(g.p, 1);
      const h = g.pt(s), tg = g.tan(s);
      const dx = x - h.x, dy = y - h.y;
      const w = g.str * fd * Math.exp(-(dx * dx + dy * dy) / sig2) * (g.big ? 1.6 : 1);
      vx += tg.x * w; vy += tg.y * w;
    }
    for (const s of WD.swirls) {
      const k = s.t / s.dur;
      const R = G.easeOut(k) * Math.max(L.W, L.H) * 1.1;
      const dx = x - s.x, dy = y - s.y, d = Math.hypot(dx, dy) || 1;
      const band = Math.exp(-Math.pow((d - R) / (220 * u), 2)) * (1 - k);
      vx += (dx / d * 0.9 - dy / d * 0.6) * band * 1.4;
      vy += (dy / d * 0.9 + dx / d * 0.6) * band * 1.4;
    }
    // そよ風
    const amb = S.breeze * (0.55 + 0.45 * G.sn(S.t * 0.35 + x / (500 * u)));
    vx += amb;
    vy += amb * 0.15 * G.sn(S.t * 0.6 + y / (300 * u));
    out.vx = vx; out.vy = vy;
    return out;
  };

  WD.draw = function (ctx, t) {
    for (const g of WD.gusts) g.draw(ctx, t);
    const L = G.L, u = L.u;
    for (const s of WD.swirls) {
      const k = s.t / s.dur;
      const R = G.easeOut(k) * Math.max(L.W, L.H) * 1.1;
      const fade = Math.sin(Math.PI * Math.min(1, k * 1.15));
      ctx.lineCap = 'round';
      for (let i = 0; i < 26; i++) {
        const a0 = (i / 26) * G.TAU + s.ph + k * 2.4 + G.hash2(i, 1) * 0.3;
        const rr = R * (0.55 + 0.5 * G.hash2(i, 2));
        const len = 0.35 + 0.3 * G.hash2(i, 4);
        const a = (0.22 + 0.2 * G.hash2(i, 6)) * fade;
        ctx.strokeStyle = 'rgba(255,255,255,' + a + ')';
        ctx.lineWidth = (2 + 3 * G.hash2(i, 8)) * u;
        ctx.beginPath();
        ctx.ellipse(s.x, s.y, rr, rr * 0.55, 0, a0, a0 + len);
        ctx.stroke();
      }
    }
  };
})();
