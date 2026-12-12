// 황금의 시대 and 변칙 포식. Their stat effects (speed, cooldown, damage, blades,
// damage taken, max hp) are read from the per-run lists on the player by
// gameRules.modifiers(); this module keeps those lists and runs the timed and hit effects.
const rules=require('../../../frontend/src/gameRules');
const {VARIANTS}=require('./variants');
const V=rules.AUGMENT_VALS;
const IGNITE=rules.SPELLS.find(s=>s.id==='ignite');
const DASH=rules.SPELLS.find(s=>s.id==='blink');
// Bit order is shared with frontend/src/augmentProgress.js, which decodes the progress value.
const DEVOUR_KINDS=['swift','frenzy','fire','frost','toxic','split','shadow','rift','shield','golden','giant'];
// The cloud tick is a share of the owner's attack; the variant's own tick is for enemy clouds.
const CLOUD={power:.2,everyMs:500};
const foe=e=>e.hp>0&&!e.part;
const ate=(p,kind)=>!!p.devoured&&p.devoured.indexOf(kind)>=0;

const methods={
  devourMask(p){
    let mask=0;
    for (let i=0;i<DEVOUR_KINDS.length;i++) if (ate(p,DEVOUR_KINDS[i])) mask|=1<<i;
    return mask;
  },
  // Sword hits carry the fire and frost variants' twists.
  batchAnomalyHit(e,credit,mod,info,now){
    if (!mod.own.anomalyDevour||!info.sword||!(e.hp>0)||e.part) return;
    const p=this.playerInfo.get(credit);
    if (!p||!p.devoured||!p.devoured.length) return;
    if (ate(p,'fire')&&!(e.burnUntil>now)) {
      const state=this.attackState.get(credit),base=state?this.skillBase(p,mod,this.sk(state),now):0;
      if (base>0) this.burn(e,credit,Math.max(1,Math.round(base*IGNITE.burnPower)),now,IGNITE.burnMs);
    }
    if (ate(p,'frost')) this.applyStatus(e,{slow:[VARIANTS.frost.slowFactor,VARIANTS.frost.slowMs]},now,credit,0);
  },
  batchAnomalyKill(e,credit,killer,mod,sk,now){
    const own=mod.own;
    if (own.goldenAge&&this.variantsAllowed()) {
      const v=V.goldenAge;
      if (e.variant==='golden') killer.goldenKills=Math.min(this.stackCap(v.max,mod),(killer.goldenKills||0)+Math.max(1,this.stackStep(sk,'goldenAge',1,mod)));
      else if (!e.variant&&!e.big&&!e.tier&&!e.part&&!e.parentId&&!e.splitChild&&!e.fixed&&e.type!=='bomber'&&this.random()<this.luckChance(mod,v.chance)) {
        const gold=this.spawn(killer,e.type,now,{x:e.x,y:e.y},e.level);
        if (gold) this.applyVariant(gold,'golden',now);
      }
    }
    if (!own.anomalyDevour) return;
    const kind=e.variant||(e.big?'giant':null);
    if (kind&&DEVOUR_KINDS.indexOf(kind)>=0&&!ate(killer,kind)) killer.devoured=(killer.devoured||[]).concat(kind);
    if (ate(killer,'toxic')&&!e.part&&this.icd(sk,'devourCloud',CLOUD.everyMs,now)) {
      const t=VARIANTS.toxic,ctx=this.ctxAt(killer,credit,sk,mod,now,{x:e.x,y:e.y});
      this.addZone(ctx,'anomalyDevour',{look:'poisonCloud',shape:'circle',at:'self',r:t.cloudR,every:CLOUD.everyMs,ticks:Math.round(t.cloudMs/CLOUD.everyMs),power:CLOUD.power,last:t.cloudMs,tag:'poison'},{aug:true});
    }
    if (ate(killer,'golden')&&this.mode==='pve'&&!e.part) {
      const bonus=Math.round(((e.loot||0)+(e.xp||0))*V.anomalyDevour.golden);
      if (bonus>0) this.dropOrb(e.x,e.y,bonus,0);
    }
  },
  batchAnomalyPeriodic(p,id,sk,mod,now){
    if (!mod.own.anomalyDevour||!p.devoured||!p.devoured.length) return;
    const v=V.anomalyDevour,at=sk.devourAt||(sk.devourAt={});
    if (ate(p,'shadow')) {
      if (!(at.shadow>0)) at.shadow=now+v.shadowEvery;
      else if (now>=at.shadow) {
        at.shadow=now+v.shadowEvery;
        const until=now+v.shadowMs;
        this.invulnerableUntil.set(id,Math.max(this.invulnerableUntil.get(id)||0,until));
        p.invulnerableUntil=Math.max(p.invulnerableUntil||0,until);
      }
    }
    if (ate(p,'rift')) {
      if (!(at.rift>0)) at.rift=now+v.riftEvery;
      else if (now>=at.rift) {
        at.rift=now+v.riftEvery;
        sk.flags.devourRift={dist:DASH.distance,ms:DASH.duration};
      }
    }
  },
};
function install(Arena){Object.assign(Arena.prototype,methods);}
module.exports={install,DEVOUR_KINDS};
