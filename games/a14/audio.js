/* a14 たいこポンッと豆はこび — 効果音（すべて WebAudio で合成） */
(function () {
  'use strict';
  const A = {};
  let ctx = null, master = null, noiseBuf = null, lastTick = 0;

  A.unlock = function () {
    try {
      if (!ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        ctx = new AC();
        const comp = ctx.createDynamicsCompressor();
        comp.threshold.value = -16; comp.knee.value = 12; comp.ratio.value = 4;
        comp.attack.value = 0.003; comp.release.value = 0.25;
        master = ctx.createGain(); master.gain.value = 0.85;
        master.connect(comp); comp.connect(ctx.destination);
        const len = ctx.sampleRate;
        noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
        const d = noiseBuf.getChannelData(0);
        for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
        // iOS 用の無音再生
        const s = ctx.createBufferSource(); s.buffer = ctx.createBuffer(1, 1, 22050);
        s.connect(ctx.destination); s.start(0);
      }
      if (ctx.state === 'suspended') ctx.resume();
    } catch (e) { /* 音が出なくても遊べる */ }
  };
  A.ready = function () { return !!ctx && ctx.state === 'running'; };

  function env(g, t, a, peak, dec) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + dec);
  }
  function osc(type, f0, f1, dur, t, peak, a) {
    const o = ctx.createOscillator(); o.type = type;
    o.frequency.setValueAtTime(f0, t);
    if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur * 0.6);
    const g = ctx.createGain(); env(g, t, a || 0.004, peak, dur);
    o.connect(g); g.connect(master);
    o.start(t); o.stop(t + (a || 0.004) + dur + 0.05);
  }
  function noise(t, dur, peak, ftype, freq, Q, a) {
    const s = ctx.createBufferSource(); s.buffer = noiseBuf;
    const f = ctx.createBiquadFilter(); f.type = ftype; f.frequency.value = freq;
    if (Q) f.Q.value = Q;
    const g = ctx.createGain(); env(g, t, a || 0.002, peak, dur);
    s.connect(f); f.connect(g); g.connect(master);
    s.start(t, Math.random() * 0.6); s.stop(t + (a || 0.002) + dur + 0.05);
  }

  // ドン（皮）／カッ（ふち）
  A.drum = function (p, rim) {
    if (!A.ready()) return;
    const t = ctx.currentTime + 0.004;
    p = Math.max(0.25, Math.min(1, p));
    if (rim) {
      noise(t, 0.06, 0.45 * p, 'bandpass', 2400, 3);
      osc('triangle', 1150, 950, 0.05, t, 0.16 * p, 0.001);
      osc('sine', 560, 500, 0.07, t, 0.12 * p, 0.001);
      return;
    }
    osc('sine', 120, 56, 1.0, t, 0.95 * p, 0.004);
    osc('sine', 196, 124, 0.32, t, 0.26 * p, 0.003);
    noise(t, 0.09, 0.42 * p, 'lowpass', 750, 0.7);
    noise(t, 0.025, 0.1 * p, 'bandpass', 1900, 1.2, 0.001);
  };

  // 豆が皮に当たる「ぱちっ」
  A.tick = function (v) {
    if (!A.ready()) return;
    const now = ctx.currentTime;
    if (now - lastTick < 0.024) return;
    lastTick = now;
    v = v == null ? 1 : Math.min(1, v);
    noise(now + 0.002, 0.022 + Math.random() * 0.02, 0.17 * v, 'bandpass', 2400 + Math.random() * 2400, 2.4, 0.001);
  };

  // 豆が跳びだす「ぽん」
  A.pop = function () {
    if (!A.ready()) return;
    const t = ctx.currentTime + 0.002;
    osc('sine', 520, 980, 0.12, t, 0.09, 0.004);
  };

  // お皿に入る「かちん」
  A.clink = function (v) {
    if (!A.ready()) return;
    const t = ctx.currentTime + 0.003;
    v = v == null ? 1 : v;
    const f = 2300 + Math.random() * 700;
    osc('sine', f, f, 0.34, t, 0.085 * v, 0.001);
    osc('sine', f * 1.51, f * 1.51, 0.22, t, 0.045 * v, 0.001);
    osc('sine', f * 2.39, f * 2.39, 0.13, t, 0.03 * v, 0.001);
    noise(t, 0.018, 0.1 * v, 'highpass', 3600, 0.7, 0.001);
  };

  // 枡が落ちる「ことん」
  A.thud = function (v) {
    if (!A.ready()) return;
    const t = ctx.currentTime + 0.003;
    v = v == null ? 1 : v;
    osc('sine', 175, 105, 0.24, t, 0.55 * v, 0.003);
    osc('triangle', 360, 310, 0.07, t, 0.14 * v, 0.001);
    noise(t, 0.08, 0.35 * v, 'lowpass', 1000, 0.8);
  };

  // 豆がこぼれる「ざざーっ」
  A.rush = function (dur) {
    if (!A.ready()) return;
    const t = ctx.currentTime + 0.01;
    const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 3200; f.Q.value = 0.6;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.22, t + 0.12);
    g.gain.setValueAtTime(0.22, t + dur * 0.5);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(master);
    s.start(t); s.stop(t + dur + 0.05);
  };

  // できあがりの「きらりん」
  A.chime = function () {
    if (!A.ready()) return;
    const t = ctx.currentTime + 0.01;
    const notes = [784, 988, 1175, 1568, 1976];
    notes.forEach(function (f, i) {
      osc('sine', f, f, 1.5, t + i * 0.12, 0.11, 0.004);
      osc('triangle', f * 2, f * 2, 0.4, t + i * 0.12, 0.025, 0.002);
    });
  };

  // スズメ「ちゅんちゅん」
  A.chirp = function () {
    if (!A.ready()) return;
    const t = ctx.currentTime + 0.01;
    const n = 2 + Math.floor(Math.random() * 2);
    for (let i = 0; i < n; i++) {
      const f = 3600 + Math.random() * 500;
      osc('sine', f, f * 1.35, 0.05, t + i * 0.1, 0.03, 0.004);
    }
  };

  window.A14Audio = A;
})();
