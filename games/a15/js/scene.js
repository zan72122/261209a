'use strict';
// 共有の定数・カメラ・投影・水面の高さ（シェーダーと同じ式）
(function () {
  const A15 = (window.A15 = window.A15 || {});

  // プール（単位はメートル）。x：横、y：上、z：向こう岸へ向かう向き
  A15.POOL = {
    X: 5.0,        // プールの半分の幅
    Z0: 0.0,       // こちらの壁
    Z1: 9.0,       // 向こう岸の壁
    DEPTH: 0.95,   // 底の深さ
    DECK: 0.24,    // プールサイドの高さ（水面から）
    FX: 8.5, FZ0: -4.5, FZ1: 12.6, FH: 1.7, // フェンス
    ROPE_X: 1.15,  // コースロープ
  };

  // 小さな波（向きx, 向きz, 波数, 角速度, 高さ）
  A15.WAVES = [
    [0.8, 0.6, 3.1, 1.7, 0.0045],
    [-0.5, 0.85, 4.3, 2.1, 0.0035],
    [0.95, -0.3, 7.7, 2.9, 0.002],
    [-0.2, -0.98, 11.0, 3.7, 0.0012],
  ];
  // 波紋
  A15.RIP = { N: 32, speed: 0.5, k: 26.0, w: 14.0, decay: 0.9, life: 5.0, spread: 3.0, front0: 0.06 };

  const sd = [-0.32, 0.38, -0.87];
  const sl = Math.hypot(sd[0], sd[1], sd[2]);
  A15.SUN_DIR = [sd[0] / sl, sd[1] / sl, sd[2] / sl];

  A15.clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  A15.lerp = (a, b, t) => a + (b - a) * t;
  A15.smooth = (a, b, v) => {
    const t = A15.clamp((v - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  };

  // ---- カメラ ----
  const cam = (A15.cam = {
    pos: [0, 1.8, -2],
    f: [0, 0, 1], r: [1, 0, 0], u: [0, 1, 0],
    focal: 800, W: 800, H: 600,
  });

  A15.setViewport = function (W, H) {
    cam.W = W;
    cam.H = H;
    const fv = H / (2 * Math.tan((25 * Math.PI) / 180));
    const fh = W / (2 * Math.tan((21 * Math.PI) / 180));
    cam.focal = Math.min(fv, fh);
  };

  A15.setCamera = function (pos, target) {
    const dx = target[0] - pos[0], dy = target[1] - pos[1], dz = target[2] - pos[2];
    const yaw = Math.atan2(dx, dz);
    const pitch = Math.atan2(-dy, Math.hypot(dx, dz));
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
    cam.pos = [pos[0], pos[1], pos[2]];
    cam.f = [sy * cp, -sp, cy * cp];
    cam.u = [sy * sp, cp, cy * sp];
    cam.r = [cy, 0, -sy];
  };

  // 世界の点 → 画面（CSSピクセル）
  A15.project = function (x, y, z, out) {
    out = out || {};
    const dx = x - cam.pos[0], dy = y - cam.pos[1], dz = z - cam.pos[2];
    const zc = dx * cam.f[0] + dy * cam.f[1] + dz * cam.f[2];
    out.z = zc;
    if (zc < 0.05) { out.ok = false; out.x = 0; out.y = 0; out.s = 0; return out; }
    const xc = dx * cam.r[0] + dz * cam.r[2];
    const yc = dx * cam.u[0] + dy * cam.u[1] + dz * cam.u[2];
    const s = cam.focal / zc;
    out.x = cam.W / 2 + xc * s;
    out.y = cam.H / 2 - yc * s;
    out.s = s;
    out.ok = true;
    return out;
  };

  // 画面の点 → 水面(y=0)の点
  A15.screenToWater = function (sx, sy) {
    const px = sx - cam.W / 2, py = cam.H / 2 - sy;
    const d = [
      cam.f[0] * cam.focal + cam.r[0] * px + cam.u[0] * py,
      cam.f[1] * cam.focal + cam.r[1] * px + cam.u[1] * py,
      cam.f[2] * cam.focal + cam.r[2] * px + cam.u[2] * py,
    ];
    if (d[1] >= -1e-6) return null;
    const t = -cam.pos[1] / d[1];
    return { x: cam.pos[0] + d[0] * t, z: cam.pos[2] + d[2] * t };
  };

  A15.inPool = (x, z, m) => Math.abs(x) < A15.POOL.X - (m || 0) && z > A15.POOL.Z0 + (m || 0) && z < A15.POOL.Z1 - (m || 0);

  // ---- 波紋 ----
  const N = A15.RIP.N;
  const rip = (A15.rip = new Float32Array(N * 4));
  for (let i = 0; i < N; i++) { rip[i * 4 + 2] = -1000; rip[i * 4 + 3] = 0; }
  let ripIdx = 0;
  A15.addRipple = function (x, z, t, amp) {
    const o = ripIdx * 4;
    rip[o] = x; rip[o + 1] = z; rip[o + 2] = t; rip[o + 3] = amp;
    ripIdx = (ripIdx + 1) % N;
  };

  // シェーダーと同じ式の水面の高さ
  A15.waterH = function (x, z, t) {
    let h = 0;
    const W = A15.WAVES;
    for (let i = 0; i < W.length; i++) {
      const w = W[i];
      h += w[4] * Math.sin((x * w[0] + z * w[1]) * w[2] + t * w[3]);
    }
    const R = A15.RIP;
    for (let i = 0; i < N; i++) {
      const o = i * 4, amp = rip[o + 3];
      if (amp <= 0) continue;
      const age = t - rip[o + 2];
      if (age < 0 || age > R.life) continue;
      const dx = x - rip[o], dz = z - rip[o + 1];
      const d = Math.sqrt(dx * dx + dz * dz);
      const front = R.front0 + R.speed * age;
      const q = d - front;
      const env = Math.exp(-q * q * R.w - age * R.decay) / (1 + R.spread * front);
      h += amp * env * Math.sin(q * R.k);
    }
    return h;
  };
})();
