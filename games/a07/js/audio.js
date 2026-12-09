'use strict';
// ---- 音（すべてその場で合成。お風呂場の響きつき） ----
const AU = { c: null, bus: null, noise: null, scrubG: null, scrubF: null, last: {} };

function auInit() {
  try {
    if (AU.c) { if (AU.c.state !== 'running') AU.c.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const c = new AC(); AU.c = c;
    const comp = c.createDynamicsCompressor();
    comp.threshold.value = -16; comp.knee.value = 12; comp.ratio.value = 5;
    comp.connect(c.destination);
    const master = c.createGain(); master.gain.value = 0.9; master.connect(comp);
    // お風呂場の残響
    const len = Math.floor(c.sampleRate * 1.3), ir = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = ir.getChannelData(ch);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3) * (i < 60 ? i / 60 : 1);
    }
    const conv = c.createConvolver(); conv.buffer = ir;
    const wet = c.createGain(); wet.gain.value = 0.34; conv.connect(wet); wet.connect(master);
    const bus = c.createGain(); bus.connect(master); bus.connect(conv); AU.bus = bus;
    const nb = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), nd = nb.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    AU.noise = nb;
    // 湯船のかすかな水音
    const amb = c.createBufferSource(); amb.buffer = nb; amb.loop = true;
    const af = c.createBiquadFilter(); af.type = 'lowpass'; af.frequency.value = 380;
    const ag = c.createGain(); ag.gain.value = 0.02;
    amb.connect(af); af.connect(ag); ag.connect(master); amb.start();
    const lfo = c.createOscillator(); lfo.frequency.value = 0.17;
    const lg = c.createGain(); lg.gain.value = 0.009; lfo.connect(lg); lg.connect(ag.gain); lfo.start();
    // ごしごし音
    const sc = c.createBufferSource(); sc.buffer = nb; sc.loop = true; sc.playbackRate.value = 0.7;
    const sf = c.createBiquadFilter(); sf.type = 'bandpass'; sf.frequency.value = 1400; sf.Q.value = 0.8;
    const sg = c.createGain(); sg.gain.value = 0;
    sc.connect(sf); sf.connect(sg); sg.connect(bus); sc.start();
    AU.scrubG = sg; AU.scrubF = sf;
  } catch (e) { AU.c = null; }
}
function auOK() { return !!(AU.c && AU.c.state === 'running'); }
function rateOK(key, gap) {
  const n = performance.now();
  if (AU.last[key] && n - AU.last[key] < gap) return false;
  AU.last[key] = n; return true;
}
function envG(g, t, a, peak, d) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + a);
  g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
}
function auScrub(v) {
  if (!auOK()) return;
  const now = AU.c.currentTime;
  AU.scrubG.gain.setTargetAtTime(v * 0.14, now, 0.05);
  AU.scrubF.frequency.setTargetAtTime(1000 + v * 900, now, 0.08);
}
function auPop(size = 10, vol = 1) {
  if (!auOK() || !rateOK('pop', 26)) return;
  const c = AU.c, t = c.currentTime, o = c.createOscillator(), g = c.createGain();
  const f = clamp(1800 - size * 28, 420, 1900) * rand(0.9, 1.12);
  o.type = 'sine';
  o.frequency.setValueAtTime(f * 0.6, t);
  o.frequency.exponentialRampToValueAtTime(f * 1.5, t + 0.05);
  envG(g, t, 0.003, 0.16 * vol, 0.07);
  o.connect(g); g.connect(AU.bus); o.start(t); o.stop(t + 0.12);
}
function auTiny() {
  if (!auOK() || !rateOK('tiny', 35)) return;
  const c = AU.c, t = c.currentTime, o = c.createOscillator(), g = c.createGain();
  o.type = 'sine'; o.frequency.setValueAtTime(rand(2200, 4200), t);
  envG(g, t, 0.002, 0.025, 0.025);
  o.connect(g); g.connect(AU.bus); o.start(t); o.stop(t + 0.05);
}
function auNote(f, t, dur, vol, type = 'sine') {
  const c = AU.c, o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t);
  envG(g, t, 0.01, vol, dur);
  o.connect(g); g.connect(AU.bus); o.start(t); o.stop(t + dur + 0.05);
}
function auChime(n = 5, base = 0) {
  if (!auOK()) return;
  const notes = [1046.5, 1174.7, 1318.5, 1568, 1760, 2093, 2349, 2637];
  const t = AU.c.currentTime;
  for (let i = 0; i < n; i++) {
    const f = notes[(base + i) % notes.length];
    auNote(f, t + i * 0.085, 0.9, 0.07);
    auNote(f * 2, t + i * 0.085, 0.4, 0.02, 'triangle');
  }
}
function auSqueak() {
  if (!auOK() || !rateOK('sq', 180)) return;
  const c = AU.c, t = c.currentTime;
  for (let k = 0; k < 2; k++) {
    const o = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain(), t0 = t + k * 0.16;
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(800, t0); o.frequency.linearRampToValueAtTime(1250, t0 + 0.06);
    o.frequency.linearRampToValueAtTime(950, t0 + 0.13);
    f.type = 'bandpass'; f.frequency.value = 1600; f.Q.value = 3;
    envG(g, t0, 0.01, 0.12, 0.12);
    o.connect(f); f.connect(g); g.connect(AU.bus); o.start(t0); o.stop(t0 + 0.16);
  }
}
function auDrip(vol = 1) {
  if (!auOK()) return;
  const c = AU.c, t = c.currentTime, o = c.createOscillator(), g = c.createGain();
  o.type = 'sine';
  o.frequency.setValueAtTime(700, t); o.frequency.exponentialRampToValueAtTime(1900, t + 0.035);
  envG(g, t, 0.003, 0.09 * vol, 0.07);
  o.connect(g); g.connect(AU.bus); o.start(t); o.stop(t + 0.1);
}
function auGiggle(p = 1) {
  if (!auOK() || !rateOK('gig', 900)) return;
  const c = AU.c, t = c.currentTime;
  for (let i = 0; i < 5; i++) {
    const t0 = t + i * 0.115, o = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain();
    const fr = (620 - i * 28) * p;
    o.type = 'triangle';
    o.frequency.setValueAtTime(fr * 0.9, t0); o.frequency.linearRampToValueAtTime(fr * 1.12, t0 + 0.03);
    o.frequency.linearRampToValueAtTime(fr * 0.86, t0 + 0.08);
    f.type = 'bandpass'; f.frequency.value = 1500 * p; f.Q.value = 1.2;
    envG(g, t0, 0.012, 0.16, 0.07);
    o.connect(f); f.connect(g); g.connect(AU.bus); o.start(t0); o.stop(t0 + 0.12);
  }
}
function auNoise(dur, f0, f1, vol, q = 0.7, type = 'lowpass') {
  const c = AU.c, t = c.currentTime, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
  s.buffer = AU.noise; f.type = type; f.Q.value = q;
  f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur * 0.7);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + dur * 0.35);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f); f.connect(g); g.connect(AU.bus); s.start(t); s.stop(t + dur + 0.05);
}
function auSplash(vol = 1) { if (auOK() && rateOK('spl', 120)) auNoise(0.25, 2600, 900, 0.12 * vol, 0.9, 'bandpass'); }
function auWhoosh() {
  if (!auOK()) return;
  auNoise(2.6, 180, 5200, 0.3, 0.6);
  for (let i = 0; i < 40; i++) setTimeout(() => { AU.last.pop = 0; auPop(rand(4, 30), 0.7); }, 200 + Math.random() * 2600);
  setTimeout(() => auChime(8, 0), 900);
}
