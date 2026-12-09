// a10 — 舞台：ダイニングテーブル、窓、外の景色、カーテン、日ざし
'use strict';
(function (A) {
  const U = A.U, cam = A.cam, T = A.T;
  const SC = {};

  // 寸法（メートル、テーブルの天板が y=0）
  const WALLZ = 1.02;
  const WIN = { x0: -0.86, x1: 0.86, y0: 0.13, y1: 1.18 };
  const OPEN = { x0: -0.80, x1: -0.02 };        // 開いているところ
  const TABLE = { x0: -0.95, x1: 0.95, z0: -0.4, z1: 0.85 };
  const FLOORY = -0.70;
  SC.WALLZ = WALLZ; SC.WIN = WIN; SC.OPEN = OPEN; SC.TABLE = TABLE;
  // 日ざしの向き（光の進む向き）
  SC.L = U.norm({ x: -0.26, y: -0.80, z: -0.50 });
  SC.sunK = 1;       // 日ざしの強さ
  SC.glow = 0;       // 大きなシャボン玉のあとの明るさ

  let woodTex = null, wallTex = null, dappleTex = null;
  let layers = {};

  const P = (x, y, z) => cam.projRaw(x, y, z);
  function poly(g, pts) {
    g.beginPath();
    pts.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)));
    g.closePath();
  }
  // 壁面（z 一定）の長方形
  function wallRect(x0, y0, x1, y1, z) {
    z = z === undefined ? WALLZ : z;
    return [P(x0, y1, z), P(x1, y1, z), P(x1, y0, z), P(x0, y0, z)];
  }

  SC.init = function () {
    woodTex = T.wood();
    wallTex = T.wall();
    dappleTex = T.dapple();
    SC.makeClouds();
    SC.makeTree();
    SC.makeCurtain();
  };

  // =========================================================
  // 静止したレイヤーを作る（画面サイズが変わったとき）
  // =========================================================
  SC.build = function () {
    const W = cam.W, H = cam.H, dpr = cam.dpr;
    const mk = () => { const c = U.canvas(W * dpr, H * dpr); const g = c.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); return [c, g]; };
    let c, g;

    // ---- 外：空 ----
    [c, g] = mk();
    const hz = P(0, cam.C.y, 30).y;
    const sky = g.createLinearGradient(0, hz - H * 1.2, 0, hz + 20);
    sky.addColorStop(0, '#5f9bd6');
    sky.addColorStop(0.55, '#8dbbe6');
    sky.addColorStop(0.9, '#cfe3f1');
    sky.addColorStop(1, '#e4eef2');
    g.fillStyle = sky; g.fillRect(0, 0, W, H);
    // 右上の太陽のほうが明るい
    const sun = P(4.5, 6, 6);
    const sg = g.createRadialGradient(sun.x, sun.y, 0, sun.x, sun.y, W * 0.9);
    sg.addColorStop(0, 'rgba(255,250,232,0.85)');
    sg.addColorStop(0.3, 'rgba(255,246,225,0.35)');
    sg.addColorStop(1, 'rgba(255,246,225,0)');
    g.fillStyle = sg; g.fillRect(0, 0, W, H);
    layers.sky = c;

    // ---- 外：家なみ・電柱・生け垣 ----
    [c, g] = mk();
    drawNeighborhood(g);
    layers.town = c;

    // ---- 部屋（壁・窓わく・床・テーブル）----
    [c, g] = mk();
    drawRoom(g);
    drawTable(g);
    layers.room = c;

    // ---- 光のバッファ（半分の解像度）----
    const lbs = 0.5;
    layers.light = U.canvas(W * dpr * lbs, H * dpr * lbs);
    layers.lightS = dpr * lbs;
    // 窓の穴と天板が画面のどこにあるか（そこだけ描き直す）
    const box = (pts, pad) => {
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
      for (const q of pts) { x0 = Math.min(x0, q.x); y0 = Math.min(y0, q.y); x1 = Math.max(x1, q.x); y1 = Math.max(y1, q.y); }
      x0 = Math.max(0, Math.floor(x0 - pad)); y0 = Math.max(0, Math.floor(y0 - pad));
      x1 = Math.min(W, Math.ceil(x1 + pad)); y1 = Math.min(H, Math.ceil(y1 + pad));
      return { x: x0, y: y0, w: Math.max(1, x1 - x0), h: Math.max(1, y1 - y0) };
    };
    SC.winBox = box([P(WIN.x0, WIN.y0, WALLZ), P(WIN.x1, WIN.y0, WALLZ), P(WIN.x0, WIN.y1, WALLZ), P(WIN.x1, WIN.y1, WALLZ)], 10);
    SC.buildTree();
    SC.topBox = box([P(TABLE.x0, 0, TABLE.z1), P(TABLE.x1, 0, TABLE.z1), P(TABLE.x1, 0, 0), P(TABLE.x0, 0, 0)], 6);
    // 外の木の位置
    SC.treeAnchor = P(-1.05, -1.1, 2.4);
    SC.treeScale = P(-1.05, 0, 2.4).k;
  };

  // ---- 家なみ ----
  function drawNeighborhood(g) {
    const r = U.rng(31);
    // 遠くの家
    const houses = [
      { x0: -9.5, x1: -3.2, z: 21, h: 6.4, roof: 2.2, wall: '#ece4d6', roofc: '#5b6470' },
      { x0: -1.6, x1: 4.6, z: 24, h: 6.8, roof: 2.0, wall: '#dfe2e3', roofc: '#4d5560' },
      { x0: 6.4, x1: 12.5, z: 22, h: 6.2, roof: 2.4, wall: '#f1e8da', roofc: '#6b5f5a' },
    ];
    const GY = -1.15; // 庭の地面
    for (const h of houses) {
      const y0 = GY, y1 = GY + h.h;
      poly(g, wallRect(h.x0, y0, h.x1, y1, h.z));
      g.fillStyle = h.wall; g.fill();
      // 壁の陰影
      const a = P(h.x0, y1, h.z), b = P(h.x0, y0, h.z);
      const wg = g.createLinearGradient(0, a.y, 0, b.y);
      wg.addColorStop(0, 'rgba(0,0,0,0.12)'); wg.addColorStop(0.2, 'rgba(0,0,0,0)'); wg.addColorStop(1, 'rgba(0,0,0,0.05)');
      g.fillStyle = wg; poly(g, wallRect(h.x0, y0, h.x1, y1, h.z)); g.fill();
      // 屋根（切妻を正面から：台形）
      const ov = 0.35;
      const rp = [P(h.x0 - ov, y1, h.z - 0.3), P(h.x1 + ov, y1, h.z - 0.3), P(h.x1 - 0.6, y1 + h.roof, h.z + 0.8), P(h.x0 + 0.6, y1 + h.roof, h.z + 0.8)];
      poly(g, rp); g.fillStyle = h.roofc; g.fill();
      // 瓦の筋
      g.strokeStyle = 'rgba(0,0,0,0.18)'; g.lineWidth = 0.8;
      for (let i = 1; i < 7; i++) {
        const t = i / 7;
        const yy = y1 + h.roof * t, zz = h.z - 0.3 + 1.1 * t;
        const p0 = P(U.lerp(h.x0 - ov, h.x0 + 0.6, t), yy, zz), p1 = P(U.lerp(h.x1 + ov, h.x1 - 0.6, t), yy, zz);
        g.beginPath(); g.moveTo(p0.x, p0.y); g.lineTo(p1.x, p1.y); g.stroke();
      }
      // 軒の影
      poly(g, wallRect(h.x0, y1 - 0.25, h.x1, y1, h.z));
      g.fillStyle = 'rgba(40,40,50,0.18)'; g.fill();
      // 窓
      const nw = Math.floor((h.x1 - h.x0 - 0.6) / 1.6);
      for (let i = 0; i < nw; i++) {
        const wx = h.x0 + 0.7 + i * 1.6;
        for (const wy of [GY + 1.2, GY + 3.9]) {
          poly(g, wallRect(wx, wy, wx + 0.8, wy + 1.0, h.z - 0.01));
          g.fillStyle = '#8e9aa3'; g.fill();
          poly(g, wallRect(wx + 0.05, wy + 0.05, wx + 0.75, wy + 0.95, h.z - 0.02));
          const gl = g.createLinearGradient(0, P(0, wy + 1, h.z).y, 0, P(0, wy, h.z).y);
          gl.addColorStop(0, '#a9c0cf'); gl.addColorStop(1, '#5d6c78');
          g.fillStyle = gl; g.fill();
          // 桟
          const m0 = P(wx + 0.4, wy + 0.05, h.z - 0.03), m1 = P(wx + 0.4, wy + 0.95, h.z - 0.03);
          g.strokeStyle = '#cfd4d6'; g.lineWidth = 1; g.beginPath(); g.moveTo(m0.x, m0.y); g.lineTo(m1.x, m1.y); g.stroke();
        }
      }
      // ベランダの手すり（2軒目）
      if (h.z === 24) {
        poly(g, wallRect(h.x0 + 0.3, GY + 3.0, h.x1 - 0.3, GY + 3.1, h.z - 0.6));
        g.fillStyle = '#b8bec3'; g.fill();
        g.strokeStyle = 'rgba(150,158,165,0.9)'; g.lineWidth = 1;
        for (let x = h.x0 + 0.4; x < h.x1 - 0.3; x += 0.18) {
          const a1 = P(x, GY + 2.25, h.z - 0.6), b1 = P(x, GY + 3.0, h.z - 0.6);
          g.beginPath(); g.moveTo(a1.x, a1.y); g.lineTo(b1.x, b1.y); g.stroke();
        }
      }
    }
    // 電柱と電線
    const pole = { x: 3.4, z: 12 };
    const pb = P(pole.x, GY, pole.z), pt = P(pole.x, GY + 10, pole.z);
    const pw = P(pole.x, 0, pole.z).k * 0.28;
    g.fillStyle = '#9a9a96';
    g.beginPath(); g.moveTo(pb.x - pw / 2, pb.y); g.lineTo(pt.x - pw / 2.6, pt.y); g.lineTo(pt.x + pw / 2.6, pt.y); g.lineTo(pb.x + pw / 2, pb.y); g.closePath(); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.18)';
    g.fillRect(pb.x - pw / 2 + pw * 0.15, pt.y, pw * 0.18, pb.y - pt.y);
    const armY = GY + 7.6;
    const a0 = P(pole.x - 0.7, armY, pole.z), a1 = P(pole.x + 0.7, armY, pole.z);
    g.strokeStyle = '#6e6e6c'; g.lineWidth = Math.max(1.5, pw * 0.25);
    g.beginPath(); g.moveTo(a0.x, a0.y); g.lineTo(a1.x, a1.y); g.stroke();
    g.strokeStyle = 'rgba(40,40,45,0.75)'; g.lineWidth = 1.1;
    for (const off of [-0.55, 0, 0.55]) {
      const s0 = P(-9, armY - 0.2 + off * 0.1, 9.5), s1 = P(pole.x + off, armY, pole.z), s2 = P(9, armY - 0.25, 6.5);
      g.beginPath(); g.moveTo(s0.x, s0.y);
      g.quadraticCurveTo((s0.x + s1.x) / 2, Math.max(s0.y, s1.y) + 10, s1.x, s1.y);
      g.quadraticCurveTo((s1.x + s2.x) / 2, Math.max(s1.y, s2.y) + 12, s2.x, s2.y);
      g.stroke();
    }
    // 生け垣
    const hz = 4.6, hy = GY + 1.15;
    const left = P(-3.5, hy, hz), right = P(3.5, hy, hz);
    const k = P(0, hy, hz).k;
    const base = P(0, GY, hz).y;
    g.fillStyle = '#4f7a3a';
    g.beginPath();
    g.moveTo(left.x - 50, base);
    for (let x = left.x - 50; x <= right.x + 50; x += 4) {
      const n = U.fbm2(x * 0.02, 1.3, 3);
      g.lineTo(x, left.y - n * k * 0.22 + k * 0.05);
    }
    g.lineTo(right.x + 50, base);
    g.closePath(); g.fill();
    // 葉のつぶつぶ
    for (let i = 0; i < 1400; i++) {
      const x = U.lerp(left.x - 50, right.x + 50, r());
      const n = U.fbm2(x * 0.02, 1.3, 3);
      const top = left.y - n * k * 0.22 + k * 0.05;
      const y = top + Math.pow(r(), 1.6) * (base - top);
      const lit = 1 - (y - top) / Math.max(1, base - top);
      const gr = 70 + lit * 70 + r() * 30;
      g.fillStyle = `rgba(${40 + lit * 50 + r() * 20},${gr + 20},${30 + lit * 25},0.85)`;
      g.beginPath(); g.ellipse(x, y, 2 + r() * 3, 1.5 + r() * 2, r() * 3, 0, U.TAU); g.fill();
    }
  }

  // ---- 部屋 ----
  function drawRoom(g) {
    const W = cam.W, H = cam.H;
    // 天井
    g.fillStyle = '#e4ded4';
    g.fillRect(0, 0, W, H);
    // 壁
    const pat = g.createPattern(wallTex, 'repeat');
    poly(g, wallRect(-4, FLOORY, 4, 1.72));
    g.fillStyle = pat; g.fill();
    g.save();
    poly(g, wallRect(-4, FLOORY, 4, 1.72));
    g.clip();
    // 壁の明るさ：上に行くほど暗い
    const top = P(0, 1.72, WALLZ).y, bot = P(0, FLOORY, WALLZ).y;
    const wg = g.createLinearGradient(0, top, 0, bot);
    wg.addColorStop(0, 'rgba(70,55,40,0.30)');
    wg.addColorStop(0.5, 'rgba(70,55,40,0.12)');
    wg.addColorStop(1, 'rgba(50,40,30,0.30)');
    g.fillStyle = wg; g.fillRect(0, 0, W, H);
    // 窓からのはね返りの光
    const wc = P(0, 0.6, WALLZ);
    const rg = g.createRadialGradient(wc.x, wc.y, 0, wc.x, wc.y, W * 0.8);
    rg.addColorStop(0, 'rgba(255,245,225,0.20)'); rg.addColorStop(1, 'rgba(255,245,225,0)');
    g.fillStyle = rg; g.fillRect(0, 0, W, H);
    g.restore();
    // 窓の穴をあける（外が見える）
    g.save();
    g.globalCompositeOperation = 'destination-out';
    poly(g, wallRect(WIN.x0, WIN.y0, WIN.x1, WIN.y1));
    g.fillStyle = '#000'; g.fill();
    g.restore();

    // 幅木
    poly(g, wallRect(-4, FLOORY, 4, FLOORY + 0.07));
    g.fillStyle = '#a78a6a'; g.fill();
    // 床（フローリング）
    const fl = [P(-4, FLOORY, -0.5), P(4, FLOORY, -0.5), P(4, FLOORY, WALLZ), P(-4, FLOORY, WALLZ)];
    poly(g, fl); g.fillStyle = '#7d5b3e'; g.fill();

    // 窓わく（アルミ、シャンパン色）
    const fw = 0.045;
    const frameC = '#c9c3b7', frameD = '#9c968b', frameL = '#ece7dc';
    // 外枠
    poly(g, wallRect(WIN.x0 - fw, WIN.y0 - fw, WIN.x1 + fw, WIN.y1 + fw, WALLZ - 0.005));
    g.save();
    const hole2 = wallRect(WIN.x0, WIN.y0, WIN.x1, WIN.y1, WALLZ - 0.005);
    g.moveTo(hole2[0].x, hole2[0].y); g.lineTo(hole2[3].x, hole2[3].y); g.lineTo(hole2[2].x, hole2[2].y); g.lineTo(hole2[1].x, hole2[1].y); g.closePath();
    g.fillStyle = frameC; g.fill('evenodd');
    g.restore();
    // 外枠の内側の奥行き（下枠は上面が見える）
    const sill = [P(WIN.x0, WIN.y0, WALLZ - 0.005), P(WIN.x1, WIN.y0, WALLZ - 0.005), P(WIN.x1, WIN.y0, WALLZ + 0.08), P(WIN.x0, WIN.y0, WALLZ + 0.08)];
    poly(g, sill); g.fillStyle = frameL; g.fill();
    // レール
    for (const rz of [WALLZ + 0.025, WALLZ + 0.055]) {
      const r0 = P(WIN.x0, WIN.y0 + 0.006, rz), r1 = P(WIN.x1, WIN.y0 + 0.006, rz);
      g.strokeStyle = frameD; g.lineWidth = 1.2; g.beginPath(); g.moveTo(r0.x, r0.y); g.lineTo(r1.x, r1.y); g.stroke();
    }
    // 左右・上の内側の面
    const sideL = [P(WIN.x0, WIN.y0, WALLZ - 0.005), P(WIN.x0, WIN.y1, WALLZ - 0.005), P(WIN.x0, WIN.y1, WALLZ + 0.08), P(WIN.x0, WIN.y0, WALLZ + 0.08)];
    poly(g, sideL); g.fillStyle = frameD; g.fill();
    const sideR = [P(WIN.x1, WIN.y0, WALLZ - 0.005), P(WIN.x1, WIN.y1, WALLZ - 0.005), P(WIN.x1, WIN.y1, WALLZ + 0.08), P(WIN.x1, WIN.y0, WALLZ + 0.08)];
    poly(g, sideR); g.fillStyle = frameD; g.fill();

    // 窓台の下の壁は影になる
    {
      const a = P(0, WIN.y0 - 0.075, WALLZ), b = P(0, -0.06, WALLZ);
      const sg = g.createLinearGradient(0, a.y, 0, b.y);
      sg.addColorStop(0, 'rgba(60,45,30,0.35)'); sg.addColorStop(1, 'rgba(60,45,30,0.12)');
      poly(g, wallRect(-4, -0.3, 4, WIN.y0 - 0.075));
      g.fillStyle = sg; g.fill();
    }
    // 窓台（内側の木の棚板）
    const ledge = [P(WIN.x0 - 0.12, WIN.y0 - 0.045, WALLZ - 0.10), P(WIN.x1 + 0.12, WIN.y0 - 0.045, WALLZ - 0.10), P(WIN.x1 + 0.12, WIN.y0 - 0.045, WALLZ), P(WIN.x0 - 0.12, WIN.y0 - 0.045, WALLZ)];
    poly(g, ledge); g.fillStyle = '#d8c3a2'; g.fill();
    const ledgeF = [P(WIN.x0 - 0.12, WIN.y0 - 0.045, WALLZ - 0.10), P(WIN.x1 + 0.12, WIN.y0 - 0.045, WALLZ - 0.10), P(WIN.x1 + 0.12, WIN.y0 - 0.075, WALLZ - 0.10), P(WIN.x0 - 0.12, WIN.y0 - 0.075, WALLZ - 0.10)];
    poly(g, ledgeF); g.fillStyle = '#b89c78'; g.fill();

    // ガラス戸（右半分に2枚重なっている）
    drawPane(g, 0.0, WIN.x1, WALLZ + 0.055, true);
    drawPane(g, -0.03, WIN.x1 - 0.03, WALLZ + 0.025, false);
    // 網戸（いちばん右に寄せてある）
    const sx0 = WIN.x1 - 0.30;
    poly(g, wallRect(sx0, WIN.y0, WIN.x1, WIN.y1, WALLZ + 0.07));
    g.fillStyle = 'rgba(60,62,66,0.28)'; g.fill();

    // カーテンレール
    const rail = wallRect(WIN.x0 - 0.25, WIN.y1 + 0.10, WIN.x1 + 0.25, WIN.y1 + 0.135, WALLZ - 0.08);
    poly(g, rail); g.fillStyle = '#efeae1'; g.fill();
    g.strokeStyle = 'rgba(0,0,0,0.15)'; g.lineWidth = 1; g.stroke();

    // 窓台の上の小さな鉢植え（多肉植物）
    drawPot(g, 0.58, WIN.y0 - 0.045, WALLZ - 0.05);
  }

  // ガラス戸（框とガラス）
  function drawPane(g, x0, x1, z, outer) {
    const fw = 0.035;
    // ガラス
    const gl = wallRect(x0 + fw, WIN.y0 + fw, x1 - fw, WIN.y1 - fw, z);
    poly(g, gl);
    const a = gl[0], b = gl[3];
    const gg = g.createLinearGradient(a.x, a.y, b.x + (b.y - a.y) * 0.3, b.y);
    gg.addColorStop(0, 'rgba(235,242,248,0.22)');
    gg.addColorStop(0.45, 'rgba(210,225,235,0.10)');
    gg.addColorStop(1, 'rgba(160,175,185,0.18)');
    g.fillStyle = gg; g.fill();
    // 映り込みの斜めの筋
    g.save(); poly(g, gl); g.clip();
    for (let i = 0; i < 3; i++) {
      const p0 = P(U.lerp(x0, x1, 0.2 + i * 0.25), WIN.y1, z), p1 = P(U.lerp(x0, x1, 0.05 + i * 0.25), WIN.y0, z);
      g.strokeStyle = `rgba(255,255,255,${0.10 - i * 0.025})`;
      g.lineWidth = P(0, 0.5, z).k * (0.05 + i * 0.02);
      g.beginPath(); g.moveTo(p0.x, p0.y); g.lineTo(p1.x, p1.y); g.stroke();
    }
    g.restore();
    // 框
    const fc = outer ? '#bdb6a9' : '#cfc8bb';
    for (const r of [[x0, WIN.y0, x0 + fw, WIN.y1], [x1 - fw, WIN.y0, x1, WIN.y1], [x0, WIN.y1 - fw, x1, WIN.y1], [x0, WIN.y0, x1, WIN.y0 + fw * 1.4]]) {
      poly(g, wallRect(r[0], r[1], r[2], r[3], z));
      g.fillStyle = fc; g.fill();
    }
    // クレセント錠（開いている側の框）
    if (!outer) {
      const kx = x0 + fw * 0.5, ky = 0.62;
      const kp = P(kx, ky, z - 0.01);
      g.fillStyle = '#a8a196';
      g.beginPath(); g.ellipse(kp.x, kp.y, kp.k * 0.012, kp.k * 0.03, 0, 0, U.TAU); g.fill();
    }
    // 框のハイライト
    const h0 = P(x0 + fw * 0.2, WIN.y1, z), h1 = P(x0 + fw * 0.2, WIN.y0, z);
    g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = 1;
    g.beginPath(); g.moveTo(h0.x, h0.y); g.lineTo(h1.x, h1.y); g.stroke();
  }

  function drawPot(g, x, y, z) {
    const k = P(x, y, z).k;
    const b = P(x, y, z), t = P(x, y + 0.07, z);
    const rw = 0.045 * k, rt = 0.052 * k;
    // 鉢（素焼き）
    g.fillStyle = '#b8693f';
    g.beginPath();
    g.moveTo(b.x - rw, b.y); g.lineTo(t.x - rt, t.y); g.lineTo(t.x + rt, t.y); g.lineTo(b.x + rw, b.y); g.closePath(); g.fill();
    const pg = g.createLinearGradient(t.x - rt, 0, t.x + rt, 0);
    pg.addColorStop(0, 'rgba(0,0,0,0.25)'); pg.addColorStop(0.5, 'rgba(255,255,255,0.08)'); pg.addColorStop(1, 'rgba(0,0,0,0.35)');
    g.fillStyle = pg; g.fill();
    g.fillStyle = '#c87a4e';
    g.fillRect(t.x - rt * 1.06, t.y - 0.012 * k, rt * 2.12, 0.014 * k);
    // 多肉の葉
    const r = U.rng(8);
    for (let i = 0; i < 14; i++) {
      const a = -Math.PI / 2 + (r() - 0.5) * 2.4;
      const L = (0.035 + r() * 0.03) * k;
      const sx = t.x + (r() - 0.5) * rt * 0.8, sy = t.y - 0.008 * k;
      g.save(); g.translate(sx, sy); g.rotate(a + Math.PI / 2);
      const lg = g.createLinearGradient(0, 0, 0, -L);
      lg.addColorStop(0, '#5f8a55'); lg.addColorStop(1, '#a9c79a');
      g.fillStyle = lg;
      g.beginPath(); g.ellipse(0, -L / 2, L * 0.22, L / 2, 0, 0, U.TAU); g.fill();
      g.restore();
    }
  }

  // ---- テーブル ----
  function drawTable(g) {
    const dpr = cam.dpr;
    // 脚（両端のみ見える）
    for (const sx of [-1, 1]) {
      const lx = sx * (TABLE.x1 - 0.06);
      const top = P(lx, -0.03, TABLE.z1 - 0.06), bot = P(lx, FLOORY, TABLE.z1 - 0.06);
      const w = top.k * 0.035;
      g.fillStyle = '#9b7550';
      g.fillRect(top.x - w, top.y, w * 2, bot.y - top.y);
    }
    // 天板の側面（左右の端・奥の端）
    const th = 0.03;
    const farF = [P(TABLE.x0, 0, TABLE.z1), P(TABLE.x1, 0, TABLE.z1), P(TABLE.x1, -th, TABLE.z1), P(TABLE.x0, -th, TABLE.z1)];
    poly(g, farF); g.fillStyle = '#8f6a45'; g.fill();
    for (const sx of [TABLE.x0, TABLE.x1]) {
      const sf = [P(sx, 0, TABLE.z0), P(sx, 0, TABLE.z1), P(sx, -th, TABLE.z1), P(sx, -th, TABLE.z0)];
      poly(g, sf); g.fillStyle = '#a07a52'; g.fill();
    }
    // 天板（行ごとに木目を貼る）
    const tw = woodTex.width, tH = woodTex.height;
    const far = P(0, 0, TABLE.z1);
    const y0 = Math.max(0, Math.floor(far.y * dpr)), y1 = Math.ceil(cam.H * dpr);
    g.save();
    g.setTransform(1, 0, 0, 1, 0, 0);
    for (let yy = y0; yy < y1; yy++) {
      const hit = cam.hitPlane(cam.W / 2, (yy + 0.5) / dpr, 0);
      if (!hit) continue;
      const z = hit.z;
      if (z > TABLE.z1 || z < TABLE.z0) continue;
      const pl = P(TABLE.x0, 0, z), pr = P(TABLE.x1, 0, z);
      const sv = ((z - TABLE.z0) / (TABLE.z1 - TABLE.z0)) * (tH - 1);
      g.drawImage(woodTex, 0, sv, tw, 1, pl.x * dpr, yy, (pr.x - pl.x) * dpr, 1.2);
    }
    g.restore();
    // 天板の明るさ（手前は少し暗い）
    const topPoly = [P(TABLE.x0, 0, TABLE.z1), P(TABLE.x1, 0, TABLE.z1), P(TABLE.x1, 0, TABLE.z0), P(TABLE.x0, 0, TABLE.z0)];
    g.save(); poly(g, topPoly); g.clip();
    const fy = far.y, ny = cam.H;
    const sh = g.createLinearGradient(0, fy, 0, ny);
    sh.addColorStop(0, 'rgba(60,40,20,0.10)');
    sh.addColorStop(0.5, 'rgba(60,40,20,0.16)');
    sh.addColorStop(1, 'rgba(40,25,10,0.40)');
    g.fillStyle = sh; g.fillRect(0, 0, cam.W, cam.H);
    // 窓の映り込み（つやのある天板）
    const rl = P(OPEN.x0, 0, TABLE.z1), rr = P(WIN.x1, 0, TABLE.z1);
    const rb = P(0, 0, 0.35);
    const rfg = g.createLinearGradient(0, fy, 0, rb.y);
    rfg.addColorStop(0, 'rgba(255,252,245,0.34)');
    rfg.addColorStop(0.35, 'rgba(255,252,245,0.12)');
    rfg.addColorStop(1, 'rgba(255,252,245,0)');
    g.fillStyle = rfg;
    const rbl = P(OPEN.x0 - 0.1, 0, 0.35), rbr = P(WIN.x1 + 0.1, 0, 0.35);
    g.beginPath(); g.moveTo(rl.x, fy); g.lineTo(rr.x, fy); g.lineTo(rbr.x, rbl.y); g.lineTo(rbl.x, rbl.y); g.closePath(); g.fill();
    // 映り込みの中の窓わく（暗い縦の帯）
    for (const mx of [-0.02, WIN.x1 - 0.32]) {
      const m0 = P(mx, 0, TABLE.z1), m1 = P(mx + 0.01, 0, 0.5);
      g.strokeStyle = 'rgba(90,70,50,0.10)'; g.lineWidth = m0.k * 0.04;
      g.beginPath(); g.moveTo(m0.x, m0.y); g.lineTo(m1.x, m1.y); g.stroke();
    }
    g.restore();
    // 奥の角のハイライト
    g.strokeStyle = 'rgba(255,240,220,0.5)'; g.lineWidth = 1;
    g.beginPath(); g.moveTo(farF[0].x, farF[0].y); g.lineTo(farF[1].x, farF[1].y); g.stroke();
  }

  // =========================================================
  // 雲
  // =========================================================
  SC.makeClouds = function () {
    SC.clouds = [];
    for (let i = 0; i < 6; i++) {
      const S = 300;
      const c = U.canvas(S, S * 0.6), g = c.getContext('2d');
      const r = U.rng(100 + i);
      const blobs = [];
      for (let j = 0; j < 22; j++) {
        const t = r();
        const x = S * (0.15 + 0.7 * t), base = S * 0.42;
        const hgt = Math.sin(t * Math.PI) * S * 0.18 + 5;
        blobs.push({ x, y: base - r() * hgt, r: S * (0.06 + r() * 0.07) * (0.6 + Math.sin(t * Math.PI)) });
      }
      // 影の部分
      for (const b of blobs) {
        const gr = g.createRadialGradient(b.x, b.y + b.r * 0.3, 0, b.x, b.y + b.r * 0.3, b.r * 1.2);
        gr.addColorStop(0, 'rgba(196,206,220,0.9)'); gr.addColorStop(1, 'rgba(196,206,220,0)');
        g.fillStyle = gr; g.beginPath(); g.arc(b.x, b.y + b.r * 0.3, b.r * 1.2, 0, U.TAU); g.fill();
      }
      for (const b of blobs) {
        const gr = g.createRadialGradient(b.x - b.r * 0.2, b.y - b.r * 0.35, 0, b.x, b.y, b.r);
        gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.7, 'rgba(250,251,253,0.85)'); gr.addColorStop(1, 'rgba(240,244,250,0)');
        g.fillStyle = gr; g.beginPath(); g.arc(b.x, b.y, b.r, 0, U.TAU); g.fill();
      }
      SC.clouds.push({ img: c, x: U.srand(-30, 30), y: U.srand(4, 9), z: U.srand(40, 70), w: U.srand(14, 26), sp: U.srand(0.08, 0.16) });
    }
  };

  // =========================================================
  // 外の木（ハナミズキのような若葉）
  // =========================================================
  SC.makeTree = function () {
    const r = U.rng(77);
    SC.leafSprites = [];
    for (let i = 0; i < 4; i++) {
      const S = 128;
      const c = U.canvas(S, S), g = c.getContext('2d');
      for (let j = 0; j < 70; j++) {
        const a = r() * U.TAU, d = Math.pow(r(), 0.6) * S * 0.42;
        const x = S / 2 + Math.cos(a) * d, y = S / 2 + Math.sin(a) * d * 0.8;
        const lit = 0.5 - (y - S / 2) / S + r() * 0.3;
        const col = U.mixc([46, 92, 40], [150, 196, 92], U.clamp(lit, 0, 1));
        g.fillStyle = U.rgba(col[0], col[1], col[2], 0.92);
        g.save(); g.translate(x, y); g.rotate(r() * U.TAU);
        g.beginPath(); g.ellipse(0, 0, 3.5 + r() * 3, 2 + r() * 1.5, 0, 0, U.TAU); g.fill();
        g.restore();
      }
      SC.leafSprites.push(c);
    }
    // 枝と葉のかたまり（木の根元からの相対位置、メートル）
    SC.branches = [];
    SC.leafClusters = [];
    const grow = (x, y, ang, len, w, depth) => {
      const x2 = x + Math.cos(ang) * len, y2 = y + Math.sin(ang) * len;
      SC.branches.push({ x, y, x2, y2, w, depth });
      // 枝ぞいに葉のかたまり
      if (depth >= 1) {
        const n = 1 + Math.floor(len * 3);
        for (let i = 0; i < n; i++) {
          const t = (i + 0.6) / n;
          SC.leafClusters.push({ x: U.lerp(x, x2, t) + (r() - 0.5) * 0.35, y: U.lerp(y, y2, t) + (r() - 0.3) * 0.3, s: 0.5 + r() * 0.45 + depth * 0.05, ph: r() * 10, depth });
        }
      }
      if (depth > 4 || len < 0.15) {
        for (let i = 0; i < 4; i++) SC.leafClusters.push({ x: x2 + (r() - 0.5) * 0.6, y: y2 + (r() - 0.4) * 0.45, s: 0.6 + r() * 0.5, ph: r() * 10, depth });
        return;
      }
      for (let i = 0; i < 2; i++) {
        const na = ang + (i === 0 ? -1 : 1) * (0.35 + r() * 0.35) + (r() - 0.5) * 0.2;
        grow(x2, y2, na, len * (0.68 + r() * 0.15), w * 0.66, depth + 1);
      }
    };
    grow(0, 0, Math.PI / 2 + 0.08, 1.35, 0.13, 0);
    grow(0.05, 1.6, 0.55, 0.85, 0.06, 2);
    grow(0.02, 2.1, 0.30, 0.9, 0.05, 2);
    // 奥のものから描けるよう、葉は下から上へ
    SC.leafClusters.sort((a, b) => a.depth - b.depth);
  };

  // =========================================================
  // レースのカーテン（左側に寄せてある。下のほうが風でゆれる）
  // =========================================================
  SC.makeCurtain = function () {
    SC.curtain = { folds: 11, x0: WIN.x0 - 0.20, x1: WIN.x0 + 0.30, top: WIN.y1 + 0.10, bot: WIN.y0 + 0.02, z: WALLZ - 0.09, gust: 0 };
  };

  // =========================================================
  // 毎フレーム描く
  // =========================================================
  SC.time = 0;
  SC.update = function (dt) {
    SC.time += dt;
    for (const c of SC.clouds) { c.x += c.sp * dt; if (c.x > 45) c.x = -45; }
    const cu = SC.curtain;
    cu.gust = U.damp(cu.gust, 0.5 + 0.5 * Math.max(0, U.wobble(SC.time * 0.35, 3)), 1.2, dt);
    // 小鳥
    if (!SC.bird && Math.random() < dt / 14) {
      SC.bird = { t: 0, x: -6, y: U.rand(2.5, 4.5), z: U.rand(9, 14), dir: 1, sp: U.rand(2.2, 3.2) };
      A.S.bird();
    }
    if (SC.bird) {
      const b = SC.bird; b.t += dt; b.x += b.sp * dt; b.y += Math.sin(b.t * 2) * 0.004;
      if (b.x > 8) SC.bird = null;
    }
    if (Math.random() < dt / 9) A.S.bird();
  };

  // 外の景色
  SC.drawOutside = function (ctx) {
    const b = SC.winBox, d = cam.dpr;
    ctx.save();
    ctx.beginPath(); ctx.rect(b.x, b.y, b.w, b.h); ctx.clip();
    ctx.drawImage(layers.sky, b.x * d, b.y * d, b.w * d, b.h * d, b.x, b.y, b.w, b.h);
    // 雲
    for (const c of SC.clouds) {
      const p = P(c.x, c.y, c.z);
      const w = c.w * p.k, h = w * 0.6;
      ctx.globalAlpha = 0.95;
      ctx.drawImage(c.img, p.x - w / 2, p.y - h * 0.6, w, h);
    }
    ctx.globalAlpha = 1;
    ctx.drawImage(layers.town, b.x * d, b.y * d, b.w * d, b.h * d, b.x, b.y, b.w, b.h);
    // 鳥
    if (SC.bird) {
      const b = SC.bird; const p = P(b.x, b.y, b.z);
      const s = p.k * 0.12, fl = Math.sin(b.t * 18) * 0.7;
      ctx.strokeStyle = 'rgba(50,50,60,0.8)'; ctx.lineWidth = Math.max(1, s * 0.25);
      ctx.beginPath(); ctx.moveTo(p.x - s, p.y - s * fl); ctx.quadraticCurveTo(p.x - s * 0.4, p.y - s * 0.3, p.x, p.y);
      ctx.quadraticCurveTo(p.x + s * 0.4, p.y - s * 0.3, p.x + s, p.y - s * fl); ctx.stroke();
    }
    SC.drawTree(ctx);
    ctx.restore();
  };

  const TREE_BASE = { x: -1.85, y: -1.15, z: 3.2 };
  // 木は一枚の絵にしておき、横の帯ごとにずらして風でしなる様子を出す
  SC.drawTreeStatic = function (ctx) {
    const base = TREE_BASE;
    const tp = (bx, by) => P(base.x + bx, base.y + by, base.z);
    ctx.lineCap = 'round';
    for (const b of SC.branches) {
      const p0 = tp(b.x, b.y), p1 = tp(b.x2, b.y2);
      ctx.strokeStyle = b.depth < 2 ? '#5b4a3c' : '#6a584a';
      ctx.lineWidth = Math.max(1, b.w * p0.k);
      ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke();
    }
    for (let i = 0; i < SC.leafClusters.length; i++) {
      const l = SC.leafClusters[i];
      const p = tp(l.x, l.y);
      const s = l.s * p.k;
      ctx.drawImage(SC.leafSprites[i % 4], p.x - s / 2, p.y - s / 2, s, s);
    }
  };
  SC.buildTree = function () {
    const b = SC.winBox, d = cam.dpr, pad = 70;
    const c = U.canvas((b.w + pad * 2) * d, b.h * d), g = c.getContext('2d');
    g.setTransform(d, 0, 0, d, -(b.x - pad) * d, -b.y * d);
    SC.drawTreeStatic(g);
    SC.treeLayer = { c, pad };
  };
  SC.drawTree = function (ctx) {
    const t = SC.time;
    const base = TREE_BASE;
    const sway = U.wobble(t * 0.6, 1.1) * 0.02 + Math.sin(t * 0.9) * 0.008;
    const b = SC.winBox, d = cam.dpr, L = SC.treeLayer;
    if (!L) return;
    const N = 32;
    const Hd = L.c.height;
    const cxs = b.x + b.w * 0.2;
    for (let j = 0; j < N; j++) {
      const v0 = Math.round((j / N) * Hd), v1 = Math.round(((j + 1) / N) * Hd);
      if (v1 <= v0) continue;
      const ym = b.y + (v0 + v1) / 2 / d;
      const hit = cam.hitZ(cxs, ym, base.z);
      const by = hit.y - base.y;
      if (by < 0) continue;
      const k = P(base.x, hit.y, base.z).k;
      const fl = Math.sin(t * 1.7 + j * 0.9) * 0.004 * Math.min(1, by / 3);
      const dx = (sway * by * by * 0.4 + fl) * k;
      ctx.drawImage(L.c, 0, v0, L.c.width, v1 - v0, b.x - L.pad + dx, b.y + v0 / d, L.c.width / d, (v1 - v0) / d);
    }
  };

  // 部屋（静止レイヤー）
  SC.drawRoom = function (ctx) {
    ctx.drawImage(layers.room, 0, 0, cam.W, cam.H);
  };

  // カーテン
  SC.drawCurtain = function (ctx) {
    const cu = SC.curtain, t = SC.time;
    const n = cu.folds;
    const rows = 14;
    const pts = [];
    for (let i = 0; i <= n; i++) {
      const col = [];
      const u = i / n;
      for (let j = 0; j <= rows; j++) {
        const v = j / rows; // 0 上, 1 下
        const sway = (Math.sin(t * 1.3 + u * 2.1) * 0.5 + U.wobble(t * 0.8, u * 3)) * cu.gust;
        const billow = v * v * (0.05 + 0.06 * cu.gust) * (0.6 + 0.4 * Math.sin(t * 0.9 + u * 4));
        const x = U.lerp(cu.x0, cu.x1, u) + v * v * 0.04 * sway + Math.sin(u * Math.PI * n) * 0.006;
        const y = U.lerp(cu.top, cu.bot, v) + v * v * 0.012 * Math.abs(sway);
        const z = cu.z - billow - Math.cos(u * Math.PI * n) * 0.012;
        col.push(P(x, y, z));
      }
      pts.push(col);
    }
    for (let i = 0; i < n; i++) {
      const a = pts[i], b = pts[i + 1];
      // ひだの明暗
      const shade = 0.5 + 0.5 * Math.cos((i + 0.5) / n * Math.PI * n);
      ctx.beginPath();
      ctx.moveTo(a[0].x, a[0].y);
      for (let j = 1; j <= rows; j++) ctx.lineTo(a[j].x, a[j].y);
      for (let j = rows; j >= 0; j--) ctx.lineTo(b[j].x, b[j].y);
      ctx.closePath();
      ctx.fillStyle = `rgba(${248 - shade * 30},${246 - shade * 32},${240 - shade * 34},${0.55 + shade * 0.1})`;
      ctx.fill();
    }
    // すそ
    ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let i = 0; i <= n; i++) { const p = pts[i][rows]; i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y); }
    ctx.stroke();
    // 厚手のカーテン（両端、ほとんど動かない）
    for (const side of [-1, 1]) {
      const xa = side < 0 ? WIN.x0 - 0.42 : WIN.x1 + 0.12, xb = side < 0 ? WIN.x0 - 0.16 : WIN.x1 + 0.40;
      const q = [P(xa, cu.top, cu.z - 0.02), P(xb, cu.top, cu.z - 0.02), P(xb + side * 0.02, FLOORY + 0.1, cu.z - 0.03), P(xa + side * 0.02, FLOORY + 0.1, cu.z - 0.03)];
      poly(ctx, q);
      const gg = ctx.createLinearGradient(q[0].x, 0, q[1].x, 0);
      for (let k = 0; k <= 6; k++) gg.addColorStop(k / 6, k % 2 ? '#8e9a7c' : '#a7b293');
      ctx.fillStyle = gg; ctx.fill();
    }
  };

  // ---- 光（日だまり、木もれ日、窓わくの影、物の影）----
  // shadowFn(g): 影の形を描く（光バッファの座標）
  SC.patchPoly = function () {
    // 開口部を光の向きに沿ってテーブルへ写す
    const L = SC.L;
    const pr = (x, y) => { const t = y / -L.y; return { x: x + L.x * t, y: 0, z: WALLZ + L.z * t }; };
    return [pr(WIN.x0, WIN.y1), pr(WIN.x1, WIN.y1), pr(WIN.x1, WIN.y0), pr(WIN.x0, WIN.y0)];
  };
  SC.shadowOnTable = function (p) {
    const L = SC.L; const t = p.y / -L.y;
    return { x: p.x + L.x * t, y: 0, z: p.z + L.z * t };
  };

  SC.drawLight = function (ctx, shadowFn) {
    const lb = layers.light, g = lb.getContext('2d');
    const s = layers.lightS;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalCompositeOperation = 'source-over';
    g.clearRect(0, 0, lb.width, lb.height);
    g.setTransform(s, 0, 0, s, 0, cam.shiftY * s);
    // テーブルの天板の範囲だけ
    const top = [P(TABLE.x0, 0, TABLE.z1), P(TABLE.x1, 0, TABLE.z1), P(TABLE.x1, 0, 0), P(TABLE.x0, 0, 0)];
    g.save(); poly(g, top); g.clip();
    const pp = SC.patchPoly().map((q) => P(q.x, 0, q.z));
    const k = SC.sunK;
    g.fillStyle = `rgba(255,198,125,${0.92 * Math.min(1, k)})`;
    poly(g, pp); g.fill();
    // ガラス越しは少し弱い・網戸はもっと弱い
    const L = SC.L;
    const pr = (x, y) => { const t = y / -L.y; return P(x + L.x * t, 0, WALLZ + L.z * t); };
    g.globalCompositeOperation = 'destination-out';
    g.fillStyle = 'rgba(0,0,0,0.25)';
    poly(g, [pr(OPEN.x1, WIN.y1), pr(WIN.x1, WIN.y1), pr(WIN.x1, WIN.y0), pr(OPEN.x1, WIN.y0)]); g.fill();
    g.fillStyle = 'rgba(0,0,0,0.35)';
    poly(g, [pr(WIN.x1 - 0.30, WIN.y1), pr(WIN.x1, WIN.y1), pr(WIN.x1, WIN.y0), pr(WIN.x1 - 0.30, WIN.y0)]); g.fill();
    // 框の影
    g.fillStyle = 'rgba(0,0,0,0.85)';
    for (const bx of [[-0.03, 0.035], [0.0, 0.035], [WIN.x1 - 0.065, 0.065]]) {
      poly(g, [pr(bx[0], WIN.y1), pr(bx[0] + bx[1], WIN.y1), pr(bx[0] + bx[1], WIN.y0), pr(bx[0], WIN.y0)]); g.fill();
    }
    // 木もれ日
    const t = SC.time;
    const a = pp[0], b = pp[1], c = pp[2];
    const ox = (Math.sin(t * 0.21) * 0.06 + U.wobble(t * 0.5, 2) * 0.03), oy = Math.cos(t * 0.17) * 0.04;
    g.save();
    g.globalAlpha = 0.55 * (1 - SC.glow * 0.3);
    g.setTransform(s * (b.x - a.x) / 256, s * (b.y - a.y) / 256, s * (c.x - b.x) / 256 * 0.6, s * (c.y - b.y) / 256 * 0.6, s * a.x, s * (a.y + cam.shiftY));
    g.translate(ox * 256, oy * 256);
    g.drawImage(dappleTex, -256, -256, 768, 768);
    g.restore();
    // 物の影
    g.globalAlpha = 1;
    if (shadowFn) shadowFn(g, s);
    g.restore();
    g.globalCompositeOperation = 'source-over';
    // 合成
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    // 天板のあたりだけ合成する
    const tb = SC.topBox;
    const u0 = Math.floor(tb.x * s), v0 = Math.floor(tb.y * s);
    const uw = Math.min(lb.width - u0, Math.ceil(tb.w * s) + 1), vh = Math.min(lb.height - v0, Math.ceil(tb.h * s) + 1);
    const m = (cam.W * cam.dpr) / lb.width, mv = (cam.H * cam.dpr) / lb.height;
    ctx.globalCompositeOperation = 'screen';
    ctx.globalAlpha = 0.78 + SC.glow * 0.15;
    ctx.drawImage(lb, u0, v0, uw, vh, u0 * m, v0 * mv, uw * m, vh * mv);
    ctx.globalCompositeOperation = 'soft-light';
    ctx.globalAlpha = 0.65;
    ctx.drawImage(lb, u0, v0, uw, vh, u0 * m, v0 * mv, uw * m, vh * mv);
    ctx.restore();
  };

  // 光の筋（窓からテーブルへ）
  SC.drawShafts = function (ctx) {
    const pp = SC.patchPoly();
    const t = SC.time;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const L = SC.L;
    for (let i = 0; i < 5; i++) {
      const u0 = 0.05 + i * 0.19, u1 = u0 + 0.07 + 0.04 * Math.sin(i * 3.1);
      const x0 = U.lerp(OPEN.x0, OPEN.x1, u0), x1 = U.lerp(OPEN.x0, OPEN.x1, u1);
      const yTop = WIN.y1 - 0.05;
      const w0 = P(x0, yTop, WALLZ), w1 = P(x1, yTop, WALLZ);
      const tt = yTop / -L.y;
      const f0 = P(x0 + L.x * tt, 0, WALLZ + L.z * tt), f1 = P(x1 + L.x * tt, 0, WALLZ + L.z * tt);
      const a = (0.035 + 0.02 * Math.sin(t * 0.4 + i * 1.7)) * SC.sunK * (1 + SC.glow * 0.8);
      const gr = ctx.createLinearGradient(w0.x, w0.y, f0.x, f0.y);
      gr.addColorStop(0, `rgba(255,236,200,${a})`);
      gr.addColorStop(0.7, `rgba(255,236,200,${a * 0.6})`);
      gr.addColorStop(1, 'rgba(255,236,200,0)');
      ctx.fillStyle = gr;
      ctx.beginPath(); ctx.moveTo(w0.x, w0.y); ctx.lineTo(w1.x, w1.y); ctx.lineTo(f1.x, f1.y); ctx.lineTo(f0.x, f0.y); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
    void pp;
  };

  // 日ざしの中にあるか（0..1）
  SC.inSun = function (x, y, z) {
    const L = SC.L;
    // 光線をさかのぼって窓の面での位置を求める
    const t = (WALLZ - z) / -L.z;
    const wx = x - L.x * t, wy = y - L.y * t;
    if (t < 0) return 1;
    if (wy < WIN.y0 || wy > WIN.y1 || wx < WIN.x0 || wx > WIN.x1) return 0;
    if (wx > OPEN.x1) return wx > WIN.x1 - 0.3 ? 0.45 : 0.75;
    return 1;
  };

  A.SC = SC;
})(window.A);
