// Shared cute art kit — cartoon-style kawaii pieces (Plants-vs-Zombies-ish quality)
(function (global) {
  'use strict';
  const C = global.CUTE;
  const TAU = Math.PI * 2;

  // ---------- helpers ----------
  function shadow(ctx, x, y, w, h, color, spread) {
    ctx.save();
    ctx.fillStyle = color || 'rgba(20,30,60,.25)';
    ctx.beginPath();
    ctx.ellipse(x, y, w * 0.5, h * 0.5, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  function gshadow(ctx, x, y, w, h, r) {
    ctx.save();
    ctx.shadowColor = 'rgba(20,30,60,.35)';
    ctx.shadowBlur = 6;
    ctx.shadowOffsetY = 2;
    C.roundedRect(ctx, x, y, w, h, r, '#fff');
    ctx.restore();
  }

  function fluff(ctx, x, y, s, color) {
    // soft 3-hump cartoon cloud
    ctx.save();
    ctx.fillStyle = color || '#ffffff';
    ctx.beginPath();
    ctx.arc(x - s * 0.42, y, s * 0.42, Math.PI * 0.5, Math.PI * 1.5);
    ctx.arc(x, y - s * 0.28, s * 0.52, Math.PI, Math.PI * 2);
    ctx.arc(x + s * 0.42, y, s * 0.42, Math.PI * 1.5, Math.PI * 0.5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function heart(ctx, x, y, s, color, outline) {
    ctx.save();
    C.heartPath(ctx, x, y, s);
    ctx.fillStyle = color || '#ff5a76';
    ctx.fill();
    if (outline !== false) {
      ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = Math.max(1.5, s * 0.12); ctx.lineJoin = 'round'; ctx.stroke();
    }
    // gloss
    ctx.save();
    C.heartPath(ctx, x - s * 0.18, y - s * 0.22, s * 0.32);
    ctx.fillStyle = 'rgba(255,255,255,.55)';
    ctx.fill();
    ctx.restore();
    ctx.restore();
  }

  function star(ctx, x, y, s, color) {
    ctx.save();
    C.starPath(ctx, x, y, s);
    const g = ctx.createLinearGradient(x, y - s, x, y + s);
    g.addColorStop(0, '#fff3b0'); g.addColorStop(0.5, color || '#ffd25e'); g.addColorStop(1, '#f5a623');
    ctx.fillStyle = g; ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 1.6; ctx.lineJoin = 'round'; ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.9)';
    ctx.beginPath(); ctx.arc(x - s * 0.16, y - s * 0.22, s * 0.13, 0, TAU); ctx.fill();
    ctx.restore();
  }

  function sparkle(ctx, x, y, s, color) {
    ctx.save();
    C.sparklePath(ctx, x, y, s);
    ctx.fillStyle = color || '#ffffff';
    ctx.fill();
    ctx.restore();
  }

  // ---------- chibi character ----------
  // opts: x,y (feet center), scale, hair, hairShade, eye, hoodie, hoodieDark, scarf,
  //       accessory ('bow'|'hat'|'cap'|'none'), pose ('idle'|'run'|'jump'|'fall'), frame, blush
  function chibi(ctx, x, y, scale, opts) {
    const o = opts || {};
    const s = scale || 1;
    const hair = o.hair || '#eef2ff';
    const hairShade = o.hairShade || '#c9d2ea';
    const eye = o.eye || '#3d7bed';
    const hoodie = o.hoodie || '#ff6e8e';
    const hoodieDark = o.hoodieDark || '#e0486a';
    const scarf = o.scarf || '#e0486a';
    const pose = o.pose || 'idle';
    const frame = o.frame || 0;
    const legPhase = Math.floor(frame) % 2;
    const bob = (pose === 'run') ? (legPhase === 0 ? -1 : 0) : 0;
    const blush = o.blush !== false;

    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);

    // shadow
    shadow(ctx, 0, 2, 30, 7, 'rgba(20,30,60,.25)');

    const W = 30, H = 48;
    const bY = bob;

    // back hair
    ctx.fillStyle = hairShade;
    ctx.fillRect(3, 1 + bY, 24, 14);
    // head skin
    ctx.fillStyle = '#ffdfcc';
    ctx.fillRect(6, 7, 18, 12);
    ctx.fillStyle = '#ecc0a9';
    ctx.fillRect(6, 17, 18, 2);
    // eyes
    ctx.fillStyle = '#1b2340'; ctx.fillRect(7, 12, 5, 6); ctx.fillRect(18, 12, 5, 6);
    ctx.fillStyle = eye; ctx.fillRect(8, 13, 3, 4); ctx.fillRect(19, 13, 3, 4);
    ctx.fillStyle = '#ffffff'; ctx.fillRect(8, 13, 1, 2); ctx.fillRect(19, 13, 1, 2);
    // blush
    if (blush) {
      ctx.fillStyle = 'rgba(255,159,178,.7)';
      ctx.fillRect(6, 17, 4, 2); ctx.fillRect(20, 17, 4, 2);
    }
    // smile
    ctx.fillStyle = '#b85c4e';
    ctx.fillRect(13, 19, 4, 1); ctx.fillRect(14, 20, 2, 1);
    // hair cap + fringe
    ctx.fillStyle = hair;
    ctx.fillRect(3, 1 + bY, 24, 9);
    ctx.fillRect(2, 6, 26, 2);
    ctx.fillRect(4, 1 + bY, 22, 2);
    ctx.fillRect(7, 7, 16, 2);
    ctx.fillRect(7, 9, 5, 2); ctx.fillRect(18, 9, 5, 2);
    // center highlight
    ctx.fillStyle = '#ffffff'; ctx.fillRect(12, 7, 6, 2);
    // side strands
    ctx.fillStyle = hair; ctx.fillRect(3, 9, 2, 7); ctx.fillRect(25, 9, 2, 7);
    ctx.fillStyle = hairShade; ctx.fillRect(3, 13, 2, 5); ctx.fillRect(25, 13, 2, 5);
    // accessory
    const acc = o.accessory || 'bow';
    if (acc === 'bow') {
      ctx.fillStyle = o.accessoryColor || '#ff8fa8';
      ctx.fillRect(4, 2, 3, 3); ctx.fillRect(7, 2, 3, 3);
      ctx.fillStyle = o.accessoryDark || '#e0486a'; ctx.fillRect(5, 3, 2, 1);
      ctx.fillStyle = o.accessoryLight || '#ffc2cf'; ctx.fillRect(4, 2, 1, 1);
    } else if (acc === 'hat') {
      ctx.fillStyle = o.accessoryColor || '#ffb347';
      ctx.fillRect(7, -4 + bY, 16, 5);
      ctx.fillRect(3, 1 + bY, 24, 2);
      ctx.fillStyle = o.accessoryDark || '#e08a1e'; ctx.fillRect(7, -1 + bY, 16, 2);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(13, -5 + bY, 4, 2);
    } else if (acc === 'cap') {
      ctx.fillStyle = o.accessoryColor || '#4f8fe8';
      ctx.fillRect(6, 0 + bY, 18, 5);
      ctx.fillRect(3, 4 + bY, 24, 2);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(9, 0 + bY, 12, 2);
    }
    // neck
    ctx.fillStyle = '#ecc0a9'; ctx.fillRect(13, 20 + bY, 4, 2);
    // hoodie body
    const tY = 21 + bY;
    ctx.fillStyle = hoodie;
    ctx.fillRect(7, tY, 16, 12);
    ctx.fillStyle = '#ffffff'; ctx.fillRect(7, tY + 9, 16, 3);
    ctx.fillStyle = o.hoodieHi || '#ffa2b6'; ctx.fillRect(7, tY, 3, 12);
    ctx.fillStyle = hoodieDark; ctx.fillRect(9, tY - 2, 12, 3);
    ctx.fillStyle = '#ffffff'; ctx.fillRect(12, tY - 4, 6, 2);
    // scarf
    ctx.fillStyle = scarf; ctx.fillRect(6, tY - 1, 18, 3);
    ctx.fillStyle = '#ffc2cf'; ctx.fillRect(4, tY + 1, 3, 2); ctx.fillRect(3, tY + 3, 3, 2);
    // arms
    ctx.fillStyle = hoodie;
    if (pose === 'jump') {
      ctx.fillRect(3, tY + 1, 4, 7); ctx.fillRect(23, tY + 1, 4, 7);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(2, tY + 7, 4, 2); ctx.fillRect(25, tY + 7, 4, 2);
    } else if (pose === 'run') {
      if (legPhase === 0) {
        ctx.fillRect(3, tY + 1, 4, 8); ctx.fillRect(23, tY + 2, 4, 8);
        ctx.fillStyle = '#ffffff'; ctx.fillRect(2, tY + 8, 4, 2); ctx.fillRect(23, tY + 9, 4, 2);
      } else {
        ctx.fillRect(3, tY + 2, 4, 8); ctx.fillRect(23, tY + 1, 4, 8);
        ctx.fillStyle = '#ffffff'; ctx.fillRect(2, tY + 9, 4, 2); ctx.fillRect(23, tY + 8, 4, 2);
      }
    } else {
      ctx.fillRect(3, tY + 2, 4, 8); ctx.fillRect(23, tY + 2, 4, 8);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(2, tY + 9, 4, 2); ctx.fillRect(25, tY + 9, 4, 2);
    }
    // legs & boots
    const lY = 33 + bY;
    const pants = o.pants || '#333c58';
    const boot = o.boot || '#5c4a86';
    const sole = o.bootSole || '#efe6ff';
    ctx.fillStyle = pants;
    if (pose === 'run') {
      if (legPhase === 0) {
        ctx.fillRect(9, lY, 4, 6);
        ctx.fillRect(17, lY + 1, 4, 5);
      } else {
        ctx.fillRect(9, lY + 1, 4, 5);
        ctx.fillRect(17, lY, 4, 6);
      }
    } else {
      ctx.fillRect(9, lY, 4, 6); ctx.fillRect(17, lY, 4, 6);
    }
    ctx.fillStyle = boot;
    if (pose === 'run') {
      if (legPhase === 0) {
        ctx.fillRect(8, lY + 6, 5, 4); ctx.fillRect(17, lY + 6, 5, 3);
      } else {
        ctx.fillRect(8, lY + 6, 5, 3); ctx.fillRect(17, lY + 6, 5, 4);
      }
    } else {
      ctx.fillRect(8, lY + 6, 5, 4); ctx.fillRect(17, lY + 6, 5, 4);
    }
    ctx.fillStyle = sole;
    ctx.fillRect(8, lY + 9, 5, 2); ctx.fillRect(17, lY + 9, 5, 2);
    ctx.restore();
  }

  // ---------- candy kit ----------
  function candy(ctx, x, y, r, color, kind) {
    // kind: 'pill' | 'round' | 'swirl' | 'heart'
    ctx.save();
    if (kind === 'pill') {
      // wrapped candy
      ctx.rotate(0);
      ctx.fillStyle = color;
      C.rrPath(ctx, x - r, y - r * 0.6, r * 2, r * 1.2, r * 0.55);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,.5)';
      ctx.fillRect(x - r * 0.7, y - r * 0.35, r * 1.4, r * 0.32);
      // wrappers
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(x - r, y - r * 0.6); ctx.lineTo(x - r * 1.7, y); ctx.lineTo(x - r, y + r * 0.6); ctx.closePath(); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(x + r, y - r * 0.6); ctx.lineTo(x + r * 1.7, y); ctx.lineTo(x + r, y + r * 0.6); ctx.closePath(); ctx.fill();
    } else if (kind === 'heart') {
      heart(ctx, x, y, r, color);
    } else if (kind === 'swirl') {
      ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fillStyle = color; ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 2; ctx.stroke();
      // swirl highlight
      ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = r * 0.28;
      ctx.beginPath(); ctx.arc(x, y, r * 0.5, 0.6, 3.6); ctx.stroke();
    } else {
      // round
      const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.35, r * 0.2, x, y, r);
      g.addColorStop(0, '#ffffff'); g.addColorStop(0.35, color); g.addColorStop(1, shade(color, 0.72));
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 1.6; ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,.85)';
      ctx.beginPath(); ctx.ellipse(x - r * 0.3, y - r * 0.45, r * 0.3, r * 0.16, -0.5, 0, TAU); ctx.fill();
    }
    ctx.restore();
  }

  // darken a hex color
  function shade(hex, f) {
    const n = parseInt(hex.replace('#', ''), 16);
    const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    return `rgb(${(r * f) | 0},${(g * f) | 0},${(b * f) | 0})`;
  }

  // ---------- fruit kit ----------
  function fruit(ctx, kind, x, y, s) {
    ctx.save();
    ctx.translate(x, y);
    if (kind === 'watermelon') {
      const g = ctx.createRadialGradient(-s * 0.2, -s * 0.2, s * 0.2, 0, 0, s);
      g.addColorStop(0, '#fff0f3'); g.addColorStop(0.42, '#ff7d9c'); g.addColorStop(0.6, '#4ee08a'); g.addColorStop(1, '#1f9e56');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(0, 0, s, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#33202a';
      ctx.beginPath(); ctx.ellipse(-s * 0.3, -s * 0.1, s * 0.09, s * 0.13, 0.3, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.ellipse(s * 0.25, s * 0.25, s * 0.09, s * 0.13, -0.4, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.ellipse(0, -s * 0.45, s * 0.09, s * 0.13, 0, 0, TAU); ctx.fill();
    } else if (kind === 'strawberry') {
      const g = ctx.createLinearGradient(0, -s, 0, s);
      g.addColorStop(0, '#ff8ba1'); g.addColorStop(1, '#ff3d5c');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(0, s * 0.85);
      ctx.bezierCurveTo(-s, s * 0.4, -s * 0.75, -s * 0.4, 0, -s * 0.6);
      ctx.bezierCurveTo(s * 0.75, -s * 0.4, s, s * 0.4, 0, s * 0.85);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#ffffff';
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * TAU;
        ctx.beginPath(); ctx.ellipse(Math.cos(a) * s * 0.38, Math.sin(a) * s * 0.48, s * 0.05, s * 0.08, a, 0, TAU); ctx.fill();
      }
      ctx.fillStyle = '#3fbf6b';
      ctx.fillRect(-s * 0.1, -s * 0.78, s * 0.2, s * 0.22);
      ctx.beginPath(); ctx.moveTo(0, -s * 0.92); ctx.lineTo(s * 0.35, -s * 0.72); ctx.lineTo(-s * 0.35, -s * 0.72); ctx.closePath(); ctx.fill();
    } else if (kind === 'banana') {
      ctx.fillStyle = '#ffe066';
      ctx.beginPath();
      ctx.arc(0, 0, s * 1.05, Math.PI * 0.55, Math.PI * 1.45, false);
      ctx.lineTo(s * 0.5, s * 0.55);
      ctx.bezierCurveTo(0, s * 1.05, -s * 0.7, s * 0.8, -s * 0.55, -s * 0.4);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#c98a1e';
      ctx.beginPath(); ctx.arc(s * 0.6, s * 0.5, s * 0.14, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(-s * 0.55, -s * 0.4, s * 0.12, 0, TAU); ctx.fill();
    } else if (kind === 'cherry') {
      ctx.strokeStyle = '#3fbf6b'; ctx.lineWidth = 3; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-s * 0.25, -s * 0.45); ctx.quadraticCurveTo(0, -s * 1.2, s * 0.3, -s * 0.4); ctx.stroke();
      ctx.fillStyle = '#e63950';
      ctx.beginPath(); ctx.arc(-s * 0.3, 0, s * 0.5, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(s * 0.3, 0, s * 0.5, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.75)';
      ctx.beginPath(); ctx.arc(-s * 0.45, -s * 0.18, s * 0.13, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(s * 0.15, -s * 0.18, s * 0.13, 0, TAU); ctx.fill();
    } else if (kind === 'orange') {
      const g = ctx.createRadialGradient(-s * 0.25, -s * 0.3, s * 0.2, 0, 0, s);
      g.addColorStop(0, '#ffd9a0'); g.addColorStop(0.5, '#ffab4d'); g.addColorStop(1, '#e8831e');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(0, 0, s * 0.9, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#3fbf6b';
      ctx.fillRect(-s * 0.12, -s * 0.95, s * 0.24, s * 0.2);
      ctx.beginPath(); ctx.ellipse(s * 0.34, -s * 0.78, s * 0.22, s * 0.12, -0.5, 0, TAU); ctx.fill();
    } else if (kind === 'apple') {
      const g = ctx.createRadialGradient(-s * 0.3, -s * 0.35, s * 0.2, 0, 0, s);
      g.addColorStop(0, '#ffb3c1'); g.addColorStop(0.5, '#ff4d6d'); g.addColorStop(1, '#d92045');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(0, s * 0.1, s * 0.82, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 2; ctx.stroke();
      ctx.strokeStyle = '#5b3d2f'; ctx.lineWidth = 3; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(0, -s * 0.6); ctx.quadraticCurveTo(s * 0.1, -s * 1.0, s * 0.35, -s * 1.0); ctx.stroke();
      ctx.fillStyle = '#3fbf6b';
      ctx.beginPath(); ctx.ellipse(s * 0.32, -s * 0.78, s * 0.26, s * 0.13, -0.5, 0, TAU); ctx.fill();
    }
    ctx.restore();
  }

  // ---------- scene pieces ----------
  function clouds(ctx, list, w, h) {
    for (const c of list) {
      fluff(ctx, c.x * w, c.y * h, c.s, c.color || 'rgba(255,255,255,.92)');
    }
  }

  function hill(ctx, x, y, w, h, color) {
    ctx.save();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(x, y + h, w * 0.5, h, 0, Math.PI, 0, true);
    ctx.fill();
    ctx.restore();
  }

  function sparkleField(ctx, list, w, h, t, alpha) {
    for (const s of list) {
      const tw = 0.5 + Math.sin(t * 2.5 + s.phase) * 0.5;
      ctx.globalAlpha = (alpha === undefined ? 1 : alpha) * (0.35 + tw * 0.65);
      sparkle(ctx, s.x * w, s.y * h, s.s * (0.7 + tw * 0.5), s.color || '#ffffff');
    }
    ctx.globalAlpha = 1;
  }

  global.CUTE = global.CUTE || {};
  Object.assign(global.CUTE, { shadow, gshadow, fluff, heart, star, sparkle, chibi, candy, fruit, clouds, hill, sparkleField, shade });
})(typeof window !== 'undefined' ? window : globalThis);

// ============ shared polish helpers (added for upgrade pass) ============
(function (global) {
  'use strict';
  const C = global.CUTE;
  const TAU = Math.PI * 2;

  // gradient sky from stops [{p, c}, ...]
  function sky(ctx, W, H, stops) {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    for (const s of stops) g.addColorStop(s.p, s.c);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  }

  // twinkling starfield
  function stars(ctx, list, t) {
    for (const s of list) {
      const a = 0.35 + Math.sin((t + s.phase) * 2.2) * 0.35;
      ctx.globalAlpha = a;
      C.sparkle(ctx, s.x, s.y, s.s, s.color || '#ffffff');
    }
    ctx.globalAlpha = 1;
  }

  // radial vignette overlay
  function vignette(ctx, W, H, strength) {
    const vg = ctx.createRadialGradient(W / 2, H / 2, H * 0.4, W / 2, H / 2, H * 1.05);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, `rgba(10,5,26,${strength || 0.4})`);
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, W, H);
  }

  // cute rounded panel with soft shadow + shine
  function panel(ctx, x, y, w, h, r, opts) {
    const o = opts || {};
    ctx.save();
    ctx.shadowColor = 'rgba(20,8,64,.35)';
    ctx.shadowBlur = 22; ctx.shadowOffsetY = 6;
    C.rrPath(ctx, x, y, w, h, r);
    const grad = ctx.createLinearGradient(0, y, 0, y + h);
    grad.addColorStop(0, o.top || '#ffffff');
    grad.addColorStop(1, o.bottom || '#e8d4f0');
    ctx.fillStyle = grad; ctx.fill();
    ctx.restore();
    // shine
    ctx.save();
    C.rrPath(ctx, x + 6, y + 6, w - 12, h * 0.34, Math.max(6, r - 4));
    ctx.fillStyle = 'rgba(255,255,255,.24)'; ctx.fill();
    ctx.restore();
  }

  // candy flower decor (5-petal)
  function flower(ctx, x, y, s, petalColor, centerColor) {
    ctx.save();
    ctx.fillStyle = petalColor || '#ff9fc0';
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU;
      ctx.beginPath();
      ctx.ellipse(x + Math.cos(a) * s * 0.7, y + Math.sin(a) * s * 0.7, s * 0.42, s * 0.42, 0, 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = centerColor || '#ffe6a8';
    ctx.beginPath(); ctx.arc(x, y, s * 0.3, 0, TAU); ctx.fill();
    ctx.restore();
  }

  // cute "sparkle ring" aura (ring glow behind an object)
  function aura(ctx, x, y, r, color) {
    ctx.save();
    ctx.strokeStyle = color || 'rgba(255,255,255,.5)';
    ctx.lineWidth = 3;
    ctx.globalAlpha = 0.55;
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke();
    ctx.globalAlpha = 0.18;
    ctx.shadowColor = color || 'rgba(255,255,255,.5)';
    ctx.shadowBlur = 24;
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke();
    ctx.restore();
  }

  // floating candy backdrop — soft dim candy glyphs around the edges
  function floatingCandies(ctx, list, t) {
    for (const f of list) {
      const y = f.y + Math.sin(t * f.speed + f.phase) * f.amp;
      ctx.globalAlpha = f.alpha;
      C.candy(ctx, f.x, y, f.size, f.color, f.kind);
    }
    ctx.globalAlpha = 1;
  }

  // ─── export ───
  Object.assign(global.CUTE, { sky, stars, vignette, panel, flower, aura, floatingCandies });
})(typeof window !== 'undefined' ? window : globalThis);
