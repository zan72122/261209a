// a10 — カメラ（子どもの目の高さから、テーブルの向こうの窓を見る）
'use strict';
(function (A) {
  const U = A.U;
  const deg = Math.PI / 180;

  const cam = {
    W: 800, H: 600, dpr: 1,
    C: { x: 0, y: 0.30, z: -0.32 },
    pitch: 11 * deg,
    f: 800, cx: 400, cy: 240,
    s: 0, c: 1,
    shiftY: 0,
  };

  cam.setup = function (W, H) {
    cam.W = W; cam.H = H;
    const asp = W / H;
    // 横長ほど低く、縦長ほど高い位置から少し見下ろす
    const t = U.sstep(1.35, 0.72, asp); // 0: 横長, 1: 縦長
    cam.C = { x: 0.02 * t, y: U.lerp(0.30, 0.60, t), z: U.lerp(-0.30, -0.36, t) };
    cam.pitch = U.lerp(6, 38, t) * deg;
    cam.s = Math.sin(cam.pitch); cam.c = Math.cos(cam.pitch);
    const hf = U.lerp(33, 30, t) * deg, vf = 27 * deg;
    cam.f = Math.min(W / (2 * Math.tan(hf)), H / (2 * Math.tan(vf))) * U.lerp(1.12, 1.62, t);
    cam.cx = W / 2;
    cam.cy = H * 0.4;
    // テーブルの手前（z=0.10 あたり）が画面の下に来るように
    const near = cam.projRaw(0, 0, U.lerp(0.10, 0.05, t));
    cam.cy += (H * 1.04 - near.y);
  };

  cam.projRaw = function (x, y, z) {
    const dx = x - cam.C.x, dy = y - cam.C.y, dz = z - cam.C.z;
    const zp = -dy * cam.s + dz * cam.c;
    const yp = dy * cam.c + dz * cam.s;
    const zz = Math.max(zp, 0.02);
    return { x: cam.cx + cam.f * dx / zz, y: cam.cy - cam.f * yp / zz, k: cam.f / zz, d: zp };
  };

  // 投影：画面座標と、1メートルあたりの画素数 k、奥行き d
  cam.proj = function (x, y, z) {
    const p = cam.projRaw(x, y, z);
    p.y += cam.shiftY;
    return p;
  };
  cam.P = (v) => cam.proj(v.x, v.y, v.z);

  // 画面の点 → 視線の向き（世界座標）
  cam.ray = function (sx, sy) {
    sy -= cam.shiftY;
    const rx = (sx - cam.cx) / cam.f, ry = -(sy - cam.cy) / cam.f;
    // right=(1,0,0) up=(0,c,s) fwd=(0,-s,c)
    const d = { x: rx, y: ry * cam.c - cam.s, z: ry * cam.s + cam.c };
    return U.norm(d);
  };
  // 視線と水平面 y=h の交点
  cam.hitPlane = function (sx, sy, h) {
    const d = cam.ray(sx, sy);
    if (d.y > -1e-4 && cam.C.y > h) return null;
    const t = (h - cam.C.y) / d.y;
    if (t <= 0) return null;
    return { x: cam.C.x + d.x * t, y: h, z: cam.C.z + d.z * t };
  };
  // 視線と垂直面 z=zz の交点
  cam.hitZ = function (sx, sy, zz) {
    const d = cam.ray(sx, sy);
    const t = (zz - cam.C.z) / d.z;
    return { x: cam.C.x + d.x * t, y: cam.C.y + d.y * t, z: zz };
  };

  A.cam = cam;
})(window.A);
