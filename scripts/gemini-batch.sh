#!/usr/bin/env bash
set -euo pipefail

cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.."

CDP_URL="http://127.0.0.1:9222"

has_gemini_tab() {
  { curl -fsS "${CDP_URL}/json/list" 2>/dev/null || true; } | node -e '
    const fs = require("fs");
    const list = JSON.parse(fs.readFileSync(0, "utf8").trim() || "[]");
    const found = list.some(
      (t) => t.type === "page" && typeof t.url === "string" && t.url.startsWith("https://gemini.google.com")
    );
    process.exit(found ? 0 : 1);
  '
}

if ! curl -fsS "${CDP_URL}/json/version" >/dev/null 2>&1; then
  npm run chrome:gemini --prefix tools/effect-images
  for _ in $(seq 1 30); do
    if curl -fsS "${CDP_URL}/json/version" >/dev/null 2>&1; then
      break
    fi
    sleep 0.5
  done
elif ! has_gemini_tab; then
  curl -fsS -X PUT "${CDP_URL}/json/new?https://gemini.google.com/app" >/dev/null
fi

# Gemini 탭이 없으면 일괄 실행이 첫 번째 열린 탭(ChatGPT일 수 있음)을 가로채므로 탭이 나타날 때까지 기다린다.
gemini_ready=0
for _ in $(seq 1 30); do
  if has_gemini_tab; then
    gemini_ready=1
    break
  fi
  sleep 0.5
done
if [ "${gemini_ready}" -ne 1 ]; then
  echo "Gemini 탭을 찾지 못했습니다. 디버깅 Chrome에서 Gemini 탭을 확인하세요." >&2
  exit 1
fi

npm run gemini --prefix tools/effect-images -- --cdp "${CDP_URL}" --no-new-chat --update-manifest --timeout 300 --max-restarts 3 "$@"
