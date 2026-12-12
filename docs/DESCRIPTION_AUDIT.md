# 설명·툴팁 전수 점검 (2026-12-11)

플레이어에게 보이는 설명(증강, 스킬, 주문, 시너지, 기원 축복, 성흔 노드·계약·스킨·갑옷)을 코드 정의에서 모두 뽑아 [DESCRIPTION_STYLE.md](DESCRIPTION_STYLE.md) 기준과 실제 동작 코드에 대조했다. 항목별 결과는 [DESCRIPTION_AUDIT_ENTRIES.md](DESCRIPTION_AUDIT_ENTRIES.md)에 있다.

- 다시 돌리기: `node tools/desc-audit/audit.js --impl` (항목별 표 갱신), `--summary`로 요약만 출력.
- 범위: 1,246개 중 1,127개. 폐기(`RETIRED`) 증강과 없는 스킬을 요구해 등장하지 않는 증강 119개는 뺐다.

## 고친 것

- 툴팁 연결: 스킬·주문 이름을 처음 언급하면서 따옴표가 없어 툴팁이 안 뜨던 45곳에 `'이름'`을 붙였다. 굵은 글씨(`{text=}`) 안의 이름도 툴팁이 뜨게 렌더러를 고쳤다.
- 깨진 마크업: 프리즘 부메랑처럼 `{detail=}` 안에 값 토큰이 있으면 원문 마크업이 그대로 보이던 문제를 고쳤다. 효과 툴팁 안의 값 토큰도 아이콘·수치로 풀어 보인다.
- 아이콘 툴팁: 값 없는 ✦ 아이콘의 툴팁·읽기 문구를 '치명타 확률'이 아니라 '치명타'로 바꿨다(“✦로 적중하면” 같은 자리).
- 주어 없는 속도: 전투 회피, 거인의 휘두름, 고속 급소, 경쾌한 검막, 질주 회전에서 `{speed=}` 앞에 '이동 속도가'를 넣었다.
- 성흔: 최후의 저항 “확정 ✦으로” → “✦로”. 승전의 보물에 보스 처치 시 8% 회복을 적었다(코드엔 있었는데 설명엔 없었다). 황금 개체 해금 문구의 초월 정수 확률을 난이도별 15~60%로 맞췄다.

## 사용자 결정이 필요한 것

1. **설명만 있고 효과가 없던 증강 28개** (실제로 뽑힘): 2026-12-11 `batch35.js`로 모두 구현했다. 재사용 대기시간 감소만 되거나 아무 동작이 없다. 사용자가 구현하기로 했고, 28개 모두 [EFFECT_HOOKUP_AUDIT.md](EFFECT_HOOKUP_AUDIT.md) 목록에 들어 있어 그 작업에서 구현한다. 뽑기에서 빼지 않는다.
   - 은: accelCritSpin 고속 급소, twinCritSync, igniteCinderRefund, healKillRefund, exhaustShatterCd, bloodFuelOverfill, bloodFuelSiphonCd
   - 금: giantCritWave, giantVitality, igniteScorchCrit, igniteFlameWave, igniteCauterize, ghostPhaseDodge, ghostPhantomClone, ghostSlipstream, healRadiantNova, healCritBlessing, healOverhealFury, crossGravitySnap, decoyBladeSpin, decoyCritBait, bloodFuelCritFrenzy, bloodFuelExtendKill, bloodFuelCrimsonWave, bloodFuelVampOrb, comboReverseParry, comboGhostBlink
   - 초월: decoyMatryoshka
2. **발도 기본 설명의 “준비하는 동안 피해를 50% 방어”**: 다시 확인하니 기본 스킬에도 구현돼 있었다(`skillBook.js` tuneIaido의 guard 50%). 대신 '정신 집중'이 같은 창에 75%를 두 번 적용해 약 94%를 막고 있어서 한 번만 적용하게 고쳤다.
3. **카지노 로열 황금 타임 “모든 공격이 치명타”**: 치명타 표시만 되고 배율이 없던 것을 사용자 결정대로 코드에서 치명타 배율을 곱하게 고쳤다.
4. **아이콘과 부호 (사용자 결정, DESCRIPTION_STYLE에 반영)**: 아이콘이 능력치 낱말을 대신한다. 값 없는 아이콘 97곳은 그대로 맞다. `이동 속도가 {speed=…}`처럼 겹친 낱말 12곳을 지웠다. 빨라지는 수치의 + 부호를 빼고, 합연산은 `{speed=15%}`, 따로 곱하는 버프는 `{speed=1.15배}`로 바꿨다(39곳, 합·곱은 코드에서 하나씩 확인). 고속 급소는 효과가 아직 없어 합연산 표기로 두었으니 구현할 때 맞춘다.
   - 같은 규칙을 모든 아이콘에 적용했다(390개 설명): 겹친 낱말 367곳(재사용 대기시간·피해·검 피해·받는 피해·치명타 확률·치명타 피해·검 길이·회전 속도·체력)을 지우고, + 부호 321곳을 뺐다. 그중 따로 곱해지는 92곳은 `1.15배`처럼 배로 바꿨다. 합·곱은 코드에서 확인했다(피해·검 피해·받는 피해는 대부분 따로 곱하고, 회전 속도·검 길이·치명타·체력은 대부분 합연산). 여러 번 고르거나 쌓으면 퍼센트가 더해지는 증강은 퍼센트로 두었다.
   - 코드에 없던 늘어나는 효과 13개(giantProjectileCleave·accelCentrifugalReach·ghostPhaseDodge·healOverhealFury 피해, ignitePyreExecute 화상 피해, healSanctuaryTrail·bloodFuelCrimsonWave 받는 피해, turretOverclock·decoySoulLink·veilOverloadSpin·exhaustPowerTheft 회전 속도, giantVitality·exhaustPowerTheft 검 길이)는 2026-12-11 구현했고, 따로 곱해지는 것은 설명을 `~배`로 고쳤다.
5. **수치 불일치 의심(2026-12-12 해결)**:
   - `sawMillCore`: '무한 회전톱'(거대 톱날)으로 개명하고 `tuneSawThrow`에 크기 1.6배·4초·0.25초·65% 피해 구현.
   - `overCrit`·`critLord`: 오브·하트 타격 예외 제거해 검 전용 치명타로 통일.
   - `meteorSlam`: 고정 `areaRadius: 780`을 `areaRadiusScale: 3`(`SLAM_RADIUS * 3`)으로 연동하고, `crackedEarth`·`reboundSlam`·`fallingSlamBlades` 등 구 스킬 상수 하드코딩 및 `comboIaidoSaw` 0피해 버그까지 일괄 정리.
   - `b3_magnet_jackpot`: 랭크당 `+25%` 배율로 바꾸고 처치 오브·필드 경험치 조각 모두에 적용.
   - `b3_lucky_reroll`(운은 일반 규칙), `b3_synergy_focus`(풀 고갈 불가): 사용자 결정으로 유지.

## 손대지 않은 것

- gamblerChoice의 '미지의 카드'는 툴팁 대상이 아니지만 연출 문구라 그대로 뒀다.
- '돌격'(돌진 베기의 옛 이름), '표식' 링크 깨짐은 폐기·등장 불가 증강에만 있다.
