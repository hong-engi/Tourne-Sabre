const {PLAYER_BASE,AUGMENT_VALS,modifiers,stats,hpCap,threatStartMs,SPELLS,SKILLS,kitOf,bowlingBallActive,FAN_SPREAD_BLADE}=require('../../../frontend/src/gameRules');
const rules=require('../../../frontend/src/gameRules');
const cooldownSync=require('./cooldownSync');
const V=AUGMENT_VALS;
const {ENEMY_PUSHBACK}=require('./collisions');
const augmentProgress=require('./augmentProgress');
const augmentBuffs=require('./augmentBuffs');
const dpsPractice=require('./dpsPractice');
const bestiary=require('./bestiary');
const geometry=require('../../../frontend/src/hazardGeometry');
const {playerHurtbox,circleTouchesBox}=require('../../../frontend/src/arenaGeometry');
const {shotBladePose,bladeTouchesSword}=require('../../../frontend/src/enemyWeaponGeometry');
const {preparePlayerAttackWeapon,playerWeaponTouches,playerWeaponContact}=require('../../../frontend/src/playerWeaponGeometry');
const {wire,compactObj}=require('./enemySnapshot');
const {pveRegularXpScale,LOBBY_SWORD_HP_RATE}=require('./enemySpawning');
// A blade resting on an enemy (thrust, slow spin) may strike again after this.
const REHIT_MS=500;
const READY_MARK_READERS={
  sonicBlast:({sk,now})=>now>=(sk.icd?.sonicBlast||0),
};
const READY_MARK_ENTRIES=Object.entries(READY_MARK_READERS);
function readyMarksState(mod,sk,now){
  let marks=null;
  const context={sk,now};
  for(const [id,isReady] of READY_MARK_ENTRIES){
    if(!mod.own[id])continue;
    if(!marks)marks={};
    marks[id]=!!isReady(context);
  }
  return marks;
}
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
const BLADE_POWER={get back(){return V.doubleEdge.power;},get orb(){return V.orb.power;},clone:.8,twin:skillDefs.twinBlade.damageScale,get revMirror(){return V.reverseDualEdge.mirrorPower;},storm:1,get guard(){return V.guardians.power;},turret:TURRET_DAMAGE,boomerang:skillDefs.boomerang.damageScale};
// Blades that fly or stand apart from the player must say where they are.
const ANCHORED=new Set(['clone','turret','boomerang']);
const BASIC_SWORD_RECOIL_MS=100;
const kitFor=player=>kitOf({skills:player.loadout,spells:player.spells});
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
  if (blade==='revMirror') return !!(mod.own.reverseDualEdge&&kit.includes('reverse'));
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
  if (ownerState?.sk?.casino?.rule==='bust'&&ownerState.sk.casino.until>now) return groups;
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
      const maxW=isScaled?Math.ceil(Math.max(60*mod.width*1.5,(player.sw_w||40)*2.5)):60;
      const arenaReachBoost=((player.meta&&player.meta.arenaClashRank>0)||(ownerState?.sk?.ringCrusherUntil>now))?1.5:1;
      const maxH=isScaled?Math.ceil(Math.max(120,(player.sw_h||165)*3.1*arenaReachBoost,165*mod.length*mod.fortressLength*3.1*arenaReachBoost)):Math.ceil(120*arenaReachBoost);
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
const COLLISION_AUGS=new Set(['bodyBash','bodyBashKing','wallImpact','wallBang','wallPinStun','tempestEye']);
function install(EnemyArena, ctx) {
  const {TYPES,ATTACK_KNOCKBACK,REWIND_MS,PVP_BOSS_EVERY_MS,PVE_BOSS_REST_MS,BOMB_DAMAGE,BOMB_KNOCKBACK,DASH_PHASES,ELEMENTAL_VARIANTS,bomberRadius}=ctx;
  Object.assign(EnemyArena.prototype, {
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
    },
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
    },
    reward(playerId) {
      if (!playerId) return null;
      let r=this.rewards.get(playerId);
      if (!r) {r={hits:[],drops:[],xp:0,kills:0,thrustKills:0};this.rewards.set(playerId,r);}
      return r;
    },
    shieldFacesHit(e,info,facing,halfArc) {
      let x=info.impactX,y=info.impactY,length=Math.hypot(x,y);
      if (!(length>1e-6)) {
        const attacker=this.playerInfo.get(this.hitBy);
        x=attacker?e.x-attacker.x:info.nx;
        y=attacker?e.y-attacker.y:info.ny;
        length=Math.hypot(x,y);
      }
      return length>0&&-(Math.cos(facing)*x+Math.sin(facing)*y)/length>Math.cos(halfArc);
    },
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
    },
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
      if (mod&&!burst) amount=this.batch24Damage(e,this.batch22Damage(e,this.batch21Damage(e,this.batch18Damage(e,this.batch17Damage(e,amount,mod,now),attacker,mod,now),attacker,mod,now,info,credit),mod,now),credit,mod,now);
      if (attacker&&attacker.equippedSkin&&!burst) amount=this.skinDamage(e,amount,attacker,credit,info,now);
      if (e.exposeUntil>now&&!spread) amount=Math.round(amount*(1+V.exposeWeakness.damage));
      if (e.b35vulnUntil>now&&!spread) amount=Math.round(amount*(1+V.bloodFuelCrimsonWave.vuln));
      if (e.b35sancUntil>now&&!spread) amount=Math.round(amount*(1+V.healSanctuaryTrail.vuln));
      if (e.galeResVulnUntil>now&&!spread) amount=Math.round(amount*(1+V.galeResonance.vuln));
      if (info.flags?.burn&&mod&&mod.own.ignitePyreExecute) amount=Math.round(amount*(1+V.ignitePyreExecute.burnBonus+(e.tier==='boss'?V.ignitePyreExecute.bossBurnBonus:0)));
      if (mod&&!spread) {
        const state=this.attackState.get(credit);
        const rhythm=mod.own.battleRhythm&&state?.battleRhythmUntil>now?V.battleRhythm.damage:0;
        const wall=(mod.own.wallPassage||mod.own.wallCitadel)?this.wallDamageBonus(attacker,now,!!info.sword):0;
        const execution=mod.own.deathSentence&&(e.tier==='boss'||e.tier==='elite')&&e.hp<=e.hpmax*V.deathSentence.hpBelow?V.deathSentence.damage:1;
        const first=!(e.seen&&e.seen[credit]);
        const opening=(mod.own.firstMeet&&first?V.firstMeet.damage:0)+(mod.own.revengeBlade&&e.revenge&&e.revenge[credit]>now?V.revengeBlade.damage:0);
        amount=Math.round(amount*(1+(info.swordBonus||0)+rhythm+wall+opening)*execution);
        if (mod.own.steadyDeal) amount=Math.round(amount*V.steadyDeal.damage);
        if (mod.own.allOrNothing&&info.sword) {
          const hit=this.random()<this.luckChance(mod,V.allOrNothing.chance);
          amount=hit?Math.round(amount*V.allOrNothing.high):V.allOrNothing.lowDamage;
          if (hit) { const stA=this.attackState.get(credit); if (stA) this.gamblerProcDrop(credit,mod,this.sk(stA),e,now); }
        } else if (mod.own.gamblerSword&&info.sword) {
          let gRoll=this.random();
          if (gRoll<0.5&&this.random()<(mod.luck||0)) gRoll=Math.max(gRoll,this.random());
          amount=Math.max(1,Math.round(amount*(V.gamblerSword.min+gRoll*(V.gamblerSword.max-V.gamblerSword.min))));
        }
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
        const ghostAmbush=mod.own.ghostCritAmbush&&e.ghostAmbushUntil>now&&(!e.ghostAmbushBy||e.ghostAmbushBy===credit);
        if (ghostAmbush) e.ghostAmbushUntil=0;
        if (swordZone.forceCrit||guaranteed||chase||chaos||ghostAmbush||attacker.metaCritBuffUntil>now||(chance>0&&this.random()<chance)) {
          const superHit=mod.own.superCrit&&this.random()<V.superCrit.chance;
          amount=Math.round(amount*this.critMultiplier(e,state,mod,chance,now,ghostAmbush?V.ghostCritAmbush.critDamage:0,credit)*(superHit?V.superCrit.damage:1));
          info={...info,flags:{...info.flags,crit:true,...(superHit?{superCrit:true}:{})}};
        }
      } else if (!swordZone&&mod&&!mod.own.steadyDeal&&!info.critRolled&&!info.flags?.crit) {
        const chance=mod.allCritChance+this.conditionalCrit(attacker,mod,e,now)+(info.extraCritChance||0);
        if (info.forceCrit||attacker.metaCritBuffUntil>now||(chance>0&&this.random()<chance)) {
          const cState=this.attackState.get(credit),cFocus=mod.synergy?.crit>=4&&cState?.sk?.critFocusUntil>now?(mod.synergy.crit>=9?1.8:1.3):1;
          const superHit=mod.own.superCrit&&this.random()<V.superCrit.chance;
          const superMult=superHit?V.superCrit.damage:1;
          const extraCritDmg=(mod.own.exhaustCritPunish&&e.exhaustUntil>now?V.exhaustCritPunish.critDamage:0)+(mod.own.veilCritEdge&&cState?.sk?.veilUntil>now?V.veilCritEdge.critDamage:0)+(mod.own.parryCritCounter&&cState?.sk?.parryCritUntil>now?V.parryCritCounter.critDamage:0)+this.batch35CritDamage(e,cState,mod,now,credit);
          amount=Math.round(amount*(mod.critDamage+extraCritDmg+Math.max(0,chance-1)*(.5+(mod.own.overCrit?V.overCrit.damage:0)))*cFocus*superMult);
          if (mod.own.exhaustCritPunish&&e.exhaustUntil>now&&e.exhaustExtendedCastId!==(e.exhaustCastId||0)) {e.exhaustExtendedCastId=e.exhaustCastId||0;e.exhaustUntil+=V.exhaustCritPunish.extendMs;}
          info={...info,flags:{...info.flags,crit:true,...(superHit?{superCrit:true}:{})}};
          if (info.onCrit) info.onCrit();
          if (mod.own.critChain&&info.flags.aug!=='critChain') allCritChainMod={mod,superMult};
        }
      }
      if (mod) amount=this.batch29PostCrit(e,amount,credit,attacker,mod,info,now);
      if (mod&&mod.own.oneShotDuel&&info.sword&&e.tier!=='boss') amount=Math.max(amount,e.hp);
      if (mod&&info.flags?.crit&&mod.own.critJackpot) amount=this.critJackpot(e,amount,credit,mod,now);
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
        if(killed){event.enemyBody=compactObj({type:hit.type,r:hit.r,variant:hit.variant,phase:hit.phase,twinB:hit.twinB,maestroPhantom:hit.maestroPhantom});event.preHp=Math.round(hpBefore);}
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
        this.batch35Crit(e,credit,attacker,mod,info,amount,now);
      }
      if (mod&&mod.synergy?.dominator>=6&&e.hp>0) this.onDomHit(e,credit,attacker,mod,info,now);
      if (mod&&mod.own.comboMaster&&!spread&&!info.flags?.aug) this.comboMark(e,credit,attacker,mod,info,now);
      if (e.hp===0) this.onKilled(e,credit,now,{...info,overkill});
      else if (mod&&mod.own.snowmanRoll&&info.sword) this.snowHit(e,credit,attacker,mod,now);
      if (mod&&mod.own.soulBond&&credit&&info.flags?.aug!=='soulBond') this.soulShare(e,amount,credit,now);
      if (mod&&mod.own.painEcho&&info.flags?.aug!=='painEcho') this.queueEcho(e,amount,credit,now,!!info.sword);
      if (mod) this.batch18Hit(e,credit,attacker,mod,info,now);
      if (mod) this.batch21Hit(e,credit,mod,info,now);
      if (mod) this.batch22Hit(e,credit,mod,info,now);
      if (mod) this.batch25Hit(e,credit,mod,info,now,amount);
      if (mod) this.batch32Hit(e,credit,mod,info,now);
      if (mod) this.batchAnomalyHit(e,credit,mod,info,now);
      if (mod) this.batch35Hit(e,credit,attacker,mod,info,amount,now);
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
    },
    conditionalCrit(player,mod,e,now) {
      const slowed=(e.skSlowUntil>now&&e.skSlow<1)||e.exhaustUntil>now||e.fieldSlowed||(e.overheated&&e.burnUntil>now);
      const opening=mod.own.criticalOpening&&(e.stunUntil>now||slowed)?V.criticalOpening.chance:0;
      const missing=player.hpmax>0?Math.max(0,1-player.hp/player.hpmax):0;
      const sk=this.attackState.get(String(player._id))?.sk;
      const persist=(mod.own.persistentAim&&sk&&sk.persistCrit)||0;
      const d20=(mod.own.cursedDice&&sk&&sk.d20&&sk.d20.until>now&&sk.d20.roll>=11&&sk.d20.roll<=19)?V.cursedDice.highCrit:0;
      return opening+(mod.own.bloodPrice?Math.floor((missing+Number.EPSILON)/V.bloodPrice.hpStep)*V.bloodPrice.chance:0)+persist+d20+(mod.own.exhaustCritPunish&&e.exhaustUntil>now?V.exhaustCritPunish.critChance:0)+(mod.own.veilCritEdge&&sk&&sk.veilUntil>now?V.veilCritEdge.critChance:0)+(mod.own.parryCritCounter&&sk&&sk.parryCritUntil>now?V.parryCritCounter.critChance:0)+(mod.own.ghostCritAmbush&&sk&&sk.ghostUntil>now?V.ghostCritAmbush.critChance:0)+this.batch35CritChance(player,mod,e,now);
    },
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
      const killer=credit&&this.playerInfo.get(credit),mod=killer?modifiers(killer.augments):null;
      if(encounterComplete&&(this.bossRing?.bossId===e.id||this.bossRing?.pairId===e.id)){
        if(this.bossRing&&killer&&killer.meta&&killer.meta.arenaClashRank>0){
          const blastMod=mod||modifiers(killer.augments);
          const blastAtk=stats(killer.lv||1,killer.augments,killer.difficulty,killer.mode==='pvp').damage*blastMod.damageScale*this.evoMult(killer,blastMod);
          const blastDmg=Math.max(1,Math.round(blastAtk*4.0));
          let shardDrops=0;
          const targets=this.enemies.filter(foe=>foe&&foe!==e&&foe.tier!=='boss'&&!foe.part&&foe.hp>0&&!(foe.spawnUntil>now)&&!(now<(foe.invulnUntil||0)));
          for(const foe of targets){
            this.damageEnemy(foe,blastDmg,credit,{flags:{aug:'arenaClash',shock:true}},now);
            if(foe.hp<=0&&shardDrops<10){
              shardDrops++;
              this.orbs.push({id:`sh-${++this.sequence}`,kind:'shard',owner:String(killer._id),x:Math.round(foe.x),y:Math.round(foe.y),r:12,xp:0,amount:1,born:now});
            }
          }
          this.zones.push({id:`z-${++this.sequence}`,owner:String(credit),skill:'arenaClash',look:'ringBurst',tag:'arenaClashBlast',shape:'circle',x:this.bossRing.x??e.x,y:this.bossRing.y??e.y,r:this.bossRing.r||500,born:now,armAt:now,nextAt:now+9999,ticksLeft:0,until:now+450,power:0,base:0,hitIds:new Set(),aug:true});
        }
        this.bossRing=null;
      }
      const prey=credit&&e.preyBy===credit&&this.playerInfo.get(credit),preyScale=prey&&modifiers(prey.augments).own.preyMark?V.preyMark.xp:1;
      let dropXp=Math.round(((e.loot||0)+(encounterComplete?e.xp:0))*preyScale);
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
      if (this.mode==='pve'&&dropXp>0) {
        const at=this.scatterPos(e.x,e.y,8,Math.min(56,Math.max(26,(e.r||16)+10)),10);
        this.dropOrb(at.x,at.y,dropXp,e.tier==='elite'||e.big||e.variant==='golden'?1:0);
      }
      if (e.type==='gemThief'&&e.stolenOrbs&&e.stolenOrbs.length) {
        for (let i=0;i<e.stolenOrbs.length;i++) {
          const a=(i/e.stolenOrbs.length)*TAU+this.random()*0.4,dist=14+this.random()*22;
          this.dropOrb(e.x+Math.cos(a)*dist,e.y+Math.sin(a)*dist,e.stolenOrbs[i].xp,0);
        }
        e.stolenOrbs.length=0;e.stolenXp=0;
      }
      if (e.tier==='boss'&&encounterComplete&&this.blitzBoss&&this.blitzBoss.active&&now<=this.blitzBoss.endsAt&&killer&&killer.meta&&killer.meta.blitzHuntRank>0) {
        this.blitzBoss.active=false;
        e._blitzCleared=true;
        const ksk=this.sk(this.combatState(String(credit),killer.lv||1));
        ksk.blitzFrenzyUntil=now+8000;
        if (killer.skillState) killer.skillState.blitzFrenzyUntil=now+8000;
      }
      if (this.mode==='pve') this.dropShardOrb(e,killer,encounterComplete,now);
      if (this.mode==='pve'&&killer) this.dropLootWeapon(e,killer,mod,now);
      const r=this.reward(credit);
      if (e.ringWaveId&&this.ringWaveChallenge&&this.ringWaveChallenge.id===e.ringWaveId) {
        this.ringWaveChallenge.alive=Math.max(0,(this.ringWaveChallenge.alive||0)-1);
        if (this.ringWaveChallenge.alive===0&&now<=this.ringWaveChallenge.endsAt&&killer&&killer.meta&&killer.meta.ringCrusherRank>0) {
          const rank=Math.min(3,Math.max(1,killer.meta.ringCrusherRank));
          this.ringWaveChallenge=null;
          const healAmt=Math.round((killer.hpmax||100)*([0,0.06,0.08,0.10][rank]||0));
          if (healAmt>0&&r) r.heal=(r.heal||0)+healAmt;
          const shardCount=[0,4,6,8][rank]||0;
          for (let i=0;i<shardCount;i++) {
            const ang=(i/Math.max(1,shardCount))*Math.PI*2+this.random()*0.4,dist=16+this.random()*24;
            this.orbs.push({id:`sh-${++this.sequence}`,kind:'shard',owner:String(killer._id),x:Math.round(e.x+Math.cos(ang)*dist),y:Math.round(e.y+Math.sin(ang)*dist),r:12,xp:0,amount:1,born:now});
          }
          const ksk=this.sk(this.combatState(String(credit),killer.lv||1));
          ksk.ringCrusherUntil=now+6000;
          ksk.ringCrusherLenMult=[1,1.2,1.25,1.3][rank]||1;
        } else if (this.ringWaveChallenge.alive===0||now>this.ringWaveChallenge.endsAt) {
          this.ringWaveChallenge=null;
        }
      }
      if (e.variant&&e.variant!=='golden'&&killer&&killer.meta&&killer.meta.variantCoreRank>0) {
        this.variantCores=(this.variantCores||[]).filter(c=>now<c.until);
        if (this.variantCores.length>=4) this.variantCores.shift();
        const vk=e.variant;
        const axis=(vk==='fire'||vk==='frost'||vk==='toxic')?'element':(vk==='gravity'||vk==='rift'||vk==='big'||vk==='shield')?'space':'agile';
        this._vcSeq=(this._vcSeq||0)+1;
        this.variantCores.push({id:this._vcSeq,x:e.x,y:e.y,kind:vk,axis,until:now+5000});
      }
      if (e.variant&&e.variant!=='golden'&&killer&&killer.meta&&killer.meta.variantChainRank>0) {
        const prevStep=(e.variantChain&&now<=e.variantChain.until)?e.variantChain.step:0;
        const maxChain=killer.meta.variantChainRank;
        if (prevStep<maxChain) {
          const nextStep=prevStep+1;
          let best=null,bestD=450;
          for (const foe of this.enemies) {
            if (!foe||foe===e||foe.hp<=0||foe.part||foe.splitChild||(foe.tier&&foe.tier!=='normal')||foe.variant||foe.spawnUntil>now) continue;
            const d=Math.hypot(foe.x-e.x,foe.y-e.y);
            if (d<=bestD) {bestD=d;best=foe;}
          }
          if (best) {
            this.forceVariant(best,now);
            best.hp=Math.max(1,Math.round(best.hpmax*0.5));
            best.variantChain={step:nextStep,until:now+5000};
          } else {
            let fallback=null,fbD=450;
            for (const foe of this.enemies) {
              if (!foe||foe===e||foe.hp<=0||foe.part||foe.splitChild||(foe.tier&&foe.tier!=='normal')||foe.variantChain||foe.spawnUntil>now) continue;
              const d=Math.hypot(foe.x-e.x,foe.y-e.y);
              if (d<=fbD) {fbD=d;fallback=foe;}
            }
            if (fallback) fallback.variantChain={step:nextStep,until:now+5000};
          }
        }
      }
      if (e.variant==='golden'&&!e.goldenFeverChild&&!this.bossRing&&killer&&killer.meta&&killer.meta.goldenFeverRank>0) {
        const gRank=Math.min(3,Math.max(1,killer.meta.goldenFeverRank));
        const gChance=[0,0.25,0.35,0.45][gRank]||0;
        if (this.random()<gChance) {
          const gCount=gRank>=3&&this.random()<0.5?3:2;
          for (let i=0;i<gCount;i++) {
            const ang=this.random()*Math.PI*2,dist=60+this.random()*60;
            const child=this.spawn(null,e.type,now,{x:e.x+Math.cos(ang)*dist,y:e.y+Math.sin(ang)*dist},e.level);
            if (child) {this.applyVariant(child,'golden',now);child.goldenFeverChild=true;}
          }
          const ksk=this.sk(this.combatState(String(credit),killer.lv||1));
          ksk.goldenFeverUntil=now+8000;
          for (const o of this.orbs) if (o&&o.kind!=='capture') o.vac=true;
        }
      }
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
      if ((e.tier==='boss'||e.miniboss)&&this.mode==='pve'&&encounterComplete) {
        const winner=killer||this.lastPlayers.find(p=>p.hp>0&&((e.participants&&e.participants.has&&e.participants.has(String(p._id)))||this.lastPlayers.length===1))||null;
        if (e.tier==='boss'&&winner&&(!winner.tutorial||winner.tutorialFinished)&&!winner.dps) this.onBossDefeat?.(String(winner._id),e.type);
        this.pveBossRestUntil=now+PVE_BOSS_REST_MS;
        this.ringWave=null;
        this.nextRingWave=null;
        this.ringWaveChallenge=null;
        if (!e.ticketOwner&&!e.encoreBoss&&e.level===this.pveBossMilestone) {
          // Start the next threat step at the kill time without changing the recorded combat time.
          this.pveThreatOffset=now-this.startedAt-threatStartMs(e.level+1);
          this.threatLevel=e.level+1;
          this.pveBossMilestone=null;
        }
        if (e.tier==='boss') {
          const rewarded=new Set(e.participants||[]);
          if (e.ticketOwner) rewarded.add(e.ticketOwner);
          if (e.encoreBoss&&credit) rewarded.add(String(credit));
          let alive=[...rewarded].filter(id=>this.lastPlayers.some(p=>String(p._id)===id&&p.hp>0));
          if (!alive.length&&e.encoreBoss) alive=this.lastPlayers.filter(p=>p.hp>0).map(p=>String(p._id));
          for (const id of alive) {
            const pObj=this.lastPlayers.find(pl=>String(pl._id)===id);
            const extraBoss=pObj&&pObj.meta&&pObj.meta.enabled&&pObj.meta.doubleBossRewardChance>0&&this.random()<pObj.meta.doubleBossRewardChance?1:0;
            this.orbs.push({id:`a-${++this.sequence}`,kind:'augment',owner:id,x:Math.round(e.x),y:Math.round(e.y),r:20,xp:0,born:this.lastTime??0,
              count:((e.ticketOwner===id?V.bossSummonTicket.rewards:1)*(e.onePlus?V.bossOnePlusOne.rewards:1))+extraBoss,prismatic:e.ticketOwner===id||undefined});
          }
          if (!e.ticketOwner&&!e.encoreBoss&&killer&&killer.meta&&killer.meta.bossEncoreEnabled&&!(this.encoreUsedLevels&&this.encoreUsedLevels.has(e.level))) {
            (this.encoreUsedLevels||(this.encoreUsedLevels=new Set())).add(e.level);
            this.bossEncore={x:e.x,y:e.y,r:95,until:now+6000,held:0,prevBossType:e.type,level:e.level};
          }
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
          mite.spawnAt=0;mite.spawnUntil=0;mite.spawnReadyAt=0;
          mite.xp=miteXp+(i<remainder?1:0);
          mite.phase='dash';mite.phaseUntil=now+320;mite.invulnUntil=mite.phaseUntil;mite.aimX=cx;mite.aimY=sy;
        }
      }
      // Augment blasts never start a fresh blast, except chainReaction's one
      // half-strength second generation.
      const generated=!!(flags.aug||flags.lightning);
      if (mod?.own.nukeChain&&(!generated||flags.aug==='nuke')) this.queueNuke(e,credit,killer,mod,flags.aug==='nuke'?flags.nuke+1:0,boost,now);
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
      const chainPrev=/^chain(\d)$/.exec(flags.aug||''),chainGen=chainPrev?Number(chainPrev[1])+1:1;
      const chainOk=!!(mod&&mod.chainReaction&&(!generated||(chainPrev&&chainGen<=2)));
      const cannon=mod&&mod.own.cannonCorpse&&!generated&&info.sword&&this.batch33Corpse(e,credit,killer,mod,info,now);
      if (chainOk) {
        const second=chainGen>1,demo=mod.synergy?.demolitionist||0;
        const cmSk=credit&&mod.own.criticalMass?this.sk(this.attackState.get(credit)):null;
        let critMass=false;
        if (cmSk) {
          cmSk.critMass=(cmSk.critMass||0)+1;
          if (cmSk.critMass>=V.criticalMass.need) {cmSk.critMass=0;critMass=true;}
        }
        const dScale=demo>=2?mod.explosionDamageScale:1,rScale=demo>=2?mod.explosionRadiusScale:1;
        const pwr=(critMass?V.criticalMass.power:(second?V.chainReaction.secondPower:V.chainReaction.power))*boost;
        const rad=Math.round(V.chainReaction.radius*rScale*(critMass?V.criticalMass.radiusMult:1));
        const amount=Math.round(stats(killer.lv||1,killer.augments,killer.difficulty,killer.mode==='pvp').damage*mod.damageScale*pwr*dScale);
        if (r) r.hits.push({id:`${e.id}-chain`,x:e.x,y:e.y,damage:0,burst:critMass?'criticalMassBlast':'corpseBlast',r:rad});
        for (const other of [...this.enemies]) if (other!==e && other.hp>0 && Math.hypot(other.x-e.x,other.y-e.y)<rad+other.r) {
          this.damageEnemy(other,amount,credit,{flags:{shock:true,aug:`chain${chainGen}`}},now);
          if (critMass&&other.hp>0) {
            other.stunUntil=Math.max(other.stunUntil||0,now+V.criticalMass.stunMs);
            if (!other.fixed&&!TYPES[other.type].fixed) {
              const dx=other.x-e.x,dy=other.y-e.y,dist=Math.hypot(dx,dy),mass=Math.max(.5,other.mass||1);
              other.pushVx=(other.pushVx||0)+(dist?dx/dist:1)*V.criticalMass.push/mass;
              other.pushVy=(other.pushVy||0)+(dist?dy/dist:0)*V.criticalMass.push/mass;
            }
          }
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
        for (const other of this.enemies) if (other!==e && other.hp>0 && Math.hypot(other.x-e.x,other.y-e.y)<rad+(other.r||0)) {
          this.damageEnemy(other,amount,credit,{flags:{shock:true,aug:'corpse'}},now);
          if (demo>=4&&other.hp>0) this.applyDemoHit(other,{owner:credit},mod,now);
        }
        if (demo>=6&&killer) this.onDemoExplosion(credit,killer,mod,this.sk(this.combatState(credit,killer.lv||1)),{x:e.x,y:e.y},rad,mod.corpseBomb*boost*dScale,now,null);
      }
    },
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
          damage.push({id,amount:this.outgoing(e,BOMB_DAMAGE*e.power,now),source:'bomber:blast',sourceId:e.id,aoe:{x:e.x,y:e.y,r:radius},
            knockback:this.attackKnockback(p.x-e.x,p.y-e.y,BOMB_KNOCKBACK)});
          this.markRevenge(id,e.id,now,blast,p);
        }
      }
      for (const ally of this.tamedVariantTargets(now)) {
        if (Math.hypot(ally.x-e.x,ally.y-e.y)<radius+ally.r)
          this.damageTamedVariant(ally,this.outgoing(e,BOMB_DAMAGE*e.power,now),now,e);
      }
      return damage;
    },
    // Stops a dash-type move (exhaust): no velocity, no dash invulnerability, short recovery.
    cancelDash(e,now) {
      if (!DASH_PHASES.has(e.phase)&&!(e.type==='centipede'&&e.phase==='run')) return;
      e.vx=0;e.vy=0;e.pushVx=0;e.pushVy=0;e.passThrough=false;e.invulnUntil=0;
      e.chargeElapsed=null;e.dashSweeping=false;
      e.phase='recover';e.phaseUntil=now+500;
    },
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
    },
    // Exhausted enemies hit softer.
    outgoing(e,amount,now) {return Math.round(amount*(now<(e.exhaustUntil||0)?spellDefs.exhaust.damageScale:1)*(now<(e.exhaustExtraMinusUntil||0)?(1-V.exhaustShieldSteal.extraDamageMinus):1)*(now<(e.b35weakUntil||0)?(1-V.healRadiantNova.damageMinus):1));},
    attackKnockback(dx,dy,force=ATTACK_KNOCKBACK) {
      const length=Math.hypot(dx,dy);
      if (length>0) return {dvx:dx/length*force,dvy:dy/length*force};
    },
    // 부메랑 검실: a damaging thread between the knight and the flying boomerang.
    boomerangTether(player,id,mod,state,blades,now) {
      const poses=blades.get('boomerang'),pose=poses&&poses[poses.length-1];
      if (!pose||!Number.isFinite(pose.x)||!Number.isFinite(pose.y)) return;
      const v=V.boomerangTether,sk=this.sk(state),dx=pose.x-player.x,dy=pose.y-player.y,len=Math.hypot(dx,dy);
      if (len<=20||!this.icd(sk,'boomerangTether',v.everyMs,now)) return;
      this.zones.push({id:`z-${++this.sequence}`,owner:id,skill:'boomerang',look:'thrust',tag:'boomTether',shape:'line',x:player.x,y:player.y,angle:Math.atan2(dy,dx),len,w:v.width,
        born:now,armAt:now,nextAt:now,ticksLeft:1,until:now+150,power:v.power,base:this.skillBase(player,mod,sk,now),status:{slow:[v.slow,v.slowMs]},hitIds:new Set(),aug:true});
    },
    combatState(id,lv=1,states=this.attackState) {
      let state=states.get(id);
      if (!state) {state={token:0,charges:0,quakeAt:0,lightningAt:0,smiteAt:0,lastHitAt:-Infinity,stormHits:0,stormAt:0,regenAt:0,riposteHurt:null,riposteAt:0,vampWindow:0,vampHealed:0,vampireCarry:0,touching:new Map(),novaLevel:lv,burstAt:{},igniteUntil:0};states.set(id,state);}
      return state;
    },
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
    },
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
    },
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
            const push=1100*(1+(mod.cartoonKnockback||0))/Math.max(.6,e.mass||1);
            e.pushVx=(e.pushVx||0)+event.nx*push;e.pushVy=(e.pushVy||0)+event.ny*push;
            e.staggerUntil=Math.max(e.staggerUntil||0,now+300);
            if(e.tier!=='boss'){const stF=this.attackState.get(event.id);e.cartoonKnock={by:event.id,until:now+1500,base:this.skillBase(player,mod,stF&&this.sk(stF),now)};}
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
    },
    canReceiveHit(playerId,now){
      const sk=this.attackState.get(playerId)?.sk;
      if(sk?.parry&&now<sk.parry.until&&!(now<(sk.dashInvulnerableUntil||0)))return true;
      return now>=(this.invulnerableUntil.get(playerId)||0);
    },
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
      const atkSk=this.sk(state);
      const pSk=player&&player.skillState;
      if (pSk&&pSk.bloodRallyUntil&&pSk.bloodRallyUntil>(atkSk.bloodRallyUntil||0)) {
        atkSk.bloodRallyPool=pSk.bloodRallyPool||0;
        atkSk.bloodRallyMax=pSk.bloodRallyMax||0;
        atkSk.bloodRallyUntil=pSk.bloodRallyUntil;
      }
      if (pSk&&Array.isArray(pSk.refunds)&&pSk.refunds.length) {
        (atkSk.refunds=atkSk.refunds||[]).push(...pSk.refunds);
        pSk.refunds.length=0;
      }
      if (mod.reverse && skill.reverseToken!==state.token) {state.token=skill.reverseToken;state.charges=V.reverse.hits;}
      const bossMult=(player.bossBuffUntil||0)>now?1.25:1;
      const blitzMult=now<(atkSk.blitzFrenzyUntil||0)?1.25:1;
      const base=stats(player.lv,player.augments,player.difficulty,player.mode==='pvp').damage*mod.damageScale*bossMult*blitzMult*this.evoMult(player,mod);
      let arenaClashFactor=1;
      if (this.bossRing&&player.meta&&player.meta.arenaClashRank>0) {
        let minBossD=Infinity;
        for (const b of this.enemies) if (b&&b.tier==='boss'&&b.hp>0&&!b.part) minBossD=Math.min(minBossD,Math.hypot(b.x-player.x,b.y-player.y));
        if (minBossD<Infinity) {
          const aRank=Math.min(3,Math.max(1,player.meta.arenaClashRank));
          const maxMult=[1,1.15,1.25,1.35][aRank]||1;
          const t=minBossD<=260?1:minBossD>=650?0:(650-minBossD)/(650-260);
          arenaClashFactor=1+(maxMult-1)*t;
        }
      }
      let mainHit=false;
      if (player.meta&&player.meta.orbitChargeRank>0) {
        const prevAt=atkSk.orbitChargeAt||now;
        const dtMs=Math.max(0,Math.min(250,now-prevAt));
        atkSk.orbitChargeAt=now;
        atkSk.orbitChargeReadyAt=atkSk.orbitChargeReadyAt||0;
        if (now>=atkSk.orbitChargeReadyAt) {
          atkSk.orbitChargeAcc=Math.min(3000,(atkSk.orbitChargeAcc||0)+dtMs);
          atkSk.orbitChargeStacks=Math.min(3,Math.floor(atkSk.orbitChargeAcc/1000));
        } else {
          atkSk.orbitChargeStacks=0;
        }
      }
      if (now<(atkSk.goldenFeverUntil||0)&&now>=(atkSk.goldenFeverVacAt||0)) {
        atkSk.goldenFeverVacAt=now+500;
        for (const o of this.orbs) if (o&&o.kind!=='capture') o.vac=true;
      }
      // Riposte: for 1s after a halved hit, sword hits deal +200%.
      const riposte=mod.riposte && now<(state.riposteUntil||0);
      // Berserk: x1.5 at 60% health or less, x2.5 at 30%, x4 at 10%.
      const berserk=!mod.berserk?1:player.hp<=(player.hpmax||100)*V.berserk.hp3?V.berserk.damage3:player.hp<=(player.hpmax||100)*V.berserk.hp2?V.berserk.damage2:player.hp<=(player.hpmax||100)*V.berserk.hp1?V.berserk.damage1:1;
      const brink=mod.brink && player.hp<=(player.hpmax||100)*V.brink.hpBelow;
      let firstBeat=mod.firstBeat && now>=(state.firstBeatReadyAt||0);
      const blades=bladePoses(player,this,now);this.attackSerial++;
      if (mod.own.boomerangTether) this.boomerangTether(player,id,mod,state,blades,now);
      this.batch19Attack(player,id,mod,state,blades,now);
      this.batch20Attack(player,id,mod,state,blades,now);
      this.batch22Attack(player,id,mod,state,blades,now);
      this.batch23Attack(player,id,mod,state,blades,now);
      this.batch30Attack(player,id,mod,state,blades,now);
      this.batch31Attack(player,id,mod,state,blades,now);
      if (mod.own.gravityGod||mod.own.mirrorGiant||mod.own.bladeTempest||mod.own.weaponThief||mod.own.clockHands||mod.own.spinBoomerang||mod.own.igniteFlameWave||mod.own.accelOverheat||mod.own.accelPhantomOrbit||mod.own.accelShieldSpin||(mod.synergy?.spinManiac>=4)) this.revolutions(player,state,mod,blades,now);
      const isExtraBladeName=name=>{
        if (name==='main'||name.includes('/')) return false;
        return !/^(turret|clone|orb)-/.test(name)&&!name.startsWith('sk-heart-')&&!/^sk-(miniMe|cloneMaster|shadowBlade)-/.test(name);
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
        const addVirtualBlades=(count,r)=>{
          extraBladeCount+=count;
          for (let i=0;i<count&&ebPoses.length<14;i++) {
            const ang=(now/400)+(i*Math.PI*2/count);
            ebPoses.push({x:player.x,y:player.y,sw_angle:ang,sw_r:r,sw_h:60});
          }
        };
        if (mod.own.ghostSpectralBlades&&now<(sk.ghostUntil||0)) addVirtualBlades(2,150);
        if (mod.own.healRadiantBlades&&now<(sk.healUntil||0)) addVirtualBlades(2,150);
        if (mod.own.bloodFuelCrimsonBlades&&now<(sk.bloodFuelUntil||0)) addVirtualBlades(2,150);
        if (mod.own.veilOrbitBlades&&now<(sk.veilUntil||0)) addVirtualBlades(3,140);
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
        let factor=caster?(turret?TURRET_DAMAGE*endlessFactor(mod)*(mod.own.workshopHeart?1+V.workshopHeart.bonus:1):1)*(turret&&(skill.thrust||skill.dash||skill.giant)?V.turretCommand.skillPower:1)*(skill.thrust ? skillDefs.thrust.damageScale*mod.pierce : skill.dash ? spellDefs.blink.damageScale*mod.momentumDamage : skill.giant ? skillDefs.giant.damageScale : 1)*(skill.fast?skillDefs.accel.damageScale||1:1):pose.power;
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
          const sawSpin=Math.max(0.5,(mod.spin||1)*(mod.synergy?.spinManiac>=9&&now<(ownerState.sk?.synSpinOverdriveUntil||0)?2:1));
          seen.set(e.id,now+Math.max(45,Math.round(V.chainsawMode.rehitMs/sawSpin)));
          if (seen.size>80) for (const [k,t] of seen) if (now>t) seen.delete(k);
          factor*=V.chainsawMode.power;
        }
        if (caster&&main&&mod.own.rpsSword&&Number.isSafeInteger(skill.rps)) factor*=V.rpsSword.damage*(skill.rps===2?V.rpsSword.daggerPower:1);
        if (caster&&main&&mod.own.zeroGravitySpin) factor*=1+V.zeroGravitySpin.damage;
        if (blade==='main'&&mod.own.discoBall) factor*=V.discoBall.hitDamage;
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
        if (caster&&(pose.thrustPhase||skill.thrust)&&mod.own.thousandSpears) factor*=V.thousandSpears.damageScale;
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
        // Orb and heart hits do not receive sword-only crit chance unless critConversion is owned.
        if (!sword&&!mod.own.critConversion&&mod.critChance>0) critChance-=mod.critChance;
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
        const ghostAmbush=sword&&mod.own.ghostCritAmbush&&hitTarget.ghostAmbushUntil>now&&(!hitTarget.ghostAmbushBy||hitTarget.ghostAmbushBy===id);
        if (ghostAmbush) hitTarget.ghostAmbushUntil=0;
        const orbitChargeReady=(blade==='main'||(blade==='heart'&&!skill.whirl&&!skill.thrust&&!skill.dash))&&player.meta&&player.meta.orbitChargeRank>0&&(ownerState.sk?.orbitChargeStacks||0)>0;
        const crit=!mod.own.steadyDeal&&(player.metaCritBuffUntil>now||orbitChargeReady||guaranteed||chaosCrit||ghostAmbush||shadowed||prism===0||chase||resonant||tpStrike||(critChance>0&&this.random()<critChance));
        let superMult=1,superHit=false;
        if (crit) {
          superHit=!!(mod.own.superCrit&&this.random()<V.superCrit.chance);
          if (superHit) superMult=V.superCrit.damage;
          const bladeCritDamage=(satellite?V.resonanceSatellite.critDamage:0)+(revCrit?V.reverseCrit.critDamage:0)+(ghostAmbush?V.ghostCritAmbush.critDamage:0);
          factor*=this.critMultiplier(hitTarget,ownerState,mod,critChance,now,bladeCritDamage,id)*superMult;
          this.applySwordCritStatus(hitTarget,player,ownerState,mod,now,sword);
          // A resonant crit never opens a new window, or the blades would keep guaranteeing each other.
          if (satellite&&!resonant) ownerState.resonance={until:now+V.resonanceSatellite.windowMs,used:new Set([local])};
          if (mod.own.weakSpot) e.exposedUntil=now+V.weakSpot.exposedMs*superMult;
        }
        const isExtraBlade=sword&&!main&&!blade.includes('/')&&!/^(turret|clone|orb)-/.test(blade)&&!local.startsWith('sk-heart-')&&!/^sk-(miniMe|cloneMaster|shadowBlade)-/.test(local);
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
        // 원심 연장: 회전 가속 중 검의 바깥쪽 절반 / 거검 파쇄: 거대 검 동안 지운 투사체만큼.
        const accelOuterMult=sword&&blade==='main'&&mod.own.accelCentrifugalReach&&skill.fast&&tipBlade&&!handleAt(.5)?1+V.accelCentrifugalReach.outerDamage:1;
        const giantCleaveMult=sword&&blade==='main'&&mod.own.giantProjectileCleave&&skill.giant?this.batch35CleaveFactor(ownerState.sk,now):1;
        if (accelOuterMult!==1) factor*=accelOuterMult;
        if (giantCleaveMult!==1) factor*=giantCleaveMult;
        if (sword&&arenaClashFactor>1) factor*=arenaClashFactor;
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
        const baseSource=source?'skill:turret'
          :(blade==='boomerang'||local.startsWith('sk-boomSwarm-')||local.startsWith('sk-boomSat-')||(coreBlade&&mod.own.boomerangMain&&skill.mainThrow===true))?'skill:boomerang'
          :(blade==='twin'||local.startsWith('sk-reverseTwin-'))?'skill:twinBlade'
          :blade==='revMirror'?'skill:reverse'
          :blade==='main'?(skill.dash?'skill:blink':skill.thrust?'skill:thrust':skill.whirl?'skill:reverse':'sword')
          :'blade';
        const giantMult=skill.giant?(caster&&!skill.thrust&&!skill.dash
          ?(mod.own.fixedGiantBlade&&main?V.fixedGiantBlade.power:skillDefs.giant.damageScale)
            *(main&&mod.own.tipWeight&&!inner?1+V.tipWeight.damage:1)
            *(specialist==='giant'?V.originSpecialist.damage:1)
            *giantCleaveMult
          :(!caster&&/^(twin|storm)/.test(local)?1.33*(specialist==='giant'?V.originSpecialist.damage:1):1)):1;
        const accelMult=caster&&skill.fast?(skillDefs.accel.damageScale||1)*accelOuterMult:1;
        const buffExcess=[];
        if (giantMult>1) buffExcess.push(['skill:giant',giantMult-1]);
        if (accelMult>1) buffExcess.push(['skill:accel',accelMult-1]);
        const flags=main?{}:{blade};
        if (buffExcess.length) {
          const totalMult=(giantMult>1?giantMult:1)*(accelMult>1?accelMult:1);
          const baseShare=1/totalMult,extraShare=1-baseShare;
          const excessSum=buffExcess.reduce((s,b)=>s+b[1],0);
          flags.logSplit=[[baseSource,baseShare],...buffExcess.map(([k,ex])=>[k,extraShare*ex/excessSum])];
        } else if (baseSource!=='sword'&&baseSource!=='blade') {
          flags.logSource=baseSource;
        }
        if (crit) flags.crit=true;if (superHit) flags.superCrit=true;
        if(basicSword)flags.saberImpact=true;
        if(bladeContact)flags.bladeContact=bladeContact;
        const swordBonus=sword&&mod.own.heavySwing?V.heavySwing.damage:0;
        const pushX=e.pushVx||0,pushY=e.pushVy||0;
        const parry=blade==='main'&&mod.own.godParry&&this.godParryReady(hitTarget,now);
        const landed=this.damageEnemy(e,damage,id,{...impact,canDeflectSpin:blade==='main'&&!skill.mainThrow,nx:dx/distance,ny:dy/distance,thrust:caster&&skill.thrust,thrustToken:pose.thrustToken,skillSword:caster&&!!(skill.thrust||skill.dash||skill.whirl||skill.giant||skill.twin),sweep:true,critRolled:true,flags,blade,sword,swordBonus,tip,angle:pose.sw_angle},now);
        if (landed&&(basicSword||blade==='main')) mainHit=true;
        if (landed&&orbitChargeReady&&(ownerState.sk?.orbitChargeStacks||0)>0) {
          const osk=ownerState.sk,stacks=osk.orbitChargeStacks;
          const oRank=Math.min(3,Math.max(1,player.meta.orbitChargeRank));
          const wavePow=stacks*([0,0.25,0.333,0.40][oRank]||0.25);
          const waveAng=Math.atan2(-Math.cos(pose.sw_angle),-Math.sin(pose.sw_angle));
          this.zones.push({id:`z-${++this.sequence}`,owner:id,skill:'orbitCharge',look:'thrust',tag:'orbitChargeWave',shape:'line',x:player.x,y:player.y,angle:waveAng,len:320,w:48,born:now,armAt:now,nextAt:now,ticksLeft:1,until:now+240,power:wavePow,base,hitIds:new Set(),aug:true});
          osk.orbitChargeStacks=0;osk.orbitChargeAcc=0;osk.orbitChargeReadyAt=now+1500;
        }
        if(landed&&basicSword&&hitTarget.hp>0&&mod.own.originFrost)this.applyStatus(hitTarget,{slow:[1-V.originFrost.slow,V.originFrost.durationMs]},now,id,0);
        if (landed&&blade==='main'&&mod.own.discoBall&&hitTarget.hp>0) {
          const v=V.discoBall;
          this.applyStatus(hitTarget,{stun:v.hitStunMs},now,id,0);
          if (!hitTarget.fixed&&!TYPES[hitTarget.type].fixed) {
            const mass=Math.max(.5,hitTarget.mass||1),k=v.hitPush*this.domScale(id)*(hitTarget.tier==='boss'?.35:1)/mass;
            hitTarget.pushVx=(hitTarget.pushVx||0)+(dx/distance)*k;
            hitTarget.pushVy=(hitTarget.pushVy||0)+(dy/distance)*k;
          }
        }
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
        if (landed&&main&&mod.synergy?.spinManiac>=4&&(mod.own.chainsawMode||mod.own.focusArc||(mod.own.spiralDrill&&skill.drill===true))) {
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
          const skt=this.sk(ownerState),tCap=this.stackCap(V.turretOverclock.maxStacks,mod);skt.turretStacks=skt.turretStacks||{};
          if (this.icd(skt,'turretOc:'+tKey,150,now)) skt.turretStacks[tKey]=Math.min(tCap,(skt.turretStacks[tKey]||0)+Math.max(1,this.stackStep(skt,'turretOverclock',1,mod)));
          if (skt.flags) (skt.flags.turretOc=skt.flags.turretOc||{})[tKey]=skt.turretStacks[tKey];
          if (skt.turretStacks[tKey]>=tCap&&this.icd(skt,'turretPulse:'+tKey,V.turretOverclock.pulseMs,now)) {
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
          if (landed&&mod.own.thrustLanceClear) {
            const sk=this.sk(ownerState),tk=pose.thrustToken||0;
            if (sk.lanceBlastToken!==tk) {
              sk.lanceBlastToken=tk;
              const len=Math.round(skillDefs.thrust.distance*mod.reach),ang=pose.sw_angle||player.sw_angle||0;
              const bx=player.x-Math.sin(ang)*len,by=player.y-Math.cos(ang)*len;
              this.zones.push({id:`z-${++this.sequence}`,owner:id,skill:'thrust',look:'ringBurst',tag:'thrustLanceBlast',shape:'circle',x:bx,y:by,r:V.thrustLanceClear.blastRadius,born:now,armAt:now,nextAt:now,ticksLeft:1,until:now+260,power:V.thrustLanceClear.blastPower,base,hitIds:new Set(),aug:true});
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
        if (landed&&sword&&player.equippedSkin) this.skinSwordLanded(player,id,ownerState,hitTarget,base,crit,now);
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
        if (main && skill.giant && e.hp>0 && invMass>0 && !(mod.own.tipWeight&&inner)) {
          const {knockback,staggerMs}=skillDefs.giant;
          const push=knockback*invMass*(mod.own.fixedGiantBlade?V.fixedGiantBlade.knockbackScale:1);
          e.pushVx=(e.pushVx||0)+dx/distance*push;
          e.pushVy=(e.pushVy||0)+dy/distance*push;
          e.staggerUntil=Math.max(e.staggerUntil||0,now+staggerMs);
        }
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
            if (other.id!==e.id && other.hp>0 && Math.hypot(other.x-at.x,other.y-at.y)<V.quake.radius+(other.r||0)) this.damageEnemy(other,Math.round(base*V.quake.power),id,{flags:{shock:true}},now);
          });
        }
        if (solid&&mod.own.wallRebound&&e.hp>0&&invMass>0) this.batch22Rebound(e,pushX,pushY);
        const dpx=(e.pushVx||0)-pushX,dpy=(e.pushVy||0)-pushY,pushed=Math.abs(dpx)+Math.abs(dpy)>1;
        if (pushed&&e.hp>0) {
          const domMult=mod.synergy?.dominator>=2?(mod.controlScale||1):1;
          const kbMult=domMult*(1+(mod.cartoonKnockback||0))-1;
          if (kbMult>0) {e.pushVx+=dpx*kbMult;e.pushVy+=dpy*kbMult;}
          if (mod.synergy?.dominator>=4) e.dominatedUntil=Math.max(e.dominatedUntil||0,Math.max(now,e.staggerUntil||0)+1500);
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
        if (this.variantCores&&this.variantCores.length&&player.meta&&player.meta.variantCoreRank>0) {
          for (let ci=this.variantCores.length-1;ci>=0;ci--) {
            const c=this.variantCores[ci];
            if (!c||now>=c.until) {this.variantCores.splice(ci,1);continue;}
            if (c.x+24<minX||c.x-24>maxX||c.y+24<minY||c.y-24>maxY) continue;
            const probe={x:c.x,y:c.y,r:24};
            if (!weapons.some(w=>playerBladeHits(w,probe))) continue;
            if (!this.icd(atkSk,'variantCore',400,now)) break;
            this.variantCores.splice(ci,1);
            const vRank=Math.min(3,Math.max(1,player.meta.variantCoreRank));
            const coreDmg=Math.max(1,Math.round(base*([0,1.0,1.3,1.6][vRank]||1.0)));
            for (const foe of [...this.enemies]) {
              if (!foe||foe.hp<=0||foe.part||foe.spawnUntil>now||now<(foe.invulnUntil||0)) continue;
              const dist=Math.hypot(foe.x-c.x,foe.y-c.y);
              if (dist<=190+(foe.r||0)) {
                this.damageEnemy(foe,coreDmg,id,{flags:{aug:'variantCore',shock:true}},now);
                if (c.axis==='element'&&foe.hp>0) {
                  if (c.kind==='fire') this.burn(foe,id,Math.max(1,Math.round(coreDmg*0.25)),now,3000);
                  else if (c.kind==='frost') this.applyStatus(foe,{slow:[0.55,2500]},now,id,0);
                  else {this.applyStatus(foe,{slow:[0.75,2500]},now,id,0);this.bleed(foe,id,Math.max(1,Math.round(coreDmg*0.2)),now,3000);}
                }
              }
              if (c.axis==='space'&&foe.hp>0&&!foe.fixed&&!TYPES[foe.type].fixed&&foe.type!=='segment'&&dist<=260+(foe.r||0)) {
                const dx=foe.x-c.x,dy=foe.y-c.y,d=dist||1;
                foe.x-=dx*0.35;foe.y-=dy*0.35;
                const k=820*(foe.tier==='boss'?0.3:1)/Math.max(0.5,foe.mass||1);
                foe.pushVx=(foe.pushVx||0)+(dx/d)*k;foe.pushVy=(foe.pushVy||0)+(dy/d)*k;
                foe.staggerUntil=Math.max(foe.staggerUntil||0,now+300);
              }
            }
            if (c.axis==='element') {
              this.zones.push({id:`z-${++this.sequence}`,owner:id,skill:'variantCore',look:'ringBurst',tag:'variantCoreElement',shape:'circle',x:c.x,y:c.y,r:190,born:now,armAt:now,nextAt:now+9999,ticksLeft:0,until:now+320,power:0,base:0,hitIds:new Set(),aug:true});
            } else if (c.axis==='space') {
              this.zones.push({id:`z-${++this.sequence}`,owner:id,skill:'variantCore',look:'ringBurst',tag:'variantCoreSpace',shape:'circle',x:c.x,y:c.y,r:260,born:now,armAt:now,nextAt:now+9999,ticksLeft:0,until:now+320,power:0,base:0,hitIds:new Set(),aug:true});
            } else {
              const shared=new Set(),aPow=[0,0.7,0.9,1.1][vRank]||0.7;
              for (const ang of [0,Math.PI/2,Math.PI,Math.PI*1.5]) {
                this.zones.push({id:`z-${++this.sequence}`,owner:id,skill:'variantCore',look:'thrust',tag:'variantCoreAgile',shape:'line',x:c.x,y:c.y,angle:ang,len:280,w:38,born:now,armAt:now,nextAt:now,ticksLeft:1,until:now+240,power:aPow,base,hitIds:shared,aug:true});
              }
              atkSk.variantCoreSpinUntil=now+3000;
            }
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
          else if (now-state.touching.get(key)>=(this.batch19Rehit(blade,mod,poses,state,now)||this.batch20Rehit(blade,mod,poses)||this.batch31Rehit(blade,mod,poses)||(blade==='sk-bodyBlade-0'?V.bodyBlade.intervalMs:blade==='main'&&mod.own.chainsawMode?Math.max(45,Math.round(V.chainsawMode.rehitMs/Math.max(0.5,(mod.spin||1)*(mod.synergy?.spinManiac>=9&&now<(state.sk?.synSpinOverdriveUntil||0)?2:1)))):REHIT_MS))) {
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
        const twinParry=orb<0&&mod.own.twinBladeParry&&blade.split('/').pop()==='twin';
        const cauter=orb<0&&blade==='main'&&mod.own.igniteCauterize&&now<(state.igniteUntil||0);
        // 전리품 무기는 적 탄을 막지 못한다.
        if (/^sk-loot[A-Z]/.test(blade.split('/').pop())) continue;
        const cleave=orb<0&&blade==='main'&&mod.own.giantProjectileCleave&&poses.some(q=>q.skillState&&q.skillState.giant);
        if (orb<0&&!whirling&&!windbreak&&!twinParry&&!cauter&&!cleave&&!mod.parry&&!mod.own.shards&&!mod.own.reflexSplit&&!this.projectiles.some(s=>s.owner==='enemy'&&s.swattable&&s.until>now)) continue;
        for (const s of this.projectiles) {
          if (s.owner!=='enemy' || s.until<=now) continue;
          const weapon=shotBladePose(s),sr=weapon?Math.hypot(weapon.length,weapon.width)/2:s.r||0;
          if (s.x+sr<minX||s.x-sr>maxX||s.y+sr<minY||s.y-sr>maxY) continue;
          const sturdy=s.unblockable || s.kind==='spitRed' || s.kind==='sickle' || s.kind==='wheel' || s.sourceType==='spitter:shot';
          const veilClear=mod.own.veilShotClear&&state.sk&&state.sk.veilUntil>now;
          if (orb<0&&!whirling&&!windbreak&&!veilClear&&!twinParry&&!cauter&&!cleave&&!mod.parry&&!mod.own.shards&&!mod.own.reflexSplit&&!s.swattable) continue;
          if (orb>=0&&sturdy) continue;
          if (orb<0&&sturdy&&(!mod.own.shards||s.shardedBy===id)) continue;
          if (orb<0&&!mod.parry&&!s.swattable&&s.shardedBy===id) continue;
          const hitShot=weapons.some(pose=>playerWeaponHitsShot(pose,s,weapon));
          if (!hitShot) continue;
          if (orb>=0) {
            this.swatShot(s,id,player,mod,base,now);
            if (mod.own.reflectOrbs&&mod.parry&&s.owner==='player') s.damage=Math.round(s.damage*(1+V.reflectOrbs.bonusPower));
            else this.popOrb(state,orbs,orb,now);
            break;
          }
          if (whirling&&!sturdy) {this.batch30Reflect(s,id,base,now,mod);continue;}
          if (twinParry&&!sturdy) {
            const v=V.twinBladeParry,flags=this.sk(state).flags;
            this.reward(id).hits.push({id:s.id,x:s.x,y:s.y,damage:0,deflect:true});
            this.reflectShot(s,id,now,mod,{vx:-s.vx*v.speedScale,vy:-s.vy*v.speedScale,damage:Math.max(1,Math.round(base*v.reflectPower)),until:now+v.flightMs,hitIds:[],crit:!!mod.own.deadlyReflect,returnAt:0,land:null,homing:0,pierce:false,swattable:false});
            flags.twinExtend=Math.min(v.maxExtendMs,(flags.twinExtend||0)+v.extendMs);
            continue;
          }
          if (cleave&&!sturdy) {this.clearShot(s,id,now);this.reward(id).hits.push({id:s.id,x:s.x,y:s.y,damage:0,deflect:true});this.batch35Cleave(state.sk,now);continue;}
          if (cauter&&!sturdy) {this.clearShot(s,id,now);this.reward(id).hits.push({id:s.id,x:s.x,y:s.y,damage:0,deflect:true,burn:true});continue;}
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
      if (mainHit&&player.meta&&player.meta.orbitChargeRank>0&&!(atkSk.orbitChargeStacks>0)) atkSk.orbitChargeAcc=0;
      const rallyDealt=this.dealtBy.get(id)||0;
      if (rallyDealt>0&&atkSk.bloodRallyPool>0&&now<(atkSk.bloodRallyUntil||0)) {
        const recover=Math.min(atkSk.bloodRallyPool,Math.max(1,Math.round(rallyDealt*0.25)));
        atkSk.bloodRallyPool-=recover;
        if (pSk) pSk.bloodRallyPool=Math.max(0,atkSk.bloodRallyPool);
        const r=this.reward(id);
        if (r) r.heal=(r.heal||0)+recover;
        if (atkSk.bloodRallyPool<=0&&this.icd(atkSk,'bloodRally',4000,now)) {
          atkSk.bloodRallyPool=0;atkSk.bloodRallyUntil=0;atkSk.bloodRallyMax=0;
          if (pSk) {pSk.bloodRallyPool=0;pSk.bloodRallyUntil=0;pSk.bloodRallyMax=0;}
          const waveDmg=Math.max(1,Math.round(base*1.40));
          for (const foe of [...this.enemies]) {
            if (!foe||foe.hp<=0||foe.part||foe.spawnUntil>now||now<(foe.invulnUntil||0)) continue;
            const dx=foe.x-player.x,dy=foe.y-player.y,dist=Math.hypot(dx,dy);
            if (dist>220+(foe.r||0)) continue;
            this.damageEnemy(foe,waveDmg,id,{flags:{aug:'bloodRally',shock:true},nx:dist?dx/dist:1,ny:dist?dy/dist:0},now);
            if (foe.hp>0&&!foe.fixed&&!TYPES[foe.type].fixed&&foe.type!=='segment') {
              const k=700*(foe.tier==='boss'?0.3:1)/Math.max(0.5,foe.mass||1);
              foe.pushVx=(foe.pushVx||0)+(dist?dx/dist:1)*k;foe.pushVy=(foe.pushVy||0)+(dist?dy/dist:0)*k;
              foe.staggerUntil=Math.max(foe.staggerUntil||0,now+260);
            }
          }
          this.zones.push({id:`z-${++this.sequence}`,owner:id,skill:'bloodRally',look:'ringBurst',tag:'bloodRallyWave',shape:'circle',x:player.x,y:player.y,r:220,born:now,armAt:now,nextAt:now+9999,ticksLeft:0,until:now+280,power:0,base:0,hitIds:new Set(),aug:true});
        }
      }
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
      const heal=Math.round((otherHeal+breathHeal)*healScale)+extra.heal+(result.heal||0);
      const healFeedback=mod.breather ? heal : Math.round(otherHeal*healScale)+extra.heal+(result.heal||0);
      return {hits:result.hits,kills,xp:result.xp,thrustKills:result.thrustKills,bossKill:!!result.bossKill,shieldGained:mod.spoils ? Math.round(kills*V.spoils.shield*(1+(mod.stackRate||0))*(player.hpmax||100)) : 0,
        heal,healFeedback,augmentProgress:augmentProgress(this,player,mod,this.sk(state),now),
        augmentBuffs:augmentBuffs(this,player,state,mod,this.sk(state),now),
        bloodRallyPool:now<(atkSk.bloodRallyUntil||0)?(atkSk.bloodRallyPool||0):0,
        bloodRallyMax:now<(atkSk.bloodRallyUntil||0)?(atkSk.bloodRallyMax||0):0,
        orbitChargeStacks:atkSk.orbitChargeStacks||0,
        shield:extra.shield,shieldMs:extra.shieldMs,shieldCap:extra.shieldCap,shieldAdd:extra.shieldAdd,hpCost:extra.hpCost,refunds:extra.refunds,cooldownSync:extra.cooldownSync,flags:extra.flags,marks:result.marks||[],wallPassageMs:result.wallPassageMs,
        originEscapeUntil:result.originEscapeUntil,skinTrait:this.skinTraitState(player,state,now),
        readyMarks:readyMarksState(mod,atkSk,now),
        dashInvulnerableUntil:state.sk&&state.sk.dashInvulnerableUntil||0,overdriveRefund:state.sk&&state.sk.overdrive&&state.sk.overdrive.until>now?state.sk.overdrive.spent:0,turrets:turretResults,mini:extra.mini,ward:extra.ward,...(orbs?{orbs:orbs.up.slice()}:{})};
    },
    // 지우개 검: a blade touching an enemy shot, ground hazard, stake or egg wipes one of them.
    erase(player,state,poses,weapons,now) {
      const sk=this.sk(state),v=V.eraserSword;
      if (now<(sk.eraseAt||0)) return;
      const id=String(player._id),r=player.r||25,last=poses.length-1,samples=[poses[last],poses[last>>1]];
      const probe=q=>({x:q.x??player.x,y:q.y??player.y,r,sw_angle:q.sw_angle,sw_r:q.sw_r,sw_w:q.sw_w,sw_h:q.sw_h});
      const weaponSamples=[weapons[last],weapons[last>>1]];
      const grow=(v.reach-1)*(poses[last].sw_h||0),wide=q=>({x:q.x,y:q.y,r:(q.r||0)+grow});
      const eMod=modifiers(player.augments);
      const done=()=>{sk.eraseAt=now+v.intervalMs;const g=Math.max(1,this.stackStep(sk,'eraserSword',1,eMod)),cap=this.stackCap(v.max,eMod);sk.erase=(sk.erase||[]).filter(t=>t>now).concat(Array(g).fill(now+v.durationMs)).slice(-cap);};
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
    },
    // 핵폭발 연쇄: a kill blows up after a short delay; a blast that kills sets off a bigger one, a few times over.
    queueNuke(e,credit,killer,mod,depth,boost,now) {
      const v=V.nukeChain;
      if (depth>v.chains) return;
      const list=this.nukes||(this.nukes=[]);
      if (list.length>=120) return;
      list.push({at:now+v.delayMs,x:e.x,y:e.y,enemyId:e.id,credit,killer,mod,depth,boost});
    },
    nukeTick(now) {
      const list=this.nukes;
      if (!list||!list.length) return;
      const due=list.filter(x=>now>=x.at);
      this.nukes=list.filter(x=>now<x.at);
      for (const item of due) this.nukeAt(item,now);
    },
    nukeAt(item,now) {
      const v=V.nukeChain,{x,y,enemyId,credit,killer,mod,depth,boost}=item;
      const demo=mod.synergy?.demolitionist||0,dScale=demo>=2?mod.explosionDamageScale:1,rScale=demo>=2?mod.explosionRadiusScale:1;
      const k=v.scale**depth,radius=v.radius*k*rScale,amount=Math.round(stats(killer?.lv||1,killer?.augments||[],killer?.difficulty,killer?.mode==='pvp').damage*mod.damageScale*v.power*k*boost*dScale),r=this.reward(credit);
      if (r) r.hits.push({id:`${enemyId}-nuke-${depth}`,x,y,damage:0,burst:'corpseBlast',r:radius});
      for (const other of [...this.enemies]) if (other.id!==enemyId&&other.hp>0&&Math.hypot(other.x-x,other.y-y)<radius+other.r) {
        this.damageEnemy(other,amount,credit,{critRolled:true,flags:{shock:true,aug:'nuke',nuke:depth}},now);
        if (demo>=4&&other.hp>0) this.applyDemoHit(other,{owner:credit},mod,now);
      }
      if (demo>=6&&killer) this.onDemoExplosion(credit,killer,mod,this.sk(this.combatState(credit,killer.lv||1)),{x,y},Math.round(radius),v.power*k*boost*dScale,now,depth>0?{demoEcho:true}:null);
    },
    queueEcho(e,amount,credit,now,isSword=false) {
      const v=V.painEcho;
      if (!credit||!(amount>0)||e.hp<=0) return;
      const part=Math.max(1,Math.round(amount*v.share));
      if (e.painEcho&&e.painEcho.echoes.length) {
        e.painEcho.credit=credit;
        for (const item of e.painEcho.echoes) item.amount+=part;
        if (isSword) {
          this.triggerEchoHit(e,now);
          if (e.painEcho&&e.painEcho.echoes.length) {
            for (let i=0;i<e.painEcho.echoes.length;i++) e.painEcho.echoes[i].at=now+(i+1)*v.delayMs;
          }
        }
        return;
      }
      const echoes=[];
      for (let i=1;i<=v.echoes;i++) echoes.push({at:now+i*v.delayMs,amount:part});
      e.painEcho={credit,echoes,total:v.echoes,done:0,born:now};
    },
    triggerEchoHit(e,now) {
      const v=V.painEcho,pe=e.painEcho;
      if (!pe||!pe.echoes.length||e.hp<=0) return false;
      const x=pe.echoes.shift();
      pe.done+=1;
      pe.plungeIdx=pe.done-1;
      pe.plungeAt=now;
      const isLast=pe.echoes.length===0;
      this.damageEnemy(e,x.amount,pe.credit,{critRolled:true,flags:{aug:'painEcho',echoLast:isLast}},now);
      if (isLast&&e.hp>0) {
        const mod=this.modOf(pe.credit);
        const stunMs=Math.round((v.stunMs||1000)*this.domScale(pe.credit,mod));
        if (e.tier!=='boss') this.cancelDash(e,now);
        e.stunUntil=Math.max(e.stunUntil||0,now+stunMs);
        this.markDom(e,pe.credit,e.stunUntil,mod);
      }
      return true;
    },
    echoTick(now) {
      for (const e of this.enemies) {
        const pe=e.painEcho;
        if (!pe) continue;
        if (e.hp<=0) {delete e.painEcho;continue;}
        while (e.painEcho&&e.painEcho.echoes.length&&now>=e.painEcho.echoes[0].at) {
          if (!this.triggerEchoHit(e,now)) break;
        }
        if (e.painEcho&&!e.painEcho.echoes.length&&now>=(e.painEcho.plungeAt||0)+260) {
          delete e.painEcho;
        }
      }
    },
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
    },
    swordCritBonus(e,state,mod,now) {
      const execute=mod.own.critExecute&&e.hp<=e.hpmax*V.critExecute.hpBelow?V.critExecute.chance:0;
      const rhythm=mod.own.critRhythmCross&&now<(state.sk?.crossCritUntil||0)?V.critRhythmCross.critChance:0;
      return execute+rhythm;
    },
    critMultiplier(e,state,mod,chance,now,bladeBonus=0,ownerId) {
      const focus=mod.synergy?.crit>=4&&now<(state?.sk?.critFocusUntil||0)?(mod.synergy.crit>=9?1.8:1.3):1;
      const exhaust=mod.own.exhaustCritPunish&&e.exhaustUntil>now?V.exhaustCritPunish.critDamage:0;
      const veil=mod.own.veilCritEdge&&now<(state?.sk?.veilUntil||0)?V.veilCritEdge.critDamage:0;
      const parry=mod.own.parryCritCounter&&now<(state?.sk?.parryCritUntil||0)?V.parryCritCounter.critDamage:0;
      const excess=Math.max(0,chance-1)*(.5+(mod.own.overCrit?V.overCrit.damage:0));
      return (mod.critDamage+exhaust+veil+parry+excess+bladeBonus+this.batch35CritDamage(e,state,mod,now,ownerId))*focus;
    },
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
    },
    swordCritEffects(id,player,state,mod,e,now,superMult) {
      if (mod.own.critRhythmCross) this.batch24CritRhythm(state,now);
      if (mod.own.bleedingEdge&&e.hp>0) this.bleed(e,id,Math.round(stats(player.lv,player.augments,player.difficulty,player.mode==='pvp').damage*V.bleedingEdge.power),now,V.bleedingEdge.durationMs);
      if (mod.own.critHarvest) this.sk(state).refunds.push({longest:true,ms:V.critHarvest.refundMs*superMult});
    },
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
    },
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
        if (mod.own.igniteStackingBurn) this.batch35IgniteStack(e,id,now);
      }
      if (mod.own.igniteSolarBlade&&e.hp>0) {
        this.burn(e,id,Math.max(1,Math.round(base*spellDefs.ignite.burnPower*(now<(state.igniteUntil||0)?V.igniteSolarBlade.burnMult:V.igniteSolarBlade.passiveBurnScale))),now,spellDefs.ignite.burnMs);
      }
    },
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
    },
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
        const domTier=mod.synergy?.dominator||0,domCtrl=domTier>=2?(mod.controlScale||1):1,kbCtrl=domCtrl*(1+(mod.cartoonKnockback||0));
        const stunMs=Math.round(V.critShock.stunMs*domCtrl*superMult);
        e.pushVx=(e.pushVx||0)+nx*V.critShock.push*kbCtrl*invMass*superMult;e.pushVy=(e.pushVy||0)+ny*V.critShock.push*kbCtrl*invMass*superMult;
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
    },
    breathe(id,player,state,mod,now) {
      const cap=hpCap(player.hpmax||100,player.augments);
      if ((player.hp||0)>=cap) {state.regenAt=0;return 0;}
      if (!state.regenAt) {state.regenAt=now;return 0;}
      const seconds=Math.floor((now-state.regenAt)/1000);
      if (seconds<1) return 0;
      state.regenAt+=seconds*1000;
      const rate=(mod.breather?V.breather.regen:.01)+(mod.own.tidy?V.tidy.regen:0);
      return Math.round((player.hpmax||100)*rate*Math.min(seconds,5));
    },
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
      if (!combo && burst.kind!=='aftershock' && Math.hypot(burst.x-origin.x,burst.y-origin.y)>(source?1:400)) return;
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
        const specialistCut=mod.originSpecialistSkill==='blink'&&V.originSpecialist?V.originSpecialist.cooldownCut:0;
        state.burstAt.blinkStrike=now+cooldownSync.computeCooldownGap({id:'blink',baseCd,skillCdMult:mod.blinkCooldown,isQ:false,mod,sk,player,now,rules,V,hasRefund:hasBlinkRefund,charged:!!mod.own.blinkCharge,specialistCut});
      }
      const follow=burst.kind==='aftershock'&&source===undefined&&mod.own.followingAftershock;
      if (follow) burst={...burst,x:player.x,y:player.y};
      const id=String(player._id),isSlam=burst.kind==='slam',charged=isSlam&&burst.charged===true&&mod.own.chargedSlam;
      if(mod.originSpecialistSkill==='slam'&&(isSlam||burst.kind==='aftershock')) scale*=V.originSpecialist.damage;
      const viewTime=isSlam&&!combo&&Number.isFinite(burst.vt)
        ?Math.min(now,Math.max(now-REWIND_MS,burst.vt)):null;
      const demo=mod.synergy?.demolitionist||0,dScale=demo>=2?mod.explosionDamageScale:1,rScale=demo>=2?mod.explosionRadiusScale:1;
      const radius=(combo&&combo.radius?combo.radius:spec.radius)*(charged?V.chargedSlam.radiusScale:1)*(isSlam&&mod.own.wideSlam?1+V.wideSlam.radius:1);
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
        this.damageEnemy(e,Math.round(base*power*scale*center*slamHit.mult),id,{flags:{shock:true,logSource:isSlam?'skill:slam':`aug:${burst.kind}`}},now);
        if(isSlam&&e.hp>0)this.applyStatus(e,{slow:[spec.slow,spec.slowMs]},now,id,base);
        if (isSlam&&mod.own.slamLaunch&&e.hp>0&&e.tier!=='boss'&&!e.part&&!(TYPES[e.type].fixed||e.fixed)&&!e.launch) {this.batch31Launch(e,id,now);continue;}
        if (demo>=4&&e.hp>0) this.applyDemoHit(e,{owner:id},mod,now);
        if (slamHit.pull&&e.hp>0&&!(TYPES[e.type].fixed||e.fixed)) this.batch24Pull(e,dx,dy,distance,now,mod);
        else if (spec.push && e.hp>0 && !(TYPES[e.type].fixed||e.fixed)) {
          if (isSlam&&e.tier!=='boss'&&!e.part&&DASH_PHASES.has(e.phase)) this.cancelDash(e,now);
          const n=distance||1,invM=1/Math.max(.5,e.mass||TYPES[e.type].mass||1);
          const domTier=mod.synergy?.dominator||0,domCtrl=(domTier>=2?(mod.controlScale||1):1)*(1+(mod.cartoonKnockback||0));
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
      if (isSlam&&source===undefined&&!(combo&&combo.noLand)) this.batch24SlamLand(player,id,state,mod,burst,reach,now);
      if (demo>=6) this.onDemoExplosion(id,player,mod,this.sk(state),{x:burst.x,y:burst.y},reach,power*scale,now,burst.kind==='aftershock'?{demoEcho:true}:null);
    },
  });
}
module.exports = {install, orbIndex, BLADE_POWER};
