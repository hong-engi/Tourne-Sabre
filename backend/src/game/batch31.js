// Augment batch 31 (Gemini spec 17): installed onto EnemyArena beside batch30.js.
const rules=require('../../../frontend/src/gameRules');
const V=rules.AUGMENT_VALS;
const {modifiers}=rules;
const def=id=>rules.SKILLS.find(s=>s.id===id);
const SWORD_LEN=rules.PLAYER_BASE.swLength;
const SWORD_W=rules.PLAYER_BASE.swWidth;
const THRUST_LEN=255;
const SERVER_KEYS=['pinUntil','pinBy','pinX','pinY','gearBy','gearId','gearAt','gearStacks','flashUntil','smiteCharge','launch'];

const lineHasEnemy=(arena,p,dx,dy,len,w)=>arena.enemies.some(e=>{
  if (!(e.hp>0)) return false;
  const ex=e.x-p.x,ey=e.y-p.y,r=e.r||0,along=ex*dx+ey*dy,side=Math.abs(-ex*dy+ey*dx);
  return along>-r&&along<len+r&&side<w/2+r;
});

const methods={
  // 사방 검풍: one blade each quarter turn of every spin, along the sabre's angle at that moment.
  // A sabre at sw_angle a points along (-sin a,-cos a), i.e. world angle -PI/2-a.
  // Angles are relative to the cast facing, as addZone expects. Blades of one turn share a hit set.
  windBladeTimes(ctx,base,turns,turnMs){
    const b=ctx.burst||{},rev=def('reverse');
    const ms=turnMs>0?turnMs:Number.isFinite(b.reverseDur)&&b.reverseDur>0?b.reverseDur:rev.duration;
    const n=turns>0?turns:this.reverseTurnCount(ctx.mod.own,b);
    const face=Math.atan2(ctx.dy,ctx.dx),dir=b.spinDirection<0?-1:1;
    const a0=Number.isFinite(b.bladeAngle)?b.bladeAngle:-Math.PI/2-face;
    const out=[];
    for (let t=0;t<n;t++) {
      const seen=new Set();
      for (let i=0;i<4;i++) out.push({delay:base+Math.round(ms*(t+i/4)),angle:-Math.PI/2-(a0+dir*i*Math.PI/2)-face,seen});
    }
    return out;
  },
  windBladeWidth(o,base){
    const scale=Number.isFinite(o&&o.sw_w)&&o.sw_w>0?o.sw_w/SWORD_W:(o&&o.augments?modifiers(o.augments).width:1);
    return Math.max(1,Math.round(base*scale));
  },
  // Move a wind blade so it starts at the sabre tip of `o` (a player row with its live blade pose).
  windBladeTip(z,o,x,y){
    const reach=(o.r||25)+(Number.isFinite(o.sw_r)?o.sw_r:15+55)+(Number.isFinite(o.sw_h)?o.sw_h:110)/2;
    z.x=x+Math.cos(z.angle)*reach;z.y=y+Math.sin(z.angle)*reach;
    if (z.skill==='reverseWindBlade') z.w=this.windBladeWidth(o,V.reverseWindBlade.width);
  },
  fireWindBlade(ctx,b,followOwner){
    const v=V.reverseWindBlade,angle=Math.atan2(ctx.dy,ctx.dx)+b.angle;
    const owner=this.playerInfo.get(ctx.id)||ctx.player;
    const z=this.addTravelingLine(ctx,'reverseWindBlade',{look:'windBlade',length:v.len,width:this.windBladeWidth(owner,v.width),
      speed:v.speed||1100,power:v.power,delay:b.delay,tag:'windBlade'},
    {angle,dirX:Math.cos(angle),dirY:Math.sin(angle),hitIds:b.seen,followOwner,bladeTip:true,aug:true});
    z.len=0;
    this.windBladeTip(z,owner,z.x,z.y);
    return z;
  },
  batch31Cast(ctx,skill){
    const {mod,sk,now,id,player}=ctx,own=mod.own;
    if (ctx.source||ctx.copy||ctx.echo) return;
    const add=(name,f,extra)=>this.addZone(ctx,name,f,Object.assign({aug:true},extra));
    if (skill==='giant'&&own.earthPlant) {
      const v=V.earthPlant,later=(sk.later||(sk.later=[]));
      const fire=t=>{
        const until=(sk.activeUntil&&sk.activeUntil.giant)||0;
        if (t<until-30) {sk.later.push({at:until,run:fire});return;}
        const p=this.playerInfo.get(id);
        if (!p||!(p.hp>0)) return;
        const m=modifiers(p.augments),s=this.sk(this.combatState(id,p.lv||1));
        this.addZone(this.ctxAt(p,id,s,m,t,{x:p.x,y:p.y}),'earthPlant',{look:'earthPlant',shape:'circle',at:'self',r:Math.round(SWORD_LEN*def('giant').lengthScale*m.length),power:v.power,status:{stun:v.stunMs},last:680,tag:'earthPlant'},{aug:true});
      };
      later.push({at:now+mod.giantDuration,run:fire});
    }
    if (skill==='accel') {
      const dur=ctx.burst&&Number.isFinite(ctx.burst.dur)&&ctx.burst.dur>0?Math.min(10000,ctx.burst.dur):def('accel').duration;
      sk.accelEnd31=now+dur;
      if (own.accelOverload) {
        const v=V.accelOverload,run=sk.overload31={hits:0};
        (sk.later||(sk.later=[])).push({at:now+dur,run:t=>{
          if (sk.overload31!==run) return;
          sk.overload31=null;
          const p=this.playerInfo.get(id),power=Math.min(v.max*(mod.stackCapMult||1),run.hits*v.perHit);
          if (p&&p.hp>0&&power>0) this.boom(id,'accelOverload',{x:p.x,y:p.y},v.radius,power,t,{look:'accelOverload',tag:'overload'});
        }});
      }
      if (own.centrifugalThrow) {
        const v=V.centrifugalThrow,seen=new Set();
        for (let i=0;i<v.count;i++) {
          const z=add('centrifugalThrow',{look:'sabreThrow',shape:'line',at:'self',len:v.len,w:v.width,angle:i*Math.PI*2/v.count,delay:dur,power:v.power,once:true,tag:'centrifugal'},{hitIds:seen});
          if (z) z.followOwner=true;
        }
      }
    }
    if (skill==='reverse'&&own.reverseWindBlade) {
      for (const b of this.windBladeTimes(ctx,0)) this.fireWindBlade(ctx,b,true);
      if(player.tutorial&&!player.tutorialFinished)player.tutorialWindStep=own.merryGoRound?5:4;
    }
    if (skill==='reverse'&&own.reverseRebound) {
      sk.rebound31=new Set();
    }
    if (skill==='thrust'&&own.thousandSpears) {
      const v=V.thousandSpears,w=Math.max(10,Math.round(44*(v.widthScale||1))),stunMs=def('thrust').stunMs||1000;
      for (let i=0;i<v.count;i++) {
        const k=i-(v.count-1)/2;
        if (k===0) continue;
        add('thousandSpears',{look:'thrust',shape:'line',at:'self',len:Math.round(THRUST_LEN*mod.reach),w,angle:k*v.spreadDeg*Math.PI/180,delay:120,last:350,power:def('thrust').damageScale*mod.pierce*v.damageScale,status:{stun:stunMs},once:true,tag:'spear'});
      }
    }
    if (skill==='blink'&&own.windPath) {
      const v=V.windPath;
      this.addZone(ctx,'windPath',{look:'windPath',shape:'cone',at:'origin',len:v.length,spread:v.spread*Math.PI/180,every:v.everyMs,ticks:Math.max(1,Math.round(v.durationMs/v.everyMs)),last:v.durationMs,power:v.power,push:v.push,tag:'windPath'},{aug:true});
    }
  },
  // 벼락의 시대: five distinct sword targets in the window call down a forking bolt.
  batch31Smite(player,id,mod,sk,e,now){
    const v=V.eraOfSmite,targets=sk.smiteCrowd||(sk.smiteCrowd=new Map());
    for (const [target,at] of targets) if (now-at>v.windowMs) targets.delete(target);
    targets.set(e.id,now);
    if (targets.size<v.charges) return;
    targets.clear();
    const primary=e.hp>0?e:this.enemies.filter(o=>!(o.spawnUntil>now)&&!(o.invulnUntil>now)&&o.hp>0&&!o.part&&Math.hypot(o.x-e.x,o.y-e.y)<v.forkRadius+o.r).sort((a,b)=>Math.hypot(a.x-e.x,a.y-e.y)-Math.hypot(b.x-e.x,b.y-e.y))[0];
    if (!primary) return;
    const base=this.skillBase(player,mod,sk,now);
    this.damageEnemy(primary,Math.max(1,Math.round(base*v.power)),id,{flags:{smite:true,aug:'eraOfSmite'}},now);
    const forks=this.enemies.filter(o=>!(o.spawnUntil>now)&&!(o.invulnUntil>now)&&o!==primary&&o.hp>0&&!o.part&&Math.hypot(o.x-primary.x,o.y-primary.y)<v.forkRadius+o.r).sort((a,b)=>Math.hypot(a.x-primary.x,a.y-primary.y)-Math.hypot(b.x-primary.x,b.y-primary.y)).slice(0,v.forks);
    for (const o of forks) this.damageEnemy(o,Math.max(1,Math.round(base*v.forkPower)),id,{flags:{lightning:true,aug:'eraOfSmite',fromX:primary.x,fromY:primary.y}},now);
  },
  batch31Brake(p,id,sk,now){
    const v=V.emergencyBrake,end=sk.accelEnd31||0;
    if (!(now<end)) return;
    sk.accelEnd31=0;sk.flags.stopAccel=1;
    this.boom(id,'emergencyBrake',{x:p.x,y:p.y},v.radius,v.powerPerSec*(end-now)/1000,now,{look:'emergencyBrake',tag:'brake'});
  },
  batch31Rehit(blade,mod,poses){
    if (!mod.own.whirlwindSaw||blade!=='main') return 0;
    const q=poses[poses.length-1];
    return q&&q.skillState&&q.skillState.fast?V.whirlwindSaw.rehitMs:0;
  },
  // Sword-hit hooks; ctx is the strikeHooks context. Returns a damage factor.
  batch31Strike(player,sk,mod,e,ctx,now){
    const own=mod.own,id=String(player._id),skill=ctx.skill||{};
    let factor=1;
    if (!ctx.sword||!ctx.main) return factor;
    if (skill.giant) {
      if (own.mountainSplitter) factor*=V.mountainSplitter.damageScale;
      if (own.giantSlayerBlade&&(e.tier==='boss'||e.tier==='elite')) {
        const v=V.giantSlayerBlade,cast=sk.giantId31||0,r=sk.slayer31&&sk.slayer31.cast===cast?sk.slayer31:(sk.slayer31={cast,total:0});
        const add=Math.min(v.extendMs,v.maxExtendMs-r.total);
        factor*=1+v.damage;
        if (add>0&&sk.activeUntil&&sk.activeUntil.giant>now) {
          r.total+=add;sk.activeUntil.giant+=add;
          sk.flags.giantExtend=(sk.flags.giantExtend||0)+add;
        }
      }
    }
    if (skill.fast) {
      if (own.whirlwindSaw) factor*=V.whirlwindSaw.power;
      if (own.sprintSpin&&sk.heading&&-Math.sin(ctx.angle)*sk.heading.x-Math.cos(ctx.angle)*sk.heading.y>0) factor*=1+V.sprintSpin.damage;
      if (own.gearTeeth) {
        const v=V.gearTeeth,session=sk.fastId31||0;
        if (e.gearBy!==id||e.gearId!==session) {e.gearBy=id;e.gearId=session;e.gearStacks=0;}
        else if (now-e.gearAt<=v.windowMs) e.gearStacks=Math.min(this.stackCap(v.maxStacks,mod),e.gearStacks+Math.max(1,this.stackStep(sk,'gearTeeth',1,mod)));
        e.gearAt=now;
        factor*=1+e.gearStacks*v.damage;
      }
    }
    if (own.stakePin&&e.pinBy===id&&e.pinUntil>now) factor*=V.stakePin.damage;
    if (own.accelOverload&&skill.fast&&sk.overload31) sk.overload31.hits+=Math.max(1,this.stackStep(sk,'accelOverload',1,mod));
    if (own.reverseRebound&&ctx.blade==='main'&&skill.whirl&&!skill.thrust&&!skill.dash&&sk.rebound31) {
      ctx.after.push(landed=>{
        if (!(landed>0)||sk.rebound31.has(e.id)) return;
        const v=V.reverseRebound;
        sk.rebound31.add(e.id);
        const n=sk.rebound31.size;
        sk.buffs=sk.buffs.filter(b=>b.tag!=='rebound');
        sk.buffs.push({dmg:n*v.per,steal:0,until:now+v.durationMs,tag:'rebound'});
        sk.flags.rebound=n+1;
      });
    }
    if (own.eraOfSmite) ctx.after.push(()=>this.batch31Smite(player,id,mod,sk,e,now));
    if (skill.thrust) {
      if (own.stakePin) {
        const v=V.stakePin;
        ctx.after.push(()=>{
          if (!(e.hp>0)) return;
          e.pinBy=id;e.pinUntil=now+Math.round(v.pinMs*this.domScale(id,mod));e.pinX=e.x;e.pinY=e.y;
          if (e.tier!=='boss') e.stunUntil=Math.max(e.stunUntil||0,e.pinUntil);
          this.markDom(e,id,e.pinUntil,mod);
        });
      }
      if (own.pierceLance&&ctx.token!==undefined) {
        const v=V.pierceLance,key=`${ctx.token}|${ctx.phase}`;
        let r=sk.pierce31;
        if (!r||r.key!==key) r=sk.pierce31={key,seen:new Set()};
        if (!r.seen.has(e.id)) {
          factor*=1+Math.min(v.max,r.seen.size*v.perEnemy);
          r.seen.add(e.id);
        }
      }
      if (own.rethrust&&ctx.token!==undefined&&!(sk.rethrust31&&sk.rethrust31.token===ctx.token)) {
        sk.rethrust31={token:ctx.token};
        this.batch31Rethrust(id,sk,e.id,e.x,e.y,0,now);
      }
    }
    if (skill.dash&&own.flashSlash&&!(e.flashUntil>now)) {
      const v=V.flashSlash,base=ctx.base,slashAngle=ctx.angle;
      e.flashUntil=now+v.delayMs+600;
      (sk.later||(sk.later=[])).push({at:now+v.delayMs,run:t=>{
        if (e.hp>0) this.damageEnemy(e,Math.max(1,Math.round(base*v.power)),id,{critRolled:true,sword:true,skillSword:true,swordZone:{base,forceCrit:true},flags:{aug:'flashSlash',crit:true,slashAngle}},t);
      }});
    }
    return factor;
  },
  batch31Rethrust(id,sk,fromId,fromX,fromY,n,now){
    const v=V.rethrust;
    if (n>=v.maxExtra) return;
    (sk.later||(sk.later=[])).push({at:now+v.delayMs,run:t=>{
      const p=this.playerInfo.get(id);
      if (!p||!(p.hp>0)) return;
      const m=modifiers(p.augments);
      if (!m.own.rethrust) return;
      let target=null,best=Infinity;
      for (const o of this.enemies) {
        if (!(o.hp>0)||o.part||o.id===fromId||o.spawnUntil>t||o.invulnUntil>t) continue;
        const d=Math.hypot(o.x-fromX,o.y-fromY);
        if (d<best) {best=d;target=o;}
      }
      if (!target) return;
      const dx=target.x-fromX,dy=target.y-fromY,dist=Math.hypot(dx,dy)||1,ux=dx/dist,uy=dy/dist;
      const len=Math.max(120,Math.round(dist+(target.r||20)+32));
      const power=def('thrust').damageScale*m.pierce*v.power;
      const base=this.skillBase(p,m,sk,t);
      const hitIds=new Set([target.id]);
      this.addZone(this.ctxAt(p,id,sk,m,t,{x:fromX,y:fromY},ux,uy),'rethrust',{look:'thrust',shape:'line',at:'self',len,w:v.width,last:260,power,tag:'rethrust'},{aug:true,hitIds});
      this.damageEnemy(target,Math.max(1,Math.round(base*power)),id,{flags:{skill:'thrust',aug:'rethrust'}},t);
      const stunMs=def('thrust').stunMs||1000;
      if (target.hp>0) target.stunUntil=Math.max(target.stunUntil||0,t+stunMs);
      this.batch31Rethrust(id,sk,target.id,target.x,target.y,n+1,t);
    }});
  },
  batch31Attack(player,id,mod,state,blades,now){
    const own=mod.own;
    if (!(own.gearTeeth||own.mountainSplitter||own.giantSlayerBlade)) return;
    const sk=this.sk(state),main=blades.get('main'),q=main&&main[main.length-1],ss=(q&&q.skillState)||{};
    const fast=ss.fast===true,giant=ss.giant===true;
    if (fast&&!sk.fastOn31) sk.fastId31=(sk.fastId31||0)+1;
    if (giant&&!sk.giantOn31) {sk.giantId31=(sk.giantId31||0)+1;sk.split31=null;}
    sk.fastOn31=fast;sk.giantOn31=giant;
    if (!own.mountainSplitter||!giant||!q||now<(sk.splitAt31||0)) return;
    const v=V.mountainSplitter;
    sk.splitAt31=now+v.segmentMs;
    if (!sk.split31) sk.split31={seen:new Set()};
    const dx=-Math.sin(q.sw_angle),dy=-Math.cos(q.sw_angle),from=(player.r||25)+q.sw_r,x=(q.x??player.x)+dx*from,y=(q.y??player.y)+dy*from;
    this.zones.push({id:`z-${++this.sequence}`,owner:id,skill:'mountainSplitter',look:'slashArc',tag:'split',shape:'line',x,y,angle:Math.atan2(dy,dx),len:Math.round(q.sw_h),w:v.width,born:now,armAt:now+v.delayMs,nextAt:now+v.delayMs,every:0,
      ticksLeft:1,until:now+v.delayMs+300,power:v.echoPower,base:this.skillBase(player,mod,sk,now),hitIds:sk.split31.seen,once:true,aug:true});
  },
  // 띄워 올리기: the enemy hangs in the air (stunned), then lands with a shockwave.
  batch31Launch(e,id,now){
    const v=V.slamLaunch;
    e.launch={by:id,start:now,until:now+v.airMs};e.liftArc=0;
    e.pushVx=0;e.pushVy=0;e.stunUntil=Math.max(e.stunUntil||0,now+v.airMs);this.markDom(e,id,now+v.airMs);
  },
  batch31Tick(now){
    for (const e of this.enemies) {
      if (!e.launch) continue;
      const l=e.launch,v=V.slamLaunch;
      if (!(e.hp>0)) {e.launch=null;e.liftArc=0;continue;}
      e.pushVx=0;e.pushVy=0;
      if (now<l.until) {e.liftArc=Math.round(Math.sin(Math.PI*(now-l.start)/(l.until-l.start))*100)/100;continue;}
      e.launch=null;e.liftArc=0;
      this.boom(l.by,'slamLaunch',{x:e.x,y:e.y},v.radius,v.power,now,{look:'slamLaunch',tag:'launchLand'});
    }
    for (const e of this.enemies) {
      if (!(e.pinUntil>0)) continue;
      if (!(e.hp>0)||now>=e.pinUntil) {e.pinUntil=0;continue;}
      e.pushVx=0;e.pushVy=0;
      if (e.tier!=='boss'&&!e.fixed) {e.x=e.pinX;e.y=e.pinY;}
    }
    for (const z of this.zones) {
      if (z.tag!=='windPath_retired'||now<z.armAt||now>=z.until) continue;
      const p=this.playerInfo.get(z.owner),st=this.attackState.get(z.owner);
      if (!p||!st) continue;
      const dx=Math.cos(z.angle),dy=Math.sin(z.angle),ex=p.x-z.x,ey=p.y-z.y,along=ex*dx+ey*dy,side=Math.abs(-ex*dy+ey*dx);
      if (along>=0&&along<=z.len&&side<=z.w/2+(p.r||25)) this.sk(st).flags.windPath=300;
    }
  },
};
function install(Arena,serverOnly){
  Object.assign(Arena.prototype,methods);
  for (const k of SERVER_KEYS) serverOnly.add(k);
}
module.exports={install};
