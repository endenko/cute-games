// Cute Runner — cute cat jump over obstacles (plain script)
(function () {
  'use strict';
  const C = window.CUTE;
  const DPR = Math.min(window.devicePixelRatio || 1, 2);
  const W = 960, H = 600;

  let canvas, ctx, state, cat, obstacles, particles, sparkles, farHills, clouds;
  let score = 0, best = 0, hearts = 3, level = 1, passed = 0;
  let spawnTimer = 0, muted = false, t = 0, toastEl, shake = 0;
  let speed = 260;
  let runOffset = 0;

  const CAT_X = 240;
  const GROUND = H - 120;
  const GRAV = 1900;
  const JUMP_FORCE = -760;

  const OBSTACLES = [
    { type: 'rock',     points: 1, w: 34, h: 34, color: '#a892c4' },
    { type: 'cactus',   points: 1, w: 30, h: 44, color: '#3fbf7a' },
    { type: 'toadstool', points: 1, w: 40, h: 38, color: '#ff5a76' },
    { type: 'spikes',   points: 1, w: 40, h: 30, color: '#6b4d8c' },
  ];

  function reset(seed) {
    cat = { x: CAT_X, y: GROUND - 26, vy: 0, grounded: true, frame: 0, invuln: 0, duck: false };
    obstacles = [];
    particles = [];
    sparkles = Array.from({ length: 22 }, () => ({ x: Math.random() * W, y: Math.random() * H * 0.5, s: 2 + Math.random() * 3.5, phase: Math.random() * 6.28 }));
    farHills = Array.from({ length: 6 }, (_, i) => ({ x: i * 240 - 50, w: 320 + Math.random() * 90, h: 70 + Math.random() * 45, color: i % 2 ? '#7a4494' : '#6a3a88' }));
    clouds = Array.from({ length: 6 }, () => ({ x: Math.random() * W, y: 60 + Math.random() * 110, s: 34 + Math.random() * 38, sp: 16 + Math.random() * 22, a: 0.55 + Math.random() * 0.3 }));
    score = 0; hearts = 3; level = 1; passed = 0;
    spawnTimer = 0.6;
    speed = 260;
    runOffset = 0;
    t = 0; shake = 0;
    state = { mode: 'playing' };
    updateHud();
  }

  function speedFor(lv) { return 260 + Math.min(280, (lv - 1) * 34); }

  function spawnObstacle() {
    const R = C.rng(Math.floor(t * 100) ^ passed * 7);
    const type = OBSTACLES[Math.floor(R() * OBSTACLES.length)];
    const x = W + 40;
    obstacles.push({ x: x, y: GROUND - type.h, type: type, w: type.w, h: type.h, passed: false });
  }

  function obstacleWidth(t) { return t.w; }

  function update(dt) {
    t += dt;
    // cat physics
    cat.vy += GRAV * dt;
    cat.y += cat.vy * dt;
    if (cat.y >= GROUND - 26) {
      cat.y = GROUND - 26;
      cat.vy = 0;
      cat.grounded = true;
    } else {
      cat.grounded = false;
    }
    cat.frame += dt * (cat.grounded ? 18 : 8);
    if (cat.invuln > 0) cat.invuln -= dt;

    // particles
    particles = C.updateParticles(particles, dt);

    // clouds parallax
    for (const c of clouds) {
      c.x -= c.sp * dt + speed * 0.08 * dt;
      if (c.x + c.s < -60) { c.x = W + 60 + Math.random() * 100; c.y = 60 + Math.random() * 110; }
    }

    // speed ramp + spawn
    speed = speedFor(level);
    runOffset += speed * dt;
    spawnTimer -= dt;
    const nextInterval = Math.max(0.5, 1.15 - (level - 1) * 0.07);
    if (spawnTimer <= 0) {
      spawnTimer = nextInterval * (0.8 + Math.random() * 0.4);
      spawnObstacle();
    }

    // move obstacles
    for (const o of obstacles) o.x -= speed * dt;

    // collisions
    const cb = { x: cat.x - 16, y: cat.y - 18, w: 32, h: 36 };
    for (const o of obstacles) {
      if (o.passed) continue;
      const rect = { x: o.x + 4, y: o.y + 6, w: o.w - 8, h: o.h - 6 };
      if (cb.x < rect.x + rect.w && cb.x + cb.w > rect.x && cb.y < rect.y + rect.h && cb.y + cb.h > rect.y) {
        // hit
        if (cat.invuln <= 0) {
          hearts -= 1;
          cat.invuln = 1.4;
          shake = 0.5;
          C.audio.play('hit');
          C.burst(particles, { x: cat.x, y: cat.y, n: 14, power: 150, colors: ['#ffffff', '#ffb3c6'], grav: 200, life: 0.6, maxSize: 4 });
          C.toast(toastEl, hearts > 0 ? '💥 Đụng!' : '💔 Hết tim!', 1100);
          updateHud();
          if (hearts <= 0) endGame();
        }
        o.passed = true;
        break;
      }
      // passed check
      if (!o.passed && o.x + o.w < cat.x - 20) {
        o.passed = true;
        score += 1;
        passed += 1;
        C.audio.play('catch');
        C.burst(particles, { x: cat.x + 24, y: cat.y, n: 4, power: 70, colors: ['#ffe6a8'], grav: 200, life: 0.4, maxSize: 2.5 });
        updateHud();
        maybeLevel();
      }
    }
    // filter off-screen
    obstacles = obstacles.filter(o => o.x + o.w > -80);

    // spawn speed lines at high levels
    if (level >= 4 && Math.random() < 0.3) {
      const line = { x: W + 10, y: Math.random() * H * 0.7, w: 30 + Math.random() * 60, sp: 800 + Math.random() * 300 };
      // line tracked in particles-equivalent (simple float array via particle-ish)
      particles.push({ kind: 'line', x: line.x, y: line.y, vx: -line.sp, vy: 0, grav: 0, w: line.w, life: 0.5, maxLife: 0.5, age: 0, color: 'rgba(255,255,255,0.5)', size: 2, shape: 'line' });
    }

    if (shake > 0) shake -= dt * 4;
  }

  function maybeLevel() {
    if (passed >= level * 8) {
      level += 1;
      C.audio.play('win');
      C.toast(toastEl, `🧩 Màn ${level}`, 1700);
      C.burst(particles, { x: cat.x, y: cat.y - 46, n: 14, power: 140, colors: ['#ffd25e', '#ff9fc0', '#fff6b8'], grav: 140, life: 0.8, maxSize: 4 });
      updateHud();
    }
  }

  function endGame() {
    if (state.mode !== 'playing') return;
    state = { mode: 'over' };
    best = C.bestScore('runner', score).best;
    setText('over-score', String(score));
    setText('over-best', String(best));
    C.audio.play('lose');
    setTimeout(() => document.getElementById('overlay-over').classList.add('show'), 350);
  }

  function jump() {
    if (state.mode !== 'playing') return;
    if (cat.grounded) {
      cat.vy = JUMP_FORCE;
      cat.grounded = false;
      C.audio.play('jump');
      C.burst(particles, { x: cat.x, y: cat.y + 14, n: 5, power: 70, colors: ['#ffffff'], grav: 240, life: 0.35, maxSize: 3 });
    }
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
    // sky
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#2b2358');
    g.addColorStop(0.5, '#5a3f78');
    g.addColorStop(1, '#ffb3c6');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    // stars
    for (const s of sparkles) {
      ctx.globalAlpha = 0.4 + Math.sin((t + s.phase) * 2.4) * 0.4;
      C.sparkle(ctx, s.x, s.y, s.s, '#ffffff');
    }
    ctx.globalAlpha = 1;

    // far hills (parallax)
    for (const h of farHills) {
      const off = (runOffset * 0.4) % (W + 200);
      const x = h.x - off;
      const x2 = x < -h.w ? x + W + 200 : x;
      ctx.fillStyle = h.color;
      ctx.beginPath();
      ctx.ellipse(x2 + h.w / 2, GROUND + 8, h.w * 0.5, h.h, 0, Math.PI, 0, true);
      ctx.fill();
    }

    // moon
    ctx.save();
    ctx.shadowColor = 'rgba(255,240,220,.5)'; ctx.shadowBlur = 40;
    ctx.fillStyle = '#fff1d6';
    ctx.beginPath(); ctx.arc(W - 150, 110, 38, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f0d9b8';
    ctx.beginPath(); ctx.arc(W - 164, 102, 7, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(W - 138, 120, 5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    // clouds
    for (const c of clouds) {
      ctx.globalAlpha = c.a;
      C.fluff(ctx, c.x, c.y, c.s, '#ffffff');
    }
    ctx.globalAlpha = 1;

    // ground
    const gg = ctx.createLinearGradient(0, GROUND, 0, H);
    gg.addColorStop(0, '#7a4a9a');
    gg.addColorStop(1, '#3a2660');
    ctx.fillStyle = gg;
    ctx.fillRect(0, GROUND, W, H - GROUND);
    // path line
    ctx.fillStyle = '#ffe9f0';
    ctx.fillRect(0, GROUND - 3, W, 5);

    // ground tufts + flowers
    for (let x = -(runOffset % 60); x < W; x += 60) {
      const seed = Math.floor((x + runOffset) * 11) ^ 0x51ab;
      const r = C.rng(seed);
      const fy = GROUND + 22 + r() * 30;
      ctx.fillStyle = '#5a3378';
      ctx.beginPath(); ctx.ellipse(x + 24, GROUND + 6, 10, 6, 0, Math.PI, 0, true); ctx.fill();
      if (r() > 0.55) {
        ctx.fillStyle = ['#ff8fab', '#ffd25e', '#f9f1ff'][Math.floor(r() * 3)];
        for (let i = 0; i < 5; i++) {
          const a = (i / 5) * Math.PI * 2 + r();
          ctx.beginPath(); ctx.ellipse(x + 30 + Math.cos(a) * 4.4, fy + Math.sin(a) * 4.4, 2.2, 2.2, 0, 0, Math.PI * 2); ctx.fill();
        }
        ctx.fillStyle = '#ffe6a8';
        ctx.beginPath(); ctx.arc(x + 30, fy, 1.8, 0, Math.PI * 2); ctx.fill();
      }
    }

    // obstacles
    for (const o of obstacles) drawObstacle(o);

    // cat
    drawCat();

    // particles
    C.drawParticles(ctx, particles);

    // vignette
    const vg = ctx.createRadialGradient(W / 2, H / 2, H * 0.42, W / 2, H / 2, H * 0.95);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(12,6,28,.45)');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, W, H);

    if (shake > 0) {
      ctx.fillStyle = `rgba(255,90,118,${shake * 0.1})`;
      ctx.fillRect(0, 0, W, H);
    }
  }

  function drawCat() {
    const age = cat.frame;
    const bounce = Math.sin(age) * (cat.grounded ? 3 : 1.5);
    const duck = cat.duck ? 0.8 : 1;
    const invulnFlash = cat.invuln > 0 && Math.floor(t * 16) % 2 === 0;
    ctx.save();
    ctx.translate(cat.x, cat.y + bounce * 0.3);
    if (invulnFlash) ctx.globalAlpha = 0.4;
    ctx.scale(1, duck);

    // ears
    ctx.fillStyle = '#a892c4';
    ctx.beginPath(); ctx.moveTo(-14, -15); ctx.lineTo(-10, -32); ctx.lineTo(-2, -18); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(14, -15); ctx.lineTo(10, -32); ctx.lineTo(2, -18); ctx.closePath(); ctx.fill();
    // ear inner
    ctx.fillStyle = '#ff9fc0';
    ctx.beginPath(); ctx.moveTo(-12, -18); ctx.lineTo(-9.6, -27); ctx.lineTo(-4.5, -19); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(12, -18); ctx.lineTo(9.6, -27); ctx.lineTo(4.5, -19); ctx.closePath(); ctx.fill();

    // body
    const bodyGrad = ctx.createLinearGradient(0, -12, 0, 22);
    bodyGrad.addColorStop(0, '#c8b0dc'); bodyGrad.addColorStop(1, '#a892c4');
    ctx.fillStyle = bodyGrad;
    ctx.beginPath(); ctx.ellipse(0, 4, 17, 22, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#5a3a78'; ctx.lineWidth = 2.2; ctx.stroke();

    // belly
    ctx.fillStyle = '#f7ecff';
    ctx.beginPath(); ctx.ellipse(0, 10, 10, 12, 0, 0, Math.PI * 2); ctx.fill();

    // head
    const headGrad = ctx.createRadialGradient(-3, -13, 3, 0, -12, 17);
    headGrad.addColorStop(0, '#e0c8e8'); headGrad.addColorStop(1, '#b79cca');
    ctx.fillStyle = headGrad;
    ctx.beginPath(); ctx.ellipse(0, -10, 14, 13, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#5a3a78'; ctx.lineWidth = 2; ctx.stroke();

    // eyes (golden anime eyes)
    const look = cat.grounded ? 0 : (cat.vy < 0 ? 1 : -1);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.ellipse(-5, -11, 3.2, 4.4 + look, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(5, -11, 3.2, 4.4 + look, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#6b4423';
    ctx.beginPath(); ctx.ellipse(-5, -11, 2.1, 3.2, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(5, -11, 2.1, 3.2, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffd25e';
    ctx.beginPath(); ctx.ellipse(-5, -11.6, 0.9, 1.4, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(5, -11.6, 0.9, 1.4, 0, 0, Math.PI * 2); ctx.fill();

    // blush
    ctx.fillStyle = 'rgba(255,140,180,.6)';
    ctx.beginPath(); ctx.ellipse(-9, -2, 3, 2, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(9, -2, 3, 2, 0, 0, Math.PI * 2); ctx.fill();

    // whiskers
    ctx.strokeStyle = 'rgba(90,40,130,.5)'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(-10, -6); ctx.lineTo(-18, -7); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(10, -6); ctx.lineTo(18, -7); ctx.stroke();

    // tiny nose + smile
    ctx.fillStyle = '#ff8fab';
    ctx.beginPath(); ctx.arc(0, -5, 1.7, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#5a3a78'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(0, -3.8); ctx.lineTo(0, -2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, -2); ctx.quadraticCurveTo(-2.5, -1, -4, -2.5); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, -2); ctx.quadraticCurveTo(2.5, -1, 4, -2.5); ctx.stroke();

    // paws (animate)
    const foot = Math.sin(age) * 5;
    ctx.fillStyle = '#a892c4';
    ctx.beginPath(); ctx.ellipse(-7, 22 + Math.max(0, foot * 0.5), 6, 3.6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(7, 22 + Math.max(0, -foot * 0.5), 6, 3.6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#5a3a78'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.ellipse(-7, 22 + Math.max(0, foot * 0.5), 6, 3.6, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(7, 22 + Math.max(0, -foot * 0.5), 6, 3.6, 0, 0, Math.PI * 2); ctx.stroke();

    ctx.restore();
  }

  function drawObstacle(o) {
    ctx.save();
    ctx.translate(o.x + o.w / 2, o.y + o.h / 2);
    if (o.type.type === 'rock') {
      ctx.fillStyle = o.type.color;
      ctx.beginPath();
      ctx.ellipse(0, 0, o.w * 0.5, o.h * 0.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#5a3a78'; ctx.lineWidth = 2.4; ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,.5)';
      ctx.beginPath(); ctx.ellipse(-o.w * 0.15, -o.h * 0.2, o.w * 0.22, o.h * 0.18, -0.4, 0, Math.PI * 2); ctx.fill();
    } else if (o.type.type === 'cactus') {
      ctx.fillStyle = o.type.color;
      ctx.strokeStyle = '#1f7a40'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.ellipse(0, 0, o.w * 0.42, o.h * 0.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      // spikes
      ctx.strokeStyle = '#1f7a40'; ctx.lineWidth = 1.6;
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + 0.4;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a) * o.w * 0.5, Math.sin(a) * o.h * 0.5);
        ctx.stroke();
      }
    } else if (o.type.type === 'toadstool') {
      // stem
      ctx.fillStyle = '#efe3f6';
      ctx.beginPath(); ctx.ellipse(0, 6, o.w * 0.26, o.h * 0.4, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#a892c4'; ctx.lineWidth = 1.6; ctx.stroke();
      // cap
      ctx.fillStyle = o.type.color;
      ctx.beginPath();
      ctx.ellipse(0, -6, o.w * 0.55, o.h * 0.45, 0, Math.PI, 0, false);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#c9485e'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.ellipse(-o.w * 0.18, -8, 3, 3, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(o.w * 0.2, -11, 2.2, 2.2, 0, 0, Math.PI * 2); ctx.fill();
    } else {
      // spikes
      ctx.fillStyle = o.type.color;
      ctx.beginPath();
      ctx.moveTo(-o.w / 2, o.h / 2);
      for (let i = 0; i <= 4; i++) {
        const px = -o.w / 2 + (o.w / 4) * i;
        ctx.lineTo(px, -o.h / 2 + (i % 2 === 0 ? 4 : 8));
      }
      ctx.lineTo(o.w / 2, o.h / 2);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#2e1e44'; ctx.lineWidth = 2; ctx.stroke();
    }
    ctx.restore();
  }

  // ============== INPUT ==============
  function bindInput() {
    window.addEventListener('keydown', (e) => {
      const k = e.key.toLowerCase();
      if (k === ' ' || k === 'arrowup' || k === 'w') {
        e.preventDefault();
        if (state.mode === 'title' || state.mode === 'over') { startGame(); return; }
        jump();
      }
      if (k === 'p' || k === 'escape') togglePause();
      if (k === 'm') toggleMute();
    });
    canvas.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (state.mode === 'title' || state.mode === 'over') { startGame(); return; }
      jump();
    });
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
    best = C.loadBest('runner');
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

  window.CUTE._debugRunner = function () {
    return {
      mode: state.mode, score: score, best: best, hearts: hearts, level: level,
      cat: { x: cat.x, y: cat.y, vy: cat.vy, grounded: cat.grounded },
      obstacles: obstacles.map(o => ({ x: o.x, y: o.y, w: o.w, h: o.h, type: o.type.type })),
      speed: speed, passed: passed,
    };
  };

  document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', init) : init();
})();
