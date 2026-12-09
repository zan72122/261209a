// 水鉄砲ジェット — 絵（浮き輪・女の子・ボール・アヒル・トンボ・はしご・デッキの小物・水流）
'use strict';
(function (A) {
  const U = A.U, C = A.C;
  const Art = A.art = {};
  const SUN = [-0.2807, -0.4009, 0.8721];
  const VIEW = [0, 0.482, 0.876];
  const HV = (() => { const h = [SUN[0] + VIEW[0], SUN[1] + VIEW[1], SUN[2] + VIEW[2]]; const l = Math.hypot(h[0], h[1], h[2]); return [h[0] / l, h[1] / l, h[2] / l]; })();
  const SHX = -SUN[0] / SUN[2], SHY = -SUN[1] / SUN[2]; // 高さ1mあたりの影のずれ

  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h || w; return c; };

  // ---------------------------------------------------------------
  // 浮き輪のスプライト：模様（回る）× 陰影（固定）＋ つや（固定）
  // ---------------------------------------------------------------
  const SZ = 320, RC = 0.70, RT = 0.30;
  const PAL = {
    stripe: [[255, 72, 92], [255, 250, 244]],
  };
  function hsh(a, b) { return U.hash2(a * 1.731 + 0.37, b * 2.113 + 1.91); }
  function patColor(pat, u, w, rho, pxN) {
    const TAU = Math.PI * 2;
    const aaU = (du) => U.clamp(du * rho / pxN + 0.5, 0, 1); // ふちのなめらかさ
    let c = [255, 255, 255], a = 1;
    const mix = (c1, c2, t) => [c1[0] + (c2[0] - c1[0]) * t, c1[1] + (c2[1] - c1[1]) * t, c1[2] + (c2[2] - c1[2]) * t];
    if (pat === 'stripe') {
      const seg = u / TAU * 8, fr = seg - Math.floor(seg), idx = Math.floor(seg) % 2;
      const e = Math.min(fr, 1 - fr) * TAU / 8;
      const t = U.clamp(e * rho / pxN + 0.5, 0, 1);
      const c0 = PAL.stripe[idx], c1 = PAL.stripe[1 - idx];
      c = mix(c1, c0, 0.5 + 0.5 * t);
      // 空気の栓
      const du = U.angDiff(0.36, u) * rho, dw = (w - 0.40) * RT;
      const dd = Math.hypot(du, dw);
      if (dd < 0.05) c = dd < 0.032 ? [252, 252, 250] : mix([200, 205, 210], c, U.clamp((dd - 0.032) / 0.018, 0, 1));
    } else if (pat === 'orange') {
      c = [255, 146, 36];
      const s = 0.97 + 0.05 * Math.sin(u * 3 + w * 2);
      c = [c[0] * s, c[1] * s, c[2] * s];
      // 白い帯
      const band = Math.abs(w - 0.05);
      if (band < 0.12) c = mix([255, 246, 232], c, U.clamp((band - 0.10) / 0.02 + 0, 0, 1));
    } else if (pat === 'duck') {
      c = [255, 210, 40];
      // 羽のもよう（左右）
      for (const s of [Math.PI * 0.5, Math.PI * 1.5]) {
        const du = U.angDiff(s, u) / 0.55, dw = (w - 0.25) / 0.55;
        const d = du * du + dw * dw;
        if (d < 1) c = mix(c, [246, 178, 20], U.clamp((1 - d) * 3, 0, 0.7));
      }
    } else if (pat === 'melon') {
      if (w < -0.08) {
        c = [238, 62, 84];
        const n = 20, cell = u / TAU * n, ci = Math.floor(cell);
        for (const row of [-0.72, -0.38]) {
          for (const k of [ci, ci + 1]) {
            const cu = (k + 0.5 + (hsh(k, row) - 0.5) * 0.4 + (row < -0.5 ? 0.5 : 0)) / n * TAU;
            const du = U.angDiff(cu, u) * rho, dw = (w - row - (hsh(k + 9, row) - 0.5) * 0.15) * RT;
            const ang = cu, ca = Math.cos(0.3), sa = Math.sin(0.3);
            const x1 = du * ca - dw * sa, y1 = du * sa + dw * ca;
            const d = (x1 / 0.016) ** 2 + (y1 / 0.027) ** 2;
            if (d < 1) c = mix([48, 26, 22], c, U.clamp((d - 0.7) / 0.3, 0, 1));
          }
        }
      } else if (w < 0.14) {
        c = mix([236, 246, 210], [238, 62, 84], U.clamp((-0.04 - w) / 0.04, 0, 1));
      } else {
        c = mix([60, 168, 66], [236, 246, 210], U.clamp((0.18 - w) / 0.04, 0, 1));
        const s = Math.sin(u * 22 + Math.sin(w * 5 + u * 3) * 1.3);
        const t = U.clamp((s - 0.25) * 2.5, 0, 1);
        if (w > 0.18) c = mix(c, [24, 108, 44], t);
      }
    } else if (pat === 'glitter') {
      c = [150, 214, 255]; a = 0.40;
      const nu = 130, nw = 14;
      const cu = Math.floor(u / TAU * nu), cw = Math.floor((w + 1) / 2 * nw);
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
        const ku = cu + i, kw = cw + j;
        if (hsh(ku, kw) > 0.36) continue;
        const pu = (ku + hsh(ku + 3, kw)) / nu * TAU, pw = (kw + hsh(ku, kw + 5)) / nw * 2 - 1;
        const d = Math.hypot(U.angDiff(pu, u) * rho, (w - pw) * RT);
        const rr = 0.006 + hsh(ku + 1, kw + 1) * 0.006;
        if (d < rr) {
          const cols = [[255, 255, 255], [255, 170, 222], [255, 222, 120], [210, 236, 255]];
          c = cols[(hsh(ku + 7, kw + 2) * 4) | 0]; a = 0.95;
        }
      }
    } else if (pat === 'dots') {
      c = [168, 124, 250];
      const rows = [-0.55, 0.05, 0.62], n = 15;
      for (let r = 0; r < 3; r++) {
        const off = r % 2 ? 0.5 : 0;
        const cell = u / TAU * n - off, ci = Math.round(cell);
        const cu = (ci + off) / n * TAU;
        const d = Math.hypot(U.angDiff(cu, u) * rho, (w - rows[r]) * RT);
        if (d < 0.05) c = mix([255, 255, 255], c, U.clamp((d - 0.045) / 0.006, 0, 1));
      }
    } else if (pat === 'donut') {
      const top = 0.50 + 0.10 * Math.sin(u * 9) + 0.05 * Math.sin(u * 23);
      const bot = -0.72 + 0.06 * Math.sin(u * 11 + 1);
      if (w > top || w < bot) {
        c = [226, 170, 104];
        const s = 0.94 + 0.08 * hsh(Math.floor(u * 60), Math.floor(w * 20));
        c = [c[0] * s, c[1] * s, c[2] * s];
      } else {
        c = [255, 138, 186];
        const nu = 40, nw = 4;
        const cu = Math.floor(u / TAU * nu), cw = Math.floor((w + 1) / 2 * nw);
        for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
          const ku = cu + i, kw = cw + j;
          if (hsh(ku, kw) > 0.8) continue;
          const pu = (ku + hsh(ku + 3, kw)) / nu * TAU, pw = (kw + hsh(ku, kw + 5)) / nw * 2 - 1;
          if (pw > top - 0.08 || pw < bot + 0.08) continue;
          const du = U.angDiff(pu, u) * rho, dw = (w - pw) * RT;
          const ang = hsh(ku + 2, kw + 9) * Math.PI;
          const ca = Math.cos(ang), sa = Math.sin(ang);
          const x1 = du * ca + dw * sa, y1 = -du * sa + dw * ca;
          const qx = Math.max(Math.abs(x1) - 0.016, 0), d = Math.hypot(qx, y1);
          if (d < 0.0065) {
            const cols = [[255, 255, 255], [255, 226, 70], [90, 190, 255], [110, 214, 120], [255, 150, 60]];
            c = cols[(hsh(ku + 11, kw + 4) * 5) | 0];
          }
        }
        // フロスティングのふちの影
        const e = Math.min(top - w, w - bot);
        if (e < 0.05) c = mix([214, 104, 150], c, U.clamp(e / 0.05, 0, 1));
      }
    }
    // ぬい目（外がわ・内がわ）
    if (Math.abs(Math.abs(w) - 0.90) < 0.025) c = [c[0] * 0.9, c[1] * 0.9, c[2] * 0.9];
    return [c[0], c[1], c[2], a];
  }

  function ringAlbedo(pat) {
    const cv = mk(SZ), ctx = cv.getContext('2d'), img = ctx.createImageData(SZ, SZ), d = img.data;
    const pxN = 2 / SZ;
    for (let py = 0; py < SZ; py++) for (let px = 0; px < SZ; px++) {
      const nx = (px + 0.5) / SZ * 2 - 1, ny = (py + 0.5) / SZ * 2 - 1;
      const rho = Math.hypot(nx, ny);
      const edge = (RT - Math.abs(rho - RC)) / pxN; // 画素単位のふちまでの距離
      if (edge < -0.5) continue;
      const sa = U.clamp(edge + 0.5, 0, 1);
      let u = Math.atan2(ny, nx); if (u < 0) u += Math.PI * 2;
      const w = U.clamp((rho - RC) / RT, -1, 1);
      const c = patColor(pat, u, w, rho, pxN);
      const o = (py * SZ + px) * 4;
      d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2]; d[o + 3] = 255 * c[3] * sa;
    }
    ctx.putImageData(img, 0, 0);
    return cv;
  }
  let SHADE = null, SPEC = null;
  function ringLight() {
    SHADE = mk(SZ); SPEC = mk(SZ);
    const c1 = SHADE.getContext('2d'), c2 = SPEC.getContext('2d');
    const i1 = c1.createImageData(SZ, SZ), i2 = c2.createImageData(SZ, SZ);
    const pxN = 2 / SZ;
    for (let py = 0; py < SZ; py++) for (let px = 0; px < SZ; px++) {
      const nx = (px + 0.5) / SZ * 2 - 1, ny = (py + 0.5) / SZ * 2 - 1;
      const rho = Math.hypot(nx, ny);
      const edge = (RT - Math.abs(rho - RC)) / pxN;
      if (edge < -0.5) continue;
      const sa = U.clamp(edge + 0.5, 0, 1);
      const w = U.clamp((rho - RC) / RT, -1, 1);
      const cu = nx / (rho || 1), su = ny / (rho || 1);
      const nz = Math.sqrt(Math.max(0, 1 - w * w));
      const n = [w * cu, w * su, nz];
      const dif = Math.max(0, n[0] * SUN[0] + n[1] * SUN[1] + n[2] * SUN[2]);
      let sh = 0.50 + 0.58 * dif;
      if (w < -0.5) sh *= 1 - 0.32 * ((-0.5 - w) / 0.5) ** 2;
      if (w > 0.85) sh *= 1 - 0.12 * (w - 0.85) / 0.15;
      sh = Math.min(1, sh);
      const o = (py * SZ + px) * 4;
      i1.data[o] = i1.data[o + 1] = i1.data[o + 2] = sh * 255; i1.data[o + 3] = 255 * sa;
      const nh = Math.max(0, n[0] * HV[0] + n[1] * HV[1] + n[2] * HV[2]);
      const sp = Math.pow(nh, 130) * 0.75 + Math.pow(nh, 9) * 0.10 + Math.pow(Math.max(0, dif), 6) * 0.10;
      const rim = U.smooth(0.72, 1.0, w) * 0.20 * (0.5 + 0.5 * Math.max(0, su));
      const tot = Math.min(1, sp + rim);
      if (tot > 0.002) {
        i2.data[o] = (255 * sp + 140 * rim) / (sp + rim);
        i2.data[o + 1] = (255 * sp + 226 * rim) / (sp + rim);
        i2.data[o + 2] = 255;
        i2.data[o + 3] = 255 * tot * sa;
      }
    }
    c1.putImageData(i1, 0, 0); c2.putImageData(i2, 0, 0);
  }
  const ALB = {};
  function ringSprite(ring) {
    if (!ring.spr) {
      if (!ALB[ring.pattern]) ALB[ring.pattern] = ringAlbedo(ring.pattern);
      const comp = mk(SZ);
      ring.spr = { comp, cc: comp.getContext('2d'), rot: null };
    }
    const s = ring.spr;
    if (s.rot === null || Math.abs(s.rot - ring.rot) > 0.002) {
      const cc = s.cc, alb = ALB[ring.pattern];
      cc.setTransform(1, 0, 0, 1, 0, 0);
      cc.globalCompositeOperation = 'source-over';
      cc.clearRect(0, 0, SZ, SZ);
      cc.translate(SZ / 2, SZ / 2); cc.rotate(ring.rot); cc.drawImage(alb, -SZ / 2, -SZ / 2);
      cc.setTransform(1, 0, 0, 1, 0, 0);
      cc.globalCompositeOperation = 'multiply';
      cc.drawImage(SHADE, 0, 0);
      cc.globalCompositeOperation = 'destination-in';
      cc.translate(SZ / 2, SZ / 2); cc.rotate(ring.rot); cc.drawImage(alb, -SZ / 2, -SZ / 2);
      cc.setTransform(1, 0, 0, 1, 0, 0);
      cc.globalCompositeOperation = 'lighter';
      cc.drawImage(SPEC, 0, 0);
      cc.globalCompositeOperation = 'source-over';
      s.rot = ring.rot;
    }
    return s.comp;
  }
  const BASECOL = { stripe: [255, 90, 110], orange: [255, 150, 40], duck: [255, 210, 40], melon: [70, 170, 70], glitter: [160, 220, 255], dots: [168, 124, 250], donut: [255, 140, 186] };

  // ---------------------------------------------------------------
  // ビーチボール（1画素ずつ球を塗る）
  // ---------------------------------------------------------------
  const BSZ = 80;
  const ballCv = mk(BSZ), ballCtx = ballCv.getContext('2d'), ballImg = ballCtx.createImageData(BSZ, BSZ);
  const BCOL = [[236, 40, 48], [252, 252, 248], [36, 110, 226], [252, 252, 248], [255, 204, 30], [252, 252, 248]];
  function renderBall(b) {
    const M = b.M, d = ballImg.data;
    for (let py = 0; py < BSZ; py++) for (let px = 0; px < BSZ; px++) {
      const nx = (px + 0.5) / BSZ * 2 - 1, ny = (py + 0.5) / BSZ * 2 - 1;
      const r2 = nx * nx + ny * ny;
      const o = (py * BSZ + px) * 4;
      if (r2 > 1) { d[o + 3] = 0; continue; }
      const edge = (1 - Math.sqrt(r2)) * BSZ * 0.5;
      const nz = Math.sqrt(1 - r2);
      // ボールの中の座標へ
      const lx = M[0] * nx + M[3] * ny + M[6] * nz;
      const ly = M[1] * nx + M[4] * ny + M[7] * nz;
      const lz = M[2] * nx + M[5] * ny + M[8] * nz;
      let col;
      if (Math.abs(lz) > 0.94) col = lz > 0 ? [250, 250, 246] : [250, 250, 246];
      else {
        let lon = Math.atan2(ly, lx); if (lon < 0) lon += Math.PI * 2;
        col = BCOL[Math.floor(lon / (Math.PI * 2) * 6) % 6];
      }
      if (Math.abs(lz) > 0.94 && Math.abs(lz) < 0.955) col = [200, 200, 196];
      const dif = Math.max(0, nx * SUN[0] + ny * SUN[1] + nz * SUN[2]);
      const nh = Math.max(0, nx * HV[0] + ny * HV[1] + nz * HV[2]);
      const sh = 0.48 + 0.6 * dif;
      const sp = Math.pow(nh, 90) * 0.9 + Math.pow(nh, 10) * 0.08;
      d[o] = Math.min(255, col[0] * sh + 255 * sp);
      d[o + 1] = Math.min(255, col[1] * sh + 255 * sp);
      d[o + 2] = Math.min(255, col[2] * sh + 255 * sp);
      d[o + 3] = 255 * U.clamp(edge, 0, 1);
    }
    ballCtx.putImageData(ballImg, 0, 0);
    return ballCv;
  }

  // ---------------------------------------------------------------
  // デッキの小物（一度だけ描いておく）
  // ---------------------------------------------------------------
  const PPM = 220; // 1mあたりの画素
  const props = {};
  function rr(ctx, x, y, w, h, r) {
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h); ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r); ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.closePath();
  }
  function buildProps() {
    // バスタオル
    {
      const w = 1.25, h = 0.66, pad = 0.06;
      const cv = mk(Math.round((w + pad * 2) * PPM), Math.round((h + pad * 2) * PPM)), c = cv.getContext('2d');
      c.scale(PPM, PPM); c.translate(pad, pad);
      c.save(); c.translate(0.012, 0.02); c.fillStyle = 'rgba(40,30,20,0.22)'; rr(c, 0, 0, w, h, 0.03); c.fill(); c.restore();
      c.save(); rr(c, 0, 0, w, h, 0.03); c.clip();
      const cols = ['#33b6c9', '#ffffff', '#ffcc3d', '#ffffff', '#33b6c9', '#ffffff', '#ff7a7a', '#ffffff', '#33b6c9'];
      for (let i = 0; i < cols.length; i++) { c.fillStyle = cols[i]; c.fillRect(0, i * h / cols.length, w, h / cols.length + 0.002); }
      // しわ
      for (let i = 0; i < 6; i++) {
        const x = 0.1 + i * 0.2 + Math.sin(i * 7) * 0.05;
        const g = c.createLinearGradient(x - 0.06, 0, x + 0.06, 0);
        g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.5, 'rgba(0,0,0,0.10)'); g.addColorStop(0.62, 'rgba(255,255,255,0.18)'); g.addColorStop(1, 'rgba(0,0,0,0)');
        c.fillStyle = g; c.fillRect(x - 0.06, 0, 0.12, h);
      }
      // パイル地のざらざら
      for (let i = 0; i < 1800; i++) { c.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,0.10)' : 'rgba(0,0,0,0.06)'; c.fillRect(Math.random() * w, Math.random() * h, 0.006, 0.006); }
      c.restore();
      c.strokeStyle = 'rgba(255,255,255,0.8)'; c.lineWidth = 0.004;
      for (let i = 0; i < 40; i++) { const y = 0.02 + i * (h - 0.04) / 39; c.beginPath(); c.moveTo(-0.025, y); c.lineTo(0, y); c.moveTo(w, y); c.lineTo(w + 0.025, y); c.stroke(); }
      props.towel = { cv, w: w + pad * 2, h: h + pad * 2 };
    }
    // ビーチサンダル（子ども用）
    {
      const w = 0.30, h = 0.24, pad = 0.03;
      const cv = mk(Math.round((w + pad * 2) * PPM), Math.round((h + pad * 2) * PPM)), c = cv.getContext('2d');
      c.scale(PPM, PPM); c.translate(pad, pad);
      const sandal = (x, y, rot, flip) => {
        c.save(); c.translate(x, y); c.rotate(rot); if (flip) c.scale(1, -1);
        const L = 0.17, Wd = 0.068;
        const shape = () => { c.beginPath(); c.ellipse(0.045, 0, 0.05, Wd * 0.5, 0, Math.PI * 0.5, Math.PI * 1.5); c.ellipse(-0.045, 0.002, 0.045, Wd * 0.44, 0, Math.PI * 1.5, Math.PI * 0.5); c.closePath(); };
        c.save(); c.translate(0.006, 0.01); shape(); c.fillStyle = 'rgba(40,30,20,0.25)'; c.fill(); c.restore();
        shape(); c.fillStyle = '#ff8fb8'; c.fill();
        c.lineWidth = 0.008; c.strokeStyle = '#e86f9d'; c.stroke();
        shape(); c.save(); c.clip(); c.fillStyle = 'rgba(255,255,255,0.25)'; c.fillRect(-0.1, -0.05, 0.2, 0.02); c.restore();
        c.strokeStyle = '#ffffff'; c.lineWidth = 0.012; c.lineCap = 'round';
        c.beginPath(); c.moveTo(0.06, 0.0); c.quadraticCurveTo(0.02, -0.03, -0.01, -0.03); c.moveTo(0.06, 0.0); c.quadraticCurveTo(0.02, 0.03, -0.01, 0.03); c.stroke();
        c.fillStyle = '#ffffff'; c.beginPath(); c.arc(0.06, 0, 0.008, 0, 6.28); c.fill();
        c.restore();
        void L;
      };
      sandal(0.12, 0.07, -0.15, false);
      sandal(0.15, 0.16, 0.08, true);
      props.sandals = { cv, w: w + pad * 2, h: h + pad * 2 };
    }
    // ビート板
    {
      const w = 0.44, h = 0.29, pad = 0.04;
      const cv = mk(Math.round((w + pad * 2) * PPM), Math.round((h + pad * 2) * PPM)), c = cv.getContext('2d');
      c.scale(PPM, PPM); c.translate(pad, pad);
      const shape = () => { c.beginPath(); c.moveTo(0.02, 0); c.lineTo(w - 0.12, 0); c.quadraticCurveTo(w, 0, w, h / 2); c.quadraticCurveTo(w, h, w - 0.12, h); c.lineTo(0.02, h); c.quadraticCurveTo(0, h, 0, h - 0.02); c.lineTo(0, 0.02); c.quadraticCurveTo(0, 0, 0.02, 0); c.closePath(); };
      c.save(); c.translate(0.012, 0.02); shape(); c.fillStyle = 'rgba(40,30,20,0.25)'; c.fill(); c.restore();
      shape(); c.fillStyle = '#2f86e6'; c.fill();
      c.save(); shape(); c.clip();
      c.lineWidth = 0.03; c.strokeStyle = 'rgba(255,255,255,0.25)'; shape(); c.stroke();
      const g = c.createLinearGradient(0, 0, w, h); g.addColorStop(0, 'rgba(255,255,255,0.18)'); g.addColorStop(1, 'rgba(0,0,40,0.12)');
      c.fillStyle = g; c.fillRect(0, 0, w, h);
      for (let i = 0; i < 700; i++) { c.fillStyle = 'rgba(255,255,255,0.08)'; c.fillRect(Math.random() * w, Math.random() * h, 0.005, 0.005); }
      c.restore();
      props.board = { cv, w: w + pad * 2, h: h + pad * 2 };
    }
  }

  Art.init = function () {
    ringLight();
    buildProps();
    for (const p of ['stripe', 'donut', 'orange', 'duck', 'melon', 'glitter', 'dots']) ALB[p] = ringAlbedo(p);
  };

  // ---------------------------------------------------------------
  // 描く
  // ---------------------------------------------------------------
  let cam = null;
  const P2 = [0, 0];
  function pr(x, y, z) { P2[0] = (x - cam.x) * cam.S + cam.W / 2; P2[1] = (y - cam.y - z * C.K) * cam.S + cam.H / 2; return P2; }
  function prw(x, y, depth) { P2[0] = (x - cam.x) * cam.S + cam.W / 2; P2[1] = (y - cam.y + depth * C.KW) * cam.S + cam.H / 2; return P2; }

  function drawProp(ctx, p, x, y, rot) {
    const q = pr(x, y, C.ZD), S = cam.S;
    ctx.save(); ctx.translate(q[0], q[1]); ctx.rotate(rot);
    ctx.drawImage(p.cv, -p.w * S / 2, -p.h * S / 2, p.w * S, p.h * S);
    ctx.restore();
  }

  function metalStroke(ctx, pts, w) {
    const S = cam.S;
    const path = () => { ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); };
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    path(); ctx.strokeStyle = '#6f7a84'; ctx.lineWidth = w * S; ctx.stroke();
    path(); ctx.strokeStyle = '#cfd8df'; ctx.lineWidth = w * S * 0.62; ctx.stroke();
    ctx.save(); ctx.translate(-0.25 * w * S, -0.3 * w * S);
    path(); ctx.strokeStyle = 'rgba(255,255,255,0.95)'; ctx.lineWidth = w * S * 0.22; ctx.stroke();
    ctx.restore();
  }
  const LADDER_X = [3.95, 4.55];
  const RAIL = [[-0.62, 0.12], [-0.62, 0.50], [-0.58, 0.72], [-0.46, 0.84], [-0.28, 0.86], [-0.11, 0.76], [0.0, 0.58], [0.05, 0.36], [0.06, 0.12], [0.06, 0.0]];
  function drawLadderUnder(ctx, t) {
    const S = cam.S;
    ctx.save();
    ctx.globalAlpha = 0.55;
    for (const x of LADDER_X) {
      const pts = [];
      for (let d = 0; d <= 0.72; d += 0.06) {
        const q = prw(x + Math.sin(t * 2.2 + d * 9) * 0.006, 0.06, d);
        pts.push([q[0], q[1]]);
      }
      ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
      ctx.strokeStyle = '#8fb9c4'; ctx.lineWidth = 0.035 * S; ctx.lineCap = 'round'; ctx.stroke();
    }
    for (const d of [0.25, 0.52]) {
      const a = prw(LADDER_X[0], 0.12, d), ax = a[0], ay = a[1];
      const b = prw(LADDER_X[1], 0.12, d);
      ctx.fillStyle = '#a9cfd6';
      ctx.fillRect(ax, ay - 0.03 * S, b[0] - ax, 0.07 * S);
    }
    ctx.restore();
  }
  function drawLadderTop(ctx) {
    for (const x of LADDER_X) {
      const pts = RAIL.map(([y, z]) => { const q = pr(x, y, z); return [q[0], q[1]]; });
      metalStroke(ctx, pts, 0.042);
      // 根もと
      const q = pr(x, -0.62, C.ZD);
      ctx.fillStyle = '#9aa4ad'; ctx.beginPath(); ctx.ellipse(q[0], q[1], 0.035 * cam.S, 0.025 * cam.S, 0, 0, 6.28); ctx.fill();
    }
  }

  function drawRope(ctx, rp) {
    const S = cam.S, pts = rp.pts;
    const path = () => { ctx.beginPath(); for (let i = 0; i < pts.length; i++) { const q = pr(pts[i].x, pts[i].y, 0.01); if (i) ctx.lineTo(q[0], q[1]); else ctx.moveTo(q[0], q[1]); } };
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.save(); ctx.translate(0.004 * S, 0.012 * S); path(); ctx.strokeStyle = 'rgba(0,50,70,0.18)'; ctx.lineWidth = 0.026 * S; ctx.stroke(); ctx.restore();
    path(); ctx.strokeStyle = '#f3f5f2'; ctx.lineWidth = 0.022 * S; ctx.stroke();
    path(); ctx.setLineDash([0.022 * S, 0.026 * S]); ctx.strokeStyle = '#2f6fd8'; ctx.lineWidth = 0.016 * S; ctx.stroke(); ctx.setLineDash([]);
    if (rp.freeA) {
      const q = pr(pts[0].x, pts[0].y, 0.01);
      ctx.fillStyle = '#f3f5f2'; ctx.beginPath(); ctx.arc(q[0], q[1], 0.02 * S, 0, 6.28); ctx.fill();
    }
  }

  function drawRingUnder(ctx, b) {
    // 水の中に沈んでいる下半分（屈折して少し下にずれ、色がにじむ）
    const S = cam.S, c = BASECOL[b.pattern] || [200, 200, 200];
    const q = pr(b.x, b.y + b.r * 0.9 * C.KW + 0.015, 0);
    ctx.save();
    ctx.globalAlpha = b.pattern === 'glitter' ? 0.15 : 0.30;
    ctx.strokeStyle = U.rgba(c[0] * 0.55 + 40, c[1] * 0.55 + 90, c[2] * 0.55 + 100, 1);
    ctx.lineWidth = b.r * 1.8 * S;
    ctx.beginPath(); ctx.arc(q[0], q[1], (b.R - b.r) * S, 0, 6.283); ctx.stroke();
    ctx.restore();
  }
  function drawRing(ctx, b, t) {
    const S = cam.S;
    const comp = ringSprite(b);
    const sc = 1 + 0.12 * Math.sin(Math.min(1, 1 - b.bounce) * Math.PI) * (b.bounce > 0 ? 1 : 0);
    const lift = b.bounce > 0 ? Math.sin((1 - b.bounce) * Math.PI) * 0.10 : 0;
    const q = pr(b.x, b.y, b.z + lift);
    const D = b.R * 2 * S * sc;
    // 水ぎわの暗いふち
    ctx.save();
    ctx.strokeStyle = 'rgba(0,45,65,0.16)'; ctx.lineWidth = 0.035 * S;
    ctx.beginPath(); ctx.arc(q[0] + 0.006 * S, q[1] + 0.012 * S, b.R * S * 1.0, 0, 6.283); ctx.stroke();
    ctx.restore();
    ctx.drawImage(comp, q[0] - D / 2, q[1] - D / 2, D, D);
    if (b.pattern === 'duck') drawDuckHead(ctx, b, sc, lift);
  }
  function drawDuckHead(ctx, b, sc, lift) {
    const S = cam.S;
    const a = b.rot;
    const rr0 = (b.R - b.r) * 1.0;
    const hz = 0.24 + lift;
    const nk = pr(b.x + Math.cos(a) * rr0, b.y + Math.sin(a) * rr0, 0.10 + lift);
    const hd = pr(b.x + Math.cos(a) * (rr0 + 0.02), b.y + Math.sin(a) * (rr0 + 0.02), hz);
    const hx = hd[0], hy = hd[1];
    // 首
    ctx.strokeStyle = '#f2bd18'; ctx.lineWidth = 0.13 * S * sc; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(nk[0], nk[1]); ctx.lineTo(hx, hy); ctx.stroke();
    const R = 0.115 * S * sc;
    const g = ctx.createRadialGradient(hx - R * 0.35, hy - R * 0.45, R * 0.1, hx, hy, R);
    g.addColorStop(0, '#fff6b8'); g.addColorStop(0.45, '#ffd52e'); g.addColorStop(1, '#e8a90e');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(hx, hy, R, 0, 6.283); ctx.fill();
    // くちばし
    const bx = hx + Math.cos(a) * R * 1.0, by = hy + Math.sin(a) * R * 1.0;
    ctx.fillStyle = '#ff8a1c';
    ctx.beginPath(); ctx.ellipse(bx, by, R * 0.55, R * 0.36, a, 0, 6.283); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.beginPath(); ctx.ellipse(bx - R * 0.1, by - R * 0.12, R * 0.25, R * 0.12, a, 0, 6.283); ctx.fill();
    // 目
    for (const s of [-1, 1]) {
      const ex = hx + Math.cos(a) * R * 0.35 - Math.sin(a) * R * 0.55 * s, ey = hy + Math.sin(a) * R * 0.35 + Math.cos(a) * R * 0.55 * s - R * 0.15;
      ctx.fillStyle = '#1d1a1a'; ctx.beginPath(); ctx.arc(ex, ey, R * 0.17, 0, 6.283); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(ex - R * 0.05, ey - R * 0.06, R * 0.06, 0, 6.283); ctx.fill();
    }
  }

  // ---------------------------------------------------------------
  // 女の子
  // ---------------------------------------------------------------
  const SKIN = '#ffd3b6', SKIN_D = '#e4a585', SKIN_L = '#ffe6d4';
  function drawChildLegs(ctx, P, t) {
    const ch = P.child, S = cam.S, phi = ch.phi;
    const fx = Math.cos(phi), fy = Math.sin(phi), gx = -fy, gy = fx;
    const L = (lx, ly, d) => prw(P.x + fx * lx + gx * ly + Math.sin(t * 2 + d * 7) * 0.006, P.y + fy * lx + gy * ly, d);
    ctx.save();
    ctx.globalAlpha = 0.5;
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const kickA = Math.sin(ch.kick * 2.2) * 0.07;
    for (const s of [-1, 1]) {
      const k = kickA * s;
      const hip = L(0.02, 0.055 * s, 0.14), knee = L(0.20 + k * 0.3, 0.075 * s, 0.24 + k * 0.3), foot = L(0.12 + k, 0.08 * s, 0.50);
      const pts = [[hip[0], hip[1]], [knee[0], knee[1]], [foot[0], foot[1]]];
      ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); ctx.lineTo(pts[1][0], pts[1][1]); ctx.lineTo(pts[2][0], pts[2][1]);
      ctx.strokeStyle = '#b6cfc8'; ctx.lineWidth = 0.062 * S; ctx.stroke();
      ctx.strokeStyle = '#d3dccf'; ctx.lineWidth = 0.035 * S; ctx.stroke();
    }
    const hp = L(0.0, 0, 0.12);
    ctx.fillStyle = '#d9c77a'; ctx.beginPath(); ctx.ellipse(hp[0], hp[1], 0.085 * S, 0.075 * S, phi, 0, 6.283); ctx.fill();
    ctx.restore();
  }
  function limb(ctx, pts, w) {
    const S = cam.S;
    const path = () => { ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]); };
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    path(); ctx.strokeStyle = SKIN_D; ctx.lineWidth = w * S + 1.6; ctx.stroke();
    path(); ctx.strokeStyle = SKIN; ctx.lineWidth = w * S; ctx.stroke();
    ctx.save(); ctx.translate(-0.18 * w * S, -0.3 * w * S); path(); ctx.strokeStyle = SKIN_L; ctx.lineWidth = w * S * 0.35; ctx.stroke(); ctx.restore();
  }
  function drawChild(ctx, P, t) {
    const ch = P.child, S = cam.S, phi = ch.phi;
    const fx = Math.cos(phi), fy = Math.sin(phi), gx = -fy, gy = fx;
    const lift = P.bounce > 0 ? Math.sin((1 - P.bounce) * Math.PI) * 0.06 : 0;
    const bz = P.z + lift;
    const L = (lx, ly, z) => { const q = pr(P.x + fx * lx + gx * ly, P.y + fy * lx + gy * ly, z + bz); return [q[0], q[1]]; };
    const strength = U.clamp((ch.v - A.world.VMIN) / (A.world.VMAX - A.world.VMIN), 0, 1) * ch.pressure;
    const lean = -strength * 0.03; // 強く噴くと少しのけぞる
    // 体
    const tc = L(-0.01 + lean, 0, 0.09);
    ctx.save();
    ctx.fillStyle = 'rgba(0,40,60,0.18)';
    ctx.beginPath(); ctx.ellipse(tc[0] + 0.01 * S, tc[1] + 0.03 * S, 0.12 * S, 0.14 * S, phi, 0, 6.283); ctx.fill();
    let g = ctx.createRadialGradient(tc[0] - 0.03 * S, tc[1] - 0.05 * S, 0.01 * S, tc[0], tc[1], 0.14 * S);
    g.addColorStop(0, SKIN_L); g.addColorStop(0.7, SKIN); g.addColorStop(1, SKIN_D);
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.ellipse(tc[0], tc[1], 0.078 * S, 0.118 * S, phi, 0, 6.283); ctx.fill();
    // 水着（ひまわり色に白い水玉）
    const sc = L(-0.012 + lean, 0, 0.095);
    ctx.save();
    ctx.beginPath(); ctx.ellipse(sc[0], sc[1], 0.070 * S, 0.084 * S, phi, 0, 6.283); ctx.clip();
    g = ctx.createRadialGradient(sc[0] - 0.03 * S, sc[1] - 0.04 * S, 0.005 * S, sc[0], sc[1], 0.1 * S);
    g.addColorStop(0, '#fff09a'); g.addColorStop(0.6, '#ffd23f'); g.addColorStop(1, '#e8a913');
    ctx.fillStyle = g; ctx.fillRect(sc[0] - 0.12 * S, sc[1] - 0.12 * S, 0.24 * S, 0.24 * S);
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    for (const [dx, dy] of [[-0.04, -0.045], [0.0, 0.02], [0.035, -0.03], [-0.03, 0.05], [0.04, 0.055], [0.02, -0.07], [-0.05, 0.0]]) {
      const d = L(-0.012 + dx + lean, dy, 0.1);
      ctx.beginPath(); ctx.arc(d[0], d[1], 0.009 * S, 0, 6.283); ctx.fill();
    }
    ctx.restore();
    // 肩ひも
    ctx.strokeStyle = '#f0b400'; ctx.lineWidth = 0.014 * S; ctx.lineCap = 'round';
    for (const s of [-1, 1]) { const a = L(0.035 + lean, 0.06 * s, 0.11), b = L(-0.05 + lean, 0.06 * s, 0.11); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); }
    ctx.restore();

    // 水鉄砲（ポンプ式）
    const pumpOff = -Math.abs(Math.sin(ch.pump * Math.PI)) * 0.045;
    const gz = 0.15 + bz;
    const gc = pr(P.x, P.y, gz);
    const gcx = gc[0], gcy = gc[1];
    ctx.save();
    ctx.translate(gcx, gcy); ctx.rotate(phi); ctx.scale(S, S);
    const rrect = (x0, y0, x1, y1, r) => rr(ctx, x0, y0, x1 - x0, y1 - y0, r);
    ctx.fillStyle = 'rgba(0,40,60,0.20)'; rrect(0.12, -0.02, 0.58, 0.05, 0.02); ctx.fill();
    // ポンプのにぎり
    ctx.fillStyle = '#8ad93a'; rrect(0.27 + pumpOff, -0.032, 0.38 + pumpOff, 0.032, 0.012); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.3)'; rrect(0.28 + pumpOff, -0.028, 0.37 + pumpOff, -0.012, 0.006); ctx.fill();
    // 筒
    let gg = ctx.createLinearGradient(0, -0.022, 0, 0.022);
    gg.addColorStop(0, '#7cc0ff'); gg.addColorStop(0.35, '#2c84ea'); gg.addColorStop(1, '#1554a8');
    ctx.fillStyle = gg; rrect(0.10, -0.021, 0.52, 0.021, 0.012); ctx.fill();
    // ノズル
    ctx.fillStyle = '#ff8a1c'; rrect(0.51, -0.017, 0.575, 0.017, 0.008); ctx.fill();
    ctx.fillStyle = '#c95a05'; ctx.beginPath(); ctx.arc(0.572, 0, 0.006, 0, 6.283); ctx.fill();
    // 水タンク（すけて水が見える）
    ctx.fillStyle = 'rgba(215,240,255,0.75)'; rrect(0.08, -0.042, 0.26, 0.042, 0.03); ctx.fill();
    const lvl = 0.6 + Math.sin(t * 3 + ch.pump) * 0.04;
    ctx.save(); rrect(0.08, -0.042, 0.26, 0.042, 0.03); ctx.clip();
    ctx.fillStyle = 'rgba(70,160,235,0.6)'; ctx.fillRect(0.08, -0.042 + 0.084 * (1 - lvl), 0.18, 0.084);
    ctx.restore();
    ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 0.006; ctx.beginPath(); ctx.moveTo(0.11, -0.028); ctx.lineTo(0.22, -0.028); ctx.stroke();
    ctx.strokeStyle = 'rgba(30,90,160,0.5)'; ctx.lineWidth = 0.004; rrect(0.08, -0.042, 0.26, 0.042, 0.03); ctx.stroke();
    ctx.restore();

    // うで
    const sh1 = L(0.0 + lean, 0.105, 0.12), sh2 = L(0.0 + lean, -0.105, 0.12);
    const grip = L(0.17, 0.03, 0.15), pump = L(0.325 + pumpOff, -0.012, 0.14);
    const el1 = L(0.10 + lean * 0.5, 0.15, 0.11);
    let el2 = L(0.18 + pumpOff * 0.6, -0.13, 0.11);
    let hand2 = pump;
    if (ch.reach > 0 && ch.grab) {
      const tgt = pr(ch.grab.x, ch.grab.y, 0.03);
      hand2 = [U.lerp(pump[0], tgt[0], ch.reach), U.lerp(pump[1], tgt[1], ch.reach)];
      el2 = [U.lerp(el2[0], (sh2[0] + hand2[0]) / 2, ch.reach), U.lerp(el2[1], (sh2[1] + hand2[1]) / 2, ch.reach)];
    }
    limb(ctx, [sh1, el1, grip], 0.046);
    limb(ctx, [sh2, el2, hand2], 0.046);
    for (const h of [grip, hand2]) {
      ctx.fillStyle = SKIN_D; ctx.beginPath(); ctx.arc(h[0], h[1], 0.029 * S, 0, 6.283); ctx.fill();
      ctx.fillStyle = SKIN; ctx.beginPath(); ctx.arc(h[0] - 0.003 * S, h[1] - 0.004 * S, 0.025 * S, 0, 6.283); ctx.fill();
    }

    // 頭
    drawHead(ctx, P, L(-0.02 + lean * 1.5, 0, 0.27), t, strength);
  }
  function drawHead(ctx, P, hc, t, strength) {
    const ch = P.child, S = cam.S, phi = ch.phi;
    const R = 0.088 * S;
    const [hx, hy] = hc;
    const K = C.K;
    // 頭の向きのベクトル（少し上向き）
    const pitch = 0.30;
    const nf = [Math.cos(phi) * Math.cos(pitch), Math.sin(phi) * Math.cos(pitch), Math.sin(pitch)];
    const off = (n) => [n[0] * R, (n[1] - n[2] * K) * R];
    const vis = (n) => n[1] * VIEW[1] + n[2] * VIEW[2];
    const rotZ = (n, a) => [n[0] * Math.cos(a) - n[1] * Math.sin(a), n[0] * Math.sin(a) + n[1] * Math.cos(a), n[2]];
    const pitchN = (n, a) => { const h = Math.hypot(n[0], n[1]); const el = Math.atan2(n[2], h) + a; return [n[0] / h * Math.cos(el), n[1] / h * Math.cos(el), Math.sin(el)]; };
    // 首まわりの影
    ctx.fillStyle = 'rgba(80,40,20,0.20)';
    ctx.beginPath(); ctx.ellipse(hx + 0.01 * S, hy + 0.035 * S, R * 0.95, R * 0.8, 0, 0, 6.283); ctx.fill();
    // はだ
    let g = ctx.createRadialGradient(hx - R * 0.3, hy - R * 0.4, R * 0.1, hx, hy, R);
    g.addColorStop(0, SKIN_L); g.addColorStop(0.6, SKIN); g.addColorStop(1, SKIN_D);
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(hx, hy, R, 0, 6.283); ctx.fill();
    // 顔の領域
    const fc = pitchN(nf, -0.42);
    const fv = vis(fc);
    const fo = off(fc);
    const faceVis = U.clamp(fv * 1.6 + 0.15, 0, 1);
    const fcx = hx + fo[0] * 0.62, fcy = hy + fo[1] * 0.62;
    const fang = Math.atan2(fo[1], fo[0]);
    const fr1 = R * 0.80, fr2 = R * 0.80 * Math.max(0.05, faceVis);
    // 水泳ぼう（顔の部分をのぞく）
    ctx.save();
    ctx.beginPath(); ctx.arc(hx, hy, R * 1.03, 0, 6.283);
    if (faceVis > 0.02) ctx.ellipse(fcx, fcy, fr2, fr1, fang, 0, 6.283);
    ctx.clip('evenodd');
    g = ctx.createRadialGradient(hx - R * 0.35, hy - R * 0.45, R * 0.05, hx, hy, R * 1.05);
    g.addColorStop(0, '#ffd1e6'); g.addColorStop(0.35, '#ff7eb6'); g.addColorStop(1, '#d94d8c');
    ctx.fillStyle = g; ctx.fillRect(hx - R * 1.1, hy - R * 1.1, R * 2.2, R * 2.2);
    // ぼうのぬい目（前から後ろへ）
    ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = Math.max(1, 0.006 * S);
    ctx.beginPath();
    const fh = [Math.cos(phi), Math.sin(phi), 0];
    for (let i = 0; i <= 12; i++) {
      const s = -1.25 + i / 12 * 2.5;
      const n = [fh[0] * Math.sin(s), fh[1] * Math.sin(s), Math.cos(s)];
      const o = off(n);
      if (i) ctx.lineTo(hx + o[0], hy + o[1]); else ctx.moveTo(hx + o[0], hy + o[1]);
    }
    ctx.stroke();
    // つや
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.beginPath(); ctx.ellipse(hx - R * 0.3, hy - R * 0.48, R * 0.32, R * 0.16, -0.5, 0, 6.283); ctx.fill();
    ctx.restore();
    // ゴーグル（ぼうの上）
    for (const s of [-1, 1]) {
      const n = pitchN(rotZ(nf, 0.36 * s), 0.55);
      if (vis(n) < -0.1) continue;
      const o = off(n);
      const gx = hx + o[0] * 0.93, gy = hy + o[1] * 0.93;
      ctx.fillStyle = 'rgba(120,230,215,0.9)';
      ctx.beginPath(); ctx.ellipse(gx, gy, R * 0.24, R * 0.18, phi + Math.PI / 2, 0, 6.283); ctx.fill();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = Math.max(1, 0.006 * S); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.beginPath(); ctx.arc(gx - R * 0.07, gy - R * 0.06, R * 0.06, 0, 6.283); ctx.fill();
    }
    // 顔
    if (faceVis > 0.12) {
      ctx.save();
      ctx.beginPath(); ctx.arc(hx, hy, R, 0, 6.283); ctx.clip();
      // ぼうのふち
      ctx.strokeStyle = 'rgba(200,60,120,0.55)'; ctx.lineWidth = Math.max(1, 0.008 * S);
      ctx.beginPath(); ctx.ellipse(fcx, fcy, fr2, fr1, fang, 0, 6.283); ctx.stroke();
      const happy = ch.happy > 0.5;
      for (const s of [-1, 1]) {
        const n = pitchN(rotZ(nf, 0.40 * s), -0.30);
        const v = vis(n);
        if (v < 0.05) continue;
        const o = off(n);
        const ex = hx + o[0] * 0.97, ey = hy + o[1] * 0.97;
        const sq = U.clamp(v * 2.2, 0.25, 1);
        ctx.save(); ctx.translate(ex, ey); ctx.rotate(Math.atan2(o[1], o[0])); ctx.scale(sq, 1);
        if (ch.blink > 0) {
          ctx.strokeStyle = '#3a2420'; ctx.lineWidth = Math.max(1, 0.006 * S); ctx.beginPath(); ctx.moveTo(0, -R * 0.12); ctx.lineTo(0, R * 0.12); ctx.stroke();
        } else if (happy) {
          ctx.strokeStyle = '#3a2420'; ctx.lineWidth = Math.max(1.2, 0.008 * S); ctx.lineCap = 'round';
          ctx.beginPath(); ctx.arc(R * 0.05, 0, R * 0.12, Math.PI * 0.6, Math.PI * 1.4); ctx.stroke();
        } else {
          ctx.fillStyle = '#2e1d19'; ctx.beginPath(); ctx.ellipse(0, 0, R * 0.12, R * 0.10, 0, 0, 6.283); ctx.fill();
          ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(-R * 0.04, -R * 0.04, R * 0.04, 0, 6.283); ctx.fill();
        }
        ctx.restore();
        // ほっぺ
        const nc = pitchN(rotZ(nf, 0.62 * s), -0.55);
        if (vis(nc) > 0.05) {
          const oc = off(nc);
          ctx.fillStyle = 'rgba(255,120,130,0.35)';
          ctx.beginPath(); ctx.arc(hx + oc[0] * 0.92, hy + oc[1] * 0.92, R * 0.15, 0, 6.283); ctx.fill();
        }
      }
      // 口
      const nm = pitchN(nf, -0.75);
      if (vis(nm) > 0.05) {
        const om = off(nm);
        const mx = hx + om[0] * 0.95, my = hy + om[1] * 0.95;
        ctx.save(); ctx.translate(mx, my); ctx.rotate(Math.atan2(om[1], om[0]) - Math.PI / 2);
        if (strength > 0.55 || ch.splash > 0) {
          ctx.fillStyle = '#c4434f'; ctx.beginPath(); ctx.ellipse(0, 0, R * 0.12, R * 0.09, 0, 0, 6.283); ctx.fill();
        } else {
          ctx.strokeStyle = '#b8404a'; ctx.lineWidth = Math.max(1, 0.007 * S); ctx.lineCap = 'round';
          ctx.beginPath(); ctx.arc(0, -R * 0.08, R * 0.12, Math.PI * 0.2, Math.PI * 0.8); ctx.stroke();
        }
        ctx.restore();
      }
      ctx.restore();
    }
  }

  // ---------------------------------------------------------------
  // アヒル・葉っぱ・トンボ
  // ---------------------------------------------------------------
  function drawDuck(ctx, d) {
    const S = cam.S, L = d.L, a = d.rot;
    const fx = Math.cos(a), fy = Math.sin(a);
    const P = (lx, ly, z) => { const q = pr(d.x + fx * lx - fy * ly, d.y + fy * lx + fx * ly, z + d.z); return [q[0], q[1]]; };
    const b = P(-0.04 * L, 0, 0.12 * L);
    ctx.save();
    ctx.fillStyle = 'rgba(0,45,65,0.18)';
    ctx.beginPath(); ctx.ellipse(b[0] + 0.01 * S, b[1] + 0.02 * S, 0.56 * L * S, 0.40 * L * S, a, 0, 6.283); ctx.fill();
    // しっぽ
    const tl = P(-0.55 * L, 0, 0.25 * L);
    ctx.fillStyle = '#f2b90c';
    ctx.beginPath(); ctx.moveTo(tl[0], tl[1]);
    const t1 = P(-0.30 * L, 0.16 * L, 0.15 * L), t2 = P(-0.30 * L, -0.16 * L, 0.15 * L);
    ctx.lineTo(t1[0], t1[1]); ctx.lineTo(t2[0], t2[1]); ctx.closePath(); ctx.fill();
    let g = ctx.createRadialGradient(b[0] - 0.15 * L * S, b[1] - 0.2 * L * S, 0.02 * L * S, b[0], b[1], 0.55 * L * S);
    g.addColorStop(0, '#fff7b0'); g.addColorStop(0.45, '#ffd51f'); g.addColorStop(1, '#e7a106');
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(b[0], b[1], 0.50 * L * S, 0.36 * L * S, a, 0, 6.283); ctx.fill();
    // 羽
    ctx.strokeStyle = 'rgba(214,150,0,0.6)'; ctx.lineWidth = Math.max(1, 0.03 * L * S);
    for (const s of [-1, 1]) { const w1 = P(0.05 * L, 0.22 * L * s, 0.2 * L), w2 = P(-0.30 * L, 0.18 * L * s, 0.2 * L); ctx.beginPath(); ctx.moveTo(w1[0], w1[1]); ctx.quadraticCurveTo((w1[0] + w2[0]) / 2 + (w1[1] - w2[1]) * 0.15 * s, (w1[1] + w2[1]) / 2 - (w1[0] - w2[0]) * 0.15 * s, w2[0], w2[1]); ctx.stroke(); }
    // 頭
    const h = P(0.24 * L, 0, 0.42 * L), hr = 0.25 * L * S;
    g = ctx.createRadialGradient(h[0] - hr * 0.35, h[1] - hr * 0.45, hr * 0.1, h[0], h[1], hr);
    g.addColorStop(0, '#fff8c4'); g.addColorStop(0.5, '#ffd727'); g.addColorStop(1, '#e9a60a');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(h[0], h[1], hr, 0, 6.283); ctx.fill();
    const bk = P(0.47 * L, 0, 0.36 * L);
    ctx.fillStyle = '#ff7f17'; ctx.beginPath(); ctx.ellipse(bk[0], bk[1], 0.13 * L * S, 0.10 * L * S, a, 0, 6.283); ctx.fill();
    for (const s of [-1, 1]) {
      const e = P(0.30 * L, 0.13 * L * s, 0.52 * L);
      ctx.fillStyle = '#1b1616'; ctx.beginPath(); ctx.arc(e[0], e[1], 0.04 * L * S + 0.6, 0, 6.283); ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.beginPath(); ctx.ellipse(h[0] - hr * 0.3, h[1] - hr * 0.4, hr * 0.3, hr * 0.15, -0.5, 0, 6.283); ctx.fill();
    ctx.restore();
  }
  function drawLeaf(ctx, l) {
    const S = cam.S, q = pr(l.x, l.y, l.z), s = l.size * S;
    ctx.save(); ctx.globalAlpha = l.op; ctx.translate(q[0], q[1]); ctx.rotate(l.rot);
    if (l.falling) {
      const sh = pr(l.x + l.z * SHX, l.y + l.z * SHY, 0);
      ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.restore();
      void sh;
      ctx.scale(1, 0.6 + 0.4 * Math.sin(l.rot * 2));
    }
    const col = l.hue < 0.6 ? ['#5fa33a', '#3f7d22'] : l.hue < 0.85 ? ['#a9b83a', '#7c8a1f'] : ['#d9a030', '#a8761a'];
    ctx.fillStyle = col[0];
    ctx.beginPath(); ctx.moveTo(-s * 0.5, 0); ctx.quadraticCurveTo(0, -s * 0.32, s * 0.5, 0); ctx.quadraticCurveTo(0, s * 0.32, -s * 0.5, 0); ctx.fill();
    ctx.strokeStyle = col[1]; ctx.lineWidth = Math.max(0.7, s * 0.05);
    ctx.beginPath(); ctx.moveTo(-s * 0.62, 0); ctx.lineTo(s * 0.45, 0); ctx.stroke();
    ctx.restore();
  }
  function drawDragonfly(ctx, d, t) {
    const S = cam.S;
    if (!(d.x > -3 && d.x < C.PW + 3)) return;
    const a = d.heading, fx = Math.cos(a), fy = Math.sin(a);
    // 影
    const shp = pr(d.x + d.z * SHX * 0.6, d.y + d.z * SHY * 0.6, 0);
    ctx.save(); ctx.fillStyle = 'rgba(0,40,50,0.12)';
    ctx.beginPath(); ctx.ellipse(shp[0], shp[1], 0.085 * S, 0.02 * S, a, 0, 6.283); ctx.fill(); ctx.restore();
    const q = pr(d.x, d.y, d.z), x = q[0], y = q[1];
    ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.scale(S * 1.7, S * 1.7);
    const perch = d.state === 'perch';
    // はね
    const flap = perch ? 0 : Math.sin(d.wing);
    ctx.fillStyle = perch ? 'rgba(240,248,255,0.70)' : 'rgba(240,248,255,0.48)';
    ctx.strokeStyle = 'rgba(90,100,110,0.45)'; ctx.lineWidth = 0.0010;
    for (const s of [-1, 1]) {
      for (const [bx, len, wid, sw] of [[0.010, 0.046, 0.009, 0.08], [-0.002, 0.043, 0.010, -0.12]]) {
        ctx.save(); ctx.translate(bx, 0); ctx.rotate(s * (Math.PI / 2 + sw + flap * 0.25));
        ctx.beginPath(); ctx.ellipse(len / 2, 0, len / 2, wid / 2 * (perch ? 1 : 0.8 + 0.2 * Math.abs(flap)), 0, 0, 6.283); ctx.fill(); ctx.stroke();
        ctx.restore();
      }
    }
    // おなか（しおからトンボ）
    ctx.strokeStyle = '#9fbcd8'; ctx.lineCap = 'round'; ctx.lineWidth = 0.0055;
    ctx.beginPath(); ctx.moveTo(-0.005, 0); ctx.lineTo(-0.048, 0); ctx.stroke();
    ctx.strokeStyle = '#26282c'; ctx.lineWidth = 0.0048; ctx.beginPath(); ctx.moveTo(-0.048, 0); ctx.lineTo(-0.058, 0); ctx.stroke();
    ctx.fillStyle = '#3b3a36'; ctx.beginPath(); ctx.ellipse(0.004, 0, 0.010, 0.0055, 0, 0, 6.283); ctx.fill();
    ctx.fillStyle = '#4ed0c2';
    ctx.beginPath(); ctx.arc(0.016, -0.0035, 0.0042, 0, 6.283); ctx.arc(0.016, 0.0035, 0.0042, 0, 6.283); ctx.fill();
    ctx.restore();
  }

  // ---------------------------------------------------------------
  // 水流としぶき
  // ---------------------------------------------------------------
  function streamPath(ctx, jet, shadow) {
    ctx.beginPath();
    let prev = null, n = 0;
    for (let i = 0; i < jet.length; i++) {
      const p = jet[i];
      if (p.broken) { prev = null; continue; }
      const q = shadow ? pr(p.x + p.z * SHX, p.y + p.z * SHY, 0) : pr(p.x, p.y, p.z);
      if (prev && p.seq === prev.seq + 1 && Math.abs(p.x - prev.x) + Math.abs(p.y - prev.y) < 0.6) { ctx.lineTo(q[0], q[1]); n++; }
      else ctx.moveTo(q[0], q[1]);
      prev = p;
    }
    return n;
  }
  function drawJetShadow(ctx, W) {
    if (!W.jet.length) return;
    const S = cam.S;
    ctx.save();
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    streamPath(ctx, W.jet, true);
    ctx.strokeStyle = 'rgba(0,50,70,0.07)'; ctx.lineWidth = 0.05 * S; ctx.stroke();
    ctx.restore();
  }
  function drawJet(ctx, W, t) {
    const S = cam.S, ch = W.player.child;
    const w = 0.55 + 0.45 * U.clamp((ch.v - W.VMIN) / (W.VMAX - W.VMIN), 0, 1);
    ctx.save();
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    if (streamPath(ctx, W.jet, false) > 0) {
      ctx.strokeStyle = 'rgba(170,220,245,0.30)'; ctx.lineWidth = 0.065 * S * w; ctx.stroke();
      ctx.strokeStyle = 'rgba(235,248,255,0.85)'; ctx.lineWidth = 0.034 * S * w; ctx.stroke();
      ctx.save(); ctx.translate(-0.006 * S, -0.008 * S);
      ctx.strokeStyle = 'rgba(255,255,255,0.95)'; ctx.lineWidth = 0.011 * S * w; ctx.stroke(); ctx.restore();
    }
    // ちぎれた水玉
    for (const p of W.jet) {
      if (!p.broken) continue;
      const q = pr(p.x, p.y, p.z);
      const r = (0.014 + 0.008 * p.w) * S;
      ctx.fillStyle = 'rgba(225,244,255,0.85)';
      ctx.beginPath(); ctx.ellipse(q[0], q[1], r * 1.3, r * 0.9, Math.atan2(p.vy - p.vz * C.K, p.vx), 0, 6.283); ctx.fill();
    }
    // しぶき
    for (const p of W.drops) {
      const q = pr(p.x, p.y, p.z);
      const r = Math.max(0.7, p.r * S);
      ctx.fillStyle = 'rgba(235,248,255,0.85)';
      ctx.beginPath(); ctx.arc(q[0], q[1], r, 0, 6.283); ctx.fill();
    }
    // ノズルの口のしぶき
    if (ch.pressure > 0.05) {
      const P = W.player;
      const n = pr(P.x + Math.cos(ch.phi) * 0.58, P.y + Math.sin(ch.phi) * 0.58, 0.17 + P.z);
      const g = ctx.createRadialGradient(n[0], n[1], 0, n[0], n[1], 0.05 * S);
      g.addColorStop(0, 'rgba(255,255,255,' + 0.6 * ch.pressure + ')'); g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(n[0], n[1], 0.05 * S, 0, 6.283); ctx.fill();
    }
    ctx.restore();
  }
  function drawGlows(ctx, W) {
    const S = cam.S;
    for (const g of W.glows) {
      const k = g.t / g.life;
      const q = pr(g.x, g.y, 0);
      const r = (g.R + k * 0.9) * S;
      const gr = ctx.createRadialGradient(q[0], q[1], r * 0.6, q[0], q[1], r);
      gr.addColorStop(0, 'rgba(255,255,230,0)');
      gr.addColorStop(0.8, 'rgba(255,255,220,' + 0.45 * (1 - k) + ')');
      gr.addColorStop(1, 'rgba(255,255,220,0)');
      ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(q[0], q[1], r, 0, 6.283); ctx.fill();
    }
  }

  // ---------------------------------------------------------------
  // お手本の手（半とうめい）
  // ---------------------------------------------------------------
  Art.drawHand = function (ctx, x, y, press, alpha, S0) {
    if (alpha <= 0.01) return;
    const s = S0 * (1 - press * 0.08);
    ctx.save();
    ctx.globalAlpha = alpha;
    if (press > 0.3) {
      ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(x, y, s * 0.28 + press * s * 0.1, 0, 6.283); ctx.stroke();
    }
    ctx.translate(x, y); ctx.rotate(-0.45);
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.save(); ctx.translate(s * 0.05, s * 0.07); handShape(ctx, s); ctx.fill(); ctx.restore();
    handShape(ctx, s);
    ctx.fillStyle = 'rgba(255,255,255,0.92)'; ctx.fill();
    ctx.strokeStyle = 'rgba(120,140,160,0.8)'; ctx.lineWidth = Math.max(1.5, s * 0.025); ctx.stroke();
    ctx.restore();
  };
  function handShape(ctx, s) {
    // 人さし指の先が (0,0)
    ctx.beginPath();
    ctx.moveTo(-s * 0.07, s * 0.05);
    ctx.quadraticCurveTo(-s * 0.075, -s * 0.01, 0, -s * 0.01);
    ctx.quadraticCurveTo(s * 0.075, -s * 0.01, s * 0.07, s * 0.05);
    ctx.lineTo(s * 0.07, s * 0.36);
    ctx.quadraticCurveTo(s * 0.13, s * 0.30, s * 0.18, s * 0.36);
    ctx.quadraticCurveTo(s * 0.25, s * 0.34, s * 0.27, s * 0.42);
    ctx.quadraticCurveTo(s * 0.34, s * 0.41, s * 0.35, s * 0.50);
    ctx.lineTo(s * 0.33, s * 0.72);
    ctx.quadraticCurveTo(s * 0.30, s * 0.86, s * 0.14, s * 0.88);
    ctx.lineTo(-s * 0.04, s * 0.88);
    ctx.quadraticCurveTo(-s * 0.18, s * 0.86, -s * 0.22, s * 0.70);
    ctx.lineTo(-s * 0.30, s * 0.50);
    ctx.quadraticCurveTo(-s * 0.33, s * 0.42, -s * 0.24, s * 0.42);
    ctx.quadraticCurveTo(-s * 0.15, s * 0.44, -s * 0.07, s * 0.55);
    ctx.closePath();
  }

  // ---------------------------------------------------------------
  // 全体
  // ---------------------------------------------------------------
  Art.drawScene = function (ctx, camera, W, t) {
    cam = camera;
    // デッキの小物
    drawProp(ctx, props.towel, 6.4, 7.95, 0.06);
    drawProp(ctx, props.sandals, 2.0, 7.75, -0.2);
    drawProp(ctx, props.board, 9.3, 7.85, 0.25);
    // 水の中のもの
    drawLadderUnder(ctx, t);
    drawChildLegs(ctx, W.player, t);
    for (const b of W.bodies) if (b.kind === 'ring') drawRingUnder(ctx, b);
    drawJetShadow(ctx, W);
    for (const rp of W.ropes) drawRope(ctx, rp);
    // 浮いているもの（奥から手前へ）
    const list = W.bodies.slice().sort((a, b) => a.y - b.y);
    for (const b of list) {
      if (b.kind === 'ring') {
        drawRing(ctx, b, t);
        if (b.isPlayer) drawChild(ctx, b, t);
      } else if (b.kind === 'ball') {
        const S = cam.S, cv = renderBall(b), q = pr(b.x, b.y, 0.14 + b.z), D = b.R * 2 * S;
        ctx.fillStyle = 'rgba(0,45,65,0.16)'; ctx.beginPath(); ctx.ellipse(q[0] + 0.01 * S, q[1] + 0.09 * S, b.R * S, b.R * S * 0.8, 0, 0, 6.283); ctx.fill();
        ctx.drawImage(cv, q[0] - D / 2, q[1] - D / 2, D, D);
      } else if (b.kind === 'duck') drawDuck(ctx, b);
      else if (b.kind === 'leaf') drawLeaf(ctx, b);
    }
    for (const l of W.leaves) if (l.falling) drawLeaf(ctx, l);
    drawLadderTop(ctx);
    drawGlows(ctx, W);
    drawJet(ctx, W, t);
    drawDragonfly(ctx, W.df, t);
  };
})(window.A02);
