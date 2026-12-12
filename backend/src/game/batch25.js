// Augment batch 25 (Gemini spec 12): installed onto EnemyArena beside batch24.js.
const rules=require('../../../frontend/src/gameRules');
const {playerWeaponTouches}=require('../../../frontend/src/playerWeaponGeometry');
const V=rules.AUGMENT_VALS;
const {modifiers}=rules;
const SERVER_KEYS=['sawBleedStacks','sawBleedUntil'];
const near=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const foe=e=>e.hp>0&&!e.part&&!e.parentId;
const strongestCmp=pos=>(a,b)=>(b.tier==='boss'?3:b.tier==='elite'?2:1)-(a.tier==='boss'?3:a.tier==='elite'?2:1)||(b.hpmax||b.hp||0)-(a.hpmax||a.hp||0)||near(a,pos)-near(b,pos);

function put(A,owner,skill,x,y,now,base,extra){
  const z=Object.assign({id:`z-${++A.sequence}`,owner,skill,shape:'circle',x,y,born:now,armAt:now,nextAt:now,every:0,ticksLeft:1,until:now+300,power:0,base,hitIds:new Set(),aug:true},extra);
  A.zones.push(z);
  if (A.zones.length>400) A.zones.splice(0,A.zones.length-400);
  return z;
}
// The landed saw keeps its id and spin so the client sees one saw roll on instead of a fresh one popping in.
function roll(z,now,extra){
  Object.assign(z,{flight:null,skipIds:null,hitIds:new Set(),nextAt:now,armAt:Math.min(z.armAt??now,now),aug:true},extra);
  return z;
}

const methods={
  // 유도 바늘 / 바늘비 집중: every needle picks its target when it fires, keeping its own fan offset.
  batch25Zone(z,ctx,f){
    if (z.skill!=='needleRain'||z.tag==='needleBack'||ctx.source||!f.len||!ctx.mod) return;
    const own=ctx.mod.own;
    if (!own.homingNeedles&&!own.needleFocus) return;
    z.autoAim=Math.max(own.homingNeedles?V.homingNeedles.range:0,own.needleFocus?(f.len||420):0);
    z.followOwner=true;
    if (own.needleFocus) z.aimStrongest=true;
    z.aimOff=own.homingNeedles&&own.needleCurtain?0:(f.angle||0);
  },
  // 바늘 폭우 counts casts and swaps the needles of every third one; 고요한 칼집 charges the next 발도.
  batch25Fx(ctx,skill,fx){
    const {mod,sk,now}=ctx,own=mod.own;
    if (ctx.source||ctx.copy) return fx;
    if (skill==='iaido'&&own.quietSheath&&now-(sk.hurtAt??-Infinity)>=V.quietSheath.idleMs) ctx.base*=1+V.quietSheath.damage;
    if (skill==='needleRain'&&own.needleDownpour) {
      sk.downpour=(sk.downpour||0)+1;
      if (sk.downpour%V.needleDownpour.casts===0) {
        ctx.downpour=true;
        return fx.filter(f=>f.t!=='hit');
      }
    }
    return fx;
  },
  batch25Tail(ctx,skill){
    if (ctx.source||!ctx.downpour||skill!=='needleRain') return;
    const v=V.needleDownpour,pos=ctx.pos,own=ctx.mod.own;
    const spec=rules.specFor('needleRain',ctx.player.augments);
    const baseN=spec&&spec.fx?spec.fx.filter(f=>f.t==='hit').length:5;
    const total=baseN+(v.extraNeedles||0);
    const dmgMult=(own.heavyNeedles?1+V.heavyNeedles.damage:1)*(own.homingNeedles?1+V.homingNeedles.damage:1);
    const specialSet=new Set();
    if (own.russianNeedles) {
      const picks=Math.max(1,Math.floor(total/Math.max(1,V.russianNeedles.perNeedles||6)));
      const pool=Array.from({length:total},(_,i)=>i);
      for (let p=0;p<picks&&pool.length;p++) specialSet.add(pool.splice(Math.floor(this.random()*pool.length),1)[0]);
    }
    const t=this.enemies.filter(e=>!(e.spawnUntil>ctx.now)&&!(e.invulnUntil>ctx.now)&&foe(e)&&near(e,pos)<700+(e.r||0)).sort(own.needleFocus?strongestCmp(pos):(a,b)=>near(a,pos)-near(b,pos))[0];
    const center=t?{x:t.x,y:t.y}:{x:pos.x+ctx.dx*300,y:pos.y+ctx.dy*300};
    const cap={counts:new Map(),max:v.maxHitsPerEnemy};
    for (let i=0;i<total;i++) {
      const a=this.random()*Math.PI*2,d=Math.sqrt(this.random())*v.areaRadius;
      const isLast=own.xQ07&&i===total-1,isSpecial=specialSet.has(i);
      let pwr=(isLast?1.5:v.power)*dmgMult;
      if (isSpecial) pwr*=V.russianNeedles.specialDamage;
      const fx={look:'needleDownpour',shape:'circle',at:'self',r:v.radius,delay:v.delayMs+i*v.staggerMs,power:Math.round(pwr*1000)/1000,warn:true,tag:'needleDownpour',red:isLast};
      if (isSpecial) fx.status={stun:V.russianNeedles.stunMs};
      this.addZone(ctx,'needleRain',fx,{aug:true,downpour:true,specialNeedle:isSpecial,needleKey:`dp${i}`,x:center.x+Math.cos(a)*d,y:center.y+Math.sin(a)*d,cap});
    }
  },
  // 실 꿰기: needle hits tie up to a few enemies for a short while.
  batch25Bind(list,sk,now){
    const v=V.threadBind,bound=(sk.thread||[]).filter(b=>b.until>now&&this.byId(b.id));
    for (const e of list) {
      if (e.part) continue;
      const b=bound.find(x=>x.id===e.id);
      if (b) b.until=now+v.durationMs;
      else if (bound.length<v.max) bound.push({id:e.id,until:now+v.durationMs});
    }
    sk.thread=bound;
  },
  // After the owner damaged an enemy: 실 꿰기 shares it.
  batch25Hit(e,credit,mod,info,now,amount){
    const own=mod.own;
    if (!own.threadBind) return;
    const attacker=this.playerInfo.get(credit);
    if (!attacker) return;
    const sk=this.sk(this.combatState(credit,attacker.lv||1));
    if ((info.flags&&info.flags.aug==='threadBind')||!sk.thread||!(amount>0)) return;
    if (!sk.thread.some(b=>b.id===e.id&&b.until>now)) return;
    const share=Math.max(1,Math.round(amount*V.threadBind.share));
    for (const b of sk.thread) {
      if (b.id===e.id||b.until<=now) continue;
      const o=this.byId(b.id);
      if (o) this.damageEnemy(o,share,credit,{flags:{aug:'threadBind',fromX:e.x,fromY:e.y}},now);
    }
  },
  // 반격 발도: an attack during the 발도 windup is blocked and the slash goes off at its source.
  batch25Incoming(p,id,sk,mod,ev,now){
    if ((!mod.own.iaidoCounter&&!mod.own.sheathStillness)||!(ev.amount>0)) return false;
    const scale=(mod.own.iaidoCounter?V.iaidoCounter.damageScale:1)*(mod.own.sheathStillness?V.sheathStillness.damageScale:1);
    const cut=this.zones.find(z=>z.owner===id&&z.skill==='iaido'&&!z.tag&&!z.aug&&!z.copy&&!z.source&&!z.countered&&z.ticksLeft>0&&now<z.armAt);
    if (!cut) return false;
    const type=String(ev.source||'').split(':')[0];
    const foes=this.enemies.filter(foe);
    const pool=foes.filter(e=>e.type===type);
    const t=(pool.length?pool:foes).sort((a,b)=>near(a,p)-near(b,p))[0];
    const angle=t?Math.atan2(t.y-cut.y,t.x-cut.x):cut.angle;
    for (const z of this.zones) if (z.owner===id&&z.skill==='iaido'&&z.born===cut.born&&!z.source) {
      if (!z.aug&&z.shape==='line') z.angle=angle;
      if (z.tag==='scorch') {z.armAt=now;z.nextAt=now;}
      else if (z.tag==='iaidoTrail') {const step=z.every||500;z.armAt=now+step;z.nextAt=now+step;}
      else if (z.tag==='slowField') z.until=now;
    }
    cut.countered=true;
    cut.power*=scale;
    cut.armAt=now;cut.nextAt=now;cut.until=Math.max(cut.until,now+300);
    if (sk.iaido) sk.iaido.angle=angle;
    this.reward(id).hits.push({id:`counter-${++this.sequence}`,x:p.x,y:p.y,damage:0,deflect:true});
    return !!mod.own.iaidoCounter;
  },
  // 일섬 연계: a kill by 발도 sends a weaker slash at the nearest enemy.
  batch25Kill(e,credit,killer,mod,sk,now,flags){
    if (!mod.own.iaidoChain||!flags||flags.skill!=='iaido'||flags.aug) return;
    const key=sk.castAt.iaido;
    if (sk.chainFor===key) return;
    sk.chainFor=key;
    const v=V.iaidoChain,cut=rules.specFor('iaido',Object.keys(mod.own)).fx.find(f=>f.t==='hit');
    (sk.later||(sk.later=[])).push({at:now+v.delayMs,run:t=>{
      const p=this.playerInfo.get(credit);
      if (!p||!(p.hp>0)) return;
      const target=this.enemies.filter(e=>foe(e)&&!(e.spawnUntil>now)&&!(e.invulnUntil>now)).sort((a,b)=>near(a,p)-near(b,p))[0];
      if (!target) return;
      this.boom(credit,'iaido',{x:p.x,y:p.y},cut.r||0,cut.power*v.powerScale,t,{look:'iaido',shape:cut.shape||'line',len:cut.len,w:cut.w,angle:Math.atan2(target.y-p.y,target.x-p.x),tag:'iaidoChain',warn:true,until:t+300});
    }});
  },
  batch25Periodic(p,id,sk,mod,now,{ctxFor}){
    if (!mod.own.endlessRain) return;
    const v=V.endlessRain;
    const t=this.enemies.filter(e=>!(e.spawnUntil>now)&&!(e.invulnUntil>now)&&foe(e)&&near(e,p)<v.range+(e.r||0)).sort(mod.own.needleFocus?strongestCmp(p):(a,b)=>near(a,p)-near(b,p))[0];
    if (!t||now<(sk.icd.endlessRain||0)) return;
    sk.icd.endlessRain=now+v.intervalMs;
    sk.flags.rainSlow=v.intervalMs*2;
    const ctx=ctxFor(),d=near(t,p)||1,own=mod.own;
    ctx.dx=(t.x-p.x)/d;ctx.dy=(t.y-p.y)/d;
    const rainLen=Math.round(v.range*(own.piercingNeedles?V.piercingNeedles.lenScale:1));
    const rainPower=Math.round(v.power*(own.heavyNeedles?1+V.heavyNeedles.damage:1)*(own.homingNeedles?1+V.homingNeedles.damage:1)*1000)/1000;
    this.addZone(ctx,'needleRain',{look:'needleRain',shape:'line',at:'self',len:rainLen,w:44,power:rainPower,tag:'rainNeedle'},{aug:true,rain:true});
  },
  // 굴러가는 톱날, 돌아오는 톱날 and 끌어오는 톱날 start when a landed saw runs out.
  batch25SawEnd(z,owner,now){
    const own=modifiers(owner.augments).own;
    if (own.sawRoll) {
      const v=V.sawRoll;
      roll(z,now,{tag:'sawRoll',every:v.everyMs,ticksLeft:Math.max(1,Math.round(v.durationMs/v.everyMs)),until:now+v.durationMs+250,power:v.power,drift:v.speed});
    }
    const gap=near(z,owner);
    if (own.sawReturn&&gap>1) {
      const v=V.sawReturn;
      put(this,z.owner,'sawThrow',z.x,z.y,now,z.base,{look:'sawThrow',tag:'sawReturn',shape:'line',angle:Math.atan2(owner.y-z.y,owner.x-z.x),len:gap,w:v.width,power:v.power,once:true});
    }
    if (own.sawRecallSlide&&gap>1) {
      const v=V.sawRecallSlide;
      roll(z,now,{tag:'sawRecall',every:v.everyMs,ticksLeft:Math.max(1,Math.round(v.durationMs/v.everyMs)),until:now+v.durationMs+250,power:v.power,drift:gap/(v.durationMs/1000),dirX:(owner.x-z.x)/gap,dirY:(owner.y-z.y)/gap});
    }
  },
  // 튕기는 톱날: a flying saw turns toward a nearby enemy instead of landing. True when it did.
  batch25SawBounce(z,e,owner,now){
    if (z.tag!=='saw'||z.mirrored||z.source||!owner) return false;
    const v=V.sawBounce,n=z.bounced||0;
    if (n>=v.bounces||!modifiers(owner.augments).own.sawBounce) return false;
    const next=this.enemies.filter(o=>!(o.spawnUntil>now)&&!(o.invulnUntil>now)&&o!==e&&foe(o)&&near(o,z)<v.range+(o.r||0)).sort((a,b)=>near(a,z)-near(b,z))[0];
    if (!next) return false;
    this.damageEnemy(e,Math.max(1,Math.round(z.base*v.power)),z.owner,{flags:{skill:'sawThrow',aug:'sawBounce',fromX:z.x,fromY:z.y}},now);
    const d=near(next,z)||1;
    z.bounced=n+1;
    z.skipIds=new Set([e.id]);
    z.dirX=(next.x-z.x)/d;z.dirY=(next.y-z.y)/d;
    z.flight.speed=v.speed;
    z.flight.range=z.flight.traveled+d+(next.r||20)+(z.r||0);
    return true;
  },
  // 톱니 출혈: each saw hit adds a bleed stack.
  batch25Bleed(list,z,now,mod,sk){
    const v=V.sawBleed,cap=mod?this.stackCap(v.maxStacks,mod):v.maxStacks,g=mod&&sk?Math.max(1,this.stackStep(sk,'sawBleed',1,mod)):1;
    for (const e of list) {
      if (!(e.hp>0)) continue;
      const stacks=Math.min(cap,(now<(e.sawBleedUntil||0)?e.sawBleedStacks||0:0)+g);
      e.sawBleedStacks=stacks;e.sawBleedUntil=now+v.durationMs;
      this.bleed(e,z.owner,Math.max(1,Math.round(z.base*v.power*stacks)),now,v.durationMs);
    }
  },
  // 검으로 키우기: the owner's sword touching a landed saw grows it once.
  batch25SawGrow(player,weapons,now){
    const id=String(player._id),v=V.sawGrow,last=weapons.length-1,samples=[weapons[last],weapons[last>>1]];
    for (const z of this.zones) {
      if (z.owner!==id||z.skill!=='sawThrow'||z.tag!=='saw'||!z.landed||z.grown||now>=z.until) continue;
      if (!samples.some(q=>playerWeaponTouches(q,z))) continue;
      z.grown=true;
      z.r=Math.round(z.r*v.sizeScale);
      z.ticksLeft+=v.extraTicks;
      z.until+=v.extraMs;
    }
  },
};
function install(Arena,serverOnly){
  Object.assign(Arena.prototype,methods);
  for (const k of SERVER_KEYS) serverOnly.add(k);
}
module.exports={install};
