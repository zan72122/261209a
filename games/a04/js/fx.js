'use strict';
// しぶき・泥のかたまり・波紋・きらめき
const FX = (() => {
  let L = null;
  const parts = [];
  const ripples = [];
  let decal = null, decalCtx = null, decalFadeT = 0;
  const spr = {};
  let onLand = null;

  function sprite(size, fn) {
    const c = U.makeCanvas(size, size);
    fn(c.getContext('2d'), size);
    return c;
  }

  function buildSprites() {
    spr.water = sprite(64, (c, s) => {
      const g = c.createRadialGradient(s * 0.42, s * 0.38, 1, s / 2, s / 2, s / 2);
      g.addColorStop(0, 'rgba(255,255,255,0.95)');
      g.addColorStop(0.35, 'rgba(215,238,255,0.75)');
      g.addColorStop(0.8, 'rgba(120,175,215,0.6)');
      g.addColorStop(1, 'rgba(90,140,190,0)');
      c.fillStyle = g; c.beginPath(); c.arc(s / 2, s / 2, s / 2, 0, U.TAU); c.fill();
    });
    spr.mud = [];
    for (let k = 0; k < 4; k++) {
      spr.mud.push(sprite(64, (c, s) => {
        const rnd = U.seeded(300 + k);
        c.fillStyle = '#4a2f18';
        U.blobPath(c, s / 2 + 2, s / 2 + 3, s * 0.36, 9, 0.3, rnd); c.fill();
        const r2 = U.seeded(300 + k);
        const g = c.createRadialGradient(s * 0.4, s * 0.38, 1, s / 2, s / 2, s * 0.45);
        g.addColorStop(0, '#9a7048'); g.addColorStop(0.5, '#6a4526'); g.addColorStop(1, '#4f331b');
        c.fillStyle = g;
        U.blobPath(c, s / 2, s / 2, s * 0.36, 9, 0.3, r2); c.fill();
        c.fillStyle = 'rgba(255,235,210,0.45)';
        c.beginPath(); c.ellipse(s * 0.4, s * 0.36, s * 0.08, s * 0.04, -0.6, 0, U.TAU); c.fill();
      }));
    }
    spr.rainbow = [];
    for (let h = 0; h < 12; h++) {
      spr.rainbow.push(sprite(64, (c, s) => {
        const hue = h * 30;
        const g = c.createRadialGradient(s * 0.42, s * 0.38, 1, s / 2, s / 2, s / 2);
        g.addColorStop(0, 'rgba(255,255,255,0.95)');
        g.addColorStop(0.3, U.hsl(hue, 100, 82, 0.75));
        g.addColorStop(0.75, U.hsl(hue, 90, 62, 0.5));
        g.addColorStop(1, U.hsl(hue, 90, 60, 0));
        c.fillStyle = g; c.beginPath(); c.arc(s / 2, s / 2, s / 2, 0, U.TAU); c.fill();
      }));
    }
    spr.spark = sprite(64, (c, s) => {
      const m = s / 2;
      const g = c.createRadialGradient(m, m, 0, m, m, m * 0.5);
      g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = g; c.beginPath(); c.arc(m, m, m * 0.5, 0, U.TAU); c.fill();
      c.fillStyle = 'rgba(255,255,255,0.9)';
      c.beginPath();
      c.moveTo(m, 0); c.quadraticCurveTo(m + 3, m - 3, s, m); c.quadraticCurveTo(m + 3, m + 3, m, s);
      c.quadraticCurveTo(m - 3, m + 3, 0, m); c.quadraticCurveTo(m - 3, m - 3, m, 0);
      c.fill();
    });
    spr.splat = [];
    for (let k = 0; k < 5; k++) {
      spr.splat.push(sprite(96, (c, s) => {
        const rnd = U.seeded(500 + k);
        c.fillStyle = 'rgba(78,50,26,0.85)';
        U.blobPath(c, s / 2, s / 2, s * 0.22, 10, 0.4, rnd, 0.5); c.fill();
        for (let i = 0; i < 9; i++) {
          const a = rnd() * U.TAU, d = s * (0.22 + rnd() * 0.2);
          c.beginPath(); c.ellipse(s / 2 + Math.cos(a) * d, s / 2 + Math.sin(a) * d * 0.5, s * (0.015 + rnd() * 0.035), s * (0.01 + rnd() * 0.02), 0, 0, U.TAU); c.fill();
        }
        c.fillStyle = 'rgba(255,230,200,0.25)';
        c.beginPath(); c.ellipse(s * 0.45, s * 0.46, s * 0.07, s * 0.025, 0, 0, U.TAU); c.fill();
      }));
    }
  }

  function setLayout(l, landCb) {
    L = l; onLand = landCb;
    if (!spr.water) buildSprites();
    const old = decal;
    decal = U.makeCanvas(L.W * L.dpr, L.H * L.dpr);
    decalCtx = decal.getContext('2d');
    if (old) decalCtx.drawImage(old, 0, 0, decal.width, decal.height);
    decalCtx.setTransform(L.dpr, 0, 0, L.dpr, 0, 0);
  }

  function add(p) {
    if (parts.length > 1400) parts.shift();
    parts.push(p);
    return p;
  }

  // 水しぶき
  function water(x, y, vx, vy, r, floorY, opt = {}) {
    return add({ k: 'water', x, y, vx, vy, r, floorY, life: 0, max: opt.max || 3, g: opt.g || 1, hue: opt.hue, drag: opt.drag || 0 });
  }
  function rainbow(x, y, vx, vy, r, floorY, hue) {
    return add({ k: 'rain', x, y, vx, vy, r, floorY, life: 0, max: 4, g: 0.8, hue, drag: 0.4 });
  }
  function mud(x, y, vx, vy, r, floorY) {
    return add({ k: 'mud', x, y, vx, vy, r, floorY, life: 0, max: 4, g: 1, rot: U.rand(0, 6), vr: U.rand(-8, 8), v: U.randi(0, 3) });
  }
  function drip(x, y, r, floorY) {
    return add({ k: 'drip', x, y, vx: 0, vy: 0, r, floorY, life: 0, max: 3, g: 1, slide: U.rand(0.15, 0.4) });
  }
  function spark(x, y, size, life = 0.7, delay = 0) {
    return add({ k: 'spark', x, y, vx: 0, vy: -10, r: size, life: -delay, max: life, rot: U.rand(0, 1) });
  }
  function ripple(x, y, size, strength = 1) {
    if (ripples.length > 60) ripples.shift();
    ripples.push({ x, y, r: size * 0.15, max: size, life: 0, dur: 0.9 + size * 0.004, a: strength });
  }

  function splatGround(x, y, size) {
    if (!decalCtx) return;
    const img = U.pick(spr.splat);
    decalCtx.globalAlpha = U.rand(0.7, 1);
    decalCtx.drawImage(img, x - size / 2, y - size / 2, size, size);
    decalCtx.globalAlpha = 1;
  }
  function wetGround(x, y, size) {
    if (!decalCtx) return;
    const g = decalCtx.createRadialGradient(x, y, 0, x, y, size);
    g.addColorStop(0, 'rgba(20,50,15,0.16)'); g.addColorStop(1, 'rgba(20,50,15,0)');
    decalCtx.fillStyle = g;
    decalCtx.beginPath(); decalCtx.ellipse(x, y, size, size * 0.4, 0, 0, U.TAU); decalCtx.fill();
  }
  function clearDecals(amount) {
    if (!decalCtx) return;
    decalCtx.save();
    decalCtx.setTransform(1, 0, 0, 1, 0, 0);
    decalCtx.globalCompositeOperation = 'destination-out';
    decalCtx.fillStyle = `rgba(0,0,0,${amount})`;
    decalCtx.fillRect(0, 0, decal.width, decal.height);
    decalCtx.restore();
  }

  function update(dt) {
    const G = L.unit * 2.2;
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      p.life += dt;
      if (p.life < 0) continue;
      if (p.k === 'spark') {
        p.y += p.vy * dt;
        if (p.life > p.max) parts.splice(i, 1);
        continue;
      }
      if (p.k === 'drip') {
        // 体をつたってから落ちる
        if (p.life < p.slide) { p.vy = L.unit * 0.12; }
        else p.vy += G * dt;
      } else {
        p.vy += G * p.g * dt;
        if (p.drag) { p.vx *= 1 - p.drag * dt; }
      }
      p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.rot !== undefined && p.vr) p.rot += p.vr * dt;
      if (p.vy > 0 && p.y >= p.floorY) {
        landed(p);
        parts.splice(i, 1);
        continue;
      }
      if (p.life > p.max || p.y > L.H + 50) parts.splice(i, 1);
    }
    for (let i = ripples.length - 1; i >= 0; i--) {
      const r = ripples[i];
      r.life += dt;
      if (r.life > r.dur) ripples.splice(i, 1);
    }
    decalFadeT += dt;
    if (decalFadeT > 1) { decalFadeT = 0; clearDecals(0.045); }
  }

  function landed(p) {
    const inP = BG.inPuddle(p.x, p.y);
    if (p.k === 'mud' || p.k === 'drip') {
      if (inP) ripple(p.x, p.y, p.r * 5 + 6, 0.8);
      else splatGround(p.x, p.y, p.r * U.rand(3, 5));
    } else {
      if (inP) { if (Math.random() < 0.5) ripple(p.x, p.y, p.r * 4 + 4, 0.5); }
      else {
        if (Math.random() < 0.3) wetGround(p.x, p.y, p.r * 3);
        if (p.r > 2.5 && Math.random() < 0.35 && parts.length < 1200) {
          for (let k = 0; k < 2; k++) add({ k: p.k, x: p.x, y: p.y - 1, vx: U.rand(-40, 40), vy: -U.rand(30, 90), r: p.r * 0.4, floorY: p.y + 1, life: 0, max: 0.6, g: 1, hue: p.hue });
        }
      }
    }
    if (onLand) onLand(p, inP);
  }

  function drawDecals(ctx) {
    if (decal) ctx.drawImage(decal, 0, 0, L.W, L.H);
  }

  function drawRipples(ctx) {
    ctx.save();
    ctx.lineWidth = 1.4;
    for (const r of ripples) {
      const u = r.life / r.dur;
      const rad = U.lerp(r.r, r.max, U.easeOut(u));
      ctx.strokeStyle = `rgba(235,225,205,${(1 - u) * 0.55 * r.a})`;
      ctx.beginPath(); ctx.ellipse(r.x, r.y, rad, rad * 0.32, 0, 0, U.TAU); ctx.stroke();
      if (rad > 10) {
        ctx.strokeStyle = `rgba(40,25,12,${(1 - u) * 0.3 * r.a})`;
        ctx.beginPath(); ctx.ellipse(r.x, r.y + 1.5, rad * 0.7, rad * 0.22, 0, 0, U.TAU); ctx.stroke();
      }
    }
    ctx.restore();
  }

  function draw(ctx) {
    for (const p of parts) {
      if (p.life < 0) continue;
      if (p.k === 'water' || p.k === 'rain') {
        const sp = Math.hypot(p.vx, p.vy);
        const stretch = 1 + Math.min(2.2, sp / (L.unit * 2.5));
        const img = p.k === 'rain' ? spr.rainbow[((p.hue / 30) | 0) % 12] : spr.water;
        const a = p.max - p.life < 0.3 ? (p.max - p.life) / 0.3 : 1;
        ctx.save();
        ctx.globalAlpha = a;
        ctx.translate(p.x, p.y);
        ctx.rotate(Math.atan2(p.vy, p.vx));
        ctx.drawImage(img, -p.r * stretch, -p.r, p.r * 2 * stretch, p.r * 2);
        ctx.restore();
      } else if (p.k === 'mud') {
        ctx.save();
        ctx.translate(p.x, p.y); ctx.rotate(p.rot);
        ctx.drawImage(spr.mud[p.v], -p.r * 1.4, -p.r * 1.4, p.r * 2.8, p.r * 2.8);
        ctx.restore();
      } else if (p.k === 'drip') {
        const st = 1 + Math.min(1.5, p.vy / (L.unit * 1.5));
        ctx.drawImage(spr.mud[1], p.x - p.r * 1.2, p.y - p.r * 1.2 * st, p.r * 2.4, p.r * 2.4 * st);
      } else if (p.k === 'spark') {
        const u = p.life / p.max;
        const s = p.r * Math.sin(Math.PI * u);
        ctx.save();
        ctx.globalAlpha = Math.sin(Math.PI * u);
        ctx.translate(p.x, p.y); ctx.rotate(p.rot + u * 0.6);
        ctx.drawImage(spr.spark, -s, -s, s * 2, s * 2);
        ctx.restore();
      }
    }
  }

  function reset() { parts.length = 0; ripples.length = 0; }

  return { setLayout, water, rainbow, mud, drip, spark, ripple, splatGround, wetGround, clearDecals, update, draw, drawRipples, drawDecals, reset, get count() { return parts.length; }, spr };
})();
