#!/bin/bash
# Сборка PDF из print/resume-a4.html headless-браузером.
# Запуск: bash scripts/make-pdf.sh
set -e
cd "$(dirname "$0")/.."

EDGE="C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe"
[ -f "$EDGE" ] || EDGE="C:/Program Files/Google/Chrome/Application/chrome.exe"
if [ ! -f "$EDGE" ]; then
  echo "Браузер не найден (нужен Edge или Chrome)" >&2
  exit 1
fi

mkdir -p assets
PROFILE="$TEMP/edge-pdf-$$"
OUT="D:\\study\\CV\\IPPLM\\assets\\Yaroslav_Kukar_IPPLUM.pdf"

"$EDGE" --headless=new --disable-gpu \
  --user-data-dir="$PROFILE" \
  --run-all-compositor-stages-before-draw \
  --virtual-time-budget=12000 \
  --no-pdf-header-footer \
  --print-to-pdf="$OUT" \
  "file:///D:/study/CV/IPPLM/print/resume-a4.html" 2>/dev/null

rm -rf "$PROFILE" 2>/dev/null || true

if [ -f assets/Yaroslav_Kukar_IPPLUM.pdf ]; then
  SIZE=$(stat -c%s assets/Yaroslav_Kukar_IPPLUM.pdf)
  echo "PDF собран: assets/Yaroslav_Kukar_IPPLUM.pdf  ($((SIZE/1024)) КБ)"
else
  echo "PDF не создан" >&2
  exit 1
fi
