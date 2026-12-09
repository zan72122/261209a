'use strict';
// ---- 文字を使わないヒント：光る輪・指・板の影絵 ----
const Hints = {
  lastInput: 0, ballTapped: false, mode: null, target: null, alpha: 0, t0: 0,
  update(dt) {
    const t = World.t, idle = t - this.lastInput;
    const moving = World.balls.some(b => b.speed() > 40 && !b.held) || Plank.state !== 'placed';
    let mode = null, target = null;
    if (!moving) {
      const deck = World.balls.filter(b => b.where === 'deck' && !b.held).sort((a, b) => b.x - a.x);
      if (Leaves.pileIntact) {
        if (deck.length && idle > 3.5) { mode = 'ball'; target = deck[0]; }
      } else if (idle > 6 && Main.plankMoves < 2 && Main.outcomes > 0 && (Main.outcomes > Main.plankMoves * 2 || idle > 11)) {
        mode = 'plank';
      } else if (deck.length && idle > 7) { mode = 'ball'; target = deck[0]; }
      else if (!deck.length && idle > 6) {
        const rest = World.balls.filter(b => b.rest > 1).sort((a, b) => a.whereT - b.whereT);
        if (rest.length) { mode = 'ball'; target = rest[rest.length - 1]; }
      }
    }
    if (mode) {
      if (mode !== this.mode || target !== this.target) this.t0 = t;
      this.mode = mode; this.target = target; this.fadeOut = false;
    } else this.fadeOut = true;
    this.alpha = U.clamp(this.alpha + (this.fadeOut ? -dt * 3 : dt * 1.5), 0, 1);
    if (this.alpha === 0 && this.fadeOut) { this.mode = null; this.target = null; }
  },
  touch() { this.lastInput = World.t; this.fadeOut = true; },
  draw(ctx) {
    if (!this.mode || this.alpha <= 0) return;
    const t = World.t - this.t0, a = this.alpha;
    ctx.save();
    if (this.mode === 'ball' && this.target) {
      const b = this.target, x = b.x + BOX, y = b.y + BOY;
      const ph = (t % 1.4) / 1.4;
      for (let k = 0; k < 2; k++) {
        const p = (ph + k * 0.5) % 1;
        ctx.strokeStyle = `rgba(255,255,240,${a * 0.7 * (1 - p)})`; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(x, y, R * (1.1 + p * 1.1), 0, 7); ctx.stroke();
      }
      const press = Math.max(0, Math.sin(ph * Math.PI * 2));
      this.hand(ctx, x + 6, y + 10 + press * 6, a, 1 - press * 0.06);
    } else if (this.mode === 'plank') {
      const cur = Plank.home, other = cur === 'bridge' ? 'slope' : 'bridge';
      const A = HOMES[cur], B = HOMES[other];
      const cyc = (t % 3.2) / 3.2;
      const u = U.easeInOut(U.clamp((cyc - 0.15) / 0.6, 0, 1));
      const cx = U.lerp(A.cx, B.cx, u), cy = U.lerp(A.cy, B.cy, u) - Math.sin(u * Math.PI) * 120, ang = U.lerp(A.ang, B.ang, u);
      const fa = a * (cyc < 0.85 ? 1 : (1 - cyc) / 0.15);
      const c = Math.cos(ang), s = Math.sin(ang), h = PLANK_LEN / 2;
      const p = (k, d) => [cx + c * h * k + DX * d, cy + s * h * k + DY * d];
      ctx.fillStyle = `rgba(255,255,240,${0.22 * fa})`; ctx.strokeStyle = `rgba(255,255,240,${0.8 * fa})`; ctx.lineWidth = 3;
      ctx.setLineDash([10, 8]);
      ctx.beginPath(); [p(-1, 0.2), p(1, 0.2), p(1, 0.8), p(-1, 0.8)].forEach((q, i) => i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])); ctx.closePath();
      ctx.fill(); ctx.stroke(); ctx.setLineDash([]);
      // 実物の板の上で光る輪
      const ph = (t % 1.4) / 1.4;
      ctx.strokeStyle = `rgba(255,255,240,${a * 0.6 * (1 - ph)})`; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.ellipse(A.cx + BOX, A.cy + BOY, 160 + ph * 30, 40 + ph * 20, A.ang, 0, 7); ctx.stroke();
      this.hand(ctx, cx + BOX, cy + BOY + 4, fa, 1);
    }
    ctx.restore();
  },
  hand(ctx, x, y, a, sc) {
    ctx.save();
    ctx.translate(x, y); ctx.scale(sc, sc); ctx.rotate(-0.35);
    ctx.globalAlpha = a * 0.9;
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.beginPath(); ctx.ellipse(10, 70, 30, 34, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#fff5ec'; ctx.strokeStyle = '#b89a86'; ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-7, 4); ctx.quadraticCurveTo(0, -6, 7, 4);
    ctx.lineTo(8, 34);
    ctx.quadraticCurveTo(14, 26, 22, 32); ctx.quadraticCurveTo(28, 28, 34, 36); ctx.quadraticCurveTo(42, 34, 44, 44);
    ctx.lineTo(42, 70); ctx.quadraticCurveTo(36, 92, 12, 94); ctx.quadraticCurveTo(-14, 92, -20, 72);
    ctx.lineTo(-26, 50); ctx.quadraticCurveTo(-28, 40, -18, 42); ctx.lineTo(-8, 54);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = 'rgba(184,154,134,0.6)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(22, 33); ctx.lineTo(22, 46); ctx.moveTo(34, 37); ctx.lineTo(34, 48); ctx.stroke();
    ctx.restore();
  },
};
