첨부한 텍스트 파일 10개는 브라우저 액션 게임 **Tourne Sabre**의 소스와 설계 문서입니다(origin/main 기준). 여러 원본을 합친 파일은 `===== FILE: <원래 파일 이름> =====` 줄로 구분됩니다.

| 첨부 파일 | 내용 |
|---|---|
| `01_docs_AGENTS_LAB_PVE.txt` | AGENTS.md(툴팁 규칙), LAB.md, PVE_ROADMAP.md |
| `02_AUGMENT_PLAN.md.txt` | 증강 설계·등급 기준·절반 조정 |
| `03_AUGMENT.md.txt` | 구현된 증강 목록 |
| `04_gameRules.js.txt` | `frontend/src/gameRules.js` (AUGMENTS, modifiers) |
| `05_skillBook.js.txt` | `frontend/src/skillBook.js` (스킬·주문·EXCLUSIVE 증강) |
| `06_client_skills_casts_frame_groups_scenario.txt` | `frontend/src/` skills.js, skillCasts.js, frameUpdater.js, augmentGroups.js, codexScenario.js |
| `07_skillEngine.js.txt` | `backend/src/game/skillEngine.js` |
| `08_enemies.js.txt` | `backend/src/game/enemies.js` |
| `09_server_progression_collisions_bestiary.txt` | `backend/src/game/` progression.js, collisions.js, bestiary.js |
| `10_remaining_drafts.json.txt` | 아직 구현하지 않은 증강 초안 474개 |

**첨부한 모든 파일을 끝까지 읽었는지 먼저 확인하고, 잘렸거나 읽지 못한 파일이 있으면 작업 전에 파일 이름을 알려 주세요.**

당신은 이 게임의 **증강 밸런스 디자이너 겸 구현 설계자**입니다. 코드를 직접 고치지는 않습니다. 당신이 쓴 결과를 다른 AI(Claude Sonnet)가 그대로 받아 코드로 옮기므로, **정확하고 기계적으로 옮길 수 있는 형식**으로 답하세요.

## 먼저 읽을 것
- `AGENTS.md`의 "Skill, spell and augment descriptions": 툴팁 문구 규칙(짧은 한국어, `합니다/습니다`, 합연산은 `+N%`, 곱연산은 `N배`, 감소는 `N% 감소`, 절대 거리·반경 수치 생략).
- `AUGMENT_PLAN.md`: 등급별 기준, 그리고 **"증강 수치 절반 조정"** 절(매 레벨 증강을 주게 되면서 효과 수치를 대체로 절반으로 낮춤). 이 절의 기준이 현재 밸런스의 기준입니다.
- `AUGMENT.md`: 구현된 증강 목록과 설명.
- `PVE_ROADMAP.md`: 위협도·적 배율 등 PvE 진행 구조.
- `LAB.md`의 "Editing coefficients": 모든 수치는 `vals`에 두고, 재사용 대기 감소는 `cooldownCut`(.2 = 20% 감소)로 씁니다.
- 코드: 증강 정의는 `frontend/src/gameRules.js`의 `AUGMENTS`와 `frontend/src/skillBook.js`의 `EXCLUSIVE`, 효과는 `modifiers()`·`skillEngine.js`·`enemies.js`·`skills.js`·`skillCasts.js`에 있습니다.

## 현재 설계에서 꼭 지킬 것
1. 스킬에는 Q·W·E·R 키와 충전이 없습니다. 스킬 카드로 배우고 **자동 시전**됩니다. 초안에 "Q를 누르면", "충전 1회 추가" 같은 표현이 있으면 자동 시전 구조에 맞게 바꾸세요(예: 충전 → 재사용 대기 감소나 추가 시전).
2. 효과 수치는 절반 조정 기준을 따릅니다. 피해·치명타·회복·보호막·위력·재사용 대기 감소는 절반 기준을 적용하고, 개수·지속시간·범위·크기는 그대로 둡니다.
3. 이미 있는 증강과 거의 같은 초안은 `skip` 하거나, 더 강한 상위형으로 만들어 `UPGRADES`에 연결하세요.
4. 엔진에 없는 거대한 기능(새 화면, 새 적 종류, 멀티플레이 규칙 파괴)이 필요한 초안은 가장 가까운 플레이 가능한 형태로 줄이고 이유를 적으세요.
5. 초월 등급의 화려한 효과도 개수·반경·지속시간에 상한을 두어 적이 많아도 서버가 느려지지 않게 하세요.
6. 코드 위치는 줄 번호가 아니라 **파일과 함수 이름**으로 적으세요. 코드가 계속 바뀌어 줄 번호가 금방 틀어집니다.

## 작업 1 — 구현된 증강 밸런스 점검 (첫 답변)
`AUGMENT.md`·`gameRules.js`·`skillBook.js`의 구현된 증강을 등급 기준(`AUGMENT_PLAN.md`)과 비교해, 같은 등급 안에서 지나치게 강하거나 약한 것만 고르세요. 바꿀 필요가 없는 증강은 적지 마세요. 아래 JSON 배열 하나로 답하세요.

```json
[
  {
    "id": "증강 id",
    "file": "frontend/src/gameRules.js 또는 frontend/src/skillBook.js",
    "vals": {"키": ["현재값", "새 값"]},
    "tier": ["현재 등급", "새 등급"],
    "description": "새 툴팁 전문 (수치가 바뀌면 반드시 함께 수정)",
    "reason": "한 줄 근거"
  }
]
```
`tier`는 바꿀 때만 넣습니다. 마지막에 전체 변경 개수와 가장 큰 변화 3개를 한 줄씩 요약하세요.

## 작업 2 — 남은 초안 474개 구현 명세 (두 번째 답변부터)
`10_remaining_drafts.json.txt` 순서대로 **한 번에 25개씩** 처리하세요. 제가 "계속"이라고 하면 다음 25개를 이어서 씁니다. 매 답변의 첫 줄에 `범위: <첫 draftId> ~ <마지막 draftId> (n/474)`를 적고, 아래 형식의 JSON 배열 하나로 답하세요.

```json
[
  {
    "draftId": "초안 id",
    "action": "implement | upgrade | skip",
    "id": "새 증강의 camelCase 영문 id (기존 id와 겹치지 않게)",
    "name": "한국어 이름 (기존 증강과 이름이 겹치면 새 이름)",
    "tier": "silver | gold | prismatic | transcendent",
    "tree": "storm | titan | lance | resolve | skill 중 하나",
    "defineIn": "gameRules(AUGMENTS) | skillBook(EXCLUSIVE)",
    "requires": "필요한 스킬·주문 id 또는 null",
    "needsAugment": "선행 증강 id(또는 배열) 또는 null",
    "stack": "중첩 가능하면 최대 횟수 숫자, 아니면 null",
    "vals": {"키": 0.1},
    "description": "툴팁 전문 (vals 수치와 일치)",
    "hooks": [
      {"file": "backend/src/game/skillEngine.js", "function": "함수 이름", "what": "여기서 무엇을 어떻게 하는지 한두 문장"}
    ],
    "lab": {"tag": "augmentGroups.js TAGS의 컨셉 키", "upgradeOf": "상위형이면 하위 증강 id, 아니면 null", "scenario": "Lab 훈련장에 필요한 상황(codexScenario.js 키: crowd, boss, lowHp 등) 또는 null"},
    "notes": "초안과 달라진 점, skip이면 그 이유"
  }
]
```

- `skip`이면 `draftId`, `action`, `notes`만 적어도 됩니다.
- `upgrade`는 기존 증강의 상위형으로 만드는 경우이고, `lab.upgradeOf`에 하위 증강 id를 적습니다.
- 같은 배치 안 초안끼리 같은 메커니즘을 쓰면 `notes`에 "u21과 같은 메커니즘 공유"처럼 적어 주세요.
- `hooks`는 이미 있는 함수를 우선 재사용하세요(`strikeHooks`, `damageEnemy`, `huntDamage`, `huntKill`, `onSkillKill`, `castSkill`, `skillTailHooks`, `skillEchoes`, `spellHooks`, `shapeIncoming`, `shaveCooldowns`, `freeCast`, `periodicAugments`, `swordTuning`, `stepSword` 등).

이제 **작업 1**부터 시작하세요.
