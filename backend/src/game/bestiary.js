// New enemies (ENEMIES.md 01-35). EnemyArena owns the shared systems
// (hazards, parts, damage hooks, spawning); this file owns each type's stats
// and behaviour. Every big attack follows the same contract: an attack is
// announced by a hazard whose shape is drawn from armAt-windup until armAt,
// and only deals damage while armed.
const TAU=Math.PI*2;
const DEG=Math.PI/180;
const worldLimit=require('../../../frontend/src/gameRules').worldLimit;
const {enemyTouchesPlayer,firstCircleHit}=require('../../../frontend/src/arenaGeometry');
const {CLOCKHAND,BLADEDANCER_SWORD_LENGTH,swingEase}=require('../../../frontend/src/enemyWeaponGeometry');
const {ELITE_SPECS,createEliteAI}=require('./bossElites');
const {createLateBossCombat,followLateBossPart,interruptSuture,onLateBossPartKilled}=require('./lateBossCombat');
// Usable half-width of this arena's square, `pad` units inside the wall.
const edgeOf=(A,pad=0)=>worldLimit(A&&A.mode)-pad;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const angleDiff=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
// Server-only clockhand swing state, kept off the enemy object so it never reaches snapshots.
const CLOCK_SWINGS=new WeakMap();

// tier: normal (random spawns), elite/boss (threat-level encounters), part
// (pieces and summons that belong to another enemy: no XP, no kill effects).
// unlock: first PvP threat level at which a normal type joins the spawn pool.
const SPECS={
  // Swordsaint
  lancer:    {r:16,hp:34,speed:55,xp:26,contact:9, unlock:3},
  sickler:   {r:19,hp:32,speed:70,xp:26,contact:8, unlock:4},
  pendulum:  {r:45,hp:36,speed:300,xp:27,contact:10,unlock:3,mass:1.3},
  clockhand: {r:50,hp:50,speed:64,xp:26,contact:9, unlock:4},
  // Forge
  bellows:   {r:40,hp:34,speed:100,xp:27,contact:8, unlock:6},
  roller:    {r:50,hp:40,speed:50,xp:29,contact:9, unlock:7},
  salamander:{r:30,hp:41,speed:55,xp:31,contact:10,unlock:8},
  balloon:   {r:25,hp:56,speed:70,xp:37,contact:6, unlock:9},
  // Rootcrown
  shroom:    {r:40,hp:34,speed:35,xp:26,contact:10,unlock:11},
  seeder:    {r:21,hp:34,speed:45,xp:26,contact:8, unlock:12},
  knotstump: {r:30,hp:40,speed:0,xp:32,contact:9, unlock:13,mass:3,fixed:true},
  brood:     {r:40,hp:50,speed:40,xp:34,contact:10,unlock:14},
  // Gatekeeper
  shellback: {r:26,hp:41,speed:85,xp:31,contact:12,unlock:16,mass:1.6},
  banner:    {r:18,hp:26,speed:65,xp:20,contact:6, unlock:17},
  magnet:    {r:50,hp:64,speed:30,xp:38,contact:14,unlock:18,mass:2.4},
  skeleton:  {r:40,hp:41,speed:68,xp:30,contact:12,unlock:19},
  // Maestro
  bell:      {r:40,hp:44,speed:30,xp:31,contact:10,unlock:21,mass:2},
  masker:    {r:19,hp:46,speed:60,xp:32,contact:10,unlock:22},
  herald:    {r:25,hp:32,speed:60,xp:28,contact:6, unlock:23},
  lantern:   {r:40,hp:32,speed:95,xp:25,contact:8, unlock:24},
  // Stormray
  flea:      {r:16,hp:24,speed:80,xp:19,contact:8, unlock:26,mass:.7},
  hound:     {r:19,hp:32,speed:185,xp:24,contact:11,unlock:27},
  galewing:  {r:30,hp:34,speed:70,xp:28,contact:8, unlock:28},
  // Crab
  sculptor:  {r:40,hp:47,speed:40,xp:34,contact:8, unlock:31},
  snail:     {r:22,hp:48,speed:32,xp:32,contact:9, unlock:32,mass:1.6},
  mender:    {r:19,hp:26,speed:78,xp:25,contact:6, unlock:33},
  // Centipede
  shotbug:   {r:20,hp:34,speed:60,xp:27,contact:8, unlock:36},
  railCrawler: {r:30,hp:52,speed:92,xp:29,contact:9,unlock:37,mass:1.2},
  leech:     {r:20,hp:18,speed:95,xp:0, contact:10,unlock:Infinity,mass:.6},
  chick:     {r:14,hp:16,speed:110,xp:0,contact:9,unlock:Infinity,mass:.5},
  gemThief:  {r:24,hp:48,speed:145,xp:14,contact:6,unlock:4},
  // Elites arrive in packs of 2-3 (THEME_ELITES), so each is about 60% of the old solo elite.
  warden:    {r:34,hp:180,speed:68,xp:45,contact:16,tier:'elite',mass:3},
  duelist:   {r:32,hp:360,speed:60,xp:48,contact:12,tier:'elite'},
  alchemist: {r:24,hp:110,speed:45,xp:45,contact:10,tier:'elite'},
  bladedancer:{r:50,hp:330,speed:70,xp:45,contact:10,tier:'elite'},
  smith:     {r:40,hp:140,speed:50,xp:45,contact:12,tier:'elite',mass:2},
  scrapper:  {r:40,hp:135,speed:56,xp:45,contact:10,tier:'elite'},
  gardener:  {r:30,hp:100,speed:45,xp:42,contact:8, tier:'elite'},
  bogroot:   {r:32,hp:160,speed:32,xp:48,contact:14,tier:'elite',mass:3},
  clockJudge:{r:70,hp:375,speed:54,xp:48,contact:12,tier:'elite',mass:2.6},
  valveKnight:{r:32,hp:150,speed:52,xp:48,contact:14,tier:'elite',mass:2.8},
  scrapCaptain:{r:50,hp:155,speed:48,xp:46,contact:12,tier:'elite',mass:2.4},
  vanguard:  {r:44,hp:210,speed:62,xp:75,contact:13,tier:'elite',miniboss:true,mass:3.2},
  ...ELITE_SPECS,
  gatekeeper:{r:32,hp:300,speed:74,xp:165,contact:14,tier:'boss',mass:2.5},
  swordsaint:{r:60,hp:560,speed:42,xp:155,contact:18,tier:'boss',mass:6},
  rootcrown: {r:44,hp:520,speed:0, xp:165,contact:16,tier:'boss',mass:60,fixed:true},
  forge:     {r:80,hp:644,speed:46,xp:155,contact:18,tier:'boss',mass:6},
  stormray:  {r:60,hp:550,speed:70,xp:160,contact:14,tier:'boss',mass:5},
  maestro:   {r:36,hp:550,speed:45,xp:160,contact:14,tier:'boss',mass:5},
  crab:      {r:60,hp:590,speed:30,xp:165,contact:18,tier:'boss',mass:8},
  centipede: {r:28,hp:650,speed:115,xp:165,contact:16,tier:'boss',mass:6},
  egg:       {r:12,hp:66,speed:0,xp:0,contact:0,tier:'part',mass:60,fixed:true},
  pillar:    {r:26,hp:25,speed:0,xp:0,contact:0,tier:'part',mass:60,fixed:true,blocksShots:true},
  balloonPart:{r:15,hp:1,speed:0,xp:0,contact:0,tier:'part',passThrough:true},
  decoy:     {r:19,hp:1, speed:60,xp:0,contact:0,tier:'part'},
  stake:     {r:14,hp:240,speed:0,xp:0,contact:0,tier:'part',mass:60,fixed:true},
  knot:      {r:34,hp:60,speed:0,xp:0,contact:0,tier:'part',mass:60,fixed:true},
  sapling:   {r:18,hp:30,speed:0,xp:0,contact:0,tier:'part',mass:60,fixed:true},
  rootlet:   {r:24,hp:14,speed:0,xp:0,contact:0,tier:'part',mass:60,fixed:true},
  resobell:  {r:16,hp:30,speed:0,xp:0,contact:0,tier:'part',mass:60,fixed:true},
  cannon:    {r:22,hp:70,speed:0,xp:0,contact:0,tier:'part',passThrough:true},
  debris:    {r:28,hp:45,speed:0,xp:0,contact:0,tier:'part',mass:60,fixed:true,blocksShots:true},
  drum:      {r:18,hp:1, speed:0,xp:0,contact:0,tier:'part',passThrough:true},
  segment:   {r:30,hp:1, speed:0,xp:0,contact:14,tier:'part',passThrough:true,sharesHp:true},
  bannerFlag:{r:16,hp:60,speed:0,xp:0,contact:0, tier:'part',mass:60,fixed:true},
  sabreBlade:{r:18,hp:35,speed:0,xp:0,contact:0,tier:'part',mass:60,fixed:true},
  marshalGate:{r:42,hp:80,speed:0,xp:0,contact:0,tier:'part',mass:60,fixed:true,blocksShots:true},
  rubbleWall:{r:36,hp:45,speed:0,xp:0,contact:0,tier:'part',mass:60,fixed:true,blocksShots:true},
};
// Timer fields shifted forward while the room is paused for augment choices.
const TIME_FIELDS=['stuckAt','detourUntil','phaseUntil','nextShot','nextAttack','nextSpecial','expireAt','hatchAt','regrowAt','exposedUntil',
  'leapAt','leapStart','reactAt','arriveAt','cooledUntil','guardUntil','echoAt','vulnerableUntil','lootAt','blockFlashUntil','pulseAt','trailAt','trailHoldUntil','thrustStart','tpAt','linkHealAt','slideUntil','roleCheckAt','trialUntil','cannonVolleyAt','scrapWindupAt','bankObsAt','dashSweepAt','sparkAt','mortarReady','eruptReady','hugSince','shockReady','secondPathAt','featherAt','shieldCdAt',
  'roleSwapAt','coreUntil','dashEndAt','decoyExpireAt','bellExpireAt','stunUntil','guardDisabledUntil','pursuitReadyAt',
  'seedVolleyAt','eggDropAt','restUntil','leapReady','patternFireAt','sutureReady','sutureEndAt','frostTrailAt','coilShotAt','railEndAt','chargeEndAt','maskSwapSince','maskSwapUntil','bodyActionAt','bodyWindupUntil',
  'intermissionSecondAt','intermissionSecondFireAt','secondWaveAt','regrowWarnAt',
  'sabreWarpAt','rootGridAt','gateDropAt','boulderAt','ricochetAt','railTurnAt','sporeWindAt','secondVolleyAt','snailFrostCd'];
const ELITES=['duelist','warden','alchemist','bladedancer','smith','scrapper','gardener','bogroot','clockJudge','valveKnight','scrapCaptain',...Object.keys(ELITE_SPECS).filter(t=>t!=='slagWarden')];
const BOSSES=['swordsaint','forge','rootcrown','gatekeeper','maestro','stormray','crab','centipede'];
const THEME_ELITES={swordsaint:['duelist','bladedancer','sabreSentinel','clockJudge'],forge:['smith','scrapper','ventKeeper','valveKnight','scrapCaptain'],rootcrown:['gardener','bogroot','rootBinder','sporeShepherd'],gatekeeper:['warden','gateMarshal'],maestro:['alchemist','echoDrummer'],stormray:['galeHunter','windCaller'],crab:['mortarHermit','rubbleGuard'],centipede:['railRavager','plateStriker']};
const PVE_STARTERS=['stalker','charger','spitter'];
const PVE_MIN_POOL=PVE_STARTERS.length;
const PVE_THEME_INTROS={
  swordsaint:[['spinner','lancer','pendulum'],['sickler'],['clockhand'],[]],
  forge:[['bomber','bellows','roller'],['salamander'],['balloon'],[]],
  rootcrown:[['shroom','seeder'],['splitter','knotstump'],['brood'],[]],
  gatekeeper:[['shellback','banner'],['magnet'],['skeleton'],[]],
  maestro:[['bell','masker'],['herald'],['lantern'],[]],
  stormray:[['flea','hound'],['galewing'],[],[]],
  crab:[['sculptor','snail'],['mender'],[],[]],
  centipede:[['shotbug','railCrawler'],[],[],[]],
};
// The boss theme a normal or elite type belongs to, for the Lab's pillars (null for bosses and parts).
function themeOf(type){
  return BOSSES.find(boss=>THEME_ELITES[boss].includes(type)||PVE_THEME_INTROS[boss].some(row=>row.includes(type)))||null;
}
function pveNormalPool(boss,level){
  if (level<=3 || !boss) return PVE_STARTERS.slice();
  const stage=(level-4)%5+1;
  const introductions=PVE_THEME_INTROS[boss].slice(0,stage).flat();
  if (!introductions.length) return PVE_STARTERS.slice();
  // Leave room for leeches and, when splitters appear, their mites.
  const poolSize=introductions.includes('splitter')?3:4;
  return introductions.slice(-poolSize);
}
// Chapter 0 (threat 1-3): vanguard miniboss at 3. Chapter 1+ (threat 4+):
// stage 1 normal only, stage 2 elite x1, stage 3 elite x2, stage 4 elite x2-3, stage 5 boss (+ occasional elites).
function encounterFor(level,boss){
  if (level===3) return {tier:'elite',type:'vanguard',miniboss:true,count:1};
  if (level<4) return null;
  const chosenBoss=BOSSES.includes(boss)?boss:null;
  const step=(level-4)%5,chapter=Math.floor((level-4)/5);
  const themeBoss=chosenBoss||BOSSES[chapter%BOSSES.length];
  if (step===4) return {tier:'boss',type:themeBoss};
  if (step===1) return {tier:'elite',type:ELITES[chapter%ELITES.length],boss:themeBoss,count:1};
  if (step===2) return {tier:'elite',type:ELITES[chapter%ELITES.length],boss:themeBoss,count:2};
  if (step===3) return {tier:'elite',type:ELITES[chapter%ELITES.length],boss:themeBoss,count:2,maxCount:3};
  return null;
}

// Mender: heal share of max HP per second by tier, reach, sprint and hit lockout.
const MENDER={perSecond:{normal:.33,elite:.2,boss:.01},tickMs:250,healRange:620,seekRange:1600,settle:.7,rushSpeed:4.2,hitLockMs:3000};
const SHROOM_PATCH={range:460,r:125,lastMs:7000,leadS:.8,scatterMin:40,scatterMax:150};
// Lingering ground marks per theme, so circling the same loop gets blocked over time.
const GROUND={
  pendulumScar:{r:145,band:42,lastMs:4200,tick:3,slow:.55,cap:2},
  shellWall:{length:220,width:34,arm:450,lastMs:5500,tick:3,slow:.6,cap:2},
  magnetWall:{offset:175,length:260,width:32,lastMs:6000,tick:3,slow:.55,cap:2},
  bellBar:{length:360,width:64,beats:3,warnMs:800,hitMs:450,everyMs:1450,damage:10},
  lanternEcho:{r:115,beats:2,firstMs:150,warnMs:750,hitMs:400,everyMs:1350,damage:10},
  fleaGust:{r:95,lastMs:2600,force:220},
  galeCross:{ahead:180,length:260,width:84,lastMs:3000,tick:2,force:240},
  glassLine:{min:80,far:550,maxLength:380,width:26,arm:650,lastMs:5500,tick:2,slow:.75,cap:2},
  railLine:{min:80,far:550,maxLength:420,width:30,arm:650,lastMs:6500,tick:3,cap:2},
  pillarMud:{r:80,arm:450,lastMs:6000,tick:2,slow:.65,cap:2},
};
// Keeps fewer than `cap` live marks of one kind per enemy by expiring the oldest.
function keepGround(A,e,tag,cap,now){
  const own=A.hazards.filter(h=>h.sourceId===e.id&&h.groundTag===tag&&h.until>now).sort((a,b)=>a.born-b.born);
  while (own.length>=cap) own.shift().until=0;
}
// Dash heading that crosses in front of the player: toward a point ahead of their recent heading (the gap
// between the two nearest iron pillars when there are any), turned sideways if it would run along that
// heading. Standing still, it aims past the player's flank. One random roll keeps the draw count constant.
const SALAMANDER_LEAD=240,SALAMANDER_GAP_REACH=360,SALAMANDER_FLANK=110;
function salamanderDashAngle(A,e,c){
  const roll=A.random(),side=roll<.5?-1:1,heading=A.playerHeading(c.p,c.now);
  let tx,ty;
  if (heading) {
    tx=c.p.x+heading.x*SALAMANDER_LEAD;ty=c.p.y+heading.y*SALAMANDER_LEAD;
    const near=A.currentObstacles(c.now).filter(o=>o.kind==='iron'&&!o.regenAt)
      .map(o=>({o,d:Math.hypot(o.x-tx,o.y-ty)})).sort((a,b)=>a.d-b.d);
    if (near.length>1&&near[1].d<SALAMANDER_GAP_REACH) {tx=(near[0].o.x+near[1].o.x)/2;ty=(near[0].o.y+near[1].o.y)/2;}
  } else {tx=c.p.x-c.ny*side*SALAMANDER_FLANK;ty=c.p.y+c.nx*side*SALAMANDER_FLANK;}
  let dx=tx-e.x,dy=ty-e.y;
  const d=Math.hypot(dx,dy)||1;dx/=d;dy/=d;
  if (heading&&Math.abs(dx*heading.x+dy*heading.y)>.7) {dx=-heading.y*side;dy=heading.x*side;}
  return Math.atan2(dy,dx);
}
// The mark a swinging weapon cuts into the ground. Put it on the cone as `scar`: stepScars grows it behind the weapon.
function weaponScar(A,e,tag,now,extra={}){
  const G=GROUND[tag];
  keepGround(A,e,tag,G.cap,now);
  return {lastMs:G.lastMs,mark:{kind:'ring',from:G.r,to:G.r,band:G.band,damage:dmg(A,e,G.tick,now),tick:true,tickMs:400,groundTag:tag,art:tag,...extra}};
}
// Where a sculptor's pillar stops sliding or is broken, mud stays behind.
function pillarMud(A,parent,x,y,now){
  if (!parent||parent.hp<=0||parent.type!=='sculptor') return;
  const G=GROUND.pillarMud;
  keepGround(A,parent,'pillarMud',G.cap,now);
  A.addHazard(parent,{kind:'circle',x,y,r:G.r,armAt:now+G.arm,until:now+G.arm+G.lastMs,damage:dmg(A,parent,G.tick,now),tick:true,tickMs:400,effect:'slow',force:G.slow,groundTag:'pillarMud',art:'pillarMud',fx:'pillarMud'});
}
// Joins the enemy's previous attack spot to this one with a lingering line.
function nodeLine(A,e,tag,now,G,extra){
  const prev=e[tag];e[tag]={x:e.x,y:e.y};
  if (!prev) return;
  const dx=prev.x-e.x,dy=prev.y-e.y,d=Math.hypot(dx,dy);
  if (d<G.min||d>G.far) return;
  keepGround(A,e,tag,G.cap,now);
  A.addHazard(e,Object.assign({kind:'line',x:e.x,y:e.y,angle:Math.atan2(dy,dx),length:Math.min(d,G.maxLength),width:G.width,
    armAt:now+G.arm,until:now+G.arm+G.lastMs,damage:dmg(A,e,G.tick,now),tick:true,tickMs:400,groundTag:tag,fixedLength:true},extra));
}
function phase(e,name,ms,now){e.phase=name;e.phaseUntil=now+ms;}
function stop(e){e.vx=0;e.vy=0;}
// Each chaser curves in from its own side while far, so same-type packs fan
// out around the player instead of arriving in one clump.
function chase(e,c,k=1){
  const f=c.dist>170?Math.sin((e.seed||0)*2.399963)*.55*Math.min(1,(c.dist-170)/200):0,n=Math.hypot(1,f);
  e.vx=(c.nx-c.ny*f)/n*c.base*k;e.vy=(c.ny+c.nx*f)/n*c.base*k;
}
function keepRange(e,c,want,band=80,strafe=.6){
  const radial=clamp((c.dist-want)/band,-1,1),s=Math.sin(c.now/1500+e.seed)*strafe;
  e.vx=(c.nx*radial-c.ny*s)*c.base;e.vy=(c.ny*radial+c.nx*s)*c.base;
}
const MASK_DASH_TURN=Math.PI/9;
function maskRingSteer(e,c,angle){
  const T=THEME_TUNING.masker;
  if ((c.nx||c.ny)&&c.dist<T.minShotRange) {
    e.vx=-c.nx*c.base*1.35;e.vy=-c.ny*c.base*1.35;
    return;
  }
  const dx=c.p.x+Math.cos(angle)*T.ringRadius-e.x,dy=c.p.y+Math.sin(angle)*T.ringRadius-e.y,len=Math.hypot(dx,dy)||1;
  const speed=Math.min(c.base*1.8,len*5);
  e.vx=dx/len*speed;e.vy=dy/len*speed;
}
function maskDashMove(e,c,leader){
  if (!(leader.maskDashUntil>c.now)) return false;
  const target=leader.maskDashTargets?.find(o=>o.id===e.id);
  if (!target) return false;
  if (c.now<leader.maskDashWarnUntil) stop(e);
  else {
    const dx=target.x-e.x,dy=target.y-e.y,len=Math.hypot(dx,dy)||1;
    const left=Math.max(c.dt,(leader.maskDashUntil-c.now)/1000);
    const speed=Math.min(THEME_TUNING.masker.maskDashSpeed,len/left);
    e.vx=dx/len*speed;e.vy=dy/len*speed;
  }
  return true;
}
function aimAt(e,c){
  e.aimX=c.nx;e.aimY=c.ny;
  e.facing=Math.atan2(c.ny,c.nx);
}
// Turn toward the target at a limited rate (shellback, magnet golem).
function turnToward(e,c,rate){
  const want=Math.atan2(c.ny,c.nx),cur=e.facing??want;
  e.facing=cur+clamp(angleDiff(want,cur),-rate*c.dt,rate*c.dt);
  e.aimX=Math.cos(e.facing);e.aimY=Math.sin(e.facing);
}
function dmg(A,e,base,now){return A.outgoing(e,base*(e.power||1),now);}
// The windup → (active) → recover → hunt loop shared by most attackers.
// A pack of one type reaches range on the same tick; each enemy reacts after
// its own short delay and cools down a little differently, so their attacks
// arrive staggered instead of as one volley.
const REACT_SPREAD_MS=650,COOLDOWN_JITTER=.35;
function reacted(A,e,now,inRange){
  if (!inRange) {e.reactAt=null;return false;}
  if (e.reactAt==null) e.reactAt=now+A.random()*(A.reactSpread??REACT_SPREAD_MS);
  if (now<e.reactAt) return false;
  // A 방패 variant attacks only once its slow-turning head faces the player.
  if ((e.variant==='shield'||e.secondVariant==='shield')&&e.headAligned===false) return false;
  if (A.attackSlotFull&&A.attackSlotFull(e)) return false;
  e.reactAt=null;A.takeAttackSlot&&A.takeAttackSlot(e);return true;
}
function cycle(A,e,c,o){
  const now=c.now;
  if (e.phase==='windup'&&now>=e.phaseUntil) {e.bodyActionAt=now;o.strike&&o.strike();if (o.active) phase(e,'active',o.active,now);else phase(e,'recover',o.recover,now);}
  else if (e.phase==='active'&&now>=e.phaseUntil) phase(e,'recover',o.recover,now);
  else if (e.phase==='recover'&&now>=e.phaseUntil) {e.phase='hunt';e.nextAttack=now+(o.cooldown||0)*(1+A.random()*(A.cooldownJitter??COOLDOWN_JITTER));}
  if (e.phase==='hunt'&&now>=(e.nextAttack||0)&&reacted(A,e,now,o.ready())) {
    phase(e,'windup',o.windup,now);e.targetId=String(c.p._id);o.start&&o.start();
  }
  return e.phase;
}

function maskShoot(A,e,c,source){
  const T=THEME_TUNING.masker,now=c.now;
  const masker=source.type==='masker';
  const speed=masker?T.shotSpeed:340;
  cycle(A,e,c,{windup:T.windup,recover:T.recover,cooldown:T.cooldown,
    ready:()=>masker?c.dist>=T.minShotRange&&c.dist<T.shotRange:c.dist<460,
    start:()=>{
      aimAt(e,c);
      A.addHazard(e,{kind:'line',x:e.x,y:e.y,angle:e.facing,length:masker?T.shotRange:320,width:16,armAt:now+T.windup,until:now+T.windup,damage:0,telegraph:true});
    },
    strike:()=>A.addShot(e,{kind:'mud',x:e.x+e.aimX*(e.r+8),y:e.y+e.aimY*(e.r+8),vx:e.aimX*speed,vy:e.aimY*speed,r:9,damage:dmg(A,source,14,now),until:now+2200})});
}

function tryMaskSwap(A,e,now){
  if (e.hp<=0) return;
  const T=THEME_TUNING.masker,lowHp=e.hp<e.hpmax*.5;
  if (!lowHp) e.maskSwapLowHp=false;
  if (!lowHp||e.maskSwapLowHp) {
    const maxDelay=lowHp?T.maskSwapLowMaxMs:T.maskSwapMaxMs;
    e.maskSwapSince??=now;
    e.maskSwapRoll??=A.random();
    const delay=T.maskSwapMinMs+(maxDelay-T.maskSwapMinMs)*e.maskSwapRoll;
    if (now-e.maskSwapSince<delay) return;
  }
  const decoys=A.enemies.filter(o=>o.hp>0&&o.parentId===e.id&&o.maskDecoy);
  if (!decoys.length) return;
  const partner=decoys[Math.floor(A.random()*decoys.length)];
  const slot=partner.maskSlot;
  const oldX=e.x,oldY=e.y;
  const moveTo=(actor,x,y)=>{
    const edge=edgeOf(A,actor.r);
    actor.x=clamp(x,-edge,edge);actor.y=clamp(y,-edge,edge);
    actor.warp=(actor.warp||0)+1;
    actor.pushVx=0;actor.pushVy=0;
    actor.moveVx=0;actor.moveVy=0;
    stop(actor);
    A.cancelHazards(actor,h=>h.kind==='line'&&h.telegraph);
    actor.maskMissUntil=0;
    actor.maskSwapUntil=now+T.maskSwapFxMs;
    phase(actor,'recover',T.maskSwapFxMs,now);
  };
  // Keep HP and effects on their original enemy while rotating the formation's slots.
  moveTo(e,partner.x,partner.y);
  moveTo(partner,oldX,oldY);
  e.maskRingA+=slot*TAU/3;
  for (const decoy of decoys) decoy.maskSlot=((decoy===partner?0:decoy.maskSlot)-slot+3)%3;
  e.maskDashTargets=[];e.maskDashWarnUntil=0;e.maskDashUntil=0;
  e.maskSwapSince=now;
  e.maskSwapRoll=A.random();
  e.maskSwapLowHp=lowHp;
}

// Forge cannon (docs/ENEMIES.md): a furnace boss that fights around the four iron pillars. Windups share the
// 'windup' phase (frenzy shortens it together with the hazards' armAt); each active part has its own phase.
const FORGE={
  maxHeat:3,
  coolMs:1650,coolEnragedMs:1300,coolTaken:1.35,coolCooldown:450,coolEnragedCooldown:350,
  frenzyHold:.5,
  // 1 core beam
  beamWindup:780,beamEnragedWindup:720,beamSecondWindup:550,beamTrackRatio:.45,
  beamLength:1150,beamWidth:68,beamMs:180,beamDamage:26,
  pillarHeatDelay:650,pillarHeatR:74,pillarHeatMs:180,pillarHeatDamage:16,
  pillarLavaR:54,pillarLavaMs:4500,pillarLavaTick:4,
  // 2 steam charge
  chargeWindup:650,chargeEnragedWindup:580,chargeSecondWindup:520,
  chargeSpeed:540,chargeSecondSpeed:560,chargeDist:580,chargeSecondDist:360,
  chargeWidth:150,chargeBodyPad:12,chargeLeadS:.35,chargeMaxLeadA:25*DEG,chargeDamage:24,chargePush:550,chargeMargin:400,
  chargeTrailEvery:75,chargeTrailR:44,chargeTrailMs:2600,chargeTrailTick:4,chargeTrailCap:5,
  bumpR:150,bumpWarn:450,bumpActive:180,bumpDamage:18,bumpPush:420,bumpMs:950,bumpTaken:1.25,minRun:30,
  // 3 iron grid
  gridWindup:850,gridEnragedWindup:750,gridWidth:44,gridMs:2600,gridTick:10,
  gridDiagDelay:650,gridDiagWidth:48,gridDiagMs:1800,gridDiagTick:16,
  gridShotSpread:22*DEG,gridShotSpeed:340,gridShotR:14,gridShotMs:2100,gridShotDamage:16,gridShotLine:24,
  // 4 purge, then cooling
  purgeWindup:750,purgeEnragedWindup:650,purgeMs:1200,purgeLength:370,purgeSpread:36*DEG,purgeTick:13,
  purgeSweep:75*DEG,purgeEnragedSweep:110*DEG,
  purgePillarDelay:550,purgePillarR:72,purgePillarMs:200,purgePillarDamage:16,
  // 5 close pressure wave and 6 far mortar: neither adds heat
  hugRange:115,hugMs:1100,hugWarn:580,hugR:135,hugActive:150,hugDamage:20,hugPush:600,hugRecover:350,hugCooldown:4500,
  farRange:450,farSpeed:2.4,maxRange:560,mortarWarn:800,mortarStep:180,mortarR:78,mortarMs:150,mortarDamage:16,mortarLeadS:.65,mortarCooldown:2600,
};
// Recovery after a windup/active action, and the cooldown that starts when it ends (normal, enraged).
const FORGE_REST={
  beam:[650,520,750,600],charge:[650,550,750,600],grid:[700,550,800,640],
  hug:[FORGE.hugActive+FORGE.hugRecover,FORGE.hugActive+FORGE.hugRecover,0,0],
};
// Frenzy's windup factor (variants.js VARIANTS.frenzy.windup), used only to time the telegraph path.
const FRENZY_WINDUP=.7;
const frenzied=e=>e.variant==='frenzy'||e.secondVariant==='frenzy';
function forgePillars(A,now){return (A.currentObstacles(now)||[]).filter(o=>o.kind==='iron'&&!o.regenAt);}
// The nearest pillar a path of `len` from (x,y) reaches when the moving body is `pad` wider than the pillar.
function forgePillarHit(A,now,x,y,angle,len,pad){
  let best=null;
  for (const o of forgePillars(A,now)) {
    const t=firstCircleHit(x,y,x+Math.cos(angle)*len,y+Math.sin(angle)*len,o.x,o.y,o.r+pad);
    if (t!==null&&(!best||t*len<best.dist)) best={pillar:o,dist:t*len};
  }
  return best;
}
function forgeRest(e,act,enraged,now){
  const R=FORGE_REST[act],i=enraged?1:0;
  phase(e,'recover',R[i],now);e.forgeCd=R[2+i];stop(e);
}
function startForgeBeam(A,e,c,now,enraged,second){
  const F=FORGE,windup=second?F.beamSecondWindup:enraged?F.beamEnragedWindup:F.beamWindup;
  aimAt(e,c);
  e.forgeAct='beam';e.beamSecond=second;e.beamLocked=false;e.lockLeft=Math.round(windup*(1-F.beamTrackRatio));
  e.beamHazard=A.addHazard(e,{kind:'line',x:e.x,y:e.y,angle:e.facing,length:F.beamLength,width:F.beamWidth,armAt:now+windup,
    until:now+windup+F.beamMs,damage:dmg(A,e,F.beamDamage,now),fire:true,blast:true,art:'forgeFlame',clipWalls:true,fixedLength:true});
  phase(e,'windup',windup,now);
}
// Follows the target during the first part of the windup, then freezes the angle and heats the pillar that blocks it.
function trackForgeBeam(A,e,c,now,enraged){
  const F=FORGE,h=e.beamHazard;
  if (e.phaseUntil-now>e.lockLeft) {
    aimAt(e,c);
    h.x=e.x;h.y=e.y;h.angle=e.facing;h.length=F.beamLength;
    A.clipLineToPillars(h);
    return;
  }
  e.beamLocked=true;
  const hit=forgePillarHit(A,now,h.x,h.y,h.angle,F.beamLength,0);
  if (!hit||hit.dist>h.length+1) return;
  const o=hit.pillar,arm=h.armAt+F.pillarHeatDelay;
  A.addHazard(e,{kind:'circle',x:o.x,y:o.y,r:o.r+F.pillarHeatR,armAt:arm,until:arm+F.pillarHeatMs,
    damage:dmg(A,e,F.pillarHeatDamage,now),fire:true,blast:true,art:'forgeSlam'});
  keepGround(A,e,'forgePillarHeat',enraged?3:2,now);
  A.addHazard(e,{kind:'circle',x:o.x,y:o.y,r:o.r+F.pillarLavaR,armAt:arm+F.pillarHeatMs,until:arm+F.pillarHeatMs+F.pillarLavaMs,
    damage:dmg(A,e,F.pillarLavaTick,now),tick:true,tickMs:400,fire:true,groundTag:'forgePillarHeat'});
}
// Returns false (and starts nothing) when the first charge would begin against a pillar.
function startForgeCharge(A,e,c,now,enraged,second){
  const F=FORGE,v=A.playerVelocity(c.p,now),direct=Math.atan2(c.ny,c.nx);
  const lead=v?Math.atan2(c.p.y+v.y*F.chargeLeadS-e.y,c.p.x+v.x*F.chargeLeadS-e.x):direct;
  const a=direct+clamp(angleDiff(lead,direct),-F.chargeMaxLeadA,F.chargeMaxLeadA);
  const dist=second?F.chargeSecondDist:F.chargeDist,windup=second?F.chargeSecondWindup:enraged?F.chargeEnragedWindup:F.chargeWindup;
  const hit=forgePillarHit(A,now,e.x,e.y,a,dist,e.r);
  if (!second&&hit&&hit.dist<F.minRun) return false;
  e.facing=a;e.aimX=Math.cos(a);e.aimY=Math.sin(a);
  e.forgeAct='charge';e.chargeLeft=dist;e.chargeSecond=second;
  A.addHazard(e,{kind:'line',x:e.x,y:e.y,angle:a,length:Math.max(40,Math.round(hit?hit.dist:dist)),width:F.chargeWidth,
    armAt:now+windup,until:now+windup,damage:0,telegraph:true,arrow:true,fixedLength:true});
  phase(e,'windup',windup,now);
  return true;
}
// The body hazard rides along with the boss; `once` ends it on its first hit.
function beginForgeCharge(A,e,now){
  const F=FORGE,sp=(e.chargeSecond?F.chargeSecondSpeed:F.chargeSpeed)*(e.speedScale||1),ms=Math.ceil(e.chargeLeft/sp*1000)+F.chargeMargin;
  e.chargeV=sp;e.chargePrevX=e.x;e.chargePrevY=e.y;e.chargeStep=0;e.trailLeft=0;e.bodyActionAt=now;
  e.chargeHazard=A.addHazard(e,{kind:'circle',x:e.x,y:e.y,r:SPECS.forge.r+F.chargeBodyPad,armAt:now,until:now+ms,
    damage:dmg(A,e,F.chargeDamage,now),effect:'push',force:F.chargePush,once:true,fire:true});
  phase(e,'charge',ms,now);
}
// The engine clamps the boss after the AI runs, so a collision shows up next tick: a pillar in front of the
// body is a bump, a body that barely moved against the ring is a wall hit.
function stepForgeCharge(A,e,c,now,enraged){
  const F=FORGE,dt=c.dt,h=e.chargeHazard;
  if (now<(e.staggerUntil||0)) {
    e.phaseUntil+=dt*1000;e.chargePrevX=e.x;e.chargePrevY=e.y;e.chargeStep=0;stop(e);
    if (h) {h.x=e.x;h.y=e.y;}
    return;
  }
  const o=forgePillars(A,now).find(p=>Math.hypot(e.x-p.x,e.y-p.y)<=e.r+p.r+8&&(p.x-e.x)*e.aimX+(p.y-e.y)*e.aimY>0);
  if (o) {
    if (h) h.until=0;
    e.chargeHazard=null;e.chargeSecond=false;
    A.addHazard(e,{kind:'circle',x:o.x,y:o.y,r:F.bumpR,armAt:now+F.bumpWarn,until:now+F.bumpWarn+F.bumpActive,
      damage:dmg(A,e,F.bumpDamage,now),effect:'push',force:F.bumpPush,blast:true,art:'forgeSlam'});
    phase(e,'bump',Math.round(F.bumpMs*(frenzied(e)?F.frenzyHold:1)),now);
    e.forgeCd=enraged?FORGE_REST.charge[3]:FORGE_REST.charge[2];e.pushVx=0;e.pushVy=0;stop(e);
    return;
  }
  const moved=(e.x-e.chargePrevX)*e.aimX+(e.y-e.chargePrevY)*e.aimY;
  const wallHit=e.chargeStep>2&&moved<e.chargeStep*.35;
  if (wallHit||e.chargeLeft<=.5||now>=e.phaseUntil) {
    if (h) h.until=0;
    e.chargeHazard=null;
    if (wallHit&&enraged&&!e.chargeSecond) {startForgeCharge(A,e,c,now,enraged,true);stop(e);return;}
    e.chargeSecond=false;
    forgeRest(e,'charge',enraged,now);
    return;
  }
  const step=Math.min(e.chargeV*dt,e.chargeLeft),rate=dt>0?step/dt:0;
  e.vx=e.aimX*rate;e.vy=e.aimY*rate;
  e.chargeLeft-=step;e.chargePrevX=e.x;e.chargePrevY=e.y;e.chargeStep=step;
  if (h) {h.x=e.x+e.vx*dt;h.y=e.y+e.vy*dt;}
  e.trailLeft-=step;
  if (e.trailLeft<=0) {
    e.trailLeft+=F.chargeTrailEvery;
    keepGround(A,e,'forgeTrack',F.chargeTrailCap,now);
    A.addHazard(e,{kind:'circle',x:e.x,y:e.y,r:F.chargeTrailR,armAt:now+180,until:now+180+F.chargeTrailMs,
      damage:dmg(A,e,F.chargeTrailTick,now),tick:true,tickMs:400,fire:true,groundTag:'forgeTrack'});
  }
}
// The four pillars clockwise, or four virtual corners around the boss when the arena has no full set.
function forgeGridPoints(A,e,now){
  const pillars=forgePillars(A,now);
  if (pillars.length===4) {
    const cx=pillars.reduce((s,o)=>s+o.x,0)/4,cy=pillars.reduce((s,o)=>s+o.y,0)/4;
    return pillars.slice().sort((a,b)=>Math.atan2(a.y-cy,a.x-cx)-Math.atan2(b.y-cy,b.x-cx)).map(o=>({x:o.x,y:o.y}));
  }
  return [0,1,2,3].map(i=>{
    const a=Math.PI/4+i*Math.PI/2;
    return A.bossDestination(e,e.x+Math.cos(a)*280,e.y+Math.sin(a)*280,38);
  });
}
function forgeSegDist(a,b,px,py){
  const dx=b.x-a.x,dy=b.y-a.y,t=clamp(((px-a.x)*dx+(py-a.y)*dy)/(dx*dx+dy*dy||1),0,1);
  return Math.hypot(px-(a.x+dx*t),py-(a.y+dy*t));
}
function forgeLine(A,e,a,b,width,armAt,ms,damage){
  const dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy);
  if (len<20) return;
  A.addHazard(e,{kind:'line',x:a.x,y:a.y,angle:Math.atan2(dy,dx),length:Math.round(len),width,armAt,until:armAt+ms,
    damage,tick:true,tickMs:400,fire:true,art:'forgeFlame',fixedLength:true});
}
function startForgeGrid(A,e,c,now,enraged){
  const F=FORGE,windup=enraged?F.gridEnragedWindup:F.gridWindup,arm=now+windup;
  aimAt(e,c);
  const pts=forgeGridPoints(A,e,now);
  const edges=[0,1,2,3].map(i=>({a:pts[i],b:pts[(i+1)%4],d:forgeSegDist(pts[i],pts[(i+1)%4],c.p.x,c.p.y)}));
  // The second closest side stays open so there is always a way out.
  const open=[0,1,2,3].sort((i,j)=>edges[i].d-edges[j].d)[1];
  for (let i=0;i<4;i++) if (i!==open) forgeLine(A,e,edges[i].a,edges[i].b,F.gridWidth,arm,F.gridMs,dmg(A,e,F.gridTick,now));
  if (enraged) {
    const diag=forgeSegDist(pts[0],pts[2],c.p.x,c.p.y)<=forgeSegDist(pts[1],pts[3],c.p.x,c.p.y)?[pts[0],pts[2]]:[pts[1],pts[3]];
    forgeLine(A,e,diag[0],diag[1],F.gridDiagWidth,arm+F.gridDiagDelay,F.gridDiagMs,dmg(A,e,F.gridDiagTick,now));
  }
  e.shotAngle=e.facing;
  const grow=e.big?e.r/SPECS.forge.r:1;
  for (const side of [-1,1]) {
    const a=e.facing+side*F.gridShotSpread,sx=e.x+Math.cos(a)*(e.r+16),sy=e.y+Math.sin(a)*(e.r+16);
    for (const seg of A.traceBouncePath(sx,sy,a,F.gridShotSpeed,Math.round(F.gridShotR*grow),1,F.gridShotMs,now,windup)) {
      const dx=seg.x2-seg.x1,dy=seg.y2-seg.y1,len=Math.hypot(dx,dy);
      if (len>4) A.addHazard(e,{kind:'line',x:seg.x1,y:seg.y1,angle:Math.atan2(dy,dx),length:Math.round(len),width:F.gridShotLine,
        armAt:arm,until:arm,damage:0,telegraph:true,fixedLength:true});
    }
  }
  e.forgeAct='grid';
  phase(e,'windup',windup,now);
}
function fireForgeGrid(A,e,now){
  const F=FORGE;
  e.bodyActionAt=now;
  for (const side of [-1,1]) {
    const a=e.shotAngle+side*F.gridShotSpread;
    A.addShot(e,{kind:'slag',x:e.x+Math.cos(a)*(e.r+16),y:e.y+Math.sin(a)*(e.r+16),vx:Math.cos(a)*F.gridShotSpeed,vy:Math.sin(a)*F.gridShotSpeed,
      r:F.gridShotR,damage:dmg(A,e,F.gridShotDamage,now),until:now+F.gridShotMs,finite:true,bouncesLeft:1,swattable:false,unblockable:true});
  }
}
function startForgePurge(A,e,c,now,enraged){
  const F=FORGE,windup=enraged?F.purgeEnragedWindup:F.purgeWindup,arm=now+windup;
  aimAt(e,c);
  const dir=A.random()<.5?-1:1,base=e.facing+Math.PI/4;
  e.purgeSweep=dir*(enraged?F.purgeEnragedSweep:F.purgeSweep);
  e.ventHazards=[0,1,2,3].map(i=>{
    const from=base+i*Math.PI/2;
    return {from,hazard:A.addHazard(e,{kind:'cone',x:e.x,y:e.y,angle:from,length:F.purgeLength,spread:F.purgeSpread,armAt:arm,until:arm+F.purgeMs,
      damage:dmg(A,e,F.purgeTick,now),tick:true,fire:true,art:'flameJet',fx:'forgeSteamVent'})};
  });
  A.addHazard(e,{kind:'line',x:e.x,y:e.y,angle:base+dir*35*DEG,length:280,width:14,armAt:arm,until:arm,damage:0,telegraph:true,arrow:true,fixedLength:true});
  if (enraged) {
    const near=forgePillars(A,now).sort((a,b)=>Math.hypot(a.x-c.p.x,a.y-c.p.y)-Math.hypot(b.x-c.p.x,b.y-c.p.y)).slice(0,2);
    for (const o of near) {
      const at=arm+F.purgePillarDelay;
      A.addHazard(e,{kind:'circle',x:o.x,y:o.y,r:o.r+F.purgePillarR,armAt:at,until:at+F.purgePillarMs,
        damage:dmg(A,e,F.purgePillarDamage,now),fire:true,blast:true,art:'forgeSlam'});
    }
  }
  e.forgeAct='purge';
  phase(e,'windup',windup,now);
}
// The four steam cones turn with the hazards' own armed window, so frenzy and the active time stay in step.
function turnForgeVents(e,now){
  for (const item of e.ventHazards) {
    const h=item.hazard;
    if (now<h.armAt) continue;
    h.angle=item.from+e.purgeSweep*clamp((now-h.armAt)/Math.max(1,h.until-h.armAt),0,1);
  }
}
function startForgeHug(A,e,c,now){
  const F=FORGE;
  e.eruptReady=now+F.hugCooldown;e.hugSince=0;
  A.addHazard(e,{kind:'circle',x:e.x,y:e.y,r:SPECS.forge.r+F.hugR,followSource:true,armAt:now+F.hugWarn,until:now+F.hugWarn+F.hugActive,
    damage:dmg(A,e,F.hugDamage,now),effect:'push',force:F.hugPush,blast:true,art:'forgeSlam'});
  e.forgeAct='hug';
  phase(e,'windup',F.hugWarn,now);
}
function forgeMortar(A,e,c,now){
  const F=FORGE,v=A.playerVelocity(c.p,now);
  e.mortarReady=now+F.mortarCooldown;e.bodyActionAt=now;
  [[c.p.x,c.p.y],[c.p.x+(v?v.x*F.mortarLeadS:0),c.p.y+(v?v.y*F.mortarLeadS:0)]].forEach(([x,y],i)=>{
    const spot=A.bossDestination(e,x,y,40),arm=now+F.mortarWarn+i*F.mortarStep;
    A.addHazard(e,{kind:'circle',x:spot.x,y:spot.y,r:F.mortarR,armAt:arm,until:arm+F.mortarMs,damage:dmg(A,e,F.mortarDamage,now),blast:true,art:'forgeSlam'});
  });
}
// Main patterns in the order they are tried; the previous one is never repeated.
function forgePatternOrder(A,e,c,now){
  const F=FORGE;
  if (c.dist>F.maxRange) return e.forgeLast!=='charge'&&c.dist>F.farRange?['charge']:[];
  const pillars=forgePillars(A,now);
  let order;
  if (c.dist>F.farRange) order=['charge','beam','grid'];
  else {
    const near=pillars.some(o=>Math.hypot(c.p.x-o.x,c.p.y-o.y)<=o.r+130);
    const between=pillars.some(o=>firstCircleHit(e.x,e.y,c.p.x,c.p.y,o.x,o.y,o.r)!==null);
    order=[];
    if (near) order.push('grid');
    if (between||c.dist>=240) order.push('beam');
    order.push('charge','grid','beam');
  }
  return order.filter((p,i)=>p!==e.forgeLast&&order.indexOf(p)===i);
}
// Scrap gunner: the muzzle is fixed at the windup start (pushed clear of pillars) and reused at the strike.
function scrapperMuzzle(A,e,angle,shotR,now){
  let x=e.x+Math.cos(angle)*(e.r+shotR+4),y=e.y+Math.sin(angle)*(e.r+shotR+4);
  for (const o of A.currentObstacles(now)) {
    if (o.regenAt) continue;
    const dx=x-o.x,dy=y-o.y,d=Math.hypot(dx,dy),lim=o.r+shotR+2;
    if (d<lim) {x=o.x+(d?dx/d:Math.cos(angle))*lim;y=o.y+(d?dy/d:Math.sin(angle))*lim;}
  }
  return {x,y};
}
function scrapperSegDist(p,s){
  const dx=s.x2-s.x1,dy=s.y2-s.y1,t=clamp(((p.x-s.x1)*dx+(p.y-s.y1)*dy)/(dx*dx+dy*dy||1),0,1);
  return Math.hypot(p.x-(s.x1+dx*t),p.y-(s.y1+dy*t));
}
// Closest approach of the path after its first bounce (or the whole path) to the target.
function scrapperReach(p,segs,from){
  let best=Infinity;
  for (let i=from;i<segs.length;i++) best=Math.min(best,scrapperSegDist(p,segs[i]));
  return best;
}
// Bank shot: tries a few angles beside the nearest pillars plus a few wall angles, one trace each, and keeps the
// bounce that passes closest to the target while avoiding the last pillar, last angle and a partner's pillar.
// Runs once per attack, at most scanPillars*4+6+1 traces. Falls back to a lead shot.
function pickScrapperBank(A,e,c,T,shotR,delay,now){
  const near=A.currentObstacles(now).filter(o=>!o.regenAt).map(o=>({o,d:Math.hypot(o.x-e.x,o.y-e.y)}))
    .filter(r=>r.d<=T.scanRange&&r.d>=e.r+r.o.r+8).sort((a,b)=>a.d-b.d).slice(0,T.scanPillars);
  const cands=[];
  for (const r of near) {
    const base=Math.atan2(r.o.y-e.y,r.o.x-e.x),half=Math.asin(clamp((r.o.r+shotR*.6)/r.d,0,.92));
    for (const k of T.scanSides) cands.push({angle:base+half*k,id:r.o.id,pri:0});
  }
  for (const deg of T.wallScan) cands.push({angle:e.facing+deg*DEG,id:null,pri:1});
  const partners=A.enemies.filter(o=>o.hp>0&&o.id!==e.id&&o.type==='scrapper');
  let best=null;
  for (const cand of cands) {
    const origin=scrapperMuzzle(A,e,cand.angle,shotR,now);
    const segs=A.traceBouncePath(origin.x,origin.y,cand.angle,T.bankSpeed,shotR,T.bankBounces,T.bankMs,now,delay);
    if (segs.length<2||!segs[0].bounced) continue;
    const reach=scrapperReach(c.p,segs,1);
    if (reach>T.hitTol) continue;
    let score=reach+cand.pri*40;
    const hit=segs[0].obstacleId;
    if (hit!=null&&hit===e.bankHitId) score+=55;
    if (e.bankAngle!==undefined&&Math.abs(angleDiff(cand.angle,e.bankAngle))<25*DEG) score+=35;
    if (cand.id!=null&&partners.some(o=>o.bankObsId===cand.id&&now-(o.bankObsAt||0)<T.partnerMs)) score+=60;
    if (!best||score<best.score) best={score,angle:cand.angle,origin,segs,obsId:cand.id};
  }
  if (best) return best;
  const v=A.playerVelocity(c.p,now),sp=v?Math.hypot(v.x,v.y):0,k=sp>30?Math.min(sp*T.leadS,T.leadMax)/sp:0;
  const angle=Math.atan2(c.p.y+(v?v.y*k:0)-e.y,c.p.x+(v?v.x*k:0)-e.x);
  const origin=scrapperMuzzle(A,e,angle,shotR,now);
  return {angle,origin,segs:A.traceBouncePath(origin.x,origin.y,angle,T.bankSpeed,shotR,T.bankBounces,T.bankMs,now,delay),obsId:null};
}
// Split shot: one angle per side of the aim line; a bouncing one that crosses near the target wins.
function pickScrapperSplit(A,e,c,T,shotR,delay,now){
  return [-1,1].map(side=>{
    let best=null;
    for (const off of T.splitAngles) {
      const angle=e.facing+side*off,origin=scrapperMuzzle(A,e,angle,shotR,now);
      const segs=A.traceBouncePath(origin.x,origin.y,angle,T.splitSpeed,shotR,T.splitBounces,T.splitMs,now,delay);
      const bounced=segs.length>=2&&segs[0].bounced;
      const score=(bounced?0:200)+scrapperReach(c.p,segs,bounced?1:0);
      if (!best||score<best.score) best={score,bounced,angle,origin,segs};
    }
    if (best.bounced) return best;
    const angle=e.facing+side*T.splitDefault,origin=scrapperMuzzle(A,e,angle,shotR,now);
    return {angle,origin,segs:A.traceBouncePath(origin.x,origin.y,angle,T.splitSpeed,shotR,T.splitBounces,T.splitMs,now,delay)};
  });
}
// Theme monsters added 2026-12-01 (normals for bosses 1, 2, 3, 6, 8 and elites
// for bosses 1-2). Tests import these instead of repeating the numbers.
const THEME_TUNING={
  // Scrap gunner (forge theme): bank shot off pillars/walls and a crossing twin shot; lava only where they bounce.
  scrapper:{keep:340,bankRange:580,splitRange:480,closeRange:250,
    bankWindup:800,bankRecover:650,bankCooldown:1500,bankSpeed:360,bankR:16,bankMs:5500,bankDamage:18,bankBounces:5,
    bankLavaR:46,bankLavaArm:400,bankLavaMs:2800,bankLavaTick:4,
    splitWindup:850,splitRecover:950,splitCooldown:1700,splitSpeed:330,splitR:13,splitMs:4500,splitDamage:14,splitBounces:4,
    splitAngles:[18*DEG,26*DEG,34*DEG],splitDefault:26*DEG,splitLavaR:42,splitLavaArm:400,splitLavaMs:2400,splitLavaTick:4,
    lavaCapSolo:3,lavaCapPack:2,lavaDebounceMs:180,lavaMinDist:50,
    scanRange:650,scanPillars:8,scanSides:[-.7,-.25,.25,.7],wallScan:[-75,-55,-35,35,55,75],hitTol:60,partnerMs:1500,leadS:.45,leadMax:160,
    packGapMs:450},
  balloon:{regrowMs:3000,popInvulnMs:300},
  charger:{windupMs:600,dashLength:286,dashMs:500,recoverMs:1100,staggerRecoverMs:700},
  masker:{windup:450,recover:700,cooldown:1600,maskDashWarnMs:650,maskDashSpeed:450,maskDashEveryMs:5000,
    ringRadius:340,minShotRange:240,shotRange:620,shotSpeed:420,maskSwapMinMs:1000,maskSwapMaxMs:8000,maskSwapLowMaxMs:4000,maskSwapFxMs:520},
  // heldLength: reach of the held spear from the body centre (the client draws it to the same length);
  // touching the held spear (not while unarmed) deals heldDamage, at most once per heldCooldownMs per player.
  lancer:{range:500,keep:400,dashLength:400,dashSpeed:620,windup:450,speed:1500,lifeMs:1000,heldLength:123,heldWidth:12,heldDamage:10,heldCooldownMs:700,unarmedMs:1500},
  pendulum:{range:185,turn:3,windup:300,active:550,recover:950,cooldown:900,length:175,spread:240*DEG,damage:15},
  clockhand:{range:260,keep:175,windup:800,steps:3,recover:1100,cooldown:1200,spreads:[60*DEG,90*DEG,120*DEG],headShare:.5,swingMs:[340,420,480],regripMs:200,holdTurnMin:90*DEG,lead:100,longDmg:14,
    throwWarn:450,throwWarnWidth:100,throwSpeed:430,throwOutMs:480,throwSettleMs:150,spinMs:90,throwMaxScale:1.2,throwDmg:15,throwScarBand:16,throwScarArc:108*DEG,throwScarMs:3200,throwScarDmg:6},
  clockJudge:{keep:230,thrustRange:380,thrustWindup:300,thrustLength:600,thrustWidth:50,thrustMs:500,thrustDamage:24,thrustRecover:900,
    ringRange:340,ringWindup:850,ringFrom:28,ringTo:360,ringBand:28,ringGap:60*DEG,ringMs:400,ringDamage:18,ringRecover:1000,cooldown:1300,slowMs:800,slowFactor:.7},
  bellows:{range:380,keep:240,windup:650,active:350,recover:950,cooldown:1400,pullForce:120,
    coneLength:180,coneSpread:65*DEG,coneDamage:13,flameLength:340,flameWidth:48,flameMs:2800,flameTick:4},
  valveKnight:{turn:.95,shieldHalf:70*DEG,blockCdMs:150,maxPressure:3,slamRange:190,slamWindup:750,slamLength:170,slamWidth:84,slamMs:220,slamDamage:22,
    slamRecover:900,cooldown:1200,ventWindup:850,ventMs:640,ventLength:280,ventTick:14,cooledMs:1700,cooledTaken:1.5},
  // Mortar barrage (three shells, pillar resonance), mace smash (cone and three reflecting shards).
  scrapCaptain:{keep:260,band:80,strafe:.55,chaseRange:520,chaseSpeed:1.15,
    barrageWindup:700,barrageGap:220,barrageR:72,barrageLast:150,barrageAhead:110,barrageSide:75,barrageMinSpeed:30,
    barrageDamage:20,barrageSideDamage:16,barrageRecover:900,barrageCooldown:1400,
    poolR:62,poolMs:3000,poolTick:400,poolDamage:4,poolMax:2,
    heatDelay:450,heatLast:150,heatBonus:76,heatDamage:14,
    hammerRange:220,hammerStreakMax:2,hammerWindup:750,hammerActive:180,hammerLength:195,hammerSpread:110*DEG,hammerDamage:24,hammerForce:480,
    hammerRecover:1050,hammerCooldown:1300,
    shardAngle:28*DEG,shardSpeed:330,shardMs:950,shardR:10,shardDamage:12,shardMuzzle:12},
  knotstump:{keep:280,range:440,knots:2,knotDist:115,knotGuard:.25,exposedMs:2200,exposedTaken:1.45,regrowMs:6000,staggerMs:600,
    windup:750,recover:850,cooldown:1800,bursts:4,burstStart:55,burstGap:68,burstStep:140,burstR:38,burstMs:150,damage:15,slowMs:1000,slowFactor:.6,
    strandWidth:22,strandMs:5000,strandSlow:.55,sprawl:2,sprawlMin:180,sprawlMax:300},
  galewing:{keep:310,range:430,windup:550,windMs:1000,windLength:360,windWidth:96,windForce:300,
    crossDelay:450,crossLength:300,crossWidth:28,crossDamage:14,crossActive:220,gustMs:1800,recover:850,cooldown:1800},
  railCrawler:{coilMs:1100,coilTaken:1.35,chainRange:320,chainWindup:700,chainSide:60,chainR:36,chainStep:120,chainMs:140,chainDamage:14,chainRecover:800,cooldown:850},
  spinner:{swordLen:80,swordWidth:22,swordOffset:54,spin:155*DEG},
  duelist:{range:400,slashLength:155,slashSpread:115*DEG,slashDamage:16,dashWindup:380,dashLength:400,dashWidth:46,dashSpeed:640,dashDamage:20,waveSpeed:440,waveDamage:16},
  bladedancer:{spinR:135,spinDamage:16,spinCooldownMs:3000,throwCooldownMs:3700,catchWarnMs:400,waveSpeed:480,waveReturnMs:700,waveTurnMs:450,waveDamage:15,waveTaken:1.3},
  // One blade, then two when enraged; the slam fan is per blade.
  swordsaint:{swordLen:130,swordLenDual:130,swordWidth:50,spinSlow:120*DEG,spinFast:241*DEG,slowMs:2200,fastMs:2000,dashWindup:380,
    thrustLength:360,thrustWidth:46,thrustDamage:28,slamReach:230,slamFan:100*DEG,slamDamage:24,dashThrough:260,dashSpeed:1500,dashDamage:22,dashKnockback:650,
    pursuitRange:380,pursuitCooldown:2000,waveWarnMs:450,waveWarnR:195,
    waveSpeed:460,waveDamage:18},
};
// Flag-bearers: relative spawn weight in the normal pick (others are 1) and the most alive at once.
const BANNER_SPAWN_WEIGHT=.35,BANNER_MAX_ALIVE=2;
// The blade sprite points along local -y, rotated by e.angle (see swordHits).
function saintSwordDir(e){return -(e.angle||0)-Math.PI/2;}
// sw_r keeps the hilt where the original 155-long blade had it, so longer blades grow outward.
function saintSword(dual){const T=THEME_TUNING.swordsaint,h=dual?T.swordLenDual:T.swordLen;return {sw_r:30+(h-155)/2,sw_w:T.swordWidth,sw_h:h,dual:!!dual};}
// Types that wind up and dash, and types that fire projectiles (for augments that read those states).
const DASHERS=new Set(['charger','lancer','leech','chick','hound','salamander','sculptor','gatekeeper','duelist','swordsaint','stormray','crab']);
const SHOOTERS=new Set(['spitter','lancer','sickler','lantern','seeder','roller','shotbug','snail','masker','decoy','duelist','alchemist','swordsaint','forge','rootcrown','stormray','crab']);
// Roller wheel radius, matched to the head on the roller's sprite.
const WHEEL_R=26;
// Forward distance (in body radii) from the body centre to the head hub in the last windup frame of 830-roller-wheel-launch.
const ROLLER_HUB=.48;
const SAINT_WAVE_WINDUP=650;
// Each root knot's health as a share of the root crown's.
const KNOT_HP_RATIO=.2;
const SAINT_WAVE_FAN=[-36,-18,0,18,36].map(angle=>angle*DEG);
function saintWaveOrigin(e,heading){
  const radius=e.r+e.blade.r;
  return {x:e.x+Math.cos(heading)*radius,y:e.y+Math.sin(heading)*radius};
}
function startSaintDash(A,e,c){
  const T=THEME_TUNING.swordsaint;
  aimAt(e,c);e.targetId=String(c.p._id);
  e.saintDashLeft=c.dist+T.dashThrough;
  phase(e,'dashWindup',T.dashWindup,c.now);
  A.addHazard(e,{kind:'line',x:e.x,y:e.y,angle:e.facing,length:e.saintDashLeft,width:e.r*2,armAt:e.phaseUntil,until:e.phaseUntil,telegraph:true,arrow:true,rushPhase:'dashWindup'});
}
const AI={
  // Chapter 0 miniboss: alternates a telegraphed heavy charge and a 5-shot fan volley.
  vanguard(A,e,c){
    const now=c.now;
    if (e.phase==='windup'&&now>=e.phaseUntil) {
      if (e.pattern===0) {
        phase(e,'dash',520,now);
      } else {
        const base=e.facing??Math.atan2(e.aimY,e.aimX);
        for (let i=-2;i<=2;i++) {
          const a=base+i*.22;
          A.addShot(e,{x:e.x+Math.cos(a)*(e.r+8),y:e.y+Math.sin(a)*(e.r+8),vx:Math.cos(a)*350,vy:Math.sin(a)*350,r:10,kind:'spitRed',damage:dmg(A,e,11,now),until:now+2100,sourceType:'vanguard:shot'});
        }
        phase(e,'recover',850,now);
        e.nextAttack=now+1100;
      }
    } else if (e.phase==='dash'&&now>=e.phaseUntil) {
      phase(e,'recover',900,now);
      e.nextAttack=now+1100;
    } else if (e.phase==='recover'&&now>=e.phaseUntil) {
      e.phase='hunt';
      // pattern names the move in progress until it ends, so the telegraph, the move and the body sheet agree.
      e.pattern=((e.pattern||0)+1)%2;
    }
    if (e.phase==='hunt'&&now>=(e.nextAttack||0)&&reacted(A,e,now,c.dist<540)) {
      e.pattern=(e.pattern||0)%2;
      aimAt(e,c);
      if (e.pattern===0) {
        phase(e,'windup',750,now);
        A.addHazard(e,{kind:'line',x:e.x,y:e.y,angle:e.facing,length:480,width:84,armAt:now+750,until:now+750,damage:0,telegraph:true,arrow:true});
      } else {
        phase(e,'windup',650,now);
        A.addHazard(e,{kind:'cone',x:e.x,y:e.y,angle:e.facing,length:340,spread:55*DEG,armAt:now+650,until:now+650,damage:0,telegraph:true});
      }
    }
    if (e.phase==='hunt') chase(e,c);
    else if (e.phase==='dash') {e.vx=e.aimX*700*c.slow;e.vy=e.aimY*700*c.slow;}
    else stop(e);
  },
  // 01 Shellback: a front shield that turns slowly; flank it or bait the bash.
  shellback(A,e,c){
    if (e.phase==='hunt') turnToward(e,c,1.1);
    const was=e.phase;
    cycle(A,e,c,{windup:700,active:420,recover:1000,cooldown:900,ready:()=>c.dist<300,
      start:()=>A.addHazard(e,{kind:'line',x:e.x,y:e.y,angle:e.facing,length:185,width:56,armAt:c.now+700,until:c.now+700,damage:0,telegraph:true,arrow:true})});
    if (was==='active'&&e.phase==='recover') {
      // The bash ends in a crack wall across its path.
      const G=GROUND.shellWall,now=c.now,perp=(e.facing||0)+Math.PI/2;
      keepGround(A,e,'shellWall',G.cap,now);
      A.addHazard(e,{kind:'line',x:e.x-Math.cos(perp)*G.length/2,y:e.y-Math.sin(perp)*G.length/2,angle:perp,length:G.length,width:G.width,
        armAt:now+G.arm,until:now+G.arm+G.lastMs,damage:dmg(A,e,G.tick,now),tick:true,tickMs:450,effect:'slow',force:G.slow,art:'gatekeeperCrack',groundTag:'shellWall',fixedLength:true});
    }
    e.guarding=true;
    if (e.phase==='hunt') chase(e,c);
    else if(e.phase==='active'){e.vx=e.aimX*440*c.slow;e.vy=e.aimY*440*c.slow;}
    else stop(e);
  },
  lancer(A,e,c){
    const T=THEME_TUNING.lancer,now=c.now,launchOffset=e.r+10;
    if (e.phase==='dash'&&now>=e.phaseUntil) {
      e.x=e.dashToX;e.y=e.dashToY;phase(e,'windup',T.windup,now);
      const angle=Math.atan2(c.p.y-e.y,c.p.x-e.x);
      aimAt(e,{nx:Math.cos(angle),ny:Math.sin(angle)});
      const warning=A.addHazard(e,{kind:'line',x:e.x,y:e.y,angle,width:26,armAt:e.phaseUntil,until:e.phaseUntil,damage:0,telegraph:true,bar:true});
      // The spear travels the same distance for every body size.
      warning.length=launchOffset+T.speed*T.lifeMs/1000;
    } else if (e.phase==='windup'&&now>=e.phaseUntil) {
      A.addShot(e,{kind:'spear',x:e.x+e.aimX*launchOffset,y:e.y+e.aimY*launchOffset,vx:e.aimX*T.speed,vy:e.aimY*T.speed,r:13,damage:dmg(A,e,18,now),until:now+T.lifeMs,pierce:true});
      phase(e,'recover',T.unarmedMs,now);
      e.unarmed=true;e.unarmedUntil=now+T.unarmedMs;
    } else if (e.phase==='recover'&&now>=e.phaseUntil) {e.phase='hunt';e.nextAttack=now+600*(1+A.random()*(A.cooldownJitter??COOLDOWN_JITTER));}
    if (e.phase==='hunt'&&now>=(e.nextAttack||0)&&reacted(A,e,now,c.dist<T.range)) {
      const edge=worldLimit(A.mode)-e.r,curA=Math.atan2(e.y-c.p.y,e.x-c.p.x),radius=Math.max(c.dist,T.keep);
      const step=T.dashLength/radius,first=A.random()<.5?1:-1;
      e.dashToX=e.x;e.dashToY=e.y;
      let landingDist=c.dist;
      for (const side of [first,-first]) {
        const a=curA+side*step;
        const x=clamp(c.p.x+Math.cos(a)*radius,-edge,edge),y=clamp(c.p.y+Math.sin(a)*radius,-edge,edge);
        const dist=Math.hypot(x-c.p.x,y-c.p.y);
        if (dist<radius-1&&dist<=landingDist) continue;
        e.dashToX=x;e.dashToY=y;landingDist=dist;
        if (dist>=radius-1) break;
      }
      const distance=Math.hypot(e.dashToX-e.x,e.dashToY-e.y);
      e.targetId=String(c.p._id);
      phase(e,'dash',Math.max(160,distance/T.dashSpeed*1000),now);
    }
    e.unarmed=true;
    if (e.phase==='hunt') {keepRange(e,c,T.keep,70,.4);aimAt(e,c);}
    else if (e.phase==='dash') {
      const seconds=Math.max(c.dt,(e.phaseUntil-now)/1000);
      e.vx=(e.dashToX-e.x)/seconds;e.vy=(e.dashToY-e.y)/seconds;
    } else stop(e);
  },
  // 03 Sickler: the sickle flies out, pierces, and zips back along the same line.
  sickler(A,e,c){
    cycle(A,e,c,{windup:600,active:1850,recover:500,cooldown:1200,ready:()=>c.dist<420,
      start:()=>{aimAt(e,c);A.addHazard(e,{kind:'line',x:e.x,y:e.y,angle:e.facing,length:340,width:24,armAt:c.now+600,until:c.now+600,damage:0,telegraph:true,bar:true});},
      strike:()=>A.addShot(e,{kind:'sickle',x:e.x+e.aimX*(e.r+8),y:e.y+e.aimY*(e.r+8),vx:e.aimX*340,vy:e.aimY*340,r:11,
        damage:dmg(A,e,13,c.now),until:c.now+4500,returnAt:c.now+720,returnSpeed:1.9,pierce:true})});
    e.unarmed=(A.projectiles||[]).some(s=>s.kind==='sickle'&&s.sourceId===e.id&&s.until>c.now);
    if (e.phase==='hunt'||e.phase==='active') {keepRange(e,c,320,90,e.phase==='active'?.85:1);aimAt(e,c);} else stop(e);
  },
  // 04 Flea: two-step rebound leap — first landing spawns a wind gust, second rebounds after a brief crouch.
  flea(A,e,c){
    const now=c.now;
    if (e.phase==='leap') {
      const dur=Math.max(.05,(e.phaseUntil-e.leapStart)/1000);
      if (now>=e.phaseUntil) {
        const dx=e.leapToX-e.leapFromX,dy=e.leapToY-e.leapFromY,ld=Math.hypot(dx,dy)||1;
        e.x=e.leapToX;e.y=e.leapToY;stop(e);
        e.pushVx=dx/ld*240;e.pushVy=dy/ld*240;
        e.airborne=false;e.passThrough=false;
        if (!e.fleaSecond) {
          const G=GROUND.fleaGust;
          keepGround(A,e,'fleaGust',1,now);
          A.addHazard(e,{kind:'circle',x:e.x,y:e.y,r:G.r,armAt:now,until:now+2200,damage:0,effect:'push',force:G.force,onePush:true,wind:true,groundTag:'fleaGust'});
          e.fleaSecond=true;phase(e,'reboundWait',150,now);
        } else {
          e.fleaSecond=false;phase(e,'recover',900,now);
        }
      } else {
        e.vx=(e.leapToX-e.leapFromX)/dur;e.vy=(e.leapToY-e.leapFromY)/dur;
      }
      return;
    }
    if (e.phase==='reboundWait'&&now>=e.phaseUntil) {
      const lim=edgeOf(A,64),dx=c.p.x-e.x,dy=c.p.y-e.y,dist=Math.hypot(dx,dy)||1,step=Math.min(220,dist);
      e.leapToX=clamp(e.x+dx/dist*step,-lim,lim);e.leapToY=clamp(e.y+dy/dist*step,-lim,lim);
      phase(e,'windup',500,now);e.leapDur=420;aimAt(e,c);
      A.addHazard(e,{kind:'circle',x:e.leapToX,y:e.leapToY,r:64,armAt:now+500,until:now+600,damage:dmg(A,e,15,now),fx:'fleaLanding'});
      return;
    }
    if (e.phase==='recover'&&now>=e.phaseUntil) {e.phase='hunt';e.nextAttack=now+1400;}
    if (e.phase==='windup'&&now>=e.phaseUntil) {
      const dur=e.leapDur||500;
      e.phase='leap';e.leapStart=now;e.phaseUntil=now+dur;e.airborne=true;e.passThrough=true;
      e.bodyActionAt=now;e.leapFromX=e.x;e.leapFromY=e.y;
      e.vx=(e.leapToX-e.leapFromX)/(dur/1000);e.vy=(e.leapToY-e.leapFromY)/(dur/1000);
      return;
    }
    const busy=A.enemies.some(o=>o!==e&&o.type==='flea'&&o.targetId===String(c.p._id)&&(o.phase==='windup'||o.phase==='leap'||o.phase==='reboundWait'));
    if (e.phase==='hunt'&&now>=(e.nextAttack||0)&&c.dist<360&&!busy) {
      const lim=edgeOf(A,64);
      e.fleaSecond=false;e.leapDur=500;e.targetId=String(c.p._id);
      e.leapToX=clamp(c.p.x,-lim,lim);e.leapToY=clamp(c.p.y,-lim,lim);
      phase(e,'windup',650,now);aimAt(e,c);
      A.addHazard(e,{kind:'circle',x:e.leapToX,y:e.leapToY,r:64,armAt:now+650,until:now+750,damage:dmg(A,e,13,now),fx:'fleaLanding'});
    }
    if (e.phase==='hunt') {keepRange(e,c,200,80,.9);if (Math.hypot(e.vx,e.vy)>1) e.facing=Math.atan2(e.vy,e.vx);} else stop(e);
  },
  // 05 Crack shroom: drops long-lived poison patches around the player's path and teleports away.
  shroom(A,e,c){
    const S=SHROOM_PATCH;
    cycle(A,e,c,{windup:900,recover:700,cooldown:2600,ready:()=>c.dist<S.range&&A.hazardCount(e.id)<3,
      start:()=>{
        const v=A.playerVelocity?A.playerVelocity(c.p,c.now):null,a=A.random()*Math.PI*2,d=S.scatterMin+A.random()*(S.scatterMax-S.scatterMin),lim=edgeOf(A,S.r*.5);
        const x=clamp(c.p.x+(v?v.x*S.leadS:0)+Math.cos(a)*d,-lim,lim),y=clamp(c.p.y+(v?v.y*S.leadS:0)+Math.sin(a)*d,-lim,lim);
        A.addHazard(e,{kind:'circle',x,y,r:S.r,armAt:c.now+900,until:c.now+900+S.lastMs,damage:dmg(A,e,3,c.now),tick:true,tickMs:350,poison:true});
        A.addShot(e,{kind:'poison',x:e.x,y:e.y,vx:(x-e.x)/.9,vy:(y-e.y)/.9,r:9,damage:0,finite:true,until:c.now+900});
      },
      strike:()=>{
        e.tpFromX=e.x;e.tpFromY=e.y;e.tpAt=c.now;
        const curA=Math.atan2(e.y-c.p.y,e.x-c.p.x),side=A.random()<.5?1:-1;
        const a=curA+side*(1.5+A.random()*1.0),d=220+A.random()*80;
        e.x=clamp(c.p.x+Math.cos(a)*d,-edgeOf(A,150),edgeOf(A,150));e.y=clamp(c.p.y+Math.sin(a)*d,-edgeOf(A,150),edgeOf(A,150));
        e.warp=(e.warp||0)+1;
      }});
    if (e.phase==='hunt') chase(e,c);else stop(e);
  },
  // 06 Lantern jelly: closes in at 1.25x while armored, then opens (150% taken) with +/X volleys, tentacles and echo ripples.
  lantern(A,e,c){
    const now=c.now;
    if (e.pulseAt&&now>=e.pulseAt) {
      e.pulseAt=0;
      const baseA=e.volleyAngle??Math.atan2(c.ny,c.nx);
      for (let i=0;i<4;i++) {
        const a=baseA+i*Math.PI/2;
        A.addShot(e,{kind:'lantern',x:e.x+Math.cos(a)*(e.r+6),y:e.y+Math.sin(a)*(e.r+6),vx:Math.cos(a)*300,vy:Math.sin(a)*300,r:9,damage:dmg(A,e,12,now),until:now+2200});
      }
    }
    if (e.secondVolleyAt&&now>=e.secondVolleyAt) {
      e.secondVolleyAt=0;
      const baseA=(e.volleyAngle??Math.atan2(c.ny,c.nx))+Math.PI/4;
      for (let i=0;i<4;i++) {
        const a=baseA+i*Math.PI/2;
        A.addShot(e,{kind:'lantern',x:e.x+Math.cos(a)*(e.r+6),y:e.y+Math.sin(a)*(e.r+6),vx:Math.cos(a)*300,vy:Math.sin(a)*300,r:9,damage:dmg(A,e,12,now),until:now+2200});
      }
    }
    if (!e.phaseUntil||now>=e.phaseUntil) {
      if (e.phase==='open') phase(e,'closed',2200,now);
      else {
        phase(e,'open',1700,now);
        e.pulseAt=now+550;e.secondVolleyAt=now+1100;
        e.volleyAngle=Math.atan2(c.ny,c.nx);
        A.addHazard(e,{kind:'circle',x:e.x,y:e.y,r:135,armAt:now+550,until:now+700,damage:dmg(A,e,14,now),fx:'lanternTentacles'});
        const G=GROUND.lanternEcho;
        for (let i=0;i<G.beats;i++) {
          const show=now+700+G.firstMs+i*G.everyMs,arm=show+G.warnMs;
          A.addHazard(e,{kind:'circle',x:e.x,y:e.y,r:G.r,showAt:show,born:show,armAt:arm,until:arm+G.hitMs,damage:dmg(A,e,G.damage,now),echo:true,art:'resonanceRipple'});
        }
        for (let i=0;i<4;i++) {
          A.addHazard(e,{kind:'line',x:e.x,y:e.y,angle:e.volleyAngle+i*Math.PI/2,length:340,width:14,armAt:now+550,until:now+550,damage:0,telegraph:true});
          A.addHazard(e,{kind:'line',x:e.x,y:e.y,angle:e.volleyAngle+Math.PI/4+i*Math.PI/2,length:340,width:14,showAt:now+750,born:now+750,armAt:now+1100,until:now+1100,damage:0,telegraph:true});
        }
      }
    }
    e.armor=e.phase==='open'?1.5:.3;
    const s=Math.sin(now/900+e.seed);
    if (e.phase==='open') stop(e);
    else {e.vx=(c.nx*clamp((c.dist-130)/50,-1,1)-c.ny*s*.6)*c.base*1.25;e.vy=(c.ny*clamp((c.dist-130)/50,-1,1)+c.nx*s*.6)*c.base*1.25;}
  },
  // 07 Orbit leech: hops around in an orbit, then lunges invulnerably inward.
  leech(A,e,c){
    const now=c.now;e.spin=e.spin||(e.seed%2<1?1:-1);
    if (e.phase==='lunge') {
      e.vx=e.aimX*620;e.vy=e.aimY*620;e.invulnUntil=e.phaseUntil;e.passThrough=true;
      if (now>=e.phaseUntil) {e.passThrough=false;e.invulnUntil=0;phase(e,'recover',700,now);}
      return;
    }
    e.passThrough=false;
    if (e.phase==='windup'&&now>=e.phaseUntil) {phase(e,'lunge',320,now);e.invulnUntil=now+320;e.passThrough=true;return;}
    if (e.phase==='recover'&&now>=e.phaseUntil) {e.phase='hunt';e.nextAttack=now+2200;}
    if (e.phase==='hunt'&&now>=(e.nextAttack||0)&&c.dist<230) {
      const warning=e.windBrood?420:500;
      phase(e,'windup',warning,now);aimAt(e,c);e.targetId=String(c.p._id);
      A.addHazard(e,{kind:'line',x:e.x,y:e.y,angle:e.facing,length:190,width:32,armAt:now+warning,until:now+warning,damage:0,telegraph:true,arrow:true});
    }
    if (e.phase==='hunt'||e.phase==='recover') {
      const radial=clamp((c.dist-170)/60,-1,1);
      if (!e.nextHop||now>=e.nextHop) {
        const tx=c.nx*radial-c.ny*e.spin,ty=c.ny*radial+c.nx*e.spin,n=Math.hypot(tx,ty)||1;
        e.hopVx=tx/n*c.base*2.1;e.hopVy=ty/n*c.base*2.1;
        e.nextHop=now+400;
      } else {
        const d=Math.exp(-4.2*c.dt);
        e.hopVx=(e.hopVx||0)*d;e.hopVy=(e.hopVy||0)*d;
      }
      e.vx=e.hopVx;e.vy=e.hopVy;
    } else stop(e);
  },
  // Stormray fledgling: glides smoothly around the outer ring, then dives straight through the player.
  chick(A,e,c){
    const now=c.now;e.spin=e.spin||(e.seed%2<1?1:-1);
    e.passThrough=true;
    if (e.phase==='dive') {
      e.vx=e.aimX*800;e.vy=e.aimY*800;
      if (now>=e.phaseUntil) phase(e,'recover',700,now);
      return;
    }
    const inWind=e.windBrood||A.hazards.some(h=>h.wind&&h.until>now&&Math.hypot(h.x-e.x,h.y-e.y)<(h.r||220));
    if (e.phase==='windup'&&now>=e.phaseUntil) {phase(e,'dive',450,now);return;}
    if (e.phase==='recover'&&now>=e.phaseUntil) {e.phase='hunt';e.nextAttack=now+(inWind?1800:2400);}
    if (e.phase==='hunt'&&now>=(e.nextAttack||0)&&c.dist<380) {
      const warn=inWind?400:550;
      phase(e,'windup',warn,now);aimAt(e,c);e.targetId=String(c.p._id);
      A.addHazard(e,{kind:'line',x:e.x,y:e.y,angle:e.facing,length:360,width:28,armAt:now+warn,until:now+warn+450,damage:dmg(A,e,11,now),arrow:true});
      stop(e);return;
    }
    const radial=clamp((c.dist-290)/60,-1,1);
    const tx=c.nx*radial-c.ny*e.spin,ty=c.ny*radial+c.nx*e.spin,n=Math.hypot(tx,ty)||1;
    const spd=e.phase==='recover'?c.base*.65:c.base*1.15;
    e.vx=tx/n*spd;e.vy=ty/n*spd;
    if (Math.hypot(e.vx,e.vy)>1) e.facing=Math.atan2(e.vy,e.vx);
  },
  // 08 Bell ringer: an expanding ring with two opposite gaps fixed from the first warning.
  bell(A,e,c){
    const ringing=A.enemies.some(o=>o!==e&&o.type==='bell'&&o.phase==='windup');
    cycle(A,e,c,{windup:1200,recover:1600,cooldown:3200,ready:()=>c.dist<460&&!ringing,
      start:()=>{
        A.addHazard(e,{kind:'ring',x:e.x,y:e.y,from:40,to:540,band:28,gapAngle:A.random()*TAU,gapSize:75*DEG,gapCount:2,
          armAt:c.now+1200,until:c.now+2350,damage:dmg(A,e,15,c.now)});
        // The echo keeps time on three beats, spawning each bar at the player's position when that beat arrives.
        const G=GROUND.bellBar,now=c.now;
        e.bellBeats=[];
        for (let i=0;i<G.beats;i++) e.bellBeats.push(now+1200+i*G.everyMs);
      }});
    const G=GROUND.bellBar,now=c.now;
    while (e.bellBeats&&e.bellBeats.length&&now>=e.bellBeats[0]) {
      e.bellBeats.shift();
      const perp=Math.atan2(c.ny,c.nx)+Math.PI/2,arm=now+G.warnMs;
      A.addHazard(e,{kind:'line',x:c.p.x-Math.cos(perp)*G.length/2,y:c.p.y-Math.sin(perp)*G.length/2,angle:perp,length:G.length,width:G.width,
        born:now,armAt:arm,until:arm+G.hitMs,damage:dmg(A,e,G.damage,now),echo:true,art:'rhythmBar',fixedLength:true});
    }
    if (e.phase==='hunt') chase(e,c,.8);else stop(e);
  },
  // 09 Banner bearer: trails allies; its aura speeds their movement and attacks.
  banner(A,e,c){
    const ally=A.enemies.filter(o=>o!==e&&o.hp>0&&!o.part&&o.type!=='banner')
      .sort((a,b)=>Math.hypot(a.x-e.x,a.y-e.y)-Math.hypot(b.x-e.x,b.y-e.y))[0];
    if (!ally) {keepRange(e,c,320);return;}
    // Stay behind the ally, on the far side from the player.
    const bx=ally.x-c.nx*70,by=ally.y-c.ny*70,dx=bx-e.x,dy=by-e.y,d=Math.hypot(dx,dy)||1;
    const k=clamp(d/60,0,1.2);e.vx=dx/d*c.base*k;e.vy=dy/d*c.base*k;
  },
  bannerFlag(A,e,c){stop(e);if (c.now>=e.expireAt) {e.hp=0;e.silent=true;}},
  // 10 Mender: rushes to hurt allies, stands still and threads up to three of
  // them, healing a share of their max HP per second (normal 33%, elite 20%,
  // boss 1%). Any hit snaps the threads and stops healing for a while.
  mender(A,e,c){
    const now=c.now,T=MENDER;
    if (c.dist<170&&now>=(e.dashCd||0)) {
      e.dashCd=now+2600;e.linkIds=null;e.linkId=null;
      e.pushVx=-c.nx*560;e.pushVy=-c.ny*560;
      keepRange(e,c,440,100,1.2);return;
    }
    const hurt=A.enemies.filter(o=>o!==e&&o.hp>0&&o.hp<o.hpmax&&!o.part&&o.tier!=='part'&&o.type!=='mender'&&Math.hypot(o.x-e.x,o.y-e.y)<T.seekRange)
      .sort((a,b)=>a.hp/a.hpmax-b.hp/b.hpmax);
    const inReach=hurt.filter(o=>Math.hypot(o.x-e.x,o.y-e.y)<T.healRange).slice(0,3);
    if (now<(e.nextAttack||0)||!hurt.length) {e.linkIds=null;e.linkId=null;e.mending=false;keepRange(e,c,440,100,.75);return;}
    // Once threaded the mender stays put; otherwise it sprints to the most
    // wounded ally until that ally is well inside its reach.
    const goal=hurt[0],gd=Math.hypot(goal.x-e.x,goal.y-e.y);
    if (!inReach.length||(!e.mending&&gd>T.healRange*T.settle)) {
      e.linkIds=null;e.linkId=null;e.mending=false;
      const speed=c.base*T.rushSpeed;
      e.vx=(goal.x-e.x)/(gd||1)*speed;e.vy=(goal.y-e.y)/(gd||1)*speed;
      e.facing=Math.atan2(goal.y-e.y,goal.x-e.x);
      return;
    }
    e.mending=true;e.linkIds=inReach.map(o=>o.id);e.linkId=e.linkIds[0];
    stop(e);
    if (now<(e.linkHealAt||0)) return;
    e.linkHealAt=now+T.tickMs;
    const amount=t=>Math.min(t.hpmax-t.hp,Math.max(1,Math.round(t.hpmax*(T.perSecond[t.tier||'normal']??T.perSecond.elite)*T.tickMs/1000)));
    let healed=0;
    if (e.stolenUntil>now) {
      for (const t of inReach) healed+=amount(t);
      A.batch21Steal(e,healed,now);
    } else {
      for (const t of inReach) {const add=amount(t);t.hp+=add;healed+=add;}
      if (A.enemyHealed) A.enemyHealed(e,healed,now);
    }
  },
  // 11 Broodmother: lays 2-3 eggs at once (max 5 eggs + hatchlings alive per mother).
  brood(A,e,c){
    const kids=A.enemies.filter(o=>o.hp>0&&o.motherId===e.id).length;
    cycle(A,e,c,{windup:600,recover:300,cooldown:3200,ready:()=>kids<5&&c.dist<500,
      strike:()=>{
        const n=Math.min(5-kids,2+(A.random()<.5?1:0));
        const baseA=Math.atan2(-c.ny,-c.nx);
        for (let i=0;i<n;i++) {
          const a=baseA+(i-(n-1)/2)*.55,d=e.r+16;
          const egg=A.spawnPart(e,'egg',{x:clamp(e.x+Math.cos(a)*d,-edgeOf(A,150),edgeOf(A,150)),y:clamp(e.y+Math.sin(a)*d,-edgeOf(A,150),edgeOf(A,150))},c.now);
          egg.motherId=e.id;egg.hatchAt=c.now+2200;egg.keepAfterParent=true;
        }
      }});
    if (e.phase==='hunt') keepRange(e,c,260,90,.5);else stop(e);
  },
  egg(A,e,c){
    stop(e);
    if (c.now>=e.hatchAt) {
      e.hp=0;e.silent=true;
      const kid=A.spawn(null,'leech',c.now,{x:e.x,y:e.y},e.level);
      kid.xp=0;
      kid.motherId=e.motherId;
      if (e.summonerId) {
        kid.summonerId=e.summonerId;
        if (e.bossEgg) {
          A.addCombatEffect(e,'rootEggHatch',c.now,420,{r:Math.round(e.r*48/22)});
          const boss=A.byId(e.summonerId);
          if (boss) kid.hp=kid.hpmax=A.bossPartHp(boss,24);
        }
      }
    }
  },
  // 13 Magnet golem: continuous pull cone, then a wide close blast slam.
  magnet(A,e,c){
    const now=c.now;
    if (e.phase==='pull'&&now>=e.phaseUntil) {
      phase(e,'windup',800,now);
      A.addHazard(e,{kind:'circle',x:e.x,y:e.y,r:155,armAt:now+800,until:now+950,damage:dmg(A,e,20,now),blast:true,fx:'magnetSlam'});
      const armPerp=(e.facing||0)+Math.PI/2;
      for (const side of [-1,1]) A.addHazard(e,{kind:'circle',x:e.x+Math.cos(armPerp)*side*e.r*1.45,y:e.y+Math.sin(armPerp)*side*e.r*1.45,r:90,armAt:now+800,until:now+950,damage:dmg(A,e,20,now),fx:'magnetSlam',blast:true});
      const G=GROUND.magnetWall,f=e.facing||0,perp=f+Math.PI/2;
      keepGround(A,e,'magnetWall',G.cap,now);
      for (const side of [1,-1]) {
        const cx=e.x+Math.cos(f)*G.offset*side,cy=e.y+Math.sin(f)*G.offset*side;
        A.addHazard(e,{kind:'line',x:cx-Math.cos(perp)*G.length/2,y:cy-Math.sin(perp)*G.length/2,angle:perp,length:G.length,width:G.width,
          armAt:now+800,until:now+800+G.lastMs,damage:dmg(A,e,G.tick,now),tick:true,tickMs:450,effect:'slow',force:G.slow,art:'gatekeeperCrack',groundTag:'magnetWall',fixedLength:true});
      }
    }
    if (e.phase==='windup'&&now>=e.phaseUntil) {e.bodyActionAt=now;phase(e,'recover',1100,now);}
    if (e.phase==='recover'&&now>=e.phaseUntil) {e.phase='hunt';e.nextAttack=now+4500;}
    if (e.phase==='hunt') turnToward(e,c,1.4);
    if (e.phase==='hunt'&&now>=(e.nextAttack||0)&&c.dist<360) {
      phase(e,'pull',1800,now);e.targetId=String(c.p._id);
      A.addHazard(e,{kind:'cone',x:e.x,y:e.y,angle:e.facing,length:380,spread:70*DEG,armAt:now+250,until:now+1800,damage:0,effect:'pull',force:520,art:'magnetPull',fx:'magnetPull'});
    }
    if (e.phase==='hunt') chase(e,c);else stop(e);
  },
  // 14 Seeder: throws a 3-trap perpendicular thorn fence ahead of the player with slowing vine links.
  seeder(A,e,c){
    const now=c.now;
    cycle(A,e,c,{windup:700,recover:900,cooldown:2400,ready:()=>c.dist<520&&A.hazardCount(e.id)<6,
      start:()=>{
        aimAt(e,c);
        const v=A.playerVelocity?A.playerVelocity(c.p,now):null;
        const vLen=v?Math.hypot(v.x,v.y):0;
        const ax=vLen>20?v.x/vLen:c.nx,ay=vLen>20?v.y/vLen:c.ny;
        const cx=c.p.x+ax*90,cy=c.p.y+ay*90,px=-ay,py=ax,lim=edgeOf(A,64);
        const pts=[];
        for (const off of [-115,0,115]) {
          const x=clamp(cx+px*off,-lim,lim),y=clamp(cy+py*off,-lim,lim);
          pts.push({x,y});
          A.addHazard(e,{kind:'circle',x,y,fromX:e.x,fromY:e.y,r:58,armAt:now+700,until:now+7200,damage:dmg(A,e,13,now),tick:true,tickMs:1000,trap:true,art:'seedTrap'});
        }
        for (let i=0;i<2;i++) {
          const a=pts[i],b=pts[i+1],dx=b.x-a.x,dy=b.y-a.y;
          A.addHazard(e,{kind:'line',x:a.x,y:a.y,angle:Math.atan2(dy,dx),length:Math.hypot(dx,dy),width:18,armAt:now+700,until:now+7200,damage:0,effect:'slow',force:.6,art:'rootStrand',fixedLength:true});
        }
      }});
    if (e.phase==='hunt') {keepRange(e,c,350,90);aimAt(e,c);} else stop(e);
  },
  // 21 Scrap roller: rolls an unblockable wheel that re-aims for four total passes.
  roller(A,e,c){
    const own=A.projectiles.some(s=>s.sourceId===e.id&&s.owner==='enemy');
    cycle(A,e,c,{windup:700,recover:1000,cooldown:1800,ready:()=>c.dist<480&&!own,
      start:()=>{aimAt(e,c);A.addHazard(e,{kind:'line',x:e.x,y:e.y,angle:e.facing,length:240,width:WHEEL_R*2,armAt:c.now+700,until:c.now+700,damage:0,telegraph:true,arrow:true});},
      strike:()=>{
        const extra=3;
        const x=e.x+e.aimX*e.r*ROLLER_HUB,y=e.y+e.aimY*e.r*ROLLER_HUB;
        A.addShot(e,{kind:'wheel',x,y,passX:x,passY:y,vx:e.aimX*360,vy:e.aimY*360,r:WHEEL_R,damage:dmg(A,e,15,c.now),
          until:c.now+5600,pauseAt:c.now+700,rollsLeft:extra,pierce:true,unblockable:true,rollDrag:true});
      }});
    if (e.phase==='hunt') {keepRange(e,c,330,90,.85);aimAt(e,c);} else stop(e);
  },
  // 22 Glass shotbug: a five-shard fan (big strong center shard) + straight-back evasive dash.
  shotbug(A,e,c){
    const now=c.now;
    cycle(A,e,c,{windup:650,active:260,recover:700,cooldown:1400,ready:()=>c.dist<520,
      start:()=>{aimAt(e,c);for (const off of [-28,-14,0,14,28]) A.addHazard(e,{kind:'line',x:e.x,y:e.y,angle:e.facing+off*DEG,length:340,width:off===0?14:6,armAt:now+650,until:now+650,damage:0,telegraph:true});
        nodeLine(A,e,'glassLine',now,GROUND.glassLine,{effect:'slow',force:GROUND.glassLine.slow,art:'glassLine',fx:'glassLine'});},
      strike:()=>{
        e.bodyActionAt=now-90;
        for (const off of [-28,-14,0,14,28]) {
          const a=e.facing+off*DEG,center=off===0;
          A.addShot(e,{kind:'glass',x:e.x+Math.cos(a)*(e.r+6),y:e.y+Math.sin(a)*(e.r+6),vx:Math.cos(a)*(center?320:280),vy:Math.sin(a)*(center?320:280),
            r:center?15:8,damage:dmg(A,e,center?20:11,now),until:now+2400});
        }
        const da=Math.atan2(-c.ny,-c.nx)+(A.random()-.5)*.2;
        e.dashX=Math.cos(da);e.dashY=Math.sin(da);
      }});
    if (e.phase==='active') {const ex=c.now<(e.exhaustUntil||0);e.vx=ex?0:(e.dashX||0)*480;e.vy=ex?0:(e.dashY||0)*480;}
    else if (e.phase==='hunt') {keepRange(e,c,320,90);aimAt(e,c);}
    else stop(e);
  },
  // 23 Track hound: follows the player's 0.45s-ago footprint trail, accelerates on scent, and lunges ahead to cut them off.
  hound(A,e,c){
    const now=c.now;
    if (e.phase==='lunge') {
      e.houndAccelTime=0;
      e.vx=e.aimX*720;e.vy=e.aimY*720;
      if (now>=e.phaseUntil) phase(e,'recover',750,now);
      return;
    }
    if (e.phase==='windup'&&now>=e.phaseUntil) {phase(e,'lunge',240,now);return;}
    if (e.phase==='recover'&&now>=e.phaseUntil) {e.phase='hunt';e.nextAttack=now+1400;}
    if (e.phase==='hunt'&&now>=(e.nextAttack||0)&&c.dist<210) {
      const v=A.playerVelocity?A.playerVelocity(c.p,now):null;
      const vLen=v?Math.hypot(v.x,v.y):0;
      const tx=c.p.x+(vLen>20?v.x/vLen*60:0),ty=c.p.y+(vLen>20?v.y/vLen*60:0);
      const a=Math.atan2(ty-e.y,tx-e.x);
      e.facing=a;e.aimX=Math.cos(a);e.aimY=Math.sin(a);e.targetId=String(c.p._id);
      e.houndAccelTime=0;
      phase(e,'windup',420,now);
      A.addHazard(e,{kind:'line',x:e.x,y:e.y,angle:a,length:210,width:34,armAt:now+420,until:now+660,damage:dmg(A,e,13,now),arrow:true,bleed:true,fx:'houndBite'});
      stop(e);return;
    }
    if (e.phase==='hunt') {
      const trail=A.trailPoint?A.trailPoint(String(c.p._id),now-450):null;
      const tx=trail?trail.x:c.p.x,ty=trail?trail.y:c.p.y,dx=tx-e.x,dy=ty-e.y,d=Math.hypot(dx,dy)||1;
      const onScent=trail&&d<30&&now>=(e.trailSlowUntil||0);
      e.houndAccelTime=(e.houndAccelTime||0)+(c.dt||0.05);
      const t=e.houndAccelTime;
      const spd=c.base*(1+0.35*t+0.22*t*t)*(onScent?1.35:1);
      e.vx=dx/d*spd;e.vy=dy/d*spd;e.facing=Math.atan2(e.vy,e.vx);
    } else {e.houndAccelTime=0;stop(e);}
  },
  // 24 Reassembling skeleton: expanding shockwave ring from its center; core is a short finish window.
  skeleton(A,e,c){
    const now=c.now;
    if (e.phase==='core') {
      stop(e);
      if (now>=e.phaseUntil) {e.phase='hunt';e.reassembled=true;e.hp=e.hpmax=Math.round(e.fullHp*.5);e.contact=e.coreContact;}
      return;
    }
    cycle(A,e,c,{windup:850,active:450,recover:950,cooldown:1500,ready:()=>c.dist<185,
      start:()=>A.addHazard(e,{kind:'ring',x:e.x,y:e.y,from:36,to:190,band:34,gapAngle:0,gapSize:0,armAt:now+850,until:now+1300,damage:dmg(A,e,16,now),fx:'skeletonShockwave'})});
    if (e.phase==='hunt') chase(e,c);else stop(e);
  },
  // 25 Furnace salamander: long-burning fire cone (DoT) + fire-trail dashes that cut across the player's path.
  salamander(A,e,c){
    const now=c.now;
    if (e.phase==='dash') {
      e.vx=Math.cos(e.dashA)*340*c.slow;e.vy=Math.sin(e.dashA)*340*c.slow;
      e.facing=e.dashA;
      if (now>=(e.trailAt||0)) {
        e.trailAt=now+140;
        A.addHazard(e,{kind:'circle',x:e.x,y:e.y,r:24,armAt:now,until:now+2800,damage:dmg(A,e,2,now),tick:true,dot:true,fire:true,trail:true});
      }
      if (now>=e.phaseUntil) {e.phase='hunt';e.nextSpecial=now+3500+A.random()*1500;}
      return;
    }
    cycle(A,e,c,{windup:800,active:900,recover:1000,cooldown:2400,ready:()=>c.dist<230,
      // The fan starts at the mouth, not the body centre.
      start:()=>{aimAt(e,c);A.addHazard(e,{kind:'cone',x:e.x+Math.cos(e.facing)*e.r*.8,y:e.y+Math.sin(e.facing)*e.r*.8,angle:e.facing,length:220,spread:75*DEG,armAt:now+800,until:now+5800,damage:dmg(A,e,3,now),tick:true,dot:true,fire:true});}});
    if (e.phase==='hunt') {
      if (now>=(e.nextSpecial||0)) {
        e.dashA=salamanderDashAngle(A,e,c);phase(e,'dash',550,now);return;
      }
      keepRange(e,c,155,60,.45);aimAt(e,c);
      // A salamander holding range does not stack puddles on one spot.
      if (now>=(e.trailAt||0)&&!(Math.hypot(e.x-(e.trailX??Infinity),e.y-(e.trailY??Infinity))<14&&now<(e.trailHoldUntil||0))) {
        e.trailAt=now+320;e.trailX=e.x;e.trailY=e.y;e.trailHoldUntil=now+2200;
        A.addHazard(e,{kind:'circle',x:e.x,y:e.y,r:22,armAt:now,until:now+2800,damage:dmg(A,e,2,now),tick:true,dot:true,fire:true,trail:true});
      }
    } else stop(e);
  },
  // 26 Mud sculptor: raises heavy breakable pillars, dashes to a pillar and shoves it forward with inertia.
  sculptor(A,e,c){
    const now=c.now,pillars=A.enemies.filter(o=>o.hp>0&&o.parentId===e.id&&o.type==='pillar');
    if (e.phase==='pushDash') {
      const target=A.byId(e.launchPillarId);
      if (!target) {e.launchPillarId=null;phase(e,'recover',500,now);stop(e);return;}
      const dx=target.x-e.x,dy=target.y-e.y,d=Math.hypot(dx,dy)||1;
      if (d<=e.r+target.r+8||now>=e.phaseUntil) {
        const a=e.launchAngle;
        target.slideVx=Math.cos(a)*680;target.slideVy=Math.sin(a)*680;
        target.slideUntil=now+750;target.slideDmg=dmg(A,e,18,now);target.hitIds=[];
        target.slideAttack={sourceType:e.type,vfx:e.variant,secondVfx:e.secondVariant,variantPower:e.power};
        e.launchPillarId=null;phase(e,'recover',700,now);e.nextSpecial=now+4200;
        stop(e);return;
      }
      e.vx=dx/d*440*c.slow;e.vy=dy/d*440*c.slow;e.facing=Math.atan2(dy,dx);
      return;
    }
    if (e.phase==='hunt'&&pillars.length&&now>=(e.nextSpecial||0)&&c.dist<520) {
      const p=pillars[0],dx=c.p.x-p.x,dy=c.p.y-p.y,a=Math.atan2(dy,dx);
      e.launchPillarId=p.id;e.launchAngle=a;
      phase(e,'pushDash',550,now);
      // The arrow ends where the sliding pillar stops (680 px/s, drag 3.2/s, 0.75 s) plus its body.
      A.addHazard(e,{kind:'line',x:p.x,y:p.y,angle:a,length:Math.round(680/3.2*(1-Math.exp(-3.2*.75)))+p.r,width:p.r*2,armAt:now+550,until:now+550,damage:0,telegraph:true,arrow:true});
      return;
    }
    cycle(A,e,c,{windup:900,recover:500,cooldown:2600,ready:()=>pillars.length<4&&c.dist<450,
      start:()=>{
        const a=Math.atan2(c.ny,c.nx)+(A.random()-.5)*1.4,d=Math.min(c.dist*.5,160);
        e.buildX=e.x+Math.cos(a)*d;e.buildY=e.y+Math.sin(a)*d;
        A.addHazard(e,{kind:'circle',x:e.buildX,y:e.buildY,r:26,armAt:now+1000,until:now+1000,damage:0,marker:true});
      },
      strike:()=>{
        const blocked=[...A.enemies].some(o=>o.hp>0&&Math.hypot(o.x-e.buildX,o.y-e.buildY)<o.r+28)||A.lastPlayers.some(p=>Math.hypot(p.x-e.buildX,p.y-e.buildY)<(p.r||25)+28);
        e.bodyActionAt=now;
        if (!blocked) {const p=A.spawnPart(e,'pillar',{x:e.buildX,y:e.buildY},now);p.expireAt=now+11000;if (!e.nextSpecial) e.nextSpecial=now+2200;}
      }});
    if (e.phase==='hunt') keepRange(e,c,280,90,.5);else stop(e);
  },
  pillar(A,e,c){
    if (e.slideUntil&&c.now<e.slideUntil) {
      const drag=Math.exp(-3.2*c.dt);
      e.x=clamp(e.x+e.slideVx*c.dt,-edgeOf(A,100),edgeOf(A,100));
      e.y=clamp(e.y+e.slideVy*c.dt,-edgeOf(A,100),edgeOf(A,100));
      e.slideVx*=drag;e.slideVy*=drag;
      e.vx=e.slideVx;e.vy=e.slideVy;
      for (const p of c.players) {
        const id=String(p._id);
        if (e.hitIds&&e.hitIds.includes(id)) continue;
        if (enemyTouchesPlayer(e,p)&&A.canReceiveHit(id,c.now)) {
          e.hitIds.push(id);
          A.pendingPillarDamage=A.pendingPillarDamage||[];
          A.pendingPillarDamage.push({id,amount:e.slideDmg||18,source:'sculptor:pillar',sourceId:e.parentId,knockback:A.attackKnockback(e.slideVx,e.slideVy)});
          A.markRevenge(id,e.parentId,c.now,e.slideAttack,p);
        }
      }
    } else {
      if (e.slideUntil) pillarMud(A,A.byId(e.parentId),e.x,e.y,c.now);
      e.slideUntil=0;e.slideVx=0;e.slideVy=0;delete e.slideAttack;stop(e);
    }
    if (c.now>=e.expireAt) {e.hp=0;e.silent=true;}
  },
  debris(A,e,c){stop(e);if (c.now>=e.expireAt) {e.hp=0;e.silent=true;}},
  sabreBlade(A,e){stop(e);},
  marshalGate(A,e){stop(e);},
  rubbleWall(A,e,c){stop(e);if (e.expireAt&&c.now>=e.expireAt) {e.hp=0;e.silent=true;}},
  herald(A,e,c){
    const now=c.now;
    if (e.phase==='signal') {
      keepRange(e,c,360,90,.6);e.vx*=.3;e.vy*=.3; // slows while signalling so the player can interrupt
      if (now>=e.phaseUntil) {
        e.phase='hunt';e.nextAttack=now+9000;
        const a=Math.atan2(e.y-c.p.y,e.x-c.p.x),x=clamp(c.p.x+Math.cos(a)*520,-edgeOf(A,150),edgeOf(A,150)),y=clamp(c.p.y+Math.sin(a)*520,-edgeOf(A,150),edgeOf(A,150));
        e.arriveAt=now+1300;e.arriveX=x;e.arriveY=y;
      }
      return;
    }
    if (e.arriveAt&&now>=e.arriveAt) {
      e.arriveAt=0;e.bodyActionAt=now;
      e.callCount=(e.callCount||0)+1;
      const count=Math.min(5,1+e.callCount);
      for (let i=0;i<count;i++) {
        const a=i*TAU/count,d=count>1?34:0;
        const pick=A.random()<.1?ELITES[Math.floor(A.random()*ELITES.length)]:A.pickType(null,['herald']);
        const reinforcement=A.spawn(c.p,pick,now,{x:clamp(e.arriveX+Math.cos(a)*d,-edgeOf(A,150),edgeOf(A,150)),y:clamp(e.arriveY+Math.sin(a)*d,-edgeOf(A,150),edgeOf(A,150))},e.level);
        reinforcement.xp=0;
      }
    }
    if (!e.arriveAt&&now>=(e.nextAttack||0)&&c.dist<480) {phase(e,'signal',1500,now);e.bodyActionAt=now;return;}
    keepRange(e,c,360,90,.6);if (e.arriveAt) {e.vx*=10;e.vy*=10;}
  },
  // 28 Balloon porter: starts with 2 balloons, grows 1 every 3s (max 5); hits pop balloons first.
  balloon(A,e,c){
    const now=c.now,list=A.enemies.filter(o=>o.hp>0&&o.parentId===e.id&&o.type==='balloonPart'),balloons=list.length;
    const regrowMs=THEME_TUNING.balloon.regrowMs;
    // The next balloon inflates over regrowMs (inflate 0..1 is drawn by the client);
    // any hit on the balloon enemy deflates it and starts over (balloonDamaged).
    if (!e.regrowAt||balloons>=5) e.regrowAt=now+regrowMs;
    if (now>=e.regrowAt) {
      e.regrowAt=now+regrowMs;
      const b=A.spawnPart(e,'balloonPart',{x:e.x,y:e.y-e.r-16},now);
      b.side=list.filter(o=>o.side===-1).length<=list.filter(o=>o.side===1).length?-1:1;
      followParent(A,b,now,0);
    }
    e.inflate=balloons>=5?0:Math.round(Math.min(1,Math.max(0,1-(e.regrowAt-now)/regrowMs))*100)/100;
    e.speedScale=(e.baseSpeedScale||1)*(balloons?1+.2*balloons:.6);
    e.passThrough=balloons>0;e.airborne=balloons>0;
    if (now>=(e.nextAttack||0)&&balloons&&c.dist<420) {
      e.nextAttack=now+2600;
      list.forEach((b,i)=>{
        const a=A.random()*TAU,d=40+A.random()*60;
        A.addHazard(e,{kind:'circle',x:c.p.x+Math.cos(a)*d,y:c.p.y+Math.sin(a)*d,fromX:b.x,fromY:b.y,r:56,armAt:now+900+i*350,until:now+1050+i*350,damage:dmg(A,e,14,now),bomb:true,blastArt:'balloonBomb'});
      });
    }
    if (balloons) keepRange(e,c,180,80,.8);else chase(e,c);
  },
  balloonPart(){},
  // 29 Frost snail: alternates between an ice-strip shell slide and a telegraphed frost mortar.
  snail(A,e,c){
    const now=c.now;
    if (e.phase==='slide') {
      e.vx=e.aimX*420;e.vy=e.aimY*420;
      if (now>=e.phaseUntil) {stop(e);phase(e,'recover',900,now);}
      return;
    }
    if (e.phase==='windup') {
      stop(e);
      if (now>=e.phaseUntil) {
        if (e.snailSlide) {
          phase(e,'slide',650,now);
          A.addHazard(e,{kind:'line',x:e.x,y:e.y,angle:e.facing,length:270,width:64,armAt:now,until:now+5000,damage:0,effect:'slow',force:.5,frost:true,fixedLength:true});
        } else {
          e.phase='hunt';e.snailFrostCd=now+4500;
        }
      }
      return;
    }
    if (e.phase==='recover'&&now>=e.phaseUntil) {e.phase='hunt';e.snailFrostCd=now+4500;}
    if (now>=(e.nextAttack||0)) e.nextAttack=now+A.addFrostTrail(e,now);
    if (e.phase==='hunt'&&now>=(e.snailFrostCd||0)) {
      const doSlide=!e.snailLastSlide&&c.dist<340;
      if (doSlide) {
        e.snailLastSlide=true;e.snailSlide=true;aimAt(e,c);phase(e,'windup',550,now);
        A.addHazard(e,{kind:'line',x:e.x,y:e.y,angle:e.facing,length:270,width:64,armAt:now+550,until:now+1200,damage:dmg(A,e,11,now),arrow:true,frost:true});
        return;
      }
      if (c.dist>=220&&c.dist<460) {
        e.snailLastSlide=false;e.snailSlide=false;aimAt(e,c);phase(e,'windup',650,now);
        const slowed=c.p.slowUntil>now,lim=edgeOf(A,145),tx=clamp(c.p.x,-lim,lim),ty=clamp(c.p.y,-lim,lim);
        A.addHazard(e,{kind:'circle',x:tx,y:ty,fromX:e.x,fromY:e.y,r:145,armAt:now+650,until:now+5650,damage:dmg(A,e,slowed?15:9,now),tick:false,effect:'slow',force:.5,frost:true});
        return;
      }
    }
    if (e.phase==='hunt') chase(e,c,.8);else stop(e);
  },
  // 30 Mask decoy: spawns 2 invulnerable decoys symmetrically around the player; all 3 roam, keep spacing, share HP bar, and fire straight shots.
  masker(A,e,c){
    const now=c.now,T=THEME_TUNING.masker,decoys=A.enemies.filter(o=>o.hp>0&&o.parentId===e.id&&o.maskDecoy);
    if (!e.maskInit) {
      e.maskInit=true;
      const baseA=Math.atan2(e.y-c.p.y,e.x-c.p.x);
      e.maskRingA=baseA;
      for (const slot of [1,2]) {
        const a=baseA+slot*TAU/3;
        const decoy=A.spawnPart(e,'decoy',{x:clamp(c.p.x+Math.cos(a)*T.ringRadius,-edgeOf(A,150),edgeOf(A,150)),y:clamp(c.p.y+Math.sin(a)*T.ringRadius,-edgeOf(A,150),edgeOf(A,150))},now);
        decoy.maskDecoy=true;decoy.maskSlot=slot;
      }
    }
    if (e.phase==='hunt'&&c.dist>=T.minShotRange&&decoys.length===2&&now>=(e.maskDashAt||0)&&!(e.maskDashUntil>now)) {
      e.maskRingA+=MASK_DASH_TURN;
      const offsets=[e,...decoys].map(actor=>{
        const angle=e.maskRingA+(actor===e?0:actor.maskSlot)*TAU/3;
        return {actor,x:Math.cos(angle)*T.ringRadius,y:Math.sin(angle)*T.ringRadius,edge:edgeOf(A,actor.r)};
      });
      // Translate the whole triangle at arena edges to keep its three sides equal.
      const centerX=clamp(c.p.x,Math.max(...offsets.map(o=>-o.edge-o.x)),Math.min(...offsets.map(o=>o.edge-o.x)));
      const centerY=clamp(c.p.y,Math.max(...offsets.map(o=>-o.edge-o.y)),Math.min(...offsets.map(o=>o.edge-o.y)));
      let longest=0;
      e.maskDashTargets=offsets.map(o=>{
        const x=centerX+o.x,y=centerY+o.y;
        longest=Math.max(longest,Math.hypot(x-o.actor.x,y-o.actor.y));
        return {id:o.actor.id,x,y};
      });
      e.maskDashWarnUntil=now+T.maskDashWarnMs;
      e.maskDashUntil=e.maskDashWarnUntil+longest/T.maskDashSpeed*1000;
      e.maskDashAt=now+T.maskDashEveryMs;
    }
    maskShoot(A,e,c,e);
    if (maskDashMove(e,c,e)) return;
    if (e.phase==='hunt') {
      e.maskRingA+=c.dt*.2;
      maskRingSteer(e,c,e.maskRingA);
      aimAt(e,c);
    } else stop(e);
  },
  decoy(A,e,c){
    const now=c.now;
    if ((e.maestroPhantom||e.maestroBait)&&now>=e.expireAt){e.hp=0;e.silent=true;return;}
    if (e.maestroPhantom) {stop(e);return;}
    const boss=A.byId(e.parentId);
    if (!boss) return;
    maskShoot(A,e,c,boss);
    if (maskDashMove(e,c,boss)) return;
    if (e.phase==='hunt') {
      if (e.maskDecoy&&Number.isFinite(boss.maskRingA)) maskRingSteer(e,c,boss.maskRingA+(e.maskSlot||1)*TAU/3);
      else {
        const mates=A.enemies.filter(o=>o.hp>0&&o!==e&&(o.id===boss.id||o.parentId===boss.id));
        keepRange(e,c,240,80,.7);
        for (const o of mates) {
          const rx=e.x-o.x,ry=e.y-o.y,rd=Math.hypot(rx,ry)||1;
          if (rd<180) {const f=(180-rd)/180*c.base*.9;e.vx+=rx/rd*f;e.vy+=ry/rd*f;}
        }
      }
      aimAt(e,c);
    } else stop(e);
  },

  // 15 Chain warden: plants up to 5 permanent stakes with warning slams, whips chains matching stake count, and slams in an expanding ring.
  warden(A,e,c){
    const now=c.now,stakes=A.enemies.filter(o=>o.hp>0&&o.parentId===e.id&&o.type==='stake');
    if (now<(e.vulnerableUntil||0)) e.armor=1.5;else e.armor=1;
    if (e.pendingStake&&now>=e.pendingStake.at) {
      const stake=A.spawnPart(e,'stake',{x:e.pendingStake.x,y:e.pendingStake.y},now);
      if (stake) stake.hp=stake.hpmax=120;
      e.pendingStake=null;
    }
    if (!e.pendingStake&&stakes.length<5&&now>=(e.regrowAt||0)) {
      const side=(e.stakeSide=-(e.stakeSide||1));
      const a=Math.atan2(c.ny,c.nx)+side*(.8+A.random()*.6),d=150+A.random()*90;
      const sx=clamp(c.p.x+Math.cos(a)*d,-edgeOf(A,150),edgeOf(A,150)),sy=clamp(c.p.y+Math.sin(a)*d,-edgeOf(A,150),edgeOf(A,150));
      e.pendingStake={x:sx,y:sy,at:now+700};
      A.addHazard(e,{kind:'circle',x:sx,y:sy,r:65,armAt:now+700,until:now+850,damage:dmg(A,e,24,now),chain:true,art:'wardenStakeSlam',fx:'wardenStakeSlam'});
      e.regrowAt=now+(stakes.length<2?2200:3800);
    }
    cycle(A,e,c,{windup:750,active:600,recover:650,cooldown:1350,ready:()=>c.dist<600&&(stakes.length>0||c.dist<165),
      start:()=>{
        if (c.dist<165) {
          A.addHazard(e,{kind:'ring',x:e.x,y:e.y,from:20,to:185,band:34,gapAngle:0,gapSize:0,armAt:now+350,until:now+750,damage:dmg(A,e,20,now),chain:true});
          return;
        }
        for (let i=0;i<stakes.length;i++) {
          const s1=stakes[Math.floor(A.random()*stakes.length)];
          const other=stakes.length>=2&&A.random()<.6?stakes[Math.floor(A.random()*stakes.length)]:e;
          const s2=other===s1?e:other;
          const dx=s2.x-s1.x,dy=s2.y-s1.y;
          s1.pulseUntil=now+1750;
          if (s2&&s2.type==='stake') s2.pulseUntil=now+1750;
          A.addHazard(e,{kind:'line',x:s1.x,y:s1.y,angle:Math.atan2(dy,dx),length:Math.hypot(dx,dy),width:42,armAt:now+750,until:now+1750,damage:dmg(A,e,8,now),tick:true,tickMs:400,chain:true,anchorId:s1.id,endId:s2===e?e.id:undefined});
        }
      }});
    if (e.phase==='hunt') keepRange(e,c,200,90,.55);else stop(e);
  },
  // 16 Twin gatekeepers alternate a shield role and siege patterns, then leave a breakable rift core.
  gatekeeper(A,e,c){
    const now=c.now,partner=A.byId(e.pairId),twin=partner?.phase==='core'?null:partner,solo=!twin;
    e.maxBossHp=e.maxBossHp||e.hpmax;
    if (e.phase==='core') {
      stop(e);e.passThrough=true;e.guard=false;e.guarding=false;e.contact=0;e.hidden=true;
      if (now>=e.coreUntil) {
        e.phase='hunt';e.tier='boss';e.r=SPECS.gatekeeper.r;e.contact=Math.round(14*(e.power||1));e.hidden=false;e.passThrough=false;
        e.hpmax=e.maxBossHp;e.hp=Math.max(1,Math.round(e.maxBossHp*.25));e.coreUsed=true;e.nextAttack=now+500;
        A.addCombatEffect(e,'gateRiftRevival',now,400,{r:e.r*1.35});
      }
      return;
    }
    e.hidden=false;e.enraged=!partner;
    if (solo) {
      if(e.role==='guard'){
        e.phase='hunt';e.passThrough=false;A.cancelHazards(e.id,h=>h.armAt>now&&h.art!=='gatekeeperChain');
      }
      e.role='attack';e.guard=false;
      if(e.enraged)for(const flag of A.enemies)if(flag.parentId===e.id&&flag.gateFlag&&flag.hp>0){flag.hp=0;flag.silent=true;}
    }
    else if (now>=(e.roleSwapAt||0)) {
      const myD=c.dist,twinD=Math.hypot(c.p.x-twin.x,c.p.y-twin.y);let guard=myD<=twinD?e:twin;
      let guardStreak=guard.id===e.lastGuardId?(e.guardStreak||0)+1:0;
      if(guardStreak>=2){guard=guard===e?twin:e;guardStreak=0;}
      const attacker=guard===e?twin:e;e.lastGuardId=twin.lastGuardId=guard.id;e.guardStreak=twin.guardStreak=guardStreak;
      const changed=!e.roleInitialized||guard.role!=='guard'||attacker.role!=='attack';
      if(changed){
        for(const body of [guard,attacker]){
          A.cancelHazards(body.id,h=>h.armAt>now&&h.art!=='gatekeeperChain');
          body.phase='hunt';body.passThrough=false;
        }
      }
      guard.role='guard';attacker.role='attack';guard.guard=true;attacker.guard=false;
      e.roleInitialized=twin.roleInitialized=true;
      const combined=e.hp+twin.hp,enraged=combined<(e.maxBossHp+(twin.maxBossHp||twin.hpmax))*.5,period=enraged?5500:7000;
      e.roleSwapAt=twin.roleSwapAt=now+period;
      if (changed) {
        for(const old of A.enemies)if((old.parentId===guard.id||old.parentId===attacker.id)&&old.gateFlag&&old.hp>0){old.hp=0;old.silent=true;}
        const flag=A.spawnPart(guard,'bannerFlag',{x:guard.x,y:guard.y},now);
        flag.expireAt=now+10000;flag.parentId=guard.id;flag.gateFlag=true;
        flag.hp=flag.hpmax=A.bossPartHp(guard,25);
      }
      if (enraged) {
        const a=Math.atan2(twin.y-e.y,twin.x-e.x),dist=Math.max(260,Math.hypot(twin.x-e.x,twin.y-e.y)+160);
        const sx=e.x-Math.cos(a)*80,sy=e.y-Math.sin(a)*80;
        A.addHazard(e,{kind:'line',x:sx,y:sy,angle:a,length:dist,width:52,armAt:now+850,until:now+1050,damage:dmg(A,e,20,now),art:'gatekeeperTwinWave',fx:'gateTwinResonance'});
        const cols=(A.bossRing?.boss==='gatekeeper'&&A.bossRing.obstacles)||[];
        const ex=sx+Math.cos(a)*dist,ey=sy+Math.sin(a)*dist,dx=ex-sx,dy=ey-sy,len2=dx*dx+dy*dy||1;
        for (const col of cols) {
          const t=Math.max(0,Math.min(1,((col.x-sx)*dx+(col.y-sy)*dy)/len2));
          const px=sx+dx*t,py=sy+dy*t;
          if (Math.hypot(col.x-px,col.y-py)<=(col.r||42)+26) {
            const perp=a+Math.PI/2;
            A.addHazard(e,{kind:'line',x:col.x-Math.cos(perp)*180,y:col.y-Math.sin(perp)*180,angle:perp,length:360,width:38,armAt:now+500,until:now+700,damage:dmg(A,e,16,now),art:'gatekeeperCross'});
          }
        }
      }
    }
    const flags=A.enemies.filter(o=>o.hp>0&&o.gateFlag&&o.expireAt>now),flagBoost=flags.some(f=>Math.hypot(f.x-e.x,f.y-e.y)<240);
    if (e.role==='guard'&&!solo) {
      e.guard=now>=(e.guardDisabledUntil||0);e.guarding=e.guard;e.armor=1;e.speedScale=flagBoost?1.25:.85;
      const guardReady=e.phase==='hunt'&&now>=(e.nextSpecial||0);
      const pursuit=guardReady&&c.dist>=420;
      if (guardReady&&!pursuit) {
        e.nextSpecial=now+(flagBoost?4000:5000);aimAt(e,c);
        e.targetId=String(c.p._id);
        A.addHazard(e,{kind:'cone',x:e.x,y:e.y,angle:e.facing,length:340,spread:65*DEG,armAt:now+750,until:now+750,damage:0,telegraph:true,art:'gatekeeperMagnet'});
        A.addHazard(e,{kind:'cone',x:e.x,y:e.y,angle:e.facing,length:340,spread:65*DEG,armAt:now+750,until:now+1550,damage:0,effect:'pull',force:460,art:'gatekeeperMagnet'});
        phase(e,'guardPull',1550,now);stop(e);return;
      }
      if (pursuit||e.phase==='guardPull'&&now>=e.phaseUntil) {
        if(pursuit)e.nextSpecial=now+(flagBoost?4000:5000);
        aimAt(e,c);phase(e,'guardCharge',550,now);
        e.targetId=String(c.p._id);e.guardPursuitLength=pursuit?c.dist+50:0;stop(e);
        A.addHazard(e,{kind:'line',x:e.x,y:e.y,angle:e.facing,length:e.guardPursuitLength||260,width:54,armAt:e.phaseUntil,until:e.phaseUntil,damage:0,telegraph:true,arrow:true,art:'gatekeeperCharge'});return;
      }
      if (e.phase==='guardCharge') {
        if (now>=e.phaseUntil) {
          const duration=e.guardPursuitLength?e.guardPursuitLength/480*1000:Math.min(500,Math.max(180,c.dist/480*1000));
          phase(e,'guardRush',duration,now);e.dashEndAt=now+duration;e.bodyActionAt=now;
          A.addHazard(e,{kind:'line',x:e.x,y:e.y,angle:e.facing,length:e.guardPursuitLength||260,width:54,armAt:now,until:e.dashEndAt,damage:dmg(A,e,18,now),effect:'push',force:180,art:'gatekeeperCharge',fx:'gatekeeperCharge'});
        }
        else {stop(e);return;}
      }
      if (e.phase==='guardRush') {
        e.passThrough=true;
        e.vx=e.aimX*480;e.vy=e.aimY*480;
        if (now>=e.dashEndAt) {e.passThrough=false;e.phase='recover';e.phaseUntil=now+900;e.guardDisabledUntil=e.phaseUntil;e.guard=false;e.guarding=false;e.speedScale=1;}
        return;
      }
      if(e.phase==='recover'&&now>=e.phaseUntil){e.phase='hunt';e.nextSpecial=Math.max(e.nextSpecial||0,now+500);}
      if (e.phase==='hunt') chase(e,c,c.dist>=420?2:.95);else stop(e);
      return;
    }
    e.guard=false;e.guarding=false;e.speedScale=e.enraged?1.45:flagBoost?1.25:1;
    if(e.enraged){
      e.armor=e.phase==='recover'?1.35:1;
      if(e.phase==='enrageDashWindup'&&now>=e.phaseUntil){
        const duration=Math.max(180,Math.hypot(e.dashToX-e.x,e.dashToY-e.y)/1100*1000);
        e.dashFromX=e.x;e.dashFromY=e.y;phase(e,'enrageDash',duration,now);e.dashEndAt=now+duration;
        A.addHazard(e,{kind:'line',x:e.x,y:e.y,angle:Math.atan2(e.dashToY-e.y,e.dashToX-e.x),length:Math.hypot(e.dashToX-e.x,e.dashToY-e.y),width:58,armAt:now,until:now+duration,damage:dmg(A,e,24,now),effect:'push',force:240,art:'gatekeeperCharge',fx:'gatekeeperCharge'});
      }
      if(e.phase==='enrageDash'){
        e.passThrough=true;
        const dx=e.dashToX-e.x,dy=e.dashToY-e.y,d=Math.hypot(dx,dy)||1;
        if(now>=e.dashEndAt||d<28){e.x=e.dashToX;e.y=e.dashToY;e.passThrough=false;A.addHazard(e,{kind:'circle',x:e.x,y:e.y,r:110,armAt:now,until:now+160,damage:dmg(A,e,16,now),blast:true,art:'gatekeeperSlam'});phase(e,'recover',1300,now);e.vulnerableUntil=now+1300;}
        else {e.vx=dx/d*1100;e.vy=dy/d*1100;}
        return;
      }
      if(e.phase==='enrageCrossWindup'&&now>=e.phaseUntil){
        const p=e.slamPoint;e.bodyActionAt=now;
        A.addHazard(e,{kind:'circle',x:p.x,y:p.y,r:130,armAt:now,until:now+160,damage:dmg(A,e,22,now),blast:true,art:'gatekeeperSlam'});
        for(const a of [Math.PI/4,3*Math.PI/4])A.addHazard(e,{kind:'line',x:p.x-Math.cos(a)*240,y:p.y-Math.sin(a)*240,angle:a,length:480,width:38,armAt:now+150,until:now+350,damage:dmg(A,e,18,now),art:'gatekeeperCross'});
        phase(e,'recover',1300,now);e.vulnerableUntil=now+1300;
      }
      if(e.phase==='recover'&&now>=e.phaseUntil){e.phase='hunt';e.nextAttack=Math.max(e.nextAttack||0,now+300);}
      if(e.phase==='hunt'&&now>=(e.nextAttack||0)){
        e.enragePattern=(e.enragePattern||0)+1;
        if(e.enragePattern%2===0){
          const point=A.bossDestination(e,c.p.x,c.p.y,130);e.slamPoint=point;
          e.nextAttack=now+3600;phase(e,'enrageCrossWindup',800,now);
          A.addHazard(e,{kind:'circle',...point,r:130,armAt:now+800,until:now+800,damage:0,telegraph:true,art:'gatekeeperSlam'});
          for(const a of [Math.PI/4,3*Math.PI/4])A.addHazard(e,{kind:'line',x:point.x-Math.cos(a)*240,y:point.y-Math.sin(a)*240,angle:a,length:480,width:38,armAt:now+800,until:now+800,damage:0,telegraph:true,art:'gatekeeperCross'});
        }else{
          aimAt(e,c);e.targetId=String(c.p._id);
          const distance=Math.max(200,c.dist+80),to=A.bossDestination(e,e.x+e.aimX*distance,e.y+e.aimY*distance,e.r);
          e.dashToX=to.x;e.dashToY=to.y;e.aimX=to.x-e.x;e.aimY=to.y-e.y;const aimLength=Math.hypot(e.aimX,e.aimY)||1;e.aimX/=aimLength;e.aimY/=aimLength;e.facing=Math.atan2(e.aimY,e.aimX);
          e.passThrough=false;e.nextAttack=now+3600;phase(e,'enrageDashWindup',650,now);
          A.addHazard(e,{kind:'line',x:e.x,y:e.y,angle:e.facing,length:aimLength,width:58,armAt:now+650,until:now+650,damage:0,telegraph:true,arrow:true,art:'gatekeeperCharge'});
        }
      }
      if(e.phase==='enrageDashWindup'||e.phase==='enrageCrossWindup')stop(e);
      else if(e.phase==='hunt')chase(e,c);
      else stop(e);
      return;
    }
    e.armor=e.phase==='recover'?1.35:1;
    if (e.phase==='recover'&&now>=e.phaseUntil) {e.phase='hunt';e.nextAttack=Math.max(e.nextAttack||0,now+500);}
    if (e.phase==='windup'&&now>=e.phaseUntil) {
      if (e.pattern===0) {
        e.bodyActionAt=now;
        const p=e.slamPoint;A.addHazard(e,{kind:'circle',x:p.x,y:p.y,r:130,armAt:now,until:now+160,damage:dmg(A,e,22,now),art:'gatekeeperSlam'});
        for (const a of [0,Math.PI/2]) A.addHazard(e,{kind:'line',x:p.x-Math.cos(a)*240,y:p.y-Math.sin(a)*240,angle:a,length:480,width:38,armAt:now+150,until:now+350,damage:dmg(A,e,16,now),art:'gatekeeperCross'});
        e.vulnerableUntil=now+1600;phase(e,'recover',1600,now);
      } else {
        for (const p of e.stakePoints||[]) {
          const stake=A.spawnPart(e,'stake',p,now);stake.gateStake=true;stake.expireAt=now+12000;
          stake.hp=stake.hpmax=A.bossPartHp(e,240);stake.stakePairId=e.stakePairId;
        }
        const pts=e.stakePoints||[];
        if (pts.length===2) A.addHazard(e,{kind:'line',x:pts[0].x,y:pts[0].y,angle:Math.atan2(pts[1].y-pts[0].y,pts[1].x-pts[0].x),length:Math.hypot(pts[1].x-pts[0].x,pts[1].y-pts[0].y),width:16,armAt:now,until:now+12000,damage:dmg(A,e,16,now),tick:true,tickMs:600,bounceWall:true,hitSlow:{ms:1000,factor:.4},art:'gatekeeperChain'});
        phase(e,'recover',650,now);
      }
      return;
    }
    if (e.phase==='hunt'&&now>=(e.nextAttack||0)&&c.dist<520) {
        e.pattern=((e.pattern??-1)+1)%2;
      if (e.pattern===0) {
        const point=A.bossDestination(e,c.p.x,c.p.y,130);e.slamPoint=point;
        phase(e,'windup',800,now);e.nextAttack=now+(flagBoost?3600:4500);
        A.addHazard(e,{kind:'circle',...point,r:130,armAt:now+800,until:now+800,damage:0,telegraph:true,art:'gatekeeperSlam'});
        for(const a of [0,Math.PI/2])A.addHazard(e,{kind:'line',x:point.x-Math.cos(a)*240,y:point.y-Math.sin(a)*240,angle:a,length:480,width:38,armAt:now+800,until:now+800,damage:0,telegraph:true,art:'gatekeeperCross'});
      } else {
        const a=Math.atan2(c.ny,c.nx),points=[];
        for(const side of [-1,1])points.push(A.bossDestination(e,c.p.x+Math.cos(a+side*Math.PI/2)*180,c.p.y+Math.sin(a+side*Math.PI/2)*180,18));
        e.stakePoints=points;phase(e,'windup',750,now);e.nextAttack=now+6500;
        const activeStakes=A.enemies.filter(o=>o.hp>0&&o.parentId===e.id&&o.gateStake).length;
        e.stakePoints=points.slice(0,Math.max(0,Math.min(2,4-activeStakes)));e.stakePairId=`${e.id}-${now}`;
        e.stakePoints.forEach(p=>A.addHazard(e,{kind:'circle',...p,r:55,armAt:now+750,until:now+900,damage:dmg(A,e,15,now),blast:true,art:'gatekeeperStake'}));
        e.nextAttack=now+(flagBoost?5200:6500);
      }
    }
    if (e.phase==='hunt') chase(e,c,1);else stop(e);
  },
  // 17 Swordmaster duelist: cycles through 4 sword techniques (crescent sweep, iai dash slash, 3-way blade waves, full-moon ring).
  duelist(A,e,c){
    const T=THEME_TUNING.duelist,now=c.now;
    e.armor=1;
    e.passThrough=e.phase==='dash';
    if (e.phase==='dash') {
      e.vx=e.aimX*T.dashSpeed;e.vy=e.aimY*T.dashSpeed;
      if (now>=e.phaseUntil) {e.passThrough=false;phase(e,'recover',650,now);}
      return;
    }
    // The slash keeps its first fan; the dash and the waves track for half the windup, then lock.
    if (e.phase==='windup'&&now<e.phaseUntil&&e.tech!==0) {
      if (e.phaseUntil-now>T.dashWindup/2) aimAt(e,c);
      for (const h of A.hazards) {
        if (h.sourceId!==e.id||h.armAt<=now) continue;
        h.x=e.x;h.y=e.y;h.angle=e.facing+(h.trackOff||0);
      }
    }
    if (e.phase==='windup'&&now>=e.phaseUntil) {
      if (e.tech===1) {phase(e,'dash',420,now);e.passThrough=true;return;}
      if (e.tech===2) {
        for (const off of [-22,0,22]) {
          const a=e.facing+off*DEG;
          A.addShot(e,{kind:'sabreWave',x:e.x+Math.cos(a)*(e.r+14),y:e.y+Math.sin(a)*(e.r+14),vx:Math.cos(a)*T.waveSpeed,vy:Math.sin(a)*T.waveSpeed,r:11,damage:dmg(A,e,T.waveDamage,now),until:now+1200,red:true,pierce:true});
        }
      }
      phase(e,'recover',650,now);stop(e);return;
    }
    if (e.phase==='recover'&&now>=e.phaseUntil) {e.phase='hunt';e.nextAttack=now+900;}
    if (e.phase==='hunt'&&now>=(e.nextAttack||0)&&c.dist<T.range) {
      const tech=(e.pattern=((e.pattern??-1)+1)%3);
      e.tech=tech;aimAt(e,c);e.targetId=String(c.p._id);
      if (tech===0) {
        phase(e,'windup',T.dashWindup,now);
        A.addHazard(e,{kind:'cone',x:e.x,y:e.y,angle:e.facing,length:T.slashLength,spread:T.slashSpread,armAt:now+T.dashWindup,until:now+T.dashWindup+350,damage:dmg(A,e,T.slashDamage,now),sweep:true,redSabre:true});
      } else if (tech===1) {
        phase(e,'windup',T.dashWindup,now);
        A.addHazard(e,{kind:'line',x:e.x,y:e.y,angle:e.facing,length:T.dashLength,width:T.dashWidth,armAt:now+T.dashWindup,until:now+T.dashWindup+420,damage:dmg(A,e,T.dashDamage,now),arrow:true,redSabre:true});
      } else {
        phase(e,'windup',T.dashWindup,now);
        for (const off of [-22,0,22]) A.addHazard(e,{kind:'line',x:e.x,y:e.y,angle:e.facing+off*DEG,trackOff:off*DEG,length:340,width:18,armAt:now+T.dashWindup,until:now+T.dashWindup,damage:0,telegraph:true,bar:true});
      }
    }
    if (e.phase==='hunt') keepRange(e,c,210,80,.85);else stop(e);
  },
  // 18 Orbit alchemist: a quick closing ring with a fixed exit + periodic inaccurate 6-potion bursts.
  alchemist(A,e,c){
    const now=c.now;
    if (e.phase==='windup'&&(e.brewDamage||0)>=e.hpmax*.18) {
      e.brewDamage=0;A.cancelHazards(e.id);phase(e,'recover',1800,now);
    }
    if (now>=(e.nextSpecial||0)&&c.dist<540&&e.phase!=='recover') {
      e.nextSpecial=now+3200;e.burstLeft=6;e.burstAt=now;
    }
    if ((e.burstLeft||0)>0&&now>=(e.burstAt||0)&&e.phase!=='recover') {
      e.burstLeft--;e.burstAt=now+120;e.bodyActionAt=now;
      const kinds=['potionG','potionR','potionB'];
      const kind=kinds[(e.orbTurn=(e.orbTurn||0)+1)%3];
      const a=Math.atan2(c.ny,c.nx)+(A.random()-.5)*1.1,spd=220+A.random()*110;
      A.addShot(e,{kind,x:e.x+Math.cos(a)*(e.r+8),y:e.y+Math.sin(a)*(e.r+8),vx:Math.cos(a)*spd,vy:Math.sin(a)*spd,r:10,damage:dmg(A,e,12,now),until:now+2400});
    }
    cycle(A,e,c,{windup:850,active:450,recover:1200,cooldown:3000,ready:()=>c.dist<460,
      start:()=>{e.brewDamage=0;A.addHazard(e,{kind:'ring',x:c.p.x,y:c.p.y,from:360,to:25,band:24,gapAngle:A.random()*TAU,gapSize:34*DEG,armAt:now+150,until:now+1300,damage:dmg(A,e,16,now),art:'potionSplash'});}});
    e.brewing=e.phase==='windup';
    if (e.phase==='hunt') keepRange(e,c,300,90,.6);else stop(e);
  },

  // Bell-tower blade dancer (swordsaint theme): a thrown blade that flies out and
  // comes back, always followed by a spin the moment it is caught, and a separate
  // close-range spin on its own cooldown. While the blade is out the dancer is
  // unarmed and takes 130% damage (the saint's blade recall).
  bladedancer(A,e,c){
    const T=THEME_TUNING.bladedancer,now=c.now;
    const wave=A.projectiles.find(s=>s.sourceId===e.id&&s.kind==='sabreWave'&&s.owner==='enemy'&&s.until>now);
    const jitter=ms=>ms*(1+A.random()*(A.cooldownJitter??COOLDOWN_JITTER));
    const halfBlade=BLADEDANCER_SWORD_LENGTH/2;
    const spinOuter=()=>clamp(c.dist,halfBlade,T.spinR)+halfBlade;
    const spinArea=(length=spinOuter())=>({kind:'cone',x:e.x,y:e.y,angle:e.facing,from:length-BLADEDANCER_SWORD_LENGTH,length,spread:TAU,followSource:true,followActive:true});
    const spin=(armAt,length)=>A.addHazard(e,{...spinArea(length),armAt,until:armAt+300,damage:dmg(A,e,T.spinDamage,now),sweep:true,redSabre:true});
    const dance=()=>{e.bladeDanceAt=now;e.bladeDanceUntil=now+300;};
    e.unarmed=!!wave;e.armor=wave?T.waveTaken:1;
    // The warning shows while the blade flies home, so the spin starts on the catch with no windup.
    // It leaves the close spin's cooldown alone.
    if (e.catchSpin&&(!wave||wave.homeward)) {
      let warning=A.hazards.find(h=>h.sourceId===e.id&&h.catchWarning&&h.until>0);
      if (!warning) {
        e.catchWarnAt=now;
        e.catchSpinR=spinOuter();
        warning=A.addHazard(e,{...spinArea(e.catchSpinR),armAt:now+T.catchWarnMs,until:now+T.catchWarnMs,damage:0,telegraph:true,catchWarning:true});
      }
      const homeMs=wave?Math.hypot(wave.x-e.x,wave.y-e.y)/Math.max(1,Math.hypot(wave.vx,wave.vy))*1000:0;
      const spinAt=Math.max(now+homeMs,e.catchWarnAt+T.catchWarnMs);
      if (!wave&&now>=spinAt) {warning.until=0;e.catchSpin=false;spin(now,e.catchSpinR);dance();}
      else {warning.armAt=Math.max(spinAt,now+50);warning.until=warning.armAt;}
    }
    const busy=!!wave||e.catchSpin||e.bladeDanceUntil>now,spinReady=now>=(e.spinReadyAt||0);
    cycle(A,e,c,{windup:550,recover:700,
      ready:()=>{
        if (busy) return false;
        if (spinReady&&c.dist<T.spinR+20) {e.pattern=0;return true;}
        if (now>=(e.throwReadyAt||0)&&c.dist<420) {e.pattern=1;return true;}
        return false;
      },
      start:()=>{
        aimAt(e,c);
        if (!e.pattern) spin(now+550);
        else A.addHazard(e,{kind:'line',x:e.x,y:e.y,angle:e.facing,length:330,width:30,armAt:now+550,until:now+550,damage:0,telegraph:true,bar:true});
      },
      strike:()=>{
        if (!e.pattern) {
          dance();
          e.spinReadyAt=now+jitter(T.spinCooldownMs);
          // Leave a gap after a spin before the next throw.
          e.throwReadyAt=Math.max(e.throwReadyAt||0,now+1600);
          return;
        }
        A.addShot(e,{kind:'sabreWave',x:e.x+e.aimX*(e.r+14),y:e.y+e.aimY*(e.r+14),vx:e.aimX*T.waveSpeed,vy:e.aimY*T.waveSpeed,r:13,
          damage:dmg(A,e,T.waveDamage,now),until:now+6000,returnAt:now+T.waveReturnMs,turnMs:T.waveTurnMs,returnSpeed:1.2,catchable:true,pierce:true,red:true});
        e.catchSpin=true;
        e.throwReadyAt=now+jitter(T.throwCooldownMs);
      }});
    if (e.phase==='hunt') {
      if (c.dist>420) chase(e,c,1.25);else keepRange(e,c,busy||spinReady?120:300,80,.7);
      e.facing=Math.atan2(c.ny,c.nx);
    } else stop(e);
  },
  // Bellows smith (forge theme): hammer slam with a lava crack, spark
  // fan; every attack adds heat, and at 3 heat it vents steam and cools down
  // for 1.4 s taking 160% damage (the forge's heat cycle in small).
  smith(A,e,c){
    const now=c.now;e.heat=e.heat||0;
    e.armor=e.phase==='cooled'?1.6:1;
    if (e.sparkAt&&now>=e.sparkAt) {
      e.sparkAt=0;
      for (let i=-2;i<=2;i++) {const a=e.facing+i*13*DEG;A.addShot(e,{kind:'spark',x:e.x+Math.cos(a)*(e.r+6),y:e.y+Math.sin(a)*(e.r+6),vx:Math.cos(a)*320,vy:Math.sin(a)*320,r:14,damage:dmg(A,e,11,now),until:now+10000,finite:true,swattable:true,bouncesLeft:99});}
    }
    if (e.phase!=='hunt'&&now<e.phaseUntil) {stop(e);return;}
    if (e.phase==='vent') {phase(e,'cooled',1400,now);e.heat=0;stop(e);return;}
    if (e.phase!=='hunt') {e.phase='hunt';e.nextAttack=now+700*(1+A.random()*(A.cooldownJitter??COOLDOWN_JITTER));}
    if (now>=(e.nextAttack||0)&&reacted(A,e,now,c.dist<360)) {
      aimAt(e,c);e.targetId=String(c.p._id);
      if (e.heat>=3) {
        phase(e,'vent',600+700,now);
        A.addHazard(e,{kind:'cone',x:e.x,y:e.y,angle:e.facing,length:260,spread:50*DEG,armAt:now+600,until:now+1300,damage:dmg(A,e,10,now),tick:true,fire:true,art:'flameJet',fx:'smithSteamVent'});
        return;
      }
      e.heat++;
      if (!e.pattern) {
        const arm=now+650;
        A.addHazard(e,{kind:'circle',x:c.p.x,y:c.p.y,r:70,armAt:arm,until:arm+150,damage:dmg(A,e,18,now),blast:true,art:'forgeSlam',fx:'smithHammerSlam'});
        A.addCombatEffect(e,'smithHammerSlam',now,640,{x:c.p.x,y:c.p.y,r:70,delay:650});
        A.addHazard(e,{kind:'line',x:e.x,y:e.y,angle:e.facing,length:Math.min(420,c.dist+140),width:26,armAt:arm+120,until:arm+1300,damage:dmg(A,e,6,now),tick:true,tickMs:400,fire:true,art:'forgeFlame',fx:'smithLavaCrack',clipWalls:true,followSource:true,followActive:true});
        phase(e,'windup',900,now);
      } else {
        for (let i=-2;i<=2;i++) {const a=e.facing+i*13*DEG;A.addHazard(e,{kind:'line',x:e.x,y:e.y,angle:a,length:280,width:10,armAt:now+450,until:now+450,damage:0,telegraph:true});}
        e.sparkAt=now+450;phase(e,'windup',800,now);
      }
      e.pattern=e.pattern?0:1;
      return;
    }
    keepRange(e,c,170,80,.5);
  },
  // Scrap gunner (forge theme): bank shot off pillars/walls, then a crossing twin shot; lava marks the first bounces.
  // Angles, muzzle and bounce paths are fixed at the windup start, so the telegraph is the flight.
  scrapper(A,e,c){
    const T=THEME_TUNING.scrapper,now=c.now;
    const slagOut=A.projectiles.some(s=>s.kind==='slag'&&s.owner==='enemy'&&s.sourceId===e.id&&s.until>now);
    const partners=A.enemies.filter(o=>o.hp>0&&o.id!==e.id&&o.type==='scrapper');
    const fan=e.pattern===2;
    const split=!fan&&(e.pattern===1||(c.dist<T.closeRange&&(e.splitStreak||0)<2));
    const windup=fan?750:split?T.splitWindup:T.bankWindup;
    cycle(A,e,c,{windup,recover:e.isFan?1050:e.isSplit?T.splitRecover:T.bankRecover,cooldown:e.isFan?2100:e.isSplit?T.splitCooldown:T.bankCooldown,
      // A second gunner waits until the first one's windup is a little old.
      ready:()=>!slagOut&&c.dist<(fan?460:split?T.splitRange:T.bankRange)&&!partners.some(o=>o.scrapWindupAt>now-T.packGapMs),
      start:()=>{
        aimAt(e,c);
        e.isFan=fan;e.isSplit=split;e.scrapWindupAt=now;
        if (fan) {
          e.fanAngle=e.facing;
          for (const off of [-18*DEG,0,18*DEG]) {
            A.addHazard(e,{kind:'line',x:e.x,y:e.y,angle:e.facing+off,length:320,width:22,armAt:now+windup,until:now+windup,damage:0,telegraph:true});
          }
          const lim=edgeOf(A,75),px=clamp(e.x+Math.cos(e.facing)*150,-lim,lim),py=clamp(e.y+Math.sin(e.facing)*150,-lim,lim);
          A.addHazard(e,{kind:'circle',x:px,y:py,r:72,armAt:now+windup,until:now+windup+4000,damage:dmg(A,e,4,now),tick:true,tickMs:400,fire:true});
          return;
        }
        const R=split?T.splitR:T.bankR,lavaR=split?T.splitLavaR:T.bankLavaR;
        // The shot is drawn with addShot's big scaling and a frenzy-shortened windup.
        const shotR=Math.round(R*(e.big?e.r/SPECS.scrapper.r:1)),delay=Math.round(windup*(frenzied(e)?FRENZY_WINDUP:1));
        const plans=split?pickScrapperSplit(A,e,c,T,shotR,delay,now):[pickScrapperBank(A,e,c,T,shotR,delay,now)];
        e.shotPlans=plans.map(p=>({angle:p.angle,x:p.origin.x,y:p.origin.y}));
        if (!split) {e.bankHitId=plans[0].segs[0]?.obstacleId;e.bankAngle=plans[0].angle;e.bankObsId=plans[0].obsId;e.bankObsAt=now;}
        for (const plan of plans) {
          for (const seg of plan.segs) {
            const dx=seg.x2-seg.x1,dy=seg.y2-seg.y1,len=Math.hypot(dx,dy);
            if (len>4) A.addHazard(e,{kind:'line',x:seg.x1,y:seg.y1,angle:Math.atan2(dy,dx),length:Math.round(len),width:R*2,armAt:now+windup,until:now+windup,damage:0,telegraph:true,fixedLength:true});
          }
          if (plan.segs[0]&&plan.segs[0].bounced) A.addHazard(e,{kind:'circle',x:plan.segs[0].x2,y:plan.segs[0].y2,r:lavaR,armAt:now+windup,until:now+windup,damage:0,telegraph:true});
        }
      },
      strike:()=>{
        if (e.isFan) {
          e.bodyActionAt=now-100;
          const base=e.fanAngle??e.facing;
          for (const off of [-18*DEG,0,18*DEG]) {
            const a=base+off;
            A.addShot(e,{kind:'slag',x:e.x+Math.cos(a)*(e.r+10),y:e.y+Math.sin(a)*(e.r+10),vx:Math.cos(a)*300,vy:Math.sin(a)*300,r:14,
              damage:dmg(A,e,15,now),until:now+2100,finite:true,unblockable:true});
          }
          e.isFan=false;e.splitStreak=0;e.pattern=0;
          return;
        }
        const sp=!!e.isSplit,damage=dmg(A,e,sp?T.splitDamage:T.bankDamage,now);
        const lava={r:sp?T.splitLavaR:T.bankLavaR,arm:sp?T.splitLavaArm:T.bankLavaArm,last:sp?T.splitLavaMs:T.bankLavaMs,
          damage:dmg(A,e,sp?T.splitLavaTick:T.bankLavaTick,now),tag:'scrapLava',cap:partners.length?T.lavaCapPack:T.lavaCapSolo,
          debounceMs:T.lavaDebounceMs,minDist:T.lavaMinDist};
        for (const p of e.shotPlans||[]) {
          const speed=sp?T.splitSpeed:T.bankSpeed;
          A.addShot(e,{kind:'slag',x:p.x,y:p.y,vx:Math.cos(p.angle)*speed,vy:Math.sin(p.angle)*speed,r:sp?T.splitR:T.bankR,damage,
            until:now+(sp?T.splitMs:T.bankMs),finite:true,pierce:true,unblockable:true,bouncesLeft:sp?T.splitBounces:T.bankBounces,
            bounceLava:lava,...(sp?{lavaBouncesLeft:1}:{})});
        }
        e.shotPlans=null;
        e.splitStreak=sp?(e.splitStreak||0)+1:0;
        e.pattern=sp?2:1;
      }});
    if (e.phase==='hunt') {keepRange(e,c,T.keep,90,.7);aimAt(e,c);}
    else {stop(e);if (e.phase==='windup') {e.pushVx=0;e.pushVy=0;}}
  },
  // Thorn gardener (rootcrown theme): plants two saplings that shoot binding
  // vines; each living sapling cuts its damage taken by 25%. With both broken it
  // takes 150% for 4 s, and new saplings grow back 8 s later (the crown's knots).
  gardener(A,e,c){
    const now=c.now,saplings=A.enemies.filter(o=>o.hp>0&&o.parentId===e.id&&o.type==='sapling');
    const plant=()=>{for (const side of [-1,1]) {const a=(e.facing||0)+side*1.9,lim=edgeOf(A,120);
      A.spawnPart(e,'sapling',{x:clamp(e.x+Math.cos(a)*110,-lim,lim),y:clamp(e.y+Math.sin(a)*110,-lim,lim)},now);}};
    if (!e.planted) {e.planted=true;e.facing=Math.atan2(c.ny,c.nx);plant();return;}
    if (!saplings.length&&!e.exposedUntil) {e.exposedUntil=now+4000;e.regrowAt=now+8000;}
    if (e.regrowAt&&now>=e.regrowAt) {e.exposedUntil=0;e.regrowAt=0;plant();}
    e.armor=now<(e.exposedUntil||0)?1.5:1-.25*saplings.length;
    cycle(A,e,c,{windup:700,recover:800,cooldown:1500,ready:()=>c.dist<480,
      start:()=>{
        aimAt(e,c);
        for (let i=0;i<3;i++) {
          const a=TAU*i/3+A.random(),d=i?85:0,arm=now+700+i*110;
          A.addHazard(e,{kind:'circle',x:c.p.x+Math.cos(a)*d,y:c.p.y+Math.sin(a)*d,r:48,angle:a,armAt:arm,until:arm+340,damage:dmg(A,e,14,now),root:true,blast:true,art:'thornBurst'});
        }
      }});
    if (e.phase==='hunt') keepRange(e,c,280,90,.5);else stop(e);
  },
  sapling(A,e,c){
    stop(e);
    const now=c.now;
    if (now>=(e.nextAttack||0)&&c.dist<460) {
      e.nextAttack=now+4200+A.random()*1400;
      const a=Math.atan2(c.p.y-e.y,c.p.x-e.x);
      A.addHazard(e,{kind:'line',x:e.x,y:e.y,angle:a,length:220,width:24,armAt:now+600,until:now+3600,damage:dmg(A,e,6,now),effect:'slow',force:.15,root:true,art:'rootStrand'});
    }
  },
  // Bog root (rootcrown theme): a slow heavy walker that lays three slowing
  // bogs around the player, then sends a binding root path along the ground
  // toward them. After the path it rests 1.2 s taking 130% damage.
  bogroot(A,e,c){
    const now=c.now;
    e.armor=e.phase==='recover'&&e.pattern===0?1.3:1;
    cycle(A,e,c,{windup:750,recover:1200,cooldown:1400,ready:()=>c.dist<(e.pattern?520:460),
      start:()=>{
        aimAt(e,c);
        if (!e.pattern) {
          for (let i=0;i<3;i++) {
            const a=i*TAU/3+A.random(),d=i?110:0;
            A.addHazard(e,{kind:'circle',x:c.p.x+Math.cos(a)*d,y:c.p.y+Math.sin(a)*d,r:110,angle:a,armAt:now+650,until:now+4650,damage:0,effect:'slow',force:.5,art:'rootBog',fx:'rootcrownBog'});
          }
        } else {
          for (let i=0;i<6;i++) {
            const d=e.r+30+i*68;
            const x=e.x+e.aimX*d,y=e.y+e.aimY*d,arm=now+750+i*130;
            // 뿌리 왕관과 같은 원형 분출 시트로 그린다(고리 스프라이트 위에 원을 덧그리지 않음).
            A.addHazard(e,{kind:'circle',x,y,r:38,angle:e.facing,armAt:arm,until:arm+150,damage:dmg(A,e,16,now),root:true,blast:true,art:'rootBurst',fx:'rootPathBurst'});
            A.addCombatEffect(e,'rootPathBurst',now,420,{x,y,r:38,angle:e.facing,delay:arm-now});
          }
        }
      },
      strike:()=>{e.pattern=e.pattern?0:1;}});
    if (e.phase==='hunt') chase(e,c,.9);else stop(e);
  },

  // Pendulum guard (swordsaint theme): turns slowly and sweeps a 150° fan in
  // front of it with a heavy pendulum axe, starting on the player's side. The
  // back is open, and it stands still while it recovers.
  pendulum(A,e,c){
    const T=THEME_TUNING.pendulum,now=c.now;
    cycle(A,e,c,{windup:T.windup,active:T.active,recover:T.recover,cooldown:T.cooldown,ready:()=>c.dist<T.range,
      start:()=>{
        e.aimX=Math.cos(e.facing);e.aimY=Math.sin(e.facing);
        const reverse=angleDiff(Math.atan2(c.ny,c.nx),e.facing)>0;
        A.addHazard(e,{kind:'cone',x:e.x,y:e.y,angle:e.facing,length:T.length,spread:T.spread,armAt:now+T.windup,until:now+T.windup+T.active,
          damage:dmg(A,e,T.damage,now),sweep:true,sweepReverse:reverse||undefined,fx:'pendulumAxe',
          scar:weaponScar(A,e,'pendulumScar',now,{effect:'slow',force:GROUND.pendulumScar.slow})});
      }});
    if (e.phase==='hunt') {
      turnToward(e,c,T.turn);
      const speed=c.dist>T.range*.7?c.base*Math.max(0,Math.cos(angleDiff(Math.atan2(c.ny,c.nx),e.facing))):0;
      e.vx=Math.cos(e.facing)*speed;e.vy=Math.sin(e.facing)*speed;
    } else stop(e);
  },
  // Clockwork hand (swordsaint theme): 3 alternating swings (60/90/120 deg, each longer than the last). Each swing starts where
  // the one before it ended, at that same moment, and the head turns along. Then the hand spins on to the player and is thrown
  // like a boomerang. The hand never rests: each swing's area shows while the swing before it is still moving. At the far end the hand stops and its two tips carve facing
  // arc scars, ( ), before it returns (carveClockScar).
  clockhand(A,e,c){
    const T=THEME_TUNING.clockhand,now=c.now;
    // Hazards are made up to `lead` ms early and shown at showAt, so the hand never blinks out between two snapshots.
    // addHazard shortens a frenzied enemy's warning from now; this shortens it by the same share from showAt.
    const announce=(h,showAt,warn)=>{
      const full=showAt+warn,made=A.addHazard(e,{...h,showAt,born:showAt,armAt:full,until:full,stopWithOwner:true});
      made.armAt=warn>0&&full>now?showAt+Math.round(warn*(made.armAt-now)/(full-now)):full;made.until=made.armAt;
      return made;
    };
    const hand={kind:'cone',x:e.x,y:e.y,from:SPECS.clockhand.r,bladeArt:'clockhand'};
    // `start` and `end` are blade angles relative to the aim.
    const swing=(st,start,showAt,warn)=>{
      const k=st.swings.length,reverse=k%2===1,end=start+(reverse?-1:1)*T.spreads[k];
      const h=announce({...hand,angle:st.aim+(start+end)/2,length:CLOCKHAND.lengths[k],spread:T.spreads[k],
        damage:dmg(A,e,T.longDmg,now),sweepReverse:reverse||undefined},showAt,warn);
      if (k) {
        // Arms exactly when the swing before ends. That swing was already shortened for a frenzied enemy.
        h.armAt=showAt+warn;
        // The hand turns back on the spot, so a player it just hit is not hit again at once.
        h.regripIds=st.swings[k-1].h.hitIds;h.regripUntil=h.armAt+T.regripMs;
      } else st.rate=(h.armAt-showAt)/warn;
      h.until=h.armAt+Math.round(T.swingMs[k]*st.rate);
      // Scaled like the length, which addHazard enlarges for a giant.
      h.growFrom=(k?CLOCKHAND.lengths[k-1]:CLOCKHAND.start)*h.length/CLOCKHAND.lengths[k];
      st.swings.push({h,start,end,armAt:h.armAt,until:h.until});
    };
    const active=T.swingMs.reduce((sum,ms)=>sum+ms,0)+T.throwWarn+250;
    cycle(A,e,c,{windup:T.windup,active,recover:T.recover,cooldown:T.cooldown,ready:()=>c.dist<T.range&&!e.unarmed,
      start:()=>{
        aimAt(e,c);
        const st={aim:e.facing,startedAt:now,swings:[],hold:null};
        CLOCK_SWINGS.set(e,st);swing(st,-T.spreads[0]/2,now,T.windup);
      }});
    const st=CLOCK_SWINGS.get(e);
    if (st&&(e.phase==='windup'||e.phase==='active')) {
      const first=st.swings[0],last=st.swings[st.swings.length-1];
      const span=(from,to)=>clamp((now-from)/Math.max(1,to-from),0,1);
      e.facing=st.aim+T.headShare*first.start*span(st.startedAt,first.armAt);
      for (const s of st.swings) {
        if (now<=s.until) {s.h.x=e.x;s.h.y=e.y;}
        if (now>=s.armAt) e.facing=st.aim+T.headShare*(s.start+(s.end-s.start)*swingEase(span(s.armAt,s.until)));
      }
      const hold=st.hold;
      if (hold) {
        hold.h.x=e.x;hold.h.y=e.y;
        e.facing=hold.face+hold.faceTurn*span(hold.from,hold.throwAt);
        if (!hold.thrown&&now>=hold.throwAt) {
          hold.thrown=true;
          const stopped=hold.warning.until===0,heading=hold.angle+hold.turn*span(hold.from,hold.until);
          hold.h.until=0;
          if (!stopped) {
            const outMs=T.throwOutMs,flight=outMs+T.throwSettleMs,r=CLOCKHAND.hold*hold.scale;
            // The spin starts at the held angle and reaches the start of the scar arcs, tip or hilt first, when it begins to cut.
            const turns=flight/T.spinMs,off=-T.throwScarArc/2-heading-turns;
            const spinMs=flight/(turns+off-Math.PI*Math.round(off/Math.PI));
            A.addShot(e,{kind:'clockhand',sourceType:'clockhand',x:e.x+hold.dx*r,y:e.y+hold.dy*r,
              vx:hold.dx*T.throwSpeed,vy:hold.dy*T.throwSpeed,r:14,baseR:14,sizeScale:hold.scale,baseScale:hold.scale,maxScale:T.throwMaxScale,
              launchedAt:now,outMs,returnAt:now+outMs,settleMs:T.throwSettleMs,carveAt:now+flight,returnSpeed:1.35,pierce:true,
              spinFrom:heading,spinAngle:heading,spinMs,damage:dmg(A,e,T.throwDmg,now),until:now+outMs*2+1500,
              scar:{lastMs:T.throwScarMs,arc:T.throwScarArc,mark:{kind:'ring',band:T.throwScarBand,angle:0,gapCount:2,damage:dmg(A,e,T.throwScarDmg,now),tick:true,tickMs:500,art:'clockScar',effect:'slow',force:.7}}});
          }
        }
      } else if (st.swings.length<T.steps) {
        if (now>=last.until-T.lead) {
          // Only the first swing has a warning; follow-up swings start immediately when the previous swing ends.
          const showAt=Math.max(now,last.until);
          swing(st,last.end,showAt,0);
        }
      } else if (now>=last.until-T.lead) {
        const showAt=Math.max(now,last.until);
        // A giant's third swing is already scaled; the thrown hand is the same hand.
        const scale=last.h.length/CLOCKHAND.lengths[T.steps-1],size=CLOCKHAND.length*T.throwMaxScale;
        const target=Math.atan2(c.ny,c.nx),angle=st.aim+last.end,face=st.aim+T.headShare*last.end;
        e.aimX=c.nx;e.aimY=c.ny;
        // The warning reaches as far as the hand does but is drawn narrower than the hand's full circle.
        const length=CLOCKHAND.hold*scale+T.throwSpeed*(T.throwOutMs+T.throwSettleMs/2)/1000+size*scale/2;
        const warning=announce({kind:'line',x:e.x,y:e.y,angle:target,length:Math.round(length),fixedLength:true,width:T.throwWarnWidth,
          roundEnds:true,telegraph:true,followSource:true},showAt,T.throwWarn);
        // Harmless: the hand spins on in the direction of the third swing and points at the player when it is thrown.
        // It outlasts the warning, still turning, until the shot replaces it.
        const until=warning.armAt+T.lead;
        let aimTurn=angleDiff(target,angle);
        while (aimTurn<T.holdTurnMin) aimTurn+=Math.PI*2;
        const turn=aimTurn*(until-showAt)/Math.max(1,warning.armAt-showAt);
        const h=A.addHazard(e,{...hand,angle:angle+turn/2,length:CLOCKHAND.lengths[T.steps-1],spread:turn,
          showAt,born:showAt,stopWithOwner:true});
        h.armAt=showAt;h.until=until;
        st.hold={h,warning,scale,angle,turn,face,faceTurn:angleDiff(target,face),dx:c.nx,dy:c.ny,from:showAt,throwAt:warning.armAt,until,thrown:false};
      }
    } else if (e.phase==='hunt'||e.phase==='recover') CLOCK_SWINGS.delete(e);
    e.unarmed=(A.projectiles||[]).some(s=>s.kind==='clockhand'&&s.sourceId===e.id&&s.until>now);
    e.wound=e.phase==='windup'||e.phase==='active';
    if (e.phase==='hunt') keepRange(e,c,T.keep,60,.9);else stop(e);
  },
  // Clocktower judge (swordsaint elite): the saint's thrust and its two-gap
  // shockwave ring at elite size. One gap always faces the middle of the field.
  clockJudge(A,e,c){
    const T=THEME_TUNING.clockJudge,now=c.now,ring=e.pattern===1;
    // The pattern flips when the attack lands, so the active/recover lengths read the one just used.
    const used=e.phase==='active'||e.phase==='recover'?!ring:ring;
    cycle(A,e,c,{windup:ring?T.ringWindup:T.thrustWindup,active:used?T.ringMs:T.thrustMs,recover:used?T.ringRecover:T.thrustRecover,cooldown:T.cooldown,
      ready:()=>c.dist<(ring?T.ringRange:T.thrustRange),
      start:()=>{
        aimAt(e,c);
        if (ring) {
          const plungeY=e.y+88;
          A.addHazard(e,{kind:'ring',x:e.x,y:plungeY,followSource:true,followOffsetX:0,followOffsetY:88,from:T.ringFrom,to:T.ringTo,band:T.ringBand,gapAngle:Math.atan2(-plungeY,-e.x),gapSize:T.ringGap,gapCount:2,
            armAt:now+T.ringWindup,until:now+T.ringWindup+T.ringMs,damage:dmg(A,e,T.ringDamage,now),style:'clockJudgeShockwave'});
        } else {
          A.addHazard(e,{kind:'line',x:e.x,y:e.y,angle:e.facing,length:T.thrustLength,width:T.thrustWidth,sizeScale:1.6,armAt:now+T.thrustWindup,until:now+T.thrustWindup+T.thrustMs,
            damage:dmg(A,e,T.thrustDamage,now),bar:true,bladeArt:'clockJudge',hitSlow:{ms:T.slowMs,factor:T.slowFactor}});
        }
      },
      strike:()=>{e.pattern=ring?0:1;}});
    if (e.phase==='hunt') keepRange(e,c,T.keep,80,.7);else stop(e);
  },
  // Ember bellows (forge theme): inhales briefly, then exhales a close fire cone and a pressurized flame line.
  bellows(A,e,c){
    const T=THEME_TUNING.bellows,now=c.now;
    cycle(A,e,c,{windup:T.windup,active:T.active,recover:T.recover,cooldown:T.cooldown,ready:()=>c.dist<T.range,
      start:()=>{
        aimAt(e,c);
        A.addHazard(e,{kind:'cone',x:e.x,y:e.y,angle:e.facing,length:T.coneLength,spread:T.coneSpread,armAt:now,until:now+T.windup,damage:0,effect:'pull',force:T.pullForce});
        A.addHazard(e,{kind:'cone',x:e.x,y:e.y,angle:e.facing,length:T.coneLength,spread:T.coneSpread,armAt:now+T.windup,until:now+T.windup+T.active,damage:dmg(A,e,T.coneDamage,now),fire:true});
        const sx=e.x+Math.cos(e.facing)*T.coneLength,sy=e.y+Math.sin(e.facing)*T.coneLength;
        keepGround(A,e,'bellowsFlame',2,now);
        A.addHazard(e,{kind:'line',x:sx,y:sy,angle:e.facing,length:T.flameLength-T.coneLength+T.coneLength,width:T.flameWidth,
          showAt:now+T.windup,born:now+T.windup,armAt:now+T.windup,until:now+T.windup+T.flameMs,damage:dmg(A,e,T.flameTick,now),tick:true,tickMs:400,dot:true,fire:true,art:'forgeFlame',fx:'forgeFlameBand',groundTag:'bellowsFlame',fixedLength:true,clipWalls:true,clipX:e.x,clipY:e.y});
      }});
    e.puffed=e.phase==='windup';
    if (e.phase==='hunt') {keepRange(e,c,T.keep,80,.8);aimAt(e,c);} else stop(e);
  },
  // Steam valve knight (forge elite): a slow-turning front shield. Blocked hits
  // and its shield slam each add pressure; at 3 it vents steam out both sides,
  // then stands open for 1.7 s taking 150% damage (the forge's heat cycle).
  valveKnight(A,e,c){
    const T=THEME_TUNING.valveKnight,now=c.now;e.heat=e.heat||0;
    e.armor=e.phase==='cooled'?T.cooledTaken:1;
    e.guarding=e.phase!=='vent'&&e.phase!=='cooled';
    if (e.phase!=='hunt'&&now<e.phaseUntil) {stop(e);return;}
    if (e.phase==='windup') {
      if (e.slamming) {e.slamming=false;e.heat=Math.min(T.maxPressure,e.heat+1);phase(e,'recover',T.slamRecover,now);stop(e);return;}
    } else if (e.phase==='vent') {e.heat=0;phase(e,'cooled',T.cooledMs,now);stop(e);return;}
    if (e.phase!=='hunt') {e.phase='hunt';e.nextAttack=Math.max(e.nextAttack||0,now+T.cooldown*(1+A.random()*(A.cooldownJitter??COOLDOWN_JITTER)));}
    if (e.heat>=T.maxPressure) {
      // Venting cannot wait for the cooldown: it fires as soon as the gauge is full.
      const stepMs=T.ventMs/4,stepLen=T.ventLength/4;
      phase(e,'vent',T.ventWindup+T.ventMs,now);stop(e);
      for (const side of [-1,1]) {
        const va=e.facing+side*Math.PI/2;
        A.addHazard(e,{kind:'line',x:e.x,y:e.y,angle:va,length:T.ventLength,width:44,armAt:now+T.ventWindup,until:now+T.ventWindup,damage:0,telegraph:true});
        for (let step=1;step<=4;step++) {
          const arm=now+T.ventWindup+(step-1)*stepMs;
          A.addHazard(e,{kind:'circle',x:e.x+Math.cos(va)*(step*stepLen),y:e.y+Math.sin(va)*(step*stepLen),r:44,armAt:arm,until:arm+240,damage:dmg(A,e,T.ventTick,now),fire:true,fx:'valveSteam'});
        }
      }
      return;
    }
    if (now>=(e.nextAttack||0)&&reacted(A,e,now,c.dist<T.slamRange)) {
      e.targetId=String(c.p._id);e.aimX=Math.cos(e.facing);e.aimY=Math.sin(e.facing);
      A.addHazard(e,{kind:'line',x:e.x,y:e.y,angle:e.facing,length:T.slamLength,width:T.slamWidth,armAt:now+T.slamWindup,until:now+T.slamWindup+T.slamMs,
        damage:dmg(A,e,T.slamDamage,now),arrow:true,fx:'valveShieldSlam'});
      e.slamming=true;phase(e,'windup',T.slamWindup+T.slamMs,now);stop(e);return;
    }
    turnToward(e,c,T.turn);
    const speed=c.dist>T.slamRange*.6?c.base*Math.max(0,Math.cos(angleDiff(Math.atan2(c.ny,c.nx),e.facing))):0;
    e.vx=Math.cos(e.facing)*speed;e.vy=Math.sin(e.facing)*speed;
  },
  // Scrap bombardier (forge elite): a mortar barrage of three shells around the player that heats nearby
  // pillars into extra blasts, and up close a mace smash followed by three reflecting shards.
  scrapCaptain(A,e,c){
    const T=THEME_TUNING.scrapCaptain,now=c.now;
    const hammer=e.phase==='hunt'?c.dist<T.hammerRange&&(e.hammerStreak||0)<T.hammerStreakMax:e.pattern===1;
    cycle(A,e,c,{windup:hammer?T.hammerWindup:T.barrageWindup,active:hammer?T.hammerActive:0,
      recover:hammer?T.hammerRecover:T.barrageRecover,cooldown:hammer?T.hammerCooldown:T.barrageCooldown,
      ready:()=>c.dist<=T.chaseRange,
      start:()=>{
        aimAt(e,c);e.pattern=hammer?1:0;e.hammerStreak=hammer?(e.hammerStreak||0)+1:0;
        if (hammer) {
          A.addHazard(e,{kind:'cone',x:e.x,y:e.y,angle:e.facing,length:T.hammerLength,spread:T.hammerSpread,armAt:now+T.hammerWindup,until:now+T.hammerWindup+T.hammerActive,
            damage:dmg(A,e,T.hammerDamage,now),effect:'push',force:T.hammerForce,blast:true,art:'forgeSlam'});
          return;
        }
        const v=A.playerVelocity(c.p,now),moving=v&&Math.hypot(v.x,v.y)>T.barrageMinSpeed;
        const ax=moving?v.x/Math.hypot(v.x,v.y):c.nx,ay=moving?v.y/Math.hypot(v.x,v.y):c.ny;
        const lim=edgeOf(A,T.barrageR),spots=[{x:c.p.x,y:c.p.y,arm:T.barrageWindup,damage:T.barrageDamage},
          {x:c.p.x+ax*T.barrageAhead-ay*T.barrageSide,y:c.p.y+ay*T.barrageAhead+ax*T.barrageSide,arm:T.barrageWindup+T.barrageGap,damage:T.barrageSideDamage},
          {x:c.p.x+ax*T.barrageAhead+ay*T.barrageSide,y:c.p.y+ay*T.barrageAhead-ax*T.barrageSide,arm:T.barrageWindup+T.barrageGap,damage:T.barrageSideDamage}];
        const heated=new Set();
        spots.forEach((spot,i)=>{
          const x=clamp(spot.x,-lim,lim),y=clamp(spot.y,-lim,lim);
          const shell=A.addHazard(e,{kind:'circle',x,y,r:T.barrageR,fromX:e.x,fromY:e.y,armAt:now+spot.arm,until:now+spot.arm+T.barrageLast,
            damage:dmg(A,e,spot.damage,now),blast:true,bomb:true,art:'forgeSlam'});
          if (i===0) {
            keepGround(A,e,'captainSlag',T.poolMax,now);
            A.addHazard(e,{kind:'circle',x,y,r:T.poolR,armAt:now+spot.arm+T.barrageLast,until:now+spot.arm+T.barrageLast+T.poolMs,damage:dmg(A,e,T.poolDamage,now),
              tick:true,tickMs:T.poolTick,fire:true,groundTag:'captainSlag'});
          }
          // The first shell to land within reach of a pillar sets it off; each pillar goes off once per barrage.
          for (const o of A.currentObstacles(now)) {
            if (o.kind!=='iron'||o.regenAt||heated.has(o.id)||Math.hypot(x-o.x,y-o.y)>o.r+shell.r) continue;
            heated.add(o.id);
            A.addHazard(e,{kind:'circle',x:o.x,y:o.y,r:o.r+T.heatBonus,armAt:now+spot.arm+T.heatDelay,until:now+spot.arm+T.heatDelay+T.heatLast,
              damage:dmg(A,e,T.heatDamage,now),fire:true,blast:true,art:'forgeSlam'});
          }
        });
      },
      strike:()=>{
        if (!hammer) return;
        const k=e.big?e.r/SPECS.scrapCaptain.r:1;
        for (const off of [-T.shardAngle,0,T.shardAngle]) {
          const a=e.facing+off,muzzle=A.clearOfPillars(e.x+Math.cos(a)*(e.r+T.shardMuzzle),e.y+Math.sin(a)*(e.r+T.shardMuzzle),T.shardR*k,now);
          A.addShot(e,{kind:'scrapShard',x:muzzle.x,y:muzzle.y,vx:Math.cos(a)*T.shardSpeed,vy:Math.sin(a)*T.shardSpeed,r:T.shardR,damage:dmg(A,e,T.shardDamage,now),
            until:now+T.shardMs,finite:true,bouncesLeft:1,unblockable:true});
        }
      }});
    if (e.phase==='hunt') {
      if (c.dist>T.chaseRange) chase(e,c,T.chaseSpeed);else keepRange(e,c,T.keep,T.band,T.strafe);
      aimAt(e,c);
    } else stop(e);
  },
  // Knot stump (rootcrown theme): plants two rootlets that each cut its damage
  // taken by 25%. With both cut it opens for 2.2 s at 145% and regrows them
  // 6 s later. Attacks with a line of four root bursts (the crown's root path).
  knotstump(A,e,c){
    const T=THEME_TUNING.knotstump,now=c.now,knots=A.enemies.filter(o=>o.hp>0&&o.parentId===e.id&&o.type==='rootlet');
    const plant=()=>{const lim=edgeOf(A,60);e.facing=Math.atan2(c.ny,c.nx);
      for (const side of [-1,1]) {const a=e.facing+side*Math.PI/2;A.spawnPart(e,'rootlet',{x:clamp(e.x+Math.cos(a)*T.knotDist,-lim,lim),y:clamp(e.y+Math.sin(a)*T.knotDist,-lim,lim)},now);}};
    if (!e.planted) {e.planted=true;plant();return;}
    if (!knots.length&&!e.exposedUntil) {
      e.exposedUntil=now+T.exposedMs;e.regrowAt=now+T.regrowMs;e.staggerUntil=now+T.staggerMs;
      A.cancelHazards(e.id,h=>h.armAt>now);if (e.phase==='windup') phase(e,'recover',T.recover,now);
    }
    if (e.regrowAt&&now>=e.regrowAt) {e.exposedUntil=0;e.regrowAt=0;plant();}
    const exposed=now<(e.exposedUntil||0);
    e.armor=exposed?T.exposedTaken:1-T.knotGuard*knots.length;
    if (exposed) {stop(e);return;}
    cycle(A,e,c,{windup:T.windup,recover:T.recover,cooldown:T.cooldown,ready:()=>c.dist<T.range,
      start:()=>{
        aimAt(e,c);
        for (let i=0;i<T.bursts;i++) {
          const d=T.burstStart+i*T.burstGap,arm=now+T.windup+i*T.burstStep;
          const x=e.x+e.aimX*d,y=e.y+e.aimY*d;
          A.addHazard(e,{kind:'circle',x,y,r:T.burstR,angle:e.facing,armAt:arm,until:arm+T.burstMs,damage:dmg(A,e,T.damage,now),
            blast:true,art:'rootBurst',fx:'rootPathBurst',hitSlow:{ms:T.slowMs,factor:T.slowFactor}});
          A.addCombatEffect(e,'rootPathBurst',now,420,{x,y,r:T.burstR,angle:e.facing,delay:arm-now});
        }
        // The roots stay in the ground: the burst lane plus a few strands sprawling off in random directions.
        const arm=now+T.windup+T.bursts*T.burstStep;
        A.addHazard(e,{kind:'line',x:e.x,y:e.y,angle:e.facing,length:T.burstStart+(T.bursts-1)*T.burstGap+T.burstR,width:T.strandWidth,armAt:arm,until:arm+T.strandMs,effect:'slow',force:T.strandSlow,root:true,art:'rootStrand'});
        for (let i=0;i<T.sprawl;i++) {
          const a=A.random()*Math.PI*2,len=T.sprawlMin+A.random()*(T.sprawlMax-T.sprawlMin);
          A.addHazard(e,{kind:'line',x:e.x,y:e.y,angle:a,length:len,width:T.strandWidth,armAt:arm,until:arm+T.strandMs,effect:'slow',force:T.strandSlow,root:true,art:'rootStrand'});
        }
      }});
    stop(e);
  },
  rootlet(A,e){stop(e);},
  // Gale wing (stormray theme): fixes a forward wind lane, then slices inward with two crossing wind blades.
  galewing(A,e,c){
    const T=THEME_TUNING.galewing,now=c.now;
    cycle(A,e,c,{windup:T.windup,active:T.windMs,recover:T.recover,cooldown:T.cooldown,ready:()=>c.dist<T.range,
      start:()=>{
        aimAt(e,c);
        const fx=Math.cos(e.facing),fy=Math.sin(e.facing),px=-fy,py=fx;
        A.addHazard(e,{kind:'line',x:e.x,y:e.y,angle:e.facing,length:T.windLength,width:T.windWidth,armAt:now+T.windup,until:now+T.windup+T.windMs,
          damage:0,effect:'wind',force:T.windForce,wind:true,art:'galeWind'});
        const endX=e.x+fx*T.windLength,endY=e.y+fy*T.windLength,midX=e.x+fx*(T.windLength*.6),midY=e.y+fy*(T.windLength*.6);
        const crossAt=now+T.windup+T.crossDelay,showAt=now+T.windup+100;
        for (const side of [-1,1]) {
          const sx=endX+px*side*130,sy=endY+py*side*130,ang=Math.atan2(midY-sy,midX-sx);
          A.addHazard(e,{kind:'line',x:sx,y:sy,angle:ang,length:T.crossLength,width:T.crossWidth,showAt,born:showAt,
            armAt:crossAt,until:crossAt+T.crossActive,damage:dmg(A,e,T.crossDamage,now),wind:true,art:'galeWind'});
        }
        keepGround(A,e,'galeCross',1,now);
        A.addHazard(e,{kind:'circle',x:midX,y:midY,r:85,showAt:crossAt,born:crossAt,armAt:crossAt,until:crossAt+T.gustMs,
          damage:0,effect:'push',force:260,wind:true,art:'galeWind',groundTag:'galeCross'});
      }});
    if (e.phase==='hunt') keepRange(e,c,T.keep,90,.8);else stop(e);
  },

  // 19 Clocktower swordmaster: upright boss with fast spinning blade(s) and 4 sword-skill patterns.
  swordsaint(A,e,c){
    const T=THEME_TUNING.swordsaint,now=c.now,enraged=e.hp<=e.hpmax*.5,rest=enraged?.75:1;
    e.blade=e.blade||{r:70,dir:1,speed:T.spinSlow};
    if(e.bladeAway&&!A.projectiles.some(s=>s.sourceId===e.id&&s.recallBlade&&s.owner==='enemy'&&s.until>now))e.bladeAway=false;
    if (!e.phaseUntil) phase(e,'slow',T.slowMs*rest,now);
    const far=c.dist>=T.pursuitRange;
    const scheduledDash=e.phase==='slow'&&e.pattern===3&&now>=e.phaseUntil;
    const spinningToPursue=e.phase==='slow'||e.phase==='fast';
    if(spinningToPursue&&far&&!scheduledDash&&now>=(e.pursuitReadyAt||0)){
      e.saintResumeSpin={phase:e.phase,left:Math.max(0,e.phaseUntil-now)};
      startSaintDash(A,e,c);
    }
    if (e.phase==='dashWindup') {
      if (now>=e.phaseUntil) {
        e.saintDashHits=new Set();
        phase(e,'dash',e.saintDashLeft/T.dashSpeed*1000,now);
      } else if (now<e.phaseUntil-T.dashWindup*.3) {
        aimAt(e,c);
        e.aimX=Math.cos(e.facing);e.aimY=Math.sin(e.facing);
        e.saintDashLeft=c.dist+T.dashThrough;
        const warning=A.hazards.find(h=>h.sourceId===e.id&&h.rushPhase==='dashWindup');
        if(warning)Object.assign(warning,{x:e.x,y:e.y,angle:e.facing,length:e.saintDashLeft});
      }
    }
    if (e.phase==='dash') {
      if (e.saintDashLeft<=0) {
        // Counted from the end of any dash, so it overlaps the recovery.
        e.pursuitReadyAt=now+T.pursuitCooldown;
        phase(e,'recover',700*rest,now);
      } else {
        const step=Math.min(T.dashSpeed*c.dt,e.saintDashLeft),speed=c.dt>0?step/c.dt:0;
        e.vx=e.aimX*speed;e.vy=e.aimY*speed;
        e.saintDashLeft-=step;
      }
    } else if (now>=e.phaseUntil) {
      if (e.phase==='slow') {
        e.pattern=((e.pattern||0)+1)%4;
        aimAt(e,c);e.targetId=String(c.p._id);
        if (e.pattern===1) {
          // Pattern 1: Quick reverse spin into fast spin.
          phase(e,'reverse',500,now);
          A.addHazard(e,{kind:'circle',x:e.x,y:e.y,r:195,armAt:now+500,until:now+500,damage:0,telegraph:true});
        } else if (e.pattern===2) {
          // Pattern 2: a ring warning, then one turn that ends in the wave fan.
          phase(e,'waveReady',T.waveWarnMs,now);
          A.addHazard(e,{kind:'circle',x:e.x,y:e.y,r:T.waveWarnR,armAt:e.phaseUntil,until:e.phaseUntil,damage:0,telegraph:true});
        } else if (e.pattern===3) {
          // Pattern 3: Leaping giant slam. The blade(s) freeze for the windup
          // and the hit is a fan centred on each blade: one fan with one
          // sword, two opposite fans once it wields two. A shockwave runs out
          // along the same fans to the arena edge.
          phase(e,'slamWindup',600,now);e.slamStart=now;
          const blades=enraged?[0,Math.PI]:[0],dir=saintSwordDir(e);
          for (const off of blades) A.addHazard(e,{kind:'cone',x:e.x,y:e.y,angle:dir+off,length:T.slamReach,spread:T.slamFan,armAt:now+600,until:now+780,damage:dmg(A,e,T.slamDamage,now),style:'saintSlam'});
          const waveTo=A.bossRing?A.bossRing.r+Math.hypot(e.x-A.bossRing.x,e.y-A.bossRing.y):560;
          A.addHazard(e,{kind:'ring',x:e.x,y:e.y,from:80,to:waveTo,band:32,gapAngle:dir+Math.PI/blades.length,gapSize:TAU/blades.length-T.slamFan,gapCount:blades.length,armAt:now+650,until:now+1150,damage:dmg(A,e,18,now),style:'saintSlam'});
        } else {
          startSaintDash(A,e,c);
        }
      }
      else if (e.phase==='waveReady') {
        aimAt(e,c);
        phase(e,'waveWindup',SAINT_WAVE_WINDUP,now);
        const from=e.angle||0,aimAngle=-e.facing-Math.PI/2,dir=e.blade.dir;
        const remaining=((aimAngle-from)*dir%TAU+TAU)%TAU;
        const fans=(enraged?[0,Math.PI]:[0]).map(side=>{
          const heading=e.facing+side;
          const origin=saintWaveOrigin(e,heading);
          const warnings=SAINT_WAVE_FAN.map(off=>A.addHazard(e,{kind:'line',...origin,angle:heading+off,length:380,width:20,armAt:e.phaseUntil,until:e.phaseUntil,damage:0,telegraph:true,bar:true}));
          return {side,heading,warnings};
        });
        e.waveCast={from,turn:dir*(TAU+remaining),fans};
      }
      else if (e.phase==='reverse') {e.blade.dir*=-1;phase(e,'reverseStrike',300,now);}
      else if (e.phase==='reverseStrike') phase(e,'fast',T.fastMs*rest,now);
      else if (e.phase==='fast') {
        // Follow fast reverse spin with Giant Sword Thrust.
        phase(e,'windup',750,now);aimAt(e,c);e.targetId=String(c.p._id);
        // Both blades thrust at once when it wields two.
        e.thrustDual=enraged;
        for (const side of enraged?[0,Math.PI]:[0]) A.addHazard(e,{kind:'line',x:e.x,y:e.y,angle:e.facing+side,length:T.thrustLength,width:T.thrustWidth,armAt:now+750,until:now+750,telegraph:true,bar:true});
      }
      else if (e.phase==='windup') {
        e.thrustStart=now;phase(e,'recover',750*rest,now);
      }
      else if (e.phase==='waveWindup') {
        const {from,turn,fans}=e.waveCast;
        e.angle=from+turn;
        for (const {side,heading} of fans) {
          const origin=saintWaveOrigin(e,heading);
          for (const off of SAINT_WAVE_FAN) {
            const a=heading+off,center=off===0;
            A.addShot(e,{kind:'sabreWave',...origin,vx:Math.cos(a)*T.waveSpeed,vy:Math.sin(a)*T.waveSpeed,r:16,damage:dmg(A,e,T.waveDamage,now),until:now+(center?1900:1300),pierce:true,
              ...(center?{recallBlade:true,recallAt:now+600,bladeOffset:side}:{})});
          }
        }
        e.waveCast=null;e.bladeAway=true;phase(e,'recover',1500,now);
      }
      else if (e.phase==='slamWindup') phase(e,'recover',750*rest,now);
      else {
        const resume=e.saintResumeSpin;
        phase(e,resume?.phase||'slow',resume?.left??T.slowMs*rest,now);
        e.saintResumeSpin=null;e.targetId=null;
      }
    }
    const spinning=['slow','fast','reverseStrike'].includes(e.phase);
    const thrust=e.phase==='windup',thrustRecover=e.phase==='recover'&&e.pattern===1&&!e.saintResumeSpin;
    const sword=saintSword(e.waveCast?e.waveCast.fans.length===2:thrust||thrustRecover?e.thrustDual:enraged);
    const thrustAge=thrustRecover?now-(e.thrustStart??(e.phaseUntil-750*rest)):Infinity;
    const thrustStriking=thrustRecover&&thrustAge<=230;
    let targetR=spinning||e.phase==='reverse'||e.phase==='waveReady'?76:30;
    if(thrust)targetR=30+Math.max(0,1-(e.phaseUntil-now)/750)*45;
    targetR+=(sword.sw_h-155)/2;
    if(thrustRecover){
      const extension=Math.max(0,Math.min(thrustAge/90,(310-thrustAge)/220));
      targetR+=Math.max(0,T.thrustLength-e.r-sword.sw_h/2-targetR)*extension;
    }
    if(!e.waveCast)e.blade.r+=(targetR-e.blade.r)*Math.min(1,c.dt*(thrustRecover?35:8));
    e.blade.speed=e.phase==='reverseStrike'?TAU/.3:e.phase==='slow'?T.spinSlow:e.phase==='fast'?T.spinFast:e.phase==='reverse'?.6:1.2;
    // The slam's fans were aimed at the blades, so they hold still until it lands.
    const slamHold=e.phase==='slamWindup'||e.phase==='waveReady';
    e.angularVelocity=(thrust||thrustRecover||slamHold||e.bladeAway)?0:e.blade.speed*e.blade.dir;
    if(e.waveCast){
      const {from,turn,fans}=e.waveCast;
      const progress=clamp(1-(e.phaseUntil-now)/SAINT_WAVE_WINDUP,0,1);
      e.angularVelocity=turn*1000/SAINT_WAVE_WINDUP;
      e.angle=from+turn*progress;
      for(const {heading,warnings} of fans){
        const origin=saintWaveOrigin(e,heading);
        for(const warning of warnings)Object.assign(warning,origin);
      }
    }else if(thrust||thrustRecover){
      const turn=angleDiff(-e.facing-Math.PI/2,e.angle||0);
      e.angle=(e.angle||0)+turn*Math.min(1,c.dt*12);
    }else e.angle=(e.angle||0)+c.dt*e.angularVelocity;
    e.sword=e.bladeAway?null:{...sword,sw_r:e.blade.r,harmless:!spinning&&e.phase!=='reverse'&&!thrustStriking,
      ...(thrustStriking?{damage:T.thrustDamage}:{})};
    e.passThrough=e.phase==='dash';
    if (e.phase==='slow'||e.phase==='fast') {
      if(far)chase(e,c,3.5);else keepRange(e,c,150,60,.55);
    } else if (e.phase!=='dash') stop(e);
  },
  // 31 Forge cannon: core beam, steam charge and iron grid each add heat; at three it purges with rotating
  // steam, then cools exposed. A charge into a pillar bumps it (exposed too). Distance answers add no heat.
  forge(A,e,c){
    const F=FORGE,now=c.now,enraged=e.hp<=e.hpmax*.5;
    e.heat=e.heat||0;
    e.armor=e.phase==='cooled'?F.coolTaken:e.phase==='bump'?F.bumpTaken:1;
    e.hugSince=e.phase==='cooled'||e.phase==='bump'||c.dist>=e.r+F.hugRange?0:(e.hugSince||now);
    if (e.phase==='charge') {stepForgeCharge(A,e,c,now,enraged);return;}
    if (e.phase==='vent'&&e.ventHazards) turnForgeVents(e,now);
    if (e.phase==='windup'&&e.forgeAct==='beam'&&e.beamHazard&&!e.beamLocked) trackForgeBeam(A,e,c,now,enraged);
    if (e.phase!=='hunt'&&now<e.phaseUntil) {stop(e);return;}
    if (e.phase==='windup') {
      const act=e.forgeAct;e.forgeAct=null;
      if (act==='beam') {
        e.beamHazard=null;e.bodyActionAt=now;
        if (enraged&&!e.beamSecond) startForgeBeam(A,e,c,now,enraged,true);
        else forgeRest(e,'beam',enraged,now);
      } else if (act==='charge') beginForgeCharge(A,e,now);
      else if (act==='grid') {fireForgeGrid(A,e,now);forgeRest(e,'grid',enraged,now);}
      else if (act==='hug') forgeRest(e,'hug',enraged,now);
      else if (act==='purge') {phase(e,'vent',F.purgeMs,now);e.bodyActionAt=now;}
      else e.phase='hunt';
      stop(e);
      return;
    }
    if (e.phase==='vent') {
      e.heat=0;e.ventHazards=null;
      phase(e,'cooled',Math.round((enraged?F.coolEnragedMs:F.coolMs)*(frenzied(e)?F.frenzyHold:1)),now);
      e.forgeCd=enraged?F.coolEnragedCooldown:F.coolCooldown;
      stop(e);
      return;
    }
    if (e.phase!=='hunt') {
      e.phase='hunt';
      e.nextAttack=Math.max(e.nextAttack||0,now+(e.forgeCd||0));e.forgeCd=0;
    }
    const target=String(c.p._id);
    if (now>=(e.nextAttack||0)&&e.heat>=F.maxHeat) {
      e.targetId=target;startForgePurge(A,e,c,now,enraged);stop(e);return;
    }
    if (e.hugSince&&now-e.hugSince>=F.hugMs&&now>=(e.eruptReady||0)) {
      e.targetId=target;startForgeHug(A,e,c,now);stop(e);return;
    }
    if (now>=(e.nextAttack||0)) {
      for (const pick of forgePatternOrder(A,e,c,now)) {
        e.targetId=target;
        if (pick==='charge') {if (!startForgeCharge(A,e,c,now,enraged,false)) continue;}
        else if (pick==='beam') startForgeBeam(A,e,c,now,enraged,false);
        else startForgeGrid(A,e,c,now,enraged);
        e.forgeLast=pick;e.heat++;stop(e);return;
      }
    }
    if (c.dist>F.farRange) {
      chase(e,c,F.farSpeed);
      if (e.forgeLast==='charge'&&now>=(e.mortarReady||0)) {e.targetId=target;forgeMortar(A,e,c,now);}
      return;
    }
    keepRange(e,c,240,80,.45);
    aimAt(e,c);
  },
  // 33 Echo maestro uses delayed beats, a moving rest lane, and a breakable bell window.
  maestro(A,e,c){
    const now=c.now,enraged=e.hp<e.hpmax*.5;
    e.armor=now<(e.vulnerableUntil||0)?1.5:1;
    if (e.phase==='stunned') {stop(e);if (now>=e.phaseUntil) {e.phase='hunt';e.nextAttack=now+650;}return;}
    if (e.phase==='intermission') {
      stop(e);
      if (!e.intermissionFired&&now>=e.phaseUntil) {
        e.intermissionFired=true;
        for(const form of A.enemies.filter(o=>o.hp>0&&(o.id===e.id||o.parentId===e.id&&o.maestroPhantom)&&o.maestroStage===e.maestroStage)) {
          const base=Math.atan2(c.p.y-form.y,c.p.x-form.x);
          for(let i=-2;i<=2;i++) {const a=base+i*16*DEG;A.addShot(e,{kind:'note',x:form.x,y:form.y,vx:Math.cos(a)*380,vy:Math.sin(a)*380,r:9,damage:dmg(A,e,12,now),until:now+1800,swattable:true,finite:true,art:'musicNote'});}
        }
      }
      if (e.intermissionSecondAt&&now>=e.intermissionSecondAt) {
        e.intermissionSecondAt=0;e.intermissionSecondFireAt=now+650;
        for(const form of A.enemies.filter(o=>o.hp>0&&(o.id===e.id||o.parentId===e.id&&o.maestroPhantom)&&o.maestroStage===e.maestroStage)) {
          const base=Math.atan2(c.p.y-form.y,c.p.x-form.x)+8*DEG;
          form.secondNoteAngle=base;
          for(let i=-2;i<=2;i++) {const a=base+i*16*DEG;A.addHazard(e,{kind:'line',x:form.x,y:form.y,angle:a,length:280,width:10,armAt:e.intermissionSecondFireAt,until:e.intermissionSecondFireAt,damage:0,telegraph:true});}
        }
      }
      if (e.intermissionSecondFireAt&&now>=e.intermissionSecondFireAt) {
        e.intermissionSecondFireAt=0;
        for(const form of A.enemies.filter(o=>o.hp>0&&(o.id===e.id||o.parentId===e.id&&o.maestroPhantom)&&o.maestroStage===e.maestroStage)) {
          const base=form.secondNoteAngle??(Math.atan2(c.p.y-form.y,c.p.x-form.x)+8*DEG);
          for(let i=-2;i<=2;i++) {const a=base+i*16*DEG;A.addShot(e,{kind:'note',x:form.x,y:form.y,vx:Math.cos(a)*380,vy:Math.sin(a)*380,r:9,damage:dmg(A,e,12,now),until:now+1800,swattable:true,finite:true,art:'musicNote'});}
        }
      }
      if (now>=e.decoyExpireAt) {
        for(const part of A.enemies)if(part.parentId===e.id&&part.maestroStage===e.maestroStage){part.hp=0;part.silent=true;}
        e.shadow=false;e.intermissionSecondAt=0;e.intermissionSecondFireAt=0;e.phase='hunt';e.nextAttack=now+950;
      }
      return;
    }
    if (e.phase==='windup'&&now>=e.phaseUntil) {
      e.phase='hunt';e.nextAttack=Math.max(now+950,e.nextAttack||0);
    }
    if (e.phase==='recover'&&now>=e.phaseUntil) {e.phase='hunt';e.nextAttack=now+950;}
    if (now>=e.bellExpireAt&&e.bellId) {
      const bellId=e.bellId;e.bellId=0;e.bellExpireAt=0;A.cancelHazards(e.id,h=>h.bellId===bellId);
      for(const p of e.blastPoints||[])A.addHazard(e,{kind:'circle',...p,r:150,armAt:now+650,until:now+800,damage:dmg(A,e,22,now),blast:true,art:'maestroFail'});
      for(const side of [-1,1]){
        const p=A.bossDestination(e,c.p.x-c.ny*side*210,c.p.y+c.nx*side*210,19);
        const bait=A.spawnPart(e,'decoy',p,now);bait.maestroBait=true;bait.shadow=true;bait.expireAt=now+6000;
        bait.hp=bait.hpmax=A.bossPartHp(e,40);
      }
      e.blastPoints=[];e.nextAttack=now+1750;
    }
    if (e.phase==='hunt'&&now>=(e.nextAttack||0)&&c.dist<560) {
      e.pattern=((e.pattern??-1)+1)%4;e.targetId=String(c.p._id);
      if (e.pattern===0) {
        const px=c.p.intentVx??(c.p.vx||0)*30,py=c.p.intentVy??(c.p.vy||0)*30;
        const angle=Math.hypot(px,py)>20?Math.atan2(py,px):Math.atan2(c.ny,c.nx);
        const points=[A.bossDestination(e,c.p.x,c.p.y,95)];
        for(const offset of [0,Math.PI,Math.PI/2,-Math.PI/2]){
          const a=angle+offset,p=A.bossDestination(e,c.p.x+Math.cos(a)*155,c.p.y+Math.sin(a)*155,95);
          if(points.every(o=>Math.hypot(p.x-o.x,p.y-o.y)>=130))points.push(p);
          if(points.length===(enraged?3:2))break;
        }
        const beat=now+900,echo=beat+(enraged?900:1100);
        for(const p of points){
          A.addHazard(e,{kind:'circle',...p,r:95,armAt:beat,until:beat+160,damage:dmg(A,e,20,now),blast:true,art:'echoDrum',fx:'maestroDrumImpact'});
          A.addHazard(e,{kind:'circle',...p,r:95,showAt:beat,born:beat,armAt:echo,until:echo+160,damage:dmg(A,e,20,now),blast:true,art:'echoDrum',fx:'maestroDrumImpact'});
        }
        phase(e,'windup',echo+160-now,now);
      } else if (e.pattern===1) {
        const a=Math.atan2(c.ny,c.nx)+Math.PI/2,waves=enraged?2:1;
        for(let w=0;w<waves;w++){
          const dir=a+w*Math.PI/2,gap=Math.floor(A.random()*4),showAt=now+w*2020;let order=0;
          for(let i=0;i<4;i++){
            const off=(i-1.5)*190,x=c.p.x+Math.cos(dir)*off-Math.sin(dir)*560,y=c.p.y+Math.sin(dir)*off+Math.cos(dir)*560;
            const rest=i===gap,arm=showAt+850+order*280;
            A.addHazard(e,{kind:'line',x,y,angle:dir+Math.PI/2,length:1120,width:110,showAt,born:showAt,
              armAt:rest?showAt+1570:arm,until:rest?showAt+1570:arm+160,damage:rest?0:dmg(A,e,18,now),rest,
              order:rest?undefined:++order,art:'restMarch',fx:rest?undefined:'maestroMarchBeat'});
          }
        }
        phase(e,'windup',enraged?3590:1570,now);
      } else if (e.pattern===2) {
        e.maestroStage=(e.maestroStage||0)+1;e.decoyExpireAt=now+3400;e.intermissionFired=false;e.intermissionSecondAt=now+1500;e.intermissionSecondFireAt=0;
        const base=Math.atan2(e.y-c.p.y,e.x-c.p.x),points=[],origin=A.bossRing?.boss==='maestro'?A.bossRing:e;
        for(let i=0;i<3;i++){
          const a=base+i*TAU/3,p=A.bossDestination(e,origin.x+Math.cos(a)*300,origin.y+Math.sin(a)*300,36);
          points.push(p);
          A.addHazard(e,{kind:'circle',...p,r:135,armAt:now+700,until:now+850,damage:dmg(A,e,15,now),blast:true,art:'maestroPulse',fx:'maestroIntermission'});
        }
        const trueIndex=Math.floor(A.random()*3),truth=points[trueIndex];
        e.x=truth.x;e.y=truth.y;e.warp=(e.warp||0)+1;e.shadow=true;e.noShadow=false;
        for(let i=0;i<3;i++)if(i!==trueIndex){const phantom=A.spawnPart(e,'decoy',points[i],now);phantom.expireAt=e.decoyExpireAt;phantom.r=e.r;phantom.passThrough=true;phantom.noShadow=true;phantom.shadow=false;phantom.maestroStage=e.maestroStage;phantom.maestroPhantom=true;}
        phase(e,'intermission',700,now);stop(e);return;
      } else {
        e.maestroStage=(e.maestroStage||0)+1;
        const side=enraged?(A.random()<.5?-1:1):0;
        const bellPoint=side=>A.bossDestination(e,c.p.x+c.nx*265-c.ny*side*130,c.p.y+c.ny*265+c.nx*side*130,24);
        if(enraged){
          const fp=bellPoint(-side);
          const fake=A.spawnPart(e,'resobell',fp,now);
          fake.hp=fake.hpmax=1;fake.r=24;fake.expireAt=now+3500;fake.maestroStage=e.maestroStage;fake.fakeBell=true;fake.noShadow=true;fake.shadow=false;
          A.addHazard(e,{kind:'ring',x:fp.x,y:fp.y,from:50,to:520,band:30,gapAngle:0,gapSize:80*DEG,gapCount:2,armAt:now+600,until:now+1900,damage:0,echo:true,bellId:fake.id,art:'resonanceRipple'});
        }
        const bell=A.spawnPart(e,'resobell',bellPoint(side),now);
        bell.r=24;bell.expireAt=now+3500;bell.trueBell=true;bell.shadow=true;bell.maestroStage=e.maestroStage;e.bellId=bell.id;e.bellExpireAt=now+3500;
        for(let i=0;i<4;i++){
          const armAt=now+300+i*800;
          A.addHazard(e,{kind:'cone',x:bell.x,y:bell.y,angle:i*Math.PI/2,length:88,from:bell.r,spread:TAU,armAt,until:armAt+700,damage:dmg(A,e,12,now),sweep:true,bellId:bell.id});
        }
        e.blastPoints=[A.bossDestination(e,c.p.x,c.p.y,150)];
        for(let i=0;i<2;i++){const a=A.random()*TAU;e.blastPoints.push(A.bossDestination(e,e.x+Math.cos(a)*300,e.y+Math.sin(a)*300,150));}
        const gapAngle=Math.atan2(c.p.y-bell.y,c.p.x-bell.x);
        for(let i=0;i<3;i++){
          const armAt=now+600+i*1100;
          A.addHazard(e,{kind:'ring',x:bell.x,y:bell.y,from:50,to:520,band:30,gapAngle,gapSize:80*DEG,gapCount:2,
            armAt,until:armAt+1306,damage:dmg(A,e,16,now),echo:true,bellId:bell.id,art:'resonanceRipple'});
        }
        phase(e,'windup',3500,now);e.nextAttack=now+4500;
      }
    }
    if (e.phase==='hunt') keepRange(e,c,300,90,.6);else stop(e);
  },
  drum(A,e,c){
    const now=c.now;
    if (now>=(e.expireAt||0)) {e.hp=0;e.silent=true;return;}
    if (now>=(e.nextAttack||0)) {
      e.nextAttack=now+1300;
      e.pushVx=(c.nx+(A.random()-.5)*.7)*320;e.pushVy=(c.ny+(A.random()-.5)*.7)*320;
      A.addHazard(e,{kind:'circle',x:e.x,y:e.y,r:90,armAt:now+550,until:now+700,damage:dmg(A,e,16,now),beat:1});
    }
    stop(e);
  },
  resobell(A,e,c){stop(e);if (c.now>=e.expireAt) {e.hp=0;e.silent=true;}},
  stake(A,e,c){stop(e);if (c.now>=e.expireAt) {e.hp=0;e.silent=true;}},
  // 20 Root crown: three knots at r=260 armour the core (-20% each) and shoot tethers; cycles 3 patterns (30-deg 3-way wave, rot swamp + swattable seeds, targeted root path) + close shockwave & egg spawns.
  rootcrown(A,e,c){
    const now=c.now,liveKnots=()=>A.enemies.filter(o=>o.hp>0&&o.parentId===e.id&&o.type==='knot');
    stop(e);
    if (e.phase==='windup'&&now>=e.phaseUntil) phase(e,'active',350,now);
    else if (e.phase==='active'&&now>=e.phaseUntil) e.phase='hunt';
    const cast=ms=>phase(e,'windup',ms,now);
    const spawnKnots=(regrowing=false)=>{
      for (let i=0;i<3;i++) {
        const a=(e.knotAngle||0)+i*TAU/3;
        const k=A.spawnPart(e,'knot',A.bossDestination(e,e.x+Math.cos(a)*260,e.y+Math.sin(a)*260,SPECS.knot.r),now);
        k.hp=k.hpmax=Math.max(1,Math.round(e.hpmax*KNOT_HP_RATIO));
        k.nextAttack=now+1400*(i+1);
        if(regrowing)A.addCombatEffect(k,'rootKnotRegrowth',now,420,{r:44});
      }
    };
    if (!e.planted) {
      e.planted=true;e.knotAngle=A.bossRing?.boss==='rootcrown'?0:A.random()*TAU;spawnKnots();
      e.nextSpecial=now+12000;
    }
    let knots=liveKnots();
    if (!knots.length&&!e.exposedUntil) {
      e.exposedUntil=now+5000;e.regrowAt=now+9000;e.regrowWarnAt=now+8100;e.hugSince=0;e.secondPathAt=0;e.secondWaveAt=0;e.nextAttack=now+5600;
      A.cancelHazards(e.id);
      e.seedVolleyAt=0;e.eggDropAt=0;
      for (const h of A.hazards) if (h.rootTether&&h.parentBossId===e.id) h.until=0;
    }
    if (e.regrowWarnAt&&now>=e.regrowWarnAt) {
      e.regrowWarnAt=0;
      const nextAngle=(e.knotAngle||0)+Math.PI/3;
      for (let i=0;i<3;i++) {
        const a=nextAngle+i*TAU/3,pt=A.bossDestination(e,e.x+Math.cos(a)*260,e.y+Math.sin(a)*260,SPECS.knot.r);
        A.addHazard(e,{kind:'circle',...pt,r:44,armAt:e.regrowAt,until:e.regrowAt+150,damage:dmg(A,e,12,now),effect:'push',force:320,blast:true,art:'rootKnotRegrowth',fx:'rootKnotRegrowth'});
      }
    }
    if (e.regrowAt&&now>=e.regrowAt) {
      e.exposedUntil=0;e.regrowAt=0;e.regrowWarnAt=0;e.knotAngle=(e.knotAngle||0)+Math.PI/3;spawnKnots(true);
      knots=liveKnots();
    }
    e.armor=now<(e.exposedUntil||0)?1.6:1-.2*knots.length;
    if (knots.length&&e.hp<e.hpmax&&now>=(e.rootHealAt||0)) {
      e.rootHealAt=now+1500;
      e.hp=Math.min(e.hpmax,e.hp+e.hpmax*.01*knots.length);
    }
    if (now<(e.exposedUntil||0)) {e.hugSince=0;return;}
    const enraged=e.hp<e.hpmax*.5;
    if(e.seedVolleyAt&&now>=e.seedVolleyAt){
      e.seedVolleyAt=0;
      for(const off of [-40*DEG,0,40*DEG]){
        const a=e.seedHeading+off;
        A.addShot(e,{kind:'seed',x:e.x,y:e.y,vx:Math.cos(a)*360,vy:Math.sin(a)*360,r:9,damage:dmg(A,e,8,now),until:now+1000,swattable:true,
          land:{kind:'circle',r:68,arm:0,last:7000,damage:dmg(A,e,14,now),once:false,tick:true,tickMs:1000,trap:true,hitSlow:{ms:800,factor:0},art:'seedTrap',fx:'rootcrownSeedTrap',maxTraps:6}});
      }
    }
    if(e.eggDropAt&&now>=e.eggDropAt){
      e.eggDropAt=0;
      for(const point of e.eggPoints){
        const egg=A.spawnPart(e,'egg',point,now);
        egg.hp=egg.hpmax=8;
        egg.r=16;egg.hatchAt=now+2200;egg.summonerId=e.id;egg.bossEgg=true;
      }
    }
    const fireRootPath=a=>{
      for (let i=0;i<7;i++) {
        const d=80+i*80,arm=now+650+i*140;
        const {x,y}=A.bossDestination(e,e.x+Math.cos(a)*d,e.y+Math.sin(a)*d,12);
        A.addHazard(e,{kind:'circle',x,y,r:68,angle:a,armAt:arm,until:arm+150,damage:dmg(A,e,20,now),hitSlow:{ms:600,factor:0},blast:true,art:'rootBurst',fx:'rootPathBurst'});
        A.addCombatEffect(e,'rootPathBurst',now,420,{x,y,r:68,angle:a,delay:arm-now});
      }
    };
    if (e.secondPathAt&&now>=e.secondPathAt) {
      e.secondPathAt=0;
      fireRootPath(Math.atan2(c.p.y-e.y,c.p.x-e.x));
    }
    if (e.secondWaveAt&&now>=e.secondWaveAt) {
      e.secondWaveAt=0;
      for (const off of [-15*DEG,15*DEG]) {
        A.addHazard(e,{kind:'line',x:e.x,y:e.y,angle:e.secondWaveAngle+off,length:630,width:38,armAt:now+650,until:now+950,damage:dmg(A,e,18,now),blast:true,art:'rootWave',fx:'rootWaveAnimation'});
      }
    }
    if (c.dist<=180) e.hugSince=e.hugSince||now;else e.hugSince=0;
    if (e.hugSince&&now-e.hugSince>=1600&&now>=(e.shockReady||0)) {
      e.shockReady=now+5500;e.hugSince=0;
      cast(650);e.castKind='shock';
      A.addHazard(e,{kind:'circle',x:e.x,y:e.y,r:210,armAt:now+650,until:now+800,damage:dmg(A,e,16,now),effect:'push',force:650,blast:true,art:'rootShockwave',fx:'rootShockwaveAnimation'});
      A.addCombatEffect(e,'rootShockwaveAnimation',now,420,{r:210,delay:650});
    }
    if (now>=(e.nextAttack||0)) {
      e.pattern=((e.pattern??-1)+1)%3;
      cast(e.pattern===2?650:750);e.castKind=e.pattern===1?'seed':'root';
      e.nextAttack=now+[2150,1950,enraged?3700:2600][e.pattern];
      const baseA=Math.atan2(c.p.y-e.y,c.p.x-e.x);
      if (e.pattern===0) {
        for (const off of [-30*DEG,0,30*DEG]) {
          A.addHazard(e,{kind:'line',x:e.x,y:e.y,angle:baseA+off,length:630,width:42,armAt:now+750,until:now+1050,damage:dmg(A,e,20,now),blast:true,art:'rootWave',fx:'rootWaveAnimation'});
        }
        if (enraged) {e.secondWaveAngle=baseA;e.secondWaveAt=now+550;}
      } else if (e.pattern===1) {
        const bogs=A.hazards.filter(h=>h.sourceId===e.id&&h.art==='rootBog'&&h.until>now);
        if (bogs.length>=2) bogs[0].until=0;
        A.addHazard(e,{kind:'circle',x:c.p.x,y:c.p.y,r:110,armAt:now+850,until:now+7350,damage:dmg(A,e,5,now),tick:true,tickMs:500,effect:'slow',force:.5,art:'rootBog',fx:'rootcrownBog'});
        e.seedVolleyAt=now+700;e.seedHeading=baseA;
        for (const off of [-40*DEG,0,40*DEG]) {
          const a=baseA+off;
          A.addHazard(e,{kind:'line',x:e.x,y:e.y,angle:a,length:360,width:16,armAt:e.seedVolleyAt,until:e.seedVolleyAt,telegraph:true,art:'rootStrand'});
        }
      } else {
        fireRootPath(baseA);
        if (enraged) e.secondPathAt=now+1100;
      }
    }
    if (now>=(e.nextSpecial||0)) {
      e.nextSpecial=now+(enraged?9000:12000);
      const cap=enraged?4:3;
      const active=A.enemies.filter(o=>o.hp>0&&o.summonerId===e.id&&(o.type==='egg'||o.type==='leech')).length;
      const count=Math.min(2,cap-active);
      e.eggPoints=[];e.eggDropAt=now+500;
      cast(500);e.castKind='egg';
      for (let i=0;i<count;i++) {
        for (let t=0;t<8;t++) {
          const a=A.random()*TAU;
          const point=A.bossDestination(e,e.x+Math.cos(a)*340,e.y+Math.sin(a)*340,16);
          if(Math.hypot(point.x-c.p.x,point.y-c.p.y)<200||e.eggPoints.some(p=>Math.hypot(point.x-p.x,point.y-p.y)<55))continue;
          e.eggPoints.push(point);
          break;
        }
      }
    }
  },
  knot(A,e,c){
    stop(e);
    const now=c.now;
    if (c.dist>520) for (const h of A.hazards) if (h.sourceId===e.id&&h.rootTether&&h.until>now) h.until=0;
    if (now>=(e.nextAttack||0)&&c.dist<=480) {
      e.nextAttack=now+4200;
      const a=Math.atan2(c.p.y-e.y,c.p.x-e.x);
      A.addHazard(e,{kind:'line',x:e.x,y:e.y,angle:a,length:480,width:24,armAt:now+650,until:now+4650,damage:dmg(A,e,6,now),tick:true,tickMs:500,effect:'slow',force:.6,rootTether:true,parentBossId:e.parentId,art:'rootStrand',fx:'rootcrownStrand'});
    }
  },
  // Rail crawler (centipede theme): a small head with three shared-HP segments
  // on its own path. It alternates a straight rail run, after which it coils
  // for 1.1 s taking 135% damage, with a chain of bursts along one flank of its
  // body (the side the player is on) while the other flank stays clear.
  railCrawler(A,e,c){
    const {now,dt}=c,T=THEME_TUNING.railCrawler;
    e.armor=e.phase==='coil'?T.coilTaken:1;
    if(e.phase==='run'){
      const dx=e.runEndX-e.x,dy=e.runEndY-e.y,d=Math.hypot(dx,dy);
      if(d<1){finishRailRun(A,e,now,true);return;}
      const speed=Math.min(330*c.slow,d/Math.max(.001,dt));
      e.vx=dx/d*speed;e.vy=dy/d*speed;
      return;
    }
    if(e.phase==='windup'){
      if(now>=e.phaseUntil){
        if(e.chain){e.chain=false;phase(e,'recover',T.chainRecover,now);stop(e);nodeLine(A,e,'railLine',now,GROUND.railLine,{fire:true,dot:true,art:'forgeFlame'});}
        else {e.phase='run';e.passThrough=true;AI.railCrawler(A,e,c);}
      }
      else stop(e);
      return;
    }
    if(e.phase==='recover'||e.phase==='coil'){
      if(now<e.phaseUntil){stop(e);return;}
      e.phase='hunt';e.nextAttack=now+T.cooldown;
    }
    const canAct=now>=e.nextAttack&&(e.exhaustUntil||0)<=now;
    if(canAct&&e.pattern===1&&c.dist<T.chainRange){
      if(reacted(A,e,now,true)){
        e.targetId=String(c.p._id);e.chain=true;e.pattern=0;
        // Head first, then each segment: the flank facing the player bursts front to back.
        const body=[e,...A.enemies.filter(o=>o.hp>0&&o.parentId===e.id&&o.type==='segment').sort((a,b)=>a.index-b.index)];
        const f=e.facing||0,side=Math.cos(f)*(c.p.y-e.y)-Math.sin(f)*(c.p.x-e.x)>=0?1:-1;
        body.forEach((b,i)=>{
          const bf=b.facing??f,arm=now+T.chainWindup+i*T.chainStep;
          A.addHazard(e,{kind:'circle',x:b.x-Math.sin(bf)*side*T.chainSide,y:b.y+Math.cos(bf)*side*T.chainSide,r:T.chainR,armAt:arm,until:arm+T.chainMs,
            damage:dmg(A,e,T.chainDamage,now),blast:true,fx:'railCrawlerStrike'});
        });
        phase(e,'windup',T.chainWindup+(body.length-1)*T.chainStep+T.chainMs,now);stop(e);return;
      }
    }else if(canAct&&c.dist>=85&&c.dist<=280){
      const limit=edgeOf(A,e.r+12);
      const maxX=c.nx===0?Infinity:((c.nx>0?limit:-limit)-e.x)/c.nx;
      const maxY=c.ny===0?Infinity:((c.ny>0?limit:-limit)-e.y)/c.ny;
      const length=Math.min(c.dist+42,295,maxX,maxY);
      if(length>=85&&reacted(A,e,now,true)){
        aimAt(e,c);e.targetId=String(c.p._id);e.pattern=1;
        e.runEndX=e.x+e.aimX*length;e.runEndY=e.y+e.aimY*length;
        A.addHazard(e,{kind:'line',x:e.x,y:e.y,angle:e.facing,length,width:e.r*2,armAt:now+750,until:now+750,telegraph:true,arrow:true});
        phase(e,'windup',750,now);stop(e);return;
      }
    }else e.reactAt=null;
    turnToward(e,c,3.2);
    const speed=c.base*Math.max(0,Math.cos(angleDiff(Math.atan2(c.ny,c.nx),e.facing)));
    e.vx=Math.cos(e.facing)*speed;e.vy=Math.sin(e.facing)*speed;
  },
  gemThief(A,e,c){
    e.speedScale=Math.max(0.45,1-(e.stolenOrbs?e.stolenOrbs.length:0)*0.06);
    let best=null,bestIdx=-1,bestD=720;
    const orbs=A.orbs||[];
    for (let i=0;i<orbs.length;i++) {
      const o=orbs[i];
      if (o.owner||(o.kind!=='chip'&&o.kind!=='gem'&&o.kind!=='super'&&o.kind!=='elite')) continue;
      const d=Math.hypot(o.x-e.x,o.y-e.y);
      if (d<bestD) {bestD=d;best=o;bestIdx=i;}
    }
    if (best) {
      if (bestD<=e.r+(best.r||10)+12) {
        orbs.splice(bestIdx,1);
        (e.stolenOrbs=e.stolenOrbs||[]).push({xp:best.xp,kind:best.kind});
        e.stolenXp=(e.stolenXp||0)+best.xp;
        stop(e);
      } else {
        const dx=best.x-e.x,dy=best.y-e.y,len=bestD||1,spd=e.speed*e.speedScale;
        e.vx=dx/len*spd;e.vy=dy/len*spd;
        e.facing=Math.atan2(dy,dx);e.aimX=dx/len;e.aimY=dy/len;
      }
      return;
    }
    keepRange(e,c,320,80,0.75);
  },

};
Object.assign(AI,createEliteAI({phase,stop,chase,keepRange,aimAt,turnToward,dmg,reacted,edgeOf,clamp}));
Object.assign(AI,createLateBossCombat({phase,stop,aimAt,turnToward,dmg,keepRange,chase,clamp}));
const CENTIPEDE_HEAD_GAP=68,CENTIPEDE_SEG_GAP=56,CENTIPEDE_MAX_BEND=0.52;
// Parts that follow their parent each tick (after the parent moved).
const RAIL_SEGMENTS=3,RAIL_HEAD_GAP=50,RAIL_SEG_GAP=44;
const railOffset=index=>RAIL_HEAD_GAP+index*RAIL_SEG_GAP;
function resetRailPath(A,e){
  const limit=edgeOf(A,e.r),length=railOffset(RAIL_SEGMENTS-1);
  const tail=()=>({x:e.x-Math.cos(e.facing)*length,y:e.y-Math.sin(e.facing)*length});
  let start=tail();
  if(Math.abs(start.x)>limit||Math.abs(start.y)>limit){e.facing=Math.atan2(e.y,e.x);start=tail();}
  e.path=[{...start,d:0},{x:e.x,y:e.y,d:length}];
}
function pointOnRailPath(path,offset){
  const d=path[path.length-1].d-offset;
  for(let i=path.length-1;i>0;i--){
    const a=path[i-1],b=path[i];
    if(d<a.d)continue;
    const f=(d-a.d)/(b.d-a.d);
    return {x:a.x+(b.x-a.x)*f,y:a.y+(b.y-a.y)*f,facing:Math.atan2(b.y-a.y,b.x-a.x)};
  }
  return path[0];
}
// A finished run coils (weak spot); a stunned or exhausted one just recovers.
function finishRailRun(A,e,now,coil){
  A.cancelHazards(e.id,h=>h.groundTag!=='railLine');e.chain=false;
  nodeLine(A,e,'railLine',now,GROUND.railLine,{fire:true,dot:true,art:'forgeFlame'});
  e.passThrough=false;stop(e);
  if(coil)phase(e,'coil',THEME_TUNING.railCrawler.coilMs,now);else phase(e,'recover',500,now);
}
// A stun or exhaustion cuts the run short; bumping into something mid-run ends it in a coil.
function stopRailRunIfInterrupted(A,e,now){
  if(e.phase!=='windup'&&e.phase!=='run')return;
  const hard=Math.max(e.stunUntil||0,e.exhaustUntil||0)>now;
  if(hard||(e.staggerUntil||0)>now)finishRailRun(A,e,now,!hard&&e.phase==='run');
}
function followParent(A,e,now,dt=0.05){
  const parent=A.byId(e.parentId);
  if (!parent) return;
  if (e.type==='debris'&&parent.type==='crab')followLateBossPart(A,e,now,dt);
  if (e.type==='balloonPart') {
    const side=e.side||-1;
    const same=A.enemies.filter(o=>o.hp>0&&o.parentId===parent.id&&o.type==='balloonPart'&&(o.side||-1)===side);
    const idx=Math.max(0,same.indexOf(e)),n=Math.max(1,same.length);
    const hx=parent.x+side*parent.r*.85,hy=parent.y-parent.r*.25;
    let dx=(idx-(n-1)/2)*14,dy=-18-(idx%2)*6;
    const maxDist=32,d=Math.hypot(dx,dy);
    if (d>maxDist) {dx=dx/d*maxDist;dy=dy/d*maxDist;}
    if (dy>-14) dy=-14;
    e.x=hx+dx;e.y=hy+dy;e.vx=parent.vx;e.vy=parent.vy;
  } else if (e.type==='decoy'&&!e.maestroBait&&!e.maestroPhantom) {
    e.hp=parent.hp;e.hpmax=parent.hpmax;
  } else if (e.type==='cannon') {
    const a=(parent.facing||0)+e.attach.angle;e.x=parent.x+Math.cos(a)*e.attach.dist;e.y=parent.y+Math.sin(a)*e.attach.dist;e.vx=parent.vx;e.vy=parent.vy;e.facing=parent.facing;
  } else if (e.type==='segment') {
    const oldX=e.x,oldY=e.y;
    if(parent.type==='railCrawler'){
      const point=pointOnRailPath(parent.path,railOffset(e.index));
      e.x=point.x;e.y=point.y;e.facing=point.facing??parent.facing;
    }else{
      const anchor=e.index>0&&parent.body?A.byId(parent.body[e.index-1])||parent:parent;
      const gap=e.index===0?CENTIPEDE_HEAD_GAP:CENTIPEDE_SEG_GAP;
      const dx=e.x-anchor.x,dy=e.y-anchor.y,dist=Math.hypot(dx,dy);
      const back=(anchor.facing||0)+Math.PI;
      const rawAngle=dist>1e-4?Math.atan2(dy,dx):back;
      const clamped=back+clamp(angleDiff(rawAngle,back),-CENTIPEDE_MAX_BEND,CENTIPEDE_MAX_BEND);
      e.x=anchor.x+Math.cos(clamped)*gap;
      e.y=anchor.y+Math.sin(clamped)*gap;
      e.facing=Math.atan2(anchor.y-e.y,anchor.x-e.x);
    }
    if (dt>0) {
      const vx=(e.x-oldX)/dt,vy=(e.y-oldY)/dt,sp=Math.hypot(vx,vy),cap=600;
      e.vx=sp>cap?vx/sp*cap:vx;e.vy=sp>cap?vy/sp*cap:vy;
    }
    e.pushVx=0;e.pushVy=0;
  }
}
function recordPath(e){
  if (!e.path) return;
  const last=e.path[e.path.length-1];
  if (e.type==='railCrawler') {
    const moved=Math.hypot(last.x-e.x,last.y-e.y);
    if (moved<.01) return;
    const d=last.d+moved;
    e.path.push({x:e.x,y:e.y,d});
    while(e.path[1].d<d-railOffset(RAIL_SEGMENTS-1))e.path.shift();
    return;
  }
  if (!last||Math.hypot(last.x-e.x,last.y-e.y)>6) e.path.push({x:e.x,y:e.y});
  if (e.path.length>200) e.path.splice(0,e.path.length-200);
}
// Spawn-time setup for types that bring parts or partners.
function onSpawn(A,e,player,now){
  e.seed=Number(String(e.id).replace(/\D/g,''))||0;
  if (e.type==='gatekeeper') e.maxBossHp=e.hpmax;
  if(e.type==='railCrawler'){
    e.facing=player?Math.atan2(player.y-e.y,player.x-e.x):0;
    resetRailPath(A,e);
    for(let index=0;index<RAIL_SEGMENTS;index++){
      const point=pointOnRailPath(e.path,railOffset(index));
      const segment=A.spawnPart(e,'segment',point,now);
      segment.index=index;segment.parentType='railCrawler';segment.facing=e.facing;segment.r=30;segment.contact=Math.round(7*e.power);
    }
  }
  if (e.type==='balloon') {
    e.baseSpeedScale=e.speedScale;
    for (const side of [-1,1]) {const b=A.spawnPart(e,'balloonPart',{x:e.x+side*20,y:e.y-e.r-14},now);b.side=side;followParent(A,b,now,0);}
  }
  if (e.type==='gatekeeper'&&!A.spawningTwin&&player) {
    A.spawningTwin=true;
    const twin=A.spawn(player,'gatekeeper',now,{x:e.x+70,y:e.y},e.level);
    A.spawningTwin=false;
    e.pairId=twin.id;twin.pairId=e.id;e.role='attack';twin.role='guard';twin.twinB=true;
  }
  if (e.type==='hound') e.facing=0;
  A.batch17Boss(A,e,player,now);
}
// Damage hooks: return the amount that actually lands.
function onDamage(A,e,amount,info,now){
  if (e.type==='decoy'&&!e.maestroBait||e.type==='drum'||e.type==='balloonPart') {
    if (e.type==='decoy'&&e.maskDecoy&&amount>0) e.maskMissUntil=now+350;
    return 0;
  }
  const broken=e.guardBrokenUntil>now;
  if (e.type==='gatekeeper'&&e.phase==='core') return amount;
  if (e.type==='crab') interruptSuture(A,e,amount,now,info);
  if (e.type==='gatekeeper'&&e.guard&&amount>0&&!broken) {
    if ((info.sword||info.sweep)&&now>=(e.shieldCdAt||0)) {e.shieldCdAt=now+250;A.batch21Guard(e,A.hitBy,now);}
    return A.blockWithShield(e,info,now);
  }
  if (e.type==='maestro'&&e.phase==='intermission'&&amount>0) {
    for(const part of A.enemies)if(part.parentId===e.id&&part.maestroPhantom&&part.maestroStage===e.maestroStage){part.hp=0;part.silent=true;}
    A.cancelHazards(e.id,h=>h.armAt>now);e.shadow=false;e.intermissionSecondAt=0;e.intermissionSecondFireAt=0;e.staggerUntil=now+400;phase(e,'recover',400,now);
  }
  if (e.type==='balloon'&&amount>0) {
    e.regrowAt=now+THEME_TUNING.balloon.regrowMs;e.inflate=0;
    const part=A.enemies.find(o=>o.hp>0&&o.parentId===e.id&&o.type==='balloonPart');
    if (part) {part.hp=0;part.silent=true;e.invulnUntil=Math.max(e.invulnUntil||0,now+THEME_TUNING.balloon.popInvulnMs);A.blasts.push({id:`b-${++A.sequence}`,x:part.x,y:part.y,r:16,at:now,kind:'pop'});return 0;}
  }
  if (e.type==='shellback'&&e.guarding&&!broken&&amount>0&&A.shieldFacesHit(e,info,e.facing??0,60*DEG)) {
    A.batch21Guard(e,A.hitBy,now);
    return A.blockWithShield(e,info,now);
  }
  // The valve knight's front shield blocks and builds pressure (at most once per 150 ms).
  const valve=THEME_TUNING.valveKnight;
  if (e.type==='valveKnight'&&e.guarding&&!broken&&amount>0&&A.shieldFacesHit(e,info,e.facing??0,valve.shieldHalf)) {
    if (now>=(e.shieldCdAt||0)) {e.shieldCdAt=now+valve.blockCdMs;e.heat=Math.min(valve.maxPressure,(e.heat||0)+1);}
    return A.blockWithShield(e,info,now);
  }
  if (e.type==='hound'&&amount>0) {e.spiralR=Math.min(280,(e.spiralR||180)+90);}
  if (e.type==='mender'&&amount>0) {e.staggerUntil=now+300;e.nextAttack=now+MENDER.hitLockMs;e.linkIds=null;e.linkId=null;e.mending=false;}
  if (e.type==='herald'&&e.phase==='signal') {e.phase='hunt';e.nextAttack=now+3000;e.staggerUntil=now+500;A.cancelHazards(e.id);}
  if (e.type==='hound'&&amount>0) e.trailSlowUntil=now+1200;
  if (e.type==='alchemist'&&e.phase==='windup') e.brewDamage=(e.brewDamage||0)+amount;
  if (e.armor!=null&&e.armor!==1) return Math.max(1,Math.round(amount*e.armor));
  return amount;
}
// Returning true keeps the enemy alive (it changes form instead).
function onLethal(A,e,overkill,now){
  if (e.type==='skeleton'&&!e.reassembled&&e.phase!=='core'&&e.variant!=='golden') {
    e.fullHp=e.hpmax;e.coreContact=e.contact;
    e.bodyActionAt=now;e.phase='core';e.phaseUntil=now+2200;e.invulnUntil=now+500;e.hp=e.hpmax=Math.max(1,Math.round(e.fullHp*.3));e.contact=0;A.cancelHazards(e.id);stop(e);
    return true;
  }
  if (e.type==='gatekeeper'&&e.phase==='core') {
    e.tier='boss';e.phase='hunt';e.r=SPECS.gatekeeper.r;e.contact=Math.round(14*(e.power||1));e.hidden=false;e.hpmax=e.maxBossHp||e.hpmax;e.coreUsed=true;
    return false;
  }
  if (e.type==='gatekeeper'&&!e.coreUsed) {
    const twin=A.byId(e.pairId);
    if(!twin)return false;
    e.coreUsed=twin.coreUsed=true;
    e.maxBossHp=e.maxBossHp||e.hpmax;
    e.phase='core';e.tier='part';e.part=false;e.coreUntil=now+3000;e.hpmax=Math.max(1,Math.round((e.maxBossHp||e.hpmax)*.15));e.hp=e.hpmax;
    e.invulnUntil=now+500;e.r=18;e.contact=0;e.guard=false;e.guarding=false;e.hidden=true;e.passThrough=true;
    A.cancelHazards(e.id,()=>true);
    for(const part of A.enemies)if(part.parentId===e.id&&(part.gateFlag||part.gateStake)){part.hp=0;part.silent=true;}
    stop(e);
    return true;
  }
  return false;
}
function onPartKilled(A,parent,part,now,credit){
  if (parent.type==='sculptor'&&part.type==='pillar'&&!part.silent) pillarMud(A,parent,part.x,part.y,now);
  if (parent.type==='gateMarshal'&&part.type==='marshalGate'&&!part.silent) {
    A.cancelHazards(parent.id,h=>h.gateDrop);
    if (parent.hp>0) {parent.gateDropAt=0;phase(parent,'recover',1000,now);}
  }
  if (parent.type==='warden'&&part.type==='stake') {parent.staggerUntil=now+1500;parent.vulnerableUntil=now+3000;A.cancelHazards(parent.id,h=>h.anchorId===part.id);}
  if (parent.type==='gatekeeper'&&part.type==='stake'&&part.gateStake&&!part.silent) {
    A.cancelHazards(parent.id,h=>h.art==='gatekeeperChain');
    for(const other of A.enemies)if(other.id!==part.id&&other.parentId===parent.id&&other.gateStake&&other.stakePairId===part.stakePairId){other.hp=0;other.silent=true;}
    parent.staggerUntil=now+1000;parent.vulnerableUntil=now+1000;
  }
  if (parent.type==='maestro'&&part.type==='resobell'&&part.trueBell&&!part.silent) {
    parent.bellId=0;parent.bellExpireAt=0;parent.blastPoints=[];
    A.cancelHazards(parent.id,h=>h.bellId===part.id||h.echo&&h.armAt>now);
    for(const other of A.enemies)if(other.parentId===parent.id&&other.fakeBell&&other.maestroStage===part.maestroStage){other.hp=0;other.silent=true;}
    phase(parent,'stunned',3000,now);parent.vulnerableUntil=now+3000;
    parent.armor=1.5;
  }
  if (parent.type==='maestro'&&part.type==='resobell'&&part.fakeBell&&!part.silent) {
    A.addHazard(parent,{kind:'circle',x:part.x,y:part.y,r:120,armAt:now,until:now+150,damage:dmg(A,parent,15,now),blast:true,art:'maestroFakeBell'});
  }
  if (parent.type==='crab') onLateBossPartKilled(A,parent,part,now,credit);
  if (parent.type==='rootcrown'&&part.type==='knot'&&!part.silent) {
    A.cancelHazards(part.id,()=>true);
    if (parent.hp<parent.hpmax*.5) {
      A.addHazard(parent,{kind:'circle',x:part.x,y:part.y,r:110,armAt:now+600,until:now+750,damage:dmg(A,parent,16,now),blast:true,art:'sporeBurst',fx:'sporeBurstAnimation'});
      A.addCombatEffect(parent,'sporeBurstAnimation',now,480,{x:part.x,y:part.y,r:110,delay:600});
      for (const side of [-1,1]) {
        const a=Math.atan2(part.y-parent.y,part.x-parent.x)+side*.6;
        const m=A.spawn(null,'mite',now,{x:part.x+Math.cos(a)*24,y:part.y+Math.sin(a)*24},parent.level);
        m.part=true;m.parentId=parent.id;m.summonerId=parent.id;m.xp=0;m.invulnUntil=now+350;
        m.pushVx=Math.cos(a)*260;m.pushVy=Math.sin(a)*260;
      }
    }
  }
}
module.exports={THEME_TUNING,themeOf,BANNER_SPAWN_WEIGHT,BANNER_MAX_ALIVE,SPECS,AI,DASHERS,SHOOTERS,TIME_FIELDS,reacted,ELITES,BOSSES,THEME_ELITES,PVE_STARTERS,PVE_MIN_POOL,pveNormalPool,encounterFor,onSpawn,onDamage,onLethal,onPartKilled,followParent,recordPath,resetRailPath,stopRailRunIfInterrupted,angleDiff,saintSword,tryMaskSwap};
