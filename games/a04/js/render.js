'use strict';
// 描画とメインループ
(() => {
  const cvs = document.getElementById('c');
  const ctx = cvs.getContext('2d');
  let W = 0, H = 0, dpr = 1, vignette = null;

  function resize() {
    W = Math.max(200, window.innerWidth);
    H = Math.max(200, window.innerHeight);
    dpr = Math.min(2, window.devicePixelRatio || 1);
    cvs.width = Math.round(W * dpr); cvs.height = Math.round(H * dpr);
    cvs.style.width = W + 'px'; cvs.style.height = H + 'px';
    Game.layout(W, H, dpr);
    vignette = U.makeCanvas(W * dpr / 2, H * dpr / 2);
    const v = vignette.getContext('2d');
    const g = v.createRadialGradient(vignette.width / 2, vignette.height * 0.45, Math.min(vignette.width, vignette.height) * 0.35, vignette.width / 2, vignette.height / 2, Math.max(vignette.width, vignette.height) * 0.75);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(20,30,10,0.22)');
    v.fillStyle = g; v.fillRect(0, 0, vignette.width, vignette.height);
  }

  // ---------- こども ----------
  function drawKidShadow(k, L) {
    const lift = U.clamp(1 + k.jumpY / (L.s * 260), 0.4, 1);
    ctx.fillStyle = `rgba(30,25,10,${0.28 * lift})`;
    ctx.beginPath(); ctx.ellipse(k.x + 6 * L.s, k.y + 2, 62 * L.s * lift, 11 * L.s * lift, 0, 0, U.TAU); ctx.fill();
  }
  function drawKid(k, L) {
    ctx.save();
    ctx.translate(k.x, k.y + k.jumpY);
    ctx.rotate(k.lean);
    ctx.scale(1, k.squash);
    ctx.drawImage(k.cvs, -KID_OX * L.s, -KID_OY * L.s, KID_W * L.s, KID_H * L.s);
    ctx.restore();
  }
  function drawReflections(L) {
    ctx.save();
    ctx.clip(L.puddle.path);
    ctx.globalAlpha = 0.24;
    for (const k of Game.kids) {
      ctx.save();
      ctx.translate(k.x, k.y);
      ctx.scale(1, -1);
      ctx.translate(0, k.jumpY);
      ctx.rotate(-k.lean);
      ctx.scale(1, k.squash * 0.9);
      ctx.drawImage(k.cvs, -KID_OX * L.s, -KID_OY * L.s, KID_W * L.s, KID_H * L.s);
      ctx.restore();
    }
    ctx.restore();
  }

  // ---------- 水風船 ----------
  function drawBalloon(b) {
    const r = b.r * b.scale;
    const ang = Math.atan2(b.vy || -1, b.vx || 0);
    const wob = Math.sin(b.t * 30) * 0.08;
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(ang + Math.PI);
    ctx.scale(1.12 + wob, 1 - wob);
    const g = ctx.createRadialGradient(-r * 0.3, -r * 0.35, r * 0.1, 0, 0, r * 1.1);
    g.addColorStop(0, U.shade(b.col, 0.55, 0.95));
    g.addColorStop(0.5, U.shade(b.col, 0, 0.88));
    g.addColorStop(1, U.shade(b.col, -0.35, 0.92));
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.ellipse(0, 0, r, r * 0.92, 0, 0, U.TAU); ctx.fill();
    // 結び目（うしろ側）
    ctx.fillStyle = U.shade(b.col, -0.25);
    ctx.beginPath(); ctx.moveTo(r * 0.95, 0); ctx.lineTo(r * 1.25, -r * 0.16); ctx.lineTo(r * 1.25, r * 0.16); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath(); ctx.ellipse(-r * 0.35, -r * 0.4, r * 0.22, r * 0.12, -0.6, 0, U.TAU); ctx.fill();
    ctx.restore();
  }

  // ---------- ホース ----------
  function drawNozzle(x, ang, L, active) {
    const u = L.unit;
    const baseY = Game.nozzleBaseY();
    const len = u * 0.115, w = u * 0.03;
    const sy = Math.cos(ang) >= 0 ? 1 : -1;
    // にぎりの先（画面の下へ）
    const gl = len * 0.6;
    const gdx = -0.55 * gl, gdy = 0.83 * gl * sy;
    const ca = Math.cos(ang), sa = Math.sin(ang);
    const gx = x + (gdx * ca - gdy * sa), gy = baseY + (gdx * sa + gdy * ca);
    // ホース
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#2f8a2c'; ctx.lineWidth = u * 0.03;
    ctx.beginPath(); ctx.moveTo(gx, gy); ctx.quadraticCurveTo(gx, L.H + u * 0.08, gx + u * 0.15, L.H + u * 0.2); ctx.stroke();
    ctx.strokeStyle = 'rgba(190,255,170,0.35)'; ctx.lineWidth = u * 0.008; ctx.stroke();
    ctx.save();
    ctx.translate(x, baseY);
    ctx.rotate(ang);
    ctx.scale(1, sy);
    // にぎり
    const gg = ctx.createLinearGradient(-w, 0, w, 0);
    gg.addColorStop(0, '#5f9cff'); gg.addColorStop(1, '#1d4fa8');
    ctx.fillStyle = gg;
    ctx.beginPath();
    ctx.moveTo(-w * 0.55, -w * 0.1);
    ctx.lineTo(w * 0.45, w * 0.2);
    ctx.lineTo(gdx + w * 0.5, gdy + w * 0.1);
    ctx.quadraticCurveTo(gdx, gdy + w * 0.45, gdx - w * 0.5, gdy - w * 0.1);
    ctx.closePath(); ctx.fill();
    // 引き金
    ctx.strokeStyle = '#ffcc1f'; ctx.lineWidth = w * 0.28;
    ctx.beginPath(); ctx.moveTo(len * 0.22, w * 0.45); ctx.quadraticCurveTo(len * 0.12, w * 1.4, gdx * 0.25 + w * 0.6, gdy * 0.5); ctx.stroke();
    // 筒
    const g = ctx.createLinearGradient(0, -w / 2, 0, w / 2);
    g.addColorStop(0, '#8fbcff'); g.addColorStop(0.45, '#2b6fd6'); g.addColorStop(1, '#173a7a');
    ctx.fillStyle = g;
    ctx.beginPath(); U.roundRect(ctx, -w * 0.7, -w / 2, len * 0.82 + w * 0.7, w, w * 0.45); ctx.fill();
    // 先の黄色いヘッド
    const hg = ctx.createLinearGradient(0, -w * 0.7, 0, w * 0.7);
    hg.addColorStop(0, '#fff07a'); hg.addColorStop(0.5, '#ffc21a'); hg.addColorStop(1, '#b88600');
    ctx.fillStyle = hg;
    ctx.beginPath(); U.roundRect(ctx, len * 0.74, -w * 0.68, len * 0.26, w * 1.36, w * 0.3); ctx.fill();
    ctx.fillStyle = '#6b5200';
    ctx.beginPath(); ctx.ellipse(len, 0, w * 0.12, w * 0.4, 0, 0, U.TAU); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.4)';
    ctx.fillRect(-w * 0.3, -w * 0.36, len * 0.95, w * 0.14);
    if (!active) {
      const dropPh = (Game.time * 0.9) % 1;
      if (dropPh < 0.7) {
        ctx.fillStyle = 'rgba(200,230,255,0.9)';
        ctx.beginPath(); ctx.arc(len + w * 0.15, w * 0.45 * sy + dropPh * w * 0.5 * sy, w * 0.18 * (0.4 + dropPh), 0, U.TAU); ctx.fill();
      }
    }
    ctx.restore();
  }

  function drawHoseStream(h, L) {
    if (h.parts.length < 1) return;
    const rainbowMode = Game.state === 'finale';
    ctx.save();
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    if (h.parts.length > 1) {
      ctx.beginPath();
      // 先頭（ノズル側）から順に
      for (let i = h.parts.length - 1; i >= 0; i--) {
        const p = h.parts[i];
        if (i === h.parts.length - 1) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
      }
      ctx.strokeStyle = 'rgba(70,120,170,0.18)';
      ctx.lineWidth = L.unit * 0.026;
      ctx.stroke();
      ctx.strokeStyle = rainbowMode ? U.hsl((Game.time * 200) % 360, 90, 75, 0.55) : 'rgba(225,243,255,0.6)';
      ctx.lineWidth = L.unit * 0.018;
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.75)';
      ctx.lineWidth = L.unit * 0.005;
      ctx.stroke();
    }
    for (const p of h.parts) {
      const img = rainbowMode ? FX.spr.rainbow[((p.hue / 30) | 0) % 12] : FX.spr.water;
      ctx.drawImage(img, p.x - p.r, p.y - p.r, p.r * 2, p.r * 2);
    }
    ctx.restore();
  }

  // ---------- バケツの水風船・スプリンクラー ----------
  function drawBucket(L, t) {
    const u = L.unit;
    const x = L.W * 0.1, y = L.H - u * 0.015, s = u * 0.15;
    ctx.fillStyle = 'rgba(20,40,10,0.3)';
    ctx.beginPath(); ctx.ellipse(x + s * 0.05, y, s * 0.55, s * 0.1, 0, 0, U.TAU); ctx.fill();
    // 風船
    const cols = ['#ff4d6d', '#ffd23a', '#3fa9f5', '#7bd389', '#c77dff'];
    cols.forEach((c, i) => {
      const bx = x + (i - 2) * s * 0.17 + Math.sin(t * 2 + i) * s * 0.01;
      const by = y - s * 0.62 - (i % 2) * s * 0.08 + Math.sin(t * 2.6 + i * 2) * s * 0.012;
      const r = s * 0.15;
      const g = ctx.createRadialGradient(bx - r * 0.3, by - r * 0.35, r * 0.1, bx, by, r);
      g.addColorStop(0, U.shade(c, 0.5)); g.addColorStop(0.6, c); g.addColorStop(1, U.shade(c, -0.3));
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.ellipse(bx, by, r, r * 1.08, 0, 0, U.TAU); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.6)';
      ctx.beginPath(); ctx.ellipse(bx - r * 0.35, by - r * 0.4, r * 0.2, r * 0.12, -0.6, 0, U.TAU); ctx.fill();
    });
    // バケツ
    const g = ctx.createLinearGradient(x - s * 0.5, 0, x + s * 0.5, 0);
    g.addColorStop(0, '#5fd0ff'); g.addColorStop(0.4, '#1f9be0'); g.addColorStop(1, '#0d5e96');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x - s * 0.5, y - s * 0.62); ctx.lineTo(x + s * 0.5, y - s * 0.62);
    ctx.lineTo(x + s * 0.4, y); ctx.lineTo(x - s * 0.4, y); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#6fd8ff';
    ctx.beginPath(); U.roundRect(ctx, x - s * 0.54, y - s * 0.66, s * 1.08, s * 0.08, s * 0.03); ctx.fill();
    ctx.strokeStyle = 'rgba(0,60,110,0.35)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(x - s * 0.46, y - s * 0.4); ctx.lineTo(x + s * 0.46, y - s * 0.4); ctx.stroke();
    // 取っ手
    ctx.strokeStyle = '#d8dde2'; ctx.lineWidth = s * 0.03;
    ctx.beginPath(); ctx.arc(x, y - s * 0.62, s * 0.5, Math.PI * 1.1, Math.PI * 1.9, false); ctx.stroke();
  }

  function drawSprinkler(L) {
    const u = L.unit, sp = L.sprinkler;
    const s = u * 0.09;
    ctx.fillStyle = 'rgba(20,40,10,0.3)';
    ctx.beginPath(); ctx.ellipse(sp.x, sp.y + s * 0.12, s * 0.8, s * 0.13, 0, 0, U.TAU); ctx.fill();
    // 台
    const g = ctx.createLinearGradient(0, sp.y - s * 0.2, 0, sp.y + s * 0.1);
    g.addColorStop(0, '#ffe066'); g.addColorStop(1, '#d9a400');
    ctx.fillStyle = g;
    ctx.beginPath(); U.roundRect(ctx, sp.x - s * 0.75, sp.y - s * 0.08, s * 1.5, s * 0.18, s * 0.06); ctx.fill();
    ctx.fillStyle = '#9aa3ab';
    ctx.fillRect(sp.x - s * 0.62, sp.y - s * 0.3, s * 0.08, s * 0.24);
    ctx.fillRect(sp.x + s * 0.54, sp.y - s * 0.3, s * 0.08, s * 0.24);
    // 首ふりパイプ
    ctx.save();
    ctx.translate(sp.x, sp.y - s * 0.3);
    const c = Math.cos(Game.sprAng);
    const tg = ctx.createLinearGradient(0, -s * 0.1 * Math.abs(c) - 2, 0, s * 0.1);
    tg.addColorStop(0, '#e9eef2'); tg.addColorStop(1, '#7b8791');
    ctx.fillStyle = tg;
    ctx.beginPath(); U.roundRect(ctx, -s * 0.58, -s * 0.07, s * 1.16, s * 0.14, s * 0.07); ctx.fill();
    ctx.fillStyle = '#4a5660';
    for (let i = -4; i <= 4; i++) {
      ctx.beginPath(); ctx.arc(i * s * 0.12, -s * 0.03 * Math.sign(Game.sprAng || 1) * Math.abs(Math.sin(Game.sprAng)), s * 0.018, 0, U.TAU); ctx.fill();
    }
    ctx.restore();
    // ホース
    ctx.strokeStyle = '#2f8a2c'; ctx.lineWidth = u * 0.016; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(sp.x + s * 0.75, sp.y + s * 0.02);
    ctx.bezierCurveTo(sp.x + s * 2, sp.y + s * 0.3, sp.x + s * 3, sp.y - s * 0.1, L.W + 10, sp.y + s * 0.5);
    ctx.stroke();
  }

  // ---------- ヒントの手 ----------
  function drawHint(L) {
    const hn = Game.hint;
    if (!hn) return;
    const u = L.unit;
    const [tx, ty] = hn.kid.toScreen(hn.lx, hn.ly);
    const t = hn.t;
    const move = U.easeInOut(t / 0.9);
    const x = U.lerp(tx + u * 0.15, tx + u * 0.02, move), y = U.lerp(L.H + u * 0.1, ty + u * 0.03, move);
    const press = t > 0.85 && t < 1.15 ? Math.sin(((t - 0.85) / 0.3) * Math.PI) : 0;
    let a = Math.min(1, t / 0.3) * (t > 1.7 ? Math.max(0, 1 - (t - 1.7) / 0.5) : 1);
    if (hn.fade) a *= Math.max(0, 1 - (hn.fadeT || 0) / 0.3);
    if (a <= 0) return;
    ctx.save();
    ctx.globalAlpha = a * 0.92;
    if (press > 0) {
      ctx.strokeStyle = `rgba(255,255,255,${0.8 * press})`;
      ctx.lineWidth = u * 0.008;
      ctx.beginPath(); ctx.arc(tx, ty, u * (0.02 + 0.04 * (1 - press)), 0, U.TAU); ctx.stroke();
    }
    ctx.translate(x, y);
    ctx.rotate(-0.35);
    const s = u * 0.11 * (1 - press * 0.08);
    ctx.shadowColor = 'rgba(0,0,0,0.3)'; ctx.shadowBlur = u * 0.02; ctx.shadowOffsetY = u * 0.008;
    ctx.fillStyle = '#ffffff';
    // 人さし指
    ctx.beginPath(); U.roundRect(ctx, -s * 0.12, -s * 0.05, s * 0.24, s * 0.62, s * 0.12); ctx.fill();
    // にぎった指
    ctx.beginPath(); U.roundRect(ctx, -s * 0.16, s * 0.35, s * 0.62, s * 0.55, s * 0.2); ctx.fill();
    // 親指
    ctx.beginPath(); ctx.ellipse(-s * 0.18, s * 0.55, s * 0.1, s * 0.2, 0.5, 0, U.TAU); ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = 'rgba(150,160,175,0.6)'; ctx.lineWidth = Math.max(1, s * 0.02);
    for (let i = 1; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(s * (0.1 + i * 0.11), s * 0.42); ctx.lineTo(s * (0.1 + i * 0.11), s * 0.6); ctx.stroke(); }
    ctx.restore();
  }

  function drawScreenSplats() {
    for (const sp of Game.screenSplats) {
      if (sp.life < 0) continue;
      const a = sp.life < 0.06 ? sp.life / 0.06 : Math.max(0, 1 - (sp.life - sp.max * 0.5) / (sp.max * 0.5));
      ctx.save();
      ctx.globalAlpha = Math.min(1, a) * 0.85;
      const rnd = U.seeded(sp.sd | 0);
      ctx.fillStyle = 'rgba(92,60,32,0.85)';
      U.blobPath(ctx, sp.x, sp.y, sp.r, 11, 0.35, rnd); ctx.fill();
      for (let i = 0; i < 6; i++) {
        const an = rnd() * U.TAU, d = sp.r * (1.2 + rnd() * 0.6);
        ctx.beginPath(); ctx.arc(sp.x + Math.cos(an) * d, sp.y + Math.sin(an) * d, sp.r * (0.08 + rnd() * 0.14), 0, U.TAU); ctx.fill();
      }
      ctx.fillStyle = 'rgba(255,240,220,0.35)';
      ctx.beginPath(); ctx.ellipse(sp.x - sp.r * 0.3, sp.y - sp.r * 0.35, sp.r * 0.25, sp.r * 0.12, -0.5, 0, U.TAU); ctx.fill();
      ctx.restore();
    }
  }

  // ---------- 1コマ ----------
  function frame(t) {
    const L = Game.L;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const sh = Game.shake * L.unit * 0.012;
    ctx.translate((Math.random() - 0.5) * sh, (Math.random() - 0.5) * sh);

    BG.drawSky(ctx, t, Game.rainbow);
    BG.drawLand(ctx, t);
    if (Game.rainbow > 0.001) {
      const cy = L.horizonY + L.H * 0.3;
      ctx.save();
      ctx.beginPath(); ctx.rect(0, 0, L.W, L.horizonY); ctx.clip();
      BG.drawRainbow(ctx, Game.rainbow * 0.85, L.W * 0.5, cy, Math.max(L.W * 0.46, cy - L.H * 0.04));
      ctx.restore();
    }
    FX.drawDecals(ctx);
    BG.drawPuddleShine(ctx, t);

    for (const k of Game.kids) k.render();
    drawReflections(L);
    FX.drawRipples(ctx);
    for (const k of Game.kids) drawKidShadow(k, L);
    const order = [...Game.kids].sort((a, b) => a.y - b.y);
    for (const k of order) drawKid(k, L);

    drawSprinkler(L);
    drawBucket(L, t);
    FX.draw(ctx);
    for (const b of Game.balloons) drawBalloon(b);
    const hoses = [...Game.hoses.values(), ...Game.oldHoses];
    for (const h of hoses) drawHoseStream(h, L);
    const activeHoses = [...Game.hoses.values()].filter((h) => h.mode === 'hose');
    if (activeHoses.length) for (const h of activeHoses) drawNozzle(h.nx, Game.nozzleTip(h).ang, L, true);
    else drawNozzle(Game.restNozzle.x, -Math.PI / 2 + Game.restNozzle.ang, L, false);

    BG.drawFront(ctx, t);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(vignette, 0, 0, cvs.width, cvs.height);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // フィナーレの光
    if (Game.rainbow > 0) {
      const g = ctx.createRadialGradient(L.W * 0.5, L.sprinkler.y, 0, L.W * 0.5, L.sprinkler.y, L.H);
      g.addColorStop(0, `rgba(255,250,220,${0.12 * Game.rainbow})`); g.addColorStop(1, 'rgba(255,250,220,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, L.W, L.H);
    }
    drawHint(L);
    drawScreenSplats();
  }

  // ---------- 入力 ----------
  function pos(e) { const r = cvs.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
  cvs.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    try { cvs.setPointerCapture(e.pointerId); } catch (_) {}
    const [x, y] = pos(e); Game.pointerDown(e.pointerId, x, y);
  });
  cvs.addEventListener('pointermove', (e) => { e.preventDefault(); const [x, y] = pos(e); Game.pointerMove(e.pointerId, x, y); });
  const up = (e) => { e.preventDefault(); const [x, y] = pos(e); Game.pointerUp(e.pointerId, x, y); };
  cvs.addEventListener('pointerup', up);
  cvs.addEventListener('pointercancel', up);
  ['contextmenu', 'selectstart', 'gesturestart', 'dblclick'].forEach((ev) => document.addEventListener(ev, (e) => e.preventDefault()));
  document.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });

  // ---------- ループ ----------
  let last = performance.now();
  let timeScale = 1;
  function loop(now) {
    let dt = (now - last) / 1000;
    last = now;
    if (dt > 0.1) dt = 0.1;
    if (dt < 0) dt = 0;
    dt *= timeScale;
    Game.update(dt);
    frame(Game.time);
    requestAnimationFrame(loop);
  }

  Game.init();
  resize();
  window.addEventListener('resize', () => { clearTimeout(resize._t); resize._t = setTimeout(resize, 120); });
  // はじめのワクワクぴょんぴょん
  Game.kids.forEach((k, i) => { k.hop(18, 0.4, 0.6 + i * 0.15); k.hop(22, 0.42, 1.6 + i * 0.12); });
  requestAnimationFrame(loop);

  // スクリーンショット・検証用
  window.__a04 = {
    Game,
    setTimeScale(s) { timeScale = s; },
    step(sec) { const n = Math.round(sec * 60); for (let i = 0; i < n; i++) Game.update(1 / 60); frame(Game.time); },
  };
})();
