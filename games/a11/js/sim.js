// a11 じょうろの水かけ道ひらき — 庭の地形と水・砂・湿り気のシミュレーション
// 浅水方程式（バーチャルパイプ法）＋砂の浸食・運搬・崩れ＋土の湿り気
'use strict';
(function (G) {
  const NX = 150, NZ = 100, L = 0.02, X0 = -0.2, Z0 = -0.04, N = NX * NZ, A = L * L;
  const GRASS = 0, SOIL = 1, SAND = 2, SOLID = 3, STONE = 4;
  const GRAV = 9.81;

  // ---------- noise ----------
  function hash2(i, j) {
    let h = (Math.imul(i | 0, 374761393) + Math.imul(j | 0, 668265263)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }
  function vnoise(x, z) {
    const i = Math.floor(x), j = Math.floor(z), fx = x - i, fz = z - j;
    const sx = fx * fx * (3 - 2 * fx), sz = fz * fz * (3 - 2 * fz);
    const a = hash2(i, j), b = hash2(i + 1, j), c = hash2(i, j + 1), d = hash2(i + 1, j + 1);
    return a + (b - a) * sx + (c - a) * sz + (a - b - c + d) * sx * sz;
  }
  function fbm(x, z) {
    return vnoise(x, z) * 0.5 + vnoise(x * 2.1 + 5.2, z * 2.1 + 1.3) * 0.3 + vnoise(x * 4.3 + 2.7, z * 4.3 + 9.1) * 0.2;
  }
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const mix = (a, b, t) => a + (b - a) * t;
  const smoothstep = (e0, e1, x) => { const t = clamp((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); };
  function smax(a, b, k) { const h = clamp(0.5 + 0.5 * (b - a) / k, 0, 1); return mix(a, b, h) + k * h * (1 - h); }
  function smin(a, b, k) { return -smax(-a, -b, k); }

  // ---------- layout (meters) ----------
  const BED = { x0: 0.10, x1: 1.20, z0: 0.10, z1: 0.78, b: 0.06, soilY: 0.046, top: 0.088 };
  const BOX = { x0: 1.34, x1: 2.52, z0: 0.10, z1: 1.36, b: 0.04, top: 0.13 };
  const LAKE = { x: 1.66, z: 0.33, rx: 0.27, rz: 0.17, level: 0.066 };
  const MOUNT = { x: 1.80, z: 0.66, peak: 0.30, slope: 0.95 };
  const POND = { x: 2.17, z: 1.08, rx: 0.25, rz: 0.17 };
  const PATH = [[1.74, 0.44], [1.79, 0.60], [1.85, 0.78], [1.96, 0.93], [2.08, 1.02], [2.17, 1.07]];
  const STONES = [
    { x: 0.40, z: 1.50, r: 0.115, h: 0.022, seed: 1 },
    { x: 0.74, z: 1.26, r: 0.105, h: 0.020, seed: 2 },
    { x: 1.05, z: 1.02, r: 0.10, h: 0.020, seed: 3 },
  ];
  const HOME = { x: 0.86, z: 1.55 }; // じょうろの置き場所（芝生の上）

  // path helpers
  const PATHLEN = [];
  (function () { let s = 0; PATHLEN.push(0); for (let i = 1; i < PATH.length; i++) { s += Math.hypot(PATH[i][0] - PATH[i - 1][0], PATH[i][1] - PATH[i - 1][1]); PATHLEN.push(s); } })();
  const PATHTOTAL = PATHLEN[PATHLEN.length - 1];
  function pathDist(x, z) {
    let best = 1e9, bs = 0, bdx = 0, bdz = 0;
    for (let i = 1; i < PATH.length; i++) {
      const ax = PATH[i - 1][0], az = PATH[i - 1][1], bx = PATH[i][0], bz = PATH[i][1];
      const ex = bx - ax, ez = bz - az, ll = ex * ex + ez * ez;
      const t = clamp(((x - ax) * ex + (z - az) * ez) / ll, 0, 1);
      const px = ax + ex * t, pz = az + ez * t, d = Math.hypot(x - px, z - pz);
      if (d < best) { best = d; bs = (PATHLEN[i - 1] + Math.sqrt(ll) * t) / PATHTOTAL; const il = 1 / Math.sqrt(ll); bdx = ex * il; bdz = ez * il; }
    }
    return { d: best, s: bs, dx: bdx, dz: bdz };
  }
  function pathPoint(s) {
    const target = clamp(s, 0, 1) * PATHTOTAL;
    for (let i = 1; i < PATH.length; i++) {
      if (target <= PATHLEN[i] || i === PATH.length - 1) {
        const t = clamp((target - PATHLEN[i - 1]) / (PATHLEN[i] - PATHLEN[i - 1]), 0, 1);
        return [mix(PATH[i - 1][0], PATH[i][0], t), mix(PATH[i - 1][1], PATH[i][1], t)];
      }
    }
    return PATH[PATH.length - 1];
  }
  function trenchBottom(s) { return mix(0.026, 0.006, s); }

  function sandSurface(x, z) {
    let s = 0.088 + 0.010 * (fbm(x * 6, z * 6) - 0.5) + 0.006 * (fbm(x * 17 + 3, z * 17) - 0.5);
    // 枠ぎわは少し高く盛られている
    const ex = Math.min(x - (BOX.x0 + BOX.b), BOX.x1 - BOX.b - x), ez = Math.min(z - (BOX.z0 + BOX.b), BOX.z1 - BOX.b - z);
    s += 0.012 * (1 - smoothstep(0, 0.12, Math.min(ex, ez)));
    // 池（掘ったくぼみ）
    const lx = (x - LAKE.x) / LAKE.rx, lz = (z - LAKE.z) / LAKE.rz, le = lx * lx + lz * lz;
    s = mix(s, 0.006 + 0.004 * fbm(x * 11, z * 11), smoothstep(1.3, 0.35, le));
    // 下の池（行き先）
    const px = (x - POND.x) / POND.rx, pz = (z - POND.z) / POND.rz, pe = px * px + pz * pz;
    s = Math.min(s, mix(s, 0.004, smoothstep(1.3, 0.3, pe)));
    // 水路（みぞ）
    const pd = pathDist(x, z), hw = 0.08;
    if (pd.d < hw * 1.6) {
      const b = trenchBottom(pd.s);
      const prof = b + (s - b) * smoothstep(0.0, 1.0, Math.pow(pd.d / (hw * 1.15), 2));
      s = Math.min(s, prof);
    }
    // 砂山（水路をふさいでいる）
    const r = Math.hypot((x - MOUNT.x) * 1.0, (z - MOUNT.z) * 1.12);
    const m = MOUNT.peak - MOUNT.slope * Math.sqrt(r * r + 0.0016) + 0.004 * (fbm(x * 30, z * 30) - 0.5);
    s = smax(s, m, 0.025);
    return Math.max(0.002, s);
  }

  // ---------- state ----------
  const W = {
    NX, NZ, L, X0, Z0, N, A,
    GRASS, SOIL, SAND, SOLID, STONE,
    BED, BOX, LAKE, MOUNT, POND, PATH, STONES, HOME,
    ground: new Float32Array(N), sand: new Float32Array(N), water: new Float32Array(N),
    fL: new Float32Array(N), fR: new Float32Array(N), fT: new Float32Array(N), fB: new Float32Array(N),
    vx: new Float32Array(N), vz: new Float32Array(N),
    moist: new Float32Array(N), moistBase: new Float32Array(N), sed: new Float32Array(N), sedTmp: new Float32Array(N),
    H: new Float32Array(N), tmp: new Float32Array(N), foam: new Float32Array(N),
    mat: new Uint8Array(N), solid: new Uint8Array(N), corridor: new Float32Array(N), corridorTarget: new Float32Array(N),
    mountainMask: new Uint8Array(N), downstream: new Uint8Array(N), bedCells: 0,
    time: 0,
    mountainPour: 0, assist: 0, breached: false, breachTime: -1, flowOut: 0,
    bedCoverage: 0, bedWaterIn: 0,
    lastPourX: 0, lastPourZ: 0,
    impactsOnWater: 0, impactsOnGround: 0, impactsOnSoil: 0,
    events: [],
    clamp, mix, smoothstep, fbm, vnoise, hash2, pathDist, pathPoint, sandSurface,
  };

  function idx(i, j) { return j * NX + i; }
  W.idx = idx;
  W.cellX = (i) => X0 + i * L;
  W.cellZ = (j) => Z0 + j * L;

  function stoneAt(x, z) {
    for (const s of STONES) {
      const a = Math.atan2(z - s.z, x - s.x);
      const rr = s.r * (1 + 0.10 * Math.sin(a * 3 + s.seed * 2) + 0.06 * Math.sin(a * 5 + s.seed * 7));
      const d = Math.hypot(x - s.x, (z - s.z) * 1.0);
      if (d < rr) return { s, t: d / rr };
    }
    return null;
  }
  W.stoneAt = stoneAt;

  function init() {
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
      const k = idx(i, j), x = X0 + i * L, z = Z0 + j * L;
      let mat = GRASS, g = 0.002 * (fbm(x * 3, z * 3) - 0.5) + 0.0015 * (fbm(x * 13, z * 13) - 0.5) - 0.004 * smoothstep(0.9, 1.9, z), sand = 0, moist = 0.35;
      const inBedOuter = x >= BED.x0 && x < BED.x1 && z >= BED.z0 && z < BED.z1;
      const inBedInner = x >= BED.x0 + BED.b && x < BED.x1 - BED.b && z >= BED.z0 + BED.b && z < BED.z1 - BED.b;
      const inBoxOuter = x >= BOX.x0 && x < BOX.x1 && z >= BOX.z0 && z < BOX.z1;
      const inBoxInner = x >= BOX.x0 + BOX.b && x < BOX.x1 - BOX.b && z >= BOX.z0 + BOX.b && z < BOX.z1 - BOX.b;
      if (z < -0.005 || i === 0 || i === NX - 1 || j === NZ - 1) { mat = SOLID; g = 0.6; }
      else if (inBedInner) {
        mat = SOIL;
        const cx = (BED.x0 + BED.x1) / 2, cz = (BED.z0 + BED.z1) / 2;
        const dx = (x - cx) / ((BED.x1 - BED.x0) / 2), dz = (z - cz) / ((BED.z1 - BED.z0) / 2);
        g = BED.soilY - 0.004 * (1 - Math.min(1, dx * dx * 0.6 + dz * dz * 0.6)) + 0.003 * (fbm(x * 9, z * 9) - 0.5);
        moist = 0.0;
      } else if (inBedOuter) { mat = SOLID; g = BED.top; }
      else if (inBoxInner) {
        mat = SAND; g = 0.0; sand = sandSurface(x, z);
        moist = 0.14;
      } else if (inBoxOuter) { mat = SOLID; g = BOX.top; }
      else {
        const st = stoneAt(x, z);
        if (st) { mat = STONE; g = st.s.h * (1 - 0.35 * st.t * st.t) + 0.002; moist = 0; }
      }
      W.mat[k] = mat; W.solid[k] = mat === SOLID ? 1 : 0; W.ground[k] = g; W.sand[k] = sand; W.moist[k] = moist;
      if (mat === SOIL) W.bedCells++;
    }
    // 湿り気の初期状態（砂山は手で固めたしめった砂、池のまわりはぬれている）
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
      const k = idx(i, j); if (W.mat[k] !== SAND) continue;
      const x = X0 + i * L, z = Z0 + j * L;
      const r = Math.hypot(x - MOUNT.x, (z - MOUNT.z) * 1.12);
      const pd = pathDist(x, z);
      let m = 0.14 + 0.05 * fbm(x * 6, z * 6);
      m = Math.max(m, 0.50 * smoothstep(0.32, 0.16, r));
      m = Math.max(m, 0.26 * smoothstep(0.12, 0.03, pd.d));
      const px = (x - POND.x) / POND.rx, pz = (z - POND.z) / POND.rz;
      m = Math.max(m, 0.26 * smoothstep(1.4, 0.4, px * px + pz * pz));
      W.moist[k] = m;
      if (r < 0.28) W.mountainMask[k] = 1;
      // 通り道（砂山を越えて水が抜ける回廊）
      if (pd.d < 0.11 && pd.s < 0.80) {
        W.corridor[k] = smoothstep(0.11, 0.05, pd.d);
        W.corridorTarget[k] = trenchBottom(pd.s) + 0.010 * Math.pow(pd.d / 0.11, 2);
      }
      if (pd.s > 0.62 && pd.d < 0.09) W.downstream[k] = 1;
    }
    // 池に水を張る（中心から塗りつぶし）
    const seen = new Uint8Array(N), stack = [];
    const li = Math.round((LAKE.x - X0) / L), lj = Math.round((LAKE.z - Z0) / L);
    stack.push(idx(li, lj));
    while (stack.length) {
      const k = stack.pop(); if (seen[k]) continue; seen[k] = 1;
      if (W.solid[k]) continue;
      const h = W.ground[k] + W.sand[k];
      if (h >= LAKE.level) continue;
      W.water[k] = LAKE.level - h; W.moist[k] = 1;
      stack.push(k - 1, k + 1, k - NX, k + NX);
    }
    for (let k = 0; k < N; k++) {
      W.moistBase[k] = W.mat[k] === SOIL ? 0.0 : W.mat[k] === SAND ? 0.12 : W.mat[k] === GRASS ? 0.3 : 0;
      if (W.water[k] > 0) for (const n of [k - 1, k + 1, k - NX, k + NX]) if (W.mat[n] === SAND) W.moist[n] = Math.max(W.moist[n], 0.9);
    }
    W.initialLakeVolume = W.water.reduce((a, b) => a + b, 0);
  }

  // ---------- material params ----------
  // [吸い込み速度 m/s, 飽和までの水量 m, 地下へ抜ける速度 m/s, 乾く速さ /s]
  const INF = [0.004, 0.010, 0.012, 0, 0];
  const CAP = [0.004, 0.0035, 0.012, 1, 1];
  const PERC = [0.00006, 0.00002, 0.00005, 0, 0];
  const DRY = [1 / 160, 1 / 900, 1 / 240, 0, 1 / 20];

  // ---------- water input ----------
  // vol: m^3, speed: impact speed m/s
  W.addWater = function (x, z, vol, speed) {
    const fi = (x - X0) / L, fj = (z - Z0) / L;
    const i = Math.floor(fi), j = Math.floor(fj);
    if (i < 1 || j < 1 || i >= NX - 2 || j >= NZ - 2) return 0;
    const tx = fi - i, tz = fj - j;
    const ws = [(1 - tx) * (1 - tz), tx * (1 - tz), (1 - tx) * tz, tx * tz];
    const ks = [idx(i, j), idx(i + 1, j), idx(i, j + 1), idx(i + 1, j + 1)];
    let kind = 0; // 0 ground, 1 water, 2 soil, 3 sand, 4 solid
    const kc = ws[0] > 0.25 ? ks[0] : ks[3];
    const m = W.mat[kc];
    if (W.water[kc] > 0.004) kind = 1; else if (m === SOIL) kind = 2; else if (m === SAND) kind = 3; else if (m === SOLID) kind = 4;
    for (let q = 0; q < 4; q++) {
      const k = ks[q];
      if (W.solid[k]) {
        // かたい縁に当たった水はとなりへ
        let best = -1, bh = 1e9;
        for (const n of [k - 1, k + 1, k - NX, k + NX]) { if (!W.solid[n]) { const h = W.ground[n] + W.sand[n] + W.water[n]; if (h < bh) { bh = h; best = n; } } }
        if (best >= 0) W.water[best] += vol * ws[q] / A;
        continue;
      }
      W.water[k] += vol * ws[q] / A;
      if (W.mat[k] === SOIL) W.bedWaterIn += vol * ws[q];
      W.foam[k] = Math.min(1, W.foam[k] + vol * ws[q] * 4000);
    }
    // 砂を水の勢いでえぐる
    if (W.mat[kc] === SAND && W.water[kc] < 0.014) {
      const depthF = 1 - W.water[kc] / 0.014;
      let dig = 120 * vol * depthF * Math.min(1.5, speed / 2.5);
      dig = Math.min(dig, W.sand[kc] * 0.5);
      if (dig > 0) {
        W.sand[kc] -= dig;
        // 周りにはねる（少しは水に混ざる）
        W.sed[kc] += dig * 0.35;
        const rest = dig * 0.65, ci = kc % NX, cj = (kc / NX) | 0;
        let cnt = 0; const ring = [];
        for (let dj = -2; dj <= 2; dj++) for (let di = -2; di <= 2; di++) {
          const rr = di * di + dj * dj; if (rr < 3 || rr > 8) continue;
          const n = idx(ci + di, cj + dj); if (W.mat[n] === SAND) { ring.push(n); cnt++; }
        }
        for (const n of ring) W.sand[n] += rest / cnt;
      }
    }
    if (W.mountainMask[kc]) { W.mountainPour += vol; W.lastMountainPour = W.time; }
    W.lastPourX = x; W.lastPourZ = z;
    return kind;
  };

  // ---------- step ----------
  W.step = function (dt) {
    const { ground, sand, water, fL, fR, fT, fB, vx, vz, H, solid, mat, moist, sed } = W;
    W.time += dt;
    for (let k = 0; k < N; k++) H[k] = ground[k] + sand[k] + water[k];
    const c = dt * A * GRAV / L;
    for (let j = 1; j < NZ - 1; j++) {
      let k = j * NX + 1;
      for (let i = 1; i < NX - 1; i++, k++) {
        const d = water[k];
        if (solid[k] || d <= 1e-7) { fL[k] = fR[k] = fT[k] = fB[k] = 0; continue; }
        const h = H[k];
        let damp = 1 - dt * (1.2 + 0.0045 / (d + 0.0006));
        if (damp < 0) damp = 0;
        let a = solid[k - 1] ? 0 : fL[k] * damp + c * (h - H[k - 1]); if (a < 0) a = 0;
        let b = solid[k + 1] ? 0 : fR[k] * damp + c * (h - H[k + 1]); if (b < 0) b = 0;
        let t = solid[k - NX] ? 0 : fT[k] * damp + c * (h - H[k - NX]); if (t < 0) t = 0;
        let u = solid[k + NX] ? 0 : fB[k] * damp + c * (h - H[k + NX]); if (u < 0) u = 0;
        const s = a + b + t + u;
        if (s > 0) {
          const K = Math.min(1, d * A / (s * dt));
          a *= K; b *= K; t *= K; u *= K;
        }
        fL[k] = a; fR[k] = b; fT[k] = t; fB[k] = u;
      }
    }
    for (let j = 1; j < NZ - 1; j++) {
      let k = j * NX + 1;
      for (let i = 1; i < NX - 1; i++, k++) {
        if (solid[k]) { water[k] = 0; vx[k] = vz[k] = 0; continue; }
        const inflow = fR[k - 1] + fL[k + 1] + fB[k - NX] + fT[k + NX];
        const outflow = fL[k] + fR[k] + fT[k] + fB[k];
        const d0 = water[k];
        let d1 = d0 + dt * (inflow - outflow) / A;
        if (d1 < 0) d1 = 0;
        water[k] = d1;
        const da = Math.max(0.5 * (d0 + d1), 0.002);
        let ux = ((fR[k - 1] - fL[k]) + (fR[k] - fL[k + 1])) * 0.5 / (L * da);
        let uz = ((fB[k - NX] - fT[k]) + (fB[k] - fT[k + NX])) * 0.5 / (L * da);
        const sp = Math.hypot(ux, uz);
        if (sp > 0.9) { ux *= 0.9 / sp; uz *= 0.9 / sp; }
        vx[k] = ux; vz[k] = uz;
      }
    }
    // しみこみ・乾き
    for (let k = 0; k < N; k++) {
      const m = mat[k];
      if (m === SOLID) continue;
      let d = water[k];
      if (d > 0) {
        if (m !== STONE) {
          const inf = Math.min(d, INF[m] * (1 - moist[k]) * dt);
          d -= inf; moist[k] = Math.min(1, moist[k] + inf / CAP[m]);
          if (moist[k] > 0.9) { const p = Math.min(d, PERC[m] * dt); d -= p; }
        } else {
          moist[k] = Math.min(1, moist[k] + dt * 3);
          d = Math.max(0, d - 0.00002 * dt);
        }
        if (d < 2e-6) d = 0;
        water[k] = d;
      }
      if (d < 0.0003 && moist[k] > W.moistBase[k]) moist[k] = Math.max(W.moistBase[k], moist[k] - DRY[m] * dt * (m === SOIL && W.bloomed ? 0.15 : 1));
      W.foam[k] *= (1 - dt * 2.5);
    }
    sandStep(dt);
  };

  let diffAcc = 0;
  function sandStep(dt) {
    const { ground, sand, water, vx, vz, solid, mat, moist, sed, sedTmp, corridor, corridorTarget } = W;
    // 浸食と堆積
    for (let k = NX; k < N - NX; k++) {
      if (mat[k] !== SAND) {
        if (sed[k] > 0 && mat[k] !== SOLID) { sed[k] *= (1 - dt * 2); }
        continue;
      }
      const d = water[k];
      if (d < 0.0004) {
        if (sed[k] > 0) { sand[k] += sed[k]; sed[k] = 0; }
        continue;
      }
      const sp = Math.hypot(vx[k], vz[k]);
      const cap = 0.045 * sp * sp * Math.min(1, d / 0.008) + 0.0;
      if (sed[k] < cap) {
        let e = Math.min((cap - sed[k]) * 3.0 * dt, sand[k]);
        sand[k] -= e; sed[k] += e;
      } else {
        const dep = (sed[k] - cap) * 1.6 * dt;
        sand[k] += dep; sed[k] -= dep;
      }
    }
    // 回廊の補助：水に触れている所から砂山を水路の底までけずっていく（しみた砂がくずれていく）
    if (W.assist > 0) {
      const active = (W.time - (W.lastMountainPour || -9) < 0.6) || W.breached ? 1 : 0.3;
      const rateBase = 0.30 * W.assist * active * dt;
      for (let k = NX; k < N - NX; k++) {
        const cw = corridor[k]; if (cw <= 0) continue;
        const h = ground[k] + sand[k];
        const tgt = corridorTarget[k];
        if (h <= tgt + 0.0005) continue;
        let touch = water[k] > 0.0012 ? 1 : 0;
        if (!touch) {
          for (let q = 0; q < 4; q++) {
            const n = q === 0 ? k - 1 : q === 1 ? k + 1 : q === 2 ? k - NX : k + NX;
            if (water[n] > 0.001 && ground[n] + sand[n] + water[n] > h - 0.006) { touch = 1; break; }
          }
        }
        if (!touch) continue;
        const e = Math.min(rateBase * cw, h - tgt, sand[k]);
        sand[k] -= e; sed[k] += e * 0.35;
        moist[k] = Math.max(moist[k], 0.98);
      }
    }
    // 土砂を流れにのせて運ぶ（セミラグランジュ）
    for (let j = 1; j < NZ - 1; j++) for (let i = 1; i < NX - 1; i++) {
      const k = j * NX + i;
      if (sed[k] === 0 && water[k] === 0) { sedTmp[k] = 0; continue; }
      let fx = i - vx[k] * dt / L, fz = j - vz[k] * dt / L;
      fx = clamp(fx, 1, NX - 2.001); fz = clamp(fz, 1, NZ - 2.001);
      const ii = fx | 0, jj = fz | 0, tx = fx - ii, tz = fz - jj, kk = jj * NX + ii;
      sedTmp[k] = (sed[kk] * (1 - tx) + sed[kk + 1] * tx) * (1 - tz) + (sed[kk + NX] * (1 - tx) + sed[kk + NX + 1] * tx) * tz;
    }
    let before = 0, after = 0;
    for (let k = 0; k < N; k++) { before += sed[k]; }
    for (let k = 0; k < N; k++) { const v = mat[k] === SOLID ? 0 : sedTmp[k]; sed[k] = v; after += v; }
    if (after > 1e-9) { const f = before / after; for (let k = 0; k < N; k++) sed[k] *= f; }
    // 砂の崩れ（安息角）
    for (let pass = 0; pass < 1; pass++) {
      for (let j = 2; j < NZ - 2; j++) for (let i = 2; i < NX - 2; i++) {
        const k = j * NX + i; if (mat[k] !== SAND || sand[k] <= 0) continue;
        const h = ground[k] + sand[k];
        const sub = water[k] > 0.003;
        const mo = moist[k];
        let tanR;
        if (sub && mo > 0.97) tanR = 0.42;
        else if (mo > 0.97) tanR = 0.62;
        else tanR = 0.70 + 0.55 * Math.min(1, mo / 0.6);
        const maxd = tanR * L;
        for (let q = 0; q < 4; q++) {
          const n = q === 0 ? k - 1 : q === 1 ? k + 1 : q === 2 ? k - NX : k + NX;
          if (mat[n] !== SAND) continue;
          const hn = ground[n] + sand[n];
          const diff = h - hn;
          if (diff > maxd) {
            const mv = Math.min((diff - maxd) * 0.22, sand[k]);
            sand[k] -= mv; sand[n] += mv;
            if (sub) moist[n] = Math.max(moist[n], 0.95);
          }
        }
      }
    }
    // 湿り気の拡散（毛管）
    diffAcc += dt;
    if (diffAcc > 0.1) {
      const D = 0.12, tmp = W.tmp;
      for (let k = NX + 1; k < N - NX - 1; k++) {
        const m = mat[k]; if (m !== SOIL && m !== SAND) { tmp[k] = 0; continue; }
        let s = 0, c = 0;
        if (mat[k - 1] === m) { s += moist[k - 1]; c++; }
        if (mat[k + 1] === m) { s += moist[k + 1]; c++; }
        if (mat[k - NX] === m) { s += moist[k - NX]; c++; }
        if (mat[k + NX] === m) { s += moist[k + NX]; c++; }
        tmp[k] = c ? (s / c - moist[k]) * D * (m === SOIL ? 1.0 : 0.5) : 0;
      }
      for (let k = NX + 1; k < N - NX - 1; k++) if (tmp[k]) { moist[k] = clamp(moist[k] + tmp[k], 0, 1); tmp[k] = 0; }
      diffAcc = 0;
    }
  }

  // ---------- sensors ----------
  W.measure = function () {
    let wet = 0;
    for (let k = 0; k < N; k++) if (W.mat[k] === SOIL && W.moist[k] > 0.45) wet++;
    W.bedCoverage = wet / W.bedCells;
    let down = 0;
    for (let k = 0; k < N; k++) if (W.downstream[k]) down += W.water[k];
    W.downVolume = down * A;
    // 砂山の上にかけた水が一定量に達したら回廊の補助を開始
    const target = 0.0011; // m^3 = 1.1L
    const want = clamp((W.mountainPour - 0.1 * target) / (0.5 * target), 0, 1);
    if (want > W.assist) W.assist = want;
    if (W.breached) W.assist = 1;
    // 池から水路まで水がつながったら「道が開いた」
    if (!W.breached) {
      let ok = true;
      for (let s = 0.0; s <= 0.72; s += 0.02) {
        const p = pathPoint(s);
        if (W.waterAt(p[0], p[1]) < 0.0025) { ok = false; break; }
      }
      W.connected = ok;
      if (ok) { W.breached = true; W.breachTime = W.time; W.events.push('breach'); }
    }
    // 池があふれそうなほど水を足しても砂山は弱っていく
    const lk = W.cellOf(LAKE.x, LAKE.z);
    W.lakeLevel = W.ground[lk] + W.sand[lk] + W.water[lk];
    if (W.lakeLevel > 0.078) W.assist = Math.max(W.assist, clamp((W.lakeLevel - 0.078) / 0.006, 0, 1));
  };

  // ---------- sampling ----------
  function bil(arr, x, z) {
    let fi = (x - X0) / L, fj = (z - Z0) / L;
    fi = clamp(fi, 0, NX - 1.001); fj = clamp(fj, 0, NZ - 1.001);
    const i = fi | 0, j = fj | 0, tx = fi - i, tz = fj - j, k = j * NX + i;
    return (arr[k] * (1 - tx) + arr[k + 1] * tx) * (1 - tz) + (arr[k + NX] * (1 - tx) + arr[k + NX + 1] * tx) * tz;
  }
  W.bil = bil;
  W.terrainAt = function (x, z) {
    let fi = (x - X0) / L, fj = (z - Z0) / L;
    fi = clamp(fi, 0, NX - 1.001); fj = clamp(fj, 0, NZ - 1.001);
    const i = fi | 0, j = fj | 0, tx = fi - i, tz = fj - j, k = j * NX + i;
    const g = W.ground, s = W.sand;
    const h00 = g[k] + s[k], h10 = g[k + 1] + s[k + 1], h01 = g[k + NX] + s[k + NX], h11 = g[k + NX + 1] + s[k + NX + 1];
    return (h00 * (1 - tx) + h10 * tx) * (1 - tz) + (h01 * (1 - tx) + h11 * tx) * tz;
  };
  W.waterAt = (x, z) => bil(W.water, x, z);
  W.velAt = (x, z) => [bil(W.vx, x, z), bil(W.vz, x, z)];
  W.cellOf = function (x, z) {
    const i = clamp(Math.round((x - X0) / L), 0, NX - 1), j = clamp(Math.round((z - Z0) / L), 0, NZ - 1);
    return idx(i, j);
  };

  init();
  if (typeof module !== 'undefined') module.exports = W; else G.World = W;
})(typeof window !== 'undefined' ? window : globalThis);
