'use strict';
// ---- 進行・操作・描画のまとめ ----
const S = {
  phase: 'wash', start: 0, idle: 0, touched: false, finaleT: 0, fe: 0, fbe: 0, flash: 0, bowlFoam: 0.2,
  lastDone: -99, bubAcc: 0, dripAcc: 0, swAcc: 0, nextPlay: 0, nextBig: 0,
  ptr: { down: false, id: null, x: 0, y: 0, lt: 0 },
  sp: { x: BOWL.x, y: BOWL.rim - 12, px: 0, py: 0, vx: 0, vy: 0, rot: 0, sq: 0, held: false, inBowl: true, foam: 0 },
  auto: { on: false, ang: 0, kid: null, cell: -1, retarget: 0, lx: 0, ly: 0 },
  washer: null, washee: null,
};
let cv, ctx, lastNow = 0;

function resize() {
  G.W = window.innerWidth; G.H = window.innerHeight; G.dpr = Math.min(2, window.devicePixelRatio || 1);
  cv.width = Math.round(G.W * G.dpr); cv.height = Math.round(G.H * G.dpr);
  cv.style.width = G.W + 'px'; cv.style.height = G.H + 'px';
  const portrait = G.W < G.H;
  const ex0 = portrait ? 140 : 140, ex1 = portrait ? 765 : 900, ey0 = 20, ey1 = 790;
  G.s = Math.min(G.W / (ex1 - ex0), G.H / (ey1 - ey0));
  G.ox = G.W / 2 - ((ex0 + ex1) / 2) * G.s;
  G.oy = G.H / 2 - ((ey0 + ey1) / 2) * G.s;
  G.x0 = -G.ox / G.s; G.x1 = (G.W - G.ox) / G.s; G.y0 = -G.oy / G.s; G.y1 = (G.H - G.oy) / G.s;
  renderBG(); foamPat = null;
}

// ---------- 操作 ----------
function toV(e) { return { x: (e.clientX - G.ox) / G.s, y: (e.clientY - G.oy) / G.s }; }

function tapAt(x, y) {
  let hit = null;
  for (const b of FX.bubbles) if (!b.dead && Math.hypot(b.x - x, b.y - y) < b.r + 16) { popBubble(b, true); hit = 'bubble'; }
  const d = ENV.duck;
  if (Math.hypot(d.x - x, d.y - 12 - y) < 55) {
    d.vy = -430; auSqueak();
    for (let i = 0; i < 4; i++) addBubble(d.x + rand(-30, 30), d.y - 20, rand(5, 12));
    return 'duck';
  }
  for (const k of KIDS) {
    if (Math.abs(x - k.cx) < 75 && Math.abs(y - 282) < 82) {
      k.bounceT = G.t; k.tiltT = x < k.cx ? -0.15 : 0.15; auGiggle(k.id ? 1.15 : 1);
      if (S.phase !== 'wash') {
        k.hatBoost = Math.min(2, k.hatBoost + 0.7); k.laugh = 1;
        for (let i = 0; i < 5; i++) addBubble(k.cx + rand(-50, 50), 220 + rand(-20, 20), rand(5, 14));
      }
      return 'kid';
    }
  }
  if (S.phase !== 'wash' && !hit) {
    for (let i = 0; i < 4; i++) addBubble(x + rand(-20, 20), y + rand(-10, 10), rand(6, 18), rand(-40, 40), rand(-130, -50));
    auPop(12, 0.5);
  }
  return hit;
}

function onDown(e) {
  e.preventDefault(); auInit();
  const p = toV(e);
  S.idle = 0; S.touched = true;
  const what = tapAt(p.x, p.y);
  if (S.ptr.down) return;
  S.ptr.down = true; S.ptr.id = e.pointerId; S.ptr.x = p.x; S.ptr.y = p.y; S.ptr.lt = performance.now();
  if (S.phase === 'wash' && what !== 'duck') { S.sp.held = true; S.sp.inBowl = false; }
}
function distSeg(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy || 1;
  const t = clamp(((px - ax) * dx + (py - ay) * dy) / l, 0, 1);
  return Math.hypot(px - ax - dx * t, py - ay - dy * t);
}
function onMove(e) {
  if (!S.ptr.down || e.pointerId !== S.ptr.id) return;
  const p = toV(e), P = S.ptr, now = performance.now();
  const dtm = Math.max(0.008, (now - P.lt) / 1000);
  S.idle = 0;
  if (S.phase !== 'wash') {
    const dx = p.x - P.x, dy = p.y - P.y;
    for (const b of FX.bubbles) if (!b.dead && distSeg(b.x, b.y, P.x, P.y, p.x, p.y) < b.r + 10) popBubble(b, true);
    S.swAcc += Math.hypot(dx, dy);
    while (S.swAcc > 26) {
      S.swAcc -= 26;
      if (p.y > frontY(p.x) - 30) {
        addBlob(p.x, p.y - 10, clamp(dx / dtm * 0.5, -420, 420), -rand(260, 460), rand(9, 15), 'throw');
        auSplash(0.4);
      } else addBubble(p.x, p.y, rand(5, 14), clamp(dx / dtm * 0.2, -150, 150), clamp(dy / dtm * 0.2, -150, 60) - 40);
    }
  }
  P.x = p.x; P.y = p.y; P.lt = now;
}
function onUp(e) {
  if (e.pointerId !== S.ptr.id) return;
  S.ptr.down = false; S.ptr.id = null;
  if (S.phase === 'wash') S.sp.held = false;
}

// ---------- 洗いっこ ----------
function finishKid(k) {
  if (k.done) return;
  k.done = true; k.doneT = G.t; k.bounceT = G.t; S.lastDone = G.t; k.clean = 1;
  const p = kidToWorld(k, 0, 465);
  addSparks(p.x, p.y, 80, 80, 16);
  auChime(5, k.id * 2); auGiggle(k.id ? 1.15 : 1);
  for (let i = 0; i < 10; i++) addBubble(p.x + rand(-80, 80), p.y + rand(-60, 60), rand(6, 18));
}

function autoTarget(dt) {
  const A = S.auto, k = KIDS.find(q => !q.done);
  if (!k) return null;
  if (A.kid !== k || A.cell < 0 || G.t > A.retarget) {
    A.kid = k;
    k.lastMeasure = G.t; k.clean = 1 - measure(k) / k.dirt0;
    if (k.clean > 0.9) { finishKid(k); return null; }
    let best = 0, bv = -1;
    for (let i = 0; i < 25; i++) if (k.cellSum[i] > bv) { bv = k.cellSum[i]; best = i; }
    A.cell = best; A.retarget = G.t + 2.2;
    A.lx = clamp(BX0 + (best % 5 + 0.5) * BW / 5, -70, 70);
    A.ly = clamp(BY0 + (((best / 5) | 0) + 0.5) * BH / 5, 402, 535);
  }
  A.ang += dt * 3.6;
  return kidToWorld(k, A.lx + Math.cos(A.ang) * 20, A.ly + Math.sin(A.ang) * 13);
}

function spongePhysics(dt) {
  const sp = S.sp;
  if (sp.inBowl) {
    sp.x = lerp(sp.x, BOWL.x, dt * 3); sp.y = BOWL.rim - 12 + Math.sin(G.t * 1.8) * 1.5;
    sp.vx = sp.vy = 0; return;
  }
  sp.vy += 1500 * dt; sp.x += sp.vx * dt; sp.y += sp.vy * dt; sp.vx *= Math.exp(-dt * 1.5);
  if (Math.abs(sp.x - BOWL.x) < BOWL.rx - 12 && sp.vy > 0 && sp.y > BOWL.rim - 12 && sp.py <= BOWL.rim - 8) {
    sp.inBowl = true; ENV.bowlRip.push({ r: 4, a: 1 }); auSplash(0.7); return;
  }
  const fy = 716;
  if (sp.y > fy) {
    sp.y = fy;
    if (sp.vy > 160) { auSplash(0.4); addBubble(sp.x, sp.y - 20, rand(6, 12)); }
    sp.vy = Math.abs(sp.vy) < 120 ? 0 : -sp.vy * 0.28; sp.vx *= 0.6;
  }
}

function updateWash(dt) {
  const sp = S.sp, P = S.ptr;
  let tx = null, ty = null, power = 0.24;
  if (P.down && sp.held) { S.auto.on = false; tx = P.x; ty = P.y; }
  else if (!P.down && S.idle > 6.5) {
    const a = autoTarget(dt);
    if (a) { tx = a.x; ty = a.y; sp.held = true; sp.inBowl = false; S.auto.on = true; power = 0.02; }
  } else if (S.auto.on) { S.auto.on = false; sp.held = false; }
  sp.px = sp.x; sp.py = sp.y;
  if (sp.held && tx !== null) {
    const k = 1 - Math.exp(-dt * (S.auto.on ? 8 : 20));
    sp.x += (tx - sp.x) * k; sp.y += (ty - sp.y) * k;
    sp.vx = (sp.x - sp.px) / Math.max(dt, 0.001); sp.vy = (sp.y - sp.py) / Math.max(dt, 0.001);
  } else { sp.held = false; spongePhysics(dt); }
  sp.x = clamp(sp.x, G.x0 + 30, G.x1 - 30); sp.y = clamp(sp.y, G.y0 + 30, G.y1 - 20);

  let washee = null;
  if (sp.held) for (const k of KIDS) if (onBack(k, sp.x, sp.y)) { washee = k; break; }
  for (const k of KIDS) { k.armBusy = false; k.leanT = 0; }
  S.washee = washee; S.washer = null;
  const mv = Math.hypot(sp.x - sp.px, sp.y - sp.py);
  if (washee) {
    const w = KIDS[1 - washee.id]; S.washer = w;
    w.armBusy = true; w.armSide = Math.sign(washee.cx - w.cx);
    const dist = Math.abs(sp.x - (w.cx + w.armSide * 86));
    w.leanT = w.armSide * (0.03 + clamp((dist - 150) / 110, 0, 1) * 0.09);
    if (mv > 0.3) {
      const n = Math.max(1, Math.ceil(mv / 7));
      for (let i = 1; i <= n; i++) {
        const q = worldToKid(washee, lerp(sp.px, sp.x, i / n), lerp(sp.py, sp.y, i / n));
        scrubAt(washee, q.x, q.y, power);
      }
      washee.tickle = Math.min(1, washee.tickle + mv * 0.006);
      if (washee.tickle > 0.6 && Math.random() < dt * 1.2) auGiggle(washee.id ? 1.15 : 1);
      S.bubAcc += mv; S.dripAcc += mv;
      while (S.bubAcc > 28) { S.bubAcc -= 28; addBubble(sp.x + rand(-25, 25), sp.y + rand(-20, 10), rand(4, 15)); }
      while (S.dripAcc > 85) { S.dripAcc -= 85; addBlob(sp.x + rand(-20, 20), sp.y + 16, rand(-8, 8), 10, rand(7, 12), 'drip', { land: rand(702, 738) }); }
      sp.foam = Math.min(1, sp.foam + mv * 0.002);
      S.bowlFoam = Math.min(1, S.bowlFoam + mv * 0.0002);
      if (Math.random() < mv * 0.03) auTiny();
    }
    auScrub(clamp(mv / Math.max(dt, 0.001) / 600, 0, 1));
    if (!washee.done && G.t - washee.lastMeasure > 0.2) {
      washee.lastMeasure = G.t;
      washee.clean = 1 - measure(washee) / washee.dirt0;
      if (washee.clean > 0.9) finishKid(washee);
    }
  } else {
    auScrub(0);
    if (sp.held && mv > 2) { S.bubAcc += mv * 0.4; while (S.bubAcc > 40) { S.bubAcc -= 40; addBubble(sp.x, sp.y - 8, rand(4, 11)); } }
  }
  sp.rot = lerp(sp.rot, clamp(sp.vx * 0.0006, -0.4, 0.4), Math.min(1, dt * 8));
  sp.sq = lerp(sp.sq, washee ? clamp(mv * 0.04, 0, 0.22) : 0, Math.min(1, dt * 10));
  // まだの子が「つぎはわたし」と振り向く
  for (const k of KIDS) if (!k.done && KIDS[1 - k.id].done && Math.sin(G.t * 1.3) > 0.985) k.tiltT = k.id ? -0.13 : 0.13;
  // 60秒以内にかならず大変化
  if (G.t - S.start > 52) for (const k of KIDS) if (!k.done) finishKid(k);
  if (KIDS.every(k => k.done) && G.t - S.lastDone > 1.2) startFinale();
}

// ---------- お風呂じゅう泡でいっぱい ----------
function startFinale() {
  S.phase = 'finale'; S.finaleT = G.t; S.auto.on = false; S.bubAcc = 0;
  for (const k of KIDS) { k.armBusy = false; k.leanT = 0; }
  auScrub(0); auWhoosh();
  const sp = S.sp; sp.held = false; sp.inBowl = false; sp.vy = -500; sp.vx = rand(-80, 80);
  for (let i = 0; i < 50; i++) addBubble(sp.x + rand(-40, 40), sp.y + rand(-30, 30), rand(6, 26), rand(-170, 170), rand(-280, -60));
  const spots = [[150, 250], [118, 410], [292, 296], [420, 104], [560, 118], [700, 226], [770, 360], [880, 250], [960, 392], [240, 140], [520, 352], [640, 130], [330, 205]];
  for (let i = 0; i < 6; i++) spots.push([rand(G.x0 + 30, G.x1 - 30), rand(Math.max(G.y0 + 40, -60), 380)]);
  spots.forEach(([x, y], i) => FX.stuck.push({ x: x + rand(-12, 12), y: y + rand(-12, 12), r: rand(14, 28), i: i % 3, t0: G.t + 0.6 + i * 0.07 }));
}

function kidThrow() {
  const th = KIDS[(Math.random() * 2) | 0], other = KIDS[1 - th.id];
  const x0 = th.cx + Math.sign(other.cx - th.cx) * 50, T = 1.05;
  th.bounceT = G.t; th.laugh = 1;
  addBlob(x0, 430, (other.cx - x0) / T, -650, rand(13, 18), 'throw', { target: other });
  auSplash(0.5);
}

function updateFinale(dt) {
  const ft = G.t - S.finaleT;
  S.fe = easeOut(ft / 2.4); S.fbe = easeOut((ft - 0.25) / 2.4);
  S.flash = ft < 0.7 ? ft / 0.7 : Math.max(0, 1 - (ft - 0.7) / 1.8);
  S.bubAcc += dt * (ft < 3.2 ? 34 : 2.4);
  while (S.bubAcc > 1) {
    S.bubAcc -= 1;
    const x = rand(G.x0, G.x1), y = Math.min(frontY(x), G.y1) - 8;
    if (ft < 3.2) addBubble(x, y, rand(5, 30), rand(-40, 40), rand(-220, -70));
    else addBubble(x, y, rand(4, 16), rand(-15, 15), rand(-70, -30));
  }
  KIDS[0].flip = smooth((ft - 1.5) / 0.7); KIDS[1].flip = smooth((ft - 1.75) / 0.7);
  for (const k of KIDS) k.hat = ft > 1.1 + k.id * 0.15 ? easeOutBack((ft - 1.1 - k.id * 0.15) / 0.6) : 0;
  if (S.phase === 'finale' && ft > 2.3) { S.phase = 'after'; for (const k of KIDS) k.laugh = 1; }
  const sp = S.sp, fy = frontY(sp.x) - 12;
  sp.vy += 1500 * dt; sp.y += sp.vy * dt; sp.x += sp.vx * dt; sp.vx *= Math.exp(-dt * 2);
  if (sp.y > fy) { sp.y = Math.max(fy, sp.y - dt * 600); sp.vy = 0; }
  sp.x = clamp(sp.x, G.x0 + 40, G.x1 - 40);
  sp.rot = Math.sin(G.t * 1.2) * 0.1; sp.sq = 0; sp.foam = 1;
  if (ft > 4 && G.t > S.nextPlay) { S.nextPlay = G.t + rand(3.5, 6); kidThrow(); }
  if (ft > 3 && G.t > S.nextBig) {
    S.nextBig = G.t + rand(4, 7);
    const x = rand(G.x0 + 80, G.x1 - 80); addBubble(x, frontY(x) - 20, rand(32, 48), rand(-15, 15), rand(-40, -25));
  }
  S.bowlFoam = 1;
}

function update(dt) {
  S.idle += dt;
  if (S.phase === 'wash') updateWash(dt); else updateFinale(dt);
  updateKids(dt); updateFX(dt); updateEnv(dt);
}

// ---------- 描画 ----------
function drawSponge(c) {
  const sp = S.sp;
  c.save(); c.translate(sp.x, sp.y); c.rotate(sp.rot); c.scale(1 + sp.sq, 1 - sp.sq);
  c.drawImage(SPR.sponge, -45, -31, 90, 62);
  const n = Math.round(2 + sp.foam * 5);
  for (let i = 0; i < n; i++) {
    const r = 7 + hash2(i, 1) * 8 * (0.5 + sp.foam);
    c.drawImage(SPR.puffs[i % 3], -32 + i * (64 / n) + hash2(i, 2) * 8 - r, -23 - hash2(i, 3) * 6 - r * 0.7, r * 2, r * 1.6);
  }
  c.restore();
}

function drawHand(c, x, y, a, press) {
  if (press) {
    const ph = (G.t * 1.8) % 1;
    c.strokeStyle = `rgba(255,255,255,${a * 0.8 * (1 - ph)})`; c.lineWidth = 3;
    circle(c, x, y, 12 + ph * 22); c.stroke();
  }
  c.save(); c.globalAlpha = a; c.translate(x, y); c.rotate(-0.3);
  const parts = [
    () => capsule(c, 0, 4, 0, 52, 10.5, 11.5),
    () => rrect(c, -13, 40, 54, 58, 18),
    () => circle(c, 21, 46, 10.5),
    () => circle(c, 35, 53, 9.5),
    () => capsule(c, -8, 72, -24, 54, 9, 8.5),
  ];
  c.strokeStyle = 'rgba(60,80,100,0.5)'; c.lineWidth = 5;
  for (const p of parts) { p(); c.stroke(); }
  c.fillStyle = '#ffffff';
  for (const p of parts) { p(); c.fill(); }
  c.fillStyle = 'rgba(255,214,214,0.9)'; rrect(c, -5.5, 3, 11, 11, 4.5); c.fill();
  c.restore();
}

function drawHint(c) {
  if (S.phase !== 'wash' || S.ptr.down || S.auto.on) return;
  const k = KIDS.find(q => !q.done);
  if (!k) return;
  const sp = S.sp;
  if (!S.touched || S.idle > 1.5) {
    const ph = (G.t * 0.9) % 1;
    c.strokeStyle = `rgba(255,255,255,${0.7 * (1 - ph)})`; c.lineWidth = 4;
    circle(c, sp.x, sp.y, 40 + ph * 40); c.stroke();
  }
  const it = S.idle - 2;
  if (it < 0 || S.idle > 6.5) return;
  const tau = it % 3.4, tgt = kidToWorld(k, 0, 455);
  let x, y, a = 1, press = true;
  if (tau < 0.4) { x = sp.x; y = sp.y; a = tau / 0.4; }
  else if (tau < 1.4) { const e = smooth((tau - 0.4) / 1); x = lerp(sp.x, tgt.x, e); y = lerp(sp.y, tgt.y, e) - Math.sin(e * Math.PI) * 60; }
  else if (tau < 3) { const an = (tau - 1.4) * 7; x = tgt.x + Math.cos(an) * 30; y = tgt.y + Math.sin(an) * 20; }
  else { x = tgt.x + 30; y = tgt.y; a = 1 - (tau - 3) / 0.4; press = false; }
  if (tau >= 0.4 && tau < 3) {
    c.save(); c.globalAlpha = 0.45; c.translate(x, y); c.drawImage(SPR.sponge, -45, -31, 90, 62); c.restore();
  }
  drawHand(c, x, y + 6, a * 0.88, press);
}

function draw() {
  const c = ctx;
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.drawImage(G.bg, 0, 0);
  c.setTransform(G.dpr * G.s, 0, 0, G.dpr * G.s, G.dpr * G.ox, G.dpr * G.oy);
  drawWindowDyn(c);
  drawTubWater(c);
  if (!ENV.duckOnFoam) drawDuck(c, true);
  drawDrip(c);
  drawStuck(c);
  if (S.fbe > 0) drawFoamBank(c, backY, 46, true, S.fe > 0.9 ? frontY : null);
  const hidden = S.fe > 0.97;   // 床まわりは泡の下にかくれている
  if (!hidden) {
    for (const k of KIDS) drawKidShadow(c, k);
    drawPatches(c);
    drawBowlShadow(c);
    drawBowl(c, 'back');
    if (S.sp.inBowl) drawSponge(c);
    drawBowl(c, 'front');
  }
  for (const k of KIDS) drawKid(c, k);
  if (S.phase === 'wash' && !S.sp.inBowl) {
    drawSponge(c);
    if (S.washer) drawWashArm(c, S.washer, S.sp.x - S.washer.armSide * 16, S.sp.y + 4);
  }
  drawBlobs(c);
  if (S.fe > 0) drawFoamBank(c, frontY, 50, false);
  if (ENV.duckOnFoam) drawDuck(c, false);
  if (S.phase !== 'wash') drawSponge(c);
  drawBubbles(c);
  drawSparks(c);
  drawSteam(c);
  drawLightRays(c);
  drawHint(c);
  if (S.flash > 0) {
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.fillStyle = `rgba(255,253,245,${0.4 * S.flash})`; c.fillRect(0, 0, cv.width, cv.height);
  }
}

function frame(now) {
  const dt = Math.min(0.05, Math.max(0, (now - lastNow) / 1000)); lastNow = now;
  G.dt = dt; G.t += dt;
  update(dt); draw();
  requestAnimationFrame(frame);
}

function init() {
  cv = document.getElementById('c'); ctx = cv.getContext('2d');
  G.bg = document.createElement('canvas');
  buildSprites(); initKids(); initEnv();
  resize();
  window.addEventListener('resize', resize);
  cv.addEventListener('pointerdown', onDown);
  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);
  window.addEventListener('pointercancel', onUp);
  for (const ev of ['contextmenu', 'gesturestart', 'dblclick']) document.addEventListener(ev, e => e.preventDefault());
  document.addEventListener('touchmove', e => e.preventDefault(), { passive: false });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && AU.c) AU.c.resume(); });
  window.__bath = { S, KIDS, FX, G };
  lastNow = performance.now();
  requestAnimationFrame(frame);
}
window.addEventListener('load', init);
