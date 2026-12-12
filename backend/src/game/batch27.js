// Augment batch 27 (Gemini spec 14): installed onto EnemyArena beside batch26.js.
const rules=require('../../../frontend/src/gameRules');
const {hazardTouches}=require('../../../frontend/src/hazardGeometry');
const V=rules.AUGMENT_VALS;
const {modifiers}=rules;
const QWER=new Set(rules.SKILLS.map(s=>s.id));
const SPELL_IDS=new Set(rules.SPELLS.map(s=>s.id));
const SERVER_SPELLS=new Set(['heal','ignite','exhaust']);
const def=id=>rules.SKILLS.concat(rules.SPELLS).find(s=>s.id===id);
const near=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const H=p=>p.hpmax||100;
const PAIN_QUEUE_MAX=40;

function put(A,owner,skill,x,y,now,base,extra){
  const z=Object.assign({id:`z-${++A.sequence}`,owner,skill,shape:'circle',x,y,born:now,armAt:now,nextAt:now,every:0,ticksLeft:1,until:now+300,power:0,base,hitIds:new Set(),aug:true},extra);
  A.zones.push(z);
  if (A.zones.length>400) A.zones.splice(0,A.zones.length-400);
  return z;
}

const methods={
  // 돌진 여세: a damage buff that starts when the dash ends.
  batch27Bonus(sk,mod,skill,recast,copy,source,now){
    if (!mod.own.dashCancel||skill!=='blink'||recast||copy||source) return 0;
    const v=V.dashCancel,end=now+def('blink').duration;
    sk.buffs=sk.buffs.filter(b=>b.until>now&&b.tag!=='dashCancel').concat({dmg:v.damage,steal:0,from:end,until:end+v.durationMs,tag:'dashCancel'});
    return 0;
  },
  // 톱날 탑승: remember how a saw zone was built so a picked-up one can be thrown again.
  batch27Zone(z,ctx,f){
    if (z.skill!=='sawThrow'||f.tag!=='saw'||!f.flight||ctx.source||!ctx.mod||!ctx.mod.own.sawPickup) return;
    z.saw0={ticks:z.ticksLeft,life:z.until-z.born};
  },
  cooldownDecorSleep(player,id,sk,now){
    const v=V.cooldownDecor;
    if (this.random()>=v.sleepChance) return;
    const sleepUntil=now+v.sleepMs,invulnUntil=now+v.invulnMs;
    player.sleepUntil=sleepUntil;
    sk.sleepUntil=sleepUntil;
    this.invulnerableUntil.set(id,Math.max(this.invulnerableUntil.get(id)||0,invulnUntil));
    player.invulnerableUntil=Math.max(player.invulnerableUntil||0,invulnUntil);
    sk.flags.sleepUntil=sleepUntil;
    sk.flags.sleepInvulnUntil=invulnUntil;
  },
  batch27Cast(ctx,skill,spec){
    const {mod,sk,now}=ctx,own=mod.own;
    if (ctx.source||ctx.copy||ctx.echo) return;
    const add=(name,f,extra)=>this.addZone(ctx,name,f,Object.assign({aug:true},extra));
    if (own.cooldownDecor) this.cooldownDecorSleep(ctx.player,ctx.id,sk,now);
    if (skill==='sawThrow'&&own.sawSkate) {
      const v=V.sawSkate,until=now+v.durationMs;
      this.invulnerableUntil.set(ctx.id,Math.max(this.invulnerableUntil.get(ctx.id)||0,until));
      ctx.player.invulnerableUntil=Math.max(ctx.player.invulnerableUntil||0,until);
    }
    if (skill==='blink') {
      const reach=def('blink').distance*mod.momentum;
      if (own.comboThrustDash) {
        const v=V.comboThrustDash;
        add('comboThrustDash',{look:'thrust',shape:'line',at:'point',off:reach,len:Math.round(v.len*mod.reach),w:v.width,delay:def('blink').duration,last:350,power:v.power*mod.pierce,status:{stun:v.stunMs},tag:'comboThrust'},{followOwner:true});
      }
      if (own.comboIaidoDash) {
        const v=V.comboIaidoDash;
        this.dashPathAt(ctx,(c,len)=>this.addZone(c,'comboIaidoDash',{look:'iaido',shape:'line',at:'origin',len,w:v.width,power:v.power,status:{stun:v.stunMs},tag:'comboIaido'},{aug:true}));
      }
    }
    if (skill==='boomerang'&&own.comboThrustBoomerang&&!ctx.source) {
      const v=V.comboThrustBoomerang;
      (sk.later||(sk.later=[])).push({at:now+def('boomerang').duration,run:t=>{
        const p=this.playerInfo.get(ctx.id)||ctx.player;
        if (p.hp>0) this.addZone(Object.assign({},ctx,{now:t,pos:{x:p.x,y:p.y}}),'comboThrustBoomerang',{look:'thrust',shape:'line',at:'self',len:v.len,w:v.width,last:350,power:v.power,tag:'comboBoomBlade'},{aug:true});
      }});
    }
    if (skill==='crossScar'&&own.comboCrossNeedle&&!own.crossNeedleBurst) {
      const v=V.comboCrossNeedle,centers=ctx._crossCenters||[ctx._nearestPoint||{x:ctx.pos.x+ctx.dx*160,y:ctx.pos.y+ctx.dy*160}],base=Math.atan2(ctx.dy,ctx.dx);
      const {windupMs,strokeMs}=spec.scarSwing,delay=windupMs+1.5*strokeMs;
      for (const pt of centers) for (let i=0;i<v.count;i++) add('comboCrossNeedle',{look:'needleRain',shape:'line',at:'self',len:v.len,w:v.width,power:v.power,tag:'crossNeedle',delay},{x:pt.x,y:pt.y,angle:base+i*Math.PI*2/v.count});
    }
    if (skill==='blink'&&own.comboBlinkSlam) {
      // A real slam where the charge actually stopped, so every slam augment and the aftershocks apply.
      const id=ctx.id;
      (sk.later||(sk.later=[])).push({at:now+def('blink').duration,run:t=>{
        const p=this.playerInfo.get(id);
        if (!p||!(p.hp>0)) return;
        const state=this.combatState(id,p.lv||1),m=modifiers(p.augments),s=this.sk(state);
        this.burst(p,state,m,this.skillBase(p,m,s,t),{kind:'slam',x:p.x,y:p.y},t,{scale:V.comboBlinkSlam.power/def('slam').power});
        if (m.aftershock) for (const delay of [V.aftershock.firstMs,V.aftershock.secondMs]) {
          s.later.push({at:t+delay,run:t2=>{
            const q=this.playerInfo.get(id);
            if (q&&q.hp>0) this.burst(q,state,modifiers(q.augments),this.skillBase(q,modifiers(q.augments),s,t2),{kind:'aftershock',x:p.x,y:p.y},t2);
          }});
        }
      }});
    }
    if (own.skillEchoMark&&QWER.has(skill)) this.batch27Echo(ctx,skill);
    if (own.bloodSpellCast&&SPELL_IDS.has(skill)&&!SERVER_SPELLS.has(skill)) this.batch27Spell(ctx,skill,false);
  },
  // 스킬 궤적 저장: the cast's attack zones go off again at the cast spot after a delay.
  batch27Echo(ctx,skill){
    const {sk,now,id}=ctx,v=V.skillEchoMark;
    sk.echoMarks=(sk.echoMarks||[]).filter(t=>t>now);
    if (sk.echoMarks.length>=v.max) return;
    const attack=ctx.echoZones||[];
    const mod=ctx.mod,meta={copy:true,follow:false,aug:true};
    if (attack.length) {
      const snaps=attack.map(z=>Object.assign({},z));
      (sk.later||(sk.later=[])).push({at:now+v.delayMs,run:t=>{
        const dt=t-now;
        const crossCast=skill==='crossScar'?{hits:new Map()}:undefined;
        const originalCap=snaps.find(z=>z.cap)?.cap;
        const cap=originalCap?{max:originalCap.max,counts:new Map()}:undefined;
        for (const z of snaps) this.zones.push(Object.assign({},z,{id:`z-${++this.sequence}`,born:t,armAt:z.armAt+dt,nextAt:z.nextAt+dt,until:z.until+dt,power:z.power*v.power,hitIds:new Set(),
          crossCast:z.crossCast?crossCast:undefined,cap:z.cap?cap:undefined,copy:true,follow:false,followOwner:false,flight:z.flight?Object.assign({},z.flight,{traveled:0}):null,landed:false,stored:0}));
        if (this.zones.length>400) this.zones.splice(0,this.zones.length-400);
      }});
    } else {
      const d=def(skill),delay=v.delayMs;
      let f=null;
      if (skill==='reverse') f={look:'echoReverse',shape:'circle',at:'self',r:170,delay,last:300,power:v.power*d.damageScale};
      else if (skill==='thrust') f={look:'echoThrust',shape:'line',at:'self',len:Math.round(255*mod.reach),w:rules.PLAYER_BASE.swWidth,delay,power:v.power*d.damageScale*mod.pierce};
      else if (skill==='blink') f={look:'echoDash',shape:'cone',at:'self',len:Math.round(220*mod.length),spread:140*Math.PI/180,delay,power:v.power*d.damageScale*mod.momentumDamage};
      else if (skill==='boomerang') f={look:'echoBoomerang',shape:'line',at:'self',len:Math.min(650,Math.round(d.distance*mod.longThrow)),w:Math.round(45*mod.throwSize*mod.length),delay,power:v.power*d.damageScale};
      else if (skill==='slam') f={look:'outline',shape:'circle',at:'self',r:d.radius,delay,power:v.power*d.power};
      if (!f) return;
      this.addZone(ctx,skill,f,meta);
    }
    sk.echoMarks.push(now+v.delayMs);
    put(this,id,'skillEchoMark',ctx.pos.x,ctx.pos.y,now,0,{look:'echoMark',r:36,until:now+v.delayMs,ticksLeft:0,tag:'echoMark',fx:true});
  },
  // 선혈의 시전: a spell spends health to come back at once (once per spell per cooldownMs).
  batch27Spell(ctx,spellId,server){
    const {player,sk,now,mod}=ctx;
    if (!mod.own.bloodSpellCast||!SPELL_IDS.has(spellId)) return;
    const v=V.bloodSpellCast,at=sk.bloodSpellAt||(sk.bloodSpellAt={});
    if (now<(at[spellId]||0)) return;
    const hp=player.hp||0,cost=Math.min(Math.floor(hp*v.hpCost),hp-1-(sk.hpCost||0));
    if (cost<=0) return;
    at[spellId]=now+v.cooldownMs;
    sk.hpCost=(sk.hpCost||0)+cost;
    if (server) {sk.spellRefund=1;sk.refunds.push({id:spellId,pct:1});}
    else this.freeCast(ctx,spellId);
  },
  batch27Tick(now){
    for (const z of this.zones) {
      if (z.skill!=='sawThrow'||z.tag!=='saw'||z.copy||z.source) continue;
      const owner=this.playerInfo.get(z.owner);
      if (!owner||!(owner.hp>0)) continue;
      const own=modifiers(owner.augments).own;
      if (z.flight&&!z.landed) {
        if (own.comboSawWall&&!z.wallBounced) this.batch27SawWall(z,now);
      } else if (z.landed&&own.sawPickup&&!z.rethrown&&now<z.until&&near(z,owner)<=V.sawPickup.pickupRadius+(owner.r||25)) {
        this.batch27SawPickup(z,owner,now);
      }
    }
  },
  // 톱날 벽 반사: a flying saw bounces off its owner's sword wall once, bigger and stronger.
  batch27SawWall(z,now){
    const v=V.comboSawWall;
    for (const w of this.walls) {
      if (w.owner!==z.owner||w.launched||now>=w.until) continue;
      if (!hazardTouches({kind:'line',x:w.x,y:w.y,angle:w.angle,length:w.len,width:w.w},z.x,z.y,z.r||30,0)) continue;
      const dot=z.dirX*w.nx+z.dirY*w.ny;
      z.dirX-=2*dot*w.nx;z.dirY-=2*dot*w.ny;
      z.wallBounced=true;
      z.r=Math.round(z.r*v.sizeScale);
      z.power*=1+v.damage;
      return;
    }
  },
  // 톱날 탑승: the owner scoops up a resting saw and throws it again along the move direction.
  batch27SawPickup(z,owner,now){
    const v=V.sawPickup,st=this.attackState.get(z.owner),sk=st&&st.sk,h=(sk&&sk.heading)||{x:z.dirX,y:z.dirY};
    const len=Math.hypot(h.x,h.y)||1;
    Object.assign(z,{x:owner.x,y:owner.y,dirX:h.x/len,dirY:h.y/len,flight:Object.assign({},z.flight,{traveled:0}),landed:false,rethrown:true,
      power:z.power*(1+v.damage),hitIds:new Set(),armAt:now,nextAt:now,ticksLeft:z.saw0?z.saw0.ticks:z.ticksLeft,until:now+(z.saw0?z.saw0.life:3000),skipIds:null,bounced:0});
  },
  // 인형 포탑 전환: a broken decoy leaves a short-lived sword turret.
  batch27DecoyTurret(d,owner,mod,now){
    const v=V.comboDecoyTurret,id=d.owner,st=this.attackState.get(id),sk=st&&st.sk;
    if (!sk) return;
    put(this,id,'comboDecoyTurret',d.x,d.y,now,this.skillBase(owner,mod,sk,now),{look:'sentryTurret',r:v.radius,every:v.everyMs,ticksLeft:Math.max(1,Math.floor(v.durationMs/v.everyMs)),until:now+v.durationMs+250,power:v.power,tag:'sentry'});
  },
  batch27Taken(sk,mod){
    if (mod.own.hitAccel) sk.flags.hitAccel=V.hitAccel.durationMs;
  },
  // 고통 지연: part of a hit is set aside and lands later; returns what lands now.
  batch27Incoming(sk,mod,amount,now){
    if (!mod.own.delayedPain||!(amount>0)) return amount;
    const v=V.delayedPain,part=Math.round(amount*v.share);
    if (part<=0) return amount;
    const queue=sk.painQueue||(sk.painQueue=[]);
    if (queue.length>=PAIN_QUEUE_MAX) queue[queue.length-1].amount+=part;
    else queue.push({at:now+v.delayMs,amount:part});
    return amount-part;
  },
  batch27Release(players,out,now){
    for (const p of players) {
      const st=this.attackState.get(String(p._id)),q=st&&st.sk&&st.sk.painQueue;
      if (!q||!q.length) continue;
      st.sk.painQueue=q.filter(part=>{
        if (now<part.at) return true;
        out.push({id:String(p._id),amount:part.amount,source:'delayedPain',spread:true});
        return false;
      });
    }
  },
  // 불사조의 깃털: a deadly hit costs one random augment and brings the knight back. True when it fired.
  batch27Phoenix(p,id,sk,h,now){
    const v=V.phoenixFeather,used=this.phoenixUsed||(this.phoenixUsed=new Map());
    if ((used.get(id)||0)>=v.uses) return false;
    const counts={};
    for (const a of p.augments||[]) counts[a]=(counts[a]||0)+1;
    for (const a of p.lostAugments||[]) counts[a]=(counts[a]||0)-1;
    const pool=[];
    for (const a of Object.keys(counts)) if (a!=='phoenixFeather') for (let i=0;i<counts[a];i++) pool.push(a);
    if (!pool.length) return false;
    used.set(id,(used.get(id)||0)+1);
    p.lostAugments=(p.lostAugments||[]).concat(pool[Math.floor(this.random()*pool.length)]);
    this.batch19Sync(p,now);
    sk.saveLock=now+10000;
    this.invulnerableUntil.set(id,Math.max(this.invulnerableUntil.get(id)||0,now+v.invulnerableMs));
    this.addRenderZone('phoenixFeather','phoenixRebirth',p,now,720,{owner:id,look:'phoenixRebirth',follow:true,r:(p.r||25)*1.8});
    this.reward(id).hits.push({id:`phoenix-${++this.sequence}`,x:p.x,y:p.y,damage:0,deflect:true});
    return true;
  },
  batch27Kill(e,credit,killer,mod,sk,now,flags){
    const own=mod.own;
    if (own.markChainLeap&&now-(sk.eyeDashAt??-Infinity)<=V.markChainLeap.windowMs&&this.icd(sk,'markChainLeap',V.markChainLeap.icdMs,now)) this.freeCast({sk,player:killer},'markShot');
    if (own.smiteStep&&flags.smite&&sk.smiteStepAt!==now) {sk.smiteStepAt=now;sk.flags.smiteStep=1;}
    if (own.bloodCraver) {
      sk.lastKillAt=now;
      if (sk.cravedLoss>0) {
        sk.pendingHeal=(sk.pendingHeal||0)+Math.round(sk.cravedLoss*V.bloodCraver.returnScale*mod.healScale);
        sk.cravedLoss=0;
      }
    }
    if (own.delayedPain&&sk.painQueue&&sk.painQueue.length) sk.painQueue=[];
  },
  batch27Periodic(p,id,sk,mod,now,{ctxFor,every}){
    const own=mod.own;
    if (own.bloodCraver) {
      const v=V.bloodCraver;
      if (sk.lastKillAt===undefined) sk.lastKillAt=now;
      if (now-sk.lastKillAt>=v.idleMs&&now>=(sk.icd.bloodCraver||0)) {
        sk.icd.bloodCraver=now+v.intervalMs;
        const spend=Math.max(0,Math.min(Math.round(H(p)*v.drain),Math.round(H(p)*v.maxDrain)-(sk.cravedLoss||0),(p.hp||0)-1-(sk.hpCost||0)));
        if (spend>0) {sk.hpCost=(sk.hpCost||0)+spend;sk.cravedLoss=(sk.cravedLoss||0)+spend;}
      }
    }
    if (own.shieldDump&&now>=(sk.icd.shieldDump||0)) {
      const v=V.shieldDump;
      sk.icd.shieldDump=now+every(v.intervalMs);
      this.giveShield(ctxFor(),Math.round(H(p)/v.hpScale*v.shieldShare),v.shieldMs,'shieldDump');
    }
  },
};
function install(Arena){
  Object.assign(Arena.prototype,methods);
}
module.exports={install};
