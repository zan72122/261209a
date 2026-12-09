'use strict';
// ---- 効果音（すべて WebAudio で合成。外部ファイルなし） ----
const SFX = (() => {
  let ctx = null, master = null, noiseBuf = null;
  let sprayG = null, sprayF = null, bodyG = null, windG = null, windF = null;
  let lastSplash = 0, lastDrip = 0, lastPop = 0, birdT = 3;

  function noiseSource() {
    const s = ctx.createBufferSource();
    s.buffer = noiseBuf; s.loop = true;
    return s;
  }

  function init() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try { ctx = new AC(); } catch (e) { ctx = null; return; }
    master = ctx.createGain(); master.gain.value = 0.9;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.ratio.value = 4;
    master.connect(comp); comp.connect(ctx.destination);

    const len = ctx.sampleRate * 2;
    noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;

    // シャワーの「シャー」
    const s1 = noiseSource();
    sprayF = ctx.createBiquadFilter(); sprayF.type = 'bandpass'; sprayF.frequency.value = 3000; sprayF.Q.value = 0.5;
    const lp1 = ctx.createBiquadFilter(); lp1.type = 'lowpass'; lp1.frequency.value = 7500;
    sprayG = ctx.createGain(); sprayG.gain.value = 0;
    s1.connect(sprayF); sprayF.connect(lp1); lp1.connect(sprayG); sprayG.connect(master); s1.start();
    // 体に当たる「パシャパシャ」の低め成分
    const s2 = noiseSource();
    const bp2 = ctx.createBiquadFilter(); bp2.type = 'bandpass'; bp2.frequency.value = 900; bp2.Q.value = 0.8;
    bodyG = ctx.createGain(); bodyG.gain.value = 0;
    s2.connect(bp2); bp2.connect(bodyG); bodyG.connect(master); s2.start(0.37);
    // そよ風
    const s3 = noiseSource();
    windF = ctx.createBiquadFilter(); windF.type = 'lowpass'; windF.frequency.value = 320;
    windG = ctx.createGain(); windG.gain.value = 0.02;
    s3.connect(windF); windF.connect(windG); windG.connect(master); s3.start(0.91);
  }

  function setSpray(level, hitting) {
    if (!ctx) return;
    const now = ctx.currentTime;
    sprayG.gain.setTargetAtTime(level * 0.16, now, 0.06);
    bodyG.gain.setTargetAtTime(level * hitting * 0.22, now, 0.08);
    sprayF.frequency.setTargetAtTime(2600 + 900 * (1 - hitting), now, 0.12);
  }

  function env(g, t0, a, peak, dur) {
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(peak, t0 + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  }

  function bell(freq, t0, vol, dur = 1.6) {
    const parts = [[1, 1], [2.76, 0.28], [5.4, 0.08]];
    for (const [m, v] of parts) {
      const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = freq * m;
      const g = ctx.createGain(); env(g, t0, 0.006, vol * v, dur / m * 1.2);
      o.connect(g); g.connect(master); o.start(t0); o.stop(t0 + dur + 0.1);
    }
  }

  function sparkle(big) {
    if (!ctx) return;
    const t = ctx.currentTime + 0.02;
    const notes = big ? [1047, 1319, 1568, 2093, 2637, 3136] : [1568, 2093, 2637];
    notes.forEach((f, i) => bell(f, t + i * 0.075, big ? 0.07 : 0.045));
  }

  function twinkle() {
    if (!ctx) return;
    bell(U.pick([2093, 2349, 2637, 3136, 3520]), ctx.currentTime + 0.01, 0.018, 0.9);
  }

  function sunrise() {
    if (!ctx) return;
    const t = ctx.currentTime + 0.05;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1400;
    lp.connect(master);
    [261.6, 329.6, 392.0, 523.3, 659.3].forEach((f, i) => {
      const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = f;
      o.detune.value = (i - 2) * 3;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.045, t + 1.4);
      g.gain.setValueAtTime(0.045, t + 2.6);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 6.0);
      o.connect(g); g.connect(lp); o.start(t); o.stop(t + 6.2);
    });
    [1568, 2093, 2637, 3136, 3951].forEach((f, i) => bell(f, t + 1.2 + i * 0.16, 0.035, 2.2));
  }

  function splash(v) {
    if (!ctx) return;
    const now = ctx.currentTime;
    if (now - lastSplash < 0.045) return;
    lastSplash = now;
    const s = ctx.createBufferSource(); s.buffer = noiseBuf;
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = U.rand(1200, 3800); f.Q.value = 1.2;
    const g = ctx.createGain(); env(g, now, 0.004, 0.05 * v + 0.01, 0.09);
    s.connect(f); f.connect(g); g.connect(master);
    s.start(now, Math.random() * 1.5, 0.12);
  }

  function drip() {
    if (!ctx) return;
    const now = ctx.currentTime;
    if (now - lastDrip < 0.08) return;
    lastDrip = now;
    const o = ctx.createOscillator(); o.type = 'sine';
    const f0 = U.rand(1300, 1900);
    o.frequency.setValueAtTime(f0, now);
    o.frequency.exponentialRampToValueAtTime(f0 * 0.45, now + 0.06);
    const g = ctx.createGain(); env(g, now, 0.003, 0.05, 0.08);
    o.connect(g); g.connect(master); o.start(now); o.stop(now + 0.1);
  }

  // 子どもが喜んだときの小さな木琴
  function pop() {
    if (!ctx) return;
    const now = ctx.currentTime;
    if (now - lastPop < 0.35) return;
    lastPop = now;
    const base = U.pick([784, 880, 988]);
    [base, base * 1.26].forEach((f, i) => {
      const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = f;
      const g = ctx.createGain(); env(g, now + i * 0.07, 0.004, 0.04, 0.22);
      o.connect(g); g.connect(master); o.start(now + i * 0.07); o.stop(now + i * 0.07 + 0.3);
    });
  }

  function step() {
    if (!ctx) return;
    const now = ctx.currentTime;
    const s = ctx.createBufferSource(); s.buffer = noiseBuf;
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 500;
    const g = ctx.createGain(); env(g, now, 0.004, 0.035, 0.07);
    s.connect(f); f.connect(g); g.connect(master); s.start(now, Math.random(), 0.1);
  }

  function chirp() {
    if (!ctx) return;
    let t = ctx.currentTime + 0.02;
    const n = 2 + ((Math.random() * 3) | 0);
    const base = U.rand(3200, 4200);
    for (let i = 0; i < n; i++) {
      const o = ctx.createOscillator(); o.type = 'sine';
      o.frequency.setValueAtTime(base, t);
      o.frequency.exponentialRampToValueAtTime(base * 1.35, t + 0.035);
      o.frequency.exponentialRampToValueAtTime(base * 0.9, t + 0.08);
      const g = ctx.createGain(); env(g, t, 0.006, 0.018, 0.09);
      o.connect(g); g.connect(master); o.start(t); o.stop(t + 0.1);
      t += U.rand(0.11, 0.17);
    }
  }

  function update(dt) {
    if (!ctx) return;
    const now = ctx.currentTime;
    windG.gain.setTargetAtTime(0.014 + 0.012 * (0.5 + 0.5 * Math.sin(G.t * 0.31)), now, 0.5);
    birdT -= dt;
    if (birdT <= 0) {
      chirp();
      birdT = G.changed ? U.rand(2.5, 6) : U.rand(6, 12);
    }
  }

  return { init, setSpray, sparkle, twinkle, sunrise, splash, drip, pop, step, chirp, update, get ready() { return !!ctx; } };
})();
