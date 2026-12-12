// Augment batch 18 (Gemini spec 05): installed onto EnemyArena beside batch17.js.
const rules=require('../../../frontend/src/gameRules');
const {modifiers}=rules,V=rules.AUGMENT_VALS;
const QWER=new Set(rules.SKILLS.map(s=>s.id));
const near=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const H=p=>p.hpmax||100;
const alive=e=>e.hp>0&&!e.part;
const normal=e=>e.hp>0&&!e.tier&&!e.part&&!e.parentId&&!e.fixed;
const SERVER_KEYS=['stamp','snowman','snowHits','snowCd','anvilCd','scareId','scareCd','bowlAt'];

function zone(A,owner,skill,x,y,now,base,extra){
  const z=Object.assign({id:`z-${++A.sequence}`,owner,skill,shape:'circle',x,y,born:now,armAt:now,nextAt:now,every:0,ticksLeft:1,until:now+300,power:0,base,hitIds:new Set(),aug:true},extra);
  A.zones.push(z);
  if (A.zones.length>400) A.zones.splice(0,A.zones.length-400);
  return z;
}
const later=(ms,now)=>({armAt:now+ms,nextAt:now+ms,until:now+ms+300});
const clampTo=(v,lim)=>Math.max(-lim,Math.min(lim,v));
const knock=(e,dx,dy,force,now)=>{
  if (!(e.hp>0)||e.fixed||e.part) return;
  const k=force*(e.tier==='boss'?.35:1)/Math.max(.5,e.mass||1);
  e.pushVx=(e.pushVx||0)+dx*k;e.pushVy=(e.pushVy||0)+dy*k;e.staggerUntil=Math.max(e.staggerUntil||0,now+300);
};

const methods={
  batch18Periodic(p,id,sk,mod,now,{ctxFor,timed}){
    const own=mod.own,lim=rules.worldLimit(this.mode),base=()=>this.skillBase(p,mod,sk,now);
    const inRange=(range,ok=alive)=>this.enemies.filter(e=>ok(e)&&near(e,p)<range+e.r);
    const spot=dist=>{const a=this.random()*Math.PI*2;return {x:Math.round(clampTo(p.x+Math.cos(a)*dist,lim-40)),y:Math.round(clampTo(p.y+Math.sin(a)*dist,lim-40))};};
    if (own.dimShield) timed('dimShield',V.dimShield.intervalMs,ctx=>{
      const v=V.dimShield,guard={r:v.radius,until:now+v.durationMs,left:v.max,skill:'dimShield'};
      guard.zone=this.addZone(ctx,'dimShield',{look:'dimMirror',shape:'circle',at:'self',follow:true,r:v.radius,power:0,status:{},last:v.durationMs,tag:'dimMirror'});
      sk.shots.push(guard);
    });
    if (own.dogWalk) timed('dogWalk',V.dogWalk.intervalMs,()=>{
      const v=V.dogWalk,t=inRange(v.range).sort((a,b)=>near(a,p)-near(b,p))[0];
      const orbs=this.orbs.filter(o=>!o.vac&&!o.heal&&o.kind!=='capture'&&o.kind!=='chest'&&near(o,p)<v.orbRange).sort((a,b)=>near(a,p)-near(b,p)).slice(0,v.orbCount);
      if (!t&&!orbs.length) {sk.icd.dogWalk=now+500;return;}
      if (t) zone(this,id,'dogWalk',t.x,t.y,now,base(),{look:'dogWalk',r:v.radius,power:v.power,status:{root:v.rootMs},tag:'dog'});
      for (const o of orbs) o.vac=true;
    });
    if (own.vendingMachine) {
      const v=V.vendingMachine;
      this.orbs=this.orbs.filter(o=>!o.vending||o.by!==id||o.until>now);
      timed('vendingMachine',v.intervalMs,()=>{
        if (this.orbs.some(o=>o.vending&&o.by===id)) return;
        const at=spot(v.spawnDist);
        this.orbs.push({id:`o-${++this.sequence}`,kind:'chest',vending:true,by:id,x:at.x,y:at.y,r:22,xp:0,until:now+v.durationMs});
      });
    }
    if (own.ghostFleet) timed('ghostFleet',V.ghostFleet.intervalMs,()=>{
      const v=V.ghostFleet,a=this.random()*Math.PI,cos=Math.cos(a),sin=Math.sin(a),hitIds=new Set();
      for (let k=0;k<v.lanes;k++) {
        const off=(k-(v.lanes-1)/2)*v.spacing;
        const start={x:p.x-cos*v.len/2-sin*off,y:p.y-sin*v.len/2+cos*off};
        const ctx=this.ctxAt(p,id,sk,mod,now,start,cos,sin);
        this.addTravelingLine(ctx,'ghostFleet',{look:'ghostFleet',length:v.len,width:v.width,speed:v.speed,power:v.power,delay:v.delayMs,tag:'ghostShip'},
          {hitIds,warn:true,aug:true});
      }
    });
    if (own.bombCourier) timed('bombCourier',V.bombCourier.intervalMs,ctx=>{
      const v=V.bombCourier,t=inRange(v.range).sort((a,b)=>b.hp-a.hp)[0];
      if (!t) {sk.icd.bombCourier=now+500;return;}
      const d=near(t,p)||1;
      ctx.dx=(t.x-p.x)/d;ctx.dy=(t.y-p.y)/d;
      this.demoBlast(this.addZone(ctx,'bombCourier',{look:'bombCourier',shape:'circle',at:'self',r:v.radius,w:v.contactRadius*2,
        flight:{range:v.range,speed:v.speed,contactRadius:v.contactRadius,pursuit:t},power:v.power,tag:'courier'},{aug:true,landMs:300}),now);
    });
    if (own.giantCactus) timed('giantCactus',V.giantCactus.intervalMs,()=>{
      const v=V.giantCactus;
      if (this.zones.filter(z=>z.tag==='cactus'&&z.owner===id&&z.until>now).length>=v.max) return;
      zone(this,id,'giantCactus',p.x,p.y,now,base(),{look:'giantCactus',r:v.radius,every:v.everyMs,ticksLeft:Math.round(v.durationMs/v.everyMs),until:now+v.durationMs,power:v.power,push:v.push,pushOut:true,rehitMs:v.rehitMs,status:{bleed:[v.bleed,v.bleedMs]},tag:'cactus'});
    });
    if (own.wispEscort) {
      const v=V.wispEscort,w=sk.wisp||(sk.wisp={n:v.count,regenAt:now+v.regenMs,fireAt:0});
      if (w.n>=v.count) w.regenAt=now+v.regenMs;
      else if (now>=w.regenAt) {w.n++;w.regenAt=now+v.regenMs;}
      const t=w.n>0&&now>=w.fireAt?inRange(v.range).sort((a,b)=>near(a,p)-near(b,p))[0]:null;
      if (t) {
        w.n--;w.fireAt=now+v.fireMs;
        const d=near(t,p)||1,ctx=this.ctxAt(p,id,sk,mod,now,{x:p.x,y:p.y},(t.x-p.x)/d,(t.y-p.y)/d);
        this.addZone(ctx,'wispEscort',{look:'wispEscort',shape:'circle',at:'self',r:v.radius,flight:{range:v.speed*v.flightMs/1000,speed:v.speed},power:v.power,status:{burn:[v.burn]},tag:'wisp'},{aug:true,fire:true,landMs:200});
      }
    }
    if (own.dragonBreath) timed('dragonBreath',V.dragonBreath.intervalMs,()=>{
      const v=V.dragonBreath,m=sk.m18;
      let dx=m?m.dx:0,dy=m?m.dy:-1;
      if (!m||now-m.moveAt>1500) {const t=inRange(v.len).sort((a,b)=>near(a,p)-near(b,p))[0];if (t) {const d=near(t,p)||1;dx=(t.x-p.x)/d;dy=(t.y-p.y)/d;}}
      zone(this,id,'dragonBreath',p.x,p.y,now,base(),{look:'dragonBreath',shape:'cone',angle:Math.atan2(dy,dx),len:v.len,spread:v.spreadDeg*Math.PI/180,
        every:v.extendMs,power:v.power,once:true,tag:'dragonBreath',until:now+400});
    });
    if (own.ufoAbduct) timed('ufoAbduct',V.ufoAbduct.intervalMs,()=>{
      const v=V.ufoAbduct,list=inRange(v.range,normal).sort((a,b)=>near(a,p)-near(b,p)).slice(0,v.targets);
      if (!list.length) {sk.icd.ufoAbduct=now+500;return;}
      const b=base();
      for (const e of list) {
        const beam=zone(this,id,'ufoAbduct',e.x,e.y,now,b,Object.assign({look:'ufoAbduct',r:v.radius,status:{},warn:true,tag:'ufo',ufoTarget:e},later(v.delayMs,now)));
        (sk.later||(sk.later=[])).push({at:now+v.delayMs,run:t=>{
          if (!normal(e)) return;
          beam.x=e.x;beam.y=e.y;
          this.damageEnemy(e,e.hp,id,{critRolled:true,flags:{aug:'ufoAbduct',fromX:e.x,fromY:e.y}},t);
        }});
      }
    });
    if (own.wormMarch) timed('wormMarch',V.wormMarch.intervalMs,()=>{
      const v=V.wormMarch,m=sk.m18;
      if (!m||now-m.moveAt>400) {sk.icd.wormMarch=now+300;return;}
      zone(this,id,'wormMarch',p.x,p.y,now,base(),Object.assign({look:'wormMarch',r:v.radius,power:v.power,warn:true,tag:'worm'},later(v.delayMs,now)));
    });
    if (own.treasureMap) timed('treasureMap',V.treasureMap.intervalMs,()=>{
      const v=V.treasureMap;
      if (this.zones.some(z=>z.tag==='treasure'&&z.owner===id&&z.until>now)) return;
      const at=spot(v.spawnDist);
      zone(this,id,'treasureMap',at.x,at.y,now,0,{look:'treasureMap',r:v.radius,status:{},ticksLeft:0,until:now+v.durationMs,tag:'treasure'});
    });
  },
  batch18Tick(players,now,dt){
    const ms=dt*1000;
    for (const p of players) {
      if (!(p.hp>0)) continue;
      const id=String(p._id),st=this.attackState.get(id),sk=st&&st.sk;
      if (!sk) continue;
      const mod=modifiers(p.augments),own=mod.own;
      const m=sk.m18||(sk.m18={x:p.x,y:p.y,moveAt:-1e9,dx:0,dy:-1,ice:null});
      const moved=Math.hypot(p.x-m.x,p.y-m.y);
      if (moved/Math.max(.001,dt)>=20) {m.dx=(p.x-m.x)/moved;m.dy=(p.y-m.y)/moved;m.moveAt=now;}
      m.x=p.x;m.y=p.y;
      if (own.iceSlide&&now-m.moveAt<150) {
        const v=V.iceSlide;
        if (!m.ice||near(m.ice,p)>=v.spacing) {
          if (this.zones.filter(z=>z.tag==='iceSlide'&&z.owner===id).length<v.maxZones) {
            m.ice={x:p.x,y:p.y};
            zone(this,id,'iceSlide',p.x,p.y,now,0,{look:'iceSlide',r:v.radius,every:v.everyMs,ticksLeft:Math.round(v.durationMs/v.everyMs),until:now+v.durationMs,status:{stun:v.stunMs},push:v.push,pushSide:true,angle:Math.atan2(m.dy,m.dx),rehitMs:v.cooldownMs,tag:'iceSlide'});
          }
        }
      }
      const hr=sk.hearts;
      if (own.magicalGirl&&hr&&hr.left>0&&now>=hr.at) {
        const v=V.magicalGirl,cap={counts:new Map(),max:v.maxHitsPerEnemy},c=this.ctxAt(p,id,sk,mod,now,{x:p.x,y:p.y},1,0);
        hr.left--;hr.at+=v.everyMs;
        for (let i=0;i<v.count;i++) this.addZone(c,'magicalGirl',{look:'magicalGirlHeart',shape:'circle',at:'self',r:v.radius,angle:i*Math.PI*2/v.count,flight:{range:v.range,speed:v.speed},power:v.power,tag:'heart'},{cap,aug:true,landMs:300});
      }
      if (own.allIn) {
        const v=V.allIn,orig=Math.round(H(p)/v.hpScale),cap=Math.round(orig*v.shieldShare),active=p.shieldUntil>now?p.shield||0:0;
        let shield=active;
        if (!m.allIn) {m.allIn=true;shield=Math.max(active,cap);}
        else if (now-(sk.hurtAt||0)>=v.idleMs) shield=Math.min(cap,active+orig*v.regen*dt);
        if (shield>0&&shield!==active) {p.shield=Math.round(shield*100)/100;p.shieldUntil=Math.max(p.shieldUntil||0,now+86400000);}
      }
      if (own.treasureMap&&this.mode==='pve') for (const z of this.zones) {
        if (z.tag!=='treasure'||z.owner!==id||now>=z.until) continue;
        if (near(p,z)>=z.r+(p.r||25)) {z.held=0;continue;}
        z.held=(z.held||0)+ms;
        if (z.held<V.treasureMap.holdMs) continue;
        const v=V.treasureMap,xp=Math.max(1,Math.round(Math.max(0,rules.xpForLevel((p.lv||1)+1)-(p.xp||0))*v.xpShare));
        z.until=now;
        this.reward(id).xp+=xp;
        sk.pendingHeal=(sk.pendingHeal||0)+Math.round(H(p)*v.heal*mod.healScale);
      }
    }
    for (const z of this.zones) {
      if (!z.chase||now>=z.until) continue;
      let t=this.byId(z.chase);
      if (!t) {
        t=this.enemies.filter(e=>alive(e)&&!(e.spawnUntil>now)&&!(e.invulnUntil>now)).sort((a,b)=>near(a,z)-near(b,z))[0];
        z.chase=t&&near(t,z)<900?t.id:null;
        if (!z.chase) continue;
      }
      const d=near(t,z)||1,step=Math.min(d,V.hornetNest.speed*dt);
      z.x+=(t.x-z.x)/d*step;z.y+=(t.y-z.y)/d*step;
    }
    for (const e of this.enemies) {
      if (e.stamp&&now>=e.stamp.at) {
        const s=e.stamp;
        e.stamp=null;
        if (e.hp>0) this.damageEnemy(e,Math.max(1,Math.round(s.pool*V.delayStamp.damage)),s.by,{critRolled:true,flags:{aug:'delayStamp',fromX:e.x,fromY:e.y}},now);
      }
      const sm=e.snowman;
      if (!sm) continue;
      if (!(e.hp>0)||now>=sm.until) {e.snowman=null;continue;}
      const v=V.snowmanRoll;
      if (Math.hypot(e.pushVx||0,e.pushVy||0)<v.rollSpeed) {e.pushVx=sm.dx*v.rollSpeed;e.pushVy=sm.dy*v.rollSpeed;}
      const o=this.enemies.find(x=>x!==e&&alive(x)&&x.parentId!==e.id&&x.id!==e.parentId&&!sm.hit.has(x.id)&&near(x,e)<(x.r||20)+(e.r||20)+4);
      const owner=o&&this.playerInfo.get(sm.by);
      if (!owner) continue;
      sm.hit.add(o.id);
      const amount=Math.max(1,Math.round(this.skillBase(owner,modifiers(owner.augments),this.sk(this.combatState(sm.by,owner.lv||1)),now)*v.power));
      for (const t of [e,o]) this.damageEnemy(t,amount,sm.by,{flags:{aug:'snowmanRoll',fromX:e.x,fromY:e.y}},now);
    }
  },
  batch18Cast(ctx,spellId){
    const {player,id,now,mod}=ctx;
    if (!mod.own.scarecrowParty||ctx.copy||!QWER.has(spellId)) return;
    const v=V.scarecrowParty,live=this.decoys.filter(d=>d.scarecrow&&d.owner===id&&now<d.until).sort((a,b)=>a.until-b.until);
    if (live.length>=v.max) live[0].until=now;
    this.decoys.push({id:`d-${++this.sequence}`,owner:id,scarecrow:true,x:player.x,y:player.y,r:v.radius,hp:1e6,hpmax:1e6,until:now+v.durationMs});
  },
  scarecrowLure(e,d,now){
    if (e.tier) return false;
    if (e.scareId===d.id) return true;
    if (now<(e.scareCd||0)) return false;
    const own=this.summonOf(d.owner);
    e.scareId=d.id;e.scareCd=now+V.scarecrowParty.cooldownMs/(own?this.summonSpeedMult(own.mod,own.sk,now):1);
    return true;
  },
  // Called for every incoming hit; true drops it.
  batch18Incoming(p,id,sk,mod,amount,now){
    if (!(amount>0)) return false;
    const own=mod.own;
    if (own.magicalGirl) {
      const v=V.magicalGirl;
      if (now<(sk.magicUntil||0)) {this.onResolveBlock(id,sk,mod,now);return true;}
      if ((p.hp||0)-amount<=v.hpBelow*H(p)&&this.icd(sk,'magicalGirl',v.intervalMs,now)) {
        const until=now+v.durationMs;
        sk.magicUntil=until;sk.hearts={at:now,left:Math.round(v.durationMs/v.everyMs)};
        this.addRenderZone('magicalGirl','activate',{x:p.x,y:p.y},now,420,{owner:id,look:'magicalGirlStar'});
        this.invulnerableUntil.set(id,Math.max(this.invulnerableUntil.get(id)||0,until));
        p.invulnerableUntil=Math.max(p.invulnerableUntil||0,until);
        return true;
      }
    }
    sk.hurtAt=now;
    if (own.hornetNest) {
      const last=this.lastAttacker&&this.lastAttacker.get(id);
      const hitter=last&&now-last.at<=1000?this.enemies.find(e=>e.id===last.id&&alive(e)):null;
      this.spawnHornetNest(p,id,sk,mod,hitter,now);
    }
    return false;
  },
  spawnHornetNest(p,id,sk,mod,preferred,now){
    const v=V.hornetNest;
    const t=(preferred&&alive(preferred)&&!(preferred.spawnUntil>now)&&!(preferred.invulnUntil>now))
      ? preferred
      : this.enemies.filter(e=>!(e.spawnUntil>now)&&!(e.invulnUntil>now)&&alive(e)&&near(e,p)<900).sort((a,b)=>near(a,p)-near(b,p))[0];
    if (t) zone(this,id,'hornetNest',p.x,p.y,now,this.skillBase(p,mod,sk,now),{look:'hornetNest',r:v.radius,every:v.everyMs,ticksLeft:Math.round(v.durationMs/v.everyMs),until:now+v.durationMs,power:v.power,chase:t.id,tag:'bees'});
  },
  batch18Hit(e,credit,attacker,mod,info,now){
    if (!mod||!mod.own.hornetNest||!credit||info.flags?.aug) return;
    const p=attacker||this.playerInfo.get(credit);
    if (!p) return;
    const sk=this.sk(this.combatState(credit,p.lv||1));
    if (!this.icd(sk,'hornetNest',V.hornetNest.intervalMs,now)) return;
    this.spawnHornetNest(p,credit,sk,mod,e,now);
  },
  dimBlast(p,id,sk,mod,now){
    const v=V.dimShield,list=this.enemies.filter(e=>alive(e)&&near(e,p)<v.range+e.r);
    if (!list.length) return;
    const e=list[Math.floor(this.random()*list.length)];
    zone(this,id,'dimShield',e.x,e.y,now,this.skillBase(p,mod,sk,now),Object.assign({look:'dimShield',r:v.blastRadius,power:v.power,warn:true,tag:'dimBlast',crit:!!mod.own.deadlyReflect},later(v.delayMs,now)));
  },
  trojanSpawn(d,owner,mod,now){
    const v=V.trojanHorse,sk=this.sk(this.combatState(d.owner,owner.lv||1));
    zone(this,d.owner,'trojanHorse',d.x,d.y,now,this.skillBase(owner,mod,sk,now),{look:'trojanHorse',r:v.radius,every:v.everyMs,ticksLeft:Math.round(v.durationMs/v.everyMs),armAt:now+v.everyMs,nextAt:now+v.everyMs,until:now+v.durationMs,power:v.power,tag:'trojan'});
  },
  batch18Status(e,st,now,by){
    if ((st.stun||st.root)&&by) this.anvilFor(e,by,now);
  },
  anvilFor(e,by,now){
    const owner=this.playerInfo.get(by);
    if (!owner||!alive(e)||!(e.stunUntil>now||e.rootedUntil>now)||now<(e.anvilCd||0)) return;
    const mod=modifiers(owner.augments);
    if (!mod.own.anvilDrop) return;
    const v=V.anvilDrop,sk=this.sk(this.combatState(by,owner.lv||1));
    e.anvilCd=now+v.cooldownMs;
    zone(this,by,'anvilDrop',e.x,e.y,now,this.skillBase(owner,mod,sk,now),Object.assign({look:'anvil',r:v.radius,power:v.power,warn:true,tag:'anvil'},later(v.delayMs,now)));
  },
  vendingCan(p,now){
    const id=String(p._id),v=V.vendingMachine,mod=modifiers(p.augments),sk=this.sk(this.combatState(id,p.lv||1)),pick=Math.floor(this.random()*3);
    if (pick===0) sk.pendingHeal=(sk.pendingHeal||0)+Math.round(H(p)*v.heal*mod.healScale);
    else if (pick===1) this.giveShield({sk,player:p,now},v.shield*H(p),v.shieldMs);
    else {
      const until=now+v.invulnMs;
      this.invulnerableUntil.set(id,Math.max(this.invulnerableUntil.get(id)||0,until));
      p.invulnerableUntil=Math.max(p.invulnerableUntil||0,until);
    }
    return {};
  },
  bowlingContact(player,e,event,now){
    const v=V.bowlingBall;
    if (!rules.bowlingBallActive(now)) return false;
    if (!e||now<(e.bowlAt||0)) return true;
    e.bowlAt=now+v.hitIntervalMs;
    const id=String(player._id),mod=modifiers(player.augments),sk=this.sk(this.combatState(id,player.lv||1));
    this.damageEnemy(e,Math.max(1,Math.round(this.skillBase(player,mod,sk,now)*v.power)),id,{flags:{aug:'bowlingBall',fromX:player.x,fromY:player.y}},now);
    knock(e,event.nx||0,event.ny||0,v.push,now);
    if (e.hp>0) this.applyStatus(e,{stun:v.stunMs},now,id,0);
    return true;
  },
  // Outgoing-damage multiplier while the shield stands.
  batch18Damage(e,amount,attacker,mod,now){
    if (mod.own.allIn&&attacker&&attacker.shieldUntil>now&&(attacker.shield||0)>0) amount*=V.allIn.damage;
    return Math.round(amount);
  },
  critJackpot(e,amount,credit,mod,now){
    const v=V.critJackpot;
    if (this.random()>=this.luckChance(mod,v.chance)) return amount;
    if (this.mode==='pve') for (let i=0;i<v.coins;i++) this.dropOrb(e.x+(this.random()-.5)*50,e.y+(this.random()-.5)*50,v.coinXp);
    const r=this.reward(credit);
    if (r) r.hits.push({id:`jp-${++this.sequence}`,x:e.x,y:e.y,damage:0,burst:'crit'});
    const st=this.attackState.get(credit);
    if (st) this.gamblerProcDrop(credit,mod,this.sk(st),e,now);
    return Math.round(amount*v.damage);
  },
  // True when the sword hit was stored in the stamp instead of landing.
  stampHit(e,amount,credit,info,now){
    if (!info.sword||info.flags?.aug) return false;
    const st=e.stamp&&e.stamp.by===credit?e.stamp:(e.stamp={by:credit,pool:0,at:now+V.delayStamp.delayMs});
    st.pool+=amount;
    return true;
  },
  snowHit(e,credit,attacker,mod,now){
    const v=V.snowmanRoll;
    if (!attacker||!normal(e)||e.snowman||!(e.skSlowUntil>now||e.rootedUntil>now||e.frozenUntil>now||e.exhaustUntil>now)) return;
    e.snowHits=Math.min(v.hits,(e.snowHits||0)+1);
    if (e.snowHits<v.hits||now<(e.snowCd||0)) return;
    e.snowHits=0;e.snowCd=now+v.cooldownMs;
    const d=near(e,attacker)||1,dx=(e.x-attacker.x)/d,dy=(e.y-attacker.y)/d;
    e.snowman={until:now+v.durationMs,by:credit,dx,dy,hit:new Set([e.id])};
    knock(e,dx,dy,v.push,now);
  },
};
function install(Arena,serverOnly){
  Object.assign(Arena.prototype,methods);
  for (const k of SERVER_KEYS) serverOnly.add(k);
}
module.exports={install};
