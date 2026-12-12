// Augment batch 24 (Gemini spec 11): installed onto EnemyArena beside batch23.js.
const rules=require('../../../frontend/src/gameRules');
const {hazardTouches}=require('../../../frontend/src/hazardGeometry');
const V=rules.AUGMENT_VALS;
const SERVER_KEYS=['embedded','carvedHits'];
const SLAM_DEF=rules.SKILLS.find(s=>s.id==='slam');
const SLAM_RADIUS=SLAM_DEF.radius;
const SLAM_POWER=SLAM_DEF.power;
const regularFoe=e=>e.hp>0&&!e.tier&&!e.part&&!e.parentId&&!e.fixed&&e.type!=='segment';
const onZone=(z,e)=>hazardTouches({kind:z.shape==='ring'?'circle':z.shape,x:z.x,y:z.y,r:z.r,angle:z.angle,length:z.len,width:z.w,spread:z.spread},e.x,e.y,e.r||20,0);

const methods={
  // 내려찍기 한 번이 한 적에게 주는 부가 효과: 피해 배율과 테두리 끌어당김 여부.
  batch24SlamHit(e,distance,reach,mod,now){
    const out={mult:1,pull:false};
    if (mod.own.slamInterrupt&&require('./enemies').DASH_PHASES.has(e.phase)) {
      const v=V.slamInterrupt;
      out.mult=v.damage;
      if (e.tier!=='boss') {this.cancelDash(e,now);e.stunUntil=Math.max(e.stunUntil||0,now+Math.round(v.stunMs*this.domScale(null,mod)));this.markDom(e,null,e.stunUntil,mod);}
    }
    if (mod.own.slamPullRim&&regularFoe(e)&&distance>=reach*V.slamPullRim.outerRatio) out.pull=true;
    return out;
  },
  batch24Pull(e,dx,dy,distance,now,mod){
    const n=distance||1,invM=1/Math.max(.5,e.mass||1),pull=V.slamPullRim.pull*this.domScale(null,mod);
    e.pushVx=(e.pushVx||0)-dx/n*pull*invM;e.pushVy=(e.pushVy||0)-dy/n*pull*invM;
    e.staggerUntil=now+300;this.markDom(e,null,e.staggerUntil,mod);
  },
  batch24Rebound(state,player,mod,burst,hits,now){
    const v=V.reboundSlam;
    if (!mod.own.reboundSlam||burst.kind!=='slam'||burst.source!==undefined||hits<v.minTargets) return;
    const id=String(player._id),reach=burst.radius||SLAM_RADIUS;
    (this.sk(state).later||(this.sk(state).later=[])).push({at:now+v.delayMs,run:t=>{
      const p=this.playerInfo.get(id);
      if (!p||!(p.hp>0)) return;
      this.boom(id,'reboundSlam',{x:p.x,y:p.y},reach,v.power,t,{look:'reboundSlam',tag:'rebound',warn:true});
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
  // Slam add-ons go off where and when the slam lands (모아 찍기 lands 0.8s after the cast), sized to its real reach.
  batch24SlamLand(player,id,state,mod,at,reach,now){
    const own=mod.own,sk=this.sk(state),k=reach/SLAM_RADIUS,aim=sk.slamAim||{x:0,y:-1};
    const ctx=this.ctxAt(player,id,sk,mod,now,{x:at.x,y:at.y},aim.x,aim.y);
    const add=(name,f,extra)=>this.addZone(ctx,name,f,Object.assign({aug:true},extra));
    const drop=(name,v,delayOf,look='meteor')=>{
      const area=v.areaRadiusScale?SLAM_RADIUS*v.areaRadiusScale:v.areaRadius;
      for (let i=0;i<v.count;i++) {
        const a=this.random()*Math.PI*2,d=Math.sqrt(this.random())*area*k;
        this.demoBlast(add(name,{look,shape:'circle',at:'self',r:v.radius,delay:delayOf(i),power:v.power,warn:true,tag:'meteor'},{x:at.x+Math.cos(a)*d,y:at.y+Math.sin(a)*d}),now);
      }
    };
    if (own.crackedEarth) {
      const v=V.crackedEarth;
      add('crackedEarth',{look:'crackedEarth',shape:'circle',at:'self',r:reach,power:0,last:v.durationMs,tag:'crack'},{crack:true});
    }
    if (own.slamFreeze) {
      const v=V.slamFreeze;
      add('slamFreeze',{look:'freezeWave',shape:'circle',at:'self',r:reach,power:0,status:{root:v.rootMs,slow:[v.slow,v.slowMs]},tag:'freeze'});
      this.applyFx(ctx,'slamFreeze',{t:'clearShots',r:v.clearRadius});
    }
    if (own.quakeLine) {
      const v=V.quakeLine;
      const aimLen=Math.hypot(aim.x,aim.y)||1,ax=aim.x/aimLen,ay=aim.y/aimLen;
      for (let i=1;i<=v.count;i++) {
        const tx=at.x+ax*i*v.step,ty=at.y+ay*i*v.step;
        (sk.later||(sk.later=[])).push({at:now+i*v.delayStepMs,run:t=>{
          const p=this.playerInfo.get(id);
          if (!p||!(p.hp>0)) return;
          const curState=this.combatState(id,p.lv||1),curMod=rules.modifiers(p.augments),curSk=this.sk(curState);
          this.burst(p,curState,curMod,this.skillBase(p,curMod,curSk,t),{kind:'slam',x:tx,y:ty},t,{scale:v.power/SLAM_POWER,radius:v.radius,noLand:true});
        }});
      }
    }
    if (own.fallingSlamBlades) drop('fallingSlamBlades',V.fallingSlamBlades,()=>V.fallingSlamBlades.delayMs);
    // Start the 300ms sword fall after the 500ms ground-slam effect finishes.
    if (own.meteorSlam) drop('meteorSlam',V.meteorSlam,i=>800+i*V.meteorSlam.staggerMs,'meteorSword');
    if (own.doubleTremor) {
      const v=V.doubleTremor;
      add('doubleTremor',{look:'doubleTremor',shape:'circle',at:'self',r:Math.round(SLAM_RADIUS*v.radiusScale*k),delay:v.delayMs,power:v.power,warn:true,tag:'tremor'});
    }
  },
  batch24Tail(ctx,skill,spec){
    const {mod,now}=ctx,own=mod.own;
    if (ctx.source) return;
    const add=(name,f,extra)=>this.addZone(ctx,name,f,Object.assign({aug:true},extra));
    if (skill==='slam') ctx.sk.slamAim={x:ctx.dx,y:ctx.dy};
    if (skill==='crossScar'&&own.crossNeedleBurst) {
      const v=V.crossNeedleBurst,centers=ctx._crossCenters||[ctx._nearestPoint||{x:ctx.pos.x+ctx.dx*160,y:ctx.pos.y+ctx.dy*160}],base=Math.atan2(ctx.dy,ctx.dx);
      const dmgMult=(own.heavyNeedles?1+V.heavyNeedles.damage:1)*(own.homingNeedles?1+V.homingNeedles.damage:1);
      const len=own.piercingNeedles?Math.round(v.len*V.piercingNeedles.lenScale):v.len;
      const {windupMs,strokeMs}=spec.scarSwing,delay=windupMs+1.5*strokeMs;
      for (const pt of centers) for (let i=0;i<v.count;i++) add('crossNeedleBurst',{look:'needleRain',shape:'line',at:'self',len,w:v.width,power:v.power*dmgMult,tag:'crossNeedle',delay},{x:pt.x,y:pt.y,angle:base+i*Math.PI*2/v.count,pierce:!!own.piercingNeedles});
    }
    if (skill==='needleRain'&&ctx.needleShots) {
      const v=V.returningNeedles;
      const dmgMult=(own.heavyNeedles?1+V.heavyNeedles.damage:1)*(own.homingNeedles?1+V.homingNeedles.damage:1);
      const backPower=Math.round(v.power*dmgMult*1000)/1000;
      for (const z of ctx.needleShots) {
        z.returnNeedle=this.addZone(ctx,'needleRain',{look:'needleRain',shape:'line',at:'self',len:z.len,w:z.w,delay:z.armAt-now+v.delayMs,power:backPower,tag:'needleBack'},
          {aug:true,outboundId:z.id,x:z.x+Math.cos(z.angle)*z.len,y:z.y+Math.sin(z.angle)*z.len,angle:z.angle+Math.PI});
      }
    }
  },
  // 천 갈래 검흔: the lines a crossScar cast actually draws.
  batch24Fx(ctx,skill,spec){
    const {mod}=ctx,own=mod.own;
    if (skill!=='crossScar') return spec.fx;
    const personal=!ctx.source&&!ctx.copy;
    const J=spec.scarJitter,rand=(a,b)=>a+Math.random()*(b-a);
    const {windupMs,strokeMs,strokes}=spec.scarSwing;
    // Hand-drawn look: each stroke gets its own tilt, length and width so the X never reads as a clean 45° stamp.
    // 남는 검흔 copies its stroke's jitter so the lingering scar sits exactly on the line that was drawn.
    const scar=list=>{
      const drawn=new Map();
      let stroke=0;
      const out=list.map(f=>{
        if (f.t!=='hit'||f.look!=='crossScar') return f;
        const i=stroke++;
        const jitter=personal?{
          angle:(f.angle||0)+rand(-J.angleDeg,J.angleDeg)*Math.PI/180,
          len:Math.round(f.len*rand(J.lenMin,J.lenMax)),
          w:Math.round(f.w*rand(J.wMin,J.wMax)),
          side:(f.side||0)+rand(-J.side,J.side),
        }:null;
        const last=personal&&i===0?Math.max(f.last||0,windupMs+(strokes-.5)*strokeMs):f.last;
        return Object.assign({},f,jitter,{delay:windupMs+strokeMs*(i+.5),scarSweep:strokeMs,last,
          scarIndex:i,crossStrokes:personal&&i===0?strokes:undefined});
      });
      for (const f of out) if (f.scarId!=null&&f.tag!=='scarEcho') drawn.set(f.scarId,f);
      return out.map(f=>{
        const src=f.tag==='scarEcho'&&drawn.get(f.echoOf);
        return src?Object.assign({},f,{angle:src.angle,len:src.len,w:src.w,side:src.side,
          delay:src.delay+f.delay,scarSweep:src.scarSweep,scarIndex:src.scarIndex,crossStrokes:src.crossStrokes}):f;
      });
    };
    const fx=spec.fx;
    if (!personal||!own.thousandScars) return scar(fx);
    const v=V.thousandScars,pos=ctx.pos;
    const targets=this.enemies.filter(e=>!(e.spawnUntil>ctx.now)&&!(e.invulnUntil>ctx.now)&&e.hp>0&&!e.part&&Math.hypot(e.x-pos.x,e.y-pos.y)<v.range+(e.r||0))
      .sort((a,b)=>Math.hypot(a.x-pos.x,a.y-pos.y)-Math.hypot(b.x-pos.x,b.y-pos.y)).slice(0,v.targets);
    if (!targets.length) return scar(fx);
    ctx._crossCenters=targets.map(t=>({x:t.x,y:t.y}));
    for (const t of targets) {
      ctx._nearestPoint={x:t.x,y:t.y};
      for (const f of scar(fx)) if (f.t==='hit') {
        this.addZone(ctx,skill,Object.assign({},f,{power:f.power*v.damageScale}));
      }
    }
    ctx._nearestPoint={x:targets[0].x,y:targets[0].y};
    return fx.filter(f=>f.t!=='hit');
  },
  // Called when an enemy is struck by both lines of one crossScar cast.
  batch24Cross(){},
  // 박힌 바늘: each needle that lands stays in the enemy for a while.
  batch24Embed(e,now,mod,sk){
    const v=V.embeddedNeedles,live=(e.embedded||[]).filter(t=>t>now);
    const cap=mod?this.stackCap(v.max,mod):v.max,g=mod&&sk?Math.max(1,this.stackStep(sk,'embeddedNeedles',1,mod)):1;
    for (let i=0;i<g&&live.length<cap;i++) live.push(now+v.durationMs);
    e.embedded=live;
  },
  // 벌어진 상처 and 박힌 바늘 on a sword hit: returns the damage factor, the needles go into ctx.extra.
  batch24Strike(id,mod,e,ctx,now){
    if (!ctx.sword) return 1;
    if (mod.own.crossBurst&&e.bleedUntil>now&&now>=(e.crossBurstCd||0)) {
      e.crossBurstCd=now+V.crossBurst.icdMs;
      this.boom(id,'crossBurst',{x:e.x,y:e.y},V.crossBurst.radius,V.crossBurst.power,now,{look:'crossBurst',tag:'burst'});
    }
    if (mod.own.carvedX&&e.carvedMark&&e.carvedMark.by===id&&now<e.carvedMark.until) {
      e.carvedMark=null;
      this.boom(id,'carvedX',{x:e.x,y:e.y},V.carvedX.radius,V.carvedX.power,now,{look:'carvedX',tag:'carved'});
    }
    if (mod.own.embeddedNeedles&&e.embedded&&e.embedded.length) {
      const live=e.embedded.filter(t=>t>now).length;
      e.embedded=null;
      ctx.extra+=live*V.embeddedNeedles.power;
    }
    return 1;
  },
  batch24CritRhythm(state){
    const sk=this.sk(state);
    sk.refunds.push({id:'crossScar',pct:V.critRhythmCross.refundPct});
  },
};
function install(Arena,serverOnly){
  Object.assign(Arena.prototype,methods);
  for (const k of SERVER_KEYS) serverOnly.add(k);
}
module.exports={install};
