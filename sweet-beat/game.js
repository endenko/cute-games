// Sweet Beat — rhythm timing game (plain script)
(function () {
  'use strict';
  const C = window.CUTE;
  const DPR = Math.min(window.devicePixelRatio || 1, 2);
  const W = 960, H = 600;

  let canvas, ctx, state, particles, sparkles;
  let score = 0, best = 0, lives = 3, level = 1, combo = 0;
  let ringT = 0, period = 2.2;
  let muted = false, toastEl, shake = 0, t = 0;
  let result = null, resultT = 0;

  const CENTER = { x: W / 2, y: H / 2 + 22 };
  const TARGET_R = 116;
  const PERFECT_TOL = 15, GOOD_TOL = 30, HIT_TOL = 46;

  function reset(seed) {
    particles = [];
    sparkles = Array.from({ length: 26 }, () => ({ x: Math.random() * W, y: Math.random() * H * 0.7, s: 2 + Math.random() * 3.5, phase: Math.random() * 6.28 }));
    score = 0; lives = 3; level = 1; combo = 0;
    ringT = 0;
    period = 2.2;
    t = 0; shake = 0;
    result = null; resultT = 0;
    state = { mode: 'playing' };
    updateHud();
  }

  function periodFor(lv) { return Math.max(0.95, 2.2 - (lv - 1) * 0.18); }

  function spawnRing() {
    ringT = 0;
  }

  function update(dt) {
    t += dt;
    particles = C.updateParticles(particles, dt);
    if (shake > 0) shake -= dt * 3;
    if (resultT > 0) resultT -= dt;
    ringT += dt / period;
    if (ringT >= 0.95) {
      // ring reached the end of the window — miss the timing
      judge('miss');
      spawnRing();
    }
  }

  function judge(kind) {
    const ringR = ringT * (TARGET_R * 1.9);
    if (kind === 'miss') {
      lives -= 1;
      combo = 0;
      result = 'MISS';
      resultT = 0.7;
      C.audio.play('hit');
      shake = 0.32;
      updateHud();
      if (lives <= 0) { endGame(); return; }
      return;
    }
    // click-judged: kind is 'perfect' | 'good' | 'hit'
    combo += 1;
    let pts = 12, label = 'HIT', color = '#ffb35a';
    if (kind === 'perfect') { pts = 30; label = 'PERFECT!'; color = '#6ee09b'; combo += 0; }
    else if (kind === 'good') { pts = 20; label = 'GOOD!'; color = '#a5b4fc'; }
    else { pts = 12; label = 'HIT'; color = '#ffb35a'; }
    const multiplier = 1 + Math.min(12, Math.max(0, combo - 1)) * 0.12;
    const finalPts = Math.round(pts * multiplier);
    score += finalPts;
    result = label + ' +' + finalPts;
    resultT = 0.9;
    resultColor = color;
    C.audio.play(kind === 'perfect' ? 'clear' : 'catch');
    C.burst(particles, { x: CENTER.x, y: CENTER.y, n: kind === 'perfect' ? 22 : 12, power: 180, colors: [color, '#ffffff', '#ffd25e'], grav: 220, life: 0.65, maxSize: 4.5 });
    updateHud();
    maybeLevel();
  }

  let resultColor = '#ffb35a';

  function onTap() {
    if (state.mode !== 'playing') return;
    const ringR = ringT * (TARGET_R * 1.9);
    const err = Math.abs(ringR - TARGET_R);
    if (err <= PERFECT_TOL) judge('perfect');
    else if (err <= GOOD_TOL) judge('good');
    else if (err <= HIT_TOL) judge('hit');
    else {
      // way off → miss
      judge('miss');
    }
    spawnRing();
  }

  function maybeLevel() {
    const newLevel = Math.floor(score / 60) + 1;
    if (newLevel > level) {
      level = newLevel;
      period = periodFor(level);
      C.audio.play('win');
      C.toast(toastEl, `🧩 Màn ${level}`, 1600);
      updateHud();
    }
  }

  function endGame() {
    if (state.mode !== 'playing') return;
    state = { mode: 'over' };
    best = C.bestScore('beat', score).best;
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
    C.sky(ctx, W, H, [
      { p: 0, c: '#271d52' },
      { p: 0.45, c: '#45306e' },
      { p: 0.8, c: '#7c4d80' },
      { p: 1, c: '#ff9ab5' },
    ]);
    // moon
    ctx.save();
    ctx.shadowColor = 'rgba(255,240,220,.5)'; ctx.shadowBlur = 36;
    const mmGrad = ctx.createRadialGradient(W - 190, 105, 8, W - 190, 105, 36);
    mmGrad.addColorStop(0, '#fff7e6'); mmGrad.addColorStop(1, '#f2ddbb');
    ctx.fillStyle = mmGrad;
    ctx.beginPath(); ctx.arc(W - 190, 105, 34, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#e7cda8';
    ctx.beginPath(); ctx.arc(W - 204, 97, 6, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(W - 177, 117, 4.5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    // sparkles
    C.stars(ctx, sparkles, t);

    // target ring (dashed)
    ctx.save();
    ctx.setLineDash([10, 8]);
    ctx.lineDashOffset = -t * 26;
    ctx.strokeStyle = 'rgba(255,255,255,.55)';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(CENTER.x, CENTER.y, TARGET_R, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();

    // ring zones
    const zone = ringT * (TARGET_R * 1.9);
    // hit zone (subtle fill)
    ctx.fillStyle = 'rgba(110,224,155,.10)';
    ctx.beginPath(); ctx.arc(CENTER.x, CENTER.y, TARGET_R + HIT_TOL, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(110,224,155,.18)';
    ctx.beginPath(); ctx.arc(CENTER.x, CENTER.y, TARGET_R + GOOD_TOL, 0, Math.PI * 2); ctx.fill();

    // expanding ring
    if (ringT <= 0.96) {
      ctx.save();
      ctx.shadowColor = '#ffd25e'; ctx.shadowBlur = 22;
      ctx.strokeStyle = '#fff6b8';
      ctx.lineWidth = 8;
      ctx.beginPath(); ctx.arc(CENTER.x, CENTER.y, zone, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,214,90,.55)';
      ctx.lineWidth = 22;
      ctx.beginPath(); ctx.arc(CENTER.x, CENTER.y, zone, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }

    // aura ring behind candy
    C.aura(ctx, CENTER.x, CENTER.y, TARGET_R * 0.62, '#ffd25e');

    // center candy
    const candyPulse = 1 + Math.sin(t * 5.5) * 0.08;
    const cr = 54 * candyPulse;
    ctx.save();
    ctx.shadowColor = 'rgba(255,180,130,.55)'; ctx.shadowBlur = 30; ctx.shadowOffsetY = 6;
    const grad = ctx.createRadialGradient(CENTER.x - cr * 0.3, CENTER.y - cr * 0.35, cr * 0.2, CENTER.x, CENTER.y, cr);
    grad.addColorStop(0, '#fff0f3'); grad.addColorStop(0.4, '#ff6e8a'); grad.addColorStop(1, '#d23b62');
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.arc(CENTER.x, CENTER.y, cr, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
    // candy wrapper triangles (left/right)
    ctx.fillStyle = '#ffd25e';
    ctx.beginPath();
    ctx.moveTo(CENTER.x - cr, CENTER.y - cr * 0.45); ctx.lineTo(CENTER.x - cr - 24, CENTER.y); ctx.lineTo(CENTER.x - cr, CENTER.y + cr * 0.45);
    ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(CENTER.x + cr, CENTER.y - cr * 0.45); ctx.lineTo(CENTER.x + cr + 24, CENTER.y); ctx.lineTo(CENTER.x + cr, CENTER.y + cr * 0.45);
    ctx.closePath(); ctx.fill();
    // cherry bow on top
    C.heart(ctx, CENTER.x, CENTER.y - cr - 10, 16, '#ff5a76');
    ctx.restore();

    // result text
    if (result && resultT > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, resultT / 0.35);
      ctx.fillStyle = resultColor;
      ctx.font = '800 34px Trebuchet MS, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(result, CENTER.x, CENTER.y - 112);
      ctx.restore();
    }

    // best display chip inside center area (small)
    ctx.save();
    ctx.globalAlpha = 0.6;
    ctx.font = '800 14px Trebuchet MS, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.fillText('combo ×' + combo, CENTER.x, CENTER.y + 120);
    ctx.restore();

    // vignette
    C.vignette(ctx, W, H, 0.42);

    // particles
    C.drawParticles(ctx, particles);

    if (shake > 0) {
      ctx.fillStyle = `rgba(255,90,118,${shake * 0.1})`;
      ctx.fillRect(0, 0, W, H);
    }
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
        e.preventDefault();
        if (state.mode === 'title' || state.mode === 'over') { startGame(); return; }
        if (state.mode === 'playing') onTap();
      }
      if (k === 'p' || k === 'escape') togglePause();
      if (k === 'm') toggleMute();
    });
    canvas.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (state.mode === 'title' || state.mode === 'over') { startGame(); return; }
      if (state.mode !== 'playing') return;
      onTap();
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
    best = C.loadBest('beat');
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

  window.CUTE._debugBeat = function () {
    return { mode: state.mode, score: score, best: best, lives: lives, level: level, combo: combo, ringT: ringT, period: period };
  };

  document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', init) : init();
})();
