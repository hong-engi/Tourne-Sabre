// Augment batch 33 (Gemini spec 19): installed onto EnemyArena beside batch32.js.
const rules=require('../../../frontend/src/gameRules');
const V=rules.AUGMENT_VALS;
const {modifiers}=rules;
const near=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const foe=e=>e.hp>0&&!e.part;
const def=id=>rules.SKILLS.concat(rules.SPELLS).find(s=>s.id===id);

function zone(A,owner,skill,x,y,now,base,extra){
  const z=Object.assign({id:`z-${++A.sequence}`,owner,skill,shape:'circle',x,y,born:now,armAt:now,nextAt:now,every:0,ticksLeft:1,until:now+300,power:0,base,hitIds:new Set(),aug:true},extra);
  A.zones.push(z);
  if (A.zones.length>400) A.zones.splice(0,A.zones.length-400);
  return z;
}

const methods={
  batch33Cast(ctx,skill){
    const {mod,now,id}=ctx,own=mod.own;
    if (ctx.source||ctx.copy||ctx.echo) return;
    const sk=ctx.sk;
    if (skill==='accel'&&own.tempestEye) {
      const v=V.tempestEye,dur=def('accel').duration-V.tempest.durationCutMs;
      const z=this.addZone(ctx,'tempestEye',{look:'tempestEye',shape:'circle',at:'self',r:v.radius,delay:dur,power:v.power,push:v.push,tag:'burst'},{pushOut:true,aug:true,collide:true});
      if (z) z.followOwner=true;
    }
    if (skill==='giant'&&own.quakeGiant) {
      const v=V.quakeGiant,len=Math.round(rules.PLAYER_BASE.swLength*def('giant').lengthScale*mod.length*mod.fortressLength);
      (sk.later||(sk.later=[])).push({at:now+mod.giantDuration,run:t=>{
        const p=this.playerInfo.get(id);
        if (!p||!(p.hp>0)) return;
        const c=this.ctxAt(p,id,this.sk(this.combatState(id,p.lv||1)),modifiers(p.augments),t,{x:p.x,y:p.y},1,0);
        this.addZone(c,'quakeGiant',{look:'quakeGiant',shape:'circle',at:'self',r:len,ring:v.ringWidth,power:v.power,tag:'quake'},{aug:true,followOwner:true});
      }});
    }
    if (skill==='blink'&&own.twinEndBlink) {
      const v=V.twinEndBlink,s=V.blinkStrike;
      this.boom(id,'twinEndBlink',ctx.origin,s.radius,s.power,now,{look:'leapLanding',push:s.push,pushOut:true});
      const dx=ctx.pos.x-ctx.origin.x,dy=ctx.pos.y-ctx.origin.y,len=Math.hypot(dx,dy);
      if (len>20) this.addZone(Object.assign({},ctx,{dx:dx/len,dy:dy/len,pos:{x:ctx.origin.x,y:ctx.origin.y}}),'twinEndBlink',{look:'swordLine',shape:'line',at:'self',len,w:v.width,every:100,ticks:Math.round(v.durationMs/100),last:v.durationMs,once:true,power:v.linePower,tag:'cord'},{aug:true});
    }
    if (skill==='blink'&&own.houndDash) this.batch33Hound(ctx);
  },
  // 사냥개 돌진: after the dash lands, up to maxExtra nearest enemies get a follow-up lunge.
  batch33Hound(ctx){
    const {player,id,sk,now,dx,dy,origin}=ctx,v=V.houndDash,dash=def('blink');
    const reach=rules.dashReach(origin.x,origin.y,dx,dy,this.mode,dash.distance*ctx.mod.momentum);
    let at={x:origin.x+dx*reach,y:origin.y+dy*reach};
    const seen=new Set(),targets=[];
    for (let i=0;i<v.maxExtra;i++) {
      const t=this.enemies.filter(e=>!(e.spawnUntil>now)&&!(e.invulnUntil>now)&&foe(e)&&!seen.has(e.id)&&near(e,at)<v.range+e.r).sort((a,b)=>near(a,at)-near(b,at))[0];
      if (!t) break;
      seen.add(t.id);targets.push(t);at={x:t.x,y:t.y};
    }
    if (!targets.length) return;
    const start=dash.duration;
    targets.forEach((t,i)=>this.addZone(ctx,'houndDash',{look:'houndDash',shape:'circle',at:'self',r:v.radius,delay:start+i*v.stepMs,power:v.power,tag:'hound'},{x:t.x,y:t.y,target:t,aug:true}));
    const total=start+targets.length*v.stepMs,last=targets[targets.length-1],prev=targets.length>1?targets[targets.length-2]:{x:origin.x+dx*reach,y:origin.y+dy*reach};
    const until=now+Math.max(total,start+v.invulnTailMs)+v.invulnTailMs;
    this.invulnerableUntil.set(id,Math.max(this.invulnerableUntil.get(id)||0,until));
    player.invulnerableUntil=Math.max(player.invulnerableUntil||0,until);
    (sk.later||(sk.later=[])).push({at:now+total,run:()=>{
      const me=this.playerInfo.get(id)||player;
      const d=Math.hypot(prev.x-last.x,prev.y-last.y)||1,gap=(last.r||20)+(me.r||25)+12,lim=rules.worldLimit(this.mode)-40;
      const x=Math.max(-lim,Math.min(lim,last.x+(prev.x-last.x)/d*gap)),y=Math.max(-lim,Math.min(lim,last.y+(prev.y-last.y)/d*gap));
      this.playerCorrections.push({id,dx:x-me.x,dy:y-me.y,dvx:0,dvy:0});
    }});
  },
  // Sword-hit hooks; ctx is the strikeHooks context. Returns a damage factor.
  batch33Strike(player,sk,mod,e,ctx,now){
    const own=mod.own,id=String(player._id);
    let factor=1;
    if (!ctx.sword) return factor;
    if (own.bladeCorridor) {
      const v=V.bladeCorridor;
      factor*=1+v.damagePerBlade*Math.min(v.maxBlades,1+mod.extraBlades);
    }
    if (own.silentStorm&&ctx.skill&&ctx.skill.silentStorm===true) factor*=1+V.silentStorm.damage;
    if (own.devourShield&&player.shield>0&&player.shieldUntil>now) factor*=1+V.devourShield.damage;
    if (own.kingOfBrink&&(player.hp||0)<=(player.hpmax||100)*V.kingOfBrink.hpBelow) factor*=V.kingOfBrink.damage;
    if (own.thunderLedger&&e.ledgerBy===id&&e.ledgerUntil>now&&now>=(e.ledgerCd||0)) {
      const v=V.thunderLedger;
      ctx.after.push(landed=>{
        if (!landed||now<(e.ledgerCd||0)) return;
        e.ledgerCd=now+v.cooldownMs;
        if (e.hp>0) {
          this.damageEnemy(e,Math.max(1,Math.round(ctx.base*v.power)),id,{flags:{lightning:true,aug:'thunderLedger'}},now);
        } else {
          const r=this.reward(id);
          if (r) r.hits.push({id:e.id,x:e.x,y:e.y,damage:0,lightning:true,aug:'thunderLedger'});
        }
      });
    }
    return factor;
  },
  // 칼끝의 극의: a tip crit sends a slash through the enemy to the first one behind it.
  batch33TipSlash(player,id,e,base,dx,dy,now){
    const v=V.tipMastery;
    zone(this,id,'tipMastery',e.x,e.y,now,base,{look:'tipMastery',shape:'line',angle:Math.atan2(dy,dx),len:v.len,w:v.width,power:v.power,first:true,once:true,hitIds:new Set([e.id]),until:now+320,tag:'tipSlash'});
  },
  // 삼각 검진: three different swords on one enemy within the window pay a bonus hit.
  batch33Tri(e,blade,id,mod,base,now){
    const name=blade.split('/').pop();
    if (!/^(main|back|twin|storm-\d+)$/.test(name)) return;
    const v=V.triBladeFormation,byOwner=e.triSeen||(e.triSeen=new Map());
    let state=byOwner.get(id);
    if (!state) {
      state={seen:new Map(),readyAt:0};
      byOwner.set(id,state);
    }
    state.seen.set(name,now);
    for (const [key,at] of state.seen) {
      if (now-at>v.windowMs) state.seen.delete(key);
    }
    if (state.seen.size<3||now<state.readyAt) return;
    state.seen.clear();
    state.readyAt=now+v.cooldownMs;
    this.damageEnemy(e,Math.max(1,Math.round(base*v.bonusPower)),id,{flags:{aug:'triBladeFormation',fromX:e.x,fromY:e.y}},now);
  },
  // 포탄 시체: the body travels until its first physical contact.
  batch33Corpse(e,credit,killer,mod,info,now){
    const dx=info.nx||0,dy=info.ny||0,d=Math.hypot(dx,dy);
    if (!(d>0)||!killer) return false;
    const v=V.cannonCorpse,sk=this.sk(this.combatState(credit,killer.lv||1));
    zone(this,credit,'cannonCorpse',e.x,e.y,now,this.skillBase(killer,mod,sk,now),{
      look:'cannonCorpseFlight',corpseType:e.type,r:e.r||20,dirX:dx/d,dirY:dy/d,
      power:v.pathPower,until:now+Math.ceil(v.range/v.speed*1000)+100,
      flight:{range:v.range,speed:v.speed,traveled:0},skipIds:new Set([e.id]),
    });
    return true;
  },
  // 처형인의 눈: marks the weakest normal and elite enemies near an execution.
  batch33Mark(e,credit,now){
    const v=V.executionerEye;
    this.enemies.filter(o=>!(o.spawnUntil>now)&&!(o.invulnUntil>now)&&o!==e&&foe(o)&&o.tier!=='boss'&&o.hp<=o.hpmax*v.markHpBelow&&near(o,e)<v.range+o.r)
      .sort((a,b)=>near(a,e)-near(b,e)).slice(0,v.targets)
      .forEach(o=>{o.execMarkUntil=now+v.durationMs;o.execMarkBy=credit;});
  },
  // 온도차: a burning enemy that gets slowed (or the other way round) bursts in a shock.
  batch33Thermal(e,by,now){
    const owner=by&&this.playerInfo.get(by);
    if (!owner||!(e.hp>0)||!(e.burnUntil>now)||!(e.skSlowUntil>now||(e.overheated&&e.burnUntil>now))||now<(e.thermalCd||0)) return;
    const mod=modifiers(owner.augments);
    if (!mod.own.thermalShock) return;
    const v=V.thermalShock;
    e.thermalCd=now+v.cooldownMs;
    this.boom(by,'thermalShock',{x:e.x,y:e.y},v.radius,v.power,now,{look:'thermalShock',tag:'thermal',fire:true});
  },
  // 벼랑의 왕: survives a lethal hit at low health with 1 HP and a moment of invulnerability.
  batch33Brink(p,id,sk,h,now){
    const v=V.kingOfBrink;
    if ((p.hp||0)>h*v.hpBelow||now<(sk.saveLock||0)||!this.icd(sk,'kingOfBrink',v.intervalMs,now)) return false;
    sk.saveLock=now+10000;
    const until=now+v.invulnMs;
    this.invulnerableUntil.set(id,Math.max(this.invulnerableUntil.get(id)||0,until));
    this.reward(id).hits.push({id:`brink-${++this.sequence}`,x:p.x,y:p.y,damage:0,deflect:true});
    this.addRenderZone('kingOfBrink','kingOfBrinkSave',p,now,530,{owner:id,look:'kingOfBrinkSave',armAt:now,follow:true,r:(p.r||25)*1.6});
    return until;
  },
  stormMathHit(state,mod,id,at,base,now,count=1){
    const v=V.stormMath;
    state.stormHits+=count;
    if (state.stormHits<v.hits) return;
    state.stormHits-=v.hits;
    const targets=this.enemies.filter(e=>!(e.spawnUntil>now)&&!(e.invulnUntil>now)&&e.hp>0&&near(e,at)<v.radius)
      .sort((a,b)=>near(a,at)-near(b,at)).slice(0,v.targets);
    for (const e of targets) {
      const hit=this.damageEnemy(e,Math.round(base*v.power),id,{flags:{lightning:true,fromX:at.x,fromY:at.y}},now);
      if (hit>0&&e.hp>0&&mod.own.thunderLedger) {
        e.ledgerBy=id;
        e.ledgerUntil=now+V.thunderLedger.markMs;
      }
    }
  },
  // 거신 강림: touching a non-boss enemy tramples it instead of bouncing the knight back.
  batch33Trample(player,e,event,now){
    const mod=modifiers(player.augments);
    if (!mod.own.colossusDescent||!e||e.tier==='boss'||!(e.hp>0)||now<(e.trampleCd||0)) return;
    const v=V.colossusDescent,sk=this.sk(this.combatState(event.id,player.lv||1));
    e.trampleCd=now+v.cooldownMs;
    this.damageEnemy(e,Math.max(1,Math.round(this.skillBase(player,mod,sk,now)*v.power)),event.id,{flags:{aug:'colossusDescent',fromX:player.x,fromY:player.y}},now);
    if (e.hp>0&&!e.fixed&&e.type!=='segment') {
      const k=v.push/Math.max(.5,e.mass||1);
      e.pushVx=(e.pushVx||0)+event.nx*k;e.pushVy=(e.pushVy||0)+event.ny*k;
      e.staggerUntil=Math.max(e.staggerUntil||0,now+250);
    }
  },
  // 수확제: a crystal picked up with the blade bursts where it lay.
  batch33Harvest(player,mod,burst,now){
    if (!mod.own.harvestFestival||Math.hypot(burst.x-player.x,burst.y-player.y)>900) return;
    const v=V.harvestFestival;
    this.boom(String(player._id),'harvestFestival',{x:burst.x,y:burst.y},v.radius,v.power,now,{look:'harvestFestival',rehitMs:v.enemyCdMs,tag:'harvest'});
  },
  // 톱니 연쇄: the sawKing blast throws small saws in every direction.
  batch33SawBurst(z,owner,now){
    const v=V.sawChainBurst,a0=Math.atan2(z.dirY||0,z.dirX||1);
    for (let i=0;i<v.count;i++) {
      const a=a0+i*Math.PI*2/v.count;
      zone(this,z.owner,'sawThrow',z.x+Math.cos(a)*v.dist,z.y+Math.sin(a)*v.dist,now,z.base,{look:'sawThrow',r:v.radius,every:v.everyMs,ticksLeft:Math.max(1,Math.round(v.durationMs/v.everyMs)),until:now+v.durationMs,power:v.power,rehitMs:v.everyMs-20,tag:'sawMini'});
    }
  },
  // 멈춘 정원: tracks damage dealt inside the garden and slows what it holds.
  batch33Garden(z){
    z.frozenSlow=V.frozenGarden.slow;z.gardenPool=new Map();
    (this.gardens33||(this.gardens33=[])).push(z);
    if (this.gardens33.length>12) this.gardens33.shift();
  },
  batch33Pool(e,dealt,credit,now){
    if (!(dealt>0)) return;
    for (const z of this.gardens33) {
      if (z.owner!==credit||now>=z.until||near(e,z)>=z.r+(e.r||0)) continue;
      if (z.gardenPool.size<300||z.gardenPool.has(e.id)) z.gardenPool.set(e.id,(z.gardenPool.get(e.id)||0)+dealt);
    }
  },
  batch33Periodic(p,id,sk,mod,now,{timed,sanctuaryFx,gardenFx}){
    if (mod.own.sereneYard) timed('sereneYard',V.sereneYard.intervalMs,ctx=>{sanctuaryFx(ctx);gardenFx(ctx);});
  },
  batch33Tick(players,now){
    const gardens=this.gardens33;
    if (!gardens||!gardens.length) return;
    this.gardens33=gardens.filter(z=>{
      if (now<z.until) return true;
      const v=V.frozenGarden;
      for (const [eid,sum] of z.gardenPool) {
        const e=this.byId(eid);
        if (!e||!foe(e)||near(e,z)>=z.r+(e.r||0)) continue;
        this.damageEnemy(e,Math.max(1,Math.round(Math.min(z.base*v.cap,sum*v.share))),z.owner,{flags:{aug:'frozenGarden',fromX:z.x,fromY:z.y}},now);
      }
      return false;
    });
  },
};
const SERVER_KEYS=['triSeen','ledgerBy','ledgerUntil','ledgerCd','thermalCd','trampleCd','execMarkBy'];
function install(Arena,serverOnly){
  Object.assign(Arena.prototype,methods);
  for (const k of SERVER_KEYS) serverOnly.add(k);
}
module.exports={install};
