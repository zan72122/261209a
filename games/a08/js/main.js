'use strict';
// ---- 入力・時間の流れ・イベント ----
const Main = {
  canvas: null, ctx: null, last: 0, pending: null, drag: null,
  plankMoves: 0, outcomes: 0, everPushed: false, autoPushed: false, fallback: false,
  leafTimer: 2, soundGate: 0,
  init() {
    this.canvas = document.getElementById('c');
    this.ctx = this.canvas.getContext('2d');
    World.init(); Leaves.init(); Render.init();
    this.resize();
    window.addEventListener('resize', () => this.resize());
    const c = this.canvas;
    c.addEventListener('pointerdown', e => this.down(e));
    c.addEventListener('pointermove', e => this.move(e));
    c.addEventListener('pointerup', e => this.up(e));
    c.addEventListener('pointercancel', e => this.up(e));
    c.addEventListener('contextmenu', e => e.preventDefault());
    document.addEventListener('gesturestart', e => e.preventDefault());
    this.last = performance.now();
    requestAnimationFrame(ts => this.loop(ts));
  },
  resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = window.innerWidth, h = window.innerHeight;
    this.canvas.width = Math.round(w * dpr); this.canvas.height = Math.round(h * dpr);
    Scene.build(w, h, dpr);
  },
  loop(ts) {
    const dt = Math.min(0.05, (ts - this.last) / 1000);
    this.last = ts;
    this.update(dt);
    Render.frame(this.ctx);
    requestAnimationFrame(t2 => this.loop(t2));
  },
  // ---- 1フレームの更新 ----
  update(dt) {
    const prevWater = World.balls.map(b => b.inWater);
    this.updatePlank(dt);
    this.updateDrag(dt);
    World.step(dt);
    Leaves.step(dt);
    Hints.update(dt);
    this.updateSparrows(dt);
    // 水に落ちた瞬間
    World.balls.forEach((b, i) => {
      if (b.inWater && !prevWater[i] && b.vy > 120) {
        const k = Math.min(1, b.vy / 900);
        World.splash(b.x, k); Snd.splash(b.vy); this.scare(b.x, 600);
      }
    });
    // イベント（音・粉・草）
    for (const ev of World.events) {
      if (ev.type === 'hit') {
        if (this.soundGate <= 0 || ev.s > 300) { Snd.bounce(ev.s, ev.m); this.soundGate = 0.03; }
        if (ev.m === 'grass' && ev.s > 250) { World.grassBits(ev.x, GY, 3 + (ev.s / 150 | 0)); World.dust(ev.x, GY, 2, 'rgba(150,130,100,A)'); }
        if (ev.m === 'wood' && ev.s > 400) World.dust(ev.x, ev.y, 2, 'rgba(210,190,160,A)');
        if (ev.s > 500) this.scare(ev.x || 0, 350);
      } else if (ev.type === 'burst') {
        this.scare(ev.x, 3000);
        World.dust(ev.x, GY, 10, 'rgba(160,120,80,A)');
      }
    }
    World.events.length = 0;
    this.soundGate -= dt;
    // 行き先に着いた回数（ヒント用）
    for (const b of World.balls) {
      if (!b.counted && b.where !== 'deck' && b.where !== 'air' && b.rest > 0.6) { b.counted = true; this.outcomes++; }
      if (b.where === 'deck') b.counted = false;
    }
    // 転がる音・風の音
    let roll = 0;
    for (const b of World.balls) {
      if (b.contact && World.t - b.contactT < 0.05 && !b.inWater) {
        const sp = Math.abs(b.vx);
        roll += Math.min(1, sp / 700) * (b.contact.m === 'wood' ? 0.4 : b.contact.m === 'grass' ? 0.12 : 0.25);
      }
    }
    Snd.update(roll, World.gust);
    // 木から葉が落ちる
    this.leafTimer -= dt;
    if (this.leafTimer <= 0) { Leaves.spawnFromTree(); this.leafTimer = U.rand(1.5, 4) / (1 + World.gust * 3); }
    this.timeline();
  },
  // 放っておいても60秒以内に大きな変化が起きるように
  timeline() {
    const t = World.t, idle = t - Hints.lastInput;
    if (!this.everPushed && !this.autoPushed && t > 13 && idle > 9 && Leaves.pileIntact) {
      const deck = World.balls.filter(b => b.where === 'deck' && !b.held).sort((a, b) => b.x - a.x);
      if (deck.length && Plank.home === 'bridge' && Plank.state === 'placed') {
        this.autoPushed = true;
        World.startGust(1.2);
        setTimeout(() => { World.push(deck[0]); }, 450);
      }
    }
    if (!this.fallback && Leaves.pileIntact && t > 44) {
      const coming = World.balls.some(b => b.x > D_LIP_R && b.vx > 60);
      if (!coming) { this.fallback = true; World.startGust(2.2); }
    }
    if (this.fallback && Leaves.pileIntact && World.gust > 0 && World.gustX > PILE_L + 60) {
      Leaves.burst(PILE_L + 80, 0.9, 1);
    }
  },
  // ---- 板 ----
  updatePlank(dt) {
    const P = Plank;
    if (P.state === 'anim') {
      const a = P.anim, u = U.clamp((World.t - a.t0) / a.dur, 0, 1), e = U.easeInOut(u);
      P.cx = U.lerp(a.from.cx, a.to.cx, e);
      P.cy = U.lerp(a.from.cy, a.to.cy, e) - Math.sin(u * Math.PI) * a.arc;
      P.ang = U.lerp(a.from.ang, a.to.ang, e);
      if (u >= 1) this.placePlank(a.home);
    } else if (P.state === 'drag') {
      const d = this.drag;
      const tx = d.wx - d.offX, ty = Math.min(d.wy - d.offY, GY - 40);
      P.cx += (tx - P.cx) * Math.min(1, dt * 18);
      P.cy += (ty - P.cy) * Math.min(1, dt * 18);
      const dB = Math.hypot(P.cx - HOMES.bridge.cx, P.cy - HOMES.bridge.cy);
      const dS = Math.hypot(P.cx - HOMES.slope.cx, P.cy - HOMES.slope.cy);
      const w = U.smooth((dB / (dB + dS + 1) - 0.3) / 0.4);
      const ta = HOMES.slope.ang * w;
      P.ang += (ta - P.ang) * Math.min(1, dt * 8);
    }
  },
  liftPlank() {
    Plank.state = 'anim'; Plank.rebuild();
    // 板の上に乗っていたものは落ちる
    for (const b of World.balls) b.rest = 0;
  },
  movePlankTo(home, arc, dur) {
    const P = Plank;
    P.anim = { from: { cx: P.cx, cy: P.cy, ang: P.ang }, to: HOMES[home], t0: World.t, dur, arc, home };
    this.liftPlank();
  },
  placePlank(home) {
    const P = Plank, H0 = HOMES[home];
    const moved = home !== P.home;
    P.home = home; P.cx = H0.cx; P.cy = H0.cy; P.ang = H0.ang; P.state = 'placed';
    P.rebuild();
    if (moved) { this.plankMoves++; P.lastMoveT = World.t; }
    Snd.plankDrop();
    const e = P.ends();
    World.dust(e.ax, home === 'bridge' ? GY : DECK_Y, 5, 'rgba(170,150,120,A)');
    World.dust(e.bx, GY, 6, 'rgba(170,150,120,A)');
    // 板の下になったボールをそっと押し出す
    for (const b of World.balls) {
      for (const s of P.segs) {
        const c = U.closest(b.x, b.y, s.ax, s.ay, s.bx, s.by);
        if (Math.hypot(b.x - c.x, b.y - c.y) < R + (s.r || 0) && b.y > c.y) { b.vy = 60; b.vx += (b.x < P.cx ? -120 : 120); }
      }
      b.rest = 0;
    }
    this.scare(P.cx, 400);
  },
  // ---- 入力 ----
  pt(e) { const w = Scene.toWorld(e.clientX, e.clientY); return { sx: e.clientX, sy: e.clientY, wx: w.x, wy: w.y, t: performance.now() }; },
  hitBall(p) {
    let best = null, bd = 1e9;
    const rad = Math.max(R * 1.9, 34 / Scene.s);
    for (const b of World.balls) {
      const d = Math.hypot(p.wx - (b.x + BOX), p.wy - (b.y + BOY));
      if (d < rad && d < bd) { bd = d; best = b; }
    }
    return best;
  },
  hitPlank(p) {
    const e = Plank.ends();
    const c = U.closest(p.wx, p.wy, e.ax + BOX, e.ay + BOY, e.bx + BOX, e.by + BOY);
    return Math.hypot(p.wx - c.x, p.wy - c.y) < Math.max(46, 30 / Scene.s);
  },
  down(e) {
    Snd.init();
    if (this.pending || this.drag) return;
    this.canvas.setPointerCapture(e.pointerId);
    const p = this.pt(e);
    Hints.touch();
    const b = this.hitBall(p);
    if (b) { this.pending = { kind: 'ball', b, p0: p, id: e.pointerId }; return; }
    if (Plank.state === 'placed' && this.hitPlank(p)) { this.pending = { kind: 'plank', p0: p, id: e.pointerId }; return; }
    this.pending = { kind: 'none', p0: p, id: e.pointerId };
  },
  move(e) {
    const pd = this.pending;
    const p = this.pt(e);
    if (this.drag && this.drag.id === e.pointerId) {
      const d = this.drag, dtm = Math.max(1, p.t - d.lt) / 1000;
      d.vx = U.lerp(d.vx, (p.wx - d.wx) / dtm, 0.4); d.vy = U.lerp(d.vy, (p.wy - d.wy) / dtm, 0.4);
      d.wx = p.wx; d.wy = p.wy; d.lt = p.t;
      Hints.touch();
      return;
    }
    if (!pd || pd.id !== e.pointerId) return;
    if (Math.hypot(p.sx - pd.p0.sx, p.sy - pd.p0.sy) < 12) return;
    if (pd.kind === 'ball') {
      const b = pd.b;
      b.held = true; b.tossT = 0; b.tossing = false;
      this.drag = { kind: 'ball', b, id: e.pointerId, wx: p.wx, wy: p.wy, lt: p.t, vx: 0, vy: 0, offX: p.wx - (b.x + BOX), offY: p.wy - (b.y + BOY) };
      this.pending = null; Snd.whoosh();
    } else if (pd.kind === 'plank') {
      Plank.state = 'drag'; Plank.rebuild();
      this.drag = { kind: 'plank', id: e.pointerId, wx: p.wx, wy: p.wy, lt: p.t, vx: 0, vy: 0, offX: p.wx - Plank.cx, offY: p.wy - Plank.cy + 30 };
      for (const b of World.balls) b.rest = 0;
      this.pending = null; Snd.plankLift();
    }
  },
  updateDrag() {
    const d = this.drag;
    if (!d || d.kind !== 'ball') return;
    const b = d.b;
    let x = U.clamp(d.wx - d.offX - BOX, POT_X + R + 2, BED_X - R - 2);
    let y = d.wy - d.offY - BOY;
    const top = surfaceBelow(x, -1e5);
    y = Math.min(y, top.y - R - 2);
    if (x < DECK_X + R && y > DECK_Y - R) { if (x < DECK_X) y = Math.min(y, DECK_Y - R - 1); }
    b.x = x; b.y = y; b.vx = d.vx; b.vy = d.vy; b.rest = 0;
  },
  up(e) {
    const p = this.pt(e);
    if (this.drag && this.drag.id === e.pointerId) {
      const d = this.drag;
      if (d.kind === 'ball') {
        const b = d.b; b.held = false;
        let vx = d.vx, vy = d.vy; const sp = Math.hypot(vx, vy);
        if (sp > 1300) { vx *= 1300 / sp; vy *= 1300 / sp; }
        if (performance.now() - d.lt > 120) { vx = 0; vy = 0; }
        b.vx = vx; b.vy = vy; b.av = vx / R;
        if (b.where === 'deck' || b.x < DECK_X) this.everPushed = true;
      } else {
        const dB = Math.hypot(Plank.cx - HOMES.bridge.cx, Plank.cy - HOMES.bridge.cy);
        const dS = Math.hypot(Plank.cx - HOMES.slope.cx, Plank.cy - HOMES.slope.cy);
        this.movePlankTo(dB < dS ? 'bridge' : 'slope', 0, 0.3);
      }
      this.drag = null;
      return;
    }
    const pd = this.pending;
    if (!pd || pd.id !== e.pointerId) return;
    this.pending = null;
    if (pd.kind === 'ball') this.tapBall(pd.b);
    else if (pd.kind === 'plank') { this.movePlankTo(Plank.home === 'bridge' ? 'slope' : 'bridge', 150, 0.8); Snd.plankLift(); }
    else this.tapGround(p);
  },
  tapBall(b) {
    if (b.where === 'deck' && b.y < DECK_Y) { World.push(b); this.everPushed = true; Snd.bounce(200, 'wood'); return; }
    if (b.inWater || b.speed() < 90 || b.rest > 0.2) World.toss(b);
  },
  tapGround(p) {
    const x = p.wx - BOX, y = p.wy - BOY;
    for (const sp of Render.sparrows) if (sp.st === 'perch' && Math.hypot(p.wx - sp.x, p.wy - sp.y) < 50) { this.scare(sp.x, 10); return; }
    if (x > D_IN_L && x < D_IN_R && y > GY - 40 && y < D_BOT) {
      World.ripples.push({ x, t0: World.t, a: 4 }); Snd.plop();
      World.splash(x, 0.05);
      for (const b of World.balls) if (b.inWater && Math.abs(b.x - x) < 120) { b.vy -= 120; b.vx += Math.sign(b.x - x) * 80; }
      return;
    }
    if (x < DECK_X && y < DECK_Y + 30) {
      const deck = World.balls.filter(b => b.where === 'deck' && Math.abs(b.x - x) < 170);
      if (deck.length) { deck.sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x)); World.push(deck[0]); this.everPushed = true; }
      return;
    }
    if (y > GY - 120 && y < GY + 40 && x > DECK_X) {
      const n = Leaves.kick(x, GY, U.rand(-80, 80), 1.2);
      World.grassBits(x, GY, 5);
      if (n) Snd.leaves(false); else Snd.bounce(120, 'grass');
    }
  },
  // ---- スズメ ----
  scare(x, range) {
    for (const sp of Render.sparrows) {
      if (sp.st !== 'perch' || Math.abs(sp.x - x) > range) continue;
      sp.st = 'fly'; sp.vx = U.rand(200, 320) * (Math.random() < 0.5 ? 1 : -1); sp.vy = -U.rand(250, 350); sp.dir = Math.sign(sp.vx);
      Snd.flap();
    }
  },
  updateSparrows(dt) {
    for (const sp of Render.sparrows) {
      if (sp.st === 'perch') {
        sp.next -= dt;
        sp.hop = Math.max(0, sp.hop - dt * 60);
        sp.look = Math.max(0, sp.look - dt);
        if (sp.next <= 0) {
          const r = Math.random();
          if (r < 0.35) { sp.hop = 8; sp.x = U.clamp(sp.x + U.rand(-14, 14), 540, 1020); }
          else if (r < 0.6) sp.dir *= -1;
          else if (r < 0.85) sp.look = 0.4;
          else Snd.chirp();
          sp.next = U.rand(0.6, 2.4);
        }
      } else if (sp.st === 'fly') {
        sp.x += sp.vx * dt; sp.y += sp.vy * dt; sp.vy -= 60 * dt;
        if (sp.y < Scene.v.y0 - 40 || sp.x < Scene.v.x0 - 40 || sp.x > Scene.v.x1 + 40) { sp.st = 'gone'; sp.back = U.rand(12, 22); }
      } else if (sp.st === 'gone') {
        sp.back -= dt;
        if (sp.back <= 0) { sp.st = 'land'; sp.tx = U.rand(560, 1000); sp.x = sp.tx + 500; sp.y = 200; sp.dir = -1; }
      } else if (sp.st === 'land') {
        sp.x += (sp.tx - sp.x) * Math.min(1, dt * 2.2); sp.y += (504 - sp.y) * Math.min(1, dt * 2.2);
        if (Math.abs(sp.x - sp.tx) < 2 && Math.abs(sp.y - 504) < 2) { sp.st = 'perch'; sp.y = 504; sp.next = 1; Snd.chirp(); }
      }
    }
  },
};
window.addEventListener('load', () => Main.init());
window.__game = { World, Plank, Leaves, Scene, Main, Hints, HOMES };
