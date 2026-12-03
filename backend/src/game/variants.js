// 변칙 개체: rare regular spawns that carry one twist each. 거대 개체 stays in
// EnemyArena.makeBig; rollVariant picks it or one of these. The client reads
// `variant` and draws the tint and particles itself.
const {worldLimit}=require('../../../frontend/src/gameRules');
const bestiary=require('./bestiary');

const VARIANTS={
  swift:  {chance:.02,hp:.6,xp:1.5,r:.7,speed:1.6},
  frenzy: {chance:.02,hp:1.3,xp:1.8,haste:.6},
  fire:   {chance:.02,hp:1.4,xp:1.8,burnTick:4,burnEvery:500,burnMs:2000},
  frost:  {chance:.02,hp:1.4,xp:1.8,slowFactor:.65,slowMs:1500},
  toxic:  {chance:.02,hp:1.2,xp:1.8,cloudDelay:1200,cloudR:140,cloudMs:3000,tick:2},
  split:  {chance:.02,hp:1.3,xp:1,childR:.7,childHp:.35,childXp:.35,spread:26},
  shadow: {chance:.02,hp:1.2,xp:1.8,every:4000,hideMs:1200,hideSpeed:1.5},
  rift:   {chance:.02,hp:1.2,xp:1.8,every:3600,jitter:1000,warnMs:600,near:170,far:290,tearDelay:700,tearR:70,tearDamage:12},
  shield: {chance:.02,hp:1.3,xp:1.8,taken:.7,arcDeg:90,turnDeg:40},
  // Rolled on its own, so effects that raise other variants' share never change it.
  golden: {chance:.01,hp:.8,xp:5,lifeMs:8000,flee:1.15,separate:true},
};
const KINDS=Object.keys(VARIANTS);
const POOL=KINDS.filter(k=>!VARIANTS[k].separate);
// Types that already die into something, or whose body is the attack, would
// fight the twist.
const NO_SPLIT=new Set(['splitter','mite','egg','banner','bomber','bannerFlag']);
const NO_GOLD=new Set(['bomber']);
const NO_SHIELD=new Set(['shellback','valveKnight']);
const SERVER_KEYS=['variantNextAt','tearAt','tearX','tearY'];
const PLAIN_ATTACKERS=new Set(['spitter','charger']);

let TYPES,clampWorld;

function fits(kind,e){
  if (kind==='frenzy') return !!(bestiary.AI[e.type]||PLAIN_ATTACKERS.has(e.type));
  if (kind==='split') return !NO_SPLIT.has(e.type);
  if (kind==='golden') return !NO_GOLD.has(e.type);
  if (kind==='shield') return !NO_SHIELD.has(e.type);
  return true;
}

const methods={
  rollVariant(e,now=this.lastTime??0){
    if (!e||e.tier||e.part||e.parentId||TYPES[e.type].fixed) return e;
    if (this.random()<VARIANTS.golden.chance&&fits('golden',e)) return this.applyVariant(e,'golden',now);
    if (this.makeBig(e).big) return e;
    let roll=this.random();
    for (const kind of POOL) {
      roll-=VARIANTS[kind].chance;
      if (roll<0) return fits(kind,e)?this.applyVariant(e,kind,now):e;
    }
    return e;
  },
  applyVariant(e,kind,now=this.lastTime??0){
    const v=VARIANTS[kind];
    if (!v||!e) return e;
    e.variant=kind;
    e.hp=e.hpmax=Math.max(1,Math.round(e.hp*v.hp));
    e.xp=Math.round(e.xp*v.xp);
    if (v.r) e.r=Math.round(e.r*v.r*10)/10;
    if (v.speed) e.speedScale=(e.speedScale||1)*v.speed;
    if (kind==='shadow'||kind==='rift') e.variantNextAt=now+v.every*.5+this.random()*(v.jitter||800);
    if (kind==='golden') {e.variantUntil=now+v.lifeMs;e.contact=0;}
    if (kind==='shield') {e.shieldAngle=Math.round(this.random()*628)/100;e.shieldTurn=this.random()<.5?-1:1;}
    return e;
  },
  // Runs every tick before the enemy's own AI. Returns true when the variant
  // drives the movement this tick (golden flee).
  variantTick(e,c){
    const v=VARIANTS[e.variant],{now,dt}=c;
    if (e.variant==='frenzy') {
      const bonus=dt*1000*v.haste;
      if (e.nextAttack>now) e.nextAttack=Math.max(now,e.nextAttack-bonus);
      if (e.nextShot>now) e.nextShot=Math.max(now,e.nextShot-bonus);
      if (e.phase==='recover'&&e.phaseUntil>now) e.phaseUntil=Math.max(now,e.phaseUntil-bonus);
      return false;
    }
    if (e.variant==='shield') {
      e.shieldAngle=((e.shieldAngle||0)+e.shieldTurn*v.turnDeg*Math.PI/180*dt*(c.slow||1))%(Math.PI*2);
      return false;
    }
    if (e.variant==='shadow') {
      if (!(e.hiddenUntil>now)&&now>=e.variantNextAt) {
        e.hiddenUntil=now+v.hideMs;e.invulnUntil=Math.max(e.invulnUntil||0,e.hiddenUntil);
        e.variantNextAt=now+v.hideMs+v.every;
      }
      return false;
    }
    if (e.variant==='rift') {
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
        e.variantNextAt=now+v.every+this.random()*v.jitter;
      } else if (!e.riftTo&&now>=e.variantNextAt&&e.phase==='hunt') {
        const a=this.random()*Math.PI*2,d=v.near+this.random()*(v.far-v.near);
        e.riftTo={x:Math.round(clampWorld(c.p.x+Math.cos(a)*d,this.mode,e.r)),y:Math.round(clampWorld(c.p.y+Math.sin(a)*d,this.mode,e.r))};
        e.riftAt=now+v.warnMs;e.riftWarnMs=v.warnMs;
      }
      return false;
    }
    if (e.variant==='golden') {
      if (now>=e.variantUntil) {e.hp=0;e.silent=true;return true;}
      const speed=TYPES[e.type].speed*(e.speedScale||1)*(c.slow||1)*v.flee;
      const wobble=Math.sin(now/600+Number(String(e.id).slice(3)))*.5;
      let ax=-c.nx-c.ny*wobble,ay=-c.ny+c.nx*wobble;
      // Steer off the walls instead of pinning in a corner.
      const lim=worldLimit(this.mode)-e.r-60;
      if (Math.abs(e.x)>lim) ax-=Math.sign(e.x)*1.4;
      if (Math.abs(e.y)>lim) ay-=Math.sign(e.y)*1.4;
      const n=Math.hypot(ax,ay)||1;
      e.vx=ax/n*speed;e.vy=ay/n*speed;
      return true;
    }
    return false;
  },
  // Shield: a slowly turning 90° front plate blocks hits from that side; the
  // rest, and damage with no direction, lands reduced.
  variantDamage(e,amount,info,now){
    if (e.variant!=='shield'||!(amount>0)) return amount;
    const v=VARIANTS.shield;
    if (!(e.guardBrokenUntil>now)&&Number.isFinite(info.nx)&&(info.nx||info.ny)) {
      const a=e.shieldAngle||0,dot=-(Math.cos(a)*info.nx+Math.sin(a)*info.ny);
      if (dot>Math.cos(v.arcDeg/2*Math.PI/180)) {
        info.flags={...(info.flags||{}),blocked:true};e.blockFlashUntil=now+260;
        if (this.batch21Guard) this.batch21Guard(e,this.hitBy,now);
        return 0;
      }
    }
    return Math.max(1,Math.round(amount*v.taken));
  },
  variantSpeed(e,now){
    return e.variant==='shadow'&&e.hiddenUntil>now?VARIANTS.shadow.hideSpeed:1;
  },
  // Called after an enemy (or its hazard/shot) lands on a player.
  variantHit(playerId,e,now){
    const v=VARIANTS[e.variant];
    if (e.variant==='fire') this.applyDot(String(playerId),`${e.type}:burn`,Math.max(1,Math.round(v.burnTick*(e.power||1))),v.burnEvery,v.burnMs,now);
    else if (e.variant==='frost') {
      const p=(this.lastPlayers||[]).find(q=>String(q._id)===String(playerId));
      if (!p) return;
      const current=p.slowUntil>now&&p.slowFactor<1?p.slowFactor:1;
      p.slowUntil=Math.max(p.slowUntil||0,now+v.slowMs);p.slowFactor=Math.min(current,v.slowFactor);
    }
  },
  variantKilled(e,now){
    const v=VARIANTS[e.variant];
    if (e.variant==='toxic') {
      this.addHazard(e,{kind:'circle',x:e.x,y:e.y,r:v.cloudR,armAt:now+v.cloudDelay,until:now+v.cloudDelay+v.cloudMs,
        damage:Math.max(1,Math.round(v.tick*(e.power||1))),tick:true,tickMs:250,poison:true});
    } else if (e.variant==='split') {
      const who=(this.lastPlayers||[])[0]||null;
      for (const side of [-1,1]) {
        const a=(e.angle||0)+side*Math.PI/2;
        const at={x:clampWorld(e.x+Math.cos(a)*v.spread,this.mode,e.r),y:clampWorld(e.y+Math.sin(a)*v.spread,this.mode,e.r)};
        const child=this.spawn(who,e.type,now,at,e.level);
        child.r=Math.round(TYPES[e.type].r*v.childR*10)/10;
        child.hp=child.hpmax=Math.max(1,Math.round(e.hpmax*v.childHp));
        child.xp=Math.round(e.xp*v.childXp);
        child.power=e.power;child.contact=e.contact;
        child.splitChild=1;
        child.pushVx=Math.cos(a)*260;child.pushVy=Math.sin(a)*260;
      }
    }
  },
};

function install(Arena,serverOnly,deps){
  ({TYPES,clampWorld}=deps);
  Object.assign(Arena.prototype,methods);
  for (const k of SERVER_KEYS) serverOnly.add(k);
}
module.exports={install,VARIANTS,KINDS,POOL};
