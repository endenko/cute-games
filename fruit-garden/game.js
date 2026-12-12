// Fruit Garden — catch falling fruits (plain script)
(function () {
  'use strict';
  const C = window.CUTE;
  const DPR = Math.min(window.devicePixelRatio || 1, 2);
  const W = 960, H = 600;

  let canvas, ctx, state, basket, fruits, particles, sparkles;
  let score = 0, best = 0, lives = 3, level = 1;
  let spawnTimer = 0, spawnInterval = 1.0;
  let shake = 0, muted = false, t = 0;
  let missed = 0, toastEl;

  const BASKET_Y = H - 74;
  const BASKET_W = 118;
  const BASKET_H = 56;

  // fruit definitions
  const FRUITS = [
    { type: 'apple',     color: '#e8485f', points: 1,  r: 22, weight: 26, bomb: false },
    { type: 'orange',    color: '#ff8c42', points: 2,  r: 22, weight: 24, bomb: false },
    { type: 'banana',    color: '#ffd25e', points: 3,  r: 25, weight: 16, bomb: false },
    { type: 'strawberry', color: '#ff5a76', points: 4,  r: 21, weight: 18, bomb: false },
    { type: 'blueberry', color: '#5a7bd0', points: 5,  r: 19, weight: 10, bomb: false },
    { type: 'bomb',      color: '#3b2f52', points: 0,  r: 24, weight: 6,  bomb: true },
  ];

  function pickFruit(R) {
    const total = FRUITS.reduce((s, f) => s + f.weight, 0);
    let roll = R() * total;
    for (const f of FRUITS) { roll -= f.weight; if (roll <= 0) return f; }
    return FRUITS[0];
  }

  function reset(seed) {
    const R = C.rng(seed || Date.now() ^ 0x51ab);
    basket = { x: W / 2, w: BASKET_W, targetX: W / 2 };
    fruits = [];
    particles = [];
    sparkles = Array.from({ length: 18 }, () => ({ x: Math.random() * W, y: Math.random() * H * 0.6, s: 2 + Math.random() * 3, phase: Math.random() * 6.28 }));
    score = 0; lives = 3; level = 1; missed = 0;
    spawnTimer = 0.6;
    spawnInterval = 1.0;
    t = 0; shake = 0;
    state = { mode: 'playing' };
    updateHud();
  }

  function speedFor(lv) { return 210 + Math.min(260, (lv - 1) * 34); }
  function spawnIntFor(lv) { return Math.max(0.42, 1.0 - (lv - 1) * 0.09); }

  function update(dt) {
    t += dt;
    // basket movement
    const dx = basket.targetX - basket.x;
    basket.x += dx * Math.min(1, dt * 14);

    // particles
    particles = C.updateParticles(particles, dt);

    // spawn
    spawnTimer -= dt;
    if (spawnTimer <= 0) {
      spawnTimer = spawnIntFor(level) * (0.75 + Math.random() * 0.5);
      const R = C.rng(Date.now() ^ Math.floor(t * 100));
      const f = pickFruit(R);
      const spin = (Math.random() - 0.5) * 4;
      fruits.push({
        x: 60 + Math.random() * (W - 120), y: -40,
        vy: speedFor(level) * (0.85 + Math.random() * 0.3),
        type: f.type, color: f.color, points: f.points, r: f.r, bomb: f.bomb,
        spin: spin, frame: Math.random() * 10,
      });
    }

    // fall & catch
    const B = BASKET_Y;
    for (const fr of fruits) {
      fr.y += fr.vy * dt;
      fr.frame += dt;
      // catch?
      if (fr.y + fr.r > B - 24 && fr.y + fr.r < B + 6 && Math.abs(fr.x - basket.x) < basket.w / 2 + fr.r * 0.55) {
        fr.caught = true;
        if (fr.bomb) {
          lives -= 1;
          missed = Math.max(0, missed - 0);
          C.audio.play('hit');
          C.burst(particles, { x: fr.x, y: fr.y, n: 16, power: 180, colors: ['#3b2f52', '#ff8fab', '#ffd25e'], grav: 300, life: 0.8, maxSize: 5 });
          shake = 0.5;
          C.toast(toastEl, '💣 Hứng bom!', 1600);
          updateHud();
          if (lives <= 0) endGame();
        } else {
          score += fr.points;
          missed = 0;
          C.audio.play('catch');
          C.burst(particles, { x: fr.x, y: B - 12, n: 8, power: 100, colors: [fr.color, '#ffffff'], grav: 170, life: 0.5, maxSize: 4 });
          updateHud();
          maybeLevelUp();
        }
      }
    }
    // miss
    for (const fr of fruits) {
      if (!fr.caught && fr.y - fr.r > H) {
        fr.missed = true;
        if (!fr.bomb) {
          missed += 1;
          if (missed >= 2) {
            missed = 0;
            lives -= 1;
            updateHud();
            C.audio.play('hit');
            C.toast(toastEl, '💧 Hai trái rơi! Mất tim', 1600);
            if (lives <= 0) endGame();
          }
        }
      }
    }
    fruits = fruits.filter((f) => !f.caught && !f.missed);

    if (shake > 0) shake -= dt * 4;
  }

  function maybeLevelUp() {
    const newLevel = Math.floor(score / 15) + 1;
    if (newLevel > level) {
      level = newLevel;
      C.toast(toastEl, '🧩 Màn ' + level, 1800);
      C.audio.play('clear');
      C.burst(particles, { x: basket.x, y: 120, n: 18, power: 160, colors: ['#ffd25e', '#ff8fab', '#fff6b8'], grav: 160, life: 0.8, maxSize: 4 });
      updateHud();
    }
  }

  function endGame() {
    if (state.mode !== 'playing') return;
    state.mode = 'over';
    best = C.bestScore('fruity', score).best;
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
    // background: garden gradient
    C.sky(ctx, W, H, [
      { p: 0, c: '#262a52' },
      { p: 0.5, c: '#453a6e' },
      { p: 0.82, c: '#8f5f74' },
      { p: 1, c: '#e8a0a3' },
    ]);
    // moon + craters
    ctx.save();
    ctx.shadowColor = 'rgba(255,240,220,.55)'; ctx.shadowBlur = 40;
    const moonGrad = ctx.createRadialGradient(W - 190, 108, 8, W - 190, 108, 40);
    moonGrad.addColorStop(0, '#fff7e6'); moonGrad.addColorStop(1, '#f2ddbb');
    ctx.fillStyle = moonGrad;
    ctx.beginPath(); ctx.arc(W - 190, 108, 36, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#e7cda8';
    ctx.beginPath(); ctx.arc(W - 205, 99, 6.5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(W - 177, 121, 5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    // sky stars / sparkles
    C.stars(ctx, sparkles, t);
    // distant garden rows (decor)
    drawGarden();
    // ground
    const gg = ctx.createLinearGradient(0, BASKET_Y + 24, 0, H);
    gg.addColorStop(0, '#3c2f5e');
    gg.addColorStop(1, '#241a3d');
    ctx.fillStyle = gg;
    ctx.fillRect(0, BASKET_Y + 24, W, H - (BASKET_Y + 24));
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, BASKET_Y + 24, W, 3);

    // fruits
    for (const fr of fruits) drawFruit(fr);

    // basket
    drawBasket();

    // particles
    C.drawParticles(ctx, particles);

    // vignette
    C.vignette(ctx, W, H, 0.42);
  }

  function drawGarden() {
    // garden rows: silhouette bush arcs behind
    ctx.fillStyle = '#372a54';
    for (let i = 0; i < 8; i++) {
      const x = (i * 130 + 60) % W;
      const bob = Math.sin((t + i) * 1.4) * 3;
      ctx.beginPath(); ctx.ellipse(x, BASKET_Y + 2 + bob, 70, 22, 0, Math.PI, 0, true); ctx.fill();
    }
    // little flowers in the distance
    for (let i = 0; i < 12; i++) {
      const x = (i * 97 + 31) % W;
      const y = BASKET_Y - 6 + Math.sin(i * 7 + t * 1.2) * 3;
      const c = ['#ff8fab', '#ffd25e', '#7ee0c2'][i % 3];
      ctx.fillStyle = c;
      for (let j = 0; j < 5; j++) {
        const a = (j / 5) * Math.PI * 2 + i;
        ctx.beginPath(); ctx.ellipse(x + Math.cos(a) * 5, y + Math.sin(a) * 5, 2.6, 2.6, 0, 0, Math.PI * 2); ctx.fill();
      }
    }
  }

  function drawBasket() {
    const bx = basket.x, by = BASKET_Y;
    ctx.save();
    // shadow
    ctx.fillStyle = 'rgba(0,0,0,.28)';
    ctx.beginPath(); ctx.ellipse(bx, by + 26, basket.w * 0.62, 10, 0, 0, Math.PI * 2); ctx.fill();
    // body: wicker
    const grad = ctx.createLinearGradient(bx - basket.w / 2, 0, bx + basket.w / 2, 0);
    grad.addColorStop(0, '#8f5a33'); grad.addColorStop(0.5, '#c08048'); grad.addColorStop(1, '#8f5a33');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(bx - basket.w / 2, by - 10);
    ctx.lineTo(bx + basket.w / 2, by - 10);
    ctx.lineTo(bx + basket.w * 0.36, by + 34);
    ctx.lineTo(bx - basket.w * 0.36, by + 34);
    ctx.closePath();
    ctx.fill();
    // basket ribs
    ctx.strokeStyle = 'rgba(60,30,10,.5)';
    ctx.lineWidth = 3;
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(bx + i * 22, by - 8);
      ctx.lineTo(bx + i * 16, by + 32);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(60,30,10,.4)';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(bx - basket.w / 2 + 6, by + 14); ctx.lineTo(bx + basket.w / 2 - 6, by + 14); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(bx - basket.w / 2 + 10, by + 24); ctx.lineTo(bx + basket.w / 2 - 10, by + 24); ctx.stroke();
    // rim
    const rim = ctx.createLinearGradient(bx - basket.w / 2, 0, bx + basket.w / 2, 0);
    rim.addColorStop(0, '#6e4022'); rim.addColorStop(0.5, '#a66a38'); rim.addColorStop(1, '#6e4022');
    ctx.fillStyle = rim;
    C.rrPath(ctx, bx - basket.w / 2 - 6, by - 20, basket.w + 12, 18, 9);
    ctx.fill();
    // ribbon
    ctx.fillStyle = '#ff5a76';
    ctx.beginPath(); ctx.ellipse(bx, by - 20, 12, 6, 0, Math.PI, 0, true); ctx.fill();
    ctx.restore();
  }

  function drawFruit(fr) {
    const bob = Math.sin(fr.frame * 5) * 3;
    ctx.save();
    ctx.translate(fr.x, fr.y + bob);
    ctx.rotate((fr.spin * Math.sin(fr.frame * 3)) / 3);
    const r = fr.r;
    if (fr.bomb) {
      // black bomb with spark
      ctx.strokeStyle = '#241a3d';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(-4, 38, 6, 6, 0, 0, Math.PI * 2); ctx.stroke();
      // nope draw body
      ctx.fillStyle = '#241a3d';
      ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#0f0a1e'; ctx.lineWidth = 3; ctx.stroke();
      // fuse
      ctx.strokeStyle = '#c88b4e'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(0, -r); ctx.quadraticCurveTo(10, -r - 12, 22, -r - 8); ctx.stroke();
      // spark
      ctx.fillStyle = '#ffd25e';
      const sp = 6 + Math.sin(fr.frame * 12) * 3;
      C.sparkle(ctx, 22, -r - 8, sp, '#ffd25e');
      // shine
      ctx.fillStyle = 'rgba(255,255,255,.18)';
      ctx.beginPath(); ctx.ellipse(-r * 0.35, -r * 0.35, r * 0.4, r * 0.3, -0.5, 0, Math.PI * 2); ctx.fill();
    } else if (fr.type === 'banana') {
      // banana curve
      ctx.rotate(0.6);
      ctx.fillStyle = fr.color;
      ctx.strokeStyle = '#d9a93b'; ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, r, Math.PI * 1.15, Math.PI * 1.85);
      ctx.arc(r * 0.62, 10, r * 0.62, Math.PI * 1.85, Math.PI * 1.15, true);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#8b5a2b';
      ctx.beginPath(); ctx.arc(-r * 0.32, -6, 3.4, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(r * 0.9, 4, 3.2, 0, Math.PI * 2); ctx.fill();
    } else if (fr.type === 'strawberry') {
      ctx.fillStyle = fr.color;
      ctx.beginPath();
      ctx.moveTo(0, r);
      ctx.quadraticCurveTo(-r * 1.05, -r * 0.25, 0, -r * 0.85);
      ctx.quadraticCurveTo(r * 1.05, -r * 0.25, 0, r);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#d43a54'; ctx.lineWidth = 2.4; ctx.stroke();
      // leaf
      ctx.fillStyle = '#46c47a';
      ctx.beginPath(); ctx.ellipse(0, -r * 0.9, r * 0.6, 7, 0, 0, Math.PI * 2); ctx.fill();
      // seeds
      ctx.fillStyle = '#fff';
      for (let i = 0; i < 5; i++) {
        const a = Math.PI + (i / 4 - 0.5) * Math.PI * 0.9;
        ctx.beginPath(); ctx.ellipse(Math.cos(a) * r * 0.5, Math.sin(a) * r * 0.5 - r * 0.05, 1.7, 1.7, 0, 0, Math.PI * 2); ctx.fill();
      }
    } else if (fr.type === 'orange') {
      ctx.fillStyle = fr.color;
      ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#d96b2a'; ctx.lineWidth = 2.4; ctx.stroke();
      // dimple highlight
      ctx.fillStyle = 'rgba(255,255,255,.35)';
      ctx.beginPath(); ctx.ellipse(-r * 0.38, -r * 0.38, r * 0.26, r * 0.18, -0.6, 0, Math.PI * 2); ctx.fill();
      // leaf
      ctx.fillStyle = '#46c47a';
      ctx.beginPath(); ctx.ellipse(0, -r - 2, r * 0.38, 5.6, -0.3, 0, Math.PI * 2); ctx.fill();
    } else if (fr.type === 'blueberry') {
      ctx.fillStyle = fr.color;
      ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#3d5a99'; ctx.lineWidth = 2.4; ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,.4)';
      ctx.beginPath(); ctx.ellipse(-r * 0.36, -r * 0.4, r * 0.22, r * 0.14, -0.6, 0, Math.PI * 2); ctx.fill();
      // sprinkle hint
      ctx.fillStyle = '#dde8ff';
      ctx.beginPath(); ctx.arc(r * 0.42, r * 0.44, 3, 0, Math.PI * 2); ctx.fill();
    } else {
      // apple
      ctx.fillStyle = fr.color;
      ctx.beginPath();
      ctx.arc(-r * 0.42, 0, r * 0.68, 0, Math.PI * 2);
      ctx.arc(r * 0.42, 0, r * 0.68, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#b23045'; ctx.lineWidth = 2.4; ctx.stroke();
      // leaf + stem
      ctx.strokeStyle = '#6b4423'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(0, -r * 0.62); ctx.quadraticCurveTo(4, -r - 8, 12, -r - 9); ctx.stroke();
      ctx.fillStyle = '#3faf6a';
      ctx.beginPath(); ctx.ellipse(13, -r - 7, 7, 4.4, 0.4, 0, Math.PI * 2); ctx.fill();
      // shine
      ctx.fillStyle = 'rgba(255,255,255,.42)';
      ctx.beginPath(); ctx.ellipse(-r * 0.5, -r * 0.42, r * 0.28, r * 0.18, -0.6, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  function startGame() {
    C.audio.ensure();
    reset(Date.now() ^ 0x51ab);
    hideOverlays();
    document.body.classList.add('in-game');
  }

  function togglePause() {
    if (state.mode === 'playing') {
      state.mode = 'paused';
      document.getElementById('overlay-pause').classList.add('show');
    } else if (state.mode === 'paused') {
      state.mode = 'playing';
      document.getElementById('overlay-pause').classList.remove('show');
    }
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

  function bindInput() {
    window.addEventListener('keydown', (e) => {
      const k = e.key.toLowerCase();
      if (k === ' ' || k === 'enter') {
        e.preventDefault();
        if (state.mode === 'title' || state.mode === 'over') { startGame(); return; }
        if (state.mode === 'paused') togglePause();
      }
      if (k === 'p' || k === 'escape') togglePause();
      if (k === 'm') toggleMute();
      if (k === 'arrowleft' || k === 'a') keysLeft = true;
      if (k === 'arrowright' || k === 'd') keysRight = true;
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
      moveBasketTo(e);
    });
    canvas.addEventListener('pointermove', (e) => { if (drag) moveBasketTo(e); });
    canvas.addEventListener('pointerup', () => { drag = false; });
    canvas.addEventListener('pointercancel', () => { drag = false; });
  }

  let keysLeft = false, keysRight = false, drag = false;

  function moveBasketTo(e) {
    const rect = canvas.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width * W;
    basket.targetX = Math.max(60, Math.min(W - 60, x));
  }

  function toggleMute() {
    muted = !muted;
    C.audio.setMuted(muted);
    setText('btn-mute', muted ? '🔇' : '🔊');
  }

  // continuous keyboard movement in rAF
  function handleKeys(dt) {
    if (state.mode !== 'playing') return;
    const speed = 520 * dt;
    if (keysLeft) basket.targetX -= speed;
    if (keysRight) basket.targetX += speed;
    basket.targetX = Math.max(60, Math.min(W - 60, basket.targetX));
  }

  function loopWrapped(ts) {
    if (!last) last = ts;
    let dt = (ts - last) / 1000;
    last = ts;
    if (dt > 0.06) dt = 0.06;
    if (state.mode === 'playing') {
      handleKeys(dt);
      update(dt);
    } else {
      t += dt * 0.3;
    }
    render();
    requestAnimationFrame(loopWrapped);
  }

  function init() {
    canvas = document.getElementById('game');
    ctx = canvas.getContext('2d');
    toastEl = document.getElementById('toast');
    reset(1);
    state.mode = 'title';
    best = C.loadBest('fruity');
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
    requestAnimationFrame(loopWrapped);
  }

  // ============== DEBUG HOOK ==============
  window.CUTE._debugCatch = function () {
    return {
      mode: state.mode, basketX: basket.x, score: score, best: best, lives: lives, level: level, missed: missed, time: t,
      fruits: fruits.map((fr) => ({ x: fr.x, y: fr.y, type: fr.type, bomb: fr.bomb, caught: fr.caught, missed: fr.missed })),
    };
  };

  document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', init) : init();
})();
