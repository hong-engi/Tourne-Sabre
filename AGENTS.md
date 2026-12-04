# Repository Guidelines

## Project Structure & Module Organization

Tourne-Sabre is a browser game with two independent npm packages:

- `frontend/src/`: React UI, canvas rendering (`canvas.js`, `mapdraw.js`), game updates (`frameUpdater.js`), and client-side game objects (`object.js`).
- `frontend/public/`: static HTML, icons, and manifest. Imported artwork such as `sword.png` lives in `frontend/src/`.
- `backend/src/app.js`: Express API, Socket.IO, and optional static `frontend/build/` serving on a single port (`process.env.PORT || 8080`). `routes/map.js` defines game endpoints, `models/` defines Mongoose schemas, and `db/` contains persistence helpers.
- `frontend/src/*.test.js` and `setupTests.js`: frontend input, skills, and UI tests.
- `backend/src/game/`: shared AI simulation, server loop, and Node.js combat tests.
- `tools/feedback/`: standalone skill/augment feedback page; the same list lives in the Lab's 스킬/주문/증강 tabs.
- **코드 색인 (`INDEX.md`)**: [frontend/src](frontend/src/INDEX.md), [backend/src](backend/src/INDEX.md), [backend/src/game](backend/src/game/INDEX.md), [tools·scripts](tools/INDEX.md). Each row gives a file's line count, a one-line role and its grep-able symbols. **Before searching code, read the matching `INDEX.md` first to pick files and symbols, then `grep -n <symbol> <file> | cut -c1-200` and read only around those lines.** The files are generated: when you add, delete or repurpose a file, update `tools/codeindex/descriptions.json` and run `node tools/codeindex/build.js` (`--check` lists files with no description). Never edit an `INDEX.md` by hand.
- **문서 안내**: 각 문서의 자세한 설명은 [docs/README.md](docs/README.md). 아래 상황이면 해당 문서를 먼저 읽고 따른다.
  - 메모 반영·확인("메모해 놓은 것 고쳐 줘", "메모 확인", "음성 메모 반영") → `docs/MEMO.md`
  - Lab(`?lab`)·Lab 메모 → `docs/LAB.md`
  - Gemini 웹에 넘길 프롬프트·첨부 준비 → `docs/GEMINI_PROMPT.md`. 사용자는 코딩이 아닌 분석·기획·밸런스·리뷰를 최대한 Gemini로 넘기길 원하므로, 그렇게 할 수 있는 작업이면 제안한다.
  - 스킬·증강 시너지 설명·검토·설계 → `docs/SYNERGY_REVIEW.md` / 시너지 태그·필요 개수 조정 → `docs/SYNERGY_TUNING_HANDOFF.md`
  - 증강 제작·개편 → `docs/AUGMENT_RULES.md` (증강·스킬 규칙을 바꾸면 총람 `docs/AUGMENT.md`도 갱신) / 툴팁 설명 문구 → `docs/DESCRIPTION_STYLE.md`
  - 게임 흐름·진행·보스 순서·적 스폰 구조 → `docs/PVE_ROADMAP.md` / 적 종류·패턴에 기대는 전투·증강 설계 → `docs/ENEMIES.md`
  - 증강 성장·적 체력 배율 재평가 → `docs/PVE_DPS_EXPERIMENT.md` / 재미·판 구조·메타 성장 논의(보류 중) → `docs/FUN_DIRECTION.md`
  - 시각 이펙트 설계·변경 → `docs/EFFECT_DESIGN.md` / 서브에이전트 역할·모델 → `docs/SUBAGENTS.md`
  - 통계·스코어보드 → `docs/OPERATIONS.md` / 배포·배포 사이트 점검 → `docs/DEPLOY.md`

Game objects exist in both packages; check both implementations when changing shared fields or behavior. `frontend/src/gameRules.js` is a browser-safe CommonJS rules module also consumed by the backend; keep progression definitions shared.

Pixel artwork and new content sprites: first use the Web UI (`http://127.0.0.1:3003/`) and checklist in `docs/IMAGE_PROCESSING_WORKFLOW.md`, then `docs/PIXEL_ART_WORKFLOW.md`. Check sprite needs at design time, record reuse if existing art suffices, register missing sprites in the Web UI before finishing, and never call ImageGen without an explicit user request.

## Verification Policy

기본 작업 범위는 구현과 변경에 필요한 빌드까지다. 프런트엔드 코드, 프런트엔드가 사용하는 공유 코드, 또는 프런트엔드 빌드 입력을 변경하면 프런트엔드 프로덕션 빌드를 실행한다. 백엔드는 별도 빌드 단계가 없으므로 백엔드 전용 변경은 구현까지 진행한다. 문서만 바뀌면 빌드를 생략한다. 자동 테스트, 서버 실행·재시작, 브라우저·Lab 동작 확인은 사용자가 명시적으로 요청할 때만 수행한다. 이 원칙은 저장소의 다른 문서나 스킬이 검증을 기본으로 요구하는 경우에도 우선한다. 구현 후 변경 사항과 확인할 화면 또는 경로를 짧게 보고한다.

큰 변경의 커밋·푸시는 사용자가 직접 검증을 마쳤다고 알려주거나, 요청받은 검증을 통과한 뒤 진행한다. **단, 메모 반영 작업은 구현(및 필요한 빌드)을 마치면 별도 확인이나 추가 검증을 기다리지 말고 완료한 메모를 해당 파일에서 즉시 삭제한다.**

## Game Version

The lobby shows `v<version>` in the bottom-left corner. The single source is `"version"` in `frontend/package.json` (read at build time via `frontend/.env` → `REACT_APP_VERSION` → `frontend/src/version.js`). To bump it, run `npm version <x.y.z> --no-git-tag-version --prefix frontend` (updates package.json and package-lock.json) and rebuild.

## Build, Test, and Development Commands

Run commands from the repository root:

- `cd frontend && npm ci`: install frontend dependencies from its lockfile; repeat in `backend` for server dependencies.
- `./scripts/dev.sh`: start the React dev server on `3000` and the backend watcher on `8080` with an in-memory scoreboard.
- `NODE_OPTIONS=--openssl-legacy-provider npm start --prefix frontend`: start the React development server at `http://localhost:3000` (`NODE_OPTIONS` needed on Node 18+ for `react-scripts 4`).
- **개발 서버(3000) 실행 요청 시**: 별도 지시가 없으면 백엔드는 `npm run watch --prefix backend`(새로고침·사망 등으로 아레나가 비면 변경사항을 자동 반영), 프론트엔드는 `NODE_OPTIONS=--openssl-legacy-provider npm start --prefix frontend`로 함께 띄운다.
- `npm start --prefix backend`: start the unified API + Socket.IO server on `PORT` (default `8080`, also serves `frontend/build/` when present); requires MongoDB (`MONGODB_URI` or local `127.0.0.1:27017`).
- `npm run watch --prefix backend`: same server under `src/supervisor.js`, which restarts it after edits to `backend/src` or the shared `gameRules.js`/`bodyPhysics.js`, but only once `GET /map/player` is empty (a restart wipes players).
- `NODE_OPTIONS=--openssl-legacy-provider npm run build --prefix frontend`: create the production bundle in `frontend/build/` (`NODE_OPTIONS` needed on Node 18+ for `react-scripts 4`).
- `npm test --prefix frontend`: run Jest in watch mode.
- `CI=true npm test --prefix frontend -- --watchAll=false`: run frontend tests once.

The backend has no build step. Run `npm test --prefix backend` for its Node.js AI/combat tests.

## Operations (통계 · 스코어보드)

“통계 뽑아줘”, “플레이어 통계” 등 실제 플레이 기록 요청 시 `node tools/stats/report.js`, “스코어보드 초기화” 요청 시 `node scripts/reset-scoreboard.js`(적용은 `--apply`)를 실행한다. 실행 옵션, `MONGODB_URI`(`.env.local`) 설정, 보고 형식은 [docs/OPERATIONS.md](docs/OPERATIONS.md)를 따른다.

## Memos (메모 반영)

“메모 확인해 줘”, “메모해 놓은 것 고쳐 줘”처럼 메모를 반영하라는 요청은 범위를 따로 말하지 않으면 다섯 출처(`backend/logs/play/memos.jsonl`, `ENEMY_NOTES.json`, `tools/feedback/feedback.json`, `LAB_IDEAS.json`, `AUGMENT_IDEAS.json`의 열람 완료·적용 요청 항목)를 모두 가리킨다. 시작할 때 `node tools/memo/pending.js`로 남은 메모를 뽑고, [docs/MEMO.md](docs/MEMO.md)의 절차를 따른다. **비슷한 메모끼리 묶어 묶음마다 서브에이전트 하나에 맡긴다**(별도 스레드가 아니라 이 세션의 서브에이전트, MEMO.md 5단계).

**완료 메모 즉시 삭제**: 메모 반영을 마치면(구현 + 필요한 빌드 완료) 해당 출처 파일(`backend/logs/play/memos.jsonl` + 스크린샷, `ENEMY_NOTES.json`, `tools/feedback/feedback.json`, `LAB_IDEAS.json`, `AUGMENT_IDEAS.json`)에서 완료한 항목을 즉시 삭제한다. `done`으로 남겨 두거나 삭제 여부를 묻지 않는다. 미완료·보류·사용자 확인이 필요한 메모와 작업 중 사용자가 고친 메모만 원문 그대로 남긴다.

## Lab (도감): enemies, skills, spells, augments

- **Before working on `?lab` or Lab notes, read [docs/LAB.md](docs/LAB.md)** (URLs, files, routes, trigger situations, card icons, memo formats).
- **스킬·주문 도감 목록은 게임 아이콘을 재사용하고, 증강 목록에는 개별 증강 아이콘을 넣지 않는다.** 효과 시연은 전체화면 훈련장의 실제 전투 코드로만 제공한다. 항목별 목록용 컷신은 추가하지 않는다.
- `/lab-check`, `$lab-check`, "Lab 메모 확인·수정" → [.agents/skills/lab-check/SKILL.md](.agents/skills/lab-check/SKILL.md) (몬스터 메모는 [enemy-lab-workflow](.agents/skills/enemy-lab-workflow/SKILL.md), 스킬/주문/증강 피드백은 [feedback-workflow](.agents/skills/feedback-workflow/SKILL.md); 구현·빌드 완료된 `done` 메모는 즉시 삭제).
- 증강을 만들거나 고칠 때는 [docs/AUGMENT_RULES.md](docs/AUGMENT_RULES.md)의 주의사항과 체크리스트를 먼저 확인한다.
- **스킬·주문·증강을 새로 추가할 때는 무조건 Lab 등록 과정을 거친다** (`?lab` 미리보기·`vals` 계수·`augmentGroups.js` `TAGS`/`UPGRADES`; 상세 체크리스트는 [docs/LAB.md](docs/LAB.md)).
- 플레이어 표시 설명 문구는 [docs/DESCRIPTION_STYLE.md](docs/DESCRIPTION_STYLE.md)를 따른다.

## Subagent Orchestration

Use subagents by default for multi-file exploration (`explorer`), independent scoped changes (`implementer`), and requested test runs (`test-runner`); keep tiny tasks and edits to shared hot files (`mapdraw.js`, `gameRules.js`, `skills.js`, effects, pixel art) in the main session, and never let two agents edit the same file at once. See [docs/SUBAGENTS.md](docs/SUBAGENTS.md) for Claude Code and Codex role/model rules.

## 세션·토큰 운영

- 작업 단위가 끝나면 다음 작업 전에 `/clear`를 권한다. 잘못된 방향으로 간 턴은 `/compact`보다 `/rewind`로 되돌린다(앞부분 프롬프트 캐시가 유지된다).
- `/compact`할 때는 결정 사항, 변경한 파일, 남은 일만 남긴다.
- 세션 도중 `AGENTS.md`와 `.claude/` 설정은 사용자가 요청할 때만 바꾼다(앞부분이 바뀌면 프롬프트 캐시가 깨진다).
- 테스트·빌드·로그처럼 긴 출력은 `tail`·`grep`으로 실패 줄과 요약만 남겨서 본다. `rtk`가 있으면 테스트는 `rtk test <명령>`(실패만 표시)으로 돌린다.
- `node_modules`, `frontend/build`, `package-lock.json`은 `.claude/settings.json`에서 읽기가 막혀 있다. 필요하면 명령(`npm ls` 등)으로 확인한다.

## Coding Style & Naming Conventions

Use JavaScript, ES module imports in the frontend, and CommonJS in the backend. Match adjacent code: indentation currently varies between two and four spaces. Use PascalCase for components/classes and camelCase for functions/variables; preserve existing API field names such as `sw_angle`. Keep changes focused. Frontend ESLint extends `react-app` and `react-app/jest`; no standalone formatter is configured.

### Comments

Default to no comments. Only add one when the WHY is non-obvious: a hidden constraint, a subtle invariant, a workaround for a specific bug or browser/platform quirk, a game-balance or UX rationale, or behavior that would surprise a reader. If removing the comment would not confuse a future reader, don't write it. Never explain WHAT the code does (well-named identifiers already do that), never restate a variable/field name (e.g. no `// sword angle` on `sw_angle`), and never leave changelog-style notes referencing the current task, issue number, or "added for X" — that belongs in the commit message. When reviewing or editing a file, remove comments that no longer meet this bar rather than leaving them.

## Testing Guidelines

기존 테스트로 핵심 동작을 충분히 보호할 수 있으면 그대로 사용한다. 기존 시나리오에 검증을 추가하는 것으로 충분하면 그 테스트만 수정한다. 새 테스트는 기존 테스트로 놓치는 중요한 회귀를 막기 위해 꼭 필요한 경우나 사용자가 요청한 경우에만 추가한다. 문구, 단순 수치 조정, 항목 개수, 쉽게 되돌릴 수 있는 변경마다 테스트를 추가하지 않는다. 테스트 작성과 실행은 별개다. 실행은 사용자가 요청할 때만 하고, 요청 범위에 필요한 검사만 수행한다.

Use Jest and React Testing Library, placing `*.test.js` files beside source files. No coverage threshold is configured. Input tests must cover physical `KeyboardEvent.code` values with Korean characters. When the user requests manual gameplay verification, check the relevant movement, combat, or disconnect behavior and report the results.

## Commit & Pull Request Guidelines

Work directly on `main` by default for almost all tasks. Create a new branch only after receiving the user's explicit permission; do not create branches automatically for task isolation or routine workflows. If working on `main` is impractical, explain why and ask for permission before creating a branch.

**큰 변화가 끝나면 무조건 커밋하고 `origin`에 푸시한다** (사용자의 상시 요청이므로 별도 확인 없이 수행). 큰 변화란 기능 추가·밸런스 조정·Lab 메모 반영·여러 파일에 걸친 수정처럼 한 단위로 완료·검증된 작업을 말한다. 테스트가 실패하면 푸시하지 말고 먼저 알린다. 한두 줄 오타 수정 같은 작은 변경은 다음 큰 변화와 함께 푸시해도 된다. 푸시 전에 `git status`로 의도하지 않은 파일(시크릿, `.env.local`, 추적 중인 `backend/node_modules/` 등)이 섞이지 않았는지 확인한다.

### 배포 (Render `release` 브랜치)

- Render는 `main`이 아니라 `release` 브랜치에서 배포한다(게임 상태가 메모리에 있어 재배포마다 진행 중인 런이 초기화된다). 사용자 요청 없이는 `release`를 절대 건드리지 않는다.
- 사용자가 **"배포해줘"**라고 하면 **반드시 `node scripts/deploy.js`로 배포한다** (백그라운드 실행 권장, 5~20분). `release`에 직접 푸시하지 않는다. 점검이 실패하면 스크립트가 멈추므로 실패 내용을 알리고 고친 뒤 다시 실행한다. 보고에는 배포된 커밋, 번들 이름, 확인 결과를 적고, 끝나면 내장 브라우저로 사이트를 한 번 열어 본다. 옵션과 점검 단계는 `docs/DEPLOY.md`.
- **배포 사이트: https://tourne-sabre-sg.onrender.com/** — 배포 뒤나 사용자가 "접속이 안 된다"·"서버가 죽었다"·"배포판에서 멈춘다"고 하면 추측하지 말고 `docs/DEPLOY.md`의 "배포 사이트 점검" 순서대로 직접 확인한다(별도 허락 불필요).
- `frontend/src`의 CommonJS 모듈(`module.exports`, 백엔드·도구와 공유)에는 배열 구조 분해, 전개(`...`), `for...of`를 쓰지 않는다(배포판이 빈 화면이 된다). 백엔드가 require하는 `frontend/src` 파일을 하위 폴더에 두면 Docker 이미지에 빠진다.

History uses short, informal subjects such as `kill added`; no strict convention is established. Write descriptive subjects. PRs should explain behavior changes, link relevant issues, list validation performed, and include screenshots for UI changes.

## Configuration & Data Safety

Replace the hardcoded MongoDB connection with disposable local configuration before starting the backend: startup clears player/item collections and seeds items. Keep credentials out of commits (store personal `MONGODB_URI` only in gitignored `.env.local`; see [docs/DEPLOY.md](docs/DEPLOY.md)). Check client URL resolution in `apiConfig.js` and `setupProxy.js` when changing ports. Avoid incidental edits to tracked `backend/node_modules/` files.
