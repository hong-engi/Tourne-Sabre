// How the Lab's 증강 tab orders its cards. This is review-only classification,
// so it stays out of the shared game rules.
const CONCEPTS=[
  ['crit','치명타'],['damage','피해 강화·처형'],['reach','검 길이'],['spin','검 회전'],
  ['blades','추가 검·분신·구슬'],['skill','스킬 위력·재발동'],['cast','재사용 대기·스킬 순환'],
  ['move','이동·돌진'],['auto','자동 공격·장판'],['blast','폭발·연쇄 피해'],
  ['status','화상·출혈'],['control','밀치기·둔화·기절·끌어당김'],['heal','회복·부활'],
  ['guard','보호막·피해 감소'],['projectile','투사체 대응'],['growth','경험치'],
];

// The first concept decides where a card is listed.
const TAGS={
  crit:'critEdge keenEye heavyCrit critTip critThrust critHeal critChain critExecute critShock critBurst critLord weakSpot critConversion decisiveHit criticalOpening bleedingEdge critHarvest bloodPrice relentless overCrit critStreak steadyDeal critBlessing superCrit critLotto critJackpot critInversion shadowTwinBlade jackpotOverdrive persistentAim eraOfCross tipMastery reverseCrit',
  damage:'turretBond pierce tip riposte firstBeat glassCannon berserk debt guillotine brink healToHarm tipWatch balance beatWalk warBanner heavySwing closeCombat deathSentence battleRhythm wallCitadel halfSwing straightLunge voidSlash handleStrike maceTip twinTip dualTip firstMeet revengeBlade gamblerSword exposeWeakness chargeBreaker quantumStrike battleHunger isolation segmentCut cloneSight chargeSnipe stackBlast sustainedFire counterWindow chaosAmp luckySeven perfectTiming damageCompound deathDomino bossPunch bloodFuelOverdrive glassCannonApex creatorGift weaponThief miniBoss borrowedPower goldSupremacy fearGaze delayStamp allOrNothing oneShotDuel bloodAltar halfGreatsword glassSword reverseEdgeBlade bladeEdgeConvert decoyBackfire shieldBreaker bossStagger enrageReversal powerZone tightrope returnStrike crackedEarth openWound crossExecution embeddedNeedles heavyNeedles quietSheath parryPerfectBeat parryRage markedRiposte vitalSplit enemyShrinker doubleOrNothing cursedDice risingFervor perfectFinale oneStrikeKill tipWeight giantSlayerBlade gearTeeth stakePin execPreview tipBindGravity executionerEye dashMark goldenAge exhaustFragile',
  reach:'length runner reach colossus titanForm duration bloodiedBlade wallPassage offsetOrbit ellipseSlash twinOrbit shortBlade bladeExtend reversedSize mercuryBlade bladeHone meteorBlade screenSword rubberBlade giantEvolution invisibleGiantBlade snowballSword rapierForm whipBlade antennaBlade shotAbsorbBlade twinBladeMerge legendarySword giantPad stepOffBlade holdBreath bossTransform mountainSplitter bladeSlide veilLongBlade igniteLongFlame turretWideBlade healVitalEdge twinLongEdge giantVitality accelCentrifugalReach boomerangTether thrustRipOut ghostSpectralBlades igniteSolarBlade',
  spin:'spin top cyclone bloodlust lightWrist overloadSpin comboRhythm quickStart recoilSpin gearShift accelPedal allRoundSlash crescentOrbit refluxBlade fanBlade merryGoRound fidgetSpinner chainsawMode zeroGravitySpin clockHands pendulumArc spiralDrill elasticHinge metronomeBlade angleLockSpin accelSatellite reverseOrbit windupClockBlade circleMove orbitMove emptyHandWeight parryDance rootedTop hitAccel chaosBlade spinInertia mainspring whirlwindSaw uncooledBlood silentStorm counterRhythm reverseRebound giantSwing ghostPhaseSpin veilSwiftOrbit healDurationExtend veilOverloadSpin',
  blades:'lootArsenal doubleEdge extraBlade bladeStorm guardians nebula kingsMarch rainbowKing orb orbPrism orbVolley mirror mirrorDash afterimage turretTwin turretCommand frenzy xW01 xR01 combo2 workshopHeart mirrorSatellite guardSword endlessScabbard splitSword fixedSatellite chaseSatellite resonanceSatellite splitFragments giantSatellite mirrorWorld soulBond endlessTurret allSwords splitClones reverseTwin planetSystem bladeWalk bodyBlade turretLegion cloneMastery allyConvert anomalyTamer rpsSword boomerangMain swordChorus bladeCloneBug turretRebellion copyPaste trojanHorse diceSword nunchuckSpin fanSpread shurikenForm crossHolyBlades scissorCut shadowCloneBlade rearGuardWings trinityBlades constellationLink turretSwordMerge lingeringTwin growingTwinBlades houndTwinBlade myriadBladeDance satelliteThrow comboTwinTurret comboDecoyTurret miniMe bladeCorridor triBladeFormation',
  skill:'dashSquad longThrow momentum reverse xQ01 horizon xQ08 xR02 xR03 echoArt timeSplitter combo5 crescent retreatGust phoenix emberBloom xF07 endlessDance needleFocus lastCharge skillAmp skillEcho singleFocus energyRelease savedMana thrustPierce boomerangOrbit crossStar needleScatter sawTwin skillCopy disarm wizard shockAbsorb volleyCast boomerangSwarm earthSplitIaido sawMayhem boomerangPingPong comboIgniteFuel iaidoSpiritBomb randomAugmentTrial skillRoulette collectorDream twinOrbitDetour throwTurret turretSupportFire ricochetBoomerang chargedSlam chainStroke lingeringScar thousandScars returningNeedles piercingNeedles homingNeedles threadBind needleCurtain iaidoTrail iaidoCircle iaidoCharge iaidoChain sawLinger sawRoll sawReturn sawBounce sawRecallSlide sawGrow sawPierce sawNest dashCancel comboThrustDash comboThrustBoomerang comboIaidoDash comboSawWall comboCrossNeedle skillEchoMark homingBoomerang dashPathEcho boomerangHover comboBoomerangSaw comboIaidoSpin ringMiniGame skillCopier russianNeedles wildBoomerang skillChainBurst pierceLance rethrust thousandSpears piercingExecute refluxCyclone reverseEcho wallFortify sawRapidTeeth',
  cast:'dashRefund haste perpetual chain execute twin xQ03 chainRush turnEconomy fourBreaths timeGarden critHarvest manaLoop doubleCast warLord elitePredator sweepAll endlessHunt dashCharge boomerangCatch needleReload dice fateScale cooldownDecor augmentCopier accelZone bladeDanceCycle critRhythmCross bloodSpellCast spellSwapper buffRoulette invertedControls fateCoin scratchTicket slotMachine goldenCoinFlip wildCardSpell reverseChainReset accelLink slamEcho iaidoQuickDraw decoyRecycle reverseMomentum igniteCinderRefund ghostReapCd bloodFuelSiphonCd healKillRefund exhaustShatterCd veilHitRefund ghostSlipstream exhaustCritPunish exhaustChainCollapse turretOverclock wallBladeVolley wallResonancePulse needleThunderArc parryVortexBlade giantSeismicHits accelPhantomOrbit twinResonanceWave crossDominoCut comboAccelCross comboTwinCross slamShatterWave comboSlamIgnite igniteFireTrail ignitePyreExecute ghostHauntMark ghostAfterimageNova decoyEchoPuppet bloodFuelBloodBoil bloodFuelCrimsonBlades healRadiantBlades healBeamSmite exhaustMiasmaAura exhaustPowerTheft exhaustResonanceBreak veilOrbitBlades veilBladeBarrage veilCounterDischarge sawMillCore igniteSupernova ghostPhantomLord decoyMarchingGolem decoyMatryoshka bloodFuelPerpetualEngine healEternalSpring exhaustCurseDomain',
  move:'turretMarch fleet pursuit pursuitDash hookStep xD02 xD05 stormTrail magnetLeap bodyBash ghostSlam snowRaid ghostStep sharpTurn iaidoBlink wallChase parryDash blinkCharge highwayDash blinkPinball ghostRampage bodyBashKing antBody sawSkate meteorStep godParry runawayTrain teleportStrike speedSwitch bowlingBall staticCharge jumpPad decoySwap turretTeleport turretGate cloneSwap curveDash sawPickup leapSlam markChainLeap blinkReturn energyDrink reverseRewind sprintSpin windPath flashSlash bannerRun endlessRush houndDash parryStride twinSwiftStep igniteQuickSpark bloodFuelRush decoySwiftEscape exhaustSiphonSpeed comboHealBlink comboExhaustBlink comboBladeVeilBlink glitchStep',
  auto:'smite stormLord gravity bladeRain execCircle bloodSeal devourerStar sanctuary clockSaw bladeRing dashFlame turretSlam turretLink timeStop bombMania meteorFall bladeFall waveShot bladeShards heavenSmite doomRoulette blindRoulette fateFloorRoulette lightTrail mirrorGiant miniBossFriend elasticArm laserPointer discoBall giantBoulder elementalist dogWalk ghostFleet hornetNest giantCactus wispEscort dragonBreath ufoAbduct wormMarch moonBlade infiniteThrust spinBoomerang lightspeedSlash allyStake mobileZone endlessRain passiveReverse shadowLegion endlessTrail casinoRoyale eraOfTurret eraOfBoomerang eraOfSmite eraOfSaw eyeOfTyphoon unlimitedBladeWorks glitchClone',
  blast:'smite corpseBomb chainReaction doom lightning stormMath aftershock blinkStrike heatLeft dawnForge overkill galeResonance xF02 xF04 xD04 xW02 xE02 frictionHeat tipBlast flexBlade chainBlade critChainBlast comboMaster soulFlame killChain endlessCombo collapse shotBurst giantPulse accelBurst twinCross twinCrossBlast turretBlast boomerangSplit smiteExecute frostShatter gravityFlip portal mirrorShard nukeChain painEcho meteorSlam judgmentSmite pacifistCounter selfDestruct fireworkBlade giantShatter aoeAbsorb xpBomb catPunch sonicBlast spaceSlash bombCourier anvilDrop damagePiggyBank suicideSatellite sonicSword bladeResonance pullStake mineDefuser overloadReact meltReact triElementBlast blinkLightning explosiveBarrel floorDrawing zoneDetonate driftSpark quakeLine reboundSlam fallingSlamBlades doubleTremor crossBurst carvedX crossNeedleBurst needleDownpour parryPayback comboBlinkSlam parryWhiffWave eraOfIaido earthPlant centrifugalThrow emergencyBrake overflowingCup doomReserve titanSteps followingAftershock returningFlames tempestEye sawChainBurst criticalMass thermalShock harvestFestival quakeGiant cannonCorpse twinEndBlink thunderLedger reverseWindBlade accelOverload eraOfSmite wideSlam rescar codeEcho frameSkip',
  status:'prismBoomerang xQ02 kindling wildfire xW08 bleedingEdge igniteBurst emberSpread healSiphon igniteSpread bloodStorm igniteFusion rainbowPrismBlade bloodSword healerSteal superconductReact currentLink sawBleed catSpirit electrified pullStitches burningWeakness bloodFuelBleedEdge iaidoDeepCut reverseLacerate accelOverheat crossSearingX igniteStackingBurn decoyFireworks exhaustWitherDot veilRazorAura',
  control:'prismBoomerang smiteStun knockback tempest quake frostlet gravityWell turretWell xQ05 xQ07 xQ10 xF03 xF08 slamFreeze xD01 xD03 wallLaunch wallNet wallIntercept centripetal vacuumSpin sharpTip wallImpact corpseFrost chainCollision wallBang chainKnock collisionRebound reverseGale reverseKnockStun levelShock gravityGod blackHoleTip endlessFreeze lilliput bladeTempest tipFishing resonanceBell exhaustPandemic anchorHook enemyInfighting gravityToy knockbackBilliards danceTime iceSlide snowmanRoll auraFishingLine magneticSword summonerSilence centipedeCut bewildered boomerangDrag reverseConfuse parryTaunt absoluteZero elementReverse wallRebound shadowTrap decoyTurret boomerangPull slamPullRim slamInterrupt iaidoTimeSlow parryAbsolute wallPinStun goblinClub vortexEye breakFlow dizzyVortex billiardKnockback gravityTarget cycloneTail frozenGarden colossusDescent wallChill slamLaunch hammerThrow yoyoEnemy needleFrostTip crossWideCut giantCrushSlow healCleansingPulse exhaustWideWave ghostChillPass decoyWideTaunt veilChillRim crossGravitySnap exhaustWeightCrush veilShatterStun comboIaidoSaw decoyVortexDoll exhaustTimeFreeze',
  heal:'vampire vampLord breather tidy scarCollector immortal lifeAnchor oath causalKnot secondDawn anchorBlast oathReturn overhealShield bloodShield quickAid healReflect lifeLink oathReflect monsterPacman hpSwap timeLoop vendingMachine campfire phoenixFeather bloodCraver bloodLottery guardianSpirit kingOfBrink healInstantBurst parryRecovery bloodFuelFreshStart veilMendFinish crossBloodSip exhaustDrainTouch igniteCauterize ghostSoulSiphon ghostAutoPhase bloodFuelEmergencyTransfusion healAutoTrigger healVitalGrowth bloodFuelCrimsonLord',
  guard:'parryReach armor spoils thorns thornBastion thornCloak toughen sheath glance fillGap frostMail fortress timeShell escape untouchable xW03 ironOrbit hardShell shardMail shieldRetort damageSpread guardianAura tauntFlag duelArena decoyLegion swordWallPrison parryPro barrierReflector dashReflect deathAuction scarecrowParty magicalGirl allIn contactCounterBlade fixedGiantBlade invulnBell zigzagRun iaidoFocus iaidoCounter ironStance parryExtend rearWall roundWall brinkRoar delayedPain shieldDump bluffGuard eraOfWall reverseHarvest heavySteps sanctuaryFence sheathStillness beatContinue devourShield sereneYard dashGuard veilThickLayer ghostBreath twinCrossGuard ghostWispBarrier decoyIronStuffing bloodFuelThickSkin healCrisisBoost iaidoSheathGuard wallShelter slamBastion igniteAshGuard turretWard accelShieldSpin bloodFuelOverfill decoySoulLink healBulletPurge exhaustShieldSteal veilCritEdge veilShotClear veilRetaliateWave thrustLanceClear wallMirrorReflect comboGiantParry twinBladeParry decoyBulletSponge exhaustAutoWard veilAutoAegis healImmortalDawn veilCitadelStorm phaseError glitchStep frameSkip',
  projectile:'parry shards mirrorGuard concaveMirror chrono deadlyReflect nearMiss miniShield wallBank eraserSword reflexSplit magnetMan spaceDefense shotBetrayal mirrorRoom dimShield magnetTip shieldSatellite shotTreason parryShotReflect shotConductor magicBullet headwindReflect windbreakSpin underUmbrella aimedParry reflectOrbs',
  growth:'harvest scent bossLoot preyMark boomerangMagnet bossSummonTicket gamblerChest brobdingnag endlessLevelUp speedrunMode gemcutter mysteryBoxAddict extraOfferSlots bossOnePlusOne treasureMap xpGamble bossRush riskyGamble giantGem highRoller mysteryTicket luckyReroll augmentReforge blackMarketBundle prismaticPouch silverAlchemy gamblerChoice goldenSack forbiddenBox tableFlip anomalyDevour',
};

// Weaker to stronger forms of one effect. Only a pair joined by needsAugment is
// a real prerequisite; the rest are offered independently.
const UPGRADES=[
  ['수호 구슬','orb orbPrism orbVolley reflectOrbs'],
  ['거울 방패','mirrorGuard concaveMirror'],
  ['가시 반격','thorns thornBastion'],
  ['추가 검','doubleEdge extraBlade satelliteThrow bladeStorm rainbowKing triBladeFormation bladeCorridor'],
  ['재사용 대기시간','haste perpetual cooldownDecor'],
  ['스킬 메아리','echoArt timeSplitter'],
  ['시체 폭발','corpseBomb chainReaction nukeChain cannonCorpse criticalMass'],
  ['흡혈','vampire vampLord overflowingCup'],
  ['치명타','keenEye critLord'],
  ['부메랑 튕김','ricochetBoomerang boomerangPingPong'],
  ['부활','immortal lifeAnchor oath causalKnot'],
  ['무한 포탑','endlessTurret turretLegion'],
  ['분신 찌르기','mirror cloneMastery'],
  ['여진','aftershock doubleTremor meteorSlam followingAftershock'],
  ['지평선 절단','horizon sheathStillness earthSplitIaido iaidoSpiritBomb'],
  ['역회전 잔상','xQ01 merryGoRound'],
  ['가속 돌진','momentum highwayDash'],
  ['착지 충격','blinkStrike blinkPinball twinEndBlink'],
  ['유체화 강타','ghostSlam ghostRampage'],
  ['벼락','smite smiteStun xD03 smiteExecute judgmentSmite'],
  ['빙판 깨기','xF08 endlessFreeze'],
  ['불완전 연소','xF07 bloodFuelOverdrive'],
  ['거인화','titanForm giantEvolution titanSteps colossusDescent'],
  ['몸통 박치기','bodyBash bodyBashKing'],
  ['반사','parry reflexSplit magnetMan aimedParry'],
  ['유리 대포','glassCannon glassCannonApex'],
  ['화면 끝까지 검','screenSword invisibleGiantBlade'],
  ['중력 검신','gravityGod bladeTempest'],
  ['칼날 연장술','bladeExtend snowballSword'],
  ['거대 검 파동','giantPulse giantShatter'],
  ['받아치기 반격','xW02 parryPro beatContinue'],
  ['탈진 고리','xF03 exhaustPandemic'],
  ['검막 반사판','barrierReflector'],
  ['피해 분산','damageSpread deathAuction'],
  ['연쇄 넉백','chainKnock knockbackBilliards'],
  ['적 아군화','allyConvert copyPaste'],
  ['시간 정원','timeGarden accelZone frozenGarden'],
  ['둔화 역전','elementReverse'],
  ['도박사의 검','gamblerSword allOrNothing'],
  ['집중된 궤도','pendulumArc'],
  ['전방위 칼날','bladeRing moonBlade'],
  ['돌아오는 톱날','sawReturn sawRecallSlide'],
  ['교차 바늘','comboCrossNeedle crossNeedleBurst'],
  ['중량','knockback goblinClub billiardKnockback'],
  ['어지러움','reverseConfuse dizzyVortex'],
  ['찌르기 관통','thrustPierce pierceLance'],
  ['돌진 베기 잔광','dashFlame windPath'],
  ['돌진 베기 잔상','dashPathEcho flashSlash'],
  ['팽이','top rootedTop silentStorm'],
  ['질주 칼날','runner stepOffBlade'],
  ['반격','riposte markedRiposte counterRhythm'],
  ['첫 박자','firstBeat holdBreath'],
  ['광전사','berserk brinkRoar'],
  ['스킬 슬롯','skillSlots6 skillSlots8'],
  ['방패 위성','shieldSatellite spaceDefense'],
  ['원형 무빙','circleMove fidgetSpinner'],
  ['운명의 동전','fateCoin goldenCoinFlip'],
  ['경험치 도박','xpGamble highRoller'],
  ['버프 룰렛','buffRoulette casinoRoyale'],
  ['크리티컬 잭팟','critJackpot jackpotOverdrive'],
  ['증강 재련','augmentReforge tableFlip'],
  ['장검','length bladeSlide'],
  ['피의 갈증','bloodlust uncooledBlood'],
  ['연쇄 번개','lightning electrified'],
  ['중력 우물','gravityWell gravityTarget'],
  ['전투 깃발','warBanner bannerRun'],
  ['수호 성역','sanctuary sanctuaryFence sereneYard'],
  ['검우','bladeRain underUmbrella'],
  ['집행 원','execCircle execPreview'],
  ['지연된 파국','doom doomReserve'],
  ['회오리 베기','cyclone cycloneTail refluxCyclone'],
  ['삶과 죽음의 경계','brink kingOfBrink'],
  ['칼끝 일격','tip tipMastery'],
  ['전리품','spoils devourShield'],
  ['마른 장작','kindling thermalShock'],
  ['수확의 칼날','harvest harvestFestival'],
  ['지각 붕괴','quake quakeGiant'],
  ['단두대','guillotine executionerEye'],
  ['폭풍의 계산','stormMath thunderLedger'],
  ['연쇄 돌입','chainRush endlessRush'],
  ['태풍','tempest tempestEye'],
  ['이빨의 왕','xQ10 sawChainBurst'],
  ['처형','execute piercingExecute'],
  ['불사조 검무','phoenix returningFlames'],
  ['꿰맨 상처','xQ02 pullStitches'],
  ['중력장','gravity tipBindGravity'],
];
const words=s=>s.split(' ');
const conceptsOf=id=>CONCEPTS.filter(([k])=>words(TAGS[k]).includes(id)).map(([k])=>k);
const TIER_ORDER=['silver','gold','prismatic','transcendent'];
const SORTS=[['tier','등급'],['synergy','시너지'],['concept','컨셉'],['skill','스킬'],['upgrade','강화 단계'],['effectPending','이펙트 검토']];

// Temporary review list from docs/EFFECT_ART_PENDING.md: augments whose effects are
// still drawn with plain canvas shapes. Remove this sort once that list is handled.
const EFFECT_PENDING=[
  ['effectCustom','1) 커스텀 캔버스 드로잉','prismBoomerang aoeAbsorb reverseWindBlade comboIaidoDash eraOfCross dimShield portal bladeFall bladeShards runawayTrain discoBall laserPointer slamBastion exhaustDullShots'],
  ['effectShape','2A) 전용 도형식 장판·투사체','elementalist mirrorGiant mirrorGuard clockHands miniShield guardianAura glassCannonApex stormTrail collapse turretGate turretBond codeEcho glitchClone frameSkip timeSplitter skillEchoMark scratchTicket'],
  ['effectRingBurst','2B) ringBurst 장판','bloodFuelBloodBoil bloodFuelCrimsonLord bloodFuelCrimsonBlades comboDecoyBlink decoyFireworks decoyMarchingGolem decoyVortexDoll ghostPhantomLord ghostHauntMark healImmortalDawn healVitalGrowth healRadiantBlades healCleansingPulse healSanctuaryTrail healEternalSpring exhaustMiasmaAura exhaustCurseDomain exhaustWideWave ignitePyreExecute igniteSolarBlade igniteSupernova comboSlamIgnite slamShatterWave wallResonancePulse giantSeismicHits accelPhantomOrbit veilRetaliateWave veilRazorAura veilOrbitBlades needleSplinter'],
  ['effectLightning','2C) 번개선 · 파편선','lightning stormLord staticCharge rainbowKing eraOfSmite slotMachine thunderLedger shards healReflect'],
];

const CONCEPT_RANK=new Map();
CONCEPTS.forEach(([key],rank)=>{
  for(const id of words(TAGS[key])){
    if(!CONCEPT_RANK.has(id))CONCEPT_RANK.set(id,rank);
  }
});
const conceptRank=id=>CONCEPT_RANK.get(id)??CONCEPTS.length;
const byTier=(a,b)=>TIER_ORDER.indexOf(a.tier)-TIER_ORDER.indexOf(b.tier)||conceptRank(a.id)-conceptRank(b.id);

// One group per upgrade line, weakest first.
function upgradeLines(items){
  return UPGRADES.map(([title,line])=>{
    const ids=words(line);
    return {key:ids[0],title,ids,items:ids.map(id=>items.find(i=>i.id===id)).filter(Boolean)};
  });
}

// [{key,title,items}] in display order; empty groups are dropped. The skill view
// lists a card under every skill it needs.
function groupAugments(items,sort,rules,synergyOpts){
  const rest=(title,groups)=>({key:'rest',title,items:items.filter(i=>!groups.some(g=>g.items.includes(i)))});
  let groups;
  if(sort==='concept'){
    groups=CONCEPTS.map(([key,title],n)=>({key,title,items:items.filter(i=>conceptRank(i.id)===n)}));
    groups.push(rest('미분류',groups));
  }else if(sort==='synergy'){
    const list=(synergyOpts&&synergyOpts.synergies)||rules.SYNERGIES;
    const ofId=(synergyOpts&&synergyOpts.synergiesOf)||rules.synergiesOf;
    groups=list.map(s=>({key:s.id,title:s.name,description:s.description||'',custom:!!s.custom,color:s.color||'',items:items.filter(i=>ofId(i.id).includes(s.id))}));
    groups.push(rest('공용',groups));
  }else if(sort==='skill'){
    groups=rules.SKILLS.concat(rules.SPELLS).map(s=>({key:s.id,title:s.name,items:items.filter(i=>i.requires.includes(s.id))}));
    const needsMove=id=>rules.AUGMENTS.some(a=>a.id===id&&a.needsMove);
    groups.push({key:'move',title:'이동기 공통',items:items.filter(i=>needsMove(i.id))});
    groups.push(rest('스킬 조건 없음',groups));
  }else if(sort==='upgrade'){
    return upgradeLines(items).filter(g=>g.items.length);
  }else if(sort==='effectPending'){
    return EFFECT_PENDING.map(([key,title,line])=>({key,title,items:words(line).map(id=>items.find(i=>i.id===id)).filter(Boolean)}))
      .filter(g=>g.items.length);
  }else{
    groups=TIER_ORDER.map(t=>({key:t,title:rules.TIERS.find(x=>x.id===t).name,items:items.filter(i=>i.tier===t)}));
  }
  return groups.filter(g=>g.items.length||g.custom).map(g=>Object.assign(g,{items:g.items.slice().sort(byTier)}));
}

// Related augments for one card, grouped by the reason they are related.
function relatedAugments(item,items,rules){
  const others=items.filter(i=>i.section==='augment'&&i.id!==item.id);
  const upgrades=upgradeLines(others).filter(g=>g.ids.includes(item.id)&&g.items.length);
  const shared=groupAugments(others,'skill',rules).filter(g=>item.requires.includes(g.key))
    .map(g=>Object.assign(g,{title:g.title+' 증강'}));
  return upgrades.concat(shared);
}

export {CONCEPTS,TAGS,UPGRADES,SORTS,conceptsOf,groupAugments,relatedAugments};
