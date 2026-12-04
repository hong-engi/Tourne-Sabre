# Deployment Guide (Tourne-Sabre)

Tourne-Sabre runs as a single Node.js service (Express API + Socket.IO + static `frontend/build/`) backed by MongoDB.

## Architecture

- **Single-port server (`backend/src/app.js`)**:
  - Listens on `process.env.PORT || 8080` for HTTP (`/map`, `/lab`, `/healthz`), WebSocket (`Socket.IO`), and static assets from `frontend/build/` (when built).
  - `/healthz` returns `{ ok: true, dbReady: boolean }`.
  - When `NODE_ENV=production`, `PUT /lab/notes/:type` returns `403` so public visitors cannot overwrite `ENEMY_NOTES.json`.
- **Automatic client origin (`frontend/src/apiConfig.js`)**:
  - Uses `REACT_APP_API_URL` if set.
  - On local dev/preview ports (`:3000`, `:3001`), connects to `:8080` on the same hostname.
  - On unified single-port deploys (Render, Fly.io, or `http://localhost:8080`), uses `window.location.origin` for both REST and Socket.IO.
- **Live State & Transport (`backend/src/db/`, `backend/src/app.js`)**:
  - Live player and item state runs in server memory (`playerdb`/`itemdb`) with zero per-tick database round-trips; startup seeds 1,000 arena items immediately.
  - Real-time sync (arena snapshots, player movement, attacks, spells, augments, and incremental item respawns) streams over Socket.IO; REST `/map/*` endpoints remain backed by the same in-memory store as a fallback and for `supervisor.js`.
  - No external database is required for live gameplay (`MONGODB_URI` is optional/unused for live match state).
- **Scoreboard & run records (`backend/src/db/runStore.js`)**:
  - Every finished run (death, leaving, server shutdown) becomes one document in the `runs` collection: board (`pve` / `easy` = 쫄보 / `pvp`), score (= final XP), level, peak threat, duration, kills, bosses, augments, loadout, plus the full play-log summary under `stats` for later statistics.
  - With `MONGODB_URI` set it is stored in MongoDB and survives redeploys; without it, runs are kept in memory only (local dev). `GET /scores?board=pve&limit=10` serves the lobby board; `/healthz` reports `scoreboard: mongo | mongo-connecting | memory`.
  - On `SIGTERM` the server ends open runs and waits up to 4s for their writes.

## Local Verification

1. **Start disposable local MongoDB (Docker)**:
   ```sh
   docker run -d --name tourne-sabre-mongo -p 127.0.0.1:27017:27017 mongo:6
   ```
2. **Build frontend (Node 18+ requires legacy OpenSSL provider for `react-scripts 4`)**:
   ```sh
   node scripts/run-logged.js frontend-build
   ```
3. **Verify Docker production image**:
   ```sh
   docker build -t tourne-sabre .
   ```
4. **Check live endpoints**:
   - `GET /healthz` → `{"ok":true,"dbReady":true}`
   - `GET /` → `200 OK` (serves `frontend/build/index.html`)
   - `GET /?lab` → Enemy Lab (read-only notes in production)

## Production Deploy (MongoDB Atlas + Render)

1. **MongoDB Atlas (Free M0)**:
   - Create an `M0` cluster (recommended region: Tokyo `ap-northeast-1` or Singapore).
   - Create a database user and allow network access (`0.0.0.0/0` for Render).
   - Build the connection string:
     ```text
     mongodb+srv://<user>:<password>@<cluster>.mongodb.net/tourne_sabre?retryWrites=true&w=majority
     ```
   - Keep personal connection strings only in gitignored `.env.local` (never commit credentials).
2. **Render Blueprint (`render.yaml` + `Dockerfile`)**:
   - Push the verified changes to `main` on GitHub with `node scripts/run-logged.js push-main`.
   - In Render Dashboard: **New + → Blueprint** → select the repository and `main` branch (`render.yaml` is detected automatically).
   - Set `MONGODB_URI` to the Atlas connection string and click **Apply**.
   - Render builds the multi-stage `Dockerfile`, runs health checks against `/healthz`, and exposes the game over HTTPS.
   - Render deploys from the `release` branch (`branch: release` in `render.yaml`), so pushes to `main` do not redeploy. If the service was created from `main`, set Settings → Build & Deploy → Branch to `release`.

## 배포 절차 (`scripts/deploy.js`)

배포는 항상 `node scripts/deploy.js`로 한다. `release`에 직접 푸시하지 않는다.

| 명령 | 하는 일 |
| --- | --- |
| `node scripts/deploy.js` | `origin/main` 점검 → 통과하면 `release`에 푸시 → 배포 사이트 확인 |
| `node scripts/deploy.js --check [ref]` | 점검만 (기본 `origin/main`, 아무것도 푸시하지 않음) |
| `node scripts/deploy.js --verify` | https://tourne-sabre-sg.onrender.com/ 확인만 |

점검은 `origin/main`의 임시 워크트리에서 돈다(로컬 `frontend/node_modules`, `backend/node_modules`와 Chrome 필요, Docker 데몬은 필요 없음).

1. `frontend/src/shared-modules.test.js`: `module.exports`를 쓰는 모든 모듈에 Babel 헬퍼가 들어가지 않는지 검사.
2. 프런트 프로덕션 빌드.
3. Dockerfile 마지막 단계의 `COPY` 줄을 그대로 따라 이미지와 같은 파일 구성을 만들고, `NODE_ENV=production`으로 서버를 띄워 `/healthz`, `/`, 메인 번들을 받는다.
4. 헤드리스 Chrome이 로비(`CHOOSE YOUR NAME`)를 그리고 `Uncaught` 오류가 없어야 한다.

배포 뒤에는 새 번들이 올라올 때까지(최대 20분) 기다린 다음, 배포 사이트에서도 `/healthz`와 4번 검사를 다시 한다. 점검 중 하나라도 실패하면 `release`는 건드리지 않는다.

### 빌드·푸시 로그

프런트 빌드, `push-main`, 배포 중 CommonJS 검사·프런트 빌드·`release` 푸시는 원본 출력을 `output/run-logs/`에 실행별로 저장한다. 터미널에는 종료 코드, 실행 시간, 로그 경로를 표시하고, 실패하면 마지막 진단 줄을 덧붙인다. 추가 정보가 필요하면 출력된 경로에서 오류를 검색한다. 배포 스크립트가 새 번들을 기다리는 동안에는 완료나 오류를 받은 뒤 확인한다.

Agent Token Saver를 설치한 개발 환경에서는 `node_modules/.codex-tools/ats verify -- <명령>`으로 다른 진단 명령의 stdout·stderr를 `output/run-logs/ats/`에 따로 남길 수 있다.

### 배포 사이트 점검

배포 뒤나 사용자가 "접속이 안 된다"·"서버가 죽었다"·"배포판에서 멈춘다"고 하면 추측하지 말고 `node scripts/deploy.js --verify`와 내장 브라우저로 직접 확인한다.

1. 페이지를 열어 콘솔 오류와 로비 화면이 뜨는지 본다.
2. `/healthz` 응답을 본다.
3. 서빙 중인 번들(`static/js/main.*.js`)의 `last-modified`가 최신 `release` 커밋 이후인지 본다. 이전이면 배포가 실패해서 옛 버전이 떠 있는 것이다.

서버는 정상인데 빈 화면이면 대개 CommonJS 공유 모듈에 Babel 헬퍼가 들어간 것이다(아래 장애 참고). 무료 플랜이라 15분간 접속이 없으면 잠들고, 첫 접속은 30초~1분 걸린다.

### 이 점검이 막는 장애 (2026-12-03)

- **배포가 조용히 실패함:** 백엔드가 새로 require한 `frontend/src/enemyWeaponGeometry.js`를 Dockerfile이 복사하지 않아 서버가 시작하자마자 죽었다. Render는 이전 배포를 계속 띄웠기 때문에 새 수정이 반영되지 않았다. 지금은 Dockerfile이 `frontend/src/*.js`와 `*.json`을 통째로 복사한다(하위 폴더는 복사하지 않음). 점검 3단계가 이 장애를 잡는다.
- **빈 화면:** CommonJS 모듈(`enemyWeaponGeometry.js`, `playerWeaponGeometry.js`)에 쓴 배열 구조 분해, 전개, `for...of` 때문에 빌드가 헬퍼 import를 넣었다. 그 결과 `module.exports` 대입이 `Cannot assign to read only property 'exports'` 오류로 터졌다. 점검 1단계와 4단계가 이 장애를 잡는다.

## Render 스코어보드 초기화

Node.js 18 이상에서 저장소 루트 기준으로 실행합니다. 처음 한 번 `npm ci --prefix backend`로 의존성을 설치합니다. Render의 `tourne-sabre-sg` 서비스 → **Environment**에 있는 `MONGODB_URI` 값을 확인하고, Git에서 제외되는 `tools/stats/.env.local`에 `MONGODB_URI=...` 형식으로 저장합니다. 이 URI는 운영 Atlas의 `tourne_sabre` DB를 가리키며, 실행할 컴퓨터에서 접속할 수 있고 해당 DB 계정에 읽기 및 쓰기 권한이 있어야 합니다.

```sh
node scripts/reset-scoreboard.js
node scripts/reset-scoreboard.js --apply
```

첫 명령은 PvE·쫄보·PvP의 초기화 대상 건수를 보여 줍니다. 확인한 뒤 두 번째 명령을 실행하면 기존 점수를 보관하고 운영 순위에서 내립니다. 플레이 기록과 통계는 유지됩니다. 서버 재시작이나 재배포 없이 끝나며, 실행 중 새로 끝난 판은 순위에 올라갈 수 있습니다.
