const {AUGMENT_VALS,modifiers}=require('../../../frontend/src/gameRules');
const V=AUGMENT_VALS;
const bestiary=require('./bestiary');
const {attackRange}=require('./variants');
// AI bookkeeping the client never reads (timers, internal targets, movement
// parts). It stays on the server so each 20Hz state stays small; telegraphs
// and shot paths are drawn by the client from phase/aim and velocity.
const SERVER_ONLY=new Set(['fieldEventId','stuckAt','detourUntil','detourDir','detourX','detourY','hammerStreak','rushFodder','convoy','shellShot','waveCast','thrustStart','saintDashHits','saintDashLeft','sparkAt','mortarReady','eruptReady','hugSince','shockReady','secondPathAt','knotAngle','bossEgg','burnBy','burnDamage','burnTick','name','level','xp','power','contact','seed','path','leapFromX','leapFromY','phaseUntil','nextAttack','speedScale','nextShot','moveVx','moveVy','pushVx','pushVy',
  'thrustDual','saintResumeSpin','guardPursuitLength','pursuitReadyAt',
  'staggerUntil','iceBreak','needleFocusStacks','twinHit','basicSwordRecoilUntil','reverseKnock','reverseStunUntil','weightReadyAt','hopVx','hopVy','nextHop','recoveringMovement','chargeElapsed','chargeFromX','chargeFromY','ramp','leapToX','leapToY','fieldSlowed',
  'leapStart','tpAt','pulseAt','motherId','hatchAt','keepAfterParent','dashX','dashY','spiralR','fullHp','coreContact','trailAt','trailX','trailY','trailHoldUntil','buildX','buildY',
  'nextSpecial','expireAt','launchPillarId','launchAngle','arriveAt','arriveX','arriveY','callCount','offsetSide','baseSpeedScale','stakeSide',
  'regrowAt','chainTurn','swapPending','orbTurn','brewing','brewDamage','planted','exposedUntil','exposeUntil','seen','revenge','combo','critHits','breakAt','igniteBurstAt','wallPush','needleHits','lastBy','lastByAt','phSeen','openAt','preemptAt','healRef','shotBurstAt','isolate','bang','bangSkip','lootStage','preyBy','emberGen','collideAt','shooter','summonerId','sparkAt','featherAt','pyroHeat','solarPillarAt','dominatedUntil','domHits','domStunCd',
  'gliding','attach','clawing','runEndX','runEndY','running','invulnUntil','volleyAngle','linkHealAt','dashA','slideVx','slideVy','slideUntil','slideDmg','slideAttack','hitIds','roleCheckAt','maskInit','maskRingA','maskSlot','pendingStake','burstLeft','burstAt','slamStart','participants','dashToX','dashToY','punched','compound','revHit','lightAt','arenaSized','sweptUntil','sweptBy','hookedUntil','thiefAt','sawAt','rpsStunAt','commandMarkUntil','commandMarkBy','titanStunCd','demoStunCd','windKnock','infightUntil','infightBy','infightHitAt','bladeDanceAt','bladeDanceUntil',
  'eggPoints','seedHeading','seedVolleyAt','eggDropAt','stakePoints','slamPoint','roleSwapAt','coreUntil','dashEndAt','guardDisabledUntil','maskDashTargets','maskDashAt','maskDashWarnUntil','maskDashUntil','maskSwapSince','maskSwapRoll','maskSwapLowHp','maskSwapUntil',
  'decoyExpireAt','bellExpireAt','blastPoints','drumPoints','patternFireAt','catchSpin','catchWarnAt','spinReadyAt','throwReadyAt','dropPoints','sutureReady','frostTrailAt',
  'gravStage','gravAt','gravBlastAt','gravX','gravY',
  'sutureDamage','sutureHits','featherSecondWarnAt','featherIndices','secondNoteAngle','turretWarnAt','enragePattern',
  'forgeAct','forgeCd','forgeLast','beamHazard','beamSecond','beamLocked','lockLeft','chargeLeft','chargeSecond','chargeV','chargeStep','chargeHazard','chargePrevX','chargePrevY','trailLeft','ventHazards','purgeSweep','shotAngle',
  'scrapWindupAt','isSplit','shotPlans','bankHitId','bankAngle','bankObsId','bankObsAt','splitStreak',
  'bellBeats','houndAccelTime','sabreBlades','pulseUntil','variantChain','_blitzCleared','ringWaveId','goldenFeverChild','painEcho']);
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
function install(EnemyArena, ctx) {
  const {BOMB_FUSE_MS,ELEMENTAL_VARIANTS,MITE_HOP_MS,SPLITTER_HOP_MS,STALKER_MAX_EXTRA,bomberRadius,spinnerBlade,spitterCharged}=ctx;
  Object.assign(EnemyArena.prototype, {
    snapshot(now=this.lastTime??0) {return this.enemies.map(e => {
      const row={};
      // false/null read the same as missing on the client, so they are not sent.
      for (const k in e) if (!SERVER_ONLY.has(k)&&e[k]!==false&&e[k]!=null) row[k]=wire(e[k]);
      if(!(e.spawnUntil>now)){delete row.spawnAt;delete row.spawnUntil;}
      if (e.type==='spitter'&&spitterCharged(e)) row.charged=true;
      if (e.type==='stalker'&&e.ramp>0) row.rampRatio=wire(Math.min(1,e.ramp/STALKER_MAX_EXTRA));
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
      if(e.ledgerUntil>now){row.ledgerUntil=e.ledgerUntil;if(e.ledgerCd>now)row.ledgerCd=e.ledgerCd;}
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
      active('bell',e.bellUntil);
      active('root',e.rootedUntil);
      active('frozen',e.frozenUntil,e.iceRootUntil);
      active('slow',e.skSlow<1?e.skSlowUntil:0,e.fieldSlowed?now+150:0,e.overheated?e.burnUntil:0);
      active('exhaust',e.exhaustUntil);
      active('burn',e.burnUntil,e.tamedBurnUntil);
      active('overheat',e.overheated?e.burnUntil:0);
      active('bleed',e.bleedUntil);
      active('vulnerable',e.exposeUntil,e.exposedUntil,e.vulnerableUntil,e.dominatedUntil,e.clashUntil,e.superconductUntil,e.vacuumUntil,e.sweptUntil,e.hookedUntil,e.absZeroUntil,e.riposteMarkUntil,e.execMarkUntil,e.b35vulnUntil,e.b35sancUntil,e.galeResVulnUntil);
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
      if(e.painEcho&&(e.painEcho.echoes.length||now<(e.painEcho.plungeAt||0)+260)){
        row.painEcho={
          total:e.painEcho.total,
          done:e.painEcho.done,
          nextAt:e.painEcho.echoes.length?e.painEcho.echoes[0].at:0,
          born:e.painEcho.born,
          plungeIdx:e.painEcho.plungeIdx,
          plungeAt:e.painEcho.plungeAt,
        };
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
      if (e.type==='stake'&&e.pulseUntil>now) row.pulsing=1;
      if (e.stolenOrbs&&e.stolenOrbs.length>0) row.stolenCount=e.stolenOrbs.length;
      if (e.variantChain&&now<e.variantChain.until) row.variantChain=e.variantChain.step;
      return row;
    });},
    fieldEventSnapshot(now){
      const event=this.fieldEvent,ward=event.kind==='ward',blood=event.kind==='blood';
      const progress=blood?event.held/2000:ward&&event.armedAt?(now-event.armedAt)/8000:0;
      return compactObj({id:event.id,kind:event.kind,x:wire(event.x),y:wire(event.y),r:event.r,inner:event.inner,outer:event.outer,
        left:Math.max(0,Math.ceil((event.endsAt-now)/1000)),kills:event.goal?event.kills:undefined,goal:event.goal||undefined,
        hits:event.kind==='convoy'?event.hits:undefined,armed:event.armedAt?1:undefined,hp:event.dollHp,hpmax:event.dollHpMax,
        lock:blood||ward?1:undefined,progress:Math.min(1,Math.max(0,progress)),golden:event.golden?1:undefined});
    },
    fieldEventEndSnapshot(now){
      const end=this.fieldEventEnd;
      return end&&now-end.at<1500?{kind:end.kind,x:wire(end.x),y:wire(end.y),ok:end.ok?1:0,age:Math.round(now-end.at)}:null;
    },
    state(now) {
      let blitzTimer=null;
      if ((this.lastPlayers||[]).some(p=>p&&p.meta&&p.meta.blitzHuntRank>0)) {
        if (this.blitzBoss&&this.blitzBoss.active&&now<this.blitzBoss.endsAt) {
          blitzTimer={kind:'boss',remainMs:Math.max(0,Math.round(this.blitzBoss.endsAt-now)),totalMs:this.blitzBoss.totalMs||Math.max(1,Math.round(this.blitzBoss.endsAt-(this.blitzBoss.startedAt||now)))};
        } else if (this.blitzElite&&this.blitzElite.active&&now<this.blitzElite.endsAt) {
          blitzTimer={kind:'elite',remainMs:Math.max(0,Math.round(this.blitzElite.endsAt-now)),totalMs:this.blitzElite.totalMs||Math.max(1,Math.round(this.blitzElite.endsAt-(this.blitzElite.startedAt||now)))};
        }
      }
      const bossEncore=this.bossEncore&&now<this.bossEncore.until
        ?{x:wire(this.bossEncore.x),y:wire(this.bossEncore.y),r:this.bossEncore.r,remainMs:Math.max(0,Math.round(this.bossEncore.until-now)),pct:Math.min(1,(this.bossEncore.held||0)/1500)}
        :null;
      const variantCores=(this.variantCores||[]).filter(c=>now<c.until).map(c=>({id:c.id,x:wire(c.x),y:wire(c.y),kind:c.kind,axis:c.axis,remainMs:Math.max(0,Math.round(c.until-now))}));
      return {enemies:this.snapshot(now),
        projectiles:this.projectiles.map(({id,owner,x,y,vx,vy,r,kind,sourceType,sourceId,slow,sizeScale,red,swattable,spinAngle,spinMs,turnStart,turnAim,turnMs,vfx,aug,spinDownAt,stopAt})=>({id,owner,...(vfx?{vfx}:{}),...(aug==='recycleShot'?{art:aug}:{}),x:wire(x),y:wire(y),vx:wire(vx*(slow||1)),vy:wire(vy*(slow||1)),r,spinAngle,...(spinMs?{spinMs:Math.round(spinMs)}:{}),...(turnStart!=null?{turnAim:Math.round(turnAim*1000)/1000,turnT:Math.round(now-turnStart),turnMs}:{}),...(kind==='wheel'&&spinDownAt?{spinDownAge:Math.max(0,Math.round(now-spinDownAt)),spinDownMs:Math.max(1,Math.round((stopAt||spinDownAt+3000)-spinDownAt))}:{}),...(sizeScale?{sizeScale}:{}),...(red?{red:true}:{}),...(owner==='enemy'&&swattable?{swattable:true}:{}),
          kind:kind||(sourceType==='spitter:shot'?'spit':undefined),...(kind==='sabreWave'&&sourceType?{sourceType}:{}),...(owner==='player'&&sourceId!=null?{by:String(sourceId)}:{})})),
        // Hazard timing is relative (ms from now) so clients need no clock sync.
        hazards:this.hazards.map(h=>compactObj({id:h.id,anchorId:h.followActive?h.sourceId:undefined,endId:h.endId,kind:h.kind,x:h.x,y:h.y,r:h.r,angle:h.angle,length:h.length,width:h.width,spread:h.spread,
          from:h.from,to:h.to,growFrom:h.growFrom,band:h.band,sizeScale:h.sizeScale,gapAngle:h.gapAngle,gapSize:h.gapSize,gapCount:h.gapCount>1?h.gapCount:undefined,showIn:h.showAt>now?Math.round(h.showAt-now):undefined,armIn:Math.round(h.armAt-now),left:Math.round(h.until-now),total:Math.round(h.armAt-h.born),coolAge:h.cooledAt!=null?Math.max(0,Math.round(now-h.cooledAt)):undefined,fx:h.fx,vfx:h.vfx,trail:h.trail,
          harmful:h.damage>0||!!h.statusOnly||!!h.telegraph&&!h.rest,rest:h.rest,bar:!!h.bar,arrow:!!h.arrow,roundEnds:h.roundEnds||undefined,sweep:!!h.sweep,sweepReverse:h.sweepReverse||undefined,noConeStroke:h.noConeStroke||undefined,redSabre:h.redSabre||undefined,bladeArt:h.bladeArt||(h.redSabre?h.sourceType:undefined),bomb:!!h.bomb,flask:h.flask||undefined,growMs:h.growMs||undefined,blast:!!h.blast,fromX:h.fromX,fromY:h.fromY,effect:h.effect,force:h.force,onePush:h.onePush,bounceWall:h.bounceWall||undefined,art:h.art,order:h.order,style:h.style??(h.fire?'fire':h.poison?'poison':h.frost?'frost':h.wind?'wind':h.trap?'trap':h.echo?'echo':h.chain?'chain':h.marker?'marker':null)})),
        blasts:this.blasts.map(({id,x,y,r,kind,art,color})=>compactObj({id,x,y,r,kind,art,color})),threat:this.threatPreview(now),
        // Player skill areas, drawn in the owner's colours (timing relative).
        tamedVariants:this.tamedVariantRows(now),
        skillZones:this.zones.filter(z=>!z.hideScarStroke&&(!z.needleFlight||z.travelLeft!==undefined||z.echo)&&!((z.followOwner||z.autoAim)&&now<z.armAt&&!z.warn&&!z.echo)
          &&(z.power>0||z.fx||z.status||z.pull||z.sanctum||z.banner||z.portal||z.crack||(z.look==='concaveMirror'&&z.until>now))).map(z=>{const row=compactObj({id:z.id,owner:z.owner,skill:z.skill,look:zoneLook(z),kind:z.shape,x:z.x,y:z.y,r:z.r,ring:z.ring,angle:z.angle??(z.flight&&z.dirX!=null?Math.atan2(z.dirY,z.dirX):undefined),length:z.len,width:z.w,spread:z.spread,
          age:Math.round(now-z.born),every:z.every,tag:z.tag,ticks:z.look==='gale'?V.reverseGale.ticks:undefined,bladeAngle:z.bladeAngle,spinDirection:z.spinDirection,armIn:Math.round(z.armAt-now),left:Math.round(z.until-now),warn:!!z.warn,support:!!(z.sanctum||z.banner),red:!!z.red,
          orbitPhase:z.tag==='orbitSaw'?z.phase:undefined,
          mine:!!z.mine,moving:!!(z.flight&&!z.landed&&(!z.waitArm||now>=z.armAt)),impactAge:z.impactAt!=null?Math.max(0,Math.round(now-z.impactAt)):undefined,umbrella:z.umbrellaUntil>now?1:undefined,outline:z.outline,corpseType:z.corpseType,horizonCut:z.horizonCut,sheath:z.sheath,specialNeedle:z.specialNeedle||undefined,
          iaidoAim:z.iaidoAim&&!z.copy,
          scarSweep:z.scarSweep,scarReverse:z.scarReverse,crossStrokes:z.crossStrokes,crossSwing:z.copy?undefined:z.crossSwing,
          echo:z.echo||null,attachEnemyId:z.attachEnemyId!=null?z.attachEnemyId:undefined,follow:(z.follow||z.followOwner&&now>=z.armAt)&&!z.drift&&!z.flight?1:undefined,...(z.echo||z.look==='lob'?{castX:z.castX,castY:z.castY}:{})});if(z.echo)row.echoLead=!!z.echoLead;const speed=z.flight&&!z.landed&&(!z.waitArm||now>=z.armAt)?z.flight.speed:z.drift;if(speed&&z.dirX!=null&&!row.follow){row.vx=wire(z.dirX*speed/1000);row.vy=wire(z.dirY*speed/1000);if(z.flight&&!z.landed)row.moveLeft=Math.round((z.flight.range-z.flight.traveled)/speed*1000);else if(z.travelLeft!==undefined){row.moveLeft=Math.round(z.travelLeft/speed*1000);}}else if(!row.follow){const m=wireVelocity(z,z.x,z.y,now);if(m){row.vx=wire(m.vx);row.vy=wire(m.vy);}}return row;})
          .concat((this.boulders||[]).map((b,i)=>{const v=V.giantBoulder;return {id:`boulder-${b.id||i}`,owner:b.owner,skill:'giantBoulder',look:'boulderRoll',kind:'circle',tag:'giantBoulder',renderOnly:1,x:wire(b.x),y:wire(b.y),r:v.radius,moving:1,vx:wire(b.dx*v.speed/1000),vy:wire(b.dy*v.speed/1000),age:Math.max(0,Math.round(now-(b.born||now))),left:Math.max(0,Math.round((v.range-b.traveled)/v.speed*1000))};}))
          .concat((this.renderZones||[]).filter(z=>z.until>now).map(z=>compactObj({id:z.id,owner:z.owner,skill:z.skill,look:zoneLook(z),kind:z.kind||'circle',tag:z.tag,renderOnly:1,x:z.x,y:z.y,r:z.r,angle:z.angle,length:z.length,width:z.width,age:Math.max(0,Math.round(now-z.born)),armIn:z.armAt==null?undefined:Math.round(z.armAt-now),left:Math.max(0,Math.round(z.until-now)),variant:z.variant,follow:z.follow?1:undefined})))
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
            const orbRow=mod.own.bloodFuelVampOrb&&this.b35OrbRow(owner,p,sk,now);
            if(orbRow)rows.push(orbRow);
            if(mod.tempest&&p.skillState?.fast)rows.push({id:`tempest-${owner}`,owner,skill:'tempest',look:'tempestSuction',
              kind:'circle',renderOnly:1,follow:1,x:p.x,y:p.y,r:300,ring:190,armIn:0,left:250});
            if(sk?.bumperActive)rows.push({id:`bumper-${owner}`,owner,skill:'doomRoulette',look:'lightspeedSlash',
              kind:'circle',renderOnly:1,follow:1,x:p.x,y:p.y,r:(p.r||25)+28,armIn:0,left:250});
            if(sk?.casino?.rule==='bust'&&sk.casino.until>now)rows.push({id:`casino-bust-${owner}`,owner,skill:'casinoRoyale',look:'casinoBustTimer',
              kind:'circle',renderOnly:1,follow:1,x:p.x,y:p.y,r:V.casinoRoyale.bustSurviveRadius,armIn:0,left:Math.max(0,Math.round(sk.casino.until-now))});
            if(sk?.gravityCollapse&&sk.gravityCollapse.until>now)rows.push({id:`grav-${owner}`,owner,skill:'doomRoulette',look:'gravityWell',
              kind:'circle',renderOnly:1,x:sk.gravityCollapse.x,y:sk.gravityCollapse.y,r:320,armIn:0,left:Math.max(0,Math.round(sk.gravityCollapse.until-now))});
            if(sk?.blindWheels?.length){
              for(const wh of sk.blindWheels){
                if(wh.until>now)rows.push({id:wh.id,owner,skill:'blindRoulette',look:'blindWheelProj',
                  kind:'circle',renderOnly:1,x:wire(wh.x),y:wire(wh.y),r:wh.r,angle:wire(wh.angle||0),armIn:0,left:Math.max(0,Math.round(wh.until-now))});
              }
            }
            return rows;
          })),
        walls:this.walls.map(w=>{const row=compactObj({id:w.id,owner:w.owner,x:w.x,y:w.y,ox:w.ox,oy:w.oy,off:w.off,emergeMs:w.emergeMs,fullLen:w.fullLen,angle:w.angle,length:w.len,width:w.w,left:Math.round(w.until-now),age:Math.round(now-(w.born??now)),burn:!!w.burn,launched:w.launched,
          citadel:w.citadel&&!w.launched&&w.centerLeader&&w.citadelHex?{x:wire(w.citadelCenter.x),y:wire(w.citadelCenter.y),r:w.citadelRadius}:undefined});const sp=w.launched?V.wallLaunch.speed:w.chase&&now<w.until?w.chase:0;if(sp){const dx=w.launched?w.nx:w.moveDx??w.nx,dy=w.launched?w.ny:w.moveDy??w.ny;row.vx=wire(dx*sp/1000);row.vy=wire(dy*sp/1000);}return row;}),
        decoys:this.decoys.filter(d=>!d.hidden).map(d=>{const row=compactObj({id:d.id,owner:d.owner,x:d.x,y:d.y,r:d.r,left:Math.round(d.until-now),hp:Math.round(d.hp||0),hpmax:d.hpmax,flag:d.flag||undefined,mirror:d.mirror||undefined,scarecrow:d.scarecrow||undefined,golem:d.golem||undefined,size:d.size||undefined,spin:d.bladeSpin||undefined});const m=wireVelocity(d,d.x,d.y,now);if(m){row.vx=wire(m.vx);row.vy=wire(m.vy);}return row;}),
        orbs:this.orbs.map(o=>compactObj({id:o.id,kind:o.kind,x:o.x,y:o.y,r:o.r,xp:o.xp,age:o.born!=null?Math.max(0,Math.round(now-o.born)):undefined,vac:o.vac||undefined,weapon:o.weapon||undefined,mystery:o.mystery||undefined,vending:o.vending||undefined,energy:o.energy||undefined,progress:o.kind==='capture'?Math.round(((o.progress||0)/o.holdMs)*100)/100:undefined,holder:o.holderId||undefined,owner:o.owner,prismatic:o.prismatic})),
        fieldEvent:this.fieldEvent?this.fieldEventSnapshot(now):null,
        fieldEventEnd:this.fieldEventEndSnapshot(now),
        physics:Object.fromEntries(this.physicsLedger||[]),
        ...(this.bossRing?{bossRing:this.bossArenaSnapshot(now)}:{}),
        ...(blitzTimer?{blitzTimer}:{}),
        bossEncore,
        variantCores,
        ...(this.stageTheme()?{stageTheme:this.stageTheme()}:{})};
    },
  });
}
module.exports = {install, SERVER_ONLY, wire, compactObj, zoneLook};
