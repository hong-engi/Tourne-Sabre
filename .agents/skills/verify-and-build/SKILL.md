---
name: verify-and-build
description: >-
  Use this skill when running the full test suite, checking the production
  build, or verifying backend/frontend changes before finishing.
---

# Verify & Build Workflow

Run all commands from the repository root (`/Users/stonegi/git/tourne-sabre`).

## 1. Automated Tests

1. **Frontend (Jest + React Testing Library)**:
   ```sh
   CI=true npm test --prefix frontend -- --watchAll=false
   ```
   - Ensure input tests cover physical `KeyboardEvent.code` values with Korean characters when touching input handling.
2. **Backend (Node.js test runner)**:
   ```sh
   npm test --prefix backend
   ```
   - `backend/src/game/multiplayer.test.js` binds and connects to a local Socket.IO test server (`127.0.0.1:0`). If loopback socket connections fail inside a sandbox, re-run outside the sandbox.

## 2. Production Build

Only when the change could break the production bundle (shared CommonJS modules, build config, dependencies) or the user asks for a build:

```sh
NODE_OPTIONS=--openssl-legacy-provider npm run build --prefix frontend
```

## 3. Server & Manual Gameplay Checks

- If running `npm run watch --prefix backend` (`src/supervisor.js`), remember it restarts only once `GET /map/player` is empty (a restart wipes active players).
- Before starting the backend, ensure MongoDB uses a disposable local configuration (startup clears player/item collections and seeds items).
- For gameplay changes, verify movement, combat, and disconnect cleanup manually and record the results.
