- spec-14 (batch 27): when comboCrossNeedle lands, add UPGRADES chain comboCrossNeedle → crossNeedleBurst (batch 24 s078).
- meteorSword tag (meteorSlam / fallingSlamBlades / needleDownpour zones) is registered in effectArt.js but no draw path in skillZoneFx.js uses it; wire 31-meteor-sword-fall art into the meteorSlam zone draw.
- satelliteThrow flight zone draws the default circle; draw sabre.png along the flight path (skillZoneFx).

- energyDrink orb (batch 28) sets `vending:true`; in the user's checkout mapdraw maps `orb.vending` to the vending machine sprite, so the can would show as a vending machine. Draw it with 213-energy-drink-can once that exists (flag `energy`).
- ringMiniGame ring shares giantPad's yellow; consider a tint.

- After spec-19: handle Lab memos (tools/feedback/feedback.json, 13 items incl. user-uncommitted decoy/markShot in main checkout) per docs/MEMO.md, and check the 11 AUGMENT_IDEAS entries with feedback (2,5,8,13,18-21,s130,s132,s134). Also remove spec-17~19 drafts from AUGMENT_IDEAS.json after each batch.

- Sprite wiring left after 4c batch 30-33 wiring: stakePin pinned marker needs pinUntil sent to client (now server-only); flashSlash delayed hit has no zone; electrified charge mark (302) and umbrella canopy (303) await art; guardianSpirit uses existing deflect marker.

## 증강 "쓸모없는 증강" 점검 보류 (2026-12-03, output/gemini/audit-weak)
- 유리 검 `glassSword`: 수치 조정 완료. 유리 본검 스프라이트 `314-glass-sword`(금 가는 4단계) 원본 대기 → 받으면 가공 후 본검 그리기·적중 수에 따른 프레임 연결.
- 1차 점검에서 결정 대기: 둔화 역전 `slowReverse`(폐기 또는 다른 둔화 추가), 소환물 강화 `summonBoost`, 장판 역전 `hazardReversal`, 쿨타임은 장식 `cooldownDecor`.
