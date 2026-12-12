// 스킬 연계 증강(설명만 있고 동작이 없던 것들): 치명타·적중·처치·시전·회전·틱·투사체 훅.
const rules=require('../../../frontend/src/gameRules');
const {modifiers,SPELLS}=rules,V=rules.AUGMENT_VALS;
const near=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const live=(e,now)=>e&&e.hp>0&&!(e.spawnUntil>now)&&!(e.invulnUntil>now);
const big=e=>e.tier==='boss'||e.tier==='elite';
const H=p=>p.hpmax||100;
const TAU=Math.PI*2;
const IGNITE=SPELLS.find(s=>s.id==='ignite');
// 시전마다 다시 세는 상한: 어느 스킬을 쓰면 어느 칸을 비우는지.
const CAPS={twinBlade:['twinSync'],ignite:['cinder'],exhaust:['shatter'],giant:['vital'],heal:['blessing'],bloodFuel:['siphon','fuelExt'],decoy:['matry'],ghost:['slip']};
const ORB_SPIN=TAU/1400;
const ORB_R=14;
const BLADE_SPIN=TAU/900;

function zone(A,owner,skill,extra){
  const now=extra.born;
  const z=Object.assign({id:`z-${++A.sequence}`,owner,skill,shape:'circle',armAt:now,nextAt:now,every:0,ticksLeft:1,until:now+300,power:0,hitIds:new Set(),aug:true},extra);
  A.zones.push(z);
  return z;
}

const methods={
  b35(sk){return sk.b35||(sk.b35={cap:{},hits:{}});},
  b35Cap(sk,key,add,max){
    const b=this.b35(sk),used=b.cap[key]||0,step=Math.max(0,Math.min(add,max-used));
    b.cap[key]=used+step;
    return step;
  },
  b35Buff(sk,spec){const f=sk.flags||(sk.flags={});(f.b35=f.b35||[]).push(spec);},
  b35Ext(sk,kind,ms){const e=sk.flags.b35ext=sk.flags.b35ext||{};e[kind]=(e[kind]||0)+ms;},
  // 서버가 아는 값을 먼저 보고, 칼 상태(클라이언트)를 보조로 쓴다.
  b35On(p,sk,state,kind,now){
    const ss=(p&&p.skillState)||{};
    if (kind==='accel') return !!ss.fast;
    if (kind==='twin') return !!ss.twin;
    if (kind==='giant') return !!ss.giant||now<((sk.activeUntil&&sk.activeUntil.giant)||0);
    if (kind==='ignite') return now<((state&&state.igniteUntil)||0);
    if (kind==='ghost') return now<(sk.ghostUntil||0);
    if (kind==='heal') return now<(sk.healUntil||0)||!!(sk.hot&&sk.hot.left>0&&sk.hot.skill==='heal');
    if (kind==='bloodFuel') return now<(sk.bloodFuelUntil||0)||!!ss.bloodFuel;
    if (kind==='decoy') return !!this.b35Doll(String(p._id),now);
    return false;
  },
  b35Doll(id,now,at,radius){
    for (const d of this.decoys) if (d.owner===id&&d.until>now&&d.hp>0&&!d.flag&&!d.mirror&&!d.scarecrow&&(!at||near(d,at)<=radius)) return d;
    return null;
  },
  b35Ctx(id,p){const state=this.combatState(id,p.lv||1);return {state,sk:this.sk(state)};},
  b35Refund(sk,id,ms){if (ms>0) sk.refunds.push({id,ms});},

  // 치명타 확률: conditionalCrit에 더해진다(검·검 밖 모두).
  batch35CritChance(p,mod,e,now){
    const own=mod.own;
    if (!(own.accelCritSpin||own.twinCritSync||own.giantCritWave||own.igniteScorchCrit||own.healCritBlessing||own.decoyCritBait||own.bloodFuelCritFrenzy)) return 0;
    const state=this.attackState.get(String(p._id)),sk=state&&state.sk;
    if (!sk) return 0;
    const on=k=>this.b35On(p,sk,state,k,now);
    let c=0;
    if (own.accelCritSpin&&on('accel')) c+=V.accelCritSpin.critChance;
    if (own.twinCritSync&&on('twin')) c+=V.twinCritSync.critChance;
    if (own.giantCritWave&&on('giant')) c+=V.giantCritWave.critChance;
    if (own.igniteScorchCrit&&on('ignite')) c+=V.igniteScorchCrit.critChance;
    if (own.healCritBlessing&&on('heal')) c+=V.healCritBlessing.critChance;
    if (own.decoyCritBait&&on('decoy')) c+=V.decoyCritBait.critChance;
    if (own.bloodFuelCritFrenzy&&on('bloodFuel')) c+=V.bloodFuelCritFrenzy.critChance;
    return c;
  },
  // 치명타 피해: critMultiplier와 검 밖 치명타에 더해진다.
  batch35CritDamage(e,state,mod,now,id){
    const own=mod.own;
    if (!(own.igniteScorchCrit||own.healCritBlessing||own.decoyCritBait||own.bloodFuelCritFrenzy)) return 0;
    const sk=state&&state.sk,p=id&&this.playerInfo.get(id);
    let d=0;
    if (own.igniteScorchCrit&&e.burnUntil>now) d+=V.igniteScorchCrit.burnCritDamage;
    if (!sk||!p) return d;
    if (own.healCritBlessing&&this.b35On(p,sk,state,'heal',now)) d+=V.healCritBlessing.critDamage;
    if (own.decoyCritBait&&this.b35Doll(id,now,e,V.decoyCritBait.radius)) d+=V.decoyCritBait.critDamage;
    if (own.bloodFuelCritFrenzy&&this.b35On(p,sk,state,'bloodFuel',now)) d+=V.bloodFuelCritFrenzy.critDamage;
    return d;
  },
  // 치명타가 맞은 직후.
  batch35Crit(e,id,p,mod,info,amount,now){
    const own=mod.own;
    if (!(own.accelCritSpin||own.twinCritSync||own.giantCritWave||own.igniteScorchCrit||own.healCritBlessing||own.decoyCritBait||own.bloodFuelCritFrenzy)) return;
    const {state,sk}=this.b35Ctx(id,p),on=k=>this.b35On(p,sk,state,k,now);
    if (own.accelCritSpin&&info.sword&&on('accel')) {const v=V.accelCritSpin;this.b35Buff(sk,{speed:1+v.speed,ms:v.speedMs,tag:'accelCritSpin'});}
    if (own.twinCritSync&&on('twin')) {
      const v=V.twinCritSync;
      if (this.b35Cap(sk,'twinSync',1,v.maxProcsPerCast)) this.b35Refund(sk,'twinBlade',v.refundMs);
    }
    if (own.giantCritWave&&on('giant')&&this.icd(sk,'b35giantWave',V.giantCritWave.icdMs,now)) {
      const v=V.giantCritWave,a=Math.atan2(e.y-p.y,e.x-p.x);
      zone(this,id,'giant',{look:'slashArc',tag:'giantCritWave',shape:'line',x:p.x,y:p.y,angle:a,len:v.len,w:v.width,born:now,until:now+320,power:v.wavePower,base:this.skillBase(p,mod,sk,now),once:true});
    }
    if (own.igniteScorchCrit&&e.burnUntil>now&&now>=(e.b35scorchAt||0)) {
      e.b35scorchAt=now+V.igniteScorchCrit.icdMs;
      e.burnUntil+=V.igniteScorchCrit.burnExtendMs;
    }
    if (own.healCritBlessing&&on('heal')) {
      const v=V.healCritBlessing,add=this.b35Cap(sk,'blessing',v.extendMs,v.maxExtendMs);
      if (add>0) this.b35ExtendHeal(sk,add,now);
    }
    if (own.decoyCritBait&&this.icd(sk,'b35bait',V.decoyCritBait.icdMs,now)) {
      const d=this.b35Doll(id,now,e,V.decoyCritBait.radius);
      if (d) d.hp=Math.min(d.hpmax||d.hp,d.hp+Math.round((d.hpmax||d.hp)*V.decoyCritBait.decoyHealPct));
    }
    if (own.bloodFuelCritFrenzy&&on('bloodFuel')) {
      // 검 적중은 흡혈 몫에 들지 않으니 1.5배를 다 주고, 스킬 적중은 늘어난 몫만 더한다.
      const k=info.sword?V.bloodFuelCritFrenzy.critHealMult:V.bloodFuelCritFrenzy.critHealMult-1;
      sk.b35frenzy=(sk.b35frenzy||0)+Math.max(0,amount)*k;
    }
  },
  // 모든 적중 뒤(처치 포함). 보스·정예는 n번째 적중마다, 일반 적은 처치마다.
  batch35Hit(e,id,p,mod,info,amount,now){
    const own=mod.own;
    if (!(own.igniteCinderRefund||own.healKillRefund||own.exhaustShatterCd||own.giantVitality||own.bloodFuelSiphonCd||own.bloodFuelExtendKill)) return;
    if (!(amount>0)||info.flags?.thorns) return;
    const {state,sk}=this.b35Ctx(id,p),on=k=>this.b35On(p,sk,state,k,now),killed=!(e.hp>0),b=this.b35(sk);
    const every=(key,n)=>{
      if (killed) return true;
      if (!big(e)) return false;
      b.hits[key]=(b.hits[key]||0)+1;
      if (b.hits[key]<n) return false;
      b.hits[key]=0;return true;
    };
    if (own.igniteCinderRefund&&info.sword&&on('ignite')) {
      const v=V.igniteCinderRefund;
      this.b35Refund(sk,'ignite',this.b35Cap(sk,'cinder',v.hitRefundMs,v.maxRefundMs));
    }
    if (own.healKillRefund&&every('healKill',V.healKillRefund.bossHits)&&this.icd(sk,'b35healKill',V.healKillRefund.icdMs,now)) this.b35Refund(sk,'heal',V.healKillRefund.refundMs);
    if (own.exhaustShatterCd&&e.exhaustUntil>now&&every('shatter',V.exhaustShatterCd.bossHits)) {
      const v=V.exhaustShatterCd;
      this.b35Refund(sk,'exhaust',this.b35Cap(sk,'shatter',v.refundMs,v.maxRefundMs));
    }
    if (own.giantVitality&&killed&&on('giant')&&this.b35Cap(sk,'vital',Math.max(1,this.stackStep(sk,'giantVitality',1,mod)),this.stackCap(V.giantVitality.maxKills,mod))) {
      const v=V.giantVitality,n=this.b35(sk).cap.vital,end=Math.max(now+500,(sk.activeUntil&&sk.activeUntil.giant)||0);
      this.b35Buff(sk,{length:1+v.lenPerKill*n,ms:end-now,tag:'giantVitality'});
      sk.pendingHeal=(sk.pendingHeal||0)+Math.round(H(p)*v.healPerKill*(mod.healScale||1));
    }
    if ((own.bloodFuelSiphonCd||own.bloodFuelExtendKill)&&on('bloodFuel')) {
      if (own.bloodFuelSiphonCd&&every('siphon',V.bloodFuelSiphonCd.bossHits)) {
        const v=V.bloodFuelSiphonCd;
        this.b35Refund(sk,'bloodFuel',this.b35Cap(sk,'siphon',v.refundMs,v.maxRefundMs));
      }
      if (own.bloodFuelExtendKill&&every('fuelExt',V.bloodFuelExtendKill.bossHits)) {
        const v=V.bloodFuelExtendKill,add=this.b35Cap(sk,'fuelExt',v.extendMs,v.maxExtendMs);
        if (add>0) this.b35ExtendFuel(sk,add,now);
      }
    }
  },
  b35ExtendHeal(sk,add,now){
    sk.healUntil=Math.max(sk.healUntil||now,now)+add;
    if (sk.hot&&sk.hot.skill==='heal'&&sk.hot.left>0) {
      const step=sk.hot.stepMs||1000;
      sk.b35healExt=(sk.b35healExt||0)+add;
      while (sk.b35healExt>=step) {sk.b35healExt-=step;sk.hot.left++;}
    }
    this.b35Ext(sk,'heal',add);
  },
  b35ExtendFuel(sk,add,now){
    const old=sk.bloodFuelUntil||now;
    sk.bloodFuelUntil=old+add;
    for (const b of sk.buffs) if (b.steal>0&&b.until>now&&Math.abs(b.until-old)<400) b.until+=add;
    this.b35Ext(sk,'bloodFuel',add);
  },
  b35ExtendGhost(sk,add){
    sk.ghostUntil+=add;
    this.b35Ext(sk,'ghost',add);
  },
  // 검 공격 계수: 받아치기로 나간 역회전 베기는 정한 배율로 친다.
  // 대신 맞는 인형: 대신 맞을 때마다 잠깐 회전 가속(겹침). 흡수 가속: 검막이 끝날 때까지.
  batch35SoulSpin(sk,now){
    const v=V.decoySoulLink,b=this.b35(sk);
    b.soul=now<(b.soulUntil||0)?Math.min(Math.round(v.maxSpin/v.spinPerProc),(b.soul||0)+1):1;b.soulUntil=now+v.buffMs;
    this.b35Buff(sk,{spin:1+b.soul*v.spinPerProc,ms:v.buffMs,tag:'b35soul'});
  },
  batch35VeilSpin(sk,now){
    const ms=(sk.veilUntil||0)-now;
    if (ms>0) this.b35Buff(sk,{spin:1+sk.veilOverloadStacks*V.veilOverloadSpin.spinPerBlock,ms,tag:'b35veil'});
  },
  // 거검 파쇄: 거대 검 동안 지운 투사체 수만큼 검 피해(거대 검이 끝나면 초기화).
  batch35Cleave(sk,now){
    if (!sk) return;
    const b=this.b35(sk),g=sk.activeUntil&&sk.activeUntil.giant,until=g>now?g:now+1000;
    if (!(now<(b.cleaveUntil||0))) b.cleave=0;
    b.cleave=(b.cleave||0)+1;b.cleaveUntil=until;
  },
  batch35CleaveFactor(sk,now){
    const b=sk&&sk.b35,v=V.giantProjectileCleave;
    const rate=1+(sk?.stackRate||0),capMult=sk?.stackCapMult||1;
    return b&&now<(b.cleaveUntil||0)?1+Math.min(v.maxBonus*capMult,(b.cleave||0)*v.damagePerClear*rate):1;
  },
  batch35Strike(player,sk,mod,e,ctx,now){
    if (mod.own.comboReverseParry&&ctx.skill&&ctx.skill.whirl&&now<(sk.b35revScaleUntil||0)) return V.comboReverseParry.powerScale;
    return 1;
  },
  // 서버가 직접 처리하는 주문(회복·점화·탈진)은 여기서 시전당 상한만 비운다.
  batch35Reset(sk,spellId){
    const keys=CAPS[spellId];
    if (!keys) return;
    const b=this.b35(sk);
    for (const k of keys) {b.cap[k]=0;b.hits[k]=0;}
    if (spellId==='heal') sk.b35healExt=0;
  },
  batch35Cast(ctx,spellId){
    const {player:p,id,sk,mod,now}=ctx,own=mod.own;
    if (ctx.source||ctx.copy) return;
    this.batch35Reset(sk,spellId);
    if (spellId==='ghost') {
      if (own.ghostPhantomClone) {
        this.b35Clone(id,p,mod,sk,ctx.pos||p,now);
        const end=()=>(sk.later=sk.later||[]).push({at:sk.ghostUntil,run:t=>{
          if (t<(sk.ghostUntil||0)-50) {end();return;}
          const q=this.playerInfo.get(id);
          if (q&&q.hp>0) this.b35Clone(id,q,modifiers(q.augments),sk,q,t);
        }});
        end();
      }
    } else if (own.ghostSlipstream&&now<(sk.ghostUntil||0)) {
      const v=V.ghostSlipstream,add=this.b35Cap(sk,'slip',v.extendMs,v.maxExtendMs);
      if (add>0) this.b35ExtendGhost(sk,add);
    }
  },
  b35Clone(id,p,mod,sk,at,now){
    const v=V.ghostPhantomClone,mine=this.zones.filter(z=>z.owner===id&&z.tag==='phantomClone'&&z.until>now).sort((a,b)=>a.born-b.born);
    while (mine.length>=v.maxClones) mine.shift().until=now;
    const every=500;
    zone(this,id,'ghost',{look:'phantomClone',tag:'phantomClone',x:at.x,y:at.y,r:(p.r||25)+(p.sw_r||40)+(p.sw_h||80)*.6,born:now,every,ticksLeft:Math.round(v.durationMs/every),until:now+v.durationMs,power:v.power,base:this.skillBase(p,mod,sk,now)});
  },
  // 받아치기가 막으면 역회전 베기를 하나 띄워 보낸다(클라이언트가 공짜로 시전).
  batch35ParryReverse(sk,now){
    sk.b35parryRevAt=now;
    sk.flags.b35parryRev=1;
  },
  batch35ParryCast(sk,mod,now){
    if (!mod.own.comboReverseParry||now-(sk.b35parryRevAt??-Infinity)>1500) return false;
    sk.b35parryRevAt=-Infinity;
    sk.b35revScaleUntil=now+2500;
    return true;
  },
  // 메인 검이 한 바퀴 돌 때마다.
  batch35Revolution(player,id,sk,mod,pose,rev,state,now){
    const own=mod.own;
    if (own.igniteFlameWave&&this.b35On(player,sk,state,'ignite',now)&&this.icd(sk,'b35flameWave',V.igniteFlameWave.icdMs,now)) {
      const v=V.igniteFlameWave,lx=sk.b35px??player.x,ly=sk.b35py??player.y,mx=player.x-lx,my=player.y-ly,m=Math.hypot(mx,my);
      const a=m>8?Math.atan2(my,mx):Math.atan2(-Math.cos(pose.sw_angle),-Math.sin(pose.sw_angle));
      zone(this,id,'ignite',{look:'dashFlame',tag:'igniteFlameWave',shape:'line',x:player.x,y:player.y,angle:a,len:v.len,w:v.width,born:now,until:now+360,power:v.power,base:this.skillBase(player,mod,sk,now),once:true,status:{burn:[IGNITE.burnPower,IGNITE.burnMs]}});
    }
    sk.b35px=player.x;sk.b35py=player.y;
    if (own.accelOverheat&&pose.skillState&&pose.skillState.fast&&rev%V.accelOverheat.turnsPerRing===0) {
      const v=V.accelOverheat;
      this.boom(id,'accel',player,v.ringRadius,v.ringPower,now,{look:'igniteBurst',tag:'overheatRing',fire:true,status:{burn:[v.burnPower,v.burnMs]}});
    }
  },
  // 점화 화상 중첩: 같은 적에게 다시 걸면 피해가 쌓이고, 다 쌓이면 느려진다.
  batch35IgniteStack(e,id,now){
    if (!(e.hp>0)||e.burnBy!==id) return;
    const p=this.playerInfo.get(id),mod=p&&modifiers(p.augments),st=this.attackState.get(id),sk=st&&this.sk(st);
    const v=V.igniteStackingBurn,had=e.b35stackBy===id&&e.b35stackUntil>now;
    const cap=mod?this.stackCap(v.maxStacks,mod):v.maxStacks,g=mod&&sk?Math.max(1,this.stackStep(sk,'igniteStackingBurn',1,mod)):1;
    const n=had?Math.min(cap,(e.b35stack||1)+g):Math.min(cap,g);
    if (!had) e.b35burnBase=e.burnDamage;
    e.b35stack=n;e.b35stackBy=id;e.b35stackUntil=e.burnUntil;
    e.burnDamage=Math.max(1,Math.round((e.b35burnBase||e.burnDamage)*n));
    if (n>=cap) this.applyStatus(e,{slow:[v.slow,v.slowMs]},now,id,0);
  },
  // 공격 요청마다: 회복 계열과 초과 회복.
  batch35Extras(ctx,state,heal,hotTicked){
    const {player:p,sk,mod,now,id}=ctx,own=mod.own,h=H(p);
    let extra=0;
    if (own.igniteCauterize&&this.b35On(p,sk,state,'ignite',now)&&this.enemies.some(e=>e.hp>0&&e.burnUntil>now)&&this.icd(sk,'b35cauter',1000,now)) extra+=Math.round(h*V.igniteCauterize.healPerSec*(mod.healScale||1));
    if (sk.b35frenzy>0) {
      const steal=sk.buffs.filter(b=>b.until>now).reduce((m,b)=>Math.max(m,b.steal||0),0);
      if (steal>0) extra+=Math.min(Math.round(sk.b35frenzy*steal*(mod.healScale||1)),Math.round(.1*h*(mod.healScale||1)));
      sk.b35frenzy=0;
    }
    const total=heal+extra,over=Math.max(0,total-Math.max(0,h-(p.hp||0)));
    if (own.healOverhealFury&&hotTicked&&over>0) {
      const v=V.healOverhealFury,cap=this.stackCap(v.maxStacks,mod),g=Math.max(1,this.stackStep(sk,'healOverhealFury',1,mod));
      const n=sk.b35furyUntil>now?Math.min(cap,(sk.b35fury||0)+g):Math.min(cap,g);
      sk.b35fury=n;sk.b35furyUntil=now+v.buffMs;
      sk.buffs=sk.buffs.filter(b=>b.tag!=='b35fury');
      sk.buffs.push({dmg:v.damagePerStack*n,steal:0,until:now+v.buffMs,tag:'b35fury'});
      this.b35Buff(sk,{spin:1+v.spinPerStack*n,ms:v.buffMs,tag:'healOverhealFury'});
    }
    const fuel=(own.bloodFuelOverfill||own.bloodFuelCrimsonWave)&&this.b35On(p,sk,state,'bloodFuel',now);
    if (fuel&&own.bloodFuelOverfill&&over>0) {
      const v=V.bloodFuelOverfill,cap=v.maxShield*h;
      if (!(sk.b35fillUntil>now)) sk.b35fill=0;
      const add=Math.min(over*v.share,cap-(sk.b35fill||0));
      if (add>=1) {sk.b35fill=(sk.b35fill||0)+add;sk.b35fillUntil=now+v.shieldMs;this.giveShield(ctx,Math.round(add),v.shieldMs,'bloodFuelOverfill');}
    }
    if (fuel&&own.bloodFuelCrimsonWave&&total>0) {
      const v=V.bloodFuelCrimsonWave;
      sk.b35crimson=(sk.b35crimson||0)+total;
      if (sk.b35crimson>=v.healStep*h&&this.icd(sk,'b35crimson',v.icdMs,now)) {
        sk.b35crimson-=v.healStep*h;
        this.boom(id,'bloodFuel',p,v.radius,v.power,now,{look:'ringBurst',tag:'crimsonWave'});
        for (const e of this.enemies) if (live(e,now)&&near(e,p)<=v.radius+(e.r||0)) e.b35vulnUntil=now+v.vulnMs;
      }
    }
    return extra;
  },
  // 회복이 한 번 차오를 때마다(지속 회복 틱).
  batch35HealTick(ctx){
    const {player:p,sk,mod,now,id}=ctx;
    if (!mod.own.healRadiantNova) return;
    const v=V.healRadiantNova;
    this.boom(id,'heal',p,v.radius,v.power,now,{look:'ringBurst',tag:'radiantNova'});
    for (const e of this.enemies) if (live(e,now)&&near(e,p)<=v.radius+(e.r||0)) e.b35weakUntil=now+v.debuffMs;
  },
  // 적 투사체가 플레이어에 닿을 때: true면 통과시킨다.
  batch35ShotPass(p,id,s,now){
    if (!(p.augments||[]).includes('ghostPhaseDodge')) return false;
    const state=this.attackState.get(id),sk=state&&state.sk;
    if (!sk||!(now<(sk.ghostUntil||0))) return false;
    const seen=s.b35pass||(s.b35pass=new Set());
    if (!seen.has(id)) {
      seen.add(id);
      const mod=modifiers(p.augments),v=V.ghostPhaseDodge;
      const cap=this.stackCap(Math.round(v.maxBonus/v.damagePerPass),mod),g=Math.max(1,this.stackStep(sk,'ghostPhaseDodge',1,mod));
      const n=Math.min(cap,(sk.b35dodgeUntil>now?sk.b35dodge||0:0)+g);
      sk.b35dodge=n;sk.b35dodgeUntil=now+v.buffMs;
      sk.buffs=sk.buffs.filter(b=>b.tag!=='b35dodge');
      sk.buffs.push({dmg:v.damagePerPass*n,steal:0,until:now+v.buffMs,tag:'b35dodge'});
    }
    return true;
  },
  // 십자참 끌어당기기: 검흔에 닿은 일반 적을 교차점으로, 시전마다 교차점 폭발 한 번.
  batch35CrossSnap(z,contacts,now){
    if (z.tag||z.copy||!z.crossCast) return;
    const v=V.crossGravitySnap,c=z.crossCast,cx=c.b35x??(z.x+Math.cos(z.angle)*z.len/2),cy=c.b35y??(z.y+Math.sin(z.angle)*z.len/2);
    c.b35x=cx;c.b35y=cy;
    for (const e of contacts) if (e.hp>0&&!big(e)&&!e.fixed&&!e.part) {
      const dx=cx-e.x,dy=cy-e.y,d=Math.hypot(dx,dy);
      if (d>4) {e.pushVx=(e.pushVx||0)+dx/d*v.pull;e.pushVy=(e.pushVy||0)+dy/d*v.pull;}
    }
    if (c.b35snap) return;
    c.b35snap=true;
    const owner=this.playerInfo.get(z.owner);
    if (!owner) return;
    const {sk}=this.b35Ctx(z.owner,owner);
    (sk.later=sk.later||[]).push({at:now+200,run:t=>this.boom(z.owner,'crossScar',{x:cx,y:cy},v.centerRadius,v.centerPower,t,{look:'crossBurst',tag:'crossGravitySnap'})});
  },
  // 인형이 부서질 때: 소용돌이 인형 충격파, 마트료시카 분열.
  batch35DecoyBreak(d,owner,mod,now,prevUntil){
    const own=mod.own,id=d.owner;
    if (d.flag||d.mirror||d.scarecrow) return;
    if (own.decoyVortexDoll) {
      const v=V.decoyVortexDoll;
      this.boom(id,'decoy',d,Math.round(v.radius*v.breakRadiusScale),v.breakPower,now,{look:'decoyFinalBlast',tag:'vortexBreak'});
    }
    if (own.decoyMatryoshka) {
      const v=V.decoyMatryoshka,{sk}=this.b35Ctx(id,owner);
      this.boom(id,'decoy',d,v.radius,v.breakPower,now,{look:'decoyFinalBlast',tag:'matryoshka'});
      this.b35Refund(sk,'decoy',this.b35Cap(sk,'matry',v.refundMs,v.maxRefundMs));
      const stage=d.b35stage||0,active=this.decoys.filter(x=>x.owner===id&&x.until>now&&x.hp>0&&!x.flag&&!x.mirror&&!x.scarecrow).length;
      const room=Math.min(v.splitCount,v.maxActive-active);
      if (stage>=v.maxStages||room<=0) return;
      const hp=Math.max(1,Math.round((d.hpmax||d.hp||1)*v.hpRatio)),size=(d.size||1)*.75;
      for (let i=0;i<room;i++) {
        const a=i*TAU/v.splitCount+(stage%2?Math.PI/2:0);
        this.decoys.push({id:`d-${++this.sequence}`,owner:id,x:d.x+Math.cos(a)*40,y:d.y+Math.sin(a)*40,r:d.r,hp,hpmax:hp,until:prevUntil>now?prevUntil:now+600000,b35stage:stage+1,size,bladeSpin:d.bladeSpin});
      }
    }
  },
  // 틱마다: 피의 구슬, 인형 검.
  batch35Tick(players,now){
    for (const p of players) {
      if (!(p.hp>0)) continue;
      const augs=p.augments||[];
      const orbs=augs.includes('bloodFuelVampOrb'),spin=augs.includes('decoyBladeSpin'),theft=augs.includes('exhaustPowerTheft'),garden=augs.includes('healSanctuaryTrail');
      if (!orbs&&!spin&&!theft&&!garden) continue;
      const id=String(p._id),mod=modifiers(augs),{state,sk}=this.b35Ctx(id,p);
      if (orbs) this.b35Orbs(p,id,mod,sk,state,now);
      if (spin) this.b35DollBlades(p,id,mod,sk,now);
      if (theft) this.b35Theft(sk,now);
      if (garden) this.b35Garden(p,id,mod,sk,now);
    }
  },
  // 힘의 강탈: 탈진에 걸린 적 수만큼 검 길이, 하나라도 있으면 회전 속도(클라이언트 버프로 보낸다).
  b35Theft(sk,now){
    if (!this.icd(sk,'b35theft',400,now)) return;
    const v=V.exhaustPowerTheft;let cnt=0;
    for (const e of this.enemies) if (e.hp>0&&e.exhaustUntil>now) cnt+=(e.tier==='boss'||e.tier==='elite')?v.bossCount:1;
    cnt=Math.min(v.maxCount,cnt);
    if (cnt>0) this.b35Buff(sk,{length:1+cnt*v.lenPerEnemy,spin:1+v.spin,ms:600,tag:'b35theft'});
  },
  // 치유의 화단: 장판 안에서 매초 회복, 장판 위 적은 받는 피해 증가.
  b35Garden(p,id,mod,sk,now){
    const v=V.healSanctuaryTrail;let inside=false;
    for (const z of this.zones) {
      if (z.tag!=='healGarden'||z.owner!==id||!(z.until>now)) continue;
      if (near(z,p)<=z.r) inside=true;
      for (const e of this.enemies) if (live(e,now)&&near(e,z)<=z.r+(e.r||0)) e.b35sancUntil=now+400;
    }
    if (inside&&this.icd(sk,'b35garden',1000,now)) sk.pendingHeal=(sk.pendingHeal||0)+Math.round(H(p)*v.healPerSec*(mod.healScale||1));
  },
  b35Orbs(p,id,mod,sk,state,now){
    const v=V.bloodFuelVampOrb;
    if (!this.b35On(p,sk,state,'bloodFuel',now)) {sk.b35orbs=null;return;}
    const o=sk.b35orbs||(sk.b35orbs={up:Array(v.count).fill(0),rehit:new Map()});
    const base=now*ORB_SPIN,dmg=Math.max(1,Math.round(this.skillBase(p,mod,sk,now)*v.power));
    o.angle=base%TAU;
    for (let i=0;i<v.count;i++) {
      if (now<o.up[i]) continue;
      const a=base+i*TAU/v.count,x=p.x+Math.cos(a)*v.orbitRadius,y=p.y+Math.sin(a)*v.orbitRadius;
      let blocked=false;
      for (const s of this.projectiles) if (s.owner==='enemy'&&s.until>now&&!s.unblockable&&Math.hypot(s.x-x,s.y-y)<=ORB_R+(s.r||8)) {this.clearShot(s,id,now);blocked=true;break;}
      if (blocked) {o.up[i]=now+v.respawnMs;continue;}
      for (const e of this.enemies) {
        if (!live(e,now)||Math.hypot(e.x-x,e.y-y)>ORB_R+(e.r||20)) continue;
        const key=`${e.id}`;
        if (now<(o.rehit.get(key)||0)) continue;
        o.rehit.set(key,now+v.rehitMs);
        this.damageEnemy(e,dmg,id,{flags:{aug:'bloodFuelVampOrb',fromX:x,fromY:y}},now);
      }
    }
    if (o.rehit.size>200) for (const [k,t] of o.rehit) if (t<now) o.rehit.delete(k);
  },
  b35OrbRow(owner,p,sk,now){
    const o=sk&&sk.b35orbs;
    if (!o||!(now<(sk.bloodFuelUntil||0)||(p.skillState&&p.skillState.bloodFuel))) return null;
    let up=0;
    o.up.forEach((t,i)=>{if (now>=t) up|=1<<i;});
    return {id:`vampOrb-${owner}`,owner,skill:'bloodFuel',look:'vampOrbs',kind:'circle',renderOnly:1,follow:1,x:p.x,y:p.y,r:V.bloodFuelVampOrb.orbitRadius,charges:up,angle:Math.round(o.angle*1000)/1000,armIn:0,left:250};
  },
  b35DollBlades(p,id,mod,sk,now){
    const v=V.decoyBladeSpin,len=(p.sw_h||80)*v.lengthScale,reach=24+len,dmg=Math.max(1,Math.round(this.skillBase(p,mod,sk,now)*v.power));
    for (const d of this.decoys) {
      if (d.owner!==id||!(d.until>now)||!(d.hp>0)||d.flag||d.mirror||d.scarecrow) continue;
      d.bladeSpin=v.blades;
      const hit=d.b35hit||(d.b35hit=new Map()),spinA=now*BLADE_SPIN;
      for (const e of this.enemies) {
        if (!live(e,now)) continue;
        const dist=near(e,d);
        if (dist>reach+(e.r||20)||dist<10) continue;
        const ea=Math.atan2(e.y-d.y,e.x-d.x);
        let close=false;
        for (let i=0;i<v.blades;i++) {
          const diff=Math.abs(Math.atan2(Math.sin(ea-spinA-i*TAU/v.blades),Math.cos(ea-spinA-i*TAU/v.blades)));
          if (diff<=.35+Math.atan2(e.r||20,Math.max(dist,1))) {close=true;break;}
        }
        if (!close||now<(hit.get(e.id)||0)) continue;
        hit.set(e.id,now+500);
        this.damageEnemy(e,dmg,id,{flags:{aug:'decoyBladeSpin',fromX:d.x,fromY:d.y}},now);
      }
    }
  },
};
const SERVER_KEYS=['b35scorchAt','b35stack','b35stackBy','b35stackUntil','b35burnBase','b35weakUntil','b35vulnUntil','b35sancUntil'];
function install(Arena,serverOnly){
  Object.assign(Arena.prototype,methods);
  for (const k of SERVER_KEYS) serverOnly.add(k);
}
module.exports={install};
