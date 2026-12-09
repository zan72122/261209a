// a11 — 小さな数学と WebGL の道具
'use strict';
(function (G) {
  // ---------- mat4 (column-major) ----------
  const M = {};
  M.ident = () => { const m = new Float32Array(16); m[0] = m[5] = m[10] = m[15] = 1; return m; };
  M.mul = (a, b, out) => {
    const o = out || new Float32Array(16);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
      o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
    }
    return o;
  };
  M.perspective = (fovy, aspect, near, far) => {
    const f = 1 / Math.tan(fovy / 2), m = new Float32Array(16);
    m[0] = f / aspect; m[5] = f; m[10] = (far + near) / (near - far); m[11] = -1; m[14] = 2 * far * near / (near - far);
    return m;
  };
  M.ortho = (l, r, b, t, n, f) => {
    const m = new Float32Array(16);
    m[0] = 2 / (r - l); m[5] = 2 / (t - b); m[10] = -2 / (f - n);
    m[12] = -(r + l) / (r - l); m[13] = -(t + b) / (t - b); m[14] = -(f + n) / (f - n); m[15] = 1;
    return m;
  };
  M.lookAt = (e, c, up) => {
    let zx = e[0] - c[0], zy = e[1] - c[1], zz = e[2] - c[2];
    let l = Math.hypot(zx, zy, zz); zx /= l; zy /= l; zz /= l;
    let xx = up[1] * zz - up[2] * zy, xy = up[2] * zx - up[0] * zz, xz = up[0] * zy - up[1] * zx;
    l = Math.hypot(xx, xy, xz); xx /= l; xy /= l; xz /= l;
    const yx = zy * xz - zz * xy, yy = zz * xx - zx * xz, yz = zx * xy - zy * xx;
    const m = new Float32Array(16);
    m[0] = xx; m[1] = yx; m[2] = zx; m[4] = xy; m[5] = yy; m[6] = zy; m[8] = xz; m[9] = yz; m[10] = zz;
    m[12] = -(xx * e[0] + xy * e[1] + xz * e[2]);
    m[13] = -(yx * e[0] + yy * e[1] + yz * e[2]);
    m[14] = -(zx * e[0] + zy * e[1] + zz * e[2]);
    m[15] = 1;
    return m;
  };
  M.invert = (a) => {
    const o = new Float32Array(16);
    const a00 = a[0], a01 = a[1], a02 = a[2], a03 = a[3], a10 = a[4], a11 = a[5], a12 = a[6], a13 = a[7],
      a20 = a[8], a21 = a[9], a22 = a[10], a23 = a[11], a30 = a[12], a31 = a[13], a32 = a[14], a33 = a[15];
    const b00 = a00 * a11 - a01 * a10, b01 = a00 * a12 - a02 * a10, b02 = a00 * a13 - a03 * a10, b03 = a01 * a12 - a02 * a11,
      b04 = a01 * a13 - a03 * a11, b05 = a02 * a13 - a03 * a12, b06 = a20 * a31 - a21 * a30, b07 = a20 * a32 - a22 * a30,
      b08 = a20 * a33 - a23 * a30, b09 = a21 * a32 - a22 * a31, b10 = a21 * a33 - a23 * a31, b11 = a22 * a33 - a23 * a32;
    let det = b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06;
    if (!det) return o; det = 1 / det;
    o[0] = (a11 * b11 - a12 * b10 + a13 * b09) * det; o[1] = (a02 * b10 - a01 * b11 - a03 * b09) * det;
    o[2] = (a31 * b05 - a32 * b04 + a33 * b03) * det; o[3] = (a22 * b04 - a21 * b05 - a23 * b03) * det;
    o[4] = (a12 * b08 - a10 * b11 - a13 * b07) * det; o[5] = (a00 * b11 - a02 * b08 + a03 * b07) * det;
    o[6] = (a32 * b02 - a30 * b05 - a33 * b01) * det; o[7] = (a20 * b05 - a22 * b02 + a23 * b01) * det;
    o[8] = (a10 * b10 - a11 * b08 + a13 * b06) * det; o[9] = (a01 * b08 - a00 * b10 - a03 * b06) * det;
    o[10] = (a30 * b04 - a31 * b02 + a33 * b00) * det; o[11] = (a21 * b02 - a20 * b04 - a23 * b00) * det;
    o[12] = (a11 * b07 - a10 * b09 - a12 * b06) * det; o[13] = (a00 * b09 - a01 * b07 + a02 * b06) * det;
    o[14] = (a31 * b01 - a30 * b03 - a32 * b00) * det; o[15] = (a20 * b03 - a21 * b01 + a22 * b00) * det;
    return o;
  };
  M.translate = (x, y, z) => { const m = M.ident(); m[12] = x; m[13] = y; m[14] = z; return m; };
  M.scale = (x, y, z) => { const m = M.ident(); m[0] = x; m[5] = y; m[10] = z; return m; };
  M.rotX = (a) => { const m = M.ident(), c = Math.cos(a), s = Math.sin(a); m[5] = c; m[6] = s; m[9] = -s; m[10] = c; return m; };
  M.rotY = (a) => { const m = M.ident(), c = Math.cos(a), s = Math.sin(a); m[0] = c; m[2] = -s; m[8] = s; m[10] = c; return m; };
  M.rotZ = (a) => { const m = M.ident(), c = Math.cos(a), s = Math.sin(a); m[0] = c; m[1] = s; m[4] = -s; m[5] = c; return m; };
  M.chain = (...ms) => { let r = ms[0]; for (let i = 1; i < ms.length; i++) r = M.mul(r, ms[i]); return r; };
  M.xform = (m, p) => {
    const x = p[0], y = p[1], z = p[2];
    const w = m[3] * x + m[7] * y + m[11] * z + m[15];
    return [(m[0] * x + m[4] * y + m[8] * z + m[12]) / w, (m[1] * x + m[5] * y + m[9] * z + m[13]) / w, (m[2] * x + m[6] * y + m[10] * z + m[14]) / w];
  };
  M.xdir = (m, d) => [m[0] * d[0] + m[4] * d[1] + m[8] * d[2], m[1] * d[0] + m[5] * d[1] + m[9] * d[2], m[2] * d[0] + m[6] * d[1] + m[10] * d[2]];

  const V = {
    add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
    sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
    mul: (a, s) => [a[0] * s, a[1] * s, a[2] * s],
    dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
    cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
    len: (a) => Math.hypot(a[0], a[1], a[2]),
    norm: (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
    lerp: (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t],
  };

  // sRGB(0..255 or 0..1) -> linear
  function lin(c) { return c.map((v, i) => i < 3 ? Math.pow(v > 1 ? v / 255 : v, 2.2) : v); }

  // ---------- Mesh builder ----------
  // 頂点: pos3 nrm3 col4 aux4 pos2 3 nrm2 3 = 20 floats
  // aux: x=sway(0..1) y=material z,w=uv
  const STRIDE = 20;
  class Mesh {
    constructor() { this.v = []; this.i = []; this.n = 0; }
    vert(p, n, c, aux, p2, n2) {
      const a = aux || [0, 0, 0, 0];
      this.v.push(p[0], p[1], p[2], n[0], n[1], n[2], c[0], c[1], c[2], c.length > 3 ? c[3] : 1, a[0], a[1], a[2], a[3],
        (p2 || p)[0], (p2 || p)[1], (p2 || p)[2], (n2 || n)[0], (n2 || n)[1], (n2 || n)[2]);
      return this.n++;
    }
    tri(a, b, c) { this.i.push(a, b, c); }
    quad(a, b, c, d) { this.i.push(a, b, c, a, c, d); }
    append(other, m, colorOverride) {
      const base = this.n, v = other.v;
      for (let k = 0; k < other.n; k++) {
        const o = k * STRIDE;
        let p = [v[o], v[o + 1], v[o + 2]], nn = [v[o + 3], v[o + 4], v[o + 5]];
        let p2 = [v[o + 14], v[o + 15], v[o + 16]], n2 = [v[o + 17], v[o + 18], v[o + 19]];
        if (m) { p = M.xform(m, p); nn = V.norm(M.xdir(m, nn)); p2 = M.xform(m, p2); n2 = V.norm(M.xdir(m, n2)); }
        const c = colorOverride || [v[o + 6], v[o + 7], v[o + 8], v[o + 9]];
        this.vert(p, nn, c, [v[o + 10], v[o + 11], v[o + 12], v[o + 13]], p2, n2);
      }
      for (const ix of other.i) this.i.push(ix + base);
      return this;
    }
    // 回転体: profile = [[r,y],...] 下から上
    static lathe(profile, seg, color, opts = {}) {
      const m = new Mesh();
      const rows = profile.length;
      const sx = opts.sx || 1, sz = opts.sz || 1, mat = opts.mat || 0;
      const rfn = opts.rfn; // (r, y, ang, rowIndex) => r
      const cfn = opts.cfn; // (ang, y, rowIndex) => color
      for (let r = 0; r < rows; r++) {
        const [rad, y] = profile[r];
        // normal from profile tangent
        const pa = profile[Math.max(0, r - 1)], pb = profile[Math.min(rows - 1, r + 1)];
        const dr = pb[0] - pa[0], dy = pb[1] - pa[1];
        let nr = dy, ny = -dr; const nl = Math.hypot(nr, ny) || 1; nr /= nl; ny /= nl;
        for (let s = 0; s <= seg; s++) {
          const ang = s / seg * Math.PI * 2;
          const rr = rfn ? rfn(rad, y, ang, r) : rad;
          const ca = Math.cos(ang), sa = Math.sin(ang);
          const p = [ca * rr * sx, y, sa * rr * sz];
          const n = V.norm([ca * nr / sx, ny, sa * nr / sz]);
          const c = cfn ? cfn(ang, y, r) : color;
          m.vert(p, n, c, [opts.sway ? opts.sway(y) : 0, mat, s / seg, r / (rows - 1)]);
        }
      }
      for (let r = 0; r < rows - 1; r++) for (let s = 0; s < seg; s++) {
        const a = r * (seg + 1) + s, b = a + 1, c = a + seg + 1, d = c + 1;
        m.tri(a, c, b); m.tri(b, c, d);
      }
      return m;
    }
    static ellipsoid(rx, ry, rz, color, seg = 18, rings = 12, mat = 0, cfn) {
      const prof = [];
      for (let r = 0; r <= rings; r++) { const t = -Math.PI / 2 + r / rings * Math.PI; prof.push([Math.cos(t), Math.sin(t)]); }
      const m = new Mesh();
      for (let r = 0; r <= rings; r++) {
        const [cr, sy] = prof[r];
        for (let s = 0; s <= seg; s++) {
          const ang = s / seg * Math.PI * 2, ca = Math.cos(ang), sa = Math.sin(ang);
          const p = [ca * cr * rx, sy * ry, sa * cr * rz];
          const n = V.norm([ca * cr / rx, sy / ry, sa * cr / rz]);
          m.vert(p, n, cfn ? cfn(p, ang, sy) : color, [0, mat, s / seg, r / rings]);
        }
      }
      for (let r = 0; r < rings; r++) for (let s = 0; s < seg; s++) {
        const a = r * (seg + 1) + s, b = a + 1, c = a + seg + 1, d = c + 1;
        m.tri(a, c, b); m.tri(b, c, d);
      }
      return m;
    }
    // 管: pts = [[x,y,z],...], rad(t) or number
    static tube(pts, rad, color, seg = 10, mat = 0, swayFn, capEnds = true) {
      const m = new Mesh();
      const n = pts.length;
      let prevN = null;
      const rings = [];
      for (let k = 0; k < n; k++) {
        const t = V.norm(V.sub(pts[Math.min(n - 1, k + 1)], pts[Math.max(0, k - 1)]));
        let nn;
        if (!prevN) { const ref = Math.abs(t[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]; nn = V.norm(V.cross(ref, t)); }
        else { nn = V.norm(V.sub(prevN, V.mul(t, V.dot(prevN, t)))); }
        prevN = nn;
        const bn = V.cross(t, nn);
        const r = typeof rad === 'function' ? rad(k / (n - 1)) : rad;
        const ring = [];
        for (let s = 0; s <= seg; s++) {
          const a = s / seg * Math.PI * 2;
          const d = V.add(V.mul(nn, Math.cos(a)), V.mul(bn, Math.sin(a)));
          ring.push(m.vert(V.add(pts[k], V.mul(d, r)), d, typeof color === 'function' ? color(k / (n - 1)) : color, [swayFn ? swayFn(pts[k], k / (n - 1)) : 0, mat, s / seg, k / (n - 1)]));
        }
        rings.push(ring);
      }
      for (let k = 0; k < n - 1; k++) for (let s = 0; s < seg; s++) {
        const a = rings[k][s], b = rings[k][s + 1], c = rings[k + 1][s], d = rings[k + 1][s + 1];
        m.tri(a, b, c); m.tri(b, d, c);
      }
      if (capEnds) {
        for (const [k, sgn] of [[0, -1], [n - 1, 1]]) {
          const t = V.norm(V.sub(pts[Math.min(n - 1, k + 1)], pts[Math.max(0, k - 1)]));
          const nrm = V.mul(t, sgn);
          const col = typeof color === 'function' ? color(k / (n - 1)) : color;
          const sw = swayFn ? swayFn(pts[k], k / (n - 1)) : 0;
          const c0 = m.vert(pts[k], nrm, col, [sw, mat, 0.5, 0.5]);
          const r = typeof rad === 'function' ? rad(k / (n - 1)) : rad;
          if (r <= 0.0001) continue;
          const ids = [];
          for (let s = 0; s <= seg; s++) {
            const o = rings[k][s] * STRIDE;
            ids.push(m.vert([m.v[o], m.v[o + 1], m.v[o + 2]], nrm, col, [sw, mat, 0, 0]));
          }
          for (let s = 0; s < seg; s++) { if (sgn > 0) m.tri(c0, ids[s], ids[s + 1]); else m.tri(c0, ids[s + 1], ids[s]); }
        }
      }
      return m;
    }
    // 角を少し丸めた箱（面ごとの法線）
    static box(sx, sy, sz, color, mat = 0, cfn) {
      const m = new Mesh();
      const hx = sx / 2, hz = sz / 2;
      const faces = [
        [[0, 1, 0], [[-hx, sy, -hz], [-hx, sy, hz], [hx, sy, hz], [hx, sy, -hz]]],
        [[0, -1, 0], [[-hx, 0, hz], [-hx, 0, -hz], [hx, 0, -hz], [hx, 0, hz]]],
        [[1, 0, 0], [[hx, 0, hz], [hx, 0, -hz], [hx, sy, -hz], [hx, sy, hz]]],
        [[-1, 0, 0], [[-hx, 0, -hz], [-hx, 0, hz], [-hx, sy, hz], [-hx, sy, -hz]]],
        [[0, 0, 1], [[-hx, 0, hz], [hx, 0, hz], [hx, sy, hz], [-hx, sy, hz]]],
        [[0, 0, -1], [[hx, 0, -hz], [-hx, 0, -hz], [-hx, sy, -hz], [hx, sy, -hz]]],
      ];
      for (const [n, ps] of faces) {
        const ids = ps.map((p, q) => m.vert(p, n, cfn ? cfn(p, n) : color, [0, mat, q === 1 || q === 2 ? 1 : 0, q >= 2 ? 1 : 0]));
        m.tri(ids[0], ids[1], ids[2]); m.tri(ids[0], ids[2], ids[3]);
      }
      return m;
    }
  }

  // ---------- GL helpers ----------
  function compile(gl, type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      const log = gl.getShaderInfoLog(s);
      const lines = src.split('\n').map((l, i) => (i + 1) + ': ' + l).join('\n');
      console.error(log + '\n' + lines);
      throw new Error('shader: ' + log);
    }
    return s;
  }
  function program(gl, vs, fs) {
    const p = gl.createProgram();
    gl.attachShader(p, compile(gl, gl.VERTEX_SHADER, vs));
    gl.attachShader(p, compile(gl, gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('link: ' + gl.getProgramInfoLog(p));
    const prog = { p, a: {}, u: {} };
    const na = gl.getProgramParameter(p, gl.ACTIVE_ATTRIBUTES);
    for (let i = 0; i < na; i++) { const info = gl.getActiveAttrib(p, i); prog.a[info.name] = gl.getAttribLocation(p, info.name); }
    const nu = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < nu; i++) { const info = gl.getActiveUniform(p, i); const nm = info.name.replace(/\[0\]$/, ''); prog.u[nm] = gl.getUniformLocation(p, info.name); }
    return prog;
  }

  class GLMesh {
    constructor(gl, mesh, dynamic) {
      this.gl = gl;
      this.vbo = gl.createBuffer();
      this.ibo = gl.createBuffer();
      this.count = mesh.i.length;
      this.vcount = mesh.n;
      gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(mesh.v), dynamic ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ibo);
      const big = mesh.n > 65535;
      this.itype = big ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT;
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, big ? new Uint32Array(mesh.i) : new Uint16Array(mesh.i), gl.STATIC_DRAW);
    }
    bind(prog) {
      const gl = this.gl, B = 4 * STRIDE;
      gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ibo);
      const set = (name, size, off) => { const l = prog.a[name]; if (l === undefined || l < 0) return; gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, size, gl.FLOAT, false, B, off * 4); };
      set('aPos', 3, 0); set('aNrm', 3, 3); set('aCol', 4, 6); set('aAux', 4, 10); set('aPos2', 3, 14); set('aNrm2', 3, 17);
    }
    draw() { const gl = this.gl; gl.drawElements(gl.TRIANGLES, this.count, this.itype, 0); }
  }

  G.M = M; G.V = V; G.Mesh = Mesh; G.GLMesh = GLMesh; G.glProgram = program; G.lin = lin; G.STRIDE = STRIDE;
})(typeof window !== 'undefined' ? window : globalThis);
