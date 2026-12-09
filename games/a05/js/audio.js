'use strict';
// 音：すべて WebAudio で合成（風の音・うちわの音・風鈴・風車のカラカラ）
(function () {
  const G = window.G;
  const A = (G.audio = { ctx: null, ready: false });
  let master, comp, noiseBuf, ambGain, ambFilter;
  const whirrs = [];

  function makeNoise(ac, sec) {
    const len = Math.floor(ac.sampleRate * sec);
    const buf = ac.createBuffer(2, len, ac.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      let b = 0;
      for (let i = 0; i < len; i++) {
        // 少しだけ低域寄りのノイズ
        const w = Math.random() * 2 - 1;
        b = b * 0.6 + w * 0.4;
        d[i] = b * 1.4;
      }
    }
    return buf;
  }

  A.unlock = function () {
    if (A.ctx) {
      if (A.ctx.state === 'suspended') A.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ac = (A.ctx = new AC());
    comp = ac.createDynamicsCompressor();
    comp.threshold.value = -16; comp.knee.value = 12; comp.ratio.value = 4;
    master = ac.createGain();
    master.gain.value = 0.9;
    master.connect(comp); comp.connect(ac.destination);
    noiseBuf = makeNoise(ac, 2.5);

    // 環境音：やわらかい外の空気
    const amb = ac.createBufferSource();
    amb.buffer = noiseBuf; amb.loop = true;
    ambFilter = ac.createBiquadFilter();
    ambFilter.type = 'lowpass'; ambFilter.frequency.value = 380; ambFilter.Q.value = 0.4;
    ambGain = ac.createGain(); ambGain.gain.value = 0.0;
    amb.connect(ambFilter); ambFilter.connect(ambGain); ambGain.connect(master);
    amb.start();

    // 風車のカラカラ音（3系統：自分・相手・庭）
    for (let i = 0; i < 3; i++) whirrs.push(makeWhirr(ac, i === 0 ? -0.5 : i === 1 ? 0.5 : 0));
    A.ready = true;
    if (ac.state === 'suspended') ac.resume();
  };

  function panner(ac, p) {
    if (ac.createStereoPanner) { const s = ac.createStereoPanner(); s.pan.value = p; return s; }
    const g = ac.createGain(); return g; // 古い環境はパンなし
  }

  function makeWhirr(ac, pan) {
    const src = ac.createBufferSource();
    src.buffer = noiseBuf; src.loop = true;
    src.loopStart = Math.random();
    const bp = ac.createBiquadFilter();
    bp.type = 'bandpass'; bp.frequency.value = 1500; bp.Q.value = 1.2;
    const g = ac.createGain(); g.gain.value = 0;
    // 羽根が空気を切る周期で音量をゆらす
    const lfo = ac.createOscillator(); lfo.type = 'triangle'; lfo.frequency.value = 4;
    const depth = ac.createGain(); depth.gain.value = 0;
    lfo.connect(depth); depth.connect(g.gain);
    const p = panner(ac, pan);
    src.connect(bp); bp.connect(g); g.connect(p); p.connect(master);
    src.start(); lfo.start();
    return { g, depth, lfo, bp };
  }

  // 毎フレーム：風車の回転数と周囲の風から音量を決める
  A.update = function (omegaP, omegaQ, omegaGarden, breeze) {
    if (!A.ready) return;
    const t = A.ctx.currentTime;
    const ws = [omegaP, omegaQ, omegaGarden];
    for (let i = 0; i < 3; i++) {
      const w = Math.abs(ws[i]);
      const lvl = G.clamp((w - 2) / 40, 0, 1);
      const base = (i === 2 ? 0.05 : 0.035) * lvl;
      whirrs[i].g.gain.setTargetAtTime(base * 0.55, t, 0.08);
      whirrs[i].depth.gain.setTargetAtTime(base * 0.45, t, 0.08);
      whirrs[i].lfo.frequency.setTargetAtTime(G.clamp((w * 4) / G.TAU, 1, 60), t, 0.08);
      whirrs[i].bp.frequency.setTargetAtTime(1100 + w * 25, t, 0.1);
    }
    ambGain.gain.setTargetAtTime(0.018 + breeze * 0.05, t, 0.5);
    ambFilter.frequency.setTargetAtTime(300 + breeze * 500, t, 0.5);
  };

  // ふわっと吹き抜ける風
  A.whoosh = function (strength, panFrom, panTo, dur) {
    if (!A.ready) return;
    const ac = A.ctx, t = ac.currentTime;
    dur = dur || 1.0;
    const src = ac.createBufferSource();
    src.buffer = noiseBuf; src.playbackRate.value = 0.9 + Math.random() * 0.2;
    const bp = ac.createBiquadFilter();
    bp.type = 'bandpass'; bp.Q.value = 0.8;
    bp.frequency.setValueAtTime(350, t);
    bp.frequency.linearRampToValueAtTime(900 + strength * 600, t + dur * 0.35);
    bp.frequency.linearRampToValueAtTime(420, t + dur);
    const g = ac.createGain();
    const peak = 0.16 + strength * 0.22;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + dur * 0.3);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    const p = panner(ac, panFrom);
    if (p.pan) { p.pan.setValueAtTime(panFrom, t); p.pan.linearRampToValueAtTime(panTo, t + dur); }
    src.connect(bp); bp.connect(g); g.connect(p); p.connect(master);
    src.start(t, Math.random() * 1.2, dur + 0.1);
  };

  // うちわを振る「ぱたっ」
  A.flap = function (pan) {
    if (!A.ready) return;
    const ac = A.ctx, t = ac.currentTime;
    const src = ac.createBufferSource(); src.buffer = noiseBuf;
    const lp = ac.createBiquadFilter(); lp.type = 'bandpass'; lp.frequency.value = 520; lp.Q.value = 0.9;
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.32, t + 0.05);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
    const p = panner(ac, pan);
    src.connect(lp); lp.connect(g); g.connect(p); p.connect(master);
    src.start(t, Math.random(), 0.35);
  };

  // 風鈴「ちりん」
  const bellNotes = [2093, 2349, 2637, 3136, 3520];
  A.chime = function (vel, pan) {
    if (!A.ready) return;
    const ac = A.ctx, t = ac.currentTime;
    vel = G.clamp(vel, 0.1, 1);
    const f = bellNotes[(Math.random() * bellNotes.length) | 0];
    const out = ac.createGain(); out.gain.value = 0.09 * vel;
    const p = panner(ac, pan || 0);
    out.connect(p); p.connect(master);
    const parts = [[1, 1, 2.2], [1.004, 0.6, 2.0], [2.32, 0.32, 0.9], [4.25, 0.14, 0.45], [6.1, 0.06, 0.25]];
    for (const [m, a, dec] of parts) {
      const o = ac.createOscillator(); o.type = 'sine'; o.frequency.value = f * m;
      const g = ac.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(a, t + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dec * (0.6 + vel * 0.6));
      o.connect(g); g.connect(out);
      o.start(t); o.stop(t + dec * 1.3 + 0.1);
    }
    // ガラスに当たる小さな音
    const src = ac.createBufferSource(); src.buffer = noiseBuf;
    const hp = ac.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 5000;
    const g2 = ac.createGain();
    g2.gain.setValueAtTime(0.15 * vel, t);
    g2.gain.exponentialRampToValueAtTime(0.0001, t + 0.03);
    src.connect(hp); hp.connect(g2); g2.connect(out);
    src.start(t, Math.random(), 0.05);
  };
})();
