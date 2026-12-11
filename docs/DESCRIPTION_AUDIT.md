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

1. **설명만 있고 효과가 없는 증강 28개** (실제로 뽑힘). 재사용 대기시간 감소만 되거나 아무 동작이 없다. 사용자가 구현하기로 했고, 28개 모두 [EFFECT_HOOKUP_AUDIT.md](EFFECT_HOOKUP_AUDIT.md) 목록에 들어 있어 그 작업에서 구현한다. 뽑기에서 빼지 않는다.
   - 은: accelCritSpin 고속 급소, twinCritSync, igniteCinderRefund, healKillRefund, exhaustShatterCd, bloodFuelOverfill, bloodFuelSiphonCd
   - 금: giantCritWave, giantVitality, igniteScorchCrit, igniteFlameWave, igniteCauterize, ghostPhaseDodge, ghostPhantomClone, ghostSlipstream, healRadiantNova, healCritBlessing, healOverhealFury, crossGravitySnap, decoyBladeSpin, decoyCritBait, bloodFuelCritFrenzy, bloodFuelExtendKill, bloodFuelCrimsonWave, bloodFuelVampOrb, comboReverseParry, comboGhostBlink
   - 초월: decoyMatryoshka
2. **발도 기본 설명의 “준비하는 동안 피해를 50% 방어”**: 기본 스킬엔 그런 감소가 없고 iaidoFocus 증강(`skillDefense.js`)에만 있다. 설명을 지울지, 기본 효과로 넣을지.
3. **카지노 로열 황금 타임 “모든 공격이 치명타”**: `batch29.js`에서 치명타 표시만 켜고 피해 배율은 곱하지 않는다(저주받은 주사위 20은 배율을 곱한다). 배율을 넣을지, 문구를 바꿀지.
4. **문체 규칙상 허용이지만 어색한 곳**
   - `{speed=}` 앞에 무엇이 빨라지는지 없는 36곳(M-SUBJ). DESCRIPTION_STYLE 예시가 `{speed=+20%} 빨라집니다`라서 그대로 뒀다. 주어를 항상 쓰게 규칙을 바꿀지.
   - 값 없는 아이콘이 단어 자리에 쓰인 97곳(I-NOUN, 예: “✦가 적중하면”, “❤ 50% 이하”). 규칙상 명사 자리는 허용이다.
   - 재사용 대기시간 표기가 문장 속 `⏱5% 감소`와 줄 끝 `⏱-5%` 두 가지. 둘 다 규칙에 있다.
   - 성흔 노드는 수치를 아이콘 대신 `{text=}`로 쓴다.
5. **수치 불일치 의심(부분 확인)**: 무한 제재소(sawMillCore) 크기·지속·위력 미구현, overCrit 15%가 검 외 피해에도 적용, 운석 내려찍기 “3배” vs 약 3.4배, b3_magnet_jackpot “+25%” vs 랭크당 +35px, b3_lucky_reroll이 행운에 비례, b3_synergy_focus가 선택지 2개에서도 발동. 하위 탐색 결과라 고치기 전에 한 번 더 확인할 것.

## 손대지 않은 것

- gamblerChoice의 '미지의 카드'는 툴팁 대상이 아니지만 연출 문구라 그대로 뒀다.
- '돌격'(돌진 베기의 옛 이름), '표식' 링크 깨짐은 폐기·등장 불가 증강에만 있다.
