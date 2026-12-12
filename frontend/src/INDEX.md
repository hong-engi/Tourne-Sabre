# frontend/src — 프런트엔드 소스

자동 생성 파일이다. 설명은 `tools/codeindex/descriptions.json`에서 고치고 `node tools/codeindex/build.js`로 다시 만든다.
찾는 법: 아래에서 파일·심볼을 고른 뒤 `grep -n <심볼> <파일> | cut -c1-200`으로 줄을 찾고 그 근처만 읽는다.

`gameRules.js`·`bodyPhysics.js` 등 CommonJS 모듈은 백엔드와 공유한다.

| 파일 | 줄 | 역할 | 주요 심볼 |
|---|---|---|---|
| [AccountPanel.js](AccountPanel.js) | 371 | 로비 Google 로그인, 계정 세션 상태, 게스트 기록 가져오기와 최고 XP 동기화 | `useAccount` `AccountSettingsRow` `AccountPanel` |
| [AchievementToast.js](AchievementToast.js) | 92 | 전투 중 업적 달성 실시간 토스트 알림 | `AchievementToast` |
| [AchievementsModal.js](AchievementsModal.js) | 323 | 로비 업적·보상 모달 UI 및 미수령 배지 버튼 | `requestOpenAchievements` `PixelScrollIcon` `AchievementsDockButton` `AchievementsModal` |
| [App.js](App.js) | 976 | 로비·게임·랩 화면 상태를 묶는 최상위 앱 컴포넌트 | `App` `RunResultSummary` `loadLowSpec` `saveLowSpec` `PixelBook` `PixelReview` `loadControlMode` `getHudDerived` `getBattleControls` `DpsLobby` `shouldShowGrant` `useTutorialCooldown` … |
| [AugmentBuffBar.js](AugmentBuffBar.js) | 124 | 상단 중앙 롤 스타일 증강·시너지 버프바 UI (시계방향 스윕, 남은 초, 스택 배지, 툴팁) | `AugmentBuffBar` `formatTime` `sweepDeg` |
| [AugmentIdeas.js](AugmentIdeas.js) | 268 | Lab 증강 아이디어 탭: 미구현 증강 초안 검토·상태 관리 | `IDEA_STATUS` `filterIdeas` `AugmentIdeas` |
| [AugmentPicker.js](AugmentPicker.js) | 762 | 레벨업 증강 선택 UI와 시너지·보유 증강 표시 | `DURATION_ICON` `PixelGem` `StackSlots` `descriptionWithCurrent` `SynergyBar` `AugmentCard` `OwnedAugments` `AugmentPicker` |
| [ChargePips.js](ChargePips.js) | 14 | 충전형 스킬의 충전 칸 픽셀 표시 | `ChargePips` |
| [CodexLab.js](CodexLab.js) | 1013 | Lab 스킬·주문·증강 도감 탭과 피드백 편집 | `isComposingKey` `commitThen` `filterItems` `DescriptionEditor` `CoeffEditor` `CodexArena` `CodexLab` |
| [CoinShower.js](CoinShower.js) | 140 | 로비 보유 코인 표시와 비밀 코드 재화가 쏟아지는 공용 연출 | `playRewardShower` `showClaimedRewardShower` `playCoinShower` `CoinIcon` `CoinCounter` `CoinShower` |
| [ContractBoard.js](ContractBoard.js) | 285 | 로비 계약판 픽셀 UI: 왼쪽 계약 목록(봉인 시 숨김)과 육각 인장 여섯 개가 원을 이루는 서약진(서약 시 육망성 연결, 가운데 보상 배율 핵) | `ContractBoard` `tierName` `styleOf` `pctOf` `ContractGlyph` `PixelLock` `hexVars` `boardLines` `boardRings` |
| [ContractSigil.js](ContractSigil.js) | 590 | 계약판 장식 픽셀 캔버스: 룬 문자 고리·메달, 네 모서리 별·호 액자, 봉인 상태의 회색 사슬 | `PixelRuneCircle` `PixelSealChains` `PixelCornerFrame` `SIGIL_STAGE` |
| [ControlsTutorial.js](ControlsTutorial.js) | 252 | 실전 튜토리얼의 단계 판정·안내와 완료 여부 저장 | `tutorialSeen` `markTutorialSeen` `TutorialSpeech` `AbilityPreviewTutorial` `getTutorialStep` `TutorialContinueButton` `TutorialComplete` `ControlsTutorial` |
| [CurrencyExchange.js](CurrencyExchange.js) | 287 | 로비 재화 교환소 독립 창(CurrencyExchangeModal 포함) 2슬롯 픽셀 UI(주인 캐릭터 말풍선 대사 포함): 결정·인장·정수·코인 간 2:1 비율 교환 | `CurrencyExchange` `CurrencyExchangeModal` `CurrencyIcon` |
| [DebugConsole.js](DebugConsole.js) | 53 | 로컬 개발용 디버그 콘솔(보스 레벨 점프 등) | `DEBUG_CONSOLE_ENABLED` `DEBUG_CONSOLE_CODE` `DebugConsole` |
| [DescriptionText.js](DescriptionText.js) | 409 | 설명 문구 속 아이콘 토큰 렌더링과 아이콘 목록 | `DESCRIPTION_ICONS` `pathCells` `cellsPath` `badgedShape` `statColorStyle` `IconSvg` `DescIcon` `plainDescription` `hasDescriptionDetails` `extractDescriptionIcons` `installDescTip` `DescriptionText` … |
| [DpsPractice.js](DpsPractice.js) | 160 | 실전 DPS 실험의 설정·준비·측정 화면과 JSON 로그 저장 | `saveDpsLog` `DpsPracticeLobby` `DpsReady` `DpsHud` |
| [EffectComparison.js](EffectComparison.js) | 171 | Lab 통합 냉기 경로와 잿불 꽃 픽셀 시안의 전후 비교 화면 | `EffectComparison` `seek` `select` `togglePlaying` |
| [EnemyLab.js](EnemyLab.js) | 660 | Lab 몬스터 도감 그리드와 전체화면 전투 시험장 | `noteKeyOf` `SECTIONS` `sectionFromUrl` `labGroup` `filterTypes` `IdeaMemo` `EnemyLab` |
| [GrantNotice.js](GrantNotice.js) | 62 | 증강으로 얻은 증강(도박사·미스터리 티켓 등)을 카드로 보여 주는 획득 알림 패널 | `GrantNotice` |
| [IconLab.js](IconLab.js) | 270 | Lab 아이콘 탭: 설명 아이콘 배지 픽셀 편집기 | `cellsToLayers` `IconLab` `badgeCells` `lineCells` `defaultColor` `StatSample` |
| [LabControls.js](LabControls.js) | 102 | Lab 공용 아이콘·버튼·이름 편집·토글 컨트롤 | `LabIcon` `LabIconButton` `LabNameEditor` `LabToggle` `LabSearch` `LabNavigation` |
| [LabStage.js](LabStage.js) | 238 | Lab 실전 전투장: 로컬 조작과 서버 시뮬 연결 | `POLL_MS` `INTERP_DELAY` `LAB_SESSION` `makeLabPlayer` `showLabHit` `LabPortrait` `LabEffectPreview` `LabStage` `LabFold` |
| [Loadout.js](Loadout.js) | 108 | 스킬·주문 장착 구성과 자동 시전 설정 저장 | `DEFAULT_LOADOUT` `DEFAULT_AUTOCAST` `loadLoadout` `saveLoadout` `loadAutoCast` `saveAutoCast` `swapInto` `defAt` `Loadout` |
| [MetaTreeModal.js](MetaTreeModal.js) | 1669 | 로비 영구 성장(성흔) 픽셀 모달 UI 및 결정 카운터 | `PixelShardIcon` `PixelSealIcon` `PixelEssenceIcon` `PixelTreeIcon` `PixelContractsIcon` `PixelSkinsIcon` `ShardCounter` `requestOpenMetaTree` `consumePendingMetaTree` `MetaTreeDockButton` `MetaContractsDockButton` `MetaSkinsDockButton` … |
| [MetaTreeTutorial.js](MetaTreeTutorial.js) | 58 | 성흔 첫 진입 튜토리얼(쉬움 모드 개방 별 안내)과 완료 여부 저장 | `META_TUTORIAL_NODE` `useMetaTreeTutorial` `MetaTreeTutorial` |
| [Minimap.js](Minimap.js) | 129 | 우상단 미니맵 픽셀 캔버스 그리기 | `minimapPoint` `drawMinimap` `Minimap` |
| [PauseMemo.js](PauseMemo.js) | 155 | 플레이테스트 메모 입력(텍스트, 보유 증강 선택) | `isMemoShortcut` `PauseMemo` `StandaloneMemoHost` |
| [PauseMenu.js](PauseMenu.js) | 161 | 일시정지 메뉴(재개·종료 확인·보유 증강 표시) | `pauseStatLines` `PauseMenu` `QuitControl` `StatsTab` `SkillsTab` |
| [PixelCloseIcon.js](PixelCloseIcon.js) | 15 | 창 닫기용 픽셀 X 아이콘(업적·성흔 창 공용) | `PixelCloseIcon` |
| [PixelConstellation.js](PixelConstellation.js) | 529 | 성흔·계약판 픽셀 연결선 캔버스(PixelLinks, 입장 시 선 이어 그리기)와 픽셀 원형·육각 노드(PixelDisc, PixelHex) | `PixelLinks` `PixelHex` `PixelDisc` |
| [PixelNightSky.js](PixelNightSky.js) | 391 | 성흔 창 배경 픽셀 밤하늘 캔버스(세 성운·은하수·깜빡이는 별·유성·하늘 회전·성운 흐름) | `PixelNightSky` `pole` `rng` `hash` `valueNoise` `cloud` `milkyWay` `auroraColor` `paintAurora` `nebulaeFor` `paintSky` `makeStars` … |
| [PlayerLab.js](PlayerLab.js) | 202 | Lab 플레이어 탭: 플레이어 능력치·장비 시험 | `PlayerLab` `PlayerStatEditor` |
| [ReviewModal.js](ReviewModal.js) | 110 | 로비 리뷰 작성 모달(분류·본문·코인 지급) | `ReviewModal` `runSummary` |
| [RevivePrompt.js](RevivePrompt.js) | 42 | 쓰러졌을 때 코인 부활 선택 창 | `RevivePrompt` |
| [RunResults.js](RunResults.js) | 680 |  | `EnemyPortrait` `RunResults` `clock` `runKey` `seenKey` `markSeen` `findAugment` `closeCallCount` `computeRunTitle` `sourceView` `barRows` `CountUp` … |
| [Scoreboard.js](Scoreboard.js) | 107 | 로비 점수판(보드별 최고 기록 표시) | `PixelLeaderboard` `formatDuration` `Scoreboard` |
| [SettingsMenu.js](SettingsMenu.js) | 627 | 설정 메뉴: 난이도·조작 방식·자동 시전 설정 | `DIFFICULTY_LABELS` `DifficultySelector` `SettingsButton` `AccountResetRow` `LowSpecToggle` `SpellAutoToggle` `TouchMoveSelector` `ModeRecommendation` `SettingsMenu` |
| [SkillBar.js](SkillBar.js) | 138 | 데스크톱 스킬·주문 바와 보너스 스킬 바 표시 | `slotView` `SkillLockBadge` `BonusSkillBar` `SkillBar` |
| [SkillIcon.js](SkillIcon.js) | 99 | 스킬 아이콘 표시(아이콘 id와 키 조합) | `SkillIcon` |
| [SkillStars.js](SkillStars.js) | 34 | 스킬 강화 단계를 보석·별 픽셀로 표시 | `SKILL_GEM_SLOTS` `UpgradeGems` `skillMastered` `SkillStars` |
| [SkillTooltip.js](SkillTooltip.js) | 39 | 스킬 툴팁 본문과 픽셀 시계 아이콘 | `PixelClock` `SkillTooltip` |
| [SkinCarousel.js](SkinCarousel.js) | 715 | 로비 스킨 탭 픽셀 캐러셀(테마색 무대·파티클, 넘겨보기·잠금 연출·장착/구매) | `SKIN_THEMES` `skinTheme` `SkinCarousel` |
| [SkinParticles.js](SkinParticles.js) | 224 | 로비 스킨 캐러셀 무대의 앰비언트 픽셀 파티클 캔버스(먼지·꽃잎·별·프리즘·불씨) | `rand` `spawn` `SkinParticles` |
| [SynergyLab.js](SynergyLab.js) | 182 | Lab 시너지 탭: 시너지별 단계 효과·포함 증강·라이브 훈련장 관찰 | `SynergyLab` `defaultPicked` `buildPreset` |
| [ThreatHud.js](ThreatHud.js) | 120 | 위협도 HUD와 보스 등장 카운트다운 표시 | `ThreatHud` |
| [TouchControls.js](TouchControls.js) | 387 | 모바일 가상 조이스틱·터치 스킬 패드 | `TOUCH_MOVE_KEY` `loadTouchMoveMode` `useDetectedTouch` `computeJoystickVector` `TouchJoystick` `TouchFollow` `sortByAutoCast` `TouchControls` |
| [VersionHistory.js](VersionHistory.js) | 29 | 로비 우하단의 버전 번호와 제작자 표기를 포함한 버전 기록 대화상자 | `VersionHistory` |
| [accountReset.js](accountReset.js) | 39 | 계정 초기화: 서버 진행 삭제 요청과 로컬 진행 키 제거 | `resetAccountProgress` `clearLocalProgress` |
| [achievements.js](achievements.js) | 2342 | 업적 56종·칭호 14종·배지 7종 정의와 판정·수령·병합(공유 모듈) | `ACHIEVEMENT_CATEGORIES` `ACHIEVEMENT_TIERS` `ACHIEVEMENTS` `ACHIEVEMENT_MAP` `ACHIEVEMENT_TITLES` `ACHIEVEMENT_TITLE_MAP` `ACHIEVEMENT_BADGES` `ACHIEVEMENT_BADGE_MAP` `emptyAchievementState` `normalizeAchievementState` `migrateLegacyFirstKills` `applyRunCountersToLifetime` … |
| [almighty.js](almighty.js) | 56 | 메인 화면 almighty 입력으로 켜는 무한 재화 모드 플래그·표시 | `ALMIGHTY_AMOUNT` `ALMIGHTY_WORD` `isAlmighty` `setAlmighty` `toggleAlmighty` `formatAmount` `createCodeTracker` |
| [apiConfig.js](apiConfig.js) | 23 | 백엔드 API origin 자동 결정(개발 포트 분기) | `getServerOrigin` `API_ORIGIN` |
| [arenaArt.js](arenaArt.js) | 321 | 보스 아레나 바닥·벽 색과 아레나 그리기 | `drawBossArena` `outline` `path` `oval` `pavers` `bellSquare` `forgeDeck` `roots` `gateHall` `operaStage` `stormAltar` `reef` … |
| [arenaGeometry.js](arenaGeometry.js) | 314 | 아레나 다각형 경계·충돌·반경 계산(공유 모듈) | `arenaRadiusAt` `getArenaVertices` `arenaExtents` `firstCircleHit` `clampArenaPoint` `limitArenaVelocity` `stageArena` `ENEMY_BODY_SCALE` `enemyBodyScale` `enemyHurtbox` `playerHurtbox` `ellipsesTouch` … |
| [augmentGroups.js](augmentGroups.js) | 191 | Lab 증강 탭의 개념 분류와 카드 정렬 규칙 | `CONCEPTS` `TAGS` `UPGRADES` `SORTS` `conceptsOf` `groupAugments` `relatedAugments` |
| [augmentIcon.js](augmentIcon.js) | 201 | 증강 등급·아이콘 이미지 매핑과 증강 HUD | `augmentIconSrc` `TierIcon` `AugmentIcon` `AugmentHud` |
| [augmentProgress.js](augmentProgress.js) | 164 | 증강 진행 수치를 플레이어 표시 문구로 변환 | `percent` `formatSeconds` `buffById` `mergeAugmentStatus` `augmentProgress` |
| [bladeHitFx.js](bladeHitFx.js) | 111 | 검이 적에게 닿는 순간의 섬광: 검별 색·종루의 검 파문·노란 치명타 | `drawBladeHitFlash` `slash` `crescent` `shards` `crack` `shield` |
| [blastFx.js](blastFx.js) | 671 | 폭탄병·유성·치명·룰렛·증강 폭발의 화면 해상도 벡터·파티클 렌더러 | `blastDurationMs` `drawBlastFx` `clamp` `easeOutCubic` `easeOutQuad` `hash` `drawRadialGlow` `drawJaggedBurst` `drawStarburst` `drawSparks` `drawShards` `drawPlumes` … |
| [bodyPhysics.js](bodyPhysics.js) | 257 | 원형 몸체 물리·접촉 밀어내기 예측(공유 모듈) | `WORLD_LIMIT` `inverseMass` `separateBodies` `predictPlayer` `contactKnockback` `isRushing` `isDashing` `hasIntangibleBody` |
| [buffBarState.js](buffBarState.js) | 353 | 서버 augmentBuffs 보간·클라이언트 로컬 상태·시너지 보너스 11종을 버프바 배열로 병합 | `buildBuffBar` `normalizeState` |
| [buildFlags.js](buildFlags.js) | 4 | 개발 전용 기능 노출 여부 플래그(프로덕션 제외) | `FEEDBACK_ENABLED` |
| [canvas.js](canvas.js) | 820 | 게임 캔버스 루프와 외부에서 호출하는 조작 함수 | `holdIntro` `releaseIntro` `quitRun` `reviveCost` `reviveRun` `declineRevive` `setAutoCast` `setJoystickMove` `clearRunResume` `pendingRunResume` `saveRunForResume` `resumeRun` … |
| [cheatCodes.js](cheatCodes.js) | 44 | 설정 메뉴 코드 입력(almighty·all10x·allunlock·unlockskin·givememoney) 처리 | `redeemCode` |
| [codexCatalog.js](codexCatalog.js) | 135 | Lab 도감·피드백용 스킬·주문·증강 카탈로그(공유) | `ORIGINAL` `TIER_NAMES` `abilityTiming` `catalog` |
| [codexPreview.js](codexPreview.js) | 276 | 도감 카드의 루프 이펙트 미리보기 캔버스 그리기 | `warnMissingLook` `timeline` `moveAt` `ghostPathAt` `drawGhostPath` `anchorPos` `drawSword` `drawWallAugment` `drawAux` `draw` |
| [codexScenario.js](codexScenario.js) | 216 | 도감 훈련장 상황 설정(체력·적·보스 등) | `SKILL_CODES` `SPELL_CODES` `SITUATIONS` `scenarioFor` |
| [coins.js](coins.js) | 179 | 코인 지갑(게스트 localStorage, 로그인 시 계정 동기화)·기기 ID와 변경 구독 | `getCoins` `addCoins` `spendCoins` `subscribeCoins` `getDeviceId` `bindCoinAccount` `flushCoins` `startRunCoinTally` `takeRunCoinTally` |
| [debuffFx.js](debuffFx.js) | 475 | 상태이상(화상·둔화 등) 이펙트 그리기 | `dotHealthBands` `drawBodyFlames` `drawGroundStatus` `drawDebuffEffects` |
| [defenseFx.js](defenseFx.js) | 84 | 방어 스킬 발동·보호막 흡수 계산과 그리기 | `absorbLabDamage` `defenseState` `drawDefenseFx` |
| [drawActors.js](drawActors.js) | 1649 | 플레이어·검·추가 검·기사 포즈·사망과 부활 연출 그리기 | `drawLootWeaponItem` `DEATH_ANIM_MS` `drawReviveIris` `drawChronoField` `drawGravityField` `trailed` `SKINNED_CUT_LOOKS` `activeSabreSpriteKey` `paintSabre` `paintExtendedSabre` `drawPlayerBladeBounds` `drawSpectralKnight` … |
| [drawEffects.js](drawEffects.js) | 1365 | 바닥·상자·보스 체력바·타격과 처치 피드백 그리기 | `KILL_ORB_HEIGHT` `ORB_ART` `ORB_HEIGHT` `drawAugmentGem` `crystal` `floor` `bossEncounterId` `drawBossIntro` `finePointer` `drawGoldenPointers` `bossBar` `drawPickupPointers` … |
| [drawEnemies.js](drawEnemies.js) | 1317 | 적 몸체·표식·가면과 분열 연출, 스킬 구역 그리기 | `drawSkillZones` `drawEnemy` `drawEnemyTethers` |
| [drawHazards.js](drawHazards.js) | 1539 | 장판·전조·서리와 화염 자국·보스 공격 그리기 | `BOMB_RADIUS` `arrowPath` `hazardShape` `HAZARD_IMPACT_START` `drawResonanceRipple` `drawHazards` `paintPixelEffect` |
| [drawSprites.js](drawSprites.js) | 803 | 스프라이트 캐시, 공유 그리기 상태(drawState), 체력바 공통 함수 | `resetEffects` `resumeEffects` `addEffect` `drawNativeEffectSampleSprite` `loadEffectSampleSprites` `arenaZoom` `sprites` `enemySprites` `getPreparedSprite` `sprite` `spriteSilhouette` `NEON_PAD` … |
| [drawVariants.js](drawVariants.js) | 895 | 변칙 개체 이펙트, 적 무기·시트 포즈, 투사체 그리기 | `shotTint` `paintEnemyWeapon` `strokeEnemyBladeBounds` `drawOrbitBladeBounds` `paintSaintSword` `paintSpinnerSword` `SPINNER_BLADE` `paintOrb` `HAZARD_TINT` `ELEMENT_TINT` `drawPoisonBubble` `drawShotVariantFx` … |
| [effectAnimation.js](effectAnimation.js) | 18 | 이펙트 스프라이트 프레임 타이밍 계산 | `effectFrame` |
| [effectArt.js](effectArt.js) | 818 | 전투·스킬 이펙트 이미지 경로 매핑 | `effectArt` |
| [effectSamples.js](effectSamples.js) | 97 | Lab 냉기 경로 예제와 잿불 꽃 픽셀 시안 렌더링 | `EFFECT_SAMPLE_SIZE` `EFFECT_SAMPLE_ART` `EFFECT_SAMPLE_GROUPS` `EFFECT_SAMPLES` `drawUpdatedEffectSample` |
| [enemyArt.js](enemyArt.js) | 173 | 적 스프라이트 생성(코드 그린 마스크 포함) | `NEW_ENEMY_ART` `createEnemySprite` `blob` `grid` `ellipse` `rect` `px` `line` `outline` `proceduralSprite` |
| [enemyMotion.js](enemyMotion.js) | 996 | 적 상태별 몸 프레임 선택·반동/눌림 동작·이동 먼지·발사 섬광 | `sheetKey` `frameFor` `clockhandSwingIndex` `bodyMotion` `applyBodyMotion` `trackEnemyMotion` `drawEnemyMotionFx` `phaseAge` `walkSpeed` `isWalking` `walkHeading` `WALK` |
| [enemyNames.js](enemyNames.js) | 132 | 적 한글 이름·요약·변종·보스 패턴 목록 | `ENEMY_NAMES` `ENEMY_SUMMARY` `VARIANTS` `BOSS_PATTERNS` |
| [enemySheetArt.js](enemySheetArt.js) | 461 | 적 스프라이트 시트 이미지 경로 매핑 | `enemySheetArt` |
| [enemyThemes.js](enemyThemes.js) | 28 | Lab 몬스터 탭의 보스 중심 테마 묶음 | `ENEMY_THEMES` `themeOf` `themeTitle` `groupEnemies` |
| [enemyWeaponArt.js](enemyWeaponArt.js) | 64 | 적 무기 이미지와 색조 매핑 | `enemyWeaponArt` |
| [enemyWeaponBounds.json](enemyWeaponBounds.json) | 11 | 적 무기 스프라이트 충돌·영역 사각형 데이터 |  |
| [enemyWeaponGeometry.js](enemyWeaponGeometry.js) | 159 | 적 무기 칼날 위치·충돌 기하(공유 모듈) | `CLOCKHAND` `SWING_SNAP` `swingEase` `swingSpeed` `swingsWeapon` `sweepShare` `BLADEDANCER_SWORD_LENGTH` `weaponSpriteWidth` `localBladeRects` `orbitalBladePose` `bladeHazardType` `hazardBladePose` … |
| [frameUpdater.js](frameUpdater.js) | 642 | 매 프레임 플레이어 상태 갱신·경험치·증강 메뉴 처리 | `LEVEL_UP_MENU_DELAY` `NOVA_MENU_DELAY` `gainXp` `tutorialLessonReady` `TUTORIAL_CONFIRM_DELAY_MS` `holdTutorialMessage` `holdTutorialPhase` `updateAugmentMenu` `hitEffect` `showHeal` `holdInBossRing` `frameUpdate` |
| [gameRules.js](gameRules.js) | 1660 | 진행·증강·스킬 규칙의 공유 원본(서버와 공용) | `LOOT_WEAPON` `LOOT_WEAPON_SIZE` `lootWeaponOf` `lootBladeKind` `META` `ORIGIN_BLESSINGS` `rollOriginBlessings` `isOriginAttackSkill` `FAN_SPREAD_BLADE` `prismBoomerangColors` `PLAYER_BASE` `holdBreathLength` … |
| [ghostTrailFx.js](ghostTrailFx.js) | 143 | 검 궤적 잔상 이펙트 캔버스 그리기 | `curve` `draw` |
| [hazardAnimation.js](hazardAnimation.js) | 20 | 장판 위험 지대 프레임 선택 계산 | `HAZARD_FRAME_COUNTS` `hazardFrame` |
| [hazardGeometry.js](hazardGeometry.js) | 125 | 위험 지대 판정·힘 계산(브라우저·서버 공유) | `angleDiff` `ringRadius` `circleRadius` `hazardTouches` `hazardTouchesBox` `hazardForces` `dashPathHitbox` `dashPathTouches` |
| [iconBadges.json](iconBadges.json) | 205 | 설명 아이콘 배지 레이어 픽셀 데이터 |  |
| [index.js](index.js) | 31 | React 진입점: 일반 게임 또는 Lab 화면 선택 |  |
| [input.js](input.js) | 27 | 키보드 입력 바인딩과 게임·Lab 키 목록 | `LAB_CODES` `bindGameInput` |
| [introLens.js](introLens.js) | 101 | 런 시작 시 아레나 픽셀을 어안 렌즈로 휘었다 펴는 WebGL 오버레이 | `createIntroLens` `compile` |
| [knockPrediction.js](knockPrediction.js) | 81 | 적 접촉 넉백의 클라이언트 즉시 예측과 서버 보정 | `predictContactKnocks` `reconcileServerKnocks` `clearKnockPrediction` |
| [levelUpEffect.js](levelUpEffect.js) | 75 | 레벨업 오라 링 이펙트 그리기 | `LEVEL_UP_DURATION` `drawLevelUpAura` `ring` |
| [lobbyBot.js](lobbyBot.js) | 101 | 로비 배경 영웅의 자동 조종(이동 방향만 결정: 적 선회·포위 회피·경험치 조각 줍기·로비 카드 피하기). 전투는 실제 Worker 엔진과 frameUpdate가 처리 | `lobbyStartPoint` `lobbyBotMove` `LOBBY_EDGE_PAD` `LOBBY_PANEL_PAD` `holdLobbyHero` |
| [localUnlockMode.js](localUnlockMode.js) | 21 | 루프백 주소의 전체 해금 모드 전환과 로컬 저장 키 분리 | `LOCAL_UNLOCK_WORD` `canUseLocalUnlockMode` `localUnlockMode` `toggleLocalUnlockMode` `localUnlockStorageKey` |
| [map.js](map.js) | 489 | 전투 엔진 명령 전송과 적·투사체 스냅샷 병합 | `compactPlayerSync` `isSwordsaintWave` `mergeShots` `shotAt` `map` `MapState` `constructor` `serverNow` `reset` `setActivePlayer` `applyItemList` `applyItemPatch` … |
| [mapdraw.js](mapdraw.js) | 678 | 게임 월드 전체 그리기 메인 렌더러 | `draw` `drawEffectSample` `drawLabScene` `drawLabPortrait` `resetEffects` `resumeEffects` `addEffect` `drawNativeEffectSampleSprite` `loadEffectSampleSprites` `DEATH_ANIM_MS` `drawReviveIris` `arenaZoom` |
| [metaArt.js](metaArt.js) | 207 | 성흔·계약·스킨 픽셀 아이콘·성운 엠블럼·노드 프레임 에셋 매핑 | `META_ICONS` `META_CONTRACT_ICONS` `META_BRANCH_EMBLEMS` `META_NEBULA_SPIRALS` `META_NODE_FRAMES` `META_NODE_ICONS` |
| [metaStore.js](metaStore.js) | 755 | 에메랄드 결정 지갑 및 스킬트리 상태 저장·계정 동기화 | `getWallet` `getShards` `addShards` `addCurrencies` `unlockByCode` `getMetaState` `upgradeMetaNode` `respecMetaTree` `toggleMetaUnlock` `toggleContract` `clearContracts` `buySkin` … |
| [metaTree.js](metaTree.js) | 777 | 성흔·계약·검 스킨 정의와 해금·컴파일(공유 모듈) | `SHARD_DIFFICULTY_MULT` `DIFFICULTY_DROPS` `FIRST_KILL_BOSSES` `FIRST_KILL_BOUNTY_UNIFIED` `DEFAULT_UNLOCKED_DIFFICULTIES` `DEFAULT_UNLOCKED_BOSS_SETS` `DEFAULT_UNLOCKED_SKILLS` `DEFAULT_UNLOCKED_SPELLS` `META_BRANCHES` `META_NODES` `allNodesMaxed` `heartProgress` … |
| [motion.js](motion.js) | 131 | 서버 스냅샷 보간 버퍼와 지터 적응 처리 | `MotionBuffer` `constructor` `clear` `push` `adapt` `currentDelay` `timeline` `bracket` `stampAt` `sample` |
| [object.js](object.js) | 244 | 클라이언트 플레이어·아이템 객체 정의 | `Player` `Pos` `Item` |
| [personalBest.js](personalBest.js) | 35 | 난이도별 개인 최고 XP 기록의 브라우저 저장과 조회 | `readPersonalBestRun` `readPersonalBest` `savePersonalBest` |
| [playerWeaponBounds.json](playerWeaponBounds.json) | 15 | 플레이어 무기 스프라이트 충돌 사각형 데이터 |  |
| [playerWeaponGeometry.js](playerWeaponGeometry.js) | 151 | 플레이어 무기 위치·충돌 기하(공유 모듈) | `mainWeaponType` `playerWeaponType` `playerWeaponFrame` `sabreSlices` `sabreHeightForBladeScale` `preparePlayerWeapon` `preparePlayerAttackWeapon` `playerWeaponTouches` `playerWeaponContact` |
| [popupMotion.js](popupMotion.js) | 31 |  | `POPUP_OPEN_EASING` `POPUP_CLOSE_EASING` `cardRevealFrames` `cardCollapseFrames` |
| [reportWebVitals.js](reportWebVitals.js) | 14 | CRA 기본 웹 성능 지표 보고 유틸 |  |
| [reverseAfterimage.js](reverseAfterimage.js) | 74 | 역회전 검 잔상 이펙트 그리기(캔버스 전용) | `pose` `draw` `silhouette` `DURATION` |
| [rouletteOverlay.js](rouletteOverlay.js) | 532 | 파멸의 룰렛(일시정지 중앙)·블라인드 룰렛(거대 반투명·파쇄)·운명의 발판(기사 발밑) 룰렛 UI 및 광선·배너 캔버스 렌더러 | `resetRouletteUi` `isDoomRoulettePaused` `startDoomRoulette` `brakeDoomRoulette` `onDoomRouletteResult` `startBlindRoulette` `onBlindRouletteResult` `startFateFloorRoulette` `onFateFloorResult` `drawFateFloorWorld` `drawRouletteOverlays` |
| [setupProxy.js](setupProxy.js) | 14 | 개발 서버의 /api 요청을 백엔드로 프록시 |  |
| [setupTests.js](setupTests.js) | 6 | Jest 테스트 환경 설정(jest-dom 로드) |  |
| [shieldFx.js](shieldFx.js) | 104 | 보호막 버블과 깨지는 이펙트 그리기 | `shieldRotation` `drawShieldBubble` `drawShieldShatter` |
| [skillBook.js](skillBook.js) | 850 | 확장 스킬·주문·증강 데이터(서버와 공유) | `NEW_SKILLS` `NEW_SPELLS` `NEW_AUGMENTS` `EXCLUSIVE` `COMBOS` `COMMONS` `MOVED` `TRANSCENDENT` `CODES` `specFor` `CROSS_SCAR_SWING` `crossScarDuration` … |
| [skillCasts.js](skillCasts.js) | 668 | 확장 스킬 클라이언트 동작·쿨다운 표시 | `setWorld` `moveLocked` `bookState` `nearestEnemy` `liveEnemies` `liveWalls` `enemyById` `nearestGap` `castBook` `castClassic` `startDash` `aimNearest` … |
| [skillIconOutline.js](skillIconOutline.js) | 81 | Fixer 스프라이트 아이콘 외곽선 정리 | `OUTLINE_COLOR` `normalizeIconOutline` `prepareIcon` |
| [skillZoneFx.js](skillZoneFx.js) | 3391 | 스킬 장판·구역 이펙트 캔버스 그리기 | `def` `timing` `arc` `line` `capsulePath` `sword` `flames` `crescentRibbon` `fallbackGhost` `drawEchoCaster` `lineFrame` `coneFrame` … |
| [skills.js](skills.js) | 1940 | 스킬·주문 입력 슬롯과 클라이언트 시전 처리 | `SLOTS` `SKILL_KEYS` `SPELL_KEYS` `disarmedSkillOf` `SKILL_CODE` `skillCode` `isSkillCode` `Q_SPIN_MS` `CLONE_MS` `BLADE_GAP` `bladeOrbit` `BASE_SWORD_W` … |
| [skinTraitFx.js](skinTraitFx.js) | 296 |  | `paintBellGauge` `drawSkinBody` `paintSkinTrail` `drawSlamMark` `drawSkinKill` `bell` `crown` `moon` `kaleido` `lava` `crest` `skin_swordsaint_blade` … |
| [skinTraits.js](skinTraits.js) | 27 |  | `SKIN_TRAIT_VALS` `astralPhase` |
| [soloTransport.js](soloTransport.js) | 121 | 브라우저 Worker 전투 명령 및 응답 연결, 끝난 런을 스코어보드에 제출 | `SoloTransport` `soloTransport` `constructor` `on` `off` `receive` `dispatch` `fail` `emit` |
| [storageMigration.js](storageMigration.js) | 31 | 옛 이름(tourne-sabre) 로컬 저장 키를 arcblade 키로 한 번 옮기기 | `migrateLegacyStorage` |
| [sword.png](sword.png) | 34 | 플레이어 검 기본 이미지 에셋 |  |
| [swordSkinArt.js](swordSkinArt.js) | 165 | 검 스킨 스프라이트·전투 연출과 종루의 검 전용 기사 스프라이트 | `SWORDSAINT_SKIN` `swordsaintKnightArt` `armorKnightArt` `swordSkinArt` `swordSkinEffects` |
| [synergies.js](synergies.js) | 910 | 시너지(세트 효과) 정의와 계산(공유 모듈) | `SYNERGIES` `SYNERGY_MAP` `SYNERGY_TAGS` `synergiesOf` `synergyCounts` `synergyTier` `activeSynergies` `synergyOfferWeight` `weightForCount` |
| [synergyArt.js](synergyArt.js) | 46 | 시너지 아이콘 이미지 매핑과 표시 | `SynergyIcon` |
| [terrainArt.js](terrainArt.js) | 122 | 보스 테마 필드와 아레나 바닥 타일 그리기 | `drawFieldTerrain` `drawArenaTerrain` `imageFor` `hashCell` `drawCell` `arenaAccent` |
| [textbox.js](textbox.js) | 320 | 닉네임 입력창과 하드 모드 설정 저장 | `loadDifficulty` `saveDifficulty` `loadNickname` `saveNickname` `Textbox` |
| [updates.js](updates.js) | 64 | 새 빌드 감지 후 런 종료 시점 페이지 새로고침 | `newerBuildAvailable` `reloadIfUpdated` `showUpdateBadge` `takeSavedRun` |
| [useBlankTapEscape.js](useBlankTapEscape.js) | 24 |  | `useBlankTapEscape` |
| [variantArt.js](variantArt.js) | 14 | 변칙 개체 아이콘 이미지 매핑 | `variantIconUrls` |
| [version.js](version.js) | 214 | 마크다운에서 생성한 현재 게임 버전과 출시별 변경 기록 | `RELEASES` `GAME_VERSION` |
| [xpPickups.js](xpPickups.js) | 18 | 경험치 조각·보석 픽업 등급과 이미지 선택 | `XP_CLUSTER_ALT` `XP_PICKUPS` `getXpPickup` |

- **스타일**: `App.css`, `EffectComparison.css`, `EnemyLab.css`, `IconLab.css`, `achievements.css`, `augment-picker.css`, `coins.css`, `currency-exchange.css`, `debug-console.css`, `grant-notice.css`, `index.css`, `meta-tree.css`, `pixel-ui.css`, `popup-motion.css`, `run-results.css`, `skin-carousel.css`
- **테스트**: `App.test.js`, `AugmentPicker.test.js`, `CodexLab.test.js`, `ControlsTutorial.test.js`, `EnemyLab.test.js`, `Loadout.test.js`, `PauseMemo.test.js`, `SkillBar.test.js`, `TouchControls.test.js`, `bodyPhysics.test.js`, `bossRing.test.js`, `defenseFx.test.js`, `hazardGeometry.test.js`, `input.test.js`, `knockPrediction.test.js`, `levelUpMenu.test.js`, `mapSync.test.js`, `motion.test.js`, `object.test.js`, `physicsLedger.test.js`, `progression.test.js`, `shared-modules.test.js`, `shots.test.js`, `skillZoneFx.test.js`, `skills.test.js`, `soloTransport.test.js`, `updates.test.js`
- **assets/** (1331개): 픽셀 아트 스프라이트·이펙트·아이콘 이미지(가공은 docs/IMAGE_PROCESSING_WORKFLOW.md)
- **fonts/** (4개): Galmuri 픽셀 폰트와 라이선스
