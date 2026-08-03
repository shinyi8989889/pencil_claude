#!/usr/bin/env bash
# 冪等的 E2E 測試環境準備：Chromium headed 執行所需的系統相依函式庫 + CJK 字型。
# 全部安裝到使用者家目錄（~/.cache、~/.local/share/fonts），不動系統層級、不需 sudo。
set -euo pipefail

LIBS_DIR="$HOME/.cache/claude-e2e-chromium-libs"
LIB_MARKER="$LIBS_DIR/usr/lib/x86_64-linux-gnu/libnspr4.so"

if [ -f "$LIB_MARKER" ]; then
  echo "[setup-env] Chromium 相依函式庫已存在，略過下載：$LIBS_DIR"
else
  echo "[setup-env] 下載 Chromium headed 執行所需的系統函式庫..."
  TMP_DEB_DIR="$(mktemp -d)"
  (
    cd "$TMP_DEB_DIR"
    apt-get download \
      libnspr4 libnss3 libatk1.0-0t64 libatk-bridge2.0-0t64 libcups2t64 \
      libatspi2.0-0t64 libxcomposite1 libxdamage1 libxfixes3 libxrandr2 \
      libgbm1 libpango-1.0-0 libcairo2 libasound2t64
    mkdir -p "$LIBS_DIR"
    for f in *.deb; do
      dpkg-deb -x "$f" "$LIBS_DIR"
    done
  )
  rm -rf "$TMP_DEB_DIR"
  echo "[setup-env] 完成，已安裝至 $LIBS_DIR"
fi

FONT_MATCH_COUNT="$(fc-list | grep -ci "wqy" || true)"
if [ "$FONT_MATCH_COUNT" -gt 0 ]; then
  echo "[setup-env] 中文字型（文泉驛）已安裝，略過"
else
  echo "[setup-env] 下載並安裝中文字型（文泉驛正黑）..."
  TMP_FONT_DIR="$(mktemp -d)"
  (
    cd "$TMP_FONT_DIR"
    apt-get download fonts-wqy-zenhei
    mkdir -p extracted
    dpkg-deb -x fonts-wqy-zenhei_*.deb extracted
    mkdir -p "$HOME/.local/share/fonts"
    cp extracted/usr/share/fonts/truetype/wqy/*.ttc "$HOME/.local/share/fonts/"
  )
  rm -rf "$TMP_FONT_DIR"
  fc-cache -f "$HOME/.local/share/fonts" >/dev/null
  echo "[setup-env] 字型安裝完成"
fi

echo "[setup-env] 環境準備就緒"
echo "LIBS_DIR=$LIBS_DIR"
