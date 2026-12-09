// a11 — GLSL シェーダー
'use strict';
(function (G) {
  const COMMON = `
precision highp float;
uniform float uTime;
uniform vec3 uSunDir;
uniform vec3 uSunCol;
uniform vec3 uSkyTop;
uniform vec3 uSkyHor;
uniform vec3 uGndBounce;
uniform mat4 uLightVP;
uniform sampler2D uShadow;
uniform float uShadowRes;
uniform float uCloudAmt;
uniform vec3 uCamPos;

float hash12(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
vec2 hash22(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.xx + p3.yz) * p3.zy); }
float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3. - 2. * f);
  return mix(mix(hash12(i), hash12(i + vec2(1., 0.)), u.x), mix(hash12(i + vec2(0., 1.)), hash12(i + vec2(1., 1.)), u.x), u.y); }
float fbm3(vec2 p){ float s = 0., a = .5; for (int i = 0; i < 3; i++){ s += a * vnoise(p); p = p * 2.03 + vec2(1.7, 9.2); a *= .5; } return s / .875; }
float fbm4(vec2 p){ float s = 0., a = .5; for (int i = 0; i < 4; i++){ s += a * vnoise(p); p = p * 2.03 + vec2(1.7, 9.2); a *= .5; } return s / .9375; }
// voronoi: x = 中心までの距離, y = ふちまでの距離, z = セルID
vec3 voronoi(vec2 x){
  vec2 n = floor(x), f = fract(x);
  vec2 mg, mr; float md = 8.;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++){
    vec2 g = vec2(float(i), float(j)); vec2 o = hash22(n + g); vec2 r = g + o - f; float d = dot(r, r);
    if (d < md){ md = d; mr = r; mg = g; }
  }
  float ed = 8.;
  for (int j = -2; j <= 2; j++) for (int i = -2; i <= 2; i++){
    vec2 g = mg + vec2(float(i), float(j)); vec2 o = hash22(n + g); vec2 r = g + o - f;
    if (dot(mr - r, mr - r) > 0.00001) ed = min(ed, dot(0.5 * (mr + r), normalize(r - mr)));
  }
  return vec3(sqrt(md), ed, hash12(n + mg));
}
float unpackDepth(vec4 c){ return dot(c, vec4(1., 1. / 255., 1. / 65025., 1. / 16581375.)); }
float shadowAt(vec3 wp, float bias){
  vec4 lp = uLightVP * vec4(wp, 1.);
  vec3 c = lp.xyz / lp.w * .5 + .5;
  if (c.x < 0. || c.x > 1. || c.y < 0. || c.y > 1. || c.z > 1.) return 1.;
  float tx = 1. / uShadowRes;
  float s = 0.;
  float z = c.z - bias;
  vec2 rot = hash22(wp.xz * 500.) * 6.2831;
  float cr = cos(rot.x), sr = sin(rot.x);
  for (int i = 0; i < 8; i++){
    float a = float(i) * 2.399963; float r = sqrt((float(i) + .5) / 8.) * 1.8;
    vec2 o = vec2(cos(a), sin(a)) * r;
    o = vec2(o.x * cr - o.y * sr, o.x * sr + o.y * cr);
    float d = unpackDepth(texture2D(uShadow, c.xy + o * tx));
    s += z > d ? 0. : 1.;
  }
  return s / 8.;
}
float shadowAt4(vec3 wp, float bias){
  vec4 lp = uLightVP * vec4(wp, 1.);
  vec3 c = lp.xyz / lp.w * .5 + .5;
  if (c.x < 0. || c.x > 1. || c.y < 0. || c.y > 1. || c.z > 1.) return 1.;
  float tx = 1.2 / uShadowRes; float z = c.z - bias; float s = 0.;
  s += z > unpackDepth(texture2D(uShadow, c.xy + vec2(-tx, -tx * .4))) ? 0. : 1.;
  s += z > unpackDepth(texture2D(uShadow, c.xy + vec2(tx * .4, -tx))) ? 0. : 1.;
  s += z > unpackDepth(texture2D(uShadow, c.xy + vec2(tx, tx * .4))) ? 0. : 1.;
  s += z > unpackDepth(texture2D(uShadow, c.xy + vec2(-tx * .4, tx))) ? 0. : 1.;
  return s * .25;
}
vec3 skyCheap(vec3 d){ return mix(uSkyHor, uSkyTop, pow(clamp(d.y, 0., 1.), .6)); }
// 雲の影と木漏れ日
float skyShade(vec2 xz){
  float c = fbm3(xz * .28 + vec2(uTime * .022, uTime * .009));
  float cloud = mix(1., .52, smoothstep(.52, .70, c) * uCloudAmt);
  // 塀のむこうの木の葉の影（右おく）
  float region = smoothstep(1.9, 2.7, xz.x) * smoothstep(.55, -.15, xz.y);
  float sway = sin(uTime * .7) * .03 + sin(uTime * 1.3 + 1.) * .015;
  float leaves = fbm3((xz + vec2(sway, sway * .5)) * 9.) ;
  float dapple = mix(1., smoothstep(.40, .62, leaves) * .75 + .25, region);
  return cloud * dapple;
}
vec3 skyColor(vec3 d){
  float t = clamp(d.y, 0., 1.);
  vec3 c = mix(uSkyHor, uSkyTop, pow(t, .6));
  vec2 p = d.xz / max(d.y, .08) * 1.2 + vec2(uTime * .01, 0.);
  float cl = smoothstep(.45, .85, fbm3(p));
  c = mix(c, vec3(1.0, 1.0, 1.02) * 1.05, cl * .75 * smoothstep(.0, .25, d.y));
  return c + uSunCol * pow(max(dot(d, uSunDir), 0.), 12.) * .12;
}
vec3 hemi(vec3 n){ return mix(uGndBounce * 1.4, uSkyTop * 1.25 + vec3(.05, .04, .02), n.y * .5 + .5); }
vec3 tonemap(vec3 c){
  c *= .82;
  vec3 a = c * (2.51 * c + .03); vec3 b = c * (2.43 * c + .59) + .14;
  c = clamp(a / b, 0., 1.);
  return pow(c, vec3(1. / 2.2));
}
vec3 toLin(vec3 c){ return pow(c, vec3(2.2)); }
`;

  // ---------------- terrain & water vertex ----------------
  const GRID_VS = `
attribute vec2 aGrid;
uniform sampler2D uHeight;
uniform vec2 uGridN;
uniform vec4 uGridGeo; // X0, Z0, L
uniform mat4 uViewProj;
uniform float uWaterPass;
varying vec3 vW;
varying vec3 vN;
varying vec2 vUV;
varying float vDepth;
float dec(vec2 c){ return (floor(c.x * 255. + .5) * 256. + floor(c.y * 255. + .5)) / 65535.; }
vec4 tx(vec2 ij){ return texture2D(uHeight, (clamp(ij, vec2(0.), uGridN - 1.) + .5) / uGridN); }
float terr(vec4 t){ return dec(t.rg) * .32 - .02; }
float wat(vec4 t){ return dec(t.ba) * .25; }
void main(){
  vec2 ij = aGrid;
  vec4 c = tx(ij), l = tx(ij - vec2(1., 0.)), r = tx(ij + vec2(1., 0.)), d = tx(ij - vec2(0., 1.)), u = tx(ij + vec2(0., 1.));
  float L = uGridGeo.z;
  vec3 wp = vec3(uGridGeo.x + ij.x * L, terr(c), uGridGeo.y + ij.y * L);
  vec3 n;
  float depth = 0.;
  if (uWaterPass > .5){
    depth = wat(c);
    float s = terr(c) + depth;
    float sl = wat(l) > .0003 ? terr(l) + wat(l) : s;
    float sr = wat(r) > .0003 ? terr(r) + wat(r) : s;
    float sd = wat(d) > .0003 ? terr(d) + wat(d) : s;
    float su = wat(u) > .0003 ? terr(u) + wat(u) : s;
    n = normalize(vec3(sl - sr, 2. * L, sd - su));
    wp.y = depth > .0003 ? s : terr(c) - .0025;
  } else {
    n = normalize(vec3(terr(l) - terr(r), 2. * L, terr(d) - terr(u)));
  }
  vW = wp; vN = n; vDepth = depth;
  vUV = (ij + .5) / uGridN;
  gl_Position = uViewProj * vec4(wp, 1.);
}
`;

  const TERRAIN_FS = COMMON + `
varying vec3 vW;
varying vec3 vN;
varying vec2 vUV;
varying float vDepth;
uniform sampler2D uMatTex;
uniform sampler2D uDyn;
uniform sampler2D uVel;
uniform float uCrack;
uniform float uBloom;
uniform float uApron;
uniform vec4 uBlobs[10];
float caustic(vec2 p){
  float t = uTime * .9;
  vec2 q = p * 34.;
  float a = vnoise(q + vec2(t, t * .7));
  float b = vnoise(q * 1.3 - vec2(t * .8, -t * .5) + 3.1);
  float c = 1. - abs(a - b) * 3.;
  return pow(clamp(c, 0., 1.), 6.);
}
void main(){
  vec4 mt = uApron > .5 ? vec4(0.) : texture2D(uMatTex, vUV);
  vec4 dy = uApron > .5 ? vec4(.3, 0., 1., 0.) : texture2D(uDyn, vUV);
  vec4 vl = uApron > .5 ? vec4(.5, .5, 0., 0.) : texture2D(uVel, vUV);
  float soilW = smoothstep(.35, .65, mt.r);
  float sandW = smoothstep(.35, .65, mt.g);
  float moist = dy.r;
  float ao = dy.b;
  float wdepth = vl.b * .1;
  vec2 xz = vW.xz;
  vec3 N = normalize(vN);

  // --- 芝の地面 ---
  float gn = fbm3(xz * 6.);
  float gn2 = vnoise(xz * 70.) ;
  vec3 grass = mix(toLin(vec3(.30, .38, .16)), toLin(vec3(.40, .48, .20)), gn);
  grass = mix(grass, toLin(vec3(.47, .45, .26)), smoothstep(.62, .85, fbm3(xz * 2.3 + 7.)) * .45);
  grass *= .78 + .35 * gn2;
  grass *= mix(1., .72, smoothstep(.35, 1., moist));

  // --- 花壇の土（乾くとひび割れ） ---
  vec3 soil = vec3(0.);
  float crack = 0.;
  if (soilW > .01){
    float dryness = clamp(1. - moist * 1.3, 0., 1.);
    vec2 wq = xz + (vec2(vnoise(xz * 9.), vnoise(xz * 9. + 4.)) - .5) * .035;
    vec3 vo = voronoi(wq * 10.5);
    vec3 vs = voronoi(wq * 26. + 3.7);
    float wvar = .6 + .8 * vnoise(xz * 23.);
    float cw = .045 * uCrack * dryness * wvar;
    float c1 = 1. - smoothstep(cw * .5, cw + .01, vo.y);
    float cw2 = .05 * uCrack * dryness * smoothstep(.35, .7, vnoise(xz * 7. + 2.));
    float c2 = (1. - smoothstep(cw2 * .5, cw2 + .012, vs.y)) * .8;
    crack = max(c1, c2) * step(.001, uCrack * dryness);
    float plate = vo.z;
    vec3 soilDry = toLin(vec3(.66, .57, .46)) * (.90 + .14 * plate) * (.88 + .18 * vnoise(xz * 90.)) * (.92 + .1 * fbm3(xz * 14.));
    // ひびのふちは少しめくれて明るい
    soilDry *= 1. + .10 * (1. - smoothstep(.0, .03, vo.y)) * uCrack * dryness;
    vec3 soilWet = toLin(vec3(.40, .29, .20)) * (.85 + .2 * vnoise(xz * 60.));
    soilWet = mix(soilWet, toLin(vec3(.33, .24, .17)), uBloom * .5);
    float mw = smoothstep(.12, .75, moist);
    soil = mix(soilDry, soilWet, mw);
    soil = mix(soil, toLin(vec3(.24, .18, .13)) * (1. - .4 * mw), crack * .9);
    float pebble = smoothstep(.86, .9, vnoise(xz * 140. + 11.));
    soil = mix(soil, toLin(vec3(.62, .60, .56)) * (1. - .45 * mw), pebble * .55);
  }

  // --- 砂 ---
  float sg = vnoise(xz * 260.);
  float sg2 = vnoise(xz * 34. + 5.);
  vec3 sandDry = toLin(vec3(.80, .71, .56)) * (.88 + .14 * sg + .10 * sg2);
  vec3 sandWet = toLin(vec3(.60, .50, .38)) * (.90 + .12 * sg);
  float smw = smoothstep(.16, .95, moist);
  vec3 sand = mix(sandDry, sandWet, smw);
  sand += vec3(.25) * smoothstep(.985, 1., hash12(floor(xz * 700.))) * (1. - smw * .5);

  vec3 alb = grass;
  alb = mix(alb, soil, soilW);
  alb = mix(alb, sand, sandW);

  // 細かい凹凸（法線）
  float bumpAmt = mix(.25, .12, soilW) + sandW * .1;
  vec2 e = vec2(.004, 0.);
  float b0 = vnoise(xz * 160.), bx = vnoise((xz + e.xy) * 160.), bz = vnoise((xz + e.yx) * 160.);
  N = normalize(N + vec3(b0 - bx, 0., b0 - bz) * bumpAmt);

  // --- 光 ---
  vec3 L = uSunDir;
  float sh = shadowAt(vW + N * .002, .0009) * skyShade(xz);
  // 物の落とす柔らかい影（接地）
  float blob = 1.;
  for (int i = 0; i < 10; i++){
    vec4 bb = uBlobs[i];
    if (bb.w <= 0.) continue;
    float dd = length((xz - bb.xy) / bb.z);
    blob *= 1. - bb.w * (1. - smoothstep(.35, 1., dd));
  }
  float ndl = max(dot(N, L), 0.);
  vec3 V = normalize(uCamPos - vW);
  vec3 col = alb * (uSunCol * ndl * sh + hemi(N) * ao * blob * .95);
  // ぬれたつや
  float wet = max(smoothstep(.85, 1., moist) * (soilW + sandW) , 0.) + smoothstep(.0, .002, wdepth);
  vec3 H = normalize(L + V);
  float gloss = mix(30., 220., wet);
  col += uSunCol * pow(max(dot(N, H), 0.), gloss) * wet * .35 * sh;
  // 水の下のコースティクス
  float cz = smoothstep(.0015, .02, wdepth);
  col += alb * uSunCol * caustic(xz) * cz * 1.1 * sh;
  col *= mix(1., .82, cz);
  gl_FragColor = vec4(tonemap(col), 1.);
}
`;

  const WATER_FS = COMMON + `
varying vec3 vW;
varying vec3 vN;
varying vec2 vUV;
varying float vDepth;
uniform sampler2D uVel;
uniform sampler2D uDyn;
uniform vec4 uRipples[24];
void main(){
  float depth = vDepth;
  if (depth < .0003) discard;
  vec4 vl = texture2D(uVel, vUV);
  vec4 dy = texture2D(uDyn, vUV);
  vec2 vel = (vl.rg - .5) * 2.;
  float foam = vl.a;
  float sedc = dy.g;
  vec2 xz = vW.xz;
  vec3 N = normalize(vN);
  // 波紋
  vec2 g = vec2(0.);
  for (int i = 0; i < 24; i++){
    vec4 r = uRipples[i];
    float age = uTime - r.z;
    if (age < 0. || age > 2.2 || r.w <= 0.) continue;
    vec2 d = xz - r.xy; float dist = length(d) + 1e-4;
    float c = .20; float front = .01 + c * age;
    float w = .010 + .03 * age;
    float x = dist - front;
    float env = exp(-x * x / (w * w)) * exp(-age * 1.8) * r.w / (1. + dist * 12.);
    float k = 520.;
    float dh = env * (k * cos(k * x) - 2. * x / (w * w) * sin(k * x));
    g += d / dist * dh * .00045;
  }
  // 風のさざ波と流れのすじ
  float t = uTime;
  vec2 fl = vel * t * .6;
  float spd = length(vel);
  vec2 q = xz * 55. - fl * 30.;
  float n0 = fbm3(q + vec2(t * .3, t * .2)), n1 = fbm3(q + vec2(.6, 0.) + vec2(t * .3, t * .2)), n2 = fbm3(q + vec2(0., .6) + vec2(t * .3, t * .2));
  float amp = .10 + spd * .9;
  g += vec2(n0 - n1, n0 - n2) * amp;
  N = normalize(N + vec3(-g.x, 0., -g.y));

  vec3 V = normalize(uCamPos - vW);
  float sh = shadowAt(vW, .0012) * skyShade(xz);
  // 体の色（にごり）
  vec3 sigma = mix(vec3(14., 6., 5.), vec3(70., 85., 110.), clamp(sedc, 0., 1.));
  vec3 T = exp(-sigma * depth * 1.4);
  float alpha = 1. - (T.r + T.g + T.b) / 3.;
  vec3 scatter = mix(toLin(vec3(.20, .34, .32)), toLin(vec3(.48, .38, .26)), clamp(sedc * 1.4, 0., 1.));
  scatter *= (hemi(vec3(0., 1., 0.)) * .55 + uSunCol * .35 * sh);
  // 反射
  vec3 R = reflect(-V, N);
  float fres = .02 + .98 * pow(1. - max(dot(N, V), 0.), 5.);
  vec3 refl = skyColor(R) * fres;
  float spec = pow(max(dot(R, uSunDir), 0.), 900.) * 60. + pow(max(dot(R, uSunDir), 0.), 90.) * .8;
  vec3 col = scatter * alpha + refl + uSunCol * spec * sh;
  // 泡
  float fm = smoothstep(.45, .8, vnoise(xz * 150. + vec2(t * 2., 0.))) * clamp(foam * 1.5, 0., 1.);
  col += vec3(.9) * fm * .7;
  float edge = smoothstep(.0003, .0028, depth);
  float a = clamp(alpha + fres + fm * .7, 0., 1.) * edge;
  vec3 outc = tonemap(col);
  gl_FragColor = vec4(outc * edge, a);
}
`;

  // ---------------- objects ----------------
  const OBJ_VS = `
attribute vec3 aPos;
attribute vec3 aNrm;
attribute vec4 aCol;
attribute vec4 aAux;
attribute vec3 aPos2;
attribute vec3 aNrm2;
uniform mat4 uViewProj;
uniform mat4 uModel;
uniform float uMorph;
uniform vec4 uBend;   // xy: 曲げ方向*量, z: 背の高さ, w: 成長スケール
uniform vec2 uWind;
uniform float uTime;
uniform float uGrassMode;
varying vec3 vW;
varying vec3 vN;
varying vec4 vC;
varying vec4 vAux;
varying vec3 vL;
void main(){
  vec3 p = mix(aPos, aPos2, uMorph);
  vec3 n = mix(aNrm, aNrm2, uMorph);
  float h = aAux.x;
  vec2 bend = uBend.xy;
  if (uGrassMode > .5){
    // 芝: 頂点ごとに風
    vec2 base = aPos2.xz;
    float wv = sin(uTime * 1.7 + base.x * 6. + base.y * 3.) * .5 + sin(uTime * 2.9 + base.x * 13.) * .25;
    float gust = sin(uTime * .45 + base.x * 1.2 - base.y * .6) * .5 + .5;
    bend = vec2(.35 + .55 * gust, .12) * (wv * .5 + .6) * uWind;
    p.xz += bend * h * h * .04;
    p.y -= dot(bend, bend) * h * h * .006;
    vW = p;
  } else {
    // 茎のしなり（下ほど固い）
    float k = h * h;
    p.xz += bend * k;
    p.y -= dot(bend, bend) * k * .5 * uBend.z;
    n.xz -= bend * h * 1.5 * uBend.z * .1;
    n = normalize(n);
    vec4 w = uModel * vec4(p * uBend.w, 1.);
    vW = w.xyz;
  }
  vL = p;
  vN = normalize(mat3(uModel) * n);
  if (uGrassMode > .5) vN = n;
  vC = aCol; vAux = aAux;
  gl_Position = uViewProj * vec4(vW, 1.);
}
`;

  const OBJ_FS = COMMON + `
varying vec3 vW;
varying vec3 vN;
varying vec4 vC;
varying vec4 vAux;
varying vec3 vL;
uniform vec4 uTint;   // rgb 乗算, a: 彩度
uniform float uWetObj;
uniform float uEmissive;
uniform float uOpen;
void main(){
  vec3 N = normalize(vN);
  float mat = vAux.y;
  // 薄いもの（葉・花びら・芝・羽）は見る側へ法線を向ける
  bool thin = (mat > 5.5 && mat < 7.5) || (mat > 8.5 && mat < 10.5) || mat > 11.5;
  if (thin && dot(N, uCamPos - vW) < 0.) N = -N;
  vec3 alb = vC.rgb;
  float gloss = 40.; float specAmt = .15; float trans = 0.;
  if (mat < .5){ gloss = 90.; specAmt = .55; }                     // プラスチック
  else if (mat < 1.5){ gloss = 55.; specAmt = .38; }               // ゴム
  else if (mat < 3.5){                                               // 木（2: x方向, 3: y方向）
    float along = mat < 2.5 ? vL.x : vL.y;
    float across = mat < 2.5 ? (vL.y + vL.z * 1.7) : (vL.x + vL.z * 1.7);
    float grain = vnoise(vec2(across * 90. + vnoise(vec2(along * 3., across * 9.)) * 2.5, along * 4.));
    float ring = smoothstep(.3, .9, sin(across * 260. + vnoise(vec2(along * 6., across * 40.)) * 6.) * .5 + .5);
    alb *= .80 + .22 * grain - .10 * ring;
    alb *= .9 + .15 * vnoise(vec2(along * 1.5, across * 3.) + vW.xz);
    gloss = 12.; specAmt = .05;
  }
  else if (mat < 4.5){                                               // レンガ
    float pores = vnoise(vL.xz * 300. + vL.y * 200.);
    float blotch = fbm3((vL.xz + vL.yy) * 24.);
    alb *= .82 + .2 * pores + .14 * (blotch - .5);
    alb = mix(alb, alb * vec3(.85, .9, .9), smoothstep(.6, .8, blotch) * .5);
    gloss = 10.; specAmt = .04;
  }
  else if (mat < 5.5){                                               // 石
    float sp = vnoise(vL.xz * 420. + vL.y * 300.);
    float sp2 = smoothstep(.75, .8, vnoise(vL.xz * 180. + 3.));
    alb *= .85 + .25 * sp; alb = mix(alb, alb * .55, sp2 * .5);
    alb *= .92 + .14 * fbm3(vL.xz * 20.);
    gloss = 14.; specAmt = .05;
  }
  else if (mat < 6.5){ gloss = 30.; specAmt = .18; trans = .55;      // 葉
    float vein = 1. - smoothstep(.0, .06, abs(vAux.z - .5));
    alb *= 1. + vein * .18;
  }
  else if (mat < 7.5){ gloss = 18.; specAmt = .12; trans = .75;      // 花びら
    alb *= .92 + .1 * vnoise(vAux.zw * vec2(8., 30.));
  }
  else if (mat < 8.5){ gloss = 60.; specAmt = .4;                    // ハス口の穴
    float r = vAux.w;
    float ri = floor(r * 5. + .5); float rr = ri / 5.;
    float cnt = max(1., floor(rr * 22.));
    float an = (fract(vAux.z * cnt + .5) - .5) * 6.2831 * rr / cnt;
    float hole = smoothstep(.075, .045, length(vec2(an, r - rr)));
    alb = mix(alb, vec3(.03, .04, .05), hole);
  }
  else if (mat < 9.5){ gloss = 20.; specAmt = .1; trans = .5; }      // 芝
  else if (mat < 10.5){ gloss = 10.; specAmt = .05; trans = .6; }    // チョウの羽
  else if (mat < 11.5) { gloss = 300.; specAmt = 1.2; }             // 目
  else { gloss = 80.; specAmt = .5; }                                // うすいプラスチック
  // つぼみのうちは緑がかる（花びらは頂点色の a=0）
  alb = mix(alb, mix(alb, toLin(vec3(.42, .58, .26)), .65), (1. - vC.a) * (1. - uOpen));
  alb *= uTint.rgb;
  float lum = dot(alb, vec3(.3, .55, .15));
  alb = mix(vec3(lum), alb, uTint.a);

  vec3 L = uSunDir;
  vec3 V = normalize(uCamPos - vW);
  bool grassB = mat > 8.5 && mat < 9.5;
  float sh = (grassB ? shadowAt4(vW + N * .003, .0016) : shadowAt(vW + N * .003, .0016)) * skyShade(vW.xz);
  float ndl = dot(N, L);
  vec3 col = alb * (uSunCol * max(ndl, 0.) * sh + hemi(N) * .9);
  col += alb * uSunCol * trans * max(-ndl, 0.) * sh * .8;
  vec3 H = normalize(L + V);
  float fres = pow(1. - max(dot(N, V), 0.), 4.);
  col += uSunCol * pow(max(dot(N, H), 0.), gloss) * specAmt * sh * (1. + uWetObj);
  col += skyCheap(reflect(-V, N)) * fres * specAmt * .5;
  col += alb * uEmissive;
  gl_FragColor = vec4(tonemap(col), 1.);
}
`;

  // ---------------- shadow ----------------
  const SHADOW_FS = `
precision highp float;
vec4 packDepth(float d){ vec4 enc = vec4(1., 255., 65025., 16581375.) * d; enc = fract(enc); enc -= enc.yzww * vec4(1. / 255., 1. / 255., 1. / 255., 0.); return enc; }
void main(){ gl_FragColor = packDepth(gl_FragCoord.z); }
`;

  // ---------------- droplets ----------------
  const DROP_VS = `
attribute vec3 aPos;
attribute vec3 aUVA;
uniform mat4 uViewProj;
varying vec3 vUVA;
varying vec3 vW;
void main(){ vUVA = aUVA; vW = aPos; gl_Position = uViewProj * vec4(aPos, 1.); }
`;
  const DROP_FS = COMMON + `
varying vec3 vUVA;
varying vec3 vW;
void main(){
  vec2 uv = vUVA.xy * 2. - 1.;
  float d = dot(uv, uv);
  if (d > 1.) discard;
  float a = (1. - d) * vUVA.z;
  float hl = smoothstep(.5, .0, length(uv - vec2(-.3, .4)));
  vec3 c = skyColor(normalize(vec3(uv.x * .5, 1., uv.y * .5))) * .9 + vec3(1.2) * hl;
  gl_FragColor = vec4(tonemap(c) * a, a * .8);
}
`;

  // ---------------- backdrop ----------------
  const BACK_VS = `
attribute vec3 aPos;
uniform mat4 uViewProj;
varying vec3 vW;
void main(){ vW = aPos; gl_Position = uViewProj * vec4(aPos, 1.); }
`;
  const BACK_FS = COMMON + `
varying vec3 vW;
void main(){
  vec3 d = normalize(vW - uCamPos);
  vec3 sky = skyColor(normalize(vec3(d.x, max(d.y, .02) + .15, d.z)));
  float x = vW.x;
  float hill = 1.55 + .35 * fbm3(vec2(x * .8, 1.)) + .45 * smoothstep(1.6, 2.8, x) ;
  float leaves = fbm4(vec2(x * 3., vW.y * 3.) + vec2(sin(uTime * .3) * .05, 0.));
  float treeTop = hill + (leaves - .5) * .5;
  vec3 tree = mix(toLin(vec3(.18, .30, .12)), toLin(vec3(.34, .46, .18)), leaves) * (.65 + .5 * skyShade(vec2(x, .0)));
  float m = smoothstep(treeTop + .02, treeTop - .02, vW.y);
  vec3 col = mix(sky, tree * (uSunCol * .5 + hemi(vec3(0., 0., 1.)) * .8), m);
  gl_FragColor = vec4(tonemap(col), 1.);
}
`;

  G.SHADERS = { COMMON, GRID_VS, TERRAIN_FS, WATER_FS, OBJ_VS, OBJ_FS, SHADOW_FS, DROP_VS, DROP_FS, BACK_VS, BACK_FS };
})(typeof window !== 'undefined' ? window : globalThis);
