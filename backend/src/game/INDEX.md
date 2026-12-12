# backend/src/game — 서버 게임 시뮬레이션

자동 생성 파일이다. 설명은 `tools/codeindex/descriptions.json`에서 고치고 `node tools/codeindex/build.js`로 다시 만든다.
찾는 법: 아래에서 파일·심볼을 고른 뒤 `grep -n <심볼> <파일> | cut -c1-200`으로 줄을 찾고 그 근처만 읽는다.

| 파일 | 줄 | 역할 | 주요 심볼 |
|---|---|---|---|
| [arenaWalls.js](arenaWalls.js) | 214 | EnemyArena 보스 전장 벽·기둥과 반사탄 충돌 | `install` `BOSS_RING_R` `BOSS_RING_SHRINK_MS` |
| [augmentBuffs.js](augmentBuffs.js) | 1019 | 증강별 실시간 쿨타임·지속시간·스택/누적 상태를 상단 버프바용 공통 포맷으로 수집 | `buildAugmentBuffs` `makeBuff` |
| [augmentProgress.js](augmentProgress.js) | 79 | 증강별 누적 진행도(스택·타이머) 수치 계산 | `augmentProgress` |
| [batch17.js](batch17.js) | 333 | 증강 17차 서버 구현(HP 교환·디스코볼·거대 바위 등) | `install` `batch17Periodic` `batch17Tick` `batch17Strike` `godParryReady` `godParryHit` `batch17Cast` `batch17Kill` `goldSupremacyBonus` `batch17Damage` `gemRoll` `goldenGem` … |
| [batch18.js](batch18.js) | 327 | 증강 18차 서버 구현(존 생성·넉백·주변 공격 등) | `install` `batch18Periodic` `batch18Tick` `batch18Cast` `scarecrowLure` `batch18Incoming` `spawnHornetNest` `batch18Hit` `dimBlast` `trojanSpawn` `batch18Status` `anvilFor` … |
| [batch19.js](batch19.js) | 194 | 증강 19차 서버 구현, 차용 증강 풀과 칼 거리 계산 | `install` `TRIAL_POOL` `segmentGap` `tipOf` `batch19Sync` `batch19Periodic` `batch19Tick` `batch19Incoming` `batch19Dealt` `batch19Kill` `rushReward` `batch19Cap` … |
| [batch20.js](batch20.js) | 209 | 증강 20차 서버 구현(달빛 칼날·광속 베기·역회전 궤도 등) | `install` `batch20Periodic` `batch20Tick` `batch20Strike` `batch20Blade` `batch20Prism` `batch20Landed` `shotCut` `contactCounter` `batch20Attack` `constellation` `batch20Rehit` … |
| [batch21.js](batch21.js) | 261 | 증강 21차 서버 구현(파괴·돌파·돌진 유도 등) | `install` `batch21Periodic` `batch21Tick` `batch21Trap` `batch21Hazards` `batch21Damage` `batch21Pre` `batch21Hit` `batch21Status` `batch21Kill` `batch21Part` `batch21Guard` … |
| [batch22.js](batch22.js) | 418 | 증강 22차 서버 구현(충격·영역 감지·정지 장판·감전 벼락 등) | `install` `batch22Periodic` `batch22Tick` `drawLoop` `batch22Props` `batch22Attack` `batch22Incoming` `batch22Damage` `batch22Hit` `batch22Status` `batch22Defense` `batch22Blink` … |
| [batch23.js](batch23.js) | 105 | 증강 23차 서버 구현(그림자 쌍검·쌍검 교차 등) | `install` `batch23Shadow` `batch23TwinEdge` `batch23Return` `batch23Attack` `batch23Blade` `batch23Tail` `batch23Cast` |
| [batch24.js](batch24.js) | 196 | 증강 24차 서버 구현(내려찍기 피해·끌어당김·반사 충격) | `install` `batch24SlamHit` `batch24Pull` `batch24Rebound` `batch24Damage` `batch24SlamLand` `batch24Tail` `batch24Fx` `batch24Cross` `batch24Embed` `batch24Strike` `batch24CritRhythm` |
| [batch25.js](batch25.js) | 214 | 증강 25차 서버 구현(유도 바늘·바늘 폭우·칼집 발도) | `install` `batch25Zone` `batch25Fx` `batch25Tail` `batch25Bind` `batch25Hit` `batch25Incoming` `batch25Kill` `batch25Periodic` `batch25SawEnd` `batch25SawBounce` `batch25Bleed` … |
| [batch26.js](batch26.js) | 229 | 증강 26차 서버 구현(톱날 둥지·찌르기 고정·반격 표식) | `install` `batch26Fx` `batch26Cast` `batch26AutoParry` `batch26ParrySync` `batch26Absolute` `batch26Satellite` `atParryEnd` `batch26Parry` `batch26Saved` `batch26Reflect` `batch26Mark` … |
| [batch27.js](batch27.js) | 260 | 증강 27차 서버 구현(돌진 여세·톱날 탑승 등) | `install` `batch27Bonus` `batch27Zone` `cooldownDecorSleep` `batch27Cast` `batch27Echo` `batch27Spell` `batch27Tick` `batch27SawWall` `batch27SawPickup` `batch27DecoyTurret` `batch27Taken` … |
| [batch28.js](batch28.js) | 270 | 증강 28차 서버 구현(주문·존 생성 계열 효과) | `install` `batch28Cast` `batch28Allow` `batch28Can` `batch28Hit` `batch28Tick` `batch28Vortex` `batch28Rings` `batch28Kill` `batch28Periodic` |
| [batch29.js](batch29.js) | 422 | 증강 29차 서버 구현 보조 함수(거리 계산 등) | `install` `near` |
| [batch30.js](batch30.js) | 220 | 증강 30차 서버 구현(소용돌이·현기증 등 상태 효과) | `install` `batch30Bonus` `batch30Cast` `batch30Spirit` `batch30Hit` `batch30Strike` `batch30Whirl` `batch30Reflect` `batch30Cross` `batch30Attack` `batch30Tick` `batch30Periodic` |
| [batch31.js](batch31.js) | 289 | 증강 31차 서버 구현(고정·기어·섬광·발사 등) | `install` `windBladeTimes` `windBladeWidth` `windBladeTip` `fireWindBlade` `batch31Cast` `batch31Smite` `batch31Brake` `batch31Rehit` `batch31Strike` `batch31Rethrust` `batch31Attack` … |
| [batch32.js](batch32.js) | 287 | 증강 32차 서버 구현(무게 추·돌진 충전·울타리 등) | `install` `batch32Cast` `batch32Strike` `batch32Stitch` `batch32Settle` `batch32Hit` `batch32Kill` `batch32Exec` `batch32Periodic` `batch32Tick` |
| [batch33.js](batch33.js) | 238 | 증강 33차 서버 구현(존 생성·상태 효과 계열) | `install` `batch33Cast` `batch33Hound` `batch33Strike` `batch33TipSlash` `batch33Tri` `batch33Corpse` `batch33Mark` `batch33Thermal` `batch33Brink` `stormMathHit` `batch33Trample` … |
| [batch34.js](batch34.js) | 162 | 증강 34차 서버 구현(해머 던지기·요요, 적을 무기로) | `install` `toyCatch` `dashMarkHit` `dashPathAt` `dashSquadCast` `toyRelease` `toyHold` `toyBump` `toyPeriodic` |
| [batch35.js](batch35.js) | 458 |  | `install` `b35` `b35Cap` `b35Buff` `b35Ext` `b35On` `b35Doll` `b35Ctx` `b35Refund` `batch35CritChance` `batch35CritDamage` `batch35Crit` … |
| [batchAnomaly.js](batchAnomaly.js) | 78 | 황금의 시대·변칙 포식: 황금 개체 소환·처치 누적, 변칙 흡수 효과(화상·둔화·독 구름·그림자 무적·균열 돌격) | `install` `DEVOUR_KINDS` `devourMask` `batchAnomalyHit` `batchAnomalyKill` `batchAnomalyPeriodic` |
| [bestiary.js](bestiary.js) | 3064 | 적 종류별 스탯·행동 패턴 정의와 보스 목록 | `THEME_TUNING` `themeOf` `BANNER_SPAWN_WEIGHT` `BANNER_MAX_ALIVE` `SPECS` `AI` `DASHERS` `SHOOTERS` `TIME_FIELDS` `reacted` `ELITES` `BOSSES` … |
| [bossArenas.js](bossArenas.js) | 64 | 보스별 아레나 경계 프로필과 가장자리 충돌 처리 | `bossArenaProfile` `edgeClearance` `cocoons` |
| [bossElites.js](bossElites.js) | 416 | 정예 적 사양 목록과 정예 AI 핸들러 | `ELITE_SPECS` `createEliteAI` |
| [collisions.js](collisions.js) | 135 | 적 충돌 물리(밀어내기·넉백·돌진 충돌) 월드 | `CollisionWorld` `ENEMY_PUSHBACK` `constructor` `clear` `resolve` `heldSpearHits` |
| [contracts.js](contracts.js) | 27 | 계약판 계약의 전투 효과 수치와 판정(맺음 여부, 강철 갑옷 부여) | `CONTRACT_FX` `hasContract` `anyContract` `addPlate` |
| [cooldownSync.js](cooldownSync.js) | 373 | 서버 스킬·주문·버스트 쿨타임 단일 갱신, 가속 하한선 계산, 거절 동기화·로깅 | `isQwerSkill` `findDef` `skillDurationMs` `skillCooldownMs` `effectiveAccelRate` `computeCooldownGap` `serverCooldownRemaining` `refillChargesFromTimeline` `shaveServerCooldown` `resetServerCooldown` `resetChosenCooldowns` `collectEquippedIds` … |
| [dpsPractice.js](dpsPractice.js) | 146 | 실전 DPS 실험의 사전 증강 선택, 예열·측정 구간, 피해 로그 | `create` `completePick` `start` `update` `canFight` `add` `finish` `snapshot` |
| [enemies.js](enemies.js) | 946 | EnemyArena 본체: 공통 상수·틱 진행, 분리된 모듈 설치 | `EnemyArena` `SERVER_ONLY` `swordHits` `REWIND_MS` `TYPES` `threatScale` `spawnPlan` `BLADE_POWER` `TUNING` `DASH_PHASES` `constructor` `recordPoses` … |
| [enemyCombat.js](enemyCombat.js) | 2294 | EnemyArena 전투 판정: 피해·처치·스킬·주문 | `install` `orbIndex` `BLADE_POWER` |
| [enemyHazardsShots.js](enemyHazardsShots.js) | 782 | EnemyArena 장판·투사체·상태 이상 | `install` `hazardBladeSweep` |
| [enemySnapshot.js](enemySnapshot.js) | 319 | EnemyArena 상태 직렬화와 전송용 스냅샷 | `install` `SERVER_ONLY` `wire` `compactObj` `zoneLook` |
| [enemySpawning.js](enemySpawning.js) | 1175 | EnemyArena 스폰·위협도·조향·웨이브·오브 | `install` `FIELD_FX` `bladeReach` `expectedPveLevel` `threatScale` `enemyXp` `spawnPlan` `pveRegularXpScale` `REGULAR_DAMAGE` `LOBBY_MAX_ENEMIES` `LOBBY_SWORD_HP_RATE` `LEASH_FROM` … |
| [gameplayTransport.js](gameplayTransport.js) | 376 | 서버 소켓과 솔로 Worker가 공유하는 전투 명령 처리 | `attachGameplay` `debugBoss` `runStats` |
| [lab.js](lab.js) | 753 | 도감용 적 시뮬 아레나, 메모·피드백·아이디어 파일 입출력 | `readIconBadges` `writeIconBadge` `ICON_BADGES_FILE` `writeName` `writeDescription` `writeBossPattern` `readCoeffs` `writeCoeff` `writeEnemyStat` `readVariantStats` `writeVariantStat` `readPlayerStats` … |
| [lateBossCombat.js](lateBossCombat.js) | 510 | 후반 보스 공격 패턴과 부위(파츠) 추적 처리 | `createLateBossCombat` `followLateBossPart` `interruptSuture` `onLateBossPartKilled` |
| [playLog.js](playLog.js) | 564 | 런별 플레이 로그 기록과 종료 시 파일 저장 | `PlayLogger` `playLog` `SAMPLE_MS` `LOW_HP` `RECOVERED_HP` `onProgress` `publishProgress` `get` `event` `watchHealth` `closeLow` `sample` … |
| [progression.js](progression.js) | 977 | 주문 시전·스탯 동기화·레벨·증강 제안 진행 로직 | `damage` `damageSync` `sync` `syncSync` `choose` `chooseSync` `chooseRandomDpsBuild` `grantBossChoiceSync` `grantFieldChoiceSync` `reroll` `rerollSync` `chooseSynergyFocusSync` … |
| [rouletteEngine.js](rouletteEngine.js) | 765 | 파멸의 룰렛·블라인드 룰렛·운명의 발판 3종 초월 룰렛 증강 엔진 로직(가변 슬롯, 범퍼카, 중력 붕괴, 광란, 거대 원판 투사체, 보스 빙결) | `rouletteMethods` `buildSlots` `stepRoulettes` `tickRouletteEffects` `bumperCarRam` `bumperCarPop` `resolveDoomRoulette` `executeBlindRoulette` `executeFateFloorRoulette` |
| [runResume.js](runResume.js) | 51 |  | `snapshot` `apply` `applyLog` `RESUME_VERSION` |
| [runtime.js](runtime.js) | 271 | PvE 아레나 관리·틱 루프·공격 처리 런타임 | `pveArenas` `arenaFor` `createPveArena` `removePveArena` `reset` `start` `stop` `tick` `setIo` `handleAttack` `stateForPlayer` `filterStateForPlayer` |
| [skillCasting.js](skillCasting.js) | 1110 | 스킬·주문 시전, 재시전, 시전 시 증강 효과와 포탑 동기화 | `install` `swordSized` `MINI_CROSS_LEN` `BOOMERANG_ECHO_W` `castSkill` `perfectTimed` `copyLast` `applyFx` `giveShield` `giveHeal` `shaveCooldowns` `freeCast` … |
| [skillCombatHooks.js](skillCombatHooks.js) | 1033 | 검 타격·피해·처치 시 증강 훅과 전리품 | `install` `prismBoomerangHit` `bladeHooks` `levelAugments` `recoilSpin` `vacuumPull` `critStreak` `comboMark` `strikeHooks` `attackExtras` `sampleTrail` `huntDamage` … |
| [skillDefense.js](skillDefense.js) | 707 | 받는 피해 처리, 보호막, 탄 반사, 방어형 증강 틱 | `install` `endOfEffects` `bodyBash` `shieldBroke` `rearGuard` `shapeIncoming` `soulShare` `damageTakenAugments` `linkShare` `absorbArea` `releaseArea` `enemyHealed` … |
| [skillEngine.js](skillEngine.js) | 87 | 스킬 엔진 진입점: 공용 상수·헬퍼, 코어 메서드, skill* 보조 모듈 설치 | `install` `SUMMON_POWER` `SK_BLADES` `skillInit` `sk` `skillBase` `evoMult` `icd` `rotationStep` `ctxAt` |
| [skillPeriodicSynergy.js](skillPeriodicSynergy.js) | 765 | 주기 발동 증강, 소환물 배율, 시너지 효과 | `install` `periodicAugments` `batch11Periodic` `batch13Periodic` `batch14Periodic` `batch15Periodic` `batch16Periodic` `summonSizeMult` `summonDamageMult` `summonOf` `summonSpeedMult` `onCritSynergy` … |
| [skillZones.js](skillZones.js) | 1638 | 스킬 장판 생성·갱신·타격, 상태 이상, 밀치기(대형 파일) | `install` `wallBlockRefund` `applySwordWind` `boom` `demoMods` `demoBlast` `zoneAt` `addZone` `addTravelingLine` `rescarCut` `addRenderZone` `decoyDamage` … |
| [skinTraits.js](skinTraits.js) | 110 |  | `install` `skinDamage` `skinSwordLanded` `skinBell` `skinIncoming` `skinTraitState` |
| [soloWorker.js](soloWorker.js) | 64 | 브라우저 Worker 안에서 솔로 PvE 아레나 실행, 끝난 런 요약을 run:end로 전달 | `on` |
| [synergyExtra.js](synergyExtra.js) | 404 | 스택·확률 등 시너지용 보너스 스킬 계산 | `install` `near` `luckChance` `stackStep` `stackCap` `countFullStacks` `buildBonusSkills` |
| [testArena.js](testArena.js) | 14 | 테스트용 EnemyArena: 적 등장 대기를 건너뛰어 소환 즉시 전투 | `EnemyArena` `spawn` |
| [variants.js](variants.js) | 604 | 변칙 개체(변종) 정의와 일반 스폰 대체 롤 | `install` `VARIANTS` `KINDS` `POOL` `BASE_HP` `GIANT` `attackRange` `addFrostTrail` `rollVariant` `forceVariant` `variantXp` `applyVariant` … |

- **테스트**: `augments.test.js`, `bestiary.test.js`, `collisions.test.js`, `cooldownSync.test.js`, `difficulty.test.js`, `enemies.test.js`, `expansion.test.js`, `lab.test.js`, `looks.test.js`, `multiplayer.test.js`, `pause.test.js`, `playLog.test.js`, `realtime.test.js`, `skills.test.js`, `swordSized.test.js`, `teleport.test.js`
