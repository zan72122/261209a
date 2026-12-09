// a10 — 音（Web Audio でその場で合成。音声ファイルなし）
'use strict';
(function (A) {
  const U = A.U;
  const S = { ctx: null, ok: false };

  let master, verb, verbIn, noiseBuf;
  let breath = null, roll = null, amb = null;

  S.init = function () {
    if (S.ctx) { if (S.ctx.state === 'suspended') S.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = new AC();
    S.ctx = ctx;
    master = ctx.createGain();
    master.gain.value = 0.85;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.ratio.value = 3;
    master.connect(comp); comp.connect(ctx.destination);

    // 部屋の残響（短め）
    verb = ctx.createConvolver();
    const len = ctx.sampleRate * 1.6;
    const ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = ir.getChannelData(ch);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2);
    }
    verb.buffer = ir;
    verbIn = ctx.createGain(); verbIn.gain.value = 0.28;
    verbIn.connect(verb); verb.connect(master);

    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const nd = noiseBuf.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;

    // 息（吹いている間ずっと鳴る）
    breath = makeLoopNoise('bandpass', 1300, 0.6);
    const lowB = makeLoopNoise('lowpass', 420, 0.7);
    breath.low = lowB;
    // ころがる音
    roll = makeLoopNoise('bandpass', 520, 1.8);
    // 外のそよ風
    amb = makeLoopNoise('lowpass', 380, 0.5);
    amb.g.gain.value = 0.035;
    S.ok = true;
  };

  function makeLoopNoise(type, freq, q) {
    const ctx = S.ctx;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf; src.loop = true;
    src.playbackRate.value = 0.8 + Math.random() * 0.4;
    const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = ctx.createGain(); g.gain.value = 0;
    src.connect(f); f.connect(g); g.connect(master);
    src.start();
    return { src, f, g };
  }

  const out = (node, wet) => { node.connect(master); if (wet) { const s = S.ctx.createGain(); s.gain.value = wet; node.connect(s); s.connect(verbIn); } };

  // 息の強さ（0..1）を毎フレーム渡す
  S.breath = function (s, tone) {
    if (!S.ok) return;
    const t = S.ctx.currentTime;
    breath.g.gain.setTargetAtTime(s * s * 0.20 + (s > 0.01 ? 0.01 : 0), t, 0.035);
    breath.f.frequency.setTargetAtTime(900 + s * 900 + (tone || 0) * 300, t, 0.06);
    breath.low.g.gain.setTargetAtTime(Math.max(0, s - 0.45) * 0.30, t, 0.05);
  };
  S.rolling = function (v) {
    if (!S.ok) return;
    const t = S.ctx.currentTime;
    roll.g.gain.setTargetAtTime(U.clamp(v, 0, 1) * 0.09, t, 0.05);
    roll.f.frequency.setTargetAtTime(380 + v * 400, t, 0.1);
  };
  S.ambient = function (k) {
    if (!S.ok) return;
    amb.g.gain.setTargetAtTime(0.02 + k * 0.035, S.ctx.currentTime, 0.8);
  };

  function tone(freq, dur, opt) {
    if (!S.ok) return;
    opt = opt || {};
    const ctx = S.ctx, t = ctx.currentTime + (opt.delay || 0);
    const o = ctx.createOscillator();
    o.type = opt.type || 'sine';
    o.frequency.setValueAtTime(freq, t);
    if (opt.to) o.frequency.exponentialRampToValueAtTime(opt.to, t + (opt.glide || dur));
    const g = ctx.createGain();
    const v = opt.vol || 0.1;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(v, t + (opt.att || 0.005));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    let node = g;
    if (opt.lp) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = opt.lp; g.connect(f); node = f; }
    if (opt.pan !== undefined && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = opt.pan; node.connect(p); node = p; }
    out(node, opt.wet === undefined ? 0.5 : opt.wet);
    o.start(t); o.stop(t + dur + 0.05);
  }
  function noiseHit(dur, freq, q, vol, opt) {
    if (!S.ok) return;
    opt = opt || {};
    const ctx = S.ctx, t = ctx.currentTime + (opt.delay || 0);
    const src = ctx.createBufferSource(); src.buffer = noiseBuf;
    src.playbackRate.value = opt.rate || 1;
    const f = ctx.createBiquadFilter(); f.type = opt.type || 'bandpass'; f.frequency.value = freq; f.Q.value = q;
    if (opt.sweep) f.frequency.exponentialRampToValueAtTime(opt.sweep, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + (opt.att || 0.003));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g);
    out(g, opt.wet === undefined ? 0.3 : opt.wet);
    src.start(t, Math.random() * 1.5); src.stop(t + dur + 0.05);
  }

  const PENTA = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.5, 1568.0, 1760.0];

  // 綿毛がはなれる：かすかなきらめき
  let lastSeed = 0;
  S.seeds = function (n) {
    if (!S.ok) return;
    const now = S.ctx.currentTime;
    if (now - lastSeed < 0.07) return;
    lastSeed = now;
    const k = Math.min(3, 1 + (n / 10) | 0);
    for (let i = 0; i < k; i++) {
      const f = PENTA[5 + ((Math.random() * 5) | 0)] * 1.0;
      tone(f, 0.5 + Math.random() * 0.4, { vol: 0.018 + Math.min(0.02, n * 0.001), delay: i * 0.05 + Math.random() * 0.03, att: 0.01, wet: 0.9, pan: U.rand(-0.5, 0.5) });
    }
  };
  // 紙コップがゆれる：カタッ
  S.wobble = function (k) {
    noiseHit(0.05, 2600, 4, 0.05 * k + 0.015, { wet: 0.2 });
    tone(620 + Math.random() * 80, 0.06, { vol: 0.03 * k + 0.01, type: 'triangle', wet: 0.1 });
  };
  // 紙コップがたおれる：ポコン
  S.tip = function () {
    tone(330, 0.16, { to: 190, vol: 0.16, type: 'triangle', lp: 1800, wet: 0.25 });
    noiseHit(0.08, 1500, 1.5, 0.12, { wet: 0.2 });
    tone(250, 0.12, { to: 160, vol: 0.08, delay: 0.11, type: 'triangle', lp: 1400 });
  };
  // 紙コップが落ちる：ポトン
  S.fall = function (delay) {
    tone(190, 0.18, { to: 120, vol: 0.13, type: 'triangle', lp: 900, delay: delay || 0.35, wet: 0.35 });
    noiseHit(0.07, 900, 1.2, 0.07, { delay: (delay || 0.35) + 0.005 });
    tone(170, 0.1, { to: 120, vol: 0.05, type: 'triangle', lp: 700, delay: (delay || 0.35) + 0.16 });
  };
  // シャボン玉がふわっと浮く
  S.lift = function () {
    tone(560, 0.3, { to: 980, glide: 0.25, vol: 0.05, wet: 0.7 });
    tone(1400 + Math.random() * 300, 0.4, { vol: 0.02, delay: 0.08, wet: 0.9 });
  };
  // シャボン玉がはじける：ぷちっ
  S.pop = function () {
    noiseHit(0.03, 4200, 2, 0.08, { wet: 0.3 });
    tone(1900 + Math.random() * 600, 0.12, { vol: 0.03, wet: 0.6 });
  };
  // 細い茎がころがる
  S.stem = function () { noiseHit(0.06, 1800, 3, 0.03); };
  // テーブルがきれいになった
  S.clear = function () {
    [0, 2, 4, 7].forEach((n, i) => tone(PENTA[n], 1.2, { vol: 0.07, delay: i * 0.13, att: 0.01, wet: 0.8 }));
  };
  // ストローをシャボン液にひたす：ちゃぷ
  S.dip = function () {
    tone(700, 0.12, { to: 1300, glide: 0.1, vol: 0.06, wet: 0.4 });
    noiseHit(0.1, 1800, 2, 0.03, { delay: 0.02 });
  };
  // 大きなシャボン玉がふくらむ（毎フレーム）
  let growNode = null;
  S.grow = function (k, on) {
    if (!S.ok) return;
    const ctx = S.ctx, t = ctx.currentTime;
    if (!growNode) {
      const o1 = ctx.createOscillator(), o2 = ctx.createOscillator();
      o1.type = 'sine'; o2.type = 'sine';
      const g = ctx.createGain(); g.gain.value = 0;
      o1.connect(g); o2.connect(g);
      out(g, 0.9);
      o1.start(); o2.start();
      growNode = { o1, o2, g };
    }
    growNode.g.gain.setTargetAtTime(on ? 0.035 : 0, t, 0.08);
    growNode.o1.frequency.setTargetAtTime(330 + k * 330, t, 0.1);
    growNode.o2.frequency.setTargetAtTime(495 + k * 495 + 2, t, 0.1);
  };
  // 大きなシャボン玉がはなれて浮かぶ
  S.big = function () {
    const chord = [261.63, 329.63, 392.0, 523.25, 659.25, 783.99, 1046.5];
    chord.forEach((f, i) => tone(f, 3.5, { vol: 0.055, delay: i * 0.09, att: 0.02, wet: 1.0 }));
    for (let i = 0; i < 10; i++) tone(PENTA[(Math.random() * PENTA.length) | 0] * 2, 1.2, { vol: 0.02, delay: 0.6 + i * 0.17, wet: 1.0, pan: U.rand(-0.7, 0.7) });
    noiseHit(1.4, 2500, 0.6, 0.03, { att: 0.5, sweep: 6000, wet: 0.8 });
  };
  // きらきら（虹が揺れるときなど）
  S.twinkle = function () {
    tone(PENTA[5 + ((Math.random() * 5) | 0)] * 2, 0.9, { vol: 0.012, wet: 1, pan: U.rand(-0.8, 0.8) });
  };
  // 外の小鳥
  S.bird = function () {
    if (!S.ok) return;
    const base = 2600 + Math.random() * 1200;
    const n = 2 + ((Math.random() * 3) | 0);
    const pan = U.rand(-0.8, 0.2);
    for (let i = 0; i < n; i++) {
      tone(base, 0.09, { to: base * (1.25 + Math.random() * 0.3), glide: 0.06, vol: 0.016, delay: i * 0.13, wet: 0.5, pan });
    }
  };
  // 小さなシャボン玉が出る
  S.blowSmall = function () {
    tone(800 + Math.random() * 400, 0.18, { to: 1300 + Math.random() * 300, vol: 0.02, wet: 0.7 });
  };

  A.S = S;
})(window.A);
