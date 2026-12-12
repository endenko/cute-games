# 🎀 Cute Games — 5–6 Trò Chơi Dễ Thương

9 trò chơi cute, candy-crush-style, được xây dựng **từ đầu** (JavaScript thuần, Canvas 2D, không framework).
Mỗi trò chơi có: đồ họa pixel/cute tự vẽ, level ngẫu nhiên, HUD, hiệu ứng particle, nhạc nền và màn hình chờ.

## 🕹️ Game List

| # | Trò chơi | Genre | Cơ chế | Level ngẫu nhiên |
|---|-----------|-------|--------|-----------------|
| 1 | **🍬 Candy Hop** | Match-3 | Swap & match + cascade | Level ↑ → target/moves/types ↑ |
| 2 | **🐰 Bunny Flap** | Endless Flyer | Flappy-style giữa cổng trụ | Mỗi cổng ngẫu nhiên theo seed |
| 3 | **🍉 Fruit Garden** | Catcher | Lướt giỏ hứng trái ngọt | Spawn rate/speed tăng theo màn |
| 4 | **🍬 Memory Match** | Tile Match | Lật cặp kẹo — hết cặp trước số lượt | Lưới 6→12 cặp theo màn |
| 5 | **🫧 Bubble Pop** | Tap Pop | Click bong bóng — né Bom | Spawn rate/interval tăng theo màn |
| 6 | **🎵 Sweet Beat** | Rhythm Timing | Chạm sát vòng nhịp — PERFECT/GOOD/HIT | Period/tốc độ tăng theo màn |
| 7 | **🐍 Cute Snake** | Arcade | Rắn cầu vồng ăn snack — combo | Mỗi 5 món ăn → speed ↑ |
| 8 | **🐱 Cute Runner** | Endless Runner | Mèo bé nhảy qua chướng ngại | Mỗi 8 chướng ngại → speed ↑ |
| 9 | **🏓 Cute Pong** | Arcade Paddle | Bóng phản lực + AI đối thủ | Mỗi 3 điểm AI nhanh hơn |

## 📁 Cấu trúc

```
lib/                — shared: util, audio (WebAudio), art (cute kit), game framework
candy-hop/          — index.html + style.css + game.js   (match-3)
bunny-flap/         — endless flyer với seamless tower spawner
fruit-garden/       — catcher với weighted fruit types
memory-match/       — candy memory grid
bubble-pop/         — tap-pop sweet bubbles
sweet-beat/         — rhythm timing game
cute-snake/         — rainbow snake arcade
cute-runner/        — cute cat jump over obstacles
cute-pong/          — cute paddle vs AI
docs/LEARNINGS.md   — ghi chép học được từ GitHub / các game nổi tiếng
```

## 🖼️ Cách chạy

Mở thẳng `index.html` của từng game (hoặc host static). Không cần build, không cần npm install, không có backend.

## 🎨 Đồ họa (hand-drawn)

Tất cả sprite được vẽ thủ công bằng canvas (không dùng AI-generated placeholder):
- `lib/art.js` — candy shapes (pill, heart, swirl, round), fruit, heart, sparkle, fluff cloud, chibi character
- Mỗi game có riêng background/decor gradient + sparkles + parallax

## 📋 Quy tắc

- Không dùng React/Vue/external assets — tất cả hand-coded canvas để giữ hiệu ứng đồ họa nhanh và cute.
- Mỗi game có debug hook `window.CUTE._debug*()` để test headless.
- Mỗi màn level được generate ngẫu nhiên (`C.rng(seed)` — seeded); độ khó tăng dần.

---

**Mục tiêu chất lượng:** từ Plants vs Zombies trở lên — nhưng giữ cho dễ chơi (cute aesthetic).
