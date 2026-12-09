// a10 — シャボン玉（テーブルにのった小さな玉、宙に浮く玉、最後の大きな玉）
'use strict';
(function (A) {
  const U = A.U, cam = A.cam, T = A.T, air = A.air, SC = A.SC, TH = A.TH;
  const B = {};
  const P = (x, y, z) => cam.proj(x, y, z);
  const tw = { x: 0, y: 0, z: 0 }, ta = { x: 0, y: 0, z: 0 };

  let frames = null, glowImg = null;
  B.init = function () {
    frames = T.smallBubbles();
    glowImg = T.glow('255,255,255');
    B.bigCanvas = U.canvas(200, 200);
  };

  // ぬれたところ（こぼれたシャボン液）
  B.wet = { x: 0.13, z: 0.68, rx: 0.13, rz: 0.075, a: 1 };

  B.list = [];
  B.pops = [];
  // st: dome(テーブルの上の半球) / hover(じっと浮いている) / air / out / gone
  B.add = function (x, y, z, r, st, opt) {
    const b = { p: { x, y, z }, v: { x: 0, y: 0, z: 0 }, r, st, f: (Math.random() * 20) | 0, ph: U.rand(0, 10), lift: 0, anchor: { x, y, z }, age: 0, clutter: !(opt && opt.free), life: (opt && opt.life) || 0, wob: 0 };
    B.list.push(b);
    return b;
  };

  B.clutter = function () { let n = 0; for (const b of B.list) if (b.clutter && (b.st === 'dome' || b.st === 'hover' || (b.st === 'air' && b.p.z < SC.WALLZ - 0.05 && b.p.y < 0.55))) n++; return n; };

  B.pop = function (b) {
    if (b.st === 'gone') return;
    const wasDome = b.st === 'dome';
    b.st = 'gone';
    B.pops.push({ p: { x: b.p.x, y: b.p.y, z: b.p.z }, r: b.r, t: 0, dome: wasDome, drops: Array.from({ length: 9 }, () => ({ a: U.rand(0, U.TAU), s: U.rand(0.6, 1.2), up: U.rand(-0.3, 0.8) })) });
    A.S.pop();
  };

  B.update = function (dt, G) {
    const boost = G.assist;
    for (const b of B.list) {
      if (b.st === 'gone') continue;
      b.age += dt;
      b.f = (b.f + dt * 6) % 20;
      b.wob = Math.max(0, b.wob - dt * 2);
      if (b.st === 'dome') {
        air.jet(b.p.x, b.r * 0.6, b.p.z, tw);
        const w = Math.hypot(tw.x, tw.y, tw.z);
        if (w > 4.6 * boost) { B.pop(b); continue; }
        if (w > 0.3 / boost) {
          b.lift += (w - 0.3 / boost) * dt * 1.6 * boost;
          b.p.x += tw.x * 0.03 * dt; b.p.z += tw.z * 0.03 * dt;
          b.wob = Math.min(1, b.wob + dt * 4);
        }
        if (b.lift > 0.18 || G.sweepAll) {
          // テーブルからはなれて浮かぶ
          b.st = 'air';
          b.r *= 0.82;
          b.p.y = b.r + 0.003;
          b.v = { x: tw.x * 0.25, y: 0.35 + Math.min(w, 2) * 0.1, z: tw.z * 0.25 + 0.05 };
          if (G.sweepAll) b.v = { x: U.rand(-0.1, 0.1), y: 0.4, z: 0.45 };
          A.S.lift();
        }
        continue;
      }
      if (b.st === 'hover') {
        air.jet(b.p.x, b.p.y, b.p.z, tw);
        const w = Math.hypot(tw.x, tw.y, tw.z);
        b.p.x = b.anchor.x + Math.sin(G.t * 0.7 + b.ph) * 0.012;
        b.p.y = b.anchor.y + Math.sin(G.t * 0.9 + b.ph * 2) * 0.01;
        b.p.z = b.anchor.z + Math.cos(G.t * 0.5 + b.ph) * 0.008;
        if (w > 4.6 * boost) { B.pop(b); continue; }
        if (w > 0.25 / boost || G.sweepAll) {
          b.st = 'air';
          b.v = { x: tw.x * 0.3, y: 0.15 + Math.max(0, tw.y) * 0.2, z: tw.z * 0.3 + 0.05 };
          if (G.sweepAll) b.v = { x: U.rand(-0.1, 0.1), y: 0.35, z: 0.45 };
          A.S.lift();
        }
        continue;
      }
      if (b.st === 'air') {
        air.jet(b.p.x, b.p.y, b.p.z, tw);
        air.ambient(b.p.x, b.p.y, b.p.z, ta);
        const w = Math.hypot(tw.x, tw.y, tw.z);
        if (w > 5.0 * boost && b.age > 0.3) { B.pop(b); continue; }
        if (w > 0.4) b.wob = Math.min(1, b.wob + dt * 3);
        const tau = 0.35;
        const k = Math.min(1, dt / tau);
        const tx = tw.x * 0.8 + ta.x, ty = tw.y * 0.8 + ta.y * 1.1 - 0.035, tz = tw.z * 0.8 + ta.z * 1.1;
        b.v.x += (tx - b.v.x) * k; b.v.y += (ty - b.v.y) * k; b.v.z += (tz - b.v.z) * k;
        b.p.x += b.v.x * dt; b.p.y += b.v.y * dt; b.p.z += b.v.z * dt;
        if (b.life > 0) { b.life -= dt; if (b.life <= 0) { B.pop(b); continue; } }
        // テーブルにふれたら割れる
        if (b.p.y - b.r < 0 && TH.onTable(b.p.x, b.p.z)) { B.pop(b); continue; }
        // 窓
        if (b.p.z + b.r > SC.WALLZ - 0.02) {
          if (b.p.x > SC.OPEN.x0 + b.r && b.p.x < SC.OPEN.x1 - b.r && b.p.y > SC.WIN.y0 + b.r && b.p.y < SC.WIN.y1 - b.r) { b.st = 'out'; b.life = U.rand(3, 6); A.S.twinkle(); continue; }
          // 壁やガラスにあたったら、開いているほうへすべる
          b.p.z = SC.WALLZ - 0.02 - b.r;
          b.v.z = -Math.abs(b.v.z) * 0.2;
          b.v.x += (SC.OPEN.x0 + 0.35 - b.p.x) * 0.8 * dt * 10;
          b.v.y += (0.45 - b.p.y) * dt * 3;
          b.wob = 1;
        }
        if (b.p.y > 1.5 || b.p.z < -0.5 || Math.abs(b.p.x) > 1.3 || b.p.y < -0.6) B.pop(b);
        continue;
      }
      if (b.st === 'out') {
        b.v.x += (0.15 - b.v.x) * dt; b.v.y += (0.18 - b.v.y) * dt; b.v.z += (0.3 - b.v.z) * dt;
        b.p.x += b.v.x * dt; b.p.y += b.v.y * dt; b.p.z += b.v.z * dt;
        b.life -= dt;
        if (b.life <= 0) { b.st = 'gone'; B.pops.push({ p: { ...b.p }, r: b.r, t: 0, out: true, drops: [] }); }
      }
    }
    for (let i = B.pops.length - 1; i >= 0; i--) { B.pops[i].t += dt; if (B.pops[i].t > 0.6) B.pops.splice(i, 1); }
    // ぬれたところは玉がなくなると乾いていく
    let domes = 0; for (const b of B.list) if (b.st === 'dome') domes++;
    if (domes === 0) B.wet.a = Math.max(0, B.wet.a - dt * 0.25);
    // 小さな玉の上限
    if (B.list.length > 60) B.list = B.list.filter((b) => b.st !== 'gone');
  };

  // テーブルのぬれたところ（つやつや）
  B.drawWet = function (ctx) {
    const w = B.wet;
    if (w.a <= 0.01) return;
    const pts = [];
    for (let i = 0; i < 36; i++) {
      const a = (i / 36) * U.TAU;
      const rr = 1 + Math.sin(a * 3 + 1) * 0.12 + Math.sin(a * 5) * 0.07;
      pts.push(P(w.x + Math.cos(a) * w.rx * rr, 0, w.z + Math.sin(a) * w.rz * rr));
    }
    ctx.save();
    ctx.globalAlpha = w.a;
    ctx.beginPath(); pts.forEach((q, i) => (i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y))); ctx.closePath();
    ctx.fillStyle = 'rgba(120,80,40,0.10)'; ctx.fill();
    ctx.clip();
    const c = P(w.x, 0, w.z);
    const gr = ctx.createLinearGradient(0, c.y - w.rz * c.k, 0, c.y + w.rz * c.k);
    gr.addColorStop(0, 'rgba(255,250,240,0.35)'); gr.addColorStop(0.5, 'rgba(255,250,240,0.05)'); gr.addColorStop(1, 'rgba(255,250,240,0.15)');
    ctx.fillStyle = gr; ctx.fillRect(c.x - 400, c.y - 200, 800, 400);
    ctx.restore();
  };

  // 宙にある玉の影
  B.shadow = function (g) {
    for (const b of B.list) {
      if (b.st === 'gone' || b.st === 'out') continue;
      if (SC.inSun(b.p.x, b.p.y, b.p.z) < 0.3) continue;
      const s = SC.shadowOnTable(b.p);
      if (!TH.onTable(s.x, s.z)) continue;
      const p = P(s.x, 0, s.z);
      const r = b.r * p.k;
      // 玉の影は輪のように見える（ふちが濃い）
      g.strokeStyle = 'rgba(0,0,0,0.22)';
      g.lineWidth = Math.max(1, r * 0.25);
      g.beginPath(); g.ellipse(p.x, p.y, r, r * 0.6, 0, 0, U.TAU); g.stroke();
    }
  };

  // 光が集まる点（シャボン玉のレンズ効果のような明るい点）
  B.drawCaustics = function (ctx) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const b of B.list) {
      if (b.st !== 'hover' && b.st !== 'air' && b.st !== 'dome') continue;
      if (SC.inSun(b.p.x, b.p.y, b.p.z) < 0.3) continue;
      const s = SC.shadowOnTable(b.p);
      if (!TH.onTable(s.x, s.z)) continue;
      const p = P(s.x, 0, s.z);
      const r = b.r * p.k * 0.5;
      ctx.globalAlpha = 0.25;
      ctx.drawImage(glowImg, p.x - r, p.y - r * 0.6, r * 2, r * 1.2);
    }
    ctx.restore();
  };

  B.drawOne = function (ctx, b) {
    if (b.st === 'gone') return;
    const p = P(b.p.x, b.p.y, b.p.z);
    if (p.d < 0.05) return;
    const r = b.r * p.k;
    const img = frames[b.f | 0];
    const wob = b.wob * 0.08 * Math.sin(b.age * 20);
    ctx.save();
    ctx.globalAlpha = b.st === 'out' ? Math.min(1, b.life) : 1;
    if (b.st === 'dome') {
      // 半球：テーブルの面より上だけ
      const base = [];
      for (let i = 0; i <= 24; i++) { const a = (i / 24) * Math.PI; base.push(P(b.p.x + Math.cos(a) * b.r, 0, b.p.z - Math.sin(a) * b.r)); }
      ctx.beginPath();
      ctx.moveTo(p.x - r * 1.05, p.y);
      ctx.arc(p.x, p.y, r * 1.05, Math.PI, 0);
      for (let i = 0; i <= 24; i++) ctx.lineTo(base[i].x, base[i].y);
      ctx.closePath();
      ctx.clip();
      ctx.translate(p.x, p.y);
      ctx.scale(1 + wob, 1 - wob);
      ctx.drawImage(img, -r, -r, r * 2, r * 2);
      ctx.restore();
      // ふちの白い輪
      ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 1;
      ctx.beginPath(); for (let i = 0; i <= 24; i++) (i ? ctx.lineTo(base[i].x, base[i].y) : ctx.moveTo(base[i].x, base[i].y)); ctx.stroke();
      return;
    }
    ctx.translate(p.x, p.y);
    ctx.scale(1 + wob, 1 - wob);
    ctx.drawImage(img, -r, -r, r * 2, r * 2);
    ctx.restore();
  };

  B.drawPops = function (ctx, outside) {
    for (const q of B.pops) {
      if (!!q.out !== !!outside) continue;
      const p = P(q.p.x, q.p.y, q.p.z);
      const r = q.r * p.k;
      const t = q.t / 0.6;
      ctx.strokeStyle = `rgba(255,255,255,${(1 - t) * 0.6})`;
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(p.x, p.y, r * (1 + t * 0.6), 0, U.TAU); ctx.stroke();
      ctx.fillStyle = `rgba(255,255,255,${(1 - t) * 0.9})`;
      for (const d of q.drops) {
        const rr = r * (1 + t * 1.4 * d.s);
        ctx.fillRect(p.x + Math.cos(d.a) * rr, p.y + Math.sin(d.a) * rr * 0.8 - d.up * t * r + t * t * r * 1.5, 1.5, 1.5);
      }
    }
  };

  // =========================================================
  // 大きなシャボン玉
  // =========================================================
  const BB = {
    st: 'none',      // none / grow / fly / float
    r: 0, p: { x: 0, y: 0, z: 0 }, v: { x: 0, y: 0, z: 0 },
    t: 0, wob: 0, wobV: 0, home: { x: -0.02, y: 0.25, z: 0.50 },
  };
  B.big = BB;
  B.R_MAX = 0.13;

  B.bigUpdate = function (dt, G) {
    BB.t += dt;
    if (BB.st === 'none') return;
    // ゆらゆら（形が少しゆがむ）
    BB.wobV += (-60 * BB.wob - 2.5 * BB.wobV) * dt;
    BB.wob += BB.wobV * dt;
    if (BB.st === 'fly' || BB.st === 'float') {
      air.jet(BB.p.x, BB.p.y, BB.p.z, tw);
      const w = Math.hypot(tw.x, tw.y, tw.z);
      if (w > 0.3) { BB.wobV += w * dt * 3; }
      // 家のあたたかい空気でゆっくり浮かび、ゆるくもとの場所へ
      const h = BB.home;
      const sx = Math.sin(BB.t * 0.23) * 0.10 + Math.sin(BB.t * 0.51) * 0.04;
      const sy = Math.sin(BB.t * 0.31 + 1) * 0.035;
      const sz = Math.sin(BB.t * 0.19 + 2) * 0.05;
      const kk = BB.st === 'fly' ? 1.2 : 0.9;
      const ax = (h.x + sx - BB.p.x) * kk + tw.x * 0.6;
      const ay = (h.y + sy - BB.p.y) * kk + tw.y * 0.4;
      const az = (h.z + sz - BB.p.z) * kk + tw.z * 0.6;
      BB.v.x += (ax - BB.v.x * 1.6) * dt; BB.v.y += (ay - BB.v.y * 1.6) * dt; BB.v.z += (az - BB.v.z * 1.6) * dt;
      BB.p.x += BB.v.x * dt; BB.p.y += BB.v.y * dt; BB.p.z += BB.v.z * dt;
      // 部屋からは出ない
      BB.p.z = U.clamp(BB.p.z, 0.25, SC.WALLZ - BB.r - 0.03);
      BB.p.y = U.clamp(BB.p.y, BB.r + 0.03, 0.9);
      BB.p.x = U.clamp(BB.p.x, -0.6, 0.6);
      if (BB.st === 'fly' && BB.t > 2.2) BB.st = 'float';
    }
    void G;
  };

  // 大きな玉をストローの先で育てる
  B.bigGrow = function (tip, dir, k) {
    BB.st = 'grow';
    BB.r = Math.max(0.004, B.R_MAX * k);
    const d = U.norm({ x: dir.x, y: dir.y * 0.3 + 0.12, z: dir.z });
    BB.p = { x: tip.x + d.x * BB.r * 0.96, y: tip.y + d.y * BB.r * 0.96 + BB.r * 0.12, z: tip.z + d.z * BB.r * 0.96 };
  };
  B.bigRelease = function (dir) {
    BB.st = 'fly';
    BB.t = 0;
    BB.v = { x: dir.x * 0.15, y: 0.12, z: Math.max(0.1, dir.z * 0.18) };
    BB.wobV = 3;
  };

  B.drawBig = function (ctx) {
    if (BB.st === 'none') return;
    const p = P(BB.p.x, BB.p.y, BB.p.z);
    const r = BB.r * p.k;
    if (r < 1) return;
    // 解像度は画面の大きさに合わせる（重くなりすぎないよう上限あり）
    const S = U.clamp(Math.round(r * 2 * cam.dpr * 0.55 / 8) * 8, 48, 216);
    // 膜の模様はゆっくり流れるので、30回/秒ほどの描き直しで十分
    if (S !== B.bigS || Math.abs(BB.t - (B.bigT || -9)) > 1 / 32) {
      B.bigS = S; B.bigT = BB.t;
      T.bubbleImage(S, BB.t * 1.0 + 3, 1.7, { canvas: B.bigCanvas, base: 520, amp: 340 });
    }
    const wob = BB.wob * 0.05;
    ctx.save();
    // まわりのやわらかい光
    if (BB.st !== 'grow' || BB.r > 0.06) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.10 + SC.glow * 0.10;
      ctx.drawImage(glowImg, p.x - r * 1.6, p.y - r * 1.6, r * 3.2, r * 3.2);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
    }
    ctx.translate(p.x, p.y);
    ctx.rotate(Math.sin(BB.t * 0.7) * 0.05);
    ctx.scale(1 + wob, 1 - wob);
    ctx.drawImage(B.bigCanvas, 0, 0, S, S, -r, -r, r * 2, r * 2);
    ctx.restore();
  };

  // 虹色の光の点（テーブルと壁にうつる）
  B.rainbow = [];
  B.initRainbow = function () {
    B.rainbow = [];
    for (let i = 0; i < 26; i++) {
      B.rainbow.push({ ph: U.rand(0, 10), sp: U.rand(0.2, 0.5), on: i < 14 ? 'table' : 'wall', ox: U.rand(-0.4, 0.4), oz: U.rand(-0.3, 0.2), oy: U.rand(-0.25, 0.3), s: U.rand(0.035, 0.07), hue: U.rand(0, 360) });
    }
  };
  B.drawRainbow = function (ctx, k) {
    if (k <= 0) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const t = BB.t;
    for (const q of B.rainbow) {
      let p, w;
      const dx = Math.sin(t * q.sp + q.ph) * 0.05;
      let ang = 0.35;
      if (q.on === 'table') {
        const s = SC.shadowOnTable(BB.p);
        const x = s.x + q.ox + dx + (BB.p.x - s.x) * 0.3, z = U.clamp(s.z + q.oz + Math.cos(t * q.sp * 0.8 + q.ph) * 0.03, 0.05, 0.82);
        if (SC.inSun(x, 0, z) < 0.3) continue;
        p = P(x, 0, z); w = q.s * p.k;
        ang = -0.25 + q.ph * 0.05;
      } else {
        const x = BB.p.x * 0.6 + q.ox * 2.2 + dx, y = 0.75 + q.oy * 1.5 + Math.cos(t * q.sp + q.ph) * 0.04;
        if (x > SC.WIN.x0 - 0.05 && x < SC.WIN.x1 + 0.05 && y > SC.WIN.y0 - 0.1 && y < SC.WIN.y1 + 0.05) continue;
        p = P(x, y, SC.WALLZ - 0.01); w = q.s * p.k * 0.9;
        ang = 1.2 + q.ph * 0.03;
      }
      const tw2 = 0.55 + 0.45 * Math.sin(t * 1.7 + q.ph * 3);
      const a = 0.42 * k * tw2;
      // 小さな虹の筋（プリズムの光のよう）
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(ang);
      const gr = ctx.createLinearGradient(0, -w * 0.18, 0, w * 0.18);
      gr.addColorStop(0, 'rgba(255,40,60,0)');
      gr.addColorStop(0.18, `rgba(255,60,60,${a})`);
      gr.addColorStop(0.35, `rgba(255,190,40,${a})`);
      gr.addColorStop(0.5, `rgba(120,255,90,${a})`);
      gr.addColorStop(0.68, `rgba(60,150,255,${a})`);
      gr.addColorStop(0.85, `rgba(150,70,255,${a})`);
      gr.addColorStop(1, 'rgba(150,70,255,0)');
      ctx.fillStyle = gr;
      ctx.beginPath();
      ctx.ellipse(0, 0, w * 0.5, w * 0.18, 0, 0, U.TAU);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  };

  // ストローの先についた膜
  B.drawFilm = function (ctx, tip, dir, k, t) {
    const p = P(tip.x + dir.x * 0.002, tip.y + dir.y * 0.002, tip.z + dir.z * 0.002);
    const r = 0.0045 * p.k;
    const hue = (t * 120) % 360;
    ctx.save();
    ctx.fillStyle = `hsla(${hue},80%,75%,${0.35 * k})`;
    ctx.strokeStyle = `rgba(255,255,255,${0.7 * k})`;
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.ellipse(p.x, p.y, r * 1.1, r * 1.1, 0, 0, U.TAU); ctx.fill(); ctx.stroke();
    // きらっ
    const sp = (Math.sin(t * 3) * 0.5 + 0.5) * k;
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = sp * 0.8;
    ctx.drawImage(glowImg, p.x - r * 3, p.y - r * 3, r * 6, r * 6);
    ctx.restore();
  };

  A.B = B;
})(window.A);
