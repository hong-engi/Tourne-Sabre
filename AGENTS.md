# Repository Guidelines

## Project Structure & Module Organization

Tourne-Sabre is a browser game with two independent npm packages:

- `frontend/src/`: React UI, canvas rendering (`canvas.js`, `mapdraw.js`), game updates (`frameUpdater.js`), and client-side game objects (`object.js`).
- `frontend/public/`: static HTML, icons, and manifest. Imported artwork such as `sword.png` lives in `frontend/src/`.
- `backend/src/app.js`: Express API, Socket.IO, and optional static `frontend/build/` serving on a single port (`process.env.PORT || 8080`). `routes/map.js` defines game endpoints, `models/` defines Mongoose schemas, and `db/` contains persistence helpers.
- `frontend/src/*.test.js` and `setupTests.js`: frontend input, skills, and UI tests.
- `backend/src/game/`: shared AI simulation, server loop, and Node.js combat tests.
- `tools/feedback/`: standalone skill/augment feedback page; the same list lives in the Lab's 스킬/주문/증강 tabs.
- [docs/LAB.md](docs/LAB.md): Lab (도감) guide: tabs, files, routes, trigger situations, memo files. Read it before working on the Lab or the user's notes in it.
- [docs/MEMO.md](docs/MEMO.md): how to act on the user's memos — playtest voice/typed memos (`backend/logs/play/memos.jsonl` + screenshots) and Lab memos together. **When the user asks to fix, check or apply what they noted (“메모해 놓은 것 고쳐 줘”, “메모 확인”, “음성 메모 반영”), read `docs/MEMO.md` first and follow it.**
- [docs/GEMINI_PROMPT.md](docs/GEMINI_PROMPT.md): how to hand analysis, spec, balance and review work to Gemini web (10-file attachment limit, `===== FILE:` bundles, prompt structure, JSON output, checking answers). **The user wants as much non-coding work as possible offloaded to Gemini; read it before preparing any Gemini prompt or attachments, and when a task could be done that way, suggest it.**
- [docs/PVE_ROADMAP.md](docs/PVE_ROADMAP.md): PvE progression, boss order, and enemy unlock/spawn design roadmap. **Read it whenever designing or changing the overall game flow, progression, boss order, or enemy spawn structure.**
- [docs/ENEMIES.md](docs/ENEMIES.md): implemented enemy & boss roster, threat scaling, patterns, and weaknesses (display names/summaries in `frontend/src/enemyNames.js`). **Read it whenever designing combat/augment mechanics that depend on enemy types or patterns.**
- [docs/PIXEL_ART_WORKFLOW.md](docs/PIXEL_ART_WORKFLOW.md): guide for pixel asset generation, Fixer conversion, 16-color reduction, and direct pixel cleanup. Read it before creating or modifying pixel artwork.
- [docs/IMAGE_PROCESSING_WORKFLOW.md](docs/IMAGE_PROCESSING_WORKFLOW.md): **이미지 제작 준비·가공·스프라이트 분할·게임 적용 요청 전에 읽는다. 기존 Web UI (`http://127.0.0.1:3003/`)를 기본 진입점으로 계속 사용하고, 항목별 레퍼런스·TXT·상태를 함께 관리한다. 기본은 사용자가 ChatGPT 웹에서 생성한 원본을 가져오고 에이전트가 가공하는 방식이다.**
- [docs/EFFECT_DESIGN.md](docs/EFFECT_DESIGN.md): combat, status, and hazard visual effect guidelines (including avoiding generic border auras around characters). **Read it whenever designing or changing visual effects.**
- [docs/DEPLOY.md](docs/DEPLOY.md): production deployment guide (single-port server, `Dockerfile`, `render.yaml`, MongoDB Atlas, and `MONGODB_URI` / `.env.local` handling).

Game objects exist in both packages; check both implementations when changing shared fields or behavior. `frontend/src/gameRules.js` is a browser-safe CommonJS rules module also consumed by the backend; keep progression definitions shared.

For pixel artwork, first use the existing Web UI as described in [docs/IMAGE_PROCESSING_WORKFLOW.md](docs/IMAGE_PROCESSING_WORKFLOW.md), then follow [docs/PIXEL_ART_WORKFLOW.md](docs/PIXEL_ART_WORKFLOW.md): user-provided source (or explicitly requested ImageGen) → Pixel Art Fixer → at most 16 visible colors → direct pixel cleanup → in-game validation. Finish tips, outlines, gaps, and overlaps with localized pixel edits while preserving established proportions; do not regenerate the whole image for a few-pixel defect. Preserve edits separately from converter outputs. Keep UI text and animation at display resolution.

몬스터·스킬·증강·주문 등 스프라이트(몸체·무기·투사체·이펙트·아이콘·애니메이션)가 필요한 콘텐츠를 추가·수정할 때 설계 단계에서 미술 리소스를 확인합니다. 기존 이미지나 국소 수정으로 충분하면 재사용 판단을 기록하고, 부족한 스프라이트는 구현 완료 전에 기존 Web UI에 등록합니다. 필수 manifest·프롬프트·레퍼런스·프레임 규격·대기 상태는 [docs/IMAGE_PROCESSING_WORKFLOW.md](docs/IMAGE_PROCESSING_WORKFLOW.md)의 체크리스트를 따릅니다. 사용자가 명시적으로 요청하지 않으면 ImageGen을 호출하지 않습니다.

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

## Player statistics (플레이어 통계)

“통계 뽑아줘”, “플레이어 통계”, “요즘 사람들 몇 판 했어?”, “증강 픽률 보여줘”처럼 실제 플레이 기록을 물으면 `tools/stats/report.js`를 실행한다. 데이터는 production의 MongoDB Atlas `tourne_sabre.runs` 컬렉션이다(한 판 = 문서 하나, `backend/src/db/runStore.js`가 판이 끝날 때 저장).

- 실행: `node tools/stats/report.js` → `output/stats/report-<날짜>.md`. 옵션: `--days 7`(최근 N일), `--board pve|easy|pvp`, `--stdout`, `--out <file>`, `--from-jsonl backend/logs/play/index.jsonl`(DB 없이 로컬 플레이 로그로).
- 먼저 `cd backend && npm ci`가 되어 있어야 한다(mongoose 사용).
- 접속 정보: 환경 변수 `MONGODB_URI` 또는 gitignored `.env.local`(저장소 루트나 `backend/`)의 `MONGODB_URI=...` 한 줄. 연결 문자열은 비밀번호를 포함하므로 커밋·메모리·채팅에 쓰지 않는다. 없으면 사용자에게 `.env.local`에 넣어 달라고 한다.
- 접속이 막히면(`querySrv ENOTFOUND`, 타임아웃) 클라우드 세션의 네트워크가 `*.mongodb.net`을 막은 것이다. 결과를 지어내지 말고 그대로 알린다.
- 스크립트는 읽기만 한다. `runs`를 수정·삭제하지 않는다.
- 보고: 리포트 파일을 전달하고, 대화에서는 눈에 띄는 것 3~5개만 짧게 요약한다(판 수 변화, 많이 죽는 위협도와 피해 출처, 픽률이나 점수 지수가 튀는 증강, 안 쓰이는 스킬·증강). 판 수가 적으면 그렇다고 밝힌다. 리포트 파일은 요청이 없으면 커밋하지 않는다.
- 새로운 집계가 필요하면 `report.js`에 섹션을 추가한다. 문서 필드: `board`, `name`, `score`(=최종 XP), `lv`, `peakThreat`, `durationSec`, `kills`, `bosses`, `died`, `reason`, `easy`, `visitedPvp`, `augments`, `loadout`, `spells`, `startedAt`, `endedAt`, `stats`(플레이 로그 요약 전체: `takenBySource`, `spellsCast`, `killsByThreat`, `danger` 등).

## Scoreboard reset (스코어보드 초기화)

“스코어보드 초기화” 요청 시 `scripts/reset-scoreboard.js`를 실행한다.

- 미리보기: `node scripts/reset-scoreboard.js` (PvE · 쫄보 · PvP 건수 확인)
- 실제 적용: `node scripts/reset-scoreboard.js --apply` (기존 점수를 보관 처리하고 Render의 기존 순위를 내림)
- 접속 정보: `tools/stats/.env.local`에 운영 Atlas의 `MONGODB_URI=mongodb+srv://...` 설정 필요 (gitignored).

## Memos (메모 반영)

“메모 확인해 줘”, “메모해 놓은 것 고쳐 줘”처럼 메모를 반영하라는 요청은 범위를 따로 말하지 않으면 메모 출처 다섯 곳을 모두 가리킨다: 플레이 메모(`backend/logs/play/memos.jsonl`), Lab 몬스터 메모(`ENEMY_NOTES.json`), 스킬/주문/증강 피드백(`tools/feedback/feedback.json`), 새 아이디어(`LAB_IDEAS.json`), **증강 아이디어 초안(`AUGMENT_IDEAS.json`의 열람 완료·적용 요청 항목)**. 시작할 때 `node tools/memo/pending.js`로 다섯 곳의 남은 메모를 한 번에 뽑는다. 먼저 [docs/MEMO.md](docs/MEMO.md)를 읽고 그 순서(동시 작업 확인 → 새 메모 수집·스크린샷 확인 → 용어집으로 해석 → 서브에이전트로 위치 찾기·분담 → 검증 정책에 따른 확인 → 처리 기록·보고)를 따른다.

**완료 메모 즉시 삭제**: 메모 반영을 마치면(구현 + 필요한 빌드 완료) 해당 출처 파일(`backend/logs/play/memos.jsonl` + 스크린샷, `ENEMY_NOTES.json`, `tools/feedback/feedback.json`, `LAB_IDEAS.json`, `AUGMENT_IDEAS.json`)에서 완료한 항목을 즉시 삭제한다. `done`으로 남겨 두거나 삭제 여부를 묻지 않는다. 미완료·보류·사용자 확인이 필요한 메모와 작업 중 사용자가 고친 메모만 원문 그대로 남긴다.

## Lab (도감): enemies, skills, spells, augments

**Before working on the Lab or acting on what the user wrote in it, read [docs/LAB.md](docs/LAB.md).** It covers URLs, files, routes, trigger situations, memo files and verification. The Lab is the in-game review page: `http://localhost:3000/?lab` (dev server). Its 몬스터 / 스킬 / 주문 / 증강 tabs show every item running on the real game code. It needs the backend.

- Enemy notes → `ENEMY_NOTES.json`; skill/spell/augment feedback → `tools/feedback/feedback.json` (the standalone page `node tools/feedback/server.js` on `:3002` shares it).
- When the user says enemy notes or feedback are ready, follow `docs/LAB.md` and the linked skills ([enemy-lab-workflow](.agents/skills/enemy-lab-workflow/SKILL.md), [feedback-workflow](.agents/skills/feedback-workflow/SKILL.md)). Preserve unresolved user text. Completed enemy memos are removed under the cleanup rule below; skill/spell/augment feedback, ideas and play memos are also deleted once applied (implementation and required build done) ([docs/MEMO.md](docs/MEMO.md) “수정 후 삭제”).
- `/lab-check`, `$lab-check`, 또는 “Lab 메모 확인·수정” 요청은 [.agents/skills/lab-check/SKILL.md](.agents/skills/lab-check/SKILL.md)를 실행한다. 몬스터 메모뿐 아니라 피드백·새 아이디어·증강 아이디어 초안까지 모든 Lab 메모를 확인·반영하고, **구현(및 필요한 빌드)이 완료된 `done` 메모는 삭제한다. 이번 작업에서 완료한 메모도 `done`으로 남겨 두지 말고 삭제한다.** 미완료 메모와 작업 중 사용자가 변경한 메모는 원문을 보존한다. 이 완료 메모 정리는 별도 확인 없이 수행한다.
- When the user requests verification of new enemies, skills, spells, or augments, use the corresponding Lab tab.
- **스킬·주문·증강을 새로 추가할 때는 무조건 Lab 등록 과정을 거친다.** Lab 목록에 자동으로 나타나는 것만으로는 부족하며, 아래를 마치기 전에는 완료로 보지 않는다.
  1. Lab의 해당 탭(`?lab&tab=skill|spell|augment&item=<id>`)에서 동작할 카드 미리보기와 훈련장 이펙트를 구성한다. 실제 화면 확인은 요청받았을 때 수행한다. 미리보기가 맞지 않으면 항목의 `fx`/`move`/`blades` 데이터나 `codexCatalog.js`/`codexPreview.js`를, 발동 조건이 필요하면 `codexScenario.js`를 고친다([docs/LAB.md](docs/LAB.md) “Trigger situations”).
  2. 수치는 엔진 코드에 직접 쓰지 않고 `gameRules.js`/`skillBook.js`의 항목 정의(증강은 `vals`)에 두어 Lab의 계수 편집에 나오게 한다.
  3. 증강은 [augmentGroups.js](frontend/src/augmentGroups.js)의 `TAGS`에 id를 넣어 컨셉도 정한다(빠지면 `미분류`로 표시된다). 기존 증강의 상위형이나 하위형이면 `UPGRADES`에도 약한 것부터 순서대로 넣는다.

### Skill, spell and augment descriptions

- 플레이어에게 보여 주는 설명은 칼바람 아수라장 툴팁처럼 짧고 자연스러운 한국어 문장으로 쓴다. 조건부 효과는 발동 조건부터 쓰고, 효과와 수치를 한 문장에 담는다.
- 앞 문장에서 쉽게 알 수 있는 결과, 화면에 이미 표시된 중첩 가능 여부, 막연한 활용 조언은 뺀다. “다시 선택하면 같은 양만큼 더 빨라집니다”처럼 같은 효과를 반복해서 설명하지 않는다.
- 증강을 고를 수 있는 최대 횟수는 효과 설명에서 빼고, 카드의 중첩 표시에서 `최대 2회 선택`처럼 보여 준다. 이미 고른 횟수가 있으면 `1/2회`처럼 현재 횟수와 한도를 함께 표시한다.
- 같은 항목에 더하는 합연산 보너스는 수치가 배율 형태여도 항상 퍼센트로 쓴다: `+30%`, 치명타 확률처럼 이미 퍼센트인 값도 `%p`가 아니라 `+10%`, 치명타 피해 배율처럼 배율에 더하는 값도 `+0.5배`가 아니라 `+50%`로 쓴다. 카드마다 중첩되어 줄어드는 재사용 대기시간이나 받는 피해 같은 감소 효과도 `찌르기의 재사용 대기시간이 10% 감소합니다`, `받는 피해가 10% 감소합니다`처럼 감소율로 쓴다. 중첩 없이 독립적으로 곱해지는 곱연산은 `×` 기호 없이 숫자와 `배`만으로 쓴다: `1.3배`(기호와 단어를 함께 쓴 `×1.3배`로 중복 표기하지 않는다). 치명타가 무엇인지(기본 배율, 적용 대상) 같은 일반 규칙은 설명에 넣지 않는다.
- 발동 확률, 체력 조건, 공격력이나 최대 체력에 비례하는 피해량·회복량·보호막은 `30% 확률`, `최대 체력의 5%`처럼 비율을 그대로 쓴다. 표기만으로 계산 방식을 알 수 있으면 ‘합산’, ‘곱연산’이라는 설명은 생략한다. 효과를 이해하는 데 필요한 발동 조건, 부가 효과, 지속시간, 재사용 대기시간과 실제 상한은 남긴다.
- 설명의 문장 종결은 `합니다`/`습니다`로 통일하고, 반경·사거리·이동 거리의 절대 수치는 생략한다. 거리 증가 비율과 조건을 설명하는 상대적 위치는 유지한다.

## Subagent Orchestration

### Shared rules (Claude Code and Codex)

The user wants subagents used by default in this project (this counts as their explicit request for both Claude Code and Codex). The main session orchestrates: it owns judgment, design, effect/pixel-art decisions, and edits to shared hot files. Apply the tool-specific section for the current client.

- Never let two agents edit the same file at once. Changes to `mapdraw.js`, `gameRules.js`, `skills.js`, effects, and pixel art stay in the main session unless they are the only work in flight.
- Small tasks (a handful of tool calls) stay in the main session; delegating them costs more than it saves.
- Check a subagent's report against the actual diff/test output before telling the user it is done.

### Claude Code

Use the agent definitions committed in `.claude/agents/` (`explorer.md`, `implementer.md`, `test-runner.md`) with their model assignments. They are in the repository so cloud sessions get them too; project definitions take precedence over same-named ones in `~/.claude/agents/`, so edit the repository files to change them:

- `explorer` (Haiku): locating code across many files, e.g. mapping each playtest/Lab memo to its `file:line`. Use it instead of reading widely in the main session.
- `implementer` (Sonnet): a well-scoped change whose files no other in-flight work touches (e.g. a backend-only feature, `PauseMemo.js` + `playLog.js`). Brief it with goal, files, constraints, and done criteria.
- `test-runner` (Sonnet): running backend/frontend suites after changes and summarizing failures.

### Codex

Use Codex's native subagent tools for the roles below. The Claude Code definitions and Haiku/Sonnet model assignments apply only to Claude Code; they are not Codex agent configuration. Minimize total usage through completion, including delegation, review, and repair; speed is not a priority. Roles without an explicit model assignment inherit the main agent's model and reasoning effort.

- `explorer` (`gpt-6-luna`, reasoning effort `low`): locate relevant code and return `file:line` references and a concise explanation. Explicitly select this model and effort when spawning. Keep exploration read-only.
- `implementer` (`gpt-6-luna`, reasoning effort `high`): implement a bounded change in explicitly assigned files, including relevant tests and local repairs. Explicitly select this model and effort when spawning. Provide the goal, allowed files, constraints, and done criteria; keep file ownership separate from other active work. Pass only the context needed for the assignment and return changed files, verification results, and unresolved decisions instead of full logs.
- `test-runner`: run the relevant backend/frontend checks after the required edits are ready, and return the commands, results, and actionable failure details. Report failures to the main session before making any fixes.
- Use native tools to spawn agents, send follow-up instructions, and collect results within the session's available concurrency limit. These role names describe delegated tasks; they do not require creating separate user-owned chats.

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

- 사용자가 **"배포해줘"**라고 하면 최신 `main`을 `release`에 푸시한다: `git fetch origin main && git push origin origin/main:release`.
- 사용자 요청 없이는 `release` 브랜치를 절대 건드리지 않는다.

History uses short, informal subjects such as `kill added`; no strict convention is established. Write descriptive subjects. PRs should explain behavior changes, link relevant issues, list validation performed, and include screenshots for UI changes.

## Configuration & Data Safety

Replace the hardcoded MongoDB connection with disposable local configuration before starting the backend: startup clears player/item collections and seeds items. Keep credentials out of commits (store personal `MONGODB_URI` only in gitignored `.env.local`; see [docs/DEPLOY.md](docs/DEPLOY.md)). Check client URL resolution in `apiConfig.js` and `setupProxy.js` when changing ports. Avoid incidental edits to tracked `backend/node_modules/` files.
