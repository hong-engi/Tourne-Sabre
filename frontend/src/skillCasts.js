// Client half of the expansion skills, spells and augments (AUGMENT.md).
// The client owns its own body (moves, speed, extra blades it draws) and the
// cooldown display; every cast is reported to the server as a burst, and the
// server owns damage, statuses, shields and heals (backend skillEngine.js).
const {AUGMENT_VALS:V,modifiers,specFor,SKILLS,SPELLS,DEFAULT_SKILLS,LOOT_WEAPON,LOOT_WEAPON_SIZE,lootBladeKind}=require('./gameRules');
const {crossScarDuration}=require('./skillBook');

const QWER=new Set(SKILLS.map(s=>s.id));
const defOf=id=>SKILLS.find(s=>s.id===id)||SPELLS.find(s=>s.id===id);
let world={enemies:[],walls:[]};
// frameUpdater hands us the latest enemy snapshot for targeted moves.
export function setWorld(enemies,walls,fieldEvent){world.enemies=enemies||[];if(walls)world.walls=walls;world.fieldEvent=fieldEvent||null;}
// 피의 제단·수호 거점 안에서는 돌진과 순간이동이 막힌다.
export function moveLocked(player){
  const ev=world.fieldEvent;
  return !!(ev&&ev.lock&&player&&player.pos&&Math.hypot(player.pos.x-ev.x,player.pos.y-ev.y)<=ev.r);
}
const pinned=player=>!!player.stationary||moveLocked(player);

export function bookState(s){
  if(!s.book)s.book={buffs:[],blades:{},recast:{},moves:null,history:[],anchor:null,mark:null,charges:{},
    chargeAt:{},garden:null,banner:null,cleanseUntil:0,phaseUntil:0,dances:0,heartAt:0,lastShield:0};
  return s.book;
}
const facing=s=>{const f=s.facing||{x:0,y:-1},l=Math.hypot(f.x,f.y)||1;return {x:f.x/l,y:f.y/l};};
function pushBurst(player,kind,id,extra,from){
  const s=player.skills,f=facing(s),at=kind==='cast'&&s.volleyIds?s.volleyIds.indexOf(id):-1;
  if(at>=0)s.volleyIds.splice(at,1);
  s.bursts.push({kind,id,x:player.pos.x,y:player.pos.y,ox:from?from.x:player.pos.x,oy:from?from.y:player.pos.y,dx:f.x,dy:f.y,...(at>=0?{volley:true}:{}),...(extra||{})});
}
function teleport(player,x,y){if(moveLocked(player))return;player.pos.x=x;player.pos.y=y;if(player.bound)player.bound();}
export function nearestEnemy(player,range){
  let best=null,bd=Infinity;
  for(const e of world.enemies){if(!(e.hp>0))continue;const d=Math.hypot(e.x-player.pos.x,e.y-player.pos.y);if(d<range+(e.r||0)&&d<bd){bd=d;best=e;}}
  return best;
}
export function liveEnemies(){return world.enemies;}
// Server sword walls (검벽) seen this frame: 성벽 포대 lengthens turret blades next to one.
export function liveWalls(){return world.walls;}
export function enemyById(id){return world.enemies.find(e=>e.id===id&&e.hp>0)||null;}
export function nearestGap(pos){
  let best=Infinity;
  for(const e of world.enemies){if(!(e.hp>0))continue;const d=Math.hypot(e.x-pos.x,e.y-pos.y)-(e.r||0);if(d<best)best=d;}
  return best;
}
// Start a move. Returns false when it needs a target and has none.
function startMove(player,move,now){
  const s=player.skills,b=bookState(s),f=facing(s),at={x:player.pos.x,y:player.pos.y};
  if(!move||pinned(player))return true;
  if(move.kind==='dash'){b.moves={dir:f,dist:move.dist,done:0,start:now,ms:move.ms||150};return true;}
  if(move.kind==='blink'){teleport(player,at.x+f.x*move.dist,at.y+f.y*move.dist);return true;}
  if(move.kind==='nearest'){
    const t=nearestEnemy(player,move.range);if(!t)return !!move.optional;
    const dx=t.x-at.x,dy=t.y-at.y,d=Math.hypot(dx,dy)||1,go=Math.max(0,d-move.stop-(t.r||0));
    teleport(player,at.x+dx/d*go,at.y+dy/d*go);s.facing={x:dx/d,y:dy/d};return true;
  }
  if(move.kind==='turret'){
    const t=(s.turrets||[]).filter(t=>t.until>now&&Math.hypot(t.x-at.x,t.y-at.y)<move.range).sort((a,c)=>Math.hypot(a.x-at.x,a.y-at.y)-Math.hypot(c.x-at.x,c.y-at.y))[0];
    if(t)teleport(player,t.x,t.y);
    else teleport(player,at.x+f.x*move.dist,at.y+f.y*move.dist);
    return true;
  }
  return true;
}
function applyBuffs(player,spec,now){
  const b=bookState(player.skills);
  if(spec.speed)b.buffs.push({speed:spec.speed[0],until:now+spec.speed[1]});
  if(spec.spin)b.buffs.push({spin:spec.spin[0],until:now+spec.spin[1]});
  if(spec.length)b.buffs.push({length:spec.length[0],until:now+spec.length[1]});
  if(spec.phase)b.phaseUntil=Math.max(b.phaseUntil,now+spec.phase);
  if(spec.cleanse)b.cleanseUntil=Math.max(b.cleanseUntil,now+spec.cleanse);
  if(spec.after)b.after={mult:spec.after[0],ms:spec.after[1],at:now+(spec.speed?spec.speed[1]:defOf(spec.id).duration||0)};
  if(spec.blades)b.blades[spec.id]={...spec.blades,until:now+spec.blades.ms,angle:0};
  if(spec.garden)b.garden={x:player.pos.x,y:player.pos.y,r:spec.garden.r,rate:spec.garden.rate,until:now+spec.garden.ms};
  if(spec.banner)b.banner={x:player.pos.x,y:player.pos.y,r:spec.banner.r,until:now+spec.banner.ms,follow:!!spec.follow};
}
// Cast an expansion skill or spell. Returns true when it went off.
export function castBook(player,id,now){
  const s=player.skills,spec=specFor(id,player.augments);
  if(!spec)return false;
  if(spec.pveOnly&&player.mode==='pvp')return false;
  const b=bookState(s),mod=modifiers(player.augments),isQ=QWER.has(id),cds=isQ?s.cooldowns:s.spellCooldowns;
  const specialistCut=mod.originSpecialistSkill===id&&V.originSpecialist?V.originSpecialist.cooldownCut:0;
  const cooldown=player.noCooldown?0:spec.cooldown*(mod[`${id}Cooldown`]??1)*(isQ?mod.hasteCooldown:mod.spellCooldown)*(1-specialistCut);
  // Recast inside the window instead of a new cast.
  const r=b.recast[id];
  if(r&&now<r.until&&r.left>0){
    r.left--;
    const from={x:player.pos.x,y:player.pos.y};
    pushBurst(player,'recast',id,{},from);
    return true;
  }
  // Charges: refill one at a time.
  if(spec.charges){
    const max=spec.charges;
    if(player.noCooldown){b.charges[id]=max;b.chargeAt[id]=0;cds[id]=0;}
    else{
      if(b.charges[id]===undefined)b.charges[id]=max;
      while(b.charges[id]<max&&now>=(b.chargeAt[id]||0)&&b.chargeAt[id]){b.charges[id]++;b.chargeAt[id]=b.charges[id]<max?b.chargeAt[id]+cooldown:0;}
      if(b.charges[id]<=0)return false;
      b.charges[id]--;
      if(!b.chargeAt[id])b.chargeAt[id]=now+cooldown;
      cds[id]=b.charges[id]>0?0:b.chargeAt[id];
    }
  } else {
    if(!player.noCooldown&&now<(cds[id]||0))return false;
  }
  const from={x:player.pos.x,y:player.pos.y};
  if(id==='crossScar'){
    const target=nearestEnemy(player,spec.fx[0].range);
    if(target){const dx=target.x-player.pos.x,dy=target.y-player.pos.y,d=Math.hypot(dx,dy)||1;s.facing={x:dx/d,y:dy/d};}
  }
  if(!startMove(player,spec.move,now)){
    // No target: the cast fizzles, so give the charge back.
    if(spec.charges&&!player.noCooldown){
      b.charges[id]=Math.min(spec.charges,(b.charges[id]??0)+1);
      if(b.charges[id]>=spec.charges)b.chargeAt[id]=0;
      cds[id]=0;
    }
    return false;
  }
  const dur=spec.scarSwing?crossScarDuration(spec.scarSwing):(spec.duration||0);
  if(!spec.charges)cds[id]=player.noCooldown?0:now+dur+cooldown;
  (isQ?s.until:s.spellUntil)[id]=now+dur;
  s.castAt[id]=now;
  applyBuffs(player,spec,now);
  if(id==='markShot')b.mark=null;
  else if(spec.recast)b.recast[id]={until:now+spec.recast,left:spec.recasts||1};
  if(id==='iaido'||id==='swordWall')b.recast[id]=spec.recast?b.recast[id]:null;
  pushBurst(player,'cast',id,{},from);
  return true;
}
// Report casts of the original abilities so server-side augment hooks run,
// and handle their recasts (X-R02 turret recall).
// Only augments that react to casts need these reports.
const CAST_HOOKS=['slamFreeze','xW01','xE02','xR02','tempest','magnetLeap','chainRush','xD01','timeShell','fortress','hookStep','afterimage','retreatGust','beatWalk','turretWell','stormTrail','phoenix','fillGap','fourBreaths','endlessDance','galeResonance','echoArt','timeSplitter','heatLeft','sheath','dawnForge','tipWatch','moveShot','manaLoop','doubleCast','bodyBash','lastCharge','skillAmp','skillEcho','singleFocus','energyRelease','savedMana','reverseGale','reverseKnockStun','giantPulse','accelBurst','thrustPierce','dashFlame','twinCross','twinCrossBlast','turretBlast','turretSlam','turretLink','boomerangOrbit','boomerangMagnet','boomerangCatch','boomerangSplit','wallBank','wallChase','perfectTiming','mirrorWorld','shockAbsorb','skillCopy','wizard','volleyCast','meteorSlam','ghostRampage','twinOrbitDetour','decoyTurret','throwTurret','turretSupportFire','timeLoop','dashCancel','comboThrustBoomerang','skillEchoMark','boomerangHover','comboBoomerangSaw','skillChainBurst','reverseChainReset','reverseRewind','earthPlant','giantSlayerBlade','centrifugalThrow','emergencyBrake','thousandSpears','giantShatter','turretTeleport','wildBoomerang','crackedEarth','quakeLine','fallingSlamBlades','doubleTremor','ghostSlipstream','comboHealBlink','comboGhostBlink','ghostBreath','healDurationExtend','burningWeakness','sonicBlast'];
export function castClassic(player,id,now,from,lastCharge,passiveReverse){
  if(id==='reverse'){
    const s=player.skills;
    pushBurst(player,'cast',id,{bladeAngle:player.sw_angle,spinDirection:s.direction,reverseDur:s.reverseDur,reverseTurns:s.reverseTurns,passiveReverse},from);
    return;
  }
  const mod=modifiers(player.augments),own=mod.own;
  const gambleHook=(own.slotMachine&&SKILLS.some(s=>s.id===id))||(own.wildCardSpell&&SPELLS.some(s=>s.id===id));
  const chronoHook=(mod.synergy&&mod.synergy.chronomancer||0)>=4;
  if(id!=='blink'&&!gambleHook&&!chronoHook&&!CAST_HOOKS.some(k=>own[k]))return;
  pushBurst(player,'cast',id,id==='boomerang'&&player.skills.boomWild?{wild:player.skills.boomWild}:id==='turret'&&player.skills.lastTurretId?{turretId:player.skills.lastTurretId}:(lastCharge?{lastCharge:true}:{}),from);
}
// A straight dash along the facing (돌격).
export function startDash(player,dist,ms,now){
  if(pinned(player))return;
  bookState(player.skills).moves={dir:facing(player.skills),dist,done:0,start:now,ms:ms||150};
}
// Turn to face the nearest living enemy within range (갈고리 발걸음).
export function aimNearest(player,range){
  const t=nearestEnemy(player,range);if(!t)return null;
  const dx=t.x-player.pos.x,dy=t.y-player.pos.y,d=Math.hypot(dx,dy)||1;
  player.skills.facing={x:dx/d,y:dy/d};return t;
}
// 자력 도약: pressing the turret key while one stands leaps onto it (once per turret).
export function leapToTurret(player,now){
  const s=player.skills,mod=modifiers(player.augments);
  if(!mod.own.magnetLeap||pinned(player))return false;
  const b=bookState(s),t=(s.turrets||[]).filter(t=>t.until>now).slice(-1)[0];
  if(!t||b.leapt===t.id)return false;
  b.leapt=t.id;
  const from={x:player.pos.x,y:player.pos.y};
  teleport(player,t.x,t.y);
  pushBurst(player,'recast','turret',{leap:true},from);
  return true;
}
export function recallTurret(player,now){
  const s=player.skills,mod=modifiers(player.augments);
  if(!mod.own.xR02||player.stationary)return false;
  const b=bookState(s),t=(s.turrets||[]).filter(t=>t.until>now).slice(-1)[0];
  if(!t||b.recalled===t.id)return false;
  b.recalled=t.id;
  const tx=t.x,ty=t.y;
  t.x=player.pos.x;t.y=player.pos.y;t.copy.pos.x=t.x;t.copy.pos.y=t.y;
  pushBurst(player,'recast','turret',{tx,ty});
  return true;
}
// 검 포탑 자폭: pressing the turret key again blows up the newest turret where it stands.
export function detonateTurret(player,now){
  const s=player.skills,mod=modifiers(player.augments);
  if(!mod.own.turretBlast||player.stationary)return false;
  const t=(s.turrets||[]).filter(t=>t.until>now).slice(-1)[0];
  if(!t)return false;
  t.until=now;
  pushBurst(player,'recast','turret',{blast:true,turretId:`turret-${t.id}`,tx:t.x,ty:t.y});
  return true;
}
// Per-frame: moves, buffs, history; returns multipliers for the
// sword and whether the body is phasing.
// 표식 dashes on its own once the mark runs out. It follows the marked enemy while it
// lives and keeps the last place it was seen once it dies (or leaves the snapshot).
function markDash(player,b,now){
  const m=b.mark,e=enemyById(m.id);
  if(e){m.x=e.x;m.y=e.y;}
  if(now<m.dashAt)return;
  b.mark=null;
  const spec=specFor('markShot',player.augments),from={x:player.pos.x,y:player.pos.y};
  const dx=m.x-from.x,dy=m.y-from.y,d=Math.hypot(dx,dy)||1,go=Math.max(0,d-spec.stopDistance);
  teleport(player,from.x+dx/d*go,from.y+dy/d*go);
  if(d>1)player.skills.facing={x:dx/d,y:dy/d};
  pushBurst(player,'recast','markShot',{},from);
}
export function bookWeapon(player,now,dt){
  const s=player.skills,b=bookState(s),mod=modifiers(player.augments);
  if(b.mark)markDash(player,b,now);
  b.history.push({x:player.pos.x,y:player.pos.y,t:now});
  while(b.history.length&&now-b.history[0].t>3500)b.history.shift();
  if(b.moves){
    const m=b.moves,t=Math.min(1,(now-m.start)/m.ms),travel=m.dist*(1-(1-t)**2);
    if(!pinned(player)){player.pos.x+=m.dir.x*(travel-m.done);player.pos.y+=m.dir.y*(travel-m.done);if(player.bound)player.bound();}
    m.done=travel;if(t>=1)b.moves=null;
  }
  if(mod.own.sharpTurn){
    const v=V.sharpTurn,f=s.facing,t=s.turnFace,moving=player.speed&&Math.hypot(player.speed.x,player.speed.y)>.5;
    if(f&&moving){
      if(!t||now-t.at>=v.turnMs){
        if(t&&f.x*t.x+f.y*t.y<-.5&&now>=(b.sharpAt||0)){b.sharpAt=now+v.intervalMs;b.buffs.push({speed:v.speed,until:now+v.durationMs});}
        s.turnFace={x:f.x,y:f.y,at:now};
      }
    }else s.turnFace=null;
  }
  if(mod.own.ghostStep){
    const v=V.ghostStep;
    if(!(b.stepNextAt>0))b.stepNextAt=now+v.intervalMs;
    if(now>=b.stepNextAt){b.stepUntil=now+v.durationMs;b.stepNextAt=now+v.intervalMs;}
  }
  b.buffs=b.buffs.filter(x=>x.until>now);
  let speed=1,spin=1,length=1;
  for(const x of b.buffs){if(x.speed!==undefined)speed*=x.speed;if(x.spin)spin=Math.max(spin,x.spin);if(x.length)length=Math.max(length,x.length);}
  if(b.after&&now>=b.after.at&&now<b.after.at+b.after.ms)speed*=b.after.mult;
  if(b.danceUntil>now)spin*=V.endlessDance.spin;
  if(b.banner&&now<b.banner.until){
    if(mod.own.bannerRun&&!b.banner.moved&&!b.banner.follow&&Math.hypot(player.pos.x-b.banner.x,player.pos.y-b.banner.y)>=b.banner.r){b.banner.moved=true;b.banner.follow=true;b.banner.plantAt=now+V.bannerRun.carryMs;}
    if(b.banner.follow){
      b.banner.x=player.pos.x;b.banner.y=player.pos.y;
      if(b.banner.plantAt&&now>=b.banner.plantAt){b.banner.follow=false;b.banner.plantAt=0;}
    }
    if(Math.hypot(player.pos.x-b.banner.x,player.pos.y-b.banner.y)<b.banner.r)speed*=V.warBanner.speed;
  }
  const own=mod.own;
  if(own.heavySteps&&now<(s.until.giant||0))speed*=V.heavySteps.movement;
  if(now<(s.until.accel||0)){
    if(own.sprintSpin)speed*=1+V.sprintSpin.movement;
    if(own.whirlwindSaw)speed*=V.whirlwindSaw.movement;
    if(own.accelLink){
      const extra=dt*1000*(V.accelLink.rate-1);
      for(const id of Object.keys(s.cooldowns))if(QWER.has(id)&&id!=='accel'&&s.cooldowns[id]>now)s.cooldowns[id]-=extra;
      for(const id of Object.keys(s.spellCooldowns||{}))if(s.spellCooldowns[id]>now)s.spellCooldowns[id]-=extra;
      for(const id of Object.keys(b.chargeAt))if(QWER.has(id)&&id!=='accel'&&b.chargeAt[id]>now)b.chargeAt[id]-=extra;
      if(s.turretStock&&s.turretStock.next>now)s.turretStock.next-=extra;
      if(s.dashStock&&s.dashStock.next>now)s.dashStock.next-=extra;
      if(s.blinkStock&&s.blinkStock.next>now)s.blinkStock.next-=extra;
    }
    if(own.comboAccelCross){
      const extra=dt*1000*(V.comboAccelCross.crossCdRate-1);
      if(s.cooldowns.crossScar>now)s.cooldowns.crossScar-=extra;
      if(b.chargeAt.crossScar>now)b.chargeAt.crossScar-=extra;
    }
  }
  if(own.ghostSlipstream&&now<(s.spellUntil.ghost||0)){
    const extra=dt*1000*(V.ghostSlipstream.cdRate-1);
    for(const id of Object.keys(s.cooldowns))if(id!=='ghost'&&s.cooldowns[id]>now)s.cooldowns[id]-=extra;
    for(const id of Object.keys(s.spellCooldowns||{}))if(id!=='ghost'&&s.spellCooldowns[id]>now)s.spellCooldowns[id]-=extra;
    for(const id of Object.keys(b.chargeAt))if(b.chargeAt[id]>now)b.chargeAt[id]-=extra;
    if(s.turretStock&&s.turretStock.next>now)s.turretStock.next-=extra;
    if(s.dashStock&&s.dashStock.next>now)s.dashStock.next-=extra;
    if(s.blinkStock&&s.blinkStock.next>now)s.blinkStock.next-=extra;
  }
  const spellCdRate=(own.healAutoTrigger&&now<(s.spellUntil.heal||0)?V.healAutoTrigger.skillCdRate:1)*(own.bloodFuelEmergencyTransfusion&&now<(s.spellUntil.bloodFuel||0)?V.bloodFuelEmergencyTransfusion.skillCdRate:1)*(own.veilAutoAegis&&now<(s.spellUntil.bladeVeil||0)?V.veilAutoAegis.skillCdRate:1);
  if(spellCdRate>1){
    const extra=dt*1000*(spellCdRate-1);
    for(const id of Object.keys(s.cooldowns))if(QWER.has(id)&&s.cooldowns[id]>now)s.cooldowns[id]-=extra;
    for(const id of Object.keys(b.chargeAt))if(QWER.has(id)&&b.chargeAt[id]>now)b.chargeAt[id]-=extra;
    if(s.turretStock&&s.turretStock.next>now)s.turretStock.next-=extra;
    if(s.dashStock&&s.dashStock.next>now)s.dashStock.next-=extra;
  }
  if(b.windPathUntil>now)speed*=1+V.windPath.movement;
  // R11: cooldowns recover 25% faster inside the garden.
  if(b.garden&&now<b.garden.until&&Math.hypot(player.pos.x-b.garden.x,player.pos.y-b.garden.y)<b.garden.r){
    const extra=dt*1000*(b.garden.rate-1);
    for(const id of Object.keys(s.cooldowns))if(QWER.has(id)&&s.cooldowns[id]>now)s.cooldowns[id]-=extra;
    for(const id of Object.keys(s.spellCooldowns||{}))if(s.spellCooldowns[id]>now)s.spellCooldowns[id]-=extra;
    for(const id of Object.keys(b.chargeAt))if(QWER.has(id)&&b.chargeAt[id]>now)b.chargeAt[id]-=extra;
    if(s.turretStock&&s.turretStock.next>now)s.turretStock.next-=extra;
    if(s.dashStock&&s.dashStock.next>now)s.dashStock.next-=extra;
    if(s.blinkStock&&s.blinkStock.next>now)s.blinkStock.next-=extra;
  }
  if(b.cdRushUntil>now){
    const extra=dt*1000*(V.warLord.rate-1);
    for(const id of Object.keys(s.cooldowns))if(QWER.has(id)&&s.cooldowns[id]>now)s.cooldowns[id]-=extra;
    for(const id of Object.keys(s.spellCooldowns||{}))if(s.spellCooldowns[id]>now)s.spellCooldowns[id]-=extra;
    for(const id of Object.keys(b.chargeAt))if(QWER.has(id)&&b.chargeAt[id]>now)b.chargeAt[id]-=extra;
    if(s.turretStock&&s.turretStock.next>now)s.turretStock.next-=extra;
    if(s.dashStock&&s.dashStock.next>now)s.dashStock.next-=extra;
    if(s.blinkStock&&s.blinkStock.next>now)s.blinkStock.next-=extra;
  }
  // T-04: every 8s a pair of small dolls for 3s.
  if(mod.own.workshopHeart&&now>=b.heartAt){b.heartAt=now+V.workshopHeart.intervalMs;b.blades.heart={count:V.workshopHeart.count,r:V.workshopHeart.radius,w:30,h:64,power:V.workshopHeart.power,born:now,duration:V.workshopHeart.durationMs,until:now+V.workshopHeart.durationMs,speed:1.6,angle:0};}
  if(b.nebulaUntil>now){
    if(!b.blades.nebula)b.blades.nebula={count:V.nebula.count,r:V.nebula.radius,w:20,h:46,power:V.nebula.power,until:b.nebulaUntil,speed:2.6,angle:0};
    else b.blades.nebula.until=b.nebulaUntil;
  }
  if(mod.own.centrifugal&&player.speed){
    const v=V.centrifugal,sp=Math.hypot(player.speed.x,player.speed.y),t=sp>.5?nearestEnemy(player,1e5):null;
    if(t){
      const dx=t.x-player.pos.x,dy=t.y-player.pos.y,d=Math.hypot(dx,dy)||1,reach=(player.r||25)+(player.sw_r||0)+(player.sw_h||0)/2;
      const deg=Math.acos(Math.max(-1,Math.min(1,(dx*player.speed.x+dy*player.speed.y)/(d*sp))))*180/Math.PI;
      if(d-(t.r||0)<=reach&&deg>=v.minDeg&&deg<=v.maxDeg)speed*=1+v.speed;
    }
  }
  const phase=now<b.phaseUntil||now<(b.stepUntil||0);
  const cleanse=now<b.cleanseUntil;
  return {speed,spin,length,phase,cleanse};
}
// 전리품 무기를 주우면 LOOT_WEAPON.durationMs 동안 궤도에 합류한다. 가장 오래된 것부터 밀려난다.
export function takeLootWeapon(player,weapon,now){
  if(!player.skills)return;
  const b=bookState(player.skills);
  b.loot=(b.loot||[]).filter(x=>x.until>now);
  if(b.loot.length>=LOOT_WEAPON.max)b.loot.shift();
  b.loot.push({weapon,until:now+LOOT_WEAPON.durationMs});
}
function lootBlades(player,b,now,dt,blades){
  b.loot=b.loot.filter(x=>x.until>now);
  if(!b.loot.length)return;
  b.lootAngle=((b.lootAngle||0)+dt*LOOT_WEAPON.speed*(player.skills.direction||1))%(Math.PI*2);
  const seen={},n=b.loot.length;
  b.loot.forEach((x,i)=>{
    const kind=lootBladeKind(x.weapon),slot=seen[kind]||0,size=LOOT_WEAPON_SIZE[x.weapon]||LOOT_WEAPON_SIZE.spear;
    seen[kind]=slot+1;
    blades.push({blade:`sk-${kind}-${slot}`,sw_angle:b.lootAngle+i*Math.PI*2/n,sw_r:Math.max(0,LOOT_WEAPON.orbit-(player.r||25)-size[1]/2),sw_w:size[0],sw_h:size[1],power:LOOT_WEAPON.power,loot:x.weapon,until:x.until});
  });
}
// Extra blades for this frame (after the main sword's pose is known).
export function bookBlades(player,now,dt,blades){
  const s=player.skills,b=bookState(s),mod=modifiers(player.augments);
  if(b.loot)lootBlades(player,b,now,dt,blades);
  for(const kind of Object.keys(b.blades)){
    const o=b.blades[kind];
    if(!(o.until>now)){delete b.blades[kind];continue;}
    o.angle=((o.angle||0)+dt*(o.speed||2)*(s.direction||1))%(Math.PI*2);
    for(let i=0;i<o.count;i++){
      if(o.rainbow){
        // T-01: three rainbow swords share the circle with the main one.
        const a=player.sw_angle+(i+1)*Math.PI*2/(o.count+1)+Math.PI/(o.count+1);
        blades.push({blade:`sk-rainbow-${i}`,sw_angle:a,sw_r:player.sw_r,sw_w:player.sw_w*.85,sw_h:player.sw_h*.8,power:o.power,rainbow:true});
        continue;
      }
      const wobble=o.wobble?Math.sin(now/400+i)*45:0,orbit=o.r+wobble;
      blades.push({blade:`sk-${kind}-${i}`,sw_angle:o.angle+i*Math.PI*2/o.count,sw_r:Math.max(0,orbit-(player.r||25)-o.h/2),sw_w:o.w,sw_h:o.h,power:o.power,
        ...(kind==='heart'?{born:o.born,until:o.until,duration:o.duration||3000,doll:true}:{})});
    }
  }
  if(mod.own.xW01)blades.push({blade:'sk-giantBack-0',sw_angle:player.sw_angle+Math.PI,sw_r:15+player.sw_h*V.xW01.offset,sw_w:player.sw_w,sw_h:player.sw_h*V.xW01.length,power:V.xW01.power});
  if(b.giantRainbowUntil>now)blades.push({blade:'sk-giantRainbow-0',sw_angle:(player.sw_angle+Math.PI)%(Math.PI*2),sw_r:15+player.sw_h*1.5,sw_w:player.sw_w*1.4,sw_h:player.sw_h*3,power:V.rainbowKing.giantPower,rainbow:true});
}
// Server answers to an attack request.
export function applyBookResult(player,result,now){
  const s=player.skills;if(!s||!result)return;
  if(result.hits?.some(h=>h.deflectSpin))s.direction*=-1;
  const b=bookState(s),mod=modifiers(player.augments);
  const loadout=player.loadout||DEFAULT_SKILLS;
  const longest=()=>{
    let best=null,bestAt=now;
    for(const id of loadout){
      const at=Math.max(s.cooldowns[id]||0,b.chargeAt[id]||0,id==='dash'?s.dashStock?.next||0:0);
      if(at>bestAt){best=id;bestAt=at;}
    }
    return best;
  };
  const refundOne=(id,ms,pct)=>{
    if(!id)return;
    const isQ=QWER.has(id),cds=isQ?s.cooldowns:s.spellCooldowns;
    const spec=specFor(id,player.augments);
    if(spec&&spec.charges&&b.chargeAt[id]){
      const left=Math.max(0,b.chargeAt[id]-now),cut=ms||left*(pct||0);
      const specialistCut=mod.originSpecialistSkill===id&&V.originSpecialist?V.originSpecialist.cooldownCut:0;
      const cd=spec.cooldown*(mod[`${id}Cooldown`]??1)*(isQ?mod.hasteCooldown:mod.spellCooldown)*(1-specialistCut);
      b.chargeAt[id]-=cut;
      while((b.charges[id]??spec.charges)<spec.charges&&now>=b.chargeAt[id]&&b.chargeAt[id]){
        b.charges[id]=(b.charges[id]??0)+1;
        b.chargeAt[id]=b.charges[id]<spec.charges?b.chargeAt[id]+cd:0;
      }
      cds[id]=(b.charges[id]??spec.charges)>0?0:(b.chargeAt[id]||0);
      return;
    }
    if(id==='dash'&&mod.own.dashCharge&&s.dashStock&&s.dashStock.left<V.dashCharge.charges){
      const left=Math.max(0,s.dashStock.next-now),cut=ms||left*(pct||0);
      s.dashStock.next-=cut;
      cds.dash=s.dashStock.left>0?0:Math.max(now,s.dashStock.next);
      return;
    }
    if(id==='thrust'&&s.charges<mod.thrustCharges&&(cds.thrust||0)>now){
      const left=Math.max(0,(cds.thrust||0)-now),cut=ms||left*(pct||0);
      cds.thrust=(cds.thrust||now)-cut;
      return;
    }
    const left=Math.max(0,(cds[id]||0)-now);
    cds[id]=now+Math.max(0,left-(ms||left*(pct||0)));
  };
  for(const t of s.turrets||[]){
    const ownResult=result.turrets&&result.turrets[`turret-${t.id}`];
    if(ownResult)applyBookResult(t.copy,ownResult,now);
  }
  for(const r of result.refunds||[]){
    if(r.allSkills){for(const id of loadout)refundOne(id,r.ms,r.pct);continue;}
    refundOne(r.longest?longest():r.id,r.ms,r.pct);
  }
  for(const sync of result.cooldownSync||[]){
    if(!sync||!sync.id)continue;
    const isQ=QWER.has(sync.id),cds=isQ?s.cooldowns:s.spellCooldowns,spec=specFor(sync.id,player.augments);
    const targetAt=now+Math.max(0,sync.readyIn||0);
    if(spec&&spec.charges){
      b.charges[sync.id]=sync.charges!==undefined?sync.charges:0;
      b.chargeAt[sync.id]=targetAt;
      cds[sync.id]=b.charges[sync.id]>0?0:targetAt;
    }else if(sync.id==='dash'&&mod.own.dashCharge&&s.dashStock){
      s.dashStock.next=targetAt;
      cds.dash=s.dashStock.left>0?0:targetAt;
    }else{
      cds[sync.id]=targetAt;
    }
  }
  if(Array.isArray(result.orbs))s.orbsUp=result.orbs;
  if(result.mini&&Array.isArray(result.mini.up))s.mini={up:result.mini.up,a:result.mini.a,sz:result.mini.sz,at:now};
  if(typeof result.ward==='boolean')s.wardReady=result.ward;
  if(result.readyMarks!==undefined)player.readyMarks=result.readyMarks||null;
  const f=result.flags||{};
  if(result.wallPassageMs)b.wallPassageUntil=now+result.wallPassageMs;
  if(f.nebula)b.nebulaUntil=now+f.nebula;
  if(f.windPath)b.windPathUntil=now+f.windPath;
  if(f.umbrellaSpin)b.buffs.push({spin:1+V.underUmbrella.spin,until:now+f.umbrellaSpin});
  if(f.counterSpin)b.buffs.push({spin:V.counterRhythm.spin,until:now+f.counterSpin});
  if(f.parryStride)b.buffs.push({speed:1+V.parryStride.speed,until:now+f.parryStride});
  if(f.rebound){b.buffs=b.buffs.filter(x=>!x.rebound);if(f.rebound>1)b.buffs.push({spin:1+(f.rebound-1)*V.reverseRebound.per,until:now+V.reverseRebound.durationMs,rebound:true});}
  if(f.giantExtend&&now<(s.until.giant||0)){s.until.giant+=f.giantExtend;if(s.cooldowns.giant)s.cooldowns.giant+=f.giantExtend;}
  // 스킬 연계 증강(서버 batch35): 잠깐 붙는 버프, 지속시간 연장, 받아치기 뒤 역회전 베기.
  if(Array.isArray(f.b35))for(const x of f.b35){
    if(x.tag)b.buffs=b.buffs.filter(y=>y.b35!==x.tag);
    b.buffs.push({speed:x.speed,spin:x.spin,length:x.length,until:now+x.ms,b35:x.tag});
  }
  if(f.b35ext)for(const k of ['ghost','heal','bloodFuel'])if(f.b35ext[k]&&now<(s.spellUntil[k]||0))s.spellUntil[k]+=f.b35ext[k];
  if(f.b35parryRev)s.b35parryRev=true;
  if(f.turretOc)for(const t of s.turrets||[]){const n=f.turretOc[`turret-${t.id}`];if(n)t.ocStacks=n;}
  // 쌍검 탄막 베기: the cap counts from each twin blade cast.
  if(f.twinExtend&&now<(s.until.twinBlade||0)){
    if(!s.twinParryExt||s.twinParryExt.castAt!==s.castAt.twinBlade)s.twinParryExt={castAt:s.castAt.twinBlade,ms:0};
    const add=Math.min(f.twinExtend,V.twinBladeParry.maxExtendMs-s.twinParryExt.ms);
    if(add>0){s.twinParryExt.ms+=add;s.until.twinBlade+=add;if(s.cooldowns.twinBlade)s.cooldowns.twinBlade+=add;}
  }
  if(f.stopAccel&&now<(s.until.accel||0))s.until.accel=now;
  // Periodic augments that the server starts: 검왕의 행진 blades, 시간 정원.
  if(f.kingsMarch)b.blades.kingsMarch={count:V.kingsMarch.count,r:V.kingsMarch.radius,w:26,h:60,power:V.kingsMarch.power,until:now+f.kingsMarch,speed:1.8,angle:0};
  if(f.banner&&Number.isFinite(f.banner.x))b.banner={x:f.banner.x,y:f.banner.y,r:f.banner.r,until:now+f.banner.ms,follow:false};
  // 두 번째 새벽 (회복 증강): faster feet and all statuses are cleansed.
  if(f.dawn){b.buffs.push({speed:V.secondDawn.speed,until:now+f.dawn});b.cleanseUntil=Math.max(b.cleanseUntil,now+1000);}
  if(f.garden&&Number.isFinite(f.garden.x))b.garden={x:f.garden.x,y:f.garden.y,r:f.garden.r,rate:f.garden.rate||V.timeGarden.rate,until:now+f.garden.ms};
  if(f.dance)b.danceUntil=now+f.dance;
  if(f.parryAuto){
    const at=now-(f.parryAuto.age||0),spec=specFor('parryStance',player.augments);
    s.cooldowns.parryStance=now+(f.parryAuto.ms||0);
    s.castAt.parryStance=at;
    s.until.parryStance=at+((spec&&spec.duration)||0);
    if(spec&&spec.cleanse)b.cleanseUntil=Math.max(b.cleanseUntil,at+spec.cleanse);
  }
  if(f.parryExtend){
    if(s.until.parryStance)s.until.parryStance+=f.parryExtend;
    if(s.cooldowns.parryStance)s.cooldowns.parryStance+=f.parryExtend;
  }
  if(f.resetAll){
    for(const id of Object.keys(s.cooldowns))s.cooldowns[id]=0;
    for(const id of Object.keys(s.spellCooldowns))s.spellCooldowns[id]=0;
    for(const id of Object.keys(b.chargeAt))b.chargeAt[id]=0;
    for(const id of new Set([...Object.keys(b.charges),...Object.keys(b.chargeAt)])){
      const sp=specFor(id,player.augments);
      if(sp&&sp.charges)b.charges[id]=sp.charges;
    }
    if(s.dashStock){s.dashStock.left=V.dashCharge.charges;s.dashStock.next=0;}
    if(mod.thrustCharges)s.charges=mod.thrustCharges;
  }
  if(f.switchBoost){
    b.buffs.push({speed:1+V.speedSwitch.moveBoost,until:now+f.switchBoost});
    b.buffs.push({spin:1+V.speedSwitch.spinBoost,until:now+f.switchBoost});
  }
  if(Array.isArray(f.mystery))s.freeSpells=(s.freeSpells||[]).concat(f.mystery);
  if(f.hardShell)b.buffs.push({speed:1+V.hardShell.speed,until:now+f.hardShell});
  if(f.rhythm){
    const v=V.comboRhythm;
    s.rhythm=(s.rhythm||[]).filter(until=>until>now);
    for(let i=0;i<f.rhythm;i++)s.rhythm.push(now+v.durationMs);
    if(s.rhythm.length>v.max)s.rhythm=s.rhythm.slice(-v.max);
  }
  if(f.recoil){s.direction*=-1;s.recoilUntil=now+f.recoil;}
  if(f.hinge&&mod.own.elasticHinge)s.hingeUntil=now+f.hinge;
  if(f.glassBreak)s.glassUntil=now+f.glassBreak;
  if(f.glassHits!==undefined)s.glassHits=f.glassHits;
  if(f.reverseOrbit&&mod.own.reverseOrbit)s.direction*=-1;
  if(f.bloodSword&&mod.own.bloodSword)s.bloodSwordLeft=Math.PI*2;
  if(f.satDown)s.satDownUntil=now+f.satDown;
  if(f.satThrow&&mod.own.satelliteThrow)s.satThrowUntil=now+f.satThrow;
  if(f.parryDance&&mod.own.parryDance){b.buffs=b.buffs.filter(x=>!x.parryDance);b.buffs.push({spin:V.parryDance.spin,until:now+f.parryDance,parryDance:true});}
  if(f.legendSword&&mod.own.legendarySword)s.legendSword=true;
  if(f.enrageRev&&mod.own.enrageReversal){b.buffs=b.buffs.filter(x=>!x.enrageRev);b.buffs.push({speed:V.enrageReversal.movement,until:now+f.enrageRev,enrageRev:true});}
  if(f.smiteStep&&mod.own.smiteStep)startDash(player,V.smiteStep.dist,V.smiteStep.ms,now);
  if(f.devourRift&&mod.own.anomalyDevour)startDash(player,f.devourRift.dist,f.devourRift.ms,now);
  if(f.hitAccel&&mod.own.hitAccel){b.buffs=b.buffs.filter(x=>!x.hitAccel);b.buffs.push({speed:1+V.hitAccel.movement,spin:1+V.hitAccel.spin,until:now+f.hitAccel,hitAccel:true});}
  if(f.bossForm&&mod.own.bossTransform)b.bossFormUntil=now+f.bossForm;
  if(f.rouletteSpin&&mod.own.buffRoulette)b.buffs.push({spin:V.buffRoulette.spin,until:now+f.rouletteSpin});
  if(f.rouletteMove&&mod.own.buffRoulette)b.buffs.push({speed:V.buffRoulette.movement,until:now+f.rouletteMove});
  if(f.energyDrink&&mod.own.energyDrink){b.buffs=b.buffs.filter(x=>!x.energyDrink);b.buffs.push({speed:1+V.energyDrink.movement,spin:1+V.energyDrink.spin,until:now+f.energyDrink,energyDrink:true});}
  if(f.chaos&&mod.own.chaosBlade){
    const v=V.chaosBlade;
    b.buffs=b.buffs.filter(x=>!x.chaos);
    if(f.chaos.mode===0)b.buffs.push({length:v.length,until:now+f.chaos.ms,chaos:true});
    else if(f.chaos.mode===2)b.buffs.push({spin:v.spin,until:now+f.chaos.ms,chaos:true});
    else if(f.chaos.mode===1)s.chaosTwinUntil=now+f.chaos.ms;
  }
  if(f.rainSlow&&mod.own.endlessRain){b.buffs=b.buffs.filter(x=>!x.rainSlow);b.buffs.push({speed:V.endlessRain.movement,until:now+f.rainSlow,rainSlow:true});}
  if(f.shotGrow&&mod.own.shotAbsorbBlade){
    const v=V.shotAbsorbBlade,cap=Math.max(1,Math.round(v.max*(mod.stackCapMult||1)));
    s.shotGrow=(s.shotGrow||[]).filter(until=>until>now);
    for(let i=0;i<f.shotGrow;i++)s.shotGrow.push(now+v.durationMs);
    if(s.shotGrow.length>cap)s.shotGrow.splice(0,s.shotGrow.length-cap);
  }
  if(f.reflux)s.reflux={phase:'back',left:Math.PI};
  if(f.lunge)s.lungeUntil=now+f.lunge;
  if(f.thief)s.thiefUntil=now+f.thief;
  if(f.aoeRelease)s.aoeStore=0;
  if(f.aoeStore)s.aoeStore=f.aoeStore;
  if(f.soul&&mod.own.allSwords){
    const v=V.allSwords;
    s.soulSwords=(s.soulSwords||[]).filter(g=>g.until>now);
    for(let i=0;i<f.soul;i++)s.soulSwords.push({until:now+v.durationMs});
    if(s.soulSwords.length>v.max)s.soulSwords.splice(0,s.soulSwords.length-v.max);
  }
  if(f.cloneBug&&mod.own.bladeCloneBug){
    const v=V.bladeCloneBug;
    s.cloneBugs=(s.cloneBugs||[]).filter(g=>g.until>now);
    for(let i=0;i<f.cloneBug;i++)s.cloneBugs.push({until:now+v.durationMs});
    if(s.cloneBugs.length>v.max)s.cloneBugs.splice(0,s.cloneBugs.length-v.max);
  }
  if(Array.isArray(f.splitAt)&&mod.own.splitClones){
    const v=V.splitClones;
    s.splitCl=(s.splitCl||[]).filter(g=>g.until>now);
    for(const p of f.splitAt){
      if(s.splitCl.length>=v.max)s.splitCl.shift();
      const slot=Array.from({length:v.max},(_,i)=>i).find(i=>!s.splitCl.some(g=>g.slot===i));
      s.splitCl.push({slot,x:p.x,y:p.y,angle:0,born:now,until:now+v.durationMs});
    }
  }
  if(Array.isArray(f.frag)){
    const v=V.splitFragments;
    s.fragments=(s.fragments||[]).filter(g=>g.until>now);
    for(const p of f.frag){
      if(s.fragments.length>=v.max)s.fragments.shift();
      const slot=Array.from({length:v.max},(_,i)=>i).find(i=>!s.fragments.some(g=>g.slot===i));
      s.fragments.push({slot,x:p.x,y:p.y,angle:0,born:now,until:now+v.durationMs});
    }
  }
  if((result.hits||[]).some(h=>h.damage>0))s.turnAtHit=s.turnAcc||0;
  if(f.warLord)b.cdRushUntil=now+f.warLord;
  if(f.rainbowSpin)b.buffs.push({spin:V.rainbowKing.spinScale,until:now+f.rainbowSpin});
  if(f.rainbowSpeed)b.buffs.push({speed:V.rainbowKing.speedScale,until:now+f.rainbowSpeed});
  if(f.giantRainbow)b.giantRainbowUntil=now+f.giantRainbow;
  if(f.knotUsed)b.knotUsed=true;
  if(f.giantPad&&mod.own.giantPad)b.giantPadUntil=now+f.giantPad;
  if(f.nearMiss)b.buffs.push({speed:V.nearMiss.speed,until:now+f.nearMiss});
  if(Array.isArray(f.bonusSkills)){s.bonusSkills=f.bonusSkills;s.bonusSkillsAt=now;}
  if(f.doubleOrNothing){
    b.buffs=b.buffs.filter(x=>!x.don);
    if(f.doubleOrNothing.win&&f.doubleOrNothing.wins>0)b.buffs.push({length:1+f.doubleOrNothing.wins*V.doubleOrNothing.lengthStep,until:now+60000,don:true});
    else if(!f.doubleOrNothing.win)b.buffs.push({length:V.doubleOrNothing.bustLength,until:now+f.doubleOrNothing.ms,don:true});
  }
  if(f.goldenCoinFlip&&(f.goldenCoinFlip.mode==='heads'||f.goldenCoinFlip.mode==='edge')){
    b.buffs.push({spin:1+V.goldenCoinFlip.spin,until:now+f.goldenCoinFlip.ms});
  }
  if(f.cursedDice){
    if(f.cursedDice.roll===1)b.buffs.push({speed:V.cursedDice.fumbleMove,until:now+f.cursedDice.ms});
    else if(f.cursedDice.roll>=2&&f.cursedDice.roll<=10)b.buffs.push({length:1+V.cursedDice.lowLength,speed:1+V.cursedDice.lowMove,until:now+f.cursedDice.ms});
  }
  if(f.slotTripleSword){
    b.blades.slotTripleSword={count:V.slotMachine.tripleBlades,r:95,w:22,h:52,power:0.6,until:now+f.slotTripleSword,speed:2.2,angle:0};
  }
  if(f.casinoRoyale){
    b.buffs=b.buffs.filter(x=>!x.casino);
    delete b.blades.casinoAllIn;
    s.casinoRule=f.casinoRoyale.rule;
    s.casinoUntil=now+f.casinoRoyale.ms;
    if(f.casinoRoyale.rule==='allIn'||f.casinoRoyale.rule==='jackpot777'){
      b.buffs.push({spin:V.casinoRoyale.allInSpin,until:now+f.casinoRoyale.ms,casino:true});
      b.blades.casinoAllIn={count:V.casinoRoyale.allInBlades,r:105,w:24,h:54,power:V.casinoRoyale.allInPower,until:now+f.casinoRoyale.ms,speed:2.5,angle:0};
    }else if(f.casinoRoyale.rule==='bust'){
      b.buffs.push({speed:1+V.casinoRoyale.bustSpeed,until:now+f.casinoRoyale.ms,casino:true});
    }
  }
  if(f.bluffGuard&&!f.bluffGuard.ok)b.buffs.push({speed:1+V.bluffGuard.speed,until:now+f.bluffGuard.ms});
  if(f.synFateDice){
    const r=f.synFateDice.roll,ms=f.synFateDice.ms;
    b.buffs.push({spin:r>=6?1.35:1.2,speed:r>=3?1.2:1,until:now+ms});
  }
  if(f.synRealityGlitch)b.buffs.push({length:1.25,until:now+f.synRealityGlitch});
  if(f.risingFervor!==undefined)s.fervorStacks=f.risingFervor;
  const gFx=s.gambleFx||(s.gambleFx=[]);
  if(f.wildCardSpell?.kind==='free'&&(f.wildCardSpell.id==='ghost'||f.wildCardSpell.id==='ignite')){
    const spell=SPELLS.find(x=>x.id===f.wildCardSpell.id);
    if(spell)s.spellUntil[spell.id]=Math.max(s.spellUntil[spell.id]||0,now+spell.duration);
  }
  if(f.slotMachine)gFx.push({kind:'slot',data:f.slotMachine,until:now+1500});
  const rq=s.rouletteQueue||(s.rouletteQueue=[]);
  if(f.doomRouletteSpin)rq.push({type:'doomSpin',data:f.doomRouletteSpin});
  if(f.doomRouletteResult)rq.push({type:'doomResult',data:f.doomRouletteResult});
  if(f.blindRouletteSpin)rq.push({type:'blindSpin',data:f.blindRouletteSpin});
  if(f.blindRouletteResult)rq.push({type:'blindResult',data:f.blindRouletteResult});
  if(f.fateFloorSpin)rq.push({type:'fateSpin',data:f.fateFloorSpin});
  if(f.fateFloorResult)rq.push({type:'fateResult',data:f.fateFloorResult});
  if(f.bumperCar){
    b.buffs=b.buffs.filter(x=>!x.bumperCar);
    if(f.bumperCar.active)b.buffs.push({speed:f.bumperCar.speed||2,until:now+1500,bumperCar:true});
  }
  if(f.doomFrenzy){
    b.buffs=b.buffs.filter(x=>!x.doomFrenzy);
    b.buffs.push({spin:V.doomRoulette.frenzySpin||1.6,until:now+f.doomFrenzy,doomFrenzy:true});
  }
  if(f.cursedDice)gFx.push({kind:'d20',roll:f.cursedDice.roll,until:now+1400});
  if(f.goldenCoinFlip)gFx.push({kind:'coin',mode:f.goldenCoinFlip.mode,until:now+1300});
  if(f.casinoSurvive)gFx.push({kind:'casinoSurvive',until:now+1200});
  if(f.synFateDice)gFx.push({kind:'dice',roll:f.synFateDice.roll,until:now+1500});
  if(f.jackpot777)gFx.push({kind:'777',x:f.jackpot777.x,y:f.jackpot777.y,until:now+1100});
  if(gFx.length>12)s.gambleFx=gFx.filter(x=>x.until>now).slice(-12);
  for(const m of result.marks||[])if(m.tag==='eye'&&!b.mark){
    const c=s.castAt&&s.castAt.markShot,spec=specFor('markShot',player.augments);
    b.mark={id:m.id,x:m.x,y:m.y,dashAt:(c!=null&&now-c<1000?c:now)+spec.recast};
  }
  // X-Q03: boomerang hits shave its cooldown; excess carries to the next cast.
  if(mod.own.xQ03&&s.boomerang){
    const hits=(result.hits||[]).filter(h=>h.blade==='boomerang'&&h.damage>0).length;
    if(hits){
      const give=hits*V.xQ03.refundMs,left=Math.max(0,(s.cooldowns.boomerang||now)-now);
      if(give<=left)s.cooldowns.boomerang-=give;
      else{s.cooldowns.boomerang=now;b.boomerangCarry=(b.boomerangCarry||0)+(give-left);}
    }
  }
}
// Snapshot info for the HUD (charges / recast windows).
export function bookSnapshot(player,id,now){
  const b=player.skills&&player.skills.book;if(!b)return {};
  const r=b.recast[id];
  return {charges:b.charges[id],recastRemaining:r&&now<r.until&&r.left>0?r.until-now:0};
}
// Local visuals the client draws for its own book objects.
export function bookVisuals(player,now){
  const b=player.skills&&player.skills.book;if(!b)return [];
  const out=[];
  if(b.anchor)out.push({kind:'anchor',x:b.anchor.x,y:b.anchor.y});
  if(b.garden&&now<b.garden.until)out.push({kind:'garden',x:b.garden.x,y:b.garden.y,r:b.garden.r});
  if(b.banner&&now<b.banner.until)out.push({kind:'banner',x:b.banner.x,y:b.banner.y,r:b.banner.r});
  if(modifiers(player.augments).own.causalKnot&&!b.knotUsed&&b.history.length>1&&now-b.history[0].t>=400){
    const back=b.history.find(h=>now-h.t<=V.causalKnot.rewindMs)||b.history[0];
    out.push({kind:'causalGhost',x:back.x,y:back.y,ready:now-b.history[0].t>=2800,trail:b.history.filter((_,i)=>i%6===0)});
  }
  return out;
}
