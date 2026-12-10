const {META,PLAYER_BASE,AUGMENT_VALS,modifiers,stats,hpCap,levelToThreat,timeToThreat,threatStartMs,pveWaveMs,xpForLevel,SPELLS,SKILLS,kitOf,worldLimit,BASE_RULES,PVE_DIFFICULTIES,normalizeDifficulty,bowlingBallActive,FAN_SPREAD_BLADE}=require('../../../frontend/src/gameRules');
const contracts=require('./contracts');
const rules=require('../../../frontend/src/gameRules');
const cooldownSync=require('./cooldownSync');
const V=AUGMENT_VALS;
const {CollisionWorld,ENEMY_PUSHBACK}=require('./collisions');
const augmentProgress=require('./augmentProgress');
const dpsPractice=require('./dpsPractice');
const bestiary=require('./bestiary');
const {install:installVariants,VARIANTS,GIANT,attackRange}=require('./variants');
const geometry=require('../../../frontend/src/hazardGeometry');
const {arenaExtents,clampArenaPoint,limitArenaVelocity,firstCircleHit,stageArena,playerHurtbox,circleTouchesBox,firstCircleBoxHit}=require('../../../frontend/src/arenaGeometry');
const {bossArenaProfile}=require('./bossArenas');
const {orbitalBladePose,bladeHazardType,hazardBladePose,shotBladePose,bladeTouches,bladeTouchesBox,bladeTouchesSword}=require('../../../frontend/src/enemyWeaponGeometry');
const {preparePlayerAttackWeapon,playerWeaponTouches,playerWeaponContact}=require('../../../frontend/src/playerWeaponGeometry');
const ATTACK_KNOCKBACK=260;
// A blade resting on an enemy (thrust, slow spin) may strike again after this.
const REHIT_MS=500;
// Sword poses carry the server time of the enemies on the player's screen
// (vt); hits are checked against enemies rewound to that time, at most this far.
// On phones a pose reaches the server view delay (up to 200ms) + a round trip
// + the wait for the previous attack packet after it was drawn, which often
// passed 450ms; the clamp then tested enemies far from where they were drawn.
const REWIND_MS=1000;
// Keep launch momentum separate from AI steering. Returning to pursuit takes
// roughly half a second after stagger, instead of resuming at full speed.
const PUSH_DRAG=2.2,MOVE_RECOVERY=4;
// Preserve the opening through the first boss (threat 5), then multiply by
// the same factor per threat step to reach one quarter at threat 20.
const PVE_PUSH_FULL_THROUGH=5,PVE_PUSH_MIN_AT=20,PVE_PUSH_MIN_SCALE=.25;
const PVP_BOSS_EVERY_MS=120000;
const BOMB_DAMAGE=26,SPIT_DAMAGE=14,SPIT_CHARGED_DAMAGE=SPIT_DAMAGE*2;
// 광역 흡수 counts a circle hazard as an area burst only when it lands in one beat;
// lingering fields (poison pools, fire, slow mud) are not absorbable.
const AOE_BURST_MS=300;
const BOMB_KNOCKBACK=750;// bomber blast push on the player (base ATTACK_KNOCKBACK is 260)
const BOMB_RADIUS=155,BOMB_TRIGGER=50,BOMB_FUSE_MS=900,SPIT_AIM_MS=550,SPIT_EVERY_MS=2300,SPIT_SPEED=260,SPIT_FAST_SPEED=SPIT_SPEED*2;
const spitterCharged=e=>e.hp<=e.hpmax*.5;
const BOSS_VACUUM_MS=1000;
const PVE_BOSS_SPAWN_INTERVAL_MS=5000;
const PVE_BOSS_REST_MS=5000;
const FIELD_EVENTS=['rush','convoy','blood','ward'];
const FIELD_EVENT_ENEMIES=['stalker','mite','leech','flea'];
const ENEMY_SPAWN_FX_MS=700;
const ENEMY_SPAWN_IDLE_MS=500;
const BOSS_RING_R=560,BOSS_RING_SHRINK_MS=3500;
// Enemy shots that fly through iron pillars: arcing, returning or tethered kinds.
const SHOT_WALL_EXEMPT=new Set(['sickle','sabreWave','spear','poison','cannonball','guardianOrb']);
const worldEdge=(mode)=>worldLimit(mode);
// Leash: beyond LEASH_FROM an ordinary enemy is moved to LEASH_TO..+LEASH_SPREAD from the player.
const LEASH_FROM={pve:1150,pvp:1400},LEASH_TO=820,LEASH_SPREAD=100,LEASH_MIN=700;
const clampWorld=(v,mode,r=0)=>Math.max(-worldEdge(mode)+r,Math.min(worldEdge(mode)-r,v));
const STALKER_RANGE=520,STALKER_RAMP_RATE=60,STALKER_MAX_EXTRA=400,STALKER_MAX_SPEED=520;
const SPLITTER_HOP_MS=1050,SPLITTER_DRAG=1.5,SPLITTER_BURST=5.4;
const MITE_HOP_MS=380,MITE_DRAG=4.2,MITE_BURST=2.2;
// PvE pressure (playtest 2026-12-01: "you can just run away"). Ordinary
// enemies move REGULAR_PACE times their listed speed, and ones left behind
// speed up with distance (CATCHUP_FROM -> x CATCHUP_MAX at +CATCHUP_SPAN),
// never faster than CATCHUP_CAP unless their own speed already is.
const REGULAR_PACE=1.2,CATCHUP_FROM=450,CATCHUP_SPAN=450,CATCHUP_MAX=2,CATCHUP_CAP=380;
const RING_WAVE_EVERY_MS=30000,RING_WAVE_FIRST_MS=15000,RING_WAVE_LEAD_MS=1000,RING_WAVE_R=470,RING_WAVE_SIZE=6,RING_WAVE_GAP=2;
// Crowd spreading for ordinary PvE enemies. Each one keeps a fixed flank side
// and slants its chase by up to FLANK_MAX radians while far (fading to a
// straight line by FLANK_FADE_DIST) so a pack arrives from different angles
// instead of single file. Neighbours closer than SEPARATE_GAP x (sum of radii)
// push each other apart with up to SEPARATE_PUSH x speed; a heavy pile-up
// (SEPARATE_ESCAPE) lets the squeezed enemy slip sideways out of it.
const FLANK_MAX=.55,FLANK_NEAR=140,FLANK_FADE_DIST=520;
const SEPARATE_GAP=1.8,SEPARATE_PUSH=.9,SEPARATE_CELL=120;
// Share of random spawns placed ahead of a moving player (within +-RUN_AHEAD_DEG).
const RUN_AHEAD_CHANCE=.6,RUN_AHEAD_DEG=70;
// Steering roles (fixed per enemy id). 'lead' heads for where the player will
// be in LEAD_MIN_S..LEAD_MAX_S, 'pincer' for the side of the player away from
// the pack's centre, the rest chase directly. A player circling to shave a
// trailing pack runs into the leads and pincers instead of gathering one blob.
// Both blend back to a straight chase inside ROLE_NEAR (+ROLE_FADE).
const ROLE_LEAD_SHARE=.3,ROLE_PINCER_SHARE=.25,LEAD_MIN_S=.35,LEAD_MAX_S=.9,PINCER_RING=170,PINCER_MIN_PACK=3,ROLE_NEAR=110,ROLE_FADE=140,STEER_PACK_R=750;
// At most ATTACK_SLOT_SHARE of the ordinary enemies (never fewer than
// ATTACK_SLOT_MIN) may be winding up or attacking at once; the rest wait, so a
// gathered pack attacks in a ripple instead of one predictable volley.
const ATTACK_SLOT_SHARE=.4,ATTACK_SLOT_MIN=3;
// When living enemies sit mostly on one side of the player (mean resultant of
// their bearings >= CLUMP_SPREAD), new spawns usually come from the far side.
const CLUMP_SPREAD=.55,CLUMP_MIN=4,CLUMP_FLIP_CHANCE=.7,CLUMP_FLIP_DEG=55;
// Scrap roller wheels leave a burning strip along each finished pass.
const WHEEL_STRIP_MS=3000,WHEEL_STRIP_WIDTH=52,WHEEL_STRIP_TICK=3,WHEEL_STRIP_MIN=40;
const TYPES = {
  spinner:  {r:24,hp:50,speed:200, xp:24,contact:13,unlock:2,mass:1.0},
  charger:  {r:45,hp:41,speed:50, xp:30,contact:13,unlock:1,mass:1.8},
  stalker:  {r:17,hp:24,speed:150,xp:18,contact:9, unlock:1,mass:.65},
  bomber:   {r:20,hp:20,speed:265,xp:18,contact:0, unlock:6,mass:.8},
  spitter:  {r:21,hp:34,speed:72, xp:24,contact:8, unlock:1,mass:.9},
  splitter: {r:30,hp:41,speed:48, xp:24,contact:12,unlock:13,mass:1.8,splitXp:8},
  mite:     {r:13,hp:10,speed:185,xp:0, contact:6, unlock:Infinity,mass:.5},
  ...bestiary.SPECS,
};
// Client-triggered area attacks. The server owns radius, damage and cooldown.
const skillDefs=Object.fromEntries(SKILLS.map(s=>[s.id,s]));
const spellDefs=Object.fromEntries(SPELLS.map(s=>[s.id,s]));
const BURSTS = {
  blinkStrike:{radius:V.blinkStrike.radius,power:V.blinkStrike.power,push:V.blinkStrike.push},
  slam:skillDefs.slam,
  aftershock:{radius:V.aftershock.radius,power:V.aftershock.power,push:V.aftershock.push},
};
const TURRET_DAMAGE=skillDefs.turret.damageScale;
const endlessFactor=mod=>mod.own.turretLegion?V.turretLegion.damage:mod.own.endlessTurret?V.endlessTurret.damage:1;
// The server owns each extra blade's damage share; the client only says
// which blade drew which pose.
const BLADE_POWER={get back(){return V.doubleEdge.power;},get orb(){return V.orb.power;},clone:.8,twin:skillDefs.twinBlade.damageScale,storm:1,get guard(){return V.guardians.power;},turret:TURRET_DAMAGE,boomerang:skillDefs.boomerang.damageScale};
// Blades that fly or stand apart from the player must say where they are.
const ANCHORED=new Set(['clone','turret','boomerang']);
function bomberRadius(enemy){return Math.round(BOMB_RADIUS*attackRange(enemy));}
function spinnerBlade(enemy){
  const T=bestiary.THEME_TUNING.spinner,scale=attackRange(enemy);
  return {sw_r:T.swordOffset*scale,sw_w:T.swordWidth*scale,sw_h:T.swordLen*scale};
}
const DEBUG_LEAD_MS=3000;
const SLAG_BAT_SPEED=640,SLAG_BAT_POWER=2,SLAG_BAT_MS=1400;
const WHEEL_SLOW_MS=1500,WHEEL_SLOW_FACTOR=.6;
const BASIC_SWORD_RECOIL_MS=100;
const DASH_PHASES=new Set(['lunge','dash','pushDash','dashSweep','rush','glide','charge','guardRush','enrageDash']);

const kitFor=player=>kitOf({skills:player.loadout,spells:player.spells});

const firstLevelForThreat=level=>Math.max(1,2*level-1);

// See PVE_ROADMAP.md for the observed opening and the assumptions used for later waves.
const PVE_LEVEL_ESTIMATES=[[1,1],[2,3],[3,6],[4,7.5],[5,9],[10,16],[15,24],[20,33]];
const PVE_LATE_XP_PER_THREAT=1.8*(xpForLevel(34)-xpForLevel(33));
function expectedPveLevel(threat) {
  const upper=PVE_LEVEL_ESTIMATES.findIndex(([step])=>step>=threat);
  if (upper===0) return 1;
  if (upper>0) {
    const [fromStep,fromLevel]=PVE_LEVEL_ESTIMATES[upper-1];
    const [toStep,toLevel]=PVE_LEVEL_ESTIMATES[upper];
    return fromLevel+(toLevel-fromLevel)*(threat-fromStep)/(toStep-fromStep);
  }
  const xp=xpForLevel(33)+(threat-20)*PVE_LATE_XP_PER_THREAT;
  let level=33;
  while (level<1000&&xpForLevel(level+1)<=xp) level++;
  return Math.min(1000,level+(xp-xpForLevel(level))/(xpForLevel(level+1)-xpForLevel(level)));
}
const REGULAR_DAMAGE=.8;
// Geometric interpolation keeps the relative increase steady between boss milestones.
const PVE_STRENGTH=[
  [1,1,1],
  [5,1.5,1.64],
  [10,2.6,2],
  [15,4.4,2.6],
  [20,6,3.25],
  [40,12,4.55],
];
function pveStrength(level) {
  for (let i=1;i<PVE_STRENGTH.length;i++) {
    const [end,hp,damage]=PVE_STRENGTH[i];
    if (level>end) continue;
    const [start,baseHp,baseDamage]=PVE_STRENGTH[i-1];
    const fraction=(level-start)/(end-start);
    return {hp:baseHp*Math.pow(hp/baseHp,fraction),damage:baseDamage*Math.pow(damage/baseDamage,fraction)};
  }
  const ratio=level/40;
  return {hp:12*Math.pow(ratio,.8),damage:4.55*Math.sqrt(ratio)};
}
function pveCombatRamp(level) {
  const progress=Math.max(0,Math.min(1,(level-4)/(15-4)));
  return {hp:Math.pow(6,progress),attack:Math.pow(4,progress),move:Math.pow(3,progress)};
}
function threatScale(level,mode='pvp') {
  const n=Math.max(0,level-1);
  const speed=Math.min(1.35,1+.03*n);
  if (mode==='pve') {
    const {hp,damage}=pveStrength(level);
    const eliteHp=hp-(hp-1)*.2;
    const ramp=pveCombatRamp(level);
    return {
      hp:hp*ramp.hp,eliteHp:eliteHp*ramp.hp,
      power:damage*ramp.attack/REGULAR_DAMAGE,elitePower:damage*ramp.attack,
      speed,move:ramp.move,
    };
  }
  // Regular enemies' base HP is 75% of the old values and their base damage
  // REGULAR_DAMAGE (80%) of the old values, so the threat-1 multipliers are
  // exactly 1. The curves below are the old ones divided by those factors, so
  // every threat keeps the same real numbers as before. Elites and bosses use
  // the old curves unchanged (elitePower).
  const early=Math.min(n,4),late=Math.max(0,n-4);
  const ease=Math.max(0,(SCALE_KNEE+1-level)/SCALE_KNEE);
  return {
    hp:(1+.2*early+.35*late)*(1-.25*ease)/.75,
    eliteHp:1+.1*early+.18*late,
    power:(1+.16*early+.2*late)*(1-.2*ease)/REGULAR_DAMAGE,
    elitePower:1+.16*early+.2*late,
    speed,
  };
}

function pveRegularXpScale(threat) {
  return threat===5?0:1+.18*Math.max(0,threat-4);
}
function enemyXp(spec,threat,mode) {
  if (spec.tier!=='elite'&&spec.tier!=='boss') {
    return Math.round(spec.xp*(mode==='pve'?pveRegularXpScale(threat):1));
  }
  if (spec.tier==='boss') return 0;
  const baseLevel=5;
  const encounterLevel=mode==='pve'?Math.min(firstLevelForThreat(threat),Math.floor(expectedPveLevel(threat))):firstLevelForThreat(threat);
  const level=Math.max(baseLevel,encounterLevel);
  const cost=xpForLevel(level+1)-xpForLevel(level);
  const baseCost=xpForLevel(baseLevel+1)-xpForLevel(baseLevel);
  return Math.round(spec.xp*cost/baseCost);
}
// Spawning cadence for a threat level (also used by tests and ENEMIES.md).
// Hard ceiling on ordinary enemies alive at once: past this the screen is too
// busy to read, so strength comes from threat scaling and elites instead.
const MAX_ENEMIES=34;
// 로비 배경 전투의 동시 등장 상한.
const LOBBY_MAX_ENEMIES=10;
const LOBBY_SWORD_HP_RATE=.1;
function spawnPlan(level,players=1,mode='pvp'){
  if (mode==='pve') return {cap:Math.min(12,6+2*players),interval:1000,pack:1};
  const n=Math.max(0,level-1);
  const pack=level<=2?1:level<=6?2:3;
  return {cap:Math.min(MAX_ENEMIES,6+players*2+2*n),interval:1000,pack};
}
// Transform a circle into the sword's local coordinates, then test against
// its actual rectangular envelope. This is also used by client-side players.
function swordHits(p, enemy) {
  const dx = enemy.x - p.x, dy = enemy.y - p.y;
  const c = Math.cos(p.sw_angle), s = Math.sin(p.sw_angle);
  const x = c * dx - s * dy, y = s * dx + c * dy;
  const nx = Math.max(-p.sw_w / 2, Math.min(p.sw_w / 2, x));
  const center = -p.r - p.sw_r;
  const ny = Math.max(center - p.sw_h / 2, Math.min(center + p.sw_h / 2, y));
  return (x - nx) ** 2 + (y - ny) ** 2 <= enemy.r ** 2;
}
function bladeImpact(weapon, other, target, contact, sign, thrown) {
  if (!other) return {};
  let dx=weapon.x-other.x,dy=weapon.y-other.y;
  if (!thrown) {
    // Follow the same point along the blade as it rotates or changes reach.
    const x=target.x+(contact?.x||0)-weapon.x,y=target.y+(contact?.y||0)-weapon.y;
    const u=weapon.c*x-weapon.s*y,v=weapon.s*x+weapon.c*y;
    const fraction=(v-weapon.tipY)/(weapon.hiltY-weapon.tipY||1);
    const oldV=other.tipY+fraction*(other.hiltY-other.tipY);
    dx+=x-other.c*u-other.s*oldV;
    dy+=y+other.s*u-other.c*oldV;
  }
  return {impactX:dx*sign,impactY:dy*sign};
}
function hazardBladeSweep(hazard,from,to) {
  const duration=Math.max(1,hazard.until-hazard.armAt);
  const first=(Math.max(hazard.armAt,from)-hazard.armAt)/duration;
  const last=(Math.min(hazard.until,to)-hazard.armAt)/duration;
  const travel=hazard.length*(hazard.kind==='cone'?hazard.spread:1);
  // A fast sweep can travel farther than the blade is wide in one simulation tick.
  const samples=Math.min(64,Math.ceil((last-first)*travel/10));
  return Array.from({length:samples+1},(_,i)=>hazardBladePose(hazard,samples?first+(last-first)*i/samples:last));
}
function playerBladeHits(weapon,target,dashPath) {
  return (dashPath&&geometry.dashPathTouches(dashPath,target))||playerWeaponTouches(weapon,target);
}
function playerWeaponHitsShot(weapon,shot,enemyBlade) {
  return enemyBlade?bladeTouchesSword(enemyBlade,weapon):playerWeaponTouches(weapon,shot);
}
// The client records every frame's pose of every blade it draws between
// attack requests. A blade is the main sword, the doubleEdge back blade, an
// orb, or a mirror clone; only blades the player's augments allow are kept.
const POSE_FIELDS=['sw_angle','sw_r','sw_w','sw_h'];
// Slot of a guardian orb blade (orb-3, turret-1/orb-3), or -1.
function orbIndex(blade) {
  const m=/(?:^|\/)orb-(\d+)$/.exec(blade);
  return m?Number(m[1]):-1;
}
function bladeAllowed(blade,mod,kit=[]) {
  const copy=/^turret-\d+\/(.+)$/.exec(blade);
  if (copy) return kit.includes('turret') && mod.own.turretCommand && copy[1]!=='main' && !copy[1].startsWith('turret') && bladeAllowed(copy[1],mod,kit);
  if (blade==='main') return true;
  if (blade==='back') return mod.doubleEdge;
  if (/^orb-\d+$/.test(blade)) return Number(blade.slice(4))<mod.orbs;
  if (/^clone-\d+$/.test(blade)) return !!(mod.mirror||mod.mirrorDash);
  if (blade==='twin') return kit.includes('twinBlade');
  if (blade==='heart') return !!mod.heartTwin;
  if (/^storm-\d+$/.test(blade)) return Number(blade.slice(6))<mod.extraBlades;
  if (/^guard-[01]$/.test(blade)) return mod.guardians;
  if (/^turret-\d+$/.test(blade)) return kit.includes('turret');
  if (blade==='boomerang') return kit.includes('boomerang');
  return false;
}
function bladePoses(player,arena,now) {
  const mod=modifiers(player.augments),kit=kitFor(player);
  const raw=Array.isArray(player.poses)?player.poses.slice(-400):[];
  const ownerState=arena&&arena.attackState.get(String(player._id));
  const iaidoChargeUntil=ownerState?.sk?.iaidoChargeUntil;
  const groups=new Map();
  for (const [order,q] of raw.entries()) {
    if (!q || !POSE_FIELDS.every(k=>Number.isFinite(q[k]))) continue;
    const blade=typeof q.blade==='string'?q.blade:'main';
    const fanPose=mod.own.fanSpread&&Number.isFinite(q.fanTravel)&&q.fanTravel>=0&&FAN_SPREAD_BLADE.test(blade)
      ?{fanTravel:q.fanTravel,fanOrder:order}:null;
    // Expansion blades (sk-<kind>-n): the skill engine owns their power.
    const summon=/^turret-\d+\/(sk-.+)$/.exec(blade);
    if (blade.startsWith('sk-')||summon) {
      if(summon&&(!kit.includes('turret')||!mod.own.turretCommand))continue;
      const sourceState=summon&&ownerState?.turretStates?.get(blade.split('/')[0]);
      const power=arena&&arena.skillBladeAllowed(summon?summon[1]:blade,player,mod,sourceState)*(summon?TURRET_DAMAGE*endlessFactor(mod)*(mod.own.workshopHeart?1+V.workshopHeart.bonus:1):1);
      if (!power) continue;
      const isScaled=/(?:^|\/)sk-(giantBack|rainbow|giantRainbow|fanAfterimage|mirrorSat|guardSword|boomSat|scabbard|splitSword|reverseTwin|cloneMaster|boomSwarm|rpsDagger|chorus|cloneBug|nunchuck|holyCross|shadowBlade|rearWing|mergedTurret|twinTurret|chaosTwin|lingerTwin|growTwin|myriad)-/.test(blade);
      const maxW=isScaled?Math.ceil(60*mod.width*1.5):60;
      const maxH=isScaled?Math.ceil(Math.max(120,(player.sw_h||165)*3.1,165*mod.length*mod.fortressLength*3.1)):120;
      const pose={sw_angle:q.sw_angle,sw_r:q.sw_r,sw_w:Math.min(maxW,q.sw_w),sw_h:Math.min(maxH,q.sw_h),power,...fanPose};
      if (Number.isFinite(q.vt)) pose.vt=q.vt;
      if (Number.isSafeInteger(q.turn)) pose.turn=q.turn;
      if (blade.startsWith('sk-boomSwarm-')&&(q.phase==='back'||q.phase==='out')) pose.phase=q.phase;
      if (Number.isFinite(q.x)&&Number.isFinite(q.y)&&Math.hypot(q.x-player.x,q.y-player.y)<(summon?2200:700)) {pose.x=q.x;pose.y=q.y;}
      if (!groups.has(blade)) groups.set(blade,[]);
      groups.get(blade).push(pose);
      continue;
    }
    if (!bladeAllowed(blade,mod,kit)) continue;
    const turret=blade.startsWith('turret-'),local=blade.includes('/')?blade.split('/')[1]:blade;
    const activeTwin=(q.skillState||player.skillState||{}).twin===true;
    if(local==='twin'&&!activeTwin)continue;
    const kind=local.split('-')[0];
    const pose={...fanPose,vt:Number.isFinite(q.vt)?q.vt:undefined,sw_angle:q.sw_angle,sw_r:q.sw_r,sw_w:q.sw_w,sw_h:q.sw_h,power:(turret?TURRET_DAMAGE*endlessFactor(mod)*(mod.own.workshopHeart?1+V.workshopHeart.bonus:1)*(local.startsWith('turret-')?1:BLADE_POWER[kind]||0):blade==='main'?(mod.heartTwin?mod.heartTwin.mainPower:1):kind==='heart'?(mod.heartTwin?mod.heartTwin.twinPower:0):BLADE_POWER[kind]||0)*((kind==='storm'||local==='main')&&mod.own.giantSatellite?V.giantSatellite.damage:1)*(blade==='boomerang'&&mod.own.boomerangSwarm?1-V.boomerangSwarm.damageCut:1)};
    if (blade==='main'&&q.iaidoLift===true&&kit.includes('iaido')&&now<iaidoChargeUntil+250) pose.iaidoLift=true;
    if (blade==='boomerang'&&Number.isSafeInteger(q.turn)) pose.turn=q.turn;
    if (blade==='boomerang'&&mod.own.boomerangTether&&this.icd(this.sk(this.combatState(id,player.lv||1)),'boomerangTether',V.boomerangTether.everyMs,now)) {
      const len=Math.hypot(pose.x-player.x,pose.y-player.y),ang=Math.atan2(pose.y-player.y,pose.x-player.x);
      if (len>20) this.zones.push({id:`z-${++this.sequence}`,owner:id,skill:'boomerang',look:'thrust',tag:'boomTether',shape:'line',x:player.x,y:player.y,angle:ang,len,w:V.boomerangTether.width,born:now,armAt:now,nextAt:now,ticksLeft:1,until:now+150,power:V.boomerangTether.power,base:this.skillBase(player,mod,this.sk(this.combatState(id,player.lv||1)),now),status:{slow:[V.boomerangTether.slow,V.boomerangTether.slowMs]},hitIds:new Set(),aug:true});
    }
    if (Number.isSafeInteger(q.twinToken)) pose.twinToken=q.twinToken;
    if (local==='twin'&&mod.own.houndTwinBlade&&Number.isSafeInteger(q.houndSwing)&&q.houndSwing>0) pose.houndSwing=q.houndSwing;
    if (blade==='boomerang'&&(q.phase==='back'||q.phase==='pp')) pose.phase=q.phase;
    if (blade==='boomerang'&&q.phase==='pp'&&(mod.own.boomerangPingPong||mod.own.ricochetBoomerang)) {
      const ppPow=Math.max(mod.own.boomerangPingPong?V.boomerangPingPong.power:0,mod.own.ricochetBoomerang?V.ricochetBoomerang.power:0);
      pose.power*=ppPow/skillDefs.boomerang.damageScale;
    }
    if (local==='twin'&&mod.twinScale) pose.power*=mod.twinScale/skillDefs.twinBlade.damageScale;
    if (local==='back'&&mod.own.triBladeFormation) pose.power=V.triBladeFormation.backPower;
    // Without 분신 지휘 the turret only swings its sword; skill states stay with the knight.
    if(q.skillState&&typeof q.skillState==='object'&&!(turret&&!mod.own.turretCommand)){
      pose.skillState={};for(const k of ['giant','fast','thrust','dash','whirl','ignite','twin']) if(q.skillState[k]&&kit.includes(k==='fast'?'accel':k==='whirl'?'reverse':k==='twin'?'twinBlade':k==='dash'?'blink':k))pose.skillState[k]=true;
      if(Number.isFinite(q.skillState.reverseToken))pose.skillState.reverseToken=q.skillState.reverseToken;
      if(Number.isFinite(q.skillState.top))pose.skillState.top=Math.max(0,Math.min(1,q.skillState.top));
      for(const k of ['heavy','outer','edge','voidReady','fixed','counter','walk','mainThrow','whip','drill','bloodSword','ccwDmg','boomDmg','stepOff','bloodMax','silentStorm','whirlLast'])if(q.skillState[k]===true)pose.skillState[k]=true;
      for(const k of ['halfToken','voidToken','rev','rps','sonicToken','typhoonToken'])if(Number.isSafeInteger(q.skillState[k])&&q.skillState[k]>=0)pose.skillState[k]=q.skillState[k];
      if(Number.isFinite(q.skillState.rubber))pose.skillState.rubber=Math.max(0,Math.min(1,q.skillState.rubber));
      if(q.skillState.reflux==='back'||q.skillState.reflux==='fwd')pose.skillState.reflux=q.skillState.reflux;
    }
    if(kit.includes('thrust')&&Number.isSafeInteger(q.thrustToken)&&q.thrustToken>0&&['out','return'].includes(q.thrustPhase)){pose.thrustToken=q.thrustToken;pose.thrustPhase=q.thrustPhase;}
    const placed=Number.isFinite(q.x)&&Number.isFinite(q.y)&&Math.hypot(q.x-player.x,q.y-player.y)<(turret?(blade.includes('/')?2200:1500):700);
    if (placed) {pose.x=q.x;pose.y=q.y;}
    else if (turret || ANCHORED.has(kind) || pose.houndSwing) continue;
    const path=q.dashPath;
    if (placed&&blade==='main'&&pose.skillState?.dash&&!mod.own.highwayDash&&path&&
        [path.x,path.y,path.progress,path.token].every(Number.isFinite)&&path.progress>=0&&path.progress<=1&&
        Math.hypot(q.x-path.x,q.y-path.y)<=spellDefs.blink.distance*mod.momentum+1) {
      pose.dashPath=path;
      pose.dashToken=path.token;
    }
    if (!groups.has(blade)) groups.set(blade,[]);
    groups.get(blade).push(pose);
  }
  const bowling=mod.own.bowlingBall&&bowlingBallActive(now);
  if (!groups.has('main')&&!groups.has('boomerang')&&!player.skillState?.mainHidden&&!bowling) groups.set('main',[{sw_angle:player.sw_angle,sw_r:player.sw_r,sw_w:player.sw_w,sw_h:player.sw_h,power:1}]);
  if (mod.own.bodyBlade) {
    const r=player.r||25;
    groups.set('sk-bodyBlade-0',[{x:player.x,y:player.y,sw_angle:0,sw_r:-r,sw_w:2*r+16,sw_h:2*r+16,power:V.bodyBlade.power}]);
  }
  // Fill in-between steps so a fast spin, thrust, or moving swing cannot skip an enemy.
  // The last pose of the previous attack seeds the first gap, so the arc
  // between two attack packets is swept too.
  const seeds=ownerState&&Number.isFinite(now)?(ownerState.lastPoses||(ownerState.lastPoses=new Map())):null;
  for (const [blade,poses] of groups) {
    const out=[];
    const seed=seeds&&seeds.get(blade);
    const lead=seed&&now-seed.at<=200&&!poses[0].thrustPhase===!seed.pose.thrustPhase?seed.pose:null;
    poses.forEach((q,i)=>{
      const prev=i?poses[i-1]:lead;
      let motionFrom;
      // A lifted blade can change ground bearing by 180° without sweeping the ground.
      if (prev&&prev.dashToken===q.dashToken&&prev.houndSwing===q.houndSwing&&!prev.iaidoLift&&!q.iaidoLift) {
        const px0=prev.x??player.x,py0=prev.y??player.y,px1=q.x??player.x,py1=q.y??player.y;
        const moveDist=Math.hypot(px1-px0,py1-py0);
        if (moveDist<250) {
          const turn=Math.atan2(Math.sin(q.sw_angle-prev.sw_angle),Math.cos(q.sw_angle-prev.sw_angle));
          const steps=Math.min(6,Math.ceil(Math.max(Math.abs(turn)/.1,Math.abs(q.sw_r-prev.sw_r)/15,moveDist/25)));
          const hasPos=prev.x!=null||q.x!=null;
          for (let k=1;k<steps;k++) {
            const f=k/steps;
            const step={...q,dashPath:undefined,sw_angle:prev.sw_angle+turn*f,
              sw_r:prev.sw_r+(q.sw_r-prev.sw_r)*f,sw_w:prev.sw_w+(q.sw_w-prev.sw_w)*f,sw_h:prev.sw_h+(q.sw_h-prev.sw_h)*f};
            if (Number.isFinite(prev.vt)&&Number.isFinite(q.vt)) step.vt=prev.vt+(q.vt-prev.vt)*f;
            if (hasPos) {step.x=px0+(px1-px0)*f;step.y=py0+(py1-py0)*f;}
            out.push(step);
          }
          if (!i&&!out.length) motionFrom=prev;
        }
      }
      out.push(motionFrom?{...q,motionFrom}:q);
    });
    if (seeds&&poses.length) seeds.set(blade,{pose:poses[poses.length-1],at:now});
    groups.set(blade,out);
  }
  return groups;
}

// Debt cuts healing.
function healFactor(player,mod) {
  return mod.healScale;
}
// AI bookkeeping the client never reads (timers, internal targets, movement
// parts). It stays on the server so each 20Hz state stays small; telegraphs
// and shot paths are drawn by the client from phase/aim and velocity.
const SERVER_ONLY=new Set(['fieldEventId','stuckAt','detourUntil','detourDir','detourX','detourY','hammerStreak','rushFodder','convoy','shellShot','waveCast','thrustStart','saintDashHits','saintDashLeft','ventHazard','ventFrom','ventSweep','sparkAt','slagAt','mortarReady','eruptReady','hugSince','shockReady','secondPathAt','knotAngle','bossEgg','burnBy','burnDamage','burnTick','name','level','xp','power','contact','seed','path','leapFromX','leapFromY','phaseUntil','nextAttack','speedScale','nextShot','moveVx','moveVy','pushVx','pushVy',
  'thrustDual','saintResumeSpin','guardPursuitLength','pursuitReadyAt',
  'staggerUntil','iceBreak','needleFocusStacks','twinHit','basicSwordRecoilUntil','reverseKnock','reverseStunUntil','weightReadyAt','hopVx','hopVy','nextHop','recoveringMovement','chargeElapsed','chargeFromX','chargeFromY','ramp','leapToX','leapToY','fieldSlowed',
  'leapStart','tpAt','pulseAt','motherId','hatchAt','keepAfterParent','dashX','dashY','spiralR','fullHp','coreContact','trailAt','trailX','trailY','trailHoldUntil','buildX','buildY',
  'nextSpecial','expireAt','launchPillarId','launchAngle','arriveAt','arriveX','arriveY','callCount','offsetSide','baseSpeedScale','stakeSide',
  'regrowAt','chainTurn','swapPending','orbTurn','brewing','brewDamage','planted','exposedUntil','exposeUntil','seen','revenge','combo','critHits','breakAt','igniteBurstAt','wallPush','needleHits','lastBy','lastByAt','phSeen','openAt','preemptAt','healRef','shotBurstAt','isolate','bang','bangSkip','lootStage','preyBy','emberGen','collideAt','shooter','summonerId','sparkAt','featherAt','pyroHeat','solarPillarAt','dominatedUntil','domHits','domStunCd',
  'gliding','attach','clawing','runEndX','runEndY','running','invulnUntil','volleyAngle','linkHealAt','dashA','slideVx','slideVy','slideUntil','slideDmg','slideAttack','hitIds','roleCheckAt','maskInit','maskRingA','maskSlot','pendingStake','burstLeft','burstAt','slamStart','participants','dashToX','dashToY','punched','compound','revHit','lightAt','arenaSized','sweptUntil','sweptBy','hookedUntil','thiefAt','sawAt','rpsStunAt','commandMarkUntil','commandMarkBy','titanStunCd','demoStunCd','windKnock','infightUntil','infightBy','infightHitAt','bladeDanceAt','bladeDanceUntil',
  'eggPoints','seedHeading','seedVolleyAt','eggDropAt','stakePoints','slamPoint','roleSwapAt','coreUntil','dashEndAt','guardDisabledUntil','maskDashTargets','maskDashAt','maskDashWarnUntil','maskDashUntil','maskSwapSince','maskSwapRoll','maskSwapLowHp','maskSwapUntil',
  'decoyExpireAt','bellExpireAt','blastPoints','drumPoints','patternFireAt','dropPoints','sutureReady','frostTrailAt',
  'gravStage','gravAt','gravBlastAt','gravX','gravY',
  'sutureDamage','sutureHits','featherSecondWarnAt','featherIndices','secondNoteAngle','turretWarnAt','enragePattern','ventSideHazards']);
// Two decimals are plenty on screen and halve the size of every float.
const wire=v=>typeof v==='number'&&!Number.isInteger(v)?Math.round(v*100)/100:v;
const wireMotion=new WeakMap();
// Velocity (px/ms) from position change between distinct snapshot times, for objects moved by per-tick custom code.
function wireVelocity(o,x,y,now){
  const m=wireMotion.get(o);
  if(!m){wireMotion.set(o,{x,y,at:now,vx:0,vy:0});return null;}
  const dt=now-m.at;
  if(dt>=10){
    const dx=x-m.x,dy=y-m.y,fast=Math.hypot(dx,dy)/dt>3||dt>250;
    m.vx=fast?0:dx/dt;m.vy=fast?0:dy/dt;m.x=x;m.y=y;m.at=now;
  }
  return m.vx||m.vy?m:null;
}
const compactObj=obj=>{const out={};for(const k in obj){const v=obj[k];if(v!==undefined&&v!==null&&v!==false)out[k]=wire(v);}return out;};
// The client draws nothing for a zone without a look, so tests fail loudly instead of shipping an invisible zone.
const zoneLook=z=>{
  if(!z.look&&(process.env.NODE_TEST_CONTEXT||process.env.NODE_ENV==='test'))throw new Error(`zone ${z.id} (${z.skill}/${z.tag}) has no look`);
  return z.look;
};
// 변칙 개체 whose attacks carry their element and effects.
const ELEMENTAL_VARIANTS=new Set(['fire','frost','toxic','rift']);
const ELEMENTAL_HAZARD_STYLE={fire:'fire',frost:'frost',toxic:'poison',rift:'rift'};
const COLLISION_AUGS=new Set(['bodyBash','bodyBashKing','wallImpact','wallBang','wallPinStun','tempestEye']);
class EnemyArena {
  constructor(random = Math.random, options = {}) {
    this.random = random;
    this.mode = options.mode === 'pvp' ? 'pvp' : 'pve';
    this.pveBossPool = options.bossPool?.length ? options.bossPool.slice() : bestiary.BOSSES;
    this.lobby = !!options.lobby;
    this.onBossDefeat = options.onBossDefeat;
    this.onBossStart = options.onBossStart;
    this.onVariantKill = options.onVariantKill;
    this.onFieldEventClear = options.onFieldEventClear;
    this.grantFieldOffer = options.grantFieldOffer;
    this.fieldEvent = null;
    this.fieldEventStage = 0;
    this.fieldEventOrder = [];
    this.fieldRushCount = 0;
    this.onGimmickBreak = options.onGimmickBreak;
    // Live PvE runs choose a difficulty; PvP, Lab and simulation arenas use the fixed baseline.
    this.pveRules = this.mode === 'pve' && options.difficulty != null ? PVE_DIFFICULTIES[normalizeDifficulty(options.difficulty)] : BASE_RULES;
    this.enemyHpScale = this.pveRules.enemyHp;
    this.nearbyRadius = options.nearbyRadius || 1200;
    this.threatLevel = 1;
    this.pveThreatOffset = 0;
    this.pveBossMilestone = null;
    this.pveBossRestUntil = null;
    this.seededMilestones = false;
    this.nextPvpEliteAt = 0;
    this.nextPvpBossAt = 0;
    this.pvpEliteIndex = 0;
    this.pvpBossIndex = 0;
    this.pveBossOrder = [];
    // Elite order is shuffled once per run so threat 3 is not always the same elite.
    this.eliteOrder = null;
    this.bossKills = [];
    this.enemies = [];
    this.projectiles = [];
    this.blasts = [];
    this.renderZones=[];this.tamedVariants=[];this.tamedDamageQueue=[];
    this.orbs = [];
    this.nextCaptureOrbAt = 0;
    this.tutorialIntroSpawned = false;
    this.nextTutorialFireTargets = 0;
    this.sequence = 0;
    this.lastTime = null;
    this.nextSpawn = 0;
    this.startedAt = null;
    this.lastAttack = new Map();
    this.invulnerableUntil = new Map();
    this.bladeContacts = new Set();
    this.rewards = new Map();
    this.dealtBy = new Map();
    this.attackState = new Map();
    this.playerInfo = new Map();
    this.metaXpRemainders = new Map();
    this.physics=new CollisionWorld(this.mode);this.playerCorrections=[];this.skillInit();
    this.hazards=[];this.trails=new Map();this.bleeds=new Map();this.lastPlayers=[];this.encounters=new Set();this.attackSerial=0;
    this.posHistory=[];
  }
  recordPoses(now){
    this.posHistory.push({t:now,pos:new Map(this.enemies.filter(e=>!(e.spawnUntil>now)).map(e=>{
      const sword=e.spawnReadyAt>now?null:e.type==='spinner'?(e.stunUntil>now?null:spinnerBlade(e)):e.sword;
      return [e.id,{x:e.x,y:e.y,r:e.r,angle:e.angle||0,warp:e.warp||0,phase:e.phase,passThrough:e.passThrough,sword:sword?{...sword}:null}];
    }))});
    while(this.posHistory.length&&this.posHistory[0].t<now-REWIND_MS-60)this.posHistory.shift();
  }
  seenPose(e,t){
    if(e.spawnUntil>t)return null;
    let a=null,b=null;
    for(const entry of this.posHistory){if(entry.t<=t)a=entry;else{b=entry;break;}}
    const pa=(a||b)?.pos.get(e.id),pb=b?.pos.get(e.id);
    if(!pa||!pb||!a)return pa;
    if(pa.warp!==pb.warp)return pb;
    const f=(t-a.t)/(b.t-a.t),turn=pb.angle-pa.angle;
    // The renderer holds the older sword dimensions and state until the next frame.
    return {...pa,x:pa.x+(pb.x-pa.x)*f,y:pa.y+(pb.y-pa.y)*f,angle:pa.angle+Math.atan2(Math.sin(turn),Math.cos(turn))*f};
  }
  dropOrb(x,y,xp,tierBonus=0) {
    if (!(xp>0)) return null;
    if (this.orbs.length>=250) {
      const ref=this.lastPlayers[0]||{x:0,y:0};
      let far=this.orbs[0],farD=-1;
      for (const o of this.orbs) {
        if (o.kind==='capture'||o.kind==='chest'||o.kind==='augment') continue;
        const d=(o.x-ref.x)**2+(o.y-ref.y)**2;
        if (d>farD) {farD=d;far=o;}
      }
      if (far) {far.xp+=xp;far.r=Math.min(14,Math.max(far.r,11));far.kind=this.orbKind(far.xp,tierBonus);return far;}
    }
    const kind=this.orbKind(xp,tierBonus);
    const r=xp>=70?11:xp>=30?8:6;
    const orb={id:`o-${++this.sequence}`,kind,x:Math.round(x),y:Math.round(y),r,xp,born:this.lastTime??0};
    this.gemRoll(orb);
    this.orbs.push(orb);
    return orb;
  }
  orbKind(xp,tierBonus=0){
    const kinds=['chip','gem','super','elite'];
    const base=xp>=70?2:xp>=30?1:0;
    return kinds[Math.min(kinds.length-1,base+Math.max(0,tierBonus|0))];
  }
  collectOrb(id,pid) {
    const idx=this.orbs.findIndex(o=>o.id===id&&o.kind!=='capture'&&(!o.owner||o.owner===String(pid)));
    if (idx<0) return null;
    return this.orbs.splice(idx,1)[0];
  }
  dropShardOrb(e,killer,encounterComplete,now) {
    if (this.mode!=='pve'||!e||e.part||!killer||killer.tutorial||killer.dps) return;
    if (e.type==='leech'||e.type==='chick'||e.type==='mite'||e.heraldSpawn) return;
    const diff=this.difficulty||'normal';
    const dDrop=META.DIFFICULTY_DROPS[diff]||META.DIFFICULTY_DROPS.normal;
    const meta=killer.meta&&killer.meta.enabled?killer.meta:null;
    const contractMult=(diff!=='easy'&&meta)?meta.contractRewardMult||1:1;
    const shardBonus=meta?1+(meta.globalShardBonus||0):1;
    let shards=0,seals=0,essences=0;
    let autoCollectAt=0;

    if (e.tier==='boss'&&encounterComplete) {
      const bossIndex=Math.max(1,Math.round((e.level||5)/5));
      shards=Math.min(35,15+5*(bossIndex-1));
      const baseSeal=bossIndex>=3?2:1;
      seals=dDrop.bossSealFixed!=null?dDrop.bossSealFixed:baseSeal+(dDrop.bossSealBonus||0);
      const essArr=dDrop.bossEssenceByIndex||[0,1,2,3];
      essences=essArr[Math.min(essArr.length-1,bossIndex-1)]||0;
      autoCollectAt=now+800;
    } else if (e.tier==='elite') {
      shards=5+Math.floor(Math.max(0,(e.level||1)-1)/5);
      const aliveElites=this.enemies.filter(o=>o!==e&&o.hp>0&&o.tier==='elite').length;
      if (aliveElites===0) {
        seals=1+(dDrop.elitePackSealBonus||0);
        if (dDrop.elitePackEssenceChance>0&&this.random()<dDrop.elitePackEssenceChance) essences=1;
      }
    } else if (e.variant==='golden') {
      shards=e.convoy?6:8;
      const gChance=e.convoy?0.20:(dDrop.goldenEssenceChance||0.30);
      if (this.random()<gChance) essences=1;
    } else if (e.variant||e.big) {
      const vChance=PVE_DIFFICULTIES[diff]?.variantChance||0.25;
      const eff=0.40*(0.25/Math.max(0.25,vChance));
      if (this.random()<eff) shards=2;
    } else {
      const regChance=e.rushFodder?0.20:0.10;
      if (this.random()<regChance) shards=1;
    }

    let flatVariantShard=0;
    if ((e.variant||e.big)&&meta) {
      flatVariantShard=meta.variantBonusShard||0;
      const cap=meta.variantEssenceCap!=null?meta.variantEssenceCap:5;
      if (!essences&&meta.variantEssenceChance>0&&(this.variantEssenceDrops||0)<cap&&this.random()<meta.variantEssenceChance) {
        essences=1;
        this.variantEssenceDrops=(this.variantEssenceDrops||0)+1;
      }
    }
    if (shards>0) shards=Math.max(1,Math.round(shards*dDrop.shardMult*shardBonus*contractMult));
    if (flatVariantShard>0) shards+=flatVariantShard;
    if (seals>0&&contractMult>1) seals=Math.max(1,Math.round(seals*(1+0.5*(contractMult-1))));
    if (essences>0&&contractMult>1) essences=Math.max(1,Math.round(essences*contractMult));

    let jackpot=false;
    if (shards>0&&(e.tier==='elite'||e.tier==='boss')&&meta&&meta.jackpotChance>0&&this.random()<meta.jackpotChance) {
      shards*=meta.jackpotMult||2;
      jackpot=true;
    }

    if (shards>0) {
      this.orbs.push({
        id:`sh-${++this.sequence}`,
        kind:'shard',
        owner:String(killer._id),
        x:Math.round(e.x),
        y:Math.round(e.y),
        r:jackpot?16:12,
        xp:0,
        amount:shards,
        jackpot,
        autoCollectAt:autoCollectAt||undefined,
        born:now,
      });
    }
    if (seals>0) {
      this.orbs.push({
        id:`sl-${++this.sequence}`,
        kind:'seal',
        owner:String(killer._id),
        x:Math.round(e.x+14),
        y:Math.round(e.y-8),
        r:13,
        xp:0,
        amount:seals,
        autoCollectAt:now+800,
        born:now,
      });
    }
    if (essences>0) {
      this.orbs.push({
        id:`es-${++this.sequence}`,
        kind:'essence',
        owner:String(killer._id),
        x:Math.round(e.x-14),
        y:Math.round(e.y-8),
        r:13,
        xp:0,
        amount:essences,
        autoCollectAt:now+800,
        born:now,
      });
    }
  }
  drainAutoShards(now) {
    const out=[];
    for (let i=this.orbs.length-1;i>=0;i--) {
      const o=this.orbs[i];
      if ((o.kind==='shard'||o.kind==='seal'||o.kind==='essence')&&o.autoCollectAt&&now>=o.autoCollectAt) {
        this.orbs.splice(i,1);
        out.push(o);
      }
    }
    return out;
  }
  salvageShards(pid) {
    const key=String(pid);
    const total={shards:0,seals:0,essences:0};
    for (let i=this.orbs.length-1;i>=0;i--) {
      const o=this.orbs[i];
      if ((!o.owner||o.owner===key)) {
        if (o.kind==='shard') {total.shards+=o.amount||0;this.orbs.splice(i,1);}
        else if (o.kind==='seal') {total.seals+=o.amount||0;this.orbs.splice(i,1);}
        else if (o.kind==='essence') {total.essences+=o.amount||0;this.orbs.splice(i,1);}
      }
    }
    return total;
  }
  triggerLastStandKnockback(p,now) {
    if (!p||!p.meta||!p.meta.enabled) return;
    const radius=p.meta.lastStandKbRadius||280;
    const force=p.meta.lastStandKbForce||1100;
    for (const e of this.enemies) {
      if (!e||e.hp<=0||e.part||e.spawnReadyAt>now) continue;
      const dx=e.x-p.x,dy=e.y-p.y,dist=Math.hypot(dx,dy);
      if (dist>radius) continue;
      const nx=dist>1?dx/dist:1,ny=dist>1?dy/dist:0;
      const scale=e.tier==='boss'?0.25:e.tier==='elite'?0.5:1;
      e.vx=(e.vx||0)+nx*force*scale;
      e.vy=(e.vy||0)+ny*force*scale;
      e.knockedUntil=Math.max(e.knockedUntil||0,now+250);
    }
  }
  triggerOriginRevive(p,now) {
    const force=V.originRevive.push;
    for (const e of this.enemies) {
      if (e.hp<=0||e.fixed||TYPES[e.type].fixed) continue;
      const dx=e.x-p.x,dy=e.y-p.y,dist=Math.hypot(dx,dy),mass=Math.max(.5,e.mass||1);
      e.pushVx=(e.pushVx||0)+(dist?dx/dist:1)*force/mass;
      e.pushVy=(e.pushVy||0)+(dist?dy/dist:0)*force/mass;
      e.staggerUntil=Math.max(e.staggerUntil||0,now+250);
    }
    this.reward(p._id).hits.push({id:`origin-revive-${++this.sequence}`,x:p.x,y:p.y,damage:0,burst:'heal'});
  }
  stepOrbs(players,dt,now) {
    if (this.mode!=='pvp') return [];
    const active=players.filter(p=>p.hp>0&&!((p.stealthUntil||0)>now));
    const captures=this.orbs.filter(o=>o.kind==='capture');
    if (active.length&&captures.length<3&&now>=(this.nextCaptureOrbAt||0)) {
      let x=0,y=0;
      for (let attempt=0;attempt<12;attempt++) {
        x=Math.round((this.random()*2-1)*1400);
        y=Math.round((this.random()*2-1)*1400);
        if (captures.every(c=>Math.hypot(c.x-x,c.y-y)>=450)) break;
      }
      this.orbs.push({id:`c-${++this.sequence}`,kind:'capture',x,y,r:58,xp:140,holdMs:3000,progress:0,holderId:null});
      this.nextCaptureOrbAt=now+(captures.length===0?4000:15000);
    }
    const events=[];
    const stepMs=dt*1000;
    for (let i=this.orbs.length-1;i>=0;i--) {
      const o=this.orbs[i];
      if (o.kind!=='capture') continue;
      const inside=active.filter(p=>Math.hypot(p.x-o.x,p.y-o.y)<=o.r+(p.r||25));
      if (inside.length===1) {
        const pid=String(inside[0]._id);
        if (o.holderId&&o.holderId!==pid) o.progress=stepMs;
        else o.progress=Math.min(o.holdMs,(o.progress||0)+stepMs);
        o.holderId=pid;
        if (o.progress>=o.holdMs) {
          events.push({type:'orbXp',id:pid,xp:o.xp,x:o.x,y:o.y});
          this.orbs.splice(i,1);
          this.nextCaptureOrbAt=Math.max(this.nextCaptureOrbAt||0,now+15000);
        }
      } else if (inside.length===0) {
        o.holderId=null;
        o.progress=Math.max(0,(o.progress||0)-stepMs*.5);
      } else {
        // Contested by multiple players: pause progress.
        o.holderId=null;
      }
    }
    return events;
  }
  byId(id){return id?this.enemies.find(e=>e.id===id&&e.hp>0):null;}
  // Dev-only playtest shortcut: clear the room and set the PvE clock just
  // before `threat`, so its boss arrives through the normal boss path
  // (vacuum, arena ring) in a few seconds. Earlier milestones count as done.
  debugJumpTo(threat,now,boss){
    return this.jumpToThreat(threat,now,boss,DEBUG_LEAD_MS);
  }
  jumpToThreat(threat,now,boss,leadMs=0){
    if (this.mode!=='pve') return false;
    const level=Math.max(1,Math.floor(Number(threat)||1));
    if (boss&&level>5&&level%5===0) {
      const slot=level/5-1;
      this.pveBossAt(level);
      const cycleStart=slot-slot%this.pveBossPool.length;
      const from=this.pveBossOrder.indexOf(boss,cycleStart);
      if (from>=cycleStart&&from<cycleStart+this.pveBossPool.length&&from!==slot&&(cycleStart>0||from>0)) {
        [this.pveBossOrder[slot],this.pveBossOrder[from]]=[this.pveBossOrder[from],this.pveBossOrder[slot]];
      }
    }
    this.enemies=[];this.projectiles=[];this.hazards=[];this.blasts=[];this.zones=[];this.renderZones=[];this.boulders=[];this.walls=[];this.decoys=[];
    this.clearTamedVariants();
    this.bossRing=null;this.bossDelay=null;this.ringWave=null;this.nextRingWave=null;this.bleeds.clear();
    this.startedAt=now-threatStartMs(level)+leadMs;
    this.pveThreatOffset=0;this.pveBossMilestone=null;this.pveBossRestUntil=null;
    this.encounters=new Set();this.elitePacks=null;
    for (let m=1;m<level;m++) if (bestiary.encounterFor(m)) this.encounters.add(m);
    this.seededMilestones=true;this.threatLevel=leadMs?Math.max(1,level-1):level;
    this.fieldEvent=null;this.fieldEventStage=0;
    this.nextSpawn=now+leadMs;
    return true;
  }
  // A telegraphed area attack. Drawn from creation until armAt, then deals
  // damage (once per player, or repeatedly with tick) until `until`.
  addHazard(e,h){
    const sizeScale=attackRange(e);
    const scaled=sizeScale>1?{...h,sizeScale,...(h.r?{r:Math.round(h.r*sizeScale)}:{}),...(h.from?{from:Math.round(h.from*sizeScale)}:{}),...(h.to?{to:Math.round(h.to*sizeScale)}:{}),...(h.band?{band:Math.round(h.band*sizeScale)}:{}),...(h.length&&!h.fixedLength?{length:Math.round(h.length*sizeScale)}:{}),...(h.width?{width:Math.round(h.width*sizeScale)}:{})}:h;
    const hazard={id:`h-${++this.sequence}`,sourceId:e.id,sourceType:e.type,born:this.lastTime??0,hitIds:[],damage:0,...scaled};
    if (hazard.clipWalls) {
      if (hazard.kind==='line') this.clipLineToPillars(hazard);
      delete hazard.clipWalls;delete hazard.clipX;delete hazard.clipY;
    }
    if ((e.variant==='frenzy'||e.secondVariant==='frenzy')&&!hazard.style&&!hazard.poison&&!hazard.fire&&!hazard.frost&&!hazard.art) hazard.style='frenzy';
    const element=h.variantOrigin||(ELEMENTAL_VARIANTS.has(e.variant)?e.variant:e.secondVariant);
    if (ELEMENTAL_VARIANTS.has(element)&&hazard.kind!=='visual'&&(hazard.damage>0||hazard.telegraph||hazard.effect)) {
      hazard.vfx=element;
      const otherElement=element===e.secondVariant?e.variant:e.secondVariant;
      if (ELEMENTAL_VARIANTS.has(otherElement)) hazard.secondVfx=otherElement;
      hazard.variantPower=e.power;
      const native=hazard.fire?'fire':hazard.poison?'toxic':hazard.frost?'frost':null;
      const replacesElement=native&&native!==element;
      // A burn-only or damage-free field applies the new status on its existing tick cadence.
      if ((hazard.dot&&replacesElement)||(!hazard.damage&&!hazard.telegraph&&(native!==element||hazard.secondVfx))) {
        hazard.statusOnly=true;
        hazard.tick=true;
      }
      if (replacesElement) {
        hazard.style=ELEMENTAL_HAZARD_STYLE[element];
        if (hazard.fire&&(hazard.art==='forgeFlame'||hazard.art==='flameJet')) delete hazard.art;
        if (hazard.frost&&hazard.effect==='slow') {delete hazard.effect;delete hazard.force;}
        delete hazard.dot;
        delete hazard.fire;
        delete hazard.poison;
        delete hazard.poisonDamage;
        delete hazard.frost;
      }
    }
    // 광란: telegraphs arm sooner (the windup phase is cut to match in variants.js); the active time stays the same.
    const now=this.lastTime??0;
    if ((e.variant==='frenzy'||e.secondVariant==='frenzy')&&hazard.armAt>now) {
      const cut=Math.round((hazard.armAt-now)*(1-VARIANTS.frenzy.windup));
      hazard.armAt-=cut;if (hazard.until) hazard.until-=cut;
    }
    this.hazards.push(hazard);return hazard;
  }
  addCombatEffect(e,art,now,duration,{x=e.x,y=e.y,r=e.r,angle}={}){
    this.addHazard(e,{kind:'visual',x,y,r,angle,art,armAt:now,until:now+duration});
  }
  hazardCount(sourceId){return this.hazards.filter(h=>h.sourceId===sourceId&&h.damage>0).length;}
  // Drop a source's hazards that have not fired yet (or those matching `which`).
  cancelHazards(sourceId,which){
    const now=this.lastTime??0;
    this.hazards=this.hazards.filter(h=>h.sourceId!==sourceId||(which?!which(h):(h.survivesOwner||(h.armAt<=now&&!h.marker))));
  }
  addShot(e,shot){
    const now=this.lastTime??0;
    const finite=shot.finite||shot.land||shot.returnAt||shot.pauseAt||shot.kind==='spear'||shot.kind==='sabreWave';
    const until=finite?shot.until:Math.max(shot.until||0,now+18000);
    const sizeScale=e.big?e.r/(TYPES[e.type]?.r||e.r):1;
    const scaled=sizeScale>1?{...shot,r:Math.round((shot.r||8)*sizeScale),sizeScale}:shot;
    e.shooter=true;
    const s={id:`s-${++this.sequence}`,owner:'enemy',sourceId:e.id,sourceType:e.type,...scaled,until,
      sourceVariant:e.variant,sourceSecondVariant:e.secondVariant,sourceBig:e.big,variantPower:e.power};
    if (ELEMENTAL_VARIANTS.has(e.variant)) s.vfx=e.variant;
    if (ELEMENTAL_VARIANTS.has(e.secondVariant)) {
      if (s.vfx) s.secondVfx=e.secondVariant;
      else s.vfx=e.secondVariant;
    }
    if (s.bouncesLeft>0) s.bounces=true;
    this.projectiles.push(s);return s;
  }
  shotSource(s){
    // A field made by a shot inherits its caster's attributes even after the caster dies.
    return {id:s.sourceId,type:s.sourceType,variant:s.sourceVariant,secondVariant:s.sourceSecondVariant,big:s.sourceBig,power:s.variantPower,
      exhaustUntil:this.byId(s.sourceId)?.exhaustUntil};
  }
  spawnPart(parent,type,at,now){
    const part=this.spawn(null,type,now,at,parent.level);
    part.parentId=parent.id;part.part=true;part.xp=0;part.power=parent.power;
    if (this.mode==='pve'&&(parent.tier==='boss'||parent.tier==='elite')) {
      part.hp=part.hpmax=this.bossPartHp(parent,TYPES[type].hp);
    }
    return part;
  }
  bossPartHp(parent,baseHp){
    return Math.max(1,Math.round(baseHp*threatScale(parent.level,this.mode).eliteHp*this.enemyHpScale));
  }
  trailPoint(playerId,at){
    const trail=this.trails.get(playerId);
    if (!trail||!trail.length) return null;
    for (let i=trail.length-1;i>=0;i--) if (trail[i].t<=at) return trail[i];
    return trail[0];
  }
  hazardTouches(h,x,y,r,now,box){
    if (bladeHazardType(h)&&now>=h.armAt&&now<=h.until) {
      const progress=(now-h.armAt)/Math.max(1,h.until-h.armAt);
      const pose=hazardBladePose(h,progress);
      return box?bladeTouchesBox(pose,box):bladeTouches(pose,x,y,r);
    }
    if (h.kind==='cone'&&h.sweep&&now>=h.armAt&&h.until>h.armAt) {
      const f=Math.max(0,Math.min(1,(now-h.armAt)/(h.until-h.armAt)));
      const a=h.angle-h.spread/2+h.spread*(h.sweepReverse?1-f:f);
      h={...h,angle:a,spread:34*Math.PI/180};
    }
    if (h.kind==='circle'&&h.growMs>0) {
      const r=geometry.circleRadius(h,now-h.armAt);
      if (r<=0) return false;
      h={...h,r};
    }
    const radius=h.kind==='ring'?geometry.ringRadius(h,now-h.armAt,h.until-h.armAt):0;
    return box?geometry.hazardTouchesBox(h,box,radius):geometry.hazardTouches(h,x,y,r,radius);
  }
  playerHazardTouches(h,p,now){
    return this.hazardTouches(h,p.x,p.y,p.r||25,now,playerHurtbox(p.x,p.y,p.r||25));
  }
  stepHazards(players,now,dt=0){
    const damage=[];
    const tamedTargets=this.tamedVariantTargets(now);
    this.batch21Hazards(players,now);
    for (const h of this.hazards) {
      if(h.rushPhase&&this.byId(h.sourceId)?.phase!==h.rushPhase){h.until=0;continue;}
      // A warning that comes out of the body moves with it until it goes off.
      if(h.followSource&&now<=h.armAt){const src=this.byId(h.sourceId);if(src){h.x=src.x;h.y=src.y;}}
      if (h.bomb && !h._blasted && now >= h.armAt && now <= h.until) {
        h._blasted = true;
        this.blasts.push({id:`b-${++this.sequence}`,x:h.x,y:h.y,r:h.r||56,at:now,kind:h.vfx,art:h.blastArt});
      }
      const weapon=bladeHazardType(h),from=weapon?now-dt*1000:now;
      if (!(h.damage>0||h.statusOnly)||now<h.armAt||from>h.until) continue;
      const endPose=weapon?hazardBladePose(h,1):null;
      const bladeReach=endPose?Math.hypot(endPose.radius+endPose.length/2,endPose.width/2):0;
      let bladePoses;
      for (const p of players) {
        const id=String(p._id);
        if (!h.tick&&h.hitIds.includes(id)) continue;
        if (endPose) {
          const box=playerHurtbox(p.x,p.y,p.r||25);
          if (!circleTouchesBox(h.x,h.y,bladeReach,box)) continue;
          bladePoses=bladePoses??hazardBladeSweep(h,from,now);
          if (!bladePoses.some(pose=>bladeTouchesBox(pose,box))) continue;
        } else if (!this.playerHazardTouches(h,p,now)) continue;
        if (this.batch21Trap(p,now)) continue;
        if (h.dot) {
          this.applyDot(id,`${h.sourceType}:burn`,h.damage,500,1600,now);
          this.markRevenge(id,h.sourceId,now,h,p);
          continue;
        }
        if (h.tick) {
          h.tickAt=h.tickAt||{};
          if (now<(h.tickAt[id]||0)) continue;
          h.tickAt[id]=now+(h.tickMs||250);
        }
        if (h.statusOnly) {
          this.markRevenge(id,h.sourceId,now,h,p);
          continue;
        }
        if (h.hitSlow) this.applySlow(p,h.hitSlow.factor,h.hitSlow.ms,now);
        if (h.tick) {
          damage.push({id,amount:h.damage,source:h.poison?`${h.sourceType}:poison`:`${h.sourceType}:hazard`});
          this.markRevenge(id,h.sourceId,now,h,p);
          continue;
        }
        h.hitIds.push(id);damage.push({id,amount:h.damage,source:`${h.sourceType}:hazard`,aoe:!weapon&&h.kind==='circle'&&h.until-h.armAt<=AOE_BURST_MS?{x:h.x,y:h.y,r:h.r}:undefined,
          knockback:this.attackKnockback(p.x-h.x,p.y-h.y)});
        this.markRevenge(id,h.sourceId,now,h,p);
        if (h.trialOwner) {const owner=this.byId(h.trialOwner);if (owner) owner.trialFailed=true;}
        if (h.bleed) this.applyBleed(id,Math.max(2,Math.round(h.damage*.3)),now);
        if (h.once) h.until=0;
      }
      if (!h.until||!(h.damage>0)) continue;
      for (const ally of tamedTargets) {
        const id=ally._id;
        if (ally.hp<=0||h.hitIds.includes(id)) continue;
        if (endPose) {
          if ((ally.x-h.x)**2+(ally.y-h.y)**2>(bladeReach+ally.r)**2) continue;
          bladePoses=bladePoses??hazardBladeSweep(h,from,now);
          if (!bladePoses.some(pose=>bladeTouches(pose,ally.x,ally.y,ally.r))) continue;
        } else if (!this.hazardTouches(h,ally.x,ally.y,ally.r,now)) continue;
        if (h.tick||h.dot) {
          h.tickAt=h.tickAt||{};
          if (now<(h.tickAt[id]||0)) continue;
          h.tickAt[id]=now+(h.dot?500:h.tickMs||250);
        } else h.hitIds.push(id);
        this.damageTamedVariant(ally,h.damage,now,h);
        if (h.once) {h.until=0;break;}
      }
    }
    this.hazards=this.hazards.filter(h=>now<=h.until);
    return damage;
  }
  applyDot(playerId,source,tickDamage,everyMs,durationMs,now){
    const key=`${playerId}|${source}`,cur=this.bleeds.get(key);
    if (cur) {cur.damage=Math.max(cur.damage,tickDamage);cur.until=Math.max(cur.until,now+durationMs);}
    else this.bleeds.set(key,{id:playerId,source,damage:tickDamage,every:everyMs,nextAt:now+everyMs,until:now+durationMs});
  }
  applyBleed(playerId,tickDamage,now,source='hound:bleed'){
    this.applyDot(playerId,source,tickDamage,750,3050,now);
  }
  applyPoison(playerId,sourceType,damage,now,player){
    this.applyDot(playerId,`${sourceType.split(':')[0]}:poison`,damage,500,2000,now);
    if (player) player.poisonUntil=Math.max(player.poisonUntil||0,now+2000);
  }
  applySlow(player,factor,duration,now){
    const current=player.slowUntil>now?player.slowFactor??1:1;
    if (factor>current) return;
    player.slowFactor=factor;
    player.slowUntil=factor===current?Math.max(player.slowUntil||0,now+duration):now+duration;
  }
  playerDebuffs(player,now){
    const id=String(player._id),debuffs={};
    if (player.poisonUntil>now) debuffs.poison=player.poisonUntil;
    if (player.slowUntil>now&&player.slowFactor<1) debuffs.slow=player.slowUntil;
    if (player.sleepUntil>now) debuffs.sleep=player.sleepUntil;
    const dotDamage={};
    for (const dot of this.bleeds.values()) {
      if (dot.id!==id||dot.until<=now) continue;
      const kind=dot.source.slice(dot.source.lastIndexOf(':')+1);
      debuffs[kind]=Math.max(debuffs[kind]||0,dot.until);
      if (dot.nextAt>now&&dot.nextAt<dot.until) dotDamage[kind]=(dotDamage[kind]||0)+dot.damage;
    }
    if (Object.keys(dotDamage).length) debuffs.dotDamage=dotDamage;
    return Object.keys(debuffs).length?debuffs:undefined;
  }
  stepBleeds(players,now){
    const out=[],alive=new Set(players.map(p=>String(p._id)));
    for (const [key,b] of this.bleeds) {
      if (!alive.has(b.id)||now>=b.until) {this.bleeds.delete(key);continue;}
      if (now>=b.nextAt) {b.nextAt+=b.every;out.push({id:b.id,amount:b.damage,source:b.source});}
    }
    return out;
  }
  // Elite pack for threat m: the coming boss's theme elites, cycled to fill the
  // pack; a theme with no elites yet borrows the run's shuffled elite order.
  elitePack(m){
    if (!this.elitePacks) this.elitePacks=new Map();
    if (!this.elitePacks.has(m)) this.elitePacks.set(m,this.rollElitePack(m));
    return this.elitePacks.get(m);
  }
  rollElitePack(m){
    const enc=this.pveEncounter(m),theme=bestiary.THEME_ELITES[enc.boss]||[];
    const pool=theme.length?theme.slice():[this.eliteFor(m),...this.eliteOrder.filter(t=>t!==this.eliteFor(m))];
    const first=theme.length?Math.floor(this.random()*pool.length):0;
    return Array.from({length:enc.count||1},(_,i)=>pool[(first+i)%pool.length]);
  }
  // Threat 3, 8, 13 each get a different elite, in an order shuffled per run.
  eliteFor(m){
    if (!this.eliteOrder) {
      const o=bestiary.ELITES.slice();
      for (let i=o.length-1;i>0;i--){const j=Math.floor(this.random()*(i+1));[o[i],o[j]]=[o[j],o[i]];}
      this.eliteOrder=o;
    }
    return this.eliteOrder[Math.floor((m-3)/5)%this.eliteOrder.length];
  }
  pveBossAt(level){
    const slot=Math.floor((level-1)/5);
    if (slot===0) return this.pveBossPool[0];
    while (this.pveBossOrder.length<=slot) {
      const firstCycle=this.pveBossOrder.length===0;
      const cycle=firstCycle?this.pveBossPool.slice(1):this.pveBossPool.slice();
      for (let i=cycle.length-1;i>0;i--) {
        const j=Math.floor(this.random()*(i+1));
        [cycle[i],cycle[j]]=[cycle[j],cycle[i]];
      }
      if (firstCycle) cycle.unshift(this.pveBossPool[0]);
      else if (cycle.length>1&&cycle[0]===this.pveBossOrder[this.pveBossOrder.length-1]) {
        [cycle[0],cycle[1]]=[cycle[1],cycle[0]];
      }
      this.pveBossOrder.push(...cycle);
    }
    return this.pveBossOrder[slot];
  }
  pveEncounter(level){
    if (level%5!==0&&level%5!==3) return null;
    return bestiary.encounterFor(level,this.pveBossAt(level));
  }
  // 로비: 화면 밖 적은 척력으로 화면 안으로 밀려 들어오고, 안에 있는 적은 화면 밖으로 나가지 못한다.
  confineLobby(dt){
    const {hx,hy}=this.lobbyView,PUSH=520;
    for (const e of this.enemies) {
      if (e.hp<=0||e.part||e.parentId||TYPES[e.type].fixed) continue;
      const mx=Math.max(0,hx-e.r),my=Math.max(0,hy-e.r);
      const ox=Math.abs(e.x)-mx,oy=Math.abs(e.y)-my;
      if (ox<=0&&oy<=0) {e.lobbyIn=true;continue;}
      if (e.lobbyIn) {e.x=Math.max(-mx,Math.min(mx,e.x));e.y=Math.max(-my,Math.min(my,e.y));continue;}
      if (ox>0) e.x-=Math.sign(e.x)*Math.min(ox,PUSH*dt);
      if (oy>0) e.y-=Math.sign(e.y)*Math.min(oy,PUSH*dt);
    }
  }
  // 보스는 한 번에 한 마리만 등장한다(쌍둥이는 한 명으로 센다).
  pickLobbyType(){
    const bossUp=this.enemies.some(e=>e.hp>0&&e.tier==='boss');
    const open=Object.entries(TYPES).filter(([type,spec])=>
      type!=='herald'&&!spec.fixed&&!spec.beta&&!spec.part&&
      (spec.tier||Number.isFinite(spec.unlock))&&!(spec.tier==='boss'&&bossUp)
    ).map(([type])=>type);
    return open[Math.floor(this.random()*open.length)];
  }
  pveNormalPool(level){
    return bestiary.pveNormalPool(this.pveBossAt(level),level);
  }
  threat(now) {
    if (this.startedAt===null) return {level:1,elapsed:0};
    const elapsed=Math.max(0,now-this.startedAt);
    return {level:this.threatLevel||1,elapsed};
  }
  tutorialActive(){
    return this.mode==='pve'&&this.lastPlayers.some(p=>p.tutorial&&!p.tutorialFinished);
  }
  variantsAllowed(){
    return this.mode!=='pve'||!this.lastPlayers.some(p=>p.tutorial);
  }
  // HUD preview of the next PvE threat step: time left and who it brings.
  // The elite pack is rolled here so the preview names the pack that spawns.
  threatPreview(now){
    const t=this.threat(now);
    if (this.mode!=='pve') {
      const roster={types:this.normalTypes(t.level)};
      const elites=[...new Set(this.enemies.filter(e=>e.hp>0&&e.tier==='elite'&&!e.part).map(e=>e.type))];
      const boss=this.enemies.find(e=>e.hp>0&&e.tier==='boss'&&!e.part)?.type;
      if (elites.length) roster.elites=elites;
      if (boss) roster.boss=boss;
      return {...t,roster};
    }
    const tutorial=this.tutorialActive();
    const next=t.level+1,enc=this.pveEncounter(next);
    const current=this.pveNormalPool(t.level);
    const arrivals=this.pveNormalPool(next).filter(type=>!current.includes(type));
    const bossLocked=this.pveBossMilestone!==null;
    const nextIn=bossLocked?null:Math.max(0,Math.round(threatStartMs(t.level+1)-t.elapsed+this.pveThreatOffset));
    const roster={types:current,theme:this.pveBossAt(t.level)};
    const currentEncounter=this.pveEncounter(t.level);
    if (!tutorial&&currentEncounter?.tier==='elite') {
      const pack=this.elitePacks?.get(t.level);
      if (pack?.length) roster.elites=pack;
    }
    if (currentEncounter&&currentEncounter.tier==='boss') roster.boss=currentEncounter.type;
    const summons=[];
    if (current.includes('splitter')) summons.push('mite');
    if (current.includes('brood')||roster.boss==='rootcrown') summons.push('leech');
    if (roster.boss==='stormray') summons.push('chick');
    if (summons.length) roster.summons=summons;
    return {...t,nextIn,next:compactObj({
      boss:enc&&enc.tier==='boss'?enc.type:undefined,
      elites:!tutorial&&enc?.tier==='elite'?this.elitePack(next):undefined,
      types:arrivals.length?arrivals:undefined,
    }),roster};
  }
  spawn(player, type, now=this.lastTime ?? 0, at, levelOverride) {
    const spec = TYPES[type],level=levelOverride!=null?levelOverride:this.threat(now).level,scale=threatScale(level,this.mode);
    if (!spec) throw new Error(`unknown enemy type ${type}`);
    let spawnX,spawnY;
    if (at) {spawnX=at.x;spawnY=at.y;}
    else if (this.lobby) {
      // 로비: 용사 주변이 아니라 필드 전체(반대편 포함)에서 용사와 떨어진 빈자리를 고른다.
      const view=this.lobbyView,lim=worldLimit(this.mode)-spec.r;
      const limX=view?Math.min(lim,Math.max(0,view.hx-spec.r)):lim,limY=view?Math.min(lim,Math.max(0,view.hy-spec.r)):lim;
      let best=null,bestScore=-Infinity;
      for (let c=0;c<14;c++) {
        const x=clampWorld((this.random()*2-1)*limX,this.mode,spec.r),y=clampWorld((this.random()*2-1)*limY,this.mode,spec.r);
        const fromPlayer=Math.hypot(x-player.x,y-player.y);
        if (fromPlayer<360) continue;
        let gap=Infinity;
        for (const o of this.enemies) if (o.hp>0&&!o.part) gap=Math.min(gap,Math.hypot(o.x-x,o.y-y));
        const score=Math.min(gap,500)+this.random()*200;
        if (score>bestScore) {bestScore=score;best={x,y};}
      }
      if (best) {spawnX=best.x;spawnY=best.y;}
      else {const a=this.random()*Math.PI*2;spawnX=clampWorld(player.x+Math.cos(a)*520,this.mode,spec.r);spawnY=clampWorld(player.y+Math.sin(a)*520,this.mode,spec.r);}
    }
    else {
      // Spread packs around the player: of several candidate bearings, take the one with the fewest living enemies within 90 degrees.
      // A running player meets new enemies ahead of them more often than not.
      const clump=this.mode==='pve'&&this.random()<CLUMP_FLIP_CHANCE?this.packSide(player):null;
      const heading=!clump&&this.mode==='pve'&&this.random()<RUN_AHEAD_CHANCE?this.playerHeading(player,now):null;
      const ahead=clump?Math.atan2(clump.y,clump.x)+Math.PI:heading?Math.atan2(heading.y,heading.x):null;
      const spread=(clump?CLUMP_FLIP_DEG:RUN_AHEAD_DEG)*Math.PI/180;
      const bearing=()=>ahead===null?this.random()*Math.PI*2:ahead+(this.random()*2-1)*spread;
      let angle=bearing(),fewest=Infinity;
      for (let c=0;c<6;c++) {
        const cand=c?bearing():angle;
        let near=0;
        for (const o of this.enemies) {
          if (o.hp<=0||o.part) continue;
          const d=Math.abs(Math.atan2(Math.sin(Math.atan2(o.y-player.y,o.x-player.x)-cand),Math.cos(Math.atan2(o.y-player.y,o.x-player.x)-cand)));
          if (d<Math.PI/4) near++;
        }
        if (near<fewest) {fewest=near;angle=cand;}
      }
      const distance = 440 + this.random() * 180;
      // Near a wall the clamp can pull a spawn right onto the player; on the
      // small PvE field keep trying bearings until it lands at a fair range.
      let fallback=null;
      for(let attempt=0;attempt<24;attempt++){
        const a=angle+attempt*2.399963;
        spawnX=clampWorld(player.x+Math.cos(a)*(distance+attempt*2),this.mode,spec.r);
        spawnY=clampWorld(player.y+Math.sin(a)*(distance+attempt*2),this.mode,spec.r);
        const free=this.enemies.every(e=>Math.hypot(e.x-spawnX,e.y-spawnY)>e.r+spec.r+8);
        const far=Math.hypot(spawnX-player.x,spawnY-player.y)>=distance*.7;
        if(free&&far)break;
        if(far&&!fallback)fallback={x:spawnX,y:spawnY};
        if(attempt===23&&fallback){spawnX=fallback.x;spawnY=fallback.y;}
      }
      ({x:spawnX,y:spawnY}=this.clearOfPillars(spawnX,spawnY,spec.r,now));
    }
    const strong=spec.tier==='elite'||spec.tier==='boss';
    const power=(strong?scale.elitePower:scale.power*REGULAR_DAMAGE)*(this.pveRules.enemyAttack??1)*(this.enemyAttackScale??1);
    // 계약 '질긴 군세': 대상 플레이어가 맺었으면 모든 적 최대 체력 +25%.
    const pve=this.mode==='pve',CFX=contracts.CONTRACT_FX;
    const hordeHp=pve&&contracts.hasContract(player,'toughHorde')?CFX.toughHorde.hp:1;
    const hp=Math.max(1,Math.round(spec.hp*(strong?scale.eliteHp:scale.hp)*(spec.tier==='boss'?2:1)*this.enemyHpScale*hordeHp));
    const spawnUntil=now+ENEMY_SPAWN_FX_MS;
    const enemy = {id: `ai-${++this.sequence}`, type, level, spawnAt:now,spawnUntil,spawnReadyAt:spawnUntil+ENEMY_SPAWN_IDLE_MS,
      x:spawnX,y:spawnY,
      vx: 0, vy: 0, r: spec.r, hp, hpmax: hp, xp: enemyXp(spec,level,this.mode),
      power, speedScale: scale.speed, moveScale: scale.move ?? 1, contact: Math.round(spec.contact*power),
      angle: 0, phase: 'hunt', phaseUntil: 0, aimX: 0, aimY: 0, chargeEndX:null,chargeEndY:null,
      nextShot: now + 1200 + this.random()*800};
    if (spec.tier) enemy.tier=spec.tier;
    // 계약 '광폭화': 이동 1.15배, 공격 주기 20% 가속. '강철 갑옷': 정예·보스 갑옷.
    if (pve&&contracts.hasContract(player,'enemyOverdrive')) {enemy.moveScale*=CFX.enemyOverdrive.move;enemy.pactHaste=CFX.enemyOverdrive.haste;}
    if (pve&&strong&&contracts.hasContract(player,'steelArmor')) contracts.addPlate(enemy);
    if (spec.tier==='boss'&&this.mode==='pve') enemy.participants=this.lastPlayers.filter(p=>p.hp>0).map(p=>String(p._id));
    if (spec.mass) enemy.mass=spec.mass;
    if (spec.passThrough) enemy.passThrough=true;
    if (bestiary.AI[type]) enemy.nextAttack=now+600+this.random()*900;
    this.enemies.push(enemy);
    if (bestiary.AI[type]) bestiary.onSpawn(this,enemy,player,now);
    return enemy;
  }
  // 거대 개체: ~8% of regular random spawns. The client reads `big` (draw at r, which is already scaled).
  makeBig(e,chance=GIANT.chance) {
    if (!this.variantsAllowed()||!e||e.tier||e.part||e.parentId||TYPES[e.type].fixed||this.random()<1-chance) return e;
    e.big=1;e.hp=e.hpmax=Math.round(e.hp*2.5);e.r=Math.round(e.r*1.35*10)/10;
    e.power=(e.power||1)*1.3;e.contact=Math.round(e.contact*1.3);e.xp=this.variantXp(e.xp,e.xp*2.5);
    e.speedScale=(e.speedScale||1)*GIANT.speed;
    return e;
  }
  normalTypes(level,exclude=[]) {
    if (level!=null&&this.mode==='pve') return this.pveNormalPool(level).filter(type=>!exclude.includes(type));
    return Object.entries(TYPES).filter(([type,spec])=>!spec.tier&&!spec.beta&&Number.isFinite(spec.unlock)
      &&(level==null||spec.unlock<=level)&&!exclude.includes(type)).map(([type])=>type);
  }
  pickType(level,exclude=[]) {
    const banners=this.enemies.filter(o=>o.type==='banner'&&o.hp>0).length;
    const open=this.normalTypes(level,banners>=bestiary.BANNER_MAX_ALIVE?[...exclude,'banner']:exclude);
    const weight=type=>type==='banner'?bestiary.BANNER_SPAWN_WEIGHT:1;
    let roll=this.random()*open.reduce((sum,type)=>sum+weight(type),0);
    for(const type of open){roll-=weight(type);if(roll<0)return type;}
    return open[open.length-1];
  }
  reward(playerId) {
    if (!playerId) return null;
    let r=this.rewards.get(playerId);
    if (!r) {r={hits:[],xp:0,kills:0,thrustKills:0};this.rewards.set(playerId,r);}
    return r;
  }
  shieldFacesHit(e,info,facing,halfArc) {
    let x=info.impactX,y=info.impactY,length=Math.hypot(x,y);
    if (!(length>1e-6)) {
      const attacker=this.playerInfo.get(this.hitBy);
      x=attacker?e.x-attacker.x:info.nx;
      y=attacker?e.y-attacker.y:info.ny;
      length=Math.hypot(x,y);
    }
    return length>0&&-(Math.cos(facing)*x+Math.sin(facing)*y)/length>Math.cos(halfArc);
  }
  blockWithShield(e,info,now) {
    info.flags={...info.flags,blocked:true};
    e.blockFlashUntil=now+260;
    if (info.canDeflectSpin) {
      const state=this.attackState.get(this.hitBy);
      if (state&&now>=(state.shieldDeflectUntil||0)) {
        state.shieldDeflectUntil=now+250;
        info.flags.deflectSpin=true;
      }
    }
    return 0;
  }
  // The single place enemies take damage, so every kill (sword, thorns,
  // explosions, reflected shots) splits, explodes and pays XP the same way.
  damageEnemy(e,amount,credit,info={},now=this.lastTime ?? 0) {
    if (!e || e.hp<=0 || amount<=0 || e.spawnUntil>now || now<(e.invulnUntil||0)) return;
    // 질풍 개체 shrug off collision damage (bumping the player, walls or other enemies).
    if ((e.variant==='swift'||e.secondVariant==='swift')&&(info.flags?.thorns||COLLISION_AUGS.has(info.flags?.aug))) return;
    // Centipede segments share the head's health; one blade pass that crosses
    // several segments still lands only once.
    if (TYPES[e.type].sharesHp) {
      const head=this.byId(e.parentId);
      if (!head) return;
      const key=`${this.attackSerial}|${info.blade||info.flags?.blade||'main'}|${credit}`;
      if (head.lastShared===key&&info.sweep) return;
      head.lastShared=key;
      return this.damageEnemy(head,amount,credit,{...info,hitTarget:e},now);
    }
    const attacker=credit&&this.playerInfo.get(credit),mod=attacker&&modifiers(attacker.augments);
    const burst=info.flags?.aug==='delayStamp',spread=info.flags?.aug==='overkill'||burst;
    if (!spread&&attacker?.fieldWardUntil>now) amount=Math.round(amount*1.3);
    if (mod&&!burst) amount=this.batch24Damage(e,this.batch22Damage(e,this.batch21Damage(e,this.batch18Damage(e,this.batch17Damage(e,amount,mod,now),attacker,mod,now),attacker,mod,now,info,credit),mod,now),credit,mod,now);
    if (e.exposeUntil>now&&!spread) amount=Math.round(amount*(1+V.exposeWeakness.damage));
    if (mod&&!spread) {
      const state=this.attackState.get(credit);
      const rhythm=mod.own.battleRhythm&&state?.battleRhythmUntil>now?V.battleRhythm.damage:0;
      const wall=(mod.own.wallPassage||mod.own.wallCitadel)?this.wallDamageBonus(attacker,now,!!info.sword):0;
      const execution=mod.own.deathSentence&&(e.tier==='boss'||e.tier==='elite')&&e.hp<=e.hpmax*V.deathSentence.hpBelow?V.deathSentence.damage:1;
      const first=!(e.seen&&e.seen[credit]);
      const opening=(mod.own.firstMeet&&first?V.firstMeet.damage:0)+(mod.own.revengeBlade&&e.revenge&&e.revenge[credit]>now?V.revengeBlade.damage:0);
      amount=Math.round(amount*(1+(info.swordBonus||0)+rhythm+wall+opening)*execution);
      if (mod.own.steadyDeal) amount=Math.round(amount*V.steadyDeal.damage);
      if (mod.own.allOrNothing&&info.sword) amount=this.random()<V.allOrNothing.chance?Math.round(amount*V.allOrNothing.high):V.allOrNothing.lowDamage;
      else if (mod.own.gamblerSword&&info.sword) amount=Math.max(1,Math.round(amount*(V.gamblerSword.min+this.random()*(V.gamblerSword.max-V.gamblerSword.min))));
      if (mod.own.bladeTempest&&e.sweptUntil>now) amount=Math.round(amount*(1+V.bladeTempest.damage));
      if (mod.own.tipFishing&&e.hookedUntil>now) amount=Math.round(amount*V.tipFishing.damage);
      if (mod.own.burningWeakness&&e.burnUntil>now) amount=Math.round(amount*(1+V.burningWeakness.damage));
      if (mod.own.exposeWeakness&&first) e.exposeUntil=now+V.exposeWeakness.durationMs;
      (e.seen||(e.seen={}))[credit]=true;
      if (this.isFireDamage(info)) {
        if (mod.synergy?.pyromancer>=2) amount=Math.round(amount*mod.fireDamageScale);
        if (mod.synergy?.pyromancer>=4&&e.burnUntil>now&&e.pyroHeat>0) amount=Math.round(amount*(1+e.pyroHeat));
      }
      if (mod.synergy?.dominator>=4&&now<(e.dominatedUntil||0)) amount=Math.round(amount*(1+(mod.controlBonusDamage||0.2)));
      amount=this.huntDamage(e,amount,credit,attacker,mod,info,now);
      const b29Pre=this.batch29PreHit(e,amount,credit,attacker,mod,info,now);
      amount=b29Pre.amount;info=b29Pre.info;
      amount=this.synergyExtraHit(e,amount,credit,attacker,mod,info,now);
    }
    let allCritChainMod=null;
    const swordZone=mod&&info.swordZone;
    const state=swordZone&&this.combatState(credit,attacker.lv||1);
    const guaranteed=state&&mod.own.decisiveHit&&(state.decisiveHits||0)>=V.decisiveHit.hits;
    const chase=state&&mod.own.relentless&&e.hp>=e.hpmax;
    if (swordZone&&!mod.own.steadyDeal&&!info.flags?.crit) {
      let chance=mod.critChance+mod.allCritChance+this.conditionalCrit(attacker,mod,e,now)+this.swordCritBonus(e,state,mod,now);
      if (mod.own.critThrust&&(info.flags.skill==='thrust'||info.flags.skill==='thousandSpears'||info.flags.skill==='rethrust'||info.flags.skill==='piercingExecute'||info.flags.skill==='comboThrustDash'||info.flags.skill==='comboThrustBoomerang')) chance=Math.max(chance,1);
      const chaos=mod.own.chaosBlade&&state.sk?.chaosMode===3&&now<state.sk.chaosUntil;
      if (swordZone.forceCrit||guaranteed||chase||chaos||attacker.metaCritBuffUntil>now||(chance>0&&this.random()<chance)) {
        const superHit=mod.own.superCrit&&this.random()<V.superCrit.chance;
        amount=Math.round(amount*this.critMultiplier(e,state,mod,chance,now)*(superHit?V.superCrit.damage:1));
        info={...info,flags:{...info.flags,crit:true,...(superHit?{superCrit:true}:{})}};
      }
    } else if (!swordZone&&mod&&!mod.own.steadyDeal&&!info.critRolled&&!info.flags?.crit) {
      const chance=mod.allCritChance+this.conditionalCrit(attacker,mod,e,now);
      if (attacker.metaCritBuffUntil>now||(chance>0&&this.random()<chance)) {
        const cState=this.attackState.get(credit),cFocus=mod.synergy?.crit>=4&&cState?.sk?.critFocusUntil>now?(mod.synergy.crit>=9?1.8:1.3):1;
        const superHit=mod.own.superCrit&&this.random()<V.superCrit.chance;
        const superMult=superHit?V.superCrit.damage:1;
        const extraCritDmg=(mod.own.exhaustCritPunish&&e.exhaustUntil>now?V.exhaustCritPunish.critDamage:0)+(mod.own.veilCritEdge&&cState?.sk?.veilUntil>now?V.veilCritEdge.critDamage:0);
        amount=Math.round(amount*(mod.critDamage+extraCritDmg+Math.max(0,chance-1)*(.5+(mod.own.overCrit?V.overCrit.damage:0)))*cFocus*superMult);
        if (mod.own.exhaustCritPunish&&e.exhaustUntil>now&&e.exhaustExtendedCastId!==(e.exhaustCastId||0)) {e.exhaustExtendedCastId=e.exhaustCastId||0;e.exhaustUntil+=V.exhaustCritPunish.extendMs;}
        info={...info,flags:{...info.flags,crit:true,...(superHit?{superCrit:true}:{})}};
        if (mod.own.critChain&&info.flags.aug!=='critChain') allCritChainMod={mod,superMult};
      }
    }
    if (mod) amount=this.batch29PostCrit(e,amount,credit,attacker,mod,info,now);
    if (mod&&mod.own.oneShotDuel&&info.sword&&e.tier!=='boss') amount=Math.max(amount,e.hp);
    if (mod&&info.flags?.crit&&mod.own.critJackpot) amount=this.critJackpot(e,amount,credit,now);
    if (mod&&mod.own.delayStamp&&this.stampHit(e,amount,credit,info,now)) return amount;
    if (mod) this.batch21Pre(e,credit,mod,info,now);
    // 로비: 용사의 검에 맞으면 대상 최대 체력의 10%가 깎인다.
    if (this.lobby&&info.sword&&!spread) amount=Math.max(1,Math.ceil(e.hpmax*LOBBY_SWORD_HP_RATE));
    this.hitBy=credit;
    if (bestiary.AI[e.type]) amount=bestiary.onDamage(this,e,amount,info,now);
    if (e.variant==='shield'||e.secondVariant==='shield') amount=this.variantDamage(e,amount,info,now);
    // 계약 '강철 갑옷': 갑옷이 남아 있으면 피해를 먼저 갑옷이 받는다(타격 수치는 그대로 보인다).
    const struck=amount;
    if (e.plate>0&&amount>0) {const soak=Math.min(e.plate,amount);e.plate-=soak;amount-=soak;}
    const executeThreshold=e.hpmax*(mod&&mod.own.executionerEye?V.executionerEye.hpBelow:V.guillotine.hpBelow);
    if (amount>0&&info.sweep&&info.sword&&mod&&mod.guillotine&&TYPES[e.type].tier!=='boss'&&e.hp-amount<=executeThreshold) {
      if (mod.own.executionerEye&&e.hp>amount) this.batch33Mark(e,credit,now);
      amount=Math.max(amount,e.hp);
    }
    if (amount>0&&info.sweep&&info.sword&&mod&&mod.own.executionerEye&&e.execMarkBy===credit&&e.execMarkUntil>now&&e.tier!=='boss'&&e.hp<=e.hpmax*V.executionerEye.markHpBelow) {e.execMarkUntil=0;amount=Math.max(amount,e.hp);}
    if (e.type==='stalker'&&amount>0) e.ramp=0;
    const hpBefore=e.hp;
    if (e.hp-amount<=0&&bestiary.AI[e.type]&&bestiary.onLethal(this,e,amount-e.hp,now)) {
      if (this.dps&&this.dps.playerId===credit) dpsPractice.add(this.dps,'damage',hpBefore);
      const r=this.reward(credit);
      if (r) r.hits.push({id:e.id,x:e.x,y:e.y,nx:info.nx||0,ny:info.ny||0,damage:amount,killed:false,...info.flags});
      return amount;
    }
    // Every point of damage a player lands, for vampLord and brink.
    if (credit) this.dealtBy.set(credit,(this.dealtBy.get(credit)||0)+Math.min(amount,e.hp));
    if (mod) this.batch19Dealt(credit,mod,info,Math.min(amount,e.hp));
    const overkill=Math.max(0,amount-e.hp);
    e.hp=Math.max(0,e.hp-amount);
    if (this.dps&&this.dps.playerId===credit) dpsPractice.add(this.dps,'damage',hpBefore-e.hp);
    const r=this.reward(credit),hit=info.hitTarget||e;
    if (r) {
      const killed=e.hp===0;
      const event={id:hit.id,x:hit.x,y:hit.y,nx:info.nx||0,ny:info.ny||0,damage:Math.max(struck,amount),killed,...info.flags};
      if(killed)event.enemyBody=compactObj({type:hit.type,r:hit.r,variant:hit.variant,phase:hit.phase,twinB:hit.twinB,maestroPhantom:hit.maestroPhantom});
      r.hits.push(event);
    }
    if (mod&&mod.own.bossLoot&&e.tier==='boss'&&e.hp>0) this.bossLootStage(e,credit,now);
    if (mod&&mod.own.bossPunch&&e.tier==='boss'&&e.hp>0&&info.flags?.aug!=='bossPunch') this.bossPunchHit(e,credit,attacker,now);
    if (mod&&info.flags?.crit&&mod.own.frostShatter&&e.rootedUntil>now&&e.shatterEnd!==e.rootedUntil) {
      // Only frozen (rooted) enemies shatter; a plain stun is not ice.
      e.shatterEnd=e.rootedUntil;
      this.boom(credit,'frostShatter',e,V.frostShatter.radius,V.frostShatter.power,now,{look:'iceShatter',hitIds:new Set([e.id]),once:true});
    }
    if (mod&&mod.own.endlessFreeze&&e.iceRootUntil>now&&e.shatterFor!==e.iceRootUntil) {
      e.shatterFor=e.iceRootUntil;
      this.boom(credit,'endlessFreeze',e,V.endlessFreeze.radius,V.endlessFreeze.power,now,{look:'iceShatter',tag:'iceShatter',hitIds:new Set([e.id]),once:true});
    }
    if (mod&&info.flags?.crit) {
      if (mod.own.critStreak) this.critStreak(credit,now);
      if (mod.own.critChainBlast) e.critHits=(e.critHits||0)+1;
      if (mod.synergy?.crit>=4) this.onCritSynergy(credit,attacker,mod,e,info,now);
    }
    if (mod&&mod.synergy?.dominator>=6&&e.hp>0) this.onDomHit(e,credit,attacker,mod,info,now);
    if (mod&&mod.own.comboMaster&&!spread&&!info.flags?.aug) this.comboMark(e,credit,attacker,mod,info,now);
    if (e.hp===0) this.onKilled(e,credit,now,{...info,overkill});
    else if (mod&&mod.own.snowmanRoll&&info.sword) this.snowHit(e,credit,attacker,mod,now);
    if (mod&&mod.own.soulBond&&credit&&info.flags?.aug!=='soulBond') this.soulShare(e,amount,credit,now);
    if (mod&&mod.own.painEcho&&info.flags?.aug!=='painEcho') this.queueEcho(e,amount,credit,now);
    if (mod) this.batch21Hit(e,credit,mod,info,now);
    if (mod) this.batch22Hit(e,credit,mod,info,now);
    if (mod) this.batch25Hit(e,credit,mod,info,now,amount);
    if (mod) this.batch32Hit(e,credit,mod,info,now);
    if (mod) this.batchAnomalyHit(e,credit,mod,info,now);
    if (mod&&mod.own.exhaustChainCollapse&&amount>0&&e.hp>0&&e.exhaustUntil>now&&(e.tier==='boss'||e.tier==='elite')&&!(info.flags&&info.flags.noExhaustChain)) {
      e.exhaustCollapseHits=(e.exhaustCollapseHits||0)+1;
      if (e.exhaustCollapseHits>=V.exhaustChainCollapse.bossHits) {e.exhaustCollapseHits=0;this.triggerExhaustCollapse(e,credit,attacker,mod,now);}
    }
    if (this.gardens33&&this.gardens33.length&&credit) this.batch33Pool(e,amount-overkill,credit,now);
    if (allCritChainMod) {
      const hitAt=info.hitTarget||e;
      const nexts=this.enemies.filter(o=>o!==e&&o.hp>0&&Math.hypot(o.x-hitAt.x,o.y-hitAt.y)<V.critChain.radius+o.r)
        .sort((a,b)=>Math.hypot(a.x-hitAt.x,a.y-hitAt.y)-Math.hypot(b.x-hitAt.x,b.y-hitAt.y)).slice(0,V.critChain.targets);
      for (const next of nexts) this.damageEnemy(next,Math.max(1,Math.round(amount*V.critChain.power*allCritChainMod.superMult)),credit,{flags:{lightning:true,aug:'critChain',fromX:hitAt.x,fromY:hitAt.y}},now);
    }
    if (swordZone&&amount>0) {
      const at={x:hit.x,y:hit.y},base=swordZone.base;
      if (mod.own.decisiveHit) state.decisiveHits=guaranteed?0:(state.decisiveHits||0)+1;
      this.battleRhythmHit(credit,attacker,state,mod,now);
      if (chase&&e.hp>0) this.applyStatus(e,{slow:[V.relentless.slow,V.relentless.slowMs]},now,credit,0);
      if (info.flags?.crit) {
        const superMult=info.flags.superCrit?V.superCrit.damage:1;
        this.applySwordCritStatus(e,attacker,state,mod,now,true);
        if (mod.own.weakSpot) e.exposedUntil=now+V.weakSpot.exposedMs*superMult;
        const dx=info.impactX??(hit.x-(info.flags?.fromX??attacker?.x??hit.x)),dy=info.impactY??(hit.y-(info.flags?.fromY??attacker?.y??hit.y)),d=Math.hypot(dx,dy)||1;
        this.swordCritEffects(credit,attacker,state,mod,e,now,superMult);
        this.critEffects(credit,attacker,state,mod,e,at,amount,base,dx/d,dy/d,now,superMult);
      }
      if (mod.stormMath) this.stormMathHit(state,mod,credit,at,base,now);
      if (mod.own.splitClones) this.splitClone(state,e,now);
      this.igniteSwordHit(e,credit,state,mod,base,now);
      this.lightningHit(credit,state,mod,e,at,base,now);
    }
    if (amount>0&&e.type==='masker') bestiary.tryMaskSwap(this,e,now);
    return amount;
  }
  conditionalCrit(player,mod,e,now) {
    const slowed=(e.skSlowUntil>now&&e.skSlow<1)||e.exhaustUntil>now||e.fieldSlowed||(e.overheated&&e.burnUntil>now);
    const opening=mod.own.criticalOpening&&(e.stunUntil>now||slowed)?V.criticalOpening.chance:0;
    const missing=player.hpmax>0?Math.max(0,1-player.hp/player.hpmax):0;
    const sk=this.attackState.get(String(player._id))?.sk;
    const persist=(mod.own.persistentAim&&sk&&sk.persistCrit)||0;
    const d20=(mod.own.cursedDice&&sk&&sk.d20&&sk.d20.until>now&&sk.d20.roll>=11&&sk.d20.roll<=19)?V.cursedDice.highCrit:0;
    return opening+(mod.own.bloodPrice?Math.floor((missing+Number.EPSILON)/V.bloodPrice.hpStep)*V.bloodPrice.chance:0)+persist+d20+(mod.own.exhaustCritPunish&&e.exhaustUntil>now?V.exhaustCritPunish.critChance:0)+(mod.own.veilCritEdge&&sk&&sk.veilUntil>now?V.veilCritEdge.critChance:0);
  }
  onKilled(e,credit,now,info={}) {
    const event=this.fieldEvent;
    if (event&&e.fieldEventId===event.id&&now<event.endsAt) {
      event.kills++;
      if (event.kills===event.goal) this.finishFieldEvent(credit||event.playerId,now);
    }
    if (credit) {
      this.isolationKill(e,credit,now);
      const killer=this.playerInfo.get(credit),kmod=killer&&modifiers(killer.augments),ksk=this.attackState.get(credit)?.sk;
      if (kmod&&ksk) this.synergyExtraKill(e,credit,kmod,ksk,now);
      if (kmod&&kmod.own.exhaustChainCollapse&&e.exhaustUntil>now&&!(info&&info.flags&&info.flags.noExhaustChain)) this.triggerExhaustCollapse(e,credit,killer,kmod,now);
      if (e.bloodBoilUntil>now&&e.bloodBoilBy&&!(info&&info.flags&&info.flags.aug==='bloodBoil')) {
        const owner=this.playerInfo.get(e.bloodBoilBy),omod=owner&&modifiers(owner.augments);
        if (omod) this.zones.push({id:`z-${++this.sequence}`,owner:e.bloodBoilBy,skill:'bloodFuel',look:'ringBurst',tag:'bloodBoil',shape:'circle',x:e.x,y:e.y,r:V.bloodFuelBloodBoil.radius,born:now,armAt:now,nextAt:now,ticksLeft:1,until:now+260,power:V.bloodFuelBloodBoil.power,base:this.skillBase(owner,omod,this.sk(this.combatState(e.bloodBoilBy,owner.lv||1)),now),status:{stun:V.bloodFuelBloodBoil.stunMs},hitIds:new Set(),aug:true});
      }
    }
    // Unfired attacks die with their owner; its parts collapse with it.
    this.cancelHazards(e.id, (e.tier==='boss'||e.type==='bell'||e.type==='knot') ? ()=>true : undefined);
    for (const other of this.enemies) if (other.parentId===e.id&&other.hp>0&&!other.keepAfterParent) {other.hp=0;other.silent=true;}
    if (e.variant) {
      this.variantKilled(e,now);
      if (credit) this.onVariantKill?.(credit,e.variant);
    }
    if (e.secondVariant) {
      this.variantKilled(e,now,e.secondVariant);
      if (credit) this.onVariantKill?.(credit,e.secondVariant);
    }
    if (e.tier==='boss') {
      const sources=new Set([e.id]);
      for (const other of this.enemies) if (other.summonerId===e.id&&other.hp>0) {other.hp=0;other.silent=true;}
      for(const part of this.enemies)if(part.parentId===e.id||part.summonerId===e.id)sources.add(part.id);
      for(const shot of this.projectiles)if(sources.has(shot.sourceId))shot.until=0;
      this.projectiles=this.projectiles.filter(s=>s.until>0);
      this.hazards=this.hazards.filter(h=>h.parentBossId!==e.id&&!sources.has(h.sourceId));
    }
    if (e.part) {
      const parent=this.byId(e.parentId);
      this.batch21Part(e,parent,credit,now);
      if (parent) bestiary.onPartKilled(this,parent,e,now,credit);
      return;
    }
    if (e.type==='banner') {
      const flag=this.spawn(null,'bannerFlag',now,{x:e.x,y:e.y});
      flag.part=true;flag.xp=0;flag.expireAt=now+10000;
    }
    const encounterComplete=(e.type!=='gatekeeper'&&!e.onePlus&&!e.pactTwin)||!this.byId(e.pairId);
    if(encounterComplete&&(this.bossRing?.bossId===e.id||this.bossRing?.pairId===e.id))this.bossRing=null;
    const prey=credit&&e.preyBy===credit&&this.playerInfo.get(credit),preyScale=prey&&modifiers(prey.augments).own.preyMark?V.preyMark.xp:1;
    let dropXp=Math.round(((e.loot||0)+(encounterComplete?e.xp:0))*preyScale);
    const killer=credit&&this.playerInfo.get(credit),mod=killer?modifiers(killer.augments):null;
    const flags=info.flags||{};
    const directKill=!flags.aug&&!flags.burn&&!flags.bleed&&!flags.thorns&&
      ((info.sweep&&!String(info.blade).startsWith('turret-')&&!String(info.blade).startsWith('sk-'))||
       flags.skill||flags.shock);
    if(killer&&mod?.own.originRecruit&&directKill&&!e.variant&&!e.secondVariant&&!e.big&&!e.tier&&!e.part&&!e.parentId&&!e.summonerId&&!e.splitChild&&!TYPES[e.type].fixed&&
      this.random()<V.originRecruit.chance){
      this.originRecruit(e,killer,now);
    }
    if(killer&&mod?.own.originEmbers&&flags.saberImpact){
      const ast=this.attackState.get(String(credit)),sk=ast&&this.sk(ast);
      if(sk&&now>=(sk.originEmbersAt||0)){sk.originEmbersAt=now+V.originEmbers.intervalMs;
        this.zones.push({id:`z-${++this.sequence}`,owner:String(credit),skill:'originEmbers',look:'campfire',shape:'circle',x:e.x,y:e.y,r:V.originEmbers.radius,born:now,armAt:now,nextAt:now+V.originEmbers.every,every:V.originEmbers.every,ticksLeft:V.originEmbers.durationMs/V.originEmbers.every,until:now+V.originEmbers.durationMs,power:V.originEmbers.power,base:stats(killer.lv||1,killer.augments,killer.difficulty,killer.mode==='pvp').damage*mod.damageScale,hitIds:new Set(),aug:true,fire:true});}
    }
    if (dropXp>0&&killer?.meta?.xpBonus>0) {
      // Carry hundredths across kills so small XP drops still contribute to the bonus.
      const bonus=dropXp*Math.round(killer.meta.xpBonus*100)+(this.metaXpRemainders.get(credit)||0);
      dropXp+=Math.floor(bonus/100);
      this.metaXpRemainders.set(credit,bonus%100);
    }
    if (this.mode==='pve'&&dropXp>0) this.dropOrb(e.x,e.y,dropXp,e.tier==='elite'||e.big||e.variant==='golden'?1:0);
    if (this.mode==='pve') this.dropShardOrb(e,killer,encounterComplete,now);
    const r=this.reward(credit);
    if (r) {
      if (this.mode!=='pve') r.xp+=dropXp;
      r.kills++;
      if (this.dps&&this.dps.playerId===credit) dpsPractice.add(this.dps,'kills',1);
      if (info.thrust) r.thrustKills++;
    }
    if (e.rushElite) this.rushReward(e);
    if (e.tier==='boss'&&this.mode==='pvp'&&encounterComplete) {
      this.nextPvpBossAt=Math.max(this.nextPvpBossAt||0,now+PVP_BOSS_EVERY_MS);
      if (credit) {
        this.bossKills.push(String(credit));
        if (r) r.bossKill=true;
      }
    }
    if (e.tier==='elite'&&this.mode==='pvp') {
      this.nextPvpEliteAt=Math.max(this.nextPvpEliteAt||0,now+90000);
    }
    if (e.tier==='boss'&&this.mode==='pve'&&encounterComplete) {
      const winner=killer||this.lastPlayers.find(p=>p.hp>0&&((e.participants&&e.participants.has&&e.participants.has(String(p._id)))||this.lastPlayers.length===1))||null;
      if (winner&&(!winner.tutorial||winner.tutorialFinished)&&!winner.dps) this.onBossDefeat?.(String(winner._id),e.type);
      this.pveBossRestUntil=now+PVE_BOSS_REST_MS;
      this.ringWave=null;
      this.nextRingWave=null;
      if (!e.ticketOwner&&e.level===this.pveBossMilestone) {
        // Start the next threat step at the kill time without changing the recorded combat time.
        this.pveThreatOffset=now-this.startedAt-threatStartMs(e.level+1);
        this.threatLevel=e.level+1;
        this.pveBossMilestone=null;
      }
      const rewarded=new Set(e.participants||[]);
      if (e.ticketOwner) rewarded.add(e.ticketOwner);
      const alive=[...rewarded].filter(id=>this.lastPlayers.some(p=>String(p._id)===id&&p.hp>0));
      for (const id of alive) {
        const pObj=this.lastPlayers.find(pl=>String(pl._id)===id);
        const extraBoss=pObj&&pObj.meta&&pObj.meta.enabled&&pObj.meta.doubleBossRewardChance>0&&this.random()<pObj.meta.doubleBossRewardChance?1:0;
        this.orbs.push({id:`a-${++this.sequence}`,kind:'augment',owner:id,x:Math.round(e.x),y:Math.round(e.y),r:20,xp:0,born:this.lastTime??0,
          count:((e.ticketOwner===id?V.bossSummonTicket.rewards:1)*(e.onePlus?V.bossOnePlusOne.rewards:1))+extraBoss,prismatic:e.ticketOwner===id||undefined});
      }
    }
    if (killer&&killer.meta&&killer.meta.enabled&&(e.tier==='elite'||(this.mode==='pvp'&&e.tier==='boss'&&encounterComplete))) {
      const pct=e.tier==='boss'?killer.meta.bossHealPct:killer.meta.eliteHealPct;
      if (pct>0) {
        const heal=Math.max(1,Math.round((killer.hpmax||100)*pct));
        const r=this.reward(credit);
        if (r) r.heal=(r.heal||0)+heal;
      }
    }
    if (mod?.own.anomalyTamer&&info.flags?.aug!=='anomalyTamer') this.tameVariant(e,killer,now);
    const summoned=/(^|\/)(turret|clone)-\d+/.test(String(info.blade||(info.flags&&info.flags.blade)||'')),boost=mod?.own.summonBoost&&summoned?1+V.summonBoost.power:1;
    info={...info,killBoost:boost};
    // A bomber cut down before its fuse runs out is defused: no blast.
    this.onSkillKill(e,credit,killer,mod,now,info.flags,info);
    // 들불: the fire jumps to the two nearest enemies within 220.
    if (mod && mod.wildfire && e.burnUntil>now) this.enemies
      .filter(o=>o!==e&&o.hp>0&&!(o.burnUntil>now)&&Math.hypot(o.x-e.x,o.y-e.y)<V.wildfire.radius+o.r)
      .sort((a,b)=>Math.hypot(a.x-e.x,a.y-e.y)-Math.hypot(b.x-e.x,b.y-e.y)).slice(0,V.wildfire.targets)
      .forEach(o=>this.burn(o,e.burnBy,e.burnDamage,now));
    if (e.type==='splitter') {
      const count=3+(this.random()<.5?1:0);
      const splitScale=this.mode==='pve'?pveRegularXpScale(e.level):1;
      const splitXp=e.xp>0?Math.round(TYPES.splitter.splitXp*splitScale):0;
      const miteXp=Math.floor(splitXp/count),remainder=splitXp%count;
      let awayA;
      if (info.nx||info.ny) awayA=Math.atan2(info.ny,info.nx);
      else if (this.lastPlayers.length) {
        const nearest=this.lastPlayers.reduce((b,p)=>Math.hypot(p.x-e.x,p.y-e.y)<Math.hypot(b.x-e.x,b.y-e.y)?p:b);
        awayA=Math.atan2(e.y-nearest.y,e.x-nearest.x);
      } else awayA=this.random()*Math.PI*2;
      for (let i=0;i<count;i++) {
        const a=awayA+(i-(count-1)/2)*0.55,cx=Math.cos(a),sy=Math.sin(a);
        const mite=this.spawn(null,'mite',now,{x:e.x+cx*18,y:e.y+sy*18},e.level);
        mite.xp=miteXp+(i<remainder?1:0);
        mite.phase='dash';mite.phaseUntil=mite.spawnReadyAt+320;mite.invulnUntil=mite.phaseUntil;mite.aimX=cx;mite.aimY=sy;
      }
    }
    // Augment blasts never start a fresh blast, except chainReaction's one
    // half-strength second generation.
    const generated=!!(flags.aug||flags.lightning);
    if (mod?.own.nukeChain&&(!generated||flags.aug==='nuke')) this.nuke(e,credit,killer,mod,flags.aug==='nuke'?flags.nuke+1:0,boost,now);
    if (mod?.own.overkill&&info.overkill>0&&flags.aug!=='overkill') {
      const v=V.overkill;
      const targets=this.enemies.filter(o=>o!==e&&o.hp>0&&!(o.invulnUntil>now)&&!TYPES[o.type].sharesHp)
        .sort((a,b)=>Math.hypot(a.x-e.x,a.y-e.y)-Math.hypot(b.x-e.x,b.y-e.y)).slice(0,v.targets);
      const total=Math.round(info.overkill*v.power*boost);
      targets.forEach((target,i)=>{
        const amount=Math.floor(total/targets.length)+Number(i<total%targets.length);
        this.damageEnemy(target,amount,credit,{critRolled:true,flags:{lightning:true,aug:'overkill',fromX:e.x,fromY:e.y}},now);
      });
    }
    const chainPrev=/^chain(\d)$/.exec(flags.aug||''),chainGen=chainPrev?Number(chainPrev[1])+1:1,chainMax=mod&&mod.own.criticalMass?V.criticalMass.maxGen:2;
    let chainOk=!!(mod&&mod.chainReaction&&(!generated||(chainPrev&&chainGen<=chainMax)));
    if (chainOk&&chainGen>1&&mod.own.criticalMass) {
      if (this.chainFrame!==now) {this.chainFrame=now;this.chainCount=0;}
      chainOk=++this.chainCount<=V.criticalMass.maxPerFrame;
    }
    const cannon=mod&&mod.own.cannonCorpse&&!generated&&info.sword&&this.batch33Corpse(e,credit,killer,mod,info,now);
    if (chainOk) {
      const second=chainGen>1,demo=mod.synergy?.demolitionist||0;
      const dScale=demo>=2?mod.explosionDamageScale:1,rScale=demo>=2?mod.explosionRadiusScale:1;
      const pwr=(chainGen>1?(mod.own.criticalMass?V.criticalMass.power:V.chainReaction.secondPower):V.chainReaction.power)*boost,rad=Math.round(V.chainReaction.radius*rScale*(chainGen>1&&mod.own.criticalMass?1+(chainGen-1)*V.criticalMass.radiusStep:1));
      const amount=Math.round(stats(killer.lv||1,killer.augments,killer.difficulty,killer.mode==='pvp').damage*mod.damageScale*pwr*dScale);
      if (r) r.hits.push({id:`${e.id}-chain`,x:e.x,y:e.y,damage:0,burst:mod.own.criticalMass?'criticalMassBlast':'corpseBlast',r:rad});
      for (const other of [...this.enemies]) if (other!==e && other.hp>0 && Math.hypot(other.x-e.x,other.y-e.y)<rad+other.r) {
        this.damageEnemy(other,amount,credit,{flags:{shock:true,aug:`chain${chainGen}`}},now);
        if (demo>=4&&other.hp>0) this.applyDemoHit(other,{owner:credit},mod,now);
      }
      if (demo>=6&&killer) this.onDemoExplosion(credit,killer,mod,this.sk(this.combatState(credit,killer.lv||1)),{x:e.x,y:e.y},rad,pwr*dScale,now,second?{demoEcho:true}:null);
    }
    if (mod && mod.corpseBomb>0 && !generated && !cannon) {
      // 시체 폭발: 200% of the killer's attack.
      const demo=mod.synergy?.demolitionist||0,dScale=demo>=2?mod.explosionDamageScale:1,rScale=demo>=2?mod.explosionRadiusScale:1;
      const rad=Math.round(V.corpseBomb.radius*rScale);
      const amount=Math.round(stats(killer.lv||1,killer.augments,killer.difficulty,killer.mode==='pvp').damage*mod.damageScale*mod.corpseBomb*boost*dScale);
      if (r) r.hits.push({id:e.id,x:e.x,y:e.y,damage:0,burst:'corpseBlast',r:rad});
      for (const other of this.enemies) if (other!==e && other.hp>0 && Math.hypot(other.x-e.x,other.y-e.y)<rad) {
        this.damageEnemy(other,amount,credit,{flags:{shock:true,aug:'corpse'}},now);
        if (demo>=4&&other.hp>0) this.applyDemoHit(other,{owner:credit},mod,now);
      }
      if (demo>=6&&killer) this.onDemoExplosion(credit,killer,mod,this.sk(this.combatState(credit,killer.lv||1)),{x:e.x,y:e.y},rad,mod.corpseBomb*boost*dScale,now,null);
    }
  }
  explode(e,now,{hurtPlayers,credit,players=[]}) {
    e.hp=0;e.phase='exploded';
    const r=this.reward(credit);
    if (r) r.hits.push({id:e.id,x:e.x,y:e.y,damage:0,burst:'bomb'});
    const vfx=ELEMENTAL_VARIANTS.has(e.variant)?e.variant:e.secondVariant;
    const radius=bomberRadius(e);
    this.blasts.push({id:`b-${++this.sequence}`,x:e.x,y:e.y,r:radius,at:now,kind:vfx});
    if (e.variant==='toxic') this.variantKilled(e,now);
    if (e.secondVariant==='toxic') this.variantKilled(e,now,e.secondVariant);
    if (!hurtPlayers) return [];
    const damage=[],blast={sourceType:e.type,vfx,secondVfx:vfx===e.secondVariant?undefined:e.secondVariant,variantPower:e.power};
    for (const p of players) {
      const id=String(p._id);
      if (circleTouchesBox(e.x,e.y,radius,playerHurtbox(p.x,p.y,p.r||25))&&this.canReceiveHit(id,now)) {
        damage.push({id,amount:this.outgoing(e,BOMB_DAMAGE*e.power,now),source:'bomber:blast',aoe:{x:e.x,y:e.y,r:radius},
          knockback:this.attackKnockback(p.x-e.x,p.y-e.y,BOMB_KNOCKBACK)});
        this.markRevenge(id,e.id,now,blast,p);
      }
    }
    for (const ally of this.tamedVariantTargets(now)) {
      if (Math.hypot(ally.x-e.x,ally.y-e.y)<radius+ally.r)
        this.damageTamedVariant(ally,this.outgoing(e,BOMB_DAMAGE*e.power,now),now,e);
    }
    return damage;
  }
  // Stops a dash-type move (exhaust): no velocity, no dash invulnerability, short recovery.
  cancelDash(e,now) {
    if (!DASH_PHASES.has(e.phase)&&!(e.type==='centipede'&&e.phase==='run')) return;
    e.vx=0;e.vy=0;e.pushVx=0;e.pushVy=0;e.passThrough=false;e.invulnUntil=0;
    e.chargeElapsed=null;e.dashSweeping=false;
    e.phase='recover';e.phaseUntil=now+500;
  }
  markRevenge(playerId,sourceId,now,attack,player) {
    if (attack?.poison) this.applyPoison(playerId,attack.sourceType,attack.poisonDamage??attack.damage,now,player);
    if (player&&ELEMENTAL_VARIANTS.has(attack?.vfx)&&!(attack.poison&&attack.vfx==='toxic')) this.variantHit(player,attack.vfx,attack.sourceType,attack.variantPower,now);
    if (player&&ELEMENTAL_VARIANTS.has(attack?.secondVfx)&&!(attack.poison&&attack.secondVfx==='toxic')) this.variantHit(player,attack.secondVfx,attack.sourceType,attack.variantPower,now);
    const found=sourceId&&this.byId(sourceId);
    if (!found) return;
    const e=TYPES[found.type].sharesHp?this.byId(found.parentId)||found:found;
    const p=player||this.playerInfo.get(String(playerId))||(this.lastPlayers||[]).find(q=>String(q._id)===String(playerId));
    const own=p&&modifiers(p.augments).own;
    if (own&&own.revengeBlade) (e.revenge||(e.revenge={}))[String(playerId)]=now+V.revengeBlade.durationMs;
    if (own&&own.grudge) this.noteAttacker(String(playerId),e.id,now);
    // 벌집: the swarm chases whoever hit this player last.
    if (own&&own.hornetNest) (this.lastAttacker||(this.lastAttacker=new Map())).set(String(playerId),{id:e.id,at:now});
    if (!attack&&p) {
      if (e.variant) this.variantHit(p,e.variant,e.type,e.power,now);
      if (e.secondVariant) this.variantHit(p,e.secondVariant,e.type,e.power,now);
    }
  }
  // Exhausted enemies hit softer.
  outgoing(e,amount,now) {return Math.round(amount*(now<(e.exhaustUntil||0)?spellDefs.exhaust.damageScale:1)*(now<(e.exhaustExtraMinusUntil||0)?(1-V.exhaustShieldSteal.extraDamageMinus):1));}
  attackKnockback(dx,dy,force=ATTACK_KNOCKBACK) {
    const length=Math.hypot(dx,dy);
    if (length>0) return {dvx:dx/length*force,dvy:dy/length*force};
  }
  burn(e,by,damage,now,duration=3000,fromStatus=false,igniteEvery=0,inclusiveBurnEnd=false) {
    const caster=by&&this.playerInfo.get(by);
    if (igniteEvery&&caster&&modifiers(caster.augments).own.igniteLongFlame) duration+=V.igniteLongFlame.burnExtendMs;
    if (e.burnUntil>now&&e.igniteBy===by&&now>=(e.igniteBurstAt?.[by]||0)&&caster&&modifiers(caster.augments).own.igniteBurst) {
      const left=e.burnUntil-e.burnTick,gap=this.dotGap(e,e.burnBy,now);
      const ticks=e.inclusiveBurnEnd?Math.max(0,Math.floor(left/gap)+1):Math.max(0,Math.ceil(left/gap));
      const bursts=e.igniteBurstAt||(e.igniteBurstAt=Object.create(null));
      bursts[by]=now+V.igniteBurst.intervalMs;
      e.burnUntil=0;
      if (ticks>0&&e.burnDamage>0&&this.damageEnemy(e,e.burnDamage*ticks,by,{flags:{burn:true,aug:'igniteBurst'}},now)>0) {
        this.addRenderZone('igniteBurst','igniteBurst',e,now,240,{owner:by,look:'igniteBurst',r:e.r});
      }
      if (!(e.hp>0)) return;
    }
    if (!(e.burnUntil>now)) e.burnTick=now+1000;
    const sameIgnite=e.burnUntil>now&&e.igniteBy===by;
    if (!sameIgnite||!igniteEvery) e.reigniteHits=0;
    e.igniteBy=igniteEvery?by:null;
    e.inclusiveBurnEnd=inclusiveBurnEnd;
    e.igniteSpreadAt=igniteEvery?(sameIgnite?e.igniteSpreadAt:now+igniteEvery):0;
    e.burnUntil=now+duration;e.burnBy=by;e.burnDamage=Math.max(1,damage);e.emberGen=0;
    if (by&&e.skSlowUntil>now) this.batch33Thermal(e,by,now);
    if (!fromStatus&&by) this.batch21Status(e,{burn:true},now,by);
  }
  // A spent orb starts a shared refill timer for all missing slots.
  orbState(state,mod,now) {
    if (!mod.orbs) {state.orbs=null;return null;}
    let o=state.orbs;
    const regen=Math.round(mod.orbRegen/this.summonSpeedMult(mod,state.sk,now));
    if (!o||o.up.length!==mod.orbs) o=state.orbs={up:Array(mod.orbs).fill(true),nextAt:now+regen};
    o.regen=regen;
    const down=o.up.indexOf(false);
    if (down>=0&&now>=o.nextAt) {o.up[down]=true;o.nextAt=now+o.regen;}
    return o;
  }
  popOrb(state,orbs,index,now) {
    if (!orbs.up.includes(false)) orbs.nextAt=now+orbs.regen;
    orbs.up[index]=false;
    for (const key of state.touching.keys()) if (orbIndex(key.split('|')[0])===index) state.touching.delete(key);
  }
  fireOrb(player,state,mod,orbs,blades,base,now) {
    if (!mod.own.orbVolley||!orbs||now<orbs.nextAt||orbs.up.includes(false)) return;
    const spec=V.orbVolley;
    let target,range=spec.range;
    for (const enemy of this.enemies) {
      if (enemy.hp<=0||now<(enemy.invulnUntil||0)) continue;
      const distance=Math.hypot(enemy.x-player.x,enemy.y-player.y)-enemy.r;
      if (distance<range) {target=enemy;range=distance;}
    }
    if (!target) return;
    const reach=(player.r||25)+V.orb.orbit;
    let shot,distance=Infinity;
    for (let i=0;i<orbs.up.length;i++) {
      if (!orbs.up[i]) continue;
      const blade='orb-'+i,pose=blades.get(blade)?.at(-1);
      if (!pose) continue;
      const x=player.x-Math.sin(pose.sw_angle)*reach;
      const y=player.y-Math.cos(pose.sw_angle)*reach;
      const dx=target.x-x,dy=target.y-y,d=Math.hypot(dx,dy);
      if (d<distance) {shot={x,y,dx,dy};distance=d;}
    }
    if (!shot) return;
    const speed=spec.speed/(distance||1);
    const sumSize=this.summonSizeMult(mod,state.sk,now),sumDmg=this.summonDamageMult(mod,state.sk,now,target,String(player._id));
    this.projectiles.push({id:`s-${++this.sequence}`,owner:'player',sourceId:String(player._id),kind:'guardianOrb',
      x:shot.x,y:shot.y,vx:shot.dx*speed,vy:shot.dy*speed,r:V.orb.diameter/2*sumSize,
      damage:Math.max(1,Math.round(base*spec.power*sumDmg)),until:now+spec.flightMs});
    orbs.nextAt=now+orbs.regen;
  }
  stepOrbShot(shot,now,dt) {
    if (now>=shot.until) return;
    const dx=shot.vx*dt,dy=shot.vy*dt,lengthSq=dx*dx+dy*dy;
    let target,first=Infinity;
    for (const enemy of this.enemies) {
      if (enemy.hp<=0||now<(enemy.invulnUntil||0)) continue;
      const x=enemy.x-shot.x,y=enemy.y-shot.y,r=enemy.r+shot.r;
      const offset=x*x+y*y-r*r;
      let hit=0;
      if (offset>0) {
        const dot=x*dx+y*dy,disc=dot*dot-lengthSq*offset;
        if (!lengthSq||dot<=0||disc<0) continue;
        hit=(dot-Math.sqrt(disc))/lengthSq;
      }
      if (hit<=1&&hit<first) {target=enemy;first=hit;}
    }
    if (target) {
      const owner=shot.sourceId&&this.playerInfo.get(shot.sourceId),omod=owner&&modifiers(owner.augments);
      const marked=omod?.synergy?.summoner>=6&&target.commandMarkUntil>now&&target.commandMarkBy===shot.sourceId?1.35:1;
      const crit=shot.crit&&omod&&!omod.own.steadyDeal;
      const info=crit?{critRolled:true,flags:{...(shot.aug?{aug:shot.aug}:{}),crit:true}}:shot.aug?{flags:{aug:shot.aug}}:{};
      this.damageEnemy(target,Math.max(1,Math.round(shot.damage*marked*(crit?omod.critDamage:1))),shot.sourceId,{...info,impactX:shot.vx,impactY:shot.vy},now);
      shot.until=0;
    } else {shot.x+=dx;shot.y+=dy;}
  }
  // The forge's scrap shot: any sword sends it flying away from the player,
  // no augment needed. It then hits enemies for two sword hits.
  batShot(s,id,origin,base,now) {
    this.reward(id).hits.push({id:s.id,x:s.x,y:s.y,damage:0,deflect:true});
    const p=this.playerInfo.get(id),st=this.attackState.get(id),mod=p&&modifiers(p.augments);
    if (mod&&st) this.onResolveBlock(id,this.sk(st),mod,now);
    const dx=s.x-origin.x,dy=s.y-origin.y,d=Math.hypot(dx,dy)||1;
    this.reflectShot(s,id,now,mod,{vx:dx/d*SLAG_BAT_SPEED,vy:dy/d*SLAG_BAT_SPEED,damage:Math.round(base*SLAG_BAT_POWER),until:now+SLAG_BAT_MS,hitIds:[],batable:false});
  }
  // An enemy shot stopped by the player: 반사 sends it back, otherwise it is gone.
  swatShot(s,id,origin,mod,base,now,normal) {
    this.reward(id).hits.push({id:s.id,x:s.x,y:s.y,damage:0,deflect:true});
    if (!mod.parry) {this.clearShot(s,id,now);return;}
    const st=this.attackState.get(id);
    if (st) this.onResolveBlock(id,this.sk(st),mod,now);
    s.crit=!!mod.own.deadlyReflect;
    if (s.batted) {
      // A batted wheel flies away from the player, whatever the blade's spin.
      const dx=s.x-origin.x,dy=s.y-origin.y,d=Math.hypot(dx,dy)||1;
      this.reflectShot(s,id,now,mod,{vx:dx/d*V.parry.batSpeed,vy:dy/d*V.parry.batSpeed,damage:Math.round(base*V.parry.power),until:now+V.parry.batMs,hitIds:[],batted:false});
      return;
    }
    let vx=-s.vx,vy=-s.vy;
    if (normal) {const dot=s.vx*normal.x+s.vy*normal.y;vx=s.vx-2*dot*normal.x;vy=s.vy-2*dot*normal.y;}
    this.reflectShot(s,id,now,mod,{vx:vx*V.parry.speed,vy:vy*V.parry.speed,damage:Math.round(base*V.parry.power),until:now+V.parry.flightMs,hitIds:[]});
    if (mod.own.aimedParry) s.aimedParry=V.aimedParry.maxHits;
  }
  // 반짝이는 파편: a shot meeting the player's sword throws shards at the two
  // nearest enemies, once per shot.
  shatterShot(s,id,base,now) {
    if (s.shardedBy===id) return;
    s.shardedBy=id;
    const at={x:s.x,y:s.y};
    this.enemies.filter(e=>e.hp>0&&Math.hypot(e.x-at.x,e.y-at.y)<V.shards.range+e.r)
      .sort((a,b)=>Math.hypot(a.x-at.x,a.y-at.y)-Math.hypot(b.x-at.x,b.y-at.y)).slice(0,V.shards.targets)
      .forEach(e=>this.damageEnemy(e,Math.max(1,Math.round(base*V.shards.power)),id,{flags:{aug:'shards',shard:true,fromX:at.x,fromY:at.y}},now));
  }
  combatState(id,lv=1,states=this.attackState) {
    let state=states.get(id);
    if (!state) {state={token:0,charges:0,quakeAt:0,lightningAt:0,smiteAt:0,lastHitAt:-Infinity,stormHits:0,stormAt:0,regenAt:0,riposteHurt:null,riposteAt:0,vampWindow:0,vampHealed:0,vampireCarry:0,touching:new Map(),novaLevel:lv,burstAt:{},igniteUntil:0};states.set(id,state);}
    return state;
  }
  // Server half of the D/F spells (barrier lives in progression).
  castSpell(player,spellId,now) {
    const id=String(player._id),spell=SPELLS.find(s=>s.id===spellId);
    if (!spell) return;
    if ((player.sleepUntil||0)>now) return 0;
    if (spellId==='ignite') {
      const own=modifiers(player.augments).own,bonus=own.burningWeakness?V.burningWeakness.durationBonus:0;
      this.combatState(id,player.lv).igniteUntil=now+spell.duration+Math.round(spell.duration*bonus);
    }
    if (spellId==='exhaust') {
      const mod=modifiers(player.augments),pandemic=mod.own.exhaustPandemic;
      const domTier=mod.synergy?.dominator||0,domCtrl=domTier>=2?(mod.controlScale||1):1;
      const spread=pandemic?{until:now+Math.round(spell.duration*V.exhaustPandemic.durationScale*domCtrl),seen:new Set()}:null;
      const castId=++this.sequence;
      let hitCount=0,hitBig=false;
      let ringTarget=null,ringDistance=Infinity;
      const exRadius=mod.own.exhaustTimeFreeze?V.exhaustTimeFreeze.range:spell.radius;
      const exMax=mod.own.exhaustTimeFreeze?V.exhaustTimeFreeze.maxTargets:Infinity;
      for (const e of this.enemies) {
        if (hitCount>=exMax) break;
        const distance=Math.hypot(e.x-player.x,e.y-player.y);
        if (!(e.hp>0)||distance>=exRadius+e.r) continue;
        e.exhaustUntil=Math.max(e.exhaustUntil||0,spread?.until??now+Math.round(spell.duration*domCtrl));
        e.exhaustBy=id;e.exhaustCastId=castId;hitCount++;
        if (e.tier==='boss'||e.tier==='elite') hitBig=true;
        if (mod.own.exhaustTimeFreeze) {
          if (e.tier==='boss') {e.stunUntil=Math.max(e.stunUntil||0,now+V.exhaustTimeFreeze.bossStunMs);e.slowUntil=Math.max(e.slowUntil||0,now+4000);e.slowFactor=Math.min(e.slowFactor||1,V.exhaustTimeFreeze.bossSlow);}
          else {e.stunUntil=Math.max(e.stunUntil||0,now+V.exhaustTimeFreeze.freezeMs);}
        }
        if (mod.own.exhaustWeightCrush) {
          const stunMs=e.tier==='boss'?V.exhaustWeightCrush.bossStunMs:V.exhaustWeightCrush.stunMs;
          e.stunUntil=Math.max(e.stunUntil||0,now+Math.round(stunMs*domCtrl));
        }
        if (mod.own.exhaustShieldSteal) e.exhaustExtraMinusUntil=Math.max(e.exhaustExtraMinusUntil||0,e.exhaustUntil);
        if (domTier>=4) e.dominatedUntil=Math.max(e.dominatedUntil||0,e.exhaustUntil+1500);
        if (spread) {
          spread.seen.add(e.id);
          (e.exhaustSpreads||(e.exhaustSpreads=[])).push(spread);
        }
        if (mod.own.xF03&&distance<ringDistance) {ringTarget=e;ringDistance=distance;}
      }
      if (mod.own.exhaustTimeFreeze) {
        for (const s of this.projectiles) if (s.owner==='enemy'&&s.until>now&&!s.unblockable&&Math.hypot(s.x-player.x,s.y-player.y)<=V.exhaustTimeFreeze.range) this.clearShot(s,id,now);
      }
      if (mod.own.exhaustShieldSteal&&hitCount>0) {
        const pct=Math.min(V.exhaustShieldSteal.maxShield,hitCount*V.exhaustShieldSteal.shieldPerEnemy)+(hitBig?V.exhaustShieldSteal.bossShield:0);
        this.giveShield({player,id,sk:this.sk(this.combatState(id,player.lv||1)),mod,now},pct*(player.hpmax||100),V.exhaustShieldSteal.shieldMs,'exhaustShieldSteal');
      }
      if (ringTarget) {
        const v=V.xF03;
        this.zones.push({id:`z-${++this.sequence}`,owner:id,skill:'exhaust',look:'exhaustRing',shape:'circle',
          x:ringTarget.x,y:ringTarget.y,r:v.radius,born:now,armAt:now,nextAt:now,ticksLeft:v.ticks,every:v.intervalMs,
          until:now+v.durationMs,power:0,base:0,status:{slow:[v.slow,v.slowMs]},excludedEnemyId:ringTarget.id,hitIds:new Set(),aug:true});
      }
    }
    if (modifiers(player.augments).own.cooldownDecor) this.cooldownDecorSleep(player,id,this.sk(this.combatState(id,player.lv||1)),now);
    this.spellHooks(player,spellId,now);
    return 0;
  }
  chronoSlow(x,y,players) {
    let best=1;
    const now=this.lastTime??0;
    if (this.gardens33) for (const z of this.gardens33) if (now<z.until&&Math.hypot(z.x-x,z.y-y)<z.r) best=Math.min(best,z.frozenSlow);
    for (const p of players) {
      const st=this.attackState.get(String(p._id));
      if (st?.sk?.synRunnersHighUntil>now) best=Math.min(best,0.45);
      const pMod=modifiers(p.augments);
      if (st?.sk?.synChronoUntil>now) best=Math.min(best,(pMod.synergy?.chronomancer||0)>=9?0.45:0.7);
      if (!pMod.chrono || p.hp>(p.hpmax||100)*V.chrono.hpBelow) continue;
      if (Math.hypot(p.x-x,p.y-y)<V.chrono.radius) best=Math.min(best,V.chrono.speed);
    }
    return best;
  }
  step(players, now) {
    this.playerCorrections=[];
    this.blasts=this.blasts.filter(b=>now-b.at<700);
    const living=players.filter(p=>p.hp>0||p.reviveHold);
    living.forEach(p=>this.playerInfo.set(String(p._id),p));
    players = living.filter(p => !p.choosingAugment && !p.reviveHold);
    const dt = this.lastTime === null ? .1 : Math.min(.15, Math.max(0, (now - this.lastTime) / 1000));
    this.lastTime = now;
    const alive = new Set(players.map(p => String(p._id)));
    for (const id of this.lastAttack.keys()) if (!alive.has(id)) {this.lastAttack.delete(id);this.attackState.delete(id);}
    for (const id of this.invulnerableUntil.keys()) if (!alive.has(id)) this.invulnerableUntil.delete(id);
    for (const id of this.rewards.keys()) if (!living.some(p=>String(p._id)===id)) this.rewards.delete(id);
    for (const id of this.dealtBy.keys()) if (!alive.has(id)) this.dealtBy.delete(id);
    for (const id of this.playerInfo.keys()) if (!living.some(p=>String(p._id)===id)) this.playerInfo.delete(id);
    if (!living.length) {
      this.enemies = [];this.projectiles=[];this.blasts=[];this.hazards=[];this.zones=[];this.walls=[];this.decoys=[];this.orbs=[];
      this.clearTamedVariants();
      this.bladeContacts.clear();
      this.posHistory=[];
      this.trails.clear();this.bleeds.clear();this.encounters.clear();this.bossKills=[];this.bossRing=null;this.bossDelay=null;this.ringWave=null;this.nextRingWave=null;
      this.nextSpawn = now;this.startedAt=null;this.threatLevel=1;this.seededMilestones=false;
      this.tutorialIntroSpawned=false;this.nextTutorialFireTargets=0;
      this.pveThreatOffset=0;this.pveBossMilestone=null;this.pveBossRestUntil=null;
      this.pveBossOrder=[];this.fieldEvent=null;this.fieldEventStage=0;this.fieldEventOrder=[];this.fieldRushCount=0;this.metaXpRemainders.clear();
      this.nextPvpEliteAt=0;this.nextPvpBossAt=0;this.nextCaptureOrbAt=0;this.eliteOrder=null;this.elitePacks=null;this.attackState.clear();this.physics.clear();
      return [];
    }
    this.lastPlayers=living;
    const active = living.filter(p => !p.choosingAugment && !p.reviveHold && !((p.stealthUntil || 0) > now));
    const allPaused = living.every(p => p.choosingAugment || p.reviveHold);
    if (allPaused) {
      // Everyone is choosing an augment: freeze the room, including its clock.
      const shift=dt*1000;
      // Status timers from the player's skills (burn, bleed, stun, slow, ...) hold along with the enemy's own clock.
      const enemyTimeFields=new Set(['nextShot','nextHop',...bestiary.TIME_FIELDS]);
      this.enemies.forEach(e=>{
        for (const k of Object.keys(e)) if (typeof e[k]==='number'&&e[k]>0&&(enemyTimeFields.has(k)||/(Until|At|Tick)$/.test(k))) e[k]+=shift;
        e.vx=0;e.vy=0;e.angularVelocity=0;
      });
      this.projectiles.forEach(s=>{
        for(const k of ['until','returnAt','recallAt','landAt','pauseAt','launchAt','homingAt','homingUntil'])if(s[k])s[k]+=shift;
      });
      this.hazards.forEach(h=>{h.armAt+=shift;h.until+=shift;h.born+=shift;if(h.showAt!=null)h.showAt+=shift;});
      // Skill zones (wind blades, ember fields, ...) keep their own clocks; hold them too.
      const shiftZone=z=>{for(const k of Object.keys(z)){const v=z[k];if(typeof v==='number'&&v>0&&(k==='born'||k==='until'||/At$|Until$/.test(k)))z[k]=v+shift;}};
      this.zones.forEach(shiftZone);
      (this.renderZones||[]).forEach(shiftZone);
      this.pauseTamedVariants(shift);
      if (this.fieldEvent) {
        this.fieldEvent.startedAt+=shift;
        this.fieldEvent.endsAt+=shift;
      }
      for (const p of living) {
        if (p.fieldWardUntil>now-shift) p.fieldWardUntil+=shift;
        if (p.metaCritBuffUntil>now-shift) p.metaCritBuffUntil+=shift;
      }
      if(this.bossRing){
        this.bossRing.born+=shift;
        for(const obstacle of this.bossRing.obstacles||[]) if(obstacle.regenAt){
          obstacle.regenAt+=shift;obstacle.brokenAt+=shift;
        }
      }
      if(this.bossDelay)this.bossDelay.at+=dt*1000;if(this.ringWave)this.ringWave.at+=dt*1000;if(this.nextRingWave!=null)this.nextRingWave+=dt*1000;this.nextSpawn+=dt*1000;if(this.startedAt!==null)this.startedAt+=dt*1000;
      if (this.pveBossRestUntil>now-shift) this.pveBossRestUntil+=shift;
      const damage=this.dps?[]:this.resolveContacts(living,now);
      this.recordPoses(now);
      return damage;
    }
    if (!active.length) {
      // Living players are all stealthed (e.g. solo PvP entry): do not target or hurt them.
      return [];
    }
    players = active;
    const tutorialPlayer=this.mode==='pve'?players.find(p=>p.tutorial&&!p.tutorialFinished):null;
    const tutorialPhase=tutorialPlayer?(tutorialPlayer.tutorialPhase||'intro'):undefined;
    const holdTutorialWaves=['intro','move','marker','target','targetPractice','basic','thrust','kill'].includes(tutorialPhase);
    const limitTutorialWaves=holdTutorialWaves||tutorialPhase==='pickup';
    if (this.startedAt===null) this.startedAt=now;
    else if(limitTutorialWaves)this.startedAt+=dt*1000;
    const elapsed=Math.max(0,now-this.startedAt);
    const roomMaxLv = Math.max(...players.map(p => p.lv || 1));
    const timedLevel=this.pveBossMilestone??timeToThreat(elapsed-this.pveThreatOffset);
    let level = (this.nextSpawn === Infinity && this.encounters.size > 100) ? 1 : (this.mode==='pve'?timedLevel:levelToThreat(roomMaxLv));
    this.threatLevel = level;
    const tutorial=this.tutorialActive();
    const bossResting=now<this.pveBossRestUntil;
    if (this.mode === 'pve'&&!this.lobby&&!limitTutorialWaves&&!bossResting) {
      if (!this.seededMilestones) {
        this.seededMilestones = true;
        for (let m = 1; m < level; m++) if (bestiary.encounterFor(m)) this.encounters.add(m);
      }
      for (let m = 1; m <= level; m++) {
        const encounter = this.pveEncounter(m);
        if (encounter && !this.encounters.has(m)) {
          // Elite packs wait until no boss is up or about to arrive.
          if (encounter.tier!=='boss'&&(this.bossDelay||this.bossFightActive())) continue;
          this.encounters.add(m);
          if (encounter.tier==='boss') {
            this.pveBossMilestone=m;
            level=m;
            this.threatLevel=level;
            // Field XP is vacuumed into the players first; the boss arrives once it has settled.
            for (const o of this.orbs) if (o.kind!=='capture') o.vac=true;
            this.bossDelay={m,encounter,at:now+BOSS_VACUUM_MS};
            break;
          }
          if (tutorial) continue;
          const player = players[Math.floor(this.random()*players.length)];
          let pack=this.elitePack(m);
          // 계약 '포위 증원': 정예 무리를 3마리까지 채운다.
          const want=contracts.anyContract(players,'swarmSurge')?contracts.CONTRACT_FX.swarmSurge.eliteCount:0;
          if (pack.length&&pack.length<want) {pack=pack.slice();for (let i=0;pack.length<want;i++) pack.push(pack[i]);}
          for (const type of pack) this.spawn(player,type,now,this.aroundPlayer(player,460),m);
        }
      }
      if (this.bossDelay&&now>=this.bossDelay.at&&!this.bossFightActive()) {
        const {m,encounter}=this.bossDelay;this.bossDelay=null;
        const player = players[Math.floor(this.random()*players.length)];
        const foe=this.spawn(player,encounter.type,now,this.aroundPlayer(player,520),m);
        this.bossRing=this.makeBossRing(player,foe,now);
        this.onBossStart?.(player._id,foe.type);
      }
      // 보스 소환권: the summoned boss waits until no other boss is up.
      if (!this.bossDelay&&!this.bossFightActive()) {
        const buyer=players.find(p=>p.pendingBossSummon&&p.hp>0);
        if (buyer) {
          buyer.pendingBossSummon=false;
          const foe=this.spawn(buyer,this.pveBossPool[Math.floor(this.random()*this.pveBossPool.length)],now,this.aroundPlayer(buyer,520),level);
          foe.ticketOwner=String(buyer._id);
          if (foe.pairId) {const twin=this.byId(foe.pairId);if (twin) twin.ticketOwner=foe.ticketOwner;}
          this.bossRing=this.makeBossRing(buyer,foe,now);
        }
      }
    } else if (this.mode==='pvp') {
      const topPlayer = players.reduce((best, p) => (p.lv || 1) > (best.lv || 1) ? p : best, players[0]);
      if (level >= 3 && !this.bossFightActive() && !this.enemies.some(e => e.tier === 'elite' && e.hp > 0) && now >= (this.nextPvpEliteAt || 0)) {
        const type = bestiary.ELITES[(this.pvpEliteIndex++) % bestiary.ELITES.length];
        const a = this.random()*Math.PI*2;
        this.spawn(topPlayer, type, now, {x:clampWorld(topPlayer.x+Math.cos(a)*460,this.mode,40),y:clampWorld(topPlayer.y+Math.sin(a)*460,this.mode,40)}, level);
        this.nextPvpEliteAt = now + 90000;
      }
      if (level >= 5 && !this.bossFightActive() && now >= (this.nextPvpBossAt || 0)) {
        const type = bestiary.BOSSES[(this.pvpBossIndex++) % bestiary.BOSSES.length];
        const a = this.random()*Math.PI*2;
        this.spawn(topPlayer, type, now, {x:clampWorld(topPlayer.x+Math.cos(a)*520,this.mode,40),y:clampWorld(topPlayer.y+Math.sin(a)*520,this.mode,40)}, level);
        this.nextPvpBossAt = now + PVP_BOSS_EVERY_MS;
      }
    }
    const plan=spawnPlan(level,players.length,this.mode);
    const bossUp=this.bossFightActive();
    if (!bossResting&&!this.lobby) this.stepFieldEvent(players,level,elapsed-this.pveThreatOffset,now,dt,bossUp);
    if (this.mode==='pve'&&!this.lobby&&!bossResting&&!limitTutorialWaves&&this.fieldEvent?.kind!=='rush') this.stepRingWave(players,level,now,bossUp);
    const firstTutorialFight=tutorialPhase==='basic'&&!this.tutorialIntroSpawned;
    if(firstTutorialFight||(tutorialPhase==='thrust'&&!this.enemies.some(e=>e.hp>0))){
      const distance=firstTutorialFight?240:130;
      const direction=tutorialPlayer.x+distance+24<=worldLimit(this.mode)?1:-1;
      const x=tutorialPlayer.x+direction*distance;
      const y=clampWorld(tutorialPlayer.y,this.mode,firstTutorialFight?68:24);
      const type=firstTutorialFight?'spitter':'stalker';
      for(const offset of firstTutorialFight?[-44,44]:[0]){
        const foe=this.spawn(tutorialPlayer,type,now,{x,y:y+offset},1);
        foe.hp=foe.hpmax=Math.round(foe.hpmax*2);
      }
      this.tutorialIntroSpawned=true;
    }
    if((tutorialPhase==='ignite'||tutorialPhase==='igniteSpread')&&!tutorialPlayer.tutorialSpread&&now>=this.nextTutorialFireTargets){
      const nearby=this.enemies.filter(e=>e.tutorialSpreadTarget&&e.hp>0&&Math.hypot(e.x-tutorialPlayer.x,e.y-tutorialPlayer.y)<600).length;
      const direction=tutorialPlayer.x>0?-1:1;
      const x=clampWorld(tutorialPlayer.x+145*direction,this.mode,24),y=clampWorld(tutorialPlayer.y,this.mode,24);
      for(let i=nearby;i<2;i++){
        const foe=this.spawn(tutorialPlayer,'stalker',now,{x:clampWorld(x+(i===0?-42:42),this.mode,24),y},3);
        foe.hp=foe.hpmax=Math.round(foe.hpmax*4);
        foe.tutorialSpreadTarget=true;
      }
      this.nextTutorialFireTargets=now+3000;
    }
    const regular=this.enemies.filter(e=>!e.part).length+(this.ringWave?.spots.length||0);
    if (!bossResting&&now>=this.nextSpawn&&this.fieldEvent?.kind!=='rush') {
      const player = players[Math.floor(this.random() * players.length)];
      let spawnLevel = level;
      if (this.mode === 'pvp') {
        const nearby = players.filter(o => Math.hypot(o.x - player.x, o.y - player.y) <= this.nearbyRadius);
        const nearMaxLv = Math.max(player.lv || 1, ...nearby.map(o => o.lv || 1));
        spawnLevel = levelToThreat(nearMaxLv);
      }
      const spawnCadence = spawnPlan(spawnLevel,players.length,this.mode);
      const cap = this.lobby?LOBBY_MAX_ENEMIES:tutorialPhase==='pickup'?2:this.batch19Cap(bossUp ? Math.ceil(spawnCadence.cap * .45) : spawnCadence.cap,players);
      if (!holdTutorialWaves&&(this.lobby?this.enemies.filter(e=>!e.part&&!e.twinB).length:regular) < cap) {
        if (this.lobby) {
          const lobbyCount=()=>this.enemies.filter(e=>!e.part&&!e.twinB).length;
          const pack=Math.min(cap-lobbyCount(),spawnCadence.pack);
          for (let i=0;i<pack;i++) {
            if (lobbyCount()>=cap) break;
            const picked=this.pickLobbyType();
            if (!picked) break;
            const foe=this.spawn(player,picked,now,undefined,spawnLevel);
            if (!foe.tier) this.rollVariant(foe,now);
          }
        }
        else if (!limitTutorialWaves&&!this.enemies.length&&(this.mode==='pvp'||spawnLevel===1)) bestiary.PVE_STARTERS.forEach(type => this.spawn(player, type, now, undefined, spawnLevel));
        else {
          const refillBonus=regular<Math.floor(cap*.5)?1:0;
          const pack=Math.min(cap-regular,spawnCadence.pack+refillBonus+(this.mode==='pvp'&&this.random()<.25?1:0));
          for (let i=0;i<pack;i++) {
            const currentRegular=this.enemies.filter(e=>!e.part).length;
            if (currentRegular>=cap) break;
            const picked=this.pickType(spawnLevel);
            if (!picked) break;
            if (picked==='stalker') {
              const baseSwarm=Math.min(7,2+spawnLevel);
              const swarm=this.random()<.12?8:Math.min(8,baseSwarm+Math.floor(this.random()*2));
              const limit=Math.min(swarm,cap-currentRegular,this.mode==='pve'?pack-i:Infinity);
              if (limit<=0) break;
              const lead=this.spawn(player,'stalker',now,undefined,spawnLevel);
              for (let k=1;k<limit;k++) {
                const a=k*2.399963,d=28+k*7;
                const member=this.spawn(player,'stalker',now,{x:clampWorld(lead.x+Math.cos(a)*d,this.mode,20),y:clampWorld(lead.y+Math.sin(a)*d,this.mode,20)},spawnLevel);
                if (this.pveRules.variantChance!=null) this.rollVariant(member,now);
              }
              if (this.pveRules.variantChance!=null) this.rollVariant(lead,now);
              i+=limit-1;
            } else this.rollVariant(this.spawn(player,picked,now,undefined,spawnLevel),now);
          }
        }
      }
      const interval=bossUp&&this.mode==='pve'?PVE_BOSS_SPAWN_INTERVAL_MS:plan.interval*(bossUp?2.5:1);
      this.nextSpawn = now + interval;
    }
    const bossArena=this.currentBossArena(now);
    const stageWalls=bossArena?null:stageArena(this.stageTheme());
    if(bossArena)for(const o of bossArena.obstacles)if(o.regenAt&&now>=o.regenAt)o.regenAt=0;
    if(bossArena||stageWalls) for(const p of players) this.clampBossPlayer(p,now,undefined,bossArena||stageWalls);
    // Hounds follow where each player was about a second ago.
    for (const p of players) {
      const id=String(p._id),trail=this.trails.get(id)||[];
      trail.push({x:p.x,y:p.y,t:now});
      // Kept long enough for 인과의 매듭 to rewind its full window.
      while (trail.length&&now-trail[0].t>Math.max(2500,V.causalKnot.rewindMs+100)) trail.shift();
      this.trails.set(id,trail);
    }
    for (const e of this.enemies) if (e.type==='masker'&&!(e.spawnReadyAt>now)&&!(e.frozenUntil>now)&&!(e.rootUntil>now)) bestiary.tryMaskSwap(this,e,now);
    const hasted=new Set();
    for (const b of this.enemies) if ((b.type==='banner'||b.type==='bannerFlag')&&!b.gateFlag&&b.hp>0&&!(b.spawnReadyAt>now))
      for (const o of this.enemies) if (o!==b&&!o.part&&o.hp>0&&Math.hypot(o.x-b.x,o.y-b.y)<220) hasted.add(o.id);
    const damage=[];
    const arena=this.arenaAugs(players);
    const pushProgress=Math.min(1,Math.max(0,(level-PVE_PUSH_FULL_THROUGH)/(PVE_PUSH_MIN_AT-PVE_PUSH_FULL_THROUGH)));
    const pushScale=this.mode==='pve'?PVE_PUSH_MIN_SCALE**pushProgress:1;
    const crowd=this.mode==='pve'?this.crowdGrid():null;
    const steer=crowd?this.steerInfo(players,now):null;
    this.countAttackSlots(crowd);
    this.enemies.forEach(e => {
      if (e.hp<=0||e.spawnReadyAt>now) return;
      const golden=e.variant==='golden';
      if (golden&&now>=e.variantUntil) {e.hp=0;e.silent=true;return;}
      const previous=bossArena||stageWalls?{x:e.x,y:e.y}:null,warp0=e.warp||0;
      const railRunning=e.type==='centipede'&&e.phase==='run';
      if (arena) this.sizeEnemy(e,arena);
      if (e.frozenUntil>now) {
        const shift=dt*1000;
        for (const k of ['nextShot','nextHop','invulnUntil','goldModeUntil','swiftWarnUntil','swiftDashUntil',...bestiary.TIME_FIELDS]) if (e[k]) e[k]+=shift;
        e.vx=0;e.vy=0;e.pushVx=0;e.pushVy=0;
        return;
      }
      if (e.rootUntil>now) {
        this.cancelDash(e,now);
        e.vx=0;e.vy=0;e.pushVx=0;e.pushVy=0;
        return;
      }
      // A committed attack keeps its target until it resolves.
      const locked=e.phase!=='hunt'&&e.targetId&&players.find(q=>String(q._id)===e.targetId);
      const p = locked || this.decoyFor(e,now) || players.reduce((best, p) => Math.hypot(p.x - e.x, p.y - e.y) < Math.hypot(best.x - e.x, best.y - e.y) ? p : best);
      const dx = p.x - e.x, dy = p.y - e.y;
      const dist = Math.hypot(dx, dy) || 1;
      const nx = dx / dist, ny = dy / dist;
      const gravSlow=players.some(pl=>modifiers(pl.augments).gravity&&Math.hypot(pl.x-e.x,pl.y-e.y)<V.gravity.radius+e.r)?V.gravity.slow:1;
      const areaSlow=this.chronoSlow(e.x,e.y,players)*gravSlow,arenaSpeed=arena&&e.tier!=='boss'?arena.speed:1;
      e.fieldSlowed=areaSlow*arenaSpeed<1;
      const moveScale=(e.moveScale??1)*(this.enemyMoveScale??1)*(this.pveRules.enemySpeed??1);
      const rawSlow=areaSlow*(now<(e.exhaustUntil||0)?spellDefs.exhaust.slow:1)*this.skillSpeedFactor(e,now)*arenaSpeed*moveScale;
      const slow=e.plate>0&&rawSlow<1?1-(1-rawSlow)*(1-(contracts.CONTRACT_FX.steelArmor.slowResist||0)):rawSlow;
      const speedScale=(e.speedScale||1)*slow*this.variantSpeed(e,now)*(hasted.has(e.id)?1.3:1)*this.pace(e,dist),base=TYPES[e.type].speed*speedScale;
      e.hasted=hasted.has(e.id);
      if (e.hasted) {
        const bonus=dt*300;
        if (e.nextAttack>now) e.nextAttack=Math.max(now,e.nextAttack-bonus);
        if (e.nextShot>now) e.nextShot=Math.max(now,e.nextShot-bonus);
        if (e.phase==='recover'&&e.phaseUntil>now) e.phaseUntil=Math.max(now,e.phaseUntil-bonus);
      }
      // 지옥: attack cooldowns and recovery run (1+enemyHaste)x faster; 계약 '광폭화' adds pactHaste.
      const haste=(this.pveRules.enemyHaste||0)+(e.pactHaste||0);
      if (haste) {
        const bonus=dt*1000*haste;
        if (e.nextAttack>now) e.nextAttack=Math.max(now,e.nextAttack-bonus);
        if (e.nextShot>now) e.nextShot=Math.max(now,e.nextShot-bonus);
        if (e.nextSpecial>now) e.nextSpecial=Math.max(now,e.nextSpecial-bonus);
        if (e.phase==='recover'&&e.phaseUntil>now) e.phaseUntil=Math.max(now,e.phaseUntil-bonus);
      }
      // 거대: attack cooldowns and recovery run at attackRate speed.
      if (e.big) {
        const lag=dt*1000*(1-GIANT.attackRate);
        if (e.nextAttack>now) e.nextAttack+=lag;
        if (e.nextShot>now) e.nextShot+=lag;
        if (e.nextSpecial>now) e.nextSpecial+=lag;
        if (e.phase==='recover'&&e.phaseUntil>now) e.phaseUntil+=lag;
      }
      const stunned=e.stunUntil>now;
      if (e.type!=='swordsaint') {e.angularVelocity=e.type==='spinner'?(stunned?0:bestiary.THEME_TUNING.spinner.spin*slow):2.7*slow;e.angle+=dt*e.angularVelocity;}
      const spec=TYPES[e.type],ctx={p,dx,dy,dist,nx,ny,base,now,dt,players,slow,bossArena};
      // Leash: stragglers left far behind (off screen) jump back to a spot
      // just outside the view, never right next to the player. No effect is
      // drawn; `warp` tells clients to snap instead of sliding across.
      if (dist > LEASH_FROM[this.mode] && !e.part && !spec.fixed && !e.tier) {
        const at=this.leashSpot(p,e);
        e.x = at.x; e.y = at.y; e.warp=(e.warp||0)+1;
        e.vx = 0; e.vy = 0; e.phase = 'hunt';
        if (e.type==='railCrawler') {e.passThrough=false;bestiary.resetRailPath(this,e);}
        return;
      }
      // Exhausted enemies cannot dash/lunge/charge: an ongoing dash is cut short.
      const exhausted=now<(e.exhaustUntil||0);
      if (exhausted) this.cancelDash(e,now);
      if (e.type==='railCrawler') bestiary.stopRailRunIfInterrupted(this,e,now);
      const primaryDrives=e.variant&&this.variantTick(e,ctx);
      const secondaryDrives=e.secondVariant&&this.variantTick(e,ctx,e.secondVariant);
      const variantDrives=primaryDrives||secondaryDrives;
      if (e.hp<=0) return;
      if(stunned){e.vx=0;e.vy=0;}
      else if (variantDrives) {}
      else if (e.confuseUntil>now&&!e.tier&&!e.part&&!spec.fixed) {e.vx=Math.cos(e.confuseAngle||0)*base;e.vy=Math.sin(e.confuseAngle||0)*base;}
      else if (spec.fixed) {
        e.vx=0;e.vy=0;
        if (bestiary.AI[e.type]) bestiary.AI[e.type](this,e,ctx);
        return;
      } else if (bestiary.AI[e.type]) {
        bestiary.AI[e.type](this,e,ctx);
        if (e.hp<=0) return;
        if (exhausted) this.cancelDash(e,now);
      } else if (e.parentId&&!TYPES[e.type].unlock) {
        e.vx=0;e.vy=0;
      } else if (e.type === 'charger') {
        const tuning=bestiary.THEME_TUNING.charger;
        if (e.phase === 'windup' && now >= e.phaseUntil && exhausted) {e.phase='recover';e.phaseUntil=now+tuning.staggerRecoverMs;}
        else if (e.phase === 'windup' && now >= e.phaseUntil) {
          e.phase = 'charge'; e.phaseUntil = now + tuning.dashMs;
          e.chargeElapsed=0;e.chargeFromX=e.x;e.chargeFromY=e.y;
        }
        else if (e.phase === 'recover' && now >= e.phaseUntil) e.phase = 'hunt';
        if (e.phase === 'hunt' && bestiary.reacted(this, e, now, dist < 430)) {
          e.phase = 'windup'; e.phaseUntil = now + tuning.windupMs; const aim=this.leadAim(e,p,now,.5)||{x:nx,y:ny}; e.aimX = aim.x; e.aimY = aim.y;
        }
        if(e.phase==='windup'){
          const edge=worldLimit(this.mode)-50,dx=e.aimX,dy=e.aimY;
          const wallX=dx>0?(edge-e.x)/dx:dx<0?(-edge-e.x)/dx:Infinity;
          const wallY=dy>0?(edge-e.y)/dy:dy<0?(-edge-e.y)/dy:Infinity;
          const length=Math.max(0,Math.min(tuning.dashLength,wallX,wallY));
          e.chargeEndX=e.x+dx*length;e.chargeEndY=e.y+dy*length;
        }
        if(e.phase==='charge'){
          const distance=Math.hypot(e.chargeEndX-e.x,e.chargeEndY-e.y);
          if(distance>0){e.aimX=(e.chargeEndX-e.x)/distance;e.aimY=(e.chargeEndY-e.y)/distance;}
        }
        const speed = e.phase === 'charge' ? Math.hypot(e.vx,e.vy) : e.phase === 'hunt' ? base : 0;
        e.vx = (e.phase === 'charge' ? e.aimX : nx) * speed;
        e.vy = (e.phase === 'charge' ? e.aimY : ny) * speed;
      } else if (e.type === 'stalker') {
        if (dist < STALKER_RANGE) e.ramp = Math.min(STALKER_MAX_EXTRA, (e.ramp || 0) + dt * STALKER_RAMP_RATE);
        else e.ramp = Math.max(0, (e.ramp || 0) - dt * 120);
        const speed = Math.min(STALKER_MAX_SPEED, (TYPES.stalker.speed + (e.ramp || 0)) * speedScale);
        const flank = Math.sin(now / 520 + Number(e.id.slice(3))) * .65;
        const norm = Math.hypot(1, flank);
        e.vx = (nx - ny * flank) / norm * speed;
        e.vy = (ny + nx * flank) / norm * speed;
      } else if (e.type === 'bomber') {
        if (e.phase === 'fuse' && now >= e.phaseUntil) {damage.push(...this.explode(e,now,{hurtPlayers:true,players}));return;}
        if (e.phase === 'hunt' && dist < BOMB_TRIGGER+e.r) {
          e.phase='fuse';e.phaseUntil=now+BOMB_FUSE_MS;
          e.fixed=true;e.passThrough=true;e.vx=0;e.vy=0;e.pushVx=0;e.pushVy=0;
        }
        if (e.phase==='fuse') {e.vx=0;e.vy=0;}
        else {e.vx=nx*base;e.vy=ny*base;}
      } else if (e.type === 'spitter') {
        // Track the player's angle for the first 2/3 of the aim time, then keep that angle for the last 1/3.
        // phaseUntil also shrinks under 광란/haste, so the remaining time is the shared clock for both phases.
        if (e.phase !== 'aim' || e.phaseUntil-now > SPIT_AIM_MS/3) {e.aimX=nx;e.aimY=ny;}
        if (e.phase === 'aim' && now >= e.phaseUntil) {
          const charged=spitterCharged(e);
          e.bodyActionAt=now-80;
          const speed=charged?SPIT_FAST_SPEED:SPIT_SPEED;
          this.addShot(e,{x:e.x+e.aimX*(e.r+6),y:e.y+e.aimY*(e.r+6),
            vx:e.aimX*speed,vy:e.aimY*speed,r:9,kind:charged?'spitRed':undefined,sourceType:'spitter:shot',
            damage:this.outgoing(e,(charged?SPIT_CHARGED_DAMAGE:SPIT_DAMAGE)*e.power,now),until:now+18000});
          e.phase='hunt';e.nextShot=now+SPIT_EVERY_MS*(1+this.random()*.35*(this.cooldownJitter??1));
        }
        if (e.phase === 'hunt' && now >= e.nextShot && dist < 560) {e.phase='aim';e.phaseUntil=now+SPIT_AIM_MS;}
        // Hold a firing distance and circle, steering smoothly: the wanted
        // velocity changes continuously and the actual one eases toward it,
        // so the spitter never snaps between backing off, stopping and closing in.
        let tx=0,ty=0;
        if (e.phase !== 'aim') {
          const radial=Math.max(-1,Math.min(1,(dist-300)/90)),strafe=Math.sin(now/1600+Number(e.id.slice(3)))*.8;
          tx=(nx*radial-ny*strafe)*base;ty=(ny*radial+nx*strafe)*base;
        }
        const ease=Math.min(1,dt*(e.phase==='aim'?8:4));
        e.moveVx=(e.moveVx||0)+(tx-(e.moveVx||0))*ease;e.moveVy=(e.moveVy||0)+(ty-(e.moveVy||0))*ease;
        e.vx=e.moveVx;e.vy=e.moveVy;
      } else if (e.type === 'splitter') {
        if (e.recoveringMovement) {
          e.hopVx=0;e.hopVy=0;e.nextHop=0;
          e.vx = nx * base; e.vy = ny * base;
        } else {
          if (!e.nextHop || now >= e.nextHop) {
            e.hopVx = nx * base * SPLITTER_BURST; e.hopVy = ny * base * SPLITTER_BURST;
            e.nextHop = now + SPLITTER_HOP_MS;
          } else {
            const hopDecay = Math.exp(-SPLITTER_DRAG * dt);
            e.hopVx = (e.hopVx || 0) * hopDecay; e.hopVy = (e.hopVy || 0) * hopDecay;
          }
          e.vx = e.hopVx; e.vy = e.hopVy;
        }
      } else if (e.type === 'mite') {
        if (e.phase === 'dash' && now < e.phaseUntil) {
          e.vx = e.aimX * 420 * slow; e.vy = e.aimY * 420 * slow;
        } else {
          if (e.phase === 'dash') {e.phase = 'hunt';e.nextHop = 0;}
          if (e.recoveringMovement) {
            e.hopVx=0;e.hopVy=0;e.nextHop=0;
            e.vx = nx * base; e.vy = ny * base;
          } else {
            if (!e.nextHop || now >= e.nextHop) {
              e.hopVx = nx * base * MITE_BURST; e.hopVy = ny * base * MITE_BURST;
              e.nextHop = now + MITE_HOP_MS;
            } else {
              const hopDecay = Math.exp(-MITE_DRAG * dt);
              e.hopVx = (e.hopVx || 0) * hopDecay; e.hopVy = (e.hopVy || 0) * hopDecay;
            }
            e.vx = e.hopVx; e.vy = e.hopVy;
          }
        }
      } else if (e.type === 'spinner') {
        // Approach when the spinning blade is within ~1/3 turn of sweeping the player;
        // otherwise back off so the spinner stays safer while its blade is away.
        const TAU=Math.PI*2;
        const bladeAngle=-Math.PI/2-e.angle;
        const toPlayer=Math.atan2(dy,dx);
        const remaining=((bladeAngle-toPlayer)%TAU+TAU)%TAU;
        let vx,vy;
        if (remaining<=TAU/3 || remaining>=TAU-0.35) {
          const ahead=e.angle+.25*e.angularVelocity;
          const reach=e.r+42,tx=p.x+Math.sin(ahead)*reach,ty=p.y+Math.cos(ahead)*reach;
          const ex=tx-e.x,ey=ty-e.y,d=Math.hypot(ex,ey)||1;
          const speed=base*Math.min(1,d/30);
          vx=ex/d*speed;vy=ey/d*speed;
        } else {
          const radial=Math.max(-1,Math.min(1,(dist-210)/60));
          const strafe=Math.sin(now/1400+Number(e.id.slice(3)))*.45;
          vx=(nx*radial-ny*strafe)*base;vy=(ny*radial+nx*strafe)*base;
        }
        const ease=1-Math.exp(-10*dt);
        e.moveVx=(e.moveVx||0)+(vx-(e.moveVx||0))*ease;
        e.moveVy=(e.moveVy||0)+(vy-(e.moveVy||0))*ease;
        e.vx=e.moveVx;e.vy=e.moveVy;
      } else {
        const radial = dist < 150 ? -.4 : 1;
        e.vx = (nx * radial - ny * .55) * base;
        e.vy = (ny * radial + nx * .55) * base;
      }
      if (crowd&&!golden&&e.phase==='hunt'&&!e.tier&&!e.part&&!e.parentId&&!spec.fixed&&!stunned&&!(e.confuseUntil>now)) this.spreadOut(e,crowd,dist,nx,ny,base,p,steer);
      const staggered=now<(e.staggerUntil||0);
      if(staggered){
        e.moveVx=0;e.moveVy=0;e.hopVx=0;e.hopVy=0;e.nextHop=0;e.vx=0;e.vy=0;e.recoveringMovement=true;
        // A launched charger must follow the impulse too, rather than its
        // fixed charge endpoint overriding the knockback displacement.
        if(e.type==='charger'&&e.phase==='charge'){
          e.phase='recover';e.phaseUntil=Math.max(now+300,e.staggerUntil);
        }
      }else if(e.recoveringMovement){
        // Spitters already steer through moveVx/moveVy above.
        if(e.type!=='spitter'){
          const ease=1-Math.exp(-MOVE_RECOVERY*dt);
          e.moveVx+=(e.vx-e.moveVx)*ease;e.moveVy+=(e.vy-e.moveVy)*ease;
          if(Math.hypot(e.vx,e.vy)>0&&Math.hypot(e.vx-e.moveVx,e.vy-e.moveVy)<.5)e.recoveringMovement=false;
          e.vx=e.moveVx;e.vy=e.moveVy;
        }else e.recoveringMovement=false;
      }
      if(e.phase==='hunt'&&e.basicSwordRecoilUntil>now){e.vx=0;e.vy=0;}
      const pillarBound=!!(bossArena||stageWalls)&&this.pillarBound(e),want={x:e.vx,y:e.vy};
      if(pillarBound&&e.detourUntil>now&&e.phase==='hunt'&&!stunned&&!staggered){e.vx=e.detourX*base;e.vy=e.detourY*base;}
      const saintDash=e.type==='swordsaint'&&e.phase==='dash'&&(e.vx||e.vy)?{x:e.x,y:e.y}:null;
      const pushX=e.pushVx||0,pushY=e.pushVy||0,decay=Math.exp(-PUSH_DRAG*dt);
      e.pushVx=pushX*decay;e.pushVy=pushY*decay;
      // Integrate the decaying impulse over the whole tick; keep the velocity
      // at the tick's end in snapshots for client interpolation/extrapolation.
      const plateKnock=e.plate>0?(1-(contracts.CONTRACT_FX.steelArmor.knockResist||0)):1;
      const pushStep=(1-decay)/PUSH_DRAG*(arena?arena.knock:1)*pushScale*plateKnock;
      if(e.type==='segment'){e.pushVx=0;e.pushVy=0;return;}
      if(e.type==='bomber'&&e.phase==='fuse'){
        e.vx=0;e.vy=0;e.pushVx=0;e.pushVy=0;
      }else if(e.type==='charger'&&e.phase==='charge'){
        if(e.chargeElapsed==null){e.chargeElapsed=0;e.chargeFromX=e.x;e.chargeFromY=e.y;}
        e.chargeElapsed+=dt*slow;
        const tuning=bestiary.THEME_TUNING.charger,runSeconds=tuning.dashMs/1000;
        const u=Math.min(1,e.chargeElapsed/runSeconds);
        // Accelerate out of windup, decelerate slightly, then coast into recover.
        const progress=u*u*(2.2-1.2*u);
        const dx=e.chargeEndX-e.chargeFromX,dy=e.chargeEndY-e.chargeFromY;
        e.x=e.chargeFromX+dx*progress;e.y=e.chargeFromY+dy*progress;
        const rate=(4.4*u-3.6*u*u)/runSeconds*slow;
        e.vx=dx*rate;e.vy=dy*rate;
        if(u>=1){
          e.x=e.chargeEndX;e.y=e.chargeEndY;e.phase='recover';e.phaseUntil=now+tuning.recoverMs;
          e.pushVx=e.aimX*240*slow;e.pushVy=e.aimY*240*slow;
          e.vx=0;e.vy=0;
        }
      }else{
        e.x = clampWorld(e.x + e.vx * dt + pushX*pushStep,this.mode,e.r);
        e.y = clampWorld(e.y + e.vy * dt + pushY*pushStep,this.mode,e.r);
        e.vx+=e.pushVx*pushScale*plateKnock;e.vy+=e.pushVy*pushScale*plateKnock;
      }
      players.forEach(target=>{
        const pull=modifiers(target.augments);
        const distance=Math.hypot(target.x-e.x,target.y-e.y);
        if (pull.tempest && target.skillState?.fast && distance>110 && distance<300) {e.x+=(target.x-e.x)/distance*160*dt;e.y+=(target.y-e.y)/distance*160*dt;if(e.phase==='charge'){e.phase='hunt';e.phaseUntil=now;}}
      });
      let wallHit=null;
      if(bossArena){
        if(railRunning||e.type==='centipede'&&e.phase==='run'){
          for(const o of bossArena.obstacles){
            if(!o.breakable||o.regenAt||firstCircleHit(previous.x,previous.y,e.x,e.y,o.x,o.y,o.r+e.r)===null)continue;
            o.brokenAt=now;o.regenAt=now+6000;
            if(e.type==='centipede'&&o.kind==='cocoon'){
              const railAngle=e.rail?.angle??e.facing??0;
              this.addHazard(e,{kind:'ring',x:o.x,y:o.y,from:40,to:170,band:26,gapAngle:railAngle,gapSize:70*Math.PI/180,gapCount:2,
                armAt:now+600,until:now+820,damage:this.outgoing(e,16*(e.power||1),now),parentBossId:e.id});
            }
          }
        }
        wallHit=this.clampBossEnemy(e,bossArena,previous);
      }else if(stageWalls&&pillarBound)wallHit=this.clampBossEnemy(e,stageWalls,(e.warp||0)===warp0?previous:undefined);
      if(wallHit&&e.type==='charger'&&e.phase==='charge'){
        e.phase='recover';e.phaseUntil=now+bestiary.THEME_TUNING.charger.recoverMs;
        e.vx=0;e.vy=0;e.pushVx=0;e.pushVy=0;
      }
      if(pillarBound)this.pillarDetour(e,wallHit,previous,want,dt,now,nx,ny);
      if(saintDash&&(e.x!==saintDash.x||e.y!==saintDash.y)){
        const tuning=bestiary.THEME_TUNING.swordsaint;
        for(const target of players){
          const id=String(target._id);
          if(e.saintDashHits.has(id)||target.skillState?.ghost||now<(target.invulnerableUntil||0)||now<(this.invulnerableUntil.get(id)||0))continue;
          const box=playerHurtbox(target.x,target.y,target.r||25);
          if(firstCircleBoxHit(saintDash.x,saintDash.y,e.x,e.y,e.r,box)===null)continue;
          e.saintDashHits.add(id);
          damage.push({id,amount:this.outgoing(e,tuning.dashDamage*(e.power||1),now),source:'swordsaint:dash',
            knockback:{src:`${e.id}:dash`,dvx:e.aimX*tuning.dashKnockback,dvy:e.aimY*tuning.dashKnockback}});
          this.markRevenge(id,e.id,now,null,target);
        }
      }
    });
    const parts=this.enemies.filter(e=>e.hp>0&&e.parentId&&!(e.spawnReadyAt>now));
    parts.sort((a,b)=>(a.index??0)-(b.index??0));
    for (const e of parts) bestiary.followParent(this,e,now,dt);
    for (const e of this.enemies) if (e.hp>0) {e.x=clampWorld(e.x,this.mode,e.r);e.y=clampWorld(e.y,this.mode,e.r);}
    if (this.lobby&&this.lobbyView) this.confineLobby(dt);
    for (const e of this.enemies) if (e.hp>0) bestiary.recordPath(e);
    if (this.pendingPillarDamage&&this.pendingPillarDamage.length) {damage.push(...this.pendingPillarDamage);this.pendingPillarDamage=[];}
    this.stepTamedVariants(living,now,dt);
    damage.push(...this.stepProjectiles(players,now,dt));
    damage.push(...this.stepHazards(players,now,dt));
    damage.push(...this.stepBleeds(players,now));
    this.stepSkills(players,now,dt);
    // Gravity field: every 1s, crush enemies within 320 for 80% attack.
    for (const p of players) {
      const mod=modifiers(p.augments);
      if (!mod.gravity) continue;
      const id=String(p._id),state=this.combatState(id,p.lv||1);
      if (now<(state.gravityAt||0)) continue;
      state.gravityAt=now+V.gravity.intervalMs;
      const base=stats(p.lv||1,p.augments,p.difficulty,p.mode==='pvp').damage*mod.damageScale;
      for (const e of [...this.enemies]) if (e.hp>0&&Math.hypot(e.x-p.x,e.y-p.y)<V.gravity.radius+e.r)
        this.damageEnemy(e,Math.round(base*V.gravity.power),id,{flags:{aug:'gravity'}},now);
    }
    // Storm lord: every 1.5s, bolts on the three nearest enemies.
    for (const p of players) {
      const mod=modifiers(p.augments);
      if (!mod.stormLord) continue;
      const id=String(p._id),state=this.combatState(id,p.lv||1);
      if (now<(state.stormLordAt||0)) continue;
      state.stormLordAt=now+V.stormLord.intervalMs;
      const base=stats(p.lv||1,p.augments,p.difficulty,p.mode==='pvp').damage*mod.damageScale;
      this.enemies.filter(e=>e.hp>0&&Math.hypot(e.x-p.x,e.y-p.y)<V.stormLord.radius+e.r)
        .sort((a,b)=>Math.hypot(a.x-p.x,a.y-p.y)-Math.hypot(b.x-p.x,b.y-p.y)).slice(0,V.stormLord.targets)
        .forEach(e=>this.damageEnemy(e,Math.round(base*V.stormLord.power),id,{flags:{lightning:true,fromX:p.x,fromY:p.y}},now));
    }
    // 벼락 (augment): every 8s, strikes the nearest enemy and forks to nearby enemies.
    for (const p of players) {
      const mod=modifiers(p.augments),own=mod.own;
      if (!own.smite) continue;
      const id=String(p._id),state=this.combatState(id,p.lv||1);
      if (now<(state.smiteAt||0)) continue;
      const v=V.smite,precise=own.xD03,judge=own.judgmentSmite;
      const range=judge?V.judgmentSmite.range:v.radius;
      const targets=this.enemies.filter(e=>!(e.spawnUntil>now)&&!(e.invulnUntil>now)&&e.hp>0&&(!judge||!e.part)&&Math.hypot(e.x-p.x,e.y-p.y)<range+e.r)
        .sort((a,b)=>(precise?(b.tier==='elite'||b.tier==='boss')-(a.tier==='elite'||a.tier==='boss'):0)||Math.hypot(a.x-p.x,a.y-p.y)-Math.hypot(b.x-p.x,b.y-p.y));
      const target=targets[0];
      if (!target) {state.smiteAt=now+250;continue;}
      this.playerInfo.set(id,p);
      const base=stats(p.lv||1,p.augments,p.difficulty,p.mode==='pvp').damage*mod.damageScale;
      const full=base*v.power;
      const big=e=>e.tier==='elite'||e.tier==='boss';
      const bonus=e=>precise&&big(e)?V.xD03.damage:1;
      let refund=0;
      const strike=(e,power,origin)=>{
        const wasAlive=e.hp>0,flags=origin?{smite:true,fromX:origin.x,fromY:origin.y}:{smite:true};
        const landed=this.damageEnemy(e,Math.max(1,Math.round(power*bonus(e))),id,{flags},now);
        const killed=wasAlive&&landed>0&&e.hp<=0;
        if (precise&&killed) refund=Math.max(refund,V.xD03.refund);
        return killed;
      };
      let primaryKilled;
      if (judge) {
        const jv=V.judgmentSmite;
        primaryKilled=strike(target,full*jv.power,p);
        for (const e of targets.slice(1,jv.maxTargets)) strike(e,full*jv.power,p);
      } else {
        const forks=this.enemies.filter(e=>e!==target&&!(e.spawnUntil>now)&&!(e.invulnUntil>now)&&e.hp>0&&Math.hypot(e.x-target.x,e.y-target.y)<v.forkRadius+e.r)
          .sort((a,b)=>Math.hypot(a.x-target.x,a.y-target.y)-Math.hypot(b.x-target.x,b.y-target.y)).slice(0,v.forks);
        primaryKilled=strike(target,full);
        for (const e of forks) strike(e,full*v.forkPower,target);
      }
      if (own.smiteExecute&&primaryKilled) {
        refund=Math.max(refund,V.smiteExecute.refund);
        const next=this.enemies.filter(e=>!(e.spawnUntil>now)&&!(e.invulnUntil>now)&&e.hp>0&&Math.hypot(e.x-target.x,e.y-target.y)<V.smiteExecute.range+e.r)
          .sort((a,b)=>Math.hypot(a.x-target.x,a.y-target.y)-Math.hypot(b.x-target.x,b.y-target.y))[0];
        if (next) strike(next,full*V.smiteExecute.power,target);
      }
      state.smiteAt=now+Math.round(v.intervalMs*(1-refund));
    }
    for (const e of this.enemies) {
      if (e.hp<=0||now<e.burnTick) continue;
      if (e.inclusiveBurnEnd?!(e.burnTick<=e.burnUntil):!(e.burnUntil>now)) continue;
      e.burnTick+=this.dotGap(e,e.burnBy,now);
      this.damageEnemy(e,e.burnDamage,e.burnBy,{flags:{burn:true}},now);
    }
    this.enemies=this.enemies.filter(e=>e.hp>0);
    damage.push(...this.resolveContacts(players,now));
    this.recordPoses(now);
    const bladeContacts=new Set();
    for(const target of [...players,...this.tamedVariantTargets(now)]){
      const id=String(target._id),view=target.enemyView;
      const synced=view&&view.t>=now-REWIND_MS&&view.t<=now;
      const playerPose=synced?view:target;
      const box=target.tamed?null:playerHurtbox(playerPose.x,playerPose.y,target.r||25);
      const touchesBlade=blade=>box?bladeTouchesBox(blade,box):bladeTouches(blade,playerPose.x,playerPose.y,playerPose.r||25);
      for(const e of this.enemies){
        if(e.spawnReadyAt>now||(e.type!=='spinner'&&e.type!=='swordsaint'))continue;
        const seen=this.seenPose(e,synced?view.t:now),sword=seen?.sword;
        if(!sword||sword.harmless)continue;
        const mainHit=touchesBlade(orbitalBladePose(e.type,seen,sword));
        const backHit=sword.dual&&touchesBlade(orbitalBladePose(e.type,seen,sword,Math.PI));
        if(!(mainHit||backHit))continue;
        const mainKey=`${id}|${e.id}|main`,backKey=`${id}|${e.id}|back`;
        if(mainHit)bladeContacts.add(mainKey);
        if(backHit)bladeContacts.add(backKey);
        const newMain=mainHit&&!this.bladeContacts.has(mainKey);
        const newBack=backHit&&!this.bladeContacts.has(backKey);
        if(!(newMain||newBack))continue;
        const amount=e.type==='spinner'?e.contact:(sword.damage||22)*(e.power||1);
        if (target.tamed) {
          this.damageTamedVariant(target,this.outgoing(e,amount,now),now,{x:e.x,y:e.y});
          continue;
        }
        if(!this.canReceiveHit(id,now))continue;
        damage.push({id,amount:this.outgoing(e,amount,now),source:`${e.type}:blade`,
          knockback:this.attackKnockback(playerPose.x-seen.x,playerPose.y-seen.y)});
        this.markRevenge(id,e.id,now,null,target);
      }
    }
    this.bladeContacts=bladeContacts;
    const incoming=this.shapeIncoming(players,damage,now);
    for (const hit of incoming) {
      if (!hit.knockback||!(hit.amount>0)) continue;
      const p=players.find(p=>String(p._id)===hit.id);
      if (!p||p.skillState?.ghost||p.invulnerableUntil>now||p.stealthUntil>now) continue;
      if (p.shieldUntil>now&&p.shield>0&&modifiers(p.augments).own.hardShell) continue;
      const psk=this.attackState.get(hit.id)?.sk;
      if (psk&&psk.veilUntil>now&&modifiers(p.augments).own.veilShotClear) continue;
      this.playerCorrections.push({id:hit.id,dx:0,dy:0,...hit.knockback});
    }
    return incoming;
  }
  stepProjectiles(players,now,dt) {
    const damage=[];
    const tamedTargets=this.tamedVariantTargets(now);
    const shotBlockers=this.enemies.filter(e=>e.hp>0&&!(e.spawnUntil>now)&&TYPES[e.type].blocksShots);
    const betrayers=players.filter(p=>modifiers(p.augments).own.shotBetrayal),traitors=players.filter(p=>modifiers(p.augments).own.shotTreason),mirrors=new Set();
    for (const p of players) {const sk=this.attackState.get(String(p._id))?.sk;if (sk&&now<(sk.mirrorUntil||0)) mirrors.add(String(p._id));}
    if (betrayers.length) this.betrayShots(betrayers,now);
    const ironWalls=this.currentObstacles(now).some(o=>o.kind==='iron');
    for (const s of this.projectiles) {
      if(s.until<=0||s.until<=now&&!s.land)continue;
      if(s.kind==='guardianOrb'){this.stepOrbShot(s,now,dt);continue;}
      if (traitors.length&&s.owner==='enemy'&&s.until>now&&!s.unblockable&&s.kind!=='sickle'&&s.kind!=='wheel') this.treasonShot(s,traitors,now);
      if(s.recallBlade&&s.owner==='enemy'&&s.until>now){
        const owner=this.byId(s.sourceId);
        if(!owner){s.until=0;continue;}
        if(now>=s.recallAt){
          const dx=owner.x-s.x,dy=owner.y-s.y,d=Math.hypot(dx,dy);
          if(d<=owner.r+30+720*dt||now+50>=s.until){
            owner.angle=-Math.atan2(-dy,-dx)-Math.PI/2-(s.bladeOffset||0);
            s.until=0;continue;
          }
          if(!s.returning){s.returning=true;s.hitIds=[];}
          s.vx=dx/(d||1)*720;s.vy=dy/(d||1)*720;
        }
      }
      const frozen=s.frozenUntil>now;
      if (frozen) s.until+=dt*1000;
      const slow=s.owner==='enemy'?(frozen?0:this.chronoSlow(s.x,s.y,players)):1;
      // Sent with the shot so the client flies it at the slowed speed too.
      s.slow=slow;
      // Ease through zero velocity when the boomerang starts its return, then curve smoothly toward its owner.
      if(s.kind==='sickle'&&s.returnAt&&now>=s.returnAt){
        s.returnStart=s.returnAt;s.returnAt=0;s.outVx=s.vx;s.outVy=s.vy;s.outSpeed=Math.hypot(s.vx,s.vy)||340;
      }
      if(s.returnStart!=null){
        const t=Math.min(1,Math.max(0,(now-s.returnStart)/300)),k=t*t*(3-2*t);
        const src=this.byId(s.sourceId);
        const spd=(s.outSpeed||340)*(s.returnSpeed||1.4);
        let retVx,retVy;
        if(src){
          const dx=src.x-s.x,dy=src.y-s.y,d=Math.hypot(dx,dy)||1;
          retVx=dx/d*spd;retVy=dy/d*spd;
        }else{
          const d=Math.hypot(s.outVx,s.outVy)||1;
          retVx=-s.outVx/d*spd;retVy=-s.outVy/d*spd;
        }
        if(t<1){
          s.vx=s.outVx*(1-k)+retVx*k;
          s.vy=s.outVy*(1-k)+retVy*k;
        }else{
          s.vx=retVx;s.vy=retVy;
        }
        if(k>=0.5&&!s.returning){s.returning=true;s.hitIds=[];}
        if(s.returning&&src){
          const d=Math.hypot(src.x-s.x,src.y-s.y),step=Math.hypot(s.vx,s.vy)*dt*slow;
          if(d<=Math.max(10,step*0.75)){s.until=0;src.unarmed=false;continue;}
        }
      }
      if (s.owner==='enemy'&&s.homing>0&&players.length&&now>=(s.homingAt??-Infinity)&&now<(s.homingUntil??Infinity)) {
        const target=players.reduce((b,p)=>Math.hypot(p.x-s.x,p.y-s.y)<Math.hypot(b.x-s.x,b.y-s.y)?p:b);
        const curA=Math.atan2(s.vy,s.vx),wantA=Math.atan2(target.y-s.y,target.x-s.x),spd=Math.hypot(s.vx,s.vy)||240;
        const diff=Math.atan2(Math.sin(wantA-curA),Math.cos(wantA-curA));
        const nextA=curA+Math.max(-s.homing*dt,Math.min(s.homing*dt,diff));
        s.vx=Math.cos(nextA)*spd;s.vy=Math.sin(nextA)*spd;
      }
      if (s.kind==='sabreWave'&&s.turnMs) {
        // A catchable blade flies home to its thrower wherever it stands and ends in its hand.
        const src=s.catchable&&s.owner==='enemy'?this.byId(s.sourceId):null;
        const homeX=src?src.x-s.x:0,homeY=src?src.y-s.y:0,homeD=Math.hypot(homeX,homeY);
        if (s.homeward&&s.owner==='enemy') {
          if (src) {
            const spd=Math.hypot(s.outVx,s.outVy)*(s.returnSpeed||1);
            if (homeD<=Math.max(src.r*.5,spd*dt*slow)) {s.until=0;continue;}
            s.vx=homeX/homeD*spd;s.vy=homeY/homeD*spd;
          } else s.until=Math.min(s.until,now+900);
        }
        if (s.returnAt&&now>=s.returnAt) {s.returnAt=0;s.turnStart=now;s.turnFrom=s.turnAim=Math.atan2(s.vy,s.vx);s.outVx=s.vx;s.outVy=s.vy;s.until+=s.turnMs;s.turnHit=false;}
        if (s.turnStart!=null) {
          const t=Math.min(1,(now-s.turnStart)/s.turnMs),k=t*t*(3-2*t),back=1-k*(1+(s.returnSpeed||1));
          s.vx=s.outVx*back;s.vy=s.outVy*back;s.turnSpin=3*Math.PI*k;
          if (src&&homeD>1) {
            const spd=Math.hypot(s.outVx,s.outVy)*(s.returnSpeed||1)*k,bend=Math.atan2(homeY,homeX)-s.turnFrom-Math.PI;
            s.vx=s.outVx*(1-k)+homeX/homeD*spd;s.vy=s.outVy*(1-k)+homeY/homeD*spd;
            s.turnAim=s.turnFrom+Math.atan2(Math.sin(bend),Math.cos(bend))*k;
          }
          if (k>=.5&&!s.turnHit) {s.turnHit=true;s.hitIds=[];}
          if (t>=1) {s.turnStart=null;s.turnAim=undefined;s.turnSpin=0;s.homeward=!!s.catchable;}
        }
      }
      if (s.kind!=='sickle'&&!s.turnMs&&s.returnAt&&now>=s.returnAt) {const mult=s.returnSpeed||1;s.returnAt=0;s.vx=-s.vx*mult;s.vy=-s.vy*mult;s.hitIds=[];}
      const prevX=s.x,prevY=s.y;
      const wallRule=s.owner==='enemy'?this.shotWallRule(s,ironWalls):null;
      if (wallRule) {
        const moved=this.advanceShot(s.x,s.y,s.vx,s.vy,s.r,dt*slow,now,wallRule);
        s.x=moved.x;s.y=moved.y;s.vx=moved.vx;s.vy=moved.vy;
        for (const c of moved.contacts) {
          if (!c.bounced) {s.until=0;break;}
          s.hitIds=[];
          if (wallRule.wheel) {this.wheelStrip(s,now,c);s.passX=c.x;s.passY=c.y;continue;}
          s.bouncesLeft--;
          if (s.bounceLava) {
            const L=s.bounceLava;
            this.addHazard(this.shotSource(s),{kind:'circle',x:c.x,y:c.y,r:L.r,armAt:now+L.arm,until:now+L.arm+L.last,damage:L.damage,tick:true,tickMs:400,fire:true});
          }
        }
        if (s.until===0) continue;
      } else {s.x+=s.vx*dt*slow;s.y+=s.vy*dt*slow;}
      if (mirrors.size&&s.owner==='player'&&!s.mirrored&&mirrors.has(String(s.sourceId))) this.mirrorShot(s);
      if (s.rollDrag) {
        const drag=Math.exp((s.launchAt?-8:-1.5)*dt);s.vx*=drag;s.vy*=drag;
      }
      // A roller wheel pauses, telegraphs a new arrow toward the nearest player, and rolls again.
      if (s.owner==='enemy'&&s.pauseAt&&now>=s.pauseAt) {
        s.pauseAt=0;
        this.wheelStrip(s,now);
        const target=players.reduce((best,p)=>Math.hypot(p.x-s.x,p.y-s.y)<Math.hypot(best.x-s.x,best.y-s.y)?p:best);
        const dx=target.x-s.x,dy=target.y-s.y,d=Math.hypot(dx,dy)||1;
        s.reaimX=dx/d;s.reaimY=dy/d;
        s.telegraphHazard=this.addHazard(this.shotSource(s),{kind:'line',x:s.x,y:s.y,angle:Math.atan2(dy,dx),length:240,width:WHEEL_STRIP_WIDTH,armAt:now+450,until:now+450,telegraph:true,arrow:true});
        s.launchAt=s.telegraphHazard.armAt;
      }
      if (s.telegraphHazard&&s.launchAt) {
        s.telegraphHazard.x=s.x;s.telegraphHazard.y=s.y;
      }
      if (s.owner==='enemy'&&s.launchAt&&now>=s.launchAt) {
        s.launchAt=0;s.telegraphHazard=null;s.vx=s.reaimX*380;s.vy=s.reaimY*380;s.hitIds=[];s.passX=s.x;s.passY=s.y;
        s.rollsLeft=(s.rollsLeft||1)-1;
        if (s.rollsLeft>0) s.pauseAt=now+700;
        else s.until=Math.min(s.until,now+800);
      }
      // Pillars and debris stop enemy shots (debris takes damage from blocked cannonballs/shots).
      if(s.kind==='sickle')s.spinAngle=(now/80)%(Math.PI*2);
      const blade=shotBladePose(s);
      const travel=blade&&s.kind!=='sickle'?(s.x-prevX)*Math.cos(blade.heading)+(s.y-prevY)*Math.sin(blade.heading):0;
      const prop=s.kind==='cannonball'?'breakwater':s.swattable&&s.kind==='spark'?'iron':s.swattable&&s.kind==='glass'?'cocoon':null;
      const hitTime=(target,radius)=>firstCircleHit(prevX,prevY,s.x,s.y,target.x,target.y,radius+s.r);
      const touches=(target,radius)=>blade?bladeTouches(blade,target.x,target.y,radius,travel):
        prop?hitTime(target,radius)!==null:Math.hypot(target.x-s.x,target.y-s.y)<radius+s.r;
      const playerHitTime=box=>firstCircleBoxHit(prevX,prevY,s.x,s.y,s.r,box);
      const blocker=s.owner==='enemy'&&this.projectileBlocker(prop,shotBlockers,touches,hitTime,players,playerHitTime);
      if (blocker) {
        if(blocker.type==='debris'){
          const amount=s.kind==='cannonball'?blocker.hp:Math.max(1,Math.round(s.damage||10));
          this.damageEnemy(blocker,amount,null,{},now);
        }else if(blocker.type&&s.kind==='cannonball')blocker.hp-=Math.max(1,Math.round(s.damage||10));
        s.until=0;continue;
      }
      // Seeds and frost orbs that land unswatted become hazards where they land.
      if (s.land&&s.owner==='enemy'&&s.until>0&&now+50>=s.until) {
        const {arm=0,last,maxTraps,...field}=s.land;
        if (maxTraps) {
          const active=this.hazards.filter(h=>h.sourceId===s.sourceId&&h.art===field.art&&h.until>now);
          if (active.length>=maxTraps) active[0].until=0;
        }
        this.addHazard(this.shotSource(s),{...field,x:s.x,y:s.y,armAt:now+arm,until:now+last});
        s.until=0;continue;
      }
      if (s.owner==='enemy') {
        if (s.magnet||!(s.damage>0)) continue;
        // Anomaly 9 friendly-fire: enemy shots can hit other enemies near a glitched player.
        const glitchedPlayer=players.find(p=>{const st=this.attackState.get(String(p._id));return st&&st.sk&&now<(st.sk.synRealityGlitchUntil||0)&&Math.hypot(p.x-s.x,p.y-s.y)<850;});
        if (glitchedPlayer) {
          s.hitIds=s.hitIds||[];
          let hitAlly=false;
          for (const e of this.enemies) {
            if (e.hp<=0||e.spawnUntil>now||e.id===s.sourceId||s.hitIds.includes(e.id)||!touches(e,e.r)) continue;
            s.hitIds.push(e.id);
            this.damageEnemy(e,Math.max(1,Math.round(s.damage*1.5)),String(glitchedPlayer._id),{flags:{aug:'synAnomalyInfight',shock:true}},now);
            hitAlly=true;
            if (!s.pierce) {s.until=0;break;}
          }
          if (hitAlly&&!s.pierce) continue;
        }
        for (const p of players) {
          const box=playerHurtbox(p.x,p.y,p.r||25);
          const hit=blade?bladeTouchesBox(blade,box,travel):prop?playerHitTime(box)!==null:circleTouchesBox(s.x,s.y,s.r,box);
          if (!hit) continue;
          const id=String(p._id);
          if (s.pierce&&s.hitIds&&s.hitIds.includes(id)) continue;
          if (this.canReceiveHit(id,now)) {
            damage.push({id,amount:s.damage,source:s.sourceType||'shot',
              knockback:this.attackKnockback(s.vx,s.vy)||this.attackKnockback(p.x-s.x,p.y-s.y)});
            this.markRevenge(id,s.sourceId,now,s,p);
            if (s.kind==='sickle') this.applyBleed(id,Math.max(2,Math.round(s.damage*.3)),now,'sickler:bleed');
            // A wheel slows the player: the client multiplies movement by slowFactor while slowUntil is in the future.
            if (s.kind==='wheel'||s.kind==='slag') this.applySlow(p,WHEEL_SLOW_FACTOR,WHEEL_SLOW_MS,now);
            if (s.pierce) {s.hitIds=s.hitIds||[];s.hitIds.push(id);}
          }
          if (!s.pierce) {s.until=0;break;}
        }
        if (s.until<=now) continue;
        for (const ally of tamedTargets) {
          if (ally.hp<=0||s.hitIds?.includes(ally._id)||!touches(ally,ally.r)) continue;
          const speed=Math.hypot(s.vx,s.vy)||1;
          this.damageTamedVariant(ally,s.damage,now,{id:s.id,nx:s.vx/speed,ny:s.vy/speed});
          if (!s.pierce) {s.until=0;break;}
          s.hitIds=s.hitIds||[];s.hitIds.push(ally._id);
        }
      } else {
        s.hitIds=s.hitIds||[];
        const targets=s.aimedParry
          ? this.enemies.filter(e=>e.hp>0&&!(e.spawnUntil>now)&&!s.hitIds.includes(e.id))
            .map(e=>({e,at:hitTime(e,e.r)})).filter(row=>row.at!==null)
            .sort((a,b)=>a.at-b.at).map(row=>row.e)
          : this.enemies;
        for (const e of targets) {
          if (s.aimedParry&&s.hitIds.length>=s.aimedParry) break;
          if (e.hp<=0||e.spawnUntil>now||s.hitIds.includes(e.id)||(!s.aimedParry&&!touches(e,e.r))) continue;
          s.hitIds.push(e.id);
          const crit=s.crit&&modifiers((this.playerInfo.get(String(s.sourceId))||{}).augments);
          const critical=crit&&!crit.own.steadyDeal;
          this.damageEnemy(e,critical?Math.round(s.damage*crit.critDamage):s.damage,s.sourceId,
            {impactX:s.vx,impactY:s.vy,critRolled:!!critical,flags:critical?{deflect:true,crit:true}:{deflect:true}},now);
          if (s.kind==='slag') {
            if(e.type==='forge')this.addCombatEffect(e,'forgeSlagImpact',now,240,{x:s.x,y:s.y,r:42});
            if(e.hp>0)bestiary.slagHitsForge(e,now);
          }
        }
        if (s.aimedParry&&s.hitIds.length>=s.aimedParry) s.until=0;
      }
    }
    this.projectiles=this.projectiles.filter(s=>now<s.until&&Math.abs(s.x)<3000&&Math.abs(s.y)<3000);
    const orbEvents=this.stepOrbs(players,dt,now);
    const resolved=this.decoyDamage(damage,now);
    return orbEvents.length?resolved.concat(orbEvents):resolved;
  }
  projectileBlocker(kind,bodies,touches,hitTime,players,playerHitTime){
    if(!kind)return bodies.find(e=>e.hp>0&&touches(e,e.r));
    let entry=Infinity,blocker=null;
    const consider=o=>{
      const t=hitTime(o,o.r);
      if(t!==null&&t<entry){entry=t;blocker=o;}
    };
    for(const o of this.bossRing?.obstacles||[])if(o.kind===kind&&!o.regenAt)consider(o);
    for(const o of bodies)if(o.hp>0)consider(o);
    if(blocker&&players.some(p=>{
      const t=playerHitTime(playerHurtbox(p.x,p.y,p.r||25));
      return t!==null&&t<entry;
    }))return null;
    return blocker;
  }
  // A point `d` from the player on a random bearing that stays inside the
  // field without being clamped back toward the player (small PvE map).
  // Spatial hash of ordinary hunting enemies for spreadOut.
  crowdGrid(){
    const grid=new Map();
    for (const e of this.enemies) {
      if (e.hp<=0||e.tier||e.part||e.parentId||TYPES[e.type].fixed) continue;
      const k=Math.floor(e.x/SEPARATE_CELL)*100003+Math.floor(e.y/SEPARATE_CELL);
      (grid.get(k)||grid.set(k,[]).get(k)).push(e);
    }
    return grid;
  }
  // Slant the chase to the enemy's own flank and push away from neighbours.
  spreadOut(e,grid,dist,nx,ny,base,p,steer){
    const speed=Math.hypot(e.vx,e.vy);
    if (!(speed>0)) return;
    this.assignRole(e);
    let vx=e.vx,vy=e.vy;
    const turn=this.roleTurn(e,p,steer,dist,nx,ny,base);
    if (turn&&(vx*nx+vy*ny)>.2*speed) {
      const c=Math.cos(turn),s=Math.sin(turn);
      vx=e.vx*c-e.vy*s;vy=e.vx*s+e.vy*c;
    }
    const far=e.steerRole==='chase'?Math.min(1,Math.max(0,(dist-FLANK_NEAR)/(FLANK_FADE_DIST-FLANK_NEAR))):0;
    if (far>0) {
      const a=e.flank*FLANK_MAX*far,c=Math.cos(a),s=Math.sin(a);
      const x=vx;vx=x*c-vy*s;vy=x*s+vy*c;
    }
    let px=0,py=0,close=0;
    const cx=Math.floor(e.x/SEPARATE_CELL),cy=Math.floor(e.y/SEPARATE_CELL);
    for (let i=-1;i<=1;i++) for (let j=-1;j<=1;j++) {
      const list=grid.get((cx+i)*100003+cy+j);
      if (!list) continue;
      for (const o of list) {
        if (o===e) continue;
        const dx=e.x-o.x,dy=e.y-o.y,d=Math.hypot(dx,dy),reach=(e.r+o.r)*SEPARATE_GAP;
        if (d>=reach) continue;
        const w=(1-d/reach)/(d||1);
        px+=(d?dx:(e.flank||1))*w;py+=(d?dy:0)*w;close++;
      }
    }
    if (close) {
      const m=Math.hypot(px,py);
      if (m>0) {
        const push=Math.min(1,m)*SEPARATE_PUSH*base;
        vx+=px/m*push;vy+=py/m*push;
        // Wedged in: slip sideways (away from the pursuit line) to get out.
        if (close>=3) {const side=Math.sign(e.flank)||1;vx+=-ny*side*push*.5;vy+=nx*side*push*.5;}
      }
    }
    const out=Math.hypot(vx,vy),limit=Math.max(speed,base)*1.1;
    if (out>limit) {vx*=limit/out;vy*=limit/out;}
    e.vx=vx;e.vy=vy;
  }
  assignRole(e){
    if (e.steerRole) return;
    let h=0;for (const c of String(e.id)) h=(h*31+c.charCodeAt(0))>>>0;
    if (e.flank==null) e.flank=((h%2001)/1000-1);
    const roll=((h>>>11)%1000)/1000;
    e.steerRole=roll<ROLE_LEAD_SHARE?'lead':roll<ROLE_LEAD_SHARE+ROLE_PINCER_SHARE?'pincer':'chase';
    e.leadK=.6+((h>>>21)%401)/1000;
  }
  // Velocity of each player (px/s over ~0.4s) and the centre of the ordinary
  // pack around them, computed once per tick.
  steerInfo(players,now){
    const info=new Map();
    for (const p of players) {
      const {x:vx,y:vy}=this.playerVelocity(p,now)||{x:0,y:0};
      let cx=0,cy=0,n=0;
      for (const o of this.enemies) {
        if (o.hp<=0||o.tier||o.part||o.parentId||TYPES[o.type].fixed) continue;
        if (Math.hypot(o.x-p.x,o.y-p.y)>STEER_PACK_R) continue;
        cx+=o.x;cy+=o.y;n++;
      }
      info.set(String(p._id),{vx,vy,cx:n?cx/n:p.x,cy:n?cy/n:p.y,n});
    }
    return info;
  }
  // Angle to turn a chasing velocity so it heads for the role's target point.
  roleTurn(e,p,steer,dist,nx,ny,base){
    if (!steer||e.steerRole==='chase'||dist<=ROLE_NEAR) return 0;
    const s=steer.get(String(p._id));
    if (!s) return 0;
    let tx,ty;
    if (e.steerRole==='lead') {
      const t=Math.min(LEAD_MAX_S,Math.max(LEAD_MIN_S,dist/Math.max(base,1)))*e.leadK;
      tx=clampWorld(p.x+s.vx*t,this.mode);ty=clampWorld(p.y+s.vy*t,this.mode);
    } else {
      if (s.n<PINCER_MIN_PACK) return 0;
      const ux=p.x-s.cx,uy=p.y-s.cy,u=Math.hypot(ux,uy);
      if (u<1) return 0;
      tx=clampWorld(p.x+ux/u*PINCER_RING,this.mode);ty=clampWorld(p.y+uy/u*PINCER_RING,this.mode);
    }
    const dx=tx-e.x,dy=ty-e.y,d=Math.hypot(dx,dy);
    if (d<1) return 0;
    const w=Math.min(1,(dist-ROLE_NEAR)/ROLE_FADE);
    const bx=nx*(1-w)+dx/d*w,by=ny*(1-w)+dy/d*w;
    if (!(Math.hypot(bx,by)>1e-3)) return 0;
    return Math.atan2(nx*by-ny*bx,nx*bx+ny*by);
  }
  // Player velocity in px/s over the last ~0.4s, or null without a trail.
  playerVelocity(p,now=this.lastTime??0){
    const trail=this.trails.get(String(p._id));
    if (!trail||trail.length<2) return null;
    let past=trail[0];
    for (const q of trail) {if (now-q.t>=400) past=q;else break;}
    const span=(now-past.t)/1000;
    return span>.05?{x:(p.x-past.x)/span,y:(p.y-past.y)/span}:null;
  }
  wheelStrip(s,now,at=s){
    if (s.passX==null) return;
    const dx=at.x-s.passX,dy=at.y-s.passY,length=Math.hypot(dx,dy);
    if (length<WHEEL_STRIP_MIN) return;
    const src=this.shotSource(s);
    this.addHazard(src,{kind:'line',x:s.passX,y:s.passY,angle:Math.atan2(dy,dx),length,width:WHEEL_STRIP_WIDTH,armAt:now,until:now+WHEEL_STRIP_MS,
      damage:this.outgoing(src,WHEEL_STRIP_TICK*(src.power||1),now),tick:true,tickMs:400,dot:true,fire:true,art:'forgeFlame',fixedLength:true});
  }
  // Unit aim at the player's position ahead by `seconds`, for 'lead' enemies.
  leadAim(e,p,now,seconds){
    if (this.mode!=='pve'||e.tier||e.part) return null;
    this.assignRole(e);
    if (e.steerRole!=='lead') return null;
    const v=this.playerVelocity(p,now);
    if (!v) return null;
    const tx=p.x+v.x*seconds,ty=p.y+v.y*seconds;
    const dx=tx-e.x,dy=ty-e.y,d=Math.hypot(dx,dy);
    return d>1?{x:dx/d,y:dy/d}:null;
  }
  countAttackSlots(crowd){
    if (!crowd) {this.attackSlots=null;return;}
    let regular=0,busy=0;
    for (const o of this.enemies) {
      if (o.hp<=0||o.tier||o.part||o.parentId||TYPES[o.type].fixed) continue;
      regular++;
      if (o.phase&&o.phase!=='hunt'&&o.phase!=='recover') busy++;
    }
    this.attackSlots={cap:Math.max(ATTACK_SLOT_MIN,Math.ceil(regular*ATTACK_SLOT_SHARE)),busy};
  }
  attackSlotFull(e){
    const s=this.attackSlots;
    if (!s||e.tier||e.part||e.parentId) return false;
    return s.busy>=s.cap;
  }
  takeAttackSlot(e){
    if (this.attackSlots&&!e.tier&&!e.part&&!e.parentId) this.attackSlots.busy++;
  }
  // Unit vector from the player toward the side most living enemies are on,
  // or null when they surround the player evenly.
  packSide(player){
    let sx=0,sy=0,n=0;
    for (const o of this.enemies) {
      if (o.hp<=0||o.part||o.tier) continue;
      const dx=o.x-player.x,dy=o.y-player.y,d=Math.hypot(dx,dy);
      if (d<1) continue;
      sx+=dx/d;sy+=dy/d;n++;
    }
    if (n<CLUMP_MIN) return null;
    const m=Math.hypot(sx,sy);
    return m/n>=CLUMP_SPREAD?{x:sx/m,y:sy/m}:null;
  }
  // Speed factor for ordinary PvE enemies: REGULAR_PACE, plus catch-up when far.
  pace(e,dist){
    if (this.mode!=='pve'||e.tier||e.part||e.parentId||TYPES[e.type].fixed) return 1;
    const own=TYPES[e.type].speed*(e.speedScale||1)*REGULAR_PACE;
    if (!(own>0)||dist<=CATCHUP_FROM) return REGULAR_PACE;
    const want=own*(1+(CATCHUP_MAX-1)*Math.min(1,(dist-CATCHUP_FROM)/CATCHUP_SPAN));
    return REGULAR_PACE*Math.max(1,Math.min(want,Math.max(own,CATCHUP_CAP))/own);
  }
  finishFieldEvent(playerId,now){
    const event=this.fieldEvent;
    if (!event) return;
    this.fieldEvent=null;
    if (event.kind==='rush') {
      this.nextSpawn=Math.max(this.nextSpawn,now+3000);
      this.nextRingWave=Math.max(this.nextRingWave??now,now+3000);
    }
    if (playerId) this.onFieldEventClear?.(playerId);
  }
  stepFieldEvent(players,level,elapsed,now,dt,bossUp){
    if (this.mode!=='pve') return;
    if (this.fieldEvent&&(now>=this.fieldEvent.endsAt||bossUp||this.bossDelay)) {
      const event=this.fieldEvent;
      if (event.kind==='convoy') for (const e of this.enemies) {
        if (e.fieldEventId===event.id) {e.hp=0;e.silent=true;}
      }
      this.finishFieldEvent(null,now);
    }
    const player=players.find(p=>!p.tutorial&&!p.dps&&p.meta?.enabled&&p.meta.fieldEventsEnabled);
    if (!player||bossUp||this.bossDelay) return;
    if (!this.fieldEvent&&this.fieldEventStage!==level&&(level%5===2||level%5===4)&&elapsed>=threatStartMs(level)+pveWaveMs(level)*.4) {
      this.fieldEventStage=level;
      if (!this.fieldEventOrder.length) this.fieldEventOrder=FIELD_EVENTS.slice();
      const [kind]=this.fieldEventOrder.splice(Math.floor(this.random()*this.fieldEventOrder.length),1);
      const at=this.aroundPlayer(player,450+this.random()*250,110);
      const duration=kind==='convoy'?10000:kind==='rush'?15000:20000;
      this.fieldEvent={id:++this.sequence,playerId:String(player._id),kind,x:at.x,y:at.y,r:kind==='ward'?96:kind==='blood'?48:0,
        startedAt:now,endsAt:now+duration,spawned:0,kills:0,held:0,
        goal:kind==='rush'?(this.fieldRushCount++===0?14:18):kind==='convoy'?3:0};
      if (kind==='ward') {
        this.nextRingWave=(this.nextRingWave??now)+5000;
        if (this.ringWave) this.ringWave.at+=5000;
      }
      if (kind==='rush') this.ringWave=null;
    }
    const event=this.fieldEvent;
    if (!event) return;
    if (event.goal) {
      const convoy=event.kind==='convoy';
      const target=convoy?event.goal:Math.ceil(event.goal*Math.min(3,1+Math.floor((now-event.startedAt)/3500))/3);
      while (event.spawned<target) {
        const i=event.spawned++;
        const angle=i*2.4;
        const at={x:clampWorld(event.x+Math.cos(angle)*85,this.mode,32),y:clampWorld(event.y+Math.sin(angle)*85,this.mode,32)};
        const type=convoy?'stalker':FIELD_EVENT_ENEMIES[i%FIELD_EVENT_ENEMIES.length];
        const e=this.spawn(player,type,now,at,level);
        e.fieldEventId=event.id;
        if (convoy) {
          this.applyVariant(e,'golden',now);
          e.convoy=true;e.variantUntil=event.endsAt;e.goldModeUntil=event.endsAt;
        } else {
          e.rushFodder=true;e.hp=e.hpmax=Math.max(1,Math.round(e.hpmax*.35));
          e.contact*=.6;e.power*=.6;e.speedScale=(e.speedScale||1)*.85;
        }
      }
      return;
    }
    const id=String(player._id);
    const inside=Math.hypot(player.x-event.x,player.y-event.y)<=event.r;
    if (event.kind==='blood') {
      const cost=Math.ceil(player.hpmax*.2);
      if (inside&&player.hp>cost&&this.grantFieldOffer?.(id)) {
        player.hp-=cost;
        this.finishFieldEvent(id,now);
      }
      return;
    }
    event.held=inside?event.held+dt*1000:0;
    if (event.held<8000) return;
    const state=this.combatState(id,player.lv||1);
    this.shaveCooldowns({sk:this.sk(state),player,state},1e7);
    player.fieldWardUntil=now+10000;
    this.finishFieldEvent(id,now);
  }
  stepRingWave(players,level,now,bossUp){
    if (this.ringWave&&this.ringWave.level!==level) this.ringWave=null;
    if (this.ringWave&&now>=this.ringWave.at) {
      const w=this.ringWave;this.ringWave=null;
      const player=players.find(p=>String(p._id)===w.playerId)||players[0];
      for (const s of w.spots) this.spawn(player,s.type,now,{x:s.x,y:s.y},level);
    }
    if (level<2||bossUp||this.bossDelay) {if (this.nextRingWave!=null&&bossUp) this.nextRingWave=Math.max(this.nextRingWave,now+RING_WAVE_FIRST_MS);return;}
    if (this.nextRingWave==null) {this.nextRingWave=now+RING_WAVE_FIRST_MS;return;}
    if (this.ringWave||now<this.nextRingWave) return;
    this.nextRingWave=now+(contracts.anyContract(players,'swarmSurge')?contracts.CONTRACT_FX.swarmSurge.ringEveryMs:RING_WAVE_EVERY_MS);
    const regular=this.enemies.filter(e=>!e.part&&e.hp>0).length;
    const cap=this.batch19Cap(spawnPlan(level,players.length,this.mode).cap,players);
    const count=RING_WAVE_SIZE;
    if (cap-regular<count) return;
    const player=players[Math.floor(this.random()*players.length)],slots=count+RING_WAVE_GAP;
    const start=this.random()*Math.PI*2,spots=[];
    const open=this.pveNormalPool(level).filter(type=>!TYPES[type].fixed);
    if (!open.length) return;
    const chasers=open.filter(type=>type==='stalker'||type==='charger');
    for (let i=0;i<count;i++) {
      const a=start+(i+1)*Math.PI*2/slots;
      const {x,y}=this.clearOfPillars(clampWorld(player.x+Math.cos(a)*RING_WAVE_R,this.mode,30),clampWorld(player.y+Math.sin(a)*RING_WAVE_R,this.mode,30),30);
      // Spots squashed against a wall would land on the player: the wall closes that side anyway.
      if (Math.hypot(x-player.x,y-player.y)<RING_WAVE_R*.6) continue;
      const pool=chasers.length&&this.random()<.5?chasers:open;
      const type=pool[Math.floor(this.random()*pool.length)];
      spots.push({x,y,type});
    }
    if (spots.length) this.ringWave={at:now+RING_WAVE_LEAD_MS,playerId:String(player._id),level,spots};
  }
  aroundPlayer(player,d,pad=40){
    let best=null,bestD=-1;
    const start=this.random()*Math.PI*2;
    for (let i=0;i<12;i++) {
      const a=start+i*Math.PI/6;
      const x=clampWorld(player.x+Math.cos(a)*d,this.mode,pad),y=clampWorld(player.y+Math.sin(a)*d,this.mode,pad);
      const got=Math.hypot(x-player.x,y-player.y);
      if (got>=d-1) return this.clearOfPillars(x,y,pad);
      if (got>bestD) {best={x,y};bestD=got;}
    }
    return this.clearOfPillars(best.x,best.y,pad);
  }
  // Where the player has been heading over the last ~0.6s (unit vector), or
  // null while standing still.
  playerHeading(player,now=this.lastTime??0){
    const trail=this.trails.get(String(player._id));
    if (!trail||!trail.length) return null;
    let past=trail[0];
    for (const q of trail) {if (now-q.t>=600) past=q;else break;}
    const dx=player.x-past.x,dy=player.y-past.y,d=Math.hypot(dx,dy);
    return d>=60?{x:dx/d,y:dy/d}:null;
  }
  // Leash landing point: a fair distance away (at least LEASH_MIN even near
  // walls), not on top of another enemy, and mostly ahead of where the player
  // is moving so the returning enemy meets them instead of chasing again.
  leashSpot(player,e){
    const heading=this.playerHeading(player);
    const base=heading?Math.atan2(heading.y,heading.x):null;
    let best=null,bestScore=-Infinity;
    for (let i=0;i<10;i++) {
      const d=LEASH_TO+this.random()*LEASH_SPREAD;
      let at;
      if (base!==null&&i<7) {
        // Ahead: within +-55 degrees of the heading, widening on retries.
        const a=base+(this.random()*2-1)*(55+i*10)*Math.PI/180;
        at={x:clampWorld(player.x+Math.cos(a)*d,this.mode,e.r),y:clampWorld(player.y+Math.sin(a)*d,this.mode,e.r)};
      } else at=this.aroundPlayer(player,d,e.r);
      at=this.clearOfPillars(at.x,at.y,e.r);
      const got=Math.hypot(at.x-player.x,at.y-player.y);
      const free=this.enemies.every(o=>o===e||o.hp<=0||Math.hypot(o.x-at.x,o.y-at.y)>o.r+e.r+8);
      const score=(got>=LEASH_MIN?2:0)+(free?1:0)+got/10000;
      if (score>bestScore) {best=at;bestScore=score;}
      if (got>=LEASH_MIN&&free) break;
    }
    return best;
  }
  makeBossRing(player,foe,now){
    const {shape,props,fromScale}=bossArenaProfile(foe.type,this.random);
    const {left,right,top,bottom}=arenaExtents(shape),edge=worldEdge(this.mode);
    const x=Math.max(-edge+left,Math.min(edge-right,(player.x+foe.x)/2));
    const y=Math.max(-edge+top,Math.min(edge-bottom,(player.y+foe.y)/2));
    if(foe.type==='rootcrown'){foe.x=x;foe.y=y;}
    return {...shape,x,y,boss:foe.type,bossId:foe.id,pairId:foe.pairId,
      fromScale,born:now,shrinkMs:BOSS_RING_SHRINK_MS,
      obstacles:props.map((prop,i)=>({...prop,id:i,x:x+prop.x,y:y+prop.y}))};
  }
  bossFightActive(){
    return this.enemies.some(e=>e.hp>0&&(e.tier==='boss'||e.type==='gatekeeper'&&e.phase==='core'));
  }
  currentBossArena(now){
    const arena=this.bossRing;
    if(!arena)return null;
    const t=arena.shrinkMs?Math.min(1,Math.max(0,(now-arena.born)/arena.shrinkMs)):1;
    const from=arena.fromScale??((arena.from||arena.r)/arena.r);
    return {...arena,obstacles:arena.obstacles||[],scale:1+(from-1)*(1-t)**2,phase:t<1?'closing':'settled'};
  }
  // Derived, never stored: the theme whose iron pillars stand during its normal and elite phases (the Lab may force one).
  stageTheme(){
    if(this.bossRing||this.mode!=='pve')return null;
    if(this.stageThemeOverride)return this.stageThemeOverride;
    if(this.lobby||this.dps||this.tutorialActive())return null;
    const level=this.threatLevel||1,slot=Math.floor((level-1)/5);
    // The boss order is rolled by the HUD preview; reading it here must not consume randomness.
    if(slot>0&&slot>=this.pveBossOrder.length)return null;
    return this.pveBossAt(level)==='forge'?'forge':null;
  }
  currentWalls(now){return this.currentBossArena(now)||stageArena(this.stageTheme());}
  currentObstacles(now){return this.currentWalls(now)?.obstacles||[];}
  bossRingRadius(now){
    const arena=this.currentBossArena(now);
    return arena?arena.r*arena.scale:0;
  }
  bossArenaSnapshot(now){
    const {bossId,pairId,born,shrinkMs,fromScale,obstacles,...shape}=this.currentBossArena(now);
    return {...shape,r:wire(shape.r*shape.scale),to:shape.r,obstacles};
  }
  clampBossPlayer(player,now,from,arena=this.currentWalls(now)){
    if(!arena)return;
    const point=clampArenaPoint(arena,player.x,player.y,player.r||25,{from});
    player.x=point.x;player.y=point.y;
    const v=limitArenaVelocity(point,{x:player.vx||0,y:player.vy||0});
    player.vx=v.x;player.vy=v.y;
  }
  bossDestination(e,x,y,r=e.r,from){
    const edge=worldEdge(this.mode);
    x=Math.max(r-edge,Math.min(edge-r,x));y=Math.max(r-edge,Math.min(edge-r,y));
    const arena=this.bossRing;
    if(!arena||arena.boss!==e.type)return {x,y};
    return clampArenaPoint(arena,x,y,r,{from,obstacles:false});
  }
  // First wall a shot meets on its way from (x0,y0) along (vx,vy) for dt seconds: iron-or-any pillars,
  // the boss ring and the world edge. The normal points out of the wall, toward free space.
  firstShotContact(arena,x0,y0,vx,vy,r,dt,kind,world){
    const x1=x0+vx*dt,y1=y0+vy*dt;
    let best=null;
    const consider=(t,x,y,nx,ny,id)=>{if(!best||t<best.t)best={t,x,y,nx,ny,id};};
    for(const o of arena?arena.obstacles:[]){
      if(o.regenAt||(kind&&o.kind!==kind))continue;
      const t=firstCircleHit(x0,y0,x1,y1,o.x,o.y,o.r+r);
      if(t===null)continue;
      const hx=x0+(x1-x0)*t,hy=y0+(y1-y0)*t,d=Math.hypot(hx-o.x,hy-o.y)||1;
      const nx=(hx-o.x)/d,ny=(hy-o.y)/d;
      if(vx*nx+vy*ny>=0)continue;
      consider(t,hx,hy,nx,ny,o.id);
    }
    if(!world)return best;
    const lim=worldEdge(this.mode)-r;
    if(x1>lim&&vx>0){const t=Math.max(0,(lim-x0)/(x1-x0));consider(t,lim,y0+(y1-y0)*t,-1,0,'edge');}
    else if(x1<-lim&&vx<0){const t=Math.max(0,(-lim-x0)/(x1-x0));consider(t,-lim,y0+(y1-y0)*t,1,0,'edge');}
    if(y1>lim&&vy>0){const t=Math.max(0,(lim-y0)/(y1-y0));consider(t,x0+(x1-x0)*t,lim,0,-1,'edge');}
    else if(y1<-lim&&vy<0){const t=Math.max(0,(-lim-y0)/(y1-y0));consider(t,x0+(x1-x0)*t,-lim,0,1,'edge');}
    if(arena&&arena.type!=='open'){
      const outside=(x,y)=>clampArenaPoint(arena,x,y,r,{obstacles:false}).normals.length>0;
      let lo=0,hi=null;
      if(outside(x0,y0))hi=0;
      else{
        const steps=Math.max(1,Math.ceil(Math.hypot(x1-x0,y1-y0)/16));
        for(let i=1;i<=steps&&hi===null;i++){
          if(outside(x0+(x1-x0)*i/steps,y0+(y1-y0)*i/steps)){hi=i/steps;lo=(i-1)/steps;}
        }
        if(hi!==null)for(let pass=0;pass<14;pass++){
          const mid=(lo+hi)/2;
          if(outside(x0+(x1-x0)*mid,y0+(y1-y0)*mid))hi=mid;else lo=mid;
        }
      }
      if(hi!==null){
        const pt=clampArenaPoint(arena,x0+(x1-x0)*hi,y0+(y1-y0)*hi,r,{obstacles:false}),n=pt.normals[0];
        if(n&&vx*n.x+vy*n.y>0)consider(hi,pt.x,pt.y,-n.x,-n.y,'wall');
      }
    }
    return best;
  }
  // Moves a shot for dt seconds with exact contacts: the leftover motion continues along the reflected
  // direction. `bounces` reflections are allowed; the next contact ends the shot. Both the live shots and
  // the telegraph path (traceBouncePath) use this, so they agree whatever the tick length.
  advanceShot(x,y,vx,vy,r,dt,now,{bounces=Infinity,kind=null,world=true}={}){
    const contacts=[];
    let used=0;
    for(let pass=0;pass<8&&dt>1e-9;pass++){
      const hit=this.firstShotContact(this.currentWalls(now+used*1000),x,y,vx,vy,r,dt,kind,world);
      if(!hit){x+=vx*dt;y+=vy*dt;break;}
      const spent=dt*hit.t,bounced=contacts.length<bounces;
      used+=spent;dt-=spent;
      contacts.push({x:hit.x,y:hit.y,id:hit.id,bounced});
      x=hit.x;y=hit.y;
      if(!bounced)return {x,y,vx,vy,contacts,ended:true};
      const dot=vx*hit.nx+vy*hit.ny;
      vx-=2*dot*hit.nx;vy-=2*dot*hit.ny;
      x+=hit.nx*.01;y+=hit.ny*.01;
    }
    return {x,y,vx,vy,contacts,ended:false};
  }
  // How an enemy shot meets walls: bouncing shots reflect off everything, roller wheels off iron pillars,
  // other straight shots stop at iron. Shots that pierce, land, return, turn or recall pass through.
  shotWallRule(s,ironWalls){
    if(s.bounces)return {bounces:Math.max(0,s.bouncesLeft)};
    if(!ironWalls)return null;
    if(s.kind==='wheel')return {bounces:Infinity,kind:'iron',world:false,wheel:true};
    if(s.pierce||s.land||s.returnAt||s.returnStart!=null||s.recallBlade||s.turnMs||s.magnet||!(s.damage>0)||SHOT_WALL_EXEMPT.has(s.kind))return null;
    return {bounces:0,kind:'iron',world:false};
  }
  traceBouncePath(x,y,angle,speed,r,maxBounces,maxMs,now,startDelayMs=0){
    const moved=this.advanceShot(x,y,Math.cos(angle)*speed,Math.sin(angle)*speed,r,maxMs/1000,now+startDelayMs,{bounces:maxBounces});
    const segs=[];
    let sx=x,sy=y;
    for(const c of moved.contacts){
      segs.push({x1:sx,y1:sy,x2:c.x,y2:c.y,bounced:c.bounced,obstacleId:c.id});
      sx=c.x;sy=c.y;
    }
    if(!moved.ended)segs.push({x1:sx,y1:sy,x2:moved.x,y2:moved.y,bounced:false,obstacleId:null});
    return segs;
  }
  // Iron pillars push spawns and drops out so nothing lands where the player cannot reach.
  clearOfPillars(x,y,r,now=this.lastTime??0){
    const pillars=this.currentObstacles(now).filter(o=>o.kind==='iron'&&!o.regenAt);
    for(let pass=0;pass<2&&pillars.length;pass++)for(const o of pillars){
      const dx=x-o.x,dy=y-o.y,d=Math.hypot(dx,dy),lim=o.r+r+4;
      if(d>=lim)continue;
      x=o.x+(d?dx/d:1)*lim;y=o.y+(d?dy/d:0)*lim;
    }
    return {x,y};
  }
  // Ground enemies that cannot cross pillars.
  pillarBound(e){
    const spec=TYPES[e.type];
    return !(e.passThrough||e.airborne||e.fixed||e.part||e.parentId||spec.fixed||spec.sharesHp||spec.tier==='part');
  }
  // A hunter held against a pillar (under 25% of its wanted progress for 250 ms) slides along the pillar
  // toward the player at base speed, holding that heading for 400 ms so it does not jitter.
  pillarDetour(e,hit,from,want,dt,now,nx,ny){
    const speed=Math.hypot(want.x,want.y),n=e.phase==='hunt'&&hit?hit.normals[0]:null;
    if(!n||!(speed>1)){e.stuckAt=0;return;}
    if(!(e.detourUntil>now)){
      const progress=((e.x-from.x)*want.x+(e.y-from.y)*want.y)/speed;
      if(progress>=.25*speed*dt||want.x*nx+want.y*ny<.2*speed){e.stuckAt=0;return;}
      if(!e.stuckAt){e.stuckAt=now;return;}
      if(now-e.stuckAt<250)return;
      e.detourDir=-n.y*nx+n.x*ny>=0?1:-1;e.stuckAt=0;
    }
    e.detourX=-n.y*e.detourDir;e.detourY=n.x*e.detourDir;e.detourUntil=now+400;
  }
  // A flame strip stops where its centre line first meets an iron pillar (measured from clipX/clipY when given).
  clipLineToPillars(h){
    const ox=h.clipX??h.x,oy=h.clipY??h.y,off=Math.hypot(h.x-ox,h.y-oy),total=off+h.length;
    const ex=ox+Math.cos(h.angle)*total,ey=oy+Math.sin(h.angle)*total;
    let reach=total;
    for(const o of this.currentObstacles(this.lastTime??0)){
      if(o.kind!=='iron'||o.regenAt)continue;
      const t=firstCircleHit(ox,oy,ex,ey,o.x,o.y,o.r);
      if(t!==null)reach=Math.min(reach,t*total);
    }
    if(reach<total)h.length=Math.max(12,Math.round(reach-off));
  }
  clampBossEnemy(e,arena,from){
    const point=clampArenaPoint(arena,e.x,e.y,e.r,{from,obstacles:!TYPES[e.type]?.fixed&&!e.fixed&&!TYPES[e.type]?.sharesHp});
    if(!point.normals.length)return null;
    e.x=point.x;e.y=point.y;
    const v=limitArenaVelocity(point,{x:e.vx||0,y:e.vy||0});
    const push=limitArenaVelocity(point,{x:e.pushVx||0,y:e.pushVy||0});
    e.vx=v.x;e.vy=v.y;e.pushVx=push.x;e.pushVy=push.y;
    return point;
  }
  updateBossRing(now){
    const g=this.bossRing;
    if (!g) {
      const stage=stageArena(this.stageTheme());
      if (stage) for (const e of this.enemies) if (e.hp>0&&this.pillarBound(e)) this.clampBossEnemy(e,stage);
      return;
    }
    if (!this.enemies.some(e=>(e.id===g.bossId||e.id===g.pairId)&&e.hp>0)) {this.bossRing=null;return;}
    const arena=this.currentBossArena(now);
    for (const e of this.enemies) {
      if(e.hp>0)this.clampBossEnemy(e,arena);
    }
  }
  resolveContacts(players,now){
    const result=this.physics.resolve(players,this.enemies.filter(e=>!(e.spawnReadyAt>now)),now,(player,enemy)=>{
      const view=player.enemyView;
      if(!view||view.t<now-REWIND_MS||view.t>now||!this.posHistory.length)return undefined;
      return this.seenPose(enemy,view.t)||null;
    });
    this.updateBossRing(now);
    this.playerCorrections.push(...result.corrections);
    this.batch26Pin(result.corrections,now);
    const damage=[];
    for(const event of result.events){
      if(event.amount>0&&this.bodyBash(players,event,now))continue;
      if(event.bodyContact&&event.amount>0){const tp=players.find(p=>String(p._id)===event.id);if(tp)this.batch33Trample(tp,this.enemies.find(x=>x.id===event.sourceId),event,now);}
      if(!(event.amount>0)||now<(this.invulnerableUntil.get(event.id)||0))continue;
      const player=players.find(p=>String(p._id)===event.id),e=this.enemies.find(e=>e.id===event.sourceId);
      if(now<(player?.invulnerableUntil||0))continue;
      if(e&&e.hiddenUntil>now)continue;
      if(e&&e.type==='stalker')e.ramp=0;
      const mod=player&&modifiers(player.augments);
      if(mod&&mod.own.bodyBlade)continue;
      if(this.attackState.get(event.id)?.sk?.synRunnersHighUntil>now)continue;
      if((mod?.synergy?.cartoon||0)>=9&&this.attackState.get(event.id)?.sk?.synCartoonFeverUntil>now){
        if(e&&e.hp>0&&!TYPES[e.type].fixed&&!e.fixed&&e.type!=='segment'){
          const push=1100/Math.max(.6,e.mass||1);
          e.pushVx=(e.pushVx||0)+event.nx*push;e.pushVy=(e.pushVy||0)+event.ny*push;
          e.staggerUntil=Math.max(e.staggerUntil||0,now+300);
        }
        continue;
      }
      if(mod&&mod.own.bowlingBall)this.bowlingContact(player,e,event,now);
      if(mod&&e&&mod.own.monsterPacman&&!e.tier&&!e.part&&!e.parentId&&e.hp<=e.hpmax*V.monsterPacman.hpBelow){
        this.damageEnemy(e,e.hp,event.id,{critRolled:true,flags:{aug:'monsterPacman',shock:true,fromX:player.x,fromY:player.y}},now);
        const sk=this.sk(this.combatState(event.id,player.lv||1));
        sk.pendingHeal=(sk.pendingHeal||0)+Math.round((player.hpmax||100)*V.monsterPacman.heal*mod.healScale);
        continue;
      }
      if(e&&mod.own.rearGuard)this.rearGuard(player,e,event,now);
      if(e&&mod.own.contactCounterBlade)this.contactCounter(player,e,event.id,now);
      // Thorns: body hits are cut by 80% and every bump hits back.
      const raw=e?this.outgoing(e,event.amount,now):event.amount;
      let taken=mod?mod.contactTaken:1;
      if (e&&mod) {
        const movable=!e.fixed&&!TYPES[e.type].fixed&&e.type!=='segment'&&!DASH_PHASES.has(e.phase);
        if (mod.own.collisionRebound) {
          taken*=1-V.collisionRebound.cut;
          if (movable) {
            const extra=ENEMY_PUSHBACK/Math.max(.6,e.mass||1)*(V.collisionRebound.push-1)*this.domScale(event.id,mod);
            e.pushVx=(e.pushVx||0)+event.nx*extra;e.pushVy=(e.pushVy||0)+event.ny*extra;this.markDom(e,event.id,now+300,mod);
          }
        }
        if (mod.own.preemptiveBump&&now>=(e.preemptAt||0)&&Math.hypot(player.intentVx||0,player.intentVy||0)>Math.hypot(e.vx||0,e.vy||0)) {
          taken*=1-V.preemptiveBump.cut;
          e.preemptAt=now+V.preemptiveBump.intervalMs;
          this.applyStatus(e,{stun:V.preemptiveBump.stunMs},now,event.id,0);
        }
      }
      damage.push({id:event.id,amount:mod?Math.max(1,Math.round(raw*taken)):raw,source:e?`${e.type}:contact`:'contact'});
      if(e)this.markRevenge(event.id,e.id,now,null,player);
      if(mod?.thorns&&e){
        this.damageEnemy(e,Math.round(stats(player.lv||1,player.augments,player.difficulty,player.mode==='pvp').damage*mod.thornsPower),event.id,{flags:{thorns:true}},now);
        if(mod.own.thornBastion&&e.hp>0&&!TYPES[e.type].fixed&&!e.fixed&&e.type!=='segment'){
          const push=V.thornBastion.push/Math.max(.6,e.mass||1);
          e.pushVx=(e.pushVx||0)+event.nx*push;
          e.pushVy=(e.pushVy||0)+event.ny*push;
          e.staggerUntil=Math.max(e.staggerUntil||0,now+V.thornBastion.staggerMs);
        }
      }
    }
    this.enemies=this.enemies.filter(e=>e.hp>0);
    return damage;
  }
  canReceiveHit(playerId,now){
    const sk=this.attackState.get(playerId)?.sk;
    if(sk?.parry&&now<sk.parry.until&&!(now<(sk.dashInvulnerableUntil||0)))return true;
    return now>=(this.invulnerableUntil.get(playerId)||0);
  }
  attack(player, now) {
    if (!player || player.hp<=0 || player.choosingAugment || (player.stealthUntil || 0) > now) return {hits:[],xp:0};
    this.clampBossPlayer(player,now);
    this.batch19Sync(player,now);
    const id=String(player._id), mod=modifiers(player.augments), skill=player.skillState || {};
    // A packet that arrives early (network jitter) is still swept: dropping it
    // threw away every blade pose it carried.
    if (now-(this.lastAttack.get(id) ?? -Infinity)<15) return {hits:[],xp:0};
    this.lastAttack.set(id,now);
    this.playerInfo.set(id,player);
    const state=this.combatState(id,player.lv||1);
    if (mod.reverse && skill.reverseToken!==state.token) {state.token=skill.reverseToken;state.charges=V.reverse.hits;}
    const bossMult=(player.bossBuffUntil||0)>now?1.25:1;
    const base=stats(player.lv,player.augments,player.difficulty,player.mode==='pvp').damage*mod.damageScale*bossMult*this.evoMult(player,mod);
    // Riposte: for 1s after a halved hit, sword hits deal +200%.
    const riposte=mod.riposte && now<(state.riposteUntil||0);
    // Berserk: x1.5 at 60% health or less, x2.5 at 30%, x4 at 10%.
    const berserk=!mod.berserk?1:player.hp<=(player.hpmax||100)*V.berserk.hp3?V.berserk.damage3:player.hp<=(player.hpmax||100)*V.berserk.hp2?V.berserk.damage2:player.hp<=(player.hpmax||100)*V.berserk.hp1?V.berserk.damage1:1;
    const brink=mod.brink && player.hp<=(player.hpmax||100)*V.brink.hpBelow;
    let firstBeat=mod.firstBeat && now>=(state.firstBeatReadyAt||0);
    const blades=bladePoses(player,this,now);this.attackSerial++;
    this.batch19Attack(player,id,mod,state,blades,now);
    this.batch20Attack(player,id,mod,state,blades,now);
    this.batch22Attack(player,id,mod,state,blades,now);
    this.batch23Attack(player,id,mod,state,blades,now);
    this.batch30Attack(player,id,mod,state,blades,now);
    this.batch31Attack(player,id,mod,state,blades,now);
    if (mod.own.gravityGod||mod.own.mirrorGiant||mod.own.bladeTempest||mod.own.weaponThief||mod.own.clockHands||mod.own.spinBoomerang||(mod.synergy?.spinManiac>=4)) this.revolutions(player,state,mod,blades,now);
    const isExtraBladeName=name=>{
      if (name==='main'||name.includes('/')) return false;
      return !/^(turret|clone|orb)-/.test(name)&&!name.startsWith('sk-heart-');
    };
    let extraBladeCount=0;
    if (mod.synergy?.swordResonance>=4||mod.synergy?.summoner>=9) {
      const sk=this.sk(state),ebPoses=[],sumPoses=[];
      for (const [name,poses] of blades) {
        const last=poses&&poses[poses.length-1];
        if (!last) continue;
        if (isExtraBladeName(name)) {
          extraBladeCount++;
          if (ebPoses.length<14) ebPoses.push({x:last.x,y:last.y,sw_angle:last.sw_angle,sw_r:last.sw_r,sw_h:last.sw_h});
        } else if (/^(turret|clone)-\d+$/.test(name)&&Number.isFinite(last.x)&&Number.isFinite(last.y)&&sumPoses.length<10) {
          sumPoses.push({x:last.x,y:last.y});
        }
        if (sumPoses.length<10) {
          if (/^sk-(cloneMaster|shadowBlade)-\d+$/.test(name)&&Number.isFinite(last.x)&&Number.isFinite(last.y)) sumPoses.push({x:last.x,y:last.y});
          else if (name==='sk-miniMe-0'&&Number.isFinite(last.sw_angle)) {
            const reach=(player.r||25)+(last.sw_r||0);
            sumPoses.push({x:player.x-Math.sin(last.sw_angle)*reach,y:player.y-Math.cos(last.sw_angle)*reach});
          }
        }
      }
      sk.extraBladeCount=extraBladeCount;sk.extraBladePoses=ebPoses;
      if (mod.synergy?.summoner>=9) {sk.summonPoses=sumPoses;sk.summonPosesAt=now;}
    }
    if (mod.own.lightTrail) this.lightSegment(player,state,mod,blades,now);
    const bondedTurrets=new Set();
    if (mod.own.lifeLink || kitFor(player).includes('turret') || (state.sk && state.sk.liveTurrets && state.sk.liveTurrets.length)) {
      const pts=[],seenTurrets=new Map();
      for (const [name,poses] of blades) {
        const q=/^turret-\d+$/.test(name)&&poses[poses.length-1];
        if (q&&Number.isFinite(q.x)&&Number.isFinite(q.y)) {
          pts.push({x:q.x,y:q.y});
          seenTurrets.set(name,{x:q.x,y:q.y});
          if (mod.own.turretBond&&Math.hypot(q.x-player.x,q.y-player.y)<=V.turretBond.radius) bondedTurrets.add(name);
        }
      }
      if (mod.own.lifeLink) this.sk(state).turrets={at:now,pts};
      this.syncLiveTurrets(player,id,state,mod,seenTurrets,now);
    }
    const alive=new Set(this.enemies.map(e=>e.id));
    for (const key of state.touching.keys()) if (!alive.has(key.split('|')[1])||(/\|(?:thrust|dash|hound):/.test(key)&&now-state.touching.get(key)>1000)) state.touching.delete(key);
    const turretStates=state.turretStates||(state.turretStates=new Map());
    const strikeOnce=(e,pose,blade,part,weapon,localY,bladeContact,impact)=>{
      const source=/^turret-\d+/.exec(blade);
      const ownerState=this.combatState(id,player.lv);
      const state=source?this.combatState(source[0],player.lv,turretStates):ownerState;
      const hitTarget=TYPES[e.type].sharesHp?this.byId(e.parentId):e;
      if (!hitTarget||hitTarget.hp<=0||e.spawnUntil>now||hitTarget.spawnUntil>now||e.invulnUntil>now||hitTarget.invulnUntil>now) return;
      if (hitTarget!==e&&hitTarget.lastShared===`${this.attackSerial}|${blade}|${id}`) return;
      const origin={x:pose.x??player.x,y:pose.y??player.y};
      const dx=e.x-origin.x,dy=e.y-origin.y,distance=Math.hypot(dx,dy)||1;
      const turret=/^turret-\d+$/.test(blade),main=blade==='main'||turret,caster=main;
      const coreBlade=main||blade==='twin'||blade.startsWith('storm-');
      const skill={...(turret&&!mod.own.turretCommand?{}:(pose.skillState||player.skillState||{})),...(pose.thrustPhase?{thrust:true}:{})};
      // The tip is the outer 20% of the blade, for the main sword and every extra
      // sword orbiting the player (not orbs, dolls or blades flying on their own).
      const local=blade.split('/').pop();
      const tipBlade=caster||(pose.x==null&&!/^orb-/.test(local)&&!local.startsWith('sk-heart-'));
      const sword=orbIndex(blade)<0&&!local.startsWith('sk-heart-');
      const inner=sword&&localY>-player.r-pose.sw_r;
      const ghost=local.startsWith('sk-fanAfterimage-'),solid=sword&&!ghost;
      if (ghost) {
        const seen=ownerState.ghostSeen||(ownerState.ghostSeen=new Map()),last=seen.get(e.id);
        if (last&&(last.turn===pose.turn||now-last.at<V.fanAfterimage.guardMs)) return;
        seen.set(e.id,{turn:pose.turn,at:now});
        if (seen.size>80) for (const [k,v] of seen) if (now-v.at>5000) seen.delete(k);
      }
      if (local.startsWith('sk-guardSword-')) {
        const seen=ownerState.guardSeen||(ownerState.guardSeen=new Map());
        if (now<(seen.get(e.id)||0)) return;
        seen.set(e.id,now+V.guardSword.intervalMs);
        if (seen.size>64) for (const [k,t] of seen) if (now>t) seen.delete(k);
      }
      if (local.startsWith('sk-boomSat-')) {
        const seen=ownerState.boomSeen||(ownerState.boomSeen=new Map());
        const lastTrip=seen.get(e.id);
        if (lastTrip!==undefined&&lastTrip===pose.turn) return;
        seen.set(e.id,pose.turn);
        if (seen.size>120) for (const [k,t] of seen) if (t!==pose.turn) seen.delete(k);
      }
      if (caster&&skill.reflux==='fwd') return;
      const visibleLength=weapon.hiltY-weapon.tipY;
      const handleAt=portion=>tipBlade&&localY>weapon.hiltY-visibleLength*portion;
      const tip=tipBlade&&(localY<weapon.tipY+visibleLength*(mod.own.tipMastery?V.tipMastery.tipZone:.2)||(mod.own.dualTip&&handleAt(V.dualTip.portion))||(mod.own.tipBindGravity&&mod.gravity&&distance<V.gravity.radius+e.r));
      const handle=mod.own.handleStrike&&handleAt(V.handleStrike.portion);
      let factor=caster?(turret?TURRET_DAMAGE*endlessFactor(mod)*(mod.own.workshopHeart?1+V.workshopHeart.bonus:1):1)*(turret&&(skill.thrust||skill.dash||skill.giant)?V.turretCommand.skillPower:1)*(skill.thrust ? skillDefs.thrust.damageScale*mod.pierce : skill.dash ? spellDefs.blink.damageScale*mod.momentumDamage : skill.giant ? skillDefs.giant.damageScale : 1):pose.power;
      const tKey=turret?blade.split('/')[0]:null;
      if (tKey&&mod.own.turretOverclock&&ownerState.sk&&ownerState.sk.turretStacks&&ownerState.sk.turretStacks[tKey]) factor*=1+ownerState.sk.turretStacks[tKey]*V.turretOverclock.damagePerStack;
      if (blade==='main'&&bondedTurrets.size) factor*=1+V.turretBond.knightDamage;
      if (turret&&bondedTurrets.has(blade)) factor*=1+V.turretBond.turretDamage;
      if (caster && skill.twin && kitFor(player).includes('twinBlade')) factor*=mod.own.twinBladeMerge?V.twinBladeMerge.damageScale:mod.twinScale||(skillDefs.twinBlade.damageScale??1);
      if (caster&&skill.whirl&&!skill.thrust&&!skill.dash) factor*=skillDefs.reverse.damageScale*(mod.own.merryGoRound?V.merryGoRound.damageScale:1);
      if (caster&&mod.top) factor*=1+Math.max(0,Math.min(1,Number(skill.top)||0))*V.top.bonus;
      if (caster&&skill.whirl&&!skill.thrust&&!skill.dash) factor*=mod.cycloneDamage;
      if (blade==='main'&&mod.heartTwin) factor*=mod.heartTwin.mainPower;
      const specialist=mod.originSpecialistSkill;
      if ((specialist==='turret'&&source)||(specialist==='boomerang'&&(blade==='boomerang'||local.startsWith('sk-boomSwarm-')))||
          (specialist==='thrust'&&caster&&skill.thrust)||(specialist==='reverse'&&caster&&skill.whirl&&!skill.thrust&&!skill.dash)||
          (specialist==='giant'&&skill.giant)||(specialist==='twinBlade'&&skill.twin&&(blade==='twin'||blade==='main'||local.startsWith('sk-reverseTwin-')))) {
        factor*=V.originSpecialist.damage;
      }
      // Copies of the player's sword (twin, turret) share the giant bonus.
      if (!caster && skill.giant && /^(twin|storm)/.test(blade.split('/').pop())) factor*=1.33;
      if (mod.tip && tip) factor*=V.tip.damage;
      if (tip&&mod.own.maceTip) factor*=1+V.maceTip.damage;
      if (blade==='main'&&mod.own.originTip&&localY<weapon.tipY+visibleLength*V.originTip.fraction) factor*=V.originTip.damage;
      if (tip&&mod.own.twinTip) factor*=V.twinTip.power;
      if (handle) factor*=1+V.handleStrike.damage;
      const breaker=sword&&mod.own.chargeBreaker&&DASH_PHASES.has(hitTarget.phase)&&now>=(hitTarget.breakAt||0);
      if (breaker) {factor*=1+V.chargeBreaker.damage;hitTarget.breakAt=now+V.chargeBreaker.intervalMs;}
      factor*=part;
      const wall=!caster&&sword&&mod.own.spaceDefense&&/^storm-\d+$/.test(local);
      if (wall) {
        if (e.tier) return;
        const seen=ownerState.wallSeen||(ownerState.wallSeen=new Map());
        if (now<(seen.get(e.id)||0)) return;
        seen.set(e.id,now+V.spaceDefense.intervalMs);
        if (seen.size>80) for (const [k,t] of seen) if (now>t) seen.delete(k);
        factor*=V.spaceDefense.power;
      }
      if (caster&&main&&mod.own.chainsawMode) {
        const seen=ownerState.sawSeen||(ownerState.sawSeen=new Map());
        if (now<(seen.get(e.id)||0)) return;
        seen.set(e.id,now+V.chainsawMode.rehitMs);
        if (seen.size>80) for (const [k,t] of seen) if (now>t) seen.delete(k);
        factor*=V.chainsawMode.power;
      }
      if (caster&&main&&mod.own.rpsSword&&Number.isSafeInteger(skill.rps)) factor*=V.rpsSword.damage*(skill.rps===2?V.rpsSword.daggerPower:1);
      if (caster&&main&&mod.own.zeroGravitySpin) factor*=1+V.zeroGravitySpin.damage;
      if (coreBlade&&mod.own.boomerangMain&&skill.mainThrow===true) factor*=V.boomerangMain.power;
      if (tip&&caster&&mod.own.whipBlade&&skill.whip===true) factor*=1+V.whipBlade.tipDamage;
      if (!caster&&mod.own.shurikenForm&&/^storm-\d+$/.test(local)) factor*=V.shurikenForm.power;
      if (caster&&mod.own.spiralDrill&&skill.drill===true) factor*=V.spiralDrill.power;
      if (caster&&mod.own.orbitMove&&skill.ccwDmg===true) factor*=1+V.orbitMove.damage;
      if (sword&&blade!=='boomerang'&&mod.own.emptyHandWeight&&skill.boomDmg===true) factor*=1+V.emptyHandWeight.damage;
      if ((local==='boomerang'||local.startsWith('sk-boomSwarm-'))&&mod.own.wildBoomerang&&this.sk(ownerState).wildBoom?.mode==='gold') factor*=V.wildBoomerang.goldDamage;
      const shadowed=this.batch23Shadow(e,blade,id,mod,skill,now);
      if (shadowed) factor*=V.shadowTwinBlade.damage;
      if (sword&&blade!=='boomerang'&&mod.own.returnStrike) factor*=this.batch23Return(ownerState);
      if (sword&&mod.own.halfGreatsword) factor*=V.halfGreatsword.damage;
      if (sword&&mod.own.glassSword) {
        const gs=ownerState.sk,until=gs&&gs.glassUntil||0;
        factor*=1+V.glassSword.damage+(now>=until&&now<until+V.glassSword.reformMs?V.glassSword.reform:0);
      }
      if (sword&&mod.own.bossTransform&&now<(ownerState.sk&&ownerState.sk.bossFormUntil||0)) factor*=V.bossTransform.damage;
      if (sword&&mod.own.reverseEdgeBlade) factor*=inner?V.reverseEdgeBlade.innerScale:V.reverseEdgeBlade.outerScale;
      if (sword&&mod.bladeEdgeScale>1) factor*=mod.bladeEdgeScale;
      if (inner&&mod.own.closeCombat) factor*=V.closeCombat.scale;
      if (mod.own.savedMana&&(now%V.savedMana.cycleMs)>=V.savedMana.lockMs) factor*=V.savedMana.damage;
      if (main&&skill.giant&&mod.own.fixedGiantBlade) factor*=V.fixedGiantBlade.power/skillDefs.giant.damageScale;
      if (main&&skill.giant&&mod.own.tipWeight&&!inner) factor*=1+V.tipWeight.damage;
      const fixedBlade=sword&&!caster&&skill.fixed===true&&mod.own.fixedSatellite;
      if (fixedBlade) factor*=1+V.fixedSatellite.damage;
      const reverseState=turret?(state.turretReverse||(state.turretReverse=new Map())):null;
      if(reverseState&&!reverseState.has(blade))reverseState.set(blade,{token:null,charges:0});
      const reverse=reverseState?reverseState.get(blade):state;
      if(mod.reverse&&Number.isFinite(skill.reverseToken)&&reverse.token!==skill.reverseToken){reverse.token=skill.reverseToken;reverse.charges=V.reverse.hits;}
      if (main && reverse.charges>0) {factor*=V.reverse.damage;if (!(mod.own.refluxCyclone&&skill.whirl)) reverse.charges--;}
      factor*=berserk;
      if (brink) factor*=V.brink.damage;
      if (sword&&mod.own.gearShift&&skill.heavy===true) factor*=1+V.gearShift.damage;
      if (sword&&mod.own.twinOrbit&&skill.outer===true) factor*=V.twinOrbit.damage;
      if (caster&&mod.own.focusArc&&skill.edge===true) factor*=1+V.focusArc.damage;
      if (caster&&mod.own.rubberBlade&&skill.rubber>0) factor*=1+(V.rubberBlade.damage-1)*skill.rubber;
      if (caster&&mod.own.bladeWalk&&skill.walk===true) factor*=V.bladeWalk.damage;
      if (sword&&mod.own.eraserSword) factor*=1+V.eraserSword.damage*this.eraseStacks(ownerState,now);
      if (caster&&mod.own.halfSwing&&skill.halfToken>(ownerState.halfUsed||0)) {ownerState.halfUsed=skill.halfToken;factor*=1+V.halfSwing.damage;}
      if (caster&&skill.reflux==='back') factor*=V.refluxBlade.power;
      if (solid&&mod.own.vacuumSpin&&e.vacuumBy===id&&e.vacuumUntil>now) factor*=V.vacuumSpin.damage;
      if (solid&&mod.own.centripetal&&e.pulledBy===id&&now-e.pulledAt<3000) {factor*=1+V.centripetal.damage;e.pulledBy=null;}
      if (mod.own.xR01 && skill.twin===true && skill.counter===true && (blade==='twin'||blade.startsWith('storm-'))) {
        if (pose.twinToken!==state.twinToken||!state.twinFirst) {state.twinToken=pose.twinToken;state.twinFirst=new Set();}
        if (!state.twinFirst.has(e.id)) {state.twinFirst.add(e.id);factor*=V.xR01.firstHit;}
      }
      if (coreBlade && firstBeat) {
        state.firstBeatUntil=now+(mod.own.holdBreath?V.holdBreath.windowMs:V.firstBeat.windowMs);
        state.firstBeatReadyAt=now+V.firstBeat.intervalMs+(mod.own.holdBreath?V.holdBreath.extraIntervalMs:0);
        firstBeat=false;
      }
      if (coreBlade && now<(state.firstBeatUntil||0)) factor*=V.firstBeat.damage;
      // Critical hits: chance from the crit augments, x2 base damage.
      let critChance=mod.critChance+mod.allCritChance+(mod.own.critTip&&tip?V.critTip.chance:0)+(sword?this.swordCritBonus(e,state,mod,now):0);
      critChance+=this.conditionalCrit(player,mod,hitTarget,now);
      // Orb hits keep only the crit chance that is not sword-only (치명타 군주, 과잉 치명).
      if (!sword&&!mod.own.critConversion&&mod.critChance>0) {
        const general=(mod.own.critLord?V.critLord.chance:0)+(mod.own.overCrit?V.overCrit.chance:0);
        critChance-=Math.max(0,mod.critChance-general);
      }
      if (mod.own.critThrust&&caster&&skill.thrust) critChance=Math.max(critChance,1);
      const revCrit=mod.own.reverseCrit&&caster&&skill.whirl&&!skill.thrust&&!skill.dash;
      if (revCrit) critChance=Math.max(critChance,1);
      const guaranteed=sword&&mod.own.decisiveHit&&(ownerState.decisiveHits||0)>=V.decisiveHit.hits;
      const chase=sword&&mod.own.relentless&&hitTarget.hp>=hitTarget.hpmax;
      const satellite=sword&&/^(main|storm-\d+|twin|sk-scabbard-0)$/.test(local)&&mod.own.resonanceSatellite;
      const resonance=ownerState.resonance;
      const resonant=satellite&&resonance&&now<resonance.until&&!resonance.used.has(local);
      if (resonant) resonance.used.add(local);
      const prism=sword&&blade==='main'&&mod.own.rainbowPrismBlade?this.batch20Prism(mod,this.sk(ownerState),pose,hitTarget,now):-1;
      const ownerSk=mod.own.teleportStrike&&main?this.sk(ownerState):null;
      const tpStrike=!!(ownerSk&&now>=(ownerSk.tpAt||0)&&e.hp>0);
      if (tpStrike) {
        const v=V.teleportStrike,d=Math.hypot(e.x-player.x,e.y-player.y)||1,go=e.r+(player.r||25)+v.behindGap;
        ownerSk.tpAt=now+v.intervalMs;
        factor*=v.power;
        this.playerCorrections.push({id,dx:e.x+(e.x-player.x)/d*go-player.x,dy:e.y+(e.y-player.y)/d*go-player.y,dvx:0,dvy:0});
      }
      const chaosCrit=sword&&mod.own.chaosBlade&&ownerState.sk&&ownerState.sk.chaosMode===3&&now<(ownerState.sk.chaosUntil||0);
      const crit=!mod.own.steadyDeal&&(player.metaCritBuffUntil>now||guaranteed||chaosCrit||shadowed||prism===0||chase||resonant||tpStrike||(critChance>0&&this.random()<critChance));
      let superMult=1,superHit=false;
      if (crit) {
        superHit=!!(mod.own.superCrit&&this.random()<V.superCrit.chance);
        if (superHit) superMult=V.superCrit.damage;
        const bladeCritDamage=(satellite?V.resonanceSatellite.critDamage:0)+(revCrit?V.reverseCrit.critDamage:0);
        factor*=this.critMultiplier(hitTarget,ownerState,mod,critChance,now,bladeCritDamage)*superMult;
        this.applySwordCritStatus(hitTarget,player,ownerState,mod,now,sword);
        // A resonant crit never opens a new window, or the blades would keep guaranteeing each other.
        if (satellite&&!resonant) ownerState.resonance={until:now+V.resonanceSatellite.windowMs,used:new Set([local])};
        if (mod.own.weakSpot) e.exposedUntil=now+V.weakSpot.exposedMs*superMult;
      }
      const isExtraBlade=sword&&!main&&!blade.includes('/')&&!/^(turret|clone|orb)-/.test(blade)&&!local.startsWith('sk-heart-');
      const isSummonBlade=/^turret-\d+/.test(blade)||/^(clone|orb)-/.test(local)||local.startsWith('sk-heart-')||/^sk-(miniMe|cloneMaster|shadowBlade)-/.test(local);
      if (isExtraBlade&&mod.synergy?.swordResonance>=2) factor*=mod.extraBladeDamageScale;
      if (sword&&mod.synergy?.swordResonance>=4) {
        const srTier=mod.synergy.swordResonance,cap=srTier>=9?14:10,n=Math.min(cap,extraBladeCount);
        factor*=1+n*(srTier>=9?0.05:0.03);
        if (srTier>=9&&now<(ownerState.sk?.synResonanceOverdriveUntil||0)) factor*=1.35;
      }
      if (isSummonBlade) factor*=this.summonDamageMult(mod,ownerState.sk,now,hitTarget,id);
      if (coreBlade) state.lastHitAt=now;
      if (riposte && main) factor*=V.riposte.damage;
      if (sword&&mod.own.markedRiposte&&hitTarget.riposteMarkBy===id&&now<(hitTarget.riposteMarkUntil||0)) factor*=V.markedRiposte.damage;
      if (sword&&mod.own.parryRage&&now<(ownerState.sk?.parryRageUntil||0)) factor*=1+(ownerState.sk.parryRage||0)*V.parryRage.damage;
      if (sword&&mod.own.stepOffBlade&&skill.stepOff===true) factor*=1+V.stepOffBlade.damage;
      const hook={now,blade,main,tip,sword,angle:pose.sw_angle,thrust:!!skill.thrust,token:pose.thrustToken,phase:pose.thrustPhase,inner:main&&localY>-player.r-pose.sw_r+pose.sw_h*.25,base,skill,extra:0,after:[]};
      if (mod.own.bladeSlide&&blade==='main'&&handleAt(.5)) {
        hook.slideContact=true;
        hook.bladeContact=bladeContact;
        hook.slideInvMass=e.fixed||TYPES[e.type].fixed||e.part||e.type==='segment'?0:1/Math.max(.5,e.mass||TYPES[e.type].mass||1);
      }
      factor*=this.strikeHooks(player,state,mod,e,hook);
      let fanCombo,fanPrevious,fanMult=1;
      if (pose.fanTravel!==undefined) {
        const v=V.fanSpread,combos=ownerState.fanCombos||(ownerState.fanCombos=new WeakMap());
        fanCombo=combos.get(hitTarget);
        fanPrevious=fanCombo?.blades.get(blade);
        const advanced=fanCombo?pose.fanTravel-fanCombo.start:0;
        // Measure from the first hit so a fan can cross the angle wrap in one sweep.
        if (!fanCombo||pose.fanTravel<fanCombo.latest||advanced>=2*Math.PI||
            (fanPrevious&&pose.fanTravel-fanPrevious.pose.fanTravel>Math.PI)) {
          fanCombo={start:pose.fanTravel,latest:pose.fanTravel,blades:new Map()};
          combos.set(hitTarget,fanCombo);
          fanPrevious=undefined;
        }
        if (!fanPrevious) fanMult=Math.min(v.maxHitMult,v.hitMult**fanCombo.blades.size);
        else if (fanPrevious.pose===pose) fanMult=fanPrevious.mult;
      }
      const damage=Math.max(1,Math.round(base*(factor*fanMult+hook.extra*(turret?TURRET_DAMAGE:1))));
      const at={x:e.x,y:e.y};
      const basicSword=(blade==='main'||blade==='heart')&&!skill.whirl&&!skill.thrust&&!skill.dash;
      const flags=main?{}:{blade};if (crit) flags.crit=true;if (superHit) flags.superCrit=true;
      if(basicSword)flags.saberImpact=true;
      if(bladeContact)flags.bladeContact=bladeContact;
      const swordBonus=sword&&mod.own.heavySwing?V.heavySwing.damage:0;
      const pushX=e.pushVx||0,pushY=e.pushVy||0;
      const parry=blade==='main'&&mod.own.godParry&&this.godParryReady(hitTarget,now);
      const landed=this.damageEnemy(e,damage,id,{...impact,canDeflectSpin:blade==='main'&&!skill.mainThrow,nx:dx/distance,ny:dy/distance,thrust:caster&&skill.thrust,thrustToken:pose.thrustToken,skillSword:caster&&!!(skill.thrust||skill.dash||skill.whirl||skill.giant||skill.twin),sweep:true,critRolled:true,flags,blade,sword,swordBonus,tip,angle:pose.sw_angle},now);
      if(landed&&basicSword&&hitTarget.hp>0&&mod.own.originFrost)this.applyStatus(hitTarget,{slow:[1-V.originFrost.slow,V.originFrost.durationMs]},now,id,0);
      if(landed&&(blade==='main'||blade==='heart')&&mod.own.originGravity){
        const sk=this.sk(ownerState),v=V.originGravity;
        if(this.icd(sk,'originGravity',v.intervalMs,now)){
          for(const enemy of this.enemies){
            const dx=at.x-enemy.x,dy=at.y-enemy.y,dist=Math.hypot(dx,dy);
            if(enemy.hp<=0||enemy.part||enemy.fixed||TYPES[enemy.type].fixed||dist===0||dist>v.radius+enemy.r)continue;
            const pull=Math.min(v.pull,dist*5)/Math.max(1,enemy.mass||1);
            enemy.pushVx=(enemy.pushVx||0)+dx/dist*pull;
            enemy.pushVy=(enemy.pushVy||0)+dy/dist*pull;
          }
          this.zones.push({id:`z-${++this.sequence}`,owner:id,skill:'originGravity',look:'wellEnd',shape:'circle',x:at.x,y:at.y,r:v.radius,born:now,armAt:now+v.delayMs,nextAt:now+v.delayMs,ticksLeft:1,until:now+v.delayMs+300,power:v.power,base,hitIds:new Set(),aug:true,warn:true});
        }
      }
      if (landed&&parry&&hitTarget.hp>0) this.godParryHit(hitTarget,player,id,mod,this.sk(ownerState),now);
      if (landed&&hitTarget.hp>0&&blade==='sk-scabbard-0'&&mod.own.endlessScabbard) {
        const v=V.endlessScabbard,scale=this.domScale(id,mod),exhaustEnd=now+Math.round(v.exhaustMs*scale);
        hitTarget.exhaustUntil=Math.max(hitTarget.exhaustUntil||0,exhaustEnd);
        this.cancelDash(hitTarget,now);
        this.markDom(hitTarget,id,exhaustEnd,mod);
        if (!hitTarget.tier&&!hitTarget.part&&!TYPES[hitTarget.type].fixed) {
          if (!(hitTarget.confuseUntil>now)) hitTarget.confuseAngle=this.random()*Math.PI*2;
          hitTarget.confuseUntil=Math.max(hitTarget.confuseUntil||0,now+Math.round(v.confuseMs*scale));
        }
      }
      if (landed&&fanCombo&&!fanPrevious) {
        fanCombo.blades.set(blade,{pose,mult:fanMult});
        fanCombo.latest=pose.fanTravel;
      }
      hook.after.forEach(fn=>fn(landed));
      if (landed&&blade==='main'&&hitTarget.hp>0&&mod.synergy?.summoner>=6) {hitTarget.commandMarkUntil=now+3000;hitTarget.commandMarkBy=id;}
      if (landed&&main&&mod.synergy?.spinManiac>=4&&(mod.own.chainsawMode||mod.own.focusArc)) {
        const sk=this.sk(ownerState);
        sk.spinManiacHits=(sk.spinManiacHits||0)+1;
        if (sk.spinManiacHits>=12) {sk.spinManiacHits=0;this.emitWindWave(player,id,sk,mod,now);}
      }
      if (landed&&sword&&mod.synergy?.titan>=6) {
        const sk=this.sk(ownerState),surge=mod.synergy.titan>=9&&now<(sk.synTitanGiantUntil||0),need=surge?8:20;
        sk.titanHits=(sk.titanHits||0)+1;
        if (sk.titanHits>=need) {
          sk.titanHits=0;
          const bx=-Math.sin(pose.sw_angle),by=-Math.cos(pose.sw_angle);
          const len=Math.max(320,(player.r||25)+pose.sw_r+pose.sw_h*.5+140);
          this.zones.push({id:`z-${++this.sequence}`,owner:id,skill:'iaido',look:'iaido',tag:'titanCleave',shape:'line',x:origin.x,y:origin.y,angle:Math.atan2(by,bx),len,w:surge?160:120,born:now,armAt:now,nextAt:now,ticksLeft:1,until:now+360,power:surge?3.0:2.2,base,hitIds:new Set(),aug:true,copy:true});
        }
      }
      if (landed&&breaker&&hitTarget.hp>0&&hitTarget.tier!=='boss'&&hitTarget.tier!=='elite') this.cancelDash(hitTarget,now);
      if (landed&&caster&&mod.own.sweepAll&&(skill.thrust||skill.dash)) this.sweepCount(this.sk(ownerState),skill.thrust?'thrust':'dash',skill.thrust?pose.thrustToken:pose.dashToken,[hitTarget],now);
      if (landed&&tKey&&mod.own.turretOverclock) {
        const skt=this.sk(ownerState);skt.turretStacks=skt.turretStacks||{};
        if (this.icd(skt,'turretOc:'+tKey,150,now)) skt.turretStacks[tKey]=Math.min(V.turretOverclock.maxStacks,(skt.turretStacks[tKey]||0)+1);
        if (skt.turretStacks[tKey]>=V.turretOverclock.maxStacks&&this.icd(skt,'turretPulse:'+tKey,V.turretOverclock.pulseMs,now)) {
          this.zones.push({id:`z-${++this.sequence}`,owner:id,skill:'turret',look:'ringBurst',tag:'turretOverclock',shape:'circle',x:pose.x,y:pose.y,r:V.turretOverclock.pulseRadius,born:now,armAt:now,nextAt:now,ticksLeft:1,until:now+260,power:V.turretOverclock.pulsePower,base,hitIds:new Set(),aug:true});
        }
      }
      if (landed&&sword&&mod.own.decisiveHit) ownerState.decisiveHits=guaranteed?0:(ownerState.decisiveHits||0)+1;
      if (landed&&sword) this.battleRhythmHit(id,player,ownerState,mod,now);
      if (landed&&solid&&mod.own.centripetal&&e.hp>0&&!(TYPES[e.type].fixed||e.fixed)&&e.type!=='segment') {
        const gapX=origin.x-e.x,gapY=origin.y-e.y,gap=Math.hypot(gapX,gapY)||1;
        const step=Math.min(pose.sw_h*V.centripetal.pull*this.domScale(id,mod)*(e.tier==='boss'?.35:1),Math.max(0,gap-(player.r||25)-(e.r||0)));
        e.x+=gapX/gap*step;e.y+=gapY/gap*step;
        e.pulledBy=id;e.pulledAt=now;this.markDom(e,id,now+300,mod);
      }
      if (landed&&chase&&hitTarget.hp>0) this.applyStatus(hitTarget,{slow:[V.relentless.slow,V.relentless.slowMs]},now,id,0);
      if (landed&&(prism>0||(blade==='main'&&mod.own.bloodSword)||mod.own.vitalSplit)) this.batch20Landed({player,id,mod,e:hitTarget,base,now,sk:this.sk(ownerState),prism,main:blade==='main',skill,dx,dy,distance});
      if (landed&&crit&&tip&&sword&&mod.own.tipMastery) this.batch33TipSlash(player,id,e,base,dx/distance,dy/distance,now);
      if (landed&&crit&&sword) this.swordCritEffects(id,player,ownerState,mod,hitTarget,now,superMult);
      if (landed&&crit) this.critEffects(id,player,state,mod,e,at,landed,base,dx/distance,dy/distance,now,superMult);
      if(caster&&(pose.thrustPhase||skill.thrust)&&e.hp>0){
        if (pose.thrustPhase==='return'&&landed&&mod.own.thrustRipOut) {
          const tk=pose.thrustToken||0;
          if (e.thrustRipToken!==tk) {
            e.thrustRipToken=tk;e.thrustRipUntil=now+V.thrustRipOut.vulnMs;
            this.zones.push({id:`z-${++this.sequence}`,owner:id,skill:'thrust',look:'ringBurst',tag:'thrustRipOut',shape:'circle',x:e.x,y:e.y,r:V.thrustRipOut.radius,born:now,armAt:now,nextAt:now,ticksLeft:1,until:now+260,power:V.thrustRipOut.power,base,hitIds:new Set(),aug:true});
          }
        }
        const domCtrl=(mod.synergy?.dominator>=2?mod.controlScale:1)||1;
        const stunMs=Math.round(skillDefs.thrust.stunMs*domCtrl);
        e.stunUntil=Math.max(e.stunUntil||0,now+stunMs);
        if (mod.synergy?.dominator>=4) e.dominatedUntil=Math.max(e.dominatedUntil||0,now+stunMs+1500);
        if (mod.own.anvilDrop) this.anvilFor(e,id,now);
      }
      if (mod.stormMath&&landed&&sword) this.stormMathHit(state,mod,id,at,base,now);
      const invMass=(TYPES[e.type].fixed||e.fixed)?0:1/Math.max(.5,e.mass||TYPES[e.type].mass||1);
      const weightPush=mod.knockback&&now>=(e.weightReadyAt??0)&&!(skill.thrust&&(mod.own.thrustPierce||mod.own.pierceLance||mod.own.stakePin));
      if ((weightPush||blade==='sk-giantRainbow-0') && e.hp>0 && invMass>0) {
        const club=weightPush&&mod.own.goblinClub,kb=(blade==='sk-giantRainbow-0'?V.rainbowKing.knockback:V.knockback.force)*(club?V.goblinClub.knockback:1);
        if (weightPush) e.weightReadyAt=now+(club?V.goblinClub.cooldownMs:V.knockback.cooldownMs);
        if (weightPush&&mod.own.billiardKnockback) e.weightBang={by:id,until:now+V.billiardKnockback.windowMs};
        if (club) this.applyStatus(e,{stun:V.goblinClub.stunMs},now,id,0);
        e.pushVx=(e.pushVx||0)+dx/distance*kb*invMass;e.pushVy=(e.pushVy||0)+dy/distance*kb*invMass;
        e.staggerUntil=Math.max(e.staggerUntil||0,now+250);
      }
      if (landed&&caster&&skill.whirl&&!skill.thrust&&!skill.dash&&e.hp>0) {this.batch21Confuse(e,mod,now);this.batch30Whirl(e,player,id,mod,ownerState,skill,now);}
      if (landed) this.bladeHooks(e,blade,main,id,mod,ownerState,base,now,{pose,dx:dx/distance,dy:dy/distance});
      if (landed&&caster&&main&&mod.own.rpsSword&&skill.rps===0) {
        this.addCombatEffect(e,'rpsHammerImpact',now,280,{r:Math.max(34,e.r)});
      }
      if (landed&&sword&&mod.own.triBladeFormation&&e.hp>0) this.batch33Tri(e,blade,id,mod,base,now);
      if (landed&&sword&&mod.own.splitClones&&!local.startsWith('sk-splitClone-')) this.splitClone(ownerState,e,now);
      if (caster && skill.whirl && !skill.thrust && !skill.dash && e.hp>0 && invMass>0) {
        // 역회전 잔상 pushes only on its last turn so the first turn doesn't knock enemies out of the second.
        const hold=mod.own.xQ01&&!mod.own.merryGoRound&&!skill.whirlLast;
        const impact=!hold&&landed&&mod.own.reverseKnockStun;
        const push=hold?0:(mod.own.vortexEye?-V.vortexEye.pull:skillDefs.reverse.knockback*(impact?V.reverseKnockStun.knockback:1))*invMass;
        e.pushVx=(e.pushVx||0)+dx/distance*push;e.pushVy=(e.pushVy||0)+dy/distance*push;
        e.staggerUntil=Math.max(e.staggerUntil||0,now+skillDefs.reverse.staggerMs);
        if (impact&&e.tier!=='boss') e.reverseKnock={by:id,until:now+V.reverseKnockStun.windowMs};
      }
      if (basicSword&&landed>0&&e.hp>0&&invMass>0&&!DASH_PHASES.has(e.phase)) {
        const massScale=invMass<1?Math.sqrt(invMass):invMass;
        const push=PLAYER_BASE.knockback*massScale*(mod.own.halfGreatsword?V.halfGreatsword.knockback:1)*(mod.own.heavySwing?V.heavySwing.pushScale:1)*(mod.own.exhaustWeightCrush&&e.exhaustUntil>now?V.exhaustWeightCrush.knockbackScale:1);
        e.pushVx=(e.pushVx||0)+dx/distance*push;
        e.pushVy=(e.pushVy||0)+dy/distance*push;
        if(e.phase==='hunt'&&e.tier!=='boss')e.basicSwordRecoilUntil=now+BASIC_SWORD_RECOIL_MS;
      }
      if (main && skill.giant && e.hp>0 && invMass>0 && !(mod.own.tipWeight&&inner)) {const {knockback,staggerMs}=skillDefs.giant;e.pushVx=(e.pushVx||0)+dx/distance*knockback*invMass;e.pushVy=(e.pushVy||0)+dy/distance*knockback*invMass;e.staggerUntil=Math.max(e.staggerUntil||0,now+staggerMs);}
      // Dash slash launches what it hits (scaled by mass).
      if (caster && skill.dash && e.hp>0 && invMass>0) {e.pushVx=(e.pushVx||0)+dx/distance*spellDefs.blink.knockback*invMass;e.pushVy=(e.pushVy||0)+dy/distance*spellDefs.blink.knockback*invMass;e.staggerUntil=now+spellDefs.blink.staggerMs;}
      if (landed&&e.hp>0) {
        if (invMass>0&&!DASH_PHASES.has(e.phase)) {
          const more=(handle?V.handleStrike.push-1:0)+(tip&&mod.own.maceTip?V.maceTip.push-1:0);
          if (more>0) {e.pushVx=(e.pushVx||0)+dx/distance*PLAYER_BASE.knockback*more*invMass;e.pushVy=(e.pushVy||0)+dy/distance*PLAYER_BASE.knockback*more*invMass;}
          if (wall) {
            e.pushVx=(e.pushVx||0)+dx/distance*V.spaceDefense.push*invMass;e.pushVy=(e.pushVy||0)+dy/distance*V.spaceDefense.push*invMass;
            e.staggerUntil=Math.max(e.staggerUntil||0,now+250);
          }
          if (caster&&main&&mod.own.rpsSword&&skill.rps===0) this.hammerBlow(e,dx/distance,dy/distance,invMass,now);
          if (local.startsWith('sk-guardSword-')) {
            e.pushVx=(e.pushVx||0)+dx/distance*V.guardSword.push*invMass;e.pushVy=(e.pushVy||0)+dy/distance*V.guardSword.push*invMass;
            e.staggerUntil=Math.max(e.staggerUntil||0,now+250);
          }
        }
        if (tip&&mod.own.sharpTip&&now>=(e.sharpTipAt||0)) {e.sharpTipAt=now+V.sharpTip.intervalMs;this.applyStatus(e,{stun:V.sharpTip.stunMs},now,id,0);}
        if (sword&&mod.synergy?.titan>=4) {
          if (invMass>0&&!DASH_PHASES.has(e.phase)) {
            e.pushVx=(e.pushVx||0)+dx/distance*420*invMass;e.pushVy=(e.pushVy||0)+dy/distance*420*invMass;
            e.staggerUntil=Math.max(e.staggerUntil||0,now+250);
          }
          if (now>=(e.titanStunCd||0)&&this.random()<0.5) {
            e.titanStunCd=now+3500;
            this.applyStatus(e,{stun:1000},now,id,0);
          }
        }
        if (fixedBlade&&e.tier!=='boss'&&e.tier!=='elite'&&DASH_PHASES.has(e.phase)&&now>=(e.fixedCutAt||0)) {e.fixedCutAt=now+V.fixedSatellite.intervalMs;this.cancelDash(e,now);}
        if (tip&&mod.own.twinTip) this.damageEnemy(e,damage,id,{...impact,nx:dx/distance,ny:dy/distance,critRolled:true,flags:{...flags},blade,sword,swordBonus},now);
        if (mod.own.flexBlade) {
          const other=this.enemies.filter(o=>o!==e&&o.hp>0&&!TYPES[o.type].sharesHp&&Math.hypot(o.x-e.x,o.y-e.y)<V.flexBlade.radius+o.r)
            .sort((a,b)=>Math.hypot(a.x-e.x,a.y-e.y)-Math.hypot(b.x-e.x,b.y-e.y))[0];
          if (other) this.damageEnemy(other,Math.max(1,Math.round(landed*V.flexBlade.power)),id,{flags:{aug:'flexBlade',fromX:e.x,fromY:e.y}},now);
        }
        if (mod.own.chainBlade&&sword) {
          const v=V.chainBlade,reach=player.r+pose.sw_r+pose.sw_h/2,tx=origin.x-Math.sin(pose.sw_angle)*reach,ty=origin.y-Math.cos(pose.sw_angle)*reach;
          const gx=tx-e.x,gy=ty-e.y,gap=Math.hypot(gx,gy);
          if (gap>1) this.zones.push({id:`z-${++this.sequence}`,owner:id,skill:'chainBlade',look:'chainBlade',shape:'line',x:e.x,y:e.y,angle:Math.atan2(gy,gx),len:gap,w:v.width,born:now,armAt:now,nextAt:now,ticksLeft:1,until:now+v.durationMs,
            power:v.power,base,hitIds:new Set([e.id]),once:true,aug:true});
        }
      }
      if (landed&&sword) this.igniteSwordHit(hitTarget,id,ownerState,mod,base,now);
      this.lightningHit(id,state,mod,e,at,base,now);
      if (caster && mod.quake && skill.giant && tip) {
        this.reward(id).hits.push({id:e.id,x:at.x,y:at.y,r:V.quake.radius,damage:0,burst:'quake'});
        this.enemies.forEach(other=>{
          if (other.id!==e.id && other.hp>0 && Math.hypot(other.x-at.x,other.y-at.y)<V.quake.radius) this.damageEnemy(other,Math.round(base*V.quake.power),id,{flags:{shock:true}},now);
        });
      }
      if (solid&&mod.own.wallRebound&&e.hp>0&&invMass>0) this.batch22Rebound(e,pushX,pushY);
      const dpx=(e.pushVx||0)-pushX,dpy=(e.pushVy||0)-pushY,pushed=Math.abs(dpx)+Math.abs(dpy)>1;
      if (pushed&&e.hp>0&&mod.synergy?.dominator>=2) {
        const extra=(mod.controlScale||1)-1;
        if (extra>0) {e.pushVx+=dpx*extra;e.pushVy+=dpy*extra;}
        if (mod.synergy.dominator>=4) e.dominatedUntil=Math.max(e.dominatedUntil||0,Math.max(now,e.staggerUntil||0)+1500);
      }
      if (solid&&mod.own.recoilSpin&&e.hp>0&&pushed) this.recoilSpin(ownerState,now);
    };
    const strike=(e,pose,blade,weapon,localY,bladeContact,impact)=>{
      const local=blade.split('/').pop();
      const metronome=mod.own.metronomeBlade&&blade==='main';
      if ((!mod.own.quantumStrike&&!metronome)||orbIndex(blade)>=0||local.startsWith('sk-heart-')) return strikeOnce(e,pose,blade,1,weapon,localY,bladeContact,impact);
      const part=(mod.own.quantumStrike?V.quantumStrike.power:1)*(metronome?V.metronomeBlade.power:1);
      strikeOnce(e,pose,blade,part,weapon,localY,bladeContact,impact);
      strikeOnce(e,pose,blade,part,weapon,localY,undefined,impact);
    };
    // Fallback for poses without a view time (Lab, older clients).
    let histPos=null,bestDiff=Infinity;
    for (const entry of this.posHistory) {
      if (entry.t<now-180||entry.t>now-40) continue;
      const diff=Math.abs(entry.t-(now-100));
      if (diff<bestDiff) {bestDiff=diff;histPos=entry.pos;}
    }
    // Where the enemies were at a pose's view time: two bracketing snapshots.
    const history=this.posHistory,brackets=new Map();
    const bracketAt=vt=>{
      if (!Number.isFinite(vt)||!history.length) return null;
      const t=Math.min(now,Math.max(now-REWIND_MS,vt));
      if (brackets.has(t)) return brackets.get(t);
      let a=null,b=null;
      for (const entry of history) {if (entry.t<=t) a=entry;else {b=entry;break;}}
      const br=b?{a:a||b,b,f:a?(t-a.t)/(b.t-a.t):0}:a.t===t?{a,b:a,f:0}:null;
      brackets.set(t,br);
      return br;
    };
    const rewound=(e,br)=>{
      const pa=br.a.pos.get(e.id),pb=br.b.pos.get(e.id);
      if (!pa||!pb) return pa;
      if ((pa.warp||0)!==(pb.warp||0)) return pb;
      return {x:pa.x+(pb.x-pa.x)*br.f,y:pa.y+(pb.y-pa.y)*br.f,r:pa.r};
    };
    if (mod.own.vacuumSpin) this.vacuumPull(player,state,now);
    const orbs=this.orbState(state,mod,now);
    const passes=[];
    for(const [blade,poses] of blades){
      let part=[],last;
      for(const q of poses){
        let signature='';
        if(q.thrustPhase)signature=`|thrust:${q.thrustToken}:${q.thrustPhase}`;
        else if(q.dashToken!==undefined)signature=`|dash:${q.dashToken}`;
        else if(q.houndSwing!==undefined)signature=`|hound:${q.houndSwing}`;
        if(part.length&&signature!==last){passes.push([blade,part,last]);part=[];}
        part.push(q);last=signature;
      }
      if(part.length)passes.push([blade,part,last]);
    }
    const fanStrikes=[];
    const histProbe={x:0,y:0,r:0},viewProbe={x:0,y:0,r:0};
    const prDefault=player.r||25;
    for (const [blade,poses,signature] of passes) {
      // Guardian orbs (and turret copies of them) pop on their first contact.
      const orb=orbIndex(blade);
      if (orb>=0&&!(orbs&&orbs.up[orb])) continue;
      const dashPaths=poses.map(q=>q.dashPath&&geometry.dashPathHitbox(q,prDefault,spellDefs.blink));
      const weapons=poses.map(q=>preparePlayerAttackWeapon(player,q,blade,mod.own));
      let minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity;
      for (let i=0;i<weapons.length;i++) {
        const weapon=weapons[i];
        minX=Math.min(minX,weapon.minX);maxX=Math.max(maxX,weapon.maxX);
        minY=Math.min(minY,weapon.minY);maxY=Math.max(maxY,weapon.maxY);
        const path=dashPaths[i];
        if (path) {
          const endX=path.x+path.dx*path.length,endY=path.y+path.dy*path.length;
          minX=Math.min(minX,Math.min(path.x,endX)-path.halfWidth);
          maxX=Math.max(maxX,Math.max(path.x,endX)+path.halfWidth);
          minY=Math.min(minY,Math.min(path.y,endY)-path.halfWidth);
          maxY=Math.max(maxY,Math.max(path.y,endY)+path.halfWidth);
        }
      }
      const poseBrackets=poses.map(q=>bracketAt(q.vt));
      const viewBrackets=[...new Set(poseBrackets.filter(Boolean))];
      const usesHist=poseBrackets.some((br,i)=>!br&&!Number.isFinite(poses[i].vt));
      let popped=false;
      // One hit per pass: an enemy is struck when this blade enters it, not
      // again while it stays inside the blade.
      for (const e of [...this.enemies]) {
        if (e.hp<=0) continue;
        const er=e.r||0;
        const h=histPos&&histPos.get(e.id);
        const curNear=e.x+er>=minX&&e.x-er<=maxX&&e.y+er>=minY&&e.y-er<=maxY;
        const histNear=usesHist&&h&&(h.x!==e.x||h.y!==e.y)&&h.x+er>=minX&&h.x-er<=maxX&&h.y+er>=minY&&h.y-er<=maxY;
        let viewNear=false;const viewPos=new Map();
        for (const br of viewBrackets) {
          const v=rewound(e,br);
          if (!v) continue;
          viewPos.set(br,v);
          const vr=v.r??er;
          if (v.x+vr>=minX&&v.x-vr<=maxX&&v.y+vr>=minY&&v.y-vr<=maxY) viewNear=true;
        }
        const key=`${blade}|${e.id}${signature}`;
        if (!curNear&&!histNear&&!viewNear) {
          if (!signature) state.touching.delete(key);
          continue;
        }
        if(signature&&state.touching.has(key))continue;
        let touching=state.touching.has(key),strikeIndex=-1,strikeY,lastHitY,lastHit,contactTarget;
        if (histNear) {histProbe.x=h.x;histProbe.y=h.y;histProbe.r=er;}
        for (let i=0;i<poses.length;i++) {
          const q=poses[i];
          const br=poseBrackets[i],v=br&&viewPos.get(br);
          if (v) {viewProbe.x=v.x;viewProbe.y=v.y;viewProbe.r=v.r??er;}
          const target=br?v&&viewProbe:curNear&&e;
          const weapon=weapons[i],path=dashPaths[i];
          const hit=target&&playerBladeHits(weapon,target,path)?target:
            !Number.isFinite(q.vt)&&histNear&&playerBladeHits(weapon,histProbe,path)?histProbe:null;
          if (hit) {
            lastHitY=weapon.s*(hit.x-weapon.x)+weapon.c*(hit.y-weapon.y);
            lastHit=hit;
            if (!touching&&strikeIndex<0) {
              strikeIndex=i;strikeY=lastHitY;
              contactTarget={x:hit.x,y:hit.y,r:hit.r};
            }
          }
          touching=!!hit;
        }
        if(signature){if(strikeIndex>=0)state.touching.set(key,now);}
        else if (!touching) state.touching.delete(key);
        else if (strikeIndex>=0||!state.touching.has(key)) state.touching.set(key,now);
        else if (now-state.touching.get(key)>=(this.batch19Rehit(blade,mod,poses)||this.batch20Rehit(blade,mod,poses)||this.batch31Rehit(blade,mod,poses)||(blade==='sk-bodyBlade-0'?V.bodyBlade.intervalMs:blade==='main'&&mod.own.chainsawMode?V.chainsawMode.rehitMs:REHIT_MS))) {
          strikeIndex=poses.length-1;strikeY=lastHitY;contactTarget=lastHit;state.touching.set(key,now);
        }
        if (strikeIndex>=0) {
          const pose=poses[strikeIndex],weapon=weapons[strikeIndex];
          const weaponContact=playerWeaponContact(weapon,contactTarget);
          const previous=weapons[strikeIndex-1]||(pose.motionFrom&&preparePlayerAttackWeapon(player,pose.motionFrom,blade,mod.own));
          const next=weapons[strikeIndex+1];
          const path=dashPaths[strikeIndex];
          const local=blade.split('/').pop();
          const thrown=/^(boomerang|sk-boom(?:Sat|Swarm)-)/.test(local)||pose.skillState?.mainThrow;
          let impact=path&&!weaponContact?{impactX:path.dx,impactY:path.dy}:bladeImpact(weapon,previous||next,contactTarget,weaponContact,previous?1:-1,thrown);
          if (!(Math.hypot(impact.impactX,impact.impactY)>1e-6)&&(pose.thrustPhase||pose.skillState?.thrust)) {
            const sign=pose.thrustPhase==='return'?1:-1;
            impact={impactX:weapon.s*sign,impactY:weapon.c*sign};
          }
          const contact=blade==='main'&&weaponContact;
          if(contact){
            const before=poses[Math.max(0,strikeIndex-1)].sw_angle,after=poses[Math.min(strikeIndex+1,poses.length-1)].sw_angle;
            const thrusting=pose.thrustPhase||pose.skillState?.thrust;
            const direction=thrusting?-Math.PI/2:Math.sin(after-before)<0?0:Math.PI;
            contact.angle=wire(-pose.sw_angle+direction);
            contact.x=wire(contact.x);contact.y=wire(contact.y);
          }
          if (pose.fanOrder!==undefined) fanStrikes.push({e,pose,blade,weapon,strikeY,contact,impact});
          else strike(e,pose,blade,weapon,strikeY,contact,impact);
          if (orb>=0) {popped=true;break;}
        }
      }
      if (popped) {this.popOrb(state,orbs,orb,now);continue;}
      if (mod.own.eraserSword&&orb<0&&blade!=='sk-bodyBlade-0') this.erase(player,state,poses,weapons,now);
      if (mod.own.mineDefuser&&blade==='main') this.defuse(player,state,weapons,now);
      if ((mod.own.explosiveBarrel||mod.own.invulnBell)&&blade==='main') this.batch22Props(player,weapons,now);
      if (mod.own.sawGrow&&blade==='main') this.batch25SawGrow(player,weapons,now);
      if (mod.own.spaceDefense&&/^storm-\d+$/.test(blade)) {
        for (const s of this.projectiles) {
          if (s.owner!=='enemy'||s.until<=now||s.unblockable) continue;
          const weapon=shotBladePose(s),sr=weapon?Math.hypot(weapon.length,weapon.width)/2:s.r||0;
          if (s.x+sr<minX||s.x-sr>maxX||s.y+sr<minY||s.y-sr>maxY) continue;
          const cut=weapons.some(pose=>playerWeaponHitsShot(pose,s,weapon));
          if (cut) {this.clearShot(s,id,now);this.reward(id).hits.push({id:s.id,x:s.x,y:s.y,damage:0,deflect:true});if (mod.own.bladeCloneBug||mod.own.shotAbsorbBlade) this.shotCut(state,mod);}
        }
      }
      // Swords alone cannot stop enemy shots: 반사 sends them back, 반짝이는
      // 파편 throws shards off them, and an orb eats one (or returns it with 반사).
      const whirling=orb<0&&mod.own.headwindReflect&&blade==='main'&&poses.some(q=>q.skillState&&q.skillState.whirl);
      const windbreak=orb<0&&mod.own.windbreakSpin&&blade==='main'&&poses.some(q=>q.skillState&&q.skillState.fast);
      if (orb<0&&!whirling&&!windbreak&&!mod.parry&&!mod.own.shards&&!mod.own.reflexSplit&&!this.projectiles.some(s=>s.owner==='enemy'&&(s.swattable||s.batable)&&s.until>now)) continue;
      for (const s of this.projectiles) {
        if (s.owner!=='enemy' || s.until<=now) continue;
        const weapon=shotBladePose(s),sr=weapon?Math.hypot(weapon.length,weapon.width)/2:s.r||0;
        if (s.x+sr<minX||s.x-sr>maxX||s.y+sr<minY||s.y-sr>maxY) continue;
        const sturdy=s.unblockable || s.kind==='spitRed' || s.kind==='sickle' || s.kind==='wheel' || s.sourceType==='spitter:shot';
        const veilClear=mod.own.veilShotClear&&state.sk&&state.sk.veilUntil>now;
        const twinParry=mod.own.twinBladeParry&&local==='twin';
        if (orb<0&&!whirling&&!windbreak&&!veilClear&&!twinParry&&!mod.parry&&!mod.own.shards&&!mod.own.reflexSplit&&!s.swattable&&!s.batable) continue;
        if (orb>=0&&sturdy) continue;
        if (orb<0&&sturdy&&!s.batable&&(!mod.own.shards||s.shardedBy===id)) continue;
        if (orb<0&&!mod.parry&&!s.swattable&&!s.batable&&s.shardedBy===id) continue;
        const hitShot=weapons.some(pose=>playerWeaponHitsShot(pose,s,weapon));
        if (!hitShot) continue;
        if (s.batable) {this.batShot(s,id,player,base,now);continue;}
        if (orb>=0) {
          this.swatShot(s,id,player,mod,base,now);
          if (mod.own.reflectOrbs&&mod.parry&&s.owner==='player') s.damage=Math.round(s.damage*(1+V.reflectOrbs.bonusPower));
          else this.popOrb(state,orbs,orb,now);
          break;
        }
        if (whirling&&!sturdy) {this.batch30Reflect(s,id,base,now,mod);continue;}
        if (twinParry&&!sturdy) {
          s.owner='player';s.sourceId=id;s.vx=-s.vx*V.twinBladeParry.speedScale;s.vy=-s.vy*V.twinBladeParry.speedScale;
          s.damage=Math.max(1,Math.round(base*V.twinBladeParry.reflectPower));s.until=now+V.twinBladeParry.flightMs;
          state.sk.flags.twinExtend=Math.min(V.twinBladeParry.maxExtendMs,(state.sk.flags.twinExtend||0)+V.twinBladeParry.extendMs);
          continue;
        }
        if (windbreak&&!sturdy) {this.clearShot(s,id,now);this.reward(id).hits.push({id:s.id,x:s.x,y:s.y,damage:0,deflect:true});continue;}
        if (veilClear&&!sturdy) {
          this.clearShot(s,id,now);this.reward(id).hits.push({id:s.id,x:s.x,y:s.y,damage:0,deflect:true});
          const sk2=state.sk;
          if ((sk2.veilShotRestore||0)<V.veilShotClear.maxRestore) {
            const addPct=Math.min(V.veilShotClear.shieldPerClear,V.veilShotClear.maxRestore-(sk2.veilShotRestore||0));
            sk2.veilShotRestore=(sk2.veilShotRestore||0)+addPct;
            sk2.shieldAdd=(sk2.shieldAdd||0)+addPct*(player.hpmax||100);
          }
          continue;
        }
        if (orb<0&&mod.own.reflexSplit&&!sturdy) {this.reflexShot(s,id,base,now,mod);if (mod.own.bladeCloneBug||mod.own.shotAbsorbBlade) this.shotCut(state,mod);continue;}
        if (s.swattable&&!mod.parry&&!mod.own.shards) {this.clearShot(s,id,now);this.reward(id).hits.push({id:s.id,x:s.x,y:s.y,damage:0,deflect:true});if (orb<0&&(mod.own.bladeCloneBug||mod.own.shotAbsorbBlade)) this.shotCut(state,mod);continue;}
        if (mod.own.shards) this.shatterShot(s,id,base,now);
        if (mod.parry&&!sturdy) {this.swatShot(s,id,player,mod,base,now);if (orb<0&&(mod.own.bladeCloneBug||mod.own.shotAbsorbBlade)) this.shotCut(state,mod);}
      }
    }
    // Attack packets group poses by blade; the combo follows the original contact order.
    fanStrikes.sort((a,b)=>a.pose.fanOrder-b.pose.fanOrder);
    for (const {e,pose,blade,weapon,strikeY,contact,impact} of fanStrikes) {
      if (e.hp>0) strike(e,pose,blade,weapon,strikeY,contact,impact);
    }
    for (const burst of Array.isArray(player.bursts)?player.bursts.slice(0,32):[]) {
      if (burst&&(burst.kind==='cast'||burst.kind==='recast')){
        if(burst.source!==undefined){
          if(!/^turret-\d+$/.test(burst.source)||!kitFor(player).includes('turret')||!mod.own.turretCommand)continue;
          const poses=blades.get(burst.source),poseOrigin=poses&&poses[poses.length-1];
          const syncedOrigin=state.sk&&state.sk.liveTurrets&&state.sk.liveTurrets.find(t=>t.id===burst.source);
          const origin=(poseOrigin&&Number.isFinite(poseOrigin.x)&&Number.isFinite(poseOrigin.y))?poseOrigin:syncedOrigin;
          if(!origin||Math.hypot(burst.x-origin.x,burst.y-origin.y)>420)continue;
          const copy={...player,x:origin.x,y:origin.y,skillState:(poseOrigin&&poseOrigin.skillState)||{}};
          this.castSkill(copy,this.combatState(burst.source,player.lv,turretStates),mod,burst,now,TURRET_DAMAGE*endlessFactor(mod)*V.turretCommand.skillPower,state.sk);
        }else this.castSkill(player,state,mod,burst,now);
      }
      else this.burst(player,state,mod,base,burst,now);
    }
    this.fireOrb(player,state,mod,orbs,blades,base,now);
    this.sampleTrail(player,state,now);
    this.enemies=this.enemies.filter(e=>e.hp>0);
    this.projectiles=this.projectiles.filter(s=>s.until>now);
    const result=this.rewards.get(id)||{hits:[],xp:0,kills:0,thrustKills:0};this.rewards.delete(id);
    const kills=result.kills;
    // All damage landed since the last request (sword, skills, procs), for vampLord and brink.
    const dealt=this.dealtBy.get(id)||0;this.dealtBy.delete(id);
    const lord=mod.vampLord?Math.round(dealt*V.vampLord.lifesteal):0;
    const brinkHeal=brink?Math.round(dealt*V.brink.heal):0;
    let critHeal=0;
    if (state.critHeal) {
      critHeal=Math.round(state.critHeal);
      state.critHeal=0;
    }
    const breathHeal=this.breathe(id,player,state,mod,now);
    const healScale=healFactor(player,mod);
    const nonVampHeal=Math.round((critHeal+breathHeal)*healScale);
    const extra=this.attackExtras(player,state,mod,result,now,nonVampHeal);
    const turretResults={};
    for(const [source,tstate] of turretStates){
      turretResults[source]=this.attackExtras(player,tstate,mod,{hits:[],kills:0},now);
      // Self-targeted sustain belongs to the real knight, not an invulnerable copy.
      extra.heal+=turretResults[source].heal||0;
    }
    const vampireRaw=mod.vampireHeal*(player.hpmax||100)*kills+(state.vampireCarry||0);
    const vampireHeal=Math.floor(vampireRaw);
    state.vampireCarry=vampireRaw-vampireHeal;
    const otherHeal=vampireHeal+lord+brinkHeal+critHeal;
    const heal=Math.round((otherHeal+breathHeal)*healScale)+extra.heal;
    const healFeedback=mod.breather ? heal : Math.round(otherHeal*healScale)+extra.heal;
    return {hits:result.hits,kills,xp:result.xp,thrustKills:result.thrustKills,bossKill:!!result.bossKill,shieldGained:mod.spoils ? Math.round(kills*V.spoils.shield*(player.hpmax||100)) : 0,
      heal,healFeedback,augmentProgress:augmentProgress(this,player,mod,this.sk(state),now),
      shield:extra.shield,shieldMs:extra.shieldMs,shieldAdd:extra.shieldAdd,hpCost:extra.hpCost,refunds:extra.refunds,cooldownSync:extra.cooldownSync,flags:extra.flags,marks:result.marks||[],wallPassageMs:result.wallPassageMs,
      originEscapeUntil:result.originEscapeUntil,
      dashInvulnerableUntil:state.sk&&state.sk.dashInvulnerableUntil||0,overdriveRefund:state.sk&&state.sk.overdrive&&state.sk.overdrive.until>now?state.sk.overdrive.spent:0,turrets:turretResults,mini:extra.mini,ward:extra.ward,...(orbs?{orbs:orbs.up.slice()}:{})};
  }
  // 지우개 검: a blade touching an enemy shot, ground hazard, stake or egg wipes one of them.
  erase(player,state,poses,weapons,now) {
    const sk=this.sk(state),v=V.eraserSword;
    if (now<(sk.eraseAt||0)) return;
    const id=String(player._id),r=player.r||25,last=poses.length-1,samples=[poses[last],poses[last>>1]];
    const probe=q=>({x:q.x??player.x,y:q.y??player.y,r,sw_angle:q.sw_angle,sw_r:q.sw_r,sw_w:q.sw_w,sw_h:q.sw_h});
    const weaponSamples=[weapons[last],weapons[last>>1]];
    const grow=(v.reach-1)*(poses[last].sw_h||0),wide=q=>({x:q.x,y:q.y,r:(q.r||0)+grow});
    const done=()=>{sk.eraseAt=now+v.intervalMs;sk.erase=(sk.erase||[]).filter(t=>t>now).concat(now+v.durationMs).slice(-v.max);};
    for (const s of this.projectiles) {
      if (s.owner!=='enemy'||s.until<=now||s.unblockable) continue;
      const blade=shotBladePose(s);
      if (!weaponSamples.some(q=>playerWeaponHitsShot(q,blade?s:Object.assign({},s,wide(s)),blade))) continue;
      this.clearShot(s,id,now);
      this.reward(id).hits.push({id:s.id,x:s.x,y:s.y,damage:0,deflect:true});
      {const mod=modifiers(player.augments);if (mod.own.bladeCloneBug||mod.own.shotAbsorbBlade) this.shotCut(state,mod);}
      return done();
    }
    for (const e of this.enemies) {
      if (e.hp<=0||(e.type!=='egg'&&e.type!=='stake')||!weaponSamples.some(q=>playerWeaponTouches(q,wide(e)))) continue;
      this.damageEnemy(e,e.hp,id,{critRolled:true,flags:{aug:'eraserSword'}},now);
      return done();
    }
    for (const h of this.hazards) {
      if (h.marker||!(h.damage>0)||h.until<=now) continue;
      const hit=samples.some(q=>{
        const p=probe(q),reach=r+q.sw_r,dx=-Math.sin(q.sw_angle),dy=-Math.cos(q.sw_angle);
        return [-.5,0,.5].some(k=>this.hazardTouches(h,p.x+dx*(reach+q.sw_h*k),p.y+dy*(reach+q.sw_h*k),q.sw_w/2+grow,now));
      });
      if (!hit) continue;
      this.hazards=this.hazards.filter(x=>x!==h);
      return done();
    }
  }
  // 반사 신경 1000%: a shot cut by the sword splits into fast shots that fly back at its shooter.
  reflexShot(s,id,base,now,mod) {
    const v=V.reflexSplit,from=this.byId(s.sourceId)||this.enemies.filter(e=>e.hp>0)
      .sort((a,b)=>Math.hypot(a.x-s.x,a.y-s.y)-Math.hypot(b.x-s.x,b.y-s.y))[0];
    this.reward(id).hits.push({id:s.id,x:s.x,y:s.y,damage:0,deflect:true});
    this.clearShot(s,id,now);
    const a=from?Math.atan2(from.y-s.y,from.x-s.x):Math.atan2(-(s.vy||0),-(s.vx||0));
    for (let i=0;i<v.count;i++) {
      const t=a+(i-(v.count-1)/2)*v.spread;
      this.projectiles.push({id:`s-${++this.sequence}`,owner:'player',sourceId:id,kind:'guardianOrb',x:s.x,y:s.y,vx:Math.cos(t)*v.speed,vy:Math.sin(t)*v.speed,r:10,
        damage:Math.max(1,Math.round(base*v.power)),until:now+v.flightMs,aug:'reflexSplit',crit:!!mod?.own.deadlyReflect});
    }
  }
  // 핵폭발 연쇄: a kill blows up; a blast that kills sets off a bigger one, a few times over.
  nuke(e,credit,killer,mod,depth,boost,now) {
    const v=V.nukeChain;
    if (depth>v.chains) return;
    const demo=mod.synergy?.demolitionist||0,dScale=demo>=2?mod.explosionDamageScale:1,rScale=demo>=2?mod.explosionRadiusScale:1;
    const k=v.scale**depth,radius=v.radius*k*rScale,amount=Math.round(stats(killer.lv||1,killer.augments,killer.difficulty,killer.mode==='pvp').damage*mod.damageScale*v.power*k*boost*dScale),r=this.reward(credit);
    if (r) r.hits.push({id:`${e.id}-nuke`,x:e.x,y:e.y,damage:0,burst:'corpseBlast',r:radius});
    for (const other of [...this.enemies]) if (other!==e&&other.hp>0&&Math.hypot(other.x-e.x,other.y-e.y)<radius+other.r) {
      this.damageEnemy(other,amount,credit,{critRolled:true,flags:{shock:true,aug:'nuke',nuke:depth}},now);
      if (demo>=4&&other.hp>0) this.applyDemoHit(other,{owner:credit},mod,now);
    }
    if (demo>=6) this.onDemoExplosion(credit,killer,mod,this.sk(this.combatState(credit,killer.lv||1)),{x:e.x,y:e.y},Math.round(radius),v.power*k*boost*dScale,now,depth>0?{demoEcho:true}:null);
  }
  queueEcho(e,amount,credit,now) {
    const v=V.painEcho,list=this.echoes||(this.echoes=[]);
    if (!credit||!(amount>0)||list.length+v.echoes>v.max) return;
    const part=Math.max(1,Math.round(amount*v.share));
    for (let i=1;i<=v.echoes;i++) list.push({at:now+i*v.delayMs,id:e.id,amount:part,credit});
  }
  echoTick(now) {
    const list=this.echoes;
    if (!list||!list.length) return;
    const due=list.filter(x=>now>=x.at);
    this.echoes=list.filter(x=>now<x.at);
    for (const x of due) {const e=this.byId(x.id);if (e) this.damageEnemy(e,x.amount,x.credit,{critRolled:true,flags:{aug:'painEcho'}},now);}
  }
  // 보스 원펀맨: the first hit on a boss spends every stack at once.
  bossPunchHit(e,credit,attacker,now) {
    const state=credit&&attacker&&this.attackState.get(credit);
    if (!state) return;
    const marks=e.punched||(e.punched={});
    if (marks[credit]) return;
    marks[credit]=true;
    const sk=this.sk(state),stacks=sk.punch||0;
    if (stacks<=0) return;
    sk.punch=0;
    const mod=modifiers(attacker.augments);
    this.damageEnemy(e,Math.max(1,Math.round(this.skillBase(attacker,mod,sk,now)*V.bossPunch.power*stacks)),credit,{critRolled:true,flags:{aug:'bossPunch',shock:true}},now);
  }
  swordCritBonus(e,state,mod,now) {
    const execute=mod.own.critExecute&&e.hp<=e.hpmax*V.critExecute.hpBelow?V.critExecute.chance:0;
    const rhythm=mod.own.critRhythmCross&&now<(state.sk?.crossCritUntil||0)?V.critRhythmCross.critChance:0;
    return execute+rhythm;
  }
  critMultiplier(e,state,mod,chance,now,bladeBonus=0) {
    const focus=mod.synergy?.crit>=4&&now<(state?.sk?.critFocusUntil||0)?(mod.synergy.crit>=9?1.8:1.3):1;
    const exhaust=mod.own.exhaustCritPunish&&e.exhaustUntil>now?V.exhaustCritPunish.critDamage:0;
    const veil=mod.own.veilCritEdge&&now<(state?.sk?.veilUntil||0)?V.veilCritEdge.critDamage:0;
    const excess=Math.max(0,chance-1)*(.5+(mod.own.overCrit?V.overCrit.damage:0));
    return (mod.critDamage+exhaust+veil+excess+bladeBonus)*focus;
  }
  applySwordCritStatus(e,player,state,mod,now,sword) {
    if (mod.own.exhaustCritPunish&&e.exhaustUntil>now&&e.exhaustExtendedCastId!==(e.exhaustCastId||0)) {
      e.exhaustExtendedCastId=e.exhaustCastId||0;
      e.exhaustUntil+=V.exhaustCritPunish.extendMs;
    }
    const sk=state.sk;
    if (sword&&mod.own.veilCritEdge&&sk?.veilUntil>now&&this.icd(sk,'veilCritEdge',V.veilCritEdge.icdMs,now)) {
      const restored=sk.veilCritRestore||0;
      if (restored<V.veilCritEdge.maxRestore) {
        const addPct=Math.min(V.veilCritEdge.shieldRestore,V.veilCritEdge.maxRestore-restored);
        sk.veilCritRestore=restored+addPct;
        sk.shieldAdd=(sk.shieldAdd||0)+addPct*(player.hpmax||100);
      }
    }
  }
  swordCritEffects(id,player,state,mod,e,now,superMult) {
    if (mod.own.critRhythmCross) this.batch24CritRhythm(state,now);
    if (mod.own.bleedingEdge&&e.hp>0) this.bleed(e,id,Math.round(stats(player.lv,player.augments,player.difficulty,player.mode==='pvp').damage*V.bleedingEdge.power),now,V.bleedingEdge.durationMs);
    if (mod.own.critHarvest) this.sk(state).refunds.push({longest:true,ms:V.critHarvest.refundMs*superMult});
  }
  battleRhythmHit(id,player,state,mod,now) {
    if (!mod.own.battleRhythm) return;
    const v=V.battleRhythm,hits=(state.battleRhythmHits||[]).filter(at=>now-at<=v.windowMs);
    hits.push(now);
    if (hits.length>=v.hits) {
      if (!(state.battleRhythmUntil>now)) this.reward(id).hits.push({id:`rhythm-${++this.sequence}`,x:player.x,y:player.y,damage:0,burst:'battleRhythm'});
      state.battleRhythmUntil=now+v.durationMs;
      hits.length=0;
    }
    state.battleRhythmHits=hits;
  }
  igniteSwordHit(e,id,state,mod,base,now) {
    if (!(e.hp>0)) return;
    if (mod.own.xF04&&e.igniteBy===id&&e.burnUntil>now) {
      e.reigniteHits=(e.reigniteHits||0)+1;
      if (e.reigniteHits>=V.xF04.hits) {
        e.reigniteHits=0;
        if (this.damageEnemy(e,Math.round(base*V.xF04.power),id,{flags:{aug:'reignite'}},now)>0) {
          this.zones.push({id:`z-${++this.sequence}`,owner:id,skill:'reignite',look:'reignite',shape:'circle',
            x:e.x,y:e.y,r:e.r,born:now,armAt:now,nextAt:now,ticksLeft:0,until:now+240,fx:true});
        }
      }
    }
    if (now<state.igniteUntil&&e.hp>0) {
      const trackIgnite=mod.own.igniteSpread||mod.own.xF04||mod.own.igniteBurst||mod.own.igniteLongFlame;
      this.burn(e,id,Math.round(base*spellDefs.ignite.burnPower),now,spellDefs.ignite.burnMs,false,trackIgnite?V.igniteSpread.intervalMs:0);
    }
    if (mod.own.igniteSolarBlade&&e.hp>0) {
      this.burn(e,id,Math.max(1,Math.round(base*0.3*(now<(state.igniteUntil||0)?V.igniteSolarBlade.burnMult:V.igniteSolarBlade.passiveBurnScale))),now,3000);
    }
  }
  lightningHit(id,state,mod,e,at,base,now) {
    if (!mod.lightning||this.random()>=mod.lightningChance) return;
    const targets=this.enemies.filter(o=>o!==e&&o.hp>0&&Math.hypot(o.x-at.x,o.y-at.y)<V.lightning.radius)
      .sort((a,b)=>Math.hypot(a.x-at.x,a.y-at.y)-Math.hypot(b.x-at.x,b.y-at.y)).slice(0,V.lightning.targets);
    let chainHits=0;
    for (const o of targets) {
      const hit=this.damageEnemy(o,Math.max(1,Math.round(base*V.lightning.power)),id,{flags:{lightning:true,fromX:at.x,fromY:at.y}},now);
      if (hit>0) chainHits++;
    }
    if (mod.own.thunderLedger&&chainHits) this.stormMathHit(state,mod,id,at,base,now,chainHits);
  }
  // Follow-ups of a critical sword hit (critHeal/critChain/critShock/critBurst).
  critEffects(id,player,state,mod,e,at,damage,base,nx,ny,now,superMult=1) {
    const own=mod.own;
    if (own.eraOfCross) this.batch30Cross(id,player,state,mod,at,now);
    if (own.critHeal && e.hp<=0) {
      state.critHeal=(state.critHeal||0)+Math.round((player.hpmax||100)*V.critHeal.heal*superMult);
    }
    if (own.critShock && e.hp>0 && !(TYPES[e.type].fixed||e.fixed) && now>=(e.critShockCdUntil||0)) {
      e.critShockCdUntil=now+V.critShock.cooldownMs;
      const invMass=1/Math.max(.5,e.mass||TYPES[e.type].mass||1);
      const domTier=mod.synergy?.dominator||0,domCtrl=domTier>=2?(mod.controlScale||1):1;
      const stunMs=Math.round(V.critShock.stunMs*domCtrl*superMult);
      e.pushVx=(e.pushVx||0)+nx*V.critShock.push*domCtrl*invMass*superMult;e.pushVy=(e.pushVy||0)+ny*V.critShock.push*domCtrl*invMass*superMult;
      e.staggerUntil=Math.max(e.staggerUntil||0,now+V.critShock.staggerMs*superMult);e.stunUntil=Math.max(e.stunUntil||0,now+stunMs);
      if (domTier>=4) e.dominatedUntil=Math.max(e.dominatedUntil||0,now+stunMs+1500);
    }
    if (own.critChain) {
      const nexts=this.enemies.filter(o=>o!==e&&o.hp>0&&Math.hypot(o.x-at.x,o.y-at.y)<V.critChain.radius+o.r)
        .sort((a,b)=>Math.hypot(a.x-at.x,a.y-at.y)-Math.hypot(b.x-at.x,b.y-at.y)).slice(0,V.critChain.targets);
      for (const next of nexts) this.damageEnemy(next,Math.max(1,Math.round(damage*V.critChain.power*superMult)),id,{flags:{lightning:true,aug:'critChain',fromX:at.x,fromY:at.y}},now);
    }
    if (own.critBurst && now>=(state.critBurstAt||0)) {
      state.critBurstAt=now+V.critBurst.intervalMs;
      const demo=mod.synergy?.demolitionist||0,dScale=demo>=2?mod.explosionDamageScale:1,rScale=demo>=2?mod.explosionRadiusScale:1;
      const rad=Math.round(V.critBurst.radius*rScale);
      this.reward(id).hits.push({id:`${e.id}-crit`,x:at.x,y:at.y,damage:0,burst:'crit'});
      for (const o of [...this.enemies]) if (o!==e&&o.hp>0&&Math.hypot(o.x-at.x,o.y-at.y)<rad+o.r) {
        this.damageEnemy(o,Math.max(1,Math.round(base*V.critBurst.power*dScale*superMult)),id,{flags:{shock:true,aug:'critBurst'}},now);
        if (demo>=4&&o.hp>0) this.applyDemoHit(o,{owner:id},mod,now);
      }
      if (demo>=6) this.onDemoExplosion(id,player,mod,this.sk(state),at,rad,V.critBurst.power*dScale*superMult,now,null);
    }
  }
  breathe(id,player,state,mod,now) {
    const cap=hpCap(player.hpmax||100,player.augments);
    if ((player.hp||0)>=cap) {state.regenAt=0;return 0;}
    if (!state.regenAt) {state.regenAt=now;return 0;}
    const seconds=Math.floor((now-state.regenAt)/1000);
    if (seconds<1) return 0;
    state.regenAt+=seconds*1000;
    const rate=(mod.breather?V.breather.regen:.01)+(mod.own.tidy?V.tidy.regen:0);
    return Math.round((player.hpmax||100)*rate*Math.min(seconds,5));
  }
  // `combo` is only ever set by the server (돌격 강하), never by a client packet.
  burst(player,state,mod,base,burst,now,combo=null) {
    if (burst&&burst.kind==='harvestBlast') {
      if (Number.isFinite(burst.x)&&Number.isFinite(burst.y)) this.batch33Harvest(player,mod,burst,now);
      return;
    }
    const spec=BURSTS[burst&&burst.kind];
    if (!spec || !Number.isFinite(burst.x) || !Number.isFinite(burst.y)) return;
    const source=burst.source;
    let castState=state,origin=player,scale=1;
    if (source!==undefined) {
      if (!/^turret-\d+$/.test(source) || !kitFor(player).includes('turret') || !mod.own.turretCommand || !['slam','aftershock'].includes(burst.kind)) return;
      const poses=bladePoses(player).get(source);
      if (!poses || !poses.length) return;
      origin=poses[poses.length-1];scale=TURRET_DAMAGE*V.turretCommand.skillPower;
      state.turretBursts=state.turretBursts||new Map();
      if (!state.turretBursts.has(source)) state.turretBursts.set(source,{burstAt:{}});
      castState=state.turretBursts.get(source);
    }
    if (burst.kind!=='aftershock' && Math.hypot(burst.x-origin.x,burst.y-origin.y)>(source?1:400)) return;
    castState.aftershocks=(castState.aftershocks||[]).filter(shock=>now<shock.expires);
    const sk=this.sk(state);
    cooldownSync.applyServerRefunds(state,sk,player,mod,now,rules,V);
    if (burst.kind==='slam'&&combo) {
      scale*=combo.scale;
    } else if (burst.kind==='slam') {
      if (!kitFor(player).includes('slam')) return;
      if (!this.noCooldown&&now<(castState.burstAt.slam||0)) {
        if (source===undefined) cooldownSync.rejectCast(state,sk,player,mod,'slam','burstCooldown',Math.max(0,(castState.burstAt.slam||0)-now),now,undefined,rules,V);
        return;
      }
      const specialistCut=mod.originSpecialistSkill==='slam'?V.originSpecialist.cooldownCut:0;
      const baseCd=SKILLS.find(s=>s.id==='slam').cooldown;
      castState.burstAt.slam=now+cooldownSync.computeCooldownGap({baseCd,skillCdMult:mod.slamCooldown,isQ:true,mod,sk,player,now,rules,V,hasRefund:false,charged:false,specialistCut});
    }
    if (burst.kind==='slam') {
      if (mod.aftershock) for (const delay of [V.aftershock.firstMs,V.aftershock.secondMs]) {
        castState.aftershocks.push({x:burst.x,y:burst.y,readyAt:now+delay-150,expires:now+delay+600});
      }
    } else if (burst.kind==='aftershock') {
      const index=castState.aftershocks.findIndex(shock=>now>=shock.readyAt&&shock.x===burst.x&&shock.y===burst.y);
      if (index<0) return;
      castState.aftershocks.splice(index,1);
    } else if (!mod[burst.kind]) return;
    if (burst.kind==='blinkStrike') {
      if (!this.noCooldown&&now<(state.burstAt.blinkStrike||0)) {
        cooldownSync.rejectCast(state,sk,player,mod,'blink','burstCooldown',Math.max(0,(state.burstAt.blinkStrike||0)-now),now,undefined,rules,V);
        return;
      }
      const baseCd=SPELLS.find(s=>s.id==='blink').cooldown;
      const hasBlinkRefund=!!mod.own.dashRefund;
      state.burstAt.blinkStrike=now+cooldownSync.computeCooldownGap({baseCd,skillCdMult:mod.blinkCooldown,isQ:false,mod,sk,player,now,rules,V,hasRefund:hasBlinkRefund,charged:false,specialistCut:0});
    }
    const follow=burst.kind==='aftershock'&&source===undefined&&mod.own.followingAftershock;
    if (follow) burst={...burst,x:player.x,y:player.y};
    const id=String(player._id),isSlam=burst.kind==='slam',charged=isSlam&&burst.charged===true&&mod.own.chargedSlam;
    if(mod.originSpecialistSkill==='slam'&&(isSlam||burst.kind==='aftershock')) scale*=V.originSpecialist.damage;
    const viewTime=isSlam&&!combo&&Number.isFinite(burst.vt)
      ?Math.min(now,Math.max(now-REWIND_MS,burst.vt)):null;
    const demo=mod.synergy?.demolitionist||0,dScale=demo>=2?mod.explosionDamageScale:1,rScale=demo>=2?mod.explosionRadiusScale:1;
    const radius=spec.radius*(charged?V.chargedSlam.radiusScale:1)*(isSlam&&mod.own.wideSlam?1+V.wideSlam.radius:1);
    const reach=demo>=2?Math.round(radius*rScale):radius,power=(follow?V.followingAftershock.power:spec.power)*(charged?V.chargedSlam.damageScale:1)*dScale;
    let hits=0;
    const centerRadius=isSlam&&mod.own.xR03?V.xR03.centerRadius*reach/spec.radius:0;
    if (centerRadius>0) {
      this.addRenderZone('slam','slamCenter',burst,now,350,{owner:id,look:'slamCenter',r:centerRadius});
    }
    this.reward(id).hits.push({id:burst.kind,x:burst.x,y:burst.y,r:reach,damage:0,burst:burst.kind,centerRadius});
    for (const e of [...this.enemies]) {
      if (!(e.hp>0)) continue;
      if (isSlam&&(e.spawnUntil>(viewTime??now)||e.invulnUntil>now)) continue;
      const at=viewTime===null?e:(this.seenPose(e,viewTime)||e);
      const hitDistance=Math.hypot(at.x-burst.x,at.y-burst.y);
      if (hitDistance>=reach+at.r) continue;
      const dx=e.x-burst.x,dy=e.y-burst.y,distance=Math.hypot(dx,dy);
      hits++;
      const center=centerRadius>0&&hitDistance<centerRadius+at.r?V.xR03.centerPower:1;
      const slamHit=isSlam?this.batch24SlamHit(e,hitDistance,reach,mod,now):{mult:1,pull:false};
      this.damageEnemy(e,Math.round(base*power*scale*center*slamHit.mult),id,{flags:{shock:true}},now);
      if(isSlam&&e.hp>0)this.applyStatus(e,{slow:[spec.slow,spec.slowMs]},now,id,base);
      if (isSlam&&mod.own.slamLaunch&&e.hp>0&&e.tier!=='boss'&&!e.part&&!(TYPES[e.type].fixed||e.fixed)&&!e.launch) {this.batch31Launch(e,id,now);continue;}
      if (demo>=4&&e.hp>0) this.applyDemoHit(e,{owner:id},mod,now);
      if (slamHit.pull&&e.hp>0&&!(TYPES[e.type].fixed||e.fixed)) this.batch24Pull(e,dx,dy,distance,now,mod);
      else if (spec.push && e.hp>0 && !(TYPES[e.type].fixed||e.fixed)) {
        if (isSlam&&e.tier!=='boss'&&!e.part&&DASH_PHASES.has(e.phase)) this.cancelDash(e,now);
        const n=distance||1,invM=1/Math.max(.5,e.mass||TYPES[e.type].mass||1);
        const domTier=mod.synergy?.dominator||0,domCtrl=domTier>=2?(mod.controlScale||1):1;
        const aim=isSlam&&distance===0?(this.sk(state).slamAim||{x:0,y:-1}):{x:dx/n,y:dy/n};
        const force=spec.push*domCtrl*invM;
        e.pushVx=(e.pushVx||0)+aim.x*force;e.pushVy=(e.pushVy||0)+aim.y*force;
        e.staggerUntil=Math.max(e.staggerUntil||0,now+300);
        if (domTier>=4) e.dominatedUntil=Math.max(e.dominatedUntil||0,now+1800);
      }
    }
    if (isSlam) this.batch24Rebound(state,player,mod,burst,hits,now);
    if (isSlam&&!combo&&source===undefined&&mod.own.slamEcho&&hits>0) {
      const pct=Math.min(V.slamEcho.max,hits*V.slamEcho.perHit);
      this.sk(state).refunds.push({id:'slam',pct});
    }
    if (isSlam&&source===undefined) this.batch24SlamLand(player,id,state,mod,burst,reach,now);
    if (demo>=6) this.onDemoExplosion(id,player,mod,this.sk(state),{x:burst.x,y:burst.y},reach,power*scale,now,burst.kind==='aftershock'?{demoEcho:true}:null);
  }
  snapshot(now=this.lastTime??0) {return this.enemies.map(e => {
    const row={};
    // false/null read the same as missing on the client, so they are not sent.
    for (const k in e) if (!SERVER_ONLY.has(k)&&e[k]!==false&&e[k]!=null) row[k]=wire(e[k]);
    if(!(e.spawnUntil>now)){delete row.spawnAt;delete row.spawnUntil;}
    if (e.type==='spitter'&&spitterCharged(e)) row.charged=true;
    if (e.variant==='shield'||e.secondVariant==='shield') row.shieldAngle=wire(e.shieldAngle??e.facing??0);
    // The charger's endpoint draws the windup arrow and the lane during the dash.
    if (e.phase!=='windup'&&e.phase!=='charge') {delete row.chargeEndX;delete row.chargeEndY;}
    if (e.type==='spinner') {const b=spinnerBlade(e);row.spinBlade=[b.sw_r,b.sw_w,b.sw_h];}
    if(e.type==='lancer'){
      row.spearReach=bestiary.THEME_TUNING.lancer.heldLength*attackRange(e);
      if(e.phase==='recover'&&e.unarmed)row.spearReadyAt=e.phaseUntil;
    }
    if(e.seal&&e.seal.until>now){
      row.sealLeft=e.seal.until-now;
      if(e.seal.born!=null)row.sealAt=e.seal.born;
    }
    if(e.chargeUntil>now)row.electrifiedUntil=e.chargeUntil;
    if(e.bodyActionAt!=null&&now-e.bodyActionAt>550)delete row.bodyActionAt;
    if(!(e.bodyWindupUntil>now))delete row.bodyWindupUntil;
    if(!(e.execMarkUntil>now))delete row.execMarkUntil;
    if(e.preyBy)row.prey=1;
    delete row.seal;
    if (row.armor===1) delete row.armor;
    if (row.angularVelocity===2.7) delete row.angularVelocity;
    if(e.spawnReadyAt>now)row.angularVelocity=0;
    else delete row.spawnReadyAt;
    if (row.aimX===0&&row.aimY===0) {delete row.aimX;delete row.aimY;}
    if (row.tier==='normal') delete row.tier;
    if ((e.type==='splitter'||e.type==='mite')&&e.nextHop) {
      const interval=e.type==='splitter'?SPLITTER_HOP_MS:MITE_HOP_MS;
      row.hopProgress=wire(Math.max(0,Math.min(1,(now-e.nextHop+interval)/Math.min(420,interval))));
    }
    // Leech and storm chick hop every 400ms while circling; the client squashes and lifts them on it.
    if ((e.type==='leech'||e.type==='chick')&&e.nextHop&&(e.phase==='hunt'||e.phase==='recover'))
      row.hopProgress=wire(Math.max(0,Math.min(1,(now-e.nextHop+400)/400)));
    if (now<(e.exhaustUntil||0)) row.exhausted=true;
    if (now<(e.commandMarkUntil||0)) row.commandMarked=true;
    const remaining=until=>Math.max(0,Math.round(until-now));
    if (e.infightUntil>now&&!e.tier) row.infightingLeft=remaining(e.infightUntil);
    if (e.type==='herald'&&e.arriveAt&&e.phase!=='signal') row.hopProgress=wire((now/300)%1);
    if (e.splitChild) {
      row.splitChild=1;row.splitKickAngle=Math.atan2(e.pushVy||0,e.pushVx||1);
      if (e.invulnUntil>now) row.splitInvulnLeft=remaining(e.invulnUntil);
    }
    if (e.type==='bladedancer'&&e.bladeDanceUntil>now) {
      row.bladeDanceLeft=remaining(e.bladeDanceUntil);
      row.bladeDanceAge=Math.max(0,Math.round(now-e.bladeDanceAt));
    }
    if (e.magUntil>now) row.magnetizedLeft=remaining(e.magUntil);
    if (e.guardBrokenUntil>now) row.guardBrokenLeft=remaining(e.guardBrokenUntil);
    if (e.bossStaggerUntil>now) row.bossStaggerLeft=remaining(e.bossStaggerUntil);
    if (e.pinUntil>now) row.pinLeft=remaining(e.pinUntil);
    if (e.reverseStunUntil>now) row.reverseStunLeft=remaining(e.reverseStunUntil);
    if (e.superconductContactUntil>now) row.superconductContactLeft=remaining(e.superconductContactUntil);
    if (e.snowman&&e.snowman.until>now) row.snowmanLeft=remaining(e.snowman.until);
    delete row.hiddenUntil;delete row.riftAt;delete row.riftDoneAt;delete row.variantUntil;delete row.riftWarnMs;
    if (e.hiddenUntil>now) row.hiddenLeft=remaining(e.hiddenUntil);
    if (e.riftTo) {row.riftLeft=remaining(e.riftAt);row.riftWarnMs=e.riftWarnMs;}
    else {
      const riftNextAt=e.variant==='rift'?e.variantNextAt:e.secondVariant==='rift'?e.secondVariantNextAt:0;
      if (riftNextAt>now) row.riftBuild=Math.max(0,Math.min(1,1-(riftNextAt-now)/2000));
    }
    if (e.riftDoneAt&&now-e.riftDoneAt<450) row.riftAge=Math.round(now-e.riftDoneAt);
    else {delete row.riftFromX;delete row.riftFromY;}
    if (e.variant==='golden') {
      row.goldLeft=remaining(e.variantUntil);
    }
    if ((e.variant==='shield'||e.secondVariant==='shield')&&now<(e.blockFlashUntil||0)) row.blockFlash=true;
    if (e.type==='crab'&&e.sutureEndAt>now) {
      row.sutureLeft=e.sutureEndAt-now;
      row.sutureBreak=wire(Math.min(1,Math.max((e.sutureDamage||0)/Math.max(1,e.hpmax*.04),(e.sutureHits||0)/2)));
    }
    if (e.maskSwapUntil>now) row.maskSwap=wire((e.maskSwapUntil-now)/bestiary.THEME_TUNING.masker.maskSwapFxMs);
    if (e.type==='masker') {
      row.maskRole='core';row.maskLinkId=e.id;
      if (e.maskDashWarnUntil>now) row.maskDashWarnLeft=remaining(e.maskDashWarnUntil);
      if (e.maskDashUntil>now) row.maskDashLeft=remaining(e.maskDashUntil);
      const target=(e.maskDashTargets||[]).find(o=>o.id===e.id);
      if (target) {row.maskDashToX=wire(target.x);row.maskDashToY=wire(target.y);}
    }
    if (e.type==='decoy'&&e.maskDecoy) {
      row.maskRole='decoy';row.maskLinkId=e.parentId;
      const parent=this.byId(e.parentId);
      if (e.maskMissUntil>now) row.maskMissLeft=remaining(e.maskMissUntil);
      if (parent&&parent.maskDashWarnUntil>now) row.maskDashWarnLeft=remaining(parent.maskDashWarnUntil);
      if (parent&&parent.maskDashUntil>now) row.maskDashLeft=remaining(parent.maskDashUntil);
      const target=parent&&(parent.maskDashTargets||[]).find(o=>o.id===e.id);
      if (target) {row.maskDashToX=wire(target.x);row.maskDashToY=wire(target.y);}
    }
    const debuffs={};
    const active=(kind,...untils)=>{
      const until=Math.max(0,...untils.map(t=>t||0));
      if (until>now) debuffs[kind]=until;
    };
    active('stun',e.stunUntil,e.reverseStunUntil,e.phase==='stunned'?e.phaseUntil:0);
    active('stagger',e.staggerUntil);
    active('confusion',e.confuseUntil);
    active('fear',e.fearUntil);
    active('root',e.rootedUntil);
    active('frozen',e.frozenUntil,e.iceRootUntil);
    active('slow',e.skSlow<1?e.skSlowUntil:0,e.fieldSlowed?now+150:0,e.overheated?e.burnUntil:0);
    active('exhaust',e.exhaustUntil);
    active('burn',e.burnUntil,e.tamedBurnUntil);
    active('overheat',e.overheated?e.burnUntil:0);
    active('bleed',e.bleedUntil);
    active('vulnerable',e.exposeUntil,e.exposedUntil,e.vulnerableUntil,e.dominatedUntil,e.clashUntil,e.superconductUntil,e.vacuumUntil,e.sweptUntil,e.hookedUntil,e.absZeroUntil,e.riposteMarkUntil,e.execMarkUntil);
    active('shock',e.shockUntil);
    active('shrink',e.shrinkUntil,e.anomalyShrinkUntil);
    active('silence',e.silenceCd);
    active('redirect',e.stolenUntil);
    if (e.burnUntil>now&&e.burnTick>now&&e.burnTick<e.burnUntil) debuffs.dotDamage={burn:e.burnDamage};
    if (e.bleeds&&e.bleeds.length) {
      for (const bleed of e.bleeds) if (bleed.until>now&&bleed.nextTick>now&&bleed.nextTick<bleed.until) {
        debuffs.dotDamage=debuffs.dotDamage||{};debuffs.dotDamage.bleed=(debuffs.dotDamage.bleed||0)+bleed.dmg;
      }
    } else if (e.bleedUntil>now&&(e.bleedTick||0)>now&&(e.bleedTick||0)<e.bleedUntil) {
      debuffs.dotDamage=debuffs.dotDamage||{};debuffs.dotDamage.bleed=(debuffs.dotDamage.bleed||0)+e.bleedDamage;
    }
    if (Object.keys(debuffs).length) row.debuffs=debuffs;
    if(e.embedded?.length){
      const embedded=e.embedded.filter(t=>t>now).length;
      if(embedded)row.embedded=embedded;
    }
    const staggerStarts=[];
    if(e.guardBrokenUntil>now&&Number.isFinite(e.guardBrokenAt))staggerStarts.push(e.guardBrokenAt);
    if(e.bossStaggerUntil>now&&Number.isFinite(e.bossStaggerAt))staggerStarts.push(e.bossStaggerAt);
    if (staggerStarts.length) row.staggerAge=Math.max(0,Math.round(now-Math.max(...staggerStarts)));
    if (e.type==='bomber'&&e.phase==='fuse') {row.fuseLeft=Math.round(Math.max(0,e.phaseUntil-now));row.fuseTotal=BOMB_FUSE_MS;row.blastRadius=bomberRadius(e);}
    if (e.slideUntil>now&&ELEMENTAL_VARIANTS.has(e.slideAttack?.vfx)) row.slideVfx=e.slideAttack.vfx;
    if ((e.type==='shellback'||e.type==='valveKnight')&&now<(e.blockFlashUntil||0)) row.blockFlash=true;
    if (e.type==='flea'&&e.phase==='leap'&&e.phaseUntil>e.leapStart) {
      const t=Math.max(0,Math.min(1,(now-e.leapStart)/(e.phaseUntil-e.leapStart)));
      row.leapArc=wire(Math.sin(t*Math.PI));
      row.leapDir=e.vx<0?-1:1;
    }
    if(e.type==='stormray'&&e.phase==='leapUp'&&e.phaseUntil>e.leapStart){
      const progress=Math.max(0,Math.min(1,(now-e.leapStart)/(e.phaseUntil-e.leapStart)));
      row.leapArc=wire(Math.sin(progress*Math.PI));
    }
    if (e.type==='egg'&&e.hatchAt) {row.hatchLeft=Math.round(Math.max(0,e.hatchAt-now));row.hatchTotal=2200;}
    if (e.type==='lantern'&&e.phase==='closed'&&e.phaseUntil) {row.shieldLeft=Math.round(Math.max(0,e.phaseUntil-now));row.shieldTotal=2200;}
    if ((e.type==='leech'||e.type==='chick')&&e.phase==='lunge') row.lunging=true;
    if (e.type==='swordsaint') {
      if (e.phase==='slamWindup'&&e.phaseUntil>e.slamStart) {
        const t=Math.max(0,Math.min(1,(now-e.slamStart)/(e.phaseUntil-e.slamStart)));
        row.slamArc=wire(Math.sin(t*Math.PI));
      } else if (e.phase==='reverseStrike') row.saintAttackAt=e.phaseUntil-300;
      else if (e.phase==='recover'&&e.pattern===1&&now-e.thrustStart<230) row.saintAttackAt=e.thrustStart;
    }
    if (e.type==='shroom'&&e.tpAt&&now-e.tpAt<450) {
      row.tpFromX=wire(e.tpFromX);row.tpFromY=wire(e.tpFromY);row.tpProgress=wire((now-e.tpAt)/450);
    }
    return row;
  });}
  fieldEventSnapshot(now){
    const event=this.fieldEvent;
    const target=event.kind==='convoy'?this.enemies.find(e=>e.fieldEventId===event.id&&e.hp>0):null;
    return {kind:event.kind,x:wire(target?.x??event.x),y:wire(target?.y??event.y),r:event.r,
      left:Math.max(0,Math.ceil((event.endsAt-now)/1000)),kills:event.kills,goal:event.goal,
      progress:Math.min(1,event.held/8000)};
  }
  state(now) {
    return {enemies:this.snapshot(now),
      projectiles:this.projectiles.map(({id,owner,x,y,vx,vy,r,kind,sourceType,sourceId,slow,sizeScale,red,swattable,spinAngle,turnStart,turnAim,turnMs,vfx,aug})=>({id,owner,...(vfx?{vfx}:{}),...(aug==='recycleShot'?{art:aug}:{}),x:wire(x),y:wire(y),vx:wire(vx*(slow||1)),vy:wire(vy*(slow||1)),r,spinAngle,...(turnStart!=null?{turnAim:Math.round(turnAim*1000)/1000,turnT:Math.round(now-turnStart),turnMs}:{}),...(sizeScale?{sizeScale}:{}),...(red?{red:true}:{}),...(owner==='enemy'&&swattable?{swattable:true}:{}),
        kind:kind||(sourceType==='spitter:shot'?'spit':undefined),...(kind==='sabreWave'&&sourceType?{sourceType}:{}),...(owner==='player'&&sourceId!=null?{by:String(sourceId)}:{})})),
      // Hazard timing is relative (ms from now) so clients need no clock sync.
      hazards:this.hazards.map(h=>compactObj({id:h.id,kind:h.kind,x:h.x,y:h.y,r:h.r,angle:h.angle,length:h.length,width:h.width,spread:h.spread,
        from:h.from,to:h.to,band:h.band,sizeScale:h.sizeScale,gapAngle:h.gapAngle,gapSize:h.gapSize,gapCount:h.gapCount>1?h.gapCount:undefined,showIn:h.showAt>now?Math.round(h.showAt-now):undefined,armIn:Math.round(h.armAt-now),left:Math.round(h.until-now),total:Math.round(h.armAt-h.born),fx:h.fx,vfx:h.vfx,trail:h.trail,
        harmful:h.damage>0||!!h.statusOnly||!!h.telegraph&&!h.rest,rest:h.rest,bar:!!h.bar,arrow:!!h.arrow,sweep:!!h.sweep,sweepReverse:h.sweepReverse||undefined,redSabre:h.redSabre||undefined,bladeArt:h.bladeArt||(h.redSabre?h.sourceType:undefined),bomb:!!h.bomb,flask:h.flask||undefined,growMs:h.growMs||undefined,blast:!!h.blast,fromX:h.fromX,fromY:h.fromY,effect:h.effect,force:h.force,onePush:h.onePush,art:h.art,order:h.order,style:h.style??(h.fire?'fire':h.poison?'poison':h.frost?'frost':h.wind?'wind':h.trap?'trap':h.echo?'echo':h.chain?'chain':h.marker?'marker':null)})),
      blasts:this.blasts.map(({id,x,y,r,kind,art})=>compactObj({id,x,y,r,kind,art})),threat:this.threatPreview(now),
      // Player skill areas, drawn in the owner's colours (timing relative).
      tamedVariants:this.tamedVariantRows(now),
      skillZones:this.zones.filter(z=>!z.hideScarStroke&&(!z.needleFlight||z.travelLeft!==undefined||z.echo)
        &&(z.power>0||z.fx||z.status||z.pull||z.sanctum||z.banner||z.portal||z.crack||(z.look==='concaveMirror'&&z.until>now))).map(z=>{const row=compactObj({id:z.id,owner:z.owner,skill:z.skill,look:zoneLook(z),kind:z.shape,x:z.x,y:z.y,r:z.r,ring:z.ring,angle:z.angle??(z.flight&&z.dirX!=null?Math.atan2(z.dirY,z.dirX):undefined),length:z.len,width:z.w,spread:z.spread,
        age:Math.round(now-z.born),every:z.every,tag:z.tag,ticks:z.look==='gale'?V.reverseGale.ticks:undefined,bladeAngle:z.bladeAngle,spinDirection:z.spinDirection,armIn:Math.round(z.armAt-now),left:Math.round(z.until-now),warn:!!z.warn,support:!!(z.sanctum||z.banner),red:!!z.red,
        mine:!!z.mine,moving:!!(z.flight&&!z.landed),impactAge:z.impactAt!=null?Math.max(0,Math.round(now-z.impactAt)):undefined,umbrella:z.umbrellaUntil>now?1:undefined,outline:z.outline,corpseType:z.corpseType,horizonCut:z.horizonCut,sheath:z.sheath,specialNeedle:z.specialNeedle||undefined,
        iaidoAim:z.iaidoAim&&!z.copy,
        scarSweep:z.scarSweep,scarReverse:z.scarReverse,crossStrokes:z.crossStrokes,crossSwing:z.copy?undefined:z.crossSwing,
        echo:z.echo||null,follow:(z.follow||z.followOwner&&now>=z.armAt)&&!z.drift&&!z.flight?1:undefined,...(z.echo||z.look==='lob'?{castX:z.castX,castY:z.castY}:{})});if(z.echo)row.echoLead=!!z.echoLead;const speed=z.flight&&!z.landed?z.flight.speed:z.drift;if(speed&&z.dirX!=null&&!row.follow){row.vx=wire(z.dirX*speed/1000);row.vy=wire(z.dirY*speed/1000);if(z.flight&&!z.landed)row.moveLeft=Math.round((z.flight.range-z.flight.traveled)/speed*1000);else if(z.travelLeft!==undefined){row.moveLeft=Math.round(z.travelLeft/speed*1000);if(now<z.armAt){delete row.vx;delete row.vy;}}}else if(!row.follow){const m=wireVelocity(z,z.x,z.y,now);if(m){row.vx=wire(m.vx);row.vy=wire(m.vy);}}return row;})
        .concat((this.boulders||[]).map((b,i)=>{const v=V.giantBoulder;return {id:`boulder-${b.id||i}`,owner:b.owner,skill:'giantBoulder',look:'boulderRoll',kind:'circle',tag:'giantBoulder',renderOnly:1,x:wire(b.x),y:wire(b.y),r:v.radius,moving:1,vx:wire(b.dx*v.speed/1000),vy:wire(b.dy*v.speed/1000),age:Math.max(0,Math.round(now-(b.born||now))),left:Math.max(0,Math.round((v.range-b.traveled)/v.speed*1000))};}))
        .concat((this.renderZones||[]).filter(z=>z.until>now).map(z=>compactObj({id:z.id,owner:z.owner,skill:z.skill,look:zoneLook(z),kind:z.kind||'circle',tag:z.tag,renderOnly:1,x:z.x,y:z.y,r:z.r,angle:z.angle,age:Math.max(0,Math.round(now-z.born)),armIn:z.armAt==null?undefined:Math.round(z.armAt-now),left:Math.max(0,Math.round(z.until-now)),variant:z.variant,follow:z.follow?1:undefined})))
        .concat([...this.attackState.entries()].flatMap(([owner,state])=>{
          const sk=state.sk,anchor=sk&&sk.anchor,rows=[];
          if(anchor&&anchor.until>now)rows.push({id:`anchor-${owner}`,owner,skill:'lifeAnchor',look:'lifeAnchor',kind:'circle',x:anchor.x,y:anchor.y,r:24,
            age:Math.max(0,Math.round(now-(anchor.born??now))),armIn:0,left:Math.round(anchor.until-now)});
          const p=this.playerInfo.get(owner);
          if(!p||!(p.hp>0))return rows;
          const mod=modifiers(p.augments),soul=sk&&sk.soul,guard=sk&&sk.mirrorGuard;
          const bound=mod.own.soulBond&&soul&&soul.until>now&&this.byId(soul.id);
          if(bound&&bound.hp>0){
            const dx=bound.x-p.x,dy=bound.y-p.y;
            rows.push({id:`soul-${owner}`,owner,skill:'soulBond',look:'soulBondTether',kind:'line',renderOnly:1,
              x:p.x,y:p.y,angle:Math.atan2(dy,dx),length:Math.hypot(dx,dy),width:24,armIn:0,left:soul.until-now});
          }
          if(mod.own.threadBind&&sk?.thread?.length>1){
            const linked=sk.thread.filter(b=>b.until>now).map(b=>({until:b.until,e:this.byId(b.id)})).filter(b=>b.e?.hp>0);
            const first=linked[0];
            for(let i=1;i<linked.length;i++){
              const next=linked[i],dx=next.e.x-first.e.x,dy=next.e.y-first.e.y;
              rows.push({id:`thread-${owner}-${next.e.id}`,owner,skill:'threadBind',look:'needleBinding',kind:'line',renderOnly:1,
                x:first.e.x,y:first.e.y,angle:Math.atan2(dy,dx),length:Math.hypot(dx,dy),width:20,armIn:0,left:Math.min(first.until,next.until)-now});
            }
          }
          if(mod.own.mirrorGuard&&guard&&guard.n>0)rows.push({id:`mirror-${owner}`,owner,skill:'mirrorGuard',look:'mirrorGuardShards',
            kind:'circle',renderOnly:1,follow:1,x:p.x,y:p.y,r:(p.r||25)+V.mirrorGuard.radius,charges:guard.n,armIn:0,left:250});
          if(mod.tempest&&p.skillState?.fast)rows.push({id:`tempest-${owner}`,owner,skill:'tempest',look:'tempestSuction',
            kind:'circle',renderOnly:1,follow:1,x:p.x,y:p.y,r:300,ring:190,armIn:0,left:250});
          return rows;
        })),
      walls:this.walls.map(w=>{const row=compactObj({id:w.id,owner:w.owner,x:w.x,y:w.y,ox:w.ox,oy:w.oy,off:w.off,emergeMs:w.emergeMs,fullLen:w.fullLen,angle:w.angle,length:w.len,width:w.w,left:Math.round(w.until-now),age:Math.round(now-(w.born??now)),burn:!!w.burn,launched:w.launched,
        citadel:w.citadel&&!w.launched&&w.centerLeader&&w.citadelHex?{x:wire(w.citadelCenter.x),y:wire(w.citadelCenter.y),r:w.citadelRadius}:undefined});const sp=w.launched?V.wallLaunch.speed:w.chase&&now<w.until?w.chase:0;if(sp){const dx=w.launched?w.nx:w.moveDx??w.nx,dy=w.launched?w.ny:w.moveDy??w.ny;row.vx=wire(dx*sp/1000);row.vy=wire(dy*sp/1000);}return row;}),
      decoys:this.decoys.filter(d=>!d.hidden).map(d=>{const row=compactObj({id:d.id,owner:d.owner,x:d.x,y:d.y,r:d.r,left:Math.round(d.until-now),hp:Math.round(d.hp||0),hpmax:d.hpmax,flag:d.flag||undefined,mirror:d.mirror||undefined,scarecrow:d.scarecrow||undefined});const m=wireVelocity(d,d.x,d.y,now);if(m){row.vx=wire(m.vx);row.vy=wire(m.vy);}return row;}),
      orbs:this.orbs.map(o=>compactObj({id:o.id,kind:o.kind,x:o.x,y:o.y,r:o.r,xp:o.xp,age:o.born!=null?Math.max(0,Math.round(now-o.born)):undefined,vac:o.vac||undefined,mystery:o.mystery||undefined,vending:o.vending||undefined,energy:o.energy||undefined,progress:o.kind==='capture'?Math.round(((o.progress||0)/o.holdMs)*100)/100:undefined,holder:o.holderId||undefined,owner:o.owner,prismatic:o.prismatic})),
      fieldEvent:this.fieldEvent?this.fieldEventSnapshot(now):null,
      physics:Object.fromEntries(this.physicsLedger||[]),
      ...(this.bossRing?{bossRing:this.bossArenaSnapshot(now)}:{}),
      ...(this.stageTheme()?{stageTheme:this.stageTheme()}:{})};
  }
}
require('./skillEngine').install(EnemyArena);
require('./batch17').install(EnemyArena);
require('./batch18').install(EnemyArena,SERVER_ONLY);
require('./batch19').install(EnemyArena,SERVER_ONLY);
require('./batch20').install(EnemyArena,SERVER_ONLY);
require('./batch21').install(EnemyArena,SERVER_ONLY);
installVariants(EnemyArena,SERVER_ONLY,{TYPES,clampWorld});
require('./batch22').install(EnemyArena,SERVER_ONLY);
require('./batch23').install(EnemyArena,SERVER_ONLY);
require('./batch24').install(EnemyArena,SERVER_ONLY);
require('./batch25').install(EnemyArena,SERVER_ONLY);
require('./batch26').install(EnemyArena,SERVER_ONLY);
require('./batch27').install(EnemyArena);
require('./batch28').install(EnemyArena);
require('./synergyExtra').install(EnemyArena);
require('./batch29').install(EnemyArena);
require('./batch30').install(EnemyArena,SERVER_ONLY);
require('./batch31').install(EnemyArena,SERVER_ONLY);
require('./batch32').install(EnemyArena,SERVER_ONLY);
require('./batch33').install(EnemyArena,SERVER_ONLY);
require('./batch34').install(EnemyArena,SERVER_ONLY);
require('./batchAnomaly').install(EnemyArena);
// Balance constants the tests compare against, so a retune never breaks them.
const TUNING = {PVP_BOSS_EVERY_MS, REGULAR_DAMAGE, STALKER_MAX_SPEED, BOMB_RADIUS, BOMB_DAMAGE, BOMB_KNOCKBACK, SPIT_DAMAGE, SPIT_CHARGED_DAMAGE, SPIT_SPEED, SPIT_FAST_SPEED, SPIT_AIM_MS, BOSS_RING_R, LEASH_TO, LEASH_SPREAD, LEASH_MIN};
module.exports = {EnemyArena, SERVER_ONLY, swordHits, REWIND_MS, TYPES, threatScale, spawnPlan, BLADE_POWER, TUNING, DASH_PHASES};
