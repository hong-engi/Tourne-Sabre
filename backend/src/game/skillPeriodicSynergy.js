// Periodic augments, summon multipliers and synergy effects.
// Installed onto EnemyArena.prototype by skillEngine.js, which injects the shared helpers.
const rules=require('../../../frontend/src/gameRules');
const {hazardTouches}=require('../../../frontend/src/hazardGeometry');
const cooldownSync=require('./cooldownSync');
const {modifiers}=rules,V=rules.AUGMENT_VALS;
const FIRE_DAMAGE_SOURCES=new Set(['ignite','emberBloom','comboIgniteFuel','dashFlame','dragonBreath','frictionHeat','heatLeft','phoenix','xW08','reignite','soulFlame','igniteBurst','igniteFusion','meteorFall','meteorSlam','synSolarPillar','fireworkBlade']);
const RESOLVE_EFFECTS=rules.SYNERGY_MAP.resolve.effects;
const RESOLVE_VALS=new Map();
const resolveVals=tier=>{
  let out=RESOLVE_VALS.get(tier);
  if (out) return out;
  out={};
  for (let i=1;i<RESOLVE_EFFECTS.length;i++) if (tier>=RESOLVE_EFFECTS[i].count) Object.assign(out,RESOLVE_EFFECTS[i].vals);
  RESOLVE_VALS.set(tier,out);
  return out;
};

const methods=({H,near,SWORD_LEN,SUMMON_SKILLS,isSummonZone})=>({
  // Periodic augments (frost mail, blood seal and the former area skills).
  periodicAugments(p,id,sk,mod,now){
    const own=mod.own,every=ms=>ms;
    const ctxFor=(at)=>({player:p,id,state:this.combatState(id,p.lv||1),sk,mod,now,dx:0,dy:-1,pos:at||{x:p.x,y:p.y},origin:{x:p.x,y:p.y},base:this.skillBase(p,mod,sk,now)});
    const nearest=range=>this.enemies.filter(e=>!(e.spawnUntil>now)&&!(e.invulnUntil>now)&&e.hp>0&&near(e,p)<range+e.r).sort((a,b)=>near(a,p)-near(b,p))[0];
    // Targeted ones wait for an enemy in range instead of firing into nothing.
    const aimed=(key,ms,range,fn)=>{
      if (!own[key]||now<(sk.icd[key]||0)) return;
      const t=nearest(range);if (!t) return;
      sk.icd[key]=now+every(ms);fn(ctxFor({x:t.x,y:t.y}),t);
    };
    const timed=(key,ms,fn)=>{
      if (!own[key]||now<(sk.icd[key]||0)) return;
      const spd=SUMMON_SKILLS.has(key)?this.summonSpeedMult(mod,sk,now):1;
      sk.icd[key]=now+every(ms)/spd;
      fn(ctxFor());
    };
    if(own.frostMail&&this.icd(sk,'frostMail',every(V.frostMail.intervalMs),now)){
      const ctx=ctxFor();
      this.giveShield(ctx,V.frostMail.shield*H(p),V.frostMail.shieldMs,'frost');
      this.addZone(ctx,'frostMail',{...V.frostMail.zone,look:'frostMail'});
    }
    if(own.bloodSeal&&now>=(sk.icd.bloodSeal||0)){
      const targets=this.enemies.filter(e=>!(e.spawnUntil>now)&&!(e.invulnUntil>now)&&e.hp>0&&near(e,p)<V.bloodSeal.range+e.r).sort((a,b)=>near(a,p)-near(b,p)).slice(0,V.bloodSeal.targets);
      if(targets.length){
        sk.icd.bloodSeal=now+every(V.bloodSeal.intervalMs);
        const base=this.skillBase(p,mod,sk,now);
        for(const target of targets)target.seal={by:id,born:now,until:now+V.bloodSeal.durationMs,need:1,hits:0,power:V.bloodSeal.power,base,heal:V.bloodSeal.heal};
      }
    }
    const sanctuaryFx=ctx=>this.applyFx(ctx,'sanctuary',{t:'sanctum',r:V.sanctuary.radius,ms:V.sanctuary.durationMs,heal:V.sanctuary.heal,dr:V.sanctuary.damageCut});
    const gardenFx=ctx=>{
      const z=this.addZone(ctx,'timeGarden',{...V.timeGarden.zone,...(own.frozenGarden?{status:null}:{}),look:own.sereneYard?'sereneGarden':'timeGarden'});
      if (own.frozenGarden&&z) this.batch33Garden(z);
      sk.flags.garden={x:p.x,y:p.y,r:V.timeGarden.zone.r,ms:V.timeGarden.zone.last};
      sk.gardenUntil=Math.max(sk.gardenUntil||0,ctx.now+V.timeGarden.zone.last+500);
      sk.gardenRate=Math.max(sk.gardenRate||1,V.timeGarden.rate||1.25);
    };
    if (!own.sereneYard) timed('sanctuary',V.sanctuary.intervalMs,sanctuaryFx);
    aimed('bladeRain',V.bladeRain.intervalMs,V.bladeRain.range,ctx=>this.addZone(ctx,'bladeRain',{...V.bladeRain.zone,look:'bladeRain'}));
    if (!own.gravityTarget) aimed('gravityWell',V.gravityWell.intervalMs,V.gravityWell.range,ctx=>{
      this.addZone(ctx,'gravityWell',{...V.gravityWell.well,look:'gravityWell'});
      this.demoBlast(this.addZone(ctx,'gravityWell',{...V.gravityWell.blast,look:'wellEnd'}),now);
    });
    aimed('execCircle',V.execCircle.intervalMs,V.execCircle.range,ctx=>this.batch32Exec(ctx));
    if (!own.sereneYard) timed('timeGarden',own.frozenGarden?V.frozenGarden.intervalMs:V.timeGarden.intervalMs,gardenFx);
    this.batch33Periodic(p,id,sk,mod,now,{timed,sanctuaryFx,gardenFx});
    timed('warBanner',V.warBanner.intervalMs,ctx=>{
      this.applyFx(ctx,'warBanner',{t:'banner',r:V.warBanner.radius,ms:V.warBanner.durationMs,dmg:V.warBanner.damage});
      sk.flags.banner={x:p.x,y:p.y,r:Math.round(V.warBanner.radius*this.summonSizeMult(mod,sk,now)),ms:V.warBanner.durationMs};
    });
    if (own.windlessZone&&now>=(sk.icd.windlessZone||0)) {
      const range=V.windlessZone.range,shot=this.projectiles.filter(s=>s.owner==='enemy'&&s.until>now&&!s.unblockable&&Math.hypot(s.x-p.x,s.y-p.y)<range+(s.r||0))
        .sort((a,b)=>Math.hypot(a.x-p.x,a.y-p.y)-Math.hypot(b.x-p.x,b.y-p.y))[0];
      if (shot) {
        sk.icd.windlessZone=now+every(V.windlessZone.intervalMs);
        this.clearShot(shot,id,now);
        this.reward(id).hits.push({id:shot.id,x:shot.x,y:shot.y,damage:0,deflect:true});
      }
    }
    if (own.rearGuard||own.waveShot||own.tauntFlag||own.sawPickup||own.shotConductor||own.eraOfBoomerang||own.sprintSpin) {
      const from=sk.headFrom;
      if (!from) sk.headFrom={x:p.x,y:p.y};
      else {
        const d=Math.hypot(p.x-from.x,p.y-from.y);
        if (d>6) {sk.heading={x:(p.x-from.x)/d,y:(p.y-from.y)/d};sk.headFrom={x:p.x,y:p.y};}
      }
    }
    if (own.clockSaw&&Number.isFinite(p.sw_angle)&&now>=(sk.icd.clockSaw||0)) {
      const v=V.clockSaw,reach=(p.r||25)+(p.sw_r||0)+(p.sw_h||0)/2,dx=-Math.sin(p.sw_angle),dy=-Math.cos(p.sw_angle);
      sk.icd.clockSaw=now+every(v.intervalMs);
      const ctx=ctxFor({x:p.x+dx*reach,y:p.y+dy*reach});
      ctx.dx=dx;ctx.dy=dy;
      this.addZone(ctx,'clockSaw',{look:'clockSaw',shape:'circle',at:'self',r:v.radius,flight:{range:v.range,speed:v.speed},power:v.power,tag:'gear'});
    }
    timed('bladeRing',V.bladeRing.intervalMs,ctx=>this.addZone(ctx,'bladeRing',{...V.bladeRing.zone,look:'bladeRing'}));
    if (own.preyMark&&now>=(sk.icd.preyMark||0)) {
      const t=this.enemies.filter(e=>!(e.spawnUntil>now)&&!(e.invulnUntil>now)&&e.hp>0&&!e.part&&e.preyBy!==id&&near(e,p)<V.preyMark.range+e.r).sort((a,b)=>near(a,p)-near(b,p))[0];
      if (t) {
        sk.icd.preyMark=now+every(V.preyMark.intervalMs);
        for (const e of this.enemies) if (e.preyBy===id) e.preyBy=null;
        t.preyBy=id;
      }
    }
    timed('kingsMarch',V.kingsMarch.intervalMs,()=>{sk.activeUntil=sk.activeUntil||{};sk.activeUntil.kingsMarch=now+V.kingsMarch.durationMs;sk.flags.kingsMarch=V.kingsMarch.durationMs;});
    this.batch11Periodic(p,id,sk,mod,now,{ctxFor,every,timed,aimed,nearest});
    this.batch13Periodic(p,id,sk,mod,now,{ctxFor,timed});
    this.batch14Periodic(p,id,sk,mod,now,{ctxFor,timed});
    this.batch15Periodic(p,id,sk,mod,now,{ctxFor,timed,every});
    this.batch16Periodic(p,id,sk,mod,now,{timed});
    this.batch17Periodic(p,id,sk,mod,now,{ctxFor,timed});
    this.batch18Periodic(p,id,sk,mod,now,{ctxFor,timed});
    if (mod.own.hammerThrow||mod.own.yoyoEnemy||sk.hammer34||sk.yoyo34||(sk.flying34&&sk.flying34.length)) this.toyPeriodic(p,id,sk,mod,now);
    this.batch19Periodic(p,id,sk,mod,now,{ctxFor,timed});
    this.batch20Periodic(p,id,sk,mod,now,{ctxFor,timed});
    this.batch21Periodic(p,id,sk,mod,now);
    this.batch22Periodic(p,id,sk,mod,now,{timed});
    this.batch25Periodic(p,id,sk,mod,now,{ctxFor});
    this.batch26Periodic(p,id,sk,mod,now);
    this.batch27Periodic(p,id,sk,mod,now,{ctxFor,every});
    this.batch28Periodic(p,id,sk,mod,now,{ctxFor,timed});
    this.batch29Periodic(p,id,sk,mod,now,{ctxFor,timed});
    this.batch30Periodic(p,id,sk,mod,now,{ctxFor,timed,aimed,every,nearest});
    this.batch32Periodic(p,id,sk,mod,now,{ctxFor,timed,every,nearest});
    this.batchAnomalyPeriodic(p,id,sk,mod,now);
  },
  batch11Periodic(p,id,sk,mod,now,{ctxFor,every,timed,aimed,nearest}){
    const own=mod.own,heading=()=>sk.heading||(()=>{const t=nearest(1200);return t?{x:(t.x-p.x)/(near(t,p)||1),y:(t.y-p.y)/(near(t,p)||1)}:{x:0,y:-1};})();
    if (own.igniteSpread) {
      const v=V.igniteSpread;
      let base;
      for (const e of this.enemies) {
        if (!(e.hp>0)||e.igniteBy!==id||!(e.burnUntil>now)||now<e.igniteSpreadAt) continue;
        e.igniteSpreadAt=now+v.intervalMs;
        const t=this.enemies.filter(o=>!(o.spawnUntil>now)&&!(o.invulnUntil>now)&&o!==e&&o.hp>0&&!o.part&&!(o.burnUntil>now)&&near(o,e)<v.range+o.r).sort((a,b)=>near(a,e)-near(b,e))[0];
        if (t) {
          base??=this.skillBase(p,mod,sk,now);
          this.burn(t,id,Math.max(1,Math.round(base*v.power)),now,v.durationMs,false,0,true);
          this.zones.push({id:`z-${++this.sequence}`,owner:id,skill:'igniteSpread',look:'igniteSpread',
            shape:'line',x:e.x,y:e.y,angle:Math.atan2(t.y-e.y,t.x-e.x),len:near(t,e),w:12,
            born:now,armAt:now,until:now+230,power:0,ticksLeft:0,fx:true});
          if(p.tutorial&&!p.tutorialFinished&&!p.tutorialSpread&&(p.tutorialPhase==='ignite'||p.tutorialPhase==='igniteSpread')){
            p.tutorialSpread={x:t.x,y:t.y};
          }
        }
      }
    }
    aimed('bladeFall',V.bladeFall.intervalMs,V.bladeFall.range,(ctx,t)=>{
      const v=V.bladeFall;
      for(let i=0;i<this.zones.length;i++){const z=this.zones[i];if(z.skill==='bladeFall'&&z.owner===ctx.id&&z.attachEnemyId===t.id)z.until=now;}
      this.addZone(ctx,'bladeFall',{look:'bladeFall',shape:'circle',at:'self',r:v.radius,delay:0,last:v.durationMs,power:v.power,status:{slow:[v.slow,v.durationMs]},tag:'blade'},{attachEnemyId:t.id});
    });
    timed('bombMania',V.bombMania.intervalMs,ctx=>this.demoBlast(this.addZone(ctx,'bombMania',{look:'bombMania',shape:'circle',at:'self',r:V.bombMania.radius,delay:V.bombMania.delayMs,power:V.bombMania.power,warn:true,tag:'bomb'}),ctx.now));
    timed('gravityFlip',V.gravityFlip.intervalMs,ctx=>{
      const v=V.gravityFlip;
      if (v.invulnerableMs>0) {
        const until=now+v.invulnerableMs;
        this.invulnerableUntil.set(id,Math.max(this.invulnerableUntil.get(id)||0,until));
        p.invulnerableUntil=Math.max(p.invulnerableUntil||0,until);
        sk.flags.gravityFlipInvuln=v.invulnerableMs;
      }
      this.addZone(ctx,'gravityFlip',{look:'gravityPull',shape:'circle',at:'self',r:v.radius,every:50,ticks:Math.round(v.delayMs/50),power:0,pull:v.pull,last:v.delayMs,tag:'pull'});
      this.addZone(ctx,'gravityFlip',{look:'gravityFlip',shape:'circle',at:'self',r:v.radius,delay:v.delayMs,power:v.power,push:v.push,tag:'flip'},{pushOut:true});
    });
    timed('meteorFall',V.meteorFall.intervalMs,ctx=>{
      const v=V.meteorFall,list=this.enemies.filter(e=>e.hp>0&&!e.part&&near(e,p)<v.range);
      if (!list.length) {sk.icd.meteorFall=now+500;return;}
      let best=[];
      for (const e of list) {const group=list.filter(o=>near(o,e)<v.cluster);if (group.length>best.length) best=group;}
      const at={x:best.reduce((a,e)=>a+e.x,0)/best.length,y:best.reduce((a,e)=>a+e.y,0)/best.length};
      this.demoBlast(this.addZone(ctxFor(at),'meteorFall',{look:'meteor',shape:'circle',at:'self',r:v.radius,delay:v.delayMs,power:v.power,status:{burn:[v.burn,v.burnMs]},warn:true,tag:'meteor'}),now);
    });
    timed('waveShot',V.waveShot.intervalMs,ctx=>{
      const v=V.waveShot,h=heading();
      ctx.dx=h.x;ctx.dy=h.y;
      this.addTravelingLine(ctx,'waveShot',{look:'waveShot',length:v.length,width:v.width,speed:v.speed,power:v.power,tag:'wave'});
    });
    timed('tauntFlag',V.tauntFlag.intervalMs,()=>{
      const v=V.tauntFlag,h=heading(),hp=Math.round(H(p)*3);
      for (const d of this.decoys) if (d.owner===id&&d.flag) d.until=now;
      this.decoys.push({id:`d-${++this.sequence}`,owner:id,flag:true,x:p.x+h.x*v.reach,y:p.y+h.y*v.reach,r:v.radius,hp,hpmax:hp,until:now+v.durationMs});
    });
    timed('mirrorWorld',V.mirrorWorld.intervalMs,()=>{
      const v=V.mirrorWorld,decoy={id:`d-${++this.sequence}`,owner:id,mirror:true,x:p.x,y:p.y,r:0,hp:1,hpmax:1,until:now+v.durationMs};
      this.decoys.push(decoy);
      sk.mirror={until:now+v.durationMs,x:p.x,y:p.y,decoy};
    });
    const m=sk.mirror;
    if (m) {
      if (now>=m.until) sk.mirror=null;
      else {
        const h=heading(),v=V.mirrorWorld;
        m.x+=(p.x-h.x*v.offset-m.x)*.2;m.y+=(p.y-h.y*v.offset-m.y)*.2;
        m.decoy.x=m.x;m.decoy.y=m.y;
      }
    }
    if (own.timeStop) {
      const reach=SWORD_LEN*V.timeStop.radiusScale+(p.r||25);
      timed('timeStop',V.timeStop.intervalMs,()=>{
        sk.stopUntil=now+V.timeStop.durationMs;
        this.reward(id).hits.push({id:`ts-${++this.sequence}`,x:p.x,y:p.y,damage:0,burst:'timeStop',r:reach});
      });
      if (now<(sk.stopUntil||0)) {
        for (const e of this.enemies) if (e.hp>0&&near(e,p)<reach+e.r) {e.frozenUntil=now+200;this.markDom(e,id,e.frozenUntil,mod);}
        for (const s of this.projectiles) if (s.owner==='enemy'&&Math.hypot(s.x-p.x,s.y-p.y)<reach+(s.r||0)) s.frozenUntil=now+200;
      }
    }
    if (own.portal) {
      timed('portal',V.portal.intervalMs,()=>{
        const v=V.portal,a=this.random()*Math.PI*2,lim=rules.worldLimit(this.mode)-70,clamp=n=>Math.max(-lim,Math.min(lim,n));
        const A={x:clamp(p.x+Math.cos(a)*v.gap),y:clamp(p.y+Math.sin(a)*v.gap)},B={x:clamp(p.x-Math.cos(a)*v.gap),y:clamp(p.y-Math.sin(a)*v.gap)};
        for (const at of [A,B]) this.zones.push({id:`z-${++this.sequence}`,owner:id,skill:'portal',look:'portalGate',tag:'gate',shape:'circle',x:at.x,y:at.y,r:v.radius,born:now,armAt:now,nextAt:now,ticksLeft:0,until:now+v.durationMs,power:0,portal:true,hitIds:new Set()});
        sk.portals={a:A,b:B,until:now+v.durationMs,readyAt:0,out:true};
      });
      const g=sk.portals;
      if (g&&now<g.until) {
        const v=V.portal,reach=v.radius+(p.r||25),inA=near(p,g.a)<reach,inB=near(p,g.b)<reach;
        if ((inA||inB)&&g.out&&now>=g.readyAt) {
          const to=inA?g.b:g.a,set=new Set();
          g.out=false;g.readyAt=now+v.useMs;
          this.playerCorrections.push({id,dx:to.x-p.x,dy:to.y-p.y,dvx:0,dvy:0});
          for (const z of this.zones) if (z.owner===id&&z.skill==='portal'&&z.tag==='gate') z.impactAt=now;
          for (const at of [g.a,g.b]) this.boom(id,'portal',at,v.blastRadius,v.power,now,{look:'portal',hitIds:set,once:true});
        }
        if (!inA&&!inB) g.out=true;
      }
    }
    if (own.duelArena) {
      const v=V.duelArena,seen=sk.duelSeen||(sk.duelSeen=new Set());
      for (const e of this.enemies) {
        if (!(e.hp>0)||e.part||(e.tier!=='boss'&&e.tier!=='elite')||seen.has(e.id)||near(e,p)>=v.sightRange+e.r) continue;
        seen.add(e.id);
        this.zones.push({id:`z-${++this.sequence}`,owner:id,skill:'sanctuary',look:'sanctuary',tag:'duel',shape:'circle',x:e.x,y:e.y,r:SWORD_LEN*v.radiusScale,born:now,armAt:now,until:now+600000,sanctum:{heal:0,dr:v.damageCut},duel:e.id,power:0,ticksLeft:0,hitIds:new Set()});
      }
      for (const z of this.zones) if (z.duel&&z.owner===id&&now<z.until&&!this.byId(z.duel)) z.until=now;
    }
    if (own.soulBond) {
      const v=V.soulBond;
      if (now>=(sk.icd.soulBond||0)) {
        const t=nearest(v.range);
        if (t) {sk.icd.soulBond=now+every(v.intervalMs);sk.soul={id:t.id,until:now+every(v.intervalMs)+400};}
      }
    }
  },
  batch13Periodic(p,id,sk,mod,now,{ctxFor,timed}){
    const own=mod.own;
    if (own.bladeShards&&Number.isFinite(p.sw_angle)) timed('bladeShards',V.bladeShards.intervalMs,ctx=>{
      const v=V.bladeShards,seen=new Set();
      for (let k=0;k<4;k++) {
        const a=p.sw_angle+k*Math.PI/2;
        ctx.dx=-Math.sin(a);ctx.dy=-Math.cos(a);
        this.addZone(ctx,'bladeShards',{look:'bladeShards',shape:'circle',at:'self',r:v.radius,flight:{range:v.range,speed:v.speed},power:v.power,once:true,tag:'shard'},{hitIds:seen,aug:true,landMs:300});
      }
    });
    timed('heavenSmite',V.heavenSmite.intervalMs,ctx=>{
      const v=V.heavenSmite,t=this.enemies.filter(e=>!(e.spawnUntil>now)&&!(e.invulnUntil>now)&&e.hp>0&&!e.part&&near(e,p)<v.range+e.r).sort((a,b)=>b.hpmax-a.hpmax)[0];
      if (!t) {sk.icd.heavenSmite=now+500;return;}
      const isStrong=t.tier==='boss'||t.tier==='elite',hpDmg=(isStrong?t.hp:t.hpmax)*v.hp;
      const capped=t.tier==='boss'?Math.min(hpDmg,ctx.base*v.bossPower):hpDmg;
      const amount=Math.max(ctx.base*v.minPower,capped),at=ctxFor({x:t.x,y:t.y});
      this.addZone(at,'heavenSmite',{look:'heavenSmite',shape:'circle',at:'self',r:v.radius,delay:v.delayMs,last:460,power:amount/Math.max(1,ctx.base),warn:true,tag:'smite'},{target:t,aug:true});
    });
    this.stepRoulettes(p,id,sk,mod,now,ctxFor,timed);
  },
  batch14Periodic(p,id,sk,mod,now,{ctxFor,timed}){
    const own=mod.own;
    if (own.endlessFreeze) timed('endlessFreeze',V.endlessFreeze.intervalMs,ctx=>{
      this.burst(p,ctx.state,mod,ctx.base,{kind:'slam',x:p.x,y:p.y},now,{scale:1});
    });
    if (own.miniBossFriend) {
      const v=V.miniBossFriend;
      timed('miniBossFriend',v.intervalMs,ctx=>{
        if (sk.miniKing?.until>now) {sk.icd.miniBossFriend=sk.miniKing.until;return;}
        const target=this.miniKingTarget(p,p,now);
        if (!target) {sk.icd.miniBossFriend=now+250;return;}
        sk.miniKing=this.addZone(ctx,'miniBossFriend',{look:'miniKing',shape:'circle',r:38,last:v.durationMs,tag:'miniKing'},
          {fx:true,ticksLeft:0,pursuitTarget:target,tech:0,readyAt:now});
      });
    }
    if (own.pacifistCounter) {
      const v=V.pacifistCounter,from=sk.quietFrom,moving=!!from&&Math.hypot(p.x-from.x,p.y-from.y)>.5;
      sk.quietFrom={x:p.x,y:p.y};
      if (sk.pacifistStart===undefined) sk.pacifistStart=now;
      const lastHurt=Math.max(sk.hurtAt??-Infinity,sk.pacifistStart);
      if (moving&&now-lastHurt>=v.quietMs&&this.icd(sk,'pacifist',v.intervalMs,now)) {
        const base=this.skillBase(p,mod,sk,now);
        this.enemies.filter(e=>!(e.spawnUntil>now)&&!(e.invulnUntil>now)&&e.hp>0&&!e.part&&near(e,p)<v.range+e.r).sort((a,b)=>near(a,p)-near(b,p)).slice(0,v.maxTargets).forEach(e=>{
          this.damageEnemy(e,Math.max(1,Math.round(base*v.power)),id,{flags:{aug:'pacifistCounter',shock:true,fromX:p.x,fromY:p.y}},now);
        });
      }
    }
  },
  batch15Periodic(p,id,sk,mod,now,{ctxFor,timed,every}){
    const own=mod.own,dt=Math.min(.15,Math.max(0,(now-(sk.b15At||now))/1000));
    sk.b15At=now;
    if (own.elasticArm) timed('elasticArm',V.elasticArm.intervalMs,ctx=>{
      const v=V.elasticArm,t=this.enemies.filter(e=>!(e.spawnUntil>now)&&!(e.invulnUntil>now)&&e.hp>0&&!e.part&&near(e,p)<v.range+e.r).sort((a,b)=>near(b,p)-near(a,p))[0];
      if (!t) {sk.icd.elasticArm=0;return;}
      const d=near(t,p)||1;
      ctx.dx=(t.x-p.x)/d;ctx.dy=(t.y-p.y)/d;
      this.addZone(ctx,'elasticArm',{look:'elasticArm',shape:'line',at:'self',follow:true,len:Math.min(v.range,d+t.r),w:v.width,
        every:v.extendMs,last:v.extendMs+v.retractMs,power:v.power,once:true,tag:'elastic'});
    });
    if (own.laserPointer&&Number.isFinite(p.sw_angle)) {
      const v=V.laserPointer,a=p.sw_angle,reach=(p.r||25)+(p.sw_r||0)+(p.sw_h||0)/2;
      const prevA=Number.isFinite(sk.laserAngle)?sk.laserAngle:a;
      const delta=((a-prevA+Math.PI)%(Math.PI*2)+Math.PI*2)%(Math.PI*2)-Math.PI;
      const steps=Math.max(1,Math.min(16,Math.ceil(Math.abs(delta)/0.04)));
      sk.laserAngle=a;
      const rehitMs=every(v.intervalMs),rehitKey=`laserPointer|${id}`;
      let base=0;
      for (const e of this.enemies) {
        if (e.hp<=0||e.spawnUntil>now) continue;
        const seen=e.zoneRehit||(e.zoneRehit={});
        if (now<(seen[rehitKey]||0)) continue;
        let hitDx=0,hitDy=0,hit=false;
        for (let s=0;s<=steps;s++) {
          const sa=prevA+delta*(s/steps),dx=-Math.sin(sa),dy=-Math.cos(sa);
          const shape={kind:'line',x:p.x+dx*reach,y:p.y+dy*reach,angle:Math.atan2(dy,dx),length:v.len,width:v.width};
          if (hazardTouches(shape,e.x,e.y,e.r)) {hit=true;hitDx=dx;hitDy=dy;break;}
        }
        if (!hit) continue;
        seen[rehitKey]=now+rehitMs;
        if (!base) base=this.skillBase(p,mod,sk,now);
        const dmg=Math.max(1,Math.round(base*v.power));
        this.damageEnemy(e,dmg,id,{impactX:hitDx,impactY:hitDy,flags:{aug:'laserPointer',tag:'laser',fromX:p.x+hitDx*reach,fromY:p.y+hitDy*reach}},now);
      }
    }
    if (own.gamblerChest) {
      const v=V.gamblerChest;
      this.orbs=this.orbs.filter(o=>o.kind!=='chest'||o.mystery||o.owner!==id||o.until>now);
      timed('gamblerChest',v.intervalMs,()=>{
        if (this.orbs.some(o=>o.kind==='chest'&&!o.mystery&&o.owner===id)) return;
        const a=this.random()*Math.PI*2,lim=rules.worldLimit(this.mode)-40;
        this.orbs.push({id:`o-${++this.sequence}`,kind:'chest',owner:id,x:Math.round(Math.max(-lim,Math.min(lim,p.x+Math.cos(a)*v.spawnDist))),y:Math.round(Math.max(-lim,Math.min(lim,p.y+Math.sin(a)*v.spawnDist))),r:22,xp:0,until:now+v.durationMs});
      });
    }
    if (own.bladeTempest&&sk.swept&&sk.swept.length) {
      const v=V.bladeTempest,dir=Math.sign(p.sw_speed)||1,lim=rules.worldLimit(this.mode);
      sk.swept=sk.swept.filter(eid=>{
        const e=this.byId(eid);
        if (!e||e.sweptUntil<=now) return false;
        if(e.spawnReadyAt>now)return true;
        const dx=e.x-p.x,dy=e.y-p.y,d=Math.hypot(dx,dy)||1,step=v.push*dt;
        e.x=Math.max(-lim+e.r,Math.min(lim-e.r,e.x+-dy/d*dir*step));e.y=Math.max(-lim+e.r,Math.min(lim-e.r,e.y+dx/d*dir*step));
        return true;
      });
    }
    if (own.tipFishing&&sk.hooked&&sk.hooked.length) {
      const v=V.tipFishing,keep=(p.r||25)+(p.sw_r||0)+(p.sw_h||0);
      sk.hooked=sk.hooked.filter(eid=>{
        const e=this.byId(eid);
        if (!e||e.hookedUntil<=now) return false;
        if(e.spawnReadyAt>now)return true;
        const dx=p.x-e.x,dy=p.y-e.y,d=Math.hypot(dx,dy)||1,step=Math.min(v.pullSpeed*dt,Math.max(0,d-keep-(e.r||0)));
        e.x+=dx/d*step;e.y+=dy/d*step;
        return true;
      });
    }
  },
  batch16Periodic(p,id,sk,mod,now,{timed}){
    const own=mod.own;
    if (own.enemyInfighting) timed('enemyInfighting',V.enemyInfighting.intervalMs,()=>{
      const v=V.enemyInfighting,list=this.enemies.filter(e=>e.hp>0&&!e.tier&&!e.part&&!e.parentId&&!e.fixed&&near(e,p)<v.range+e.r);
      if (list.length<2) {sk.icd.enemyInfighting=now+1000;return;}
      const n=Math.min(v.maxTargets,Math.ceil(list.length*v.share));
      for (let i=0;i<n;i++) {
        const e=list.splice(Math.floor(this.random()*list.length),1)[0];
        e.infightUntil=now+Math.round(v.durationMs*this.domScale(id,mod));e.infightBy=id;this.markDom(e,id,e.infightUntil,mod);
      }
    });
    if (own.gravityToy) timed('gravityToy',V.gravityToy.intervalMs,()=>{
      const a=this.random()*Math.PI*2;
      sk.gravToy={until:now+V.gravityToy.durationMs,dx:Math.cos(a),dy:Math.sin(a)};
    });
    if (own.mirrorRoom) timed('mirrorRoom',V.mirrorRoom.intervalMs,()=>{sk.mirrorUntil=now+V.mirrorRoom.durationMs;});
  },
  // ----- Synergy (set bonus) combat hooks -----
  summonSizeMult(mod,sk,now){
    const tier=mod&&mod.synergy&&mod.synergy.summoner||0;
    const base=tier>=4?(mod.summonSizeScale||1.25):1;
    const frenzy=tier>=9&&sk&&now<(sk.synSummonFrenzyUntil||0)?1.5:1;
    return base*frenzy;
  },
  summonDamageMult(mod,sk,now,e,ownerId){
    const tier=mod&&mod.synergy&&mod.synergy.summoner||0;
    if (tier<2) return 1;
    let m=mod.summonDamageScale;
    if (tier>=6&&e&&e.commandMarkUntil>now&&e.commandMarkBy===ownerId) m*=1.35;
    if (tier>=9&&sk&&sk.synSummonFrenzyUntil>now) m*=1.5;
    return m;
  },
  summonOf(id){
    const o=this.lastPlayers&&this.lastPlayers.find(p=>String(p._id)===id),st=this.attackState.get(id);
    return o?{mod:modifiers(o.augments),sk:st&&st.sk}:null;
  },
  summonSpeedMult(mod,sk,now){
    const tier=mod&&mod.synergy&&mod.synergy.summoner||0;
    const base=tier>=6?(mod.summonSpeedScale||1.25):1;
    const frenzy=tier>=9&&sk&&now<(sk.synSummonFrenzyUntil||0)?1.5:1;
    return base*frenzy;
  },
  onCritSynergy(credit,attacker,mod,e,info,now){
    const tier=mod&&mod.synergy&&mod.synergy.crit||0;
    if (tier<4||!attacker) return;
    const aug=info&&info.flags&&info.flags.aug;
    if (aug==='synCritNova'||aug==='synCritWave') return;
    const state=this.combatState(credit,attacker.lv||1),sk=this.sk(state);
    if (!(sk.critFocusUntil>now)) {
      const cd=tier>=6?2000:3000;
      if (now>=(sk.critStackAt||0)) {
        sk.critStackAt=now+cd;
        sk.critStacks=(sk.critStacks||0)+1;
        if (sk.critStacks>=4) {
          sk.critStacks=0;
          const dur=tier>=9?6000:4000;
          sk.critFocusUntil=now+dur;
          sk.flags.synCritFocus=dur;
          if (tier>=9) {
            const base=this.skillBase(attacker,mod,sk,now),r=340;
            const dmg=Math.max(1,Math.round(base*2.2*mod.critDamage));
            this.blasts.push({id:`synCrit-${++this.sequence}`,x:attacker.x,y:attacker.y,r,at:now,kind:'crit'});
            this.reward(credit).hits.push({id:`synCrit-${++this.sequence}`,x:attacker.x,y:attacker.y,damage:0,burst:'crit'});
            for (const o of [...this.enemies]) {
              if (o.hp>0&&Math.hypot(o.x-attacker.x,o.y-attacker.y)<r+(o.r||0)) {
                this.damageEnemy(o,dmg,credit,{critRolled:true,flags:{crit:true,aug:'synCritNova',shock:true,fromX:attacker.x,fromY:attacker.y}},now);
              }
            }
          }
        }
      }
    }
    if (tier>=6&&sk.critFocusUntil>now&&info&&info.sword&&this.icd(sk,'synCritWave',250,now)) {
      const ang=Number.isFinite(info.angle)?info.angle:(Number.isFinite(attacker.sw_angle)?attacker.sw_angle:0);
      const dx=-Math.sin(ang),dy=-Math.cos(ang);
      const ctx=this.ctxAt(attacker,credit,sk,mod,now,{x:attacker.x,y:attacker.y},dx,dy);
      this.addZone(ctx,'synCritWave',{look:'synCritWave',shape:'line',at:'self',len:460,w:64,power:0.9,once:true,tag:'synCritWave'},{aug:true});
    }
  },
  emitWindWave(player,id,sk,mod,now){
    const tier=mod&&mod.synergy&&mod.synergy.spinManiac||0;
    if (tier<4) return;
    const r=tier>=9?370:tier>=6?300:220;
    const power=tier>=9?2.2:tier>=6?1.6:1.1;
    const push=tier>=9?1200:tier>=6?900:0;
    const base=this.skillBase(player,mod,sk,now);
    this.zones.push({id:`z-${++this.sequence}`,owner:id,skill:'synWindWave',look:'synWindWave',tag:'windWave',shape:'circle',x:player.x,y:player.y,r,born:now,armAt:now,nextAt:now,ticksLeft:1,until:now+320,power,base,push,pushOut:true,windKnock:tier>=9,hitIds:new Set(),aug:true});
    if (tier>=6) {
      for (const s of this.projectiles) {
        if (s.owner!=='enemy'||s.until<=now||s.unblockable) continue;
        if (Math.hypot(s.x-player.x,s.y-player.y)<r+(s.r||8)) {
          this.clearShot(s,id,now);
          this.reward(id).hits.push({id:s.id,x:s.x,y:s.y,damage:0,deflect:true});
        }
      }
    }
  },
  onDemoExplosion(owner,p,mod,sk,at,r,power,now,extra){
    const tier=mod&&mod.synergy&&mod.synergy.demolitionist||0;
    if (tier<6||!p) return;
    const x=at.x,y=at.y;
    if (!(extra&&extra.demoEcho)&&!(extra&&extra.demoMega)) {
      const later=sk.later||(sk.later=[]);
      later.push({at:now+400,run:(t)=>{
        this.boom(owner,'synDemoEcho',{x,y},Math.max(40,Math.round(r*0.85)),power*0.55,t,{look:'synDemoEcho',demoEcho:true,noDemoScale:true,tag:'demoEcho'});
      }});
    }
    if (tier>=9&&!(extra&&extra.demoMega)) {
      sk.demoCount=(sk.demoCount||0)+1;
      if (sk.demoCount>=12) {
        sk.demoCount-=12;
        const stages=[{delay:0,rScale:0.72,pScale:0.7},{delay:180,rScale:0.9,pScale:0.9},{delay:360,rScale:1.1,pScale:1.15}];
        const radScale=1+((mod.explosionRadiusScale||1)-1)*0.5;
        const later=sk.later||(sk.later=[]);
        for (const st of stages) {
          const run=(t)=>{
            const mr=Math.round(300*st.rScale*radScale);
            this.blasts.push({id:`synMega-${++this.sequence}`,x,y,r:mr,at:t,kind:'mega'});
            this.boom(owner,'synDemoMega',{x,y},mr,2.0*st.pScale,t,{look:'synDemoMega',demoMega:true,noDemoScale:true,tag:'megaBlast'});
          };
          if (st.delay===0) run(now);
          else later.push({at:now+st.delay,run});
        }
      }
    }
  },
  applyDemoHit(e,z,mod,now){
    const tier=mod&&mod.synergy&&mod.synergy.demolitionist||0;
    if (tier<4||!(e.hp>0)) return;
    this.applyStatus(e,{slow:[0.7,2000]},now,z.owner,0);
    if (z.demoMega) {
      if (now>=(e.demoStunCd||0)) {
        e.demoStunCd=now+3000;
        this.applyStatus(e,{stun:1500},now,z.owner,0);
      }
    } else if (tier>=6&&now>=(e.demoStunCd||0)&&this.random()<0.3) {
      e.demoStunCd=now+3000;
      this.applyStatus(e,{stun:1000},now,z.owner,0);
    }
  },
  synergyTick(p,id,sk,mod,now,dt){
    const syn=mod&&mod.synergy;
    if (!syn) return;
    const every=ms=>this.noCooldown?Math.min(ms,4000):ms;
    // 2. 검의 공명 (6/9): extra blade volley + 9-tier overdrive
    if (syn.swordResonance>=6) {
      const srTier=syn.swordResonance;
      if (srTier>=9&&now>=(sk.synResonanceOverdriveAt||0)) {
        sk.synResonanceOverdriveAt=now+every(12000);
        sk.synResonanceOverdriveUntil=now+4000;
        sk.flags.synResonanceOverdrive=4000;
      }
      const over=srTier>=9&&now<(sk.synResonanceOverdriveUntil||0);
      const iv=over?2000:(srTier>=9?4000:6000);
      if (now>=(sk.synResonanceVolleyAt||0)&&sk.extraBladePoses&&sk.extraBladePoses.length) {
        const live=this.enemies.filter(e=>!(e.spawnUntil>now)&&!(e.invulnUntil>now)&&e.hp>0&&!e.part&&near(e,p)<760);
        if (live.length) {
          sk.synResonanceVolleyAt=now+every(iv);
          const poses=sk.extraBladePoses.slice(0,srTier>=9?14:10);
          for (const bp of poses) {
            const ox=bp.x??p.x,oy=bp.y??p.y,reach=(p.r||25)+(bp.sw_r||0);
            const bx=ox-Math.sin(bp.sw_angle||0)*reach,by=oy-Math.cos(bp.sw_angle||0)*reach;
            let best=null,bestD=Infinity;
            for (const e of live) {
              const d=Math.hypot(e.x-bx,e.y-by);
              if (d<bestD) {bestD=d;best=e;}
            }
            if (!best) continue;
            const d=bestD||1,dx=(best.x-bx)/d,dy=(best.y-by)/d;
            const ctx=this.ctxAt(p,id,sk,mod,now,{x:bx,y:by},dx,dy);
            this.addZone(ctx,'synResonance',{look:'synResonance',shape:'line',at:'self',len:420,w:42,power:srTier>=9?1.0:0.75,once:true,first:srTier<9,tag:'synResonanceBolt'},{aug:true});
          }
        }
      }
    }
    // 3. 소환사 (9): 총공격 호령 (giant frenzy + end soul pulse)
    if (syn.summoner>=9) {
      if (sk.synSummonFrenzyActive&&now>=(sk.synSummonFrenzyUntil||0)) {
        sk.synSummonFrenzyActive=false;
        const spots=[];
        for (const z of this.zones) {
          if (spots.length>=10) break;
          if (z.owner===id&&z.until>now&&isSummonZone(z)) spots.push({x:z.x,y:z.y});
        }
        for (const d of [...this.decoys,...this.tamedVariants]) {
          if (spots.length>=10) break;
          if (d.owner===id&&d.until>now&&d.hp>0) spots.push({x:d.x,y:d.y});
        }
        if (sk.summonPoses&&now-(sk.summonPosesAt||0)<1200) {
          for (const sp of sk.summonPoses) {
            if (spots.length>=10) break;
            spots.push(sp);
          }
        }
        for (const at of spots) this.boom(id,'synSummonPulse',at,200,1.2,now,{look:'synSummonPulse',tag:'soulPulse'});
      }
      if (now>=(sk.synSummonFrenzyAt||0)) {
        sk.synSummonFrenzyAt=now+every(10000);
        sk.synSummonFrenzyUntil=now+4000;
        sk.synSummonFrenzyActive=true;
        sk.flags.synSummonFrenzy=4000;
      }
    }
    // 4. 회전광 (9): 폭풍의 화신 spin speed surge
    if (syn.spinManiac>=9&&now>=(sk.synSpinOverdriveAt||0)) {
      sk.synSpinOverdriveAt=now+every(10000);
      sk.synSpinOverdriveUntil=now+3000;
      sk.flags.synSpinOverdrive=3000;
    }
    // 5. 폭주족 (4/6/9): move distance shockwave, wind barrier, Runner's High
    if (syn.speedDemon>=4) {
      const sdTier=syn.speedDemon;
      const moved=sk.sdLastX!=null?Math.min(350,Math.hypot(p.x-sk.sdLastX,p.y-sk.sdLastY)):0;
      sk.sdLastX=p.x;sk.sdLastY=p.y;
      if (moved>0) {
        sk.sdStepAcc=(sk.sdStepAcc||0)+moved;
        if (sk.sdStepAcc>=650) {
          sk.sdStepAcc%=650;
          const high=sdTier>=9&&now<(sk.synRunnersHighUntil||0);
          const baseR=sdTier>=6?240:180,baseP=sdTier>=6?1.35:0.9;
          const r=Math.round(baseR*(high?1.6:1)),power=baseP*(high?1.8:1);
          this.zones.push({id:`z-${++this.sequence}`,owner:id,skill:'synSpeedWave',look:'synSpeedWave',tag:high?'runnersHighWave':'speedWave',shape:'circle',x:p.x,y:p.y,r,born:now,armAt:now,nextAt:now,ticksLeft:1,until:now+300,power,base:this.skillBase(p,mod,sk,now),hitIds:new Set(),aug:true});
        }
        if (sdTier>=6&&!sk.sdWardReady) {
          sk.sdWardAcc=(sk.sdWardAcc||0)+moved;
          if (sk.sdWardAcc>=2200&&now>=(sk.sdWardCd||0)) {
            sk.sdWardAcc=0;sk.sdWardReady=true;sk.sdWardCd=now+6000;
            sk.flags.synWindWard=1;
            this.reward(id).hits.push({id:`windWard-${++this.sequence}`,x:p.x,y:p.y,damage:0,blocked:true});
          }
        }
        if (sdTier>=9&&!(sk.synRunnersHighUntil>now)) {
          sk.sdHighAcc=(sk.sdHighAcc||0)+moved;
          if (sk.sdHighAcc>=5500) {
            sk.sdHighAcc=0;
            sk.synRunnersHighUntil=now+5000;
            sk.flags.synRunnersHigh=5000;
          }
        }
      }
    }
    // 6. 거신 (9): 거신의 강림 ultra-giant surge
    if (syn.titan>=9&&now>=(sk.synTitanGiantAt||0)) {
      sk.synTitanGiantAt=now+every(12000);
      sk.synTitanGiantUntil=now+4000;
      sk.flags.synTitanGiant=4000;
    }
    // 9. 시간술사 (6+): accelerate server-side skill & spell cooldowns during 시간 왜곡
    if (syn.chronomancer>=6&&now<(sk.synChronoUntil||0)) {
      const shave=dt*500;
      const st=this.attackState.get(id);
      for (const sid of cooldownSync.collectEquippedIds(p,sk,st,rules)) {
        cooldownSync.shaveServerCooldown(st,sk,p,mod,sid,{ms:shave},now,rules,V);
      }
      if (sk.parryReadyAt>now) sk.parryReadyAt=Math.max(now,sk.parryReadyAt-shave);
    }
    const accelRate=cooldownSync.effectiveAccelRate(sk,mod,p,now,rules,V);
    if (accelRate>1&&sk.parryReadyAt>now) {
      sk.parryReadyAt=Math.max(now,sk.parryReadyAt-dt*1000*(accelRate-1));
    }
    // 10. 지배자 (9): 절대 지배 viewport bind/stun + forced domination
    if (syn.dominator>=9&&now>=(sk.synDomBindAt||0)) {
      sk.synDomBindAt=now+every(12000);
      this.zones.push({id:`z-${++this.sequence}`,owner:id,skill:'synDomBind',look:'synDomBind',tag:'domBind',shape:'circle',x:p.x,y:p.y,r:750,born:now,armAt:now,nextAt:now,ticksLeft:0,until:now+550,power:0,hitIds:new Set(),aug:true});
      for (const e of this.enemies) {
        if (!(e.hp>0)||e.part||near(e,p)>750+(e.r||0)) continue;
        if (e.tier==='boss') {
          e.skSlow=Math.min(e.skSlow&&e.skSlowUntil>now?e.skSlow:1,0.45);
          e.skSlowUntil=Math.max(e.skSlowUntil||0,now+1500);
        } else {
          e.stunUntil=Math.max(e.stunUntil||0,now+1500);
          e.rootedBy=id;e.rootedUntil=Math.max(e.rootedUntil||0,now+1500);
        }
        e.dominatedUntil=Math.max(e.dominatedUntil||0,now+3000);
      }
    }
    this.synergyExtraTick(p,id,sk,mod,now,dt);
    // 11. 불굴 (4/6/9): 철벽 충전 shield + stacks -> 철벽 파동 / 금강불괴 / 불굴의 요새
    if (syn.resolve>=4) {
      const rTier=syn.resolve;
      const rv=resolveVals(rTier),iv=rv.intervalMs;
      if (sk.synResolveAt===undefined) sk.synResolveAt=now+every(iv);
      if (now>=sk.synResolveAt) {
        sk.synResolveAt=now+every(iv);
        this.giveShield({sk,player:p,now},H(p)*rv.shieldPct,rv.shieldMs);
        sk.synResolveStacks=(sk.synResolveStacks||0)+1;
        if (sk.synResolveStacks>=rv.stacksNeeded) {
          sk.synResolveStacks=0;
          const r=rv.waveRadius,power=rv.wavePower,push=rv.wavePush;
          const base=this.skillBase(p,mod,sk,now);
          this.zones.push({id:`z-${++this.sequence}`,owner:id,skill:'synResolveWave',look:'synResolveWave',tag:'resolveWave',shape:'circle',x:p.x,y:p.y,r,born:now,armAt:now,nextAt:now,ticksLeft:1,until:now+360,power,base,push,pushOut:true,hitIds:new Set(),aug:true});
          if (rTier>=6) {
            for (const s of this.projectiles) {
              if (s.owner!=='enemy'||s.until<=now||s.unblockable) continue;
              if (Math.hypot(s.x-p.x,s.y-p.y)<r+(s.r||8)) {
                s.until=0;
                this.reward(id).hits.push({id:s.id,x:s.x,y:s.y,damage:0,deflect:true});
              }
            }
          }
          if (rTier>=9) {
            const until=now+rv.invulnerableMs;
            this.invulnerableUntil.set(id,Math.max(this.invulnerableUntil.get(id)||0,until));
            p.invulnerableUntil=Math.max(p.invulnerableUntil||0,until);
            sk.flags.synResolveInvuln=rv.invulnerableMs;
            this.zones.push({id:`z-${++this.sequence}`,owner:id,skill:'synResolveAegis',look:'synResolveAegis',tag:'resolveAegis',shape:'circle',x:p.x,y:p.y,r:rv.ringRadius,follow:true,born:now,armAt:now,nextAt:now,every:350,ticksLeft:9,until,power:rv.ringPower,base,push:rv.ringPush,pushOut:true,hitIds:new Set(),aug:true});
          }
        }
      }
    }
  },
  isFireDamage(info){
    const f=info&&info.flags;
    if (!f) return false;
    return !!(f.burn||f.fire||FIRE_DAMAGE_SOURCES.has(f.skill)||FIRE_DAMAGE_SOURCES.has(f.aug));
  },
  pyroTick(now,dt){
    let pillars=0;
    for (const e of this.enemies) {
      if (!(e.hp>0)||!(e.burnUntil>now)) {
        if (e.pyroHeat||e.overheated) {e.pyroHeat=0;e.overheated=false;}
        continue;
      }
      const owner=e.burnBy&&this.playerInfo.get(e.burnBy);
      const mod=owner&&modifiers(owner.augments);
      const tier=mod&&mod.synergy&&mod.synergy.pyromancer||0;
      if (tier<4) {
        if (e.pyroHeat||e.overheated) {e.pyroHeat=0;e.overheated=false;}
        continue;
      }
      const rate=tier>=6?0.3:0.15,cap=tier>=9?1.2:0.6;
      e.pyroHeat=Math.min(cap,(e.pyroHeat||0)+rate*dt);
      if (tier>=6&&e.pyroHeat>=0.6) e.overheated=true;
      if (tier>=9&&e.overheated&&pillars<6&&now>=(e.solarPillarAt||0)) {
        pillars++;
        e.solarPillarAt=now+(this.noCooldown?2500:4000);
        const st=this.attackState.get(e.burnBy),sk=st&&this.sk(st);
        if (sk) {
          const base=this.skillBase(owner,mod,sk,now);
          this.zones.push({id:`z-${++this.sequence}`,owner:e.burnBy,skill:'synSolarPillar',look:'synSolarPillar',tag:'solarPillar',shape:'circle',x:e.x,y:e.y,r:150,born:now,armAt:now,nextAt:now,ticksLeft:1,until:now+420,power:1.5,base,fire:true,status:{burn:[0.35,3000]},hitIds:new Set(),aug:true});
        }
      }
    }
  },
  onChronoCast(player,id,sk,mod,now){
    const tier=mod&&mod.synergy&&mod.synergy.chronomancer||0;
    if (tier<4) return;
    const need=tier>=6?15:20;
    sk.chronoCasts=(sk.chronoCasts||0)+1;
    if (sk.chronoCasts<need) return;
    sk.chronoCasts=0;
    const dur=4000;
    sk.synChronoUntil=now+dur;
    sk.flags.synChrono=dur;
    if (tier>=9) {
      sk.refunds.push({allSkills:true,pct:0.5});
      cooldownSync.applyServerRefunds(this.attackState.get(id),sk,player,mod,now,rules,V);
    }
  },
  onDomHit(e,credit,attacker,mod,info,now){
    if (!mod||!(mod.synergy&&mod.synergy.dominator>=6)||!(now<(e.dominatedUntil||0))) return;
    const f=info&&info.flags;
    if (f&&(f.burn||f.bleed||f.aug==='synDomPulse')) return;
    e.domHits=(e.domHits||0)+1;
    if (e.domHits<5) return;
    e.domHits=0;
    const st=this.attackState.get(credit),sk=st&&this.sk(st);
    if (!sk) return;
    const base=this.skillBase(attacker,mod,sk,now);
    this.zones.push({id:`z-${++this.sequence}`,owner:credit,skill:'synDomPulse',look:'synDomPulse',tag:'domPulse',shape:'circle',x:e.x,y:e.y,r:180,born:now,armAt:now,nextAt:now,ticksLeft:1,until:now+340,power:0.8,base,pull:200,domPulse:true,hitIds:new Set(),aug:true});
  },
  onResolveBlock(id,sk,mod,now){
    if (!mod||!(mod.synergy&&mod.synergy.resolve>=4)||!sk||!sk.synResolveAt) return;
    if (this.icd(sk,'synResolveRefund',500,now)) {
      const rv=resolveVals(mod.synergy.resolve);
      sk.synResolveAt=Math.max(now,sk.synResolveAt-rv.intervalMs*rv.blockRefund);
    }
  },
  onImmortalHeal(p,mod,amount,now){
    const tier=mod&&mod.synergy&&mod.synergy.immortal||0;
    if (tier<4||!(amount>0)) return;
    const id=String(p._id),st=this.attackState.get(id);
    if (!st) return;
    const sk=this.sk(st);
    const skip=Math.min(amount,sk.immortalWaveHeal||0);
    if (skip>0) sk.immortalWaveHeal=Math.max(0,(sk.immortalWaveHeal||0)-skip);
    const counted=amount-skip;
    if (!(counted>0)) return;
    const threshold=Math.max(1,H(p)*0.15);
    sk.immortalHealAcc=(sk.immortalHealAcc||0)+counted;
    if (sk.immortalHealAcc>=threshold&&this.icd(sk,'synLifeWave',350,now)) {
      sk.immortalHealAcc=Math.min(threshold*2,sk.immortalHealAcc-threshold);
      const r=tier>=9?360:tier>=6?300:220;
      const power=tier>=9?1.6:tier>=6?1.3:0.9;
      const status=tier>=6?{slow:[0.7,2000]}:null;
      const base=this.skillBase(p,mod,sk,now);
      this.zones.push({id:`z-${++this.sequence}`,owner:id,skill:'synLifeWave',look:'synLifeWave',tag:'lifeWave',shape:'circle',x:p.x,y:p.y,r,born:now,armAt:now,nextAt:now,ticksLeft:1,until:now+360,power,base,status,hitIds:new Set(),aug:true,lifeWaveHeal:tier>=9});
      if (tier>=9) {
        this.giveShield({sk,player:p,now},H(p)*0.15,4000);
        const later=sk.later||(sk.later=[]);
        later.push({at:now+300,run:(t)=>{
          const cur=this.playerInfo.get(id)||p;
          if (!(cur.hp>0)) return;
          this.zones.push({id:`z-${++this.sequence}`,owner:id,skill:'synLifeWave',look:'synLifeWave',tag:'lifeWave',shape:'circle',x:cur.x,y:cur.y,r,born:t,armAt:t,nextAt:t,ticksLeft:1,until:t+380,power,base:this.skillBase(cur,mod,sk,t),status,hitIds:new Set(),aug:true,lifeWaveHeal:true});
        }});
      }
    }
  },
});
function install(Arena,shared){Object.assign(Arena.prototype,methods(shared));}
module.exports={install};
