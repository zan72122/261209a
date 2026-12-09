// a11 — 立体モデル（じょうろ・おもちゃ・花・レンガ・木枠・塀・飛び石・芝・チョウ）
'use strict';
(function (G) {
  const { M, V, Mesh, lin } = G;
  const W = G.World;
  const rnd = (() => { let s = 12345; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; })();
  const C = (r, g, b, a) => { const c = lin([r, g, b]); c.push(a === undefined ? 1 : a); return c; };

  // ---------- じょうろ ----------
  function buildCan() {
    const m = new Mesh();
    const green = C(52, 160, 96), greenDark = C(36, 120, 70), cream = C(238, 232, 214);
    const body = Mesh.lathe([
      [0.0, 0.0], [0.050, 0.0], [0.062, 0.004], [0.068, 0.016], [0.070, 0.05], [0.070, 0.095], [0.067, 0.122],
      [0.058, 0.142], [0.044, 0.153], [0.036, 0.156], [0.036, 0.166], [0.031, 0.167], [0.0, 0.163]
    ], 36, green, { sx: 1.28, sz: 0.98, mat: 0 });
    m.append(body);
    // ふたの口のふち
    const rim = Mesh.tube(Array.from({ length: 25 }, (_, k) => { const a = k / 24 * Math.PI * 2; return [Math.cos(a) * 0.036 * 1.28, 0.166, Math.sin(a) * 0.036 * 0.98]; }), 0.004, greenDark, 6, 0, null, false);
    m.append(rim);
    // 取っ手（うしろから上へ）
    const hp = [];
    for (let k = 0; k <= 20; k++) {
      const t = k / 20;
      const a = -0.55 + t * (Math.PI * 0.5 + 0.55 + 0.75);
      hp.push([0.012 + Math.cos(a) * 0.082, 0.138 + Math.sin(a) * 0.088, 0]);
    }
    m.append(Mesh.tube(hp, (t) => 0.0105 + 0.002 * Math.sin(t * Math.PI), green, 10, 0));
    // 注ぎ口
    const sp = [];
    for (let k = 0; k <= 12; k++) {
      const t = k / 12;
      sp.push([-0.072 - t * 0.175, 0.035 + t * 0.145 + Math.sin(t * Math.PI) * 0.012, 0]);
    }
    m.append(Mesh.tube(sp, (t) => 0.0175 - t * 0.0065, green, 12, 0));
    const tip = sp[sp.length - 1], prev = sp[sp.length - 3];
    const dir = V.norm(V.sub(tip, prev));
    // ハス口（y軸に作って注ぎ口の向きへ回す）
    const rose = new Mesh();
    rose.append(Mesh.lathe([[0.0105, -0.004], [0.013, 0.006], [0.022, 0.018], [0.033, 0.030], [0.036, 0.034], [0.0365, 0.037]], 28, cream, { mat: 0 }));
    // 穴のある面
    const face = new Mesh();
    const rings = 7, seg = 28;
    for (let r = 0; r <= rings; r++) for (let s = 0; s <= seg; s++) {
      const rr = r / rings * 0.0365, a = s / seg * Math.PI * 2;
      face.vert([Math.cos(a) * rr, 0.037 + 0.002 * (1 - r / rings), Math.sin(a) * rr], [0, 1, 0], cream, [0, 8, s / seg, r / rings]);
    }
    for (let r = 0; r < rings; r++) for (let s = 0; s < seg; s++) {
      const a = r * (seg + 1) + s, b = a + 1, c = a + seg + 1, d = c + 1;
      face.tri(a, c, b); face.tri(b, c, d);
    }
    rose.append(face);
    // y -> dir の回転
    const ang = Math.atan2(dir[1], dir[0]) - Math.PI / 2; // dir は xy 平面
    const rot = M.chain(M.translate(tip[0], tip[1], tip[2]), M.rotZ(ang));
    m.append(rose, rot);
    const roseLocal = V.add(tip, V.mul(dir, 0.038));
    return { mesh: m, roseLocal, roseDir: dir };
  }

  // ---------- アヒル ----------
  function buildDuck() {
    const m = new Mesh();
    const yel = C(255, 206, 40), beak = C(248, 120, 24), black = C(12, 12, 14), white = C(255, 255, 255);
    const add = (mesh, mat) => m.append(mesh, mat);
    add(Mesh.ellipsoid(0.085, 0.050, 0.064, yel, 26, 16, 1), M.translate(0, 0.050, 0));
    add(Mesh.ellipsoid(0.052, 0.046, 0.050, yel, 20, 12, 1), M.translate(0.040, 0.066, 0));
    add(Mesh.ellipsoid(0.036, 0.026, 0.030, yel, 16, 10, 1), M.chain(M.translate(-0.074, 0.080, 0), M.rotZ(0.75)));
    add(Mesh.ellipsoid(0.043, 0.042, 0.042, yel, 22, 14, 1), M.translate(0.055, 0.128, 0));
    add(Mesh.ellipsoid(0.034, 0.010, 0.026, beak, 16, 8, 1), M.chain(M.translate(0.098, 0.119, 0), M.rotZ(-0.12)));
    add(Mesh.ellipsoid(0.026, 0.007, 0.020, beak, 14, 8, 1), M.chain(M.translate(0.092, 0.108, 0), M.rotZ(-0.2)));
    for (const s of [-1, 1]) {
      add(Mesh.ellipsoid(0.0078, 0.0085, 0.006, black, 12, 8, 11), M.translate(0.083, 0.142, 0.027 * s));
      add(Mesh.ellipsoid(0.0024, 0.0024, 0.0018, white, 8, 6, 11), M.translate(0.087, 0.146, 0.0315 * s));
      add(Mesh.ellipsoid(0.042, 0.022, 0.012, yel, 18, 10, 1), M.chain(M.translate(-0.008, 0.070, 0.056 * s), M.rotY(0.12 * s), M.rotZ(0.25)));
    }
    return m;
  }

  // ---------- ビーチボール ----------
  function buildBall(r) {
    const cols = [C(225, 40, 40), C(250, 248, 240), C(40, 100, 220), C(250, 248, 240), C(255, 200, 30), C(250, 248, 240)];
    const white = C(250, 248, 240);
    return Mesh.ellipsoid(r, r, r, white, 36, 20, 0, (p, ang, sy) => {
      if (Math.abs(sy) > 0.93) return white;
      const k = Math.floor(((ang / (Math.PI * 2)) * 6 + 6) % 6);
      return cols[k];
    });
  }

  // ---------- おもちゃの船 ----------
  function buildBoat() {
    const m = new Mesh();
    const red = C(220, 50, 45), white = C(248, 246, 240), blue = C(40, 110, 210), wood = C(160, 120, 80);
    const NU = 22, NV = 12, Lh = 0.11, D = 0.052;
    const wfn = (u) => u > 0 ? 0.047 * Math.pow(Math.max(0, 1 - Math.pow(u, 2.0)), 0.75) : 0.047 * (1 - 0.30 * u * u);
    const grid = [];
    for (let a = 0; a <= NU; a++) {
      const u = -1 + 2 * a / NU, x = u * Lh, w = wfn(u);
      const keel = 0.006 * (1 - u * u);
      const row = [];
      for (let b = 0; b <= NV; b++) {
        const th = -Math.PI / 2 + b / NV * Math.PI; // -90..90 (左右のふち)
        const z = Math.sin(th) * w;
        const y = D - Math.cos(th) * (D - keel) * (0.55 + 0.45 * Math.sqrt(Math.max(0, w / 0.047)));
        row.push([x, y, z]);
      }
      grid.push(row);
    }
    const ids = [];
    for (let a = 0; a <= NU; a++) {
      const r = [];
      for (let b = 0; b <= NV; b++) {
        const p = grid[a][b];
        const pa = grid[Math.max(0, a - 1)][b], pb = grid[Math.min(NU, a + 1)][b];
        const qa = grid[a][Math.max(0, b - 1)], qb = grid[a][Math.min(NV, b + 1)];
        let n = V.norm(V.cross(V.sub(qb, qa), V.sub(pb, pa)));
        if (V.len(n) < 0.5 || isNaN(n[0])) n = [0, -1, 0];
        r.push(m.vert(p, n, p[1] < 0.026 ? red : white, [0, 0, 0, 0]));
      }
      ids.push(r);
    }
    for (let a = 0; a < NU; a++) for (let b = 0; b < NV; b++) {
      m.tri(ids[a][b], ids[a + 1][b], ids[a][b + 1]); m.tri(ids[a + 1][b], ids[a + 1][b + 1], ids[a][b + 1]);
    }
    // 甲板
    const deck = [];
    for (let a = 0; a <= NU; a++) {
      const u = -1 + 2 * a / NU, w = wfn(u);
      deck.push([m.vert([u * Lh, D, -w], [0, 1, 0], wood, [0, 2, 0, 0]), m.vert([u * Lh, D, w], [0, 1, 0], wood, [0, 2, 0, 0])]);
    }
    for (let a = 0; a < NU; a++) m.quad(deck[a][0], deck[a][1], deck[a + 1][1], deck[a + 1][0]);
    // 船室
    m.append(Mesh.box(0.055, 0.032, 0.056, white, 0), M.translate(-0.035, D, 0));
    m.append(Mesh.box(0.05, 0.006, 0.06, blue, 0), M.translate(-0.035, D + 0.032, 0));
    // 帆柱と帆
    m.append(Mesh.tube([[0.02, D, 0], [0.02, D + 0.17, 0]], 0.0035, wood, 8, 2));
    const sail = (x0, y0, x1, y1, x2, y2, col) => {
      const a = m.vert([x0, y0, 0], [0, 0, 1], col, [0, 7, 0, 0]);
      const b = m.vert([x1, y1, 0], [0, 0, 1], col, [0, 7, 1, 0]);
      const c = m.vert([x2, y2, 0], [0, 0, 1], col, [0, 7, 0, 1]);
      m.tri(a, b, c);
    };
    sail(0.017, D + 0.165, 0.017, D + 0.045, -0.075, D + 0.05, white);
    sail(0.023, D + 0.150, 0.023, D + 0.05, 0.085, D + 0.055, blue);
    return m;
  }

  // ---------- チューリップ ----------
  function petalSurface(nu, nv, fn) {
    // fn(u, v) -> [x,y,z]  (u -1..1, v 0..1)
    const P = [];
    for (let b = 0; b <= nv; b++) { const row = []; for (let a = 0; a <= nu; a++) row.push(fn(-1 + 2 * a / nu, b / nv)); P.push(row); }
    const N = [];
    for (let b = 0; b <= nv; b++) {
      const row = [];
      for (let a = 0; a <= nu; a++) {
        const du = V.sub(P[b][Math.min(nu, a + 1)], P[b][Math.max(0, a - 1)]);
        const dv = V.sub(P[Math.min(nv, b + 1)][a], P[Math.max(0, b - 1)][a]);
        let n = V.norm(V.cross(du, dv));
        if (isNaN(n[0])) n = [0, 1, 0];
        row.push(n);
      }
      N.push(row);
    }
    return { P, N };
  }
  function addMorphSurface(m, A, B, nu, nv, colFn, mat, swayFn) {
    const ids = [];
    for (let b = 0; b <= nv; b++) {
      const r = [];
      for (let a = 0; a <= nu; a++) {
        const u = -1 + 2 * a / nu, v = b / nv;
        const p = A.P[b][a], p2 = B.P[b][a];
        r.push(m.vert(p, A.N[b][a], colFn(u, v), [swayFn ? swayFn(p2) : 1, mat, a / nu, v], p2, B.N[b][a]));
      }
      ids.push(r);
    }
    for (let b = 0; b < nv; b++) for (let a = 0; a < nu; a++) {
      m.tri(ids[b][a], ids[b][a + 1], ids[b + 1][a]); m.tri(ids[b][a + 1], ids[b + 1][a + 1], ids[b + 1][a]);
    }
  }
  const stemGreen = C(92, 140, 58), leafGreen = C(88, 136, 78), leafGreen2 = C(70, 126, 52);

  function leaf(m, base, ang, len, wid, lift, droop, col, H) {
    // 茎の根元から外へ伸びる葉（中央に折り目）
    const ca = Math.cos(ang), sa = Math.sin(ang);
    const out = [ca, 0, sa], side = [-sa, 0, ca];
    const nv = 10;
    const make = (dr) => {
      const P = [], Nn = [];
      for (let b = 0; b <= nv; b++) {
        const t = b / nv;
        const c = V.add(base, V.add(V.mul(out, len * (0.25 * t + 0.75 * t * t) * 0.9), [0, len * (lift * t - dr * t * t), 0]));
        const w = wid * Math.pow(Math.sin(Math.PI * Math.min(1, t * 0.92 + 0.06)), 0.75) * (1 - 0.25 * t);
        const row = [V.add(c, V.add(V.mul(side, -w), [0, w * 0.25, 0])), c, V.add(c, V.add(V.mul(side, w), [0, w * 0.25, 0]))];
        P.push(row);
      }
      for (let b = 0; b <= nv; b++) {
        const row = [];
        const tv = V.sub(P[Math.min(nv, b + 1)][1], P[Math.max(0, b - 1)][1]);
        for (let a = 0; a < 3; a++) {
          const tu = V.sub(P[b][2], P[b][0]);
          let n = V.norm(V.cross(tu, tv)); if (n[1] < 0) n = V.mul(n, -1); if (isNaN(n[0])) n = [0, 1, 0];
          row.push(n);
        }
        Nn.push(row);
      }
      return { P, N: Nn };
    };
    const A = make(droop), B = make(droop);
    const ids = [];
    for (let b = 0; b <= nv; b++) {
      const r = [];
      for (let a = 0; a < 3; a++) {
        const p = A.P[b][a];
        r.push(m.vert(p, A.N[b][a], col, [Math.min(1, p[1] / H + 0.15), 6, a / 2, b / nv], B.P[b][a], B.N[b][a]));
      }
      ids.push(r);
    }
    for (let b = 0; b < nv; b++) for (let a = 0; a < 2; a++) {
      m.tri(ids[b][a], ids[b][a + 1], ids[b + 1][a]); m.tri(ids[b][a + 1], ids[b + 1][a + 1], ids[b + 1][a]);
    }
  }

  function stem(m, H, lean, r) {
    const pts = [];
    for (let k = 0; k <= 8; k++) { const t = k / 8; pts.push([lean[0] * t * t, H * t, lean[1] * t * t]); }
    m.append(Mesh.tube(pts, (t) => r * (1 - 0.25 * t), stemGreen, 6, 6, (p) => p[1] / H, false));
    return pts[pts.length - 1];
  }

  function buildTulip(main, edge, H) {
    const m = new Mesh();
    const top = stem(m, H, [0.004, 0.003], 0.0036);
    for (let k = 0; k < 2; k++) leaf(m, [0, 0.004 + k * 0.03, 0], k * 2.6 + 0.6, 0.15 - k * 0.03, 0.026, 0.95, 0.55 + k * 0.1, leafGreen, H);
    const base = C(250, 210, 70);
    for (let k = 0; k < 6; k++) {
      const inner = k % 2 === 1;
      const phi = k / 6 * Math.PI * 2 + (inner ? 0.0 : 0.0);
      const er = [Math.cos(phi), 0, Math.sin(phi)], et = [-Math.sin(phi), 0, Math.cos(phi)];
      const Lp = inner ? 0.048 : 0.052;
      const mk = (th0, th1, flare) => petalSurface(4, 7, (u, v) => {
        const th = th0 + th1 * v * v;
        const w = 0.0185 * Math.pow(Math.sin(Math.PI * Math.min(1, v * 0.93 + 0.07)), 0.55) * (1 + flare * v);
        const cup = -0.0065 * (1 - u * u) * Math.sin(Math.PI * Math.min(1, v * 0.9 + 0.1));
        const along = v * Lp;
        const rr = 0.006 + along * Math.sin(th) + cup;
        const yy = along * Math.cos(th) - (inner ? 0.002 : 0);
        return V.add(V.add(top, V.add(V.mul(er, rr), V.mul(et, u * w))), [0, yy, 0]);
      });
      const A = inner ? mk(0.03, 0.06, 0) : mk(0.10, 0.06, 0);
      const B = inner ? mk(0.36, 0.30, 0.1) : mk(0.52, 0.42, 0.12);
      addMorphSurface(m, A, B, 4, 7, (u, v) => {
        let c = v < 0.18 ? base : (v > 0.85 ? edge : main);
        if (v >= 0.18 && v < 0.3) c = c.map((x, i) => i < 3 ? (x + base[i]) / 2 : x);
        const cc = c.slice(); cc[3] = 0.0; return cc;
      }, 7, () => 1);
    }
    return m;
  }

  function buildPansy(petalCol, blotchCol, H) {
    const m = new Mesh();
    const top = stem(m, H, [0.0, 0.012], 0.0026);
    for (let k = 0; k < 5; k++) leaf(m, [0, 0.003, 0], k * 1.3 + 0.3, 0.07, 0.022, 0.55, 0.45, leafGreen2, H);
    const yellow = C(255, 214, 40);
    // 花の面はやや手前上向き
    const fz = V.norm([0, 0.55, 0.83]);
    const fx = [1, 0, 0], fy = V.norm(V.cross(fz, fx));
    const petals = [[100, 1.0, 0.030, false], [65, 1.0, 0.030, false], [205, 0.9, 0.028, true], [-25, 0.9, 0.028, true], [270, 1.15, 0.033, true]];
    petals.forEach(([deg, sc, Lp, hasBlotch], pi) => {
      const a = deg * Math.PI / 180;
      const dir = V.add(V.mul(fx, Math.cos(a)), V.mul(fy, Math.sin(a)));
      const side = V.cross(fz, dir);
      const mk = (open) => petalSurface(4, 6, (u, v) => {
        const w = 0.022 * sc * Math.pow(Math.sin(Math.PI * Math.min(1, v * 0.85 + 0.15)), 0.5);
        const along = v * Lp * sc * (open ? 1 : 0.45);
        const lift = open ? (0.004 * v * v - 0.003 * (1 - u * u) * v) : along * 1.6;
        const spread = open ? 1 : 0.3;
        return V.add(top, V.add(V.add(V.mul(dir, along * spread), V.mul(side, u * w * (open ? 1 : 0.5))), V.mul(fz, lift + 0.003 + pi * 0.0006)));
      });
      addMorphSurface(m, mk(false), mk(true), 4, 6, (u, v) => {
        let c = petalCol;
        if (v < 0.22) c = yellow;
        else if (hasBlotch && v < 0.62 && Math.abs(u) < 0.85) c = blotchCol;
        const cc = c.slice(); cc[3] = 0.0; return cc;
      }, 7, () => 1);
    });
    return m;
  }

  function buildDaisy(petalCol, tipCol, H) {
    const m = new Mesh();
    const top = stem(m, H, [0.0, 0.010], 0.0026);
    for (let k = 0; k < 5; k++) leaf(m, [0, 0.003, 0], k * 1.26 + 0.4, 0.075, 0.016, 0.5, 0.4, leafGreen2, H);
    const yellow = C(250, 196, 30), yellow2 = C(230, 160, 20);
    // 花の面はやや手前上向き
    const fz = V.norm([0, 0.62, 0.78]);
    const fx = [1, 0, 0], fy = V.norm(V.cross(fz, fx));
    const cnt = 18;
    for (let k = 0; k < cnt; k++) {
      const a = k / cnt * Math.PI * 2 + (k % 2) * 0.08;
      const dir = V.add(V.mul(fx, Math.cos(a)), V.mul(fy, Math.sin(a)));
      const side = V.cross(fz, dir);
      const Lp = 0.026 * (0.92 + 0.16 * ((k * 7) % 5) / 4);
      const mk = (open) => petalSurface(2, 5, (u, v) => {
        const w = 0.0042 * Math.pow(Math.sin(Math.PI * Math.min(1, v * 0.8 + 0.2)), 0.6);
        const r0 = 0.007;
        if (!open) {
          // つぼみ: 花びらは上へ閉じる
          return V.add(top, V.add(V.add(V.mul(dir, r0 * 0.6 + v * 0.002), V.mul(side, u * w * 0.5)), V.mul(fz, 0.003 + v * Lp * 0.45)));
        }
        const along = r0 + v * Lp;
        const lift = 0.0035 * v * v + 0.001 * (k % 2) - 0.0012 * (1 - u * u) * v;
        return V.add(top, V.add(V.add(V.mul(dir, along), V.mul(side, u * w)), V.mul(fz, 0.002 + lift)));
      });
      addMorphSurface(m, mk(false), mk(true), 2, 5, (u, v) => {
        const c = v > 0.8 ? tipCol : petalCol; const cc = c.slice(); cc[3] = 0.0; return cc;
      }, 7, () => 1);
    }
    // まん中（黄色いドーム）
    const disc = Mesh.lathe([[0.0, 0.0], [0.0075, 0.0005], [0.0085, 0.0025], [0.007, 0.0045], [0.004, 0.0058], [0.0, 0.0062]], 16, yellow, { mat: 1, cfn: (ang, y) => (y > 0.004 ? yellow : yellow2) });
    // y軸を fz に向ける
    const ang = Math.atan2(fz[2], fz[1]);
    const dm = new Mesh();
    dm.append(disc, M.chain(M.translate(top[0], top[1], top[2]), M.rotX(ang)));
    // つぼみの時は少し小さく
    for (let k = 0; k < dm.n; k++) {
      const o = k * G.STRIDE;
      dm.v[o + 14] = dm.v[o]; dm.v[o + 15] = dm.v[o + 1]; dm.v[o + 16] = dm.v[o + 2];
      dm.v[o] = top[0] + (dm.v[o] - top[0]) * 0.6; dm.v[o + 1] = top[1] + (dm.v[o + 1] - top[1]) * 0.6 + 0.004; dm.v[o + 2] = top[2] + (dm.v[o + 2] - top[2]) * 0.6;
    }
    m.append(dm);
    return m;
  }

  function buildMarigold(col, col2, H) {
    const m = new Mesh();
    const top = stem(m, H, [0.006, -0.004], 0.003);
    for (let k = 0; k < 6; k++) leaf(m, [0, 0.01 + k * 0.012, 0], k * 1.05, 0.065, 0.014, 0.8, 0.6, leafGreen2, H);
    // 頭: 小さな花びらの層を重ねたドーム
    const layers = 5;
    for (let l = 0; l < layers; l++) {
      const cnt = 10 + l * 2;
      for (let k = 0; k < cnt; k++) {
        const phi = (k + l * 0.37) / cnt * Math.PI * 2;
        const er = [Math.cos(phi), 0, Math.sin(phi)], et = [-Math.sin(phi), 0, Math.cos(phi)];
        const elev = 0.15 + l * 0.30; // 外側ほど寝る
        const mk = (open) => petalSurface(2, 3, (u, v) => {
          const r0 = open ? 0.004 + (layers - l) * 0.0035 : 0.002;
          const Lp = open ? 0.016 : 0.006;
          const th = open ? (Math.PI / 2 - elev) : 0.2;
          const along = v * Lp;
          const w = 0.0065 * Math.sin(Math.PI * Math.min(1, v * 0.8 + 0.2)) * (open ? 1 : 0.5);
          const ruffle = open ? 0.0015 * Math.sin(u * 3 + k) * v : 0;
          return V.add(top, V.add(V.add(V.mul(er, r0 + along * Math.sin(th)), V.mul(et, u * w)), [0, along * Math.cos(th) + ruffle + l * 0.0012 + (open ? 0 : 0.002), 0]));
        });
        addMorphSurface(m, mk(false), mk(true), 2, 3, (u, v) => {
          const c = (l + k) % 3 === 0 ? col2 : col; const cc = c.slice(); cc[3] = 0.0; return cc;
        }, 7, () => 1);
      }
    }
    return m;
  }

  // ---------- レンガ・木枠・塀・飛び石 ----------
  function buildBricks() {
    const m = new Mesh();
    const B = W.BED, L = W.L, h = 0.1, sink = 0.012;
    const cols = [C(170, 72, 52), C(150, 62, 46), C(182, 92, 62), C(160, 82, 62), C(140, 66, 52)];
    const ox = -L / 2, oz = -L / 2;
    const run = (x0, z0, len, alongX) => {
      let p = 0;
      while (p < len - 0.01) {
        const bl = Math.min(0.20, len - p);
        const col = cols[Math.floor(rnd() * cols.length)];
        const bx = Mesh.box(bl - 0.005, h + (rnd() - 0.5) * 0.004, B.b - 0.004, col, 4);
        const cx = alongX ? x0 + p + bl / 2 : x0 + B.b / 2, cz = alongX ? z0 + B.b / 2 : z0 + p + bl / 2;
        const tr = M.chain(M.translate(cx + ox + (rnd() - 0.5) * 0.002, -sink, cz + oz + (rnd() - 0.5) * 0.002), M.rotY((alongX ? 0 : Math.PI / 2) + (rnd() - 0.5) * 0.025));
        m.append(bx, tr);
        p += bl;
      }
    };
    run(B.x0, B.z0, B.x1 - B.x0, true);
    run(B.x0, B.z1 - B.b, B.x1 - B.x0, true);
    run(B.x0, B.z0 + B.b, B.z1 - B.z0 - 2 * B.b, false);
    run(B.x1 - B.b, B.z0 + B.b, B.z1 - B.z0 - 2 * B.b, false);
    return m;
  }

  function buildFrame() {
    const m = new Mesh();
    const B = W.BOX, L = W.L, H = B.top + 0.012;
    const wood = C(196, 168, 128), wood2 = C(186, 156, 118);
    const ox = -L / 2, oz = -L / 2;
    // 前後
    m.append(Mesh.box(B.x1 - B.x0, H, B.b, wood, 2), M.translate((B.x0 + B.x1) / 2 + ox, -0.012, B.z0 + B.b / 2 + oz));
    m.append(Mesh.box(B.x1 - B.x0, H, B.b, wood2, 2), M.translate((B.x0 + B.x1) / 2 + ox, -0.012, B.z1 - B.b / 2 + oz));
    // 左右
    const zl = B.z1 - B.z0 - 2 * B.b;
    m.append(Mesh.box(zl, H, B.b, wood2, 2), M.chain(M.translate(B.x0 + B.b / 2 + ox, -0.012, (B.z0 + B.z1) / 2 + oz), M.rotY(Math.PI / 2)));
    m.append(Mesh.box(zl, H, B.b, wood, 2), M.chain(M.translate(B.x1 - B.b / 2 + ox, -0.012, (B.z0 + B.z1) / 2 + oz), M.rotY(Math.PI / 2)));
    return m;
  }

  function buildFence() {
    const m = new Mesh();
    const z = -0.42, H = 1.25;
    for (let x = -1.2; x < 3.8; x += 0.103) {
      const t = rnd();
      const col = C(150 + t * 20, 112 + t * 14, 78 + t * 10);
      m.append(Mesh.box(0.095, H + (rnd() - 0.5) * 0.01, 0.014, col, 3), M.translate(x, -0.01, z));
    }
    // 横木
    m.append(Mesh.box(5.0, 0.07, 0.02, C(120, 90, 62), 2), M.translate(1.3, 0.15, z - 0.017));
    m.append(Mesh.box(5.0, 0.07, 0.02, C(120, 90, 62), 2), M.translate(1.3, 0.95, z - 0.017));
    return m;
  }

  function buildStones() {
    const m = new Mesh();
    W.STONES.forEach((s, si) => {
      const seg = 40, rings = 6;
      const base = C(146 + si * 6, 143 + si * 4, 136);
      const outline = (a) => s.r * (1 + 0.10 * Math.sin(a * 3 + s.seed * 2) + 0.06 * Math.sin(a * 5 + s.seed * 7));
      const ids = [];
      for (let r = 0; r <= rings; r++) {
        const row = [];
        for (let k = 0; k <= seg; k++) {
          const a = k / seg * Math.PI * 2, t = r / rings;
          const rr = outline(a) * t * 0.985;
          const y = s.h * (1 - 0.35 * t * t) + 0.0055;
          const n = V.norm([Math.cos(a) * t * 0.35, 1, Math.sin(a) * t * 0.35]);
          row.push(m.vert([s.x + Math.cos(a) * rr, y, s.z + Math.sin(a) * rr], n, base, [0, 5, 0, 0]));
        }
        ids.push(row);
      }
      for (let r = 0; r < rings; r++) for (let k = 0; k < seg; k++) { m.tri(ids[r][k], ids[r + 1][k], ids[r][k + 1]); m.tri(ids[r][k + 1], ids[r + 1][k], ids[r + 1][k + 1]); }
      // 側面
      const top = [], bot = [];
      for (let k = 0; k <= seg; k++) {
        const a = k / seg * Math.PI * 2, rr = outline(a);
        const n = [Math.cos(a), 0.2, Math.sin(a)];
        top.push(m.vert([s.x + Math.cos(a) * rr * 0.985, s.h * 0.65 + 0.0055, s.z + Math.sin(a) * rr * 0.985], n, base, [0, 5, 0, 0]));
        bot.push(m.vert([s.x + Math.cos(a) * rr * 1.02, -0.01, s.z + Math.sin(a) * rr * 1.02], n, base, [0, 5, 0, 0]));
      }
      for (let k = 0; k < seg; k++) { m.tri(top[k], bot[k], top[k + 1]); m.tri(top[k + 1], bot[k], bot[k + 1]); }
    });
    return m;
  }

  // ---------- 芝 ----------
  function buildGrass() {
    const m = new Mesh();
    const B = W.BED, X = W.BOX;
    const cols = [C(74, 112, 40), C(92, 128, 46), C(110, 140, 58), C(66, 100, 38), C(124, 140, 66)];
    const area = { x0: -0.9, x1: 3.5, z0: -0.40, z1: 2.4 };
    const n = 14000;
    for (let k = 0; k < n; k++) {
      const x = area.x0 + rnd() * (area.x1 - area.x0), z = area.z0 + rnd() * (area.z1 - area.z0);
      if (x > B.x0 - 0.02 && x < B.x1 + 0.0 && z > B.z0 - 0.02 && z < B.z1 + 0.0) continue;
      if (x > X.x0 - 0.02 && x < X.x1 + 0.0 && z > X.z0 - 0.02 && z < X.z1 + 0.0) continue;
      if (W.stoneAt(x, z) || W.stoneAt(x + 0.01, z + 0.01)) continue;
      // 塀ぎわと花壇ぎわは少し長め
      const patch = W.fbm(x * 4, z * 4);
      if (patch < 0.3 && rnd() < 0.5) continue;
      let gy = 0;
      if (x > W.X0 + 0.04 && x < W.X0 + (W.NX - 2) * W.L && z > 0.0 && z < W.Z0 + (W.NZ - 2) * W.L) gy = W.terrainAt(x, z);
      const h = 0.028 + 0.05 * rnd() * rnd() + 0.02 * patch;
      const w = 0.0028 + 0.0018 * rnd();
      const a = rnd() * Math.PI * 2;
      const lean = 0.25 + rnd() * 0.5;
      const dx = Math.cos(a), dz = Math.sin(a);
      const px = -dz, pz = dx;
      const col = cols[Math.floor(rnd() * cols.length)];
      const dark = col.map((c, i) => i < 3 ? c * 0.55 : c);
      const tipCol = col.map((c, i) => i < 3 ? c * 1.15 : c);
      const n0 = V.norm([dx * 0.4, 1, dz * 0.4]);
      const base = [x, gy - 0.002, z];
      const i0 = m.vert([x - px * w, gy - 0.002, z - pz * w], n0, dark, [0, 9, 0, 0], base, n0);
      const i1 = m.vert([x + px * w, gy - 0.002, z + pz * w], n0, dark, [0, 9, 1, 0], base, n0);
      const mx = x + dx * h * lean * 0.35, mz = z + dz * h * lean * 0.35;
      const i2 = m.vert([mx - px * w * 0.7, gy + h * 0.55, mz - pz * w * 0.7], n0, col, [0.55, 9, 0, 0.5], base, n0);
      const i3 = m.vert([mx + px * w * 0.7, gy + h * 0.55, mz + pz * w * 0.7], n0, col, [0.55, 9, 1, 0.5], base, n0);
      const i4 = m.vert([x + dx * h * lean, gy + h, z + dz * h * lean], n0, tipCol, [1, 9, 0.5, 1], base, n0);
      m.tri(i0, i1, i2); m.tri(i1, i3, i2); m.tri(i2, i3, i4);
    }
    return m;
  }

  // ---------- 砂場のスコップ ----------
  function buildShovel() {
    const m = new Mesh();
    const red = C(226, 46, 40), red2 = C(200, 36, 32);
    // 刃（先が原点、上へ伸びる、少し丸く反った板）
    const nu = 6, nv = 8, ids = [];
    for (let b = 0; b <= nv; b++) {
      const row = [];
      for (let a = 0; a <= nu; a++) {
        const u = -1 + 2 * a / nu, v = b / nv;
        const w = 0.036 * (0.55 + 0.45 * Math.sqrt(Math.sin(Math.PI * Math.min(1, v * 0.7 + 0.3))));
        const tipRound = v < 0.25 ? Math.sqrt(1 - Math.pow((0.25 - v) / 0.25, 2)) : 1;
        const x = u * w * tipRound, y = v * 0.085, z = -0.012 * (1 - u * u);
        row.push(m.vert([x, y, z], [0, 0, 1], red, [0, 12, a / nu, v]));
      }
      ids.push(row);
    }
    for (let b = 0; b < nv; b++) for (let a = 0; a < nu; a++) { m.tri(ids[b][a], ids[b][a + 1], ids[b + 1][a]); m.tri(ids[b][a + 1], ids[b + 1][a + 1], ids[b + 1][a]); }
    // ふち（立体感）
    // 柄
    m.append(Mesh.tube([[0, 0.08, -0.004], [0, 0.17, 0.0], [0, 0.22, 0.004]], 0.0085, red2, 10, 0));
    m.append(Mesh.ellipsoid(0.016, 0.012, 0.012, red2, 14, 8, 0), M.translate(0, 0.228, 0.004));
    return m;
  }

  // ---------- チョウ（モンシロチョウ） ----------
  function buildButterflyWing(side, yellowType) {
    const m = new Mesh();
    const white = yellowType ? C(255, 222, 40) : C(250, 250, 244), tip = yellowType ? C(120, 80, 30) : C(70, 70, 72), cream = yellowType ? C(240, 200, 30) : C(240, 236, 210);
    const fan = (pts, colFn) => {
      const c = m.vert([0, 0, 0], [0, 1, 0], cream, [0, 10, 0, 0]);
      const ids = pts.map((p) => m.vert([p[0], 0, p[1] * side], [0, 1, 0], colFn(p), [0, 10, 0, 0]));
      for (let k = 0; k < ids.length - 1; k++) { if (side > 0) m.tri(c, ids[k + 1], ids[k]); else m.tri(c, ids[k], ids[k + 1]); }
    };
    const fore = [], hind = [];
    for (let k = 0; k <= 10; k++) { const a = -0.15 + k / 10 * 1.35; const r = 0.03 * (1 - 0.15 * Math.cos(a * 2)); fore.push([Math.cos(a) * r * 0.8 + 0.004, Math.sin(a) * r]); }
    for (let k = 0; k <= 10; k++) { const a = 1.2 + k / 10 * 1.6; const r = 0.024; hind.push([Math.cos(a) * r - 0.002, Math.sin(a) * r]); }
    fan(fore, (p) => (p[0] > 0.012 && p[1] > 0.016) ? tip : white);
    fan(hind, () => white);
    // 前羽の黒い点
    return m;
  }
  function buildButterflyBody() {
    return Mesh.tube([[-0.012, 0, 0], [0, 0.001, 0], [0.01, 0.002, 0]], (t) => 0.0022 * Math.sin(Math.PI * (0.15 + 0.85 * t)), C(60, 60, 60), 6, 1);
  }

  // ---------- 花の配置 ----------
  function flowerLayout() {
    const B = W.BED;
    const x0 = B.x0 + B.b + 0.05, x1 = B.x1 - B.b - 0.05;
    const list = [];
    const rows = [
      { z: B.z0 + B.b + 0.06, n: 9, sc: 1.45, types: ['tulipR', 'tulipY', 'tulipP', 'tulipW', 'tulipR', 'tulipP', 'tulipY', 'tulipR', 'tulipW'] },
      { z: B.z0 + B.b + 0.20, n: 8, sc: 1.45, types: ['tulipP', 'mariO', 'tulipR', 'mariY', 'tulipY', 'mariO', 'tulipP', 'mariY'] },
      { z: B.z0 + B.b + 0.35, n: 8, sc: 1.6, types: ['mariY', 'daisyW', 'mariO', 'daisyP', 'mariO', 'daisyL', 'mariY', 'daisyR'] },
      { z: B.z1 - B.b - 0.06, n: 9, sc: 1.75, types: ['daisyW', 'daisyP', 'daisyR', 'daisyL', 'daisyW', 'daisyP', 'daisyW', 'daisyL', 'daisyR'] },
    ];
    rows.forEach((row, ri) => {
      for (let k = 0; k < row.n; k++) {
        const t = (k + 0.5 + (ri % 2 ? 0.25 : 0)) / row.n;
        list.push({ type: row.types[k % row.types.length], x: x0 + (x1 - x0) * Math.min(t, 0.98) + (rnd() - 0.5) * 0.03, z: row.z + (rnd() - 0.5) * 0.03, rot: (rnd() - 0.5) * 1.2, sc: row.sc * (0.92 + rnd() * 0.16) });
      }
    });
    // しおれた芽（最初から見えている）
    [1, 4, 7, 10, 12, 14, 19, 21, 23].forEach((i) => { if (list[i]) list[i].sprout = true; });
    return list;
  }

  function buildFlowerMeshes() {
    return {
      tulipR: { mesh: buildTulip(C(214, 32, 42), C(236, 70, 70), 0.27), H: 0.27 },
      tulipY: { mesh: buildTulip(C(252, 206, 38), C(255, 226, 90), 0.25), H: 0.25 },
      tulipP: { mesh: buildTulip(C(244, 120, 168), C(252, 180, 205), 0.26), H: 0.26 },
      tulipW: { mesh: buildTulip(C(246, 242, 232), C(240, 150, 175), 0.25), H: 0.25 },
      daisyW: { mesh: buildDaisy(C(252, 252, 250), C(250, 236, 240), 0.085), H: 0.085 },
      daisyP: { mesh: buildDaisy(C(248, 150, 190), C(236, 110, 160), 0.08), H: 0.08 },
      daisyL: { mesh: buildDaisy(C(190, 150, 235), C(170, 120, 220), 0.085), H: 0.085 },
      daisyR: { mesh: buildDaisy(C(250, 250, 250), C(236, 70, 110), 0.08), H: 0.08 },
      mariO: { mesh: buildMarigold(C(250, 120, 10), C(240, 90, 10), 0.15), H: 0.15 },
      mariY: { mesh: buildMarigold(C(255, 196, 20), C(250, 160, 20), 0.14), H: 0.14 },
    };
  }

  G.Models = { buildShovel, buildCan, buildDuck, buildBall, buildBoat, buildBricks, buildFrame, buildFence, buildStones, buildGrass, buildButterflyWing, buildButterflyBody, buildFlowerMeshes, flowerLayout, C };
})(typeof window !== 'undefined' ? window : globalThis);
