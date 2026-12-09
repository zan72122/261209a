'use strict';
// ---- 毎フレームの描画 ----
Object.assign(Scene, {
  buildCanopy() {
    const s = this.s * this.dpr, x0 = 1060, y0 = 20, w = 640, h = 470;
    const c = U.makeCanvas(w * s, h * s), g = c.getContext('2d');
    g.setTransform(s, 0, 0, s, -x0 * s, -y0 * s);
    const rnd = U.rng(42);
    const blobs = [[1430, 250, 230, 150], [1300, 290, 120, 90], [1560, 280, 130, 110], [1440, 150, 150, 100], [1250, 230, 80, 60], [1600, 380, 90, 70]];
    const cols = ['#b8321c', '#cf4a1f', '#e0702a', '#c43c22', '#e89a36', '#9e2e1a', '#d65f25', '#a8762e'];
    for (let pass = 0; pass < 3; pass++) {
      for (const [bx, by, rx, ry] of blobs) {
        const n = (rx * ry) / 18;
        for (let i = 0; i < n; i++) {
          const a = rnd() * 6.283, r = Math.sqrt(rnd());
          const x = bx + Math.cos(a) * rx * r, y = by + Math.sin(a) * ry * r;
          const light = U.clamp(0.55 + ((bx - x) / rx + (by - y) / ry) * 0.25 + pass * 0.12, 0.35, 1.25);
          g.fillStyle = U.shade(cols[(rnd() * cols.length) | 0], light);
          g.globalAlpha = 0.9;
          g.beginPath(); g.ellipse(x, y, 6 + rnd() * 6, 4 + rnd() * 3, rnd() * 3, 0, 7); g.fill();
        }
      }
    }
    g.globalAlpha = 1;
    // 枝のすきま
    g.strokeStyle = 'rgba(60,40,30,0.7)'; g.lineWidth = 3;
    for (let i = 0; i < 10; i++) { const x = 1300 + rnd() * 300, y = 200 + rnd() * 180; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rnd() - 0.5) * 60, y - 30 - rnd() * 30); g.stroke(); }
    this.canopy = { c, x0, y0, w, h };
  },
  buildClouds() {
    const s = this.s * this.dpr;
    this.clouds = [];
    const rnd = U.rng(99);
    for (let k = 0; k < 4; k++) {
      const w = 320 + rnd() * 180, h = 120;
      const c = U.makeCanvas(w * s, h * s), g = c.getContext('2d');
      g.setTransform(s, 0, 0, s, 0, 0);
      for (let i = 0; i < 22; i++) {
        const x = w * (0.15 + 0.7 * rnd()), y = h * (0.45 + 0.25 * rnd()), r = 22 + rnd() * 30;
        const gr = g.createRadialGradient(x - r * 0.3, y - r * 0.5, r * 0.1, x, y, r);
        gr.addColorStop(0, 'rgba(255,255,255,0.95)'); gr.addColorStop(0.7, 'rgba(240,244,250,0.75)'); gr.addColorStop(1, 'rgba(220,228,240,0)');
        g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
      }
      this.clouds.push({ c, w, h, x: -200 + k * 520 + rnd() * 100, y: 40 + rnd() * 160, sp: 6 + rnd() * 5 });
    }
  },
});

const Render = {
  blades: null, wood: null, sparrows: [],
  init() {
    // 手前の芝の葉
    this.blades = [];
    const rnd = U.rng(17);
    for (const [a, b] of [[DECK_X + 2, D_LIP_L], [D_LIP_R, BED_X]]) {
      for (let x = a; x < b; x += 3.2) this.blades.push({ x: x + rnd() * 2, h: 7 + rnd() * 10, k: 0.7 + rnd() * 0.5, p: rnd() * 6, lean: (rnd() - 0.5) * 3 });
    }
    // 板の木目テクスチャ
    const TW = 600, TH = 80, c = U.makeCanvas(TW, TH), g = c.getContext('2d');
    const gr = g.createLinearGradient(0, 0, 0, TH);
    gr.addColorStop(0, '#c99a62'); gr.addColorStop(0.5, '#d8ab72'); gr.addColorStop(1, '#bd8d57');
    g.fillStyle = gr; g.fillRect(0, 0, TW, TH);
    const r2 = U.rng(23);
    for (let i = 0; i < 70; i++) {
      const y = r2() * TH, amp = 1 + r2() * 3, f = 0.005 + r2() * 0.02;
      g.strokeStyle = `rgba(${120 + r2() * 30},${75 + r2() * 20},${40},${0.18 + r2() * 0.25})`;
      g.lineWidth = 0.6 + r2() * 1.6;
      g.beginPath();
      for (let x = 0; x <= TW; x += 10) { const yy = y + Math.sin(x * f + i) * amp; x ? g.lineTo(x, yy) : g.moveTo(x, yy); }
      g.stroke();
    }
    for (let i = 0; i < 3; i++) { // 節
      const x = 60 + r2() * 480, y = 15 + r2() * 50;
      g.fillStyle = 'rgba(110,65,30,0.55)'; g.beginPath(); g.ellipse(x, y, 9, 5, 0, 0, 7); g.fill();
      g.strokeStyle = 'rgba(110,65,30,0.35)'; g.beginPath(); g.ellipse(x, y, 16, 8, 0, 0, 7); g.stroke();
    }
    g.fillStyle = 'rgba(255,240,210,0.35)'; g.fillRect(0, 0, TW, 3);
    this.wood = c;
    this.sparrows = [
      { x: 610, y: 504, st: 'perch', t: 0, dir: 1, hop: 0, look: 0, next: 2 },
      { x: 668, y: 504, st: 'perch', t: 0, dir: -1, hop: 0, look: 0, next: 3.5 },
    ];
  },
  frame(ctx) {
    const S = Scene, t = World.t;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(S.sky, 0, 0);
    const wt = () => ctx.setTransform(S.s * S.dpr, 0, 0, S.s * S.dpr, S.ox * S.dpr, S.oy * S.dpr);
    wt();
    for (const cl of S.clouds) {
      const span = S.v.x1 - S.v.x0 + cl.w + 200;
      const x = S.v.x0 - cl.w + ((cl.x + t * cl.sp) % span + span) % span;
      ctx.drawImage(cl.c, x, cl.y, cl.w, cl.h);
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(S.back, 0, 0);
    wt();
    this.drawCanopy(ctx);
    this.drawWaterBack(ctx);
    this.drawShadows(ctx);
    this.drawPileBase(ctx);
    this.drawLeaves(ctx, L => L.st !== 1 && L.d > BD);
    const inDitch = b => b.x > D_LIP_L - 12 && b.x < D_LIP_R + 12 && b.y > GY - R + 6;
    for (const b of World.balls) if (inDitch(b) && !b.held) this.drawBall(ctx, b);
    this.drawWaterFront(ctx);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(S.front, 0, 0);
    wt();
    this.drawPlank(ctx);
    for (const b of World.balls) if (!inDitch(b) && !b.held) this.drawBall(ctx, b);
    this.drawLeaves(ctx, L => L.st !== 1 && L.d <= BD);
    this.drawLeaves(ctx, L => L.st === 1);
    this.drawParticles(ctx);
    this.drawGrass(ctx);
    this.drawSparrows(ctx);
    for (const b of World.balls) if (b.held) this.drawBall(ctx, b, true);
    if (Plank.state !== 'placed') this.drawPlank(ctx, true);
    Hints.draw(ctx);
    this.drawLight(ctx);
  },
  drawCanopy(ctx) {
    const C = Scene.canopy, t = World.t, w = World.windAt(1400);
    const a = Math.sin(t * 1.1) * 0.006 * (0.5 + w) + Math.sin(t * 2.7) * 0.003 * w;
    ctx.save();
    ctx.translate(1436, 430); ctx.rotate(a); ctx.translate(-1436, -430);
    ctx.drawImage(C.c, C.x0, C.y0, C.w, C.h);
    ctx.restore();
  },
  wavePts(d) {
    const pts = [], t = World.t;
    for (let x = D_IN_L; x <= D_IN_R; x += 8) pts.push([x + DX * d, waterY(x + d * 30, t + d * 0.7) + DY * d]);
    return pts;
  },
  drawWaterBack(ctx) {
    const t = World.t;
    ctx.save();
    ctx.beginPath(); ctx.rect(D_IN_L, 560, D_IN_R - D_IN_L, D_BOT - 560); ctx.clip();
    const f = this.wavePts(0), b = this.wavePts(1).reverse();
    ctx.beginPath(); [...f, ...b].forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.closePath();
    const gr = ctx.createLinearGradient(0, D_WATER + DY, 0, D_WATER);
    gr.addColorStop(0, 'rgba(150,195,210,0.95)'); gr.addColorStop(1, 'rgba(70,125,130,0.92)');
    ctx.fillStyle = gr; ctx.fill();
    // 水面のきらめき（奥へ流れる）
    ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 1.5;
    for (let i = 0; i < 12; i++) {
      const d = ((i * 0.083 + t * 0.12) % 1);
      const x = D_IN_L + 10 + ((i * 53) % 130) + DX * d, y = waterY(x, t) + DY * d;
      ctx.globalAlpha = 0.25 + 0.35 * Math.sin(d * Math.PI);
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 10 + (i % 3) * 6, y); ctx.stroke();
    }
    ctx.globalAlpha = 1;
    // 橋の影が水に落ちる
    if (Plank.state === 'placed' && Plank.home === 'bridge') {
      ctx.fillStyle = 'rgba(20,40,40,0.35)';
      ctx.beginPath();
      const s0 = 0.2, s1 = 0.8, off = 18;
      ctx.moveTo(D_IN_L + DX * s0 + off, D_WATER + DY * s0); ctx.lineTo(D_IN_R + DX * s0 + off, D_WATER + DY * s0);
      ctx.lineTo(D_IN_R + DX * s1 + off, D_WATER + DY * s1); ctx.lineTo(D_IN_L + DX * s1 + off, D_WATER + DY * s1); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  },
  drawWaterFront(ctx) {
    const t = World.t;
    ctx.save();
    ctx.beginPath(); ctx.rect(D_IN_L, 560, D_IN_R - D_IN_L, D_BOT - 560); ctx.clip();
    // 手前半分の水面（ボールの沈んだ部分を水の色に）
    const f = this.wavePts(0), m = this.wavePts(BD).reverse();
    ctx.beginPath(); [...f, ...m].forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.closePath();
    ctx.fillStyle = 'rgba(70,130,135,0.5)'; ctx.fill();
    // 浮かぶボールのまわりの波紋
    for (const b of World.balls) if (b.inWater) {
      const y = waterY(b.x, t) + BOY;
      ctx.strokeStyle = 'rgba(230,250,255,0.5)'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.ellipse(b.x + BOX, y, R * 1.05 + Math.sin(t * 3 + b.i) * 2, 5, 0, 0, 7); ctx.stroke();
    }
    // 切り口に見える水
    ctx.beginPath(); f.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]));
    ctx.lineTo(D_IN_R, D_BOT); ctx.lineTo(D_IN_L, D_BOT); ctx.closePath();
    const gr = ctx.createLinearGradient(0, D_WATER, 0, D_BOT);
    gr.addColorStop(0, 'rgba(70,135,140,0.6)'); gr.addColorStop(1, 'rgba(30,70,70,0.75)');
    ctx.fillStyle = gr; ctx.fill();
    ctx.strokeStyle = 'rgba(220,245,250,0.7)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); f.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.stroke();
    // 水中のゆらめく光
    ctx.globalAlpha = 0.18; ctx.fillStyle = '#e8ffff';
    for (let i = 0; i < 6; i++) {
      const x = D_IN_L + 15 + ((i * 29 + t * 18) % 130), y = D_WATER + 12 + (i * 7) % 30;
      ctx.beginPath(); ctx.ellipse(x, y, 10, 2, Math.sin(t + i) * 0.3, 0, 7); ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  },
  drawShadows(ctx) {
    for (const b of World.balls) {
      if (b.inWater) continue;
      const s = surfaceBelow(b.x, b.y + R - 4);
      if (s.y > 1e8) continue;
      const h = s.y - (b.y + R);
      if (h > 500) continue;
      const k = 1 - Math.min(1, h / 420);
      ctx.fillStyle = `rgba(25,30,15,${0.34 * k})`;
      ctx.beginPath();
      ctx.ellipse(b.x + BOX + 8 + h * 0.25, s.y + BOY + 2, R * (1.05 - 0.4 * (1 - k)), R * 0.26 * (0.6 + 0.4 * k), 0, 0, 7);
      ctx.fill();
    }
    // 板の影
    const e = Plank.ends();
    if (Plank.state === 'placed' && Plank.home === 'slope') {
      ctx.fillStyle = 'rgba(20,35,10,0.3)';
      const p0 = [DECK_X, GY], p1 = [e.bx + 14, GY];
      ctx.beginPath();
      ctx.moveTo(p0[0] + DX * 0.2, p0[1] + DY * 0.2); ctx.lineTo(p1[0] + DX * 0.2, p1[1] + DY * 0.2);
      ctx.lineTo(p1[0] + DX * 0.8, p1[1] + DY * 0.8); ctx.lineTo(p0[0] + DX * 0.8 + 40, p0[1] + DY * 0.8); ctx.closePath(); ctx.fill();
    } else if (Plank.state !== 'placed') {
      for (let i = 0; i <= 10; i++) {
        const u = i / 10, x = e.ax + (e.bx - e.ax) * u, y = e.ay + (e.by - e.ay) * u;
        const s = surfaceBelow(x, y + 10);
        if (s.m === 'water' || s.y > 1e8) continue;
        const h = s.y - y, k = 1 - Math.min(1, h / 400);
        ctx.fillStyle = `rgba(25,30,15,${0.16 * k})`;
        ctx.beginPath(); ctx.ellipse(x + h * 0.25 + BOX, s.y + BOY, 24, 10 * k + 6, 0, 0, 7); ctx.fill();
      }
    }
  },
  drawPlank(ctx, lifted) {
    if ((Plank.state !== 'placed') !== !!lifted) return;
    const e = Plank.ends(), nx = e.s, ny = -e.c;
    const d0 = 0.2, d1 = 0.8;
    const tA = [e.ax + nx * PLANK_HR, e.ay + ny * PLANK_HR], tB = [e.bx + nx * PLANK_HR, e.by + ny * PLANK_HR];
    const bA = [e.ax - nx * PLANK_HR, e.ay - ny * PLANK_HR], bB = [e.bx - nx * PLANK_HR, e.by - ny * PLANK_HR];
    const at = (p, d) => [p[0] + DX * d, p[1] + DY * d];
    // 右の木口
    const rb = [at(tB, d0), at(tB, d1), at(bB, d1), at(bB, d0)];
    ctx.beginPath(); rb.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.closePath();
    ctx.fillStyle = '#9a6a3c'; ctx.fill();
    // 上面（木目テクスチャ）
    const o = at(tA, d0);
    ctx.save();
    ctx.transform(e.c * PLANK_LEN / 600, e.s * PLANK_LEN / 600, DX * (d1 - d0) / 80, DY * (d1 - d0) / 80, o[0], o[1]);
    ctx.drawImage(this.wood, 0, 0);
    ctx.restore();
    // 日の当たり具合
    const lightK = Plank.state === 'placed' ? 0 : 0.08;
    if (Math.abs(e.s) > 0.1) {
      ctx.fillStyle = 'rgba(40,20,0,0.10)';
      ctx.beginPath(); [at(tA, d0), at(tB, d0), at(tB, d1), at(tA, d1)].forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.closePath(); ctx.fill();
    }
    // 手前の側面
    const fr = [at(tA, d0), at(tB, d0), at(bB, d0), at(bA, d0)];
    ctx.beginPath(); fr.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.closePath();
    ctx.fillStyle = '#a8743f'; ctx.fill();
    ctx.strokeStyle = 'rgba(70,40,15,0.45)'; ctx.lineWidth = 1; ctx.stroke();
    ctx.strokeStyle = `rgba(255,235,200,${0.5 + lightK})`; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(fr[0][0], fr[0][1]); ctx.lineTo(fr[1][0], fr[1][1]); ctx.stroke();
  },
  drawBall(ctx, b, held) {
    const x = b.x + BOX, y = b.y + BOY;
    ctx.save();
    ctx.translate(x, y);
    if (held) { ctx.scale(1.06, 1.06); }
    if (b.squash > 0.01) {
      ctx.rotate(b.sqAng); ctx.scale(1 - b.squash, 1 + b.squash * 0.5); ctx.rotate(-b.sqAng);
    }
    ctx.beginPath(); ctx.arc(0, 0, R, 0, 7); ctx.fillStyle = b.color; ctx.fill();
    ctx.save(); ctx.clip();
    ctx.rotate(b.ang);
    ctx.strokeStyle = 'rgba(255,255,255,0.92)'; ctx.lineWidth = R * 0.2;
    ctx.beginPath(); ctx.arc(R * 1.25, 0, R * 0.95, 0, 7); ctx.stroke();
    ctx.beginPath(); ctx.arc(-R * 1.25, 0, R * 0.95, 0, 7); ctx.stroke();
    ctx.rotate(-b.ang);
    // 陰影（光は左上）
    let gr = ctx.createRadialGradient(-R * 0.35, -R * 0.4, R * 0.1, 0, 0, R * 1.05);
    gr.addColorStop(0, 'rgba(255,255,255,0.35)'); gr.addColorStop(0.45, 'rgba(255,255,255,0)');
    gr.addColorStop(0.8, 'rgba(0,0,0,0.12)'); gr.addColorStop(1, 'rgba(0,0,0,0.42)');
    ctx.fillStyle = gr; ctx.fillRect(-R, -R, 2 * R, 2 * R);
    // 地面からの照り返し
    gr = ctx.createLinearGradient(0, R * 0.4, 0, R);
    gr.addColorStop(0, 'rgba(160,200,120,0)'); gr.addColorStop(1, 'rgba(160,200,120,0.18)');
    ctx.fillStyle = gr; ctx.fillRect(-R, -R, 2 * R, 2 * R);
    ctx.restore();
    // ハイライト
    ctx.fillStyle = `rgba(255,255,255,${0.75 + b.wet * 0.2})`;
    ctx.beginPath(); ctx.ellipse(-R * 0.38, -R * 0.45, R * 0.2, R * 0.12, -0.6, 0, 7); ctx.fill();
    if (b.wet > 0.05) {
      ctx.fillStyle = `rgba(255,255,255,${0.45 * b.wet})`;
      for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(Math.cos(i * 2.1 + b.i) * R * 0.5, Math.sin(i * 1.7 + b.i) * R * 0.5, 2, 0, 7); ctx.fill(); }
    }
    ctx.restore();
  },
  drawPileBase(ctx) {
    if (!Leaves.pileIntact) return;
    const d = 0.55;
    ctx.beginPath();
    ctx.moveTo(PILE_L + DX * d, GY + DY * d);
    for (let x = PILE_L; x <= PILE_R; x += 8) ctx.lineTo(x + DX * d, GY + DY * d - Leaves.pileH(x, 0.52) * 0.8);
    ctx.lineTo(PILE_R + DX * d, GY + DY * d);
    ctx.closePath();
    const gr = ctx.createLinearGradient(0, GY - 150, 0, GY);
    gr.addColorStop(0, '#c4561f'); gr.addColorStop(1, '#6e2a14');
    ctx.fillStyle = gr; ctx.fill();
  },
  drawLeaves(ctx, pred) {
    const sp = Leaves.sprites;
    for (const L of Leaves.list) {
      if (!pred(L)) continue;
      const x = L.x + DX * L.d, y = L.y + DY * L.d;
      const k = L.s / 64;
      const sy = L.st === 1 ? Math.max(0.15, Math.abs(L.flip)) : (L.st === 0 ? 0.55 + 0.3 * Math.abs(Math.sin(L.ph)) : L.flip || 0.45);
      const c = Math.cos(L.rot), s = Math.sin(L.rot);
      const S = Scene.s * Scene.dpr;
      ctx.setTransform(S * k * c, S * k * s * sy, -S * k * s, S * k * c * sy, (x * Scene.s + Scene.ox) * Scene.dpr, (y * Scene.s + Scene.oy) * Scene.dpr);
      ctx.drawImage(sp[L.spr], -32, -32 - (L.st === 1 ? 0 : 6));
    }
    ctx.setTransform(Scene.s * Scene.dpr, 0, 0, Scene.s * Scene.dpr, Scene.ox * Scene.dpr, Scene.oy * Scene.dpr);
  },
  drawParticles(ctx) {
    for (const p of World.particles) {
      const a = 1 - p.age / p.life;
      const x = p.x + DX * p.d, y = p.y + DY * p.d;
      if (p.kind === 'drop') {
        ctx.fillStyle = `rgba(215,240,250,${0.85 * a})`;
        ctx.beginPath(); ctx.ellipse(x, y, p.r * 0.8, p.r, Math.atan2(p.vy, p.vx), 0, 7); ctx.fill();
      } else if (p.kind === 'dust') {
        ctx.fillStyle = p.col ? p.col.replace('A', (0.35 * a).toFixed(3)) : `rgba(170,150,120,${0.3 * a})`;
        ctx.beginPath(); ctx.arc(x, y, p.r, 0, 7); ctx.fill();
      } else if (p.kind === 'grass') {
        ctx.strokeStyle = `rgba(110,150,60,${a})`; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(p.rot) * p.r, y + Math.sin(p.rot) * p.r); ctx.stroke();
      }
    }
  },
  drawGrass(ctx) {
    const t = World.t;
    ctx.lineWidth = 1.6;
    for (const bl of this.blades) {
      const w = World.windAt(bl.x);
      const sway = Math.sin(t * 2.2 + bl.p + bl.x * 0.02) * (1.5 + w * 2.5) + w * 4 + bl.lean;
      ctx.strokeStyle = U.rgba(85 * bl.k, 130 * bl.k, 52 * bl.k, 1);
      ctx.beginPath(); ctx.moveTo(bl.x, GY + 1); ctx.quadraticCurveTo(bl.x + sway * 0.3, GY - bl.h * 0.6, bl.x + sway, GY - bl.h); ctx.stroke();
    }
  },
  drawSparrows(ctx) {
    for (const sp of this.sparrows) {
      if (sp.st === 'gone') continue;
      ctx.save();
      ctx.translate(sp.x, sp.y - sp.hop);
      ctx.scale(sp.dir, 1);
      if (sp.st === 'fly' || sp.st === 'land') {
        const f = Math.sin(World.t * 40) ;
        ctx.fillStyle = '#7b5a3c';
        ctx.beginPath(); ctx.moveTo(-2, -4); ctx.lineTo(-14, -4 - 12 * f); ctx.lineTo(6, -6); ctx.closePath(); ctx.fill();
      }
      // しっぽ
      ctx.fillStyle = '#5e4630';
      ctx.beginPath(); ctx.moveTo(-8, -6); ctx.lineTo(-20, -2 + (sp.st === 'perch' ? Math.sin(World.t * 6 + sp.x) * 1 : 0)); ctx.lineTo(-17, 1); ctx.lineTo(-6, -2); ctx.closePath(); ctx.fill();
      // 体
      ctx.fillStyle = '#8a6646'; ctx.beginPath(); ctx.ellipse(0, -8, 11, 7, -0.15, 0, 7); ctx.fill();
      ctx.fillStyle = '#d8ccb6'; ctx.beginPath(); ctx.ellipse(2, -5, 8, 4.5, -0.1, 0, 7); ctx.fill();
      ctx.fillStyle = '#6a4a30'; ctx.beginPath(); ctx.ellipse(-3, -10, 7, 4, -0.2, 0, 7); ctx.fill();
      // 頭
      const hx = 9, hy = -15 + (sp.look > 0 ? 1 : 0);
      ctx.fillStyle = '#7a4a2a'; ctx.beginPath(); ctx.arc(hx, hy, 6, 0, 7); ctx.fill();
      ctx.fillStyle = '#efe8dc'; ctx.beginPath(); ctx.ellipse(hx + 1, hy + 2.5, 4.5, 3, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#222'; ctx.beginPath(); ctx.arc(hx + 1.5, hy + 3, 1.3, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.arc(hx + 2.5, hy - 1, 1.1, 0, 7); ctx.fill();
      ctx.fillStyle = '#2b2b2b'; ctx.beginPath(); ctx.ellipse(hx + 3, hy + 6, 3, 2, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#3a3a3a'; ctx.beginPath(); ctx.moveTo(hx + 5, hy - 1); ctx.lineTo(hx + 10, hy + 0.5); ctx.lineTo(hx + 5, hy + 2); ctx.closePath(); ctx.fill();
      if (sp.st === 'perch') { ctx.strokeStyle = '#6b5a4a'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(-1, -2); ctx.lineTo(-2, 4); ctx.moveTo(3, -2); ctx.lineTo(3, 4); ctx.stroke(); }
      ctx.restore();
    }
  },
  drawLight(ctx) {
    const v = Scene.v, t = World.t;
    // 雲の影がときどき通る
    const ph = (t % 47) / 47;
    const k = Math.max(0, Math.sin(ph * Math.PI * 2)) ** 3;
    if (k > 0.01) {
      const cx = v.x0 + (v.x1 - v.x0 + 1600) * ph - 800;
      const gr = ctx.createRadialGradient(cx, 700, 50, cx, 700, 900);
      gr.addColorStop(0, `rgba(30,45,70,${0.16 * k})`); gr.addColorStop(1, 'rgba(30,45,70,0)');
      ctx.fillStyle = gr; ctx.fillRect(v.x0, v.y0, v.x1 - v.x0, v.y1 - v.y0);
    }
    // 周辺減光
    const vg = ctx.createRadialGradient(800, 450, 500, 800, 450, 1150);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(10,15,25,0.22)');
    ctx.fillStyle = vg; ctx.fillRect(v.x0, v.y0, v.x1 - v.x0, v.y1 - v.y0);
  },
};
