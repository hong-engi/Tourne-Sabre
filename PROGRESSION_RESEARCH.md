# Tourne-Sabre 경험치·성장·스폰 밸런스 연구 및 진행 로그

작성일: 2026-11-29  
관련 문서: [PVE_ROADMAP.md](PVE_ROADMAP.md) · [ENEMIES.md](ENEMIES.md) · [AGENTS.md](AGENTS.md)

이 문서는 `PVE_ROADMAP.md`의 문제 제기를 바탕으로 진행한 **장르 벤치마크 조사, 시스템 설계 결정, 1차 코드 적용 내역, 그리고 다음 세션에서 이어서 진행할 플레이테스트 로그 분석 및 후속 과제**를 정리한 인수인계 문서입니다.

---

## 1. 다른 뱀파이어 서바이벌류 게임 조사 요약

| 게임 | 경험치 수급 | 레벨업 곡선 | 보상 타이밍 | 적 스케일링 기준 |
| :--- | :--- | :--- | :--- | :--- |
| **Vampire Survivors** | 적 처치 드롭 보석 (400개 초과 시 화면 밖 보석에 합산 압축) | 구간별 선형 + **20/40레벨 구간 점프(Gap)** | 매 레벨업 즉시 선택 | **일반 적은 시간 고정**, 보스/엘리트만 스폰 시 플레이어 레벨 비례 |
| **Brotato** | 적 처치 드롭 재료 (XP = 상점 재화) | 2차 곡선 `(Level+3)^2` | 웨이브 중 +1 HP, **웨이브 종료 후 상점** | 웨이브 번호 고정 |
| **HoloCure** | 적 처치 드롭 오브 | 지수적 상향 + **40분 이후 XP 중단** | 매 레벨업 즉시 선택 | 경과 시간 고정 |
| **20 Minutes Till Dawn** | 처치 오브 + 엘리트 상자 | 초반 선형 → 고레벨 2차 곡선 | 매 레벨업 특성 선택 + 상자 | 경과 시간 고정 |
| **DRG: Survivor** | 처치 + 지형 채굴(광물) | 웨이브/마일스톤 비례 | 레벨업 업그레이드 + 마일스톤 오버클럭 | 시간 + 웨이브 압박 |

### Tourne-Sabre에 적용할 핵심 설계 원칙
1. **적 스케일링과 플레이어 레벨 분리:** 플레이어가 잘해서 레벨이 오를수록 적도 같이 강해지면 성장 체감(학살감)과 경험치 증강(`수확의 칼날`, `경험의 향기`)의 의미가 퇴색된다. **웨이브·적 스펙·보스 해금은 전투 경과 시간**에 묶고, **처치 속도는 보충 스폰과 더 빠른 성장 보상**으로 연결한다.
2. **무료 바닥 파밍 제거:** 전투 없이 외곽만 돌며 줍는 무료 구슬을 없애고, **적이 죽은 자리에 XP를 드롭**해 적진으로 파고드는 리스크-리턴을 만든다. (PvP는 거점형 대형 구슬로 교전 유도)
3. **등급별 화력 상한 통제:** 초반부터 고등급 증강이 터져 판이 망가지는 편차를 막기 위해 회차/구간별로 등급 확률을 단계적으로 열고, 등급별 목표 DPS 배율을 맞춘다.

---

## 2. 이번 세션에서 확정 및 1차 구현한 변경 사항

### ① 경험치 구슬 개편 (PvE 처치 드롭 / PvP 거점형 대형 구슬)
- **무료 리스폰 400개 제거:** [backend/src/app.js](backend/src/app.js)에서 `itemdb.seed(PICKUP_COUNT, ...)`를 제거하고 `itemdb.clear()`로 변경.
- **PvE 처치 드롭 구슬:** [backend/src/game/enemies.js](backend/src/game/enemies.js)의 `EnemyArena.onKilled()`에서 PvE일 때 즉시 `r.xp` 지급 대신 `dropOrb(e.x, e.y, dropXp)`로 구슬 생성 (최대 250개, 초과 시 가장 먼 구슬에 XP 합산·압축).
  - 클라이언트([frontend/src/frameUpdater.js](frontend/src/frameUpdater.js), [frontend/src/map.js](frontend/src/map.js), [frontend/src/mapdraw.js](frontend/src/mapdraw.js))에서 `scent`(자석 2배)와 `harvest`(검 닿아 줍기)를 `map.orbs`에 적용하고 `orb:collect` 소켓 이벤트로 서버와 동기화.
- **PvP 거점형 대형 구슬:** [backend/src/game/enemies.js](backend/src/game/enemies.js)의 `stepOrbs()`에서 최대 3개의 대형 구슬(`kind: 'capture'`, `r: 58`, `140 XP`) 스폰. 비은신 플레이어 1명이 `3초`간 단독으로 머물면 획득(`orb:award`), 2명 이상 경합 시 진행 정지. 자석·검 줍기 예외.

### ② 시간 기반 웨이브 + 처치 보충형 스폰 + 적 배율 완화
- **전투 시간 기반 위협도:** [frontend/src/gameRules.js](frontend/src/gameRules.js)에 `PVE_WAVE_MS = 50000`, `timeToThreat(elapsedMs)` 추가 (`50초`마다 위협도 +1 → 3분 20초경 위협도 5 첫 보스 조우, 일시정지·증강 선택 시간은 `enemies.js`에서 자동 제외). PvP는 기존 `levelToThreat(lv)` 유지.
- **스폰 급증 완화:** [backend/src/game/enemies.js](backend/src/game/enemies.js)의 `spawnPlan()`을 `interval: 1000` 고정, `pack`을 위협도 `1~2 → 1`, `3~6 → 2`, `7+ → 3`으로 조정하고 `cap = Math.min(44, 6 + players*2 + 2*n)` 적용. 필드가 절반 미만(`regular < cap * 0.5`)으로 비면 보충량 `+1`.
- **적 체력/공격력 스케일링:** `threatScale()`을 `hp: 1 + 0.2*n`, `power: 1 + 0.16*n`, `speed: min(1.35, 1 + 0.03*n)`으로 조정해 증강으로 강해진 플레이어가 잡몹을 정리하는 쾌감을 살리고, 적 공격력은 플레이어 최대 체력 성장(`100 → 164`)과 보조를 맞춤.

### ③ XP 곡선 · 단계별 증강 확률 · 보스 순서 및 테마 해금
- **레벨 XP 테이블 (`LEVEL_XP_TABLE`):** [frontend/src/gameRules.js](frontend/src/gameRules.js)
  - `Lv.1→2`: `80 XP` (누적 80) · `Lv.2→3`: `150 XP` (누적 230, 1차 증강)
  - `Lv.3→6`: 누적 `470 → 830 → 1,330` (2차 증강)
  - `Lv.6→9`: 누적 `1,980 → 2,800 → 3,800` (3차 증강)
  - `Lv.10+`: 레벨당 필요량 `+200`씩 등차 증가 (`1,200, 1,400, ...`)
- **단계별 증강 등급 확률 (`tierOdds` `staged: true`):**
  - 1차(`owned=0`): `실버 90% / 골드 10%`
  - 2차(`owned=1`): `실버 15% / 골드 75% / 프리즘 10%`
  - 3차(`owned=2`): `골드 55% / 프리즘 40% / 초월 5%`
  - 4차 이후: 기존 `BASE_ODDS` / `LATE_ODDS` + 천장(`pity`) 적용.
- **보스 순서 & 테마별 해금:** [PVE_ROADMAP.md](PVE_ROADMAP.md#L51-L78) 기준으로 적용 완료.
  - 시작 3종 (`위협도 1`): `stalker`, `charger`, `spitter` (첫 스폰도 이 3종만 출현, `bomber`는 위협도 6으로 이동).
  - 정예 순서: `duelist` → `warden` → `alchemist`.
  - 보스 순서: `swordsaint` → `forge` → `rootcrown` → `gatekeeper` → `maestro` → `stormray` → `crab` → `centipede`.
  - 해금 위협도([bestiary.js](backend/src/game/bestiary.js)): `2(lancer, spinner)` → `3(sickler)` → `6(bomber, roller)` → `7(salamander, balloon)` → `8(shroom, seeder)` → `9(splitter, brood)` → `11(shellback, banner)` → `12(magnet, skeleton)` → `13(bell, masker)` → `14(herald, lantern)` → `16(flea, hound)` → `17(sculptor, snail, mender)` → `18(shotbug)`.

### ④ 플레이테스트 편의 & 로그 보강
- **ESC 일시정지:** [canvas.js](frontend/src/canvas.js), [frameUpdater.js](frontend/src/frameUpdater.js), [map.js](frontend/src/map.js), [App.js](frontend/src/App.js)에 PvE 솔로 `ESC` 수동 일시정지(`manualPaused`) 추가.
- **플레이 로그 보강:** [backend/src/game/playLog.js](backend/src/game/playLog.js)에 `orbXp(id, xp)`를 추가해 드롭/점령 구슬로 얻은 XP도 `samples[].xpGain` 및 `totals.xp`에 반영되도록 함.

---

## 3. 테스트 검증 현황 (2026-11-29)

- `node --test backend/src/game/bestiary.test.js backend/src/game/enemies.test.js backend/src/game/realtime.test.js backend/src/game/skills.test.js` → **96개 전부 통과**
- `CI=true npm test --prefix frontend -- --watchAll=false --testPathPattern="App\.test|levelUpMenu\.test|mapSync\.test|progression\.test"` → **통과**

---

## 4. 다음 세션에서 이어서 진행할 작업 (To-Do)

### 1단계: 3판 플레이테스트 로그 분석 (`backend/logs/play/`)
사용자가 진행한 3판의 로그 파일(`backend/logs/play/*.json` 및 `index.jsonl`)을 읽어 아래 데이터를 추출·비교한다.
- **실제 처치 속도:** 시간 구간별(`0~1분`, `1~2분`, `2~4분`, `4분+`) 초당 처치 수(`kills/sec`)와 `enemies` 잔존 수.
- **레벨업 & 증강 타이밍:** `levelUp` 이벤트 시각(`Lv.3`, `Lv.6`, `Lv.9` 도달까지 걸린 실제 전투 시간) 및 `augment` 선택 목록.
- **DPS 상승 곡선:** 증강 선택 직전/직후 `dps` 평균 및 피크 변화량.
- **위기·사망 원인:** `takenBySource`, `bursts`, `danger` 이벤트를 통해 불합리한 겹침 패턴이나 체감 난이도 급등 구간 파악.

### 2단계: 등급별 목표 DPS 기준선 정립 및 아웃라이어 카드 조정
실측 DPS 데이터를 바탕으로 등급별 기대 화력 배율 기준을 확정하고, 기준을 크게 벗어나는 카드를 조정한다.
- 목표 기준안(초안): 실버 `×1.20~1.35배`, 골드 `×1.45~1.65배`, 프리즘 `×1.85~2.30배`, 초월 `×2.80배+`
- 우선 점검 대상:
  - `extraBlade` (`추가 검`): 골드인데 검 +1자루(`×2.0배`) → 프리즘급 또는 피해 계수 조정 검토.
  - `bladeStorm` (`검의 폭풍`): 프리즘인데 검 +2자루(`×3.0배`) → 초월급 또는 피해 계수 조정 검토.

### 3단계: 증강 선택 UI/흐름 끊김 개선 (`PVE_ROADMAP.md` 4번)
- 현재 레벨업 후 `800ms` 뒤 자동 팝업되는 방식을 **HUD 알림 + 대기 선택 1개 상한 + 조우 사이 수동 오픈**으로 바꿀지 결정 및 구현.

### 4단계: 보스 체력·XP·웨이브 시간 미세 튜닝
- 3판 실측 데이터에서 `종루의 검성` 조우 시간(`PVE_WAVE_MS`)과 처치 소요 시간(목표 25~35초), `LEVEL_XP_TABLE` 간격을 미세 조정하고 `PVE_ROADMAP.md`와 동기화.
