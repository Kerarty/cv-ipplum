#!/bin/bash
# Скриншоты страницы на разных ширинах через headless Edge/Chrome.
# Запуск: bash scripts/shots.sh [tag]
set -u
cd "$(dirname "$0")/.."

EDGE="C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe"
[ -f "$EDGE" ] || EDGE="C:/Program Files/Google/Chrome/Application/chrome.exe"

TAG="${1:-}"
OUT="shots"
mkdir -p "$OUT"

PAGE="file:///D:/study/CV/IPPLM/index.html"
PROFILE="$TEMP/edge-shots-$$"

shot() {
  local w=$1 h=$2 name=$3 extra=${4:-}
  local file="$OUT/${name}${TAG:+_$TAG}.png"
  "$EDGE" --headless=new --disable-gpu --hide-scrollbars \
    --user-data-dir="$PROFILE-$name" \
    --window-size="$w,$h" \
    --virtual-time-budget=8000 \
    $extra \
    --screenshot="$(pwd -W)/$file" \
    "$PAGE" 2>/dev/null
  if [ -f "$file" ]; then
    echo "  $file  $(stat -c%s "$file" | awk '{printf "%.0f КБ", $1/1024}')"
  else
    echo "  ОШИБКА: $file"
  fi
}

echo "Скриншоты ${TAG:-all}:"
shot 1440 900   "1440"
shot 390  844   "390"
shot 768  1024  "768"
shot 1024 768   "1024"

# Полная страница (высокое окно)
shot 1440 4200  "1440-full"

rm -rf "$PROFILE"-* 2>/dev/null
echo "Готово."
