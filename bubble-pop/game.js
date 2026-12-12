// Bubble Pop — cute pop rhythm (plain script)
(function () {
  'use strict';
  const C = window.CUTE;
  const DPR = Math.min(window.devicePixelRatio || 1, 2);
  const W = 960, H = 600;

  let canvas, ctx, state, bubbles, particles, sparkles;
  let score = 0, best = 0, lives = 3, level = 1, combo = 0, t = 0;
  let spawnTimer = 0, spawnInterval = 0.9;
  let muted = false, toastEl, shake = 0;

  const SPAWN_ZONE = { x: 0, y: 0, w: W, h: H };

  const BUBBLE_TYPES = [
    { color: '#ff9fc0', points: 2, size: 0.28, weight: 34, life: 3.2 },  // small sweet
    { color: '#ffb35a', points: 3, size: 0.40, weight: 26, life: 2.7 },
    { color: '#6ee09b', points: 4, size: 0.50, weight: 20, life: 2.2 },
    { color: '#a5b4fc', points: 5, size: 0.62, weight: 12, life: 1.9 },
    { color: '#fde047', points: 8, size: 0.78, weight: 6,  life: 1.6 },  // rare golden
    { color: '#3b2f52', points: 0, size: 0.34, weight: 5,  life: 2.8, bomb: true },
  ];

  function pickType(R) {
    let total = BUBBLE_TYPES.reduce((s, b) => s + b.weight, 0);
    let roll = R() * total;
    for (const b of BUBBLE_TYPES) { roll -= b.weight; if (roll <= 0) return b; }
    return BUBBLE_TYPES[0];
  }

  function reset(seed) {
    const R = C.rng(seed || Date.now() ^ 0x51ab);
    bubbles = [];
    particles = [];
    sparkles = Array.from({ length: 20 }, () => ({ x: Math.random() * W, y: Math.random() * H * 0.7, s: 2 + Math.random() * 3, phase: Math.random() * 6.28 }));
    score = 0; lives = 3; level = 1; combo = 0;
    spawnTimer = 0.4;
    spawnInterval = 0.9;
    t = 0; shake = 0;
    state = { mode: 'playing' };
    updateHud();
  }

  function spawnIntervalFor(lv) {
    return Math.max(0.32, 0.78 - (lv - 1) * 0.08);
  }
  function maxBubbles(lv) { return Math.min(13, 5 + lv); }

  function update(dt) {
    t += dt;
    particles = C.updateParticles(particles, dt);
    if (shake > 0) shake -= dt * 3;

    // spawn
    spawnTimer -= dt;
    if (spawnTimer <= 0 && bubbles.length < maxBubbles(level)) {
      spawnTimer = spawnIntervalFor(level) * (0.7 + Math.random() * 0.6);
      const R = C.rng(Date.now() ^ Math.floor(t * 100));
      const type = pickType(R);
      const maxR = (24 + R() * 14) * (0.85 + type.size * 0.6);
      bubbles.push({
        x: 70 + Math.random() * (W - 140),
        y: H + 30,
        r: maxR,
        maxR: maxR,
        vy: -(55 + Math.random() * 70) * (1 + level * 0.12),
        drift: (Math.random() - 0.5) * 22,
        age: 0,
        life: type.life * (1 - Math.min(0.4, level * 0.05)),
        color: type.color,
        points: type.points,
        bomb: !!type.bomb,
        pulse: Math.random() * 6.28,
        pop: 0,
      });
    }

    // move & expire
    for (const b of bubbles) {
      b.age += dt;
      b.y += b.vy * dt;
      b.x += b.drift * dt;
      b.pulse += dt * 3;
      if (b.x - b.r < 12) { b.x = 12 + b.r; b.drift = Math.abs(b.drift); }
      if (b.x + b.r > W - 12) { b.x = W - 12 - b.r; b.drift = -Math.abs(b.drift); }
      // expire → lost life
      if (b.age >= b.life) {
        b.expired = true;
        combo = 0;
        lives -= 1;
        C.audio.play('hit');
        C.burst(particles, { x: b.x, y: b.y, n: 10, power: 110, colors: [b.color, '#ffffff'], grav: 160, life: 0.5, maxSize: 4 });
        C.toast(toastEl, '💢 Quên mất!', 1200);
        updateHud();
        if (lives <= 0) { endGame(); return; }
      }
    }
    bubbles = bubbles.filter(b => !b.expired && !b.popped);
  }

  function pop(bubble) {
    if (state.mode !== 'playing') return;
    if (bubble.popped) return;
    bubble.popped = true;
    if (bubble.bomb) {
      // hit bomb — lose heart
      combo = 0;
      lives -= 1;
      shake = 0.55;
      C.audio.play('hit');
      C.burst(particles, { x: bubble.x, y: bubble.y, n: 20, power: 190, colors: ['#3b2f52', '#ff5a76', '#ffd25e'], grav: 260, life: 0.8, maxSize: 5 });
      C.toast(toastEl, '💣 Bum! Thở ra chút!', 1500);
      updateHud();
      if (lives <= 0) { endGame(); return; }
    } else {
      combo += 1;
      const pts = bubble.points + Math.min(10, Math.max(0, combo - 2));
      score += pts;
      C.audio.play('catch');
      C.burst(particles, { x: bubble.x, y: bubble.y, n: 14, power: 150, colors: [bubble.color, '#ffffff'], grav: 180, life: 0.65, maxSize: 4 });
      C.toast(toastEl, `+${pts}`, 700);
      updateHud();
      maybeLevel();
    }
  }

  function maybeLevel() {
    const newLevel = Math.floor(score / 40) + 1;
    if (newLevel > level) {
      level = newLevel;
      C.audio.play('clear');
      C.toast(toastEl, `🧩 Màn ${level}`, 1800);
      updateHud();
    }
  }

  function endGame() {
    if (state.mode !== 'playing') return;
    state = { mode: 'over' };
    best = C.bestScore('bubble', score).best;
    setText('over-score', String(score));
    setText('over-best', String(best));
    C.audio.play('lose');
    setTimeout(() => document.getElementById('overlay-over').classList.add('show'), 350);
  }

  function updateHud() {
    setText('hud-score', String(score));
    setText('hud-best', String(best));
    setText('hud-level', String(level));
    const h = document.getElementById('hearts');
    if (h) {
      let html = '';
      for (let i = 0; i < 3; i++) html += `<span class="${i < lives ? '' : 'dim'}">♥</span>`;
      h.innerHTML = html;
    }
  }

  function setText(id, t) { const el = document.getElementById(id); if (el) el.textContent = t; }

  // ============== RENDER ==============
  function render() {
    // garden-sky bg
    C.sky(ctx, W, H, [
      { p: 0, c: '#241c4e' },
      { p: 0.45, c: '#432e6e' },
      { p: 0.78, c: '#8f5178' },
      { p: 1, c: '#ff8fb3' },
    ]);
    // moon
    ctx.save();
    ctx.shadowColor = 'rgba(255,240,220,.55)'; ctx.shadowBlur = 40;
    const moonGrad = ctx.createRadialGradient(W - 210, 116, 8, W - 210, 116, 44);
    moonGrad.addColorStop(0, '#fff7e6'); moonGrad.addColorStop(1, '#f0d9b8');
    ctx.fillStyle = moonGrad;
    ctx.beginPath(); ctx.arc(W - 210, 116, 40, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#e8cfa8';
    ctx.beginPath(); ctx.arc(W - 226, 104, 7, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(W - 192, 132, 5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    // twinkling stars
    C.stars(ctx, sparkles, t);
    // soft clouds backdrop
    ctx.globalAlpha = 0.4;
    C.fluff(ctx, (t * 12) % (W + 300) - 150, 112, 64, '#ffffff');
    ctx.globalAlpha = 0.28;
    C.fluff(ctx, (t * 18 + 400) % (W + 300) - 150, 236, 46, '#ffffff');
    ctx.globalAlpha = 1;
    // gentle flowers in the corners
    ctx.save();
    C.flower(ctx, 40, H - 26, 11, '#ff8fab', '#ffe6a8');
    C.flower(ctx, W - 40, H - 30, 9, '#ffd25e', '#ffffff');
    ctx.restore();

    // bubbles
    for (const b of bubbles) drawBubble(b);

    // particles
    C.drawParticles(ctx, particles);

    if (shake > 0) {
      ctx.fillStyle = `rgba(255,90,118,${shake * 0.12})`;
      ctx.fillRect(0, 0, W, H);
    }

    // vignette
    C.vignette(ctx, W, H, 0.45);
  }

  function drawBubble(b) {
    const pulse = 1 + Math.sin(b.pulse) * 0.06;
    const r = b.r * pulse;
    // fade-in near the bottom edge
    const fade = Math.min(1, (H + 30 - b.y) / 55);
    ctx.globalAlpha = fade;
    // expiry countdown ring (outermost)
    const pct = Math.max(0, 1 - b.age / b.life);
    ctx.save();
    // glow
    ctx.shadowColor = b.bomb ? 'rgba(180,50,50,.55)' : b.color;
    ctx.shadowBlur = 18;
    // outer ring (timing)
    ctx.beginPath();
    ctx.arc(b.x, b.y, r + 6, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(255,255,255,0.55)`;
    ctx.lineWidth = 3;
    ctx.stroke();
    // inner time ring
    ctx.beginPath();
    ctx.arc(b.x, b.y, r + 11, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2) * pct);
    ctx.strokeStyle = b.bomb ? '#ff8a5a' : '#ffffff';
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.shadowBlur = 0;
    // body
    if (b.bomb) {
      const grad = ctx.createRadialGradient(b.x - r * 0.3, b.y - r * 0.3, r * 0.15, b.x, b.y, r);
      grad.addColorStop(0, '#5a4468'); grad.addColorStop(0.6, '#2a1f3d'); grad.addColorStop(1, '#140c24');
      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.arc(b.x, b.y, r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#0e081a'; ctx.lineWidth = 3; ctx.stroke();
      // exclamation
      ctx.fillStyle = '#ffd25e';
      ctx.beginPath(); ctx.arc(b.x, b.y - r * 0.18, r * 0.28, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#1a0f2a';
      ctx.fillRect(b.x - 3, b.y - r * 0.2, 6, r * 0.5);
      ctx.fillRect(b.x - 3, b.y + r * 0.32, 6, 5);
    } else {
      const grad = ctx.createRadialGradient(b.x - r * 0.35, b.y - r * 0.4, r * 0.15, b.x, b.y, r);
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.3, b.color);
      grad.addColorStop(1, shadeColor(b.color, 0.68));
      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.arc(b.x, b.y, r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 2.2; ctx.stroke();
      // shine
      ctx.fillStyle = 'rgba(255,255,255,.9)';
      ctx.beginPath(); ctx.ellipse(b.x - r * 0.38, b.y - r * 0.42, r * 0.3, r * 0.18, -0.6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.55)';
      ctx.beginPath(); ctx.ellipse(b.x + r * 0.35, b.y + r * 0.38, r * 0.2, r * 0.12, 0.6, 0, Math.PI * 2); ctx.fill();
      // heart glyph
      C.heart(ctx, b.x, b.y + r * 0.12, r * 0.42, 'rgba(255,255,255,.85)');
    }
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  function shadeColor(hex, f) {
    const n = parseInt(hex.replace('#', ''), 16);
    const rr = (n >> 16) & 255, gg = (n >> 8) & 255, bb = n & 255;
    return `rgb(${(rr * f) | 0},${(gg * f) | 0},${(bb * f) | 0})`;
  }

  function startGame() {
    C.audio.ensure();
    reset(Date.now() ^ 0x51ab);
    hideOverlays();
    document.body.classList.add('in-game');
  }

  function togglePause() {
    if (state.mode === 'playing') { state = { mode: 'paused' }; document.getElementById('overlay-pause').classList.add('show'); }
    else if (state.mode === 'paused') { state = { mode: 'playing' }; document.getElementById('overlay-pause').classList.remove('show'); }
  }

  function hideOverlays() { document.querySelectorAll('.overlay').forEach((o) => o.classList.remove('show')); }

  function resize() {
    const rect = canvas.parentElement.getBoundingClientRect();
    canvas.width = Math.round(rect.width * DPR);
    canvas.height = Math.round(rect.width * (H / W) * DPR);
    canvas.style.height = rect.width * (H / W) + 'px';
    ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
  }

  let last = 0;
  function loop(ts) {
    if (!last) last = ts;
    let dt = (ts - last) / 1000;
    last = ts;
    if (dt > 0.06) dt = 0.06;
    if (state.mode === 'playing') update(dt);
    else t += dt * 0.3;
    render();
    requestAnimationFrame(loop);
  }

  function bindInput() {
    window.addEventListener('keydown', (e) => {
      const k = e.key.toLowerCase();
      if (k === ' ' || k === 'enter') {
        if (state.mode === 'title' || state.mode === 'over') { startGame(); return; }
      }
      if (k === 'p' || k === 'escape') togglePause();
      if (k === 'm') toggleMute();
    });
    canvas.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (state.mode === 'title' || state.mode === 'over') { startGame(); return; }
      if (state.mode !== 'playing') return;
      const rect = canvas.getBoundingClientRect();
      const x = (e.clientX - rect.left) / rect.width * W;
      const y = (e.clientY - rect.top) / rect.height * H;
      // hit-test smallest-first
      const sorted = bubbles.slice().sort((a, b) => a.r - b.r);
      for (const b of sorted) {
        const dx = x - b.x, dy = y - b.y;
        if (dx * dx + dy * dy <= b.r * b.r) { pop(b); break; }
      }
    });
  }

  function toggleMute() {
    muted = !muted;
    C.audio.setMuted(muted);
    setText('btn-mute', muted ? '🔇' : '🔊');
  }

  function init() {
    canvas = document.getElementById('game');
    ctx = canvas.getContext('2d');
    toastEl = document.getElementById('toast');
    reset(1);
    state = { mode: 'title' };
    best = C.loadBest('bubble');
    updateHud();
    bindInput();
    resize();
    window.addEventListener('resize', resize);
    document.getElementById('btn-start').addEventListener('click', () => startGame());
    document.getElementById('btn-retry').addEventListener('click', () => startGame());
    document.getElementById('btn-resume').addEventListener('click', () => togglePause());
    document.getElementById('btn-pause').addEventListener('click', () => togglePause());
    document.getElementById('btn-mute').addEventListener('click', toggleMute);
    document.getElementById('btn-how').addEventListener('click', () => document.getElementById('help').classList.toggle('show'));
    document.getElementById('help').addEventListener('click', (e) => { if (e.target.id === 'help') e.target.classList.remove('show'); });
    requestAnimationFrame(loop);
  }

  window.CUTE._debugBubble = function () {
    return {
      mode: state.mode, score: score, best: best, lives: lives, level: level, combo: combo,
      bubbles: bubbles.map((b) => ({ x: b.x, y: b.y, r: b.r, bomb: b.bomb, age: b.age, life: b.life, color: b.color, points: b.points })),
    };
  };

  document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', init) : init();
})();
