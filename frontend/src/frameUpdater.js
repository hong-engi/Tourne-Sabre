import {Item} from './object';
import {map} from './map';
import {addEffect} from './mapdraw';
import {updateWeapon,addKills,addBloodiedBladeKills,noteBossKill,bladeTouches,chainRefund,executeRefund,setSkillPause,boomerangPoint} from './skills';
import {
  startDoomRoulette,
  onDoomRouletteResult,
  startBlindRoulette,
  onBlindRouletteResult,
  startFateFloorRoulette,
  onFateFloorResult,
  isDoomRoulettePaused,
} from './rouletteOverlay';
// Extra push when the input opposes the current velocity (see frameUpdate).
const REVERSE_BOOST=1.5;
const KILL_ORB_PULL=80,KILL_ORB_REACH_BONUS=8;
const {PLAYER_BASE,AUGMENT_VALS:V,modifiers,offerCount,xpForLevel,SPELLS,worldLimit}=require('./gameRules');
const SCENT_PULL_MULTIPLIER=V.scent.pull;
const {predictPlayer}=require('./bodyPhysics');
const {predictContactKnocks}=require('./knockPrediction');
const {hazardForces}=require('./hazardGeometry');
const {clampArenaPoint,limitArenaVelocity,stageArena}=require('./arenaGeometry');
const {preparePlayerAttackWeapon,playerWeaponContact}=require('./playerWeaponGeometry');
const {setWorld,applyBookResult,takeLootWeapon}=require('./skillCasts');
const CRYSTAL_REACH=3;
// Let the level-up burst (and any nova damage numbers) land before the picker.
export const LEVEL_UP_MENU_DELAY=800;
export const NOVA_MENU_DELAY=LEVEL_UP_MENU_DELAY;
function distToSegment(px,py,ax,ay,bx,by){
  const dx=bx-ax,dy=by-ay,lenSq=dx*dx+dy*dy;
  if(lenSq===0)return Math.hypot(px-ax,py-ay);
  const t=Math.max(0,Math.min(1,((px-ax)*dx+(py-ay)*dy)/lenSq));
  return Math.hypot(px-(ax+dx*t),py-(ay+dy*t));
}
function buildSweptBlades(prevBlades,curBlades,prevPos,curPos){
  const prevByName=new Map();
  for(const b of prevBlades)if(b&&b.blade!=null&&!prevByName.has(b.blade))prevByName.set(b.blade,b);
  const out=[];
  for(const cur of curBlades){
    if(cur.visualOnly)continue;
    out.push(cur);
    const prev=cur&&cur.blade!=null?prevByName.get(cur.blade):null;
    if(!prev||prev.visualOnly||prev.houndSwing!==cur.houndSwing||prev.iaidoLift||cur.iaidoLift)continue;
    const px0=prev.x??prevPos.x,py0=prev.y??prevPos.y;
    const px1=cur.x??curPos.x,py1=cur.y??curPos.y;
    const moveDist=Math.hypot(px1-px0,py1-py0);
    if(moveDist>=400)continue;
    const turn=Math.atan2(Math.sin(cur.sw_angle-prev.sw_angle),Math.cos(cur.sw_angle-prev.sw_angle));
    const dr=Math.abs((cur.sw_r||0)-(prev.sw_r||0));
    const steps=Math.min(8,Math.max(1,Math.ceil(Math.max(Math.abs(turn)/.1,dr/15,moveDist/20))));
    for(let k=0;k<steps;k++){
      const f=k/steps;
      out.push({
        ...cur,
        x:px0+(px1-px0)*f,
        y:py0+(py1-py0)*f,
        sw_angle:prev.sw_angle+turn*f,
        sw_r:(prev.sw_r||0)+((cur.sw_r||0)-(prev.sw_r||0))*f,
        sw_w:(prev.sw_w||0)+((cur.sw_w||0)-(prev.sw_w||0))*f,
        sw_h:(prev.sw_h||0)+((cur.sw_h||0)-(prev.sw_h||0))*f,
      });
    }
  }
  return out;
}
export function gainXp(me,xp,now=performance.now()){
  const before=me.lv,offers=offerCount(before);
  const mod=modifiers(me.augments);
  const luck=mod.luck||0;
  let gamble=mod.own.xpGamble?(Math.random()<Math.min(0.95,V.xpGamble.chance*(1+luck))?V.xpGamble.high:V.xpGamble.low):1;
  if(mod.own.highRoller){
    const hr=V.highRoller,jackC=Math.min(0.95,0.1*(1+luck)),winC=Math.min(0.95,hr.winChance*(1+luck));
    const r=Math.random();
    if(r<jackC){
      gamble*=hr.jackpotXp;
      addEffect('highRollerJackpot',{...me.pos,id:me.id},'3배 대박!',now);
    }else if(r<jackC+winC){
      gamble*=hr.winXp;
      const b=me.skills&&me.skills.book;
      if(b){b.buffs=b.buffs.filter(x=>!x.highRoller);b.buffs.push({speed:1+hr.winMove,spin:1+hr.winSpin,until:now+hr.winMs,highRoller:true});}
    }else{
      gamble*=hr.loseXp;
    }
  }
  const earned=Math.round(xp*gamble*mod.xpScale*mod.pveXpScale);
  const limit=me.tutorial&&!me.tutorialFinished?Math.max(0,xpForLevel(5)-me.xp):Infinity;
  me.xpup(Math.min(earned,limit));
  if(me.lv>before){
    addEffect('levelUp',{...me.pos,id:me.id},`Lv. ${me.lv}`,now);
    // Nova: every level-up detonates around the player (the server checks it).
  }
  if(me.dps||me.lobby||offerCount(me.lv)<=offers)return;
  // Opening the picker covers the arena, so leave the visual cue time to read.
  me.augmentMenuAt=me.augmentMenuAt||now+LEVEL_UP_MENU_DELAY;
}
export function tutorialLessonReady(me,now){
  if(!me.tutorial||me.tutorialFinished)return true;
  if(me.tutorialConfirm||me.tutorialConfirmPending||me.tutorialPhasePending||me.tutorialEmberAt)return false;
  const picks=me.augments.length;
  if(!picks)return !me.tutorialPhase||!!me.tutorialFirstKill;
  if(me.tutorialCast?.step!==picks||now-me.tutorialCast.at<2500)return false;
  if(me.tutorialPhase){
    if(picks===1&&(!me.tutorialFirstPickup||['thrust','kill','pickup'].includes(me.tutorialPhase)))return false;
    if(picks===2&&me.tutorialPhase==='reverse')return false;
    if(picks===3&&me.augments.includes('igniteSpread')&&(!me.tutorialSpreadSeenAt||now-me.tutorialSpreadSeenAt<1600))return false;
    if(picks>=4&&(me.tutorialWindSeen?.step!==picks||now-me.tutorialWindSeen.at<1250))return false;
  }
  if(picks===5&&(!me.tutorialCarouselAt||now-me.tutorialCarouselAt<5000))return false;
  return picks!==5||now>=(me.skills.until.reverse||0);
}

export const TUTORIAL_CONFIRM_DELAY_MS=500;
export function holdTutorialMessage(me,text,nextPhase,options={}){
  const {delayMs=TUTORIAL_CONFIRM_DELAY_MS,beforeShow=null,priority=0}=options;
  if(delayMs<=0){
    beforeShow?.();
    me.tutorialConfirmPending=null;
    me.tutorialConfirm={text,nextPhase};
    map.requestSync?.();
    return;
  }
  const existing=me.tutorialConfirmPending;
  if(existing&&priority<=existing.priority)return;
  me.tutorialConfirmPending={text,nextPhase,remainingMs:delayMs,beforeShow,priority};
}
export function holdTutorialPhase(me,key,apply,delayMs=TUTORIAL_CONFIRM_DELAY_MS){
  if(delayMs<=0){
    me.tutorialPhasePending=null;
    apply?.();
    map.requestSync?.();
    return;
  }
  if(me.tutorialPhasePending?.key===key)return;
  me.tutorialPhasePending={key,remainingMs:delayMs,apply};
}
function updateTutorialActions(me,previousAngle,previousBlades,previousPosition,moveSeconds,dt,now){
  if(!me.tutorialPhase||me.tutorialFinished)return;
  if(me.tutorialConfirmPending){
    me.tutorialConfirmPending.remainingMs-=dt*1000;
    if(me.tutorialConfirmPending.remainingMs<=1e-6){
      const pending=me.tutorialConfirmPending;
      me.tutorialConfirmPending=null;
      pending.beforeShow?.();
      me.tutorialConfirm={text:pending.text,nextPhase:pending.nextPhase};
      map.requestSync?.();
      return;
    }
  }
  if(me.tutorialPhasePending){
    me.tutorialPhasePending.remainingMs-=dt*1000;
    if(me.tutorialPhasePending.remainingMs<=1e-6){
      const pending=me.tutorialPhasePending;
      me.tutorialPhasePending=null;
      pending.apply?.();
      map.requestSync?.();
      return;
    }
  }
  const phase=me.tutorialPhase,picks=me.augments.length;
  if(me.tutorialEmberAt&&now>=me.tutorialEmberAt&&!me.tutorialConfirm){
    holdTutorialPhase(me,'emberDone',()=>{
      me.tutorialEmberAt=0;
      me.tutorialPhase='level';
    });
    return;
  }
  if(phase==='move'){
    if(me.tutorialPhasePending?.key==='moveDone')return;
    if(!moveSeconds||(me.pos.x===previousPosition.x&&me.pos.y===previousPosition.y))return;
    me.tutorialMoveSeconds=(me.tutorialMoveSeconds||0)+moveSeconds;
    if(me.tutorialMoveSeconds<3)return;
    holdTutorialPhase(me,'moveDone',()=>{
      const distance=500,r=26;
      const offset=me.pos.x+distance+r<worldLimit(me.mode)?distance:-distance;
      me.tutorialMarker={x:me.pos.x+offset,y:me.pos.y,r};
      me.tutorialPhase='marker';
    });
  }else if(phase==='marker'){
    const marker=me.tutorialMarker;
    if(Math.hypot(me.pos.x-marker.x,me.pos.y-marker.y)<=marker.r+me.r){
      holdTutorialMessage(me,null,'target',{beforeShow:()=>{me.tutorialPhase='intro';me.speed.x=me.speed.y=0;}});
    }
  }else if(phase==='target'||phase==='targetPractice'){
    if(!me.tutorialTarget){
      const distance=215,orbit=100;
      const limit=worldLimit(me.mode)-orbit-me.r;
      const offset=me.pos.y-distance>=-limit?-distance:distance;
      const x=Math.max(-limit,Math.min(limit,me.pos.x));
      const y=Math.max(-limit,Math.min(limit,me.pos.y+offset));
      me.tutorialTarget={x,y,r:24,hp:5};
      me.tutorialMarker={x,y:y-Math.sign(offset)*orbit,r:26};
    }
    const target=me.tutorialTarget,marker=me.tutorialMarker;
    if(!target.hp)return;
    const reach=marker.r+me.r;
    if(Math.hypot(me.pos.x-marker.x,me.pos.y-marker.y)>reach)return;
    const player={x:me.pos.x,y:me.pos.y,r:me.r};
    for(const blade of buildSweptBlades(previousBlades,me.blades,previousPosition,me.pos)){
      if(blade.blade!=='main')continue;
      if(Math.hypot((blade.x??player.x)-marker.x,(blade.y??player.y)-marker.y)>reach)continue;
      const weapon=preparePlayerAttackWeapon(player,blade,blade.blade,{handleStrike:true});
      const contact=playerWeaponContact(weapon,target);
      if(!contact)continue;
      const direction=Math.sin(me.sw_angle-previousAngle)<0?0:Math.PI;
      addEffect('targetHit',{x:target.x,y:target.y,bladeContact:{...contact,angle:-blade.sw_angle+direction}},'',now);
      target.hitAt=now;
      target.hp--;
      if(phase==='target')holdTutorialMessage(me,'표적을 맞혔어요!','targetPractice',{priority:1});
      if(!target.hp){
        addEffect('kill',target,'',now);
        me.tutorialMarker=null;
        holdTutorialMessage(me,'표적을 부쉈어요!','basic',{priority:2});
      }else{
        me.tutorialMarker={x:target.x-(marker.y-target.y),y:target.y+(marker.x-target.x),r:marker.r};
      }
      break;
    }
  }else if(phase==='thrust'&&me.tutorialCast?.step===1&&!me.combatState.thrust){
    const dropped=me.tutorialFirstKill||map.orbs?.some(orb=>orb.xp>0);
    holdTutorialMessage(me,'찌르기가 발동했어요!',dropped?'pickup':'kill');
  }else if(phase==='kill'&&me.tutorialFirstKill){
    holdTutorialMessage(me,'적을 쓰러뜨렸어요!','pickup');
  }else if(phase==='pickup'&&me.tutorialFirstPickup){
    holdTutorialMessage(me,'경험치 조각을 주웠어요!','level');
  }else if(phase==='reverse'&&me.tutorialCast?.step===2&&now>=(me.skills.until.reverse||0)){
    // Wait for the reverse spin to finish its turn before pausing on the message.
    holdTutorialMessage(me,'검이 반대로 돌고, 검날이 길어져요.','level');
  }else if(phase==='igniteSpread'&&me.tutorialSpread&&!me.tutorialSpreadSeenAt){
    me.tutorialSpreadSeenAt=now;
    addEffect('level',me.tutorialSpread,'점화 전염',now);
    holdTutorialMessage(me,'불이 주변 적에게 옮겨붙었어요.','level');
  }else if((phase==='wind'||phase==='carousel')&&me.tutorialCast?.step===picks&&me.tutorialWindStep===picks&&me.tutorialWindSeen?.step!==picks
    // Wind blades go out across the whole reverse spin (one turn, or every carousel turn); let it and the last blade play out first.
    &&now>=(me.skills.until.reverse||0)+300){
    me.tutorialWindSeen={step:picks,at:now};
    holdTutorialMessage(me,picks===4?'검이 도는 방향을 따라 검풍이 네 번 뻗어요.':'바퀴마다 검풍이 다시 뻗어요. 증강이 서로 힘을 더해요.',picks===4?'level':phase);
  }
}
export function updateAugmentMenu(me,now){
  // 로비 배경 영웅은 증강 메뉴 없이 계속 싸운다.
  if(me.lobby){me.augmentMenuAt=0;me.augmentMenuOpen=false;}
  if(me.augmentMenuAt&&now>=me.augmentMenuAt&&tutorialLessonReady(me,now)){
    me.augmentMenuAt=0;
    me.augmentMenuOpen=true;
  }
  if (me.skills && Array.isArray(me.skills.rouletteQueue) && me.skills.rouletteQueue.length) {
    const rq = me.skills.rouletteQueue.splice(0, me.skills.rouletteQueue.length);
    for (const ev of rq) {
      if (ev.type === 'doomSpin') {
        startDoomRoulette(ev.data, now, (spinId) => {
          me.roulettePause = false;
          map.resolveRoulette(me.id, spinId);
          map.requestSync();
        });
      } else if (ev.type === 'doomResult') onDoomRouletteResult(ev.data, now);
      else if (ev.type === 'blindSpin') startBlindRoulette(ev.data, now);
      else if (ev.type === 'blindResult') onBlindRouletteResult(ev.data, now);
      else if (ev.type === 'fateSpin') startFateFloorRoulette(ev.data, now);
      else if (ev.type === 'fateResult') onFateFloorResult(ev.data, me.pos, now);
    }
  }
  const nextRoulettePause = isDoomRoulettePaused();
  if (!!me.roulettePause !== nextRoulettePause) {
    me.roulettePause = nextRoulettePause;
    map.requestSync();
  }
  setSkillPause(me,!!(me.augmentMenuOpen||me.manualPaused||me.introPaused||me.roulettePause||(me.tutorialConfirm&&me.tutorialPhase!=='intro')),now);
  return me.augmentPaused;
}
export function hitEffect(hit){
  if(hit.burst)return addEffect(hit.burst,hit,'');
  if(hit.blocked)return addEffect('shield',hit);
  if(hit.smite)addEffect('smite',hit,'');
  if(hit.burn)return addEffect(hit.killed?'kill':'burn',hit,hit.killed?'':`${hit.damage}`);
  if(hit.deflect&&!hit.damage)return addEffect('deflect',hit,'');
  if(hit.lightning)addEffect('lightning',{...hit,fromX:hit.fromX,fromY:hit.fromY},'');
  if(hit.shard)addEffect('shard',{...hit,fromX:hit.fromX,fromY:hit.fromY},'');
  if(hit.aug==='flashSlash')addEffect('flashSlash',hit,'');
  if(hit.shockwave)return addEffect('shockwave',hit,'');
  if(hit.bleed)addEffect('bleed',hit,'');
  else if(hit.crit)addEffect('critical',hit,'');
  addEffect(hit.killed?'kill':'impact',hit,hit.killed?'':`${hit.damage}`);
}
export function showHeal(me,amount,now=performance.now()){
  if(!(amount>0)||now-(me.skills.lastHealEffectAt??-Infinity)<350)return false;
  me.skills.lastHealEffectAt=now;
  addEffect('heal',{...me.pos,id:me.id},'',now);
  return true;
}
export function holdInBossRing(me,ring,from){
  if(!ring)return false;
  const point=clampArenaPoint(ring,me.pos.x,me.pos.y,me.r,{from});
  if(!point.normals.length)return false;
  me.pos.x=point.x;me.pos.y=point.y;
  const velocity=limitArenaVelocity(point,me.speed);
  me.speed.x=velocity.x;me.speed.y=velocity.y;
  return true;
}
export default function frameUpdate(me,keys,onDeath,now=performance.now(),dt=1/30,move=null){
  if(!me)return;
  if(me.dead()){onDeath(me,now);return;}
  if(updateAugmentMenu(me,now)){map.sync(me,now);return;}
  const mod=modifiers(me.augments);
  const sNow=map.serverNow?map.serverNow():Date.now();
  const ghost=now<(me.skills.spellUntil.ghost||0)||now<(me.skills.synRunnersHighUntil||0)||!!me.combatState?.ghost;
  setWorld(map.enemyList,map.skillZones&&map.skillZones.walls,map.fieldEvent);
  let dx=Number(!!keys.ArrowRight)-Number(!!keys.ArrowLeft),dy=Number(!!keys.ArrowDown)-Number(!!keys.ArrowUp);
  let length=Math.hypot(dx,dy),power=1;
  if(!length&&move){
    const mx=move.x||0,my=move.y||0,mLen=Math.hypot(mx,my);
    if(mLen>0){dx=mx;dy=my;length=mLen;power=Math.min(1,mLen);}
  }
  if(me.tutorialPhase==='intro'&&me.tutorialConfirm){
    updateWeapon(me,now,dt,sNow);
    map.sync(me,now);
    return;
  }
  if(length&&mod.own.invertedControls){dx=-dx;dy=-dy;}
  // Frost trails, magnet pulls and wind lanes act on the local body; the
  // server only decides damage.
  const elapsed=Math.max(0,now-(map.hazards.at??now));
  const forces=ghost?{slow:1,px:0,py:0}:hazardForces(map.hazards.list||[],me.pos.x,me.pos.y,me.r,elapsed);
  if(me.cleansing){forces.slow=1;forces.px=0;forces.py=0;}
  me.hazardSlow=forces.slow;
  const ghostSpell=now<(me.skills.spellUntil.ghost||0);
  const chronoMove=mod.synergy?.chronomancer>=9&&now<(me.skills.synChronoUntil||0)?1.3:1;
  // Speed from augments and buffs before slows; the play log records it every second.
  me.moveScale=mod.movement*chronoMove*(me.skills.pursuitUntil>now?(me.skills.pursuitMove||V.pursuit.movement):1)*(ghostSpell?(mod.own.ghostRampage?V.ghostRampage.movement:SPELLS.find(s=>s.id==='ghost').movement)*(mod.own.xD02?1+V.xD02.speed:1):1)*(me.skillSpeed??1);
  if(me.originEscapeUntil>sNow) me.moveScale*=1+V.originEscape.speed;
  if((me.skills?.phaseErrorUntil||0)>now) me.moveScale*=1+V.phaseError.movement;
  if((me.skills?.glitchStepUntil||0)>now) me.moveScale*=1+V.glitchStep.movement;
  const sleeping=sNow<(me.sleepUntil||0)||now<(me.skills?.sleepUntil||0);
  if(length&&!sleeping){
    dx/=length;dy/=length;
    const movement=me.moveScale*forces.slow*((me.slowUntil||0)>sNow&&!ghost?(me.slowFactor??1):1);
    // Input against the current velocity pushes harder (up to 1+REVERSE_BOOST
    // when fully opposite), so turning back bites quickly.
    const sp=Math.hypot(me.speed.x,me.speed.y),against=sp>.5?-(dx*me.speed.x+dy*me.speed.y)/sp:0;
    const turnBoost=against>0?1+REVERSE_BOOST*against:1;
    me.addSpeed(dx*dt*30*PLAYER_BASE.moveAccel*movement*power*turnBoost,dy*dt*30*PLAYER_BASE.moveAccel*movement*power*turnBoost);me.skills.facing={x:dx,y:dy};
  }
  const previousPosition={x:me.pos.x,y:me.pos.y};
  const preparing=now<(me.skills.until.iaido||0)||sleeping;
  if(preparing){me.speed.x=0;me.speed.y=0;}
  else {
    me.move(dt);
    if(!me.hasMoved&&length&&(me.pos.x!==previousPosition.x||me.pos.y!==previousPosition.y))me.hasMoved=true;
  }
  if(!preparing&&(forces.px||forces.py))me.pos.move(forces.px*dt,forces.py*dt);
  const walls=map.bossRing||stageArena(map.stageTheme);
  holdInBossRing(me,walls,previousPosition);
  const beforeContact=walls?{x:me.pos.x,y:me.pos.y}:undefined;
  me.impactIntent={x:me.speed.x*30,y:me.speed.y*30};
  // Use the same obstacle positions as the renderer so a predicted bump
  // does not occur before the approaching body is visible at that position.
  let touched=[];
  if(!ghost){
    const obstacles=map.enemyMotion.sample(now);
    touched=predictPlayer(me,obstacles,previousPosition)||[];
  }
  holdInBossRing(me,walls,beforeContact);
  // Knock the player back the moment it touches an enemy here; the server's
  // matching knockback is skipped when it arrives. Either a contact or a sharp
  // change of input direction sends the position right away.
  const urgentContact=predictContactKnocks(me,touched,now,{paused:!!(me.augmentMenuOpen||me.manualPaused)});
  const heading=length?{x:dx,y:dy}:null,lastHeading=me.syncHeading||null;
  const turned=!heading!==!lastHeading||(heading&&lastHeading&&heading.x*lastHeading.x+heading.y*lastHeading.y<.5);
  me.syncHeading=heading;
  if((urgentContact||turned)&&map.requestSync)map.requestSync();
  const prevBlades=Array.isArray(me.blades)?me.blades:[];
  const previousAngle=me.sw_angle;
  updateWeapon(me,now,dt,sNow,map.skillZones);
  updateTutorialActions(me,previousAngle,prevBlades,previousPosition,length>0?dt:0,dt,now);
  holdInBossRing(me,walls);
  for(const event of me.skills.events.splice(0))addEffect(event.type,event,'');
  if(me.tutorialConfirm){map.sync(me,now);return;}
  // Every drawn blade pose is sent with the next attack so the server can
  // sweep the whole arc of every blade instead of one sampled angle.
  const r2=v=>Math.round(v*100)/100;
  me.swordPoses=me.swordPoses||[];
  // vt: the server time of the enemies on screen this frame. The server
  // checks the pose against the enemies where they were then.
  const viewStamp=map.enemyMotion.stampAt?map.enemyMotion.stampAt(now):undefined;
  const vt=Number.isFinite(viewStamp)?Math.round(viewStamp):undefined;
  for(const blade of me.blades){
    if(blade.visualOnly)continue;
    me.swordPoses.push({
      blade:blade.blade,skillState:blade.skillState,thrustToken:blade.thrustToken,thrustPhase:blade.thrustPhase,dashPath:blade.dashPath,turn:blade.turn,phase:blade.phase,
      x:r2(blade.x??me.pos.x),
      y:r2(blade.y??me.pos.y),
      sw_angle:r2(blade.sw_angle),fanTravel:blade.fanTravel,houndSwing:blade.houndSwing,
      iaidoLift:blade.iaidoLift,
      sw_r:r2(blade.sw_r),
      sw_w:r2(blade.sw_w),
      sw_h:r2(blade.sw_h),
      vt,
    });
  }
  if(me.swordPoses.length>400)me.swordPoses.splice(0,me.swordPoses.length-400);
  map.sync(me,now);
  map.attackEnemies(me,result=>{
    if(result.originEscapeUntil)me.originEscapeUntil=result.originEscapeUntil;
    me.skinTrait=result.skinTrait||null;
    me.readyMarks=result.readyMarks||null;
    if(result.augmentProgress)me.augmentProgress=result.augmentProgress;
    me.overdriveRefund=result.overdriveRefund||0;
    me.bloodRallyPool=result.bloodRallyPool||0;
    me.bloodRallyMax=result.bloodRallyMax||0;
    me.orbitChargeStacks=result.orbitChargeStacks||0;
    result.hits.forEach(hitEffect);
    const resNow=performance.now();
    if(result.augmentBuffs){me.augmentBuffs=result.augmentBuffs;me.augmentBuffsAt=resNow;}
    applyBookResult(me,result,resNow);
    const sf=result.flags;
    if(sf&&me.skills){
      const nowServer=map.serverNow?map.serverNow():Date.now();
      const toLocalUntil=v=>v>1e11?resNow+Math.max(0,v-nowServer):resNow+Math.max(0,v);
      if(sf.synCritFocus)me.skills.synCritFocusUntil=resNow+sf.synCritFocus;
      if(sf.synResonanceOverdrive)me.skills.synResonanceOverdriveUntil=resNow+sf.synResonanceOverdrive;
      if(sf.synSummonFrenzy)me.skills.synSummonFrenzyUntil=resNow+sf.synSummonFrenzy;
      if(sf.synSpinOverdrive)me.skills.synSpinOverdriveUntil=resNow+sf.synSpinOverdrive;
      if(sf.phaseErrorMs)me.skills.phaseErrorUntil=resNow+sf.phaseErrorMs;
      if(sf.glitchStepMs){me.skills.glitchStepUntil=resNow+sf.glitchStepMs;if(me.skills.buffs)me.skills.buffs.stepUntil=Math.max(me.skills.buffs.stepUntil||0,resNow+sf.glitchStepMs);}
      if(sf.synRunnersHigh)me.skills.synRunnersHighUntil=resNow+sf.synRunnersHigh;
      if(sf.synTitanGiant)me.skills.synTitanGiantUntil=resNow+sf.synTitanGiant;
      if(sf.synWindWard!==undefined)me.skills.synWindWard=!!sf.synWindWard;
      if(sf.synChrono)me.skills.synChronoUntil=resNow+sf.synChrono;
      if(sf.galeResonance)me.skills.galeResonanceUntil=resNow+sf.galeResonance;
      if(sf.autoHealMs&&me.skills.spellUntil)me.skills.spellUntil.heal=Math.max(me.skills.spellUntil.heal||0,resNow+sf.autoHealMs);
      if(sf.autoBloodFuelMs&&me.skills.spellUntil)me.skills.spellUntil.bloodFuel=Math.max(me.skills.spellUntil.bloodFuel||0,resNow+sf.autoBloodFuelMs);
      if(sf.autoVeilMs&&me.skills.spellUntil)me.skills.spellUntil.bladeVeil=Math.max(me.skills.spellUntil.bladeVeil||0,resNow+sf.autoVeilMs);
      if(sf.synResolveInvuln)me.invulnerableUntil=Math.max(me.invulnerableUntil||0,nowServer+sf.synResolveInvuln);
      if(sf.gravityFlipInvuln)me.invulnerableUntil=Math.max(me.invulnerableUntil||0,nowServer+sf.gravityFlipInvuln);
      if(sf.sleepUntil){
        me.sleepUntil=Math.max(me.sleepUntil||0,sf.sleepUntil);
        me.skills.sleepUntil=Math.max(me.skills.sleepUntil||0,resNow+Math.max(0,sf.sleepUntil-nowServer));
      }
      if(sf.sleepInvulnUntil)me.invulnerableUntil=Math.max(me.invulnerableUntil||0,sf.sleepInvulnUntil);
      if(sf.blitzFrenzyUntil)me.skills.blitzFrenzyUntil=toLocalUntil(sf.blitzFrenzyUntil);
      if(sf.ringCrusherUntil){
        me.skills.ringCrusherUntil=toLocalUntil(sf.ringCrusherUntil);
        if(sf.ringCrusherLenMult!=null)me.skills.ringCrusherLenMult=sf.ringCrusherLenMult;
      }
      if(sf.grazeSpinUntil){
        me.skills.grazeSpinUntil=toLocalUntil(sf.grazeSpinUntil);
        if(sf.grazeSpinBonus!=null)me.skills.grazeSpinBonus=sf.grazeSpinBonus;
      }
      if(sf.dualSpellSpinUntil){
        me.skills.dualSpellSpinUntil=toLocalUntil(sf.dualSpellSpinUntil);
        if(sf.dualSpellSpinBonus!=null)me.skills.dualSpellSpinBonus=sf.dualSpellSpinBonus;
      }
      if(sf.variantCoreSpinUntil)me.skills.variantCoreSpinUntil=toLocalUntil(sf.variantCoreSpinUntil);
      if(sf.goldenFeverUntil)me.skills.goldenFeverUntil=toLocalUntil(sf.goldenFeverUntil);
    }
    const count=result.hits.filter(h=>h.damage>0).length,kills=result.hits.filter(h=>h.killed).length;
    if(me.tutorialPhase&&!me.tutorialFinished){
      if(me.tutorialPhase==='basic'){
        if(kills&&!me.tutorialFirstKill){
          holdTutorialMessage(me,'적을 쓰러뜨렸어요! 소질이 있으신데요?','basic',{priority:2,beforeShow:()=>{me.tutorialBasicHit=true;}});
          me.augmentMenuAt=resNow+LEVEL_UP_MENU_DELAY;
        }else if(count&&!me.tutorialBasicHit&&!me.tutorialBasicHitQueued){
          me.tutorialBasicHitQueued=true;
          holdTutorialMessage(me,'그거예요!','basic',{priority:1,beforeShow:()=>{me.tutorialBasicHit=true;}});
        }
      }
      if(kills)me.tutorialFirstKill=true;
    }
    if(count){
      const hitNow=performance.now();
      const fbMod=modifiers(me.augments);
      if(fbMod.firstBeat&&hitNow>=(me.skills.firstBeatReadyAt||0)){
        me.skills.firstBeatUntil=hitNow+(fbMod.own.holdBreath?V.holdBreath.windowMs:V.firstBeat.windowMs);
        me.skills.firstBeatReadyAt=hitNow+V.firstBeat.intervalMs+(fbMod.own.holdBreath?V.holdBreath.extraIntervalMs:0);
      }
      if(fbMod.own.antennaBlade){const v=V.antennaBlade;me.skills.antenna=Math.min(v.max*(fbMod.stackCapMult||1),(me.skills.antenna||0)+v.length*count*(1+(fbMod.stackRate||0)));}
      me.skills.lastHitAt=hitNow;
    }
    chainRefund(me,count,performance.now());
    executeRefund(me,result.thrustKills,performance.now());
    addKills(me,kills,performance.now());
    addBloodiedBladeKills(me,result.kills,performance.now());
    if(result.xp){addEffect('pickup',me.pos,`+${result.xp} XP`);gainXp(me,result.xp);}
    showHeal(me,result.healFeedback??result.heal,performance.now());
    if(result.shieldGained)addEffect('shield',me.pos,'보호막');
    if(result.bossKill){addEffect('level',me.pos,'보스 처치 버프!');noteBossKill(me);}
  },now);
  if(map.pendingOrbAwards&&map.pendingOrbAwards.length){
    for(const award of map.pendingOrbAwards.splice(0)){
      if(me.tutorialPhase&&!me.tutorialFinished&&award.xp>0)me.tutorialFirstPickup=true;
      addEffect('pickup',{x:award.x??me.pos.x,y:award.y??me.pos.y},`+${award.xp} XP`);
      gainXp(me,award.xp,now);
    }
  }
  const magnet=!!mod.magnet,harvest=!!mod.harvest;
  const frameMove=Math.hypot(me.pos.x-previousPosition.x,me.pos.y-previousPosition.y);
  const playerSpeed=Math.max(Math.hypot(me.speed.x,me.speed.y)*30,dt>0?frameMove/dt:0);
  const sweptBlades=harvest?buildSweptBlades(prevBlades,me.blades||[],previousPosition,me.pos):[];
  let bladeReach=0;
  if(harvest){
    for(const b of sweptBlades){
      const reach=Math.hypot((b.sw_w||0)/2,Math.abs(me.r+(b.sw_r||0))+(b.sw_h||0)/2)+(b.x!=null?Math.hypot(b.x-me.pos.x,b.y-me.pos.y):0);
      if(reach>bladeReach)bladeReach=reach;
    }
  }
  const metaExtra=require('./metaTree').compileMeta(me.runMetaState,!me.tutorialRun&&!me.dps?.settings?.disableMeta,me.difficulty);
  const magnetScale=1+(metaExtra&&metaExtra.enabled?metaExtra.magnetRadiusPct||0:0);
  const maxItemCheck=Math.max((me.r+14)*CRYSTAL_REACH*magnetScale*(magnet?SCENT_PULL_MULTIPLIER:1)+frameMove,bladeReach+14);
  // Kill-drop pull range ramps from 0 to 3x the previous base over 3s; 경험의 향기 triples it further.
  const firstTutorialPickup=me.tutorialPhase&&!me.tutorialFinished&&!me.tutorialFirstPickup;
  const orbPull=firstTutorialPickup?0:(me.r+KILL_ORB_REACH_BONUS+KILL_ORB_PULL)*1.5*magnetScale*(magnet?SCENT_PULL_MULTIPLIER:1);
  const takeOrb=orb=>{
    if(map.pendingOrbs?.has(orb.id))return;
    if(['augment','shard','seal','essence'].includes(orb.kind))return map.collectOrb(orb.id);
    if(orb.kind==='weapon'){takeLootWeapon(me,orb.weapon,now);addEffect('pickup',{x:orb.x,y:orb.y},'전리품 무기');return map.collectOrb(orb.id);}
    if(orb.kind==='chest')addEffect('pickup',{x:orb.x,y:orb.y},'상자');
    else if(orb.heal){addEffect('heal',{...me.pos,id:me.id},'');addEffect('pickup',{x:orb.x,y:orb.y},'회복');}
    else{
      if(firstTutorialPickup&&orb.xp>0)me.tutorialFirstPickup=true;
      addEffect('pickup',{x:orb.x,y:orb.y},`+${orb.xp} XP`);gainXp(me,orb.xp,now);
    }
    map.collectOrb(orb.id);
  };
  const takeItem=row=>{
    if(map.pendingItems.has(row._id))return;
    const item=Item.schemaItem(row);
    const xp=item.xp;addEffect('pickup',item.pos,`+${xp} XP`);
    item.init(Item.randomItem().pos);
    row.homing=false;row.pullSpeed=0;
    gainXp(me,xp,now);map.ate(item,me);
  };
  const bodyTouches=(x,y,reach)=>frameMove>1
    ?distToSegment(x,y,previousPosition.x,previousPosition.y,me.pos.x,me.pos.y)<=reach
    :Math.hypot(x-me.pos.x,y-me.pos.y)<=reach;
  const swordTouches=(x,y,r)=>harvest&&sweptBlades.some(b=>bladeTouches(b,me.pos,me.r,{x,y,r}));
  if(mod.own.gravityGod&&now<(me.skills.gravUntil||0)){
    const v=V.gravityGod,pullSpeed=Math.max(v.pull,playerSpeed+250),draw=row=>{
      const gap=Math.hypot(me.pos.x-row.x,me.pos.y-row.y);
      if(gap>v.range||gap<1)return;
      const step=Math.min(gap,pullSpeed*dt);
      row.x+=(me.pos.x-row.x)/gap*step;row.y+=(me.pos.y-row.y)/gap*step;
      row.pulled=true;
    };
    for(const orb of map.orbs||[])if(!orb.heal&&orb.kind!=='capture'&&orb.kind!=='chest'&&!map.pendingOrbs?.has(orb.id))draw(orb);
    for(const row of map.itemList)draw(row);
  }
  const swept=mod.own.boomerangMagnet?boomerangPoint(me,now):null;
  if(swept){
    const prev=me.skills.prevBoomerang||swept;
    me.skills.prevBoomerang=swept;
    const reachR=V.boomerangMagnet.radius;
    for(const orb of map.orbs||[]){
      if(orb.heal||orb.kind==='capture'||orb.kind==='chest'||map.pendingOrbs?.has(orb.id))continue;
      if(distToSegment(orb.x,orb.y,prev.x,prev.y,swept.x,swept.y)<=reachR+(orb.r||6))takeOrb(orb);
    }
    for(const row of map.itemList){
      if(distToSegment(row.x,row.y,prev.x,prev.y,swept.x,swept.y)<=reachR+(row.r||6))takeItem(row);
    }
  }else if(me.skills&&me.skills.prevBoomerang){
    me.skills.prevBoomerang=null;
  }
  if(mod.own.decoyMagnet){
    const v=V.decoyMagnet,range=orbPull*v.pull;
    for(const d of map.skillZones?.decoys||[]){
      if(d.owner!==me.id||d.flag||d.mirror)continue;
      for(const orb of map.orbs||[]){
        if(orb.kind==='capture'||orb.heal||orb.kind==='chest'||orb.homing||map.pendingOrbs?.has(orb.id))continue;
        const gap=Math.hypot(orb.x-d.x,orb.y-d.y);
        if(gap>range||gap<30)continue;
        const step=Math.min(gap-20,v.speed*dt);
        orb.x+=(d.x-orb.x)/gap*step;orb.y+=(d.y-orb.y)/gap*step;orb.pulled=true;
      }
      for(const row of map.itemList){
        if(row.homing||map.pendingItems.has(row._id))continue;
        const gap=Math.hypot(row.x-d.x,row.y-d.y);
        if(gap>range||gap<30)continue;
        const step=Math.min(gap-20,v.speed*dt);
        row.x+=(d.x-row.x)/gap*step;row.y+=(d.y-row.y)/gap*step;
      }
    }
  }
  const waitingForFirstThrust=firstTutorialPickup&&(me.tutorialPhase==='basic'||me.tutorialPhase==='thrust');
  for(const orb of map.orbs||[]){
    if(waitingForFirstThrust)break;
    if(orb.kind==='capture'||map.pendingOrbs?.has(orb.id))continue;
    if(orb.vac){
      // Boss start: every field orb streams to its nearest living player (~0.5s) and is collected normally.
      const g=Math.hypot(orb.x-me.pos.x,orb.y-me.pos.y),rch=me.r+(orb.r||6)+KILL_ORB_REACH_BONUS;
      if(g>rch){
        orb.pullSpeed=Math.min(Math.max(4000,playerSpeed+600),(orb.pullSpeed||500)+6000*dt);orb.pulled=true;
        const st=Math.min(g-rch*.9,orb.pullSpeed*dt);
        orb.x+=(me.pos.x-orb.x)/g*st;orb.y+=(me.pos.y-orb.y)/g*st;
      }
      if(bodyTouches(orb.x,orb.y,rch)||swordTouches(orb.x,orb.y,orb.r||6)){
        takeOrb(orb);
      }
      continue;
    }
    if(orb.kind==='chest'){
      const chestReach=me.r+(orb.r||6)+KILL_ORB_REACH_BONUS;
      if(bodyTouches(orb.x,orb.y,chestReach)||me.blades.some(b=>bladeTouches(b,me.pos,me.r,{x:orb.x,y:orb.y,r:orb.r||6})))takeOrb(orb);
      continue;
    }
    const pullRange=orbPull;
    const orbCheck=Math.max(pullRange+frameMove,me.r+KILL_ORB_REACH_BONUS+frameMove,bladeReach)+(orb.r||6);
    if(!orb.homing&&(Math.abs(orb.x-me.pos.x)>orbCheck||Math.abs(orb.y-me.pos.y)>orbCheck))continue;
    const gap=Math.hypot(orb.x-me.pos.x,orb.y-me.pos.y),reach=me.r+(orb.r||6)+KILL_ORB_REACH_BONUS;
    if(orb.homing||(gap>reach&&gap<=pullRange+(orb.r||6))){
      orb.homing=true;orb.pulled=true;
      const maxPull=Math.max(900,playerSpeed+450);
      orb.pullSpeed=Math.min(maxPull,Math.max(orb.pullSpeed||260,playerSpeed*.85)+2200*dt);
      if(gap>reach){
        const step=Math.min(gap-reach*.9,orb.pullSpeed*dt);
        orb.x+=(me.pos.x-orb.x)/gap*step;orb.y+=(me.pos.y-orb.y)/gap*step;
      }
    }
    const bodyTouch=bodyTouches(orb.x,orb.y,reach);
    if(bodyTouch||swordTouches(orb.x,orb.y,orb.r||6)){
      if(!bodyTouch&&mod.own.harvestFestival&&!orb.heal)me.skills.bursts.push({kind:'harvestBlast',x:orb.x,y:orb.y});
      takeOrb(orb);
    }
  }
  for(const row of map.itemList){
    if(firstTutorialPickup)break;
    if(!row.homing&&(Math.abs(row.x-me.pos.x)>maxItemCheck||Math.abs(row.y-me.pos.y)>maxItemCheck))continue;
    // 경험의 향기: crystals within three times the pickup reach fly to the player.
    const gap=Math.hypot(row.x-me.pos.x,row.y-me.pos.y),reach=(me.r+row.r)*CRYSTAL_REACH*magnetScale;
    if(row.homing||(magnet&&gap>reach&&gap<=reach*SCENT_PULL_MULTIPLIER)){
      row.homing=true;
      const maxPull=Math.max(900,playerSpeed+450);
      row.pullSpeed=Math.min(maxPull,Math.max(row.pullSpeed||640,playerSpeed*.85)+2200*dt);
      if(gap>reach){
        const step=Math.min(gap-reach*.9,row.pullSpeed*dt);
        row.x+=(me.pos.x-row.x)/gap*step;row.y+=(me.pos.y-row.y)/gap*step;
      }
    }
    const bodyTouch=bodyTouches(row.x,row.y,reach);
    if((bodyTouch||swordTouches(row.x,row.y,row.r))&&!map.pendingItems.has(row._id)){
      if(!bodyTouch&&mod.own.harvestFestival)me.skills.bursts.push({kind:'harvestBlast',x:row.x,y:row.y});
      takeItem(row);
    }
  }
}
