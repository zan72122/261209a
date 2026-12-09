// 音（すべてその場で合成）
(function (root) {
  'use strict';
  let ac = null, master = null, noiseBuf = null;
  let hoseGain = null, rushGain = null, rushFilter = null, windGain = null;
  let lastScrape = 0;

  function ensure() {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    const AC = root.AudioContext || root.webkitAudioContext;
    if (!AC) return;
    ac = new AC();
    const comp = ac.createDynamicsCompressor();
    comp.threshold.value = -14; comp.ratio.value = 4;
    comp.connect(ac.destination);
    master = ac.createGain(); master.gain.value = 0.9; master.connect(comp);
    noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // 風
    windGain = loopNoise('lowpass', 380, 0.7, 0.025);
    // ホースの水
    hoseGain = loopNoise('bandpass', 2600, 1.1, 0.035);
    // 流れの音
    const r = loopNoise('lowpass', 700, 0.8, 0.0, true);
    rushGain = r.g; rushFilter = r.f;
    birds();
  }
  function loopNoise(type, freq, q, gain, ret) {
    const src = ac.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
    src.playbackRate.value = 0.7 + Math.random() * 0.3;
    const f = ac.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = ac.createGain(); g.gain.value = gain;
    src.connect(f); f.connect(g); g.connect(master); src.start();
    return ret ? { g, f } : g;
  }
  function burst(type, f0, f1, q, dur, vol, delay) {
    if (!ac) return;
    const t = ac.currentTime + (delay || 0);
    const src = ac.createBufferSource(); src.buffer = noiseBuf;
    src.playbackRate.value = 0.8 + Math.random() * 0.4;
    const f = ac.createBiquadFilter(); f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(master);
    src.start(t, Math.random() * 1.5); src.stop(t + dur + 0.05);
  }
  function tone(type, f0, f1, dur, vol, delay, attack) {
    if (!ac) return;
    const t = ac.currentTime + (delay || 0);
    const o = ac.createOscillator(); o.type = type;
    o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + (attack || 0.008)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.05);
  }
  function birds() {
    const next = 7 + Math.random() * 12;
    setTimeout(() => {
      if (ac && ac.state === 'running') {
        const n = 2 + Math.floor(Math.random() * 3);
        const base = 2800 + Math.random() * 1200;
        for (let i = 0; i < n; i++) tone('sine', base, base * (1.15 + Math.random() * 0.2), 0.09, 0.025, i * 0.14);
      }
      birds();
    }, next * 1000);
  }

  const SND = {
    ensure,
    dig(a) { burst('bandpass', 1500, 500, 1.2, 0.2, 0.25 + 0.25 * a); tone('sine', 120, 60, 0.12, 0.12 * (0.5 + a)); },
    scrape(a) { if (!ac) return; const now = ac.currentTime; if (now - lastScrape < 0.05) return; lastScrape = now; burst('bandpass', 2000, 900, 1.5, 0.08, 0.07 + 0.1 * a); },
    thud(a) { tone('sine', 85, 45, 0.16, 0.18 * (0.5 + a)); burst('lowpass', 500, 150, 0.7, 0.18, 0.18 * (0.5 + a)); },
    whoosh() { burst('bandpass', 400, 1400, 0.8, 0.22, 0.05); },
    clink() { tone('sine', 2450, 2400, 0.35, 0.12); tone('sine', 3720, 3700, 0.22, 0.07); tone('triangle', 5150, 5100, 0.12, 0.04); burst('highpass', 4000, 3000, 0.7, 0.03, 0.12); },
    splash(a) { burst('highpass', 1200, 600, 0.7, 0.35, 0.18 * (0.4 + a)); for (let i = 0; i < 3; i++) tone('sine', 500 + Math.random() * 400, 1100 + Math.random() * 500, 0.06, 0.04, 0.05 + i * 0.07); },
    squeak() { if (!ac) return; const t = ac.currentTime; const o = ac.createOscillator(); o.type = 'sawtooth';
      o.frequency.setValueAtTime(1000, t); o.frequency.linearRampToValueAtTime(1450, t + 0.08); o.frequency.linearRampToValueAtTime(1250, t + 0.2); o.frequency.linearRampToValueAtTime(900, t + 0.3);
      const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1500; f.Q.value = 3;
      const g = ac.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.16, t + 0.02); g.gain.setValueAtTime(0.16, t + 0.22); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.32);
      o.connect(f); f.connect(g); g.connect(master); o.start(t); o.stop(t + 0.35); },
    bounce(a) { tone('sine', 220, 110, 0.13, 0.12 * (0.4 + a)); },
    tick() { tone('sine', 700, 500, 0.05, 0.05); burst('bandpass', 1400, 800, 1.5, 0.05, 0.05); },
    pop() { tone('sine', 600, 1300, 0.12, 0.08); },
    setFlow(hose, rush) {
      if (!ac) return;
      const t = ac.currentTime;
      hoseGain.gain.setTargetAtTime(0.02 + 0.03 * hose * (0.8 + 0.4 * Math.random()), t, 0.08);
      rushGain.gain.setTargetAtTime(Math.min(0.22, rush * 0.22), t, 0.3);
      rushFilter.frequency.setTargetAtTime(500 + rush * 700, t, 0.3);
    },
  };
  root.SND = SND;
})(window);
