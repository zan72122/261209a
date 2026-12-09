'use strict';
// ---- ゲームの進行・入力・ループ ----
const Game = {
  elapsed: 0, lastInput: 0, releaseT: -9, downT: -9, firstClean: false, changeT: -1, sunriseSent: false,
  input: { down: false, x: 800, y: 700, id: null },
  hint: { t: 0, alpha: 0, x: 800, y: 900, press: 0, spraying: false },
  arriveWait: 0, allCleanT: 0, celebrated: false, order: 1,
};

const canvas = document.getElementById('c');
const ctx = canvas.getContext('2d');

const HOMES = [[300, 570], [548, 580], [410, 558], [664, 572]];

function layoutSpots() {
  const a = Math.max(G.vx0, 0) + 230, b = Math.min(G.vx1, 1600) - 230;
  const slots = [0, 1, 2, 3].map((i) => U.lerp(a, b, i / 3));
  const map = [1, 2, 0, 3];
  G.kids.forEach((k, i) => {
    k.spotX = slots[map[i]]; k.spotY = 880;
    if (k.state === 'dirty' || k.state === 'clean') k.x = k.spotX;
  });
}

function resize() {
  G.dpr = Math.min(2, window.devicePixelRatio || 1);
  G.W = Math.max(1, window.innerWidth); G.H = Math.max(1, window.innerHeight);
  canvas.width = Math.round(G.W * G.dpr); canvas.height = Math.round(G.H * G.dpr);
  canvas.style.width = G.W + 'px'; canvas.style.height = G.H + 'px';
  G.s = Math.min(G.W / 1600, G.H / 1000);
  if (G.W / G.H < 1.35) G.s = Math.min(G.W / 1120, G.H / 1000);
  G.ox = (G.W - 1600 * G.s) / 2; G.oy = (G.H - 1000 * G.s) / 2;
  if (G.oy > 0) G.oy *= 1.25; // 縦長なら空を少し広く
  G.vx0 = -G.ox / G.s; G.vx1 = (G.W - G.ox) / G.s;
  G.vy0 = -G.oy / G.s; G.vy1 = (G.H - G.oy) / G.s;
  Scene.build(); FX.init();
  layoutSpots();
}

function setup() {
  W.init(); Wet.init();
  for (let i = 0; i < 4; i++) {
    const k = new Kid(i);
    [k.homeX, k.homeY] = HOMES[i];
    k.x = k.homeX; k.y = k.homeY; k.sink = 70;
    G.kids.push(k);
  }
  resize();
  const k0 = G.kids[0];
  k0.state = 'dirty'; k0.x = k0.spotX; k0.y = k0.spotY; k0.sink = 0;
  for (const k of G.kids) k.S = G.depthScale(k.y);
}

// ---- 入力 ----
function setPos(e) {
  const r = canvas.getBoundingClientRect();
  const [x, y] = G.toWorld(e.clientX - r.left, e.clientY - r.top);
  Game.input.x = x; Game.input.y = y;
}
canvas.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  SFX.init();
  if (canvas.setPointerCapture) { try { canvas.setPointerCapture(e.pointerId); } catch (_) { /* noop */ } }
  Game.input.down = true; Game.input.id = e.pointerId;
  setPos(e);
  Game.lastInput = Game.elapsed; Game.downT = Game.elapsed;
});
canvas.addEventListener('pointermove', (e) => {
  if (Game.input.down && e.pointerId === Game.input.id) { setPos(e); Game.lastInput = Game.elapsed; }
});
const up = (e) => {
  if (e.pointerId !== Game.input.id) return;
  Game.input.down = false; Game.releaseT = Game.elapsed; Game.lastInput = Game.elapsed;
};
canvas.addEventListener('pointerup', up);
canvas.addEventListener('pointercancel', up);
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
document.addEventListener('gesturestart', (e) => e.preventDefault());
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { Game.input.down = false; SFX.setSpray(0, 0); }
});
window.addEventListener('resize', resize);

// ---- 進行 ----
Game.onKidClean = function (k) {
  Game.arriveWait = 1.8;
  Game.celebrated = false;
  if (!Game.firstClean) {
    Game.firstClean = true;
    Game.changeT = Game.elapsed;
    G.changed = true;
    W.fountainT = 2.4;
    Game.arriveWait = 5.0;
  }
};

function celebrate() {
  G.kids.forEach((k, i) => {
    k.jv = 520 + i * 20; k.armsUp = 1;
    W.sparkleBurst(k, 26);
  });
  SFX.sparkle(true);
}

function updateFlow(dt) {
  const kids = G.kids;
  const active = kids.some((k) => k.state === 'arrive' || k.state === 'dirty');
  if (active) { Game.allCleanT = 0; return; }
  Game.arriveWait -= dt;
  if (kids.every((k) => k.state === 'clean')) {
    Game.allCleanT += dt;
    if (!Game.celebrated && Game.allCleanT > 1.0) { Game.celebrated = true; celebrate(); }
    if (Game.allCleanT > 10) {
      kids.forEach((k, i) => k.setState('leave', i * 0.6));
      Game.arriveWait = 7; Game.order = 0; Game.allCleanT = 0;
    }
    return;
  }
  if (Game.arriveWait <= 0) {
    for (let n = 0; n < 4; n++) {
      const k = kids[(Game.order + n) % 4];
      if (k.state === 'play' && k.sink > 50) {
        k.setState('arrive');
        Game.order = (k.id + 1) % 4;
        break;
      }
    }
  }
}

function updateChange() {
  if (Game.changeT < 0) return;
  const ct = Game.elapsed - Game.changeT;
  const p = U.ease((ct - 0.5) / 2.8);
  G.sun = p;
  G.sunEdge = U.lerp(1500, -520, p);
  if (ct > 0.5 && !Game.sunriseSent) { Game.sunriseSent = true; SFX.sunrise(); }
  const look = ct > 1.0 && ct < 5.5 ? 1 : 0;
  G.lookUp = U.approach(G.lookUp, look, 3, G.dt);
}

function updateHint(dt) {
  const h = Game.hint;
  const dirty = G.kids.find((k) => k.state === 'dirty');
  const idle = Game.elapsed - Game.lastInput;
  const need = dirty && !Game.input.down && W.fountainT <= 0 && idle > (Game.firstClean ? 9 : 4);
  h.alpha = U.approach(h.alpha, need ? 1 : 0, need ? 3 : 10, dt);
  h.spraying = false;
  if (!need) { h.t = 0; h.press = 0; return; }
  h.t += dt;
  const p = h.t % 3.6;
  const sx = W.sh.hx + 30, sy = W.restY() - 30;
  const [kx, ky] = dirty.toWorld(0, -95);
  if (p < 1.0) {
    const e = U.ease(p / 1.0);
    h.x = U.lerp(sx, kx, e); h.y = U.lerp(sy, ky, e) - Math.sin(e * Math.PI) * 60; h.press = 0;
  } else if (p < 2.9) {
    h.press = 1;
    h.x = kx + Math.sin((p - 1) * 2.2) * 18 * dirty.S;
    h.y = ky + Math.sin((p - 1) * 4.4) * 70 * dirty.S - 30 * dirty.S;
    h.spraying = true;
  } else {
    h.press = 0; h.y -= dt * 40;
  }
}

function update(dt) {
  const inp = Game.input;
  const h = Game.hint;
  updateHint(dt);
  const tapHold = !inp.down && Game.elapsed - Game.releaseT < 0.3 && Game.releaseT - Game.downT < 0.3;
  if (inp.down || tapHold) {
    W.sh.on = true;
    W.sh.tx = inp.x; W.sh.ty = Math.min(inp.y, W.restY() - 130);
    W.sh.power = 1;
  } else if (h.spraying) {
    W.sh.on = true;
    W.sh.tx = h.x; W.sh.ty = h.y;
    W.sh.power = Game.firstClean ? 0.2 : (Game.elapsed > 28 ? 1.2 : 0.12);
  } else {
    W.sh.on = false;
  }
  updateChange();
  for (const k of G.kids) k.update(dt);
  updateFlow(dt);
  W.update(dt);
  Wet.update(dt);
  SFX.update(dt);
}

function drawHint(c) {
  const h = Game.hint;
  if (h.alpha < 0.02) return;
  c.save();
  c.globalAlpha = h.alpha * 0.9;
  if (h.press) {
    const r = 14 + ((G.t * 50) % 26);
    c.strokeStyle = `rgba(255,255,255,${0.7 * (1 - (r - 14) / 26)})`;
    c.lineWidth = 3;
    c.beginPath(); c.arc(h.x, h.y, r, 0, Math.PI * 2); c.stroke();
  }
  c.translate(h.x, h.y); c.rotate(-0.38);
  const sc = h.press ? 0.94 : 1; c.scale(sc, sc);
  c.fillStyle = 'rgba(30,30,40,0.18)';
  c.beginPath(); c.ellipse(10, 70, 30, 40, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = 'rgba(255,248,240,0.95)';
  c.strokeStyle = 'rgba(90,80,80,0.55)'; c.lineWidth = 2.5;
  c.beginPath();
  c.moveTo(-8, 6); c.arc(0, 6, 8, Math.PI, 0); c.lineTo(8, 46);
  c.quadraticCurveTo(14, 38, 20, 44); c.quadraticCurveTo(26, 38, 32, 46); c.quadraticCurveTo(38, 42, 42, 52);
  c.lineTo(42, 84); c.quadraticCurveTo(40, 104, 18, 106); c.lineTo(2, 106);
  c.quadraticCurveTo(-14, 100, -18, 80); c.lineTo(-24, 58); c.quadraticCurveTo(-26, 48, -16, 50); c.lineTo(-8, 62);
  c.closePath(); c.fill(); c.stroke();
  c.restore();
}

function render() {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  G.worldTransform(ctx);
  Scene.drawSky(ctx);
  Scene.drawClouds(ctx, G.dt);
  Scene.drawFar(ctx);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(Scene.bg, 0, 0);
  G.worldTransform(ctx);
  Wet.draw(ctx);
  W.drawGround(ctx);
  FX.drawRainbow(ctx, W.mist);
  G.worldTransform(ctx);
  const sorted = G.kids.slice().sort((a, b) => a.y - b.y);
  const inBox = (k) => k.y < Scene.SB.fy + 2;
  for (const k of sorted) if (inBox(k)) { k.drawShadow(ctx); k.draw(ctx); }
  Scene.drawSandboxFront(ctx);
  W.drawHose(ctx);
  for (const k of sorted) if (!inBox(k)) k.drawShadow(ctx);
  for (const k of sorted) if (!inBox(k)) k.draw(ctx);
  W.drawAir(ctx);
  W.drawShower(ctx);
  FX.drawButterfly(ctx);
  FX.drawLight(ctx);
  W.drawSparks(ctx);
  drawHint(ctx);
}

let last = 0;
function frame(now) {
  const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016);
  last = now;
  G.t += dt; G.dt = dt; Game.elapsed += dt;
  update(dt);
  render();
  requestAnimationFrame(frame);
}

setup();
requestAnimationFrame(frame);
window.__game = { G, W, Game, Scene, FX, SFX };
