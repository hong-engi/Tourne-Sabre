// Augment batch 17 (Gemini spec 04): installed onto EnemyArena beside skillEngine.js.
const rules=require('../../../frontend/src/gameRules');
const contracts=require('./contracts');
const cooldownSync=require('./cooldownSync');
const {modifiers,SPELLS}=rules,V=rules.AUGMENT_VALS;
const QWER=new Set(rules.SKILLS.map(s=>s.id));
const near=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const H=p=>p.hpmax||100;
const normal=e=>e.hp>0&&!e.tier&&!e.part&&!e.parentId&&!e.fixed;
const FLEE_SPEED=240;
const STILL_SPEED=20,TRAIN_GRACE_MS=350,TRAIN_HEADING_STEP=14;

const methods={
  batch17Periodic(p,id,sk,mod,now,{ctxFor,timed}){
    const own=mod.own;
    if (own.hpSwap) timed('hpSwap',V.hpSwap.intervalMs,()=>{
      const v=V.hpSwap,mine=p.hp/H(p);
      const t=this.enemies.filter(e=>!(e.spawnUntil>now)&&!(e.invulnUntil>now)&&normal(e)&&near(e,p)<v.range+e.r&&e.hp/e.hpmax>mine).sort((a,b)=>b.hp-a.hp)[0];
      if (!t) {sk.icd.hpSwap=now+2000;return;}
      const theirs=t.hp/t.hpmax;
      t.hp=Math.max(1,Math.round(t.hpmax*mine));
      sk.pendingHeal=(sk.pendingHeal||0)+Math.round((theirs-mine)*H(p));
    });
    if (own.discoBall) timed('discoBall',V.discoBall.intervalMs,ctx=>{
      const v=V.discoBall,a=p.sw_angle,len=Math.ceil(rules.worldLimit(this.mode)*3);
      if (Number.isFinite(a)) {
        const reach=(p.r||25)+(p.sw_r||0);
        ctx.pos={x:p.x-Math.sin(a)*reach,y:p.y-Math.cos(a)*reach};
      }
      for (let k=0;k<v.rays;k++) this.addZone(ctx,'discoBall',{look:'discoBall',shape:'line',at:'self',len,w:v.width,power:v.power,angle:this.random()*Math.PI*2,once:true,tag:'disco',status:{stun:v.stunMs}});
    });
    if (own.giantBoulder) timed('giantBoulder',V.giantBoulder.intervalMs,()=>{
      const v=V.giantBoulder,a=this.random()*Math.PI*2,lim=rules.worldLimit(this.mode)-v.radius;
      const x=Math.max(-lim,Math.min(lim,p.x+Math.cos(a)*v.range/2)),y=Math.max(-lim,Math.min(lim,p.y+Math.sin(a)*v.range/2));
      const d=Math.hypot(p.x-x,p.y-y)||1;
      (this.boulders=this.boulders||[]).push({id:`b-${++this.sequence}`,owner:id,x,y,dx:(p.x-x)/d,dy:(p.y-y)/d,traveled:0,hit:new Set(),hitMe:false,base:this.skillBase(p,mod,sk,now),lastFx:0,born:now});
    });
    if (own.elementalist) timed('elementalist',V.elementalist.intervalMs,()=>{
      const v=V.elementalist,k=sk.elemIdx||0,at={x:p.x,y:p.y};
      sk.elemIdx=(k+1)%4;
      const extra={look:['elementalistFire','elementalistVine','elementalistBolt','elementalistFrost'][k],tag:'elem'+k};
      if (k===0) {extra.status={burn:[v.burn,v.burnMs]};extra.fire=true;}
      else if (k===1) extra.status={root:v.rootMs};
      else if (k===3) {extra.push=v.push;extra.pushOut=true;}
      this.boom(id,'elementalist',at,v.radius,v.power,now,extra);
      if (k===2) {
        const base=this.skillBase(p,mod,sk,now);
        this.enemies.filter(e=>!(e.spawnUntil>now)&&!(e.invulnUntil>now)&&e.hp>0&&near(e,p)<v.radius+e.r+v.chainRange).sort((a,b)=>near(a,p)-near(b,p)).slice(0,v.chain)
          .forEach(e=>this.damageEnemy(e,Math.max(1,Math.round(base*v.power*.5)),id,{flags:{lightning:true,aug:'elementalist',fromX:p.x,fromY:p.y}},now));
      }
    });
    if (own.mysteryBoxAddict) {
      const v=V.mysteryBoxAddict;
      this.orbs=this.orbs.filter(o=>!o.mystery||o.owner!==id||o.until>now);
      timed('mysteryBoxAddict',v.intervalMs,()=>{
        if (this.orbs.some(o=>o.mystery&&o.owner===id)) return;
        const a=this.random()*Math.PI*2,lim=rules.worldLimit(this.mode)-40;
        this.orbs.push({id:`o-${++this.sequence}`,kind:'chest',mystery:true,owner:id,x:Math.round(Math.max(-lim,Math.min(lim,p.x+Math.cos(a)*v.spawnDist))),y:Math.round(Math.max(-lim,Math.min(lim,p.y+Math.sin(a)*v.spawnDist))),r:22,xp:0,until:now+v.durationMs});
      });
    }
  },
  batch17Tick(players,now,dt){
    const lim=rules.worldLimit(this.mode);
    for (const p of players) {
      if (!(p.hp>0)) continue;
      const id=String(p._id),st=this.attackState.get(id),sk=st&&st.sk;
      if (!sk) continue;
      const own=modifiers(p.augments).own;
      const m=sk.m17||(sk.m17={x:p.x,y:p.y,moveAt:now,acc:0,dx:0,dy:-1,anchor:null,since:now,hp:p.hp,danceAt:0,switchOn:false,born:now});
      const mvx=p.x-m.x,mvy=p.y-m.y,moved=Math.hypot(mvx,mvy),moving=moved/Math.max(.001,dt)>=STILL_SPEED;
      if (moving) {m.dx=(p.x-m.x)/moved;m.dy=(p.y-m.y)/moved;m.moveAt=now;}
      const still=now-m.moveAt;
      m.x=p.x;m.y=p.y;
      if (own.meteorStep&&moving) {
        const v=V.meteorStep;
        m.acc+=moved;
        if (m.acc>=v.stepDist&&this.icd(sk,'meteorStep',v.intervalMs,now)) {
          m.acc=0;
          const at={x:Math.max(-lim,Math.min(lim,p.x-m.dx*130)),y:Math.max(-lim,Math.min(lim,p.y-m.dy*130))};
          this.boom(id,'meteorStep',at,v.radius,v.power,now,{look:'meteor',tag:'meteor',armAt:now+v.delayMs,nextAt:now+v.delayMs,until:now+v.delayMs+300,warn:true});
        }
      }
      if (own.fearGaze&&moving) {
        const v=V.fearGaze,cos=Math.cos(v.spreadDeg*Math.PI/360);
        for (const e of this.enemies) {
          if (!normal(e)||now<(e.fearCd||0)) continue;
          const d=near(e,p);
          if (d>v.range+e.r||((e.x-p.x)*m.dx+(e.y-p.y)*m.dy)/(d||1)<cos) continue;
          e.fearUntil=now+Math.round(v.durationMs*this.domScale(id));e.fearBy=id;e.fearCd=now+v.cooldownMs;this.markDom(e,id,e.fearUntil);
        }
      }
      if (own.danceTime&&still>=V.danceTime.stillMs) {
        const v=V.danceTime;
        for (const e of this.enemies) if (normal(e)&&near(e,p)<v.range+e.r) {
          const d=near(e,p)||1,step=Math.min(v.pull*dt,Math.max(0,d-(p.r||25)-e.r));
          e.x+=(p.x-e.x)/d*step;e.y+=(p.y-e.y)/d*step;
        }
        if (now>=m.danceAt) {m.danceAt=now+v.intervalMs;sk.pendingHeal=(sk.pendingHeal||0)+Math.round(H(p)*v.heal*modifiers(p.augments).healScale);}
      }
      if (own.speedSwitch) {
        const v=V.speedSwitch;
        if (still>=v.stillMs) {
          m.switchOn=true;
          for (const e of this.enemies) if (e.hp>0&&!e.part&&near(e,p)<v.radius+e.r) this.applyStatus(e,{slow:[v.enemySlow,300]},now,id,0);
          for (const s of this.projectiles) if (s.owner==='enemy'&&!s.sw17&&near(s,p)<v.radius) {s.sw17=id;s.vx=(s.vx||0)*v.enemySlow;s.vy=(s.vy||0)*v.enemySlow;}
        } else if (m.switchOn&&moving) {
          m.switchOn=false;sk.flags.switchBoost=v.buffMs;
          // Moving again ends the slow: projectiles this player slowed get their speed back.
          for (const s of this.projectiles) if (s.sw17===id) {s.sw17=false;s.vx=(s.vx||0)/v.enemySlow;s.vy=(s.vy||0)/v.enemySlow;}
        }
      }
      if (own.runawayTrain) {
        const v=V.runawayTrain;
        // Positions arrive at the client's pace, so most ticks see no movement: a short grace keeps the run alive,
        // and the heading is sampled over a distance so joystick jitter does not read as a turn.
        if (moving) {
          m.trainMoveAt=now;
          const a=m.hAcc||(m.hAcc={x:0,y:0});
          a.x+=mvx;a.y+=mvy;
          const len=Math.hypot(a.x,a.y);
          if (len>=TRAIN_HEADING_STEP) {m.th={dx:a.x/len,dy:a.y/len};a.x=0;a.y=0;}
        }
        if (now-(m.trainMoveAt??-Infinity)>TRAIN_GRACE_MS) {m.anchor=null;m.th=null;m.hAcc=null;}
        else if (m.th&&(!m.anchor||m.anchor.dx*m.th.dx+m.anchor.dy*m.th.dy<v.maxTurnCos)) {m.anchor={dx:m.th.dx,dy:m.th.dy};m.since=now;}
        if (m.anchor&&m.th&&now-m.since>=v.chargeMs) {
          const mod=modifiers(p.augments),front={x:p.x+m.th.dx*((p.r||25)+v.radius),y:p.y+m.th.dy*((p.r||25)+v.radius)},base=this.skillBase(p,mod,sk,now);
          for (const e of this.enemies) {
            if (!(e.hp>0)||e.part||now<(e.trainAt||0)||near(e,front)>=v.radius+e.r) continue;
            e.trainAt=now+v.rehitMs;
            this.damageEnemy(e,Math.max(1,Math.round(base*v.power)),id,{flags:{aug:'runawayTrain',fromX:p.x,fromY:p.y}},now);
            if (e.hp>0&&!e.fixed) {
              const k=v.push*(1+(mod.cartoonKnockback||0))*(e.tier==='boss'?.35:1)/Math.max(.5,e.mass||1);
              e.pushVx=(e.pushVx||0)+m.th.dx*k;e.pushVy=(e.pushVy||0)+m.th.dy*k;e.staggerUntil=Math.max(e.staggerUntil||0,now+300);
              if ((mod.synergy?.cartoon||0)>=6&&e.tier!=='boss') e.cartoonKnock={by:id,until:now+1500,base};
            }
          }
          if (this.icd(sk,'trainFx',250,now)) this.boom(id,'runawayTrain',front,v.radius,0,now,{look:'trainShield',tag:'train',angle:Math.atan2(m.th.dy,m.th.dx),fx:true});
        }
      }
      if (own.timeLoop) {
        const v=V.timeLoop;
        if (m.loop&&now>=m.loop.until) {
          const l=m.loop;m.loop=null;
          if (l.hp>p.hp+.5&&now>=(m.loopReadyAt||0)) {m.loopReadyAt=now+v.intervalMs;sk.pendingHeal=(sk.pendingHeal||0)+Math.round(l.hp-p.hp);}
        }
        if (p.hp<m.hp-.5&&!m.loop&&now>=(m.loopReadyAt||0)) {
          m.loop={hp:m.hp,until:now+v.windowMs};
        }
      }
      m.hp=p.hp;
    }
    for (const e of this.enemies) {
      if (!(e.fearUntil>now)||!(e.hp>0)||e.fixed) continue;
      const o=this.playerInfo.get(e.fearBy);
      if (!o) continue;
      const d=near(e,o)||1,step=FLEE_SPEED*dt;
      e.x=Math.max(-lim+e.r,Math.min(lim-e.r,e.x+(e.x-o.x)/d*step));e.y=Math.max(-lim+e.r,Math.min(lim-e.r,e.y+(e.y-o.y)/d*step));
    }
    if (this.boulders&&this.boulders.length) {
      const v=V.giantBoulder;
      this.boulders=this.boulders.filter(b=>{
        const step=Math.min(v.speed*dt,v.range-b.traveled);
        b.x+=b.dx*step;b.y+=b.dy*step;b.traveled+=step;
        for (const e of this.enemies) {
          if (!(e.hp>0)||e.part||b.hit.has(e.id)||near(e,b)>=v.radius+e.r) continue;
          b.hit.add(e.id);
          this.damageEnemy(e,Math.max(1,Math.round(b.base*v.power)),b.owner,{flags:{aug:'giantBoulder',fromX:b.x-b.dx*v.radius,fromY:b.y-b.dy*v.radius}},now);
          if (e.hp>0&&!e.fixed) {
            const bp=this.players.get(b.owner),bmod=bp&&modifiers(bp.augments);
            const k=v.push*(1+(bmod?.cartoonKnockback||0))/Math.max(.5,e.mass||1);
            e.pushVx=(e.pushVx||0)+b.dx*k;e.pushVy=(e.pushVy||0)+b.dy*k;e.staggerUntil=Math.max(e.staggerUntil||0,now+300);
            if ((bmod?.synergy?.cartoon||0)>=6&&e.tier!=='boss') e.cartoonKnock={by:b.owner,until:now+1500,base:b.base};
          }
        }
        const me=this.playerInfo.get(b.owner);
        if (me&&!b.hitMe&&near(me,b)<v.radius+(me.r||25)) {
          b.hitMe=true;
          this.playerCorrections.push({id:b.owner,dx:b.dx*v.selfPush*.4,dy:b.dy*v.selfPush*.4,dvx:0,dvy:0});
        }
        if (now-b.lastFx>=150) {b.lastFx=now;this.boom(b.owner,'giantBoulder',{x:b.x,y:b.y},v.radius,0,now,{look:'boulderDust',tag:'boulder',fx:true,until:now+250});}
        return b.traveled<v.range;
      });
    }
  },
  // Sword-hit hooks; ctx is the strikeHooks context.
  batch17Strike(player,sk,mod,e,ctx,now){
    const own=mod.own,id=String(player._id);
    if (!ctx.main) return;
    if (own.catPunch&&(sk.catHits=(sk.catHits||0)+1)>=V.catPunch.hits) {
      const v=V.catPunch;
      sk.catHits=0;
      this.boom(id,'catPunch',{x:e.x,y:e.y},v.radius,v.power,now,{look:'catPunch',tag:'catPaw',push:v.push,pushOut:true});
    }
    if (own.spaceSlash&&this.random()<V.spaceSlash.chance&&this.icd(sk,'spaceSlash',V.spaceSlash.icdMs,now)) {
      const v=V.spaceSlash,a=this.random()*Math.PI;
      this.zones.push(this.demoBlast({id:`z-${++this.sequence}`,owner:id,skill:'spaceSlash',look:'spaceSlash',tag:'rift',shape:'line',x:e.x-Math.cos(a)*v.len/2,y:e.y-Math.sin(a)*v.len/2,angle:a,len:v.len,w:v.width,born:now,armAt:now+v.delayMs,nextAt:now+v.delayMs,ticksLeft:1,until:now+v.delayMs+300,power:v.power,base:ctx.base,hitIds:new Set(),aug:true,warn:true},now));
    }
  },
  godParryReady(e,now){
    return !e.part&&now>=(e.parryAt||0)&&(e.phase==='windup'||this.hazards.some(h=>
      h.sourceId===e.id&&h.armAt>now&&!h.rest&&(h.damage>0||h.statusOnly||h.telegraph)));
  },
  godParryHit(e,player,id,mod,sk,now){
    const v=V.godParry,boss=e.tier==='boss';
    e.parryAt=now+(boss?v.bossCooldownMs:v.normalCooldownMs);
    this.cancelHazards(e.id,h=>h.armAt>now);
    const ms=boss?v.bossStunMs:Math.round(v.stunMs*this.domScale(id,mod));
    e.phase='recover';e.phaseUntil=now+ms;e.stunUntil=Math.max(e.stunUntil||0,now+ms);
    this.markDom(e,id,now+ms,mod);
    this.reward(id).hits.push({id:`parry-${++this.sequence}`,x:e.x,y:e.y,damage:0,deflect:true});
    const damage=Math.max(1,Math.round(this.skillBase(player,mod,sk,now)*v.power));
    this.damageEnemy(e,damage,id,{critRolled:true,flags:{aug:'godParry',fromX:player.x,fromY:player.y}},now);
  },
  // Skill and spell casts; ctx is the castSkill context.
  batch17Cast(ctx,spellId){
    const {player,id,sk,now,mod}=ctx,own=mod.own,isQ=QWER.has(spellId);
    if (!isQ||ctx.copy) return;
    if (own.sonicBlast&&this.icd(sk,'sonicBlast',V.sonicBlast.icdMs,now)) {
      const v=V.sonicBlast;
      this.boom(id,'sonicBlast',{x:player.x,y:player.y},v.radius,v.power,now,{look:'sonicBlast',tag:'sonic',follow:true,status:{slow:[v.slow,v.slowMs]}});
    }
    if (own.accelZone) {
      sk.flags.garden={x:player.x,y:player.y,r:V.accelZone.radius,ms:V.accelZone.durationMs,rate:V.accelZone.rate};
      sk.gardenUntil=Math.max(sk.gardenUntil||0,now+V.accelZone.durationMs+500);
      sk.gardenRate=Math.max(sk.gardenRate||1,V.accelZone.rate||1.75);
    }
  },
  batch17Kill(e,credit,killer,mod,sk,now){
    if (!mod.own.copyPaste||e.part) return;
    const v=V.copyPaste;
    sk.copies=(sk.copies||[]).filter(z=>z.until>now);
    while (sk.copies.length>=v.max) sk.copies.shift().until=now;
    const z={id:`z-${++this.sequence}`,owner:credit,skill:'copyPaste',look:'soulDoll',tag:'soulDoll',shape:'circle',x:e.x,y:e.y,r:v.radius,born:now,armAt:now+v.intervalMs,nextAt:now+v.intervalMs,every:v.intervalMs,
      ticksLeft:Math.round(v.durationMs/v.intervalMs),until:now+v.durationMs,power:v.power,base:this.skillBase(killer,mod,sk,now),hitIds:new Set(),aug:true};
    this.zones.push(z);sk.copies.push(z);
  },
  goldSupremacyBonus(){
    const v=V.goldSupremacy;
    return Math.min(v.max,Math.floor(this.orbs.filter(o=>o.kind!=='capture'&&o.kind!=='chest').length/v.step)*v.damage);
  },
  // Outgoing-damage multipliers.
  batch17Damage(e,amount,mod,now){
    const own=mod.own;
    if (own.borrowedPower) {
      const v=V.borrowedPower,t=(now-(this.b17Start||(this.b17Start=now)))%v.intervalMs;
      amount*=t>=v.intervalMs-v.penaltyMs?v.penaltyDamage:v.damage;
    }
    if (own.goldSupremacy) amount*=1+this.goldSupremacyBonus();
    if (own.fearGaze&&e.fearUntil>now) amount*=1+V.fearGaze.damage;
    return Math.round(amount);
  },
  // A golden gem rolled into a normal XP drop.
  gemRoll(orb){
    if (!orb||orb.golden) return;
    for (const p of this.lastPlayers) if (modifiers(p.augments).own.gemcutter&&this.random()<V.gemcutter.chance) {
      orb.golden=true;orb.kind='elite';orb.r=Math.max(orb.r,11);
      return;
    }
  },
  goldenGem(p){
    const state=this.combatState(String(p._id),p.lv||1),sk=this.sk(state);
    sk.refunds.push({allSkills:true,pct:1});
    sk.flags.resetAll=1;
    cooldownSync.applyServerRefunds(state,sk,p,modifiers(p.augments),this.lastTime||Date.now(),rules,V);
  },
  mysteryBox(p,now=this.lastTime||Date.now()){
    const id=String(p._id),state=this.combatState(id,p.lv||1),sk=this.sk(state),mod=modifiers(p.augments);
    const pool=SPELLS.filter(s=>!(s.pveOnly&&this.mode==='pvp'));
    if (!pool.length) return;
    const picks=[];
    while (picks.length<V.mysteryBoxAddict.count&&pool.length) picks.push(pool.splice(Math.floor(this.random()*pool.length),1)[0]);
    const t=this.enemies.filter(e=>!(e.spawnUntil>now)&&!(e.invulnUntil>now)&&e.hp>0&&!e.part&&near(e,p)<700).sort((a,b)=>near(a,p)-near(b,p))[0],d=t?near(t,p)||1:1;
    const dx=t?(t.x-p.x)/d:0,dy=t?(t.y-p.y)/d:-1,clientPicks=[];
    for (const spell of picks) {
      if (['heal','ignite','exhaust'].includes(spell.id)) {
        this.castSpell(p,spell.id,now);
      } else if (rules.specFor(spell.id)) {
        sk.rouletteNow=spell.id;
        this.castSkill(p,state,mod,{kind:'cast',id:spell.id,x:p.x,y:p.y,ox:p.x,oy:p.y,dx,dy,copy:true},now);
        sk.rouletteNow=null;
      } else {
        clientPicks.push(spell.id);
      }
    }
    if (clientPicks.length) sk.flags.mystery=clientPicks;
  },
  // 보스 1+1: the first boss each player meets arrives as a pair.
  // 계약 '쌍둥이 보스'은 매 보스를 각각 체력 80%의 한 쌍으로 부른다(증강과 겹치면 증강 수치·보상을 쓴다).
  batch17Boss(A,e,player,now){
    if (!player||A.spawningTwin||e.part||e.tier!=='boss'||e.type==='gatekeeper'||A.mode!=='pve') return;
    const own=modifiers(player.augments).own;
    const used=A.onePlusUsed||(A.onePlusUsed=new Set()),pid=String(player._id);
    const aug=own.bossOnePlusOne&&!used.has(pid);
    const pact=contracts.hasContract(player,'bossOnePlusOne');
    if (!aug&&!pact) return;
    if (aug) used.add(pid);
    A.spawningTwin=true;
    const twin=A.spawn(player,e.type,now,{x:e.x+e.r*2,y:e.y},e.level);
    A.spawningTwin=false;
    const scale=aug?V.bossOnePlusOne.hpScale:contracts.CONTRACT_FX.bossOnePlusOne.twinHpScale;
    for (const b of [e,twin]) {
      b.hp=Math.round(b.hp*scale);b.hpmax=Math.round(b.hpmax*scale);
      if (b.plate>0) {b.plate=b.platemax=Math.max(1,Math.round(b.platemax*scale));}
      if (aug) b.onePlus=true; else b.pactTwin=true;
    }
    e.pairId=twin.id;twin.pairId=e.id;
  },
  billiardTick(e,by,pusher,pm,now,edge,vx,vy){
    const v=V.knockbackBilliards,sp=Math.hypot(vx,vy);
    if (sp<v.minSpeed) {e.billBounce=0;e.billiard=null;return;}
    const lim=edge-(e.r||0)-.5;
    if ((e.billBounce||0)<v.maxBounces) {
      let bounced=false;
      if ((e.x>=lim&&vx>0)||(e.x<=-lim&&vx<0)) {e.pushVx=-vx*v.bounce;bounced=true;}
      if ((e.y>=lim&&vy>0)||(e.y<=-lim&&vy<0)) {e.pushVy=-vy*v.bounce;bounced=true;}
      if (bounced) {e.billBounce=(e.billBounce||0)+1;e.billiard={by,hits:0,group:new Set([e.id])};}
    }
    const b=e.billiard;
    if (!b||b.hits>=v.maxHits) return;
    const other=this.enemies.find(x=>x!==e&&x.hp>0&&!x.part&&!x.fixed&&!b.group.has(x.id)&&near(x,e)<(x.r||20)+(e.r||20)+4);
    if (!other) return;
    const state=this.attackState.get(by);if (!state) return;
    b.group.add(other.id);b.hits++;
    const k=(other.tier==='boss'?.35:1)/Math.max(.5,other.mass||1)*Math.max(.5,e.mass||1);
    other.pushVx=(other.pushVx||0)+(e.pushVx||0)*k;other.pushVy=(other.pushVy||0)+(e.pushVy||0)*k;
    other.staggerUntil=Math.max(other.staggerUntil||0,now+300);this.markDom(other,by,other.staggerUntil,pm);
    this.damageEnemy(other,Math.max(1,Math.round(this.skillBase(pusher,pm,this.sk(state),now)*v.power)),by,{flags:{aug:'knockbackBilliards',fromX:e.x,fromY:e.y}},now);
    if (other.hp>0) {other.billiard=b;other.billBounce=e.billBounce;}
  },
};
function install(Arena){Object.assign(Arena.prototype,methods);}
module.exports={install};
