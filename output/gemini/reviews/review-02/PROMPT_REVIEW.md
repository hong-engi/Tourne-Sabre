첨부한 `review-<배치>.txt`는 Tourne Sabre 증강 배치 하나의 커밋 diff(`git show` 출력)이고, `spec-<번호>.json`은 그 배치의 구현 명세(당신이 이전에 쓴 것)입니다. 두 파일을 끝까지 읽었는지 먼저 확인해 주세요.

diff를 명세와 대조해 **문제가 있는 것만** 찾아 주세요. 문제없는 항목은 적지 마세요.

찾을 것:
1. **명세와 다른 구현:** id·이름·등급·vals 값·needsAugment·requires가 명세와 다르거나, 명세의 효과 일부가 빠진 경우.
2. **툴팁 불일치:** description의 숫자·조건이 vals나 실제 코드 동작과 다른 경우.
3. **버그:** 정의한 `vals` 키를 코드에서 다른 이름으로 읽음(`V.id.key` 오타), 소유 여부 확인 없이 효과가 모든 플레이어에게 적용됨(`own.id`/`mod.own.id` 누락), 상한·간격(icd) 누락으로 무한 반복, 클라이언트와 서버 한쪽에만 구현됨, null/undefined 접근, 같은 시전에서 중복 적용.
4. **Lab 누락:** `augmentGroups.js` TAGS에 id가 없음, 명세의 `upgradeOf`가 UPGRADES에 없음, `AUGMENT.md` 항목 없음.

아래 JSON 배열 하나로 답해 주세요. 위치는 줄 번호 대신 파일과 함수 이름으로 적습니다.

```json
[
  {
    "id": "증강 id",
    "kind": "spec | tooltip | bug | lab",
    "file": "파일 경로",
    "function": "함수 이름 또는 null",
    "problem": "무엇이 틀렸는지 한두 문장",
    "fix": "어떻게 고치면 되는지 한두 문장(가능하면 바꿀 코드 조각)"
  }
]
```

마지막 줄에 `점검: <n>개 증강, 문제 <m>건`을 적어 주세요. 확실하지 않은 것은 `problem` 앞에 `(추정)`을 붙여 주세요.
