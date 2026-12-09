'use strict';
// ---- 進行・入力・ループ ----
const cv = document.getElementById('cv');
const ctx = cv.getContext('2d');
let DPR = 1, SCALE = 1, OX = 0, OY = 0, VIEW = null;
const FOCUS = { x0: 240, y0: 44, x1: 1360, y1: 1004 };
let NOW = 0; window.NOW = 0;

function resize() {
  const cw = window.innerWidth, ch = window.innerHeight;
  DPR = Math.min(window.devicePixelRatio || 1, 2);
  cv.width = Math.round(cw * DPR); cv.height = Math.round(ch * DPR);
  SCALE = Math.min(cw / (FOCUS.x1 - FOCUS.x0), ch / (FOCUS.y1 - FOCUS.y0));
  const cx = (FOCUS.x0 + FOCUS.x1) / 2, cy = (FOCUS.y0 + FOCUS.y1) / 2;
  OX = cw / 2 - cx * SCALE; OY = ch / 2 - cy * SCALE;
  VIEW = { x0: -OX / SCALE, y0: -OY / SCALE, x1: (cw - OX) / SCALE, y1: (ch - OY) / SCALE, px: SCALE * DPR };
  Scene.build(VIEW);
}

// ---- 登場人物 ----
const me = new Girl({
  side: -1, x: 470, y: 442,
  hair: { base: '#3b2a21', dark: '#1b110c', light: '#614536', hl: '#b98f74', dk2: '#0c0705' },
  skin: { base: '#f7cfb8', light: '#ffeadd' },
  cloth: { kind: 'cardigan', main: '#ea8fac', dark: '#c25f80', light: '#f8bfd0' },
  eyeC: { base: '#5c3822', dark: '#22130b', light: '#ad7b52' },
});
const pal = new Girl({
  side: 1, x: 1130, y: 442,
  hair: { base: '#7b4a2a', dark: '#432614', light: '#a9703f', hl: '#e6b47c', dk2: '#28150a' },
  skin: { base: '#f3c6aa', light: '#ffe4d1' },
  cloth: { kind: 'dress', main: '#6ec5b3', dark: '#3e9282', light: '#a9e3d6' },
  eyeC: { base: '#6b4527', dark: '#2a180c', light: '#bb8b58' },
});
const girls = [me, pal];
for (const g of girls) { g.setStyle('messy'); g.puff = 0; g.bo = g.bv = 0; g.base = 'sleepy'; }
me.T += 2.3; me.yawnT = 3.5; pal.yawnT = 7;

const trays = [0, 1].map(k => ({ cx: TRAYS_POS[k].cx, cy: TRAYS_POS[k].cy, slots: ITEMS.map(() => ({ present: true, hop: 0, hv: 0, wob: 0, glow: 0 })) }));

const S = {
  light: 0, curtain: 0, woke: false, wakeT: 0, wind: 0.1, windKick: 0,
  clouds: [{ x: 0, y: 140, v: 6, s: 1 }, { x: 260, y: 196, v: 4, s: 0.7 }, { x: 430, y: 112, v: 5, s: 0.85 }],
  birds: [], nextBird: 6, motes: [],
  busy: false, lastAct: 0, hintT: 4, hintIdx: 0, lastPalPick: -1,
  flights: [], sparks: [], hearts: [], timers: [], drag: null, glance: [0, 0],
};
for (let i = 0; i < 46; i++) S.motes.push({ x: rand(640, 1400), y: rand(120, 990), vx: rand(-4, 4), vy: rand(-3, 3), r: rand(0.8, 2.2), f: rand(0.6, 2), ph: rand(0, TAU), a: rand(0.4, 1) });

function after(sec, fn) { S.timers.push({ at: NOW + sec, fn }); }
function setBase(g, name, transient, hold) {
  g.base = name;
  if (transient) g.setExpr(transient, name, hold); else g.setExpr(name);
}

// 頭の上の髪飾りの位置
function anchorLocal(g, idx) {
  const m = g.m;
  switch (ITEMS[idx].kind) {
    case 'bow': return [m * 50, -96];
    case 'scrunchie': return [0, -50];
    case 'headband': return [0, -100];
    case 'clips': return [m * 50, -54];
    case 'flower': return [m * 76, -44];
    default: return [0, -104];
  }
}
const HEAD_SCALE = { bow: 0.74, scrunchie: 1.0, headband: 1.75, clips: 0.7, flower: 0.62, tie: 0.9 };
const TRAY_SCALE = 0.8;

function burst(x, y, n, spread, speed) {
  for (let i = 0; i < n; i++) {
    const a = rand(0, TAU), v = rand(0.3, 1) * (speed || 220);
    S.sparks.push({ x: x + rand(-spread, spread), y: y + rand(-spread, spread), vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40, life: 0, max: rand(0.6, 1.2), r: rand(5, 13) });
  }
}

function fly(idx, from, toFn, opt) {
  S.flights.push(Object.assign({ idx, from, toFn, t: 0, dur: 0.95, s0: TRAY_SCALE, s1: 0.8, r0: 0, r1: 0, arc: 140, onDone: null, x: from.x, y: from.y, s: TRAY_SCALE, r: 0 }, opt));
  Snd.whoosh();
}

// 髪飾りを頭につける
function equip(g, idx, giverTray) {
  const other = g === me ? pal : me;
  if (g.item >= 0) {
    const old = g.item, a = anchorLocal(g, old), p = g.toW(a[0], a[1]);
    const tray = trays[giverTray], sp = slotPos(tray, old);
    fly(old, p, () => sp, { dur: 0.8, s0: HEAD_SCALE[ITEMS[old].kind], s1: TRAY_SCALE, arc: 90, onDone: () => { tray.slots[old].present = true; tray.slots[old].hv = 160; Snd.back(); } });
  }
  g.item = idx;
  g.setStyle(ITEMS[idx].style);
  const a = anchorLocal(g, idx), p = g.toW(a[0], a[1]);
  burst(g.hx, g.hy - 40, 26, 70, 260);
  Snd.land();
  if (!S.woke) wake(g);
  const match = me.item >= 0 && me.item === pal.item;
  for (const h of girls) {
    const o = h === me ? pal : me;
    const target = match ? 'match' : (h.item < 0 ? 'hope' : comboExpr(h.item, o.item));
    if (h === g) setBase(h, target, 'wow', 0.9);
    else if (S.woke && S.wakeT < NOW - 0.1) setBase(h, target);
  }
  if (match) {
    after(0.6, () => {
      Snd.match();
      for (let i = 0; i < 12; i++) S.hearts.push({ x: rand(700, 900), y: rand(380, 520), vx: rand(-40, 40), vy: rand(-90, -50), life: 0, max: rand(1.8, 2.8), s: rand(18, 34), ph: rand(0, TAU) });
    });
  }
}

function wake(first) {
  S.woke = true; S.wakeT = NOW;
  Snd.wake();
  burst(800, 260, 40, 160, 200);
  for (const g of girls) if (g !== first) setBase(g, g.item < 0 ? 'hope' : 'smile', 'wow', 1.6);
  after(1.2, () => { S.birds.push({ x: 600, y: 170, v: 120, ph: 0 }); Snd.chirp(0); Snd.chirp(0.35); });
}

// わたし → 相手へ
function playerGive(slotIdx, fromPos) {
  const tray = trays[0], slot = tray.slots[slotIdx];
  S.lastAct = NOW;
  S.busy = true;
  slot.present = false;
  const sp = fromPos || slotPos(tray, slotIdx);
  me.reachHand = sp.x < me.x ? 0 : 1;
  me.reach = { x: sp.x, y: sp.y };
  Snd.pick();
  after(fromPos ? 0.05 : 0.22, () => {
    fly(slotIdx, { x: sp.x, y: sp.y }, () => { const a = anchorLocal(pal, slotIdx); return pal.toW(a[0], a[1]); },
      { s1: HEAD_SCALE[ITEMS[slotIdx].kind], r1: 0, arc: 170, onDone: () => { equip(pal, slotIdx, 0); after(1.2, palTurn); } });
    after(0.15, () => { me.reach = null; });
  });
}

// 相手 → わたしへ
function palTurn() {
  S.busy = true;
  const tray = trays[1];
  const avail = tray.slots.map((s, i) => s.present ? i : -1).filter(i => i >= 0 && i !== me.item);
  if (!avail.length) { S.busy = false; return; }
  let pick;
  if (pal.item >= 0 && avail.includes(pal.item) && Math.random() < 0.4) pick = pal.item; // おそろい
  else {
    const pool = avail.filter(i => i !== S.lastPalPick && i !== pal.item);
    const list = pool.length ? pool : avail;
    pick = list[Math.floor(Math.random() * list.length)];
  }
  S.lastPalPick = pick;
  const sp = slotPos(tray, pick);
  pal.lookAtUntil = NOW + 0.7; pal.lookPt = sp;
  after(0.35, () => {
    pal.reachHand = sp.x < pal.x ? 0 : 1;
    pal.reach = { x: sp.x, y: sp.y };
  });
  after(0.8, () => {
    tray.slots[pick].present = false;
    Snd.pick();
    fly(pick, { x: sp.x, y: sp.y }, () => { const a = anchorLocal(me, pick); return me.toW(a[0], a[1]); },
      { s1: HEAD_SCALE[ITEMS[pick].kind], arc: 170, onDone: () => { equip(me, pick, 1); after(0.7, () => { S.busy = false; S.lastAct = NOW; }); } });
    after(0.2, () => { pal.reach = null; });
  });
}

// ---- 入力 ----
function toLogical(e) {
  const r = cv.getBoundingClientRect();
  return { x: (e.clientX - r.left - OX) / SCALE, y: (e.clientY - r.top - OY) / SCALE };
}
function nearestSlot(tray, p, onlyPresent) {
  let best = -1, bd = 1e9;
  tray.slots.forEach((s, i) => {
    if (onlyPresent && !s.present) return;
    const q = slotPos(tray, i), d = dist(p.x, p.y, q.x, q.y);
    if (d < bd) { bd = d; best = i; }
  });
  return best;
}
function inTray(tray, p) { return Math.abs(p.x - tray.cx) < 200 && Math.abs(p.y - tray.cy) < 110; }
let activePointer = null;
cv.addEventListener('pointerdown', e => {
  e.preventDefault();
  Snd.init();
  if (activePointer !== null) return;
  const p = toLogical(e);
  if (inTray(trays[0], p)) {
    const i = nearestSlot(trays[0], p, true);
    if (i < 0) return;
    if (S.busy) { trays[0].slots[i].wob = 1; Snd.boop(); return; }
    activePointer = e.pointerId;
    try { cv.setPointerCapture(e.pointerId); } catch (_) {}
    S.drag = { slot: i, x: p.x, y: p.y, sx: p.x, sy: p.y, moved: false };
    trays[0].slots[i].present = false;
    me.reachHand = p.x < me.x ? 0 : 1; me.reach = { x: p.x, y: p.y };
    Snd.pick();
    return;
  }
  if (inTray(trays[1], p)) { palNope(); return; }
  for (const g of girls) {
    if (dist(p.x, p.y, g.hx, g.hy) < 140 || (Math.abs(p.x - g.x) < 150 && p.y > g.hy && p.y < TABLE_Y)) { tickle(g); return; }
  }
  if (p.x > 570 && p.x < 1030 && p.y > 50 && p.y < 470) { S.windKick = 1.5; S.birds.push({ x: 600, y: rand(140, 220), v: rand(100, 150), ph: rand(0, 6) }); Snd.chirp(0); }
});
cv.addEventListener('pointermove', e => {
  if (!S.drag || e.pointerId !== activePointer) return;
  e.preventDefault();
  const p = toLogical(e);
  S.drag.x = p.x; S.drag.y = p.y;
  if (dist(p.x, p.y, S.drag.sx, S.drag.sy) > 14) S.drag.moved = true;
  me.reach = { x: p.x, y: p.y };
});
function endDrag(e) {
  if (!S.drag || e.pointerId !== activePointer) return;
  activePointer = null;
  const d = S.drag; S.drag = null;
  playerGive(d.slot, d.moved ? { x: d.x, y: d.y } : null);
}
cv.addEventListener('pointerup', endDrag);
cv.addEventListener('pointercancel', endDrag);

function tickle(g) {
  if (!S.woke) { g.setExpr('yawn', 'sleepy', 1.6); g.kickHair(rand(-6, 6), -4); g.bv -= 100; Snd.boop(); return; }
  g.setExpr('giggle', g.base, 1.3);
  g.kickHair(rand(-10, 10), -8);
  Snd.giggle();
  burst(g.hx, g.hy - 20, 6, 60, 120);
}
function palNope() {
  pal.setExpr('nope', pal.base, 1.0);
  Snd.no();
  pal.lookAtUntil = NOW + 1.2; pal.lookPt = { x: trays[0].cx, y: trays[0].cy };
  trays[0].slots.forEach((s, i) => { if (s.present) after(i * 0.08, () => { s.hv = 230; s.glow = 1; }); });
}

// ---- 更新 ----
function update(dt) {
  NOW += dt; window.NOW = NOW;
  for (let i = S.timers.length - 1; i >= 0; i--) if (S.timers[i].at <= NOW) { const t = S.timers[i]; S.timers.splice(i, 1); t.fn(); }

  if (S.woke) {
    const k = NOW - S.wakeT;
    S.curtain = Ease.inOutSine(clamp(k / 2.0, 0, 1));
    S.light = Ease.inOutSine(clamp((k - 0.15) / 2.6, 0, 1));
  }
  S.windKick = Math.max(0, S.windKick - dt * 0.8);
  S.wind = (S.woke ? 0.35 + 0.3 * Math.sin(NOW * 0.31) * Math.sin(NOW * 0.17 + 1) : 0.08) + S.windKick;

  // はじめの60秒以内に必ず大きな変化：誰もさわらなければ、相手の子が先にリボンをくれる
  if (!S.woke && !S.busy && !S.drag && NOW > 20) palTurn();
  // ほうっておくと、相手の子が新しい髪飾りをつけてくれる
  if (S.woke && !S.busy && !S.drag && NOW - S.lastAct > 26) { S.lastAct = NOW; palTurn(); }
  // ヒント：わたしのトレイの髪飾りがぴょんと跳ねる
  if (!S.busy && !S.drag && NOW - S.lastAct > 5) {
    S.hintT -= dt;
    if (S.hintT <= 0) {
      const slots = trays[0].slots;
      for (let k = 0; k < 6; k++) { S.hintIdx = (S.hintIdx + 1) % 6; if (slots[S.hintIdx].present) break; }
      const s = slots[S.hintIdx]; if (s.present) { s.hv = 200; s.glow = 1; }
      S.hintT = 1.6;
      pal.lookAtUntil = NOW + 1.2; pal.lookPt = slotPos(trays[0], S.hintIdx);
    }
  }
  for (const tray of trays) for (const s of tray.slots) {
    s.hv -= 1500 * dt; s.hop += s.hv * dt;
    if (s.hop < 0) { s.hop = 0; s.hv = Math.abs(s.hv) > 60 ? -s.hv * 0.32 : 0; }
    s.wob = Math.max(0, s.wob - dt * 1.5); s.glow = Math.max(0, s.glow - dt * 1.2);
  }

  // 視線
  const fl = S.flights.length ? S.flights[S.flights.length - 1] : null;
  for (const g of girls) {
    const o = g === me ? pal : me;
    let la = null;
    if (fl) la = { x: fl.x, y: fl.y };
    else if (g.reach) la = g.reach;
    else if (g.lookAtUntil && NOW < g.lookAtUntil) la = g.lookPt;
    else if (g.expr === 'match') la = { x: o.hx, y: o.hy };
    else {
      const gi = girls.indexOf(g);
      if (S.woke && NOW > S.glance[gi]) {
        S.glance[gi] = NOW + rand(4, 9);
        g.lookAtUntil = NOW + rand(0.8, 1.6); g.lookPt = { x: o.hx, y: o.hy };
      }
    }
    g.lookAt = la;
    const wf = S.wind * 0.12 * (0.4 + 0.6 * Math.sin(NOW * 0.9 + g.side * 2)) * g.side;
    g.update(dt, NOW, wf);
  }

  // 飛んでいる髪飾り
  for (let i = S.flights.length - 1; i >= 0; i--) {
    const f = S.flights[i];
    f.t += dt / f.dur;
    const e = Ease.inOutCubic(Math.min(1, f.t));
    const to = f.toFn();
    const cx = (f.from.x + to.x) / 2, cy = Math.min(f.from.y, to.y) - f.arc;
    const u = 1 - e;
    f.x = u * u * f.from.x + 2 * u * e * cx + e * e * to.x;
    f.y = u * u * f.from.y + 2 * u * e * cy + e * e * to.y;
    f.s = lerp(f.s0, f.s1, e);
    f.r = Math.sin(e * Math.PI) * 0.35 * (to.x > f.from.x ? 1 : -1);
    if (Math.random() < 0.6) S.sparks.push({ x: f.x + rand(-20, 20), y: f.y + rand(-20, 20), vx: rand(-30, 30), vy: rand(-20, 40), life: 0, max: rand(0.4, 0.8), r: rand(4, 8) });
    if (f.t >= 1) { S.flights.splice(i, 1); if (f.onDone) f.onDone(); }
  }
  for (let i = S.sparks.length - 1; i >= 0; i--) {
    const p = S.sparks[i]; p.life += dt;
    p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.94; p.vy = p.vy * 0.94 + 30 * dt;
    if (p.life > p.max) S.sparks.splice(i, 1);
  }
  for (let i = S.hearts.length - 1; i >= 0; i--) {
    const h = S.hearts[i]; h.life += dt;
    h.x += (h.vx + Math.sin(NOW * 3 + h.ph) * 30) * dt; h.y += h.vy * dt;
    if (h.life > h.max) S.hearts.splice(i, 1);
  }
  for (const m of S.motes) {
    m.x += (m.vx + Math.sin(NOW * 0.3 + m.ph) * 4 + S.wind * 6) * dt; m.y += (m.vy + Math.cos(NOW * 0.23 + m.ph) * 3) * dt;
    if (m.x < 620) m.x = 1400; if (m.x > 1400) m.x = 620; if (m.y < 110) m.y = 990; if (m.y > 990) m.y = 110;
    const f = (m.y - 90) / 910, xl = lerp(650, 820, f), xr = lerp(965, 1450, f);
    m.a = lerp(m.a, (m.x > xl && m.x < xr) ? 1 : 0, dt * 2);
  }
  // 鳥
  if (S.woke) {
    S.nextBird -= dt;
    if (S.nextBird <= 0) { S.nextBird = rand(9, 16); S.birds.push({ x: 600, y: rand(130, 230), v: rand(90, 150), ph: rand(0, 6) }); if (Math.random() < 0.6) Snd.chirp(0.2); }
  }
  for (let i = S.birds.length - 1; i >= 0; i--) {
    const b = S.birds[i]; b.x += b.v * dt; b.y += Math.sin(NOW * 3 + b.ph) * 12 * dt;
    if (b.x > 1000) S.birds.splice(i, 1);
  }
}

// ---- 描画 ----
function drawTrayItems() {
  trays.forEach((tray, k) => {
    tray.slots.forEach((s, i) => {
      if (!s.present) return;
      const p = slotPos(tray, i);
      softShadow(ctx, p.x, p.y + 20, 42 - s.hop * 0.08, 10, 0.32 * (1 - Math.min(0.6, s.hop / 80)));
      if (s.glow > 0) {
        const g = ctx.createRadialGradient(p.x, p.y, 4, p.x, p.y, 60);
        g.addColorStop(0, `rgba(255,250,220,${0.45 * s.glow})`); g.addColorStop(1, 'rgba(255,250,220,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x, p.y, 60, 0, TAU); ctx.fill();
      }
      ctx.save();
      ctx.translate(p.x, p.y - s.hop);
      ctx.rotate(Math.sin(NOW * 20) * 0.15 * s.wob + (s.hop > 0 ? Math.sin(NOW * 9) * 0.06 : 0));
      ctx.scale(TRAY_SCALE, TRAY_SCALE);
      drawItem(ctx, i, NOW + i, 0);
      ctx.restore();
    });
  });
}
function drawFlying() {
  for (const f of S.flights) {
    ctx.save(); ctx.translate(f.x, f.y); ctx.rotate(f.r); ctx.scale(f.s, f.s);
    drawItem(ctx, f.idx, NOW, Math.sin(NOW * 8) * 0.5);
    ctx.restore();
  }
  if (S.drag) {
    const d = S.drag;
    softShadow(ctx, d.x, d.y + 60, 40, 10, 0.18);
    ctx.save(); ctx.translate(d.x, d.y - 10); ctx.rotate(Math.sin(NOW * 5) * 0.08); ctx.scale(0.95, 0.95);
    drawItem(ctx, d.slot, NOW, Math.sin(NOW * 6) * 0.4);
    ctx.restore();
  }
}
function drawParticles() {
  for (const p of S.sparks) {
    const f = p.life / p.max;
    sparkleShape(ctx, p.x, p.y, p.r * (1 - f * 0.5), Math.sin(f * Math.PI));
  }
  for (const h of S.hearts) {
    const f = h.life / h.max, a = Math.min(1, f * 4) * (1 - Math.max(0, f - 0.7) / 0.3);
    ctx.save(); ctx.globalAlpha = a;
    const g = ctx.createRadialGradient(h.x - h.s * 0.15, h.y - h.s * 0.2, 1, h.x, h.y, h.s * 0.7);
    g.addColorStop(0, '#ffd0dc'); g.addColorStop(0.5, '#ff6f91'); g.addColorStop(1, '#e0405f');
    ctx.fillStyle = g; heartShape(ctx, h.x, h.y, h.s); ctx.fill();
    ctx.restore();
  }
}
function render() {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#2a2230'; ctx.fillRect(0, 0, cv.width, cv.height);
  ctx.setTransform(SCALE * DPR, 0, 0, SCALE * DPR, OX * DPR, OY * DPR);
  Scene.drawWindow(ctx, NOW, S);
  Scene.blit(ctx, Scene.bg);
  Scene.drawCurtains(ctx, NOW, S);
  for (const g of girls) g.drawBack(ctx, NOW);
  for (const g of girls) g.drawHead(ctx, NOW);
  Scene.blit(ctx, Scene.fg);
  drawTrayItems();
  for (const g of girls) g.drawArms(ctx);
  drawFlying();
  Scene.drawLight(ctx, NOW, S);
  drawParticles();
}

let last = 0;
function frame(ts) {
  const dt = last ? Math.min(0.05, (ts - last) / 1000) : 1 / 60;
  last = ts;
  update(dt);
  render();
  requestAnimationFrame(frame);
}
window.addEventListener('resize', resize);
resize();
requestAnimationFrame(frame);
function debugForce(a, b) {
  if (!S.woke) wake(null);
  S.wakeT = NOW - 5;
  for (const [g, i] of [[me, a], [pal, b]]) { g.item = i; g.setStyle(ITEMS[i].style); g.puff = 0; }
  trays[0].slots.forEach((s, i) => s.present = i !== b);
  trays[1].slots.forEach((s, i) => s.present = i !== a);
  for (const g of girls) { const o = g === me ? pal : me; setBase(g, a === b ? 'match' : comboExpr(g.item, o.item)); }
  S.lastAct = NOW; S.busy = false;
}
window.__a06 = { S, me, pal, trays, playerGive, palTurn, tickle, debugForce, get now() { return NOW; } };
