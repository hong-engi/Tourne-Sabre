- spec-14 (batch 27): when comboCrossNeedle lands, add UPGRADES chain comboCrossNeedle → crossNeedleBurst (batch 24 s078).
- meteorSword tag (meteorSlam / fallingSlamBlades / needleDownpour zones) is registered in effectArt.js but no draw path in skillZoneFx.js uses it; wire 31-meteor-sword-fall art into the meteorSlam zone draw.
- satelliteThrow flight zone draws the default circle; draw sabre.png along the flight path (skillZoneFx).

- energyDrink orb (batch 28) sets `vending:true`; in the user's checkout mapdraw maps `orb.vending` to the vending machine sprite, so the can would show as a vending machine. Draw it with 213-energy-drink-can once that exists (flag `energy`).
- ringMiniGame ring shares giantPad's yellow; consider a tint.

- After spec-19: handle Lab memos (tools/feedback/feedback.json, 13 items incl. user-uncommitted decoy/markShot in main checkout) per docs/MEMO.md, and check the 11 AUGMENT_IDEAS entries with feedback (2,5,8,13,18-21,s130,s132,s134). Also remove spec-17~19 drafts from AUGMENT_IDEAS.json after each batch.

- Sprite wiring left after 4c batch 30-33 wiring: stakePin pinned marker needs pinUntil sent to client (now server-only); flashSlash delayed hit has no zone; electrified charge mark (302) and umbrella canopy (303) await art; guardianSpirit uses existing deflect marker.

## 증강 "쓸모없는 증강" 점검 보류 (2026-12-03, output/gemini/audit-weak)
- 거대 개체 관련(거인 사냥 `giantHunt`, 크기 훔치기 `sizeSteal`, 탄성 힌지 `elasticHinge`의 거대 개체 조건): 거대 개체는 일반 스폰의 약 8%라 아직 드묾. 다른 변종 적을 추가한 뒤 다시 판단.
- 거꾸로 조작 `invertedControls`: 유지하되 보상을 크게 올려야 함(현재 피해 ×1.5, 쿨타임 -15%).
- 유리 검 `glassSword`: 깨질 때 폭발 반경만 180→320으로 키움. 피해·적중 수 조정은 나중에.
- 리워크 설계 대기: 투사체 아군화 `shotBetrayal`(3초 지연 동안 대부분의 적 탄이 사라짐), 벼락의 시대 `eraOfSmite`(8초마다 50% 단일 벼락).
- 등장 조건 추가 대기(출처 분석 필요):
  - 투사체 지휘자 `shotConductor`·마법의 탄환 `magicBullet`: 플레이어 투사체는 스킬이 아니라 반사된 적 탄·일부 증강에서만 생김.
  - 이동식 장판 `mobileZone`·장판 폭파 `zoneDetonate`: 지속 장판을 만드는 스킬·증강 목록 필요.
  - 응축된 칼날 `bladeEdgeConvert`: 검 길이 증강 보유 조건.
- 1차 점검에서 결정 대기: 둔화 역전 `slowReverse`(폐기 또는 다른 둔화 추가), 소환물 강화 `summonBoost`, 장판 역전 `hazardReversal`, 쿨타임은 장식 `cooldownDecor`.
