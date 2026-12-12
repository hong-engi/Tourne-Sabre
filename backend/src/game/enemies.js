const {AUGMENT_VALS,modifiers,stats,levelToThreat,timeToThreat,SPELLS,worldLimit,BASE_RULES,PVE_DIFFICULTIES,normalizeDifficulty}=require('../../../frontend/src/gameRules');
const contracts=require('./contracts');
const V=AUGMENT_VALS;
const {CollisionWorld}=require('./collisions');
const bestiary=require('./bestiary');
const {install:installVariants,GIANT,attackRange}=require('./variants');
const {firstCircleHit,stageArena,playerHurtbox,enemyHurtbox,firstEllipseHit}=require('../../../frontend/src/arenaGeometry');
const {orbitalBladePose,bladeTouches,bladeTouchesBox}=require('../../../frontend/src/enemyWeaponGeometry');
const {install:installSnapshot,SERVER_ONLY}=require('./enemySnapshot');
const {install:installArenaWalls,BOSS_RING_R}=require('./arenaWalls');
const {install:installSpawning,threatScale,spawnPlan,REGULAR_DAMAGE,LOBBY_MAX_ENEMIES,LEASH_FROM,LEASH_TO,LEASH_SPREAD,LEASH_MIN}=require('./enemySpawning');
const {install:installHazardsShots}=require('./enemyHazardsShots');
const {install:installCombat,orbIndex,BLADE_POWER}=require('./enemyCombat');
const ATTACK_KNOCKBACK=260;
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
const BOMB_KNOCKBACK=750;// bomber blast push on the player (base ATTACK_KNOCKBACK is 260)
const BOMB_RADIUS=155,BOMB_TRIGGER=50,BOMB_FUSE_MS=900,SPIT_AIM_MS=550,SPIT_EVERY_MS=2300,SPIT_SPEED=260,SPIT_FAST_SPEED=SPIT_SPEED*2;
const spitterCharged=e=>e.hp<=e.hpmax*.5;
const BOSS_VACUUM_MS=1000;
const PVE_BOSS_SPAWN_INTERVAL_MS=5000;
const PVE_BOSS_REST_MS=5000;
const worldEdge=(mode)=>worldLimit(mode);
const clampWorld=(v,mode,r=0)=>Math.max(-worldEdge(mode)+r,Math.min(worldEdge(mode)-r,v));
const STALKER_RANGE=520,STALKER_RAMP_RATE=60,STALKER_MAX_EXTRA=400,STALKER_MAX_SPEED=520;
const SPLITTER_HOP_MS=1050,SPLITTER_DRAG=1.5,SPLITTER_BURST=5.4;
const MITE_HOP_MS=380,MITE_DRAG=4.2,MITE_BURST=2.2;
const TYPES = {
  spinner:  {r:24,hp:75,speed:200, xp:24,contact:13,unlock:2,mass:1.0},
  charger:  {r:45,hp:62,speed:50, xp:30,contact:13,unlock:1,mass:1.8},
  stalker:  {r:17,hp:36,speed:150,xp:18,contact:9, unlock:1,mass:.65},
  bomber:   {r:20,hp:30,speed:265,xp:18,contact:0, unlock:6,mass:.8},
  spitter:  {r:21,hp:51,speed:72, xp:24,contact:8, unlock:1,mass:.9},
  splitter: {r:30,hp:62,speed:48, xp:24,contact:12,unlock:13,mass:1.8,splitXp:8},
  mite:     {r:13,hp:15,speed:185,xp:0, contact:6, unlock:Infinity,mass:.5},
  ...bestiary.SPECS,
};
const spellDefs=Object.fromEntries(SPELLS.map(s=>[s.id,s]));
function bomberRadius(enemy){return Math.round(BOMB_RADIUS*attackRange(enemy));}
function spinnerBlade(enemy){
  const T=bestiary.THEME_TUNING.spinner,scale=attackRange(enemy);
  return {sw_r:T.swordOffset*scale,sw_w:T.swordWidth*scale,sw_h:T.swordLen*scale};
}
const DASH_PHASES=new Set(['lunge','dash','pushDash','dashSweep','rush','glide','charge','guardRush','enrageDash']);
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
// 변칙 개체 whose attacks carry their element and effects.
const ELEMENTAL_VARIANTS=new Set(['fire','frost','toxic','rift']);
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
    this.miracleSealsGiven = 0;
    this.ringWaveChallenge = null;
    this._ringWaveSeq = 0;
    this.blitzElite = null;
    this.blitzBoss = null;
    this.bossEncore = null;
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
  byId(id){return id?this.enemies.find(e=>e.id===id&&e.hp>0):null;}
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
      this.pveBossOrder=[];this.fieldEvent=null;this.fieldEventStage=0;this.fieldEventOrder=[];this.fieldRushCount=0;this.miracleSealsGiven=0;this.ringWaveChallenge=null;this._ringWaveSeq=0;this.blitzElite=null;this.blitzBoss=null;this.bossEncore=null;this.metaXpRemainders.clear();
      this.nextPvpEliteAt=0;this.nextPvpBossAt=0;this.nextCaptureOrbAt=0;this.eliteOrder=null;this.elitePacks=null;this.bossEliteSkip=0;this.attackState.clear();this.physics.clear();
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
        if (e.painEcho) {
          e.painEcho.born+=shift;
          if (e.painEcho.plungeAt) e.painEcho.plungeAt+=shift;
          for (const item of e.painEcho.echoes) item.at+=shift;
        }
        e.vx=0;e.vy=0;e.angularVelocity=0;
      });
      this.projectiles.forEach(s=>{
        for(const k of ['until','returnAt','recallAt','landAt','pauseAt','launchAt','restAt','spinDownAt','stopAt','homingAt','homingUntil','lastLavaAt'])if(s[k])s[k]+=shift;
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
        if (p.metaCritBuffUntil>now-shift) p.metaCritBuffUntil+=shift;
      }
      if(this.bossRing){
        this.bossRing.born+=shift;
        for(const obstacle of this.bossRing.obstacles||[]) if(obstacle.regenAt){
          obstacle.regenAt+=shift;obstacle.brokenAt+=shift;
        }
      }
      if(this.bossDelay)this.bossDelay.at+=dt*1000;if(this.ringWave)this.ringWave.at+=dt*1000;if(this.nextRingWave!=null)this.nextRingWave+=dt*1000;this.nextSpawn+=dt*1000;if(this.startedAt!==null)this.startedAt+=dt*1000;
      if (this.ringWaveChallenge) this.ringWaveChallenge.endsAt+=shift;
      if (this.blitzElite) {this.blitzElite.endsAt+=shift;this.blitzElite.startedAt+=shift;}
      if (this.blitzBoss) {this.blitzBoss.endsAt+=shift;this.blitzBoss.startedAt+=shift;}
      if (this.bossEncore) this.bossEncore.until+=shift;
      if (Array.isArray(this.variantCores)) for (const c of this.variantCores) if (c&&c.until) c.until+=shift;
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
    if (this.mode === 'pve'&&!this.lobby&&this.bossEncore) {
      const ep=players[0];
      if (ep) this.stepBossEncore(ep,now,dt);
    }
    if (this.mode === 'pve'&&!this.lobby&&!limitTutorialWaves&&!bossResting&&!this.bossEncore) {
      if (!this.seededMilestones) {
        this.seededMilestones = true;
        for (let m = 1; m < level; m++) if (this.pveEncounter(m)) this.encounters.add(m);
      }
      for (let m = 1; m <= level; m++) {
        const encounter = this.pveEncounter(m);
        if (encounter && !this.encounters.has(m)) {
          // Elite packs wait until no boss is up or about to arrive.
          if (encounter.tier!=='boss'&&!encounter.miniboss&&(this.bossDelay||this.bossFightActive())) continue;
          this.encounters.add(m);
          if (encounter.tier==='boss'||encounter.miniboss) {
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
          // 계약 '포위 증원': 정예 무리에 정예 1마리를 더 붙인다.
          const extra=contracts.anyContract(players,'swarmSurge')?(contracts.CONTRACT_FX.swarmSurge.eliteBonus||0):0;
          if (pack.length&&extra>0) {pack=pack.slice();for (let i=0;i<extra;i++) pack.push(pack[i%pack.length]);}
          for (const type of pack) this.spawn(player,type,now,this.aroundPlayer(player,460),m);
          if (pack.length) this.blitzElite={endsAt:now+18000,startedAt:now,active:true};
        }
      }
      if (this.bossDelay&&now>=this.bossDelay.at&&!this.bossFightActive()) {
        const {m,encounter}=this.bossDelay;this.bossDelay=null;
        const player = players[Math.floor(this.random()*players.length)];
        const foe=this.spawn(player,encounter.type,now,this.aroundPlayer(player,520),m);
        this.bossRing=this.makeBossRing(player,foe,now);
        this.blitzBoss={endsAt:now+30000,startedAt:now,active:true};
        if (!foe.miniboss) this.onBossStart?.(player._id,foe.type);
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
    if (!bossResting&&!this.lobby&&!this.bossEncore) this.stepFieldEvent(players,level,elapsed-this.pveThreatOffset,now,dt,bossUp);
    if (this.mode==='pve'&&!this.lobby&&!bossResting&&!this.bossEncore&&!limitTutorialWaves&&this.fieldEvent?.kind!=='rush') this.stepRingWave(players,level,now,bossUp);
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
    if (!bossUp) this.bossEliteSkip=0;
    const regular=this.spawnWeightCount()+(this.ringWave?.spots.length||0);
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
      const bossStage5=this.mode==='pve'&&bossUp&&!this.lobby&&!tutorial&&spawnLevel>=4&&(spawnLevel-4)%5===4;
      if (bossStage5&&this.bossEliteSkip>0) {
        this.bossEliteSkip--;
      } else if (!holdTutorialWaves&&(this.lobby?this.enemies.filter(e=>!e.part&&!e.twinB).length:regular) < cap) {
        if (bossStage5&&this.random()<1/3) {
          const theme=bestiary.THEME_ELITES[this.pveBossAt(spawnLevel)]||[];
          const eliteType=theme.length?theme[Math.floor(this.random()*theme.length)]:this.eliteFor(spawnLevel);
          this.spawn(player,eliteType,now,undefined,spawnLevel);
          this.bossEliteSkip=2;
        } else if (this.lobby) {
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
            const currentRegular=this.spawnWeightCount();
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
      const blinded=e.blindUntil>now;
      if (blinded) {
        const push=dt*1000+40;
        if (e.nextAttack>now) e.nextAttack+=push;else e.nextAttack=now+250;
        if (e.nextShot>now) e.nextShot+=push;else e.nextShot=now+250;
        if (e.nextSpecial>now) e.nextSpecial+=push;else e.nextSpecial=now+250;
        this.cancelDash(e,now);
      }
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
      else if (blinded&&!e.part&&!spec.fixed) {const ba=(e.blindAngle!=null?e.blindAngle:(e.blindAngle=this.random()*Math.PI*2));e.vx=Math.cos(ba)*base*0.45;e.vy=Math.sin(ba)*base*0.45;}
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
      if((e.type==='bomber'&&e.phase==='fuse')||(e.type==='bellows'&&e.flameAnchorUntil>now)){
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
          const box=playerHurtbox(target.x,target.y,target.r||25),eb=enemyHurtbox(e.x,e.y,e.r,e.type);
          if(firstEllipseHit(saintDash.x,saintDash.y,e.x,e.y,box.x,box.y,box.rx+eb.rx,box.ry+eb.ry)===null)continue;
          e.saintDashHits.add(id);
          damage.push({id,amount:this.outgoing(e,tuning.dashDamage*(e.power||1),now),source:'swordsaint:dash',sourceId:e.id,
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
      let primaryKilled=false;
      if (judge) {
        const jv=V.judgmentSmite,sk=this.sk(state);
        const dropJudgmentBolt=(cx,cy,strikeTime,strikePower,strikeBonus,primaryTarget)=>{
          this.reward(id).hits.push({id:`jsm-${++this.sequence}`,x:cx,y:cy,damage:0,smite:true,shockwave:true,aug:'judgmentSmite',r:jv.radius});
          const aoeTargets=this.enemies.filter(e=>!(e.spawnUntil>strikeTime)&&!(e.invulnUntil>strikeTime)&&e.hp>0&&!e.part&&Math.hypot(e.x-cx,e.y-cy)<jv.radius+e.r);
          let targetKilled=false;
          for (const e of aoeTargets) {
            const wasAlive=e.hp>0;
            const landed=this.damageEnemy(e,Math.max(1,Math.round(strikePower*strikeBonus(e))),id,{flags:{smite:true,aug:'judgmentSmiteSplash',fromX:cx,fromY:cy}},strikeTime);
            const killed=wasAlive&&landed>0&&e.hp<=0;
            if (precise&&killed) refund=Math.max(refund,V.xD03.refund);
            if (primaryTarget&&e===primaryTarget&&killed) targetKilled=true;
          }
          return targetKilled;
        };
        primaryKilled=dropJudgmentBolt(target.x,target.y,now,full*jv.power,bonus,target);
        for (let i=1;i<jv.count;i++) {
          (sk.later||(sk.later=[])).push({at:now+i*jv.staggerMs,run:t=>{
            const curP=this.playerInfo.get(id);
            if (!curP||!(curP.hp>0)) return;
            const curMod=modifiers(curP.augments),curPrecise=curMod.own.xD03;
            const curBase=stats(curP.lv||1,curP.augments,curP.difficulty,curP.mode==='pvp').damage*curMod.damageScale;
            const curFull=curBase*v.power,curBonus=e=>curPrecise&&big(e)?V.xD03.damage:1;
            const pool=this.enemies.filter(e=>!(e.spawnUntil>t)&&!(e.invulnUntil>t)&&e.hp>0&&!e.part&&Math.hypot(e.x-curP.x,e.y-curP.y)<jv.range+e.r)
              .sort((a,b)=>(curPrecise?(b.tier==='elite'||b.tier==='boss')-(a.tier==='elite'||a.tier==='boss'):0)||Math.hypot(a.x-curP.x,a.y-curP.y)-Math.hypot(b.x-curP.x,b.y-curP.y));
            let cx,cy;
            if (pool.length) {
              const pick=pool[Math.floor(this.random()*Math.min(pool.length,6))];
              cx=pick.x;cy=pick.y;
            } else {
              const a=this.random()*Math.PI*2,d=80+this.random()*180;
              cx=curP.x+Math.cos(a)*d;cy=curP.y+Math.sin(a)*d;
            }
            dropJudgmentBolt(cx,cy,t,curFull*jv.power,curBonus,null);
          }});
        }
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
}
const coreCtx = {
  TYPES, worldEdge, clampWorld, ATTACK_KNOCKBACK, REWIND_MS, PVP_BOSS_EVERY_MS, PVE_BOSS_REST_MS,
  BOMB_DAMAGE, BOMB_KNOCKBACK, BOMB_FUSE_MS, SPLITTER_HOP_MS, MITE_HOP_MS, DASH_PHASES,
  STALKER_MAX_EXTRA,
  ELEMENTAL_VARIANTS, bomberRadius, spinnerBlade, spitterCharged, orbIndex,
};
installSnapshot(EnemyArena, coreCtx);
installArenaWalls(EnemyArena, coreCtx);
installSpawning(EnemyArena, coreCtx);
installHazardsShots(EnemyArena, coreCtx);
installCombat(EnemyArena, coreCtx);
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
require('./batch35').install(EnemyArena,SERVER_ONLY);
require('./batchAnomaly').install(EnemyArena);
require('./skinTraits').install(EnemyArena);
// Balance constants the tests compare against, so a retune never breaks them.
const TUNING = {PVP_BOSS_EVERY_MS, REGULAR_DAMAGE, STALKER_MAX_SPEED, BOMB_RADIUS, BOMB_DAMAGE, BOMB_KNOCKBACK, SPIT_DAMAGE, SPIT_CHARGED_DAMAGE, SPIT_SPEED, SPIT_FAST_SPEED, SPIT_AIM_MS, BOSS_RING_R, LEASH_TO, LEASH_SPREAD, LEASH_MIN};
module.exports = {EnemyArena, SERVER_ONLY, swordHits, REWIND_MS, TYPES, threatScale, spawnPlan, BLADE_POWER, TUNING, DASH_PHASES};
