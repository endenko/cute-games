# Game-Making Learnings (from GitHub + industry sources) — 2026-12-12

Read & saved from:
- mario-style-platformer / chibi32-lib / Piskel / Aseprite / perfectpixel-studio / pixel-studio repos (pixel-art pipelines)
- drewkeriazes/SnowboardAnywhere issue #367 (game-like client architecture)
- katsudev22/state-machine-pattern & adamfk/game-fsm-examples (game states)
- Game Programming Patterns (Nystrom) — Game Loop, State, Observer, Object pool, Component
- "Game Design Patterns in Endless Mobile Minigames" (diva-portal) — Endless mode + Random level generation + Progressive difficulty
- r/gamedesign — infinite runner chunk generation with fair limits
- the-pixel.art — pixel character design (silhouette-first, 1.5-2 head proportions, 2-3 shades per material, one signature detail, negative space, exaggerate)
- magma.com chibi — 1.5-2 heads tall, eyes wide apart low on face, tiny mouth, skip nose, round head + small body, thick lines flat colors
- CLIP STUDIO TIPS — chibi drawing: simple hair, strong signature, color harmony, desaturated milky low-saturation colors

## Key takeaways (what we apply)
1. **Game loop**: input → update → render, fixed timestep (accumulator) for physics; render interpolation; sim separate from view.
2. **State machine**: title → playing → paused → gameover/win as explicit states with enter/exit; not boolean spaghetti.
3. **Endless/casual design**: random level chunks from a small set; difficulty ramps with distance/score; "the same player gets similar scores run after run" (randomness sets the course, rules set the difficulty).
4. **Fairness limits**: random obstacles/gaps always clearable; minimum distance between spawns; speed/difficulty change on schedule, not random.
5. **Particle/pool discipline**: object pool for particles/spawns, no per-frame allocation in hot paths.
6. **Pixel character design**: silhouette first; 2-3 shade materials; one signature detail with strongest contrast; negative space; exaggerate big head / stubby body.
7. **Chibi proportion recipe (1.5-2 heads tall)**: big round head, eyes low and wide, tiny mouth, skip nose, simple hair blob, bright desaturated flat colors, white fur/scarf accents, a single signature accessory (bow/hat).
8. **Audio**: short synth SFX (jump/coin/boing), tiny arpeggio for win; no music complexity.
9. **HUD**: score, lives, best score (localStorage); toasts; combos/multipliers reward near-misses.

## Bunny-Flap (endless flyer) — 2026-12-12
- Tower spawner: `rightmost < W + 40` trigger, spawn at `rightmost + 470 + R()*170` — keeps ~3 towers in view without overlap explosion. First attempt spawned from W+40 every frame and stacked 19 towers.
- Invulnerability grace: on hit → `invuln = 1.6s`, bunny flashes, towers are skipped during invuln (but passing-score detection is NOT skipped). Without grace/gate, repeated per-frame hits drain all hearts in 3 frames.
- Ground-hit: mark `grounded = true` after loseLife; reset when airborne. Otherwise every frame costs 1 heart (frame-loop drain).
- Debug hook pattern: `window.CUTE._debugBunny()` returns `{ mode, y, vy, score, best, hearts, towers, distance, towerInfo, speed }` so headless tests can simulate smart-flapping and assert score/lives.
- Autopilot: flap when below the predicted gap center and falling (`d.y > target - 6 && d.vy > -260`) — reliable but needs many iterations; a blind flap-on-interval test scored 0.
- Test scripts live in /tmp (`bunny_play2.mjs`, `bunny_state.mjs`) — keep them separate from the game source.

## Fruit-Garden (catcher) — 2026-12-12
- Canvas aspect: shared frame has aspect-ratio 16/10 → use W=960, H=600, not 900x640 — mismatched ratio clips the basket at the bottom edge (fixed).
- Catcher loop: `spawnTimer` scaled by level; fruits land at BASKET_Y; catch if overlap window around basket top.
- Miss streak: catch a fruit → missed=0; ≥2 missed → lose a heart. Bombs: 0 points, lose a heart AND screen shake + toast.
- Bank of 6 fruit types with point values 1–5 + bomb; weighting weights higher-value fruits lower so they're rare.
- Toast API in lib: `CUTE.toast(el, msg, ms)` — element first. Error "Cannot create property 'textContent' on string" when called as C.toast('msg').
- Autopilot: pointer-drag toward nearest falling non-bomb fruit; score 27 in 13s with 3 live hearts.
- Debug hook: `window.CUTE._debugCatch()` exposes fruit positions; needed by headless tests.

## Memory-Match — 2026-12-12
- Level config: pairs = 6+min(6,n-1) (L1:6 pairs/4x2, L7+:12 pairs/6x4); moves = pairs*3 + 8; grid arranged by pair count.
- State: idle → picking → compare → resolve. Both flips happen BEFORE moves decrement; decrement once on the second pick.
- On match: both tiles flip-state 'matched' (aura in render), pop=1 scale animation, +120 + combo-ish bonus, burst on both tiles.
- Mismatch: wobble=1 on both, missFlash red overlay (missFlash decays), flip back after 250ms.
- Click detection: canvas rect → canvas coords → grid lookup by (col,row); ignore clicks on back-state tiles only.
- Debug hook: `window.CUTE._debugMM()` exposes {mode, level, score, moves, pairsLeft, tiles[{pair,state}]}.
- Headless test: autopilot computes tile rects from shared game.js geometry (pad=60, size=min(960-120,600-104)=496) and clicks matching backs — verified 810 points, 3 stars, mode 'complete'.

## Bubble-Pop — 2026-12-12
- Bubbles spawn at y = H+30 (off-screen), rise with vy = -(55..125) * (1+lvl*0.12), drift sideways with clamping.
- Lifetime = type-life scaled by level (max 0.4s visible min); expiry = heart loss + combo reset.
- Bomb: dark bubble with shine + exclamation; click = heart loss + shake + dark burst.
- hit test smallest-first on canvas coords; on hit → pop animation burst (scale-down not needed, particles suffice).
- Fade-in: alpha ramp over first 55px near bottom edge; bumped maxBubbles to 5+lvl (max 13) and spawn interval to 0.78s down for denser engagement.
- Autopilot test (point clicks via _debugBubble): ~89 pops, 254 score, combo 24, level 7, 3 hearts intact.

## Beat-Catch / Sweet Beat — 2026-12-12 (planned)
- Targeting: pulsing candy center + expanding/shrinking ring that must align with a tolerance window; tap to score.
- Input: canvas pointerdown + Space/Enter.
- 100ms window → Perfect/Good/Miss; combo increases bonus points.
- See LEARNINGS.md 'rhythm timing game' template for details.

## Sweet-Beat — 2026-12-12
- Target ring at TARGET_R=116px, expanding ring from 0 to TARGET_R*1.9; on tap classify by |ringR - TARGET_R|:
  - PERFECT ≤ 15px → 30 pts × multiplier
  - GOOD ≤ 30px → 20 pts
  - HIT ≤ 46px → 12 pts
  - else MISS (miss also when ringT ≥ 0.95 — ring reaches end of window)
- Combo increments on every hit (Perfect/Good/Hit); multiplier = 1 + min(combo-1, 12) * 0.12.
- 3 hearts; miss = heart loss + combo reset + shake.
- Result text fade-in/fade-out + burst particles at center.
- Level: +1 every 60 pts (60 * (level-1)); period shrinks to 0.95s minimum.
- Debug hook: `window.CUTE._debugBeat()` exposes {mode, score, best, lives, level, combo, ringT, period}.
- Autopilot test (point clicks when err ≤ 15): 528 score at combo ×11, level 9, 3 hearts intact.

## Cute-Snake — 2026-12-12
- Grid: 30x18 cells, cell 32px, canvas 960x600. Board panel with checkered inner area + vignette.
- Snake = head+segments, hsl-hue-based rainbow palette, tail wag via sin(t*5 - i*0.6).
- Food: apple/strawberry/star/heart/bomb weighted. Apple +10 / straw/star +20/30 / heart +1 heart (max 3) / bomb −1 heart.
- Combo multiplier ×1.15 per streak on non-heart foods.
- Speed: stepMs 165px→84px floor; each 5 foods → +1 level and stepMs *= 0.9.
- loseLife: reset snake to center, preserve score/combo, +1 lost heart. Game over at 0 hearts.
- Autopilot test: direction sampling + body/wall avoidance via _debugSnake body. Verified score 60, 1 heart lost.
- Swipe input + arrow keys; touch drag for directional changes.

## Cute-Runner — 2026-12-12
- Cat physics: gravity 1900px/s gravity, JUMP_FORCE -760, grounded check at GROUND-26; jump only when grounded.
- Obstacle types weighted random; spawning with interval = max(0.5, 1.15 - (lvl-1)*0.07) * 0.8..1.2s.
- Collision: attack rect vs obstacle rect (with small padding); on hit → heart loss + invuln 1.4s + break; passed check o.x + o.w < cat.x - 20 → score+1.
- Level up every 8 passed obstacles; speed = 260 + min(280, (lvl-1)*34).
- Intro line-particles for speed lines at level >= 4 (drawn with shape='line'; needs grav:0).
- Cat sprite: chibi with blush, golden eyes, run feet animation.
- Autopilot test (predict jump on grounded + upcoming obstacle within window): score 7, hearts 3 intact.

## cute-runner lib/game.js — FIXED (particle burst API)
- lib/game.js burst() used to expect (parts, x, y, opts) — games called burst(parts, {x, y, ...}).
- Replaced with options-first dispatcher that also supports legacy position-first form. All games' C.burst now actually emits visible particles.
- Added shape='line' rendering to drawParticles.

## Cute-Pong — 2026-12-12
- Ball: candy ball with trail (6 iterations of fading trail along velocity), shine, candy-stripe rotation by ball.spin.
- Paddles: gradient + shine, AI top (indigo/purple) vs player bottom (pink).
- Serve: spawnBall() gives ball random x and angle; serveTimer frozen during serve (the killer bug was zeroing velocity in the serve branch — ball stayed frozen).
- AI: slow reaction (speed 130 + level*28), only tracks when ball.vy<0 AND ball.y < 0.55*H (reaction delay), with occasional phase error.
- Hit: both sides invalid angle (impact 0.82 rad max) with angle ±55deg.
- Session score +1 when ball passes AI top; +1 level every 3 points; lives = 3 hearts.
- Debug hook: window.CUTE._debugPong() exposes { mode, score, best, hearts, level, combo, ball, player, ai } + _debugPongSet(x) for smooth tracking in tests.
- Fixed: lib/game.js burst() in options-first form broke all existing games' particle emission; replaced with dispatcher supporting both forms. Toast API: CUTE.toast(el, msg, ms).

## Polish pass — 2026-12-12 (upgrade: 9 games to "kỹ càng" quality)
- Goal: games felt flat/boring ("kỳ quá") → each game now gets a consistent kawaii upgrade layer.
- New shared helpers in `lib/art.js` (exported on `CUTE`): `sky(ctx,W,H,stops)` 4-stop gradient, `stars(ctx,list,t)` twinkling starfield, `vignette(ctx,W,H,strength)`, `panel(...)`, `flower(ctx,x,y,s,petal,center)`, `aura(ctx,x,y,r,color)`, `floatingCandies(ctx,list,t)`. NOTE: IIFE must receive the global — `})(typeof window !== 'undefined' ? window : globalThis);` (the first pass broke at runtime with `Cannot read properties of undefined (reading 'CUTE')`).
- `t` must be initialized in every game (was `undefined` in memory-match/sweet-beat/bunny-flap/bubble-pop at title → `NaN` → `createRadialGradient non-finite` errors). Always init `t = 0` (pattern had `t += dt` with undefined start; only silently no-op'd before because some alpha draws are ignored, but `C.candy` throws).
- cute-runner: full render() rewrite (4-stop sky, glowing gradient moon + craters, sparkle-wands, 2-layer parallax hills, 2-layer cloud shadow/fluff, dashed scrolling path line, tufts + seeded flowers, vignette, shake flash); drawCat() rewritten (anime golden eyes + whiskers + blush + wag-tail + gradient body + pink inner ears + bell + animated feet); drawObstacle() rewritten (rock shine, cactus ridges, toadstool stripes+spots, spikes).
- memory-match: moon + floating side-candy decos; FLOATER_CANDIES list positioned in empty margins, alternating left/right (x = 36 + sin wiggle, W-36 for right column), always `alpha 0.5`.
- bubble-pop: 4-stop sky + moon + corner flowers; vignette via helper.
- sweet-beat: 4-stop sky + moon + aura ring behind center candy + vignette helper.
- fruit-garden: 4-stop sky + gradient moon + vignette helper.
- candy-hop: moon + aura ring behind chibi celebrator in side panel.
- cute-pong: gradient moon + softer aura ring around ball (sin-breathing ring instead of double circle).
- bunny-flap: moon aura ring + gradient moon + foreground flowers/tufts on the ground strip (originally flowers were drawn BEFORE the ground fill and were invisible — redone after ground).
- cute-snake: gradient moon + inner-glow inset panel border + striped body segments with inner dots (polka-dot stripes).
- Sweep `/tmp/sweep.mjs`: all 9 games OK (load + start, 0 errors). cute-runner autopilot: score 7 / hearts 3 / level 1, 0 errors. cute-snake autopilot: score 111 / hearts 3 / level 2 / combo 5, 0 errors. cute-pong AI: score 1 / hearts 1 (AI-only), 0 errors.
