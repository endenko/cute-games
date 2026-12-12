// Memory Match — candy pair memory game (plain script)
(function () {
  'use strict';
  const C = window.CUTE;
  const DPR = Math.min(window.devicePixelRatio || 1, 2);
  const W = 960, H = 600;

  let canvas, ctx, state, tiles, particles, t = 0;
  let level = 1, score = 0, best = 0, moves = 20, movesMax = 20;
  let selected = [], phase = 'idle', phaseT = 0, toastEl;
  let muted = false;
  let missFlash = 0;

  // candy definitions (color + kind drawn by lib)
  const CANDIES = [
    { color: '#ff5a76', kind: 'pill' },
    { color: '#ffd25e', kind: 'swirl' },
    { color: '#67e8f9', kind: 'round' },
    { color: '#a78bfa', kind: 'heart' },
    { color: '#6ee09b', kind: 'pill' },
    { color: '#ff9f43', kind: 'swirl' },
    { color: '#f472b6', kind: 'round' },
    { color: '#fde047', kind: 'heart' },
    { color: '#5eead4', kind: 'pill' },
    { color: '#fb7185', kind: 'round' },
    { color: '#a5b4fc', kind: 'swirl' },
    { color: '#f0abfc', kind: 'heart' },
  ];

  function levelConfig(n) {
    const pairs = 6 + Math.min(6, n - 1); // L1: 6 pairs, L7+: 12 pairs
    const kind = n <= 3 ? 'row' : 'wide';
    const cols = pairs <= 8 ? 4 : (n <= 5 ? 5 : 6);
    const rows = Math.ceil((pairs * 2) / cols);
    const moves = pairs * 3 + 8;
    return { pairs, cols, rows, moves };
  }

  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function setup(n) {
    const cfg = levelConfig(n);
    const pairs = cfg.pairs;
    const candyList = shuffle(CANDIES).slice(0, pairs);
    const ids = [];
    for (let i = 0; i < pairs; i++) { ids.push(i, i); }
    const shuffled = shuffle(ids);
    tiles = shuffled.map((p, idx) => {
      const c = candyList[p];
      return {
        idx, pair: p, color: c.color, kind: c.kind,
        state: 'back', flip: 0, pop: 0, wobble: 0,
      };
    });
    moves = cfg.moves;
    movesMax = cfg.moves;
    selected = [];
    phase = 'idle';
    phaseT = 0;
    missFlash = 0;
    particles = [];
  }

  function update(dt) {
    t += dt;
    // tile animations
    for (const tile of tiles) {
      if (tile.state === 'front' || tile.state === 'matched') {
        tile.flip = Math.min(1, tile.flip + dt * 6);
      } else {
        tile.flip = Math.max(0, tile.flip - dt * 6);
      }
      if (tile.pop > 0) tile.pop = Math.max(0, tile.pop - dt * 3);
      if (tile.wobble > 0) tile.wobble = Math.max(0, tile.wobble - dt * 3);
    }
    particles = C.updateParticles(particles, dt);
    if (missFlash > 0) missFlash -= dt * 2;

    if (phase === 'picking') {
      // wait for user picks
      if (selected.length === 2) {
        phase = 'compare';
        phaseT = 0;
      }
    } else if (phase === 'compare') {
      phaseT += dt;
      if (phaseT >= 0.7) {
        const a = tiles[selected[0].idx], b = tiles[selected[1].idx];
        if (a.pair === b.pair) {
          a.state = 'matched'; b.state = 'matched';
          a.pop = 1; b.pop = 1;
          score += 120 + Math.max(0, 60 - moves * 2);
          C.audio.play('clear');
          const r = tileRect(a.idx);
          const r2 = tileRect(b.idx);
          if (r) burstAt(r.x, r.y, a.color);
          if (r2) burstAt(r2.x, r2.y, b.color);
          if (tiles.every(t => t.state === 'matched')) {
            phase = 'done';
            phaseT = 0;
            setTimeout(() => levelComplete(), 700);
          } else {
            phase = 'idle'; selected = [];
          }
        } else {
          a.wobble = 1; b.wobble = 1;
          missFlash = 1;
          C.audio.play('wrong');
          setTimeout(() => { a.state = 'back'; b.state = 'back'; }, 250);
          phase = 'idle'; selected = [];
        }
        updateHud();
      }
    } else if (phase === 'done') {
      // waiting for levelComplete callback
    }
  }

  function burstAt(x, y, color) {
    C.burst(particles, { x: x, y: y, n: 12, power: 120, colors: [color, '#ffd25e', '#ffffff'], grav: 240, life: 0.7, maxSize: 4 });
  }

  function tileRect(idx) {
    const cfg = levelConfig(level);
    const rect = gridRect();
    const gap = 12;
    const cw = (rect.size - (cfg.cols - 1) * gap) / cfg.cols;
    const ch = (rect.size - (cfg.rows - 1) * gap) / cfg.rows;
    const col = idx % cfg.cols, row = Math.floor(idx / cfg.cols);
    return { x: rect.x + col * (cw + gap) + cw / 2, y: rect.y + row * (ch + gap) + ch / 2, w: cw, h: ch };
  }

  function gridRect() {
    const pad = 60;
    const size = Math.min(W - pad * 2, H - pad * 2 - 44);
    return { x: (W - size) / 2, y: 86 + (H - 86 - size) / 2, size };
  }

  function clickTile(idx) {
    if (state.mode !== 'playing') return;
    if (phase !== 'idle') return;
    const tile = tiles[idx];
    if (tile.state !== 'back') return;
    if (selected.some(s => s.idx === idx)) return;
    selected.push({ idx });
    tile.state = 'front';
    C.audio.play('pick');
    if (selected.length === 2) {
      moves -= 1;
      updateHud();
      if (moves < 0) {
        // allow the flip to resolve but cap moves at 0
        moves = 0;
      }
      phase = 'picking';
    }
  }

  function levelComplete() {
    state = { mode: 'complete' };
    best = C.bestScore('mm', score).best;
    setText('complete-level', String(level));
    setText('complete-score', String(score));
    const stars = moves >= Math.ceil(movesMax * 0.6) ? 3 : (moves >= Math.ceil(movesMax * 0.3) ? 2 : 1);
    setText('complete-stars', '★'.repeat(stars) + '☆'.repeat(3 - stars));
    C.audio.play('win');
    document.getElementById('overlay-complete').classList.add('show');
  }

  function gameOver() {
    state = { mode: 'over' };
    setText('over-score', String(score));
    C.audio.play('lose');
    setTimeout(() => document.getElementById('overlay-over').classList.add('show'), 300);
  }

  function advance() {
    level += 1;
    setup(level);
    state = { mode: 'playing' };
    hideOverlays();
  }

  function restartLevel() {
    setup(level);
    state = { mode: 'playing' };
    hideOverlays();
    document.getElementById('overlay-complete').classList.remove('show');
  }

  function startGame() {
    C.audio.ensure();
    level = 1;
    score = 0;
    setup(level);
    state = { mode: 'playing' };
    hideOverlays();
    document.body.classList.add('in-game');
  }

  function togglePause() {
    if (state.mode === 'playing') { state.mode = 'paused'; document.getElementById('overlay-pause').classList.add('show'); }
    else if (state.mode === 'paused') { state.mode = 'playing'; document.getElementById('overlay-pause').classList.remove('show'); }
  }

  function hideOverlays() { document.querySelectorAll('.overlay').forEach((o) => o.classList.remove('show')); }

  function updateHud() {
    setText('hud-score', String(score));
    setText('hud-best', String(best));
    setText('hud-level', String(level));
    setText('hud-moves', String(Math.max(0, moves)));
  }

  function setText(id, t) { const el = document.getElementById(id); if (el) el.textContent = t; }

  function render() {
    // sky gradient
    C.sky(ctx, W, H, [
      { p: 0, c: '#241c4a' },
      { p: 0.48, c: '#432e6a' },
      { p: 0.8, c: '#7a4f86' },
      { p: 1, c: '#e8a0c1' },
    ]);
    // moon + craters
    ctx.save();
    ctx.shadowColor = 'rgba(255,240,220,.55)'; ctx.shadowBlur = 40;
    const moonGrad = ctx.createRadialGradient(W - 190, 110, 8, W - 190, 110, 42);
    moonGrad.addColorStop(0, '#fff8ea'); moonGrad.addColorStop(1, '#f2ddbb');
    ctx.fillStyle = moonGrad;
    ctx.beginPath(); ctx.arc(W - 190, 110, 38, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#e7cda8';
    ctx.beginPath(); ctx.arc(W - 206, 100, 6.5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(W - 178, 124, 5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    // twinkling stars
    C.stars(ctx, SPARKLES, t);
    // floating candies in the empty corners
    ctx.save();
    C.floatingCandies(ctx, FLOATER_CANDIES, t);
    ctx.restore();

    // goal line
    drawGrid();
    C.vignette(ctx, W, H, 0.22);

    // miss flash overlay
    if (missFlash > 0) {
      ctx.fillStyle = `rgba(255,90,118,${missFlash * 0.12})`;
      ctx.fillRect(0, 0, W, H);
    }

    // particles
    C.drawParticles(ctx, particles);
  }

  function drawGrid() {
    const cfg = levelConfig(level);
    const rect = gridRect();
    // panel backdrop
    ctx.save();
    ctx.shadowColor = 'rgba(20,8,64,.35)'; ctx.shadowBlur = 22; ctx.shadowOffsetY = 8;
    C.rrPath(ctx, rect.x - 18, rect.y - 18, rect.size + 36, rect.size + 36, 26);
    const panel = ctx.createLinearGradient(0, rect.y, 0, rect.y + rect.size);
    panel.addColorStop(0, 'rgba(255,255,255,.28)'); panel.addColorStop(1, 'rgba(255,255,255,.1)');
    ctx.fillStyle = panel; ctx.fill();
    ctx.restore();

    const gap = 12;
    const cw = (rect.size - (cfg.cols - 1) * gap) / cfg.cols;
    const ch = (rect.size - (cfg.rows - 1) * gap) / cfg.rows;
    for (const tile of tiles) {
      const col = tile.idx % cfg.cols, row = Math.floor(tile.idx / cfg.cols);
      const cx = rect.x + col * (cw + gap) + cw / 2;
      const cy = rect.y + row * (ch + gap) + ch / 2;
      drawTile(tile, cx, cy, cw, ch);
    }
  }

  function drawTile(tile, cx, cy, w, h) {
    const half = w * 0.46, halfH = h * 0.46;
    const flipScale = Math.max(0.12, Math.abs(Math.cos(tile.flip * Math.PI)));
    const isFront = tile.flip > 0.5 || tile.state === 'front' || tile.state === 'matched';
    const wobble = tile.wobble > 0 ? Math.sin(tile.wobble * 20) * 4 * tile.wobble : 0;

    ctx.save();
    ctx.translate(cx + wobble, cy);
    if (tile.pop > 0) {
      const p = 1 + tile.pop * 0.25;
      ctx.scale(p, p);
    }
    if (tile.state === 'matched') {
      // matched tile leaves an aura instead of a tile
      ctx.globalAlpha = 0.35;
      C.rrPath(ctx, -half, -halfH, w, h, 14);
      ctx.fillStyle = 'rgba(255,255,255,.28)'; ctx.fill();
      ctx.globalAlpha = 1;
      ctx.restore();
      return;
    }

    ctx.scale(flipScale, 1);

    if (isFront) {
      // front: candy on white card
      C.rrPath(ctx, -half, -halfH, w, h, 14);
      const grad = ctx.createLinearGradient(0, -halfH, 0, halfH);
      grad.addColorStop(0, '#fffdf6'); grad.addColorStop(1, '#efe3f6');
      ctx.fillStyle = grad; ctx.fill();
      ctx.strokeStyle = 'rgba(90,60,140,.35)'; ctx.lineWidth = 3; ctx.stroke();
      // candy
      const grand = Math.max(12, Math.min(22, Math.min(w, h) * 0.26));
      C.candy(ctx, 0, 0, grand, tile.color, tile.kind);
    } else {
      // back: plush paw with dots
      C.rrPath(ctx, -half, -halfH, w, h, 14);
      const back = ctx.createLinearGradient(0, -halfH, 0, halfH);
      back.addColorStop(0, '#ffe3f0'); back.addColorStop(1, '#ffc4de');
      ctx.fillStyle = back; ctx.fill();
      ctx.strokeStyle = 'rgba(255,90,118,.55)'; ctx.lineWidth = 3; ctx.stroke();
      // polka dots
      ctx.fillStyle = 'rgba(255,255,255,.7)';
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath(); ctx.arc(i * half * 0.45, -halfH * 0.35, 4, 0, Math.PI * 2); ctx.fill();
      }
      // paw
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.ellipse(0, 0, half * 0.42, halfH * 0.5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.9)';
      ctx.beginPath(); ctx.arc(-half * 0.28, -halfH * 0.42, half * 0.18, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(half * 0.28, -halfH * 0.42, half * 0.18, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  const FLOATER_CANDIES = Array.from({ length: 8 }, (_, i) => ({
    x: i < 4 ? 36 + Math.sin(i * 2.3) * 14 : W - 36,
    y: 100 + i * 56,
    size: 10 + (i % 3) * 2,
    color: ['#ff8fab', '#ffd25e', '#7ee0c2', '#a5b4fc'][i % 4],
    kind: ['pill', 'swirl', 'round', 'heart'][i % 4],
    speed: 1.1 + (i % 3) * 0.35,
    phase: i * 1.7,
    amp: 6 + (i % 3) * 2,
    alpha: 0.5,
  }));

  const SPARKLES = Array.from({ length: 24 }, () => ({
    x: Math.random() * W, y: Math.random() * H * 0.7, s: 2 + Math.random() * 4, phase: Math.random() * 6.28,
  }));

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
    else t += dt * 0.4;
    render();
    requestAnimationFrame(loop);
  }

  function bindInput() {
    canvas.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (state.mode === 'title' || state.mode === 'over' || state.mode === 'complete') {
        // ignore; overlay buttons handle it
        return;
      }
      const rect = canvas.getBoundingClientRect();
      const x = (e.clientX - rect.left) / rect.width * W;
      const y = (e.clientY - rect.top) / rect.height * H;
      const cfg = levelConfig(level);
      const rect2 = gridRect();
      const gap = 12;
      const cw = (rect2.size - (cfg.cols - 1) * gap) / cfg.cols;
      const ch = (rect2.size - (cfg.rows - 1) * gap) / cfg.rows;
      for (const tile of tiles) {
        const col = tile.idx % cfg.cols, row = Math.floor(tile.idx / cfg.cols);
        const cx = rect2.x + col * (cw + gap);
        const cy = rect2.y + row * (ch + gap);
        if (x >= cx && x <= cx + cw && y >= cy && y <= cy + ch) {
          clickTile(tile.idx);
          return;
        }
      }
    });
    window.addEventListener('keydown', (e) => {
      const k = e.key.toLowerCase();
      if (k === 'p' || k === 'escape') togglePause();
      if (k === 'm') toggleMute();
      if (k === ' ' || k === 'enter') {
        if (state.mode === 'title') startGame();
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
    setup(1);
    state = { mode: 'title' };
    best = C.loadBest('mm');
    updateHud();
    bindInput();
    resize();
    window.addEventListener('resize', resize);
    document.getElementById('btn-start').addEventListener('click', () => startGame());
    document.getElementById('btn-retry').addEventListener('click', () => restartLevel());
    document.getElementById('btn-next').addEventListener('click', () => {
      document.getElementById('overlay-complete').classList.remove('show');
      advance();
    });
    document.getElementById('btn-resume').addEventListener('click', () => togglePause());
    document.getElementById('btn-pause').addEventListener('click', () => togglePause());
    document.getElementById('btn-mute').addEventListener('click', toggleMute);
    document.getElementById('btn-how').addEventListener('click', () => document.getElementById('help').classList.toggle('show'));
    document.getElementById('help').addEventListener('click', (e) => { if (e.target.id === 'help') e.target.classList.remove('show'); });
    requestAnimationFrame(loop);
  }

  window.CUTE._debugMM = function () {
    return {
      mode: state.mode, level: level, score: score, best: best, moves: moves, selected: selected.map(s => s.idx),
      pairsLeft: tiles.filter(t => t.state !== 'matched').length,
      tiles: tiles.map(t => ({ pair: t.pair, state: t.state })),
    };
  };

  document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', init) : init();
})();
