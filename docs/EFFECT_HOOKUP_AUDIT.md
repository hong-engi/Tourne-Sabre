# 스킬·증강 이펙트 연결 점검 (2026-12-11)

성광의 창이 화면에 아무것도 안 나온다는 제보로, 시트 파일이 아니라 **실제로 발동할 때 그림이 그려지는지**를 정의 997개(gameRules.js 690 + skillBook.js 307) 전부에 대해 코드로 확인했다.

방법: 서버 구현을 찾아 존 look 등록 여부, hit 플래그(burst·smite·lightning·shard 등), AUGMENT_HIT_SHEETS, 화면 쪽 그리기 코드 참조를 대조했다. 기계 분류에서 의심이 남은 79개와 서버 참조가 없는 75개는 하나씩 코드를 열어 확인했다. 나머지는 자동 분류라, 표의 "그림 연결 확인"은 존·hit 플래그·화면 코드 참조가 있다는 뜻이다. 등록된 look이 없는 존은 0개였다.

## 이번에 고친 것

- `healBeamSmite`: 성광의 창: 맞은 적마다 '천벌' 빛의 검(heavenSmite)이 꽂히고 벼락 착지 섬광
- `contactCounterBlade`: 세 번 베기마다 섬광 일섬 칼자국(art416)을 매번 다른 각도로
- `ghostPhantomLord`: 나에게서 적으로 영혼 불꽃(art397)이 날아감(서버 hit에 fromX/fromY 추가)
- `wallBang`: 벽 충돌 파편(art418)을 벽 꿍에도
- `delayStamp`: 쌓인 피해가 터질 때 파멸 파열(art410)
- `exhaustResonanceBreak`: 공명 파열 때 검 공명 폭발(art381)

새 이미지 등록은 필요 없었다(전부 기존 시트 재사용).

## 효과 구현 (batch35.js, 2026-12-11)

설명만 있고 효과가 없던 29개와 일부만 구현된 4개를 서버 `batch35.js`와 화면 코드에 구현했다. 새 이미지 등록 없이 기존 시트를 재사용했다.

- `accelCritSpin`: 치명타 때 이동 속도 버프(기존 치명타 섬광)
- `twinCritSync`: 치명타 때 쌍검 대기시간 환급(시전당 상한)
- `igniteCinderRefund`: 불탄 적 처치·적중 때 점화 대기시간 환급
- `healKillRefund`: 회복 중 처치 때 회복 대기시간 환급
- `exhaustShatterCd`: 탈진 적 처치 때 탈진 대기시간 환급
- `giantCritWave`: 치명타 때 검기 직선 장판(slashArc 재사용)
- `giantVitality`: 거대 검 중 처치 때 검 길이·회복
- `igniteScorchCrit`: 불타는 적 치명타 확률·피해, 치명타가 화상 연장(기존 화상 표시)
- `igniteFlameWave`: 회전마다 불꽃 검기 직선 장판(dashFlame 재사용)
- `igniteStackingBurn`: 화상 겹침·최대 중첩 둔화(기존 화상 표시)
- `igniteCauterize`: 점화 중 검이 투사체를 태워 지움, 불타는 적이 있으면 회복
- `ghostPhaseDodge`: 유체화 중 투사체 통과, 통과마다 검 피해 버프
- `ghostPhantomClone`: 유체화 시작·끝에 잔영 분신(phantomClone, 유령 잔영 재사용)
- `ghostSlipstream`: 유체화 중 다른 스킬 대기시간 회복 가속·유체화 연장
- `healRadiantNova`: 회복 틱마다 빛 고리(ringBurst 재사용), 맞은 적 약화
- `healCritBlessing`: 회복 중 치명타 확률·치명타 때 회복 연장
- `healOverhealFury`: 초과 회복 때 피해·회전 속도 버프
- `bloodFuelOverfill`: 초과 회복을 보호막으로
- `bloodFuelSiphonCd`: 적중 때 피의 연료 대기시간 환급·연장
- `crossGravitySnap`: 교점으로 끌어당긴 뒤 교점 폭발(crossBurst 재사용)
- `decoyBladeSpin`: 인형이 검을 들고 돌림(검 그림 재사용)
- `decoyCritBait`: 인형 근처 적 치명타 확률·피해, 치명타 때 인형 회복
- `bloodFuelCritFrenzy`: 치명타 누적 회복
- `bloodFuelExtendKill`: 처치 때 피의 연료 연장
- `bloodFuelCrimsonWave`: 선혈 파동(ringBurst 재사용), 맞은 적 받는 피해 증가
- `bloodFuelVampOrb`: 혈구가 공전하며 투사체를 막고 피해(vampOrbs, 수호 구슬 색 바꿈)
- `decoyMatryoshka`: 인형이 부서지면 작은 인형으로 나뉨
- `comboReverseParry`: 받아치기 뒤 역회전 베기 자동 발동, 피해 배율
- `comboGhostBlink`: 유체화 중 점멸 대기시간 감소·거리 증가
- `decoyVortexDoll`: 부서질 때 충격파(ringBurst 재사용)
- `accelOverheat`: 3바퀴마다 화염 고리(igniteBurst 재사용)
- `decoyMarchingGolem`: 크기·체력 배율 적용, 골렘 인형을 크게(세피아 톤) 그림
- `cloneMastery`: 떠 있는 검과 함께 분신 몸체를 그림

설명 점검(DESCRIPTION_AUDIT.md)에서 나온 빠진 보너스도 같이 구현했다: `giantProjectileCleave`(검으로 투사체 지우기·검 피해), `accelCentrifugalReach`(바깥쪽 절반 검 피해), `ignitePyreExecute`(화상 피해), `healSanctuaryTrail`(장판 회복·받는 피해), `turretOverclock`(포탑 회전), `decoySoulLink`·`veilOverloadSpin`(회전), `exhaustPowerTheft`(검 길이·회전). 곱해지는 효과는 설명을 `~배`로 고쳤다.

## 전체 결과

| 출처 | id | 이름 | 결과 |
|---|---|---|---|
| gameRules.js | `lance` | 불굴 | 수치·규칙 증강(gameRules/skillBook에서 적용) |
| gameRules.js | `originFortune` | 천운 | 수치·규칙 증강(gameRules/skillBook에서 적용) |
| gameRules.js | `originRevive` | 전선 복귀 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `originRecruit` | 망자 징집 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `originCluster` | 별무리 | 수치·규칙 증강(gameRules/skillBook에서 적용) |
| gameRules.js | `originSpecialist` | 주특기 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `originTwin` | 대칭 검무 | 수치·규칙 증강(gameRules/skillBook에서 적용) |
| gameRules.js | `originEscort` | 엄호 사격 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `originSlots` | 무장 확장 | 수치·규칙 증강(gameRules/skillBook에서 적용) |
| gameRules.js | `originGravity` | 천체의 견인 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `originHaste` | 속행 | 수치·규칙 증강(gameRules/skillBook에서 적용) |
| gameRules.js | `originBigBlade` | 대검 | 수치·규칙 증강(gameRules/skillBook에서 적용) |
| gameRules.js | `originTip` | 벼린 칼끝 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `originFrost` | 서리날 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `originEscape` | 퇴로 확보 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `originEmbers` | 불씨 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `originDamage` | 화력 | 수치·규칙 증강(gameRules/skillBook에서 적용) |
| gameRules.js | `originMaxHp` | 강인함 | 수치·규칙 증강(gameRules/skillBook에서 적용) |
| gameRules.js | `originSpeed` | 경쾌한 발걸음 | 수치·규칙 증강(gameRules/skillBook에서 적용) |
| gameRules.js | `originCrit` | 정밀 | 수치·규칙 증강(gameRules/skillBook에서 적용) |
| gameRules.js | `originGuard` | 방호 | 수치·규칙 증강(gameRules/skillBook에서 적용) |
| gameRules.js | `lightWrist` | 가벼운 손목 | 수치·규칙 증강(gameRules/skillBook에서 적용) |
| gameRules.js | `bloodiedBlade` | 피 묻은 칼날 | 은퇴(선택지에 안 나옴) |
| gameRules.js | `heavySwing` | 묵직한 한 방 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `ironOrbit` | 철벽 궤도 | 수치·규칙 증강(gameRules/skillBook에서 적용) |
| gameRules.js | `closeCombat` | 초근접 전투 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `overloadSpin` | 과부하 회전 | 수치·규칙 증강(gameRules/skillBook에서 적용) |
| gameRules.js | `decisiveHit` | 확정된 일격 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `criticalOpening` | 치명적 틈새 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `bleedingEdge` | 핏빛 칼날 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `critHarvest` | 치명타 수확 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `overkill` | 과잉 살상 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `deathSentence` | 사형 선고 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `battleRhythm` | 전투의 리듬 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `bloodPrice` | 피의 대가 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `spin` | 날쌘 궤도 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `haste` | 신속한 시전 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `top` | 팽이 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `cyclone` | 회오리 베기 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `length` | 장검 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `duration` | 거인의 호흡 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `reach` | 긴 창끝 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `pierce` | 예리한 일격 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `runner` | 질주 칼날 | 수치·규칙 증강(gameRules/skillBook에서 적용) |
| gameRules.js | `fleet` | 가벼운 발 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `armor` | 단단한 피부 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `harvest` | 수확의 칼날 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `longThrow` | 먼 비행 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `momentum` | 가속 돌진 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `reverse` | 역류 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `chain` | 연쇄 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `bloodlust` | 피의 갈증 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `knockback` | 중량 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `tip` | 칼끝 일격 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `vampire` | 피의 수확 | 수치·규칙 증강(gameRules/skillBook에서 적용) |
| gameRules.js | `doubleEdge` | 쌍날검 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `pursuit` | 추격 찌르기 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `pursuitDash` | 추격 돌진 | 수치·규칙 증강(gameRules/skillBook에서 적용) |
| gameRules.js | `execute` | 처형 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `riposte` | 반격 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `spoils` | 전리품 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `thorns` | 가시 갑옷 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `untouchable` | 불가침 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `turretTwin` | 포병대 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `aftershock` | 여진 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `wildfire` | 들불 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `frenzy` | 칼춤 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `firstBeat` | 첫 박자 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `scent` | 경험의 향기 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `critEdge` | 치명 검식 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `keenEye` | 날카로운 눈 | 수치·규칙 증강(gameRules/skillBook에서 적용) |
| gameRules.js | `heavyCrit` | 급소 가격 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `critTip` | 칼끝 급소 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `critThrust` | 정밀 찌르기 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `breather` | 숨 고르기 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `turretCommand` | 분신 지휘 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `tempest` | 태풍 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `quake` | 지각 붕괴 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `colossus` | 거상 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `glassCannon` | 유리 대포 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `twin` | 쌍아 | 은퇴(선택지에 안 나옴) |
| gameRules.js | `berserk` | 광전사 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `mirror` | 분신 찌르기 | 은퇴(선택지에 안 나옴) |
| gameRules.js | `mirrorDash` | 분신 돌진 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `immortal` | 불사 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `orb` | 수호 구슬 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `corpseBomb` | 시체 폭발 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `guillotine` | 단두대 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `blinkStrike` | 착지 충격 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `dashReflect` | 돌진 반사 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `debt` | 빚진 힘 | 수치·규칙 증강(gameRules/skillBook에서 적용) |
| gameRules.js | `critHeal` | 피의 치명 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `critChain` | 치명 연쇄 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `critExecute` | 확인 사살 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `critShock` | 치명 충격 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `extraBlade` | 위성 검 | 수치·규칙 증강(gameRules/skillBook에서 적용) |
| gameRules.js | `smite` | 벼락 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `chrono` | 시간 왜곡 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `parry` | 반사 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `orbPrism` | 구슬 성좌 | 수치·규칙 증강(gameRules/skillBook에서 적용) |
| gameRules.js | `orbVolley` | 별무리 사격 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `critBurst` | 치명 폭발 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `critLord` | 필살 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `critConversion` | 결정타 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `thornBastion` | 가시 성채 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `lightning` | 연쇄 번개 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `bladeStorm` | 검의 폭풍 | 은퇴(선택지에 안 나옴) |
| gameRules.js | `stormLord` | 뇌신 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `perpetual` | 영구 기관 | 수치·규칙 증강(gameRules/skillBook에서 적용) |
| gameRules.js | `titanForm` | 거인화 | 수치·규칙 증강(gameRules/skillBook에서 적용) |
| gameRules.js | `chainReaction` | 연쇄 폭발 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `stormMath` | 폭풍의 계산 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `brink` | 삶과 죽음의 경계 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `guardians` | 수호 검진 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `vampLord` | 흡혈 군주 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `gravity` | 중력장 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `relentless` | 무자비한 추격 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `hardShell` | 단단한 껍질 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `shardMail` | 파편 갑주 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `bodyBash` | 몸통 박치기 | 은퇴(선택지에 안 나옴) |
| gameRules.js | `moveShot` | 기동 사격 | 은퇴(선택지에 안 나옴) |
| gameRules.js | `manaLoop` | 마력 순환 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `doubleCast` | 이중 시전 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `warLord` | 전장의 지배자 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `comboRhythm` | 연타 리듬 | 은퇴(선택지에 안 나옴) |
| gameRules.js | `quickStart` | 급발진 | 수치·규칙 증강(gameRules/skillBook에서 적용) |
| gameRules.js | `recoilSpin` | 반동 회전 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `offsetOrbit` | 편심 궤도 | 수치·규칙 증강(gameRules/skillBook에서 적용) |
| gameRules.js | `ellipseSlash` | 타원 베기 | 수치·규칙 증강(gameRules/skillBook에서 적용) |
| gameRules.js | `halfSwing` | 반바퀴 강타 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `windlessZone` | 무풍 지대 | 은퇴(선택지에 안 나옴) |
| gameRules.js | `centripetal` | 구심력 베기 | 은퇴(선택지에 안 나옴) |
| gameRules.js | `fanAfterimage` | 부채꼴 잔상 | 은퇴(선택지에 안 나옴) |
| gameRules.js | `gearShift` | 기어 변속 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `twinOrbit` | 쌍궤도 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `accelPedal` | 가속 페달 | 수치·규칙 증강(gameRules/skillBook에서 적용) |
| gameRules.js | `frictionHeat` | 마찰열 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `straightLunge` | 직선 궤적 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `allRoundSlash` | 사방 베기 | 수치·규칙 증강(gameRules/skillBook에서 적용) |
| gameRules.js | `centerShift` | 무게 중심 이동 | 은퇴(선택지에 안 나옴) |
| gameRules.js | `crescentOrbit` | 초승달 궤도 | 수치·규칙 증강(gameRules/skillBook에서 적용) |
| gameRules.js | `vacuumSpin` | 진공 회전 | 은퇴(선택지에 안 나옴) |
| gameRules.js | `refluxBlade` | 역류하는 칼날 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `voidSlash` | 궤도 검기 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `focusArc` | 집중된 궤도 | 은퇴(선택지에 안 나옴) |
| gameRules.js | `shortBlade` | 단검 변환 | 수치·규칙 증강(gameRules/skillBook에서 적용) |
| gameRules.js | `sharpTip` | 예리한 팁 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `tipBlast` | 끝부분 폭발 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `handleStrike` | 손잡이 타격 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `adaptiveLength` | 적응형 길이 | 은퇴(선택지에 안 나옴) |
| gameRules.js | `mirrorSatellite` | 거울 위성 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `guardSword` | 고정형 수호검 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `rearGuard` | 후방 경계검 | 은퇴(선택지에 안 나옴) |
| gameRules.js | `flexBlade` | 유연한 검신 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `endlessScabbard` | 무한 검집 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `bladeExtend` | 칼날 연장술 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `reversedSize` | 역전된 크기 | 수치·규칙 증강(gameRules/skillBook에서 적용) |
| gameRules.js | `boomerangSatellite` | 부메랑 위성 | 은퇴(선택지에 안 나옴) |
| gameRules.js | `chainBlade` | 사슬 칼날 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `mercuryBlade` | 수은 검 | 수치·규칙 증강(gameRules/skillBook에서 적용) |
| gameRules.js | `clockSaw` | 기계식 검 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `twinTip` | 쌍둥이 끝 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `fixedSatellite` | 고정 위성 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `chaseSatellite` | 추적 위성 | 수치·규칙 증강(gameRules/skillBook에서 적용) |
| gameRules.js | `bladeHone` | 칼날 연마 | 수치·규칙 증강(gameRules/skillBook에서 적용) |
| gameRules.js | `maceTip` | 철퇴 변환 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `meteorBlade` | 유성 검 | 은퇴(선택지에 안 나옴) |
| gameRules.js | `dualTip` | 이중 끝 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `resonanceSatellite` | 공명 위성 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `splitFragments` | 분열하는 검 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `bladeRing` | 전방위 칼날 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `giantSatellite` | 거대 위성 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `firstMeet` | 첫 만남 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `revengeBlade` | 복수의 칼날 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `overCrit` | 과잉 치명 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `critStreak` | 연속 치명 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `steadyDeal` | 안정적 딜 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `gamblerSword` | 도박사의 검 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `comboMaster` | 콤보 마스터 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `exposeWeakness` | 약점 노출 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `chargeBreaker` | 돌진 파괴자 | 은퇴(선택지에 안 나옴) |
| gameRules.js | `critChainBlast` | 연쇄 치명 폭발 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `quantumStrike` | 양자 타격 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `deadlyReflect` | 치명적 반사 | 은퇴(선택지에 안 나옴) |
| gameRules.js | `anchorBlast` | 생명의 닻 폭발 | 은퇴(선택지에 안 나옴) |
| gameRules.js | `oathReturn` | 불굴의 반격 | 은퇴(선택지에 안 나옴) |
| gameRules.js | `soulFlame` | 영혼의 불꽃 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `killChain` | 처치 연쇄 반응 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `battleHunger` | 전투의 굶주림 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `elitePredator` | 정예 포식자 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `bossLoot` | 보스 전리품 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `isolation` | 고립 유도 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `corpseFrost` | 시체 빙결 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `preyMark` | 사냥감 표식 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `chainCollision` | 충돌 연쇄 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `wallBang` | 벽 꿍 | 은퇴(선택지에 안 나옴) |
| gameRules.js | `recycleShot` | 재활용 탄환 | 은퇴(선택지에 안 나옴) |
| gameRules.js | `emberSpread` | 불씨 전이 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `sweepAll` | 일망타진 | 은퇴(선택지에 안 나옴) |
| gameRules.js | `endlessHunt` | 끝없는 사냥 | 수치·규칙 증강(gameRules/skillBook에서 적용) |
| gameRules.js | `endlessCombo` | 무한 콤보 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `segmentCut` | 꼬리 자르기 | 은퇴(선택지에 안 나옴) |
| gameRules.js | `cloneSight` | 분신 간파 | 은퇴(선택지에 안 나옴) |
| gameRules.js | `chargeSnipe` | 돌진 저격 | 은퇴(선택지에 안 나옴) |
| gameRules.js | `hazardReversal` | 장판 역전 | 은퇴(선택지에 안 나옴) |
| gameRules.js | `healSiphon` | 치유 방해 | 은퇴(선택지에 안 나옴) |
| gameRules.js | `stackBlast` | 중첩 폭발 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `grudge` | 원한 | 은퇴(선택지에 안 나옴) |
| gameRules.js | `sustainedFire` | 지속 화력 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `summonBoost` | 소환물 강화 | 은퇴(선택지에 안 나옴) |
| gameRules.js | `chainKnock` | 연쇄 넉백 | 피해 숫자·기본 타격만(설명에 별도 그림 약속 없음) |
| gameRules.js | `collapse` | 중심 붕괴 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `counterWindow` | 역습의 기회 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `overhealShield` | 초과 회복 저장 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `shieldRetort` | 깨진 보호막 반격 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `damageSpread` | 피해 분산 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `bloodShield` | 피의 방패 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `guardianAura` | 수호의 기운 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `lifeLink` | 생명 공유 | 은퇴(선택지에 안 나옴) |
| gameRules.js | `quickAid` | 신속 응급처치 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `healReflect` | 회복 반사 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `nearMiss` | 전투 회피 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `collisionRebound` | 충돌 반발 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `preemptiveBump` | 선제 충돌 | 은퇴(선택지에 안 나옴) |
| gameRules.js | `ghostStep` | 유령 발걸음 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `anchorWeight` | 무게추 | 은퇴(선택지에 안 나옴) |
| gameRules.js | `sharpTurn` | 급선회 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `miniShield` | 미니 방패 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `shotBurst` | 투사체 폭발 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `slowReverse` | 둔화 역전 | 은퇴(선택지에 안 나옴) |
| gameRules.js | `centrifugal` | 원심 이동 | 은퇴(선택지에 안 나옴) |
| gameRules.js | `lastCharge` | 첫 발 강화 | 은퇴(선택지에 안 나옴) |
| gameRules.js | `skillAmp` | 마력 증폭 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `skillEcho` | 스킬 반향 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `singleFocus` | 단일 스킬 집중 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `energyRelease` | 에너지 방출 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `savedMana` | 저축된 마나 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `oathReflect` | 불굴의 맹세 반사 | 은퇴(선택지에 안 나옴) |
| gameRules.js | `levelShock` | 레벨업 충격파 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `levelReset` | 레벨업 쿨초기화 | 은퇴(선택지에 안 나옴) |
| gameRules.js | `frostShatter` | 빙결 쇄빙 | 은퇴(선택지에 안 나옴) |
| gameRules.js | `chaosAmp` | 혼돈의 증폭 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `dice` | 주사위 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `fateScale` | 운명의 저울 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `timeStop` | 시간 정지 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `gravityFlip` | 중력 반전 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `luckySeven` | 행운의 숫자 7 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `mirrorWorld` | 거울 세계 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `disarm` | 무장 해제 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `goldenAge` | 황금의 시대 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `anomalyDevour` | 변칙 포식 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `anomalyTamer` | 변칙 길들이기 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `wizard` | 마법사 전직 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `bombMania` | 폭탄광 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `waveShot` | 파동 발사 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `meteorFall` | 유성 낙하 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `tauntFlag` | 도발의 깃발 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `duelArena` | 결투의 장 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `mirrorShard` | 거울 파편 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `shockAbsorb` | 충격 흡수기 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `portal` | 차원문 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `skillCopy` | 스킬 복사 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `perfectTiming` | 완벽한 타이밍 | 은퇴(선택지에 안 나옴) |
| gameRules.js | `bladeFall` | 칼날 비 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `soulBond` | 영혼 결속 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `allSwords` | 모두가 나의 검 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `screenSword` | 화면 끝까지 검 | 수치·규칙 증강(gameRules/skillBook에서 적용) |
| gameRules.js | `fanBlade` | 선풍기 | 수치·규칙 증강(gameRules/skillBook에서 적용) |
| gameRules.js | `bodyBlade` | 내가 곧 검이다 | 은퇴(선택지에 안 나옴) |
| gameRules.js | `splitClones` | 무한 분열 검 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `reverseTwin` | 역방향 쌍둥이 | 피해 숫자·기본 타격만(설명에 별도 그림 약속 없음) |
| gameRules.js | `rubberBlade` | 고무줄 검 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `gravityGod` | 중력 검신 | 은퇴(선택지에 안 나옴) |
| gameRules.js | `bladeWalk` | 검의 산책 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `bladeShards` | 칼날의 비 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `planetSystem` | 공전 행성계 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `eraserSword` | 지우개 검 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `mirrorGiant` | 거울 세계의 검 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `reflexSplit` | 반사 신경 1000% | 수치·패시브(그릴 것 없음) |
| gameRules.js | `blackHoleTip` | 블랙홀 칼끝 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `lightTrail` | 빛의 궤적 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `critBlessing` | 치명타의 축복 | 은퇴(선택지에 안 나옴) |
| gameRules.js | `superCrit` | 슈퍼 치명타 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `nukeChain` | 핵폭발 연쇄 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `damageCompound` | 피해량 복리 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `deathDomino` | 죽음의 도미노 | 피해 숫자·기본 타격만(설명에 별도 그림 약속 없음) |
| gameRules.js | `heavenSmite` | 천벌 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `doomRoulette` | 파멸의 룰렛 | 피해 숫자·기본 타격만(설명에 별도 그림 약속 없음) |
| gameRules.js | `painEcho` | 고통의 메아리 | 그림 연결 확인(적 머리 위 칼 표식 3개·박힘 타격 이펙트) |
| gameRules.js | `bossPunch` | 보스 원펀맨 | 피해 숫자·기본 타격만(설명에 별도 그림 약속 없음) |
| gameRules.js | `bloodStorm` | 피의 폭풍 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `cooldownDecor` | 졸음 쿨타임 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `volleyCast` | 일제 사격 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `cloneMastery` | 분신술 극의 | 구현(batch35): 떠 있는 검과 함께 분신 몸체를 그림 |
| gameRules.js | `bossSummonTicket` | 보스 소환권 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `giantEvolution` | 거인화 3단 변신 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `antBody` | 개미 군단화 | 수치·규칙 증강(gameRules/skillBook에서 적용) |
| gameRules.js | `allyConvert` | 적 아군화 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `miniBossFriend` | 보스 친구 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `pacifistCounter` | 무결의 역습 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `bodyBashKing` | 몸통 박치기 왕 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `magnetMan` | 자석 인간 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `glassCannonApex` | 유리 대포의 극치 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `selfDestruct` | 자폭 버튼 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `augmentCopier` | 증강 복사기 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `gamblerChest` | 도박사의 상자 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `lilliput` | 소인국 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `brobdingnag` | 거인국 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `endlessLevelUp` | 무한 레벨업 | 수치·규칙 증강(gameRules/skillBook에서 적용) |
| gameRules.js | `speedrunMode` | 스피드런 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `creatorGift` | 제작자의 선물 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `bladeTempest` | 칼바람 회오리 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `rpsSword` | 가위바위보 검 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `elasticArm` | 고무고무 팔 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `weaponThief` | 무기 도둑 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `spaceDefense` | 우주 방위대 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `fidgetSpinner` | 피젯 스피너 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `chainsawMode` | 전기톱 모드 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `invisibleGiantBlade` | 투명 인간과 거대한 칼 | 수치·규칙 증강(gameRules/skillBook에서 적용) |
| gameRules.js | `boomerangMain` | 부메랑 회전 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `tipFishing` | 칼끝 낚시 | 은퇴(선택지에 안 나옴) |
| gameRules.js | `resonanceBell` | 공명 종소리 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `laserPointer` | 레이저 포인터 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `swordChorus` | 검들의 합창 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `zeroGravitySpin` | 무중력 회전 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `fireworkBlade` | 폭죽 칼날 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `snowballSword` | 눈덩이 검 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `clockHands` | 시계바늘 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `bladeCloneBug` | 칼날 복제 버그 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `anchorHook` | 생명의 닻 낚시 | 은퇴(선택지에 안 나옴) |
| gameRules.js | `enemyInfighting` | 적 내분 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `aoeAbsorb` | 광역 흡수 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `shotBetrayal` | 투사체 아군화 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `gravityToy` | 중력 장난감 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `miniBoss` | 보스 미니화 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `xpBomb` | 경험치 폭탄 | 은퇴(선택지에 안 나옴) |
| gameRules.js | `monsterPacman` | 몬스터 팩맨 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `mirrorRoom` | 거울 방 | 은퇴(선택지에 안 나옴) |
| gameRules.js | `hpSwap` | 체력바 교환 | 은퇴(선택지에 안 나옴) |
| gameRules.js | `knockbackBilliards` | 무한 넉백 당구 | 피해 숫자·기본 타격만(설명에 별도 그림 약속 없음) |
| gameRules.js | `godParry` | 패링의 신 | 피해 숫자·기본 타격만(설명에 별도 그림 약속 없음) |
| gameRules.js | `gemcutter` | 보석 세공사 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `bossOnePlusOne` | 보스 1+1 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `discoBall` | 디스코 볼 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `catPunch` | 고양이 펀치 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `meteorStep` | 메테오 스텝 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `fearGaze` | 공포의 눈빛 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `danceTime` | 무적의 댄스타임 | 은퇴(선택지에 안 나옴) |
| gameRules.js | `giantBoulder` | 거대 돌덩이 소환 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `copyPaste` | 복사 붙여넣기 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `goldSupremacy` | 황금 만능주의 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `runawayTrain` | 폭주 기관차 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `sonicBlast` | 음파 공격 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `mysteryBoxAddict` | 랜덤 박스 중독 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `elementalist` | 원소 술사 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `extraOfferSlots` | 무한 증강 슬롯 | 수치·규칙 증강(gameRules/skillBook에서 적용) |
| gameRules.js | `timeLoop` | 타임 루프 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `accelZone` | 가속 구역 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `spaceSlash` | 공간 절단 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `teleportStrike` | 텔레포트 평타 | 은퇴(선택지에 안 나옴) |
| gameRules.js | `speedSwitch` | 배속 스위치 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `borrowedPower` | 미래에서 빌린 힘 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `critLotto` | 치명타 로또 | 수치·규칙 증강(gameRules/skillBook에서 적용) |
| gameRules.js | `deathAuction` | 죽음의 경매 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `delayStamp` | 지연 폭발 도장 | 고침: 쌓인 피해가 터질 때 파멸 파열(art410) |
| gameRules.js | `mirrorGuard` | 거울 방패 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `concaveMirror` | 오목 거울 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `dimShield` | 차원 방패 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `dogWalk` | 강아지 산책 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `bowlingBall` | 볼링공 변신 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `vendingMachine` | 자판기 소환 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `ghostFleet` | 유령 선단 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `bombCourier` | 폭탄 배달부 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `scarecrowParty` | 허수아비 파티 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `hornetNest` | 벌집 건드리기 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `giantCactus` | 거대 선인장 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `wispEscort` | 도깨비불 호위 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `dragonBreath` | 드래곤 브레스 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `magicalGirl` | 마법소녀 변신 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `iceSlide` | 투명 미끄럼틀 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `ufoAbduct` | UFO 납치 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `wormMarch` | 지렁이 대행진 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `treasureMap` | 해적의 보물지도 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `critJackpot` | 크리티컬 잭팟 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `diceSword` | 주사위 검술 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `allIn` | 올인 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `xpGamble` | 경험치 도박 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `allOrNothing` | 100% 또는 0% | 수치·패시브(그릴 것 없음) |
| gameRules.js | `critInversion` | 치명타 역전 | 은퇴(선택지에 안 나옴) |
| gameRules.js | `damagePiggyBank` | 피해량 저금통 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `randomAugmentTrial` | 무작위 증강 체험 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `skillRoulette` | 스킬 룰렛 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `oneShotDuel` | 한 방 승부 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `bossRush` | 보스 러시 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `bloodAltar` | 피의 제단 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `collectorDream` | 수집가의 꿈 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `rapierForm` | 레이피어 변환 | 수치·규칙 증강(gameRules/skillBook에서 적용) |
| gameRules.js | `whipBlade` | 채찍 검 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `nunchuckSpin` | 쌍절곤 회전 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `fanSpread` | 부채꼴 산개 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `shurikenForm` | 수리검 화신 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `crossHolyBlades` | 십자가 성검 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `pendulumArc` | 시계추 진자 | 수치·규칙 증강(gameRules/skillBook에서 적용) |
| gameRules.js | `spiralDrill` | 나선 드릴 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `elasticHinge` | 변칙 공명 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `scissorCut` | 가위질 | 피해 숫자·기본 타격만(설명에 별도 그림 약속 없음) |
| gameRules.js | `metronomeBlade` | 메트로놈 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `auraFishingLine` | 검기 낚시줄 | 은퇴(선택지에 안 나옴) |
| gameRules.js | `magnetTip` | 자석 칼끝 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `halfGreatsword` | 반토막 대검 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `antennaBlade` | 확장식 안테나 검 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `glassSword` | 유리 검 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `rainbowPrismBlade` | 무지개 프리즘 검 | 피해 숫자·기본 타격만(설명에 별도 그림 약속 없음) |
| gameRules.js | `shadowCloneBlade` | 그림자 분신 검 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `rearGuardWings` | 후방 방어 날개 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `angleLockSpin` | 회전 각도 고정 | 수치·규칙 증강(gameRules/skillBook에서 적용) |
| gameRules.js | `moonBlade` | 달의 검 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `shotAbsorbBlade` | 투사체 흡수 검 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `trinityBlades` | 삼위일체 검 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `constellationLink` | 별자리 연결 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `suicideSatellite` | 자폭 위성 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `shieldSatellite` | 방패 위성 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `accelSatellite` | 가속 위성 | 수치·규칙 증강(gameRules/skillBook에서 적용) |
| gameRules.js | `reverseEdgeBlade` | 역날 검 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `reverseOrbit` | 반전 궤도 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `infiniteThrust` | 사거리 무한 찌르기 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `bloodSword` | 혈검 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `contactCounterBlade` | 충돌 반사 검 | 고침: 세 번 베기마다 섬광 일섬 칼자국(art416)을 매번 다른 각도로 |
| gameRules.js | `windupClockBlade` | 기계식 태엽 검 | 수치·규칙 증강(gameRules/skillBook에서 적용) |
| gameRules.js | `magneticSword` | 자성 검 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `sonicSword` | 음향 검 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `spinBoomerang` | 회전 부메랑 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `lightspeedSlash` | 빛의 속도로 베기 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `bladeResonance` | 검의 공명 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `legendarySword` | 전설의 검 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `bladeEdgeConvert` | 응축된 칼날 | 수치·규칙 증강(gameRules/skillBook에서 적용) |
| gameRules.js | `shotTreason` | 투사체 배신 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `decoyBackfire` | 분신 역이용 | 은퇴(선택지에 안 나옴) |
| gameRules.js | `healerSteal` | 치유사 훔치기 | 은퇴(선택지에 안 나옴) |
| gameRules.js | `shieldBreaker` | 방패 뚫기 | 은퇴(선택지에 안 나옴) |
| gameRules.js | `summonerSilence` | 소환사 침묵 | 은퇴(선택지에 안 나옴) |
| gameRules.js | `centipedeCut` | 지네 마디 절단 | 은퇴(선택지에 안 나옴) |
| gameRules.js | `pullStake` | 말뚝 뽑기 | 은퇴(선택지에 안 나옴) |
| gameRules.js | `enemyClash` | 적 충돌 피해 | 은퇴(선택지에 안 나옴) |
| gameRules.js | `trapReversal` | 함정 역이용 | 은퇴(선택지에 안 나옴) |
| gameRules.js | `bossStagger` | 보스 무력화 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `bewildered` | 어리둥절 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `chargeBait` | 돌진 유도 | 은퇴(선택지에 안 나옴) |
| gameRules.js | `mineDefuser` | 지뢰 해체반 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `enrageReversal` | 광폭화 역전 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `staticCharge` | 정전기 축적 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `elementReverse` | 역류하는 원소 | 은퇴(선택지에 안 나옴) |
| gameRules.js | `powerZone` | 파워 존 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `explosiveBarrel` | 자폭 배럴 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `jumpPad` | 점프대 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `invulnBell` | 무적의 종 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `campfire` | 모닥불 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `wallRebound` | 벽 반사 보너스 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `allyStake` | 아군 말뚝 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `floorDrawing` | 바닥 그림 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `shadowTrap` | 그림자 덫 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `mobileZone` | 이동식 장판 | 은퇴(선택지에 안 나옴) |
| gameRules.js | `zoneDetonate` | 장판 폭파 | 은퇴(선택지에 안 나옴) |
| gameRules.js | `giantPad` | 거대화 패드 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `zigzagRun` | 지그재그 달리기 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `circleMove` | 원형 무빙 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `driftSpark` | 드리프트 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `orbitMove` | 회전 이동 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `tightrope` | 줄타기 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `cloneSwap` | 분신 스왑 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `rootedTop` | 뿌리 내린 팽이 | 은퇴(선택지에 안 나옴) |
| gameRules.js | `stepOffBlade` | 발 떼는 순간 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `markedRiposte` | 노려 둔 반격 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `holdBreath` | 길게 숨 참기 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `satelliteThrow` | 위성 투창 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `brinkRoar` | 벼랑 끝 포효 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `phoenixFeather` | 불사조의 깃털 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `delayedPain` | 고통 지연 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `bloodSpellCast` | 선혈의 시전 | 은퇴(선택지에 안 나옴) |
| gameRules.js | `riskyGamble` | 위험한 도박 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `bloodCraver` | 피의 갈망자 | 은퇴(선택지에 안 나옴) |
| gameRules.js | `hitAccel` | 피격 가속 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `vitalSplit` | 피를 나눈 검 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `shieldDump` | 보호막 몰빵 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `skillEchoMark` | 스킬 궤적 저장 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `spellSwapper` | 실시간 교체 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `bossTransform` | 보스 변신 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `ringMiniGame` | 미니 게임 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `enemyShrinker` | 적 축소기 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `giantGem` | 거대 보석 | 은퇴(선택지에 안 나옴) |
| gameRules.js | `buffRoulette` | 랜덤 버프 룰렛 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `miniMe` | 미니 나 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `shotConductor` | 투사체 지휘자 | 은퇴(선택지에 안 나옴) |
| gameRules.js | `invertedControls` | 거꾸로 조작 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `bloodLottery` | 피의 복권 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `skillCopier` | 스킬 복사기 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `fateCoin` | 운명의 동전 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `goblinClub` | 도깨비 방망이 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `shadowLegion` | 그림자 군단 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `catSpirit` | 고양이 소환 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `endlessTrail` | 무한 궤적 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `chaosBlade` | 혼돈의 검 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `energyDrink` | 에너지 드링크 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `bluffGuard` | 허세 방어 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `scratchTicket` | 즉석 복권 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `doubleOrNothing` | 더블 오어 낫싱 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `slotMachine` | 슬롯머신 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `goldenCoinFlip` | 황금 양면 동전 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `cursedDice` | 저주받은 20면체 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `highRoller` | 하이 롤러 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `wildCardSpell` | 조커 주문 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `casinoRoyale` | 카지노 로얄 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `jackpotOverdrive` | 잭팟 폭주 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `mysteryTicket` | 미지의 복권 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `luckyReroll` | 행운의 리롤 | 수치·규칙 증강(gameRules/skillBook에서 적용) |
| gameRules.js | `augmentReforge` | 증강 재련 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `blackMarketBundle` | 암시장 꾸러미 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `prismaticPouch` | 보랏빛 주머니 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `silverAlchemy` | 은빛 연금술 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `gamblerChoice` | 도박사의 선택지 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `goldenSack` | 황금 보따리 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `forbiddenBox` | 금지된 상자 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `tableFlip` | 판 뒤집기 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `persistentAim` | 끈질긴 노림수 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `risingFervor` | 기세 축적 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `guardianSpirit` | 수호령 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `skillChainBurst` | 스킬 연쇄 폭발 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `reverseChainReset` | 역순 연쇄 초기화 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `eraOfTurret` | 포탑의 시대 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `eraOfBoomerang` | 부메랑의 시대 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `eraOfSmite` | 벼락의 시대 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `eraOfWall` | 검벽의 시대 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `eraOfIaido` | 발도의 시대 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `eraOfSaw` | 톱날의 시대 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `eraOfCross` | 십자 검흔의 시대 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `perfectFinale` | 완벽한 피날레 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `magicBullet` | 마법의 탄환 | 은퇴(선택지에 안 나옴) |
| gameRules.js | `eyeOfTyphoon` | 태풍의 중심 | 은퇴(선택지에 안 나옴) |
| gameRules.js | `unlimitedBladeWorks` | 무한의 검제 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `oneStrikeKill` | 일격 필살 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `billiardKnockback` | 부딪히는 몸 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `bladeSlide` | 칼날 미끄럼 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `uncooledBlood` | 식지 않는 피 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `overflowingCup` | 넘치는 잔 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `electrified` | 대전 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `gravityTarget` | 끌어당길 자리 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `bannerRun` | 깃발 들고 달리기 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `sanctuaryFence` | 성역의 울타리 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `underUmbrella` | 우산 아래 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `execPreview` | 처형 예고 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `doomReserve` | 파국 예약 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `titanSteps` | 거인의 발걸음 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `aimedParry` | 조준 반사 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `tipBindGravity` | 검 끝 포박 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `bladeCorridor` | 검의 회랑 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `frozenGarden` | 멈춘 정원 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `criticalMass` | 임계 질량 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `silentStorm` | 고요한 폭풍 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `tipMastery` | 칼끝의 극의 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `devourShield` | 포식 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `thermalShock` | 온도차 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `counterRhythm` | 맞받는 박자 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `harvestFestival` | 수확제 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `cannonCorpse` | 포탄 시체 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `triBladeFormation` | 삼각 검진 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `sereneYard` | 고요한 뜰 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `reflectOrbs` | 반사 구슬 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `executionerEye` | 처형인의 눈 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `kingOfBrink` | 벼랑의 왕 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `thunderLedger` | 뇌전 장부 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `colossusDescent` | 거신 강림 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `hammerThrow` | 해머 던지기 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `yoyoEnemy` | 요요 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `giantSwing` | 거인의 휘두름 | 수치·규칙 증강(gameRules/skillBook에서 적용) |
| gameRules.js | `twinSwiftStep` | 쌍검 보법 | 수치·규칙 증강(gameRules/skillBook에서 적용) |
| gameRules.js | `igniteQuickSpark` | 화염 질주 | 수치·규칙 증강(gameRules/skillBook에서 적용) |
| gameRules.js | `ghostPhaseSpin` | 영체 가속 | 수치·규칙 증강(gameRules/skillBook에서 적용) |
| gameRules.js | `bloodFuelRush` | 혈기 질주 | 수치·규칙 증강(gameRules/skillBook에서 적용) |
| gameRules.js | `exhaustFragile` | 허약한 틈 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `igniteLongFlame` | 긴 불꽃 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `turretWideBlade` | 장검 포탑 | 수치·규칙 증강(gameRules/skillBook에서 적용) |
| gameRules.js | `ghostBreath` | 유령의 숨결 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `healInstantBurst` | 긴급 치유 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `healDurationExtend` | 이어지는 온기 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `healVitalEdge` | 활력의 검 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `twinCrossGuard` | 교차 방어 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `ghostWispBarrier` | 유령 장막 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `healCrisisBoost` | 위기 처방 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `exhaustSiphonSpeed` | 기력 탈취 | 수치·규칙 증강(gameRules/skillBook에서 적용) |
| gameRules.js | `giantCrushSlow` | 짓누르는 검압 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `slamBastion` | 대지 보호막 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `igniteAshGuard` | 잿빛 보호막 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `turretWard` | 수호 포탑 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `healCleansingPulse` | 정화의 파동 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `reverseMomentum` | 역풍 탄력 | 수치·규칙 증강(gameRules/skillBook에서 적용) |
| gameRules.js | `twinLongEdge` | 긴 쌍날 | 수치·규칙 증강(gameRules/skillBook에서 적용) |
| gameRules.js | `exhaustWideWave` | 넓어지는 탈진 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `exhaustDullShots` | 무뎌진 탄환 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `giantProjectileCleave` | 거검 파쇄 | 수치·규칙 증강(gameRules/skillBook에서 적용) |
| gameRules.js | `accelShieldSpin` | 회전 방벽 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `accelCritSpin` | 고속 급소 | 구현(batch35): 치명타 때 이동 속도 버프(기존 치명타 섬광) |
| gameRules.js | `twinCritSync` | 쌍검 급소 | 구현(batch35): 치명타 때 쌍검 대기시간 환급(시전당 상한) |
| gameRules.js | `igniteCinderRefund` | 잔불 회수 | 구현(batch35): 불탄 적 처치·적중 때 점화 대기시간 환급 |
| gameRules.js | `ghostChillPass` | 한기 통과 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `ghostReapCd` | 영혼 수확 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `healKillRefund` | 생기 회수 | 구현(batch35): 회복 중 처치 때 회복 대기시간 환급 |
| gameRules.js | `exhaustShatterCd` | 탈진 회수 | 구현(batch35): 탈진 적 처치 때 탈진 대기시간 환급 |
| gameRules.js | `exhaustDrainTouch` | 기력 흡수 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `reverseLacerate` | 역회전 열상 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `reverseDualEdge` | 양날 역회전 | 수치·규칙 증강(gameRules/skillBook에서 적용) |
| gameRules.js | `giantCritWave` | 거검 일도 | 구현(batch35): 치명타 때 검기 직선 장판(slashArc 재사용) |
| gameRules.js | `giantVitality` | 거인의 활력 | 구현(batch35): 거대 검 중 처치 때 검 길이·회복 |
| gameRules.js | `accelOverheat` | 과열 회전 | 구현(batch35): 3바퀴마다 화염 고리(igniteBurst 재사용) |
| gameRules.js | `accelCentrifugalReach` | 원심 연장 | 수치·규칙 증강(gameRules/skillBook에서 적용) |
| gameRules.js | `igniteScorchCrit` | 작열 치명 | 구현(batch35): 불타는 적 치명타 확률·피해, 치명타가 화상 연장(기존 화상 표시) |
| gameRules.js | `igniteFlameWave` | 화염 검기 | 구현(batch35): 회전마다 불꽃 검기 직선 장판(dashFlame 재사용) |
| gameRules.js | `igniteStackingBurn` | 겹치는 불길 | 구현(batch35): 화상 겹침·최대 중첩 둔화(기존 화상 표시) |
| gameRules.js | `igniteCauterize` | 화염 정화 | 구현(batch35): 점화 중 검이 투사체를 태워 지움, 불타는 적이 있으면 회복 |
| gameRules.js | `ghostCritAmbush` | 유령 습격 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `ghostPhaseDodge` | 반투명 회피 | 구현(batch35): 유체화 중 투사체 통과, 통과마다 검 피해 버프 |
| gameRules.js | `ghostSoulSiphon` | 영혼 흡수 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `ghostPhantomClone` | 잔영 유체 | 구현(batch35): 유체화 시작·끝에 잔영 분신(phantomClone, 유령 잔영 재사용) |
| gameRules.js | `ghostSlipstream` | 유체화 순풍 | 구현(batch35): 유체화 중 다른 스킬 대기시간 회복 가속·유체화 연장 |
| gameRules.js | `healRadiantNova` | 치유의 빛줄기 | 구현(batch35): 회복 틱마다 빛 고리(ringBurst 재사용), 맞은 적 약화 |
| gameRules.js | `healCritBlessing` | 활력의 급소 | 구현(batch35): 회복 중 치명타 확률·치명타 때 회복 연장 |
| gameRules.js | `healOverhealFury` | 넘쳐나는 생기 | 구현(batch35): 초과 회복 때 피해·회전 속도 버프 |
| gameRules.js | `healSanctuaryTrail` | 치유의 화단 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `healBulletPurge` | 정화 장막 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `exhaustCritPunish` | 무력화 급소 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `exhaustWitherDot` | 쇠약의 독기 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `exhaustWeightCrush` | 짓누르는 피로 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `exhaustShieldSteal` | 기력 방벽 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `exhaustChainCollapse` | 탈진 붕괴 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `boomerangTether` | 부메랑 검실 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `thrustRipOut` | 회수 파열 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `thrustLanceClear` | 파공 찌르기 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `turretOverclock` | 과충전 포탑 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `giantSeismicHits` | 거신의 진동 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `accelPhantomOrbit` | 잔상 궤도 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `twinBladeParry` | 쌍검 탄막 베기 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `twinResonanceWave` | 쌍검 공명진 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `slamShatterWave` | 지진 쇄도 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `igniteFireTrail` | 불길의 궤적 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `ignitePyreExecute` | 화장터 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `ghostSpectralBlades` | 영혼 검진 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `ghostHauntMark` | 빙의 표식 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `ghostAfterimageNova` | 유체화 잔상 폭발 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `ghostAutoPhase` | 위기 유체화 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `healAutoTrigger` | 자동 구급 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `healRadiantBlades` | 성광 검진 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `healVitalGrowth` | 생명의 뿌리 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `healBeamSmite` | 성광의 창 | 고침: 성광의 창: 맞은 적마다 '천벌' 빛의 검(heavenSmite)이 꽂히고 벼락 착지 섬광 |
| gameRules.js | `exhaustMiasmaAura` | 권태의 안개 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `exhaustPowerTheft` | 힘의 강탈 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `exhaustAutoWard` | 반사 탈진 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `exhaustResonanceBreak` | 무력 공명 | 고침: 공명 파열 때 검 공명 폭발(art381) |
| gameRules.js | `igniteSolarBlade` | 태양의 검 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `igniteSupernova` | 초신성 연소 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `ghostPhantomLord` | 망령 군주 | 고침: 나에게서 적으로 영혼 불꽃(art397)이 날아감(서버 hit에 fromX/fromY 추가) |
| gameRules.js | `healImmortalDawn` | 불멸의 여명 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `healEternalSpring` | 영원한 생명의 샘 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `exhaustTimeFreeze` | 정지된 세계 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `exhaustCurseDomain` | 영원한 탈진의 영역 | 수치·패시브(그릴 것 없음) |
| gameRules.js | `skillSlots6` | 여섯 갈래 검술 | 수치·규칙 증강(gameRules/skillBook에서 적용) |
| gameRules.js | `skillSlots8` | 여덟 갈래 검술 | 수치·규칙 증강(gameRules/skillBook에서 적용) |
| gameRules.js | `phaseError` | 위상 오차 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `glitchStep` | 글리치 스텝 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `codeEcho` | 잔상 오류 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `glitchClone` | 오류 복제 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| gameRules.js | `frameSkip` | 프레임 스킵 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| skillBook.js | `wallLaunch` | 날아가는 벽 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| skillBook.js | `wallPassage` | 칼날 통로 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| skillBook.js | `wallNet` | 두 겹 검벽 | 은퇴(선택지에 안 나옴) |
| skillBook.js | `wallIntercept` | 보스 저지 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| skillBook.js | `wallCitadel` | 성역의 요새 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| skillBook.js | `blinkCharge` | 돌격 2연속 | 은퇴(선택지에 안 나옴) |
| skillBook.js | `igniteSpread` | 점화 전염 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| skillBook.js | `smiteExecute` | 강타 처형 | 수치·패시브(그릴 것 없음) |
| skillBook.js | `decoyMagnet` | 인형 자석 | 은퇴(선택지에 안 나옴) |
| skillBook.js | `endlessTurret` | 무한 포탑 | 수치·패시브(그릴 것 없음) |
| skillBook.js | `slamFreeze` | 동결 파동 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| skillBook.js | `needleFocus` | 바늘비 집중 | 수치·패시브(그릴 것 없음) |
| skillBook.js | `wallImpact` | 검벽 충격 | 은퇴(선택지에 안 나옴) |
| skillBook.js | `ghostSlam` | 유체화 강타 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| skillBook.js | `igniteBurst` | 점화 폭발 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| skillBook.js | `snowRaid` | 표식 급습 | 은퇴(선택지에 안 나옴) |
| skillBook.js | `wallShotBoost` | 검벽 투사체 강화 | 은퇴(선택지에 안 나옴) |
| skillBook.js | `wallChill` | 서리 검벽 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| skillBook.js | `airFlip` | 공중 제비 | 은퇴(선택지에 안 나옴) |
| skillBook.js | `reverseGale` | 역회전 광풍 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| skillBook.js | `reverseKnockStun` | 충돌 베기 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| skillBook.js | `giantPulse` | 거대 검 파동 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| skillBook.js | `accelBurst` | 회전 가속 폭발 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| skillBook.js | `thrustPierce` | 찌르기 관통 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| skillBook.js | `dashFlame` | 돌진 베기 잔광 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| skillBook.js | `dashCharge` | 돌진 베기 충전 | 은퇴(선택지에 안 나옴) |
| skillBook.js | `twinCross` | 쌍검 교차 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| skillBook.js | `twinCrossBlast` | 쌍검 교차 폭발 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| skillBook.js | `turretBlast` | 검 포탑 자폭 | 은퇴(선택지에 안 나옴) |
| skillBook.js | `turretSlam` | 포탑 강화 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| skillBook.js | `turretLink` | 포탑 연계 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| skillBook.js | `turretBond` | 기사와 포탑 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| skillBook.js | `turretMarch` | 행군 포탑 | 수치·규칙 증강(gameRules/skillBook에서 적용) |
| skillBook.js | `boomerangOrbit` | 부메랑 궤도 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| skillBook.js | `boomerangMagnet` | 부메랑 자석 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| skillBook.js | `boomerangCatch` | 부메랑 회수 가속 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| skillBook.js | `boomerangSplit` | 부메랑 분열 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| skillBook.js | `crossStar` | 십자 검흔 확장 | 수치·규칙 증강(gameRules/skillBook에서 적용) |
| skillBook.js | `needleScatter` | 바늘비 산탄 | 수치·규칙 증강(gameRules/skillBook에서 적용) |
| skillBook.js | `needleReload` | 바늘비 재장전 | 은퇴(선택지에 안 나옴) |
| skillBook.js | `iaidoBlink` | 발도 순간이동 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| skillBook.js | `sawTwin` | 톱날 다중 투척 | 수치·규칙 증강(gameRules/skillBook에서 적용) |
| skillBook.js | `wallBank` | 검벽 반사 강화 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| skillBook.js | `wallChase` | 검벽 추격 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| skillBook.js | `parryDash` | 받아치기 이동 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| skillBook.js | `turretLegion` | 무한 포탑 군단 | 수치·패시브(그릴 것 없음) |
| skillBook.js | `boomerangSwarm` | 부메랑 떼 | 수치·패시브(그릴 것 없음) |
| skillBook.js | `meteorSlam` | 운석 내려찍기 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| skillBook.js | `earthSplitIaido` | 대지 가르기 발도 | 수치·규칙 증강(gameRules/skillBook에서 적용) |
| skillBook.js | `merryGoRound` | 회전목마 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| skillBook.js | `highwayDash` | 고속도로 돌진 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| skillBook.js | `sawMayhem` | 톱날 대소동 | 수치·규칙 증강(gameRules/skillBook에서 적용) |
| skillBook.js | `blinkPinball` | 돌격 핀볼 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| skillBook.js | `ghostRampage` | 유체화 영혼폭주 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| skillBook.js | `judgmentSmite` | 심판의 벼락 | 수치·패시브(그릴 것 없음) |
| skillBook.js | `endlessFreeze` | 무한 동결 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| skillBook.js | `bloodFuelOverdrive` | 피의 연료 폭주 | 수치·패시브(그릴 것 없음) |
| skillBook.js | `turretRebellion` | 포탑의 반란 | 수치·패시브(그릴 것 없음) |
| skillBook.js | `decoyLegion` | 인형 군단 | 수치·패시브(그릴 것 없음) |
| skillBook.js | `boomerangPingPong` | 부메랑 핑퐁 | 수치·패시브(그릴 것 없음) |
| skillBook.js | `giantShatter` | 거대 검 해방 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| skillBook.js | `iaidoSpiritBomb` | 발도 원기옥 | 수치·패시브(그릴 것 없음) |
| skillBook.js | `swordWallPrison` | 검벽 감옥 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| skillBook.js | `sawSkate` | 톱날 스케이트 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| skillBook.js | `parryPro` | 받아치기 프로 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| skillBook.js | `igniteFusion` | 점화 핵융합 | 은퇴(선택지에 안 나옴) |
| skillBook.js | `burningWeakness` | 타오르는 약점 | 수치·패시브(그릴 것 없음) |
| skillBook.js | `exhaustPandemic` | 탈진 대유행 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| skillBook.js | `barrierReflector` | 검막 반사판 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| skillBook.js | `trojanHorse` | 트로이의 목마 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| skillBook.js | `fixedGiantBlade` | 거대 검 고정 | 수치·패시브(그릴 것 없음) |
| skillBook.js | `twinBladeMerge` | 쌍검 합체 | 은퇴(선택지에 안 나옴) |
| skillBook.js | `turretSwordMerge` | 포탑 검 합체 | 은퇴(선택지에 안 나옴) |
| skillBook.js | `boomerangDrag` | 부메랑 넉백 | 수치·패시브(그릴 것 없음) |
| skillBook.js | `reverseConfuse` | 역회전 혼란 | 은퇴(선택지에 안 나옴) |
| skillBook.js | `reverseRebound` | 역회전 반동 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| skillBook.js | `reverseWindBlade` | 사방 검풍 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| skillBook.js | `parryReach` | 넓은 반격 | 수치·규칙 증강(gameRules/skillBook에서 적용) |
| skillBook.js | `parryTaunt` | 받아치기 도발 | 은퇴(선택지에 안 나옴) |
| skillBook.js | `blinkLightning` | 돌격 번개 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| skillBook.js | `decoySwap` | 인형 스왑 | 은퇴(선택지에 안 나옴) |
| skillBook.js | `turretTeleport` | 포탑 텔포 | 은퇴(선택지에 안 나옴) |
| skillBook.js | `turretGate` | 포탑 관문 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| skillBook.js | `lingeringTwin` | 남은 검 | 수치·패시브(그릴 것 없음) |
| skillBook.js | `twinOrbitDetour` | 궤도 이탈 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| skillBook.js | `shadowTwinBlade` | 그림자 쌍검 | 수치·패시브(그릴 것 없음) |
| skillBook.js | `growingTwinBlades` | 불어나는 칼날 | 수치·패시브(그릴 것 없음) |
| skillBook.js | `bladeDanceCycle` | 검무 순환 | 수치·규칙 증강(gameRules/skillBook에서 적용) |
| skillBook.js | `houndTwinBlade` | 사냥개 검 | 수치·패시브(그릴 것 없음) |
| skillBook.js | `myriadBladeDance` | 만검 무도 | 수치·패시브(그릴 것 없음) |
| skillBook.js | `decoyTurret` | 미끼 포탑 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| skillBook.js | `throwTurret` | 던져 세우기 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| skillBook.js | `turretSupportFire` | 지원 사격 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| skillBook.js | `boomerangPull` | 끌고 오기 | 은퇴(선택지에 안 나옴) |
| skillBook.js | `ricochetBoomerang` | 튕기는 칼 | 수치·패시브(그릴 것 없음) |
| skillBook.js | `emptyHandWeight` | 빈손의 무게 | 수치·패시브(그릴 것 없음) |
| skillBook.js | `prismBoomerang` | 프리즘 부메랑 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| skillBook.js | `returnStrike` | 귀환 일격 | 수치·패시브(그릴 것 없음) |
| skillBook.js | `slamPullRim` | 끌어들이는 테두리 | 은퇴(선택지에 안 나옴) |
| skillBook.js | `crackedEarth` | 갈라진 땅 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| skillBook.js | `quakeLine` | 지진 줄기 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| skillBook.js | `reboundSlam` | 반동 도약 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| skillBook.js | `slamInterrupt` | 돌진 끊기 | 은퇴(선택지에 안 나옴) |
| skillBook.js | `fallingSlamBlades` | 쁘띠 운석 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| skillBook.js | `chargedSlam` | 모아 찍기 | 수치·패시브(그릴 것 없음) |
| skillBook.js | `wideSlam` | 넓은 진동 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| skillBook.js | `slamEcho` | 땅울림 회수 | 수치·패시브(그릴 것 없음) |
| skillBook.js | `slamLaunch` | 띄워 올리기 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| skillBook.js | `doubleTremor` | 겹치는 진동 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| skillBook.js | `openWound` | 벌어진 상처 | 수치·패시브(그릴 것 없음) |
| skillBook.js | `chainStroke` | 연속 긋기 | 수치·규칙 증강(gameRules/skillBook에서 적용) |
| skillBook.js | `crossBurst` | 교점 폭발 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| skillBook.js | `carvedX` | 새겨진 X | 은퇴(선택지에 안 나옴) |
| skillBook.js | `rescar` | 덧그은 흉터 | 수치·패시브(그릴 것 없음) |
| skillBook.js | `critRhythmCross` | 치명의 리듬 | 수치·패시브(그릴 것 없음) |
| skillBook.js | `lingeringScar` | 남는 검흔 | 수치·규칙 증강(gameRules/skillBook에서 적용) |
| skillBook.js | `crossExecution` | 처형 표식 | 수치·패시브(그릴 것 없음) |
| skillBook.js | `thousandScars` | 천 갈래 검흔 | 수치·패시브(그릴 것 없음) |
| skillBook.js | `embeddedNeedles` | 박힌 바늘 | 수치·패시브(그릴 것 없음) |
| skillBook.js | `heavyNeedles` | 묵직한 바늘 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| skillBook.js | `returningNeedles` | 돌아오는 바늘 | 수치·패시브(그릴 것 없음) |
| skillBook.js | `piercingNeedles` | 꿰뚫는 바늘 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| skillBook.js | `homingNeedles` | 유도 바늘 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| skillBook.js | `needleDownpour` | 바늘 폭우 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| skillBook.js | `threadBind` | 실 꿰기 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| skillBook.js | `needleCurtain` | 바늘 장막 | 수치·패시브(그릴 것 없음) |
| skillBook.js | `endlessRain` | 그치지 않는 비 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| skillBook.js | `russianNeedles` | 러시안 바늘비 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| skillBook.js | `wildBoomerang` | 야바위 부메랑 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| skillBook.js | `iaidoFocus` | 정신 집중 | 수치·패시브(그릴 것 없음) |
| skillBook.js | `quietSheath` | 고요한 칼집 | 수치·패시브(그릴 것 없음) |
| skillBook.js | `iaidoTrail` | 남은 칼자국 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| skillBook.js | `iaidoCircle` | 사방 발도 | 수치·규칙 증강(gameRules/skillBook에서 적용) |
| skillBook.js | `iaidoCharge` | 모아 베기 | 수치·규칙 증강(gameRules/skillBook에서 적용) |
| skillBook.js | `iaidoCounter` | 반격 발도 | 수치·패시브(그릴 것 없음) |
| skillBook.js | `iaidoChain` | 일섬 연계 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| skillBook.js | `iaidoTimeSlow` | 멈춘 시간 | 수치·규칙 증강(gameRules/skillBook에서 적용) |
| skillBook.js | `iaidoQuickDraw` | 쾌속 발도 | 수치·규칙 증강(gameRules/skillBook에서 적용) |
| skillBook.js | `needleFrostTip` | 서리 바늘 | 수치·규칙 증강(gameRules/skillBook에서 적용) |
| skillBook.js | `crossWideCut` | 넓은 검흔 | 수치·패시브(그릴 것 없음) |
| skillBook.js | `parryRecovery` | 방어의 숨결 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| skillBook.js | `decoyIronStuffing` | 단단한 솜 | 수치·패시브(그릴 것 없음) |
| skillBook.js | `decoySwiftEscape` | 도주용 인형 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| skillBook.js | `bloodFuelThickSkin` | 응고된 피 | 수치·패시브(그릴 것 없음) |
| skillBook.js | `bloodFuelFreshStart` | 첫 수혈 | 수치·패시브(그릴 것 없음) |
| skillBook.js | `veilMendFinish` | 검막 회생 | 수치·패시브(그릴 것 없음) |
| skillBook.js | `iaidoSheathGuard` | 납도 호흡 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| skillBook.js | `wallShelter` | 방벽의 숨결 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| skillBook.js | `bloodFuelBleedEdge` | 혈흔 검신 | 수치·규칙 증강(gameRules/skillBook에서 적용) |
| skillBook.js | `iaidoDeepCut` | 깊은 베기 | 수치·패시브(그릴 것 없음) |
| skillBook.js | `sawArmorShred` | 톱니 마모 | 수치·패시브(그릴 것 없음) |
| skillBook.js | `crossBloodSip` | 검흔 흡혈 | 수치·패시브(그릴 것 없음) |
| skillBook.js | `decoyRecycle` | 재활용 솜뭉치 | 수치·패시브(그릴 것 없음) |
| skillBook.js | `needleCritVolley` | 급소 바늘 | 수치·패시브(그릴 것 없음) |
| skillBook.js | `parryWeakPoint` | 빈틈 포착 | 수치·패시브(그릴 것 없음) |
| skillBook.js | `decoyThorns` | 가시 인형 | 수치·패시브(그릴 것 없음) |
| skillBook.js | `decoyBackstab` | 시선 분산 | 수치·패시브(그릴 것 없음) |
| skillBook.js | `decoyWideTaunt` | 시선 강탈 | 수치·패시브(그릴 것 없음) |
| skillBook.js | `bloodFuelOverfill` | 선혈 방벽 | 구현(batch35): 초과 회복을 보호막으로 |
| skillBook.js | `bloodFuelSiphonCd` | 혈액 순환 | 구현(batch35): 적중 때 피의 연료 대기시간 환급·연장 |
| skillBook.js | `veilChillRim` | 서리 검막 | 수치·패시브(그릴 것 없음) |
| skillBook.js | `veilHitRefund` | 칼날 충전 | 수치·패시브(그릴 것 없음) |
| skillBook.js | `needleSplinter` | 파편 바늘 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| skillBook.js | `parryCritCounter` | 일섬 받아치기 | 수치·패시브(그릴 것 없음) |
| skillBook.js | `crossGravitySnap` | 교점 결속 | 구현(batch35): 교점으로 끌어당긴 뒤 교점 폭발(crossBurst 재사용) |
| skillBook.js | `crossSearingX` | 작열 검흔 | 수치·패시브(그릴 것 없음) |
| skillBook.js | `crossRupture` | 출혈 파열 | 수치·패시브(그릴 것 없음) |
| skillBook.js | `decoyBladeSpin` | 검 든 인형 | 구현(batch35): 인형이 검을 들고 돌림(검 그림 재사용) |
| skillBook.js | `decoyFireworks` | 불꽃 인형 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| skillBook.js | `decoyCritBait` | 허수아비 급소 | 구현(batch35): 인형 근처 적 치명타 확률·피해, 치명타 때 인형 회복 |
| skillBook.js | `decoySoulLink` | 대신 맞는 인형 | 수치·패시브(그릴 것 없음) |
| skillBook.js | `bloodFuelCritFrenzy` | 혈광 치명 | 구현(batch35): 치명타 누적 회복 |
| skillBook.js | `bloodFuelExtendKill` | 혈기 연장 | 구현(batch35): 처치 때 피의 연료 연장 |
| skillBook.js | `bloodFuelCrimsonWave` | 선혈 파동 | 구현(batch35): 선혈 파동(ringBurst 재사용), 맞은 적 받는 피해 증가 |
| skillBook.js | `bloodFuelBerserk` | 붉은 광기 | 수치·패시브(그릴 것 없음) |
| skillBook.js | `bloodFuelVampOrb` | 혈구 공전 | 구현(batch35): 혈구가 공전하며 투사체를 막고 피해(vampOrbs, 수호 구슬 색 바꿈) |
| skillBook.js | `sawLinger` | 오래 머무는 날 | 수치·규칙 증강(gameRules/skillBook에서 적용) |
| skillBook.js | `sawRoll` | 굴러가는 톱날 | 수치·패시브(그릴 것 없음) |
| skillBook.js | `sawReturn` | 돌아오는 톱날 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| skillBook.js | `sawBounce` | 튕기는 톱날 | 피해 숫자·기본 타격만(설명에 별도 그림 약속 없음) |
| skillBook.js | `sawRecallSlide` | 끌어오는 톱날 | 수치·패시브(그릴 것 없음) |
| skillBook.js | `sawGrow` | 검으로 키우기 | 수치·패시브(그릴 것 없음) |
| skillBook.js | `sawBleed` | 톱니 출혈 | 수치·패시브(그릴 것 없음) |
| skillBook.js | `sawPierce` | 관통 회전톱 | 수치·규칙 증강(gameRules/skillBook에서 적용) |
| skillBook.js | `sawNest` | 톱날 둥지 | 수치·패시브(그릴 것 없음) |
| skillBook.js | `parryPerfectBeat` | 칼끝 박자 | 은퇴(선택지에 안 나옴) |
| skillBook.js | `parryStride` | 받아치기 발걸음 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| skillBook.js | `ironStance` | 철벽 자세 | 수치·패시브(그릴 것 없음) |
| skillBook.js | `parryShotReflect` | 투사체 반사 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| skillBook.js | `parryExtend` | 이어지는 막기 | 수치·규칙 증강(gameRules/skillBook에서 적용) |
| skillBook.js | `parryRage` | 쌓이는 분노 | 수치·패시브(그릴 것 없음) |
| skillBook.js | `parryDance` | 반격 검무 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| skillBook.js | `parryPayback` | 되갚음 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| skillBook.js | `parryAbsolute` | 절대 패링 | 피해 숫자·기본 타격만(설명에 별도 그림 약속 없음) |
| skillBook.js | `rearWall` | 등 뒤 검벽 | 수치·패시브(그릴 것 없음) |
| skillBook.js | `roundWall` | 둥근 검벽 | 수치·패시브(그릴 것 없음) |
| skillBook.js | `wallPinStun` | 벽면 충격 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| skillBook.js | `wallFortify` | 견고한 검벽 | 수치·규칙 증강(gameRules/skillBook에서 적용) |
| skillBook.js | `wallAbsorb` | 검벽 흡수 | 수치·패시브(그릴 것 없음) |
| skillBook.js | `wallHold` | 버티는 성벽 | 수치·패시브(그릴 것 없음) |
| skillBook.js | `sawRapidTeeth` | 고속 톱니 | 수치·규칙 증강(gameRules/skillBook에서 적용) |
| skillBook.js | `veilThickLayer` | 두꺼운 검막 | 수치·규칙 증강(gameRules/skillBook에서 적용) |
| skillBook.js | `veilSwiftOrbit` | 경쾌한 검막 | 수치·규칙 증강(gameRules/skillBook에서 적용) |
| skillBook.js | `veilLongBlade` | 검막 연장 | 수치·패시브(그릴 것 없음) |
| skillBook.js | `veilCritEdge` | 예리한 검막 | 수치·패시브(그릴 것 없음) |
| skillBook.js | `veilShotClear` | 탄막 장막 | 수치·패시브(그릴 것 없음) |
| skillBook.js | `veilRazorAura` | 칼날 장막 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| skillBook.js | `veilRetaliateWave` | 검막 반발 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| skillBook.js | `veilShatterStun` | 산산조각 충격 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| skillBook.js | `veilOverloadSpin` | 흡수 가속 | 수치·패시브(그릴 것 없음) |
| skillBook.js | `wallBladeVolley` | 검벽 일제 사출 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| skillBook.js | `wallMirrorReflect` | 거울 검벽 | 수치·패시브(그릴 것 없음) |
| skillBook.js | `wallResonancePulse` | 공명 검벽 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| skillBook.js | `needleThunderArc` | 뇌전 바늘 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| skillBook.js | `parryVortexBlade` | 반격 검풍진 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| skillBook.js | `crossDominoCut` | 연쇄 검흔 | 수치·패시브(그릴 것 없음) |
| skillBook.js | `decoyBulletSponge` | 탄막 인형 | 수치·패시브(그릴 것 없음) |
| skillBook.js | `decoyVortexDoll` | 인형 소용돌이 | 구현(batch35): 부서질 때 충격파(ringBurst 재사용) |
| skillBook.js | `decoyEchoPuppet` | 꼭두각시 모방 | 수치·패시브(그릴 것 없음) |
| skillBook.js | `bloodFuelCrimsonBlades` | 선혈 검진 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| skillBook.js | `bloodFuelEmergencyTransfusion` | 긴급 수혈 | 수치·패시브(그릴 것 없음) |
| skillBook.js | `bloodFuelBloodBoil` | 끓어오르는 피 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| skillBook.js | `veilOrbitBlades` | 호위 검막 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| skillBook.js | `veilAutoAegis` | 자동 검막 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| skillBook.js | `veilBladeBarrage` | 사방 검막 사출 | 수치·패시브(그릴 것 없음) |
| skillBook.js | `veilCounterDischarge` | 축적 방출 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| skillBook.js | `sawMillCore` | 무한 제재소 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| skillBook.js | `decoyMarchingGolem` | 거대 인형 골렘 | 구현(batch35): 크기·체력 배율 적용, 골렘 인형을 크게(세피아 톤) 그림 |
| skillBook.js | `decoyMatryoshka` | 마트료시카 인형 | 구현(batch35): 인형이 부서지면 작은 인형으로 나뉨 |
| skillBook.js | `bloodFuelCrimsonLord` | 선혈의 화신 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| skillBook.js | `bloodFuelPerpetualEngine` | 심장 과급기 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| skillBook.js | `veilCitadelStorm` | 절대 검막의 폭풍 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| skillBook.js | `dashCancel` | 돌진 여세 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| skillBook.js | `dashGuard` | 돌진 보호막 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| skillBook.js | `dashMark` | 표적 돌파 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| skillBook.js | `dashRefund` | 돌진 회수 | 수치·패시브(그릴 것 없음) |
| skillBook.js | `curveDash` | 곡선 돌진 | 은퇴(선택지에 안 나옴) |
| skillBook.js | `homingBoomerang` | 추적 부메랑 | 수치·패시브(그릴 것 없음) |
| skillBook.js | `sawPickup` | 톱날 탑승 | 수치·패시브(그릴 것 없음) |
| skillBook.js | `leapSlam` | 내려찍기 도약 | 은퇴(선택지에 안 나옴) |
| skillBook.js | `markChainLeap` | 표식 연속 도약 | 은퇴(선택지에 안 나옴) |
| skillBook.js | `smiteStep` | 벼락 스텝 | 은퇴(선택지에 안 나옴) |
| skillBook.js | `smiteStun` | 감전 벼락 | 수치·패시브(그릴 것 없음) |
| skillBook.js | `passiveReverse` | 자동 역회전 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| skillBook.js | `boomerangHover` | 부메랑 공중 정지 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| skillBook.js | `dashPathEcho` | 돌진 베기 잔상 | 은퇴(선택지에 안 나옴) |
| skillBook.js | `parryWhiffWave` | 받아치기 충격파 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| skillBook.js | `blinkReturn` | 돌격 2타 | 은퇴(선택지에 안 나옴) |
| skillBook.js | `reverseRewind` | 되감기 | 은퇴(선택지에 안 나옴) |
| skillBook.js | `headwindReflect` | 역풍 반사 | 수치·패시브(그릴 것 없음) |
| skillBook.js | `vortexEye` | 소용돌이 눈 | 은퇴(선택지에 안 나옴) |
| skillBook.js | `breakFlow` | 흐름 끊기 | 수치·패시브(그릴 것 없음) |
| skillBook.js | `reverseHarvest` | 역회전 수확 | 수치·패시브(그릴 것 없음) |
| skillBook.js | `reverseEcho` | 메아리 회전 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| skillBook.js | `reverseCrit` | 역회전 일격 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| skillBook.js | `dizzyVortex` | 어지러운 소용돌이 | 수치·패시브(그릴 것 없음) |
| skillBook.js | `tipWeight` | 칼끝 무게 | 수치·패시브(그릴 것 없음) |
| skillBook.js | `heavySteps` | 육중한 발걸음 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| skillBook.js | `earthPlant` | 대지 꽂기 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| skillBook.js | `giantSlayerBlade` | 거인 살해자 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| skillBook.js | `mountainSplitter` | 산을 쪼개는 자 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| skillBook.js | `spinInertia` | 관성 | 수치·규칙 증강(gameRules/skillBook에서 적용) |
| skillBook.js | `windbreakSpin` | 바람막이 | 수치·패시브(그릴 것 없음) |
| skillBook.js | `sprintSpin` | 질주 회전 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| skillBook.js | `centrifugalThrow` | 원심 투척 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| skillBook.js | `emergencyBrake` | 급제동 | 은퇴(선택지에 안 나옴) |
| skillBook.js | `accelOverload` | 가속 과부하 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| skillBook.js | `gearTeeth` | 톱니 바퀴 | 수치·패시브(그릴 것 없음) |
| skillBook.js | `accelLink` | 가속 연동 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| skillBook.js | `mainspring` | 태엽 | 수치·규칙 증강(gameRules/skillBook에서 적용) |
| skillBook.js | `whirlwindSaw` | 폭풍 톱날 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| skillBook.js | `stakePin` | 말뚝 박기 | 수치·패시브(그릴 것 없음) |
| skillBook.js | `pierceLance` | 관통창 | 수치·패시브(그릴 것 없음) |
| skillBook.js | `rethrust` | 되찌르기 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| skillBook.js | `thousandSpears` | 천 개의 창 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| skillBook.js | `windPath` | 바람길 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| skillBook.js | `flashSlash` | 섬광 일섬 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| skillBook.js | `cycloneTail` | 회오리 꼬리 | 은퇴(선택지에 안 나옴) |
| skillBook.js | `piercingExecute` | 꿰뚫는 처형 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| skillBook.js | `followingAftershock` | 따라오는 여진 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| skillBook.js | `returningFlames` | 되돌아오는 불꽃 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| skillBook.js | `sheathStillness` | 칼집 속 정적 | 수치·패시브(그릴 것 없음) |
| skillBook.js | `pullStitches` | 실 당기기 | 수치·패시브(그릴 것 없음) |
| skillBook.js | `beatContinue` | 박자 이어가기 | 수치·패시브(그릴 것 없음) |
| skillBook.js | `endlessRush` | 끝없는 돌입 | 수치·패시브(그릴 것 없음) |
| skillBook.js | `tempestEye` | 태풍의 눈 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| skillBook.js | `sawChainBurst` | 톱니 연쇄 | 수치·패시브(그릴 것 없음) |
| skillBook.js | `refluxCyclone` | 역류 회오리 | 은퇴(선택지에 안 나옴) |
| skillBook.js | `quakeGiant` | 지진 거인 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| skillBook.js | `twinEndBlink` | 양끝 돌격 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| skillBook.js | `houndDash` | 사냥개 돌진 | 은퇴(선택지에 안 나옴) |
| skillBook.js | `dashSquad` | 분신 돌격대 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| skillBook.js | `comboThrustWall` | 성벽 창진 | 수치·패시브(그릴 것 없음) |
| skillBook.js | `comboReverseNeedle` | 역풍 바늘 회오리 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| skillBook.js | `comboReverseParry` | 반격 역회전 | 구현(batch35): 받아치기 뒤 역회전 베기 자동 발동, 피해 배율 |
| skillBook.js | `comboAccelTwin` | 쌍검 가속 | 수치·패시브(그릴 것 없음) |
| skillBook.js | `comboGhostBlink` | 유령 돌격 | 구현(batch35): 유체화 중 점멸 대기시간 감소·거리 증가 |
| skillBook.js | `comboDecoyBlink` | 잔영 인형 돌격 | 수치·패시브(그릴 것 없음) |
| skillBook.js | `comboBloodFuelBlink` | 선혈 돌격 | 수치·패시브(그릴 것 없음) |
| skillBook.js | `comboHealBlink` | 생명의 돌진 | 수치·패시브(그릴 것 없음) |
| skillBook.js | `comboExhaustBlink` | 허점 돌파 | 수치·패시브(그릴 것 없음) |
| skillBook.js | `comboBladeVeilBlink` | 검막 돌격 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| skillBook.js | `comboIaidoSaw` | 톱날 일섬 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
| skillBook.js | `comboGiantParry` | 거인의 철벽 | 수치·패시브(그릴 것 없음) |
| skillBook.js | `comboAccelCross` | 고속 십자참 | 수치·패시브(그릴 것 없음) |
| skillBook.js | `comboTwinCross` | 쌍검 검흔 | 수치·패시브(그릴 것 없음) |
| skillBook.js | `comboSlamIgnite` | 화산 분출 | 그림 연결 확인(존·이펙트·hit 플래그 또는 화면 코드) |
