// Bunny Flap — cute endless flyer (plain script)
(function () {
  'use strict';
  const C = window.CUTE;
  const DPR = Math.min(window.devicePixelRatio || 1, 2);
  const W = 960, H = 600;

  let canvas, ctx, state, bunny, clouds, farHills, ridgeRocks, particles, t = 0;
  let score = 0, best = 0, hearts = 3;
  let towers = [];
  let distance = 0, lastTowerX = 0;
  let shake = 0, muted = false, spawnRate = 1;
  let toastEl;

  const GRAV = 2400, FLAP = -720, MAXFALL = 1300;
  const BUNNY_X = 250;
  const GROUND = H - 74;

  // procedural sky decor per run (seeded)
  function makeScenery() {
    const R = C.rng(12345);
    clouds = [];
    for (let i = 0; i < 10; i++) {
      clouds.push({ x: Math.random() * W, y: 40 + Math.random() * 200, s: 34 + Math.random() * 44, sp: 14 + Math.random() * 26, a: 0.6 + Math.random() * 0.35 });
    }
    farHills = [];
    for (let i = 0; i < 6; i++) {
      farHills.push({ x: i * 220 - 100, w: 260 + Math.random() * 120, h: 60 + Math.random() * 40, color: i % 2 ? '#2c3f68' : '#243356' });
    }
    ridgeRocks = [];
    for (let i = 0; i < 4; i++) ridgeRocks.push({ x: i * 300 + 80, color: '#3d3560' });
  }

  function reset(seed) {
    const R = C.rng(seed || Date.now());
    bunny = { x: BUNNY_X, y: H * 0.45, vy: 0, rot: 0, frame: 0, blink: 0, invuln: 0, grounded: false };
    clouds = clouds || [];
    clouds.forEach((c) => { c.x = Math.random() * W; c.y = 40 + Math.random() * 200; c.sp = 14 + Math.random() * 26; });
    farHills = farHills || [];
    for (let i = 0; i < 6; i++) farHills[i] = { x: i * 220 - 100, w: 260 + Math.random() * 120, h: 60 + Math.random() * 40, color: i % 2 ? '#2c3f68' : '#243356' };
    towers = [];
    distance = 0; score = 0; hearts = 3; particles = [];
    bunny.rot = 0; bunny.vy = 0;
    shake = 0;
    t = 0;
    state = { mode: 'playing' };
    updateHud();
  }

  function currentSpeed() {
    return 200 + Math.min(240, distance / 55);
  }

  function gapSize() {
    // always clearable: shrinks gently with difficulty (never below 150)
    return 176 - Math.min(46, distance / 60);
  }

  function update(dt) {
    t += dt;
    // bunny
    if (bunny.invuln > 0) bunny.invuln -= dt;
    bunny.vy += GRAV * dt;
    bunny.vy = Math.min(bunny.vy, MAXFALL);
    bunny.y += bunny.vy * dt;
    bunny.frame = (bunny.frame + dt * 10) % 100;
    const targetRot = Math.max(-0.5, Math.min(1.2, bunny.vy / 620));
    bunny.rot += (targetRot - bunny.rot) * Math.min(1, dt * 12);
    bunny.blink -= dt;

    // particles
    particles = C.updateParticles(particles, dt);

    // clouds parallax
    for (const c of clouds) {
      c.x -= c.sp * dt;
      if (c.x + c.s < -40) { c.x = W + 40 + Math.random() * 80; c.y = 40 + Math.random() * 180; }
    }

    // distance + spawn
    const dx = currentSpeed() * dt;
    distance += dx;
    for (const tw of towers) tw.x -= dx;
    towers = towers.filter((tw) => tw.x + tw.w > -80);
    if (towers.length === 0 || Math.max(...towers.map((t) => t.x)) < W + 40) {
      const R = C.rng(Math.floor(distance * 10) ^ 0x51ab);
      const gap = gapSize();
      const minY = 150, maxY = GROUND - 120 - gap;
      const topH = minY + R() * Math.max(1, (maxY - minY));
      const base = towers.length ? Math.max(...towers.map((t) => t.x)) : W + 40;
      towers.push({ x: base + 470 + R() * 170, topH: topH, gap: gap, w: 66, passed: false, hue: R() });
    }

    // ground collision
    if (bunny.y > GROUND - 12 && !bunny.grounded) {
      loseLife('ground');
      bunny.grounded = true;
    }
    if (bunny.y <= GROUND - 12) bunny.grounded = false;
    // tower collisions
    const bw = 46, bh = 38;
    const bL = bunny.x - bw / 2, bT = bunny.y - bh / 2;
    for (const tw of towers) {
      const tL = tw.x, tR = tw.x + tw.w;
      const tTop = 0, tBot = tw.topH, tBot2 = tw.topH + tw.gap;
      // top tower: y 0..topH
      if (bunny.invuln > 0) continue;
      if (bL < tR && bL + bw > tL && bT < tBot) {
        loseLife('tower-top');
        break;
      }
      // bottom tower: y topH+gap .. GROUND
      if (bL < tR && bL + bw > tL && bT + bh > tBot2) {
        loseLife('tower-bottom');
        break;
      }
      // score passed
      if (!tw.passed && tw.x + tw.w < bunny.x - bw / 2) {
        tw.passed = true;
        score += 1;
        C.audio.play('catch');
        C.burst(particles, { x: bunny.x - bw / 2, y: bunny.y, n: 4, power: 60, colors: ['#fff6b8', '#ffd25e'], grav: 180, life: 0.4, maxSize: 3, shape: 'star' });
        updateHud();
      }
    }
    if (bunny.y > GROUND + 120) loseLife('ground');
    if (bunny.y < -120) bunny.y = -120, bunny.vy = 0;
  }

  function loseLife(reason) {
    if (state.mode !== 'playing') return;
    if (bunny.invuln > 0) return;
    hearts -= 1;
    shake = 0.5;
    C.audio.play('hit');
    C.burst(particles, { x: bunny.x, y: bunny.y, n: 12, power: 130, colors: ['#fff', '#ffb3c6'], grav: 200, life: 0.6, maxSize: 4 });
    if (hearts <= 0) {
      endGame();
      return;
    }
    updateHud();
    bunny.invuln = 1.6;
    if (reason === 'ground') {
      bunny.vy = FLAP * 0.85;
      bunny.y = Math.min(bunny.y, GROUND - 34);
      bunny.grounded = false;
    } else {
      bunny.vy = Math.min(bunny.vy, -320);
    }
  }

  function endGame() {
    state.mode = 'over';
    best = C.bestScore('bunnyflap', score).best;
    setText('over-score', String(score));
    setText('over-best', String(best));
    C.audio.play('lose');
    setTimeout(() => document.getElementById('overlay-over').classList.add('show'), 350);
  }

  function flap() {
    if (state.mode !== 'playing') return;
    bunny.vy = FLAP;
    C.audio.play('jump');
    C.burst(particles, { x: bunny.x - 20, y: bunny.y + 14, n: 5, power: 60, colors: ['#ffffff'], grav: 200, life: 0.4, maxSize: 3 });
  }

  function updateHud() {
    setText('hud-score', String(score));
    setText('hud-best', String(best));
    const h = document.getElementById('hearts');
    if (h) {
      let html = '';
      for (let i = 0; i < 3; i++) html += `<span class="${i < hearts ? '' : 'dim'}">♥</span>`;
      h.innerHTML = html;
    }
  }

  function setText(id, t) { const el = document.getElementById(id); if (el) el.textContent = t; }

  function render() {
    // sky
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#2a2350');
    g.addColorStop(0.55, '#5b4a8f');
    g.addColorStop(1, '#e8a0c0');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    // stars
    ctx.globalAlpha = 0.8;
    for (const s of STARS_SKY) {
      ctx.globalAlpha = 0.5 + Math.sin((t + s.phase) * 2.2) * 0.4;
      C.sparkle(ctx, s.x * W, s.y * H * 0.6, s.s, '#ffffff');
    }
    ctx.globalAlpha = 1;
    // far hills
    for (const h of farHills) {
      const offset = (distance * 0.18) % (W);
      let x = h.x - offset;
      if (x + h.w < -50) x += W + 200;
      ctx.fillStyle = h.color;
      ctx.beginPath();
      ctx.ellipse(x, GROUND + 6, h.w * 0.5, h.h, 0, Math.PI, 0, true);
      ctx.fill();
    }
    // clouds
    for (const c of clouds) {
      ctx.globalAlpha = c.a;
      C.fluff(ctx, c.x, c.y, c.s, '#ffffff');
    }
    ctx.globalAlpha = 1;
    // moon (with soft ring)
    ctx.save();
    C.aura(ctx, W - 170, 130, 58, 'rgba(255,240,220,.32)');
    ctx.shadowColor = 'rgba(255,240,220,.5)'; ctx.shadowBlur = 40;
    const bfMoon = ctx.createRadialGradient(W - 170, 130, 10, W - 170, 130, 46);
    bfMoon.addColorStop(0, '#fff7e6'); bfMoon.addColorStop(1, '#f0dcae');
    ctx.fillStyle = bfMoon;
    ctx.beginPath(); ctx.arc(W - 170, 130, 46, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#e6cda3';
    ctx.beginPath(); ctx.arc(W - 186, 122, 8, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(W - 154, 148, 6, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    // towers
    for (const tw of towers) {
      drawTower(tw);
    }
    // ground flowers (decor, seeded wiggle)
    ctx.save();
    for (let x = -((distance * 1.0) % 46); x < W; x += 46) {
      const seed = Math.floor(x * 13) ^ 0x51ab;
      const r = C.rng(seed);
      const fy = GROUND + 16 + r() * 34;
      const flowerColor = ['#ff8fab', '#ffd25e', '#f9f1ff', '#7ee0c2'][Math.floor(r() * 4)];
      ctx.fillStyle = '#7d5fa8';
      ctx.beginPath(); ctx.ellipse(x + 12, fy, 3.4, 4.6, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = flowerColor;
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 + r();
        ctx.beginPath(); ctx.ellipse(x + 12 + Math.cos(a) * 5.4, fy - 4 + Math.sin(a) * 5.4, 2.6, 2.6, 0, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = '#ffe6a8';
      ctx.beginPath(); ctx.arc(x + 12, fy - 4, 2.2, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
    // ground
    const gg = ctx.createLinearGradient(0, GROUND, 0, H);
    gg.addColorStop(0, '#5a4778');
    gg.addColorStop(1, '#37294f');
    ctx.fillStyle = gg;
    ctx.fillRect(0, GROUND, W, H - GROUND);
    // ground tufts
    ctx.fillStyle = '#7a6399';
    for (let x = -((distance) % 48); x < W; x += 48) {
      ctx.beginPath();
      ctx.arc(x + 12, GROUND + 4, 6, Math.PI, 0);
      ctx.arc(x + 30, GROUND + 4, 8, Math.PI, 0);
      ctx.fill();
    }
    ctx.fillStyle = '#ffe9f0';
    ctx.fillRect(0, GROUND - 3, W, 4);
    // foreground tufts and tiny flowers on the ground
    ctx.save();
    for (let x = -((distance * 1.0) % 64); x < W + 64; x += 64) {
      const seed3 = Math.floor(x * 17) ^ 0x51ab;
      const r3 = C.rng(seed3);
      const fy3 = GROUND + 8 + r3() * 40;
      const fcol = ['#ff8fab', '#ffd25e', '#f9f1ff', '#7ee0c2'][Math.floor(r3() * 4)];
      const fx = x + 14 + r3() * 30;
      // stem
      ctx.strokeStyle = '#8ee8a0'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(fx, fy3 + 10); ctx.quadraticCurveTo(fx + 2, fy3 + 4, fx, fy3); ctx.stroke();
      // petals
      for (let j = 0; j < 5; j++) {
        const a = (j / 5) * Math.PI * 2 + r3();
        ctx.fillStyle = fcol;
        ctx.beginPath(); ctx.ellipse(fx + Math.cos(a) * 5.6, fy3 + Math.sin(a) * 5.6, 2.6, 2.6, 0, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = '#ffe6a8';
      ctx.beginPath(); ctx.arc(fx, fy3, 2.3, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
    // particles
    C.drawParticles(ctx, particles);
    // bunny
    drawBunny();
    // vignette
    C.vignette(ctx, W, H, 0.5);
  }

  const STARS_SKY = Array.from({ length: 40 }, () => ({
    x: Math.random(), y: Math.random(), s: 2 + Math.random() * 4, phase: Math.random() * 6.28,
  }));

  function drawTower(tw) {
    const inner = 86; // inner gap edge
    const tTop = 0;
    const gapBot = tw.topH + tw.gap;
    // top tower
    ctx.save();
    ctx.shadowColor = 'rgba(10,4,30,.45)'; ctx.shadowBlur = 16; ctx.shadowOffsetY = 6;
    const topGrad = ctx.createLinearGradient(tw.x, 0, tw.x + tw.w, 0);
    topGrad.addColorStop(0, '#7c5fb4'); topGrad.addColorStop(0.5, '#a483d6'); topGrad.addColorStop(1, '#7c5fb4');
    ctx.fillStyle = topGrad;
    ctx.fillRect(tw.x, tTop, tw.w, tw.topH);
    ctx.shadowBlur = 0;
    // cap
    ctx.fillStyle = '#e9d8ff';
    C.rrPath(ctx, tw.x - 8, tw.topH - 28, tw.w + 16, 28, 8);
    ctx.fill();
    ctx.fillStyle = '#fff0f8'; ctx.fillRect(tw.x - 8, tw.topH - 28, tw.w + 16, 6);
    // chevron stripes
    ctx.fillStyle = 'rgba(255,255,255,.18)';
    for (let y = 40; y < tw.topH - 40; y += 44) ctx.fillRect(tw.x, y, tw.w, 10);
    // bottom tower
    const botGrad = ctx.createLinearGradient(tw.x, 0, tw.x + tw.w, 0);
    botGrad.addColorStop(0, '#6b53a4'); botGrad.addColorStop(0.5, '#8c6fc9'); botGrad.addColorStop(1, '#6b53a4');
    ctx.fillStyle = botGrad;
    ctx.fillRect(tw.x, gapBot, tw.w, GROUND - gapBot);
    // cap on bottom tower
    ctx.fillStyle = '#e9d8ff';
    C.rrPath(ctx, tw.x - 8, gapBot + 6, tw.w + 16, 28, 8);
    ctx.fill();
    ctx.fillStyle = '#fff0f8'; ctx.fillRect(tw.x - 8, gapBot + 6, tw.w + 16, 6);
    // rounded lobes on top tower edge
    ctx.fillStyle = '#e9d8ff';
    ctx.beginPath(); ctx.ellipse(tw.x + tw.w / 2, tw.topH - 28, tw.w * 0.72, 12, 0, Math.PI, 0, true); ctx.fill();
    // little flower on cap edge, seeded per tower
    const RR = C.rng(Math.floor(tw.x * 10 + tw.topH) ^ 0x51ab);
    const flowerColors = ['#ff8fab', '#ffd25e', '#f9f1ff', '#7ee0c2'];
    const fc = flowerColors[Math.floor(RR() * 4)];
    const fx = tw.x - 2 + RR() * (tw.w + 4), fy = tw.topH - 28 - 6;
    ctx.fillStyle = fc;
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + RR();
      ctx.beginPath(); ctx.ellipse(fx + Math.cos(a) * 4.6, fy + Math.sin(a) * 4.6, 2.4, 2.4, 0, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = '#ffe6a8';
    ctx.beginPath(); ctx.arc(fx, fy, 2, 0, Math.PI * 2); ctx.fill();
    // grass on top edge
    ctx.strokeStyle = '#a9e5bc';
    ctx.lineWidth = 2.4;
    for (let gx = tw.x + 6; gx < tw.x + tw.w - 6; gx += 9) {
      ctx.beginPath();
      ctx.moveTo(gx, tw.topH - 28);
      ctx.quadraticCurveTo(gx + 3, tw.topH - 40, gx + 5, tw.topH - 42 - RR() * 6);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawBunny() {
    const age = t * 8;
    const flap = bunny.vy < 0;
    if (bunny.invuln > 0 && Math.floor(t * 14) % 2 === 0) ctx.save(), ctx.globalAlpha = 0.35;
    ctx.save();
    ctx.translate(bunny.x, bunny.y);
    ctx.rotate(bunny.rot * 0.6);
    // ears
    const earFlap = Math.sin(age) * 0.18 + (flap ? -0.4 : 0.1);
    ctx.save();
    ctx.rotate(earFlap);
    ctx.fillStyle = '#f7f3ff';
    ctx.beginPath(); ctx.ellipse(-6, -34, 7, 24, 0.15, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#cfc0e6'; ctx.lineWidth = 2; ctx.stroke();
    ctx.restore();
    ctx.save();
    ctx.rotate(-earFlap * 0.6);
    ctx.fillStyle = '#f7f3ff';
    ctx.beginPath(); ctx.ellipse(6, -34, 7, 24, -0.15, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#cfc0e6'; ctx.lineWidth = 2; ctx.stroke();
    ctx.restore();
    // head
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.ellipse(0, -12, 15, 14, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#cfc0e6'; ctx.lineWidth = 2; ctx.stroke();
    // eyes
    const blink = (t % 3.4) < 0.12;
    if (blink) {
      ctx.strokeStyle = '#1b2340'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-6, -14); ctx.lineTo(-2, -14); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(3, -14); ctx.lineTo(7, -14); ctx.stroke();
    } else {
      ctx.fillStyle = '#1b2340';
      ctx.beginPath(); ctx.arc(-4, -14, 2.6, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(5, -14, 2.6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(-4.8, -15.2, 0.9, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(4.2, -15.2, 0.9, 0, Math.PI * 2); ctx.fill();
    }
    // nose + mouth
    ctx.fillStyle = '#ff8fab';
    ctx.beginPath(); ctx.arc(0, -9, 1.8, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#c86b7d'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(0, -7.4); ctx.quadraticCurveTo(0, -5.2, -2.4, -4.6); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, -7.4); ctx.quadraticCurveTo(0, -5.2, 2.4, -4.6); ctx.stroke();
    // body
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.ellipse(0, 10, 12, 13, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#cfc0e6'; ctx.lineWidth = 2; ctx.stroke();
    // belly
    ctx.fillStyle = '#fff0f8';
    ctx.beginPath(); ctx.ellipse(0, 14, 7, 8, 0, 0, Math.PI * 2); ctx.fill();
    // tail puff
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.ellipse(-13, 8, 5.5, 6.5, -0.4, 0, Math.PI * 2); ctx.fill();
    // feet
    const footBob = Math.sin(age) * (bunny.vy < 0 ? 2 : 1.4);
    ctx.fillStyle = '#f2e8ff';
    ctx.beginPath(); ctx.ellipse(-6, 22 + footBob, 6, 3.4, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(6, 22 - footBob, 6, 3.4, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    if (bunny.invuln > 0 && Math.floor(t * 14) % 2 === 0) ctx.restore();

    // landing flash (on-ground sprite)
  }

  function endRunOverlayCheck() {
    if (state.mode === 'over') {
      document.getElementById('overlay-over').classList.add('show');
    }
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

  // canvas sizing
  function resize() {
    const rect = canvas.parentElement.getBoundingClientRect();
    canvas.width = Math.round(rect.width * DPR);
    canvas.height = Math.round(rect.width * (H / W) * DPR);
    canvas.style.height = rect.width * (H / W) + 'px';
    const dpr2 = canvas.width / W;
    ctx.setTransform(dpr2, 0, 0, dpr2, 0, 0);
  }

  let last = 0;
  function loop(ts) {
    if (!last) last = ts;
    let dt = (ts - last) / 1000;
    last = ts;
    if (dt > 0.05) dt = 0.05;
    if (state.mode === 'playing') update(dt);
    else t += dt * 0.4;
    render();
    requestAnimationFrame(loop);
  }

  function bindInput() {
    window.addEventListener('keydown', (e) => {
      const k = e.key.toLowerCase();
      if (k === ' ' || k === 'arrowup' || k === 'w' || k === 'enter') {
        e.preventDefault();
        if (state.mode === 'title' || state.mode === 'over') { startGame(); return; }
        if (state.mode === 'playing') flap();
      }
      if (k === 'p' || k === 'escape') togglePause();
      if (k === 'm') toggleMute();
    });
    canvas.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (state.mode === 'title' || state.mode === 'over') { startGame(); return; }
      if (state.mode === 'playing') flap();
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
    makeScenery();
    reset(1); // demo behind the title
    state.mode = 'title';
    best = C.loadBest('bunnyflap');
    updateHud();
    bindInput();
    resize();
    window.addEventListener('resize', resize);
    // buttons
    document.getElementById('btn-start').addEventListener('click', () => startGame());
    document.getElementById('btn-retry').addEventListener('click', () => startGame());
    document.getElementById('btn-resume').addEventListener('click', () => togglePause());
    document.getElementById('btn-pause').addEventListener('click', () => togglePause());
    document.getElementById('btn-mute').addEventListener('click', toggleMute);
    document.getElementById('btn-how').addEventListener('click', () => document.getElementById('help').classList.toggle('show'));
    document.getElementById('help').addEventListener('click', (e) => { if (e.target.id === 'help') e.target.classList.remove('show'); });
    requestAnimationFrame(loop);
  }

  // test/debug hook
  window.CUTE._debugBunny = function () {
    return {
      mode: state.mode, y: bunny.y, vy: bunny.vy, score: score, best: best, hearts: hearts,
      towers: towers.length, distance: distance,
      towerInfo: towers.map((tw) => ({ x: tw.x, topH: tw.topH, gap: tw.gap, cy: tw.topH + tw.gap / 2 })),
      speed: currentSpeed(),
    };
  };

  document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', init) : init();
})();
