// Augment batch 32 (Gemini spec 18): installed onto EnemyArena beside batch31.js.
const rules=require('../../../frontend/src/gameRules');
const V=rules.AUGMENT_VALS;
const {modifiers,PLAYER_BASE}=rules;
const near=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const foe=e=>e.hp>0&&!e.part;
const owns=(p,id)=>!!p&&Array.isArray(p.augments)&&p.augments.includes(id);
const SERVER_KEYS=['weightBang','chargeUntil','chargeBy','slideCd','fenceCd','stitchCd'];

function zone(A,owner,skill,x,y,now,base,extra){
  const z=Object.assign({id:`z-${++A.sequence}`,owner,skill,shape:'circle',x,y,born:now,armAt:now,nextAt:now,every:0,ticksLeft:1,until:now+300,power:0,base,hitIds:new Set(),aug:true},extra);
  A.zones.push(z);
  if (A.zones.length>400) A.zones.splice(0,A.zones.length-400);
  return z;
}

const methods={
  batch32Cast(ctx,skill){
    const {mod}=ctx,own=mod.own;
    if (ctx.source||ctx.copy||ctx.echo) return;
    if (skill==='reverse'&&own.cycloneTail) {
      const v=V.cycloneTail,burst=ctx.burst;
      const turnMs=Number.isFinite(burst&&burst.reverseDur)&&burst.reverseDur>0?burst.reverseDur:rules.SKILLS.find(s=>s.id==='reverse').duration;
      const turns=this.reverseTurnCount(own,burst);
      const r=Math.round(PLAYER_BASE.swLength*(1+mod.lengthFlat+V.cyclone.lengthBonus)*mod.lengthScale);
      this.addZone(ctx,'cycloneTail',{look:'cycloneTail',shape:'circle',at:'self',r,delay:turnMs*turns,every:v.everyMs,ticks:Math.max(1,Math.round(v.durationMs/v.everyMs)),last:v.durationMs,power:v.power,pull:v.pull,follow:true,tag:'gale'},{aug:true});
    }
    if (skill==='thrust'&&own.returningFlames) {
      const v=V.returningFlames,ph=V.phoenix,base=Math.atan2(ctx.dy,ctx.dx);
      for (const k of [-1,0,1]) {
        const a=base+k*ph.spread*Math.PI/180;
        this.addZone(ctx,'returningFlames',{look:'phoenix',shape:'line',at:'self',len:ph.length,w:ph.width,delay:v.delayMs,power:v.power,tag:'phoenix'},
          {aug:true,fire:true,settle:true,x:ctx.pos.x+Math.cos(a)*ph.length,y:ctx.pos.y+Math.sin(a)*ph.length,angle:a+Math.PI});
      }
    }
  },
  // Sword-hit hooks; ctx is the strikeHooks context. Returns a damage factor.
  batch32Strike(player,sk,mod,e,ctx,now){
    const own=mod.own,id=String(player._id);
    let factor=1;
    if (!ctx.sword) return factor;
    if (own.uncooledBlood&&ctx.skill&&ctx.skill.bloodMax===true) factor*=1+V.uncooledBlood.damage;
    if (own.tipBindGravity&&mod.gravity&&near(e,player)<V.gravity.radius+(e.r||0)) {
      factor*=1+V.tipBindGravity.damage;
      ctx.after.push(landed=>{
        if (landed) this.addRenderZone('tipBindGravity','tipBindContact',e,now,220,{owner:id,look:'tipBindContact',r:Math.max(18,e.r||0)});
      });
    }
    if (own.bladeSlide&&ctx.slideContact&&now>=(e.slideCd?.get(id)||0)) {
      const v=V.bladeSlide;
      const dx=-Math.sin(ctx.angle),dy=-Math.cos(ctx.angle);
      let f=1+v.damage;
      if (mod.tip) f*=V.tip.damage;
      if (own.maceTip) f*=1+V.maceTip.damage;
      if (own.twinTip) f*=V.twinTip.power;
      ctx.after.push(landed=>{
        if (!landed||e.hp<=0) return;
        const cooldowns=e.slideCd||(e.slideCd=new Map());
        cooldowns.set(id,now+v.cooldownMs);
        if (ctx.slideInvMass>0) {
          const k=v.push*this.domScale(id,mod)*ctx.slideInvMass;
          e.pushVx=(e.pushVx||0)+dx*k;e.pushVy=(e.pushVy||0)+dy*k;
          this.markDom(e,id,now+300,mod);
        }
        this.damageEnemy(e,Math.max(1,Math.round(ctx.base*f)),id,{
          sword:true,tip:true,nx:dx,ny:dy,flags:{aug:'bladeSlide',bladeContact:ctx.bladeContact},
        },now);
      });
    }
    if (own.doomReserve&&(e.tier==='boss'||e.tier==='elite')&&this.icd(sk,'doom',V.doomReserve.intervalMs,now)) {
      const v=V.doomReserve;
      this.demoBlast(zone(this,id,'doom',e.x,e.y,now,this.skillBase(player,mod,sk,now),{look:'doomReserve',r:v.radius,armAt:now+v.delayMs,nextAt:now+v.delayMs,until:now+v.delayMs+300,power:v.power,warn:true}),now);
    }
    return factor;
  },
  // 실 당기기: runs before the thrust refreshes the bleed, so the remaining ticks are still the old ones.
  batch32Stitch(e,id,ctx,now){
    const v=V.pullStitches;
    if (!(e.bleedUntil>now)||!(e.bleedDamage>0)||now<(e.stitchCd||0)) return;
    const ticks=e.bleedTick<=e.bleedUntil?Math.floor((e.bleedUntil-e.bleedTick)/1000)+1:0;
    if (ticks<=0) return;
    const amount=e.bleedDamage*ticks;
    ctx.after.push(landed=>{
      if (!landed||e.hp<=0||now<(e.stitchCd||0)) return;
      e.stitchCd=now+v.cooldownMs;
      this.damageEnemy(e,amount,id,{flags:{bleed:true,aug:'pullStitches'}},now);
    });
  },
  // 되돌아오는 불꽃: the returning wave pays out the rest of the burn at once.
  batch32Settle(e,z,now){
    if (!(e.burnUntil>now)||!(e.burnDamage>0)) return;
    const ticks=e.burnTick<e.burnUntil?Math.ceil((e.burnUntil-e.burnTick)/1000):0;
    const amount=e.burnDamage*ticks;
    if (ticks>0) this.damageEnemy(e,amount,z.owner,{flags:{burn:true,fire:true,aug:'returningFlames'}},now);
    e.burnUntil=0;
  },
  // After the hit landed: lightning charges the enemy, and skill hits remember their place.
  batch32Hit(e,credit,mod,info,now){
    const own=mod.own,f=info.flags||{};
    if (own.electrified&&credit&&f.lightning&&f.aug!=='electrified') {e.chargeUntil=now+V.electrified.durationMs;e.chargeBy=credit;}
    if (own.gravityTarget&&credit&&(info.skillSword||(f.skill&&!f.aug&&f.skill!=='gravityWell'))) {
      const st=this.attackState.get(credit);
      if (st&&st.sk) st.sk.lastSkillHit={x:e.x,y:e.y,at:now};
    }
  },
  // 꿰뚫는 처형: a thrust kill sends another line through the same way.
  batch32Kill(e,credit,killer,mod,sk,now,flags,info){
    if (!mod.own.piercingExecute) return;
    const chained=!!(flags&&flags.aug==='piercingExecute');
    if (!chained&&!(info&&info.thrust)) return;
    // Each thrust carries its own token; the cast time can stay stale when a fast execute-refund recast is refused.
    const v=V.piercingExecute,prev=sk.pierceExec;
    const key=chained?(prev?prev.key:0):(info.thrustToken??sk.castAt.thrust??0);
    const st=prev&&prev.key===key?prev:(sk.pierceExec={key,n:0});
    if (st.n>=v.maxChains) return;
    let dx=chained&&Number.isFinite(flags.fromX)?e.x-flags.fromX:(info&&info.nx)||0,dy=chained&&Number.isFinite(flags.fromY)?e.y-flags.fromY:(info&&info.ny)||0;
    const d=Math.hypot(dx,dy);
    if (!(d>0)) return;
    st.n++;
    dx/=d;dy/=d;
    zone(this,credit,'piercingExecute',e.x,e.y,now,this.skillBase(killer,mod,sk,now),{look:'piercingExecute',shape:'line',angle:Math.atan2(dy,dx),len:v.len,w:v.width,power:v.power,until:now+320,tag:'pierce'});
  },
  // 처형 예고: the execution circle opens a longer window and remembers who was inside.
  batch32Exec(ctx){
    const own=ctx.mod.own,base={...V.execCircle.zone,look:'execCircle'};
    if (!own.execPreview) return this.addZone(ctx,'execCircle',base);
    const v=V.execPreview,z=this.addZone(ctx,'execCircle',Object.assign({},base,{delay:v.delayMs,tag:'execPreview'}));
    if (!z) return null;
    z.initInside=new Set(this.enemies.filter(e=>foe(e)&&near(e,z)<z.r+(e.r||0)).map(e=>e.id));
    z.shoved=new Set();z.shovedBonus=v.bonusPower;
    return z;
  },
  batch32Periodic(p,id,sk,mod,now,{ctxFor,timed,every,nearest}){
    const own=mod.own;
    timed('electrified',V.electrified.everyMs,ctx=>{
      const v=V.electrified;
      const charged=this.enemies.filter(e=>!(e.spawnUntil>now)&&!(e.invulnUntil>now)&&foe(e)&&e.chargeBy===id&&e.chargeUntil>now&&near(e,p)<1200).sort((a,b)=>near(a,p)-near(b,p)).slice(0,14),pairs=[];
      for (let i=0;i<charged.length;i++) for (let j=i+1;j<charged.length;j++) {
        const d=near(charged[i],charged[j]);
        if (d<=v.range) pairs.push({a:charged[i],b:charged[j],d});
      }
      const used=new Set();
      let count=0;
      for (const l of pairs.sort((x,y)=>x.d-y.d)) {
        if (count>=v.maxPairs) break;
        if (used.has(l.a.id)||used.has(l.b.id)) continue;
        used.add(l.a.id);used.add(l.b.id);count++;
        zone(this,id,'electrified',l.a.x,l.a.y,now,ctx.base,{look:'lightningLink',shape:'line',angle:Math.atan2(l.b.y-l.a.y,l.b.x-l.a.x),len:Math.max(10,l.d),w:36,power:v.power,once:true,tag:'link'});
      }
    });
    if (own.gravityTarget&&now>=(sk.icd.gravityTarget||0)) {
      const v=V.gravityTarget,h=sk.lastSkillHit;
      let at=h&&now-h.at<=v.windowMs?{x:h.x,y:h.y}:null;
      if (!at) {const t=nearest(V.gravityWell.range);if (t) at={x:t.x,y:t.y};}
      if (at) {
        sk.icd.gravityTarget=now+every(v.intervalMs);
        const ctx=ctxFor(at);
        this.addZone(ctx,'gravityWell',{...V.gravityWell.well,look:'gravityWell'});
        this.demoBlast(this.addZone(ctx,'gravityWell',{...V.gravityWell.blast,look:'gravityTargetEnd'}),now);
      }
    }
    if (own.overflowingCup&&p.overflowPool>0) {
      const v=V.overflowingCup,base=this.skillBase(p,mod,sk,now);
      if (!sk.overflowCupAt) sk.overflowCupAt=now+v.intervalMs;
      if (now>=sk.overflowCupAt) {
        const power=Math.min(v.cap,p.overflowPool*v.share/Math.max(1,base));
        p.overflowPool=0;
        sk.overflowCupAt=0;
        this.boom(id,'overflowingCup',{x:p.x,y:p.y},v.radius,power,now,{look:'overflowingCup'});
      }
    }
    if (own.titanSteps) {
      const st=sk.step32;
      if (!st||Math.hypot(p.x-st.x,p.y-st.y)>=2) sk.step32={x:p.x,y:p.y,movedAt:st?now:0};
      const moving=sk.step32.movedAt>0&&now-sk.step32.movedAt<200;
      if (moving&&now>=(sk.icd.titanSteps||0)) {
        const v=V.titanSteps;
        sk.icd.titanSteps=now+every(v.intervalMs);
        this.boom(id,'titanSteps',{x:p.x,y:p.y},v.radius,v.power,now,{look:'titanSteps',push:v.push,pushOut:true});
      }
    }
  },
  batch32Tick(players,now,dt){
    const byId=new Map(players.map(p=>[String(p._id),p]));
    const edge=rules.worldLimit(this.mode);
    for (const e of this.enemies) {
      const wb=e.weightBang;
      if (!wb) continue;
      const v=V.billiardKnockback;
      if (!(e.hp>0)||now>=wb.until) {e.weightBang=null;continue;}
      if (Math.hypot(e.pushVx||0,e.pushVy||0)<v.minSpeed) continue;
      const hitWall=Math.abs(e.x)>=edge-(e.r||0)-1||Math.abs(e.y)>=edge-(e.r||0)-1;
      const other=hitWall?null:this.enemies.find(x=>x!==e&&foe(x)&&(!e.parentId||x.parentId!==e.parentId)&&x.id!==e.parentId&&x.parentId!==e.id&&near(x,e)<=(x.r||20)+(e.r||20));
      if (!hitWall&&!other) continue;
      e.weightBang=null;
      const owner=this.playerInfo.get(wb.by),st=this.attackState.get(wb.by);
      if (!owner||!st||!st.sk) continue;
      const amount=Math.max(1,Math.round(this.skillBase(owner,modifiers(owner.augments),st.sk,now)*v.power));
      for (const t of other?[e,other]:[e]) {
        this.damageEnemy(t,amount,wb.by,{flags:{aug:'billiardKnockback',fromX:e.x,fromY:e.y}},now);
        if (t.hp>0) this.applyStatus(t,{stun:v.stunMs},now,wb.by,0);
      }
    }
    for (const z of this.zones) {
      if (now>=z.until) continue;
      if (z.banner&&z.skill==='warBanner') {
        const o=byId.get(z.owner);
        if (!owns(o,'bannerRun')) continue;
        if (!z.moved32&&!z.follow&&near(o,z)>=z.r) {z.moved32=true;z.follow=true;z.plant32=now+V.bannerRun.carryMs;}
        if (z.plant32&&now>=z.plant32) {z.follow=false;z.plant32=0;}
      } else if (z.sanctum&&z.skill==='sanctuary'&&!z.tag) {
        const o=byId.get(z.owner);
        if (!owns(o,'sanctuaryFence')) continue;
        const v=V.sanctuaryFence,previous=z.fenceOutside,outside=new Set();
        z.fenceOutside=outside;
        let sk=null,mod=null;
        for (const e of this.enemies) {
          if (!foe(e)) continue;
          if (near(e,z)>=z.r+(e.r||0)) {
            outside.add(e.id);
            continue;
          }
          if (!previous?.has(e.id)||now<(e.fenceCd||0)) continue;
          const st=this.attackState.get(z.owner);
          if (!st||!st.sk) continue;
          if (!sk) {sk=st.sk;mod=modifiers(o.augments);}
          e.fenceCd=now+v.cooldownMs;
          this.damageEnemy(e,Math.max(1,Math.round(this.skillBase(o,mod,sk,now)*v.power)),z.owner,{flags:{aug:'sanctuaryFence',fromX:z.x,fromY:z.y}},now);
          if (e.hp>0&&!e.fixed) {
            const d=near(e,z)||1,k=v.push*(e.tier==='boss'?.35:1)/Math.max(.5,e.mass||1);
            e.pushVx=(e.pushVx||0)+(e.x-z.x)/d*k;e.pushVy=(e.pushVy||0)+(e.y-z.y)/d*k;
            e.staggerUntil=Math.max(e.staggerUntil||0,now+250);
          }
        }
      } else if (z.skill==='bladeRain'&&z.tag==='rain'&&now>=z.armAt) {
        const o=byId.get(z.owner),st=this.attackState.get(z.owner);
        if (!owns(o,'underUmbrella')||!st||!st.sk||near(o,z)>=z.r) continue;
        st.sk.flags.umbrellaSpin=300;
        z.umbrellaUntil=now+300;
        for (const s of this.projectiles) {
          if (s.owner!=='enemy'||!(s.until>now)||s.unblockable||near(s,z)>=z.r+(s.r||0)) continue;
          this.clearShot(s,z.owner,now);
          this.reward(z.owner).hits.push({id:s.id,x:s.x,y:s.y,damage:0,deflect:true});
        }
      } else if (z.initInside&&now<z.armAt) {
        for (const e of this.enemies) {
          if (!foe(e)||z.initInside.has(e.id)||z.shoved.has(e.id)||near(e,z)>=z.r+(e.r||0)) continue;
          if (Math.hypot(e.pushVx||0,e.pushVy||0)>=60) z.shoved.add(e.id);
        }
      } else if (z.counter&&z.skill==='parryStance'&&!z.proc32&&z.hitIds.size>0) {
        z.proc32=true;
        const o=byId.get(z.owner),st=this.attackState.get(z.owner),sk=st&&st.sk;
        if (!owns(o,'beatContinue')||!sk||!sk.parry) continue;
        const v=V.beatContinue,key=sk.parryCast||0,r=sk.beat32&&sk.beat32.key===key?sk.beat32:(sk.beat32={key,n:0});
        if (r.n>=v.maxProcs) continue;
        r.n++;
        sk.parry.until+=v.extendMs;
        for (const g of sk.guards) if (g.skill==='parryStance') g.until+=v.extendMs;
        if (sk.parryReadyAt>now) sk.parryReadyAt+=v.extendMs;
        sk.parryExtend=(sk.parryExtend||0)+v.extendMs;
      }
    }
    for (const s of this.projectiles) {
      if (!(s.aimedParry>0)||s.owner!=='player'||!(s.until>now)) continue;
      const v=V.aimedParry,seen=s.hitIds||[];
      if (seen.length>=s.aimedParry) {s.until=0;continue;}
      const sp=Math.hypot(s.vx,s.vy);
      if (!(sp>0)) continue;
      let t=null;
      for (const e of this.enemies) {
        if (!(e.hp>0)||seen.includes(e.id)||near(e,s)-(e.r||0)>=v.range) continue;
        const better=!t||(e.tier==='boss')>(t.tier==='boss')||((e.tier==='boss')===(t.tier==='boss')&&e.hp>t.hp);
        if (better) t=e;
      }
      if (!t) continue;
      const cur=Math.atan2(s.vy,s.vx),want=Math.atan2(t.y-s.y,t.x-s.x),diff=Math.atan2(Math.sin(want-cur),Math.cos(want-cur));
      const next=cur+Math.max(-v.homing*dt,Math.min(v.homing*dt,diff));
      s.vx=Math.cos(next)*sp;s.vy=Math.sin(next)*sp;
    }
  },
};
function install(Arena,serverOnly){
  Object.assign(Arena.prototype,methods);
  for (const k of SERVER_KEYS) serverOnly.add(k);
}
module.exports={install};
