// WebGL2 で砂場を描く（砂・湿った砂・水・岩・木枠・地面・ボール・アヒル）
(function (root) {
  'use strict';

  const VS = `#version 300 es
in vec2 aPos;
void main(){ gl_Position = vec4(aPos, 0.0, 1.0); }`;

  const FS = `#version 300 es
precision highp float;
uniform sampler2D uA;   // 砂, 岩, 水深, 湿り
uniform sampler2D uB;   // 流速x, 流速y, 泡
uniform vec2 uGrid;
uniform mat3 uM;        // 画面 → 世界
uniform float uTime;
uniform vec3 uL;        // 光の方向（世界）
uniform float uSun;
uniform vec4 uBall;     // x, y, 中心の高さ, 半径
uniform mat3 uBallR;
uniform vec4 uDuck;     // x, y, 底の高さ, 向き
uniform vec2 uDuckP;    // 傾き, 大きさ
uniform vec2 uTree;     // 木の位置（世界）
out vec4 frag;

const float FW = 7.0;
const float FH = 9.6;

float hash12(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float vn(vec2 p){ vec2 i=floor(p), f=fract(p); vec2 u=f*f*(3.-2.*f);
  float a=hash12(i), b=hash12(i+vec2(1,0)), c=hash12(i+vec2(0,1)), d=hash12(i+vec2(1,1));
  return mix(mix(a,b,u.x),mix(c,d,u.x),u.y); }
vec3 vnd(vec2 p){ vec2 i=floor(p), f=fract(p); vec2 u=f*f*(3.-2.*f); vec2 du=6.*f*(1.-f);
  float a=hash12(i), b=hash12(i+vec2(1,0)), c=hash12(i+vec2(0,1)), d=hash12(i+vec2(1,1));
  float k=a-b-c+d;
  return vec3(a+(b-a)*u.x+(c-a)*u.y+k*u.x*u.y, du*(vec2(b-a,c-a)+k*u.yx)); }
float fbm(vec2 p){ float s=0., a=.5; for(int i=0;i<4;i++){ s+=a*vn(p); p=p*2.03+vec2(1.7,9.2); a*=.5; } return s; }

vec3 lin(vec3 c){ return pow(c, vec3(2.2)); }

vec4 cubicW(float v){ vec4 n = vec4(1.,2.,3.,4.) - v; vec4 s = n*n*n;
  float x=s.x, y=s.y-4.*s.x, z=s.z-4.*s.y+6.*s.x; return vec4(x,y,z,6.-x-y-z)*(1./6.); }
vec4 bic(vec2 w){
  vec2 uv = w - 0.5; vec2 f = fract(uv); uv -= f;
  vec4 xc = cubicW(f.x), yc = cubicW(f.y);
  vec4 c = uv.xxyy + vec2(-0.5, 1.5).xyxy;
  vec4 s = vec4(xc.xz+xc.yw, yc.xz+yc.yw);
  vec4 o = (c + vec4(xc.yw, yc.yw)/s) / uGrid.xxyy;
  vec4 s0=texture(uA,o.xz), s1=texture(uA,o.yz), s2=texture(uA,o.xw), s3=texture(uA,o.yw);
  float sx = s.x/(s.x+s.y), sy = s.z/(s.z+s.w);
  return mix(mix(s3,s2,sx), mix(s1,s0,sx), sy);
}

float hAt(vec2 w){
  vec2 o = max(max(-w, w-uGrid), 0.);
  float od = max(o.x,o.y);
  if(od > 0.) return od < FW ? FH : 2.0;
  vec4 a = texture(uA, w/uGrid); return max(a.r, a.g) ;
}
float shadowAt(vec3 p){
  vec2 dir = normalize(uL.xy); float tz = uL.z/length(uL.xy);
  float s = 1.; float t = 0.7;
  for(int i=0;i<12;i++){
    vec2 q = p.xy + dir*t; float hz = p.z + tz*t;
    float hh = hAt(q);
    float soft = 0.25 + t*0.05;
    s = min(s, smoothstep(-soft, soft, hz - hh));
    t += 0.55 + t*0.2;
  }
  return s;
}

float dapple(vec2 w){
  // 木の葉の影：こい影の中に、まるい木漏れ日
  vec2 sway = vec2(sin(uTime*0.55)+0.4*sin(uTime*1.7), cos(uTime*0.43)+0.3*sin(uTime*1.3));
  float edge = vn(w*0.035 + vec2(5.,2.)) * 26.;
  float reg = 1. - smoothstep(48., 62., length(w - uTree) - edge);
  if(reg <= 0.) return 0.;
  vec2 q = w + sway*0.9;
  float h1 = vn(q*0.16 + vec2(1.3, 7.1)), h2 = vn(q*0.31 + vec2(4.2, 2.6));
  float spots = smoothstep(0.62, 0.70, h1*0.65 + h2*0.45);
  float gaps = smoothstep(0.58, 0.66, fbm(q*0.045 + vec2(3.1,1.7)));
  return reg * (1. - max(spots, gaps*0.85));
}

// 物の影（ボール・アヒル）
float objShadow(vec2 w, float gz){
  float s = 1.;
  vec2 dir = uL.xy/uL.z;
  // ボール
  vec2 bc = uBall.xy - dir*(uBall.z - gz);
  float lift = max(0., uBall.z - uBall.w - gz);
  float bd = length(w - bc)/(uBall.w*(1.0 + lift*0.05));
  s *= 1. - 0.55*smoothstep(1.15 + lift*0.06, 0.55, bd) / (1. + lift*0.08);
  float cd = length(w - uBall.xy)/uBall.w;
  s *= 1. - 0.25*smoothstep(1.2, 0.7, cd)*smoothstep(1.5, 0., lift);
  // アヒル
  float sc = uDuckP.y;
  vec2 dc = uDuck.xy - dir*(3.0*sc) ;
  vec2 q = w - dc; float cy = cos(uDuck.w), sy = sin(uDuck.w);
  q = vec2(cy*q.x + sy*q.y, -sy*q.x + cy*q.y);
  float dd = length(q/vec2(6.2*sc, 4.6*sc));
  s *= 1. - 0.45*smoothstep(1.1, 0.5, dd);
  return s;
}

vec3 skyCol(){ return lin(vec3(0.66,0.80,0.95)); }
vec3 sunCol(){ return lin(vec3(1.0,0.95,0.86))*1.95; }
vec3 ambCol(){ return lin(vec3(0.62,0.70,0.82))*0.50; }

vec3 sandAlbedo(vec2 w, float wet){
  float m = fbm(w*0.11);
  float g1 = vn(w*2.2), g2 = vn(w*4.7+3.0), g3 = vn(w*9.3+7.0);
  vec3 dry = vec3(0.85,0.75,0.58)*(0.92+0.13*m)*(0.92+0.09*g1+0.05*g2+0.04*g3);
  vec3 wt  = vec3(0.56,0.45,0.32)*(0.90+0.14*m)*(0.94+0.06*g1+0.04*g2);
  vec3 c = mix(dry, wt, smoothstep(0.08, 0.9, wet));
  // 小石
  vec2 cell = floor(w*0.9); vec2 fp = fract(w*0.9) - 0.5;
  float hp = hash12(cell+11.3);
  if(hp > 0.93){
    vec2 off = vec2(hash12(cell+1.7), hash12(cell+5.1)) - 0.5;
    float r = length(fp - off*0.5) / (0.10 + 0.12*hash12(cell+9.9));
    float pm = smoothstep(1.0, 0.75, r);
    vec3 pc = mix(vec3(0.52,0.48,0.44), vec3(0.74,0.68,0.60), hash12(cell+3.3));
    pc *= 0.85 + 0.3*(1.0 - r);
    c = mix(c, mix(pc, pc*0.7, smoothstep(0.1,0.9,wet)), pm);
  }
  return lin(c);
}

vec3 rockAlbedo(vec2 w, float wet){
  float m = fbm(w*0.22);
  vec3 c = mix(vec3(0.63,0.61,0.57), vec3(0.45,0.44,0.43), m);
  c = mix(c, vec3(0.56,0.52,0.46), smoothstep(0.5,0.8,fbm(w*0.09+4.)));
  float hs = hash12(floor(w*2.6));
  float sm = smoothstep(0.5, 0.2, length(fract(w*2.6)-0.5));
  if(hs > 0.93) c = mix(c, c*0.45, sm*0.8); else if(hs < 0.04) c = mix(c, vec3(0.88,0.86,0.82), sm*0.6);
  float cr = smoothstep(0.03, 0.0, abs(fbm(w*0.15+9.)-0.5));
  c *= (0.95 + 0.08*vn(w*6.0)) * (1. - 0.35*cr);
  c = mix(c, c*0.62, smoothstep(0.2, 0.9, wet));
  return lin(c);
}

vec3 outside(vec2 w, float sun){
  vec2 o = max(max(-w, w-uGrid), 0.);
  float od = max(o.x, o.y);
  vec3 L = uL;
  if(od < FW){
    bool horiz = (w.y < 0. || w.y > uGrid.y);
    float along = horiz ? w.x : w.y;
    float across = horiz ? (w.y < 0. ? -w.y : w.y-uGrid.y) : (w.x < 0. ? -w.x : w.x-uGrid.x);
    vec2 outward = horiz ? vec2(0., w.y < 0. ? -1. : 1.) : vec2(w.x < 0. ? -1. : 1., 0.);
    float bev = 1.0; float nx = 0.;
    if(across < bev) nx = -(1. - across/bev); else if(across > FW-bev) nx = (across-(FW-bev))/bev;
    float g = fbm(vec2(along*0.035, across*0.7));
    float grain = smoothstep(0.30, 0.5, abs(fract(across*1.3 + g*3.5 + along*0.004) - 0.5));
    vec3 n = normalize(vec3(outward*nx*1.3 + outward*(g-0.5)*0.05, 1.));
    vec3 wood = mix(vec3(0.50,0.38,0.27), vec3(0.64,0.56,0.47), fbm(vec2(along*0.02+3., across*0.2)));
    wood *= 0.86 + 0.14*grain;
    float seg = fract((along+3.0)/41.0);
    float joint = smoothstep(0.006, 0.0, seg) + smoothstep(0.994, 1.0, seg);
    wood *= 1. - 0.6*joint;
    float crack = smoothstep(0.02, 0.0, abs(across - 3.4 - 1.2*sin(along*0.05))) * step(0.6, vn(vec2(along*0.08, 2.)));
    wood *= 1. - 0.4*crack;
    vec3 a = lin(wood);
    float dif = max(dot(n, L), 0.);
    float sh = 1.;
    return a*(ambCol() + sunCol()*dif*sun*sh) + lin(vec3(1.))*pow(max(dot(reflect(-L,n), vec3(0,0,1)),0.), 20.)*0.05*sun;
  }
  // 地面（公園の土と草）
  float gm = smoothstep(0.48, 0.62, fbm(w*0.035 + 7.0));
  vec3 soil = vec3(0.60,0.51,0.40)*(0.88+0.2*vn(w*1.7))*(0.92+0.1*fbm(w*0.2));
  float blade = vn(vec2(w.x*3.0, w.y*0.9)+vn(w*0.5)*3.0);
  vec3 grass = mix(vec3(0.33,0.45,0.20), vec3(0.50,0.60,0.28), blade)*(0.85+0.25*vn(w*0.4));
  vec3 c = lin(mix(soil, grass, gm));
  // 木枠の影（まっすぐな影なので計算で）
  vec2 dd = normalize(uL.xy); dd = sign(dd)*max(abs(dd), vec2(1e-4));
  vec2 t0 = (vec2(-FW) - w)/dd, t1 = (uGrid + FW - w)/dd;
  vec2 tmn = min(t0,t1), tmx = max(t0,t1);
  float te = max(tmn.x, tmn.y), tx = min(tmx.x, tmx.y);
  float Ls = (FH - 2.0) / (uL.z/length(uL.xy));
  float sh = (te <= tx && tx > 0.) ? smoothstep(Ls - 1.5, Ls + 2.5, te) : 1.;
  float ao = mix(0.65, 1.0, smoothstep(0., 3.0, od - FW));
  return c*(ambCol()*ao + sunCol()*0.72*sun*sh);
}

// ボール（ビーチボール風のゴムボール）
bool ballHit(vec2 w, out vec3 col, out float zs, out float alpha){
  vec2 d = (w - uBall.xy)/uBall.w; float r = length(d);
  if(r > 1.02) return false;
  float nz = sqrt(max(0., 1. - r*r));
  vec3 n = vec3(d, nz);
  vec3 lc = uBallR * n;
  float ang = atan(lc.y, lc.x);
  float seg = floor((ang + 3.14159265)/6.2831853*6.);
  vec3 c;
  int si = int(mod(seg, 6.));
  if(si==0) c = vec3(0.86,0.12,0.10); else if(si==2) c = vec3(0.10,0.38,0.82); else if(si==4) c = vec3(0.98,0.78,0.08); else c = vec3(0.96,0.95,0.92);
  if(abs(lc.z) > 0.93) c = vec3(0.96,0.95,0.92);
  float edge = smoothstep(0.02, 0.0, abs(abs(lc.z) - 0.93));
  c = mix(c, c*0.8, edge);
  vec3 a = lin(c);
  float dif = max(dot(n, uL), 0.);
  float spec = pow(max(dot(reflect(-uL, n), vec3(0,0,1)), 0.), 60.);
  zs = uBall.z + uBall.w*nz;
  col = a*(ambCol()*(0.6+0.4*nz) + sunCol()*dif*uSun) + vec3(1.)*spec*0.9*uSun + skyCol()*0.06*(1.-nz);
  alpha = smoothstep(1.02, 0.97, r);
  return true;
}

// アヒル（楕円体の組み合わせ）
float ell(vec2 p, vec3 c, vec3 r, inout vec3 n, inout float id, float myId, inout float zb){
  vec2 q = (p - c.xy)/r.xy; float k = 1. - dot(q,q);
  if(k <= 0.) return zb;
  float z = c.z + r.z*sqrt(k);
  if(z > zb){ zb = z; n = normalize(vec3(q/r.xy, sqrt(k)/r.z)); id = myId; }
  return zb;
}
bool duckHit(vec2 w, out vec3 col, out float zs, out float alpha){
  float sc = uDuckP.y;
  vec2 p = w - uDuck.xy; float cy = cos(uDuck.w), sy = sin(uDuck.w);
  p = vec2(cy*p.x + sy*p.y, -sy*p.x + cy*p.y)/sc;
  if(dot(p,p) > 64.) return false;
  vec3 n = vec3(0,0,1); float id = -1.; float zb = -1e3;
  ell(p, vec3(0.,0.,1.0), vec3(5.4,3.9,3.0), n, id, 0., zb);
  ell(p, vec3(-4.4,0.,2.4), vec3(2.0,1.6,1.9), n, id, 0., zb);
  ell(p, vec3(2.1,0.,1.4), vec3(3.3,3.4,2.6), n, id, 0., zb);
  ell(p, vec3(2.8,0.,5.4), vec3(2.5,2.4,2.4), n, id, 1., zb);
  ell(p, vec3(5.5,0.,4.9), vec3(1.6,1.15,0.55), n, id, 2., zb);
  if(id < 0.) return false;
  // 回転を戻した法線
  n.xy = vec2(cy*n.x - sy*n.y, sy*n.x + cy*n.y);
  vec3 c = id > 1.5 ? vec3(1.0,0.48,0.08) : vec3(1.0,0.83,0.12);
  // 目
  if(id > 0.5 && id < 1.5){
    for(int s=0;s<2;s++){
      float side = s==0 ? 1. : -1.;
      float e = length(p - vec2(3.75, 1.55*side));
      if(e < 0.45) c = mix(vec3(0.05), vec3(1.), smoothstep(0.17,0.08,length(p - vec2(3.85, 1.45*side))));
    }
  }
  vec3 a = lin(c);
  float dif = max(dot(n, uL), 0.);
  float spec = pow(max(dot(reflect(-uL, n), vec3(0,0,1)), 0.), 45.);
  col = a*(ambCol()*0.9 + sunCol()*dif*uSun) + vec3(1.)*spec*0.7*uSun;
  zs = uDuck.z + zb*sc + p.x*uDuckP.x;
  alpha = 1.;
  return true;
}

void main(){
  vec2 w = (uM * vec3(gl_FragCoord.xy, 1.)).xy;
  float dap = dapple(w);
  float sun = uSun * mix(1.0, 0.48, dap);
  vec3 col;
  float groundZ = 3.0;
  float waterTop = -1.0;
  bool inside = w.x >= 0. && w.y >= 0. && w.x <= uGrid.x && w.y <= uGrid.y;
  if(!inside){
    col = outside(w, sun);
  } else {
    vec4 b = bic(w);
    float S = b.r, Rk = b.g, d = b.b - 0.02, wet = clamp(b.a, 0., 1.);
    float rockM = smoothstep(0.0, 0.45, Rk - S);
    float h = max(S, Rk);
    float e = 0.75;
    vec4 bx1 = bic(w+vec2(e,0.)), bx0 = bic(w-vec2(e,0.)), by1 = bic(w+vec2(0.,e)), by0 = bic(w-vec2(0.,e));
    float hx1 = max(bx1.r,bx1.g), hx0 = max(bx0.r,bx0.g), hy1 = max(by1.r,by1.g), hy0 = max(by0.r,by0.g);
    vec2 g = vec2(hx1-hx0, hy1-hy0)/(2.*e);
    vec3 n = normalize(vec3(-g*1.75, 1.));
    if(rockM > 0.){
      vec3 rn = vnd(w*0.9); vec3 rn2 = vnd(w*2.3+5.);
      n = normalize(n + rockM*vec3(-(rn.yz*0.55 + rn2.yz*0.25), 0.));
    }
    float lap = (hx1+hx0+hy1+hy0-4.*h)/(e*e);
    float ao = clamp(1. - lap*0.06, 0.8, 1.05);
    float de = min(min(w.x, w.y), min(uGrid.x-w.x, uGrid.y-w.y));
    ao *= mix(0.62, 1.0, smoothstep(0., 2.8, de));
    vec3 alb = mix(sandAlbedo(w, wet), rockAlbedo(w, wet), rockM);
    float sh = shadowAt(vec3(w, h + max(d,0.)*0.0 + 0.05));
    float os = objShadow(w, h + max(d, 0.));
    float dif = max(dot(n, uL), 0.);
    vec3 lit = alb*(ambCol()*ao + sunCol()*(dif*sun*sh*os*(0.85+0.15*ao) + 0.14*sun*ao));
    // 湿った砂のつや、乾いた砂のきらめき
    vec3 rf = reflect(-uL, n);
    lit += vec3(1.)*pow(max(rf.z,0.), 24.)*0.10*smoothstep(0.3,1.,wet)*sun*sh*(1.-rockM);
    float sp = hash12(floor(w*4.0));
    if(sp > 0.992 && wet < 0.3) lit += vec3(1.)*0.35*sun*sh*max(0., sin(uTime*2.5 + sp*400.))*(1.-rockM);
    lit += vec3(1.)*pow(max(rf.z,0.), 14.)*0.06*rockM*sun*sh;
    col = lit;
    groundZ = h;
    // 水
    if(d > 0.){
      vec4 vb = texture(uB, w/uGrid);
      vec2 v = vb.rg; float foam = vb.b;
      float sp2 = length(v);
      vec2 gw = vec2((hx1+bx1.b)-(hx0+bx0.b), (hy1+by1.b)-(hy0+by0.b))/(2.*e);
      float ph = uTime*0.7; float f1 = fract(ph), f2 = fract(ph + 0.5);
      vec2 adv = v*0.45;
      vec3 r1 = vnd(w*0.85 - adv*f1*2.2), r2 = vnd(w*0.85 - adv*f2*2.2 + 0.37);
      vec2 rip = mix(r1.yz, r2.yz, abs(1. - 2.*f1));
      vec3 r3 = vnd(w*0.42 + vec2(uTime*0.35, uTime*0.21));
      vec3 r4 = vnd(w*1.7 - vec2(uTime*0.5, -uTime*0.4));
      vec2 rn = rip*(0.10 + 0.05*min(sp2, 6.)) + r3.yz*0.07 + r4.yz*0.035;
      vec3 wn = normalize(vec3(-gw*0.8 - rn, 1.));
      float depth = d;
      vec3 tr = exp(-depth*vec3(0.36, 0.25, 0.22));
      // 水底のゆらめく光
      float ca = vn(w*0.7 + vec2(uTime*0.45, uTime*0.3) + rip*2.0);
      float cb = vn(w*0.9 - vec2(uTime*0.35, -uTime*0.25));
      float caus = smoothstep(0.55, 0.95, 1. - abs(ca - cb)*3.0) * smoothstep(4.5, 0.2, depth) * sh * (1. - dap);
      vec3 bottom = col*(0.92 + caus*0.6*sun);
      vec3 scatter = lin(vec3(0.27,0.43,0.46))*(ambCol()*0.9 + sunCol()*0.42*sun*sh*os);
      vec3 wc = bottom*tr + scatter*(1. - tr);
      float fres = 0.26 + 0.9*(1. - wn.z);
      float cl = smoothstep(0.45, 0.8, fbm(w*0.018 + wn.xy*2.5 + vec2(uTime*0.006, uTime*0.004)));
      vec3 refl = mix(lin(vec3(0.50,0.68,0.90)), lin(vec3(0.95,0.96,0.98)), cl) * mix(1.0, 0.75, dap);
      wc = mix(wc, refl*1.05, clamp(fres, 0., 0.55)*smoothstep(0.0, 0.4, depth));
      float spec = pow(max(dot(reflect(-uL, wn), vec3(0,0,1)), 0.), 160.);
      wc += sunCol()*spec*1.6*sun*sh*os;
      // 泡
      vec2 fq = w*1.4 - v*fract(uTime*0.5)*0.8;
      float fn = vn(fq) * vn(fq*2.3 + 7.0);
      float fm = clamp(foam*1.4, 0., 1.)*smoothstep(0.12, 0.35, fn + foam*0.15);
      wc = mix(wc, lin(vec3(0.96,0.95,0.92))*(ambCol() + sunCol()*0.6*sun*sh), fm*0.85);
      // 水ぎわ
      float a = smoothstep(0.0, 0.10, d);
      float rim = smoothstep(0.0, 0.05, d) * (1. - smoothstep(0.05, 0.28, d));
      float lap2 = 0.5 + 0.5*sin(uTime*1.8 + vn(w*0.3)*12.);
      wc = mix(wc, lin(vec3(0.97,0.97,0.94))*(ambCol()+sunCol()*0.5*sun), rim*0.22*lap2*smoothstep(0.35,0.7,vn(w*0.8+uTime*0.2)));
      col = mix(col*(1. - 0.25*smoothstep(0., 0.05, d)), wc, a);
      waterTop = h + d;
    }
  }
  // ボールとアヒル
  vec3 oc; float oz, oa;
  float sz = max(groundZ, waterTop);
  vec3 dc; float dz, da; bool dh = duckHit(w, dc, dz, da);
  vec3 bcol; float bz, ba; bool bh = ballHit(w, bcol, bz, ba);
  if(dh && bh){ if(bz > dz){ dh = false; } else { bh = false; } }
  if(dh || bh){
    oc = dh ? dc : bcol; oz = dh ? dz : bz; oa = dh ? da : ba;
    if(oz > groundZ - 0.3){
      if(waterTop > oz){
        float dd = waterTop - oz;
        vec3 tr = exp(-dd*vec3(0.62,0.50,0.46)*1.2);
        oc = oc*tr + lin(vec3(0.45,0.49,0.42))*ambCol()*(1. - tr);
        oc = mix(oc, skyCol(), 0.08);
      }
      // 水面との境目のふち
      if(waterTop > 0.){ float ring = smoothstep(0.25, 0.0, abs(waterTop - oz)); oc = mix(oc, lin(vec3(0.9,0.95,1.0))*1.2, ring*0.35); }
      col = mix(col, oc, oa);
    }
  }
  col = col/(1. + 0.10*col);
  col = pow(col, vec3(1./2.2));
  frag = vec4(col, 1.);
}`;

  function compile(gl, type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      const log = gl.getShaderInfoLog(s);
      throw new Error(log);
    }
    return s;
  }

  function create(canvas, sim) {
    const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, premultipliedAlpha: false, preserveDrawingBuffer: true });
    if (!gl) return null;
    const prog = gl.createProgram();
    gl.attachShader(prog, compile(gl, gl.VERTEX_SHADER, VS));
    gl.attachShader(prog, compile(gl, gl.FRAGMENT_SHADER, FS));
    gl.bindAttribLocation(prog, 0, 'aPos');
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
    gl.useProgram(prog);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    const NX = sim.NX, NY = sim.NY, N = sim.N;
    function mkTex(unit) {
      const t = gl.createTexture();
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, NX, NY, 0, gl.RGBA, gl.FLOAT, null);
      return t;
    }
    const texA = mkTex(0), texB = mkTex(1);
    const dataA = new Float32Array(N * 4), dataB = new Float32Array(N * 4);
    const U = {};
    ['uA', 'uB', 'uGrid', 'uM', 'uTime', 'uL', 'uSun', 'uBall', 'uBallR', 'uDuck', 'uDuckP', 'uTree'].forEach(n => U[n] = gl.getUniformLocation(prog, n));
    gl.uniform1i(U.uA, 0);
    gl.uniform1i(U.uB, 1);
    gl.uniform2f(U.uGrid, NX, NY);

    function upload() {
      const S = sim.S, R = sim.R, W = sim.W, WET = sim.WET, VX = sim.VX, VY = sim.VY, F = sim.FOAM;
      for (let k = 0, o = 0; k < N; k++, o += 4) {
        dataA[o] = S[k]; dataA[o + 1] = R[k]; dataA[o + 2] = W[k]; dataA[o + 3] = WET[k];
        dataB[o] = VX[k]; dataB[o + 1] = VY[k]; dataB[o + 2] = F[k];
      }
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, texA);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, NX, NY, gl.RGBA, gl.FLOAT, dataA);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, texB);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, NX, NY, gl.RGBA, gl.FLOAT, dataB);
    }

    function draw(u) {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniformMatrix3fv(U.uM, false, u.M);
      gl.uniform1f(U.uTime, u.time);
      gl.uniform3fv(U.uL, u.L);
      gl.uniform1f(U.uSun, u.sun);
      gl.uniform4fv(U.uBall, u.ball);
      gl.uniformMatrix3fv(U.uBallR, false, u.ballR);
      gl.uniform4fv(U.uDuck, u.duck);
      gl.uniform2fv(U.uDuckP, u.duckP);
      gl.uniform2fv(U.uTree, u.tree);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    return { gl, upload, draw };
  }

  root.GLR = { create };
})(window);
