'use strict';
// ---- 体についた砂：部位ごとの小さなキャンバスに砂の膜を描き、水が当たったところを消していく ----
const DR = 1.3; // ローカル1単位あたりのピクセル
const DIRT_BOX = {
  legL: [-20, -12, 40, 184], legR: [-20, -12, 40, 184],
  armL: [-20, -20, 40, 146], armR: [-20, -20, 40, 146],
  body: [-72, -230, 144, 102],
  head: [-50, -392, 100, 96],
};
let SandTile = null;
function makeSandTile() {
  if (SandTile) return;
  const [c, x] = U.canvas(128, 128);
  x.fillStyle = 'rgb(176,148,104)'; x.fillRect(0, 0, 128, 128);
  const rnd = U.mulberry32(9);
  const pal = [[214, 190, 140], [170, 140, 94], [232, 218, 182], [146, 116, 76], [246, 240, 226], [118, 92, 60], [198, 170, 120], [96, 76, 52]];
  for (let i = 0; i < 7000; i++) {
    const col = pal[(rnd() * pal.length) | 0];
    x.fillStyle = U.rgba(col, 0.92);
    const sz = 0.7 + rnd() * 1.5;
    x.fillRect(rnd() * 128, rnd() * 128, sz, sz);
  }
  SandTile = c;
}

// 部位の形（描画と同じ形で砂をのせる）
const DirtShape = {
  leg(x, side) {
    x.beginPath();
    x.moveTo(-12.5, -8);
    x.bezierCurveTo(-14.5, 40, -12, 84, -10.5, 108);
    x.bezierCurveTo(-10, 126, -8.6, 140, -8, 151);
    x.lineTo(8, 151);
    x.bezierCurveTo(8.6, 140, 10, 126, 10.5, 108);
    x.bezierCurveTo(12, 84, 14.5, 40, 12.5, -8);
    x.closePath();
    x.ellipse(side * 3, 158, 14.5, 8.5, 0, 0, Math.PI * 2);
    for (let i = 0; i < 4; i++) { x.moveTo(side * 3 - 8 + i * 5.2 + 2.6, 164); x.ellipse(side * 3 - 8 + i * 5.2, 164, 2.6, 2.2, 0, 0, Math.PI * 2); }
  },
  arm(x) {
    x.beginPath();
    x.moveTo(-8.5, 8); x.bezierCurveTo(-9.8, 40, -8.2, 74, -7, 100);
    x.lineTo(7, 100); x.bezierCurveTo(8.2, 74, 9.8, 40, 8.5, 8); x.closePath();
    x.moveTo(10, 108); x.ellipse(0, 108, 10, 11.5, 0, 0, Math.PI * 2);
    x.moveTo(-13, -8); x.quadraticCurveTo(0, -16, 13, -8);
    x.lineTo(15.5, 36); x.quadraticCurveTo(0, 41, -15.5, 36); x.closePath();
  },
  body(x, skirt) {
    x.beginPath();
    if (skirt) {
      x.moveTo(-40, -216); x.lineTo(40, -216);
      x.bezierCurveTo(52, -184, 62, -152, 66, -134);
      x.lineTo(-66, -134);
      x.bezierCurveTo(-62, -152, -52, -184, -40, -216);
    } else {
      x.moveTo(-45, -216); x.lineTo(45, -216);
      x.lineTo(48, -148); x.quadraticCurveTo(27, -142, 3, -148);
      x.lineTo(0, -168); x.lineTo(-3, -148);
      x.quadraticCurveTo(-27, -142, -48, -148); x.closePath();
    }
    x.rect(-49, -232, 98, 24);
  },
};

class Dirt {
  constructor(kid) {
    makeSandTile();
    this.k = kid; this.parts = {};
    for (const name in DIRT_BOX) {
      const [x0, y0, w, h] = DIRT_BOX[name];
      const c = document.createElement('canvas');
      c.width = Math.ceil(w * DR); c.height = Math.ceil(h * DR);
      const x = c.getContext('2d', { willReadFrequently: true });
      const [tc, tx] = U.canvas(c.width, c.height);
      this.parts[name] = { name, x0, y0, w, h, c, x, tc, tx, data: null };
    }
    this.paintTemplates();
    this.reset();
    this.sum0 = this.measure();
    this.frac = 1;
  }

  frame(p, x) { x.setTransform(DR, 0, 0, DR, -p.x0 * DR, -p.y0 * DR); }

  paintTemplates() {
    const rnd = U.mulberry32(700 + this.k.id * 37);
    const skirt = this.k.L.bottom === 'skirt';
    for (const name in this.parts) {
      const p = this.parts[name], x = p.tx;
      x.save();
      this.frame(p, x);
      const blot = (cx, cy, r, a) => {
        const g = x.createRadialGradient(cx, cy, 0, cx, cy, r);
        g.addColorStop(0, `rgba(0,0,0,${a})`); g.addColorStop(1, 'rgba(0,0,0,0)');
        x.fillStyle = g; x.fillRect(cx - r, cy - r, r * 2, r * 2);
      };
      if (name === 'head') {
        // 顔には砂をつけない（よごれが病気やけがに見えないように）
      } else {
        if (name.startsWith('leg')) DirtShape.leg(x, name === 'legL' ? -1 : 1);
        else if (name.startsWith('arm')) DirtShape.arm(x);
        else DirtShape.body(x, skirt);
        x.clip();
        // しっかり付いている量（足元ほど多い）
        const g = x.createLinearGradient(0, p.y0, 0, p.y0 + p.h);
        if (name.startsWith('leg')) {
          g.addColorStop(0, 'rgba(0,0,0,0.30)'); g.addColorStop(0.35, 'rgba(0,0,0,0.42)');
          g.addColorStop(0.62, 'rgba(0,0,0,0.62)'); g.addColorStop(0.82, 'rgba(0,0,0,0.86)'); g.addColorStop(1, 'rgba(0,0,0,0.97)');
        } else if (name.startsWith('arm')) {
          g.addColorStop(0, 'rgba(0,0,0,0.12)'); g.addColorStop(0.45, 'rgba(0,0,0,0.38)'); g.addColorStop(1, 'rgba(0,0,0,0.88)');
        } else {
          g.addColorStop(0, 'rgba(0,0,0,0.18)'); g.addColorStop(0.3, 'rgba(0,0,0,0.36)'); g.addColorStop(1, 'rgba(0,0,0,0.62)');
        }
        x.fillStyle = g; x.fillRect(p.x0, p.y0, p.w, p.h);
        for (let i = 0; i < 9; i++) blot(p.x0 + rnd() * p.w, p.y0 + p.h * (0.3 + rnd() * 0.7), 8 + rnd() * 14, 0.35 + rnd() * 0.3);
        x.globalCompositeOperation = 'destination-out';
        for (let i = 0; i < 6; i++) blot(p.x0 + rnd() * p.w, p.y0 + rnd() * p.h * 0.8, 5 + rnd() * 9, 0.5);
      }
      // 砂の粒で色をつける
      x.globalCompositeOperation = 'source-in';
      x.setTransform(1, 0, 0, 1, 0, 0);
      x.fillStyle = x.createPattern(SandTile, 'repeat');
      x.fillRect(0, 0, p.c.width, p.c.height);
      // しめった砂のかたまりと大きめの粒
      x.globalCompositeOperation = 'source-atop';
      this.frame(p, x);
      const n = name === 'head' ? 6 : 26;
      for (let i = 0; i < n; i++) {
        const cx = p.x0 + rnd() * p.w, cy = p.y0 + p.h * (name === 'head' ? rnd() : 0.4 + rnd() * 0.6);
        x.fillStyle = rnd() > 0.5 ? 'rgba(138,110,74,0.75)' : 'rgba(236,224,196,0.8)';
        x.beginPath(); x.arc(cx, cy, 0.9 + rnd() * 1.4, 0, Math.PI * 2); x.fill();
      }
      x.restore();
    }
  }

  reset() {
    for (const n in this.parts) {
      const p = this.parts[n];
      p.x.globalCompositeOperation = 'source-over';
      p.x.setTransform(1, 0, 0, 1, 0, 0);
      p.x.clearRect(0, 0, p.c.width, p.c.height);
      p.x.drawImage(p.tc, 0, 0);
    }
  }

  regrow(a) {
    for (const n in this.parts) {
      const p = this.parts[n];
      p.x.setTransform(1, 0, 0, 1, 0, 0);
      p.x.globalAlpha = a; p.x.drawImage(p.tc, 0, 0); p.x.globalAlpha = 1;
    }
  }

  measure() {
    let sum = 0;
    for (const n in this.parts) {
      const p = this.parts[n];
      p.data = p.x.getImageData(0, 0, p.c.width, p.c.height).data;
      const d = p.data;
      for (let i = 3; i < d.length; i += 16) sum += d[i];
    }
    return sum;
  }

  sample(part, px, py) {
    const p = this.parts[part];
    if (!p.data) return 0;
    const ix = Math.floor((px - p.x0) * DR), iy = Math.floor((py - p.y0) * DR);
    if (ix < 0 || iy < 0 || ix >= p.c.width || iy >= p.c.height) return 0;
    return p.data[(iy * p.c.width + ix) * 4 + 3] / 255;
  }

  erase(part, px, py, r, a) {
    const p = this.parts[part], x = p.x;
    this.frame(p, x);
    x.globalCompositeOperation = 'destination-out';
    const g = x.createRadialGradient(px, py, 0, px, py, r);
    g.addColorStop(0, `rgba(0,0,0,${a})`); g.addColorStop(0.6, `rgba(0,0,0,${a * 0.6})`); g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g; x.fillRect(px - r, py - r, r * 2, r * 2);
    this.streak(part, px, py, a * 0.45, r * 0.45);
  }

  // 水が下へ流れて砂を少しずつ連れていく
  streak(part, px, py, a, hw = 7) {
    const p = this.parts[part], x = p.x;
    this.frame(p, x);
    x.globalCompositeOperation = 'destination-out';
    const bottom = p.y0 + p.h;
    const g = x.createLinearGradient(0, py, 0, bottom);
    g.addColorStop(0, `rgba(0,0,0,${a})`); g.addColorStop(1, `rgba(0,0,0,${a * 0.35})`);
    x.fillStyle = g;
    const wob = Math.sin(py * 0.3) * 2;
    x.beginPath();
    x.moveTo(px - hw, py); x.lineTo(px + hw, py);
    x.quadraticCurveTo(px + hw * 0.6 + wob, (py + bottom) / 2, px + hw * 0.7, bottom);
    x.lineTo(px - hw * 0.7, bottom);
    x.quadraticCurveTo(px - hw * 0.6 + wob, (py + bottom) / 2, px - hw, py);
    x.fill();
  }

  // 体のローカル座標（休めの姿勢）に水が当たった。その場所の砂の量（0..1）を返す
  wash(lx, ly, power) {
    const skirt = this.k.L.bottom === 'skirt';
    const a = U.clamp(0.27 * power, 0, 0.6), r = 26;
    let part, px, py;
    const headHit = (lx * lx) / (50 * 50) + ((ly + 342) * (ly + 342)) / (52 * 52) <= 1;
    if (headHit) { part = 'head'; px = lx; py = ly; }
    else if (Math.abs(lx) >= 44 && ly >= -292 && ly <= -160) { part = lx < 0 ? 'armL' : 'armR'; px = lx - PIV[part][0]; py = ly - PIV[part][1]; }
    else if (ly > (skirt ? -134 : -150)) { part = lx < 0 ? 'legL' : 'legR'; px = U.clamp(lx - PIV[part][0], -13, 13); py = ly + 165; }
    else { part = 'body'; px = lx; py = ly; }
    const amt = this.sample(part, px, py);
    this.erase(part, px, py, r, a);
    if (part === 'head') this.streak('body', lx * 0.7, -232, a * 0.45, 10);
    if (part === 'body' || part === 'head') {
      const leg = lx < 0 ? 'legL' : 'legR';
      this.streak(leg, U.clamp(lx - PIV[leg][0], -11, 11), -8, a * 0.5, 7);
    }
    return { part, px, py, amt };
  }

  rinseStep(dt) {
    for (const n in this.parts) {
      const p = this.parts[n];
      p.x.setTransform(1, 0, 0, 1, 0, 0);
      p.x.globalCompositeOperation = 'destination-out';
      p.x.fillStyle = `rgba(0,0,0,${Math.min(1, dt * 3.5)})`;
      p.x.fillRect(0, 0, p.c.width, p.c.height);
      p.x.globalCompositeOperation = 'source-over';
    }
  }

  clear() {
    for (const n in this.parts) {
      const p = this.parts[n];
      p.x.setTransform(1, 0, 0, 1, 0, 0);
      p.x.clearRect(0, 0, p.c.width, p.c.height);
    }
    this.frac = 0;
  }

  draw(ctx, part) {
    const p = this.parts[part];
    ctx.drawImage(p.c, p.x0, p.y0, p.w, p.h);
  }
}
