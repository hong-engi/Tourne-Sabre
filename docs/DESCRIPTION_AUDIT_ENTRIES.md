# 설명 점검 항목별 결과

자동 생성 파일이다. `node tools/desc-audit/audit.js --impl`로 다시 만든다. 요약과 판단은 [DESCRIPTION_AUDIT.md](DESCRIPTION_AUDIT.md)에 있다.

점검 1127개, 제외 119개(은퇴했거나 선행 스킬이 게임에 없어 나오지 않는 증강). 코드: I-NOUN 97, M-SUBJ 36, L-BROKEN 1, IMPL 28.

코드 뜻: IMPL 동작 없음 · L 툴팁 링크 · M 수치 아이콘·마크업 · I-NOUN 값 없는 아이콘이 낱말 자리 · M-SUBJ 이동 속도 주어 없음 · P 문장 규칙. 빈칸은 문제 없음.

| 종류 | id | 이름 | 결과 |
|---|---|---|---|
| 스킬 | `reverse` | 역회전 베기 |  |
| 스킬 | `giant` | 거대 검 |  |
| 스킬 | `accel` | 회전 가속 |  |
| 스킬 | `thrust` | 찌르기 |  |
| 스킬 | `twinBlade` | 쌍검 |  |
| 스킬 | `turret` | 검 포탑 |  |
| 스킬 | `boomerang` | 부메랑 |  |
| 스킬 | `slam` | 내려찍기 |  |
| 스킬 | `crossScar` | 십자참 |  |
| 스킬 | `needleRain` | 바늘비 |  |
| 스킬 | `iaido` | 발도 | I-NOUN 값 없는 아이콘이 '체력' 낱말을 대신함 |
| 스킬 | `sawThrow` | 톱날 투척 |  |
| 스킬 | `parryStance` | 받아치기 |  |
| 스킬 | `swordWall` | 검벽 |  |
| 주문 | `blink` | 돌진 베기 |  |
| 주문 | `ghost` | 유체화 | M-SUBJ 무엇이 빨라지는지 없이 이동 속도 아이콘만 있음 "…6초 동안 {speed=1.3배}" |
| 주문 | `heal` | 회복 |  |
| 주문 | `ignite` | 점화 |  |
| 주문 | `exhaust` | 탈진 |  |
| 주문 | `bladeVeil` | 검막 |  |
| 주문 | `decoy` | 인형 소환 |  |
| 주문 | `bloodFuel` | 피의 연료 | I-NOUN 값 없는 아이콘이 '체력' 낱말을 대신함 |
| 증강 | `lightWrist` | 가벼운 손목 | M-SUBJ 무엇이 빨라지는지 없이 이동 속도 아이콘만 있음 "…{speed=+10%}" · I-NOUN 값 없는 아이콘이 '이동 속도' 낱말을 대신함 · M-SUBJ 무엇이 빨라지는지 없이 이동 속도 아이콘만 있음 "… 늘어난 {speed}" |
| 증강 | `heavySwing` | 묵직한 한 방 |  |
| 증강 | `ironOrbit` | 철벽 궤도 |  |
| 증강 | `closeCombat` | 초근접 전투 |  |
| 증강 | `overloadSpin` | 과부하 회전 |  |
| 증강 | `decisiveHit` | 확정된 일격 | I-NOUN 값 없는 아이콘이 '치명타' 낱말을 대신함 |
| 증강 | `criticalOpening` | 치명적 틈새 |  |
| 증강 | `bleedingEdge` | 핏빛 칼날 | I-NOUN 값 없는 아이콘이 '치명타' 낱말을 대신함 |
| 증강 | `critHarvest` | 치명타 수확 | I-NOUN 값 없는 아이콘이 '치명타' 낱말을 대신함 |
| 증강 | `overkill` | 과잉 살상 |  |
| 증강 | `deathSentence` | 사형 선고 | I-NOUN 값 없는 아이콘이 '체력' 낱말을 대신함 |
| 증강 | `battleRhythm` | 전투의 리듬 |  |
| 증강 | `bloodPrice` | 피의 대가 | I-NOUN 값 없는 아이콘이 '체력' 낱말을 대신함 |
| 증강 | `spin` | 날쌘 궤도 |  |
| 증강 | `haste` | 신속한 시전 |  |
| 증강 | `top` | 팽이 |  |
| 증강 | `cyclone` | 회오리 베기 |  |
| 증강 | `length` | 장검 |  |
| 증강 | `duration` | 거인의 호흡 |  |
| 증강 | `reach` | 긴 창끝 |  |
| 증강 | `pierce` | 예리한 일격 |  |
| 증강 | `runner` | 질주 칼날 |  |
| 증강 | `fleet` | 가벼운 발 | M-SUBJ 무엇이 빨라지는지 없이 이동 속도 아이콘만 있음 "…{speed=+13%}" |
| 증강 | `armor` | 단단한 피부 |  |
| 증강 | `harvest` | 수확의 칼날 |  |
| 증강 | `longThrow` | 먼 비행 |  |
| 증강 | `momentum` | 가속 돌진 |  |
| 증강 | `reverse` | 역류 |  |
| 증강 | `chain` | 연쇄 |  |
| 증강 | `bloodlust` | 피의 갈증 |  |
| 증강 | `knockback` | 중량 |  |
| 증강 | `tip` | 칼끝 일격 |  |
| 증강 | `vampire` | 피의 수확 |  |
| 증강 | `doubleEdge` | 쌍날검 |  |
| 증강 | `pursuit` | 추격 찌르기 | M-SUBJ 무엇이 빨라지는지 없이 이동 속도 아이콘만 있음 "… {text=3초 동안} {speed=1.5배}" |
| 증강 | `pursuitDash` | 추격 돌진 | M-SUBJ 무엇이 빨라지는지 없이 이동 속도 아이콘만 있음 "… {text=3초 동안} {speed=1.5배}" |
| 증강 | `execute` | 처형 |  |
| 증강 | `riposte` | 반격 |  |
| 증강 | `spoils` | 전리품 |  |
| 증강 | `thorns` | 가시 갑옷 |  |
| 증강 | `untouchable` | 불가침 |  |
| 증강 | `turretTwin` | 포병대 |  |
| 증강 | `aftershock` | 여진 |  |
| 증강 | `wildfire` | 들불 |  |
| 증강 | `frenzy` | 칼춤 |  |
| 증강 | `firstBeat` | 첫 박자 |  |
| 증강 | `scent` | 경험의 향기 |  |
| 증강 | `critEdge` | 치명 검식 |  |
| 증강 | `keenEye` | 날카로운 눈 |  |
| 증강 | `heavyCrit` | 급소 가격 |  |
| 증강 | `critTip` | 칼끝 급소 |  |
| 증강 | `critThrust` | 정밀 찌르기 | I-NOUN 값 없는 아이콘이 '치명타' 낱말을 대신함 |
| 증강 | `breather` | 숨 고르기 |  |
| 증강 | `turretCommand` | 분신 지휘 |  |
| 증강 | `tempest` | 태풍 |  |
| 증강 | `quake` | 지각 붕괴 |  |
| 증강 | `colossus` | 거상 |  |
| 증강 | `glassCannon` | 유리 대포 | I-NOUN 값 없는 아이콘이 '체력' 낱말을 대신함 |
| 증강 | `berserk` | 광전사 |  |
| 증강 | `mirrorDash` | 분신 돌진 |  |
| 증강 | `immortal` | 불사 |  |
| 증강 | `orb` | 수호 구슬 |  |
| 증강 | `corpseBomb` | 시체 폭발 |  |
| 증강 | `guillotine` | 단두대 | I-NOUN 값 없는 아이콘이 '체력' 낱말을 대신함 |
| 증강 | `blinkStrike` | 착지 충격 |  |
| 증강 | `dashReflect` | 돌진 반사 |  |
| 증강 | `debt` | 빚진 힘 | I-NOUN 값 없는 아이콘이 '체력' 낱말을 대신함 |
| 증강 | `critHeal` | 피의 치명 | I-NOUN 값 없는 아이콘이 '치명타' 낱말을 대신함 |
| 증강 | `critChain` | 치명 연쇄 | I-NOUN 값 없는 아이콘이 '치명타' 낱말을 대신함 |
| 증강 | `critExecute` | 확인 사살 | I-NOUN 값 없는 아이콘이 '체력' 낱말을 대신함 |
| 증강 | `critShock` | 치명 충격 | I-NOUN 값 없는 아이콘이 '치명타' 낱말을 대신함 · I-NOUN 값 없는 아이콘이 '재사용 대기시간' 낱말을 대신함 |
| 증강 | `extraBlade` | 위성 검 |  |
| 증강 | `smite` | 벼락 |  |
| 증강 | `chrono` | 시간 왜곡 | I-NOUN 값 없는 아이콘이 '체력' 낱말을 대신함 |
| 증강 | `parry` | 반사 |  |
| 증강 | `orbPrism` | 구슬 성좌 |  |
| 증강 | `orbVolley` | 별무리 사격 |  |
| 증강 | `critBurst` | 치명 폭발 | I-NOUN 값 없는 아이콘이 '치명타' 낱말을 대신함 · I-NOUN 값 없는 아이콘이 '재사용 대기시간' 낱말을 대신함 |
| 증강 | `critLord` | 필살 |  |
| 증강 | `critConversion` | 결정타 | I-NOUN 값 없는 아이콘이 '검 치명타 확률' 낱말을 대신함 |
| 증강 | `thornBastion` | 가시 성채 |  |
| 증강 | `lightning` | 연쇄 번개 |  |
| 증강 | `stormLord` | 뇌신 |  |
| 증강 | `perpetual` | 영구 기관 |  |
| 증강 | `titanForm` | 거인화 |  |
| 증강 | `chainReaction` | 연쇄 폭발 |  |
| 증강 | `stormMath` | 폭풍의 계산 |  |
| 증강 | `brink` | 삶과 죽음의 경계 | I-NOUN 값 없는 아이콘이 '체력' 낱말을 대신함 · I-NOUN 값 없는 아이콘이 '체력' 낱말을 대신함 |
| 증강 | `guardians` | 수호 검진 |  |
| 증강 | `vampLord` | 흡혈 군주 | I-NOUN 값 없는 아이콘이 '체력' 낱말을 대신함 · I-NOUN 값 없는 아이콘이 '체력' 낱말을 대신함 · I-NOUN 값 없는 아이콘이 '보호막' 낱말을 대신함 |
| 증강 | `gravity` | 중력장 |  |
| 증강 | `relentless` | 무자비한 추격 |  |
| 증강 | `hardShell` | 단단한 껍질 | I-NOUN 값 없는 아이콘이 '보호막' 낱말을 대신함 · I-NOUN 값 없는 아이콘이 '보호막' 낱말을 대신함 · M-SUBJ 무엇이 빨라지는지 없이 이동 속도 아이콘만 있음 "…나 사라지면} 1초 동안 {speed=+50%}" |
| 증강 | `shardMail` | 파편 갑주 | I-NOUN 값 없는 아이콘이 '보호막' 낱말을 대신함 |
| 증강 | `manaLoop` | 마력 순환 |  |
| 증강 | `doubleCast` | 이중 시전 |  |
| 증강 | `warLord` | 전장의 지배자 | I-NOUN 값 없는 아이콘이 '재사용 대기시간' 낱말을 대신함 |
| 증강 | `quickStart` | 급발진 |  |
| 증강 | `recoilSpin` | 반동 회전 |  |
| 증강 | `offsetOrbit` | 편심 궤도 |  |
| 증강 | `ellipseSlash` | 타원 베기 |  |
| 증강 | `halfSwing` | 반바퀴 강타 |  |
| 증강 | `gearShift` | 기어 변속 |  |
| 증강 | `twinOrbit` | 쌍궤도 |  |
| 증강 | `accelPedal` | 가속 페달 |  |
| 증강 | `frictionHeat` | 마찰열 |  |
| 증강 | `straightLunge` | 직선 궤적 |  |
| 증강 | `allRoundSlash` | 사방 베기 |  |
| 증강 | `crescentOrbit` | 초승달 궤도 |  |
| 증강 | `refluxBlade` | 역류하는 칼날 |  |
| 증강 | `voidSlash` | 궤도 검기 |  |
| 증강 | `shortBlade` | 단검 변환 |  |
| 증강 | `sharpTip` | 예리한 팁 |  |
| 증강 | `tipBlast` | 끝부분 폭발 |  |
| 증강 | `handleStrike` | 손잡이 타격 |  |
| 증강 | `mirrorSatellite` | 거울 위성 |  |
| 증강 | `guardSword` | 고정형 수호검 |  |
| 증강 | `flexBlade` | 유연한 검신 |  |
| 증강 | `endlessScabbard` | 무한 검집 |  |
| 증강 | `bladeExtend` | 칼날 연장술 |  |
| 증강 | `reversedSize` | 역전된 크기 |  |
| 증강 | `chainBlade` | 사슬 칼날 |  |
| 증강 | `mercuryBlade` | 수은 검 |  |
| 증강 | `clockSaw` | 기계식 검 |  |
| 증강 | `twinTip` | 쌍둥이 끝 |  |
| 증강 | `fixedSatellite` | 고정 위성 |  |
| 증강 | `chaseSatellite` | 추적 위성 |  |
| 증강 | `bladeHone` | 칼날 연마 |  |
| 증강 | `maceTip` | 철퇴 변환 |  |
| 증강 | `dualTip` | 이중 끝 |  |
| 증강 | `resonanceSatellite` | 공명 위성 | I-NOUN 값 없는 아이콘이 '치명타' 낱말을 대신함 · I-NOUN 값 없는 아이콘이 '치명타' 낱말을 대신함 |
| 증강 | `splitFragments` | 분열하는 검 |  |
| 증강 | `bladeRing` | 전방위 칼날 |  |
| 증강 | `giantSatellite` | 거대 위성 |  |
| 증강 | `firstMeet` | 첫 만남 |  |
| 증강 | `revengeBlade` | 복수의 칼날 |  |
| 증강 | `overCrit` | 과잉 치명 | I-NOUN 값 없는 아이콘이 '치명타' 낱말을 대신함 |
| 증강 | `critStreak` | 연속 치명 | I-NOUN 값 없는 아이콘이 '치명타' 낱말을 대신함 |
| 증강 | `steadyDeal` | 안정적 딜 | I-NOUN 값 없는 아이콘이 '치명타' 낱말을 대신함 |
| 증강 | `gamblerSword` | 도박사의 검 |  |
| 증강 | `comboMaster` | 콤보 마스터 |  |
| 증강 | `exposeWeakness` | 약점 노출 |  |
| 증강 | `critChainBlast` | 연쇄 치명 폭발 | I-NOUN 값 없는 아이콘이 '치명타' 낱말을 대신함 · I-NOUN 값 없는 아이콘이 '치명타' 낱말을 대신함 |
| 증강 | `quantumStrike` | 양자 타격 |  |
| 증강 | `soulFlame` | 영혼의 불꽃 |  |
| 증강 | `killChain` | 처치 연쇄 반응 |  |
| 증강 | `battleHunger` | 전투의 굶주림 |  |
| 증강 | `elitePredator` | 정예 포식자 | I-NOUN 값 없는 아이콘이 '재사용 대기시간' 낱말을 대신함 |
| 증강 | `bossLoot` | 보스 전리품 |  |
| 증강 | `isolation` | 고립 유도 |  |
| 증강 | `corpseFrost` | 시체 빙결 |  |
| 증강 | `preyMark` | 사냥감 표식 |  |
| 증강 | `chainCollision` | 충돌 연쇄 |  |
| 증강 | `emberSpread` | 불씨 전이 |  |
| 증강 | `endlessHunt` | 끝없는 사냥 |  |
| 증강 | `endlessCombo` | 무한 콤보 |  |
| 증강 | `stackBlast` | 중첩 폭발 |  |
| 증강 | `sustainedFire` | 지속 화력 |  |
| 증강 | `chainKnock` | 연쇄 넉백 |  |
| 증강 | `collapse` | 중심 붕괴 |  |
| 증강 | `counterWindow` | 역습의 기회 |  |
| 증강 | `overhealShield` | 초과 회복 저장 |  |
| 증강 | `shieldRetort` | 깨진 보호막 반격 | I-NOUN 값 없는 아이콘이 '보호막' 낱말을 대신함 |
| 증강 | `damageSpread` | 피해 분산 |  |
| 증강 | `bloodShield` | 피의 방패 | I-NOUN 값 없는 아이콘이 '체력' 낱말을 대신함 |
| 증강 | `guardianAura` | 수호의 기운 |  |
| 증강 | `quickAid` | 신속 응급처치 | I-NOUN 값 없는 아이콘이 '체력' 낱말을 대신함 |
| 증강 | `healReflect` | 회복 반사 | I-NOUN 값 없는 아이콘이 '체력' 낱말을 대신함 |
| 증강 | `nearMiss` | 전투 회피 |  |
| 증강 | `collisionRebound` | 충돌 반발 |  |
| 증강 | `ghostStep` | 유령 발걸음 |  |
| 증강 | `sharpTurn` | 급선회 | M-SUBJ 무엇이 빨라지는지 없이 이동 속도 아이콘만 있음 "…4초 동안 {speed=+50%}" |
| 증강 | `miniShield` | 미니 방패 |  |
| 증강 | `shotBurst` | 투사체 폭발 |  |
| 증강 | `skillAmp` | 마력 증폭 |  |
| 증강 | `skillEcho` | 스킬 반향 |  |
| 증강 | `singleFocus` | 단일 스킬 집중 |  |
| 증강 | `energyRelease` | 에너지 방출 |  |
| 증강 | `savedMana` | 저축된 마나 |  |
| 증강 | `levelShock` | 레벨업 충격파 |  |
| 증강 | `chaosAmp` | 혼돈의 증폭 |  |
| 증강 | `dice` | 주사위 |  |
| 증강 | `fateScale` | 운명의 저울 |  |
| 증강 | `timeStop` | 시간 정지 |  |
| 증강 | `gravityFlip` | 중력 반전 |  |
| 증강 | `luckySeven` | 행운의 숫자 7 |  |
| 증강 | `mirrorWorld` | 거울 세계 |  |
| 증강 | `disarm` | 무장 해제 |  |
| 증강 | `goldenAge` | 황금의 시대 |  |
| 증강 | `anomalyDevour` | 변칙 포식 |  |
| 증강 | `anomalyTamer` | 변칙 길들이기 |  |
| 증강 | `wizard` | 마법사 전직 |  |
| 증강 | `bombMania` | 폭탄광 |  |
| 증강 | `waveShot` | 파동 발사 |  |
| 증강 | `meteorFall` | 유성 낙하 |  |
| 증강 | `tauntFlag` | 도발의 깃발 |  |
| 증강 | `duelArena` | 결투의 장 |  |
| 증강 | `mirrorShard` | 거울 파편 |  |
| 증강 | `shockAbsorb` | 충격 흡수기 |  |
| 증강 | `portal` | 차원문 |  |
| 증강 | `skillCopy` | 스킬 복사 |  |
| 증강 | `bladeFall` | 칼날 비 |  |
| 증강 | `soulBond` | 영혼 결속 |  |
| 증강 | `allSwords` | 모두가 나의 검 |  |
| 증강 | `screenSword` | 화면 끝까지 검 |  |
| 증강 | `fanBlade` | 선풍기 |  |
| 증강 | `splitClones` | 무한 분열 검 |  |
| 증강 | `reverseTwin` | 역방향 쌍둥이 |  |
| 증강 | `rubberBlade` | 고무줄 검 |  |
| 증강 | `bladeWalk` | 검의 산책 |  |
| 증강 | `bladeShards` | 칼날의 비 |  |
| 증강 | `planetSystem` | 공전 행성계 |  |
| 증강 | `eraserSword` | 지우개 검 |  |
| 증강 | `mirrorGiant` | 거울 세계의 검 |  |
| 증강 | `reflexSplit` | 반사 신경 1000% |  |
| 증강 | `blackHoleTip` | 블랙홀 칼끝 |  |
| 증강 | `lightTrail` | 빛의 궤적 |  |
| 증강 | `superCrit` | 슈퍼 치명타 | I-NOUN 값 없는 아이콘이 '치명타' 낱말을 대신함 · I-NOUN 값 없는 아이콘이 '치명타' 낱말을 대신함 · I-NOUN 값 없는 아이콘이 '치명타' 낱말을 대신함 |
| 증강 | `nukeChain` | 핵폭발 연쇄 |  |
| 증강 | `damageCompound` | 피해량 복리 |  |
| 증강 | `deathDomino` | 죽음의 도미노 |  |
| 증강 | `heavenSmite` | 천벌 | I-NOUN 값 없는 아이콘이 '체력' 낱말을 대신함 |
| 증강 | `doomRoulette` | 파멸의 룰렛 |  |
| 증강 | `painEcho` | 고통의 메아리 |  |
| 증강 | `bossPunch` | 보스 원펀맨 |  |
| 증강 | `bloodStorm` | 피의 폭풍 |  |
| 증강 | `cooldownDecor` | 졸음 쿨타임 |  |
| 증강 | `volleyCast` | 일제 사격 |  |
| 증강 | `cloneMastery` | 분신술 극의 |  |
| 증강 | `bossSummonTicket` | 보스 소환권 |  |
| 증강 | `giantEvolution` | 거인화 3단 변신 |  |
| 증강 | `antBody` | 개미 군단화 | M-SUBJ 무엇이 빨라지는지 없이 이동 속도 아이콘만 있음 "…기가 1/3}로 줄어들고 {speed=+25%}" · I-NOUN 값 없는 아이콘이 '검 길이' 낱말을 대신함 |
| 증강 | `allyConvert` | 적 아군화 |  |
| 증강 | `miniBossFriend` | 보스 친구 |  |
| 증강 | `pacifistCounter` | 무결의 역습 |  |
| 증강 | `bodyBashKing` | 몸통 박치기 왕 |  |
| 증강 | `magnetMan` | 자석 인간 |  |
| 증강 | `glassCannonApex` | 유리 대포의 극치 |  |
| 증강 | `selfDestruct` | 자폭 버튼 | I-NOUN 값 없는 아이콘이 '체력' 낱말을 대신함 · I-NOUN 값 없는 아이콘이 '체력' 낱말을 대신함 |
| 증강 | `augmentCopier` | 증강 복사기 |  |
| 증강 | `gamblerChest` | 도박사의 상자 |  |
| 증강 | `lilliput` | 소인국 |  |
| 증강 | `brobdingnag` | 거인국 | I-NOUN 값 없는 아이콘이 '체력' 낱말을 대신함 |
| 증강 | `endlessLevelUp` | 무한 레벨업 | I-NOUN 값 없는 아이콘이 '체력' 낱말을 대신함 · I-NOUN 값 없는 아이콘이 '공격력' 낱말을 대신함 |
| 증강 | `speedrunMode` | 스피드런 |  |
| 증강 | `creatorGift` | 제작자의 선물 |  |
| 증강 | `bladeTempest` | 칼바람 회오리 |  |
| 증강 | `rpsSword` | 가위바위보 검 |  |
| 증강 | `elasticArm` | 고무고무 팔 |  |
| 증강 | `weaponThief` | 무기 도둑 |  |
| 증강 | `spaceDefense` | 우주 방위대 |  |
| 증강 | `fidgetSpinner` | 피젯 스피너 |  |
| 증강 | `chainsawMode` | 전기톱 모드 |  |
| 증강 | `invisibleGiantBlade` | 투명 인간과 거대한 칼 | I-NOUN 값 없는 아이콘이 '체력' 낱말을 대신함 |
| 증강 | `boomerangMain` | 부메랑 회전 |  |
| 증강 | `resonanceBell` | 공명 종소리 |  |
| 증강 | `laserPointer` | 레이저 포인터 |  |
| 증강 | `swordChorus` | 검들의 합창 |  |
| 증강 | `zeroGravitySpin` | 무중력 회전 |  |
| 증강 | `fireworkBlade` | 폭죽 칼날 |  |
| 증강 | `snowballSword` | 눈덩이 검 |  |
| 증강 | `clockHands` | 시계바늘 |  |
| 증강 | `bladeCloneBug` | 칼날 복제 버그 |  |
| 증강 | `enemyInfighting` | 적 내분 |  |
| 증강 | `aoeAbsorb` | 광역 흡수 |  |
| 증강 | `shotBetrayal` | 투사체 아군화 |  |
| 증강 | `gravityToy` | 중력 장난감 |  |
| 증강 | `miniBoss` | 보스 미니화 | I-NOUN 값 없는 아이콘이 '체력' 낱말을 대신함 |
| 증강 | `monsterPacman` | 몬스터 팩맨 | I-NOUN 값 없는 아이콘이 '체력' 낱말을 대신함 |
| 증강 | `knockbackBilliards` | 무한 넉백 당구 |  |
| 증강 | `godParry` | 패링의 신 |  |
| 증강 | `gemcutter` | 보석 세공사 | I-NOUN 값 없는 아이콘이 '재사용 대기시간' 낱말을 대신함 |
| 증강 | `bossOnePlusOne` | 보스 1+1 |  |
| 증강 | `discoBall` | 디스코 볼 |  |
| 증강 | `catPunch` | 고양이 펀치 |  |
| 증강 | `meteorStep` | 메테오 스텝 |  |
| 증강 | `fearGaze` | 공포의 눈빛 |  |
| 증강 | `giantBoulder` | 거대 돌덩이 소환 |  |
| 증강 | `copyPaste` | 복사 붙여넣기 |  |
| 증강 | `goldSupremacy` | 황금 만능주의 |  |
| 증강 | `runawayTrain` | 폭주 기관차 |  |
| 증강 | `sonicBlast` | 음파 공격 |  |
| 증강 | `mysteryBoxAddict` | 랜덤 박스 중독 | I-NOUN 값 없는 아이콘이 '재사용 대기시간' 낱말을 대신함 |
| 증강 | `elementalist` | 원소 술사 |  |
| 증강 | `extraOfferSlots` | 무한 증강 슬롯 |  |
| 증강 | `timeLoop` | 타임 루프 |  |
| 증강 | `accelZone` | 가속 구역 | I-NOUN 값 없는 아이콘이 '재사용 대기시간' 낱말을 대신함 |
| 증강 | `spaceSlash` | 공간 절단 |  |
| 증강 | `speedSwitch` | 배속 스위치 | M-SUBJ 무엇이 빨라지는지 없이 이동 속도 아이콘만 있음 "…시 움직이면} 2초 동안 {speed=+25%}" |
| 증강 | `borrowedPower` | 미래에서 빌린 힘 |  |
| 증강 | `critLotto` | 치명타 로또 |  |
| 증강 | `deathAuction` | 죽음의 경매 |  |
| 증강 | `delayStamp` | 지연 폭발 도장 |  |
| 증강 | `mirrorGuard` | 거울 방패 |  |
| 증강 | `concaveMirror` | 오목 거울 |  |
| 증강 | `dimShield` | 차원 방패 |  |
| 증강 | `dogWalk` | 강아지 산책 |  |
| 증강 | `bowlingBall` | 볼링공 변신 |  |
| 증강 | `vendingMachine` | 자판기 소환 |  |
| 증강 | `ghostFleet` | 유령 선단 |  |
| 증강 | `bombCourier` | 폭탄 배달부 |  |
| 증강 | `scarecrowParty` | 허수아비 파티 |  |
| 증강 | `hornetNest` | 벌집 건드리기 |  |
| 증강 | `giantCactus` | 거대 선인장 |  |
| 증강 | `wispEscort` | 도깨비불 호위 |  |
| 증강 | `dragonBreath` | 드래곤 브레스 |  |
| 증강 | `magicalGirl` | 마법소녀 변신 |  |
| 증강 | `iceSlide` | 투명 미끄럼틀 |  |
| 증강 | `ufoAbduct` | UFO 납치 |  |
| 증강 | `anvilDrop` | 모루 낙하 |  |
| 증강 | `snowmanRoll` | 눈사람 만들기 |  |
| 증강 | `wormMarch` | 지렁이 대행진 |  |
| 증강 | `treasureMap` | 해적의 보물지도 |  |
| 증강 | `critJackpot` | 크리티컬 잭팟 | I-NOUN 값 없는 아이콘이 '치명타' 낱말을 대신함 |
| 증강 | `diceSword` | 주사위 검술 |  |
| 증강 | `allIn` | 올인 |  |
| 증강 | `xpGamble` | 경험치 도박 |  |
| 증강 | `allOrNothing` | 100% 또는 0% |  |
| 증강 | `damagePiggyBank` | 피해량 저금통 |  |
| 증강 | `randomAugmentTrial` | 무작위 증강 체험 |  |
| 증강 | `skillRoulette` | 스킬 룰렛 |  |
| 증강 | `oneShotDuel` | 한 방 승부 |  |
| 증강 | `bossRush` | 보스 러시 |  |
| 증강 | `bloodAltar` | 피의 제단 |  |
| 증강 | `collectorDream` | 수집가의 꿈 |  |
| 증강 | `rapierForm` | 레이피어 변환 |  |
| 증강 | `whipBlade` | 채찍 검 |  |
| 증강 | `nunchuckSpin` | 쌍절곤 회전 |  |
| 증강 | `fanSpread` | 부채꼴 산개 |  |
| 증강 | `shurikenForm` | 수리검 화신 |  |
| 증강 | `crossHolyBlades` | 십자가 성검 |  |
| 증강 | `pendulumArc` | 시계추 진자 |  |
| 증강 | `spiralDrill` | 나선 드릴 |  |
| 증강 | `elasticHinge` | 변칙 공명 |  |
| 증강 | `scissorCut` | 가위질 |  |
| 증강 | `metronomeBlade` | 메트로놈 |  |
| 증강 | `magnetTip` | 자석 칼끝 |  |
| 증강 | `halfGreatsword` | 반토막 대검 |  |
| 증강 | `antennaBlade` | 확장식 안테나 검 |  |
| 증강 | `glassSword` | 유리 검 |  |
| 증강 | `rainbowPrismBlade` | 무지개 프리즘 검 |  |
| 증강 | `shadowCloneBlade` | 그림자 분신 검 |  |
| 증강 | `rearGuardWings` | 후방 방어 날개 |  |
| 증강 | `angleLockSpin` | 회전 각도 고정 |  |
| 증강 | `moonBlade` | 달의 검 |  |
| 증강 | `shotAbsorbBlade` | 투사체 흡수 검 |  |
| 증강 | `trinityBlades` | 삼위일체 검 |  |
| 증강 | `constellationLink` | 별자리 연결 |  |
| 증강 | `suicideSatellite` | 자폭 위성 |  |
| 증강 | `shieldSatellite` | 방패 위성 |  |
| 증강 | `accelSatellite` | 가속 위성 |  |
| 증강 | `reverseEdgeBlade` | 역날 검 |  |
| 증강 | `reverseOrbit` | 반전 궤도 |  |
| 증강 | `infiniteThrust` | 사거리 무한 찌르기 |  |
| 증강 | `bloodSword` | 혈검 |  |
| 증강 | `contactCounterBlade` | 충돌 반사 검 |  |
| 증강 | `windupClockBlade` | 기계식 태엽 검 |  |
| 증강 | `magneticSword` | 자성 검 |  |
| 증강 | `sonicSword` | 음향 검 |  |
| 증강 | `spinBoomerang` | 회전 부메랑 |  |
| 증강 | `lightspeedSlash` | 빛의 속도로 베기 |  |
| 증강 | `bladeResonance` | 검의 공명 |  |
| 증강 | `legendarySword` | 전설의 검 |  |
| 증강 | `bladeEdgeConvert` | 응축된 칼날 |  |
| 증강 | `shotTreason` | 투사체 배신 |  |
| 증강 | `bossStagger` | 보스 무력화 |  |
| 증강 | `bewildered` | 어리둥절 |  |
| 증강 | `mineDefuser` | 지뢰 해체반 |  |
| 증강 | `enrageReversal` | 광폭화 역전 | I-NOUN 값 없는 아이콘이 '체력' 낱말을 대신함 · M-SUBJ 무엇이 빨라지는지 없이 이동 속도 아이콘만 있음 "…6배}로 늘고 {speed=1.2배}" |
| 증강 | `overloadReact` | 과부하 |  |
| 증강 | `meltReact` | 융해 |  |
| 증강 | `superconductReact` | 초전도 |  |
| 증강 | `triElementBlast` | 삼원소 대폭발 |  |
| 증강 | `staticCharge` | 정전기 축적 |  |
| 증강 | `currentLink` | 전류 고리 |  |
| 증강 | `absoluteZero` | 절대 영도 |  |
| 증강 | `powerZone` | 파워 존 |  |
| 증강 | `explosiveBarrel` | 자폭 배럴 |  |
| 증강 | `jumpPad` | 점프대 |  |
| 증강 | `invulnBell` | 무적의 종 |  |
| 증강 | `campfire` | 모닥불 |  |
| 증강 | `wallRebound` | 벽 반사 보너스 |  |
| 증강 | `allyStake` | 아군 말뚝 |  |
| 증강 | `floorDrawing` | 바닥 그림 |  |
| 증강 | `shadowTrap` | 그림자 덫 |  |
| 증강 | `giantPad` | 거대화 패드 |  |
| 증강 | `zigzagRun` | 지그재그 달리기 |  |
| 증강 | `circleMove` | 원형 무빙 |  |
| 증강 | `driftSpark` | 드리프트 |  |
| 증강 | `orbitMove` | 회전 이동 |  |
| 증강 | `tightrope` | 줄타기 |  |
| 증강 | `cloneSwap` | 분신 스왑 |  |
| 증강 | `stepOffBlade` | 발 떼는 순간 | I-NOUN 값 없는 아이콘이 '검 길이' 낱말을 대신함 |
| 증강 | `markedRiposte` | 노려 둔 반격 |  |
| 증강 | `holdBreath` | 길게 숨 참기 |  |
| 증강 | `satelliteThrow` | 위성 투창 |  |
| 증강 | `brinkRoar` | 벼랑 끝 포효 |  |
| 증강 | `phoenixFeather` | 불사조의 깃털 |  |
| 증강 | `delayedPain` | 고통 지연 |  |
| 증강 | `riskyGamble` | 위험한 도박 |  |
| 증강 | `hitAccel` | 피격 가속 | M-SUBJ 무엇이 빨라지는지 없이 이동 속도 아이콘만 있음 "…해를 받으면 2초 동안} {speed=+15%}" |
| 증강 | `vitalSplit` | 피를 나눈 검 |  |
| 증강 | `shieldDump` | 보호막 몰빵 | I-NOUN 값 없는 아이콘이 '체력' 낱말을 대신함 · I-NOUN 값 없는 아이콘이 '보호막' 낱말을 대신함 |
| 증강 | `skillEchoMark` | 스킬 궤적 저장 |  |
| 증강 | `spellSwapper` | 실시간 교체 | I-NOUN 값 없는 아이콘이 '재사용 대기시간' 낱말을 대신함 |
| 증강 | `bossTransform` | 보스 변신 |  |
| 증강 | `ringMiniGame` | 미니 게임 | I-NOUN 값 없는 아이콘이 '재사용 대기시간' 낱말을 대신함 |
| 증강 | `enemyShrinker` | 적 축소기 |  |
| 증강 | `buffRoulette` | 랜덤 버프 룰렛 |  |
| 증강 | `miniMe` | 미니 나 |  |
| 증강 | `invertedControls` | 거꾸로 조작 |  |
| 증강 | `bloodLottery` | 피의 복권 |  |
| 증강 | `skillCopier` | 스킬 복사기 |  |
| 증강 | `fateCoin` | 운명의 동전 |  |
| 증강 | `goblinClub` | 도깨비 방망이 |  |
| 증강 | `shadowLegion` | 그림자 군단 |  |
| 증강 | `catSpirit` | 고양이 소환 |  |
| 증강 | `endlessTrail` | 무한 궤적 |  |
| 증강 | `chaosBlade` | 혼돈의 검 | I-NOUN 값 없는 아이콘이 '치명타' 낱말을 대신함 |
| 증강 | `energyDrink` | 에너지 드링크 | M-SUBJ 무엇이 빨라지는지 없이 이동 속도 아이콘만 있음 "…캔을 주우면 5초 동안} {speed=+25%}" |
| 증강 | `bluffGuard` | 허세 방어 | M-SUBJ 무엇이 빨라지는지 없이 이동 속도 아이콘만 있음 "…5초 동안 {speed=+10%}" |
| 증강 | `scratchTicket` | 즉석 복권 |  |
| 증강 | `doubleOrNothing` | 더블 오어 낫싱 |  |
| 증강 | `slotMachine` | 슬롯머신 |  |
| 증강 | `goldenCoinFlip` | 황금 양면 동전 |  |
| 증강 | `cursedDice` | 저주받은 20면체 |  |
| 증강 | `highRoller` | 하이 롤러 |  |
| 증강 | `wildCardSpell` | 조커 주문 |  |
| 증강 | `casinoRoyale` | 카지노 로얄 |  |
| 증강 | `jackpotOverdrive` | 잭팟 폭주 |  |
| 증강 | `mysteryTicket` | 미지의 복권 |  |
| 증강 | `luckyReroll` | 행운의 리롤 |  |
| 증강 | `augmentReforge` | 증강 재련 |  |
| 증강 | `blackMarketBundle` | 암시장 꾸러미 |  |
| 증강 | `prismaticPouch` | 보랏빛 주머니 |  |
| 증강 | `silverAlchemy` | 은빛 연금술 |  |
| 증강 | `gamblerChoice` | 도박사의 선택지 | L-BROKEN '미지의 카드'은(는) 스킬·주문·증강 이름이 아니라 툴팁이 없음 |
| 증강 | `goldenSack` | 황금 보따리 |  |
| 증강 | `forbiddenBox` | 금지된 상자 |  |
| 증강 | `tableFlip` | 판 뒤집기 |  |
| 증강 | `persistentAim` | 끈질긴 노림수 |  |
| 증강 | `risingFervor` | 기세 축적 |  |
| 증강 | `guardianSpirit` | 수호령 |  |
| 증강 | `skillChainBurst` | 스킬 연쇄 폭발 |  |
| 증강 | `reverseChainReset` | 역순 연쇄 초기화 |  |
| 증강 | `eraOfTurret` | 포탑의 시대 |  |
| 증강 | `eraOfBoomerang` | 부메랑의 시대 |  |
| 증강 | `eraOfSmite` | 벼락의 시대 |  |
| 증강 | `eraOfWall` | 검벽의 시대 |  |
| 증강 | `eraOfIaido` | 발도의 시대 |  |
| 증강 | `eraOfSaw` | 톱날의 시대 |  |
| 증강 | `eraOfCross` | 십자 검흔의 시대 | I-NOUN 값 없는 아이콘이 '치명타' 낱말을 대신함 |
| 증강 | `perfectFinale` | 완벽한 피날레 | I-NOUN 값 없는 아이콘이 '체력' 낱말을 대신함 |
| 증강 | `unlimitedBladeWorks` | 무한의 검제 |  |
| 증강 | `oneStrikeKill` | 일격 필살 |  |
| 증강 | `billiardKnockback` | 부딪히는 몸 |  |
| 증강 | `bladeSlide` | 칼날 미끄럼 |  |
| 증강 | `uncooledBlood` | 식지 않는 피 |  |
| 증강 | `overflowingCup` | 넘치는 잔 |  |
| 증강 | `electrified` | 대전 |  |
| 증강 | `gravityTarget` | 끌어당길 자리 |  |
| 증강 | `bannerRun` | 깃발 들고 달리기 |  |
| 증강 | `sanctuaryFence` | 성역의 울타리 |  |
| 증강 | `underUmbrella` | 우산 아래 |  |
| 증강 | `execPreview` | 처형 예고 |  |
| 증강 | `doomReserve` | 파국 예약 |  |
| 증강 | `titanSteps` | 거인의 발걸음 |  |
| 증강 | `aimedParry` | 조준 반사 |  |
| 증강 | `tipBindGravity` | 검 끝 포박 |  |
| 증강 | `bladeCorridor` | 검의 회랑 |  |
| 증강 | `frozenGarden` | 멈춘 정원 |  |
| 증강 | `criticalMass` | 임계 질량 |  |
| 증강 | `silentStorm` | 고요한 폭풍 |  |
| 증강 | `tipMastery` | 칼끝의 극의 |  |
| 증강 | `devourShield` | 포식 | I-NOUN 값 없는 아이콘이 '보호막' 낱말을 대신함 · I-NOUN 값 없는 아이콘이 '보호막' 낱말을 대신함 |
| 증강 | `thermalShock` | 온도차 |  |
| 증강 | `counterRhythm` | 맞받는 박자 |  |
| 증강 | `harvestFestival` | 수확제 |  |
| 증강 | `cannonCorpse` | 포탄 시체 |  |
| 증강 | `triBladeFormation` | 삼각 검진 |  |
| 증강 | `sereneYard` | 고요한 뜰 |  |
| 증강 | `reflectOrbs` | 반사 구슬 |  |
| 증강 | `executionerEye` | 처형인의 눈 |  |
| 증강 | `kingOfBrink` | 벼랑의 왕 |  |
| 증강 | `thunderLedger` | 뇌전 장부 |  |
| 증강 | `colossusDescent` | 거신 강림 |  |
| 증강 | `hammerThrow` | 해머 던지기 |  |
| 증강 | `yoyoEnemy` | 요요 |  |
| 증강 | `giantSwing` | 거인의 휘두름 |  |
| 증강 | `twinSwiftStep` | 쌍검 보법 | M-SUBJ 무엇이 빨라지는지 없이 이동 속도 아이콘만 있음 "…'쌍검'을 켠 동안 {speed=+18%}" |
| 증강 | `igniteQuickSpark` | 화염 질주 | M-SUBJ 무엇이 빨라지는지 없이 이동 속도 아이콘만 있음 "…'점화'가 켜진 동안 {speed=+15%}" |
| 증강 | `ghostPhaseSpin` | 영체 가속 | M-SUBJ 무엇이 빨라지는지 없이 이동 속도 아이콘만 있음 "…체화가 끝나도 2초 동안 {speed=+20%}" |
| 증강 | `bloodFuelRush` | 혈기 질주 | M-SUBJ 무엇이 빨라지는지 없이 이동 속도 아이콘만 있음 "…피의 연료'가 켜진 동안 {speed=+20%}" |
| 증강 | `exhaustFragile` | 허약한 틈 |  |
| 증강 | `igniteLongFlame` | 긴 불꽃 |  |
| 증강 | `turretWideBlade` | 장검 포탑 |  |
| 증강 | `ghostBreath` | 유령의 숨결 |  |
| 증강 | `healInstantBurst` | 긴급 치유 |  |
| 증강 | `healDurationExtend` | 이어지는 온기 |  |
| 증강 | `healVitalEdge` | 활력의 검 |  |
| 증강 | `twinCrossGuard` | 교차 방어 |  |
| 증강 | `ghostWispBarrier` | 유령 장막 |  |
| 증강 | `healCrisisBoost` | 위기 처방 |  |
| 증강 | `exhaustSiphonSpeed` | 기력 탈취 | M-SUBJ 무엇이 빨라지는지 없이 이동 속도 아이콘만 있음 "…탈진'을 쓰면 4초 동안 {speed=+20%}" |
| 증강 | `giantCrushSlow` | 짓누르는 검압 |  |
| 증강 | `slamBastion` | 대지 보호막 |  |
| 증강 | `igniteAshGuard` | 잿빛 보호막 |  |
| 증강 | `turretWard` | 수호 포탑 |  |
| 증강 | `healCleansingPulse` | 정화의 파동 |  |
| 증강 | `reverseMomentum` | 역풍 탄력 | M-SUBJ 무엇이 빨라지는지 없이 이동 속도 아이콘만 있음 "…베기'를 쓰면 2초 동안 {speed=+20%}" |
| 증강 | `twinLongEdge` | 긴 쌍날 |  |
| 증강 | `exhaustWideWave` | 넓어지는 탈진 |  |
| 증강 | `exhaustDullShots` | 무뎌진 탄환 |  |
| 증강 | `giantProjectileCleave` | 거검 파쇄 |  |
| 증강 | `accelShieldSpin` | 회전 방벽 |  |
| 증강 | `accelCritSpin` | 고속 급소 | IMPL 재사용 대기시간 감소만 구현되고 설명의 나머지 효과는 코드에 없음 |
| 증강 | `twinCritSync` | 쌍검 급소 | IMPL 재사용 대기시간 감소만 구현되고 설명의 나머지 효과는 코드에 없음 |
| 증강 | `igniteCinderRefund` | 잔불 회수 | IMPL 재사용 대기시간 감소만 구현되고 설명의 나머지 효과는 코드에 없음 |
| 증강 | `ghostChillPass` | 한기 통과 |  |
| 증강 | `ghostReapCd` | 영혼 수확 |  |
| 증강 | `healKillRefund` | 생기 회수 | IMPL 재사용 대기시간 감소만 구현되고 설명의 나머지 효과는 코드에 없음 |
| 증강 | `exhaustShatterCd` | 탈진 회수 | IMPL 재사용 대기시간 감소만 구현되고 설명의 나머지 효과는 코드에 없음 |
| 증강 | `exhaustDrainTouch` | 기력 흡수 |  |
| 증강 | `reverseLacerate` | 역회전 열상 |  |
| 증강 | `reverseDualEdge` | 양날 역회전 |  |
| 증강 | `giantCritWave` | 거검 일도 | IMPL 재사용 대기시간 감소만 구현되고 설명의 나머지 효과는 코드에 없음 |
| 증강 | `giantVitality` | 거인의 활력 | IMPL 재사용 대기시간 감소만 구현되고 설명의 나머지 효과는 코드에 없음 |
| 증강 | `accelOverheat` | 과열 회전 |  |
| 증강 | `accelCentrifugalReach` | 원심 연장 |  |
| 증강 | `igniteScorchCrit` | 작열 치명 | IMPL 재사용 대기시간 감소만 구현되고 설명의 나머지 효과는 코드에 없음 |
| 증강 | `igniteFlameWave` | 화염 검기 | IMPL 재사용 대기시간 감소만 구현되고 설명의 나머지 효과는 코드에 없음 |
| 증강 | `igniteStackingBurn` | 겹치는 불길 |  |
| 증강 | `igniteCauterize` | 화염 정화 | IMPL 재사용 대기시간 감소만 구현되고 설명의 나머지 효과는 코드에 없음 |
| 증강 | `ghostCritAmbush` | 유령 습격 | I-NOUN 값 없는 아이콘이 '치명타' 낱말을 대신함 |
| 증강 | `ghostPhaseDodge` | 반투명 회피 | IMPL 재사용 대기시간 감소만 구현되고 설명의 나머지 효과는 코드에 없음 |
| 증강 | `ghostSoulSiphon` | 영혼 흡수 |  |
| 증강 | `ghostPhantomClone` | 잔영 유체 | IMPL 재사용 대기시간 감소만 구현되고 설명의 나머지 효과는 코드에 없음 |
| 증강 | `ghostSlipstream` | 유체화 순풍 | IMPL 재사용 대기시간 감소만 구현되고 설명의 나머지 효과는 코드에 없음 |
| 증강 | `healRadiantNova` | 치유의 빛줄기 | IMPL 재사용 대기시간 감소만 구현되고 설명의 나머지 효과는 코드에 없음 |
| 증강 | `healCritBlessing` | 활력의 급소 | IMPL 재사용 대기시간 감소만 구현되고 설명의 나머지 효과는 코드에 없음 |
| 증강 | `healOverhealFury` | 넘쳐나는 생기 | IMPL 재사용 대기시간 감소만 구현되고 설명의 나머지 효과는 코드에 없음 |
| 증강 | `healSanctuaryTrail` | 치유의 화단 |  |
| 증강 | `healBulletPurge` | 정화 장막 |  |
| 증강 | `exhaustCritPunish` | 무력화 급소 |  |
| 증강 | `exhaustWitherDot` | 쇠약의 독기 |  |
| 증강 | `exhaustWeightCrush` | 짓누르는 피로 |  |
| 증강 | `exhaustShieldSteal` | 기력 방벽 |  |
| 증강 | `exhaustChainCollapse` | 탈진 붕괴 |  |
| 증강 | `boomerangTether` | 부메랑 검실 |  |
| 증강 | `thrustRipOut` | 회수 파열 |  |
| 증강 | `thrustLanceClear` | 파공 찌르기 |  |
| 증강 | `turretOverclock` | 과충전 포탑 |  |
| 증강 | `giantSeismicHits` | 거신의 진동 |  |
| 증강 | `accelPhantomOrbit` | 잔상 궤도 |  |
| 증강 | `twinBladeParry` | 쌍검 탄막 베기 |  |
| 증강 | `twinResonanceWave` | 쌍검 공명진 |  |
| 증강 | `slamShatterWave` | 지진 쇄도 |  |
| 증강 | `igniteFireTrail` | 불길의 궤적 | M-SUBJ 무엇이 빨라지는지 없이 이동 속도 아이콘만 있음 "…'점화'가 켜진 동안 {speed=+20%}" |
| 증강 | `ignitePyreExecute` | 화장터 |  |
| 증강 | `ghostSpectralBlades` | 영혼 검진 |  |
| 증강 | `ghostHauntMark` | 빙의 표식 |  |
| 증강 | `ghostAfterimageNova` | 유체화 잔상 폭발 |  |
| 증강 | `ghostAutoPhase` | 위기 유체화 |  |
| 증강 | `healAutoTrigger` | 자동 구급 |  |
| 증강 | `healRadiantBlades` | 성광 검진 |  |
| 증강 | `healVitalGrowth` | 생명의 뿌리 |  |
| 증강 | `healBeamSmite` | 성광의 창 |  |
| 증강 | `exhaustMiasmaAura` | 권태의 안개 |  |
| 증강 | `exhaustPowerTheft` | 힘의 강탈 |  |
| 증강 | `exhaustAutoWard` | 반사 탈진 |  |
| 증강 | `exhaustResonanceBreak` | 무력 공명 |  |
| 증강 | `igniteSolarBlade` | 태양의 검 |  |
| 증강 | `igniteSupernova` | 초신성 연소 |  |
| 증강 | `ghostPhantomLord` | 망령 군주 | M-SUBJ 무엇이 빨라지는지 없이 이동 속도 아이콘만 있음 "…{text=무적이 되고} {speed=+40%}" |
| 증강 | `healImmortalDawn` | 불멸의 여명 |  |
| 증강 | `healEternalSpring` | 영원한 생명의 샘 |  |
| 증강 | `exhaustTimeFreeze` | 정지된 세계 |  |
| 증강 | `exhaustCurseDomain` | 영원한 탈진의 영역 |  |
| 증강 | `wallLaunch` | 날아가는 벽 |  |
| 증강 | `wallPassage` | 칼날 통로 |  |
| 증강 | `wallIntercept` | 보스 저지 |  |
| 증강 | `wallCitadel` | 성역의 요새 |  |
| 증강 | `igniteSpread` | 점화 전염 |  |
| 증강 | `smiteExecute` | 강타 처형 |  |
| 증강 | `endlessTurret` | 무한 포탑 |  |
| 증강 | `xQ01` | 역회전 잔상 |  |
| 증강 | `xQ02` | 꿰맨 상처 |  |
| 증강 | `xQ03` | 손끝 조종 |  |
| 증강 | `splitSword` | 분리되는 검 |  |
| 증강 | `xQ05` | 정확한 교점 |  |
| 증강 | `xQ07` | 마지막 바늘 |  |
| 증강 | `horizon` | 지평선 절단 |  |
| 증강 | `xQ08` | 납도 |  |
| 증강 | `xQ10` | 이빨의 왕 |  |
| 증강 | `xW01` | 거인의 뒷날 |  |
| 증강 | `xW02` | 완벽한 박자 |  |
| 증강 | `xW03` | 깨지는 칼집 | I-NOUN 값 없는 아이콘이 '보호막' 낱말을 대신함 |
| 증강 | `xW08` | 불타는 검벽 |  |
| 증강 | `xE02` | 급정거 |  |
| 증강 | `xR01` | 엇박 쌍검 |  |
| 증강 | `xR03` | 중심 타격 |  |
| 증강 | `xD02` | 긴 보폭 | M-SUBJ 무엇이 빨라지는지 없이 이동 속도 아이콘만 있음 "…t='유체화'하는 동안} {speed=+40%}" |
| 증강 | `xD03` | 정밀 벼락 |  |
| 증강 | `xD04` | 가짜의 최후 |  |
| 증강 | `xF03` | 탈진 고리 |  |
| 증강 | `xF04` | 재점화 |  |
| 증강 | `xF07` | 불완전 연소 | I-NOUN 값 없는 아이콘이 '체력' 낱말을 대신함 |
| 증강 | `slamFreeze` | 동결 파동 |  |
| 증강 | `xF08` | 빙판 깨기 |  |
| 증강 | `needleFocus` | 바늘비 집중 |  |
| 증강 | `ghostSlam` | 유체화 강타 |  |
| 증강 | `igniteBurst` | 점화 폭발 |  |
| 증강 | `wallChill` | 서리 검벽 |  |
| 증강 | `reverseGale` | 역회전 광풍 |  |
| 증강 | `reverseKnockStun` | 충돌 베기 |  |
| 증강 | `giantPulse` | 거대 검 파동 | I-NOUN 값 없는 아이콘이 '검 길이' 낱말을 대신함 |
| 증강 | `accelBurst` | 회전 가속 폭발 |  |
| 증강 | `thrustPierce` | 찌르기 관통 |  |
| 증강 | `dashFlame` | 돌진 베기 잔광 |  |
| 증강 | `twinCross` | 쌍검 교차 |  |
| 증강 | `twinCrossBlast` | 쌍검 교차 폭발 |  |
| 증강 | `turretSlam` | 포탑 강화 |  |
| 증강 | `turretLink` | 포탑 연계 |  |
| 증강 | `turretBond` | 기사와 포탑 |  |
| 증강 | `turretMarch` | 행군 포탑 |  |
| 증강 | `boomerangOrbit` | 부메랑 궤도 |  |
| 증강 | `boomerangMagnet` | 부메랑 자석 |  |
| 증강 | `boomerangCatch` | 부메랑 회수 가속 |  |
| 증강 | `boomerangSplit` | 부메랑 분열 |  |
| 증강 | `crossStar` | 십자 검흔 확장 |  |
| 증강 | `needleScatter` | 바늘비 산탄 |  |
| 증강 | `iaidoBlink` | 발도 순간이동 |  |
| 증강 | `sawTwin` | 톱날 다중 투척 |  |
| 증강 | `wallBank` | 검벽 반사 강화 |  |
| 증강 | `wallChase` | 검벽 추격 | M-SUBJ 무엇이 빨라지는지 없이 이동 속도 아이콘만 있음 "… 방향으로} 기본 속도의 {speed=0.35배}" |
| 증강 | `parryDash` | 받아치기 이동 |  |
| 증강 | `turretLegion` | 무한 포탑 군단 |  |
| 증강 | `boomerangSwarm` | 부메랑 떼 |  |
| 증강 | `meteorSlam` | 운석 내려찍기 |  |
| 증강 | `earthSplitIaido` | 대지 가르기 발도 |  |
| 증강 | `merryGoRound` | 회전목마 |  |
| 증강 | `highwayDash` | 고속도로 돌진 |  |
| 증강 | `sawMayhem` | 톱날 대소동 |  |
| 증강 | `blinkPinball` | 돌격 핀볼 |  |
| 증강 | `ghostRampage` | 유체화 영혼폭주 | M-SUBJ 무엇이 빨라지는지 없이 이동 속도 아이콘만 있음 "…'유체화' 동안 {speed=1.75배}" |
| 증강 | `judgmentSmite` | 심판의 벼락 |  |
| 증강 | `endlessFreeze` | 무한 동결 |  |
| 증강 | `bloodFuelOverdrive` | 피의 연료 폭주 |  |
| 증강 | `turretRebellion` | 포탑의 반란 |  |
| 증강 | `decoyLegion` | 인형 군단 |  |
| 증강 | `boomerangPingPong` | 부메랑 핑퐁 |  |
| 증강 | `giantShatter` | 거대 검 해방 |  |
| 증강 | `iaidoSpiritBomb` | 발도 원기옥 |  |
| 증강 | `swordWallPrison` | 검벽 감옥 |  |
| 증강 | `sawSkate` | 톱날 스케이트 |  |
| 증강 | `parryPro` | 받아치기 프로 |  |
| 증강 | `burningWeakness` | 타오르는 약점 |  |
| 증강 | `exhaustPandemic` | 탈진 대유행 |  |
| 증강 | `barrierReflector` | 검막 반사판 |  |
| 증강 | `trojanHorse` | 트로이의 목마 |  |
| 증강 | `fixedGiantBlade` | 거대 검 고정 |  |
| 증강 | `boomerangDrag` | 부메랑 넉백 |  |
| 증강 | `reverseRebound` | 역회전 반동 |  |
| 증강 | `reverseWindBlade` | 사방 검풍 |  |
| 증강 | `parryReach` | 넓은 반격 |  |
| 증강 | `blinkLightning` | 돌격 번개 |  |
| 증강 | `turretGate` | 포탑 관문 |  |
| 증강 | `lingeringTwin` | 남은 검 |  |
| 증강 | `twinOrbitDetour` | 궤도 이탈 |  |
| 증강 | `shadowTwinBlade` | 그림자 쌍검 |  |
| 증강 | `growingTwinBlades` | 불어나는 칼날 |  |
| 증강 | `bladeDanceCycle` | 검무 순환 |  |
| 증강 | `houndTwinBlade` | 사냥개 검 |  |
| 증강 | `myriadBladeDance` | 만검 무도 |  |
| 증강 | `decoyTurret` | 미끼 포탑 |  |
| 증강 | `throwTurret` | 던져 세우기 |  |
| 증강 | `turretSupportFire` | 지원 사격 |  |
| 증강 | `ricochetBoomerang` | 튕기는 칼 |  |
| 증강 | `emptyHandWeight` | 빈손의 무게 |  |
| 증강 | `prismBoomerang` | 프리즘 부메랑 |  |
| 증강 | `returnStrike` | 귀환 일격 |  |
| 증강 | `crackedEarth` | 갈라진 땅 |  |
| 증강 | `quakeLine` | 지진 줄기 |  |
| 증강 | `reboundSlam` | 반동 도약 |  |
| 증강 | `fallingSlamBlades` | 쁘띠 운석 |  |
| 증강 | `chargedSlam` | 모아 찍기 |  |
| 증강 | `wideSlam` | 넓은 진동 |  |
| 증강 | `slamEcho` | 땅울림 회수 |  |
| 증강 | `slamLaunch` | 띄워 올리기 |  |
| 증강 | `doubleTremor` | 겹치는 진동 |  |
| 증강 | `openWound` | 벌어진 상처 |  |
| 증강 | `chainStroke` | 연속 긋기 |  |
| 증강 | `crossBurst` | 교점 폭발 |  |
| 증강 | `rescar` | 덧그은 흉터 |  |
| 증강 | `critRhythmCross` | 치명의 리듬 |  |
| 증강 | `lingeringScar` | 남는 검흔 |  |
| 증강 | `crossExecution` | 처형 표식 |  |
| 증강 | `thousandScars` | 천 갈래 검흔 |  |
| 증강 | `embeddedNeedles` | 박힌 바늘 |  |
| 증강 | `heavyNeedles` | 묵직한 바늘 |  |
| 증강 | `returningNeedles` | 돌아오는 바늘 |  |
| 증강 | `piercingNeedles` | 꿰뚫는 바늘 |  |
| 증강 | `homingNeedles` | 유도 바늘 |  |
| 증강 | `needleDownpour` | 바늘 폭우 |  |
| 증강 | `threadBind` | 실 꿰기 |  |
| 증강 | `needleCurtain` | 바늘 장막 |  |
| 증강 | `endlessRain` | 그치지 않는 비 |  |
| 증강 | `russianNeedles` | 러시안 바늘비 |  |
| 증강 | `wildBoomerang` | 야바위 부메랑 |  |
| 증강 | `iaidoFocus` | 정신 집중 |  |
| 증강 | `quietSheath` | 고요한 칼집 |  |
| 증강 | `iaidoTrail` | 남은 칼자국 |  |
| 증강 | `iaidoCircle` | 사방 발도 |  |
| 증강 | `iaidoCharge` | 모아 베기 |  |
| 증강 | `iaidoCounter` | 반격 발도 |  |
| 증강 | `iaidoChain` | 일섬 연계 |  |
| 증강 | `iaidoTimeSlow` | 멈춘 시간 |  |
| 증강 | `iaidoQuickDraw` | 쾌속 발도 | M-SUBJ 무엇이 빨라지는지 없이 이동 속도 아이콘만 있음 "… 발도 직후 2초 동안 {speed=+25%}" |
| 증강 | `needleFrostTip` | 서리 바늘 |  |
| 증강 | `crossWideCut` | 넓은 검흔 |  |
| 증강 | `parryRecovery` | 방어의 숨결 |  |
| 증강 | `decoyIronStuffing` | 단단한 솜 |  |
| 증강 | `decoySwiftEscape` | 도주용 인형 | M-SUBJ 무엇이 빨라지는지 없이 이동 속도 아이콘만 있음 "…5초 동안 {speed=+25%}" |
| 증강 | `bloodFuelThickSkin` | 응고된 피 |  |
| 증강 | `bloodFuelFreshStart` | 첫 수혈 |  |
| 증강 | `veilMendFinish` | 검막 회생 |  |
| 증강 | `iaidoSheathGuard` | 납도 호흡 |  |
| 증강 | `wallShelter` | 방벽의 숨결 |  |
| 증강 | `bloodFuelBleedEdge` | 혈흔 검신 |  |
| 증강 | `iaidoDeepCut` | 깊은 베기 |  |
| 증강 | `sawArmorShred` | 톱니 마모 |  |
| 증강 | `crossBloodSip` | 검흔 흡혈 |  |
| 증강 | `decoyRecycle` | 재활용 솜뭉치 |  |
| 증강 | `needleCritVolley` | 급소 바늘 |  |
| 증강 | `parryWeakPoint` | 빈틈 포착 |  |
| 증강 | `decoyThorns` | 가시 인형 |  |
| 증강 | `decoyBackstab` | 시선 분산 |  |
| 증강 | `decoyWideTaunt` | 시선 강탈 |  |
| 증강 | `bloodFuelOverfill` | 선혈 방벽 | IMPL 동작 코드가 없음(아무 데서도 쓰지 않음) |
| 증강 | `bloodFuelSiphonCd` | 혈액 순환 | IMPL 동작 코드가 없음(아무 데서도 쓰지 않음) |
| 증강 | `veilChillRim` | 서리 검막 |  |
| 증강 | `veilHitRefund` | 칼날 충전 |  |
| 증강 | `needleSplinter` | 파편 바늘 |  |
| 증강 | `parryCritCounter` | 일섬 받아치기 |  |
| 증강 | `crossGravitySnap` | 교점 결속 | IMPL 동작 코드가 없음(아무 데서도 쓰지 않음) |
| 증강 | `crossSearingX` | 작열 검흔 |  |
| 증강 | `crossRupture` | 출혈 파열 |  |
| 증강 | `decoyBladeSpin` | 검 든 인형 | IMPL 동작 코드가 없음(아무 데서도 쓰지 않음) |
| 증강 | `decoyFireworks` | 불꽃 인형 |  |
| 증강 | `decoyCritBait` | 허수아비 급소 | IMPL 동작 코드가 없음(아무 데서도 쓰지 않음) |
| 증강 | `decoySoulLink` | 대신 맞는 인형 |  |
| 증강 | `bloodFuelCritFrenzy` | 혈광 치명 | IMPL 동작 코드가 없음(아무 데서도 쓰지 않음) |
| 증강 | `bloodFuelExtendKill` | 혈기 연장 | IMPL 동작 코드가 없음(아무 데서도 쓰지 않음) |
| 증강 | `bloodFuelCrimsonWave` | 선혈 파동 | IMPL 동작 코드가 없음(아무 데서도 쓰지 않음) |
| 증강 | `bloodFuelBerserk` | 붉은 광기 |  |
| 증강 | `bloodFuelVampOrb` | 혈구 공전 | IMPL 동작 코드가 없음(아무 데서도 쓰지 않음) |
| 증강 | `sawLinger` | 오래 머무는 날 |  |
| 증강 | `sawRoll` | 굴러가는 톱날 |  |
| 증강 | `sawReturn` | 돌아오는 톱날 |  |
| 증강 | `sawBounce` | 튕기는 톱날 |  |
| 증강 | `sawRecallSlide` | 끌어오는 톱날 |  |
| 증강 | `sawGrow` | 검으로 키우기 |  |
| 증강 | `sawBleed` | 톱니 출혈 |  |
| 증강 | `sawPierce` | 관통 회전톱 |  |
| 증강 | `sawNest` | 톱날 둥지 |  |
| 증강 | `parryStride` | 받아치기 발걸음 | M-SUBJ 무엇이 빨라지는지 없이 이동 속도 아이콘만 있음 "… {text=1초 동안} {speed=+30%}" |
| 증강 | `ironStance` | 철벽 자세 |  |
| 증강 | `parryShotReflect` | 투사체 반사 |  |
| 증강 | `parryExtend` | 이어지는 막기 |  |
| 증강 | `parryRage` | 쌓이는 분노 |  |
| 증강 | `parryDance` | 반격 검무 |  |
| 증강 | `parryPayback` | 되갚음 |  |
| 증강 | `parryAbsolute` | 절대 패링 |  |
| 증강 | `rearWall` | 등 뒤 검벽 |  |
| 증강 | `roundWall` | 둥근 검벽 |  |
| 증강 | `wallPinStun` | 벽면 충격 |  |
| 증강 | `wallFortify` | 견고한 검벽 |  |
| 증강 | `wallAbsorb` | 검벽 흡수 |  |
| 증강 | `wallHold` | 버티는 성벽 |  |
| 증강 | `sawRapidTeeth` | 고속 톱니 |  |
| 증강 | `veilThickLayer` | 두꺼운 검막 |  |
| 증강 | `veilSwiftOrbit` | 경쾌한 검막 |  |
| 증강 | `veilLongBlade` | 검막 연장 |  |
| 증강 | `veilCritEdge` | 예리한 검막 |  |
| 증강 | `veilShotClear` | 탄막 장막 |  |
| 증강 | `veilRazorAura` | 칼날 장막 |  |
| 증강 | `veilRetaliateWave` | 검막 반발 |  |
| 증강 | `veilShatterStun` | 산산조각 충격 |  |
| 증강 | `veilOverloadSpin` | 흡수 가속 |  |
| 증강 | `wallBladeVolley` | 검벽 일제 사출 |  |
| 증강 | `wallMirrorReflect` | 거울 검벽 |  |
| 증강 | `wallResonancePulse` | 공명 검벽 |  |
| 증강 | `needleThunderArc` | 뇌전 바늘 |  |
| 증강 | `parryVortexBlade` | 반격 검풍진 |  |
| 증강 | `crossDominoCut` | 연쇄 검흔 |  |
| 증강 | `decoyBulletSponge` | 탄막 인형 |  |
| 증강 | `decoyVortexDoll` | 인형 소용돌이 |  |
| 증강 | `decoyEchoPuppet` | 꼭두각시 모방 |  |
| 증강 | `bloodFuelCrimsonBlades` | 선혈 검진 |  |
| 증강 | `bloodFuelEmergencyTransfusion` | 긴급 수혈 |  |
| 증강 | `bloodFuelBloodBoil` | 끓어오르는 피 |  |
| 증강 | `veilOrbitBlades` | 호위 검막 |  |
| 증강 | `veilAutoAegis` | 자동 검막 |  |
| 증강 | `veilBladeBarrage` | 사방 검막 사출 |  |
| 증강 | `veilCounterDischarge` | 축적 방출 |  |
| 증강 | `sawMillCore` | 무한 제재소 |  |
| 증강 | `decoyMarchingGolem` | 거대 인형 골렘 |  |
| 증강 | `decoyMatryoshka` | 마트료시카 인형 | IMPL 동작 코드가 없음(아무 데서도 쓰지 않음) |
| 증강 | `bloodFuelCrimsonLord` | 선혈의 화신 |  |
| 증강 | `bloodFuelPerpetualEngine` | 심장 과급기 |  |
| 증강 | `veilCitadelStorm` | 절대 검막의 폭풍 |  |
| 증강 | `dashCancel` | 돌진 여세 |  |
| 증강 | `dashGuard` | 돌진 보호막 |  |
| 증강 | `dashMark` | 표적 돌파 |  |
| 증강 | `dashRefund` | 돌진 회수 |  |
| 증강 | `homingBoomerang` | 추적 부메랑 |  |
| 증강 | `sawPickup` | 톱날 탑승 |  |
| 증강 | `smiteStun` | 감전 벼락 |  |
| 증강 | `passiveReverse` | 자동 역회전 |  |
| 증강 | `boomerangHover` | 부메랑 공중 정지 |  |
| 증강 | `parryWhiffWave` | 받아치기 충격파 |  |
| 증강 | `headwindReflect` | 역풍 반사 |  |
| 증강 | `breakFlow` | 흐름 끊기 |  |
| 증강 | `reverseHarvest` | 역회전 수확 |  |
| 증강 | `reverseEcho` | 메아리 회전 |  |
| 증강 | `reverseCrit` | 역회전 일격 | I-NOUN 값 없는 아이콘이 '치명타' 낱말을 대신함 |
| 증강 | `dizzyVortex` | 어지러운 소용돌이 |  |
| 증강 | `tipWeight` | 칼끝 무게 |  |
| 증강 | `heavySteps` | 육중한 발걸음 |  |
| 증강 | `earthPlant` | 대지 꽂기 |  |
| 증강 | `giantSlayerBlade` | 거인 살해자 |  |
| 증강 | `mountainSplitter` | 산을 쪼개는 자 |  |
| 증강 | `spinInertia` | 관성 | I-NOUN 값 없는 아이콘이 '회전 속도' 낱말을 대신함 |
| 증강 | `windbreakSpin` | 바람막이 |  |
| 증강 | `sprintSpin` | 질주 회전 |  |
| 증강 | `centrifugalThrow` | 원심 투척 |  |
| 증강 | `accelOverload` | 가속 과부하 |  |
| 증강 | `gearTeeth` | 톱니 바퀴 |  |
| 증강 | `accelLink` | 가속 연동 | I-NOUN 값 없는 아이콘이 '재사용 대기시간' 낱말을 대신함 |
| 증강 | `mainspring` | 태엽 |  |
| 증강 | `whirlwindSaw` | 폭풍 톱날 |  |
| 증강 | `stakePin` | 말뚝 박기 |  |
| 증강 | `pierceLance` | 관통창 |  |
| 증강 | `rethrust` | 되찌르기 |  |
| 증강 | `thousandSpears` | 천 개의 창 |  |
| 증강 | `windPath` | 바람길 |  |
| 증강 | `flashSlash` | 섬광 일섬 |  |
| 증강 | `piercingExecute` | 꿰뚫는 처형 |  |
| 증강 | `followingAftershock` | 따라오는 여진 |  |
| 증강 | `returningFlames` | 되돌아오는 불꽃 |  |
| 증강 | `sheathStillness` | 칼집 속 정적 |  |
| 증강 | `pullStitches` | 실 당기기 |  |
| 증강 | `beatContinue` | 박자 이어가기 |  |
| 증강 | `endlessRush` | 끝없는 돌입 |  |
| 증강 | `tempestEye` | 태풍의 눈 |  |
| 증강 | `sawChainBurst` | 톱니 연쇄 |  |
| 증강 | `quakeGiant` | 지진 거인 |  |
| 증강 | `twinEndBlink` | 양끝 돌격 |  |
| 증강 | `dashSquad` | 분신 돌격대 |  |
| 증강 | `comboThrustWall` | 성벽 창진 |  |
| 증강 | `comboReverseNeedle` | 역풍 바늘 회오리 |  |
| 증강 | `comboReverseParry` | 반격 역회전 | IMPL 동작 코드가 없음(아무 데서도 쓰지 않음) |
| 증강 | `comboAccelTwin` | 쌍검 가속 |  |
| 증강 | `comboGhostBlink` | 유령 돌격 | IMPL 동작 코드가 없음(아무 데서도 쓰지 않음) |
| 증강 | `comboDecoyBlink` | 잔영 인형 돌격 |  |
| 증강 | `comboBloodFuelBlink` | 선혈 돌격 |  |
| 증강 | `comboHealBlink` | 생명의 돌진 |  |
| 증강 | `comboExhaustBlink` | 허점 돌파 |  |
| 증강 | `comboBladeVeilBlink` | 검막 돌격 |  |
| 증강 | `comboIaidoSaw` | 톱날 일섬 |  |
| 증강 | `comboGiantParry` | 거인의 철벽 |  |
| 증강 | `comboAccelCross` | 고속 십자참 |  |
| 증강 | `comboTwinCross` | 쌍검 검흔 |  |
| 증강 | `comboSlamIgnite` | 화산 분출 |  |
| 증강 | `combo2` | 성벽 포대 |  |
| 증강 | `comboThrustDash` | 찌르기 돌진 연계 |  |
| 증강 | `comboThrustBoomerang` | 부메랑 튕겨치기 |  |
| 증강 | `comboTwinTurret` | 쌍검 포탑 |  |
| 증강 | `comboIgniteFuel` | 불씨 폭발 |  |
| 증강 | `comboIaidoDash` | 질풍 발도 |  |
| 증강 | `comboCrossNeedle` | 교차 바늘 사출 |  |
| 증강 | `crossNeedleBurst` | 바늘 교차 |  |
| 증강 | `comboBlinkSlam` | 돌격 강하 |  |
| 증강 | `comboDecoyTurret` | 인형 포탑 전환 |  |
| 증강 | `comboBoomerangSaw` | 칼날 회오리 연계 |  |
| 증강 | `comboIaidoSpin` | 원형 발도 연계 |  |
| 증강 | `frostMail` | 서리 갑주 |  |
| 증강 | `bloodSeal` | 혈인 |  |
| 증강 | `sheath` | 검집의 여유 |  |
| 증강 | `toughen` | 아픈 만큼 단단하게 |  |
| 증강 | `kindling` | 마른 장작 |  |
| 증강 | `frostlet` | 작은 서리 |  |
| 증강 | `tidy` | 빠른 수습 | I-NOUN 값 없는 아이콘이 '체력' 낱말을 대신함 |
| 증강 | `balance` | 무게 중심 |  |
| 증강 | `heatLeft` | 남겨진 열기 |  |
| 증강 | `scarCollector` | 상처 수집가 |  |
| 증강 | `fillGap` | 빈틈 채우기 |  |
| 증강 | `tipWatch` | 끝을 보는 자 |  |
| 증강 | `escape` | 피할 자리 | I-NOUN 값 없는 아이콘이 '체력' 낱말을 대신함 |
| 증강 | `turnEconomy` | 회전의 경제 |  |
| 증강 | `shards` | 반짝이는 파편 |  |
| 증강 | `echoArt` | 메아리 검술 |  |
| 증강 | `nebula` | 칼날 성운 |  |
| 증강 | `healToHarm` | 회복의 반대편 | I-NOUN 값 없는 아이콘이 '체력' 낱말을 대신함 · I-NOUN 값 없는 아이콘이 '체력' 낱말을 대신함 |
| 증강 | `weakSpot` | 선명한 약점 | I-NOUN 값 없는 아이콘이 '치명타' 낱말을 대신함 |
| 증강 | `doom` | 지연된 파국 |  |
| 증강 | `fourBreaths` | 네 가지 호흡 |  |
| 증강 | `thornCloak` | 보복 포화 |  |
| 증강 | `sanctuary` | 수호 성역 |  |
| 증강 | `timeShell` | 시간 갑피 |  |
| 증강 | `fortress` | 움직이는 성채 |  |
| 증강 | `chainRush` | 연쇄 돌입 |  |
| 증강 | `retreatGust` | 후퇴 검풍 |  |
| 증강 | `turretWell` | 포탑 중력장 |  |
| 증강 | `stormTrail` | 폭풍의 궤적 |  |
| 증강 | `phoenix` | 불사조 검무 |  |
| 증강 | `bladeRain` | 검우 |  |
| 증강 | `gravityWell` | 중력 우물 |  |
| 증강 | `execCircle` | 집행 원 |  |
| 증강 | `timeGarden` | 시간 정원 | I-NOUN 값 없는 아이콘이 '재사용 대기시간' 낱말을 대신함 |
| 증강 | `kingsMarch` | 검왕의 행진 |  |
| 증강 | `warBanner` | 전투 깃발 | M-SUBJ 무엇이 빨라지는지 없이 이동 속도 아이콘만 있음 "…mage=+18%} 늘고 {speed=1.2배}" |
| 증강 | `emberBloom` | 잿불 꽃 |  |
| 증강 | `lifeAnchor` | 생명의 닻 |  |
| 증강 | `oath` | 불굴의 맹세 |  |
| 증강 | `secondDawn` | 두 번째 새벽 | M-SUBJ 무엇이 빨라지는지 없이 이동 속도 아이콘만 있음 "… 4초 동안 {speed=1.2배}" |
| 증강 | `rainbowKing` | 일곱 빛의 검왕 |  |
| 증강 | `timeSplitter` | 시간을 가르는 자 |  |
| 증강 | `endlessDance` | 끝나지 않는 검무 |  |
| 증강 | `workshopHeart` | 무한 공방의 심장 |  |
| 증강 | `causalKnot` | 인과의 매듭 |  |
| 증강 | `devourerStar` | 별빛 폭발 |  |
| 증강 | `dawnForge` | 여명의 용광로 |  |
| 증강 | `chaosConcert` | 혼돈의 합주 |  |
| 증강 | `skillSlots6` | 여섯 갈래 검술 |  |
| 증강 | `skillSlots8` | 여덟 갈래 검술 |  |
| 증강 | `phaseError` | 위상 오차 | M-SUBJ 무엇이 빨라지는지 없이 이동 속도 아이콘만 있음 "…피에 성공하면 2초 동안 {speed=+25%}" |
| 증강 | `glitchStep` | 글리치 스텝 | M-SUBJ 무엇이 빨라지는지 없이 이동 속도 아이콘만 있음 "…5초 동안 {speed=+20%}" |
| 증강 | `codeEcho` | 잔상 오류 |  |
| 증강 | `glitchClone` | 오류 복제 |  |
| 증강 | `frameSkip` | 프레임 스킵 |  |
| 습득 | `learn_reverse` | 역회전 베기 |  |
| 습득 | `learn_giant` | 거대 검 |  |
| 습득 | `learn_accel` | 회전 가속 |  |
| 습득 | `learn_thrust` | 찌르기 |  |
| 습득 | `learn_twinBlade` | 쌍검 |  |
| 습득 | `learn_turret` | 검 포탑 |  |
| 습득 | `learn_boomerang` | 부메랑 |  |
| 습득 | `learn_slam` | 내려찍기 |  |
| 습득 | `learn_crossScar` | 십자참 |  |
| 습득 | `learn_needleRain` | 바늘비 |  |
| 습득 | `learn_iaido` | 발도 | I-NOUN 값 없는 아이콘이 '체력' 낱말을 대신함 |
| 습득 | `learn_sawThrow` | 톱날 투척 |  |
| 습득 | `learn_parryStance` | 받아치기 |  |
| 습득 | `learn_swordWall` | 검벽 |  |
| 습득 | `learn_ignite` | 점화 |  |
| 시너지 | `crit@2` | 치명 2 |  |
| 시너지 | `crit@4` | 치명 4 | I-NOUN 값 없는 아이콘이 '치명타' 낱말을 대신함 |
| 시너지 | `crit@6` | 치명 6 | I-NOUN 값 없는 아이콘이 '재사용 대기시간' 낱말을 대신함 · I-NOUN 값 없는 아이콘이 '치명타' 낱말을 대신함 |
| 시너지 | `crit@9` | 치명 9 | I-NOUN 값 없는 아이콘이 '치명타' 낱말을 대신함 |
| 시너지 | `swordResonance@2` | 검의 공명 2 |  |
| 시너지 | `swordResonance@4` | 검의 공명 4 |  |
| 시너지 | `swordResonance@6` | 검의 공명 6 |  |
| 시너지 | `swordResonance@9` | 검의 공명 9 |  |
| 시너지 | `summoner@2` | 소환사 2 |  |
| 시너지 | `summoner@4` | 소환사 4 |  |
| 시너지 | `summoner@7` | 소환사 7 |  |
| 시너지 | `summoner@10` | 소환사 10 |  |
| 시너지 | `spinManiac@2` | 회전광 2 |  |
| 시너지 | `spinManiac@4` | 회전광 4 |  |
| 시너지 | `spinManiac@6` | 회전광 6 |  |
| 시너지 | `spinManiac@9` | 회전광 9 |  |
| 시너지 | `speedDemon@2` | 폭주족 2 | M-SUBJ 무엇이 빨라지는지 없이 이동 속도 아이콘만 있음 "…{speed=+15%}" |
| 시너지 | `speedDemon@4` | 폭주족 4 |  |
| 시너지 | `speedDemon@6` | 폭주족 6 |  |
| 시너지 | `speedDemon@9` | 폭주족 9 |  |
| 시너지 | `titan@2` | 거신 2 |  |
| 시너지 | `titan@4` | 거신 4 | I-NOUN 값 없는 아이콘이 '검 길이' 낱말을 대신함 |
| 시너지 | `titan@6` | 거신 6 |  |
| 시너지 | `titan@9` | 거신 9 |  |
| 시너지 | `demolitionist@2` | 폭파광 2 |  |
| 시너지 | `demolitionist@4` | 폭파광 4 |  |
| 시너지 | `demolitionist@6` | 폭파광 6 |  |
| 시너지 | `demolitionist@9` | 폭파광 9 |  |
| 시너지 | `pyromancer@2` | 화염술사 2 |  |
| 시너지 | `pyromancer@4` | 화염술사 4 |  |
| 시너지 | `pyromancer@6` | 화염술사 6 |  |
| 시너지 | `pyromancer@9` | 화염술사 9 |  |
| 시너지 | `chronomancer@2` | 시간술사 2 |  |
| 시너지 | `chronomancer@4` | 시간술사 4 |  |
| 시너지 | `chronomancer@6` | 시간술사 6 |  |
| 시너지 | `chronomancer@9` | 시간술사 9 | M-SUBJ 무엇이 빨라지는지 없이 이동 속도 아이콘만 있음 "… 나는 {speed=+30%}" · I-NOUN 값 없는 아이콘이 '재사용 대기시간' 낱말을 대신함 |
| 시너지 | `dominator@2` | 지배자 2 |  |
| 시너지 | `dominator@4` | 지배자 4 |  |
| 시너지 | `dominator@6` | 지배자 6 |  |
| 시너지 | `dominator@9` | 지배자 9 |  |
| 시너지 | `resolve@2` | 불굴 2 |  |
| 시너지 | `resolve@4` | 불굴 4 |  |
| 시너지 | `resolve@6` | 불굴 6 |  |
| 시너지 | `resolve@9` | 불굴 9 |  |
| 시너지 | `immortal@2` | 불사신 2 | I-NOUN 값 없는 아이콘이 '체력' 낱말을 대신함 |
| 시너지 | `immortal@4` | 불사신 4 | I-NOUN 값 없는 아이콘이 '체력' 낱말을 대신함 |
| 시너지 | `immortal@6` | 불사신 6 |  |
| 시너지 | `immortal@9` | 불사신 9 | I-NOUN 값 없는 아이콘이 '체력' 낱말을 대신함 · I-NOUN 값 없는 아이콘이 '체력' 낱말을 대신함 |
| 시너지 | `gambler@2` | 도박사 2 |  |
| 시너지 | `gambler@4` | 도박사 4 |  |
| 시너지 | `gambler@6` | 도박사 6 |  |
| 시너지 | `gambler@9` | 도박사 9 |  |
| 시너지 | `toy@2` | 장난감 2 | M-SUBJ 무엇이 빨라지는지 없이 이동 속도 아이콘만 있음 "…{speed=+10%}" |
| 시너지 | `toy@4` | 장난감 4 |  |
| 시너지 | `toy@6` | 장난감 6 |  |
| 시너지 | `toy@9` | 장난감 9 | I-NOUN 값 없는 아이콘이 '재사용 대기시간' 낱말을 대신함 |
| 시너지 | `anomaly@2` | 변칙 2 |  |
| 시너지 | `anomaly@4` | 변칙 4 |  |
| 시너지 | `anomaly@6` | 변칙 6 |  |
| 시너지 | `anomaly@9` | 변칙 9 |  |
| 시너지 | `cartoon@2` | 만화경 2 |  |
| 시너지 | `cartoon@4` | 만화경 4 |  |
| 시너지 | `cartoon@6` | 만화경 6 |  |
| 시너지 | `cartoon@9` | 만화경 9 |  |
| 시너지 | `stacking@2` | 축적 2 |  |
| 시너지 | `stacking@4` | 축적 4 |  |
| 시너지 | `stacking@6` | 축적 6 |  |
| 시너지 | `stacking@9` | 축적 9 |  |
| 기원 | `originFortune` | 천운 |  |
| 기원 | `originRevive` | 전선 복귀 |  |
| 기원 | `originRecruit` | 망자 징집 |  |
| 기원 | `originCluster` | 별무리 |  |
| 기원 | `originSpecialist` | 주특기 |  |
| 기원 | `originTwin` | 대칭 검무 |  |
| 기원 | `originEscort` | 엄호 사격 |  |
| 기원 | `originSlots` | 무장 확장 |  |
| 기원 | `originGravity` | 천체의 견인 |  |
| 기원 | `originHaste` | 속행 |  |
| 기원 | `originBigBlade` | 대검 |  |
| 기원 | `originTip` | 벼린 칼끝 |  |
| 기원 | `originFrost` | 서리날 |  |
| 기원 | `originEscape` | 퇴로 확보 |  |
| 기원 | `originEmbers` | 불씨 |  |
| 기원 | `originDamage` | 화력 |  |
| 기원 | `originMaxHp` | 강인함 |  |
| 기원 | `originSpeed` | 경쾌한 발걸음 |  |
| 기원 | `originCrit` | 정밀 |  |
| 기원 | `originGuard` | 방호 |  |
| 성흔 | `unlock_diff_easy` | 쉬움 모드 개방 |  |
| 성흔 | `b1_hp` | 강철 체격 |  |
| 성흔 | `b1_atk` | 예리한 칼날 |  |
| 성흔 | `unlock_slot_skill4` | 네 번째 검술 칸 |  |
| 성흔 | `b1_length` | 장검 수련 |  |
| 성흔 | `unlock_skills_tactical` | 전술 검술서 |  |
| 성흔 | `unlock_skill_upgrade_max` | 극한 검술 연마 |  |
| 성흔 | `unlock_skills_arcane` | 비전 검술서 |  |
| 성흔 | `unlock_start_skill_pick` | 시작 검술 지정 |  |
| 성흔 | `unlock_diff_hard` | 하드 모드 개방 |  |
| 성흔 | `unlock_synergy_element` | 화염과 제압 |  |
| 성흔 | `unlock_boss_mid` | 성채와 무대 |  |
| 성흔 | `b1_boss_bounty` | 승전의 보물 |  |
| 성흔 | `unlock_boss_late` | 폭풍과 철갑 |  |
| 성흔 | `b1_last_stand` | 최후의 보루 | I-NOUN 값 없는 아이콘이 '치명타' 낱말을 대신함 |
| 성흔 | `unlock_transcendent_power` | 거신과 불굴의 초월 |  |
| 성흔 | `b2_speed` | 경쾌한 보법 | M-SUBJ 무엇이 빨라지는지 없이 이동 속도 아이콘만 있음 "…{speed=+2.5%}" |
| 성흔 | `b2_spin` | 가속 손목 |  |
| 성흔 | `b2_haste` | 신속 순환 |  |
| 성흔 | `unlock_slot_spell2` | 두 번째 주문 칸 |  |
| 성흔 | `unlock_spells_tactical` | 전술 주문서 |  |
| 성흔 | `unlock_synergy_tactical` | 공명과 시간 |  |
| 성흔 | `b2_crit_chance` | 급소 포착 | I-NOUN 값 없는 아이콘이 '치명타' 낱말을 대신함 |
| 성흔 | `b2_crit_dmg` | 치명 증폭 |  |
| 성흔 | `unlock_transcendent_tempo` | 폭풍과 관통의 초월 |  |
| 성흔 | `unlock_variant_t1` | 원소 변칙 생태 |  |
| 성흔 | `unlock_diff_superhard` | 슈퍼하드 개방 |  |
| 성흔 | `unlock_variant_t2` | 이공간 변칙 생태 |  |
| 성흔 | `unlock_diff_hell` | 지옥 개방 |  |
| 성흔 | `unlock_contracts` | 고난도 계약 |  |
| 성흔 | `b3_magnet_jackpot` | 자석 수집가 |  |
| 성흔 | `unlock_variant_golden` | 황금 개체 출현 |  |
| 성흔 | `b3_xp_golden` | 황금 추적자 |  |
| 성흔 | `unlock_field_events` | 전장 돌발 이벤트 |  |
| 성흔 | `unlock_synergy_fortune` | 도박과 장난감 |  |
| 성흔 | `b3_synergy_focus` | 시너지 집중 |  |
| 성흔 | `unlock_synergy_chaos` | 변칙과 만화경 |  |
| 성흔 | `b3_lucky_reroll` | 행운의 새로고침 |  |
| 성흔 | `b3_ban_extra` | 한 장 더 |  |
| 성흔 | `b3_fate_surge` | 운명의 가호 |  |
| 성흔 | `b3_double_pick` | 더블 찬스 |  |
| 성흔 | `unlock_transcendent_fortune` | 비전 스킬의 초월 |  |
| 성흔 | `core_sword_heart` | 기원의 별 |  |
| 계약 | `bossOnePlusOne` | 쌍둥이 보스 |  |
| 계약 | `dualVariant` | 이중 변칙 |  |
| 계약 | `enemyOverdrive` | 광폭화 |  |
| 계약 | `steelArmor` | 강철 갑옷 |  |
| 계약 | `swarmSurge` | 포위 증원 |  |
| 계약 | `toughHorde` | 질긴 군세 |  |
| 스킨 | `skin_swordsaint_blade` | 종루의 검 |  |
| 스킨 | `skin_crimson_sovereign` | 심홍 패왕검 |  |
| 스킨 | `skin_astral_eclipse` | 성운 일식검 |  |
| 스킨 | `skin_prism_kaleidoscope` | 만화경 프리즘검 |  |
| 스킨 | `skin_hellfire_obsidian` | 흑요석 지옥검 |  |
| 스킨 | `skin_gilded_aegis` | 황금 서약검 |  |
| 갑옷 | `armor_swordsaint` | 종루의 흑철 갑옷 |  |
| 갑옷 | `armor_crimson` | 심홍 패왕 갑주 |  |
| 갑옷 | `armor_astral` | 성운 일식 갑주 |  |
| 갑옷 | `armor_prism` | 만화경 수정 갑주 |  |
| 갑옷 | `armor_hellfire` | 흑요석 업화 갑주 |  |
| 갑옷 | `armor_gilded` | 황금 서약 갑주 |  |

## 제외한 증강

`bloodiedBlade` `twin` `mirror` `bladeStorm` `bodyBash` `moveShot` `comboRhythm` `windlessZone` `centripetal` `fanAfterimage` `centerShift` `vacuumSpin` `focusArc` `adaptiveLength` `rearGuard` `boomerangSatellite` `meteorBlade` `chargeBreaker` `deadlyReflect` `anchorBlast` `oathReturn` `wallBang` `recycleShot` `sweepAll` `segmentCut` `cloneSight` `chargeSnipe` `hazardReversal` `healSiphon` `grudge` `summonBoost` `lifeLink` `preemptiveBump` `anchorWeight` `slowReverse` `centrifugal` `lastCharge` `oathReflect` `levelReset` `frostShatter` `perfectTiming` `bodyBlade` `gravityGod` `critBlessing` `tipFishing` `anchorHook` `xpBomb` `mirrorRoom` `hpSwap` `danceTime` `teleportStrike` `critInversion` `auraFishingLine` `decoyBackfire` `healerSteal` `shieldBreaker` `summonerSilence` `centipedeCut` `pullStake` `enemyClash` `trapReversal` `chargeBait` `elementReverse` `mobileZone` `zoneDetonate` `rootedTop` `bloodSpellCast` `bloodCraver` `giantGem` `shotConductor` `magicBullet` `eyeOfTyphoon` `wallNet` `blinkCharge` `decoyMagnet` `xR02` `xD01` `xD05` `xF02` `wallImpact` `snowRaid` `wallShotBoost` `airFlip` `dashCharge` `turretBlast` `needleReload` `igniteFusion` `twinBladeMerge` `turretSwordMerge` `reverseConfuse` `parryTaunt` `decoySwap` `turretTeleport` `boomerangPull` `slamPullRim` `slamInterrupt` `carvedX` `parryPerfectBeat` `curveDash` `leapSlam` `markChainLeap` `smiteStep` `dashPathEcho` `blinkReturn` `reverseRewind` `vortexEye` `emergencyBrake` `cycloneTail` `refluxCyclone` `houndDash` `combo5` `comboSawWall` `glance` `smallWin` `hookStep` `afterimage` `beatWalk` `magnetLeap` `crescent`
