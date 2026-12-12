// Augment batch 22 (Gemini spec 09): installed onto EnemyArena beside batch21.js.
const rules=require('../../../frontend/src/gameRules');
const {playerWeaponTouches}=require('../../../frontend/src/playerWeaponGeometry');
const {hazardTouches}=require('../../../frontend/src/hazardGeometry');
const {modifiers}=rules,V=rules.AUGMENT_VALS;
const near=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const TAU=Math.PI*2;
const MAX_STEP=60;
const SERVER_KEYS=['shockUntil','shockBy','absZeroUntil','absZeroCd','wallPinCd','zoneDetCd'];
const foe=e=>e.hp>0&&!e.part;
const clampTo=(n,lim)=>Math.max(-lim,Math.min(lim,n));

function zone(A,owner,skill,x,y,now,base,extra){
  const z=Object.assign({id:`z-${++A.sequence}`,owner,skill,shape:'circle',x,y,born:now,armAt:now,nextAt:now,every:0,ticksLeft:1,until:now+300,power:0,base,hitIds:new Set(),aug:true},extra);
  A.zones.push(z);
  if (A.zones.length>400) A.zones.splice(0,A.zones.length-400);
  return z;
}
// Standing objects (barrel, bell, pads, traps): no ticks, only a body the server tests by hand.
const propOf=(A,id,skill,tag,at,r,ms,now,extra)=>zone(A,id,skill,at.x,at.y,now,0,Object.assign({r,status:{},ticksLeft:0,until:now+ms,tag},extra));
const zoneShape=z=>({kind:z.shape==='ring'?'circle':z.shape,x:z.x,y:z.y,r:z.r,angle:z.angle,length:z.len,width:z.w,spread:z.spread});

// Heading change between two samples of the player's path, in degrees; null until a heading exists.
function sampleTurn(s,p,now,stepMs,minMove){
  if (!s.at) {s.at=now;s.x=p.x;s.y=p.y;return null;}
  if (now-s.at<stepMs) return null;
  const dx=p.x-s.x,dy=p.y-s.y,d=Math.hypot(dx,dy);
  s.at=now;s.x=p.x;s.y=p.y;
  if (d<minMove) {s.hx=undefined;return null;}
  const nx=dx/d,ny=dy/d;
  let deg=null;
  if (s.hx!==undefined) deg=Math.acos(Math.max(-1,Math.min(1,s.hx*nx+s.hy*ny)))*180/Math.PI;
  s.hx=nx;s.hy=ny;
  return deg;
}
const polyArea=pts=>{
  let a=0;
  for (let i=0;i<pts.length;i++) {const q=pts[i],r=pts[(i+1)%pts.length];a+=q.x*r.y-r.x*q.y;}
  return Math.abs(a)/2;
};
const inPoly=(pts,x,y)=>{
  let inside=false;
  for (let i=0,j=pts.length-1;i<pts.length;j=i++) {
    const a=pts[i],b=pts[j];
    if ((a.y>y)!==(b.y>y)&&x<(b.x-a.x)*(y-a.y)/(b.y-a.y)+a.x) inside=!inside;
  }
  return inside;
};

const methods={
  batch22Periodic(p,id,sk,mod,now,{timed}){
    const own=mod.own,lim=rules.worldLimit(this.mode)-40,base=()=>this.skillBase(p,mod,sk,now);
    const spot=dist=>{const a=this.random()*TAU;return {x:Math.round(clampTo(p.x+Math.cos(a)*dist,lim)),y:Math.round(clampTo(p.y+Math.sin(a)*dist,lim))};};
    const mine=tag=>this.zones.filter(z=>z.tag===tag&&z.owner===id&&z.until>now);
    const keep=(tag,max)=>{const list=mine(tag).sort((a,b)=>a.born-b.born);while (list.length>=max) list.shift().until=now;};
    timed('powerZone',V.powerZone.intervalMs,()=>{
      const v=V.powerZone,at=spot(v.spawnDist);
      zone(this,id,'powerZone',at.x,at.y,now,0,{look:'powerZone',r:v.radius,until:now+v.durationMs,banner:v.damage,ticksLeft:0,red:true,tag:'powerZone'});
    });
    timed('explosiveBarrel',V.explosiveBarrel.intervalMs,()=>{
      const v=V.explosiveBarrel;
      if (mine('barrel').length>=v.max) return;
      propOf(this,id,'explosiveBarrel','barrel',spot(v.spawnDist),v.barrelRadius,v.durationMs,now,{look:'barrel'});
    });
    timed('invulnBell',V.invulnBell.intervalMs,()=>{
      const v=V.invulnBell;
      if (mine('bell').length>=v.max) return;
      propOf(this,id,'invulnBell','bell',spot(v.spawnDist),v.bellRadius,v.durationMs,now,{look:'bell'});
    });
    timed('jumpPad',V.jumpPad.intervalMs,()=>{
      const v=V.jumpPad;
      if (mine('jumpPad').length>=v.max) return;
      propOf(this,id,'jumpPad','jumpPad',spot(v.spawnDist),v.padRadius,v.durationMs,now,{look:'jumpPad'});
    });
    timed('giantPad',V.giantPad.intervalMs,()=>{
      const v=V.giantPad;
      if (mine('giantPad').length>=v.max) return;
      propOf(this,id,'giantPad','giantPad',spot(v.spawnDist),v.padRadius,v.padLifeMs,now,{look:'giantPad'});
    });
    timed('shadowTrap',V.shadowTrap.intervalMs,()=>{
      const v=V.shadowTrap;
      keep('shadowTrap',v.max);
      propOf(this,id,'shadowTrap','shadowTrap',{x:p.x,y:p.y},v.radius,v.durationMs,now,{look:'shadowTrap'});
    });
    timed('allyStake',V.allyStake.intervalMs,()=>{
      const v=V.allyStake;
      keep('allyStake',v.max);
      zone(this,id,'allyStake',p.x,p.y,now,base(),{look:'allyStake',r:v.radius,every:v.everyMs,ticksLeft:Math.round(v.durationMs/v.everyMs),until:now+v.durationMs,power:v.power,push:v.push,pushOut:true,tag:'allyStake'});
    });
    timed('currentLink',V.currentLink.everyMs,()=>{
      const v=V.currentLink,shocked=this.enemies.filter(e=>!(e.spawnUntil>now)&&!(e.invulnUntil>now)&&foe(e)&&e.shockBy===id&&e.shockUntil>now&&near(e,p)<1200).sort((a,b)=>near(a,p)-near(b,p)).slice(0,14),pairs=[];
      for (let i=0;i<shocked.length;i++) for (let j=i+1;j<shocked.length;j++) {
        const d=near(shocked[i],shocked[j]);
        if (d<=v.linkRange) pairs.push({a:shocked[i],b:shocked[j],d});
      }
      const b=base();
      for (const l of pairs.sort((x,y)=>x.d-y.d).slice(0,v.maxLinks))
        zone(this,id,'currentLink',l.a.x,l.a.y,now,b,{look:'lightningLink',shape:'line',angle:Math.atan2(l.b.y-l.a.y,l.b.x-l.a.x),len:Math.max(10,l.d),w:v.width,power:v.power,once:true,tag:'link'});
    });
  },
  // Movement-driven augments: path distance, standing still, turns, pads, drawing a loop.
  batch22Tick(players,now,dt){
    for (const p of players) {
      if (!(p.hp>0)) continue;
      const id=String(p._id),st=this.attackState.get(id),sk=st&&st.sk;
      if (!sk) continue;
      const mod=modifiers(p.augments),own=mod.own;
      const m=sk.m22||(sk.m22={x:p.x,y:p.y,dx:0,dy:-1,moveAt:-1e9,dist:0,stillAt:0,fireDone:false,pts:[],zig:{},drift:{}});
      const moved=near(m,p),speed=moved/Math.max(.001,dt);
      if (speed>=20) {m.dx=(p.x-m.x)/moved;m.dy=(p.y-m.y)/moved;m.moveAt=now;}
      m.x=p.x;m.y=p.y;
      const moving=now-m.moveAt<250,base=()=>this.skillBase(p,mod,sk,now);
      if (sk.blinkLightning) this.blinkLightningTick(p,id,sk,mod,now);
      if (own.staticCharge) {
        const v=V.staticCharge;
        m.dist=Math.min(v.dist,m.dist+Math.min(moved,MAX_STEP));
        if (m.dist>=v.dist) {
          const list=this.enemies.filter(e=>!(e.spawnUntil>now)&&!(e.invulnUntil>now)&&foe(e)&&near(e,p)<v.range+e.r).sort((a,b)=>near(a,p)-near(b,p)).slice(0,v.targets);
          if (list.length) {
            m.dist=0;
            const amount=Math.max(1,Math.round(base()*v.power));
            for (const e of list) this.damageEnemy(e,amount,id,{flags:{lightning:true,aug:'staticCharge',fromX:p.x,fromY:p.y}},now);
          }
        }
      }
      if (own.campfire) {
        const v=V.campfire;
        if (speed<v.stillSpeed) {
          if (!m.stillAt) m.stillAt=now;
          if (!m.fireDone&&now-m.stillAt>=v.stillMs) {
            m.fireDone=true;
            for (const z of this.zones) if (z.tag==='campfire'&&z.owner===id) z.until=now;
            zone(this,id,'campfire',p.x,p.y,now,base(),{look:'campfire',r:v.radius,until:now+v.durationMs,sanctum:{heal:v.heal,dr:0},ticksLeft:0,tag:'campfire'});
          }
        } else {m.stillAt=0;m.fireDone=false;}
        for (const z of this.zones) {
          if (z.tag!=='campfire'||z.owner!==id||now>=z.until||now<(z.fireAt||0)) continue;
          z.fireAt=now+1000;
          const dmg=Math.max(1,Math.round(z.base*v.burn));
          for (const e of this.enemies) if (foe(e)&&near(e,z)<z.r+e.r) this.burn(e,id,dmg,now,v.burnMs);
        }
      }
      if (own.zigzagRun) {
        const v=V.zigzagRun,deg=sampleTurn(m.zig,p,now,v.stepMs,v.minMove);
        if (deg!==null&&deg>=v.minDeg) {
          const cap=this.stackCap(v.maxStacks,mod),gain=Math.max(1,this.stackStep(sk,'zigzagRun',1,mod));
          sk.zigzagBuffs=(sk.zigzagBuffs||[]).filter(b=>b.until>now);
          for (let g=0;g<gain;g++) {
            if (sk.zigzagBuffs.length>=cap) {
              const expired=sk.zigzagBuffs.shift();
              sk.buffs=sk.buffs.filter(b=>b!==expired);
            }
            const buff={dmg:v.damage,steal:0,until:now+v.durationMs};
            sk.buffs.push(buff);sk.zigzagBuffs.push(buff);
          }
        }
      }
      if (own.driftSpark) {
        const v=V.driftSpark,deg=sampleTurn(m.drift,p,now,v.stepMs,v.minMove);
        if (deg!==null&&deg>=v.minDeg&&this.icd(sk,'driftSpark',v.intervalMs,now)) this.boom(id,'driftSpark',{x:p.x,y:p.y},v.radius,v.power,now,{look:'driftSpark',tag:'drift'});
      }
      if (own.tightrope&&moving&&now>=(sk.icd.tightrope||0)) {
        const v=V.tightrope,list=this.enemies.filter(e=>!(e.spawnUntil>now)&&!(e.invulnUntil>now)&&foe(e)&&near(e,p)<v.nearRange+e.r).slice(0,10);
        let gap=false;
        for (let i=0;i<list.length&&!gap;i++) for (let j=i+1;j<list.length&&!gap;j++) {
          const ax=list[i].x-p.x,ay=list[i].y-p.y,bx=list[j].x-p.x,by=list[j].y-p.y,la=Math.hypot(ax,ay)||1,lb=Math.hypot(bx,by)||1;
          gap=(ax*bx+ay*by)/(la*lb)<-.3;
        }
        if (gap) {
          sk.icd.tightrope=now+v.intervalMs;
          sk.buffs=sk.buffs.filter(b=>b.until>now&&!b.tightrope).concat({dmg:v.damage,steal:0,until:now+v.durationMs,tightrope:true});
        }
      }
      if (own.turretTeleport&&moving&&now>=(sk.icd.turretTeleport||0)&&sk.liveTurrets&&sk.liveTurrets.length) {
        const v=V.turretTeleport;
        let best=null,bestDot=.85;
        for (const t of sk.liveTurrets) {
          const d=near(t,p);
          if (t.until<=now||d<v.minDist||d>v.range) continue;
          const dot=((t.x-p.x)*m.dx+(t.y-p.y)*m.dy)/d;
          if (dot>bestDot) {best=t;bestDot=dot;}
        }
        if (best) {
          sk.icd.turretTeleport=now+v.intervalMs;
          const d=near(best,p);
          const go=own.turretSwordMerge?Math.max(0,d-(V.turretSwordMerge.radius+(p.r||25)+20)):d;
          const ux=(best.x-p.x)/(d||1),uy=(best.y-p.y)/(d||1);
          zone(this,id,'turretTeleport',p.x,p.y,now,base(),{look:'turretWarp',shape:'line',angle:Math.atan2(best.y-p.y,best.x-p.x),len:go,w:v.width,power:v.power,once:true,tag:'turretWarp'});
          this.playerCorrections.push({id,dx:ux*go,dy:uy*go,dvx:0,dvy:0});
        }
      }
      if (own.turretGate&&sk.liveTurrets&&sk.liveTurrets.length) {
        const v=V.turretGate,live=sk.liveTurrets.filter(t=>t.until>now),reach=v.enterRadius+(p.r||25);
        // A turret arms once the player has stepped off it, so placing one underfoot never warps.
        for (const t of live) if (near(t,p)>reach+20) t.gateArmed=true;
        const from=moving&&live.length>1&&now>=(sk.icd.turretGate||0)&&live.find(t=>t.gateArmed&&near(t,p)<reach);
        if (from) {
          const to=live[(live.indexOf(from)+1)%live.length],lim=rules.worldLimit(this.mode)-40,d=near(to,from)||1;
          const land={x:clampTo(to.x+m.dx*(reach+10),lim),y:clampTo(to.y+m.dy*(reach+10),lim)};
          sk.icd.turretGate=now+v.intervalMs;to.gateArmed=false;from.gateArmed=false;
          zone(this,id,'turretGate',from.x,from.y,now,base(),{look:'turretWarp',shape:'line',angle:Math.atan2(to.y-from.y,to.x-from.x),len:d,w:v.width,power:v.power,once:true,tag:'turretWarp'});
          this.reward(id).hits.push({id:`gate-${++this.sequence}`,x:from.x,y:from.y,toX:land.x,toY:land.y,damage:0,burst:'turretGate',r:reach});
          this.playerCorrections.push({id,dx:land.x-p.x,dy:land.y-p.y,dvx:0,dvy:0});
        }
      }
      if (own.floorDrawing) this.drawLoop(p,id,sk,m,now,base);
      for (const z of this.zones) {
        if (z.owner!==id||now>=z.until||z.used) continue;
        if (z.tag==='jumpPad'&&own.jumpPad&&near(p,z)<z.r+(p.r||25)) {
          z.used=true;z.until=now;
          const v=V.jumpPad,lim=rules.worldLimit(this.mode)-40,land={x:clampTo(p.x+m.dx*v.dist,lim),y:clampTo(p.y+m.dy*v.dist,lim)};
          this.playerCorrections.push({id,dx:land.x-p.x,dy:land.y-p.y,dvx:0,dvy:0});
          this.boom(id,'jumpPad',land,v.radius,v.power,now,{look:'leapLanding',tag:'padLand',armAt:now+150,nextAt:now+150,until:now+450});
        } else if (z.tag==='giantPad'&&own.giantPad&&near(p,z)<z.r+(p.r||25)) {
          z.used=true;z.until=now;
          sk.flags.giantPad=V.giantPad.durationMs;
        } else if (z.tag==='shadowTrap'&&own.shadowTrap) {
          const e=this.enemies.find(x=>foe(x)&&!x.fixed&&x.type!=='segment'&&near(x,z)<z.r+(x.r||20));
          if (e) {
            z.used=true;z.until=now;
            this.applyStatus(e,{root:V.shadowTrap.rootMs},now,id,0);
            this.addRenderZone('shadowTrap','shadowTrapContact',z,now,300,{owner:id,look:'shadowTrapContact',r:z.r});
          }
        }
      }
    }
  },
  // 바닥 그림: the path of the last few seconds, closed on itself, hits everyone inside.
  drawLoop(p,id,sk,m,now,base){
    const v=V.floorDrawing,last=m.pts[m.pts.length-1];
    if (!last||near(last,p)>=20) {m.pts.push({x:p.x,y:p.y,t:now});if (m.pts.length>400) m.pts.shift();}
    while (m.pts.length&&now-m.pts[0].t>v.windowMs) m.pts.shift();
    if (now<(sk.icd.floorDrawing||0)||m.pts.length<8) return;
    const i=m.pts.findIndex(q=>now-q.t>=v.minAgeMs&&near(q,p)<=v.closeDist);
    if (i<0) return;
    const poly=m.pts.slice(i).concat({x:p.x,y:p.y});
    if (polyArea(poly)<v.minArea) return;
    const c={x:poly.reduce((s,q)=>s+q.x,0)/poly.length,y:poly.reduce((s,q)=>s+q.y,0)/poly.length};
    const reach=Math.max(...poly.map(q=>near(q,c)));
    if (reach>v.maxRadius) return;
    sk.icd.floorDrawing=now+v.intervalMs;
    m.pts=[];
    const amount=Math.max(1,Math.round(base()*v.power));
    for (const e of this.enemies.filter(x=>!(x.spawnUntil>now)&&!(x.invulnUntil>now)&&foe(x)&&near(x,c)<reach+x.r&&inPoly(poly,x.x,x.y)).slice(0,v.targets))
      this.damageEnemy(e,amount,id,{flags:{aug:'floorDrawing',fromX:c.x,fromY:c.y}},now);
    const outline=poly.flatMap(q=>[q.x-c.x,q.y-c.y]);
    zone(this,id,'floorDrawing',c.x,c.y,now,0,{look:'floorDrawing',r:Math.ceil(reach),outline,status:{},ticksLeft:0,until:now+500,tag:'floorDraw'});
  },
  // Sword contact with the barrel and the bell.
  batch22Props(player,weapons,now){
    const id=String(player._id),v=V.explosiveBarrel,b=V.invulnBell,last=weapons.length-1,samples=[weapons[last],weapons[last>>1]];
    for (const z of this.zones) {
      if (z.owner!==id||now>=z.until||(z.tag!=='barrel'&&z.tag!=='bell')) continue;
      if (!samples.some(q=>playerWeaponTouches(q,z))) continue;
      z.until=now;
      if (z.tag==='barrel') {this.boom(id,'explosiveBarrel',z,v.radius,v.power,now,{look:'barrelBlast',tag:'barrelBlast'});continue;}
      const until=now+b.invulnMs;
      this.invulnerableUntil.set(id,Math.max(this.invulnerableUntil.get(id)||0,until));
      player.invulnerableUntil=Math.max(player.invulnerableUntil||0,until);
      const own=this.summonOf(id),stunR=b.radius*(own?this.summonSizeMult(own.mod,own.sk,now):1);
      for (const e of this.enemies) if (foe(e)&&near(e,z)<stunR+e.r) this.applyStatus(e,{stun:b.stunMs},now,id,0);
      zone(this,id,'invulnBell',z.x,z.y,now,0,{look:'bellRing',r:stunR,status:{},ticksLeft:0,until:now+350,tag:'bellRing'});
    }
  },
  // Clone positions the client reported with its latest attack, for 분신 스왑.
  batch22Attack(player,id,mod,state,blades,now){
    if (!mod.own.cloneSwap) return;
    const sk=this.sk(state),pts=[];
    for (const [name,poses] of blades) {
      if (!/^clone-\d+$/.test(name)) continue;
      const q=poses[poses.length-1];
      if (Number.isFinite(q.x)&&Number.isFinite(q.y)) pts.push({x:q.x,y:q.y});
    }
    sk.clonePts=pts;sk.cloneAt=now;
  },
  // True when this hit is swallowed (회피, 분신 스왑).
  batch22Incoming(p,id,sk,mod,amount,now){
    if (!(amount>0)) return false;
    const own=mod.own,spark=()=>this.reward(id).hits.push({id:`dodge-${++this.sequence}`,x:p.x,y:p.y,damage:0,deflect:true});
    if (own.cloneSwap&&sk.clonePts&&sk.clonePts.length&&now-sk.cloneAt<600&&now>=(sk.icd.cloneSwap||0)) {
      const v=V.cloneSwap,safety=c=>this.enemies.reduce((m,e)=>foe(e)?Math.min(m,near(e,c)):m,1e9);
      const c=sk.clonePts.slice().sort((a,b)=>safety(b)-safety(a))[0];
      sk.icd.cloneSwap=now+v.cooldownMs;
      this.playerCorrections.push({id,dx:c.x-p.x,dy:c.y-p.y,dvx:0,dvy:0});
      const until=now+v.invulnMs;
      this.invulnerableUntil.set(id,Math.max(this.invulnerableUntil.get(id)||0,until));
      p.invulnerableUntil=Math.max(p.invulnerableUntil||0,until);
      sk.clonePts=[];
      for(const at of [p,c])this.addRenderZone('cloneSwap','cloneSwapEscape',at,now,260,{owner:id,look:'cloneSwapEscape',r:34});
      spark();
      return true;
    }
    return false;
  },
  // Damage multipliers other augments leave on an enemy.
  batch22Damage(e,amount,mod,now){
    if (mod.own.absoluteZero&&e.absZeroUntil>now) amount*=V.absoluteZero.damage;
    return Math.round(amount);
  },
  // After the hit landed: lightning marks the enemy for the current link.
  batch22Hit(e,credit,mod,info,now){
    const f=info.flags||{};
    if (mod.own.smiteStun&&f.smite&&(!f.aug||f.aug==='judgmentSmiteSplash')&&e.hp>0&&!e.part) {e.stunUntil=Math.max(e.stunUntil||0,now+(e.tier?V.smiteStun.bossMs:Math.round(V.smiteStun.stunMs*this.domScale(credit,mod))));this.markDom(e,credit,e.stunUntil,mod);}
    if (!mod.own.currentLink||!credit||!(e.hp>0)||!(f.lightning||f.smite)||f.aug==='currentLink') return;
    e.shockUntil=now+V.currentLink.shockMs;e.shockBy=credit;
  },
  // End of applyStatus: a second slow, or a slow past the threshold, freezes the enemy.
  batch22Status(e,st,now,by,wasSlowed){
    const owner=st.slow&&by&&this.playerInfo.get(by);
    if (!owner||!modifiers(owner.augments).own.absoluteZero) return;
    const v=V.absoluteZero;
    if (now<(e.absZeroCd||0)||!(wasSlowed||st.slow[0]<=v.slowThreshold||e.skSlow<=v.slowThreshold)) return;
    e.absZeroCd=now+v.cooldownMs;e.absZeroUntil=now+v.rootMs;
    this.applyStatus(e,{root:v.rootMs},now,by,0);
  },
  // 역류하는 원소: being slowed, burnt, bled or poisoned throws slow and burn back at the crowd.
  batch22Defense(p,id,sk,mod,now){
    const v=V.elementReverse;
    const afflicted=this.slowOf(p,now)<1||p.poisonUntil>now||[...this.bleeds.values()].some(b=>b.id===id);
    if (!afflicted||!this.icd(sk,'elementReverse',v.intervalMs,now)) return;
    const dmg=Math.max(1,Math.round(this.skillBase(p,mod,sk,now)*v.burn));
    for (const e of this.enemies) {
      if (!foe(e)||near(e,p)>=v.radius+e.r) continue;
      this.applyStatus(e,{slow:[v.slow,v.slowMs]},now,id,0);
      this.burn(e,id,dmg,now,v.burnMs);
    }
    zone(this,id,'elementReverse',p.x,p.y,now,0,{look:'elementReverse',r:v.radius,status:{},ticksLeft:0,until:now+400,tag:'reverse'});
  },
  batch22Blink(ctx){
    if (ctx.mod.own.dashSquad) return;
    const {dx,dy,origin,sk,mod,now}=ctx;
    const dash=rules.SPELLS.find(s=>s.id==='blink'),v=V.highwayDash;
    const length=mod.own.highwayDash?rules.dashReach(origin.x,origin.y,dx,dy,this.mode,v.maxDistance):dash.distance*mod.momentum;
    const duration=mod.own.highwayDash?Math.max(dash.duration,Math.round(length/v.speed*1000)):dash.duration;
    sk.blinkLightning={from:origin,left:length,until:now+duration,base:ctx.base,hitIds:new Set()};
  },
  blinkLightningTick(p,id,sk,mod,now){
    const path=sk.blinkLightning,v=V.blinkLightning,len=near(path.from,p);
    if (len>path.left+10||now>path.until+100) {sk.blinkLightning=null;return;}
    if (len>1&&(now<=path.until||p.skillState?.dash)) {
      const dx=(p.x-path.from.x)/len,dy=(p.y-path.from.y)/len;
      const ctx=this.ctxAt(p,id,sk,mod,now,path.from,dx,dy);
      ctx.base=path.base;
      const z=this.addZone(ctx,'blinkLightning',{look:'lightningLink',shape:'line',at:'self',len,w:v.width,power:v.power,once:true,tag:'blinkBolt'},
        {ticksLeft:0,hitIds:path.hitIds,lightning:true,aug:true});
      this.fireZone(z,p,now);
      path.from={x:p.x,y:p.y};
      path.left-=len;
    }
    if (now>=path.until||path.left<=0) sk.blinkLightning=null;
  },
  // 인형 스왑: the decoy and I trade places once.
  batch22Swap(ctx){
    const {player,id,now,sk}=ctx;
    if (now-(sk.castAt.decoy??-Infinity)>=V.decoySwap.windowMs) return;
    const d=this.decoys.find(x=>x.owner===id&&!x.flag&&!x.mirror&&!x.scarecrow&&!x.swapped&&now<x.until&&x.hp>0);
    if (!d) return;
    this.playerCorrections.push({id,dx:d.x-player.x,dy:d.y-player.y,dvx:0,dvy:0});
    d.x=player.x;d.y=player.y;d.swapped=true;
  },
  // 이동식 장판: long-lived zones follow me and live shorter.
  batch22Zone(z,ctx,f){
    if (!ctx.mod||!ctx.mod.own.mobileZone||ctx.source||z.flight||z.bounce||z.travelLeft!==undefined||z.target||f.tag==='dimMirror'||f.tag==='miniKingSlash') return;
    if (!(f.last>0||(f.ticks||1)>1)||!(z.power>0||z.status||z.pull||z.push)) return;
    this.mobilize(z,ctx.now);
  },
  mobilize(z,now){
    const keep=1-V.mobileZone.durationCut;
    z.follow=true;
    z.until=now+Math.round((z.until-now)*keep);
    if (z.ticksLeft>1) z.ticksLeft=Math.max(1,Math.round(z.ticksLeft*keep));
  },
  // 장판 폭파: a long-lived damaging zone of mine blows up where it ends.
  batch22Expire(byId,now){
    let n=0;
    for (const z of this.zones) {
      if (now<z.until||z.det||!(z.power>0)||z.copy||z.echo||z.travelLeft!==undefined||(z.flight&&!z.landed)||n>=8) continue;
      const owner=byId.get(z.owner);
      if (!owner||!modifiers(owner.augments).own.zoneDetonate) continue;
      z.det=true;
      const v=V.zoneDetonate;
      if (z.until-z.born<v.minLifeMs) continue;
      n++;
      const d=this.demoMods(z.owner),amount=Math.max(1,Math.round(z.base*v.power*(d?d.dScale:1))),shape=zoneShape(z);
      if (d) for (const k of ['r','length','width']) if (shape[k]>0) shape[k]*=d.rScale;
      let hit=false;
      for (const e of this.enemies) {
        if (!foe(e)||now<(e.zoneDetCd||0)||!hazardTouches(shape,e.x,e.y,e.r||20,0)) continue;
        e.zoneDetCd=now+v.enemyCdMs;
        hit=true;
        this.damageEnemy(e,amount,z.owner,{flags:{aug:'zoneDetonate',fromX:z.x,fromY:z.y}},now);
        if (d&&e.hp>0) this.applyDemoHit(e,{owner:z.owner},d.mod,now);
      }
      if (hit&&d&&d.tier>=6&&!z.demoEcho&&!z.demoMega) this.onDemoExplosion(z.owner,d.p,d.mod,d.sk,{x:z.x,y:z.y},Math.round(shape.r>0?shape.r:(shape.length||0)/2),v.power*d.dScale,now,null);
    }
  },
  // 벽 반사 보너스: a shoved enemy that hits the map edge is pinned.
  batch22Wall(e,by,vx,vy,lim,now){
    const v=V.wallRebound;
    if (Math.hypot(vx,vy)<v.minSpeed||now<(e.wallPinCd||0)) return;
    if (!((e.x>=lim&&vx>0)||(e.x<=-lim&&vx<0)||(e.y>=lim&&vy>0)||(e.y<=-lim&&vy<0))) return;
    e.wallPinCd=now+v.cooldownMs;
    this.applyStatus(e,{root:v.rootMs},now,by,0);
  },
  // Doubles the shove a sword hit just gave an enemy standing near the map edge.
  batch22Rebound(e,pushX,pushY){
    const v=V.wallRebound,edge=rules.worldLimit(this.mode)-v.nearWall;
    if (Math.abs(e.x)<edge&&Math.abs(e.y)<edge) return;
    e.pushVx=pushX+((e.pushVx||0)-pushX)*v.knockback;
    e.pushVy=pushY+((e.pushVy||0)-pushY)*v.knockback;
  },
};
function install(Arena,serverOnly){
  Object.assign(Arena.prototype,methods);
  for (const k of SERVER_KEYS) serverOnly.add(k);
}
module.exports={install};
