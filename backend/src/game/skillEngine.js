// Server half of the expansion skills, spells and augments (AUGMENT.md).
// Installed onto EnemyArena.prototype: every method runs with `this` = arena.
//
// The client owns movement, extra blades and its own cooldown display; it
// reports each cast as a burst {kind:'cast'|'recast', id, x,y (now), ox,oy
// (before moving), dx,dy (facing)}. The server re-checks the kit and a loose
// cooldown, then owns every number: zones, statuses, shields, heals, buffs.
const rules=require('../../../frontend/src/gameRules');
const {CROSS_SCAR_SWING,crossScarDuration}=require('../../../frontend/src/skillBook');
const {hazardTouches}=require('../../../frontend/src/hazardGeometry');
const {clampArenaPoint,firstCircleHit}=require('../../../frontend/src/arenaGeometry');
const {modifiers,stats,specFor,SKILLS,SPELLS,PLAYER_BASE}=rules,V=rules.AUGMENT_VALS;
const QWER=new Set(SKILLS.map(s=>s.id)),ALL=SKILLS.concat(SPELLS),SPELL_IDS=new Set(SPELLS.map(s=>s.id));
const def=id=>ALL.find(s=>s.id===id);
const QUIET_PHASES=new Set(['hunt','recover','stunned','rest','cooled','exposed','open','closed','slow']);
const SERVER_SPELLS=new Set(['heal','barrier','ignite','exhaust']);
const NOT_SUMMON=new Set(['segment','decoy','balloonPart','drum']);
// Bosses that leave killable summons or parts (고립 유도 stacks on them; the rest get a flat bonus).
const SUMMON_BOSSES=new Set(['rootcrown','forge','stormray','maestro','crab']);
const SUMMON_SKILLS=new Set(['turret','allyConvert','miniBossFriend','copyPaste','dogWalk','bombCourier','scarecrowParty','hornetNest','giantCactus','wispEscort','trojanHorse','decoy','tauntFlag','turretBlast','turretSlam','turretLink','turretWell','orb','orbVolley','mirrorWorld','catSpirit','eraOfTurret','allyStake','comboDecoyTurret','warBanner','shadowTrap','invulnBell','mineDefuser','dashSquad']);
function piercingNeedle(z,mod) {
  return mod?.own.piercingNeedles&&z.skill==='needleRain'&&z.shape==='line'&&!z.copy&&(!z.aug||z.tag==='needleBack'||z.rain);
}
const FIRE_DAMAGE_SOURCES=new Set(['ignite','emberBloom','comboIgniteFuel','dashFlame','dragonBreath','frictionHeat','heatLeft','phoenix','xW08','reignite','soulFlame','igniteBurst','igniteFusion','meteorFall','meteorSlam','synSolarPillar','fireworkBlade']);
const isSummonZone=z=>!!(z&&(z.summon||SUMMON_SKILLS.has(z.skill)||(z.source&&/^turret-\d+/.test(z.source))));
// Direct cuts that use zone geometry. Player blade poses are handled by attack().
const SWORD_ZONE_SKILLS=new Set(['comboIaidoDash','comboIaidoSpin','dashSquad','highwayDash','blinkPinball','thousandSpears','rethrust','piercingExecute','comboThrustDash','comboThrustBoomerang','boomerangSplit','boomerangHover']);
function isSwordZone(z){
  if (z.copy||z.source) return false;
  if (z.skill==='iaido') return !z.tag||z.tag==='iaidoChain'||z.tag==='iaidoBlink';
  if (z.skill==='crossScar') return !!z.crossCast;
  if (z.skill==='blink') return z.tag==='e02';
  if (z.skill==='thrust') return z.tag==='thrustBack';
  if (z.skill==='boomerang') return z.tag==='boomTether';
  return SWORD_ZONE_SKILLS.has(z.skill);
}
const {DASHERS,SHOOTERS}=require('./bestiary');
const near=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
function miniKingLeashDistance(z,owner,dx,dy){
  const x=z.x-owner.x,y=z.y-owner.y,r=V.miniBossFriend.leashRadius;
  const along=x*dx+y*dy,across=x*dy-y*dx;
  return Math.max(0,Math.sqrt(Math.max(0,r*r-across*across))-along);
}
const kitFor=p=>rules.kitOf({skills:p.loadout,spells:p.spells});
const H=p=>p.hpmax||100;
const wardMs=own=>Math.min(own.guardianAura?V.guardianAura.intervalMs:Infinity,own.glassCannonApex?V.glassCannonApex.wardIntervalMs:Infinity);
const RESOLVE_EFFECTS=rules.SYNERGY_MAP.resolve.effects;
const RESOLVE_VALS=new Map();
const resolveVals=tier=>{
  let out=RESOLVE_VALS.get(tier);
  if (out) return out;
  out={};
  for (let i=1;i<RESOLVE_EFFECTS.length;i++) if (tier>=RESOLVE_EFFECTS[i].count) Object.assign(out,RESOLVE_EFFECTS[i].vals);
  RESOLVE_VALS.set(tier,out);
  return out;
};
const wardOn=own=>!!(own.guardianAura||own.glassCannonApex);
const SWORD_LEN=110;
// The client only starts the rewind after the flag round-trips; sweep hits before then must not count either.
const REFLUX_LATENCY_MS=500;
// 검벽: bosses walk through but are slowed (not in the swordWall vals).
const WALL_BOSS_SLOW=.7,WALL_BOSS_SLOW_MS=1500;
// Playtest: a boss crossing the wall took the contact damage every tick.
const WALL_BOSS_HIT_MS=3000;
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
// Sword-shaped augment blades the client may draw, and the augment each one belongs to.
const BLADE_OWNER={mirrorSat:'mirrorSatellite',guardSword:'guardSword',boomSat:'boomerangSatellite',scabbard:'endlessScabbard',splitSword:'splitSword',fragment:'splitFragments'};
const SUMMON_POWER={turret:1.35};
// Extra blades the client may draw for the expansion. Power is server-owned.
const SK_BLADES={
  kingsMarch:{get power(){return V.kingsMarch.power;}},fanAfterimage:{get power(){return V.fanAfterimage.power;}},get giantBack(){return {power:V.xW01.power};},
  mirrorSat:{get power(){return V.mirrorSatellite.power;}},guardSword:{get power(){return V.guardSword.power;}},boomSat:{get power(){return V.boomerangSatellite.power;}},
  scabbard:{get power(){return V.endlessScabbard.power;}},splitSword:{get power(){return V.splitSword.power;}},fragment:{get power(){return V.splitFragments.power;}},
  nebula:{get power(){return V.nebula.power;}},get rainbow(){return {power:V.rainbowKing.bladePower};},heart:{get power(){return V.workshopHeart.power;}},get giantRainbow(){return {power:V.rainbowKing.giantPower};},
};

function zoneShape(z){return {kind:z.shape==='ring'?'circle':z.shape,x:z.x,y:z.y,r:z.r,angle:z.angle,length:z.len,width:z.w,spread:z.spread};}
function touches(z,e){
  if (z.sweepFrom) {
    return firstCircleHit(z.sweepFrom.x,z.sweepFrom.y,z.x,z.y,e.x,e.y,z.r+(e.r||20))!==null;
  }
  if (z.flight&&z.landed&&z.shape==='circle') return Math.hypot(e.x-z.x,e.y-z.y)<=z.r+(e.r||20)+1e-7;
  if (!hazardTouches(zoneShape(z),e.x,e.y,e.r||20,0)) return false;
  if (z.ring) return Math.hypot(e.x-z.x,e.y-z.y)>z.r-z.ring-(e.r||20);
  if (z.tri) {
    // Equilateral triangle with circumradius z.r and a corner toward z.angle: each edge sits z.r/2 from the centre.
    const dx=e.x-z.x,dy=e.y-z.y;
    for (let k=0;k<3;k++) {
      const a=(z.angle||0)+Math.PI/3+k*2*Math.PI/3;
      if (dx*Math.cos(a)+dy*Math.sin(a)>z.r/2+(e.r||20)) return false;
    }
  }
  return true;
}
function crossedWall(w,from,to){
  const a=(from.x-w.cx)*w.nx+(from.y-w.cy)*w.ny;
  const b=(to.x-w.cx)*w.nx+(to.y-w.cy)*w.ny;
  if ((a<0)===(b<0)) return false;
  const t=a/(a-b),x=from.x+(to.x-from.x)*t-w.cx,y=from.y+(to.y-from.y)*t-w.cy;
  return Math.abs(x*Math.cos(w.angle)+y*Math.sin(w.angle))<=w.len/2;
}

const methods={
  skillInit(){
    this.zones=[];this.walls=[];this.decoys=[];this.knotUsed=this.knotUsed||new Set();
  },
  sk(state){
    if (!state.sk) state.sk={castAt:{},casts:[],guards:[],buffs:[],shots:[],marks:0,hot:null,record:null,parry:null,
      undyingUntil:0,anchor:null,trail:null,beat:null,recasts:{},hits:0,tipHits:0,sevenHits:0,kills:0,smallWins:0,
      distinct:[],icd:{},forge:0,last:{},pendingHeal:0,pendingShield:0,shieldSrc:null,refunds:[],flags:{}};
    return state.sk;
  },
  skillBase(player,mod,sk,now){
    let mult=1;
    for (const b of sk.buffs) if (b.until>now&&!(b.from>now)) mult+=b.dmg;
    for (const z of this.zones) if (z.banner&&z.owner===String(player._id)&&now<z.until&&near(z,player)<z.r) mult+=z.banner;
    if (mod.own.healToHarm&&now<(sk.harmUntil||0)) mult*=V.healToHarm.damage;
    if (mod.own.savedMana&&(now%V.savedMana.cycleMs)>=V.savedMana.lockMs) mult*=V.savedMana.damage;
    if (mod.own.bossTransform&&now<(sk.bossFormUntil||0)) mult*=V.bossTransform.damage;
    return stats(player.lv||1,player.augments,player.difficulty,player.mode==='pvp').damage*mod.damageScale*mult*this.evoMult(player,mod);
  },
  evoMult(player,mod){
    return mod.own.giantEvolution?1+rules.giantEvoStacks(player.augments,player.lv,player.giantEvoBase)*V.giantEvolution.damage:1;
  },
  icd(sk,key,ms,now){if (now<(sk.icd[key]||0)) return false;sk.icd[key]=now+ms;return true;},
  // Rotation augments fire once every n different skills, however long that takes; repeats don't count.
  rotationStep(sk,key,skill,n){
    const r=sk.rotation||(sk.rotation={}),seen=r[key]||(r[key]=new Set());
    seen.add(skill);
    if (seen.size<n) return false;
    r[key]=new Set();
    return true;
  },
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
    const spec=specFor(spellId,player.augments);
    let baseCd=spec?spec.cooldown:d.cooldown;
    if(mod.originSpecialistSkill===spellId)baseCd*=1-V.originSpecialist.cooldownCut;
    let lastCharge=false,amp=false,perfect=false;
    const copy=burst.copy===true;
    const isTurretCopy=!!(burst.source&&/^turret-\d+$/.test(burst.source));
    const ownerCastAt=ownerSk&&Math.max(ownerSk.castAt[spellId]??-Infinity,spellId==='reverse'?ownerSk.lastPassiveReverseAt??-Infinity:-Infinity);
    const ownerMatched=isTurretCopy&&ownerSk&&now-ownerCastAt<1500;
    const passiveReverse=spellId==='reverse'&&burst.passiveReverse===true&&!recast&&!copy&&!burst.source;
    // Allow for the cast reports to arrive on different sync frames.
    if (passiveReverse&&(!mod.own.passiveReverse||now-(sk.lastPassiveReverseAt??-Infinity)<V.passiveReverse.intervalMs-250)) return;
    if (!recast&&!copy&&!ownerMatched) {
      const maxCharges=(spec&&spec.charges)||d.charges;
      const rush=sk.cdRushUntil>now?V.warLord.rate:1;
      const chronoCut=(mod.synergy&&mod.synergy.chronomancer>=6&&sk.synChronoUntil>now)?0.67:1;
      if(maxCharges&&!this.noCooldown){
        const charges=sk.charges||(sk.charges={}),cooldown=baseCd*(QWER.has(spellId)?mod.hasteCooldown:mod.spellCooldown)*chronoCut/rush;
        const c=charges[spellId]||(charges[spellId]={left:maxCharges,next:0});
        // The server's refill timeline starts when the cast arrives, so network
        // jitter (and client-side refunds) can put the client a little ahead.
        // Accept a refill up to 40% early, the same slack as the plain cooldown gap.
        const slack=cooldown*.4;
        if(c.left<maxCharges&&now>=c.next-slack){const n=1+Math.floor(Math.max(0,now+slack-c.next)/cooldown);c.left=Math.min(maxCharges,c.left+n);c.next+=n*cooldown;}
        if(c.left<=0)return;
        if(c.left>=maxCharges)c.next=now+cooldown;
        c.left--;lastCharge=c.left===0;
      }
      // Turrets wait the normal cooldown until the cap; the last one starts duration + cooldown.
      const turretRoom=spellId==='turret'&&(sk.liveTurrets||[]).filter(t=>t.until>now).length<this.turretCap(mod);
      const charged=maxCharges||(spellId==='blink'&&mod.own.blinkCharge)||turretRoom;
      const skillCdMult=mod[`${spellId}Cooldown`]??1;
      const hasRefund=(spellId==='accel'&&mod.own.chain)||(spellId==='thrust'&&mod.own.execute)||(spellId==='boomerang'&&(mod.own.xQ03||mod.own.boomerangCatch||mod.own.wildBoomerang))||(spellId==='crossScar'&&mod.own.critRhythmCross)||(spellId==='parryStance'&&mod.own.parryAbsolute)||(spellId==='blink'&&mod.own.dashRefund);
      const gap=baseCd*skillCdMult*(QWER.has(spellId)?mod.hasteCooldown:mod.spellCooldown)*chronoCut*(hasRefund?.15:.6)*(charged?0:1)/rush;
      const freed=sk.free&&sk.free[spellId];
      if (!passiveReverse) {
        if (freed) sk.free[spellId]=false;
        if (!this.noCooldown&&!freed&&now-(sk.castAt[spellId]??-Infinity)<gap) return;
      }
      if (spellId==='blink') {sk.rushChain=freed&&now-(sk.rushHitAt||0)<=V.chainRush.windowMs?(sk.rushChain||0)+1:0;sk.rushHit=false;sk.dashRefundSeen=new Set();sk.exhaustBlinkRefunded=false;}
      if (QWER.has(spellId)) {
        amp=!!mod.own.skillAmp&&!recast&&!copy&&!burst.source&&this.rotationStep(sk,'skillAmp',spellId,V.skillAmp.skills);
        perfect=!!mod.own.perfectTiming&&!passiveReverse&&!charged&&this.perfectTimed(sk,spellId,baseCd*mod.hasteCooldown*chronoCut/rush,now);
      }
      if (burst.lastCharge===true&&spellId==='dash'&&mod.own.dashCharge) lastCharge=true;
      if (passiveReverse) sk.lastPassiveReverseAt=now;
      else sk.castAt[spellId]=now;
      if (spec?.scarSwing&&!burst.source) sk.crossScarUntil=now+crossScarDuration(spec.scarSwing);
      sk.recasts[spellId]=0;
      if (QWER.has(spellId)) {sk.casts.push({id:spellId,at:now});sk.casts=sk.casts.filter(c=>now-c.at<8000);sk.lastQ={id:spellId,burst:{...burst}};}
      sk.lastCastAt=now;
      if (!burst.source) this.onChronoCast(player,id,sk,mod,now);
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
        const range=cut.shape==='circle'?(cut.r||260):(cut.len||380),lockMs=cut.delay||600;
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
    this.batch17Cast(ctx,spellId);
    this.batch18Cast(ctx,spellId);
    this.skillEchoes(ctx,spellId,spec);
    if (!copy&&!ctx.source&&SPELL_IDS.has(spellId)&&!SERVER_SPELLS.has(spellId)&&kit.includes(spellId)) this.batch29Spell(ctx,spellId);
    if (mod.own.skillCopy&&!QWER.has(spellId)&&!SERVER_SPELLS.has(spellId)) this.copyLast(player,state,mod,sk,now);
  },
  perfectTimed(sk,skill,cooldown,now){
    const prev=sk.castAt[skill];
    if (prev===undefined) return false;
    const ready=prev+(def(skill).duration||0)+cooldown,v=V.perfectTiming;
    return now>=ready-v.earlyMs&&now-ready<=v.windowMs;
  },
  // 스킬 복사: the last Q/W/E/R skill goes out again beside a spell cast, at reduced power and without touching cooldowns.
  copyLast(player,state,mod,sk,now){
    const last=sk.lastQ;
    if (!last) return;
    const burst=Object.assign({},last.burst,{kind:'cast',id:last.id,x:player.x,y:player.y,ox:player.x,oy:player.y,copy:true});
    this.castSkill(player,state,mod,burst,now,V.skillCopy.power);
  },
  boom(owner,skill,at,r,power,now,extra){
    const p=this.playerInfo.get(owner);
    if (!p) return null;
    const mod=modifiers(p.augments),sk=this.sk(this.combatState(owner,p.lv||1));
    const demo=mod.synergy&&mod.synergy.demolitionist||0;
    const scaleR=demo>=2&&!(extra&&extra.noDemoScale)?mod.explosionRadiusScale:1;
    const scaleD=demo>=2&&!(extra&&extra.noDemoScale)?mod.explosionDamageScale:1;
    const rFinal=Math.round(r*scaleR),pFinal=power*scaleD;
    const z=Object.assign({id:`z-${++this.sequence}`,owner,skill,shape:'circle',x:at.x,y:at.y,r:rFinal,born:now,armAt:now,nextAt:now,ticksLeft:1,until:now+300,power:pFinal,base:this.skillBase(p,mod,sk,now),hitIds:new Set(),aug:true,isExplosion:true},extra||{});
    this.zones.push(z);
    if (demo>=6) this.onDemoExplosion(owner,p,mod,sk,at,rFinal,pFinal,now,extra);
    return z;
  },
  demoMods(owner){
    const p=this.playerInfo.get(owner);
    if (!p) return null;
    const mod=modifiers(p.augments),tier=mod.synergy&&mod.synergy.demolitionist||0;
    if (tier<2) return null;
    return {p,mod,tier,dScale:mod.explosionDamageScale,rScale:mod.explosionRadiusScale,sk:this.sk(this.combatState(owner,p.lv||1))};
  },
  demoBlast(z,now,echo=true){
    const d=z&&this.demoMods(z.owner);
    if (!d) return z;
    const line=z.shape==='line';
    if (line) {z.len=Math.round(z.len*d.rScale);z.w=Math.round(z.w*d.rScale);}
    else z.r=Math.round(z.r*d.rScale);
    z.power*=d.dScale;z.isExplosion=true;
    if (echo&&d.tier>=6) {
      if (z.flight||z.followOwner) z.demoDefer=true;
      else this.onDemoExplosion(z.owner,d.p,d.mod,d.sk,line?{x:z.x+Math.cos(z.angle||0)*z.len/2,y:z.y+Math.sin(z.angle||0)*z.len/2}:{x:z.x,y:z.y},line?Math.round(z.len/2):z.r,z.power,z.armAt||now,null);
    }
    return z;
  },
  zoneAt(ctx,f){
    const {dx,dy,pos,origin}=ctx;
    let x=pos.x,y=pos.y;
    if (f.at==='origin') {x=origin.x;y=origin.y;}
    if (f.at==='point') {x+=dx*(f.off||0);y+=dy*(f.off||0);}
    if (f.at==='nearest') {
      const t=this.enemies.filter(e=>!(e.spawnUntil>ctx.now)&&!(e.invulnUntil>ctx.now)&&e.hp>0&&Math.hypot(e.x-pos.x,e.y-pos.y)<(f.range||300)+e.r)
        .sort((a,b)=>Math.hypot(a.x-pos.x,a.y-pos.y)-Math.hypot(b.x-pos.x,b.y-pos.y))[0];
      if (!t) return null;
      return {x:t.x,y:t.y,target:t};
    }
    if (f.at==='nearestPoint') {
      if (!ctx._nearestPoint) {
        const t=this.enemies.filter(e=>!(e.spawnUntil>ctx.now)&&!(e.invulnUntil>ctx.now)&&e.hp>0&&Math.hypot(e.x-pos.x,e.y-pos.y)<(f.range||460)+e.r)
          .sort((a,b)=>Math.hypot(a.x-pos.x,a.y-pos.y)-Math.hypot(b.x-pos.x,b.y-pos.y))[0];
        ctx._nearestPoint=t?{x:t.x,y:t.y}:{x:pos.x+dx*(f.off||160),y:pos.y+dy*(f.off||160)};
      }
      x=ctx._nearestPoint.x;y=ctx._nearestPoint.y;
    }
    if (f.side) {x+=-dy*f.side;y+=dx*f.side;}
    return {x,y};
  },
  addZone(ctx,skill,f,extra){
    const at=this.zoneAt(ctx,f);if (!at) return null;
    const angle=Math.atan2(ctx.dy,ctx.dx)+(f.angle||0);
    if (f.centered&&f.len) {at.x-=Math.cos(angle)*f.len/2;at.y-=Math.sin(angle)*f.len/2;}
    const delay=f.delay||0,ticks=f.ticks||1,every=f.every||0;
    const z=Object.assign({id:`z-${++this.sequence}`,owner:ctx.id,skill,look:f.look,tag:f.tag,shape:f.shape,x:at.x,y:at.y,angle,centered:f.centered,len:f.len,w:f.w,r:f.r,spread:f.spread,ring:f.ring,
      born:ctx.now,armAt:ctx.now+delay,nextAt:ctx.now+delay,every,ticksLeft:f.bounce?0:ticks,until:ctx.now+Math.max(delay+every*(ticks-1)+250,f.last?delay+f.last:0),
      power:f.power||0,base:ctx.base,status:f.status,pull:f.pull,low:f.low,mark:f.mark,first:f.first,follow:f.follow&&!ctx.source,drift:f.drift,dirX:f.flight&&f.angle?Math.cos(angle):ctx.dx,dirY:f.flight&&f.angle?Math.sin(angle):ctx.dy,
      scarSweep:f.scarSweep,crossStrokes:f.crossStrokes,
      flight:f.flight?{...f.flight,traveled:0}:null,bounce:f.bounce?{speed:f.bounce.speed,left:f.bounce.max,rehitMs:f.bounce.rehitMs,pierce:!!f.bounce.pierce,hitAt:new Map(),rehit:new Map()}:null,push:f.push,goldDrop:f.goldDrop,source:ctx.source,once:f.once,hitIds:new Set(),warn:f.warn,red:!!f.red,spiritBomb:!!f.spiritBomb,target:at.target},extra||{});
    if(f.scarIndex!=null){
      const center=ctx._nearestPoint||ctx.pos,dx=center.x-ctx.pos.x,dy=center.y-ctx.pos.y;
      const aim=dx||dy?Math.atan2(dy,dx):Math.atan2(ctx.dy,ctx.dx);
      z.scarReverse=(Math.sin(angle-aim)>0)!==(f.scarIndex%2===1);
      if(f.crossStrokes)z.crossSwing=aim;
      if(f.tag!=='scarEcho')z.crossCast=ctx.crossCast||(ctx.crossCast={hits:new Map()});
    }
    if(z.skill==='iaido'&&z.look==='iaido'&&z.shape==='line'&&!z.spiritBomb&&ctx.mod.own.horizon)z.horizonCut=true;
    if (z.look==='needleRain'&&z.shape==='line'&&!z.target) {
      z.needleFlight=true;
      z.once=true;
    }
    this.zones.push(z);
    // The repeating zone draws the same stroke from the initial strike onward.
    if(f.scarId!=null&&f.tag!=='scarEcho') z.hideScarStroke=true;
    this.batch22Zone(z,ctx,f);
    this.batch25Zone(z,ctx,f);
    this.batch27Zone(z,ctx,f);
    if (this.zones.length>400) this.zones.splice(0,this.zones.length-400);
    return z;
  },
  addTravelingLine(ctx,skill,{look,length,width,speed,power,delay=0,tag},extra){
    return this.addZone(ctx,skill,{look,shape:'line',at:'self',len:length,w:width,drift:speed,delay,
      last:length/speed*1000+250,power,once:true,tag},{travelLeft:length,ticksLeft:0,...extra});
  },
  rescarCut(z,e,now){
    const v=V.rescar;
    this.spawnCrossStrokes(z.owner,e.x,e.y,z.base,(z.power||0)*v.power,now,'rescar',{
      angles:[z.angle||0,(z.angle||0)+Math.PI/2],len:z.len||220,w:z.w,delay:v.delayMs,once:true});
  },
  addRenderZone(skill,tag,at,now,duration,extra){
    const z=Object.assign({id:`r-${++this.sequence}`,owner:null,skill,tag,x:at.x,y:at.y,born:now,until:now+duration},extra||{});
    const zones=this.renderZones||(this.renderZones=[]);
    zones.push(z);
    if(zones.length>80)zones.splice(0,zones.length-80);
    return z;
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
    if (f.t==='clearShots') {for (const s of this.projectiles) if (s.owner==='enemy'&&Math.hypot(s.x-ctx.pos.x,s.y-ctx.pos.y)<f.r) this.clearShot(s,ctx.id,now);return;}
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
      const hpmax=Math.round(h*(f.hp||2)*(ctx.mod.own.decoyIronStuffing?1+V.decoyIronStuffing.hpBonus:1));
      this.decoys.push({id:`d-${++this.sequence}`,owner:ctx.id,x:ctx.pos.x,y:ctx.pos.y,r:f.r,hp:hpmax,hpmax,until:f.ms?now+f.ms:now+600000});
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
    const {sk,player,state}=ctx;
    sk.refunds.push({allSkills:true,ms});
    for (const sid of rules.validSkills(player.loadout)) {
      if (sk.castAt[sid]) sk.castAt[sid]-=ms;
      if (sk.charges&&sk.charges[sid]&&sk.charges[sid].next) sk.charges[sid].next-=ms;
      if (sid==='slam'&&state.burstAt&&state.burstAt.slam) state.burstAt.slam-=ms;
    }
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
      const accel=SKILLS.find(s=>s.id==='accel'),until=ctx.now+(accel?accel.duration:3000)-V.tempest.durationCutMs;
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
          const p2=ctx.player;
          if (p2&&p2.hp>0&&(p2.shield||0)>=1) {
            const hpMax=H(p2),healAmt=Math.round(hpMax*V.veilMendFinish.healPct*(mod.healScale||1));
            if (healAmt>0) p2.hp=Math.min(hpMax,(p2.hp||0)+healAmt);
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
        if (healAmt>0) ctx.player.hp=Math.min(hpMax,(ctx.player.hp||0)+healAmt);
        ctx.player.slowUntil=0;ctx.player.rootUntil=0;
      }
    }
    if (skill==='bloodFuel'&&own.bloodFuelOverdrive) {
      if (sk.overdrive) sk.pendingHeal=(sk.pendingHeal||0)+sk.overdrive.spent;
      const dur=(spec&&spec.duration)||def('bloodFuel').duration,buff={dmg:0,steal:0,until:now+dur};
      sk.buffs.push(buff);
      sk.overdrive={until:now+dur,nextAt:now+V.bloodFuelOverdrive.intervalMs,stacks:0,spent:0,buff};
    }
    if (skill==='accel'&&own.accelShieldSpin) this.giveShield(ctx,V.accelShieldSpin.shield*H(ctx.player),V.accelShieldSpin.shieldMs,'accelShieldSpin');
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
      for (let i=0;i<v.count;i++) this.addZone(ctx,'reverse',{look:'needle',shape:'line',at:'self',len:v.len,w:v.width,angle:i*Math.PI*2/v.count,power:v.power,tag:'revNeedle'},{aug:true});
    }
    if (skill==='parryStance') {
      sk.parryCast=now;sk.parryVortexProcs=0;sk.giantParryTriggered=false;
      if (own.parryRecovery) {
        const hpMax=H(ctx.player),healAmt=Math.round(hpMax*V.parryRecovery.healPct*(mod.healScale||1));
        if (healAmt>0) ctx.player.hp=Math.min(hpMax,(ctx.player.hp||0)+healAmt);
        const dur=(spec&&spec.duration)||def('parryStance').duration;
        (sk.later=sk.later||[]).push({at:now+dur,run:(t)=>{
          const p2=ctx.player;
          if (p2&&p2.hp>0) this.giveShield({player:p2,id:ctx.id,sk,mod,now:t},V.parryRecovery.shield*H(p2),V.parryRecovery.shieldMs,'parryRecovery');
        }});
      }
    }
    if (skill==='twinBlade'&&own.twinCrossGuard) this.giveShield(ctx,V.twinCrossGuard.shield*H(ctx.player),V.twinCrossGuard.shieldMs,'twinCrossGuard');
    if (skill==='markShot') sk.eyeAt=now;
    if (skill==='iaido') {const iaidoSpec=specFor('iaido',Object.keys(mod.own)),cut=iaidoSpec.fx.find(f=>f.t==='hit');sk.iaido={x:ctx.pos.x,y:ctx.pos.y,angle:Math.atan2(ctx.dy,ctx.dx),shape:cut.shape||'line',len:cut.len,w:cut.w,r:cut.r||0,hit:false};sk.iaidoChargeUntil=now+(iaidoSpec.duration||def('iaido').duration);}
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
    const {mod,sk,now,burst}=ctx,own=mod.own;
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
  prismBoomerangHit(e,id,mod,base,pose,now){
    if (!(e.hp>0)||e.prismBoomTurn===pose.turn) return;
    e.prismBoomTurn=pose.turn;
    const v=V.prismBoomerang;
    for (const color of rules.prismBoomerangColors(pose.turn)) {
      if (!(e.hp>0)) return;
      if (color===0) this.burn(e,id,Math.max(1,Math.round(base*v.burn)),now,v.dotMs);
      else if (color===1) this.bleed(e,id,Math.max(1,Math.round(base*v.bleed)),now,v.dotMs);
      else if (color===2) this.damageEnemy(e,Math.max(1,Math.round(base*v.shock)),id,{flags:{aug:'prismBoomerang',shock:true,fromX:e.x,fromY:e.y}},now);
      else if (color===3) this.applyStatus(e,{slow:[v.slow,v.slowMs]},now,id,0);
      else if (color===4) this.applyStatus(e,{stun:v.stunMs},now,id,0);
      else if (color===5&&!e.fixed&&!e.part&&e.type!=='segment') {
        const p=this.playerInfo.get(id);
        if (!p) continue;
        const dx=p.x-e.x,dy=p.y-e.y,d=Math.hypot(dx,dy)||1,k=v.pull*this.domScale(id,mod)*(e.tier==='boss'?.35:1)/Math.max(.5,e.mass||1);
        e.pushVx=(e.pushVx||0)+dx/d*k;e.pushVy=(e.pushVy||0)+dy/d*k;
        e.staggerUntil=Math.max(e.staggerUntil||0,now+250);
      }
    }
  },
  bladeHooks(e,blade,main,id,mod,state,base,now,hit){
    const own=mod.own,sk=this.sk(state);
    this.batch19Blade(e,blade,main,id,mod,base,now,hit);
    this.batch20Blade(e,blade,main,id,mod,now);
    this.batch21Blade(e,blade,id,mod,now,hit);
    this.batch23Blade(e,blade,id,mod,state,now,hit);
    if (own.prismBoomerang&&blade==='boomerang'&&hit&&hit.pose&&hit.pose.phase==='back') this.prismBoomerangHit(e,id,mod,base,hit.pose,now);
    if (own.wildBoomerang&&(blade==='boomerang'||blade.startsWith('sk-boomSwarm-'))&&sk.wildBoom) {
      const v=V.wildBoomerang;
      if (sk.wildBoom.mode==='gold'&&(sk.wildBoom.dropped||0)<v.goldMaxCrystals) {
        sk.wildBoom.dropped=(sk.wildBoom.dropped||0)+1;
        this.reward(id).drops.push({id:`wb-${++this.sequence}`,x:e.x,y:e.y,xp:v.goldCrystalXp});
      } else if (sk.wildBoom.mode==='giant') {
        this.applyStatus(e,{stun:v.giantStunMs},now,id,0);
      }
    }
    const throwTurn=hit?.pose?.turn;
    if (own.boomerangSplit&&Number.isSafeInteger(throwTurn)&&(blade==='boomerang'||blade.startsWith('sk-boomSwarm-'))) {
      if (sk.splitTurn!==throwTurn) {sk.splitTurn=throwTurn;sk.splitHits=new Map();}
      if (!sk.splitHits.has(blade)) sk.splitHits.set(blade,new Set());
      const seen=sk.splitHits.get(blade);
      if (!seen.has(e.id)) {
        seen.add(e.id);
        const v=V.boomerangSplit,src=this.playerInfo.get(id)||e,a=Math.atan2(e.y-src.y,e.x-src.x);
        [-1,1].forEach(side=>{
          const ang=a+side*Math.PI/2;
          this.zones.push({id:`z-${++this.sequence}`,owner:id,skill:'boomerangSplit',look:'boomerangSplit',tag:'shard',shape:'circle',x:e.x,y:e.y,r:v.radius,angle:ang,born:now,armAt:now,nextAt:now,ticksLeft:1,until:now+v.range/v.speed*1000+1500,
            power:v.power,base,dirX:Math.cos(ang),dirY:Math.sin(ang),skipIds:new Set([e.id]),flight:{range:v.range,speed:v.speed,traveled:0,landMs:60},hitIds:new Set([e.id]),aug:true});
        });
      }
    }
    const revTwin=/^sk-reverseTwin-\d+$/.test(blade);
    if (own.reverseTwin&&(revTwin||main||/^(storm-\d+|twin)$/.test(blade))) {
      const v=V.reverseTwin,t=e.revHit||(e.revHit={});
      t[revTwin?'twin':'main']=now;
      if (t.main&&t.twin&&Math.abs(t.main-t.twin)<=v.crossWindowMs&&now>=(t.crossAt||0)) {
        t.crossAt=now+v.crossIntervalMs;
        this.damageEnemy(e,Math.max(1,Math.round(base*v.crossPower)),id,{flags:{aug:'reverseTwin',shock:true,fromX:e.x,fromY:e.y}},now);
      }
    }
    if (own.twinCrossBlast&&(blade==='twin'||blade==='main')&&sk.twinOn) {
      const v=V.twinCrossBlast,hits=e.twinHit||(e.twinHit=Object.create(null));
      const t=hits[id]||(hits[id]={});
      const previous=blade==='twin'?t.main:t.twin;
      t[blade]=now;
      if (previous!=null&&now-previous<=v.windowMs&&now>=(t.blastAt||0)) {
        delete t.main;delete t.twin;
        t.blastAt=now+v.intervalMs;
        this.zones.push(this.demoBlast({id:`z-${++this.sequence}`,owner:id,skill:'twinBlade',look:'twinCrossBlast',tag:'blast',shape:'circle',x:e.x,y:e.y,r:v.radius,born:now,armAt:now,nextAt:now,ticksLeft:1,until:now+300,power:v.power,base,hitIds:new Set(),aug:true},now));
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
      add('thrust',{look:'thrust',shape:'line',at:'self',len,w:44,angle:Math.PI,power:def('thrust').damageScale*mod.pierce*V.thrustLanceClear.backPowerScale,tag:'thrustBack'});
      const h1={kind:'line',x:ctx.pos.x,y:ctx.pos.y,angle:a,length:len,width:60},h2={kind:'line',x:ctx.pos.x,y:ctx.pos.y,angle:a+Math.PI,length:len,width:60};
      let cleared=0;
      for (const s of this.projectiles) if (s.owner==='enemy'&&s.until>now&&!s.unblockable&&(hazardTouches(h1,s.x,s.y,s.r||8,0)||hazardTouches(h2,s.x,s.y,s.r||8,0))) {this.clearShot(s,ctx.id,now);cleared++;}
      if (cleared>0) this.giveShield(ctx,V.thrustLanceClear.shield*H(ctx.player),V.thrustLanceClear.shieldMs,'thrustLanceClear');
    }
  },
  spawnMiniCross(ownerId,x,y,base,scale,now,tag){
    this.spawnCrossStrokes(ownerId,x,y,base,scale,now,tag,{
      angles:[Math.PI/4,Math.PI*0.75],len:220,w:46,status:{bleed:[0.3,3000]}});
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
    const power=Math.min(v.cap,(spin.turns+Math.abs(spin.progress)/tau)*v.power);
    if (!(power>0)) return;
    const ctx=this.ctxAt(p,id,sk,mod,now,p);
    ctx.base=spin.base;
    this.demoBlast(this.addZone(ctx,'accel',{look:'accelOverload',shape:'circle',at:'self',r:v.radius,power,tag:'burst'}),now);
  },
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
  // Periodic augments (frost mail, blood seal and the former area skills).
  periodicAugments(p,id,sk,mod,now){
    const own=mod.own,every=ms=>this.noCooldown?Math.min(ms,4000):ms;
    const ctxFor=(at)=>({player:p,id,state:this.combatState(id,p.lv||1),sk,mod,now,dx:0,dy:-1,pos:at||{x:p.x,y:p.y},origin:{x:p.x,y:p.y},base:this.skillBase(p,mod,sk,now)});
    const nearest=range=>this.enemies.filter(e=>!(e.spawnUntil>now)&&!(e.invulnUntil>now)&&e.hp>0&&near(e,p)<range+e.r).sort((a,b)=>near(a,p)-near(b,p))[0];
    // Targeted ones wait for an enemy in range instead of firing into nothing.
    const aimed=(key,ms,range,fn)=>{
      if (!own[key]||now<(sk.icd[key]||0)) return;
      const t=nearest(range);if (!t) return;
      sk.icd[key]=now+every(ms);fn(ctxFor({x:t.x,y:t.y}));
    };
    const timed=(key,ms,fn)=>{
      if (!own[key]||now<(sk.icd[key]||0)) return;
      const spd=SUMMON_SKILLS.has(key)?this.summonSpeedMult(mod,sk,now):1;
      sk.icd[key]=now+every(ms)/spd;
      fn(ctxFor());
    };
    if(own.frostMail&&this.icd(sk,'frostMail',every(V.frostMail.intervalMs),now)){
      const ctx=ctxFor();
      this.giveShield(ctx,V.frostMail.shield*H(p),V.frostMail.shieldMs,'frost');
      this.addZone(ctx,'frostMail',{...V.frostMail.zone,look:'frostMail'});
    }
    if(own.bloodSeal&&now>=(sk.icd.bloodSeal||0)){
      const targets=this.enemies.filter(e=>!(e.spawnUntil>now)&&!(e.invulnUntil>now)&&e.hp>0&&near(e,p)<V.bloodSeal.range+e.r).sort((a,b)=>near(a,p)-near(b,p)).slice(0,V.bloodSeal.targets);
      if(targets.length){
        sk.icd.bloodSeal=now+every(V.bloodSeal.intervalMs);
        const base=this.skillBase(p,mod,sk,now);
        for(const target of targets)target.seal={by:id,born:now,until:now+V.bloodSeal.durationMs,need:1,hits:0,power:V.bloodSeal.power,base,heal:V.bloodSeal.heal};
      }
    }
    const sanctuaryFx=ctx=>this.applyFx(ctx,'sanctuary',{t:'sanctum',r:V.sanctuary.radius,ms:V.sanctuary.durationMs,heal:V.sanctuary.heal,dr:V.sanctuary.damageCut});
    const gardenFx=ctx=>{
      const z=this.addZone(ctx,'timeGarden',{...V.timeGarden.zone,...(own.frozenGarden?{status:null}:{}),look:own.sereneYard?'sereneGarden':'timeGarden'});
      if (own.frozenGarden&&z) this.batch33Garden(z);
      sk.flags.garden={x:p.x,y:p.y,r:V.timeGarden.zone.r,ms:V.timeGarden.zone.last};
    };
    if (!own.sereneYard) timed('sanctuary',V.sanctuary.intervalMs,sanctuaryFx);
    aimed('bladeRain',V.bladeRain.intervalMs,V.bladeRain.range,ctx=>this.addZone(ctx,'bladeRain',{...V.bladeRain.zone,look:'bladeRain'}));
    if (!own.gravityTarget) aimed('gravityWell',V.gravityWell.intervalMs,V.gravityWell.range,ctx=>{
      this.addZone(ctx,'gravityWell',{...V.gravityWell.well,look:'gravityWell'});
      this.demoBlast(this.addZone(ctx,'gravityWell',{...V.gravityWell.blast,look:'wellEnd'}),now);
    });
    aimed('execCircle',V.execCircle.intervalMs,V.execCircle.range,ctx=>this.batch32Exec(ctx));
    if (!own.sereneYard) timed('timeGarden',own.frozenGarden?V.frozenGarden.intervalMs:V.timeGarden.intervalMs,gardenFx);
    this.batch33Periodic(p,id,sk,mod,now,{timed,sanctuaryFx,gardenFx});
    timed('warBanner',V.warBanner.intervalMs,ctx=>{
      this.applyFx(ctx,'warBanner',{t:'banner',r:V.warBanner.radius,ms:V.warBanner.durationMs,dmg:V.warBanner.damage});
      sk.flags.banner={x:p.x,y:p.y,r:Math.round(V.warBanner.radius*this.summonSizeMult(mod,sk,now)),ms:V.warBanner.durationMs};
    });
    if (own.windlessZone&&now>=(sk.icd.windlessZone||0)) {
      const range=V.windlessZone.range,shot=this.projectiles.filter(s=>s.owner==='enemy'&&s.until>now&&!s.unblockable&&Math.hypot(s.x-p.x,s.y-p.y)<range+(s.r||0))
        .sort((a,b)=>Math.hypot(a.x-p.x,a.y-p.y)-Math.hypot(b.x-p.x,b.y-p.y))[0];
      if (shot) {
        sk.icd.windlessZone=now+every(V.windlessZone.intervalMs);
        this.clearShot(shot,id,now);
        this.reward(id).hits.push({id:shot.id,x:shot.x,y:shot.y,damage:0,deflect:true});
      }
    }
    if (own.rearGuard||own.waveShot||own.tauntFlag||own.sawPickup||own.shotConductor||own.eraOfBoomerang||own.sprintSpin) {
      const from=sk.headFrom;
      if (!from) sk.headFrom={x:p.x,y:p.y};
      else {
        const d=Math.hypot(p.x-from.x,p.y-from.y);
        if (d>6) {sk.heading={x:(p.x-from.x)/d,y:(p.y-from.y)/d};sk.headFrom={x:p.x,y:p.y};}
      }
    }
    if (own.clockSaw&&Number.isFinite(p.sw_angle)&&now>=(sk.icd.clockSaw||0)) {
      const v=V.clockSaw,reach=(p.r||25)+(p.sw_r||0)+(p.sw_h||0)/2,dx=-Math.sin(p.sw_angle),dy=-Math.cos(p.sw_angle);
      sk.icd.clockSaw=now+every(v.intervalMs);
      const ctx=ctxFor({x:p.x+dx*reach,y:p.y+dy*reach});
      ctx.dx=dx;ctx.dy=dy;
      this.addZone(ctx,'clockSaw',{look:'clockSaw',shape:'circle',at:'self',r:v.radius,flight:{range:v.range,speed:v.speed},power:v.power,tag:'gear'});
    }
    timed('bladeRing',V.bladeRing.intervalMs,ctx=>this.addZone(ctx,'bladeRing',{...V.bladeRing.zone,look:'bladeRing'}));
    if (own.preyMark&&now>=(sk.icd.preyMark||0)) {
      const t=this.enemies.filter(e=>!(e.spawnUntil>now)&&!(e.invulnUntil>now)&&e.hp>0&&!e.part&&e.preyBy!==id&&near(e,p)<V.preyMark.range+e.r).sort((a,b)=>near(a,p)-near(b,p))[0];
      if (t) {
        sk.icd.preyMark=now+every(V.preyMark.intervalMs);
        for (const e of this.enemies) if (e.preyBy===id) e.preyBy=null;
        t.preyBy=id;
      }
    }
    timed('kingsMarch',V.kingsMarch.intervalMs,()=>{sk.activeUntil=sk.activeUntil||{};sk.activeUntil.kingsMarch=now+V.kingsMarch.durationMs;sk.flags.kingsMarch=V.kingsMarch.durationMs;});
    this.batch11Periodic(p,id,sk,mod,now,{ctxFor,every,timed,aimed,nearest});
    this.batch13Periodic(p,id,sk,mod,now,{ctxFor,timed});
    this.batch14Periodic(p,id,sk,mod,now,{ctxFor,timed});
    this.batch15Periodic(p,id,sk,mod,now,{ctxFor,timed});
    this.batch16Periodic(p,id,sk,mod,now,{timed});
    this.batch17Periodic(p,id,sk,mod,now,{ctxFor,timed});
    this.batch18Periodic(p,id,sk,mod,now,{ctxFor,timed});
    if (mod.own.hammerThrow||mod.own.yoyoEnemy||sk.hammer34||sk.yoyo34||(sk.flying34&&sk.flying34.length)) this.toyPeriodic(p,id,sk,mod,now);
    this.batch19Periodic(p,id,sk,mod,now,{ctxFor,timed});
    this.batch20Periodic(p,id,sk,mod,now,{ctxFor,timed});
    this.batch21Periodic(p,id,sk,mod,now);
    this.batch22Periodic(p,id,sk,mod,now,{timed});
    this.batch25Periodic(p,id,sk,mod,now,{ctxFor});
    this.batch26Periodic(p,id,sk,mod,now);
    this.batch27Periodic(p,id,sk,mod,now,{ctxFor,every});
    this.batch28Periodic(p,id,sk,mod,now,{ctxFor,timed});
    this.batch29Periodic(p,id,sk,mod,now,{ctxFor,timed});
    this.batch30Periodic(p,id,sk,mod,now,{ctxFor,timed,aimed,every,nearest});
    this.batch32Periodic(p,id,sk,mod,now,{ctxFor,timed,every,nearest});
    this.batchAnomalyPeriodic(p,id,sk,mod,now);
  },
  batch11Periodic(p,id,sk,mod,now,{ctxFor,every,timed,aimed,nearest}){
    const own=mod.own,heading=()=>sk.heading||(()=>{const t=nearest(1200);return t?{x:(t.x-p.x)/(near(t,p)||1),y:(t.y-p.y)/(near(t,p)||1)}:{x:0,y:-1};})();
    if (own.igniteSpread) {
      const v=V.igniteSpread;
      let base;
      for (const e of this.enemies) {
        if (!(e.hp>0)||e.igniteBy!==id||!(e.burnUntil>now)||now<e.igniteSpreadAt) continue;
        e.igniteSpreadAt=now+v.intervalMs;
        const t=this.enemies.filter(o=>!(o.spawnUntil>now)&&!(o.invulnUntil>now)&&o!==e&&o.hp>0&&!o.part&&!(o.burnUntil>now)&&near(o,e)<v.range+o.r).sort((a,b)=>near(a,e)-near(b,e))[0];
        if (t) {
          base??=this.skillBase(p,mod,sk,now);
          this.burn(t,id,Math.max(1,Math.round(base*v.power)),now,v.durationMs,false,0,true);
          this.zones.push({id:`z-${++this.sequence}`,owner:id,skill:'igniteSpread',look:'igniteSpread',
            shape:'line',x:e.x,y:e.y,angle:Math.atan2(t.y-e.y,t.x-e.x),len:near(t,e),w:12,
            born:now,armAt:now,until:now+230,power:0,ticksLeft:0,fx:true});
          if(p.tutorial&&!p.tutorialFinished&&!p.tutorialSpread&&(p.tutorialPhase==='ignite'||p.tutorialPhase==='igniteSpread')){
            p.tutorialSpread={x:t.x,y:t.y};
          }
        }
      }
    }
    aimed('bladeFall',V.bladeFall.intervalMs,V.bladeFall.range,ctx=>this.addZone(ctx,'bladeFall',{look:'bladeFall',shape:'circle',at:'self',r:V.bladeFall.radius,delay:V.bladeFall.delayMs,power:V.bladeFall.power,warn:true,tag:'blade'}));
    timed('bombMania',V.bombMania.intervalMs,ctx=>this.demoBlast(this.addZone(ctx,'bombMania',{look:'bombMania',shape:'circle',at:'self',r:V.bombMania.radius,delay:V.bombMania.delayMs,power:V.bombMania.power,warn:true,tag:'bomb'}),ctx.now));
    timed('gravityFlip',V.gravityFlip.intervalMs,ctx=>{
      const v=V.gravityFlip;
      this.addZone(ctx,'gravityFlip',{look:'gravityPull',shape:'circle',at:'self',r:v.radius,every:50,ticks:Math.round(v.delayMs/50),power:0,pull:v.pull,last:v.delayMs,tag:'pull'});
      this.addZone(ctx,'gravityFlip',{look:'gravityFlip',shape:'circle',at:'self',r:v.radius,delay:v.delayMs,power:v.power,push:v.push,tag:'flip'},{pushOut:true});
    });
    timed('meteorFall',V.meteorFall.intervalMs,ctx=>{
      const v=V.meteorFall,list=this.enemies.filter(e=>e.hp>0&&!e.part&&near(e,p)<v.range);
      if (!list.length) {sk.icd.meteorFall=now+500;return;}
      let best=[];
      for (const e of list) {const group=list.filter(o=>near(o,e)<v.cluster);if (group.length>best.length) best=group;}
      const at={x:best.reduce((a,e)=>a+e.x,0)/best.length,y:best.reduce((a,e)=>a+e.y,0)/best.length};
      this.demoBlast(this.addZone(ctxFor(at),'meteorFall',{look:'meteor',shape:'circle',at:'self',r:v.radius,delay:v.delayMs,power:v.power,status:{burn:[v.burn,v.burnMs]},warn:true,tag:'meteor'}),now);
    });
    timed('waveShot',V.waveShot.intervalMs,ctx=>{
      const v=V.waveShot,h=heading();
      ctx.dx=h.x;ctx.dy=h.y;
      this.addTravelingLine(ctx,'waveShot',{look:'waveShot',length:v.length,width:v.width,speed:v.speed,power:v.power,tag:'wave'});
    });
    timed('tauntFlag',V.tauntFlag.intervalMs,()=>{
      const v=V.tauntFlag,h=heading(),hp=Math.round(H(p)*3);
      for (const d of this.decoys) if (d.owner===id&&d.flag) d.until=now;
      this.decoys.push({id:`d-${++this.sequence}`,owner:id,flag:true,x:p.x+h.x*v.reach,y:p.y+h.y*v.reach,r:v.radius,hp,hpmax:hp,until:now+v.durationMs});
    });
    timed('mirrorWorld',V.mirrorWorld.intervalMs,()=>{
      const v=V.mirrorWorld,decoy={id:`d-${++this.sequence}`,owner:id,mirror:true,x:p.x,y:p.y,r:0,hp:1,hpmax:1,until:now+v.durationMs};
      this.decoys.push(decoy);
      sk.mirror={until:now+v.durationMs,x:p.x,y:p.y,decoy};
    });
    const m=sk.mirror;
    if (m) {
      if (now>=m.until) sk.mirror=null;
      else {
        const h=heading(),v=V.mirrorWorld;
        m.x+=(p.x-h.x*v.offset-m.x)*.2;m.y+=(p.y-h.y*v.offset-m.y)*.2;
        m.decoy.x=m.x;m.decoy.y=m.y;
      }
    }
    if (own.timeStop) {
      const reach=SWORD_LEN*V.timeStop.radiusScale+(p.r||25);
      timed('timeStop',V.timeStop.intervalMs,()=>{
        sk.stopUntil=now+V.timeStop.durationMs;
        this.reward(id).hits.push({id:`ts-${++this.sequence}`,x:p.x,y:p.y,damage:0,burst:'timeStop',r:reach});
      });
      if (now<(sk.stopUntil||0)) {
        for (const e of this.enemies) if (e.hp>0&&near(e,p)<reach+e.r) {e.frozenUntil=now+200;this.markDom(e,id,e.frozenUntil,mod);}
        for (const s of this.projectiles) if (s.owner==='enemy'&&Math.hypot(s.x-p.x,s.y-p.y)<reach+(s.r||0)) s.frozenUntil=now+200;
      }
    }
    if (own.portal) {
      timed('portal',V.portal.intervalMs,()=>{
        const v=V.portal,a=this.random()*Math.PI*2,lim=rules.worldLimit(this.mode)-70,clamp=n=>Math.max(-lim,Math.min(lim,n));
        const A={x:clamp(p.x+Math.cos(a)*v.gap),y:clamp(p.y+Math.sin(a)*v.gap)},B={x:clamp(p.x-Math.cos(a)*v.gap),y:clamp(p.y-Math.sin(a)*v.gap)};
        for (const at of [A,B]) this.zones.push({id:`z-${++this.sequence}`,owner:id,skill:'portal',look:'portalGate',tag:'gate',shape:'circle',x:at.x,y:at.y,r:v.radius,born:now,armAt:now,nextAt:now,ticksLeft:0,until:now+v.durationMs,power:0,portal:true,hitIds:new Set()});
        sk.portals={a:A,b:B,until:now+v.durationMs,readyAt:0,out:true};
      });
      const g=sk.portals;
      if (g&&now<g.until) {
        const v=V.portal,reach=v.radius+(p.r||25),inA=near(p,g.a)<reach,inB=near(p,g.b)<reach;
        if ((inA||inB)&&g.out&&now>=g.readyAt) {
          const to=inA?g.b:g.a,set=new Set();
          g.out=false;g.readyAt=now+v.useMs;
          this.playerCorrections.push({id,dx:to.x-p.x,dy:to.y-p.y,dvx:0,dvy:0});
          for (const at of [g.a,g.b]) this.boom(id,'portal',at,v.blastRadius,v.power,now,{look:'portal',hitIds:set,once:true});
        }
        if (!inA&&!inB) g.out=true;
      }
    }
    if (own.duelArena) {
      const v=V.duelArena,seen=sk.duelSeen||(sk.duelSeen=new Set());
      for (const e of this.enemies) {
        if (!(e.hp>0)||e.part||(e.tier!=='boss'&&e.tier!=='elite')||seen.has(e.id)||near(e,p)>=v.sightRange+e.r) continue;
        seen.add(e.id);
        this.zones.push({id:`z-${++this.sequence}`,owner:id,skill:'sanctuary',look:'sanctuary',tag:'duel',shape:'circle',x:e.x,y:e.y,r:SWORD_LEN*v.radiusScale,born:now,armAt:now,until:now+600000,sanctum:{heal:0,dr:v.damageCut},duel:e.id,power:0,ticksLeft:0,hitIds:new Set()});
      }
      for (const z of this.zones) if (z.duel&&z.owner===id&&now<z.until&&!this.byId(z.duel)) z.until=now;
    }
    if (own.soulBond) {
      const v=V.soulBond;
      if (now>=(sk.icd.soulBond||0)) {
        const t=nearest(v.range);
        if (t) {sk.icd.soulBond=now+every(v.intervalMs);sk.soul={id:t.id,until:now+every(v.intervalMs)+400};}
      }
    }
  },
  // Augments and heal-over-time that ride on the server-owned spells.
  spellHooks(player,spellId,now){
    const id=String(player._id),mod=modifiers(player.augments),own=mod.own,state=this.combatState(id,player.lv||1),sk=this.sk(state),h=H(player);
    const ctx={player,id,state,sk,mod,now,dx:0,dy:-1,pos:{x:player.x,y:player.y},origin:{x:player.x,y:player.y},burst:{},base:this.skillBase(player,mod,sk,now)};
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
      if (own.healVitalGrowth) {sk.healGrowthStacks=Math.min(8,(sk.healGrowthStacks||0)+1);player.healVitalGrowthStacks=sk.healGrowthStacks;}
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
        this.addZone(ctx,'heal',{look:'ringBurst',shape:'circle',at:'self',r:v.radius,ticks:5,every:1000,last:v.durationMs,power:0,status:{slow:[v.slow,1200]},tag:'healGarden'});
      }
      if (own.healInstantBurst) {
        const burstAmt=Math.round(h*V.healInstantBurst.instantHeal*(mod.healScale||1));
        if (burstAmt>0) player.hp=Math.min(h,(player.hp||0)+burstAmt);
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
        const v=V.exhaustWideWave,r=Math.round((def('exhaust').radius||260)*v.radiusScale);
        this.addZone(ctx,'exhaust',{look:'ringBurst',shape:'circle',at:'self',r,power:v.power,push:v.push,tag:'exhaustWave'});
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
    this.onChronoCast(player,id,sk,mod,now);
  },
  // 몸통 박치기: a body touch during a dash or blink shoves the enemy and cancels the contact hit.
  bodyBash(players,event,now){
    const player=players.find(p=>String(p._id)===event.id),state=this.attackState.get(event.id),sk=state&&state.sk;
    if (!player||!sk) return false;
    const mod=modifiers(player.augments);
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
  // 전장의 지배자: shove on every level-up and run the cooldowns faster for a while.
  levelAugments(p,id,sk,mod,now){
    if (mod.own.giantEvolution&&p.giantEvoBase==null) p.giantEvoBase=p.lv||1;
    const lv=p.lv||1,seen=sk.lvSeen;
    sk.lvSeen=lv;
    if (!(lv>seen)) return;
    const own=mod.own;
    if (own.levelReset) this.shaveCooldowns({sk,player:p,state:this.combatState(id,lv)},1e7);
    if (own.levelShock) {
      const v=V.levelShock;
      this.zones.push({id:`z-${++this.sequence}`,owner:id,skill:'levelShock',look:'levelShock',tag:'pillar',shape:'circle',x:p.x,y:p.y,r:v.radius,born:now,armAt:now,nextAt:now,every:v.tickMs,ticksLeft:Math.round(v.durationMs/v.tickMs),until:now+v.durationMs,
        power:0,base:0,push:v.push,pushOut:true,status:{stun:v.stunMs},once:true,hitIds:new Set(),aug:true});
    }
    if (!own.warLord) return;
    const v=V.warLord;
    for (const e of this.enemies) {
      if (!(e.hp>0)||e.fixed||near(e,p)>=v.radius+e.r) continue;
      const d=near(e,p)||1,k=v.push*(e.tier==='boss'?.35:1)/Math.max(.5,e.mass||1);
      e.pushVx=(e.pushVx||0)+(e.x-p.x)/d*k;e.pushVy=(e.pushVy||0)+(e.y-p.y)/d*k;
      e.staggerUntil=Math.max(e.staggerUntil||0,now+300);
    }
    sk.cdRushUntil=now+v.durationMs;sk.flags.warLord=v.durationMs;
    this.reward(id).hits.push({id:`lv-${++this.sequence}`,x:p.x,y:p.y,damage:0,shockwave:true});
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
  // 반동 회전: shoving an enemy flips the blade's turning direction.
  recoilSpin(state,now){
    const sk=this.sk(state);
    if (this.icd(sk,'recoilSpin',V.recoilSpin.intervalMs,now)) sk.flags.recoil=V.recoilSpin.durationMs;
  },
  // 진공 회전: enemies inside the blade's orbit slide toward the blade and take extra sword damage meanwhile.
  vacuumPull(player,state,now){
    const id=String(player._id),v=V.vacuumSpin,dom=this.domScale(id),dt=Math.min(.1,Math.max(0,(now-(state.vacuumAt||now))/1000));
    state.vacuumAt=now;
    const pr=player.r||25,orbit=pr+(player.sw_r||0),outer=orbit+(player.sw_h||0)/2,a=Number.isFinite(player.sw_angle)?player.sw_angle:0;
    const tx=player.x-Math.sin(a)*orbit,ty=player.y-Math.cos(a)*orbit;
    for (const e of this.enemies) {
      if (!(e.hp>0)||e.spawnReadyAt>now||e.fixed||e.type==='segment'||near(e,player)>outer+(e.r||0)) continue;
      const gap=Math.hypot(tx-e.x,ty-e.y),step=Math.min(gap,v.pullSpeed*dom*dt*(e.tier==='boss'?.35:1));
      if (gap>1&&step>0) {e.x+=(tx-e.x)/gap*step;e.y+=(ty-e.y)/gap*step;}
      e.vacuumBy=id;e.vacuumUntil=now+300;this.markDom(e,id,e.vacuumUntil);
    }
  },
  // 연속 치명: two crits inside the window start a short damage buff.
  critStreak(id,now){
    const state=this.attackState.get(id);if (!state) return;
    const sk=this.sk(state),v=V.critStreak;
    if (sk.critAt&&sk.critAt[sk.critAt.length-1]===now) return;
    sk.critAt=(sk.critAt||[]).filter(t=>now-t<=v.windowMs);sk.critAt.push(now);
    if (sk.critAt.length>=v.hits&&this.icd(sk,'critStreak',v.durationMs,now)) {
      sk.critAt=[];
      sk.buffs.push({dmg:v.damage,steal:0,until:now+v.durationMs});
      sk.buffs=sk.buffs.filter(b=>b.until>now);
    }
  },
  // 콤보 마스터: sword, skill and spell all hit one enemy inside the window.
  comboMark(e,credit,attacker,mod,info,now){
    const flags=info.flags||{},kinds=[];
    if (info.sword) kinds.push('sword');
    // Sword swings driven by a skill (역회전, 돌진, 거대화, 쌍검, 찌르기) count as the skill hit.
    if (info.thrust||info.skillSword||QWER.has(flags.skill)) kinds.push('skill');
    if (SPELL_IDS.has(flags.skill)) kinds.push('spell');
    if (!kinds.length) return;
    const v=V.comboMaster,seen=e.combo||(e.combo={}),mine=seen[credit]||(seen[credit]={});
    for (const k of kinds) mine[k]=now;
    if (!['sword','skill','spell'].every(k=>now-(mine[k]??-Infinity)<=v.windowMs)) return;
    const state=this.attackState.get(credit);if (!state||!attacker) return;
    const sk=this.sk(state);
    if (!this.icd(sk,'comboMaster',v.intervalMs,now)) return;
    seen[credit]={};
    this.zones.push({id:`z-${++this.sequence}`,owner:credit,skill:'comboMaster',look:'comboMaster',shape:'circle',x:e.x,y:e.y,r:v.radius,born:now,armAt:now,nextAt:now,ticksLeft:1,until:now+300,power:v.power,
      base:this.skillBase(attacker,mod,sk,now),hitIds:new Set(),aug:true});
  },
  // Enemy hits aimed at a decoy wear it down instead of reaching a player.
  decoyDamage(damage,now){
    const out=[];
    for (const ev of damage) {
      const m=/^decoy-(.+)$/.exec(String(ev.id));
      if (!m) {out.push(ev);continue;}
      const d=this.decoys.find(x=>x.id===m[1]);
      if (!d||d.hp<=0) continue;
      const owner=this.lastPlayers.find(p=>String(p._id)===d.owner),mod=owner?modifiers(owner.augments):null;
      const dmgAmt=mod&&mod.own.decoyIronStuffing?Math.round((ev.amount||0)*(1-V.decoyIronStuffing.decoyGuard)):(ev.amount||0);
      d.hp=Math.max(0,d.hp-dmgAmt);
      if (d.hp>0&&dmgAmt>0&&owner&&mod&&mod.own.decoyFireworks) {
        d.fwHits=(d.fwHits||0)+1;
        if (d.fwHits>=V.decoyFireworks.hitsToProc&&now>=(d.fwAt||0)) {
          d.fwHits=0;d.fwAt=now+V.decoyFireworks.icdMs;
          const v=V.decoyFireworks,state=this.combatState(d.owner,owner.lv||1),sk=this.sk(state);
          this.zones.push(this.demoBlast({id:`z-${++this.sequence}`,owner:d.owner,skill:'decoy',look:'ringBurst',tag:'decoyFireworks',shape:'circle',x:d.x,y:d.y,r:v.radius,born:now,armAt:now,nextAt:now,ticksLeft:1,until:now+260,power:v.power,base:this.skillBase(owner,mod,sk,now),status:{burn:[v.burnPower,v.burnMs]},hitIds:new Set(),aug:true},now));
        }
      }
      if (d.hp<=0) {
        d.until=now;
        if (owner&&mod&&mod.own.decoyRecycle&&!d.flag&&!d.mirror) {
          const state=this.combatState(d.owner,owner.lv||1),sk=this.sk(state);
          if (this.icd(sk,'decoyRecycle',V.decoyRecycle.icdMs,now)) {
            const hpMax=H(owner),amt=Math.round(hpMax*V.decoyRecycle.healPct*(mod.healScale||1));
            if (amt>0) owner.hp=Math.min(hpMax,(owner.hp||0)+amt);
            sk.refunds.push({id:'decoy',pct:V.decoyRecycle.breakRefund});
          }
        }
        if (owner&&mod.own.trojanHorse&&!d.scarecrow) this.trojanSpawn(d,owner,mod,now);
        if (owner&&mod.own.comboDecoyTurret&&!d.scarecrow&&!d.flag&&!d.mirror) this.batch27DecoyTurret(d,owner,mod,now);
        if (owner&&mod.own.xD04) {
          const state=this.combatState(d.owner,owner.lv||1),sk=this.sk(state);
          this.zones.push(this.demoBlast({id:`z-${++this.sequence}`,owner:d.owner,skill:'decoy',look:'decoyFinalBlast',tag:'fake',shape:'circle',x:d.x,y:d.y,r:V.xD04.radius,born:now,armAt:now,nextAt:now,ticksLeft:1,until:now+300,power:V.xD04.power,base:this.skillBase(owner,mod,sk,now),status:{slow:[V.xD04.slow,V.xD04.slowMs]},hitIds:new Set()},now));
        }
      }
    }
    return out;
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
      if (skill==='reverse') this.addZone(ctx,skill,{look:'echoReverse',shape:'circle',at:'self',r:170,delay:600,last:300,power:V.timeSplitter.echoPower},echoMeta);
      else if (skill==='thrust') this.addZone(ctx,skill,{look:'echoThrust',shape:'line',at:'self',len:Math.round(255*mod.reach),w:44,delay:600,power:V.timeSplitter.echoPower*2.4*mod.pierce},echoMeta);
      else if (skill==='blink') this.addZone(ctx,skill,{look:'echoDash',shape:'cone',at:'self',len:Math.round(220*mod.length),spread:140*Math.PI/180,delay:600,power:V.timeSplitter.echoPower*1.8*mod.momentumDamage},echoMeta);
      else if (skill==='boomerang') this.addZone(ctx,skill,{look:'echoBoomerang',shape:'line',at:'self',len:Math.min(650,Math.round(def(skill).distance*mod.longThrow)),w:Math.round(45*mod.throwSize),delay:600,power:V.timeSplitter.echoPower*def(skill).damageScale},echoMeta);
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
      for (const sid of rules.validSkills(player.loadout)) {
        if (sk.castAt[sid]) sk.castAt[sid]-=dance.refundMs;
        if (sk.charges&&sk.charges[sid]&&sk.charges[sid].next) sk.charges[sid].next-=dance.refundMs;
        if (sid==='slam'&&ctx.state.burstAt&&ctx.state.burstAt.slam) ctx.state.burstAt.slam-=dance.refundMs;
      }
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
  // ----- zones, walls, decoys -----
  wallDamageBonus(player,now,sword){
    const id=String(player._id),state=this.attackState.get(id),sk=state&&state.sk;
    if(!sk)return 0;
    let bonus=sword&&sk.wallPassageUntil>now?V.wallPassage.damage:0;
    for(const w of this.walls)if(w.owner===id&&w.citadel&&!w.launched&&w.until>now){
      const c=w.citadelCenter;
      const dx=Math.abs(player.x-c.x),dy=Math.abs(player.y-c.y),r=w.citadelRadius;
      const apothem=r*Math.cos(Math.PI/6);
      const inside=w.citadelHex?dx<=apothem&&dx/2+dy*Math.sin(Math.PI/3)<=apothem:dx<=r&&dy<=r;
      if(inside){bonus+=V.wallCitadel.damage;break;}
    }
    for(const z of this.zones)if(z.owner===id&&z.tag==='prison'&&z.prisonCitadel&&z.until>now){bonus+=V.wallCitadel.damage;break;}
    return bonus;
  },
  aimZone(z,owner){
    z.aimed=true;
    if (z.followOwner&&owner) {z.x=owner.x;z.y=owner.y;}
    const cand=this.enemies.filter(e=>e.hp>0&&!e.part&&Math.hypot(e.x-z.x,e.y-z.y)<z.autoAim+(e.r||0));
    const t=z.aimStrongest
      ? cand.sort((a,b)=>(b.tier==='boss'?3:b.tier==='elite'?2:1)-(a.tier==='boss'?3:a.tier==='elite'?2:1)||(b.hpmax||b.hp||0)-(a.hpmax||a.hp||0)||Math.hypot(a.x-z.x,a.y-z.y)-Math.hypot(b.x-z.x,b.y-z.y))[0]
      : cand.sort((a,b)=>Math.hypot(a.x-z.x,a.y-z.y)-Math.hypot(b.x-z.x,b.y-z.y))[0];
    if (t) z.angle=Math.atan2(t.y-z.y,t.x-z.x)+(z.aimOff||0);
  },
  stepSkills(players,now,dt){
    const byId=new Map(players.map(p=>[String(p._id),p]));
    for(const p of players){
      const id=String(p._id),state=this.attackState.get(id),mod=modifiers(p.augments);
      if(!state||!mod.own.originEscort)continue;
      const sk=this.sk(state);if(now<(sk.originEscortAt||0))continue;
      const pool=this.enemies.filter(e=>e.hp>0&&!e.part&&!(e.spawnUntil>now)&&!(e.invulnUntil>now)&&near(e,p)<=V.originEscort.range+e.r);
      if(!pool.length)continue;
      const other=pool.filter(e=>e.id!==sk.originEscortLast),targets=other.length?other:pool;
      targets.sort((a,b)=>near(a,p)-near(b,p));const e=targets[0],base=stats(p.lv||1,p.augments,p.difficulty,p.mode==='pvp').damage*mod.damageScale;
      this.damageEnemy(e,Math.max(1,Math.round(base*V.originEscort.power)),id,{critRolled:true,flags:{aug:'originEscort',fromX:p.x+36,fromY:p.y-24,lightning:true}},now);
      sk.originEscortLast=e.id;sk.originEscortAt=now+V.originEscort.intervalMs;
    }
    for (const z of this.zones) {
      if(z.wallNet)continue;
      const owner=byId.get(z.owner);
      if (z.tag==='miniKing') {this.stepMiniKing(z,owner,now,dt);continue;}
      if (z.sweepOwner) {
        if (!owner||owner.hp<=0||now>=z.until) {z.until=now;continue;}
        z.sweepFrom={x:z.x,y:z.y};
        z.x=owner.x;z.y=owner.y;
        this.fireZone(z,owner,now);
        continue;
      }
      if (z.tag==='pinball') {
        if (owner&&owner.hp>0&&z.target.hp>0&&now<z.armAt) {z.x=z.target.x;z.y=z.target.y;}
        if (z.ticksLeft>0&&now>=z.nextAt) this.pinballStrike(z,owner,now);
        continue;
      }
      if (z.tag==='elastic'||z.tag==='dragonBreath') {
        if (!owner) {z.until=now;continue;}
        if (z.follow) {z.x=owner.x;z.y=owner.y;}
        const length=z.len,age=now-z.born;
        if (age>0&&age<=z.every+dt*1000) {
          z.len=length*Math.min(1,age/z.every);
          this.fireZone(z,owner,now);
          z.len=length;
        }
        continue;
      }
      if (z.ufoTarget&&now<z.armAt) {
        if (z.ufoTarget.hp<=0) {z.until=now;continue;}
        z.x=z.ufoTarget.x;z.y=z.ufoTarget.y;
      }
      if (z.needleFlight&&z.travelLeft===undefined) {
        if (now<z.armAt) continue;
        const back=z.returnNeedle?.outboundId===z.id?z.returnNeedle:null;
        if (!owner||(z.followOwner&&owner.hp<=0)) {
          if (back) back.until=now;
          z.until=now;
          continue;
        }
        if (z.followOwner) {z.x=owner.x;z.y=owner.y;z.followOwner=false;}
        if (z.autoAim&&!z.aimed) this.aimZone(z,owner);
        z.look='needleFlight';z.armAt=now;
        z.travelLeft=z.len;z.len=0;z.drift=2300;
        z.dirX=Math.cos(z.angle);z.dirY=Math.sin(z.angle);
        if (back) {
          back.x=z.x+z.dirX*z.travelLeft;
          back.y=z.y+z.dirY*z.travelLeft;
          back.angle=z.angle+Math.PI;
          back.armAt=back.nextAt=now+V.returningNeedles.delayMs;
          back.until=back.armAt+250;
        }
        z.until=now+Math.ceil(z.travelLeft/z.drift*1000);
      }
      if (z.travelLeft!==undefined) {
        if (!owner||(z.actor&&now>=z.actor.until)) {z.until=now;continue;}
        const travel=z.actor?this.miniKingDashDistance(z.actor,owner,z.dirX,z.dirY,z.travelLeft):z.travelLeft;
        if (z.actor&&now<z.armAt) z.len=travel;
        if (now<z.armAt) continue;
        if (z.followOwner) {
          z.x=owner.x;z.y=owner.y;z.followOwner=false;
          if (z.bladeTip) this.windBladeTip(z,owner,z.x,z.y);
        }
        const activeDt=Math.min(dt,(now-z.armAt)/1000);
        const step=Math.min(travel,z.drift*activeDt);
        if (step>0) {
          z.len=step;
          this.fireZone(z,owner,now);
          if (z.needleFlight&&z.skill==='needleRain'&&z.hitIds.size&&!piercingNeedle(z,modifiers(owner.augments))) {z.until=now;continue;}
          z.x+=z.dirX*step;z.y+=z.dirY*step;
          z.len=0;
          z.travelLeft-=step;
          if (z.actor) {z.actor.x=z.x;z.actor.y=z.y;}
        }
        if (step>=travel) z.until=now;
        continue;
      }
      if(z.bounce&&z.bounce.left>=0&&now>=z.armAt)this.bounceZone(z,now,dt);
      if(z.flight&&!z.landed){
        const flight=z.flight,step=Math.min(flight.range-flight.traveled,flight.speed*dt);
        if (!z.mirrored&&flight.pursuit?.hp>0) {
          const dx=flight.pursuit.x-z.x,dy=flight.pursuit.y-z.y,d=Math.hypot(dx,dy);
          if (d>0) {z.dirX=dx/d;z.dirY=dy/d;}
        }
        let travel=step,collided=false,hitE=null;
        for(const e of this.enemies){
          if (!(e.hp>0)||z.skipIds?.has(e.id)) continue;
          if (z.cap&&(z.cap.counts.get(e.id)||0)>=z.cap.max) continue;
          const dx=z.x-e.x,dy=z.y-e.y;
          if(flight.centerStop){
            const catchR=Math.max(e.r||0,(z.r||0)*.4),proj=-(dx*z.dirX+dy*z.dirY);
            const perp2=dx*dx+dy*dy-proj*proj;
            if(perp2>catchR*catchR)continue;
            if(proj>=0&&proj<=travel){travel=proj;collided=true;hitE=e;}
            else if(proj<0&&flight.traveled>0&&-proj<=Math.min(catchR,flight.traveled)&&dx*dx+dy*dy<=catchR*catchR){travel=0;collided=true;hitE=e;break;}
            continue;
          }
          const r=(flight.contactRadius??z.r??0)+(e.r||0),b=dx*z.dirX+dy*z.dirY,c=dx*dx+dy*dy-r*r,disc=b*b-c;
          if(c<=0){travel=0;collided=true;hitE=e;break;}
          if(disc>=0){const t=-b-Math.sqrt(disc);if(t>=0&&t<=travel){travel=t;collided=true;hitE=e;}}
        }
        z.x+=z.dirX*travel;z.y+=z.dirY*travel;flight.traveled+=travel;
        if (!z.mirrored) {
          const mst=this.attackState.get(z.owner);
          if (mst&&mst.sk&&now<(mst.sk.mirrorUntil||0)) this.mirrorFlight(z);
        }
        if(collided&&hitE&&this.batch25SawBounce(z,hitE,owner,now))continue;
        if(collided||flight.traveled>=flight.range){
          z.landed=true;z.landedAt=now;z.nextAt=now;z.until=now+(flight.landMs??z.landMs??1200);
          if (z.tag==='bank'||(z.tag==='shard'&&(z.skill==='boomerangSplit'||z.skill==='giantShatter'))) {
            if (!hitE) {z.until=now;continue;}
            z.target=hitE;
          }
          if(z.skill==='satelliteThrow')z.impactAt=now;
          if(z.skill==='bombCourier'){
            if (!collided) {z.until=now;continue;}
            z.impactAt=now;
          }
          if(z.skill==='cannonCorpse'){
            if (collided&&hitE&&owner) {
              const v=V.cannonCorpse;
              this.damageEnemy(hitE,Math.max(1,Math.round(z.base*z.power)),z.owner,{
                nx:z.dirX,ny:z.dirY,flags:{aug:'cannonCorpse',fromX:z.x,fromY:z.y},
              },now);
              this.boom(z.owner,'cannonCorpse',z,v.radius,v.blastPower,now,{base:z.base,look:'cannonCorpse',tag:'corpseShell'});
            }
            z.until=now;
            continue;
          }
        }
        else continue;
      }
      if (z.follow&&owner) {z.x=owner.x;z.y=owner.y;}
      if (z.skill==='heavenSmite'&&z.target?.hp>0&&z.ticksLeft>0) {
        z.x=z.target.x;z.y=z.target.y;
      }
      if (z.drift) {z.x+=z.dirX*z.drift*dt;z.y+=z.dirY*z.drift*dt;}
      if (owner&&(z.r>0||(z.shape==='line'&&z.w>0))&&isSummonZone(z)) {
        const zMod=modifiers(owner.augments),zSt=this.attackState.get(z.owner),zSk=zSt&&zSt.sk;
        if (zMod.synergy&&zMod.synergy.summoner>=4) {
          const size=this.summonSizeMult(zMod,zSk,now);
          if (z.r>0) {
            if (z.baseR===undefined) z.baseR=z.r;
            z.r=Math.round(z.baseR*size);
          } else {
            if (z.baseW===undefined) {z.baseW=z.w;z.baseLen=z.len;}
            z.w=Math.round(z.baseW*size);
            if (z.baseLen>0) z.len=Math.round(z.baseLen*size);
          }
        }
      }
      if (!(z.ticksLeft>0)||now<z.nextAt||(z.lightCd&&now>=z.until)) continue;
      if (z.autoAim&&!z.aimed) this.aimZone(z,owner); else if (z.followOwner&&owner) {z.x=owner.x;z.y=owner.y;if (z.bladeTip) this.windBladeTip(z,owner,owner.x,owner.y);}
      let stepEvery=z.every||0;
      if (stepEvery>0&&owner&&isSummonZone(z)) {
        const zMod=modifiers(owner.augments),zSt=this.attackState.get(z.owner),zSk=zSt&&zSt.sk;
        const spd=this.summonSpeedMult(zMod,zSk,now);
        if (spd>1) stepEvery=Math.max(40,Math.round(stepEvery/spd));
      }
      z.ticksLeft--;z.nextAt+=stepEvery;
      if(z.look==='allyStake'||z.look==='shadowSoul'||z.look==='eraOfTurret')z.impactAt=now;
      if(z.ticksLeft===1&&z.flight?.landMs!=null)z.nextAt=z.until;
      this.fireZone(z,owner,now);
    }
    const expired=z=>now>=z.until&&!(z.landed&&z.flight?.landMs!=null&&z.ticksLeft>0);
    for(const z of [...this.zones])if(z.skill==='sawThrow'&&z.tag==='saw'&&(z.landed||!z.flight)&&expired(z)){
      const owner=byId.get(z.owner);
      if(owner&&modifiers(owner.augments).own.xQ10)this.zones.push(this.demoBlast({...z,id:`z-${++this.sequence}`,look:'sawKingBurst',tag:'sawKing',flight:null,pull:0,r:V.xQ10.radius,power:V.xQ10.power,ticksLeft:1,nextAt:now,armAt:now,born:now,until:now+250,status:null,hitIds:new Set()},now));
      if(owner)this.batch25SawEnd(z,owner,now);
      if(owner&&modifiers(owner.augments).own.sawChainBurst)this.batch33SawBurst(z,owner,now);
    }
    for(const z of [...this.zones])if(z.tag==='prison'&&expired(z)){
      if(z.prisonLaunch&&!z.prisonLaunched){
        z.prisonLaunched=true;
        this.boom(z.owner,'swordWall',{x:z.x,y:z.y},Math.round((z.r||140)*1.45),V.wallLaunch.power,now,{look:'wallPrisonBurst',push:V.wallLaunch.push,pushOut:true,tag:'wallLaunch'});
      }
      if(z.prisonBank&&z.prisonBank.length&&!z.bankFired){
        z.bankFired=true;
        const v=V.wallBank,n=z.prisonBank.length;
        for(let i=0;i<n;i++){
          const angle=i*Math.PI*2/n;
          this.zones.push({id:`z-${++this.sequence}`,owner:z.owner,skill:'swordWall',look:'outline',tag:'bank',shape:'circle',x:z.x,y:z.y,r:v.radius,born:now,armAt:now,nextAt:now,ticksLeft:1,until:now+v.flightMs+1500,
            power:v.power,base:z.base,dirX:Math.cos(angle),dirY:Math.sin(angle),flight:{range:v.speed*v.flightMs/1000,speed:v.speed,traveled:0},hitIds:new Set(),aug:true});
        }
      }
    }
    this.batch22Expire(byId,now);
    this.zones=this.zones.filter(z=>!expired(z));
    // Walls cut and knock back whatever touches them, hold non-boss enemies
    // out and eat enemy shots.
    for (const w of this.walls) {
      if (now<w.until&&!w.launched) {
        const wOwner=byId.get(w.owner),wMod=wOwner&&modifiers(wOwner.augments);
        if (wMod&&wMod.own.wallBladeVolley) {
          if (!w.volleyAt) w.volleyAt=now+V.wallBladeVolley.everyMs;
          if (now>=w.volleyAt) {
            w.volleyAt=now+V.wallBladeVolley.everyMs;
            const shared=new Set(),n=V.wallBladeVolley.count,ang=Math.atan2(w.ny,w.nx);
            for (let i=0;i<n;i++) {
              const off=((i+0.5)/n-0.5)*w.len,sx=w.cx+Math.cos(w.angle)*off,sy=w.cy+Math.sin(w.angle)*off;
              this.zones.push({id:`z-${++this.sequence}`,owner:w.owner,skill:'swordWall',look:'thrust',tag:'wallVolley',shape:'line',x:sx,y:sy,angle:ang,len:V.wallBladeVolley.len,w:V.wallBladeVolley.width,born:now,armAt:now,nextAt:now,ticksLeft:1,until:now+220,power:V.wallBladeVolley.power,base:w.base,hitIds:shared,aug:true});
            }
          }
        }
      }
      if (now>=w.until&&w.bank&&w.bank.length&&!w.bankFired) {
        w.bankFired=true;
        const v=V.wallBank,n=w.bank.length;
        for (let i=0;i<n;i++) {
          const side=(i-(n-1)/2)*24;
          this.zones.push({id:`z-${++this.sequence}`,owner:w.owner,skill:'swordWall',look:'outline',tag:'bank',shape:'circle',x:w.cx-w.ny*side*-1,y:w.cy+w.nx*side*-1,r:v.radius,born:now,armAt:now,nextAt:now,ticksLeft:1,until:now+v.flightMs+1500,
            power:v.power,base:w.base,dirX:w.nx,dirY:w.ny,flight:{range:v.speed*v.flightMs/1000,speed:v.speed,traveled:0},hitIds:new Set(),aug:true});
        }
      }
      if (w.chase&&!w.launched&&now<w.until) {
        const mdx=w.moveDx??w.nx,mdy=w.moveDy??w.ny;
        w.ox+=mdx*w.chase*dt;w.oy+=mdy*w.chase*dt;
        if (w.groupCenter&&w.centerLeader) {w.groupCenter.x+=mdx*w.chase*dt;w.groupCenter.y+=mdy*w.chase*dt;}
      }
      if (now>=w.until) {
        if(!w.launch||w.launched)continue;
        w.launched=true;w.until=now+V.wallLaunch.durationMs;w.launchHits=new Set();
        w.cx=w.ox+w.nx*w.off;w.cy=w.oy+w.ny*w.off;w.len=w.fullLen;
      }
      if(w.launched){
        w.emergeMs=0;
        const step=V.wallLaunch.speed*dt;w.cx+=w.nx*step;w.cy+=w.ny*step;
        w.x=w.cx-Math.cos(w.angle)*w.len/2;w.y=w.cy-Math.sin(w.angle)*w.len/2;
        const h={kind:'line',x:w.x-w.nx*step/2,y:w.y-w.ny*step/2,angle:w.angle,length:w.len,width:w.w+step};
        for(const e of this.enemies){
          if(!(e.hp>0)||w.launchHits.has(e.id)||!hazardTouches(h,e.x,e.y,e.r,0))continue;
          w.launchHits.add(e.id);
          this.damageEnemy(e,Math.max(1,Math.round(w.base*V.wallLaunch.power)),w.owner,{impactX:w.nx,impactY:w.ny,flags:{skill:'swordWall',fromX:w.cx,fromY:w.cy}},now);
          if (w.burn&&e.hp>0) this.applyStatus(e,{burn:[V.xW08.burn,V.xW08.burnMs],inclusiveBurnEnd:true},now,w.owner,w.base);
          if (w.chill&&e.hp>0) this.applyStatus(e,{slow:[V.wallChill.slow,V.wallChill.slowMs]},now,w.owner,w.base);
          if(e.hp>0&&!e.fixed){
            e.bang=null;e.bangSkip=now+400;
            const mass=Math.max(.5,e.mass||1);
            e.pushVx=(e.pushVx||0)+w.nx*V.wallLaunch.push/mass;e.pushVy=(e.pushVy||0)+w.ny*V.wallLaunch.push/mass;
            e.staggerUntil=Math.max(e.staggerUntil||0,now+300);
            if (w.impact&&!e.wallPush) e.wallPush={owner:w.owner,until:now+V.wallImpact.windowMs,base:w.base,used:false};
          }
        }
        continue;
      }
      if (w.emergeMs>0) {
        const age=Math.max(0,now-(w.born??now));
        const u=Math.min(1,age/w.emergeMs),ease=1-(1-u)*(1-u);
        const curOff=(w.off||0)*ease,curLen=(w.fullLen||w.len)*(.35+.65*ease);
        w.len=curLen;w.cx=w.ox+w.nx*curOff;w.cy=w.oy+w.ny*curOff;
        w.x=w.cx-Math.cos(w.angle)*curLen/2;w.y=w.cy-Math.sin(w.angle)*curLen/2;
      }
      const emerging=w.emergeMs>0&&now-(w.born??now)<w.emergeMs;
      const h={kind:'line',x:w.x,y:w.y,angle:w.angle,length:w.len,width:w.w};
      for (const e of this.enemies) {
        if (!(e.hp>0)||e.spawnReadyAt>now||!hazardTouches(h,e.x,e.y,e.r,0)) continue;
        const side=emerging?1:(Math.sign((e.x-w.cx)*w.nx+(e.y-w.cy)*w.ny)||1);
        if (e.bang&&!e.bang.hit&&e.bang.by&&Math.hypot(e.pushVx||0,e.pushVy||0)>=V.wallBang.minSpeed) {
          const pusher=this.playerInfo.get(e.bang.by),pm=pusher&&modifiers(pusher.augments);
          if (pm&&pm.own.wallBang) this.wallBangHit(e,e.bang.by,pusher,pm,now);
        }
        if (w.power>0) {
          // A boss walks through the wall, so it is hurt at most once per WALL_BOSS_HIT_MS per owner.
          const bossWait=e.tier==='boss'&&now<((e.wallBossHitAt&&e.wallBossHitAt[w.owner])||0);
          if (!bossWait) {
            if (e.tier==='boss') {e.wallBossHitAt=e.wallBossHitAt||{};e.wallBossHitAt[w.owner]=now+WALL_BOSS_HIT_MS;}
            this.damageEnemy(e,Math.max(1,Math.round(w.base*w.power)),w.owner,{flags:{skill:'swordWall',fromX:w.cx,fromY:w.cy}},now);
            if (w.burn&&e.hp>0) this.applyStatus(e,{burn:[V.xW08.burn,V.xW08.burnMs],inclusiveBurnEnd:true},now,w.owner,w.base);
          }
          if (w.chill&&e.hp>0) this.applyStatus(e,{slow:[V.wallChill.slow,V.wallChill.slowMs]},now,w.owner,w.base);
          if (e.tier==='boss'&&e.hp>0) this.applyStatus(e,{slow:[WALL_BOSS_SLOW,WALL_BOSS_SLOW_MS]},now,w.owner,w.base);
          if (e.hp>0&&!e.fixed&&w.push) {
            const mass=Math.max(.5,e.mass||1),k=w.push*this.domScale(w.owner)*(e.tier==='boss'?.35:1)/mass;
            e.pushVx=w.nx*side*k;e.pushVy=w.ny*side*k;e.staggerUntil=Math.max(e.staggerUntil||0,now+300);this.markDom(e,w.owner,e.staggerUntil);e.bang=null;e.bangSkip=now+400;
            if (w.pin&&!(e.pinGroups&&e.pinGroups.has(w.group))) e.pinKnock={by:w.owner,until:now+V.wallPinStun.windowMs,base:w.base,group:w.group};
            if (w.impact&&!e.wallPush) e.wallPush={owner:w.owner,until:now+V.wallImpact.windowMs,base:w.base,used:false};
          }
        }
        if(e.hp>0&&w.intercept&&!w.intercepted?.has(e.id)){
          w.intercepted=w.intercepted||new Set();w.intercepted.add(e.id);
          this.cancelDash(e,now);
          const dx=Math.cos(w.angle),dy=Math.sin(w.angle);
          const along=Math.max(0,Math.min(w.len,(e.x-w.x)*dx+(e.y-w.y)*dy));
          this.addRenderZone('wallIntercept','bossInterceptContact',{x:w.x+dx*along,y:w.y+dy*along},now,250,
            {owner:w.owner,look:'bossInterceptContact',armAt:now,r:Math.min(38,e.r)});
          e.stunUntil=Math.max(e.stunUntil||0,now+Math.round(V.wallIntercept.stunMs*this.domScale(w.owner)));this.markDom(e,w.owner,e.stunUntil);
        }
        if (wmod&&wmod.own.wallMirrorReflect) e.wallVulnUntil=Math.max(e.wallVulnUntil||0,now+V.wallMirrorReflect.vulnMs);
        if (e.tier==='boss'||!(e.hp>0)) continue;
        e.x+=w.nx*side*(e.r+w.w/2)*.25;e.y+=w.ny*side*(e.r+w.w/2)*.25;
        if (!w.push) {e.pushVx=(e.pushVx||0)*.2;e.pushVy=(e.pushVy||0)*.2;}
      }
      // 반짝이는 파편 and 반사 work on the wall too.
      const owner=byId.get(w.owner),wmod=owner?modifiers(owner.augments):null;
      const wstate=owner?this.attackState.get(w.owner):null,wbase=wmod&&wstate&&wstate.sk?this.skillBase(owner,wmod,wstate.sk,now):0;
      for (const s of this.projectiles) {
        if (s.owner!=='enemy'||s.until<=now||!hazardTouches(h,s.x,s.y,s.r||8,0)) continue;
        if (!wbase) {s.until=0;continue;}
        if (w.bank&&w.bank.length<V.wallBank.max) {w.bank.push(1);s.until=0;continue;}
        if (wmod.own.wallMirrorReflect) {
          s.owner='player';s.sourceId=w.owner;s.vx=-s.vx*V.wallMirrorReflect.speedScale;s.vy=-s.vy*V.wallMirrorReflect.speedScale;
          s.damage=Math.max(1,Math.round(wbase*V.wallMirrorReflect.reflectPower));s.until=now+V.wallMirrorReflect.flightMs;continue;
        }
        if (wmod.own.shards) this.shatterShot(s,w.owner,wbase,now);
        const side=Math.sign((s.x-w.cx)*w.nx+(s.y-w.cy)*w.ny)||1;
        this.swatShot(s,w.owner,owner,wmod,wbase,now,{x:w.nx*side,y:w.ny*side});
      }
    }
    this.walls=this.walls.filter(w=>now<w.until);
    this.pushTick(now);
    this.emberTick(now);
    this.pyroTick(now,dt);
    this.batch16Tick(players,now,dt);
    this.batch17Tick(players,now,dt);
    this.batch18Tick(players,now,dt);
    this.batch19Tick(players,now,dt);
    this.batch20Tick(players,now,dt);
    this.batch21Tick(players,now);
    this.batch22Tick(players,now,dt);
    this.batch26Tick(now);
    this.batch27Tick(now);
    this.batch28Tick(players,now,dt);
    this.batch30Tick(players,now,dt);
    this.batch31Tick(now);
    this.batch32Tick(players,now,dt);
    this.batch33Tick(players,now);
    this.echoTick(now);
    for (const e of this.enemies) {
      const wp=e.wallPush;
      if (!wp) continue;
      if (now>=wp.until||!(e.hp>0)) {e.wallPush=null;continue;}
      if (wp.used||Math.hypot(e.pushVx||0,e.pushVy||0)<60) continue;
      const other=this.enemies.find(x=>x!==e&&x.hp>0&&(!e.parentId||x.parentId!==e.parentId)&&x.id!==e.parentId&&x.parentId!==e.id&&near(x,e)<(x.r||20)+(e.r||20)+4);
      if (!other) continue;
      wp.used=true;
      for (const t of [e,other]) this.damageEnemy(t,Math.max(1,Math.round(wp.base*(wp.power||V.wallImpact.power))),wp.owner,{flags:{aug:wp.aug||'wallImpact',fromX:e.x,fromY:e.y}},now);
      if (!wp.aug) {
        const ratio=e.r/Math.max(1,e.r+other.r);
        const at={x:e.x+(other.x-e.x)*ratio,y:e.y+(other.y-e.y)*ratio};
        this.addRenderZone('wallImpact','wallImpact',at,now,220,{owner:wp.owner,look:'wallImpact',r:22});
      }
    }
    const netGroups=new Map();
    for(const w of this.walls){
      if(!w.net||w.launched)continue;
      if(!netGroups.has(w.owner))netGroups.set(w.owner,new Map());
      const groups=netGroups.get(w.owner);
      const pt=w.groupCenter||w.citadelCenter||{x:w.cx,y:w.cy};
      if(!groups.has(w.group))groups.set(w.group,{id:w.id,cx:pt.x,cy:pt.y,until:w.until,base:w.base});
    }
    const nets=[];
    for(const [owner,groups] of netGroups){
      if(groups.size<2)continue;
      const [a,b]=groups.values(),v=V.wallNet;
      const dx=b.cx-a.cx,dy=b.cy-a.cy,len=Math.hypot(dx,dy);
      if(len<1)continue;
      const old=this.zones.find(z=>z.wallNet&&z.owner===owner&&z.firstWall===a.id&&z.secondWall===b.id);
      const net=old||{id:`z-${++this.sequence}`,owner,skill:'swordWallNet',look:'wallNet',shape:'line',born:now,armAt:now,
        firstWall:a.id,secondWall:b.id,nextAt:now,every:v.everyMs,power:v.power,base:b.base,status:{slow:[v.slow,v.everyMs]},hitIds:new Set(),wallNet:true};
      Object.assign(net,{x:a.cx,y:a.cy,angle:Math.atan2(dy,dx),len,w:v.width,until:Math.min(a.until,b.until)});
      if(now>=net.nextAt){net.nextAt=now+v.everyMs;this.fireZone(net,byId.get(owner),now);}
      nets.push(net);
    }
    this.zones=this.zones.filter(z=>!z.wallNet).concat(nets);
    for(const p of players){
      if(!modifiers(p.augments).own.wallPassage)continue;
      const id=String(p._id),sk=this.attackState.get(id)?.sk;
      if(!sk)continue;
      const prior=sk.wallPlayerPos,current={x:p.x,y:p.y};
      const crossed=prior&&this.walls.find(w=>w.owner===id&&w.passage&&!w.launched&&now-w.born>=w.emergeMs&&crossedWall(w,prior,current));
      if(crossed) {
        sk.wallPassageUntil=now+V.wallPassage.durationMs;
        const before=(prior.x-crossed.cx)*crossed.nx+(prior.y-crossed.cy)*crossed.ny;
        const after=(current.x-crossed.cx)*crossed.nx+(current.y-crossed.cy)*crossed.ny;
        const progress=before/(before-after);
        const at={x:prior.x+(current.x-prior.x)*progress,y:prior.y+(current.y-prior.y)*progress};
        this.addRenderZone('wallPassage','bladePassageCross',at,now,230,{owner:id,look:'bladePassageCross',armAt:now,r:34,angle:crossed.angle-Math.PI/2});
      }
      sk.wallPlayerPos=current;
      const left=sk.wallPassageUntil>now?Math.round(sk.wallPassageUntil-now):0;
      const reward=left?this.reward(id):this.rewards.get(id);
      if(reward)reward.wallPassageMs=left;
    }
    // Enemies pressed against a decoy wear it down (bosses hit harder).
    for (const d of this.decoys) {
      if (now>=d.until||d.hp<=0||d.mirror) continue;
      const hits=[];
      for (const e of this.enemies) if (e.hp>0&&!e.part&&Math.hypot(e.x-d.x,e.y-d.y)<(e.r||20)+30) {
        const key=`${d.id}|${e.id}`;d.touch=d.touch||new Map();
        if (now<(d.touch.get(key)||0)) continue;
        d.touch.set(key,now+500);hits.push({id:`decoy-${d.id}`,amount:Math.round(8*(e.power||1)*(e.tier==='boss'?2:1))});
        if (owner&&mod&&mod.own.decoyThorns&&now>=(e.decoyThornAt||0)) {
          e.decoyThornAt=now+V.decoyThorns.icdMs;
          const sk=this.sk(this.combatState(d.owner,owner.lv||1));
          this.damageEnemy(e,Math.max(1,Math.round(this.skillBase(owner,mod,sk,now)*V.decoyThorns.power)),d.owner,{flags:{skill:'decoy',aug:'decoyThorns'}},now);
          if (e.hp>0) {e.slowUntil=Math.max(e.slowUntil||0,now+V.decoyThorns.slowMs);e.slowFactor=Math.min(e.slowFactor||1,V.decoyThorns.slow);}
        }
      }
      if (hits.length) this.decoyDamage(hits,now);
    }
    for (const d of this.decoys) {
      if (!(d.r>0)||d.hidden) continue;
      const own=this.summonOf(d.owner);
      if (!own||!(own.mod.synergy&&own.mod.synergy.summoner>=4)) continue;
      if (d.baseR===undefined) d.baseR=d.r;
      d.r=Math.round(d.baseR*this.summonSizeMult(own.mod,own.sk,now));
    }
    for (const d of this.decoys) if (d.flag&&!d.done&&(now>=d.until||d.hp<=0)) {
      d.done=true;
      const own=this.summonOf(d.owner),blast=V.tauntFlag.blastRadius*(own?this.summonSizeMult(own.mod,own.sk,now):1);
      const v=V.tauntFlag,n=this.enemies.filter(e=>e.hp>0&&!e.part&&near(e,d)<blast+e.r).length;
      if (n>0) this.boom(d.owner,'tauntFlag',d,v.blastRadius,Math.min(v.cap,n*v.power),now,{look:'tauntFlag'});
    }
    this.decoys=this.decoys.filter(d=>now<d.until);
    // Personal projectile guards (X-W12, 거울 방패) and R11 slow-time.
    for (const p of players) {
      const id=String(p._id),state=this.attackState.get(id);if (!state||!state.sk) continue;
      const sk=state.sk,mod=modifiers(p.augments);
      if (mod.own.parryShotReflect) {
        const s=this.projectiles.find(s=>s.owner==='enemy'&&s.until>now&&Math.hypot(s.x-p.x,s.y-p.y)<=V.parryShotReflect.radius+(s.r||8));
        if (s) this.batch26AutoParry(p,id,state,sk,mod,now,{sourceId:s.sourceId});
      }
      for (const g of sk.shots) {
        if (now>=g.until||g.left<=0) continue;
        for (const s of this.projectiles) {
          if (g.left<=0||s.owner!=='enemy'||s.until<=now||Math.hypot(s.x-p.x,s.y-p.y)>g.r+(s.r||8)) continue;
          if (g.skill==='dimShield'&&s.unblockable) continue;
          g.left--;
          if (g.reflect) {
            this.batch26Reflect(s,id,p,sk,mod,now);
          } else {
            if (g.prisonZone&&g.prisonZone.prisonBank&&g.prisonZone.prisonBank.length<V.wallBank.max) g.prisonZone.prisonBank.push(1);
            this.clearShot(s,id,now);
            if (g.skill==='dimShield') this.dimBlast(p,id,sk,mod,now);
          }
        }
      }
      if (mod.own.mirrorGuard) this.mirrorGuardTick(p,id,sk,mod,now);
      for(const g of sk.shots)if(g.zone&&(g.left<=0||now>=g.until))g.zone.until=now;
      sk.shots=sk.shots.filter(g=>now<g.until&&g.left>0);
      this.periodicAugments(p,id,sk,mod,now);
      this.endOfEffects(p,id,sk,mod,now);
      this.defenseTick(p,id,sk,mod,now,dt);
      this.synergyTick(p,id,sk,mod,now,dt);
      if (sk.lvSeen===undefined) sk.lvSeen=p.lv||1;
      else this.levelAugments(p,id,sk,mod,now);
      // 돌격 dash: enemy shots that touch the player fly back at enemies.
      if (sk.reflectUntil>now) for (const s of this.projectiles) {
        if (s.owner!=='enemy'||s.until<=now) continue;
        const reach=(p.r||25)+(s.r||8)+40,gap=Math.hypot(s.x-p.x,s.y-p.y);
        if (gap>reach) {
          if (mod.own.airFlip&&gap<=reach*V.airFlip.width) {this.clearShot(s,id,now);this.reward(id).hits.push({id:s.id,x:s.x,y:s.y,damage:0,deflect:true});}
          continue;
        }
        const d=Math.hypot(s.x-p.x,s.y-p.y)||1;
        this.reflectShot(s,id,now,mod,{vx:(s.x-p.x)/d*Math.max(420,Math.hypot(s.vx||0,s.vy||0)*1.3),vy:(s.y-p.y)/d*Math.max(420,Math.hypot(s.vx||0,s.vy||0)*1.3),damage:Math.round(this.skillBase(p,mod,sk,now)*2),until:now+1600,hitIds:[],crit:!!mod.own.deadlyReflect});
        this.reward(id).hits.push({id:s.id,x:s.x,y:s.y,damage:0,deflect:true});
      }
      // T-06 devourer star pulses.
      if (mod.own.devourerStar&&this.icd(sk,'star',V.devourerStar.intervalMs,now)) {
        const base=this.skillBase(p,mod,sk,now);
        const dm=this.demoMods(id),dScale=dm?dm.dScale:1,reach=V.devourerStar.range*(dm?dm.rScale:1);
        const hit=this.enemies.filter(e=>!(e.spawnUntil>now)&&!(e.invulnUntil>now)&&e.hp>0&&near(e,p)<reach+e.r).sort((a,b)=>near(a,p)-near(b,p)).slice(0,V.devourerStar.targets);
        if(hit.length)this.reward(id).hits.push({id:`star-${++this.sequence}`,x:p.x,y:p.y,damage:0,burst:'devourerStar',r:reach});
        if (dm&&hit.length&&dm.tier>=6) this.onDemoExplosion(id,p,mod,dm.sk,{x:p.x,y:p.y},Math.round(reach),V.devourerStar.power*dScale,now,null);
        hit.forEach(e=>{
          this.damageEnemy(e,Math.round(base*V.devourerStar.power*dScale),id,{flags:{aug:'star'}},now);
          if (dm&&e.hp>0) this.applyDemoHit(e,{owner:id},mod,now);
          if (e.tier!=='boss'&&e.hp>0) {const d=near(e,p)||1;e.pushVx=(e.pushVx||0)+(e.x-p.x)/d*V.devourerStar.push;e.pushVy=(e.pushVy||0)+(e.y-p.y)/d*V.devourerStar.push;}
        });
      }
    }
    // Statuses: bleed ticks (independent per source).
    for (const e of this.enemies) {
      if (e.hp<=0) continue;
      if (e.bleeds&&e.bleeds.length) {
        for (const b of e.bleeds) {
          if (now>=b.nextTick&&b.nextTick<=b.until) {
            b.nextTick+=this.dotGap(e,b.by,now);
            this.damageEnemy(e,b.dmg,b.by,{flags:{bleed:true}},now);
          }
        }
        e.bleeds=e.bleeds.filter(b=>b.until>now);
        e.bleedUntil=e.bleeds.length?Math.max(...e.bleeds.map(b=>b.until)):0;
        e.bleedDamage=e.bleeds.reduce((s,b)=>s+b.dmg,0);
        continue;
      }
      if (!(e.bleedUntil>0)||e.bleedTick>e.bleedUntil||e.bleedTick>now) continue;
      e.bleedTick+=this.dotGap(e,e.bleedBy,now);
      this.damageEnemy(e,e.bleedDamage,e.bleedBy,{flags:{bleed:true}},now);
    }
    for (const e of this.enemies) {
      if (e.hp>0&&e.exhaustUntil>now&&e.exhaustBy) {
        const owner=this.playerInfo.get(e.exhaustBy),omod=owner&&modifiers(owner.augments);
        if (omod&&omod.own.exhaustWitherDot) {
          if (!e.exhaustDotAt||now>=e.exhaustDotAt) {
            e.exhaustDotAt=now+1000;
            const osk=this.sk(this.combatState(e.exhaustBy,owner.lv||1));
            const dmg=Math.max(1,Math.round(this.skillBase(owner,omod,osk,now)*V.exhaustWitherDot.dotPower*(e.tier==='boss'?1+V.exhaustWitherDot.bossDotBonus:1)));
            this.damageEnemy(e,dmg,e.exhaustBy,{flags:{aug:'exhaustWitherDot'}},now);
          }
          if (e.hp>0&&e.tier!=='boss'&&e.hp<=e.hpmax*V.exhaustWitherDot.executeHp) {
            this.damageEnemy(e,e.hp+1,e.exhaustBy,{flags:{aug:'exhaustWitherDot',execute:true}},now);
          }
        }
      }
      if (e.hp>0&&e.hauntUntil>now&&e.hauntBy&&(!e.hauntDotAt||now>=e.hauntDotAt)) {
        e.hauntDotAt=now+1000;
        const owner=this.playerInfo.get(e.hauntBy),omod=owner&&modifiers(owner.augments);
        if (omod) this.damageEnemy(e,Math.max(1,Math.round(this.skillBase(owner,omod,this.sk(this.combatState(e.hauntBy,owner.lv||1)),now)*V.ghostHauntMark.dotPower)),e.hauntBy,{flags:{aug:'ghostHauntMark'}},now);
      }
      if (e.hp>0&&e.burnUntil>now&&e.burnBy) {
        const owner=this.playerInfo.get(e.burnBy),omod=owner&&modifiers(owner.augments);
        if (omod&&omod.own.igniteSupernova&&(!e.superHeatAt||now>=e.superHeatAt)) {
          e.superHeatAt=now+1000;
          const osk=this.sk(this.combatState(e.burnBy,owner.lv||1));
          osk.supernovaHeat=(osk.supernovaHeat||0)+((e.tier==='boss'||e.tier==='elite')?V.igniteSupernova.bossHeat:1);
        }
        if (omod&&omod.own.ignitePyreExecute&&e.tier!=='boss'&&e.hp<=e.hpmax*V.ignitePyreExecute.executeHp) {
          this.damageEnemy(e,e.hp+1,e.burnBy,{flags:{aug:'ignitePyreExecute',execute:true}},now);
          this.zones.push({id:`z-${++this.sequence}`,owner:e.burnBy,skill:'ignite',look:'ringBurst',tag:'pyreBlast',shape:'circle',x:e.x,y:e.y,r:V.ignitePyreExecute.blastRadius,born:now,armAt:now,nextAt:now,ticksLeft:1,until:now+240,power:V.ignitePyreExecute.blastPower,base:this.skillBase(owner,omod,this.sk(this.combatState(e.burnBy,owner.lv||1)),now),hitIds:new Set(),fire:true,aug:true});
        }
      }
    }
  },
  triggerExhaustCollapse(e,ownerId,owner,mod,now){
    if (now<(e.exhaustCollapseIcd||0)) return;
    e.exhaustCollapseIcd=now+V.exhaustChainCollapse.icdMs;
    const base=this.skillBase(owner,mod,this.sk(this.combatState(ownerId,owner.lv||1)),now);
    const dmg=Math.max(1,Math.round(base*V.exhaustChainCollapse.power)),r=V.exhaustChainCollapse.radius;
    for (const o of this.enemies) {
      if (o.hp>0&&Math.hypot(o.x-e.x,o.y-e.y)<=r+o.r) {
        this.damageEnemy(o,dmg,ownerId,{flags:{aug:'exhaustChainCollapse',noExhaustChain:true}},now);
        if (o.hp>0) {
          o.exhaustUntil=Math.max(o.exhaustUntil||0,now+V.exhaustChainCollapse.spreadExhaustMs);
          o.exhaustBy=ownerId;
        }
      }
    }
    this.zones.push({id:`z-${++this.sequence}`,owner:ownerId,skill:'exhaust',look:'ringBurst',shape:'circle',x:e.x,y:e.y,r,born:now,armAt:now,nextAt:now,ticksLeft:0,every:1000,until:now+300,power:0,base:0,hitIds:new Set(),aug:true});
  },
  fireZone(z,owner,now){
    if (z.sanctum||z.banner) return;
    if (z.skill==='iaido'&&z.spiritBomb&&!z.spiritStunned) {
      z.spiritStunned=true;
      for (const e of this.enemies) if (e.hp>0) e.stunUntil=Math.max(e.stunUntil||0,now+V.iaidoSpiritBomb.stunMs);
    }
    const hits=this.enemies.filter(e=>e.hp>0&&!(e.spawnUntil>now)&&touches(z,e)&&!(z.once&&z.hitIds.has(e.id)));
    let list=hits;
    if (z.first&&hits.length) list=[hits.sort((a,b)=>Math.hypot(a.x-z.x,a.y-z.y)-Math.hypot(b.x-z.x,b.y-z.y))[0]];
    if (z.target) list=z.target.hp>0&&!(z.target.spawnUntil>now)?[z.target]:[];
    const mod=owner?modifiers(owner.augments):null,state=owner?this.combatState(z.owner,owner.lv||1):null,sk=state?this.sk(state):null;
    if (z.demoDefer&&mod) {z.demoDefer=false;this.onDemoExplosion(z.owner,owner,mod,sk,{x:z.x,y:z.y},z.r,z.power,now,null);}
    if (mod&&mod.own.needleCurtain&&z.skill==='needleRain') {
      for (const s of this.projectiles) {
        if (s.owner==='enemy'&&s.until>now&&!s.unblockable&&touches(z,{x:s.x,y:s.y,r:s.r||10})) {
          this.clearShot(s,z.owner,now);
          this.reward(z.owner).hits.push({id:s.id,x:s.x,y:s.y,damage:0,deflect:true});
        }
      }
    }
    const pierce=piercingNeedle(z,mod);
    if (pierce) list=list.slice().sort((a,b)=>Math.hypot(a.x-z.x,a.y-z.y)-Math.hypot(b.x-z.x,b.y-z.y));
    else if (z.skill==='needleRain'&&z.shape==='line'&&list.length>1) list=[list.slice().sort((a,b)=>Math.hypot(a.x-z.x,a.y-z.y)-Math.hypot(b.x-z.x,b.y-z.y))[0]];
    let impact;
    if (!z.isExplosion&&z.skill!=='bombCourier'&&z.skill!=='suicideSatellite') {
      if (z.drift||z.landedAt===now) impact={impactX:z.dirX,impactY:z.dirY};
      else if (z.shape==='line'&&!z.centered) impact={impactX:Math.cos(z.angle),impactY:Math.sin(z.angle)};
    }
    const crossContacts=z.crossCast?[]:null;
    const sword=!!mod&&isSwordZone(z);
    const forceCrossCrit=z.skill==='crossScar'&&z.tag!=='scarEcho'&&mod?.own.critRhythmCross;
    const swordInfo=sword?{sword:true,skillSword:true,swordBonus:mod.own.heavySwing?V.heavySwing.damage:0,
      swordZone:{base:z.base,forceCrit:z.crit||forceCrossCrit}}:{};
    const crossIgnited=crossContacts&&sword&&mod.own.crossSearingX&&now<state.igniteUntil?new Set():null;
    for (const [rank,e] of list.entries()) {
      if (e.id===z.excludedEnemyId) continue;
      if (z.cap) {
        const used=z.cap.counts.get(e.id)||0;
        if (used>=z.cap.max) continue;
        z.cap.counts.set(e.id,used+1);
      }
      if (z.lightCd) {
        const seen=e.lightAt||(e.lightAt={});
        if (now<(seen[z.owner]||0)) continue;
        seen[z.owner]=now+V.lightTrail.intervalMs;
      }
      if (z.rehitMs) {
        const seen=e.zoneRehit||(e.zoneRehit={}),key=`${z.skill}|${z.owner}`;
        if (now<(seen[key]||0)) continue;
        seen[key]=now+z.rehitMs;
      }
      z.hitIds.add(e.id);
      if(crossContacts)crossContacts.push(e);
      if (z.power>0) {
        let power=z.power;
        if (z.low&&e.hp<=e.hpmax*z.low[0]) power+=z.low[1];
        if (z.shoved&&z.shoved.has(e.id)) power+=z.shovedBonus;
        if (z.lostScale) power*=1+z.lostScale*Math.max(0,1-e.hp/e.hpmax);
        if (mod&&isSummonZone(z)) {
          power*=this.summonDamageMult(mod,sk,now,e,z.owner);
        }
        if (pierce) power*=1+Math.min(V.piercingNeedles.maxBonus,(z.needleFlight?z.hitIds.size-1:rank)*V.piercingNeedles.perEnemy);
        const focus=mod?.own.needleFocus&&z.skill==='needleRain'&&!z.copy;
        const focusStacks=focus?(e.needleFocusStacks?.[z.owner]||0):0;
        if (focusStacks) power*=1+focusStacks*V.needleFocus.damagePerHit;
        const zoneCrit=!!(!sword&&(z.crit||forceCrossCrit||(z.skill==='needleRain'&&!z.copy&&mod&&mod.own.needleCritVolley&&Math.random()<V.needleCritVolley.critChance)||(z.skill==='parryStance'&&z.counter&&mod&&mod.own.parryCritCounter))&&mod&&!mod.own.steadyDeal);
        if (zoneCrit&&z.skill==='needleRain'&&!z.copy&&mod&&mod.own.needleCritVolley&&sk) {
          if (!sk.needleCrit||sk.needleCrit.born!==z.born) sk.needleCrit={born:z.born,procs:0};
          if (sk.needleCrit.procs<V.needleCritVolley.maxProcsPerCast) {sk.needleCrit.procs++;sk.refunds.push({id:'needleRain',ms:V.needleCritVolley.refundMs});}
        }
        const crossBossMult=(z.skill==='crossScar'&&z.tag!=='scarEcho'&&mod&&mod.own.crossExecution&&e.tier==='boss')?V.crossExecution.bossDamage:1;
        const crossDualMult=(z.skill==='crossScar'&&z.tag!=='scarEcho'&&mod&&mod.own.crossSearingX&&e.bleedUntil>now&&e.burnUntil>now)?V.crossSearingX.dualDotMult:1;
        const openWoundMult=(mod&&mod.own.openWound&&e.bleedUntil>now)?1+V.openWound.vuln:1;
        const exhaustFragileMult=(mod&&mod.own.exhaustFragile&&e.exhaustUntil>now)?1+V.exhaustFragile.vuln:1;
        const deepCutMult=(mod&&mod.own.iaidoDeepCut&&e.deepCutUntil>now)?1+V.iaidoDeepCut.vuln:1;
        const sawShredMult=(mod&&mod.own.sawArmorShred&&e.sawShredUntil>now)?1+V.sawArmorShred.vulnPerStack*(e.sawShredStacks||0):1;
        const parryWeakMult=(mod&&mod.own.parryWeakPoint&&e.parryWeakUntil>now)?1+V.parryWeakPoint.vuln:1;
        const ghostVulnMult=(mod&&mod.own.ghostChillPass&&e.ghostVulnUntil>now)?1+V.ghostChillPass.vuln:1;
        const decoyBackMult=(mod&&mod.own.decoyBackstab&&this.decoys.some(d=>d.owner===z.owner&&d.until>now&&d.hp>0&&near(d,e)<=V.decoyBackstab.radius))?1+V.decoyBackstab.vuln:1;
        const iaidoSawMult=(z.skill==='iaido'&&mod&&mod.own.comboIaidoSaw&&e.skSlowUntil>now&&e.skSlow<1)?1+V.comboIaidoSaw.iaidoBonus:1;
        const giantParryMult=(z.skill==='parryStance'&&z.counter&&mod&&mod.own.comboGiantParry&&(owner.skillState?.giant||now<(sk?.activeUntil?.giant||0)))?1+V.comboGiantParry.counterBonus:1;
        const amount=Math.max(1,Math.round(z.base*power*crossBossMult*crossDualMult*openWoundMult*deepCutMult*sawShredMult*parryWeakMult*ghostVulnMult*decoyBackMult*exhaustFragileMult*iaidoSawMult*giantParryMult*(e.exposedUntil>now?V.weakSpot.damage:1)*(zoneCrit?mod.critDamage:1)));
        const preHp=e.hp;
        if (sk) sk.dealt=(sk.dealt||0)+Math.min(amount,preHp);
        const fireFlag=!!(z.fire||z.tag==='flame'||z.tag==='scorch'||z.tag==='ember'||z.skill==='synSolarPillar');
        const dealtAmt=this.damageEnemy(e,amount,z.owner,{...impact,...swordInfo,...(zoneCrit?{critRolled:true}:{}),flags:Object.assign({skill:z.skill,fromX:z.x,fromY:z.y},zoneCrit?{crit:true}:{},z.aug||z.copy?{aug:z.skill}:{},fireFlag?{fire:true}:{},z.lightning?{lightning:true}:{})},now);
        if (dealtAmt>0&&crossIgnited) crossIgnited.add(e.id);
        if (focus&&dealtAmt>0) {
          const stacks=e.needleFocusStacks||(e.needleFocusStacks=Object.create(null));
          stacks[z.owner]=focusStacks+1;
        }
        if (z.goldDrop&&dealtAmt>0&&(z.goldDropped||0)<z.goldDrop.max) {
          z.goldDropped=(z.goldDropped||0)+1;
          this.reward(z.owner).drops.push({id:`wb-${++this.sequence}`,x:e.x,y:e.y,xp:z.goldDrop.xp});
        }
        if (z.lifeWaveHeal&&sk&&owner&&preHp>0&&dealtAmt>0) {
          const cap=Math.round(H(owner)*0.15),used=z.waveHealed||0;
          const gain=Math.min(cap-used,Math.max(1,Math.round(Math.min(dealtAmt,preHp)*0.12)));
          if (gain>0) {z.waveHealed=used+gain;sk.pendingHeal=(sk.pendingHeal||0)+gain;sk.immortalSelfHeal=(sk.immortalSelfHeal||0)+gain;}
        }
        // 덧그은 흉터: only a real stroke (base or star line) re-cuts, so echo and re-cut kills never chain.
        if (mod&&mod.own.needleSplinter&&z.skill==='needleRain'&&z.tag!=='splinter'&&!z.copy) {
          e.needleSplinterHits=(e.needleSplinterHits||0)+1;
          if ((preHp>0&&!(e.hp>0))||e.needleSplinterHits>=V.needleSplinter.hitsToTrigger) {
            if (e.needleSplinterHits>=V.needleSplinter.hitsToTrigger) e.needleSplinterHits=0;
            if (now>=(e.splinterAt||0)) {
              e.splinterAt=now+V.needleSplinter.icdMs;
              const v=V.needleSplinter;
              this.zones.push(this.demoBlast({id:`z-${++this.sequence}`,owner:z.owner,skill:'needleRain',look:'ringBurst',tag:'splinter',shape:'circle',x:e.x,y:e.y,r:v.radius,born:now,armAt:now,nextAt:now,ticksLeft:1,until:now+260,power:v.power,base:z.base,hitIds:new Set(),aug:true},now));
            }
          }
        }
        if (mod&&mod.own.rescar&&z.skill==='crossScar'&&(!z.tag||z.tag==='star')&&!z.copy&&preHp>0&&!(e.hp>0)) this.rescarCut(z,e,now);
        if (dealtAmt>0&&e.hp>0&&mod?.own.needleThunderArc&&z.skill==='needleRain'&&!z.copy) {
        e.needleVulnUntil=Math.max(e.needleVulnUntil||0,now+V.needleThunderArc.vulnMs);
        const v=V.needleThunderArc,arcs=this.enemies.filter(o=>!(o.spawnUntil>now)&&!(o.invulnUntil>now)&&o!==e&&o.hp>0&&(o.needleArcIcd||0)<=now&&Math.hypot(o.x-e.x,o.y-e.y)<=v.chainRange+o.r).slice(0,v.chainTargets);
        for (const o of arcs) {o.needleArcIcd=now+v.chainIcdMs;this.damageEnemy(o,Math.max(1,Math.round(z.base*v.chainPower)),z.owner,{flags:{lightning:true,aug:'needleThunderArc',fromX:e.x,fromY:e.y}},now);}
      }
      if (dealtAmt>0&&e.hp>0&&mod?.own.xQ07&&z.skill==='needleRain'&&!z.rain) {
          if (e.tier==='boss') this.applyStatus(e,{slow:[V.xQ07.bossSlow,V.xQ07.bossSlowMs]},now,z.owner,z.base);
          else {
            const ms=Math.round(V.xQ07.stunMs*this.domScale(z.owner,mod));
            e.stunUntil=Math.max(now,e.stunUntil||0)+ms;
            this.markDom(e,z.owner,e.stunUntil,mod);
          }
        }
        if (z.isExplosion&&e.hp>0&&mod) this.applyDemoHit(e,z,mod,now);
        if (z.settle&&e.hp>0) this.batch32Settle(e,z,now);
        if (z.domPulse&&e.hp>0&&now>=(e.domStunCd||0)) {e.domStunCd=now+3000;this.applyStatus(e,{stun:600},now,z.owner,0);}
        if (z.stored>0&&!z.storedSet.has(e.id)) {
          z.storedSet.add(e.id);
          if (e.hp>0) this.damageEnemy(e,Math.max(1,Math.round(z.stored)),z.owner,{flags:{aug:'shockAbsorb',fromX:z.x,fromY:z.y}},now);
        }
        if (sk&&z.skill==='iaido'&&z.tag!=='scorch'&&z.tag!=='iaidoTrail'&&z.tag!=='iaidoChain'&&z.tag!=='iaidoBlink'&&sk.iaido&&!z.copy&&!z.sheath) {
          sk.iaido.hit=true;
          if (mod&&mod.own.iaidoSheathGuard&&dealtAmt>0) {
            if (!sk.iaido.sheathGuard&&owner) {
              sk.iaido.sheathGuard=true;
              this.giveShield({player:owner,id:z.owner,sk,mod,now},V.iaidoSheathGuard.shield*H(owner),V.iaidoSheathGuard.shieldMs,'iaidoSheathGuard');
            }
            if (!sk.iaido.eliteRefund&&(e.tier==='boss'||e.tier==='elite')) {
              sk.iaido.eliteRefund=true;
              sk.refunds.push({id:'iaido',pct:V.iaidoSheathGuard.eliteRefund});
            }
          }
          if (mod&&mod.own.iaidoDeepCut&&dealtAmt>0) {
            e.deepCutUntil=Math.max(e.deepCutUntil||0,now+V.iaidoDeepCut.vulnMs);
            this.bleed(e,z.owner,Math.max(1,Math.round(z.base*V.iaidoDeepCut.bleedPower)),now,V.iaidoDeepCut.bleedMs,false,'iaidoDeepCut');
          }
          if (dealtAmt>0&&mod?.own.xQ08&&!z.tag&&!z.aug&&!z.source&&!sk.iaido.sheathed) {
            sk.iaido.sheathed=true;
            const line=z.shape==='line',angle=line?z.angle+Math.PI:z.angle;
            const x=line?z.x+Math.cos(z.angle)*z.len:z.x,y=line?z.y+Math.sin(z.angle)*z.len:z.y;
            this.zones.push({id:`z-${++this.sequence}`,owner:z.owner,skill:'iaido',look:'iaido',shape:z.shape,x,y,angle,
              len:z.len,w:z.w,r:z.r,born:now,armAt:now+V.xQ08.delayMs,nextAt:now+V.xQ08.delayMs,
              ticksLeft:1,until:now+600,power:V.xQ08.power,base:z.base,hitIds:new Set(),sheath:true,warn:true});
          }
        }
      }
      if (z.status) this.applyStatus(e,z.status,now,z.owner,z.base,z.skill);
      if (z.reverseEcho&&owner&&e.hp>0) this.reverseEchoHit(z,e,owner,mod,state,now);
      if(z.push&&e.hp>0&&!e.fixed){
        if(sk&&mod&&mod.own.recoilSpin)this.recoilSpin(state,now);const out=z.pushOut&&Math.hypot(e.x-z.x,e.y-z.y)>1,dist=Math.hypot(e.x-z.x,e.y-z.y)||1;let dx=out?(e.x-z.x)/dist:Math.cos(z.angle),dy=out?(e.y-z.y)/dist:Math.sin(z.angle);const mass=Math.max(.5,e.mass||1);
        const domTier=mod&&mod.synergy&&mod.synergy.dominator||0,domCtrl=(domTier>=2?(mod.controlScale||1):1)*(1+(mod?.cartoonKnockback||0));
        if(z.pushSide){const ax=Math.cos(z.angle),ay=Math.sin(z.angle),side=Math.sign((e.x-z.x)*-ay+(e.y-z.y)*ax)||1;dx=ax*.45-ay*side*.9;dy=ay*.45+ax*side*.9;}e.pushVx=(e.pushVx||0)+dx*z.push*domCtrl/mass;e.pushVy=(e.pushVy||0)+dy*z.push*domCtrl/mass;e.staggerUntil=Math.max(e.staggerUntil||0,now+250);
        if(domTier>=4)e.dominatedUntil=Math.max(e.dominatedUntil||0,now+1750);
        if(z.collide&&!e.wallPush)e.wallPush={owner:z.owner,until:now+V.wallImpact.windowMs,base:z.base,used:false,power:V.tempestEye.collidePower,aug:'tempestEye'};
        if(z.windKnock)e.windKnock={by:z.owner,until:now+900,done:false,base:z.base};
        // 균형: a push arms the next sword hit just like a pull does.
        if(sk)sk.balanceReady=true;}
      if (z.mark) this.applyMark(e,z.mark,z.owner,now,z.base);
      if (z.pull&&e.tier!=='boss') {
        const d=Math.hypot(z.x-e.x,z.y-e.y)||1;
        const pullK=z.pull*1.5*(z.tag==='domPulse'?1:this.domScale(null,mod));
        e.pushVx=(e.pushVx||0)+(z.x-e.x)/d*pullK;e.pushVy=(e.pushVy||0)+(z.y-e.y)/d*pullK;
        if (mod&&mod.synergy&&mod.synergy.dominator>=4) e.dominatedUntil=Math.max(e.dominatedUntil||0,now+1500);
        if (sk) sk.balanceReady=true;
      }
    }
    if (mod&&mod.own.sweepAll&&sk&&!z.aug&&!z.copy&&QWER.has(z.skill)) this.sweepCount(sk,z.skill,z.born,list,now);
    const domTierZ=mod&&mod.synergy&&mod.synergy.dominator||0,domCtrlZ=domTierZ>=2?(mod.controlScale||1):1;
    if (crossContacts) for (const e of crossContacts) {
      const cast=z.crossCast,crossHits=(cast.hits.get(e.id)||0)+1;
      cast.hits.set(e.id,crossHits);
      const wasBleeding=e.bleedUntil>now;
      if (mod&&mod.own.crossBloodSip&&owner&&sk) {
        const sip=cast.sip||(cast.sip={healed:0,refunded:false,ids:new Set()});
        if (!sip.ids.has(e.id)&&sip.healed<V.crossBloodSip.maxHealPerCast) {
          sip.ids.add(e.id);
          const step=Math.min(V.crossBloodSip.healPerHit,V.crossBloodSip.maxHealPerCast-sip.healed);
          sip.healed+=step;
          const hpMax=H(owner),amt=Math.round(hpMax*step*(mod.healScale||1));
          if (amt>0) owner.hp=Math.min(hpMax,(owner.hp||0)+amt);
        }
        if (wasBleeding&&!sip.refunded) {sip.refunded=true;sk.refunds.push({id:'crossScar',ms:V.crossBloodSip.bleedRefundMs});}
      }
      const bleedDmg=Math.max(1,Math.round(z.base*.25*(mod&&mod.own.openWound?1+V.openWound.bleedBonus:1)));
      const bleedMs=3000+(mod&&mod.own.crossRupture?V.crossRupture.extraBleedMs:0);
      if (crossHits===1) this.bleed(e,z.owner,bleedDmg,now,bleedMs,false,'crossScar:1');
      else if (crossHits===2) this.bleed(e,z.owner,bleedDmg,now,bleedMs,false,'crossScar:2');
      // Keep the spell's burn (including its spread and reapply tracking) on an ignited stroke.
      if (mod&&mod.own.crossSearingX&&!crossIgnited?.has(e.id)) this.applyStatus(e,{burn:[V.crossSearingX.burnPower,V.crossSearingX.burnMs]},now,z.owner,z.base);
      if (mod&&mod.own.carvedX&&!e.part&&e.hp>0) e.carvedMark={by:z.owner,until:now+V.carvedX.durationMs,base:z.base};
      if (mod&&mod.own.crossExecution&&e.hp>0&&e.tier!=='boss'&&!e.part&&!e.parentId&&e.hp<=e.hpmax*V.crossExecution.hpBelow) {
        this.damageEnemy(e,e.hp,z.owner,{flags:{skill:'crossScar',aug:'crossExecution',fromX:z.x,fromY:z.y}},now);
        if (sk) sk.refunds.push({id:'crossScar',pct:V.crossExecution.refundPct});
      }
      if (crossHits===1&&mod&&mod.own.xQ05) {const ms=Math.round(V.xQ05.stunMs*domCtrlZ);e.stunUntil=Math.max(e.stunUntil||0,now+ms);if (domTierZ>=4) e.dominatedUntil=Math.max(e.dominatedUntil||0,now+ms+1500);}
      if (crossHits===2) {
        const ms=Math.round((mod&&mod.own.xQ05?V.xQ05.fullStunMs:def('crossScar').stunMs)*domCtrlZ);e.stunUntil=Math.max(e.stunUntil||0,now+ms);
        if (domTierZ>=4) e.dominatedUntil=Math.max(e.dominatedUntil||0,now+ms+1500);
        if (mod&&mod.own.crossWideCut) {
          e.slowUntil=Math.max(e.slowUntil||0,now+Math.round(V.crossWideCut.slowMs*domCtrlZ));
          e.slowFactor=Math.min(e.slowFactor||1,V.crossWideCut.slow);
        }
        if (mod) this.batch24Cross(z,e,mod,sk,now);
      }
    }
    if (z.skill==='slam'&&mod&&mod.own.slamBastion) for (const e of list) e.slamWeakUntil=Math.max(e.slamWeakUntil||0,now+V.slamBastion.debuffMs);
    if (z.skill==='slam'&&mod&&mod.own.slamShatterWave) for (const e of list) e.slamMarkUntil=Math.max(e.slamMarkUntil||0,now+V.slamShatterWave.markMs);
    if (z.skill==='slam'&&mod&&mod.own.comboSlamIgnite&&z.tag!=='slamIgniteBlast') {
      for (const e of list) {
        const wasBurning=e.burnUntil>now;
        this.burn(e,z.owner,Math.max(1,Math.round(z.base*V.comboSlamIgnite.burnPower)),now,V.comboSlamIgnite.burnMs);
        if (wasBurning) {
          this.zones.push({id:`z-${++this.sequence}`,owner:z.owner,skill:'slam',look:'ringBurst',tag:'slamIgniteBlast',shape:'circle',x:e.x,y:e.y,r:V.comboSlamIgnite.blastRadius,born:now,armAt:now,nextAt:now,ticksLeft:1,until:now+240,power:V.comboSlamIgnite.blastPower,base:z.base,hitIds:new Set(),fire:true,aug:true});
          if (sk&&(sk.slamIgniteRefund||0)<V.comboSlamIgnite.maxRefundMs) {sk.slamIgniteRefund=(sk.slamIgniteRefund||0)+V.comboSlamIgnite.igniteRefundMs;sk.refunds.push({id:'ignite',ms:V.comboSlamIgnite.igniteRefundMs});}
        }
      }
    }
    const domino=z.crossCast&&!z.tag&&!z.aug&&!z.crossCast.dominoFired&&mod?.own.crossDominoCut
      ?crossContacts.find(e=>e.tier==='boss'||e.tier==='elite'||z.crossCast.hits.get(e.id)===2):null;
    if (domino) {
      z.crossCast.dominoFired=true;
      const src=domino,others=this.enemies.filter(o=>!(o.spawnUntil>now)&&!(o.invulnUntil>now)&&o!==src&&o.hp>0&&Math.hypot(o.x-src.x,o.y-src.y)<=V.crossDominoCut.range+o.r).slice(0,V.crossDominoCut.maxTargets);
      if (others.length) for (const o of others) this.spawnMiniCross(z.owner,o.x,o.y,z.base,V.crossDominoCut.powerScale,now,'crossDomino');
      else this.damageEnemy(src,Math.max(1,Math.round(z.base*V.crossDominoCut.soloBonusPower)),z.owner,{flags:{aug:'crossDominoCut'}},now);
    }
    if (z.skill==='parryStance'&&z.counter&&mod&&mod.own.parryWeakPoint) for (const e of list) e.parryWeakUntil=Math.max(e.parryWeakUntil||0,now+V.parryWeakPoint.durationMs);
    if (z.skill==='parryStance'&&z.counter&&mod&&sk) {
      if (mod.own.parryVortexBlade&&(sk.parryVortexProcs||0)<V.parryVortexBlade.maxProcsPerCast) {
        sk.parryVortexProcs=(sk.parryVortexProcs||0)+1;
        const t=list[0],ang=t?Math.atan2(t.y-owner.y,t.x-owner.x):(z.angle||0),shared=new Set(),v=V.parryVortexBlade;
        for (const k of [-1,0,1]) this.zones.push({id:`z-${++this.sequence}`,owner:z.owner,skill:'parryStance',look:'thrust',tag:'parryVortex',shape:'line',x:owner.x,y:owner.y,angle:ang+k*v.spreadDeg*Math.PI/180,len:v.len,w:v.width,born:now,armAt:now,nextAt:now,ticksLeft:1,until:now+240,power:v.power,base:z.base,hitIds:shared,aug:true});
        this.shaveCooldowns({player:owner,id:z.owner,sk,mod,now},v.otherCdCutMs);
      }
      if (mod.own.comboGiantParry&&!sk.giantParryTriggered) {
        sk.giantParryTriggered=true;
        sk.flags.giantExtend=(owner.skillState?.giant?V.comboGiantParry.extendMs:V.comboGiantParry.giantMs);
      }
    }
    if (z.tag==='twinResWave') for (const e of list) e.twinResVulnUntil=Math.max(e.twinResVulnUntil||0,now+V.twinResonanceWave.vulnMs);
    if (z.tag==='healRadiantBlade') for (const e of list) e.radiantVulnUntil=Math.max(e.radiantVulnUntil||0,now+V.healRadiantBlades.vulnMs);
    if (z.tag==='veilBarrage') for (const e of list) e.veilBarrageVulnUntil=Math.max(e.veilBarrageVulnUntil||0,now+V.veilBladeBarrage.vulnMs);
    if (z.tag==='eternalSpring') for (const e of list) e.springVulnUntil=Math.max(e.springVulnUntil||0,now+1500);
    if (mod&&mod.own.exhaustResonanceBreak) for (const e of list) if (e.hp>0&&e.exhaustUntil>now) {
      e.exhaustResHits=(e.exhaustResHits||0)+1;
      if (e.exhaustResHits>=V.exhaustResonanceBreak.hits&&now>=(e.exhaustResIcd||0)) {
        e.exhaustResHits=0;e.exhaustResIcd=now+V.exhaustResonanceBreak.enemyIcdMs;
        this.damageEnemy(e,Math.max(1,Math.round(z.base*V.exhaustResonanceBreak.power)),z.owner,{flags:{aug:'exhaustResonanceBreak'}},now);
        e.stunUntil=Math.max(e.stunUntil||0,now+V.exhaustResonanceBreak.stunMs);
        if (sk&&this.icd(sk,'exhaustResRefund',V.exhaustResonanceBreak.refundIcdMs,now)) this.shaveCooldowns({player:owner,id:z.owner,sk,mod,now},V.exhaustResonanceBreak.skillRefundMs);
      }
    }
    if (z.skill==='iaido'&&!z.tag&&!z.aug&&!z.copy&&!z.sheath&&mod&&mod.own.comboIaidoSaw&&!z.sawSpawned) {
      z.sawSpawned=true;
      const ex=z.x+Math.cos(z.angle)*z.len,ey=z.y+Math.sin(z.angle)*z.len,v=V.comboIaidoSaw;
      this.zones.push({id:`z-${++this.sequence}`,owner:z.owner,skill:'sawThrow',look:'saw',shape:'circle',x:ex,y:ey,r:90,born:now,armAt:now,nextAt:now,ticksLeft:v.ticks,every:Math.round(v.durationMs/v.ticks),until:now+v.durationMs,power:v.power,base:z.base,status:{slow:[v.slow,900]},tag:'iaidoSaw',hitIds:new Set(),aug:true});
    }
    if (mod&&mod.own.embeddedNeedles&&z.skill==='needleRain'&&!z.copy) for (const e of list) this.batch24Embed(e,now);
    if (mod&&mod.own.threadBind&&z.skill==='needleRain'&&!z.copy&&!z.rain) this.batch25Bind(list,sk,now);
    if (mod&&mod.own.sawBleed&&z.skill==='sawThrow'&&!z.copy) this.batch25Bleed(list,z,now);
    if (mod&&mod.own.sawArmorShred&&z.skill==='sawThrow') for (const e of list) {
      e.sawShredStacks=e.sawShredUntil>now?Math.min(V.sawArmorShred.maxStacks,(e.sawShredStacks||0)+1):1;
      e.sawShredUntil=now+V.sawArmorShred.vulnMs;
    }
    if (mod&&mod.own.sawMillCore&&z.skill==='sawThrow'&&z.tag!=='miniSaw') {
      for (const s of this.projectiles) if (s.owner==='enemy'&&s.until>now&&!s.unblockable&&Math.hypot(s.x-z.x,s.y-z.y)<=(z.r||80)+(s.r||8)) this.clearShot(s,z.owner,now);
      z.millHits=(z.millHits||0)+list.length;
      while (z.millHits>=V.sawMillCore.hitsPerVolley&&(z.millFired||0)<V.sawMillCore.maxMiniPerCast) {
        z.millHits-=V.sawMillCore.hitsPerVolley;z.millFired=(z.millFired||0)+V.sawMillCore.miniCount;
        const t=this.enemies.filter(e=>!(e.spawnUntil>now)&&!(e.invulnUntil>now)&&e.hp>0).sort((a,b)=>Math.hypot(a.x-z.x,a.y-z.y)-Math.hypot(b.x-z.x,b.y-z.y))[0];
        if (t) {
          const ang=Math.atan2(t.y-z.y,t.x-z.x);
          for (const k of [-0.15,0.15]) this.zones.push({id:`z-${++this.sequence}`,owner:z.owner,skill:'sawThrow',look:'thrust',tag:'miniSaw',shape:'line',x:z.x,y:z.y,angle:ang+k,len:V.sawMillCore.miniRange,w:36,born:now,armAt:now,nextAt:now,ticksLeft:1,until:now+220,power:V.sawMillCore.miniPower,base:z.base,hitIds:new Set(),aug:true});
        }
      }
    }
    if (z.tag==='prison'&&z.prisonIntercept) for (const e of list) {
      if (e.hp>0&&!z.intercepted.has(e.id)) {
        z.intercepted.add(e.id);
        this.cancelDash(e,now);
        const angle=Math.atan2(e.y-z.y,e.x-z.x);
        const at={x:z.x+Math.cos(angle)*z.r,y:z.y+Math.sin(angle)*z.r};
        this.addRenderZone('wallIntercept','bossInterceptContact',at,now,250,{owner:z.owner,look:'bossInterceptContact',armAt:now,r:Math.min(38,e.r)});
        e.stunUntil=Math.max(e.stunUntil||0,now+Math.round(V.wallIntercept.stunMs*this.domScale(z.owner)));this.markDom(e,z.owner,e.stunUntil);
      }
    }
    if (z.skill==='iaido'&&!z.tag&&!z.aug&&!z.copy&&!z.sheath&&!z.source&&owner&&mod&&mod.own.iaidoBlink) {
      const v=V.iaidoBlink,pad=(owner.r||25)+10,lim=rules.worldLimit(this.mode)-pad;
      let tx=z.shape==='line'?z.x+Math.cos(z.angle)*z.len:z.x;
      let ty=z.shape==='line'?z.y+Math.sin(z.angle)*z.len:z.y;
      tx=Math.max(-lim,Math.min(lim,tx));ty=Math.max(-lim,Math.min(lim,ty));
      if (this.bossRing) {
        const point=clampArenaPoint(this.currentBossArena(now),tx,ty,owner.r||25);
        tx=point.x;ty=point.y;
      }
      const dx=tx-owner.x,dy=ty-owner.y;
      if (dx||dy) {this.playerCorrections.push({id:z.owner,dx,dy,dvx:0,dvy:0});owner.x=tx;owner.y=ty;}
      const until=now+v.invulnerableMs;
      this.invulnerableUntil.set(z.owner,Math.max(this.invulnerableUntil.get(z.owner)||0,until));
      owner.invulnerableUntil=Math.max(owner.invulnerableUntil||0,until);
      const blast={id:`z-${++this.sequence}`,owner:z.owner,skill:'iaido',look:'iaido',tag:'iaidoBlink',shape:'circle',x:tx,y:ty,r:v.radius,angle:z.angle,
        born:now,armAt:now,nextAt:now,every:0,ticksLeft:0,until:now+350,power:v.power,base:z.base,push:v.push,pushOut:true,hitIds:new Set(),aug:true};
      this.zones.push(blast);
      this.fireZone(blast,owner,now);
    }
  },
  applyStatus(e,st,now,by,base,skill){
    if(e.spawnUntil>now)return;
    const boss=e.tier==='boss',slowedBefore=e.skSlowUntil>now;
    const owner=by&&this.playerInfo.get(by),mod=owner&&modifiers(owner.augments);
    const domTier=mod&&mod.synergy&&mod.synergy.dominator||0,ctrl=domTier>=2?(mod.controlScale||1):1;
    let ccEnd=0;
    // Repeated hard control within 3s halves, then becomes a 30% slow.
    const hard=ms=>{
      const scaled=Math.round(ms*ctrl);
      e.ccCount=now-(e.ccAt||-Infinity)<3000?(e.ccCount||0)+1:1;e.ccAt=now;
      if (boss||e.ccCount>=3) {e.skSlow=Math.min(e.skSlow&&e.skSlowUntil>now?e.skSlow:1,.7);e.skSlowUntil=Math.max(e.skSlowUntil||0,now+scaled);ccEnd=Math.max(ccEnd,now+scaled);return 0;}
      const dur=e.ccCount===2?scaled/2:scaled;
      ccEnd=Math.max(ccEnd,now+dur);
      return dur;
    };
    if (st.root) {
      const ms=hard(st.root),until=now+ms;
      if(ms){
        e.stunUntil=Math.max(e.stunUntil||0,until);
        e.rootedBy=by;e.rootedUntil=Math.max(e.rootedUntil||0,until);
        if (skill==='freezeWave'||skill==='slamFreeze') e.iceRootUntil=Math.max(e.iceRootUntil||0,until);
        if (skill==='slamFreeze'&&mod?.own.xF08) {
          const iceBreak=e.iceBreak||(e.iceBreak=Object.create(null));
          iceBreak[by]=until;
        }
      }
    }
    if (st.stun) {const ms=hard(st.stun);if (ms) e.stunUntil=Math.max(e.stunUntil||0,now+ms);}
    if (st.slow) {
      const f=st.slow[0],dur=Math.round(st.slow[1]*ctrl);
      if (!(e.skSlowUntil>now)||f<e.skSlow) e.skSlow=f;
      e.skSlowUntil=Math.max(e.skSlowUntil||0,now+dur);
      ccEnd=Math.max(ccEnd,now+dur);
    }
    if (domTier>=4&&ccEnd>now) e.dominatedUntil=Math.max(e.dominatedUntil||0,ccEnd+1500);
    if (st.slow&&mod&&mod.own.thermalShock) this.batch33Thermal(e,by,now);
    if (st.burn) {
      const dmg=Math.max(1,Math.round(base*st.burn[0]));
      // Burns keep their own duration (burn:[power,ms]); 3s when none is given.
      const bursts=mod?.own.igniteBurst&&e.igniteBy===by&&now>=(e.igniteBurstAt?.[by]||0);
      if (bursts||!(e.burnUntil>now)||dmg>=(e.burnDamage||0)) this.burn(e,by,dmg,now,st.burn[1]||undefined,true,0,!!st.inclusiveBurnEnd);
    }
    if (st.bleed) this.bleed(e,by,Math.max(1,Math.round(base*st.bleed[0])),now,st.bleed[1],true);
    this.batch18Status(e,st,now,by);
    this.batch21Status(e,st,now,by);
    this.batch22Status(e,st,now,by,slowedBefore);
  },
  modOf(by){
    const owner=by&&this.playerInfo.get(by);
    return owner?modifiers(owner.augments):null;
  },
  domScale(by,mod=this.modOf(by)){
    return mod&&mod.synergy&&mod.synergy.dominator>=2?(mod.controlScale||1):1;
  },
  markDom(e,by,endAt,mod=this.modOf(by)){
    if (mod&&mod.synergy&&mod.synergy.dominator>=4&&e&&endAt) e.dominatedUntil=Math.max(e.dominatedUntil||0,endAt+1500);
  },
  bleed(e,by,dmg,now,ms=3000,fromStatus=false,source='default'){
    const owner=this.playerInfo.get(by);
    if (source!=='bloodStorm'&&owner&&modifiers(owner.augments).own.bloodStorm) dmg=Math.max(1,Math.round(dmg*(1+V.bloodStorm.bleed)));
    const active=e.bleedUntil>now;
    e.bleeds=(e.bleeds||[]).filter(b=>b.until>now);
    const cur=e.bleeds.find(b=>b.source===source&&b.by===by);
    if (cur) {cur.dmg=dmg;cur.until=now+ms;}
    else e.bleeds.push({source,by,dmg,until:now+ms,nextTick:now+1000});
    if (!active) e.bleedTick=now+1000;
    e.bleedUntil=Math.max(...e.bleeds.map(b=>b.until),0);
    e.bleedBy=by;
    e.bleedDamage=e.bleeds.reduce((s,b)=>s+b.dmg,0);
    if (!fromStatus&&by) this.batch21Status(e,{bleed:true},now,by);
  },
  applyMark(e,m,by,now,base){
    if (m.tag==='eye') {const r=this.reward(by);if (r) r.marks=(r.marks||[]).concat([{id:e.id,x:e.x,y:e.y,tag:'eye'}]);return;}
    e.seal={by,born:now,until:now+m.ms,need:m.hits,hits:0,power:m.power,base};
  },
  skillSpeedFactor(e,now){
    if (e.stunUntil>now) return 0;
    let f=e.skSlowUntil>now?e.skSlow:1;
    if (e.overheated&&e.burnUntil>now) f=Math.min(f,0.7);
    return f;
  },
  // Decoys draw non-boss enemies within range.
  decoyFor(e,now){
    if (e.part||e.tier==='part') return null;
    if (e.infightUntil>now&&!e.tier) {
      const o=this.enemies.filter(x=>!(x.spawnUntil>now)&&!(x.invulnUntil>now)&&x!==e&&x.hp>0&&!x.part&&!x.parentId).sort((a,b)=>near(a,e)-near(b,e))[0];
      if (o) return {_id:`infight-${o.id}`,x:o.x,y:o.y,r:o.r||24,hp:o.hp,decoy:true};
    }
    let best=null,gap=Infinity;
    for (const d of this.decoys) {
      const dist=Math.hypot(d.x-e.x,d.y-e.y);
      if (now<d.until&&d.hp>0&&dist<d.r&&dist<gap&&(!d.scarecrow||this.scarecrowLure(e,d,now))&&(!d.normalOnly||!e.tier)) {gap=dist;best=d;}
    }
    for (const ally of this.tamedVariantTargets(now)) {
      const dist=near(ally,e);
      if (dist<gap&&dist<V.anomalyTamer.tauntRange+ally.r) {gap=dist;best=ally;}
    }
    if (best?.tamed) return best;
    return best?{_id:`decoy-${best.id}`,x:best.x,y:best.y,r:24,hp:best.hp,decoy:true}:null;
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
          const v=V.parryPro,add=Math.max(0,Math.min(v.extendMs,v.maxExtendMs-(pr.extended||0)));
          if (add>0) {
            pr.extended=(pr.extended||0)+add;pr.until+=add;
            for (const g of sk.guards) if (g.skill==='parryStance') g.until+=add;
          }
        }
        this.zones.push({id:`z-${++this.sequence}`,owner:id,skill:'parryStance',look:own.xW02?'parryPerfectBeat':'parryWave',shape:'circle',x:p.x,y:p.y,r:pr.r,born:now,armAt:now,nextAt:now,ticksLeft:1,until:now+250,power:pr.power*(own.parryPro?1+V.parryPro.damage:1)*beat,base:pr.base,status:pr.slow?{slow:pr.slow}:null,hitIds:new Set(),counter:true});
        if (own.parryStride) sk.flags.parryStride=V.parryStride.durationMs;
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
      if (own.iaidoFocus&&now<(sk.iaidoChargeUntil||0)) dr=1-(1-dr)*(1-V.iaidoFocus.damageCut);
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
        sk.veilUntil=Math.max(sk.veilUntil||0,now+V.veilAutoAegis.autoDurationMs);
        this.giveShield({player:p,id,sk,mod,now},0.2*h,V.veilAutoAegis.autoDurationMs,'veil');
      }
      if (own.ghostAutoPhase&&amount>0&&(p.hp||0)-amount<=h*V.ghostAutoPhase.hpThreshold&&this.icd(sk,'ghostAutoPhase',V.ghostAutoPhase.autoIcdMs,now)) sk.ghostUntil=Math.max(sk.ghostUntil||0,now+V.ghostAutoPhase.autoDurationMs);
      if (own.bloodFuelEmergencyTransfusion&&amount>0&&(p.hp||0)-amount<=h*V.bloodFuelEmergencyTransfusion.hpThreshold&&this.icd(sk,'bloodFuelAuto',V.bloodFuelEmergencyTransfusion.autoIcdMs,now)) sk.bloodFuelUntil=Math.max(sk.bloodFuelUntil||0,now+V.bloodFuelEmergencyTransfusion.autoDurationMs);
      if (own.healAutoTrigger&&amount>0&&(p.hp||0)-amount<=h*V.healAutoTrigger.hpThreshold&&this.icd(sk,'healAutoTrigger',V.healAutoTrigger.autoIcdMs,now)) {
        sk.healUntil=Math.max(sk.healUntil||0,now+V.healAutoTrigger.autoDurationMs);
        sk.hot={pct:0.05,last:0.05,left:4,nextAt:now+1000,skill:'heal'};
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
        if (best) {const part=Math.round(amount*V.decoySoulLink.transferShare);if (part>0) {this.decoyDamage([{id:`decoy-${best.id}`,amount:part}],now);amount-=part;}}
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
        if (own.veilOverloadSpin&&this.icd(sk,'veilOverloadSpin',200,now)) sk.veilOverloadStacks=Math.min(V.veilOverloadSpin.maxStacks,(sk.veilOverloadStacks||0)+1);
        if (own.veilCounterDischarge) sk.veilDischargeStacks=Math.min(V.veilCounterDischarge.maxStacks,(sk.veilDischargeStacks||0)+1);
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
    if (own.shockAbsorb) sk.stored=Math.min(V.shockAbsorb.cap*base,(sk.stored||0)+amount*V.shockAbsorb.share);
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
  strikeHooks(player,state,mod,e,ctx){
    const sk=this.sk(state),own=mod.own,now=ctx.now,id=String(player._id);
    let factor=1;
    for (const b of sk.buffs) if (b.until>now&&!(b.from>now)) factor+=b.dmg;
    for (const z of this.zones) if (z.banner&&z.owner===id&&now<z.until&&near(z,player)<z.r) factor+=z.banner;
    const sks=ctx.skill;
    if (ctx.sword&&sk.aoeStore) this.releaseArea(id,sk,e,now);
    if (ctx.sword&&own.weaponThief) {
      if (e.tier&&now>=(e.thiefAt||0)) {e.thiefAt=now+V.weaponThief.cooldownMs;sk.stolenUntil=now+V.weaponThief.durationMs;sk.flags.thief=V.weaponThief.durationMs;}
      if (ctx.main&&now<(sk.stolenUntil||0)) factor*=V.weaponThief.damage;
    }
    if (own.tipFishing&&ctx.main&&ctx.tip&&!e.tier&&!e.part) this.hookEnemy(e,sk,now,id);
    if (own.dashMark&&ctx.sword) this.dashMarkHit(e,id,ctx,now);
    if ((own.hammerThrow||own.yoyoEnemy)&&ctx.sword&&!e.tier&&!e.part) {
      ctx.after.push(landed=>{if (landed&&e.hp>0) this.toyCatch(e,player,id,sk,mod,now);});
    }
    if (own.resonanceBell&&ctx.sword) {
      sk.bellHits=(sk.bellHits||0)+1;
      if (sk.bellHits>=V.resonanceBell.hits&&this.icd(sk,'bell',V.resonanceBell.icdMs,now)) {sk.bellHits=0;this.bellRing(player,id,now);}
    }
    if (sks&&(sks.giant||sks.fast||sks.thrust||sks.dash||sks.whirl||sks.twin)) {
      if (sk.castBoost&&now<sk.castBoost.until) factor*=sk.castBoost.factor;
      if (own.singleFocus) factor*=V.singleFocus.damage;
      if (own.wizard) factor*=V.wizard.damage;
    }
    if (e.exposedUntil>now) factor*=V.weakSpot.damage;
    if (own.openWound&&e.bleedUntil>now) factor*=1+V.openWound.vuln;
    if (own.exhaustFragile&&e.exhaustUntil>now) factor*=1+V.exhaustFragile.vuln;
    if (own.giantCrushSlow&&e.crushVulnUntil>now) factor*=1+V.giantCrushSlow.vuln;
    if (own.iaidoDeepCut&&e.deepCutUntil>now) factor*=1+V.iaidoDeepCut.vuln;
    if (own.sawArmorShred&&e.sawShredUntil>now) factor*=1+V.sawArmorShred.vulnPerStack*(e.sawShredStacks||0);
    if (own.parryWeakPoint&&e.parryWeakUntil>now) factor*=1+V.parryWeakPoint.vuln;
    if (own.ghostChillPass&&e.ghostVulnUntil>now) factor*=1+V.ghostChillPass.vuln;
    if (own.veilLongBlade&&sk.veilUntil>now) factor*=1+V.veilLongBlade.swordDamage;
    if (own.veilOverloadSpin&&sk.veilUntil>now&&sk.veilOverloadStacks>0) factor*=1+sk.veilOverloadStacks*V.veilOverloadSpin.swordPerBlock;
    if (own.thrustRipOut&&e.thrustRipUntil>now) factor*=1+V.thrustRipOut.vuln;
    if (own.wallMirrorReflect&&e.wallVulnUntil>now) factor*=1+V.wallMirrorReflect.vuln;
    if (own.needleThunderArc&&e.needleVulnUntil>now) factor*=1+V.needleThunderArc.vuln;
    if (own.twinResonanceWave&&e.twinResVulnUntil>now) factor*=1+V.twinResonanceWave.vuln;
    if (own.healRadiantBlades&&e.radiantVulnUntil>now) factor*=1+V.healRadiantBlades.vuln;
    if (own.healVitalGrowth&&sk.healGrowthStacks>0) factor*=1+sk.healGrowthStacks*V.healVitalGrowth.damagePerStack;
    if (own.veilBladeBarrage&&e.veilBarrageVulnUntil>now) factor*=1+V.veilBladeBarrage.vuln;
    if (own.veilCounterDischarge&&sk.veilUntil>now) sk.veilDischargeStacks=Math.min(V.veilCounterDischarge.maxStacks,(sk.veilDischargeStacks||0)+1);
    if (own.decoyMarchingGolem&&this.decoys.some(d=>d.owner===id&&d.until>now&&d.hp>0)) factor*=1+V.decoyMarchingGolem.ownerDamage;
    if (own.healImmortalDawn&&now<(sk.healUntil||0)) factor*=V.healImmortalDawn.damageScale;
    if (own.healEternalSpring&&e.springVulnUntil>now) factor*=1+V.healEternalSpring.vuln;
    if (own.bloodFuelPerpetualEngine&&now>=(sk.bloodFuelUntil||0)) factor*=1+V.bloodFuelPerpetualEngine.passiveDamage;
    if (own.exhaustTimeFreeze&&e.exhaustUntil>now) factor*=1+V.exhaustTimeFreeze.vuln;
    if (own.exhaustCurseDomain&&now>=(sk.exhaustDomainUntil||0)) {e.exhaustUntil=Math.max(e.exhaustUntil||0,now+V.exhaustCurseDomain.passiveExhaustMs);e.exhaustBy=id;}
    if (own.exhaustPowerTheft) {
      let cnt=0;
      for (const oe of this.enemies) if (oe.hp>0&&oe.exhaustUntil>now) cnt+=(oe.tier==='boss'||oe.tier==='elite')?V.exhaustPowerTheft.bossCount:1;
      cnt=Math.min(V.exhaustPowerTheft.maxCount,cnt);
      if (cnt>0) factor*=1+cnt*V.exhaustPowerTheft.damagePerEnemy;
    }
    if (own.exhaustResonanceBreak&&e.exhaustUntil>now) {
      e.exhaustResHits=(e.exhaustResHits||0)+1;
      if (e.exhaustResHits>=V.exhaustResonanceBreak.hits&&now>=(e.exhaustResIcd||0)) {
        e.exhaustResHits=0;e.exhaustResIcd=now+V.exhaustResonanceBreak.enemyIcdMs;
        this.damageEnemy(e,Math.max(1,Math.round(this.skillBase(p,mod,sk,now)*V.exhaustResonanceBreak.power)),id,{flags:{aug:'exhaustResonanceBreak'}},now);
        e.stunUntil=Math.max(e.stunUntil||0,now+V.exhaustResonanceBreak.stunMs);
        if (this.icd(sk,'exhaustResRefund',V.exhaustResonanceBreak.refundIcdMs,now)) this.shaveCooldowns({player:p,id,sk,mod,now},V.exhaustResonanceBreak.skillRefundMs);
      }
    }
    if (own.bloodFuelBloodBoil&&now<(sk.bloodFuelUntil||0)&&(sk.bloodBoilList||[]).length<V.bloodFuelBloodBoil.maxMarks&&!sk.bloodBoilList.includes(e)) {
      sk.bloodBoilList.push(e);e.bloodBoilUntil=now+V.bloodFuelBloodBoil.markMs;e.bloodBoilBy=id;
    }
    if (own.comboTwinCross&&ctx.skill&&ctx.skill.twin&&e.bleedUntil>now) factor*=1+V.comboTwinCross.bleedSwordBonus;
    if (own.comboAccelCross&&ctx.skill&&ctx.skill.fast) {
      sk.accelCrossHits=(sk.accelCrossHits||0)+1;
      if (sk.accelCrossHits>=V.comboAccelCross.hitsPerProc&&this.icd(sk,'comboAccelCross',V.comboAccelCross.icdMs,now)) {
        sk.accelCrossHits=0;this.spawnMiniCross(id,e.x,e.y,this.skillBase(p,mod,sk,now),V.comboAccelCross.powerScale,now,'accelCross');
      }
    }
    if (own.slamShatterWave&&e.slamMarkUntil>now&&now>=(e.slamMarkIcd||0)) {
      e.slamMarkIcd=now+V.slamShatterWave.icdMs;
      this.zones.push({id:`z-${++this.sequence}`,owner:id,skill:'slam',look:'ringBurst',tag:'slamShatter',shape:'circle',x:e.x,y:e.y,r:V.slamShatterWave.radius,born:now,armAt:now,nextAt:now,ticksLeft:1,until:now+220,power:V.slamShatterWave.power,base:this.skillBase(p,mod,sk,now),hitIds:new Set(),aug:true});
      if ((sk.slamShatterRefund||0)<V.slamShatterWave.maxRefundMs) {sk.slamShatterRefund=(sk.slamShatterRefund||0)+V.slamShatterWave.refundMs;sk.refunds.push({id:'slam',ms:V.slamShatterWave.refundMs});}
    }
    if (own.wallResonancePulse&&this.icd(sk,'wallResonancePulse',V.wallResonancePulse.icdMs,now)) {
      for (const w of this.walls) if (w.owner===id&&now<w.until) this.zones.push({id:`z-${++this.sequence}`,owner:id,skill:'swordWall',look:'ringBurst',tag:'wallResonance',shape:'circle',x:w.cx,y:w.cy,r:V.wallResonancePulse.radius,born:now,armAt:now,nextAt:now,ticksLeft:1,until:now+220,power:V.wallResonancePulse.power,base:this.skillBase(p,mod,sk,now),hitIds:new Set(),aug:true});
    }
    if (own.giantSeismicHits&&ctx.skill&&ctx.skill.giant) {
      sk.giantHitCount=(sk.giantHitCount||0)+1;
      if (sk.giantHitCount>=V.giantSeismicHits.hitsPerProc&&this.icd(sk,'giantSeismicHits',V.giantSeismicHits.icdMs,now)) {
        sk.giantHitCount=0;
        this.zones.push({id:`z-${++this.sequence}`,owner:id,skill:'giant',look:'ringBurst',tag:'giantSeismic',shape:'circle',x:p.x,y:p.y,r:V.giantSeismicHits.radius,born:now,armAt:now,nextAt:now,ticksLeft:1,until:now+260,power:V.giantSeismicHits.power,base:this.skillBase(p,mod,sk,now),status:{stun:V.giantSeismicHits.stunMs},hitIds:new Set(),aug:true});
      }
    }
    if (own.twinResonanceWave&&ctx.skill&&ctx.skill.twin) {
      sk.twinHitCount=(sk.twinHitCount||0)+1;
      if (sk.twinHitCount>=V.twinResonanceWave.hitsPerProc&&this.icd(sk,'twinResonanceWave',V.twinResonanceWave.icdMs,now)) {
        sk.twinHitCount=0;const shared=new Set(),v=V.twinResonanceWave;
        for (const ang of [0,Math.PI/2,Math.PI,Math.PI*1.5]) this.zones.push({id:`z-${++this.sequence}`,owner:id,skill:'twinBlade',look:'thrust',tag:'twinResWave',shape:'line',x:p.x,y:p.y,angle:ang,len:v.len,w:v.width,born:now,armAt:now,nextAt:now,ticksLeft:1,until:now+220,power:v.power,base:this.skillBase(p,mod,sk,now),hitIds:shared,aug:true});
      }
    }
    if (own.healVitalEdge&&sk.healUntil>now) factor*=1+V.healVitalEdge.swordDamage;
    if (own.comboBladeVeilBlink&&sk.veilUntil>now&&ctx.skill&&ctx.skill.dash) factor*=1+V.comboBladeVeilBlink.blinkDamage;
    if (own.comboBloodFuelBlink&&sk.bloodFuelUntil>now&&ctx.skill&&ctx.skill.dash) factor*=1+V.comboBloodFuelBlink.blinkDamage;
    if (own.comboExhaustBlink&&ctx.skill&&ctx.skill.dash) {
      if (e.exhaustUntil>now) {
        factor*=1+V.comboExhaustBlink.blinkBonus;
        if (!sk.exhaustBlinkRefunded) {sk.exhaustBlinkRefunded=true;sk.refunds.push({id:'exhaust',ms:V.comboExhaustBlink.exhaustRefundMs});}
      }
      e.exhaustUntil=Math.max(e.exhaustUntil||0,now+V.comboExhaustBlink.exhaustMs);
      e.exhaustBy=id;
    }
    if (own.bloodFuelBerserk&&sk.bloodFuelUntil>now) {
      const hpRatio=Math.max(V.bloodFuelBerserk.minHpRatio,Math.min(1,(p.hp||0)/Math.max(1,H(p))));
      factor*=1+((1-hpRatio)/(1-V.bloodFuelBerserk.minHpRatio))*V.bloodFuelBerserk.maxExtraDamage;
    }
    if (own.decoyBackstab&&this.decoys.some(d=>d.owner===id&&d.until>now&&d.hp>0)) factor*=1+V.decoyBackstab.swordBonus;
    if (own.decoyBackstab&&this.decoys.some(d=>d.owner===id&&d.until>now&&d.hp>0&&near(d,e)<=V.decoyBackstab.radius)) factor*=1+V.decoyBackstab.vuln;
    if (own.veilChillRim&&sk.veilUntil>now) {e.slowUntil=Math.max(e.slowUntil||0,now+V.veilChillRim.durationMs);e.slowFactor=Math.min(e.slowFactor||1,V.veilChillRim.slow);}
    if (own.veilHitRefund&&sk.veilUntil>now&&(sk.veilHitRefund||0)<V.veilHitRefund.maxRefundMs) {sk.veilHitRefund=(sk.veilHitRefund||0)+V.veilHitRefund.refundMs;sk.refunds.push({id:'bladeVeil',ms:V.veilHitRefund.refundMs});}
    if (own.exhaustDrainTouch&&e.exhaustUntil>now&&this.icd(sk,'exhaustDrainTouch',V.exhaustDrainTouch.icdMs,now)) {
      const hpMax=H(p),amt=Math.round(hpMax*V.exhaustDrainTouch.healPct*(mod.healScale||1));
      if (amt>0) p.hp=Math.min(hpMax,(p.hp||0)+amt);
    }
    if (own.reverseLacerate&&ctx.skill&&ctx.skill.reverse) {
      if (e.bleedUntil>now) factor*=V.reverseLacerate.bleedBonusMult;
      this.bleed(e,id,Math.max(1,Math.round(this.skillBase(p,mod,sk,now)*V.reverseLacerate.bleedPower)),now,V.reverseLacerate.bleedMs,false,'reverseLacerate');
    }
    if (own.accelOverheat&&ctx.skill&&ctx.skill.accel) {
      this.applyStatus(e,{burn:[V.accelOverheat.burnPower,V.accelOverheat.burnMs]},now,id,this.skillBase(p,mod,sk,now));
    }
    if (own.comboAccelTwin&&ctx.skill&&ctx.skill.accel&&ctx.skill.twinBlade) factor*=1+V.comboAccelTwin.swordBonus;
    // 박자 걷기: every sword hit deals +50% for 1.5s after casting dash.
    if (sk.beat&&now<sk.beat.until) factor+=sk.beat.power;
    // 연쇄 돌입: a dash that connects comes straight back; the chain length is capped so
    // the stacked dash invulnerability can never run forever.
    if (own.chainRush&&ctx.main&&ctx.skill.dash) {
      const chain=sk.rushChain||0;
      if (own.endlessRush) factor*=1+chain*V.endlessRush.damage;
      if (!sk.rushHit&&chain<(own.endlessRush?V.endlessRush.maxChains:V.chainRush.maxChains)) {
        sk.rushHit=true;sk.rushHitAt=now;
        sk.refunds.push({id:'blink',ms:V.chainRush.refundMs});sk.free=sk.free||{};sk.free.blink=true;
      }
    }
    if (own.dashRefund&&ctx.main&&ctx.skill.dash&&sk.dashRefundSeen&&!sk.dashRefundSeen.has(e.id)) {
      const v=V.dashRefund,n=sk.dashRefundSeen.size;
      sk.dashRefundSeen.add(e.id);
      const before=1-Math.pow(1-v.perHit,n),after=Math.min(v.max,1-Math.pow(1-v.perHit,n+1));
      if (after>before) sk.refunds.push({id:'blink',pct:(after-before)/(1-before)});
    }
    // weakSpot's crit chance joins the shared crit roll in enemies.js attack().
    if (own.balance&&sk.balanceReady&&this.icd(sk,'balance',V.balance.intervalMs,now)) {sk.balanceReady=false;ctx.extra+=V.balance.power;}
    if (own.healToHarm&&now<(sk.harmUntil||0)) factor*=V.healToHarm.damage;
    if (own.savedMana&&(now%V.savedMana.cycleMs)>=V.savedMana.lockMs) factor*=V.savedMana.damage;
    if (own.slowReverse&&ctx.main&&sk.slowLoad&&sk.slowLoad.left>0&&now<sk.slowLoad.until) {
      sk.slowLoad.left--;
      this.applyStatus(e,{slow:[sk.slowLoad.factor,V.slowReverse.slowMs]},now,id,0);
    }
    if (own.frostlet&&ctx.main&&this.icd(sk,'frostlet',V.frostlet.intervalMs,now)) this.applyStatus(e,{slow:[V.frostlet.slow,V.frostlet.slowMs]},now,id,0);
    if (own.xF08&&ctx.blade==='main'&&e.iceBreak?.[id]>now) {
      ctx.extra+=V.xF08.power;
      ctx.after.push(landed=>{
        if (!landed) return;
        delete e.iceBreak[id];
        this.addRenderZone('xF08','iceBreak',e,now,240,{owner:id,look:'iceBreak',r:e.r});
      });
    }
    if (own.xQ02&&ctx.main&&ctx.thrust) {
      if (own.pullStitches) this.batch32Stitch(e,id,ctx,now);
      ctx.after.push(landed=>{
        if (landed&&e.hp>0) this.bleed(e,id,Math.round(ctx.base*V.xQ02.power),now,V.xQ02.durationMs);
      });
    }
    if (own.glance&&ctx.main&&ctx.inner&&this.icd(sk,'glance',V.glance.intervalMs,now)) this.giveShield({sk,player,now},V.glance.shield*H(player),V.glance.shieldMs);
    if (ctx.main&&ctx.tip&&own.tipWatch&&++sk.tipHits>=V.tipWatch.hits) {sk.tipHits=0;sk.tipBuffReady=true;}
    if (own.kindling) {const k=e.kindle&&e.kindle.by===id?e.kindle:{by:id,n:0,at:0};k.n++;if (k.n>=V.kindling.hits&&now>=k.at){k.n=0;k.at=now+V.kindling.cooldownMs;this.burn(e,id,Math.max(1,Math.round(ctx.base*V.kindling.power)),now);}e.kindle=k;}
    if (own.codeEcho&&this.icd(sk,'codeEcho',V.codeEcho.intervalMs,now)) {
      const v=V.codeEcho;
      this.zones.push({id:`z-${++this.sequence}`,owner:id,skill:'codeEcho',look:'synAnomalyGlitch',tag:'codeEcho',shape:'circle',x:e.x,y:e.y,r:v.radius,born:now,armAt:now+v.delayMs,nextAt:now+v.delayMs,ticksLeft:1,until:now+v.delayMs+260,power:v.power,base:ctx.base,hitIds:new Set(),aug:true,warn:true});
    }
    if (own.rainbowKing&&now>=(sk.rainbowPauseUntil||0)&&++sk.sevenHits>=V.rainbowKing.hits) {
      const rk=V.rainbowKing;
      sk.sevenHits=0;
      const pick=Math.floor(this.random()*7);
      if (pick===0) {
        this.zones.push({id:`z-${++this.sequence}`,owner:id,skill:'rainbowKing',look:'rainbowKing',shape:'circle',x:player.x,y:player.y,r:rk.novaRadius,born:now,armAt:now,nextAt:now,ticksLeft:1,until:now+300,power:rk.novaPower,push:rk.novaPush,base:ctx.base,hitIds:new Set(),aug:true});
      } else if (pick===1) {
        sk.buffs.push({dmg:rk.damage,steal:0,until:now+rk.durationMs});
        sk.rainbowPauseUntil=now+rk.durationMs;
        sk.flags.rainbowSpin=rk.durationMs;
      } else if (pick===2) {
        this.giveHeal({sk,player,mod,now},rk.heal*H(player));
        this.giveShield({sk,player,now},rk.shield*H(player),rk.durationMs);
        sk.flags.rainbowSpeed=rk.durationMs;
      } else if (pick===3) {
        this.enemies.filter(o=>!(o.spawnUntil>now)&&!(o.invulnUntil>now)&&o.hp>0&&near(o,player)<rk.boltRange+o.r).sort((a,b)=>near(a,player)-near(b,player)).slice(0,rk.boltCount)
          .forEach(o=>this.damageEnemy(o,Math.round(ctx.base*rk.boltPower),id,{flags:{lightning:true,aug:'rainbowKing',fromX:player.x,fromY:player.y}},now));
      } else if (pick===4) {
        this.zones.push({id:`z-${++this.sequence}`,owner:id,skill:'bladeRain',look:'bladeRain',tag:'rain',shape:'circle',x:player.x,y:player.y,r:rk.rainRadius,born:now,armAt:now,nextAt:now,every:rk.rainIntervalMs,ticksLeft:rk.rainTicks,until:now+rk.durationMs,power:rk.rainPower,base:ctx.base,status:{slow:[rk.rainSlow,rk.rainSlowMs]},hitIds:new Set(),aug:true,follow:true});
      } else if (pick===5) {
        sk.activeUntil=sk.activeUntil||{};sk.activeUntil.giantRainbow=now+rk.durationMs;
        sk.rainbowPauseUntil=now+rk.durationMs;
        sk.flags.giantRainbow=rk.durationMs;
      } else {
        const baseA=Number.isFinite(player.sw_angle)?player.sw_angle:0;
        for (let k=-3;k<=3;k++) {
          this.addZone(ctx,'needleRain',{look:'needleRain',tag:'needle'+((k+3)%5),shape:'line',at:'self',len:rk.needleLength,
            w:rk.needleWidth,power:rk.needlePower,push:rk.needlePush},{angle:baseA+k*rk.needleSpread*Math.PI/180,aug:true});
        }
      }
      sk.flags.rainbowProc=pick+1;
    }
    factor*=this.batch30Strike(player,sk,mod,e,ctx,now);
    factor*=this.batch31Strike(player,sk,mod,e,ctx,now);
    factor*=this.batch32Strike(player,sk,mod,e,ctx,now);
    factor*=this.batch33Strike(player,sk,mod,e,ctx,now);
    if (own.comboRhythm&&ctx.main) {
      const seen=sk.rhythmAt||(sk.rhythmAt=new Map()),last=seen.get(e.id);
      if (last!==undefined&&now-last<=V.comboRhythm.windowMs) sk.flags.rhythm=(sk.flags.rhythm||0)+1;
      seen.set(e.id,now);
      if (seen.size>64) for (const [k,t] of seen) if (now-t>V.comboRhythm.windowMs) seen.delete(k);
    }
    if (own.frictionHeat&&ctx.main&&(sk.heatHits=(sk.heatHits||0)+1)>=V.frictionHeat.hits) {
      const v=V.frictionHeat;
      sk.heatHits=0;
      this.zones.push(this.demoBlast({id:`z-${++this.sequence}`,owner:id,skill:'emberBloom',look:'emberBloom',tag:'ember',shape:'circle',x:e.x,y:e.y,r:v.radius,born:now,armAt:now,nextAt:now,ticksLeft:1,until:now+300,power:v.power,base:ctx.base,
        status:{burn:[v.burn,v.burnMs]},hitIds:new Set(),aug:true},now));
    }
    if (own.refluxBlade&&ctx.main&&!ctx.skill.reflux&&now>=(sk.refluxLockUntil||0)&&(sk.refluxHits=(sk.refluxHits||0)+1)>=V.refluxBlade.hits) {
      sk.refluxHits=0;sk.refluxLockUntil=now+V.refluxBlade.rewindMs*2+REFLUX_LATENCY_MS;sk.flags.reflux=1;
    }
    if (own.straightLunge&&ctx.main&&now>=(sk.lungeAt||0)) {
      sk.lungeAt=now+V.straightLunge.intervalMs;sk.flags.lunge=V.straightLunge.reachMs;factor*=V.straightLunge.damage;
    }
    if (own.voidSlash&&ctx.main&&ctx.skill.voidReady&&ctx.skill.voidToken>(state.voidUsed||0)) {
      const v=V.voidSlash;
      state.voidUsed=ctx.skill.voidToken;
      this.zones.push({id:`z-${++this.sequence}`,owner:id,skill:'voidSlash',look:'voidSlash',shape:'line',x:player.x,y:player.y,angle:Math.atan2(-Math.cos(ctx.angle),-Math.sin(ctx.angle)),len:v.length,w:v.width,born:now,armAt:now,nextAt:now,ticksLeft:1,until:now+300,power:v.power,base:ctx.base,hitIds:new Set(),aug:true});
    }
    if (ctx.main) {
      sk.hits++;
      if (own.luckySeven&&(sk.lucky=(sk.lucky||0)+1)>=V.luckySeven.hits) {sk.lucky=0;factor*=V.luckySeven.damage;}
      if (own.nebula&&sk.hits%V.nebula.hits===0&&this.icd(sk,'nebula',V.nebula.intervalMs,now)) {sk.nebulaUntil=now+V.nebula.durationMs;sk.flags.nebula=V.nebula.durationMs;}
      sk.distinct=sk.distinct.filter(d=>now-d.at<V.turnEconomy.windowMs);
      if (!sk.distinct.some(d=>d.id===e.id)) sk.distinct.push({id:e.id,at:now});
      if (own.turnEconomy&&new Set(sk.distinct.map(d=>d.id)).size>=V.turnEconomy.targets&&this.icd(sk,'turn',V.turnEconomy.intervalMs,now)) {sk.distinct=[];sk.refunds.push({longest:true,ms:V.turnEconomy.refundMs});}
    }
    this.batch17Strike(player,sk,mod,e,ctx,now);
    this.batch19Strike(player,sk,mod,e,ctx,now);
    this.batch20Strike(player,sk,mod,e,ctx,now);
    this.batch21Strike(player,sk,mod,e,ctx,now);
    factor*=this.batch24Strike(id,mod,e,ctx,now);
    // A periodic blood seal triggers on the next direct sword hit.
    if (ctx.main&&e.seal&&e.seal.by===id&&e.seal.until>now&&++e.seal.hits>=e.seal.need) {
      const s=e.seal;e.seal=null;
      ctx.after.push(()=>{
        const amount=Math.round(s.base*s.power);
        this.damageEnemy(e,amount,id,{flags:{skill:'bloodSeal'}},now);
        if(s.heal)this.giveHeal({sk,player,mod,now},H(player)*s.heal);
      });
    }
    return factor;
  },
  // Everything a /enemy/attack response carries for the expansion.
  attackExtras(player,state,mod,result,now,nonVampExtra=0){
    const id=String(player._id),sk=this.sk(state),own=mod.own,h=H(player);
    const ctx={player,sk,mod,now,id};
    let heal=sk.pendingHeal||0;sk.pendingHeal=0;
    if (own.veilRazorAura&&now<(sk.veilUntil||0)&&now>=(sk.veilAuraAt||0)) {
      sk.veilAuraAt=now+V.veilRazorAura.everyMs;
      this.zones.push({id:`z-${++this.sequence}`,owner:id,skill:'bladeVeil',look:'ringBurst',tag:'veilRazorAura',shape:'circle',x:player.x,y:player.y,r:V.veilRazorAura.radius,born:now,armAt:now,nextAt:now,ticksLeft:1,until:now+200,power:V.veilRazorAura.power,base:this.skillBase(player,mod,sk,now),status:{bleed:[V.veilRazorAura.bleedPower,V.veilRazorAura.bleedMs]},hitIds:new Set(),aug:true});
    }
    if (own.accelPhantomOrbit&&player.skillState?.fast&&now>=(sk.accelOrbitAt||0)) {
      const gap=Math.max(400,Math.min(1200,Math.round(2/Math.max(1,mod.spinSpeed||1)*1000)));
      sk.accelOrbitAt=now+gap;
      const active=this.zones.filter(z=>z.owner===id&&z.tag==='accelPhantom'&&z.until>now);
      if (active.length>=V.accelPhantomOrbit.maxZones) active[0].until=now;
      const v=V.accelPhantomOrbit;
      this.zones.push({id:`z-${++this.sequence}`,owner:id,skill:'accel',look:'ringBurst',tag:'accelPhantom',shape:'circle',x:player.x,y:player.y,r:v.radius,born:now,armAt:now,nextAt:now,ticksLeft:Math.round(v.durationMs/v.everyMs),every:v.everyMs,until:now+v.durationMs,power:v.power,base:this.skillBase(player,mod,sk,now),hitIds:new Set(),aug:true});
    }
    if (own.igniteFireTrail&&now<(state.igniteUntil||0)) {
      if (!sk.fireTrailPos) sk.fireTrailPos={x:player.x,y:player.y};
      if (Math.hypot(player.x-sk.fireTrailPos.x,player.y-sk.fireTrailPos.y)>=V.igniteFireTrail.spacing) {
        sk.fireTrailPos={x:player.x,y:player.y};
        const active=this.zones.filter(z=>z.owner===id&&z.tag==='fireTrail'&&z.until>now);
        if (active.length>=V.igniteFireTrail.maxSegments) active[0].until=now;
        const v=V.igniteFireTrail;
        this.zones.push({id:`z-${++this.sequence}`,owner:id,skill:'ignite',look:'emberField',tag:'fireTrail',shape:'circle',x:player.x,y:player.y,r:v.radius,born:now,armAt:now,nextAt:now,ticksLeft:Math.round(v.durationMs/v.everyMs),every:v.everyMs,until:now+v.durationMs,power:v.power,base:this.skillBase(player,mod,sk,now),status:{burn:[0.3,3000]},hitIds:new Set(),fire:true,aug:true});
      }
    }
    if (own.ghostAutoPhase&&now<(sk.ghostUntil||0)&&this.icd(sk,'ghostAutoHeal',1000,now)) heal+=Math.round(h*V.ghostAutoPhase.healPerSec*mod.healScale);
    if (own.bloodFuelCrimsonLord&&now<(sk.bloodFuelUntil||0)&&sk.dealt>0) sk.crimsonLordPool=(sk.crimsonLordPool||0)+sk.dealt*V.bloodFuelCrimsonLord.storeShare;
    if (own.bloodFuelPerpetualEngine) {
      if (now>=(sk.bloodFuelUntil||0)&&sk.dealt>0) heal+=Math.round(sk.dealt*V.bloodFuelPerpetualEngine.passiveLifesteal*mod.healScale);
      if (now<(sk.bloodFuelUntil||0)&&this.icd(sk,'perpetualLance',V.bloodFuelPerpetualEngine.everyMs,now)) {
        const v=V.bloodFuelPerpetualEngine,t=this.enemies.filter(e=>!(e.spawnUntil>now)&&!(e.invulnUntil>now)&&e.hp>0&&Math.hypot(e.x-player.x,e.y-player.y)<=v.lanceRange+e.r).sort((a,b)=>Math.hypot(a.x-player.x,a.y-player.y)-Math.hypot(b.x-player.x,b.y-player.y))[0];
        if (t) {const ang=Math.atan2(t.y-player.y,t.x-player.x),shared=new Set();for (const k of [-0.15,0,0.15]) this.zones.push({id:`z-${++this.sequence}`,owner:id,skill:'bloodFuel',look:'thrust',tag:'bloodLance',shape:'line',x:player.x,y:player.y,angle:ang+k,len:v.lanceRange,w:v.lanceWidth,born:now,armAt:now,nextAt:now,ticksLeft:1,until:now+220,power:v.lancePower,base:this.skillBase(player,mod,sk,now),hitIds:shared,aug:true});}
      }
    }
    if (own.healEternalSpring) {
      if (now<(sk.healUntil||0)&&this.icd(sk,'eternalSpring',V.healEternalSpring.tickMs,now)) {
        const v=V.healEternalSpring;
        for (const s of this.projectiles) if (s.owner==='enemy'&&s.until>now&&!s.unblockable&&Math.hypot(s.x-player.x,s.y-player.y)<=v.auraRadius) this.clearShot(s,id,now);
        this.zones.push({id:`z-${++this.sequence}`,owner:id,skill:'heal',look:'ringBurst',tag:'eternalSpring',shape:'circle',x:player.x,y:player.y,r:v.auraRadius,born:now,armAt:now,nextAt:now,ticksLeft:1,until:now+200,power:v.auraPower,base:this.skillBase(player,mod,sk,now),hitIds:new Set(),aug:true});
      }
      if (now>=(sk.healUntil||0)&&this.icd(sk,'eternalSpringPassive',1000,now)) heal+=Math.round(h*V.healEternalSpring.passiveHealPerSec*mod.healScale);
    }
    if (own.exhaustCurseDomain&&now<(sk.exhaustDomainUntil||0)&&now>=(sk.exhaustDomainAt||0)) {
      const v=V.exhaustCurseDomain;sk.exhaustDomainAt=now+v.everyMs;
      for (const e of this.enemies) if (e.hp>0&&Math.hypot(e.x-player.x,e.y-player.y)<=v.radius+e.r) {e.exhaustUntil=Math.max(e.exhaustUntil||0,now+1200);e.exhaustBy=id;}
      this.zones.push({id:`z-${++this.sequence}`,owner:id,skill:'exhaust',look:'ringBurst',tag:'exhaustDomain',shape:'circle',x:player.x,y:player.y,r:v.radius,born:now,armAt:now,nextAt:now,ticksLeft:1,until:now+200,power:v.power,base:this.skillBase(player,mod,sk,now),hitIds:new Set(),aug:true});
    }
    if (own.veilCitadelStorm) {
      if (now<(sk.veilUntil||0)) {
        const v=V.veilCitadelStorm;
        for (const s of this.projectiles) if (s.owner==='enemy'&&s.until>now&&!s.unblockable&&Math.hypot(s.x-player.x,s.y-player.y)<=70+(s.r||8)) {
          s.owner='player';s.sourceId=id;s.vx=-s.vx*v.reflectSpeed;s.vy=-s.vy*v.reflectSpeed;
          s.damage=Math.max(1,Math.round(this.skillBase(player,mod,sk,now)*v.reflectPower));s.until=now+v.flightMs;
        }
      } else if (this.icd(sk,'veilCitadelPassive',V.veilCitadelStorm.passiveEveryMs,now)) {
        this.giveShield(ctx,V.veilCitadelStorm.passiveShield*h,V.veilCitadelStorm.passiveShieldMs,'veilCitadel');
      }
    }
    if (own.igniteSolarBlade&&now<(state.igniteUntil||0)&&this.icd(sk,'igniteSolarAura',V.igniteSolarBlade.auraEveryMs,now)) {
      this.zones.push({id:`z-${++this.sequence}`,owner:id,skill:'ignite',look:'ringBurst',tag:'solarAura',shape:'circle',x:player.x,y:player.y,r:V.igniteSolarBlade.auraRadius,born:now,armAt:now,nextAt:now,ticksLeft:1,until:now+200,power:V.igniteSolarBlade.auraPower,base:this.skillBase(player,mod,sk,now),status:{burn:[0.3*V.igniteSolarBlade.burnMult,3000]},hitIds:new Set(),fire:true,aug:true});
    }
    if (own.igniteSupernova&&(sk.supernovaHeat||0)>=V.igniteSupernova.threshold&&this.icd(sk,'igniteSupernova',V.igniteSupernova.icdMs,now)) {
      sk.supernovaHeat-=V.igniteSupernova.threshold;
      const v=V.igniteSupernova,shared=new Set(),base=this.skillBase(player,mod,sk,now);
      this.zones.push({id:`z-${++this.sequence}`,owner:id,skill:'ignite',look:'ringBurst',tag:'supernova',shape:'circle',x:player.x,y:player.y,r:v.radius,born:now,armAt:now,nextAt:now,ticksLeft:1,until:now+260,power:v.power,base,status:{stun:v.stunMs},hitIds:shared,fire:true,aug:true});
      const hotEnemy=this.enemies.filter(e=>!(e.spawnUntil>now)&&!(e.invulnUntil>now)&&e.hp>0&&e.burnUntil>now).sort((a,b)=>b.hp-a.hp)[0];
      if (hotEnemy) this.zones.push({id:`z-${++this.sequence}`,owner:id,skill:'ignite',look:'ringBurst',tag:'supernova',shape:'circle',x:hotEnemy.x,y:hotEnemy.y,r:v.radius,born:now,armAt:now,nextAt:now,ticksLeft:1,until:now+260,power:v.power,base,status:{stun:v.stunMs},hitIds:shared,fire:true,aug:true});
    }
    if (own.ghostPhantomLord) {
      if (now<(sk.ghostUntil||0)&&this.icd(sk,'phantomLordBlades',V.ghostPhantomLord.everyMs,now)) {
        const v=V.ghostPhantomLord,targets=this.enemies.filter(e=>!(e.spawnUntil>now)&&!(e.invulnUntil>now)&&e.hp>0&&Math.hypot(e.x-player.x,e.y-player.y)<=v.range+e.r).sort((a,b)=>Math.hypot(a.x-player.x,a.y-player.y)-Math.hypot(b.x-player.x,b.y-player.y)).slice(0,v.targets);
        const dmg=Math.max(1,Math.round(this.skillBase(player,mod,sk,now)*v.power));
        for (const e of targets) {this.damageEnemy(e,dmg,id,{flags:{aug:'ghostPhantomLord'}},now);e.stunUntil=Math.max(e.stunUntil||0,now+v.stunMs);}
      }
      if (now>=(sk.ghostUntil||0)&&this.icd(sk,'phantomPassive',V.ghostPhantomLord.passiveIcdMs,now)) sk.ghostUntil=now+V.ghostPhantomLord.passiveMs;
    }
    if (own.healRadiantBlades&&now<(sk.healUntil||0)&&this.icd(sk,'healRadiantBlades',400,now)) {
      this.zones.push({id:`z-${++this.sequence}`,owner:id,skill:'heal',look:'ringBurst',tag:'healRadiantBlade',shape:'circle',x:player.x,y:player.y,r:185,born:now,armAt:now,nextAt:now,ticksLeft:1,until:now+180,power:V.healRadiantBlades.bladePower,base:this.skillBase(player,mod,sk,now),hitIds:new Set(),aug:true});
    }
    if (own.bloodFuelCrimsonBlades&&now<(sk.bloodFuelUntil||0)&&this.icd(sk,'crimsonBlades',400,now)) {
      this.zones.push({id:`z-${++this.sequence}`,owner:id,skill:'bloodFuel',look:'ringBurst',tag:'crimsonBlades',shape:'circle',x:player.x,y:player.y,r:185,born:now,armAt:now,nextAt:now,ticksLeft:1,until:now+180,power:V.bloodFuelCrimsonBlades.power,base:this.skillBase(player,mod,sk,now),status:{slow:[V.bloodFuelCrimsonBlades.slow,V.bloodFuelCrimsonBlades.slowMs]},hitIds:new Set(),aug:true});
    }
    if (own.veilOrbitBlades&&now<(sk.veilUntil||0)&&this.icd(sk,'veilOrbitBlades',350,now)) {
      this.zones.push({id:`z-${++this.sequence}`,owner:id,skill:'bladeVeil',look:'ringBurst',tag:'veilOrbit',shape:'circle',x:player.x,y:player.y,r:175,born:now,armAt:now,nextAt:now,ticksLeft:1,until:now+180,power:V.veilOrbitBlades.power,base:this.skillBase(player,mod,sk,now),hitIds:new Set(),aug:true});
    }
    if (own.veilBladeBarrage&&now<(sk.veilUntil||0)&&this.icd(sk,'veilBladeBarrage',V.veilBladeBarrage.everyMs,now)) {
      const v=V.veilBladeBarrage,t=this.enemies.filter(e=>!(e.spawnUntil>now)&&!(e.invulnUntil>now)&&e.hp>0&&Math.hypot(e.x-player.x,e.y-player.y)<=500+e.r).sort((a,b)=>Math.hypot(a.x-player.x,a.y-player.y)-Math.hypot(b.x-player.x,b.y-player.y))[0];
      if (t) {
        const ang=Math.atan2(t.y-player.y,t.x-player.x),shared=new Set();
        for (const k of [-0.5,0.5]) this.zones.push({id:`z-${++this.sequence}`,owner:id,skill:'bladeVeil',look:'thrust',tag:'veilBarrage',shape:'line',x:player.x,y:player.y,angle:ang+k*v.spreadDeg*Math.PI/180,len:v.len,w:v.width,born:now,armAt:now,nextAt:now,ticksLeft:1,until:now+220,power:v.power,base:this.skillBase(player,mod,sk,now),hitIds:shared,aug:true});
      }
    }
    if (own.exhaustMiasmaAura&&now<(sk.exhaustMiasmaUntil||0)) {
      const v=V.exhaustMiasmaAura;
      for (const s of this.projectiles) if (s.owner==='enemy'&&s.until>now&&!s.miasmaSlowed&&Math.hypot(s.x-player.x,s.y-player.y)<=v.radius) {s.miasmaSlowed=true;s.vx*=v.shotSlow;s.vy*=v.shotSlow;}
      if (now>=(sk.exhaustMiasmaAt||0)) {
        sk.exhaustMiasmaAt=now+v.everyMs;
        for (const e of this.enemies) if (e.hp>0&&Math.hypot(e.x-player.x,e.y-player.y)<=v.radius+e.r) {e.exhaustUntil=Math.max(e.exhaustUntil||0,now+1000);e.exhaustBy=id;}
        this.zones.push({id:`z-${++this.sequence}`,owner:id,skill:'exhaust',look:'ringBurst',tag:'exhaustMiasma',shape:'circle',x:player.x,y:player.y,r:v.radius,born:now,armAt:now,nextAt:now,ticksLeft:1,until:now+200,power:v.power,base:this.skillBase(player,mod,sk,now),hitIds:new Set(),aug:true});
      }
    }
    if (own.decoyVortexDoll||own.decoyBulletSponge||own.decoyMarchingGolem) {
      for (const d of this.decoys) if (d.owner===id&&d.until>now&&d.hp>0) {
        if (own.decoyMarchingGolem) {
          const v=V.decoyMarchingGolem,t=this.enemies.filter(e=>!(e.spawnUntil>now)&&!(e.invulnUntil>now)&&e.hp>0).sort((a,b)=>Math.hypot(a.x-d.x,a.y-d.y)-Math.hypot(b.x-d.x,b.y-d.y))[0];
          if (t) {const dist=Math.hypot(t.x-d.x,t.y-d.y)||1;if (dist>40) {d.x+=(t.x-d.x)/dist*12;d.y+=(t.y-d.y)/dist*12;}}
          if (!d.golemAt||now>=d.golemAt) {
            d.golemAt=now+v.everyMs;
            this.zones.push({id:`z-${++this.sequence}`,owner:id,skill:'decoy',look:'ringBurst',tag:'golemSlam',shape:'circle',x:d.x,y:d.y,r:v.radius,born:now,armAt:now,nextAt:now,ticksLeft:1,until:now+240,power:v.power,base:this.skillBase(player,mod,sk,now),status:{stun:v.stunMs},hitIds:new Set(),aug:true});
          }
        }
        if (own.decoyVortexDoll&&(!d.vortexAt||now>=d.vortexAt)) {
          const v=V.decoyVortexDoll;d.vortexAt=now+v.everyMs;
          for (const e of this.enemies) if (e.hp>0&&e.tier!=='boss'&&!e.fixed&&Math.hypot(e.x-d.x,e.y-d.y)<=v.radius+e.r) {
            const dx=d.x-e.x,dy=d.y-e.y,dist=Math.hypot(dx,dy)||1;
            e.pushVx=(e.pushVx||0)+dx/dist*v.pull;e.pushVy=(e.pushVy||0)+dy/dist*v.pull;
          }
          this.zones.push({id:`z-${++this.sequence}`,owner:id,skill:'decoy',look:'ringBurst',tag:'decoyVortex',shape:'circle',x:d.x,y:d.y,r:v.radius,born:now,armAt:now,nextAt:now,ticksLeft:1,until:now+240,power:v.power,base:this.skillBase(player,mod,sk,now),status:{stun:v.stunMs},hitIds:new Set(),aug:true});
        }
        if (own.decoyBulletSponge) {
          const v=V.decoyBulletSponge;
          for (const s of this.projectiles) if (s.owner==='enemy'&&s.until>now&&!s.unblockable&&Math.hypot(s.x-d.x,s.y-d.y)<=v.attractRadius) {
            if (Math.hypot(s.x-d.x,s.y-d.y)<=32+(s.r||8)) {this.clearShot(s,id,now);d.spongeCharges=Math.min(v.maxCharges,(d.spongeCharges||0)+1);}
            else {const spd=Math.hypot(s.vx,s.vy)||200,ang=Math.atan2(d.y-s.y,d.x-s.x);s.vx=Math.cos(ang)*spd;s.vy=Math.sin(ang)*spd;}
          }
          if ((!d.spongeAt||now>=d.spongeAt)&&(d.spongeCharges||0)>0) {
            d.spongeAt=now+v.everyMs;
            const t=this.enemies.filter(e=>!(e.spawnUntil>now)&&!(e.invulnUntil>now)&&e.hp>0&&Math.hypot(e.x-d.x,e.y-d.y)<=v.range+e.r).sort((a,b)=>Math.hypot(a.x-d.x,a.y-d.y)-Math.hypot(b.x-d.x,b.y-d.y))[0];
            if (t) this.zones.push({id:`z-${++this.sequence}`,owner:id,skill:'decoy',look:'thrust',tag:'decoyBeam',shape:'line',x:d.x,y:d.y,angle:Math.atan2(t.y-d.y,t.x-d.x),len:v.range,w:v.width,born:now,armAt:now,nextAt:now,ticksLeft:1,until:now+220,power:d.spongeCharges*v.powerPerCharge,base:this.skillBase(player,mod,sk,now),hitIds:new Set(),aug:true});
            d.spongeCharges=0;
          }
        }
      }
    }
    if (sk.hot&&sk.hot.left>0&&now>=sk.hot.nextAt) {
      sk.hot.left--;sk.hot.nextAt+=(sk.hot.stepMs||1000);
      const pct=sk.hot.left===0?sk.hot.last:sk.hot.pct;
      heal+=Math.round(pct*h*mod.healScale);
      if (sk.hot.skill==='heal'&&own.healBulletPurge) {
        let cleared=0;
        for (const s of this.projectiles) if (s.owner==='enemy'&&s.until>now&&!s.unblockable&&Math.hypot(s.x-player.x,s.y-player.y)<=V.healBulletPurge.clearRadius) {this.clearShot(s,id,now);cleared++;}
        if (cleared>0) {
          const addPct=Math.min(V.healBulletPurge.maxShield-(sk.healPurgeShield||0),cleared*V.healBulletPurge.shieldPerClear);
          if (addPct>0) {sk.healPurgeShield=(sk.healPurgeShield||0)+addPct;this.giveShield(ctx,addPct*h,V.healBulletPurge.shieldMs,'healBulletPurge');}
        }
      }
      if (sk.hot.skill==='heal'&&own.healBeamSmite) {
        const v=V.healBeamSmite,targets=this.enemies.filter(e=>!(e.spawnUntil>now)&&!(e.invulnUntil>now)&&e.hp>0&&Math.hypot(e.x-player.x,e.y-player.y)<=v.range+e.r).sort((a,b)=>Math.hypot(a.x-player.x,a.y-player.y)-Math.hypot(b.x-player.x,b.y-player.y)).slice(0,v.targets);
        const dmg=Math.max(1,Math.round(this.skillBase(player,mod,sk,now)*v.power));
        for (const e of targets) {this.damageEnemy(e,dmg,id,{flags:{aug:'healBeamSmite'}},now);e.stunUntil=Math.max(e.stunUntil||0,now+v.stunMs);}
      }
    }
    for (const z of this.zones) if (z.sanctum&&z.owner===id&&now<z.until&&near(z,player)<z.r&&now>=(z.healAt||0)) {z.healAt=now+1000;heal+=Math.round(z.sanctum.heal*h*mod.healScale);}
    if (sk.record&&now>=sk.record.until) {
      const r=sk.record;sk.record=null;
      const back=(r.max?Math.min(r.taken*r.share,r.max*h):r.taken*r.share)*mod.healScale;heal+=Math.round(back);
    }
    if (sk.oathUntil&&now>=sk.oathUntil) {heal+=Math.round((sk.oathHeal||0)*h*mod.healScale);sk.oathUntil=0;sk.oathHeal=0;}
    if (own.sheath&&(now%V.sheath.cycleMs)>=V.sheath.lockMs) {
      const cyc=Math.floor(now/V.sheath.cycleMs);
      if (sk.sheathCycle!==cyc) {sk.sheathCycle=cyc;this.giveShield(ctx,V.sheath.shield*h,V.sheath.shieldMs);}
    }
    // Kill-driven commons.
    const kills=result.kills||0;
    if (kills&&own.smallWin) {
      sk.kills+=kills;
      // Growth lives on the player so progression.syncSync folds it into hpmax.
      while (sk.kills>=V.smallWin.kills) {sk.kills-=V.smallWin.kills;player.smallWinStacks=(player.smallWinStacks||0)+1;}
    }
    if (kills&&own.luckySeven) {
      sk.luckyKills=(sk.luckyKills||0)+kills;
      while (sk.luckyKills>=V.luckySeven.kills) {sk.luckyKills-=V.luckySeven.kills;heal+=Math.round(V.luckySeven.heal*h*mod.healScale);}
    }
    const nonVampHeal=heal+nonVampExtra;
    // Lifesteal from buffs (F07): excluded from healToHarm.
    const steal=sk.buffs.filter(b=>b.until>now).reduce((m,b)=>Math.max(m,b.steal),0);
    if (steal&&sk.dealt) heal+=Math.min(Math.round(sk.dealt*steal),Math.round(.1*h));
    sk.dealt=0;
    if (sk.shieldSrc&&!(player.shield>0)&&now>=sk.shieldSrcUntil) sk.shieldSrc=null;
    if (own.healToHarm&&nonVampHeal>0) sk.harmUntil=now+V.healToHarm.durationMs;
    if (heal+nonVampExtra>0&&own.dawnForge) sk.forge=Math.min(V.dawnForge.cap*this.skillBase(player,mod,sk,now),(sk.forge||0)+(heal+nonVampExtra)*V.dawnForge.gain);
    this.batch26ParrySync(sk,now);
    const extra={heal,shield:sk.pendingShield||0,shieldMs:sk.pendingShieldMs||0,shieldAdd:Math.round(sk.shieldAdd||0),hpCost:sk.hpCost||0,refunds:sk.refunds,flags:sk.flags,
      ...(own.miniShield&&sk.mini?{mini:{up:sk.mini.back.slice(0,V.miniShield.count+(mod.synergy&&mod.synergy.summoner>=9&&now<(sk.synSummonFrenzyUntil||0)?2:0)).map(t=>now>=t),a:now/1000*V.miniShield.turnSpeed%(Math.PI*2),sz:sk.mini.size||1}}:{}),...(wardOn(own)?{ward:!!sk.wardReady}:{})};
    if (sk.immortalSelfHeal>0) {sk.immortalWaveHeal=(sk.immortalWaveHeal||0)+sk.immortalSelfHeal;sk.immortalSelfHeal=0;}
    sk.pendingShield=0;sk.pendingShieldMs=0;sk.shieldAdd=0;sk.hpCost=0;sk.refunds=[];sk.flags={};
    return extra;
  },
  // Trails (E12) sample the player's position on each attack.
  sampleTrail(player,state,now){
    const sk=this.sk(state);
    if ((!sk.trail||now>=sk.trail.until)&&sk.ghostUntil>now&&modifiers(player.augments).own.stormTrail)
      sk.trail={until:sk.ghostUntil,r:V.stormTrail.radius,last:V.stormTrail.durationMs,power:V.stormTrail.power,base:this.skillBase(player,modifiers(player.augments),sk,now),lx:null,ly:null};
    if (sk.ghostUntil>now) {
      const gMod=modifiers(player.augments),gOwn=gMod.own;
      if (gOwn.ghostChillPass||gOwn.ghostReapCd||gOwn.ghostCritAmbush||gOwn.ghostSoulSiphon||gOwn.ghostHauntMark) {
        if (gOwn.ghostReapCd&&(!sk.ghostReap||sk.ghostReap.until!==sk.ghostUntil)) sk.ghostReap={until:sk.ghostUntil,refunded:0,passed:new Set()};
        if (gOwn.ghostSoulSiphon&&(!sk.ghostSiphon||sk.ghostSiphon.until!==sk.ghostUntil)) sk.ghostSiphon={until:sk.ghostUntil,healed:0,passed:new Set()};
        const pr=player.r||25;
        for (const e of this.enemies) if (e.hp>0&&Math.hypot(e.x-player.x,e.y-player.y)<=pr+(e.r||20)) {
          if (gOwn.ghostChillPass) {e.slowUntil=Math.max(e.slowUntil||0,now+V.ghostChillPass.durationMs);e.slowFactor=Math.min(e.slowFactor||1,V.ghostChillPass.slow);e.ghostVulnUntil=Math.max(e.ghostVulnUntil||0,now+V.ghostChillPass.durationMs);}
          if (gOwn.ghostReapCd&&!sk.ghostReap.passed.has(e.id)&&sk.ghostReap.refunded<V.ghostReapCd.maxRefundMs) {sk.ghostReap.passed.add(e.id);sk.ghostReap.refunded+=V.ghostReapCd.refundMs;sk.refunds.push({id:'ghost',ms:V.ghostReapCd.refundMs});}
          if (gOwn.ghostCritAmbush) e.ghostAmbushUntil=Math.max(e.ghostAmbushUntil||0,now+V.ghostCritAmbush.windowMs);
          if (gOwn.ghostSoulSiphon&&!sk.ghostSiphon.passed.has(e.id)) {
            sk.ghostSiphon.passed.add(e.id);
            this.damageEnemy(e,Math.max(1,Math.round(this.skillBase(player,gMod,sk,now)*V.ghostSoulSiphon.power)),String(player._id),{flags:{skill:'ghost',aug:'ghostSoulSiphon'}},now);
            if (sk.ghostSiphon.healed<V.ghostSoulSiphon.maxHeal) {
              const step=Math.min(V.ghostSoulSiphon.healPerEnemy,V.ghostSoulSiphon.maxHeal-sk.ghostSiphon.healed);
              sk.ghostSiphon.healed+=step;
              const hpMax=H(player),amt=Math.round(hpMax*step*(gMod.healScale||1));
              if (amt>0) player.hp=Math.min(hpMax,(player.hp||0)+amt);
            }
          }
          if (gOwn.ghostHauntMark&&(sk.ghostHauntList||[]).length<V.ghostHauntMark.maxMarks&&!sk.ghostHauntList.includes(e)) {
            sk.ghostHauntList.push(e);e.hauntUntil=now+V.ghostHauntMark.markMs;e.hauntBy=String(player._id);
          }
        }
      }
      if (gOwn.ghostAfterimageNova&&sk.ghostOrbs&&sk.ghostOrbs.count<V.ghostAfterimageNova.maxOrbs&&Math.hypot(player.x-sk.ghostOrbs.lx,player.y-sk.ghostOrbs.ly)>=V.ghostAfterimageNova.spacing) {
        sk.ghostOrbs.lx=player.x;sk.ghostOrbs.ly=player.y;sk.ghostOrbs.count++;
        const v=V.ghostAfterimageNova;
        this.zones.push({id:`z-${++this.sequence}`,owner:String(player._id),skill:'ghost',look:'ringBurst',tag:'ghostOrb',shape:'circle',x:player.x,y:player.y,r:v.radius,born:now,armAt:now+v.delayMs,nextAt:now+v.delayMs,ticksLeft:1,until:now+v.delayMs+260,power:v.power,base:this.skillBase(player,gMod,sk,now),status:{slow:[v.slow,v.slowMs]},hitIds:new Set(),aug:true});
      }
      if (gOwn.ghostSpectralBlades&&this.icd(sk,'ghostSpectral',400,now)) {
        this.zones.push({id:`z-${++this.sequence}`,owner:String(player._id),skill:'ghost',look:'ringBurst',tag:'ghostSpectral',shape:'circle',x:player.x,y:player.y,r:190,born:now,armAt:now,nextAt:now,ticksLeft:1,until:now+180,power:V.ghostSpectralBlades.power,base:this.skillBase(player,gMod,sk,now),hitIds:new Set(),aug:true});
      }
    }
    const t=sk.trail;if (!t||now>=t.until) return;
    if (t.lx!==null&&Math.hypot(player.x-t.lx,player.y-t.ly)<V.stormTrail.spacing) return;
    t.lx=player.x;t.ly=player.y;
    this.zones.push({id:`z-${++this.sequence}`,owner:String(player._id),skill:'stormTrail',look:'stormTrail',shape:'circle',x:player.x,y:player.y,r:t.r,born:now,armAt:now,nextAt:now,every:V.stormTrail.intervalMs,ticksLeft:V.stormTrail.ticks,until:now+t.last,power:t.power,base:t.base,hitIds:new Set()});
  },
  // Batch 6 (kills, bosses, crowds, chains): multipliers on one hit.
  huntDamage(e,amount,credit,attacker,mod,info,now){
    const own=mod.own,flags=info.flags||{},dot=flags.burn||flags.bleed;
    if (own.chainCollision||own.wallBang||own.chainKnock||own.collapse) {e.lastBy=credit;e.lastByAt=now;}
    if (own.segmentCut&&(info.hitTarget||e.body)) amount*=1+V.segmentCut.damage;
    if (own.chargeSnipe&&this.dashWindup(e)) amount*=1+V.chargeSnipe.damage;
    // 분신 간파: the decoys share the masker's health bar, so each live decoy's 25% lands on that bar.
    if (own.cloneSight) amount*=1+V.cloneSight.power*this.enemies.filter(o=>o.parentId===e.id&&o.type==='decoy'&&o.hp>0).length;
    if (own.isolation&&e.tier==='boss') {
      if (!SUMMON_BOSSES.has(e.type)) amount*=1+V.isolation.solo;
      else if (e.isolate&&e.isolate[credit]) amount*=1+e.isolate[credit]*V.isolation.damage;
    }
    if (own.hazardReversal&&this.onHazard(attacker,now)) amount*=1+V.hazardReversal.damage;
    if (own.chaosAmp) amount*=1+Math.min(V.chaosAmp.max,this.statusKinds(e,now)*V.chaosAmp.per);
    if (own.counterWindow&&e.tier==='boss'&&now-(e.openAt??-Infinity)<=V.counterWindow.durationMs) amount*=1+V.counterWindow.damage;
    if (own.damageCompound&&!dot&&flags.aug!=='painEcho') {
      const v=V.damageCompound,marks=e.compound||(e.compound={}),last=marks[credit],mult=last&&now-last.at<=v.windowMs?Math.min(v.max,last.mult*v.step):1;
      marks[credit]={mult,at:now};
      amount*=mult;
    }
    const state=(own.battleHunger||own.endlessCombo||own.sustainedFire||own.grudge||own.bloodStorm)&&this.attackState.get(credit),sk=state&&this.sk(state);
    if (sk&&own.bloodStorm&&!dot&&e.bleedUntil>now&&flags.aug!=='bloodStorm'&&this.icd(sk,'bloodStorm',V.bloodStorm.intervalMs,now)) {
      const v=V.bloodStorm;
      this.enemies.filter(o=>!(o.spawnUntil>now)&&!(o.invulnUntil>now)&&o!==e&&o.hp>0&&!o.part&&!(o.bleedUntil>now)&&near(o,e)<v.range+o.r).sort((a,b)=>near(a,e)-near(b,e)).slice(0,v.targets).forEach(o=>{
        this.bleed(o,e.bleedBy,e.bleedDamage,now,Math.max(1000,e.bleedUntil-now),false,'bloodStorm');
      });
    }
    if (sk&&own.sustainedFire&&e.tier==='boss') {
      const v=V.sustainedFire,s=sk.sustain&&now-sk.sustain.last<=v.resetMs?sk.sustain:(sk.sustain={start:now,last:now});
      amount*=1+Math.min(v.max,Math.floor((now-s.start)/v.stepMs)*v.damage);
      s.last=now;
    }
    if (sk&&own.grudge&&sk.grudge&&now<sk.grudge.until&&sk.grudge.ids.has(e.id)) amount*=1+V.grudge.damage;
    if (sk&&own.battleHunger&&!dot) {
      if (sk.hungerAt===undefined) sk.hungerAt=now;
      else if (now-sk.hungerAt>=V.battleHunger.idleMs) {amount*=1+V.battleHunger.damage;sk.hungerAt=now;}
    }
    if (sk&&own.endlessCombo&&info.sword) this.comboStep(attacker,credit,mod,sk,now);
    amount=this.batch28Hit(e,amount,credit,mod,now);
    amount=this.batch30Hit(e,amount,credit,mod,now);
    return Math.max(1,Math.round(amount));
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
      if (sk.wardAt===undefined) sk.wardAt=now+wardMs(own);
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
  statusKinds(e,now){
    return (e.burnUntil>now)+(e.bleedUntil>now)+(e.skSlowUntil>now)+(e.stunUntil>now)+(e.exhaustUntil>now)+(e.seal&&e.seal.until>now?1:0)+(e.exposedUntil>now||e.exposeUntil>now?1:0);
  },
  dotGap(e,by,now){
    const owner=by&&this.playerInfo.get(by);
    if (!owner||!modifiers(owner.augments).own.stackBlast) return 1000;
    return this.statusKinds(e,now)>=V.stackBlast.kinds?V.stackBlast.tickMs:1000;
  },
  dashWindup(e){
    return (e.phase==='windup'||e.phase==='dashWindup')&&DASHERS.has(e.type);
  },
  onHazard(p,now){
    if (!p) return false;
    return this.hazards.some(h=>h.damage>0&&!h.telegraph&&now>=h.armAt&&now<=h.until&&(h.tick||h.dot||h.until-h.armAt>=1000)&&this.playerHazardTouches(h,p,now));
  },
  comboStep(p,id,mod,sk,now){
    const v=V.endlessCombo;
    if (!p) return;
    if (now-(sk.comboAt??-Infinity)>v.gapMs) sk.comboHits=0;
    sk.comboAt=now;
    if (++sk.comboHits<v.hits) return;
    sk.comboHits=0;
    const base=this.skillBase(p,mod,sk,now);
    for (let k=0;k<v.rays;k++) this.zones.push({id:`z-${++this.sequence}`,owner:id,skill:'endlessCombo',look:'slashArc',shape:'line',x:p.x,y:p.y,angle:k*Math.PI*2/v.rays,len:v.length,w:v.width,born:now,armAt:now,nextAt:now,ticksLeft:1,until:now+300,
      power:v.power,base,hitIds:new Set(),aug:true});
  },
  // 일망타진: the enemies one skill cast touches, counted per cast.
  sweepCount(sk,skill,key,list,now){
    const map=sk.sweep||(sk.sweep={}),k=String(key===undefined?sk.castAt[skill]:key);
    const s=map[skill]&&map[skill].key===k?map[skill]:(map[skill]={key:k,ids:new Set(),done:false});
    for (const e of list) s.ids.add(e.id);
    if (!s.done&&s.ids.size>=V.sweepAll.targets) {s.done=true;sk.refunds.push({id:skill,pct:V.sweepAll.cooldownCut});}
  },
  summonerBoss(e){
    if (NOT_SUMMON.has(e.type)) return null;
    const parent=this.byId(e.part?e.parentId:(e.summonerId||e.motherId));
    return parent&&parent.tier==='boss'?parent:null;
  },
  isolationKill(e,credit,now){
    const killer=this.playerInfo.get(credit);
    if (!killer||!modifiers(killer.augments).own.isolation) return;
    const boss=this.summonerBoss(e);
    if (!boss) return;
    const map=boss.isolate||(boss.isolate={});
    map[credit]=(map[credit]||0)+1;
  },
  // 보스 전리품: one heal orb and a few crystals at the boss.
  bossLootStage(e,credit,now){
    const v=V.bossLoot,ratio=e.hp/e.hpmax,stages=(e.lootStage||(e.lootStage={}));
    const passed=[v.stage1,v.stage2,v.stage3].filter(t=>ratio<=t).length;
    while ((stages[credit]||0)<passed) {stages[credit]=(stages[credit]||0)+1;this.lootDrop(e,now);}
  },
  lootDrop(e,now){
    const v=V.bossLoot;
    if (this.orbs.length<260) this.orbs.push({id:`o-${++this.sequence}`,kind:'heal',x:Math.round(e.x),y:Math.round(e.y),r:9,xp:0,heal:v.heal});
    for (let i=0;i<v.crystals;i++) {
      const a=i*Math.PI*2/v.crystals+.5;
      this.dropOrb(e.x+Math.cos(a)*40,e.y+Math.sin(a)*40,v.xp);
    }
  },
  huntKill(e,credit,killer,mod,sk,now,flags,boost=1){
    const own=mod.own;
    if (own.quickAid&&sk.aid&&now<sk.aid.until) {
      sk.pendingHeal=(sk.pendingHeal||0)+Math.round(sk.aid.amount*V.quickAid.heal*boost*mod.healScale);
      sk.aid=null;
    }
    if (own.battleHunger) sk.hungerAt=now;
    if (own.deathAuction&&sk.auction&&now<sk.auction.until&&++sk.auction.kills>=V.deathAuction.kills) sk.auction=null;
    if (own.allSwords) sk.flags.soul=Math.min(V.allSwords.max,(sk.flags.soul||0)+1);
    if (own.bossPunch&&!e.tier&&!e.part) sk.punch=Math.min(V.bossPunch.max,(sk.punch||0)+1);
    if (own.deathDomino&&flags.aug!=='deathDomino'&&!e.part&&this.icd(sk,'domino',V.deathDomino.intervalMs,now)) {
      const t=this.enemies.filter(o=>!(o.spawnUntil>now)&&!(o.invulnUntil>now)&&o!==e&&o.hp>0&&!o.part&&!o.tier&&near(o,killer)<V.deathDomino.range+o.r).sort((a,b)=>a.hp-b.hp)[0];
      if (t) this.damageEnemy(t,t.hp,credit,{critRolled:true,flags:{aug:'deathDomino',shock:true,fromX:e.x,fromY:e.y}},now);
    }
    if (own.allyConvert&&!e.tier&&!e.part&&this.random()<V.allyConvert.chance) this.soulDoll(e,credit,killer,mod,sk,now);
    this.batch17Kill(e,credit,killer,mod,sk,now);
    this.batch19Kill(e,credit,killer,mod,sk,now,boost);
    this.batch21Kill(e,mod,sk);
    if (own.bossLoot&&e.tier==='boss') this.lootDrop(e,now);
    if (own.elitePredator&&e.tier==='elite') {
      sk.pendingHeal=(sk.pendingHeal||0)+Math.round(V.elitePredator.heal*boost*(killer.hpmax||100)*mod.healScale);
      this.shaveCooldowns({sk,player:killer,state:this.combatState(credit,killer.lv||1)},1e7);
    }
    if (own.preyMark&&e.preyBy===credit) sk.pendingHeal=(sk.pendingHeal||0)+Math.round(V.preyMark.heal*boost*(killer.hpmax||100)*mod.healScale);
    if (own.corpseFrost) {
      const v=V.corpseFrost,ticks=Math.max(1,Math.round(v.durationMs/v.intervalMs));
      this.zones.push({id:`z-${++this.sequence}`,owner:credit,skill:'corpseFrost',look:'corpseFrost',shape:'circle',x:e.x,y:e.y,r:v.radius,born:now,armAt:now,nextAt:now,every:v.intervalMs,ticksLeft:ticks,until:now+v.durationMs,
        power:0,base:0,status:{slow:[v.slow,v.slowMs]},hitIds:new Set(),aug:true});
    }
    if (own.soulFlame&&flags.aug!=='soulFlame') {
      const v=V.soulFlame,t=this.enemies.filter(o=>!(o.spawnUntil>now)&&!(o.invulnUntil>now)&&o!==e&&o.hp>0&&!o.part&&near(o,e)<v.range+o.r).sort((a,b)=>near(a,e)-near(b,e))[0];
      if (t) {
        const sb=this.skillBase(killer,mod,sk,now);
        this.damageEnemy(t,Math.max(1,Math.round(sb*v.power*boost)),credit,{flags:{aug:'soulFlame',shard:true,fromX:e.x,fromY:e.y}},now);
        if (t.hp>0) this.applyStatus(t,{burn:[v.burn,v.burnMs]},now,credit,sb);
      }
    }
    if (own.killChain&&flags.aug!=='killChain') {
      const v=V.killChain,kills=(sk.chainKills||[]).filter(t=>now-t<=v.windowMs);
      kills.push(now);sk.chainKills=kills;
      if (kills.length>=v.kills&&this.icd(sk,'killChain',v.intervalMs,now)) {
        sk.chainKills=[];
        this.zones.push({id:`z-${++this.sequence}`,owner:credit,skill:'killChain',look:'killChain',shape:'circle',x:killer.x,y:killer.y,r:v.radius,born:now,armAt:now,nextAt:now,ticksLeft:1,until:now+300,power:v.power*boost,
          base:this.skillBase(killer,mod,sk,now),hitIds:new Set(),aug:true});
      }
    }
    if (own.recycleShot&&flags.aug!=='recycleShot') {
      if (e.shooter||SHOOTERS.has(e.type)) {
        const v=V.recycleShot,aimed=Math.hypot(e.aimX||0,e.aimY||0)>.1,a=aimed?Math.atan2(e.aimY,e.aimX):Math.atan2(killer.y-e.y,killer.x-e.x),base=this.skillBase(killer,mod,sk,now);
        for (let i=0;i<v.count;i++) {
          const t=a+(i-(v.count-1)/2)*v.spread/Math.max(1,v.count-1)*2;
          this.projectiles.push({id:`s-${++this.sequence}`,owner:'player',sourceId:credit,kind:'guardianOrb',x:e.x,y:e.y,vx:Math.cos(t)*v.speed,vy:Math.sin(t)*v.speed,r:v.radius,
            damage:Math.max(1,Math.round(base*v.power*boost)),until:now+v.flightMs,aug:'recycleShot'});
        }
      }
    }
  },
  // Pushed enemies: 충돌 연쇄 (into another enemy) and 벽 꿍 (into the map edge).
  pushTick(now){
    const edge=rules.worldLimit(this.mode),v=V.wallBang,c=V.chainCollision,k=V.chainKnock;
    for (const e of this.enemies) {
      if (!(e.hp>0)) continue;
      if (e.tier==='boss') {
        if (e.phSeen!==e.phase) {
          if (e.phase==='recover'&&e.phSeen&&!QUIET_PHASES.has(e.phSeen)) e.openAt=now;
          e.phSeen=e.phase;
        }
      }
      const rk=e.reverseKnock;
      if (rk) {
        const sp=Math.hypot(e.pushVx||0,e.pushVy||0),owner=this.playerInfo.get(rk.by),om=owner&&modifiers(owner.augments);
        if (now>=rk.until||!om?.own.reverseKnockStun||sp<V.reverseKnockStun.minSpeed) e.reverseKnock=null;
        else {
          const hitWall=Math.abs(e.x)>=edge-(e.r||0)-1||Math.abs(e.y)>=edge-(e.r||0)-1;
          const other=!hitWall&&this.enemies.some(x=>x!==e&&x.hp>0&&(!e.parentId||x.parentId!==e.parentId)&&x.id!==e.parentId&&x.parentId!==e.id&&near(x,e)<(x.r||20)+(e.r||20)+4);
          if (hitWall||other) {
            e.reverseKnock=null;
            e.reverseStunUntil=now+Math.round(V.reverseKnockStun.stunMs*this.domScale(rk.by,om));
            e.stunUntil=Math.max(e.stunUntil||0,e.reverseStunUntil);this.markDom(e,rk.by,e.reverseStunUntil,om);
            this.cancelDash(e,now);
          }
        }
      }
      const wk=e.windKnock;
      if (wk&&!wk.done) {
        const sp=Math.hypot(e.pushVx||0,e.pushVy||0);
        if (now>=wk.until) e.windKnock=null;
        else if (sp>=140) {
          const hitWall=Math.abs(e.x)>=edge-(e.r||0)-1||Math.abs(e.y)>=edge-(e.r||0)-1;
          const other=this.enemies.find(x=>x!==e&&x.hp>0&&!x.part&&x.parentId!==e.parentId&&x.id!==e.parentId&&x.parentId!==e.id&&near(x,e)<(x.r||20)+(e.r||20)+6);
          if (hitWall||other) {
            wk.done=true;
            const colDmg=Math.max(1,Math.round(wk.base*0.9));
            this.damageEnemy(e,colDmg,wk.by,{flags:{aug:'synWindCollision',shock:true,fromX:e.x,fromY:e.y}},now);
            if (other&&other.hp>0) this.damageEnemy(other,colDmg,wk.by,{flags:{aug:'synWindCollision',shock:true,fromX:e.x,fromY:e.y}},now);
          }
        }
      }
      const ck=e.cartoonKnock;
      if (ck) {
        if (now>=ck.until) e.cartoonKnock=null;
        else if (Math.hypot(e.pushVx||0,e.pushVy||0)>=120) {
          const hitWall=Math.abs(e.x)>=edge-(e.r||0)-1||Math.abs(e.y)>=edge-(e.r||0)-1;
          const other=this.enemies.find(x=>x!==e&&x.hp>0&&!x.part&&x.parentId!==e.parentId&&x.id!==e.parentId&&x.parentId!==e.id&&near(x,e)<(x.r||20)+(e.r||20)+6);
          if (hitWall||other) {
            e.cartoonKnock=null;
            this.zones.push({id:`z-${++this.sequence}`,owner:ck.by,skill:'synCartoon',look:'cartoonCrash',tag:'cartoonCrash',shape:'circle',x:e.x,y:e.y,r:140,born:now,armAt:now,nextAt:now,ticksLeft:1,until:now+320,power:1.0,status:{slow:[0.65,1500]},base:ck.base,hitIds:new Set(),aug:true,isExplosion:true});
          }
        }
      }
      const vx=e.pushVx||0,vy=e.pushVy||0;
      if (Math.hypot(vx,vy)<Math.min(v.minSpeed,c.minSpeed,k.minSpeed)) {if (e.bang) e.bang=null;e.billBounce=0;e.billiard=null;continue;}
      if (e.fixed||e.part) continue;
      if (!e.bang) {
        if (now<(e.bangSkip||0)) continue;
        e.bang={by:e.lastBy&&now-(e.lastByAt||0)<1000?e.lastBy:null,hit:false};
        if (e.bang.by&&e.tier!=='boss') this.pushWave(e,e.bang.by,now);
      }
      const by=e.bang.by,pusher=by&&this.playerInfo.get(by),pm=pusher&&modifiers(pusher.augments);
      if (!pm) continue;
      const lim=edge-(e.r||0)-.5;
      if (pm.own.wallRebound) this.batch22Wall(e,by,vx,vy,lim,now);
      if (pm.own.wallBang&&!e.bang.hit&&Math.hypot(vx,vy)>=v.minSpeed&&((e.x>=lim&&vx>0)||(e.x<=-lim&&vx<0)||(e.y>=lim&&vy>0)||(e.y<=-lim&&vy<0))) this.wallBangHit(e,by,pusher,pm,now);
      if (pm.own.chainCollision&&Math.hypot(vx,vy)>=c.minSpeed&&now>=(e.collideAt||0)) {
        const other=this.enemies.find(x=>x!==e&&x.hp>0&&!x.part&&now>=(x.collideAt||0)&&near(x,e)<(x.r||20)+(e.r||20)+4);
        if (other) for (const t of [e,other]) {
          t.collideAt=now+c.intervalMs;
          this.applyStatus(t,{stun:c.stunMs},now,by,0);
        }
      }
      this.batch21Clash(e,by,pm,vx,vy,now);
      if (pm.own.knockbackBilliards) this.billiardTick(e,by,pusher,pm,now,edge,vx,vy);
      if (pm.own.chainKnock&&!e.bang.knocked&&(e.bang.depth||0)<k.maxChain&&Math.hypot(vx,vy)>=k.minSpeed) {
        const group=e.bang.group||(e.bang.group=new Set([e.id]));
        const other=this.enemies.find(x=>!group.has(x.id)&&x.hp>0&&!x.part&&!x.fixed&&near(x,e)<(x.r||20)+(e.r||20)+4);
        if (other) this.knockChain(e,other,by,pusher,pm,now);
      }
    }
    for (const [id,state] of this.attackState) if (state.sk&&state.sk.collapse) this.collapseTick(id,state.sk,now);
  },
  // 연쇄 넉백: a shoved enemy hands its push to the one it hits.
  knockChain(e,other,by,pusher,pm,now){
    const state=this.attackState.get(by);if (!state) return;
    const sk=this.sk(state),k=V.chainKnock,group=e.bang.group;
    e.bang.knocked=true;group.add(other.id);
    const carry=k.carry*(other.tier==='boss'?.35:1)/Math.max(.5,other.mass||1)*Math.max(.5,e.mass||1);
    other.pushVx=(other.pushVx||0)+(e.pushVx||0)*carry;other.pushVy=(other.pushVy||0)+(e.pushVy||0)*carry;
    other.staggerUntil=Math.max(other.staggerUntil||0,now+300);this.markDom(other,by,other.staggerUntil,pm);
    this.damageEnemy(other,Math.max(1,Math.round(this.skillBase(pusher,pm,sk,now)*k.power)),by,{flags:{aug:'chainKnock',fromX:e.x,fromY:e.y}},now);
    if (other.hp>0) other.bang={by,hit:false,depth:(e.bang.depth||0)+1,group};
  },
  // 중심 붕괴: enough enemies shoved at once get pulled together, then burst.
  pushWave(e,by,now){
    const pusher=this.playerInfo.get(by),pm=pusher&&modifiers(pusher.augments);
    if (!pm||!pm.own.collapse) return;
    const state=this.attackState.get(by);if (!state) return;
    const sk=this.sk(state),v=V.collapse;
    let w=sk.wave;
    if (!w||now-w.t0>v.windowMs) w=sk.wave={t0:now,ids:new Set(),done:false};
    w.ids.add(e.id);
    if (w.done||w.ids.size<v.targets||now<(sk.collapseAt||0)) return;
    const list=[...w.ids].map(id=>this.byId(id)).filter(o=>o&&o.hp>0);
    if (list.length<v.targets) return;
    w.done=true;sk.collapseAt=now+v.intervalMs;
    for (const o of list) this.markDom(o,by,now+v.delayMs,pm);
    const cx=list.reduce((a,o)=>a+o.x,0)/list.length,cy=list.reduce((a,o)=>a+o.y,0)/list.length;
    sk.collapse={ids:list.map(o=>o.id),at:now+v.delayMs,cx,cy,last:now,base:this.skillBase(pusher,pm,sk,now)};
    this.zones.push({id:`z-${++this.sequence}`,owner:by,skill:'gravityWell',look:'gravityWell',shape:'circle',x:cx,y:cy,r:120,born:now,armAt:now,nextAt:now,ticksLeft:1,until:now+v.delayMs,power:0,base:0,hitIds:new Set(),aug:true});
  },
  collapseTick(id,sk,now){
    const c=sk.collapse,live=c.ids.map(i=>this.byId(i)).filter(o=>o&&o.hp>0);
    const rest=Math.max(1,c.at-c.last),step=Math.min(1,(now-c.last)/rest);
    c.last=now;
    for (const o of live) if (o.tier!=='boss'&&!o.fixed) {o.x+=(c.cx-o.x)*step;o.y+=(c.cy-o.y)*step;o.pushVx=0;o.pushVy=0;}
    if (now<c.at) return;
    sk.collapse=null;
    this.reward(id).hits.push({id:`col-${++this.sequence}`,x:c.cx,y:c.cy,damage:0,burst:'corpse'});
    const d=this.demoMods(id),dScale=d?d.dScale:1;
    for (const o of live) {
      this.damageEnemy(o,Math.max(1,Math.round(c.base*V.collapse.power*dScale)),id,{flags:{aug:'collapse',fromX:c.cx,fromY:c.cy}},now);
      if (d&&o.hp>0) this.applyDemoHit(o,{owner:id},d.mod,now);
    }
    if (d&&d.tier>=6) this.onDemoExplosion(id,d.p,d.mod,d.sk,{x:c.cx,y:c.cy},Math.round(120*d.rScale),V.collapse.power*dScale,now,null);
  },
  wallBangHit(e,by,pusher,pm,now){
    const state=this.attackState.get(by);if (!state) return;
    const sk=this.sk(state);
    e.bang.hit=true;
    this.damageEnemy(e,Math.max(1,Math.round(this.skillBase(pusher,pm,sk,now)*V.wallBang.power)),by,{flags:{aug:'wallBang',fromX:e.x,fromY:e.y}},now);
  },
  // 불씨 전이: a burning enemy lights the ones it touches, once.
  emberTick(now){
    for (const e of this.enemies) {
      if (!(e.hp>0)||!(e.burnUntil>now)||e.emberGen||!e.burnBy||e.part) continue;
      const owner=this.playerInfo.get(e.burnBy);
      if (!owner||!modifiers(owner.augments).own.emberSpread) continue;
      const v=V.emberSpread;
      for (const o of this.enemies) {
        if (o===e||!(o.hp>0)||o.part||o.burnUntil>now||near(o,e)>=(o.r||20)+(e.r||20)+2) continue;
        this.burn(o,e.burnBy,Math.max(1,Math.round(e.burnDamage*v.power)),now,v.durationMs);
        o.emberGen=1;
      }
    }
  },
  onSkillKill(e,credit,killer,mod,now,flags,info){
    if (!mod||!killer) return;
    const state=this.attackState.get(credit);if (!state) return;
    const sk=this.sk(state),own=mod.own,boost=(info&&info.killBoost)||1;
    if (own.fireworkBlade&&info&&info.sword&&!(flags&&flags.aug)) this.firework(e,credit,now);
    if (own.scarCollector&&(e.burnUntil>now||e.bleedUntil>now)&&this.icd(sk,'scar',V.scarCollector.intervalMs,now)) sk.pendingHeal=(sk.pendingHeal||0)+Math.round(V.scarCollector.heal*boost*(killer.hpmax||100)*mod.healScale);
    if (own.doom&&!own.doomReserve&&!(flags&&flags.aug)&&this.icd(sk,'doom',V.doom.intervalMs,now))
      this.zones.push(this.demoBlast({id:`z-${++this.sequence}`,owner:credit,skill:'doom',look:'doom',shape:'circle',x:e.x,y:e.y,r:V.doom.radius,born:now,armAt:now+V.doom.delayMs,nextAt:now+V.doom.delayMs,ticksLeft:1,until:now+V.doom.delayMs+300,power:V.doom.power*boost,base:stats(killer.lv||1,killer.augments,killer.difficulty,killer.mode==='pvp').damage*mod.damageScale,hitIds:new Set(),aug:true,warn:true},now));
    if (own.blackHoleTip&&info&&info.tip&&info.sword&&!(flags&&flags.aug)&&this.icd(sk,'blackHole',V.blackHoleTip.cooldownMs,now)) {
      const v=V.blackHoleTip,ctx=this.ctxAt(killer,credit,sk,mod,now,{x:e.x,y:e.y});
      this.addZone(ctx,'blackHoleTip',{look:'hidden',shape:'circle',at:'self',r:v.radius,every:v.pullMs,ticks:Math.round(v.durationMs/v.pullMs),power:0,pull:v.pull,last:v.durationMs,tag:'pull'});
      this.addZone(ctx,'blackHoleTip',{look:'gravityWell',shape:'circle',at:'self',r:v.radius,every:v.intervalMs,ticks:Math.round(v.durationMs/v.intervalMs),power:v.power*(info.killBoost||1),last:v.durationMs,tag:'blackhole'},{aug:true});
    }
    if (own.splitFragments) (sk.flags.frag||(sk.flags.frag=[])).push({x:Math.round(e.x),y:Math.round(e.y)});
    if (own.tipBlast&&info&&info.tip&&!(flags&&flags.aug)) {
      const v=V.tipBlast;
      this.zones.push(this.demoBlast({id:`z-${++this.sequence}`,owner:credit,skill:'tipBlast',look:'tipBlast',shape:'circle',x:e.x,y:e.y,r:v.radius,born:now,armAt:now,nextAt:now,ticksLeft:1,until:now+300,power:v.power*boost,
        base:this.skillBase(killer,mod,sk,now),hitIds:new Set(),aug:true},now));
    }
    if (own.needleReload&&flags&&flags.skill==='needleRain'&&this.icd(sk,'needleReload',V.needleReload.intervalMs,now)) {
      sk.refunds.push({id:'needleRain',pct:1});
      sk.free=sk.free||{};sk.free.needleRain=true;
      const c=sk.charges&&sk.charges.needleRain,spec=specFor('needleRain',killer.augments),max=(spec&&spec.charges)||0;
      if (c&&max) c.left=Math.min(max,c.left+1);
    }
    this.batch25Kill(e,credit,killer,mod,sk,now,flags);
    this.batch26Kill(e,credit,now);
    this.batch27Kill(e,credit,killer,mod,sk,now,flags||{});
    this.batch28Kill(e,credit,killer,mod,sk,now);
    this.batch32Kill(e,credit,killer,mod,sk,now,flags,info);
    this.batchAnomalyKill(e,credit,killer,mod,sk,now);
    this.huntKill(e,credit,killer,mod,sk,now,flags||{},boost);
    if (own.critChainBlast&&flags&&flags.crit&&!flags.aug) {
      const v=V.critChainBlast,base=this.skillBase(killer,mod,sk,now);
      for (let i=0,n=Math.min(v.max,e.critHits||0);i<n;i++) this.zones.push(this.demoBlast({id:`z-${++this.sequence}`,owner:credit,skill:'critChainBlast',look:'critChainBlast',shape:'circle',x:e.x,y:e.y,r:v.radius,born:now,armAt:now+i*v.gapMs,nextAt:now+i*v.gapMs,
        ticksLeft:1,until:now+i*v.gapMs+300,power:v.power*boost,base,hitIds:new Set(),aug:true},now,i===0));
    }
  },
  ctxAt(p,id,sk,mod,now,at,dx=0,dy=-1){
    return {player:p,id,state:this.combatState(id,p.lv||1),sk,mod,now,dx,dy,pos:at||{x:p.x,y:p.y},origin:{x:p.x,y:p.y},base:this.skillBase(p,mod,sk,now)};
  },
  // Each full turn of the sword, read from the main blade's pose: 중력 검신 pulls, 거울 세계의 검 slashes.
  revolutions(player,state,mod,blades,now){
    const poses=blades.get('main'),pose=poses&&poses[poses.length-1],rev=pose&&pose.skillState&&pose.skillState.rev;
    if (mod.own.clockHands&&pose&&Number.isFinite(pose.sw_angle)) {
      if(poses.some(q=>q.iaidoLift)) this.sk(state).clockSector=undefined;
      if(!pose.iaidoLift) this.clockSweep(player,state,mod,pose,now);
    }
    if (!Number.isSafeInteger(rev)) return;
    const sk=this.sk(state),id=String(player._id);
    if (sk.rev===undefined||rev<sk.rev) {sk.rev=rev;return;}
    if (rev===sk.rev) return;
    const revDelta=rev-sk.rev;
    sk.rev=rev;
    this.batch20Revolution(player,id,sk,mod,pose,rev,now);
    if (mod.synergy&&mod.synergy.spinManiac>=4&&!mod.own.chainsawMode&&!mod.own.focusArc) {
      sk.spinManiacRev=(sk.spinManiacRev||0)+revDelta;
      if (sk.spinManiacRev>=10) {
        sk.spinManiacRev%=10;
        this.emitWindWave(player,id,sk,mod,now);
      }
    }
    if (mod.own.gravityGod) {
      const v=V.gravityGod;
      this.addZone(this.ctxAt(player,id,sk,mod,now),'gravityGod',{look:'gravityPull',shape:'circle',at:'self',r:v.range,every:50,ticks:Math.round(v.pullMs/50),power:0,pull:v.pull,last:v.pullMs,follow:true,tag:'pull'});
    }
    if (mod.own.bladeTempest) this.tempestSweep(player,id,sk,now);
    if (mod.own.weaponThief&&now<(sk.stolenUntil||0)) {
      const v=V.weaponThief,wx=-Math.sin(pose.sw_angle),wy=-Math.cos(pose.sw_angle);
      this.addZone(this.ctxAt(player,id,sk,mod,now,{x:player.x,y:player.y},wx,wy),'weaponThief',{look:'slashArc',shape:'line',at:'self',len:v.waveLen,w:v.waveWidth,power:v.wavePower,once:true,tag:'thiefWave'},{aug:true});
    }
    if (mod.own.mirrorGiant) {
      const v=V.mirrorGiant,dx=-Math.sin(pose.sw_angle),dy=-Math.cos(pose.sw_angle),len=pose.sw_h*v.length,reach=Math.max((player.r||25)+pose.sw_r,(player.r||25)+8+len/2);
      const ctx=this.ctxAt(player,id,sk,mod,now,{x:player.x-dx*reach,y:player.y-dy*reach},dx,dy);
      this.addZone(ctx,'mirrorGiant',{look:'mirrorGiant',shape:'line',at:'self',len,w:v.width,centered:true,delay:v.delayMs,power:v.power,once:true,warn:true,tag:'mirror'},{aug:true});
    }
  },
  // 빛의 궤적: every short step the blade tip moves leaves a light line behind.
  lightSegment(player,state,mod,blades,now){
    const sk=this.sk(state),v=V.lightTrail,poses=blades.get('main'),q=poses&&poses[poses.length-1];
    if (poses?.some(p=>p.iaidoLift)) sk.lightPrev=null;
    if (!q||q.iaidoLift||now<(sk.lightAt||0)) return;
    const reach=(player.r||25)+q.sw_r+q.sw_h/2,tip={x:(q.x??player.x)-Math.sin(q.sw_angle)*reach,y:(q.y??player.y)-Math.cos(q.sw_angle)*reach},prev=sk.lightPrev;
    sk.lightPrev=tip;sk.lightAt=now+v.segmentMs;
    if (!prev) return;
    const dx=tip.x-prev.x,dy=tip.y-prev.y,len=Math.hypot(dx,dy);
    if (len<8||len>420) return;
    const scanEvery=100;
    this.zones.push({id:`z-${++this.sequence}`,owner:String(player._id),skill:'lightTrail',look:'lightTrail',tag:'light',shape:'line',x:prev.x,y:prev.y,angle:Math.atan2(dy,dx),len,w:v.width,born:now,armAt:now,nextAt:now,every:scanEvery,
      ticksLeft:Math.ceil(v.durationMs/scanEvery),until:now+v.durationMs,power:v.power,base:this.skillBase(player,mod,sk,now),hitIds:new Set(),aug:true,lightCd:true});
  },
  splitClone(state,e,now){
    const sk=this.sk(state);
    if (!this.icd(sk,'splitClone',90,now)) return;
    const list=sk.flags.splitAt||(sk.flags.splitAt=[]);
    if (list.length<6) list.push({x:Math.round(e.x),y:Math.round(e.y)});
  },
  eraseStacks(state,now){
    const sk=state&&state.sk;
    return sk&&sk.erase?sk.erase.filter(t=>t>now).length:0;
  },
  batch13Periodic(p,id,sk,mod,now,{ctxFor,timed}){
    const own=mod.own;
    if (own.bladeShards&&Number.isFinite(p.sw_angle)) timed('bladeShards',V.bladeShards.intervalMs,ctx=>{
      const v=V.bladeShards,seen=new Set();
      for (let k=0;k<4;k++) {
        const a=p.sw_angle+k*Math.PI/2;
        ctx.dx=-Math.sin(a);ctx.dy=-Math.cos(a);
        this.addZone(ctx,'bladeShards',{look:'bladeShards',shape:'circle',at:'self',r:v.radius,flight:{range:v.range,speed:v.speed},power:v.power,once:true,tag:'shard'},{hitIds:seen,aug:true,landMs:300});
      }
    });
    timed('heavenSmite',V.heavenSmite.intervalMs,ctx=>{
      const v=V.heavenSmite,t=this.enemies.filter(e=>!(e.spawnUntil>now)&&!(e.invulnUntil>now)&&e.hp>0&&!e.part&&near(e,p)<v.range+e.r).sort((a,b)=>b.hpmax-a.hpmax)[0];
      if (!t) {sk.icd.heavenSmite=now+500;return;}
      const amount=t.tier==='boss'?Math.min(t.hpmax*v.hp,ctx.base*v.bossPower):t.hpmax*v.hp,at=ctxFor({x:t.x,y:t.y});
      this.addZone(at,'heavenSmite',{look:'heavenSmite',shape:'circle',at:'self',r:v.radius,delay:v.delayMs,last:460,power:amount/Math.max(1,ctx.base),warn:true,tag:'smite'},{target:t,aug:true});
    });
    timed('doomRoulette',V.doomRoulette.intervalMs,ctx=>{
      const v=V.doomRoulette;
      this.enemies.filter(e=>!(e.spawnUntil>now)&&!(e.invulnUntil>now)&&e.hp>0&&!e.part&&near(e,p)<v.range+e.r).sort((a,b)=>near(a,p)-near(b,p)).slice(0,v.targets).forEach(e=>{
        this.damageEnemy(e,Math.max(1,Math.round(ctx.base*(v.min+this.random()*(v.max-v.min)))),id,{flags:{aug:'doomRoulette',shock:true,fromX:p.x,fromY:p.y}},now);
      });
    });
  },
  // 톱날 대소동: the saw keeps moving, turns around at arena/leash edges, and redirects at enemy centers.
  bounceZone(z,now,dt){
    const b=z.bounce,owner=this.playerInfo.get(z.owner),omod=owner?modifiers(owner.augments):null;
    const from={x:z.x,y:z.y},hitDx=z.dirX,hitDy=z.dirY;
    const lim=rules.worldLimit(this.mode)-(z.r||0);
    if (b.left>0) {z.x+=z.dirX*b.speed*dt;z.y+=z.dirY*b.speed*dt;}
    let turned=false;
    if (Math.abs(z.x)>lim) {z.x=Math.max(-lim,Math.min(lim,z.x));z.dirX=-z.dirX;turned=true;}
    if (Math.abs(z.y)>lim) {z.y=Math.max(-lim,Math.min(lim,z.y));z.dirY=-z.dirY;turned=true;}
    const leash=520;
    if (b.left>0&&!turned&&owner&&owner.hp>0) {
      const od=near(z,owner);
      if (od>leash) {
        const nx=(z.x-owner.x)/od,ny=(z.y-owner.y)/od;
        z.x=owner.x+nx*leash;z.y=owner.y+ny*leash;
        const target=this.enemies.filter(o=>!(o.spawnUntil>now)&&!(o.invulnUntil>now)&&o.hp>0&&!o.part&&near(o,owner)<=leash+120).sort((a,c)=>near(a,z)-near(c,z))[0];
        if (target) {
          const td=near(target,z)||1;
          z.dirX=(target.x-z.x)/td;z.dirY=(target.y-z.y)/td;
        } else {
          const dot=z.dirX*nx+z.dirY*ny;
          if (dot>0) {z.dirX-=2*dot*nx;z.dirY-=2*dot*ny;}
          else {z.dirX=-nx;z.dirY=-ny;}
        }
        turned=true;
      }
    }
    for (const e of this.enemies) {
      if (!(e.hp>0)||firstCircleHit(from.x,from.y,z.x,z.y,e.x,e.y,(z.r||0)+(e.r||20))===null||now<(b.rehit.get(e.id)||0)) continue;
      b.rehit.set(e.id,now+b.rehitMs);
      this.damageEnemy(e,Math.max(1,Math.round(z.base*z.power)),z.owner,{impactX:hitDx,impactY:hitDy,flags:{skill:z.skill,aug:z.skill,fromX:z.x,fromY:z.y}},now);
      if (e.hp>0&&z.status) this.applyStatus(e,z.status,now,z.owner,z.base);
      if (omod&&omod.own.sawBleed&&!z.copy&&e.hp>0) this.batch25Bleed([e],z,now);
    }
    if (b.rehit.size>96) for (const [k,t] of b.rehit) if (now>t) b.rehit.delete(k);
    if (b.left>0&&!turned&&!b.pierce) for (const e of this.enemies) {
      if (!(e.hp>0)||e.part||now<(b.hitAt.get(e.id)||0)) continue;
      const d=near(z,e);
      if (d>=(z.r||0)+(e.r||0)) continue;
      const nearCenter=d<=Math.max(e.r||16,(z.r||0)*.45)||(z.x-e.x)*z.dirX+(z.y-e.y)*z.dirY>=0;
      if (!nearCenter) continue;
      b.hitAt.set(e.id,now+300);
      const next=this.enemies.filter(o=>!(o.spawnUntil>now)&&!(o.invulnUntil>now)&&o!==e&&o.hp>0&&!o.part&&near(o,z)<650).sort((a,c)=>near(a,z)-near(c,z))[0];
      if (next) {
        const nd=near(next,z)||1;
        z.dirX=(next.x-z.x)/nd;z.dirY=(next.y-z.y)/nd;
        turned=true;
      } else {
        const nx=(z.x-e.x)/(d||1),ny=(z.y-e.y)/(d||1),dot=z.dirX*nx+z.dirY*ny;
        if (dot<0) {z.dirX-=2*dot*nx;z.dirY-=2*dot*ny;turned=true;}
      }
      break;
    }
    if (b.hitAt.size>64) b.hitAt.clear();
    if (turned) b.left--;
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
  // 피의 연료 폭주: each second burns health (never the last point), stacks damage, and pays it all back at the end.
  overdriveTick(p,sk,now){
    const od=sk.overdrive,v=V.bloodFuelOverdrive;
    if (now>=od.until) {
      sk.pendingHeal=(sk.pendingHeal||0)+od.spent;
      sk.overdrive=null;
      return;
    }
    while (now>=od.nextAt) {
      od.nextAt+=v.intervalMs;
      if (od.stacks>=v.maxStacks) continue;
      const spend=Math.max(0,Math.min(Math.round(H(p)*v.hpBurn),(p.hp||0)-1-(sk.hpCost||0)));
      if (!(spend>0)) continue;
      sk.hpCost=(sk.hpCost||0)+spend;od.spent+=spend;
      od.stacks=Math.min(v.maxStacks,od.stacks+1);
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
        hitIds:[],crit:!!mod.own.deadlyReflect,returnAt:0,land:null,homing:0,pierce:false,batable:false,swattable:false});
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
  soulDoll(e,credit,killer,mod,sk,now){
    const v=V.allyConvert;
    sk.dolls=(sk.dolls||[]).filter(z=>z.until>now);
    while (sk.dolls.length>=v.max) sk.dolls.shift().until=now;
    const z={id:`z-${++this.sequence}`,owner:credit,skill:'allyConvert',look:'soulDoll',tag:'soulDoll',shape:'circle',x:e.x,y:e.y,r:v.radius,born:now,armAt:now+v.intervalMs,nextAt:now+v.intervalMs,every:v.intervalMs,
      ticksLeft:Math.round(v.durationMs/v.intervalMs),until:now+v.durationMs,power:v.power,base:this.skillBase(killer,mod,sk,now),hitIds:new Set(),aug:true};
    this.zones.push(z);sk.dolls.push(z);
  },
  batch14Periodic(p,id,sk,mod,now,{ctxFor,timed}){
    const own=mod.own;
    if (own.endlessFreeze) timed('endlessFreeze',V.endlessFreeze.intervalMs,ctx=>{
      this.burst(p,ctx.state,mod,ctx.base,{kind:'slam',x:p.x,y:p.y},now,{scale:1});
    });
    if (own.miniBossFriend) {
      const v=V.miniBossFriend;
      timed('miniBossFriend',v.intervalMs,ctx=>{
        if (sk.miniKing?.until>now) {sk.icd.miniBossFriend=sk.miniKing.until;return;}
        const target=this.miniKingTarget(p,p,now);
        if (!target) {sk.icd.miniBossFriend=now+250;return;}
        sk.miniKing=this.addZone(ctx,'miniBossFriend',{look:'miniKing',shape:'circle',r:38,last:v.durationMs,tag:'miniKing'},
          {fx:true,ticksLeft:0,pursuitTarget:target,tech:0,readyAt:now});
      });
    }
    if (own.pacifistCounter) {
      const v=V.pacifistCounter,from=sk.quietFrom,moving=!!from&&Math.hypot(p.x-from.x,p.y-from.y)>.5;
      sk.quietFrom={x:p.x,y:p.y};
      if (sk.pacifistStart===undefined) sk.pacifistStart=now;
      const lastHurt=Math.max(sk.hurtAt??-Infinity,sk.pacifistStart);
      if (moving&&now-lastHurt>=v.quietMs&&this.icd(sk,'pacifist',v.intervalMs,now)) {
        const base=this.skillBase(p,mod,sk,now);
        this.enemies.filter(e=>!(e.spawnUntil>now)&&!(e.invulnUntil>now)&&e.hp>0&&!e.part&&near(e,p)<v.range+e.r).sort((a,b)=>near(a,p)-near(b,p)).slice(0,v.maxTargets).forEach(e=>{
          this.damageEnemy(e,Math.max(1,Math.round(base*v.power)),id,{flags:{aug:'pacifistCounter',shock:true,fromX:p.x,fromY:p.y}},now);
        });
      }
    }
  },
  miniKingTarget(z,owner,now){
    const v=V.miniBossFriend;
    let target=null,best=Infinity;
    for (const e of this.enemies) {
      if (e.part||e.hp<=0||e.spawnUntil>now||e.invulnUntil>now||near(e,owner)>v.leashRadius+e.r) continue;
      const distance=near(e,z)-e.r;
      if (distance<best) {target=e;best=distance;}
    }
    return target;
  },
  miniKingDashDistance(z,owner,dx,dy,length){
    const limit=rules.worldLimit(this.mode)-z.r;
    return Math.max(0,Math.min(length,miniKingLeashDistance(z,owner,dx,dy),
      dx?(Math.sign(dx)*limit-z.x)/dx:Infinity,dy?(Math.sign(dy)*limit-z.y)/dy:Infinity));
  },
  stepMiniKing(z,owner,now,dt){
    if (!owner||owner.hp<=0) {z.until=now;return;}
    if (now>=z.until) return;
    const v=V.miniBossFriend;
    const ownerDistance=near(z,owner);
    if (ownerDistance>v.leashRadius) {
      const scale=v.leashRadius/ownerDistance;
      z.x=owner.x+(z.x-owner.x)*scale;z.y=owner.y+(z.y-owner.y)*scale;
      // A quick player dash can pull the summon and its pending attack together.
      if (z.slashZone?.ticksLeft>0) {z.slashZone.x=z.x;z.slashZone.y=z.y;}
      if (z.dashZone?.until>now) {z.dashZone.x=z.x;z.dashZone.y=z.y;}
    }
    if (now<(z.stillUntil||0)||z.dashZone?.until>now) return;
    let target=z.pursuitTarget;
    if (!target||target.hp<=0||target.invulnUntil>now||near(target,owner)>v.leashRadius+target.r) {
      target=z.pursuitTarget=null;
      if (now>=(z.retargetAt||0)) {
        z.retargetAt=now+200;
        target=z.pursuitTarget=this.miniKingTarget(z,owner,now);
      }
    }
    const destination=target||owner,d=near(destination,z);
    const dx=d>0?(destination.x-z.x)/d:0,dy=d>0?(destination.y-z.y)/d:-1;
    const moveRange=target?(z.tech===0?120:z.tech===1?280:340):90;
    const step=Math.min(v.moveSpeed*dt,Math.max(0,d-moveRange),miniKingLeashDistance(z,owner,dx,dy));
    if (step>0) {z.x+=dx*step;z.y+=dy*step;}
    if (!target||now<z.readyAt||near(target,z)>moveRange+target.r) return;
    const tech=z.tech,windup=tech===0?v.slash.windup:tech===1?v.dash.windup:0;
    if (now+windup>=z.until) return;
    const state=this.combatState(z.owner,owner.lv||1),sk=this.sk(state),mod=modifiers(owner.augments);
    const ctx=this.ctxAt(owner,z.owner,sk,mod,now,{x:z.x,y:z.y},dx,dy);
    const attack='miniBossFriend',speed=this.summonSpeedMult(mod,sk,now);
    z.tech=(z.tech+1)%3;
    z.readyAt=now+Math.round(v.recoveryMs/speed);
    z.impactAt=now;
    if (tech===0) {
      const f=v.slash;
      z.slashZone=this.addZone(ctx,attack,{look:'miniKingSlash',shape:'cone',len:f.len,spread:f.spread,delay:f.windup,last:250,power:f.power,warn:true,tag:'miniKingSlash'},{aug:true});
      z.stillUntil=now+f.windup;
    } else if (tech===1) {
      const f=v.dash,span=this.miniKingDashDistance(z,owner,dx,dy,f.len);
      z.dashZone=this.addTravelingLine(ctx,attack,{look:'miniKingDash',length:span,width:f.width,speed:f.speed,power:f.power,delay:f.windup,tag:'miniKingDash'},{actor:z,aug:true});
      z.stillUntil=now+f.windup;
      z.readyAt=Math.max(z.readyAt,z.stillUntil+span/f.speed*1000+200);
    } else {
      const f=v.wave,a=Math.atan2(dy,dx),hitIds=new Set();
      for (const offset of [-f.spread,0,f.spread]) {
        ctx.dx=Math.cos(a+offset);ctx.dy=Math.sin(a+offset);
        this.addTravelingLine(ctx,attack,{look:'miniKingWave',length:f.len,width:f.width,speed:f.speed,power:f.power,tag:'miniKingWave'},{hitIds,aug:true});
      }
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
  firework(e,credit,now){
    const v=V.fireworkBlade,pick=Math.floor(this.random()*3);
    const status=pick===0?{stun:v.stunMs}:pick===1?{slow:[v.slow,v.slowMs]}:{bleed:[v.bleed,v.bleedMs]};
    this.boom(credit,'fireworkBlade',{x:e.x,y:e.y},v.radius,v.power,now,{look:'fireworkBlade',tag:'firework',status});
  },
  hammerBlow(e,nx,ny,invMass,now){
    const v=V.rpsSword;
    if (invMass>0&&!e.tier) {e.pushVx=(e.pushVx||0)+nx*175*(v.hammerKnock-1)*invMass;e.pushVy=(e.pushVy||0)+ny*175*(v.hammerKnock-1)*invMass;}
    if (now>=(e.rpsStunAt||0)) {e.rpsStunAt=now+1000;this.applyStatus(e,{stun:V.rpsSword.hammerStunMs},now,null,0);}
  },
  hookEnemy(e,sk,now,id){
    const v=V.tipFishing,list=(sk.hooked||[]).filter(id=>{const h=this.byId(id);return h&&h.hookedUntil>now&&id!==e.id;});
    list.push(e.id);
    while (list.length>v.max) {const old=this.byId(list.shift());if (old) old.hookedUntil=0;}
    e.hookedUntil=now+v.durationMs;sk.hooked=list;this.markDom(e,id,e.hookedUntil);
  },
  tempestSweep(player,id,sk,now){
    const v=V.bladeTempest;
    const list=this.enemies.filter(e=>!(e.spawnUntil>now)&&!(e.invulnUntil>now)&&e.hp>0&&!e.tier&&!e.part&&!e.fixed&&near(e,player)<v.range+e.r).slice(0,v.maxTargets);
    this.addRenderZone('bladeTempest','tempestSweep',{x:player.x,y:player.y},now,500,{owner:id,look:'tempestSweep',r:v.range});
    for (const e of list) {e.sweptUntil=now+v.durationMs;e.sweptBy=id;}
    sk.swept=list.map(e=>e.id);
  },
  bellRing(player,id,now){
    const v=V.resonanceBell,bosses=new Set(),ids=new Set();
    for (const e of this.enemies) {
      if (!(e.hp>0)||near(e,player)>=v.range+e.r) continue;
      if (e.tier==='boss') bosses.add(e.id);
      else {ids.add(e.id);this.cancelDash(e,now);}
    }
    this.hazards=this.hazards.filter(h=>{
      if (h.marker||!(h.armAt>now)) return true;
      if (ids.has(h.sourceId)) return false;
      if (bosses.has(h.sourceId)&&!h.bellDelayed) {h.bellDelayed=true;h.armAt+=v.bossDelayMs;h.until+=v.bossDelayMs;}
      return true;
    });
    this.reward(id).hits.push({id:`bell-${++this.sequence}`,x:player.x,y:player.y,damage:0,burst:'resonanceBell',r:v.range});
  },
  // 도박사의 상자: opening one gives a random pick of heal, damage buff or experience.
  openChest(p,now,orb){
    if(orb){
      const skill=orb.mystery?'mysteryBoxAddict':orb.vending?'vendingMachine':'gamblerChest';
      this.addRenderZone(skill,'chestOpen',{x:orb.x,y:orb.y},now,380,{owner:String(p._id),look:'chestOpen',r:orb.r||22,variant:orb.mystery?'mystery':orb.vending?'vending':'gambler'});
    }
    if (orb&&orb.mystery) {this.mysteryBox(p,now);return {};}
    if (orb&&orb.energy) return this.batch28Can(p,now);
    if (orb&&orb.vending) return this.vendingCan(p,now);
    const id=String(p._id),v=V.gamblerChest,mod=modifiers(p.augments),sk=this.sk(this.combatState(id,p.lv||1)),pick=Math.floor(this.random()*3);
    if (pick===0) {sk.pendingHeal=(sk.pendingHeal||0)+Math.round(H(p)*v.heal*mod.healScale);return {};}
    if (pick===1) {sk.buffs.push({dmg:v.damage,steal:0,until:now+v.buffMs});return {};}
    return {xp:Math.max(1,Math.round(Math.max(0,rules.xpForLevel((p.lv||1)+1)-(p.xp||0))*v.xpShare))};
  },
  arenaAugs(players){
    if (this.mode!=='pve') return null;
    let lilli=false,brob=false,speed=false,mini=false;
    for (const p of players) {const own=modifiers(p.augments).own;lilli=lilli||!!own.lilliput;brob=brob||!!own.brobdingnag;speed=speed||!!own.speedrunMode;mini=mini||!!own.miniBoss;}
    if (!lilli&&!brob&&!speed&&!mini) return null;
    return {lilli,brob,mini,knock:lilli?V.lilliput.knockback:1,speed:(lilli?V.lilliput.slow:1)*(speed?V.speedrunMode.enemySpeed:1)};
  },
  sizeEnemy(e,a){
    const done=e.arenaSized||(e.arenaSized={});
    if (a.lilli&&!done.l) {done.l=1;if (e.tier!=='boss'&&!e.part) e.r=Math.round(e.r*V.lilliput.sizeScale*10)/10;}
    if (a.mini&&!done.m) {
      done.m=1;
      if (e.tier==='boss'&&!e.part&&!e.parentId) {
        const v=V.miniBoss;
        e.r=Math.round(e.r*v.sizeScale*10)/10;e.hp=Math.round(e.hp*(1-v.hpCut));e.hpmax=Math.round(e.hpmax*(1-v.hpCut));e.speedScale=(e.speedScale||1)*v.speedScale;
      }
    }
    if (a.brob&&!done.b) {
      done.b=1;
      if (e.tier!=='boss'&&!e.part) e.r=Math.round(e.r*V.brobdingnag.sizeScale*10)/10;
      if (!e.part) {e.hp=Math.round(e.hp*V.brobdingnag.enemyHp);e.hpmax=Math.round(e.hpmax*V.brobdingnag.enemyHp);}
    }
  },
  batch15Periodic(p,id,sk,mod,now,{ctxFor,timed}){
    const own=mod.own,dt=Math.min(.15,Math.max(0,(now-(sk.b15At||now))/1000));
    sk.b15At=now;
    if (own.elasticArm) timed('elasticArm',V.elasticArm.intervalMs,ctx=>{
      const v=V.elasticArm,t=this.enemies.filter(e=>!(e.spawnUntil>now)&&!(e.invulnUntil>now)&&e.hp>0&&!e.part&&near(e,p)<v.range+e.r).sort((a,b)=>near(b,p)-near(a,p))[0];
      if (!t) {sk.icd.elasticArm=0;return;}
      const d=near(t,p)||1;
      ctx.dx=(t.x-p.x)/d;ctx.dy=(t.y-p.y)/d;
      this.addZone(ctx,'elasticArm',{look:'elasticArm',shape:'line',at:'self',follow:true,len:Math.min(v.range,d+t.r),w:v.width,
        every:v.extendMs,last:v.extendMs+v.retractMs,power:v.power,once:true,tag:'elastic'});
    });
    if (own.laserPointer) timed('laserPointer',V.laserPointer.intervalMs,ctx=>{
      const v=V.laserPointer,a=p.sw_angle;
      if (!Number.isFinite(a)) return;
      const dx=-Math.sin(a),dy=-Math.cos(a),reach=(p.r||25)+(p.sw_r||0)+(p.sw_h||0);
      ctx.dx=dx;ctx.dy=dy;ctx.pos={x:p.x+dx*reach,y:p.y+dy*reach};
      this.addZone(ctx,'laserPointer',{look:'laserPointer',shape:'line',at:'self',len:v.len,w:v.width,power:v.power,once:true,tag:'laser'});
    });
    if (own.gamblerChest) {
      const v=V.gamblerChest;
      this.orbs=this.orbs.filter(o=>o.kind!=='chest'||o.mystery||o.owner!==id||o.until>now);
      timed('gamblerChest',v.intervalMs,()=>{
        if (this.orbs.some(o=>o.kind==='chest'&&!o.mystery&&o.owner===id)) return;
        const a=this.random()*Math.PI*2,lim=rules.worldLimit(this.mode)-40;
        this.orbs.push({id:`o-${++this.sequence}`,kind:'chest',owner:id,x:Math.round(Math.max(-lim,Math.min(lim,p.x+Math.cos(a)*v.spawnDist))),y:Math.round(Math.max(-lim,Math.min(lim,p.y+Math.sin(a)*v.spawnDist))),r:22,xp:0,until:now+v.durationMs});
      });
    }
    if (own.bladeTempest&&sk.swept&&sk.swept.length) {
      const v=V.bladeTempest,dir=Math.sign(p.sw_speed)||1,lim=rules.worldLimit(this.mode);
      sk.swept=sk.swept.filter(eid=>{
        const e=this.byId(eid);
        if (!e||e.sweptUntil<=now) return false;
        if(e.spawnReadyAt>now)return true;
        const dx=e.x-p.x,dy=e.y-p.y,d=Math.hypot(dx,dy)||1,step=v.push*dt;
        e.x=Math.max(-lim+e.r,Math.min(lim-e.r,e.x+-dy/d*dir*step));e.y=Math.max(-lim+e.r,Math.min(lim-e.r,e.y+dx/d*dir*step));
        return true;
      });
    }
    if (own.tipFishing&&sk.hooked&&sk.hooked.length) {
      const v=V.tipFishing,keep=(p.r||25)+(p.sw_r||0)+(p.sw_h||0);
      sk.hooked=sk.hooked.filter(eid=>{
        const e=this.byId(eid);
        if (!e||e.hookedUntil<=now) return false;
        if(e.spawnReadyAt>now)return true;
        const dx=p.x-e.x,dy=p.y-e.y,d=Math.hypot(dx,dy)||1,step=Math.min(v.pullSpeed*dt,Math.max(0,d-keep-(e.r||0)));
        e.x+=dx/d*step;e.y+=dy/d*step;
        return true;
      });
    }
  },
  clockSweep(player,state,mod,pose,now){
    const v=V.clockHands,tau=Math.PI*2,step=tau/v.sectors,sk=this.sk(state),id=String(player._id);
    const sector=Math.floor((((pose.sw_angle%tau)+tau)%tau)/step),prev=sk.clockSector;
    sk.clockSector=sector;
    if (prev===undefined||prev===sector||now<(sk.clockAt||0)) return;
    sk.clockAt=now+v.minGapMs;
    const cut=sector===(prev+1)%v.sectors?sector:sector===(prev+v.sectors-1)%v.sectors?prev:sector,a=cut*step;
    this.addZone(this.ctxAt(player,id,sk,mod,now,{x:player.x,y:player.y},-Math.sin(a),-Math.cos(a)),'clockHands',{look:'clockHands',shape:'line',at:'self',len:v.len,w:v.width,power:v.power,once:true,tag:'clock'},{aug:true,rehitMs:v.rehitMs});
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
  cloneBug(state){
    const f=this.sk(state).flags;
    f.cloneBug=Math.min(V.bladeCloneBug.max,(f.cloneBug||0)+1);
  },
  // 투사체 아군화: once a second, each owner turns the enemy shot nearest to them.
  betrayShots(betrayers,now){
    const v=V.shotBetrayal,shots=[];
    for (const s of this.projectiles) {
      if (s.owner!=='enemy'||s.until<=now||s.unblockable||s.kind==='sickle'||s.kind==='wheel'||s.kind==='guardianOrb'||s.recallBlade) continue;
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
      until:now+v.flightMs,hitIds:[],crit:!!mod.own.deadlyReflect,returnAt:0,land:null,homing:0,pierce:false,batable:false,swattable:false});
    this.reward(id).hits.push({id:`betray-${++this.sequence}`,x:s.x,y:s.y,toX:t.x,toY:t.y,damage:0,burst:'betray'});
  },
  mirrorShot(s){
    const lim=rules.worldLimit(this.mode),v=V.mirrorRoom;
    let bounced=false;
    if (Math.abs(s.x)>=lim) {s.vx=-s.vx;s.x=Math.max(-lim,Math.min(lim,s.x));bounced=true;}
    if (Math.abs(s.y)>=lim) {s.vy=-s.vy;s.y=Math.max(-lim,Math.min(lim,s.y));bounced=true;}
    if (!bounced) return;
    s.mirrored=true;s.hitIds=[];s.damage=Math.round(s.damage*(1+v.damage));s.until+=v.extraFlightMs;
  },
  mirrorFlight(z){
    const lim=rules.worldLimit(this.mode),v=V.mirrorRoom;
    let bounced=false;
    if (Math.abs(z.x)>=lim) {z.dirX=-z.dirX;z.x=Math.max(-lim,Math.min(lim,z.x));bounced=true;}
    if (Math.abs(z.y)>=lim) {z.dirY=-z.dirY;z.y=Math.max(-lim,Math.min(lim,z.y));bounced=true;}
    if (!bounced) return;
    z.mirrored=true;z.power*=1+v.damage;z.flight.range+=z.flight.speed*v.extraFlightMs/1000;
  },
  batch16Periodic(p,id,sk,mod,now,{timed}){
    const own=mod.own;
    if (own.enemyInfighting) timed('enemyInfighting',V.enemyInfighting.intervalMs,()=>{
      const v=V.enemyInfighting,list=this.enemies.filter(e=>e.hp>0&&!e.tier&&!e.part&&!e.parentId&&!e.fixed&&near(e,p)<v.range+e.r);
      if (list.length<2) {sk.icd.enemyInfighting=now+1000;return;}
      const n=Math.min(v.maxTargets,Math.ceil(list.length*v.share));
      for (let i=0;i<n;i++) {
        const e=list.splice(Math.floor(this.random()*list.length),1)[0];
        e.infightUntil=now+Math.round(v.durationMs*this.domScale(id,mod));e.infightBy=id;this.markDom(e,id,e.infightUntil,mod);
      }
    });
    if (own.gravityToy) timed('gravityToy',V.gravityToy.intervalMs,()=>{
      const a=this.random()*Math.PI*2;
      sk.gravToy={until:now+V.gravityToy.durationMs,dx:Math.cos(a),dy:Math.sin(a)};
    });
    if (own.mirrorRoom) timed('mirrorRoom',V.mirrorRoom.intervalMs,()=>{sk.mirrorUntil=now+V.mirrorRoom.durationMs;});
  },
  batch16Tick(players,now,dt){
    const lim=rules.worldLimit(this.mode),pve=this.mode==='pve';
    const move=(o,dx,dy,r)=>{o.x=Math.max(-lim+r,Math.min(lim-r,o.x+dx));o.y=Math.max(-lim+r,Math.min(lim-r,o.y+dy));};
    for (const p of players) {
      const id=String(p._id),st=this.attackState.get(id),sk=st&&st.sk;
      if (!sk) continue;
      const g=sk.gravToy;
      if (g&&now<g.until&&pve) {
        const gm=modifiers(p.augments),step=V.gravityToy.speed*dt*this.domScale(id,gm);
        for (const e of this.enemies) if (e.hp>0&&!e.part&&!e.parentId&&!e.fixed&&e.tier!=='boss') {move(e,g.dx*step,g.dy*step,e.r||20);this.markDom(e,id,g.until,gm);}
        for (const s of this.projectiles) if (s.owner==='enemy') {s.x+=g.dx*step;s.y+=g.dy*step;}
      }
      if (pve&&modifiers(p.augments).own.xpBomb) {
        const v=V.xpBomb;
        let n=0;
        for (let i=this.orbs.length-1;i>=0&&n<v.maxPerTick;i--) {
          const o=this.orbs[i];
          if (o.kind==='capture'||o.kind==='chest'||o.vac||!(o.born>0)||now-o.born<v.fuseMs) continue;
          this.orbs.splice(i,1);n++;
          this.boom(id,'xpBomb',{x:o.x,y:o.y},v.radius,v.power,now,{look:'xpBomb',tag:'xpBomb'});
        }
      }
    }
    for (const e of this.enemies) {
      if (!(e.hp>0)) continue;
      if (e.infightUntil>now&&now>=(e.infightHitAt||0)) {
        const v=V.enemyInfighting,owner=this.playerInfo.get(e.infightBy);
        const o=owner&&this.enemies.find(x=>x!==e&&x.hp>0&&!x.part&&!x.parentId&&near(x,e)<(x.r||20)+(e.r||20)+8);
        if (o) {
          const mod=modifiers(owner.augments),amount=Math.max(1,Math.round(this.skillBase(owner,mod,this.sk(this.combatState(e.infightBy,owner.lv||1)),now)*v.power));
          e.infightHitAt=now+v.hitMs;
          if (o.infightUntil>now) o.infightHitAt=now+v.hitMs;
          this.damageEnemy(e,amount,e.infightBy,{flags:{aug:'enemyInfighting',shock:true,fromX:o.x,fromY:o.y}},now);
          this.damageEnemy(o,amount,e.infightBy,{flags:{aug:'enemyInfighting',shock:true,fromX:e.x,fromY:e.y}},now);
          continue;
        }
      }
      if (!e.part&&e.exhaustSpreads?.length) {
        e.exhaustSpreads=e.exhaustSpreads.filter(cast=>cast.until>now);
        for (const cast of e.exhaustSpreads) for (const o of this.enemies) {
          if (!(o.hp>0)||o.part||cast.seen.has(o.id)||near(o,e)>=(o.r||20)+(e.r||20)+4) continue;
          cast.seen.add(o.id);
          o.exhaustUntil=Math.max(o.exhaustUntil||0,cast.until);
          (o.exhaustSpreads||(o.exhaustSpreads=[])).push(cast);
          this.addRenderZone('exhaustPandemic','exhaustPandemic',{x:(e.x+o.x)/2,y:(e.y+o.y)/2},now,280,{look:'exhaustPandemic',r:34});
        }
      }
      if (e.burnUntil>now&&e.burnBy&&!e.part&&now>=(e.fusionAt||0)) {
        const owner=this.playerInfo.get(e.burnBy);
        if (!owner||!modifiers(owner.augments).own.igniteFusion) continue;
        const o=this.enemies.find(x=>x!==e&&x.hp>0&&!x.part&&x.burnUntil>now&&x.burnBy===e.burnBy&&now>=(x.fusionAt||0)&&near(x,e)<(x.r||20)+(e.r||20)+2);
        if (!o) continue;
        const v=V.igniteFusion;
        e.fusionAt=now+v.intervalMs;o.fusionAt=e.fusionAt;
        this.boom(e.burnBy,'igniteFusion',{x:(e.x+o.x)/2,y:(e.y+o.y)/2},v.radius,v.power,now,{look:'igniteFusion',tag:'fusion'});
      }
    }
  },
  skillBladeAllowed(blade,player,mod,castState){
    const m=/^sk-([a-zA-Z]+)-\d+$/.exec(blade);if (!m) return null;
    const kind=m[1],state=castState||this.attackState.get(String(player._id)),sk=state&&state.sk,now=this.lastTime??0,own=mod.own;
    const active=id=>sk&&sk.activeUntil&&now<(sk.activeUntil[id]||0)+500;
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
    if (kind==='growTwin') return own.growingTwinBlades&&slot<V.growingTwinBlades.max?V.growingTwinBlades.power:0;
    if (kind==='myriad') return own.myriadBladeDance?V.myriadBladeDance.power:0;
    if (kind==='planet') return own.planetSystem&&slot<V.planetSystem.planets?V.planetSystem.planetPower:0;
    if (kind==='moon') return own.planetSystem&&slot<V.planetSystem.planets*V.planetSystem.moons?V.planetSystem.moonPower:0;
    if (BLADE_OWNER[kind]) return own[BLADE_OWNER[kind]]?SK_BLADES[kind].power:0;
    if (kind==='giantRainbow') return own.rainbowKing&&active('giantRainbow')?SK_BLADES[kind].power:0;
    return 0;
  },
  // ----- Synergy (set bonus) combat hooks -----
  summonSizeMult(mod,sk,now){
    const tier=mod&&mod.synergy&&mod.synergy.summoner||0;
    const base=tier>=4?(mod.summonSizeScale||1.25):1;
    const frenzy=tier>=9&&sk&&now<(sk.synSummonFrenzyUntil||0)?1.5:1;
    return base*frenzy;
  },
  summonDamageMult(mod,sk,now,e,ownerId){
    const tier=mod&&mod.synergy&&mod.synergy.summoner||0;
    if (tier<2) return 1;
    let m=mod.summonDamageScale;
    if (tier>=6&&e&&e.commandMarkUntil>now&&e.commandMarkBy===ownerId) m*=1.35;
    if (tier>=9&&sk&&sk.synSummonFrenzyUntil>now) m*=1.5;
    return m;
  },
  summonOf(id){
    const o=this.lastPlayers&&this.lastPlayers.find(p=>String(p._id)===id),st=this.attackState.get(id);
    return o?{mod:modifiers(o.augments),sk:st&&st.sk}:null;
  },
  summonSpeedMult(mod,sk,now){
    const tier=mod&&mod.synergy&&mod.synergy.summoner||0;
    const base=tier>=6?(mod.summonSpeedScale||1.25):1;
    const frenzy=tier>=9&&sk&&now<(sk.synSummonFrenzyUntil||0)?1.5:1;
    return base*frenzy;
  },
  onCritSynergy(credit,attacker,mod,e,info,now){
    const tier=mod&&mod.synergy&&mod.synergy.crit||0;
    if (tier<4||!attacker) return;
    const aug=info&&info.flags&&info.flags.aug;
    if (aug==='synCritNova'||aug==='synCritWave') return;
    const state=this.combatState(credit,attacker.lv||1),sk=this.sk(state);
    if (!(sk.critFocusUntil>now)) {
      const cd=tier>=6?2000:3000;
      if (now>=(sk.critStackAt||0)) {
        sk.critStackAt=now+cd;
        sk.critStacks=(sk.critStacks||0)+1;
        if (sk.critStacks>=4) {
          sk.critStacks=0;
          const dur=tier>=9?6000:4000;
          sk.critFocusUntil=now+dur;
          sk.flags.synCritFocus=dur;
          if (tier>=9) {
            const base=this.skillBase(attacker,mod,sk,now),r=340;
            const dmg=Math.max(1,Math.round(base*2.2*mod.critDamage));
            this.blasts.push({id:`synCrit-${++this.sequence}`,x:attacker.x,y:attacker.y,r,at:now,kind:'crit'});
            this.reward(credit).hits.push({id:`synCrit-${++this.sequence}`,x:attacker.x,y:attacker.y,damage:0,burst:'crit'});
            for (const o of [...this.enemies]) {
              if (o.hp>0&&Math.hypot(o.x-attacker.x,o.y-attacker.y)<r+(o.r||0)) {
                this.damageEnemy(o,dmg,credit,{critRolled:true,flags:{crit:true,aug:'synCritNova',shock:true,fromX:attacker.x,fromY:attacker.y}},now);
              }
            }
          }
        }
      }
    }
    if (tier>=6&&sk.critFocusUntil>now&&info&&info.sword&&this.icd(sk,'synCritWave',250,now)) {
      const ang=Number.isFinite(info.angle)?info.angle:(Number.isFinite(attacker.sw_angle)?attacker.sw_angle:0);
      const dx=-Math.sin(ang),dy=-Math.cos(ang);
      const ctx=this.ctxAt(attacker,credit,sk,mod,now,{x:attacker.x,y:attacker.y},dx,dy);
      this.addZone(ctx,'synCritWave',{look:'synCritWave',shape:'line',at:'self',len:460,w:64,power:0.9,once:true,tag:'synCritWave'},{aug:true});
    }
  },
  emitWindWave(player,id,sk,mod,now){
    const tier=mod&&mod.synergy&&mod.synergy.spinManiac||0;
    if (tier<4) return;
    const r=tier>=9?370:tier>=6?300:220;
    const power=tier>=9?2.2:tier>=6?1.6:1.1;
    const push=tier>=9?1200:tier>=6?900:0;
    const base=this.skillBase(player,mod,sk,now);
    this.zones.push({id:`z-${++this.sequence}`,owner:id,skill:'synWindWave',look:'synWindWave',tag:'windWave',shape:'circle',x:player.x,y:player.y,r,born:now,armAt:now,nextAt:now,ticksLeft:1,until:now+320,power,base,push,pushOut:true,windKnock:tier>=9,hitIds:new Set(),aug:true});
    if (tier>=6) {
      for (const s of this.projectiles) {
        if (s.owner!=='enemy'||s.until<=now||s.unblockable) continue;
        if (Math.hypot(s.x-player.x,s.y-player.y)<r+(s.r||8)) {
          this.clearShot(s,id,now);
          this.reward(id).hits.push({id:s.id,x:s.x,y:s.y,damage:0,deflect:true});
        }
      }
    }
  },
  onDemoExplosion(owner,p,mod,sk,at,r,power,now,extra){
    const tier=mod&&mod.synergy&&mod.synergy.demolitionist||0;
    if (tier<6||!p) return;
    const x=at.x,y=at.y;
    if (!(extra&&extra.demoEcho)&&!(extra&&extra.demoMega)) {
      const later=sk.later||(sk.later=[]);
      later.push({at:now+400,run:(t)=>{
        this.boom(owner,'synDemoEcho',{x,y},Math.max(40,Math.round(r*0.85)),power*0.55,t,{look:'synDemoEcho',demoEcho:true,noDemoScale:true,tag:'demoEcho'});
      }});
    }
    if (tier>=9&&!(extra&&extra.demoMega)) {
      sk.demoCount=(sk.demoCount||0)+1;
      if (sk.demoCount>=12) {
        sk.demoCount-=12;
        const stages=[{delay:0,rScale:0.72,pScale:0.7},{delay:180,rScale:0.9,pScale:0.9},{delay:360,rScale:1.1,pScale:1.15}];
        const radScale=1+((mod.explosionRadiusScale||1)-1)*0.5;
        const later=sk.later||(sk.later=[]);
        for (const st of stages) {
          const run=(t)=>{
            const mr=Math.round(300*st.rScale*radScale);
            this.blasts.push({id:`synMega-${++this.sequence}`,x,y,r:mr,at:t,kind:'mega'});
            this.boom(owner,'synDemoMega',{x,y},mr,2.0*st.pScale,t,{look:'synDemoMega',demoMega:true,noDemoScale:true,tag:'megaBlast'});
          };
          if (st.delay===0) run(now);
          else later.push({at:now+st.delay,run});
        }
      }
    }
  },
  applyDemoHit(e,z,mod,now){
    const tier=mod&&mod.synergy&&mod.synergy.demolitionist||0;
    if (tier<4||!(e.hp>0)) return;
    this.applyStatus(e,{slow:[0.7,2000]},now,z.owner,0);
    if (z.demoMega) {
      if (now>=(e.demoStunCd||0)) {
        e.demoStunCd=now+3000;
        this.applyStatus(e,{stun:1500},now,z.owner,0);
      }
    } else if (tier>=6&&now>=(e.demoStunCd||0)&&this.random()<0.3) {
      e.demoStunCd=now+3000;
      this.applyStatus(e,{stun:1000},now,z.owner,0);
    }
  },
  synergyTick(p,id,sk,mod,now,dt){
    const syn=mod&&mod.synergy;
    if (!syn) return;
    const every=ms=>this.noCooldown?Math.min(ms,4000):ms;
    // 2. 검의 공명 (6/9): extra blade volley + 9-tier overdrive
    if (syn.swordResonance>=6) {
      const srTier=syn.swordResonance;
      if (srTier>=9&&now>=(sk.synResonanceOverdriveAt||0)) {
        sk.synResonanceOverdriveAt=now+every(12000);
        sk.synResonanceOverdriveUntil=now+4000;
        sk.flags.synResonanceOverdrive=4000;
      }
      const over=srTier>=9&&now<(sk.synResonanceOverdriveUntil||0);
      const iv=over?2000:(srTier>=9?4000:6000);
      if (now>=(sk.synResonanceVolleyAt||0)&&sk.extraBladePoses&&sk.extraBladePoses.length) {
        const live=this.enemies.filter(e=>!(e.spawnUntil>now)&&!(e.invulnUntil>now)&&e.hp>0&&!e.part&&near(e,p)<760);
        if (live.length) {
          sk.synResonanceVolleyAt=now+every(iv);
          const poses=sk.extraBladePoses.slice(0,12);
          for (const bp of poses) {
            const ox=bp.x??p.x,oy=bp.y??p.y,reach=(p.r||25)+(bp.sw_r||0);
            const bx=ox-Math.sin(bp.sw_angle||0)*reach,by=oy-Math.cos(bp.sw_angle||0)*reach;
            let best=null,bestD=Infinity;
            for (const e of live) {
              const d=Math.hypot(e.x-bx,e.y-by);
              if (d<bestD) {bestD=d;best=e;}
            }
            if (!best) continue;
            const d=bestD||1,dx=(best.x-bx)/d,dy=(best.y-by)/d;
            const ctx=this.ctxAt(p,id,sk,mod,now,{x:bx,y:by},dx,dy);
            this.addZone(ctx,'synResonance',{look:'synResonance',shape:'line',at:'self',len:420,w:42,power:srTier>=9?1.0:0.75,once:true,first:srTier<9,tag:'synResonanceBolt'},{aug:true});
          }
        }
      }
    }
    // 3. 소환사 (9): 총공격 호령 (giant frenzy + end soul pulse)
    if (syn.summoner>=9) {
      if (sk.synSummonFrenzyActive&&now>=(sk.synSummonFrenzyUntil||0)) {
        sk.synSummonFrenzyActive=false;
        const spots=[];
        for (const z of this.zones) {
          if (spots.length>=10) break;
          if (z.owner===id&&z.until>now&&isSummonZone(z)) spots.push({x:z.x,y:z.y});
        }
        for (const d of [...this.decoys,...this.tamedVariants]) {
          if (spots.length>=10) break;
          if (d.owner===id&&d.until>now&&d.hp>0) spots.push({x:d.x,y:d.y});
        }
        if (sk.summonPoses&&now-(sk.summonPosesAt||0)<1200) {
          for (const sp of sk.summonPoses) {
            if (spots.length>=10) break;
            spots.push(sp);
          }
        }
        for (const at of spots) this.boom(id,'synSummonPulse',at,200,1.2,now,{look:'synSummonPulse',tag:'soulPulse'});
      }
      if (now>=(sk.synSummonFrenzyAt||0)) {
        sk.synSummonFrenzyAt=now+every(10000);
        sk.synSummonFrenzyUntil=now+4000;
        sk.synSummonFrenzyActive=true;
        sk.flags.synSummonFrenzy=4000;
      }
    }
    // 4. 회전광 (9): 폭풍의 화신 spin speed surge
    if (syn.spinManiac>=9&&now>=(sk.synSpinOverdriveAt||0)) {
      sk.synSpinOverdriveAt=now+every(10000);
      sk.synSpinOverdriveUntil=now+3000;
      sk.flags.synSpinOverdrive=3000;
    }
    // 5. 폭주족 (4/6/9): move distance shockwave, wind barrier, Runner's High
    if (syn.speedDemon>=4) {
      const sdTier=syn.speedDemon;
      const moved=sk.sdLastX!=null?Math.min(350,Math.hypot(p.x-sk.sdLastX,p.y-sk.sdLastY)):0;
      sk.sdLastX=p.x;sk.sdLastY=p.y;
      if (moved>0) {
        sk.sdStepAcc=(sk.sdStepAcc||0)+moved;
        if (sk.sdStepAcc>=650) {
          sk.sdStepAcc%=650;
          const high=sdTier>=9&&now<(sk.synRunnersHighUntil||0);
          const baseR=sdTier>=6?240:180,baseP=sdTier>=6?1.35:0.9;
          const r=Math.round(baseR*(high?1.6:1)),power=baseP*(high?1.8:1);
          this.zones.push({id:`z-${++this.sequence}`,owner:id,skill:'synSpeedWave',look:'synSpeedWave',tag:high?'runnersHighWave':'speedWave',shape:'circle',x:p.x,y:p.y,r,born:now,armAt:now,nextAt:now,ticksLeft:1,until:now+300,power,base:this.skillBase(p,mod,sk,now),hitIds:new Set(),aug:true});
        }
        if (sdTier>=6&&!sk.sdWardReady) {
          sk.sdWardAcc=(sk.sdWardAcc||0)+moved;
          if (sk.sdWardAcc>=2200&&now>=(sk.sdWardCd||0)) {
            sk.sdWardAcc=0;sk.sdWardReady=true;sk.sdWardCd=now+6000;
            sk.flags.synWindWard=1;
            this.reward(id).hits.push({id:`windWard-${++this.sequence}`,x:p.x,y:p.y,damage:0,blocked:true});
          }
        }
        if (sdTier>=9&&!(sk.synRunnersHighUntil>now)) {
          sk.sdHighAcc=(sk.sdHighAcc||0)+moved;
          if (sk.sdHighAcc>=5500) {
            sk.sdHighAcc=0;
            sk.synRunnersHighUntil=now+5000;
            sk.flags.synRunnersHigh=5000;
          }
        }
      }
    }
    // 6. 거신 (9): 거신의 강림 ultra-giant surge
    if (syn.titan>=9&&now>=(sk.synTitanGiantAt||0)) {
      sk.synTitanGiantAt=now+every(12000);
      sk.synTitanGiantUntil=now+4000;
      sk.flags.synTitanGiant=4000;
    }
    // 9. 시간술사 (6+): accelerate server-side skill cooldowns during 시간 왜곡
    if (syn.chronomancer>=6&&now<(sk.synChronoUntil||0)) {
      const shave=dt*500;
      for (const sid of rules.validSkills(p.loadout)) {
        if (sk.castAt[sid]) sk.castAt[sid]-=shave;
        if (sk.charges&&sk.charges[sid]&&sk.charges[sid].next>now) sk.charges[sid].next-=shave;
      }
      const st=this.attackState.get(id);
      if (st&&st.burstAt&&st.burstAt.slam) st.burstAt.slam-=shave;
    }
    // 10. 지배자 (9): 절대 지배 viewport bind/stun + forced domination
    if (syn.dominator>=9&&now>=(sk.synDomBindAt||0)) {
      sk.synDomBindAt=now+every(12000);
      this.zones.push({id:`z-${++this.sequence}`,owner:id,skill:'synDomBind',look:'synDomBind',tag:'domBind',shape:'circle',x:p.x,y:p.y,r:750,born:now,armAt:now,nextAt:now,ticksLeft:0,until:now+550,power:0,hitIds:new Set(),aug:true});
      for (const e of this.enemies) {
        if (!(e.hp>0)||e.part||near(e,p)>750+(e.r||0)) continue;
        if (e.tier==='boss') {
          e.skSlow=Math.min(e.skSlow&&e.skSlowUntil>now?e.skSlow:1,0.45);
          e.skSlowUntil=Math.max(e.skSlowUntil||0,now+1500);
        } else {
          e.stunUntil=Math.max(e.stunUntil||0,now+1500);
          e.rootedBy=id;e.rootedUntil=Math.max(e.rootedUntil||0,now+1500);
        }
        e.dominatedUntil=Math.max(e.dominatedUntil||0,now+3000);
      }
    }
    this.synergyExtraTick(p,id,sk,mod,now,dt);
    // 11. 불굴 (4/6/9): 철벽 충전 shield + stacks -> 철벽 파동 / 금강불괴 / 불굴의 요새
    if (syn.resolve>=4) {
      const rTier=syn.resolve;
      const rv=resolveVals(rTier),iv=rv.intervalMs;
      if (sk.synResolveAt===undefined) sk.synResolveAt=now+every(iv);
      if (now>=sk.synResolveAt) {
        sk.synResolveAt=now+every(iv);
        this.giveShield({sk,player:p,now},H(p)*rv.shieldPct,rv.shieldMs);
        sk.synResolveStacks=(sk.synResolveStacks||0)+1;
        if (sk.synResolveStacks>=rv.stacksNeeded) {
          sk.synResolveStacks=0;
          const r=rv.waveRadius,power=rv.wavePower,push=rv.wavePush;
          const base=this.skillBase(p,mod,sk,now);
          this.zones.push({id:`z-${++this.sequence}`,owner:id,skill:'synResolveWave',look:'synResolveWave',tag:'resolveWave',shape:'circle',x:p.x,y:p.y,r,born:now,armAt:now,nextAt:now,ticksLeft:1,until:now+360,power,base,push,pushOut:true,hitIds:new Set(),aug:true});
          if (rTier>=6) {
            for (const s of this.projectiles) {
              if (s.owner!=='enemy'||s.until<=now||s.unblockable) continue;
              if (Math.hypot(s.x-p.x,s.y-p.y)<r+(s.r||8)) {
                s.until=0;
                this.reward(id).hits.push({id:s.id,x:s.x,y:s.y,damage:0,deflect:true});
              }
            }
          }
          if (rTier>=9) {
            const until=now+rv.invulnerableMs;
            this.invulnerableUntil.set(id,Math.max(this.invulnerableUntil.get(id)||0,until));
            p.invulnerableUntil=Math.max(p.invulnerableUntil||0,until);
            sk.flags.synResolveInvuln=rv.invulnerableMs;
            this.zones.push({id:`z-${++this.sequence}`,owner:id,skill:'synResolveAegis',look:'synResolveAegis',tag:'resolveAegis',shape:'circle',x:p.x,y:p.y,r:rv.ringRadius,follow:true,born:now,armAt:now,nextAt:now,every:350,ticksLeft:9,until,power:rv.ringPower,base,push:rv.ringPush,pushOut:true,hitIds:new Set(),aug:true});
          }
        }
      }
    }
  },
  isFireDamage(info){
    const f=info&&info.flags;
    if (!f) return false;
    return !!(f.burn||f.fire||FIRE_DAMAGE_SOURCES.has(f.skill)||FIRE_DAMAGE_SOURCES.has(f.aug));
  },
  pyroTick(now,dt){
    let pillars=0;
    for (const e of this.enemies) {
      if (!(e.hp>0)||!(e.burnUntil>now)) {
        if (e.pyroHeat||e.overheated) {e.pyroHeat=0;e.overheated=false;}
        continue;
      }
      const owner=e.burnBy&&this.playerInfo.get(e.burnBy);
      const mod=owner&&modifiers(owner.augments);
      const tier=mod&&mod.synergy&&mod.synergy.pyromancer||0;
      if (tier<4) {
        if (e.pyroHeat||e.overheated) {e.pyroHeat=0;e.overheated=false;}
        continue;
      }
      const rate=tier>=6?0.3:0.15,cap=tier>=9?1.2:0.6;
      e.pyroHeat=Math.min(cap,(e.pyroHeat||0)+rate*dt);
      if (tier>=6&&e.pyroHeat>=0.6) e.overheated=true;
      if (tier>=9&&e.overheated&&pillars<6&&now>=(e.solarPillarAt||0)) {
        pillars++;
        e.solarPillarAt=now+(this.noCooldown?2500:4000);
        const st=this.attackState.get(e.burnBy),sk=st&&this.sk(st);
        if (sk) {
          const base=this.skillBase(owner,mod,sk,now);
          this.zones.push({id:`z-${++this.sequence}`,owner:e.burnBy,skill:'synSolarPillar',look:'synSolarPillar',tag:'solarPillar',shape:'circle',x:e.x,y:e.y,r:130,born:now,armAt:now,nextAt:now,ticksLeft:1,until:now+420,power:1.5,base,fire:true,status:{burn:[0.35,3000]},hitIds:new Set(),aug:true});
        }
      }
    }
  },
  onChronoCast(player,id,sk,mod,now){
    const tier=mod&&mod.synergy&&mod.synergy.chronomancer||0;
    if (tier<4) return;
    const need=tier>=6?15:20;
    sk.chronoCasts=(sk.chronoCasts||0)+1;
    if (sk.chronoCasts<need) return;
    sk.chronoCasts=0;
    const dur=4000;
    sk.synChronoUntil=now+dur;
    sk.flags.synChrono=dur;
    if (tier>=9) {
      sk.refunds.push({allSkills:true,pct:0.5});
      const st=this.attackState.get(id);
      for (const sid of rules.validSkills(player.loadout)) {
        const sp=specFor(sid,player.augments),dd=def(sid);
        const cd=((sp?sp.cooldown:dd&&dd.cooldown)||0)*mod.hasteCooldown;
        if (sk.castAt[sid]&&cd>0) {
          const left=sk.castAt[sid]+cd-now;
          if (left>0) sk.castAt[sid]-=left*0.5;
        }
        if (sk.charges&&sk.charges[sid]&&sk.charges[sid].next>now) sk.charges[sid].next-=(sk.charges[sid].next-now)*0.5;
        if (sid==='slam'&&st&&st.burstAt&&st.burstAt.slam&&cd>0) {
          const left=st.burstAt.slam+cd-now;
          if (left>0) st.burstAt.slam-=left*0.5;
        }
      }
    }
  },
  onDomHit(e,credit,attacker,mod,info,now){
    if (!mod||!(mod.synergy&&mod.synergy.dominator>=6)||!(now<(e.dominatedUntil||0))) return;
    const f=info&&info.flags;
    if (f&&(f.burn||f.bleed||f.aug==='synDomPulse')) return;
    e.domHits=(e.domHits||0)+1;
    if (e.domHits<5) return;
    e.domHits=0;
    const st=this.attackState.get(credit),sk=st&&this.sk(st);
    if (!sk) return;
    const base=this.skillBase(attacker,mod,sk,now);
    this.zones.push({id:`z-${++this.sequence}`,owner:credit,skill:'synDomPulse',look:'synDomPulse',tag:'domPulse',shape:'circle',x:e.x,y:e.y,r:180,born:now,armAt:now,nextAt:now,ticksLeft:1,until:now+340,power:0.8,base,pull:200,domPulse:true,hitIds:new Set(),aug:true});
  },
  onResolveBlock(id,sk,mod,now){
    if (!mod||!(mod.synergy&&mod.synergy.resolve>=4)||!sk||!sk.synResolveAt) return;
    if (this.icd(sk,'synResolveRefund',500,now)) {
      const rv=resolveVals(mod.synergy.resolve);
      sk.synResolveAt=Math.max(now,sk.synResolveAt-rv.intervalMs*rv.blockRefund);
    }
  },
  onImmortalHeal(p,mod,amount,now){
    const tier=mod&&mod.synergy&&mod.synergy.immortal||0;
    if (tier<4||!(amount>0)) return;
    const id=String(p._id),st=this.attackState.get(id);
    if (!st) return;
    const sk=this.sk(st);
    const skip=Math.min(amount,sk.immortalWaveHeal||0);
    if (skip>0) sk.immortalWaveHeal=Math.max(0,(sk.immortalWaveHeal||0)-skip);
    const counted=amount-skip;
    if (!(counted>0)) return;
    const threshold=Math.max(1,H(p)*0.15);
    sk.immortalHealAcc=(sk.immortalHealAcc||0)+counted;
    if (sk.immortalHealAcc>=threshold&&this.icd(sk,'synLifeWave',350,now)) {
      sk.immortalHealAcc=Math.min(threshold*2,sk.immortalHealAcc-threshold);
      const r=tier>=9?280:tier>=6?240:180;
      const power=tier>=9?1.6:tier>=6?1.3:0.9;
      const status=tier>=6?{slow:[0.7,2000]}:null;
      const base=this.skillBase(p,mod,sk,now);
      this.zones.push({id:`z-${++this.sequence}`,owner:id,skill:'synLifeWave',look:'synLifeWave',tag:'lifeWave',shape:'circle',x:p.x,y:p.y,r,born:now,armAt:now,nextAt:now,ticksLeft:1,until:now+360,power,base,status,hitIds:new Set(),aug:true,lifeWaveHeal:tier>=9});
      if (tier>=9) {
        this.giveShield({sk,player:p,now},H(p)*0.15,4000);
        const later=sk.later||(sk.later=[]);
        later.push({at:now+350,run:(t)=>{
          const cur=this.playerInfo.get(id)||p;
          if (!(cur.hp>0)) return;
          this.zones.push({id:`z-${++this.sequence}`,owner:id,skill:'synLifeWave',look:'synLifeWave',tag:'lifeWave',shape:'circle',x:cur.x,y:cur.y,r:Math.round(r*1.25),born:t,armAt:t,nextAt:t,ticksLeft:1,until:t+380,power,base:this.skillBase(cur,mod,sk,t),status,hitIds:new Set(),aug:true,lifeWaveHeal:true});
        }});
      }
    }
  },
};
// Turret blades gain T-04's bonus.
function install(Arena){Object.assign(Arena.prototype,methods);}
module.exports={install,SUMMON_POWER,SK_BLADES};
