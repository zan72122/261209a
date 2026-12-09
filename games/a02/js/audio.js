// 水鉄砲ジェット — 音（すべてその場で合成。声や音楽ファイルは使わない）
'use strict';
(function (A) {
  const AU = A.audio = { ready: false };
  const last = {};
  function setP(param, key, v, tc) {
    if (last[key] !== undefined && Math.abs(last[key] - v) < 0.004) return;
    last[key] = v;
    param.setTargetAtTime(v, AU.ctx.currentTime, tc || 0.05);
  }

  AU.init = function () {
    if (AU.ctx) {
      if (AU.ctx.state === 'suspended') AU.ctx.resume();
      return;
    }
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    let ctx;
    try { ctx = new Ctx(); } catch (e) { return; }
    AU.ctx = ctx;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16; comp.knee.value = 12; comp.ratio.value = 4; comp.attack.value = 0.005; comp.release.value = 0.2;
    const master = AU.master = ctx.createGain();
    master.gain.value = 0.8;
    master.connect(comp); comp.connect(ctx.destination);
    // 雑音（白・茶色）
    const sr = ctx.sampleRate, len = sr * 2;
    const wb = ctx.createBuffer(1, len, sr), wd = wb.getChannelData(0);
    for (let i = 0; i < len; i++) wd[i] = Math.random() * 2 - 1;
    const bb = ctx.createBuffer(1, len, sr), bd = bb.getChannelData(0);
    let lv = 0;
    for (let i = 0; i < len; i++) { lv = (lv + 0.02 * (Math.random() * 2 - 1)) / 1.02; bd[i] = lv * 3.5; }
    AU.white = wb; AU.brown = bb;
    const loop = (buf) => { const s = ctx.createBufferSource(); s.buffer = buf; s.loop = true; s.loopStart = Math.random(); s.start(0, Math.random() * 1.5); return s; };
    const gainN = (v) => { const g = ctx.createGain(); g.gain.value = v; return g; };
    const filt = (type, f, q) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; if (q != null) b.Q.value = q; return b; };

    // 水がちゃぷちゃぷ（いつも）
    const amb = loop(bb), ambF = filt('lowpass', 520), ambG = gainN(0.05);
    amb.connect(ambF); ambF.connect(ambG); ambG.connect(master);
    const lfo = ctx.createOscillator(), lfoG = gainN(0.025);
    lfo.frequency.value = 0.23; lfo.connect(lfoG); lfoG.connect(ambG.gain); lfo.start();
    // 風
    const wn = loop(wb), wF = filt('bandpass', 480, 0.5), wF2 = filt('lowpass', 1400);
    AU.windG = gainN(0);
    wn.connect(wF); wF.connect(wF2); wF2.connect(AU.windG); AU.windG.connect(master);
    const wl = ctx.createOscillator(), wlG = gainN(180); wl.frequency.value = 0.31; wl.connect(wlG); wlG.connect(wF.frequency); wl.start();
    // 水鉄砲の「しゃーっ」
    const jn = loop(wb), jH = filt('highpass', 650), jB = filt('bandpass', 2200, 0.7);
    AU.jetF = jB; AU.jetG = gainN(0);
    jn.connect(jH); jH.connect(jB); jB.connect(AU.jetG); AU.jetG.connect(master);
    // 水面に当たる「じゃばじゃば」
    const im = loop(wb), imF = filt('lowpass', 1100), imF2 = filt('highpass', 160);
    AU.impG = gainN(0);
    im.connect(imF); imF.connect(imF2); imF2.connect(AU.impG); AU.impG.connect(master);
    const imL = ctx.createOscillator(), imLG = gainN(350); imL.frequency.value = 7.3; imL.connect(imLG); imLG.connect(imF.frequency); imL.start();
    // デッキに当たる「ぱちぱち」
    const dk = loop(wb), dkF = filt('bandpass', 3400, 1.2);
    AU.deckG = gainN(0);
    dk.connect(dkF); dkF.connect(AU.deckG); AU.deckG.connect(master);
    // 物に当たる「ぱたぱた」
    const ht = loop(wb), htF = filt('bandpass', 1500, 2.0);
    AU.hitG = gainN(0);
    ht.connect(htF); htF.connect(AU.hitG); AU.hitG.connect(master);
    AU.ready = true;
  };

  function now() { return AU.ctx.currentTime; }
  function env(g, t0, a, peak, dec) {
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(peak, t0 + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + a + dec);
  }
  function tone(type, f0, f1, dur, peak, delay, dest) {
    const ctx = AU.ctx, t0 = now() + (delay || 0);
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t0);
    if (f1) o.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
    env(g, t0, 0.006, peak, dur);
    o.connect(g); g.connect(dest || AU.master);
    o.start(t0); o.stop(t0 + dur + 0.05);
  }
  function burst(type, f, q, dur, peak, delay, fEnd) {
    const ctx = AU.ctx, t0 = now() + (delay || 0);
    const s = ctx.createBufferSource(); s.buffer = AU.white;
    const b = ctx.createBiquadFilter(); b.type = type; b.frequency.setValueAtTime(f, t0); if (q != null) b.Q.value = q;
    if (fEnd) b.frequency.exponentialRampToValueAtTime(fEnd, t0 + dur);
    const g = ctx.createGain(); env(g, t0, 0.004, peak, dur);
    s.connect(b); b.connect(g); g.connect(AU.master);
    s.start(t0, Math.random() * 1.5); s.stop(t0 + dur + 0.05);
  }

  // ---- 続く音 ----
  AU.jet = function (pressure, strength) {
    const v = pressure > 0.01 ? (0.05 + 0.17 * strength) * pressure : 0;
    setP(AU.jetG.gain, 'jet', v, 0.03);
    setP(AU.jetF.frequency, 'jetf', 1500 + 2600 * strength, 0.05);
  };
  AU.impacts = function (water, deck, hit) {
    setP(AU.impG.gain, 'imp', Math.min(0.20, water * 0.05), 0.06);
    setP(AU.deckG.gain, 'deck', Math.min(0.10, deck * 0.04), 0.05);
    setP(AU.hitG.gain, 'hit', Math.min(0.10, hit * 0.04), 0.05);
  };
  AU.windLevel = function (a) { setP(AU.windG.gain, 'wind', a * 0.10, 0.3); };

  // ---- ひとつずつの音 ----
  AU.pump = function () { burst('bandpass', 2600, 1.5, 0.06, 0.12); tone('square', 220, 120, 0.03, 0.03); };
  AU.splash = function (v) {
    burst('lowpass', 2400, 0.7, 0.22, 0.25 * v, 0, 500);
    tone('sine', 340, 140, 0.12, 0.12 * v, 0.01);
  };
  AU.bump = function (v, pitch) {
    const p = pitch || 1;
    tone('sine', 175 * p, 105 * p, 0.22, 0.32 * v);
    tone('sine', 410 * p, 260 * p, 0.10, 0.08 * v);
    burst('lowpass', 420, 0.8, 0.08, 0.18 * v);
  };
  AU.wall = function (v) { AU.bump(v, 0.7); burst('lowpass', 1800, 0.7, 0.2, 0.16 * v, 0.02, 400); };
  AU.pon = function (v) { tone('sine', 520, 340, 0.13, 0.25 * v); tone('triangle', 1040, 700, 0.06, 0.05 * v); };
  AU.squeak = function (L) {
    const ctx = AU.ctx, t0 = now();
    const base = L > 0.2 ? 1000 : 1500;
    const o = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(base * 0.8, t0);
    o.frequency.linearRampToValueAtTime(base * 1.25, t0 + 0.08);
    o.frequency.linearRampToValueAtTime(base * 1.05, t0 + 0.22);
    f.type = 'bandpass'; f.frequency.value = base * 1.6; f.Q.value = 3;
    env(g, t0, 0.02, 0.13, 0.22);
    o.connect(f); f.connect(g); g.connect(AU.master);
    o.start(t0); o.stop(t0 + 0.3);
  };
  AU.pop = function () { tone('sine', 820, 190, 0.09, 0.3); burst('lowpass', 1500, 0.7, 0.15, 0.12, 0.05, 400); };
  AU.tie = function () {
    tone('triangle', 620, 940, 0.08, 0.16);
    tone('triangle', 700, 1080, 0.09, 0.16, 0.14);
    burst('bandpass', 2000, 2, 0.06, 0.06, 0.02);
  };
  const SCALE = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.7, 1318.5];
  AU.chime = function (i) {
    const f = SCALE[Math.min(SCALE.length - 1, i)];
    tone('sine', f, 0, 0.9, 0.20);
    tone('sine', f * 4.0, 0, 0.25, 0.04);
    tone('sine', f * 2.0, 0, 0.5, 0.05);
  };
  AU.fanfare = function () {
    [783.99, 1046.5, 1318.5, 1568.0].forEach((f, i) => {
      tone('sine', f, 0, 1.3, 0.14, 0.12 + i * 0.11);
      tone('triangle', f * 2, 0, 0.4, 0.03, 0.12 + i * 0.11);
    });
  };
})(window.A02);
