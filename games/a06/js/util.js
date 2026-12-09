'use strict';
// ---- 基本定数・数学 ----
const W = 1600, H = 1000;
const TABLE_Y = 780;
const TAU = Math.PI * 2;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const rand = (a, b) => a + Math.random() * (b - a);
const dist = (ax, ay, bx, by) => Math.hypot(bx - ax, by - ay);
const Ease = {
  outCubic: t => 1 - Math.pow(1 - t, 3),
  inOutSine: t => -(Math.cos(Math.PI * t) - 1) / 2,
  inOutCubic: t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2,
  outBack: t => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); },
};
function mulberry32(a) {
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

// ---- 色 ----
const _rgbCache = {};
function hexToRgb(hex) {
  if (_rgbCache[hex]) return _rgbCache[hex];
  let h = hex.replace('#', '');
  if (h.length === 3) h = h.split('').map(c => c + c).join('');
  const n = parseInt(h, 16);
  return (_rgbCache[hex] = [(n >> 16) & 255, (n >> 8) & 255, n & 255]);
}
function rgba(hex, a) { const c = hexToRgb(hex); return `rgba(${c[0]},${c[1]},${c[2]},${a})`; }
// amt>0 で明るく、<0 で暗く
function shade(hex, amt) {
  const c = hexToRgb(hex);
  const f = v => Math.round(amt >= 0 ? v + (255 - v) * amt : v * (1 + amt));
  return `rgb(${f(c[0])},${f(c[1])},${f(c[2])})`;
}
function mix(a, b, t) {
  const A = hexToRgb(a), B = hexToRgb(b);
  return `rgb(${Math.round(lerp(A[0], B[0], t))},${Math.round(lerp(A[1], B[1], t))},${Math.round(lerp(A[2], B[2], t))})`;
}

// ---- 形のヘルパ ----
function rrect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
// 柔らかい楕円の影
function softShadow(ctx, x, y, rx, ry, a) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, ry / rx);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
  g.addColorStop(0, `rgba(40,20,10,${a})`);
  g.addColorStop(0.6, `rgba(40,20,10,${a * 0.45})`);
  g.addColorStop(1, 'rgba(40,20,10,0)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(0, 0, rx, 0, TAU); ctx.fill();
  ctx.restore();
}
// 点列をなめらかに結ぶ（中点を通る二次曲線）
function smoothPath(ctx, pts, closed) {
  const n = pts.length;
  if (n < 2) return;
  if (closed) {
    const m0x = (pts[n - 1].x + pts[0].x) / 2, m0y = (pts[n - 1].y + pts[0].y) / 2;
    ctx.moveTo(m0x, m0y);
    for (let i = 0; i < n; i++) {
      const p = pts[i], q = pts[(i + 1) % n];
      ctx.quadraticCurveTo(p.x, p.y, (p.x + q.x) / 2, (p.y + q.y) / 2);
    }
  } else {
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < n - 1; i++) {
      const p = pts[i], q = pts[i + 1];
      ctx.quadraticCurveTo(p.x, p.y, (p.x + q.x) / 2, (p.y + q.y) / 2);
    }
    ctx.lineTo(pts[n - 1].x, pts[n - 1].y);
  }
}
// キラキラ（4つ角の光）
function sparkleShape(ctx, x, y, r, a) {
  ctx.save();
  ctx.translate(x, y);
  ctx.globalAlpha *= a;
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 1.2);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.25, 'rgba(255,250,220,0.8)');
  g.addColorStop(1, 'rgba(255,240,200,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(0, -r);
  ctx.quadraticCurveTo(r * 0.12, -r * 0.12, r, 0);
  ctx.quadraticCurveTo(r * 0.12, r * 0.12, 0, r);
  ctx.quadraticCurveTo(-r * 0.12, r * 0.12, -r, 0);
  ctx.quadraticCurveTo(-r * 0.12, -r * 0.12, 0, -r);
  ctx.fill();
  ctx.restore();
}
function heartShape(ctx, x, y, s) {
  ctx.beginPath();
  ctx.moveTo(x, y + s * 0.35);
  ctx.bezierCurveTo(x - s * 0.1, y + s * 0.2, x - s * 0.55, y + s * 0.05, x - s * 0.5, y - s * 0.25);
  ctx.bezierCurveTo(x - s * 0.45, y - s * 0.55, x - s * 0.05, y - s * 0.55, x, y - s * 0.25);
  ctx.bezierCurveTo(x + s * 0.05, y - s * 0.55, x + s * 0.45, y - s * 0.55, x + s * 0.5, y - s * 0.25);
  ctx.bezierCurveTo(x + s * 0.55, y + s * 0.05, x + s * 0.1, y + s * 0.2, x, y + s * 0.35);
  ctx.closePath();
}

// ---- 効果音（すべて合成。音声ファイルは使わない） ----
const Snd = {
  ac: null, master: null, ok: false,
  init() {
    try {
      if (!this.ac) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        this.ac = new AC();
        this.master = this.ac.createGain();
        this.master.gain.value = 0.5;
        const comp = this.ac.createDynamicsCompressor();
        this.master.connect(comp); comp.connect(this.ac.destination);
      }
      if (this.ac.state === 'suspended') this.ac.resume();
      this.ok = true;
    } catch (e) { this.ok = false; }
  },
  tone(freq, dur, type, vol, delay, slideTo) {
    if (!this.ok) return;
    const ac = this.ac, t0 = ac.currentTime + (delay || 0);
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(this.master);
    o.start(t0); o.stop(t0 + dur + 0.05);
  },
  bell(freq, delay, vol) {
    vol = vol || 0.18;
    this.tone(freq, 1.2, 'sine', vol, delay);
    this.tone(freq * 2.01, 0.6, 'sine', vol * 0.35, delay);
    this.tone(freq * 3.02, 0.3, 'sine', vol * 0.15, delay);
  },
  noise(dur, vol, f0, f1, delay) {
    if (!this.ok) return;
    const ac = this.ac, t0 = ac.currentTime + (delay || 0);
    const len = Math.floor(ac.sampleRate * dur);
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const src = ac.createBufferSource(); src.buffer = buf;
    const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 1.4;
    bp.frequency.setValueAtTime(f0, t0);
    bp.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + dur * 0.4);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(bp); bp.connect(g); g.connect(this.master);
    src.start(t0); src.stop(t0 + dur + 0.05);
  },
  pick() { this.tone(520, 0.14, 'sine', 0.22, 0, 900); },
  whoosh() { this.noise(0.55, 0.12, 500, 2200); },
  land() { this.bell(1046.5, 0, 0.16); this.bell(1318.5, 0.08, 0.14); this.bell(1568, 0.16, 0.13); },
  back() { this.tone(700, 0.1, 'triangle', 0.08, 0, 500); },
  match() {
    const n = [1046.5, 1318.5, 1568, 2093, 2637];
    n.forEach((f, i) => this.bell(f, i * 0.07, 0.12));
  },
  wake() {
    this.noise(1.6, 0.08, 300, 3000);
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => this.bell(f, 0.3 + i * 0.12, 0.14));
    this.tone(261.6, 2.2, 'sine', 0.08, 0.3);
    this.tone(392, 2.0, 'sine', 0.06, 0.4);
  },
  boop() { this.tone(880, 0.12, 'triangle', 0.1, 0, 1320); },
  giggle() {
    for (let i = 0; i < 4; i++) this.tone(900 + (i % 2) * 220, 0.07, 'sine', 0.07, i * 0.09, 1100 + (i % 2) * 200);
  },
  no() { this.tone(500, 0.1, 'sine', 0.08, 0, 420); this.tone(500, 0.1, 'sine', 0.08, 0.14, 420); },
  chirp(delay) {
    this.tone(3200, 0.07, 'sine', 0.035, delay, 4200);
    this.tone(3600, 0.06, 'sine', 0.03, (delay || 0) + 0.1, 4600);
  },
};
