// Casting, recasts and cast-time augment hooks.
// Installed onto EnemyArena.prototype by skillEngine.js, which injects the shared helpers.
const rules=require('../../../frontend/src/gameRules');
const {CROSS_SCAR_SWING,crossScarDuration}=require('../../../frontend/src/skillBook');
const {hazardTouches}=require('../../../frontend/src/hazardGeometry');
const {clampArenaPoint}=require('../../../frontend/src/arenaGeometry');
const cooldownSync=require('./cooldownSync');
const {modifiers,specFor,SKILLS,PLAYER_BASE}=rules,V=rules.AUGMENT_VALS;
const SERVER_SPELLS=new Set(['heal','barrier','ignite','exhaust']);
// Playtest: hammer hits felt weak, so stun and knockback exceed the rpsSword vals.
// 무장 해제: mirrors disarmedSkillOf in frontend/src/skills.js; keep both in step.
function disarmedSkillOf(owned,loadout){
  const list=(owned||[]).filter(a=>a!=='singleFocus');
  if (!list.includes('disarm')) return null;
  const swapped=list.map(a=>a==='disarm'?'singleFocus':a);
  const lost=rules.lostSkillOf(swapped,loadout);
  if (lost) return lost;
  const learned=rules.validSkills(loadout),at=swapped.indexOf('singleFocus');
  for (let i=at+1;i<swapped.length;i++) {
    const a=swapped[i];
    if (a.startsWith(rules.LEARN_PREFIX)&&learned.includes(a.slice(rules.LEARN_PREFIX.length))) return a.slice(rules.LEARN_PREFIX.length);
  }
  return null;
}

// 검 길이(증강·성흔의 mod.length)에 비례해 길이만 늘리는 스킬. 굵기는 그대로 둔다.
const MINI_CROSS_LEN=220,BOOMERANG_ECHO_W=45;
const SWORD_SIZED={iaido:f=>f.t==='hit'&&f.look==='iaido',crossScar:f=>f.t==='hit',swordWall:f=>f.t==='wall'};
function swordSized(skill,spec,mod){
  const pick=SWORD_SIZED[skill],k=(mod&&mod.length)||1;
  if (!pick||!spec||k===1) return spec;
  return {...spec,fx:spec.fx.map(f=>{
    if (!pick(f)) return f;
    const g={...f};
    if (g.len) g.len=Math.round(g.len*k);
    if (g.range) g.range=Math.round(g.range*k);
    return g;
  })};
}

const methods=({QWER,SPELL_IDS,def,kitFor,H,near,SWORD_LEN,BLADE_OWNER,SK_BLADES})=>({
  // ----- casting -----
  castSkill(player,state,mod,burst,now,scale=1,ownerSk=null){
    const id=String(player._id),sk=this.sk(state),kit=kitFor(player),spellId=burst.id;
    if (!burst.copy&&!burst.source&&now<(sk.crossScarUntil||0)) return;
    if (!burst.copy&&!burst.source&&(player.sleepUntil||0)>now) return;
    if (spellId==='parryStance'&&!burst.auto&&!burst.copy&&!burst.source) return;
    if (typeof spellId!=='string'||(!kit.includes(spellId)&&sk.rouletteNow!==spellId&&!this.batch28Allow(sk,spellId,now))) return;
    const d=def(spellId);if (!d) return;
    if (![burst.x,burst.y,burst.dx,burst.dy].every(Number.isFinite)) return;
    if (near(burst,player)>420) return;
    const recast=burst.kind==='recast';
    if (d.pveOnly&&this.mode==='pvp') return;
    if (mod.own.singleFocus&&QWER.has(spellId)&&(player.focusedSkill||rules.lostSkillOf(player.augments,player.loadout))===spellId) return;
    if (QWER.has(spellId)&&disarmedSkillOf(player.augments,player.loadout)===spellId) return;
    const spec=swordSized(spellId,specFor(spellId,player.augments),mod);
    const baseCd=spec?spec.cooldown:d.cooldown;
    const specialistCut=mod.originSpecialistSkill===spellId&&V.originSpecialist?V.originSpecialist.cooldownCut:0;
    const skillCdMult=mod[`${spellId}Cooldown`]??1;
    let lastCharge=false,amp=false,perfect=false;
    const copy=burst.copy===true;
    const isTurretCopy=!!(burst.source&&/^turret-\d+$/.test(burst.source));
    const ownerCastAt=ownerSk&&Math.max(ownerSk.castAt[spellId]??-Infinity,spellId==='reverse'?ownerSk.lastPassiveReverseAt??-Infinity:-Infinity);
    const ownerMatched=isTurretCopy&&ownerSk&&now-ownerCastAt<1500;
    const passiveReverse=spellId==='reverse'&&burst.passiveReverse===true&&!recast&&!copy&&!burst.source;
    // Allow for the cast reports to arrive on different sync frames.
    const parryReverse=passiveReverse&&this.batch35ParryCast(sk,mod,now);
    if (passiveReverse&&!parryReverse&&(!mod.own.passiveReverse||now-(sk.lastPassiveReverseAt??-Infinity)<V.passiveReverse.intervalMs-250)) return;
    if (!recast&&!copy&&!ownerMatched) {
      cooldownSync.applyServerRefunds(state,sk,player,mod,now,rules,V);
      const maxCharges=(spec&&spec.charges)||d.charges;
      const accelRate=cooldownSync.effectiveAccelRate(sk,mod,player,now,rules,V);
      if(maxCharges&&!this.noCooldown){
        const charges=sk.charges||(sk.charges={}),cooldown=baseCd*skillCdMult*(QWER.has(spellId)?mod.hasteCooldown:mod.spellCooldown)*(1-specialistCut);
        const c=charges[spellId]||(charges[spellId]={left:maxCharges,next:0});
        // The server's refill timeline starts when the cast arrives, so network
        // jitter, refunds, and real-time accelerators can put the client ahead.
        const slack=cooldown*Math.max(0.4,1-0.85/accelRate);
        if(c.left<maxCharges&&now>=c.next-slack){const n=1+Math.floor(Math.max(0,now+slack-c.next)/cooldown);c.left=Math.min(maxCharges,c.left+n);c.next+=n*cooldown;}
        if(c.left<=0){
          cooldownSync.rejectCast(state,sk,player,mod,spellId,'charge',Math.max(0,(c.next||0)-now),now,c.left,rules,V);
          return;
        }
        if(c.left>=maxCharges)c.next=now+cooldown;
        c.left--;lastCharge=c.left===0;
      }
      // Turrets wait the normal cooldown until the cap; the last one starts duration + cooldown.
      const turretRoom=spellId==='turret'&&(sk.liveTurrets||[]).filter(t=>t.until>now).length<this.turretCap(mod);
      const charged=maxCharges||(spellId==='blink'&&mod.own.blinkCharge)||turretRoom;
      const hasRefund=(spellId==='accel'&&mod.own.chain)||(spellId==='thrust'&&mod.own.execute)||(spellId==='boomerang'&&(mod.own.xQ03||mod.own.boomerangCatch||mod.own.wildBoomerang))||(spellId==='crossScar'&&mod.own.critRhythmCross)||(spellId==='parryStance'&&mod.own.parryAbsolute)||(spellId==='blink'&&mod.own.dashRefund);
      const gap=cooldownSync.computeCooldownGap({id:spellId,baseCd,skillCdMult,isQ:QWER.has(spellId),mod,sk,player,now,rules,V,hasRefund,charged,specialistCut});
      const freed=sk.free&&sk.free[spellId];
      if (!passiveReverse) {
        if (freed) sk.free[spellId]=false;
        if (!this.noCooldown&&!freed&&now-(sk.castAt[spellId]??-Infinity)<gap) {
          const readyIn=Math.max(0,(sk.castAt[spellId]??0)+gap-now);
          cooldownSync.rejectCast(state,sk,player,mod,spellId,'gap',readyIn,now,undefined,rules,V);
          return;
        }
      }
      if (spellId==='blink') {sk.rushChain=freed&&now-(sk.rushHitAt||0)<=V.chainRush.windowMs?(sk.rushChain||0)+1:0;sk.rushHit=false;sk.dashRefundSeen=new Set();sk.exhaustBlinkRefunded=false;}
      if (QWER.has(spellId)) {
        amp=!!mod.own.skillAmp&&!recast&&!copy&&!burst.source&&this.rotationStep(sk,'skillAmp',spellId,V.skillAmp.skills);
        const dur=cooldownSync.skillDurationMs(player,mod,spellId,rules,V);
        perfect=!!mod.own.perfectTiming&&!passiveReverse&&!charged&&this.perfectTimed(sk,spellId,baseCd*skillCdMult*mod.hasteCooldown*(1-specialistCut)/accelRate,now,dur);
      }
      if (burst.lastCharge===true&&spellId==='dash'&&mod.own.dashCharge) lastCharge=true;
      if (passiveReverse&&!parryReverse) sk.lastPassiveReverseAt=now;
      else sk.castAt[spellId]=now;
      if (spec?.scarSwing&&!burst.source) sk.crossScarUntil=now+crossScarDuration(spec.scarSwing);
      sk.recasts[spellId]=0;
      if (QWER.has(spellId)) {sk.casts.push({id:spellId,at:now});sk.casts=sk.casts.filter(c=>now-c.at<8000);sk.lastQ={id:spellId,burst:{...burst}};}
      sk.lastCastAt=now;
      if (!burst.source&&!SERVER_SPELLS.has(spellId)) this.onChronoCast(player,id,sk,mod,now);
    }
    const len=Math.hypot(burst.dx,burst.dy)||1,dx=burst.dx/len,dy=burst.dy/len;
    const origin=[burst.ox,burst.oy].every(Number.isFinite)&&Math.hypot(burst.ox-player.x,burst.oy-player.y)<700?{x:burst.ox,y:burst.oy}:{x:burst.x,y:burst.y};
    const ctx={player,id,state,sk,mod,now,dx,dy,pos:{x:burst.x,y:burst.y},origin,burst,source:burst.source,copy,echo:copy,base:this.skillBase(player,mod,sk,now)*scale*(isTurretCopy&&mod.own.workshopHeart?1+V.workshopHeart.bonus:1)*(mod.originSpecialistSkill===spellId?V.originSpecialist.damage:1)};
    if (mod.own.selfDestruct&&SPELL_IDS.has(spellId)&&!recast&&!copy&&!burst.source) this.selfDestruct(player,id,sk,mod,now);
    if (sk.tipBuffReady) {ctx.base*=V.tipWatch.damage;sk.tipBuffReady=false;}
    let volleyBonus=0;
    if (burst.volley===true&&mod.own.volleyCast&&!recast) {
      const win=sk.volleyWin&&now-sk.volleyWin.at<V.volleyCast.intervalMs*.9?sk.volleyWin:(sk.volleyWin={at:now,n:0});
      if (win.n<V.volleyCast.maxExtra) {win.n++;volleyBonus=V.volleyCast.damage;}
    }
    const bonus=(lastCharge&&mod.own.lastCharge?V.lastCharge.damage:0)+(amp?V.skillAmp.damage:0)+(perfect?V.perfectTiming.damage:0)+volleyBonus+this.batch27Bonus(sk,mod,spellId,recast,copy,burst.source,now)+this.batch30Bonus(sk,mod,spellId,recast,copy,burst.source,now);
    if (bonus>0) {
      ctx.base*=1+bonus;
      if (!spec) sk.castBoost={factor:1+bonus,until:now+Math.max(600,d.duration||0)};
    }
    if (mod.own.singleFocus&&QWER.has(spellId)) ctx.base*=V.singleFocus.damage;
    if (mod.own.wizard&&QWER.has(spellId)) ctx.base*=V.wizard.damage;
    if (mod.own.moveShot) {
      if (rules.MOVERS.includes(spellId)) sk.moveShotReady=true;
      else if (!recast&&sk.moveShotReady&&QWER.has(spellId)&&(!spec||spec.fx.some(f=>f.power>0))) {
        sk.moveShotReady=false;ctx.base*=1+V.moveShot.damage;
        if (!spec) sk.buffs.push({dmg:V.moveShot.damage,steal:0,until:now+Math.max(600,d.duration||0)});
      }
    }
    if (recast) return this.recastSkill(ctx,spellId);
    if (spellId==='iaido'&&spec) {
      const cut=spec.fx.find(f=>f.t==='hit');
      if (cut) {
        const iaidoFx=def('iaido').fx[0];
        const range=cut.shape==='circle'?(cut.r||def('slam').radius):(cut.len||iaidoFx.len),lockMs=cut.delay||iaidoFx.delay;
        const hold=e=>{
          e.rootUntil=Math.max(e.rootUntil||0,now+lockMs);
          this.cancelDash(e,now);
          e.vx=0;e.vy=0;e.pushVx=0;e.pushVy=0;
        };
        const lock=this.enemies.filter(e=>!(e.spawnUntil>now)&&!(e.invulnUntil>now)&&e.hp>0&&!e.part&&near(e,ctx.pos)<=range+(e.r||0))
          .sort((a,b)=>(b.hp||0)-(a.hp||0)||(b.hpmax||0)-(a.hpmax||0)||near(a,ctx.pos)-near(b,ctx.pos))[0];
        if (lock) {
          hold(lock);
          const dx=lock.x-ctx.pos.x,dy=lock.y-ctx.pos.y,distance=Math.hypot(dx,dy);
          if (cut.shape!=='circle'&&distance>0) {
            ctx.dx=dx/distance;ctx.dy=dy/distance;
          }
        }
        if (mod.own.iaidoSpiritBomb&&!ctx.source) {
          const until=now+lockMs;
          this.invulnerableUntil.set(id,Math.max(this.invulnerableUntil.get(id)||0,until));
          player.invulnerableUntil=Math.max(player.invulnerableUntil||0,until);
          for (const e of this.enemies) if (e!==lock&&e.hp>0&&!e.part&&near(e,ctx.pos)<=950) hold(e);
        }
      }
    }
    const echoSequence=mod.own.skillEchoMark&&QWER.has(spellId)&&!copy&&!ctx.source?this.sequence:null;
    if (spec) for (const f of this.batch29Fx(ctx,spellId,this.batch26Fx(ctx,spellId,this.batch25Fx(ctx,spellId,this.batch24Fx(ctx,spellId,spec))))) this.applyFx(ctx,spellId,f,spec);
    if (echoSequence!==null) ctx.echoZones=this.zones.filter(z=>z.owner===id&&z.skill===spellId&&z.power>0&&!z.copy&&Number(z.id.slice(2))>echoSequence);
    if(spellId==='blink'&&scale===1){
      const until=now+mod.dashInvulnerable;
      this.invulnerableUntil.set(id,Math.max(this.invulnerableUntil.get(id)||0,until));
      player.invulnerableUntil=Math.max(player.invulnerableUntil||0,until);sk.dashInvulnerableUntil=until;
    }
    this.castHooks(ctx,spellId,spec);
    this.castAugments(ctx,spellId,spec);
    this.batch26Cast(ctx,spellId,spec);
    this.batch27Cast(ctx,spellId,spec);
    this.batch28Cast(ctx,spellId);
    this.batch30Cast(ctx,spellId);
    this.batch31Cast(ctx,spellId);
    this.batch32Cast(ctx,spellId);
    this.batch33Cast(ctx,spellId);
    this.batch35Cast(ctx,spellId);
    this.batch17Cast(ctx,spellId);
    this.batch18Cast(ctx,spellId);
    this.skillEchoes(ctx,spellId,spec);
    if (!copy&&!ctx.source&&SPELL_IDS.has(spellId)&&!SERVER_SPELLS.has(spellId)&&kit.includes(spellId)) {
      this.batch29Spell(ctx,spellId);
      this.metaDualSpellRhythm(ctx,spellId);
    }
    if (mod.own.skillCopy&&!QWER.has(spellId)&&!SERVER_SPELLS.has(spellId)) this.copyLast(player,state,mod,sk,now);
  },
  perfectTimed(sk,skill,cooldown,now,dur){
    const prev=sk.castAt[skill];
    if (prev===undefined) return false;
    const active=dur!==undefined?dur:(def(skill).duration||0);
    const ready=prev+active+cooldown,v=V.perfectTiming;
    return now>=ready-v.earlyMs&&now-ready<=v.windowMs;
  },
  // 스킬 복사: the last Q/W/E/R skill goes out again beside a spell cast, at reduced power and without touching cooldowns.
  copyLast(player,state,mod,sk,now){
    const last=sk.lastQ;
    if (!last) return;
    const burst=Object.assign({},last.burst,{kind:'cast',id:last.id,x:player.x,y:player.y,ox:player.x,oy:player.y,copy:true});
    this.castSkill(player,state,mod,burst,now,V.skillCopy.power);
  },
  applyFx(ctx,skill,f,spec){
    const {player,sk,now,mod}=ctx,h=H(player);
    if (f.t==='hit') {
      const sweep=f.skate&&!ctx.source&&!ctx.copy;
      if (skill==='needleRain'&&f.look==='needleRain'&&f.shape==='line'&&f.at==='self') {
        const needle=this.addZone(ctx,skill,f,{followOwner:!ctx.source&&!ctx.copy});
        if (mod.own.returningNeedles) (ctx.needleShots||(ctx.needleShots=[])).push(needle);
        return needle;
      }
      if (skill==='iaido'&&f.look==='iaido'&&f.shape==='line'&&!f.tag&&!ctx.copy&&!ctx.source) {
        return this.addZone(ctx,skill,f,{iaidoAim:true});
      }
      return this.addZone(ctx,skill,f,sweep?{sweepOwner:true,rehitMs:f.every,until:now+f.last}:undefined);
    }
    if (f.t==='shield') {const ms=skill==='bladeVeil'&&ctx.mod.own.barrierReflector?Math.round(f.ms*V.barrierReflector.durationScale):f.ms;const sc=skill==='bladeVeil'&&ctx.mod.own.veilCitadelStorm?V.veilCitadelStorm.shieldScale:1;this.giveShield(ctx,f.pct*h*sc,ms,f.src);return;}
    if (f.t==='heal') {this.giveHeal(ctx,f.pct*h);return;}
    if (f.t==='hot') {sk.hot={pct:f.pct,last:f.last||f.pct,left:f.ticks,nextAt:now+1000,skill};return;}
    if (f.t==='guard') {sk.guards.push({dr:f.dr,until:now+f.ms,thorns:f.thorns||0,count:0,skill});return;}
    if (f.t==='parry') {sk.parry={until:now+f.ms,power:f.power,r:f.r,slow:f.slow,base:ctx.base};return;}
    if (f.t==='buff') {sk.buffs.push({dmg:f.dmg,steal:f.steal||0,until:now+f.ms});sk.buffs=sk.buffs.filter(b=>b.until>now);return;}
    if (f.t==='cost') {sk.hpCost=(sk.hpCost||0)+Math.floor((player.hp||0)*f.pct);return;}
    if (f.t==='shots') {
      const guard={r:f.r,until:now+f.ms,left:f.max,skill};sk.shots.push(guard);
      return;
    }
    if (f.t==='wall'&&ctx.mod.own.swordWallPrison) {
      const v=V.swordWallPrison,own=ctx.mod.own;
      const r=own.rearWall?Math.round(v.radius*V.rearWall.lenScale):v.radius;
      const status=own.xW08||own.wallChill?{}:undefined;
      if (own.xW08) Object.assign(status,{burn:[V.xW08.burn,V.xW08.burnMs],inclusiveBurnEnd:true});
      if (own.wallChill) status.slow=[V.wallChill.slow,V.wallChill.slowMs];
      const z=this.addZone(ctx,skill,{look:'swordWallPrison',shape:'circle',at:'self',follow:true,r,ring:v.ringWidth,every:v.everyMs,ticks:Math.max(1,Math.floor(f.ms/v.everyMs)),power:v.power,last:f.ms,status,tag:'prison'},
        {prisonIntercept:!!own.wallIntercept,intercepted:new Set(),prisonCitadel:!!own.wallCitadel,prisonLaunch:!!own.wallLaunch,prisonBank:own.wallBank?[]:null});
      sk.shots.push({r,until:now+f.ms,left:99,skill,prisonZone:z});
      return;
    }
    if (f.t==='wall') {
      const citadel=!!ctx.mod.own.wallCitadel,net=!!ctx.mod.own.wallNet,round=!!ctx.mod.own.roundWall;
      const group=`wg-${++this.sequence}`,ox=ctx.pos.x,oy=ctx.pos.y,ms=f.ms;
      const groupCenter={x:ox,y:oy};
      let firstInGroup=true;
      const add=(cx,cy,nx,ny,a,off=0,lenArg=f.len)=>{
        const len=lenArg*.35;
        const w={id:`w-${++this.sequence}`,group,owner:ctx.id,ox:cx,oy:cy,off,emergeMs:260,fullLen:lenArg,
          x:cx-Math.cos(a)*len/2,y:cy-Math.sin(a)*len/2,cx,cy,angle:a,len,w:30,born:now,until:now+ms,nx,ny,
          moveDx:(citadel||round)?ctx.dx:nx,moveDy:(citadel||round)?ctx.dy:ny,centerLeader:firstInGroup,groupCenter,
          power:f.power||0,push:f.push||0,base:ctx.base,bank:ctx.mod.own.wallBank?[]:null,chase:ctx.mod.own.wallChase?V.wallChase.speed*V.wallChase.baseSpeed:0,impact:!!ctx.mod.own.wallImpact,burn:!!ctx.mod.own.xW08,chill:!!ctx.mod.own.wallChill,launch:!!ctx.mod.own.wallLaunch,
          net,citadel,pin:!!ctx.mod.own.wallPinStun,passage:!!ctx.mod.own.wallPassage,intercept:!!ctx.mod.own.wallIntercept,
          citadelCenter:citadel?groupCenter:null,citadelHex:citadel&&round,citadelRadius:citadel?(round?Math.round((f.len/2)*1.2):f.len/2):0};
        firstInGroup=false;
        this.walls.push(w);
      };
      if (citadel&&round) {
        const hexR=Math.round((f.len/2)*1.2),apothem=hexR*Math.cos(Math.PI/6);
        for (let i=0;i<6;i++) {
          const a=i*Math.PI/3,nx=Math.cos(a),ny=Math.sin(a);
          add(ox+nx*apothem,oy+ny*apothem,nx,ny,a+Math.PI/2,0,hexR);
        }
      } else if (citadel) {
        const half=f.len/2;
        for(const [cx,cy,nx,ny,a] of [[ox,oy-half,0,-1,0],[ox+half,oy,1,0,Math.PI/2],[ox,oy+half,0,1,Math.PI],[ox-half,oy,-1,0,-Math.PI/2]]) add(cx,cy,nx,ny,a,0,f.len);
      } else if (round) {
        const rLen=V.roundWall.radius,apothem=rLen*Math.cos(Math.PI/6);
        for (let i=0;i<6;i++) {
          const a=i*Math.PI/3,nx=Math.cos(a),ny=Math.sin(a);
          add(ox+nx*apothem,oy+ny*apothem,nx,ny,a+Math.PI/2,0,rLen);
        }
      } else {
        const rear=!!ctx.mod.own.rearWall;
        const wnx=rear?-ctx.dx:ctx.dx,wny=rear?-ctx.dy:ctx.dy;
        const wAngle=Math.atan2(wny,wnx)+Math.PI/2;
        add(ox,oy,wnx,wny,wAngle,Math.abs(f.off||0),f.len);
      }
      if(net||citadel||round){
        const groups=[...new Set(this.walls.filter(w=>w.owner===ctx.id&&!w.launched&&w.until>now).map(w=>w.group))];
        const removed=new Set(groups.slice(0,Math.max(0,groups.length-(net?2:1))));
        this.walls=this.walls.filter(w=>!removed.has(w.group));
      }
      return;
    }
    if (f.t==='sanctum') {
      const z={id:`z-${++this.sequence}`,owner:ctx.id,skill,look:ctx.mod.own.sereneYard?'sereneSanctuary':'sanctuary',shape:'circle',x:ctx.pos.x,y:ctx.pos.y,r:f.r,born:now,armAt:now,until:now+f.ms,sanctum:{heal:f.heal,dr:f.dr},power:0,ticksLeft:0,hitIds:new Set()};
      this.zones.push(z);
      if (mod.own.mobileZone&&!ctx.source) this.mobilize(z,now);
      return;
    }
    if (f.t==='record') {sk.record={until:now+f.ms,taken:0,share:f.share,max:f.max,base:ctx.base};return;}
    if (f.t==='clearShots') {for (const s of this.projectiles) if (s.owner==='enemy'&&!s.unblockable&&Math.hypot(s.x-ctx.pos.x,s.y-ctx.pos.y)<f.r) this.clearShot(s,ctx.id,now);return;}
    if (f.t==='decoy') {
      // One decoy per owner; it stays until enemies break it.
      for (const d of this.decoys) if (d.owner===ctx.id&&!d.flag&&!d.mirror) d.until=now;
      if (ctx.mod.own.decoyLegion) {
        const v=V.decoyLegion,lim=rules.worldLimit(this.mode)-30,hp=Math.round(h*(f.hp||2)*v.hpScale*(ctx.mod.own.decoyIronStuffing?1+V.decoyIronStuffing.hpBonus:1));
        for (let i=0;i<v.count;i++) {
          const a=i*Math.PI*2/v.count;
          this.decoys.push({id:`d-${++this.sequence}`,owner:ctx.id,x:Math.max(-lim,Math.min(lim,ctx.pos.x+Math.cos(a)*v.spreadRadius)),y:Math.max(-lim,Math.min(lim,ctx.pos.y+Math.sin(a)*v.spreadRadius)),r:f.r,hp,hpmax:hp,until:now+v.durationMs});
        }
        return;
      }
      const golem=ctx.mod.own.decoyMarchingGolem?V.decoyMarchingGolem:null;
      const hpmax=Math.round(h*(f.hp||2)*(ctx.mod.own.decoyIronStuffing?1+V.decoyIronStuffing.hpBonus:1)*(golem?golem.hpScale:1));
      this.decoys.push({id:`d-${++this.sequence}`,owner:ctx.id,x:ctx.pos.x,y:ctx.pos.y,r:f.r,hp:hpmax,hpmax,until:f.ms?now+f.ms:now+600000,...(golem?{golem:true,size:golem.sizeScale}:{})});
      if (ctx.mod.own.decoyWideTaunt) {
        const v=V.decoyWideTaunt;
        for (const e of this.enemies) if (e.hp>0&&near(e,ctx.pos)<=v.slowRadius) {e.slowUntil=Math.max(e.slowUntil||0,now+v.slowMs);e.slowFactor=Math.min(e.slowFactor||1,v.slow);}
      }
      return;
    }
    if (f.t==='trail') {sk.trail={until:now+f.ms,r:f.r,last:f.last,power:f.power,base:ctx.base,lx:null,ly:null};return;}
    if (f.t==='beat') {sk.beat={until:now+f.ms,power:f.power,used:false,hits:0};return;}
    if (f.t==='banner') {
      const z={id:`z-${++this.sequence}`,owner:ctx.id,skill,look:'warBanner',shape:'circle',x:ctx.pos.x,y:ctx.pos.y,r:f.r,born:now,armAt:now,until:now+f.ms,banner:f.dmg,follow:!!(spec&&spec.follow),power:0,ticksLeft:0,hitIds:new Set()};
      this.zones.push(z);
      if (mod.own.mobileZone&&!ctx.source) this.mobilize(z,now);
    }
  },
  giveShield(ctx,amount,ms,src){
    const sk=ctx.sk,h=H(ctx.player);
    sk.pendingShield=Math.min(.6*h,Math.max(sk.pendingShield||0,Math.round(amount)));
    sk.pendingShieldMs=Math.max(sk.pendingShieldMs||0,ms);
    if (src) {sk.shieldSrc=src;sk.shieldSrcUntil=ctx.now+ms;sk.shieldSrcAmount=amount;}
  },
  giveHeal(ctx,amount){
    const mod=ctx.mod;
    ctx.sk.pendingHeal=(ctx.sk.pendingHeal||0)+Math.round(amount*mod.healScale);
  },
  // Takes ms off every equipped Q/W/E/R cooldown, on the client display and on the server's own timeline.
  shaveCooldowns(ctx,ms){
    const {sk,player,mod,now}=ctx;
    const state=ctx.state||(player&&this.attackState.get(String(player._id)));
    sk.refunds.push({allSkills:true,ms});
    cooldownSync.applyServerRefunds(state,sk,player,mod||modifiers(player.augments),now||Date.now(),rules,V);
  },
  freeCast(ctx,skill){
    const {sk,player}=ctx;
    sk.refunds.push({id:skill,pct:1});
    sk.free=sk.free||{};sk.free[skill]=true;
    const spec=specFor(skill,player.augments),max=(spec&&spec.charges)||def(skill).charges,c=sk.charges&&sk.charges[skill];
    if (c&&max) c.left=Math.min(max,c.left+1);
  },
  // Hooks for the original abilities' exclusive augments and the combos.
  castHooks(ctx,skill,spec){
    // 태풍: invulnerable for the whole (1s shorter) spin-up.
    if (skill==='accel'&&ctx.mod.own.tempest&&!ctx.source) {
      const accel=SKILLS.find(s=>s.id==='accel'),until=ctx.now+accel.duration-V.tempest.durationCutMs;
      this.invulnerableUntil.set(ctx.id,Math.max(this.invulnerableUntil.get(ctx.id)||0,until));ctx.player.invulnerableUntil=Math.max(ctx.player.invulnerableUntil||0,until);
    }
    const {mod,sk,now}=ctx,own=mod.own,f=(o)=>this.addZone(ctx,skill,o);
    if (skill==='blink'&&own.xE02) {
      const z=f({look:'suddenStop',shape:'cone',at:'self',len:Math.round(V.xE02.length*mod.length),spread:V.xE02.spread*Math.PI/180,delay:V.xE02.delayMs,power:V.xE02.power,status:{slow:[V.xE02.slow,V.xE02.slowMs]},tag:'e02'});
      if (z) z.followOwner=true;
    }
    if (skill==='blink'&&own.xD01) f({look:'blink',shape:'circle',at:'origin',r:V.xD01.radius,ticks:V.xD01.ticks,every:V.xD01.intervalMs,once:true,power:V.xD01.power,last:V.xD01.durationMs,tag:'fold'});
    if (skill==='bladeVeil') {
      const baseDur=(spec&&spec.duration)||def('bladeVeil').duration;
      const dur=Math.round(baseDur*(own.barrierReflector?V.barrierReflector.durationScale:1))+(own.veilOrbitBlades?V.veilOrbitBlades.extraMs:0);
      sk.veilUntil=now+dur;
      sk.veilHitRefund=0;sk.veilCritRestore=0;sk.veilShotRestore=0;sk.veilOverloadStacks=0;sk.veilShattered=false;sk.veilAuraAt=now+V.veilRazorAura.everyMs;
      sk.veilDischargeStacks=0;sk.veilDischarged=false;
      if (own.barrierReflector) ctx.player.reflectUntil=Math.max(ctx.player.reflectUntil||0,now+dur);
      if (own.veilShatterStun) (sk.later=sk.later||[]).push({at:now+dur,run:()=>this.fireVeilShatter(ctx.player,ctx.id,sk,mod,now+dur,false)});
      if (own.veilCounterDischarge) (sk.later=sk.later||[]).push({at:now+dur,run:()=>this.fireVeilDischarge(ctx.player,ctx.id,sk,mod,now+dur)});
      if (own.veilMendFinish) {
        (sk.later=sk.later||[]).push({at:now+dur,run:()=>{
          const p2=this.playerInfo.get(ctx.id)||ctx.player;
          if (p2&&p2.hp>0&&(p2.shield||0)>=1) {
            const hpMax=H(p2),healAmt=Math.round(hpMax*V.veilMendFinish.healPct*(mod.healScale||1));
            if (healAmt>0) sk.pendingHeal=(sk.pendingHeal||0)+healAmt;
          }
        }});
      }
    }
    if (skill==='decoy'&&own.decoySwiftEscape) this.giveShield(ctx,V.decoySwiftEscape.shield*H(ctx.player),V.decoySwiftEscape.shieldMs,'decoySwiftEscape');
    if (skill==='decoy'&&own.comboDecoyBlink) sk.refunds.push({id:'blink',pct:V.comboDecoyBlink.blinkRefund});
    if (skill==='blink'&&own.comboBloodFuelBlink) sk.refunds.push({id:'bloodFuel',ms:V.comboBloodFuelBlink.fuelRefundMs});
    if (skill==='blink'&&own.comboHealBlink) {
      sk.pendingHeal=(sk.pendingHeal||0)+Math.round(H(ctx.player)*V.comboHealBlink.healPct*(mod.healScale||1));
      sk.refunds.push({id:'heal',ms:V.comboHealBlink.healRefundMs});
    }
    if (skill==='blink'&&own.comboBladeVeilBlink) this.giveShield(ctx,V.comboBladeVeilBlink.shield*H(ctx.player),V.comboBladeVeilBlink.shieldMs,'veilBlink');
    if (own.decoyEchoPuppet&&this.decoys.some(d=>d.owner===ctx.id&&d.until>now&&d.hp>0)&&this.icd(sk,'decoyEchoPuppet',V.decoyEchoPuppet.icdMs,now)) {
      const v=V.decoyEchoPuppet;
      for (const d of this.decoys) if (d.owner===ctx.id&&d.until>now&&d.hp>0) {
        const t=this.enemies.filter(e=>!(e.spawnUntil>now)&&!(e.invulnUntil>now)&&e.hp>0&&Math.hypot(e.x-d.x,e.y-d.y)<=v.range+e.r).sort((a,b)=>Math.hypot(a.x-d.x,a.y-d.y)-Math.hypot(b.x-d.x,b.y-d.y))[0];
        if (t) this.zones.push({id:`z-${++this.sequence}`,owner:ctx.id,skill:'decoy',look:'thrust',tag:'decoyEcho',shape:'line',x:d.x,y:d.y,angle:Math.atan2(t.y-d.y,t.x-d.x),len:v.len,w:v.width,born:now,armAt:now,nextAt:now,ticksLeft:1,until:now+220,power:v.power,base:ctx.base,hitIds:new Set(),aug:true});
      }
    }
    if (skill==='blink'&&own.comboDecoyBlink) {
      const v=V.comboDecoyBlink,shared=new Set();
      for (const d of this.decoys) if (d.owner===ctx.id&&d.until>now&&d.hp>0) {
        this.zones.push(this.demoBlast({id:`z-${++this.sequence}`,owner:ctx.id,skill:'decoy',look:'ringBurst',tag:'decoyBlink',shape:'circle',x:d.x,y:d.y,r:v.radius,born:now,armAt:now,nextAt:now,ticksLeft:1,until:now+260,power:v.power,base:ctx.base,status:{stun:v.stunMs},hitIds:shared,aug:true},now));
      }
    }
    if (skill==='bloodFuel') {
      const dur=((spec&&spec.duration)||def('bloodFuel').duration)+(own.bloodFuelCrimsonBlades?V.bloodFuelCrimsonBlades.extraMs:0);
      sk.bloodFuelUntil=now+dur;
      sk.fuelSiphonRefund=0;sk.fuelSiphonHits=0;sk.bloodBoilList=[];sk.crimsonLordSaved=false;sk.crimsonLordPool=0;
      if (own.bloodFuelCrimsonLord) (sk.later=sk.later||[]).push({at:sk.bloodFuelUntil,run:()=>{
        if (sk.crimsonLordPool>0&&ctx.player.hp>0) {
          const cap=ctx.base*V.bloodFuelCrimsonLord.capAtk,dmg=Math.min(cap,sk.crimsonLordPool);sk.crimsonLordPool=0;
          const hits=this.enemies.filter(e=>e.hp>0&&Math.hypot(e.x-ctx.player.x,e.y-ctx.player.y)<=V.bloodFuelCrimsonLord.radius+e.r);
          for (const e of hits) this.damageEnemy(e,Math.max(1,Math.round(dmg)),ctx.id,{flags:{aug:'bloodFuelCrimsonLord'}},sk.bloodFuelUntil);
          if (hits.length) sk.pendingHeal=(sk.pendingHeal||0)+Math.round(H(ctx.player)*V.bloodFuelCrimsonLord.endHealPct*(mod.healScale||1));
          this.zones.push({id:`z-${++this.sequence}`,owner:ctx.id,skill:'bloodFuel',look:'ringBurst',tag:'crimsonLord',shape:'circle',x:ctx.player.x,y:ctx.player.y,r:V.bloodFuelCrimsonLord.radius,born:sk.bloodFuelUntil,armAt:sk.bloodFuelUntil,nextAt:sk.bloodFuelUntil,ticksLeft:0,until:sk.bloodFuelUntil+260,power:0,base:0,hitIds:new Set(),aug:true});
        }
      }});
      if (own.bloodFuelBloodBoil) (sk.later=sk.later||[]).push({at:sk.bloodFuelUntil,run:()=>{
        for (const e of (sk.bloodBoilList||[])) if (e.hp>0&&e.bloodBoilUntil>now) {
          this.zones.push({id:`z-${++this.sequence}`,owner:ctx.id,skill:'bloodFuel',look:'ringBurst',tag:'bloodBoil',shape:'circle',x:e.x,y:e.y,r:V.bloodFuelBloodBoil.radius,born:sk.bloodFuelUntil,armAt:sk.bloodFuelUntil,nextAt:sk.bloodFuelUntil,ticksLeft:1,until:sk.bloodFuelUntil+260,power:V.bloodFuelBloodBoil.power,base:ctx.base,status:{stun:V.bloodFuelBloodBoil.stunMs},hitIds:new Set(),aug:true});
        }
        sk.bloodBoilList=[];
      }});
      if (own.comboIgniteFuel&&ctx.state.igniteUntil>now) this.comboIgniteFuel(ctx);
      if (own.bloodFuelFreshStart) {
        const hpMax=H(ctx.player),healAmt=Math.round(hpMax*V.bloodFuelFreshStart.healPct*(mod.healScale||1));
        if (healAmt>0) sk.pendingHeal=(sk.pendingHeal||0)+healAmt;
        ctx.player.slowUntil=0;ctx.player.rootUntil=0;
      }
    }
    if (skill==='bloodFuel'&&own.bloodFuelOverdrive) {
      if (sk.overdrive) sk.pendingHeal=(sk.pendingHeal||0)+Math.round(sk.overdrive.spent*(mod.healScale||1));
      const dur=(spec&&spec.duration)||def('bloodFuel').duration,buff={dmg:0,steal:0,until:now+dur};
      sk.buffs.push(buff);
      sk.overdrive={until:now+dur,nextAt:now+V.bloodFuelOverdrive.intervalMs,stacks:0,spent:0,buff};
    }
    if (skill==='accel'&&own.accelShieldSpin) sk.accelShieldGranted=0;
    if (skill==='slam') {sk.slamShatterRefund=0;sk.slamIgniteRefund=0;}
    if (skill==='slam'&&own.slamBastion) this.giveShield(ctx,V.slamBastion.shield*H(ctx.player),V.slamBastion.shieldMs,'slamBastion');
    if (skill==='swordWall'&&own.wallShelter) this.giveShield(ctx,V.wallShelter.shield*H(ctx.player),V.wallShelter.shieldMs,'wallShelter');
    if (skill==='swordWall'&&own.comboThrustWall) {
      const v=V.comboThrustWall,a=Math.atan2(ctx.dy,ctx.dx),nx=-Math.sin(a),ny=Math.cos(a),shared=new Set();
      for (const off of [-70,0,70]) {
        const z=this.addZone(ctx,'swordWall',{look:'thrust',shape:'line',at:'self',len:v.len,w:v.width,angle:0,power:v.power,status:{stun:v.stunMs},tag:'thrustWall'},{aug:true});
        if (z) {z.x+=nx*off;z.y+=ny*off;z.hitIds=shared;}
      }
    }
    if (skill==='twinBlade'&&own.comboTwinCross) {
      const t=this.enemies.filter(e=>!(e.spawnUntil>now)&&!(e.invulnUntil>now)&&e.hp>0&&Math.hypot(e.x-ctx.pos.x,e.y-ctx.pos.y)<=V.comboTwinCross.range+e.r).sort((a,b)=>Math.hypot(a.x-ctx.pos.x,a.y-ctx.pos.y)-Math.hypot(b.x-ctx.pos.x,b.y-ctx.pos.y))[0];
      if (t) this.spawnMiniCross(ctx.id,t.x,t.y,ctx.base,V.comboTwinCross.powerScale,now,'twinCross');
    }
    if (skill==='reverse'&&own.comboReverseNeedle) {
      const v=V.comboReverseNeedle;
      for (let i=0;i<v.count;i++) this.addZone(ctx,'reverse',{look:'needleRain',shape:'line',at:'self',len:v.len,w:v.width,angle:i*Math.PI*2/v.count,power:v.power,tag:'revNeedle'},{aug:true});
    }
    if (skill==='parryStance') {
      sk.parryCast=now;sk.parryVortexProcs=0;sk.giantParryTriggered=false;
      if (own.parryRecovery) {
        const hpMax=H(ctx.player),healAmt=Math.round(hpMax*V.parryRecovery.healPct*(mod.healScale||1));
        if (healAmt>0) sk.pendingHeal=(sk.pendingHeal||0)+healAmt;
        const dur=(spec&&spec.duration)||def('parryStance').duration;
        (sk.later=sk.later||[]).push({at:now+dur,run:(t)=>{
          const p2=ctx.player;
          if (p2&&p2.hp>0) this.giveShield({player:p2,id:ctx.id,sk,mod,now:t},V.parryRecovery.shield*H(p2),V.parryRecovery.shieldMs,'parryRecovery');
        }});
      }
    }
    if (skill==='twinBlade'&&own.twinCrossGuard) this.giveShield(ctx,V.twinCrossGuard.shield*H(ctx.player),V.twinCrossGuard.shieldMs,'twinCrossGuard');
    if (skill==='markShot') sk.eyeAt=now;
    if (skill==='iaido') {const iaidoSpec=swordSized('iaido',specFor('iaido',Object.keys(mod.own)),mod),cut=iaidoSpec.fx.find(f=>f.t==='hit');sk.iaido={x:ctx.pos.x,y:ctx.pos.y,angle:Math.atan2(ctx.dy,ctx.dx),shape:cut.shape||'line',len:cut.len,w:cut.w,r:cut.r||0,hit:false};sk.iaidoChargeUntil=now+(iaidoSpec.duration||def('iaido').duration);}
    if (skill==='crossScar'&&mod.own.critRhythmCross) sk.crossCritUntil=now+V.critRhythmCross.buffMs;
    if (spec&&spec.blades) {sk.activeUntil=sk.activeUntil||{};sk.activeUntil[skill]=now+spec.blades.ms;}
    if (skill==='giant') {sk.activeUntil=sk.activeUntil||{};sk.activeUntil.giant=now+mod.giantDuration;}
    this.movedAugmentHooks(ctx,skill);
    this.skillTailHooks(ctx,skill);
    this.batch29Tail(ctx,skill);
    // Shield sources whose breaking or expiry triggers something.
    if (skill==='barrier') {sk.shieldSrc='barrier';sk.shieldSrcUntil=now+3000;}
    if (spec&&spec.after) sk.afterSpeed=spec.after;
  },
  reverseTurnCount(own,burst){
    if (!own.merryGoRound) return own.xQ01?V.xQ01.turns:1;
    const n=Number(burst&&burst.reverseTurns);
    return Number.isInteger(n)?Math.max(V.merryGoRound.turns,Math.min(Math.round(V.merryGoRound.durationMs/60),n)):V.merryGoRound.turns;
  },
  comboIgniteFuel(ctx){
    const v=V.comboIgniteFuel;
    this.demoBlast(this.addZone(ctx,'comboIgniteFuel',{look:'comboIgniteFuel',shape:'circle',at:'self',r:v.radius,power:v.power,status:{burn:[v.burn,v.burnMs]},tag:'igniteFuel'},{aug:true}),ctx.now);
  },
  // 메아리 회전: a ghost repeats the reverse slash at the cast spot, with the slash's own add-ons.
  reverseEchoCast(ctx){
    const {mod,burst}=ctx,own=mod.own,v=V.reverseEcho,rev=def('reverse');
    const turnMs=Number.isFinite(burst?.reverseDur)&&burst.reverseDur>0?burst.reverseDur:rev.duration;
    const at=turnMs*this.reverseTurnCount(own,burst)+v.delayMs,add=o=>this.addZone(ctx,'reverse',o);
    const crit=own.reverseCrit&&!own.steadyDeal;
    const power=rev.damageScale*v.power*(own.merryGoRound?V.merryGoRound.damageScale:1)*(mod.cycloneDamage||1)*(crit?1+V.reverseCrit.critDamage/mod.critDamage:1);
    const z=add({look:'reverseEcho',shape:'circle',at:'self',r:Math.round(PLAYER_BASE.swLength*mod.length)+PLAYER_BASE.r,delay:at,every:v.spinMs,ticks:v.turns,last:v.spinMs*v.turns+200,power,
      push:rev.knockback*(own.reverseKnockStun?V.reverseKnockStun.knockback:1),tag:'reverseEcho'});
    if (!z) return;
    Object.assign(z,{aug:true,pushOut:true,reverseEcho:true,crit,spinDirection:burst&&burst.spinDirection,bladeAngle:burst&&burst.bladeAngle});
    if (own.reverseGale) {
      const g=V.reverseGale;
      add({look:'gale',shape:'circle',at:'self',r:Math.round(PLAYER_BASE.swLength*mod.length*g.radiusScale),delay:at+turnMs,every:g.tickMs,ticks:g.ticks,power:g.power,tag:'gale'});
    }
    if (own.reverseWindBlade&&V.reverseWindBlade) {
      for (const b of this.windBladeTimes(ctx,at,v.turns,v.spinMs)) {
        this.fireWindBlade(ctx,b,false);
      }
    }
    if (own.cycloneTail) {
      const c=V.cycloneTail;
      this.addZone(ctx,'cycloneTail',{look:'cycloneTail',shape:'circle',at:'self',r:Math.round(PLAYER_BASE.swLength*(1+mod.lengthFlat+V.cyclone.lengthBonus)*mod.lengthScale),delay:at+turnMs,every:c.everyMs,ticks:Math.max(1,Math.round(c.durationMs/c.everyMs)),last:c.durationMs,power:c.power,pull:c.pull,tag:'gale'},{aug:true});
    }
  },
  reverseEchoHit(z,e,owner,mod,state,now){
    this.batch30Whirl(e,owner,z.owner,mod,state,{whirl:true,reverseToken:z.id},now);
    if (mod.own.reverseKnockStun&&e.tier!=='boss') e.reverseKnock={by:z.owner,until:now+V.reverseKnockStun.windowMs};
    e.staggerUntil=Math.max(e.staggerUntil||0,now+def('reverse').staggerMs);
  },
  skillTailHooks(ctx,skill){
    const {mod,sk,now,burst}=ctx,own=mod.own,spec=specFor(skill,ctx.player.augments);
    const add=(o,extra)=>this.addZone(ctx,skill,o,extra);
    const later=(ms,run)=>{(sk.later||(sk.later=[])).push({at:now+ms,run});};
    if (skill==='reverse'&&own.reverseGale) {
      const v=V.reverseGale;
      const turnMs=Number.isFinite(burst?.reverseDur)&&burst.reverseDur>0?burst.reverseDur:def('reverse').duration;
      const turns=this.reverseTurnCount(own,burst);
      add({look:'gale',shape:'circle',at:'self',r:Math.round(PLAYER_BASE.swLength*mod.length*v.radiusScale),delay:turnMs*turns,every:v.tickMs,ticks:v.ticks,power:v.power,tag:'gale',follow:true});
    }
    if (skill==='reverse'&&own.reverseEcho&&!ctx.source&&!ctx.copy&&!ctx.echo) this.reverseEchoCast(ctx);
    if (skill==='blink'&&own.highwayDash&&!own.dashSquad&&!ctx.source) this.highwayStart(ctx);
    if (skill==='blink'&&own.dashSquad&&!ctx.source) this.dashSquadCast(ctx);
    if (skill==='giant'&&own.giantPulse) {
      const v=V.giantPulse,len=Math.round(SWORD_LEN*def('giant').lengthScale*mod.length);
      [0,mod.giantDuration].forEach(delay=>{
        this.addTravelingLine(ctx,skill,{look:'giantPulse',length:len,width:v.width,speed:v.speed,power:v.power,delay,tag:'pulse'},
          {followOwner:delay>0});
      });
    }
    if (skill==='giant'&&own.giantShatter&&!ctx.source) {
      const v=V.giantShatter,id=ctx.id;
      later(mod.giantDuration,t=>{
        const p=this.playerInfo.get(id);
        if (!p||!(p.hp>0)) return;
        this.addRenderZone('giantShatter','giantShatterBurst',{x:p.x,y:p.y},t,420,{owner:id,look:'giantShatterBurst',r:v.radius});
        const m=modifiers(p.augments),s=this.sk(this.combatState(id,p.lv||1)),cap={counts:new Map(),max:v.maxHitsPerEnemy},c=this.ctxAt(p,id,s,m,t,{x:p.x,y:p.y},1,0);
        for (let i=0;i<v.count;i++) this.addZone(c,'giantShatter',{look:'giantShatter',shape:'circle',at:'self',r:v.radius,angle:i*Math.PI*2/v.count,flight:{range:v.range,speed:v.speed},power:v.power,tag:'shard'},{cap,aug:true,landMs:300});
      });
    }
    if (skill==='accel'&&own.accelBurst&&!ctx.source&&!ctx.copy) {
      const duration=own.whirlwindSaw?V.whirlwindSaw.durationMs:def('accel').duration-(own.tempest?V.tempest.durationCutMs:0);
      const remaining=Math.round(duration*(own.timeSplitter?V.timeSplitter.durationScale:1));
      sk.accelBurst={remaining,at:now,angle:ctx.player.sw_angle,progress:0,turns:0,base:ctx.base};
    }
    if (skill==='blink'&&own.dashFlame) {
      const v=V.dashFlame;
      this.dashPathAt(ctx,(c,len)=>this.addZone(c,skill,{look:'dashFlame',shape:'line',at:'origin',len,w:v.width,every:v.intervalMs,ticks:Math.max(1,Math.round(v.durationMs/v.intervalMs)),power:v.power,last:v.durationMs,tag:'flame'}));
    }
    if (skill==='turret') {
      if (own.turretWard) this.giveShield(ctx,V.turretWard.shield*H(ctx.player),V.turretWard.shieldMs,'turretWard');
      const turretPos=own.throwTurret&&ctx.origin?ctx.origin:ctx.pos;
      const endless=own.endlessTurret||own.turretLegion;
      const dur=endless?3600000:(def('turret').duration+(mod.turretTwin?V.turretTwin.durationMs:0)+(own.turretGate?V.turretGate.durationMs:0))*(own.turretRebellion?V.turretRebellion.durationScale:1);
      const list=sk.liveTurrets||(sk.liveTurrets=[]);
      const maxT=this.turretCap(mod);
      const liveCount=list.filter(u=>u.until>now).length;
      const waiting=!endless&&liveCount+1<maxT;
      if (!waiting&&!endless) for (const u of list) if (u.waiting&&u.until>now) {u.until=now+dur;u.waiting=false;}
      const t={id:ctx.burst.turretId||`turret-s-${++this.sequence}`,x:turretPos.x,y:turretPos.y,born:now,seenAt:now,until:waiting?Infinity:now+dur,waiting,nextSlamAt:now+V.turretSlam.intervalMs};
      list.push(t);
      while (list.length>maxT) this.onTurretRemoved(ctx.player,ctx.id,sk,mod,list.shift(),now);
    }
    this.batch23Tail(ctx,skill);
    this.batch24Tail(ctx,skill,spec);
    this.batch25Tail(ctx,skill);
  },
  turretCap(mod){
    const own=mod.own;
    return 1+(mod.turretTwin?Math.max(1,(V.turretTwin.turrets||2)-1):0)+(own.turretLegion?Math.max(1,(V.turretLegion.max||4)-1):own.endlessTurret?Math.max(1,(V.endlessTurret.max||2)-1):0)+(own.turretGate?V.turretGate.max-1:0);
  },
  onTurretRemoved(player,id,sk,mod,t,now){
    if (!t) return;
    if (mod.own.turretBlast&&t.detonate&&!t.blasted) {
      t.blasted=true;
      const c=this.ctxAt(player,id,sk,mod,now,t,0,-1);
      this.demoBlast(this.addZone(c,'turret',{look:'turretBlast',shape:'circle',at:'self',r:V.turretBlast.radius,power:V.turretBlast.power,tag:'blast'},{until:now+500}),now);
    }
    for (const z of this.zones) if (z.owner===id&&z.turretId===t.id) z.until=now;
    for (const d of this.decoys) if (d.owner===id&&d.turretId===t.id) d.until=now;
  },
  syncLiveTurrets(player,id,state,mod,seenTurrets,now){
    const sk=this.sk(state),list=sk.liveTurrets;
    if (!list||!list.length) return;
    const kept=[];
    for (const t of list) {
      const seen=seenTurrets&&seenTurrets.get(t.id);
      if (seen) {t.x=seen.x;t.y=seen.y;t.seenAt=now;}
      if (t.until<=now||(now-t.born>350&&!seen)) {
        this.onTurretRemoved(player,id,sk,mod,t,now);
        continue;
      }
      kept.push(t);
      for (const z of this.zones) if (z.owner===id&&z.turretId===t.id&&now<z.until) {z.x=t.x;z.y=t.y;}
      for (const d of this.decoys) if (d.owner===id&&d.turretId===t.id&&now<d.until) {d.x=t.x;d.y=t.y;}
    }
    sk.liveTurrets=kept;
    if (mod.own.turretSlam) {
      const v=V.turretSlam;
      for (const t of kept) if (now>=(t.nextSlamAt||0)) {
        t.nextSlamAt=now+v.intervalMs;
        const c=this.ctxAt(player,id,sk,mod,now,t,0,-1);
        this.addZone(c,'turret',{look:'turretDrop',shape:'circle',at:'self',r:v.radius,power:v.power,tag:'slam'});
      }
    }
    if (mod.own.turretLink&&kept.length>=2&&now>=(sk.nextTurretLinkAt||0)) {
      const v=V.turretLink;
      sk.nextTurretLinkAt=now+v.intervalMs;
      for (let i=0;i<kept.length;i++) for (let j=i+1;j<kept.length;j++) {
        const ti=kept[i],tj=kept[j],dx=tj.x-ti.x,dy=tj.y-ti.y,len=Math.hypot(dx,dy);
        if (len>1) {
          const c=this.ctxAt(player,id,sk,mod,now,ti,dx/len,dy/len);
          this.addZone(c,'turret',{look:'lightningLink',shape:'line',at:'self',len,w:v.width,power:v.power,last:v.intervalMs,tag:'link'});
        }
      }
    }
  },
  skillEchoes(ctx,skill,spec){
    const {mod,sk,now,player}=ctx,own=mod.own;
    if (!QWER.has(skill)||ctx.echo||ctx.source||ctx.burst.kind==='recast') return;
    if (own.energyRelease) {
      const v=V.energyRelease;
      sk.energyCasts=(sk.energyCasts||0)+1;
      if (sk.energyCasts>=v.casts) {
        sk.energyCasts=0;
        const seen=new Set();
        for (let i=0;i<v.rays;i++) this.addZone(ctx,'energyRelease',{look:'slashArc',shape:'line',at:'self',len:v.length,w:v.width,angle:i*Math.PI*2/v.rays,power:v.power,once:true,tag:'ray'},{hitIds:seen,aug:true});
      }
    }
    if (own.skillEcho&&Math.random()<V.skillEcho.chance) {
      const v=V.skillEcho,dur=(spec?spec.duration:def(skill).duration)||0;
      (sk.later||(sk.later=[])).push({at:now+dur+v.delayMs,run:t=>{
        const c=Object.assign({},ctx,{now:t,echo:true,base:ctx.base*v.scale});
        // The echo is shorter too: lingering zones keep 0.6x of their time and ticks.
        const short=f=>Object.assign({},f,f.last?{last:Math.round(f.last*v.scale)}:{},f.ticks>1?{ticks:Math.max(1,Math.round(f.ticks*v.scale))}:{});
        if (spec) for (const f of spec.fx) if (f.t==='hit') this.addZone(c,skill,short(f),{aug:true});
        this.skillTailHooks(c,skill);
      }});
    }
    void player;
  },
  // Former skills that now ride on another ability's cast (skillBook MOVED).
  movedAugmentHooks(ctx,skill){
    const {mod,sk,now,player}=ctx,own=mod.own,h=H(player),add=(id,o)=>this.addZone(ctx,id,o);
    if (skill==='turret') sk.leapt=false;
    if (own.bodyBash&&!ctx.source&&(skill==='dash'||skill==='blink')) {
      const blink=def('blink');
      sk.bash={until:now+(skill==='dash'?mod.dashInvulnerable:blink.duration+blink.invulnerabilityTailMs),hit:new Set()};
    }
    if (skill==='blink') {
      const d=def('blink'),reach=d.distance*mod.momentum;
      if (own.retreatGust) {
        const z=add('retreatGust',{look:'retreatGust',shape:'cone',at:'point',off:reach,len:V.retreatGust.length,spread:V.retreatGust.spread*Math.PI/180,delay:V.retreatGust.delayMs,power:V.retreatGust.power,tag:'gust'});
        if (z) {z.autoAim=V.retreatGust.aimRange;z.followOwner=true;}
      }
      if (own.dashGuard&&!ctx.source) (sk.later||(sk.later=[])).push({at:now+d.duration,run:t=>this.giveShield({sk,player:ctx.player,now:t},V.dashGuard.shield*H(ctx.player),V.dashGuard.shieldMs)});
      const until=now+mod.dashInvulnerable;
      this.invulnerableUntil.set(ctx.id,Math.max(this.invulnerableUntil.get(ctx.id)||0,until));player.invulnerableUntil=Math.max(player.invulnerableUntil||0,until);
      if (!own.dashSquad) {
        const z=add('blink',{look:'blink',shape:'line',at:'self',len:d.distance+40,w:d.width,power:0,push:d.push,tag:'blinkPath',last:d.duration});
        if (z) z.pushSide=true;
      }
      if (own.dashReflect) sk.reflectUntil=until;
    }
    if (skill==='blink'&&own.blinkPinball&&!ctx.source) this.pinballChain(ctx);
    if (skill==='blink'&&own.blinkLightning&&!ctx.source&&!ctx.copy) this.batch22Blink(ctx);
    if (skill==='giant'&&own.fortress&&!ctx.source) this.giveShield(ctx,V.fortress.shield*h,mod.giantDuration,'fortress');
    if (skill==='turret'&&own.turretWell) {
      const turretPos=own.throwTurret&&ctx.origin?ctx.origin:ctx.pos;
      const tc=Object.assign({},ctx,{pos:turretPos});
      const z1=this.addZone(tc,'turretWell',{...V.turretWell.well,look:'turretWell'});
      const z2=this.demoBlast(this.addZone(tc,'turretWell',{...V.turretWell.blast,look:'wellEnd'}),ctx.now);
      if (z1&&ctx.burst.turretId) z1.turretId=ctx.burst.turretId;
      if (z2&&ctx.burst.turretId) z2.turretId=ctx.burst.turretId;
    }
    if (skill==='ghost') {
      // Remember the ghost window so 폭풍의 궤적 picked mid-ghost starts at once.
      const ghost=def('ghost'),dur=((ghost&&ghost.duration)||6000)+(own.ghostBreath?V.ghostBreath.extraMs:0);
      sk.ghostUntil=now+dur;
      if (own.ghostPhantomLord) this.invulnerableUntil.set(ctx.id,Math.max(this.invulnerableUntil.get(ctx.id)||0,sk.ghostUntil));
      sk.ghostHauntList=[];sk.ghostOrbs={count:0,lx:ctx.pos.x,ly:ctx.pos.y};
      if (own.ghostHauntMark) (sk.later=sk.later||[]).push({at:sk.ghostUntil,run:()=>{
        for (const e of (sk.ghostHauntList||[])) if (e.hp>0&&e.hauntUntil>now) {
          this.zones.push({id:`z-${++this.sequence}`,owner:ctx.id,skill:'ghost',look:'ringBurst',tag:'ghostHaunt',shape:'circle',x:e.x,y:e.y,r:V.ghostHauntMark.radius,born:sk.ghostUntil,armAt:sk.ghostUntil,nextAt:sk.ghostUntil,ticksLeft:1,until:sk.ghostUntil+260,power:V.ghostHauntMark.blastPower,base:ctx.base,status:{stun:V.ghostHauntMark.stunMs},hitIds:new Set(),aug:true});
        }
        sk.ghostHauntList=[];
      }});
      if (own.ghostWispBarrier) {
        this.giveShield(ctx,V.ghostWispBarrier.shield*H(ctx.player),V.ghostWispBarrier.shieldMs,'ghostWispBarrier');
        ctx.player.slowUntil=0;ctx.player.rootUntil=0;
      }
      if (own.stormTrail) sk.trail={until:sk.ghostUntil,r:V.stormTrail.radius,last:V.stormTrail.durationMs,power:V.stormTrail.power,base:ctx.base,lx:null,ly:null};
      if (own.ghostSlam) sk.ghostSlam={until:sk.ghostUntil,dist:0,lx:ctx.pos.x,ly:ctx.pos.y};
      if (own.ghostRampage&&!ctx.source) {
        const v=V.ghostRampage;
        this.addZone(ctx,'ghostRampage',{look:'ghostRampage',shape:'circle',at:'self',r:v.radius,last:dur,power:v.power,tag:'rampage'},
          {rehitMs:v.rehitMs,sweepOwner:true});
      }
    }
    if (skill==='thrust'&&own.phoenix) for (const k of [-1,0,1])
      add('phoenix',{look:'phoenix',shape:'line',at:'self',len:V.phoenix.length,w:V.phoenix.width,angle:k*V.phoenix.spread*Math.PI/180,power:V.phoenix.power,status:{burn:[V.phoenix.burn,V.phoenix.burnMs]},tag:'phoenix'});
    if (skill==='thrust'&&own.thrustLanceClear) {
      const len=Math.round(def('thrust').distance*mod.reach),a=Math.atan2(ctx.dy,ctx.dx);
      add('thrust',{look:'thrust',shape:'line',at:'self',len,w:rules.PLAYER_BASE.swWidth,angle:Math.PI,power:def('thrust').damageScale*mod.pierce*V.thrustLanceClear.backPowerScale,tag:'thrustBack'});
      const h1={kind:'line',x:ctx.pos.x,y:ctx.pos.y,angle:a,length:len,width:60},h2={kind:'line',x:ctx.pos.x,y:ctx.pos.y,angle:a+Math.PI,length:len,width:60};
      let cleared=0;
      for (const s of this.projectiles) if (s.owner==='enemy'&&s.until>now&&!s.unblockable&&(hazardTouches(h1,s.x,s.y,s.r||8,0)||hazardTouches(h2,s.x,s.y,s.r||8,0))) {this.clearShot(s,ctx.id,now);cleared++;}
      if (cleared>0) this.giveShield(ctx,V.thrustLanceClear.shield*H(ctx.player),V.thrustLanceClear.shieldMs,'thrustLanceClear');
    }
  },
  spawnMiniCross(ownerId,x,y,base,scale,now,tag){
    // 보조 십자도 검 길이에 비례해 길어진다(굵기는 그대로).
    const owner=this.playerInfo&&this.playerInfo.get(ownerId),k=owner?modifiers(owner.augments).length||1:1;
    const csDef=def('crossScar'),basePower=csDef.fx[0].power;
    this.spawnCrossStrokes(ownerId,x,y,base,basePower*scale,now,tag,{
      angles:[Math.PI/4,Math.PI*0.75],len:Math.round(MINI_CROSS_LEN*k),w:46,status:{bleed:[csDef.bleedPower||0.25,csDef.bleedMs||3000]}});
  },
  spawnCrossStrokes(ownerId,x,y,base,power,now,tag,{angles,len,w,delay=0,once,status}){
    const {windupMs,strokeMs,strokes}=CROSS_SCAR_SWING;
    const owner=this.playerInfo.get(ownerId),sk=owner&&this.sk(this.combatState(ownerId,owner.lv||1));
    const readyAt=Math.max(now+Math.max(0,delay-windupMs-strokeMs/2),sk?.iaidoChargeUntil||0);
    // Targets added before the next sweep starts share it, so multiple kills do not queue one animation per target.
    const pending=sk?.crossFollowupAt;
    const start=pending>=readyAt?pending:Math.max(readyAt,sk?.crossScarUntil||0);
    const crossCast=pending===start?sk.crossFollowupCast:{hits:new Map()};
    if(sk){sk.crossFollowupAt=start;sk.crossFollowupCast=crossCast;sk.crossScarUntil=start+crossScarDuration(CROSS_SCAR_SWING);}
    const aim=owner&&(x!==owner.x||y!==owner.y)?Math.atan2(y-owner.y,x-owner.x):angles[0]+Math.PI/4;
    const seen=new Set();
    angles.forEach((angle,i)=>{
      const armAt=start+windupMs+strokeMs*(i+.5);
      const scarReverse=(Math.sin(angle-aim)>0)!==(i%2===1);
      this.zones.push({id:`z-${++this.sequence}`,owner:ownerId,skill:'crossScar',look:'crossScar',tag,shape:'line',
        x:x-Math.cos(angle)*len/2,y:y-Math.sin(angle)*len/2,angle,len,w,born:start,armAt,nextAt:armAt,ticksLeft:1,
        until:armAt+250,power,base,status,hitIds:once?seen:new Set(),once,aug:true,scarSweep:strokeMs,scarReverse,
        crossCast,crossSwing:i===0?aim:undefined,crossStrokes:i===0?strokes:undefined});
    });
  },
  fireVeilDischarge(p,id,sk,mod,now){
    if (!p||sk.veilDischarged||!(sk.veilDischargeStacks>0)) return;
    sk.veilDischarged=true;
    const stacks=sk.veilDischargeStacks;sk.veilDischargeStacks=0;
    this.zones.push({id:`z-${++this.sequence}`,owner:id,skill:'bladeVeil',look:'ringBurst',tag:'veilDischarge',shape:'circle',x:p.x,y:p.y,r:V.veilCounterDischarge.radius,born:now,armAt:now,nextAt:now,ticksLeft:1,until:now+260,power:stacks*V.veilCounterDischarge.powerPerStack,base:this.skillBase(p,mod,sk,now),status:{stun:V.veilCounterDischarge.stunMs},hitIds:new Set(),aug:true});
  },
  fireVeilShatter(p,id,sk,mod,now,broken){
    if (!p||sk.veilShattered) return;
    sk.veilShattered=true;
    this.zones.push({id:`z-${++this.sequence}`,owner:id,skill:'bladeVeil',look:'ringBurst',tag:'veilShatter',shape:'circle',x:p.x,y:p.y,r:V.veilShatterStun.radius,born:now,armAt:now,nextAt:now,ticksLeft:1,until:now+260,power:V.veilShatterStun.power,base:this.skillBase(p,mod,sk,now),status:{stun:V.veilShatterStun.stunMs},hitIds:new Set(),aug:true});
    if (broken) sk.refunds.push({id:'bladeVeil',pct:V.veilShatterStun.breakRefund});
  },
  accelBurstTick(p,id,sk,mod,now){
    const spin=sk.accelBurst,v=V.accelBurst,tau=2*Math.PI;
    const elapsed=now-spin.at;
    if (elapsed<=0) return;
    const paused=Math.max(0,Math.min(now,sk.iaidoChargeUntil||0)-spin.at);
    const active=Math.min(spin.remaining,elapsed-paused);
    const fixed=mod.own.fixedGiantBlade&&now<(sk.activeUntil?.giant||0)&&!p.skillState?.whirl;
    const crossedIaido=paused>0&&sk.iaido?.shape==='line';
    if (active>0&&!fixed&&!crossedIaido&&Number.isFinite(spin.angle)&&Number.isFinite(p.sw_angle)) {
      const angle=p.sw_angle-spin.angle;
      spin.progress+=Math.atan2(Math.sin(angle),Math.cos(angle))*active/(elapsed-paused);
      const turns=Math.trunc(spin.progress/tau);
      spin.turns+=Math.abs(turns);
      spin.progress-=turns*tau;
    }
    spin.at=now;spin.angle=p.sw_angle;spin.remaining-=active;
    if (spin.remaining>0) return;
    sk.accelBurst=null;
    const power=Math.min(v.cap*(mod.stackCapMult||1),(spin.turns+Math.abs(spin.progress)/tau)*v.power*(1+(mod.stackRate||0)));
    if (!(power>0)) return;
    const ctx=this.ctxAt(p,id,sk,mod,now,p);
    ctx.base=spin.base;
    this.demoBlast(this.addZone(ctx,'accel',{look:'accelOverload',shape:'circle',at:'self',r:v.radius,power,tag:'burst'}),now);
  },
  // Augments and heal-over-time that ride on the server-owned spells.
  spellHooks(player,spellId,now){
    const id=String(player._id),mod=modifiers(player.augments),own=mod.own,state=this.combatState(id,player.lv||1),sk=this.sk(state),h=H(player);
    const ctx={player,id,state,sk,mod,now,dx:0,dy:-1,pos:{x:player.x,y:player.y},origin:{x:player.x,y:player.y},burst:{},base:this.skillBase(player,mod,sk,now)};
    this.batch35Reset(sk,spellId);
    if (spellId==='heal') {
      const d=def('heal'),dur=d.duration+(own.healDurationExtend?V.healDurationExtend.extraMs:0);
      const baseTicks=Math.max(1,Math.round(d.duration/1000)),crisis=own.healCrisisBoost&&(player.hp||0)<=h*V.healCrisisBoost.hpThreshold;
      const pct=(d.amount/baseTicks)*(crisis?V.healCrisisBoost.healMult:1),ticks=Math.max(1,Math.round(dur/1000));
      sk.hot={pct,last:pct,left:ticks,nextAt:now+1000,skill:'heal'};
      sk.healUntil=now+dur;
      sk.healPurgeShield=0;
      if (own.healEternalSpring) {sk.hot.left=Math.max(1,Math.round(dur/V.healEternalSpring.tickMs));sk.hot.stepMs=V.healEternalSpring.tickMs;sk.hot.nextAt=now+V.healEternalSpring.tickMs;}
      if (own.healImmortalDawn) {
        sk.dawnTaken=0;
        (sk.later=sk.later||[]).push({at:now+dur,run:()=>{
          if (sk.dawnTaken>0&&player.hp>0) {
            const dmg=Math.min(ctx.base*V.healImmortalDawn.capAtk,sk.dawnTaken*V.healImmortalDawn.retaliateShare);sk.dawnTaken=0;
            for (const e of this.enemies) if (e.hp>0&&Math.hypot(e.x-player.x,e.y-player.y)<=V.healImmortalDawn.radius+e.r) this.damageEnemy(e,Math.max(1,Math.round(dmg)),id,{flags:{aug:'healImmortalDawn'}},now+dur);
            this.zones.push({id:`z-${++this.sequence}`,owner:id,skill:'heal',look:'ringBurst',tag:'immortalDawn',shape:'circle',x:player.x,y:player.y,r:V.healImmortalDawn.radius,born:now+dur,armAt:now+dur,nextAt:now+dur,ticksLeft:0,until:now+dur+260,power:0,base:0,hitIds:new Set(),aug:true});
          }
        }});
      }
      if (own.healVitalGrowth) {const hCap=this.stackCap(Math.round(V.healVitalGrowth.maxCap/V.healVitalGrowth.damagePerStack),mod),hGain=Math.max(1,this.stackStep(sk,'healVitalGrowth',1,mod));sk.healGrowthStacks=Math.min(hCap,(sk.healGrowthStacks||0)+hGain);player.healVitalGrowthStacks=sk.healGrowthStacks;}
      if (own.healRadiantBlades) (sk.later=sk.later||[]).push({at:now+dur,run:()=>{
        if (player.hp>0) this.zones.push({id:`z-${++this.sequence}`,owner:id,skill:'heal',look:'ringBurst',tag:'healRadiantEnd',shape:'circle',x:player.x,y:player.y,r:V.healRadiantBlades.endRadius,born:now+dur,armAt:now+dur,nextAt:now+dur,ticksLeft:1,until:now+dur+260,power:V.healRadiantBlades.endPower,base:ctx.base,status:{stun:V.healRadiantBlades.stunMs},hitIds:new Set(),aug:true});
      }});
      if (crisis) sk.healCrisisUntil=now+V.healCrisisBoost.buffMs;
      if (own.healCleansingPulse) {
        const v=V.healCleansingPulse;
        this.addZone(ctx,'heal',{look:'ringBurst',shape:'circle',at:'self',r:v.radius,power:v.power,push:v.push,status:{slow:[v.slow,v.slowMs]},tag:'cleansePulse'});
      }
      if (own.healSanctuaryTrail) {
        const v=V.healSanctuaryTrail;
        this.addZone(ctx,'heal',{look:'sanctuary',shape:'circle',at:'self',r:v.radius,ticks:5,every:1000,last:v.durationMs,power:0,status:{slow:[v.slow,1200]},tag:'healGarden'});
      }
      if (own.healInstantBurst) {
        const burstAmt=Math.round(h*V.healInstantBurst.instantHeal*(mod.healScale||1));
        if (burstAmt>0) sk.pendingHeal=(sk.pendingHeal||0)+burstAmt;
      }
      if (own.timeShell) sk.record={until:now+V.timeShell.durationMs,taken:0,share:V.timeShell.share,base:ctx.base};
      if (own.secondDawn) {
        for (const [k,b] of this.bleeds) if (b.id===id) this.bleeds.delete(k);
        player.poisonUntil=0;
        this.giveShield(ctx,V.secondDawn.shield*h,V.secondDawn.shieldMs,'dawn');sk.flags.dawn=V.secondDawn.speedMs;
      }
    }
    if (spellId==='barrier') {
      const dur=def('barrier').duration*(own.barrierReflector?V.barrierReflector.durationScale:1);
      sk.shieldSrc='barrier';sk.shieldSrcUntil=Math.max(player.shieldUntil||0,now+dur);
    }
    if (own.selfDestruct) this.selfDestruct(player,id,sk,mod,now);
    if (own.manaLoop) this.shaveCooldowns(ctx,V.manaLoop.refundMs);
    if (spellId==='exhaust') {
      sk.exhaustShatterRefund=0;sk.exhaustShatterHits=0;
      if (own.exhaustMiasmaAura) {sk.exhaustMiasmaUntil=now+V.exhaustMiasmaAura.durationMs;sk.exhaustMiasmaAt=now;}
      if (own.exhaustCurseDomain) {sk.exhaustDomainUntil=now+V.exhaustCurseDomain.durationMs;sk.exhaustDomainAt=now;}
      if (own.exhaustWideWave) {
        const v=V.exhaustWideWave,r=Math.round(def('exhaust').radius*v.radiusScale);
        this.addZone(ctx,'exhaust',{look:'exhaustRing',shape:'circle',at:'self',r,power:v.power,push:v.push,tag:'exhaustWave'});
      }
      if (own.exhaustDullShots) {
        const v=V.exhaustDullShots;
        this.giveShield(ctx,v.shield*h,v.shieldMs,'exhaustDullShots');
        for (const s of this.projectiles) if (s.owner==='enemy'&&Math.hypot(s.x-player.x,s.y-player.y)<=v.radius) {s.vx*=v.shotSlow;s.vy*=v.shotSlow;}
      }
    }
    if (spellId==='ignite'&&own.igniteAshGuard) this.giveShield(ctx,V.igniteAshGuard.shield*H(player),V.igniteAshGuard.shieldMs,'igniteAshGuard');
    if (spellId==='ignite'&&own.igniteSupernova) sk.supernovaHeat=(sk.supernovaHeat||0)+V.igniteSupernova.castHeat;
    if (spellId==='ignite'&&own.emberBloom) {
      const v=V.emberBloom;
      // A fixed fire field where ignite was cast; it ticks every 0.5 s for 3 s.
      this.demoBlast(this.addZone(ctx,'emberBloom',{look:'emberField',shape:'circle',at:'self',r:v.radius,power:v.power,ticks:v.ticks,every:v.every,last:v.durationMs,
        status:{burn:[v.burn,v.burnMs]},tag:'ember'}),now);
    }
    if (spellId==='ignite'&&own.comboIgniteFuel&&sk.bloodFuelUntil>now) this.comboIgniteFuel(ctx);
    if (own.skillCopy) this.copyLast(player,state,mod,sk,now);
    this.batch27Spell(ctx,spellId,true);
    this.batch29Spell(ctx,spellId);
    this.metaDualSpellRhythm(ctx,spellId);
    this.onChronoCast(player,id,sk,mod,now);
  },
  metaDualSpellRhythm(ctx,spellId){
    const {player:p,sk,mod,now}=ctx;
    const rank=p&&p.meta&&p.meta.dualSpellRhythmRank||0;
    if (rank<=0||!sk) return;
    sk.dualSpellSpinUntil=now+2000;
    sk.dualSpellSpinBonus=[0,0.20,0.28,0.35][rank]||0;
    if (sk.lastDualSpellId&&sk.lastDualSpellId!==spellId&&now<=(sk.lastDualSpellUntil||0)&&this.icd(sk,'dualSpellRhythm',6000,now)) {
      const prevId=sk.lastDualSpellId;
      const power=[0,1.20,1.50,1.80][rank]||1.2;
      const pct=[0,0.15,0.20,0.25][rank]||0;
      this.boom(ctx.id,'dualSpellRhythm',{x:p.x,y:p.y},280,power,now,{look:'ringBurst',tag:'dualSpellRhythm',push:520,pushOut:true});
      const st=ctx.state||this.attackState.get(ctx.id);
      if (st&&pct>0) {
        for (const sid of [prevId,spellId]) {
          cooldownSync.shaveServerCooldown(st,sk,p,mod,sid,{pct},now,rules,V);
          sk.refunds.push({id:sid,pct,_serverApplied:true});
        }
      }
      sk.lastDualSpellId=null;
      sk.lastDualSpellUntil=0;
    } else {
      sk.lastDualSpellId=spellId;
      sk.lastDualSpellUntil=now+4000;
    }
  },
  recastSkill(ctx,skill){
    const {sk,now,mod}=ctx,own=mod.own,cast=sk.castAt[skill]??-Infinity,f=(o)=>this.addZone(ctx,skill,o);
    const n=(sk.recasts[skill]||0);
    const within=ms=>now-cast<ms;
    if (skill==='decoy'&&own.decoySwap) return this.batch22Swap(ctx);
    // The client sends this dash by itself when the 5s mark runs out, so allow for latency.
    if (skill==='markShot'&&within(def(skill).recast+1500)&&n<1) {
      sk.recasts[skill]=1;sk.eyeDashAt=now;
      // The dash is invulnerable and lands with a shove.
      this.invulnerableUntil.set(ctx.id,Math.max(this.invulnerableUntil.get(ctx.id)||0,now+def(skill).dashInvulnerabilityMs));ctx.player.invulnerableUntil=Math.max(ctx.player.invulnerableUntil||0,now+def(skill).dashInvulnerabilityMs);
      const land=f({look:'markShot',shape:'circle',at:'self',r:def(skill).landingRadius,power:def(skill).landingPower,push:def(skill).landingPush,tag:'eyeLand'});
      if (land) {land.pushOut=true;if (own.snowRaid) land.lostScale=V.snowRaid.damage;}
      if (own.combo5) this.addZone(ctx,'combo5',{look:'thrust',shape:'line',at:'self',len:Math.round(V.combo5.len*mod.reach),w:V.combo5.width,last:350,power:V.combo5.power,tag:'combo5'},{aug:true});
      if (own.xD05) f({look:'markShot',shape:'line',at:'origin',len:Math.max(10,near(ctx.origin,ctx.pos)),w:V.xD05.width,ticks:V.xD05.ticks,every:V.xD05.intervalMs,power:0,status:{slow:[V.xD05.slow,V.xD05.slowMs]},last:V.xD05.durationMs,tag:'snowPath'});
    }
    // 자력 도약: one leap onto the standing turret, landing with a shove.
    if (skill==='turret'&&ctx.burst.leap&&own.magnetLeap&&!sk.leapt&&within(V.magnetLeap.windowMs)) {
      sk.leapt=true;
      const z=this.addZone(ctx,'magnetLeap',{look:'leapLanding',shape:'circle',at:'self',r:V.magnetLeap.radius,power:V.magnetLeap.landPower,push:V.magnetLeap.push,tag:'land'});
      if (z) z.pushOut=true;
      // The leap also cuts every enemy on the line from the take-off point up to
      // the landing circle (enemies inside it take only the landing hit).
      const {origin,pos}=ctx,len=Math.hypot(pos.x-origin.x,pos.y-origin.y)-V.magnetLeap.radius;
      if (len>20) this.addZone(ctx,'magnetLeap',{look:'windPath',shape:'line',at:'origin',len,w:V.magnetLeap.pathWidth,power:V.magnetLeap.pathPower,tag:'leapPath'},{angle:Math.atan2(pos.y-origin.y,pos.x-origin.x)});
      return;
    }
    if (skill==='turret'&&ctx.burst.blast&&own.turretBlast) {
      const list=sk.liveTurrets||[],i=list.findIndex(t=>t.id===ctx.burst.turretId);
      if (i<0) return;
      const t=list.splice(i,1)[0];
      t.detonate=true;
      this.onTurretRemoved(ctx.player,ctx.id,sk,mod,t,now);
      return;
    }
    if (skill==='turret'&&own.xR02&&!ctx.burst.leap&&!ctx.burst.blast&&n<1&&within(V.xR02.windowMs)&&Number.isFinite(ctx.burst.tx)&&Number.isFinite(ctx.burst.ty)) {
      sk.recasts[skill]=1;
      const tx=ctx.burst.tx,ty=ctx.burst.ty,angle=Math.atan2(ctx.pos.y-ty,ctx.pos.x-tx),len=Math.hypot(ctx.pos.x-tx,ctx.pos.y-ty);
      if (len<V.xR02.maxDistance) this.zones.push({id:`z-${++this.sequence}`,owner:ctx.id,skill,look:'turret',shape:'line',x:tx,y:ty,angle,len,w:V.xR02.width,born:now,armAt:now,nextAt:now,ticksLeft:1,until:now+300,power:V.xR02.power,base:ctx.base,hitIds:new Set()});
    }
  },
  // Common/transcendent augments that react to any cast.
  castAugments(ctx,skill,spec){
    const {sk,now,mod,player}=ctx,own=mod.own,isQ=QWER.has(skill);
    const attackZones=this.zones.filter(z=>z.owner===ctx.id&&z.born===now&&z.power>0&&!z.copy);
    if (isQ&&!ctx.copy&&attackZones.length) {
      if (own.shockAbsorb&&sk.stored>0) {
        const set=new Set();
        for (const z of attackZones) {z.stored=sk.stored;z.storedSet=set;}
        sk.stored=0;
      }
      const m=own.mirrorWorld&&sk.mirror;
      if (m&&now<m.until) {
        const ox=m.x-player.x,oy=m.y-player.y;
        for (const z of attackZones) this.zones.push(Object.assign({},z,{id:`z-${++this.sequence}`,x:z.x+ox,y:z.y+oy,power:z.power*V.mirrorWorld.power,hitIds:new Set(),copy:true,summon:true,follow:false,followOwner:false,stored:0}));
      }
    }
    if (isQ&&attackZones.length) {
      let echo=0;
      if (own.timeSplitter) echo=V.timeSplitter.echoPower;
      else if (own.echoArt&&this.icd(sk,'echoArt',V.echoArt.intervalMs,now)) echo=V.echoArt.power;
      if (echo) {
        const echoKind=own.timeSplitter?'timeSplitter':'echoArt';
        const lead=attackZones.find(z=>!z.hideScarStroke);
        const crossCast=ctx.crossCast?{hits:new Map()}:undefined;
        const originalCap=attackZones.find(z=>z.cap)?.cap;
        const cap=originalCap?{max:originalCap.max,counts:new Map()}:undefined;
        attackZones.forEach(z=>this.zones.push(Object.assign({},z,{id:`z-${++this.sequence}`,armAt:z.armAt+600,nextAt:z.nextAt+600,until:z.until+600,power:z.power*echo,hitIds:new Set(),crossCast:z.crossCast?crossCast:undefined,cap:z.cap?cap:undefined,copy:true,follow:false,followOwner:z.needleFlight?false:z.followOwner,echo:echoKind,echoLead:z===lead,castX:ctx.pos.x,castY:ctx.pos.y})));
      }
    } else if (isQ&&own.timeSplitter) {
      const a=Math.atan2(ctx.dy,ctx.dx),echoMeta={copy:true,follow:false,echo:'timeSplitter',echoLead:true,castX:ctx.pos.x,castY:ctx.pos.y};
      if (skill==='reverse') this.addZone(ctx,skill,{look:'echoReverse',shape:'circle',at:'self',r:170,delay:600,last:300,power:V.timeSplitter.echoPower*def(skill).damageScale},echoMeta);
      else if (skill==='thrust') this.addZone(ctx,skill,{look:'echoThrust',shape:'line',at:'self',len:Math.round(255*mod.reach),w:rules.PLAYER_BASE.swWidth,delay:600,power:V.timeSplitter.echoPower*def(skill).damageScale*mod.pierce},echoMeta);
      else if (skill==='blink') this.addZone(ctx,skill,{look:'echoDash',shape:'cone',at:'self',len:Math.round(220*mod.length),spread:140*Math.PI/180,delay:600,power:V.timeSplitter.echoPower*def(skill).damageScale*mod.momentumDamage},echoMeta);
      else if (skill==='boomerang') this.addZone(ctx,skill,{look:'echoBoomerang',shape:'line',at:'self',len:Math.min(650,Math.round(def(skill).distance*mod.longThrow)),w:Math.round(BOOMERANG_ECHO_W*mod.throwSize*mod.length),delay:600,power:V.timeSplitter.echoPower*def(skill).damageScale},echoMeta);
      else if (skill==='slam') this.addZone(ctx,skill,{look:'outline',shape:'circle',at:'self',r:def(skill).radius,delay:600,power:V.timeSplitter.echoPower*def(skill).power},echoMeta);
    }
    if (isQ&&own.doubleCast&&this.random()<V.doubleCast.chance) this.freeCast(ctx,skill);
    if (!isQ&&own.manaLoop) this.shaveCooldowns(ctx,V.manaLoop.refundMs);
    this.batch21Cast(ctx,skill);
    this.batch23Cast(ctx,skill);
    if (own.heatLeft&&rules.MOVERS.includes(skill)&&this.icd(sk,'heatLeft',V.heatLeft.intervalMs,now))
      this.demoBlast(this.addZone(ctx,'heatLeft',{look:'heatLeft',shape:'circle',at:'self',r:V.heatLeft.radius,delay:V.heatLeft.delayMs,power:V.heatLeft.power,warn:true}),now);
    if (own.dawnForge&&isQ&&sk.forge>0&&this.icd(sk,'dawnForge',V.dawnForge.intervalMs,now)) {
      const amount=sk.forge;sk.forge=0;
      this.zones.push(this.demoBlast({id:`z-${++this.sequence}`,owner:ctx.id,skill:'dawnForge',look:'dawnForge',shape:'circle',x:ctx.pos.x,y:ctx.pos.y,r:V.dawnForge.radius,born:now,armAt:now,nextAt:now,ticksLeft:1,until:now+300,power:V.dawnForge.power,base:amount,hitIds:new Set(),aug:true},now));
    }
    if (!isQ) return;
    const turn=(key,n)=>own[key]&&!ctx.copy&&!ctx.source&&!ctx.echo&&this.rotationStep(sk,key,skill,n);
    if (turn('fillGap',V.fillGap.skills)) this.giveShield(ctx,V.fillGap.shield*H(player),V.fillGap.shieldMs);
    if (turn('fourBreaths',V.fourBreaths.skills)) sk.refunds.push({longest:true,pct:V.fourBreaths.refund});
    if (turn('endlessDance',V.endlessDance.skills)) {
      const dance=V.endlessDance;
      sk.buffs.push({dmg:dance.damage,steal:0,until:now+dance.durationMs});sk.refunds.push({allSkills:true,ms:dance.refundMs});sk.flags.dance=dance.durationMs;
      cooldownSync.applyServerRefunds(ctx.state,sk,player,mod,now,rules,V);
    }
    if (turn('chaosConcert',V.chaosConcert.skills)) {
      const concert=V.chaosConcert;
      for (let k=0;k<concert.rays;k++) {
        const a=k*Math.PI/3;
        this.zones.push({id:`z-${++this.sequence}`,owner:ctx.id,skill:'chaosConcert',look:'chaosConcert',shape:'line',x:ctx.pos.x,y:ctx.pos.y,angle:a,len:concert.length,w:concert.width,born:now,armAt:now,nextAt:now,ticksLeft:1,until:now+300,power:concert.power,base:ctx.base,hitIds:new Set(),aug:true});
      }
      this.giveShield(ctx,concert.shield*H(player),concert.shieldMs);sk.buffs.push({dmg:concert.damage,steal:0,until:now+concert.buffMs});
    }
    void spec;
  },
  // 고속도로 돌진: normal enemies on the path are carried along and the dash ends in a blast.
  highwayStart(ctx){
    const {player,id,sk,now,dx,dy,origin}=ctx,v=V.highwayDash;
    const dist=rules.dashReach(origin.x,origin.y,dx,dy,this.mode,v.maxDistance);
    if (dist<40) return;
    const ms=Math.round(dist/v.speed*1000);
    sk.carry={ids:[],until:now+ms,dx,dy,lx:player.x,ly:player.y};
    (sk.later||(sk.later=[])).push({at:now+ms,run:t=>{
      const at=this.playerInfo.get(id)||player;
      this.boom(id,'highwayDash',{x:at.x,y:at.y},v.radius,v.power,t,{look:'highwayDash',tag:'highway',push:700,pushOut:true});
    }});
  },
  carryTick(p,sk,now){
    const c=sk.carry;
    if (now>=c.until) {sk.carry=null;return;}
    const v=V.highwayDash,mx=p.x-c.lx,my=p.y-c.ly,m=Math.hypot(mx,my);
    if (m>2) {c.dx=mx/m;c.dy=my/m;}
    c.lx=p.x;c.ly=p.y;
    // Like a rolling snowball: enemies are swept up as the knight reaches them, in the steered direction.
    if (c.ids.length<v.maxCarry) for (const e of this.enemies) {
      if (c.ids.length>=v.maxCarry) break;
      if (!(e.hp>0)||e.spawnReadyAt>now||e.part||e.tier||e.fixed||c.ids.includes(e.id)) continue;
      const ox=e.x-p.x,oy=e.y-p.y;
      if (ox*c.dx+oy*c.dy>-(e.r||20)&&Math.hypot(ox,oy)<(p.r||25)+v.corridor+(e.r||20)) c.ids.push(e.id);
    }
    c.ids.forEach((eid,i)=>{
      const e=this.byId(eid);
      if (!e||!(e.hp>0)) return;
      const ahead=(p.r||25)+(e.r||20)+6+Math.floor(i/3)*(e.r||20)*2.1,side=((i%3)-1)*(e.r||20)*1.15;
      e.x=p.x+c.dx*ahead-c.dy*side;e.y=p.y+c.dy*ahead+c.dx*side;
      e.frozenUntil=now+150;e.pushVx=0;e.pushVy=0;
    });
  },
  // 돌격 핀볼: a chain of nearest-enemy strikes, ending beside the last one.
  pinballChain(ctx){
    const {player,id,now}=ctx,v=V.blinkPinball,blink=def('blink'),seen=new Set(),targets=[];
    let at={x:ctx.pos.x,y:ctx.pos.y};
    for (let i=0;i<v.bounces;i++) {
      const t=this.enemies.filter(e=>!(e.spawnUntil>now)&&!(e.invulnUntil>now)&&e.hp>0&&!e.part&&!seen.has(e.id)&&near(e,at)<v.range+e.r).sort((a,b)=>near(a,at)-near(b,at))[0];
      if (!t) break;
      seen.add(t.id);targets.push(t);at={x:t.x,y:t.y};
    }
    if (!targets.length) return;
    const chain={at:{x:ctx.pos.x,y:ctx.pos.y}};
    targets.forEach((t,i)=>this.addZone(ctx,'blinkPinball',{look:'blinkPinball',shape:'circle',at:'self',r:v.radius,delay:blink.duration+i*v.stepMs,power:v.power,tag:'pinball'},{x:t.x,y:t.y,target:t,chain}));
    const total=blink.duration+targets.length*v.stepMs;
    const until=now+total+120;
    this.invulnerableUntil.set(id,Math.max(this.invulnerableUntil.get(id)||0,until));
    player.invulnerableUntil=Math.max(player.invulnerableUntil||0,until);
  },
  counterLanding(x,y,p,now){
    const arena=this.currentBossArena(now),radius=p.r||25,limit=rules.worldLimit(this.mode)-radius;
    if (arena) return clampArenaPoint(arena,x,y,radius);
    return {x:Math.max(-limit,Math.min(limit,x)),y:Math.max(-limit,Math.min(limit,y))};
  },
  pinballStrike(z,owner,now){
    z.ticksLeft=0;
    const {chain,target}=z;
    if (!owner||owner.hp<=0||target.hp<=0||target.invulnUntil>now||near(chain.at,target)>V.blinkPinball.range+target.r) {
      z.until=now;
      return;
    }
    const deltaX=chain.at.x-target.x,deltaY=chain.at.y-target.y;
    const distance=Math.hypot(deltaX,deltaY),gap=(target.r||20)+(owner.r||25)+12;
    const x=target.x+(distance?deltaX/distance:1)*gap,y=target.y+(distance?deltaY/distance:0)*gap;
    const landing=this.counterLanding(x,y,owner,now);
    // Multiple strikes due on the same tick submit successive relative corrections.
    const from=chain.correctedAt===now?chain.landing:owner;
    this.playerCorrections.push({id:z.owner,dx:landing.x-from.x,dy:landing.y-from.y,dvx:0,dvy:0});
    chain.correctedAt=now;chain.landing=landing;chain.at={x:target.x,y:target.y};
    z.x=target.x;z.y=target.y;z.impactAt=now;z.until=now+250;
    this.fireZone(z,owner,now);
  },
  skillBladeAllowed(blade,player,mod,castState){
    const m=/^sk-([a-zA-Z]+)-\d+$/.exec(blade);if (!m) return null;
    const kind=m[1],state=castState||this.attackState.get(String(player._id)),sk=state&&state.sk,now=this.lastTime??0,own=mod.own;
    const active=id=>sk&&sk.activeUntil&&now<(sk.activeUntil[id]||0)+500;
    if (/^loot[A-Z]/.test(kind)) {
      // 전리품 무기: 서버가 기록한 같은 종류 무기 수보다 작은 번호만 인정한다.
      const live=(sk&&sk.loot||[]).filter(x=>rules.lootBladeKind(x.weapon)===kind&&now<x.until+500).length;
      return Number(blade.slice(blade.lastIndexOf('-')+1))<live?rules.LOOT_WEAPON.power*(own.lootArsenal?1+V.lootArsenal.power:1):0;
    }
    if (kind==='kingsMarch') return own.kingsMarch&&active(kind)?SK_BLADES[kind].power:0;
    if (kind==='giantBack') return own.xW01?SK_BLADES[kind].power:0;
    if (kind==='nebula') return own.nebula&&sk&&now<(sk.nebulaUntil||0)+500?SK_BLADES[kind].power:0;
    if (kind==='rainbow') return own.rainbowKing?SK_BLADES[kind].power:0;
    if (kind==='heart') return own.workshopHeart?SK_BLADES[kind].power*(1+V.workshopHeart.bonus):0;
    if (kind==='fanAfterimage') return own.fanAfterimage?SK_BLADES[kind].power:0;
    if (kind==='diceBlade') return own.diceSword&&Number(blade.slice(blade.lastIndexOf('-')+1))<V.diceSword.max?V.diceSword.power:0;
    if (kind==='rpsDagger') return own.rpsSword?V.rpsSword.daggerPower*V.rpsSword.damage:0;
    if (kind==='chorus') return own.swordChorus?V.swordChorus.power:0;
    if (kind==='nunchuck') return own.nunchuckSpin?V.nunchuckSpin.power:0;
    if (kind==='cloneBug') return own.bladeCloneBug?V.bladeCloneBug.power:0;
    const slot=Number(blade.slice(blade.lastIndexOf('-')+1));
    if (kind==='shadowBlade') return own.shadowCloneBlade&&slot<V.shadowCloneBlade.max?V.shadowCloneBlade.power:0;
    if (kind==='rearWing') return own.rearGuardWings&&slot<2?V.rearGuardWings.power:0;
    if (kind==='mergedTurret') return own.turretSwordMerge?V.turretSwordMerge.power:0;
    if (kind==='twinTurret') return own.comboTwinTurret?V.comboTwinTurret.power:0;
    if (kind==='miniMe') return own.miniMe?V.miniMe.power:0;
    if (kind==='chaosTwin') return own.chaosBlade&&sk&&sk.chaosMode===1&&now<(sk.chaosUntil||0)+500?V.chaosBlade.twinPower:0;
    if (kind==='holyCross') return own.crossHolyBlades&&slot<V.crossHolyBlades.count?V.crossHolyBlades.power:0;
    if (kind==='soulSword') return own.allSwords&&slot<V.allSwords.max?V.allSwords.power:0;
    if (kind==='cloneMaster') return own.cloneMastery&&slot<V.cloneMastery.max?V.cloneMastery.power:0;
    if (kind==='boomSwarm') return own.boomerangSwarm&&slot<V.boomerangSwarm.count-1?def('boomerang').damageScale*(1-V.boomerangSwarm.damageCut):0;
    if (kind==='splitClone') return own.splitClones&&slot<V.splitClones.max?V.splitClones.power:0;
    if (kind==='reverseTwin') return own.reverseTwin&&slot<V.reverseTwin.count?V.reverseTwin.power:0;
    if (kind==='lingerTwin') return own.lingeringTwin?V.lingeringTwin.power:0;
    if (kind==='growTwin') return own.growingTwinBlades&&slot<Math.max(1,Math.round(V.growingTwinBlades.max*(mod.stackCapMult||1)))?V.growingTwinBlades.power:0;
    if (kind==='myriad') return own.myriadBladeDance?V.myriadBladeDance.power:0;
    if (kind==='planet') return own.planetSystem&&slot<V.planetSystem.planets?V.planetSystem.planetPower:0;
    if (kind==='moon') return own.planetSystem&&slot<V.planetSystem.planets*V.planetSystem.moons?V.planetSystem.moonPower:0;
    if (BLADE_OWNER[kind]) return own[BLADE_OWNER[kind]]?SK_BLADES[kind].power:0;
    if (kind==='giantRainbow') return own.rainbowKing&&active('giantRainbow')?SK_BLADES[kind].power:0;
    return 0;
  },
});
function install(Arena,shared){Object.assign(Arena.prototype,methods(shared));}
module.exports={install,swordSized,MINI_CROSS_LEN,BOOMERANG_ECHO_W};
