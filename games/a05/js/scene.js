'use strict';
// 背景：空・太陽・雲・木立・竹垣・地面・縁側の床・軒と柱・光
(function () {
  const G = window.G;
  const SC = (G.scene = {});
  let skyC, treesBackC, treesFrontC, fenceC, groundC, floorC, frameC, pillarLC, pillarRC;
  const clouds = [];
  let sunCloud = null;

  // CSS px で描ける高解像度オフスクリーン
  function off(w, h) {
    const d = G.L.dpr;
    const c = G.mkCanvas(w * d, h * d);
    const x = c.getContext('2d');
    x.scale(d, d);
    c.cw = w; c.ch = h;
    return { c, x };
  }
  SC.off = off;

  // ---------- 雲 ----------
  function makeCloud(seed, w, h) {
    const { c, x } = off(w, h);
    const r = G.rng(seed);
    const puffs = [];
    const n = 14 + ((r() * 8) | 0);
    for (let i = 0; i < n; i++) {
      const px = w * (0.14 + 0.72 * r());
      const prof = Math.sin(Math.PI * (px / w));
      const top = h * 0.72 - h * 0.5 * prof * (0.6 + 0.4 * r());
      const pr = (0.1 + 0.12 * r()) * w * (0.6 + 0.5 * prof);
      puffs.push([px, top + pr * 0.55, pr]);
    }
    // 影の層
    for (const p of puffs) G.softDot(x, p[0] + p[2] * 0.08, p[1] + p[2] * 0.22, p[2] * 1.05, [190, 204, 222], 0.95, 0.55);
    // 光の当たる層
    for (const p of puffs) {
      const g = x.createRadialGradient(p[0] - p[2] * 0.3, p[1] - p[2] * 0.45, p[2] * 0.05, p[0], p[1], p[2]);
      g.addColorStop(0, 'rgba(255,255,255,1)');
      g.addColorStop(0.55, 'rgba(250,252,255,0.95)');
      g.addColorStop(0.85, 'rgba(228,236,246,0.6)');
      g.addColorStop(1, 'rgba(220,230,244,0)');
      x.fillStyle = g;
      x.beginPath(); x.arc(p[0], p[1] - p[2] * 0.1, p[2] * 0.95, 0, G.TAU); x.fill();
    }
    // 底を平らに、柔らかく消す
    x.globalCompositeOperation = 'destination-in';
    const fg = x.createLinearGradient(0, 0, 0, h);
    fg.addColorStop(0, 'rgba(0,0,0,1)');
    fg.addColorStop(0.74, 'rgba(0,0,0,1)');
    fg.addColorStop(0.9, 'rgba(0,0,0,0)');
    x.fillStyle = fg; x.fillRect(0, 0, w, h);
    x.globalCompositeOperation = 'source-over';
    return c;
  }

  // ---------- 葉のかたまり ----------
  function foliage(x, w, topFn, bottom, seed, dark, mid, light, density, u) {
    const r = G.rng(seed);
    const step = 34 * u;
    // 下地
    x.fillStyle = G.col(dark);
    x.beginPath();
    x.moveTo(-10, bottom);
    for (let px = -10; px <= w + 10; px += 8) x.lineTo(px, topFn(px) + 30 * u);
    x.lineTo(w + 10, bottom); x.closePath(); x.fill();
    // 房
    for (let px = -40 * u; px < w + 40 * u; px += step * (0.6 + r() * 0.6)) {
      const top = topFn(px);
      const rows = 3 + ((r() * 3) | 0);
      for (let k = 0; k < rows; k++) {
        const cy = top + k * 40 * u + r() * 20 * u;
        if (cy > bottom) break;
        const cr = (30 + r() * 40) * u;
        const g = x.createRadialGradient(px - cr * 0.3, cy - cr * 0.4, cr * 0.1, px, cy, cr);
        g.addColorStop(0, G.col(mid, 1.08));
        g.addColorStop(0.7, G.col(mid, 0.9));
        g.addColorStop(1, G.col(dark, 1, 0));
        x.fillStyle = g;
        x.beginPath(); x.arc(px, cy, cr, 0, G.TAU); x.fill();
        // 一枚一枚の葉
        const leaves = (cr * cr) / (u * u) / 60 * density;
        for (let i = 0; i < leaves; i++) {
          const a = r() * G.TAU, d = Math.sqrt(r()) * cr * 0.95;
          const lx = px + Math.cos(a) * d, ly = cy + Math.sin(a) * d;
          const lit = G.clamp(0.5 - (Math.cos(a) * d + Math.sin(a) * d) / (cr * 2.2), 0, 1);
          const cc = G.mix(dark, light, lit * (0.5 + r() * 0.7));
          x.fillStyle = G.col(cc, 0.9 + r() * 0.25, 0.85);
          x.beginPath();
          x.ellipse(lx, ly, (3 + r() * 4) * u, (1.6 + r() * 2) * u, r() * Math.PI, 0, G.TAU);
          x.fill();
        }
      }
    }
  }

  SC.build = function () {
    const L = G.L, u = L.u, W = L.W, H = L.H;

    // 空
    {
      const o = off(W, L.yE);
      const g = o.x.createLinearGradient(0, 0, 0, L.yH);
      g.addColorStop(0, '#3f86cc');
      g.addColorStop(0.45, '#6fa9dd');
      g.addColorStop(0.85, '#a9d0ec');
      g.addColorStop(1, '#d4e8f2');
      o.x.fillStyle = g; o.x.fillRect(0, 0, W, L.yE);
      skyC = o.c;
    }

    // 雲
    clouds.length = 0;
    const cr = G.rng(5);
    const ncl = Math.max(3, Math.round(W / (380 * u)));
    for (let i = 0; i < ncl; i++) {
      const cw = (220 + cr() * 200) * u, ch = cw * (0.42 + cr() * 0.12);
      clouds.push({
        c: makeCloud(100 + i * 17, cw, ch), w: cw, h: ch,
        x: (i / ncl) * (W + 300 * u) - 150 * u + cr() * 80 * u,
        y: L.eaveB + (L.treeTop + 20 * u - L.eaveB) * (0.05 + cr() * 0.55) - ch * 0.35,
        v: (4 + cr() * 5) * u,
      });
    }
    {
      const cw = 330 * u, ch = 170 * u;
      sunCloud = { c: makeCloud(777, cw, ch), w: cw, h: ch, dx: 0, a: 1 };
    }

    // 木立（2層）
    {
      const top = L.treeTop, h = L.fenceTop + 40 * u - top;
      const b = off(W, h);
      const f1 = (px) => 12 * u + G.sn(px / (260 * u) + 3) * 30 * u + G.sn(px / (90 * u)) * 9 * u;
      foliage(b.x, W, f1, h, 11, [34, 58, 38], [58, 92, 52], [120, 150, 80], 0.7, u);
      treesBackC = b.c;
      const f = off(W, h);
      const f2 = (px) => 52 * u + G.sn(px / (200 * u) + 9) * 30 * u + G.sn(px / (70 * u) + 2) * 8 * u;
      foliage(f.x, W, f2, h, 23, [40, 72, 36], [78, 118, 54], [168, 196, 92], 1.0, u);
      treesFrontC = f.c;
    }

    // 竹垣
    {
      const h = L.fenceBot - L.fenceTop;
      const o = off(W, h), x = o.x;
      const r = G.rng(31);
      let px = -4 * u;
      while (px < W + 10) {
        const sw = (13 + r() * 5) * u;
        const base = G.mix([196, 172, 112], [150, 134, 96], r() * 0.7);
        const g = x.createLinearGradient(px, 0, px + sw, 0);
        g.addColorStop(0, G.col(base, 0.62));
        g.addColorStop(0.3, G.col(base, 1.08));
        g.addColorStop(0.55, G.col(base, 1.0));
        g.addColorStop(1, G.col(base, 0.6));
        x.fillStyle = g;
        x.fillRect(px, 0, sw + 0.5, h);
        // 節
        let ny = r() * 60 * u;
        while (ny < h) {
          x.fillStyle = G.col(base, 0.55, 0.9); x.fillRect(px, ny, sw, 1.6 * u);
          x.fillStyle = G.col(base, 1.15, 0.7); x.fillRect(px, ny + 1.6 * u, sw, 1.2 * u);
          ny += (55 + r() * 30) * u;
        }
        px += sw;
      }
      // 押縁（横の竹）と縄
      const bars = [0.16, 0.5, 0.82];
      for (const bf of bars) {
        const by = h * bf, bh = 11 * u;
        const g = x.createLinearGradient(0, by - bh / 2, 0, by + bh / 2);
        g.addColorStop(0, '#d8c48c'); g.addColorStop(0.4, '#b59c62'); g.addColorStop(1, '#5e4d2c');
        x.fillStyle = 'rgba(30,20,10,0.3)'; x.fillRect(0, by + bh / 2, W, 3 * u);
        x.fillStyle = g; x.fillRect(0, by - bh / 2, W, bh);
        // 棕櫚縄の巻き（結び目）
        for (let tx = 20 * u; tx < W; tx += 64 * u) {
          const rw = 9 * u, rh = bh * 1.35;
          const rg = x.createLinearGradient(0, by - rh / 2, 0, by + rh / 2);
          rg.addColorStop(0, '#3a2e22'); rg.addColorStop(0.5, '#241c14'); rg.addColorStop(1, '#120d09');
          x.fillStyle = rg;
          x.beginPath();
          if (x.roundRect) x.roundRect(tx - rw / 2, by - rh / 2, rw, rh, 2 * u); else x.rect(tx - rw / 2, by - rh / 2, rw, rh);
          x.fill();
          x.strokeStyle = 'rgba(120,100,70,0.5)'; x.lineWidth = 0.8 * u;
          for (let k = 1; k < 4; k++) {
            const lx = tx - rw / 2 + (rw * k) / 4;
            x.beginPath(); x.moveTo(lx, by - rh / 2 + 1 * u); x.lineTo(lx, by + rh / 2 - 1 * u); x.stroke();
          }
          x.strokeStyle = '#1c1712'; x.lineWidth = 1.6 * u; x.lineCap = 'round';
          x.beginPath(); x.moveTo(tx + rw * 0.2, by + rh / 2); x.quadraticCurveTo(tx + rw * 0.5, by + rh * 0.9, tx + rw * 0.1, by + rh * 1.15); x.stroke();
        }
      }
      // 笠木
      const cg = x.createLinearGradient(0, 0, 0, 14 * u);
      cg.addColorStop(0, '#e2cf98'); cg.addColorStop(1, '#6a5832');
      x.fillStyle = cg; x.fillRect(0, 0, W, 14 * u);
      // 足元の陰
      const sg = x.createLinearGradient(0, h * 0.6, 0, h);
      sg.addColorStop(0, 'rgba(20,30,10,0)'); sg.addColorStop(1, 'rgba(20,30,10,0.45)');
      x.fillStyle = sg; x.fillRect(0, h * 0.6, W, h * 0.4);
      fenceC = o.c;
    }

    // 庭の地面（苔と土と飛び石）
    {
      const top = L.fenceBot - 6 * u, h = L.yE + 12 * u - top;
      const o = off(W, h), x = o.x;
      const g = x.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, '#3f4f26'); g.addColorStop(0.35, '#5d6d33'); g.addColorStop(1, '#7b7a48');
      x.fillStyle = g; x.fillRect(0, 0, W, h);
      const r = G.rng(41);
      const nd = (W * h) / (u * u * 26);
      for (let i = 0; i < nd; i++) {
        const px = r() * W, py = r() * h;
        const depth = py / h;
        const moss = G.vnoise2(px / (90 * u), py / (40 * u));
        const cc = moss > 0.5 ? G.mix([70, 96, 40], [128, 150, 70], r()) : G.mix([110, 92, 62], [150, 132, 96], r());
        x.fillStyle = G.col(cc, 0.8 + r() * 0.35, 0.55);
        const s = (1 + depth * 2.2) * u * (0.6 + r());
        x.fillRect(px, py, s * 1.6, s);
      }
      // 飛び石
      const stones = [[0.5, 0.86, 80], [0.38, 0.6, 62], [0.6, 0.4, 50], [0.47, 0.22, 40]];
      for (const [fx, fy, sz] of stones) {
        const sx = L.cx + (fx - 0.5) * L.SW * 1.2, sy = h * fy, rx = sz * u * (0.6 + fy * 0.6), ry = rx * (0.28 + fy * 0.08);
        x.fillStyle = 'rgba(25,30,15,0.45)';
        x.beginPath(); x.ellipse(sx + 3 * u, sy + ry * 0.35, rx * 1.04, ry * 1.1, 0, 0, G.TAU); x.fill();
        const sg = x.createLinearGradient(0, sy - ry, 0, sy + ry);
        sg.addColorStop(0, '#b9b6ad'); sg.addColorStop(0.6, '#8e8b83'); sg.addColorStop(1, '#5d5b55');
        x.fillStyle = sg;
        x.beginPath();
        for (let k = 0; k <= 24; k++) {
          const a = (k / 24) * G.TAU, wob = 1 + (G.hash2(k % 24, sz) - 0.5) * 0.16;
          const ex = sx + Math.cos(a) * rx * wob, ey = sy + Math.sin(a) * ry * wob;
          k ? x.lineTo(ex, ey) : x.moveTo(ex, ey);
        }
        x.fill();
        for (let k = 0; k < rx * ry / (u * u) / 6; k++) {
          const a = r() * G.TAU, d = Math.sqrt(r()) * 0.9;
          x.fillStyle = r() < 0.5 ? 'rgba(60,58,52,0.35)' : 'rgba(230,228,220,0.35)';
          x.fillRect(sx + Math.cos(a) * rx * d, sy + Math.sin(a) * ry * d, 1.2 * u, 1.2 * u);
        }
      }
      groundC = o.c;
      L.groundTop = top;
    }

    // 縁側の床
    {
      const top = L.yE - 4 * u, h = H - top;
      const o = off(W, h), x = o.x;
      x.fillStyle = '#8a5a34'; x.fillRect(0, 0, W, h);
      const r = G.rng(57);
      const seams = [0];
      const N = 6;
      const beam = 18 * u;
      for (let k = 1; k <= N; k++) seams.push(beam + (h - beam) * Math.pow(k / N, 1.45));
      seams[0] = 0; seams.splice(1, 0, beam);
      for (let i = 0; i < seams.length - 1; i++) {
        const y0 = seams[i], y1 = seams[i + 1], bh = y1 - y0;
        const base = i === 0 ? [150, 104, 62] : G.mix([128, 82, 46], [158, 108, 64], r());
        const bg = x.createLinearGradient(0, y0, 0, y1);
        bg.addColorStop(0, G.col(base, 1.06)); bg.addColorStop(1, G.col(base, 0.9));
        x.fillStyle = bg; x.fillRect(0, y0, W, bh);
        // 木目
        const lines = Math.max(6, bh / (2.2 * u));
        for (let l = 0; l < lines; l++) {
          const ly = y0 + (l / lines) * bh + r() * 2 * u;
          const ph = r() * 100;
          x.strokeStyle = r() < 0.6 ? G.col(base, 0.72, 0.18 + r() * 0.2) : G.col(base, 1.18, 0.15);
          x.lineWidth = (0.5 + r() * 1.2) * u * (0.6 + bh / (90 * u));
          x.beginPath();
          for (let px = 0; px <= W; px += 14 * u) {
            const yy = ly + G.sn(ph + px / (160 * u)) * bh * 0.06 + G.sn(ph * 2 + px / (40 * u)) * 0.8 * u;
            px ? x.lineTo(px, yy) : x.moveTo(px, yy);
          }
          x.stroke();
        }
        // 節
        if (i > 0 && r() < 0.8) {
          const kx = r() * W, ky = y0 + bh * (0.3 + r() * 0.4);
          for (let k = 4; k > 0; k--) {
            x.strokeStyle = G.col(base, 0.6, 0.25);
            x.lineWidth = 1 * u;
            x.beginPath(); x.ellipse(kx, ky, k * 5 * u * (bh / (60 * u)), k * 1.6 * u * (bh / (60 * u)), 0, 0, G.TAU); x.stroke();
          }
        }
        // 継ぎ目
        if (i > 0) {
          const jx = r() * W;
          x.fillStyle = 'rgba(40,22,10,0.55)'; x.fillRect(jx, y0, 1.5 * u, bh);
          x.fillStyle = 'rgba(40,22,10,0.7)'; x.fillRect(0, y0, W, 1.6 * u);
          x.fillStyle = 'rgba(255,220,170,0.18)'; x.fillRect(0, y0 + 1.6 * u, W, 1.2 * u);
        }
      }
      // 縁の光るふち
      x.fillStyle = 'rgba(255,236,200,0.55)'; x.fillRect(0, 0, W, 2 * u);
      // 外の明るさが映り込む・奥は暗い
      const sh = x.createLinearGradient(0, 0, 0, h);
      sh.addColorStop(0, 'rgba(255,240,215,0.22)');
      sh.addColorStop(0.25, 'rgba(255,240,215,0.05)');
      sh.addColorStop(0.7, 'rgba(30,15,5,0.05)');
      sh.addColorStop(1, 'rgba(30,15,5,0.38)');
      x.fillStyle = sh; x.fillRect(0, 0, W, h);
      // つや
      const gl = x.createRadialGradient(L.cx, h * 0.25, 0, L.cx, h * 0.25, W * 0.55);
      gl.addColorStop(0, 'rgba(255,250,235,0.16)'); gl.addColorStop(1, 'rgba(255,250,235,0)');
      x.fillStyle = gl; x.fillRect(0, 0, W, h);
      floorC = o.c; floorC.top = top;
    }

    // 軒と柱
    {
      const eb = L.eaveB;
      const o = off(W, eb + 4 * u), x = o.x;
      x.fillStyle = '#3a281b'; x.fillRect(0, 0, W, eb);
      // 垂木
      for (let px = -20 * u; px < W + 20 * u; px += 38 * u) {
        const lean = (px - L.cx) / W * 30 * u;
        const g = x.createLinearGradient(px, 0, px + 16 * u, 0);
        g.addColorStop(0, '#4a3322'); g.addColorStop(0.5, '#6d4c32'); g.addColorStop(1, '#3d2a1c');
        x.fillStyle = g;
        x.beginPath();
        x.moveTo(px - lean, 0); x.lineTo(px + 16 * u - lean, 0);
        x.lineTo(px + 16 * u, eb - 20 * u); x.lineTo(px, eb - 20 * u); x.closePath(); x.fill();
      }
      // 桁
      const bg = x.createLinearGradient(0, eb - 24 * u, 0, eb);
      bg.addColorStop(0, '#5a3d27'); bg.addColorStop(0.5, '#7b563a'); bg.addColorStop(1, '#4b321f');
      x.fillStyle = bg; x.fillRect(0, eb - 24 * u, W, 24 * u);
      x.fillStyle = 'rgba(0,0,0,0.25)'; x.fillRect(0, eb, W, 3 * u);
      frameC = o.c;
      // 柱
      const pw = 44 * u;
      for (const side of [0, 1]) {
        const po = off(pw, L.yE + 14 * u), px = 0;
        const x = po.x;
        if (side === 0) pillarLC = po.c; else pillarRC = po.c;
        const g = x.createLinearGradient(px, 0, px + pw, 0);
        g.addColorStop(0, '#7e5c3c'); g.addColorStop(0.25, '#c49e72'); g.addColorStop(0.6, '#a9845a'); g.addColorStop(1, '#5e4329');
        x.fillStyle = g; x.fillRect(px, eb, pw, L.yE + 14 * u - eb);
        const r = G.rng(side + 3);
        for (let k = 0; k < 9; k++) {
          x.strokeStyle = 'rgba(80,50,25,' + (0.1 + r() * 0.15) + ')';
          x.lineWidth = 1 * u;
          const lx = px + pw * (0.1 + 0.8 * r());
          x.beginPath(); x.moveTo(lx, eb);
          x.bezierCurveTo(lx + 3 * u, eb + 200 * u, lx - 3 * u, L.yE - 200 * u, lx + r() * 4 * u, L.yE + 14 * u);
          x.stroke();
        }
      }
    }
  };

  // ---------- 毎フレーム描く背景 ----------
  SC.update = function (dt) {
    const L = G.L, S = G.S;
    const boost = 1 + S.breeze * 3;
    for (const c of clouds) {
      c.x += c.v * boost * dt;
      if (c.x > L.W + 40 * L.u) c.x = -c.w - 40 * L.u;
    }
    if (S.light > 0) {
      sunCloud.dx += (60 + 260 * S.light) * L.u * dt;
      sunCloud.a = Math.max(0, 1 - S.light * 1.1);
    }
  };

  SC.drawSky = function (ctx, t) {
    const L = G.L, S = G.S, u = L.u;
    ctx.drawImage(skyC, 0, 0, L.W, L.yE);
    // 太陽
    const sx = L.sunX, sy = L.sunY;
    const lit = 0.35 + 0.65 * S.light;
    const hg = ctx.createRadialGradient(sx, sy, 0, sx, sy, 330 * u);
    hg.addColorStop(0, 'rgba(255,252,235,' + 0.95 * lit + ')');
    hg.addColorStop(0.08, 'rgba(255,248,220,' + 0.75 * lit + ')');
    hg.addColorStop(0.3, 'rgba(255,240,200,' + 0.22 * lit + ')');
    hg.addColorStop(1, 'rgba(255,240,200,0)');
    ctx.fillStyle = hg; ctx.fillRect(sx - 330 * u, sy - 330 * u, 660 * u, 660 * u);
    ctx.fillStyle = 'rgba(255,255,248,' + (0.6 + 0.4 * lit) + ')';
    ctx.beginPath(); ctx.arc(sx, sy, 24 * u, 0, G.TAU); ctx.fill();
    // 雲
    for (const c of clouds) ctx.drawImage(c.c, c.x, c.y, c.w, c.h);
    if (sunCloud.a > 0.01) {
      ctx.globalAlpha = sunCloud.a;
      ctx.drawImage(sunCloud.c, sx - sunCloud.w * 0.5 + sunCloud.dx, sy - sunCloud.h * 0.55, sunCloud.w, sunCloud.h);
      ctx.globalAlpha = 1;
    }
  };

  SC.drawTrees = function (ctx, t) {
    const L = G.L, S = G.S, u = L.u;
    const h = treesBackC.ch;
    const sw = 1 + S.breeze * 3;
    const base = L.treeTop + h;
    for (let i = 0; i < 2; i++) {
      const c = i ? treesFrontC : treesBackC;
      const k = (Math.sin(t * (0.6 + i * 0.25) + i) * 0.004 + G.sn(t * 0.4 + i * 7) * 0.006) * sw;
      ctx.setTransform(L.dpr, 0, k * L.dpr, L.dpr, -k * base * L.dpr, 0);
      ctx.drawImage(c, 0, L.treeTop, L.W, h);
    }
    ctx.setTransform(L.dpr, 0, 0, L.dpr, 0, 0);
    ctx.drawImage(fenceC, 0, L.fenceTop, L.W, L.fenceBot - L.fenceTop);
    ctx.drawImage(groundC, 0, L.groundTop, L.W, groundC.ch);
  };

  SC.drawFloor = function (ctx, t) {
    const L = G.L, S = G.S, u = L.u;
    ctx.drawImage(floorC, 0, floorC.top, L.W, floorC.ch);
    // 木漏れ日
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const amp = 0.05 + 0.09 * S.light;
    for (let i = 0; i < 9; i++) {
      const fx = G.hash2(i, 3), fy = G.hash2(i, 7);
      const x = fx * L.W + G.sn(t * 0.25 + i * 3.1) * 30 * u;
      const y = L.yE + 10 * u + fy * (L.H - L.yE) * 0.45;
      const rx = (50 + 60 * G.hash2(i, 9)) * u * (1 + fy), ry = rx * 0.22;
      const a = amp * (0.6 + 0.4 * G.noise(t * 0.7 + i * 5));
      const g = ctx.createRadialGradient(x, y, 0, x, y, rx);
      g.addColorStop(0, 'rgba(255,236,190,' + a + ')');
      g.addColorStop(1, 'rgba(255,236,190,0)');
      ctx.fillStyle = g;
      ctx.setTransform(L.dpr, 0, 0, L.dpr * (ry / rx), 0, y * L.dpr * (1 - ry / rx));
      ctx.beginPath(); ctx.arc(x, y, rx, 0, G.TAU); ctx.fill();
    }
    ctx.restore();
  };

  SC.drawFrame = function (ctx) {
    const L = G.L, pw = pillarLC.cw, ph = pillarLC.ch;
    ctx.drawImage(pillarLC, L.pillarL - pw / 2, 0, pw, ph);
    ctx.drawImage(pillarRC, L.pillarR - pw / 2, 0, pw, ph);
    ctx.drawImage(frameC, 0, 0, L.W, frameC.ch);
  };

  // 光の具合（はじめは少し薄曇り → 風で雲が流れて明るい日差し）
  SC.drawLight = function (ctx, t) {
    const L = G.L, S = G.S, u = L.u;
    if (S.light < 0.999) {
      ctx.save();
      ctx.globalCompositeOperation = 'multiply';
      const c = G.mix([206, 204, 214], [255, 255, 255], S.light);
      ctx.fillStyle = G.col(c);
      ctx.fillRect(0, 0, L.W, L.H);
      ctx.restore();
    }
    if (S.light > 0.01) {
      // 差し込む光の筋
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 5; i++) {
        const a0 = 2.0 + i * 0.16 + Math.sin(t * 0.2 + i) * 0.02;
        const len = 900 * u;
        const al = 0.035 * S.light * (0.6 + 0.4 * Math.sin(t * 0.5 + i * 2));
        const g = ctx.createLinearGradient(L.sunX, L.sunY, L.sunX + Math.cos(a0) * len, L.sunY + Math.sin(a0) * len);
        g.addColorStop(0, 'rgba(255,245,210,' + al + ')');
        g.addColorStop(1, 'rgba(255,245,210,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(L.sunX, L.sunY);
        ctx.lineTo(L.sunX + Math.cos(a0 - 0.05) * len, L.sunY + Math.sin(a0 - 0.05) * len);
        ctx.lineTo(L.sunX + Math.cos(a0 + 0.05) * len, L.sunY + Math.sin(a0 + 0.05) * len);
        ctx.closePath(); ctx.fill();
      }
      // 床の縁に当たる日なた
      const g2 = ctx.createLinearGradient(0, L.yE, 0, L.yE + 90 * u);
      g2.addColorStop(0, 'rgba(255,230,180,' + 0.16 * S.light + ')');
      g2.addColorStop(1, 'rgba(255,230,180,0)');
      ctx.fillStyle = g2; ctx.fillRect(0, L.yE, L.W, 90 * u);
      ctx.restore();
    }
  };
})();
