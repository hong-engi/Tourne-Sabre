// Zones: creation, per-tick stepping, hits, statuses and knockback.
// Installed onto EnemyArena.prototype by skillEngine.js, which injects the shared helpers.
const rules=require('../../../frontend/src/gameRules');
const {hazardTouches}=require('../../../frontend/src/hazardGeometry');
const {clampArenaPoint,firstCircleHit}=require('../../../frontend/src/arenaGeometry');
const {modifiers,stats}=rules,V=rules.AUGMENT_VALS;
const QUIET_PHASES=new Set(['hunt','recover','stunned','rest','cooled','exposed','open','closed','slow']);
function piercingNeedle(z,mod) {
  return mod?.own.piercingNeedles&&z.skill==='needleRain'&&z.shape==='line'&&!z.copy&&(!z.aug||z.tag==='needleBack'||z.rain);
}
// 방벽의 숨결·검벽 흡수: each block by one cast of 검벽 shaves its cooldown, up to a cap per cast.
function wallBlockRefund(w,sk,mod,shot){
  if (!sk||!mod) return;
  const r=sk.wallBlockRefund&&sk.wallBlockRefund.group===w.group?sk.wallBlockRefund:(sk.wallBlockRefund={group:w.group,pct:0,ms:0});
  if (mod.own.wallShelter&&r.pct<V.wallShelter.maxRefund) {r.pct+=V.wallShelter.perBlockRefund;sk.refunds.push({id:'swordWall',pct:V.wallShelter.perBlockRefund});}
  if (shot&&mod.own.wallAbsorb&&r.ms<V.wallAbsorb.maxRefundMs) {r.ms+=V.wallAbsorb.refundMs;sk.refunds.push({id:'swordWall',ms:V.wallAbsorb.refundMs});}
}
// Direct cuts that use zone geometry. Player blade poses are handled by attack().
const SWORD_ZONE_SKILLS=new Set(['comboIaidoDash','comboIaidoSpin','dashSquad','highwayDash','blinkPinball','thousandSpears','rethrust','piercingExecute','comboThrustDash','comboThrustBoomerang','boomerangSplit','boomerangHover']);
function isSwordZone(z){
  if (z.copy||z.source) return false;
  if (z.skill==='iaido') return !z.tag||z.tag==='iaidoChain'||z.tag==='iaidoBlink';
  if (z.skill==='crossScar') return !!z.crossCast;
  if (z.skill==='blink') return z.tag==='e02';
  if (z.skill==='thrust') return z.tag==='thrustBack';
  if (z.skill==='boomerang') return z.tag==='boomTether';
  return SWORD_ZONE_SKILLS.has(z.skill);
}
function miniKingLeashDistance(z,owner,dx,dy){
  const x=z.x-owner.x,y=z.y-owner.y,r=V.miniBossFriend.leashRadius;
  const along=x*dx+y*dy,across=x*dy-y*dx;
  return Math.max(0,Math.sqrt(Math.max(0,r*r-across*across))-along);
}
// 검벽: bosses walk through but are slowed (not in the swordWall vals).
const WALL_BOSS_SLOW=.7,WALL_BOSS_SLOW_MS=1500;
// Playtest: a boss crossing the wall took the contact damage every tick.
const WALL_BOSS_HIT_MS=3000;
const WALL_HIT_MS=400;
function zoneShape(z){return {kind:z.shape==='ring'?'circle':z.shape,x:z.x,y:z.y,r:z.r,angle:z.angle,length:z.len,width:z.w,spread:z.spread};}
function touches(z,e){
  if (z.sweepFrom) {
    return firstCircleHit(z.sweepFrom.x,z.sweepFrom.y,z.x,z.y,e.x,e.y,z.r+(e.r||20))!==null;
  }
  if (z.flight&&z.landed&&z.shape==='circle') return Math.hypot(e.x-z.x,e.y-z.y)<=z.r+(e.r||20)+1e-7;
  if (!hazardTouches(zoneShape(z),e.x,e.y,e.r||20,0)) return false;
  if (z.ring) return Math.hypot(e.x-z.x,e.y-z.y)>z.r-z.ring-(e.r||20);
  if (z.crossW) {
    const dx=e.x-z.x,dy=e.y-z.y;
    return Math.min(Math.abs(dx-dy),Math.abs(dx+dy))*Math.SQRT1_2<=z.crossW/2+(e.r||20);
  }
  if (z.tri) {
    // Equilateral triangle with circumradius z.r and a corner toward z.angle: each edge sits z.r/2 from the centre.
    const dx=e.x-z.x,dy=e.y-z.y;
    for (let k=0;k<3;k++) {
      const a=(z.angle||0)+Math.PI/3+k*2*Math.PI/3;
      if (dx*Math.cos(a)+dy*Math.sin(a)>z.r/2+(e.r||20)) return false;
    }
  }
  return true;
}

const SWORD_WIND_SKILLS=new Set([
  'voidSlash','comboThrustBoomerang','endlessCombo','mirrorRoom','spinBoomerang',
  'energyRelease','waveShot','clockHands','galeResonance','reverseWindBlade',
  'retreatGust','stormTrail','crescent','giantCritWave','igniteFlameWave',
  'centrifugalThrow','returningFlames','phoenix','twinResonanceWave','turretSupportFire',
  'wallBladeVolley','parryVortexBlade','decoyEchoPuppet','veilBladeBarrage','iaidoSpiritBomb',
]);
const SWORD_WIND_TAGS=new Set([
  'giantCritWave','igniteFlameWave','twinResWave','wallVolley','parryVortex',
  'decoyEcho','veilBarrage','galeResonance','phoenix','crescent','windBlade',
]);
function isSwordWindZone(z){
  if (!z||z.tag==='swordWindGold'||z.skill==='swordWind') return false;
  if (SWORD_WIND_SKILLS.has(z.skill)||SWORD_WIND_TAGS.has(z.tag)) return true;
  if (z.skill==='iaido'&&z.spiritBomb) return true;
  return z.look==='crescent'||z.look==='windBlade'||z.look==='waveShot'||z.look==='phoenix';
}

const methods=({QWER,def,H,near,isSummonZone,crossedWall})=>({
  applySwordWind(z,owner,now){
    z._swDone=true;
    if (!owner||!isSwordWindZone(z)) return;
    const mod=modifiers(owner.augments),tier=mod.synergy&&mod.synergy.swordWind||0;
    if (tier<2) return;
    const dmgScale=tier>=4?1.40:1.25,sizeScale=tier>=4?1.30:1.20;
    z.power=(z.power||0)*dmgScale;
    if (z.shape==='line') {
      if (z.w>0) z.w=Math.round(z.w*sizeScale);
      if (z.len>0) z.len=Math.round(z.len*sizeScale);
      if (z.travelLeft>0) {
        z.travelLeft=Math.round(z.travelLeft*sizeScale);
        if (z.drift>0) z.until=Math.max(z.until,z.armAt+Math.ceil(z.travelLeft/z.drift*1000)+250);
      }
    } else if (z.r>0) {
      z.r=Math.round(z.r*sizeScale);
    }
    if (tier<4||!this.attackState) return;
    const st=this.attackState.get(z.owner),sk=st&&st.sk;
    if (!sk) return;
    if (sk._swLastAt===now&&sk._swLastSkill===z.skill) return;
    sk._swLastAt=now;sk._swLastSkill=z.skill;
    sk.swordWindCasts=(sk.swordWindCasts||0)+1;
    if (sk.swordWindCasts%4!==0) return;
    const foes=this.enemies.filter(e=>e.hp>0&&!(e.spawnUntil>now)&&!(e.invulnUntil>now))
      .sort((a,b)=>Math.hypot(a.x-owner.x,a.y-owner.y)-Math.hypot(b.x-owner.x,b.y-owner.y));
    const t=foes[0],ang=t?Math.atan2(t.y-owner.y,t.x-owner.x):(z.angle||0);
    const dx=Math.cos(ang),dy=Math.sin(ang);
    const ctx={id:z.owner,player:owner,mod,sk,now,pos:{x:owner.x,y:owner.y},origin:{x:owner.x,y:owner.y},dx,dy,base:z.base||this.skillBase(owner,mod,sk,now)};
    this.addTravelingLine(ctx,'swordWind',{look:'windBladeGold',length:520,width:110,speed:1250,power:1.6,tag:'swordWindGold'},{aug:true,_swDone:true});
  },
  boom(owner,skill,at,r,power,now,extra){
    const p=this.playerInfo.get(owner);
    if (!p) return null;
    const mod=modifiers(p.augments),sk=this.sk(this.combatState(owner,p.lv||1));
    const demo=mod.synergy&&mod.synergy.demolitionist||0;
    const scaleR=demo>=2&&!(extra&&extra.noDemoScale)?mod.explosionRadiusScale:1;
    const scaleD=demo>=2&&!(extra&&extra.noDemoScale)?mod.explosionDamageScale:1;
    const rFinal=Math.round(r*scaleR),pFinal=power*scaleD;
    const z=Object.assign({id:`z-${++this.sequence}`,owner,skill,shape:'circle',x:at.x,y:at.y,r:rFinal,born:now,armAt:now,nextAt:now,ticksLeft:1,until:now+300,power:pFinal,base:this.skillBase(p,mod,sk,now),hitIds:new Set(),aug:true,isExplosion:true},extra||{});
    this.zones.push(z);
    if (demo>=6) this.onDemoExplosion(owner,p,mod,sk,at,rFinal,pFinal,now,extra);
    return z;
  },
  demoMods(owner){
    const p=this.playerInfo.get(owner);
    if (!p) return null;
    const mod=modifiers(p.augments),tier=mod.synergy&&mod.synergy.demolitionist||0;
    if (tier<2) return null;
    return {p,mod,tier,dScale:mod.explosionDamageScale,rScale:mod.explosionRadiusScale,sk:this.sk(this.combatState(owner,p.lv||1))};
  },
  demoBlast(z,now,echo=true){
    const d=z&&this.demoMods(z.owner);
    if (!d) return z;
    const line=z.shape==='line';
    if (line) {z.len=Math.round(z.len*d.rScale);z.w=Math.round(z.w*d.rScale);}
    else z.r=Math.round(z.r*d.rScale);
    z.power*=d.dScale;z.isExplosion=true;
    if (echo&&d.tier>=6) {
      if (z.flight||z.followOwner) z.demoDefer=true;
      else this.onDemoExplosion(z.owner,d.p,d.mod,d.sk,line?{x:z.x+Math.cos(z.angle||0)*z.len/2,y:z.y+Math.sin(z.angle||0)*z.len/2}:{x:z.x,y:z.y},line?Math.round(z.len/2):z.r,z.power,z.armAt||now,null);
    }
    return z;
  },
  zoneAt(ctx,f){
    const {dx,dy,pos,origin}=ctx;
    let x=pos.x,y=pos.y;
    if (f.at==='origin') {x=origin.x;y=origin.y;}
    if (f.at==='point') {x+=dx*(f.off||0);y+=dy*(f.off||0);}
    if (f.at==='nearest') {
      const t=this.enemies.filter(e=>!(e.spawnUntil>ctx.now)&&!(e.invulnUntil>ctx.now)&&e.hp>0&&Math.hypot(e.x-pos.x,e.y-pos.y)<(f.range||300)+e.r)
        .sort((a,b)=>Math.hypot(a.x-pos.x,a.y-pos.y)-Math.hypot(b.x-pos.x,b.y-pos.y))[0];
      if (!t) return null;
      return {x:t.x,y:t.y,target:t};
    }
    if (f.at==='nearestPoint') {
      if (!ctx._nearestPoint) {
        const t=this.enemies.filter(e=>!(e.spawnUntil>ctx.now)&&!(e.invulnUntil>ctx.now)&&e.hp>0&&Math.hypot(e.x-pos.x,e.y-pos.y)<(f.range||460)+e.r)
          .sort((a,b)=>Math.hypot(a.x-pos.x,a.y-pos.y)-Math.hypot(b.x-pos.x,b.y-pos.y))[0];
        ctx._nearestPoint=t?{x:t.x,y:t.y}:{x:pos.x+dx*(f.off||160),y:pos.y+dy*(f.off||160)};
      }
      x=ctx._nearestPoint.x;y=ctx._nearestPoint.y;
    }
    if (f.side) {x+=-dy*f.side;y+=dx*f.side;}
    return {x,y};
  },
  addZone(ctx,skill,f,extra){
    const at=this.zoneAt(ctx,f);if (!at) return null;
    const angle=Math.atan2(ctx.dy,ctx.dx)+(f.angle||0);
    if (f.centered&&f.len) {at.x-=Math.cos(angle)*f.len/2;at.y-=Math.sin(angle)*f.len/2;}
    const delay=f.delay||0,ticks=f.ticks||1,every=f.every||0;
    const z=Object.assign({id:`z-${++this.sequence}`,owner:ctx.id,skill,look:f.look,tag:f.tag,shape:f.shape,x:at.x,y:at.y,angle,centered:f.centered,len:f.len,w:f.w,r:f.r,spread:f.spread,ring:f.ring,
      born:ctx.now,armAt:ctx.now+delay,nextAt:ctx.now+delay,every,ticksLeft:f.bounce?0:ticks,until:ctx.now+Math.max(delay+every*(ticks-1)+250,f.last?delay+f.last:0),
      power:f.power||0,base:ctx.base,status:f.status,pull:f.pull,low:f.low,mark:f.mark,first:f.first,follow:f.follow&&!ctx.source,drift:f.drift,dirX:f.flight&&f.angle?Math.cos(angle):ctx.dx,dirY:f.flight&&f.angle?Math.sin(angle):ctx.dy,
      scarSweep:f.scarSweep,crossStrokes:f.crossStrokes,
      flight:f.flight?{...f.flight,traveled:0}:null,bounce:f.bounce?{speed:f.bounce.speed,left:f.bounce.max,rehitMs:f.bounce.rehitMs,pierce:!!f.bounce.pierce,hitAt:new Map(),rehit:new Map()}:null,push:f.push,goldDrop:f.goldDrop,source:ctx.source,once:f.once,hitIds:new Set(),warn:f.warn,red:!!f.red,spiritBomb:!!f.spiritBomb,target:at.target},extra||{});
    if(f.scarIndex!=null){
      const center=ctx._nearestPoint||ctx.pos,dx=center.x-ctx.pos.x,dy=center.y-ctx.pos.y;
      const aim=dx||dy?Math.atan2(dy,dx):Math.atan2(ctx.dy,ctx.dx);
      z.scarReverse=(Math.sin(angle-aim)>0)!==(f.scarIndex%2===1);
      if(f.crossStrokes)z.crossSwing=aim;
      if(f.tag!=='scarEcho')z.crossCast=ctx.crossCast||(ctx.crossCast={hits:new Map()});
    }
    if(z.skill==='iaido'&&z.look==='iaido'&&z.shape==='line'&&!z.spiritBomb&&ctx.mod.own.horizon)z.horizonCut=true;
    if (z.look==='needleRain'&&z.shape==='line'&&!z.target) {
      z.needleFlight=true;
      z.once=true;
    }
    this.zones.push(z);
    // The repeating zone draws the same stroke from the initial strike onward.
    if(f.scarId!=null&&f.tag!=='scarEcho') z.hideScarStroke=true;
    this.batch22Zone(z,ctx,f);
    this.batch25Zone(z,ctx,f);
    this.batch27Zone(z,ctx,f);
    if (this.zones.length>400) this.zones.splice(0,this.zones.length-400);
    return z;
  },
  addTravelingLine(ctx,skill,{look,length,width,speed,power,delay=0,tag},extra){
    return this.addZone(ctx,skill,{look,shape:'line',at:'self',len:length,w:width,drift:speed,delay,
      last:length/speed*1000+250,power,once:true,tag},{travelLeft:length,ticksLeft:0,...extra});
  },
  rescarCut(z,e,now){
    const v=V.rescar;
    this.spawnCrossStrokes(z.owner,e.x,e.y,z.base,(z.power||0)*v.power,now,'rescar',{
      angles:[z.angle||0,(z.angle||0)+Math.PI/2],len:z.len||220,w:z.w,delay:v.delayMs,once:true});
  },
  addRenderZone(skill,tag,at,now,duration,extra){
    const z=Object.assign({id:`r-${++this.sequence}`,owner:null,skill,tag,x:at.x,y:at.y,born:now,until:now+duration},extra||{});
    const zones=this.renderZones||(this.renderZones=[]);
    zones.push(z);
    if(zones.length>80)zones.splice(0,zones.length-80);
    return z;
  },
  // Enemy hits aimed at a decoy wear it down instead of reaching a player.
  decoyDamage(damage,now){
    const out=[];
    for (const ev of damage) {
      const m=/^decoy-(.+)$/.exec(String(ev.id));
      if (!m) {out.push(ev);continue;}
      const d=this.decoys.find(x=>x.id===m[1]);
      if (!d||d.hp<=0) continue;
      const owner=this.lastPlayers.find(p=>String(p._id)===d.owner),mod=owner?modifiers(owner.augments):null;
      const dmgAmt=mod&&mod.own.decoyIronStuffing?Math.round((ev.amount||0)*(1-V.decoyIronStuffing.decoyGuard)):(ev.amount||0);
      d.hp=Math.max(0,d.hp-dmgAmt);
      if (d.hp>0&&dmgAmt>0&&owner&&mod&&mod.own.decoyFireworks) {
        d.fwHits=(d.fwHits||0)+1;
        if (d.fwHits>=V.decoyFireworks.hitsToProc&&now>=(d.fwAt||0)) {
          d.fwHits=0;d.fwAt=now+V.decoyFireworks.icdMs;
          const v=V.decoyFireworks,state=this.combatState(d.owner,owner.lv||1),sk=this.sk(state);
          this.zones.push(this.demoBlast({id:`z-${++this.sequence}`,owner:d.owner,skill:'decoy',look:'fireworkBlade',tag:'decoyFireworks',shape:'circle',x:d.x,y:d.y,r:v.radius,born:now,armAt:now,nextAt:now,ticksLeft:1,until:now+260,power:v.power,base:this.skillBase(owner,mod,sk,now),fire:true,status:{burn:[v.burnPower,v.burnMs]},hitIds:new Set(),aug:true},now));
        }
      }
      if (d.hp<=0) {
        const prevUntil=d.until;
        d.until=now;
        if (owner&&mod) this.batch35DecoyBreak(d,owner,mod,now,prevUntil);
        if (owner&&mod&&mod.own.decoyRecycle&&!d.flag&&!d.mirror) {
          const state=this.combatState(d.owner,owner.lv||1),sk=this.sk(state);
          if (this.icd(sk,'decoyRecycle',V.decoyRecycle.icdMs,now)) {
            const hpMax=H(owner),amt=Math.round(hpMax*V.decoyRecycle.healPct*(mod.healScale||1));
            if (amt>0) sk.pendingHeal=(sk.pendingHeal||0)+amt;
            sk.refunds.push({id:'decoy',pct:V.decoyRecycle.breakRefund});
          }
        }
        if (owner&&mod.own.trojanHorse&&!d.scarecrow) this.trojanSpawn(d,owner,mod,now);
        if (owner&&mod.own.comboDecoyTurret&&!d.scarecrow&&!d.flag&&!d.mirror) this.batch27DecoyTurret(d,owner,mod,now);
        if (owner&&mod.own.xD04) {
          const state=this.combatState(d.owner,owner.lv||1),sk=this.sk(state);
          this.zones.push(this.demoBlast({id:`z-${++this.sequence}`,owner:d.owner,skill:'decoy',look:'decoyFinalBlast',tag:'fake',shape:'circle',x:d.x,y:d.y,r:V.xD04.radius,born:now,armAt:now,nextAt:now,ticksLeft:1,until:now+300,power:V.xD04.power,base:this.skillBase(owner,mod,sk,now),status:{slow:[V.xD04.slow,V.xD04.slowMs]},hitIds:new Set()},now));
        }
      }
    }
    return out;
  },
  // ----- zones, walls, decoys -----
  wallDamageBonus(player,now,sword){
    const id=String(player._id),state=this.attackState.get(id),sk=state&&state.sk;
    if(!sk)return 0;
    let bonus=sword&&sk.wallPassageUntil>now?V.wallPassage.damage:0;
    for(const w of this.walls)if(w.owner===id&&w.citadel&&!w.launched&&w.until>now){
      const c=w.citadelCenter;
      const dx=Math.abs(player.x-c.x),dy=Math.abs(player.y-c.y),r=w.citadelRadius;
      const apothem=r*Math.cos(Math.PI/6);
      const inside=w.citadelHex?dx<=apothem&&dx/2+dy*Math.sin(Math.PI/3)<=apothem:dx<=r&&dy<=r;
      if(inside){bonus+=V.wallCitadel.damage;break;}
    }
    for(const z of this.zones)if(z.owner===id&&z.tag==='prison'&&z.prisonCitadel&&z.until>now){bonus+=V.wallCitadel.damage;break;}
    return bonus;
  },
  aimZone(z,owner){
    z.aimed=true;
    if (z.followOwner&&owner) {z.x=owner.x;z.y=owner.y;}
    const cand=this.enemies.filter(e=>e.hp>0&&!e.part&&Math.hypot(e.x-z.x,e.y-z.y)<z.autoAim+(e.r||0));
    const t=z.aimStrongest
      ? cand.sort((a,b)=>(b.tier==='boss'?3:b.tier==='elite'?2:1)-(a.tier==='boss'?3:a.tier==='elite'?2:1)||(b.hpmax||b.hp||0)-(a.hpmax||a.hp||0)||Math.hypot(a.x-z.x,a.y-z.y)-Math.hypot(b.x-z.x,b.y-z.y))[0]
      : cand.sort((a,b)=>Math.hypot(a.x-z.x,a.y-z.y)-Math.hypot(b.x-z.x,b.y-z.y))[0];
    if (t) z.angle=Math.atan2(t.y-z.y,t.x-z.x)+(z.aimOff||0);
  },
  stepSkills(players,now,dt){
    const byId=new Map(players.map(p=>[String(p._id),p]));
    for(const p of players){
      const id=String(p._id),state=this.attackState.get(id),mod=modifiers(p.augments);
      if(!state||!mod.own.originEscort)continue;
      const sk=this.sk(state);if(now<(sk.originEscortAt||0))continue;
      const pool=this.enemies.filter(e=>e.hp>0&&!e.part&&!(e.spawnUntil>now)&&!(e.invulnUntil>now)&&near(e,p)<=V.originEscort.range+e.r);
      if(!pool.length)continue;
      const other=pool.filter(e=>e.id!==sk.originEscortLast),targets=other.length?other:pool;
      targets.sort((a,b)=>near(a,p)-near(b,p));const e=targets[0],base=stats(p.lv||1,p.augments,p.difficulty,p.mode==='pvp').damage*mod.damageScale;
      this.damageEnemy(e,Math.max(1,Math.round(base*V.originEscort.power)),id,{critRolled:true,flags:{aug:'originEscort',fromX:p.x+36,fromY:p.y-24,lightning:true}},now);
      sk.originEscortLast=e.id;sk.originEscortAt=now+V.originEscort.intervalMs;
    }
    for (const z of this.zones) {
      if(z.wallNet)continue;
      const owner=byId.get(z.owner);
      if (!z._swDone) this.applySwordWind(z,owner,now);
      if (z.tag==='miniKing') {this.stepMiniKing(z,owner,now,dt);continue;}
      if (z.sweepOwner) {
        if (!owner||owner.hp<=0||now>=z.until) {z.until=now;continue;}
        z.sweepFrom={x:z.x,y:z.y};
        z.x=owner.x;z.y=owner.y;
        this.fireZone(z,owner,now);
        continue;
      }
      if (z.tag==='pinball') {
        if (owner&&owner.hp>0&&z.target.hp>0&&now<z.armAt) {z.x=z.target.x;z.y=z.target.y;}
        if (z.ticksLeft>0&&now>=z.nextAt) this.pinballStrike(z,owner,now);
        continue;
      }
      if (z.tag==='elastic'||z.tag==='dragonBreath') {
        if (!owner) {z.until=now;continue;}
        if (z.follow) {z.x=owner.x;z.y=owner.y;}
        const length=z.len,age=now-z.born;
        if (age>0&&age<=z.every+dt*1000) {
          z.len=length*Math.min(1,age/z.every);
          this.fireZone(z,owner,now);
          z.len=length;
        }
        continue;
      }
      if (z.ufoTarget&&now<z.armAt) {
        if (z.ufoTarget.hp<=0) {z.until=now;continue;}
        z.x=z.ufoTarget.x;z.y=z.ufoTarget.y;
      }
      if (z.needleFlight&&z.travelLeft===undefined) {
        if (now<z.armAt) continue;
        const back=z.returnNeedle?.outboundId===z.id?z.returnNeedle:null;
        if (!owner||(z.followOwner&&owner.hp<=0)) {
          if (back) back.until=now;
          z.until=now;
          continue;
        }
        if (z.followOwner) {z.x=owner.x;z.y=owner.y;z.followOwner=false;}
        if (z.autoAim&&!z.aimed) this.aimZone(z,owner);
        z.look='needleFlight';z.armAt=now;
        z.travelLeft=z.len;z.len=0;z.drift=2300;
        z.dirX=Math.cos(z.angle);z.dirY=Math.sin(z.angle);
        if (back) {
          back.x=z.x+z.dirX*z.travelLeft;
          back.y=z.y+z.dirY*z.travelLeft;
          back.angle=z.angle+Math.PI;
          back.armAt=back.nextAt=now+V.returningNeedles.delayMs;
          back.until=back.armAt+250;
        }
        z.until=now+Math.ceil(z.travelLeft/z.drift*1000);
      }
      if (z.travelLeft!==undefined) {
        if (!owner||(z.actor&&now>=z.actor.until)) {z.until=now;continue;}
        const travel=z.actor?this.miniKingDashDistance(z.actor,owner,z.dirX,z.dirY,z.travelLeft):z.travelLeft;
        if (z.actor&&now<z.armAt) z.len=travel;
        if (now<z.armAt) continue;
        if (z.followOwner) {
          z.x=owner.x;z.y=owner.y;z.followOwner=false;
          if (z.bladeTip) this.windBladeTip(z,owner,z.x,z.y);
        }
        const activeDt=Math.min(dt,(now-z.armAt)/1000);
        const step=Math.min(travel,z.drift*activeDt);
        if (step>0) {
          z.len=step;
          this.fireZone(z,owner,now);
          if (z.needleFlight&&z.skill==='needleRain'&&z.hitIds.size&&!piercingNeedle(z,modifiers(owner.augments))) {z.until=now;continue;}
          z.x+=z.dirX*step;z.y+=z.dirY*step;
          z.len=0;
          z.travelLeft-=step;
          if (z.actor) {z.actor.x=z.x;z.actor.y=z.y;}
        }
        if (step>=travel) z.until=now;
        continue;
      }
      if(z.bounce&&z.bounce.left>=0&&now>=z.armAt)this.bounceZone(z,now,dt);
      if(z.flight&&!z.landed&&(!z.waitArm||now>=z.armAt)){
        const flight=z.flight,step=Math.min(flight.range-flight.traveled,flight.speed*dt);
        if (!z.mirrored&&flight.pursuit?.hp>0) {
          const dx=flight.pursuit.x-z.x,dy=flight.pursuit.y-z.y,d=Math.hypot(dx,dy);
          if (d>0) {z.dirX=dx/d;z.dirY=dy/d;}
        }
        let travel=step,collided=false,hitE=null;
        for(const e of this.enemies){
          if (!(e.hp>0)||z.skipIds?.has(e.id)) continue;
          if (z.cap&&(z.cap.counts.get(e.id)||0)>=z.cap.max) continue;
          const dx=z.x-e.x,dy=z.y-e.y;
          if(flight.centerStop){
            const catchR=Math.max(e.r||0,(z.r||0)*.4),proj=-(dx*z.dirX+dy*z.dirY);
            const perp2=dx*dx+dy*dy-proj*proj;
            if(perp2>catchR*catchR)continue;
            if(proj>=0&&proj<=travel){travel=proj;collided=true;hitE=e;}
            else if(proj<0&&flight.traveled>0&&-proj<=Math.min(catchR,flight.traveled)&&dx*dx+dy*dy<=catchR*catchR){travel=0;collided=true;hitE=e;break;}
            continue;
          }
          const r=(flight.contactRadius??z.r??0)+(e.r||0),b=dx*z.dirX+dy*z.dirY,c=dx*dx+dy*dy-r*r,disc=b*b-c;
          if(c<=0){travel=0;collided=true;hitE=e;break;}
          if(disc>=0){const t=-b-Math.sqrt(disc);if(t>=0&&t<=travel){travel=t;collided=true;hitE=e;}}
        }
        z.x+=z.dirX*travel;z.y+=z.dirY*travel;flight.traveled+=travel;
        if (!z.mirrored) {
          const mst=this.attackState.get(z.owner);
          if (mst&&mst.sk&&now<(mst.sk.mirrorUntil||0)) this.mirrorFlight(z);
        }
        if(collided&&hitE&&this.batch25SawBounce(z,hitE,owner,now))continue;
        if(collided||flight.traveled>=flight.range){
          z.landed=true;z.landedAt=now;z.nextAt=now;z.until=now+(flight.landMs??z.landMs??1200);
          if (z.tag==='bank'||(z.tag==='shard'&&(z.skill==='boomerangSplit'||z.skill==='giantShatter'||z.skill==='unlimitedBladeWorks'))) {
            if (!hitE) {z.until=now;continue;}
            z.target=hitE;
          }
          if(z.skill==='satelliteThrow'||z.skill==='unlimitedBladeWorks')z.impactAt=now;
          if(z.skill==='bombCourier'){
            if (!collided) {z.until=now;continue;}
            z.impactAt=now;
          }
          if(z.skill==='cannonCorpse'){
            if (collided&&hitE&&owner) {
              const v=V.cannonCorpse;
              this.damageEnemy(hitE,Math.max(1,Math.round(z.base*z.power)),z.owner,{
                nx:z.dirX,ny:z.dirY,flags:{aug:'cannonCorpse',fromX:z.x,fromY:z.y},
              },now);
              this.boom(z.owner,'cannonCorpse',z,v.radius,v.blastPower,now,{base:z.base,look:'cannonCorpse',tag:'corpseShell'});
            }
            z.until=now;
            continue;
          }
        }
        else continue;
      }
      if (z.follow&&owner) {z.x=owner.x;z.y=owner.y;}
      if (z.skill==='heavenSmite'&&z.target?.hp>0&&z.ticksLeft>0) {
        z.x=z.target.x;z.y=z.target.y;
      }
      if (z.drift) {z.x+=z.dirX*z.drift*dt;z.y+=z.dirY*z.drift*dt;}
      if (owner&&(z.r>0||(z.shape==='line'&&z.w>0))&&isSummonZone(z)) {
        const zMod=modifiers(owner.augments),zSt=this.attackState.get(z.owner),zSk=zSt&&zSt.sk;
        if (zMod.synergy&&zMod.synergy.summoner>=4) {
          const size=this.summonSizeMult(zMod,zSk,now);
          if (z.r>0) {
            if (z.baseR===undefined) z.baseR=z.r;
            z.r=Math.round(z.baseR*size);
          } else {
            if (z.baseW===undefined) {z.baseW=z.w;z.baseLen=z.len;}
            z.w=Math.round(z.baseW*size);
            if (z.baseLen>0) z.len=Math.round(z.baseLen*size);
          }
        }
      }
      if (!(z.ticksLeft>0)||now<z.nextAt||(z.lightCd&&now>=z.until)) continue;
      if (z.autoAim&&!z.aimed) this.aimZone(z,owner); else if (z.followOwner&&owner) {z.x=owner.x;z.y=owner.y;if (z.bladeTip) this.windBladeTip(z,owner,owner.x,owner.y);}
      let stepEvery=z.every||0;
      if (stepEvery>0&&owner&&isSummonZone(z)) {
        const zMod=modifiers(owner.augments),zSt=this.attackState.get(z.owner),zSk=zSt&&zSt.sk;
        const spd=this.summonSpeedMult(zMod,zSk,now);
        if (spd>1) stepEvery=Math.max(40,Math.round(stepEvery/spd));
      }
      z.ticksLeft--;z.nextAt+=stepEvery;
      if(z.look==='allyStake'||z.look==='shadowSoul'||z.look==='eraOfTurret')z.impactAt=now;
      if(z.ticksLeft===1&&z.flight?.landMs!=null)z.nextAt=z.until;
      this.fireZone(z,owner,now);
    }
    const expired=z=>now>=z.until&&!(z.landed&&z.flight?.landMs!=null&&z.ticksLeft>0);
    for(const z of [...this.zones])if(z.skill==='sawThrow'&&z.tag==='saw'&&(z.landed||!z.flight)&&expired(z)){
      const owner=byId.get(z.owner);
      if(owner&&modifiers(owner.augments).own.xQ10)this.zones.push(this.demoBlast({...z,id:`z-${++this.sequence}`,look:'sawKingBurst',tag:'sawKing',flight:null,pull:0,r:V.xQ10.radius,power:V.xQ10.power,ticksLeft:1,nextAt:now,armAt:now,born:now,until:now+250,status:null,hitIds:new Set()},now));
      if(owner)this.batch25SawEnd(z,owner,now);
      if(owner&&modifiers(owner.augments).own.sawChainBurst)this.batch33SawBurst(z,owner,now);
    }
    for(const z of [...this.zones])if(z.tag==='prison'&&expired(z)){
      if(z.prisonLaunch&&!z.prisonLaunched){
        z.prisonLaunched=true;
        this.boom(z.owner,'swordWall',{x:z.x,y:z.y},Math.round((z.r||140)*1.45),V.wallLaunch.power,now,{look:'wallPrisonBurst',push:V.wallLaunch.push,pushOut:true,tag:'wallLaunch'});
      }
      if(z.prisonBank&&z.prisonBank.length&&!z.bankFired){
        z.bankFired=true;
        const v=V.wallBank,n=z.prisonBank.length;
        for(let i=0;i<n;i++){
          const angle=i*Math.PI*2/n;
          this.zones.push({id:`z-${++this.sequence}`,owner:z.owner,skill:'swordWall',look:'outline',tag:'bank',shape:'circle',x:z.x,y:z.y,r:v.radius,born:now,armAt:now,nextAt:now,ticksLeft:1,until:now+v.flightMs+1500,
            power:v.power,base:z.base,dirX:Math.cos(angle),dirY:Math.sin(angle),flight:{range:v.speed*v.flightMs/1000,speed:v.speed,traveled:0},hitIds:new Set(),aug:true});
        }
      }
    }
    this.batch22Expire(byId,now);
    this.zones=this.zones.filter(z=>!expired(z));
    // Walls cut and knock back whatever touches them, hold non-boss enemies
    // out and eat enemy shots.
    for (const w of this.walls) {
      if (now<w.until&&!w.launched) {
        const wOwner=byId.get(w.owner),wMod=wOwner&&modifiers(wOwner.augments);
        if (wMod&&wMod.own.wallBladeVolley) {
          if (!w.volleyAt) w.volleyAt=now+V.wallBladeVolley.everyMs;
          if (now>=w.volleyAt) {
            w.volleyAt=now+V.wallBladeVolley.everyMs;
            const shared=new Set(),n=V.wallBladeVolley.count,ang=Math.atan2(w.ny,w.nx);
            for (let i=0;i<n;i++) {
              const off=((i+0.5)/n-0.5)*w.len,sx=w.cx+Math.cos(w.angle)*off,sy=w.cy+Math.sin(w.angle)*off;
              this.zones.push({id:`z-${++this.sequence}`,owner:w.owner,skill:'swordWall',look:'thrust',tag:'wallVolley',shape:'line',x:sx,y:sy,angle:ang,len:V.wallBladeVolley.len,w:V.wallBladeVolley.width,born:now,armAt:now,nextAt:now,ticksLeft:1,until:now+220,power:V.wallBladeVolley.power,base:w.base,hitIds:shared,aug:true});
            }
          }
        }
      }
      if (now>=w.until&&w.bank&&w.bank.length&&!w.bankFired) {
        w.bankFired=true;
        const v=V.wallBank,n=w.bank.length;
        for (let i=0;i<n;i++) {
          const side=(i-(n-1)/2)*24;
          this.zones.push({id:`z-${++this.sequence}`,owner:w.owner,skill:'swordWall',look:'outline',tag:'bank',shape:'circle',x:w.cx-w.ny*side*-1,y:w.cy+w.nx*side*-1,r:v.radius,born:now,armAt:now,nextAt:now,ticksLeft:1,until:now+v.flightMs+1500,
            power:v.power,base:w.base,dirX:w.nx,dirY:w.ny,flight:{range:v.speed*v.flightMs/1000,speed:v.speed,traveled:0},hitIds:new Set(),aug:true});
        }
      }
      if (w.chase&&!w.launched&&now<w.until) {
        const mdx=w.moveDx??w.nx,mdy=w.moveDy??w.ny;
        w.ox+=mdx*w.chase*dt;w.oy+=mdy*w.chase*dt;
        if (w.groupCenter&&w.centerLeader) {w.groupCenter.x+=mdx*w.chase*dt;w.groupCenter.y+=mdy*w.chase*dt;}
      }
      if (now>=w.until) {
        if(!w.launch||w.launched)continue;
        w.launched=true;w.until=now+V.wallLaunch.durationMs;w.launchHits=new Set();
        w.cx=w.ox+w.nx*w.off;w.cy=w.oy+w.ny*w.off;w.len=w.fullLen;
      }
      if(w.launched){
        w.emergeMs=0;
        const step=V.wallLaunch.speed*dt;w.cx+=w.nx*step;w.cy+=w.ny*step;
        w.x=w.cx-Math.cos(w.angle)*w.len/2;w.y=w.cy-Math.sin(w.angle)*w.len/2;
        const h={kind:'line',x:w.x-w.nx*step/2,y:w.y-w.ny*step/2,angle:w.angle,length:w.len,width:w.w+step};
        for(const e of this.enemies){
          if(!(e.hp>0)||w.launchHits.has(e.id)||!hazardTouches(h,e.x,e.y,e.r,0))continue;
          w.launchHits.add(e.id);
          this.damageEnemy(e,Math.max(1,Math.round(w.base*V.wallLaunch.power)),w.owner,{impactX:w.nx,impactY:w.ny,flags:{skill:'swordWall',fromX:w.cx,fromY:w.cy}},now);
          if (w.burn&&e.hp>0) this.applyStatus(e,{burn:[V.xW08.burn,V.xW08.burnMs],inclusiveBurnEnd:true},now,w.owner,w.base);
          if (w.chill&&e.hp>0) this.applyStatus(e,{slow:[V.wallChill.slow,V.wallChill.slowMs]},now,w.owner,w.base);
          if(e.hp>0&&!e.fixed){
            e.bang=null;e.bangSkip=now+400;
            const mass=Math.max(.5,e.mass||1);
            e.pushVx=(e.pushVx||0)+w.nx*V.wallLaunch.push/mass;e.pushVy=(e.pushVy||0)+w.ny*V.wallLaunch.push/mass;
            e.staggerUntil=Math.max(e.staggerUntil||0,now+300);
            if (w.impact&&!e.wallPush) e.wallPush={owner:w.owner,until:now+V.wallImpact.windowMs,base:w.base,used:false};
          }
        }
        continue;
      }
      if (w.emergeMs>0) {
        const age=Math.max(0,now-(w.born??now));
        const u=Math.min(1,age/w.emergeMs),ease=1-(1-u)*(1-u);
        const curOff=(w.off||0)*ease,curLen=(w.fullLen||w.len)*(.35+.65*ease);
        w.len=curLen;w.cx=w.ox+w.nx*curOff;w.cy=w.oy+w.ny*curOff;
        w.x=w.cx-Math.cos(w.angle)*curLen/2;w.y=w.cy-Math.sin(w.angle)*curLen/2;
      }
      const owner=byId.get(w.owner),wmod=owner?modifiers(owner.augments):null;
      const emerging=w.emergeMs>0&&now-(w.born??now)<w.emergeMs;
      const h={kind:'line',x:w.x,y:w.y,angle:w.angle,length:w.len,width:w.w};
      for (const e of this.enemies) {
        if (!(e.hp>0)||e.spawnReadyAt>now||!hazardTouches(h,e.x,e.y,e.r,0)) continue;
        const side=emerging?1:(Math.sign((e.x-w.cx)*w.nx+(e.y-w.cy)*w.ny)||1);
        if (wmod&&wmod.own.wallShelter&&!(w.blocked||(w.blocked=new Set())).has(e.id)) {w.blocked.add(e.id);const st=this.attackState.get(w.owner);wallBlockRefund(w,st&&st.sk,wmod,false);}
        if (e.bang&&!e.bang.hit&&e.bang.by&&Math.hypot(e.pushVx||0,e.pushVy||0)>=V.wallBang.minSpeed) {
          const pusher=this.playerInfo.get(e.bang.by),pm=pusher&&modifiers(pusher.augments);
          if (pm&&pm.own.wallBang) this.wallBangHit(e,e.bang.by,pusher,pm,now);
        }
        if (w.power>0) {
          // A boss walks through the wall, so it is hurt at most once per WALL_BOSS_HIT_MS per owner.
          // Normal/elite enemies also have a 0.4s per-owner ICD in case they are knockback-immune or pinned.
          const hitWait=e.tier==='boss'
            ?now<((e.wallBossHitAt&&e.wallBossHitAt[w.owner])||0)
            :now<((e.wallHitAt&&e.wallHitAt[w.owner])||0);
          if (!hitWait) {
            if (e.tier==='boss') {e.wallBossHitAt=e.wallBossHitAt||{};e.wallBossHitAt[w.owner]=now+WALL_BOSS_HIT_MS;}
            else {e.wallHitAt=e.wallHitAt||{};e.wallHitAt[w.owner]=now+WALL_HIT_MS;}
            this.damageEnemy(e,Math.max(1,Math.round(w.base*w.power)),w.owner,{flags:{skill:'swordWall',fromX:w.cx,fromY:w.cy}},now);
            if (w.burn&&e.hp>0) this.applyStatus(e,{burn:[V.xW08.burn,V.xW08.burnMs],inclusiveBurnEnd:true},now,w.owner,w.base);
          }
          if (w.chill&&e.hp>0) this.applyStatus(e,{slow:[V.wallChill.slow,V.wallChill.slowMs]},now,w.owner,w.base);
          if (e.tier==='boss'&&e.hp>0) this.applyStatus(e,{slow:[WALL_BOSS_SLOW,WALL_BOSS_SLOW_MS]},now,w.owner,w.base);
          if (e.hp>0&&!e.fixed&&w.push) {
            const mass=Math.max(.5,e.mass||1),k=w.push*this.domScale(w.owner)*(e.tier==='boss'?.35:1)/mass;
            e.pushVx=w.nx*side*k;e.pushVy=w.ny*side*k;e.staggerUntil=Math.max(e.staggerUntil||0,now+300);this.markDom(e,w.owner,e.staggerUntil);e.bang=null;e.bangSkip=now+400;
            if (w.pin&&!(e.pinGroups&&e.pinGroups.has(w.group))) e.pinKnock={by:w.owner,until:now+V.wallPinStun.windowMs,base:w.base,group:w.group};
            if (w.impact&&!e.wallPush) e.wallPush={owner:w.owner,until:now+V.wallImpact.windowMs,base:w.base,used:false};
          }
        }
        if(e.hp>0&&w.intercept&&!w.intercepted?.has(e.id)){
          w.intercepted=w.intercepted||new Set();w.intercepted.add(e.id);
          this.cancelDash(e,now);
          const dx=Math.cos(w.angle),dy=Math.sin(w.angle);
          const along=Math.max(0,Math.min(w.len,(e.x-w.x)*dx+(e.y-w.y)*dy));
          this.addRenderZone('wallIntercept','bossInterceptContact',{x:w.x+dx*along,y:w.y+dy*along},now,250,
            {owner:w.owner,look:'bossInterceptContact',armAt:now,r:Math.min(38,e.r)});
          e.stunUntil=Math.max(e.stunUntil||0,now+Math.round(V.wallIntercept.stunMs*this.domScale(w.owner)));this.markDom(e,w.owner,e.stunUntil);
        }
        if (wmod&&wmod.own.wallMirrorReflect) e.wallVulnUntil=Math.max(e.wallVulnUntil||0,now+V.wallMirrorReflect.vulnMs);
        if (e.tier==='boss'||!(e.hp>0)) continue;
        e.x+=w.nx*side*(e.r+w.w/2)*.25;e.y+=w.ny*side*(e.r+w.w/2)*.25;
        if (!w.push) {e.pushVx=(e.pushVx||0)*.2;e.pushVy=(e.pushVy||0)*.2;}
      }
      // 반짝이는 파편 and 반사 work on the wall too.
      const wstate=owner?this.attackState.get(w.owner):null,wbase=wmod&&wstate&&wstate.sk?this.skillBase(owner,wmod,wstate.sk,now):0;
      for (const s of this.projectiles) {
        if (s.owner!=='enemy'||s.until<=now||!hazardTouches(h,s.x,s.y,s.r||8,0)) continue;
        if (!wbase) {s.until=0;continue;}
        wallBlockRefund(w,wstate.sk,wmod,true);
        const wbCap=this.stackCap(V.wallBank.max,wmod);
        if (w.bank&&w.bank.length<wbCap) {const g=Math.max(1,this.stackStep(wstate.sk,'wallBank',1,wmod));for (let i=0;i<g&&w.bank.length<wbCap;i++) w.bank.push(1);s.until=0;continue;}
        if (wmod.own.wallMirrorReflect) {
          s.owner='player';s.sourceId=w.owner;s.vx=-s.vx*V.wallMirrorReflect.speedScale;s.vy=-s.vy*V.wallMirrorReflect.speedScale;
          s.damage=Math.max(1,Math.round(wbase*V.wallMirrorReflect.reflectPower));s.until=now+V.wallMirrorReflect.flightMs;continue;
        }
        if (wmod.own.shards) this.shatterShot(s,w.owner,wbase,now);
        const side=Math.sign((s.x-w.cx)*w.nx+(s.y-w.cy)*w.ny)||1;
        this.swatShot(s,w.owner,owner,wmod,wbase,now,{x:w.nx*side,y:w.ny*side});
      }
    }
    this.walls=this.walls.filter(w=>now<w.until);
    this.pushTick(now);
    this.emberTick(now);
    this.pyroTick(now,dt);
    this.batch16Tick(players,now,dt);
    this.batch17Tick(players,now,dt);
    this.batch18Tick(players,now,dt);
    this.batch19Tick(players,now,dt);
    this.batch20Tick(players,now,dt);
    this.batch21Tick(players,now);
    this.batch22Tick(players,now,dt);
    this.batch26Tick(now);
    this.batch27Tick(now);
    this.batch28Tick(players,now,dt);
    this.batch30Tick(players,now,dt);
    this.batch31Tick(now);
    this.batch32Tick(players,now,dt);
    this.batch33Tick(players,now);
    this.batch35Tick(players,now);
    this.echoTick(now);
    this.nukeTick(now);
    for (const e of this.enemies) {
      const wp=e.wallPush;
      if (!wp) continue;
      if (now>=wp.until||!(e.hp>0)) {e.wallPush=null;continue;}
      if (wp.used||Math.hypot(e.pushVx||0,e.pushVy||0)<60) continue;
      const other=this.enemies.find(x=>x!==e&&x.hp>0&&(!e.parentId||x.parentId!==e.parentId)&&x.id!==e.parentId&&x.parentId!==e.id&&near(x,e)<(x.r||20)+(e.r||20)+4);
      if (!other) continue;
      wp.used=true;
      for (const t of [e,other]) this.damageEnemy(t,Math.max(1,Math.round(wp.base*(wp.power||V.wallImpact.power))),wp.owner,{flags:{aug:wp.aug||'wallImpact',fromX:e.x,fromY:e.y}},now);
      if (!wp.aug) {
        const ratio=e.r/Math.max(1,e.r+other.r);
        const at={x:e.x+(other.x-e.x)*ratio,y:e.y+(other.y-e.y)*ratio};
        this.addRenderZone('wallImpact','wallImpact',at,now,220,{owner:wp.owner,look:'wallImpact',r:22});
      }
    }
    const netGroups=new Map();
    for(const w of this.walls){
      if(!w.net||w.launched)continue;
      if(!netGroups.has(w.owner))netGroups.set(w.owner,new Map());
      const groups=netGroups.get(w.owner);
      const pt=w.groupCenter||w.citadelCenter||{x:w.cx,y:w.cy};
      if(!groups.has(w.group))groups.set(w.group,{id:w.id,cx:pt.x,cy:pt.y,until:w.until,base:w.base});
    }
    const nets=[];
    for(const [owner,groups] of netGroups){
      if(groups.size<2)continue;
      const [a,b]=groups.values(),v=V.wallNet;
      const dx=b.cx-a.cx,dy=b.cy-a.cy,len=Math.hypot(dx,dy);
      if(len<1)continue;
      const old=this.zones.find(z=>z.wallNet&&z.owner===owner&&z.firstWall===a.id&&z.secondWall===b.id);
      const net=old||{id:`z-${++this.sequence}`,owner,skill:'swordWallNet',look:'wallNet',shape:'line',born:now,armAt:now,
        firstWall:a.id,secondWall:b.id,nextAt:now,every:v.everyMs,power:v.power,base:b.base,status:{slow:[v.slow,v.everyMs]},hitIds:new Set(),wallNet:true};
      Object.assign(net,{x:a.cx,y:a.cy,angle:Math.atan2(dy,dx),len,w:v.width,until:Math.min(a.until,b.until)});
      if(now>=net.nextAt){net.nextAt=now+v.everyMs;this.fireZone(net,byId.get(owner),now);}
      nets.push(net);
    }
    this.zones=this.zones.filter(z=>!z.wallNet).concat(nets);
    for(const p of players){
      if(!modifiers(p.augments).own.wallPassage)continue;
      const id=String(p._id),sk=this.attackState.get(id)?.sk;
      if(!sk)continue;
      const prior=sk.wallPlayerPos,current={x:p.x,y:p.y};
      const crossed=prior&&this.walls.find(w=>w.owner===id&&w.passage&&!w.launched&&now-w.born>=w.emergeMs&&crossedWall(w,prior,current));
      if(crossed) {
        sk.wallPassageUntil=now+V.wallPassage.durationMs;
        const before=(prior.x-crossed.cx)*crossed.nx+(prior.y-crossed.cy)*crossed.ny;
        const after=(current.x-crossed.cx)*crossed.nx+(current.y-crossed.cy)*crossed.ny;
        const progress=before/(before-after);
        const at={x:prior.x+(current.x-prior.x)*progress,y:prior.y+(current.y-prior.y)*progress};
        this.addRenderZone('wallPassage','bladePassageCross',at,now,230,{owner:id,look:'bladePassageCross',armAt:now,r:34,angle:crossed.angle-Math.PI/2});
      }
      sk.wallPlayerPos=current;
      const left=sk.wallPassageUntil>now?Math.round(sk.wallPassageUntil-now):0;
      const reward=left?this.reward(id):this.rewards.get(id);
      if(reward)reward.wallPassageMs=left;
    }
    // Enemies pressed against a decoy wear it down (bosses hit harder).
    for (const d of this.decoys) {
      if (now>=d.until||d.hp<=0||d.mirror) continue;
      const hits=[],owner=byId.get(d.owner),mod=owner?modifiers(owner.augments):null;
      for (const e of this.enemies) if (e.hp>0&&!e.part&&Math.hypot(e.x-d.x,e.y-d.y)<(e.r||20)+30) {
        const key=`${d.id}|${e.id}`;d.touch=d.touch||new Map();
        if (now<(d.touch.get(key)||0)) continue;
        d.touch.set(key,now+500);hits.push({id:`decoy-${d.id}`,amount:Math.round(8*(e.power||1)*(e.tier==='boss'?2:1))});
        if (owner&&mod&&mod.own.decoyThorns&&now>=(e.decoyThornAt||0)) {
          e.decoyThornAt=now+V.decoyThorns.icdMs;
          const sk=this.sk(this.combatState(d.owner,owner.lv||1));
          this.damageEnemy(e,Math.max(1,Math.round(this.skillBase(owner,mod,sk,now)*V.decoyThorns.power)),d.owner,{flags:{skill:'decoy',aug:'decoyThorns'}},now);
          if (e.hp>0) {e.slowUntil=Math.max(e.slowUntil||0,now+V.decoyThorns.slowMs);e.slowFactor=Math.min(e.slowFactor||1,V.decoyThorns.slow);}
        }
      }
      if (hits.length) this.decoyDamage(hits,now);
    }
    for (const d of this.decoys) {
      if (!(d.r>0)||d.hidden) continue;
      const own=this.summonOf(d.owner);
      if (!own||!(own.mod.synergy&&own.mod.synergy.summoner>=4)) continue;
      if (d.baseR===undefined) d.baseR=d.r;
      d.r=Math.round(d.baseR*this.summonSizeMult(own.mod,own.sk,now));
    }
    for (const d of this.decoys) if (d.flag&&!d.done&&(now>=d.until||d.hp<=0)) {
      d.done=true;
      const own=this.summonOf(d.owner),blast=V.tauntFlag.blastRadius*(own?this.summonSizeMult(own.mod,own.sk,now):1);
      const v=V.tauntFlag,n=this.enemies.filter(e=>e.hp>0&&!e.part&&near(e,d)<blast+e.r).length;
      if (n>0) this.boom(d.owner,'tauntFlag',d,v.blastRadius,Math.min(v.cap,n*v.power),now,{look:'tauntFlag'});
    }
    this.decoys=this.decoys.filter(d=>now<d.until);
    // Personal projectile guards (X-W12, 거울 방패) and R11 slow-time.
    for (const p of players) {
      const id=String(p._id),state=this.attackState.get(id);if (!state||!state.sk) continue;
      const sk=state.sk,mod=modifiers(p.augments);
      if (mod.own.parryShotReflect) {
        const s=this.projectiles.find(s=>s.owner==='enemy'&&!s.unblockable&&s.until>now&&Math.hypot(s.x-p.x,s.y-p.y)<=V.parryShotReflect.radius+(s.r||8));
        if (s) this.batch26AutoParry(p,id,state,sk,mod,now,{sourceId:s.sourceId});
      }
      for (const g of sk.shots) {
        if (now>=g.until||g.left<=0) continue;
        for (const s of this.projectiles) {
          if (g.left<=0||s.owner!=='enemy'||s.until<=now||Math.hypot(s.x-p.x,s.y-p.y)>g.r+(s.r||8)) continue;
          if (s.unblockable) continue;
          g.left--;
          if (g.reflect) {
            this.batch26Reflect(s,id,p,sk,mod,now);
          } else {
            if (g.prisonZone&&g.prisonZone.prisonBank&&g.prisonZone.prisonBank.length<V.wallBank.max) g.prisonZone.prisonBank.push(1);
            this.clearShot(s,id,now);
            if (g.skill==='dimShield') this.dimBlast(p,id,sk,mod,now);
          }
        }
      }
      if (mod.own.mirrorGuard) this.mirrorGuardTick(p,id,sk,mod,now);
      for(const g of sk.shots)if(g.zone&&(g.left<=0||now>=g.until))g.zone.until=now;
      sk.shots=sk.shots.filter(g=>now<g.until&&g.left>0);
      this.periodicAugments(p,id,sk,mod,now);
      this.endOfEffects(p,id,sk,mod,now);
      this.defenseTick(p,id,sk,mod,now,dt);
      this.synergyTick(p,id,sk,mod,now,dt);
      if (sk.lvSeen===undefined) sk.lvSeen=p.lv||1;
      else this.levelAugments(p,id,sk,mod,now);
      // 돌격 dash: enemy shots that touch the player fly back at enemies.
      if (sk.reflectUntil>now) for (const s of this.projectiles) {
        if (s.owner!=='enemy'||s.until<=now||s.unblockable) continue;
        const reach=(p.r||25)+(s.r||8)+40,gap=Math.hypot(s.x-p.x,s.y-p.y);
        if (gap>reach) {
          if (mod.own.airFlip&&gap<=reach*V.airFlip.width) {this.clearShot(s,id,now);this.reward(id).hits.push({id:s.id,x:s.x,y:s.y,damage:0,deflect:true});}
          continue;
        }
        const d=Math.hypot(s.x-p.x,s.y-p.y)||1;
        this.reflectShot(s,id,now,mod,{vx:(s.x-p.x)/d*Math.max(420,Math.hypot(s.vx||0,s.vy||0)*1.3),vy:(s.y-p.y)/d*Math.max(420,Math.hypot(s.vx||0,s.vy||0)*1.3),damage:Math.round(this.skillBase(p,mod,sk,now)*2),until:now+1600,hitIds:[],crit:!!mod.own.deadlyReflect});
        this.reward(id).hits.push({id:s.id,x:s.x,y:s.y,damage:0,deflect:true});
      }
      // T-06 devourer star pulses.
      if (mod.own.devourerStar&&this.icd(sk,'star',V.devourerStar.intervalMs,now)) {
        const base=this.skillBase(p,mod,sk,now);
        const dm=this.demoMods(id),dScale=dm?dm.dScale:1,reach=V.devourerStar.range*(dm?dm.rScale:1);
        const hit=this.enemies.filter(e=>!(e.spawnUntil>now)&&!(e.invulnUntil>now)&&e.hp>0&&near(e,p)<reach+e.r).sort((a,b)=>near(a,p)-near(b,p)).slice(0,V.devourerStar.targets);
        if(hit.length)this.addRenderZone('devourerStar','devourerStar',{x:p.x,y:p.y},now,360,{owner:id,look:'devourerStar',r:reach});
        if (dm&&hit.length&&dm.tier>=6) this.onDemoExplosion(id,p,mod,dm.sk,{x:p.x,y:p.y},Math.round(reach),V.devourerStar.power*dScale,now,null);
        hit.forEach(e=>{
          this.reward(id).hits.push({id:`starhit-${++this.sequence}`,x:e.x,y:e.y,damage:0,burst:'devourerStarHit',r:34});
          this.damageEnemy(e,Math.round(base*V.devourerStar.power*dScale),id,{flags:{aug:'star'}},now);
          if (dm&&e.hp>0) this.applyDemoHit(e,{owner:id},mod,now);
          if (e.tier!=='boss'&&e.hp>0) {const d=near(e,p)||1;e.pushVx=(e.pushVx||0)+(e.x-p.x)/d*V.devourerStar.push;e.pushVy=(e.pushVy||0)+(e.y-p.y)/d*V.devourerStar.push;}
        });
      }
    }
    // Statuses: bleed ticks (independent per source).
    for (const e of this.enemies) {
      if (e.hp<=0) continue;
      if (e.bleeds&&e.bleeds.length) {
        for (const b of e.bleeds) {
          if (now>=b.nextTick&&b.nextTick<=b.until) {
            b.nextTick+=this.dotGap(e,b.by,now);
            this.damageEnemy(e,b.dmg,b.by,{flags:{bleed:true}},now);
          }
        }
        e.bleeds=e.bleeds.filter(b=>b.until>now);
        e.bleedUntil=e.bleeds.length?Math.max(...e.bleeds.map(b=>b.until)):0;
        e.bleedDamage=e.bleeds.reduce((s,b)=>s+b.dmg,0);
        continue;
      }
      if (!(e.bleedUntil>0)||e.bleedTick>e.bleedUntil||e.bleedTick>now) continue;
      e.bleedTick+=this.dotGap(e,e.bleedBy,now);
      this.damageEnemy(e,e.bleedDamage,e.bleedBy,{flags:{bleed:true}},now);
    }
    for (const e of this.enemies) {
      if (e.hp>0&&e.exhaustUntil>now&&e.exhaustBy) {
        const owner=this.playerInfo.get(e.exhaustBy),omod=owner&&modifiers(owner.augments);
        if (omod&&omod.own.exhaustWitherDot) {
          if (!e.exhaustDotAt||now>=e.exhaustDotAt) {
            e.exhaustDotAt=now+1000;
            const osk=this.sk(this.combatState(e.exhaustBy,owner.lv||1));
            const dmg=Math.max(1,Math.round(this.skillBase(owner,omod,osk,now)*V.exhaustWitherDot.dotPower*(e.tier==='boss'?1+V.exhaustWitherDot.bossDotBonus:1)));
            this.damageEnemy(e,dmg,e.exhaustBy,{flags:{aug:'exhaustWitherDot'}},now);
          }
          if (e.hp>0&&e.tier!=='boss'&&e.hp<=e.hpmax*V.exhaustWitherDot.executeHp) {
            this.damageEnemy(e,e.hp+1,e.exhaustBy,{flags:{aug:'exhaustWitherDot',execute:true}},now);
          }
        }
      }
      if (e.hp>0&&e.hauntUntil>now&&e.hauntBy&&(!e.hauntDotAt||now>=e.hauntDotAt)) {
        e.hauntDotAt=now+1000;
        const owner=this.playerInfo.get(e.hauntBy),omod=owner&&modifiers(owner.augments);
        if (omod) this.damageEnemy(e,Math.max(1,Math.round(this.skillBase(owner,omod,this.sk(this.combatState(e.hauntBy,owner.lv||1)),now)*V.ghostHauntMark.dotPower)),e.hauntBy,{flags:{aug:'ghostHauntMark'}},now);
      }
      if (e.hp>0&&e.burnUntil>now&&e.burnBy) {
        const owner=this.playerInfo.get(e.burnBy),omod=owner&&modifiers(owner.augments);
        if (omod&&omod.own.igniteSupernova&&(!e.superHeatAt||now>=e.superHeatAt)) {
          e.superHeatAt=now+1000;
          const osk=this.sk(this.combatState(e.burnBy,owner.lv||1));
          osk.supernovaHeat=(osk.supernovaHeat||0)+((e.tier==='boss'||e.tier==='elite')?V.igniteSupernova.bossHeat:1);
        }
        if (omod&&omod.own.ignitePyreExecute&&e.tier!=='boss'&&e.hp<=e.hpmax*V.ignitePyreExecute.executeHp) {
          this.damageEnemy(e,e.hp+1,e.burnBy,{flags:{aug:'ignitePyreExecute',execute:true}},now);
          this.zones.push({id:`z-${++this.sequence}`,owner:e.burnBy,skill:'ignite',look:'igniteBurst',tag:'pyreBlast',shape:'circle',x:e.x,y:e.y,r:V.ignitePyreExecute.blastRadius,born:now,armAt:now,nextAt:now,ticksLeft:1,until:now+240,power:V.ignitePyreExecute.blastPower,base:this.skillBase(owner,omod,this.sk(this.combatState(e.burnBy,owner.lv||1)),now),hitIds:new Set(),fire:true,aug:true});
        }
      }
    }
  },
  triggerExhaustCollapse(e,ownerId,owner,mod,now){
    if (now<(e.exhaustCollapseIcd||0)) return;
    e.exhaustCollapseIcd=now+V.exhaustChainCollapse.icdMs;
    const base=this.skillBase(owner,mod,this.sk(this.combatState(ownerId,owner.lv||1)),now);
    const dmg=Math.max(1,Math.round(base*V.exhaustChainCollapse.power)),r=V.exhaustChainCollapse.radius;
    for (const o of this.enemies) {
      if (o.hp>0&&Math.hypot(o.x-e.x,o.y-e.y)<=r+o.r) {
        this.damageEnemy(o,dmg,ownerId,{flags:{aug:'exhaustChainCollapse',noExhaustChain:true}},now);
        if (o.hp>0) {
          o.exhaustUntil=Math.max(o.exhaustUntil||0,now+V.exhaustChainCollapse.spreadExhaustMs);
          o.exhaustBy=ownerId;
        }
      }
    }
    this.zones.push({id:`z-${++this.sequence}`,owner:ownerId,skill:'exhaust',look:'ringBurst',shape:'circle',x:e.x,y:e.y,r,born:now,armAt:now,nextAt:now,ticksLeft:0,every:1000,until:now+300,power:0,base:0,hitIds:new Set(),aug:true});
  },
  fireZone(z,owner,now){
    if (z.sanctum||z.banner) return;
    if (z.skill==='iaido'&&z.spiritBomb&&!z.spiritStunned) {
      z.spiritStunned=true;
      for (const e of this.enemies) if (e.hp>0) e.stunUntil=Math.max(e.stunUntil||0,now+V.iaidoSpiritBomb.stunMs);
    }
    const hits=this.enemies.filter(e=>e.hp>0&&!(e.spawnUntil>now)&&touches(z,e)&&!(z.once&&z.hitIds.has(e.id)));
    let list=hits;
    if (z.first&&hits.length) list=[hits.sort((a,b)=>Math.hypot(a.x-z.x,a.y-z.y)-Math.hypot(b.x-z.x,b.y-z.y))[0]];
    if (z.target) list=z.target.hp>0&&!(z.target.spawnUntil>now)?[z.target]:[];
    const mod=owner?modifiers(owner.augments):null,state=owner?this.combatState(z.owner,owner.lv||1):null,sk=state?this.sk(state):null;
    if (z.look==='meteorSword') this.reward(z.owner).hits.push({id:`mslam-${++this.sequence}`,x:z.x,y:z.y,damage:0,burst:'slam',r:z.r});
    if (z.demoDefer&&mod) {z.demoDefer=false;this.onDemoExplosion(z.owner,owner,mod,sk,{x:z.x,y:z.y},z.r,z.power,now,null);}
    if (mod&&mod.own.needleCurtain&&z.skill==='needleRain') {
      for (const s of this.projectiles) {
        if (s.owner==='enemy'&&s.until>now&&!s.unblockable&&touches(z,{x:s.x,y:s.y,r:s.r||10})) {
          this.clearShot(s,z.owner,now);
          this.reward(z.owner).hits.push({id:s.id,x:s.x,y:s.y,damage:0,deflect:true});
        }
      }
    }
    const pierce=piercingNeedle(z,mod);
    if (pierce) list=list.slice().sort((a,b)=>Math.hypot(a.x-z.x,a.y-z.y)-Math.hypot(b.x-z.x,b.y-z.y));
    else if (z.skill==='needleRain'&&z.shape==='line'&&list.length>1) list=[list.slice().sort((a,b)=>Math.hypot(a.x-z.x,a.y-z.y)-Math.hypot(b.x-z.x,b.y-z.y))[0]];
    let impact;
    if (!z.isExplosion&&z.skill!=='bombCourier'&&z.skill!=='suicideSatellite') {
      if (z.drift||z.landedAt===now) impact={impactX:z.dirX,impactY:z.dirY};
      else if (z.shape==='line'&&!z.centered) impact={impactX:Math.cos(z.angle),impactY:Math.sin(z.angle)};
    }
    const crossContacts=z.crossCast?[]:null;
    const sword=!!mod&&isSwordZone(z);
    const swordInfo=sword?{sword:true,skillSword:true,swordBonus:mod.own.heavySwing?V.heavySwing.damage:0,
      swordZone:{base:z.base,forceCrit:z.crit}}:{};
    const crossIgnited=crossContacts&&sword&&mod.own.crossSearingX&&now<state.igniteUntil?new Set():null;
    for (const [rank,e] of list.entries()) {
      if (e.id===z.excludedEnemyId) continue;
      if (z.cap) {
        const used=z.cap.counts.get(e.id)||0;
        if (used>=z.cap.max) continue;
        z.cap.counts.set(e.id,used+1);
      }
      if (z.lightCd) {
        const seen=e.lightAt||(e.lightAt={});
        if (now<(seen[z.owner]||0)) continue;
        seen[z.owner]=now+V.lightTrail.intervalMs;
      }
      if (z.rehitMs) {
        const seen=e.zoneRehit||(e.zoneRehit={}),key=`${z.skill}|${z.owner}`;
        if (now<(seen[key]||0)) continue;
        seen[key]=now+z.rehitMs;
      }
      z.hitIds.add(e.id);
      if(crossContacts)crossContacts.push(e);
      if (z.power>0) {
        let power=z.power;
        if (z.low&&e.hp<=e.hpmax*z.low[0]) power+=z.low[1];
        if (z.shoved&&z.shoved.has(e.id)) power+=z.shovedBonus;
        if (z.lostScale) power*=1+z.lostScale*Math.max(0,1-e.hp/e.hpmax);
        if (mod&&isSummonZone(z)) {
          power*=this.summonDamageMult(mod,sk,now,e,z.owner);
        }
        if (mod&&(z.tag==='ghostSpectral'||z.tag==='healRadiantBlade'||z.tag==='crimsonBlades'||z.tag==='veilOrbit'||z.tag==='detour')) {
          if (mod.synergy?.swordResonance>=2) power*=mod.extraBladeDamageScale;
          if (mod.synergy?.swordResonance>=4) {
            const srTier=mod.synergy.swordResonance,cap=srTier>=9?14:10,n=Math.min(cap,sk?.extraBladeCount||0);
            power*=1+n*(srTier>=9?0.05:0.03);
            if (srTier>=9&&now<(sk?.synResonanceOverdriveUntil||0)) power*=1.35;
          }
        }
        if (pierce) power*=1+Math.min(V.piercingNeedles.maxBonus,(z.needleFlight?z.hitIds.size-1:rank)*V.piercingNeedles.perEnemy);
        const focus=mod?.own.needleFocus&&z.skill==='needleRain'&&!z.copy;
        const focusStacks=focus?(e.needleFocusStacks?.[z.owner]||0):0;
        if (focusStacks) power*=1+focusStacks*V.needleFocus.damagePerHit;
        const zoneForceCrit=!sword&&(z.crit||(z.skill==='parryStance'&&z.counter&&mod&&mod.own.parryCritCounter));
        const needleCrit=!sword&&z.skill==='needleRain'&&!z.copy&&mod&&mod.own.needleCritVolley;
        const zoneCritOpts=Object.assign(
          {},
          zoneForceCrit?{forceCrit:true}:{},
          needleCrit?{extraCritChance:V.needleCritVolley.critChance+(z.needleIndex||0)*V.needleCritVolley.perNeedle,onCrit:()=>{
            if (!sk) return;
            if (!sk.needleCrit||sk.needleCrit.born!==z.born) sk.needleCrit={born:z.born,procs:0};
            if (sk.needleCrit.procs<V.needleCritVolley.maxProcsPerCast) {sk.needleCrit.procs++;sk.refunds.push({id:'needleRain',ms:V.needleCritVolley.refundMs});}
          }}:{}
        );
        const crossBossMult=(z.skill==='crossScar'&&z.tag!=='scarEcho'&&mod&&mod.own.crossExecution&&e.tier==='boss')?V.crossExecution.bossDamage:1;
        const crossDualMult=(z.skill==='crossScar'&&z.tag!=='scarEcho'&&mod&&mod.own.crossSearingX&&e.bleedUntil>now&&e.burnUntil>now)?V.crossSearingX.dualDotMult:1;
        const openWoundMult=(mod&&mod.own.openWound&&e.bleedUntil>now)?1+V.openWound.vuln:1;
        const exhaustFragileMult=(mod&&mod.own.exhaustFragile&&e.exhaustUntil>now)?1+V.exhaustFragile.vuln:1;
        const deepCutMult=(mod&&mod.own.iaidoDeepCut&&e.deepCutUntil>now)?1+V.iaidoDeepCut.vuln:1;
        const sawShredMult=(mod&&mod.own.sawArmorShred&&e.sawShredUntil>now)?1+V.sawArmorShred.vulnPerStack*(e.sawShredStacks||0):1;
        const parryWeakMult=(mod&&mod.own.parryWeakPoint&&e.parryWeakUntil>now)?1+V.parryWeakPoint.vuln:1;
        const ghostVulnMult=(mod&&mod.own.ghostChillPass&&e.ghostVulnUntil>now)?1+V.ghostChillPass.vuln:1;
        const decoyBackMult=(mod&&mod.own.decoyBackstab&&this.decoys.some(d=>d.owner===z.owner&&d.until>now&&d.hp>0&&near(d,e)<=V.decoyBackstab.radius))?1+V.decoyBackstab.vuln:1;
        const iaidoSawMult=(z.skill==='iaido'&&mod&&mod.own.comboIaidoSaw&&e.skSlowUntil>now&&e.skSlow<1)?1+V.comboIaidoSaw.iaidoBonus:1;
        const giantParryMult=(z.skill==='parryStance'&&z.counter&&mod&&mod.own.comboGiantParry&&(owner.skillState?.giant||now<(sk?.activeUntil?.giant||0)))?1+V.comboGiantParry.counterBonus:1;
        const amount=Math.max(1,Math.round(z.base*power*crossBossMult*crossDualMult*openWoundMult*deepCutMult*sawShredMult*parryWeakMult*ghostVulnMult*decoyBackMult*exhaustFragileMult*iaidoSawMult*giantParryMult*(e.exposedUntil>now?V.weakSpot.damage:1)));
        const preHp=e.hp;
        if (sk) sk.dealt=(sk.dealt||0)+Math.min(amount,preHp);
        const fireFlag=!!(z.fire||z.tag==='flame'||z.tag==='scorch'||z.tag==='ember'||z.skill==='synSolarPillar');
        const dealtAmt=this.damageEnemy(e,amount,z.owner,{...impact,...swordInfo,...zoneCritOpts,flags:Object.assign({skill:z.skill,fromX:z.x,fromY:z.y},z.aug||z.copy?{aug:z.skill}:{},fireFlag?{fire:true}:{},z.lightning?{lightning:true}:{})},now);
        if (dealtAmt>0&&crossIgnited) crossIgnited.add(e.id);
        if (focus&&dealtAmt>0) {
          const stacks=e.needleFocusStacks||(e.needleFocusStacks=Object.create(null));
          stacks[z.owner]=focusStacks+1;
        }
        if (z.goldDrop&&dealtAmt>0&&(z.goldDropped||0)<z.goldDrop.max) {
          z.goldDropped=(z.goldDropped||0)+1;
          this.reward(z.owner).drops.push({id:`wb-${++this.sequence}`,x:e.x,y:e.y,xp:z.goldDrop.xp});
        }
        if (z.lifeWaveHeal&&sk&&owner&&preHp>0&&dealtAmt>0) {
          const cap=Math.round(H(owner)*0.15),used=z.waveHealed||0;
          const gain=Math.min(cap-used,Math.max(1,Math.round(Math.min(dealtAmt,preHp)*0.12)));
          if (gain>0) {z.waveHealed=used+gain;sk.pendingHeal=(sk.pendingHeal||0)+gain;sk.immortalSelfHeal=(sk.immortalSelfHeal||0)+gain;}
        }
        // 덧그은 흉터: only a real stroke (base or star line) re-cuts, so echo and re-cut kills never chain.
        if (mod&&mod.own.needleSplinter&&z.skill==='needleRain'&&z.tag!=='splinter'&&!z.copy) {
          e.needleSplinterHits=(e.needleSplinterHits||0)+1;
          if ((preHp>0&&!(e.hp>0))||e.needleSplinterHits>=V.needleSplinter.hitsToTrigger) {
            if (e.needleSplinterHits>=V.needleSplinter.hitsToTrigger) e.needleSplinterHits=0;
            if (now>=(e.splinterAt||0)) {
              e.splinterAt=now+V.needleSplinter.icdMs;
              const v=V.needleSplinter;
              this.zones.push(this.demoBlast({id:`z-${++this.sequence}`,owner:z.owner,skill:'needleRain',look:'ringBurst',tag:'splinter',shape:'circle',x:e.x,y:e.y,r:v.radius,born:now,armAt:now,nextAt:now,ticksLeft:1,until:now+260,power:v.power,base:z.base,hitIds:new Set(),aug:true},now));
            }
          }
        }
        if (mod&&mod.own.rescar&&z.skill==='crossScar'&&(!z.tag||z.tag==='star')&&!z.copy&&preHp>0&&!(e.hp>0)) this.rescarCut(z,e,now);
        if (dealtAmt>0&&e.hp>0&&mod?.own.needleThunderArc&&z.skill==='needleRain'&&!z.copy) {
        e.needleVulnUntil=Math.max(e.needleVulnUntil||0,now+V.needleThunderArc.vulnMs);
        const v=V.needleThunderArc,arcs=this.enemies.filter(o=>!(o.spawnUntil>now)&&!(o.invulnUntil>now)&&o!==e&&o.hp>0&&(o.needleArcIcd||0)<=now&&Math.hypot(o.x-e.x,o.y-e.y)<=v.chainRange+o.r).slice(0,v.chainTargets);
        for (const o of arcs) {o.needleArcIcd=now+v.chainIcdMs;this.damageEnemy(o,Math.max(1,Math.round(z.base*v.chainPower)),z.owner,{flags:{lightning:true,aug:'needleThunderArc',fromX:e.x,fromY:e.y}},now);}
      }
      if (dealtAmt>0&&e.hp>0&&mod?.own.xQ07&&z.skill==='needleRain'&&!z.rain) {
          if (e.tier==='boss') this.applyStatus(e,{slow:[V.xQ07.bossSlow,V.xQ07.bossSlowMs]},now,z.owner,z.base);
          else {
            const ms=Math.round(V.xQ07.stunMs*this.domScale(z.owner,mod));
            e.stunUntil=Math.max(now,e.stunUntil||0)+ms;
            this.markDom(e,z.owner,e.stunUntil,mod);
          }
        }
        if (z.isExplosion&&e.hp>0&&mod) this.applyDemoHit(e,z,mod,now);
        if (z.settle&&e.hp>0) this.batch32Settle(e,z,now);
        if (z.domPulse&&e.hp>0&&now>=(e.domStunCd||0)) {e.domStunCd=now+3000;this.applyStatus(e,{stun:600},now,z.owner,0);}
        if (z.stored>0&&!z.storedSet.has(e.id)) {
          z.storedSet.add(e.id);
          if (e.hp>0) this.damageEnemy(e,Math.max(1,Math.round(z.stored)),z.owner,{flags:{aug:'shockAbsorb',fromX:z.x,fromY:z.y}},now);
        }
        if (sk&&z.skill==='iaido'&&z.tag!=='scorch'&&z.tag!=='iaidoTrail'&&z.tag!=='iaidoChain'&&z.tag!=='iaidoBlink'&&sk.iaido&&!z.copy&&!z.sheath) {
          sk.iaido.hit=true;
          if (mod&&mod.own.iaidoSheathGuard&&dealtAmt>0) {
            if (!sk.iaido.sheathGuard&&owner) {
              sk.iaido.sheathGuard=true;
              this.giveShield({player:owner,id:z.owner,sk,mod,now},V.iaidoSheathGuard.shield*H(owner),V.iaidoSheathGuard.shieldMs,'iaidoSheathGuard');
            }
            if (!sk.iaido.eliteRefund&&(e.tier==='boss'||e.tier==='elite')) {
              sk.iaido.eliteRefund=true;
              sk.refunds.push({id:'iaido',pct:V.iaidoSheathGuard.eliteRefund});
            }
          }
          if (mod&&mod.own.iaidoDeepCut&&dealtAmt>0) {
            e.deepCutUntil=Math.max(e.deepCutUntil||0,now+V.iaidoDeepCut.vulnMs);
            this.bleed(e,z.owner,Math.max(1,Math.round(z.base*V.iaidoDeepCut.bleedPower)),now,V.iaidoDeepCut.bleedMs,false,'iaidoDeepCut');
          }
          if (dealtAmt>0&&mod?.own.xQ08&&!z.tag&&!z.aug&&!z.source&&!sk.iaido.sheathed) {
            sk.iaido.sheathed=true;
            const line=z.shape==='line',angle=line?z.angle+Math.PI:z.angle;
            const x=line?z.x+Math.cos(z.angle)*z.len:z.x,y=line?z.y+Math.sin(z.angle)*z.len:z.y;
            this.zones.push({id:`z-${++this.sequence}`,owner:z.owner,skill:'iaido',look:'iaido',shape:z.shape,x,y,angle,
              len:z.len,w:z.w,r:z.r,born:now,armAt:now+V.xQ08.delayMs,nextAt:now+V.xQ08.delayMs,
              ticksLeft:1,until:now+600,power:V.xQ08.power,base:z.base,hitIds:new Set(),sheath:true,warn:true});
          }
        }
      }
      if (z.status) this.applyStatus(e,z.status,now,z.owner,z.base,z.skill);
      if (z.reverseEcho&&owner&&e.hp>0) this.reverseEchoHit(z,e,owner,mod,state,now);
      if(z.push&&e.hp>0&&!e.fixed){
        if(sk&&mod&&mod.own.recoilSpin)this.recoilSpin(state,now);const out=z.pushOut&&Math.hypot(e.x-z.x,e.y-z.y)>1,dist=Math.hypot(e.x-z.x,e.y-z.y)||1;let dx=out?(e.x-z.x)/dist:Math.cos(z.angle||0),dy=out?(e.y-z.y)/dist:Math.sin(z.angle||0);const mass=Math.max(.5,e.mass||1);
        const domTier=mod&&mod.synergy&&mod.synergy.dominator||0,domCtrl=(domTier>=2?(mod.controlScale||1):1)*(1+(mod?.cartoonKnockback||0));
        if(z.pushSide){const ax=Math.cos(z.angle||0),ay=Math.sin(z.angle||0),side=Math.sign((e.x-z.x)*-ay+(e.y-z.y)*ax)||1;dx=ax*.45-ay*side*.9;dy=ay*.45+ax*side*.9;}e.pushVx=(e.pushVx||0)+dx*z.push*domCtrl/mass;e.pushVy=(e.pushVy||0)+dy*z.push*domCtrl/mass;e.staggerUntil=Math.max(e.staggerUntil||0,now+250);
        if(domTier>=4)e.dominatedUntil=Math.max(e.dominatedUntil||0,now+1750);
        if(z.collide&&!e.wallPush)e.wallPush={owner:z.owner,until:now+V.wallImpact.windowMs,base:z.base,used:false,power:V.tempestEye.collidePower,aug:'tempestEye'};
        if(z.windKnock)e.windKnock={by:z.owner,until:now+900,done:false,base:z.base};
        if((mod?.synergy?.cartoon||0)>=6&&e.tier!=='boss')e.cartoonKnock={by:z.owner,until:now+1500,base:z.base};
        // 균형: a push arms the next sword hit just like a pull does.
        if(sk)sk.balanceReady=true;}
      if (z.mark) this.applyMark(e,z.mark,z.owner,now,z.base);
      if (z.pull&&e.tier!=='boss') {
        const d=Math.hypot(z.x-e.x,z.y-e.y)||1;
        const pullK=z.pull*1.5*(z.tag==='domPulse'?1:this.domScale(null,mod));
        e.pushVx=(e.pushVx||0)+(z.x-e.x)/d*pullK;e.pushVy=(e.pushVy||0)+(z.y-e.y)/d*pullK;
        if (mod&&mod.synergy&&mod.synergy.dominator>=4) e.dominatedUntil=Math.max(e.dominatedUntil||0,now+1500);
        if (sk) sk.balanceReady=true;
      }
    }
    if (mod&&mod.own.sweepAll&&sk&&!z.aug&&!z.copy&&QWER.has(z.skill)) this.sweepCount(sk,z.skill,z.born,list,now);
    const domTierZ=mod&&mod.synergy&&mod.synergy.dominator||0,domCtrlZ=domTierZ>=2?(mod.controlScale||1):1;
    if (crossContacts&&mod&&mod.own.crossGravitySnap) this.batch35CrossSnap(z,crossContacts,now);
    if (crossContacts) for (const e of crossContacts) {
      const cast=z.crossCast,crossHits=(cast.hits.get(e.id)||0)+1;
      cast.hits.set(e.id,crossHits);
      const wasBleeding=e.bleedUntil>now;
      if (mod&&mod.own.crossBloodSip&&owner&&sk) {
        const sip=cast.sip||(cast.sip={healed:0,refunded:false,ids:new Set()});
        if (!sip.ids.has(e.id)&&sip.healed<V.crossBloodSip.maxHealPerCast) {
          sip.ids.add(e.id);
          const step=Math.min(V.crossBloodSip.healPerHit,V.crossBloodSip.maxHealPerCast-sip.healed);
          sip.healed+=step;
          const hpMax=H(owner),amt=Math.round(hpMax*step*(mod.healScale||1));
          if (amt>0) sk.pendingHeal=(sk.pendingHeal||0)+amt;
        }
        if (wasBleeding&&!sip.refunded) {sip.refunded=true;sk.refunds.push({id:'crossScar',ms:V.crossBloodSip.bleedRefundMs});}
      }
      const csDef=def('crossScar');
      const bleedDmg=Math.max(1,Math.round(z.base*(csDef.bleedPower||0.25)*(mod&&mod.own.openWound?1+V.openWound.bleedBonus:1)));
      const bleedMs=(csDef.bleedMs||3000)+(mod&&mod.own.crossRupture?V.crossRupture.extraBleedMs:0);
      if (crossHits===1) this.bleed(e,z.owner,bleedDmg,now,bleedMs,false,'crossScar:1');
      else if (crossHits===2) this.bleed(e,z.owner,bleedDmg,now,bleedMs,false,'crossScar:2');
      // Keep the spell's burn (including its spread and reapply tracking) on an ignited stroke.
      if (mod&&mod.own.crossSearingX&&!crossIgnited?.has(e.id)) this.applyStatus(e,{burn:[V.crossSearingX.burnPower,V.crossSearingX.burnMs]},now,z.owner,z.base);
      if (mod&&mod.own.carvedX&&!e.part&&e.hp>0) e.carvedMark={by:z.owner,until:now+V.carvedX.durationMs,base:z.base};
      if (mod&&mod.own.crossExecution&&e.hp>0&&e.tier!=='boss'&&!e.part&&!e.parentId&&e.hp<=e.hpmax*V.crossExecution.hpBelow) {
        this.damageEnemy(e,e.hp,z.owner,{flags:{skill:'crossScar',aug:'crossExecution',fromX:z.x,fromY:z.y}},now);
        if (sk) sk.refunds.push({id:'crossScar',pct:V.crossExecution.refundPct});
      }
      if (crossHits===1&&mod&&mod.own.xQ05) {const ms=Math.round(V.xQ05.stunMs*domCtrlZ);e.stunUntil=Math.max(e.stunUntil||0,now+ms);if (domTierZ>=4) e.dominatedUntil=Math.max(e.dominatedUntil||0,now+ms+1500);}
      if (crossHits===2) {
        const ms=Math.round((mod&&mod.own.xQ05?V.xQ05.fullStunMs:def('crossScar').stunMs)*domCtrlZ);e.stunUntil=Math.max(e.stunUntil||0,now+ms);
        if (domTierZ>=4) e.dominatedUntil=Math.max(e.dominatedUntil||0,now+ms+1500);
        if (mod&&mod.own.crossWideCut) {
          e.slowUntil=Math.max(e.slowUntil||0,now+Math.round(V.crossWideCut.slowMs*domCtrlZ));
          e.slowFactor=Math.min(e.slowFactor||1,V.crossWideCut.slow);
        }
        if (mod) this.batch24Cross(z,e,mod,sk,now);
      }
    }
    if (z.skill==='slam'&&mod&&mod.own.slamBastion) for (const e of list) e.slamWeakUntil=Math.max(e.slamWeakUntil||0,now+V.slamBastion.debuffMs);
    if (z.skill==='slam'&&mod&&mod.own.slamShatterWave) for (const e of list) e.slamMarkUntil=Math.max(e.slamMarkUntil||0,now+V.slamShatterWave.markMs);
    if (z.skill==='slam'&&mod&&mod.own.comboSlamIgnite&&z.tag!=='slamIgniteBlast') {
      for (const e of list) {
        const wasBurning=e.burnUntil>now;
        this.burn(e,z.owner,Math.max(1,Math.round(z.base*V.comboSlamIgnite.burnPower)),now,V.comboSlamIgnite.burnMs);
        if (wasBurning) {
          this.zones.push({id:`z-${++this.sequence}`,owner:z.owner,skill:'slam',look:'seismicBurst',tag:'slamIgniteBlast',shape:'circle',x:e.x,y:e.y,r:V.comboSlamIgnite.blastRadius,born:now,armAt:now,nextAt:now,ticksLeft:1,until:now+240,power:V.comboSlamIgnite.blastPower,base:z.base,hitIds:new Set(),fire:true,aug:true});
          if (sk&&(sk.slamIgniteRefund||0)<V.comboSlamIgnite.maxRefundMs) {sk.slamIgniteRefund=(sk.slamIgniteRefund||0)+V.comboSlamIgnite.igniteRefundMs;sk.refunds.push({id:'ignite',ms:V.comboSlamIgnite.igniteRefundMs});}
        }
      }
    }
    const domino=z.crossCast&&!z.tag&&!z.aug&&!z.crossCast.dominoFired&&mod?.own.crossDominoCut
      ?crossContacts.find(e=>e.tier==='boss'||e.tier==='elite'||z.crossCast.hits.get(e.id)===2):null;
    if (domino) {
      z.crossCast.dominoFired=true;
      const src=domino,others=this.enemies.filter(o=>!(o.spawnUntil>now)&&!(o.invulnUntil>now)&&o!==src&&o.hp>0&&Math.hypot(o.x-src.x,o.y-src.y)<=V.crossDominoCut.range+o.r).slice(0,V.crossDominoCut.maxTargets);
      if (others.length) for (const o of others) this.spawnMiniCross(z.owner,o.x,o.y,z.base,V.crossDominoCut.powerScale,now,'crossDomino');
      else this.damageEnemy(src,Math.max(1,Math.round(z.base*V.crossDominoCut.soloBonusPower)),z.owner,{flags:{aug:'crossDominoCut'}},now);
    }
    if (z.skill==='parryStance'&&z.counter&&mod&&mod.own.parryWeakPoint) for (const e of list) e.parryWeakUntil=Math.max(e.parryWeakUntil||0,now+V.parryWeakPoint.durationMs);
    if (z.skill==='parryStance'&&z.counter&&mod&&sk) {
      if (mod.own.parryVortexBlade&&(sk.parryVortexProcs||0)<V.parryVortexBlade.maxProcsPerCast) {
        sk.parryVortexProcs=(sk.parryVortexProcs||0)+1;
        const t=list[0],ang=t?Math.atan2(t.y-owner.y,t.x-owner.x):(z.angle||0),shared=new Set(),v=V.parryVortexBlade;
        for (const k of [-1,0,1]) this.zones.push({id:`z-${++this.sequence}`,owner:z.owner,skill:'parryStance',look:'windBlade',tag:'parryVortex',shape:'line',x:owner.x,y:owner.y,angle:ang+k*v.spreadDeg*Math.PI/180,len:v.len,w:v.width,born:now,armAt:now,nextAt:now,ticksLeft:1,until:now+240,power:v.power,base:z.base,hitIds:shared,aug:true});
        this.shaveCooldowns({player:owner,id:z.owner,sk,mod,now},v.otherCdCutMs);
      }
      if (mod.own.comboGiantParry&&!sk.giantParryTriggered) {
        sk.giantParryTriggered=true;
        sk.flags.giantExtend=(owner.skillState?.giant?V.comboGiantParry.extendMs:V.comboGiantParry.giantMs);
      }
    }
    if (z.tag==='twinResWave') for (const e of list) e.twinResVulnUntil=Math.max(e.twinResVulnUntil||0,now+V.twinResonanceWave.vulnMs);
    if (z.tag==='healRadiantBlade') for (const e of list) e.radiantVulnUntil=Math.max(e.radiantVulnUntil||0,now+V.healRadiantBlades.vulnMs);
    if (z.tag==='veilBarrage') for (const e of list) e.veilBarrageVulnUntil=Math.max(e.veilBarrageVulnUntil||0,now+V.veilBladeBarrage.vulnMs);
    if (z.tag==='eternalSpring') for (const e of list) e.springVulnUntil=Math.max(e.springVulnUntil||0,now+1500);
    if (z.tag==='galeResonance') for (const e of list) e.galeResVulnUntil=Math.max(e.galeResVulnUntil||0,now+V.galeResonance.vulnMs);
    if (mod&&mod.own.exhaustResonanceBreak) for (const e of list) if (e.hp>0&&e.exhaustUntil>now) {
      e.exhaustResHits=(e.exhaustResHits||0)+1;
      if (e.exhaustResHits>=V.exhaustResonanceBreak.hits&&now>=(e.exhaustResIcd||0)) {
        e.exhaustResHits=0;e.exhaustResIcd=now+V.exhaustResonanceBreak.enemyIcdMs;
        this.damageEnemy(e,Math.max(1,Math.round(z.base*V.exhaustResonanceBreak.power)),z.owner,{flags:{aug:'exhaustResonanceBreak'}},now);
        e.stunUntil=Math.max(e.stunUntil||0,now+V.exhaustResonanceBreak.stunMs);
        if (sk&&this.icd(sk,'exhaustResRefund',V.exhaustResonanceBreak.refundIcdMs,now)) this.shaveCooldowns({player:owner,id:z.owner,sk,mod,now},V.exhaustResonanceBreak.skillRefundMs);
      }
    }
    if (z.skill==='iaido'&&!z.tag&&!z.aug&&!z.copy&&!z.sheath&&mod&&mod.own.comboIaidoSaw&&!z.sawSpawned) {
      z.sawSpawned=true;
      const ex=z.x+Math.cos(z.angle)*z.len,ey=z.y+Math.sin(z.angle)*z.len,v=V.comboIaidoSaw,sawDef=def('sawThrow'),sawFx=sawDef.fx[0];
      const dur=sawDef.duration,ticks=sawFx.ticks,sawSlow=sawFx.status.slow;
      this.zones.push({id:`z-${++this.sequence}`,owner:z.owner,skill:'sawThrow',look:'sawThrow',shape:'circle',x:ex,y:ey,r:sawFx.r,born:now,armAt:now,nextAt:now,ticksLeft:ticks,every:Math.round(dur/ticks),until:now+dur,power:v.sawPower,base:z.base,status:{slow:[sawSlow[0],sawSlow[1]]},tag:'iaidoSaw',hitIds:new Set(),aug:true});
    }
    if (mod&&mod.own.embeddedNeedles&&z.skill==='needleRain'&&!z.copy) for (const e of list) this.batch24Embed(e,now,mod,sk);
    if (mod&&mod.own.threadBind&&z.skill==='needleRain'&&!z.copy&&!z.rain) this.batch25Bind(list,sk,now);
    if (mod&&mod.own.sawBleed&&z.skill==='sawThrow'&&!z.copy) this.batch25Bleed(list,z,now,mod,sk);
    if (mod&&mod.own.sawArmorShred&&z.skill==='sawThrow') {
      const shredCap=this.stackCap(V.sawArmorShred.maxStacks,mod),shredGain=sk?Math.max(1,this.stackStep(sk,'sawArmorShred',1,mod)):1;
      for (const e of list) {
        e.sawShredStacks=e.sawShredUntil>now?Math.min(shredCap,(e.sawShredStacks||0)+shredGain):Math.min(shredCap,shredGain);
        e.sawShredUntil=now+V.sawArmorShred.vulnMs;
      }
    }
    if (mod&&mod.own.sawMillCore&&z.skill==='sawThrow'&&z.tag!=='miniSaw') {
      for (const s of this.projectiles) if (s.owner==='enemy'&&s.until>now&&!s.unblockable&&Math.hypot(s.x-z.x,s.y-z.y)<=(z.r||80)+(s.r||8)) this.clearShot(s,z.owner,now);
      z.millHits=(z.millHits||0)+list.length;
      while (z.millHits>=V.sawMillCore.hitsPerVolley&&(z.millFired||0)<V.sawMillCore.maxMiniPerCast) {
        z.millHits-=V.sawMillCore.hitsPerVolley;z.millFired=(z.millFired||0)+V.sawMillCore.miniCount;
        const t=this.enemies.filter(e=>!(e.spawnUntil>now)&&!(e.invulnUntil>now)&&e.hp>0).sort((a,b)=>Math.hypot(a.x-z.x,a.y-z.y)-Math.hypot(b.x-z.x,b.y-z.y))[0];
        if (t) {
          const ang=Math.atan2(t.y-z.y,t.x-z.x);
          for (const k of [-0.15,0.15]) this.zones.push({id:`z-${++this.sequence}`,owner:z.owner,skill:'sawThrow',look:'thrust',tag:'miniSaw',shape:'line',x:z.x,y:z.y,angle:ang+k,len:V.sawMillCore.miniRange,w:36,born:now,armAt:now,nextAt:now,ticksLeft:1,until:now+220,power:V.sawMillCore.miniPower,base:z.base,hitIds:new Set(),aug:true});
        }
      }
    }
    if (z.tag==='prison'&&z.prisonIntercept) for (const e of list) {
      if (e.hp>0&&!z.intercepted.has(e.id)) {
        z.intercepted.add(e.id);
        this.cancelDash(e,now);
        const angle=Math.atan2(e.y-z.y,e.x-z.x);
        const at={x:z.x+Math.cos(angle)*z.r,y:z.y+Math.sin(angle)*z.r};
        this.addRenderZone('wallIntercept','bossInterceptContact',at,now,250,{owner:z.owner,look:'bossInterceptContact',armAt:now,r:Math.min(38,e.r)});
        e.stunUntil=Math.max(e.stunUntil||0,now+Math.round(V.wallIntercept.stunMs*this.domScale(z.owner)));this.markDom(e,z.owner,e.stunUntil);
      }
    }
    if (z.skill==='iaido'&&!z.tag&&!z.aug&&!z.copy&&!z.sheath&&!z.source&&owner&&mod&&mod.own.iaidoBlink) {
      const v=V.iaidoBlink,pad=(owner.r||25)+10,lim=rules.worldLimit(this.mode)-pad;
      let tx=z.shape==='line'?z.x+Math.cos(z.angle)*z.len:z.x;
      let ty=z.shape==='line'?z.y+Math.sin(z.angle)*z.len:z.y;
      tx=Math.max(-lim,Math.min(lim,tx));ty=Math.max(-lim,Math.min(lim,ty));
      if (this.bossRing) {
        const point=clampArenaPoint(this.currentBossArena(now),tx,ty,owner.r||25);
        tx=point.x;ty=point.y;
      }
      const dx=tx-owner.x,dy=ty-owner.y;
      if (dx||dy) {this.playerCorrections.push({id:z.owner,dx,dy,dvx:0,dvy:0});owner.x=tx;owner.y=ty;}
      const until=now+v.invulnerableMs;
      this.invulnerableUntil.set(z.owner,Math.max(this.invulnerableUntil.get(z.owner)||0,until));
      owner.invulnerableUntil=Math.max(owner.invulnerableUntil||0,until);
      const blast={id:`z-${++this.sequence}`,owner:z.owner,skill:'iaido',look:'iaido',tag:'iaidoBlink',shape:'circle',x:tx,y:ty,r:v.radius,angle:z.angle,
        born:now,armAt:now,nextAt:now,every:0,ticksLeft:0,until:now+350,power:v.power,base:z.base,push:v.push,pushOut:true,hitIds:new Set(),aug:true};
      this.zones.push(blast);
      this.fireZone(blast,owner,now);
    }
  },
  applyStatus(e,st,now,by,base,skill){
    if(e.spawnUntil>now)return;
    const boss=e.tier==='boss',slowedBefore=e.skSlowUntil>now;
    const owner=by&&this.playerInfo.get(by),mod=owner&&modifiers(owner.augments);
    const domTier=mod&&mod.synergy&&mod.synergy.dominator||0,ctrl=domTier>=2?(mod.controlScale||1):1;
    let ccEnd=0;
    // Repeated hard control within 3s halves, then becomes a 30% slow.
    const hard=ms=>{
      const scaled=Math.round(ms*ctrl);
      e.ccCount=now-(e.ccAt||-Infinity)<3000?(e.ccCount||0)+1:1;e.ccAt=now;
      if (boss||e.ccCount>=3) {e.skSlow=Math.min(e.skSlow&&e.skSlowUntil>now?e.skSlow:1,.7);e.skSlowUntil=Math.max(e.skSlowUntil||0,now+scaled);ccEnd=Math.max(ccEnd,now+scaled);return 0;}
      const dur=e.ccCount===2?scaled/2:scaled;
      ccEnd=Math.max(ccEnd,now+dur);
      return dur;
    };
    if (st.root) {
      const ms=hard(st.root),until=now+ms;
      if(ms){
        e.stunUntil=Math.max(e.stunUntil||0,until);
        e.rootedBy=by;e.rootedUntil=Math.max(e.rootedUntil||0,until);
        if (skill==='freezeWave'||skill==='slamFreeze') e.iceRootUntil=Math.max(e.iceRootUntil||0,until);
        if (skill==='slamFreeze'&&mod?.own.xF08) {
          const iceBreak=e.iceBreak||(e.iceBreak=Object.create(null));
          iceBreak[by]=until;
        }
      }
    }
    if (st.stun) {const ms=hard(st.stun);if (ms) e.stunUntil=Math.max(e.stunUntil||0,now+ms);}
    if (st.slow) {
      const f=st.slow[0],dur=Math.round(st.slow[1]*ctrl);
      if (!(e.skSlowUntil>now)||f<e.skSlow) e.skSlow=f;
      e.skSlowUntil=Math.max(e.skSlowUntil||0,now+dur);
      ccEnd=Math.max(ccEnd,now+dur);
    }
    if (domTier>=4&&ccEnd>now) e.dominatedUntil=Math.max(e.dominatedUntil||0,ccEnd+1500);
    if (st.slow&&mod&&mod.own.thermalShock) this.batch33Thermal(e,by,now);
    if (st.burn) {
      const dmg=Math.max(1,Math.round(base*st.burn[0]));
      // Burns keep their own duration (burn:[power,ms]); 3s when none is given.
      const bursts=mod?.own.igniteBurst&&e.igniteBy===by&&now>=(e.igniteBurstAt?.[by]||0);
      if (bursts||!(e.burnUntil>now)||dmg>=(e.burnDamage||0)) this.burn(e,by,dmg,now,st.burn[1]||undefined,true,0,!!st.inclusiveBurnEnd);
    }
    if (st.bleed) this.bleed(e,by,Math.max(1,Math.round(base*st.bleed[0])),now,st.bleed[1],true);
    this.batch18Status(e,st,now,by);
    this.batch21Status(e,st,now,by);
    this.batch22Status(e,st,now,by,slowedBefore);
  },
  modOf(by){
    const owner=by&&this.playerInfo.get(by);
    return owner?modifiers(owner.augments):null;
  },
  domScale(by,mod=this.modOf(by)){
    return mod&&mod.synergy&&mod.synergy.dominator>=2?(mod.controlScale||1):1;
  },
  markDom(e,by,endAt,mod=this.modOf(by)){
    if (mod&&mod.synergy&&mod.synergy.dominator>=4&&e&&endAt) e.dominatedUntil=Math.max(e.dominatedUntil||0,endAt+1500);
  },
  bleed(e,by,dmg,now,ms=3000,fromStatus=false,source='default'){
    const owner=this.playerInfo.get(by);
    if (source!=='bloodStorm'&&owner&&modifiers(owner.augments).own.bloodStorm) dmg=Math.max(1,Math.round(dmg*(1+V.bloodStorm.bleed)));
    const active=e.bleedUntil>now;
    e.bleeds=(e.bleeds||[]).filter(b=>b.until>now);
    const cur=e.bleeds.find(b=>b.source===source&&b.by===by);
    if (cur) {cur.dmg=dmg;cur.until=now+ms;}
    else e.bleeds.push({source,by,dmg,until:now+ms,nextTick:now+1000});
    if (!active) e.bleedTick=now+1000;
    e.bleedUntil=Math.max(...e.bleeds.map(b=>b.until),0);
    e.bleedBy=by;
    e.bleedDamage=e.bleeds.reduce((s,b)=>s+b.dmg,0);
    if (!fromStatus&&by) this.batch21Status(e,{bleed:true},now,by);
  },
  applyMark(e,m,by,now,base){
    if (m.tag==='eye') {const r=this.reward(by);if (r) r.marks=(r.marks||[]).concat([{id:e.id,x:e.x,y:e.y,tag:'eye'}]);return;}
    e.seal={by,born:now,until:now+m.ms,need:m.hits,hits:0,power:m.power,base};
  },
  skillSpeedFactor(e,now){
    if (e.stunUntil>now) return 0;
    let f=e.skSlowUntil>now?e.skSlow:1;
    if (e.overheated&&e.burnUntil>now) f=Math.min(f,0.7);
    return f;
  },
  // Decoys draw non-boss enemies within range.
  decoyFor(e,now){
    if (e.part||e.tier==='part') return null;
    if (e.infightUntil>now&&!e.tier) {
      const o=this.enemies.filter(x=>!(x.spawnUntil>now)&&!(x.invulnUntil>now)&&x!==e&&x.hp>0&&!x.part&&!x.parentId).sort((a,b)=>near(a,e)-near(b,e))[0];
      if (o) return {_id:`infight-${o.id}`,x:o.x,y:o.y,r:o.r||24,hp:o.hp,decoy:true};
    }
    let best=null,gap=Infinity;
    for (const d of this.decoys) {
      const dist=Math.hypot(d.x-e.x,d.y-e.y);
      if (now<d.until&&d.hp>0&&dist<d.r&&dist<gap&&(!d.scarecrow||this.scarecrowLure(e,d,now))&&(!d.normalOnly||!e.tier)) {gap=dist;best=d;}
    }
    for (const ally of this.tamedVariantTargets(now)) {
      const dist=near(ally,e);
      if (dist<gap&&dist<V.anomalyTamer.tauntRange+ally.r) {gap=dist;best=ally;}
    }
    if (best?.tamed) return best;
    return best?{_id:`decoy-${best.id}`,x:best.x,y:best.y,r:24,hp:best.hp,decoy:true}:null;
  },
  // Pushed enemies: 충돌 연쇄 (into another enemy) and 벽 꿍 (into the map edge).
  pushTick(now){
    const edge=rules.worldLimit(this.mode),v=V.wallBang,c=V.chainCollision,k=V.chainKnock;
    for (const e of this.enemies) {
      if (!(e.hp>0)) continue;
      if (e.tier==='boss') {
        if (e.phSeen!==e.phase) {
          if (e.phase==='recover'&&e.phSeen&&!QUIET_PHASES.has(e.phSeen)) e.openAt=now;
          e.phSeen=e.phase;
        }
      }
      const rk=e.reverseKnock;
      if (rk) {
        const sp=Math.hypot(e.pushVx||0,e.pushVy||0),owner=this.playerInfo.get(rk.by),om=owner&&modifiers(owner.augments);
        if (now>=rk.until||!om?.own.reverseKnockStun||sp<V.reverseKnockStun.minSpeed) e.reverseKnock=null;
        else {
          const hitWall=Math.abs(e.x)>=edge-(e.r||0)-1||Math.abs(e.y)>=edge-(e.r||0)-1;
          const other=!hitWall&&this.enemies.some(x=>x!==e&&x.hp>0&&(!e.parentId||x.parentId!==e.parentId)&&x.id!==e.parentId&&x.parentId!==e.id&&near(x,e)<(x.r||20)+(e.r||20)+4);
          if (hitWall||other) {
            e.reverseKnock=null;
            e.reverseStunUntil=now+Math.round(V.reverseKnockStun.stunMs*this.domScale(rk.by,om));
            e.stunUntil=Math.max(e.stunUntil||0,e.reverseStunUntil);this.markDom(e,rk.by,e.reverseStunUntil,om);
            this.cancelDash(e,now);
          }
        }
      }
      const wk=e.windKnock;
      if (wk&&!wk.done) {
        const sp=Math.hypot(e.pushVx||0,e.pushVy||0);
        if (now>=wk.until) e.windKnock=null;
        else if (sp>=140) {
          const hitWall=Math.abs(e.x)>=edge-(e.r||0)-1||Math.abs(e.y)>=edge-(e.r||0)-1;
          const other=this.enemies.find(x=>x!==e&&x.hp>0&&!x.part&&x.parentId!==e.parentId&&x.id!==e.parentId&&x.parentId!==e.id&&near(x,e)<(x.r||20)+(e.r||20)+6);
          if (hitWall||other) {
            wk.done=true;
            const colDmg=Math.max(1,Math.round(wk.base*0.9));
            this.damageEnemy(e,colDmg,wk.by,{flags:{aug:'synWindCollision',shock:true,fromX:e.x,fromY:e.y}},now);
            if (other&&other.hp>0) this.damageEnemy(other,colDmg,wk.by,{flags:{aug:'synWindCollision',shock:true,fromX:e.x,fromY:e.y}},now);
          }
        }
      }
      const ck=e.cartoonKnock;
      if (ck) {
        if (now>=ck.until) e.cartoonKnock=null;
        else if (Math.hypot(e.pushVx||0,e.pushVy||0)>=120) {
          const hitWall=Math.abs(e.x)>=edge-(e.r||0)-1||Math.abs(e.y)>=edge-(e.r||0)-1;
          const other=this.enemies.find(x=>x!==e&&x.hp>0&&!x.part&&x.parentId!==e.parentId&&x.id!==e.parentId&&x.parentId!==e.id&&near(x,e)<(x.r||20)+(e.r||20)+6);
          if (hitWall||other) {
            e.cartoonKnock=null;
            this.zones.push({id:`z-${++this.sequence}`,owner:ck.by,skill:'synCartoon',look:'cartoonCrash',tag:'cartoonCrash',shape:'circle',x:e.x,y:e.y,r:140,born:now,armAt:now,nextAt:now,ticksLeft:1,until:now+320,power:1.0,status:{slow:[0.65,1500]},base:ck.base,hitIds:new Set(),aug:true,isExplosion:true});
          }
        }
      }
      const vx=e.pushVx||0,vy=e.pushVy||0;
      if (Math.hypot(vx,vy)<Math.min(v.minSpeed,c.minSpeed,k.minSpeed)) {if (e.bang) e.bang=null;e.billBounce=0;e.billiard=null;continue;}
      if (e.fixed||e.part) continue;
      if (!e.bang) {
        if (now<(e.bangSkip||0)) continue;
        e.bang={by:e.lastBy&&now-(e.lastByAt||0)<1000?e.lastBy:null,hit:false};
        if (e.bang.by&&e.tier!=='boss') this.pushWave(e,e.bang.by,now);
      }
      const by=e.bang.by,pusher=by&&this.playerInfo.get(by),pm=pusher&&modifiers(pusher.augments);
      if (!pm) continue;
      const lim=edge-(e.r||0)-.5;
      if (pm.own.wallRebound) this.batch22Wall(e,by,vx,vy,lim,now);
      if (pm.own.wallBang&&!e.bang.hit&&Math.hypot(vx,vy)>=v.minSpeed&&((e.x>=lim&&vx>0)||(e.x<=-lim&&vx<0)||(e.y>=lim&&vy>0)||(e.y<=-lim&&vy<0))) this.wallBangHit(e,by,pusher,pm,now);
      if (pm.own.chainCollision&&Math.hypot(vx,vy)>=c.minSpeed&&now>=(e.collideAt||0)) {
        const other=this.enemies.find(x=>x!==e&&x.hp>0&&!x.part&&now>=(x.collideAt||0)&&near(x,e)<(x.r||20)+(e.r||20)+4);
        if (other) for (const t of [e,other]) {
          t.collideAt=now+c.intervalMs;
          this.applyStatus(t,{stun:c.stunMs},now,by,0);
        }
      }
      this.batch21Clash(e,by,pm,vx,vy,now);
      if (pm.own.knockbackBilliards) this.billiardTick(e,by,pusher,pm,now,edge,vx,vy);
      if (pm.own.chainKnock&&!e.bang.knocked&&(e.bang.depth||0)<k.maxChain&&Math.hypot(vx,vy)>=k.minSpeed) {
        const group=e.bang.group||(e.bang.group=new Set([e.id]));
        const other=this.enemies.find(x=>!group.has(x.id)&&x.hp>0&&!x.part&&!x.fixed&&near(x,e)<(x.r||20)+(e.r||20)+4);
        if (other) this.knockChain(e,other,by,pusher,pm,now);
      }
    }
    for (const [id,state] of this.attackState) if (state.sk&&state.sk.collapse) this.collapseTick(id,state.sk,now);
  },
  // 연쇄 넉백: a shoved enemy hands its push to the one it hits.
  knockChain(e,other,by,pusher,pm,now){
    const state=this.attackState.get(by);if (!state) return;
    const sk=this.sk(state),k=V.chainKnock,group=e.bang.group;
    e.bang.knocked=true;group.add(other.id);
    const carry=k.carry*(other.tier==='boss'?.35:1)/Math.max(.5,other.mass||1)*Math.max(.5,e.mass||1);
    other.pushVx=(other.pushVx||0)+(e.pushVx||0)*carry;other.pushVy=(other.pushVy||0)+(e.pushVy||0)*carry;
    other.staggerUntil=Math.max(other.staggerUntil||0,now+300);this.markDom(other,by,other.staggerUntil,pm);
    this.damageEnemy(other,Math.max(1,Math.round(this.skillBase(pusher,pm,sk,now)*k.power)),by,{flags:{aug:'chainKnock',fromX:e.x,fromY:e.y}},now);
    if (other.hp>0) other.bang={by,hit:false,depth:(e.bang.depth||0)+1,group};
  },
  // 중심 붕괴: enough enemies shoved at once get pulled together, then burst.
  pushWave(e,by,now){
    const pusher=this.playerInfo.get(by),pm=pusher&&modifiers(pusher.augments);
    if (!pm||!pm.own.collapse) return;
    const state=this.attackState.get(by);if (!state) return;
    const sk=this.sk(state),v=V.collapse;
    let w=sk.wave;
    if (!w||now-w.t0>v.windowMs) w=sk.wave={t0:now,ids:new Set(),done:false};
    w.ids.add(e.id);
    if (w.done||w.ids.size<v.targets||now<(sk.collapseAt||0)) return;
    const list=[...w.ids].map(id=>this.byId(id)).filter(o=>o&&o.hp>0);
    if (list.length<v.targets) return;
    w.done=true;sk.collapseAt=now+v.intervalMs;
    for (const o of list) this.markDom(o,by,now+v.delayMs,pm);
    const cx=list.reduce((a,o)=>a+o.x,0)/list.length,cy=list.reduce((a,o)=>a+o.y,0)/list.length;
    sk.collapse={ids:list.map(o=>o.id),at:now+v.delayMs,cx,cy,last:now,base:this.skillBase(pusher,pm,sk,now)};
    this.zones.push({id:`z-${++this.sequence}`,owner:by,skill:'gravityWell',look:'gravityWell',shape:'circle',x:cx,y:cy,r:120,born:now,armAt:now,nextAt:now,ticksLeft:1,until:now+v.delayMs,power:0,base:0,hitIds:new Set(),aug:true});
  },
  collapseTick(id,sk,now){
    const c=sk.collapse,live=c.ids.map(i=>this.byId(i)).filter(o=>o&&o.hp>0);
    const rest=Math.max(1,c.at-c.last),step=Math.min(1,(now-c.last)/rest);
    c.last=now;
    for (const o of live) if (o.tier!=='boss'&&!o.fixed) {o.x+=(c.cx-o.x)*step;o.y+=(c.cy-o.y)*step;o.pushVx=0;o.pushVy=0;}
    if (now<c.at) return;
    sk.collapse=null;
    this.reward(id).hits.push({id:`col-${++this.sequence}`,x:c.cx,y:c.cy,r:120,damage:0,burst:'corpse'});
    const d=this.demoMods(id),dScale=d?d.dScale:1;
    for (const o of live) {
      this.damageEnemy(o,Math.max(1,Math.round(c.base*V.collapse.power*dScale)),id,{flags:{aug:'collapse',fromX:c.cx,fromY:c.cy}},now);
      if (d&&o.hp>0) this.applyDemoHit(o,{owner:id},d.mod,now);
    }
    if (d&&d.tier>=6) this.onDemoExplosion(id,d.p,d.mod,d.sk,{x:c.cx,y:c.cy},Math.round(120*d.rScale),V.collapse.power*dScale,now,null);
  },
  wallBangHit(e,by,pusher,pm,now){
    const state=this.attackState.get(by);if (!state) return;
    const sk=this.sk(state);
    e.bang.hit=true;
    this.damageEnemy(e,Math.max(1,Math.round(this.skillBase(pusher,pm,sk,now)*V.wallBang.power)),by,{flags:{aug:'wallBang',fromX:e.x,fromY:e.y}},now);
  },
  // 불씨 전이: a burning enemy lights the ones it touches, once.
  emberTick(now){
    for (const e of this.enemies) {
      if (!(e.hp>0)||!(e.burnUntil>now)||e.emberGen||!e.burnBy||e.part) continue;
      const owner=this.playerInfo.get(e.burnBy);
      if (!owner||!modifiers(owner.augments).own.emberSpread) continue;
      const v=V.emberSpread;
      for (const o of this.enemies) {
        if (o===e||!(o.hp>0)||o.part||o.burnUntil>now||near(o,e)>=(o.r||20)+(e.r||20)+2) continue;
        this.burn(o,e.burnBy,Math.max(1,Math.round(e.burnDamage*v.power)),now,v.durationMs);
        o.emberGen=1;
      }
    }
  },
  // 톱날 대소동: the saw keeps moving, turns around at arena/leash edges, and redirects at enemy centers.
  bounceZone(z,now,dt){
    const b=z.bounce,owner=this.playerInfo.get(z.owner),omod=owner?modifiers(owner.augments):null;
    const from={x:z.x,y:z.y},hitDx=z.dirX,hitDy=z.dirY;
    const lim=rules.worldLimit(this.mode)-(z.r||0);
    if (b.left>0) {z.x+=z.dirX*b.speed*dt;z.y+=z.dirY*b.speed*dt;}
    let turned=false;
    if (Math.abs(z.x)>lim) {z.x=Math.max(-lim,Math.min(lim,z.x));z.dirX=-z.dirX;turned=true;}
    if (Math.abs(z.y)>lim) {z.y=Math.max(-lim,Math.min(lim,z.y));z.dirY=-z.dirY;turned=true;}
    const leash=520;
    if (b.left>0&&!turned&&owner&&owner.hp>0) {
      const od=near(z,owner);
      if (od>leash) {
        const nx=(z.x-owner.x)/od,ny=(z.y-owner.y)/od;
        z.x=owner.x+nx*leash;z.y=owner.y+ny*leash;
        const target=this.enemies.filter(o=>!(o.spawnUntil>now)&&!(o.invulnUntil>now)&&o.hp>0&&!o.part&&near(o,owner)<=leash+120).sort((a,c)=>near(a,z)-near(c,z))[0];
        if (target) {
          const td=near(target,z)||1;
          z.dirX=(target.x-z.x)/td;z.dirY=(target.y-z.y)/td;
        } else {
          const dot=z.dirX*nx+z.dirY*ny;
          if (dot>0) {z.dirX-=2*dot*nx;z.dirY-=2*dot*ny;}
          else {z.dirX=-nx;z.dirY=-ny;}
        }
        turned=true;
      }
    }
    for (const e of this.enemies) {
      if (!(e.hp>0)||firstCircleHit(from.x,from.y,z.x,z.y,e.x,e.y,(z.r||0)+(e.r||20))===null||now<(b.rehit.get(e.id)||0)) continue;
      b.rehit.set(e.id,now+b.rehitMs);
      this.damageEnemy(e,Math.max(1,Math.round(z.base*z.power)),z.owner,{impactX:hitDx,impactY:hitDy,flags:{skill:z.skill,aug:z.skill,fromX:z.x,fromY:z.y}},now);
      if (e.hp>0&&z.status) this.applyStatus(e,z.status,now,z.owner,z.base);
      if (omod&&omod.own.sawBleed&&!z.copy&&e.hp>0) {const ost=this.attackState.get(z.owner);this.batch25Bleed([e],z,now,omod,ost&&this.sk(ost));}
    }
    if (b.rehit.size>96) for (const [k,t] of b.rehit) if (now>t) b.rehit.delete(k);
    if (b.left>0&&!turned&&!b.pierce) for (const e of this.enemies) {
      if (!(e.hp>0)||e.part||now<(b.hitAt.get(e.id)||0)) continue;
      const d=near(z,e);
      if (d>=(z.r||0)+(e.r||0)) continue;
      const nearCenter=d<=Math.max(e.r||16,(z.r||0)*.45)||(z.x-e.x)*z.dirX+(z.y-e.y)*z.dirY>=0;
      if (!nearCenter) continue;
      b.hitAt.set(e.id,now+300);
      const next=this.enemies.filter(o=>!(o.spawnUntil>now)&&!(o.invulnUntil>now)&&o!==e&&o.hp>0&&!o.part&&near(o,z)<650).sort((a,c)=>near(a,z)-near(c,z))[0];
      if (next) {
        const nd=near(next,z)||1;
        z.dirX=(next.x-z.x)/nd;z.dirY=(next.y-z.y)/nd;
        turned=true;
      } else {
        const nx=(z.x-e.x)/(d||1),ny=(z.y-e.y)/(d||1),dot=z.dirX*nx+z.dirY*ny;
        if (dot<0) {z.dirX-=2*dot*nx;z.dirY-=2*dot*ny;turned=true;}
      }
      break;
    }
    if (b.hitAt.size>64) b.hitAt.clear();
    if (turned) b.left--;
  },
  soulDoll(e,credit,killer,mod,sk,now){
    const v=V.allyConvert;
    sk.dolls=(sk.dolls||[]).filter(z=>z.until>now);
    while (sk.dolls.length>=v.max) sk.dolls.shift().until=now;
    const z={id:`z-${++this.sequence}`,owner:credit,skill:'allyConvert',look:'soulDoll',tag:'soulDoll',shape:'circle',x:e.x,y:e.y,r:v.radius,born:now,armAt:now+v.intervalMs,nextAt:now+v.intervalMs,every:v.intervalMs,
      ticksLeft:Math.round(v.durationMs/v.intervalMs),until:now+v.durationMs,power:v.power,base:this.skillBase(killer,mod,sk,now),hitIds:new Set(),aug:true};
    this.zones.push(z);sk.dolls.push(z);
  },
  miniKingTarget(z,owner,now){
    const v=V.miniBossFriend;
    let target=null,best=Infinity;
    for (const e of this.enemies) {
      if (e.part||e.hp<=0||e.spawnUntil>now||e.invulnUntil>now||near(e,owner)>v.leashRadius+e.r) continue;
      const distance=near(e,z)-e.r;
      if (distance<best) {target=e;best=distance;}
    }
    return target;
  },
  miniKingDashDistance(z,owner,dx,dy,length){
    const limit=rules.worldLimit(this.mode)-z.r;
    return Math.max(0,Math.min(length,miniKingLeashDistance(z,owner,dx,dy),
      dx?(Math.sign(dx)*limit-z.x)/dx:Infinity,dy?(Math.sign(dy)*limit-z.y)/dy:Infinity));
  },
  stepMiniKing(z,owner,now,dt){
    if (!owner||owner.hp<=0) {z.until=now;return;}
    if (now>=z.until) return;
    const v=V.miniBossFriend;
    const ownerDistance=near(z,owner);
    if (ownerDistance>v.leashRadius) {
      const scale=v.leashRadius/ownerDistance;
      z.x=owner.x+(z.x-owner.x)*scale;z.y=owner.y+(z.y-owner.y)*scale;
      // A quick player dash can pull the summon and its pending attack together.
      if (z.slashZone?.ticksLeft>0) {z.slashZone.x=z.x;z.slashZone.y=z.y;}
      if (z.dashZone?.until>now) {z.dashZone.x=z.x;z.dashZone.y=z.y;}
    }
    if (now<(z.stillUntil||0)||z.dashZone?.until>now) return;
    let target=z.pursuitTarget;
    if (!target||target.hp<=0||target.invulnUntil>now||near(target,owner)>v.leashRadius+target.r) {
      target=z.pursuitTarget=null;
      if (now>=(z.retargetAt||0)) {
        z.retargetAt=now+200;
        target=z.pursuitTarget=this.miniKingTarget(z,owner,now);
      }
    }
    const destination=target||owner,d=near(destination,z);
    const dx=d>0?(destination.x-z.x)/d:0,dy=d>0?(destination.y-z.y)/d:-1;
    const moveRange=target?(z.tech===0?120:z.tech===1?280:340):90;
    const step=Math.min(v.moveSpeed*dt,Math.max(0,d-moveRange),miniKingLeashDistance(z,owner,dx,dy));
    if (step>0) {z.x+=dx*step;z.y+=dy*step;}
    if (!target||now<z.readyAt||near(target,z)>moveRange+target.r) return;
    const tech=z.tech,windup=tech===0?v.slash.windup:tech===1?v.dash.windup:0;
    if (now+windup>=z.until) return;
    const state=this.combatState(z.owner,owner.lv||1),sk=this.sk(state),mod=modifiers(owner.augments);
    const ctx=this.ctxAt(owner,z.owner,sk,mod,now,{x:z.x,y:z.y},dx,dy);
    const attack='miniBossFriend',speed=this.summonSpeedMult(mod,sk,now);
    z.tech=(z.tech+1)%3;
    z.readyAt=now+Math.round(v.recoveryMs/speed);
    z.impactAt=now;
    if (tech===0) {
      const f=v.slash;
      z.slashZone=this.addZone(ctx,attack,{look:'miniKingSlash',shape:'cone',len:f.len,spread:f.spread,delay:f.windup,last:250,power:f.power,warn:true,tag:'miniKingSlash'},{aug:true});
      z.stillUntil=now+f.windup;
    } else if (tech===1) {
      const f=v.dash,span=this.miniKingDashDistance(z,owner,dx,dy,f.len);
      z.dashZone=this.addTravelingLine(ctx,attack,{look:'miniKingDash',length:span,width:f.width,speed:f.speed,power:f.power,delay:f.windup,tag:'miniKingDash'},{actor:z,aug:true});
      z.stillUntil=now+f.windup;
      z.readyAt=Math.max(z.readyAt,z.stillUntil+span/f.speed*1000+200);
    } else {
      const f=v.wave,a=Math.atan2(dy,dx),hitIds=new Set();
      for (const offset of [-f.spread,0,f.spread]) {
        ctx.dx=Math.cos(a+offset);ctx.dy=Math.sin(a+offset);
        this.addTravelingLine(ctx,attack,{look:'miniKingWave',length:f.len,width:f.width,speed:f.speed,power:f.power,tag:'miniKingWave'},{hitIds,aug:true});
      }
    }
  },
  mirrorShot(s){
    const lim=rules.worldLimit(this.mode),v=V.mirrorRoom;
    let bounced=false;
    if (Math.abs(s.x)>=lim) {s.vx=-s.vx;s.x=Math.max(-lim,Math.min(lim,s.x));bounced=true;}
    if (Math.abs(s.y)>=lim) {s.vy=-s.vy;s.y=Math.max(-lim,Math.min(lim,s.y));bounced=true;}
    if (!bounced) return;
    s.mirrored=true;s.hitIds=[];s.damage=Math.round(s.damage*(1+v.damage));s.until+=v.extraFlightMs;
  },
  mirrorFlight(z){
    const lim=rules.worldLimit(this.mode),v=V.mirrorRoom;
    let bounced=false;
    if (Math.abs(z.x)>=lim) {z.dirX=-z.dirX;z.x=Math.max(-lim,Math.min(lim,z.x));bounced=true;}
    if (Math.abs(z.y)>=lim) {z.dirY=-z.dirY;z.y=Math.max(-lim,Math.min(lim,z.y));bounced=true;}
    if (!bounced) return;
    z.mirrored=true;z.power*=1+v.damage;z.flight.range+=z.flight.speed*v.extraFlightMs/1000;
  },
  batch16Tick(players,now,dt){
    const lim=rules.worldLimit(this.mode),pve=this.mode==='pve';
    const move=(o,dx,dy,r)=>{o.x=Math.max(-lim+r,Math.min(lim-r,o.x+dx));o.y=Math.max(-lim+r,Math.min(lim-r,o.y+dy));};
    for (const p of players) {
      const id=String(p._id),st=this.attackState.get(id),sk=st&&st.sk;
      if (!sk) continue;
      const g=sk.gravToy;
      if (g&&now<g.until&&pve) {
        const gm=modifiers(p.augments),step=V.gravityToy.speed*dt*this.domScale(id,gm);
        for (const e of this.enemies) if (e.hp>0&&!e.part&&!e.parentId&&!e.fixed&&e.tier!=='boss') {move(e,g.dx*step,g.dy*step,e.r||20);this.markDom(e,id,g.until,gm);}
        for (const s of this.projectiles) if (s.owner==='enemy') {s.x+=g.dx*step;s.y+=g.dy*step;}
      }
      if (pve&&modifiers(p.augments).own.xpBomb) {
        const v=V.xpBomb;
        let n=0;
        for (let i=this.orbs.length-1;i>=0&&n<v.maxPerTick;i--) {
          const o=this.orbs[i];
          if (o.kind==='capture'||o.kind==='chest'||o.vac||!(o.born>0)||now-o.born<v.fuseMs) continue;
          this.orbs.splice(i,1);n++;
          this.boom(id,'xpBomb',{x:o.x,y:o.y},v.radius,v.power,now,{look:'xpBomb',tag:'xpBomb'});
        }
      }
    }
    for (const e of this.enemies) {
      if (!(e.hp>0)) continue;
      if (e.infightUntil>now&&now>=(e.infightHitAt||0)) {
        const v=V.enemyInfighting,owner=this.playerInfo.get(e.infightBy);
        const o=owner&&this.enemies.find(x=>x!==e&&x.hp>0&&!x.part&&!x.parentId&&near(x,e)<(x.r||20)+(e.r||20)+8);
        if (o) {
          const mod=modifiers(owner.augments),amount=Math.max(1,Math.round(this.skillBase(owner,mod,this.sk(this.combatState(e.infightBy,owner.lv||1)),now)*v.power));
          e.infightHitAt=now+v.hitMs;
          if (o.infightUntil>now) o.infightHitAt=now+v.hitMs;
          this.damageEnemy(e,amount,e.infightBy,{flags:{aug:'enemyInfighting',shock:true,fromX:o.x,fromY:o.y}},now);
          this.damageEnemy(o,amount,e.infightBy,{flags:{aug:'enemyInfighting',shock:true,fromX:e.x,fromY:e.y}},now);
          continue;
        }
      }
      if (!e.part&&e.exhaustSpreads?.length) {
        e.exhaustSpreads=e.exhaustSpreads.filter(cast=>cast.until>now);
        for (const cast of e.exhaustSpreads) for (const o of this.enemies) {
          if (!(o.hp>0)||o.part||cast.seen.has(o.id)||near(o,e)>=(o.r||20)+(e.r||20)+4) continue;
          cast.seen.add(o.id);
          o.exhaustUntil=Math.max(o.exhaustUntil||0,cast.until);
          (o.exhaustSpreads||(o.exhaustSpreads=[])).push(cast);
          this.addRenderZone('exhaustPandemic','exhaustPandemic',{x:(e.x+o.x)/2,y:(e.y+o.y)/2},now,280,{look:'exhaustPandemic',r:34});
        }
      }
      if (e.burnUntil>now&&e.burnBy&&!e.part&&now>=(e.fusionAt||0)) {
        const owner=this.playerInfo.get(e.burnBy);
        if (!owner||!modifiers(owner.augments).own.igniteFusion) continue;
        const o=this.enemies.find(x=>x!==e&&x.hp>0&&!x.part&&x.burnUntil>now&&x.burnBy===e.burnBy&&now>=(x.fusionAt||0)&&near(x,e)<(x.r||20)+(e.r||20)+2);
        if (!o) continue;
        const v=V.igniteFusion;
        e.fusionAt=now+v.intervalMs;o.fusionAt=e.fusionAt;
        this.boom(e.burnBy,'igniteFusion',{x:(e.x+o.x)/2,y:(e.y+o.y)/2},v.radius,v.power,now,{look:'igniteFusion',tag:'fusion'});
      }
    }
  },
});
function install(Arena,shared){Object.assign(Arena.prototype,methods(shared));}
module.exports={install,wallBlockRefund};
