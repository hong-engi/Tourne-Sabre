// Augment batch 20 (Gemini spec 07): installed onto EnemyArena beside batch19.js.
const rules=require('../../../frontend/src/gameRules');
const {preparePlayerAttackWeapon,playerWeaponTouches}=require('../../../frontend/src/playerWeaponGeometry');
const {shotBladePose,bladeTouchesSword}=require('../../../frontend/src/enemyWeaponGeometry');
const {segmentGap,tipOf}=require('./batch19');
const {modifiers}=rules,V=rules.AUGMENT_VALS;
const near=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const H=p=>p.hpmax||100;
const TAU=Math.PI*2;
const SERVER_KEYS=['prismCd','magCd','magUntil','magBy','resCd','resLast','constCd'];
const livingFoe=e=>e.hp>0&&!e.part;
const regularFoe=e=>e.hp>0&&!e.tier&&!e.part&&!e.parentId&&!e.fixed&&e.type!=='segment';

const methods={
  batch20Periodic(p,id,sk,mod,now,{ctxFor,timed}){
    const own=mod.own;
    timed('moonBlade',V.moonBlade.intervalMs,ctx=>{
      const v=V.moonBlade;
      // Drawn as the 전방위 칼날 ring.
      this.addZone(ctx,'bladeRing',{look:'moonBlade',shape:'circle',at:'self',follow:true,r:v.radius,ticks:Math.max(1,Math.round(v.durationMs/v.everyMs)),every:v.everyMs,power:v.power,tag:'moon'});
    });
    timed('lightspeedSlash',V.lightspeedSlash.intervalMs,ctx=>{
      const v=V.lightspeedSlash;
      this.addZone(ctx,'lightspeedSlash',{look:'lightspeedSlash',shape:'circle',at:'self',follow:true,r:v.radius,ticks:v.ticks,every:v.everyMs,power:v.power,tag:'lightSlash'});
    });
    timed('reverseOrbit',V.reverseOrbit.intervalMs,()=>{
      const v=V.reverseOrbit;
      sk.flags.reverseOrbit=1;
      this.boom(id,'reverseOrbit',{x:p.x,y:p.y},v.radius,v.power,now,{look:'reverseOrbit',tag:'reverse'});
    });
    timed('infiniteThrust',V.infiniteThrust.intervalMs,ctx=>{
      const v=V.infiniteThrust,t=this.enemies.filter(e=>!(e.spawnUntil>now)&&!(e.invulnUntil>now)&&livingFoe(e)&&near(e,p)<v.len+e.r).sort((a,b)=>near(a,p)-near(b,p))[0];
      if (!t) {sk.icd.infiniteThrust=now+500;return;}
      const d=near(t,p)||1;
      ctx.dx=(t.x-p.x)/d;ctx.dy=(t.y-p.y)/d;
      this.addZone(ctx,'infiniteThrust',{look:'elasticArm',shape:'line',at:'self',len:v.len,w:v.width,
        every:v.extendMs,last:v.extendMs+v.retractMs,power:v.power,once:true,tag:'elastic'});
    });
    if (own.trinityBlades&&mod.extraBlades>=V.trinityBlades.minExtra) timed('trinityBlades',V.trinityBlades.everyMs,ctx=>{
      const v=V.trinityBlades,reach=(p.r||25)+(p.sw_r||0)+(p.sw_h||0);
      const z=this.addZone(ctx,'trinityBlades',{look:'trinityBlades',shape:'circle',at:'self',follow:true,r:Math.round(reach*v.reachScale),delay:v.windupMs,last:450,power:v.power,status:{stun:v.stunMs},once:true,tag:'trinity'},{aug:true});
      if (z) {z.tri=true;z.angle=Math.atan2(-Math.cos(p.sw_angle||0),-Math.sin(p.sw_angle||0));z.reach=reach;}
    });
    if (own.suicideSatellite&&mod.extraBlades>=1) timed('suicideSatellite',V.suicideSatellite.intervalMs,ctx=>{
      const v=V.suicideSatellite,t=this.enemies.filter(e=>!(e.spawnUntil>now)&&!(e.invulnUntil>now)&&livingFoe(e)&&near(e,p)<v.range+e.r).sort((a,b)=>b.hp-a.hp)[0];
      if (!t) {sk.icd.suicideSatellite=now+500;return;}
      const d=near(t,p)||1;
      ctx.dx=(t.x-p.x)/d;ctx.dy=(t.y-p.y)/d;
      this.demoBlast(this.addZone(ctx,'suicideSatellite',{look:'suicideSatellite',shape:'circle',at:'self',r:v.radius,flight:{range:Math.min(v.range,d),speed:v.speed},power:v.power,once:true,tag:'satBomb'},{aug:true,landMs:300}),now);
      sk.flags.satDown=v.regenMs;
    });
  },
  // Pulls regular enemies toward every magnetised one.
  batch20Tick(players,now,dt){
    const v=V.magneticSword;
    for (const e of this.enemies) {
      if (!(e.hp>0)||!(e.magUntil>now)) continue;
      const pulled=this.enemies.filter(o=>!(o.spawnUntil>now)&&!(o.invulnUntil>now)&&o!==e&&regularFoe(o)&&near(o,e)<v.radius+o.r).sort((a,b)=>near(a,e)-near(b,e)).slice(0,v.targets);
      for (const o of pulled) {
        const gap=near(o,e)||1,step=Math.min(v.pull*this.domScale(e.magBy)*dt,Math.max(0,gap-(e.r||0)-(o.r||0)));
        o.x+=(e.x-o.x)/gap*step;o.y+=(e.y-o.y)/gap*step;this.markDom(o,e.magBy,e.magUntil);
      }
    }
    void players;
  },
  // Sword-hit hooks; ctx is the strikeHooks context.
  batch20Strike(player,sk,mod,e,ctx,now){
    if (mod.own.magneticSword&&ctx.sword&&now>=(e.magCd||0)) {
      e.magCd=now+V.magneticSword.cooldownMs;
      e.magUntil=now+V.magneticSword.durationMs;e.magBy=String(player._id);
    }
  },
  // Called for every landed blade hit.
  batch20Blade(e,blade,main,id,mod,now){
    if (!mod.own.bladeResonance) return;
    const v=V.bladeResonance,key=main?'main':blade,last=e.resLast;
    e.resLast={blade:key,at:now};
    if (last&&last.blade!==key&&now-last.at<=v.windowMs&&now>=(e.resCd||0)) {
      e.resCd=now+v.cooldownMs;
      this.boom(id,'bladeResonance',{x:e.x,y:e.y},v.radius,v.power,now,{look:'bladeResonance',tag:'resonance'});
    }
  },
  // The 무지개 프리즘 검 colour under the blade's angle, or -1 while this enemy (or the heal) is cooling down.
  batch20Prism(mod,sk,pose,e,now){
    const v=V.rainbowPrismBlade;
    if (now<(e.prismCd||0)) return -1;
    const color=Math.floor((((pose.sw_angle%TAU)+TAU)%TAU)/TAU*7)%7;
    if (color===6&&now<(sk.prismHealAt||0)) return -1;
    e.prismCd=now+v.enemyCdMs;
    if (color===6) sk.prismHealAt=now+v.healCdMs;
    return color;
  },
  // Effects that follow a landed sword hit.
  batch20Landed(c){
    const {player,id,mod,e,base,now,sk,prism,main,skill}=c,v=V.rainbowPrismBlade;
    if (!(e.hp>0)) return;
    if (main&&skill.bloodSword===true) this.bleed(e,id,Math.max(1,Math.round(base*V.bloodSword.bleed)),now,V.bloodSword.bleedMs);
    if (mod.own.vitalSplit&&Math.random()<V.vitalSplit.bleedChance) this.bleed(e,id,Math.max(1,Math.round(base*V.vitalSplit.bleed)),now,V.vitalSplit.bleedMs);
    if (prism<=0) return;
    if (prism===1) this.burn(e,id,Math.max(1,Math.round(base*v.burn)),now,v.dotMs);
    else if (prism===2) this.bleed(e,id,Math.max(1,Math.round(base*v.bleed)),now,v.dotMs);
    else if (prism===3) this.applyStatus(e,{slow:[v.slow,v.slowMs]},now,id,0);
    else if (prism===4) this.damageEnemy(e,Math.max(1,Math.round(base*v.shock)),id,{flags:{aug:'rainbowPrismBlade',shock:true,fromX:e.x,fromY:e.y}},now);
    else if (prism===5&&!e.fixed&&!e.part&&e.type!=='segment') {
      const d=c.distance||1,k=v.push*(1+(mod.cartoonKnockback||0))*(e.tier==='boss'?.35:1)/Math.max(.5,e.mass||1);
      e.pushVx=(e.pushVx||0)+c.dx/d*k;e.pushVy=(e.pushVy||0)+c.dy/d*k;
      e.staggerUntil=Math.max(e.staggerUntil||0,now+250);
    } else if (prism===6) sk.pendingHeal=(sk.pendingHeal||0)+Math.round(H(player)*v.heal*mod.healScale);
  },
  // A sword cut or erased an enemy shot.
  shotCut(state,mod){
    if (mod.own.bladeCloneBug) this.cloneBug(state);
    if (mod.own.shotAbsorbBlade) {
      const sk=this.sk(state),f=sk.flags,cap=this.stackCap(V.shotAbsorbBlade.max,mod),g=Math.max(1,this.stackStep(sk,'shotAbsorbBlade',1,mod));
      f.shotGrow=Math.min(cap,(f.shotGrow||0)+g);
    }
  },
  // 몸이 부딪힌 적을 빠르게 여러 번 벤다.
  contactCounter(player,e,id,now){
    const mod=modifiers(player.augments),sk=this.sk(this.combatState(id,player.lv||1)),v=V.contactCounterBlade;
    if (!this.icd(sk,'contactCounterBlade',v.intervalMs,now)) return;
    const base=this.skillBase(player,mod,sk,now);
    for (let i=0;i<v.hits;i++) (sk.later||(sk.later=[])).push({at:now+i*v.gapMs,run:t=>{
      if (e.hp>0) this.damageEnemy(e,Math.max(1,Math.round(base*v.power)),id,{flags:{aug:'contactCounterBlade',fromX:player.x,fromY:player.y}},t);
    }});
  },
  // Per-attack sword geometry: 음향 검, 방패 위성, 거대 검 고정, 별자리 연결.
  batch20Attack(player,id,mod,state,blades,now){
    const own=mod.own,sk=this.sk(state),main=blades.get('main'),q=main&&main[main.length-1];
    if (own.sonicSword&&q&&q.skillState) {
      const token=q.skillState.sonicToken;
      if (Number.isSafeInteger(token)) {
        if (sk.sonicUsed===undefined) sk.sonicUsed=token;
        else if (token>sk.sonicUsed) {
          const v=V.sonicSword;
          sk.sonicUsed=token;
          this.boom(id,'sonicSword',{x:player.x,y:player.y},v.radius,v.power,now,{look:'sonicBlast',tag:'sonic'});
        }
      }
    }
    const eat=(idOfBlade,pose,all)=>{
      const weapon=preparePlayerAttackWeapon(player,pose,idOfBlade,own);
      let ate=false;
      for (const s of this.projectiles) {
        if (s.owner!=='enemy'||s.until<=now||s.unblockable) continue;
        const blade=shotBladePose(s);
        if (!(blade?bladeTouchesSword(blade,weapon):playerWeaponTouches(weapon,s))) continue;
        this.clearShot(s,id,now);
        this.reward(id).hits.push({id:s.id,x:s.x,y:s.y,damage:0,deflect:true});
        ate=true;
        if (!all) break;
      }
      return ate;
    };
    if (own.shieldSatellite&&now>=(sk.shieldSatCd||0)) {
      const poses=blades.get('storm-0'),s0=poses&&poses[poses.length-1];
      if (s0&&eat('storm-0',s0)) sk.shieldSatCd=now+V.shieldSatellite.cooldownMs;
    }
    if (own.fixedGiantBlade&&q&&q.skillState&&q.skillState.giant) for (const pose of main.slice(-3)) eat('main',pose,true);
    if (own.constellationLink&&mod.extraBlades>=V.constellationLink.minExtra) this.constellation(player,id,mod,sk,blades,now);
  },
  constellation(player,id,mod,sk,blades,now){
    const v=V.constellationLink,tips=[];
    for (const [name,poses] of blades) {
      if (name!=='main'&&!/^storm-\d+$/.test(name)) continue;
      const q=poses[poses.length-1];
      if (q&&Number.isFinite(q.sw_angle)) tips.push({a:((q.sw_angle%TAU)+TAU)%TAU,...tipOf(player,q)});
    }
    if (tips.length<3) return;
    tips.sort((a,b)=>a.a-b.a);
    const segs=tips.map((t,i)=>[t,tips[(i+1)%tips.length]]);
    const lines=sk.constLines||(sk.constLines=[]);
    segs.forEach(([a,b],i)=>{
      let z=lines[i];
      if (!z||!this.zones.includes(z)) {
        z=lines[i]={id:`z-${++this.sequence}`,owner:id,skill:'constellationLink',look:'lightThread',shape:'line',born:now,armAt:now,nextAt:now,ticksLeft:0,power:0,base:0,status:{},hitIds:new Set(),aug:true,tag:'thread'};
        this.zones.push(z);
      }
      Object.assign(z,{x:a.x,y:a.y,angle:Math.atan2(b.y-a.y,b.x-a.x),len:Math.max(1,near(a,b)),w:v.width,until:now+250});
    });
    lines.length=segs.length;
    const base=this.skillBase(player,mod,sk,now);
    for (const e of this.enemies) {
      if (!livingFoe(e)||now<(e.constCd||0)||!segs.some(([a,b])=>segmentGap(e,a,b)<=v.width/2+(e.r||0))) continue;
      e.constCd=now+v.everyMs;
      this.damageEnemy(e,Math.max(1,Math.round(base*v.power)),id,{flags:{aug:'constellationLink',shock:true,fromX:e.x,fromY:e.y}},now);
    }
  },
  // Rehit interval override for a blade, or 0 for the default.
  batch20Rehit(blade,mod,poses){
    if (mod.own.rearGuardWings&&/^sk-rearWing-\d+$/.test(blade)) return V.rearGuardWings.rehitMs;
    if (mod.own.fixedGiantBlade&&blade==='main'&&poses[poses.length-1].skillState?.giant===true) return V.fixedGiantBlade.rehitMs;
    return 0;
  },
  // A boomerang wave goes out and back every few turns of the main sword.
  batch20Revolution(player,id,sk,mod,pose,rev,now){
    const v=V.spinBoomerang;
    if (!mod.own.spinBoomerang||rev%v.turns!==0) return;
    const t=this.enemies.filter(e=>!(e.spawnUntil>now)&&!(e.invulnUntil>now)&&livingFoe(e)&&near(e,player)<v.range+e.r).sort((a,b)=>near(a,player)-near(b,player))[0];
    const d=t?near(t,player)||1:1,dx=t?(t.x-player.x)/d:-Math.sin(pose.sw_angle),dy=t?(t.y-player.y)/d:-Math.cos(pose.sw_angle);
    this.addZone(this.ctxAt(player,id,sk,mod,now,{x:player.x,y:player.y},dx,dy),'spinBoomerang',{look:'spinBoomerang',shape:'line',at:'self',len:v.range,w:v.width,ticks:2,every:Math.round(v.flightMs/2),power:v.power,tag:'spinBoom'});
  },
};
function install(Arena,serverOnly){
  Object.assign(Arena.prototype,methods);
  for (const k of SERVER_KEYS) serverOnly.add(k);
}
module.exports={install};
