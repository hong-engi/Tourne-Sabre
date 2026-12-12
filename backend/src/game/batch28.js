// Augment batch 28 (Gemini spec 15): installed onto EnemyArena beside batch27.js.
const rules=require('../../../frontend/src/gameRules');
const {preparePlayerAttackWeapon}=require('../../../frontend/src/playerWeaponGeometry');
const V=rules.AUGMENT_VALS;
const {modifiers}=rules;
const SERVER_SPELLS=new Set(['heal','ignite','exhaust']);
const def=id=>rules.SKILLS.concat(rules.SPELLS).find(s=>s.id===id);
const near=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const H=p=>p.hpmax||100;
const ALLOW_MS=3000;

function put(A,owner,skill,x,y,now,base,extra){
  const z=Object.assign({id:`z-${++A.sequence}`,owner,skill,shape:'circle',x,y,born:now,armAt:now,nextAt:now,every:0,ticksLeft:1,until:now+300,power:0,base,hitIds:new Set(),aug:true},extra);
  A.zones.push(z);
  if (A.zones.length>400) A.zones.splice(0,A.zones.length-400);
  return z;
}
const boomerangMs=mod=>def('boomerang').duration*(mod.own.homingBoomerang?1-V.homingBoomerang.speedCut:1);
const shrinkStacks=(e,now)=>e.shrinkUntil>now?Math.min(V.enemyShrinker.maxStacks,Math.floor((now-e.shrinkStart)/(e.shrinkStepMs||V.enemyShrinker.stepMs))):0;

const methods={
  batch28Cast(ctx,skill){
    const {mod,sk,now,id}=ctx,own=mod.own;
    if (ctx.source||ctx.copy||ctx.echo) return;
    const add=(name,f,extra)=>this.addZone(ctx,name,f,Object.assign({aug:true},extra));
    if (skill==='boomerang') {
      const dist=Math.min(650,Math.round(def('boomerang').distance*mod.longThrow)),ms=boomerangMs(mod);
      if (own.boomerangHover) {
        const v=V.boomerangHover;
        add('boomerangHover',{look:'bladeVortex',shape:'circle',at:'point',off:dist,r:v.radius,delay:Math.round(ms/2),every:v.everyMs,ticks:Math.max(1,Math.round(v.durationMs/v.everyMs)),last:v.durationMs,power:v.power,tag:'hover'});
      }
      if (own.comboBoomerangSaw) sk.boomFlight={start:now,ms,from:{x:ctx.pos.x,y:ctx.pos.y},apex:{x:ctx.pos.x+ctx.dx*dist,y:ctx.pos.y+ctx.dy*dist},sawed:false};
    }
    if (skill==='blink') {
      const reach=def('blink').distance*mod.momentum,dur=def('blink').duration;
      if (own.dashPathEcho) {
        const v=V.dashPathEcho;
        this.dashPathAt(ctx,(c,len)=>this.addZone(c,'dashPathEcho',{look:'dashPathEcho',shape:'line',at:'origin',len,w:v.width,delay:v.delayMs,power:v.power,tag:'dashEcho'},{aug:true}));
      }
      if (own.comboIaidoSpin) {
        const v=V.comboIaidoSpin;
        add('comboIaidoSpin',{look:'iaido',shape:'circle',at:'point',off:Math.round(reach),r:v.radius,delay:dur,power:v.power,tag:'iaidoSpin'},{followOwner:true});
      }
    }
    if (skill==='parryStance'&&own.parryWhiffWave) {
      const v=V.parryWhiffWave;
      this.atParryEnd(sk,now,t=>{
        const owner=this.playerInfo.get(id);
        if (!owner||!(owner.hp>0)) return;
        const extra=Math.min(v.maxBonus*(mod.stackCapMult||1),Math.max(0,(sk.parryBlocks||0)-1)*v.perBlock*(1+(mod.stackRate||0)));
        this.boom(id,'parryWhiffWave',{x:owner.x,y:owner.y},v.radius,v.power*(1+extra),t,{look:'parryWave',tag:'parryWave'});
      });
    }
  },
  // 스킬 복사기 and friends need to be allowed to cast what the knight does not carry.
  batch28Allow(sk,spellId,now){
    const a=sk.swapAllow;
    return !!a&&a.id===spellId&&now<a.until;
  },
  batch28Can(p,now){
    const sk=this.sk(this.combatState(String(p._id),p.lv||1));
    sk.flags.energyDrink=V.energyDrink.durationMs;
    return {};
  },
  // 적 축소기: damage taken grows with the stacks a hit finds on the enemy.
  batch28Hit(e,amount,credit,mod,now){
    if (!mod.own.enemyShrinker||e.part) return amount;
    const v=V.enemyShrinker;
    if (!(e.shrinkUntil>now)||e.shrinkBy!==credit) {e.shrinkStart=now;e.shrinkBy=credit;}
    e.shrinkStepMs=Math.max(100,Math.round(v.stepMs/(1+(mod.stackRate||0))));
    const stacks=shrinkStacks(e,now);
    e.shrinkUntil=now+v.durationMs;
    return amount*(1+stacks*v.damageStep);
  },
  batch28Tick(players,now,dt){
    for (const e of this.enemies) {
      if (!e.shrinkUntil&&!e.anomalyShrinkUntil) continue;
      if (!(e.hp>0)) {
        if (e.shrinkR0) e.r=e.shrinkR0;
        e.shrinkUntil=0;e.anomalyShrinkUntil=0;e.shrinkR0=0;
        continue;
      }
      if (e.shrinkUntil&&now>=e.shrinkUntil) e.shrinkUntil=0;
      if (e.anomalyShrinkUntil&&now>=e.anomalyShrinkUntil) e.anomalyShrinkUntil=0;
      const small=!e.tier&&!e.part&&!e.parentId;
      const sMult=e.shrinkUntil&&small?1-shrinkStacks(e,now)*V.enemyShrinker.sizeStep:1;
      const aMult=e.anomalyShrinkUntil&&!e.part?0.7:1;
      const mult=sMult*aMult;
      if (mult>=1) {
        if (e.shrinkR0) { e.r=e.shrinkR0; e.shrinkR0=0; }
        continue;
      }
      if (!e.shrinkR0) e.shrinkR0=e.r;
      e.r=Math.max(4,Math.round(e.shrinkR0*mult*10)/10);
    }
    for (const p of players) {
      if (!(p.hp>0)) continue;
      const id=String(p._id),st=this.attackState.get(id),sk=st&&st.sk;
      if (!sk) continue;
      const mod=modifiers(p.augments),own=mod.own;
      if (own.comboBoomerangSaw) this.batch28Vortex(p,id,sk,mod,now);
      if (own.ringMiniGame) this.batch28Rings(p,id,sk,now);
      if (own.enemyShrinker) {
        for (const e of this.enemies) {
          if (e.shrinkBy!==id||e.tier||e.part||e.parentId||!(e.hp>0)||e.invulnUntil>now||shrinkStacks(e,now)<V.enemyShrinker.maxStacks) continue;
          if (near(e,p)<(e.r||0)+(p.r||25)) this.damageEnemy(e,e.hp,id,{critRolled:true,flags:{aug:'enemyShrinker',fromX:p.x,fromY:p.y}},now);
        }
      }
      if (own.endlessTrail) {
        const v=V.endlessTrail,last=sk.trail28;
        if (!last) sk.trail28={x:p.x,y:p.y};
        else if (near(last,p)>=v.spacing) {
          last.x=p.x;last.y=p.y;
          if (this.zones.filter(z=>z.tag==='endlessTrail'&&z.owner===id).length<v.maxZones)
            put(this,id,'endlessTrail',p.x,p.y,now,this.skillBase(p,mod,sk,now),{look:'endlessTrail',r:v.radius,every:v.everyMs,ticksLeft:Math.max(1,Math.round(v.durationMs/v.everyMs)),until:now+v.durationMs,power:v.power,rehitMs:v.rehitMs,tag:'endlessTrail'});
        }
      }
    }
  },
  // 칼날 회오리 연계: the flying boomerang is modelled from its cast (out to the apex, then home).
  batch28Vortex(p,id,sk,mod,now){
    const f=sk.boomFlight;
    if (!f||f.sawed||now>=f.start+f.ms) return;
    const t=Math.max(0,Math.min(1,(now-f.start)/f.ms)),k=Math.sin(Math.PI*t),base=t<.5?f.from:p;
    let at={x:base.x+(f.apex.x-base.x)*k,y:base.y+(f.apex.y-base.y)*k};
    // Must match boomerangPlace in frontend/src/skills.js so the combo fires where the spiral blade is drawn.
    if (mod.own.boomerangOrbit) {
      const ax=f.apex.x-f.from.x,ay=f.apex.y-f.from.y,u=t<.5?0:(t-.5)*2;
      const cx=f.from.x+(p.x-f.from.x)*u,cy=f.from.y+(p.y-f.from.y)*u;
      const th=Math.atan2(ay,ax)+t*Math.PI*4*(V.boomerangOrbit.turns||1),r=Math.hypot(ax,ay)*k;
      at={x:cx+Math.cos(th)*r,y:cy+Math.sin(th)*r};
    }
    const saw=this.zones.find(z=>z.owner===id&&z.skill==='sawThrow'&&z.tag==='saw'&&now<z.until&&near(z,at)<(z.r||30)+30);
    if (!saw) return;
    f.sawed=true;
    const v=V.comboBoomerangSaw;
    put(this,id,'comboBoomerangSaw',saw.x,saw.y,now,this.skillBase(p,mod,sk,now),{look:'bladeVortex',r:v.radius,every:v.everyMs,ticksLeft:Math.max(1,Math.round(v.durationMs/v.everyMs)),until:now+v.durationMs+250,power:v.power,tag:'vortex'});
  },
  // 미니 게임: touching a ring removes it; the last one of a set resets every cooldown.
  batch28Rings(p,id,sk,now){
    const set=sk.rings;
    if (!set) return;
    if (now>=set.until) {sk.rings=null;return;}
    for (const z of this.zones) {
      if (z.tag!=='miniRing'||z.owner!==id||z.set!==set.id||now>=z.until||near(p,z)>=z.r+(p.r||25)) continue;
      z.until=now;
      if (--set.left<=0) {sk.rings=null;this.goldenGem(p);return;}
    }
  },
  batch28Kill(e,credit,killer,mod,sk,now){
    const own=mod.own;
    if (own.shadowLegion&&e.tier==='elite') sk.eliteSouls=Math.min(V.shadowLegion.max,(sk.eliteSouls||0)+1);
    if (own.giantGem&&this.mode==='pve'&&!e.tier&&!e.part) {
      const v=V.giantGem,list=(sk.gemKills||[]).filter(k=>now-k.at<=v.windowMs);
      list.push({at:now,xp:e.xp||0});
      if (list.length>=v.kills) {
        sk.gemKills=[];
        this.dropOrb(e.x,e.y,Math.round(list.reduce((s,k)=>s+k.xp,0)*(v.xpScale-1)),2);
      } else sk.gemKills=list;
    }
    if (own.bloodLottery&&!e.part&&this.random()<this.luckChance(mod,V.bloodLottery.chance)) {
      const v=V.bloodLottery,id=String(credit);
      this.gamblerProcDrop(credit,mod,sk,e,now);
      this.addRenderZone('bloodLottery','bloodLotteryJackpot',killer,now,800,{owner:id,look:'bloodLotteryJackpot',follow:true,r:42});
      sk.pendingHeal=(sk.pendingHeal||0)+Math.round(H(killer)*v.heal*mod.healScale);
      const until=now+v.invulnMs;
      this.invulnerableUntil.set(id,Math.max(this.invulnerableUntil.get(id)||0,until));
      killer.invulnerableUntil=Math.max(killer.invulnerableUntil||0,until);
      if (this.mode==='pve') for (let i=0;i<v.crystals;i++) this.dropOrb(e.x+(this.random()-.5)*60,e.y+(this.random()-.5)*60,v.xp);
    }
  },
  batch28Periodic(p,id,sk,mod,now,{ctxFor,timed}){
    const own=mod.own;
    if (own.spellSwapper) timed('spellSwapper',V.spellSwapper.intervalMs,()=>{
      const have=rules.validSpells(p.spells,p.meta,p.augments),pool=rules.SPELLS.map(s=>s.id).filter(s=>!have.includes(s)&&!SERVER_SPELLS.has(s));
      if (!pool.length) return;
      const spell=pool[Math.floor(this.random()*pool.length)];
      sk.swapAllow={id:spell,until:now+ALLOW_MS};
      sk.flags.mystery=(sk.flags.mystery||[]).concat([spell]);
    });
    if (own.bossTransform) timed('bossTransform',V.bossTransform.intervalMs,()=>{
      sk.bossFormUntil=now+V.bossTransform.durationMs;
      sk.flags.bossForm=V.bossTransform.durationMs;
      this.addRenderZone('bossTransform','bossTransformForm',p,now,sk.flags.bossForm,{owner:id,look:'bossTransformForm',follow:true,r:(p.r||25)*1.3});
    });
    if (own.ringMiniGame) timed('ringMiniGame',V.ringMiniGame.intervalMs,()=>{
      const v=V.ringMiniGame,lim=rules.worldLimit(this.mode)-40,setId=`ring-${++this.sequence}`;
      for (const z of this.zones) if (z.tag==='miniRing'&&z.owner===id) z.until=now;
      const turn=this.random()*Math.PI*2;
      for (let i=0;i<v.count;i++) {
        const a=turn+i*Math.PI*2/v.count,x=Math.max(-lim,Math.min(lim,p.x+Math.cos(a)*v.spread)),y=Math.max(-lim,Math.min(lim,p.y+Math.sin(a)*v.spread));
        put(this,id,'ringMiniGame',x,y,now,0,{look:'miniRing',r:v.radius,status:{},ticksLeft:0,until:now+v.durationMs,tag:'miniRing',set:setId});
      }
      sk.rings={id:setId,left:v.count,until:now+v.durationMs};
    });
    if (own.buffRoulette) timed('buffRoulette',V.buffRoulette.intervalMs,()=>{
      const v=V.buffRoulette,pick=Math.floor(this.random()*4);
      this.addRenderZone('buffRoulette','buffRoulette',p,now,720,{owner:id,look:'buffRoulette',follow:true,r:23,variant:pick});
      if (pick===0) sk.flags.rouletteSpin=v.durationMs;
      else if (pick===1) sk.buffs.push({dmg:v.damage,steal:0,until:now+v.durationMs});
      else if (pick===2) sk.flags.rouletteMove=v.durationMs;
      else {
        const until=now+v.invulnMs;
        this.invulnerableUntil.set(id,Math.max(this.invulnerableUntil.get(id)||0,until));
        p.invulnerableUntil=Math.max(p.invulnerableUntil||0,until);
      }
    });
    if (own.shotConductor) {
      const h=sk.heading,prev=sk.condHead,v=V.shotConductor;
      if (h) {
        if (prev&&prev.x*h.x+prev.y*h.y<v.minTurnCos) {
          for (const s of this.projectiles) {
            if (s.owner!=='player'||String(s.sourceId)!==id||now<(s.steerCd||0)) continue;
            const sp=Math.hypot(s.vx,s.vy);
            if (!(sp>0)) continue;
            s.vx=h.x*sp;s.vy=h.y*sp;s.steerCd=now+v.cooldownMs;
          }
        }
        sk.condHead={x:h.x,y:h.y};
      }
    }
    if (own.skillCopier) timed('skillCopier',V.skillCopier.intervalMs,()=>{
      const last=sk.lastQ;
      if (!last) return;
      const v=V.skillCopier,b=last.burst,len=Math.hypot(b.dx,b.dy)||1;
      const burst=Object.assign({},b,{kind:'cast',id:last.id,x:p.x-b.dx/len*v.offset,y:p.y-b.dy/len*v.offset,ox:p.x-b.dx/len*v.offset,oy:p.y-b.dy/len*v.offset,copy:true});
      this.addRenderZone('skillCopier','skillCopierOrigin',burst,now,280,{owner:id,look:'skillCopierOrigin',r:30});
      this.castSkill(p,this.combatState(id,p.lv||1),mod,burst,now,v.power);
    });
    if (own.fateCoin) timed('fateCoin',V.fateCoin.intervalMs,ctx=>{
      const v=V.fateCoin;
      const damage=this.random()<.5;
      this.addRenderZone('fateCoin','fateCoin',p,now,720,{owner:id,look:'fateCoin',follow:true,r:20,variant:damage?0:1});
      if (damage) sk.buffs.push({dmg:v.damage,steal:0,until:now+v.durationMs});
      else this.giveShield(ctx,H(p)*v.shield,v.durationMs,'fateCoin');
    });
    if (own.shadowLegion&&sk.eliteSouls>0) timed('shadowLegion',V.shadowLegion.intervalMs,ctx=>{
      const v=V.shadowLegion,n=sk.eliteSouls,turn=this.random()*Math.PI*2;
      for (let i=0;i<n;i++) {
        const a=turn+i*Math.PI*2/n;
        put(this,id,'shadowLegion',p.x+Math.cos(a)*v.orbit,p.y+Math.sin(a)*v.orbit,now,ctx.base,{look:'shadowSoul',r:v.radius,every:v.everyMs,ticksLeft:Math.max(1,Math.round(v.durationMs/v.everyMs)),until:now+v.durationMs+250,power:v.power,tag:'soul'});
      }
    });
    if (own.catSpirit&&Number.isFinite(p.sw_angle)&&Number.isFinite(p.sw_r)&&p.sw_w>0&&p.sw_h>0&&!p.skillState?.mainHidden) timed('catSpirit',V.catSpirit.intervalMs,ctx=>{
      const v=V.catSpirit,weapon=preparePlayerAttackWeapon(p,p,'main',own);
      const x=weapon.x+weapon.s*weapon.tipY,y=weapon.y+weapon.c*weapon.tipY;
      put(this,id,'catSpirit',x,y,now,ctx.base,{look:'catSpirit',r:v.radius,power:v.power,status:{bleed:[v.bleed,v.bleedMs]},tag:'claw'});
    });
    if (own.chaosBlade) timed('chaosBlade',V.chaosBlade.intervalMs,()=>{
      const v=V.chaosBlade,mode=Math.floor(this.random()*4);
      sk.chaosMode=mode;sk.chaosUntil=now+v.durationMs;
      sk.flags.chaos={mode,ms:v.durationMs};
      this.addRenderZone('chaosBlade','chaosBladeMode',p,now,700,{owner:id,look:'chaosBladeMode',follow:true,r:20,variant:[0,2,1,3][mode]});
    });
    if (own.energyDrink) {
      const v=V.energyDrink;
      this.orbs=this.orbs.filter(o=>!o.energy||o.energyBy!==id||o.until>now);
      timed('energyDrink',v.intervalMs,()=>{
        if (this.orbs.some(o=>o.energy&&o.energyBy===id)) return;
        const a=this.random()*Math.PI*2,lim=rules.worldLimit(this.mode)-40;
        this.orbs.push({id:`o-${++this.sequence}`,kind:'chest',vending:true,energy:true,energyBy:id,x:Math.round(Math.max(-lim,Math.min(lim,p.x+Math.cos(a)*v.spawnDist))),y:Math.round(Math.max(-lim,Math.min(lim,p.y+Math.sin(a)*v.spawnDist))),r:22,xp:0,until:now+v.lifeMs});
      });
    }
  },
};
function install(Arena){
  Object.assign(Arena.prototype,methods);
}
module.exports={install};
