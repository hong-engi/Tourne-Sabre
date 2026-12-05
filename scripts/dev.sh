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

# Live reload would drop a run mid-fight or a Lab edit; a badge offers the new
# build instead and ⌘R loads it (updates.js).
# WDS_SOCKET_PATH would move the dev server's socket along with the client's, so
# point only the client at a closed port instead.
PORT=3000 WDS_SOCKET_PORT=1 NODE_OPTIONS="${NODE_OPTIONS:+$NODE_OPTIONS }--openssl-legacy-provider" npm start --prefix frontend
