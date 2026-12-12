// Server half of the expansion skills, spells and augments (AUGMENT.md).
// Installed onto EnemyArena.prototype: every method runs with `this` = arena.
//
// The client owns movement, extra blades and its own cooldown display; it
// reports each cast as a burst {kind:'cast'|'recast', id, x,y (now), ox,oy
// (before moving), dx,dy (facing)}. The server re-checks the kit and a loose
// cooldown, then owns every number: zones, statuses, shields, heals, buffs.
const rules=require('../../../frontend/src/gameRules');
const {stats,SKILLS,SPELLS}=rules,V=rules.AUGMENT_VALS;
const skillCasting=require('./skillCasting');
const skillZones=require('./skillZones');
const skillCombatHooks=require('./skillCombatHooks');
const skillDefense=require('./skillDefense');
const skillPeriodicSynergy=require('./skillPeriodicSynergy');
const {rouletteMethods}=require('./rouletteEngine');
const QWER=new Set(SKILLS.map(s=>s.id)),ALL=SKILLS.concat(SPELLS),SPELL_IDS=new Set(SPELLS.map(s=>s.id));
const def=id=>ALL.find(s=>s.id===id);
const SUMMON_SKILLS=new Set(['turret','allyConvert','miniBossFriend','copyPaste','dogWalk','bombCourier','scarecrowParty','hornetNest','giantCactus','wispEscort','trojanHorse','decoy','tauntFlag','turretBlast','turretSlam','turretLink','turretWell','orb','orbVolley','mirrorWorld','catSpirit','eraOfTurret','allyStake','comboDecoyTurret','warBanner','shadowTrap','invulnBell','mineDefuser','dashSquad']);
const isSummonZone=z=>!!(z&&(z.summon||SUMMON_SKILLS.has(z.skill)||(z.source&&/^turret-\d+/.test(z.source))));
const near=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const kitFor=p=>rules.kitOf({skills:p.loadout,spells:p.spells});
const H=p=>p.hpmax||100;
const wardMs=own=>Math.min(own.guardianAura?V.guardianAura.intervalMs:Infinity,own.glassCannonApex?V.glassCannonApex.wardIntervalMs:Infinity);
const wardOn=own=>!!(own.guardianAura||own.glassCannonApex);
const SWORD_LEN=rules.PLAYER_BASE.swLength;
// Sword-shaped augment blades the client may draw, and the augment each one belongs to.
const BLADE_OWNER={mirrorSat:'mirrorSatellite',guardSword:'guardSword',boomSat:'boomerangSatellite',scabbard:'endlessScabbard',splitSword:'splitSword',fragment:'splitFragments'};
const SUMMON_POWER={turret:1.35};
// Extra blades the client may draw for the expansion. Power is server-owned.
const SK_BLADES={
  kingsMarch:{get power(){return V.kingsMarch.power;}},fanAfterimage:{get power(){return V.fanAfterimage.power;}},get giantBack(){return {power:V.xW01.power};},
  mirrorSat:{get power(){return V.mirrorSatellite.power;}},guardSword:{get power(){return V.guardSword.power;}},boomSat:{get power(){return V.boomerangSatellite.power;}},
  scabbard:{get power(){return V.endlessScabbard.power;}},splitSword:{get power(){return V.splitSword.power;}},fragment:{get power(){return V.splitFragments.power;}},
  nebula:{get power(){return V.nebula.power;}},get rainbow(){return {power:V.rainbowKing.bladePower};},heart:{get power(){return V.workshopHeart.power;}},get giantRainbow(){return {power:V.rainbowKing.giantPower};},
  casinoAllIn:{get power(){return V.casinoRoyale.allInPower;}},
};
function crossedWall(w,from,to){
  const a=(from.x-w.cx)*w.nx+(from.y-w.cy)*w.ny;
  const b=(to.x-w.cx)*w.nx+(to.y-w.cy)*w.ny;
  if ((a<0)===(b<0)) return false;
  const t=a/(a-b),x=from.x+(to.x-from.x)*t-w.cx,y=from.y+(to.y-from.y)*t-w.cy;
  return Math.abs(x*Math.cos(w.angle)+y*Math.sin(w.angle))<=w.len/2;
}

const methods={
  skillInit(){
    this.zones=[];this.walls=[];this.decoys=[];this.knotUsed=this.knotUsed||new Set();
  },
  sk(state){
    if (!state.sk) state.sk={castAt:{},casts:[],guards:[],buffs:[],shots:[],marks:0,hot:null,record:null,parry:null,
      undyingUntil:0,anchor:null,trail:null,beat:null,recasts:{},hits:0,tipHits:0,sevenHits:0,kills:0,smallWins:0,
      distinct:[],icd:{},forge:0,last:{},pendingHeal:0,pendingShield:0,shieldSrc:null,refunds:[],cooldownSync:[],flags:{}};
    return state.sk;
  },
  skillBase(player,mod,sk,now){
    let mult=1;
    for (const b of sk.buffs) if (b.until>now&&!(b.from>now)) mult+=b.dmg;
    for (const z of this.zones) if (z.banner&&z.owner===String(player._id)&&now<z.until&&near(z,player)<z.r) mult+=z.banner;
    if (mod.own.healToHarm&&now<(sk.harmUntil||0)) mult*=V.healToHarm.damage;
    if (mod.own.savedMana&&(now%V.savedMana.cycleMs)>=V.savedMana.lockMs) mult*=V.savedMana.damage;
    if (mod.own.bossTransform&&now<(sk.bossFormUntil||0)) mult*=V.bossTransform.damage;
    return stats(player.lv||1,player.augments,player.difficulty,player.mode==='pvp').damage*mod.damageScale*mult*this.evoMult(player,mod);
  },
  evoMult(player,mod){
    return mod.own.giantEvolution?1+rules.giantEvoStacks(player.augments,player.lv,player.giantEvoBase)*V.giantEvolution.damage:1;
  },
  icd(sk,key,ms,now){if (now<(sk.icd[key]||0)) return false;sk.icd[key]=now+ms;return true;},
  // Rotation augments fire once every n different skills, however long that takes; repeats don't count.
  rotationStep(sk,key,skill,n){
    const r=sk.rotation||(sk.rotation={}),seen=r[key]||(r[key]=new Set());
    seen.add(skill);
    if (seen.size<n) return false;
    r[key]=new Set();
    return true;
  },
  ctxAt(p,id,sk,mod,now,at,dx=0,dy=-1){
    return {player:p,id,state:this.combatState(id,p.lv||1),sk,mod,now,dx,dy,pos:at||{x:p.x,y:p.y},origin:{x:p.x,y:p.y},base:this.skillBase(p,mod,sk,now)};
  },
};
// Injected rather than required back, so the modules never depend on this file.
const shared={QWER,ALL,SPELL_IDS,def,kitFor,H,near,SWORD_LEN,SUMMON_SKILLS,isSummonZone,wardMs,wardOn,crossedWall,BLADE_OWNER,SUMMON_POWER,SK_BLADES};
function install(Arena){
  Object.assign(Arena.prototype,methods,rouletteMethods);
  for (const part of [skillCasting,skillZones,skillCombatHooks,skillDefense,skillPeriodicSynergy]) part.install(Arena,shared);
}
module.exports={install,SUMMON_POWER,SK_BLADES};
