'use strict';
// 浮き輪の2人（手前＝プレイヤーの子：後ろ姿、向こう＝相手の子：正面）
(function () {
  const A15 = window.A15;
  const TAU = Math.PI * 2;
  const lerp = A15.lerp;
  const tmp = {};

  function hex(c) {
    const n = parseInt(c.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function rgb(a, k, alpha) {
    const r = Math.round(A15.clamp(a[0] * k, 0, 255)), g = Math.round(A15.clamp(a[1] * k, 0, 255)), b = Math.round(A15.clamp(a[2] * k, 0, 255));
    return alpha == null ? `rgb(${r},${g},${b})` : `rgba(${r},${g},${b},${alpha})`;
  }
  function mixc(a, b, t) { return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]; }
  function tones(c) {
    const a = hex(c);
    return { lite: rgb(mixc(a, [255, 255, 255], 0.55), 1), base: rgb(a, 1), dark: rgb(a, 0.62), deep: rgb(a, 0.45), a };
  }
  A15.tones = tones;

  const SKIN = hex('#f6c7a2');
  const SKIN_T = tones('#f6c7a2');
  const WATER = [70, 150, 170];

  A15.makeKid = function (o) {
    return Object.assign({
      x: 0, y: 0, z: 0, vz: 0, vx: 0,
      R: 0.38, tube: 0.095, size: 1, roll: 0, pitch: 0, ringRot: 0.2,
      ph: Math.random() * 10,
      armMode: 'rest', armT: 0, ext: 0, armSide: 1,
      kick: 0, kickPh: 0, cheer: 0, giggle: 0, blink: 0, blinkT: 2.5, mouth: 0,
      halo: 0, look: 0, splash: 0, facing: 1,
    }, o);
  };

  // ---------- 浮き輪 ----------
  function ringSamples(k, n) {
    const out = [];
    const Rc = k.R - k.tube, tb = k.tube;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU;
      const ca = Math.cos(a), sa = Math.sin(a);
      const pt = (r, h) => {
        const lx = ca * r, lz = sa * r;
        const ly = 0.022 + h + lz * k.pitch + lx * k.roll;
        return A15.project(k.x + lx, k.y + ly, k.z + lz, {});
      };
      const p = pt(Rc, 0);
      p.seg = Math.floor(((a / TAU + k.ringRot) * 8) % 8 + 8) % 2;
      p.out = pt(Rc + tb * 0.98, -tb * 0.1);
      p.inn = pt(Rc - tb * 0.98, -tb * 0.1);
      p.top = pt(Rc - tb * 0.12, tb * 0.9);
      out.push(p);
    }
    return out;
  }

  function halfRun(arr, cz, back) {
    const n = arr.length;
    const inH = (i) => (back ? arr[i].z >= cz : arr[i].z < cz);
    let start = -1;
    for (let i = 0; i < n; i++) if (inH(i) && !inH((i - 1 + n) % n)) { start = i; break; }
    if (start < 0) return [];
    const run = [];
    for (let j = 0; j < n; j++) { const i = (start + j) % n; if (!inH(i)) break; run.push(arr[i]); }
    // つなぎ目が切れないよう両はしを1つずつ広げる
    const a = (start - 1 + n) % n, b = (start + run.length) % n;
    return [arr[a]].concat(run, [arr[b]]);
  }

  function poly(ctx, pts, key) {
    ctx.beginPath();
    ctx.moveTo(pts[0][key].x, pts[0][key].y);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][key].x, pts[i][key].y);
    ctx.stroke();
  }

  function drawRingHalf(ctx, k, arr, cz, back) {
    const run = halfRun(arr, cz, back);
    if (run.length < 2) return;
    const depth = run.slice().sort((a, b) => b.z - a.z);
    for (const p of depth) {
      ctx.fillStyle = p.seg ? k.ringA.base : k.ringB.base;
      ctx.beginPath();
      ctx.arc(p.x, p.y, k.tube * p.s, 0, TAU);
      ctx.fill();
    }
    let s = 0;
    for (const p of run) s += p.s;
    s /= run.length;
    const tw = k.tube * s;
    ctx.save();
    ctx.beginPath();
    for (const p of run) { ctx.moveTo(p.x + k.tube * p.s, p.y); ctx.arc(p.x, p.y, k.tube * p.s, 0, TAU); }
    ctx.clip();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(40,20,50,0.26)';
    ctx.lineWidth = tw * 0.9;
    poly(ctx, run, 'out');
    ctx.strokeStyle = 'rgba(40,20,50,0.2)';
    ctx.lineWidth = tw * 0.7;
    poly(ctx, run, 'inn');
    ctx.strokeStyle = 'rgba(255,255,255,0.32)';
    ctx.lineWidth = tw * 0.75;
    poly(ctx, run, 'top');
    ctx.strokeStyle = 'rgba(255,255,255,0.6)';
    ctx.lineWidth = Math.max(1, tw * 0.2);
    poly(ctx, run, 'top');
    ctx.restore();
  }

  // 浮き輪の手前の水に沈んだ部分を水色にかげらせる
  function ringWaterline(ctx, k, c) {
    const rx = (k.R + 0.006) * c.s;
    const ry = rx * c.k;
    const dep = (k.tube - 0.022) * c.vs;
    ctx.save();
    ctx.globalCompositeOperation = 'source-atop';
    ctx.fillStyle = 'rgba(52,140,165,0.5)';
    ctx.beginPath();
    ctx.ellipse(c.x, c.wy, rx, ry, 0, 0, Math.PI);
    ctx.ellipse(c.x, c.wy + dep, rx, ry, 0, Math.PI, 0, true);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    // 水ぎわの光るふち
    ctx.strokeStyle = 'rgba(235,250,255,0.55)';
    ctx.lineWidth = Math.max(1, 0.008 * c.s);
    ctx.beginPath();
    ctx.ellipse(c.x, c.wy + 0.004 * c.vs, rx * 1.01, ry * 1.01, 0, 0.12, Math.PI - 0.12);
    ctx.stroke();
  }

  // ---------- 体の基準 ----------
  function frame(k) {
    const c = A15.project(k.x, k.y, k.z, {});
    const top = A15.project(k.x, k.y + 0.4, k.z, tmp);
    c.vs = (c.y - top.y) / 0.4;
    const cp = A15.cam.pos;
    const dist = Math.hypot(k.x - cp[0], k.y - cp[1], k.z - cp[2]);
    c.k = A15.clamp((cp[1] - k.y) / dist, 0.15, 1);
    c.wy = c.y;
    return c;
  }
  function P3(k, lx, ly, lz) {
    return A15.project(k.x + lx * k.size, k.y + ly * k.size, k.z + lz * k.size, {});
  }

  function contactShadow(ctx, k, c) {
    const rx = (k.R + 0.05) * c.s, ry = rx * c.k;
    const g = ctx.createRadialGradient(c.x, c.y, rx * 0.6, c.x, c.y, rx);
    g.addColorStop(0, 'rgba(10,50,70,0.22)');
    g.addColorStop(1, 'rgba(10,50,70,0)');
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.scale(1, ry / rx);
    ctx.translate(-c.x, -c.y);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(c.x, c.y, rx, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  function halo(ctx, k, c, t) {
    if (k.halo <= 0.01) return;
    const pulse = 0.5 + 0.5 * Math.sin(t * 4.2);
    const rx = (k.R + 0.06 + 0.04 * pulse) * c.s, ry = rx * c.k;
    ctx.save();
    ctx.strokeStyle = `rgba(255,255,240,${0.55 * k.halo * (0.5 + 0.5 * pulse)})`;
    ctx.lineWidth = 0.03 * c.s;
    ctx.shadowColor = 'rgba(255,255,220,0.9)';
    ctx.shadowBlur = 0.08 * c.s;
    ctx.beginPath();
    ctx.ellipse(c.x, c.y - 0.03 * c.vs, rx, ry, 0, 0, TAU);
    ctx.stroke();
    ctx.restore();
  }

  // ---------- 水の中の足 ----------
  function legs(ctx, k, t, swim) {
    const dir = k.facing;
    const kick = k.kick;
    const sw = Math.sin(k.kickPh);
    ctx.save();
    ctx.globalAlpha = 0.42;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (let side = -1; side <= 1; side += 2) {
      const ph = side * sw * kick;
      const hip = P3(k, side * 0.06, -0.16, 0);
      const knee = P3(k, side * 0.075, -0.33 + 0.05 * kick, -dir * (0.06 + 0.14 * kick) + ph * 0.08);
      const foot = P3(k, side * 0.08, -0.45 + 0.12 * kick, -dir * (0.1 + 0.3 * kick) + ph * 0.16);
      const wob = Math.sin(t * 3 + side) * 0.006 * hip.s;
      const col = mixc(SKIN, WATER, 0.42);
      ctx.strokeStyle = rgb(col, 1);
      ctx.lineWidth = 0.07 * k.size * hip.s;
      ctx.beginPath();
      ctx.moveTo(hip.x + wob, hip.y);
      ctx.quadraticCurveTo(knee.x - wob, knee.y, foot.x + wob, foot.y);
      ctx.stroke();
      ctx.fillStyle = rgb(col, 0.95);
      ctx.beginPath();
      ctx.ellipse(foot.x + wob, foot.y, 0.04 * k.size * foot.s, 0.028 * k.size * foot.s, 0, 0, TAU);
      ctx.fill();
    }
    // 水着のおしり
    const hp = P3(k, 0, -0.14, 0);
    ctx.fillStyle = rgb(mixc(k.suit.a, WATER, 0.45), 1);
    ctx.beginPath();
    ctx.ellipse(hp.x, hp.y, 0.12 * k.size * hp.s, 0.07 * k.size * hp.s, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  // ---------- うで ----------
  // 先が細くなる手足（カプセル）
  function limb(ctx, a, b, wa, wb, fill) {
    const dx = b.x - a.x, dy = b.y - a.y;
    const L = Math.hypot(dx, dy) || 1e-3;
    const nx = -dy / L, ny = dx / L;
    const ang = Math.atan2(dy, dx);
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(a.x + nx * wa, a.y + ny * wa);
    ctx.lineTo(b.x + nx * wb, b.y + ny * wb);
    ctx.arc(b.x, b.y, wb, ang + Math.PI / 2, ang - Math.PI / 2, true);
    ctx.lineTo(a.x - nx * wa, a.y - ny * wa);
    ctx.arc(a.x, a.y, wa, ang - Math.PI / 2, ang + Math.PI / 2, true);
    ctx.closePath();
    ctx.fill();
  }
  function shadedLimb(ctx, a, b, wa, wb) {
    const o = { x: 0, y: 0 };
    limb(ctx, a, b, wa + 0.8, wb + 0.8, 'rgba(170,105,80,0.55)');
    limb(ctx, a, b, wa, wb, SKIN_T.base);
    // 上側に光、下側に影
    o.x = a.x; o.y = a.y - wa * 0.35;
    const o2 = { x: b.x, y: b.y - wb * 0.35 };
    limb(ctx, o, o2, wa * 0.42, wb * 0.42, 'rgba(255,230,210,0.55)');
    const s1 = { x: a.x, y: a.y + wa * 0.55 }, s2 = { x: b.x, y: b.y + wb * 0.55 };
    limb(ctx, s1, s2, wa * 0.3, wb * 0.3, 'rgba(200,120,90,0.25)');
  }

  function arm(ctx, sh, el, hd, sA, sB, sleeve, noHand) {
    const w1 = 0.034 * sA, we = 0.027 * (sA + sB) / 2, w2 = 0.024 * sB;
    if (Math.hypot(el.x - sh.x, el.y - sh.y) > 0.5) shadedLimb(ctx, sh, el, w1, we);
    if (Math.hypot(hd.x - el.x, hd.y - el.y) > 0.5) shadedLimb(ctx, el, hd, we, w2);
    if (sleeve) {
      const m = { x: lerp(sh.x, el.x, 0.38), y: lerp(sh.y, el.y, 0.38) };
      limb(ctx, sh, m, w1 * 1.2, w1 * 1.12, sleeve);
    }
    if (noHand) return;
    // 手
    const hr = 0.036 * sB;
    const g = ctx.createRadialGradient(hd.x - hr * 0.3, hd.y - hr * 0.4, hr * 0.1, hd.x, hd.y, hr);
    g.addColorStop(0, '#ffe2cc');
    g.addColorStop(1, SKIN_T.base);
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(hd.x, hd.y, hr, 0, TAU); ctx.fill();
    ctx.strokeStyle = SKIN_T.dark;
    ctx.lineWidth = Math.max(0.8, 0.005 * sB);
    ctx.stroke();
  }

  function mid(a, b, dy) { return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 + dy, s: (a.s + b.s) / 2 }; }
  function lerpP(a, b, t) { return { x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t), s: lerp(a.s, b.s, t) }; }

  // うでの位置（画面）を計算。 part: 'fore'（体の後ろ側）/'upper' / 'all'
  function armPoints(k, other, t, side) {
    const dir = k.facing;
    const Rc = (k.R - k.tube) / k.size;
    const sh = P3(k, side * 0.125, 0.25, 0);
    const restEl = P3(k, side * Rc * 0.98, 0.12, dir * 0.02);
    const restHd = P3(k, side * Rc * 0.5, 0.125, dir * Rc * 0.86);
    let el = restEl, hd = restHd;
    if (k.ext > 0 && other) {
      const oR = other.R - other.tube;
      const tz = k.reachRel != null ? k.z + k.reachRel : other.z - dir * oR * 0.98;
      const tg = A15.project(other.x + side * 0.11, other.y + 0.11, tz, {});
      const e = k.ext;
      hd = lerpP(restHd, tg, e);
      el = lerpP(restEl, mid(sh, hd, -0.03 * sh.s), e);
    }
    if (k.cheer > 0) {
      const wv = Math.sin(t * 9 + side) * 0.05;
      const up = P3(k, side * (0.22 + wv), 0.68 + Math.abs(wv), dir * 0.04);
      const ue = P3(k, side * 0.22, 0.44, dir * 0.02);
      hd = lerpP(hd, up, k.cheer);
      el = lerpP(el, ue, k.cheer);
    }
    if (k.splash > 0 && side === k.armSide) {
      const sp = P3(k, side * 0.2, 0.02 + 0.15 * (1 - k.splash), dir * 0.42);
      hd = lerpP(hd, sp, k.splash);
      el = lerpP(el, mid(sh, hd, -0.01 * sh.s), k.splash);
    }
    return { sh, el, hd };
  }
  A15.armPoints = armPoints;

  // ---------- 手前の子（後ろ姿） ----------
  function playerTorso(ctx, k, c, t) {
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(k.roll * 0.6);
    ctx.scale(c.s * k.size, c.vs * k.size);
    const g = ctx.createLinearGradient(-0.14, 0, 0.14, 0);
    g.addColorStop(0, SKIN_T.dark); g.addColorStop(0.35, SKIN_T.base); g.addColorStop(0.8, SKIN_T.base); g.addColorStop(1, SKIN_T.dark);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-0.12, 0.04);
    ctx.bezierCurveTo(-0.135, -0.08, -0.14, -0.2, -0.115, -0.25);
    ctx.quadraticCurveTo(-0.08, -0.285, -0.04, -0.29);
    ctx.lineTo(0.04, -0.29);
    ctx.quadraticCurveTo(0.08, -0.285, 0.115, -0.25);
    ctx.bezierCurveTo(0.14, -0.2, 0.135, -0.08, 0.12, 0.04);
    ctx.closePath();
    ctx.fill();
    // 首
    ctx.fillStyle = SKIN_T.base;
    ctx.fillRect(-0.035, -0.34, 0.07, 0.07);
    // 水着（背中）
    const sg = ctx.createLinearGradient(-0.14, 0, 0.14, 0);
    sg.addColorStop(0, k.suit.dark); sg.addColorStop(0.4, k.suit.base); sg.addColorStop(1, k.suit.dark);
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.moveTo(-0.124, 0.04);
    ctx.bezierCurveTo(-0.134, -0.06, -0.136, -0.12, -0.128, -0.15);
    ctx.quadraticCurveTo(0, -0.1, 0.128, -0.15);
    ctx.bezierCurveTo(0.136, -0.12, 0.134, -0.06, 0.124, 0.04);
    ctx.closePath();
    ctx.fill();
    // ひも（交差）
    ctx.strokeStyle = k.suit.base;
    ctx.lineWidth = 0.022;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-0.075, -0.27); ctx.quadraticCurveTo(-0.02, -0.18, 0.08, -0.13);
    ctx.moveTo(0.075, -0.27); ctx.quadraticCurveTo(0.02, -0.18, -0.08, -0.13);
    ctx.stroke();
    // 水玉
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    const dots = [[-0.08, -0.06], [-0.02, -0.1], [0.05, -0.07], [0.1, -0.03], [-0.1, 0.0], [0.0, -0.03], [0.06, 0.01]];
    for (const d of dots) { ctx.beginPath(); ctx.arc(d[0], d[1], 0.011, 0, TAU); ctx.fill(); }
    ctx.restore();
  }

  function playerHead(ctx, k, c, t) {
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(k.roll * 0.8 + Math.sin(t * 1.3 + k.ph) * 0.03);
    ctx.scale(c.s * k.size, c.vs * k.size);
    const hy = -0.43 - 0.012 * Math.sin(t * 2.2 + k.ph) - 0.03 * k.cheer;
    // 耳
    ctx.fillStyle = SKIN_T.base;
    for (const s of [-1, 1]) { ctx.beginPath(); ctx.ellipse(s * 0.1, hy + 0.01, 0.022, 0.032, 0, 0, TAU); ctx.fill(); }
    // 頭（髪）
    const g = ctx.createRadialGradient(-0.03, hy - 0.05, 0.01, 0, hy, 0.12);
    g.addColorStop(0, '#6a4a3c'); g.addColorStop(0.45, '#3d2a22'); g.addColorStop(1, '#221510');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(0, hy, 0.103, 0.112, 0, 0, TAU);
    ctx.fill();
    // ふたつ結び
    const swing = Math.sin(t * 2.4 + k.ph) * 0.18 + k.vz * 0.25 + k.cheer * Math.sin(t * 10) * 0.3;
    for (const s of [-1, 1]) {
      ctx.save();
      ctx.translate(s * 0.088, hy - 0.045);
      ctx.rotate(-s * 0.4 + swing * 0.35);
      const hg = ctx.createLinearGradient(0, 0, 0, 0.16);
      hg.addColorStop(0, '#4a3329'); hg.addColorStop(1, '#2c1d17');
      ctx.fillStyle = hg;
      ctx.beginPath();
      ctx.moveTo(-0.024, 0);
      ctx.bezierCurveTo(-0.055, 0.06, -0.035, 0.13, 0.0, 0.17);
      ctx.bezierCurveTo(0.035, 0.13, 0.055, 0.06, 0.024, 0);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(140,100,80,0.5)';
      ctx.lineWidth = 0.004;
      ctx.beginPath(); ctx.moveTo(-0.005, 0.02); ctx.quadraticCurveTo(-0.018, 0.08, -0.002, 0.13); ctx.stroke();
      ctx.restore();
      // ゴム（ぽんぽん）
      const bx = s * 0.088, by = hy - 0.045;
      const bg = ctx.createRadialGradient(bx - 0.006, by - 0.008, 0.002, bx, by, 0.022);
      bg.addColorStop(0, '#ffd0e2'); bg.addColorStop(0.5, '#ff5f98'); bg.addColorStop(1, '#c2316a');
      ctx.fillStyle = bg;
      ctx.beginPath(); ctx.arc(bx, by, 0.022, 0, TAU); ctx.fill();
    }
    // つむじから分け目
    ctx.strokeStyle = 'rgba(205,160,130,0.55)';
    ctx.lineWidth = 0.005;
    ctx.beginPath(); ctx.moveTo(0, hy - 0.11); ctx.lineTo(0, hy + 0.02); ctx.stroke();
    // つや
    ctx.strokeStyle = 'rgba(255,235,220,0.28)';
    ctx.lineWidth = 0.012;
    ctx.beginPath(); ctx.arc(0, hy, 0.08, Math.PI * 1.15, Math.PI * 1.45); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, hy, 0.08, Math.PI * 1.55, Math.PI * 1.8); ctx.stroke();
    // えりあし
    ctx.fillStyle = '#2a1b15';
    ctx.beginPath();
    ctx.moveTo(-0.07, hy + 0.07);
    ctx.quadraticCurveTo(0, hy + 0.13, 0.07, hy + 0.07);
    ctx.lineTo(0.05, hy + 0.04);
    ctx.lineTo(-0.05, hy + 0.04);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // ---------- 向こうの子（正面） ----------
  function partnerTorso(ctx, k, c, t) {
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(k.roll * 0.6);
    ctx.scale(c.s * k.size, c.vs * k.size);
    // 首
    ctx.fillStyle = SKIN_T.dark;
    ctx.fillRect(-0.035, -0.34, 0.07, 0.07);
    // ラッシュガード
    const g = ctx.createLinearGradient(-0.14, 0, 0.14, 0);
    g.addColorStop(0, k.suit.dark); g.addColorStop(0.3, k.suit.base); g.addColorStop(0.75, k.suit.lite); g.addColorStop(1, k.suit.dark);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-0.12, 0.04);
    ctx.bezierCurveTo(-0.135, -0.08, -0.14, -0.2, -0.115, -0.25);
    ctx.quadraticCurveTo(-0.08, -0.285, -0.04, -0.295);
    ctx.quadraticCurveTo(0, -0.27, 0.04, -0.295);
    ctx.quadraticCurveTo(0.08, -0.285, 0.115, -0.25);
    ctx.bezierCurveTo(0.14, -0.2, 0.135, -0.08, 0.12, 0.04);
    ctx.closePath();
    ctx.fill();
    // 白いライン
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 0.016;
    ctx.beginPath();
    ctx.moveTo(-0.115, -0.2); ctx.quadraticCurveTo(0, -0.16, 0.115, -0.2);
    ctx.stroke();
    // えり
    ctx.strokeStyle = k.suit.deep;
    ctx.lineWidth = 0.01;
    ctx.beginPath(); ctx.moveTo(-0.04, -0.292); ctx.quadraticCurveTo(0, -0.26, 0.04, -0.292); ctx.stroke();
    ctx.restore();
  }

  function partnerHead(ctx, k, c, t) {
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(k.roll * 0.8 + Math.sin(t * 1.1 + k.ph) * 0.035 + k.giggle * Math.sin(t * 16) * 0.06);
    ctx.scale(c.s * k.size, c.vs * k.size);
    const hy = -0.43 - 0.012 * Math.sin(t * 2.0 + k.ph) - 0.03 * k.cheer;
    // 耳
    ctx.fillStyle = SKIN_T.base;
    for (const s of [-1, 1]) { ctx.beginPath(); ctx.ellipse(s * 0.102, hy + 0.012, 0.022, 0.03, 0, 0, TAU); ctx.fill(); }
    // 顔
    const fg = ctx.createRadialGradient(-0.03, hy - 0.01, 0.01, 0, hy + 0.01, 0.12);
    fg.addColorStop(0, '#ffe0c8'); fg.addColorStop(0.6, SKIN_T.base); fg.addColorStop(1, '#e3a985');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.ellipse(0, hy + 0.005, 0.102, 0.108, 0, 0, TAU);
    ctx.fill();
    // 水泳ぼうし
    const cg = ctx.createRadialGradient(-0.035, hy - 0.08, 0.005, 0, hy - 0.03, 0.13);
    cg.addColorStop(0, '#fff4b8'); cg.addColorStop(0.35, '#ffd33a'); cg.addColorStop(1, '#d9a10f');
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.ellipse(0, hy - 0.008, 0.108, 0.112, 0, Math.PI * 1.0, Math.PI * 2.0);
    ctx.quadraticCurveTo(0.1, hy + 0.0, 0.06, hy - 0.022);
    ctx.quadraticCurveTo(0, hy - 0.035, -0.06, hy - 0.022);
    ctx.quadraticCurveTo(-0.1, hy + 0.0, -0.108, hy - 0.008);
    ctx.closePath();
    ctx.fill();
    // ゴーグル（おでこ）
    ctx.strokeStyle = '#2a4f86';
    ctx.lineWidth = 0.012;
    ctx.beginPath(); ctx.ellipse(0, hy - 0.02, 0.106, 0.05, 0, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke();
    for (const s of [-1, 1]) {
      const gx = s * 0.036, gy = hy - 0.06;
      const lg = ctx.createLinearGradient(gx - 0.02, gy - 0.02, gx + 0.02, gy + 0.02);
      lg.addColorStop(0, '#bfe9ff'); lg.addColorStop(0.5, '#3a8fd6'); lg.addColorStop(1, '#1d4f8f');
      ctx.fillStyle = lg;
      ctx.strokeStyle = '#1f3f70';
      ctx.lineWidth = 0.007;
      ctx.beginPath(); ctx.ellipse(gx, gy, 0.028, 0.02, 0, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.8)';
      ctx.beginPath(); ctx.ellipse(gx - 0.01, gy - 0.007, 0.008, 0.004, -0.4, 0, TAU); ctx.fill();
    }
    // ほっぺ
    ctx.fillStyle = 'rgba(255,120,120,0.28)';
    for (const s of [-1, 1]) { ctx.beginPath(); ctx.ellipse(s * 0.062, hy + 0.045, 0.022, 0.014, 0, 0, TAU); ctx.fill(); }
    // 目
    const happy = Math.max(k.cheer, k.giggle);
    const ey = hy + 0.018;
    for (const s of [-1, 1]) {
      const ex = s * 0.038 + k.look * 0.006;
      if (happy > 0.5 || k.blink > 0.5) {
        ctx.strokeStyle = '#3a2518';
        ctx.lineWidth = 0.008;
        ctx.lineCap = 'round';
        ctx.beginPath();
        if (happy > 0.5) ctx.arc(ex, ey + 0.006, 0.014, Math.PI * 1.15, Math.PI * 1.85);
        else { ctx.moveTo(ex - 0.012, ey); ctx.lineTo(ex + 0.012, ey); }
        ctx.stroke();
      } else {
        ctx.fillStyle = '#2b1a12';
        ctx.beginPath(); ctx.ellipse(ex, ey, 0.0125, 0.016, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.beginPath(); ctx.arc(ex - 0.004, ey - 0.006, 0.0045, 0, TAU); ctx.fill();
      }
    }
    // 鼻
    ctx.fillStyle = 'rgba(214,140,110,0.6)';
    ctx.beginPath(); ctx.ellipse(0, hy + 0.04, 0.007, 0.005, 0, 0, TAU); ctx.fill();
    // 口
    const open = Math.max(k.mouth, happy * 0.8);
    if (open > 0.15) {
      ctx.fillStyle = '#9b3b3b';
      ctx.beginPath();
      ctx.moveTo(-0.026, hy + 0.06);
      ctx.quadraticCurveTo(0, hy + 0.06 + 0.045 * open, 0.026, hy + 0.06);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ff8f8f';
      ctx.beginPath(); ctx.ellipse(0, hy + 0.06 + 0.024 * open, 0.012, 0.007 * open + 0.002, 0, 0, TAU); ctx.fill();
    } else {
      ctx.strokeStyle = '#8a3b32';
      ctx.lineWidth = 0.007;
      ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(0, hy + 0.048, 0.022, Math.PI * 0.2, Math.PI * 0.8); ctx.stroke();
    }
    ctx.restore();
  }

  // ---------- まとめて描く ----------
  A15.drawKids = function (ctx, P, Q, t) {
    const cP = frame(P), cQ = frame(Q);
    const sP = ringSamples(P, 72), sQ = ringSamples(Q, 64);

    // 向こうの子
    halo(ctx, Q, cQ, t);
    contactShadow(ctx, Q, cQ);
    legs(ctx, Q, t);
    drawRingHalf(ctx, Q, sQ, cQ.z, true);
    const qa = [armPoints(Q, P, t, -1), armPoints(Q, P, t, 1)];
    partnerTorso(ctx, Q, cQ, t);
    if (Q.cheer > 0.3) for (const a of qa) arm(ctx, a.sh, a.el, a.hd, a.sh.s, a.hd.s, Q.suit.base);
    partnerHead(ctx, Q, cQ, t);
    drawRingHalf(ctx, Q, sQ, cQ.z, false);
    ringWaterline(ctx, Q, cQ);
    const qPush = Q.ext > 0.02;
    if (!qPush && Q.cheer <= 0.3) for (const a of qa) arm(ctx, a.sh, a.el, a.hd, a.sh.s, a.hd.s, Q.suit.base);

    // 手前の子
    halo(ctx, P, cP, t);
    contactShadow(ctx, P, cP);
    legs(ctx, P, t);
    drawRingHalf(ctx, P, sP, cP.z, true);
    if (qPush) for (const a of qa) arm(ctx, a.sh, a.el, a.hd, a.sh.s, a.hd.s, Q.suit.base);
    const pa = [armPoints(P, Q, t, -1), armPoints(P, Q, t, 1)];
    const pFwd = P.ext > 0.02 || P.cheer > 0.3 || P.splash > 0.05;
    // 休んでいるとき：前うでは体の向こう側
    if (!pFwd) for (const a of pa) arm(ctx, a.el, a.el, a.hd, a.el.s, a.hd.s, null);
    playerTorso(ctx, P, cP, t);
    if (pFwd) for (const a of pa) arm(ctx, a.sh, a.el, a.hd, a.sh.s, a.hd.s, null);
    else for (const a of pa) arm(ctx, a.sh, a.el, a.el, a.sh.s, a.el.s, null, true);
    playerHead(ctx, P, cP, t);
    drawRingHalf(ctx, P, sP, cP.z, false);
    ringWaterline(ctx, P, cP);
    return { cP, cQ };
  };
})();
