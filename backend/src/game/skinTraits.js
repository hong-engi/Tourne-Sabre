// Sword-skin combat traits (docs/SKIN_DESIGN.md §4), installed onto EnemyArena.
const {SKIN_TRAIT_VALS:T,astralPhase}=require('../../../frontend/src/skinTraits');
const {modifiers}=require('../../../frontend/src/gameRules');
const {luckChance}=require('./synergyExtra');

const near=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const normal=e=>e.hp>0&&!e.tier&&!e.part&&!e.parentId&&!e.fixed;
const st=state=>state.skinTrait||(state.skinTrait={bell:0,roarAt:0,oathAt:0});

const methods={
  // Outgoing-damage multiplier for every hit the skin's owner lands.
  skinDamage(e,amount,attacker,credit,info,now){
    const skin=attacker.equippedSkin;
    if (skin==='skin_crimson_sovereign') {
      const v=T[skin];
      amount*=1+(e.tier==='boss'||e.tier==='elite'?v.eliteDamage:v.damage);
      if (e.fearUntil>now&&e.fearBy===credit) amount*=1+v.fearedDamage;
    } else if (info.sword&&skin==='skin_astral_eclipse') {
      if (astralPhase(now).damage) amount*=1+T[skin].damage;
    } else if (info.sword&&skin==='skin_hellfire_obsidian') {
      if (e.burnUntil>now) amount*=1+T[skin].burningDamage;
    }
    return Math.round(amount);
  },
  // After a sword hit lands: bell gauge, refraction, hellfire burn.
  skinSwordLanded(player,id,state,e,base,crit,now){
    const skin=player.equippedSkin;
    if (skin==='skin_swordsaint_blade') {
      const v=T[skin],s=st(state);
      s.bell+=crit?v.critGain:v.hitGain;
      if (s.bell>=v.gaugeMax) {s.bell=0;this.skinBell(player,id,base,now);}
    } else if (skin==='skin_prism_kaleidoscope') {
      const v=T[skin];
      if (this.random()>=luckChance(modifiers(player.augments),v.chance)) return;
      const others=this.enemies.filter(o=>o!==e&&o.hp>0&&!o.part&&near(o,e)<=v.range+o.r)
        .sort((a,b)=>near(a,e)-near(b,e)).slice(0,v.targets);
      if (!others.length) {
        this.addRenderZone('skinPrism','skinPrismBack',{x:e.x,y:e.y},now,320,{owner:id,look:'skinPrismBack',r:Math.max(24,e.r)});
        if (e.hp>0) this.damageEnemy(e,Math.max(1,Math.round(base*v.selfPower)),id,{flags:{aug:'skinPrism'}},now);
        return;
      }
      for (const o of others) {
        this.addRenderZone('skinPrism','skinPrismShard',{x:e.x,y:e.y},now,260,{owner:id,look:'skinPrismShard',angle:Math.atan2(o.y-e.y,o.x-e.x),r:near(o,e)});
        this.damageEnemy(o,Math.max(1,Math.round(base*v.power)),id,{flags:{aug:'skinPrism',fromX:e.x,fromY:e.y}},now);
      }
    } else if (skin==='skin_hellfire_obsidian') {
      const v=T[skin],low=(player.hp||0)<=(player.hpmax||100)*v.lowHp;
      if (e.hp>0&&this.random()<(low?v.lowHpChance:v.chance)) this.burn(e,id,Math.max(1,Math.round(base*v.burnPower)),now,v.burnMs);
    }
  },
  // 타종: a full bell hits and stuns everything nearby, bosses included.
  skinBell(player,id,base,now){
    const v=T.skin_swordsaint_blade;
    this.addRenderZone('skinBell','skinBell',{x:player.x,y:player.y},now,900,{owner:id,look:'skinBell',r:v.radius});
    for (const e of this.enemies) {
      if (!(e.hp>0)||e.spawnUntil>now||near(e,player)>v.radius+e.r) continue;
      this.damageEnemy(e,Math.max(1,Math.round(base*v.power)),id,{flags:{aug:'skinBell',fromX:player.x,fromY:player.y}},now);
      if (e.hp>0) {e.stunUntil=Math.max(e.stunUntil||0,now+v.stunMs);e.bellUntil=now+v.stunMs;}
    }
  },
  // Incoming hit on the skin's owner. True blocks the hit.
  skinIncoming(p,id,state,amount,now){
    const skin=p.equippedSkin;
    if (skin==='skin_gilded_aegis') {
      const v=T[skin],s=st(state);
      if (now<s.oathAt) return false;
      s.oathAt=now+v.cooldownMs;
      this.reward(id).hits.push({id:`oath-${++this.sequence}`,x:p.x,y:p.y,damage:0,deflect:true});
      this.addRenderZone('skinOath','skinOath',{x:p.x,y:p.y},now,450,{owner:id,look:'skinOath',r:v.radius});
      const base=this.skillBase?this.skillBase(p,modifiers(p.augments),this.sk(state),now):0;
      for (const e of this.enemies) {
        if (!(e.hp>0)||e.spawnUntil>now) continue;
        const d=near(e,p);
        if (d>v.radius+e.r) continue;
        if (base>0) this.damageEnemy(e,Math.max(1,Math.round(base*v.power)),id,{flags:{aug:'skinOath',fromX:p.x,fromY:p.y}},now);
        if (e.hp>0&&!e.fixed&&!e.part) {
          const k=v.push*(e.tier==='boss'?.35:1)/Math.max(.5,e.mass||1),dd=d||1;
          e.pushVx=(e.pushVx||0)+(e.x-p.x)/dd*k;e.pushVy=(e.pushVy||0)+(e.y-p.y)/dd*k;
          e.staggerUntil=Math.max(e.staggerUntil||0,now+300);
        }
      }
      return true;
    }
    if (skin==='skin_crimson_sovereign') {
      const v=T[skin],s=st(state);
      if (now<s.roarAt) return false;
      s.roarAt=now+v.roarCooldownMs;
      this.addRenderZone('skinRoar','skinRoar',{x:p.x,y:p.y},now,600,{owner:id,look:'skinRoar',r:v.roarRadius});
      for (const e of this.enemies) {
        if (!normal(e)||near(e,p)>v.roarRadius+e.r) continue;
        e.fearUntil=Math.max(e.fearUntil||0,now+v.fearMs);e.fearBy=id;
        // Feared enemies hold their shots and specials until the fear ends.
        if (e.nextShot<e.fearUntil) e.nextShot=e.fearUntil;
        if (e.nextSpecial<e.fearUntil) e.nextSpecial=e.fearUntil;
      }
    }
    return false;
  },
  // Per-player trait state the client draws (bell gauge, crown, oath shield).
  skinTraitState(player,state,now){
    const skin=player.equippedSkin;
    if (!skin||!T[skin]) return null;
    const s=st(state);
    return {skin,bell:s.bell,roarReady:now>=s.roarAt,oathReady:now>=s.oathAt};
  },
};

function install(Arena){Object.assign(Arena.prototype,methods);}
module.exports={install};
