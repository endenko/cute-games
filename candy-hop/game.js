// Candy Hop — cute match-3 casual (plain script)
(function () {
  'use strict';
  const C = window.CUTE;
  const DPR = Math.min(window.devicePixelRatio || 1, 2);
  const W = 960, H = 600;
  let canvas, ctx;
  let state = { mode: 'title' };
  let particles = [];
  let toastEl;
  let level = 1, score = 0, target = 0, moves = 0, grid;
  let selected = null;   // {r, c}
  let drag = null;       // {r, c, dx, dy}
  let anim = { phase: 'idle', t: 0 };
  let muted = false;
  let combo = 0, chain = 0;
  let particlesArr = [];

  const TYPES = ['red', 'blue', 'yellow', 'green', 'purple', 'orange'];
  const TYPE_COLORS = { red: '#ff5a76', blue: '#57b6ff', yellow: '#ffd25e', green: '#6ce0a0', purple: '#c792ff', orange: '#ffab5e' };
  const TYPE_KINDS = { red: 'pill', blue: 'round', yellow: 'swirl', green: 'heart', purple: 'star', orange: 'capsule' };

  // level config — procedurally designed per level (fair, increasing)
  function levelConfig(n) {
    const seed = (n * 1000003) ^ 0x9e3779b9;
    const R = C.rng(seed);
    return {
      seed,
      target: 700 + (n - 1) * 420,
      moves: Math.max(10, 15 - Math.floor((n - 1) / 2)),
      // fewer types at low levels, more variety later (fair difficulty curve)
      types: TYPES.slice(0, Math.min(TYPES.length, 4 + Math.floor((n - 1) / 3))),
      board: 8,
    };
  }

  function setup(n) {
    const cfg = levelConfig(n);
    level = n; target = cfg.target; moves = cfg.moves; chain = 0; combo = 0;
    const R = C.rng(cfg.seed);
    const board = 8;
    grid = [];
    for (let r = 0; r < board; r++) {
      grid[r] = [];
      for (let c = 0; c < board; c++) {
        let t;
        do { t = cfg.types[Math.floor(R() * cfg.types.length)]; }
        while (createsMatch(grid, r, c, t));
        grid[r][c] = { type: t, r, c, scale: 1, alpha: 1, popping: 0, falling: 0, fallFrom: 0 };
      }
    }
    selected = null; drag = null; particlesArr = [];
    anim = { phase: 'idle', t: 0 };
    particles = [];
    state = { mode: 'playing' };
    toastEl = document.getElementById('toast');
    updateHud();
  }

  function createsMatch(grid, r, c, t) {
    // check left 2 and above 2 with same type
    if (c >= 2 && grid[r][c - 1].type === t && grid[r][c - 2].type === t) return true;
    if (r >= 2 && grid[r - 1][c].type === t && grid[r - 2][c].type === t) return true;
    return false;
  }

  function boardRectFor() {
    const pad = 34;
    const boardSize = Math.min(W * 0.62, H - pad * 2 - 106);
    const x = 40, y = 82 + (H - 82 - boardSize) / 2 - 14;
    return { x, y, size: boardSize, cell: boardSize / grid.length };
  }

  function syncButtons() {}

  function updateHud() {
    setText('hud-score', String(score));
    setText('hud-target', String(target));
    setText('hud-level', String(level));
    setText('hud-moves', String(moves));
    const bar = document.getElementById('hud-bar');
    if (bar) bar.style.width = Math.min(100, (score / target) * 100) + '%';
  }

  function setText(id, t) { const el = document.getElementById(id); if (el) el.textContent = t; }

  function findMatches() {
    const matched = new Set();
    // rows
    for (let r = 0; r < grid.length; r++) {
      let runLen = 1;
      for (let c = 1; c <= grid.length; c++) {
        if (c < grid.length && grid[r][c].type === grid[r][c - 1].type) runLen++;
        else {
          if (runLen >= 3) { for (let i = c - runLen; i < c; i++) matched.add(r + ',' + i); }
          runLen = 1;
        }
      }
    }
    // columns
    for (let c = 0; c < grid.length; c++) {
      let runLen = 1;
      for (let r = 1; r <= grid.length; r++) {
        if (r < grid.length && grid[r][c].type === grid[r - 1][c].type) runLen++;
        else {
          if (runLen >= 3) { for (let i = r - runLen; i < r; i++) matched.add(i + ',' + c); }
          runLen = 1;
        }
      }
    }
    return [...matched].map((k) => { const [r, c] = k.split(',').map((n) => parseInt(n, 10)); return { r, c }; });
  }

  function popMatches() {
    const matches = findMatches();
    if (matches.length === 0) return 0;
    let total = 0;
    for (const { r, c } of matches) {
      const cell = grid[r][c];
      const R = boardRectFor();
      const cx = R.x + (c + 0.5) * R.cell, cy = R.y + (r + 0.5) * R.cell;
      C.burst(particles, { x: cx, y: cy, n: 7, power: 90, colors: [TYPE_COLORS[cell.type], '#ffffff'], grav: 260, life: 0.55, maxSize: 4, shape: 'square' });
      total += 10 * (1 + chain * 0.6);
      cell.popping = 1;
      cell.alpha = 0;
      cell.scale = 0;
    }
    chain += 1;
    combo = Math.max(combo, chain);
    const gain = Math.round(total);
    score += gain;
    updateHud();
    C.audio.play('match');
    if (chain > 1) C.toast(toastEl, '💥 Combo x' + chain);
    return matches.length;
  }

  function fallAndRefill() {
    const board = grid.length;
    const cfg = levelConfig(level);
    for (let c = 0; c < board; c++) {
      // collect non-popping cells bottom-up
      const kept = [];
      for (let r = board - 1; r >= 0; r--) {
        const cell = grid[r][c];
        if (cell.alpha > 0) kept.push(cell);
      }
      const newCount = board - kept.length;
      // place kept cells at the bottom rows
      for (let i = 0; i < kept.length; i++) {
        kept[i].r = board - 1 - i;
        kept[i].c = c;
        grid[kept[i].r][c] = kept[i];
      }
      // fill top rows with new candies (staggered appearance)
      for (let i = 0; i < newCount; i++) {
        const R = C.rng((level * 1000003) ^ 0x9e3779b9 + i * 97 + c * 131);
        const t = cfg.types[Math.floor(R() * cfg.types.length)];
        grid[i][c] = { type: t, r: i, c, scale: 1, alpha: 0, popping: 0, falling: 1, fallDelay: i * 0.05 };
      }
    }
  }

  function alsoRefill() {}

  function doSwap(r1, c1, r2, c2) {
    if (anim.phase !== 'idle') return;
    if (Math.abs(r1 - r2) + Math.abs(c1 - c2) !== 1) return;
    // swap in grid
    const cell = grid[r1][c1];
    grid[r1][c1] = grid[r2][c2];
    grid[r2][c2] = cell;
    grid[r1][c1].r = r1; grid[r1][c1].c = c1;
    grid[r2][c2].r = r2; grid[r2][c2].c = c2;
    anim = { phase: 'check', t: 0, from: { r: r1, c: c1 }, to: { r: r2, c: c2 } };
  }

  function commitAndClear() {
    const matches = findMatches();
    if (matches.length === 0) {
      // swap back
      const { r, c } = anim.from; // hmm — we swapped; swap back
      // Actually: swap from/to back
      const a = grid[anim.from.r][anim.from.c];
      const b = grid[anim.to.r][anim.to.c];
      grid[anim.from.r][anim.from.c] = b;
      grid[anim.to.r][anim.to.c] = a;
      grid[anim.from.r][anim.from.c].r = anim.from.r; grid[anim.from.r][anim.from.c].c = anim.from.c;
      grid[anim.to.r][anim.to.c].r = anim.to.r; grid[anim.to.r][anim.to.c].c = anim.to.c;
      anim = { phase: 'idle', t: 0 };
      C.audio.play('click');
      return;
    }
    moves -= 1;
    updateHud();
    chain = 0;
    anim = { phase: 'clearing', t: 0 };
  }

  function cascadeClear() {
    // called from update when anim.phase === 'clearing'
    const popped = popMatches();
    if (popped === 0) {
      anim = { phase: 'idle', t: 0 };
      selected = null; drag = null;
      if (score >= target) {
        endLevel(true);
      } else if (moves <= 0) {
        endLevel(false);
      }
      return;
    }
    anim = { phase: 'falling', t: 0 };
  }

  function endLevel(won) {
    state.mode = won ? 'level-complete' : 'gameover';
    const overlay = document.getElementById(won ? 'overlay-level' : 'overlay-over');
    if (won) {
      const bonus = (moves * 100);
      score += bonus;
      setText('lv-score', String(score));
      setText('lv-moves', String(moves));
      setText('lv-bonus', '+' + bonus);
      C.audio.play('win');
      C.toast(toastEl, '🎉 Màn ' + level + ' hoàn thành!');
      // chibi celebrate particles
      const R = boardRectFor();
      C.burst(particles, { x: R.x + R.size / 2, y: R.y + R.size / 2, n: 40, power: 260, colors: ['#ffd25e', '#ff8fab', '#67e8f9', '#a78bfa'], grav: 220, life: 0.9, maxSize: 5, shape: 'star' });
    } else {
      setText('over-score', String(score));
      setText('over-level', String(level));
      C.audio.play('lose');
      C.toast(toastEl, '🍬 Đã hết nước đi!');
    }
    updateHud();
    setTimeout(() => overlay.classList.add('show'), 500);
  }

  function nextLevel() {
    level += 1; score = 0;
    score = level * 50; // carry small streak points
    setup(level);
    hideOverlays();
    state.mode = 'playing';
  }

  function retryLevel() {
    score = 0;
    setup(level);
    hideOverlays();
    state.mode = 'playing';
  }

  function hideOverlays() {
    document.querySelectorAll('.overlay').forEach((o) => o.classList.remove('show'));
  }

  function update(dt) {
    particles = C.updateParticles(particles, dt);
    if (state.mode !== 'playing') return;
    anim.t += dt;
    // popping animation: alpha decreases over time
    for (let r = 0; r < grid.length; r++)
      for (let c = 0; c < grid.length; c++) {
        const cell = grid[r][c];
        if (cell.popping) {
          cell.alpha -= dt * 6;
          cell.scale -= dt * 5;
          if (cell.alpha <= 0) cell.alpha = 0;
        }
        if (cell.falling) {
          cell.fallDelay = (cell.fallDelay || 0) - dt;
          if (cell.fallDelay <= 0) {
            cell.alpha = Math.min(1, cell.alpha + dt * 5);
            cell.falling = 0;
          }
        }
      }
    // chain the phases
    if (anim.phase === 'check' && anim.t >= 0.16) {
      commitAndClear();
      anim.t = 0;
    } else if (anim.phase === 'clearing' && anim.t >= 0.22) {
      cascadeClear();
      anim.t = 0;
    } else if (anim.phase === 'falling' && anim.t >= 0.24) {
      // after fall + refill, run next cascade check
      fallAndRefill();
      anim = { phase: 'falling-settle', t: 0 };
      anim.t = 0;
    } else if (anim.phase === 'falling-settle' && anim.t >= 0.28) {
      anim = { phase: 'idle', t: 0 };
      // trigger next cascade: check if newly-dropped cells make a match
      const matches = findMatches();
      if (matches.length > 0) {
        chain = Math.max(chain, 1);
        anim = { phase: 'clearing', t: 0 };
      }
    }
  }

  function render() {
    ctx.clearRect(0, 0, W, H);
    // backdrop
    C.sky(ctx, W, H, [
      { p: 0, c: '#2d1f5e' },
      { p: 0.48, c: '#4a3179' },
      { p: 0.82, c: '#654a94' },
      { p: 1, c: '#7a5cb0' },
    ]);
    // moon
    ctx.save();
    ctx.shadowColor = 'rgba(255,240,220,.5)'; ctx.shadowBlur = 36;
    const chMoon = ctx.createRadialGradient(W - 170, 105, 8, W - 170, 105, 40);
    chMoon.addColorStop(0, '#fff7e6'); chMoon.addColorStop(1, '#f0dcba');
    ctx.fillStyle = chMoon;
    ctx.beginPath(); ctx.arc(W - 170, 105, 34, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#e5cda6';
    ctx.beginPath(); ctx.arc(W - 185, 96, 6, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(W - 159, 116, 4.5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    // distant sparkles
    C.sparkleField(ctx, SPARKS, W, H, anim.t, 0.8);
    // candy-cone sides
    drawCandyCones();
    // board panel
    const R = boardRectFor();
    ctx.save();
    ctx.shadowColor = 'rgba(20,8,64,.5)';
    ctx.shadowBlur = 30;
    ctx.shadowOffsetY = 8;
    C.rrPath(ctx, R.x - 18, R.y - 18, R.size + 36, R.size + 36, 28);
    const panel = ctx.createLinearGradient(0, R.y, 0, R.y + R.size);
    panel.addColorStop(0, '#ffd8e4');
    panel.addColorStop(1, '#ffb7cc');
    ctx.fillStyle = panel;
    ctx.fill();
    ctx.restore();
    // checkerboard cells
    for (let r = 0; r < grid.length; r++)
      for (let c = 0; c < grid.length; c++) {
        const even = (r + c) % 2 === 0;
        ctx.fillStyle = even ? 'rgba(255,255,255,.5)' : 'rgba(255,255,255,.28)';
        ctx.fillRect(R.x + c * R.cell, R.y + r * R.cell, R.cell, R.cell);
      }
    // render candies (below)
    for (let r = 0; r < grid.length; r++)
      for (let c = 0; c < grid.length; c++) {
        const cell = grid[r][c];
        if (!cell) continue;
        if (cell.alpha <= 0 && !cell.falling) continue;
        const cx = R.x + (c + 0.5) * R.cell;
        const cy = R.y + (r + 0.5) * R.cell;
        const ctxScale = Math.max(0.05, cell.scale);
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, cell.alpha));
        ctx.translate(cx, cy);
        ctx.scale(ctxScale, ctxScale);
        drawCandy(ctx, cell.type, R.cell * 0.36);
        ctx.restore();
      }
    // selected highlight
    if (selected && anim.phase === 'idle') {
      const { r, c } = selected;
      const hx = R.x + c * R.cell, hy = R.y + r * R.cell;
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 3;
      ctx.setLineDash([6, 5]);
      ctx.strokeRect(hx + 3, hy + 3, R.cell - 6, R.cell - 6);
      ctx.setLineDash([]);
    }
    // drag ghost
    if (drag && drag.dy !== 0) {
      const { r, c } = drag;
      const R2 = R;
      const dx = drag.dx, dy = drag.dy;
      const mag = Math.hypot(dx, dy);
      if (mag > 18) {
        const ux = dx / mag, uy = dy / mag;
        const cx = R.x + (c + 0.5) * R.cell + ux * mag;
        const cy = R.y + (r + 0.5) * R.cell + uy * mag;
        const cell = grid[r][c];
        ctx.save();
        ctx.globalAlpha = 0.95;
        ctx.translate(cx, cy);
        drawCandy(ctx, cell.type, R.cell * 0.36);
        ctx.restore();
      }
    }
    drawSidePanel();
    C.drawParticles(ctx, particles);
  }

  function drawSidePanel() {
    const t = performance.now() / 1000;
    const R = boardRectFor();
    const panelX = R.x + R.size + 30, panelY = 96, panelW = W - panelX - 26, panelH = H - 130;
    // panel
    ctx.save();
    ctx.shadowColor = 'rgba(20,8,64,.35)'; ctx.shadowBlur = 24; ctx.shadowOffsetY = 8;
    C.rrPath(ctx, panelX, panelY, panelW, panelH, 26);
    const panel = ctx.createLinearGradient(0, panelY, 0, panelY + panelH);
    panel.addColorStop(0, 'rgba(255,255,255,.42)'); panel.addColorStop(1, 'rgba(255,255,255,.2)');
    ctx.fillStyle = panel; ctx.fill();
    ctx.restore();
    // chibi celebrator (pose changes with chain)
    const pose = chain > 0 ? 'jump' : 'idle';
    C.aura(ctx, panelX + panelW / 2, panelY + panelH * 0.34, 52, '#ffd25e');
    C.chibi(ctx, panelX + panelW / 2, panelY + panelH * 0.36, 1.55, {
      hair: '#fff0f8', hairShade: '#e8c9e0', eye: '#3d7bed', hoodie: '#ff6e8e', hoodieDark: '#e0486a',
      hoodieHi: '#ffa2b6', scarf: '#e0486a', pants: '#333c58', boot: '#5c4a86', bootSole: '#efe6ff',
      accessory: 'bow', pose: pose, frame: t * (chain > 0 ? 6 : 2), blush: true,
    });
    // progress bar
    const barY = panelY + panelH - 74;
    C.rrPath(ctx, panelX + 22, barY, panelW - 44, 22, 12);
    ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.fill();
    const prog = Math.min(1, score / target);
    if (prog > 0) {
      C.rrPath(ctx, panelX + 22, barY, (panelW - 44) * prog, 22, 12);
      const fill = ctx.createLinearGradient(panelX + 22, 0, panelX + 22 + (panelW - 44) * prog, 0);
      fill.addColorStop(0, '#6ce0a0'); fill.addColorStop(1, '#ffd25e');
      ctx.fillStyle = fill; ctx.fill();
    }
    ctx.fillStyle = '#fff'; ctx.font = '800 13px Trebuchet MS, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(`${score} / ${target}`, panelX + panelW / 2, barY + 16);
    ctx.font = '800 11px Trebuchet MS, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,.85)';
    ctx.fillText(`Màn ${level} · còn ${moves} NC`, panelX + panelW / 2, barY + 42);
  }

  function drawCandy(ctx, type, r) {
    if (type === 'red') C.candy(ctx, 0, 0, r, TYPE_COLORS.red, 'pill');
    else if (type === 'blue') C.candy(ctx, 0, 0, r, TYPE_COLORS.blue, 'round');
    else if (type === 'yellow') C.candy(ctx, 0, 0, r, TYPE_COLORS.yellow, 'swirl');
    else if (type === 'green') C.candy(ctx, 0, 0, r, TYPE_COLORS.green, 'heart');
    else if (type === 'purple') { C.star(ctx, 0, 0, r, TYPE_COLORS.purple); }
    else if (type === 'orange') C.candy(ctx, 0, 0, r, TYPE_COLORS.orange, 'capsule');
  }

  function drawCandyCones() {
    // decorative candies in the corners
    const t = performance.now() / 1000;
    ctx.save();
    ctx.globalAlpha = 0.85;
    C.sparkle(ctx, 54 + Math.sin(t) * 6, 142, 10, '#fff6b8');
    C.sparkle(ctx, W - 54 + Math.cos(t * 1.2) * 6, 150, 10, '#ffd8e4');
    C.sparkle(ctx, 52, H - 22, 9, '#c5f4ff');
    C.sparkle(ctx, W - 52, H - 20, 9, '#fff6b8');
    ctx.restore();
  }

  const SPARKS = Array.from({ length: 50 }, () => ({
    x: Math.random(), y: Math.random() * 0.55, s: 3 + Math.random() * 6,
    phase: Math.random() * 6.28, color: Math.random() < 0.5 ? '#ffffff' : '#ffd8ec',
  }));

  function cellFromEvent(e) {
    const R = boardRectFor();
    const rect = canvas.getBoundingClientRect();
    const sx = (e.clientX - rect.left) * (W / rect.width);
    const sy = (e.clientY - rect.top) * (H / rect.height);
    if (sx < R.x || sx > R.x + R.size || sy < R.y || sy > R.y + R.size) return null;
    const c = Math.floor((sx - R.x) / R.cell);
    const r = Math.floor((sy - R.y) / R.cell);
    return { r, c };
  }

  function handlePointerDown(e) {
    if (state.mode !== 'playing' || anim.phase !== 'idle') return;
    e.preventDefault();
    const cell = cellFromEvent(e);
    if (!cell) return;
    selected = cell;
    drag = { r: cell.r, c: cell.c, dx: 0, dy: 0, startX: e.clientX, startY: e.clientY };
  }

  function handlePointerMove(e) {
    if (!drag) return;
    e.preventDefault();
    const rect = canvas.getBoundingClientRect();
    const dx = (e.clientX - drag.startX) * (W / rect.width);
    const dy = (e.clientY - drag.startY) * (H / rect.height);
    drag.dx = dx; drag.dy = dy;
    // start swap when dragged past threshold toward a neighbor
    const R = boardRectFor();
    const mag = Math.hypot(dx, dy);
    if (mag > R.cell * 0.45) {
      const ux = dx / mag, uy = dy / mag;
      const dr = Math.abs(uy) > Math.abs(ux) ? (uy > 0 ? 1 : -1) : 0;
      const dc = Math.abs(ux) >= Math.abs(uy) ? (ux > 0 ? 1 : -1) : 0;
      const nr = drag.r + dr, nc = drag.c + dc;
      const fr = drag.r, fc = drag.c;
      drag = null;
      if (nr >= 0 && nr < grid.length && nc >= 0 && nc < grid.length) {
        doSwap(fr, fc, nr, nc);
        selected = null;
      }
    }
  }

  function handlePointerUp() {
    if (!drag) return;
    drag = null;
    // tapping a cell selects it; tap an adjacent cell to swap
    if (selected) {
      if (selectedCellSwapCandidate()) {
        // two taps — keep second selection logic simple: deselect
      }
      selected = null;
    }
  }

  function cellAt(r, c) { return grid[r] && grid[r][c] ? grid[r][c] : null; }

  // two-click swap support (tap A then tap adjacent B)
  let firstTap = null;
  function handleTap(e) {
    if (state.mode !== 'playing' || anim.phase !== 'idle') return;
    const cell = cellFromEvent(e);
    if (!cell) return;
    if (firstTap && Math.abs(firstTap.r - cell.r) + Math.abs(firstTap.c - cell.c) === 1) {
      doSwap(firstTap.r, firstTap.c, cell.r, cell.c);
      firstTap = null; selected = null;
    } else {
      firstTap = cell;
      selected = cell;
    }
  }

  function init() {
    canvas = document.getElementById('game');
    ctx = canvas.getContext('2d');
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

    canvas.addEventListener('pointerdown', (e) => {
      const cell = cellFromEvent(e);
      if (!cell) return;
      // try immediate tap-swap
      if (firstTap && Math.abs(firstTap.r - cell.r) + Math.abs(firstTap.c - cell.c) === 1) {
        doSwap(firstTap.r, firstTap.c, cell.r, cell.c);
        firstTap = null; selected = null;
        return;
      }
      handlePointerDown(e);
    });
    canvas.addEventListener('pointermove', handlePointerMove);
    canvas.addEventListener('pointerup', handlePointerUp);
    canvas.addEventListener('pointercancel', handlePointerUp);

    document.getElementById('btn-start').addEventListener('click', () => { resetGame(); startGame(); });
    document.getElementById('btn-next').addEventListener('click', () => { nextLevel(); });
    document.getElementById('btn-retry').addEventListener('click', () => { retryLevel(); });
    document.getElementById('btn-resume').addEventListener('click', () => { resume(); });
    document.getElementById('btn-pause').addEventListener('click', () => { togglePause(); });
    document.getElementById('btn-mute').addEventListener('click', () => {
      muted = !muted;
      C.audio.setMuted(muted);
      setText('btn-mute', muted ? '🔇' : '🔊');
    });
    document.getElementById('btn-how').addEventListener('click', () => document.getElementById('help').classList.toggle('show'));
    document.getElementById('help').addEventListener('click', (e) => { if (e.target.id === 'help') e.target.classList.remove('show'); });
    window.addEventListener('keydown', (e) => {
      const k = e.key.toLowerCase();
      if (k === ' ' || k === 'enter') {
        e.preventDefault();
        if (state.mode === 'title') startGame();
        else if (state.mode === 'level-complete') nextLevel();
        else if (state.mode === 'gameover') retryLevel();
      } else if (k === 'p' || k === 'escape') togglePause();
      else if (k === 'm') { muted = !muted; C.audio.setMuted(muted); setText('btn-mute', muted ? '🔇' : '🔊'); }
    });

    // init with a demo board behind the title
    setup(3); score = 0;
    state.mode = 'title';
    requestAnimationFrame(loop);
  }

  function resetGame() {
    level = 1; score = 0;
    setup(level);
  }

  function startGame() {
    C.audio.ensure();
    if (state.mode === 'title') {
      score = 0;
      setup(level);
    }
    state.mode = 'playing';
    hideOverlays();
    document.body.classList.add('in-game');
    updateHud();
  }

  function resume() {
    state.mode = 'playing';
    document.getElementById('overlay-pause').classList.remove('show');
  }

  function pause() {
    if (state.mode !== 'playing') return;
    state.mode = 'paused';
    document.getElementById('overlay-pause').classList.add('show');
  }

  function togglePause() {
    if (state.mode === 'playing') pause();
    else if (state.mode === 'paused') resume();
  }

  let last = 0;
  function loop(ts) {
    if (!last) last = ts;
    let dt = (ts - last) / 1000;
    last = ts;
    if (dt > 0.1) dt = 0.1;
    update(dt);
    render();
    requestAnimationFrame(loop);
  }

  // canvas resize handling
  function resize() {
    const rect = canvas.parentElement.getBoundingClientRect();
    canvas.width = Math.round(rect.width * DPR);
    canvas.height = Math.round(rect.width * (H / W) * DPR);
    canvas.style.height = (rect.width * (H / W)) + 'px';
    const dpr2 = canvas.width / W;
    ctx.setTransform(dpr2, 0, 0, dpr2, 0, 0);
  }

  window.addEventListener('resize', resize);

  // test/tooling hook
  window.CUTE._debugCandy = function () {
    return {
      mode: state.mode,
      grid: grid.map(function (row) { return row.map(function (cell) { return cell.type; }); }),
      selected: selected ? { r: selected.r, c: selected.c } : null,
      score: score, target: target, moves: moves, level: level, chain: chain,
    };
  };

  function boot() {
    setupCanvas();
  }
  function setupCanvas() {
    canvas = document.getElementById('game');
    ctx = canvas.getContext('2d');
    resize();
    init();
  }

  document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', setupCanvas) : setupCanvas();
})();
