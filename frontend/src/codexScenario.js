// Training-ground setup for one codex item: which kit the knight carries,
// which keys auto-cast, and the situation the effect needs to show up
// (low health, weak enemies, a boss, a crowd, standing still, a level-up…).
const {DEFAULT_SKILLS,DEFAULT_SPELLS,SKILLS,SPELLS,AUGMENTS}=require('./gameRules');

const AUGMENT_BY_ID=new Map(AUGMENTS.map(a=>[a.id,a]));
function prerequisiteAugments(id,explicit=[],seen=new Set()){
  if(seen.has(id))return [];
  seen.add(id);
  const a=AUGMENT_BY_ID.get(id);
  if(!a)return [];
  const need=[];
  if(a.needsAll)need.push(...a.needsAll);
  if(a.needsAugment){
    const opts=[].concat(a.needsAugment).filter(opt=>AUGMENT_BY_ID.has(opt));
    if(opts.length&&!opts.some(opt=>explicit.includes(opt)||need.includes(opt)))need.push(opts[0]);
  }
  const out=[];
  for(const dep of need){
    for(const d of prerequisiteAugments(dep,explicit,seen))if(!out.includes(d))out.push(d);
    if(!out.includes(dep))out.push(dep);
  }
  return out;
}

export const SKILL_CODES=['KeyQ','KeyW','KeyE','KeyR'];
export const SPELL_CODES=['KeyD','KeyF'];
const isSkill=id=>SKILLS.some(s=>s.id===id);
const isSpell=id=>SPELLS.some(s=>s.id===id);

// Situations the training ground can build. Each item may switch several on.
export const SITUATIONS={
  lowHp:'내 체력을 낮게 유지',
  nearDeath:'죽기 직전 체력',
  enemyLowHp:'적 체력이 낮은 상태로 등장',
  crowd:'적 무리(7마리)',
  boss:'보스 함께 등장',
  far:'멀리 있는 적 섞기',
  frozen:'적 고정(허수아비)',
  levelUp:'3초마다 레벨업',
  bigHit:'큰 피해를 받도록 최대 체력 낮춤',
  shooters:'투사체 쏘는 적 섞기',
  variants:'변칙 개체 섞기',
};

// Hand-picked situations, on top of what the description implies.
const OVERRIDES={
  anomalyTamer:{enemyLowHp:.12,crowd:true,variants:true},
  goldenAge:{enemyLowHp:.12,crowd:true},anomalyDevour:{enemyLowHp:.12,crowd:true},healSiphon:{crowd:true},stackBlast:{crowd:true},grudge:{crowd:true},sustainedFire:{crowd:true},summonBoost:{augments:['turretTwin'],crowd:true},
  chainKnock:{crowd:true},collapse:{crowd:true},counterWindow:{boss:true},overhealShield:{spells:['heal'],lowHp:.6,crowd:true},
  shieldRetort:{spells:['bladeVeil'],crowd:true,bigHit:true},damageSpread:{crowd:true,bigHit:true},bloodShield:{crowd:true},guardianAura:{crowd:true,shooters:true},
  lifeLink:{augments:['turretTwin'],crowd:true},quickAid:{lowHp:.5,crowd:true},healReflect:{spells:['heal'],lowHp:.5,crowd:true},
  nearMiss:{shooters:true},collisionRebound:{crowd:true},preemptiveBump:{crowd:true},ghostStep:{crowd:true},anchorWeight:{crowd:true},sharpTurn:{crowd:true},
  miniShield:{shooters:true},shotBurst:{shooters:true},slowReverse:{crowd:true},centrifugal:{crowd:true},
  lightWrist:{far:true},bloodiedBlade:{enemyLowHp:.12,crowd:true},ironOrbit:{augments:['doubleEdge','extraBlade'],crowd:true},
  closeCombat:{crowd:true},overloadSpin:{skills:['giant','accel'],cooldowns:true},decisiveHit:{crowd:true},
  criticalOpening:{spells:['exhaust'],crowd:true},bleedingEdge:{augments:['critEdge'],crowd:true},
  critHarvest:{skills:['giant','accel'],augments:['critEdge'],cooldowns:true},overkill:{enemyLowHp:.12,crowd:true},
  deathSentence:{lowHp:0,enemyLowHp:.45,boss:true,lowBoss:true},battleRhythm:{boss:true,frozen:true},bloodPrice:{lowHp:.25,crowd:true},
  wallLaunch:{crowd:true},wallPassage:{crowd:true},wallNet:{crowd:true},wallIntercept:{boss:true},wallCitadel:{crowd:true},
  bloodFuel:{lowHp:.5},xF07:{lowHp:.5},slam:{crowd:true},bloodSeal:{lowHp:.6},frostMail:{crowd:true},
  berserk:{lowHp:.45},brink:{lowHp:.28},chrono:{lowHp:.3,crowd:true},
  causalKnot:{nearDeath:true},immortal:{nearDeath:true},lifeAnchor:{nearDeath:true,crowd:true},oath:{nearDeath:true},guillotine:{enemyLowHp:.1},xD03:{augments:['smite'],boss:true,crowd:true},
  breather:{lowHp:.5,frozen:true},healToHarm:{lowHp:.6,spells:['heal']},top:{frozen:true},
  // Augments that build on another augment carry it into the training ground.
  orbPrism:{augments:['orb'],shooters:true},orb:{shooters:true},orbVolley:{augments:['orb','orbPrism'],crowd:true,shooters:true},parry:{shooters:true},
  critTip:{augments:['critEdge'],frozen:true},heavyCrit:{augments:['critEdge']},critHeal:{augments:['critEdge'],lowHp:.5,enemyLowHp:.15,crowd:true},
  critChain:{augments:['critEdge'],crowd:true},critShock:{augments:['critEdge']},critConversion:{augments:['critEdge','critShock'],spells:['ignite'],crowd:true},
  critBurst:{augments:['critEdge'],crowd:true},critExecute:{enemyLowHp:.45},
  swordWall:{crowd:true,shooters:true},thornCloak:{crowd:true},sanctuary:{lowHp:.6,crowd:true},timeShell:{crowd:true,bigHit:true},
  bladeRain:{crowd:true},gravityWell:{crowd:true,far:true},turretWell:{crowd:true,far:true},hookStep:{far:true},retreatGust:{far:true},
  timeGarden:{crowd:true},kingsMarch:{crowd:true},magnetLeap:{crowd:true},
  lastCharge:{crowd:true},skillAmp:{crowd:true},skillEcho:{crowd:true},energyRelease:{crowd:true},savedMana:{crowd:true},singleFocus:{crowd:true},
  reverseGale:{crowd:true},reverseEcho:{crowd:true},reverseCrit:{crowd:true},rescar:{enemyLowHp:.12,crowd:true},slamLaunch:{crowd:true},burningWeakness:{crowd:true},reverseRebound:{crowd:true},reverseWindBlade:{crowd:true},accelOverload:{crowd:true},wallChill:{crowd:true},parryStride:{shooters:true,crowd:true},reverseKnockStun:{crowd:true},giantPulse:{crowd:true},accelBurst:{crowd:true},thrustPierce:{crowd:true},dashFlame:{crowd:true},dashCharge:{crowd:true},
  twinCross:{crowd:true},twinCrossBlast:{crowd:true},turretBlast:{crowd:true},turretSlam:{crowd:true},turretLink:{augments:['turretTwin'],crowd:true},
  turretBond:{skills:['turret'],crowd:true},turretMarch:{skills:['turret'],far:true,frozen:true},
  boomerangOrbit:{crowd:true},boomerangMagnet:{crowd:true},boomerangCatch:{crowd:true},boomerangSplit:{crowd:true},needleReload:{crowd:true},wallBank:{crowd:true,shooters:true},parryDash:{crowd:true,shooters:true},
  wildfire:{crowd:true},tempest:{crowd:true},corpseBomb:{crowd:true},chainReaction:{crowd:true},
  devourerStar:{crowd:true,far:true},reach:{far:true},longThrow:{far:true},momentum:{far:true},
  scarCollector:{spells:['ignite'],enemyLowHp:.5},kindling:{frozen:true},
  echoArt:{skills:['crossScar']},timeSplitter:{skills:['crossScar']},
  crescent:{crowd:true},emberBloom:{crowd:true},secondDawn:{bigHit:true},warBanner:{crowd:true},turnEconomy:{crowd:true},decoy:{crowd:true,boss:true},thorns:{crowd:true},thornBastion:{augments:['thorns'],crowd:true},untouchable:{crowd:true},riposte:{crowd:true},spoils:{crowd:true},vampire:{crowd:true},bloodlust:{crowd:true},chain:{crowd:true},execute:{crowd:true},slamFreeze:{crowd:true,shooters:true},blink:{crowd:true,shooters:true},smite:{crowd:true},exhaust:{crowd:true},
  hardShell:{spells:['bladeVeil'],crowd:true},shardMail:{spells:['bladeVeil'],crowd:true,bigHit:true},moveShot:{skills:['thrust'],spells:['blink'],cooldowns:true,crowd:true},
  manaLoop:{skills:['giant','accel'],spells:['heal'],cooldowns:true},doubleCast:{skills:['reverse','thrust'],cooldowns:true,crowd:true},warLord:{levelUp:true,crowd:true,skills:['reverse','giant'],cooldowns:true},
  comboRhythm:{crowd:true},quickStart:{skills:['giant','accel'],cooldowns:true,crowd:true},recoilSpin:{skills:['giant'],cooldowns:true,crowd:true},
  offsetOrbit:{crowd:true},ellipseSlash:{crowd:true},halfSwing:{crowd:true},windlessZone:{crowd:true,shooters:true},centripetal:{crowd:true},
  fanAfterimage:{crowd:true},gearShift:{crowd:true},twinOrbit:{crowd:true},accelPedal:{crowd:true},frictionHeat:{crowd:true},straightLunge:{crowd:true},
  allRoundSlash:{crowd:true},centerShift:{crowd:true,frozen:false},crescentOrbit:{crowd:true},vacuumSpin:{crowd:true},refluxBlade:{crowd:true},
  voidSlash:{crowd:true},focusArc:{crowd:true},
  shortBlade:{crowd:true},sharpTip:{crowd:true},tipBlast:{enemyLowHp:.12,crowd:true},handleStrike:{crowd:true},adaptiveLength:{crowd:true,far:true},
  mirrorSatellite:{crowd:true},guardSword:{crowd:true},rearGuard:{crowd:true},flexBlade:{crowd:true},endlessScabbard:{crowd:true},
  bladeExtend:{enemyLowHp:.12,crowd:true},splitSword:{skills:['boomerang'],cooldowns:true,crowd:true},reversedSize:{lowHp:.4,crowd:true},
  boomerangSatellite:{augments:['extraBlade'],crowd:true,far:true},chainBlade:{crowd:true},mercuryBlade:{crowd:true},clockSaw:{crowd:true,far:true},
  twinTip:{crowd:true},fixedSatellite:{augments:['extraBlade'],crowd:true},chaseSatellite:{augments:['extraBlade'],crowd:true,far:true},
  bladeHone:{crowd:true},maceTip:{crowd:true},meteorBlade:{skills:['dash'],cooldowns:true,crowd:true},dualTip:{crowd:true},
  resonanceSatellite:{augments:['extraBlade','critEdge'],crowd:true},splitFragments:{enemyLowHp:.12,crowd:true},bladeRing:{crowd:true},
  giantSatellite:{augments:['extraBlade'],crowd:true},
  firstMeet:{crowd:true},revengeBlade:{crowd:true},overCrit:{augments:['critEdge'],crowd:true},critStreak:{augments:['critEdge'],crowd:true},
  steadyDeal:{crowd:true},gamblerSword:{crowd:true},comboMaster:{skills:['reverse'],spells:['ignite'],cooldowns:true,crowd:true},
  exposeWeakness:{crowd:true},chargeBreaker:{crowd:true},critChainBlast:{augments:['critEdge'],enemyLowHp:.12,crowd:true},quantumStrike:{crowd:true},
  deadlyReflect:{augments:['parry'],crowd:true,shooters:true},mirrorGuard:{crowd:true,shooters:true},concaveMirror:{augments:['mirrorGuard'],crowd:true,shooters:true},needleFocus:{frozen:true},wallImpact:{crowd:true},ghostSlam:{crowd:true},
  soulFlame:{crowd:true},killChain:{crowd:true},battleHunger:{crowd:true},elitePredator:{boss:true,cooldowns:true},bossLoot:{boss:true,enemyLowHp:.2},isolation:{boss:true},
  corpseFrost:{crowd:true},preyMark:{crowd:true},chainCollision:{crowd:true},wallBang:{crowd:true},recycleShot:{crowd:true,shooters:true},
  emberSpread:{spells:['ignite'],crowd:true},sweepAll:{crowd:true,cooldowns:true},endlessHunt:{skills:['giant','accel'],cooldowns:true,crowd:true},endlessCombo:{crowd:true},
  segmentCut:{boss:true},cloneSight:{boss:true},chargeSnipe:{crowd:true},hazardReversal:{crowd:true},
  dashReflect:{crowd:true,shooters:true},igniteSpread:{crowd:true},smiteExecute:{augments:['smite'],crowd:true},smiteStun:{augments:['smite'],crowd:true},oathReflect:{augments:['oath'],nearDeath:true,crowd:true},
  levelShock:{levelUp:true,crowd:true},levelReset:{levelUp:true,cooldowns:true},frostShatter:{augments:['critEdge'],skills:['thrust'],cooldowns:true,crowd:true},chaosAmp:{spells:['ignite'],crowd:true},
  timeStop:{crowd:true,shooters:true},gravityFlip:{crowd:true},luckySeven:{crowd:true},mirrorWorld:{skills:['reverse','thrust'],cooldowns:true,crowd:true},disarm:{crowd:true},wizard:{skills:['reverse','thrust'],cooldowns:true,crowd:true},
  bombMania:{crowd:true},waveShot:{crowd:true,far:true},meteorFall:{crowd:true,far:true},tauntFlag:{crowd:true},duelArena:{boss:true},endlessTurret:{crowd:true},mirrorShard:{crowd:true,bigHit:true},shockAbsorb:{skills:['reverse','thrust'],cooldowns:true,crowd:true,bigHit:true},
  portal:{crowd:true},skillCopy:{skills:['reverse','thrust'],spells:['ignite'],cooldowns:true,crowd:true},perfectTiming:{skills:['reverse','thrust'],cooldowns:true,crowd:true},bladeFall:{crowd:true},soulBond:{crowd:true},
  igniteBurst:{crowd:true},snowRaid:{crowd:true},anchorBlast:{augments:['lifeAnchor'],nearDeath:true,crowd:true},oathReturn:{augments:['oath'],nearDeath:true,crowd:true},
  allSwords:{enemyLowHp:.12,crowd:true},lootArsenal:{crowd:true},screenSword:{crowd:true},fanBlade:{crowd:true},bodyBlade:{crowd:true},splitClones:{crowd:true},reverseTwin:{crowd:true},rubberBlade:{crowd:true,far:true},
  gravityGod:{crowd:true,far:true},bladeWalk:{crowd:true,far:true},bladeShards:{crowd:true},planetSystem:{crowd:true},eraserSword:{crowd:true,shooters:true},mirrorGiant:{crowd:true},
  reflexSplit:{crowd:true,shooters:true},blackHoleTip:{enemyLowHp:.12,crowd:true},lightTrail:{crowd:true},critBlessing:{crowd:true},superCrit:{augments:['critEdge','critHeal','critChain'],crowd:true},nukeChain:{enemyLowHp:.12,crowd:true},
  damageCompound:{boss:true},deathDomino:{enemyLowHp:.12,crowd:true},heavenSmite:{crowd:true,boss:true,far:true},doomRoulette:{crowd:true,boss:true},blindRoulette:{crowd:true,shooters:true},fateFloorRoulette:{crowd:true,boss:true},painEcho:{crowd:true},
  bossPunch:{boss:true,enemyLowHp:.12,crowd:true},bloodStorm:{augments:['critEdge','bleedingEdge'],crowd:true},
  cooldownDecor:{crowd:true},volleyCast:{crowd:true,far:true},turretLegion:{crowd:true},cloneMastery:{skills:['dash'],cooldowns:true,crowd:true},boomerangSwarm:{crowd:true},
  meteorSlam:{crowd:true},earthSplitIaido:{far:true,crowd:true},merryGoRound:{crowd:true},highwayDash:{crowd:true},sawMayhem:{crowd:true},blinkPinball:{crowd:true},ghostRampage:{crowd:true},
  judgmentSmite:{augments:['smite'],crowd:true,far:true},endlessFreeze:{crowd:true},bloodFuelOverdrive:{lowHp:.5,crowd:true},bossSummonTicket:{boss:true},giantEvolution:{levelUp:true,crowd:true},antBody:{shooters:true},
  allyConvert:{enemyLowHp:.12,crowd:true},miniBossFriend:{boss:true,far:true,crowd:true},pacifistCounter:{far:true,crowd:true},bodyBashKing:{crowd:true},magnetMan:{shooters:true},glassCannonApex:{shooters:true},
  selfDestruct:{lowHp:.15,spells:['heal'],crowd:true},augmentCopier:{crowd:true},gamblerChest:{crowd:true},lilliput:{crowd:true},brobdingnag:{crowd:true},endlessLevelUp:{levelUp:true,crowd:true},speedrunMode:{crowd:true},creatorGift:{crowd:true},
  bladeTempest:{crowd:true},rpsSword:{crowd:true},elasticArm:{far:true,crowd:true},weaponThief:{boss:true},spaceDefense:{augments:['extraBlade'],shooters:true,crowd:true},fidgetSpinner:{crowd:true},chainsawMode:{crowd:true},invisibleGiantBlade:{shooters:true,crowd:true},
  boomerangMain:{far:true,crowd:true},tipFishing:{crowd:true},resonanceBell:{boss:true},laserPointer:{far:true,crowd:true},swordChorus:{augments:['extraBlade','vitalSplit'],crowd:true},zeroGravitySpin:{crowd:true},fireworkBlade:{crowd:true},snowballSword:{crowd:true},
  clockHands:{crowd:true},bladeCloneBug:{augments:['parry'],shooters:true},turretRebellion:{crowd:true},decoyLegion:{crowd:true},boomerangPingPong:{crowd:true},giantShatter:{crowd:true},iaidoSpiritBomb:{far:true},swordWallPrison:{shooters:true,crowd:true},
  sawSkate:{crowd:true},parryPro:{crowd:true},igniteFusion:{crowd:true},exhaustPandemic:{crowd:true},barrierReflector:{shooters:true,crowd:true},anchorHook:{augments:['lifeAnchor'],nearDeath:true,crowd:true},enemyInfighting:{crowd:true},aoeAbsorb:{shooters:true},
  shotBetrayal:{shooters:true},gravityToy:{crowd:true},miniBoss:{boss:true},xpBomb:{crowd:true},monsterPacman:{enemyLowHp:.12,crowd:true},mirrorRoom:{far:true,crowd:true},critLotto:{boss:true},deathAuction:{crowd:true,shooters:true},
  hpSwap:{crowd:true,lowHp:.5},phaseError:{crowd:true,bigHit:true,shooters:true},glitchStep:{crowd:true,bigHit:true},codeEcho:{crowd:true},glitchClone:{crowd:true},frameSkip:{crowd:true,bigHit:true,shooters:true},knockbackBilliards:{augments:['chainKnock'],crowd:true},godParry:{shooters:true,crowd:true},bossOnePlusOne:{boss:true},discoBall:{crowd:true},catPunch:{crowd:true},meteorStep:{crowd:true},fearGaze:{crowd:true},danceTime:{lowHp:.5,crowd:true},giantBoulder:{crowd:true},copyPaste:{augments:['allyConvert'],crowd:true},goldSupremacy:{crowd:true},runawayTrain:{crowd:true},sonicBlast:{crowd:true},elementalist:{crowd:true},timeLoop:{shooters:true,crowd:true},accelZone:{augments:['timeGarden'],crowd:true},spaceSlash:{crowd:true},teleportStrike:{crowd:true},speedSwitch:{shooters:true,crowd:true},borrowedPower:{crowd:true},
  delayStamp:{boss:true},dimShield:{shooters:true,crowd:true},dogWalk:{far:true,crowd:true},bowlingBall:{crowd:true},vendingMachine:{lowHp:.5},ghostFleet:{crowd:true},bombCourier:{boss:true,crowd:true},scarecrowParty:{crowd:true},hornetNest:{crowd:true},giantCactus:{crowd:true},wispEscort:{crowd:true},dragonBreath:{crowd:true},magicalGirl:{lowHp:.25,crowd:true},iceSlide:{crowd:true},ufoAbduct:{crowd:true},anvilDrop:{skills:['thrust'],cooldowns:true,crowd:true},snowmanRoll:{augments:['frostlet'],crowd:true},wormMarch:{crowd:true},trojanHorse:{crowd:true},treasureMap:{lowHp:.5},critJackpot:{augments:['critEdge'],crowd:true},diceSword:{crowd:true},allIn:{crowd:true},xpGamble:{crowd:true},
  allOrNothing:{crowd:true},critInversion:{crowd:true},damagePiggyBank:{crowd:true},randomAugmentTrial:{crowd:true},skillRoulette:{crowd:true},oneShotDuel:{crowd:true,shooters:true},bossRush:{boss:true},bloodAltar:{crowd:true},collectorDream:{crowd:true},whipBlade:{crowd:true},nunchuckSpin:{crowd:true},fanSpread:{augments:['extraBlade'],crowd:true},shurikenForm:{augments:['extraBlade'],crowd:true},crossHolyBlades:{crowd:true},pendulumArc:{crowd:true},spiralDrill:{crowd:true},elasticHinge:{boss:true,crowd:true},scissorCut:{augments:['extraBlade'],crowd:true},metronomeBlade:{crowd:true},auraFishingLine:{augments:['extraBlade'],crowd:true},magnetTip:{shooters:true},halfGreatsword:{crowd:true},antennaBlade:{crowd:true},glassSword:{crowd:true},rainbowPrismBlade:{crowd:true},shadowCloneBlade:{crowd:true},rearGuardWings:{crowd:true},angleLockSpin:{crowd:true},moonBlade:{crowd:true},shotAbsorbBlade:{augments:['parry'],shooters:true},trinityBlades:{augments:['vitalSplit'],crowd:true},constellationLink:{augments:['extraBlade','vitalSplit'],crowd:true},suicideSatellite:{augments:['extraBlade'],boss:true,crowd:true},shieldSatellite:{augments:['extraBlade'],shooters:true},accelSatellite:{augments:['extraBlade'],crowd:true},reverseEdgeBlade:{crowd:true},reverseOrbit:{crowd:true},infiniteThrust:{far:true,crowd:true},bloodSword:{crowd:true,bigHit:true},contactCounterBlade:{crowd:true},windupClockBlade:{crowd:true},magneticSword:{crowd:true},sonicSword:{crowd:true},spinBoomerang:{crowd:true},fixedGiantBlade:{shooters:true,crowd:true},twinBladeMerge:{crowd:true},turretSwordMerge:{crowd:true},lightspeedSlash:{crowd:true},bladeResonance:{augments:['extraBlade'],crowd:true},legendarySword:{crowd:true},bladeEdgeConvert:{crowd:true},shotTreason:{shooters:true},decoyBackfire:{crowd:true},healerSteal:{crowd:true},shieldBreaker:{crowd:true},summonerSilence:{crowd:true},centipedeCut:{boss:true},pullStake:{boss:true},enemyClash:{crowd:true},trapReversal:{crowd:true},bossStagger:{boss:true},bewildered:{crowd:true},chargeBait:{crowd:true},mineDefuser:{crowd:true},enrageReversal:{boss:true},boomerangDrag:{crowd:true},reverseConfuse:{crowd:true},parryTaunt:{crowd:true},overloadReact:{augments:['kindling','lightning'],crowd:true},meltReact:{augments:['kindling','frostlet'],crowd:true},superconductReact:{augments:['frostlet','lightning'],crowd:true},triElementBlast:{augments:['kindling','frostlet','bleedingEdge'],crowd:true},
  lingeringTwin:{crowd:true},twinOrbitDetour:{crowd:true},shadowTwinBlade:{crowd:true},growingTwinBlades:{crowd:true},bladeDanceCycle:{crowd:true},houndTwinBlade:{crowd:true},myriadBladeDance:{crowd:true},decoyTurret:{crowd:true},throwTurret:{far:true},turretSupportFire:{crowd:true},boomerangPull:{far:true},ricochetBoomerang:{crowd:true},emptyHandWeight:{crowd:true},returnStrike:{crowd:true},
  staticCharge:{crowd:true},currentLink:{crowd:true},absoluteZero:{crowd:true},elementReverse:{crowd:true,shooters:true},blinkLightning:{crowd:true},powerZone:{crowd:true},explosiveBarrel:{crowd:true},jumpPad:{crowd:true},invulnBell:{crowd:true},campfire:{lowHp:.5,crowd:true},wallRebound:{crowd:true},allyStake:{crowd:true},floorDrawing:{crowd:true},shadowTrap:{crowd:true},mobileZone:{augments:['bladeRing'],crowd:true},zoneDetonate:{augments:['bladeRing'],crowd:true},giantPad:{crowd:true},zigzagRun:{shooters:true,crowd:true},circleMove:{crowd:true},driftSpark:{crowd:true},orbitMove:{crowd:true},tightrope:{crowd:true},decoySwap:{crowd:true},turretTeleport:{crowd:true},turretGate:{crowd:true},cloneSwap:{augments:['mirror'],shooters:true,crowd:true},
  slamPullRim:{crowd:true},crackedEarth:{crowd:true},wideSlam:{crowd:true},slamEcho:{crowd:true},quakeLine:{far:true,crowd:true},reboundSlam:{crowd:true},slamInterrupt:{crowd:true},fallingSlamBlades:{crowd:true},chargedSlam:{crowd:true},doubleTremor:{crowd:true},
  openWound:{crowd:true},chainStroke:{crowd:true},crossBurst:{crowd:true},carvedX:{boss:true},critRhythmCross:{augments:['critEdge'],crowd:true},lingeringScar:{crowd:true},crossNeedleBurst:{crowd:true},
  crossExecution:{enemyLowHp:.15,boss:true,crowd:true},thousandScars:{crowd:true},embeddedNeedles:{boss:true,crowd:true},heavyNeedles:{crowd:true},returningNeedles:{crowd:true},
  piercingNeedles:{crowd:true},homingNeedles:{crowd:true},needleDownpour:{crowd:true},threadBind:{crowd:true},needleCurtain:{crowd:true},endlessRain:{crowd:true},
  iaidoBlink:{crowd:true},iaidoFocus:{crowd:true},quietSheath:{far:true},iaidoTrail:{crowd:true},iaidoCircle:{crowd:true},iaidoCharge:{crowd:true},iaidoCounter:{shooters:true,crowd:true},iaidoChain:{enemyLowHp:.15,crowd:true},iaidoTimeSlow:{crowd:true},
  sawNest:{crowd:true},parryStance:{crowd:true},parryReach:{crowd:true},parryPerfectBeat:{crowd:true},ironStance:{boss:true},parryShotReflect:{shooters:true},parryExtend:{crowd:true},parryRage:{crowd:true},parryDance:{crowd:true},parryPayback:{boss:true},parryAbsolute:{boss:true},
  rearWall:{crowd:true},roundWall:{crowd:true},wallPinStun:{crowd:true},
  rootedTop:{augments:['top'],frozen:true,crowd:true},stepOffBlade:{augments:['runner'],crowd:true},markedRiposte:{augments:['riposte'],crowd:true},holdBreath:{augments:['firstBeat'],crowd:true},satelliteThrow:{augments:['extraBlade'],crowd:true},brinkRoar:{augments:['berserk'],lowHp:.65,crowd:true},
  sawLinger:{crowd:true},sawRoll:{crowd:true},sawReturn:{crowd:true},sawBounce:{crowd:true},sawRecallSlide:{crowd:true},sawGrow:{crowd:true},sawBleed:{boss:true},sawPierce:{crowd:true},
  dashCancel:{skills:['thrust'],cooldowns:true,crowd:true},dashGuard:{crowd:true},dashMark:{crowd:true},dashRefund:{crowd:true},dashSquad:{crowd:true},curveDash:{crowd:true},homingBoomerang:{crowd:true},sawPickup:{crowd:true},leapSlam:{crowd:true},markChainLeap:{enemyLowHp:.12,crowd:true},
  phoenixFeather:{augments:['critEdge'],nearDeath:true,crowd:true},delayedPain:{crowd:true},bloodSpellCast:{crowd:true},bloodCraver:{far:true},hitAccel:{crowd:true},vitalSplit:{crowd:true},shieldDump:{crowd:true},
  boomerangHover:{crowd:true},dashPathEcho:{crowd:true},parryWhiffWave:{crowd:true},blinkReturn:{crowd:true},spellSwapper:{crowd:true},comboBoomerangSaw:{crowd:true},comboIaidoSpin:{crowd:true},bossTransform:{crowd:true},ringMiniGame:{crowd:true},enemyShrinker:{crowd:true},giantGem:{crowd:true},buffRoulette:{crowd:true},miniMe:{crowd:true},shotConductor:{crowd:true},invertedControls:{crowd:true},bloodLottery:{crowd:true},skillCopier:{crowd:true},fateCoin:{crowd:true},goblinClub:{crowd:true},shadowLegion:{boss:true},catSpirit:{crowd:true},endlessTrail:{crowd:true},chaosBlade:{crowd:true},energyDrink:{crowd:true},
  guardianSpirit:{nearDeath:true},skillChainBurst:{crowd:true},reverseChainReset:{crowd:true},eraOfTurret:{crowd:true},eraOfBoomerang:{crowd:true},eraOfSmite:{crowd:true},eraOfWall:{crowd:true},eraOfIaido:{crowd:true},eraOfSaw:{crowd:true},eraOfCross:{augments:['critEdge'],crowd:true},perfectFinale:{boss:true,enemyLowHp:.08},magicBullet:{crowd:true},eyeOfTyphoon:{crowd:true},unlimitedBladeWorks:{crowd:true},oneStrikeKill:{boss:true},reverseRewind:{crowd:true},headwindReflect:{shooters:true},vortexEye:{crowd:true},breakFlow:{boss:true},reverseHarvest:{crowd:true},dizzyVortex:{crowd:true},tipWeight:{crowd:true},
  heavySteps:{crowd:true},earthPlant:{crowd:true},giantSlayerBlade:{boss:true},mountainSplitter:{crowd:true},spinInertia:{crowd:true},windbreakSpin:{shooters:true},sprintSpin:{crowd:true},centrifugalThrow:{crowd:true},emergencyBrake:{crowd:true},gearTeeth:{boss:true},accelLink:{crowd:true},mainspring:{crowd:true},whirlwindSaw:{crowd:true},stakePin:{boss:true},pierceLance:{crowd:true},rethrust:{boss:true},thousandSpears:{crowd:true},windPath:{crowd:true},flashSlash:{crowd:true},
  billiardKnockback:{augments:['knockback'],crowd:true},bladeSlide:{boss:true,crowd:true},uncooledBlood:{augments:['bloodlust'],crowd:true},overflowingCup:{augments:['vampLord'],crowd:true},electrified:{augments:['lightning'],crowd:true},gravityTarget:{augments:['gravityWell'],crowd:true},bannerRun:{augments:['warBanner'],crowd:true},sanctuaryFence:{augments:['sanctuary'],crowd:true},underUmbrella:{augments:['bladeRain'],shooters:true},execPreview:{augments:['execCircle'],crowd:true},doomReserve:{boss:true},titanSteps:{crowd:true},cycloneTail:{crowd:true},piercingExecute:{enemyLowHp:.15,crowd:true},followingAftershock:{crowd:true},returningFlames:{augments:['phoenix'],crowd:true},sheathStillness:{crowd:true},pullStitches:{augments:['xQ02'],boss:true},beatContinue:{crowd:true},aimedParry:{augments:['parry'],shooters:true},tipBindGravity:{augments:['gravity'],crowd:true},
  comboThrustDash:{crowd:true},comboIgniteFuel:{spells:['ignite','bloodFuel'],crowd:true},comboThrustBoomerang:{crowd:true},comboTwinTurret:{crowd:true},comboIaidoDash:{crowd:true},comboSawWall:{crowd:true},comboCrossNeedle:{crowd:true},comboBlinkSlam:{crowd:true},comboDecoyTurret:{crowd:true,shooters:true},passiveReverse:{crowd:true},skillEchoMark:{crowd:true},
  bluffGuard:{bigHit:true},scratchTicket:{crowd:true},russianNeedles:{crowd:true},doubleOrNothing:{boss:true},wildBoomerang:{crowd:true},prismBoomerang:{crowd:true},slotMachine:{crowd:true,boss:false},goldenCoinFlip:{crowd:true},cursedDice:{boss:true},highRoller:{crowd:true},wildCardSpell:{spells:true},casinoRoyale:{crowd:true},jackpotOverdrive:{crowd:true},persistentAim:{crowd:true},risingFervor:{crowd:true},
  endlessRush:{augments:['chainRush'],crowd:true},tempestEye:{augments:['tempest'],crowd:true},sawChainBurst:{augments:['xQ10'],crowd:true},bladeCorridor:{augments:['extraBlade','vitalSplit'],crowd:true},
  frozenGarden:{augments:['timeGarden'],shooters:true,crowd:true},criticalMass:{augments:['chainReaction'],crowd:true},silentStorm:{augments:['top','runner'],crowd:true},tipMastery:{augments:['tip','critTip'],crowd:true},
  devourShield:{augments:['vampire','spoils'],crowd:true},thermalShock:{augments:['kindling','frostlet'],crowd:true},counterRhythm:{augments:['toughen','riposte'],crowd:true},harvestFestival:{augments:['harvest','scent'],crowd:true},
  refluxCyclone:{augments:['cyclone','reverse'],crowd:true},quakeGiant:{augments:['quake','duration'],crowd:true},cannonCorpse:{augments:['knockback','corpseBomb'],crowd:true},triBladeFormation:{augments:['extraBlade','doubleEdge'],boss:true},
  sereneYard:{augments:['timeGarden','sanctuary'],crowd:true},twinEndBlink:{augments:['blinkStrike','xD01'],crowd:true},reflectOrbs:{augments:['orb','parry'],shooters:true},executionerEye:{augments:['guillotine','critExecute'],enemyLowHp:.2,crowd:true},
  kingOfBrink:{augments:['berserk','brink'],lowHp:.28,crowd:true},thunderLedger:{augments:['lightning','stormMath'],crowd:true},colossusDescent:{augments:['colossus','titanForm'],crowd:true},houndDash:{augments:['chainRush','hookStep'],crowd:true},
  hammerThrow:{crowd:true},yoyoEnemy:{crowd:true},
};

function fromDescription(text=''){
  const s={};
  if(/(^|[^적])\s?체력[^.]{0,8}(\d+)%\s?(이하|미만)/.test(text)&&!/체력이 \d+% 이하인 적/.test(text)){
    const pct=Number(text.match(/체력[^.]{0,8}?(\d+)%/)[1]);s.lowHp=Math.max(.1,pct/100-.05);
  }
  if(/체력이 \d+% 이하인 적|체력 \d+% 이하인 적/.test(text)){const pct=Number(text.match(/(\d+)% 이하인 적/)[1]);s.enemyLowHp=Math.max(.05,pct/100-.02);}
  if(/(\d+)마리|여러 적|주변 적 최대/.test(text))s.crowd=true;
  if(/보스|정예/.test(text))s.boss=true;
  if(/멈춰|가만히/.test(text))s.frozen=true;
  if(/투사체/.test(text))s.shooters=true;
  return s;
}

// -> {loadout, spells, augments, autoCodes, setup, situations:[label]}
export function scenarioFor(item,nameOf=id=>SPELLS.find(s=>s.id===id)?.name||id){
  if(item.section==='synergy'&&item.synergyPreset){
    const p=item.synergyPreset;
    const loadout=[...(p.skills||[]),...DEFAULT_SKILLS.filter(id=>!(p.skills||[]).includes(id))].slice(0,4);
    const spells=[...(p.spells||[]),...DEFAULT_SPELLS.filter(id=>!(p.spells||[]).includes(id))].slice(0,2);
    const autoCodes=[
      ...(p.skills||[]).slice(0,2).map(id=>SKILL_CODES[loadout.indexOf(id)]),
      ...(p.spells||[]).slice(0,1).map(id=>SPELL_CODES[spells.indexOf(id)]),
    ].filter(Boolean);
    const setup={loadout,spells,augments:[...(p.augments||[])],lv:10,hpmax:150,pack:4,enemyHp:1,boss:false,lowBoss:false,far:false,frozen:false,shooters:!!p.shooters};
    return {loadout,spells,augments:setup.augments,autoCodes,setup,hpRatio:1,cooldowns:false,levelUp:!!p.levelUp,situations:p.situations||[]};
  }
  const needs=item.section==='augment'?(item.requires||[]):[item.id];
  const extra={...fromDescription(item.description),...(OVERRIDES[item.id]||{})};
  const wantSkills=[...needs.filter(isSkill),...(extra.skills||[])],wantSpells=[...needs.filter(isSpell),...(extra.spells||[])];
  const loadout=[...wantSkills,...DEFAULT_SKILLS.filter(id=>!wantSkills.includes(id))].slice(0,4);
  const spells=[...wantSpells,...DEFAULT_SPELLS.filter(id=>!wantSpells.includes(id))].slice(0,2);
  // Augments with "A or B" need only one of them on the bar to cast.
  const castSkills=item.section==='augment'&&!item.requiresAll&&!extra.cooldowns?wantSkills.slice(0,1):wantSkills;
  const castSpells=item.section==='augment'&&!item.requiresAll&&castSkills.length?(extra.spells||[]):wantSpells;
  const autoCodes=[
    ...castSkills.map(id=>SKILL_CODES[loadout.indexOf(id)]),
    ...castSpells.map(id=>SPELL_CODES[spells.indexOf(id)]),
  ].filter(Boolean);
  const situations=[];
  const baseAugments=item.section==='augment'
    ?[...new Set([...prerequisiteAugments(item.id,extra.augments||[]),...(extra.augments||[]),item.id])]
    :[];
  const setup={loadout,spells,augments:baseAugments,lv:10,hpmax:150,pack:4,enemyHp:1,boss:false,lowBoss:!!extra.lowBoss,far:false,frozen:false,shooters:false};
  let hpRatio=1;
  if(extra.lowHp){hpRatio=extra.lowHp;situations.push(`${SITUATIONS.lowHp} (${Math.round(hpRatio*100)}%)`);}
  if(extra.nearDeath){hpRatio=.06;situations.push(SITUATIONS.nearDeath);}
  if(extra.enemyLowHp){setup.enemyHp=extra.enemyLowHp;situations.push(`${SITUATIONS.enemyLowHp} (${Math.round(extra.enemyLowHp*100)}%)`);}
  if(extra.crowd){setup.pack=7;situations.push(SITUATIONS.crowd);}
  if(extra.boss){setup.boss=true;situations.push(SITUATIONS.boss);}
  if(extra.far){setup.far=true;situations.push(SITUATIONS.far);}
  if(extra.frozen){setup.frozen=true;situations.push(SITUATIONS.frozen);}
  if(extra.shooters){setup.shooters=true;situations.push(SITUATIONS.shooters);}
  if(extra.variants){setup.variants=true;situations.push(SITUATIONS.variants);}
  if(extra.bigHit){setup.hpmax=60;situations.push(SITUATIONS.bigHit);}
  if(extra.levelUp)situations.push(SITUATIONS.levelUp);
  if(extra.spells)situations.push(`${extra.spells.map(nameOf).join('·')} 주문 자동 시전`);
  return {loadout,spells,augments:setup.augments,autoCodes,setup,hpRatio,cooldowns:!!extra.cooldowns,levelUp:!!extra.levelUp,situations};
}
