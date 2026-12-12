// Augment batch 21 (Gemini spec 08): installed onto EnemyArena beside batch20.js.
const rules=require('../../../frontend/src/gameRules');
const {playerWeaponTouches}=require('../../../frontend/src/playerWeaponGeometry');
const {modifiers}=rules,V=rules.AUGMENT_VALS;
const near=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const H=p=>p.hpmax||100;
const SERVER_KEYS=['breakHits','guardBrokenUntil','guardBrokenAt','clashUntil','clashCd','clashBy','bossStaggerUntil','bossStaggerAt','bossStaggerCd','bossStaggerProcs','superconductUntil','superconductContactUntil','overloadCd','meltCd','triElemCd','silenceCd','cutCd','baitCd','trapRootCd','decoyBackfireAt','stolenBy','stolenUntil','confuseUntil','confuseAngle'];
const SUMMONERS=new Set(['brood','herald','sculptor']);
const STRUCTURES=new Set(['stake','pillar','resobell','knot','cannon']);
const STATUS_KEYS=['root','stun','slow','burn','bleed'];
const foe=e=>e.hp>0&&!e.part;
const regularFoe=e=>e.hp>0&&!e.tier&&!e.part&&!e.parentId&&!e.fixed&&e.type!=='segment';
const slowed=(e,now)=>e.skSlowUntil>now||e.rootedUntil>now||e.exhaustUntil>now||e.frozenUntil>now||(e.overheated&&e.burnUntil>now);

const methods={
  batch21Periodic(p,id,sk,mod,now){
    const own=mod.own;
    if (own.legendarySword&&sk.legendDone&&now>=(sk.icd.legendFlag||0)) {sk.icd.legendFlag=now+2000;sk.flags.legendSword=1;}
    if (own.enrageReversal) {
      const v=V.enrageReversal;
      sk.enrageRev=this.enemies.some(e=>e.hp>0&&e.tier==='boss'&&!e.part&&(e.enraged||e.hp<=e.hpmax*v.hpBelow));
      if (sk.enrageRev&&now>=(sk.icd.enrageRev||0)) {sk.icd.enrageRev=now+300;sk.flags.enrageRev=600;}
    } else sk.enrageRev=false;
    if (own.chargeBait) {
      const v=V.chargeBait,{DASH_PHASES}=require('./enemies');
      for (const e of this.enemies) {
        if (!foe(e)||e.tier==='boss'||e.fixed||!DASH_PHASES.has(e.phase)||now<(e.baitCd||0)) continue;
        const gap=near(e,p)-(e.r||0)-(p.r||25);
        if (gap<=0||gap>v.grazeRadius) continue;
        const vx=e.vx||0,vy=e.vy||0,speed=Math.hypot(vx,vy);
        const dx=speed?vx/speed:Math.cos(e.facing||0),dy=speed?vy/speed:Math.sin(e.facing||0);
        e.baitCd=now+v.cooldownMs;
        this.cancelDash(e,now);
        const sc=this.domScale(id,mod);
        e.pushVx=(e.pushVx||0)+dx*v.slideSpeed*sc;e.pushVy=(e.pushVy||0)+dy*v.slideSpeed*sc;
        e.staggerUntil=Math.max(e.staggerUntil||0,now+v.slideMs);this.markDom(e,id,e.staggerUntil,mod);
      }
    }
  },
  // Mines that are armed wait for an enemy to step on them.
  batch21Tick(players,now){
    for (const z of this.zones) {
      if (!z.mine||now>=z.until) continue;
      if (!this.enemies.some(e=>foe(e)&&e.tier!=='boss'&&near(e,z)<z.r+(e.r||0))) continue;
      z.mine=false;z.impactAt=now;z.ticksLeft=1;z.nextAt=now;z.until=now+300;
    }
    void players;
  },
  // True when a hazard hit on this player is waived (함정 역이용).
  batch21Trap(p,now){
    const mod=modifiers(p.augments);
    if (!mod.own.trapReversal) return false;
    const sk=this.sk(this.combatState(String(p._id),p.lv||1));
    if (now<(sk.hazardImmuneUntil||0)) return true;
    if (!this.icd(sk,'trapReversal',V.trapReversal.intervalMs,now)) return false;
    sk.hazardImmuneUntil=now+V.trapReversal.immuneMs;
    return true;
  },
  batch21Hazards(players,now){
    const owner=players.find(p=>p.hp>0&&modifiers(p.augments).own.trapReversal);
    if (!owner) return;
    const v=V.trapReversal,active=this.hazards.filter(h=>h.damage>0&&!h.marker&&now>=h.armAt&&now<=h.until);
    if (!active.length) return;
    for (const e of this.enemies) {
      if (!foe(e)||e.tier==='boss'||e.fixed||now<(e.trapRootCd||0)) continue;
      if (!active.some(h=>h.sourceId!==e.id&&this.hazardTouches(h,e.x,e.y,e.r||0,now))) continue;
      e.trapRootCd=now+v.enemyCdMs;
      this.applyStatus(e,{root:v.rootMs},now,String(owner._id),0);
    }
  },
  // Damage multipliers that other augments leave on an enemy.
  batch21Damage(e,amount,attacker,mod,now,info,credit){
    const own=mod.own;
    if (own.enrageReversal&&credit&&this.sk(this.combatState(credit,attacker.lv||1)).enrageRev) amount*=V.enrageReversal.damage;
    if (own.legendarySword&&info.sword&&credit&&this.sk(this.combatState(credit,attacker.lv||1)).legendDone) amount*=V.legendarySword.damage;
    if (own.shieldBreaker&&e.guardBrokenUntil>now) amount*=1+V.shieldBreaker.damage;
    if (own.enemyClash&&e.clashUntil>now) amount*=1+V.enemyClash.damage;
    if (own.bossStagger&&e.bossStaggerUntil>now) amount*=1+V.bossStagger.damage;
    if (own.superconductReact&&e.superconductUntil>now) amount*=1+V.superconductReact.damage;
    return Math.round(amount);
  },
  // Before the enemy's own damage rules (decoys and guards swallow the hit there).
  batch21Pre(e,credit,mod,info,now){
    const own=mod.own;
    if (own.decoyBackfire&&e.type==='decoy') {
      const parent=this.byId(e.parentId),v=V.decoyBackfire;
      if (parent&&parent.hp>0&&now>=(parent.decoyBackfireAt||0)) {
        parent.decoyBackfireAt=now+v.cooldownMs;
        this.damageEnemy(parent,Math.max(1,Math.round(parent.hpmax*v.hpShare)),credit,{flags:{lightning:true,aug:'decoyBackfire',fromX:e.x,fromY:e.y}},now);
      }
    }
    if (own.healerSteal&&e.type==='mender') {e.stolenBy=credit;e.stolenUntil=now+V.healerSteal.durationMs;}
    if (own.centipedeCut&&info.hitTarget&&e.type==='centipede'&&now>=(e.cutCd||0)) {
      e.cutCd=now+V.centipedeCut.cooldownMs;
      e.stunUntil=Math.max(e.stunUntil||0,now+Math.round(V.centipedeCut.stunMs*this.domScale(credit,mod)));this.markDom(e,credit,e.stunUntil,mod);
    }
  },
  // After the hit landed: elemental reactions.
  batch21Hit(e,credit,mod,info,now){
    const own=mod.own,f=info.flags||{};
    if (!(e.hp>0)||!credit) return;
    const lightning=f.lightning||f.smite;
    if (own.overloadReact&&lightning&&e.burnUntil>now&&now>=(e.overloadCd||0)) {
      const v=V.overloadReact;
      e.overloadCd=now+v.cooldownMs;
      this.boom(credit,'overloadReact',e,v.radius,v.power,now,{look:'overloadReact',tag:'overload',fire:true,push:v.push,pushOut:true,hitIds:new Set([e.id]),once:true});
    }
    if (own.meltReact&&f.burn&&slowed(e,now)&&now>=(e.meltCd||0)) {
      const v=V.meltReact;
      e.meltCd=now+v.cooldownMs;
      this.boom(credit,'meltReact',e,v.radius,v.power,now,{look:'meltReact',tag:'melt',fire:true,hitIds:new Set([e.id]),once:true});
    }
    if (own.superconductReact&&lightning&&(e.skSlowUntil>now||e.rootedUntil>now)) {
      e.superconductUntil=now+V.superconductReact.durationMs;
      e.superconductContactUntil=now+540;
    }
  },
  // End of applyStatus: boss stagger counting and the three-element blast.
  batch21Status(e,st,now,by){
    const owner=by&&this.playerInfo.get(by);
    if (!owner) return;
    const own=modifiers(owner.augments).own;
    if (own.bossStagger&&e.tier==='boss'&&now>=(e.bossStaggerCd||0)&&STATUS_KEYS.some(k=>st[k])) {
      const v=V.bossStagger;
      e.bossStaggerProcs=(e.bossStaggerProcs||0)+1;
      if (e.bossStaggerProcs>=v.count) {
        e.bossStaggerProcs=0;e.bossStaggerCd=now+v.cooldownMs;e.bossStaggerAt=now;e.bossStaggerUntil=now+v.durationMs;
        // 무력화: the boss stops moving and attacking for the stagger window.
        e.stunUntil=Math.max(e.stunUntil||0,e.bossStaggerUntil);this.markDom(e,by,e.bossStaggerUntil);
        this.cancelHazards(e.id);
      }
    }
    if (own.triElementBlast&&e.hp>0&&e.burnUntil>now&&e.bleedUntil>now&&(e.skSlowUntil>now||e.exhaustUntil>now||(e.overheated&&e.burnUntil>now))&&now>=(e.triElemCd||0)) {
      const v=V.triElementBlast;
      e.triElemCd=now+v.cooldownMs;
      this.boom(by,'triElementBlast',e,v.radius,v.power,now,{look:'triElementBlast',tag:'triBlast',fire:true});
    }
  },
  batch21Kill(e,mod,sk){
    const own=mod.own;
    if (own.legendarySword&&!sk.legendDone&&(sk.legendKills=(sk.legendKills||0)+1)>=V.legendarySword.kills) {sk.legendDone=true;sk.flags.legendSword=1;}
  },
  // A structure an enemy built was destroyed: the builder pays for it (말뚝 뽑기).
  batch21Part(e,parent,credit,now){
    const owner=credit&&this.playerInfo.get(credit);
    if (!owner||e.silent||!STRUCTURES.has(e.type)||!parent||!(parent.hp>0)) return;
    const mod=modifiers(owner.augments);
    if (!mod.own.pullStake) return;
    const sk=this.sk(this.combatState(credit,owner.lv||1));
    this.damageEnemy(parent,Math.max(1,Math.round(this.skillBase(owner,mod,sk,now)*V.pullStake.power)),credit,{flags:{aug:'pullStake',fromX:e.x,fromY:e.y}},now);
  },
  // A guard soaked a hit: five of them break it (방패 뚫기).
  batch21Guard(e,by,now){
    const owner=by&&this.playerInfo.get(by);
    if (!owner||!modifiers(owner.augments).own.shieldBreaker) return;
    const v=V.shieldBreaker;
    e.breakHits=(e.breakHits||0)+1;
    if (e.breakHits>=v.hits) {e.breakHits=0;e.guardBrokenAt=now;e.guardBrokenUntil=now+v.durationMs;}
  },
  batch21Strike(player,sk,mod,e,ctx,now){
    if (mod.own.summonerSilence&&ctx.sword&&SUMMONERS.has(e.type)&&(e.phase==='windup'||e.phase==='signal')&&now>=(e.silenceCd||0)) {
      const v=V.summonerSilence;
      e.silenceCd=now+v.cooldownMs;
      e.phase='hunt';e.nextAttack=now+v.cooldownMs;e.arriveAt=0;
      this.cancelHazards(e.id);
      ctx.extra+=v.power;
    }
  },
  // Boomerang hits drag regular enemies along the flight direction.
  batch21Blade(e,blade,id,mod,now,hit){
    if (!mod.own.boomerangDrag||(blade!=='boomerang'&&!blade.startsWith('sk-boomSwarm-'))||!regularFoe(e)||!hit) return;
    const v=V.boomerangDrag,sk=this.sk(this.combatState(id,(this.playerInfo.get(id)||{}).lv||1)),prev=sk.boomPrev,pose=hit.pose||{};
    let dx=hit.dx,dy=hit.dy;
    if (Number.isFinite(pose.x)&&Number.isFinite(pose.y)) {
      if (prev&&now-prev.at<250&&Math.hypot(pose.x-prev.x,pose.y-prev.y)>2) {
        const d=Math.hypot(pose.x-prev.x,pose.y-prev.y);
        dx=(pose.x-prev.x)/d;dy=(pose.y-prev.y)/d;
      }
      sk.boomPrev={x:pose.x,y:pose.y,at:now};
    }
    const push=v.push*this.domScale(id,mod)/Math.max(.5,e.mass||1);
    e.pushVx=(e.pushVx||0)+dx*push;e.pushVy=(e.pushVy||0)+dy*push;
    e.staggerUntil=Math.max(e.staggerUntil||0,now+v.durationMs);this.markDom(e,id,e.staggerUntil,mod);
  },
  // 역회전 베기 hit: the enemy wanders off in a random direction.
  batch21Confuse(e,mod,now){
    if (!mod.own.reverseConfuse||!regularFoe(e)) return;
    e.confuseUntil=now+Math.round(V.reverseConfuse.durationMs*this.domScale(null,mod));this.markDom(e,null,e.confuseUntil,mod);
    e.confuseAngle=this.random()*Math.PI*2;
    this.cancelDash(e,now);
  },
  // 적 충돌 피해: two enemies that collide after a shove stick together.
  batch21Clash(e,by,pm,vx,vy,now){
    const v=V.enemyClash;
    if (!pm.own.enemyClash||Math.hypot(vx,vy)<v.minSpeed||now<(e.clashCd||0)) return;
    const other=this.enemies.find(x=>x!==e&&foe(x)&&!x.fixed&&now>=(x.clashCd||0)&&near(x,e)<(x.r||20)+(e.r||20)+4);
    if (!other) return;
    // Stuck together: both carry the shove as one block.
    const px=((e.pushVx||0)+(other.pushVx||0))/2,py=((e.pushVy||0)+(other.pushVy||0))/2;
    for (const t of [e,other]) {
      t.pushVx=px;t.pushVy=py;t.clashCd=now+v.intervalMs;t.clashUntil=now+v.durationMs;t.clashBy=by;
      this.applyStatus(t,{slow:[v.slow,v.durationMs]},now,by,0);
    }
  },
  // 어리둥절: leaving the spot with a move skill freezes the regulars around it.
  batch21Cast(ctx,skill){
    const {sk,now,mod,origin}=ctx;
    if (!mod.own.bewildered||!rules.MOVERS.includes(skill)||ctx.source||!this.icd(sk,'bewildered',V.bewildered.intervalMs,now)) return;
    const v=V.bewildered;
    this.addRenderZone('bewildered','bewilderedContact',origin,now,320,{owner:ctx.id,look:'bewilderedContact',r:v.radius});
    for (const e of this.enemies) if (regularFoe(e)&&near(e,origin)<v.radius+e.r) this.applyStatus(e,{root:v.durationMs},now,ctx.id,0);
  },
  // 투사체 배신: an enemy shot may turn on its owner once, as it first flies.
  treasonShot(s,traitors,now){
    if (s.treason!==undefined) return;
    s.treason=false;
    const owner=traitors.sort((a,b)=>near(a,s)-near(b,s))[0],v=V.shotTreason;
    if (this.random()>=v.chance) return;
    const id=String(owner._id),mod=modifiers(owner.augments);
    const t=(e=>e&&e.hp>0?e:null)(this.byId(s.sourceId))||this.enemies.filter(e=>!(e.spawnUntil>now)&&!(e.invulnUntil>now)&&foe(e)).sort((a,b)=>near(a,s)-near(b,s))[0];
    if (!t) return;
    const d=near(t,s)||1;
    s.treason=true;
    Object.assign(s,{owner:'player',sourceId:id,vx:(t.x-s.x)/d*v.speed,vy:(t.y-s.y)/d*v.speed,damage:Math.max(1,Math.round(this.skillBase(owner,mod,this.sk(this.combatState(id,owner.lv||1)),now)*v.power)),
      until:now+v.flightMs,hitIds:[],crit:!!mod.own.deadlyReflect,returnAt:0,land:null,homing:0,pierce:false,swattable:false});
    this.reward(id).hits.push({id:s.id,x:s.x,y:s.y,damage:0,deflect:true});
  },
  // 지뢰 해체반: a main-sword touch on an enemy trap or round zone turns it into my mine.
  defuse(player,state,weapons,now){
    const sk=this.sk(state),v=V.mineDefuser;
    if (now<(sk.icd.mineDefuser||0)) return;
    const id=String(player._id),last=weapons.length-1,samples=[weapons[last],weapons[last>>1]];
    for (const h of this.hazards) {
      if (h.kind!=='circle'||h.marker||!(h.damage>0)||h.until<=now) continue;
      if (!samples.some(q=>playerWeaponTouches(q,h))) continue;
      this.hazards=this.hazards.filter(x=>x!==h);
      const own=this.summonOf(id);
      sk.icd.mineDefuser=now+v.intervalMs/(own?this.summonSpeedMult(own.mod,own.sk,now):1);
      const z=this.boom(id,'mineDefuser',{x:h.x,y:h.y},v.radius,v.power,now,{look:'mineDefuser',tag:'mine',once:true});
      if (z) {z.ticksLeft=0;z.mine=true;z.until=now+v.durationMs;}
      return;
    }
  },
  // 힐러 훔치기: the stolen mender's heal goes to the thief instead.
  batch21Steal(e,healed,now){
    const owner=e.stolenBy&&this.playerInfo.get(e.stolenBy);
    if (!owner||!(healed>0)) return;
    const v=V.healerSteal,sk=this.sk(this.combatState(e.stolenBy,owner.lv||1)),mod=modifiers(owner.augments);
    const win=sk.stealWin&&now-sk.stealWin.at<v.durationMs?sk.stealWin:(sk.stealWin={at:now,sum:0});
    const gain=Math.min(Math.max(0,v.cap*H(owner)-win.sum),healed*v.share*mod.healScale);
    if (gain<=0) return;
    win.sum+=gain;
    sk.pendingHeal=(sk.pendingHeal||0)+Math.round(gain);
  },
};
function install(Arena,serverOnly){
  Object.assign(Arena.prototype,methods);
  for (const k of SERVER_KEYS) serverOnly.add(k);
}
module.exports={install};
