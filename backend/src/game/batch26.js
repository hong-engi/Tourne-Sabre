// Augment batch 26 (Gemini spec 13): installed onto EnemyArena beside batch25.js.
const rules=require('../../../frontend/src/gameRules');
const {hazardTouches}=require('../../../frontend/src/hazardGeometry');
const cooldownSync=require('./cooldownSync');
const V=rules.AUGMENT_VALS;
const {modifiers}=rules;
const SERVER_KEYS=['pinKnock','pinGroups','riposteMarkUntil','riposteMarkBy'];
const SKILL_IDS=new Set(rules.SKILLS.map(s=>s.id));
const SWORD_LEN=rules.PLAYER_BASE.swLength;
const near=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const foe=e=>e.hp>0&&!e.part&&!e.parentId;
const H=p=>p.hpmax||100;

function put(A,owner,skill,x,y,now,base,extra){
  const z=Object.assign({id:`z-${++A.sequence}`,owner,skill,shape:'circle',x,y,born:now,armAt:now,nextAt:now,every:0,ticksLeft:1,until:now+300,power:0,base,hitIds:new Set(),aug:true},extra);
  A.zones.push(z);
  if (A.zones.length>400) A.zones.splice(0,A.zones.length-400);
  return z;
}

const methods={
  // 톱날 둥지: every Nth saw throw becomes one big, heavy, long-staying saw.
  batch26Fx(ctx,skill,fx){
    const {mod,sk}=ctx;
    if (skill!=='sawThrow'||!mod.own.sawNest||ctx.source||ctx.copy) return fx;
    const v=V.sawNest;
    sk.sawNest=(sk.sawNest||0)+1;
    if (sk.sawNest%v.casts!==0) return fx;
    return fx.map(f=>{
      if (f.tag!=='saw') return f;
      const every=f.every||v.durationMs;
      if (f.flight) {
        return Object.assign({},f,{r:Math.round(f.r*v.sizeScale),power:f.power*v.powerScale,ticks:Math.max(1,Math.round(v.durationMs/every)+1),flight:Object.assign({},f.flight,{landMs:v.durationMs})});
      }
      const nextLast=(f.last||0)+Math.round(v.durationMs*.5);
      const nextTicks=(f.every&&f.ticks)?Math.max(f.ticks,Math.round(nextLast/f.every)):f.ticks;
      return Object.assign({},f,{r:Math.round(f.r*v.sizeScale),power:f.power*v.powerScale,last:nextLast,...(nextTicks!==undefined?{ticks:nextTicks}:{})});
    });
  },
  batch26Cast(ctx,skill,spec){
    const {mod,sk,now}=ctx,own=mod.own;
    if (ctx.source||ctx.copy) return;
    if (skill==='parryStance') {
      sk.parrySaved=0;sk.parryBlocks=0;
      if (own.parryShotReflect) sk.shots.push({r:V.parryShotReflect.radius,until:now+((spec&&spec.duration)||0),left:99,skill,reflect:true});
    }
    if (own.satelliteThrow&&SKILL_IDS.has(skill)) this.batch26Satellite(ctx);
  },
  // 받아치기 has no key: while it is off cooldown, the first hit taken sets it off.
  batch26AutoParry(p,id,state,sk,mod,now,ev){
    if (p.hp<=0||p.choosingAugment||!(p.loadout||[]).includes('parryStance')) return false;
    if ((sk.parry&&now<sk.parry.until)||sk.guards.some(g=>g.skill==='parryStance'&&now<g.until)) return false;
    if (!this.noCooldown&&now<(sk.parryReadyAt||0)) return false;
    const a=Number.isFinite(p.sw_angle)?p.sw_angle:0;
    sk.parryTrigger=ev||null;
    this.castSkill(p,state,mod,{id:'parryStance',kind:'cast',auto:true,x:p.x,y:p.y,ox:p.x,oy:p.y,dx:-Math.sin(a),dy:-Math.cos(a)},now);
    sk.parryTrigger=null;
    if (sk.parryCast!==now) return false;
    const dur=cooldownSync.skillDurationMs(p,mod,'parryStance',rules,V);
    const cd=cooldownSync.skillCooldownMs(p,mod,'parryStance',rules,V,sk,now);
    sk.parryReadyAt=now+dur+cd;
    sk.parryAutoAt=now;
    return true;
  },
  // The server owns 받아치기's timeline, so cooldown refunds sent to the client also move it here.
  batch26ParrySync(sk,now){
    if (!(sk.parryReadyAt>now)&&!sk.parryAutoAt&&!sk.parryExtend) return;
    if (sk.flags.resetAll) sk.parryReadyAt=0;
    for (const r of sk.refunds) {
      if (r.id!=='parryStance'&&!r.allSkills) continue;
      const left=Math.max(0,(sk.parryReadyAt||0)-now);
      sk.parryReadyAt=now+Math.max(0,left-(r.ms||left*(r.pct||0)));
    }
    if (sk.parryAutoAt) {
      sk.flags.parryAuto={ms:Math.max(0,Math.round((sk.parryReadyAt||0)-now)),age:Math.max(0,now-sk.parryAutoAt)};
      sk.parryAutoAt=0;
    }
    if (sk.parryExtend) {
      sk.flags.parryExtend=sk.parryExtend;
      sk.parryExtend=0;
    }
  },
  // 절대 패링: the first boss or elite attack blocked during 받아치기 is cut short; its owner is hurt and stunned.
  batch26Absolute(player,id,sk,pr,sourceId,now){
    const v=V.parryAbsolute,src=sourceId&&this.byId(sourceId);
    const t=!pr.absolute&&src&&foe(src)&&(src.tier==='boss'||src.tier==='elite')?src:null;
    if (!t) return;
    pr.absolute=true;
    this.cancelHazards(t.id,()=>true);
    this.cancelDash(t,now);
    const ms=t.tier==='boss'?v.bossStunMs:v.stunMs;
    t.phase='recover';t.phaseUntil=now+ms;t.stunUntil=Math.max(t.stunUntil||0,now+ms);
    this.damageEnemy(t,Math.max(1,Math.round(pr.base*v.power)),id,{flags:{skill:'parryStance',aug:'parryAbsolute',fromX:player.x,fromY:player.y}},now);
    sk.refunds.push({id:'parryStance',pct:v.refund});
    this.reward(id).hits.push({id:`parry-${++this.sequence}`,x:t.x,y:t.y,damage:0,deflect:true});
  },
  // 위성 투창: a cast throws the satellite sword at the nearest enemy; the client hides one blade meanwhile.
  batch26Satellite(ctx){
    const {player,sk,now}=ctx,v=V.satelliteThrow;
    if (now<(sk.icd.satelliteThrow||0)) return;
    const t=this.enemies.filter(e=>!(e.spawnUntil>now)&&!(e.invulnUntil>now)&&foe(e)&&near(e,player)<v.range+(e.r||0)).sort((a,b)=>near(a,player)-near(b,player))[0];
    if (!t) return;
    sk.icd.satelliteThrow=now+v.intervalMs;
    const d=near(t,player)||1,travel=Math.min(v.range,d);
    const c=Object.assign({},ctx,{dx:(t.x-player.x)/d,dy:(t.y-player.y)/d});
    this.addZone(c,'satelliteThrow',{look:'satelliteThrow',shape:'circle',at:'self',r:v.radius,flight:{range:travel,speed:v.speed},power:v.power,once:true,tag:'satThrow'},{aug:true,landMs:v.durationMs});
    sk.flags.satThrow=Math.round(v.durationMs+travel/v.speed*2000);
  },
  // Runs once 받아치기 is really over, following any extension granted meanwhile.
  atParryEnd(sk,now,run){
    const end=()=>Math.max(sk.parry?sk.parry.until:0,...sk.guards.filter(g=>g.skill==='parryStance').map(g=>g.until));
    const step=t=>{const e=end();if (e>t) sk.later.push({at:e,run:step});else run(t);};
    (sk.later||(sk.later=[])).push({at:Math.max(now,end()),run:step});
  },
  // Counter hit during 받아치기: 쌓이는 분노 and 반격 검무 react, 절대 패링 checks the attacker.
  batch26Parry(p,id,sk,mod,pr,now,ev){
    const own=mod.own;
    sk.parryBlocks=(sk.parryBlocks||0)+1;
    if (own.comboReverseParry) this.batch35ParryReverse(sk,now);
    if (own.parryRage) {
      const v=V.parryRage,hit=this.enemies.filter(e=>foe(e)&&near(e,p)<pr.r+e.r).length;
      if (hit>0) {
        const gain=Math.max(1,this.stackStep(sk,'parryRage',hit,mod)),cap=this.stackCap(v.maxStacks,mod);
        sk.parryRage=Math.min(cap,(now<(sk.parryRageUntil||0)?sk.parryRage||0:0)+gain);
        sk.parryRageUntil=now+v.durationMs;
      }
    }
    if (own.parryDance) {
      sk.flags.parryDance=V.parryDance.durationMs;
      // The invulnerability waits for the stance to end so it never swallows blocks the other parry augments feed on.
      if (!pr.danceQueued) {
        pr.danceQueued=true;
        this.atParryEnd(sk,now,t=>{
          const until=t+V.parryDance.durationMs,me=this.playerInfo.get(id)||p;
          this.invulnerableUntil.set(id,Math.max(this.invulnerableUntil.get(id)||0,until));
          me.invulnerableUntil=Math.max(me.invulnerableUntil||0,until);
        });
      }
    }
    if (own.parryAbsolute&&ev) this.batch26Absolute(p,id,sk,pr,ev.sourceId,now);
    return 1;
  },
  // 되갚음: damage the guard cut is stored until the stance ends.
  batch26Saved(sk,own,amount,now){
    if (!own.parryPayback||!(amount>0)) return;
    for (const g of sk.guards) if (g.skill==='parryStance'&&now<g.until) sk.parrySaved=(sk.parrySaved||0)+amount*g.dr;
  },
  // 투사체 반사: a shot touching the stance flies back at its shooter.
  batch26Reflect(s,id,p,sk,mod,now){
    const v=V.parryShotReflect;
    const src=this.byId(s.sourceId)||this.enemies.filter(e=>foe(e)&&!(e.spawnUntil>now)&&!(e.invulnUntil>now)).sort((a,b)=>near(a,s)-near(b,s))[0];
    const dx=src?src.x-s.x:-(s.vx||0),dy=src?src.y-s.y:-(s.vy||0),d=Math.hypot(dx,dy)||1;
    if (mod.own.parryAbsolute&&sk.parry&&now<sk.parry.until) this.batch26Absolute(p,id,sk,sk.parry,s.sourceId,now);
    this.reflectShot(s,id,now,mod,{vx:dx/d*v.speed,vy:dy/d*v.speed,damage:Math.round(this.skillBase(p,mod,sk,now)*v.power),until:now+v.flightMs,hitIds:[],crit:!!mod.own.deadlyReflect});
    this.reward(id).hits.push({id:s.id,x:s.x,y:s.y,damage:0,deflect:true});
  },
  // 노려 둔 반격: the enemy that triggered 반격 gets a mark.
  batch26Mark(p,id,ev,now){
    const type=String(ev.source||'').split(':')[0];
    const pool=this.enemies.filter(e=>foe(e)&&e.type===type);
    const src=this.byId(ev.sourceId)||(pool.length?pool:this.enemies.filter(e=>foe(e)&&!(e.spawnUntil>now)&&!(e.invulnUntil>now))).sort((a,b)=>near(a,p)-near(b,p))[0];
    if (!src) return;
    src.riposteMarkUntil=now+V.markedRiposte.windowMs;src.riposteMarkBy=id;
  },
  batch26Kill(e,credit,now){
    if (e.riposteMarkBy!==credit||!(e.riposteMarkUntil>now)) return;
    const st=this.attackState.get(credit);
    if (st) st.riposteAt=0;
  },
  // 벼랑 끝 포효: crossing 60%, 30% or 15% health roars the crowd away.
  batch26Roar(p,id,sk,mod,amount,now){
    if (!mod.own.brinkRoar||!(amount>0)) return;
    const v=V.brinkRoar,h=H(p),hp=p.hp||0,cd=sk.roarAt||(sk.roarAt=[0,0,0]);
    let roared=false;
    [V.berserk.hp1,V.berserk.hp2,V.berserk.hp3].forEach((t,i)=>{
      if (hp>=h*t&&hp-amount<h*t&&now>=cd[i]) {cd[i]=now+v.cooldownMs;roared=true;}
    });
    if (!roared) return;
    sk.roarUntil=now+v.durationMs;
    put(this,id,'brinkRoar',p.x,p.y,now,0,{look:'brinkRoar',r:v.radius,push:v.push,pushOut:true,tag:'roar',fx:true});
  },
  batch26Periodic(p,id,sk,mod,now){
    const own=mod.own;
    if (own.rootedTop&&p.skillState&&p.skillState.rootedTop===true&&Number.isFinite(p.sw_angle)&&now>=(sk.icd.rootedTop||0)) {
      const v=V.rootedTop,reach=(p.r||25)+(p.sw_r||0)+(p.sw_h||0)/2;
      sk.icd.rootedTop=now+v.everyMs;
      const tx=p.x-Math.sin(p.sw_angle)*reach,ty=p.y-Math.cos(p.sw_angle)*reach,r=Math.round(SWORD_LEN*mod.length*v.rangeScale),until=now+v.everyMs+250;
      let z=sk.rootedTopZone;
      if (z&&this.zones.includes(z)&&now<z.until) {z.x=tx;z.y=ty;z.r=r;z.until=until;z.ticksLeft=1;z.nextAt=now;z.hitIds=new Set();}
      else sk.rootedTopZone=put(this,id,'gravityFlip',tx,ty,now,0,{look:'gravityPull',r,pull:v.pull,tag:'pull',until});
    }
    if (own.parryPayback&&sk.parrySaved>0&&!sk.guards.some(g=>g.skill==='parryStance'&&now<g.until)) {
      const v=V.parryPayback,base=this.skillBase(p,mod,sk,now),saved=sk.parrySaved;
      sk.parrySaved=0;
      if (base>0) this.boom(id,'parryStance',{x:p.x,y:p.y},v.radius,Math.min(v.cap*(mod.stackCapMult||1),saved*(1+(mod.stackRate||0))*v.share/base),now,{look:'parryWave',tag:'parryPayback'});
    }
  },
  // 철벽 자세: no contact knockback while the stance is up.
  batch26Pin(corrections,now){
    for (const c of corrections) {
      const st=this.attackState.get(String(c.id)),p=this.playerInfo.get(String(c.id));
      if (!st||!st.sk||!p||!modifiers(p.augments).own.ironStance) continue;
      if (st.sk.guards.some(g=>g.skill==='parryStance'&&now<g.until)) {c.dvx=0;c.dvy=0;}
    }
  },
  // 벽면 충격: a wall-shoved enemy that meets the map edge or another wall takes damage and a stun.
  batch26Tick(now){
    const edge=rules.worldLimit(this.mode),v=V.wallPinStun;
    for (const e of this.enemies) {
      const pk=e.pinKnock;
      if (!pk) continue;
      if (now>=pk.until||!(e.hp>0)) {e.pinKnock=null;continue;}
      if (Math.hypot(e.pushVx||0,e.pushVy||0)<v.minSpeed) continue;
      const hitEdge=Math.abs(e.x)>=edge-(e.r||0)-1||Math.abs(e.y)>=edge-(e.r||0)-1;
      const hitWall=this.walls.some(w=>w.group!==pk.group&&!w.launched&&now<w.until&&hazardTouches({kind:'line',x:w.x,y:w.y,angle:w.angle,length:w.len,width:w.w},e.x,e.y,e.r||20,0));
      if (!hitEdge&&!hitWall) continue;
      e.pinKnock=null;
      (e.pinGroups||(e.pinGroups=new Set())).add(pk.group);
      this.damageEnemy(e,Math.max(1,Math.round(pk.base*v.power)),pk.by,{flags:{aug:'wallPinStun',fromX:e.x,fromY:e.y}},now);
      if (e.hp>0) this.applyStatus(e,{stun:v.stunMs},now,pk.by,pk.base);
    }
  },
};
function install(Arena,serverOnly){
  Object.assign(Arena.prototype,methods);
  for (const k of SERVER_KEYS) serverOnly.add(k);
}
module.exports={install};
