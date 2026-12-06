# 메모 반영 가이드 (플레이 음성 메모 + Lab 메모)

사용자가 “메모 구현해 줘”, “메모해 놓은 것 고쳐 줘”, “메모 확인해 줘”, “음성 메모 반영해 줘”, “플레이 메모 봐 줘”처럼 말하면 이 문서대로 진행한다. 사용자가 범위를 좁히지 않았다면 아래 표의 메모 출처 **다섯 곳을 모두** 본다. “Lab 메모”는 몬스터 메모만이 아니라 피드백·새 아이디어·**증강 아이디어 초안**까지 포함한다.

**시작할 때 항상 `node tools/memo/pending.js`를 실행한다.** 여섯 출처의 남은 메모를 한 번에 출력한다(읽기 전용, 긴 글 전체는 `--full`). 보고에는 출처마다 처리 결과를 적고, 0건인 출처도 “0건”이라고 적어 빠뜨리지 않았음을 보인다.

## 1. 메모가 있는 곳

| 종류 | 파일 | 처리 규칙 |
| --- | --- | --- |
| 플레이 메모 (T 또는 피드백 버튼) | `backend/logs/play/memos.jsonl` (한 줄에 메모 하나) | 이 문서 |
| 메모 스크린샷 | `backend/logs/play/<memo.screenshot>` (`shots/…png/jpg`) | 글만으로 대상이나 상황을 알 수 없을 때만 Read로 열어 본다 |
| 그 판의 전체 기록 | `backend/logs/play/index.jsonl` → `file`, 메모의 `player`·`runStartedAt`로 찾는다 | 메모 앞뒤 상황(받은 피해, 적 구성, 증강)을 확인할 때 |
| Lab 몬스터 메모 | `ENEMY_NOTES.json` | [LAB.md](LAB.md) + `.agents/skills/lab-check/SKILL.md` (완료 메모 삭제 규칙 포함) |
| Lab 스킬/주문/증강 피드백 | `tools/feedback/feedback.json` | `.agents/skills/feedback-workflow/SKILL.md` (반영 후 삭제) |
| Lab 증강 초안 (열람 완료·적용 요청) | `AUGMENT_IDEAS.json` | 아래 “증강 초안” |
| 플레이어 리뷰 (배포판 리뷰 창, 리뷰 1건 = 코인 1개) | `tools/reviews/reviews.json` (gitignore) | 아래 “플레이어 리뷰” |
| Lab 새 아이디어 메모 | `LAB_IDEAS.json` (`[{tab, text, at}]`, `tab`은 `enemy`/`skill`/`spell`/`augment`) | 아래 “새 아이디어 메모” |

`backend/logs/`는 gitignore 대상이다. `memos.jsonl`은 게임이 계속 덧붙이는 파일이다. 반영이 끝난 메모 줄만 지우고(아래 “수정 후 삭제”), 다른 줄은 손대지 않는다.

개발 환경에서 **T**(한글 자판 **ㅅ**)는 피드백 창을 열고 텍스트 입력란에 바로 포커스를 둔다(음성 입력 없음). 화면의 **피드백** 버튼으로도 같은 창을 연다. 창에 보유 증강 목록이 있어 관련 증강을 여러 개 눌러 고르면 메모에 `pickedAugments`(증강 id 배열)로 함께 저장된다. 피드백 창에서 **Esc**를 누르면 저장하고 닫힌다. 플레이 중 **Esc**는 일시정지 메뉴를 연다.

### 플레이어 리뷰: `tools/reviews/reviews.json`

배포판 플레이어가 보낸 리뷰는 Atlas `tourne_sabre.reviews`에 쌓인다(`POST /reviews`). 메모 확인 전에 `node tools/reviews/pull.js`로 새 리뷰를 로컬 `tools/reviews/reviews.json`에 가져온 뒤 `node tools/memo/pending.js`를 실행한다. `--mark-read`를 붙이면 가져온 리뷰를 Atlas에서 `read`로 표시한다. `pending.js`는 로컬 파일에서 `status`가 `new`인 것만 보여 준다. 처리한 리뷰는 해당 항목의 `status`를 `read`로 바꾼다. 플레이어 글과 `deviceId`가 들어 있으므로 커밋하지 않는다.

### 새 아이디어 메모: `LAB_IDEAS.json`

Lab 어느 탭에서든 우하단 **+** 버튼이나 **⌘+=**(Ctrl+=, 한글 자판·다른 입력창 안에서도 동작)를 누르면 입력창이 열리고 바로 포커스된다. **Enter**로 저장, Esc로 닫으면 원래 입력하던 칸으로 포커스가 돌아간다. 기존 항목에 대한 메모가 아니라 *새로 만들 몬스터·스킬·주문·증강 아이디어*다. 새 항목이 하나 저장될 때마다 배열 끝에 `{tab, text, at}`이 붙는다(`POST /lab/ideas`, `GET /lab/ideas`; 운영 환경에서는 403).

- 메모 반영 요청 때 함께 읽는다. 바로 구현하기보다 설계 제안(이름·효과·수치·필요한 미술 리소스)으로 정리해 사용자에게 확인받는 것이 기본이다. 사용자가 “아이디어도 만들어 줘”처럼 구현을 요청하면 해당 탭의 추가 규칙(LAB.md, [DESCRIPTION_STYLE.md](DESCRIPTION_STYLE.md), 스프라이트 체크리스트)을 따른다.
- 구현·검증이 끝난 아이디어는 `LAB_IDEAS.json`에서 지운다. 미구현·보류 아이디어는 원문 그대로 둔다.

### 증강 초안: `AUGMENT_IDEAS.json`

Lab의 **증강 아이디어** 탭(`?lab&tab=augmentIdea`)에서 사용자가 효과 문구를 고치고 피드백·등급·상태를 남기는 초안 목록이다.

- 파일이 크므로 `reviewed === true`, `status === 'apply'`, 또는 `feedback`이 있는 항목을 스크립트로 뽑아 본다.
- 전체화면으로 연 초안에는 `reviewed: true`가 저장되며 목록에 **✓ 열람 완료**가 표시된다. 메모 구현 요청 때는 열람 완료 초안을 상태에 관계없이 모두 구현 대상으로 삼는다. 기존 `apply`(적용 요청)도 구현 대상이다.
- 구현할 때 `effect`와 `feedback`을 함께 반영한다. 사용자가 번호나 이름을 지정해 구현을 요청하면 열람 여부와 상태에 관계없이 따른다. 열람 표시가 없는 `review`(기본)·`hold` 항목에 질문이 있으면 답하고 사용자 문구는 그대로 둔다.
- 구현 전에 기존 증강과 겹치는지 확인하고, 등급(`tier`)이 비어 있으면 제안한다. 설명 규칙([DESCRIPTION_STYLE.md](DESCRIPTION_STYLE.md))·`vals` 계수(LAB.md)·스프라이트 체크리스트를 따른다.
- 구현·검증이 끝난 항목은 파일에서 지운다. 작업 중 사용자가 바꾼 항목은 보존한다.

### 처리 기록: `backend/logs/play/memos.handled.jsonl`

이미 처리한 플레이 메모는 이 파일에 한 줄씩 남긴다. 메모의 `at`이 키다.

```json
{"at":"2026-11-29T15:47:47.555Z","status":"done","summary":"유체화 시전 시 파란 원 제거","handledAt":"2026-11-30","files":["frontend/src/mapdraw.js"]}
```

- `status`: `done`(구현·검증 완료), `partial`(일부만, `summary`에 남은 것), `skipped`(정보성이거나 사용자가 보류), `question`(사용자 답이 필요함).
- 다음 요청 때는 이 파일에 `done`/`skipped`로 없는 메모만 대상으로 삼는다. `partial`/`question`은 다시 본다.

### 수정 후 삭제

**구현과 필요한 빌드가 끝나면 완료한 메모를 즉시 삭제한다.** 별도 승인이나 추가 검증을 기다리지 않는다. 원본에 `done` 항목을 남겨 두지 않는다.

- 플레이 메모: `memos.jsonl`에서 그 줄을 지우고 스크린샷 파일도 지운다. 무엇을 했는지는 처리 기록 파일에 남긴다. 파일을 다시 쓰기 직전에 새로 읽어서, 그 사이 게임이 덧붙인 줄을 날리지 않는다.
- Lab 몬스터 메모(`ENEMY_NOTES.json`), 스킬/주문/증강 피드백(`tools/feedback/feedback.json`), 아이디어(`LAB_IDEAS.json`), 증강 초안(`AUGMENT_IDEAS.json`, Lab의 `POST /lab/augment-ideas/delete`나 파일 직접 수정): 반영한 항목을 지운다.
- 남기는 것: 일부만 반영했거나(`partial`) 사용자 답이 필요하거나(`question`) 보류한 메모, 작업 도중 사용자가 고친 메모. 일부만 반영한 메모는 남은 부분만 남기지 말고 원문 그대로 둔다.
- 보고에 지운 메모 목록을 적는다.

## 2. 진행 순서

1. **동시 작업 확인.** `git status`, `git log -5`, 같은 폴더에서 돌고 있는 다른 세션을 확인한다. 다른 세션이 이미 맡은 메모(예: 그 세션 제목·최근 커밋과 같은 주제)는 건드리지 않고 보고에 적는다. 남의 미커밋 변경은 되돌리지 않는다.
2. **새 메모 모으기.** `node tools/memo/pending.js`로 다섯 출처(플레이 메모, `ENEMY_NOTES.json`, `tools/feedback/feedback.json`, `LAB_IDEAS.json`, `AUGMENT_IDEAS.json`의 열람 완료·적용 요청 초안)를 모두 읽는다. 증강 초안은 수가 많아도 건너뛰지 않는다. 양이 많으면 출처별로 나눠 진행하되 처음 보고에서 전체 목록과 진행 순서를 밝힌다. 스크린샷은 메모 글과 `augments`·`offer`·`screen` 같은 필드로 대상을 정할 수 없을 때만 열어 본다(증강 선택 화면 등 HTML UI는 스크린샷에 찍히지 않는다). 메모의 `lv`, `augments`, `threat`, `mode`가 무엇을 말하는지 좁히는 데 도움이 된다.
3. **해석.** 음성 받아쓰기라 오타가 많다. 아래 용어집과 메모 당시 `augments`로 실제 대상을 정한다. 같은 말이 두 번 반복된 건 한 번으로 본다. 해석이 갈려서 설계가 달라지는 경우에만 사용자에게 묻고, 나머지는 가장 그럴듯한 해석으로 진행한 뒤 보고에 “이렇게 이해했다”를 적는다.
4. **코드 위치 찾기.** `explorer` 서브에이전트(모델은 [SUBAGENTS.md](SUBAGENTS.md)의 현재 도구별 설정)에게 메모 목록을 한 번에 주고 메모별 `file:line`과 “최근 커밋/미커밋 변경에 이미 반영됐는지”를 받는다.
5. **비슷한 메모끼리 묶어 에이전트에 나눠 맡기기.** 메모 수정 요청을 받으면 메모를 주제·파일이 비슷한 것끼리 묶고(예: 같은 증강군, 같은 적, Lab 화면, 이펙트, UI), **묶음마다 에이전트 하나**를 띄워 맡긴다. 같은 묶음의 메모는 같은 에이전트가 함께 고치고, 메모를 묶음 없이 한 에이전트나 메인 세션에 몰아주지 않는다. 묶음을 별도 스레드로 띄우지 않고 이 스레드 안의 서브에이전트로 띄운다. 처음 보고에 묶음 목록(묶음 → 메모 → 맡은 에이전트)을 적는다.
6. **나눠서 고치기.** [SUBAGENTS.md](SUBAGENTS.md)를 따른다. 같은 파일(`mapdraw.js`, `gameRules.js`, `skills.js`, `skillBook.js` 등)에 몰린 메모와 이펙트·픽셀 아트 판단은 메인 세션이, 다른 작업과 파일이 겹치지 않는 독립 기능은 `implementer`(Claude Code는 Sonnet, Codex는 GPT-6 Luna · high)가 맡는다. 맡길 때 손대면 안 되는 파일 목록을 같이 준다.
7. **관련 규칙.** 이펙트는 [EFFECT_DESIGN.md](EFFECT_DESIGN.md), 픽셀 아트는 [PIXEL_ART_WORKFLOW.md](PIXEL_ART_WORKFLOW.md), 설명 문구는 [DESCRIPTION_STYLE.md](DESCRIPTION_STYLE.md), 진행·보스·스폰 구조는 [PVE_ROADMAP.md](PVE_ROADMAP.md).
8. **빌드·삭제·테스트.** [공통 검증 규칙](../AGENTS.md#코드-변경과-검증)과 [테스트 작성 기준](DEVELOPMENT.md#테스트)을 따른다. 구현과 필요한 빌드가 끝난 메모는 [수정 후 삭제](#수정-후-삭제) 절차에 따라 지운다. 테스트 실행은 요청받았을 때만 `test-runner`에 맡긴다.
9. **눈으로 확인 (요청받았을 때).** 개발 서버(:3000, `.claude/launch.json`의 `frontend-dev`)를 띄워 Lab에서 해당 적·스킬·증강을 직접 본다. 요청이 없으면 보고에 확인할 Lab 경로(`?lab&tab=…&item=…`)만 적는다. 백엔드 변경은 `GET /map/player`가 비어 있을 때 supervisor가 재시작해야 반영된다. 사용자가 플레이 중이면 재시작을 강제하지 않는다. 사용자도 :3000을 쓰므로 이미 떠 있던 개발 서버는 끄지 않는다.
10. **기록·보고.** 처리 기록 파일에 메모별 결과를 남긴다. 보고는 메모별로 “메모 → 이해한 내용 → 바꾼 것 → 확인 방법”을 짧게, 그리고 못 한 것·확인 못 한 것을 따로 적는다. 마무리는 [공통 커밋 규칙](../AGENTS.md#커밋배포세션)을 따른다.

## 3. 자주 놓치는 것

- **화면에 안 보이는 원인이 서버 필드일 수 있다.** 그리기 코드가 `h.redSabre` 같은 필드를 쓰면, 그 필드가 `enemies.js`의 `state()` 직렬화(`hazards:…compactObj({...})`)에 실제로 들어가는지 확인한다. 2026-11-30 거울 결투가 칼 휘두르기가 이 이유로 한 번도 그려지지 않았다.
- 사용자가 “다시 말하지만”이라고 하면 전에 고친 게 실제 화면에 반영되지 않았다는 뜻이다. 코드만 보지 말고 Lab에서 직접 본다.
- 효과는 본체 검뿐 아니라 추가 검(칼날 성운 `sk-nebula-*`, `back` 등)에도 적용되는지 확인한다.
- 플레이어 회복·버프에 원형 이펙트를 새로 넣지 않는다(EFFECT_DESIGN 1번).
- 설명 문구에 “~할 때 쓴다” 같은 활용 조언을 넣지 않는다.

## 4. 음성 받아쓰기 용어집

받아쓰기에서 자주 틀리는 말과 실제 대상. 새로 확인한 것은 여기에 더한다.

| 메모에 적힌 말 | 실제 | 코드 id |
| --- | --- | --- |
| 유채화 | 유체화 (주문) | `ghost` |
| 검품, 검풍 (유체화와 함께) | 폭풍의 궤적 증강의 장판 | `stormTrail` |
| 검풍 (돌진과 함께) | 후퇴 검풍 | `retreatGust` |
| 소형 칼, 소형 카레 | 칼날 성운의 작은 검 (다른 후보: 검왕의 행진) | `nebula` / `kingsMarch` |
| 검 휘두르는 정예병, 부채꼴 정예병 | 거울 결투가 | `duelist` |
| 포탑으로 텔포 | 자력 도약 | `magnetLeap` |
| 회복 주문 | 회복 | `heal` |
| 개구리다, 개구림 | 구리다 (보기 안 좋다) | — |
| 개사기, 개삭 | 너무 강하다 (너프 요청) | — |
| 검 끝 | 칼끝 일격 등 검 끝 증강 (`tipGlow`) | `tip`, `quake`, `critTip`, `tipWatch` |
