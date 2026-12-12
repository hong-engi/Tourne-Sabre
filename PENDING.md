# ArcBlade 남은 일 — 2026-12-12 정리

다음 세션은 `AGENTS.md` 먼저 읽을 것.
기준: `release` = `14461fba` (`v0.8.5`), `main` = `f361d2b74` (`v0.9.0`), 로컬 워킹트리 `v0.10.21.80` 진행 중(미커밋).

## 1. 도박사 초월 룰렛 3종 (진행 중 — 2026-12-12, 워킹트리 미커밋)
기존 `파멸의 룰렛(doomRoulette)` 개편 + 신규 초월 2종 `블라인드 룰렛(blindRoulette)` · `운명의 발판(fateFloorRoulette)` 작업 진행 중.

#### 현재까지 반영된 것 (로컬 워킹트리, `frontend-build` 통과)
- **엔진·규칙**: `backend/src/game/rouletteEngine.js`, `frontend/src/gameRules.js`, `skillEngine.js`, `skillPeriodicSynergy.js`, `skillDefense.js`, `skillCombatHooks.js`, `enemyCombat.js`, `progression.js`, `enemySnapshot.js`, `enemies.js`, `gameplayTransport.js`, `lab.js`
  - `doomRoulette`: 25초마다 전투 일시정지 대형 룰렛(클릭/스페이스 브레이크). 황금 잭팟(4효과 동시+경험치, 회복/무적 없음), ×2 충전(최대 ×8), 대파멸 폭발(보스 2초 기절), 파멸의 범퍼카(체력 200% 보호막 유지 동안 이속 2배·충돌 면역·박치기 폭발·파괴 시 대폭발+1초 무적), 중력 붕괴, 광란의 심판(8초간 전 스킬/주문 쿨 초기화).
  - `blindRoulette`: 12초마다 1.8초 화면 중앙 반투명 톱니 룰렛(실시간). 회전 중 톱니 날(`r=170~350`)이 0.22초마다 적 75% 피해+투사체 파괴. 황금 잭팟(룰렛 원판 자체 투사체 발사+경험치), 섬광 파쇄(플레이어 중심 충격파+원판 8조각 파쇄), 생명의 축복(5초 초당 5% 재생+밀쳐내기), 연쇄 벼락, 암흑 실명.
  - `fateFloorRoulette`: 6초마다 기사 발밑 원형 룰렛 발판(`radius=380`, 폭발/빙결 범위 1:1 일치). 황금 잭팟(8방향 전방위 광선+대폭발+경험치), 파멸 광선, 발밑 대폭발, 추적 낙뢰, 빙결 발판(보스 포함 2.5초 빙결).
- **UI·VFX·Lab**: `frontend/src/rouletteOverlay.js`, `skillCasts.js`, `frameUpdater.js`, `canvas.js`, `map.js`, `CodexLab.js`, `mapdraw.js`, `skillZoneFx.js`, `drawEffects.js`, `augmentIcon.js`, `augmentGroups.js`, `synergies.js`, `codexScenario.js`, `docs/AUGMENT.md`
  - 한글 텍스트 제거(아이콘+숫자 배수만), 3종 스프라이트 실제 칸 경계 각도 1:1 정렬(행운은 추첨 확률 `prob`에만 반영), 칸 내부 아이콘 확대+어두운 음각 소켓, 테두리 징/룬에 걸쳐지는 바늘, 저해상도 확대 폭발 대신 다중 링 클러스터(`spawnExplosionCluster`) 적용.
- **스프라이트 (Nano Banana 생성·가공, `frontend/src/assets/pixel/augments/`)**:
  - `1229-augment-hud-blind-roulette.png` (32×32), `1230-augment-hud-fate-floor-roulette.png` (32×32), `1231-roulette-center-emblem.png` (64×64), `1232-roulette-pointer-pin.png` (32×32)
  - `1233-doom-roulette-wheel.png` (256×256, 톤다운), `1234-blind-roulette-wheel.png` (512×512, 다크판타지 보석 톤 팔레트 스왑), `1235-fate-floor-roulette-wheel.png` (512×512, 고밀도 마법진 원판 재생성)

#### 이어서 할 일
1. Lab 최종 확인 및 비주얼/밸런스 추가 수정:
   - `http://localhost:3000/?lab&tab=augment&item=doomRoulette`
   - `http://localhost:3000/?lab&tab=augment&item=blindRoulette`
   - `http://localhost:3000/?lab&tab=augment&item=fateFloorRoulette`
2. `frontend/art-source/effect-image-plan/manifest.json`의 `1229~1235` 항목(`1233` 256 / `1234` 512 / `1235` 512) 점검 후 `node tools/effect-images/chatgpt-batch.js --check --only 1229-...` 통과 확인.
3. 완료 시 `frontend/VERSION_HISTORY.md` 새 버전 추가 → `npm run version:sync --prefix frontend` → `node scripts/run-logged.js frontend-build` → `main` 커밋 및 `node scripts/run-logged.js push-main`.
4. 증강 밸런스 작업 시 `doomRoulette`·`blindRoulette`·`fateFloorRoulette` 3종 채점 반영.

## 1-2. 카지노 로얄 (`casinoRoyale`) 개편 및 슬롯 이펙트 (진행 중 — 2026-12-12, 워킹트리 미커밋)
초월 증강 `카지노 로얄`의 7초 상시 로테이션·파산 위기 개편·`럭키 777` 추가·단일 슬롯 릴 연출 및 설명 아이콘 연결 작업.

#### 현재까지 반영된 것 (로컬 워킹트리 `v0.10.21.73`)
- **밸런스·백엔드**: `frontend/src/gameRules.js`, `backend/src/game/batch29.js`, `skillEngine.js`, `enemyCombat.js`, `enemySnapshot.js`
  - 7초 주기 · 7초 지속(공백 없음).
  - `황금 타임`: 확정 치명타 + 적별 0.5초마다 XP 6 결정 유지.
  - `올인 광풍`: 공전 검 2자루(`power 0.45`, `SK_BLADES.casinoAllIn` 등록) + 회전 1.35배 / 받는 피해 1.2배.
  - `블랙잭 처형`: 일반·정예 30% 처형 + 보스 대상 1초마다 170% 블랙잭 카드 유도 투사체 발사.
  - `파산 위기`: 7초간 모든 검 소멸(서버 `bladePoses` + 클라 `skills.js`) + 이동속도 25% + 무피격 조건 삭제 → 종료 시 반경 340, 550% 확정 대폭발 + 최대 체력 20% 회복.
  - `럭키 777` (7%, 행운 보정): 7초간 황금 타임 + 올인 광풍 동시 발동(받는 피해 증가 없음).
- **프런트 이펙트·설명 아이콘**: `frontend/src/skillCasts.js`, `skills.js`, `drawSprites.js`, `drawActors.js`, `drawEnemies.js`, `mapdraw.js`, `effectArt.js`, `skillZoneFx.js`, `DescriptionText.js`
  - 단일 슬롯 창(`1239`) 내부 클리핑 위에서 5종 로고(`1240`)가 2400ms(회전 1150ms 3바퀴 + 오버슈트 정지 1250ms) 동안 실제 세로 스크롤.
  - 규칙별 바디 네온 림·검날 글로우·한글 알림, 30% 이하 적 머리 위 스페이드 표식(`1236`), 보스 블랙잭 카드 투사체(`1235`), 파산 위기 카운트다운 호 + 마지막 1.5초 점선 원 예고.
  - 설명창 `{detail=...}` 5종(`황금 타임`·`올인 광풍`·`블랙잭 처형`·`파산 위기`·`럭키 777 (7%)`) 모두 `1240-casino-slot-symbols.png` 5프레임으로 연결.
- **스프라이트 (Gemini 배치 생성·가공, `frontend/src/assets/pixel/effects/`)**:
  - `1235-casino-blackjack-card.png` (48×48×4), `1236-casino-blackjack-mark.png` (48×48×1), `1239-casino-slot-frame.png` (64×64×1), `1240-casino-slot-symbols.png` (48×48×5).

#### 이어서 할 일
1. 다른 작업이 수정 중인 `frontend/src/augmentIcon.js` (`import/first`) 정리 완료 후 `node scripts/run-logged.js frontend-build` 통과 재확인.
2. Lab(`http://localhost:3000/?lab&tab=augment&item=casinoRoyale`)에서 5종 설명 아이콘 버튼·2400ms 슬롯 회전 연출·파산 위기/블랙잭/럭키 777 동작 최종 확인.
3. 확인 후 `main` 커밋 및 `node scripts/run-logged.js push-main`.

## 1-3. 보스 8종 챕터(필드) 타일·보스 방 디자인 개편 (진행 중 — 2026-12-12, 워킹트리 미커밋)
보스 8종별 챕터 필드 타일(마름모·헤링본·육각·부채꼴 등) + 팔레트 스왑 아레나 타일 + 보스 방 중앙 랜드마크 픽셀 아트 및 허름한 벡터 선 교체 작업.

#### 현재까지 반영된 것 (로컬 워킹트리)
- **설계 문서**: `output/gemini/boss-tiles/design-01.md` (Gemini 환경 아트 설계안).
- **챕터(필드) 타일 8종 v2 (`frontend/src/assets/pixel/terrain/1232, 1234, 1236, 1238, 1240, 1242, 1244, 1246`, 각 `512×128`)**:
  - Gemini 배치 생성 + 투명 여백·구분선 제거 크롭 + 심리스 보정 가공 완료(`pixel.py check` 통과).
  - 형태 구성: `swordsaint`(45° 마름모 점판암), `forge`(엇갈린 주철판), `rootcrown`(부엽토·뿌리), `gatekeeper`(정방형 화강암), `maestro`(사선 헤링본·다이아몬드 마루), `stormray`(육각 주상절리 현무암), `crab`(부채꼴 해안 석축), `centipede`(자줏빛 점막 노반).
- **보스 방 아레나 타일 8종 팔레트 스왑 (`1233, 1235, 1237, 1239, 1241, 1243, 1245, 1247`, 각 `512×128`)**:
  - 위 8종 필드 타일을 각 보스 방 분위기에 맞게 팔레트 스왑해 `processed/` 및 `frontend/src/assets/pixel/terrain/`에 반영 완료.
- **보스 방 중앙 랜드마크 8종 (`1248`~`1255`, `256×256` 투명 배경)**:
  - `manifest.json` 등록 및 `--check` 통과.
  - `sources/` 저장 완료(7/8): `1248-swordsaint-arena-center`, `1249-forge-arena-center`, `1251-gatekeeper-arena-center`, `1252-maestro-arena-center`, `1253-stormray-arena-center`, `1254-crab-arena-center`, `1255-centipede-arena-center`.
  - 미생성(1/8): `1250-rootcrown-arena-center`.
- **렌더러·연구소(Lab) 개선**:
  - `frontend/src/terrainArt.js`: `require()` → ES `import`로 타일 미로드 버그 수정, `drawArenaTerrain` 128px 4칸 팔레트 스왑 시트 자동 인식.
  - `frontend/src/arenaArt.js`: 8개 보스 `COLORS` 팔레트 동기화 및 `drawArenaOverlay` 분리(아직 임시 벡터 선 상태).
  - `frontend/src/EnemyLab.js`, `LabStage.js`, `mapdraw.js`: 몬스터 Lab 상단 `바닥 발판` 선택기 추가 및 기본(`auto`) 상태에서 해당 적/보스 테마 필드 타일 자동 표시.

#### 이어서 할 일
1. 미생성 1건 생성: `scripts/gemini-batch.sh --account 1,2,3 --only 1250-rootcrown-arena-center`.
2. 중앙 랜드마크 8종(`1248`~`1255`) `python3 tools/pixel/pixel.py process`·`check` 가공 후 `frontend/src/assets/pixel/terrain/`에 복사 및 `manifest.json` 갱신.
3. `frontend/src/arenaArt.js`에서 허름한 캔버스 벡터 선(`bellOverlay` 등 중앙 오버레이 및 `rimDetails` 짧은 선)을 제거하고, 8개 중앙 랜드마크 픽셀 이미지 + 깔끔한 보스 방 경계 연출로 교체.
4. `node scripts/run-logged.js frontend-build` 통과 확인 후 `http://127.0.0.1:3000/?lab=1&enemy=swordsaint` 등에서 8개 보스 방 최종 확인.

## 1-4. 상단 증강·시너지 버프바 (Phase 1·2 코드 완료, 아이콘 생성 진행 중 — 2026-12-12, 워킹트리 미커밋)
LoL 스타일 상단 중앙 버프바(30×30 정사각형 슬롯, 쿨타임/지속시간 시계방향 스위프·남은 초·스택 배지·하향 툴팁) 구현 및 동적·영구스택 증강 219종 상태 파이프라인 연결.

#### 현재까지 반영된 것 (로컬 워킹트리 `v0.10.21.80`, `frontend-build` 통과)
- **백엔드·프런트 상태 파이프라인**: `backend/src/game/augmentBuffs.js`, `enemyCombat.js`, `frontend/src/frameUpdater.js`, `buffBarState.js`, `canvas.js`
  - Phase 1: 기존 전용 아이콘 84종 + 시너지 4·9단계 보너스 11종 통합.
  - Phase 2A: 영구·누적 스택 11종(`bladeEdgeConvert`, `bladeHone`, `bloodiedBlade`, `bossPunch`, `collectorDream`, `creatorGift`, `giantEvolution`, `goldSupremacy`, `healVitalGrowth`, `legendarySword`, `smallWin`) 연결.
  - Phase 2B: 동적 증강 124종 연결 완료 — A1 생존·방어 18종, A3 2초+ 지속 버프 20종, A2 3초+ 주기·쿨타임 40종, A4 스택·충전·N회 카운터 46종(독립 상태 없는 변형 전용 5종 제외). 총 **219종** 상태 수집 완료.
- **UI·스타일**: `frontend/src/AugmentBuffBar.js`, `App.js`, `SkillBar.js`, `augment-picker.css`, `App.css`
  - 하단 `AugmentHud` 및 스킬바 위 `BonusSkillBar` 제거 → 상단 중앙 통합 버프바(`top: 10px`, 모바일 `.touch-ui`는 좌측 상단 `top: 112px`).
  - 전용 아이콘(`augmentIconSrc`)이 있는 증강만 표시(등급 보석 폴백·등급 테두리 색 미사용).
- **아이콘 생성·연결 현황 (`frontend/art-source/effect-image-plan/manifest.json`)**:
  - **시너지 보너스 9종 (`1283`~`1291`)**: 전원 생성 완료 및 **픽셀 변환 없이** `frontend/src/assets/pixel/effects/` 복사 + `AugmentBuffBar.js` (`SYNERGY_ART`) 연결 완료 (시너지 11종 전체 전용 아이콘 적용).
  - **영구 스택 2종 (`1292` `bladeEdgeConvert`, `1293` `bladeHone`)**: 생성 완료 및 **픽셀 변환 없이** `frontend/src/assets/pixel/augments/` 복사 + `augmentIcon.js` 연결 완료.
  - **미생성 등록 완료 133종 (`1294`~`1426`, `chatgpt-batch.js --check` 통과)**: 영구 스택 잔여 9종(`1294`~`1302`), A1 18종(`1303`~`1320`), A3 20종(`1321`~`1340`), A2 40종(`1341`~`1380`), A4 46종(`1381`~`1426`). 모두 픽셀 아트 제약 없이 30×30에서 식별 가능한 고대비 2D 아이콘 프롬프트(`attachments/buff-hud-style.png`)로 등록됨. (2026-12-12 20:20 기준 Gemini 계정 1·2·3 이미지 생성 한도 도달로 중단.)

#### 이어서 할 일
1. Gemini 계정 한도 초기화 후(또는 여유 계정으로) 미생성 133종(`1294`~`1426`)을 구간별 배치 생성 (`scripts/gemini-batch.sh --account 1,2,3 --only ...`).
2. 생성된 원본 PNG는 **픽셀 변환 없이** `frontend/src/assets/pixel/augments/`에 복사하고 `frontend/src/augmentIcon.js`에 import·`augmentArt` 매핑 추가(자동으로 상단 버프바 노출) → `node tools/art-catalog/build.js` → `VERSION_HISTORY.md`·`version:sync` → `frontend-build`.
3. 실플레이 상단 버프바가 2줄 이상 될 때 캔버스 보스 체력바(`frontend/src/drawEffects.js`)와 겹치는지 확인 후 필요 시 보스바 `y` 오프셋 조정.
4. (별도 세션 예정) 일시정지 화면(`PauseMenu`)의 보유 증강 스택/수치 표시 보강.

## 2. 증강 밸런스 (전체 재계산 필요)
1~29번 하향 초안과 1차 재채점 23장(`NERF_DRAFT.md`)은 반영됐으나, 이후 시너지 개편·성흔 15종 추가·스킬/증강 추가·수정(룰렛 3종, `생명의 닻` 폐기 등)이 누적됐고 기존 `audit` 나머지 906장도 옛 가정(회전 1.1초·지속 뺀 쿨 등) 기준이라 **전체 재계산·재채점이 필요함**.

#### 이어서 할 일
- 참고 문서: `tools/augment-audit/AUGMENT_HANDOFF.md`, `tools/augment-audit/RUBRIC.md`, `tools/augment-audit/NERF_DRAFT.md`.
- 최신 코드 기준으로 `wave-share.js` 스킬 비중 및 `tools/augment-audit/build.js` 입력부터 다시 뽑고 전체 재채점 진행(신규 룰렛 3종 포함, 폐기 증강 제외).
- 재계산된 `OUTLIERS.md` 기준으로 센 카드·약한 카드 조정안 새로 뽑아 10장 단위로 사용자 확인.
- 별도 확인 항목: 설명에 "쿨 −10%"가 적혀 있으나 `vals`에 `cooldownCut`이 없는 7장(`xQ05`, `xQ07`, `horizon`, `xQ08`, `xQ10`, `xW02`, `xW08`), `highRoller` 대박 효과(`jackpotPower`, `jackpotRadius`) 구현 여부.
- 규칙: 사용자가 확인한 수치만 반영, `vals` 변경 시 `description` 숫자도 함께 수정, 점수 변경 시 `audit/NN.json` 갱신 후 `check.js --fix`·`summary.js`(배치가 밀렸으면 id 기준 정렬 먼저).

## 3. 이펙트·보스 아트 및 밸런스
상세 항목은 [ENEMIES.md §7](docs/ENEMIES.md#7-남은-과제)에 통합됨.
- 미제작 보스 6종 본체·부위 픽셀 아트(16색 규약): `rootcrown`, `gatekeeper`, `maestro`, `stormray`, `crab`, `centipede`.
- 소규모 시인성·기믹 보완: 재조립 해골 초과 피해, `bellows`/`windCaller` 3발, `bell` 원 바탕, `railRavager` 화살촉.
- 실플레이 수치 조정(보스 체력·위협도 곡선·각 보스 폴백 수치).
- 규칙: 큰 이펙트는 고해상도 유지. 새 이펙트는 기존 시트 재사용 또는 Web UI 등록.

## 4. 스프라이트 생성·적용 (남은 3장)
- `1119-blade-veil-icon`: 보류(칼날 식별 불가) → 재생성 필요(`scripts/gemini-batch.sh --account 1,2,3 --only 1119`).
- `1117-ignite-icon`, `1121-blood-fuel-icon`: `가공 완료` 상태 → 게임 적용 여부 확인 및 연결.

## 5. 배포 (보류 — 미진행 항목 정리 후 진행)
`origin/release`는 `14461fba` (`v0.8.5`)에 머물러 있으며, `main` 이후 변경분(ArcBlade 이름 변경·스킬/증강 밸런스·성흔 개편·전리품 무기·도감 툴팁 등)이 미배포 상태.

#### 배포 준비 시 실행할 절차
- 먼저 읽을 것: `AGENTS.md`, `docs/DEPLOY.md`, `docs/DEVELOPMENT.md`의 "게임 버전 판정과 갱신".
- 할 일:
  1. `main` 미출시 항목과 워킹트리 상태 확인 후, 사용자가 확인할 화면 목록 정리(로비 제목 `ARCBLADE` 및 옛 세이브 보존, 폰에서 성흔 선·원 굵기, 도감 몬스터 수정 4건, 전리품 무기·룰렛 3종 등).
  2. `node scripts/run-logged.js frontend-build` 실행해 빌드 이상 유무 확인.
  3. 사용자가 버전 번호와 배포("배포해줘")를 확정하면 `DEPLOY.md` 체크리스트대로 `frontend/VERSION_HISTORY.md` 정리 → `npm run version:sync --prefix frontend` → `node scripts/run-logged.js push-main` → 맥에서 `node scripts/deploy.js` 및 `node scripts/deploy.js --verify` 진행.
- 제약:
  - 사용자가 명시적으로 "배포해줘"라고 하기 전에는 `release` 갱신이나 `deploy.js` 배포를 실행하지 않는다(`release` 직접 푸시 금지).
  - 브라우저 확인은 사용자가 직접 하므로 에이전트가 브라우저를 띄우지 않는다.
