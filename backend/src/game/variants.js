// 변칙 개체: rare regular spawns that carry one twist each. 거대 개체 stays in
// EnemyArena.makeBig; rollVariant picks it or one of these. The client reads
// `variant` and draws the tint and particles itself.
const {worldLimit,AUGMENT_VALS,modifiers,stats}=require('../../../frontend/src/gameRules');
const {CONTRACT_FX,anyContract,addPlate}=require('./contracts');
const V=AUGMENT_VALS;
const bestiary=require('./bestiary');
const {clampArenaPoint}=require('../../../frontend/src/arenaGeometry');

// Giant field and weapon geometry uses the same scale in warnings and hits.
const GIANT={chance:.08,speed:.7,attackRate:.7,range:1.3};
function attackRange(enemy){return enemy.big?GIANT.range:1;}

const VARIANTS={
  // 질풍 keeps its own AI and attacks, and every dashEvery ms telegraphs a charge
  // at the player like 돌격수. It takes no collision damage (EnemyArena.damageEnemy).
  swift:  {chance:.02,hp:.6,xp:1.5,r:.7,speed:3.2,dashEvery:4000,dashRange:520,dashWarnMs:500,dashLength:340,dashMs:340,dashWidth:44,dashDamage:12},
  // haste 1: attack cooldown and recover pass twice as fast; windup .7: telegraphs take 70% of the time.
  frenzy: {chance:.02,hp:1.3,xp:1.8,speed:1.3,haste:1,windup:.7},
  fire:   {chance:.02,hp:1.4,xp:1.8,burnTick:4,burnEvery:500,burnMs:2000},
  // trailEvery: a small slowing frost patch is left on its path this often while it moves.
  frost:  {chance:.02,hp:1.4,xp:1.8,slowFactor:.65,slowMs:1500,trailEvery:220,trailR:30,trailMs:2600,trailSlow:.6},
  // puffEvery: while alive it also drops a small poison cloud (puffR) this often.
  // flaskMs: on death a poison flask arcs up and shatters; the cloud arms only then.
  toxic:  {chance:.02,hp:1.2,xp:1.8,cloudDelay:1200,flaskMs:1800,cloudGrowMs:650,cloudR:140,cloudMs:3000,tick:2,puffEvery:3500,puffDelay:500,puffR:60,puffMs:2500},
  // Splits into minChildren..maxChildren (random) small copies fanned out away from the player.
  split:  {chance:.02,hp:1.3,xp:1,minChildren:2,maxChildren:4,childR:.7,childHp:.35,childXp:.35,spread:26,escapeSpeed:360,invulnMs:450},
  shadow: {chance:.02,hp:1.2,xp:1.8,every:4000,hideMs:1200,hideSpeed:1.5},
  rift:   {chance:.02,hp:1.2,xp:1.8,every:3600,jitter:1000,warnMs:600,near:170,far:290,tearDelay:700,tearR:70,tearDamage:12,warpNear:300,warpFar:1000,warpCooldownMs:1000},
  shield: {chance:.02,hp:1.3,xp:1.8,taken:.7,arcDeg:90,turnDeg:90,alignDeg:15,alignBeatMs:200},
  gravity:{chance:.02,hp:1.35,xp:2.0,speed:.9,minThreat:15,every:4500,jitter:600,pullWarnMs:750,pullMs:600,pullR:170,pullForce:380,blastWarnMs:500,blastMs:180,blastR:95,blastDamage:14,deathWarnMs:900,deathMs:600,deathR:130,deathPullForce:320},
  aegis:  {chance:.02,hp:1.25,xp:2.0,minThreat:20,range:280,maxLinks:2,taken:.55,cooldownMs:5500,warnMs:650,lanceLength:340,lanceWidth:24,lanceMs:180,lanceDamage:15},
  // Rolled on its own, so effects that raise other variants' share never change it.
  // 황금: alternates its own attack (up to attackMs, until one attack ends) with fleeing for fleeMs.
  golden: {chance:.01,hp:.8,xp:5,lifeMs:8000,flee:2.2,minSpeed:300,attackMs:3000,fleeMs:2200,separate:true},
};
// Every variant (not 거대) gets this on top of its own hp multiplier.
const BASE_HP=1.5;
const KINDS=Object.keys(VARIANTS);
const POOL=KINDS.filter(k=>!VARIANTS[k].separate);
// Types that already die into something, or whose body is the attack, would
// fight the twist.
const NO_SPLIT=new Set(['splitter','mite','egg','banner','bomber','bannerFlag']);
const NO_GOLD=new Set(['bomber']);
const NO_SHIELD=new Set(['shellback','valveKnight']);
const NO_GRAVITY=new Set(['knotstump','magnet','bomber','splitter','mite']);
const NO_AEGIS=new Set(['knotstump','banner','mender','splitter','mite']);
const SERVER_KEYS=['secondVariantNextAt','variantNextAt','goldMode','goldModeUntil','goldAttacked','swiftWarnUntil','swiftDashUntil','swiftDashAngle','tearAt','tearX','tearY','tamedBurnUntil','tamedBurnAt','tamedBurnBy','tamedBurnDamage','goldShotAt','goldShotTarget','goldNextShotAt','gravStage','gravAt','gravBlastAt','gravX','gravY','aegisCdUntil','aegisFlashUntil','aegisRetaliate'];
const PLAIN_ATTACKERS=new Set(['spitter','charger']);
const TAMED_TIME_FIELDS=['until','nextAttackAt','variantNextAt','hiddenUntil','riftAt','riftDoneAt','blockFlashUntil'];

let TYPES,clampWorld;

function fleeGolden(mode,e,c,speed){
  const moving=Math.hypot(e.vx,e.vy);
  const heading=moving?Math.atan2(e.vy,e.vx):0;
  const away=c.dx||c.dy?Math.atan2(-c.ny,-c.nx):heading;
  const lookAhead=Math.min(120,speed*.32),edge=worldLimit(mode)-e.r;
  let bestAngle=away,bestScore=-Infinity;
  for(let turn=0;turn<12;turn++){
    const offset=Math.ceil(turn/2)*(turn%2?1:-1)*Math.PI/6,angle=away+offset;
    const x=e.x+Math.cos(angle)*lookAhead,y=e.y+Math.sin(angle)*lookAhead;
    if(Math.abs(x)>edge||Math.abs(y)>edge)continue;
    if(c.bossArena&&clampArenaPoint(c.bossArena,x,y,e.r,{from:e}).normals.length)continue;
    // Keep a small preference for the current heading when either side of a wall is open.
    const score=Math.cos(offset)+(moving ? .3*Math.cos(angle-heading) : 0);
    if(score>bestScore){bestAngle=angle;bestScore=score;}
  }
  e.vx=Math.cos(bestAngle)*speed;e.vy=Math.sin(bestAngle)*speed;
}

function fits(kind,e){
  if (kind==='frenzy') return !!(bestiary.AI[e.type]||PLAIN_ATTACKERS.has(e.type));
  if (kind==='split') return !NO_SPLIT.has(e.type);
  if (kind==='golden') return !NO_GOLD.has(e.type);
  if (kind==='shield') return !NO_SHIELD.has(e.type);
  if (kind==='gravity') return !TYPES[e.type]?.fixed&&!NO_GRAVITY.has(e.type);
  if (kind==='aegis') return !TYPES[e.type]?.fixed&&!NO_AEGIS.has(e.type);
  return true;
}

const methods={
  rollVariant(e,now=this.lastTime??0){
    if (!this.variantsAllowed()||!e||e.tier||e.part||e.parentId||TYPES[e.type].fixed) return e;
    const isEasy=this.difficulty==='easy';
    const chance=this.pveRules.variantChance;
    const goldenRoll=this.random();
    let goldenChance=VARIANTS.golden.chance;
    let allowedVariants=null;
    let dualContract=false;
    if (this.lastPlayers&&this.lastPlayers.length) {
      let maxBonus=0;
      for (const p of this.lastPlayers) {
        if (p&&p.hp>0&&p.meta&&p.meta.enabled) {
          if ((p.meta.goldenChanceBonus||0)>maxBonus) maxBonus=p.meta.goldenChanceBonus;
          if (!allowedVariants&&Array.isArray(p.meta.unlockedVariants)) allowedVariants=p.meta.unlockedVariants;
          if (!isEasy&&p.meta.activeContracts&&p.meta.activeContracts.indexOf('dualVariant')>=0) dualContract=true;
        }
      }
      goldenChance+=maxBonus;
    }
    if (allowedVariants&&allowedVariants.length===0) return e;
    const canGolden=!allowedVariants||allowedVariants.indexOf('golden')>=0;
    const dualSecondChance=CONTRACT_FX.dualVariant?.secondVariantChance??0.35;
    if (canGolden&&goldenRoll<goldenChance&&fits('golden',e)) {
      this.applyVariant(e,'golden',now);
      if (dualContract&&this.random()<dualSecondChance) {
        const threat=this.threatLevel??1;
        const secondary=POOL.filter(kind=>kind!=='swift'&&kind!=='aegis'&&threat>=(VARIANTS[kind].minThreat||0)&&fits(kind,e)&&(!allowedVariants||allowedVariants.includes(kind)));
        if (secondary.length) this.applyVariant(e,secondary[Math.floor(this.random()*secondary.length)],now,true);
      }
      if (!isEasy&&anyContract(this.lastPlayers,'steelArmor')) addPlate(e);
      return e;
    }
    if (chance!=null) {
      const effectiveChance=dualContract&&chance>0?Math.min(1,chance+(CONTRACT_FX.dualVariant?.bonusVariantChance||0)):chance;
      if (effectiveChance===0||this.random()>=effectiveChance) return e;
      const threat=this.threatLevel??1;
      const pool=POOL.filter(kind=>fits(kind,e)&&threat>=(VARIANTS[kind].minThreat||0)&&(!allowedVariants||allowedVariants.indexOf(kind)>=0));
      const weight=pool.reduce((total,kind)=>total+VARIANTS[kind].chance,(!allowedVariants||allowedVariants.indexOf('big')>=0)?GIANT.chance:0);
      if (!weight) return e;
      let roll=this.random()*weight;
      let picked=null;
      for (const kind of pool) {
        roll-=VARIANTS[kind].chance;
        if (roll<0) {picked=kind;break;}
      }
      const res=picked?this.applyVariant(e,picked,now):this.makeBig(e,1);
      if (dualContract&&(picked||res.big)&&this.random()<dualSecondChance) {
        const pool2=pool.filter(k=>k!==picked&&!(picked==='gravity'&&k==='rift')&&!(picked==='rift'&&k==='gravity')&&!(picked==='aegis'&&k==='shield')&&!(picked==='shield'&&k==='aegis'));
        if (pool2.length) {
          const second=pool2[Math.floor(this.random()*pool2.length)];
          this.applyVariant(res,second,now,true);
        }
      }
      // 계약 '강철 갑옷': 두 변칙을 반영한 최대 체력을 기준으로 갑옷을 계산한다.
      if (anyContract(this.lastPlayers,'steelArmor')&&(res.variant||res.big)) addPlate(res);
      return res;
    }
    if (this.makeBig(e).big) return e;
    let roll=this.random();
    for (const kind of POOL) {
      roll-=VARIANTS[kind].chance;
      if (roll<0) return fits(kind,e)?this.applyVariant(e,kind,now):e;
    }
    return e;
  },
  variantXp(base,total){
    return Math.round(base+(total-base)*(this.pveRules.variantBonusXp??1));
  },
  applyVariant(e,kind,now=this.lastTime??0,secondary=false){
    const v=VARIANTS[kind];
    if (!this.variantsAllowed()||!v||!e) return e;
    e[secondary?'secondVariant':'variant']=kind;
    e.hp=e.hpmax=Math.max(1,Math.round(e.hp*v.hp*(secondary?1:BASE_HP)));
    e.xp=this.variantXp(e.xp,e.xp*v.xp);
    if (v.r) e.r=Math.round(e.r*v.r*10)/10;
    if (v.speed) e.speedScale=(e.speedScale||1)*v.speed;
    if (kind==='shadow'||kind==='rift'||kind==='swift'||kind==='toxic'||kind==='frost'||kind==='gravity') e[secondary?'secondVariantNextAt':'variantNextAt']=now+(v.every||v.dashEvery||v.puffEvery||0)*.5+this.random()*(v.jitter||800);
    if (kind==='aegis') e.aegisLinkIds=[];
    if (kind==='golden') {e.variantUntil=now+v.lifeMs;e.goldMode='flee';e.goldModeUntil=now+v.fleeMs*.5;}
    if (kind==='shield') e.shieldAngle=Number.isFinite(e.facing)?e.facing:0;
    return e;
  },
  // Runs every tick before the enemy's own AI. Returns true when the variant
  // drives the movement this tick (golden flee).
  variantTick(e,c,kind=e.variant){
    const v=VARIANTS[kind],{now,dt}=c;
    const nextAt=kind===e.variant?'variantNextAt':'secondVariantNextAt';
    if (kind==='frenzy') {
      const bonus=dt*1000*v.haste;
      if (e.nextAttack>now) e.nextAttack=Math.max(now,e.nextAttack-bonus);
      if (e.nextShot>now) e.nextShot=Math.max(now,e.nextShot-bonus);
      if (e.nextSpecial>now) e.nextSpecial=Math.max(now,e.nextSpecial-bonus);
      if (e.phase==='recover'&&e.phaseUntil>now) e.phaseUntil=Math.max(now,e.phaseUntil-bonus);
      // Telegraph hazards are shortened when created (EnemyArena.addHazard), so the windup keeps pace.
      if ((e.phase==='windup'||e.phase==='aim')&&e.phaseUntil>now) e.phaseUntil=Math.max(now,e.phaseUntil-dt*1000*(1/v.windup-1));
      return false;
    }
    if (kind==='frost') {
      if (now>=e[nextAt]&&Math.hypot(e.vx||0,e.vy||0)>20) {
        this.addHazard(e,{kind:'circle',x:Math.round(e.x),y:Math.round(e.y),r:v.trailR,armAt:now,until:now+v.trailMs,damage:0,effect:'slow',force:v.trailSlow,frost:true,trail:true,variantOrigin:'frost'});
        e[nextAt]=now+v.trailEvery;
      }
      return false;
    }
    if (kind==='toxic') {
      if (now>=e[nextAt]) {
        this.addHazard(e,{kind:'circle',x:Math.round(e.x),y:Math.round(e.y),r:v.puffR,armAt:now+v.puffDelay,until:now+v.puffDelay+v.puffMs,
          damage:this.toxicDamage(e.power),tick:true,tickMs:250,poison:true,variantOrigin:'toxic'});
        e[nextAt]=now+v.puffEvery;
      }
      return false;
    }
    if (kind==='swift') {
      if (e.swiftDashUntil>now) {
        const speed=v.dashLength/v.dashMs*1000;
        e.vx=Math.cos(e.swiftDashAngle)*speed;e.vy=Math.sin(e.swiftDashAngle)*speed;e.facing=e.swiftDashAngle;
        return true;
      }
      if (e.swiftWarnUntil>now) {e.vx=0;e.vy=0;e.facing=e.swiftDashAngle;return true;}
      if (e.swiftWarnUntil) {
        e.swiftWarnUntil=0;e.swiftDashUntil=now+v.dashMs;e[nextAt]=now+v.dashMs+v.dashEvery;
        return true;
      }
      if (now>=e[nextAt]&&e.phase==='hunt'&&c.dist<v.dashRange) {
        const angle=Math.atan2(c.ny,c.nx);
        e.swiftDashAngle=angle;e.swiftWarnUntil=now+v.dashWarnMs;e.facing=angle;e.vx=0;e.vy=0;
        this.addHazard(e,{kind:'line',arrow:true,x:e.x,y:e.y,angle,length:v.dashLength+e.r,width:v.dashWidth,
          armAt:now+v.dashWarnMs,until:now+v.dashWarnMs+v.dashMs,damage:Math.round(v.dashDamage*(e.power||1))});
        return true;
      }
      return false;
    }
    // 방패: the enemy moves and attacks as usual; only its head (body sprite and
    // shield) turns toward where it would face at turnDeg per second.
    if (kind==='shield') {
      const moving=Math.hypot(e.vx||0,e.vy||0)>1;
      // e.angle is a decorative spin every enemy advances each tick, so it is never a target.
      const toPlayer=Number.isFinite(c.nx)&&(c.nx||c.ny)?Math.atan2(c.ny,c.nx):e.shieldAngle??0;
      // A hunting enemy looks at the player. During an attack (windup, dash,
      // recover...) the head follows its movement or locked aim, else stays put.
      const hunting=!e.phase||e.phase==='hunt';
      const aim=(e.aimX||e.aimY)?Math.atan2(e.aimY,e.aimX):null;
      const want=hunting?toPlayer
        :moving?Math.atan2(e.vy,e.vx)
        :aim!=null?aim
        :Number.isFinite(e.facing)?e.facing:e.shieldAngle??toPlayer;
      const cur=e.shieldAngle??want,delta=Math.atan2(Math.sin(want-cur),Math.cos(want-cur)),limit=v.turnDeg*Math.PI/180*dt;
      e.shieldAngle=cur+Math.max(-limit,Math.min(limit,delta));
      // It attacks only once its head faces the player: until then attack
      // timers wait and bestiary.reacted() refuses to start a windup.
      const offPlayer=Math.abs(Math.atan2(Math.sin(toPlayer-e.shieldAngle),Math.cos(toPlayer-e.shieldAngle)));
      e.headAligned=offPlayer<=v.alignDeg*Math.PI/180;
      if (hunting&&!e.headAligned) {
        const hold=now+dt*1000;
        if (e.nextAttack>0) e.nextAttack=Math.max(e.nextAttack,hold);
        if (e.nextShot>0) e.nextShot=Math.max(e.nextShot,hold);
      }
      // A charger rams where its head points: its windup holds until the head
      // has turned onto the locked charge line, then leaves a short beat.
      if (e.type==='charger'&&e.phase==='windup'&&aim!=null) {
        const off=Math.abs(Math.atan2(Math.sin(aim-e.shieldAngle),Math.cos(aim-e.shieldAngle)));
        if (off>v.alignDeg*Math.PI/180) e.phaseUntil=Math.max(e.phaseUntil||0,now+v.alignBeatMs);
      }
      return false;
    }
    if (kind==='shadow') {
      if (!(e.hiddenUntil>now)&&now>=e[nextAt]) {
        e.hiddenUntil=now+v.hideMs;e.invulnUntil=Math.max(e.invulnUntil||0,e.hiddenUntil);
        e[nextAt]=now+v.hideMs+v.every;
      }
      return false;
    }
    if (kind==='rift') {
      if (e.tearAt&&now>=e.tearAt) {
        this.addHazard(e,{kind:'circle',x:e.tearX,y:e.tearY,r:v.tearR,armAt:now+v.tearDelay,until:now+v.tearDelay+150,
          damage:Math.round(v.tearDamage*(e.power||1)),style:'rift'});
        e.tearAt=0;
      }
      if (e.riftTo&&now>=e.riftAt) {
        e.tearX=e.x;e.tearY=e.y;e.tearAt=now;
        e.riftFromX=Math.round(e.x);e.riftFromY=Math.round(e.y);e.riftDoneAt=now;
        e.x=e.riftTo.x;e.y=e.riftTo.y;e.vx=0;e.vy=0;e.pushVx=0;e.pushVy=0;e.warp=(e.warp||0)+1;
        e.riftTo=null;e.riftAt=0;
        // A dash started during the warning would pull the body back to its old landing point.
        this.cancelDash(e,now);
        e[nextAt]=now+v.every+this.random()*v.jitter;
      } else if (!e.riftTo&&now>=e[nextAt]&&e.phase==='hunt') {
        const a=this.random()*Math.PI*2,d=v.near+this.random()*(v.far-v.near);
        e.riftTo={x:Math.round(clampWorld(c.p.x+Math.cos(a)*d,this.mode,e.r)),y:Math.round(clampWorld(c.p.y+Math.sin(a)*d,this.mode,e.r))};
        e.riftFromX=Math.round(e.x);e.riftFromY=Math.round(e.y);
        e.riftAt=now+v.warnMs;e.riftWarnMs=v.warnMs;
      }
      return false;
    }
    if (kind==='golden') {
      if (e.goldMode==='attack') {
        if (e.phase!=='hunt') e.goldAttacked=true;
        if (!(e.goldAttacked&&e.phase==='hunt')&&now<e.goldModeUntil) return false;
        e.goldMode='flee';e.goldModeUntil=now+v.fleeMs;
      } else if (now>=e.goldModeUntil&&e.phase==='hunt') {
        e.goldMode='attack';e.goldAttacked=false;e.goldModeUntil=now+v.attackMs;
        return false;
      }
      const speed=Math.max(TYPES[e.type].speed*(e.speedScale||1)*v.flee,v.minSpeed)*(c.slow||1);
      fleeGolden(this.mode,e,c,speed);
      return true;
    }
    if (kind==='gravity') {
      const hasFrenzy=e.variant==='frenzy'||e.secondVariant==='frenzy';
      if (e.gravStage==='pull') {
        if (now>=e.gravBlastAt) {
          this.addHazard(e,{kind:'circle',x:e.gravX,y:e.gravY,r:v.blastR,armAt:now+v.blastWarnMs,until:now+v.blastWarnMs+v.blastMs,
            damage:Math.round(v.blastDamage*(e.power||1)),blast:true,style:'gravity'});
          e.gravStage=null;
          const every=hasFrenzy?Math.round(v.every*VARIANTS.frenzy.windup):v.every;
          e[nextAt]=now+v.blastWarnMs+every+this.random()*v.jitter;
        }
        return false;
      }
      if (now>=e[nextAt]&&e.phase==='hunt') {
        e.gravStage='pull';
        e.gravX=Math.round(e.x);e.gravY=Math.round(e.y);
        const warnCut=hasFrenzy?Math.round(v.pullWarnMs*VARIANTS.frenzy.windup):v.pullWarnMs;
        e.gravAt=now+warnCut;
        e.gravBlastAt=e.gravAt+v.pullMs;
        this.addHazard(e,{kind:'circle',x:e.gravX,y:e.gravY,r:v.pullR,armAt:now+v.pullWarnMs,until:now+v.pullWarnMs+v.pullMs,
          damage:0,effect:'pull',force:v.pullForce,style:'gravity'});
      }
      return false;
    }
    if (kind==='aegis') {
      const range=v.range*attackRange(e),hasFrenzy=e.variant==='frenzy'||e.secondVariant==='frenzy';
      const prevIds=e.aegisLinkIds||[];
      let linkedDied=false;
      for (const pid of prevIds) {
        const prev=this.byId(pid);
        if (!prev||prev.hp<=0) {linkedDied=true;break;}
      }
      const candidates=[];
      for (const o of this.enemies) {
        if (o===e||o.hp<=0||o.part||o.tier||o.spawnUntil>now||TYPES[o.type]?.fixed) continue;
        const d=Math.hypot(o.x-e.x,o.y-e.y);
        if (d<=range) candidates.push({id:o.id,d});
      }
      candidates.sort((a,b)=>a.d-b.d);
      e.aegisLinkIds=candidates.slice(0,v.maxLinks).map(x=>x.id);
      if ((linkedDied||e.aegisRetaliate)&&now>=(e.aegisCdUntil||0)&&c.p) {
        e.aegisRetaliate=false;
        e.aegisCdUntil=now+(hasFrenzy?v.cooldownMs*.5:v.cooldownMs);
        e.aegisFlashUntil=now+280;
        const angle=Math.atan2(c.p.y-e.y,c.p.x-e.x);
        this.addHazard(e,{kind:'line',x:e.x,y:e.y,angle,length:v.lanceLength,width:v.lanceWidth,
          armAt:now+v.warnMs,until:now+v.warnMs+v.lanceMs,damage:Math.round(v.lanceDamage*(e.power||1)),style:'aegis'});
      } else {
        e.aegisRetaliate=false;
      }
      return false;
    }
    return false;
  },
  variantDamage(e,amount,info,now){
    if ((e.variant!=='shield'&&e.secondVariant!=='shield')||!(amount>0)) return amount;
    const v=VARIANTS.shield;
    if (!(e.guardBrokenUntil>now)&&this.shieldFacesHit(e,info,e.shieldAngle??0,v.arcDeg/2*Math.PI/180)) {
      this.batch21Guard(e,this.hitBy,now);
      return this.blockWithShield(e,info,now);
    }
    return Math.max(1,Math.round(amount*v.taken));
  },
  variantSpeed(e,now){
    return (e.variant==='shadow'||e.secondVariant==='shadow')&&e.hiddenUntil>now?VARIANTS.shadow.hideSpeed:1;
  },
  toxicDamage(power){
    return Math.max(1,Math.round(VARIANTS.toxic.tick*(power||1)));
  },
  // Shots and hazards carry these values even after their owner is gone.
  variantHit(player,variant,sourceType,power,now){
    const v=VARIANTS[variant],id=String(player._id),type=sourceType.split(':')[0];
    if (variant==='rift') this.riftWarpPlayer(player,id,now);
    else if (variant==='fire') this.applyDot(id,`${type}:burn`,Math.max(1,Math.round(v.burnTick*(power||1))),v.burnEvery,v.burnMs,now);
    else if (variant==='toxic') this.applyPoison(id,type,this.toxicDamage(power),now,player);
    else if (variant==='frost') this.applySlow(player,v.slowFactor,v.slowMs,now);
  },
  variantKilled(e,now,kind=e.variant){
    const v=VARIANTS[kind];
    if (kind==='toxic') {
      this.addHazard(e,{kind:'circle',x:e.x,y:e.y,r:v.cloudR,growMs:v.cloudGrowMs,armAt:now+v.flaskMs,until:now+v.flaskMs+v.cloudMs,
        damage:this.toxicDamage(e.power),tick:true,tickMs:250,poison:true,flask:true,variantOrigin:'toxic'});
    } else if (kind==='gravity') {
      // Collapse well on death: pulls players inward with no damage.
      this.addHazard(e,{kind:'circle',x:Math.round(e.x),y:Math.round(e.y),r:v.deathR,armAt:now+v.deathWarnMs,until:now+v.deathWarnMs+v.deathMs,
        damage:0,effect:'pull',force:v.deathPullForce,style:'gravity',survivesOwner:true});
    } else if (kind==='split'&&!e.splitChild) {
      const who=(this.lastPlayers||[])[0]||null;
      let awayA=who?Math.atan2(e.y-who.y,e.x-who.x):(e.angle||0);
      if (!who) {
        const nearest=(this.lastPlayers||[]).reduce((best,p)=>!best||Math.hypot(p.x-e.x,p.y-e.y)<Math.hypot(best.x-e.x,best.y-e.y)?p:best,null);
        if (nearest) awayA=Math.atan2(e.y-nearest.y,e.x-nearest.x);
      }
      const count=v.minChildren+Math.floor(this.random()*(v.maxChildren-v.minChildren+1));
      for (let i=0;i<count;i++) {
        const a=awayA+(i-(count-1)/2)*.6;
        const at={x:clampWorld(e.x+Math.cos(a)*v.spread,this.mode,e.r),y:clampWorld(e.y+Math.sin(a)*v.spread,this.mode,e.r)};
        const child=this.spawn(who,e.type,now,at,e.level);
        child.r=Math.round(TYPES[e.type].r*v.childR*10)/10;
        child.hp=child.hpmax=Math.max(1,Math.round(e.hpmax*v.childHp));
        child.xp=this.variantXp(0,e.xp*v.childXp);
        child.power=e.power;child.contact=e.contact;
        child.splitChild=1;
        child.invulnUntil=now+v.invulnMs;child.pushVx=Math.cos(a)*v.escapeSpeed;child.pushVy=Math.sin(a)*v.escapeSpeed;
      }
    }
  },
  tameVariant(e,owner,now){
    const v=V.anomalyTamer,type=TYPES[e.type];
    if (!(e.variant||e.big)||e.tier||e.part||e.parentId||type.fixed||v.max<1) return;
    const ownerId=String(owner._id),variant=VARIANTS[e.variant];
    this.tamedVariants=this.tamedVariants.filter(a=>a.hp>0&&a.until>now);
    const owned=this.tamedVariants.filter(a=>a.owner===ownerId);
    const replace=new Set(owned.slice(0,Math.max(0,owned.length-Math.floor(v.max)+1)));
    this.tamedVariants=this.tamedVariants.filter(a=>!replace.has(a));
    const hpmax=Math.max(1,Math.round(e.hpmax*v.hpScale)),id=`tamed-${++this.sequence}`;
    this.tamedVariants.push({id,_id:`decoy-${id}`,decoy:true,tamed:true,owner:ownerId,type:e.type,variant:e.variant,big:e.big,
      x:e.x,y:e.y,r:e.r,hp:hpmax,hpmax,vx:0,vy:0,angle:e.angle||0,phase:'hunt',until:now+v.durationMs,
      speedScale:variant?.speed||1,power:e.power||1,nextAttackAt:now+v.attackEvery,
      shieldAngle:e.shieldAngle,hitAt:new Map(),
      variantNextAt:variant?.every?now+variant.every*.5+this.random()*(variant.jitter||800):undefined});
  },
  originRecruit(e,owner,now){
    const v=V.originRecruit,ownerId=String(owner._id);
    this.tamedVariants=this.tamedVariants.filter(a=>a.hp>0&&a.until>now);
    const owned=this.tamedVariants.filter(a=>a.owner===ownerId&&a.originRecruit);
    if(owned.length>=v.max)return;
    const hpmax=Math.max(1,Math.round(e.hpmax*v.hpScale));
    this.tamedVariants.push({id:`tamed-${++this.sequence}`,_id:`decoy-tamed-${this.sequence}`,decoy:true,tamed:true,originRecruit:true,owner:ownerId,type:e.type,
      x:e.x,y:e.y,r:e.r,hp:hpmax,hpmax,vx:0,vy:0,angle:e.angle||0,phase:'hunt',until:now+v.durationMs,
      speedScale:1,power:1,nextAttackAt:now+(V.anomalyTamer?.attackEvery||1000),hitAt:new Map()});
  },
  damageTamedVariant(ally,amount,now,source={}){
    if (ally.hp<=0||ally.until<=now||!(amount>0)||ally.hiddenUntil>now) return;
    if (source.timeMs>0) {
      if (now<(ally.hitAt.get(source.id)||0)) return;
      ally.hitAt.set(source.id,now+source.timeMs);
    }
    if (ally.variant==='shield') {
      const shield=VARIANTS.shield;
      let {nx,ny}=source;
      if (!Number.isFinite(nx)||!Number.isFinite(ny)) {
        const dx=ally.x-source.x,dy=ally.y-source.y,dist=Math.hypot(dx,dy);
        if (dist>0) {nx=dx/dist;ny=dy/dist;}
      }
      const dot=-(Math.cos(ally.shieldAngle)*nx+Math.sin(ally.shieldAngle)*ny);
      if (dot>Math.cos(shield.arcDeg/2*Math.PI/180)) {
        ally.blockFlashUntil=now+260;
        return;
      }
      amount=Math.max(1,Math.round(amount*shield.taken));
    }
    ally.hp=Math.max(0,ally.hp-amount);
    if (ally.hp>0) return;
    this.tamedVariants=this.tamedVariants.filter(a=>a!==ally);
    if (ally.variant==='toxic') this.tamedCloud(ally,now);
    if (ally.variant==='split') this.splitTamedVariant(ally,now);
  },
  tamedVariantTargets(now){
    return this.tamedVariants.filter(a=>a.hp>0&&a.until>now&&!(a.hiddenUntil>now));
  },
  tamedVariantRows(now=this.lastTime??0){
    return this.tamedVariants.filter(a=>a.hp>0&&a.until>now).map(a=>{
      const row={id:a.id,type:a.type,variant:a.variant,big:a.big,x:Math.round(a.x),y:Math.round(a.y),r:a.r,hp:a.hp,hpmax:a.hpmax,
        vx:Math.round(a.vx),vy:Math.round(a.vy),angle:a.angle,phase:a.phase,tamed:true,left:Math.ceil(a.until-now),owner:a.owner};
      if (a.hiddenUntil>now) row.hiddenLeft=a.hiddenUntil-now;
      if (a.variant==='golden') row.goldLeft=row.left;
      if (a.variant==='shield') {row.shieldAngle=a.shieldAngle;row.blockFlash=a.blockFlashUntil>now;}
      if (a.riftTo) {row.riftTo=a.riftTo;row.riftLeft=a.riftAt-now;row.riftWarnMs=VARIANTS.rift.warnMs;}
      if (a.riftDoneAt&&now-a.riftDoneAt<450) {
        row.riftFromX=a.riftFromX;row.riftFromY=a.riftFromY;row.riftAge=now-a.riftDoneAt;
      }
      return row;
    });
  },
  pauseTamedVariants(ms){
    for (const a of this.tamedVariants) {
      for (const key of TAMED_TIME_FIELDS) if (a[key]>0) a[key]+=ms;
      for (const [id,until] of a.hitAt) a.hitAt.set(id,until+ms);
      a.vx=a.vy=0;
    }
    for (const z of this.tamedDamageQueue) {z.at+=ms;z.until+=ms;}
    for (const e of this.enemies) if (e.tamedBurnUntil) {e.tamedBurnUntil+=ms;e.tamedBurnAt+=ms;}
    for (const z of this.renderZones) if (z.skill==='anomalyTamer') {z.born+=ms;z.armAt+=ms;z.until+=ms;}
  },
  clearTamedVariants(){
    this.tamedVariants=[];this.tamedDamageQueue=[];
    this.renderZones=this.renderZones.filter(z=>z.skill!=='anomalyTamer');
  },
  stepTamedVariants(players,now,dt){
    if (!this.tamedVariants.length&&!this.tamedDamageQueue.length&&!this.enemies.some(e=>e.tamedBurnUntil>now)) return;
    const v=V.anomalyTamer,alive=new Map(players.map(p=>[String(p._id),p]));
    this.tamedVariants=this.tamedVariants.filter(a=>a.until>now&&a.hp>0&&alive.has(a.owner));
    this.tamedDamageQueue=this.tamedDamageQueue.filter(zone=>{
      if (!alive.has(zone.owner)||now>=zone.until) return false;
      if (now<zone.at) return true;
      for (const enemy of this.enemies) {
        if (enemy.hp>0&&!enemy.part&&Math.hypot(enemy.x-zone.x,enemy.y-zone.y)<zone.radius+enemy.r) {
          this.damageEnemy(enemy,zone.amount,zone.owner,{flags:{aug:'anomalyTamer',poison:zone.poison,fromX:zone.x,fromY:zone.y}},now);
        }
      }
      zone.at+=zone.every;
      return zone.at<zone.until;
    });
    for (const enemy of this.enemies) {
      if (enemy.hp>0&&enemy.tamedBurnUntil>now&&now>=enemy.tamedBurnAt&&alive.has(enemy.tamedBurnBy)) {
        enemy.tamedBurnAt+=VARIANTS.fire.burnEvery;
        this.damageEnemy(enemy,enemy.tamedBurnDamage,enemy.tamedBurnBy,{flags:{aug:'anomalyTamer',burn:true}},now);
      }
    }
    const hostiles=this.enemies.filter(e=>e.hp>0&&!e.part);
    for (const ally of this.tamedVariants) {
      const owner=alive.get(ally.owner),kind=ally.variant,twist=VARIANTS[kind];
      const mod=modifiers(owner.augments),sk=this.attackState.get(ally.owner)?.sk;
      const bodySize=this.summonSizeMult(mod,sk,now);
      ally.baseR=ally.baseR??ally.r;
      ally.r=ally.baseR*bodySize;
      for (const [id,until] of ally.hitAt) if (until<=now) ally.hitAt.delete(id);
      let target=null,nearest=Infinity;
      for (const enemy of hostiles) {
        if (enemy.hp<=0||enemy.hiddenUntil>now) continue;
        const gap=Math.hypot(enemy.x-ally.x,enemy.y-ally.y)-enemy.r;
        if (gap<nearest) {nearest=gap;target=enemy;}
      }
      const following=!target||Math.hypot(owner.x-ally.x,owner.y-ally.y)>v.followRange;
      const goal=following?owner:target;
      const dx=goal.x-ally.x,dy=goal.y-ally.y,dist=Math.hypot(dx,dy);
      const stopAt=following?ally.r*2:ally.r+target.r;
      if (kind==='shield') this.variantTick(ally,{dt,now,nx:dx/(dist||1),ny:dy/(dist||1),slow:1});
      if (kind==='shadow') this.variantTick(ally,{dt,now});
      if (kind==='rift'&&this.stepTamedRift(ally,!following&&target,now)) continue;
      let speed=TYPES[ally.type].speed*ally.speedScale*(kind?this.variantSpeed(ally,now):1)*this.summonSpeedMult(mod,sk,now);
      if (kind==='golden') speed*=twist.flee;
      if (following) speed=Math.max(speed,Math.hypot(owner.vx||0,owner.vy||0));
      const move=Math.max(0,Math.min(speed*dt,dist-stopAt)),fraction=move/(dist||1);
      ally.x=clampWorld(ally.x+dx*fraction,this.mode,ally.r);ally.y=clampWorld(ally.y+dy*fraction,this.mode,ally.r);
      ally.vx=dt>0?dx*fraction/dt:0;ally.vy=dt>0?dy*fraction/dt:0;
      ally.angle=ally.type==='spinner'?ally.angle+dt*2.7:Math.atan2(dy,dx);
      if (!target||following||ally.hiddenUntil>now) continue;
      const touch=Math.hypot(target.x-ally.x,target.y-ally.y);
      if (touch<=stopAt+1&&now>=ally.nextAttackAt) {
        const base=stats(owner.lv||1,owner.augments,owner.difficulty,owner.mode==='pvp').damage*mod.damageScale;
        const amount=base*(ally.originRecruit?1:v.attackPower)*ally.power*this.summonDamageMult(mod,sk,now,target,ally.owner);
        const landed=this.damageEnemy(target,Math.max(1,Math.round(amount)),ally.owner,
          {nx:dx/(dist||1),ny:dy/(dist||1),flags:{aug:ally.originRecruit?'originRecruit':'anomalyTamer',fromX:ally.x,fromY:ally.y}},now);
        if (landed>0&&target.hp>0) {
          if (kind==='fire') this.tamedBurn(ally,target,now);
          if (kind==='frost') this.applyStatus(target,{slow:[twist.slowFactor,twist.slowMs]},now,ally.owner,0);
        }
        ally.nextAttackAt=now+v.attackEvery/(kind==='frenzy'?1+twist.haste:1);
      }
      if (target.hp>0&&target.contact>0&&target.type!=='spinner'&&target.type!=='swordsaint'&&touch<=stopAt+1) {
        this.damageTamedVariant(ally,this.outgoing(target,target.contact,now),now,{id:target.id,timeMs:v.attackEvery,x:target.x,y:target.y});
      }
    }
  },
  stepTamedRift(ally,target,now){
    const rift=VARIANTS.rift;
    if (ally.riftTo&&now>=ally.riftAt) {
      const {x,y}=ally;
      ally.riftFromX=x;ally.riftFromY=y;ally.riftDoneAt=now;
      ally.x=ally.riftTo.x;ally.y=ally.riftTo.y;ally.vx=ally.vy=0;ally.riftTo=null;
      ally.variantNextAt=now+rift.every+this.random()*rift.jitter;
      this.queueTamedZone(ally,'tamedRift',x,y,rift.tearR,now,rift.tearDelay,150,150,rift.tearDamage);
      return true;
    }
    if (!ally.riftTo&&target&&now>=ally.variantNextAt) {
      const angle=this.random()*Math.PI*2,dist=rift.near+this.random()*(rift.far-rift.near);
      ally.riftTo={x:clampWorld(target.x+Math.cos(angle)*dist,this.mode,ally.r),y:clampWorld(target.y+Math.sin(angle)*dist,this.mode,ally.r)};
      ally.riftAt=now+rift.warnMs;
    }
    return false;
  },
  tamedBurn(ally,e,now){
    const fire=VARIANTS.fire,damage=Math.max(1,Math.round(fire.burnTick*ally.power));
    if (!(e.tamedBurnUntil>now)) e.tamedBurnAt=now+fire.burnEvery;
    else if (e.tamedBurnDamage>damage) return;
    e.tamedBurnUntil=now+fire.burnMs;
    e.tamedBurnBy=ally.owner;e.tamedBurnDamage=damage;
  },
  tamedCloud(ally,now){
    const toxic=VARIANTS.toxic;
    this.queueTamedZone(ally,'tamedPoison',ally.x,ally.y,toxic.cloudR,now,toxic.cloudDelay,toxic.cloudMs,250,toxic.tick);
  },
  queueTamedZone(ally,tag,x,y,r,now,delay,duration,every,power){
    const armAt=now+delay,until=armAt+duration;
    this.addRenderZone('anomalyTamer',tag,{x,y},now,delay+duration,{owner:ally.owner,look:tag,r,armAt});
    this.tamedDamageQueue.push({owner:ally.owner,at:armAt,until,every,x,y,radius:r,amount:Math.max(1,Math.round(power*ally.power)),poison:tag==='tamedPoison'});
  },
  splitTamedVariant(ally,now){
    const split=VARIANTS.split,v=V.anomalyTamer;
    let slots=Math.floor(v.max)-this.tamedVariants.filter(a=>a.owner===ally.owner&&a.until>now).length;
    for (const side of [-1,1]) {
      if (slots<=0) break;
      const id=`tamed-${++this.sequence}`,hpmax=Math.max(1,Math.round(ally.hpmax*split.childHp));
      const angle=ally.angle+side*Math.PI/2,r=(ally.baseR??ally.r)*split.childR;
      const x=clampWorld(ally.x+Math.cos(angle)*split.spread,this.mode,r),y=clampWorld(ally.y+Math.sin(angle)*split.spread,this.mode,r);
      this.tamedVariants.push({...ally,id,_id:`decoy-${id}`,variant:undefined,x,y,r,baseR:r,hp:hpmax,hpmax,nextAttackAt:now+v.attackEvery,hitAt:new Map()});
      slots--;
    }
  },
  // Any hit from a 균열 개체 (body, shot, hazard or its tear) throws the player
  // somewhere random; ticking hazards can do so at most once per warpCooldownMs.
  riftWarpPlayer(p,id,now){
    const warped=this.riftWarpedAt||(this.riftWarpedAt=new Map());
    if (now<(warped.get(id)??-Infinity)+VARIANTS.rift.warpCooldownMs) return;
    warped.set(id,now);
    const v=VARIANTS.rift,r=p.r||25,a=this.random()*Math.PI*2,d=v.warpNear+this.random()*(v.warpFar-v.warpNear);
    const x=clampWorld(p.x+Math.cos(a)*d,this.mode,r),y=clampWorld(p.y+Math.sin(a)*d,this.mode,r);
    this.playerCorrections.push({id,dx:x-p.x,dy:y-p.y,dvx:0,dvy:0});
  },
};

function install(Arena,serverOnly,deps){
  ({TYPES,clampWorld}=deps);
  Object.assign(Arena.prototype,methods);
  for (const k of SERVER_KEYS) serverOnly.add(k);
}
module.exports={install,VARIANTS,KINDS,POOL,BASE_HP,GIANT,attackRange};
