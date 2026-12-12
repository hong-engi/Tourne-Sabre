// Shared rules use CommonJS for the server; require also avoids CRA 4's
// production named-export check after Babel inserts ES helper imports.
const {PLAYER_BASE,AUGMENT_VALS:V,modifiers,lostSkillOf,LEARN_PREFIX,validSkills,specFor,SKILLS:SKILL_DEFS,SPELLS,DEFAULT_SKILLS,DEFAULT_SPELLS,MOVERS,dashReach,giantEvoStacks,worldLimit,bowlingBallActive,FAN_SPREAD_BLADE,baseSpellCap,spellCap}=require('./gameRules');
const {bookState,castBook,castClassic,recallTurret,detonateTurret,leapToTurret,aimNearest,startDash,bookWeapon,bookBlades,nearestEnemy,nearestGap,enemyById,liveEnemies,liveWalls,moveLocked}=require('./skillCasts');
const {mainWeaponType,playerWeaponFrame,sabreHeightForBladeScale}=require('./playerWeaponGeometry');
const {CROSS_SCAR_SWING}=require('./skillBook');
const {SKIN_TRAIT_VALS,astralPhase}=require('./skinTraits');
// Skills have no keys: they are learned from 스킬 카드 and always auto-cast,
// addressed as `skill:<id>`. D/F are the base spell keys. Extra slots use S, then A.
// The KeyQ..KeyR codes remain only as a by-index alias for the Lab.
export const SLOTS = [
  {code:'KeyQ',key:'Q'},{code:'KeyW',key:'W'},{code:'KeyE',key:'E'},{code:'KeyR',key:'R'},
  {code:'KeyD',key:'D',spell:true},{code:'KeyF',key:'F',spell:true},
  {code:'KeyS',key:'S',spell:true},{code:'KeyA',key:'A',spell:true},
];
export const SKILL_KEYS = SLOTS.slice(0,4);
export const SPELL_KEYS = SLOTS.slice(4);
const skillDef=id=>SKILL_DEFS.find(s=>s.id===id);
// 무장 해제: the locked skill is derived from the picks (like 단일 스킬 집중) so the server's copy in skillEngine.js agrees; keep both in step.
export function disarmedSkillOf(owned,loadout) {
  const list=(owned||[]).filter(a=>a!=='singleFocus');
  if (!list.includes('disarm')) return null;
  const swapped=list.map(a=>a==='disarm'?'singleFocus':a);
  const lost=lostSkillOf(swapped,loadout);
  if (lost) return lost;
  const learned=validSkills(loadout),at=swapped.indexOf('singleFocus');
  for (let i=at+1;i<swapped.length;i++) {
    const a=swapped[i];
    if (a.startsWith(LEARN_PREFIX)&&learned.includes(a.slice(LEARN_PREFIX.length))) return a.slice(LEARN_PREFIX.length);
  }
  return null;
}
export const SKILL_CODE='skill:';
export const skillCode=id=>SKILL_CODE+id;
export const isSkillCode=code=>typeof code==='string'&&(code.startsWith(SKILL_CODE)||SKILL_KEYS.some(k=>k.code===code));
// Reverse whips the blade through one full turn in the new direction within
// Q_SPIN_MS, then the blade keeps turning that way at its normal speed.
export const Q_SPIN_MS=skillDef('reverse').duration;
export const CLONE_MS=2000;
// Keep the blade's inner end a fixed gap off the body, so a longer blade only reaches farther out.
export const BLADE_GAP=PLAYER_BASE.bladeGap;
export const bladeOrbit=h=>PLAYER_BASE.bladeGap+h/2;
// Base (unbuffed) player sword size; every length/width bonus multiplies it.
export const BASE_SWORD_W=PLAYER_BASE.swWidth,BASE_SWORD_H=PLAYER_BASE.swLength;
const bladeWidthScale=length=>1+Math.max(0,length-1)*.5;
function boomerangPlace(player,b,t,mod) {
  const ct=Math.max(0,Math.min(1,t));
  if (mod.own.boomerangOrbit) {
    const ax=b.apex.x-b.from.x,ay=b.apex.y-b.from.y,maxR=Math.hypot(ax,ay);
    if (maxR>1) {
      const cx=ct<.5?b.from.x:b.from.x+(player.pos.x-b.from.x)*((ct-.5)*2);
      const cy=ct<.5?b.from.y:b.from.y+(player.pos.y-b.from.y)*((ct-.5)*2);
      const a0=Math.atan2(ay,ax),turns=V.boomerangOrbit.turns||1;
      const theta=a0+ct*Math.PI*2*turns*2,r=maxR*Math.sin(Math.PI*ct);
      return {x:cx+Math.cos(theta)*r,y:cy+Math.sin(theta)*r};
    }
  }
  const k=Math.sin(Math.PI*ct),base=ct<.5?b.from:player.pos;
  return {x:base.x+(b.apex.x-base.x)*k,y:base.y+(b.apex.y-base.y)*k};
}
const PONG_LEASH=750;
function pingPongTarget(p,v,px,py,skip) {
  let best=null,bd=Infinity;
  for (const e of liveEnemies()) {
    if (!(e.hp>0)||e.id===skip||Math.hypot(e.x-px,e.y-py)>PONG_LEASH) continue;
    const d=Math.hypot(e.x-p.x,e.y-p.y);
    if (d<v.range+(e.r||0)&&d<bd) {bd=d;best=e;}
  }
  return best;
}
// 부메랑 핑퐁: after the apex the blade hops between enemies, then flies home. Null once it is caught.
function pingPongPlace(player,b,v,dt) {
  const p=b.pp,px=player.pos.x,py=player.pos.y;
  p.age+=dt;
  if (p.age>6) p.back=true;
  if (!p.back&&!(p.tgt&&p.tgt.hp>0)) {
    p.tgt=p.left>0?pingPongTarget(p,v,px,py,p.last)||pingPongTarget(p,v,px,py,null):null;
    if (!p.tgt) p.back=true;
  }
  const goal=p.back?{x:px,y:py,r:(player.r||25)+30}:p.tgt,speed=v.speed*(p.back?1.3:1);
  const dx=goal.x-p.x,dy=goal.y-p.y,d=Math.hypot(dx,dy)||1;
  const step=Math.min(d,speed*dt);
  if (p.back) {
    if (d<=goal.r) return null;
  } else if (d<=Math.max(14,step)) {
    p.x=goal.x;p.y=goal.y;
    p.hits[goal.id]=(p.hits[goal.id]||0)+1;p.left--;p.last=goal.id;p.tgt=null;
    return {x:p.x,y:p.y};
  }
  p.x+=dx/d*step;p.y+=dy/d*step;
  return {x:p.x,y:p.y};
}
const boomerangMs=mod=>Math.round(skillDef('boomerang').duration*(mod.own.homingBoomerang?1-V.homingBoomerang.speedCut:1)*(mod.own.boomerangTether?(V.boomerangTether.durationScale||1.5):1));
export function boomerangPoint(player,now) {
  const b=player.skills&&player.skills.boomerang;
  if (!b) return null;
  if (b.pp) return b.pp.back?{x:b.pp.x,y:b.pp.y}:null;
  const mod=modifiers(player.augments),t=(now-b.start)/boomerangMs(mod);
  if (t<.5||t>=1) return null;
  return boomerangPlace(player,b,t,mod);
}
export function boomerangOut(player,now) {
  const b=player.skills&&player.skills.boomerang;
  return !!b&&(!!b.pp||now<b.start+boomerangMs(modifiers(player.augments)));
}
// 이 스킬들은 같은 검 하나로 동작하므로, 겹쳐 쓰면 서로의 검 동작을 덮어쓴다.
const SWORD_ACTIVES=['thrust','boomerang','reverse','iaido','crossScar'];
function swordBusy(player,id,now) {
  if (!SWORD_ACTIVES.includes(id)) return false;
  const until=(player.skills&&player.skills.until)||{};
  return SWORD_ACTIVES.some(o=>o!==id&&(now<(until[o]||0)||(o==='boomerang'&&boomerangOut(player,now))));
}
// 곡선 돌진: the dash direction follows the move input, within maxDeg of the first heading.
function curveDashStep(d,facing,dt) {
  const v=V.curveDash,lim=v.maxDeg*Math.PI/180;
  if (d.a0===undefined) d.a0=Math.atan2(d.dir.y,d.dir.x);
  const norm=a=>Math.atan2(Math.sin(a),Math.cos(a));
  const want=d.a0+Math.max(-lim,Math.min(lim,norm(Math.atan2(facing.y,facing.x)-d.a0)));
  const cur=Math.atan2(d.dir.y,d.dir.x),turn=Math.max(-v.turnRate*dt,Math.min(v.turnRate*dt,norm(want-cur)));
  d.dir={x:Math.cos(cur+turn),y:Math.sin(cur+turn)};
  d.angle=angleFacing(d.dir);
}
// 고속도로 돌진 steers only slowly toward the move input, so the charge bends like a rolling snowball.
function highwayTurnStep(d,facing,dt) {
  const cur=Math.atan2(d.dir.y,d.dir.x),diff=Math.atan2(facing.y,facing.x)-cur;
  const turn=Math.max(-V.highwayDash.turnRate*dt,Math.min(V.highwayDash.turnRate*dt,Math.atan2(Math.sin(diff),Math.cos(diff))));
  d.dir={x:Math.cos(cur+turn),y:Math.sin(cur+turn)};
  d.angle=angleFacing(d.dir);
}
export function createSkills() {
  return {direction:1,facing:{x:0,y:-1},cooldowns:{},until:{},charges:1,reverseToken:0,pursuitUntil:0,thrustAngle:0,castAt:{},
    spellCooldowns:{},spellUntil:{},topCharge:0,bloodlust:[],clones:[],cloneSeq:0,orbAngle:0,bursts:[],events:[],
    wasThrusting:false,wasDashing:false,dash:null,turrets:[],turretSeq:0,boomerang:null,aftershocks:[]};
}
// Keep local absolute timers on the same timeline when a solo arena pauses.
// Positions, durations and server timestamps are not part of this state walk.
export function setSkillPause(player,paused,now) {
  const state=player.skills;
  if(state){
    if(paused&&state.pauseAt==null)state.pauseAt=now;
    if(!paused&&state.pauseAt!=null){
      const elapsed=Math.max(0,now-state.pauseAt);
      delete state.pauseAt;
      const maps=new Set(['cooldowns','until','spellCooldowns','spellUntil','castAt','chargeAt']);
      const visit=(obj,parent)=>{
        if(!obj||typeof obj!=='object')return;
        Object.keys(obj).forEach(key=>{
          const value=obj[key];
          if(typeof value==='number'&&Number.isFinite(value)){
            const timestamp=maps.has(parent)||(parent==='bloodlust'||parent==='bloodiedBlade'||parent==='rhythm'||parent==='bladeExtend')||/Until$|At$/.test(key)||['at','until','born','start','next','t'].includes(key);
            const zeroIsTime=parent==='castAt'||['born','start','t'].includes(key)||(parent==='bodyCast'&&key==='at');
            if(timestamp&&(value>0||zeroIsTime))obj[key]+=elapsed;
          }else if(value&&typeof value==='object')visit(value,key);
        });
      };
      visit(state,'skills');
    }
  }
  player.augmentPaused=!!paused;
}
export function resetChosenCooldowns(player,before={},chosenId=null,options={}) {
  const s=player&&player.skills;
  if(!s)return;
  const skipAbility=!!options.skipAbility;
  if(!skipAbility){
    const prevSkills=new Set(before.loadout||[]);
    const prevSpells=new Set(before.spells||[]);
    const abilities=new Set();
    if(typeof chosenId==='string'&&chosenId.startsWith(LEARN_PREFIX))abilities.add(chosenId.slice(LEARN_PREFIX.length));
    for(const id of player.loadout||[])if(id&&!prevSkills.has(id))abilities.add(id);
    for(const id of player.spells||[])if(id&&!prevSpells.has(id))abilities.add(id);
    for(const id of abilities){
      if(s.cooldowns)s.cooldowns[id]=0;
      if(s.spellCooldowns)s.spellCooldowns[id]=0;
      if(id==='thrust')s.charges=Math.max(1,modifiers(player.augments).thrustCharges);
      if(id==='dash'&&s.dashStock)s.dashStock={left:V.dashCharge.charges,next:0};
      if(id==='blink'&&s.blinkStock)s.blinkStock={left:V.blinkCharge.charges,next:0};
      if(s.book){
        const sp=specFor(id,player.augments);
        if(sp&&sp.charges&&s.book.charges)s.book.charges[id]=sp.charges;
        if(s.book.chargeAt)s.book.chargeAt[id]=0;
      }
    }
  }
  const prevCounts=new Map();
  for(const id of before.augments||[])prevCounts.set(id,(prevCounts.get(id)||0)+1);
  const nextCounts=new Map();
  for(const id of player.augments||[])nextCounts.set(id,(nextCounts.get(id)||0)+1);
  const chosenAugs=new Set();
  if(chosenId)chosenAugs.add(chosenId);
  for(const [id,count] of nextCounts)if(count>(prevCounts.get(id)||0))chosenAugs.add(id);
  for(const augId of chosenAugs){
    if(augId==='gearShift')s.gearNextAt=0;
    else if(augId==='allRoundSlash')s.burstNextAt=0;
    else if(augId==='swordChorus')s.chorusAt=0;
    else if(augId==='bladeWalk')s.walkAt=0;
    else if(augId==='boomerangMain')s.mainThrowAt=0;
    else if(augId==='boomerangSatellite')s.boomSatAt=0;
    else if(augId==='diceSword')s.diceAt=0;
    else if(augId==='passiveReverse')s.passiveReverseAt=0;
    else if(augId==='firstBeat'||augId==='holdBreath')s.firstBeatReadyAt=0;
    else if(augId==='metronomeBlade')s.metroAt=0;
  }
}
export function skillFor(player,code) {
  const owned=player.loadout||DEFAULT_SKILLS;
  if (typeof code==='string'&&code.startsWith(SKILL_CODE)) {
    const id=code.slice(SKILL_CODE.length);
    return owned.includes(id)?skillDef(id)||null:null;
  }
  const slot=SKILL_KEYS.findIndex(k=>k.code===code);
  if (slot<0) return null;
  return skillDef(owned[slot]) || null;
}
export function spellFor(player,code) {
  const slot=SPELL_KEYS.findIndex(k=>k.code===code);
  if (slot<0) return null;
  const fixedSlots=player.tutorial||player.mode==='pvp';
  const base=fixedSlots?2:baseSpellCap(undefined,player.augments);
  const index=slot<2?slot:base+slot-2;
  const limit=player.lobby?(player.spells||[]).length:slot<2||fixedSlots?base:spellCap(undefined,player.augments);
  if (index>=limit) return null;
  return SPELLS.find(s=>s.id===(player.spells||DEFAULT_SPELLS)[index])||null;
}
function spinModifier(player,mod,now) {
  const cooling=mod.own.overloadSpin?(player.loadout||DEFAULT_SKILLS)
    .filter(id=>Math.max(player.skills.cooldowns[id]||0,player.skills.book?.chargeAt[id]||0)>now).length:0;
  return (mod.spin+cooling*V.overloadSpin.spin)*(mod.own.heavySwing?1-V.heavySwing.spinCut:1);
}
const TAU=Math.PI*2;
// The swords that make up the player's spinning ring; ring augments treat each of them alike.
const RING_BLADE=/^(main|twin|storm-\d+)$/;
const SWORD_AUGS=['eyeOfTyphoon','circleMove','orbitMove','comboRhythm','quickStart','recoilSpin','offsetOrbit','ellipseSlash','halfSwing','fanAfterimage','gearShift','twinOrbit','accelPedal','straightLunge','allRoundSlash','centerShift','crescentOrbit','refluxBlade','voidSlash','focusArc','shortBlade','adaptiveLength','mercuryBlade','reversedSize','bladeExtend','bladeHone','meteorBlade','guardSword','rubberBlade','gravityGod','mirrorGiant','bladeTempest','weaponThief','rpsSword','fidgetSpinner','snowballSword','boomerangMain','chainsawMode','whipBlade','pendulumArc','spiralDrill','elasticHinge','antennaBlade','shotAbsorbBlade','accelSatellite','windupClockBlade','sonicSword','bloodSword','fixedGiantBlade','spinBoomerang','legendarySword','bladeCorridor','emptyHandWeight','accelOverheat','igniteFlameWave','accelPhantomOrbit','accelShieldSpin'];
const wrapAngle=a=>Math.atan2(Math.sin(a),Math.cos(a));
// The blade angle's world direction.
const bladeDir=a=>({x:-Math.sin(a),y:-Math.cos(a)});
// Spin and length changes that depend on where the blade is, how the knight moves and what it has hit.
// Returns an additive spin bonus, a length factor and the flags the server reads from the blade's skill state.
function swordTuning(player,mod,s,now,speed,whirl) {
  const own=mod.own,t={spin:0,length:1,width:1,pairedSize:1,orbit:1,flags:{}};
  const trackSpinSyn=(mod.synergy?.spinManiac||0)>=4;
  if (!SWORD_AUGS.some(id=>own[id])&&!trackSpinSyn) {s.augSpin=0;return t;}
  if (speed>20&&player.speed) {const d=Math.hypot(player.speed.x,player.speed.y)||1;s.heading={x:player.speed.x/d,y:player.speed.y/d};}
  const heading=s.heading||s.facing||{x:0,y:-1},dir=bladeDir(player.sw_angle),front=dir.x*heading.x+dir.y*heading.y;
  if (own.offsetOrbit) t.length*=1+(front>=0?V.offsetOrbit.front:V.offsetOrbit.back)*front;
  if (own.ellipseSlash) t.length*=1+V.ellipseSlash.side*(1-front*front)-V.ellipseSlash.ahead*front*front;
  if (own.crescentOrbit) {if (front>0) t.length*=1+V.crescentOrbit.length;else t.spin+=V.crescentOrbit.spin;}
  if (own.centerShift) {if (speed<V.centerShift.stillSpeed) t.length*=1+V.centerShift.length;else t.spin+=V.centerShift.spin;}
  if (own.comboRhythm) t.spin+=V.comboRhythm.spin*(s.rhythm||[]).filter(until=>until>now).length;
  if (own.quickStart&&s.launchLeft>0) t.spin+=V.quickStart.spin;
  if (own.recoilSpin&&now<(s.recoilUntil||0)) t.spin+=V.recoilSpin.spin;
  if (own.gearShift) {
    if (now>=(s.gearNextAt||0)) {s.gearHeavy=!s.gearHeavy;s.gearNextAt=now+V.gearShift.intervalMs;}
    if (s.gearHeavy) t.flags.heavy=true;else t.spin+=V.gearShift.spin;
  }
  if (own.accelPedal) {
    const hp=player.hp||0,shield=now<(player.shieldUntil||0)?player.shield||0:0;
    if (s.hurtAt===undefined||hp<(s.lastHp??hp)-.01||shield<(s.lastShield??shield)-.01) s.hurtAt=now;
    s.lastHp=hp;s.lastShield=shield;
    const v=V.accelPedal,stRate=1+(mod.stackRate||0),stCap=mod.stackCapMult||1;
    t.spin+=Math.min(v.max*stCap,Math.floor((now-s.hurtAt)/(v.intervalMs/stRate))*v.spin);
  }
  if (own.twinOrbit&&Math.floor((s.turnAcc||0)/TAU)%V.twinOrbit.turns===V.twinOrbit.turns-1) {t.length*=V.twinOrbit.length;t.flags.outer=true;}
  if (own.halfSwing) t.flags.halfToken=s.halfToken||0;
  if (own.voidSlash) {
    const bucket=Math.floor((s.turnAcc||0)/(V.voidSlash.turns*TAU));
    if (bucket>(s.voidBucket||0)) {s.voidBucket=bucket;s.voidToken=(s.voidToken||0)+1;}
    if ((s.voidToken||0)>0) {t.flags.voidReady=true;t.flags.voidToken=s.voidToken;}
  }
  if (own.refluxBlade&&s.reflux) t.flags.reflux=s.reflux.phase;
  if (own.shortBlade) {t.length*=1-V.shortBlade.length;t.spin+=V.shortBlade.spin;}
  if (own.adaptiveLength) {
    const v=V.adaptiveLength,gap=nearestGap(player.pos);
    if (gap>v.idleRange) t.length*=1+v.length;
    if (gap<v.sideRange) t.width*=1+v.width;
  }
  if (own.mercuryBlade) {
    const v=V.mercuryBlade,phase=(now%v.periodMs)/v.periodMs,tri=phase<.5?phase*2:(1-phase)*2;
    t.length*=v.min+(v.max-v.min)*tri;
  }
  if (own.reversedSize) t.length*=1+V.reversedSize.length*Math.max(0,Math.min(1,1-(player.hp||0)/(player.hpmax||100)));
  if (own.bladeExtend) t.length*=1+V.bladeExtend.length*(s.bladeExtend||[]).filter(until=>until>now).length;
  if (own.bladeHone) t.length*=1+V.bladeHone.perBoss*(s.honeBossKills||0);
  if (own.meteorBlade) {
    if ((now<(s.until.dash||0)&&!!s.dash)||!!(s.book&&s.book.moves)) s.meteorUntil=now+V.meteorBlade.tailMs;
    if (now<(s.meteorUntil||0)) t.length*=1+V.meteorBlade.length;
  }
  if (own.rubberBlade) {
    const v=V.rubberBlade,f=Math.max(0,Math.min(1,speed/v.fullSpeed)),gap=Math.min(100,now-(s.rubberAt||now));
    s.rubberAt=now;s.rubber=(s.rubber||0)+(f-(s.rubber||0))*Math.min(1,gap/150);
    t.orbit=1+(v.orbit-1)*s.rubber;t.flags.rubber=Math.round(s.rubber*100)/100;
  }
  if (own.rpsSword) {
    const v=V.rpsSword,mode=Math.floor(now/v.intervalMs)%3;
    s.rpsMode=mode;t.flags.rps=mode;
    if (mode===1) t.length*=v.greatLength;
    if (mode===2) t.spin+=v.daggerSpin-1;
  }
  if (own.fidgetSpinner) {
    const v=V.fidgetSpinner,dtS=Math.min(.2,Math.max(.001,(now-(s.fidAt||now))/1000));
    s.fidAt=now;
    if (speed>20&&player.speed) {
      const ang=Math.atan2(player.speed.y,player.speed.x);
      if (s.fidAng!==undefined) s.fidRate=(s.fidRate||0)+(Math.abs(wrapAngle(ang-s.fidAng))/dtS-(s.fidRate||0))*Math.min(1,dtS*4);
      s.fidAng=ang;
    } else {s.fidAng=undefined;s.fidRate=0;}
    if ((s.fidRate||0)>=v.minTurnRad) {if (!s.fidSince) s.fidSince=now;s.fidLast=now;}
    else if (s.fidSince&&now-(s.fidLast||0)>v.resetMs) s.fidSince=0;
    if (s.fidSince) {
      const stRate=1+(mod.stackRate||0),stCap=Math.max(1,Math.round(v.maxStacks*(mod.stackCapMult||1)));
      t.spin+=Math.min(stCap,Math.floor((now-s.fidSince)/(v.stepMs/stRate)))*v.spin;
    }
  }
  if (own.emptyHandWeight&&boomerangOut(player,now)) {t.spin+=V.emptyHandWeight.spin;t.flags.boomDmg=true;}
  if (own.circleMove||own.orbitMove||own.eyeOfTyphoon) {
    const dtS=Math.min(.2,Math.max(.001,(now-(s.moveTurnAt||now))/1000));
    s.moveTurnAt=now;
    let turn=0;
    if (speed>20&&player.speed) {
      const ang=Math.atan2(player.speed.y,player.speed.x);
      if (s.moveTurnAng!==undefined) turn=wrapAngle(ang-s.moveTurnAng);
      s.moveTurnAng=ang;
    } else s.moveTurnAng=undefined;
    if (own.circleMove) {
      const v=V.circleMove;
      if (turn!==0) {
        const dir=Math.sign(turn);
        if (s.cirDir&&dir!==s.cirDir) {
          s.cirOpp=(s.cirOpp||0)+Math.abs(turn);
          if (s.cirOpp>=v.flipRad) {s.cirStacks=0;s.cirAcc=0;s.cirDir=dir;s.cirOpp=0;}
        } else {s.cirDir=dir;s.cirOpp=0;s.cirAcc=(s.cirAcc||0)+Math.abs(turn);s.cirTouch=now;}
        if (s.cirAcc>=TAU/(1+(mod.stackRate||0))) {s.cirAcc-=TAU/(1+(mod.stackRate||0));s.cirStacks=Math.min(Math.max(1,Math.round(v.maxStacks*(mod.stackCapMult||1))),(s.cirStacks||0)+1);}
      }
      if (now-(s.cirTouch||0)>v.resetMs) {s.cirStacks=0;s.cirAcc=0;}
      t.spin+=(s.cirStacks||0)*v.spin;
    }
    if (own.eyeOfTyphoon) {
      const v=V.eyeOfTyphoon,log=s.typhoonLog||(s.typhoonLog=[]);
      if (turn!==0) log.push({at:now,turn});
      while (log.length&&now-log[0].at>v.windowMs) log.shift();
      if (Math.abs(log.reduce((sum,x)=>sum+x.turn,0))>=TAU) {s.typhoonToken=(s.typhoonToken||0)+1;log.length=0;}
      t.flags.typhoonToken=s.typhoonToken||0;
    }
    if (own.orbitMove) {
      const v=V.orbitMove;
      s.orbRate=(s.orbRate||0)+(turn/dtS-(s.orbRate||0))*Math.min(1,dtS*4);
      if (Math.abs(s.orbRate)>=v.minTurnRad) {s.orbDir=Math.sign(s.orbRate);s.orbUntil=now+v.holdMs;}
      if (now<(s.orbUntil||0)) {if (s.orbDir>0) t.spin+=v.spin;else t.flags.ccwDmg=true;}
    }
  }
  if (own.snowballSword) {
    const hp=player.hp||0,shield=now<(player.shieldUntil||0)?player.shield||0:0;
    if (hp<(s.snowHp??hp)-.01||shield<(s.snowShield??shield)-.01) s.snowball=0;
    s.snowHp=hp;s.snowShield=shield;
    const k=1+(s.snowball||0);
    t.length*=k;t.width*=k;t.pairedSize*=k;
  }
  if (own.weaponThief&&now<(s.thiefUntil||0)) t.length*=V.weaponThief.length;
  if (own.gravityGod||own.mirrorGiant||own.bladeTempest||own.weaponThief||own.spinBoomerang||own.accelOverheat||own.igniteFlameWave||own.accelPhantomOrbit||own.accelShieldSpin||trackSpinSyn) {
    const rev=Math.floor((s.turnAcc||0)/TAU);
    t.flags.rev=rev;
    if (own.gravityGod) {
      if (s.gravRev===undefined) s.gravRev=rev;
      else if (rev>s.gravRev) {s.gravRev=rev;s.gravUntil=now+V.gravityGod.pullMs;}
    }
  }
  if (own.whipBlade) {
    const v=V.whipBlade;
    if (speed>20&&player.speed) {
      const d=Math.hypot(player.speed.x,player.speed.y)||1,h={x:player.speed.x/d,y:player.speed.y/d};
      if (!s.whipRef) s.whipRef=h;
      else if (s.whipRef.x*h.x+s.whipRef.y*h.y<=Math.cos(v.minDeg*Math.PI/180)) {s.whipUntil=now+v.durationMs;s.whipRef=h;}
      else {
        const k=Math.min(1,(now-(s.whipRefAt||now))/400),rx=s.whipRef.x+(h.x-s.whipRef.x)*k,ry=s.whipRef.y+(h.y-s.whipRef.y)*k,m=Math.hypot(rx,ry)||1;
        s.whipRef={x:rx/m,y:ry/m};
      }
      s.whipRefAt=now;
    }
    if (now<(s.whipUntil||0)) {t.length*=1+v.length;t.flags.whip=true;}
  }
  if (own.spiralDrill) {
    const v=V.spiralDrill;
    if (speed>20&&player.speed) {
      const d=Math.hypot(player.speed.x,player.speed.y)||1,h={x:player.speed.x/d,y:player.speed.y/d};
      if (!s.drillSince||!s.drillRef||s.drillRef.x*h.x+s.drillRef.y*h.y<v.maxTurnCos) {s.drillRef=h;s.drillSince=now;}
    } else s.drillSince=0;
    s.drilling=!!s.drillSince&&now-s.drillSince>=v.minStraightMs;
    if (s.drilling&&!whirl) t.flags.drill=true;
  }
  if (own.elasticHinge&&now<(s.hingeUntil||0)) t.spin+=V.elasticHinge.spin;
  if (own.antennaBlade) {
    if (now-(s.lastHitAt||0)>=V.antennaBlade.resetMs) s.antenna=0;
    t.length*=1+(s.antenna||0);
  }
  if (own.shotAbsorbBlade) t.length*=1+V.shotAbsorbBlade.length*(s.shotGrow||[]).filter(until=>until>now).length;
  if (own.legendarySword&&s.legendSword) t.length*=V.legendarySword.lengthScale;
  if (own.bladeCorridor) {
    const v=V.bladeCorridor,blades=Math.min(v.maxBlades,1+mod.extraBlades);
    t.spin+=blades*v.spinPerBlade;
    if (blades>=v.minBlades&&now%v.intervalMs<v.burstMs) t.length*=v.lengthScale;
  }
  if (own.accelSatellite&&now<(s.accelSatUntil||0)) t.spin+=V.accelSatellite.spin;
  if (own.windupClockBlade) {
    const v=V.windupClockBlade,phase=now%v.intervalMs;
    if (phase<v.fastMs) t.spin+=v.fastSpin;
    else if (phase<v.fastMs+v.slowMs) t.spin-=v.slowCut;
  }
  if (own.sonicSword) {
    const v=V.sonicSword;
    if ((s.turnAcc||0)-(s.sonicAt||0)>=v.turns*TAU) {s.sonicAt=s.turnAcc||0;s.sonicToken=(s.sonicToken||0)+1;}
    t.flags.sonicToken=s.sonicToken||0;
  }
  if (own.bloodSword&&s.bloodSwordLeft>0) {t.length*=1+V.bloodSword.length;t.flags.bloodSword=true;}
  s.augSpin=t.spin;
  return t;
}
// The turning part of the weapon update: the usual spin, or the augments that bend it.
function stepSword(player,mod,s,now,dt,whirl,iaidoPose) {
  const own=mod.own,before=player.sw_angle,dir=s.direction;
  let counts=true;
  if (own.allRoundSlash&&!whirl) {
    if (now>=(s.burstNextAt||0)) {s.burstUntil=now+V.allRoundSlash.durationMs;s.burstNextAt=now+V.allRoundSlash.intervalMs;}
  }
  if (iaidoPose||now<(s.until.iaido||0)) {
    // 발도를 준비하는 동안 검은 그 자리에 멈춘다.
    counts=false;
  } else if (own.refluxBlade&&s.reflux) {
    const r=s.reflux,step=Math.min(r.left,Math.PI*dt/(V.refluxBlade.rewindMs/1000));
    player.sw_angle=(before+(r.phase==='back'?1:-1)*dir*step)%TAU;
    r.left-=step;
    if (r.left<=1e-6) {if (r.phase==='back') {r.phase='fwd';r.left=Math.PI;} else s.reflux=null;}
    counts=false;
  } else if (own.spiralDrill&&s.drilling&&!whirl) {
    const heading=s.heading||s.facing||{x:0,y:-1};
    player.sw_angle=Math.atan2(-heading.x,-heading.y);
    player.sw_speed=0;
    counts=false;
  } else if (own.fixedGiantBlade&&!whirl&&now<(s.until.giant||0)) {
    const v=V.fixedGiantBlade,heading=s.heading||s.facing||{x:0,y:-1};
    const aim=Math.atan2(-heading.x,-heading.y),half=v.sweepDeg*Math.PI/360;
    player.sw_angle=wrapAngle(aim+Math.sin(now/1000*TAU*v.vibeHz)*half);
    player.sw_speed=0;
    counts=false;
  } else if (own.angleLockSpin&&!whirl) {
    const v=V.angleLockSpin,step=Math.abs(player.sw_speed)*dt,stRate=1+(mod.stackRate||0),stCap=mod.stackCapMult||1;
    if (!(player.speed&&Math.hypot(player.speed.x,player.speed.y)*30>=v.stillSpeed)) {
      s.storedSpin=Math.min(v.maxTurns*stCap*TAU,(s.storedSpin||0)+step*stRate);
      player.sw_speed=0;
      counts=false;
    } else {
      const extra=Math.min(s.storedSpin||0,step*(v.burstSpeed-1));
      s.storedSpin=(s.storedSpin||0)-extra;
      if (step>0) player.sw_speed*=1+extra/step;
      player.sw_angle=(before-player.sw_speed*dt)%TAU;
    }
  } else if (own.allRoundSlash&&!whirl&&!own.focusArc&&!own.pendulumArc&&now<(s.burstUntil||0)) {
    const minBurst=TAU/(V.allRoundSlash.durationMs/1000);
    player.sw_speed=dir*Math.max(Math.abs(player.sw_speed),minBurst);
    player.sw_angle=(before-player.sw_speed*dt)%TAU;
  } else if ((own.focusArc||own.pendulumArc)&&!whirl) {
    const v=own.pendulumArc?V.pendulumArc:V.focusArc,half=v.arcDeg*Math.PI/360,heading=s.heading||s.facing||{x:0,y:-1},aim=Math.atan2(-heading.x,-heading.y);
    if (s.arcCenter===undefined) s.arcCenter=aim;
    s.arcCenter+=wrapAngle(aim-s.arcCenter)*Math.min(1,dt*10);
    s.arcPhase=((s.arcPhase||0)+Math.abs(player.sw_speed)*v.speed*dt)%TAU;
    const unit=s.arcPhase<Math.PI?-1+s.arcPhase/Math.PI*2:1-(s.arcPhase-Math.PI)/Math.PI*2;
    player.sw_angle=wrapAngle(s.arcCenter+dir*unit*half);
    s.edge=!!own.focusArc&&1-Math.abs(unit)<=V.focusArc.edgeDeg*Math.PI/180/half;
    player.sw_speed=dt>0?-wrapAngle(player.sw_angle-before)/dt:0;
  } else if (own.chainsawMode&&!whirl) {
    const v=V.chainsawMode,half=v.arcDeg*Math.PI/360,heading=s.heading||s.facing||{x:0,y:-1},aim=Math.atan2(-heading.x,-heading.y);
    if (s.sawCenter===undefined) s.sawCenter=aim;
    s.sawCenter+=wrapAngle(aim-s.sawCenter)*Math.min(1,dt*10);
    player.sw_angle=wrapAngle(s.sawCenter+Math.sin(now/1000*TAU*v.vibeHz)*half);
    player.sw_speed=dt>0?-wrapAngle(player.sw_angle-before)/dt:0;
  } else if (own.metronomeBlade&&!whirl) {
    const v=V.metronomeBlade,spinRatio=Math.max(0.25,Math.abs(player.sw_speed)/(PLAYER_BASE.swSpeedDeg*Math.PI/180)),stepMs=Math.max(80,v.stepMs/spinRatio);
    if (s.metroTarget===undefined) {s.metroTarget=before;s.metroAt=now+stepMs;}
    if (now>=s.metroAt) {s.metroTarget=wrapAngle(s.metroTarget-dir*v.stepDeg*Math.PI/180);s.metroAt=Math.max(now,s.metroAt+stepMs);}
    const gap=wrapAngle(s.metroTarget-before),step=Math.sign(gap)*Math.min(Math.abs(gap),Math.PI*dt/.09);
    player.sw_angle=wrapAngle(before+step);
    player.sw_speed=dt>0?-step/dt:0;
  } else player.sw_angle=(before-player.sw_speed*dt)%TAU;
  if (counts) {
    const moved=Math.abs(wrapAngle(player.sw_angle-before));
    s.turnAcc=(s.turnAcc||0)+moved;
    if (s.bloodSwordLeft>0) s.bloodSwordLeft-=moved;
    if (own.halfSwing) {s.halfAcc=(s.halfAcc||0)+moved;while (s.halfAcc>=Math.PI) {s.halfAcc-=Math.PI;s.halfToken=(s.halfToken||0)+1;}}
    if (s.launchLeft>0) s.launchLeft-=moved;
  }
}
function nearOwnWall(player,at,range) {
  for (const w of liveWalls()||[]) {
    if (player.id!=null&&w.owner!=null&&String(w.owner)!==String(player.id)) continue;
    const len=w.length||0,ux=Math.cos(w.angle||0),uy=Math.sin(w.angle||0);
    const k=Math.max(0,Math.min(len,(at.x-w.x)*ux+(at.y-w.y)*uy));
    if (Math.hypot(at.x-(w.x+ux*k),at.y-(w.y+uy*k))<=range+(w.width||0)/2) return true;
  }
  return false;
}
const reverseTurns=(mod,s)=>mod.own.merryGoRound?(s&&s.reverseTurns)||V.merryGoRound.turns:mod.own.xQ01?V.xQ01.turns:1;
function highwayReach(player) {
  const f=(player.skills&&player.skills.facing)||{x:0,y:-1},len=Math.hypot(f.x,f.y)||1;
  return dashReach(player.pos.x,player.pos.y,f.x/len,f.y/len,player.mode,V.highwayDash.maxDistance,player.r||25);
}
const blinkDef=()=>SPELLS.find(s=>s.id==='blink');
const slamDef=()=>SKILL_DEFS.find(s=>s.id==='slam');
function accelSpin(mod,s,now) {
  const own=mod.own,end=s.until.accel||0;
  const scale=(own.whirlwindSaw?V.whirlwindSaw.spinScale:skillDef('accel').spinScale)+(own.mainspring?(s.springActive||0)*V.mainspring.spin:0);
  if (now<end) return scale;
  if (own.spinInertia&&end>0&&now-end<V.spinInertia.decayMs) return 1+(scale-1)*(1-(now-end)/V.spinInertia.decayMs);
  return 1;
}
function reverseSpinMs(player,now) {
  const s=player.skills,mod=modifiers(player.augments);
  const bloodlust=(s.bloodlust||[]).filter(t=>t>now).length;
  const bookSpin=((s.book&&s.book.buffs)||[]).reduce((m,b)=>b.until>now&&b.spin?Math.max(m,b.spin):m,1)*((s.book&&s.book.danceUntil)>now?V.endlessDance.spin:1);
  const spinOver=mod.synergy&&mod.synergy.spinManiac>=9&&now<(s.synSpinOverdriveUntil||0)?2.0:1;
  const chronoSpin=mod.synergy&&mod.synergy.chronomancer>=9&&now<(s.synChronoUntil||0)?1.3:1;
  const rate=spinModifier(player,mod,now)*spinOver*chronoSpin*(1+(s.augSpin||0))*(1+(s.topCharge||0)*V.top.bonus)*(1+V.bloodlust.spin*bloodlust)*bookSpin*accelSpin(mod,s,now);
  // 회전목마 keeps its fixed run time; spin bonuses add turns instead of shortening it.
  if (mod.own.merryGoRound) return Math.max(60,Math.round(V.merryGoRound.durationMs/V.merryGoRound.turns/Math.max(1,rate)));
  return Math.max(60,Math.round(Q_SPIN_MS/Math.max(mod.own.heavySwing?.05:1,rate)));
}
function cooldownOf(player,id) {
  if (player.noCooldown) return 0;
  const mod=modifiers(player.augments);
  const perSkill=id==='reverse'?mod.reverseCooldown:id==='thrust'?mod.thrustCooldown:id==='giant'?mod.giantCooldown:id==='accel'?mod.accelCooldown:id==='boomerang'?mod.boomerangCooldown:id==='dash'?mod.dashCooldown:id==='twinBlade'?mod.twinBladeCooldown:id==='turret'?mod.turretCooldown:id==='slam'?mod.slamCooldown:id==='parryStance'?mod.parryStanceCooldown:1;
  const specialistCut=mod.originSpecialistSkill===id&&V.originSpecialist?V.originSpecialist.cooldownCut:0;
  return (skillDef(id).cooldown*mod.hasteCooldown*perSkill-(id==='giant'?mod.giantCooldownCut:0))*(1-specialistCut);
}
function durationOf(player,id,now) {
  const mod=modifiers(player.augments),ts=mod.own.timeSplitter?V.timeSplitter.durationScale:1;
  if (id==='reverse') return mod.own.merryGoRound?V.merryGoRound.durationMs:reverseSpinMs(player,now)*reverseTurns(mod);
  if (id==='blink'&&mod.own.highwayDash) return Math.max(blinkDef().duration,Math.round(highwayReach(player)/V.highwayDash.speed*1000));
  if (id==='giant') return Math.round(mod.giantDuration*ts);
  if (id==='accel') return Math.round((mod.own.whirlwindSaw?V.whirlwindSaw.durationMs:skillDef(id).duration-(mod.own.tempest?V.tempest.durationCutMs:0))*ts);
  if (id==='twinBlade') return Math.round((Math.max(skillDef(id).duration,mod.own.bladeDanceCycle?V.bladeDanceCycle.durationMs:0)+(mod.own.myriadBladeDance?(V.myriadBladeDance.durationAddMs||0):0))*ts);
  if (id==='turret') return Math.round((skillDef(id).duration+(mod.turretTwin?V.turretTwin.durationMs:0)+(mod.own.turretGate?V.turretGate.durationMs:0))*ts*(mod.own.turretRebellion?V.turretRebellion.durationScale:1));
  if (id==='boomerang') return boomerangMs(mod);
  return skillDef(id).duration;
}
function recharge(player,now) {
  const s=player.skills,max=modifiers(player.augments).thrustCharges,cooldown=cooldownOf(player,'thrust');
  if (player.noCooldown || cooldown<=0) {s.charges=max;s.cooldowns.thrust=0;return;}
  if (s.charges<max && now>=(s.cooldowns.thrust || 0)) {
    const count=1+Math.floor((now-(s.cooldowns.thrust || 0))/cooldown);
    s.charges=Math.min(max,s.charges+count);
    if(s.charges<max)s.cooldowns.thrust+=count*cooldown;
  }
}
function dashCharges(player,now) {
  const s=player.skills,cooldown=cooldownOf(player,'dash'),max=V.dashCharge.charges;
  const c=s.dashStock||(s.dashStock={left:max,next:0});
  if (c.left<max && now>=c.next) {
    const count=1+Math.floor((now-c.next)/cooldown);
    c.left=Math.min(max,c.left+count);c.next+=count*cooldown;
  }
  return c;
}
function blinkCharges(player,now,cooldown) {
  const s=player.skills,max=V.blinkCharge.charges;
  const c=s.blinkStock||(s.blinkStock={left:max,next:0});
  if (c.left<max && now>=c.next) {
    const count=1+Math.floor((now-c.next)/cooldown);
    c.left=Math.min(max,c.left+count);c.next+=count*cooldown;
  }
  return c;
}
// 처형: each thrust kill cuts the remaining thrust cooldown by refundPct, compounding per kill.
export function executeRefund(player,kills,now) {
  const s=player.skills,mod=modifiers(player.augments);
  if (!s || !mod.execute || !kills || s.charges>=mod.thrustCharges) return;
  s.cooldowns.thrust=now+Math.max(0,(s.cooldowns.thrust||now)-now)*Math.pow(1-V.execute.refundPct,kills);
  recharge(player,now);
}
// 연쇄: each hit trims the spin-up cooldown, within its 80% budget.
export function chainRefund(player,hits,now) {
  const s=player.skills,mod=modifiers(player.augments);
  if (!s || !mod.chain || !hits) return;
  const cut=Math.min(hits*V.chain.hitMs,s.chainBudget||0);
  if (cut<=0) return;
  s.chainBudget-=cut;s.cooldowns.accel=Math.max(now,(s.cooldowns.accel||0)-cut);
}
function spawnClone(player,at,now) {
  const s=player.skills;
  s.cloneSeq=(s.cloneSeq+1)%1000;
  const faceLeft=(player.speed&&Math.abs(player.speed.x)>0.5)?player.speed.x<0:((s.facing&&s.facing.x)||0)<-0.1;
  s.clones.push({id:s.cloneSeq,x:at.x,y:at.y,angle:player.sw_angle,born:now,until:now+CLONE_MS,faceLeft,direction:s.direction});
  if (s.clones.length>3) s.clones.shift();
}
// The blade angle whose blade points along a world direction.
const angleFacing=dir=>Math.atan2(-dir.x,-dir.y);
function castSpell(player,spell,now) {
  if (spell.id==='blink'&&moveLocked(player)) return false;
  const s=player.skills,mod=modifiers(player.augments);
  const back=spell.id==='blink'&&mod.own.blinkReturn&&s.blinkReturn;
  if (back) {
    s.blinkReturn=null;
    if (now<back.until&&!(player.stationary||moveLocked(player))) {
      player.pos.x=back.x;player.pos.y=back.y;
      if (player.bound) player.bound();
      return true;
    }
  }
  // Expansion spells run through the shared skill book.
  if (specFor(spell.id)) return castBook(player,spell.id,now);
  if (!player.noCooldown && now<(s.spellCooldowns[spell.id]||0)) return false;
  const specialistCut=mod.originSpecialistSkill===spell.id&&V.originSpecialist?V.originSpecialist.cooldownCut:0;
  const spellCd=spell.cooldown*(spell.id==='blink'?mod.blinkCooldown*(mod.own.comboHealBlink&&now<(s.spellUntil.heal||0)?(1-V.comboHealBlink.blinkCdCut):1)*(mod.own.comboGhostBlink&&now<(s.spellUntil.ghost||0)?(1-V.comboGhostBlink.blinkCdCut):1):spell.id==='ghost'?mod.ghostCooldown:spell.id==='ignite'?mod.igniteCooldown:spell.id==='exhaust'?mod.exhaustCooldown:spell.id==='heal'?mod.healCooldown:1)*mod.spellCooldown*(1-specialistCut);
  const spellDur=spell.id==='blink'
    ?(mod.own.highwayDash?Math.max(spell.duration,Math.round(highwayReach(player)/V.highwayDash.speed*1000)):spell.duration)
    :spell.duration+(spell.id==='ignite'&&mod.own.burningWeakness?Math.round(spell.duration*V.burningWeakness.durationBonus):0)+(spell.id==='ghost'&&mod.own.ghostBreath?V.ghostBreath.extraMs:0)+(spell.id==='heal'&&mod.own.healDurationExtend?V.healDurationExtend.extraMs:0);
  if (spell.id==='blink'&&mod.own.blinkCharge&&!player.noCooldown) {
    const c=blinkCharges(player,now,spellCd);
    if (c.left<=0) return false;
    if (c.left===V.blinkCharge.charges) c.next=now+spellDur+spellCd;
    c.left--;s.spellCooldowns.blink=c.left>0?0:c.next;
  } else s.spellCooldowns[spell.id]=player.noCooldown?0:now+spellDur+spellCd;
  s.spellUntil[spell.id]=now+spellDur;
  if (spell.id==='exhaust'&&mod.own.exhaustSiphonSpeed) s.exhaustSiphonUntil=now+V.exhaustSiphonSpeed.durationMs;
  if (spell.id==='exhaust'&&mod.own.exhaustCurseDomain) s.exhaustDomainUntil=now+V.exhaustCurseDomain.durationMs;
  castClassic(player,spell.id,now,{x:player.pos.x,y:player.pos.y});
  if (spell.id==='blink') {
    if (mod.own.comboBladeVeilBlink) s.veilBlinkUntil=now+V.comboBladeVeilBlink.shieldMs;
    const from={x:player.pos.x,y:player.pos.y};
    const blinkDur=mod.own.highwayDash?Math.max(spell.duration,Math.round(highwayReach(player)/V.highwayDash.speed*1000)):spell.duration;
    const ghostBlink=mod.own.comboGhostBlink&&now<(s.spellUntil.ghost||0);
    const dist=(mod.own.highwayDash?highwayReach(player):spell.distance*mod.momentum)*(ghostBlink?1+V.comboGhostBlink.distance:1);
    if (mod.own.comboGhostBlink) {const b=bookState(s);b.phaseUntil=Math.max(b.phaseUntil||0,now+V.comboGhostBlink.phaseMs);}
    const to={x:from.x+s.facing.x*dist,y:from.y+s.facing.y*dist};
    s.spellUntil.blink=now+blinkDur;
    s.castAt.blink=now;
    s.dashInvulnerableUntil=Math.max(s.dashInvulnerableUntil||0,now+mod.dashInvulnerable);
    if (mod.pursuitDash) {s.pursuitUntil=now+V.pursuitDash.durationMs;s.pursuitMove=V.pursuitDash.movement;}
    if (mod.own.dashSquad) {
      s.dash=null;
    } else {
      s.dash={from,dir:{...s.facing},dist,done:0,angle:angleFacing(s.facing),dur:blinkDur};
    }
    s.lastBlink={from,to,at:now};
    if (mod.own.blinkReturn) s.blinkReturn={x:from.x,y:from.y,until:now+V.blinkReturn.windowMs};
    if (mod.blinkStrike) s.bursts.push({kind:'blinkStrike',x:to.x,y:to.y});
    if (mod.mirror || mod.mirrorDash) spawnClone(player,from,now);
  }
  return true;
}
// Returns the skill or spell id that was cast (so the caller can draw it or
// run network work such as the heal), or false when nothing was cast.
export function activate(player,code,now,passiveReverse=false) {
  const id=activateSkill(player,code,now,passiveReverse);
  if (!id||player.stationary) return id;
  player.skills.bodyCast={id,at:now};
  const own=modifiers(player.augments).own;
  if (own.shadowCloneBlade&&!spellFor(player,code)) {
    const v=V.shadowCloneBlade,list=player.skills.shadows=(player.skills.shadows||[]).filter(g=>g.until>now);
    if (list.length>=v.max) list.shift();
    const slot=Array.from({length:v.max},(_,i)=>i).find(i=>!list.some(g=>g.slot===i));
    list.push({slot,x:player.pos.x,y:player.pos.y,angle:player.sw_angle,born:now,until:now+v.durationMs});
  }
  if (own.cloneMastery&&MOVERS.includes(id)) {
    const v=V.cloneMastery;
    player.skills.masters=Array.from({length:v.count},(_,i)=>{
      const a=i*TAU/v.count;
      return {slot:i,x:player.pos.x+Math.cos(a)*v.offset,y:player.pos.y+Math.sin(a)*v.offset,angle:a,born:now,until:now+v.durationMs};
    });
  }
  return id;
}
const maxTurrets=mod=>1+(mod.turretTwin?Math.max(1,(V.turretTwin.turrets||2)-1):0)+(mod.own.turretLegion?Math.max(1,(V.turretLegion.max||4)-1):mod.own.endlessTurret?Math.max(1,(V.endlessTurret.max||2)-1):0)+(mod.own.turretGate?V.turretGate.max-1:0);
function castTurretCommand(t,player,code,now){
  t.copy.augments=player.augments;
  t.copy.pos.x=t.x;t.copy.pos.y=t.y;
  t.copy.skills.facing={...player.skills.facing};
  const prevNoCd=t.copy.noCooldown;
  t.copy.noCooldown=true;
  activateSkill(t.copy,code,now);
  t.copy.noCooldown=prevNoCd;
}

function activateSkill(player,code,now,passiveReverse=false) {
  const s=player.skills;
  if (!s || player.hp<=0 || player.augmentPaused || now<(s.until.crossScar||0) || now<(s.sleepUntil||0)) return false;
  const spell=spellFor(player,code);
  if (spell) return castSpell(player,spell,now)?spell.id:false;
  const skill=skillFor(player,code),mod=modifiers(player.augments);
  if (!skill) return false;
  if (mod.own.singleFocus&&(player.focusedSkill||lostSkillOf(player.augments,player.loadout))===skill.id) return false;
  if (disarmedSkillOf(player.augments,player.loadout)===skill.id) return false;
  const id=skill.id,at={x:player.pos.x,y:player.pos.y};
  // 받아치기 goes off by itself when a hit lands; the server starts it.
  if (id==='parryStance') return false;
  if (id==='turret'&&mod.own.throwTurret) {
    const lim=worldLimit(player.mode)-40,d=V.throwTurret.dist,f=s.facing;
    at.x=Math.max(-lim,Math.min(lim,at.x+f.x*d));at.y=Math.max(-lim,Math.min(lim,at.y+f.y*d));
  }
  if (swordBusy(player,id,now)) return false;
  if (id==='reverse'&&now<(s.until.reverse||0)) return false;
  if (id==='slam'&&s.slamChargeAt&&now<s.slamChargeAt) return false;
  if (specFor(id)){
    if(!castBook(player,id,now))return false;
    if(mod.own.quickStart)s.launchLeft=TAU;
    if(mod.own.turretCommand)for(const t of s.turrets)if(t.until>now)castTurretCommand(t,player,code,now);
    return id;
  }
  recharge(player,now);
  const dashStock=id==='dash'&&mod.own.dashCharge&&!player.noCooldown?dashCharges(player,now):null;
  if (dashStock) s.cooldowns.dash=dashStock.left>0?0:dashStock.next;
  let lastCharge=false,turretRoom=false;
  // X-R02: pressing the turret key while one stands calls it back.
  if (id==='turret' && (now<(s.cooldowns.turret||0) || player.noCooldown)) {
    if (leapToTurret(player,now)) return 'turretLeap';
    if (recallTurret(player,now)) return 'turretRecall';
    if (detonateTurret(player,now)) return 'turretBlast';
    if (!player.noCooldown) return false;
  }
  const dur=durationOf(player,id,now);
  if (id==='thrust') {
    if(!s.charges || now<(s.until.thrust || 0))return false;
    if(s.charges===mod.thrustCharges)s.cooldowns.thrust=now+dur+cooldownOf(player,'thrust');
    s.charges--;
    lastCharge=mod.thrustCharges>1&&s.charges===0;
    s.thrustAngle=player.sw_angle;s.thrustToken=(s.thrustToken||0)+1;
  } else if (!passiveReverse) {
    if(!player.noCooldown && now<(s.cooldowns[id] || 0))return false;
    // Turrets wait the normal cooldown until the cap is reached; the last one starts
    // duration + cooldown, and all waiting turrets begin their duration together.
    const endless=mod.own.endlessTurret||mod.own.turretLegion;
    turretRoom=id==='turret'&&(s.turrets||[]).filter(t=>t.until>now).length+1<maxTurrets(mod);
    const lead=id==='turret'?(endless?0:dur):dur;
    s.cooldowns[id]=player.noCooldown?0:turretRoom?now+cooldownOf(player,id):now+lead+cooldownOf(player,id);
    if (dashStock) {
      if (dashStock.left===V.dashCharge.charges) dashStock.next=now+dur+cooldownOf(player,'dash');
      dashStock.left--;s.cooldowns.dash=dashStock.left>0?0:dashStock.next;lastCharge=dashStock.left===0;
    }
  }
  // 연쇄: hits can shave at most 80% off what is left once the spin ends.
  if (id==='accel') s.chainBudget=V.chain.budget*Math.max(0,cooldownOf(player,'accel'));
  if (id==='thrust' && mod.pursuit) {s.pursuitUntil=now+V.pursuit.durationMs;s.pursuitMove=V.pursuit.movement;}
  if (id==='dash' && mod.pursuitDash) {s.pursuitUntil=now+V.pursuitDash.durationMs;s.pursuitMove=V.pursuitDash.movement;}
  // 갈고리 발걸음: the dash turns toward the nearest enemy in front.
  if (id==='dash') aimNearest(player,skillDef('dash').aimRange);
  if (id==='reverse') {s.reverseDur=reverseSpinMs(player,now);s.reverseFrom=player.sw_angle;s.reverseTurns=mod.own.merryGoRound?Math.max(V.merryGoRound.turns,Math.round(V.merryGoRound.durationMs/s.reverseDur)):reverseTurns(mod);}
  if (id==='boomerang') {
    let wild=mod.own.wildBoomerang?['gold','giant','dud'][Math.floor(Math.random()*3)]:null;
    if (wild==='dud'&&Math.random()<(mod.luck||0)) wild=Math.random()<0.5?'gold':'giant';
    s.boomWild=wild;
  }
  if (id==='turret') {s.turretSeq=(s.turretSeq+1)%1000;s.lastTurretId=`turret-${s.turretSeq}`;}
  castClassic(player,id,now,at,lastCharge,passiveReverse);
  s.castAt[id]=now;
  s.until[id]=id==='turret'&&turretRoom&&!(mod.own.endlessTurret||mod.own.turretLegion)?0:now+durationOf(player,id,now);
  if (id==='accel'&&mod.own.comboAccelTwin) s.until.twinBlade=Math.max(s.until.twinBlade||0,now)+((s.until.twinBlade||0)>now?V.comboAccelTwin.extendMs:V.comboAccelTwin.twinDurationMs);
  if (id==='accel'&&mod.own.mainspring) {
    s.springActive=s.springStacks||0;s.springStacks=0;s.springTurn=s.turnAcc||0;
  }
  if (id==='accel') {
    const burst=s.bursts[s.bursts.length-1];
    if (burst&&burst.kind==='cast'&&burst.id==='accel') burst.dur=s.until.accel-now;
  }
  if (id==='twinBlade') {s.frenzyBonus=0;s.twinToken=(s.twinToken||0)+1;}
  if (id==='reverse') {s.direction*=-1;s.reverseToken++;}
  if (id==='boomerang'&&s.book&&s.book.boomerangCarry>0&&!player.noCooldown) {
    const use=Math.min(s.book.boomerangCarry,s.cooldowns.boomerang-now);
    s.cooldowns.boomerang-=use;s.book.boomerangCarry-=use;
  }
  if (id==='dash') s.dashInvulnerableUntil=now+mod.dashInvulnerable;
  // 태풍: the whole spin-up is invulnerable.
  if (id==='accel' && mod.own.tempest) s.dashInvulnerableUntil=Math.max(s.dashInvulnerableUntil||0,s.until.accel);
  if (id==='sawThrow'&&mod.own.sawSkate) {s.skate={dir:{...s.facing},start:now,done:0};s.dashInvulnerableUntil=Math.max(s.dashInvulnerableUntil||0,now+V.sawSkate.durationMs);}
  if (id==='dash') s.dash={from:{x:player.pos.x,y:player.pos.y},dir:{...s.facing},dist:mod.own.highwayDash?highwayReach(player):skill.distance*mod.momentum,done:0,angle:angleFacing(s.facing),dur:s.until.dash-now};
  if (id==='turret') {
    const copy={pos:{...at},r:player.r,hp:player.hp,hpmax:player.hpmax,lv:player.lv,augments:player.augments,loadout:player.loadout,spells:player.spells,focusedSkill:player.focusedSkill,
      sw_angle:player.sw_angle,speed:{x:0,y:0},skills:createSkills(),stationary:true,noCooldown:!!player.noCooldown};
    copy.skills.direction=s.direction;copy.skills.giantEvoBase=s.giantEvoBase;
    // 분신 지휘: ongoing weapon buffs also apply when a turret is placed mid-cast.
    if (mod.own.turretCommand) for (const buff of ['giant','accel','twinBlade','reverse']) {
      copy.skills.until[buff]=s.until[buff];copy.skills.castAt[buff]=s.castAt[buff];
    }
    const endless=mod.own.endlessTurret||mod.own.turretLegion,stay=3600000,waiting=turretRoom&&!endless;
    const durMs=endless?stay:s.until.turret-now;
    if (!waiting&&!endless) for (const u of s.turrets) if (u.waiting&&u.until>now) {u.until=now+durMs;u.duration=durMs;u.waiting=false;}
    s.turrets.push({id:s.turretSeq,x:at.x,y:at.y,born:now,duration:waiting?0:durMs,until:waiting?Infinity:now+durMs,waiting,copy});
    while (s.turrets.length>maxTurrets(mod)) s.turrets.shift();
  }
  if (id==='boomerang') {
    const distCap=mod.own.boomerangTether?1100:650;
    const dist=Math.min(distCap,skill.distance*mod.longThrow*(mod.own.boomerangTether?(V.boomerangTether.rangeScale||2):1));
    s.boomerang={start:now,from:at,apex:{x:at.x+s.facing.x*dist,y:at.y+s.facing.y*dist},angle:player.sw_angle,turn:s.boomTurn=((s.boomTurn||0)+1)%100000,wild:s.boomWild};
    if (s.boomWild==='dud'&&!player.noCooldown) {
      const left=(s.cooldowns.boomerang||0)-now;
      if (left>0) s.cooldowns.boomerang=now+left*(1-V.wildBoomerang.dudRefund);
    }
  }
  if (id==='slam') {
    const leap=mod.own.leapSlam&&!mod.own.chargedSlam;
    if (mod.own.chargedSlam) {
      const v=V.chargedSlam;
      s.slamChargeAt=now+v.chargeMs;
      s.pursuitUntil=Math.max(s.pursuitUntil,now+v.chargeMs);s.pursuitMove=v.movement;
    } else if (leap) {
      startDash(player,V.leapSlam.dist,V.leapSlam.ms,now);
      s.slamChargeAt=now+V.leapSlam.ms;s.slamLeap=true;
    } else s.bursts.push({kind:'slam',...at});
    if (mod.aftershock&&!mod.own.chargedSlam&&!leap) {
      s.aftershocks.push({at:now+V.aftershock.firstMs,...at},{at:now+V.aftershock.secondMs,...at});
      s.aftershocks.sort((a,b)=>a.at-b.at);
    }
  }
  // 분신 지휘: the turret copies the caster's skills, excluding recursive summons.
  if (id!=='turret' && mod.own.turretCommand) for (const t of s.turrets) {
    if (t.until<=now) continue;
    castTurretCommand(t,player,code,now);
  }
  if (mod.own.quickStart) s.launchLeft=TAU;
  return id;
}
export function addKills(player,count,now) {
  const s=player.skills,mod=modifiers(player.augments);
  if (!s || !count) return;
  for (const t of s.turrets) if (t.until>now) addKills(t.copy,count,now);
  // Frenzy: kills while the twin blade is out keep it out longer.
  if (mod.frenzy && now<(s.until.twinBlade||0)) {s.until.twinBlade+=V.frenzy.extendMs*count;if(s.cooldowns.twinBlade)s.cooldowns.twinBlade+=V.frenzy.extendMs*count;}
  if (mod.own.growingTwinBlades&&now<(s.until.twinBlade||0)) {
    const v=V.growingTwinBlades,cap=Math.max(1,Math.round(v.max*(mod.stackCapMult||1))),g=Math.max(1,Math.round(count*(1+(mod.stackRate||0))));
    s.growTwin=(s.growTwin||[]).filter(until=>until>now).concat(Array(Math.min(g,cap)).fill(now+v.durationMs)).slice(-cap);
  }
  if (mod.own.snowballSword) s.snowball=Math.min(V.snowballSword.max*(mod.stackCapMult||1),(s.snowball||0)+V.snowballSword.length*count*(1+(mod.stackRate||0)));
  if (mod.own.bladeExtend) {
    const v=V.bladeExtend,cap=Math.max(1,Math.round(v.max*(mod.stackCapMult||1))),g=Math.max(1,Math.round(count*(1+(mod.stackRate||0))));
    s.bladeExtend=(s.bladeExtend||[]).filter(until=>until>now).concat(Array(Math.min(g,cap)).fill(now+v.durationMs)).slice(-cap);
  }
  if (mod.own.endlessHunt) {
    const v=V.endlessHunt,ext=s.huntExt||(s.huntExt={});
    for (const id of ['giant','accel','twinBlade','turret']) {
      if (!((s.until[id]||0)>now)) continue;
      const cur=ext[id]&&ext[id].castAt===s.castAt[id]?ext[id]:(ext[id]={castAt:s.castAt[id],ms:0});
      const add=Math.min(v.extendMs*count,v.maxMs-cur.ms);
      if (add<=0) continue;
      cur.ms+=add;s.until[id]+=add;
      if (s.cooldowns[id]) s.cooldowns[id]+=add;
      // The standing turret from that cast lasts longer too.
      if (id==='turret') for (const t of s.turrets||[]) if (!t.waiting&&t.until>now&&t.until<3600000+now) {t.until+=add;t.duration+=add;}
    }
  }
  if (!mod.bloodlust) return;
  // Every kill while the streak lasts refreshes all stacks.
  const bCap=Math.max(1,Math.round(V.bloodlust.max*(mod.stackCapMult||1))),bGain=Math.max(1,Math.round(count*(1+(mod.stackRate||0))));
  const stacks=Math.min(bCap,s.bloodlust.filter(t=>t>now).length+bGain);
  s.bloodlust=mod.own.uncooledBlood?Array.from({length:stacks},(_,i)=>now+V.bloodlust.durationMs+i*V.uncooledBlood.decayMs):Array(stacks).fill(now+V.bloodlust.durationMs);
}
export function addBloodiedBladeKills(player,count,now) {
  if (!count||!modifiers(player.augments).own.bloodiedBlade) return;
  const s=player.skills,v=V.bloodiedBlade;
  const stacks=(s.bloodiedBlade||[]).filter(until=>until>now);
  s.bloodiedBlade=stacks.concat(Array(Math.min(count,v.maxStacks)).fill(now+v.durationMs)).slice(-v.maxStacks);
}
export function noteBossKill(player) {
  if (!player||!player.skills) return;
  const mod=modifiers(player.augments);
  player.skills.honeBossKills=(player.skills.honeBossKills||0)+(1+(mod.stackRate||0));
}
// The extra swords that augments move off the shared ring: four fixed ones, one circling
// the nearest enemy, one flying out and back, the counter-spinning half. The rest are pushed to `around`.
function satelliteSwords(player,mod,s,now,dt,around,twinRev) {
  const own=mod.own,free=[],count=mod.extraBlades-(own.suicideSatellite&&now<(s.satDownUntil||0)?1:0)-(own.satelliteThrow&&now<(s.satThrowUntil||0)?1:0);
  // Counter-spin (가위질, 가속 위성, 엇박 쌍검): the ring reads main, the 엇박 쌍검 blade, then the satellites,
  // and every other blade in that order turns the other way, so no blade is special.
  const lead=twinRev?1:0,counter=own.scissorCut||own.accelSatellite||twinRev;
  const ringStorms=own.fixedSatellite||own.shurikenForm?0:Math.max(0,count);
  s.counterN=counter?lead+Math.floor((ringStorms+1-lead)/2):0;
  if (s.counterN) s.counterAngle=((s.counterAngle??player.sw_angle+Math.PI/s.counterN)+player.sw_speed*dt)%TAU;
  if (!(count>0)) return free;
  const h=player.sw_h;
  let flying=null,chased=null;
  if (own.boomerangSatellite) {
    const v=V.boomerangSatellite;
    if (s.boomSat&&now>=s.boomSat.start+v.flightMs) s.boomSat=null;
    if (!s.boomSat&&now>=(s.boomSatAt||0)) {
      const t=nearestEnemy(player,v.range);
      if (t) {
        const dx=t.x-player.pos.x,dy=t.y-player.pos.y,d=Math.hypot(dx,dy)||1;
        s.boomSatAt=now+v.intervalMs;s.boomSatToken=((s.boomSatToken||0)+1)%100000;
        s.boomSat={start:now,from:{x:player.pos.x,y:player.pos.y},apex:{x:t.x+dx/d*40,y:t.y+dy/d*40},angle:player.sw_angle,token:s.boomSatToken};
      }
    }
    flying=s.boomSat;
  }
  if (own.chaseSatellite) {
    const v=V.chaseSatellite,range=v.range*BASE_SWORD_H;
    if (!s.chase||now>=s.chase.nextAt||!enemyById(s.chase.id)) {
      const t=nearestEnemy(player,range);
      s.chase={id:t?t.id:null,nextAt:now+v.retargetMs};
    }
    chased=s.chase.id?enemyById(s.chase.id):null;
    if (chased) s.chaseAngle=((s.chaseAngle??player.sw_angle+Math.PI)-player.sw_speed*dt)%TAU;
  }
  if (own.shurikenForm) s.shuriAngle=((s.shuriAngle||0)-s.direction*V.shurikenForm.selfSpin*dt)%TAU;
  let merged=false;
  if (own.swordChorus&&count>=V.swordChorus.minExtra) {
    const v=V.swordChorus;
    if (now>=(s.chorusAt||0)) {s.chorusStart=now;s.chorusAt=now+v.intervalMs;}
    merged=now-(s.chorusStart??-1e9)<v.durationMs;
    if (merged) {
      s.chorusAngle=((s.chorusAngle??player.sw_angle)-s.direction*TAU/(v.durationMs/1000)*dt)%TAU;
      const ch=player.sw_h*v.lengthScale;
      free.push({blade:'sk-chorus-0',sw_angle:s.chorusAngle,sw_r:bladeOrbit(ch),sw_w:player.sw_w*2,sw_h:ch,power:v.power});
    } else s.chorusAngle=undefined;
  }
  if (merged) return free;
  for (let i=0;i<count;i++) {
    const b={blade:`storm-${i}`,sw_r:player.sw_r,sw_w:player.sw_w*(own.spaceDefense?V.spaceDefense.widthScale:1),sw_h:h,power:1};
    if (flying&&i===count-1) {
      const v=V.boomerangSatellite,t=(now-flying.start)/v.flightMs,k=Math.sin(Math.PI*Math.max(0,Math.min(1,t))),base=t<.5?flying.from:player.pos;
      flying.angle=(flying.angle-14*s.direction*dt)%TAU;
      free.push({blade:'sk-boomSat-0',x:base.x+(flying.apex.x-base.x)*k,y:base.y+(flying.apex.y-base.y)*k,sw_angle:flying.angle,sw_r:-(player.r||25),sw_w:player.sw_w,sw_h:player.sw_h,power:v.power,turn:flying.token});
    } else if (chased&&i===0) {
      free.push({...b,x:chased.x,y:chased.y,sw_angle:s.chaseAngle,sw_r:bladeOrbit(h)});
    } else if (own.fixedSatellite) {
      free.push({...b,sw_angle:Math.round(i*4/count)%4*Math.PI/2,skillState:{...player.combatState,fixed:true}});
    } else if (own.shurikenForm) {
      const d=bladeDir(player.sw_angle+(i+1)*TAU/(count+1)),reach=(player.r||25)+player.sw_r;
      free.push({blade:b.blade,x:player.pos.x+d.x*reach,y:player.pos.y+d.y*reach,sw_angle:s.shuriAngle+i*1.3,sw_r:-(player.r||25),sw_w:b.sw_w,sw_h:b.sw_h,power:1});
    } else if (counter&&(i+lead)%2===0) {
      const k=lead+Math.floor(i/2);
      free.push({...b,sw_angle:s.counterAngle+k*TAU/s.counterN,skillState:{...player.combatState,counter:true},...(twinRev?{twinToken:s.twinToken}:{})});
    } else around.push(b);
  }
  return free;
}
// The sword is off on a walk: it flies to the thickest crowd, spins there and comes back.
function bladeWalk(player,mod,s,now,dt,blades) {
  const v=V.bladeWalk,main=blades.find(b=>b.blade==='main');
  if (!main||main.x!=null) return;
  const crowd=()=>{
    let best=null,count=0;
    for (const e of liveEnemies()) {
      if (!(e.hp>0)||e.part||Math.hypot(e.x-player.pos.x,e.y-player.pos.y)>v.range) continue;
      let n=0;
      for (const o of liveEnemies()) if (o.hp>0&&Math.hypot(o.x-e.x,o.y-e.y)<v.cluster) n++;
      if (n>count) {count=n;best=e;}
    }
    return best;
  };
  if (!s.walk) {
    if (now<(s.walkAt||0)) return;
    const t=crowd();
    if (!t) return;
    const dir=bladeDir(player.sw_angle),reach=(player.r||25)+player.sw_r;
    s.walk={start:now,until:now+v.durationMs,angle:player.sw_angle,pos:{x:player.pos.x+dir.x*reach,y:player.pos.y+dir.y*reach},at:{x:t.x,y:t.y},retargetAt:now+1000};
    s.walkAt=now+v.intervalMs;
  }
  const w=s.walk;
  if (now>=w.until) {s.walk=null;return;}
  const age=now-w.start,coming=age>=v.durationMs-600;
  if (!coming&&age>600&&now>=w.retargetAt) {
    const t=crowd();
    if (t) w.at={x:t.x,y:t.y};
    w.retargetAt=now+1000;
  }
  const goal=coming?player.pos:w.at,k=1-Math.exp(-dt*(age<600?5:7));
  w.pos.x+=(goal.x-w.pos.x)*k;w.pos.y+=(goal.y-w.pos.y)*k;
  w.angle=(w.angle-16*s.direction*dt)%TAU;
  const sway=coming?0:50;
  main.x=w.pos.x+Math.cos(now/170)*sway;main.y=w.pos.y+Math.sin(now/170)*sway;
  main.sw_angle=w.angle;main.sw_r=-(player.r||25);
  main.skillState={...main.skillState,walk:true};
}
// Extra swords of the transcendent sword augments.
function batch13Blades(player,mod,s,now,dt,blades) {
  const own=mod.own,r=player.r||25;
  if (player.stationary) return;
  const sumTier=mod.synergy?.summoner||0;
  const sumFrenzy=sumTier>=9&&now<(s.synSummonFrenzyUntil||0);
  const sumSize=(sumTier>=4?(mod.summonSizeScale||1.25):1)*(sumFrenzy?1.5:1);
  const sumSpeed=(sumTier>=6?(mod.summonSpeedScale||1.25):1)*(sumFrenzy?1.5:1);
  if (own.bladeWalk) bladeWalk(player,mod,s,now,dt,blades);
  if (own.rpsSword&&s.rpsMode===2) blades.push({blade:'sk-rpsDagger-0',sw_angle:player.sw_angle+Math.PI,sw_r:player.sw_r,sw_w:player.sw_w,sw_h:player.sw_h,power:V.rpsSword.daggerPower});
  const floating=blades.find(b=>b.blade==='main');
  if (floating&&floating.x==null&&own.zeroGravitySpin) {
    const v=V.zeroGravitySpin,a=now/1000*v.speed;
    floating.x=player.pos.x+Math.cos(a)*v.rx;floating.y=player.pos.y+Math.sin(2*a)*v.ry;
    floating.sw_r=-r;
  }
  if (own.boomerangMain) {
    // The ring takes turns, so each blade gets thrown in order.
    const v=V.boomerangMain,heading=s.heading||s.facing||{x:0,y:-1};
    if (!s.mainThrow&&now>=(s.mainThrowAt||0)) {
      const ring=blades.filter(b=>b.x==null&&RING_BLADE.test(b.blade));
      if (ring.length) {
        const turn=s.throwTurn||0,pick=ring[turn%ring.length];
        s.throwTurn=(turn+1)%1000;
        s.mainThrow={start:now,dx:heading.x,dy:heading.y,angle:pick.sw_angle,blade:pick.blade};s.mainThrowAt=now+v.flightMs+v.intervalMs;
      }
    }
    const w=s.mainThrow,thrown=w&&blades.find(b=>b.blade===w.blade&&b.x==null);
    if (w) {
      const t=(now-w.start)/v.flightMs;
      if (t>=1||!thrown) s.mainThrow=null;
      else {
        const k=Math.sin(Math.PI*t)*v.range;
        w.angle=(w.angle-16*s.direction*dt)%TAU;
        thrown.x=player.pos.x+w.dx*k;thrown.y=player.pos.y+w.dy*k;
        thrown.sw_angle=w.angle;thrown.sw_r=-r;
        thrown.skillState={...(thrown.skillState||player.combatState),mainThrow:true};
      }
    }
  }
  if (own.bodyBlade) {
    const i=blades.findIndex(b=>b.blade==='main');
    if (i>=0) blades.splice(i,1);
    s.bodyAngle=((s.bodyAngle||0)+dt*9*s.direction)%TAU;
    for (let k=0;k<4;k++) blades.push({blade:`sk-bodyShard-${k}`,sw_angle:s.bodyAngle+k*TAU/4,sw_r:0,sw_w:20,sw_h:38,power:0});
  }
  if (player.combatState.bowlingBall) {
    const i=blades.findIndex(b=>b.blade==='main');
    if (i>=0) blades.splice(i,1);
  }
  if (own.nunchuckSpin) {
    const v=V.nunchuckSpin,main=blades.find(b=>b.blade==='main');
    if (main&&main.x==null) {
      const d=bladeDir(main.sw_angle),tip=r+main.sw_r+main.sw_h/2,h=main.sw_h*v.scale;
      s.nunchuckAngle=((s.nunchuckAngle??main.sw_angle)-player.sw_speed*v.speedScale*dt)%TAU;
      blades.push({blade:'sk-nunchuck-0',x:player.pos.x+d.x*tip,y:player.pos.y+d.y*tip,sw_angle:s.nunchuckAngle,sw_r:h/2-r,sw_w:Math.max(14,main.sw_w*v.scale),sw_h:h,power:v.power});
    }
  }
  if (own.crossHolyBlades) {
    const v=V.crossHolyBlades,h=BASE_SWORD_H*v.scale;
    for (let i=0;i<v.count;i++) blades.push({blade:`sk-holyCross-${i}`,sw_angle:player.sw_angle+i*TAU/v.count,sw_r:Math.max(0,v.orbit-r-h/2),sw_w:BASE_SWORD_W*v.scale,sw_h:h,power:v.power});
  }
  if (own.diceSword) {
    const v=V.diceSword,h=BASE_SWORD_H*v.scale;
    if (now>=(s.diceAt||0)) {
      s.diceAt=now+v.intervalMs;
      let count=v.min+Math.floor(Math.random()*(v.max-v.min+1));
      if (count<=3&&Math.random()<(mod.luck||0)) count=Math.max(count,v.min+Math.floor(Math.random()*(v.max-v.min+1)));
      s.dice={count,until:now+v.durationMs};
    }
    if (s.dice&&s.dice.until>now) {
      s.diceAngle=((s.diceAngle||0)+dt*2.4*s.direction)%TAU;
      for (let i=0;i<s.dice.count;i++) blades.push({blade:`sk-diceBlade-${i}`,sw_angle:s.diceAngle+i*TAU/s.dice.count,sw_r:Math.max(0,v.orbit-r-h/2),sw_w:BASE_SWORD_W*v.scale,sw_h:h,power:v.power});
    }
  }
  if (own.allSwords&&s.soulSwords) {
    const v=V.allSwords,h=BASE_SWORD_H*v.scale;
    s.soulSwords=s.soulSwords.filter(g=>g.until>now);
    s.soulAngle=((s.soulAngle||0)+dt*2.2*s.direction)%TAU;
    const n=s.soulSwords.length;
    for (let i=0;i<n;i++) blades.push({blade:`sk-soulSword-${i}`,sw_angle:s.soulAngle+i*TAU/n,sw_r:Math.max(0,v.orbit-r-h/2),sw_w:BASE_SWORD_W*v.scale,sw_h:h,power:v.power});
  }
  if (own.shadowCloneBlade&&s.shadows) {
    const v=V.shadowCloneBlade,h=player.sw_h*sumSize;
    s.shadows=s.shadows.filter(g=>g.until>now);
    for (const g of s.shadows) {
      g.angle=(g.angle-9*sumSpeed*s.direction*dt)%TAU;
      blades.push({blade:`sk-shadowBlade-${g.slot}`,x:g.x,y:g.y,sw_angle:g.angle,sw_r:bladeOrbit(h),sw_w:player.sw_w*sumSize,sw_h:h,power:v.power,born:g.born,until:g.until,duration:v.durationMs});
    }
  }
  if (own.rearGuardWings&&player.speed) {
    const v=V.rearGuardWings,sp=Math.hypot(player.speed.x,player.speed.y);
    if (sp*30>=v.minSpeed) {
      const behind=Math.atan2(player.speed.x,player.speed.y),h=player.sw_h*v.scale;
      for (let i=0;i<2;i++) blades.push({blade:`sk-rearWing-${i}`,sw_angle:behind+(i?1:-1)*v.spreadDeg*Math.PI/180,sw_r:bladeOrbit(h),sw_w:player.sw_w*v.scale,sw_h:h,power:v.power});
    }
  }
  if (own.miniMe) {
    const v=V.miniMe;
    blades.push({blade:'sk-miniMe-0',sw_angle:player.sw_angle+Math.PI,sw_r:v.offset*sumSize,sw_w:player.sw_w*v.scale*sumSize,sw_h:player.sw_h*v.scale*sumSize,power:v.power});
  }
  if (own.chaosBlade&&now<(s.chaosTwinUntil||0)) blades.push({blade:'sk-chaosTwin-0',sw_angle:player.sw_angle+Math.PI,sw_r:player.sw_r,sw_w:player.sw_w,sw_h:player.sw_h,power:V.chaosBlade.twinPower});
  if (own.turretSwordMerge&&s.mergedTurrets) {
    s.mergedTurrets=s.mergedTurrets.filter(g=>g.until>now);
    const n=s.mergedTurrets.length;
    s.mergedTurrets.forEach((g,i)=>blades.push({blade:`sk-mergedTurret-${i}`,sw_angle:player.sw_angle+(i+1)*TAU/(n+1),sw_r:player.sw_r,sw_w:player.sw_w,sw_h:player.sw_h,power:V.turretSwordMerge.power}));
  }
  if (own.bladeCloneBug&&s.cloneBugs) {
    const v=V.bladeCloneBug,h=BASE_SWORD_H*v.scale;
    s.cloneBugs=s.cloneBugs.filter(g=>g.until>now);
    s.cloneBugAngle=((s.cloneBugAngle||0)+dt*2.6*s.direction)%TAU;
    const n=s.cloneBugs.length;
    for (let i=0;i<n;i++) blades.push({blade:`sk-cloneBug-${i}`,sw_angle:s.cloneBugAngle+i*TAU/n,sw_r:Math.max(0,v.orbit-r-h/2),sw_w:BASE_SWORD_W*v.scale,sw_h:h,power:v.power});
  }
  if (own.splitClones&&s.splitCl) {
    const v=V.splitClones,h=player.sw_h*v.scale;
    s.splitCl=s.splitCl.filter(g=>g.until>now);
    for (const g of s.splitCl) {
      g.angle=(g.angle-9*s.direction*dt)%TAU;
      blades.push({blade:`sk-splitClone-${g.slot}`,x:g.x,y:g.y,sw_angle:g.angle,sw_r:bladeOrbit(h),sw_w:player.sw_w*v.scale,sw_h:h,power:v.power,born:g.born,until:g.until,duration:v.durationMs});
    }
  }
  if (own.cloneMastery&&s.masters) {
    const v=V.cloneMastery,h=player.sw_h*sumSize;
    s.masters=s.masters.filter(g=>g.until>now);
    for (const g of s.masters) {
      g.angle=(g.angle-9*sumSpeed*s.direction*dt)%TAU;
      blades.push({blade:`sk-cloneMaster-${g.slot}`,x:g.x,y:g.y,sw_angle:g.angle,sw_r:bladeOrbit(h),sw_w:player.sw_w*sumSize,sw_h:h,power:v.power,born:g.born,until:g.until,duration:v.durationMs});
    }
  }
  if (own.reverseTwin) {
    const v=V.reverseTwin;
    s.revTwinAngle=((s.revTwinAngle??player.sw_angle+Math.PI/v.count)+player.sw_speed*dt)%TAU;
    for (let i=0;i<v.count;i++) blades.push({blade:`sk-reverseTwin-${i}`,sw_angle:s.revTwinAngle+i*TAU/v.count,sw_r:player.sw_r,sw_w:player.sw_w,sw_h:player.sw_h,power:v.power});
  }
  if (own.planetSystem) {
    const v=V.planetSystem,orbit=r+player.sw_r+player.sw_h*v.planetOrbit;
    s.planetAngle=((s.planetAngle||0)+dt*3*s.direction)%TAU;
    s.moonAngle=((s.moonAngle||0)+dt*7*s.direction)%TAU;
    for (let k=0;k<v.planets;k++) {
      const a=s.planetAngle+k*TAU/v.planets,px=player.pos.x+Math.cos(a)*orbit,py=player.pos.y+Math.sin(a)*orbit;
      blades.push({blade:`sk-planet-${k}`,x:px,y:py,sw_angle:a*2,sw_r:-r,sw_w:Math.max(16,player.sw_w*.5),sw_h:player.sw_h*v.planetScale,power:v.planetPower});
      for (let j=0;j<v.moons;j++) {
        const b=s.moonAngle+j*TAU/v.moons+k;
        blades.push({blade:`sk-moon-${k*v.moons+j}`,x:px+Math.cos(b)*player.sw_h*v.moonOrbit,y:py+Math.sin(b)*player.sw_h*v.moonOrbit,sw_angle:b*2,sw_r:-r,sw_w:Math.max(10,player.sw_w*.3),sw_h:player.sw_h*v.moonScale,power:v.moonPower});
      }
    }
  }
}
function houndTwinPose(player,s,now,dt,restAngle) {
  const v=V.houndTwinBlade,r=player.r,owner=player.pos;
  const {hilt}=playerWeaponFrame('sabre',player.sw_w,player.sw_h);
  const rest=bladeDir(restAngle),reach=r+player.sw_r-hilt;
  const home={x:owner.x+rest.x*reach,y:owner.y+rest.y*reach};
  const inRange=e=>e.hp>0&&Math.hypot(e.x-owner.x,e.y-owner.y)<=v.range;
  let h=s.hound;
  let foe=h&&h.targetId!=null?enemyById(h.targetId):null;
  if (foe&&!inRange(foe)) foe=null;
  const attack=h?.attack;
  if (!foe&&(!attack||now>=attack.at+v.windupMs+v.swingMs)) {
    const from=h||home;
    let best=Infinity;
    for (const e of liveEnemies()) {
      if (!inRange(e)) continue;
      const d=Math.hypot(e.x-from.x,e.y-from.y);
      if (d<best) {best=d;foe=e;}
    }
    if (h) h.attack=null;
  }
  if (!h&&!foe) return null;
  if (!h) h=s.hound={...home,vx:0,vy:0,angle:restAngle};
  h.targetId=foe?.id;
  if (h.attack) {
    const a=h.attack,age=now-a.at,elapsed=age-v.windupMs;
    if (elapsed<v.swingMs+v.recoveryMs) {
      const phase=elapsed<0?age/v.windupMs:Math.min(1,elapsed/v.swingMs);
      const t=phase*phase*(3-2*phase);
      const active=elapsed>=0&&elapsed<=v.swingMs;
      const swing=elapsed<0?0:t;
      const advance=v.swingAdvance*Math.sin(Math.PI*swing);
      const slide=v.swingSlide*Math.sign(a.arc)*(elapsed<0?-t/2:t-.5);
      h.x=a.x+a.dir.x*advance+a.dir.y*slide;
      h.y=a.y+a.dir.y*advance-a.dir.x*slide;
      h.angle=elapsed<0?a.from+wrapAngle(a.start-a.from)*t:a.start+a.arc*t;
      return {x:h.x,y:h.y,sw_angle:h.angle,sw_r:hilt-r,houndPhase:active?'swing':'ready',visualOnly:!active,
        ...(active?{houndSwing:a.token,skillState:player.combatState}:{})};
    }
    h.attack=null;
  }
  let goal=home,aim=restAngle;
  if (foe) {
    const dx=foe.x-h.x,dy=foe.y-h.y;
    aim=dx||dy?Math.atan2(-dx,-dy):h.angle;
    const dir=bladeDir(aim),gap=(foe.r||0)+v.standoff;
    goal={x:foe.x-dir.x*gap,y:foe.y-dir.y*gap};
  }
  const dx=goal.x-h.x,dy=goal.y-h.y,d=Math.hypot(dx,dy);
  if (d<=v.arrivalRadius) {
    if (!foe) {s.hound=null;return null;}
    h.vx=0;h.vy=0;
    const token=s.houndSwing=(s.houndSwing||0)+1,side=token%2?1:-1;
    h.attack={at:now,x:h.x,y:h.y,dir:bladeDir(aim),from:h.angle,start:aim-v.halfArc*side,arc:2*v.halfArc*side,token};
  } else {
    // Brake within the distance left to travel. Limit changes to the full
    // velocity vector so the blade carries momentum when the target turns.
    const desired=Math.min(v.moveSpeed,Math.sqrt(v.moveAccel*d),d/Math.max(dt,1/60));
    const ax=dx/d*desired-h.vx,ay=dy/d*desired-h.vy;
    const steer=Math.min(1,v.moveAccel*dt/(Math.hypot(ax,ay)||1));
    h.vx+=ax*steer;h.vy+=ay*steer;
    h.x+=h.vx*dt;h.y+=h.vy*dt;
    const heading=h.vx||h.vy?Math.atan2(-h.vx,-h.vy):h.angle;
    h.angle=wrapAngle(h.angle+wrapAngle(heading-h.angle)*Math.min(1,dt*v.turnSpeed));
  }
  return {x:h.x,y:h.y,sw_angle:h.angle,sw_r:hilt-r,houndPhase:h.attack?'ready':'flight',visualOnly:true};
}

// 발도를 준비하는 동안에는 켜져 있는 다른 스킬의 지속 시간이 흐르지 않는다.
function holdDurationsForIaido(player,mod,s,now,dt) {
  if (!(now<(s.until.iaido||0))||!(dt>0)) return;
  const add=dt*1000;
  const turretFromCast=mod.turretTwin||mod.own.endlessTurret||mod.own.turretLegion||mod.own.turretGate;
  for (const id of ['giant','accel','twinBlade','turret']) {
    if (!((s.until[id]||0)>now)) continue;
    s.until[id]+=add;
    if (s.cooldowns[id]>now&&!(id==='turret'&&turretFromCast)) s.cooldowns[id]+=add;
  }
  for (const t of s.turrets||[]) if (t.until>now&&t.until<3600000+now) {t.until+=add;t.duration+=add;}
}
const IAIDO_TURN_MS=50;
function stepIaidoSword(player,s,now,zones) {
  if (s.castAt.iaido==null||!zones?.list) return null;
  const elapsed=Math.max(0,now-zones.at);
  for (let i=zones.list.length-1;i>=0;i--) {
    const z=zones.list[i];
    const remaining=z.armIn-elapsed;
    if (!z.iaidoAim||z.owner!==player.id||z.left<elapsed||remaining<=-50) continue;
    if (s.iaidoAim?.id!==z.id) s.iaidoAim={id:z.id,from:player.sw_angle,start:now};
    const {from,start}=s.iaidoAim;
    const aim=-Math.PI/2-z.angle;
    const back=aim+Math.PI;
    const windup=Math.min(1,(now-start)/IAIDO_TURN_MS);
    const progress=Math.max(0,Math.min(1,1-remaining/IAIDO_TURN_MS));
    const recovery=Math.max(0,-remaining/IAIDO_TURN_MS);
    player.sw_angle=remaining>IAIDO_TURN_MS
      ?wrapAngle(from+wrapAngle(back-from)*windup)
      :wrapAngle(progress<.5?back:aim);
    player.sw_speed=0;
    return {aim,back,sweep:-s.direction*Math.PI,windup,progress,recovery};
  }
  return null;
}
function placeIaidoCompanionBlades(player,blades,pose) {
  const extras=blades.filter(b=>b.x==null&&b.blade!=='main'&&!b.ghost&&!/^(orb-|sk-heart-|sk-bodyShard-)/.test(b.blade));
  if (!extras.length) return;
  const state=player.skills.iaidoAim;
  if (!state.blades) state.blades=new Map((player.blades||[]).map(b=>[b.blade,{from:b.sw_angle}]));
  const {back,sweep,windup,progress,recovery}=pose;
  const direction=Math.sign(sweep);
  for (const blade of extras) {
    const previous=state.blades.get(blade.blade)||{from:blade.sw_angle};
    if(previous.order==null)previous.order=((direction*(blade.sw_angle-player.sw_angle))%TAU+TAU)%TAU;
    state.blades.set(blade.blade,previous);
  }
  extras.sort((a,b)=>state.blades.get(a.blade).order-state.blades.get(b.blade).order);
  extras.forEach((blade,i)=>{
    const slot=(i+1)/(extras.length+1);
    const {from}=state.blades.get(blade.blade);
    // Leave the landing direction clear until the main blade comes down.
    const parked=back+sweep*(1+slot);
    const angle=progress>0?parked+sweep*slot*progress:from+wrapAngle(parked-from)*windup;
    blade.sw_angle=wrapAngle(angle+wrapAngle(blade.sw_angle-angle)*recovery);
  });
}
export function updateWeapon(player,now,dt,serverTime=Date.now(),skillZones) {
  const s=player.skills,mod=modifiers(player.augments);
  if(skillZones?.list?.length){
    const elapsed=Math.max(0,now-skillZones.at);
    for(const z of skillZones.list){
      if(z.owner!==player.id||!Number.isFinite(z.crossSwing))continue;
      const firstImpactIn=z.armIn-elapsed-(z.look==='scarEcho'?z.every:0);
      const end=now+firstImpactIn+(z.crossStrokes-.5)*z.scarSweep+CROSS_SCAR_SWING.windupMs;
      if(end>now)s.until.crossScar=Math.max(s.until.crossScar||0,end);
    }
  }
  recharge(player,now);
  holdDurationsForIaido(player,mod,s,now,dt);
  if (mod.own.passiveReverse&&!player.stationary&&now>=(s.passiveReverseAt||0)) {
    const {radius,intervalMs}=V.passiveReverse;
    const nearby=liveEnemies().some(e=>e.hp>0&&!e.part&&!e.parentId&&Math.hypot(e.x-player.pos.x,e.y-player.pos.y)<radius+(e.r||0));
    if (nearby&&activate(player,skillCode('reverse'),now,true)) s.passiveReverseAt=now+intervalMs;
  }
  if (s.b35parryRev) {s.b35parryRev=false;activate(player,skillCode('reverse'),now,true);}
  if (s.freeSpells&&s.freeSpells.length&&now>=(s.until.crossScar||0)) {
    const ids=s.freeSpells.splice(0);
    for (const id of ids) {
      const spell=SPELLS.find(x=>x.id===id);
      if (!spell) continue;
      const prevCd=s.spellCooldowns[id],prevBlink=id==='blink'&&s.blinkStock?{...s.blinkStock}:null;
      s.spellCooldowns[id]=0;
      if (prevBlink) s.blinkStock.left=Math.max(1,s.blinkStock.left);
      castSpell(player,spell,now);
      s.spellCooldowns[id]=prevCd;
      if (prevBlink) Object.assign(s.blinkStock,prevBlink);
    }
  }
  if (s.kick) {
    const k=s.kick,t=Math.min(1,(now-k.start)/k.ms),travel=k.dist*t;
    if (!(player.stationary||moveLocked(player))) {player.pos.x+=k.dx*(travel-k.done);player.pos.y+=k.dy*(travel-k.done);if (player.bound) player.bound();}
    k.done=travel;
    if (t>=1) s.kick=null;
  }
  const on=id=>now<(s.until[id] || 0);
  const giant=on('giant'),fast=on('accel'),thrust=on('thrust'),whirl=on('reverse'),dashing=now<(s.spellUntil.blink||0)&&!!s.dash,twin=on('twinBlade');
  const dashSwing=!!s.dash&&(dashing||s.dash.done<s.dash.dist);
  let dashPath;
  const dashInvulnerable=now<(s.dashInvulnerableUntil||0);
  if (mod.own.mainspring) {
    const v=V.mainspring,step=(v.turnsPerStack||1)*TAU/(1+(mod.stackRate||0));
    if (fast||s.springTurn===undefined) s.springTurn=s.turnAcc||0;
    else while ((s.turnAcc||0)-s.springTurn>=step) {s.springStacks=(s.springStacks||0)+1;s.springTurn+=step;}
  }
  const ghost=now<(s.spellUntil.ghost||0),ignite=now<(s.spellUntil.ignite||0),bloodFuel=now<(s.spellUntil.bloodFuel||0),heal=now<(s.spellUntil.heal||0),iaidoOn=on('iaido');
  if (mod.own.ghostPhaseSpin&&s.wasGhost&&!ghost) s.ghostAfterSpeedUntil=now+V.ghostPhaseSpin.afterMs;
  s.wasGhost=ghost;
  if (mod.own.iaidoQuickDraw&&s.wasIaido&&!iaidoOn) s.iaidoAfterSpeedUntil=now+V.iaidoQuickDraw.speedMs;
  s.wasIaido=iaidoOn;
  let buffMove=0,buffSpin=0;
  if (giant&&mod.own.giantSwing) {buffSpin+=V.giantSwing.spin;buffMove+=V.giantSwing.speed;}
  if (twin&&mod.own.twinSwiftStep) {buffSpin+=V.twinSwiftStep.spin;buffMove+=V.twinSwiftStep.speed;}
  if (ignite&&mod.own.igniteQuickSpark) {buffSpin+=V.igniteQuickSpark.spin;buffMove+=V.igniteQuickSpark.speed;}
  if (ghost&&mod.own.ghostPhaseSpin) buffSpin+=V.ghostPhaseSpin.spin;
  if (mod.own.ghostPhaseSpin&&!ghost&&now<(s.ghostAfterSpeedUntil||0)) buffMove+=V.ghostPhaseSpin.afterSpeed;
  if (bloodFuel&&mod.own.bloodFuelRush) {buffSpin+=V.bloodFuelRush.spin;buffMove+=V.bloodFuelRush.speed;}
  if (bloodFuel&&mod.own.bloodFuelBerserk&&(player.hp||0)<=(player.hpmax||1)*V.bloodFuelBerserk.lowHpThreshold) buffSpin+=V.bloodFuelBerserk.spin;
  if (heal&&mod.own.healDurationExtend) buffSpin+=V.healDurationExtend.spin;
  if (mod.own.iaidoQuickDraw&&!iaidoOn&&now<(s.iaidoAfterSpeedUntil||0)) buffMove+=V.iaidoQuickDraw.speed;
  if (mod.own.exhaustSiphonSpeed&&now<(s.exhaustSiphonUntil||0)) {buffMove+=V.exhaustSiphonSpeed.speed;buffSpin+=V.exhaustSiphonSpeed.spin;}
  if (mod.own.comboBladeVeilBlink&&now<(s.veilBlinkUntil||0)&&(player.shield||0)>0) {buffSpin+=0.15+(mod.own.veilSwiftOrbit?V.veilSwiftOrbit.spin:0);}
  if (mod.own.igniteFireTrail&&now<(s.spellUntil.ignite||0)) {buffMove+=V.igniteFireTrail.speed;}
  if (mod.own.ghostPhantomLord&&now<(s.spellUntil.ghost||0)) {buffMove+=V.ghostPhantomLord.speed;}
  if (mod.own.bloodFuelPerpetualEngine&&bloodFuel) {buffSpin+=V.bloodFuelPerpetualEngine.spinScale-1;}
  if (mod.own.exhaustCurseDomain&&now<(s.exhaustDomainUntil||0)) {buffSpin+=V.exhaustCurseDomain.spinScale-1;}
  if (mod.own.veilCitadelStorm&&now<(s.spellUntil.bladeVeil||0)) {buffSpin+=V.veilCitadelStorm.spinScale-1;}
  if (whirl&&mod.own.reverseMomentum) s.reverseMomentumUntil=Math.max(s.reverseMomentumUntil||0,now+V.reverseMomentum.speedMs);
  if (mod.own.reverseMomentum&&now<(s.reverseMomentumUntil||0)) buffMove+=V.reverseMomentum.speed;
  const speed=player.speed?Math.hypot(player.speed.x,player.speed.y)*30:0;
  // Top charges in 1s at rest and drains over 5s while moving.
  const topStill=speed<V.top.stillSpeed;
  const topGrace=mod.own.rootedTop&&!topStill&&now<(s.topGraceUntil||0);
  const silent=!!mod.own.silentStorm;
  if (silent&&topStill) s.silentStillAt=now;
  const silentAge=silent&&!topStill&&s.silentStillAt!==undefined?now-s.silentStillAt:Infinity;
  const silentW=silent?(topStill?1:Math.max(0,Math.min(1,1-(silentAge-V.silentStorm.graceMs)/V.silentStorm.decayMs))):0;
  const silentHold=silent&&!topStill&&silentAge<=V.silentStorm.graceMs;
  if (mod.own.rootedTop) {
    if (topStill&&s.topCharge>=1) {
      s.topHoldMs=(s.topHoldMs||0)+dt*1000;
      if (s.topHoldMs>=V.rootedTop.holdMs) s.topGraceUntil=now+V.rootedTop.graceMs;
    } else if (!topGrace) s.topHoldMs=0;
  }
  s.topCharge=mod.top?Math.max(0,Math.min(1,s.topCharge+(topStill?dt/(V.top.rampMs/1000):topGrace||silentHold?0:-dt/((silent?V.silentStorm.decayMs:V.top.decayMs)/1000)))):0;
  s.bloodlust=s.bloodlust.filter(t=>t>now);
  const book=bookWeapon(player,now,dt);
  const goldenFeverSpeed=now<(s.goldenFeverUntil||0)?1.3:1;
  player.skillSpeed=book.speed*(1+buffMove)*goldenFeverSpeed;player.cleansing=book.cleanse;
  const aug=swordTuning(player,mod,s,now,speed,whirl);
  const syn=mod.synergy||{};
  const chronoWarp=now<(s.synChronoUntil||0);
  if (syn.chronomancer>=6&&chronoWarp&&!player.noCooldown) {
    const shave=dt*500;
    for (const k in s.cooldowns) if (s.cooldowns[k]>now) s.cooldowns[k]=Math.max(now,s.cooldowns[k]-shave);
    for (const k in s.spellCooldowns) if (s.spellCooldowns[k]>now) s.spellCooldowns[k]=Math.max(now,s.spellCooldowns[k]-shave);
    if (s.turretStock&&s.turretStock.next>now) s.turretStock.next=Math.max(now,s.turretStock.next-shave);
    if (s.dashStock&&s.dashStock.next>now) s.dashStock.next=Math.max(now,s.dashStock.next-shave);
    if (s.blinkStock&&s.blinkStock.next>now) s.blinkStock.next=Math.max(now,s.blinkStock.next-shave);
    if (s.book&&s.book.chargeAt) for (const k in s.book.chargeAt) if (s.book.chargeAt[k]>now) s.book.chargeAt[k]=Math.max(now,s.book.chargeAt[k]-shave);
  }
  const chronoSpin=syn.chronomancer>=9&&chronoWarp?1.3:1;
  const srCap=syn.swordResonance>=9?14:10;
  const srSpin=syn.swordResonance>=4?1+Math.min(srCap,s.extraBladeCount||0)*(syn.swordResonance>=9?0.06:0.04):1;
  const srOver=syn.swordResonance>=9&&now<(s.synResonanceOverdriveUntil||0)?1.5:1;
  const spinOver=syn.spinManiac>=9&&now<(s.synSpinOverdriveUntil||0)?2.0:1;
  const titanGiant=syn.titan>=9&&now<(s.synTitanGiantUntil||0);
  const sumFrenzy=syn.summoner>=9&&now<(s.synSummonFrenzyUntil||0);
  const sumSize=(syn.summoner>=4?(mod.summonSizeScale||1.25):1)*(sumFrenzy?1.5:1);
  const sumSpeed=(syn.summoner>=6?(mod.summonSpeedScale||1.25):1)*(sumFrenzy?1.5:1);
  const topBoost=1+s.topCharge*V.top.bonus;
  const astral=player.skinTrait?.skin==='skin_astral_eclipse'?astralPhase(serverTime):null;
  const astralSpin=astral?.spin?1+SKIN_TRAIT_VALS.skin_astral_eclipse.spin:1;
  const stigmaSpin=(now<(s.blitzFrenzyUntil||0)?1.25:1)*(now<(s.grazeSpinUntil||0)?1+(s.grazeSpinBonus||0.25):1)*(now<(s.dualSpellSpinUntil||0)?1+(s.dualSpellSpinBonus||0.20):1)*(now<(s.variantCoreSpinUntil||0)?1.25:1);
  const spinBoost=topBoost*(1+V.bloodlust.spin*s.bloodlust.length)*book.spin*(1+aug.spin)*(1+buffSpin)*srSpin*srOver*spinOver*chronoSpin*astralSpin*stigmaSpin;
  if (mod.own.stepOffBlade) {
    const v=V.stepOffBlade;
    if (s.stepIdle&&speed>=v.stillSpeed&&now>=(s.stepOffAt||0)) {s.stepOffUntil=now+v.durationMs;s.stepOffAt=now+v.intervalMs;}
    s.stepIdle=speed<v.stillSpeed;
  }
  const stepOff=!!mod.own.stepOffBlade&&now<(s.stepOffUntil||0);
  const runnerBonus=mod.runner?V.runner.base+V.runner.bonus*(stepOff?1:silentW+(1-silentW)*(1-Math.min(1,speed/V.runner.fullSpeed))):0;
  const revMs=s.reverseDur||Q_SPIN_MS;
  const revTotalMs=revMs*reverseTurns(mod,s);
  const cycloneBonus=mod.cyclone && whirl ? V.cyclone.lengthBonus*Math.sin(Math.PI*Math.max(0,Math.min(1,(now-(s.castAt.reverse??now))/revTotalMs))) : 0;
  const bloodiedLength=(s.bloodiedBlade||[]).filter(until=>until>now).length*V.bloodiedBlade.length;
  const passageLength=s.book?.wallPassageUntil>now?V.wallPassage.length:0;
  // 칼날 전환: augment length growth is gone (it became damage in modifiers()).
  const edgeOnly=mod.own.bladeEdgeConvert;
  const additiveLength=1+mod.lengthFlat+runnerBonus+bloodiedLength+passageLength+(ignite&&mod.own.igniteLongFlame?V.igniteLongFlame.length:0)+(heal&&mod.own.healVitalEdge?V.healVitalEdge.length:0)+(bloodFuel&&mod.own.bloodFuelBleedEdge?V.bloodFuelBleedEdge.length:0)+(giant&&mod.own.giantProjectileCleave?V.giantProjectileCleave.length:0)+(fast&&mod.own.accelCentrifugalReach?V.accelCentrifugalReach.length:0)+(ghost&&mod.own.ghostSpectralBlades?V.ghostSpectralBlades.length:0)+(ignite&&mod.own.igniteSolarBlade?(V.igniteSolarBlade.lengthScale-1):0)+(bloodFuel&&mod.own.bloodFuelPerpetualEngine?(V.bloodFuelPerpetualEngine.lengthScale-1):0)+(mod.own.exhaustCurseDomain&&now<(s.exhaustDomainUntil||0)?(V.exhaustCurseDomain.lengthScale-1):0)+(mod.own.veilCitadelStorm&&now<(s.spellUntil.bladeVeil||0)?(V.veilCitadelStorm.lengthScale-1):0);
  let length=edgeOnly?book.length*Math.min(1,aug.length):additiveLength*mod.lengthScale*book.length*aug.length;
  if (astral?.eclipse) length*=1+SKIN_TRAIT_VALS.skin_astral_eclipse.length;
  if (now<(s.ringCrusherUntil||0)) length*=s.ringCrusherLenMult||1.2;
  const meta=player.meta||(player.runMetaState?require('./metaTree').compileMeta(player.runMetaState,!player.tutorialRun&&!player.dps?.settings?.disableMeta,player.difficulty):null);
  const arenaClashRank=meta&&meta.enabled!==false?(meta.arenaClashRank||0):0;
  if (arenaClashRank>0&&player.pos) {
    let nearestBossDist=Infinity;
    for (const e of liveEnemies()) {
      if (e&&e.tier==='boss'&&e.hp>0) {
        const d=Math.hypot((e.x||0)-player.pos.x,(e.y||0)-player.pos.y);
        if (d<nearestBossDist) nearestBossDist=d;
      }
    }
    if (nearestBossDist<650) {
      const maxMult=[1,1.15,1.25,1.35][Math.min(3,arenaClashRank)]||1;
      const ratio=nearestBossDist<=260?1:Math.max(0,(650-nearestBossDist)/(650-260));
      length*=1+(maxMult-1)*ratio;
    }
  }
  const primed=mod.firstBeat&&(now>=(s.firstBeatReadyAt||0)||now<(s.firstBeatUntil||0));
  if (primed&&!edgeOnly) length*=mod.own.holdBreath?V.holdBreath.length:V.firstBeat.length;
  const padBig=!!mod.own.giantPad&&(s.book?.giantPadUntil||0)>now,bossForm=!!mod.own.bossTransform&&(s.book?.bossFormUntil||0)>now;
  if (mod.own.giantEvolution&&s.giantEvoBase===undefined) s.giantEvoBase=player.lv||1;
  const evo=1+giantEvoStacks(player.augments,player.lv,s.giantEvoBase)*V.giantEvolution.size,bodyR=PLAYER_BASE.r*mod.bodyScale*evo;
  if (mod.own.giantSatellite) length*=V.giantSatellite.length;
  if (twin&&mod.own.twinBladeMerge) length*=V.twinBladeMerge.lengthScale;
  const size=(padBig?V.giantPad.size:1)*(bossForm?V.bossTransform.size:1);
  if (padBig||bossForm) {
    player.r=bodyR*size;
  } else player.r=bodyR;
  if (dashSwing && mod.own.xE02) length*=V.xE02.lengthScale;
  if (giant&&mod.own.mountainSplitter) length*=V.mountainSplitter.lengthScale/skillDef('giant').lengthScale;
  const giantDef=skillDef('giant'),giantLength=giant?giantDef.lengthScale:1;
  const sizeScale=evo*size*(titanGiant?1.5:1);
  const fortressLength=giant?mod.fortressLength:1;
  // These augments already specify their width. 레이피어 변환 uses a thinner blade.
  const titanLength=mod.own.titanForm&&!edgeOnly?V.titanForm.lengthScale:1;
  const rapierLength=mod.own.rapierForm&&!edgeOnly?V.rapierForm.length:0;
  const greatswordLength=mod.own.originBigBlade&&!edgeOnly?V.originBigBlade.length:1;
  const widthLength=length*fortressLength*(additiveLength>0?1-rapierLength/additiveLength:1)/(titanLength*greatswordLength*(edgeOnly?1:aug.pairedSize));
  const totalLen=giantLength*fortressLength*sizeScale*length;
  const staticT4=syn.titan>=4?1+Math.max(0,mod.length-1)*0.35:1;
  const dynT4=syn.titan>=4?1+Math.max(0,totalLen-1)*0.35:1;
  const width=(giant?giantDef.width:BASE_SWORD_W)*(mod.width/staticT4)*dynT4*aug.width*sizeScale*bladeWidthScale(widthLength);
  const height=BASE_SWORD_H*giantLength*fortressLength*sizeScale*length;
  player.sw_w=width;
  player.sw_h=height;
  if (!edgeOnly&&cycloneBonus&&additiveLength>0) {
    const bladeScale=Math.max(0,1+cycloneBonus/additiveLength);
    const type=mainWeaponType(aug.flags.rps,mod.own.glassSword,mod.own.discoBall);
    player.sw_w=width*bladeWidthScale(bladeScale);
    player.sw_h=type==='sabre'||type==='glassSword'
      ?sabreHeightForBladeScale(width,height,player.sw_w,bladeScale,type==='glassSword')
      :height*bladeScale;
  }
  const orbitScale=aug.orbit*(mod.own.discoBall?V.discoBall.orbitScale:1);
  player.sw_r=orbitScale>1?orbitScale*((player.r||PLAYER_BASE.r)+bladeOrbit(player.sw_h))-(player.r||PLAYER_BASE.r):bladeOrbit(player.sw_h);
  const cycloneDamage=whirl&&!thrust&&!dashSwing?mod.cycloneDamage:1;
  const twinPower=mod.own.twinBladeMerge?V.twinBladeMerge.damageScale:mod.twinScale||skillDef('twinBlade').damageScale;
  player.attackMultiplier=(thrust?skillDef('thrust').damageScale*mod.pierce:dashSwing?blinkDef().damageScale*mod.momentumDamage:giant?skillDef('giant').damageScale:1)*(fast?skillDef('accel').damageScale||1:1)*(whirl&&!thrust&&!dashSwing?skillDef('reverse').damageScale:1)*topBoost*cycloneDamage*(twin?twinPower:1);
  const spinSlow=1-(1-(player.hazardSlow||1))*.6;
  const baseSpin=PLAYER_BASE.swSpeedDeg*Math.PI/180;
  player.sw_speed=(whirl?s.direction*Math.PI*2/(revMs/1000):baseSpin*accelSpin(mod,s,now)*(giant&&mod.own.mountainSplitter?V.mountainSplitter.spinScale:1)*s.direction*spinModifier(player,mod,now)*spinBoost)*spinSlow;
  let iaidoPose=null;
  if(thrust){
    const progress=1-(s.until.thrust-now)/skillDef('thrust').duration;
    player.sw_r+=Math.sin(progress*Math.PI)*skillDef('thrust').distance*mod.reach;
    player.sw_angle=s.thrustAngle;
  } else if (dashSwing) {
    // Dash: lunge along the facing direction while the blade sweeps across
    // the front, from one side to the other in the spin direction.
    const dash=blinkDef(),t=Math.min(1,1-((s.spellUntil.blink||0)-now)/(s.dash.dur||dash.duration)),travel=s.dash.dist*(1-(1-t)**2);
    if (!(player.stationary||moveLocked(player))) {
      if (!mod.own.highwayDash) dashPath={x:player.pos.x,y:player.pos.y,progress:t,token:s.castAt.blink};
      player.pos.x+=s.dash.dir.x*(travel-s.dash.done);player.pos.y+=s.dash.dir.y*(travel-s.dash.done);
    }
    s.dash.done=travel;
    if (mod.own.highwayDash&&s.facing) highwayTurnStep(s.dash,s.facing,dt);
    else if (mod.own.curveDash&&s.facing) curveDashStep(s.dash,s.facing,dt);
    if (player.bound) player.bound();
    player.sw_angle=s.dash.angle+s.direction*dash.sweepHalfAngle*(1-2*t);
    player.sw_r+=dash.lungeReach*Math.sin(t*Math.PI);
  } else {
    iaidoPose=stepIaidoSword(player,s,now,skillZones);
    stepSword(player,mod,s,now,dt,whirl,iaidoPose);
  }
  player.iaidoSword=!!iaidoPose;
  player.iaidoLift=iaidoPose?.progress>0&&iaidoPose.progress<1
    ?{aim:iaidoPose.aim,pitch:Math.PI*iaidoPose.progress}:null;
  if (now<(s.lungeUntil||0)&&!thrust) player.sw_r+=Math.sin(Math.PI*(1-(s.lungeUntil-now)/V.straightLunge.reachMs))*player.sw_h*V.straightLunge.reach;
  if (!dashing) s.dash=null;
  if (s.skate) {
    const v=V.sawSkate,t=Math.min(1,(now-s.skate.start)/v.durationMs),travel=v.dist*(1-(1-t)**1.5);
    if (!(player.stationary||moveLocked(player))) {player.pos.x+=s.skate.dir.x*(travel-s.skate.done);player.pos.y+=s.skate.dir.y*(travel-s.skate.done);if (player.bound) player.bound();}
    s.skate.done=travel;
    if (t>=1) s.skate=null;
  }
  if (s.wasThrusting && !thrust && mod.mirror) spawnClone(player,player.pos,now);
  s.wasThrusting=thrust;s.wasDashing=dashing;
  if (s.slamChargeAt && now>=s.slamChargeAt) {
    s.slamChargeAt=0;
    const at=player.pos;
    s.bursts.push({kind:'slam',x:at.x,y:at.y,...(s.slamLeap?{}:{charged:true})});
    s.slamLeap=false;
    if (mod.aftershock) {
      s.aftershocks.push({at:now+V.aftershock.firstMs,x:at.x,y:at.y},{at:now+V.aftershock.secondMs,x:at.x,y:at.y});
      s.aftershocks.sort((a,b)=>a.at-b.at);
    }
  }
  while (s.aftershocks.length && now>=s.aftershocks[0].at) {
    const {x,y}=s.aftershocks.shift();
    s.bursts.push({kind:'aftershock',x,y});
  }
  player.hpCapRatio=mod.hpCapRatio;
  player.combatState={giant,fast,thrust,whirl,whirlLast:whirl&&!!mod.own.xQ01&&!mod.own.merryGoRound&&now-(s.castAt.reverse??now)>=revTotalMs-revMs,ghost:ghost||book.phase,ignite,bloodFuel:now<(s.spellUntil.bloodFuel||0),aoeStore:mod.own.aoeAbsorb?s.aoeStore||0:0,twin,dash:dashing,reverseToken:s.reverseToken,dashInvulnerable,top:mod.top?Math.round(s.topCharge*100)/100:0,springStacks:mod.own.mainspring?s.springStacks||0:0,springActive:mod.own.mainspring&&fast?s.springActive||0:0,primed,rootedTop:!!(mod.own.rootedTop&&topStill&&(s.topHoldMs||0)>=V.rootedTop.holdMs),stepOff,rainbow:!!(mod.own.rainbowKing||mod.own.rainbowPrismBlade),tipGlow:!!(mod.tip||mod.quake||mod.own.critTip||mod.own.tipWatch),laserPointer:!!mod.own.laserPointer,...aug.flags,...(mod.own.focusArc&&s.edge?{edge:true}:{})};
  player.combatState.bowlingBall=!!mod.own.bowlingBall&&!mod.own.bodyBlade&&bowlingBallActive(serverTime);
  // Every blade drawn this frame; the server re-checks each one's hits.
  const blades=[{blade:'main',sw_angle:player.sw_angle,sw_r:player.sw_r,sw_w:player.sw_w,sw_h:player.sw_h,power:(twin?twinPower:1)*(mod.heartTwin?mod.heartTwin.mainPower:1),skillState:{...player.combatState,dash:dashSwing},...(dashPath?{x:player.pos.x,y:player.pos.y,dashPath}:{}),...(thrust?{thrustToken:s.thrustToken,thrustPhase:now-s.castAt.thrust<skillDef('thrust').duration/2?'out':'return'}:{})}];
  // Extra swords around the player share the circle evenly with the main one.
  const around=[];
  if (mod.heartTwin) blades.push({blade:'heart',sw_angle:player.sw_angle+Math.PI,sw_r:player.sw_r,sw_w:player.sw_w,sw_h:player.sw_h,power:mod.heartTwin.twinPower});
  const specialTwin=twin&&!mod.own.twinBladeMerge&&!mod.own.xR01&&!!(mod.own.houndTwinBlade||mod.own.shadowTwinBlade);
  if (twin && !mod.own.xR01 && !mod.own.twinBladeMerge && !specialTwin) {
    const tl=mod.own.twinLongEdge?1+V.twinLongEdge.extraLength:1,twScale=mod.own.twinLongEdge?1+V.twinLongEdge.extraLength*(0.5+(syn.titan>=4?0.35:0)):1;
    const th=player.sw_h*tl,tw=player.sw_w*twScale;
    around.push({blade:'twin',sw_r:tl>1?bladeOrbit(th):player.sw_r,sw_w:tw,sw_h:th,power:twinPower});
  }
  if (whirl&&mod.own.reverseDualEdge) around.push({blade:'revMirror',sw_r:player.sw_r,sw_w:player.sw_w,sw_h:player.sw_h,power:V.reverseDualEdge.mirrorPower});
  const twinRev=twin&&!!mod.own.xR01&&!mod.own.twinBladeMerge;
  const own=mod.own,free=satelliteSwords(player,mod,s,now,dt,around,twinRev);
  if (mod.doubleEdge) around.push({blade:'back',sw_r:player.sw_r+player.sw_h*V.doubleEdge.orbit,sw_w:player.sw_w*(mod.own.triBladeFormation?1:V.doubleEdge.size),sw_h:player.sw_h*(mod.own.triBladeFormation?1:V.doubleEdge.size),power:V.doubleEdge.power});
  if (own.endlessScabbard) {
    const v=V.endlessScabbard;
    if (!s.scabbardAt) s.scabbardAt=now+v.intervalMs;
    if (now>=s.scabbardAt) {s.scabbardUntil=now+v.durationMs;s.scabbardAt=now+v.intervalMs;}
    if (now<(s.scabbardUntil||0)) around.push({blade:'sk-scabbard-0',sw_r:player.sw_r,sw_w:player.sw_w,sw_h:player.sw_h,power:v.power});
  }
  if (own.lingeringTwin) {
    const v=V.lingeringTwin,h=player.sw_h*v.size;
    // With 궤도 이탈 the same blade first flies off, then comes back to linger.
    if (s.wasTwin&&!twin) {s.lingerFrom=now+(own.twinOrbitDetour?V.twinOrbitDetour.durationMs:0);s.lingerUntil=s.lingerFrom+v.durationMs;}
    if (now>=(s.lingerFrom||0)&&now<(s.lingerUntil||0)) around.push({blade:'sk-lingerTwin-0',sw_r:player.sw_r-(player.sw_h-h)/2,sw_w:player.sw_w*v.size,sw_h:h,power:v.power});
  }
  s.wasTwin=twin;
  if (own.growingTwinBlades) {
    s.growTwin=(s.growTwin||[]).filter(until=>until>now);
    s.growTwin.forEach((until,i)=>around.push({blade:`sk-growTwin-${i}`,sw_r:player.sw_r,sw_w:player.sw_w,sw_h:player.sw_h,power:V.growingTwinBlades.power}));
  }
  if (twin&&own.myriadBladeDance) {
    // Every sword counts, including the ones pushed after this point (twin variants, mirror, guard, guardians).
    const v=V.myriadBladeDance,twinExtra=specialTwin||twinRev?1:0,ringCount=1+twinExtra+around.concat(free).filter(b=>b.x==null&&RING_BLADE.test(b.blade)).length;
    const total=1+around.length+free.length+twinExtra+(own.mirrorSatellite?ringCount:0)+(own.guardSword?1:0)+(mod.guardians?2:0),n=Math.round(total*(v.mult-1));
    for (let i=0;i<n;i++) around.push({blade:`sk-myriad-${i}`,sw_r:player.sw_r,sw_w:player.sw_w,sw_h:player.sw_h,power:v.power});
  }
  around.forEach((b,i)=>blades.push({...b,sw_angle:player.sw_angle+(i+1)*Math.PI*2/(around.length+1)}));
  if (specialTwin) {
    let angle=player.sw_angle+Math.PI;
    if (own.shadowTwinBlade) {
      const hist=s.shadowHist||(s.shadowHist=[]),delay=V.shadowTwinBlade.delayMs;
      hist.push({t:now,a:player.sw_angle});
      while (hist.length>1&&hist[1].t<=now-delay) hist.shift();
      angle=hist[0].a;
    }
    const place=(own.houndTwinBlade&&houndTwinPose(player,s,now,dt,angle))||{sw_angle:angle,sw_r:player.sw_r,...(own.houndTwinBlade?{houndPhase:'orbit'}:{})};
    blades.push({blade:'twin',sw_w:player.sw_w,sw_h:player.sw_h,power:twinPower,...place});
  } else s.hound=null;
  free.forEach(b=>blades.push(b));
  if (twinRev) blades.push({blade:'twin',sw_angle:s.counterAngle,sw_r:player.sw_r,sw_w:player.sw_w,sw_h:player.sw_h,power:twinPower,twinToken:s.twinToken,skillState:{...player.combatState,counter:true}});
  const ring=blades.filter(b=>b.x==null&&RING_BLADE.test(b.blade));
  if (own.accelSatellite) {
    const lim=V.accelSatellite.overlapDeg*Math.PI/180,rev=b=>!!(b.skillState&&b.skillState.counter);
    if (ring.some(a=>rev(a)&&ring.some(b=>!rev(b)&&Math.abs(wrapAngle(a.sw_angle-b.sw_angle))<=lim))) s.accelSatUntil=now+V.accelSatellite.durationMs;
  }
  if (own.mirrorSatellite) {
    const v=V.mirrorSatellite,hist=s.mirrorHist||(s.mirrorHist=[]),angles={};
    ring.forEach(b=>{angles[b.blade]=b.sw_angle;});
    hist.push({t:now,angles});
    while (hist.length>1&&hist[1].t<=now-v.delayMs) hist.shift();
    const past=hist[0].angles||{};
    ring.forEach((b,k)=>{if (past[b.blade]!==undefined) blades.push({blade:`sk-mirrorSat-${k}`,sw_angle:past[b.blade],sw_r:b.sw_r,sw_w:b.sw_w,sw_h:b.sw_h,power:v.power,ghost:true,born:now-1000,until:now+1e9});});
  }
  if (own.guardSword) {
    const heading=s.heading||s.facing||{x:0,y:-1},aim=Math.atan2(-heading.x,-heading.y);
    s.guardAngle=s.guardAngle===undefined?aim:wrapAngle(s.guardAngle+wrapAngle(aim-s.guardAngle)*Math.min(1,dt*12));
    blades.push({blade:'sk-guardSword-0',sw_angle:s.guardAngle,sw_r:player.sw_r,sw_w:player.sw_w,sw_h:player.sw_h,power:V.guardSword.power});
  }
  if (own.splitFragments&&s.fragments) {
    const v=V.splitFragments,h=player.sw_h*v.scale;
    s.fragments=s.fragments.filter(g=>g.until>now);
    for (const g of s.fragments) {
      g.angle=(g.angle-7*s.direction*dt)%TAU;
      blades.push({blade:`sk-fragment-${g.slot}`,x:g.x,y:g.y,sw_angle:g.angle,sw_r:bladeOrbit(h),sw_w:player.sw_w*v.scale,sw_h:h,power:v.power,born:g.born,until:g.until,duration:v.durationMs});
    }
  }
  s.orbAngle=(s.orbAngle+dt*2.4*sumSpeed*s.direction)%(Math.PI*2);
  // The server says which orb slots are up; popped ones leave a gap.
  // The orbs still up spread out evenly again (5 left -> 72 degrees apart).
  const orbsUp=[];for (let i=0;i<mod.orbs;i++) if (!(s.orbsUp&&s.orbsUp[i]===false)) orbsUp.push(i);
  orbsUp.forEach((i,k)=>blades.push({blade:`orb-${i}`,sw_angle:s.orbAngle+k*Math.PI*2/orbsUp.length,sw_r:V.orb.orbit,sw_w:V.orb.diameter*sumSize,sw_h:V.orb.diameter*sumSize,power:V.orb.power}));
  // Guardians: two swords on a wide ring, turning against the main sword.
  if (mod.guardians) for (let i=0;i<2;i++) blades.push({blade:`guard-${i}`,sw_angle:-s.orbAngle*.8+i*Math.PI,sw_r:V.guardians.radius,sw_w:34*bladeWidthScale(mod.length),sw_h:V.guardians.length*mod.length,power:V.guardians.power});
  if (mod.own.fanAfterimage&&!player.stationary) {
    const v=V.fanAfterimage,ghosts=s.ghosts=(s.ghosts||[]).filter(g=>g.until>now);
    if (!thrust&&!dashing&&now-(s.ghostAt||0)>=v.spacingMs) {
      s.ghostAt=now;s.ghostSeq=((s.ghostSeq||0)+1)%6;
      ghosts.push({slot:s.ghostSeq,angle:player.sw_angle,r:player.sw_r,w:player.sw_w,h:player.sw_h,born:now,until:now+v.durationMs,turn:Math.floor((s.turnAcc||0)/TAU)});
    }
    for (const g of ghosts) blades.push({blade:`sk-fanAfterimage-${g.slot}`,sw_angle:g.angle,sw_r:g.r,sw_w:g.w,sw_h:g.h,power:v.power,ghost:true,born:g.born,until:g.until,turn:g.turn});
  }
  s.clones=s.clones.filter(c=>c.until>now);
  for (const c of s.clones) {
    c.angle=(c.angle-Math.PI*2*sumSpeed*s.direction*dt)%(Math.PI*2);
    const ch=BASE_SWORD_H*mod.length*sumSize;
    blades.push({blade:`clone-${c.id}`,x:c.x,y:c.y,sw_angle:c.angle,sw_r:bladeOrbit(ch),sw_w:BASE_SWORD_W*sumSize*bladeWidthScale(mod.length),sw_h:ch,power:.8,
      born:c.born,until:c.until,duration:CLONE_MS,faceLeft:!!c.faceLeft,spinDir:c.direction});
  }
  s.turrets=s.turrets.filter(t=>t.until>now);
  for (const t of s.turrets) {
    const copy=t.copy;
    const pSpeed=Math.hypot(player.speed?.x||0,player.speed?.y||0);
    const toward=((t.x-player.pos.x)*(player.speed?.x||0)+(t.y-player.pos.y)*(player.speed?.y||0))>0;
    const canMerge=!mod.own.turretLegion||pSpeed<120||toward;
    if (mod.own.turretSwordMerge&&!t.merged&&now-t.born>=V.turretSwordMerge.graceMs&&canMerge&&Math.hypot(t.x-player.pos.x,t.y-player.pos.y)<=V.turretSwordMerge.radius+(player.r||25)) {
      t.merged=true;t.until=now;
      (s.mergedTurrets||(s.mergedTurrets=[])).push({until:now+V.turretSwordMerge.durationMs});
      continue;
    }
    const distFromOwner=Math.hypot(t.x-player.pos.x,t.y-player.pos.y);
    let chased=false;
    if (mod.own.turretRebellion&&now-t.born>=V.turretRebellion.wakeMs&&(!mod.own.turretLegion||distFromOwner<=420)) {
      const v=V.turretRebellion;
      const foeRange=mod.own.turretLegion?360:PONG_LEASH*2;
      let foe=null,gap=Infinity;
      for (const e of liveEnemies()) {
        if (!(e.hp>0)||Math.hypot(e.x-player.pos.x,e.y-player.pos.y)>foeRange) continue;
        const d=Math.hypot(e.x-t.x,e.y-t.y);
        if (d<gap) {gap=d;foe=e;}
      }
      if (foe) {
        chased=true;
        if (gap>(foe.r||0)+30) {const step=Math.min(gap,v.moveSpeed*dt);t.x+=(foe.x-t.x)/gap*step;t.y+=(foe.y-t.y)/gap*step;}
      }
    }
    if (mod.own.turretLegion&&!chased) {
      const v=V.turretLegion,i=s.turrets.indexOf(t),n=s.turrets.length,a=i*TAU/n+now/4000;
      const orbitR=mod.own.turretSwordMerge?Math.max(v.orbitRadius,155):v.orbitRadius;
      const tx=player.pos.x+Math.cos(a)*orbitR,ty=player.pos.y+Math.sin(a)*orbitR,gap=Math.hypot(tx-t.x,ty-t.y),step=Math.min(gap,v.followSpeed*dt*Math.max(1,gap/orbitR));
      if (gap>1) {t.x+=(tx-t.x)/gap*step;t.y+=(ty-t.y)/gap*step;}
    } else if (mod.own.turretMarch&&!chased&&distFromOwner>V.turretMarch.stopRadius) {
      const v=V.turretMarch;
      const step=Math.min(distFromOwner-v.stopRadius,v.moveSpeed*dt)/distFromOwner;
      t.x+=(player.pos.x-t.x)*step;
      t.y+=(player.pos.y-t.y)*step;
    }
    copy.augments=player.augments;copy.hp=player.hp;copy.lv=player.lv;
    copy.skills.bloodlust=[...s.bloodlust];
    copy.skills.synTitanGiantUntil=s.synTitanGiantUntil;
    updateWeapon(copy,now,dt*sumSpeed*(mod.own.turretWideBlade?1+V.turretWideBlade.spin:1)*(mod.own.turretOverclock?1+(t.ocStacks||0)*V.turretOverclock.spinPerStack:1),serverTime);
    // Dash reproduces the slash without moving the installed base.
    copy.pos.x=t.x;copy.pos.y=t.y;
    // Without 분신 지휘 the turret swings only its own sword.
    const command=mod.own.turretCommand;
    // 성벽 포대: a turret standing near my own sword wall swings a longer blade.
    const rampart=mod.own.combo2&&nearOwnWall(player,t,V.combo2.range)?1+V.combo2.length:1;
    const wideLen=mod.own.turretWideBlade?1+V.turretWideBlade.length:1;
    const wideW=mod.own.turretWideBlade?1+V.turretWideBlade.length*(0.5+(syn.titan>=4?0.35:0)):1;
    if (mod.own.comboTwinTurret) {
      const main=copy.blades.find(x=>x.blade==='main');
      if (main) {
        const th=main.sw_h*sumSize*rampart*wideLen;
        blades.push({blade:`sk-twinTurret-${t.id}`,x:main.x??t.x,y:main.y??t.y,sw_angle:main.sw_angle+Math.PI,sw_w:main.sw_w*sumSize*wideW,sw_h:th,sw_r:sumSize*wideLen>1?bladeOrbit(th):main.sw_r,power:V.comboTwinTurret.power});
      }
    }
    for (const blade of copy.blades) if (command||blade.blade==='main') {
      const tw=blade.sw_w*sumSize*wideW,th=blade.sw_h*sumSize*rampart*wideLen;
      const radius=blade.houndPhase&&blade.x!=null?playerWeaponFrame('sabre',tw,th).hilt-player.r:sumSize*wideLen>1?bladeOrbit(th):blade.sw_r;
      blades.push({...blade,
        blade:blade.blade==='main'?`turret-${t.id}`:`turret-${t.id}/${blade.blade}`,
        x:blade.x??t.x,y:blade.y??t.y,sw_w:tw,sw_h:th,sw_r:radius,power:blade.power*skillDef('turret').damageScale,
        ...(blade.blade==='main'?{born:t.born,until:t.until,duration:t.duration}:{})});
    }
    const bursts=copy.skills.bursts.splice(0),events=copy.skills.events.splice(0);
    if (command) {for (const burst of bursts) s.bursts.push({...burst,source:`turret-${t.id}`});s.events.push(...events);}
  }

  // Boomerang: a spinning blade centred on its own position flies out in world
  // space from where it was thrown to a fixed apex, then homes back to wherever
  // the player is now. Moving after the throw does not bend the outbound leg.
  if (s.boomerang) {
    const b=s.boomerang,t=(now-b.start)/boomerangMs(mod);
    const pv=(mod.own.boomerangPingPong&&mod.own.ricochetBoomerang)
      ?{...V.boomerangPingPong,bounces:V.boomerangPingPong.bounces+V.ricochetBoomerang.bounces}
      :mod.own.boomerangPingPong?V.boomerangPingPong:mod.own.ricochetBoomerang?V.ricochetBoomerang:null;
    if (pv&&!b.pp&&t>=.5) b.pp={x:b.apex.x,y:b.apex.y,left:pv.bounces,hits:{},last:null,tgt:null,back:false,age:0};
    if (t>=1&&!b.pp) s.boomerang=null;
    else {
      const at=b.pp?pingPongPlace(player,b,pv,dt):boomerangPlace(player,b,t,mod);
      if (!at) s.boomerang=null;
      else if (((!b.pp&&t>=.5)||(b.pp&&b.pp.back))&&mod.own.boomerangCatch&&Math.hypot(b.from.x-b.apex.x,b.from.y-b.apex.y)-Math.hypot(b.apex.x-player.pos.x,b.apex.y-player.pos.y)>=V.boomerangCatch.awayDistance&&Math.hypot(at.x-player.pos.x,at.y-player.pos.y)<=V.boomerangCatch.catchRadius+(player.r||25)) {
        const left=(s.cooldowns.boomerang||0)-now;
        if (left>0&&!player.noCooldown) s.cooldowns.boomerang=now+left*(1-V.boomerangCatch.catchCut);
        s.returnCatchAt=now;
        s.boomerang=null;
      } else {
        b.angle=(b.angle-16*s.direction*dt)%(Math.PI*2);
        const wScale=b.wild==='giant'?V.wildBoomerang.giantSize:b.wild==='dud'?V.wildBoomerang.dudSize:1;
        blades.push({blade:'boomerang',wild:b.wild||undefined,x:at.x,y:at.y,sw_angle:b.angle,turn:b.turn,phase:b.pp?(b.pp.back?'back':'pp'):t>=.5?'back':'out',
          sw_r:-(player.r||25),sw_w:BASE_SWORD_W*mod.width*bladeWidthScale(mod.length)*mod.throwSize*wScale,sw_h:BASE_SWORD_H*mod.length*mod.throwSize*wScale,power:skillDef('boomerang').damageScale});
        if (mod.own.boomerangSwarm&&t<1) {
          const v=V.boomerangSwarm,ax=b.apex.x-b.from.x,ay=b.apex.y-b.from.y;
          for (let i=0,slot=0;i<v.count;i++) {
            const turn=(i-(v.count-1)/2)*v.spreadDeg*Math.PI/180;
            if (!turn) continue;
            const c=Math.cos(turn),sn=Math.sin(turn),to=boomerangPlace(player,{...b,apex:{x:b.from.x+ax*c-ay*sn,y:b.from.y+ax*sn+ay*c}},t,mod);
            blades.push({blade:`sk-boomSwarm-${slot++}`,wild:b.wild||undefined,x:to.x,y:to.y,sw_angle:b.angle,turn:b.turn,phase:t>=.5?'back':'out',sw_r:-(player.r||25),sw_w:BASE_SWORD_W*mod.width*bladeWidthScale(mod.length)*mod.throwSize*wScale,sw_h:BASE_SWORD_H*mod.length*mod.throwSize*wScale,power:0});
          }
        }
      }
    }
  }
  // The thrown sword leaves one slot empty until it returns.
  if(s.boomerang){
    const extra=blades.findIndex(b=>/^(twin|storm-|back)/.test(b.blade));
    const gone=blades.splice(extra>=0?extra:blades.findIndex(b=>b.blade==='main'),1)[0];
    if(mod.own.splitSword&&gone)blades.push({blade:'sk-splitSword-0',sw_angle:gone.sw_angle,sw_r:gone.sw_r,sw_w:gone.sw_w,sw_h:gone.sw_h,power:V.splitSword.power});
  }
  batch13Blades(player,mod,s,now,dt,blades);
  bookBlades(player,now,dt,blades);
  if (now<(s.glassUntil||0)) {
    const i=blades.findIndex(b=>b.blade==='main');
    if (i>=0) blades.splice(i,1);
  }
  if (own.fanSpread && !player.stationary) {
    const swords=blades.filter(b=>b.x==null&&FAN_SPREAD_BLADE.test(b.blade));
    if (swords.length>1) {
      const {spreadDeg,maxArcDeg}=V.fanSpread;
      let center=(swords.length-1)/2;
      // The main sword's aim drives skill casts and its rendered angle.
      if (swords[0].blade==='main') {
        center=Math.floor(center);
        swords.splice(center,0,swords.shift());
      }
      const step=Math.min(spreadDeg,maxArcDeg/(swords.length-1))*Math.PI/180;
      swords.forEach((b,i)=>{
        b.sw_angle=player.sw_angle+(i-center)*step;
        b.fanTravel=s.turnAcc||0;
      });
    }
  }
  if (iaidoPose) {
    placeIaidoCompanionBlades(player,blades,iaidoPose);
    const main=iaidoPose.progress>0&&blades.find(b=>b.blade==='main'&&b.x==null);
    if (main) {
      main.iaidoLift=true;
      if (player.iaidoLift) {
        // Ground contacts use the shortened footprint of the lifted blade.
        const reach=Math.abs(Math.cos(player.iaidoLift.pitch));
        main.sw_r=(player.r+main.sw_r)*reach-player.r;
        main.sw_h=Math.max(1,main.sw_h*reach);
      }
    }
  }
  const casinoActive=now<(s.casinoUntil||0)?s.casinoRule:null;
  if (casinoActive==='bust') blades.length=0;
  player.combatState.casinoRule=casinoActive||undefined;
  player.combatState.boomerang=!!s.boomerang;
  player.combatState.mainHidden=!blades.some(b=>b.blade==='main')||!!s.walk;
  player.combatState.glassCrack=mod.own.glassSword?Math.min(3,Math.floor((s.glassHits||0)*4/V.glassSword.hits)):undefined;
  player.combatState.discoBall=!!mod.own.discoBall;
  player.combatState.bloodMax=!!mod.own.uncooledBlood&&s.bloodlust.length>=V.bloodlust.max;
  player.combatState.silentStorm=silent&&silentW>0&&s.topCharge>0;
  player.combatState.synCritFocus=now<(s.synCritFocusUntil||0);
  player.combatState.synResonanceOver=srOver>1;
  player.combatState.synSpinOver=spinOver>1;
  player.combatState.synRunnersHigh=now<(s.synRunnersHighUntil||0);
  player.combatState.synWindWard=!!s.synWindWard;
  player.combatState.synTitanGiant=titanGiant;
  player.combatState.synSummonFrenzy=sumFrenzy;
  player.combatState.synChrono=chronoWarp;
  player.combatState.galeResonance=now<(s.galeResonanceUntil||0);
  if ((mod.synergy?.stacking||0)>=9) {
    const cm=mod.stackCapMult||1,sr=1+(mod.stackRate||0);
    let cf=0;
    if (mod.own.bloodlust&&s.bloodlust.filter(u=>u>now).length>=Math.max(1,Math.round(V.bloodlust.max*cm))) cf++;
    if (mod.own.bladeExtend&&(s.bladeExtend||[]).filter(u=>u>now).length>=Math.max(1,Math.round(V.bladeExtend.max*cm))) cf++;
    if (mod.own.fidgetSpinner&&s.fidSince&&Math.floor((now-s.fidSince)/(V.fidgetSpinner.stepMs/sr))>=Math.max(1,Math.round(V.fidgetSpinner.maxStacks*cm))) cf++;
    if (mod.own.snowballSword&&(s.snowball||0)>=V.snowballSword.max*cm-1e-5) cf++;
    if (mod.own.shotAbsorbBlade&&(s.shotGrow||[]).filter(u=>u>now).length>=Math.max(1,Math.round(V.shotAbsorbBlade.max*cm))) cf++;
    if (mod.own.circleMove&&(s.cirStacks||0)>=Math.max(1,Math.round(V.circleMove.maxStacks*cm))) cf++;
    if (mod.own.antennaBlade&&(s.antenna||0)>=V.antennaBlade.max*cm-1e-5) cf++;
    if (mod.own.accelPedal&&s.hurtAt!==undefined&&Math.floor((now-s.hurtAt)/(V.accelPedal.intervalMs/sr))*V.accelPedal.spin>=V.accelPedal.max*cm-1e-5) cf++;
    if (mod.own.growingTwinBlades&&(s.growTwin||[]).filter(u=>u>now).length>=Math.max(1,Math.round(V.growingTwinBlades.max*cm))) cf++;
    if (mod.own.angleLockSpin&&(s.storedSpin||0)>=V.angleLockSpin.maxTurns*cm*TAU-1e-3) cf++;
    player.combatState.clientFullStacks=cf;
  } else {
    player.combatState.clientFullStacks=0;
  }
  let extraCount=0;
  for (const b of blades) {
    if (b.blade==='main'||b.blade.includes('/')||/^(turret|clone|orb)-/.test(b.blade)||b.blade.startsWith('sk-heart-')||/^sk-(miniMe|cloneMaster|shadowBlade)-/.test(b.blade)) continue;
    extraCount++;
  }
  if (mod.own.ghostSpectralBlades&&ghost) extraCount+=2;
  if (mod.own.healRadiantBlades&&heal) extraCount+=2;
  if (mod.own.bloodFuelCrimsonBlades&&bloodFuel) extraCount+=2;
  if (mod.own.veilOrbitBlades&&now<(s.spellUntil.bladeVeil||0)) extraCount+=3;
  s.extraBladeCount=extraCount;
  if(mod.own.ironOrbit){
    player.combatState.nebula=blades.some(b=>b.blade.startsWith('sk-nebula-'));
    player.combatState.kingsMarch=blades.some(b=>b.blade.startsWith('sk-kingsMarch-'));
    player.combatState.giantRainbow=blades.some(b=>b.blade.startsWith('sk-giantRainbow-'));
  }
  player.blades=blades;
}
// Same rectangle test the server uses, for client-only checks (harvest).
export function bladeTouches(blade,origin,r,circle) {
  if (blade.visualOnly) return false;
  const ox=blade.x??origin.x,oy=blade.y??origin.y;
  const dx=circle.x-ox,dy=circle.y-oy;
  const c=Math.cos(blade.sw_angle),s=Math.sin(blade.sw_angle);
  const x=c*dx-s*dy,y=s*dx+c*dy;
  const nx=Math.max(-blade.sw_w/2,Math.min(blade.sw_w/2,x));
  const center=-r-blade.sw_r;
  const ny=Math.max(center-blade.sw_h/2,Math.min(center+blade.sw_h/2,y));
  return (x-nx)**2+(y-ny)**2<=circle.r**2;
}
// Charge state for the HUD without mutating: count, max, and time to the next charge (also while charges>0).
function chargeInfo(player,spec,now,mod,cooldown) {
  const state=player.skills;
  if (spec.id==='thrust') {
    const max=mod.thrustCharges;if (max<=1) return null;
    const charges=state.charges;
    return {charges,maxCharges:max,chargeRemaining:charges<max?Math.max(0,(state.cooldowns.thrust||0)-now):0};
  }
  let max=0,c=0,at=0;
  const book=specFor(spec.id,player.augments);
  if (book && book.charges) {
    max=book.charges;const b=state.book;
    c=b&&b.charges[spec.id]!==undefined?b.charges[spec.id]:max;at=(b&&b.chargeAt[spec.id])||0;
    while (c<max&&at&&now>=at) {c++;at=c<max?at+cooldown:0;}
  } else if (spec.id==='dash' && mod.own.dashCharge) {
    max=V.dashCharge.charges;const t=state.dashStock||{left:max,next:0};
    c=t.left;at=t.next;
    if (c<max&&now>=at) {const n=1+Math.floor((now-at)/cooldown);c=Math.min(max,c+n);at+=n*cooldown;}
  } else return null;
  if (player.noCooldown) return {charges:max,maxCharges:max,chargeRemaining:0};
  return {charges:c,maxCharges:max,chargeRemaining:c<max&&at?Math.max(0,at-now):0};
}
export function skillSnapshot(player,now) {
  now=player.skills.pauseAt??now;
  recharge(player,now);
  const state=player.skills,mod=modifiers(player.augments),own=mod.own;
  const skillLocked=(own.savedMana&&(now%V.savedMana.cycleMs)<V.savedMana.lockMs)||(own.sheath&&(now%V.sheath.cycleMs)<V.sheath.lockMs);
  const skills=(player.loadout||DEFAULT_SKILLS).filter(id=>skillDef(id)).map(id=>{
    const slot={code:skillCode(id),key:''};
    const spec=skillDef(id),patched=specFor(spec.id,player.augments);
    const cooldown=patched?cooldownOf(player,spec.id)*(patched.cooldown/spec.cooldown):cooldownOf(player,spec.id),duration=durationOf(player,spec.id,now);
    const activeRemaining=Math.max(0,(state.until[spec.id]||0)-now);
    const ch=chargeInfo(player,spec,now,mod,cooldown);
    const rechargeRemaining=ch?ch.chargeRemaining:Math.max(0,(state.cooldowns[spec.id]||0)-now);
    const remaining=ch?(ch.charges>0?0:rechargeRemaining):spec.id==='thrust'&&state.charges?0:rechargeRemaining;
    const active=activeRemaining>0;
    const disarmed=disarmedSkillOf(player.augments,player.loadout)===spec.id;
    const locked=skillLocked||(!active&&swordBusy(player,spec.id,now))||(mod.own.singleFocus&&(player.focusedSkill||lostSkillOf(player.augments,player.loadout))===spec.id)||disarmed;
    return {code:slot.code,key:slot.key,id:spec.id,name:spec.name,description:(patched||spec).description,icon:spec.id,cooldown,duration,remaining,rechargeRemaining,activeRemaining,active,
      state:active?'active':remaining>0?'cooldown':'ready',
      charges:ch?ch.charges:undefined,maxCharges:ch?ch.maxCharges:mod.thrustCharges,
      ...(locked?{locked:true}:{}),
      ...(disarmed?{disarmed:true}:{})};
  });
  const spells=SPELL_KEYS.map(slot=>{
    const spell=spellFor(player,slot.code);
    if (!spell) return null;
    const patched=specFor(spell.id,player.augments);
    const specialistCut=mod.originSpecialistSkill===spell.id&&V.originSpecialist?V.originSpecialist.cooldownCut:0;
    const cd=(patched?patched.cooldown:spell.cooldown*(spell.id==='blink'?mod.blinkCooldown*(mod.own.comboHealBlink&&now<(state.spellUntil.heal||0)?(1-V.comboHealBlink.blinkCdCut):1)*(mod.own.comboGhostBlink&&now<(state.spellUntil.ghost||0)?(1-V.comboGhostBlink.blinkCdCut):1):spell.id==='ghost'?mod.ghostCooldown:spell.id==='ignite'?mod.igniteCooldown:spell.id==='exhaust'?mod.exhaustCooldown:spell.id==='heal'?mod.healCooldown:1))*mod.spellCooldown*(1-specialistCut);
    const activeRemaining=Math.max(0,(state.spellUntil[spell.id]||0)-now);
    const remaining=Math.max(0,(state.spellCooldowns[spell.id]||0)-now);
    const stock=spell.id==='blink'&&mod.own.blinkCharge&&!player.noCooldown?blinkCharges(player,now,cd):null;
    return {code:slot.code,key:slot.key,id:spell.id,name:spell.name,description:(patched||spell).description,icon:spell.id,spell:spell.id,cooldown:player.noCooldown?0:cd,duration:(patched||spell).duration,
      remaining,rechargeRemaining:remaining,activeRemaining,active:activeRemaining>0,
      state:activeRemaining>0?'active':remaining>0?'cooldown':'ready',
      ...(stock?{charges:stock.left,maxCharges:V.blinkCharge.charges,rechargeRemaining:stock.left<V.blinkCharge.charges?Math.max(0,stock.next-now):0}:{})};
  }).filter(Boolean);
  return [...skills,...spells];
}
// Skills always auto-cast: each waits until an enemy is within its reach, then
// faces it and fires. Spells auto-cast only when the player turned that on.
const SELF_REACH={reverse:40,accel:120,twinBlade:120,parryStance:80};
function fxReach(spec) {
  let best=0;
  for (const f of spec.fx||[]) {
    best=Math.max(best,f.range||0,(f.off||0)+(f.len||0),f.flight?f.flight.range+(f.r||0):f.r||0);
  }
  return best;
}
function autoAimRange(player,id) {
  const mod=modifiers(player.augments),blade=(player.r||0)+(player.sw_r||0)+(player.sw_h||0);
  if (id==='thrust') return blade+skillDef('thrust').distance*mod.reach;
  if (id==='blink') return blinkDef().distance*mod.momentum+blade;
  if (id==='boomerang') return Math.min(650,skillDef('boomerang').distance*mod.longThrow)+blade;
  if (id==='giant') return (player.r||0)+(player.sw_r||0)+(player.sw_h||0)*skillDef('giant').lengthScale+40;
  if (id==='turret') return 400;
  if (id==='slam') return slamDef().radius;
  if (SELF_REACH[id]!=null) return blade+SELF_REACH[id];
  const spec=specFor(id,player.augments);
  if (spec) return fxReach(spec)||blade+120;
  return null;
}
// 두 스킬만 쓸 수 있을 때는 가까운 시전만 맞추고, 셋을 모두 쓸 수 있으면 같은 주기로 묶는다.
export const AUTO_SYNC_WAIT_MS=5000;
const AUTO_SYNC_GROUP=['giant','accel','twinBlade'];
function autoCastThrottled(item,now,lastAutoCastAt) {
  return now-(lastAutoCastAt[item.code]||0)<250;
}
export function nextAutoCastCodes(player,autoCast,now,lastAutoCastAt={}) {
  if (!player || player.hp<=0 || player.augmentPaused || now<(player.skills?.sleepUntil||0)) return [];
  const snap=skillSnapshot(player,now);
  const syncGroup=snap.filter(item=>!item.locked&&AUTO_SYNC_GROUP.includes(item.id));
  const fullSync=syncGroup.length===AUTO_SYNC_GROUP.length;
  const waitingForGroup=syncGroup.some(item=>fullSync
    ? item.active||item.remaining>0||autoCastThrottled(item,now,lastAutoCastAt)
    : !item.active&&item.remaining>0&&item.remaining<=AUTO_SYNC_WAIT_MS);
  const readyGroup=syncGroup.filter(item=>!item.active&&item.remaining===0);
  const syncRange=Math.min(...readyGroup.map(item=>autoAimRange(player,item.id)));
  const codes=[],extras=[],casts=[],volley=modifiers(player.augments).own.volleyCast;
  const practicingWind=player.tutorial&&!player.tutorialFinished&&(player.tutorialPhase==='wind'
    ||(player.tutorialPhase==='carousel'&&(player.tutorialCarouselCasts||0)<2));
  player.skills.volleyIds=[];
  for (const item of snap) {
    if (item.spell && !(autoCast&&autoCast[item.code])) continue;
    // Thrust reaches enemies first and occupies the blade before Reverse can cast.
    if (practicingWind&&item.id==='thrust') continue;
    if (item.remaining>0||item.locked) continue;
    const synced=AUTO_SYNC_GROUP.includes(item.id);
    if (synced&&waitingForGroup) continue;
    const spec=specFor(item.id,player.augments);
    if (spec && spec.pveOnly && player.mode==='pvp') continue;
    if (item.id==='thrust' && item.active) continue;
    if (spec && spec.charges && item.active) continue;
    if (autoCastThrottled(item,now,lastAutoCastAt)) continue;
    const baseRange=item.spell?null:autoAimRange(player,item.id);
    const range=synced?Math.min(baseRange,syncRange):baseRange;
    if (range!=null) {
      if (!aimNearest(player,range)) {
        if (volley&&!item.spell) extras.push(item);
        continue;
      }
      if (item.id==='thrust') player.sw_angle=angleFacing(player.skills.facing);
    }
    codes.push(item.code);
    if (!item.spell) casts.push(item);
  }
  if (volley&&casts.length&&(casts.length>1||extras.length)&&now>=(player.skills.volleyAt||0)) {
    const take=casts.slice(1).concat(extras).slice(0,V.volleyCast.maxExtra);
    take.forEach(item=>{if (!codes.includes(item.code)) codes.push(item.code);});
    player.skills.volleyIds=take.map(item=>item.id);
    player.skills.volleyAt=now+V.volleyCast.intervalMs;
  }
  if (fullSync&&!waitingForGroup) {
    // 십자참처럼 후속 시전을 막는 스킬이 묶음 중간에 끼어들지 않게 한다.
    const groupCodes=syncGroup.map(item=>item.code);
    const first=codes.findIndex(code=>groupCodes.includes(code));
    if (first>=0) {
      const together=codes.filter(code=>groupCodes.includes(code));
      const after=codes.slice(first).filter(code=>!groupCodes.includes(code));
      return codes.slice(0,first).concat(together,after);
    }
  }
  return codes;
}
