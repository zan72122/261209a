'use strict';
// ---- 背景：空・雲・遠景・木・公園の地面・砂場・洗い場 ----
const Scene = {
  R: 1, clouds: [], trees: [], treeSprites: [], cloudSprites: [], deckSprites: [],
  far: null, bg: null, bgCtx: null, built: false,
};

Scene.sprite = function (ww, wh, fn) {
  const R = Scene.R;
  const [c, x] = U.canvas(ww * R, wh * R);
  x.scale(R, R);
  fn(x, ww, wh);
  return { c, w: ww, h: wh };
};

// ふわふわの雲
Scene.makeCloud = function (w, h, seed, top, bottom, n) {
  const rnd = U.mulberry32(seed);
  return Scene.sprite(w, h, (x) => {
    for (let i = 0; i < n; i++) {
      const u = rnd();
      const cx = w * (0.15 + 0.7 * u);
      const mid = 1 - Math.abs(u - 0.5) * 2;
      const r = h * (0.18 + 0.22 * mid + 0.08 * rnd());
      const cy = h * 0.72 - r * (0.35 + 0.5 * mid * rnd());
      const g = x.createRadialGradient(cx - r * 0.2, cy - r * 0.3, r * 0.1, cx, cy, r);
      g.addColorStop(0, U.rgba(top, 0.95));
      g.addColorStop(0.6, U.rgba(top, 0.75));
      g.addColorStop(1, U.rgba(top, 0));
      x.fillStyle = g;
      x.beginPath(); x.arc(cx, cy, r, 0, Math.PI * 2); x.fill();
    }
    x.globalCompositeOperation = 'source-atop';
    const sh = x.createLinearGradient(0, h * 0.35, 0, h);
    sh.addColorStop(0, U.rgba(bottom, 0));
    sh.addColorStop(1, U.rgba(bottom, 0.75));
    x.fillStyle = sh; x.fillRect(0, 0, w, h);
  });
};

Scene.makeTree = function (seed, kind) {
  const rnd = U.mulberry32(seed);
  const w = 320, h = 360;
  return Scene.sprite(w, h, (x) => {
    const bx = w / 2, by = h - 8;
    // 幹と枝
    x.lineCap = 'round';
    const trunk = x.createLinearGradient(bx - 14, 0, bx + 14, 0);
    trunk.addColorStop(0, '#7a6450'); trunk.addColorStop(0.5, '#5d4a3a'); trunk.addColorStop(1, '#3c3027');
    x.strokeStyle = trunk;
    x.lineWidth = 22; x.beginPath(); x.moveTo(bx, by); x.quadraticCurveTo(bx - 6, by - 90, bx + 2, by - 170); x.stroke();
    x.lineWidth = 9;
    for (let i = 0; i < 4; i++) {
      const sy = by - 110 - i * 25, dir = i % 2 ? 1 : -1;
      x.beginPath(); x.moveTo(bx, sy); x.quadraticCurveTo(bx + dir * 40, sy - 30, bx + dir * (70 + rnd() * 30), sy - 70); x.stroke();
    }
    // 葉のかたまり
    const greens = kind === 1
      ? [[86, 128, 62], [110, 154, 74], [64, 104, 52], [138, 176, 90]]
      : [[72, 118, 66], [96, 144, 76], [52, 92, 54], [124, 166, 86]];
    const cx = bx, cy = by - 220;
    const blobs = [];
    for (let i = 0; i < 46; i++) {
      const a = rnd() * Math.PI * 2, d = Math.sqrt(rnd());
      blobs.push([cx + Math.cos(a) * d * 120, cy + Math.sin(a) * d * 100 - 10, 30 + rnd() * 32]);
    }
    blobs.sort((p, q) => q[1] - p[1]);
    // 奥の暗い層
    for (const [px, py, r] of blobs) {
      x.fillStyle = U.rgba(greens[2], 1, 0.8);
      x.beginPath(); x.arc(px + 6, py + 8, r, 0, Math.PI * 2); x.fill();
    }
    for (const [px, py, r] of blobs) {
      const hi = U.clamp(1 - (py - (cy - 110)) / 230, 0, 1);
      const base = U.mix(greens[2], greens[3], hi * 0.8 + rnd() * 0.2);
      const g = x.createRadialGradient(px - r * 0.35, py - r * 0.4, r * 0.1, px, py, r);
      g.addColorStop(0, U.rgba(base, 1, 1.15));
      g.addColorStop(0.7, U.rgba(base, 1, 0.95));
      g.addColorStop(1, U.rgba(base, 1, 0.72));
      x.fillStyle = g;
      x.beginPath(); x.arc(px, py, r, 0, Math.PI * 2); x.fill();
    }
    // 葉のざらつき
    for (let i = 0; i < 900; i++) {
      const a = rnd() * Math.PI * 2, d = Math.sqrt(rnd());
      const px = cx + Math.cos(a) * d * 145, py = cy + Math.sin(a) * d * 120;
      const lightness = rnd();
      x.fillStyle = lightness > 0.5 ? 'rgba(200,230,150,0.18)' : 'rgba(20,45,25,0.22)';
      x.fillRect(px, py, 2.5, 2.5);
    }
  });
};

Scene.makeFar = function () {
  const rnd = U.mulberry32(77);
  return Scene.sprite(3200, 260, (x, w, h) => {
    const ox = 800; // スプライト内でのワールドx=0の位置
    const blocks = [
      [-640, 70, 360], [-220, 40, 300], [150, 100, 260], [560, 60, 420], [1030, 90, 300], [1380, 50, 380], [1800, 80, 320], [2150, 60, 300],
    ];
    for (const [bx, top, bw] of blocks) {
      const X = bx + ox, Y = top, bh = h - top;
      const base = U.pick([[214, 210, 200], [206, 200, 190], [220, 216, 206]]);
      const g = x.createLinearGradient(X, 0, X + bw, 0);
      g.addColorStop(0, U.rgba(base, 1, 1.04)); g.addColorStop(1, U.rgba(base, 1, 0.9));
      x.fillStyle = g; x.fillRect(X, Y, bw, bh);
      x.fillStyle = 'rgba(120,120,125,0.35)'; x.fillRect(X, Y, bw, 4);
      // 窓とベランダ
      for (let fy = Y + 16; fy < h - 10; fy += 22) {
        x.fillStyle = 'rgba(150,150,150,0.45)'; x.fillRect(X + 4, fy + 12, bw - 8, 2);
        for (let fx = X + 10; fx < X + bw - 18; fx += 26) {
          x.fillStyle = rnd() > 0.2 ? 'rgba(120,135,150,0.55)' : 'rgba(230,226,200,0.6)';
          x.fillRect(fx, fy, 14, 10);
        }
      }
    }
    // かすみ
    const haze = x.createLinearGradient(0, 0, 0, h);
    haze.addColorStop(0, 'rgba(210,220,230,0.55)'); haze.addColorStop(1, 'rgba(215,222,228,0.35)');
    x.fillStyle = haze; x.fillRect(0, 0, w, h);
  });
};

Scene.build = function () {
  Scene.R = U.clamp(G.s * G.dpr, 0.5, 2);
  if (!Scene.built) {
    Scene.cloudSeeds = [11, 23, 37, 41, 59];
    Scene.clouds = [];
    for (let i = 0; i < 6; i++) {
      Scene.clouds.push({ x: -300 + i * 380 + Math.random() * 120, y: 70 + Math.random() * 140, sc: U.rand(0.7, 1.15), spr: i % 4, v: U.rand(4, 9) });
    }
    Scene.deck = [];
    for (let i = 0; i < 7; i++) {
      Scene.deck.push({ x: -500 + i * 360, y: -40 + (i % 3) * 50, sc: U.rand(1.3, 1.8), spr: i % 3 });
    }
    const tx = [-320, -40, 250, 560, 880, 1160, 1450, 1730, 2010];
    Scene.trees = tx.map((x, i) => ({ x, sc: [0.95, 0.85, 1.0, 0.8, 0.92, 0.84, 1.0, 0.9, 0.96][i], spr: i % 4, ph: i * 1.7 }));
    Scene.built = true;
  }
  Scene.cloudSprites = [0, 1, 2, 3].map((i) => Scene.makeCloud(380, 170, 100 + i * 13, [255, 255, 255], [196, 206, 222], 26));
  Scene.deckSprites = [0, 1, 2].map((i) => Scene.makeCloud(720, 300, 500 + i * 7, [214, 218, 224], [158, 166, 178], 40));
  Scene.treeSprites = [0, 1, 2, 3].map((i) => Scene.makeTree(900 + i * 31, i % 2));
  Scene.far = Scene.makeFar();
  Scene.buildBG();
};

Scene.drawSky = function (ctx) {
  const s = U.ease(G.sun);
  const top = U.mix([146, 158, 174], [58, 126, 212], s);
  const mid = U.mix([186, 194, 204], [126, 184, 238], s);
  const hor = U.mix([212, 216, 220], [206, 230, 246], s);
  const g = ctx.createLinearGradient(0, G.vy0, 0, 470);
  g.addColorStop(0, U.rgba(top));
  g.addColorStop(0.6, U.rgba(mid));
  g.addColorStop(1, U.rgba(hor));
  ctx.fillStyle = g;
  ctx.fillRect(G.vx0 - 5, G.vy0 - 5, G.vx1 - G.vx0 + 10, 480 - G.vy0);
};

Scene.drawClouds = function (ctx, dt) {
  const span = G.vx1 - G.vx0 + 900;
  ctx.globalAlpha = 0.85;
  for (const c of Scene.clouds) {
    c.x += c.v * dt;
    if (c.x > G.vx1 + 300) c.x -= span;
    const sp = Scene.cloudSprites[c.spr];
    ctx.drawImage(sp.c, c.x, c.y, sp.w * c.sc, sp.h * c.sc);
  }
  // くもり空の厚い雲：太陽が出ると左へ流れて消える
  const fade = 1 - U.ease(G.sun);
  if (fade > 0.01) {
    ctx.globalAlpha = fade;
    const push = (1 - fade) * 900;
    for (const d of Scene.deck) {
      d.x += 3 * dt;
      const sp = Scene.deckSprites[d.spr];
      ctx.drawImage(sp.c, d.x - push, d.y, sp.w * d.sc, sp.h * d.sc * 0.8);
    }
    // 全体を覆う薄い雲のベール
    ctx.globalAlpha = fade * 0.55;
    ctx.fillStyle = 'rgb(200,205,212)';
    ctx.fillRect(G.vx0 - 5, G.vy0 - 5, G.vx1 - G.vx0 + 10, 300 - G.vy0);
  }
  ctx.globalAlpha = 1;
};

Scene.drawFar = function (ctx) {
  const f = Scene.far;
  ctx.drawImage(f.c, -800, 210, f.w, f.h);
  for (const t of Scene.trees) {
    const sp = Scene.treeSprites[t.spr];
    const sway = Math.sin(G.t * 0.6 + t.ph) * 0.012 + Math.sin(G.t * 1.7 + t.ph) * 0.004;
    ctx.save();
    ctx.translate(t.x, 478);
    ctx.rotate(sway);
    ctx.drawImage(sp.c, -sp.w / 2 * t.sc, -sp.h * t.sc, sp.w * t.sc, sp.h * t.sc);
    ctx.restore();
  }
};
