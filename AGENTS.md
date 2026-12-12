# ArcBlade 저장소 지침

아래 공통 규칙을 적용하고, **현재 작업에 해당하는 링크의 관련 절만** 읽는다. [전체 문서 목록](docs/README.md)은 아래에서 경로를 찾지 못할 때 참고한다. “AGENTS.md에 적어” 요청은 주제 문서에 기록하고 여기서 해당 절을 링크한다.

**토큰을 아끼려면 Gemini 활용이 필요하다. 작업을 시작할 때 Gemini에 맡길 부분부터 찾고, 코드 작성을 포함해 맡길 수 있는 일은 먼저 적극적으로 제안한다.** 기준과 예외는 [언제 맡기나](docs/GEMINI_PROMPT.md#언제-맡기나)를 따른다.

## 코드 변경과 검증

- **사용자의 의중이 헷갈리면 추측하거나 git 이력·주변 문서를 뒤지지 말고, 무조건 먼저 짧게 물어본다.**
- 코드 탐색은 대상 색인부터 시작한다. [프런트](frontend/src/INDEX.md) · [백엔드](backend/src/INDEX.md) · [전투 엔진](backend/src/game/INDEX.md) · [도구](tools/INDEX.md). **요청 하나를 끝낼 때까지 볼 코드 파일이 합쳐서 3개 이하면 메인 세션이 직접 검색하고 필요한 줄만 읽는다. 4개 이상이거나, 위치를 모르거나, 동작을 프런트와 백엔드에 걸쳐 따라가야 하면 처음부터 `explorer` 서브에이전트에 맡기고, 보고가 올 때까지 코드를 읽거나 검색하지 않는다**([규칙과 예외](docs/SUBAGENTS.md#shared-rules-claude-code-and-codex)). 코드 파일을 추가·삭제하거나 용도를 바꾸면 `tools/codeindex/descriptions.json`을 갱신하고 `node tools/codeindex/build.js`를 실행한다.
- 공유 객체·동작을 바꾸면 프런트와 백엔드를 모두 확인한다. `frontend/src`의 공유 CommonJS 모듈에는 배열 구조 분해, 전개(`...`), `for...of`를 쓰지 않는다. 백엔드가 require하는 프런트 파일은 Docker에 포함되는 `frontend/src/` 바로 아래에 둔다.
- 프런트 코드·공유 코드·프런트 빌드 입력을 바꾸면 `node scripts/run-logged.js frontend-build`를 실행하고 종료 코드와 로그 경로를 확인한다. 백엔드 전용 변경과 문서 변경은 이 빌드를 생략한다. **자동 테스트, 서버 실행·재시작, 브라우저·Lab 확인은 사용자가 명시 요청한 범위에서만 한다.** 다른 문서나 스킬의 기본 검증 절차에도 이 기준이 우선한다. UI·비주얼 결과 확인은 에이전트가 직접 하지 않고 사용자에게 맡기며([UI·비주얼 결과 확인](docs/DEVELOPMENT.md#ui비주얼-결과-확인)), 구현 후 변경 사항과 확인할 화면·경로를 보고할 때 **Lab에서 확인할 수 있는 항목이면 무조건 클릭 가능한 전체 Lab 링크(`http://localhost:3000/?lab&...`)를 함께 제시한다.**
- 코드 수정은 [코드 스타일](docs/DEVELOPMENT.md#코드-스타일), 테스트 작성·실행은 [테스트](docs/DEVELOPMENT.md#테스트), 설치·서버·버전 작업은 [로컬 개발과 버전](docs/DEVELOPMENT.md#로컬-개발과-버전)을 따른다. 여러 파일 탐색·독립 구현·요청받은 테스트를 위임할 때는 [서브에이전트](docs/SUBAGENTS.md)를 따른다. 작은 작업과 공유 핫 파일은 메인 세션이 맡는다.

## 작업별 문서

| 작업 | 먼저 볼 곳 |
| --- | --- |
| 메모 확인·반영, 음성 메모 | [메모 절차](docs/MEMO.md). 일반 메모 요청은 다섯 출처 모두를 확인한다. |
| 새 몬스터 설계 | [변칙 개체 설계](docs/ENEMIES.md#variant-design). 새 몬스터 추가 시 [이미지 Web UI 등록](docs/IMAGE_PROCESSING_WORKFLOW.md#새-콘텐츠의-스프라이트-등록)까지 함께 완료한다. |
| Lab 화면, 새 스킬·주문·증강 | [Lab](docs/LAB.md). 새 항목은 [등록 절차](docs/LAB.md#new-content)와 [이미지 Web UI 등록](docs/IMAGE_PROCESSING_WORKFLOW.md#새-콘텐츠의-스프라이트-등록)을 필수로 거친다. |
| Lab 메모 확인·수정, `/lab-check`, `$lab-check` | [Lab](docs/LAB.md), [lab-check 스킬](.agents/skills/lab-check/SKILL.md) |
| 증강 제작·개편, 스킬·증강 규칙 변경 | [증강 규칙](docs/AUGMENT_RULES.md). 규칙 변경 시 [총람](docs/AUGMENT.md)도 갱신한다. |
| 플레이어에게 보이는 설명 | [설명 문구](docs/DESCRIPTION_STYLE.md). 조작 안내·힌트 문구는 요청 없이 넣지 않는다. |
| 시너지 설명·검토·설계 / 태그·필요 개수 | [시너지 검토](docs/SYNERGY_REVIEW.md) / [시너지 태그·조정](docs/SYNERGY_TAG_REVIEW.md) |
| 진행·보스·스폰 / 적 패턴에 의존하는 설계 | [PvE 로드맵](docs/PVE_ROADMAP.md) / [적 도감](docs/ENEMIES.md) |
| 솔로 엔진·서버 전투 경로·멀티플레이 | [전투 엔진과 서버 구조](docs/DEPLOY.md#architecture) |
| 증강 성장·적 체력 / 재미·판 구조·메타 성장(보류) | [DPS 실험](docs/PVE_DPS_EXPERIMENT.md) / [재미 방향](docs/FUN_DIRECTION.md) |
| 이펙트 / 픽셀 아트·새 콘텐츠 스프라이트 | [이펙트](docs/EFFECT_DESIGN.md) / [이미지 Web UI와 등록](docs/IMAGE_PROCESSING_WORKFLOW.md)부터 읽고 [픽셀 아트](docs/PIXEL_ART_WORKFLOW.md)를 따른다. Web UI 이미지를 게임에 연결할 때는 반드시 [게임 코드 연결 전 프레임 자세 확인](docs/IMAGE_PROCESSING_WORKFLOW.md#게임-코드-연결-전-프레임-자세-확인)을 거친다. 캐릭터·프레임·이펙트를 추가·변경하면 [아트 카탈로그](docs/art-catalog/README.md)도 갱신한다(`node tools/art-catalog/build.js`). ImageGen은 명시 요청 시에만 사용한다. |
| Gemini 프롬프트·첨부 | [Gemini 전달 절차](docs/GEMINI_PROMPT.md). 짧은 코드 조각을 넘겨 코드 작성도 맡긴다. |
| 통계·스코어보드 | [운영 명령](docs/OPERATIONS.md) |
| 푸시·배포 요청 / 배포판 접속·동작 장애 | [푸시 및 배포 체크리스트](docs/DEPLOY.md#푸시-및-배포-체크리스트-haiku-서브에이전트용)(Haiku 위임 가능) / [배포 사이트 점검](docs/DEPLOY.md#배포-사이트-점검) |

## 커밋·배포·세션

- 게임에 반영되는 수정을 하나 마칠 때마다 `frontend/VERSION_HISTORY.md` 맨 위에 새 `## v<표시-버전>` 항목을 추가해 최소 `0.0.0.1` 이상 올리고 `npm run version:sync --prefix frontend`로 동기화한다([규칙](docs/DEVELOPMENT.md#게임-버전-판정과-갱신) 0번). 여러 수정을 한 버전에 묶거나 `## 미출시`에 쌓아두지 않는다.
- 커밋·푸시 전에 [게임 버전 판정과 갱신](docs/DEVELOPMENT.md#게임-버전-판정과-갱신)을 따른다. 미세 조정은 네 번째 숫자(리비전), 작은 수정은 패치를 자동으로 올린다. 큰 변경이나 출시 단계 전환은 사용자에게 목표 버전을 확인한 뒤 진행한다.
- `main`에서 작업한다. 새 브랜치는 사용자 허락을 받아 만든다. 큰 변경(기능, 밸런스, Lab 메모 반영, 여러 파일에 걸친 수정)은 완료하면 커밋하고 `node scripts/run-logged.js push-main`으로 푸시한다. 테스트 실패 시 푸시 전에 먼저 알린다. [커밋 전 확인과 보고](docs/DEVELOPMENT.md#커밋과-pr)를 따른다.
- 자격 증명을 커밋하거나 추적 중인 `backend/node_modules/`를 수정하지 않는다. 사용자가 배포를 요청한 경우에만 `node scripts/deploy.js`로 `release`를 갱신한다. 배포 장애 요청은 위 점검 절차로 바로 확인한다.
- `AGENTS.md`와 `.claude/` 설정은 사용자 요청 시에만 수정한다. 로그·세션 전환·압축·작업 보류("pending에 넣어줘/처리해줘" → 루트 `PENDING.md`에 진행 중 항목 추가)는 [세션과 로그](docs/DEVELOPMENT.md#세션과-로그)를 따른다.
