# 전체 증강 663개 중복·밸런스·`UPGRADES`·툴팁 점검

기준 시점: `main` `f02093db` 기준

첨부한 모든 파일을 끝까지 읽었는지 먼저 확인하고, 잘렸거나 읽지 못한 파일이 있으면 작업 전에 이름을 알려 주세요.

## 첨부 파일

| 파일명 | 내용 |
| --- | --- |
| `01_augments_part1.json.txt` | 구현된 증강 1~332번 (`index`, `id`, `name`, `tier`, `tree`, `stack`, `requires`, `needsAugment`, `description`, `vals`) |
| `02_augments_part2.json.txt` | 구현된 증강 333~663번 (동일 형식) |
| `03_existing_upgrades.txt` | `frontend/src/augmentGroups.js` 원본 (`TAGS` 컨셉 분류 및 현재 `UPGRADES` 체인) |

## 역할과 소비자

당신은 Tourne Sabre 증강 밸런스·정리 담당자입니다. 코드를 고치지 않습니다.
결과를 다른 AI가 검증한 뒤 코드에 반영하므로, **문제가 있는 항목만** 추려 기계적으로 처리할 수 있는 JSON 배열로 답하세요. 문제없는 항목은 적지 마세요.

## 찾을 것

1. **`duplicate` (중복/통합 후보)**: 기능이 사실상 같거나 지나치게 겹치는 증강 쌍 (특히 후반 배치 14~24와 기존 증강 사이).
2. **`balance` (등급/밸런스 이상치)**:
   - 실버(`silver`)인데 골드/프리즘급 성능이거나, 프리즘(`prism`)인데 너무 약한 항목.
   - 여러 증강이 겹칠 때 무한 루프·과도한 곱연산 폭발을 일으킬 위험이 있는 항목.
3. **`upgrade` (누락된 `UPGRADES` 체인)**: 하위 티어 증강과 명백한 상위 강화 증강인데 `03_existing_upgrades.txt`의 `UPGRADES`에 묶여 있지 않은 쌍.
4. **`tooltip` (툴팁 규칙 위반)**:
   - `description`의 숫자와 `vals`가 어긋남.
   - 합연산인데 배율(`N배`)로 쓰거나, 곱연산인데 `×N배`처럼 중복 표기함.
   - 절대 거리(px) 수치를 그대로 노출하거나, `합니다/습니다` 종결이 아님.

## 진행 방식

- 한 번의 답변에는 **최대 25건**까지만 출력합니다.
- 1차 답변에서 가장 심각한 것부터 25건을 출력하고 멈춘 뒤, 제가 `"계속"`이라고 하면 다음 25건을 이어서 출력해 주세요.

## 출력 형식

```json
[
  {
    "kind": "duplicate | balance | upgrade | tooltip",
    "ids": ["augId1", "augId2"],
    "problem": "무엇이 문제인지 한두 문장",
    "suggestion": "통합/수치 조정/UPGRADES 추가/툴팁 수정 제안 한두 문장"
  }
]
```

확실하지 않은 항목은 `problem` 앞에 `(추정)`을 붙이세요.
마지막 줄에 `이번 출력: <m>건 (유형별: duplicate <a>, balance <b>, upgrade <c>, tooltip <d>)`을 적어 주세요.
