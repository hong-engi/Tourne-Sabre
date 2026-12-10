# 아트·애니메이션 카탈로그 (`docs/art-catalog/`)

캐릭터(보스·정예·일반 몬스터·파츠)와 이펙트·스킬·증강 스프라이트의 **현재 시트, 프레임 수, 동작별 재생 시간(ms), 코드 모션, 게임 연결 여부**를 JSON으로 정리한 기준 문서입니다. 프레임 추가 계획이나 Web UI 프롬프트 작성 시 현재 상태를 빠르게 확인하는 용도로 사용합니다.

## 구성 파일

| 파일 | 대상 | 수량 | 요약 |
| --- | --- | ---: | --- |
| [bosses-elites.json](bosses-elites.json) | 보스 8종 · 정예 24종 | 32 | `multi_sheets` 2 · `partial_sheets` 5 · `basic_sheet` 19 · `static_only` 6 |
| [monsters.json](monsters.json) | 일반 몬스터 37종 · 파츠 17종 | 54 | `partial_sheets` 3 · `basic_sheet` 37 · `static_only` 10 · `procedural_only` 4 |
| [enemy-effects.json](enemy-effects.json) | 적·보스·정예 공격 이펙트·투사체·무기 | 98 | 게임 연결 96 (`effect` 83 · `projectile` 6 · `weapon` 9) |
| [skills-augments.json](skills-augments.json) | 플레이어 스킬·주문·증강 이펙트·아이콘·무기 | 427 | 게임 연결 420 (`effect` 249 · `icon` 161 · `weapon` 14 · `projectile` 3) |

- 맵·타일·배경(`tile` 16, `map` 8, `backdrop` 2)은 위 4개 카탈로그 범위에서 제외되어 있습니다.

## 보스·정예 애니메이션 현황 (`bosses-elites.json`)

| 상태 | 의미 | 보스 (8) | 정예 (24) |
| --- | --- | --- | --- |
| `static_only` | 1프레임 정적 이미지 + 코드 모션만 사용 | 없음 | `bladedancer`, `scrapper`, `gardener`, `valveKnight`, `scrapCaptain`, `sabreSentinel` (6) |
| `basic_sheet` | 기본 3~4프레임 시트 1장만 사용 | `swordsaint`, `forge`, `maestro`, `stormray`, `crab`, `centipede` (6) | `warden`, `alchemist`, `smith`, `bogroot`, `slagWarden`, `ventKeeper`, `rootBinder`, `echoDrummer`, `galeHunter`, `windCaller`, `rubbleGuard`, `railRavager`, `plateStriker` (13) |
| `partial_sheets` | 기본 시트 + 추가 동작/상태 시트 1장 | `rootcrown`, `gatekeeper` (2) | `sporeShepherd`, `gateMarshal`, `mortarHermit` (3) |
| `multi_sheets` | 이동 + 복수 공격 전용 시트 보유 | 없음 | `duelist`, `clockJudge` (2) |

## JSON 스키마 요약

### 캐릭터 (`bosses-elites.json`, `monsters.json`)
- `id`, `name`, `tier` (`boss` / `elite` / `regular` / `part`), `summary`, `patterns`(보스)
- `animation_status`: `multi_sheets` · `partial_sheets` · `basic_sheet` · `static_only` · `procedural_only`
- `sheets`: 캐릭터가 사용하는 모든 시트 키별 정보 (`asset`, `frames`, `duration_ms`, `mode`, `sideways`, `sheet_size`, `frame_size`, `manifest_id`, `frames_description`)
- `animations`: [enemyMotion.js](../../frontend/src/enemyMotion.js)와 [drawVariants.js](../../frontend/src/drawVariants.js) 기준 동작별 프레임·시간 규칙
  - `mode: "loop"`: `sequence`, `frame_ms`, `cycle_ms`
  - `mode: "hold"`: `frame`
  - `mode: "once"` / 타임라인: `steps` (`frame`, `phase`, `from_ms`, `to_ms`, `duration_ms`, `note`)
- `code_motion`: `shooter` · `slammer` · `lifter` · `shaker` · `dasher`
- `related_effects`: 해당 캐릭터와 연결된 `manifest.json` 이펙트 요약

### 이펙트·스킬·증강 (`enemy-effects.json`, `skills-augments.json`)
- `id`, `name`, `asset_type`, `priority`, `status`, `connected`, `runtime_key`, `asset`
- `frames`, `mode`, `duration_ms`, `frame_ms`, `frame_size`, `sheet_size`, `frames_description`
- `sources`, `owners`(적 이펙트 소유자 ID 목록)

## 다시 생성하기

코드([enemySheetArt.js](../../frontend/src/enemySheetArt.js), [enemyMotion.js](../../frontend/src/enemyMotion.js), [effectArt.js](../../frontend/src/effectArt.js), [manifest.json](../../frontend/art-source/effect-image-plan/manifest.json))를 바꾼 뒤 아래 명령으로 4개 JSON을 최신화합니다. 동작별 프레임 규칙이 바뀌면 [bossEliteAnimations.js](../../tools/art-catalog/bossEliteAnimations.js) 또는 [monsterAnimations.js](../../tools/art-catalog/monsterAnimations.js)도 함께 갱신합니다.

```sh
node tools/art-catalog/build.js
```
