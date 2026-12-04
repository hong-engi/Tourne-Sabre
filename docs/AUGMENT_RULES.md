# 증강 제작·개편 주의사항

새 증강을 설계하거나 기존 증강을 고칠 때 확인하는 목록이다. 2026-12 전체 증강 점검(822개, `output/gemini/audit-weak`)에서 폐기·개편한 사례를 근거로 한다. 설명 문구는 [DESCRIPTION_STYLE.md](DESCRIPTION_STYLE.md), Lab 등록은 [LAB.md](LAB.md), 시너지 설계는 [SYNERGY_REVIEW.md](SYNERGY_REVIEW.md)를 따른다.

## 1. 대상이 좁은 증강을 만들지 않는다

- 특정 적 1~3종에게만 의미가 있는 증강은 만들지 않는다. 폐기 사례: 분신 적 전용, 지네 전용, 방패 적 전용, 소환형 적 전용, 적 구조물 파괴 보상.
- 보스 전용 효과는 보스마다 패턴이 다르다는 점을 반영한다. 예: 소환물·부속을 처치하는 조건이면 소환하지 않는 보스(관문지기·검성·지네)에서 쓸 대체 효과를 함께 둔다(`isolation`).
- 적 분류는 [ENEMIES.md](ENEMIES.md)를 확인한다. 변칙 개체는 일반 적의 약 25%(거대 8%, 나머지 각 2%, 황금 1%)이므로 "거대 개체만"보다 "변칙 개체"가 대상으로 적절하다.

## 2. 거의 발동하지 않는 조건을 피한다

- 적의 짧은 행동 순간에 맞춰야 하는 조건(돌진 중인 적을 내려찍기로 맞히기 등)은 쓰지 않는다.
- 두 오브젝트가 물리적으로 만나야 하는 조건(톱날과 검벽, 불타는 두 적의 충돌 등)은 쓰지 않는다. 적은 서로 밀어내고 투사체는 금방 사라진다.
- 0.2초 같은 짧은 타이밍 창, 같은 적을 여러 번 정확히 맞혀야 하는 조건(교차점에 3번)은 일반 적이 먼저 죽어 발동하지 않는다.
- 시간 조건은 실제 수명과 비교한다. 적 탄은 대부분 2.4초 안에 사라지므로 "3초 뒤" 같은 조건은 거의 0이다.
- 스킬 재사용 대기시간과 효과 지속시간을 비교한다. 예: 고정 1.5초인데 찌르기 대기 3초라 "다시 찌르면"이 발동하지 않았다(`stakePin`).
- 판 진행: 증강은 레벨업마다 4장 중 1장, 첫 보스 전 약 Lv 8. 보스는 한 판에 몇 번만 나온다([PVE_ROADMAP.md](PVE_ROADMAP.md)).

## 3. 조건부 효과에는 반드시 등장 조건을 붙인다

다른 스킬·증강이 없으면 효과가 0인 증강은 아무 빌드에나 나오면 안 된다.

- 스킬 의존: `requires`(+ `exclusive`), 여러 스킬 `requiresAll`.
- 증강 의존: `needsAugment`(하나라도), `needsAll`(모두). 스킬로도 충족되면 `orKit`.
- 상태 이상 의존: `needsStatus:['slow', ...]`. 상태 부여 수단 목록 `STATUS_SOURCES`(`gameRules.js`)에 새 부여 수단을 함께 추가한다.
- 플레이어 투사체는 스킬로 생기지 않고 반사·되돌리기 계열 증강에서만 드물게 생긴다. 내 투사체를 강화하는 증강은 만들지 않는다(`shotConductor`·`magicBullet` 폐기).
- 지속 장판을 만드는 기본 스킬·주문은 톱날 투척뿐이다. 장판 전반을 바꾸는 증강은 만들지 않는다(`mobileZone`·`zoneDetonate` 폐기).
- 길이·크기 같은 다른 증강의 증가분을 바꾸는 증강은 그 증가 증강 보유를 조건으로 한다(`bladeEdgeConvert`).
- 새 조건을 붙인 뒤 `available()`로 조건 없는 경우와 있는 경우를 직접 확인한다.

## 4. 손해가 되는 증강을 만들지 않는다

- 플레이어를 강제로 옮기는 효과(되감기, 포탑으로 강제 순간이동, 무적 없는 강제 미끄러짐)는 피한다. 꼭 필요하면 무적을 함께 준다(`sawSkate`).
- 자기 버프를 끊는 조건(맞으면 회전 가속 종료)을 넣지 않는다.
- 스킬 잠금·조작 반전 같은 단점은 보상이 확실히 커야 한다. 단점의 길이·빈도를 보상과 같이 조정한다(`sheath`, `invertedControls`).

## 5. 기존 증강과 겹치거나 밀리지 않게 한다

- 같은 등급에 조건이 같고 효과가 더 큰 증강이 있으면 하위 호환이다. 폐기 사례: `smallWin`(피의 수확에 밀림), `reverseConfuse`(어지러운 소용돌이에 밀림).
- 같은 스킬을 요구하는 기존 증강 목록을 먼저 뽑아 효과가 겹치지 않는지 본다.
- 처치가 다시 발동을 부르는 효과(처치 → 추가 공격 → 처치)는 연쇄를 막는다. 추가 공격에 별도 `tag`를 붙여 다시 발동하지 않게 한다(`rescar`).
- 영구 누적(스택형)은 상한 여부를 정하고 설명에 적는다.

## 6. 수치 기준

- 같은 등급에서 비슷한 효과를 주는 현재 증강과 수치, 발동 빈도, 조건을 비교한다.
- 모든 수치는 `vals`에 두고 `AUGMENT_VALS`로 읽는다. 설명과 `vals`가 다르면 `vals`가 기준이다.

## 7. 구현을 끝까지 연결한다

- 설명과 `vals`만 있고 효과 코드가 없는 증강이 있었다(`sawSkate`, `iaidoFocus`). 새 증강은 서버(`backend/src/game/`)와 클라이언트(`skills.js`·`skillCasts.js`·`frameUpdater.js`·`mapdraw.js`) 중 필요한 쪽에 실제로 연결됐는지 `own.<id>` 검색으로 확인한다.
- `vals` 키를 바꾸거나 지우면 프런트·백엔드 전체에서 옛 키를 검색한다. 옛 키를 남기면 `undefined` 계산으로 NaN이 된다(`xD02.durationBonus` 사례).
- 서버 → 클라이언트 신호는 `sk.flags`, 이펙트는 `reward(id).hits.push({burst:...})`로 보낸다. 적 객체에 붙인 서버 전용 필드는 `SERVER_KEYS`에 넣어 전송에서 뺀다.
- `gameRules.js`·`bodyPhysics.js`는 백엔드와 공유하므로 객체·배열 spread와 `for...of`를 쓰지 않는다.
- 설명 아이콘 토큰은 `DescriptionText.js`의 `ICON_PATHS`에 있는 것만 쓴다(`{dur=...}` 같은 토큰은 없다).

## 8. 폐기·이름 변경

- 폐기는 정의를 지우지 않고 `gameRules.js`의 `RETIRED`에 id를 넣는다. `available()`이 막아 선택지에 나오지 않는다. `AUGMENT.md` 해당 행은 `~~이름~~ (폐기)`로 표시한다.
- 이름만 바꾸고 id는 유지한다(진행 중인 판과 저장 호환).
- 감시 서버(`npm run watch --prefix backend`)는 아레나가 빌 때만 재시작한다. 플레이 중에는 폐기 전 코드가 계속 돌 수 있다.

## 9. 등록 체크리스트

- [ ] 등장 조건(`requires`·`needs*`·`needsStatus`·`orKit`)
- [ ] 서버·클라이언트 효과 연결과 이펙트([EFFECT_DESIGN.md](EFFECT_DESIGN.md): 플레이어는 얼음색 계열, 적은 빨강)
- [ ] Lab: `augmentGroups.js` `TAGS`, `codexScenario.js` 시나리오, 필요하면 `synergies.js`
- [ ] 설명 문구([DESCRIPTION_STYLE.md](DESCRIPTION_STYLE.md))와 진행 수치 표시(`augmentProgress.js`, 스택·누적형)
- [ ] `docs/AUGMENT.md` 행 추가·수정
- [ ] 새 그림이 필요하면 이미지 Web UI 등록([IMAGE_PROCESSING_WORKFLOW.md](IMAGE_PROCESSING_WORKFLOW.md))
- [ ] 프런트엔드 빌드
