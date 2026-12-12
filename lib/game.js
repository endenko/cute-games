// Shared game framework: states, fixed-step loop, input, particles, toast, best score
(function (global) {
  'use strict';
  const C = global.CUTE;

  const TAU = Math.PI * 2;

  function createCanvas(id) {
    const el = document.getElementById(id);
    const ctx = el.getContext('2d');
    return { el, ctx };
  }

  // Fit canvas to its container at DPR resolution
  function fitCanvas(canvas, cssWidth, cssHeight) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    canvas.width = Math.round(rect.width * dpr);
    canvas.height = Math.round(rect.height * dpr);
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr * (rect.width / (rect.width || 1)), 0, 0, dpr, 0, 0); // placeholder replaced in loop
  }

  function autoScale(canvas, cssWidth, cssHeight) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    canvas.width = Math.round(rect.width * dpr);
    canvas.height = Math.round(rect.height * dpr);
    const sx = rect.width / cssWidth;
    const sy = rect.height / cssHeight;
    const s = Math.min(sx, sy);
    const scaleX = dpr * sx, scaleY = dpr * sy;
    const offsetX = dpr * (rect.width - cssWidth * sx) / 2;
    const offsetY = dpr * (rect.height - cssHeight * sy) / 2;
    canvas._scale = { scaleX, scaleY, offsetX, offsetY, sx, sy };
  }

  function applyTransform(ctx, canvas) {
    const s = canvas._scale;
    if (!s) return;
    ctx.setTransform(s.scaleX, 0, 0, s.scaleY, s.offsetX, s.offsetY);
  }

  function particles() {
    return [];
  }
  function burst(parts, xOrOpts, y, opts) {
    let o, cx, cy;
    // support options-first: burst(parts, { x, y, n, ... })
    if (typeof xOrOpts === 'object' && xOrOpts !== null && !(xOrOpts instanceof Array)) {
      o = xOrOpts;
      cx = o.x || 0;
      cy = o.y || 0;
    } else {
      // legacy position-first: burst(parts, x, y, opts)
      o = opts || {};
      cx = xOrOpts || 0;
      cy = y || 0;
    }
    const n = o.n || 10;
    const power = o.power || 120;
    const colors = o.colors || ['#ffffff'];
    const grav = o.grav !== undefined ? o.grav : 300;
    const life = o.life || 0.5;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU;
      const v = power * (0.4 + Math.random() * 0.9);
      parts.push({
        x: cx, y: cy,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v - 60,
        life: life * (0.6 + Math.random() * 0.8),
        maxLife: life,
        size: 2 + Math.random() * (o.maxSize || 3),
        color: o.color || colors[(Math.random() * colors.length) | 0],
        grav,
        shape: o.shape || 'circle',
      });
    }
  }

  function updateParticles(parts, dt) {
    for (const p of parts) {
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += p.grav * dt;
    }
    return parts.filter((p) => p.life > 0);
  }

  function drawParticles(ctx, parts) {
    for (const p of parts) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      if (p.shape === 'star') {
        C.starPath(ctx, p.x, p.y, p.size * 1.6);
        ctx.fill();
      } else if (p.shape === 'heart') {
        C.heartPath(ctx, p.x, p.y, p.size * 1.5);
        ctx.fill();
      } else if (p.shape === 'square') {
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.life * 4); ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size); ctx.restore();
      } else if (p.shape === 'line') {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = p.size;
        ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x + p.w, p.y); ctx.stroke();
      } else {
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, TAU); ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }

  function toast(el, msg, ms) {
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(el._t);
    el._t = setTimeout(() => el.classList.remove('show'), ms || 1600);
  }

  function bestScore(key, score) {
    try {
      const raw = localStorage.getItem('cute_best_' + key);
      const prev = raw ? parseInt(raw, 10) : 0;
      if (score > prev) { localStorage.setItem('cute_best_' + key, String(score)); return { best: score, isNew: prev > 0 ? false : true, prev }; }
      return { best: prev, isNew: false, prev };
    } catch (e) { return { best: 0, isNew: false, prev: 0 }; }
  }

  function loadBest(key) {
    try { return parseInt(localStorage.getItem('cute_best_' + key) || '0', 10); } catch (e) { return 0; }
  }

  // Fixed-step loop:
  function loop(update, render, opts) {
    const o = opts || {};
    const fixed = o.fixed || 1 / 120;
    let acc = 0, last = 0, lastFrames = 0, minDt = o.minDt || 0;
    function frame(ts) {
      if (!last) last = ts;
      let dt = (ts - last) / 1000;
      last = ts;
      if (dt > 0.25) dt = 0.25; // clamp after tab-away
      acc += dt;
      let steps = 0;
      while (acc >= fixed && steps < 8) {
        update(fixed);
        acc -= fixed;
        steps++;
      }
      render(acc / fixed);
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

  // keyboard + simple pointer/touch buttons
  function bindPointer(el, onDown, onUp) {
    if (!el) return;
    const down = (e) => { e.preventDefault(); onDown && onDown(e); };
    const up = (e) => { e.preventDefault(); onUp && onUp(); };
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointerleave', up);
    el.addEventListener('pointercancel', up);
  }

  global.CUTE = global.CUTE || {};
  Object.assign(global.CUTE, { createCanvas, fitCanvas, autoScale, applyTransform, particles, burst, updateParticles, drawParticles, toast, bestScore, loadBest, loop, bindPointer });
})(typeof window !== 'undefined' ? window : globalThis);
