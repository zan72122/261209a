// 水鉄砲ジェット — 水面（CPUの波シミュレーション）と、プール全体の描画（WebGL）
'use strict';
(function (A) {
  const U = A.U;

  // ---------------------------------------------------------------
  // 波の高さ場（プールの内側だけ）。1マス = 1/res メートル
  // ---------------------------------------------------------------
  class WaterSim {
    constructor(PW, PH, res) {
      this.PW = PW; this.PH = PH; this.res = res;
      this.nx = Math.round(PW * res); this.ny = Math.round(PH * res);
      this.dx = 1 / res;
      const N = this.nx * this.ny;
      this.h = new Float32Array(N);
      this.p = new Float32Array(N);
      this.foam = new Float32Array(N);
      this.damp = new Float32Array(N);
      this.buf = new Uint8Array(N * 4);
      this.c = 0.95;              // 波の速さ m/s（見た目重視）
      // 壁ぎわは波を少し吸う（オーバーフロー溝のかわり）
      for (let j = 0; j < this.ny; j++) for (let i = 0; i < this.nx; i++) {
        const e = Math.min(i, j, this.nx - 1 - i, this.ny - 1 - j);
        this.damp[j * this.nx + i] = e < 4 ? 0.90 + 0.02 * e : 0.988;
      }
    }
    step(dt) {
      const nx = this.nx, ny = this.ny, h = this.h, p = this.p, damp = this.damp;
      const c2 = Math.min(0.45, (this.c * dt / this.dx) ** 2);
      for (let j = 0; j < ny; j++) {
        const jm = j > 0 ? j - 1 : 0, jp = j < ny - 1 ? j + 1 : ny - 1;
        const row = j * nx, rowm = jm * nx, rowp = jp * nx;
        for (let i = 0; i < nx; i++) {
          const im = i > 0 ? i - 1 : 0, ip = i < nx - 1 ? i + 1 : nx - 1;
          const k = row + i;
          const hc = h[k];
          const lap = h[row + im] + h[row + ip] + h[rowm + i] + h[rowp + i] - 4 * hc;
          let n = hc + (hc - p[k]) * damp[k] + c2 * lap;
          p[k] = n * 0.9992;
        }
      }
      const t = this.h; this.h = this.p; this.p = t;
      // 泡は消えていく＋少しにじむ
      const f = this.foam;
      for (let k = 0; k < f.length; k++) f[k] *= 0.982;
    }
    // なめらかなこぶを足す（amt: メートル、負ならくぼみ）
    disturb(x, y, r, amt) {
      const res = this.res, nx = this.nx, ny = this.ny;
      const cx = x * res - 0.5, cy = y * res - 0.5, rr = Math.max(1.2, r * res);
      const i0 = Math.max(0, Math.floor(cx - rr)), i1 = Math.min(nx - 1, Math.ceil(cx + rr));
      const j0 = Math.max(0, Math.floor(cy - rr)), j1 = Math.min(ny - 1, Math.ceil(cy + rr));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const d = Math.hypot(i - cx, j - cy) / rr;
        if (d >= 1) continue;
        this.h[j * nx + i] += amt * 0.5 * (1 + Math.cos(Math.PI * d));
      }
    }
    // 輪の形の波（お祝いの波紋など）
    ringWave(x, y, r, amt) {
      const res = this.res, nx = this.nx, ny = this.ny;
      const cx = x * res - 0.5, cy = y * res - 0.5, rr = r * res, w = 2.2;
      const i0 = Math.max(0, Math.floor(cx - rr - w)), i1 = Math.min(nx - 1, Math.ceil(cx + rr + w));
      const j0 = Math.max(0, Math.floor(cy - rr - w)), j1 = Math.min(ny - 1, Math.ceil(cy + rr + w));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const d = Math.abs(Math.hypot(i - cx, j - cy) - rr) / w;
        if (d >= 1) continue;
        this.h[j * nx + i] += amt * 0.5 * (1 + Math.cos(Math.PI * d));
      }
    }
    addFoam(x, y, r, amt) {
      const res = this.res, nx = this.nx, ny = this.ny;
      const cx = x * res - 0.5, cy = y * res - 0.5, rr = Math.max(1, r * res);
      const i0 = Math.max(0, Math.floor(cx - rr)), i1 = Math.min(nx - 1, Math.ceil(cx + rr));
      const j0 = Math.max(0, Math.floor(cy - rr)), j1 = Math.min(ny - 1, Math.ceil(cy + rr));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const d = Math.hypot(i - cx, j - cy) / rr;
        if (d >= 1) continue;
        const k = j * nx + i;
        this.foam[k] = Math.min(1, this.foam[k] + amt * (1 - d));
      }
    }
    _idx(x, y) {
      const i = U.clamp(Math.round(x * this.res - 0.5), 1, this.nx - 2);
      const j = U.clamp(Math.round(y * this.res - 0.5), 1, this.ny - 2);
      return j * this.nx + i;
    }
    height(x, y) { return this.h[this._idx(x, y)]; }
    grad(x, y, out) {
      const k = this._idx(x, y), nx = this.nx, h = this.h;
      out[0] = (h[k + 1] - h[k - 1]) * 0.5 * this.res;
      out[1] = (h[k + nx] - h[k - nx]) * 0.5 * this.res;
      return out;
    }
    encode() {
      const nx = this.nx, ny = this.ny, h = this.h, b = this.buf, f = this.foam, res = this.res;
      for (let j = 0; j < ny; j++) {
        const jm = j > 0 ? j - 1 : 0, jp = j < ny - 1 ? j + 1 : ny - 1;
        for (let i = 0; i < nx; i++) {
          const im = i > 0 ? i - 1 : 0, ip = i < nx - 1 ? i + 1 : nx - 1;
          const k = j * nx + i, o = k * 4;
          const sx = (h[j * nx + ip] - h[j * nx + im]) * 0.5 * res;
          const sy = (h[jp * nx + i] - h[jm * nx + i]) * 0.5 * res;
          b[o] = U.clamp(128 + h[k] * 4000, 0, 255);
          b[o + 1] = U.clamp(128 + sx * 300, 0, 255);
          b[o + 2] = U.clamp(128 + sy * 300, 0, 255);
          b[o + 3] = U.clamp(f[k] * 255, 0, 255);
        }
      }
      return b;
    }
  }

  // ---------------------------------------------------------------
  // デッキのぬれ（水がかかると濃くなり、日なたで乾いていく）
  // ---------------------------------------------------------------
  class WetMap {
    constructor(x0, y0, w, h, res) {
      this.x0 = x0; this.y0 = y0; this.w = w; this.h = h; this.res = res;
      this.nx = Math.round(w * res); this.ny = Math.round(h * res);
      this.v = new Float32Array(this.nx * this.ny);
      this.buf = new Uint8Array(this.nx * this.ny);
      this.dirty = true;
    }
    add(x, y, r, amt) {
      const res = this.res;
      const cx = (x - this.x0) * res - 0.5, cy = (y - this.y0) * res - 0.5, rr = Math.max(1, r * res);
      const i0 = Math.max(0, Math.floor(cx - rr)), i1 = Math.min(this.nx - 1, Math.ceil(cx + rr));
      const j0 = Math.max(0, Math.floor(cy - rr)), j1 = Math.min(this.ny - 1, Math.ceil(cy + rr));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const d = Math.hypot(i - cx, j - cy) / rr;
        if (d >= 1) continue;
        const k = j * this.nx + i;
        this.v[k] = Math.min(1, this.v[k] + amt * (1 - d * d));
      }
      this.dirty = true;
    }
    dry(dt) {
      const v = this.v, a = Math.exp(-dt / 26);
      let any = false;
      for (let k = 0; k < v.length; k++) { if (v[k] > 0.002) { v[k] *= a; any = true; } else v[k] = 0; }
      if (any) this.dirty = true;
    }
    encode() {
      for (let k = 0; k < this.v.length; k++) this.buf[k] = this.v[k] * 255;
      this.dirty = false;
      return this.buf;
    }
  }

  // ---------------------------------------------------------------
  // シェーダ：画面の1画素ごとに「デッキ／壁の水上部分／水面」を決め、
  // 水面なら屈折して床・壁を見る。床には太陽の光の網（コースティクス）と影。
  // ---------------------------------------------------------------
  const VS = 'attribute vec2 aP; void main(){ gl_Position = vec4(aP, 0.0, 1.0); }';
  const FS = `
precision highp float;
uniform vec2 uRes; uniform float uDpr; uniform vec2 uCam; uniform float uS; uniform float uTime;
uniform vec2 uPool; uniform float uDepth; uniform float uK; uniform float uZd;
uniform sampler2D uSim; uniform vec2 uSimTexel;
uniform sampler2D uWet; uniform vec4 uWetBox;
uniform vec4 uObj[16]; uniform vec4 uObjB[16]; uniform int uObjN;
uniform vec4 uWind; uniform vec2 uCloud; uniform float uCloudAmt; uniform vec3 uTree; uniform float uSunI;

const vec3 SUN = vec3(-0.2807, -0.4009, 0.8721);
const float ETA = 0.7519;

float hash(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
float vnoise(vec2 p){
  vec2 i = floor(p), f = fract(p); vec2 u = f*f*(3.0-2.0*f);
  float a = hash(i), b = hash(i+vec2(1.0,0.0)), c = hash(i+vec2(0.0,1.0)), d = hash(i+vec2(1.0,1.0));
  return mix(mix(a,b,u.x), mix(c,d,u.x), u.y);
}
#define TAU 6.28318530718
float caustic(vec2 uv, float time){
  vec2 p = mod(uv*TAU, TAU) - 250.0;
  vec2 i = p; float c = 1.0; float inten = 0.005;
  for (int n = 0; n < 4; n++) {
    float t = time * (1.0 - (3.5 / float(n+1)));
    i = p + vec2(cos(t - i.x) + sin(t + i.y), sin(t - i.y) + cos(t + i.x));
    c += 1.0/length(vec2(p.x / (sin(i.x+t)/inten), p.y / (cos(i.y+t)/inten)));
  }
  c /= 4.0; c = 1.17 - pow(c, 1.4);
  return pow(abs(c), 8.0);
}
float cloudAt(vec2 X){
  vec2 q = X*0.055 + uCloud;
  float n = vnoise(q)*0.6 + vnoise(q*2.3+3.1)*0.3 + vnoise(q*5.3+7.7)*0.1;
  return smoothstep(0.50, 0.74, n) * uCloudAmt;
}
float treeAt(vec2 X){
  vec2 d = X - uTree.xy; float r = length(d);
  float canopy = 1.0 - smoothstep(2.2, 4.0, r + (vnoise(X*0.9)-0.5)*1.4);
  if (canopy <= 0.0) return 0.0;
  vec2 sw = vec2(sin(uTime*0.9 + X.y*0.7), cos(uTime*0.75 + X.x*0.6)) * (0.05 + 0.16*uTree.z);
  vec2 q = X*3.0 + sw*3.0;
  float l = vnoise(q)*0.6 + vnoise(q*2.2 + 5.0)*0.4;
  return canopy * smoothstep(0.40, 0.58, l);
}
// 小さなさざ波（傾きを返す）
vec2 ripples(vec2 p, float t, float gust){
  vec2 g = vec2(0.0);
  vec2 wd = normalize(vec2(0.8, 0.35) + uWind.xy*uWind.z*2.0);
  vec2 wn = vec2(-wd.y, wd.x);
  vec2 d1 = wd, d2 = normalize(wd + wn*0.7), d3 = normalize(wd - wn*0.9), d4 = normalize(wn + wd*0.3), d5 = normalize(-wn + wd*0.5);
  g += d1 * cos(dot(p, d1)*7.0  - t*8.3)  * 0.016;
  g += d2 * cos(dot(p, d2)*12.0 - t*10.8) * 0.016;
  g += d3 * cos(dot(p, d3)*19.0 - t*13.6) * 0.014;
  g += d4 * cos(dot(p, d4)*31.0 - t*17.4) * 0.012;
  g += d5 * cos(dot(p, d5)*47.0 - t*21.5) * 0.010;
  vec2 d6 = normalize(wd*0.2 + wn), d7 = normalize(wd - wn*0.2);
  g += d6 * cos(dot(p, d6)*73.0 - t*26.0) * 0.008;
  g += d7 * cos(dot(p, d7)*97.0 + t*30.5) * 0.007;
  g *= 1.0 + gust*2.0;
  return g;
}
vec3 floorAlbedo(vec2 p, float pxm){
  float ts = 0.125;
  vec2 q = p/ts; vec2 id = floor(q); vec2 f = fract(q);
  float h = hash(id);
  vec3 base = vec3(0.60, 0.83, 0.91) * (0.95 + 0.09*h);
  base.g += (hash(id+7.0)-0.5)*0.025;
  // 青い線（コースの目じるし）
  float ly1 = abs(p.y - uPool.y*0.333), ly2 = abs(p.y - uPool.y*0.667);
  float inx = step(1.0, p.x) * step(p.x, uPool.x - 1.0);
  float tb = step(abs(p.x - 1.0), 0.5) + step(abs(p.x - uPool.x + 1.0), 0.5);
  float line = max(step(min(ly1, ly2), 0.125) * inx, step(min(ly1, ly2), 0.75) * step(abs(abs(p.x - uPool.x*0.5) - (uPool.x*0.5 - 1.0)), 0.125));
  base = mix(base, vec3(0.10, 0.27, 0.58) * (0.94 + 0.1*h), line);
  vec2 e = min(f, 1.0 - f) * ts;
  float aa = max(pxm*1.2, 0.002);
  float gr = smoothstep(0.003, 0.003 + aa, min(e.x, e.y));
  return mix(vec3(0.76, 0.89, 0.93), base, gr);
}
vec3 wallAlbedo(float u, float d, float pxm){
  float ts = 0.125;
  vec2 q = vec2(u, d)/ts; vec2 id = floor(q); vec2 f = fract(q);
  float h = hash(id + 31.0);
  vec3 base = vec3(0.62, 0.84, 0.92) * (0.95 + 0.08*h);
  if (d < 0.15) base = vec3(0.12, 0.33, 0.62) * (0.94 + 0.1*h);
  vec2 e = min(f, 1.0 - f) * ts;
  float gr = smoothstep(0.003, 0.003 + max(pxm*1.2, 0.002), min(e.x, e.y));
  return mix(vec3(0.83, 0.91, 0.93), base, gr);
}
vec3 skyCol(vec3 R){ return mix(vec3(0.80, 0.90, 0.98), vec3(0.36, 0.62, 0.93), clamp(R.z, 0.0, 1.0)); }

// 水中の点（水平位置 X、深さ d）に届く日ざしの強さ
float sunlightAt(vec2 X, float d, out vec2 Pl){
  vec3 Ld = refract(-SUN, vec3(0.0, 0.0, 1.0), ETA);
  Pl = X - Ld.xy * (d / -Ld.z);
  float sh = 0.0;
  // 北と西の壁（＋ふちの石）が影を落とす
  float mx = uZd * (-SUN.x) / SUN.z, my = uZd * (-SUN.y) / SUN.z;
  sh = max(sh, 1.0 - smoothstep(mx - 0.03, mx + 0.05, Pl.x));
  sh = max(sh, 1.0 - smoothstep(my - 0.03, my + 0.05, Pl.y));
  sh = max(sh, smoothstep(uPool.x - 0.04, uPool.x + 0.02, Pl.x));
  sh = max(sh, smoothstep(uPool.y - 0.04, uPool.y + 0.02, Pl.y));
  for (int i = 0; i < 16; i++) {
    if (i >= uObjN) break;
    vec4 o = uObj[i]; vec4 b = uObjB[i];
    vec2 dd = Pl - o.xy;
    float r = length(dd);
    float soft = b.y + d*0.07;
    if (r > o.z + soft) continue;
    float a = 1.0 - smoothstep(o.z - soft, o.z + soft, r);
    if (o.w > 0.0) a *= smoothstep(o.w - soft, o.w + soft, r);
    sh = max(sh, a * b.x);
  }
  float lit = (1.0 - sh) * (1.0 - cloudAt(Pl)*0.45) * (1.0 - treeAt(Pl)*0.55);
  return lit * uSunI;
}
float dynCaustic(vec2 Pl){
  vec2 uv = Pl / uPool;
  vec2 e1 = vec2(uSimTexel.x, 0.0), e2 = vec2(0.0, uSimTexel.y);
  float cx = texture2D(uSim, uv + e1).g - texture2D(uSim, uv - e1).g;
  float cy = texture2D(uSim, uv + e2).b - texture2D(uSim, uv - e2).b;
  float dxm = uPool.x * uSimTexel.x;
  float curv = (cx + cy) * (255.0/300.0) / (2.0*dxm);
  return clamp(-curv * uDepth * 0.38, -0.30, 1.4);
}

vec3 deckColor(vec2 Wd, float pxm){
  vec2 q = max(vec2(-Wd.x, -Wd.y), vec2(Wd.x - uPool.x, Wd.y - uPool.y));
  float e = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
  vec3 col;
  float aa = max(pxm*1.2, 0.002);
  if (e < 0.30) {
    // ふち石（クリーム色、角が丸い）
    float along = (abs(q.x) > abs(q.y)) ? Wd.y : Wd.x;
    if (q.y > q.x) along = Wd.x; else along = Wd.y;
    float j = abs(fract(along/0.5 + 0.5) - 0.5)*0.5;
    col = vec3(0.94, 0.92, 0.87) * (0.97 + 0.04*hash(floor(Wd*40.0)));
    col *= mix(0.80, 1.0, smoothstep(0.0, aa + 0.003, j));
    float nose = 1.0 - smoothstep(0.0, 0.06, e);
    float northOrWest = (q.y > q.x) ? step(Wd.y, uPool.y*0.5) : step(Wd.x, uPool.x*0.5);
    col *= 1.0 - nose * mix(0.10, 0.32, northOrWest);
    col *= mix(0.86, 1.0, smoothstep(0.28, 0.30 - aa, e) * 0.0 + smoothstep(0.30, 0.29 - aa, e));
  } else {
    // デッキのタイル
    vec2 tq = (Wd + vec2(0.3)) / 0.45; vec2 id = floor(tq); vec2 f = fract(tq);
    float h = hash(id + 3.0);
    col = vec3(0.84, 0.82, 0.77) * (0.95 + 0.07*h);
    col *= 0.95 + 0.07*hash(floor(Wd*70.0));
    vec2 ee = min(f, 1.0 - f) * 0.45;
    col *= mix(0.80, 1.0, smoothstep(0.002, 0.002 + aa, min(ee.x, ee.y)));
  }
  // ぬれ
  vec2 wuv = (Wd - uWetBox.xy) / uWetBox.zw;
  float wet = texture2D(uWet, wuv).r;
  col *= 1.0 - 0.40*wet;
  float lit = (1.0 - cloudAt(Wd)*0.40) * (1.0 - treeAt(Wd)*0.55) * uSunI;
  col *= 0.55 + 0.52*lit;
  col += wet * 0.05 * lit;
  return col;
}

void main(){
  vec2 css = uRes / uDpr;
  vec2 px = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y) / uDpr;
  vec2 W = uCam + (px - css*0.5) / uS;
  float pxm = 1.0 / (uS * uDpr);
  vec2 Wd = W + vec2(0.0, uZd * uK);
  bool inside = Wd.x > 0.0 && Wd.x < uPool.x && Wd.y > 0.0 && Wd.y < uPool.y;
  vec3 col;
  if (!inside) {
    col = deckColor(Wd, pxm);
  } else if (W.y < 0.0) {
    // 北のふち石の立ち上がり（水面より上）
    float z = -W.y / uK;
    col = vec3(0.94, 0.92, 0.87) * 0.62;
    col *= mix(0.80, 1.0, smoothstep(0.0, 0.03, z));
    col = mix(col, vec3(0.55, 0.66, 0.68), (1.0 - smoothstep(0.0, 0.02, z))*0.5);
  } else {
    vec2 P = W;
    vec2 uv = P / uPool;
    vec4 s = texture2D(uSim, uv);
    vec2 slope = (s.gb - 0.5) * (255.0/300.0);
    float foam = s.a;
    // 突風のときの「ねこの足あと」（水面がざわつく帯）
    float gust = 0.0;
    if (uWind.z > 0.0) {
      vec2 wq = P*0.45 - uWind.xy*uWind.w*0.45;
      gust = uWind.z * smoothstep(0.45, 0.8, vnoise(wq) * 0.7 + vnoise(wq*2.7)*0.3);
    }
    vec2 mr = ripples(P, uTime, gust);
    vec3 N = normalize(vec3(-(slope + mr), 1.0));
    vec3 V = normalize(vec3(0.0, uK, 1.0));
    vec3 I = -V;
    vec3 T = refract(I, N, ETA);
    float tf = uDepth / -T.z;
    vec2 F = P + T.xy * tf;
    float tw = 1e6; int wall = 0;
    if (F.y < 0.0 && T.y < 0.0) { float t0 = P.y / -T.y; if (t0 < tw) { tw = t0; wall = 1; } }
    if (F.x < 0.0 && T.x < 0.0) { float t1 = P.x / -T.x; if (t1 < tw) { tw = t1; wall = 2; } }
    if (F.x > uPool.x && T.x > 0.0) { float t2 = (uPool.x - P.x) / T.x; if (t2 < tw) { tw = t2; wall = 3; } }
    if (F.y > uPool.y && T.y > 0.0) { float t3 = (uPool.y - P.y) / T.y; if (t3 < tw) { tw = t3; wall = 4; } }
    vec3 alb; float path; float light;
    if (wall == 0) {
      alb = floorAlbedo(F, pxm);
      vec2 Pl;
      float sl = sunlightAt(F, uDepth, Pl);
      float c = caustic(F*0.42 + vec2(0.13, 0.7), uTime*0.55) * 0.65 + caustic(F*vec2(0.31, 0.29) + vec2(4.1, 2.3), uTime*0.42) * 0.45;
      c *= 1.0 + gust*0.5;
      float dc = dynCaustic(Pl);
      light = 0.40 + sl * (0.55 + 0.95*c + 0.85*dc);
      path = tf + uDepth*1.2;
    } else {
      vec3 Q = vec3(P, 0.0) + T * tw;
      float d = -Q.z;
      float u = (wall == 1 || wall == 4) ? Q.x : Q.y;
      alb = wallAlbedo(u, d, pxm);
      vec2 Pl;
      float sl = sunlightAt(Q.xy, d, Pl);
      float c = caustic(vec2(u, d)*0.5 + vec2(1.7, 0.2), uTime*0.5);
      light = 0.66 + sl * (0.16 + 0.32*c) * smoothstep(0.0, 0.25, d);
      path = tw + d*1.2;
    }
    vec3 Tr = exp(-vec3(0.34, 0.085, 0.06) * path);
    vec3 scat = vec3(0.10, 0.44, 0.58) * (1.0 - exp(-path*0.45)) * (0.55 + 0.45*uSunI);
    vec3 under = alb * light * Tr + scat * 0.6;
    float cosT = max(dot(N, V), 0.0);
    float fres = 0.02 + 0.98 * pow(1.0 - cosT, 5.0);
    vec3 R = reflect(I, N);
    float surfSun = (1.0 - cloudAt(P)*0.7) * (1.0 - treeAt(P)*0.85) * uSunI;
    col = mix(under, skyCol(R), clamp(fres*2.2, 0.0, 1.0));
    vec3 H0 = normalize(SUN + V);
    vec3 H = normalize(vec3(H0.xy * 0.62, H0.z));
    // きらめきは細かいさざ波だけで決める（大きな波は形を、小さな波は光を）
    vec3 Ng = normalize(vec3(-(slope*0.45 + mr*1.15), 1.0));
    float nh = max(dot(Ng, H), 0.0);
    float spec = pow(nh, 4200.0) * 6.0 + pow(nh, 300.0) * 0.06;
    col += spec * surfSun * vec3(1.0, 0.97, 0.88);
    // 泡
    if (foam > 0.01) {
      float b = vnoise(P*34.0 + uTime*0.6) * 0.6 + vnoise(P*80.0 - uTime*0.4) * 0.4;
      float fm = smoothstep(0.15, 0.6, foam * (0.55 + b));
      col = mix(col, vec3(0.95, 0.98, 1.0) * (0.85 + 0.2*surfSun), fm * 0.85);
    }
    // 水ぎわのうす影（ふち石のすぐ内側）
    float edgeD = min(min(P.x, uPool.x - P.x), min(P.y, uPool.y - P.y));
    col *= 0.90 + 0.10*smoothstep(0.0, 0.05, edgeD);
  }
  // ほんのりトーン
  col = pow(col, vec3(0.97));
  gl_FragColor = vec4(col, 1.0);
}`;

  class WaterGL {
    constructor(canvas, sim, wet) {
      this.canvas = canvas; this.sim = sim; this.wet = wet;
      const gl = canvas.getContext('webgl', { alpha: false, antialias: false, depth: false, stencil: false, premultipliedAlpha: false, powerPreference: 'high-performance' });
      if (!gl) throw new Error('no webgl');
      this.gl = gl;
      const sh = (type, src) => {
        const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
        return s;
      };
      const pr = gl.createProgram();
      gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS));
      gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS));
      gl.linkProgram(pr);
      if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr));
      this.pr = pr;
      gl.useProgram(pr);
      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      const loc = gl.getAttribLocation(pr, 'aP');
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
      this.u = {};
      ['uRes', 'uDpr', 'uCam', 'uS', 'uTime', 'uPool', 'uDepth', 'uK', 'uZd', 'uSim', 'uSimTexel', 'uWet', 'uWetBox',
        'uObj', 'uObjB', 'uObjN', 'uWind', 'uCloud', 'uCloudAmt', 'uTree', 'uSunI'].forEach(n => {
        this.u[n] = gl.getUniformLocation(pr, n.startsWith('uObj') && n !== 'uObjN' ? n + '[0]' : n);
      });
      const mkTex = () => {
        const t = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, t);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        return t;
      };
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      this.simTex = mkTex();
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, sim.nx, sim.ny, 0, gl.RGBA, gl.UNSIGNED_BYTE, sim.encode());
      this.wetTex = mkTex();
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, wet.nx, wet.ny, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, wet.encode());
      this.objA = new Float32Array(64); this.objB = new Float32Array(64);
    }
    render(p) {
      const gl = this.gl, u = this.u, c = this.canvas;
      gl.viewport(0, 0, c.width, c.height);
      gl.useProgram(this.pr);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.simTex);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, this.sim.nx, this.sim.ny, gl.RGBA, gl.UNSIGNED_BYTE, this.sim.encode());
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, this.wetTex);
      if (this.wet.dirty) gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, this.wet.nx, this.wet.ny, gl.LUMINANCE, gl.UNSIGNED_BYTE, this.wet.encode());
      gl.uniform1i(u.uSim, 0); gl.uniform1i(u.uWet, 1);
      gl.uniform2f(u.uRes, c.width, c.height);
      gl.uniform1f(u.uDpr, c.width / p.cssW);
      gl.uniform2f(u.uCam, p.cam.x, p.cam.y);
      gl.uniform1f(u.uS, p.cam.S);
      gl.uniform1f(u.uTime, p.time);
      gl.uniform2f(u.uPool, p.PW, p.PH);
      gl.uniform1f(u.uDepth, p.D);
      gl.uniform1f(u.uK, p.K);
      gl.uniform1f(u.uZd, p.ZD);
      gl.uniform2f(u.uSimTexel, 1 / this.sim.nx, 1 / this.sim.ny);
      const w = this.wet;
      gl.uniform4f(u.uWetBox, w.x0, w.y0, w.w, w.h);
      const n = Math.min(16, p.objs.length);
      for (let i = 0; i < n; i++) {
        const o = p.objs[i];
        this.objA[i * 4] = o.x; this.objA[i * 4 + 1] = o.y; this.objA[i * 4 + 2] = o.r; this.objA[i * 4 + 3] = o.rin;
        this.objB[i * 4] = o.op; this.objB[i * 4 + 1] = o.soft; this.objB[i * 4 + 2] = 0; this.objB[i * 4 + 3] = 0;
      }
      gl.uniform4fv(u.uObj, this.objA);
      gl.uniform4fv(u.uObjB, this.objB);
      gl.uniform1i(u.uObjN, n);
      gl.uniform4f(u.uWind, p.wind.x, p.wind.y, p.wind.a, p.wind.travel);
      gl.uniform2f(u.uCloud, p.cloud.x, p.cloud.y);
      gl.uniform1f(u.uCloudAmt, p.cloud.amt);
      gl.uniform3f(u.uTree, p.tree.x, p.tree.y, p.tree.sway);
      gl.uniform1f(u.uSunI, p.sunI);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
  }

  // WebGL が使えないときの簡単な絵（文字は出さない）
  class Water2D {
    constructor(canvas) { this.canvas = canvas; this.ctx = canvas.getContext('2d'); }
    render(p) {
      const ctx = this.ctx, c = this.canvas, dpr = c.width / p.cssW, S = p.cam.S;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = '#d6d1c4'; ctx.fillRect(0, 0, c.width, c.height);
      const sx = (x) => ((x - p.cam.x) * S + p.cssW / 2) * dpr;
      const sy = (y) => ((y - p.cam.y) * S + p.cssH / 2) * dpr;
      ctx.fillStyle = '#f0ece2';
      ctx.fillRect(sx(-0.3), sy(-0.3), (p.PW + 0.6) * S * dpr, (p.PH + 0.6) * S * dpr);
      const g = ctx.createLinearGradient(0, sy(0), 0, sy(p.PH));
      g.addColorStop(0, '#5fc3dd'); g.addColorStop(1, '#79d3e6');
      ctx.fillStyle = g;
      ctx.fillRect(sx(0), sy(0), p.PW * S * dpr, p.PH * S * dpr);
      ctx.globalAlpha = 0.25; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2 * dpr;
      for (let i = 0; i < 40; i++) {
        const x = (i * 1.37 + p.time * 0.2) % p.PW, y = (i * 2.11) % p.PH;
        ctx.beginPath(); ctx.ellipse(sx(x), sy(y), 0.3 * S * dpr, 0.08 * S * dpr, 0.3, 0, 6.28); ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
  }

  A.WaterSim = WaterSim;
  A.WetMap = WetMap;
  A.WaterGL = WaterGL;
  A.Water2D = Water2D;
})(window.A02);
