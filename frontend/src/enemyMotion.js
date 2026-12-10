// Enemy body animation driven by what the enemy is doing (docs/ENEMIES.md 1.6).
// Each sheet frame has a meaning (manifest frames_description): walk sheets step
// 0-1-2-1 through their neutral frame and stand on it; breathing/flapping sheets
// keep playing when the enemy stands still; attack poses show in windup, at the
// release moment (server `bodyActionAt`) and after. Static one-frame bodies get
// code motion instead: lift before a slam, squash on impact, recoil on a shot.
// Dust and muzzle flashes are short world-space particles drawn by mapdraw.

const WALK=[0,1,2,1];
const phaseClocks=new Map(); // id -> {phase, at}
const lastAction=new Map();  // id -> bodyActionAt already seen
const walking=new Map();     // id -> bool (speed hysteresis)
const lastArc=new Map();     // id -> {arc, rising}
const travelled=new Map();   // id -> {x, y, d}
const fxById=new Map();      // id -> [{kind, x, y, angle, born, life, size}]
let lastPrune=0;

function speedOf(e){return Math.hypot(e.vx||0,e.vy||0);}
// Starts stepping above 10px/s and stops below 5px/s, so slow strafers do not flicker.
function isWalking(e){
  const was=walking.get(e.id)||false,s=speedOf(e);
  const now=was?s>5:s>10;
  if(now!==was)walking.set(e.id,now);
  return now;
}
function cyc(seq,ms,time,offset){return seq[Math.floor((time+(offset||0))/ms)%seq.length];}
function phaseAge(e,now){
  const c=phaseClocks.get(e.id);
  return c&&c.phase===e.phase?Math.max(0,now-c.at):0;
}
function actionAge(e,now){return Number.isFinite(e.bodyActionAt)?now-e.bodyActionAt:-1;}
function aimOf(e){
  if(Number.isFinite(e.aimX)&&Number.isFinite(e.aimY)&&(e.aimX||e.aimY))return {x:e.aimX,y:e.aimY};
  const f=Number.isFinite(e.facing)?e.facing:Math.PI/2;
  return {x:Math.cos(f),y:Math.sin(f)};
}
function ease(t){t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);}

// Shooters: muzzle flash + body recoil (px) when the shot leaves.
const SHOOTERS={spitter:3,slagWarden:4,scrapper:6,masker:3,decoy:3,roller:4,bellows:4,windCaller:3,forge:5,
  seeder:2,snail:2,lancer:4,shotbug:3,alchemist:1.5,galewing:2,stormray:3,centipede:3,sickler:3};
// Heavy hitters: squash on the release moment.
const SLAMMERS=new Set(['bell','magnet','rubbleGuard','gateMarshal','skeleton','plateStriker','valveKnight',
  'gatekeeper','smith','knotstump','echoDrummer','clockJudge','pendulum','brood','sculptor','gardener','warden',
  'mortarHermit','bogroot','rootBinder','sporeShepherd','maestro','crab']);
// Windups that lift the body before the blow lands.
const LIFTERS=new Set(['rubbleGuard','gateMarshal','scrapCaptain','windCaller','gatekeeper','magnet','bell','valveKnight']);
// Windups that tremble while charging.
const SHAKERS=new Set(['charger','leech','chick','ventKeeper','clockhand','railRavager','knotstump','railCrawler','sabreSentinel','pendulum']);
// Fast moves that leave dust while they run and burst it where they start.
const DASHES={charger:'charge',shellback:'active',hound:'lunge',leech:'lunge',chick:'lunge',lancer:'dash',
  salamander:'dash',duelist:'dash',sculptor:'pushDash',railRavager:'charge',railCrawler:'run',centipede:'run',
  gatekeeper:'enrageDash',swordsaint:'dash',mite:'dash',masker:'maskDash',crab:'charge',mender:'retreat'};
function dashing(e){
  const p=DASHES[e.type];
  if(!p)return false;
  if(p==='maskDash')return e.maskDashLeft>0&&!(e.maskDashWarnLeft>0);
  if(p==='retreat')return speedOf(e)>320;
  if(e.type==='gatekeeper')return e.phase==='enrageDash'||e.phase==='guardRush';
  return e.phase===p;
}

const SEQ4=[0,1,2,3],SEQ6=[0,1,2,3,4,5];
const WINDUP_PHASES=new Set(['windup','slamWindup','dashWindup','waveWindup','waveReady',
  'guardPull','enrageDashWindup','enrageCrossWindup','echoTell','flankTell','windTell','boulderTell','turnWait']);
const IMPACT_PHASES=new Set(['active','dash','charge','charge1','charge2','glide','slash',
  'topple','plant','drop','pull','vent','venting','rooting','bump','slam1','slam2',
  'run','railTurn','coil','leapUp','lunge','dive','pushDash','guardCharge','guardRush',
  'enrageDash','wallDrop','intermission','bounce','exposed','cooled']);

function onceSheetFrame(e,spec,pa,aa,reduced){
  const n=spec.frames,last=n-1;
  if(reduced)return Math.min(last,Math.floor(n/2));
  const ph=e.phase;
  if(e.hopProgress>0)return Math.min(last,Math.floor(e.hopProgress*n));
  if(e.leapArc>0)return n>=6?(pa<120?1:pa<240?2:3):(pa<150?1:2);
  if(e.fuseLeft>0)return Math.min(last,Math.floor((1-Math.max(0,Math.min(1,e.fuseLeft/1200)))*n));
  if(e.maskDashWarnLeft>0)return pa<140?0:1;
  if(e.maskDashLeft>0)return n>=6?(pa<120?2:3):2;
  if(e.mending)return Math.floor(pa/160)%n;
  if(WINDUP_PHASES.has(ph))return pa<180?0:1;
  if(IMPACT_PHASES.has(ph))return n>=6?(pa<140?2:3):(pa<140?1:2);
  if(ph==='recover'||(aa>=0&&aa<550)){
    const t=aa>=0&&aa<550?aa:pa;
    if(n>=6)return t<110?3:t<230?4:5;
    return t<160?2:3;
  }
  const dur=spec.duration||n*160;
  return Math.min(last,Math.floor((pa/dur)*n));
}

function sheetKey(e,art,now){
  const ph=e.phase,aa=actionAge(e,now),pa=phaseAge(e,now);
  const acted=aa>=0&&aa<400,rec=ph==='recover'&&aa>=0&&aa<320,moving=isWalking(e);
  switch(art){
    case 'swordsaint':
      if(ph==='dashWindup'||ph==='dash')return 'swordsaintRainbowDash';
      if(ph==='slamWindup')return 'swordsaintFanSlam';
      if(ph==='windup'||ph==='waveReady'||ph==='waveWindup')return 'swordsaintCastThrust';
      break;
    case 'forge':
      if(ph==='charge'||ph==='bump')return 'forgeSteamCharge';
      if(ph==='vent'||ph==='cooled')return 'forgeCoreVent';
      if(ph==='windup'||acted)return 'forgeCoreCannon';
      break;
    case 'rootcrown':
      if(e.armor>1)return 'rootcrownExposed';
      if(ph==='windup'||ph==='active')return e.pattern===1?'rootcrownSeedSpawn':'rootcrownRootCast';
      break;
    case 'gatekeeper':case 'gatekeeperB':
      if(ph==='guardPull'||ph==='guardCharge'||ph==='guardRush'||ph==='enrageDashWindup'||ph==='enrageDash')return art+'ShieldRush';
      if(ph==='windup'||ph==='enrageCrossWindup'||rec)return art+'MaceSlam';
      break;
    case 'maestro':
      if(ph==='intermission'||((ph==='windup'||ph==='active'||rec)&&e.pattern===2))return 'maestroEncore';
      if(ph==='windup'||rec)return 'maestroConduct';
      break;
    case 'stormray':
      if(ph==='leapUp'||ph==='leapRecover')return 'stormrayDiveSlam';
      if(ph==='glide'||ph==='windup'||acted)return 'stormrayGlideFeathers';
      return 'stormrayFlyLoop';
    case 'crab':
      if(e.sutureLeft>0)return 'crabShellSuture';
      if(ph==='charge'||(ph==='windup'&&(e.patternKind==='charge'||e.patternKind==='slam')))return 'crabChargeSlam';
      if(ph==='windup'||rec)return 'crabClawSweep';
      break;
    case 'centipede':
      if(ph==='run'||ph==='railTurn'||ph==='coil'||ph==='dash')return 'centipedeRailCoil';
      if(ph==='windup'||acted)return (e.pattern%2)===1?'centipedeGlassSpit':'centipedePlateSlam';
      break;
    case 'bladedancer':
      if(e.unarmed)return 'bladedancerUnarmed';
      if(e.bladeDance||((ph==='windup'||ph==='recover')&&e.pattern===0))return 'bladedancerSpinSlash';
      if(ph==='windup'||ph==='recover')return 'bladedancerBladeThrow';
      if(ph==='hunt'&&moving)return 'bladedancerWalk';
      break;
    case 'scrapper':
      if(ph==='windup'||rec)return 'scrapperCannonFire';
      if(ph==='hunt'&&moving)return 'scrapperWalk';
      break;
    case 'gardener':
      if(ph==='windup'||rec)return 'gardenerThornCast';
      if(ph==='hunt'&&moving)return 'gardenerWalk';
      break;
    case 'valveKnight':
      if(ph==='vent'||ph==='cooled')return 'valveKnightSteamVent';
      if(ph==='hunt'&&moving)return 'valveKnightWalk';
      break;
    case 'scrapCaptain':
      if(ph==='active'||((ph==='windup'||ph==='recover')&&e.pattern===1))return 'scrapCaptainMaceSmash';
      if(ph==='windup'||rec)return 'scrapCaptainMortarBarrage';
      if(ph==='hunt'&&moving)return 'scrapCaptainWalk';
      break;
    case 'sabreSentinel':
      if(ph==='plant'||ph==='slash'||rec)return 'sabreSentinelBlinkSlash';
      if(ph==='hunt'&&moving)return 'sabreSentinelWalk';
      break;
    case 'warden':
      if(ph==='active'||acted)return 'wardenChainWhip';
      if(ph==='windup')return 'wardenStakeSlam';
      break;
    case 'alchemist':
      if(ph==='windup')return 'alchemistRingCast';
      if(acted)return 'alchemistPotionThrow';
      break;
    case 'smith':
      if(ph==='vent'||ph==='cooled')return 'smithOverheatVent';
      if(ph==='windup')return 'smithHammerSlam';
      break;
    case 'bogroot':
      if(ph==='windup'||rec)return e.pattern===0?'bogrootBogSpread':'bogrootRootPath';
      break;
    case 'slagWarden':
      if(ph==='windup'||rec)return 'slagWardenCannonBurst';
      if(ph==='hunt'&&moving)return 'slagWardenWalk';
      break;
    case 'ventKeeper':
      if(ph==='windup'||ph==='venting'||ph==='exposed')return 'ventKeeperRingVent';
      if(ph==='hunt'&&moving)return 'ventKeeperWalk';
      break;
    case 'rootBinder':
      if(ph==='windup'||ph==='rooting'||(ph==='recover'&&pa<300))return 'rootBinderGridBind';
      if(ph==='hunt'&&moving)return 'rootBinderWalk';
      break;
    case 'echoDrummer':
      if(ph==='windup'||ph==='echoTell'||rec)return 'echoDrummerDoubleBeat';
      if(ph==='hunt'&&moving)return 'echoDrummerWalk';
      break;
    case 'galeHunter':
      if(ph==='windup'||ph==='glide'||(ph==='recover'&&pa<350))return 'galeHunterArcGlide';
      break;
    case 'windCaller':
      if(ph==='windup'||ph==='pull'||(ph==='recover'&&aa>=0&&aa<350))return 'windCallerVortexBurst';
      if(ph==='hunt'&&moving)return 'windCallerWalk';
      break;
    case 'rubbleGuard':
      if(ph==='wallDrop'||ph==='boulderTell'||ph==='windup'||rec)return 'rubbleGuardBoulderRoll';
      if(ph==='hunt'&&moving)return 'rubbleGuardWalk';
      break;
    case 'railRavager':
      if(ph==='windup'||ph==='charge1'||ph==='turnWait'||ph==='charge2'||rec)return 'railRavagerLCharge';
      break;
    case 'plateStriker':
      if(ph==='slam1'||ph==='slam2'||ph==='windup'||ph==='flankTell'||rec)return 'plateStrikerAltSlam';
      break;
    case 'sporeShepherd':
      if(ph==='drop'||ph==='windTell'||ph==='windup'||(ph==='recover'&&aa>=0&&aa<330))return 'sporeShepherdPoisonLine';
      break;
    case 'gateMarshal':
      if(ph==='plant'||ph==='topple'||ph==='windup'||rec)return 'gateMarshalGateSummon';
      break;
    case 'mortarHermit':
      if(ph==='windup'||ph==='bounce'||ph==='exposed'||acted)return 'mortarHermitRicochetFire';
      if(ph==='hunt'&&moving)return 'mortarHermitWalk';
      break;
    case 'pendulum':
      if(ph==='windup'||ph==='active'||acted)return 'pendulumAxeSweep';
      if(moving)return 'pendulumWalk';
      break;
    case 'clockhand':
      if(ph==='windup'||ph==='active'||acted)return 'clockhandTickSlash';
      if(moving)return 'clockhandWalk';
      break;
    case 'bellows':
      if(ph==='windup'||ph==='active'||acted)return 'bellowsFlameBlast';
      if(moving)return 'bellowsWalk';
      break;
    case 'galewing':
      if(ph==='windup'||ph==='active'||acted)return 'galewingCrosswindSlash';
      return 'galewingFlyLoop';
    case 'railCrawler':
      if(ph==='windup'||ph==='dash'||ph==='coil'||ph==='charge'||acted)return 'railCrawlerRailDashCoil';
      return 'railCrawlerCrawlLoop';
    case 'stake':return 'stakePulse';
    case 'rootlet':return 'rootletPulse';
    case 'sabreBlade':return 'sabreBladeVibrate';
    case 'marshalGate':return 'marshalGateSlam';
    case 'rubbleWall':return 'rubbleWallDrop';
    case 'spinner':return 'spinnerOrbitSlash';
    case 'charger':
      if(ph==='charge'||ph==='windup'||acted)return 'chargerChargeDash';
      break;
    case 'stalker':
      if(moving||ph==='lunge')return 'stalkerSprintLunge';
      break;
    case 'bomber':
      if(e.fuseLeft>0)return 'bomberFuseSwell';
      break;
    case 'spitter':
      if(ph==='windup'||acted)return 'spitterShotFire';
      break;
    case 'splitter':
      if(e.hopProgress>0||acted)return 'splitterCrystalHop';
      break;
    case 'mite':
      if(e.hopProgress>0||acted||ph==='windup')return 'miteBouncePounce';
      break;
    case 'lancer':
      if(ph==='windup'||acted)return 'lancerSpearThrow';
      break;
    case 'sickler':
      if(ph==='windup'||acted)return 'sicklerSickleThrow';
      break;
    case 'roller':
      if(ph==='windup'||acted)return 'rollerWheelLaunch';
      break;
    case 'salamander':
      if(ph==='windup'||ph==='active'||acted)return 'salamanderFlameBreath';
      break;
    case 'balloon':
      if(ph==='windup'||acted)return 'balloonBombDrop';
      break;
    case 'shroom':
      if(ph==='windup'||acted)return 'shroomSporeBlink';
      break;
    case 'seeder':
      if(ph==='windup'||acted)return 'seederSeedScatter';
      break;
    case 'knotstump':
      if(e.armor>1)return 'knotstumpExposed';
      if(ph==='windup'||acted)return 'knotstumpRootBurst';
      break;
    case 'brood':
      if(ph==='windup'||acted)return 'broodEggLay';
      break;
    case 'shellback':
      if(ph==='charge'||ph==='windup'||acted)return 'shellbackShellRam';
      break;
    case 'banner':
      if(ph==='windup'||acted)return 'bannerRallyWave';
      break;
    case 'bell':
      if(ph==='windup'||acted)return 'bellRingShockwave';
      break;
    case 'masker':
      if(e.maskDashWarnLeft>0||e.maskDashLeft>0||ph==='windup'||acted)return 'maskerMaskCast';
      break;
    case 'herald':
      if(ph==='windup'||acted)return 'heraldHornCall';
      break;
    case 'lantern':
      if(ph==='windup'||acted)return 'lanternOpenPulse';
      break;
    case 'flea':
      if(e.leapArc>0||ph==='windup'||acted)return 'fleaDoubleLeap';
      break;
    case 'hound':
      if(ph==='lunge'||ph==='windup'||acted)return 'houndBleedBite';
      break;
    case 'snail':
      if(ph==='windup'||acted)return 'snailFrostSlide';
      break;
    case 'mender':
      if(e.mending||ph==='windup'||acted)return 'menderSutureHeal';
      break;
    case 'shotbug':
      if(ph==='windup'||acted)return 'shotbugShardBlast';
      break;
    case 'leech':
      if(e.hopProgress>0||ph==='lunge'||ph==='windup'||acted)return 'leechOrbitLunge';
      break;
    case 'chick':
      if(ph==='windup'||ph==='dive'||acted)return 'chickDiveSwoop';
      break;
    case 'magnet':
      if(ph==='windup'||rec)return 'magnetPullSlam';
      break;
    case 'skeleton':
      if(ph==='windup'||acted)return 'skeletonBoneRing';
      break;
    case 'skeletonCore':
      if(aa>=0&&aa<320)return 'skeletonCollapse';
      break;
    case 'sculptor':
      if(ph==='windup'||ph==='pushDash'||acted)return 'sculptorPillarPush';
      if(ph==='hunt'&&moving)return 'sculptorWalk';
      break;
    case 'sapling':
      if(ph==='windup'||acted)return 'saplingVineShot';
      break;
    case 'duelist':
      if(ph==='hunt'&&moving)return 'duelistWalk';
      if(ph==='dash')return 'duelistDash';
      if(ph==='windup'||ph==='recover')return e.tech===1?'duelistDash':e.tech===2?'duelistWave':'duelistSlash';
      break;
    case 'clockJudge':
      // The server flips `pattern` at the strike, so windup reads the next attack and the rest the last one.
      if(ph==='windup')return e.pattern===1?'clockJudgeShockwave':'clockJudgeThrust';
      if(ph==='active'||ph==='recover')return e.pattern===1?'clockJudgeThrust':'clockJudgeShockwave';
      return 'clockJudgeWalk';
    default:break;
  }
  return art;
}

// Frame for the enemy's sheet, or null to keep mapdraw's own rule.
function frameFor(e,art,spec,time,now,reduced,offset){
  if(!spec||spec.frames<2)return null;
  const pa=phaseAge(e,now),aa=actionAge(e,now),acted=aa>=0&&aa<550;
  const moving=isWalking(e),ph=e.phase;
  const walk=ms=>reduced?1:cyc(WALK,ms,time,offset);
  const loop=(seq,ms)=>reduced?seq[0]:cyc(seq,ms,time,offset);
  switch(art){
    case 'gatekeeperMace':case 'gatekeeperBMace':case 'magnetSlam':case 'gateMarshalMace':
      return ph==='windup'?0:1;
    case 'rootBinder':
      if(ph==='windup')return 1;
      if(ph==='rooting')return 2;
      if(ph==='recover'&&pa<240)return 3;
      return 0;
    case 'windCaller':
      if(ph!=='recover'||aa<0)return 0;
      return aa<150?1:aa<300?2:0;
    case 'rubbleGuard':
      if(ph==='windup')return 0;
      return ph==='recover'&&aa>=0&&aa<180?1:2;
    case 'chick':
      if(ph==='windup')return 2;
      if(ph==='lunge')return 1;
      return loop([0,1,2,1],100);
    case 'skeletonCollapse':
      return reduced||aa>=200?2:aa>=85?1:0;
    case 'knotstumpExposed':return loop([0,1],200);
    case 'sporeShepherdThrow':
      return ph==='windup'?0:aa<165?1:2;
    case 'mortarHermitWalk':case 'sculptorWalk':return loop([0,1],120);
    case 'duelistWalk':return loop([0,1,2,3,4,5,6,7],spec.duration/spec.frames);
    case 'duelistSlash':
      if(ph==='windup')return pa<220?0:1;
      return pa<70?2:pa<300?3:pa<470?4:5;
    case 'duelistDash':
      if(ph==='windup')return pa<470?0:1;
      if(ph==='dash')return pa<70?1:2;
      return 3;
    case 'duelistWave':
      if(ph==='windup')return pa<220?0:1;
      return pa<300?2:3;
    case 'clockJudgeWalk':return moving?loop([0,1,2,3,4,5],spec.duration/spec.frames):2;
    case 'clockJudgeThrust':
      if(ph==='windup')return pa<130?0:1;
      // Frames 2-3 have no sword: the giant thrust blade is drawn separately.
      if(ph==='active')return pa<120?2:3;
      return pa<350?4:5;
    case 'clockJudgeShockwave':
      if(ph==='windup')return pa<200?0:pa<420?1:2;
      if(ph==='active')return 3;
      return pa<450?4:5;
    case 'cannon':
      if(aa>=80&&aa<185)return 2;
      if(aa>=185&&aa<300)return reduced?0:3;
      return e.bodyWindupUntil>now?1:0;
    case 'railRavager':
      if(ph==='windup')return 1;
      return moving?loop([0,1,2,1],90):1;
    case 'splitter':
      if(e.hopProgress>.86)return 2;
      if(e.hopProgress!=null&&e.hopProgress<.33)return 1;
      return 0;
    case 'spinner':return moving?walk(140):1;
    case 'charger':
      if(ph==='windup')return 0;
      if(ph==='charge')return 1;
      if(ph==='recover')return 2;
      return moving?loop([2,0],250):2;
    case 'stalker':return walk(e.phase==='hunt'&&speedOf(e)>160?80:110);
    case 'bomber':return loop(WALK,ph==='fuse'?Math.max(55,Math.min(140,(e.fuseLeft||900)/7)):120);
    case 'spitter':
      if(acted&&aa<90)return 1;
      if(acted&&aa<240)return 2;
      return ph==='aim'&&pa>380?1:0;
    case 'mite':return moving?walk(120):1;
    case 'shellback':
      if(ph==='windup'||ph==='recover')return 1;
      if(ph==='active')return loop([0,2],70);
      return moving?walk(120):1;
    case 'sickler':
      if(ph==='windup')return 0;
      return moving?walk(120):1;
    case 'flea':{
      const arc=e.leapArc||0,prev=lastArc.get(e.id);
      const rising=prev?arc>prev.arc+1e-4||(Math.abs(arc-prev.arc)<1e-4&&prev.rising):true;
      lastArc.set(e.id,{arc,rising});
      if(arc>0)return rising?1:2;
      if(ph==='windup')return pa<120?2:0;
      if(ph==='recover'&&pa<160)return 2;
      return 0;
    }
    case 'shroom':
      if(ph==='windup')return pa<150?0:1;
      if(ph==='recover')return pa<220?2:0;
      return moving?loop([0,2],240):loop([0,2],540);
    case 'lantern':
      if(ph==='open')return pa<120?1:2;
      return 0;
    case 'leech':
      if(ph==='windup')return 0;
      if(ph==='lunge')return 1;
      if(ph==='recover'&&pa<200)return 2;
      if(e.hopProgress!=null&&e.hopProgress<1)return e.hopProgress<.3?1:e.hopProgress<.65?2:0;
      return loop([0,2],moving?160:260);
    case 'bell':
      if(acted&&aa<200)return 1;
      if(ph==='windup')return walk(110);
      return walk(moving?200:260);
    case 'banner':return moving?walk(150):loop([1,2],480);
    case 'bannerFlag':return loop(WALK,160);
    case 'mender':
      if(e.mending)return loop([0,0,1,0],200);
      return moving?loop([1,2,1,0],140):loop([0,1],480);
    case 'brood':
      if(ph==='windup')return 1;
      if(acted&&aa<240)return 2;
      return moving?walk(140):loop([0,1],480);
    case 'egg':{
      if(e.hatchLeft==null)return null;
      return e.hatchLeft>820?0:e.hatchLeft>330?1:2;
    }
    case 'magnet':
      if(acted&&aa<260&&ph!=='windup'&&ph!=='pull')return 0;
      if(ph==='pull')return pa<800?1:loop([1,2],360);
      if(ph==='windup')return 2;
      return moving?loop([0,2],360):0;
    case 'seeder':
      if(ph==='windup')return 1;
      if(acted&&aa<260)return 2;
      return walk(moving?160:220);
    case 'roller':return moving?loop([0,1,0,2],150):0;
    case 'shotbug':
      if(ph==='windup')return pa>450?1:0;
      if(ph==='active')return pa<130?1:2;
      if(ph==='recover')return pa<150?2:0;
      return 0;
    case 'hound':
      if(ph==='windup')return 1;
      if(ph==='lunge')return 2;
      if(ph==='recover')return pa<200?1:0;
      return moving?walk(105):0;
    case 'skeleton':
      if(ph==='windup')return pa<600?1:0;
      if(ph==='active')return 2;
      return moving?walk(160):1;
    case 'salamander':
      if(ph==='dash')return 1;
      if(ph==='active')return 2;
      return moving?walk(180):1;
    case 'sculptor':
      if(ph==='windup')return 1;
      if(ph==='pushDash')return 2;
      if(ph==='recover')return pa<250?2:0;
      return 0;
    case 'herald':
      if(ph==='signal')return 1;
      if(acted&&aa<260)return 2;
      return 0;
    case 'balloon':return walk(200);
    case 'balloonPart':return walk(270);
    case 'snail':
      if(acted&&aa<160)return 0;
      return moving?walk(200):1;
    case 'masker':
      if(e.maskDashLeft>0&&!(e.maskDashWarnLeft>0))return loop([0,2],90);
      return moving&&ph==='hunt'?walk(130):1;
    case 'warden':
      if(ph==='windup')return 2;
      if(ph==='active')return 0;
      return moving&&ph==='hunt'?walk(200):1;
    case 'alchemist':
      if(ph==='recover')return 2;
      if(acted&&aa<200)return loop([0,2],120);
      if(ph==='windup')return 0;
      return moving?walk(140):loop([1,2],420);
    case 'smith':
      if(ph==='windup')return 1;
      if(ph==='vent'||ph==='cooled')return 0;
      return moving?loop([0,2],240):0;
    case 'sapling':return walk(270);
    case 'ventKeeper':
      if(ph==='windup')return loop([0,1],120);
      if(ph==='venting')return 1;
      if(ph==='exposed')return pa<120?1:pa<240?2:0;
      return 0;
    case 'slagWarden':
      if(ph==='windup')return loop([0,1],140);
      return null;
    case 'sporeShepherd':
      if(ph==='windup')return 1;
      if(acted&&aa<260)return 2;
      return walk(200);
    case 'gateMarshal':
      if(ph==='windup')return 1;
      return moving&&ph==='hunt'?walk(150):1;
    case 'echoDrummer':
      if(ph==='windup'||ph==='echoTell')return acted&&aa<150?1:0;
      return null;
    case 'galeHunter':
      if(ph==='windup')return 0;
      if(ph==='glide')return 1;
      if(ph==='recover'&&pa<350)return 2;
      return walk(160);
    case 'mortarHermit':return acted&&aa<110?1:0;
    case 'plateStriker':
      if(ph==='windup'||ph==='flankTell')return acted&&aa<220?2:1;
      if(acted&&aa<260)return 2;
      return moving?loop([0,2],240):0;
    case 'swordsaint':return walk(320);
    case 'forge':
      if(acted&&aa<180)return 2;
      if(ph==='windup'||ph==='vent')return 1;
      if(ph==='charge')return walk(130);
      if(ph==='bump')return 2;
      return walk(moving?240:380);
    case 'lancer':return ph==='dash'?loop([1,3],80):null;
    case 'crab':
      if(ph==='windup')return 1;
      if(ph==='charge')return walk(120);
      return moving?walk(200):1;
    case 'bogroot':
      if(ph==='windup')return 0;
      if(acted&&aa<150)return 2;
      if(ph==='recover')return 0;
      return moving?walk(340):1;
    case 'rootcrown':return null;
    case 'rootcrownExposed':return loop([0,1],400);
    case 'knot':return ph==='windup'?1:walk(480);
    case 'stormray':
      if(ph==='glide')return 2;
      if(acted&&aa<300)return Math.min(2,Math.floor(aa/100));
      if(ph==='leapUp')return walk(100);
      return walk(moving&&ph==='hunt'?140:200);
    case 'maestro':
      if(acted&&aa<260)return 2;
      if(ph==='windup')return 1;
      return 0;
    case 'resobell':
      if(acted&&aa<220)return 1;
      return walk(330);
    case 'centipede':
      if(ph==='run')return 2;
      if(ph==='coil')return loop([0,1],300);
      if(acted&&aa<200)return 2;
      if(ph==='windup')return 1;
      return 0;
    case 'segment':{
      if(reduced)return 1;
      const t=travelled.get(e.id);
      if(!t){travelled.set(e.id,{x:e.x,y:e.y,d:(offset||0)%64});return 1;}
      const step=Math.hypot(e.x-t.x,e.y-t.y);
      if(step<200)t.d+=step;
      t.x=e.x;t.y=e.y;
      return speedOf(e)>5?WALK[Math.floor(t.d/16)%4]:1;
    }
    case 'galewing':return null;
    default:
      if(spec.frames>=4){
        if(spec.mode==='loop')return loop(spec.frames===4?SEQ4:SEQ6,spec.duration/spec.frames);
        if(spec.mode==='once')return onceSheetFrame(e,spec,pa,aa,reduced);
      }
      return null;
  }
}

// Code motion layered on the body (screen space, before the sprite turns).
function bodyMotion(e,time,now,reduced){
  const m={dx:0,dy:0,sx:1,sy:1};
  if(reduced)return m;
  const t=e.type,ph=e.phase,pa=phaseAge(e,now),aa=actionAge(e,now),aim=aimOf(e);
  if(aa>=0&&aa<170&&SHOOTERS[t]){
    const k=SHOOTERS[t]*(1-aa/170);
    m.dx-=aim.x*k;m.dy-=aim.y*k;
  }
  if(aa>=0&&aa<240&&SLAMMERS.has(t)){
    const k=1-aa/240;
    m.sx*=1+.09*k;m.sy*=1-.11*k;m.dy+=3*k;
  }
  // scrapCaptain: mortar recoil on the barrage (pattern 0), squash on the hammer smash (pattern 1).
  if(t==='scrapCaptain'&&aa>=0&&aa<240){
    if(e.pattern===1){const k=1-aa/240;m.sx*=1+.09*k;m.sy*=1-.11*k;m.dy+=3*k;}
    else if(aa<170){const k=5*(1-aa/170);m.dx-=aim.x*k;m.dy-=aim.y*k;}
  }
  if(ph==='windup'&&LIFTERS.has(t)){
    const k=ease(pa/650);
    m.dy-=6*k;m.sy*=1+.05*k;m.sx*=1-.02*k;
  }
  if(ph==='windup'&&SHAKERS.has(t)){
    const k=Math.min(1,pa/400);
    m.dx+=Math.sin(time/26+(e.seed||0))*1.6*k;
    if(t==='railRavager'||t==='sabreSentinel'||t==='charger'){m.dx-=aim.x*5*ease(pa/600);m.dy-=aim.y*5*ease(pa/600);}
  }
  if(t==='bellows'&&ph==='windup'){const k=ease(pa/600);m.sx*=1+.12*k;m.sy*=1-.08*k;}
  if(t==='shellback'&&ph==='windup'){const k=ease(pa/700);m.sy*=1-.08*k;m.sx*=1+.04*k;}
  if(t==='rootBinder'){
    if(ph==='windup'){const k=ease(pa/850);m.sy*=1-.09*k;m.sx*=1+.07*k;m.dy+=3*k;}
    else if(ph==='rooting'){const k=Math.max(0,1-pa/220);m.sy*=1+.08*k;m.dy-=5*k;}
  }
  if(t==='clockJudge'&&ph==='active'&&pa<160){const k=1-pa/160;m.dx+=aim.x*8*k;m.dy+=aim.y*8*k;}
  if(t==='sabreSentinel'&&(ph==='active'||ph==='secondTell')&&pa<200){const k=1-pa/200;m.dx+=aim.x*7*k;m.dy+=aim.y*7*k;}
  if(t==='pendulum'&&ph==='active'&&pa<180){const k=1-pa/180;m.dx-=aim.x*4*k;m.dy-=aim.y*4*k;}
  if(t==='scrapCaptain'&&ph==='recover'&&pa<200&&e.pattern===1){const k=1-pa/200;m.sy*=1-.1*k;m.sx*=1+.08*k;m.dy+=4*k;}
  if((t==='railCrawler'||t==='centipede'||t==='segment')&&ph==='coil'){m.sy*=.9;m.sx*=1.04;}
  if(t==='knotstump'&&e.armor>1){m.sy*=.92;m.dy+=4;}
  if(t==='valveKnight'&&ph==='cooled'){m.dy+=3;m.sy*=.95;}
  if(t==='lantern'&&ph==='open'&&pa>=550&&pa<700){const k=Math.sin((pa-550)/150*Math.PI);m.sx*=1+.12*k;m.sy*=1+.12*k;}
  if(t==='rootcrown'||t==='rootlet'||t==='knotstump'){
    const b=Math.sin(time/(t==='rootlet'?350:255)+(e.seed||0));m.sx*=1+.012*b;m.sy*=1+.018*b;
  }
  if(t==='galewing'){
    // No wing frames yet: flap by squeezing the spread wings.
    const ms=ph==='windup'?55:speedOf(e)>10?85:120;
    const f=Math.sin(time/ms+(e.seed||0));
    const fold=ph==='recover'&&pa<160?Math.sin(pa/160*Math.PI):0;
    m.sx*=(ph==='active'?1.1:1+.12*f)*(1-.3*fold);m.sy*=1-.05*f;m.dy-=2*Math.sin(time/450);
  }
  if(t==='chick'){const f=Math.sin(time/70+(e.seed||0));m.sx*=1+.08*f;m.sy*=1-.04*f;}
  if(t==='egg'&&e.hatchLeft!=null){const k=Math.max(0,1-e.hatchLeft/700);m.sx*=1+.05*k*Math.sin(time/40);}
  return m;
}
function applyBodyMotion(ctx,e,time,now,reduced){
  const m=bodyMotion(e,time,now,reduced);
  if(m.dx||m.dy)ctx.translate(m.dx,m.dy);
  if(m.sx!==1||m.sy!==1)ctx.scale(m.sx,m.sy);
}

function pushFx(id,f){
  let list=fxById.get(id);
  if(!list)fxById.set(id,list=[]);
  if(list.length<24)list.push(f);
}
function dust(e,now,angle,size,count,spread){
  for(let i=0;i<count;i++){
    const a=angle+(i-(count-1)/2)*(spread||.5)+(Math.random()-.5)*.3;
    pushFx(e.id,{kind:'dust',x:e.x+Math.cos(a)*e.r*.4,y:e.y+e.r*.45+Math.sin(a)*e.r*.2,angle:a,born:now,life:380+Math.random()*160,size:size*(.75+Math.random()*.5)});
  }
}

// Watches phases and release moments; call once per drawn enemy per frame.
function trackEnemyMotion(e,now,reduced){
  const clock=phaseClocks.get(e.id);
  const entered=!clock||clock.phase!==e.phase;
  if(entered)phaseClocks.set(e.id,{phase:e.phase,at:now,seen:now});else clock.seen=now;
  const back=Math.atan2(-(e.vy||0),-(e.vx||0));
  const isDash=dashing(e);
  if(!reduced&&clock){
    if(entered&&isDash)dust(e,now,back,e.r*.55,5,.45);
    // Landing / braking: the run or leap just ended.
    const was=clock.phase;
    if(entered&&!isDash&&(was===DASHES[e.type]||(e.type==='flea'&&(was==='leap'||was==='jump'))||(e.type==='galeHunter'&&was==='glide'))){
      dust(e,now,Math.atan2(e.vy||0,e.vx||0)+Math.PI,e.r*.5,6,1.05);
    }
  }
  if(!reduced&&isDash){
    const list=fxById.get(e.id),last=list&&list.length?list[list.length-1].born:0;
    if(now-last>70)dust(e,now,back,e.r*.32,1,0);
  }
  if(Number.isFinite(e.bodyActionAt)&&lastAction.get(e.id)!==e.bodyActionAt){
    lastAction.set(e.id,e.bodyActionAt);
    if(!reduced&&now-e.bodyActionAt<200){
      if(SHOOTERS[e.type]){
        const aim=aimOf(e),reach=e.r+8;
        pushFx(e.id,{kind:'flash',x:e.x+aim.x*reach,y:e.y+aim.y*reach,angle:Math.atan2(aim.y,aim.x),born:now,life:150,size:Math.max(10,e.r*.55)});
      }
      if(SLAMMERS.has(e.type))dust(e,now,0,e.r*.5,8,Math.PI/4);
    }
  }
  if(now-lastPrune>4000){
    lastPrune=now;
    for(const [id,c] of phaseClocks)if(now-c.seen>4000){
      phaseClocks.delete(id);lastAction.delete(id);walking.delete(id);lastArc.delete(id);travelled.delete(id);fxById.delete(id);
    }
  }
}

// layer 'ground' draws dust under the body, 'air' draws flashes over it.
function drawEnemyMotionFx(ctx,id,ox,oy,now,layer){
  const list=fxById.get(id);
  if(!list||!list.length)return;
  ctx.save();
  for(let i=list.length-1;i>=0;i--){
    const f=list[i],age=(now-f.born)/f.life;
    if(age>=1||age<0){list.splice(i,1);continue;}
    if((f.kind==='dust')!==(layer==='ground'))continue;
    const x=ox+f.x,y=oy+f.y;
    if(f.kind==='dust'){
      const drift=age*f.size*1.4,r=f.size*(.45+.75*age);
      ctx.globalAlpha=.5*(1-age);
      ctx.fillStyle='#b9a58a';
      ctx.beginPath();ctx.arc(x+Math.cos(f.angle)*drift,y+Math.sin(f.angle)*drift*.6-age*4,r,0,Math.PI*2);ctx.fill();
    }else{
      // Enemy shots flash red-orange (docs/EFFECT_DESIGN.md 4).
      const r=f.size*(1+.6*age);
      ctx.globalAlpha=1-age;
      const g=ctx.createRadialGradient(x,y,0,x,y,r);
      g.addColorStop(0,'rgba(255,244,214,.95)');g.addColorStop(.4,'rgba(255,140,80,.75)');g.addColorStop(1,'rgba(255,70,50,0)');
      ctx.fillStyle=g;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();
      ctx.strokeStyle='rgba(255,200,140,.9)';ctx.lineWidth=2;ctx.lineCap='round';
      for(let k=-1;k<=1;k++){
        const a=f.angle+k*.5,l=r*(k?1.1:1.7);
        ctx.beginPath();ctx.moveTo(x+Math.cos(a)*r*.3,y+Math.sin(a)*r*.3);ctx.lineTo(x+Math.cos(a)*l,y+Math.sin(a)*l);ctx.stroke();
      }
    }
  }
  if(!list.length)fxById.delete(id);
  ctx.restore();
}

module.exports={sheetKey,frameFor,bodyMotion,applyBodyMotion,trackEnemyMotion,drawEnemyMotionFx,phaseAge,isWalking,WALK};
