# Repository Guidelines

## Project Structure & Module Organization

Tourne-Sabre is a browser game with two independent npm packages:

- `frontend/src/`: React UI, canvas rendering (`canvas.js`, `mapdraw.js`), game updates (`frameUpdater.js`), and client-side game objects (`object.js`).
- `frontend/public/`: static HTML, icons, and manifest. Imported artwork such as `sword.png` lives in `frontend/src/`.
- `backend/src/app.js`: Express API, Socket.IO, and optional static `frontend/build/` serving on a single port (`process.env.PORT || 8080`). `routes/map.js` defines game endpoints, `models/` defines Mongoose schemas, and `db/` contains persistence helpers.
- `frontend/src/*.test.js` and `setupTests.js`: frontend input, skills, and UI tests.
- `backend/src/game/`: shared AI simulation, server loop, and Node.js combat tests.
- `tools/feedback/`: standalone skill/augment feedback page; the same list lives in the Lab's 스킬/주문/증강 tabs.
- [LAB.md](LAB.md): Lab (도감) guide: tabs, files, routes, trigger situations, memo files. Read it before working on the Lab or the user's notes in it.
- [PIXEL_ART_WORKFLOW.md](PIXEL_ART_WORKFLOW.md): repository-root guide for pixel asset generation, Fixer conversion, 16-color reduction, and direct pixel cleanup. Read it before creating or modifying pixel artwork.
- [DEPLOY.md](DEPLOY.md): production deployment guide (single-port server, `Dockerfile`, `render.yaml`, MongoDB Atlas, and `MONGODB_URI` / `.env.local` handling).

Game objects exist in both packages; check both implementations when changing shared fields or behavior. `frontend/src/gameRules.js` is a browser-safe CommonJS rules module also consumed by the backend; keep progression definitions shared.

For pixel artwork, follow [PIXEL_ART_WORKFLOW.md](PIXEL_ART_WORKFLOW.md): ImageGen source → Pixel Art Fixer → at most 16 visible colors → direct pixel cleanup → in-game validation. Finish tips, outlines, gaps, and overlaps with localized pixel edits while preserving established proportions; do not regenerate the whole image for a few-pixel defect. Preserve edits separately from converter outputs. Keep UI text and animation at display resolution.

## Build, Test, and Development Commands

Run commands from the repository root:

- `cd frontend && npm ci`: install frontend dependencies from its lockfile; repeat in `backend` for server dependencies.
- `npm start --prefix frontend`: start the React development server at `http://localhost:3000`.
- `npm start --prefix backend`: start the unified API + Socket.IO server on `PORT` (default `8080`, also serves `frontend/build/` when present); requires MongoDB (`MONGODB_URI` or local `127.0.0.1:27017`).
- `npm run watch --prefix backend`: same server under `src/supervisor.js`, which restarts it after edits to `backend/src` or the shared `gameRules.js`/`bodyPhysics.js`, but only once `GET /map/player` is empty (a restart wipes players).
- `NODE_OPTIONS=--openssl-legacy-provider npm run build --prefix frontend`: create the production bundle in `frontend/build/` (`NODE_OPTIONS` needed on Node 18+ for `react-scripts 4`).
- `npm test --prefix frontend`: run Jest in watch mode.
- `CI=true npm test --prefix frontend -- --watchAll=false`: run frontend tests once.

The backend has no build step. Run `npm test --prefix backend` for its Node.js AI/combat tests (`backend/src/game/multiplayer.test.js` binds and connects to a local Socket.IO test server `127.0.0.1:0`; if loopback socket connections fail inside a sandbox, re-run outside the sandbox).

## Lab (도감): enemies, skills, spells, augments

**Before working on the Lab or acting on what the user wrote in it, read [LAB.md](LAB.md).** It covers URLs, files, routes, trigger situations, memo files and verification. The Lab is the in-game review page: `http://localhost:3000/?lab` (dev) or `:3001` (play build). Its 몬스터 / 스킬 / 주문 / 증강 tabs show every item running on the real game code. It needs the backend.

- Enemy notes → `ENEMY_NOTES.json`; skill/spell/augment feedback → `tools/feedback/feedback.json` (the standalone page `node tools/feedback/server.js` on `:3002` shares it).
- When the user says enemy notes or feedback are ready, follow LAB.md and the linked skills ([enemy-lab-workflow](.agents/skills/enemy-lab-workflow/SKILL.md), [feedback-workflow](.agents/skills/feedback-workflow/SKILL.md)). Preserve unresolved user text. Completed enemy memos are removed under the cleanup rule below; skill/spell/augment feedback text still requires explicit authorization before deletion or rewriting.
- `/lab-check`, `$lab-check`, 또는 “Lab 메모 확인·수정” 요청은 [.agents/skills/lab-check/SKILL.md](.agents/skills/lab-check/SKILL.md)를 실행한다. 모든 Lab 메모를 확인·반영하고, **구현과 검증이 완료된 `done` 메모는 삭제한다. 이번 작업에서 완료한 메모도 `done`으로 남겨 두지 말고 삭제한다.** 미완료 메모와 작업 중 사용자가 변경한 메모는 원문을 보존한다. 이 완료 메모 정리는 별도 확인 없이 수행한다.
- New enemies, skills, spells and augments must be checked in their Lab tab before they count as done. Describe new skills and augments in friendly Korean sentences (what it does and exact numbers only — no usage advice or filler).

## Coding Style & Naming Conventions

Use JavaScript, ES module imports in the frontend, and CommonJS in the backend. Match adjacent code: indentation currently varies between two and four spaces. Use PascalCase for components/classes and camelCase for functions/variables; preserve existing API field names such as `sw_angle`. Keep changes focused. Frontend ESLint extends `react-app` and `react-app/jest`; no standalone formatter is configured.

## Writing Copy & Code Comments (AI Anti-Patterns)

LLM이 문구·주석을 작성할 때 흔히 나타나는 저신호 군더더기(AI slop)를 금지한다.

- **인게임 설명·UI 문구**:
  - 효과·수치·발동 조건만 건조하고 명확하게 적는다.
  - **불필요한 플레이 조언·감상 금지**: "~할 때 쓴다", "~에 좋다", "~할 때 고른다", "~할 때 든든하다", "빌드의 마무리", "가만히 있어도 ~" 등 사용 상황 추천·평가·요약 사족을 덧붙이지 않는다.
  - **괄호(`()`)·부연 남용 금지**: 이미 드러난 내용을 괄호나 대시(`—`)로 재설명하거나 사족을 달지 않는다. 괄호는 쿨다운·상한·반경·예외처럼 필수 규칙 수치를 짧게 표기할 때만 쓴다.
- **코드 주석**:
  - **뻔한 동작 해설(Captain Obvious) 금지**: 코드만 읽으면 알 수 있는 줄 단위 번역(`// Increment i`, `// Initialize ...`)을 쓰지 않는다.
  - **변경 이력형 주석(Changelog Noise) 금지**: `// Added ...`, `// 수정됨` 같은 작업 기록성 주석을 남기지 않는다.
  - **What이 아니라 Why만**: 코드가 *어떻게*를 설명하고, 주석은 코드만 보고 알 수 없는 설계 의도·제약·예외 이유만 짧게 적는다.

## Testing Guidelines

Use Jest and React Testing Library, placing `*.test.js` files beside source files. No coverage threshold is configured. Input tests must cover physical `KeyboardEvent.code` values with Korean characters. Verify gameplay changes manually, including movement, combat, and disconnect cleanup, and record results.

## Commit & Pull Request Guidelines

Work directly on `main` by default for almost all tasks. Create a new branch only after receiving the user's explicit permission; do not create branches automatically for task isolation or routine workflows. If working on `main` is impractical, explain why and ask for permission before creating a branch.

History uses short, informal subjects such as `kill added`; no strict convention is established. Write descriptive subjects. PRs should explain behavior changes, link relevant issues, list validation performed, and include screenshots for UI changes.

## Configuration & Data Safety

Replace the hardcoded MongoDB connection with disposable local configuration before starting the backend: startup clears player/item collections and seeds items. Keep credentials out of commits (store personal `MONGODB_URI` only in gitignored `.env.local`; see [DEPLOY.md](DEPLOY.md)). Check client URL resolution in `apiConfig.js` and `setupProxy.js` when changing ports. Avoid incidental edits to tracked `backend/node_modules/` files.
