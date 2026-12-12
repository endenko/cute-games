#!/bin/bash
# Đẩy cả bộ 6 game lên GitHub như một repo chung (cute-games).
# Yêu cầu: gh CLI đã đăng nhập (`gh auth login`) hoặc tạo repo rồi tự thêm remote.
set -e
cd "$(dirname "$0")"

REPO="cute-games"

if command -v gh >/dev/null 2>&1 && gh auth status >/dev/null 2>&1; then
  gh repo create "$REPO" --public --source . --push \
    --description "🎀 Candy-crush-style cute games (match-3, flappy, catcher, memory, tap-pop, rhythm)" \
    || echo "⚠️  Bỏ qua (repo có thể đã tồn tại)"
else
  echo "⚠️  Không có gh CLI / chưa đăng nhập gh."
  echo "👉 LƯU Ý: push thủ công bằng cách:"
  echo "   1. Tạo repo '$REPO' trên GitHub (public)."
  echo "   2. git remote add origin <URL>"
  echo "   3. git branch -M main && git push -u origin main"
  exit 1
fi
