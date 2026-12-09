// a11 じょうろの水かけ道ひらき — 本体（描画・入力・水しぶき・おもちゃ・花・音・ヒント）
'use strict';
(function () {
  const W = window.World, { M, V, Mesh, GLMesh, glProgram, SHADERS: S, Models, lin } = window;
  const TEST = /[?&]test/.test(location.search);
  const clamp = W.clamp, mix = W.mix, smoothstep = W.smoothstep;
  const easeOutBack = (t) => { const c1 = 1.5, c3 = c1 + 1; t = clamp(t, 0, 1); return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); };
  const rand = Math.random;

  // ================= GL setup =================
  const canvas = document.getElementById('gl');
  const ui = document.getElementById('ui');
  const ctx2d = ui.getContext('2d');
  const gl = canvas.getContext('webgl', { antialias: true, alpha: false, depth: true, stencil: false, preserveDrawingBuffer: TEST, powerPreference: 'high-performance' });
  if (!gl) { document.body.style.background = '#7a6'; return; }
  gl.getExtension('OES_element_index_uint');

  const P = {
    terrain: glProgram(gl, S.GRID_VS, S.TERRAIN_FS),
    water: glProgram(gl, S.GRID_VS, S.WATER_FS),
    gridShadow: glProgram(gl, S.GRID_VS, S.SHADOW_FS),
    obj: glProgram(gl, S.OBJ_VS, S.OBJ_FS),
    objShadow: glProgram(gl, S.OBJ_VS, S.SHADOW_FS),
    drop: glProgram(gl, S.DROP_VS, S.DROP_FS),
    back: glProgram(gl, S.BACK_VS, S.BACK_FS),
  };
  const { NX, NZ, N, L, X0, Z0 } = W;

  // ---- grid mesh ----
  function gridBuffers(i0, i1, j0, j1, step) {
    const verts = [], idx = [];
    const ni = Math.floor((i1 - i0) / step) + 1, nj = Math.floor((j1 - j0) / step) + 1;
    for (let j = 0; j < nj; j++) for (let i = 0; i < ni; i++) verts.push(i0 + i * step, j0 + j * step);
    for (let j = 0; j < nj - 1; j++) for (let i = 0; i < ni - 1; i++) {
      const a = j * ni + i, b = a + 1, c = a + ni, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
    const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(verts), gl.STATIC_DRAW);
    const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), gl.STATIC_DRAW);
    return { vb, ib, count: idx.length };
  }
  const grid = gridBuffers(0, NX - 1, 0, NZ - 1, 1);
  // 庭の外側（芝のエプロン）: 4つの帯
  const aprons = [
    gridBuffers(-120, NX + 120, -22, 0, 2), gridBuffers(-120, NX + 120, NZ - 1, NZ + 179, 3),
    gridBuffers(-120, 0, 0, NZ - 1, 1), gridBuffers(NX - 1, NX + 120, 0, NZ - 1, 1),
  ];

  // ---- textures ----
  function makeTex(w, h, linear) {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, linear ? gl.LINEAR : gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, linear ? gl.LINEAR : gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    return t;
  }
  const texH = makeTex(NX, NZ, false), texMat = makeTex(NX, NZ, true), texDyn = makeTex(NX, NZ, true), texVel = makeTex(NX, NZ, true);
  const bufH = new Uint8Array(N * 4), bufMat = new Uint8Array(N * 4), bufDyn = new Uint8Array(N * 4), bufVel = new Uint8Array(N * 4);
  const ao = new Float32Array(N).fill(1);
  for (let k = 0; k < N; k++) {
    const m = W.mat[k];
    bufMat[k * 4] = m === W.SOIL ? 255 : 0;
    bufMat[k * 4 + 1] = m === W.SAND ? 255 : 0;
    bufMat[k * 4 + 2] = m === W.STONE ? 255 : 0;
    bufMat[k * 4 + 3] = 255;
  }
  // かたいセル（レンガ・木枠）は内側の地面と同じ高さで描く
  const solidKeep = new Uint8Array(N);
  for (let k = 0; k < N; k++) if (W.solid[k]) {
    const i = k % NX, j = (k / NX) | 0;
    solidKeep[k] = (i > 0 && j > 0 && i < NX - 1 && j < NZ - 1) ? 1 : 0;
  }
  // 素材テクスチャ: 固い所は隣の素材をにじませる
  for (let pass = 0; pass < 2; pass++) for (let k = NX + 1; k < N - NX - 1; k++) if (W.solid[k]) {
    for (const n of [k - 1, k + 1, k - NX, k + NX]) if (!W.solid[n]) { bufMat[k * 4] = Math.max(bufMat[k * 4], bufMat[n * 4]); bufMat[k * 4 + 1] = Math.max(bufMat[k * 4 + 1], bufMat[n * 4 + 1]); }
  }
  gl.bindTexture(gl.TEXTURE_2D, texMat); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, NX, NZ, gl.RGBA, gl.UNSIGNED_BYTE, bufMat);

  function computeAO() {
    const h = W.tmp, g = W.ground, s = W.sand;
    const hb = new Float32Array(N), hb2 = new Float32Array(N);
    for (let k = 0; k < N; k++) hb[k] = Math.min(g[k] + s[k], 0.16);
    const R = 3;
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
      let a = 0, c = 0;
      for (let d = -R; d <= R; d++) { const ii = i + d; if (ii < 0 || ii >= NX) continue; a += hb[j * NX + ii]; c++; }
      hb2[j * NX + i] = a / c;
    }
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
      let a = 0, c = 0;
      for (let d = -R; d <= R; d++) { const jj = j + d; if (jj < 0 || jj >= NZ) continue; a += hb2[jj * NX + i]; c++; }
      const k = j * NX + i;
      const diff = a / c - hb[k];
      ao[k] = clamp(1 - diff * 5.5, 0.62, 1.05);
    }
  }
  computeAO();

  function packTextures() {
    const g = W.ground, s = W.sand, w = W.water;
    for (let k = 0; k < N; k++) {
      let h;
      if (W.solid[k]) {
        h = 0;
        if (solidKeep[k]) {
          for (const n of [k - 1, k + 1, k - NX, k + NX, k - NX - 1, k - NX + 1, k + NX - 1, k + NX + 1]) if (!W.solid[n]) h = Math.max(h, g[n] + s[n]);
        }
      } else h = g[k] + s[k];
      const th = Math.round(clamp((h + 0.02) / 0.32, 0, 1) * 65535);
      const wd = W.solid[k] ? 0 : Math.round(clamp(w[k] / 0.25, 0, 1) * 65535);
      const o = k * 4;
      bufH[o] = th >> 8; bufH[o + 1] = th & 255; bufH[o + 2] = wd >> 8; bufH[o + 3] = wd & 255;
      bufDyn[o] = clamp(W.moist[k], 0, 1) * 255;
      const conc = w[k] > 0.0004 ? W.sed[k] / (w[k] + 0.002) * 9 : 0;
      bufDyn[o + 1] = clamp(conc, 0, 1) * 255;
      bufDyn[o + 2] = clamp(ao[k] * 0.95, 0, 1) * 255;
      bufVel[o] = clamp(0.5 + W.vx[k] * 0.5, 0, 1) * 255;
      bufVel[o + 1] = clamp(0.5 + W.vz[k] * 0.5, 0, 1) * 255;
      bufVel[o + 2] = clamp(w[k] / 0.1, 0, 1) * 255;
      bufVel[o + 3] = clamp(W.foam[k], 0, 1) * 255;
    }
    gl.bindTexture(gl.TEXTURE_2D, texH); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, NX, NZ, gl.RGBA, gl.UNSIGNED_BYTE, bufH);
    gl.bindTexture(gl.TEXTURE_2D, texDyn); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, NX, NZ, gl.RGBA, gl.UNSIGNED_BYTE, bufDyn);
    gl.bindTexture(gl.TEXTURE_2D, texVel); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, NX, NZ, gl.RGBA, gl.UNSIGNED_BYTE, bufVel);
  }

  // ---- shadow map ----
  const SHRES = Math.min(2048, gl.getParameter(gl.MAX_TEXTURE_SIZE));
  const shTex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, shTex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, SHRES, SHRES, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  for (const [p, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, p, v);
  const shFB = gl.createFramebuffer();
  const shDepth = gl.createRenderbuffer();
  gl.bindRenderbuffer(gl.RENDERBUFFER, shDepth);
  gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, SHRES, SHRES);
  gl.bindFramebuffer(gl.FRAMEBUFFER, shFB);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, shTex, 0);
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, shDepth);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);

  // ---- light ----
  const SUN = V.norm([-0.62, 0.68, 0.40]);
  let lightVP;
  (function () {
    const c = [1.3, 0.1, 0.9];
    const view = M.lookAt(V.add(c, V.mul(SUN, 6)), c, [0, 0, -1]);
    let mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
    for (const x of [-0.7, 3.3]) for (const y of [-0.05, 1.3]) for (const z of [-0.5, 2.3]) {
      const p = M.xform(view, [x, y, z]);
      for (let a = 0; a < 3; a++) { mn[a] = Math.min(mn[a], p[a]); mx[a] = Math.max(mx[a], p[a]); }
    }
    const proj = M.ortho(mn[0], mx[0], mn[1], mx[1], -mx[2] - 0.1, -mn[2] + 0.1);
    lightVP = M.mul(proj, view);
  })();

  // ---- static meshes ----
  const glm = (m) => new GLMesh(gl, m);
  const canModel = Models.buildCan();
  const meshes = {
    can: glm(canModel.mesh),
    duck: glm(Models.buildDuck()),
    ball: glm(Models.buildBall(0.062)),
    boat: glm(Models.buildBoat()),
    bricks: glm(Models.buildBricks()),
    frame: glm(Models.buildFrame()),
    fence: glm(Models.buildFence()),
    stones: glm(Models.buildStones()),
    shovel: glm(Models.buildShovel()),
    grass: glm(Models.buildGrass()),
    wingL: glm(Models.buildButterflyWing(1)),
    wingR: glm(Models.buildButterflyWing(-1)),
    wingLY: glm(Models.buildButterflyWing(1, true)),
    wingRY: glm(Models.buildButterflyWing(-1, true)),
    bfly: glm(Models.buildButterflyBody()),
  };
  const flowerDefs = Models.buildFlowerMeshes();
  for (const k in flowerDefs) flowerDefs[k].gl = glm(flowerDefs[k].mesh);

  // backdrop
  const backBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, backBuf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-4, -0.2, -0.9, 7, -0.2, -0.9, 7, 6, -0.9, -4, -0.2, -0.9, 7, 6, -0.9, -4, 6, -0.9]), gl.STATIC_DRAW);

  // droplet buffers
  const MAXD = 1400;
  const drops = new Float32Array(MAXD * 9); // x y z vx vy vz vol life size
  let nDrops = 0;
  const dropVB = gl.createBuffer(), dropIB = gl.createBuffer();
  const dropData = new Float32Array(MAXD * 4 * 6);
  {
    const ids = new Uint16Array(MAXD * 6);
    for (let k = 0; k < MAXD; k++) { const b = k * 4; ids.set([b, b + 1, b + 2, b, b + 2, b + 3], k * 6); }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, dropIB); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, ids, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, dropVB); gl.bufferData(gl.ARRAY_BUFFER, dropData.byteLength, gl.DYNAMIC_DRAW);
  }

  // ================= camera =================
  let view, proj, viewProj, invViewProj, camPos = [1.3, 2.5, 3], cw = 1, ch = 1, cssW = 1, cssH = 1, dpr = 1, resScale = 1;
  function fitCamera(aspect) {
    const pitch = (aspect < 1 ? 56 : 48) * Math.PI / 180, fov = 30 * Math.PI / 180;
    const roi = [[0.04, 0, -0.02], [2.58, 0, -0.02], [0.04, 0, 1.62], [2.58, 0, 1.62], [0.04, 0.2, 0.0], [2.58, 0.2, 0.0]];
    let D = 3.2, tx = 1.31, tz = 0.82;
    proj = M.perspective(fov, aspect, 0.05, 30);
    for (let it = 0; it < 60; it++) {
      const eye = [tx, D * Math.sin(pitch), tz + D * Math.cos(pitch)];
      const v = M.lookAt(eye, [tx, 0, tz], [0, 1, 0]);
      const vp = M.mul(proj, v);
      let mnx = 1e9, mxx = -1e9, mny = 1e9, mxy = -1e9;
      for (const p of roi) { const q = M.xform(vp, p); mnx = Math.min(mnx, q[0]); mxx = Math.max(mxx, q[0]); mny = Math.min(mny, q[1]); mxy = Math.max(mxy, q[1]); }
      const sc = Math.max((mxx - mnx) / 1.96, (mxy - mny) / 1.94);
      D *= Math.pow(sc, 0.7);
      tx += (mxx + mnx) / 2 * D * 0.25;
      tz -= (mxy + mny) / 2 * D * 0.35;
      view = v; viewProj = vp; camPos = eye;
    }
    invViewProj = M.invert(viewProj);
  }
  function resize() {
    cssW = window.innerWidth; cssH = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    const s = dpr * resScale;
    cw = Math.max(1, Math.round(cssW * s)); ch = Math.max(1, Math.round(cssH * s));
    canvas.width = cw; canvas.height = ch;
    canvas.style.width = cssW + 'px'; canvas.style.height = cssH + 'px';
    ui.width = Math.round(cssW * dpr); ui.height = Math.round(cssH * dpr);
    ui.style.width = cssW + 'px'; ui.style.height = cssH + 'px';
    fitCamera(cssW / cssH);
  }
  window.addEventListener('resize', resize);
  resize();

  function worldToScreen(p) {
    const q = M.xform(viewProj, p);
    return [(q[0] * 0.5 + 0.5) * cssW, (0.5 - q[1] * 0.5) * cssH];
  }
  function surfaceAt(x, z) {
    if (x < X0 + 0.04 || x > X0 + (NX - 2) * L || z < Z0 + 0.04 || z > Z0 + (NZ - 2) * L) return 0;
    return W.terrainAt(x, z) + W.waterAt(x, z);
  }
  function pick(sx, sy) {
    const nx = sx / cssW * 2 - 1, ny = 1 - sy / cssH * 2;
    const a = M.xform(invViewProj, [nx, ny, -1]), b = M.xform(invViewProj, [nx, ny, 1]);
    const d = V.norm(V.sub(b, a));
    // y=0.35 の高さから下向きに進む
    let t = (0.35 - a[1]) / d[1];
    if (!(t > 0)) t = 0;
    let p = V.add(a, V.mul(d, t));
    for (let k = 0; k < 400; k++) {
      const h = surfaceAt(p[0], p[2]);
      if (p[1] <= h) break;
      p = V.add(p, V.mul(d, 0.004));
    }
    return [clamp(p[0], -0.1, 2.7), clamp(p[2], 0.02, 1.86)];
  }

  // ================= game state =================
  const G = {
    t: 0, bloomed: false, bloomT: -1, bloomO: [0.65, 0.44], breachT: -1,
    firstTouch: false, lastInput: 0, demo: false, demoT: 0,
    cloud: 0.55, events: [],
  };
  window.__G = G;

  // ---- pointer / can ----
  const ptr = { down: false, x: 0, y: 0, id: null, moved: 0, lastX: 0, lastY: 0, stillT: 0, src: 'none' };
  const can = {
    pos: [W.STONES[1].x, W.STONES[1].h + 0.002, W.STONES[1].z], vel: [0, 0, 0], yaw: 0.35, tilt: 0, tiltV: 0,
    target: [0.6, 0.4], tgtS: [0.6, 0.4], rate: 0, relT: 10, side: -1, homeYaw: 0.5,
    rosePos: [0, 0, 0], roseDir: [0, 0, 0], pourAcc: 0,
  };
  const HOMEP = [W.STONES[1].x + 0.01, W.STONES[1].h + 0.001, W.STONES[1].z - 0.01];

  function canMatrix(pos, yaw, tilt) {
    return M.chain(M.translate(pos[0], pos[1], pos[2]), M.rotY(yaw), M.rotZ(tilt));
  }
  function setPointer(sx, sy, down, src) {
    if (down && !ptr.down) {
      ptr.stillT = 0; ptr.lastX = sx; ptr.lastY = sy;
      G.firstTouch = true; G.demo = false;
      audioStart();
    }
    ptr.down = down; ptr.x = sx; ptr.y = sy; ptr.src = src || 'touch';
    G.lastInput = G.t;
  }
  // 実際のタッチ（いちばん新しい指が持つ）
  const activePtrs = new Map();
  function onDown(e) {
    e.preventDefault();
    activePtrs.set(e.pointerId, [e.clientX, e.clientY]);
    ptr.id = e.pointerId;
    setPointer(e.clientX, e.clientY, true, 'touch');
  }
  function onMove(e) {
    if (!activePtrs.has(e.pointerId)) return;
    e.preventDefault();
    activePtrs.set(e.pointerId, [e.clientX, e.clientY]);
    if (e.pointerId === ptr.id) setPointer(e.clientX, e.clientY, true, 'touch');
  }
  function onUp(e) {
    activePtrs.delete(e.pointerId);
    if (e.pointerId === ptr.id) {
      if (activePtrs.size) { const [id, p] = [...activePtrs.entries()].pop(); ptr.id = id; setPointer(p[0], p[1], true, 'touch'); }
      else { ptr.id = null; setPointer(ptr.x, ptr.y, false, 'touch'); }
    }
  }
  ui.addEventListener('pointerdown', onDown);
  window.addEventListener('pointermove', onMove, { passive: false });
  window.addEventListener('pointerup', onUp);
  window.addEventListener('pointercancel', onUp);
  for (const ev of ['touchstart', 'touchmove', 'touchend', 'gesturestart', 'dblclick', 'contextmenu']) document.addEventListener(ev, (e) => { if (e.cancelable) e.preventDefault(); }, { passive: false });

  // ---- ripples ----
  const ripples = new Float32Array(24 * 4);
  let ripIdx = 0, ripAcc = 0;
  function addRipple(x, z, amp) {
    // 古いものから上書き
    let best = 0, bestAge = -1;
    for (let k = 0; k < 24; k++) { const age = G.t - ripples[k * 4 + 2]; if (ripples[k * 4 + 3] <= 0 || age > bestAge) { bestAge = ripples[k * 4 + 3] <= 0 ? 1e9 : age; best = k; } }
    ripples.set([x, z, G.t, amp], best * 4);
  }

  // ---- drops ----
  function spawnDrop(x, y, z, vx, vy, vz, vol, size) {
    if (nDrops >= MAXD) return;
    drops.set([x, y, z, vx, vy, vz, vol, 0, size], nDrops * 9);
    nDrops++;
  }

  // ---- toys ----
  const toys = [
    { kind: 'duck', mesh: 'duck', sc: 1.0, r: 0.085, draft: 0.024, x: 1.60, z: 0.33, yaw: 0.5, mass: 1 },
    { kind: 'duck', mesh: 'duck', sc: 0.62, r: 0.055, draft: 0.016, x: 1.79, z: 0.40, yaw: 2.4, mass: 0.5 },
    { kind: 'ball', mesh: 'ball', sc: 1.0, r: 0.064, draft: 0.016, x: 1.52, z: 0.25, yaw: 0, mass: 0.6 },
    { kind: 'boat', mesh: 'boat', sc: 1.0, r: 0.09, draft: 0.018, x: 1.82, z: 0.26, yaw: -0.5, mass: 0.8 },
  ];
  for (const o of toys) {
    o.vx = 0; o.vz = 0; o.yb = W.terrainAt(o.x, o.z) + Math.max(0, W.waterAt(o.x, o.z) - o.draft); o.vy = 0; o.yawV = 0;
    o.tx = 0; o.tz = 0; o.tvx = 0; o.tvz = 0; o.rot = M.ident(); o.squeakT = 0; o.hit = 0; o.bob = rand() * 6;
  }

  // 砂山に挿したスコップ（砂がくずれると倒れる）
  const shovel = { x: W.MOUNT.x + 0.03, z: W.MOUNT.z - 0.025, h0: 0, fall: 0, fallV: 0, dir: 0.59, y: 0, down: false };
  shovel.h0 = W.terrainAt(shovel.x, shovel.z); shovel.y = shovel.h0 - 0.045;
  // 柄は水路からはなれる向き（右おく）へたおれ、砂や水面の上にもたれて止まる
  const SHV = [Math.cos(0.59), -Math.sin(0.59)];
  const restOn = (x, z) => Math.max(W.terrainAt(x, z) + 0.009, W.terrainAt(x, z) + W.waterAt(x, z) - 0.002);
  function shovelUpdate(dt) {
    const h = W.terrainAt(shovel.x, shovel.z);
    if (!shovel.down && h < shovel.h0 - 0.03) { shovel.down = true; shovel.fallV = 0.4; }
    let target;
    if (shovel.down) {
      const y0 = restOn(shovel.x, shovel.z) - 0.004;
      let e = -0.35;
      for (let k = 1; k <= 6; k++) { const d = 0.04 * k; e = Math.max(e, Math.atan2(restOn(shovel.x + SHV[0] * d, shovel.z + SHV[1] * d) + 0.004 - y0, d)); }
      const fmax = Math.PI / 2 - 0.18 - e;
      if (shovel.fall < fmax) {
        shovel.fallV += 9 * Math.sin(Math.max(0.05, shovel.fall + 0.18)) * dt;
        shovel.fall = Math.min(fmax, shovel.fall + shovel.fallV * dt);
        if (shovel.fall >= fmax) { if (shovel.fallV > 1.0) thud(); shovel.fallV = -shovel.fallV * 0.18; }
      } else { shovel.fall += (fmax - shovel.fall) * Math.min(1, dt * 6); shovel.fallV = 0; }
      target = y0;
    } else target = h - 0.045;
    shovel.y += (target - shovel.y) * Math.min(1, dt * 10);
  }
  function toyUpdate(dt) {
    for (const o of toys) {
      const bed = W.terrainAt(o.x, o.z);
      const wat = W.waterAt(o.x, o.z);
      const surf = bed + wat;
      const fl = clamp(wat / o.draft, 0, 1);
      const [wx, wz] = W.velAt(o.x, o.z);
      let ax = (wx * 1.15 - o.vx) * 3.2 * fl, az = (wz * 1.15 - o.vz) * 3.2 * fl;
      // 風でゆっくりただよう
      const wind = windAt(o.x, o.z);
      ax += wind[0] * 0.010 * fl; az += wind[1] * 0.010 * fl;
      ax += Math.sin(G.t * 0.31 + o.bob) * 0.004 * fl; az += Math.cos(G.t * 0.23 + o.bob * 1.7) * 0.004 * fl;
      // 砂の上ではとまる。ボールは坂をころがる
      const gr = 1 - fl;
      ax -= o.vx * gr * (o.kind === 'ball' ? 1.2 : 5); az -= o.vz * gr * (o.kind === 'ball' ? 1.2 : 5);
      if (o.kind === 'ball' && gr > 0.5) {
        const e = 0.02, gx = (W.terrainAt(o.x + e, o.z) - W.terrainAt(o.x - e, o.z)) / (2 * e), gz = (W.terrainAt(o.x, o.z + e) - W.terrainAt(o.x, o.z - e)) / (2 * e);
        ax -= gx * 2.5; az -= gz * 2.5;
      }
      // 道が開いたら水路にそって流れやすく
      if (W.breached && fl > 0.25) {
        const pd = W.pathDist(o.x, o.z);
        if (pd.d < 0.16 && pd.s < 0.97) {
          const f = (1 - pd.d / 0.16) * fl * smoothstep(0, 4, G.t - G.breachT + 0.5) * (1 - smoothstep(0.85, 0.97, pd.s));
          ax += pd.dx * 0.10 * f; az += pd.dz * 0.10 * f;
          const pp = W.pathPoint(pd.s);
          ax += (pp[0] - o.x) * 0.6 * f; az += (pp[1] - o.z) * 0.6 * f;
        }
      }
      o.vx += ax * dt; o.vz += az * dt;
      const sp = Math.hypot(o.vx, o.vz);
      if (sp > 0.45) { o.vx *= 0.45 / sp; o.vz *= 0.45 / sp; }
      // 移動と壁
      let nx = o.x + o.vx * dt, nz = o.z + o.vz * dt;
      const level = Math.max(o.yb, surf - o.draft);
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]]) {
        const px = nx + dx * o.r * 0.75, pz = nz + dz * o.r * 0.75;
        const cell = W.cellOf(px, pz);
        const hb = W.solid[cell] ? 1 : W.terrainAt(px, pz);
        if (hb > level + 0.016) {
          const vn = o.vx * dx + o.vz * dz;
          if (vn > 0) { o.vx -= vn * dx * 1.4; o.vz -= vn * dz * 1.4; }
          nx -= dx * 0.0015; nz -= dz * 0.0015;
        }
      }
      o.x = clamp(nx, W.BOX.x0 + W.BOX.b + o.r * 0.5, W.BOX.x1 - W.BOX.b - o.r * 0.5);
      o.z = clamp(nz, W.BOX.z0 + W.BOX.b + o.r * 0.5, W.BOX.z1 - W.BOX.b - o.r * 0.5);
      // 上下（浮力）
      const tgtY = Math.max(bed, surf - o.draft);
      for (let q = 0, ns = Math.max(1, Math.ceil(dt * 120)), sd = dt / ns; q < ns; q++) {
        o.vy += ((tgtY - o.yb) * 160 - o.vy * 12) * sd;
        o.yb += o.vy * sd;
      }
      if (o.yb < bed) { o.yb = bed; if (o.vy < 0) o.vy = 0; }
      // かたむき
      const e = 0.03;
      const sx = (surfaceAt(o.x + e, o.z) - surfaceAt(o.x - e, o.z)) / (2 * e), sz = (surfaceAt(o.x, o.z + e) - surfaceAt(o.x, o.z - e)) / (2 * e);
      const bobA = fl * 0.025;
      const ttx = clamp(-sx, -0.35, 0.35) + Math.sin(G.t * 1.3 + o.bob) * bobA, ttz = clamp(sz, -0.35, 0.35) + Math.sin(G.t * 1.1 + o.bob * 2) * bobA;
      for (let q = 0, ns = Math.max(1, Math.ceil(dt * 120)), sd = dt / ns; q < ns; q++) {
        o.tvx += ((ttx - o.tx) * 70 - o.tvx * 6) * sd; o.tvz += ((ttz - o.tz) * 70 - o.tvz * 6) * sd;
        o.tx += o.tvx * sd; o.tz += o.tvz * sd;
      }
      // 向き: 進む方へゆっくり
      o.yawV *= (1 - dt * (fl > 0.5 ? 0.6 : 4));
      if (sp > 0.03 && o.kind !== 'ball') {
        const want = Math.atan2(-o.vz, o.vx);
        let d = want - o.yaw; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2;
        o.yawV += d * dt * 1.2 * fl;
      }
      o.yaw += o.yawV * dt;
      // ボールの回転
      if (o.kind === 'ball' && sp > 1e-4) {
        const ang = sp * dt / o.r;
        const ax2 = V.norm([o.vz, 0, -o.vx]);
        o.rot = M.mul(axisAngle(ax2, -ang), o.rot);
      }
      o.squeakT -= dt;
      o.hit *= Math.exp(-dt * 4);
    }
    // おもちゃ同士
    for (let a = 0; a < toys.length; a++) for (let b = a + 1; b < toys.length; b++) {
      const A = toys[a], B = toys[b];
      const dx = B.x - A.x, dz = B.z - A.z, d = Math.hypot(dx, dz) || 1e-4, min = (A.r + B.r) * 0.82;
      if (d < min) {
        const nx = dx / d, nz = dz / d, push = (min - d) * 0.5;
        A.x -= nx * push; A.z -= nz * push; B.x += nx * push; B.z += nz * push;
        const rv = (B.vx - A.vx) * nx + (B.vz - A.vz) * nz;
        if (rv < 0) { const j = -rv * 0.9; A.vx -= nx * j * 0.5; A.vz -= nz * j * 0.5; B.vx += nx * j * 0.5; B.vz += nz * j * 0.5; }
      }
    }
  }
  function axisAngle(a, ang) {
    const c = Math.cos(ang), s = Math.sin(ang), t = 1 - c, [x, y, z] = a;
    const m = M.ident();
    m[0] = t * x * x + c; m[1] = t * x * y + s * z; m[2] = t * x * z - s * y;
    m[4] = t * x * y - s * z; m[5] = t * y * y + c; m[6] = t * y * z + s * x;
    m[8] = t * x * z + s * y; m[9] = t * y * z - s * x; m[10] = t * z * z + c;
    return m;
  }
  function toyTop(o) { return o.yb + (o.kind === 'duck' ? 0.17 : o.kind === 'ball' ? 0.124 : 0.2) * o.sc; }

  // ---- flowers ----
  const flowers = Models.flowerLayout().map((f) => {
    const def = flowerDefs[f.type];
    const ci = W.cellOf(f.x, f.z);
    const droopA = rand() * Math.PI * 2;
    return {
      ...f, def, y: W.ground[ci] - 0.002,
      g: f.sprout ? 0.5 : 0, open: 0, perk: 0, sat: f.sprout ? 0.5 : 1,
      droopDir: [Math.cos(droopA), Math.sin(droopA)], bx: 0, bz: 0, bvx: 0, bvz: 0, delay: 0,
      g0: 0, started: false,
    };
  });

  function localMoist(x, z) {
    let s = 0, c = 0;
    for (let dj = -2; dj <= 2; dj++) for (let di = -2; di <= 2; di++) {
      const k = W.cellOf(x + di * L, z + dj * L);
      if (W.mat[k] === W.SOIL) { s += W.moist[k]; c++; }
    }
    return c ? s / c : 0;
  }

  function startBloom(ox, oz) {
    if (G.bloomed) return;
    G.bloomed = true; W.bloomed = true; G.bloomT = G.t; G.bloomO = [ox, oz];
    for (const f of flowers) {
      const d = Math.hypot(f.x - ox, f.z - oz);
      f.delay = 0.12 + d * 1.5 + rand() * 0.22;
      f.g0 = f.g;
    }
    chime();
    G.events.push('bloom');
  }

  function flowerUpdate(dt) {
    for (const f of flowers) {
      const H = f.def.H * f.sc;
      let droopAmt = 0, tgtSat = 1;
      if (!G.bloomed) {
        if (f.sprout) {
          const m = localMoist(f.x, f.z);
          const p = smoothstep(0.25, 0.75, m);
          f.perk += (p - f.perk) * Math.min(1, dt * 1.5);
          droopAmt = mix(0.42, 0.1, f.perk);
          tgtSat = mix(0.5, 1, f.perk);
          f.g = mix(0.5, 0.58, f.perk);
        }
      } else {
        const tau = G.t - G.bloomT - f.delay;
        if (tau > 0) {
          f.g = mix(f.g0, 1, easeOutBack(tau / 1.1));
          f.open = clamp(easeOutBack((tau - 0.55) / 1.0), 0, 1.06);
          droopAmt = mix(f.sprout ? 0.1 : 0, 0.0, clamp(tau / 0.8, 0, 1));
          f.perk = 1;
        } else if (f.sprout) {
          droopAmt = mix(0.42, 0.1, f.perk);
          tgtSat = mix(0.5, 1, f.perk);
        }
      }
      f.sat += (tgtSat - f.sat) * Math.min(1, dt * 2);
      // 風と水しぶきのばね
      const w = windAt(f.x, f.z);
      const tx = f.droopDir[0] * droopAmt * H + w[0] * 0.05 * H, tz = f.droopDir[1] * droopAmt * H + w[1] * 0.05 * H;
      for (let q = 0, ns = Math.max(1, Math.ceil(dt * 120)), sd = dt / ns; q < ns; q++) {
        f.bvx += ((tx - f.bx) * 55 - f.bvx * 3.5) * sd;
        f.bvz += ((tz - f.bz) * 55 - f.bvz * 3.5) * sd;
        f.bx += f.bvx * sd; f.bz += f.bvz * sd;
      }
    }
  }

  // ---- butterflies ----
  const bflies = [];
  function spawnButterflies() {
    for (let k = 0; k < 2; k++) {
      bflies.push({ yellow: k === 1,
        p: [k ? 2.9 : -0.4, 0.6 + k * 0.1, 0.1 + k * 0.2], v: [0, 0, 0], tgt: null, land: 0, flap: rand() * 6, phase: rand() * 10, restT: 0, wait: 1.5 + k * 2.5,
      });
    }
  }
  function bflyUpdate(dt) {
    for (const b of bflies) {
      b.wait -= dt;
      if (b.wait > 0) continue;
      if (!b.tgt || (b.land > 0 && b.restT <= 0)) {
        const open = flowers.filter((f) => f.open > 0.8);
        const f = open[Math.floor(rand() * open.length)] || flowers[0];
        b.tgt = f; b.land = 0; b.restT = 2 + rand() * 3;
      }
      const f = b.tgt, H = f.def.H * f.sc;
      const tp = [f.x + f.bx * f.g, f.y + H * f.g * 1.02 + 0.005, f.z + f.bz * f.g];
      const d = V.sub(tp, b.p), dist = V.len(d);
      if (b.land > 0) {
        b.p = V.lerp(b.p, tp, Math.min(1, dt * 8));
        b.restT -= dt;
        b.flap += dt * (1.2 + 0.8 * Math.sin(G.t * 0.7));
        if (b.restT <= 0) { b.v = [rand() - 0.5, 0.8, rand() - 0.5]; b.tgt = null; b.land = 0; }
      } else {
        b.phase += dt;
        const wob = [Math.sin(b.phase * 3.1) * 0.35, Math.sin(b.phase * 4.3 + 1) * 0.3 + Math.sin(b.phase * 11) * 0.15, Math.cos(b.phase * 2.7) * 0.35];
        const want = V.add(V.mul(V.norm(d), Math.min(0.45, dist * 1.2 + 0.1)), V.mul(wob, dist > 0.08 ? 1 : 0.2));
        b.v = V.lerp(b.v, want, Math.min(1, dt * 2.5));
        b.p = V.add(b.p, V.mul(b.v, dt));
        b.flap += dt * 13;
        if (dist < 0.025) { b.land = 1; }
      }
    }
  }

  // ---- wind ----
  function windAt(x, z) {
    const t = G.t;
    const g = 0.55 + 0.45 * Math.sin(t * 0.37 + x * 1.1 - z * 0.4) * Math.sin(t * 0.13 + 1.7);
    return [(0.8 + 0.3 * Math.sin(t * 0.21)) * g, (0.25 + 0.2 * Math.sin(t * 0.17 + 2)) * g];
  }

  // ================= audio =================
  const AU = { ctx: null };
  function audioStart() {
    if (AU.ctx) { if (AU.ctx.state === 'suspended') AU.ctx.resume(); return; }
    try {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      const c = new AC(); AU.ctx = c;
      const master = c.createGain(); master.gain.value = 0.9;
      const comp = c.createDynamicsCompressor(); master.connect(comp); comp.connect(c.destination);
      AU.master = master;
      const len = c.sampleRate * 2, buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      AU.noise = buf;
      const chain = (type, f, q, g0) => {
        const src = c.createBufferSource(); src.buffer = buf; src.loop = true; src.playbackRate.value = 0.7 + Math.random() * 0.6;
        const fl = c.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q;
        const g = c.createGain(); g.gain.value = g0;
        src.connect(fl); fl.connect(g); g.connect(master); src.start();
        return { src, fl, g };
      };
      AU.patter = chain('bandpass', 2600, 0.7, 0);
      AU.splash = chain('lowpass', 900, 1.5, 0);
      AU.flow = chain('bandpass', 420, 0.8, 0);
      AU.birdT = 3;
    } catch (e) { AU.ctx = null; }
  }
  function audioUpdate(dt, impW, impG) {
    if (!AU.ctx) return;
    const c = AU.ctx, t = c.currentTime;
    const tot = impW + impG;
    const pr = clamp(can.rate / 0.00032, 0, 1);
    AU.patter.g.gain.setTargetAtTime(tot > 0 ? (impG / tot) * 0.10 * pr + 0.02 * pr : 0, t, 0.06);
    AU.splash.g.gain.setTargetAtTime(tot > 0 ? (impW / tot) * 0.32 * pr : 0, t, 0.06);
    AU.splash.fl.frequency.setTargetAtTime(500 + Math.random() * 900, t, 0.02);
    // 流れの音
    let flow = 0;
    if (W.breached) { const s = 1 - clamp((G.t - G.breachT) / 14, 0, 1); flow = 0.05 + 0.25 * s; }
    AU.flow.g.gain.setTargetAtTime(flow, t, 0.3);
    AU.flow.fl.frequency.setTargetAtTime(360 + Math.random() * 160, t, 0.05);
    AU.birdT -= dt;
    if (AU.birdT < 0) { chirp(); AU.birdT = 5 + Math.random() * 9; }
  }
  function tone(freq, t0, dur, gain, type, sweep) {
    const c = AU.ctx; if (!c) return;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t0);
    if (sweep) o.frequency.exponentialRampToValueAtTime(freq * sweep, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(gain, t0 + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(AU.master); o.start(t0); o.stop(t0 + dur + 0.05);
  }
  function chime() {
    if (!AU.ctx) return;
    const t = AU.ctx.currentTime + 0.05, notes = [784, 880, 1047, 1175, 1319, 1568, 1760, 2093];
    notes.forEach((f, i) => { tone(f, t + i * 0.13, 1.6, 0.07, 'sine'); tone(f * 2, t + i * 0.13, 0.6, 0.012, 'sine'); });
  }
  function chirp() {
    if (!AU.ctx) return;
    const t = AU.ctx.currentTime, n = 2 + Math.floor(Math.random() * 3), base = 3200 + Math.random() * 1200;
    for (let i = 0; i < n; i++) tone(base * (1 + Math.random() * 0.1), t + i * 0.11, 0.07, 0.018, 'sine', 1.35);
  }
  function squeak() {
    if (!AU.ctx) return;
    const t = AU.ctx.currentTime;
    tone(1100, t, 0.16, 0.06, 'triangle', 1.4); tone(1500, t + 0.12, 0.12, 0.04, 'triangle', 0.8);
  }
  function thud() {
    if (!AU.ctx) return;
    const c = AU.ctx, t = c.currentTime;
    const src = c.createBufferSource(); src.buffer = AU.noise;
    const fl = c.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.setValueAtTime(700, t); fl.frequency.exponentialRampToValueAtTime(160, t + 0.25);
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.22, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
    src.connect(fl); fl.connect(g); g.connect(AU.master); src.start(t); src.stop(t + 0.35);
    tone(190, t, 0.18, 0.05, 'sine', 0.6);
  }
  function whoosh() {
    if (!AU.ctx) return;
    const c = AU.ctx, t = c.currentTime;
    const src = c.createBufferSource(); src.buffer = AU.noise;
    const fl = c.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.setValueAtTime(250, t); fl.frequency.exponentialRampToValueAtTime(1400, t + 0.8); fl.frequency.exponentialRampToValueAtTime(400, t + 2.6);
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.35, t + 0.4); g.gain.exponentialRampToValueAtTime(0.0001, t + 2.8);
    src.connect(fl); fl.connect(g); g.connect(AU.master); src.start(t); src.stop(t + 3);
    [523, 659, 784, 1047].forEach((f, i) => tone(f, t + 0.3 + i * 0.1, 0.9, 0.04, 'sine'));
  }

  // ================= update =================
  let impW = 0, impG = 0, aoT = 0, measT = 0;
  function canUpdate(dt) {
    // 目標（指の少し上）
    let down = ptr.down, sx = ptr.x, sy = ptr.y;
    if (G.demo) { down = true; const d = demoPointer(); sx = d[0]; sy = d[1]; }
    if (down) {
      const off = Math.min(64, cssH * 0.075);
      const tp = pick(sx, sy - off);
      can.target = tp;
      const dm = Math.hypot(sx - ptr.lastX, sy - ptr.lastY);
      ptr.lastX = sx; ptr.lastY = sy;
      const speed = dm / Math.max(dt, 1e-3);
      if (speed < 60) ptr.stillT += dt; else ptr.stillT = Math.max(0, ptr.stillT - dt * 3);
      can.relT = 0;
    } else {
      can.relT += dt;
      ptr.stillT = 0;
    }
    const k = 1 - Math.exp(-dt * 22);
    can.tgtS[0] += (can.target[0] - can.tgtS[0]) * k; can.tgtS[1] += (can.target[1] - can.tgtS[1]) * k;
    // 向き（注ぎ口は外側へ）
    if (can.tgtS[0] > 1.42) can.side = 1; else if (can.tgtS[0] < 1.18) can.side = -1;
    const yawT = can.side < 0 ? 0.42 : Math.PI - 0.42;
    let pouring = down || can.relT < 0.25;
    let tiltT = 0;
    if (pouring) tiltT = ptr.stillT > 0.55 ? 1.18 : 0.98;
    const homing = !down && can.relT > 1.1;
    let dy = can.yaw;
    const yawGoal = homing ? 0.5 : yawT;
    let dd = yawGoal - dy; while (dd > Math.PI) dd -= 2 * Math.PI; while (dd < -Math.PI) dd += 2 * Math.PI;
    can.yaw += dd * (1 - Math.exp(-dt * 7));
    const nsub = Math.max(1, Math.ceil(dt / (1 / 120))), sdt = dt / nsub;
    for (let q = 0; q < nsub; q++) {
      can.tiltV += ((tiltT - can.tilt) * 90 - can.tiltV * 15) * sdt;
      can.tilt += can.tiltV * sdt;
    }
    // 目標位置
    let goal;
    const rl = canModel.roseLocal;
    if (homing) goal = HOMEP;
    else {
      const ty = surfaceAt(can.tgtS[0], can.tgtS[1]);
      const sd = [-Math.cos(can.yaw), Math.sin(can.yaw)]; // 注ぎ口の水平方向
      const rose = [can.tgtS[0] - sd[0] * 0.07, ty + 0.25, can.tgtS[1] - sd[1] * 0.07];
      const mt = canMatrix([0, 0, 0], can.yaw, can.tilt);
      const off = M.xform(mt, rl);
      goal = V.sub(rose, off);
      goal[1] = Math.max(goal[1], ty + 0.05);
    }
    const w = homing ? 7 : 20;
    for (let q = 0; q < nsub; q++) for (let a = 0; a < 3; a++) {
      can.vel[a] += ((goal[a] - can.pos[a]) * w * w - can.vel[a] * 2 * w) * sdt;
      can.pos[a] += can.vel[a] * sdt;
    }
    if (homing && can.relT < 2.2) can.pos[1] += Math.sin(clamp((can.relT - 1.1) / 1.1, 0, 1) * Math.PI) * 0.004;
    const mat = canMatrix(can.pos, can.yaw, can.tilt);
    can.mat = mat;
    can.rosePos = M.xform(mat, rl);
    can.roseDir = V.norm(M.xdir(mat, canModel.roseDir));
    // 注ぐ量
    const tiltF = clamp((can.tilt - 0.5) / 0.68, 0, 1);
    can.rate = 0.00034 * tiltF * (pouring ? 1 : 0.0);
    if (can.rate > 0) {
      const dropVol = 5.5e-7;
      can.pourAcc += can.rate * dt / dropVol;
      const still = ptr.stillT > 0.55;
      const spread = still ? 0.026 : 0.045;
      const ty = surfaceAt(can.tgtS[0], can.tgtS[1]);
      while (can.pourAcc >= 1) {
        can.pourAcc -= 1;
        // ハス口の面のどこから出るか
        const a = rand() * Math.PI * 2, r = Math.sqrt(rand()) * 0.028;
        const ax = V.norm(V.cross(can.roseDir, [0, 1, 0]));
        const ay = V.cross(ax, can.roseDir);
        const o = V.add(can.rosePos, V.add(V.mul(ax, Math.cos(a) * r), V.mul(ay, Math.sin(a) * r)));
        const ra = rand() * Math.PI * 2, rr = Math.sqrt(rand()) * spread;
        const P2 = [can.tgtS[0] + Math.cos(ra) * rr, ty, can.tgtS[1] + Math.sin(ra) * rr];
        const tf = 0.19 + rand() * 0.05;
        const vx = (P2[0] - o[0]) / tf, vz = (P2[2] - o[2]) / tf, vy = (P2[1] - o[1]) / tf + 0.5 * 9.81 * tf;
        const j = rand() * dt;
        spawnDrop(o[0] + vx * j, o[1] + vy * j, o[2] + vz * j, vx, vy, vz, dropVol, 0.0022 + rand() * 0.0016);
      }
    }
  }

  function dropUpdate(dt) {
    let w = 0;
    impW *= Math.exp(-dt * 6); impG *= Math.exp(-dt * 6);
    for (let k = 0; k < nDrops; k++) {
      const o = k * 9;
      let x = drops[o], y = drops[o + 1], z = drops[o + 2], vx = drops[o + 3], vy = drops[o + 4], vz = drops[o + 5];
      const vol = drops[o + 6];
      vy -= 9.81 * dt; vx *= 1 - dt * 0.3; vz *= 1 - dt * 0.3;
      x += vx * dt; y += vy * dt; z += vz * dt;
      drops[o + 7] += dt;
      let dead = drops[o + 7] > 2.5;
      // おもちゃに当たる
      if (!dead && vy < 0) {
        for (const t of toys) {
          const dx = x - t.x, dz = z - t.z, dh = Math.hypot(dx, dz);
          if (dh < t.r * 0.95 && y < toyTop(t) && y > t.yb) {
            if (vol > 0) {
              const push = 0.9 * vol / 5.5e-7 * 0.0028 / t.mass;
              t.vx -= dx / (dh + 0.01) * push * 0.4 - vx * push * 0.15; t.vz -= dz / (dh + 0.01) * push * 0.4 - vz * push * 0.15;
              t.vy -= 0.012 / t.mass; t.yawV += (rand() - 0.5) * 0.6; t.tvx += (rand() - 0.5) * 0.8; t.tvz += (rand() - 0.5) * 0.8;
              t.hit += 0.03;
              if (t.kind === 'duck' && t.hit > 0.6 && t.squeakT <= 0) { squeak(); t.squeakT = 1.2; t.hit = 0; }
              // 水は横へ流れ落ちる
              const ex = t.x + dx / (dh + 1e-4) * t.r, ez = t.z + dz / (dh + 1e-4) * t.r;
              W.addWater(ex, ez, vol, 0.5);
            }
            for (let s = 0; s < 1; s++) if (rand() < 0.25) spawnDrop(x, y + 0.002, z, dx / (dh + 0.01) * 0.4 + (rand() - 0.5) * 0.3, 0.5 + rand() * 0.4, dz / (dh + 0.01) * 0.4 + (rand() - 0.5) * 0.3, 0, 0.0012);
            dead = true; break;
          }
        }
      }
      // 花に当たる
      if (!dead && vol > 0 && vy < 0 && x < W.BED.x1 && z < W.BED.z1 + 0.05) {
        for (const f of flowers) {
          if (f.g < 0.05) continue;
          const H = f.def.H * f.sc * f.g;
          const dx = x - (f.x + f.bx * f.g), dz = z - (f.z + f.bz * f.g);
          if (dx * dx + dz * dz < 0.0012 && y < f.y + H && y > f.y + H * 0.5) { f.bvx += vx * 0.35; f.bvz += vz * 0.35; f.bvx += (rand() - 0.5) * 0.3; f.bvz += (rand() - 0.5) * 0.3; break; }
        }
      }
      if (!dead) {
        const sh = surfaceAt(x, z);
        if (y <= sh) {
          dead = true;
          const sp = Math.hypot(vx, vy, vz);
          if (vol > 0) {
            const kind = W.addWater(x, z, vol, sp);
            if (kind === 1) {
              impW += 1;
              ripAcc += dt * 0 + 1;
              if (ripAcc > 3) { ripAcc = 0; addRipple(x, z, 0.6 + rand() * 0.5); }
              if (rand() < 0.12) spawnDrop(x, sh + 0.002, z, (rand() - 0.5) * 0.4, 0.5 + rand() * 0.5, (rand() - 0.5) * 0.4, 0, 0.0011);
              // 水面に落ちた水は流れを生む: おもちゃを押す
              for (const t of toys) {
                const dx = t.x - x, dz = t.z - z, d = Math.hypot(dx, dz);
                if (d < t.r + 0.07 && d > 1e-3) { const f = (1 - (d - t.r) / 0.07) * 0.0045 / t.mass; t.vx += dx / d * f; t.vz += dz / d * f; t.hit += 0.004; }
              }
            } else {
              impG += 1;
              if (rand() < 0.06) spawnDrop(x, sh + 0.002, z, (rand() - 0.5) * 0.5, 0.3 + rand() * 0.4, (rand() - 0.5) * 0.5, 0, 0.001);
              // 蝶をおどろかせる
            }
          }
        }
      }
      if (dead) {
        nDrops--;
        if (k !== nDrops) drops.copyWithin(o, nDrops * 9, nDrops * 9 + 9);
        k--;
        continue;
      }
      drops[o] = x; drops[o + 1] = y; drops[o + 2] = z; drops[o + 3] = vx; drops[o + 4] = vy; drops[o + 5] = vz;
    }
    // 水しぶきのそばの蝶は飛び立つ
    if (can.rate > 0) for (const b of bflies) if (b.land > 0 && Math.hypot(b.p[0] - can.tgtS[0], b.p[2] - can.tgtS[1]) < 0.12) b.restT = 0;
  }

  // ---- hints ----
  const hint = { a: 0, mode: 'bed', t: 0 };
  function hintWorldPath(mode, t) {
    // 指の位置（ワールド座標）を返す: [x,z,press]
    if (mode === 'bed') {
      const T = t % 5.2;
      if (T < 1.0) { const u = T / 1.0; return [mix(can.pos[0], 0.32, u), mix(can.pos[2], 0.44, u), u > 0.85 ? 1 : 0]; }
      const u = (T - 1.0) / 4.2;
      return [0.32 + 0.62 * (0.5 - 0.5 * Math.cos(u * Math.PI * 2 * 1.5)), 0.44 + 0.12 * Math.sin(u * Math.PI * 4), u < 0.95 ? 1 : 0];
    }
    if (mode === 'mount') {
      const T = t % 4.5;
      const m = W.MOUNT;
      if (T < 1.0) { const u = T / 1.0; return [mix(m.x + 0.25, m.x, u), mix(m.z + 0.3, m.z, u), u > 0.9 ? 1 : 0]; }
      return [m.x, m.z, T < 4.1 ? 1 : 0];
    }
    // toys
    const o = toys[0];
    const T = t % 4;
    return [o.x - 0.09, o.z + 0.05, T > 0.8 && T < 3.4 ? 1 : 0];
  }
  function demoPointer() {
    G.demoT += 0;
    const p = hintWorldPath('bed', 1.0 + (G.t - G.demoStart) % 4.2);
    const s = worldToScreen([p[0], surfaceAt(p[0], p[1]), p[1]]);
    const off = Math.min(64, cssH * 0.075);
    return [s[0], s[1] + off];
  }
  function hintUpdate(dt) {
    const idle = G.t - G.lastInput;
    let mode = !G.bloomed ? 'bed' : !W.breached ? 'mount' : 'toys';
    let want = 0;
    if (!ptr.down) {
      if (!G.firstTouch) want = G.t > 1.6 ? 1 : 0;
      else want = idle > (mode === 'toys' ? 14 : 7) ? 1 : 0;
      if (mode === 'toys' && G.t - G.breachT < 8) want = 0;
      if (G.bloomed && G.t - G.bloomT < 5) want = 0;
    }
    // 60秒以内に必ず花が咲くように：しばらく何もしなければ見本を見せる
    if (!G.bloomed && !ptr.down && G.t > 24 && idle > 2.5 && !G.demo) { G.demo = true; G.demoStart = G.t; }
    if (G.demo && (G.bloomed || ptr.down)) G.demo = false;
    if (G.demo) want = 1;
    if (mode !== hint.mode && hint.a < 0.05) { hint.mode = mode; hint.t = 0; }
    hint.a += (want - hint.a) * Math.min(1, dt * 3);
    if (hint.a > 0.01) hint.t += dt; else hint.t = 0;
  }
  function drawHand(sx, sy, press, alpha, s) {
    const c = ctx2d;
    c.save();
    c.translate(sx, sy);
    c.scale(s * (1 - press * 0.08), s * (1 - press * 0.08));
    c.globalAlpha = alpha;
    // 指先の輪
    if (press > 0.5) {
      const ph = (G.t * 1.4) % 1;
      c.strokeStyle = `rgba(255,255,255,${(1 - ph) * 0.8})`;
      c.lineWidth = 3;
      c.beginPath(); c.arc(0, 0, 10 + ph * 26, 0, Math.PI * 2); c.stroke();
    }
    c.rotate(-0.35);
    c.shadowColor = 'rgba(0,0,0,0.35)'; c.shadowBlur = 10; c.shadowOffsetY = 4;
    c.fillStyle = 'rgba(255,255,255,0.92)';
    c.strokeStyle = 'rgba(60,60,70,0.55)'; c.lineWidth = 2;
    c.beginPath();
    // 人差し指
    c.moveTo(-7, 2); c.lineTo(-7, 34);
    // 手のひら
    c.quadraticCurveTo(-24, 30, -28, 44); c.quadraticCurveTo(-30, 58, -20, 72);
    c.quadraticCurveTo(-8, 88, 14, 86); c.quadraticCurveTo(32, 84, 34, 64);
    c.lineTo(34, 44); c.quadraticCurveTo(34, 36, 27, 36); c.quadraticCurveTo(22, 36, 21, 42);
    c.quadraticCurveTo(21, 32, 14, 32); c.quadraticCurveTo(8, 32, 7, 38);
    c.quadraticCurveTo(7, 30, 7, 30);
    c.lineTo(7, 2); c.arc(0, 2, 7, 0, Math.PI, true);
    c.closePath();
    c.fill(); c.shadowColor = 'transparent'; c.stroke();
    c.restore();
  }
  function drawUI() {
    const c = ctx2d;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, cssW, cssH);
    if (hint.a > 0.01) {
      let p, press;
      if (G.demo) { const d = demoPointer(); p = [d[0], d[1]]; press = 1; }
      else {
        const hp = hintWorldPath(hint.mode, hint.t);
        const s = worldToScreen([hp[0], surfaceAt(hp[0], hp[1]), hp[1]]);
        p = [s[0], s[1] + Math.min(64, cssH * 0.075)]; press = hp[2];
      }
      const sc = clamp(Math.min(cssW, cssH) / 700, 0.7, 1.4);
      drawHand(p[0], p[1], press, hint.a * 0.9, sc);
    }
  }

  // ---- main update ----
  function update(dt) {
    G.t += dt;
    canUpdate(dt);
    dropUpdate(dt);
    const n = Math.max(1, Math.ceil(dt / (1 / 110)));
    for (let s = 0; s < n; s++) W.step(dt / n);
    measT += dt;
    if (measT > 0.1) {
      measT = 0;
      W.measure();
      // 花の開花判定
      if (!G.bloomed) {
        let thr = 0.66;
        if (G.t > 34) thr = mix(0.66, 0.3, clamp((G.t - 34) / 12, 0, 1));
        if (G.t > 48) thr = 0.08;
        if (W.bedCoverage >= thr) {
          const ox = clamp(W.lastPourX, W.BED.x0 + 0.1, W.BED.x1 - 0.1), oz = clamp(W.lastPourZ, W.BED.z0 + 0.1, W.BED.z1 - 0.1);
          startBloom(ox, oz);
        }
        if (G.t > 55) startBloom(0.65, 0.44);
      }
      while (W.events.length) {
        const e = W.events.shift();
        if (e === 'breach') { G.breachT = G.t; whoosh(); G.events.push('breach'); }
      }
    }
    // 開花の波で土がしっとり
    if (G.bloomed) {
      const tau = G.t - G.bloomT;
      if (tau < 4) {
        const r = Math.max(0, (tau - 0.1) / 1.5);
        const [ox, oz] = G.bloomO;
        for (let k = 0; k < N; k++) if (W.mat[k] === W.SOIL) {
          const x = X0 + (k % NX) * L, z = Z0 + ((k / NX) | 0) * L;
          if (Math.hypot(x - ox, z - oz) < r) W.moist[k] = Math.max(W.moist[k], 0.82);
        }
        if (tau > 2.5 && !G.bfSpawned) { G.bfSpawned = true; spawnButterflies(); }
      }
      G.cloud += (0.2 - G.cloud) * Math.min(1, dt * 0.5);
    }
    toyUpdate(dt);
    shovelUpdate(dt);
    flowerUpdate(dt);
    bflyUpdate(dt);
    hintUpdate(dt);
    audioUpdate(dt, impW, impG);
    aoT += dt;
    if (aoT > 0.3) { aoT = 0; computeAO(); }
    // 波紋: おもちゃのゆれでも
    for (const t of toys) {
      if (W.waterAt(t.x, t.z) > t.draft * 0.8 && Math.abs(t.vy) > 0.02 && rand() < dt * 6) addRipple(t.x, t.z, 0.3);
    }
    if (rand() < dt * 0.8) {
      // 風で池にさざなみ
      const lx = W.LAKE.x + (rand() - 0.5) * 0.3, lz = W.LAKE.z + (rand() - 0.5) * 0.2;
      if (W.waterAt(lx, lz) > 0.005) addRipple(lx, lz, 0.15);
    }
  }

  // ================= render =================
  const blobs = new Float32Array(40);
  function setCommon(p) {
    const u = p.u;
    gl.useProgram(p.p);
    if (u.uTime) gl.uniform1f(u.uTime, G.t);
    if (u.uSunDir) gl.uniform3fv(u.uSunDir, SUN);
    if (u.uSunCol) gl.uniform3f(u.uSunCol, 2.45, 2.22, 1.88);
    if (u.uSkyTop) gl.uniform3f(u.uSkyTop, 0.30, 0.45, 0.78);
    if (u.uSkyHor) gl.uniform3f(u.uSkyHor, 0.66, 0.76, 0.88);
    if (u.uGndBounce) gl.uniform3f(u.uGndBounce, 0.20, 0.19, 0.13);
    if (u.uLightVP) gl.uniformMatrix4fv(u.uLightVP, false, lightVP);
    if (u.uShadow) { gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, shTex); gl.uniform1i(u.uShadow, 4); }
    if (u.uShadowRes) gl.uniform1f(u.uShadowRes, SHRES);
    if (u.uCloudAmt) gl.uniform1f(u.uCloudAmt, G.cloud);
    if (u.uCamPos) gl.uniform3fv(u.uCamPos, camPos);
  }
  function bindGrid(p, g) {
    gl.bindBuffer(gl.ARRAY_BUFFER, g.vb);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, g.ib);
    const l = p.a.aGrid; gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 2, gl.FLOAT, false, 8, 0);
  }
  function gridUniforms(p, vp, waterPass) {
    const u = p.u;
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, texH); gl.uniform1i(u.uHeight, 0);
    gl.uniform2f(u.uGridN, NX, NZ);
    gl.uniform4f(u.uGridGeo, X0, Z0, L, 0);
    gl.uniformMatrix4fv(u.uViewProj, false, vp);
    gl.uniform1f(u.uWaterPass, waterPass);
  }
  function disableAttribs() { for (let i = 0; i < 8; i++) gl.disableVertexAttribArray(i); }

  // 描くもの一覧（毎フレーム作る）
  function objectList() {
    const list = [];
    const I = M.ident();
    list.push({ m: meshes.fence, mat: I, shadow: true });
    list.push({ m: meshes.bricks, mat: I, shadow: true });
    list.push({ m: meshes.frame, mat: I, shadow: true });
    list.push({ m: meshes.stones, mat: I, shadow: true });
    for (const o of toys) {
      let mt = M.chain(M.translate(o.x, o.yb, o.z), M.rotY(o.yaw), M.rotX(o.tz), M.rotZ(o.tx));
      if (o.kind === 'ball') mt = M.chain(M.translate(o.x, o.yb + o.r, o.z), M.rotX(o.tz), M.rotZ(o.tx), o.rot);
      if (o.sc !== 1) mt = M.mul(mt, M.scale(o.sc, o.sc, o.sc));
      list.push({ m: meshes[o.mesh], mat: mt, shadow: true });
    }
    list.push({ m: meshes.can, mat: can.mat, shadow: true });
    list.push({ m: meshes.shovel, shadow: true, mat: M.chain(M.translate(shovel.x, shovel.y, shovel.z), M.rotY(shovel.dir), M.rotZ(-0.18 - shovel.fall), M.rotY(-0.5)) });
    for (const f of flowers) {
      if (f.g < 0.01) continue;
      const c = Math.cos(f.rot), s = Math.sin(f.rot);
      const lx = c * f.bx - s * f.bz, lz = s * f.bx + c * f.bz;
      const sc = f.sc;
      list.push({
        m: f.def.gl, mat: M.chain(M.translate(f.x, f.y, f.z), M.rotY(f.rot), M.scale(sc, sc, sc)), shadow: true,
        morph: clamp(f.open, 0, 1.06), bend: [lx / sc / Math.max(f.g, 0.05), lz / sc / Math.max(f.g, 0.05), 1 / f.def.H, f.g],
        tint: [mix(0.95, 1, f.sat), mix(0.86, 1, f.sat), mix(0.50, 1, f.sat), mix(0.55, 1, f.sat)], open: clamp(f.open, 0, 1),
      });
    }
    for (const b of bflies) {
      if (b.wait > 0) continue;
      const yaw = Math.atan2(-b.v[2], b.v[0] || 1e-4);
      const flapA = b.land > 0 ? 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(b.flap)) : 0.15 + 1.1 * (0.5 + 0.5 * Math.sin(b.flap));
      const base = M.chain(M.translate(b.p[0], b.p[1], b.p[2]), M.rotY(b.land > 0 ? b.phase : yaw), M.scale(2.0, 2.0, 2.0));
      list.push({ m: meshes.bfly, mat: base, shadow: true });
      list.push({ m: b.yellow ? meshes.wingLY : meshes.wingL, mat: M.mul(base, M.rotX(flapA)), shadow: true });
      list.push({ m: b.yellow ? meshes.wingRY : meshes.wingR, mat: M.mul(base, M.rotX(-flapA)), shadow: true });
    }
    return list;
  }
  function drawObjects(p, list, vp, shadowPass) {
    setCommon(p);
    const u = p.u;
    gl.uniformMatrix4fv(u.uViewProj, false, vp);
    gl.uniform1f(u.uGrassMode, 0);
    if (u.uTime) gl.uniform1f(u.uTime, G.t);
    gl.uniform2f(u.uWind, 1, 1);
    for (const it of list) {
      if (shadowPass && !it.shadow) continue;
      it.m.bind(p);
      gl.uniformMatrix4fv(u.uModel, false, it.mat);
      gl.uniform1f(u.uMorph, it.morph || 0);
      const b = it.bend || [0, 0, 0, 1];
      gl.uniform4f(u.uBend, b[0], b[1], b[2], b[3]);
      if (!shadowPass) {
        const t = it.tint || [1, 1, 1, 1];
        gl.uniform4f(u.uTint, t[0], t[1], t[2], t[3]);
        gl.uniform1f(u.uWetObj, 0);
        gl.uniform1f(u.uEmissive, 0);
        gl.uniform1f(u.uOpen, it.open === undefined ? 1 : it.open);
      }
      it.m.draw();
    }
  }
  function drawGrass(p, vp) {
    const u = p.u;
    meshes.grass.bind(p);
    gl.uniformMatrix4fv(u.uModel, false, M.ident());
    gl.uniform1f(u.uGrassMode, 1);
    const w = windAt(1.3, 0.8);
    gl.uniform2f(u.uWind, w[0], w[1]);
    gl.uniform1f(u.uMorph, 0);
    gl.uniform4f(u.uBend, 0, 0, 0, 1);
    gl.uniform4f(u.uTint, 1, 1, 1, 1);
    gl.uniform1f(u.uWetObj, 0); gl.uniform1f(u.uEmissive, 0); gl.uniform1f(u.uOpen, 1);
    meshes.grass.draw();
    gl.uniform1f(u.uGrassMode, 0);
  }

  function buildDropQuads() {
    const right = [view[0], view[4], view[8]], up = [view[1], view[5], view[9]], fwd = [-view[2], -view[6], -view[10]];
    let n = 0;
    for (let k = 0; k < nDrops; k++) {
      const o = k * 9;
      const p = [drops[o], drops[o + 1], drops[o + 2]], v = [drops[o + 3], drops[o + 4], drops[o + 5]];
      const sp = V.len(v) + 1e-5;
      const len = Math.min(0.045, sp * 0.02) + 0.004;
      const dir = V.mul(v, 1 / sp);
      let side = V.cross(dir, fwd); const sl = V.len(side);
      side = sl < 1e-3 ? right : V.mul(side, 1 / sl);
      const wdt = drops[o + 8];
      const a = V.sub(p, V.mul(dir, len)), b = p;
      const alpha = drops[o + 6] > 0 ? 0.95 : 0.8;
      const q = [
        V.add(a, V.mul(side, -wdt)), V.add(a, V.mul(side, wdt)), V.add(b, V.mul(side, wdt)), V.add(b, V.mul(side, -wdt)),
      ];
      const uv = [[0, 0], [1, 0], [1, 1], [0, 1]];
      for (let c = 0; c < 4; c++) { dropData.set([q[c][0], q[c][1], q[c][2], uv[c][0], uv[c][1], alpha], (n * 4 + c) * 6); }
      n++;
    }
    return n;
  }

  function render() {
    packTextures();
    const list = objectList();
    // blob shadows
    blobs.fill(0);
    let bi = 0;
    for (const o of toys) { if (bi < 10) { blobs.set([o.x + 0.012, o.z + 0.012, o.r * 1.15, 0.35], bi * 4); bi++; } }
    {
      const ch2 = can.pos[1] - surfaceAt(can.pos[0], can.pos[2]);
      const a = clamp(1 - ch2 / 0.3, 0, 1) * 0.45;
      blobs.set([can.pos[0] - 0.01, can.pos[2], 0.12, a], bi * 4); bi++;
    }
    // ---- shadow pass ----
    gl.bindFramebuffer(gl.FRAMEBUFFER, shFB);
    gl.viewport(0, 0, SHRES, SHRES);
    gl.clearColor(1, 1, 1, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LESS); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE);
    disableAttribs();
    gl.useProgram(P.gridShadow.p);
    gridUniforms(P.gridShadow, lightVP, 0);
    bindGrid(P.gridShadow, grid);
    gl.drawElements(gl.TRIANGLES, grid.count, gl.UNSIGNED_SHORT, 0);
    disableAttribs();
    drawObjects(P.objShadow, list, lightVP, true);
    disableAttribs();

    // ---- main ----
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, cw, ch);
    gl.clearColor(0.6, 0.72, 0.85, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    // backdrop
    setCommon(P.back);
    gl.uniformMatrix4fv(P.back.u.uViewProj, false, viewProj);
    gl.bindBuffer(gl.ARRAY_BUFFER, backBuf);
    gl.enableVertexAttribArray(P.back.a.aPos); gl.vertexAttribPointer(P.back.a.aPos, 3, gl.FLOAT, false, 12, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
    disableAttribs();
    // terrain
    const pt = P.terrain;
    setCommon(pt);
    gridUniforms(pt, viewProj, 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, texMat); gl.uniform1i(pt.u.uMatTex, 1);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, texDyn); gl.uniform1i(pt.u.uDyn, 2);
    gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, texVel); gl.uniform1i(pt.u.uVel, 3);
    gl.uniform1f(pt.u.uCrack, G.bloomed ? Math.max(0, 1 - (G.t - G.bloomT) / 3) : 1);
    gl.uniform1f(pt.u.uBloom, G.bloomed ? clamp((G.t - G.bloomT) / 3, 0, 1) : 0);
    gl.uniform4fv(pt.u.uBlobs, blobs);
    gl.uniform1f(pt.u.uApron, 1);
    for (const a of aprons) { bindGrid(pt, a); gl.drawElements(gl.TRIANGLES, a.count, gl.UNSIGNED_SHORT, 0); }
    gl.uniform1f(pt.u.uApron, 0);
    bindGrid(pt, grid);
    gl.drawElements(gl.TRIANGLES, grid.count, gl.UNSIGNED_SHORT, 0);
    disableAttribs();
    // objects
    drawObjects(P.obj, list, viewProj, false);
    drawGrass(P.obj, viewProj);
    disableAttribs();
    // water
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.depthMask(false);
    const pw = P.water;
    setCommon(pw);
    gridUniforms(pw, viewProj, 1);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, texDyn); gl.uniform1i(pw.u.uDyn, 2);
    gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, texVel); gl.uniform1i(pw.u.uVel, 3);
    gl.uniform4fv(pw.u.uRipples, ripples);
    bindGrid(pw, grid);
    gl.drawElements(gl.TRIANGLES, grid.count, gl.UNSIGNED_SHORT, 0);
    disableAttribs();
    // drops
    const nq = buildDropQuads();
    if (nq > 0) {
      const pd = P.drop;
      setCommon(pd);
      gl.uniformMatrix4fv(pd.u.uViewProj, false, viewProj);
      gl.bindBuffer(gl.ARRAY_BUFFER, dropVB);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, dropData.subarray(0, nq * 24));
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, dropIB);
      gl.enableVertexAttribArray(pd.a.aPos); gl.vertexAttribPointer(pd.a.aPos, 3, gl.FLOAT, false, 24, 0);
      gl.enableVertexAttribArray(pd.a.aUVA); gl.vertexAttribPointer(pd.a.aUVA, 3, gl.FLOAT, false, 24, 12);
      gl.drawElements(gl.TRIANGLES, nq * 6, gl.UNSIGNED_SHORT, 0);
      disableAttribs();
    }
    gl.depthMask(true);
    gl.disable(gl.BLEND);
    drawUI();
  }

  // ---- 長く放置されたら、そっと最初の庭にもどす ----
  let fadeOut = 0;
  function idleReset(dt) {
    const idle = G.t - G.lastInput;
    if (G.bloomed && !ptr.down && !G.demo && idle > 150) fadeOut += dt / 2.5; else fadeOut = Math.max(0, fadeOut - dt * 2);
    document.getElementById('fade').style.opacity = String(clamp(fadeOut, 0, 1));
    if (fadeOut >= 1.05 && !TEST) location.reload();
  }

  // ================= loop =================
  let last = performance.now(), ftAvg = 16, ftT = 0;
  function frame(now) {
    const dtr = (now - last) / 1000; last = now;
    const dt = clamp(dtr, 0.001, 1 / 24);
    if (!TEST || !window.__a11.paused) { update(dt); idleReset(dt); }
    render();
    // 解像度の自動調整
    ftAvg = ftAvg * 0.95 + dtr * 1000 * 0.05; ftT += dtr;
    if (!TEST && ftT > 2) {
      ftT = 0;
      if (ftAvg > 26 && resScale > 0.5) { resScale = Math.max(0.5, resScale * 0.85); resize(); }
      else if (ftAvg < 15 && resScale < 1) { resScale = Math.min(1, resScale * 1.1); resize(); }
    }
    requestAnimationFrame(frame);
  }
  if ((window.devicePixelRatio || 1) > 1.5) { resScale = 0.8; resize(); }
  requestAnimationFrame(frame);

  // ================= test hooks =================
  window.__a11 = {
    W, G, toys, flowers, can, ptr,
    paused: false,
    // 実時間を待たずに進める（描画なし）
    advance(sec, fn) { const dt = 1 / 60; const n = Math.round(sec / dt); for (let i = 0; i < n; i++) { if (fn) fn(i * dt); update(dt); idleReset(dt); } },
    pointer(x, y, down) { setPointer(x, y, down, 'test'); },
    worldToScreen, render, startBloom, bflies,
    dbg() { return bflies.map((b) => ({ p: b.p.map((v) => +v.toFixed(2)), s: worldToScreen(b.p).map(Math.round), land: b.land, wait: +b.wait.toFixed(1) })); },
  };
})();
