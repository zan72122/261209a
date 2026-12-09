'use strict';
// WebGL：プール・水・空・まわりの景色を1枚のシェーダーで描く
(function () {
  const A15 = window.A15;
  const P = A15.POOL, R = A15.RIP;
  const f = (v) => (Number.isInteger(v) ? v.toFixed(1) : String(v));

  const wavesGLSL = A15.WAVES.map(
    (w) => `wave(p, vec2(${f(w[0])}, ${f(w[1])}), ${f(w[2])}, ${f(w[3])}, ${f(w[4])}, r);`
  ).join('\n  ');

  const VS = 'attribute vec2 aPos; void main(){ gl_Position = vec4(aPos, 0.0, 1.0); }';

  const FS = `
precision highp float;
uniform vec2 uRes;
uniform float uTime;
uniform vec3 uCamPos;
uniform vec3 uCamF;
uniform vec3 uCamR;
uniform vec3 uCamU;
uniform float uFocal;
uniform float uSun;
uniform float uBow;
uniform vec3 uSunDir;
uniform vec4 uRing[2];
uniform vec4 uRip[${R.N}];

const float PX = ${f(P.X)};
const float PZ0 = ${f(P.Z0)};
const float PZ1 = ${f(P.Z1)};
const float DEPTH = ${f(P.DEPTH)};
const float DECK = ${f(P.DECK)};
const float FX = ${f(P.FX)};
const float FZ0 = ${f(P.FZ0)};
const float FZ1 = ${f(P.FZ1)};
const float FH = ${f(P.FH)};

// Hash without Sine (Dave Hoskins, MIT)
float hash1(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
vec2 hash22(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.xx + p3.yz) * p3.zy); }

float vnoise(vec2 p){
  vec2 i = floor(p); vec2 u = fract(p); u = u * u * (3.0 - 2.0 * u);
  float a = hash1(i), b = hash1(i + vec2(1.0, 0.0)), c = hash1(i + vec2(0.0, 1.0)), d = hash1(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}
float fbm(vec2 p){ float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++){ s += a * vnoise(p); p = p * 2.03 + vec2(1.7, 9.2); a *= 0.5; } return s; }
float fbm3(vec2 p){ float s = 0.0, a = 0.5; for (int i = 0; i < 3; i++){ s += a * vnoise(p); p = p * 2.03 + vec2(1.7, 9.2); a *= 0.5; } return s; }

vec3 SUNCOL(){ return vec3(1.55, 1.44, 1.25); }
vec3 AMB(){ return mix(vec3(0.70, 0.73, 0.77), vec3(0.52, 0.60, 0.72), uSun); }

// ---------- 水面 ----------
void wave(vec2 p, vec2 d, float k, float w, float a, inout vec3 r){
  float ph = dot(p, d) * k + uTime * w;
  r.x += a * sin(ph);
  r.yz += a * k * cos(ph) * d;
}
vec3 waterHG(vec2 p){
  vec3 r = vec3(0.0);
  ${wavesGLSL}
  for (int i = 0; i < ${R.N}; i++){
    vec4 q = uRip[i];
    float age = uTime - q.z;
    if (q.w <= 0.0 || age < 0.0 || age > ${f(R.life)}) continue;
    vec2 dv = p - q.xy;
    float d = length(dv) + 1e-4;
    float front = ${f(R.front0)} + ${f(R.speed)} * age;
    float x = d - front;
    float env = exp(-x * x * ${f(R.w)} - age * ${f(R.decay)}) / (1.0 + ${f(R.spread)} * front);
    float s = sin(x * ${f(R.k)});
    float c = cos(x * ${f(R.k)});
    r.x += q.w * env * s;
    r.yz += q.w * env * (${f(R.k)} * c - ${f(2 * R.w)} * x * s) * dv / d;
  }
  return r;
}

// ---------- 光のゆらめき（コースティクス） ----------
float cellEdge(vec2 p, float t){
  vec2 i = floor(p), fr = fract(p);
  float d1 = 9.0, d2 = 9.0;
  for (int y = -1; y <= 1; y++)
  for (int x = -1; x <= 1; x++){
    vec2 g = vec2(float(x), float(y));
    vec2 o = hash22(i + g);
    o = 0.5 + 0.42 * sin(t * (0.6 + 0.5 * o) + 6.2831 * o);
    vec2 rr = g + o - fr;
    float d = dot(rr, rr);
    if (d < d1){ d2 = d1; d1 = d; } else if (d < d2){ d2 = d; }
  }
  return sqrt(d2) - sqrt(d1);
}
float caustic(vec2 p, float t){
  vec2 w = vec2(vnoise(p * 0.9 + t * 0.15), vnoise(p * 0.9 + 7.3 - t * 0.13));
  p += (w - 0.5) * 0.8;
  float a = cellEdge(p * 3.4, t * 1.2);
  float b = cellEdge(p * 4.6 + 2.7, t * 1.5 + 1.3);
  float c = exp(-a * 7.0) * 0.7 + exp(-b * 8.0) * 0.55;
  return c * c;
}

// ---------- 浮き輪と子どもの影 ----------
float segDist(vec2 p, vec2 a, vec2 b){ vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0); return length(pa - ba * h); }
float occl(vec2 q, float blur){
  float o = 0.0;
  vec2 off = -uSunDir.xz / max(uSunDir.y, 0.1);
  for (int i = 0; i < 2; i++){
    vec4 g = uRing[i];
    float d = length(q - g.xy);
    float rin = g.z - g.w * 2.0;
    float ring = smoothstep(g.z + blur, g.z - blur, d) * smoothstep(rin - blur, rin + blur, d);
    vec2 head = g.xy + off * 0.42;
    float body = smoothstep(0.14 + blur, 0.11 - blur * 0.5, segDist(q, g.xy, g.xy + off * 0.30));
    float hd = smoothstep(0.115 + blur, 0.085 - blur * 0.5, length(q - head));
    o = max(o, max(ring * 0.92, max(body * 0.85, hd * 0.88)));
  }
  return o;
}
float softUnder(vec2 p){
  float o = 0.0;
  for (int i = 0; i < 2; i++){ vec2 d = p - uRing[i].xy; o = max(o, exp(-dot(d, d) / 0.30)); }
  return o;
}

vec3 underLight(vec3 h, vec3 n, float foot){
  vec3 sd = refract(-uSunDir, vec3(0.0, 1.0, 0.0), 1.0 / 1.333);
  float up = -h.y / max(-sd.y, 0.2);
  vec2 q = h.xz - sd.xz * up;
  float c = caustic(q, uTime);
  c = mix(c, 0.14, smoothstep(0.008, 0.03, foot));
  float blur = 0.015 + 0.05 * (-h.y);
  float sh = 1.0 - occl(q, blur);
  float ndl = max(dot(n, -sd), 0.0);
  float ao = 1.0 - 0.34 * softUnder(h.xz) * (1.0 - 0.6 * uSun);
  vec3 amb = AMB() * ao * (1.0 + 0.10 * c * (1.0 - uSun));
  vec3 sunL = SUNCOL() * (uSun * ndl * sh) * (0.30 + 2.3 * c);
  return amb + sunL;
}

// ---------- プールの底と壁 ----------
float band(float v, float c, float hw, float aa){ return 1.0 - smoothstep(hw - aa, hw + aa, abs(v - c)); }

vec3 floorAlb(vec2 p, float foot){
  vec3 base = vec3(0.64, 0.84, 0.90) * (0.94 + 0.08 * vnoise(p * 1.7));
  float aa = clamp(foot * 5.0, 0.0, 1.0);
  vec2 g = abs(fract(p / 0.25) - 0.5);
  float grout = smoothstep(0.44, 0.49, max(g.x, g.y));
  base *= 1.0 - 0.10 * grout * (1.0 - aa);
  float e = 0.01 + foot;
  float lane = 0.0;
  for (int i = -1; i <= 1; i++){
    float cx = float(i) * 2.3;
    float inz = smoothstep(1.5 - e, 1.5 + e, p.y) * smoothstep(PZ1 - 1.5 + e, PZ1 - 1.5 - e, p.y);
    float line = band(p.x, cx, 0.125, e) * inz;
    float tz = band(p.y, 1.625, 0.125, e) + band(p.y, PZ1 - 1.625, 0.125, e);
    float tbar = band(p.x, cx, 0.5, e) * tz;
    lane = max(lane, max(line, tbar));
  }
  return mix(base, vec3(0.09, 0.19, 0.44), lane);
}

vec3 wallAlb(float u, float y, float foot, float isEnd, float xw){
  vec3 base = vec3(0.68, 0.86, 0.91);
  vec2 g = abs(fract(vec2(u, y) / 0.125) - 0.5);
  float grout = smoothstep(0.42, 0.49, max(g.x, g.y));
  base *= 1.0 - 0.10 * grout * (1.0 - clamp(foot * 10.0, 0.0, 1.0));
  float e = 0.01 + foot;
  float top = smoothstep(-0.16 - e, -0.16 + e, y);
  base = mix(base, vec3(0.14, 0.34, 0.62), top);
  float vline = band(xw, 0.0, 0.125, e) * (1.0 - top) * isEnd;
  float crs = band(xw, 0.0, 0.25, e) * band(y, -0.36, 0.06, e) * isEnd;
  return mix(base, vec3(0.09, 0.19, 0.44), max(vline, crs));
}

vec3 traceUnder(vec3 p, vec3 d, float foot0, out float dist){
  float tF = (-DEPTH - p.y) / d.y;
  float tx = d.x > 0.0 ? (PX - p.x) / d.x : (-PX - p.x) / d.x;
  float tz = d.z > 0.0 ? (PZ1 - p.z) / d.z : (PZ0 - p.z) / d.z;
  float t = min(tF, min(tx, tz));
  vec3 h = p + d * t;
  dist = t;
  float foot = foot0 + t / uFocal;
  vec3 alb; vec3 n;
  if (t == tF){
    alb = floorAlb(h.xz, foot); n = vec3(0.0, 1.0, 0.0);
  } else if (t == tx){
    alb = wallAlb(h.z, h.y, foot, 0.0, 0.0); n = vec3(-sign(d.x), 0.0, 0.0);
  } else {
    float xw = min(abs(h.x), abs(abs(h.x) - 2.3));
    alb = wallAlb(h.x, h.y, foot, 1.0, xw); n = vec3(0.0, 0.0, -sign(d.z));
  }
  vec3 c = alb * underLight(h, n, foot);
  vec3 ext = exp(-t * vec3(0.40, 0.10, 0.07));
  vec3 scat = mix(vec3(0.20, 0.38, 0.42), vec3(0.14, 0.50, 0.62), uSun);
  return c * ext + scat * (1.0 - exp(-t * 0.28));
}

// ---------- 空・虹・木・フェンス ----------
vec3 rainbow(vec3 rd){
  float a = degrees(acos(clamp(dot(rd, -uSunDir), -1.0, 1.0)));
  float x = (a - 40.5) / 1.9;
  float w = smoothstep(-0.2, 0.12, x) * smoothstep(1.2, 0.88, x);
  float h = 0.78 * (1.0 - clamp(x, 0.0, 1.0));
  vec3 c = clamp(vec3(abs(h * 6.0 - 3.0) - 1.0, 2.0 - abs(h * 6.0 - 2.0), 2.0 - abs(h * 6.0 - 4.0)), 0.0, 1.0);
  float x2 = (a - 50.5) / 3.0;
  float w2 = smoothstep(-0.2, 0.12, x2) * smoothstep(1.2, 0.88, x2);
  float h2 = 0.78 * clamp(x2, 0.0, 1.0);
  vec3 c2 = clamp(vec3(abs(h2 * 6.0 - 3.0) - 1.0, 2.0 - abs(h2 * 6.0 - 2.0), 2.0 - abs(h2 * 6.0 - 4.0)), 0.0, 1.0);
  float inside = smoothstep(40.5, 30.0, a) * 0.05;
  float up = smoothstep(0.0, 0.08, rd.y);
  return (c * w * 0.42 + c2 * w2 * 0.06 + vec3(inside)) * up;
}

vec3 sky(vec3 rd, out float cl){
  float e = clamp(rd.y, 0.0, 1.0);
  vec3 sunny = mix(vec3(0.68, 0.83, 0.95), vec3(0.22, 0.50, 0.90), pow(e, 0.55));
  vec3 over = mix(vec3(0.80, 0.82, 0.85), vec3(0.62, 0.66, 0.72), pow(e, 0.7));
  vec2 uv = rd.xz / (max(rd.y, 0.0) + 0.10);
  vec2 wind = vec2(uTime * 0.012, uTime * 0.004);
  float n = fbm(uv * 0.55 + wind);
  float n2 = fbm(uv * 1.5 - wind * 1.7 + 3.0);
  float dens = n * 0.8 + n2 * 0.3;
  float th = mix(0.26, 0.62, uSun);
  cl = smoothstep(th - 0.10, th + 0.10, dens);
  vec3 cOver = mix(vec3(0.66, 0.68, 0.72), vec3(0.85, 0.86, 0.88), n2);
  vec3 cSun = mix(vec3(0.78, 0.82, 0.90), vec3(1.06, 1.05, 1.02), smoothstep(0.35, 0.75, n2));
  vec3 col = mix(mix(over, sunny, uSun), mix(cOver, cSun, uSun), cl * mix(0.97, 0.9, uSun));
  col = mix(col, mix(vec3(0.80, 0.82, 0.84), vec3(0.86, 0.91, 0.96), uSun), exp(-e * 10.0) * 0.45);
  return col;
}

vec3 far(vec3 ro, vec3 rd){
  vec2 c = vec2(0.0, 4.5);
  float Rr = 24.0;
  vec2 oc = ro.xz - c;
  float a = max(dot(rd.xz, rd.xz), 1e-5);
  float b = dot(oc, rd.xz);
  float cc = dot(oc, oc) - Rr * Rr;
  float t = (-b + sqrt(max(b * b - a * cc, 0.0))) / a;
  vec3 hp = ro + rd * t;
  float az = atan(hp.x - c.x, hp.z - c.y);
  float c1 = fract(az * 5.0 + 0.7 * vnoise(vec2(az * 3.0, 1.0)));
  float c2 = fract(az * 13.0 + 0.5 * vnoise(vec2(az * 7.0, 2.0)));
  float crown = sqrt(max(0.0, 1.0 - (2.0 * c1 - 1.0) * (2.0 * c1 - 1.0)));
  float crown2 = sqrt(max(0.0, 1.0 - (2.0 * c2 - 1.0) * (2.0 * c2 - 1.0)));
  float ht = 2.6 + 2.2 * fbm3(vec2(az * 2.2, 0.5)) + 1.3 * crown * (0.5 + vnoise(vec2(az * 4.0, 4.0))) + 0.5 * crown2 + 0.2 * vnoise(vec2(az * 80.0, 5.0));
  float cl;
  vec3 s = sky(rd, cl);
  vec3 bow = rainbow(rd) * uBow;
  float foot = t / uFocal;
  float tr = smoothstep(ht + foot * 1.5, ht - foot * 1.5, hp.y);
  vec3 col = s + bow * (1.0 - cl * 0.85);
  if (tr > 0.0){
    float leaf = fbm3(vec2(az * 70.0, hp.y * 3.0)) * 0.8 + 0.25 * crown2;
    vec3 g = mix(vec3(0.07, 0.16, 0.08), vec3(0.22, 0.38, 0.14), leaf);
    g *= 0.85 + 0.35 * smoothstep(ht - 3.0, ht, hp.y);
    g *= mix(0.82, 1.3, uSun);
    g = mix(g, mix(vec3(0.72, 0.75, 0.78), vec3(0.66, 0.78, 0.9), uSun), 0.2);
    float gr = smoothstep(0.45, 0.3, hp.y);
    g = mix(g, mix(vec3(0.30, 0.40, 0.22), vec3(0.42, 0.58, 0.24), uSun), gr);
    col = mix(col, g + bow * 0.35, tr);
  }
  return col;
}

vec3 bg(vec3 ro, vec3 rd){
  vec3 col = far(ro, rd);
  float tx = rd.x > 0.0 ? (FX - ro.x) / rd.x : (-FX - ro.x) / rd.x;
  float tz = rd.z > 0.0 ? (FZ1 - ro.z) / rd.z : (FZ0 - ro.z) / rd.z;
  float t = min(tx, tz);
  vec3 h = ro + rd * t;
  if (h.y < FH && h.y > DECK - 0.05){
    float u = (tx < tz) ? h.z : h.x;
    float foot = t / uFocal;
    vec2 m = vec2(u + h.y, u - h.y) / 0.06;
    vec2 mg = abs(fract(m) - 0.5);
    float wire = smoothstep(0.40, 0.48, max(mg.x, mg.y));
    wire = mix(wire, 0.3, clamp(foot * 45.0, 0.0, 1.0));
    float lit = mix(0.75, 1.15, uSun);
    col = mix(col, vec3(0.18, 0.38, 0.27) * lit, wire * 0.85);
    float post = 1.0 - smoothstep(0.035, 0.035 + foot * 1.5, abs(fract(u / 2.5 + 0.5) - 0.5) * 2.5);
    float rail = 1.0 - smoothstep(0.03, 0.03 + foot * 1.5, abs(h.y - (FH - 0.03)));
    col = mix(col, vec3(0.26, 0.42, 0.33) * lit, max(post, rail));
    if (h.y < DECK + 0.22) col = vec3(0.70, 0.69, 0.66) * mix(0.72, 1.12, uSun);
  }
  return col;
}

// ---------- プールサイド ----------
vec3 lightUp(){ return AMB() + SUNCOL() * uSun * max(uSunDir.y, 0.0); }

vec3 shadeDeck(vec3 p, float t){
  float foot = t / uFocal;
  vec2 q = vec2(abs(p.x) - PX, max(PZ0 - p.z, p.z - PZ1));
  float e = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
  vec3 cop = vec3(0.92, 0.90, 0.85) * (0.84 + 0.16 * smoothstep(0.0, 0.07, e));
  vec2 g = abs(fract(p.xz / 0.45) - 0.5);
  float grout = smoothstep(0.46, 0.49, max(g.x, g.y)) * (1.0 - smoothstep(0.004, 0.02, foot));
  vec3 dk = vec3(0.78, 0.76, 0.72) * (0.95 + 0.08 * vnoise(p.xz * 3.0));
  dk *= 1.0 - 0.18 * grout;
  float wet = smoothstep(0.55, 0.75, vnoise(p.xz * 0.9 + 3.0)) * smoothstep(2.5, 0.4, e);
  dk *= 1.0 - 0.10 * wet;
  float aa = 0.004 + foot * 1.2;
  vec3 alb = mix(cop, dk * 0.95, smoothstep(0.32 - aa, 0.32 + aa, e));
  return alb * lightUp();
}

vec3 wallAbove(vec3 h, vec3 n, float t){
  vec3 alb = vec3(0.88, 0.91, 0.91);
  float foot = t / uFocal;
  vec2 g = abs(fract(vec2(h.x + h.z, h.y) / 0.125) - 0.5);
  alb *= 1.0 - 0.08 * smoothstep(0.42, 0.49, max(g.x, g.y)) * (1.0 - clamp(foot * 10.0, 0.0, 1.0));
  alb = mix(alb, vec3(0.14, 0.34, 0.62), smoothstep(0.075, 0.06, h.y));
  alb *= 1.0 - 0.25 * smoothstep(0.03, 0.0, h.y);
  return alb * (AMB() + SUNCOL() * uSun * max(dot(n, uSunDir), 0.0));
}

// ---------- 水 ----------
vec3 shadeWater(vec3 p, vec3 rd, float tDist){
  vec3 hg = waterHG(p.xz);
  float fade = 1.0 / (1.0 + tDist * 0.10);
  vec2 g = hg.yz * mix(0.55, 1.0, fade);
  vec2 dn = vec2(vnoise(p.xz * 6.0 + uTime * vec2(0.7, 0.4)), vnoise(p.xz * 6.0 + vec2(5.2, 1.3) - uTime * vec2(0.5, 0.8))) - 0.5;
  g += dn * 0.09 * fade;
  vec3 n = normalize(vec3(-g.x, 1.0, -g.y));
  float cosi = clamp(dot(-rd, n), 0.0, 1.0);
  float F = 0.02 + 0.98 * pow(1.0 - cosi, 5.0);
  vec3 rr = reflect(rd, n);
  rr.y = max(rr.y, 0.01);
  rr = normalize(rr);
  // 反射：まずプールの縁（水面より上の壁）
  float ex = rr.x > 0.0 ? (PX - p.x) / rr.x : (-PX - p.x) / rr.x;
  float ez = rr.z > 0.0 ? (PZ1 - p.z) / rr.z : (PZ0 - p.z) / rr.z;
  float et = min(ex, ez);
  vec3 refl;
  if (rr.y * et < DECK){
    vec3 wh = p + rr * et;
    vec3 wn = ex < ez ? vec3(-sign(rr.x), 0.0, 0.0) : vec3(0.0, 0.0, -sign(rr.z));
    refl = wallAbove(wh, wn, tDist + et);
  } else {
    refl = bg(p, rr);
  }
  float spec = pow(max(dot(rr, uSunDir), 0.0), 600.0) * 40.0 * uSun;
  vec3 rt = refract(rd, n, 1.0 / 1.333);
  float dist;
  vec3 under = traceUnder(p, rt, tDist / uFocal, dist);
  return mix(under, refl, F) + spec * vec3(1.0, 0.95, 0.85);
}

vec3 scene(vec3 ro, vec3 rd){
  if (rd.y < -0.0001){
    float tD = (DECK - ro.y) / rd.y;
    vec3 pd = ro + rd * tD;
    bool inPool = abs(pd.x) < PX && pd.z > PZ0 && pd.z < PZ1;
    if (!inPool){
      if (abs(pd.x) < FX && pd.z > FZ0 && pd.z < FZ1) return shadeDeck(pd, tD);
      return bg(ro, rd);
    }
    float tW = -ro.y / rd.y;
    vec3 pw = ro + rd * tW;
    if (abs(pw.x) < PX && pw.z > PZ0 && pw.z < PZ1) return shadeWater(pw, rd, tW);
    float tx = rd.x > 0.0 ? (PX - ro.x) / rd.x : (-PX - ro.x) / rd.x;
    float tz = rd.z > 0.0 ? (PZ1 - ro.z) / rd.z : (PZ0 - ro.z) / rd.z;
    float tw = min(tx, tz);
    vec3 wn = tx < tz ? vec3(-sign(rd.x), 0.0, 0.0) : vec3(0.0, 0.0, -sign(rd.z));
    return wallAbove(ro + rd * tw, wn, tw);
  }
  return bg(ro, rd);
}

void main(){
  vec2 px = gl_FragCoord.xy - 0.5 * uRes;
  vec3 rd = normalize(uCamF * uFocal + uCamR * px.x + uCamU * px.y);
  vec3 col = scene(uCamPos, rd);
  // くもりの日は少しくすませる
  float lum = dot(col, vec3(0.299, 0.587, 0.114));
  col = mix(vec3(lum), col, mix(0.78, 1.06, uSun));
  // やわらかく白とびをおさえる
  vec3 over = max(col - 0.78, 0.0);
  col = min(col, 0.78) + 0.22 * (1.0 - exp(-over / 0.22));
  vec2 uv = gl_FragCoord.xy / uRes - 0.5;
  col *= 1.0 - 0.18 * dot(uv, uv);
  gl_FragColor = vec4(col, 1.0);
}
`;

  function compile(gl, type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      console.error(gl.getShaderInfoLog(s));
      return null;
    }
    return s;
  }

  A15.createWater = function (canvas) {
    let gl = null;
    try {
      gl = canvas.getContext('webgl', { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
    } catch (e) { gl = null; }
    if (!gl) return null;
    const vs = compile(gl, gl.VERTEX_SHADER, VS);
    const fs = compile(gl, gl.FRAGMENT_SHADER, FS);
    if (!vs || !fs) return null;
    const prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      console.error(gl.getProgramInfoLog(prog));
      return null;
    }
    gl.useProgram(prog);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'aPos');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const U = {};
    ['uRes', 'uTime', 'uCamPos', 'uCamF', 'uCamR', 'uCamU', 'uFocal', 'uSun', 'uBow', 'uSunDir', 'uRing', 'uRip'].forEach((n) => {
      U[n] = gl.getUniformLocation(prog, n);
    });
    const ringArr = new Float32Array(8);

    return {
      gl,
      resize(w, h) {
        canvas.width = w;
        canvas.height = h;
        gl.viewport(0, 0, w, h);
      },
      render(o) {
        const cam = A15.cam;
        const sc = canvas.width / cam.W;
        gl.uniform2f(U.uRes, canvas.width, canvas.height);
        gl.uniform1f(U.uTime, o.time);
        gl.uniform3fv(U.uCamPos, cam.pos);
        gl.uniform3fv(U.uCamF, cam.f);
        gl.uniform3fv(U.uCamR, cam.r);
        gl.uniform3fv(U.uCamU, cam.u);
        gl.uniform1f(U.uFocal, cam.focal * sc);
        gl.uniform1f(U.uSun, o.sun);
        gl.uniform1f(U.uBow, o.bow);
        gl.uniform3fv(U.uSunDir, A15.SUN_DIR);
        for (let i = 0; i < 2; i++) {
          const k = o.kids[i];
          ringArr[i * 4] = k.x; ringArr[i * 4 + 1] = k.z; ringArr[i * 4 + 2] = k.R; ringArr[i * 4 + 3] = k.tube;
        }
        gl.uniform4fv(U.uRing, ringArr);
        gl.uniform4fv(U.uRip, A15.rip);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      },
    };
  };
})();
