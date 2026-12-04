#!/usr/bin/env bash
set -e
set -m

cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.."

PORT=8080 MONGODB_URI= npm run watch --prefix backend &
backend_pid=$!

stop_backend() {
  kill -TERM -- "-$backend_pid" 2>/dev/null || true
  wait "$backend_pid" 2>/dev/null || true
}

trap stop_backend EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

# Live reload would drop a run mid-fight; the game reloads after death instead
# (updates.js), and Lab polls for new builds itself.
PORT=3000 WDS_SOCKET_PATH=/live-reload-off NODE_OPTIONS="${NODE_OPTIONS:+$NODE_OPTIONS }--openssl-legacy-provider" npm start --prefix frontend
