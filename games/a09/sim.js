// 砂場の高さ場シミュレーション（砂・岩・水・湿り）
(function (root) {
  'use strict';
  const NX = 192, NY = 120, N = NX * NY;

  const S = new Float32Array(N);   // 砂の高さ
  const R = new Float32Array(N);   // 岩の上面（0 = 岩なし）
  const T = new Float32Array(N);   // 地形 = max(S, R)
  const W = new Float32Array(N);   // 水深
  const WET = new Float32Array(N); // 湿り 0..1
  const B0 = new Float32Array(N);  // もともとの床の高さ（掘る深さの目安）
  const FL = new Float32Array(N), FR = new Float32Array(N), FT = new Float32Array(N), FB = new Float32Array(N);
  const VX = new Float32Array(N), VY = new Float32Array(N), FOAM = new Float32Array(N);
  const DS = new Float32Array(N);

  const MOUNT = { x: 64, y: 60, r: 18 };
  const ROCK = { x: 128, y: 58, rx: 9.5, ry: 11.5 };
  const BANK_X = 128;
  const POND = { x: 167, y: 62, r: 19 };
  const POOL = { x: 26, y: 50, rx: 21, ry: 25 };
  const HOSE = { x: 19, y: 40, r: 2.2 };
  
  // ---- 決定的ノイズ ----
  function hash(i, j, s) {
    let h = (i * 374761393 + j * 668265263 + s * 2147483647) | 0;
    h = (h ^ (h >>> 13)) * 1274126177 | 0;
    h = h ^ (h >>> 16);
    return (h >>> 0) / 4294967295;
  }
  function vnoise(x, y, s) {
    const i = Math.floor(x), j = Math.floor(y);
    const fx = x - i, fy = y - j;
    const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
    const a = hash(i, j, s), b = hash(i + 1, j, s), c = hash(i, j + 1, s), d = hash(i + 1, j + 1, s);
    return (a + (b - a) * ux) + ((c + (d - c) * ux) - (a + (b - a) * ux)) * uy;
  }
  function fbm(x, y, s) {
    let a = 0.5, t = 0;
    for (let o = 0; o < 4; o++) { t += a * vnoise(x, y, s + o * 17); x = x * 2.03 + 3.1; y = y * 2.03 + 7.7; a *= 0.5; }
    return t;
  }
  function smoothstep(a, b, x) { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }
  function smax(a, b, k) { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.max(a, b) + h * h * k * 0.25; }

  // 川の道すじ（子どもが掘った溝）：ホースの池 → 砂山 → 岩 → アヒルの池
  const PATH_PTS = [[22, 50], [40, 55], [52, 58], [64, 60], [78, 64], [94, 67], [110, 63], [128, 58], [144, 57], [158, 60], [168, 62]];
  const PATH = [];
  (function buildPath() {
    const P = PATH_PTS;
    for (let s = 0; s < P.length - 1; s++) {
      const p0 = P[Math.max(0, s - 1)], p1 = P[s], p2 = P[s + 1], p3 = P[Math.min(P.length - 1, s + 2)];
      for (let t = 0; t < 1; t += 0.05) {
        const t2 = t * t, t3 = t2 * t;
        const f = (a, b, c, d) => 0.5 * ((2 * b) + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
        PATH.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
      }
    }
    PATH.push(P[P.length - 1].slice());
    let acc = 0;
    PATH[0][2] = 0;
    for (let i = 1; i < PATH.length; i++) { acc += Math.hypot(PATH[i][0] - PATH[i - 1][0], PATH[i][1] - PATH[i - 1][1]); PATH[i][2] = acc; }
    for (const p of PATH) p[2] /= acc;
  })();
  function pathDist(x, y) {
    let best = 1e9, bs = 0;
    for (let i = 0; i < PATH.length - 1; i++) {
      const a = PATH[i], b = PATH[i + 1];
      const dx = b[0] - a[0], dy = b[1] - a[1];
      const l2 = dx * dx + dy * dy;
      let t = ((x - a[0]) * dx + (y - a[1]) * dy) / l2; t = t < 0 ? 0 : t > 1 ? 1 : t;
      const d = Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t);
      if (d < best) { best = d; bs = a[2] + (b[2] - a[2]) * t; }
    }
    return [best, bs];
  }

  const BASE = 7.5;
  function init() {
    for (let j = 0; j < NY; j++) {
      for (let i = 0; i < NX; i++) {
        const k = j * NX + i, x = i + 0.5, y = j + 0.5;
        let base = BASE + (fbm(x * 0.05, y * 0.05, 3) - 0.5) * 1.1 + (fbm(x * 0.45, y * 0.45, 41) - 0.5) * 0.14;
        // 枠ぎわは少し低い
        const de = Math.min(x, y, NX - x, NY - y);
        base += 0.4 * smoothstep(8, 0, de);
        let h = base;
        // 溝
        const pd = pathDist(x, y);
        const hw = 6.2 + 0.8 * Math.sin(pd[1] * 17);
        const fl = 3.9 - 0.9 * pd[1] + (fbm(x * 0.12, y * 0.12, 13) - 0.5) * 0.35;
        const prof = smoothstep(hw, hw * 0.3, pd[0]);
        h = h + (fl - h) * prof;
        // ホースの池
        const dpool = Math.hypot((x - POOL.x) / POOL.rx, (y - POOL.y) / POOL.ry);
        if (dpool < 1) h = Math.min(h, h + (2.9 + (fbm(x * 0.1, y * 0.1, 51) - 0.5) * 0.6 - h) * smoothstep(1, 0.42, dpool));
        // 岩の手前のふち（水がたまる）
        const dk = Math.hypot(x - 113, (y - 61) * 0.9) / 13;
        if (dk < 1) h -= 1.3 * Math.pow(1 - dk * dk, 2) * prof;
        // アヒルの池
        const dp = Math.hypot(x - POND.x, y - POND.y) / POND.r;
        if (dp < 1) h = Math.min(h, h + (0.9 - h) * smoothstep(1, 0.38, dp));
        const floorH = h;
        // 砂山
        const dm = Math.hypot(x - MOUNT.x, (y - MOUNT.y) * 1.05) / MOUNT.r;
        const lump = (fbm(x * 0.16, y * 0.16, 11) - 0.5) * 1.8;
        if (dm < 1) { const q = 1 - dm * dm; h = smax(h, 3.6 + (10.6 + lump) * q * q, 1.2); }
        S[k] = h;
        B0[k] = Math.min(floorH, 3.6);
        // 岩：ごつごつした楕円のドーム
        const ang = Math.atan2(y - ROCK.y, x - ROCK.x);
        const rr = 1 + 0.10 * Math.sin(ang * 3 + 0.7) + 0.06 * Math.sin(ang * 5 + 2.1) + (vnoise(Math.cos(ang) * 2 + 5, Math.sin(ang) * 2 + 5, 9) - 0.5) * 0.16;
        const dr = Math.hypot((x - ROCK.x) / ROCK.rx, (y - ROCK.y) / ROCK.ry) / rr;
        if (dr < 1) {
          const top = 4.6 + 9.8 * Math.pow(1 - dr * dr, 0.5) + (fbm(x * 0.35, y * 0.35, 21) - 0.5) * 1.2;
          if (top > S[k] + 0.25) { R[k] = top; S[k] = Math.min(S[k], top - 0.25); }
        }
        // 湿り：砂山は湿った砂で作ってある。溝の底も少ししめっている
        let wet = 0.05 + fbm(x * 0.05, y * 0.05, 31) * 0.08;
        if (dm < 1.1) wet = Math.max(wet, 0.5 * smoothstep(1.1, 0.6, dm));
        wet = Math.max(wet, 0.12 * prof);
        WET[k] = wet;
      }
    }
    // 子どもの足あと
    const prints = [[97, 112, -1.9], [93.5, 105, -2.0], [99, 98, -1.75], [95, 91, -1.95], [150, 104, -2.6], [143, 99, -2.4], [146, 92, -2.6], [60, 98, -1.4], [66, 93, -1.2]];
    prints.forEach((p, n) => footprint(p[0], p[1], p[2], n));
    for (let k = 0; k < N; k++) T[k] = Math.max(S[k], R[k]);
    // はじめの水：ホースの池にたまっている（砂山でせきとめられている）
    const level = 6.3;
    // ホースの池につながっている所だけに水を入れる
    const seen = new Uint8Array(N);
    const stack = [Math.floor(HOSE.y) * NX + Math.floor(HOSE.x)];
    seen[stack[0]] = 1;
    while (stack.length) {
      const k = stack.pop();
      const d = level - T[k];
      if (d <= 0) continue;
      W[k] = d; WET[k] = 1;
      const i = k % NX, j = (k - i) / NX;
      if (i > 0 && !seen[k - 1]) { seen[k - 1] = 1; stack.push(k - 1); }
      if (i < NX - 1 && !seen[k + 1]) { seen[k + 1] = 1; stack.push(k + 1); }
      if (j > 0 && !seen[k - NX]) { seen[k - NX] = 1; stack.push(k - NX); }
      if (j < NY - 1 && !seen[k + NX]) { seen[k + NX] = 1; stack.push(k + NX); }
    }
    for (let n = 0; n < 12; n++) spreadWet();
    let tv = 0; for (let k = 0; k < N; k++) tv += W[k];
    state.level = level;
    state.vmax = 30000;
    state.v0 = tv;
  }

  function footprint(cx, cy, ang, n) {
    const ca = Math.cos(ang), sa = Math.sin(ang);
    for (let j = Math.floor(cy - 8); j <= cy + 8; j++) for (let i = Math.floor(cx - 8); i <= cx + 8; i++) {
      if (i < 0 || j < 0 || i >= NX || j >= NY) continue;
      const k = j * NX + i, dx = i + 0.5 - cx, dy = j + 0.5 - cy;
      const u = dx * ca + dy * sa, v = -dx * sa + dy * ca;
      const fr = Math.hypot((u - 1.6) / 3.6, v / 2.2), hl = Math.hypot((u + 3.6) / 1.9, v / 1.8);
      const m = Math.min(fr, hl);
      if (m < 1) S[k] -= 0.38 * (1 - m * m);
      else if (m < 1.5) S[k] += 0.10 * Math.sin((m - 1) / 0.5 * Math.PI);
    }
  }

  function spreadWet() {
    for (let j = 1; j < NY - 1; j++) for (let i = 1; i < NX - 1; i++) {
      const k = j * NX + i;
      const a = (WET[k - 1] + WET[k + 1] + WET[k - NX] + WET[k + NX]) * 0.25 * 0.86;
      if (a > WET[k]) WET[k] = WET[k] + (a - WET[k]) * 0.5;
    }
  }

  // ---- 水（仮想パイプ法）----
  let srcScale = 1;
  const state = { totalV: 0, srcQ: 0, flowMt: 0, flowRk: 0, time: 0, vmax: 22000, rSat: 0.0012, level: 6.3 };

  function waterStep(dt) {
    const g = 9.8, damp = 0.997, gd = g * dt;
    for (let j = 0; j < NY; j++) {
      const row = j * NX;
      for (let i = 0; i < NX; i++) {
        const k = row + i;
        const w = W[k];
        const hk = T[k] + w;
        let fl = 0, fr = 0, ft = 0, fb = 0;
        if (i > 0) { fl = FL[k] * damp + gd * (hk - T[k - 1] - W[k - 1]); if (fl < 0) fl = 0; }
        if (i < NX - 1) { fr = FR[k] * damp + gd * (hk - T[k + 1] - W[k + 1]); if (fr < 0) fr = 0; }
        if (j > 0) { ft = FT[k] * damp + gd * (hk - T[k - NX] - W[k - NX]); if (ft < 0) ft = 0; }
        if (j < NY - 1) { fb = FB[k] * damp + gd * (hk - T[k + NX] - W[k + NX]); if (fb < 0) fb = 0; }
        const sum = fl + fr + ft + fb;
        if (sum > 0) {
          const K = w / (sum * dt);
          if (K < 1) { fl *= K; fr *= K; ft *= K; fb *= K; }
        }
        FL[k] = fl; FR[k] = fr; FT[k] = ft; FB[k] = fb;
      }
    }
    for (let j = 0; j < NY; j++) {
      const row = j * NX;
      for (let i = 0; i < NX; i++) {
        const k = row + i;
        const inL = i > 0 ? FR[k - 1] : 0, inR = i < NX - 1 ? FL[k + 1] : 0;
        const inT = j > 0 ? FB[k - NX] : 0, inB = j < NY - 1 ? FT[k + NX] : 0;
        const wOld = W[k];
        let wn = wOld + dt * (inL + inR + inT + inB - FL[k] - FR[k] - FT[k] - FB[k]);
        if (wn < 0) wn = 0;
        W[k] = wn;
        const da = Math.max(0.12, (wOld + wn) * 0.5);
        let vx = (inL - FL[k] + FR[k] - inR) * 0.5 / da;
        let vy = (inT - FT[k] + FB[k] - inB) * 0.5 / da;
        const sp = Math.hypot(vx, vy);
        if (sp > 14) { vx *= 14 / sp; vy *= 14 / sp; }
        VX[k] = vx; VY[k] = vy;
      }
    }
    // ホースの水
    const q = state.srcQ * dt;
    const r = HOSE.r;
    let wsum = 0;
    for (let j = Math.floor(HOSE.y - r); j <= Math.ceil(HOSE.y + r); j++) for (let i = Math.floor(HOSE.x - r); i <= Math.ceil(HOSE.x + r); i++) {
      const d = Math.hypot(i + 0.5 - HOSE.x, j + 0.5 - HOSE.y); if (d < r) wsum += 1 - d / r;
    }
    for (let j = Math.floor(HOSE.y - r); j <= Math.ceil(HOSE.y + r); j++) for (let i = Math.floor(HOSE.x - r); i <= Math.ceil(HOSE.x + r); i++) {
      const d = Math.hypot(i + 0.5 - HOSE.x, j + 0.5 - HOSE.y); if (d < r) W[j * NX + i] += q * (1 - d / r) / wsum;
    }
  }

  // 1フレームぶん（dt はシミュレーション秒）
  const P = { V0: 2.2, KE: 0.05 };
  let frameNo = 0;
  function update(dt, sub) {
    frameNo++;
    // 水の量で蛇口をしぼる
    let tv = 0;
    for (let k = 0; k < N; k++) tv += W[k];
    state.totalV = tv;
    // 蛇口：ホースの池の水面がもとの高さになるまで水を足す（あふれない）
    const hk = idx(HOSE.x, HOSE.y);
    const lv = T[hk] + W[hk];
    srcScale = Math.max(0, Math.min(1, (state.level - lv) / 0.35)) * Math.max(0, Math.min(1, (state.vmax - tv) / 1500));
    state.srcQ = 75 * srcScale + 1.5;
    const h = dt / sub;
    for (let s = 0; s < sub; s++) waterStep(h);
    state.time += dt;
    // 染みこみ・湿り・泡
    for (let k = 0; k < N; k++) {
      const w = W[k];
      if (w > 0.004) {
        const a = dt * (0.05 * (1 - WET[k]) + state.rSat);
        W[k] = w > a ? w - a : 0;
        WET[k] += (1 - WET[k]) * Math.min(1, dt * 1.2);
      } else {
        WET[k] -= WET[k] * dt * 0.0006;
      }
      const sp = Math.hypot(VX[k], VY[k]);
      const target = w > 0.05 ? Math.min(1, Math.max(0, (sp - 1.6) / 4)) : 0;
      FOAM[k] += (target - FOAM[k]) * Math.min(1, dt * 1.5);
    }
    erode(dt);
    relax(frameNo & 1);
    if (frameNo % 6 === 0) spreadWet();
    for (let k = 0; k < N; k++) T[k] = S[k] > R[k] ? S[k] : R[k];
    // 流れの観測（砂山の下流、岩の下流）
    state.flowMt = colFlux(84);
    state.flowRk = colFlux(143);
  }

  function colFlux(c) {
    let f = 0;
    for (let j = 0; j < NY; j++) { const k = j * NX + c; f += FR[k] - FL[k + 1]; }
    return f;
  }

  function erode(dt) {
    DS.fill(0);
    let any = false;
    for (let j = 1; j < NY - 1; j++) {
      for (let i = 1; i < NX - 1; i++) {
        const k = j * NX + i;
        if (R[k] > 0) continue;
        const d = W[k];
        if (d < 0.15) continue;
        const vx = VX[k], vy = VY[k];
        const sp = Math.hypot(vx, vy);
        if (sp < P.V0) continue;
        let e = P.KE * (Math.min(sp, 9) - P.V0) * dt * Math.min(1, d);
        const room = S[k] - 0.4;
        if (e > room) e = room;
        if (e > 0.06) e = 0.06;
        if (e <= 0) continue;
        const ti = i + Math.round(vx / sp * 2), tj = j + Math.round(vy / sp * 2);
        if (ti < 0 || tj < 0 || ti >= NX || tj >= NY) continue;
        const t = tj * NX + ti;
        if (R[t] > 0) continue;
        DS[k] -= e; DS[t] += e; any = true;
      }
    }
    if (any) for (let k = 0; k < N; k++) if (DS[k] !== 0) S[k] += DS[k];
  }

  function talusOf(k, n) {
    if (W[k] > 0.3 || W[n] > 0.3) return 0.85;
    const wet = (WET[k] + WET[n]) * 0.5;
    return 0.95 + wet * 1.35;
  }
  function relaxPair(k, n) {
    const d = S[k] - S[n];
    const ad = d < 0 ? -d : d;
    const tal = talusOf(k, n);
    if (ad > tal) {
      const m = (ad - tal) * 0.22;
      if (d > 0) { S[k] -= m; S[n] += m; } else { S[k] += m; S[n] -= m; }
    }
  }
  function relax(dir) {
    if (dir) {
      for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
        const k = j * NX + i; if (R[k] > 0) continue;
        if (i < NX - 1 && R[k + 1] === 0) relaxPair(k, k + 1);
        if (j < NY - 1 && R[k + NX] === 0) relaxPair(k, k + NX);
      }
    } else {
      for (let j = NY - 1; j >= 0; j--) for (let i = NX - 1; i >= 0; i--) {
        const k = j * NX + i; if (R[k] > 0) continue;
        if (i > 0 && R[k - 1] === 0) relaxPair(k, k - 1);
        if (j > 0 && R[k - NX] === 0) relaxPair(k, k - NX);
      }
    }
  }

  // ---- 掘る ----
  // ひとすくい：(x,y) を中心に、ax,ay 方向に長い楕円で砂をとる
  function scoop(x, y, ax, ay, lenR, widR, strength) {
    strength = strength || 1;
    let removed = 0, wetSum = 0;
    const rr = Math.max(lenR, widR) + 1;
    const i0 = Math.max(0, Math.floor(x - rr)), i1 = Math.min(NX - 1, Math.ceil(x + rr));
    const j0 = Math.max(0, Math.floor(y - rr)), j1 = Math.min(NY - 1, Math.ceil(y + rr));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const k = j * NX + i;
      if (R[k] > 0) continue;
      const dx = i + 0.5 - x, dy = j + 0.5 - y;
      const u = (dx * ax + dy * ay) / lenR, v = (-dx * ay + dy * ax) / widR;
      const r2 = u * u + v * v;
      if (r2 >= 1) continue;
      const prof = 1 - Math.pow(r2, 1.6);
      const depth = (2.0 + 0.62 * Math.max(0, S[k] - B0[k])) * prof * strength;
      const ns = Math.max(0.4, S[k] - depth);
      const got = S[k] - ns;
      if (got <= 0) continue;
      removed += got; wetSum += got * WET[k];
      S[k] = ns;
      // 中から出てくるしめった砂
      if (got > 0.4) WET[k] = Math.max(WET[k], 0.42 + 0.1 * prof);
      T[k] = Math.max(S[k], R[k]);
    }
    return { amount: removed, wet: removed > 0 ? wetSum / removed : 0.3 };
  }

  // 溝をひく（ドラッグ）
  function carve(x0, y0, x1, y1, hw, strength, sideMode) {
    strength = strength || 1; sideMode = sideMode || 0;
    const dx = x1 - x0, dy = y1 - y0;
    const len = Math.hypot(dx, dy);
    if (len < 0.01) return { amount: 0, wet: 0, left: 0, right: 0 };
    const ux = dx / len, uy = dy / len;
    const pad = hw + 1;
    const i0 = Math.max(0, Math.floor(Math.min(x0, x1) - pad)), i1 = Math.min(NX - 1, Math.ceil(Math.max(x0, x1) + pad));
    const j0 = Math.max(0, Math.floor(Math.min(y0, y1) - pad)), j1 = Math.min(NY - 1, Math.ceil(Math.max(y0, y1) + pad));
    let removed = 0, wetSum = 0;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const k = j * NX + i;
      if (R[k] > 0) continue;
      const px = i + 0.5 - x0, py = j + 0.5 - y0;
      let t = (px * ux + py * uy) / len; t = t < 0 ? 0 : t > 1 ? 1 : t;
      const qx = px - ux * len * t, qy = py - uy * len * t;
      const dd = Math.hypot(qx, qy) / hw;
      if (dd >= 1) continue;
      const prof = Math.pow(1 - dd * dd, 1.2);
      const depth = Math.min(S[k] - B0[k] + 0.3, (0.55 + 0.16 * Math.max(0, S[k] - B0[k])) * strength) * prof * Math.min(1, len / 2.5);
      const ns = Math.max(0.4, S[k] - depth);
      const got = S[k] - ns;
      if (got <= 0) continue;
      removed += got; wetSum += got * WET[k];
      S[k] = ns;
      if (got > 0.3) WET[k] = Math.max(WET[k], 0.4);
      T[k] = Math.max(S[k], R[k]);
    }
    if (removed > 0) {
      // 両脇に土手として盛る
      const nx = -uy, ny = ux;
      const off = hw + 2.6;
      const mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
      const w = removed > 0 ? wetSum / removed : 0.3;
      if (sideMode === 0) {
        deposit(mx + nx * off, my + ny * off, removed * 0.5, 3.2, w);
        deposit(mx - nx * off, my - ny * off, removed * 0.5, 3.2, w);
      } else {
        deposit(mx + nx * off * sideMode * 1.3, my + ny * off * sideMode * 1.3, removed, 4.2, w);
      }
    }
    return { amount: removed, wet: removed > 0 ? wetSum / removed : 0.3 };
  }

  function deposit(x, y, amount, rad, wet) {
    if (amount <= 0) return;
    const i0 = Math.max(0, Math.floor(x - rad)), i1 = Math.min(NX - 1, Math.ceil(x + rad));
    const j0 = Math.max(0, Math.floor(y - rad)), j1 = Math.min(NY - 1, Math.ceil(y + rad));
    let ws = 0;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const k = j * NX + i; if (R[k] > 0) continue;
      const d = Math.hypot(i + 0.5 - x, j + 0.5 - y) / rad; if (d >= 1) continue;
      const q = 1 - d * d; ws += q * q;
    }
    if (ws <= 0) return;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const k = j * NX + i; if (R[k] > 0) continue;
      const d = Math.hypot(i + 0.5 - x, j + 0.5 - y) / rad; if (d >= 1) continue;
      const q = 1 - d * d;
      const add = amount * q * q / ws;
      S[k] += add;
      if (wet !== undefined && W[k] < 0.05) WET[k] = WET[k] + (Math.max(WET[k], wet) - WET[k]) * Math.min(1, add);
      T[k] = Math.max(S[k], R[k]);
    }
  }

  // ---- 問い合わせ ----
  function idx(x, y) {
    const i = Math.min(NX - 1, Math.max(0, Math.floor(x))), j = Math.min(NY - 1, Math.max(0, Math.floor(y)));
    return j * NX + i;
  }
  function bilin(arr, x, y) {
    x -= 0.5; y -= 0.5;
    let i = Math.floor(x), j = Math.floor(y);
    let fx = x - i, fy = y - j;
    if (i < 0) { i = 0; fx = 0; } if (j < 0) { j = 0; fy = 0; }
    if (i >= NX - 1) { i = NX - 2; fx = 1; } if (j >= NY - 1) { j = NY - 2; fy = 1; }
    const k = j * NX + i;
    const a = arr[k], b = arr[k + 1], c = arr[k + NX], d = arr[k + NX + 1];
    return (a + (b - a) * fx) * (1 - fy) + (c + (d - c) * fx) * fy;
  }
  function isRock(x, y) { return R[idx(x, y)] > 0; }
  function nearestSand(x, y, maxR) {
    // 岩でない、いちばん近いところ（岩の脇）を探す
    let best = null, bd = 1e9;
    for (let a = 0; a < 48; a++) {
      const ang = a / 48 * Math.PI * 2;
      for (let r = 1; r < maxR; r += 0.75) {
        const px = x + Math.cos(ang) * r, py = y + Math.sin(ang) * r;
        if (px < 1 || py < 1 || px > NX - 1 || py > NY - 1) break;
        if (!isRock(px, py)) { if (r < bd) { bd = r; best = { x: px, y: py }; } break; }
      }
    }
    return best;
  }

  root.SIM = {
    NX, NY, N, S, R, T, W, WET, B0, VX, VY, FOAM, FL, FR, FT, FB,
    MOUNT, ROCK, BANK_X, POND, HOSE, P, state,
    init, update, scoop, carve, deposit, bilin, idx, isRock, nearestSand, pathDist, PATH, POOL, fbm, vnoise,
  };
})(typeof window !== 'undefined' ? window : globalThis);
