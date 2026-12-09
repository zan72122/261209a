'use strict';
// ---- 落ち葉：山・舞い上がり・地面の絨毯・木からの落葉 ----
const LEAF_COLS = ['#c8321f', '#d9501e', '#e07a1f', '#e9a92a', '#b8401c', '#9c3a1a', '#d8b53a', '#a8602a'];
const Leaves = {
  sprites: [], list: [], pileIntact: true, burstT: -99, carpet: 0, pileCanvas: null, pileDirty: true,
  init() {
    // 葉のスプライト（もみじ・いちょう・桜の葉）
    for (let i = 0; i < 24; i++) {
      const kind = i % 3, col = LEAF_COLS[i % LEAF_COLS.length];
      this.sprites.push(this.makeSprite(kind === 1 ? 'ginkgo' : kind === 2 ? 'oval' : 'maple', kind === 1 ? '#e6b62c' : col, i));
    }
    // 山の葉
    const rnd = U.rng(7);
    for (let i = 0; i < 420; i++) {
      const u = rnd();
      const x = PILE_L + 10 + u * (PILE_R - PILE_L - 20);
      const d = 0.1 + rnd() * 0.85;
      const hgt = this.pileH(x, d);
      const y = GY - Math.pow(rnd(), 0.6) * hgt;
      this.list.push({ x, y, d, vx: 0, vy: 0, rot: rnd() * 6.28, vr: 0, flip: 1, fp: rnd() * 6, s: 20 + rnd() * 12,
        spr: (rnd() * this.sprites.length) | 0, st: 0, ph: rnd() * 6 });
    }
    this.list.sort((a, b) => b.d - a.d || a.y - b.y);
  },
  // 山の高さ（x と奥行き d に対して）
  pileH(x, d) {
    const u = U.clamp((x - PILE_L) / (PILE_R - PILE_L), 0, 1);
    const k = Math.pow(Math.sin(Math.PI * u), 0.7) * (1 - Math.pow(Math.abs(d - 0.52) * 2, 2) * 0.7);
    return 150 * Math.max(0, k);
  },
  makeSprite(kind, col, seed) {
    const S = 64, c = U.makeCanvas(S, S), g = c.getContext('2d');
    g.translate(S / 2, S / 2);
    const base = col;
    if (kind === 'maple') {
      g.beginPath();
      const lobes = [[-90, 1], [-45, 0.82], [0, 0.72], [-135, 0.82], [180, 0.72]];
      const pts = [];
      for (let a = 0; a < 360; a += 3) {
        const rad = (a - 90) * Math.PI / 180;
        let r = 8;
        for (const [la, lr] of lobes) {
          let da = Math.abs(((a - 90) - la + 540) % 360 - 180);
          r = Math.max(r, 26 * lr * Math.pow(Math.max(0, 1 - da / 34), 1.4) + 9);
        }
        r += (Math.sin(a * 0.9) * 0.8);
        pts.push([Math.cos(rad) * r, Math.sin(rad) * r * 0.95 - 2]);
      }
      pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]));
      g.closePath();
    } else if (kind === 'ginkgo') {
      g.beginPath(); g.moveTo(0, 22);
      g.quadraticCurveTo(-4, 4, -24, -10);
      g.quadraticCurveTo(-12, -26, 0, -22);
      g.quadraticCurveTo(12, -26, 24, -10);
      g.quadraticCurveTo(4, 4, 0, 22); g.closePath();
    } else {
      g.beginPath(); g.moveTo(0, -26);
      g.bezierCurveTo(16, -14, 14, 12, 0, 22);
      g.bezierCurveTo(-14, 12, -16, -14, 0, -26); g.closePath();
    }
    const gr = g.createLinearGradient(-20, -20, 20, 20);
    gr.addColorStop(0, U.shade(base, 1.18)); gr.addColorStop(1, U.shade(base, 0.78));
    g.fillStyle = gr; g.fill();
    g.save(); g.clip();
    // 斑点と葉脈
    const rnd = U.rng(seed * 13 + 1);
    for (let i = 0; i < 6; i++) {
      g.fillStyle = `rgba(${rnd() < 0.5 ? '90,40,10' : '250,210,90'},${0.12 + rnd() * 0.15})`;
      g.beginPath(); g.arc((rnd() - 0.5) * 30, (rnd() - 0.5) * 30, 3 + rnd() * 6, 0, 7); g.fill();
    }
    g.strokeStyle = 'rgba(80,30,10,0.35)'; g.lineWidth = 1.2;
    g.beginPath();
    if (kind === 'ginkgo') { for (let a = -50; a <= 50; a += 14) { const r = a * Math.PI / 180; g.moveTo(0, 20); g.lineTo(Math.sin(r) * 26, 20 - Math.cos(r) * 40); } }
    else if (kind === 'maple') { for (const a of [-90, -45, 0, -135, 180]) { const r = (a) * Math.PI / 180; g.moveTo(0, 4); g.lineTo(Math.cos(r) * 24, Math.sin(r) * 24); } }
    else { g.moveTo(0, 22); g.lineTo(0, -24); for (let k = -16; k < 16; k += 7) { g.moveTo(0, k); g.lineTo(10, k - 6); g.moveTo(0, k); g.lineTo(-10, k - 6); } }
    g.stroke(); g.restore();
    // 葉柄
    g.strokeStyle = U.shade(base, 0.6); g.lineWidth = 2;
    g.beginPath(); g.moveTo(0, kind === 'oval' ? 20 : 6); g.lineTo(0, 30); g.stroke();
    return c;
  },
  // 山をくずす（ボールが飛び込む／突風）
  burst(fromX, power, dir) {
    if (!this.pileIntact) return;
    this.pileIntact = false; this.burstT = World.t; this.pileDirty = true;
    for (const L of this.list) {
      if (L.st !== 0) continue;
      const rel = (L.x - fromX) / 150;
      L.vx = dir * U.rand(0, 90) * power + rel * U.rand(120, 330) + U.rand(-300, 180);
      L.vy = -U.rand(600, 1450) * power * (0.7 + 0.3 * (GY - L.y) / 150);
      L.vr = U.rand(-9, 9); L.st = 1;
      L.d = U.clamp(L.d + U.rand(-0.15, 0.15), 0.02, 0.98);
    }
    Snd.leaves(true);
    World.emit('burst', { x: fromX });
  },
  // 地面の葉をはね上げる
  kick(x, y, vx, strength) {
    let n = 0;
    for (const L of this.list) {
      if (L.st !== 2) continue;
      if (Math.abs(L.x - x) < R * 1.1 && Math.abs(L.d - BD) < 0.35 && Math.abs(L.y - y) < 40) {
        L.st = 1; L.vx = vx * U.rand(0.3, 0.8) + U.rand(-40, 40); L.vy = -U.rand(120, 300) * strength; L.vr = U.rand(-8, 8);
        if (++n > 6) break;
      }
    }
    if (n > 2 && Math.random() < 0.3) Snd.leaves(false);
    return n;
  },
  spawnFromTree() {
    const x = U.rand(1180, 1600), y = U.rand(170, 420);
    this.list.push({ x, y, d: U.rand(0.1, 0.95), vx: 0, vy: 20, rot: U.rand(0, 6), vr: U.rand(-3, 3), flip: 1, fp: U.rand(0, 6),
      s: 14 + Math.random() * 8, spr: (Math.random() * this.sprites.length) | 0, st: 1, ph: Math.random() * 6 });
    // 数が増えすぎたら古い地面の葉を再利用
    if (this.list.length > 560) {
      const i = this.list.findIndex(L => L.st === 2 && L.x > D_LIP_R);
      if (i >= 0) this.list.splice(i, 1);
    }
  },
  step(dt) {
    const t = World.t;
    let flying = 0;
    for (const L of this.list) {
      if (L.st === 1) {
        flying++;
        const w = World.windAt(L.x);
        L.vy += 900 * dt;
        // 空気抵抗（ひらひら）
        const drag = L.vy > 0 ? 4.5 : 1.6;
        L.vx += ((w - 0.45) * 50 - L.vx) * Math.min(1, drag * 0.35 * dt);
        L.vy -= L.vy * Math.min(1, drag * dt) * (L.vy > 70 ? 1 : 0.2);
        L.x += (L.vx + Math.sin(t * 3 + L.ph) * 60) * dt;
        L.y += L.vy * dt;
        L.rot += L.vr * dt; L.fp += dt * (4 + Math.abs(L.vr));
        L.flip = Math.cos(L.fp);
        const s = surfaceBelow(L.x, L.y - 30);
        if (L.vy > 0 && L.y >= s.y - 1) {
          L.y = s.y; L.st = 2; L.vx = 0; L.vy = 0; L.flip = 0.5 + 0.3 * Math.abs(Math.sin(L.ph));
          L.onWater = s.m === 'water';
        }
        if (L.x > 2700 || L.x < -700) L.st = 3;
      } else if (L.st === 2) {
        if (L.onWater) { L.y = waterY(L.x, t); L.rot += Math.sin(t * 0.7 + L.ph) * 0.002; }
        // 地面が消えたら（板が動いた等）また落ちる
        else if (Math.random() < 0.02) {
          const s = surfaceBelow(L.x, L.y - 4);
          if (s.y > L.y + 3) { L.st = 1; L.vy = 10; }
        }
        // 突風で舞う
        if (World.gust > 0.4 && Math.random() < 0.02 * World.gust && World.windAt(L.x) > 1.2) {
          L.st = 1; L.vy = -U.rand(150, 380); L.vx = U.rand(100, 300); L.vr = U.rand(-6, 6);
        }
      }
    }
    if (this.list.some(L => L.st === 3)) this.list = this.list.filter(L => L.st !== 3);
    // ボールが地面の葉を蹴る
    for (const b of World.balls) {
      const sp = Math.abs(b.vx);
      if (sp > 60 && b.y > GY - R - 6 && b.y < GY) this.kick(b.x + Math.sign(b.vx) * R * 0.6, GY, b.vx, Math.min(1.5, sp / 300));
      // 山に飛び込んだら崩れる（大きな変化）
      if (this.pileIntact && b.x > PILE_L + 10 && b.x < PILE_R && b.y > GY - 160 && b.speed() > 60 && !b.held) {
        this.burst(b.x, 1, Math.sign(b.vx) || 1);
        b.vx *= 0.45; b.vy = Math.min(b.vy, -120);
      }
    }
    // 右側の芝が葉でおおわれた度合い
    let n = 0;
    for (const L of this.list) if (L.st === 2 && L.x > PILE_L - 150 && L.x < BED_X) n++;
    this.carpet = Math.min(1, n / 160);
    return flying;
  },
};
