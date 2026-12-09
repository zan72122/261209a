'use strict';
// 庭の背景：空・雲・木・フェンス・花壇・芝生・水たまり・道具
const BG = (() => {
  let L = null;
  let skyC = null, landC = null, cloudSprites = [], canopyC = null;
  let clouds = [], flowers = [], blades = [], butterflies = [];
  let puddlePath = null, puddleRim = null;
  let treeInfo = null;

  function build(layout) {
    L = layout;
    const { W, H, dpr } = L;
    buildPuddle();
    skyC = U.makeCanvas(W * dpr, H * dpr);
    drawSkyStatic(skyC.getContext('2d'));
    landC = U.makeCanvas(W * dpr, H * dpr);
    drawLandStatic(landC.getContext('2d'));
    buildClouds();
    buildCanopy();
    buildFlowers();
    buildBlades();
    if (!butterflies.length) {
      for (let i = 0; i < 2; i++) {
        butterflies.push({ x: U.rand(0.2, 0.8), y: U.rand(0.3, 0.6), tx: 0.5, ty: 0.5, vx: 0, vy: 0, ph: U.rand(0, 9), col: i === 0 ? '#fbfbf2' : '#ffe14d', tt: 0 });
      }
    }
  }

  // ---------- 水たまり ----------
  function buildPuddle() {
    const P = L.puddle;
    const rnd = U.seeded(77);
    const n = 28, pts = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * U.TAU;
      const k = 1 + (rnd() - 0.5) * 0.14 + Math.sin(a * 3 + 1) * 0.05;
      pts.push([P.cx + Math.cos(a) * P.rx * k, P.cy + Math.sin(a) * P.ry * k]);
    }
    const mk = (scale) => {
      const p = new Path2D();
      const q = pts.map(([x, y]) => [P.cx + (x - P.cx) * scale, P.cy + (y - P.cy) * scale]);
      p.moveTo((q[0][0] + q[n - 1][0]) / 2, (q[0][1] + q[n - 1][1]) / 2);
      for (let i = 0; i < n; i++) {
        const a = q[i], b = q[(i + 1) % n];
        p.quadraticCurveTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
      }
      p.closePath();
      return p;
    };
    puddlePath = mk(1);
    puddleRim = mk(1.16);
    L.puddle.path = puddlePath;
  }

  function inPuddle(x, y) {
    const P = L.puddle;
    const dx = (x - P.cx) / P.rx, dy = (y - P.cy) / P.ry;
    return dx * dx + dy * dy < 0.92;
  }

  // ---------- 空 ----------
  function drawSkyStatic(c) {
    const { W, H, dpr, horizonY } = L;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    const g = c.createLinearGradient(0, 0, 0, horizonY);
    g.addColorStop(0, '#4f9fe0');
    g.addColorStop(0.55, '#8fcaf0');
    g.addColorStop(1, '#dcf0fa');
    c.fillStyle = g;
    c.fillRect(0, 0, W, horizonY + 4);
    // 太陽の光
    const sx = W * 0.12, sy = H * 0.04, R = Math.max(W, H) * 0.55;
    const sg = c.createRadialGradient(sx, sy, 0, sx, sy, R);
    sg.addColorStop(0, 'rgba(255,253,235,0.95)');
    sg.addColorStop(0.06, 'rgba(255,248,215,0.7)');
    sg.addColorStop(0.25, 'rgba(255,245,215,0.18)');
    sg.addColorStop(1, 'rgba(255,245,215,0)');
    c.fillStyle = sg;
    c.fillRect(0, 0, W, horizonY + 4);
  }

  function buildClouds() {
    const { W, H, dpr } = L;
    cloudSprites = [];
    for (let k = 0; k < 3; k++) {
      const cw = W * U.rand(0.22, 0.34), ch = cw * 0.42;
      const cv = U.makeCanvas(cw * dpr, ch * dpr);
      const c = cv.getContext('2d');
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      const rnd = U.seeded(100 + k * 13);
      c.fillStyle = '#ffffff';
      for (let i = 0; i < 16; i++) {
        const x = cw * (0.15 + rnd() * 0.7), y = ch * (0.45 + rnd() * 0.3);
        const r = ch * (0.18 + rnd() * 0.22) * (1 - Math.abs(x / cw - 0.5) * 0.9);
        const rg = c.createRadialGradient(x - r * 0.3, y - r * 0.4, r * 0.1, x, y, r);
        rg.addColorStop(0, 'rgba(255,255,255,1)');
        rg.addColorStop(0.75, 'rgba(250,252,255,0.95)');
        rg.addColorStop(1, 'rgba(240,246,252,0)');
        c.fillStyle = rg;
        c.beginPath(); c.arc(x, y, r, 0, U.TAU); c.fill();
      }
      c.globalCompositeOperation = 'source-atop';
      const sh = c.createLinearGradient(0, ch * 0.35, 0, ch);
      sh.addColorStop(0, 'rgba(200,215,232,0)');
      sh.addColorStop(1, 'rgba(176,192,214,0.55)');
      c.fillStyle = sh; c.fillRect(0, 0, cw, ch);
      cloudSprites.push({ cv, w: cw, h: ch });
    }
    if (!clouds.length) {
      for (let i = 0; i < 4; i++) {
        clouds.push({ x: U.rand(-0.1, 1.0), y: U.rand(0.03, 0.2), k: i % 3, sp: U.rand(0.004, 0.009), sc: U.rand(0.7, 1.1) });
      }
    }
  }

  // ---------- 地面 ----------
  function drawLandStatic(c) {
    const { W, H, dpr, horizonY, fenceTop, lawnTop, unit } = L;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    const rnd = U.seeded(5);

    // 奥の木々
    const treeCols = ['#3f7a3a', '#4b8a40', '#2f6a33', '#5a9a48', '#376f36'];
    for (let pass = 0; pass < 2; pass++) {
      for (let x = -40; x < W + 40; x += unit * 0.09) {
        const r = unit * (0.07 + rnd() * 0.06) * (pass ? 0.85 : 1);
        const y = fenceTop - r * (pass ? 0.1 : 0.55) + rnd() * 8;
        const col = treeCols[Math.floor(rnd() * treeCols.length)];
        const g = c.createRadialGradient(x - r * 0.4, y - r * 0.5, r * 0.1, x, y, r * 1.1);
        g.addColorStop(0, U.shade(col, 0.25));
        g.addColorStop(0.6, col);
        g.addColorStop(1, U.shade(col, -0.35));
        c.fillStyle = g;
        U.blobPath(c, x, y, r, 11, 0.12, rnd);
        c.fill();
      }
    }
    // 葉のつぶつぶ
    for (let i = 0; i < W * 0.8; i++) {
      const x = rnd() * W, y = fenceTop - rnd() * unit * 0.16;
      c.fillStyle = rnd() < 0.5 ? 'rgba(140,200,110,0.25)' : 'rgba(20,60,25,0.22)';
      c.beginPath(); c.arc(x, y, 1 + rnd() * 2.2, 0, U.TAU); c.fill();
    }

    // 木のフェンス
    const fh = horizonY - fenceTop;
    const pw = Math.max(16, W / 26);
    for (let x = -rnd() * pw; x < W; x += pw) {
      const baseHex = ['#d6ad7f', '#cfa274', '#c79a6a', '#dcb588', '#bf9163'][Math.floor(rnd() * 5)];
      const g = c.createLinearGradient(0, fenceTop, 0, horizonY);
      g.addColorStop(0, U.shade(baseHex, 0.12));
      g.addColorStop(0.5, baseHex);
      g.addColorStop(1, 'rgba(120,85,55,1)');
      c.fillStyle = g;
      c.beginPath();
      c.moveTo(x + 1, horizonY + 2);
      c.lineTo(x + 1, fenceTop + pw * 0.3);
      c.lineTo(x + pw / 2, fenceTop);
      c.lineTo(x + pw - 1, fenceTop + pw * 0.3);
      c.lineTo(x + pw - 1, horizonY + 2);
      c.closePath(); c.fill();
      // 木目
      c.strokeStyle = 'rgba(110,70,40,0.18)'; c.lineWidth = 1;
      for (let k = 0; k < 3; k++) {
        const gx = x + 3 + rnd() * (pw - 6);
        c.beginPath(); c.moveTo(gx, fenceTop + pw * 0.4);
        c.bezierCurveTo(gx + rnd() * 3 - 1.5, fenceTop + fh * 0.4, gx - rnd() * 3, fenceTop + fh * 0.7, gx + 1, horizonY);
        c.stroke();
      }
      // ふし
      if (rnd() < 0.3) {
        c.fillStyle = 'rgba(100,62,35,0.35)';
        c.beginPath(); c.ellipse(x + pw * (0.3 + rnd() * 0.4), fenceTop + fh * (0.3 + rnd() * 0.5), 2.2, 3.2, 0, 0, U.TAU); c.fill();
      }
      // 右側の影
      c.fillStyle = 'rgba(60,35,20,0.25)';
      c.fillRect(x + pw - 2.5, fenceTop + pw * 0.3, 1.5, fh);
      c.fillStyle = 'rgba(255,240,220,0.18)';
      c.fillRect(x + 1, fenceTop + pw * 0.3, 1.5, fh);
    }
    // フェンス下の陰
    const ao = c.createLinearGradient(0, horizonY - fh * 0.35, 0, horizonY);
    ao.addColorStop(0, 'rgba(40,30,20,0)'); ao.addColorStop(1, 'rgba(40,30,20,0.35)');
    c.fillStyle = ao; c.fillRect(0, horizonY - fh * 0.35, W, fh * 0.35 + 2);

    // 花壇の土
    const sg = c.createLinearGradient(0, horizonY, 0, lawnTop);
    sg.addColorStop(0, '#4a3322'); sg.addColorStop(1, '#5e412a');
    c.fillStyle = sg; c.fillRect(0, horizonY, W, lawnTop - horizonY + 2);
    for (let i = 0; i < W * 0.6; i++) {
      c.fillStyle = rnd() < 0.5 ? 'rgba(30,18,10,0.35)' : 'rgba(140,105,75,0.3)';
      c.fillRect(rnd() * W, horizonY + rnd() * (lawnTop - horizonY), 1.5, 1.5);
    }
    // 縁石（レンガ）
    const bh = Math.max(4, (lawnTop - horizonY) * 0.28);
    for (let x = 0; x < W; x += unit * 0.07) {
      const bw = unit * 0.07 - 2;
      c.fillStyle = U.mix('#b4553d', '#9a4632', rnd());
      c.fillRect(x, lawnTop - bh, bw, bh);
      c.fillStyle = 'rgba(255,220,200,0.2)'; c.fillRect(x, lawnTop - bh, bw, 1.2);
    }

    // 芝生
    const lg = c.createLinearGradient(0, lawnTop, 0, H);
    lg.addColorStop(0, '#9ccc63');
    lg.addColorStop(0.35, '#74b046');
    lg.addColorStop(1, '#4a8f2c');
    c.fillStyle = lg; c.fillRect(0, lawnTop, W, H - lawnTop);
    // 芝のむら
    for (let i = 0; i < 18; i++) {
      const x = rnd() * W, y = lawnTop + rnd() * (H - lawnTop), r = unit * (0.1 + rnd() * 0.25);
      const g = c.createRadialGradient(x, y, 0, x, y, r);
      const light = rnd() < 0.5;
      g.addColorStop(0, light ? 'rgba(200,230,120,0.18)' : 'rgba(30,70,20,0.16)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = g; c.beginPath(); c.ellipse(x, y, r, r * 0.4, 0, 0, U.TAU); c.fill();
    }
    // 芝の葉
    const greens = ['rgba(60,120,35,0.55)', 'rgba(120,180,70,0.5)', 'rgba(40,95,30,0.5)', 'rgba(150,200,90,0.45)', 'rgba(85,150,50,0.55)'];
    const count = Math.min(42000, W * (H - lawnTop) * 0.05);
    const paths = greens.map(() => new Path2D());
    for (let i = 0; i < count; i++) {
      const y = lawnTop + Math.pow(rnd(), 0.8) * (H - lawnTop);
      const d = (y - lawnTop) / (H - lawnTop);
      const x = rnd() * W;
      const len = 1.5 + d * unit * 0.022 * (0.6 + rnd() * 0.8);
      const p = paths[Math.floor(rnd() * paths.length)];
      p.moveTo(x, y);
      p.lineTo(x + (rnd() - 0.5) * len * 0.6, y - len);
    }
    c.lineCap = 'round';
    paths.forEach((p, i) => { c.strokeStyle = greens[i]; c.lineWidth = 1 + (i % 2) * 0.4; c.stroke(p); });

    // 大きな木の影
    const tx = W * 0.93;
    const shg = c.createRadialGradient(tx - unit * 0.1, lawnTop + unit * 0.12, 0, tx - unit * 0.1, lawnTop + unit * 0.12, unit * 0.4);
    shg.addColorStop(0, 'rgba(20,50,20,0.3)'); shg.addColorStop(1, 'rgba(20,50,20,0)');
    c.fillStyle = shg; c.beginPath(); c.ellipse(tx - unit * 0.1, lawnTop + unit * 0.12, unit * 0.4, unit * 0.12, 0, 0, U.TAU); c.fill();

    // 水たまり（どろの縁 → 水面）
    const P = L.puddle;
    c.save();
    c.fillStyle = '#4b3420';
    c.filter = 'blur(' + Math.max(1, unit * 0.006) + 'px)';
    c.fill(puddleRim);
    c.filter = 'none';
    c.clip(puddleRim);
    for (let i = 0; i < 500; i++) {
      const a = rnd() * U.TAU, rr = 0.85 + rnd() * 0.35;
      const x = P.cx + Math.cos(a) * P.rx * rr, y = P.cy + Math.sin(a) * P.ry * rr;
      c.fillStyle = rnd() < 0.5 ? 'rgba(35,22,12,0.45)' : 'rgba(130,95,60,0.35)';
      c.beginPath(); c.ellipse(x, y, 1 + rnd() * 3, 0.8 + rnd() * 1.5, 0, 0, U.TAU); c.fill();
    }
    c.restore();
    c.save();
    c.clip(puddlePath);
    const pg = c.createLinearGradient(0, P.cy - P.ry, 0, P.cy + P.ry);
    pg.addColorStop(0, '#a89880');
    pg.addColorStop(0.25, '#8c7458');
    pg.addColorStop(1, '#53391f');
    c.fillStyle = pg;
    c.fillRect(P.cx - P.rx * 1.3, P.cy - P.ry * 1.3, P.rx * 2.6, P.ry * 2.6);
    // 空の映りこみ
    const rg = c.createLinearGradient(0, P.cy - P.ry, 0, P.cy + P.ry * 0.3);
    rg.addColorStop(0, 'rgba(190,220,240,0.45)');
    rg.addColorStop(1, 'rgba(190,220,240,0)');
    c.fillStyle = rg;
    c.fillRect(P.cx - P.rx * 1.3, P.cy - P.ry * 1.3, P.rx * 2.6, P.ry * 2.6);
    // ふちの暗いへり
    c.strokeStyle = 'rgba(40,25,12,0.55)';
    c.lineWidth = Math.max(2, unit * 0.008);
    c.stroke(puddlePath);
    c.restore();

    // ホースリール（左奥）
    drawHoseReel(c, W * 0.075, lawnTop + unit * 0.02, unit * 0.12);
    // じょうろ（右奥）
    drawWateringCan(c, W * 0.8, lawnTop + unit * 0.035, unit * 0.075);
    // 木の幹
    const trunkW = unit * 0.05;
    const tg = c.createLinearGradient(tx - trunkW, 0, tx + trunkW, 0);
    tg.addColorStop(0, '#8a6a4c'); tg.addColorStop(0.4, '#6b4e35'); tg.addColorStop(1, '#3e2b1c');
    c.fillStyle = tg;
    c.beginPath();
    c.moveTo(tx - trunkW * 0.55, fenceTop - unit * 0.05);
    c.lineTo(tx + trunkW * 0.45, fenceTop - unit * 0.05);
    c.quadraticCurveTo(tx + trunkW * 0.5, lawnTop - unit * 0.05, tx + trunkW * 0.9, lawnTop + unit * 0.015);
    c.lineTo(tx - trunkW * 1.0, lawnTop + unit * 0.015);
    c.quadraticCurveTo(tx - trunkW * 0.5, lawnTop - unit * 0.05, tx - trunkW * 0.55, fenceTop - unit * 0.05);
    c.fill();
    c.strokeStyle = 'rgba(40,25,15,0.3)'; c.lineWidth = 1;
    for (let i = 0; i < 6; i++) {
      const xx = tx - trunkW * 0.4 + rnd() * trunkW * 0.8;
      c.beginPath(); c.moveTo(xx, fenceTop); c.lineTo(xx + (rnd() - 0.5) * 4, lawnTop); c.stroke();
    }
    treeInfo = { x: tx, y: fenceTop - unit * 0.05 };
  }

  function drawHoseReel(c, x, y, s) {
    // 支柱
    c.fillStyle = '#6d7378';
    c.fillRect(x - s * 0.5, y - s * 0.55, s * 0.07, s * 0.6);
    c.fillRect(x + s * 0.43, y - s * 0.55, s * 0.07, s * 0.6);
    c.fillStyle = 'rgba(0,0,0,0.25)';
    c.beginPath(); c.ellipse(x, y + s * 0.04, s * 0.6, s * 0.08, 0, 0, U.TAU); c.fill();
    // 巻いたホース
    const cy = y - s * 0.45;
    for (let i = 0; i < 7; i++) {
      const r = s * (0.42 - i * 0.03);
      const g = c.createLinearGradient(x, cy - r, x, cy + r);
      g.addColorStop(0, '#5cbf4a'); g.addColorStop(0.5, '#2e8a2c'); g.addColorStop(1, '#1d5e1e');
      c.strokeStyle = g; c.lineWidth = s * 0.07;
      c.beginPath(); c.ellipse(x + (i - 3) * s * 0.11, cy, r * 0.22, r, 0, 0, U.TAU); c.stroke();
    }
    c.fillStyle = '#e8b52a';
    c.beginPath(); c.arc(x + s * 0.48, cy, s * 0.07, 0, U.TAU); c.fill();
    // 地面へ垂れるホース
    c.strokeStyle = '#2f8a2c'; c.lineWidth = s * 0.06; c.lineCap = 'round';
    c.beginPath(); c.moveTo(x - s * 0.2, cy + s * 0.4);
    c.bezierCurveTo(x - s * 0.1, y + s * 0.1, x + s * 0.6, y + s * 0.1, x + s * 1.2, y + s * 0.2);
    c.stroke();
    c.strokeStyle = 'rgba(200,255,190,0.35)'; c.lineWidth = s * 0.015;
    c.stroke();
  }

  function drawWateringCan(c, x, y, s) {
    c.fillStyle = 'rgba(0,0,0,0.22)';
    c.beginPath(); c.ellipse(x, y + s * 0.02, s * 0.75, s * 0.12, 0, 0, U.TAU); c.fill();
    const g = c.createLinearGradient(x - s * 0.5, 0, x + s * 0.5, 0);
    g.addColorStop(0, '#e9eef2'); g.addColorStop(0.3, '#b8c2ca'); g.addColorStop(0.6, '#8d99a3'); g.addColorStop(1, '#5d6870');
    // 注ぎ口
    c.strokeStyle = '#8d99a3'; c.lineWidth = s * 0.12; c.lineCap = 'round';
    c.beginPath(); c.moveTo(x + s * 0.35, y - s * 0.3); c.lineTo(x + s * 0.95, y - s * 0.85); c.stroke();
    c.fillStyle = '#7b8791';
    c.beginPath(); c.ellipse(x + s * 0.98, y - s * 0.88, s * 0.12, s * 0.07, -0.8, 0, U.TAU); c.fill();
    // 胴
    c.fillStyle = g;
    c.beginPath(); c.moveTo(x - s * 0.45, y); c.lineTo(x - s * 0.4, y - s * 0.8); c.lineTo(x + s * 0.4, y - s * 0.8); c.lineTo(x + s * 0.45, y); c.closePath(); c.fill();
    c.fillStyle = '#c9d1d7';
    c.beginPath(); c.ellipse(x, y - s * 0.8, s * 0.4, s * 0.08, 0, 0, U.TAU); c.fill();
    c.strokeStyle = 'rgba(80,90,100,0.4)'; c.lineWidth = 1;
    c.beginPath(); c.moveTo(x - s * 0.44, y - s * 0.25); c.lineTo(x + s * 0.44, y - s * 0.25); c.stroke();
    // 取っ手
    c.strokeStyle = '#9aa5ae'; c.lineWidth = s * 0.07;
    c.beginPath(); c.arc(x - s * 0.05, y - s * 0.8, s * 0.32, Math.PI * 1.05, Math.PI * 1.95); c.stroke();
  }

  // ---------- 大きな木の葉 ----------
  function buildCanopy() {
    const { unit, dpr } = L;
    const R = unit * 0.3;
    const size = R * 2.6;
    canopyC = U.makeCanvas(size * dpr, size * dpr);
    const c = canopyC.getContext('2d');
    c.setTransform(dpr, 0, 0, dpr, size * dpr / 2, size * dpr / 2);
    const rnd = U.seeded(31);
    const cols = ['#3d7d36', '#4d9142', '#2e6a2d', '#5ea34d'];
    for (let i = 0; i < 26; i++) {
      const a = rnd() * U.TAU, d = Math.sqrt(rnd()) * R * 0.85;
      const x = Math.cos(a) * d, y = Math.sin(a) * d * 0.8;
      const r = R * (0.25 + rnd() * 0.2);
      const col = cols[Math.floor(rnd() * cols.length)];
      const g = c.createRadialGradient(x - r * 0.45, y - r * 0.5, r * 0.1, x, y, r);
      g.addColorStop(0, U.shade(col, 0.3)); g.addColorStop(0.55, col); g.addColorStop(1, U.shade(col, -0.4));
      c.fillStyle = g;
      U.blobPath(c, x, y, r, 12, 0.15, rnd); c.fill();
    }
    for (let i = 0; i < 700; i++) {
      const a = rnd() * U.TAU, d = Math.sqrt(rnd()) * R * 1.05;
      const x = Math.cos(a) * d, y = Math.sin(a) * d * 0.8;
      const lit = x + y < 0;
      c.fillStyle = lit ? (rnd() < 0.6 ? 'rgba(170,220,120,0.45)' : 'rgba(40,90,35,0.4)') : (rnd() < 0.3 ? 'rgba(120,180,90,0.35)' : 'rgba(20,55,22,0.4)');
      c.beginPath(); c.ellipse(x, y, 1.5 + rnd() * 2.5, 1 + rnd() * 1.5, rnd() * 3, 0, U.TAU); c.fill();
    }
    canopyC._size = size;
  }

  // ---------- 花 ----------
  function buildFlowers() {
    const { W, unit, horizonY, lawnTop } = L;
    flowers = [];
    const rnd = U.seeded(9);
    const cols = ['#e63946', '#ffd23a', '#ff8fab', '#ffffff', '#ff9f1c', '#e63946', '#c77dff'];
    const step = unit * 0.06;
    for (let x = step * 0.5; x < W; x += step * (0.7 + rnd() * 0.6)) {
      if (x < W * 0.13 || (x > W * 0.74 && x < W * 0.86)) continue;
      flowers.push({ x, y: lawnTop - (lawnTop - horizonY) * 0.35, h: unit * (0.05 + rnd() * 0.035), col: cols[Math.floor(rnd() * cols.length)], ph: rnd() * 9 });
    }
  }

  function buildBlades() {
    const { W, H, unit } = L;
    blades = [];
    const rnd = U.seeded(21);
    for (let x = -10; x < W + 10; x += unit * 0.012 + rnd() * unit * 0.012) {
      blades.push({ x, len: unit * (0.035 + rnd() * 0.05), w: unit * (0.006 + rnd() * 0.005), col: ['#3e7f27', '#2f6b1f', '#5a9b38', '#4a8c30'][Math.floor(rnd() * 4)], ph: rnd() * 9, lean: (rnd() - 0.5) * 0.4 });
    }
  }

  // ---------- 描画 ----------
  function drawSky(ctx, t, rainbow) {
    const { W, H, horizonY } = L;
    ctx.drawImage(skyC, 0, 0, W, H);
    // 雲
    for (const cl of clouds) {
      const sp = cloudSprites[cl.k];
      const w = sp.w * cl.sc, h = sp.h * cl.sc;
      const x = cl.x * (W + w) - w;
      ctx.drawImage(sp.cv, x, cl.y * horizonY, w, h);
    }
  }

  function drawRainbow(ctx, a, cx, cy, R, bwk = 0.12) {
    const bw = R * bwk;
    const g = ctx.createRadialGradient(cx, cy, R - bw, cx, cy, R + bw * 0.25);
    const stops = [
      [0, 'rgba(150,80,220,0)'], [0.12, 'rgba(150,80,220,0.5)'], [0.25, 'rgba(70,90,240,0.6)'],
      [0.4, 'rgba(60,190,220,0.55)'], [0.52, 'rgba(80,210,90,0.6)'], [0.66, 'rgba(255,230,60,0.7)'],
      [0.8, 'rgba(255,150,40,0.65)'], [0.92, 'rgba(240,60,50,0.6)'], [1, 'rgba(240,60,50,0)'],
    ];
    stops.forEach(([o, c]) => g.addColorStop(o, c));
    ctx.save();
    ctx.globalAlpha = a * 0.75;
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, R + bw * 0.25, Math.PI, 0);
    ctx.arc(cx, cy, R - bw, 0, Math.PI, true);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawLand(ctx, t) {
    const { W, H, unit } = L;
    ctx.drawImage(landC, 0, 0, W, H);
    // 花（ゆれる）
    for (const f of flowers) drawFlower(ctx, f, t);
    // 大きな木の葉（ゆれる）
    if (treeInfo && canopyC) {
      const sz = canopyC._size;
      const sway = Math.sin(t * 0.7) * 0.012 + Math.sin(t * 1.9 + 1) * 0.005;
      ctx.save();
      ctx.translate(treeInfo.x, treeInfo.y + unit * 0.05);
      ctx.rotate(sway);
      ctx.drawImage(canopyC, -sz / 2, -sz / 2 - unit * 0.14, sz, sz);
      ctx.restore();
    }
  }

  function drawFlower(ctx, f, t) {
    const sway = Math.sin(t * 1.4 + f.ph) * 0.07 + Math.sin(t * 0.5 + f.x * 0.01) * 0.04;
    const tx = f.x + Math.sin(sway) * f.h, ty = f.y - Math.cos(sway) * f.h;
    ctx.strokeStyle = '#3f8a34'; ctx.lineWidth = Math.max(1.5, f.h * 0.06); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(f.x, f.y); ctx.quadraticCurveTo(f.x, f.y - f.h * 0.5, tx, ty); ctx.stroke();
    ctx.fillStyle = '#4f9a3c';
    ctx.beginPath(); ctx.ellipse(f.x - f.h * 0.12, f.y - f.h * 0.25, f.h * 0.08, f.h * 0.3, -0.35, 0, U.TAU); ctx.fill();
    ctx.fillStyle = '#3f8a34';
    ctx.beginPath(); ctx.ellipse(f.x + f.h * 0.12, f.y - f.h * 0.2, f.h * 0.07, f.h * 0.26, 0.4, 0, U.TAU); ctx.fill();
    // チューリップの花
    const r = f.h * 0.2;
    ctx.save();
    ctx.translate(tx, ty); ctx.rotate(sway);
    const g = ctx.createLinearGradient(-r, 0, r, 0);
    g.addColorStop(0, U.shade(f.col, 0.3)); g.addColorStop(0.5, f.col); g.addColorStop(1, U.shade(f.col, -0.3));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-r, -r * 1.6);
    ctx.lineTo(-r * 0.45, -r * 1.05);
    ctx.lineTo(0, -r * 1.7);
    ctx.lineTo(r * 0.45, -r * 1.05);
    ctx.lineTo(r, -r * 1.6);
    ctx.quadraticCurveTo(r * 1.1, 0, 0, 0);
    ctx.quadraticCurveTo(-r * 1.1, 0, -r, -r * 1.6);
    ctx.fill();
    ctx.restore();
  }

  // 水面のきらめき
  function drawPuddleShine(ctx, t) {
    const P = L.puddle;
    ctx.save();
    ctx.clip(puddlePath);
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 1.2;
    for (let i = 0; i < 7; i++) {
      const u = ((t * 0.04 + i * 0.143) % 1);
      const x = P.cx - P.rx + u * P.rx * 2;
      const y = P.cy - P.ry * 0.55 + Math.sin(i * 2.1) * P.ry * 0.35;
      const w = P.rx * (0.06 + 0.04 * Math.sin(t + i));
      ctx.globalAlpha = 0.5 + 0.5 * Math.sin(t * 1.7 + i);
      ctx.beginPath(); ctx.moveTo(x - w, y); ctx.quadraticCurveTo(x, y - 1.5, x + w, y); ctx.stroke();
    }
    ctx.restore();
  }

  function drawFront(ctx, t) {
    const { H } = L;
    // ちょうちょ
    for (const b of butterflies) drawButterfly(ctx, b, t);
    // 手前の草
    for (const bl of blades) {
      const sway = Math.sin(t * 1.6 + bl.ph) * 0.12 + Math.sin(t * 0.6 + bl.x * 0.02) * 0.08 + bl.lean;
      const tx = bl.x + Math.sin(sway) * bl.len, ty = H + 4 - Math.cos(sway) * bl.len;
      ctx.fillStyle = bl.col;
      ctx.beginPath();
      ctx.moveTo(bl.x - bl.w, H + 4);
      ctx.quadraticCurveTo(bl.x + (tx - bl.x) * 0.3, H + 4 - bl.len * 0.5, tx, ty);
      ctx.quadraticCurveTo(bl.x + (tx - bl.x) * 0.4, H + 4 - bl.len * 0.5, bl.x + bl.w, H + 4);
      ctx.fill();
    }
  }

  function drawButterfly(ctx, b, t) {
    const { W, H, unit } = L;
    const x = b.x * W, y = b.y * H;
    const s = unit * 0.02;
    const flap = Math.abs(Math.sin(t * 14 + b.ph));
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(b.vx * 0.8);
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.scale(side * (0.25 + flap * 0.75), 1);
      ctx.fillStyle = b.col;
      ctx.beginPath(); ctx.ellipse(s * 0.75, -s * 0.35, s * 0.8, s * 0.6, -0.4, 0, U.TAU); ctx.fill();
      ctx.beginPath(); ctx.ellipse(s * 0.55, s * 0.45, s * 0.5, s * 0.42, 0.4, 0, U.TAU); ctx.fill();
      ctx.fillStyle = 'rgba(60,60,60,0.55)';
      ctx.beginPath(); ctx.arc(s * 0.9, -s * 0.45, s * 0.14, 0, U.TAU); ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = '#3b3326';
    ctx.beginPath(); ctx.ellipse(0, 0, s * 0.12, s * 0.6, 0, 0, U.TAU); ctx.fill();
    ctx.restore();
  }

  function update(dt, t) {
    for (const cl of clouds) {
      cl.x += cl.sp * dt * 0.25;
      if (cl.x > 1.05) { cl.x = -0.05; cl.y = U.rand(0.03, 0.2); cl.k = U.randi(0, 2); }
    }
    const { horizonY, H, feetY } = L || {};
    for (const b of butterflies) {
      b.tt -= dt;
      if (b.tt <= 0) {
        b.tt = U.rand(1.5, 4);
        b.tx = U.rand(0.08, 0.92);
        b.ty = U.rand((horizonY - H * 0.12) / H, (feetY - H * 0.1) / H);
      }
      b.vx += ((b.tx - b.x) * 0.25 - b.vx) * dt * 1.5 + Math.sin(t * 3 + b.ph) * dt * 0.05;
      b.vy += ((b.ty - b.y) * 0.25 - b.vy) * dt * 1.5 + Math.cos(t * 4.3 + b.ph) * dt * 0.12;
      b.x += b.vx * dt; b.y += b.vy * dt;
    }
  }

  return { build, drawSky, drawRainbow, drawLand, drawPuddleShine, drawFront, update, inPuddle, get puddlePath() { return puddlePath; } };
})();
