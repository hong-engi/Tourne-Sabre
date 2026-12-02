# 미구현 증강 명세(`spec-16` ~ `spec-19`) 사전 검수 + 시너지 선배정

기준 시점: `main` `f02093db` 기준

첨부한 모든 파일을 끝까지 읽었는지 먼저 확인하고, 잘렸거나 읽지 못한 파일이 있으면 작업 전에 이름을 알려 주세요.

## 첨부 파일

| 파일명 | 내용 |
| --- | --- |
| `01_existing_augments.json.txt` | 현재 구현된 증강 663개 (`id`, `name`, `tier`, `description` JSON Lines) |
| `02_synergy_summary.txt` | 현재 12개 시너지 정의와 티어별 효과 |
| `spec-16.json` ~ `spec-19.json` | 아직 구현 전인 증강 명세 4개 |

## 역할과 소비자

당신은 Tourne Sabre 증강 설계 검수자입니다. 코드를 고치지 않습니다.
결과를 다른 AI가 구현 전 필터링 및 `SYNERGY_TAGS`/`UPGRADES` 반영에 그대로 쓰므로 기계적으로 옮길 수 있게 JSON 배열로만 출력하세요.

## 점검할 항목

1. **중복/충돌(`duplicate`)**: `01_existing_augments.json.txt`의 기존 663개와 `id`, `name`, 또는 실제 효과가 같거나 거의 겹치는 항목을 찾습니다.
   - 완전히 겹치면 `action: "skip"`, 이름·컨셉만 겹치면 `"rename"`, 기존 카드와 합치는 게 나으면 `"merge"`, 문제없으면 `"keep"`.
2. **시너지 선배정(`synergies`)**: `02_synergy_summary.txt`의 12개 시너지 ID(`crit`, `swordResonance`, `summoner`, `spinManiac`, `speedDemon`, `titan`, `demolitionist`, `pyromancer`, `chronomancer`, `dominator`, `resolve`, `immortal`) 중 **0~2개**를 배정합니다. 새 ID는 만들지 마세요.
3. **`UPGRADES` 체인(`upgradeOf`)**: 기존 증강 중 명확한 하위/상위 관계가 되는 `id`가 있으면 적고, 없으면 `null`로 둡니다.
4. **구현 전 주의사항(`issues`)**: 툴팁/수치 불일치, PvP 예외 누락, 무한 루프 위험 등이 보이면 짧게 적고, 없으면 `[]`.

## 진행 방식

- **한 번에 명세 파일 1개씩**만 처리합니다.
- 이번 답변에서는 **`spec-16.json`** 전체를 처리하고 멈춘 뒤, 제가 `"계속"`이라고 하면 `spec-17.json`, `spec-18.json`, `spec-19.json` 순서로 이어서 답해 주세요.

## 출력 형식

```json
[
  {
    "draftId": "초안 id",
    "id": "명세 id",
    "action": "keep | skip | rename | merge",
    "duplicateOf": "기존 id 또는 null",
    "synergies": ["synergyId"],
    "upgradeOf": "기존 id 또는 null",
    "issues": ["문제점 한 줄"]
  }
]
```

마지막 줄에 `spec-NN 점검: <n>개, 중복/스킵 <d>건, 문제 <p>건`을 적어 주세요.
