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
    // ─── sky ───
    C.sky(ctx, W, H, [
      { p: 0, c: '#1a1340' },
      { p: 0.45, c: '#3b2660' },
      { p: 0.78, c: '#7a4488' },
      { p: 1, c: '#ffb3c6' },
    ]);

    // moon with glow + craters + glow rays
    ctx.save();
    const moonX = W - 150, moonY = 116, moonR = 46;
    ctx.shadowColor = 'rgba(255,230,190,.85)'; ctx.shadowBlur = 60;
    const mgrad = ctx.createRadialGradient(moonX - 10, moonY - 10, 6, moonX, moonY, moonR);
    mgrad.addColorStop(0, '#fff8e6'); mgrad.addColorStop(0.6, '#fff1d6'); mgrad.addColorStop(1, '#f0cf9c');
    ctx.fillStyle = mgrad;
    ctx.beginPath(); ctx.arc(moonX, moonY, moonR, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#f0cf9e';
    ctx.beginPath(); ctx.arc(moonX - 14, moonY - 8, 6, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(moonX + 12, moonY + 8, 4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(moonX + 18, moonY - 12, 5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    // twinkling stars
    C.stars(ctx, sparkles, t);

    // floating sparkle-wands
    for (const s of sparkles) {
      if (s.s > 4.5) {
        ctx.globalAlpha = 0.35 + Math.sin(t * 2.5 + s.phase) * 0.3;
        C.sparkle(ctx, s.x + Math.sin(t + s.phase) * 20, s.y + Math.cos(t * 0.7 + s.phase) * 12, s.s * 1.7, '#ffd6a0');
      }
    }
    ctx.globalAlpha = 1;

    // ─── far hills (parallax 0.35) ───
    for (const h of farHills) {
      const off = (runOffset * 0.35) % (W + 220);
      let xx = h.x - off;
      if (xx + h.w < -60) xx += W + 220;
      // back bump
      ctx.fillStyle = h.color;
      ctx.beginPath();
      ctx.ellipse(xx + h.w / 2, GROUND + 50, h.w * 0.55, h.h, 0, Math.PI, 0, true);
      ctx.fill();
      // soft highlight
      ctx.fillStyle = 'rgba(255,255,255,.07)';
      ctx.beginPath();
      ctx.ellipse(xx + h.w / 2, GROUND + 50, h.w * 0.38, h.h * 0.55, 0, Math.PI, 0, true);
      ctx.fill();
    }

    // ─── clouds (3-layer clouds with soft shadow) ───
    for (const c of clouds) {
      ctx.save();
      ctx.globalAlpha = c.a * 0.5;
      C.fluff(ctx, c.x + 2, c.y + 6, c.s, '#b9a6d4');
      ctx.globalAlpha = c.a;
      C.fluff(ctx, c.x, c.y, c.s, '#ffffff');
      ctx.restore();
    }
    ctx.globalAlpha = 1;

    // ─── ground ───
    const gg = ctx.createLinearGradient(0, GROUND, 0, H);
    gg.addColorStop(0, '#8a56a8');
    gg.addColorStop(0.6, '#5c3a78');
    gg.addColorStop(1, '#3a2660');
    ctx.fillStyle = gg;
    ctx.fillRect(0, GROUND, W, H - GROUND);
    // dashed path line
    ctx.fillStyle = '#ffe9f0';
    ctx.fillRect(0, GROUND - 4, W, 5);
    ctx.save();
    ctx.setLineDash([30, 40]);
    ctx.lineDashOffset = -(runOffset % 70);
    ctx.strokeStyle = 'rgba(255,233,240,.55)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, GROUND + 42); ctx.lineTo(W, GROUND + 42);
    ctx.stroke();
    ctx.restore();

    // tufts + flowers
    for (let x = -(runOffset % 76); x < W + 30; x += 76) {
      const seed = Math.floor((x + runOffset) * 13) ^ 0x51ab;
      const r = C.rng(seed);
      const fy = GROUND + 16 + r() * 28;
      // tuft
      ctx.fillStyle = '#5a3378';
      ctx.beginPath(); ctx.ellipse(x + 26, GROUND + 8, 12, 6, 0, Math.PI, 0, true); ctx.fill();
      // flower
      if (r() > 0.42) {
        const colors = ['#ff8fab', '#ffd25e', '#f9f1ff', '#7ee0c2'];
        const c = colors[Math.floor(r() * colors.length)];
        C.flower(ctx, x + 42, fy, 7, c, '#ffe6a8');
      }
    }

    // ─── obstacles ───
    for (const o of obstacles) drawObstacle(o);

    // ─── cat ───
    drawCat();

    // ─── particles ───
    C.drawParticles(ctx, particles);

    // ─── speed lines at high level handled via particles ───

    // ─── vignette ───
    C.vignette(ctx, W, H, 0.42);

    if (shake > 0) {
      ctx.fillStyle = `rgba(255,120,140,${shake * 0.12})`;
      ctx.fillRect(0, 0, W, H);
    }
  }

  function drawCat() {
    const age = cat.frame;
    const bounce = Math.sin(age * 1.6) * (cat.grounded ? 2.5 : 1.2);
    const invulnFlash = cat.invuln > 0 && Math.floor(t * 16) % 2 === 0;
    ctx.save();
    ctx.translate(cat.x, cat.y + bounce * 0.4);
    if (invulnFlash) ctx.globalAlpha = 0.45;

    // tail (wags)
    const tailWag = Math.sin(t * 6) * 0.5;
    ctx.strokeStyle = '#b79cca'; ctx.lineWidth = 7; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 8);
    ctx.quadraticCurveTo(-22, 6 + Math.sin(tailWag) * 3, -26, -10 + tailWag * 8);
    ctx.stroke();
    ctx.strokeStyle = '#a892c4'; ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 8);
    ctx.quadraticCurveTo(-22, 6 + Math.sin(tailWag) * 3, -26, -10 + tailWag * 8);
    ctx.stroke();

    // ears (big cute triangles)
    ctx.fillStyle = '#b79cca';
    ctx.strokeStyle = '#4a2e64'; ctx.lineWidth = 2.4; ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(-16, -27); ctx.lineTo(-11, -49); ctx.lineTo(-2, -30); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(16, -27); ctx.lineTo(11, -49); ctx.lineTo(2, -30); ctx.closePath();
    ctx.fill(); ctx.stroke();
    // inner ears
    ctx.fillStyle = '#ff9fc0';
    ctx.beginPath();
    ctx.moveTo(-13, -30); ctx.lineTo(-10.4, -42); ctx.lineTo(-5, -31); ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(13, -30); ctx.lineTo(10.4, -42); ctx.lineTo(5, -31); ctx.closePath(); ctx.fill();

    // body
    const bodyGrad = ctx.createLinearGradient(0, -17, 0, 26);
    bodyGrad.addColorStop(0, '#d8bde2'); bodyGrad.addColorStop(1, '#a892c4');
    ctx.fillStyle = bodyGrad;
    ctx.beginPath(); ctx.ellipse(0, 4, 21, 26, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#5a3a78'; ctx.lineWidth = 2.4; ctx.stroke();

    // belly
    ctx.fillStyle = '#f7ecff';
    ctx.beginPath(); ctx.ellipse(0, 11, 12, 14, 0, 0, Math.PI * 2); ctx.fill();

    // head
    const headGrad = ctx.createRadialGradient(-3, -22, 3, 0, -17, 22);
    headGrad.addColorStop(0, '#e8d2ea'); headGrad.addColorStop(1, '#b79cca');
    ctx.fillStyle = headGrad;
    ctx.beginPath(); ctx.ellipse(0, -13, 17, 16, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#4a2e64'; ctx.lineWidth = 2.2; ctx.stroke();

    // eyes (anime golden with sparkle)
    const look = cat.grounded ? 0 : (cat.vy < 0 ? 1.2 : -1);
    // left eye
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.ellipse(-6, -14, 4.6, 5.6 + look, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#4a2e64'; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.fillStyle = '#6b4423';
    ctx.beginPath(); ctx.ellipse(-6, -14 + look * 0.4, 3.0, 4.2, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffd25e';
    ctx.beginPath(); ctx.ellipse(-6, -14.6 + look * 0.4, 1.4, 1.9, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(-7.4, -15.6, 0.9, 0, Math.PI * 2); ctx.fill();
    // right eye
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.ellipse(6, -14, 4.6, 5.6 + look, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#4a2e64'; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.fillStyle = '#6b4423';
    ctx.beginPath(); ctx.ellipse(6, -14 + look * 0.4, 3.0, 4.2, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffd25e';
    ctx.beginPath(); ctx.ellipse(6, -14.6 + look * 0.4, 1.4, 1.9, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(4.6, -15.6, 0.9, 0, Math.PI * 2); ctx.fill();

    // blush
    ctx.fillStyle = 'rgba(255,140,180,.7)';
    ctx.beginPath(); ctx.ellipse(-11, -5, 3.6, 2.4, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(11, -5, 3.6, 2.4, 0, 0, Math.PI * 2); ctx.fill();

    // whiskers
    ctx.strokeStyle = 'rgba(74,46,100,.5)'; ctx.lineWidth = 1.3;
    ctx.beginPath(); ctx.moveTo(-11, -8); ctx.lineTo(-22, -9); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(11, -8); ctx.lineTo(22, -9); ctx.stroke();

    // tiny nose + smile
    ctx.fillStyle = '#ff8fab';
    ctx.beginPath(); ctx.arc(0, -6, 2.2, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#4a2e64'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(0, -4); ctx.lineTo(0, -2.2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, -2.2); ctx.quadraticCurveTo(-3, -1, -5, -2.6); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, -2.2); ctx.quadraticCurveTo(3, -1, 5, -2.6); ctx.stroke();

    // tiny bell around neck
    ctx.fillStyle = '#ffd25e';
    ctx.strokeStyle = '#8b5e2b'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(0, -1, 2.4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

    // feet (run animation)
    const foot = Math.sin(age * 1.6) * 5;
    ctx.fillStyle = '#a892c4';
    ctx.strokeStyle = '#5a3a78'; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.ellipse(-7, 26 + Math.max(0, foot * 0.4), 7, 4, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(7, 26 + Math.max(0, -foot * 0.4), 7, 4, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

    ctx.restore();
  }

  function drawObstacle(o) {
    ctx.save();
    ctx.translate(o.x + o.w / 2, o.y + o.h / 2);
    if (o.type.type === 'rock') {
      ctx.fillStyle = o.type.color;
      ctx.strokeStyle = '#5a3a78'; ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.ellipse(0, 0, o.w * 0.52, o.h * 0.5, 0, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,.35)';
      ctx.beginPath(); ctx.ellipse(-o.w * 0.18, -o.h * 0.22, o.w * 0.24, o.h * 0.18, -0.5, 0, Math.PI * 2); ctx.fill();
    } else if (o.type.type === 'cactus') {
      ctx.fillStyle = o.type.color;
      ctx.strokeStyle = '#1f7a40'; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.ellipse(0, 0, o.w * 0.44, o.h * 0.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = '#1f7a40'; ctx.lineWidth = 1.6;
      for (let i = 0; i < 5; i++) {
        const a = Math.PI + (i / 4 - 0.5) * Math.PI * 0.9;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a) * o.w * 0.46, Math.sin(a) * o.h * 0.5);
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(255,255,255,.4)';
      ctx.beginPath(); ctx.ellipse(-o.w * 0.14, -o.h * 0.22, o.w * 0.2, o.h * 0.14, -0.5, 0, Math.PI * 2); ctx.fill();
    } else if (o.type.type === 'toadstool') {
      ctx.fillStyle = '#efe3f6';
      ctx.strokeStyle = '#a892c4'; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.ellipse(0, 7, o.w * 0.26, o.h * 0.4, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = o.type.color;
      ctx.beginPath();
      ctx.ellipse(0, -7, o.w * 0.58, o.h * 0.46, 0, Math.PI, 0, false);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#c9485e'; ctx.lineWidth = 2.2; ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.ellipse(-o.w * 0.2, -11, 3.4, 3.4, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(o.w * 0.22, -8, 2.6, 2.6, 0, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.fillStyle = o.type.color;
      ctx.strokeStyle = '#2e1e44'; ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-o.w / 2, o.h / 2);
      for (let i = 0; i <= 4; i++) {
        const px = -o.w / 2 + (o.w / 4) * i;
        ctx.lineTo(px, -o.h / 2 + (i % 2 === 0 ? 5 : 9));
      }
      ctx.lineTo(o.w / 2, o.h / 2);
      ctx.closePath(); ctx.fill(); ctx.stroke();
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
