// Shared helpers for cute games — plain script, attaches to window.CUTE
(function (global) {
  'use strict';

  // Deterministic seeded RNG (mulberry32) — same seed = same level
  function rng(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function rand(min, max, r) {
    const R = r || Math.random;
    return min + R() * (max - min);
  }

  function pick(arr, r) {
    const R = r || Math.random;
    return arr[Math.floor(R() * arr.length)];
  }

  function randInt(min, max, r) {
    const R = r || Math.random;
    return Math.floor(min + R() * (max - min + 1));
  }

  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const easeOut = (t) => 1 - Math.pow(1 - t, 3);
  const easeInOut = (t) => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  const TAU = Math.PI * 2;

  function timeDisplay(sec) {
    const m = Math.floor(sec / 60), s = Math.floor(sec % 60);
    return String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
  }

  // 4-point sparkle path (x,y center, s radius)
  function sparklePath(ctx, x, y, s) {
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const r = i % 2 === 0 ? s : s * 0.32;
      const a = (i * Math.PI) / 4 - Math.PI / 2;
      const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
  }

  // star shape (rounded 5-point)
  function starPath(ctx, x, y, r, points = 5) {
    const rIn = r * 0.46;
    ctx.beginPath();
    for (let i = 0; i < points * 2; i++) {
      const rr = i % 2 === 0 ? r : rIn;
      const a = (i * Math.PI) / points - Math.PI / 2;
      const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
  }

  // heart shape
  function heartPath(ctx, x, y, s) {
    ctx.beginPath();
    ctx.moveTo(x, y + s * 0.32);
    ctx.bezierCurveTo(x, y, x - s * 0.55, y - s * 0.22, x - s * 0.55, y - s * 0.4 + s * 0.32);
    ctx.bezierCurveTo(x - s * 0.55, y - s * 0.55, x, y - s * 0.72, x, y - s * 0.28);
    ctx.bezierCurveTo(x, y - s * 0.72, x + s * 0.55, y - s * 0.55, x + s * 0.55, y - s * 0.08);
    ctx.bezierCurveTo(x + s * 0.55, y - s * 0.22, x, y, x, y + s * 0.32);
    ctx.closePath();
  }

  // rounded rect path
  function rrPath(ctx, x, y, w, h, r) {
    const rr = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  }

  // four-ear cute ears (for bunny)
  function roundedRect(ctx, x, y, w, h, r, fill, stroke, lw) {
    rrPath(ctx, x, y, w, h, r);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw || 3; ctx.lineJoin = 'round'; ctx.stroke(); }
  }

  global.CUTE = global.CUTE || {};
  Object.assign(global.CUTE, { rng, rand, pick, randInt, clamp, lerp, easeOut, easeInOut, TAU, timeDisplay, sparklePath, starPath, heartPath, rrPath, roundedRect });
})(typeof window !== 'undefined' ? window : globalThis);
