'use strict';
// 小物：風鈴・蚊取り線香と煙・舞う花びらや葉
(function () {
  const G = window.G;
  const P = (G.props = {});

  // ---------- 風鈴 ----------
  const chime = { b: 0, bv: 0, s: 0, sv: 0, cool: 0, flut: 0 };
  P.chime = chime;
  P.pokeChime = function (f) { chime.sv += f; chime.bv += f * 0.25; };

  P.updateChime = function (dt, t) {
    const L = G.L, u = L.u;
    const sx = L.chimeX, sy = L.chimeY + 150 * u;
    const w = G.wind.at(sx, sy);
    const amb = G.sn(t * 0.9 + 4) * (0.15 + G.S.breeze * 0.9) + G.sn(t * 3.1) * G.S.breeze * 0.5;
    const f = w.vx * 1.6 + amb;
    chime.sv += (f * 2.2 - chime.s * 7 - chime.sv * 1.1) * dt;
    chime.s += chime.sv * dt;
    chime.bv += (f * 0.3 - chime.b * 10 - chime.bv * 1.6 + (chime.s - chime.b) * 1.5) * dt;
    chime.b += chime.bv * dt;
    chime.flut = G.sn(t * 6 + 2) * (0.05 + Math.abs(f) * 0.25);
    chime.cool -= dt;
    const rel = chime.s - chime.b;
    if (Math.abs(rel) > 0.13 && chime.cool <= 0) {
      const v = G.clamp(Math.abs(chime.sv - chime.bv) * 0.6, 0.15, 1);
      G.audio.chime(v, (sx / L.W) * 2 - 1);
      chime.cool = 0.22;
      chime.sv *= -0.4;
    }
  };

  P.drawChime = function (ctx, t) {
    const L = G.L, u = L.u;
    const ax = L.chimeX, ay = L.chimeY;
    const str = 46 * u;
    const bx = ax + Math.sin(chime.b) * str, by = ay + Math.cos(chime.b) * str;
    ctx.strokeStyle = 'rgba(240,235,225,0.9)'; ctx.lineWidth = 1.2 * u;
    ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
    // 舌と短冊のひも
    const tl = 70 * u;
    const tx = bx + Math.sin(chime.s) * tl, ty = by + Math.cos(chime.s) * tl;
    ctx.strokeStyle = 'rgba(245,240,230,0.85)'; ctx.lineWidth = 1 * u;
    ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(tx, ty); ctx.stroke();
    // 舌（ガラス棒）
    const cx = bx + Math.sin(chime.s) * 30 * u, cy = by + Math.cos(chime.s) * 30 * u;
    ctx.fillStyle = 'rgba(230,240,240,0.9)';
    ctx.beginPath(); ctx.ellipse(cx, cy, 2.2 * u, 6 * u, -chime.s, 0, G.TAU); ctx.fill();
    // 短冊（字のない淡い色の紙）
    ctx.save();
    ctx.translate(tx, ty);
    ctx.rotate(-chime.s * 1.1 - chime.flut);
    const sw = 22 * u, sh = 84 * u;
    const bendx = chime.flut * 30 * u + chime.sv * 4 * u;
    const g = ctx.createLinearGradient(-sw / 2, 0, sw / 2, 0);
    g.addColorStop(0, '#9fc9e6'); g.addColorStop(0.5, '#c4e0f2'); g.addColorStop(1, '#8dbadb');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-sw / 2, 0); ctx.lineTo(sw / 2, 0);
    ctx.quadraticCurveTo(sw / 2 + bendx * 0.4, sh * 0.5, sw / 2 + bendx, sh);
    ctx.lineTo(-sw / 2 + bendx, sh);
    ctx.quadraticCurveTo(-sw / 2 + bendx * 0.4, sh * 0.5, -sw / 2, 0);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.fillRect(-sw / 2 + 2 * u, 2 * u, 3 * u, sh * 0.7);
    ctx.restore();
    // ガラスの鐘
    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate(-chime.b);
    const R = 30 * u;
    const bell = () => {
      ctx.beginPath();
      ctx.moveTo(-R, R * 0.95);
      ctx.bezierCurveTo(-R * 1.02, R * 0.1, -R * 0.75, -R * 0.15, 0, -R * 0.15);
      ctx.bezierCurveTo(R * 0.75, -R * 0.15, R * 1.02, R * 0.1, R, R * 0.95);
      ctx.quadraticCurveTo(0, R * 1.08, -R, R * 0.95);
      ctx.closePath();
    };
    bell();
    const bg = ctx.createLinearGradient(-R, 0, R, 0);
    bg.addColorStop(0, 'rgba(150,190,200,0.55)');
    bg.addColorStop(0.35, 'rgba(235,248,250,0.25)');
    bg.addColorStop(0.7, 'rgba(210,235,240,0.2)');
    bg.addColorStop(1, 'rgba(130,170,185,0.55)');
    ctx.fillStyle = bg; ctx.fill();
    // 描かれた金魚と水草の絵
    ctx.save(); bell(); ctx.clip();
    ctx.fillStyle = 'rgba(214,50,40,0.85)';
    ctx.beginPath(); ctx.ellipse(-R * 0.2, R * 0.45, R * 0.2, R * 0.12, 0.2, 0, G.TAU); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-R * 0.02, R * 0.48); ctx.lineTo(R * 0.2, R * 0.32); ctx.lineTo(R * 0.17, R * 0.62); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(40,120,90,0.8)'; ctx.lineWidth = 2 * u;
    ctx.beginPath(); ctx.moveTo(R * 0.55, R); ctx.quadraticCurveTo(R * 0.35, R * 0.6, R * 0.55, R * 0.25); ctx.stroke();
    ctx.strokeStyle = 'rgba(40,90,170,0.7)'; ctx.lineWidth = 1.8 * u;
    ctx.beginPath(); ctx.moveTo(-R, R * 0.8); ctx.quadraticCurveTo(-R * 0.5, R * 0.68, 0, R * 0.82); ctx.quadraticCurveTo(R * 0.5, R * 0.95, R, R * 0.8); ctx.stroke();
    ctx.restore();
    ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 2 * u;
    ctx.beginPath(); ctx.moveTo(-R * 0.6, R * 0.05); ctx.quadraticCurveTo(-R * 0.78, R * 0.4, -R * 0.72, R * 0.75); ctx.stroke();
    bell(); ctx.strokeStyle = 'rgba(120,160,170,0.6)'; ctx.lineWidth = 1 * u; ctx.stroke();
    ctx.fillStyle = 'rgba(80,70,60,0.9)';
    ctx.beginPath(); ctx.ellipse(0, -R * 0.15, R * 0.12, R * 0.07, 0, 0, G.TAU); ctx.fill();
    ctx.restore();
  };

  // ---------- 蚊取り線香と煙 ----------
  const smoke = [];
  let smokeAcc = 0;
  P.updateSmoke = function (dt, t) {
    const L = G.L, u = L.u;
    smokeAcc += dt;
    const tip = P.coilTip();
    while (smokeAcc > 0.045) {
      smokeAcc -= 0.045;
      smoke.push({ x: tip.x, y: tip.y - 2 * u, vx: 0, vy: -26 * u, r: 1.2 * u, a: 0.22, life: 0, ph: Math.random() * 10 });
    }
    for (let i = smoke.length - 1; i >= 0; i--) {
      const p = smoke[i];
      p.life += dt;
      const w = G.wind.at(p.x, p.y);
      const amb = G.sn(t * 0.4 + p.life * 0.8) * (6 + G.S.breeze * 60) * u;
      p.vx += ((w.vx * 260 * u + amb) - p.vx) * Math.min(1, 1.6 * dt);
      p.vy += ((-30 * u + w.vy * 120 * u) - p.vy) * Math.min(1, 1.2 * dt);
      p.x += (p.vx + Math.sin(p.life * 2.2 + p.ph) * 6 * u * p.life) * dt;
      p.y += p.vy * dt;
      p.r += (1.2 + p.life * 2.2) * u * dt;
      p.a = 0.2 * Math.max(0, 1 - p.life / 4.2);
      if (p.life > 4.2) smoke.splice(i, 1);
    }
  };
  P.coilTip = function () {
    const L = G.L, u = L.u;
    const a = G.S.t * 0.01;
    return { x: L.coilX + Math.cos(a) * 34 * u, y: L.coilY - 9 * u + Math.sin(a) * 34 * u * 0.32 };
  };
  P.drawCoil = function (ctx, t) {
    const L = G.L, u = L.u;
    const x = L.coilX, y = L.coilY;
    // 影
    ctx.fillStyle = 'rgba(40,20,8,0.3)';
    ctx.beginPath(); ctx.ellipse(x + 14 * u, y + 4 * u, 52 * u, 14 * u, 0, 0, G.TAU); ctx.fill();
    // 金属の皿
    const g = ctx.createLinearGradient(x - 50 * u, 0, x + 50 * u, 0);
    g.addColorStop(0, '#4a5a4c'); g.addColorStop(0.35, '#9fb0a0'); g.addColorStop(0.6, '#6f8272'); g.addColorStop(1, '#3a473c');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.ellipse(x, y, 50 * u, 15 * u, 0, 0, G.TAU); ctx.fill();
    ctx.fillStyle = '#2f3a31';
    ctx.beginPath(); ctx.ellipse(x, y - 3 * u, 45 * u, 12.5 * u, 0, 0, G.TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1.2 * u;
    ctx.beginPath(); ctx.ellipse(x, y - 1 * u, 49 * u, 14 * u, 0, Math.PI * 1.1, Math.PI * 1.8); ctx.stroke();
    // うずまき
    const sq = 0.32, turns = 3.6, rMax = 36 * u, rMin = 6 * u;
    const end = G.S.t * 0.01;
    const drawSpiral = (col, lw, dy) => {
      ctx.strokeStyle = col; ctx.lineWidth = lw;
      ctx.beginPath();
      const N = 140;
      for (let i = 0; i <= N; i++) {
        const k = i / N, a = end - k * turns * G.TAU, r = rMax - (rMax - rMin) * k;
        const px = x + Math.cos(a) * r, py = y - 9 * u + dy + Math.sin(a) * r * sq;
        i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
      }
      ctx.stroke();
    };
    drawSpiral('#24402a', 5.5 * u, 2 * u);
    drawSpiral('#3f6b45', 4.5 * u, 0);
    drawSpiral('rgba(150,190,140,0.35)', 1.2 * u, -1.2 * u);
    // 支えの金具
    ctx.strokeStyle = '#8a8f88'; ctx.lineWidth = 1.6 * u;
    ctx.beginPath(); ctx.moveTo(x, y - 3 * u); ctx.lineTo(x, y - 14 * u); ctx.stroke();
    // 燃えている先
    const tip = P.coilTip();
    const glow = 0.6 + 0.4 * Math.sin(t * 3.1) * Math.sin(t * 1.7 + 1);
    const tg = ctx.createRadialGradient(tip.x, tip.y, 0, tip.x, tip.y, 9 * u);
    tg.addColorStop(0, 'rgba(255,200,120,' + 0.95 * glow + ')');
    tg.addColorStop(0.3, 'rgba(230,90,30,' + 0.7 * glow + ')');
    tg.addColorStop(1, 'rgba(200,60,20,0)');
    ctx.fillStyle = tg;
    ctx.beginPath(); ctx.arc(tip.x, tip.y, 9 * u, 0, G.TAU); ctx.fill();
    ctx.fillStyle = '#d8d2c6';
    ctx.beginPath(); ctx.arc(tip.x - 2 * u, tip.y + 0.5 * u, 2.2 * u, 0, G.TAU); ctx.fill();
  };
  P.drawSmoke = function (ctx) {
    for (const p of smoke) {
      if (p.a <= 0.01) continue;
      const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 2.2);
      g.addColorStop(0, 'rgba(236,236,240,' + p.a + ')');
      g.addColorStop(1, 'rgba(236,236,240,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 2.2, 0, G.TAU); ctx.fill();
    }
  };

  // ---------- 花びら・葉 ----------
  const flakes = [];
  P.flakes = flakes;
  const PETAL_COLS = [[240, 150, 185], [250, 200, 215], [255, 250, 245], [230, 120, 160]];
  const LEAF_COLS = [[96, 150, 60], [130, 170, 70], [80, 128, 50]];
  P.spawnFlake = function (x, y, vx, vy, kind) {
    const isLeaf = kind === 'leaf' || (kind === undefined && Math.random() < 0.35);
    flakes.push({
      x, y, vx, vy, leaf: isLeaf,
      col: isLeaf ? LEAF_COLS[(Math.random() * 3) | 0] : PETAL_COLS[(Math.random() * 4) | 0],
      size: (isLeaf ? 9 : 6) * (0.7 + Math.random() * 0.6),
      rot: Math.random() * G.TAU, vr: (Math.random() - 0.5) * 8, flip: Math.random() * G.TAU,
      landed: false, life: 0, fade: 1, carried: 0,
    });
    if (flakes.length > 160) flakes.shift();
  };
  P.updateFlakes = function (dt, t) {
    const L = G.L, u = L.u;
    for (let i = flakes.length - 1; i >= 0; i--) {
      const f = flakes[i];
      f.life += dt;
      if (f.carried > 0) { f.carried -= dt; continue; }
      if (!f.landed) {
        const w = G.wind.at(f.x, f.y);
        const tvx = w.vx * 420 * u + G.sn(t * 0.6 + i) * (10 + G.S.breeze * 90) * u;
        const tvy = 34 * u + w.vy * 200 * u + Math.sin(f.life * 3 + i) * 18 * u;
        f.vx += (tvx - f.vx) * Math.min(1, 1.4 * dt);
        f.vy += (tvy - f.vy) * Math.min(1, 1.1 * dt);
        f.x += f.vx * dt; f.y += f.vy * dt;
        f.rot += f.vr * dt; f.flip += dt * (4 + Math.abs(f.vx) / (40 * u));
        const floorY = L.yE + 20 * u + (i % 7) * 18 * u;
        if (f.y > floorY) { f.landed = true; f.y = floorY; }
      } else {
        f.fade -= dt / 5;
        const w = G.wind.at(f.x, f.y - 30 * u);
        f.x += w.vx * 80 * u * dt;
      }
      if (f.fade <= 0 || f.x < -60 * u || f.x > L.W + 60 * u || f.y < -80 * u) flakes.splice(i, 1);
    }
  };
  P.drawFlake = function (ctx, f, u) {
    const s = f.size * u;
    const sq = f.landed ? 0.45 : Math.abs(Math.cos(f.flip)) * 0.85 + 0.15;
    ctx.save();
    ctx.translate(f.x, f.y);
    ctx.rotate(f.rot);
    ctx.scale(1, sq);
    ctx.globalAlpha = Math.max(0, Math.min(1, f.fade));
    if (f.leaf) {
      const g = ctx.createLinearGradient(-s, 0, s, 0);
      g.addColorStop(0, G.col(f.col, 0.75)); g.addColorStop(1, G.col(f.col, 1.1));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(-s, 0); ctx.quadraticCurveTo(0, -s * 0.6, s, 0); ctx.quadraticCurveTo(0, s * 0.6, -s, 0);
      ctx.fill();
      ctx.strokeStyle = G.col(f.col, 1.3, 0.6); ctx.lineWidth = 0.6 * u;
      ctx.beginPath(); ctx.moveTo(-s * 0.9, 0); ctx.lineTo(s * 0.9, 0); ctx.stroke();
    } else {
      const g = ctx.createRadialGradient(-s * 0.2, -s * 0.2, 0, 0, 0, s);
      g.addColorStop(0, G.col(f.col, 1.15)); g.addColorStop(1, G.col(f.col, 0.85));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.8);
      ctx.bezierCurveTo(s * 0.9, -s * 0.9, s * 0.8, s * 0.6, 0, s * 0.7);
      ctx.bezierCurveTo(-s * 0.8, s * 0.6, -s * 0.9, -s * 0.9, 0, -s * 0.8);
      ctx.fill();
    }
    ctx.restore();
    ctx.globalAlpha = 1;
  };
  P.drawFlakes = function (ctx, landedOnly) {
    const u = G.L.u;
    for (const f of flakes) if (f.carried <= 0 && f.landed === landedOnly) P.drawFlake(ctx, f, u);
  };
})();
