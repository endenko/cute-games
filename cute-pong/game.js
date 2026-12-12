// Cute Pong — arcade with cute candy ball (plain script)
(function () {
  'use strict';
  const C = window.CUTE;
  const DPR = Math.min(window.devicePixelRatio || 1, 2);
  const W = 960, H = 600;

  let canvas, ctx, state, particles, sparkles;
  let score = 0, best = 0, hearts = 3, level = 1;
  let t = 0, muted = false, toastEl, shake = 0;
  let serveTimer = 0;
let aiErrorSeed = 0;

  const PLAYER_Y = H - 70;
  const AI_Y = 70;
  const PADDLE_W = 116, PADDLE_H = 16;
  let player = { x: W / 2, targetX: W / 2 };
  let ai = { x: W / 2 };
  let ball = { x: W / 2, y: H / 2, vx: 0, vy: 0, r: 14, spin: 0 };
  const BASE_SPEED = 460;

  const SPEED_CHAIN = { base: BASE_SPEED, ramp: 30 };

  function speedFor(lv) { return Math.min(820, BASE_SPEED + (lv - 1) * SPEED_CHAIN.ramp); }

  function reset(seed) {
    t = 0;
    particles = [];
    sparkles = Array.from({ length: 24 }, () => ({ x: Math.random() * W, y: Math.random() * H, s: 2 + Math.random() * 3.5, phase: Math.random() * 6.28 }));
    score = 0; hearts = 3; level = 1;
    player = { x: W / 2, targetX: W / 2 };
    ai = { x: W / 2 };
    spawnBall();
    serveTimer = 0.7;
    state = { mode: 'playing' };
    updateHud();
  }

  function spawnBall() {
    ball.x = W / 2 + (Math.random() - 0.5) * 160;
    ball.y = H / 2;
    // launch toward player first
    const angle = (Math.random() - 0.5) * 0.7 + Math.PI / 2;
    const sp = speedFor(level) * 0.7;
    ball.vx = Math.cos(angle) * sp;
    ball.vy = Math.sin(angle) * sp;
    ball.spin = (Math.random() - 0.5) * 6;
  }

  function update(dt) {
    t += dt;
    particles = C.updateParticles(particles, dt);
    if (shake > 0) shake -= dt * 3;

    // player movement via keys
    const keySpeed = 720 * dt;
    if (keysLeft) player.targetX -= keySpeed;
    if (keysRight) player.targetX += keySpeed;
    player.targetX = Math.max(PADDLE_W / 2 + 8, Math.min(W - PADDLE_W / 2 - 8, player.targetX));
    const pd = player.targetX - player.x;
    player.x += pd * Math.min(1, dt * 14);

    // AI: human-like — slower reaction, smaller lead, recovers to center
    const aiSpeed = Math.min(440, 130 + level * 28);
    let aiTarget = W / 2;
    if (ball.vy < 0) {
      // track only after ball moved meaningfully upward (reaction delay)
      if (ball.y < H * 0.55) {
        aiTarget = ball.x + ball.vx * 0.13;
      }
    }
    // occasionally miss: AI stalls briefly (mistake window)
    if (aiErrorSeed === 0 || Math.random() < 0.005) aiErrorSeed = (Math.random() - 0.5) * 70;
    const err = aiTarget - ai.x;
    const errAbs = Math.abs(err);
    ai.x += Math.sign(err) * Math.min(errAbs, aiSpeed * dt);
    // AI mistake bursts — brief inability to track
    if (Math.random() < 0.002) aiErrorSeed = 200;
    ai.x = Math.max(PADDLE_W / 2 + 8, Math.min(W - PADDLE_W / 2 - 8, ai.x + aiErrorSeed * dt * 0.001));

    if (serveTimer > 0) {
      serveTimer -= dt;
      return; // ball stays frozen at spawn position
    }

    // ball movement
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    ball.spin += dt * 8;

    // side walls
    if (ball.x - ball.r < 0) { ball.x = ball.r; ball.vx *= -1; C.audio.play('bounce'); }
    if (ball.x + ball.r > W) { ball.x = W - ball.r; ball.vx *= -1; C.audio.play('bounce'); }

    // AI paddle hit
    const aiRect = { x: ai.x - PADDLE_W / 2, y: AI_Y - PADDLE_H / 2, w: PADDLE_W, h: PADDLE_H };
    if (ball.vy < 0 &&
        ball.x > aiRect.x - ball.r && ball.x < aiRect.x + aiRect.w + ball.r &&
        ball.y - ball.r < aiRect.y + aiRect.h) {
      const impact = (ball.x - ai.x) / (PADDLE_W / 2); // -1..1
      const angle = impact * 0.82;
      const sp = Math.min(820, Math.hypot(ball.vx, ball.vy) * 1.06 + 8);
      ball.vx = Math.sin(angle) * sp;
      ball.vy = Math.cos(angle) * sp;
      ball.y = aiRect.y + aiRect.h + ball.r + 1;
      C.audio.play('bounce');
      C.burst(particles, { x: ball.x, y: ball.y, n: 5, power: 90, colors: ['#a5b4fc', '#ffffff'], grav: 120, life: 0.4, maxSize: 3 });
    }

    // player paddle hit
    const playerRect = { x: player.x - PADDLE_W / 2, y: PLAYER_Y - PADDLE_H / 2, w: PADDLE_W, h: PADDLE_H };
    if (ball.vy > 0 &&
        ball.x > playerRect.x - ball.r && ball.x < playerRect.x + playerRect.w + ball.r &&
        ball.y + ball.r > playerRect.y && ball.y < playerRect.y + playerRect.h + ball.r) {
      const impact = (ball.x - player.x) / (PADDLE_W / 2);
      const angle = impact * 0.82;
      const sp = Math.min(820, Math.hypot(ball.vx, ball.vy) * 1.06 + 8);
      ball.vx = Math.sin(angle) * sp;
      ball.vy = -Math.abs(Math.cos(angle) * sp);
      ball.y = playerRect.y - ball.r - 1;
      C.audio.play('bounce');
      C.burst(particles, { x: ball.x, y: ball.y, n: 7, power: 110, colors: ['#ff9fc0', '#ffffff'], grav: 140, life: 0.4, maxSize: 3 });
    }

    // misses
    if (ball.y > H + 30) {
      // player missed
      hearts -= 1;
      combo = 0;
      C.audio.play('hit');
      shake = 0.45;
      C.toast(toastEl, hearts > 0 ? '💥 Mất tim' : '💔 Hết tim', 1200);
      updateHud();
      if (hearts <= 0) { endGame(); return; }
      serveTimer = 0.85;
      spawnBall();
    }
    if (ball.y < -30) {
      // AI missed — player wins a point
      score += 1;
      combo += 1;
      C.audio.play('clear');
      C.burst(particles, { x: W / 2, y: 30, n: 14, power: 150, colors: ['#ffd25e', '#ff9fc0'], grav: 200, life: 0.7, maxSize: 4 });
      C.toast(toastEl, `+1 · Combo ×${combo}`, 900);
      updateHud();
      maybeLevel();
      serveTimer = 0.7;
      spawnBall();
    }
  }

  let combo = 0;

  function maybeLevel() {
    if (score >= level * 3) {
      level += 1;
      C.audio.play('win');
      C.toast(toastEl, `🧩 Màn ${level}`, 1600);
      updateHud();
    }
  }

  function endGame() {
    if (state.mode !== 'playing') return;
    state = { mode: 'over' };
    best = C.bestScore('pong', score).best;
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

  // ============== RENDER ==============
  function render() {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#241a3f');
    g.addColorStop(0.5, '#3a2860');
    g.addColorStop(1, '#5a3f78');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    // sparkles
    for (const s of sparkles) {
      ctx.globalAlpha = 0.4 + Math.sin((t + s.phase) * 2.4) * 0.4;
      C.sparkle(ctx, s.x, s.y, s.s, '#ffffff');
    }
    ctx.globalAlpha = 1;

    // moon
    ctx.save();
    ctx.shadowColor = 'rgba(255,240,220,.5)'; ctx.shadowBlur = 36;
    const pongMoon = ctx.createRadialGradient(W - 130, 130, 6, W - 130, 130, 32);
    pongMoon.addColorStop(0, '#fff7e6'); pongMoon.addColorStop(1, '#eedcbe');
    ctx.fillStyle = pongMoon;
    ctx.beginPath(); ctx.arc(W - 130, 130, 32, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#f0d9b8';
    ctx.beginPath(); ctx.arc(W - 142, 124, 6, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(W - 118, 142, 4.5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    // center dashed line
    ctx.save();
    ctx.setLineDash([14, 12]);
    ctx.strokeStyle = 'rgba(255,255,255,.32)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(30, H / 2); ctx.lineTo(W - 30, H / 2);
    ctx.stroke();
    ctx.restore();

    // center sparkle motif
    C.sparkle(ctx, W / 2, H / 2, 15, 'rgba(255,255,255,.5)');

    // AI paddle
    drawPaddle(ai.x, AI_Y, '#a5b4fc', '#4c4088');
    // Player paddle
    drawPaddle(player.x, PLAYER_Y, '#ff9fc0', '#c9485e');

    // ball
    drawBall();

    // particles
    C.drawParticles(ctx, particles);

    // vignette
    C.vignette(ctx, W, H, 0.42);

    if (shake > 0) {
      ctx.fillStyle = `rgba(255,90,118,${shake * 0.12})`;
      ctx.fillRect(0, 0, W, H);
    }
  }

  function drawPaddle(cx, y, color, dark) {
    ctx.save();
    ctx.shadowColor = 'rgba(10,4,30,.4)'; ctx.shadowBlur = 12; ctx.shadowOffsetY = 3;
    C.rrPath(ctx, cx - PADDLE_W / 2, y - PADDLE_H / 2, PADDLE_W, PADDLE_H, 8);
    const grad = ctx.createLinearGradient(0, y - PADDLE_H / 2, 0, y + PADDLE_H / 2);
    grad.addColorStop(0, color); grad.addColorStop(1, dark);
    ctx.fillStyle = grad; ctx.fill();
    ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
    // shine
    ctx.fillStyle = 'rgba(255,255,255,.4)';
    ctx.fillRect(cx - PADDLE_W / 2 + 6, y - PADDLE_H / 2 + 3, PADDLE_W - 12, 4);
    // paw
    ctx.fillStyle = 'rgba(255,255,255,.6)';
    ctx.beginPath(); ctx.ellipse(cx, y, PADDLE_W * 0.4, 3, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function drawBall() {
    ctx.save();
    // trail
    const trail = 6;
    for (let i = 1; i <= trail; i++) {
      const tt = i / trail;
      ctx.globalAlpha = 0.18 * (1 - tt);
      ctx.fillStyle = '#ff9fc0';
      ctx.beginPath(); ctx.arc(ball.x - ball.vx * 0.003 * i, ball.y - ball.vy * 0.003 * i, ball.r * (1 - tt * 0.7), 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;

    // aura ring
    ctx.save();
    ctx.globalAlpha = 0.35 + Math.sin(t * 4) * 0.12;
    ctx.strokeStyle = '#ffd6a0'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(ball.x, ball.y, ball.r + 8 + Math.sin(t * 3) * 2.5, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();

    // ball
    ctx.shadowColor = 'rgba(255,160,200,.85)'; ctx.shadowBlur = 22;
    const grad = ctx.createRadialGradient(ball.x - 4, ball.y - 5, 4, ball.x, ball.y, ball.r);
    grad.addColorStop(0, '#fff0f3');
    grad.addColorStop(0.4, '#ff6e8a');
    grad.addColorStop(1, '#d23b62');
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 2; ctx.stroke();
    // shine
    ctx.fillStyle = 'rgba(255,255,255,.9)';
    ctx.beginPath(); ctx.ellipse(ball.x - 5, ball.y - 6, 5, 3, -0.6, 0, Math.PI * 2); ctx.fill();
    // candy stripe
    ctx.save();
    ctx.translate(ball.x, ball.y);
    ctx.rotate(ball.spin);
    ctx.fillStyle = 'rgba(255,255,255,.55)';
    ctx.fillRect(-ball.r + 2, -3, ball.r * 2 - 4, 6);
    ctx.restore();
    ctx.restore();
  }

  // ============== INPUT ==============
  let keysLeft = false, keysRight = false;
  function bindInput() {
    window.addEventListener('keydown', (e) => {
      const k = e.key.toLowerCase();
      if (k === 'arrowleft' || k === 'a') { e.preventDefault(); keysLeft = true; }
      else if (k === 'arrowright' || k === 'd') { e.preventDefault(); keysRight = true; }
      else if (k === ' ' || k === 'enter') {
        if (state.mode === 'title' || state.mode === 'over') { startGame(); return; }
      }
      else if (k === 'p' || k === 'escape') togglePause();
      else if (k === 'm') toggleMute();
    });
    window.addEventListener('keyup', (e) => {
      const k = e.key.toLowerCase();
      if (k === 'arrowleft' || k === 'a') keysLeft = false;
      if (k === 'arrowright' || k === 'd') keysRight = false;
    });
    canvas.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (state.mode === 'title' || state.mode === 'over') { startGame(); return; }
      drag = true;
      movePaddleTo(e);
    });
    canvas.addEventListener('pointermove', (e) => { if (drag) movePaddleTo(e); });
    canvas.addEventListener('pointerup', () => { drag = false; });
    canvas.addEventListener('pointercancel', () => { drag = false; });
  }

  let drag = false;
  function movePaddleTo(e) {
    const rect = canvas.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width * W;
    player.targetX = Math.max(PADDLE_W / 2 + 8, Math.min(W - PADDLE_W / 2 - 8, x));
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
    if (dt > 0.05) dt = 0.05;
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
    best = C.loadBest('pong');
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

  window.CUTE._debugPongSet = function (x) {
    player.targetX = Math.max(PADDLE_W / 2 + 8, Math.min(W - PADDLE_W / 2 - 8, x));
  };

  window.CUTE._debugPong = function () {
    return {
      mode: state.mode, score: score, best: best, hearts: hearts, level: level, combo: combo,
      ball: { x: ball.x, y: ball.y, vy: ball.vy, vx: ball.vx }, serveTimer: serveTimer,
      player: { x: player.x }, ai: { x: ai.x },
    };
  };

  document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', init) : init();
})();
