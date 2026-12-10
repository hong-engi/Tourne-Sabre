# 메모 작업 인계 (2026-12-10 분류)

Lab 몬스터 메모와 플레이 메모를 세션별로 나눈 목록이다. 새 세션은 맡은 묶음만 읽고 진행한다. 원문은 `ENEMY_NOTES.json`(몬스터 id가 키)과 `backend/logs/play/memos.jsonl`에 있으며, 이 문서와 다르면 원문이 우선이다. 처리·삭제 규칙은 [MEMO.md](MEMO.md)를 따른다.

- 코드를 고치는 묶음(B, D)은 한 번에 하나씩 진행한다. 같은 파일을 고칠 가능성이 높다. C의 프롬프트 준비는 병행할 수 있다.
- 한 메모가 두 묶음에 걸치면 모든 부분이 끝날 때까지 원문을 지우지 않는다.
- 끝난 항목은 이 문서에서 지운다. 모두 끝나면 문서와 [목록](README.md)의 링크를 지운다.

## B. Web UI 이미지 작업

[이미지 Web UI와 등록](IMAGE_PROCESSING_WORKFLOW.md)부터 읽는다.

아래 항목은 Web UI 등록을 마쳤다(`미제작`). 사용자가 원본을 만들어 오면 가공하고 게임에 연결한다. 규격은 [2026-12-10 메모 반영 등록](EFFECT_IMAGE_PLAN.md#2026-12-10-메모-반영-등록)에 있다.

- **진자 파수병 `pendulum`**: 720. 연결할 때 `mapdraw.js`의 `drawSlashScar`를 대체한다.
- **거울 결투가 `duelist`**: 721~724.
- **시계탑 대심판관 `clockJudge`**: 725~727. 연결할 때 받은 그림에서 몸 중심을 직접 재고 `mapdraw.js`의 대심판관 위치 보정(`judge`)을 그 좌표로 바꾼다.

## C. Gemini 재설계

[Gemini 전달 절차](GEMINI_PROMPT.md)를 따른다. 용광로 스테이지는 개별 몬스터가 아니라 전체를 함께 설계한다.

프롬프트와 첨부는 `output/gemini/forge-stage/`에 준비했다(2026-12-10). 1번의 답을 받은 뒤 2·3번을 보낸다. 4번(화로 도롱뇽)은 적용을 마쳤다. 코드가 바뀌면 `node output/gemini/forge-stage/build.js`로 첨부를 다시 만든다.

진행 상태(2026-12-10): 세 답을 `output/gemini/forge-stage/`의 `stage-answer.md`, `forge-answer.md`, `scrapper-answer.md`에 저장했다.

- **1단계(벽, 기존 적 조정, 고철 포격장)**: 코드를 넣었고 문법 검사와 프런트 빌드를 통과했다. 테스트와 플레이 확인은 하지 않았다. `enemies.js`와 `bestiary.js`의 diff 검토, `ENEMIES.md` 갱신, 커밋이 남았다.
- **2단계(용광로 대포)**: 시작 전. `batable`, `batShot`, `SLAG_BAT_*`, `slagHitsForge`도 이때 지운다. `once: true` 지원, 움직이는 장판의 전송, 클라이언트가 쓰는 `forge`의 phase 이름(`vent`, `cooled`)은 확인하지 않았다.
- **3단계(고철 포수)**: 시작 전. 벽 함수는 초안 대신 1단계의 `currentObstacles`, `traceBouncePath`를 쓴다. 초안의 `staggerUntil`은 적의 경직 시간과 겹치므로 이름을 바꾼다. 예고선에는 `fixedLength: true`가 필요하다(거대 개체의 길이 배율).
- 광란·거대 배율과 속성 치환은 `addHazard`, `addShot`, `variants.js`가 처리하므로 초안의 곱셈을 뺀다. AI가 따로 둔 타이머는 자동으로 줄지 않는다.
- 설계와 다른 점: 플레이어 투사체는 기둥을 통과한다. 냉각은 `smith` 1.4초, `valveKnight` 1.7초로 정했다.

- **용광로 대포 `forge`**: 전면 재설계한다. 문제는 지나치게 쉬운 난이도다.
- **고철 포격장 `scrapCaptain`**: 이 스테이지 전체를 재설계해 달라는 메모다. “칼로 되칠 수 있는 것”을 바꾸라는 재촉도 있어 재설계 전에 먼저 처리할 수 있다.
- **고철 포수 `scrapper`**: 재설계한다. 지금은 벽이 너무 적으므로 스테이지에 벽을 많이 추가한다.

## D. 사용자와 함께 정할 것

방향은 2026-12-10에 모두 정했다. 남은 일은 아래와 같다. 규격과 연결할 때 주의할 점은 [불길·풀무 대장장이·뿌리 왕관](EFFECT_IMAGE_PLAN.md#불길풀무-대장장이뿌리-왕관)에 있다.

- **검별 피격 이펙트** (플레이 메모 `2026-12-09T14:40:58.889Z`): 노란 치명타와 종루의 검은 구현했다. 나머지 검은 [검별 대표색](EFFECT_DESIGN.md#검별-대표색)을 바탕으로 하나씩 사용자와 정한다.
- **불씨 풀무병 `bellows`, 고철 굴림꾼 `roller`**: 불길 728의 원본을 기다린다.
- **플레이어 화상** (`bellows` 메모): `output/gemini/player-burn/`의 프롬프트와 스크린샷 3장을 Gemini에 보내고, 받은 코드를 `debuffFx.js`의 `drawBodyFlames`에 적용한다.
- **풀무 대장장이 `smith`**: 729~732의 원본을 기다린다. 불똥 탄의 크기는 키웠다.
- **뿌리 왕관 `rootcrown`**: 733~742의 원본을 기다린다. 전장은 반지름 620으로 넓혔다.

## 바로 구현: 남은 일반 몬스터 3건

메모 원문은 `ENEMY_NOTES.json`에 있다. 줄 번호는 2026-12-10 기준이며 밀렸을 수 있으니 심볼로 찾는다. 작은 수정이므로 서브에이전트 없이 새 세션 하나에서 처리한다.

- **회수칼 투척수(`sickler`)**: 출혈 틱에서만 마름모 타격 이펙트를 없앤다. 직접 타격 이펙트와 출혈 피해는 유지한다. 틱의 source는 `sickler:bleed`다. `enemies.js`의 `stepBleeds`(989), 직접 타격(2723). 마름모를 그리는 프런트 경로는 아직 찾지 못했다.
- **풍선 등짐꾼(`balloon`)**: 부푸는 중에도 풍선이 본체를 따라가게 하고, 생성될 때의 흰 빛을 없앤다. `bestiary.js`의 `inflate`·`regrowAt`(930)과 `followParent`(2284), `mapdraw.js`의 부푸는 풍선(4399). 흰 빛은 일반 스폰 글로우(4236)로 추정한다. 멈춰 보이는 원인은 확인하지 못했다.
- **장창 파수꾼(`lancer`)**: 공격할 때만 창을 꺼내고 그전에는 숨긴다. `bestiary.js`의 `heldLength`(315)와 `unarmed`(395, 414), `collisions.js`의 창 충돌(112), `enemies.js`의 `spearReach`·`spearReadyAt`(4327), `mapdraw.js`의 `spearDraw`(4539). 관련 테스트는 `collisions.test.js`(59, 84).

## 정리할 메모

- 플레이 메모 `2026-12-09T14:39:44.881Z`(`t`)와 `2026-12-09T14:41:49.221Z`(`ㅅ`)는 내용이 없다. 단축키 오입력으로 보인다.
- `variant:fire`, `variant:frenzy`, `variant:toxic`은 `done` 상태다. `variant:split`(2~4마리 무작위)은 [적 도감](ENEMIES.md)에 이미 적혀 있다. 네 건 모두 코드에서 반영을 확인한 뒤 지운다.
