// Augment batch 29 (Gemini spec 16): installed onto EnemyArena beside batch28.js.
const rules=require('../../../frontend/src/gameRules');
const V=rules.AUGMENT_VALS;
const {modifiers}=rules;
const QWER=new Set(rules.SKILLS.map(s=>s.id));
const near=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const H=p=>p.hpmax||100;
const SERVER_KEYS=['finaleUsed','vortexUntil','vortexBy','dizzyUntil','dizzyBy'];
const regular=e=>!e.tier&&!e.part&&!e.parentId&&!e.fixed&&e.type!=='segment';


const methods={
  batch30Bonus(sk,mod,skill,recast,copy,source,now){
    if (!mod.own.skillChainBurst||recast||copy||source||!QWER.has(skill)) return 0;
    return this.rotationStep(sk,'skillChainBurst',skill,V.skillChainBurst.skills)?V.skillChainBurst.damage-1:0;
  },
  batch30Cast(ctx,skill){
    const {mod,sk,now,id,player}=ctx,own=mod.own;
    if (ctx.source||ctx.copy||ctx.echo) return;
    if (own.reverseChainReset&&QWER.has(skill)&&this.rotationStep(sk,'reverseChainReset',skill,V.reverseChainReset.skills)) {
      this.freeCast(ctx,skill);
    }
    if (skill==='reverse'&&own.reverseRewind) {
      const v=V.reverseRewind,back=this.trailPoint(id,now-v.rewindMs);
      if (!back) return;
      const dx=back.x-player.x,dy=back.y-player.y,d=Math.hypot(dx,dy);
      if (d<20) return;
      const c=Object.assign({},ctx,{dx:dx/d,dy:dy/d,pos:{x:player.x,y:player.y}});
      this.addZone(c,'reverseRewind',{look:'rewindSlash',shape:'line',at:'self',len:Math.round(d),w:v.width,power:v.power,tag:'rewind'},{aug:true});
      this.playerCorrections.push({id,dx,dy,dvx:0,dvy:0});
    }
  },
  batch30Spirit(p,id,sk,now){
    const v=V.guardianSpirit;
    if (now<(sk.saveLock||0)||!this.icd(sk,'guardianSpirit',v.intervalMs,now)) return false;
    sk.saveLock=now+10000;
    const until=now+v.invulnMs;
    this.invulnerableUntil.set(id,Math.max(this.invulnerableUntil.get(id)||0,until));
    p.invulnerableUntil=Math.max(p.invulnerableUntil||0,until);
    this.addRenderZone('guardianSpirit','guardianSpiritSave',p,now,800,{owner:id,look:'guardianSpiritSave',follow:true,r:(p.r||25)*1.5});
    this.reward(id).hits.push({id:`spirit-${++this.sequence}`,x:p.x,y:p.y,damage:0,deflect:true});
    return true;
  },
  batch30Hit(e,amount,credit,mod,now){
    if (mod&&mod.own.dizzyVortex&&e.dizzyUntil>now&&e.dizzyBy===credit) return amount*(1+V.dizzyVortex.damage);
    return amount;
  },
  // Sword-hit hooks; ctx is the strikeHooks context. Returns a damage factor.
  batch30Strike(player,sk,mod,e,ctx,now){
    const own=mod.own,id=String(player._id);
    let factor=1;
    if (!ctx.sword) return factor;
    if (own.eraOfIaido&&ctx.main&&this.icd(sk,'eraOfIaido',V.eraOfIaido.intervalMs,now)) {
      const v=V.eraOfIaido,d=near(e,player)||1;
      this.addZone(this.ctxAt(player,id,sk,mod,now,null,(e.x-player.x)/d,(e.y-player.y)/d),'eraOfIaido',{look:'eraOfIaido',shape:'line',at:'self',len:v.len,w:v.width,power:v.power,tag:'eraIaido'},{aug:true});
    }
    if (own.vortexEye&&e.vortexUntil>now&&e.vortexBy===id&&!(ctx.skill&&ctx.skill.whirl)) {factor*=1+V.vortexEye.damage;e.vortexUntil=0;}
    if (own.perfectFinale&&e.tier==='boss'&&!e.finaleUsed&&e.hp<=e.hpmax*V.perfectFinale.hpBelow) {
      e.finaleUsed=true;
      ctx.after.push(()=>{
        if (e.hp>0) this.damageEnemy(e,Math.max(1,Math.round(e.hpmax*V.perfectFinale.hpDamage)),id,{critRolled:true,flags:{aug:'perfectFinale',crit:true}},now);
      });
    }
    if (own.oneStrikeKill&&ctx.main&&now>=(sk.icd.oneStrikeKill||0)) {
      const v=V.oneStrikeKill;
      sk.icd.oneStrikeKill=now+v.intervalMs;
      if (e.tier||e.part||e.parentId) ctx.extra+=v.bossPower;
      else ctx.after.push(()=>{
        if (e.hp>0) this.damageEnemy(e,e.hp,id,{critRolled:true,flags:{aug:'oneStrikeKill'}},now);
      });
    }
    return factor;
  },
  // Reverse-slash hit effects.
  batch30Whirl(e,player,id,mod,state,skill,now){
    const own=mod.own,sk=this.sk(state);
    if (own.dizzyVortex&&regular(e)) {
      const until=now+Math.round(V.dizzyVortex.durationMs*this.domScale(id,mod));
      e.confuseUntil=Math.max(e.confuseUntil||0,until);this.markDom(e,id,until,mod);e.confuseAngle=this.random()*Math.PI*2;
      e.dizzyUntil=until;e.dizzyBy=id;
      this.cancelDash(e,now);
    }
    if (own.vortexEye) {e.vortexUntil=now+V.vortexEye.windowMs;e.vortexBy=id;}
    if (own.breakFlow&&!e.part) {
      this.cancelHazards(e.id,h=>!h.marker&&h.armAt>now);
      this.cancelDash(e,now);
    }
    if (own.reverseHarvest) {
      const v=V.reverseHarvest;
      let r=sk.harvest29;
      if (!r||r.token!==skill.reverseToken) r=sk.harvest29={token:skill.reverseToken,seen:new Set()};
      if (!r.seen.has(e.id)) {
        r.seen.add(e.id);
        this.giveShield({sk,player,now},Math.min(v.max,r.seen.size*v.shield)*H(player),v.shieldMs);
      }
    }
    if (own.reverseMomentum) {
      const v=V.reverseMomentum;
      let rm=sk.revMom;
      if (!rm||rm.token!==skill.reverseToken) rm=sk.revMom={token:skill.reverseToken,seen:new Set(),refunded:0};
      if (!rm.seen.has(e.id)&&rm.refunded<v.maxRefund) {
        rm.seen.add(e.id);
        const pct=Math.min(v.perHitRefund,v.maxRefund-rm.refunded);
        if (pct>0) {rm.refunded+=pct;sk.refunds.push({id:'reverse',pct});}
      }
    }
  },
  batch30Reflect(s,id,base,now,mod){
    const v=V.headwindReflect;
    this.reward(id).hits.push({id:s.id,x:s.x,y:s.y,damage:0,deflect:true});
    this.reflectShot(s,id,now,mod,{vx:-s.vx*v.speed,vy:-s.vy*v.speed,damage:Math.max(1,Math.round(base*v.power)),until:now+v.flightMs,hitIds:[],crit:!!mod?.own.deadlyReflect,returnAt:0,land:null,homing:0,pierce:false,swattable:false});
  },
  batch30Cross(id,player,state,mod,at,now){
    const v=V.eraOfCross,sk=this.sk(state);
    if (!this.icd(sk,'eraOfCross',v.intervalMs,now)) return;
    const c=this.ctxAt(player,id,sk,mod,now,{x:at.x,y:at.y});
    for (const a of [-1,1]) this.addZone(c,'eraOfCross',{look:'eraOfCross',shape:'line',at:'self',centered:true,len:v.len,w:v.width,angle:a*Math.PI/4,power:v.power,tag:'cross'},{aug:true});
  },
  batch30Attack(player,id,mod,state,blades,now){
    if (!mod.own.eyeOfTyphoon) return;
    const sk=this.sk(state),main=blades.get('main'),q=main&&main[main.length-1],token=q&&q.skillState&&q.skillState.typhoonToken;
    if (!Number.isSafeInteger(token)) return;
    if (sk.typhoonSeen===undefined) {sk.typhoonSeen=token;return;}
    if (token<=sk.typhoonSeen) return;
    sk.typhoonSeen=token;
    const v=V.eyeOfTyphoon;
    if (!this.icd(sk,'eyeOfTyphoon',v.intervalMs,now)) return;
    this.addZone(this.ctxAt(player,id,sk,mod,now),'eyeOfTyphoon',{look:'eyeOfTyphoon',shape:'circle',at:'self',r:v.radius,every:v.everyMs,ticks:Math.max(1,Math.round(v.durationMs/v.everyMs)),last:v.durationMs,power:v.power,pull:v.pull,tag:'tornado'},{aug:true});
  },
  batch30Tick(players,now,dt){
    const byId=new Map(players.map(p=>[String(p._id),p]));
    const sv=V.eraOfSaw;
    for (const z of this.zones) {
      if (z.tag!=='orbitSaw') continue;
      const o=byId.get(z.owner);
      if (!o||!(o.hp>0)) {z.until=now;continue;}
      const a=z.phase+(now-z.born)/sv.turnMs*Math.PI*2;
      z.x=o.x+Math.cos(a)*sv.orbit;z.y=o.y+Math.sin(a)*sv.orbit;
    }
    const owners=new Map();
    for (const p of players) if (p.hp>0&&modifiers(p.augments).own.magicBullet) owners.set(String(p._id),p);
    if (!owners.size) return;
    const v=V.magicBullet;
    for (const s of this.projectiles) {
      if (s.owner!=='player'||s.kind==='guardianOrb'||!(s.until>now)||!owners.has(String(s.sourceId))) continue;
      if (!s.magicBoost) {s.magicBoost=true;s.damage=Math.max(1,Math.round(s.damage*(1+v.damage)));}
      const sp=Math.hypot(s.vx,s.vy);
      if (!(sp>0)) continue;
      let t=null,best=v.range;
      for (const e of this.enemies) {
        if (!(e.hp>0)||(s.hitIds&&s.hitIds.includes(e.id))) continue;
        const d=near(e,s)-(e.r||0);
        if (d<best) {best=d;t=e;}
      }
      if (!t) continue;
      const cur=Math.atan2(s.vy,s.vx),want=Math.atan2(t.y-s.y,t.x-s.x),diff=Math.atan2(Math.sin(want-cur),Math.cos(want-cur));
      const next=cur+Math.max(-v.homing*dt,Math.min(v.homing*dt,diff));
      s.vx=Math.cos(next)*sp;s.vy=Math.sin(next)*sp;
    }
  },
  batch30Periodic(p,id,sk,mod,now,{ctxFor,timed,aimed,every,nearest}){
    const own=mod.own;
    timed('eraOfTurret',V.eraOfTurret.intervalMs,ctx=>{
      const v=V.eraOfTurret;
      this.addZone(ctx,'eraOfTurret',{look:'eraOfTurret',shape:'circle',at:'self',r:v.radius,every:v.everyMs,ticks:Math.max(1,Math.round(v.durationMs/v.everyMs)),last:v.durationMs,power:v.power,tag:'miniTurret'},{aug:true});
    });
    timed('eraOfBoomerang',V.eraOfBoomerang.intervalMs,ctx=>{
      const v=V.eraOfBoomerang,h=sk.heading||{x:0,y:-1},ms=v.range/v.speed*1000;
      ctx.dx=h.x;ctx.dy=h.y;
      this.addZone(ctx,'eraOfBoomerang',{look:'eraOfBoomerang',shape:'circle',at:'self',r:v.radius,drift:v.speed,every:v.tickMs,ticks:Math.max(1,Math.round(ms/v.tickMs)),last:ms,power:v.power,once:true,tag:'miniBoom'},{aug:true});
    });
    if (own.eraOfWall) {
      const v=V.eraOfWall;
      let w=sk.wall29;
      if (!w) sk.wall29={x:p.x,y:p.y,at:now};
      else if (now-w.at>=100) {
        const mx=p.x-w.x,my=p.y-w.y,md=Math.hypot(mx,my),speed=md/((now-w.at)/1000);
        w.x=p.x;w.y=p.y;w.at=now;
        const t=speed>=v.minSpeed&&now>=(sk.icd.eraOfWall||0)?nearest(v.range):null;
        if (t) {
          const d=near(t,p)||1,ax=(p.x-t.x)/d,ay=(p.y-t.y)/d;
          if ((mx*ax+my*ay)/md>=v.awayCos) {
            sk.icd.eraOfWall=now+every(v.intervalMs);
            const ctx=ctxFor();
            ctx.dx=-ax;ctx.dy=-ay;ctx.mod=Object.assign({},mod,{own:{}});
            this.applyFx(ctx,'swordWall',{t:'wall',off:v.off,len:v.len,ms:v.durationMs,power:v.power,push:v.push});
          }
        }
      }
    }
    timed('eraOfSaw',V.eraOfSaw.intervalMs,ctx=>{
      const v=V.eraOfSaw;
      for (let i=0;i<v.count;i++) {
        const phase=i*Math.PI*2/v.count,z=this.addZone(ctx,'eraOfSaw',{look:'eraOfSaw',shape:'circle',at:'self',r:v.radius,every:v.everyMs,ticks:Math.max(1,Math.round(v.durationMs/v.everyMs)),last:v.durationMs,power:v.power,tag:'orbitSaw'},{aug:true,phase});
        if (z) {z.x=p.x+Math.cos(phase)*v.orbit;z.y=p.y+Math.sin(phase)*v.orbit;}
      }
    });
    if (own.unlimitedBladeWorks) {
      const v=V.unlimitedBladeWorks;
      timed('unlimitedBladeWorks',v.intervalMs,()=>{sk.ubw29={until:now+v.durationMs,next:now};});
      const u=sk.ubw29;
      for (let n=0;u&&now<u.until&&now>=u.next&&n<3;n++) {
        u.next+=v.everyMs;
        const t=nearest(v.range);
        if (!t) break;
        const d=near(t,p)||1,ux=(t.x-p.x)/d,uy=(t.y-p.y)/d,lat=(this.random()-.5)*v.spread;
        const sx=p.x-ux*40-uy*lat,sy=p.y-uy*40+ux*lat,sd=Math.hypot(t.x-sx,t.y-sy)||1;
        const ctx=ctxFor({x:sx,y:sy});
        ctx.dx=(t.x-sx)/sd;ctx.dy=(t.y-sy)/sd;
        this.addZone(ctx,'unlimitedBladeWorks',{look:'unlimitedBladeWorks',shape:'circle',at:'self',r:v.radius,delay:300,last:Math.ceil(v.range/v.speed*1000)+300,flight:{range:v.range,speed:v.speed},power:v.power,once:true,tag:'shard'},{aug:true,waitArm:true,landMs:140});
      }
    }
  },
};
function install(Arena,serverOnly){
  Object.assign(Arena.prototype,methods);
  for (const k of SERVER_KEYS) serverOnly.add(k);
}
module.exports={install};
