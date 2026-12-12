// Cute Snake — classic snake with rainbow snake (plain script)
(function () {
  'use strict';
  const C = window.CUTE;
  const DPR = Math.min(window.devicePixelRatio || 1, 2);
  const W = 960, H = 600;
  const COLS = 30, ROWS = 18;
  const CELL = W / COLS; // 32

  let canvas, ctx, state, snake, food, particles, sparkles;
  let score = 0, best = 0, hearts = 3, level = 1, foodsEaten = 0;
  let stepMs = 220, lastStep = 0;
  let dir = { x: 1, y: 0 }, pendingDir = null;
  let muted = false, toastEl, shake = 0, t = 0;
  let loseFlash = 0;

  const FOODS = [
    { type: 'apple',   points: 10, weight: 50, color: '#ff5a76' },
    { type: 'strawberry', points: 20, weight: 26, color: '#ff7a9e' },
    { type: 'star',    points: 30, weight: 14, color: '#ffd25e' },
    { type: 'heart',   points: 0,  weight: 6,  color: '#ff5a76' },
    { type: 'bomb',    points: 0,  weight: 4,  color: '#3b2f52' },
  ];

  function pickFoodType(R) {
    let total = FOODS.reduce((s, f) => s + f.weight, 0);
    let roll = R() * total;
    for (const f of FOODS) { roll -= f.weight; if (roll <= 0) return f; }
    return FOODS[0];
  }

  function randomEmptyCell() {
    const occupied = new Set(snake.map(s => s.x + ',' + s.y));
    const cells = [];
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
      if (!occupied.has(x + ',' + y)) cells.push({ x, y });
    }
    return cells[Math.floor(Math.random() * cells.length)];
  }

  function spawnFood() {
    const R = C.rng(Date.now() ^ Math.floor(t * 100));
    const type = pickFoodType(R);
    const cell = randomEmptyCell();
    if (!cell) return;
    food = { x: cell.x, y: cell.y, type: type.type, points: type.points, color: type.color, phase: Math.random() * 6.28 };
  }

  function reset(seed) {
    t = 0;
    snake = [];
    const startY = Math.floor(ROWS / 2);
    const startX = 5;
    for (let i = 0; i < 4; i++) snake.push({ x: startX - i, y: startY });
    dir = { x: 1, y: 0 };
    pendingDir = null;
    score = 0; hearts = 3; level = 1; foodsEaten = 0;
    stepMs = 165;
    lastStep = 0;
    particles = [];
    sparkles = Array.from({ length: 22 }, () => ({ x: Math.random() * W, y: Math.random() * H, s: 2 + Math.random() * 3.5, phase: Math.random() * 6.28 }));
    muted = false;
    shake = 0;
    loseFlash = 0;
    state = { mode: 'playing' };
    spawnFood();
    updateHud();
  }

  function step() {
    if (pendingDir) {
      const nx = pendingDir.x, ny = pendingDir.y;
      // prevent reverse
      if (!(nx === -dir.x && ny === -dir.y)) {
        dir = { x: nx, y: ny };
      }
      pendingDir = null;
    }
    const head = { x: snake[0].x + dir.x, y: snake[0].y + dir.y };

    // wall collision
    if (head.x < 0 || head.y < 0 || head.x >= COLS || head.y >= ROWS) {
      loseLife('wall');
      return;
    }
    // body collision (ignore tail — tail will move away unless food eaten)
    const tail = snake[snake.length - 1];
    const willEat = food && head.x === food.x && head.y === food.y;
    for (let i = 0; i < (willEat ? snake.length : snake.length - 1); i++) {
      if (snake[i].x === head.x && snake[i].y === head.y) {
        loseLife('body');
        return;
      }
    }

    snake.unshift(head);

    if (willEat) {
      handleEat();
    } else {
      snake.pop();
    }
  }

  function handleEat() {
    const fx = food.x, fy = food.y;
    if (food.type === 'bomb') {
      hearts -= 1;
      C.audio.play('hit');
      C.burst(particles, { x: (fx + 0.5) * CELL, y: (fy + 0.5) * CELL, n: 18, power: 160, colors: ['#3b2f52', '#ff5a76', '#ffd25e'], grav: 260, life: 0.7, maxSize: 5 });
      combo = 0;
      C.toast(toastEl, '💣 Bom!', 1200);
      shake = 0.5;
      if (hearts <= 0) { endGame(); return; }
    } else if (food.type === 'heart') {
      if (hearts < 3) hearts += 1;
      else score += 40;
      C.audio.play('catch');
      C.burst(particles, { x: (fx + 0.5) * CELL, y: (fy + 0.5) * CELL, n: 14, power: 140, colors: ['#ff9aa5', '#ffffff'], grav: 180, life: 0.6, maxSize: 4 });
      C.toast(toastEl, '❤️ +1 tim', 1100);
    } else {
      const gain = food.points;
      combo += 1;
      const pts = Math.round(gain * (1 + Math.max(0, combo - 1) * 0.15));
      score += pts;
      foodsEaten += 1;
      C.audio.play('clear');
      C.burst(particles, { x: (fx + 0.5) * CELL, y: (fy + 0.5) * CELL, n: 12, power: 150, colors: [food.color, '#ffffff'], grav: 200, life: 0.6, maxSize: 4 });
      C.toast(toastEl, `+${pts}`, 800);
      // level up every 5
      if (foodsEaten % 5 === 0) {
        level += 1;
        stepMs = Math.max(70, Math.round(stepMs * 0.90));
        C.audio.play('win');
        C.toast(toastEl, `🧩 Màn ${level} · nhanh hơn!`, 1700);
      }
    }
    spawnFood();
    updateHud();
  }

  let combo = 0;

  function loseLife(reason) {
    if (state.mode !== 'playing') return;
    hearts -= 1;
    shake = 0.5;
    loseFlash = 1;
    combo = 0;
    C.audio.play('hit');
    C.toast(toastEl, '💥 Rơi!', 1100);
    if (hearts <= 0) { endGame(); return; }
    // reset snake to center
    const startY = Math.floor(ROWS / 2);
    snake = [];
    for (let i = 0; i < 4; i++) snake.push({ x: 5 - i, y: startY });
    dir = { x: 1, y: 0 };
    pendingDir = null;
    lastStep = 0;
    spawnFood();
    updateHud();
  }

  function endGame() {
    if (state.mode !== 'playing') return;
    state = { mode: 'over' };
    best = C.bestScore('snake', score).best;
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
      for (let i = 0; i < 3; i++) html += `<span class="${i < hearts ? '' : 'dim'}">♥</span>`;
      h.innerHTML = html;
    }
  }

  function setText(id, t) { const el = document.getElementById(id); if (el) el.textContent = t; }

  function update(dt) {
    t += dt;
    particles = C.updateParticles(particles, dt);
    if (shake > 0) shake -= dt * 4;
    if (loseFlash > 0) loseFlash -= dt * 2.5;

    lastStep += dt * 1000;
    if (lastStep >= stepMs) {
      lastStep = 0;
      step();
    }
  }

  // ============== RENDER ==============
  function render() {
    // sky
    C.sky(ctx, W, H, [
      { p: 0, c: '#1a1338' },
      { p: 0.5, c: '#322054' },
      { p: 1, c: '#5a3f78' },
    ]);
    // moon
    ctx.save();
    ctx.shadowColor = 'rgba(255,235,200,.55)'; ctx.shadowBlur = 36;
    ctx.fillStyle = '#fff1d6';
    ctx.beginPath(); ctx.arc(W - 130, 116, 34, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f0d9b8';
    ctx.beginPath(); ctx.arc(W - 142, 108, 6, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    // sparkles in background
    for (const s of sparkles) {
      ctx.globalAlpha = 0.3 + Math.sin((t + s.phase) * 2.2) * 0.35;
      C.sparkle(ctx, s.x, s.y, s.s, '#ffffff');
    }
    ctx.globalAlpha = 1;

    // board panel
    ctx.save();
    ctx.shadowColor = 'rgba(20,8,64,.45)'; ctx.shadowBlur = 24; ctx.shadowOffsetY = 8;
    C.rrPath(ctx, 8, 8, W - 16, H - 16, 18);
    const panel = ctx.createLinearGradient(0, 8, 0, H - 8);
    panel.addColorStop(0, '#f3e8fa'); panel.addColorStop(1, '#d8c4ea');
    ctx.fillStyle = panel;
    ctx.fill();
    ctx.restore();
    // subtle inner glow lines
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,.32)'; ctx.lineWidth = 2;
    C.rrPath(ctx, 12, 12, W - 24, H - 24, 14);
    ctx.stroke();
    ctx.restore();

    // checker cells (subtle)
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        if ((x + y) % 2 === 1) {
          ctx.fillStyle = 'rgba(255,255,255,.28)';
          ctx.fillRect(x * CELL + 8, y * CELL + 8, CELL, CELL);
        }
      }
    }

    // food
    if (food) drawFood();

    // snake
    drawSnake();

    // lose flash
    if (loseFlash > 0) {
      ctx.fillStyle = `rgba(255,90,118,${loseFlash * 0.22})`;
      ctx.fillRect(0, 0, W, H);
    }

    // particles
    C.drawParticles(ctx, particles);

    // vignette
    C.vignette(ctx, W, H, 0.42);

    if (shake > 0) {
      ctx.fillStyle = `rgba(255,120,140,${shake * 0.1})`;
      ctx.fillRect(0, 0, W, H);
    }
  }

  function drawFood() {
    const cx = (food.x + 0.5) * CELL;
    const cy = (food.y + 0.5) * CELL;
    const bounce = Math.sin(t * 6 + food.phase) * 3;
    ctx.save();
    // aura behind food
    C.aura(ctx, cx, cy + bounce, 18, food.color || '#ffffff');
    ctx.translate(cx, cy + bounce);

    if (food.type === 'apple') {
      ctx.fillStyle = '#ff5a76';
      ctx.beginPath(); ctx.arc(-5, 3, 8, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(5, 3, 8, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#b23045'; ctx.lineWidth = 1.6; ctx.stroke();
      ctx.strokeStyle = '#6b4423'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(0, -4); ctx.quadraticCurveTo(2, -11, 6, -12); ctx.stroke();
      ctx.fillStyle = '#3faf6a';
      ctx.beginPath(); ctx.ellipse(7, -11, 5, 3, 0.4, 0, Math.PI * 2); ctx.fill();
    } else if (food.type === 'strawberry') {
      ctx.fillStyle = '#ff7a9e';
      ctx.beginPath();
      ctx.moveTo(0, 11);
      ctx.quadraticCurveTo(-10, 2, 0, -9);
      ctx.quadraticCurveTo(10, 2, 0, 11);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#d43a54'; ctx.lineWidth = 1.6; ctx.stroke();
      ctx.fillStyle = '#46c47a';
      ctx.beginPath(); ctx.ellipse(0, -9, 6, 4, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff';
      for (let i = 0; i < 4; i++) {
        const a = Math.PI + (i / 3 - 0.5) * Math.PI * 0.8;
        ctx.beginPath(); ctx.ellipse(Math.cos(a) * 5, Math.sin(a) * 5 + 2, 1.3, 1.3, 0, 0, Math.PI * 2); ctx.fill();
      }
    } else if (food.type === 'star') {
      ctx.rotate(Math.sin(t * 3) * 0.2);
      C.star(ctx, 0, 0, 14, '#ffd25e');
    } else if (food.type === 'heart') {
      C.heart(ctx, 0, 0, 12, '#ff5a76');
    } else if (food.type === 'bomb') {
      ctx.fillStyle = '#241a3d';
      ctx.beginPath(); ctx.arc(0, 2, 11, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#0e081a'; ctx.lineWidth = 2; ctx.stroke();
      ctx.strokeStyle = '#c88b4e'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(0, -9); ctx.quadraticCurveTo(6, -16, 12, -13); ctx.stroke();
      ctx.fillStyle = '#ffd25e';
      C.sparkle(ctx, 12, -13, 5 + Math.sin(t * 10) * 2, '#ffd25e');
    }
    ctx.restore();
  }

  function drawSnake() {
    const segCount = snake.length;
    for (let i = segCount - 1; i >= 0; i--) {
      const seg = snake[i];
      const cx = (seg.x + 0.5) * CELL;
      const cy = (seg.y + 0.5) * CELL;
      const frac = i / Math.max(1, segCount - 1); // 0 = head, 1 = tail
      const r = i === 0 ? 13 : 12 - frac * 4.4;
      const hue = (t * 55 + i * 24) % 360;
      // body segment with stripe pattern
      const grad = ctx.createRadialGradient(cx - 4, cy - 5, 2, cx, cy, r);
      grad.addColorStop(0, `hsl(${hue}, 86%, 84%)`);
      grad.addColorStop(1, `hsl(${hue}, 76%, 60%)`);
      ctx.fillStyle = grad;
      ctx.strokeStyle = `hsl(${hue}, 65%, 42%)`;
      ctx.lineWidth = 2.2;
      const bob = Math.sin(t * 5 - i * 0.6) * 1.5;
      ctx.beginPath();
      ctx.ellipse(cx, cy + bob, r, r * 0.92, 0, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
      // polka-dot stripe
      ctx.fillStyle = 'rgba(255,255,255,.5)';
      ctx.beginPath(); ctx.arc(cx, cy + bob - r * 0.35, 2.4 - frac * 1.2, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(cx, cy + bob + r * 0.4, 2.1 - frac * 1.2, 0, Math.PI * 2); ctx.fill();

      if (i === 0) {
        // eyes (left/right based on dir - rotate)
        const look = { x: dir.x, y: dir.y };
        // head shine
        ctx.fillStyle = 'rgba(255,255,255,.55)';
        ctx.beginPath(); ctx.ellipse(cx - 4, cy - 5, 4.4, 2.8, -0.6, 0, Math.PI * 2); ctx.fill();
        // eyes oriented by direction
        const ex = look.x * 3, ey = look.y * 3;
        const eyeOff = 4;
        const px = look.y, py = -look.x; // perpendicular
        ctx.fillStyle = '#1a1030';
        ctx.beginPath(); ctx.arc(cx + ex + px * eyeOff, cy + ey + py * eyeOff, 2.6, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(cx + ex - px * eyeOff, cy + ey - py * eyeOff, 2.6, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(cx + ex + px * eyeOff - 0.9, cy + ey + py * eyeOff - 0.9, 1.1, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(cx + ex - px * eyeOff - 0.9, cy + ey - py * eyeOff - 0.9, 1.1, 0, Math.PI * 2); ctx.fill();
        // tiny smile
        ctx.strokeStyle = '#1a1030'; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.arc(cx + look.x * 1.5, cy + look.y * 1.5 + 3, 2.6, 0.2, Math.PI - 0.2); ctx.stroke();
      } else if (i === segCount - 1 && segCount > 2) {
        // tail tip
        ctx.fillStyle = '#ffe6ef';
        ctx.beginPath(); ctx.ellipse(cx, cy, r * 0.4, r * 0.4, 0, 0, Math.PI * 2); ctx.fill();
      }
    }
  }

  // ============== INPUT ==============
  function setDir(dx, dy) {
    if (state.mode !== 'playing') return;
    const nx = dx, ny = dy;
    if (nx === -dir.x && ny === -dir.y) return;
    pendingDir = { x: nx, y: ny };
  }

  function bindInput() {
    window.addEventListener('keydown', (e) => {
      const k = e.key.toLowerCase();
      if (k === 'arrowup' || k === 'w') { e.preventDefault(); setDir(0, -1); }
      else if (k === 'arrowdown' || k === 's') { e.preventDefault(); setDir(0, 1); }
      else if (k === 'arrowleft' || k === 'a') { e.preventDefault(); setDir(-1, 0); }
      else if (k === 'arrowright' || k === 'd') { e.preventDefault(); setDir(1, 0); }
      else if (k === ' ' || k === 'enter') {
        if (state.mode === 'title' || state.mode === 'over') { startGame(); return; }
      }
      else if (k === 'p' || k === 'escape') togglePause();
      else if (k === 'm') toggleMute();
    });
    // swipe controls (directional)
    let touchStart = null;
    canvas.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (state.mode === 'title' || state.mode === 'over') { startGame(); return; }
      touchStart = { x: e.clientX, y: e.clientY };
    });
    canvas.addEventListener('pointermove', (e) => {
      if (!touchStart) return;
      const dx = e.clientX - touchStart.x, dy = e.clientY - touchStart.y;
      if (Math.hypot(dx, dy) < 30) return;
      const ax = Math.abs(dx), ay = Math.abs(dy);
      if (ax > ay) setDir(dx > 0 ? 1 : -1, 0);
      else setDir(0, dy > 0 ? 1 : -1);
      touchStart = { x: e.clientX, y: e.clientY };
    });
    canvas.addEventListener('pointerup', () => { touchStart = null; });
    canvas.addEventListener('pointercancel', () => { touchStart = null; });
  }

  function toggleMute() { muted = !muted; C.audio.setMuted(muted); setText('btn-mute', muted ? '🔇' : '🔊'); }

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

  function init() {
    canvas = document.getElementById('game');
    ctx = canvas.getContext('2d');
    toastEl = document.getElementById('toast');
    reset(1);
    state = { mode: 'title' };
    best = C.loadBest('snake');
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

  window.CUTE._debugSnake = function () {
    return {
      mode: state.mode, score: score, best: best, hearts: hearts, level: level, combo: combo,
      length: snake.length, dir: dir,
      head: snake[0], food: food ? { x: food.x, y: food.y, type: food.type } : null,
      body: snake.map(s => ({ x: s.x, y: s.y })),
      foodsEaten: foodsEaten, stepMs: stepMs,
    };
  };

  document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', init) : init();
})();
