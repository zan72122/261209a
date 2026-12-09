// a10 — お手本の手（半透明の小さな手が、押してみせる）
'use strict';
(function (A) {
  const U = A.U;
  const H = { on: false, x: 0, y: 0, a: 0, press: 0, ring: 0, holdRing: 0 };

  // 指先が (x,y) に来るように描く
  H.draw = function (ctx, x, y, alpha, press, size) {
    if (alpha <= 0.01) return;
    const s = size;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(x, y + press * s * 0.06);
    ctx.rotate(-0.28);
    const scale = 1 - press * 0.05;
    ctx.scale(scale, scale);
    // 影
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.beginPath(); ctx.ellipse(s * 0.12, s * 0.75, s * 0.42, s * 0.5, 0, 0, U.TAU); ctx.fill();
    const skin = ctx.createLinearGradient(-s * 0.4, 0, s * 0.5, 0);
    skin.addColorStop(0, '#f8dcc6'); skin.addColorStop(0.6, '#f3cdb2'); skin.addColorStop(1, '#e6b597');
    ctx.fillStyle = skin;
    ctx.strokeStyle = 'rgba(160,110,90,0.55)';
    ctx.lineWidth = Math.max(1, s * 0.02);
    // 手のひら（にぎった指）
    ctx.beginPath();
    ctx.moveTo(-s * 0.13, s * 0.22);
    ctx.bezierCurveTo(-s * 0.38, s * 0.30, -s * 0.42, s * 0.75, -s * 0.18, s * 0.98);
    ctx.lineTo(s * 0.32, s * 0.98);
    ctx.bezierCurveTo(s * 0.48, s * 0.8, s * 0.46, s * 0.42, s * 0.30, s * 0.30);
    ctx.bezierCurveTo(s * 0.2, s * 0.24, s * 0.12, s * 0.26, s * 0.1, s * 0.3);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    // 曲げた指のふくらみ
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.ellipse(s * (0.06 + i * 0.12), s * (0.40 + i * 0.03), s * 0.085, s * 0.075, 0.2, 0, U.TAU);
      ctx.fill(); ctx.stroke();
    }
    // 人さし指（まっすぐ上へ）
    ctx.beginPath();
    ctx.moveTo(-s * 0.12, s * 0.32);
    ctx.lineTo(-s * 0.11, s * 0.02);
    ctx.arc(-s * 0.035, s * 0.02, s * 0.075, Math.PI, 0);
    ctx.lineTo(s * 0.04, s * 0.32);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    // つめ
    ctx.fillStyle = 'rgba(255,235,230,0.9)';
    ctx.beginPath(); ctx.ellipse(-s * 0.035, s * 0.02, s * 0.04, s * 0.05, 0, 0, U.TAU); ctx.fill();
    // 親指
    ctx.fillStyle = skin;
    ctx.beginPath();
    ctx.ellipse(-s * 0.26, s * 0.52, s * 0.07, s * 0.15, -0.6, 0, U.TAU);
    ctx.fill(); ctx.stroke();
    ctx.restore();
  };

  // 押したところの波紋
  H.drawRing = function (ctx, x, y, t, alpha, size) {
    if (alpha <= 0.01) return;
    ctx.save();
    for (let i = 0; i < 2; i++) {
      const tt = (t + i * 0.5) % 1;
      ctx.strokeStyle = `rgba(255,255,255,${(1 - tt) * 0.7 * alpha})`;
      ctx.lineWidth = Math.max(1.5, size * 0.03);
      ctx.beginPath(); ctx.ellipse(x, y, size * (0.15 + tt * 0.35), size * (0.15 + tt * 0.35) * 0.8, 0, 0, U.TAU); ctx.stroke();
    }
    ctx.restore();
  };

  A.H = H;
})(window.A);
