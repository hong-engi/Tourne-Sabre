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
- **워크플로우·규칙**
  - [docs/LAB.md](docs/LAB.md): Lab (도감) guide: tabs, files, routes, trigger situations, memo files. Read it before working on the Lab or the user's notes in it.
  - [docs/MEMO.md](docs/MEMO.md): how to act on the user's memos — playtest voice/typed memos (`backend/logs/play/memos.jsonl` + screenshots) and Lab memos together. **When the user asks to fix, check or apply what they noted (“메모해 놓은 것 고쳐 줘”, “메모 확인”, “음성 메모 반영”), read `docs/MEMO.md` first and follow it.**
  - [docs/GEMINI_PROMPT.md](docs/GEMINI_PROMPT.md): how to hand analysis, spec, balance and review work to Gemini web (10-file attachment limit, `===== FILE:` bundles, prompt structure, JSON output, checking answers). **The user wants as much non-coding work as possible offloaded to Gemini; read it before preparing any Gemini prompt or attachments, and when a task could be done that way, suggest it.**
  - [docs/SYNERGY_REVIEW.md](docs/SYNERGY_REVIEW.md): 스킬·증강 시너지 점검 및 개편 설계 보고 규칙(스킬 1개씩 분리, 전체 증강 표 + 효과 설명 선행, 선 설계 보고 후 구현). **스킬/증강 시너지를 설명·검토·설계할 때 먼저 읽고 따른다.**
  - [docs/DESCRIPTION_STYLE.md](docs/DESCRIPTION_STYLE.md): 스킬·주문·증강 툴팁 설명 문구 작성 규칙(문체·수치 표기·생략 기준). 설명을 쓰거나 고칠 때 따른다.
  - [docs/AUGMENT_RULES.md](docs/AUGMENT_RULES.md): 증강 제작·개편 주의사항(좁은 대상·드문 조건·등장 조건 누락·강제 조작·하위 호환·연쇄·미구현·폐기 방법, 등록 체크리스트). **증강을 새로 만들거나 고치기 전에 읽고 따른다.**
  - [docs/SUBAGENTS.md](docs/SUBAGENTS.md): Claude Code·Codex별 서브에이전트 역할·모델 지정 및 파일 소유권 규칙.
- **게임 콘텐츠·기획**
  - [docs/PVE_ROADMAP.md](docs/PVE_ROADMAP.md): PvE progression, boss order, and enemy unlock/spawn design roadmap. **Read it whenever designing or changing the overall game flow, progression, boss order, or enemy spawn structure.**
  - [docs/FUN_DIRECTION.md](docs/FUN_DIRECTION.md): 재미 분석과 강화 제안 F01~F18(서바이버라이크 hybrid 방향, 코드 대조 결과 포함). **보류 중. 재미·판 구조·메타 성장·클리어 도입을 논의할 때 먼저 읽는다.**
  - [docs/SYNERGY_THRESHOLD_HANDOFF.md](docs/SYNERGY_THRESHOLD_HANDOFF.md): 시너지 필요 개수 조정의 진행 기록. 네 번째 보스 진입 시 최종 단계 50% 목표, 실제 플레이 표본, 모의 추첨 결과와 다음 검토 항목을 정리한다.
  - [docs/SYNERGY_TUNING_HANDOFF.md](docs/SYNERGY_TUNING_HANDOFF.md): 시너지별 점검 절차(태그 기준·단계 효과 적용·모의 추첨 `tools/synergy-sim/`로 필요 개수 결정)와 현재 도달률 표, 새 세션용 프롬프트. **시너지 태그나 필요 개수를 손볼 때 먼저 읽는다.**
  - [docs/PVE_DPS_EXPERIMENT.md](docs/PVE_DPS_EXPERIMENT.md): PvE 더미 DPS 실험의 실행 명령, 기준 결과, 제외 조건과 후속 실험 절차. **증강 성장이나 적 체력 배율을 다시 평가할 때 먼저 읽는다.**
  - [docs/ENEMIES.md](docs/ENEMIES.md): implemented enemy & boss roster, threat scaling, patterns, and weaknesses (display names/summaries in `frontend/src/enemyNames.js`). **Read it whenever designing combat/augment mechanics that depend on enemy types or patterns.**
  - [docs/AUGMENT.md](docs/AUGMENT.md): 현재 게임에 적용된 증강 총람(`gameRules.js`·`skillBook.js` 기준). 증강·스킬 규칙 변경 시 함께 갱신한다.
  - [docs/AUGMENT_PLAN.md](docs/AUGMENT_PLAN.md): 증강 개편 계획 및 진행 중 결정 사항. 증강·레벨 보상 개편 논의 시 참고한다.
- **아트·이펙트·운영·배포**
  - [docs/IMAGE_PROCESSING_WORKFLOW.md](docs/IMAGE_PROCESSING_WORKFLOW.md): **이미지 제작 준비·가공·스프라이트 분할·게임 적용 요청 전에 읽는다. 기존 Web UI (`http://127.0.0.1:3003/`)를 기본 진입점으로 계속 사용하고, 항목별 레퍼런스·TXT·상태를 함께 관리한다. 기본은 사용자가 ChatGPT 웹에서 생성한 원본을 가져오고 에이전트가 가공하는 방식이다.**
  - [docs/PIXEL_ART_WORKFLOW.md](docs/PIXEL_ART_WORKFLOW.md): guide for pixel asset generation, Fixer conversion, 16-color reduction, and direct pixel cleanup. Read it before creating or modifying pixel artwork.
  - [docs/EFFECT_DESIGN.md](docs/EFFECT_DESIGN.md): combat, status, and hazard visual effect guidelines (including avoiding generic border auras around characters). **Read it whenever designing or changing visual effects.**
  - [docs/EFFECT_IMAGE_PLAN.md](docs/EFFECT_IMAGE_PLAN.md): 전투·스킬·주문·증강·적 이펙트 이미지 제작 목록 및 우선순위(`tools/effect-images/server.js`가 `/plan.md`로 직접 제공).
  - [docs/OPERATIONS.md](docs/OPERATIONS.md): 플레이어 통계 조회(`tools/stats/report.js`) 및 스코어보드 초기화(`scripts/reset-scoreboard.js`) 절차.
  - [docs/DEPLOY.md](docs/DEPLOY.md): production deployment guide (single-port server, `Dockerfile`, `render.yaml`, MongoDB Atlas, and `MONGODB_URI` / `.env.local` handling).
- `docs/archive/`: 구현 완료·대체된 과거 기획서·초안·연구 로그 보관소.

Game objects exist in both packages; check both implementations when changing shared fields or behavior. `frontend/src/gameRules.js` is a browser-safe CommonJS rules module also consumed by the backend; keep progression definitions shared.

For pixel artwork and new content sprites, first use the existing Web UI (`http://127.0.0.1:3003/`) and checklist in [docs/IMAGE_PROCESSING_WORKFLOW.md](docs/IMAGE_PROCESSING_WORKFLOW.md), then follow [docs/PIXEL_ART_WORKFLOW.md](docs/PIXEL_ART_WORKFLOW.md) (user-provided source → Pixel Art Fixer → ≤16 colors → localized pixel cleanup → in-game validation). Check sprite needs at design time, record reuse if existing art suffices, register missing sprites in the Web UI before finishing, and never call ImageGen without an explicit user request.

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

- **Before working on `?lab` or Lab notes, read [docs/LAB.md](docs/LAB.md)** (URLs, files, routes, trigger situations, card previews, memo formats).
- `/lab-check`, `$lab-check`, "Lab 메모 확인·수정" → [.agents/skills/lab-check/SKILL.md](.agents/skills/lab-check/SKILL.md) (몬스터 메모는 [enemy-lab-workflow](.agents/skills/enemy-lab-workflow/SKILL.md), 스킬/주문/증강 피드백은 [feedback-workflow](.agents/skills/feedback-workflow/SKILL.md); 구현·빌드 완료된 `done` 메모는 즉시 삭제).
- 증강을 만들거나 고칠 때는 [docs/AUGMENT_RULES.md](docs/AUGMENT_RULES.md)의 주의사항과 체크리스트를 먼저 확인한다.
- **스킬·주문·증강을 새로 추가할 때는 무조건 Lab 등록 과정을 거친다** (`?lab` 미리보기·`vals` 계수·`augmentGroups.js` `TAGS`/`UPGRADES`; 상세 체크리스트는 [docs/LAB.md](docs/LAB.md)).
- 플레이어 표시 설명 문구는 [docs/DESCRIPTION_STYLE.md](docs/DESCRIPTION_STYLE.md)를 따른다.

## Subagent Orchestration

Use subagents by default for multi-file exploration (`explorer`), independent scoped changes (`implementer`), and requested test runs (`test-runner`); keep tiny tasks and edits to shared hot files (`mapdraw.js`, `gameRules.js`, `skills.js`, effects, pixel art) in the main session, and never let two agents edit the same file at once. See [docs/SUBAGENTS.md](docs/SUBAGENTS.md) for Claude Code and Codex role/model rules.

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

Render는 `main`이 아니라 `release` 브랜치에서 배포한다(`render.yaml`의 `branch: release`). 게임 상태가 메모리에 있어 재배포마다 진행 중인 런이 초기화되므로, `main` 푸시는 배포를 일으키지 않는다.

- 사용자가 **"배포해줘"**라고 하면 **반드시 `node scripts/deploy.js`로 배포한다** (백그라운드 실행 권장, 5~20분). `git push origin origin/main:release`를 직접 치지 않는다. 스크립트가 하는 일:
  1. `origin/main`의 깨끗한 임시 워크트리에서(작업 중인 미커밋 파일은 섞이지 않음) `shared-modules.test.js` → 프런트 프로덕션 빌드 → Dockerfile 마지막 단계의 `COPY`를 그대로 따라 만든 폴더에서 `NODE_ENV=production` 서버 시작 → 헤드리스 Chrome으로 로비(`CHOOSE YOUR NAME`)가 그려지고 `Uncaught` 오류가 없는지 확인.
  2. 하나라도 실패하면 `release`를 건드리지 않고 멈춘다. 실패 내용을 사용자에게 알리고 고친 뒤 다시 실행한다.
  3. 통과하면 그 커밋을 `release`에 푸시하고, 배포 사이트가 새 번들로 바뀔 때까지(최대 20분) 기다린 뒤 `/healthz`와 헤드리스 Chrome 로비 확인까지 마친다.
  - 점검만: `node scripts/deploy.js --check [ref]`, 배포 사이트 확인만: `node scripts/deploy.js --verify`.
  - 보고할 때 배포된 커밋, 번들 이름, 확인 결과를 함께 적는다. 배포가 끝나면 내장 브라우저로도 사이트를 한 번 열어 본다.
- 사용자 요청 없이는 `release` 브랜치를 절대 건드리지 않는다.
- **배포 사이트: https://tourne-sabre-sg.onrender.com/** — 배포 뒤나 사용자가 "접속이 안 된다"·"서버가 죽었다"·"배포판에서 멈춘다"고 하면 추측하지 말고 `node scripts/deploy.js --verify`와 내장 브라우저로 직접 들어가 확인한다(별도 허락 불필요). 순서: ① 페이지를 열어 콘솔 오류와 로비 화면이 뜨는지 확인 ② `/healthz` 응답 확인 ③ 서빙 중인 번들(`static/js/main.*.js`)의 `last-modified`가 최신 `release` 커밋 이후인지 확인(이전이면 배포 실패로 옛 버전이 떠 있는 것). 서버는 정상인데 빈 화면이면 대개 CommonJS 공유 모듈에 Babel 헬퍼가 들어간 것이다(아래 참고). 무료 플랜이라 15분간 접속이 없으면 잠들고, 첫 접속은 30초~1분 걸린다.
- `frontend/src`의 CommonJS 모듈(`module.exports`, 백엔드·도구와 공유)에는 배열 구조 분해, 전개(`...`), `for...of`를 쓰지 않는다. 프로덕션 빌드가 헬퍼 import를 넣어 ES 모듈로 바뀌고 `module.exports` 대입이 터져 배포판이 빈 화면이 된다(`shared-modules.test.js`가 모든 CommonJS 모듈을 검사). 백엔드가 새로 require하는 `frontend/src` 파일은 Dockerfile이 `*.js`/`*.json`을 통째로 복사하므로 따로 추가할 필요는 없지만, 하위 폴더에 두면 이미지에 빠진다.

History uses short, informal subjects such as `kill added`; no strict convention is established. Write descriptive subjects. PRs should explain behavior changes, link relevant issues, list validation performed, and include screenshots for UI changes.

## Configuration & Data Safety

Replace the hardcoded MongoDB connection with disposable local configuration before starting the backend: startup clears player/item collections and seeds items. Keep credentials out of commits (store personal `MONGODB_URI` only in gitignored `.env.local`; see [docs/DEPLOY.md](docs/DEPLOY.md)). Check client URL resolution in `apiConfig.js` and `setupProxy.js` when changing ports. Avoid incidental edits to tracked `backend/node_modules/` files.
