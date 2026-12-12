const rules=require('../../../frontend/src/gameRules');
const {AUGMENT_VALS,modifiers}=rules;
const V=AUGMENT_VALS;
const cooldownSync=require('./cooldownSync');
const {VARIANTS,attackRange}=require('./variants');
const geometry=require('../../../frontend/src/hazardGeometry');
const {firstCircleHit,playerHurtbox,circleTouchesBox,firstCircleBoxHit}=require('../../../frontend/src/arenaGeometry');
const {SWING_SNAP,swingsWeapon,sweepShare,bladeHazardType,hazardBladePose,shotBladePose,bladeTouches,bladeTouchesBox}=require('../../../frontend/src/enemyWeaponGeometry');
// 광역 흡수 counts a circle hazard as an area burst only when it lands in one beat;
// lingering fields (poison pools, fire, slow mud) are not absorbable.
const AOE_BURST_MS=300;
// Scrap roller wheels lay a burning strip under themselves as they roll.
const WHEEL_STRIP_MS=3000,WHEEL_STRIP_WIDTH=52,WHEEL_STRIP_TICK=3;
const WHEEL_SLOW_MS=1500,WHEEL_SLOW_FACTOR=.6,WHEEL_SPIN_DOWN_MS=3000;
// 속박(root:true hazards): the player is held almost in place once per hazard.
const ROOT_MS=800,ROOT_FACTOR=.1;
function hazardBladeSweep(hazard,from,to) {
  const duration=Math.max(1,hazard.until-hazard.armAt);
  const first=(Math.max(hazard.armAt,from)-hazard.armAt)/duration;
  const last=(Math.min(hazard.until,to)-hazard.armAt)/duration;
  const travel=hazard.length*(hazard.kind==='cone'?hazard.spread:1)*(swingsWeapon(hazard)?1+SWING_SNAP:1);
  // A fast sweep can travel farther than the blade is wide in one simulation tick.
  const samples=Math.min(64,Math.ceil((last-first)*travel/10));
  return Array.from({length:samples+1},(_,i)=>hazardBladePose(hazard,samples?first+(last-first)*i/samples:last));
}
const ELEMENTAL_HAZARD_STYLE={fire:'fire',frost:'frost',toxic:'poison',rift:'rift'};
function install(EnemyArena, ctx) {
  const {TYPES,ELEMENTAL_VARIANTS,orbIndex}=ctx;
  Object.assign(EnemyArena.prototype, {
    // A telegraphed area attack. Drawn from creation until armAt, then deals
    // damage (once per player, or repeatedly with tick) until `until`.
    addHazard(e,h){
      const sizeScale=attackRange(e);
      const scaled=sizeScale>1?{...h,sizeScale,...(h.r?{r:Math.round(h.r*sizeScale)}:{}),...(h.from?{from:Math.round(h.from*sizeScale)}:{}),...(h.to?{to:Math.round(h.to*sizeScale)}:{}),...(h.band?{band:Math.round(h.band*sizeScale)}:{}),...(h.length&&!h.fixedLength?{length:Math.round(h.length*sizeScale)}:{}),...(h.width?{width:Math.round(h.width*sizeScale)}:{})}:h;
      const hazard={id:`h-${++this.sequence}`,sourceId:e.id,sourceType:e.type,born:this.lastTime??0,hitIds:[],damage:0,...scaled};
      if (hazard.clipWalls) {
        if (hazard.kind==='line') this.clipLineToPillars(hazard);
        delete hazard.clipWalls;delete hazard.clipX;delete hazard.clipY;
      }
      if ((e.variant==='frenzy'||e.secondVariant==='frenzy')&&!hazard.style&&!hazard.poison&&!hazard.fire&&!hazard.frost&&!hazard.art) hazard.style='frenzy';
      const element=h.variantOrigin||(ELEMENTAL_VARIANTS.has(e.variant)?e.variant:e.secondVariant);
      if (ELEMENTAL_VARIANTS.has(element)&&hazard.kind!=='visual'&&(hazard.damage>0||hazard.telegraph||hazard.effect)) {
        hazard.vfx=element;
        const otherElement=element===e.secondVariant?e.variant:e.secondVariant;
        if (ELEMENTAL_VARIANTS.has(otherElement)) hazard.secondVfx=otherElement;
        hazard.variantPower=e.power;
        const native=hazard.fire?'fire':hazard.poison?'toxic':hazard.frost?'frost':null;
        const replacesElement=native&&native!==element;
        // A burn-only or damage-free field applies the new status on its existing tick cadence.
        if ((hazard.dot&&replacesElement)||(!hazard.damage&&!hazard.telegraph&&(native!==element||hazard.secondVfx))) {
          hazard.statusOnly=true;
          hazard.tick=true;
        }
        if (replacesElement) {
          hazard.style=ELEMENTAL_HAZARD_STYLE[element];
          if (hazard.fire&&(hazard.art==='forgeFlame'||hazard.art==='flameJet')) {delete hazard.art;if (hazard.fx==='forgeFlameBand'||hazard.fx==='rollerScorch') delete hazard.fx;}
          if (hazard.frost&&hazard.effect==='slow') {delete hazard.effect;delete hazard.force;}
          delete hazard.dot;
          delete hazard.fire;
          delete hazard.poison;
          delete hazard.poisonDamage;
          delete hazard.frost;
        }
      }
      // 광란: telegraphs arm sooner (the windup phase is cut to match in variants.js); the active time stays the same.
      const now=this.lastTime??0;
      if ((e.variant==='frenzy'||e.secondVariant==='frenzy')&&hazard.armAt>now) {
        const cut=Math.round((hazard.armAt-now)*(1-VARIANTS.frenzy.windup));
        hazard.armAt-=cut;if (hazard.until) hazard.until-=cut;
      }
      // Global caps for non-boss telegraphs and active ground zones so crowded arenas stay readable.
      if (hazard.kind!=='visual'&&e.tier!=='boss'&&!e.part) {
        const isTelegraph=!!(hazard.telegraph||(hazard.armAt>now&&hazard.damage>0));
        const isZone=!!(!isTelegraph&&(hazard.tick||hazard.dot||(hazard.until&&hazard.armAt!=null&&(hazard.until-hazard.armAt)>500&&hazard.damage>0)));
        if (isTelegraph) {
          let pending=0,oldestIdx=-1;
          for (let i=0;i<this.hazards.length;i++) {
            const o=this.hazards[i];
            if (o.kind==='visual'||o.until<=now) continue;
            if (o.telegraph||(o.armAt>now&&o.damage>0)) {
              pending++;
              if (oldestIdx<0&&TYPES[o.sourceType]?.tier!=='boss'&&!TYPES[o.sourceType]?.part) oldestIdx=i;
            }
          }
          if (pending>=24&&oldestIdx>=0) this.hazards.splice(oldestIdx,1);
        } else if (isZone) {
          let zones=0,oldestIdx=-1;
          for (let i=0;i<this.hazards.length;i++) {
            const o=this.hazards[i];
            if (o.kind==='visual'||o.until<=now) continue;
            if (!o.telegraph&&!(o.armAt>now&&o.damage>0)&&(o.tick||o.dot||(o.until&&o.armAt!=null&&(o.until-o.armAt)>500&&o.damage>0))) {
              zones++;
              if (oldestIdx<0&&TYPES[o.sourceType]?.tier!=='boss'&&!TYPES[o.sourceType]?.part) oldestIdx=i;
            }
          }
          if (zones>=18&&oldestIdx>=0) this.hazards.splice(oldestIdx,1);
        }
      }
      this.hazards.push(hazard);return hazard;
    },
    // A delayed visual is a future-armed hazard, so cancelHazards drops it together with the attack it belongs to.
    addCombatEffect(e,art,now,duration,{x=e.x,y=e.y,r=e.r,angle,delay=0}={}){
      this.addHazard(e,{kind:'visual',x,y,r,angle,art,armAt:now+delay,until:now+delay+duration});
    },
    hazardCount(sourceId){return this.hazards.filter(h=>h.sourceId===sourceId&&h.damage>0).length;},
    // Drop a source's hazards that have not fired yet (or those matching `which`).
    cancelHazards(sourceId,which){
      const now=this.lastTime??0;
      this.hazards=this.hazards.filter(h=>h.sourceId!==sourceId||(which?!which(h):(h.survivesOwner||(h.armAt<=now&&!h.marker))));
    },
    addShot(e,shot){
      const now=this.lastTime??0;
      const finite=shot.finite||shot.land||shot.returnAt||shot.pauseAt||shot.kind==='spear'||shot.kind==='sabreWave';
      const until=finite?shot.until:Math.max(shot.until||0,now+18000);
      const sizeScale=e.big?e.r/(TYPES[e.type]?.r||e.r):1;
      const scaled=sizeScale>1?{...shot,r:Math.round((shot.r||8)*sizeScale),...(shot.rFrom!=null?{rFrom:Math.round(shot.rFrom*sizeScale)}:{}),...(shot.rTo!=null?{rTo:Math.round(shot.rTo*sizeScale)}:{}),sizeScale}:shot;
      e.shooter=true;
      const s={id:`s-${++this.sequence}`,owner:'enemy',sourceId:e.id,sourceType:e.type,...scaled,until,
        sourceVariant:e.variant,sourceSecondVariant:e.secondVariant,sourceBig:e.big,variantPower:e.power};
      if (ELEMENTAL_VARIANTS.has(e.variant)) s.vfx=e.variant;
      if (ELEMENTAL_VARIANTS.has(e.secondVariant)) {
        if (s.vfx) s.secondVfx=e.secondVariant;
        else s.vfx=e.secondVariant;
      }
      if (s.bouncesLeft>0) s.bounces=true;
      this.projectiles.push(s);return s;
    },
    shotSource(s){
      // A field made by a shot inherits its caster's attributes even after the caster dies.
      return {id:s.sourceId,type:s.sourceType,variant:s.sourceVariant,secondVariant:s.sourceSecondVariant,big:s.sourceBig,power:s.variantPower,
        exhaustUntil:this.byId(s.sourceId)?.exhaustUntil};
    },
    hazardTouches(h,x,y,r,now,box){
      if (bladeHazardType(h)&&now>=h.armAt&&now<=h.until) {
        const progress=(now-h.armAt)/Math.max(1,h.until-h.armAt);
        const pose=hazardBladePose(h,progress);
        return box?bladeTouchesBox(pose,box):bladeTouches(pose,x,y,r);
      }
      if (h.kind==='cone'&&h.sweep&&now>=h.armAt&&h.until>h.armAt) {
        const f=Math.max(0,Math.min(1,(now-h.armAt)/(h.until-h.armAt)));
        // Covers everything passed since the last tick, so the fast middle of a swing cannot skip over a player.
        const to=sweepShare(h,f),from=sweepShare(h,Math.min(f,h.sweptFrom??f)),mid=(from+to)/2;
        const a=h.angle-h.spread/2+h.spread*(h.sweepReverse?1-mid:mid);
        h={...h,angle:a,spread:34*Math.PI/180+h.spread*(to-from)};
      }
      if (h.kind==='circle'&&h.growMs>0) {
        const r=geometry.circleRadius(h,now-h.armAt);
        if (r<=0) return false;
        h={...h,r};
      }
      if (h.kind==='line'&&h.growMs>0) {
        const length=h.length*Math.max(0,Math.min(1,(now-h.armAt)/h.growMs));
        if (length<=0) return false;
        h={...h,length};
      }
      const radius=h.kind==='ring'?geometry.ringRadius(h,now-h.armAt,h.until-h.armAt):0;
      return box?geometry.hazardTouchesBox(h,box,radius):geometry.hazardTouches(h,x,y,r,radius);
    },
    playerHazardTouches(h,p,now){
      return this.hazardTouches(h,p.x,p.y,p.r||25,now,playerHurtbox(p.x,p.y,p.r||25));
    },
    // A swing with a `scar` cuts the ground only as far as the weapon has travelled.
    // Killing or stunning the wielder stops the swing, and the mark ends there.
    // `stopWithOwner` swings stop the same way without leaving a mark.
    stepScars(now){
      for (const h of this.hazards.filter(hazard=>(hazard.scar||hazard.stopWithOwner)&&hazard.until>0)) {
        const owner=this.byId(h.sourceId);
        if (!owner||owner.hp<=0||owner.stunUntil>now) {h.until=0;continue;}
        if (!h.scar) continue;
        const progress=Math.min(1,(now-h.armAt)/Math.max(1,h.until-h.armAt));
        if (progress<=0) continue;
        const {lastMs,mark}=h.scar;
        h.scarMark=h.scarMark||this.addHazard(owner,{...mark,x:h.x,y:h.y,angle:h.angle,spread:h.spread,armAt:now,until:now+lastMs});
        const side=h.sweepReverse?-1:1,arc=h.spread*sweepShare(h,progress);
        h.scarMark.gapAngle=h.angle+side*(arc-h.spread)/2+Math.PI;
        h.scarMark.gapSize=Math.PI*2-arc;
        h.scarMark.until=now+lastMs;
      }
    },
    stepHazards(players,now,dt=0){
      const damage=[];
      const tamedTargets=this.tamedVariantTargets(now);
      this.batch21Hazards(players,now);
      this.stepScars(now);
      for (const h of this.hazards) {
        if(h.rushPhase&&this.byId(h.sourceId)?.phase!==h.rushPhase){h.until=0;continue;}
        // A warning that comes out of the body moves with it until it goes off; followActive keeps it attached during the attack too.
        if(h.followSource&&(h.followActive||now<=h.armAt)){const src=this.byId(h.sourceId);if(src){h.x=src.x+(h.followOffsetX||0);h.y=src.y+(h.followOffsetY||0);}}
        if (h.bomb && !h._blasted && now >= h.armAt && now <= h.until) {
          h._blasted = true;
          this.blasts.push({id:`b-${++this.sequence}`,x:h.x,y:h.y,r:h.r||56,at:now,kind:h.vfx,art:h.blastArt});
        }
        if (h.sweep&&now>=h.armAt) {
          h.sweptFrom=h.sweptTo||0;
          h.sweptTo=Math.min(1,(now-h.armAt)/Math.max(1,h.until-h.armAt));
        }
        if (h.damage>0&&!h.dot&&!h.tick&&h.kind!=='visual'&&!h.rest&&!h.marker&&h.armAt>now&&h.armAt-now<=400) {
          for (const p of players) {
            if (p.meta&&p.meta.telegraphGrazeRank>0&&this.playerHazardTouches(h,p,now)) {
              (h.grazeWatch||(h.grazeWatch=new Set())).add(String(p._id));
            }
          }
        }
        const weapon=bladeHazardType(h),from=weapon?now-dt*1000:now;
        if (!(h.damage>0||h.statusOnly)||now<h.armAt||from>h.until) continue;
        const endPose=weapon?hazardBladePose(h,1):null;
        const bladeReach=endPose?Math.hypot(endPose.radius+endPose.length/2,endPose.width/2):0;
        let bladePoses;
        for (const p of players) {
          const id=String(p._id);
          if (!h.tick&&h.hitIds.includes(id)||now<h.regripUntil&&h.regripIds.includes(id)) continue;
          if (endPose) {
            const box=playerHurtbox(p.x,p.y,p.r||25);
            if (!circleTouchesBox(h.x,h.y,bladeReach,box)) continue;
            bladePoses=bladePoses??hazardBladeSweep(h,from,now);
            if (!bladePoses.some(pose=>bladeTouchesBox(pose,box))) continue;
          } else if (!this.playerHazardTouches(h,p,now)) continue;
          if (this.batch21Trap(p,now)) continue;
          if (h.dot) {
            this.applyDot(id,`${h.sourceType}:burn`,h.damage,500,1600,now);
            this.markRevenge(id,h.sourceId,now,h,p);
            continue;
          }
          if (h.tick) {
            h.tickAt=h.tickAt||{};
            if (now<(h.tickAt[id]||0)) continue;
            h.tickAt[id]=now+(h.tickMs||250);
          }
          if (h.statusOnly) {
            this.markRevenge(id,h.sourceId,now,h,p);
            continue;
          }
          if (h.hitSlow) this.applySlow(p,h.hitSlow.factor,h.hitSlow.ms,now);
          if (h.root&&!(h.rootIds||(h.rootIds=[])).includes(id)) {h.rootIds.push(id);this.applySlow(p,ROOT_FACTOR,ROOT_MS,now);}
          const wallKb=h.bounceWall?(()=>{const nx=-Math.sin(h.angle),ny=Math.cos(h.angle),side=Math.sign((p.x-h.x)*nx+(p.y-h.y)*ny)||1;return this.attackKnockback(nx*side,ny*side,620);})():undefined;
          if (h.tick) {
            damage.push({id,amount:h.damage,source:h.poison?`${h.sourceType}:poison`:`${h.sourceType}:hazard`,sourceId:h.sourceId,...(wallKb?{knockback:wallKb}:{})});
            this.markRevenge(id,h.sourceId,now,h,p);
            continue;
          }
          h.hitIds.push(id);damage.push({id,amount:h.damage,source:`${h.sourceType}:hazard`,aoe:!weapon&&h.kind==='circle'&&h.until-h.armAt<=AOE_BURST_MS?{x:h.x,y:h.y,r:h.r}:undefined,
            knockback:wallKb||this.attackKnockback(p.x-h.x,p.y-h.y)});
          this.markRevenge(id,h.sourceId,now,h,p);
          if (h.trialOwner) {const owner=this.byId(h.trialOwner);if (owner) owner.trialFailed=true;}
          if (h.bleed) this.applyBleed(id,Math.max(2,Math.round(h.damage*.3)),now);
          if (h.once) h.until=0;
        }
        if (!h._grazeChecked&&h.grazeWatch&&h.grazeWatch.size&&now>=h.armAt) {
          h._grazeChecked=true;
          for (const id of h.grazeWatch) {
            const p=players.find(pl=>String(pl._id)===id);
            const rank=p&&p.meta&&p.meta.telegraphGrazeRank||0;
            if (!p||rank<=0) continue;
            const wasHit=h.hitIds?(Array.isArray(h.hitIds)?h.hitIds.includes(id):h.hitIds.has(id)):false;
            if (wasHit||this.playerHazardTouches(h,p,now)) continue;
            const st=this.attackState.get(id),sk=st&&st.sk;
            if (!st||!sk||!this.icd(sk,'telegraphGraze',2500,now)) continue;
            sk.grazeSpinUntil=now+3000;
            sk.grazeSpinBonus=[0,0.25,0.35,0.45][rank]||0;
            const ms=[0,1000,1500,2000][rank]||0;
            if (ms>0) {
              const mod=modifiers(p.augments);
              for (const sp of p.spells||[]) {
                if (!sp) continue;
                cooldownSync.shaveServerCooldown(st,sk,p,mod,sp,{ms},now,rules,V);
                sk.refunds.push({id:sp,ms,_serverApplied:true});
              }
            }
            this.blasts.push({id:`graze-${++this.sequence}`,x:p.x,y:p.y,r:55,at:now,kind:'graze',color:'#3ef0ad'});
          }
        }
        if (!h.until||!(h.damage>0)) continue;
        for (const ally of tamedTargets) {
          const id=ally._id;
          if (ally.hp<=0||h.hitIds.includes(id)||now<h.regripUntil&&h.regripIds.includes(id)) continue;
          if (endPose) {
            if ((ally.x-h.x)**2+(ally.y-h.y)**2>(bladeReach+ally.r)**2) continue;
            bladePoses=bladePoses??hazardBladeSweep(h,from,now);
            if (!bladePoses.some(pose=>bladeTouches(pose,ally.x,ally.y,ally.r))) continue;
          } else if (!this.hazardTouches(h,ally.x,ally.y,ally.r,now)) continue;
          if (h.tick||h.dot) {
            h.tickAt=h.tickAt||{};
            if (now<(h.tickAt[id]||0)) continue;
            h.tickAt[id]=now+(h.dot?500:h.tickMs||250);
          } else h.hitIds.push(id);
          this.damageTamedVariant(ally,h.damage,now,h);
          if (h.once) {h.until=0;break;}
        }
      }
      this.hazards=this.hazards.filter(h=>now<=h.until);
      return damage;
    },
    applyDot(playerId,source,tickDamage,everyMs,durationMs,now){
      const key=`${playerId}|${source}`,cur=this.bleeds.get(key);
      if (cur) {cur.damage=Math.max(cur.damage,tickDamage);cur.until=Math.max(cur.until,now+durationMs);}
      else this.bleeds.set(key,{id:playerId,source,damage:tickDamage,every:everyMs,nextAt:now+everyMs,until:now+durationMs});
    },
    applyBleed(playerId,tickDamage,now,source='hound:bleed'){
      this.applyDot(playerId,source,tickDamage,750,3050,now);
    },
    applyPoison(playerId,sourceType,damage,now,player){
      this.applyDot(playerId,`${sourceType.split(':')[0]}:poison`,damage,500,2000,now);
      if (player) player.poisonUntil=Math.max(player.poisonUntil||0,now+2000);
    },
    applySlow(player,factor,duration,now){
      const current=player.slowUntil>now?player.slowFactor??1:1;
      if (factor>current) return;
      player.slowFactor=factor;
      player.slowUntil=factor===current?Math.max(player.slowUntil||0,now+duration):now+duration;
    },
    playerDebuffs(player,now){
      const id=String(player._id),debuffs={};
      if (player.poisonUntil>now) debuffs.poison=player.poisonUntil;
      if (player.slowUntil>now&&player.slowFactor<1) debuffs.slow=player.slowUntil;
      if (player.sleepUntil>now) debuffs.sleep=player.sleepUntil;
      const dotDamage={};
      for (const dot of this.bleeds.values()) {
        if (dot.id!==id||dot.until<=now) continue;
        const kind=dot.source.slice(dot.source.lastIndexOf(':')+1);
        debuffs[kind]=Math.max(debuffs[kind]||0,dot.until);
        if (dot.nextAt>now&&dot.nextAt<dot.until) dotDamage[kind]=(dotDamage[kind]||0)+dot.damage;
      }
      if (Object.keys(dotDamage).length) debuffs.dotDamage=dotDamage;
      return Object.keys(debuffs).length?debuffs:undefined;
    },
    stepBleeds(players,now){
      const out=[],alive=new Set(players.map(p=>String(p._id)));
      for (const [key,b] of this.bleeds) {
        if (!alive.has(b.id)||now>=b.until) {this.bleeds.delete(key);continue;}
        if (now>=b.nextAt) {b.nextAt+=b.every;out.push({id:b.id,amount:b.damage,source:b.source});}
      }
      return out;
    },
    burn(e,by,damage,now,duration=3000,fromStatus=false,igniteEvery=0,inclusiveBurnEnd=false) {
      const caster=by&&this.playerInfo.get(by);
      if (igniteEvery&&caster&&modifiers(caster.augments).own.igniteLongFlame) duration+=V.igniteLongFlame.burnExtendMs;
      if (e.burnUntil>now&&e.igniteBy===by&&now>=(e.igniteBurstAt?.[by]||0)&&caster&&modifiers(caster.augments).own.igniteBurst) {
        const left=e.burnUntil-e.burnTick,gap=this.dotGap(e,e.burnBy,now);
        const ticks=e.inclusiveBurnEnd?Math.max(0,Math.floor(left/gap)+1):Math.max(0,Math.ceil(left/gap));
        const bursts=e.igniteBurstAt||(e.igniteBurstAt=Object.create(null));
        bursts[by]=now+V.igniteBurst.intervalMs;
        if (ticks>0&&e.burnDamage>0&&this.damageEnemy(e,e.burnDamage*ticks,by,{flags:{burn:true,aug:'igniteBurst'}},now)>0) {
          this.addRenderZone('igniteBurst','igniteBurst',e,now,240,{owner:by,look:'igniteBurst',r:e.r});
        }
        e.burnUntil=0;
        if (!(e.hp>0)) return;
      }
      if (!(e.burnUntil>now)) e.burnTick=now+1000;
      const sameIgnite=e.burnUntil>now&&e.igniteBy===by;
      if (!sameIgnite||!igniteEvery) e.reigniteHits=0;
      e.igniteBy=igniteEvery?by:null;
      e.inclusiveBurnEnd=inclusiveBurnEnd;
      e.igniteSpreadAt=igniteEvery?(sameIgnite?e.igniteSpreadAt:now+igniteEvery):0;
      e.burnUntil=now+duration;e.burnBy=by;e.burnDamage=Math.max(1,damage);e.emberGen=0;
      if (by&&e.skSlowUntil>now) this.batch33Thermal(e,by,now);
      if (!fromStatus&&by) this.batch21Status(e,{burn:true},now,by);
    },
    // A spent orb starts a shared refill timer for all missing slots.
    orbState(state,mod,now) {
      if (!mod.orbs) {state.orbs=null;return null;}
      let o=state.orbs;
      const regen=Math.round(mod.orbRegen/this.summonSpeedMult(mod,state.sk,now));
      if (!o||o.up.length!==mod.orbs) o=state.orbs={up:Array(mod.orbs).fill(true),nextAt:now+regen};
      o.regen=regen;
      const down=o.up.indexOf(false);
      if (down>=0&&now>=o.nextAt) {o.up[down]=true;o.nextAt=now+o.regen;}
      return o;
    },
    popOrb(state,orbs,index,now) {
      if (!orbs.up.includes(false)) orbs.nextAt=now+orbs.regen;
      orbs.up[index]=false;
      for (const key of state.touching.keys()) if (orbIndex(key.split('|')[0])===index) state.touching.delete(key);
    },
    fireOrb(player,state,mod,orbs,blades,base,now) {
      if (!mod.own.orbVolley||!orbs||now<orbs.nextAt||orbs.up.includes(false)) return;
      const spec=V.orbVolley;
      let target,range=spec.range;
      for (const enemy of this.enemies) {
        if (enemy.hp<=0||now<(enemy.invulnUntil||0)) continue;
        const distance=Math.hypot(enemy.x-player.x,enemy.y-player.y)-enemy.r;
        if (distance<range) {target=enemy;range=distance;}
      }
      if (!target) return;
      const reach=(player.r||25)+V.orb.orbit;
      let shot,distance=Infinity;
      for (let i=0;i<orbs.up.length;i++) {
        if (!orbs.up[i]) continue;
        const blade='orb-'+i,pose=blades.get(blade)?.at(-1);
        if (!pose) continue;
        const x=player.x-Math.sin(pose.sw_angle)*reach;
        const y=player.y-Math.cos(pose.sw_angle)*reach;
        const dx=target.x-x,dy=target.y-y,d=Math.hypot(dx,dy);
        if (d<distance) {shot={x,y,dx,dy};distance=d;}
      }
      if (!shot) return;
      const speed=spec.speed/(distance||1);
      const sumSize=this.summonSizeMult(mod,state.sk,now),sumDmg=this.summonDamageMult(mod,state.sk,now,target,String(player._id));
      this.projectiles.push({id:`s-${++this.sequence}`,owner:'player',sourceId:String(player._id),kind:'guardianOrb',
        x:shot.x,y:shot.y,vx:shot.dx*speed,vy:shot.dy*speed,r:V.orb.diameter/2*sumSize,
        damage:Math.max(1,Math.round(base*spec.power*sumDmg)),until:now+spec.flightMs});
      orbs.nextAt=now+orbs.regen;
    },
    stepOrbShot(shot,now,dt) {
      if (now>=shot.until) return;
      const dx=shot.vx*dt,dy=shot.vy*dt,lengthSq=dx*dx+dy*dy;
      let target,first=Infinity;
      for (const enemy of this.enemies) {
        if (enemy.hp<=0||now<(enemy.invulnUntil||0)) continue;
        const x=enemy.x-shot.x,y=enemy.y-shot.y,r=enemy.r+shot.r;
        const offset=x*x+y*y-r*r;
        let hit=0;
        if (offset>0) {
          const dot=x*dx+y*dy,disc=dot*dot-lengthSq*offset;
          if (!lengthSq||dot<=0||disc<0) continue;
          hit=(dot-Math.sqrt(disc))/lengthSq;
        }
        if (hit<=1&&hit<first) {target=enemy;first=hit;}
      }
      if (target) {
        const owner=shot.sourceId&&this.playerInfo.get(shot.sourceId),omod=owner&&modifiers(owner.augments);
        const marked=omod?.synergy?.summoner>=6&&target.commandMarkUntil>now&&target.commandMarkBy===shot.sourceId?1.35:1;
        const info={...(shot.crit?{forceCrit:true}:{}),...(shot.aug?{flags:{aug:shot.aug}}:{})};
        this.damageEnemy(target,Math.max(1,Math.round(shot.damage*marked)),shot.sourceId,{...info,impactX:shot.vx,impactY:shot.vy},now);
        shot.until=0;
      } else {shot.x+=dx;shot.y+=dy;}
    },
    // Lava left where a shot bounces. Optional limits: `lavaBouncesLeft` (only the first bounces leave lava), a gap in
    // time and distance from the shot's previous lava, and a per-source cap on live pools with the same `tag`.
    bounceLavaAt(s,c,now,force=false) {
      const L=s.bounceLava,left=s.lavaBouncesLeft;
      if (!force) {
        if (left!==undefined) s.lavaBouncesLeft=left-1;
        if (left!==undefined&&left<=0) return;
        if (L.debounceMs&&s.lastLavaAt!==undefined&&now-s.lastLavaAt<L.debounceMs) return;
        if (L.minDist&&s.lastLavaX!==undefined&&Math.hypot(c.x-s.lastLavaX,c.y-s.lastLavaY)<L.minDist) return;
      }
      const src=this.shotSource(s);
      if (L.tag&&L.cap) {
        const own=this.hazards.filter(h=>h.sourceId===src.id&&h.groundTag===L.tag&&h.until>now).sort((a,b)=>a.born-b.born);
        while (own.length>=L.cap) own.shift().until=0;
      }
      this.addHazard(src,{kind:'circle',x:c.x,y:c.y,r:L.r,armAt:now+L.arm,until:now+L.arm+L.last,damage:L.damage,tick:true,tickMs:400,fire:true,
        ...(L.tag?{groundTag:L.tag}:{})});
      s.lastLavaAt=now;s.lastLavaX=c.x;s.lastLavaY=c.y;
    },
    // An enemy shot stopped by the player: 반사 sends it back, otherwise it is gone.
    swatShot(s,id,origin,mod,base,now,normal) {
      this.reward(id).hits.push({id:s.id,x:s.x,y:s.y,damage:0,deflect:true});
      if (!mod.parry) {this.clearShot(s,id,now);return;}
      const st=this.attackState.get(id);
      if (st) this.onResolveBlock(id,this.sk(st),mod,now);
      s.crit=!!mod.own.deadlyReflect;
      let vx=-s.vx,vy=-s.vy;
      if (normal) {const dot=s.vx*normal.x+s.vy*normal.y;vx=s.vx-2*dot*normal.x;vy=s.vy-2*dot*normal.y;}
      this.reflectShot(s,id,now,mod,{vx:vx*V.parry.speed,vy:vy*V.parry.speed,damage:Math.round(base*V.parry.power),until:now+V.parry.flightMs,hitIds:[]});
      if (mod.own.aimedParry) s.aimedParry=V.aimedParry.maxHits;
    },
    // 반짝이는 파편: a shot meeting the player's sword throws shards at the two
    // nearest enemies, once per shot.
    shatterShot(s,id,base,now) {
      if (s.shardedBy===id) return;
      s.shardedBy=id;
      const at={x:s.x,y:s.y};
      this.enemies.filter(e=>e.hp>0&&Math.hypot(e.x-at.x,e.y-at.y)<V.shards.range+e.r)
        .sort((a,b)=>Math.hypot(a.x-at.x,a.y-at.y)-Math.hypot(b.x-at.x,b.y-at.y)).slice(0,V.shards.targets)
        .forEach(e=>this.damageEnemy(e,Math.max(1,Math.round(base*V.shards.power)),id,{flags:{aug:'shards',shard:true,fromX:at.x,fromY:at.y}},now));
    },
    // 반사 신경 1000%: a shot cut by the sword splits into fast shots that fly back at its shooter.
    reflexShot(s,id,base,now,mod) {
      const v=V.reflexSplit,from=this.byId(s.sourceId)||this.enemies.filter(e=>e.hp>0)
        .sort((a,b)=>Math.hypot(a.x-s.x,a.y-s.y)-Math.hypot(b.x-s.x,b.y-s.y))[0];
      this.reward(id).hits.push({id:s.id,x:s.x,y:s.y,damage:0,deflect:true});
      this.clearShot(s,id,now);
      const a=from?Math.atan2(from.y-s.y,from.x-s.x):Math.atan2(-(s.vy||0),-(s.vx||0));
      for (let i=0;i<v.count;i++) {
        const t=a+(i-(v.count-1)/2)*v.spread;
        this.projectiles.push({id:`s-${++this.sequence}`,owner:'player',sourceId:id,kind:'guardianOrb',x:s.x,y:s.y,vx:Math.cos(t)*v.speed,vy:Math.sin(t)*v.speed,r:10,
          damage:Math.max(1,Math.round(base*v.power)),until:now+v.flightMs,aug:'reflexSplit',crit:!!mod?.own.deadlyReflect});
      }
    },
    stepProjectiles(players,now,dt) {
      const damage=[];
      const tamedTargets=this.tamedVariantTargets(now);
      const shotBlockers=this.enemies.filter(e=>e.hp>0&&!(e.spawnUntil>now)&&TYPES[e.type].blocksShots);
      const betrayers=players.filter(p=>modifiers(p.augments).own.shotBetrayal),traitors=players.filter(p=>modifiers(p.augments).own.shotTreason),mirrors=new Set();
      for (const p of players) {const sk=this.attackState.get(String(p._id))?.sk;if (sk&&now<(sk.mirrorUntil||0)) mirrors.add(String(p._id));}
      if (betrayers.length) this.betrayShots(betrayers,now);
      const ironWalls=this.currentObstacles(now).some(o=>o.kind==='iron');
      for (const s of this.projectiles) {
        if(s.until<=0||s.until<=now&&!s.land)continue;
        if(s.kind==='guardianOrb'){this.stepOrbShot(s,now,dt);continue;}
        if (traitors.length&&s.owner==='enemy'&&s.until>now&&!s.unblockable&&s.kind!=='sickle'&&s.kind!=='clockhand'&&s.kind!=='wheel') this.treasonShot(s,traitors,now);
        if(s.recallBlade&&s.owner==='enemy'&&s.until>now){
          const owner=this.byId(s.sourceId);
          if(!owner){s.until=0;continue;}
          if(now>=s.recallAt){
            const dx=owner.x-s.x,dy=owner.y-s.y,d=Math.hypot(dx,dy);
            if(d<=owner.r+30+720*dt||now+50>=s.until){
              owner.angle=-Math.atan2(-dy,-dx)-Math.PI/2-(s.bladeOffset||0);
              s.until=0;continue;
            }
            if(!s.returning){s.returning=true;s.hitIds=[];}
            s.vx=dx/(d||1)*720;s.vy=dy/(d||1)*720;
          }
        }
        const frozen=s.frozenUntil>now;
        if (frozen) s.until+=dt*1000;
        const slow=s.owner==='enemy'?(frozen?0:this.chronoSlow(s.x,s.y,players)):1;
        // Sent with the shot so the client flies it at the slowed speed too.
        s.slow=slow;
        // Ease through zero velocity when the boomerang starts its return, then curve smoothly toward its owner.
        if((s.kind==='sickle'||s.kind==='clockhand')&&s.returnAt&&now>=s.returnAt){
          s.returnStart=s.returnAt;
          s.returnAt=0;s.outVx=s.vx;s.outVy=s.vy;s.outSpeed=Math.hypot(s.vx,s.vy)||340;
        }
        if(s.kind==='clockhand'){
          const src=this.byId(s.sourceId);
          if(!src){s.until=0;continue;}
          let grow=s.maxScale;
          if(s.returnAt){
            const span=Math.max(1,s.returnAt-(s.launchedAt??s.returnAt));
            const p=Math.min(1,Math.max(0,(now-(s.launchedAt??now))/span));
            grow=1+(s.maxScale-1)*p;
          }else if(s.returning){
            const d=Math.hypot(src.x-s.x,src.y-s.y);
            if(s.returnDist==null)s.returnDist=Math.max(1,d);
            const p=1-Math.min(1,Math.max(0,d/s.returnDist));
            const endScale=s.returnScale??.42;
            grow=s.maxScale-(s.maxScale-endScale)*p;
          }
          s.sizeScale=s.baseScale*grow;
          s.r=s.baseR*s.sizeScale;
        }
        if(s.returnStart!=null){
          const t=Math.min(1,Math.max(0,(now-s.returnStart)/300)),k=t*t*(3-2*t);
          const src=this.byId(s.sourceId);
          const spd=(s.outSpeed||340)*(s.returnSpeed||1.4);
          let retVx,retVy;
          if(src){
            const dx=src.x-s.x,dy=src.y-s.y,d=Math.hypot(dx,dy)||1;
            retVx=dx/d*spd;retVy=dy/d*spd;
          }else{
            const d=Math.hypot(s.outVx,s.outVy)||1;
            retVx=-s.outVx/d*spd;retVy=-s.outVy/d*spd;
          }
          if(t<1){
            s.vx=s.outVx*(1-k)+retVx*k;
            s.vy=s.outVy*(1-k)+retVy*k;
          }else{
            s.vx=retVx;s.vy=retVy;
          }
          if(k>=0.5&&!s.returning){
            s.returning=true;s.hitIds=[];
          }
          if(s.returning&&src){
            const d=Math.hypot(src.x-s.x,src.y-s.y),step=Math.hypot(s.vx,s.vy)*dt*slow;
            const catchR=s.kind==='clockhand'?Math.max(24,step*0.75):Math.max(10,step*0.75);
            if(d<=catchR){s.until=0;src.unarmed=false;continue;}
          }
        }
        if (s.owner==='enemy'&&s.homing>0&&players.length&&now>=(s.homingAt??-Infinity)&&now<(s.homingUntil??Infinity)) {
          const target=players.reduce((b,p)=>Math.hypot(p.x-s.x,p.y-s.y)<Math.hypot(b.x-s.x,b.y-s.y)?p:b);
          const curA=Math.atan2(s.vy,s.vx),wantA=Math.atan2(target.y-s.y,target.x-s.x),spd=Math.hypot(s.vx,s.vy)||240;
          const diff=Math.atan2(Math.sin(wantA-curA),Math.cos(wantA-curA));
          const nextA=curA+Math.max(-s.homing*dt,Math.min(s.homing*dt,diff));
          s.vx=Math.cos(nextA)*spd;s.vy=Math.sin(nextA)*spd;
        }
        if (s.kind==='sabreWave'&&s.turnMs) {
          // A catchable blade flies home to its thrower wherever it stands and ends in its hand.
          const src=s.catchable&&s.owner==='enemy'?this.byId(s.sourceId):null;
          const homeX=src?src.x-s.x:0,homeY=src?src.y-s.y:0,homeD=Math.hypot(homeX,homeY);
          if (s.homeward&&s.owner==='enemy') {
            if (src) {
              const spd=Math.hypot(s.outVx,s.outVy)*(s.returnSpeed||1);
              if (homeD<=Math.max(src.r*.5,spd*dt*slow)) {s.until=0;continue;}
              s.vx=homeX/homeD*spd;s.vy=homeY/homeD*spd;
            } else s.until=Math.min(s.until,now+900);
          }
          if (s.returnAt&&now>=s.returnAt) {s.returnAt=0;s.turnStart=now;s.turnFrom=s.turnAim=Math.atan2(s.vy,s.vx);s.outVx=s.vx;s.outVy=s.vy;s.until+=s.turnMs;s.turnHit=false;}
          if (s.turnStart!=null) {
            const t=Math.min(1,(now-s.turnStart)/s.turnMs),k=t*t*(3-2*t),back=1-k*(1+(s.returnSpeed||1));
            s.vx=s.outVx*back;s.vy=s.outVy*back;s.turnSpin=3*Math.PI*k;
            if (src&&homeD>1) {
              const spd=Math.hypot(s.outVx,s.outVy)*(s.returnSpeed||1)*k,bend=Math.atan2(homeY,homeX)-s.turnFrom-Math.PI;
              s.vx=s.outVx*(1-k)+homeX/homeD*spd;s.vy=s.outVy*(1-k)+homeY/homeD*spd;
              s.turnAim=s.turnFrom+Math.atan2(Math.sin(bend),Math.cos(bend))*k;
            }
            if (k>=.5&&!s.turnHit) {s.turnHit=true;s.hitIds=[];}
            if (t>=1) {s.turnStart=null;s.turnAim=undefined;s.turnSpin=0;s.homeward=!!s.catchable;}
          }
        }
        if (s.kind!=='sickle'&&s.kind!=='clockhand'&&!s.turnMs&&s.returnAt&&now>=s.returnAt) {const mult=s.returnSpeed||1;s.returnAt=0;s.vx=-s.vx*mult;s.vy=-s.vy*mult;s.hitIds=[];}
        const prevX=s.x,prevY=s.y;
        const wallRule=s.owner==='enemy'?this.shotWallRule(s,ironWalls):null;
        if (wallRule) {
          const moved=this.advanceShot(s.x,s.y,s.vx,s.vy,s.r,dt*slow,now,wallRule);
          s.x=moved.x;s.y=moved.y;s.vx=moved.vx;s.vy=moved.vy;
          for (const c of moved.contacts) {
            if (!c.bounced) {if (s.bounceLava) this.bounceLavaAt(s,c,now,true);if (s.strip?.fx==='forgeFlameBand') {s.strip.fx='rollerScorch';s.strip.cooledAt=now;}s.until=0;break;}
            s.hitIds=[];
            if (wallRule.wheel) {this.wheelStrip(s,now,c);this.startWheelPass(s,c.x,c.y,now);continue;}
            s.bouncesLeft--;
            if (s.bounceLava) this.bounceLavaAt(s,c,now);
          }
          if (s.until===0) continue;
        } else {s.x+=s.vx*dt*slow;s.y+=s.vy*dt*slow;}
        if (s.rTo&&s.rFrom!=null&&s.born!=null&&s.until>s.born) {
          const k=Math.max(0,Math.min(1,(now-s.born)/(s.until-s.born)));
          s.r=s.rFrom+(s.rTo-s.rFrom)*k;
        }
        if (s.kind==='wheel'&&s.owner==='enemy') this.wheelStrip(s,now);
        if (mirrors.size&&s.owner==='player'&&!s.mirrored&&mirrors.has(String(s.sourceId))) this.mirrorShot(s);
        if (s.rollDrag) {
          const drag=Math.exp((s.launchAt||s.spinDownAt?-8:-1.5)*dt);s.vx*=drag;s.vy*=drag;
        }
        // A roller wheel pauses, telegraphs a new arrow toward the nearest player, and rolls again.
        if (s.owner==='enemy'&&s.pauseAt&&now>=s.pauseAt) {
          s.pauseAt=0;
          if (s.strip?.fx==='forgeFlameBand') {s.strip.fx='rollerScorch';s.strip.cooledAt=now;}
          const target=players.reduce((best,p)=>Math.hypot(p.x-s.x,p.y-s.y)<Math.hypot(best.x-s.x,best.y-s.y)?p:best);
          const dx=target.x-s.x,dy=target.y-s.y,d=Math.hypot(dx,dy)||1;
          s.reaimX=dx/d;s.reaimY=dy/d;
          s.telegraphHazard=this.addHazard(this.shotSource(s),{kind:'line',x:s.x,y:s.y,angle:Math.atan2(dy,dx),length:240,width:WHEEL_STRIP_WIDTH,armAt:now+450,until:now+450,telegraph:true,arrow:true});
          s.launchAt=s.telegraphHazard.armAt;
        }
        if (s.telegraphHazard&&s.launchAt) {
          s.telegraphHazard.x=s.x;s.telegraphHazard.y=s.y;
        }
        if (s.owner==='enemy'&&s.launchAt&&now>=s.launchAt) {
          s.launchAt=0;s.telegraphHazard=null;s.vx=s.reaimX*380;s.vy=s.reaimY*380;s.hitIds=[];this.startWheelPass(s,s.x,s.y,now);
          s.rollsLeft=(s.rollsLeft||1)-1;
          if (s.rollsLeft>0) s.pauseAt=now+700;
          else {s.restAt=now+800;s.until=now+WHEEL_SPIN_DOWN_MS+1000;}
        }
        if (s.owner==='enemy'&&s.restAt&&now>=s.restAt) {
          s.restAt=0;
          s.spinDownAt=now;
          s.stopAt=now+WHEEL_SPIN_DOWN_MS;
          s.until=s.stopAt+100;
          if (s.strip?.fx==='forgeFlameBand') {s.strip.fx='rollerScorch';s.strip.cooledAt=now;}
          s.strip=null;s.passX=null;
        }
        if (s.owner==='enemy'&&s.stopAt&&now>=s.stopAt) {
          s.stopAt=0;
          if (Math.abs(s.x)<3000&&Math.abs(s.y)<3000) {
            const parent=this.byId(s.sourceId)||{id:s.sourceId,level:s.sourceLevel??this.threatLevel,power:s.variantPower||1};
            const obs=this.spawnPart(parent,'rollerWheel',{x:s.x,y:s.y},now);
            obs.keepAfterParent=true;
            obs.spawnAt=0;obs.spawnUntil=0;obs.spawnReadyAt=0;
          }
          s.until=0;continue;
        }
        // Pillars and debris stop enemy shots (debris takes damage from blocked cannonballs/shots).
        if(s.kind==='sickle')s.spinAngle=(now/80)%(Math.PI*2);
        if(s.kind==='clockhand')s.spinAngle=s.spinFrom+(now-s.launchedAt)/s.spinMs;
        const blade=shotBladePose(s);
        const travel=blade&&s.kind!=='sickle'&&s.kind!=='clockhand'?(s.x-prevX)*Math.cos(blade.heading)+(s.y-prevY)*Math.sin(blade.heading):0;
        const prop=s.kind==='cannonball'?'breakwater':s.kind==='spark'?'iron':s.kind==='glass'&&s.r<15?'cocoon':null;
        const hitTime=(target,radius)=>firstCircleHit(prevX,prevY,s.x,s.y,target.x,target.y,radius+s.r);
        const touches=(target,radius)=>blade?bladeTouches(blade,target.x,target.y,radius,travel):
          prop?hitTime(target,radius)!==null:Math.hypot(target.x-s.x,target.y-s.y)<radius+s.r;
        const playerHitTime=box=>firstCircleBoxHit(prevX,prevY,s.x,s.y,s.r,box);
        const blocker=s.owner==='enemy'&&s.kind!=='wheel'&&this.projectileBlocker(prop,shotBlockers,touches,hitTime,players,playerHitTime);
        if (blocker) {
          if(blocker.type==='debris'){
            const amount=s.kind==='cannonball'?blocker.hp:Math.max(1,Math.round(s.damage||10));
            this.damageEnemy(blocker,amount,null,{},now);
          }else if(blocker.type&&s.kind==='cannonball')blocker.hp-=Math.max(1,Math.round(s.damage||10));
          s.until=0;continue;
        }
        // Seeds and frost orbs that land unswatted become hazards where they land.
        if (s.land&&s.owner==='enemy'&&s.until>0&&now+50>=s.until) {
          const {arm=0,last,maxTraps,...field}=s.land;
          if (maxTraps) {
            const active=this.hazards.filter(h=>h.sourceId===s.sourceId&&h.art===field.art&&h.until>now);
            if (active.length>=maxTraps) active[0].until=0;
          }
          this.addHazard(this.shotSource(s),{...field,x:s.x,y:s.y,armAt:now+arm,until:now+last});
          s.until=0;continue;
        }
        if (s.bounceLava&&s.owner==='enemy'&&s.until>0&&now+50>=s.until) {
          this.bounceLavaAt(s,{x:s.x,y:s.y},now,true);
          s.until=0;continue;
        }
        if (s.owner==='enemy') {
          if (s.magnet||!(s.damage>0)) continue;
          // Anomaly 9 friendly-fire: enemy shots can hit other enemies near a glitched player.
          const glitchedPlayer=players.find(p=>{const st=this.attackState.get(String(p._id));return st&&st.sk&&now<(st.sk.synRealityGlitchUntil||0)&&Math.hypot(p.x-s.x,p.y-s.y)<850;});
          if (glitchedPlayer) {
            s.hitIds=s.hitIds||[];
            let hitAlly=false;
            for (const e of this.enemies) {
              if (e.hp<=0||e.spawnUntil>now||e.id===s.sourceId||s.hitIds.includes(e.id)||!touches(e,e.r)) continue;
              s.hitIds.push(e.id);
              this.damageEnemy(e,Math.max(1,Math.round(s.damage*1.5)),String(glitchedPlayer._id),{flags:{aug:'synAnomalyInfight',shock:true}},now);
              hitAlly=true;
              if (!s.pierce) {s.until=0;break;}
            }
            if (hitAlly&&!s.pierce) continue;
          }
          for (const p of players) {
            const box=playerHurtbox(p.x,p.y,p.r||25);
            const hit=blade?bladeTouchesBox(blade,box,travel):prop?playerHitTime(box)!==null:circleTouchesBox(s.x,s.y,s.r,box);
            if (!hit) continue;
            const id=String(p._id);
            if (s.tick) {
              s.tickAt=s.tickAt||{};
              if (now<(s.tickAt[id]||0)) continue;
            } else if (s.pierce&&s.hitIds&&s.hitIds.includes(id)) continue;
            if (this.batch35ShotPass(p,id,s,now)) continue;
            if (this.canReceiveHit(id,now)) {
              damage.push({id,amount:s.damage,source:s.sourceType||'shot',sourceId:s.sourceId,shot:s,
                knockback:this.attackKnockback(s.vx,s.vy,s.knockback)||this.attackKnockback(p.x-s.x,p.y-s.y,s.knockback)});
              this.markRevenge(id,s.sourceId,now,s,p);
              if (s.kind==='sickle') this.applyBleed(id,Math.max(2,Math.round(s.damage*.3)),now,'sickler:bleed');
              // A wheel slows the player: the client multiplies movement by slowFactor while slowUntil is in the future.
              if (s.kind==='wheel'||s.kind==='slag') this.applySlow(p,WHEEL_SLOW_FACTOR,WHEEL_SLOW_MS,now);
              if (s.tick) {s.tickAt=s.tickAt||{};s.tickAt[id]=now+(s.tickMs||250);}
              else if (s.pierce) {s.hitIds=s.hitIds||[];s.hitIds.push(id);}
            }
            if (!s.pierce&&!s.tick) {s.until=0;break;}
          }
          if (s.until<=now) continue;
          for (const ally of tamedTargets) {
            if (ally.hp<=0||!touches(ally,ally.r)) continue;
            if (s.tick) {
              s.tickAt=s.tickAt||{};
              if (now<(s.tickAt[ally._id]||0)) continue;
              s.tickAt[ally._id]=now+(s.tickMs||250);
            } else if (s.hitIds?.includes(ally._id)) continue;
            const speed=Math.hypot(s.vx,s.vy)||1;
            this.damageTamedVariant(ally,s.damage,now,{id:s.id,nx:s.vx/speed,ny:s.vy/speed});
            if (!s.pierce&&!s.tick) {s.until=0;break;}
            if (!s.tick) {s.hitIds=s.hitIds||[];s.hitIds.push(ally._id);}
          }
        } else {
          s.hitIds=s.hitIds||[];
          const targets=s.aimedParry
            ? this.enemies.filter(e=>e.hp>0&&!(e.spawnUntil>now)&&!s.hitIds.includes(e.id))
              .map(e=>({e,at:hitTime(e,e.r)})).filter(row=>row.at!==null)
              .sort((a,b)=>a.at-b.at).map(row=>row.e)
            : this.enemies;
          for (const e of targets) {
            if (s.aimedParry&&s.hitIds.length>=s.aimedParry) break;
            if (e.hp<=0||e.spawnUntil>now||s.hitIds.includes(e.id)||(!s.aimedParry&&!touches(e,e.r))) continue;
            s.hitIds.push(e.id);
            this.damageEnemy(e,s.damage,s.sourceId,
              {impactX:s.vx,impactY:s.vy,...(s.crit?{forceCrit:true}:{}),flags:{deflect:true}},now);
          }
          if (s.aimedParry&&s.hitIds.length>=s.aimedParry) s.until=0;
        }
      }
      this.projectiles=this.projectiles.filter(s=>{
        const keep=now<s.until&&Math.abs(s.x)<3000&&Math.abs(s.y)<3000;
        if (!keep&&s.kind==='wheel'&&s.owner==='enemy'&&s.strip?.fx==='forgeFlameBand') {s.strip.fx='rollerScorch';s.strip.cooledAt=now;}
        return keep;
      });
      const orbEvents=this.stepOrbs(players,dt,now);
      const resolved=this.decoyDamage(damage,now);
      return orbEvents.length?resolved.concat(orbEvents):resolved;
    },
    projectileBlocker(kind,bodies,touches,hitTime,players,playerHitTime){
      if(!kind)return bodies.find(e=>e.hp>0&&touches(e,e.r));
      let entry=Infinity,blocker=null;
      const consider=o=>{
        const t=hitTime(o,o.r);
        if(t!==null&&t<entry){entry=t;blocker=o;}
      };
      for(const o of this.bossRing?.obstacles||[])if(o.kind===kind&&!o.regenAt)consider(o);
      for(const o of bodies)if(o.hp>0)consider(o);
      if(blocker&&players.some(p=>{
        const t=playerHitTime(playerHurtbox(p.x,p.y,p.r||25));
        return t!==null&&t<entry;
      }))return null;
      return blocker;
    },
    // One strip per straight stretch, stretched every step so fire sits under the wheel as it rolls.
    // Both ends reach out by the wheel radius, so the round ends of consecutive strips meet in one rounded corner.
    wheelStrip(s,now,at=s){
      if (s.passX==null) return;
      const dx=at.x-s.passX,dy=at.y-s.passY,rolled=Math.hypot(dx,dy);
      if (!s.strip) {
        if (rolled<1) return;
        const src=this.shotSource(s),angle=Math.atan2(dy,dx);
        s.strip=this.addHazard(src,{kind:'line',x:s.passX-dx/rolled*s.r,y:s.passY-dy/rolled*s.r,angle,length:rolled+s.r*2,width:WHEEL_STRIP_WIDTH,armAt:now,until:now+WHEEL_STRIP_MS,
          damage:this.outgoing(src,WHEEL_STRIP_TICK*(src.power||1),now),tick:true,tickMs:400,dot:true,fire:true,art:'forgeFlame',fx:'forgeFlameBand',fixedLength:true,roundEnds:true});
      } else if (s.strip.until>=now) {
        s.strip.length=rolled+s.r*2;s.strip.until=now+WHEEL_STRIP_MS;
      }
    },
    startWheelPass(s,x,y,now=this.lastTime??0){if (s.strip?.fx==='forgeFlameBand') {s.strip.fx='rollerScorch';s.strip.cooledAt=now;}s.passX=x;s.passY=y;s.strip=null;},
  });
}
module.exports = {install};
