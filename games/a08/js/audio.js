'use strict';
// ---- 合成音（WebAudio）：ボールの弾む音、板の音、水、落ち葉、鳥 ----
const Snd = {
  ctx: null, master: null, noiseBuf: null, rollGain: null, windGain: null, ready: false,
  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = this.ctx = new AC();
    this.master = ctx.createGain(); this.master.gain.value = 0.8;
    const comp = ctx.createDynamicsCompressor();
    this.master.connect(comp); comp.connect(ctx.destination);
    // ノイズバッファ
    const len = ctx.sampleRate * 2;
    const buf = this.noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    let b = 0;
    for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; b = 0.97 * b + 0.03 * w; d[i] = w * 0.6 + b * 2.5; }
    // 転がり音（連続ノイズ＋ローパス）
    const rs = ctx.createBufferSource(); rs.buffer = buf; rs.loop = true;
    const rf = ctx.createBiquadFilter(); rf.type = 'lowpass'; rf.frequency.value = 320; rf.Q.value = 1.5;
    this.rollFilter = rf;
    this.rollGain = ctx.createGain(); this.rollGain.gain.value = 0;
    rs.connect(rf); rf.connect(this.rollGain); this.rollGain.connect(this.master); rs.start();
    // 風（ごく小さく）
    const ws = ctx.createBufferSource(); ws.buffer = buf; ws.loop = true; ws.playbackRate.value = 0.5;
    const wf = ctx.createBiquadFilter(); wf.type = 'bandpass'; wf.frequency.value = 500; wf.Q.value = 0.6;
    this.windGain = ctx.createGain(); this.windGain.gain.value = 0.0;
    ws.connect(wf); wf.connect(this.windGain); this.windGain.connect(this.master); ws.start();
    this.windFilter = wf;
    this.ready = true;
  },
  now() { return this.ctx.currentTime; },
  noise(t0, dur, type, freq, q, vol, freqEnd) {
    const ctx = this.ctx;
    const s = ctx.createBufferSource(); s.buffer = this.noiseBuf;
    s.playbackRate.value = 0.8 + Math.random() * 0.4;
    const f = ctx.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, t0); f.Q.value = q;
    if (freqEnd) f.frequency.exponentialRampToValueAtTime(freqEnd, t0 + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    s.connect(f); f.connect(g); g.connect(this.master);
    s.start(t0, Math.random() * 1.5); s.stop(t0 + dur + 0.05);
  },
  tone(t0, dur, f0, f1, vol, type = 'sine') {
    const ctx = this.ctx;
    const o = ctx.createOscillator(); o.type = type;
    o.frequency.setValueAtTime(f0, t0);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t0 + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(this.master); o.start(t0); o.stop(t0 + dur + 0.05);
  },
  // ボールが何かに当たった音。mat: wood/grass/concrete/brick
  bounce(strength, mat) {
    if (!this.ready) return;
    const t = this.now(), k = Math.min(1, strength / 900);
    if (k < 0.04) return;
    const v = 0.05 + 0.5 * k;
    if (mat === 'wood') {
      this.tone(t, 0.12, 230 + 60 * k, 140, v * 0.8);
      this.noise(t, 0.05, 'bandpass', 1400, 2.5, v * 0.5);
      this.tone(t, 0.07, 520, 400, v * 0.25, 'triangle');
    } else if (mat === 'grass') {
      this.tone(t, 0.1, 150 + 40 * k, 90, v * 0.7);
      this.noise(t, 0.07, 'lowpass', 900, 0.7, v * 0.35);
    } else { // concrete / brick
      this.tone(t, 0.09, 260 + 80 * k, 160, v * 0.6);
      this.noise(t, 0.04, 'bandpass', 2200, 1.5, v * 0.45);
    }
    // ゴムの「ぽん」
    this.tone(t, 0.16, 300 + 120 * k, 210, v * 0.35, 'sine');
  },
  splash(strength) {
    if (!this.ready) return;
    const t = this.now(), k = Math.min(1, strength / 900);
    this.noise(t, 0.45 + 0.3 * k, 'bandpass', 1800, 0.8, 0.25 + 0.4 * k, 500);
    this.noise(t, 0.2, 'lowpass', 400, 1, 0.3 * k + 0.1);
    for (let i = 0; i < 5; i++) {
      const tt = t + 0.08 + Math.random() * 0.4;
      const f = 500 + Math.random() * 700;
      this.tone(tt, 0.06, f, f * 1.8, 0.05 + 0.05 * Math.random());
    }
  },
  plop() { // 水面を軽くたたく
    if (!this.ready) return;
    const t = this.now();
    this.tone(t, 0.09, 380, 820, 0.12);
    this.noise(t, 0.15, 'bandpass', 1500, 1, 0.08);
  },
  leaves(big) {
    if (!this.ready) return;
    const t = this.now();
    if (big) {
      this.noise(t, 1.6, 'highpass', 2500, 0.5, 0.35, 5000);
      this.noise(t, 0.5, 'bandpass', 900, 0.8, 0.3);
      for (let i = 0; i < 14; i++) this.noise(t + Math.random() * 1.2, 0.12, 'highpass', 3000 + Math.random() * 2000, 0.8, 0.08);
    } else {
      this.noise(t, 0.35, 'highpass', 3000, 0.6, 0.08);
    }
  },
  plankLift() {
    if (!this.ready) return;
    const t = this.now();
    this.noise(t, 0.12, 'bandpass', 700, 3, 0.12);
    this.tone(t, 0.1, 180, 240, 0.08, 'triangle');
  },
  plankDrop() {
    if (!this.ready) return;
    const t = this.now();
    this.tone(t, 0.22, 120, 55, 0.6);
    this.noise(t, 0.12, 'bandpass', 600, 1.5, 0.35);
    this.tone(t + 0.07, 0.12, 100, 60, 0.2);
  },
  whoosh() {
    if (!this.ready) return;
    const t = this.now();
    this.noise(t, 0.5, 'bandpass', 400, 1.2, 0.12, 1400);
  },
  gust() {
    if (!this.ready) return;
    const t = this.now();
    this.noise(t, 2.5, 'bandpass', 300, 0.7, 0.18, 900);
  },
  chirp() {
    if (!this.ready) return;
    const t = this.now();
    const n = 2 + (Math.random() * 3 | 0);
    for (let i = 0; i < n; i++) {
      const tt = t + i * (0.11 + Math.random() * 0.05);
      const f = 3600 + Math.random() * 900;
      this.tone(tt, 0.07, f, f * 0.72, 0.035);
    }
  },
  flap() {
    if (!this.ready) return;
    const t = this.now();
    for (let i = 0; i < 4; i++) this.noise(t + i * 0.06, 0.05, 'bandpass', 1200, 1, 0.08);
  },
  // 毎フレーム：転がり音と風の量
  update(rollAmt, windAmt) {
    if (!this.ready) return;
    const t = this.now();
    this.rollGain.gain.setTargetAtTime(Math.min(0.35, rollAmt), t, 0.05);
    this.rollFilter.frequency.setTargetAtTime(220 + rollAmt * 600, t, 0.08);
    this.windGain.gain.setTargetAtTime(0.012 + windAmt * 0.05, t, 0.4);
  },
};
