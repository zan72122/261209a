'use strict';
// 音：すべてWebAudioで合成（ファイルなし）
(function () {
  const A15 = window.A15;
  let ac = null, master = null, noiseBuf = null, amb = null;

  function noise(sec) {
    const n = Math.floor(ac.sampleRate * sec);
    const b = ac.createBuffer(1, n, ac.sampleRate);
    const d = b.getChannelData(0);
    let last = 0;
    for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; last = last * 0.6 + w * 0.4; d[i] = last; }
    return b;
  }

  A15.audioStart = function () {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ac = new AC();
    master = ac.createGain();
    master.gain.value = 0.8;
    master.connect(ac.destination);
    noiseBuf = noise(2.5);
    // 水のちゃぷちゃぷ（ずっと鳴る）
    const src = ac.createBufferSource();
    src.buffer = noiseBuf; src.loop = true;
    const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 520; lp.Q.value = 0.7;
    const g = ac.createGain(); g.gain.value = 0.05;
    const lfo = ac.createOscillator(); lfo.frequency.value = 0.35;
    const lg = ac.createGain(); lg.gain.value = 0.025;
    lfo.connect(lg); lg.connect(g.gain);
    src.connect(lp); lp.connect(g); g.connect(master);
    src.start(); lfo.start();
    amb = { g, lp };
  };

  function burst(t0, dur, f0, f1, q, vol, type) {
    if (!ac) return;
    const t = ac.currentTime + (t0 || 0);
    const s = ac.createBufferSource();
    s.buffer = noiseBuf;
    const f = ac.createBiquadFilter();
    f.type = type || 'bandpass';
    f.Q.value = q;
    f.frequency.setValueAtTime(f0, t);
    f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(master);
    s.start(t, Math.random() * 1.5, dur + 0.05);
  }
  function tone(t0, dur, f0, f1, vol, type) {
    if (!ac) return;
    const t = ac.currentTime + (t0 || 0);
    const o = ac.createOscillator();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(f1, t + dur * 0.9);
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(master);
    o.start(t); o.stop(t + dur + 0.05);
  }

  A15.sfx = {
    // 押したとき：ざぶん＋ぽよん
    push() {
      burst(0, 0.5, 1400, 380, 0.9, 0.45);
      burst(0.03, 0.3, 3200, 1200, 1.2, 0.12);
      tone(0, 0.18, 190, 140, 0.22);
      tone(0.02, 0.12, 330, 260, 0.08, 'triangle');
    },
    // 足でぱしゃ
    kick() {
      burst(0, 0.13, 1800 + Math.random() * 800, 700, 1.4, 0.10);
      tone(0, 0.06, 520 + Math.random() * 120, 240, 0.04);
    },
    // 浮き輪どうしがぽよん
    bump() {
      tone(0, 0.16, 170, 240, 0.16);
      tone(0.07, 0.14, 240, 190, 0.1);
    },
    // 壁にとん
    wall() {
      tone(0, 0.2, 120, 90, 0.2);
      burst(0, 0.35, 900, 300, 0.8, 0.3);
    },
    // タップした水
    tap() {
      burst(0, 0.18, 2200, 800, 1.6, 0.14);
      tone(0, 0.08, 700 + Math.random() * 200, 300, 0.07);
    },
    // くすくす（かわいい短い音）
    giggle() {
      for (let i = 0; i < 4; i++) tone(i * 0.09, 0.08, 900 + i * 60 + Math.random() * 60, 1200 + i * 40, 0.05, 'triangle');
    },
    // 向こう岸！ 日がさす
    finale() {
      const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
      notes.forEach((n, i) => {
        tone(0.1 + i * 0.13, 1.6, n, n, 0.09, 'sine');
        tone(0.1 + i * 0.13, 0.9, n * 2, n * 2, 0.025, 'triangle');
      });
      for (let i = 0; i < 10; i++) tone(0.9 + i * 0.11, 0.5, 2000 + Math.random() * 1600, 2600 + Math.random() * 1200, 0.025, 'sine');
      burst(0, 1.2, 600, 4000, 0.5, 0.08, 'bandpass');
      burst(0.05, 0.6, 1200, 350, 0.9, 0.4);
    },
  };

  A15.audioSun = function (sun) {
    if (!amb) return;
    amb.lp.frequency.value = 520 + sun * 240;
  };
})();
