# Deployment Guide (Tourne-Sabre)

Tourne-Sabre serves the browser game, Lab API, and historical scoreboard from one Node.js service. Normal PvE runs in the browser.

## Architecture

- **Single-port server (`backend/src/app.js`)**:
  - Listens on `process.env.PORT || 8080` for HTTP (`/map`, `/lab`, `/healthz`, `/scores`) and static assets from `frontend/build/` (when built).
  - `/healthz` returns `{ ok: true, dbReady: boolean }`.
  - When `NODE_ENV=production`, `PUT /lab/notes/:type` returns `403` so public visitors cannot overwrite `ENEMY_NOTES.json`.
- **Automatic client origin (`frontend/src/apiConfig.js`)**:
  - Uses `REACT_APP_API_URL` if set.
  - On local dev/preview ports (`:3000`, `:3001`), connects to `:8080` on the same hostname.
  - On unified single-port deploys (Render, Fly.io, or `http://localhost:8080`), API requests use `window.location.origin`.
- **Solo runtime (`backend/src/game/soloWorker.js`)**:
  - `npm start` and `npm run build` bundle the shared PvE runtime as `solo-engine.js`. A browser Worker runs the 50 ms arena loop and holds the player and combat state in memory. Restart the frontend development process after editing the Worker or backend engine modules.
- **Scoreboard & run records (`backend/src/db/runStore.js`)**:
  - `GET /scores?board=pve&limit=10` serves the public scoreboard. When a browser solo run ends, the Worker's in-memory play log publishes `run:end` and the page submits the summary to `POST /scores` (`backend/src/routes/scores.js`: field checks, XP-rate cap, per-IP rate limit, duplicate drop), which stores it through `runStore.record`.
  - With `MONGODB_URI` set, historical scores survive redeploys. `/healthz` reports `scoreboard: mongo | mongo-connecting | memory`.

### Gameplay engine policy

- Normal PvE always runs in the browser Worker. Keep the solo transport as the only gameplay path, including when the Worker fails. Lab, client diagnostics, and development playtest memos still use the HTTP API.
- Preserve the server gameplay loop, Socket.IO adapter, and legacy `/map` gameplay routes for future co-op. Keep them disabled in normal server startup. PvP is inactive.
- Keep combat and progression rules shared across both runtimes. When co-op is implemented, the server should own the multiplayer combat state.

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

### Google 로그인 설정

1. Google Cloud에서 동의 화면을 구성하고 **웹 애플리케이션** OAuth 클라이언트를 만든다. **승인된 JavaScript 원본**에 게임의 기준 URL을 등록한다. 운영 예시는 `https://tourne-sabre-sg.onrender.com`, 로컬 CRA 개발 서버는 `http://localhost:3000`이다. 경로와 끝의 슬래시 없이 입력한다. [Google어 Identity Services 설정](https://developers.google.com/identity/gsi/web/guides/get-google-api-clientid)
2. 백엔드 환경에 `GOOGLE_CLIENT_ID`와 `GOOGLE_LOGIN_ORIGIN`을 설정한다. `GOOGLE_LOGIN_ORIGIN` 값은 게임을 여는 원본과 같아야 한다. 두 값이 설정되면 해당 원본의 로비에 로그인 버튼이 표시된다.
3. `MONGODB_URI`로 기존 MongoDB 연결을 사용한다. Google 계정 세션과 난이도별 개인 최고 XP는 서버에서 저장한다. 브라우저에서 처음 로그인할 때 보관 중인 게스트 기록을 가져와 난이도별로 높은 쪽을 저장한다.

## 배포 절차 (`scripts/deploy.js`)

사용자가 배포를 요청하면, 별도로 범위를 지정한 경우를 제외하고 요청 시점까지 저장소에 반영된 모든 수정 사항을 배포한다. 로컬 `main`의 미푸시 커밋과 작업 트리의 미커밋 변경(새로 추가한 파일 포함)을 확인한다. 저장소 규칙에 따라 필요한 버전 갱신과 커밋을 마친 뒤 `node scripts/run-logged.js push-main`으로 `origin/main`에 반영하고 배포를 시작한다. 저장소 규칙상 포함할 수 없는 변경이 있으면 해당 변경과 이유를 보고한다.

배포 요청을 받으면 `node scripts/deploy.js`를 실행한다. `release`에 직접 푸시하지 않는다. 재배포는 진행 중인 서버 런을 초기화하며 대개 5~20분 걸리므로 백그라운드 실행을 권장한다. 점검이 실패하면 실패 내용을 알리고 원인을 수정한 뒤 다시 실행한다. 배포가 끝나면 내장 브라우저로 사이트를 열어 확인하고 배포된 커밋, 번들 이름, 확인 결과를 보고한다.

| 명령 | 하는 일 |
| --- | --- |
| `node scripts/deploy.js` | `origin/main` 점검 → 통과하면 `release`에 푸시 → 배포 사이트 확인 |
| `node scripts/deploy.js --check [ref]` | 점검만 (기본 `origin/main`, 아무것도 푸시하지 않음) |
| `node scripts/deploy.js --verify` | https://tourne-sabre-sg.onrender.com/ 확인만 |

점검은 `origin/main`의 임시 워크트리에서 돈다(로컬 `frontend/node_modules`, `backend/node_modules`와 Chrome 필요, Docker 데몬은 필요 없음).

1. `frontend/src/shared-modules.test.js`: `module.exports`를 쓰는 모든 모듈에 Babel 헬퍼가 들어가지 않는지 검사.
2. 프런트 프로덕션 빌드.
3. Dockerfile 마지막 단계의 `COPY` 줄을 그대로 따라 이미지와 같은 파일 구성을 만들고, `NODE_ENV=production`으로 서버를 띄워 `/healthz`, `/`, 메인 번들을 받는다.
4. 헤드리스 Chrome이 로비(제목 `id="lobby-title"`)를 그리고 `Uncaught` 오류가 없어야 한다.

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

첫 명령은 일반·하드·슈퍼하드·지옥·PvP의 초기화 대상 건수를 보여 줍니다. 확인한 뒤 두 번째 명령을 실행하면 기존 점수를 보관하고 운영 순위에서 내립니다. 플레이 기록과 통계는 유지됩니다. 새 일반 점수는 별도 집계하고 기존 PvE 일반 점수는 하드에서 이어집니다. 이전 쫄보 모드 점수는 통계용 기록에 보존합니다. 서버 재시작이나 재배포 없이 끝나며, 실행 중 새로 끝난 판은 순위에 올라갈 수 있습니다.
