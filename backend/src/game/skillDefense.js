// Incoming damage, shields, reflection and defensive ticks.
// Installed onto EnemyArena.prototype by skillEngine.js, which injects the shared helpers.
const rules=require('../../../frontend/src/gameRules');
const {modifiers,PLAYER_BASE}=rules,V=rules.AUGMENT_VALS;

const methods=({H,near,wardMs,wardOn,crossedWall})=>({
  // 유체화 강타 and 불굴의 반격 pay out when the ghost / the oath runs out.
  endOfEffects(p,id,sk,mod,now){
    if (sk.accelBurst) this.accelBurstTick(p,id,sk,mod,now);
    if (sk.later&&sk.later.length) {
      const due=sk.later.filter(l=>now>=l.at);
      if (due.length) {sk.later=sk.later.filter(l=>now<l.at);for (const l of due) l.run(now);}
    }
    if (sk.carry) this.carryTick(p,sk,now);
    if (sk.overdrive) this.overdriveTick(p,sk,now);
    const gs=sk.ghostSlam;
    if (gs) {
      if (now<gs.until) {gs.dist+=Math.min(300,Math.hypot(p.x-gs.lx,p.y-gs.ly));gs.lx=p.x;gs.ly=p.y;}
      else {
        sk.ghostSlam=null;
        const v=V.ghostSlam,power=v.power*Math.min(1,gs.dist/v.fullDistance);
        if (mod.own.ghostSlam&&power>.05) this.zones.push({id:`z-${++this.sequence}`,owner:id,skill:'ghostSlam',look:'ghostSlam',shape:'circle',x:p.x,y:p.y,r:v.radius,born:now,armAt:now,nextAt:now,ticksLeft:1,until:now+300,power,
          base:this.skillBase(p,mod,sk,now),hitIds:new Set(),aug:true});
      }
    }
    if (sk.oathReturnUntil&&now>=sk.oathReturnUntil) {
      const blocked=sk.oathBlocked||0,v=V.oathReturn,base=this.skillBase(p,mod,sk,now);
      sk.oathReturnUntil=0;sk.oathBlocked=0;
      if (mod.own.oathReturn&&blocked>0&&base>0) this.zones.push({id:`z-${++this.sequence}`,owner:id,skill:'oathReturn',look:'oathReturn',shape:'circle',x:p.x,y:p.y,r:v.radius,born:now,armAt:now,nextAt:now,ticksLeft:1,until:now+300,
        power:Math.min(v.cap,blocked*v.share/base),base,hitIds:new Set(),aug:true});
    }
  },
  // 몸통 박치기: a body touch during a dash or blink shoves the enemy and cancels the contact hit.
  bodyBash(players,event,now){
    const player=players.find(p=>String(p._id)===event.id),state=this.attackState.get(event.id),sk=state&&state.sk;
    if (!player||!sk) return false;
    const mod=modifiers(player.augments);
    if (sk.bumperActive) {
      const e=this.enemies.find(x=>x.id===event.sourceId);
      if (e&&e.hp>0) this.bumperCarRam(player,event.id,sk,mod,e,now);
      return true;
    }
    const inWindow=!!sk.bash&&now<sk.bash.until&&mod.own.bodyBash;
    // The client's damped top speed is 4 frames of acceleration (×0.8 damping), in px per second.
    const topSpeed=PLAYER_BASE.moveAccel*4*30*(mod.movement||1);
    const king=!inWindow&&mod.own.bodyBashKing&&Math.hypot(player.intentVx||0,player.intentVy||0)>=topSpeed*V.bodyBashKing.speedRatio;
    if (!inWindow&&!king) return false;
    const e=this.enemies.find(x=>x.id===event.sourceId);
    const v=inWindow?V.bodyBash:V.bodyBashKing,seen=king&&e?(e.kingBash||(e.kingBash={})):null;
    if (e&&e.hp>0&&(inWindow?!sk.bash.hit.has(e.id):now>=(seen[event.id]||0))) {
      if (inWindow) sk.bash.hit.add(e.id);else seen[event.id]=now+v.intervalMs;
      this.damageEnemy(e,Math.max(1,Math.round(this.skillBase(player,mod,sk,now)*v.power)),event.id,{flags:{aug:inWindow?'bodyBash':'bodyBashKing',fromX:player.x,fromY:player.y}},now);
      if (e.hp>0&&!e.fixed&&e.type!=='segment') {
        const k=v.push*(e.tier==='boss'?.35:1)/Math.max(.5,e.mass||1);
        e.pushVx=(e.pushVx||0)+event.nx*k;e.pushVy=(e.pushVy||0)+event.ny*k;
        e.staggerUntil=Math.max(e.staggerUntil||0,now+300);
      }
    }
    return true;
  },
  // A shield that breaks or expires: triggers shatter augments, skill shards, and the break visual.
  shieldBroke(p,id,sk,mod,now){
    const own=mod.own;
    if (own.shieldRetort) {
      const v=V.shieldRetort,base=this.skillBase(p,mod,sk,now);
      if (base>0&&sk.absorbed>0) this.zones.push({id:`z-${++this.sequence}`,owner:id,skill:'shieldRetort',look:'shieldRetort',shape:'circle',x:p.x,y:p.y,r:v.radius,born:now,armAt:now,nextAt:now,ticksLeft:1,until:now+300,
        power:Math.min(v.cap,sk.absorbed*v.share/base),base,hitIds:new Set(),aug:true});
    }
    if (sk.bumperActive) this.bumperCarPop(p,id,sk,mod,now);
    sk.absorbed=0;
    if (own.hardShell) sk.flags.hardShell=V.hardShell.durationMs;
    if (own.shardMail) this.zones.push({id:`z-${++this.sequence}`,owner:id,skill:'shardMail',look:'shardMail',tag:'shardMail',shape:'circle',x:p.x,y:p.y,r:V.shardMail.radius,born:now,armAt:now,nextAt:now,ticksLeft:1,until:now+300,power:0,base:0,
      push:V.shardMail.push,pushOut:true,status:{stun:V.shardMail.stunMs},hitIds:new Set(),aug:true});
    if (sk.shieldSrc) {
      const base=this.skillBase(p,mod,sk,now);
      if (sk.shieldSrc==='veil'&&own.veilShatterStun) this.fireVeilShatter(p,id,sk,mod,now,true);
      if (sk.shieldSrc==='veil'&&own.veilCounterDischarge) this.fireVeilDischarge(p,id,sk,mod,now);
      if (sk.shieldSrc==='veil'&&own.xW03) {
        const v=V.xW03,targets=this.enemies.filter(e=>!(e.spawnUntil>now)&&!(e.invulnUntil>now)&&e.hp>0&&near(e,p)<v.length+(e.r||20))
          .sort((a,b)=>near(a,p)-near(b,p)).slice(0,v.targets);
        for (let i=0;i<v.targets;i++) {
          const t=targets[i],angle=t?Math.atan2(t.y-p.y,t.x-p.x):i*Math.PI*2/v.targets;
          this.zones.push({id:`z-${++this.sequence}`,owner:id,skill:'bladeVeil',look:'veilShard',tag:'veilShard',shape:'line',
            x:p.x,y:p.y,angle,len:0,w:v.width,dirX:Math.cos(angle),dirY:Math.sin(angle),drift:v.speed,travelLeft:v.length,
            born:now,armAt:now,nextAt:now,ticksLeft:1,until:now+Math.ceil(v.length/v.speed*1000),power:v.power,
            push:v.push,base,once:true,hitIds:new Set(),aug:true});
        }
      }
      if (sk.shieldSrc==='barrier'&&own.xF02) this.enemies.filter(e=>!(e.spawnUntil>now)&&!(e.invulnUntil>now)&&e.hp>0&&near(e,p)<V.xF02.radius).sort((a,b)=>near(a,p)-near(b,p)).slice(0,V.xF02.targets).forEach(e=>this.damageEnemy(e,Math.round(base*V.xF02.power),id,{flags:{aug:'barrierShard'}},now));
      sk.shieldSrc=null;
    }
    p.shieldBreakAt=now;
  },
  // 후방 경계검: an enemy bumping the knight's back draws a short sword out of it.
  rearGuard(player,e,event,now){
    const v=V.rearGuard,id=String(player._id),state=this.attackState.get(id),sk=state&&this.sk(state),h=sk&&sk.heading;
    if (!h||event.nx*h.x+event.ny*h.y>v.behind) return;
    const seen=sk.rearSeen||(sk.rearSeen=new Map());
    if (now<(seen.get(e.id)||0)) return;
    seen.set(e.id,now+v.intervalMs);
    if (seen.size>64) for (const [k,t] of seen) if (now>t) seen.delete(k);
    const mod=modifiers(player.augments);
    this.zones.push({id:`z-${++this.sequence}`,owner:id,skill:'rearGuard',look:'rearGuard',shape:'line',x:player.x,y:player.y,angle:Math.atan2(-h.y,-h.x),len:v.length,w:v.width,born:now,armAt:now,nextAt:now,ticksLeft:1,until:now+300,
      power:v.power,push:v.push,base:this.skillBase(player,mod,sk,now),hitIds:new Set(),aug:true});
  },
  // ----- incoming damage to players -----
  shapeIncoming(players,damage,now){
    const byId=new Map(players.map(p=>[String(p._id),p]));
    const out=[];
    for (const ev of damage) {
      const targetId=String(ev.id);
      if (targetId.startsWith('decoy-tamed-')) {
        const ally=this.tamedVariantTargets(now).find(a=>a._id===targetId);
        if (ally) this.damageTamedVariant(ally,ev.amount,now,ev.aoe||undefined);
        continue;
      }
      const p=byId.get(targetId);
      const state=p&&this.attackState.get(String(ev.id));
      if (!p||!state||ev.spread) {out.push(ev);continue;}
      const sk=this.sk(state),mod=modifiers(p.augments),own=mod.own,id=String(ev.id),h=H(p);
      let amount=ev.amount;
      if(amount>0&&own.originEscape&&!(p.invulnerableUntil>now)&&!p.choosingAugment&&
        (ev.source==='contact'||ev.source?.endsWith(':contact'))&&this.icd(sk,'originEscape',V.originEscape.intervalMs,now)){
        amount=Math.round(amount*(1-V.originEscape.guard));
        this.reward(id).originEscapeUntil=now+V.originEscape.durationMs;
      }
      if (this.absorbArea(p,id,sk,own,ev,now)) continue;
      if (this.batch18Incoming(p,id,sk,mod,amount,now)) continue;
      if (this.batch19Incoming(p,id,sk,mod,amount,now)) continue;
      if (this.batch22Incoming(p,id,sk,mod,amount,now)) continue;
      if (this.batch25Incoming(p,id,sk,mod,ev,now)) continue;
      if (this.synergyExtraIncoming(p,id,sk,mod,amount,ev,now)) continue;
      const b29In=this.batch29Incoming(p,id,sk,mod,amount,ev,now);
      if (b29In.skip) continue;
      amount*=b29In.mult;
      if (wardOn(own)&&sk.wardReady&&amount>0) {
        sk.wardReady=false;sk.wardAt=now+wardMs(own);
        if (own.guardianAura) this.onResolveBlock(id,sk,mod,now);
        this.reward(id).hits.push({id:`ward-${++this.sequence}`,x:p.x,y:p.y,damage:0,deflect:true});
        continue;
      }
      if (sk.sdWardReady&&amount>0) {
        sk.sdWardReady=false;sk.flags.synWindWard=0;
        this.reward(id).hits.push({id:`windWard-${++this.sequence}`,x:p.x,y:p.y,damage:0,deflect:true});
        continue;
      }
      if (p.equippedSkin&&amount>0&&this.skinIncoming(p,id,state,amount,now)) continue;
      if (own.barrierReflector&&amount>0&&now<(p.reflectUntil||0)&&p.shieldUntil>now&&(p.shield||0)>0) {
        this.reflectBarrier(p,id,sk,mod,ev,amount,now);
        this.onResolveBlock(id,sk,mod,now);
        continue;
      }
      if (amount>0) this.batch26AutoParry(p,id,state,sk,mod,now,ev);
      if (amount>0&&own.glitchStep&&this.icd(sk,'glitchStep',V.glitchStep.intervalMs,now)) sk.flags.glitchStepMs=V.glitchStep.durationMs;
      // Each damaging attack during the counter window creates one wave.
      if (amount>0&&sk.parry&&now<sk.parry.until) {
        sk.parryAt=now;
        this.onResolveBlock(id,sk,mod,now);
        const pr=sk.parry,beat=this.batch26Parry(p,id,sk,mod,pr,now,ev);
        if (own.parryPro) {
          const v=V.parryPro,ext=Math.round(v.extendMs*(1+(mod.stackRate||0))),maxExt=Math.round(v.maxExtendMs*(mod.stackCapMult||1));
          const add=Math.max(0,Math.min(ext,maxExt-(pr.extended||0)));
          if (add>0) {
            pr.extended=(pr.extended||0)+add;pr.until+=add;
            for (const g of sk.guards) if (g.skill==='parryStance') g.until+=add;
            if (sk.parryReadyAt>now) sk.parryReadyAt+=add;
            sk.parryExtend=(sk.parryExtend||0)+add;
          }
        }
        const shot=ev.shot;
        if (shot&&!shot.blade&&!shot.prop) {
          const src=ev.sourceId&&this.byId(ev.sourceId);
          const validSrc=src&&src.hp>0&&!(src.spawnUntil>now)&&!(src.invulnUntil>now)?src:null;
          const dx=validSrc?validSrc.x-shot.x:-(shot.vx||0),dy=validSrc?validSrc.y-shot.y:-(shot.vy||0),d=Math.hypot(dx,dy)||1;
          const spd=Math.max(600,Math.hypot(shot.vx||0,shot.vy||0));
          const dmg=Math.max(1,Math.round(pr.base*pr.power*(own.parryPro?1+V.parryPro.damage:1)*beat));
          const flight={vx:dx/d*spd,vy:dy/d*spd,damage:dmg,until:now+1800,hitIds:[],crit:!!own.deadlyReflect};
          if (shot.pierce) {
            this.projectiles.push(Object.assign({},shot,{id:`parryRef-${++this.sequence}`,pierce:false,hitIds:[]},flight,{owner:'player',sourceId:id}));
          } else {
            this.reflectShot(shot,id,now,mod,flight);
          }
          this.reward(id).hits.push({id:shot.id,x:shot.x,y:shot.y,damage:0,deflect:true});
        } else {
          this.zones.push({id:`z-${++this.sequence}`,owner:id,skill:'parryStance',look:own.xW02?'parryPerfectBeat':'parryWave',shape:'circle',x:p.x,y:p.y,r:pr.r,born:now,armAt:now,nextAt:now,ticksLeft:1,until:now+250,power:pr.power*(own.parryPro?1+V.parryPro.damage:1)*beat,base:pr.base,status:pr.slow?{slow:pr.slow}:null,hitIds:new Set(),counter:true});
        }
        if (own.parryStride) sk.flags.parryStride=V.parryStride.durationMs;
        if (own.parryCritCounter) sk.parryCritUntil=now+V.parryCritCounter.buffMs;
        if (own.parryDash&&!pr.dashed) {
          pr.dashed=true;
          const v=V.parryDash,t=this.byId(ev.sourceId);
          if (t&&t.hp>0&&!(t.invulnUntil>now)&&near(t,p)<v.range+t.r) {
            const d=near(t,p)||1,go=Math.max(0,d-t.r-v.stopGap);
            const landing=this.counterLanding(p.x+(t.x-p.x)/d*go,p.y+(t.y-p.y)/d*go,p,now);
            this.playerCorrections.push({id,dx:landing.x-p.x,dy:landing.y-p.y,dvx:0,dvy:0});
            this.addZone(this.ctxAt(p,id,sk,mod,now,landing),'parryDash',{look:'parryDash',shape:'circle',at:'self',r:34});
            this.damageEnemy(t,Math.max(1,Math.round(pr.base*v.power)),id,{flags:{skill:'parryStance',fromX:landing.x,fromY:landing.y}},now);
          }
        }
      }
      let dr=0;
      for (const g of sk.guards) if (now<g.until) {
        dr=1-(1-dr)*(1-g.dr);
        if (g.thorns) {
          const e=this.enemies.find(x=>ev.source&&x.hp>0&&near(x,p)<200);
          if (e&&now>=(g.thornAt||0)) {
            g.thornAt=now+500;this.damageEnemy(e,Math.round(this.skillBase(p,mod,sk,now)*g.thorns),id,{flags:{thorns:true}},now);
            g.count++;
          }
        }
      }
      this.batch26Saved(sk,own,amount,now);
      for (const z of this.zones) if (z.sanctum&&z.owner===id&&now<z.until&&near(z,p)<z.r) dr=1-(1-dr)*(1-z.sanctum.dr);
      // 반격: every 5s a hit lands at half strength and opens a 1s +200% window.
      if (mod.riposte&&amount>0&&now>=(state.riposteAt||0)) {
        dr=1-(1-dr)*V.riposte.taken;state.riposteAt=now+(own.counterRhythm?V.counterRhythm.cooldownMs:V.riposte.cooldownMs);state.riposteUntil=now+V.riposte.windowMs;
        if (own.counterRhythm) sk.flags.counterSpin=V.riposte.windowMs;
        if (own.markedRiposte) this.batch26Mark(p,id,ev,now);
      }
      // 보복 포화 (thornCloak): every 3s one hit is cut by 90% and lobs a blade at every nearby enemy.
      if (own.thornCloak&&amount>0&&this.icd(sk,'thornCloak',V.thornCloak.intervalMs,now)) {
        dr=1-(1-dr)*V.thornCloak.taken;
        const base=this.skillBase(p,mod,sk,now),land=now+V.thornCloak.flightMs;
        for (const e of this.enemies) if (e.hp>0&&near(e,p)<V.thornCloak.range+e.r)
          this.zones.push({id:`z-${++this.sequence}`,owner:id,skill:'thornCloak',look:'lob',tag:'lob',shape:'circle',x:e.x,y:e.y,r:V.thornCloak.radius,castX:p.x,castY:p.y,target:e,
            born:now,armAt:land,nextAt:land,ticksLeft:1,until:land+200,power:V.thornCloak.power,base,hitIds:new Set(),aug:true});
      }
      if (own.toughen&&now<(sk.toughUntil||0)) dr=1-(1-dr)*V.toughen.taken;
      if (own.brinkRoar&&now<(sk.roarUntil||0)) dr=1-(1-dr)*(1-V.brinkRoar.damageCut);
      if (mod.brink&&(p.hp||0)<=h*V.brink.hpBelow) dr=1-(1-dr)*V.brink.taken;
      if (own.heavySteps&&p.skillState&&p.skillState.giant) dr=1-(1-dr)*(1-V.heavySteps.damageCut);
      if (own.ghostBreath&&now<(sk.ghostUntil||0)) dr=1-(1-dr)*(1-V.ghostBreath.damageCut);
      if (own.bloodFuelCrimsonLord&&now<(sk.bloodFuelUntil||0)) dr=1-(1-dr)*(1-V.bloodFuelCrimsonLord.damageCut);
      if (own.ghostAutoPhase&&now<(sk.ghostUntil||0)) dr=1-(1-dr)*(1-V.ghostAutoPhase.damageCut);
      if (own.exhaustAutoWard&&this.enemies.some(e=>e.hp>0&&e.exhaustUntil>now&&Math.hypot(e.x-p.x,e.y-p.y)<=V.exhaustAutoWard.nearRadius+e.r)) dr=1-(1-dr)*(1-V.exhaustAutoWard.damageCut);
      if (own.exhaustAutoWard&&amount>0&&this.icd(sk,'exhaustAutoWard',V.exhaustAutoWard.autoIcdMs,now)) {
        for (const e of this.enemies) if (e.hp>0&&Math.hypot(e.x-p.x,e.y-p.y)<=V.exhaustAutoWard.nearRadius+e.r) {e.exhaustUntil=Math.max(e.exhaustUntil||0,now+V.exhaustAutoWard.autoDurationMs);e.exhaustBy=id;}
      }
      if (own.veilAutoAegis&&amount>0&&(p.hp||0)-amount<=h*V.veilAutoAegis.hpThreshold&&this.icd(sk,'veilAutoAegis',V.veilAutoAegis.autoIcdMs,now)) {
        const veilPct=rules.SPELLS.find(s=>s.id==='bladeVeil').fx[0].pct;
        sk.veilUntil=Math.max(sk.veilUntil||0,now+V.veilAutoAegis.autoDurationMs);
        sk.flags.autoVeilMs=V.veilAutoAegis.autoDurationMs;
        this.giveShield({player:p,id,sk,mod,now},veilPct*h,V.veilAutoAegis.autoDurationMs,'veil');
      }
      if (own.ghostAutoPhase&&amount>0&&(p.hp||0)-amount<=h*V.ghostAutoPhase.hpThreshold&&this.icd(sk,'ghostAutoPhase',V.ghostAutoPhase.autoIcdMs,now)) sk.ghostUntil=Math.max(sk.ghostUntil||0,now+V.ghostAutoPhase.autoDurationMs);
      if (own.bloodFuelEmergencyTransfusion&&amount>0&&(p.hp||0)-amount<=h*V.bloodFuelEmergencyTransfusion.hpThreshold&&this.icd(sk,'bloodFuelAuto',V.bloodFuelEmergencyTransfusion.autoIcdMs,now)) {sk.bloodFuelUntil=Math.max(sk.bloodFuelUntil||0,now+V.bloodFuelEmergencyTransfusion.autoDurationMs);sk.flags.autoBloodFuelMs=V.bloodFuelEmergencyTransfusion.autoDurationMs;}
      if (own.healAutoTrigger&&amount>0&&(p.hp||0)-amount<=h*V.healAutoTrigger.hpThreshold&&this.icd(sk,'healAutoTrigger',V.healAutoTrigger.autoIcdMs,now)) {
        const healDef=rules.SPELLS.find(s=>s.id==='heal'),ticks=Math.max(1,Math.round(healDef.duration/1000)),pct=healDef.amount/ticks;
        sk.healUntil=Math.max(sk.healUntil||0,now+V.healAutoTrigger.autoDurationMs);
        sk.flags.autoHealMs=V.healAutoTrigger.autoDurationMs;
        sk.hot={pct,last:pct,left:ticks,nextAt:now+1000,skill:'heal'};
        this.invulnerableUntil.set(id,Math.max(this.invulnerableUntil.get(id)||0,now+V.healAutoTrigger.invulnMs));
      }
      if (own.healInstantBurst&&now<(sk.healUntil||0)) dr=1-(1-dr)*(1-V.healInstantBurst.damageCut);
      if (own.twinCrossGuard&&p.skillState&&p.skillState.twinBlade) dr=1-(1-dr)*(1-V.twinCrossGuard.damageCut);
      if (own.bloodFuelThickSkin&&now<(sk.bloodFuelUntil||0)) dr=1-(1-dr)*(1-V.bloodFuelThickSkin.damageCut);
      if (own.veilMendFinish&&now<(sk.veilUntil||0)) dr=1-(1-dr)*(1-V.veilMendFinish.damageCut);
      if (own.healCrisisBoost&&now<(sk.healCrisisUntil||0)) dr=1-(1-dr)*(1-V.healCrisisBoost.damageCut);
      if (own.turretWard&&(sk.liveTurrets||[]).some(t=>t.until>now&&near(t,p)<=V.turretWard.radius)) dr=1-(1-dr)*(1-V.turretWard.damageCut);
      // No cap on damage reduction: reductions multiply, so dr stays below 100%.
      dr=Math.min(1,dr);
      amount=amount*(1-dr);
      if (own.toughen&&this.icd(sk,'toughen',own.counterRhythm?V.counterRhythm.cooldownMs:V.toughen.intervalMs,now)) sk.toughUntil=now+V.toughen.durationMs;
      amount=Math.round(amount);
      if (own.lifeLink&&amount>0) amount-=this.linkShare(p,id,sk,amount,now);
      if (own.decoySoulLink&&amount>0) {
        let best=null,gap=Infinity;
        for (const d of this.decoys) if (d.owner===id&&d.until>now&&d.hp>0&&!d.flag&&!d.mirror) {const g=near(d,p);if (g<gap) {gap=g;best=d;}}
        if (best) {const part=Math.round(amount*V.decoySoulLink.transferShare);if (part>0) {this.decoyDamage([{id:`decoy-${best.id}`,amount:part}],now);amount-=part;this.batch35SoulSpin(sk,now);}}
      }
      if (own.damageSpread&&amount>0) {
        const v=V.damageSpread,limit=Math.round(h*v.hpShare);
        if (amount>limit) {
          const excess=amount-limit,part=Math.floor(excess/v.parts),remainder=excess%v.parts;
          amount=limit;
          sk.spread=(sk.spread||[]).concat(Array.from({length:v.parts},(_,i)=>({
            at:now+(i+1)*v.gapMs,amount:part+(i<remainder?1:0),
          })).filter(tick=>tick.amount>0));
        }
      }
      if (own.delayedPain&&amount>0) amount=this.batch27Incoming(sk,mod,amount,now);
      if (own.deathAuction) {
        if (sk.auction&&now>=sk.auction.until) this.endAuction(out,id,sk);
        if (amount>0) {
          if (!sk.auction) sk.auction={until:now+V.deathAuction.durationMs,pool:0,kills:0};
          sk.auction.pool+=amount;amount=0;
        }
      }
      const shield=p.shieldUntil>now?p.shield||0:0;
      if (!(shield>0)) sk.absorbed=0;
      // 검막: damage breaking the veil shield never spills into HP.
      if (shield>0&&amount>0&&sk.shieldSrc==='veil'&&now<sk.shieldSrcUntil) {
        if (own.veilRetaliateWave&&this.icd(sk,'veilRetaliateWave',V.veilRetaliateWave.icdMs,now)) {
          this.zones.push({id:`z-${++this.sequence}`,owner:id,skill:'bladeVeil',look:'ringBurst',tag:'veilRetaliate',shape:'circle',x:p.x,y:p.y,r:V.veilRetaliateWave.radius,born:now,armAt:now,nextAt:now,ticksLeft:1,until:now+220,power:V.veilRetaliateWave.power,push:V.veilRetaliateWave.push,pushOut:true,base:this.skillBase(p,mod,sk,now),hitIds:new Set(),aug:true});
        }
        if (own.veilOverloadSpin&&this.icd(sk,'veilOverloadSpin',200,now)) {sk.veilOverloadStacks=Math.min(this.stackCap(V.veilOverloadSpin.maxStacks,mod),(sk.veilOverloadStacks||0)+Math.max(1,this.stackStep(sk,'veilOverloadSpin',1,mod)));this.batch35VeilSpin(sk,now);}
        if (own.veilCounterDischarge) sk.veilDischargeStacks=Math.min(this.stackCap(V.veilCounterDischarge.maxStacks,mod),(sk.veilDischargeStacks||0)+Math.max(1,this.stackStep(sk,'veilCounterDischarge',1,mod)));
        if (amount>shield) amount=shield;
      }
      // A shield swallows the whole hit that breaks it (resolveDamage), so only an unshielded hit can be lethal.
      const lethal=shield<=0&&amount>=(p.hp||0);
      // Survival order: active oath, life anchor, oath trigger, causal knot (immortal stays in resolveDamage).
      let oathBlock=0,brinkUntil=0;
      if (own.healImmortalDawn&&now<(sk.healUntil||0)) sk.dawnTaken=(sk.dawnTaken||0)+amount;
      if (lethal&&now<sk.undyingUntil) {const kept=Math.max(0,(p.hp||1)-1+shield);oathBlock=amount-kept;amount=kept;}
      else if (lethal&&own.healImmortalDawn&&now<(sk.healUntil||0)) {amount=Math.max(0,(p.hp||1)-1+shield);}
      else if (lethal&&own.bloodFuelCrimsonLord&&now<(sk.bloodFuelUntil||0)&&!sk.crimsonLordSaved) {
        sk.crimsonLordSaved=true;amount=Math.max(0,(p.hp||1)-1+shield);
        this.invulnerableUntil.set(id,Math.max(this.invulnerableUntil.get(id)||0,now+V.bloodFuelCrimsonLord.invulnMs));
      }
      else if (lethal&&sk.anchor&&now<sk.anchor.until&&now>=(sk.saveLock||0)) {
        const a=sk.anchor;sk.anchor=null;sk.saveLock=now+10000;
        if (own.anchorBlast) for (const at of [{x:p.x,y:p.y},a]) this.zones.push(this.demoBlast({id:`z-${++this.sequence}`,owner:id,skill:'anchorBlast',look:'anchorBlast',shape:'circle',x:at.x,y:at.y,r:V.anchorBlast.radius,born:now,armAt:now,nextAt:now,ticksLeft:1,until:now+300,
          power:V.anchorBlast.power,base:this.skillBase(p,mod,sk,now),hitIds:new Set(),aug:true},now));
        if (own.anchorHook) this.anchorHook(p,id,a,now);
        this.playerCorrections.push({id,dx:a.x-p.x,dy:a.y-p.y,dvx:0,dvy:0});
        amount=Math.max(0,(p.hp||1)-Math.round(V.lifeAnchor.heal*h)+shield);
        this.invulnerableUntil.set(id,now+V.lifeAnchor.invulnerableMs);
      } else if (lethal&&own.oath&&now>=(sk.saveLock||0)&&this.icd(sk,'oath',V.oath.intervalMs,now)) {
        sk.saveLock=now+10000;sk.undyingUntil=now+V.oath.durationMs;sk.oathUntil=sk.undyingUntil;sk.oathHeal=V.oath.heal;
        const kept=Math.max(0,(p.hp||1)-1+shield);oathBlock=amount-kept;amount=kept;
      } else if (lethal&&own.causalKnot&&!this.knotUsed.has(id)&&now>=(sk.saveLock||0)) {
        this.knotUsed.add(id);sk.saveLock=now+10000;sk.flags.knotUsed=true;
        const trail=this.trails.get(id)||[],back=trail.find(t=>now-t.t<=V.causalKnot.rewindMs)||{x:p.x,y:p.y};
        this.playerCorrections.push({id,dx:back.x-p.x,dy:back.y-p.y,dvx:0,dvy:0});
        amount=Math.max(0,(p.hp||1)-Math.round(V.causalKnot.heal*h)+shield);
        this.invulnerableUntil.set(id,now+V.causalKnot.invulnerableMs);
      } else if (lethal&&own.phoenixFeather&&now>=(sk.saveLock||0)&&this.batch27Phoenix(p,id,sk,h,now)) {
        const target=Math.round(V.phoenixFeather.heal*h);
        sk.pendingHeal=(sk.pendingHeal||0)+Math.max(0,target-(p.hp||0));
        amount=Math.max(0,(p.hp||1)-target);
      } else if (lethal&&own.guardianSpirit&&this.batch30Spirit(p,id,sk,now)) {
        amount=0;
      } else if (lethal&&own.kingOfBrink&&Math.round(amount*rules.incomingDamageScale(p))>=p.hp) {
        brinkUntil=this.batch33Brink(p,id,sk,h,now)||0;
      }
      if (oathBlock>0&&own.oathReturn) {sk.oathBlocked=(sk.oathBlocked||0)+oathBlock;sk.oathReturnUntil=sk.undyingUntil;}
      if (shield>0&&amount>0) {sk.absorbed=(sk.absorbed||0)+Math.round(amount*rules.incomingDamageScale(p));this.onResolveBlock(id,sk,mod,now);}
      if (shield>0&&amount>0&&!(p.invulnerableUntil>now)&&Math.round(amount*rules.incomingDamageScale(p))>=shield) this.shieldBroke(p,id,sk,mod,now);
      const hpLoss=brinkUntil?p.hp-1:shield>0?0:amount;
      if (own.brinkRoar&&hpLoss>0) {
        const hpAfter=brinkUntil?1:rules.resolveDamage(p,hpLoss,now).hp;
        this.batch26Roar(p,id,sk,mod,(p.hp||0)-hpAfter,now);
      }
      if (own.quickAid&&hpLoss>0) sk.aid={amount:hpLoss,until:now+V.quickAid.windowMs};
      if (hpLoss>0&&(own.grudge||own.bloodShield)) {
        const before=p.hp||0,after=before-hpLoss;
        if (own.bloodShield&&before>V.bloodShield.hpBelow*h&&after<=V.bloodShield.hpBelow*h&&this.icd(sk,'bloodShield',V.bloodShield.intervalMs,now))
          this.giveShield({sk,player:p,now},V.bloodShield.shield*h,V.bloodShield.shieldMs);
        if (own.grudge&&before>V.grudge.hpBelow*h&&after<=V.grudge.hpBelow*h&&this.icd(sk,'grudge',V.grudge.durationMs,now)) {
          const ids=new Set();
          for (const [k,t] of sk.attackers||[]) if (now-t<=V.grudge.recentMs) ids.add(k);
          sk.grudge={until:now+V.grudge.durationMs,ids};
        }
      }
      if (own.lifeAnchor&&hpLoss>0&&(p.hp||0)-hpLoss>0&&(p.hp||0)-hpLoss<V.lifeAnchor.hpBelow*h&&!(sk.anchor&&now<sk.anchor.until)&&this.icd(sk,'lifeAnchor',V.lifeAnchor.intervalMs,now))
        sk.anchor={x:p.x,y:p.y,born:now,until:now+V.lifeAnchor.durationMs};
      if (sk.record&&now<sk.record.until) sk.record.taken+=hpLoss;
      if (own.escape&&(p.hp||0)-hpLoss<V.escape.hpBelow*h&&(p.hp||0)>=V.escape.hpBelow*h&&this.icd(sk,'escape',V.escape.intervalMs,now)){
        this.reward(id).hits.push({id:`esc-${++this.sequence}`,x:p.x,y:p.y,damage:0,burst:'escape',r:V.escape.radius});
        for (const e of this.enemies) if (e.hp>0&&near(e,p)<V.escape.radius+e.r) {
          this.applyStatus(e,{slow:[V.escape.slow,V.escape.slowMs]},now,id,0);
          if (e.tier!=='boss') {const d=near(e,p)||1,push=V.escape.push*this.domScale(id,mod);e.pushVx=(e.pushVx||0)+(e.x-p.x)/d*push;e.pushVy=(e.pushVy||0)+(e.y-p.y)/d*push;this.markDom(e,id,now+300,mod);}
        }
      }
      if (amount+oathBlock>0) this.damageTakenAugments(p,id,sk,mod,amount+oathBlock,now);
      if (amount>0) out.push(Object.assign({},ev,{amount,brinkUntil}));
    }
    this.batch27Release(players,out,now);
    for (const p of players) {
      const st=this.attackState.get(String(p._id));
      if (st&&st.sk&&st.sk.auction&&now>=st.sk.auction.until) this.endAuction(out,String(p._id),st.sk);
      const q=st&&st.sk&&st.sk.spread;
      if (!q||!q.length) continue;
      st.sk.spread=q.filter(part=>{
        if (now<part.at) return true;
        out.push({id:String(p._id),amount:part.amount,source:'spread',spread:true});
        return false;
      });
    }
    return out;
  },
  // 영혼 결속: damage dealt to anyone else also reaches the linked enemy.
  soulShare(e,amount,credit,now){
    const st=this.attackState.get(credit),sk=st&&st.sk,link=sk&&sk.soul;
    if (!link||now>=link.until||link.id===e.id) return;
    const t=this.byId(link.id);
    if (!t) return;
    this.damageEnemy(t,Math.max(1,Math.round(amount*V.soulBond.share)),credit,{flags:{lightning:true,aug:'soulBond',fromX:e.x,fromY:e.y}},now);
  },
  // 거울 파편, 충격 흡수기 and 불굴의 맹세 반사 react to the damage a knight actually takes.
  damageTakenAugments(p,id,sk,mod,amount,now){
    const own=mod.own,base=this.skillBase(p,mod,sk,now);
    this.batch27Taken(sk,mod);
    if (own.bloodSword) sk.flags.bloodSword=1;
    if (own.mirrorShard&&this.icd(sk,'mirrorShard',V.mirrorShard.intervalMs,now)) {
      const v=V.mirrorShard;
      for (let i=0;i<v.count;i++) this.zones.push({id:`z-${++this.sequence}`,owner:id,skill:'mirrorShard',look:'glassShard',shape:'line',x:p.x,y:p.y,angle:i*Math.PI*2/v.count,len:v.length,w:v.width,born:now,armAt:now,nextAt:now,ticksLeft:1,until:now+260,power:v.power,base,hitIds:new Set(),aug:true});
    }
    if (own.emergencyBrake) this.batch31Brake(p,id,sk,now);
    if (own.shockAbsorb) sk.stored=Math.min(V.shockAbsorb.cap*(mod.stackCapMult||1)*base,(sk.stored||0)+amount*V.shockAbsorb.share*(1+(mod.stackRate||0)));
    if (own.oathReflect&&now<sk.undyingUntil) {
      const v=V.oathReflect,t=this.enemies.filter(e=>!(e.spawnUntil>now)&&!(e.invulnUntil>now)&&e.hp>0&&near(e,p)<v.range+e.r).sort((a,b)=>near(a,p)-near(b,p))[0];
      if (t) this.damageEnemy(t,Math.max(1,Math.round(amount*v.share)),id,{flags:{aug:'oathReflect',fromX:p.x,fromY:p.y}},now);
    }
  },
  // 생명 공유: the nearest decoy (or sword turret) takes its share of a hit.
  linkShare(p,id,sk,amount,now){
    let best=null,gap=Infinity;
    for (const d of this.decoys) if (d.owner===id&&!d.flag&&!d.mirror&&!d.scarecrow&&now<d.until&&d.hp>0&&near(d,p)<gap) {gap=near(d,p);best=d;}
    const t=sk.turrets;
    if (t&&now-t.at<1500) for (const q of t.pts) if (near(q,p)<gap) {gap=near(q,p);best={turret:true};}
    if (!best) return 0;
    const part=Math.round(amount*V.lifeLink.share);
    if (best.id&&part>0) this.decoyDamage([{id:`decoy-${best.id}`,amount:part}],now);
    return part;
  },
  // ----- per-attack bookkeeping -----
  // Extra multiplier and side effects for one sword strike. Returns the factor.
  // 광역 흡수: swallow an enemy area burst and keep only its circle for the next sword hit.
  absorbArea(p,id,sk,own,ev,now){
    if (!own.aoeAbsorb||!ev.aoe||!(ev.amount>0)||now<(sk.aoeAbsorbAt||0)) return false;
    const r=Math.round(ev.aoe.r);
    sk.aoeAbsorbAt=now+V.aoeAbsorb.cooldownMs;
    sk.aoeStore={r};
    sk.flags.aoeStore=r;
    this.reward(id).hits.push({id:`absorb-${++this.sequence}`,x:ev.aoe.x,y:ev.aoe.y,r,toX:p.x,toY:p.y,damage:0,burst:'aoeAbsorb'});
    return true;
  },
  releaseArea(id,sk,e,now){
    const {r}=sk.aoeStore;
    sk.aoeStore=null;
    sk.flags.aoeRelease=1;
    this.boom(id,'aoeAbsorb',{x:e.x,y:e.y},r,V.aoeAbsorb.power,now,{look:'hidden',noDemoScale:true});
    this.reward(id).hits.push({id:`release-${++this.sequence}`,x:e.x,y:e.y,r,damage:0,burst:'aoeRelease'});
  },
  // 치유 방해: part of what a healer restores in its allies flows to the nearest knight.
  enemyHealed(healer,amount,now){
    if (!(amount>0)) return;
    const v=V.healSiphon,taker=(this.lastPlayers||[]).filter(p=>p.hp>0&&modifiers(p.augments).own.healSiphon&&near(p,healer)<v.range)
      .sort((a,b)=>near(a,healer)-near(b,healer))[0];
    if (!taker) return;
    const state=this.attackState.get(String(taker._id));if (!state) return;
    const sk=this.sk(state),mod=modifiers(taker.augments),win=sk.siphon&&now-sk.siphon.at<v.intervalMs?sk.siphon:(sk.siphon={at:now,sum:0});
    const room=Math.max(0,v.cap*(taker.hpmax||100)-win.sum),gain=Math.min(room,amount*v.share*mod.healScale);
    if (gain<=0) return;
    win.sum+=gain;
    sk.pendingHeal=(sk.pendingHeal||0)+Math.round(gain);
  },
  noteAttacker(id,enemyId,now){
    const st=this.attackState.get(id);if (!st) return;
    const sk=this.sk(st),seen=sk.attackers||(sk.attackers=new Map());
    seen.set(enemyId,now);
    if (sk.grudge&&now<sk.grudge.until) sk.grudge.ids.add(enemyId);
    if (seen.size>40) for (const [k,t] of seen) if (now-t>V.grudge.recentMs) seen.delete(k);
  },
  clearShot(s,id,now){
    s.until=0;
    const p=this.playerInfo.get(id),mod=p&&modifiers(p.augments),st=p&&this.attackState.get(id);
    if (st&&mod) this.onResolveBlock(id,this.sk(st),mod,now);
    if (st&&mod.own.shotBurst) this.shotBurst(s,id,p,mod,st,now);
  },
  reflectShot(s,id,now,mod,flight){
    Object.assign(s,flight,{owner:'player',sourceId:id});
    if (!mod?.own.shotBurst) return;
    const p=this.playerInfo.get(id),st=p&&this.attackState.get(id);
    if (st) this.shotBurst(s,id,p,mod,st,now);
  },
  shotBurst(s,id,p,mod,st,now){
    const v=V.shotBurst,base=this.skillBase(p,mod,this.sk(st),now),d=this.demoMods(id),dScale=d?d.dScale:1,reach=v.radius*(d?d.rScale:1);
    this.reward(id).hits.push({id:`sb-${++this.sequence}`,x:s.x,y:s.y,r:reach,damage:0,burst:'shotBurst'});
    for (const e of [...this.enemies]) {
      if (!(e.hp>0)||e.part||e.invulnUntil>now||near(e,s)>=reach+e.r||now<(e.shotBurstAt||0)) continue;
      e.shotBurstAt=now+v.intervalMs;
      this.damageEnemy(e,Math.max(1,Math.round(base*v.power*dScale)),id,{flags:{aug:'shotBurst',shard:true,fromX:s.x,fromY:s.y}},now);
      if (d&&e.hp>0) this.applyDemoHit(e,{owner:id},d.mod,now);
    }
    if (d&&d.tier>=6) this.onDemoExplosion(id,d.p,d.mod,d.sk,{x:s.x,y:s.y},Math.round(reach),v.power*dScale,now,null);
  },
  // Guards that run every tick: 수호의 기운, 보호막 만료, 미니 방패, 전투 회피, 검벽 투사체 강화, 둔화 역전.
  defenseTick(p,id,sk,mod,now,dt){
    const own=mod.own;
    if (wardOn(own)) {
      if (sk.wardAt===undefined) { sk.wardAt=0; sk.wardReady=true; }
      if (!sk.wardReady&&now>=sk.wardAt) sk.wardReady=true;
    }
    if (own.magnetMan) this.magnetTick(p,id,sk,now);
    if (p.shield>0&&!(p.shieldUntil>now)) {
      this.shieldBroke(p,id,sk,mod,now);
      p.shield=0;
    }
    if (!(p.shield>0&&p.shieldUntil>now)) sk.absorbed=0;
    if (own.miniShield) this.miniTick(p,id,sk,now,dt);
    if (own.nearMiss) this.grazeTick(p,id,sk,now);
    if (own.wallShotBoost) this.wallShotTick(id,now);
    if (own.elementReverse) this.batch22Defense(p,id,sk,mod,now);
    if (own.slowReverse) {
      const slowed=this.slowOf(p,now)<1;
      if (slowed&&!sk.slowedNow) sk.slowLoad={left:V.slowReverse.hits,until:now+V.slowReverse.windowMs,factor:this.slowOf(p,now)};
      sk.slowedNow=slowed;
    }
  },
  slowOf(p,now){
    let f=p.slowUntil>now?p.slowFactor||1:1;
    for (const hz of this.hazards) if (hz.effect==='slow'&&now>=hz.armAt&&now<=hz.until&&this.playerHazardTouches(hz,p,now)) f=Math.min(f,hz.force||.7);
    return f;
  },
  // 미니 방패: two small shields circle the knight and each eats one enemy shot.
  miniTick(p,id,sk,now,dt){
    const v=V.miniShield,mod=modifiers(p.augments),size=this.summonSizeMult(mod,sk,now),spd=this.summonSpeedMult(mod,sk,now),count=v.count+(mod.synergy&&mod.synergy.summoner>=9&&now<(sk.synSummonFrenzyUntil||0)?2:0);
    const m=sk.mini||(sk.mini={back:Array(v.count).fill(0)});
    m.size=size;
    while (m.back.length<count) m.back.push(0);
    for (const s of this.projectiles) {
      if (s.owner!=='enemy'||s.until<=now||!(s.damage>0)||s.unblockable) continue;
      const slow=s.slow||1,x0=s.x-(s.vx||0)*dt*slow,y0=s.y-(s.vy||0)*dt*slow;
      for (let i=0;i<count;i++) {
        if (now<m.back[i]) continue;
        const a=now/1000*v.turnSpeed+i*Math.PI*2/count,x=p.x+Math.cos(a)*((p.r||25)+v.orbit*size),y=p.y+Math.sin(a)*((p.r||25)+v.orbit*size);
        const dx=s.x-x0,dy=s.y-y0,len2=dx*dx+dy*dy,t=len2>0?Math.max(0,Math.min(1,((x-x0)*dx+(y-y0)*dy)/len2)):1;
        if (Math.hypot(x0+dx*t-x,y0+dy*t-y)>v.radius*size+(s.r||8)) continue;
        m.back[i]=now+v.regenMs/spd;s.until=0;
        this.reward(id).hits.push({id:s.id,x:s.x,y:s.y,damage:0,deflect:true});
        break;
      }
    }
  },
  // 전투 회피: a shot that came close, missed and moved away.
  grazeTick(p,id,sk,now){
    const v=V.nearMiss,body=p.r||25;
    for (const s of this.projectiles) {
      if (s.owner!=='enemy'||!(s.damage>0)||s.until<=now) continue;
      const gap=Math.hypot(s.x-p.x,s.y-p.y),reach=body+(s.r||8)+v.graze;
      if (gap<=reach) {if (gap>body+(s.r||8)) s.grazeBy=id;continue;}
      if (s.grazeBy!==id) continue;
      s.grazeBy=null;
      if (!(s.hitIds&&s.hitIds.includes(id))&&this.icd(sk,'nearMiss',v.intervalMs,now)) sk.flags.nearMiss=v.durationMs;
    }
  },
  // 검벽 투사체 강화: a shot of mine that crosses my wall gets faster and stronger, once.
  wallShotTick(id,now){
    const walls=this.walls.filter(w=>w.owner===id&&!w.launched);
    for (const s of this.projectiles) {
      if (s.owner!=='player'||String(s.sourceId)!==id) continue;
      const from=s.wallAt;
      s.wallAt={x:s.x,y:s.y};
      if (!walls.length||s.wallBoost||!from) continue;
      if (!walls.some(w=>crossedWall(w,from,s))) continue;
      const k=1+V.wallShotBoost.boost;
      s.wallBoost=true;s.damage=Math.round(s.damage*k);s.vx*=k;s.vy*=k;
    }
  },
  // 회복 반사: a heal hurts the enemies around the knight.
  healEvent(p,amount,now=this.lastTime??0){
    const mod=modifiers(p.augments);
    if (amount>0) this.onImmortalHeal(p,mod,amount,now);
    const state=mod.own.healReflect&&amount>0&&this.attackState.get(String(p._id));
    if (!state) return;
    const v=V.healReflect,id=String(p._id),cap=Math.round(this.skillBase(p,mod,this.sk(state),now)*v.cap);
    for (const e of [...this.enemies]) {
      if (!(e.hp>0)||e.part||e.invulnUntil>now||near(e,p)>=v.radius+e.r) continue;
      const win=e.healRef&&now-e.healRef.at<v.intervalMs?e.healRef:(e.healRef={at:now,sum:0});
      const dmg=Math.min(cap-win.sum,Math.round(amount*v.power));
      if (dmg<1) continue;
      win.sum+=dmg;
      this.damageEnemy(e,dmg,id,{flags:{aug:'healReflect',shard:true,fromX:p.x,fromY:p.y}},now);
    }
  },
  // 피의 연료 폭주: each second burns health (never the last point), stacks damage, and pays it all back at the end.
  overdriveTick(p,sk,now){
    const od=sk.overdrive,v=V.bloodFuelOverdrive;
    if (now>=od.until) {
      sk.pendingHeal=(sk.pendingHeal||0)+Math.round(od.spent*(modifiers(p.augments).healScale||1));
      sk.overdrive=null;
      return;
    }
    const mod=modifiers(p.augments),stepMs=Math.max(80,Math.round(v.intervalMs/(1+(mod.stackRate||0)))),cap=this.stackCap(v.maxStacks,mod);
    while (now>=od.nextAt) {
      od.nextAt+=stepMs;
      if (od.stacks>=cap) continue;
      const spend=Math.max(0,Math.min(Math.round(H(p)*v.hpBurn),(p.hp||0)-1-(sk.hpCost||0)));
      if (!(spend>0)) continue;
      sk.hpCost=(sk.hpCost||0)+spend;od.spent+=spend;
      od.stacks=Math.min(cap,od.stacks+1);
      od.buff.dmg=od.stacks*v.damage;
    }
  },
  // 거울 방패: charges block shots at the body and send them back; 오목 거울 adds charges and aims at the nearest enemy.
  mirrorGuardTick(p,id,sk,mod,now){
    const v=V.mirrorGuard,cv=mod.own.concaveMirror?V.concaveMirror:null,max=cv?cv.charges:v.charges,regen=cv?cv.regenMs:v.regenMs;
    const m=sk.mirrorGuard||(sk.mirrorGuard={n:max,nextAt:0});
    while (m.n<max&&m.nextAt&&now>=m.nextAt) {m.n++;m.nextAt=m.n<max?m.nextAt+regen:0;}
    if (m.n>max) m.n=max;
    if (m.n<=0) return;
    const reach=(p.r||25)+v.radius;
    let blocked=false;
    for (const s of this.projectiles) {
      if (m.n<=0) break;
      if (s.owner!=='enemy'||s.until<=now||s.unblockable||s.magnet||Math.hypot(s.x-p.x,s.y-p.y)>reach+(s.r||8)) continue;
      m.n--;if (!m.nextAt) m.nextAt=now+regen;
      const alive=e=>e&&e.hp>0&&!e.part,src=this.byId(s.sourceId);
      const t=cv?this.enemies.filter(e=>!(e.spawnUntil>now)&&!(e.invulnUntil>now)&&alive(e)&&near(e,s)<cv.range).sort((a,b)=>near(a,s)-near(b,s))[0]
        :alive(src)?src:this.enemies.filter(e=>alive(e)&&!(e.spawnUntil>now)&&!(e.invulnUntil>now)).sort((a,b)=>near(a,s)-near(b,s))[0];
      const spd=cv?Math.max(cv.minSpeed,Math.hypot(s.vx||0,s.vy||0)*cv.speed):v.speed;
      let dx=t?t.x-s.x:-(s.vx||0),dy=t?t.y-s.y:-(s.vy||0);const d=Math.hypot(dx,dy)||1;
      this.reflectShot(s,id,now,mod,{vx:dx/d*spd,vy:dy/d*spd,damage:Math.max(1,Math.round(this.skillBase(p,mod,sk,now)*(cv?cv.power:v.power))),until:now+(cv?cv.flightMs:v.flightMs),
        hitIds:[],crit:!!mod.own.deadlyReflect,returnAt:0,land:null,homing:0,pierce:false,swattable:false});
      this.reward(id).hits.push({id:s.id,x:s.x,y:s.y,damage:0,deflect:true});
      blocked=true;
    }
    if (blocked) this.zones.push({id:`z-${++this.sequence}`,owner:id,skill:'mirrorShield',look:cv?'concaveMirror':'mirrorShield',shape:'circle',x:p.x,y:p.y,r:reach,born:now,armAt:now,nextAt:now,every:0,ticksLeft:1,until:now+350,power:0,base:0,hitIds:new Set(),aug:true,tag:cv?'concaveMirror':undefined});
  },
  // 자석 인간: enemy shots near the knight orbit it for a moment, then fly at the nearest enemy.
  magnetTick(p,id,sk,now){
    const v=V.magnetMan;
    sk.magnets=(sk.magnets||[]).filter(m=>m.s.owner==='enemy'&&m.s.magnet===id&&m.s.until>now);
    if (sk.magnets.length<v.max) for (const s of this.projectiles) {
      if (sk.magnets.length>=v.max) break;
      if (s.owner!=='enemy'||s.until<=now||s.unblockable||s.magnet||Math.hypot(s.x-p.x,s.y-p.y)>v.radius+(s.r||8)) continue;
      s.magnet=id;
      sk.magnets.push({s,at:now,a:Math.atan2(s.y-p.y,s.x-p.x)});
    }
    for (const m of sk.magnets) {
      const s=m.s,t=now-m.at;
      s.until=Math.max(s.until,now+400);
      if (t>=v.orbitMs) {
        const mod=modifiers(p.augments),target=this.enemies.filter(e=>!(e.spawnUntil>now)&&!(e.invulnUntil>now)&&e.hp>0&&!e.part&&near(e,s)<1200).sort((a,b)=>near(a,s)-near(b,s))[0];
        if (!target) {s.magnet=null;this.clearShot(s,id,now);continue;}
        const d=near(target,s)||1;
        this.reflectShot(s,id,now,mod,{magnet:null,frozenUntil:0,vx:(target.x-s.x)/d*v.speed,vy:(target.y-s.y)/d*v.speed,damage:Math.max(1,Math.round(this.skillBase(p,mod,sk,now)*v.power)),until:now+v.flightMs,hitIds:[],crit:!!mod.own.deadlyReflect});
        this.reward(id).hits.push({id:s.id,x:s.x,y:s.y,damage:0,deflect:true});
        continue;
      }
      const a=m.a+t/v.orbitMs*Math.PI*3;
      s.x=p.x+Math.cos(a)*v.radius*.7;s.y=p.y+Math.sin(a)*v.radius*.7;
      s.vx=0;s.vy=0;s.frozenUntil=now+200;
    }
  },
  // 자폭 버튼: a spell at low health burns everything but one health point and blasts the crowd.
  selfDestruct(player,id,sk,mod,now){
    const v=V.selfDestruct;
    if ((player.hp||0)>H(player)*v.hpBelow||!this.icd(sk,'selfDestruct',v.intervalMs,now)) return;
    sk.hpCost=(sk.hpCost||0)+Math.max(0,(player.hp||0)-1-(sk.hpCost||0));
    const base=this.skillBase(player,mod,sk,now);
    this.reward(id).hits.push({id:`sd-${++this.sequence}`,x:player.x,y:player.y,damage:0,burst:'selfDestruct',r:v.range});
    const d=this.demoMods(id),dScale=d?d.dScale:1;
    this.enemies.filter(e=>!(e.spawnUntil>now)&&!(e.invulnUntil>now)&&e.hp>0&&!e.part&&near(e,player)<v.range+e.r).sort((a,b)=>near(a,player)-near(b,player)).slice(0,v.maxTargets).forEach(e=>{
      this.damageEnemy(e,Math.max(1,Math.round(base*v.power*dScale)),id,{flags:{aug:'selfDestruct',shock:true,fromX:player.x,fromY:player.y}},now);
      if (d&&e.hp>0) this.applyDemoHit(e,{owner:id},mod,now);
    });
    if (d&&d.tier>=6) this.onDemoExplosion(id,player,mod,d.sk,{x:player.x,y:player.y},Math.round(v.range),v.power*dScale,now,null);
  },
  reflectBarrier(p,id,sk,mod,ev,amount,now){
    const v=V.barrierReflector,t=this.byId(ev.sourceId);
    if (t) {
      this.damageEnemy(t,Math.max(1,Math.round(Math.min(this.skillBase(p,mod,sk,now)*v.cap,amount*v.share))),id,{flags:{aug:'barrierReflector',shock:true,fromX:p.x,fromY:p.y}},now);
      this.addRenderZone('barrierReflector','veilReflect',t,now,300,{owner:id,look:'veilReflect',r:Math.max(36,(t.r||20)*1.6)});
    }
    this.reward(id).hits.push({id:`bar-${++this.sequence}`,x:p.x,y:p.y,damage:0,deflect:true});
  },
  anchorHook(p,id,anchor,now){
    const v=V.anchorHook,lim=rules.worldLimit(this.mode)-30;
    const list=this.enemies.filter(e=>!(e.spawnUntil>now)&&!(e.invulnUntil>now)&&e.hp>0&&!(e.spawnReadyAt>now)&&!e.part&&!e.parentId&&!e.fixed&&e.tier!=='boss'&&near(e,p)<v.radius+e.r).sort((a,b)=>near(a,p)-near(b,p)).slice(0,v.maxTargets);
    list.forEach((e,i)=>{
      const a=i*Math.PI*2/list.length,d=(p.r||25)+(e.r||20)+30;
      e.x=Math.max(-lim,Math.min(lim,anchor.x+Math.cos(a)*d));e.y=Math.max(-lim,Math.min(lim,anchor.y+Math.sin(a)*d));
      e.vx=0;e.vy=0;e.pushVx=0;e.pushVy=0;e.warp=(e.warp||0)+1;
      this.applyStatus(e,{stun:v.stunMs},now,id,0);
    });
  },
  endAuction(out,id,sk){
    if (sk.auction.pool>0) out.push({id,amount:Math.round(sk.auction.pool),source:'auction',spread:true});
    sk.auction=null;
  },
  // 투사체 아군화: once a second, each owner turns the enemy shot nearest to them.
  betrayShots(betrayers,now){
    const v=V.shotBetrayal,shots=[];
    for (const s of this.projectiles) {
      if (s.owner!=='enemy'||s.until<=now||s.unblockable||s.kind==='sickle'||s.kind==='clockhand'||s.kind==='wheel'||s.kind==='guardianOrb'||s.recallBlade) continue;
      if (!s.bornAt) s.bornAt=now;
      if (now-s.bornAt>=v.minAgeMs) shots.push(s);
    }
    for (const owner of betrayers) {
      const st=this.attackState.get(String(owner._id));
      if (!st||!shots.length) continue;
      const sk=this.sk(st);
      if (now<(sk.betrayAt||0)) continue;
      let best=null,bd=Infinity;
      for (const s of shots) {const d=near(owner,s);if (s.owner==='enemy'&&d<bd) {bd=d;best=s;}}
      if (!best) continue;
      sk.betrayAt=now+v.intervalMs;
      this.betrayShot(best,owner,now);
    }
  },
  betrayShot(s,owner,now){
    const v=V.shotBetrayal,id=String(owner._id),mod=modifiers(owner.augments);
    const t=this.byId(s.sourceId)||this.enemies.filter(e=>!(e.spawnUntil>now)&&!(e.invulnUntil>now)&&e.hp>0&&!e.part).sort((a,b)=>near(a,s)-near(b,s))[0];
    if (!t) return;
    const d=near(t,s)||1;
    Object.assign(s,{owner:'player',sourceId:id,vx:(t.x-s.x)/d*v.speed,vy:(t.y-s.y)/d*v.speed,damage:Math.max(1,Math.round(this.skillBase(owner,mod,this.sk(this.combatState(id,owner.lv||1)),now)*v.power)),
      until:now+v.flightMs,hitIds:[],crit:!!mod.own.deadlyReflect,returnAt:0,land:null,homing:0,pierce:false,swattable:false});
    this.reward(id).hits.push({id:`betray-${++this.sequence}`,x:s.x,y:s.y,toX:t.x,toY:t.y,damage:0,burst:'betray'});
  },
});
function install(Arena,shared){Object.assign(Arena.prototype,methods(shared));}
module.exports={install};
