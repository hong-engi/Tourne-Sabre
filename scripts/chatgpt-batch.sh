#!/usr/bin/env bash
set -euo pipefail

cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.."

CDP_URL="http://127.0.0.1:9222"

has_chatgpt_tab() {
  curl -fsS "${CDP_URL}/json/list" 2>/dev/null | node -e '
    const fs = require("fs");
    const list = JSON.parse(fs.readFileSync(0, "utf8"));
    const found = list.some(
      (t) => t.type === "page" && typeof t.url === "string" && t.url.startsWith("https://chatgpt.com")
    );
    process.exit(found ? 0 : 1);
  '
}

if ! curl -fsS "${CDP_URL}/json/version" >/dev/null 2>&1; then
  npm run chrome --prefix tools/effect-images
  for _ in $(seq 1 30); do
    if curl -fsS "${CDP_URL}/json/version" >/dev/null 2>&1; then
      break
    fi
    sleep 0.5
  done
elif ! has_chatgpt_tab; then
  curl -fsS -X PUT "${CDP_URL}/json/new?https://chatgpt.com/" >/dev/null
fi
npm run chatgpt --prefix tools/effect-images -- --cdp "${CDP_URL}" --update-manifest "$@"
