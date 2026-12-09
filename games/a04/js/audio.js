'use strict';
// 効果音（すべて合成。音声ファイルなし）
const Sound = (() => {
  let ac = null, master = null, noiseBuf = null;
  let hoseGain = null, hoseFilter = null, hoseLevel = 0;
  let windGain = null;
  let birdTimer = 0;
  let lastGiggle = [0, 0, 0];

  function init() {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try { ac = new AC(); } catch (e) { ac = null; return; }
    master = ac.createGain();
    master.gain.value = 0.85;
    const comp = ac.createDynamicsCompressor();
    comp.threshold.value = -14; comp.ratio.value = 4;
    master.connect(comp); comp.connect(ac.destination);

    const len = ac.sampleRate * 2;
    noiseBuf = ac.createBuffer(1, len, ac.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;

    // ホースのシャーッという音（常時ループ、音量で出し入れ）
    const src = ac.createBufferSource();
    src.buffer = noiseBuf; src.loop = true;
    hoseFilter = ac.createBiquadFilter();
    hoseFilter.type = 'bandpass'; hoseFilter.frequency.value = 2400; hoseFilter.Q.value = 0.6;
    const hp = ac.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 600;
    hoseGain = ac.createGain(); hoseGain.gain.value = 0;
    src.connect(hoseFilter); hoseFilter.connect(hp); hp.connect(hoseGain); hoseGain.connect(master);
    src.start();

    // かすかな風
    const w = ac.createBufferSource(); w.buffer = noiseBuf; w.loop = true;
    const wf = ac.createBiquadFilter(); wf.type = 'lowpass'; wf.frequency.value = 380;
    windGain = ac.createGain(); windGain.gain.value = 0.025;
    w.connect(wf); wf.connect(windGain); windGain.connect(master);
    w.start();
  }

  const now = () => (ac ? ac.currentTime : 0);

  function noise(dur, type, freq, q, vol, attack = 0.005, t0 = 0, freqEnd = null) {
    if (!ac) return;
    const t = now() + t0;
    const s = ac.createBufferSource(); s.buffer = noiseBuf;
    const f = ac.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
    if (freqEnd) f.frequency.exponentialRampToValueAtTime(freqEnd, t + dur);
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(master);
    s.start(t, Math.random() * 1.5); s.stop(t + dur + 0.05);
  }

  function tone(freq, dur, type, vol, t0 = 0, freqEnd = null, attack = 0.005) {
    if (!ac) return;
    const t = now() + t0;
    const o = ac.createOscillator(); o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (freqEnd) o.frequency.exponentialRampToValueAtTime(freqEnd, t + dur);
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(master);
    o.start(t); o.stop(t + dur + 0.05);
  }

  // バシャッ
  function splash(size = 1) {
    if (!ac) return;
    noise(0.55 * size + 0.15, 'bandpass', 1700, 0.7, 0.5 * Math.min(1.2, size), 0.004, 0, 500);
    noise(0.3 * size + 0.1, 'lowpass', 500, 0.8, 0.35 * size, 0.004);
    const n = 3 + Math.floor(size * 4);
    for (let i = 0; i < n; i++) {
      const f = 900 + Math.random() * 1800;
      tone(f, 0.07, 'sine', 0.05, 0.08 + Math.random() * 0.45, f * 0.6);
    }
  }

  // 風船がパチン
  function pop() {
    if (!ac) return;
    noise(0.06, 'highpass', 2500, 0.5, 0.45, 0.001);
    tone(320, 0.06, 'triangle', 0.18, 0, 120, 0.001);
  }

  // どろがボトッ
  function plop(vol = 0.3) {
    if (!ac) return;
    tone(150, 0.18, 'sine', vol, 0, 55);
    noise(0.12, 'lowpass', 400, 1, vol * 0.5);
  }

  // ぴちょん
  function drip(vol = 0.06) {
    if (!ac) return;
    const f = 1100 + Math.random() * 700;
    tone(f, 0.09, 'sine', vol, 0, f * 0.55, 0.002);
  }

  function hose(level) {
    if (!ac || !hoseGain) return;
    level = Math.max(0, Math.min(1, level));
    if (Math.abs(level - hoseLevel) < 0.01) return;
    hoseLevel = level;
    hoseGain.gain.setTargetAtTime(level * 0.16, now(), 0.06);
  }
  function hoseHit(on) {
    if (!ac || !hoseFilter) return;
    hoseFilter.frequency.setTargetAtTime(on ? 1500 : 2600, now(), 0.1);
  }

  // こどもの「きゃっきゃっ」
  function giggle(idx = 0, force = false) {
    if (!ac) return;
    const t = now();
    if (!force && t - lastGiggle[idx] < 1.1) return;
    lastGiggle[idx] = t;
    const base = [880, 760, 980][idx % 3] * (0.95 + Math.random() * 0.1);
    const n = 3 + Math.floor(Math.random() * 3);
    for (let i = 0; i < n; i++) {
      const tt = i * (0.11 + Math.random() * 0.03);
      const f = base * (1 - i * 0.05);
      const o = ac.createOscillator(); o.type = 'triangle';
      const st = t + tt;
      o.frequency.setValueAtTime(f * 1.25, st);
      o.frequency.exponentialRampToValueAtTime(f * 0.85, st + 0.085);
      const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1800; bp.Q.value = 1.2;
      const g = ac.createGain();
      g.gain.setValueAtTime(0.0001, st);
      g.gain.exponentialRampToValueAtTime(0.22, st + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, st + 0.09);
      o.connect(bp); bp.connect(g); g.connect(master);
      o.start(st); o.stop(st + 0.12);
      noise(0.06, 'bandpass', 3000, 2, 0.04, 0.005, tt);
    }
  }

  // ぴかぴかになった音
  function chime(idx = 0) {
    if (!ac) return;
    const roots = [523.25, 587.33, 659.25];
    const r = roots[idx % 3];
    const notes = [1, 1.25, 1.5, 2];
    notes.forEach((m, i) => {
      tone(r * m, 0.9, 'sine', 0.14, i * 0.09);
      tone(r * m * 2, 0.5, 'sine', 0.04, i * 0.09);
    });
  }

  // さいごの虹のしぶき
  function finale() {
    if (!ac) return;
    noise(2.2, 'bandpass', 900, 0.5, 0.35, 0.25, 0, 3500);
    const scale = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.5, 1568];
    scale.forEach((f, i) => {
      tone(f, 1.2, 'sine', 0.12, 0.25 + i * 0.1);
      tone(f * 2, 0.6, 'triangle', 0.03, 0.25 + i * 0.1);
    });
    [523.25, 659.25, 783.99, 1046.5].forEach((f) => tone(f, 2.6, 'sine', 0.07, 1.25, null, 0.08));
  }

  // しゃわしゃわ（スプリンクラー）
  function sprinkle() {
    if (!ac) return;
    noise(0.25, 'highpass', 3000, 0.6, 0.06, 0.02);
    const f = 1800 + Math.random() * 1500;
    tone(f, 0.12, 'sine', 0.03, Math.random() * 0.1, f * 1.3);
  }

  // 小鳥のさえずり
  function bird() {
    if (!ac) return;
    const base = 2600 + Math.random() * 1400;
    const n = 2 + Math.floor(Math.random() * 4);
    for (let i = 0; i < n; i++) {
      const t0 = i * (0.09 + Math.random() * 0.05);
      tone(base * (1 + Math.random() * 0.15), 0.08, 'sine', 0.035, t0, base * 0.7, 0.01);
    }
  }

  function update(dt) {
    if (!ac) return;
    birdTimer -= dt;
    if (birdTimer <= 0) { bird(); birdTimer = 3 + Math.random() * 6; }
  }

  // ひゅっ（投げる音）
  function tossWhoosh() {
    if (!ac) return;
    noise(0.28, 'bandpass', 500, 1.2, 0.1, 0.06, 0, 1800);
  }

  return { init, tossWhoosh, splash, pop, plop, drip, hose, hoseHit, giggle, chime, finale, sprinkle, update, get ready() { return !!ac; } };
})();
