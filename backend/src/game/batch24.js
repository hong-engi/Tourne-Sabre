// Augment batch 24 (Gemini spec 11): installed onto EnemyArena beside batch23.js.
const rules=require('../../../frontend/src/gameRules');
const {hazardTouches}=require('../../../frontend/src/hazardGeometry');
const V=rules.AUGMENT_VALS;
const SERVER_KEYS=['embedded','carvedHits'];
const SLAM_RADIUS=rules.SKILLS.find(s=>s.id==='slam').radius;
const regularFoe=e=>e.hp>0&&!e.tier&&!e.part&&!e.parentId&&!e.fixed&&e.type!=='segment';
const onZone=(z,e)=>hazardTouches({kind:z.shape==='ring'?'circle':z.shape,x:z.x,y:z.y,r:z.r,angle:z.angle,length:z.len,width:z.w,spread:z.spread},e.x,e.y,e.r||20,0);

const methods={
  // 내려찍기 한 번이 한 적에게 주는 부가 효과: 피해 배율과 테두리 끌어당김 여부.
  batch24SlamHit(e,distance,reach,mod,now){
    const out={mult:1,pull:false};
    if (mod.own.slamInterrupt&&require('./enemies').DASH_PHASES.has(e.phase)) {
      const v=V.slamInterrupt;
      out.mult=v.damage;
      if (e.tier!=='boss') {this.cancelDash(e,now);e.stunUntil=Math.max(e.stunUntil||0,now+v.stunMs);}
    }
    if (mod.own.slamPullRim&&regularFoe(e)&&distance>=reach*V.slamPullRim.outerRatio) out.pull=true;
    return out;
  },
  batch24Pull(e,dx,dy,distance,now){
    const n=distance||1,invM=1/Math.max(.5,e.mass||1),pull=V.slamPullRim.pull;
    e.pushVx=(e.pushVx||0)-dx/n*pull*invM;e.pushVy=(e.pushVy||0)-dy/n*pull*invM;
    e.staggerUntil=now+300;
  },
  batch24Rebound(state,player,mod,burst,hits,now){
    const v=V.reboundSlam;
    if (!mod.own.reboundSlam||burst.kind!=='slam'||burst.source!==undefined||hits<v.minTargets) return;
    const id=String(player._id);
    (this.sk(state).later||(this.sk(state).later=[])).push({at:now+v.delayMs,run:t=>{
      const p=this.playerInfo.get(id);
      if (!p||!(p.hp>0)) return;
      this.boom(id,'reboundSlam',{x:p.x,y:p.y},v.radius,v.power,t,{tag:'rebound',warn:true});
    }});
  },
  // 갈라진 땅: damage dealt by the crack's owner to an enemy standing on it.
  batch24Damage(e,amount,credit,mod,now){
    if (!mod.own.crackedEarth) return amount;
    for (const z of this.zones) {
      if (z.crack&&z.owner===credit&&now<z.until&&Math.hypot(e.x-z.x,e.y-z.y)<z.r+(e.r||0)) return Math.round(amount*(1+V.crackedEarth.damage));
    }
    return amount;
  },
  batch24Tail(ctx,skill){
    const {mod,now}=ctx,own=mod.own;
    if (ctx.source) return;
    const add=(name,f,extra)=>this.addZone(ctx,name,f,Object.assign({aug:true},extra));
    if (skill==='slam') {
      if (own.crackedEarth) {
        const v=V.crackedEarth;
        add('crackedEarth',{shape:'circle',at:'self',r:v.radius,power:0,last:v.durationMs,tag:'crack'},{crack:true});
      }
      if (own.quakeLine) {
        const v=V.quakeLine;
        for (let i=1;i<=v.count;i++) add('quakeLine',{shape:'circle',at:'point',off:i*v.step,r:v.radius,delay:i*v.delayStepMs,power:v.power,warn:true,tag:'quake'});
      }
      if (own.fallingSlamBlades) {
        const v=V.fallingSlamBlades,cap={counts:new Map(),max:v.maxHitsPerEnemy};
        for (let i=0;i<v.count;i++) {
          const a=this.random()*Math.PI*2,d=Math.sqrt(this.random())*v.areaRadius;
          add('meteorSlam',{shape:'circle',at:'self',r:v.radius,delay:v.delayMs,power:v.power,warn:true,tag:'meteorSword'},{x:ctx.pos.x+Math.cos(a)*d,y:ctx.pos.y+Math.sin(a)*d,cap});
        }
      }
      if (own.doubleTremor) {
        const v=V.doubleTremor;
        add('doubleTremor',{shape:'circle',at:'self',r:Math.round(SLAM_RADIUS*v.radiusScale),delay:v.delayMs,power:v.power,warn:true,tag:'tremor'});
      }
    }
    if (skill==='crossScar'&&own.crossNeedleBurst) {
      const v=V.crossNeedleBurst,pt=ctx._nearestPoint||{x:ctx.pos.x+ctx.dx*160,y:ctx.pos.y+ctx.dy*160},base=Math.atan2(ctx.dy,ctx.dx);
      for (let i=0;i<v.count;i++) add('crossNeedleBurst',{shape:'line',at:'self',len:v.len,w:v.width,power:v.power,tag:'crossNeedle'},{x:pt.x,y:pt.y,angle:base+i*Math.PI*2/v.count});
    }
    if (skill==='needleRain'&&own.returningNeedles&&!ctx.downpour) {
      const v=V.returningNeedles,base=Math.atan2(ctx.dy,ctx.dx);
      const dmgMult=(own.heavyNeedles?1+V.heavyNeedles.damage:1)*(own.homingNeedles?1+V.homingNeedles.damage:1);
      const backPower=Math.round(v.power*dmgMult*1000)/1000;
      for (const f of rules.specFor('needleRain',Object.keys(own)).fx) {
        if (f.t!=='hit'||!f.len) continue;
        const a=base+(f.angle||0);
        this.addZone(ctx,'needleRain',{shape:'line',at:'self',len:f.len,w:f.w,delay:(f.delay||0)+v.delayMs,power:backPower,tag:'needleBack'},{aug:true,x:ctx.pos.x+Math.cos(a)*f.len,y:ctx.pos.y+Math.sin(a)*f.len,angle:a+Math.PI});
      }
    }
  },
  // 연속 긋기 / 천 갈래 검흔: the lines a crossScar cast actually draws.
  batch24Fx(ctx,skill,spec){
    const {mod,sk,now}=ctx,own=mod.own;
    if (skill!=='crossScar'||ctx.source||ctx.copy) return spec.fx;
    const J=spec.scarJitter,rand=(a,b)=>a+Math.random()*(b-a);
    // Hand-drawn look: each stroke gets its own tilt, length and width so the X never reads as a clean 45° stamp.
    const scar=list=>J?list.map(f=>f.t==='hit'&&f.shape==='line'&&f.centered?Object.assign({},f,{
      angle:(f.angle||0)+rand(-J.angleDeg,J.angleDeg)*Math.PI/180,
      len:Math.round(f.len*rand(J.lenMin,J.lenMax)),
      w:Math.round(f.w*rand(J.wMin,J.wMax)),
      side:(f.side||0)+rand(-J.side,J.side),
    }):f):list;
    let fx=spec.fx;
    if (own.chainStroke&&now<(sk.chainStrokeUntil||0)) {
      sk.chainStrokeUntil=0;
      fx=fx.map(f=>f.t==='hit'&&f.len?Object.assign({},f,{len:Math.round(f.len*(1+V.chainStroke.length))}):f);
    }
    if (!own.thousandScars) return scar(fx);
    const v=V.thousandScars,pos=ctx.pos;
    const targets=this.enemies.filter(e=>e.hp>0&&!e.part&&Math.hypot(e.x-pos.x,e.y-pos.y)<v.range+(e.r||0))
      .sort((a,b)=>Math.hypot(a.x-pos.x,a.y-pos.y)-Math.hypot(b.x-pos.x,b.y-pos.y)).slice(0,v.targets);
    if (!targets.length) return fx;
    const cap={counts:new Map(),max:2};
    for (const t of targets) {
      ctx._nearestPoint={x:t.x,y:t.y};
      for (const f of scar(fx)) if (f.t==='hit') this.addZone(ctx,skill,Object.assign({},f,{power:f.power*v.damageScale}),{cap});
    }
    ctx._nearestPoint={x:targets[0].x,y:targets[0].y};
    return fx.filter(f=>f.t!=='hit');
  },
  // Called when an enemy is struck by both lines of one crossScar cast.
  batch24Cross(z,e,mod,sk,now){
    const own=mod.own,id=z.owner;
    if (own.chainStroke) sk.chainStrokeUntil=now+V.chainStroke.windowMs;
    if (own.crossBurst) {
      const v=V.crossBurst,key=`${id}:${z.born}`,b=sk.crossBursts&&sk.crossBursts.key===key?sk.crossBursts:(sk.crossBursts={key,n:0});
      if (b.n<v.maxPerCast) {b.n++;this.boom(id,'crossBurst',{x:e.x,y:e.y},v.radius,v.power,now,{tag:'burst'});}
    }
    if (own.carvedX&&!e.part) {
      const v=V.carvedX;
      e.carvedHits=(e.carvedHits||0)+1;
      if (e.carvedHits>=v.hits) {
        e.carvedHits=0;
        this.boom(id,'carvedX',{x:e.x,y:e.y},v.radius,v.power,now,{tag:'carved',armAt:now+v.delayMs,nextAt:now+v.delayMs,until:now+v.delayMs+300,warn:true});
      }
    }
    if (own.crossExecution&&e.hp>0) {
      const v=V.crossExecution;
      if (e.tier==='boss') this.damageEnemy(e,Math.max(1,Math.round(z.base*z.power*(v.bossDamage-1))),id,{flags:{skill:'crossScar',aug:'crossExecution',fromX:z.x,fromY:z.y}},now);
      else if (!e.part&&!e.parentId&&e.hp<=e.hpmax*v.hpBelow) this.damageEnemy(e,e.hp,id,{flags:{skill:'crossScar',aug:'crossExecution',fromX:z.x,fromY:z.y}},now);
    }
  },
  // 박힌 바늘: each needle that lands stays in the enemy for a while.
  batch24Embed(e,now){
    const v=V.embeddedNeedles,live=(e.embedded||[]).filter(t=>t>now);
    if (live.length<v.max) live.push(now+v.durationMs);
    e.embedded=live;
  },
  // 벌어진 상처 and 박힌 바늘 on a sword hit: returns the damage factor, the needles go into ctx.extra.
  batch24Strike(id,mod,e,ctx,now){
    if (!ctx.sword) return 1;
    let factor=1;
    if (mod.own.openWound&&this.zones.some(z=>z.owner===id&&z.skill==='crossScar'&&z.tag==='openWound'&&now>=z.armAt&&now<z.until&&onZone(z,e))) factor*=1+V.openWound.damage;
    if (mod.own.embeddedNeedles&&e.embedded&&e.embedded.length) {
      const live=e.embedded.filter(t=>t>now).length;
      e.embedded=null;
      ctx.extra+=live*V.embeddedNeedles.power;
    }
    return factor;
  },
  batch24CritRhythm(state,now){
    const v=V.critRhythmCross,sk=this.sk(state);
    if (this.icd(sk,'critRhythmCross',v.intervalMs,now)) sk.refunds.push({id:'crossScar',ms:v.refundMs});
  },
};
function install(Arena,serverOnly){
  Object.assign(Arena.prototype,methods);
  for (const k of SERVER_KEYS) serverOnly.add(k);
}
module.exports={install};
