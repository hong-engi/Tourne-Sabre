# 저장소 지침

## 구조

- npm 패키지 두 개. `frontend/src/`: React UI, 캔버스 렌더링(`canvas.js`, `mapdraw.js`), 게임 갱신(`frameUpdater.js`), 클라이언트 게임 객체(`object.js`), 테스트(`*.test.js`, `setupTests.js`). 정적 HTML·아이콘은 `frontend/public/`, import하는 아트(`sword.png` 등)는 `frontend/src/`.
- `backend/src/app.js`: Express API + Socket.IO + `frontend/build/` 정적 서빙을 한 포트(`PORT`, 기본 8080)에서 띄운다. 엔드포인트는 `routes/map.js`, 스코어보드 저장은 `db/runStore.js`(`models/`의 옛 스키마는 지금 require되지 않는다). `backend/src/game/`: 공유 AI 시뮬레이션, 서버 루프, 전투 테스트.
- `tools/feedback/`: 스킬·증강 피드백 단독 페이지(같은 목록이 Lab의 스킬/주문/증강 탭에도 있다).
- 게임 객체는 두 패키지에 모두 있으니 공유 필드·동작을 바꾸면 양쪽 구현을 확인한다. `frontend/src/gameRules.js`는 백엔드도 쓰는 브라우저 호환 CommonJS 규칙 모듈이며 진행 정의는 여기서 공유한다.
- **코드 색인**: `frontend/src/INDEX.md`, `backend/src/INDEX.md`, `backend/src/game/INDEX.md`, `tools/INDEX.md`(파일별 줄 수, 역할, grep용 심볼). **코드를 찾기 전에 해당 `INDEX.md`로 파일과 심볼을 고르고, `grep -n <심볼> <파일> | cut -c1-200`으로 줄을 찾아 그 주변만 읽는다.** 생성 파일이라 손으로 고치지 않는다. 파일을 추가·삭제·용도 변경하면 `tools/codeindex/descriptions.json`을 고치고 `node tools/codeindex/build.js`를 실행한다(`--check`는 설명 없는 파일 목록).

## 문서 안내

각 문서의 자세한 설명은 `docs/README.md`. 아래 상황이면 해당 문서를 먼저 읽고 따른다. 끝난 기획서는 `docs/archive/`.

- 메모 반영·확인("메모해 놓은 것 고쳐 줘", "메모 확인", "음성 메모 반영") → `docs/MEMO.md`
- Lab(`?lab`)·Lab 메모 → `docs/LAB.md`
- Gemini 웹에 넘길 프롬프트·첨부 준비 → `docs/GEMINI_PROMPT.md`. 사용자는 코딩이 아닌 분석·기획·밸런스·리뷰를 최대한 Gemini로 넘기길 원하므로, 그렇게 할 수 있는 작업이면 제안한다.
- 스킬·증강 시너지 설명·검토·설계 → `docs/SYNERGY_REVIEW.md` / 시너지 태그·필요 개수 조정 → `docs/SYNERGY_TUNING_HANDOFF.md`
- 증강 제작·개편 → `docs/AUGMENT_RULES.md` (증강·스킬 규칙을 바꾸면 총람 `docs/AUGMENT.md`도 갱신) / 플레이어에게 보이는 설명 문구 → `docs/DESCRIPTION_STYLE.md`
- 게임 흐름·진행·보스 순서·적 스폰 구조 → `docs/PVE_ROADMAP.md` / 적 종류·패턴에 기대는 전투·증강 설계 → `docs/ENEMIES.md`
- 증강 성장·적 체력 배율 재평가 → `docs/PVE_DPS_EXPERIMENT.md` / 재미·판 구조·메타 성장 논의(보류 중) → `docs/FUN_DIRECTION.md`
- 시각 이펙트 설계·변경 → `docs/EFFECT_DESIGN.md` / 서브에이전트 역할·모델 → `docs/SUBAGENTS.md`
- 통계·스코어보드 → `docs/OPERATIONS.md` / 배포·배포 사이트 점검 → `docs/DEPLOY.md`
- 픽셀 아트·새 콘텐츠 스프라이트 → 먼저 Web UI(`http://127.0.0.1:3003/`)와 `docs/IMAGE_PROCESSING_WORKFLOW.md` 체크리스트, 그다음 `docs/PIXEL_ART_WORKFLOW.md`. 스프라이트 필요 여부는 설계 때 확인하고, 기존 아트로 충분하면 재사용을 기록하고, 없는 스프라이트는 끝내기 전에 Web UI에 등록한다. ImageGen은 사용자가 명시적으로 요청할 때만 쓴다.

## 검증·테스트

- 기본 작업 범위는 구현과 필요한 빌드까지다. 프런트엔드 코드, 프런트엔드가 쓰는 공유 코드, 프런트엔드 빌드 입력을 바꾸면 프런트엔드 프로덕션 빌드를 한다. 백엔드 전용 변경은 구현까지, 문서만 바뀌면 빌드를 생략한다.
- 자동 테스트, 서버 실행·재시작, 브라우저·Lab 동작 확인은 사용자가 명시적으로 요청할 때만 한다. 다른 문서나 스킬이 검증을 기본으로 요구해도 이 원칙이 우선한다. 구현 후 변경 사항과 확인할 화면·경로를 짧게 보고한다.
- 기존 테스트로 핵심 동작이 충분히 보호되면 그대로 쓰고, 기존 시나리오에 검증을 더하는 것으로 충분하면 그 테스트만 고친다. 새 테스트는 기존 테스트가 놓치는 중요한 회귀를 막아야 할 때나 사용자가 요청할 때만 추가한다. 문구, 단순 수치, 항목 개수, 쉽게 되돌릴 변경마다 테스트를 추가하지 않는다. 테스트 작성과 실행은 별개이며, 실행은 요청받은 범위만 한다.
- Jest + React Testing Library, `*.test.js`는 소스 옆에 둔다. 커버리지 기준은 없다. 입력 테스트는 한글 문자의 물리 `KeyboardEvent.code` 값을 다룬다. 수동 플레이 검증을 요청받으면 관련 이동·전투·접속 끊김 동작을 확인해 보고한다.

## 명령 (저장소 루트에서)

- 설치: `npm ci --prefix frontend`, `npm ci --prefix backend`. react-scripts 4라 Node 18 이상에서 프런트 명령에는 `NODE_OPTIONS=--openssl-legacy-provider`가 필요하다.
- **개발 서버(3000) 실행 요청 시** 별도 지시가 없으면 백엔드 `npm run watch --prefix backend`와 프런트 `NODE_OPTIONS=--openssl-legacy-provider npm start --prefix frontend`를 함께 띄운다. `./scripts/dev.sh`는 둘(3000, 8080)을 인메모리 스코어보드로 한 번에 띄운다.
- `npm start --prefix backend`: 통합 서버(`PORT`, 기본 8080, `frontend/build/`가 있으면 함께 서빙). `npm run watch --prefix backend`: 같은 서버를 `src/supervisor.js` 아래 띄워 `backend/src`나 공유 `gameRules.js`/`bodyPhysics.js`가 바뀌면 재시작한다. 재시작은 플레이어를 지우므로 `GET /map/player`가 빌 때(새로고침·사망 등)만 한다.
- 빌드: `node scripts/run-logged.js frontend-build` → `frontend/build/`. 종료 코드와 로그 경로를 확인한다. 백엔드는 빌드 단계가 없다.
- 테스트: `CI=true npm test --prefix frontend -- --watchAll=false`(1회), `npm test --prefix frontend`(watch), `npm test --prefix backend`(AI·전투).
- 게임 버전: 로비 왼쪽 아래 `v<version>`의 출처는 `frontend/package.json`의 `"version"` 하나다(`frontend/.env` → `REACT_APP_VERSION` → `frontend/src/version.js`). 올릴 때는 `npm version <x.y.z> --no-git-tag-version --prefix frontend`(package.json과 package-lock.json 갱신) 후 다시 빌드한다.
- 통계("통계 뽑아줘", "플레이어 통계") → `node tools/stats/report.js`, "스코어보드 초기화" → `node scripts/reset-scoreboard.js`(적용은 `--apply`). 옵션, `MONGODB_URI`(`.env.local`) 설정, 보고 형식은 `docs/OPERATIONS.md`.

## 메모 반영

- "메모 확인해 줘", "메모해 놓은 것 고쳐 줘"는 범위를 따로 말하지 않으면 다섯 출처(`backend/logs/play/memos.jsonl`, `ENEMY_NOTES.json`, `tools/feedback/feedback.json`, `LAB_IDEAS.json`, `AUGMENT_IDEAS.json`의 열람 완료·적용 요청 항목) 전부를 가리킨다. `node tools/memo/pending.js`로 남은 메모를 뽑고 `docs/MEMO.md` 절차를 따른다. **비슷한 메모끼리 묶어 묶음마다 서브에이전트 하나에 맡긴다**(별도 스레드가 아니라 이 세션의 서브에이전트, MEMO.md 5단계).
- **완료 메모 즉시 삭제**: 구현과 필요한 빌드가 끝나면 별도 확인이나 추가 검증을 기다리지 말고 출처 파일(플레이 메모는 스크린샷 포함)에서 완료한 항목을 지운다. `done`으로 남기거나 삭제 여부를 묻지 않는다. 미완료·보류·사용자 확인이 필요한 메모와 작업 중 사용자가 고친 메모만 원문 그대로 남긴다.

## Lab (도감)

- `?lab`이나 Lab 메모 작업 전에 `docs/LAB.md`를 읽는다. `/lab-check`, `$lab-check`, "Lab 메모 확인·수정" → `.agents/skills/lab-check/SKILL.md`(몬스터 메모는 `enemy-lab-workflow`, 스킬/주문/증강 피드백은 `feedback-workflow` 스킬; 구현·빌드가 끝난 `done` 메모는 즉시 삭제).
- **스킬·주문·증강을 새로 추가하면 무조건 Lab 등록을 거친다**(`?lab` 미리보기, `vals` 계수, `augmentGroups.js`의 `TAGS`/`UPGRADES`; 체크리스트는 `docs/LAB.md`).
- **스킬·주문 도감 목록은 게임 아이콘을 재사용하고, 증강 목록에는 개별 증강 아이콘을 넣지 않는다.** 효과 시연은 전체화면 훈련장의 실제 전투 코드로만 하고, 항목별 목록용 컷신은 추가하지 않는다.

## 서브에이전트

- 여러 파일 탐색은 `explorer`, 독립된 범위의 수정은 `implementer`, 요청받은 테스트 실행은 `test-runner`에 기본으로 맡긴다. 작은 작업과 공유 핫 파일(`mapdraw.js`, `gameRules.js`, `skills.js`, 이펙트, 픽셀 아트) 수정은 메인 세션에서 하고, 두 에이전트가 같은 파일을 동시에 고치지 않게 한다. 도구별 역할·모델은 `docs/SUBAGENTS.md`.

## 세션·토큰 운영

- 독립 작업으로 넘어가거나 자동 압축이 반복되면서 진척이 없으면 결정 사항, 변경 파일, 남은 일을 넘겨 새 세션에서 시작한다. 잘못된 방향으로 간 턴은 지원되는 환경에서 `/rewind`로 되돌린다.
- `/compact`할 때는 결정 사항, 변경한 파일, 남은 일만 남긴다.
- 세션 도중 `AGENTS.md`와 `.claude/` 설정은 사용자가 요청할 때만 바꾼다(앞부분이 바뀌면 프롬프트 캐시가 깨진다).
- 긴 출력은 원본 로그를 저장하고 결과와 오류 주변만 읽는다. 같은 로그에서 추가로 찾아볼 내용이 있으면 저장본을 검색한다. 실행 중인 빌드·배포·서브에이전트는 완료 신호를 우선 사용하고, 오류나 정체를 조사할 때만 중간 로그를 확인한다.
- 서브에이전트에는 담당 범위와 완료 조건을 주고 변경 파일, 결과, 막힌 점을 받는다. 긴 진단 명령은 Agent Token Saver가 설치돼 있으면 `node_modules/.codex-tools/ats verify -- <명령>`으로 원본을 저장할 수 있다.
- `node_modules`, `frontend/build`, `package-lock.json`은 `.claude/settings.json`에서 읽기가 막혀 있다. 필요하면 명령(`npm ls` 등)으로 확인한다.

## 코드 스타일

- JavaScript. 프런트엔드는 ES 모듈 import, 백엔드는 CommonJS. 들여쓰기는 주변 코드에 맞춘다(2칸·4칸 혼재). 컴포넌트·클래스는 PascalCase, 함수·변수는 camelCase. `sw_angle` 같은 기존 API 필드명은 유지한다. 변경은 좁게 한다. ESLint는 `react-app`, `react-app/jest`이고 포매터는 없다.
- 주석은 기본적으로 쓰지 않는다. 숨은 제약, 미묘한 불변식, 특정 버그·브라우저·플랫폼 우회, 밸런스·UX 이유, 읽는 사람이 놀랄 동작처럼 WHY가 자명하지 않을 때만 쓴다. 지워도 헷갈리지 않을 주석은 쓰지 않는다. 코드가 무엇을 하는지 설명하거나, 이름을 되풀이하거나(`sw_angle`에 `// sword angle` 금지), 작업·이슈 번호·"X 때문에 추가" 같은 변경 기록을 남기지 않는다(커밋 메시지에 쓴다). 고치는 파일에서 이 기준에 못 미치는 주석은 지운다.

## 커밋·브랜치

- 거의 모든 작업은 `main`에서 바로 한다. 새 브랜치는 사용자의 명시적 허락을 받은 뒤에만 만들고, 작업 격리나 일상 작업용으로 자동 생성하지 않는다. `main`에서 하기 곤란하면 이유를 설명하고 허락을 구한다.
- **큰 변화가 끝나면 무조건 커밋하고 `origin`에 푸시한다**(사용자의 상시 요청이므로 별도 확인 없이). 큰 변화란 기능 추가, 밸런스 조정, Lab 메모 반영, 여러 파일에 걸친 수정처럼 한 단위로 끝난 작업이다. 한두 줄 오타 같은 작은 변경은 다음 큰 변화와 함께 푸시해도 된다.
- 테스트가 실패하면 푸시하지 말고 먼저 알린다. 푸시 전 `git status`와 대상 커밋의 파일 목록에서 시크릿, `.env.local`, 추적 중인 `backend/node_modules/` 등 의도하지 않은 변경을 확인한다. `origin/main` 푸시는 `node scripts/run-logged.js push-main`으로 실행하고 종료 코드와 요약을 확인한다.
- 커밋 제목은 설명적으로 쓴다(기존 기록은 `kill added`처럼 짧고 형식이 없다). PR에는 동작 변화, 관련 이슈, 수행한 검증, UI 변경 스크린샷을 적는다.

## 배포 (Render `release` 브랜치)

- Render는 `main`이 아니라 `release` 브랜치에서 배포한다(게임 상태가 메모리에 있어 재배포마다 진행 중인 런이 초기화된다). 사용자 요청 없이는 `release`를 절대 건드리지 않는다.
- 사용자가 **"배포해줘"**라고 하면 **반드시 `node scripts/deploy.js`로 배포한다**(백그라운드 실행 권장, 5~20분). `release`에 직접 푸시하지 않는다. 점검이 실패하면 스크립트가 멈추므로 실패 내용을 알리고 고친 뒤 다시 실행한다. 보고에는 배포된 커밋, 번들 이름, 확인 결과를 적고, 끝나면 내장 브라우저로 사이트를 한 번 열어 본다. 옵션과 점검 단계는 `docs/DEPLOY.md`.
- **배포 사이트: https://tourne-sabre-sg.onrender.com/** — 배포 뒤나 사용자가 "접속이 안 된다"·"서버가 죽었다"·"배포판에서 멈춘다"고 하면 추측하지 말고 `docs/DEPLOY.md`의 "배포 사이트 점검" 순서대로 직접 확인한다(별도 허락 불필요).
- `frontend/src`의 CommonJS 모듈(`module.exports`, 백엔드·도구와 공유)에는 배열 구조 분해, 전개(`...`), `for...of`를 쓰지 않는다(배포판이 빈 화면이 된다). 백엔드가 require하는 `frontend/src` 파일을 하위 폴더에 두면 Docker 이미지에 빠진다.

## 설정·데이터 안전

- 백엔드는 게임 상태를 메모리에 두고, MongoDB는 `MONGODB_URI`가 있을 때 스코어보드에만 쓴다. 로컬 실행에는 MongoDB가 필요 없다.
- 자격 증명은 커밋하지 않는다(개인 `MONGODB_URI`는 gitignore된 `.env.local`에만, `docs/DEPLOY.md` 참고). 포트를 바꾸면 `apiConfig.js`와 `setupProxy.js`의 클라이언트 URL 해석을 확인한다. 추적 중인 `backend/node_modules/` 파일을 건드리지 않는다.
