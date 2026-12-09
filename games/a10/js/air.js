// a10 — 空気：ストローから出る息の流れと、部屋のゆるい空気の流れ
'use strict';
(function (A) {
  const U = A.U;
  const air = {
    parcels: [],
    t: 0,
    calm: 0,      // 1 にすると部屋の空気がおだやか（シャボン玉のあと）
    boost: 1,     // 時間がたつと息が少し強く効く（手助け）
  };

  // 息のかたまりを出す。pos=ストローの先, dir=向き, s=強さ(0..1)
  const C_DRAG = 7.0;   // 二乗抵抗の係数（1/m）
  const RATE = 160;     // 毎秒いくつ出すか
  air.RATE = RATE;
  // range：ねらった所までの距離。遠いときは息の筋が細く長くとどく（見た目の長さに合わせる）
  air.emit = function (pos, dir, s, dt, range) {
    if (s <= 0.01) return;
    const sc = Math.min(1, 0.085 / Math.max(0.085, range || 0.085));
    const cd = C_DRAG * sc, spread = 0.24 * sc;
    air._acc = (air._acc || 0) + RATE * dt;
    let j = 0;
    const n = Math.floor(air._acc);
    while (air._acc >= 1) {
      air._acc -= 1;
      const jit = 0.05;
      const d = U.norm({ x: dir.x + U.rand(-jit, jit), y: dir.y + U.rand(-jit, jit), z: dir.z + U.rand(-jit, jit) });
      const v0 = 8.5 * s * air.boost * U.rand(0.93, 1.07);
      // このフレームの中で少しずつずらして出したことにする（とぎれないように）
      const tau = ((n - 1 - j) + Math.random()) / RATE;
      j++;
      const f = 1 + cd * v0 * tau;
      const x = Math.log(f) / cd;
      const v = v0 / f;
      air.parcels.push({
        p: { x: pos.x + d.x * x, y: pos.y + d.y * x, z: pos.z + d.z * x },
        v: { x: d.x * v, y: d.y * v, z: d.z * v },
        r: 0.006 + x * spread, age: tau, s, cd, spread,
      });
    }
  };

  air.update = function (dt) {
    air.t += dt;
    const P = air.parcels;
    for (let i = P.length - 1; i >= 0; i--) {
      const q = P[i];
      const sp = Math.sqrt(q.v.x * q.v.x + q.v.y * q.v.y + q.v.z * q.v.z);
      // 二乗抵抗で速さがおちる（噴流は遠くまで届かない）。1ステップを正確に解く
      const f = 1 + q.cd * sp * dt;
      const dist = Math.log(f) / q.cd;
      const ux = sp > 1e-6 ? q.v.x / sp : 0, uy = sp > 1e-6 ? q.v.y / sp : 0, uz = sp > 1e-6 ? q.v.z / sp : 0;
      q.p.x += ux * dist; q.p.y += uy * dist; q.p.z += uz * dist;
      q.v.x /= f; q.v.y /= f; q.v.z /= f;
      q.r += dist * q.spread;
      // テーブルに当たると横に広がり、少し上に巻き上がる
      if (q.p.y < 0.004 && q.v.y < 0) {
        q.p.y = 0.004;
        const vy = -q.v.y;
        q.v.y = vy * 0.35;
        const h = Math.sqrt(q.v.x * q.v.x + q.v.z * q.v.z) || 1;
        q.v.x += (q.v.x / h) * vy * 0.55; q.v.z += (q.v.z / h) * vy * 0.55;
      }
      q.age += dt;
      if (sp < 0.2 || q.age > 1.6) P.splice(i, 1);
    }
  };

  // 部屋の空気の流れ（窓に向かってゆるく、日だまりの上はあたたかくて上向き）
  air.ambient = function (x, y, z, out) {
    const t = air.t;
    let vx = 0, vy = 0, vz = 0;
    const lift = U.sstep(0.01, 0.08, y); // テーブルすれすれは動かない
    const calm = air.calm;
    // 窓の開いている左側へ寄っていく流れ
    const ox = -0.38;
    vx += (ox - x) * 0.10 * lift * (1 - calm);
    vz += 0.12 * lift * (1 - calm * 0.85);
    vy += (0.07 + 0.05 * U.sstep(0.3, 0.8, z)) * lift * (1 - calm * 0.6);
    // ゆっくりしたうず
    const n1 = Math.sin(x * 4.1 + t * 0.37) + Math.sin(z * 3.3 - t * 0.29);
    const n2 = Math.sin(y * 5.2 + t * 0.41) + Math.sin(x * 2.7 + z * 2.1 + t * 0.23);
    vx += n2 * 0.025 * lift;
    vy += n1 * 0.018 * lift;
    vz += Math.sin(x * 3.7 - y * 2.9 + t * 0.33) * 0.02 * lift;
    // 窓の近くでは外へ吸い出される
    if (z > 0.8 && y > 0.1) {
      const k = U.sstep(0.8, 1.0, z) * (1 - calm * 0.7);
      vz += 0.25 * k;
      vx += (ox - x) * 0.4 * k;
    }
    out.x = vx; out.y = vy; out.z = vz;
    return out;
  };

  // 息の風（位置での速さベクトル）
  air.jet = function (x, y, z, out) {
    const P = air.parcels;
    let wx = 0, wy = 0, wz = 0, wsum = 0;
    const D = 1 / RATE; // となりのかたまりまでの間隔（時間）
    for (let i = 0; i < P.length; i++) {
      const q = P[i];
      // かたまりは「次のかたまりまでの線分」として考える（速さによらず途切れない）
      const ax = q.p.x, ay = q.p.y, az = q.p.z;
      const bx = -q.v.x * D, by = -q.v.y * D, bz = -q.v.z * D;
      let dx = x - ax, dy = y - ay, dz = z - az;
      const bb = bx * bx + by * by + bz * bz;
      if (bb > 1e-10) {
        const t = Math.max(0, Math.min(1, (dx * bx + dy * by + dz * bz) / bb));
        dx -= bx * t; dy -= by * t; dz -= bz * t;
      }
      const r = q.r + 0.01;
      const d2 = (dx * dx + dy * dy + dz * dz) / (r * r);
      if (d2 > 6) continue;
      const g = Math.exp(-d2);
      wx += q.v.x * g; wy += q.v.y * g; wz += q.v.z * g; wsum += g;
    }
    const n = wsum > 1 ? wsum : 1;
    out.x = wx / n; out.y = wy / n; out.z = wz / n;
    return out;
  };

  air.wind = function (x, y, z, out) {
    const a = air.ambient(x, y, z, { x: 0, y: 0, z: 0 });
    air.jet(x, y, z, out);
    out.x += a.x; out.y += a.y; out.z += a.z;
    return out;
  };

  // ---- 日ざしの中のほこり（空気の流れが見える）----
  air.dust = [];
  air.initDust = function () {
    air.dust = [];
    for (let i = 0; i < 110; i++) {
      air.dust.push({
        p: { x: U.rand(-0.7, 0.6), y: U.rand(0.02, 0.9), z: U.rand(0.15, 1.0) },
        v: { x: 0, y: 0, z: 0 },
        tw: U.rand(0, 10), sz: U.rand(0.6, 1.5),
      });
    }
  };
  const tw = { x: 0, y: 0, z: 0 }, ta = { x: 0, y: 0, z: 0 };
  air.updateDust = function (dt) {
    for (const d of air.dust) {
      air.jet(d.p.x, d.p.y, d.p.z, tw);
      air.ambient(d.p.x, d.p.y, d.p.z, ta);
      // ほこりは部屋の中を漂う（外へは出さない）
      const tx = tw.x * 0.9 + ta.x * 0.25 + Math.sin(air.t * 0.3 + d.tw) * 0.01;
      const ty = tw.y * 0.9 + ta.y * 0.15 - 0.004;
      const tz = tw.z * 0.9 + ta.z * 0.1;
      d.v.x += (tx - d.v.x) * Math.min(1, dt * 4);
      d.v.y += (ty - d.v.y) * Math.min(1, dt * 4);
      d.v.z += (tz - d.v.z) * Math.min(1, dt * 4);
      d.p.x += d.v.x * dt; d.p.y += d.v.y * dt; d.p.z += d.v.z * dt;
      if (d.p.y < 0.01) d.p.y = 0.01, d.v.y = Math.abs(d.v.y);
      if (d.p.y > 1.0 || d.p.z > 1.0 || d.p.z < 0.05 || d.p.x < -0.85 || d.p.x > 0.8) {
        d.p = { x: U.rand(-0.7, 0.6), y: U.rand(0.05, 0.9), z: U.rand(0.2, 0.95) };
        d.v = { x: 0, y: 0, z: 0 };
      }
    }
  };

  A.air = air;
})(window.A);
