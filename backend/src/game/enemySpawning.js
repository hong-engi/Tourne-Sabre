const {META,threatStartMs,pveWaveMs,xpForLevel,worldLimit,PVE_DIFFICULTIES,LOOT_WEAPON,lootWeaponOf}=require('../../../frontend/src/gameRules');
const contracts=require('./contracts');
const bestiary=require('./bestiary');
const {GIANT}=require('./variants');
const {compactObj}=require('./enemySnapshot');
const FIELD_EVENTS=['rush','convoy','blood','ward'];
const FIELD_EVENT_ENEMIES=['stalker','mite','leech','flea'];
// 필드 이벤트 수치. 시간은 ms, 거리는 월드 픽셀.
const FIELD_FX={
  convoy:{durationMs:14000,speed:125,r:34,escorts:4,escortType:'stalker',hitEveryMs:300,shardsPerHit:1,maxHits:18,rewardShards:6},
  rush:{durationMs:20000,inner:560,outer:740,goal:[20,26],waves:4,waveEveryMs:3500,variantShare:.45,rewardShards:10,rewardSeals:1,rewardXp:.3},
  blood:{durationMs:20000,r:56,holdMs:2000,costPct:.2},
  ward:{durationMs:25000,r:150,lure:900,holdMs:8000,waves:2,attackersPerWave:7,attackRing:460,dollHpPerPower:180,rewardShards:12,rewardSeals:1},
};
// 검이 도는 고리: 몸에서 검 뿌리까지(inner)와 검 끝까지(outer). 최근 기본 검 자세로 잰다.
function bladeReach(player){
  const poses=Array.isArray(player.poses)?player.poses:[];
  for (let i=poses.length-1;i>=0;i--) {
    const q=poses[i];
    if (q&&(q.blade==null||q.blade==='main')&&Number.isFinite(q.sw_r)&&Number.isFinite(q.sw_h)) return {inner:q.sw_r,outer:q.sw_r+q.sw_h};
  }
  if (Number.isFinite(player.sw_r)&&Number.isFinite(player.sw_h)) return {inner:player.sw_r,outer:player.sw_r+player.sw_h};
  return {inner:30,outer:200};
}
const ENEMY_SPAWN_FX_MS=700;
const ENEMY_SPAWN_IDLE_MS=500;
// Leash: beyond LEASH_FROM an ordinary enemy is moved to LEASH_TO..+LEASH_SPREAD from the player.
const LEASH_FROM={pve:1150,pvp:1400},LEASH_TO=820,LEASH_SPREAD=100,LEASH_MIN=700;
// PvE pressure (playtest 2026-12-01: "you can just run away"). Ordinary
// enemies move REGULAR_PACE times their listed speed, and ones left behind
// speed up with distance (CATCHUP_FROM -> x CATCHUP_MAX at +CATCHUP_SPAN),
// never faster than CATCHUP_CAP unless their own speed already is.
const REGULAR_PACE=1.2,CATCHUP_FROM=450,CATCHUP_SPAN=450,CATCHUP_MAX=2,CATCHUP_CAP=380;
const RING_WAVE_EVERY_MS=30000,RING_WAVE_FIRST_MS=15000,RING_WAVE_LEAD_MS=1000,RING_WAVE_R=470,RING_WAVE_SIZE=6,RING_WAVE_GAP=2;
// Crowd spreading for ordinary PvE enemies. Each one keeps a fixed flank side
// and slants its chase by up to FLANK_MAX radians while far (fading to a
// straight line by FLANK_FADE_DIST) so a pack arrives from different angles
// instead of single file. Neighbours closer than SEPARATE_GAP x (sum of radii)
// push each other apart with up to SEPARATE_PUSH x speed; a heavy pile-up
// (SEPARATE_ESCAPE) lets the squeezed enemy slip sideways out of it.
const FLANK_MAX=.55,FLANK_NEAR=140,FLANK_FADE_DIST=520;
const SEPARATE_GAP=1.8,SEPARATE_PUSH=.9,SEPARATE_CELL=120;
// Share of random spawns placed ahead of a moving player (within +-RUN_AHEAD_DEG).
const RUN_AHEAD_CHANCE=.6,RUN_AHEAD_DEG=70;
// Steering roles (fixed per enemy id). 'lead' heads for where the player will
// be in LEAD_MIN_S..LEAD_MAX_S, 'pincer' for the side of the player away from
// the pack's centre, the rest chase directly. A player circling to shave a
// trailing pack runs into the leads and pincers instead of gathering one blob.
// Both blend back to a straight chase inside ROLE_NEAR (+ROLE_FADE).
const ROLE_LEAD_SHARE=.3,ROLE_PINCER_SHARE=.25,LEAD_MIN_S=.35,LEAD_MAX_S=.9,PINCER_RING=170,PINCER_MIN_PACK=3,ROLE_NEAR=110,ROLE_FADE=140,STEER_PACK_R=750;
// At most ATTACK_SLOT_SHARE of the ordinary enemies (never fewer than
// ATTACK_SLOT_MIN) may be winding up or attacking at once; the rest wait, so a
// gathered pack attacks in a ripple instead of one predictable volley.
const ATTACK_SLOT_SHARE=.4,ATTACK_SLOT_MIN=3;
// When living enemies sit mostly on one side of the player (mean resultant of
// their bearings >= CLUMP_SPREAD), new spawns usually come from the far side.
const CLUMP_SPREAD=.55,CLUMP_MIN=4,CLUMP_FLIP_CHANCE=.7,CLUMP_FLIP_DEG=55;
const DEBUG_LEAD_MS=3000;
const firstLevelForThreat=level=>Math.max(1,2*level-1);

// See PVE_ROADMAP.md for the observed opening and the assumptions used for later waves.
const PVE_LEVEL_ESTIMATES=[[1,1],[2,3],[3,6],[4,7.5],[5,9],[10,16],[15,24],[20,33]];
const PVE_LATE_XP_PER_THREAT=1.8*(xpForLevel(34)-xpForLevel(33));
function expectedPveLevel(threat) {
  const upper=PVE_LEVEL_ESTIMATES.findIndex(([step])=>step>=threat);
  if (upper===0) return 1;
  if (upper>0) {
    const [fromStep,fromLevel]=PVE_LEVEL_ESTIMATES[upper-1];
    const [toStep,toLevel]=PVE_LEVEL_ESTIMATES[upper];
    return fromLevel+(toLevel-fromLevel)*(threat-fromStep)/(toStep-fromStep);
  }
  const xp=xpForLevel(33)+(threat-20)*PVE_LATE_XP_PER_THREAT;
  let level=33;
  while (level<1000&&xpForLevel(level+1)<=xp) level++;
  return Math.min(1000,level+(xp-xpForLevel(level))/(xpForLevel(level+1)-xpForLevel(level)));
}
const REGULAR_DAMAGE=.8;
// Geometric interpolation keeps the relative increase steady between boss milestones.
const PVE_STRENGTH=[
  [1,1,1],
  [5,1.5,1.64],
  [10,2.6,2],
  [15,4.4,2.6],
  [20,6,3.25],
  [40,12,4.55],
];
function pveStrength(level) {
  for (let i=1;i<PVE_STRENGTH.length;i++) {
    const [end,hp,damage]=PVE_STRENGTH[i];
    if (level>end) continue;
    const [start,baseHp,baseDamage]=PVE_STRENGTH[i-1];
    const fraction=(level-start)/(end-start);
    return {hp:baseHp*Math.pow(hp/baseHp,fraction),damage:baseDamage*Math.pow(damage/baseDamage,fraction)};
  }
  const ratio=level/40;
  return {hp:12*Math.pow(ratio,.8),damage:4.55*Math.sqrt(ratio)};
}
function pveCombatRamp(level) {
  const progress=Math.max(0,Math.min(1,(level-4)/(15-4)));
  return {hp:Math.pow(6,progress),attack:Math.pow(4,progress),move:Math.pow(3,progress)};
}
function threatScale(level,mode='pvp') {
  const n=Math.max(0,level-1);
  const speed=Math.min(1.35,1+.03*n);
  if (mode==='pve') {
    const {hp,damage}=pveStrength(level);
    const eliteHp=hp-(hp-1)*.2;
    const ramp=pveCombatRamp(level);
    return {
      hp:hp*ramp.hp,eliteHp:eliteHp*ramp.hp,
      power:damage*ramp.attack/REGULAR_DAMAGE,elitePower:damage*ramp.attack,
      speed,move:ramp.move,
    };
  }
  // Regular enemies' base HP is 75% of the old values and their base damage
  // REGULAR_DAMAGE (80%) of the old values, so the threat-1 multipliers are
  // exactly 1. The curves below are the old ones divided by those factors, so
  // every threat keeps the same real numbers as before. Elites and bosses use
  // the old curves unchanged (elitePower).
  const early=Math.min(n,4),late=Math.max(0,n-4);
  return {
    hp:(1+.2*early+.35*late)/.75,
    eliteHp:1+.1*early+.18*late,
    power:(1+.16*early+.2*late)/REGULAR_DAMAGE,
    elitePower:1+.16*early+.2*late,
    speed,
  };
}

function pveRegularXpScale(threat) {
  return (threat===3||(threat>=4&&(threat-4)%5===4))?0:1+.18*Math.max(0,threat-4);
}
function enemyXp(spec,threat,mode) {
  if (spec.tier!=='elite'&&spec.tier!=='boss') {
    return Math.round(spec.xp*(mode==='pve'?pveRegularXpScale(threat):1));
  }
  if (spec.tier==='boss') return 0;
  const baseLevel=5;
  const encounterLevel=mode==='pve'?Math.min(firstLevelForThreat(threat),Math.floor(expectedPveLevel(threat))):firstLevelForThreat(threat);
  const level=Math.max(baseLevel,encounterLevel);
  const cost=xpForLevel(level+1)-xpForLevel(level);
  const baseCost=xpForLevel(baseLevel+1)-xpForLevel(baseLevel);
  const xp=Math.round(spec.xp*cost/baseCost);
  return mode==='pve'&&!spec.miniboss?Math.max(1,Math.round(xp*.35)):xp;
}
// Spawning cadence for a threat level (also used by tests and ENEMIES.md).
// Hard ceiling on ordinary enemies alive at once: past this the screen is too
// busy to read, so strength comes from threat scaling and elites instead.
const MAX_ENEMIES=34;
// 로비 배경 전투의 동시 등장 상한.
const LOBBY_MAX_ENEMIES=10;
const LOBBY_SWORD_HP_RATE=.1;
function spawnPlan(level,players=1,mode='pvp'){
  if (mode==='pve') return {cap:level>=4?Math.min(14,8+2*players):Math.min(12,6+2*players),interval:1000,pack:1};
  const n=Math.max(0,level-1);
  const pack=level<=2?1:level<=6?2:3;
  return {cap:Math.min(MAX_ENEMIES,6+players*2+2*n),interval:1000,pack};
}
function install(EnemyArena, ctx) {
  const {TYPES,clampWorld}=ctx;
  Object.assign(EnemyArena.prototype, {
    scatterPos(x,y,minR=8,maxR=28,pad=12) {
      const a=this.random()*Math.PI*2;
      const d=minR+this.random()*Math.max(0,maxR-minR);
      return {x:Math.round(clampWorld(x+Math.cos(a)*d,this.mode,pad)),y:Math.round(clampWorld(y+Math.sin(a)*d,this.mode,pad))};
    },
    dropOrb(x,y,xp,tierBonus=0) {
      if (!(xp>0)) return null;
      if (this.orbs.length>=250) {
        const ref=this.lastPlayers[0]||{x:0,y:0};
        let far=this.orbs[0],farD=-1;
        for (const o of this.orbs) {
          if (o.kind==='capture'||o.kind==='chest'||o.kind==='augment') continue;
          const d=(o.x-ref.x)**2+(o.y-ref.y)**2;
          if (d>farD) {farD=d;far=o;}
        }
        if (far) {far.xp+=xp;far.r=Math.min(14,Math.max(far.r,11));far.kind=this.orbKind(far.xp,tierBonus);return far;}
      }
      const kind=this.orbKind(xp,tierBonus);
      const r=xp>=70?11:xp>=30?8:6;
      const orb={id:`o-${++this.sequence}`,kind,x:Math.round(x),y:Math.round(y),r,xp,born:this.lastTime??0};
      this.gemRoll(orb);
      this.orbs.push(orb);
      return orb;
    },
    orbKind(xp,tierBonus=0){
      const kinds=['chip','gem','super','elite'];
      const base=xp>=70?2:xp>=30?1:0;
      return kinds[Math.min(kinds.length-1,base+Math.max(0,tierBonus|0))];
    },
    collectOrb(id,pid) {
      const idx=this.orbs.findIndex(o=>o.id===id&&o.kind!=='capture'&&(!o.owner||o.owner===String(pid)));
      if (idx<0) return null;
      return this.orbs.splice(idx,1)[0];
    },
    // 전리품 무기: 정예가 확률로(전리품 무기고면 반드시) 무기를 떨어뜨린다. 주운 사람만 쓴다.
    dropLootWeapon(e,killer,mod,now) {
      if (!killer||e.tier!=='elite'||e.part||this.orbs.length>=260) return;
      if (!mod.own.lootArsenal&&this.random()>=LOOT_WEAPON.dropChance) return;
      const at=this.scatterPos(e.x,e.y,10,Math.min(52,Math.max(28,(e.r||16)+12)),16);
      this.orbs.push({id:`lw-${++this.sequence}`,kind:'weapon',weapon:lootWeaponOf(e.type),owner:String(killer._id),x:at.x,y:at.y,r:16,xp:0,born:now});
    },
    takeLootWeapon(pid,weapon) {
      const now=this.lastTime??Date.now(),st=this.attackState.get(String(pid)),sk=st&&st.sk;
      if (!sk) return;
      sk.loot=(sk.loot||[]).filter(x=>now<x.until);
      if (sk.loot.length>=LOOT_WEAPON.max) sk.loot.shift();
      sk.loot.push({weapon,until:now+LOOT_WEAPON.durationMs});
    },
    dropShardOrb(e,killer,encounterComplete,now) {
      if (this.mode!=='pve'||!e||e.part||!killer||killer.tutorial||killer.dps) return;
      if (e.type==='leech'||e.type==='chick'||e.type==='mite'||e.heraldSpawn) return;
      const diff=this.difficulty||'normal';
      const dDrop=META.DIFFICULTY_DROPS[diff]||META.DIFFICULTY_DROPS.normal;
      const meta=killer.meta&&killer.meta.enabled?killer.meta:null;
      const contractMult=(diff!=='easy'&&meta)?meta.contractRewardMult||1:1;
      const shardBonus=meta?1+(meta.globalShardBonus||0):1;
      const chainActive=!!(e.variantChain&&now<=e.variantChain.until&&meta&&meta.variantChainRank>0);
      const chainEssenceMult=chainActive?(1+meta.variantChainRank*0.33):1;
      let shards=0,seals=0,essences=0,blitzBonusShards=0;
      let autoCollectAt=0;

      if (e.tier==='boss'&&encounterComplete) {
        const bossIndex=Math.max(1,Math.round((e.level||5)/5));
        shards=Math.min(35,15+5*(bossIndex-1));
        const baseSeal=bossIndex>=3?2:1;
        seals=dDrop.bossSealFixed!=null?dDrop.bossSealFixed:baseSeal+(dDrop.bossSealBonus||0);
        const essArr=dDrop.bossEssenceByIndex||[0,1,2,3];
        essences=essArr[Math.min(essArr.length-1,bossIndex-1)]||0;
        if (e._blitzCleared&&meta&&meta.blitzHuntRank>0) {
          const bChance=[0,0.4,0.7,1.0][meta.blitzHuntRank]||0;
          if (bChance>0&&this.random()<bChance) seals+=1;
        }
        if (e.encoreBoss) {
          if (diff==='easy') seals+=1;
          else essences+=1;
        }
        autoCollectAt=now+800;
      } else if (e.tier==='elite') {
        const baseShards=5+Math.floor(Math.max(0,(e.level||1)-1)/5);
        shards=e.miniboss?baseShards:Math.max(2,Math.round(baseShards/3));
        const aliveElites=this.enemies.filter(o=>o!==e&&o.hp>0&&o.tier==='elite').length;
        if (aliveElites===0) {
          if (e.miniboss||this.random()<0.35) seals=1+(dDrop.elitePackSealBonus||0);
          if (dDrop.elitePackEssenceChance>0&&this.random()<dDrop.elitePackEssenceChance*chainEssenceMult) essences=1;
          if (this.blitzElite&&this.blitzElite.active&&now<=this.blitzElite.endsAt&&meta&&meta.blitzHuntRank>0) {
            const bRank=meta.blitzHuntRank;
            blitzBonusShards=[0,5,8,12][bRank]||0;
            this.blitzElite.active=false;
            if (killer.skillState) killer.skillState.blitzFrenzyUntil=now+8000;
            else killer.skillState={blitzFrenzyUntil:now+8000};
            const kSt=this.attackState.get(String(killer._id));
            if (kSt&&kSt.sk) kSt.sk.blitzFrenzyUntil=now+8000;
          }
        }
      } else if (e.variant==='golden') {
        shards=e.convoy?6:8;
        const gChance=(e.convoy?0.20:(dDrop.goldenEssenceChance||0.30))*chainEssenceMult;
        if (this.random()<gChance) essences=1;
      } else if (e.variant||e.big) {
        const vChance=PVE_DIFFICULTIES[diff]?.variantChance||0.25;
        const eff=0.40*(0.25/Math.max(0.25,vChance));
        if (this.random()<eff) shards=2;
      } else {
        const regChance=e.rushFodder?0.20:0.10;
        if (this.random()<regChance) shards=1;
      }

      let flatVariantShard=0;
      if ((e.variant||e.big)&&meta) {
        flatVariantShard=meta.variantBonusShard||0;
        const cap=meta.variantEssenceCap!=null?meta.variantEssenceCap:5;
        if (!essences&&meta.variantEssenceChance>0&&(this.variantEssenceDrops||0)<cap&&this.random()<meta.variantEssenceChance*chainEssenceMult) {
          essences=1;
          this.variantEssenceDrops=(this.variantEssenceDrops||0)+1;
        }
      }
      if (shards>0) shards=Math.max(1,Math.round(shards*dDrop.shardMult*shardBonus*contractMult));
      if (flatVariantShard>0) shards+=flatVariantShard;
      if (blitzBonusShards>0) shards+=blitzBonusShards;
      if (chainActive) shards+=Math.min(3,e.variantChain.step||1);
      if (seals>0&&contractMult>1) seals=Math.max(1,Math.round(seals*(1+0.5*(contractMult-1))));
      if (essences>0&&contractMult>1) essences=Math.max(1,Math.round(essences*contractMult));

      let jackpot=false;
      if (shards>0&&(e.tier==='elite'||e.tier==='boss')&&meta&&meta.jackpotChance>0&&this.random()<meta.jackpotChance) {
        shards*=meta.jackpotMult||2;
        jackpot=true;
      }

      const baseAng=this.random()*Math.PI*2;
      const maxSpread=Math.min(56,Math.max(28,(e.r||16)+14));
      const posFor=(slot,r)=>{
        const ang=baseAng+slot*(Math.PI*2/3)+(this.random()-0.5)*0.7;
        const d=12+this.random()*Math.max(8,maxSpread-12);
        return {x:Math.round(clampWorld(e.x+Math.cos(ang)*d,this.mode,r)),y:Math.round(clampWorld(e.y+Math.sin(ang)*d,this.mode,r))};
      };
      if (shards>0) {
        const sr=jackpot?16:12,p=posFor(0,sr);
        this.orbs.push({
          id:`sh-${++this.sequence}`,
          kind:'shard',
          owner:String(killer._id),
          x:p.x,
          y:p.y,
          r:sr,
          xp:0,
          amount:shards,
          jackpot,
          autoCollectAt:autoCollectAt||undefined,
          born:now,
        });
      }
      if (seals>0) {
        const p=posFor(1,13);
        this.orbs.push({
          id:`sl-${++this.sequence}`,
          kind:'seal',
          owner:String(killer._id),
          x:p.x,
          y:p.y,
          r:13,
          xp:0,
          amount:seals,
          autoCollectAt:now+800,
          born:now,
        });
      }
      if (essences>0) {
        const p=posFor(2,13);
        this.orbs.push({
          id:`es-${++this.sequence}`,
          kind:'essence',
          owner:String(killer._id),
          x:p.x,
          y:p.y,
          r:13,
          xp:0,
          amount:essences,
          autoCollectAt:now+800,
          born:now,
        });
      }
    },
    drainAutoShards(now) {
      const out=[];
      for (let i=this.orbs.length-1;i>=0;i--) {
        const o=this.orbs[i];
        if ((o.kind==='shard'||o.kind==='seal'||o.kind==='essence')&&o.autoCollectAt&&now>=o.autoCollectAt) {
          this.orbs.splice(i,1);
          out.push(o);
        }
      }
      return out;
    },
    salvageShards(pid) {
      const key=String(pid);
      const total={shards:0,seals:0,essences:0};
      for (let i=this.orbs.length-1;i>=0;i--) {
        const o=this.orbs[i];
        if ((!o.owner||o.owner===key)) {
          if (o.kind==='shard') {total.shards+=o.amount||0;this.orbs.splice(i,1);}
          else if (o.kind==='seal') {total.seals+=o.amount||0;this.orbs.splice(i,1);}
          else if (o.kind==='essence') {total.essences+=o.amount||0;this.orbs.splice(i,1);}
        }
      }
      return total;
    },
    stepOrbs(players,dt,now) {
      if (this.mode!=='pvp') return [];
      const active=players.filter(p=>p.hp>0&&!((p.stealthUntil||0)>now));
      const captures=this.orbs.filter(o=>o.kind==='capture');
      if (active.length&&captures.length<3&&now>=(this.nextCaptureOrbAt||0)) {
        let x=0,y=0;
        for (let attempt=0;attempt<12;attempt++) {
          x=Math.round((this.random()*2-1)*1400);
          y=Math.round((this.random()*2-1)*1400);
          if (captures.every(c=>Math.hypot(c.x-x,c.y-y)>=450)) break;
        }
        this.orbs.push({id:`c-${++this.sequence}`,kind:'capture',x,y,r:58,xp:140,holdMs:3000,progress:0,holderId:null});
        this.nextCaptureOrbAt=now+(captures.length===0?4000:15000);
      }
      const events=[];
      const stepMs=dt*1000;
      for (let i=this.orbs.length-1;i>=0;i--) {
        const o=this.orbs[i];
        if (o.kind!=='capture') continue;
        const inside=active.filter(p=>Math.hypot(p.x-o.x,p.y-o.y)<=o.r+(p.r||25));
        if (inside.length===1) {
          const pid=String(inside[0]._id);
          if (o.holderId&&o.holderId!==pid) o.progress=stepMs;
          else o.progress=Math.min(o.holdMs,(o.progress||0)+stepMs);
          o.holderId=pid;
          if (o.progress>=o.holdMs) {
            events.push({type:'orbXp',id:pid,xp:o.xp,x:o.x,y:o.y});
            this.orbs.splice(i,1);
            this.nextCaptureOrbAt=Math.max(this.nextCaptureOrbAt||0,now+15000);
          }
        } else if (inside.length===0) {
          o.holderId=null;
          o.progress=Math.max(0,(o.progress||0)-stepMs*.5);
        } else {
          // Contested by multiple players: pause progress.
          o.holderId=null;
        }
      }
      return events;
    },
    // Dev-only playtest shortcut: clear the room and set the PvE clock just
    // before `threat`, so its boss arrives through the normal boss path
    // (vacuum, arena ring) in a few seconds. Earlier milestones count as done.
    debugJumpTo(threat,now,boss){
      return this.jumpToThreat(threat,now,boss,DEBUG_LEAD_MS);
    },
    jumpToThreat(threat,now,boss,leadMs=0){
      if (this.mode!=='pve') return false;
      const level=Math.max(1,Math.floor(Number(threat)||1));
      if (boss&&level>5&&level%5===0) {
        const slot=level/5-1;
        this.pveBossAt(level);
        const cycleStart=slot-slot%this.pveBossPool.length;
        const from=this.pveBossOrder.indexOf(boss,cycleStart);
        if (from>=cycleStart&&from<cycleStart+this.pveBossPool.length&&from!==slot&&(cycleStart>0||from>0)) {
          [this.pveBossOrder[slot],this.pveBossOrder[from]]=[this.pveBossOrder[from],this.pveBossOrder[slot]];
        }
      }
      this.enemies=[];this.projectiles=[];this.hazards=[];this.blasts=[];this.zones=[];this.renderZones=[];this.boulders=[];this.walls=[];this.decoys=[];
      this.clearTamedVariants();
      this.bossRing=null;this.bossDelay=null;this.ringWave=null;this.nextRingWave=null;this.bleeds.clear();
      this.startedAt=now-threatStartMs(level)+leadMs;
      this.pveThreatOffset=0;this.pveBossMilestone=null;this.pveBossRestUntil=null;
      this.encounters=new Set();this.elitePacks=null;
      for (let m=1;m<level;m++) if (bestiary.encounterFor(m)) this.encounters.add(m);
      this.seededMilestones=true;this.threatLevel=leadMs?Math.max(1,level-1):level;
      this.fieldEvent=null;this.fieldEventStage=0;
      this.nextSpawn=now+leadMs;
      return true;
    },
    spawnPart(parent,type,at,now){
      const part=this.spawn(null,type,now,at,parent.level);
      part.parentId=parent.id;part.part=true;part.xp=0;part.power=parent.power;
      if (type==='balloonPart') {part.spawnAt=0;part.spawnUntil=0;part.spawnReadyAt=0;}
      if (this.mode==='pve'&&(parent.tier==='boss'||parent.tier==='elite')) {
        part.hp=part.hpmax=this.bossPartHp(parent,TYPES[type].hp);
      }
      return part;
    },
    bossPartHp(parent,baseHp){
      return Math.max(1,Math.round(baseHp*threatScale(parent.level,this.mode).eliteHp*this.enemyHpScale));
    },
    trailPoint(playerId,at){
      const trail=this.trails.get(playerId);
      if (!trail||!trail.length) return null;
      for (let i=trail.length-1;i>=0;i--) if (trail[i].t<=at) return trail[i];
      return trail[0];
    },
    // Elite pack for threat m: the coming boss's theme elites, cycled to fill the
    // pack; a theme with no elites yet borrows the run's shuffled elite order.
    elitePack(m){
      if (!this.elitePacks) this.elitePacks=new Map();
      if (!this.elitePacks.has(m)) this.elitePacks.set(m,this.rollElitePack(m));
      return this.elitePacks.get(m);
    },
    rollElitePack(m){
      const enc=this.pveEncounter(m);
      if (enc?.miniboss) return [enc.type];
      const theme=bestiary.THEME_ELITES[enc.boss]||[];
      const pool=theme.length?theme.slice():[this.eliteFor(m),...this.eliteOrder.filter(t=>t!==this.eliteFor(m))];
      const first=theme.length?Math.floor(this.random()*pool.length):0;
      const min=enc.count||1,max=enc.maxCount||min;
      const count=max>min?min+Math.floor(this.random()*(max-min+1)):min;
      return Array.from({length:count},(_,i)=>pool[(first+i)%pool.length]);
    },
    // Threat 3, 8, 13 each get a different elite, in an order shuffled per run.
    eliteFor(m){
      if (!this.eliteOrder) {
        const o=bestiary.ELITES.slice();
        for (let i=o.length-1;i>0;i--){const j=Math.floor(this.random()*(i+1));[o[i],o[j]]=[o[j],o[i]];}
        this.eliteOrder=o;
      }
      return this.eliteOrder[Math.floor((m-3)/5)%this.eliteOrder.length];
    },
    pveBossAt(level){
      if (level<=3) return null;
      const slot=Math.floor((level-4)/5);
      if (slot===0) return this.pveBossPool[0];
      while (this.pveBossOrder.length<=slot) {
        const firstCycle=this.pveBossOrder.length===0;
        const cycle=firstCycle?this.pveBossPool.slice(1):this.pveBossPool.slice();
        for (let i=cycle.length-1;i>0;i--) {
          const j=Math.floor(this.random()*(i+1));
          [cycle[i],cycle[j]]=[cycle[j],cycle[i]];
        }
        if (firstCycle) cycle.unshift(this.pveBossPool[0]);
        else if (cycle.length>1&&cycle[0]===this.pveBossOrder[this.pveBossOrder.length-1]) {
          [cycle[0],cycle[1]]=[cycle[1],cycle[0]];
        }
        this.pveBossOrder.push(...cycle);
      }
      return this.pveBossOrder[slot];
    },
    pveEncounter(level){
      if (level===3) return bestiary.encounterFor(level,null);
      if (level<4||(level-4)%5===0) return null;
      return bestiary.encounterFor(level,this.pveBossAt(level));
    },
    // 로비: 화면 밖 적은 척력으로 화면 안으로 밀려 들어오고, 안에 있는 적은 화면 밖으로 나가지 못한다.
    confineLobby(dt){
      const {hx,hy}=this.lobbyView,PUSH=520;
      for (const e of this.enemies) {
        if (e.hp<=0||e.part||e.parentId||TYPES[e.type].fixed) continue;
        const mx=Math.max(0,hx-e.r),my=Math.max(0,hy-e.r);
        const ox=Math.abs(e.x)-mx,oy=Math.abs(e.y)-my;
        if (ox<=0&&oy<=0) {e.lobbyIn=true;continue;}
        if (e.lobbyIn) {e.x=Math.max(-mx,Math.min(mx,e.x));e.y=Math.max(-my,Math.min(my,e.y));continue;}
        if (ox>0) e.x-=Math.sign(e.x)*Math.min(ox,PUSH*dt);
        if (oy>0) e.y-=Math.sign(e.y)*Math.min(oy,PUSH*dt);
      }
    },
    // 보스는 한 번에 한 마리만 등장한다(쌍둥이는 한 명으로 센다).
    pickLobbyType(){
      const bossUp=this.enemies.some(e=>e.hp>0&&e.tier==='boss');
      const open=Object.entries(TYPES).filter(([type,spec])=>
        type!=='herald'&&!spec.fixed&&!spec.beta&&!spec.part&&
        (spec.tier||Number.isFinite(spec.unlock))&&!(spec.tier==='boss'&&bossUp)
      ).map(([type])=>type);
      return open[Math.floor(this.random()*open.length)];
    },
    pveNormalPool(level){
      return bestiary.pveNormalPool(this.pveBossAt(level),level);
    },
    threat(now) {
      if (this.startedAt===null) return {level:1,elapsed:0};
      const elapsed=Math.max(0,now-this.startedAt);
      return {level:this.threatLevel||1,elapsed};
    },
    tutorialActive(){
      return this.mode==='pve'&&this.lastPlayers.some(p=>p.tutorial&&!p.tutorialFinished);
    },
    variantsAllowed(){
      return this.mode!=='pve'||!this.lastPlayers.some(p=>p.tutorial);
    },
    // HUD preview of the next PvE threat step: time left and who it brings.
    // The elite pack is rolled here so the preview names the pack that spawns.
    threatPreview(now){
      const t=this.threat(now);
      if (this.mode!=='pve') {
        const roster={types:this.normalTypes(t.level)};
        const elites=[...new Set(this.enemies.filter(e=>e.hp>0&&e.tier==='elite'&&!e.part).map(e=>e.type))];
        const boss=this.enemies.find(e=>e.hp>0&&e.tier==='boss'&&!e.part)?.type;
        if (elites.length) roster.elites=elites;
        if (boss) roster.boss=boss;
        return {...t,roster};
      }
      const tutorial=this.tutorialActive();
      const next=t.level+1,enc=this.pveEncounter(next);
      const current=this.pveNormalPool(t.level);
      const arrivals=this.pveNormalPool(next).filter(type=>!current.includes(type));
      const bossLocked=this.pveBossMilestone!==null;
      const nextIn=bossLocked?null:Math.max(0,Math.round(threatStartMs(t.level+1)-t.elapsed+this.pveThreatOffset));
      const roster={types:current,theme:this.pveBossAt(t.level)};
      const currentEncounter=this.pveEncounter(t.level);
      if (!tutorial&&currentEncounter?.tier==='elite') {
        const pack=this.elitePacks?.get(t.level);
        if (pack?.length) roster.elites=pack;
      }
      if (currentEncounter&&(currentEncounter.tier==='boss'||currentEncounter.miniboss)) roster.boss=currentEncounter.type;
      const summons=[];
      if (current.includes('splitter')) summons.push('mite');
      if (current.includes('brood')||roster.boss==='rootcrown') summons.push('leech');
      if (roster.boss==='stormray') summons.push('chick');
      if (summons.length) roster.summons=summons;
      return {...t,nextIn,next:compactObj({
        boss:enc&&(enc.tier==='boss'||enc.miniboss)?enc.type:undefined,
        elites:!tutorial&&enc?.tier==='elite'&&!enc.miniboss?this.elitePack(next):undefined,
        types:arrivals.length?arrivals:undefined,
      }),roster};
    },
    spawn(player, type, now=this.lastTime ?? 0, at, levelOverride) {
      const spec = TYPES[type],level=levelOverride!=null?levelOverride:this.threat(now).level,scale=threatScale(level,this.mode);
      if (!spec) throw new Error(`unknown enemy type ${type}`);
      let spawnX,spawnY;
      if (at) {spawnX=at.x;spawnY=at.y;}
      else if (this.lobby) {
        // 로비: 용사 주변이 아니라 필드 전체(반대편 포함)에서 용사와 떨어진 빈자리를 고른다.
        const view=this.lobbyView,lim=worldLimit(this.mode)-spec.r;
        const limX=view?Math.min(lim,Math.max(0,view.hx-spec.r)):lim,limY=view?Math.min(lim,Math.max(0,view.hy-spec.r)):lim;
        let best=null,bestScore=-Infinity;
        for (let c=0;c<14;c++) {
          const x=clampWorld((this.random()*2-1)*limX,this.mode,spec.r),y=clampWorld((this.random()*2-1)*limY,this.mode,spec.r);
          const fromPlayer=Math.hypot(x-player.x,y-player.y);
          if (fromPlayer<360) continue;
          let gap=Infinity;
          for (const o of this.enemies) if (o.hp>0&&!o.part) gap=Math.min(gap,Math.hypot(o.x-x,o.y-y));
          const score=Math.min(gap,500)+this.random()*200;
          if (score>bestScore) {bestScore=score;best={x,y};}
        }
        if (best) {spawnX=best.x;spawnY=best.y;}
        else {const a=this.random()*Math.PI*2;spawnX=clampWorld(player.x+Math.cos(a)*520,this.mode,spec.r);spawnY=clampWorld(player.y+Math.sin(a)*520,this.mode,spec.r);}
      }
      else {
        // Spread packs around the player: of several candidate bearings, take the one with the fewest living enemies within 90 degrees.
        // A running player meets new enemies ahead of them more often than not.
        const clump=this.mode==='pve'&&this.random()<CLUMP_FLIP_CHANCE?this.packSide(player):null;
        const heading=!clump&&this.mode==='pve'&&this.random()<RUN_AHEAD_CHANCE?this.playerHeading(player,now):null;
        const ahead=clump?Math.atan2(clump.y,clump.x)+Math.PI:heading?Math.atan2(heading.y,heading.x):null;
        const spread=(clump?CLUMP_FLIP_DEG:RUN_AHEAD_DEG)*Math.PI/180;
        const bearing=()=>ahead===null?this.random()*Math.PI*2:ahead+(this.random()*2-1)*spread;
        let angle=bearing(),fewest=Infinity;
        for (let c=0;c<6;c++) {
          const cand=c?bearing():angle;
          let near=0;
          for (const o of this.enemies) {
            if (o.hp<=0||o.part) continue;
            const d=Math.abs(Math.atan2(Math.sin(Math.atan2(o.y-player.y,o.x-player.x)-cand),Math.cos(Math.atan2(o.y-player.y,o.x-player.x)-cand)));
            if (d<Math.PI/4) near++;
          }
          if (near<fewest) {fewest=near;angle=cand;}
        }
        const distance = 440 + this.random() * 180;
        // Near a wall the clamp can pull a spawn right onto the player; on the
        // small PvE field keep trying bearings until it lands at a fair range.
        let fallback=null;
        for(let attempt=0;attempt<24;attempt++){
          const a=angle+attempt*2.399963;
          spawnX=clampWorld(player.x+Math.cos(a)*(distance+attempt*2),this.mode,spec.r);
          spawnY=clampWorld(player.y+Math.sin(a)*(distance+attempt*2),this.mode,spec.r);
          const free=this.enemies.every(e=>Math.hypot(e.x-spawnX,e.y-spawnY)>e.r+spec.r+8);
          const far=Math.hypot(spawnX-player.x,spawnY-player.y)>=distance*.7;
          if(free&&far)break;
          if(far&&!fallback)fallback={x:spawnX,y:spawnY};
          if(attempt===23&&fallback){spawnX=fallback.x;spawnY=fallback.y;}
        }
        ({x:spawnX,y:spawnY}=this.clearOfPillars(spawnX,spawnY,spec.r,now));
      }
      const strong=spec.tier==='elite'||spec.tier==='boss';
      const power=(strong?scale.elitePower:scale.power*REGULAR_DAMAGE)*(this.pveRules.enemyAttack??1)*(this.enemyAttackScale??1);
      // 계약 '질긴 군세': 대상 플레이어가 맺었으면 모든 적 최대 체력 +25%.
      const pve=this.mode==='pve',CFX=contracts.CONTRACT_FX;
      const hordeHp=pve&&contracts.hasContract(player,'toughHorde')?CFX.toughHorde.hp:1;
      const hp=Math.max(1,Math.round(spec.hp*(strong?scale.eliteHp:scale.hp)*(spec.tier==='boss'?2:1)*this.enemyHpScale*hordeHp));
      const spawnUntil=now+ENEMY_SPAWN_FX_MS;
      const enemy = {id: `ai-${++this.sequence}`, type, level, spawnAt:now,spawnUntil,spawnReadyAt:spawnUntil+ENEMY_SPAWN_IDLE_MS,
        x:spawnX,y:spawnY,
        vx: 0, vy: 0, r: spec.r, hp, hpmax: hp, xp: enemyXp(spec,level,this.mode),
        power, speedScale: scale.speed, moveScale: scale.move ?? 1, contact: Math.round(spec.contact*power),
        angle: 0, phase: 'hunt', phaseUntil: 0, aimX: 0, aimY: 0, chargeEndX:null,chargeEndY:null,
        nextShot: now + 1200 + this.random()*800};
      if (spec.tier) enemy.tier=spec.tier;
      if (spec.miniboss) enemy.miniboss=true;
      // 계약 '광폭화': 이동 1.15배, 공격 주기 20% 가속. '강철 갑옷': 정예·보스 갑옷.
      if (pve&&contracts.hasContract(player,'enemyOverdrive')) {enemy.moveScale*=CFX.enemyOverdrive.move;enemy.pactHaste=CFX.enemyOverdrive.haste;}
      if (pve&&strong&&contracts.hasContract(player,'steelArmor')) contracts.addPlate(enemy);
      if ((spec.tier==='boss'||spec.miniboss)&&this.mode==='pve') enemy.participants=this.lastPlayers.filter(p=>p.hp>0).map(p=>String(p._id));
      if (spec.mass) enemy.mass=spec.mass;
      if (spec.passThrough) enemy.passThrough=true;
      if (bestiary.AI[type]) enemy.nextAttack=now+600+this.random()*900;
      this.enemies.push(enemy);
      if (bestiary.AI[type]) bestiary.onSpawn(this,enemy,player,now);
      return enemy;
    },
    // 거대 개체: ~8% of regular random spawns. The client reads `big` (draw at r, which is already scaled).
    makeBig(e,chance=GIANT.chance) {
      if (!this.variantsAllowed()||!e||e.tier||e.part||e.parentId||TYPES[e.type].fixed||this.random()<1-chance) return e;
      if (e.variantBaseHp==null) e.variantBaseHp=e.hp;
      e.big=1;e.hp=e.hpmax=Math.round(e.hp*2.5);e.r=Math.round(e.r*1.35*10)/10;
      e.power=(e.power||1)*1.3;e.contact=Math.round(e.contact*1.3);e.xp=this.variantXp(e.xp,e.xp*2.5);
      e.speedScale=(e.speedScale||1)*GIANT.speed;
      return e;
    },
    normalTypes(level,exclude=[]) {
      if (level!=null&&this.mode==='pve') return this.pveNormalPool(level).filter(type=>!exclude.includes(type));
      return Object.entries(TYPES).filter(([type,spec])=>!spec.tier&&!spec.beta&&Number.isFinite(spec.unlock)
        &&(level==null||spec.unlock<=level)&&!exclude.includes(type)).map(([type])=>type);
    },
    pickType(level,exclude=[]) {
      const banners=this.enemies.filter(o=>o.type==='banner'&&o.hp>0).length;
      let open=this.normalTypes(level,banners>=bestiary.BANNER_MAX_ALIVE?[...exclude,'banner']:exclude);
      const alive={};
      for (const o of this.enemies) if (o.hp>0) alive[o.type]=(alive[o.type]||0)+1;
      const cnt=t=>alive[t]||0;
      const tanks=cnt('shellback')+cnt('rubbleGuard')+cnt('gateMarshal')+cnt('valveKnight');
      const gemBlock=cnt('shotbug')+cnt('mortarHermit');
      const allowed=type=>{
        if (type==='magnet'&&cnt('shroom')>=1) return false;
        if (type==='shroom'&&cnt('magnet')>=1) return false;
        if (type==='bell'&&cnt('alchemist')>=1&&cnt('bell')>=1) return false;
        if (type==='alchemist'&&cnt('bell')>=2) return false;
        if (type==='mender'&&tanks>=2&&cnt('mender')>=1) return false;
        if ((type==='shellback'||type==='rubbleGuard'||type==='gateMarshal'||type==='valveKnight')&&cnt('mender')>=2&&tanks>=1) return false;
        if (type==='gemThief'&&gemBlock>=2) return false;
        if ((type==='shotbug'||type==='mortarHermit')&&cnt('gemThief')>=1&&gemBlock>=1) return false;
        if (type==='snail'&&cnt('stormray')>=1&&cnt('snail')>=1) return false;
        if (type==='stormray'&&cnt('snail')>=2) return false;
        if (type==='sculptor'&&(cnt('warden')>=1||cnt('crab')>=1)) return false;
        if (type==='warden'&&(cnt('sculptor')>=1||cnt('crab')>=1)) return false;
        if (type==='crab'&&(cnt('sculptor')>=1||cnt('warden')>=1)) return false;
        if (type==='skeleton'&&cnt('banner')>=2&&cnt('skeleton')>=1) return false;
        if (type==='banner'&&cnt('skeleton')>=2&&cnt('banner')>=1) return false;
        return true;
      };
      const filtered=open.filter(allowed);
      if (filtered.length) open=filtered;
      const playerCount=this.players?.size??this.lastPlayers?.length??1;
      if (this.mode==='pve'&&level!=null&&level>=4&&!exclude.includes('gemThief')&&!open.includes('gemThief')&&cnt('gemThief')<(playerCount>=3?2:1)&&allowed('gemThief')) {
        open=[...open,'gemThief'];
      }
      const weight=type=>type==='banner'?bestiary.BANNER_SPAWN_WEIGHT:type==='gemThief'?0.35:1;
      let roll=this.random()*open.reduce((sum,type)=>sum+weight(type),0);
      for(const type of open){roll-=weight(type);if(roll<0)return type;}
      return open[open.length-1];
    },
    // A point `d` from the player on a random bearing that stays inside the
    // field without being clamped back toward the player (small PvE map).
    // Spatial hash of ordinary hunting enemies for spreadOut.
    crowdGrid(){
      const grid=new Map();
      for (const e of this.enemies) {
        if (e.hp<=0||e.tier||e.part||e.parentId||TYPES[e.type].fixed) continue;
        const k=Math.floor(e.x/SEPARATE_CELL)*100003+Math.floor(e.y/SEPARATE_CELL);
        (grid.get(k)||grid.set(k,[]).get(k)).push(e);
      }
      return grid;
    },
    // Slant the chase to the enemy's own flank and push away from neighbours.
    spreadOut(e,grid,dist,nx,ny,base,p,steer){
      const speed=Math.hypot(e.vx,e.vy);
      if (!(speed>0)) return;
      this.assignRole(e);
      let vx=e.vx,vy=e.vy;
      const turn=this.roleTurn(e,p,steer,dist,nx,ny,base);
      if (turn&&(vx*nx+vy*ny)>.2*speed) {
        const c=Math.cos(turn),s=Math.sin(turn);
        vx=e.vx*c-e.vy*s;vy=e.vx*s+e.vy*c;
      }
      const far=e.steerRole==='chase'?Math.min(1,Math.max(0,(dist-FLANK_NEAR)/(FLANK_FADE_DIST-FLANK_NEAR))):0;
      if (far>0) {
        const a=e.flank*FLANK_MAX*far,c=Math.cos(a),s=Math.sin(a);
        const x=vx;vx=x*c-vy*s;vy=x*s+vy*c;
      }
      let px=0,py=0,close=0;
      const cx=Math.floor(e.x/SEPARATE_CELL),cy=Math.floor(e.y/SEPARATE_CELL);
      for (let i=-1;i<=1;i++) for (let j=-1;j<=1;j++) {
        const list=grid.get((cx+i)*100003+cy+j);
        if (!list) continue;
        for (const o of list) {
          if (o===e) continue;
          const dx=e.x-o.x,dy=e.y-o.y,d=Math.hypot(dx,dy),reach=(e.r+o.r)*SEPARATE_GAP;
          if (d>=reach) continue;
          const w=(1-d/reach)/(d||1);
          px+=(d?dx:(e.flank||1))*w;py+=(d?dy:0)*w;close++;
        }
      }
      if (close) {
        const m=Math.hypot(px,py);
        if (m>0) {
          const push=Math.min(1,m)*SEPARATE_PUSH*base;
          vx+=px/m*push;vy+=py/m*push;
          // Wedged in: slip sideways (away from the pursuit line) to get out.
          if (close>=3) {const side=Math.sign(e.flank)||1;vx+=-ny*side*push*.5;vy+=nx*side*push*.5;}
        }
      }
      const out=Math.hypot(vx,vy),limit=Math.max(speed,base)*1.1;
      if (out>limit) {vx*=limit/out;vy*=limit/out;}
      e.vx=vx;e.vy=vy;
    },
    assignRole(e){
      if (e.steerRole) return;
      let h=0;for (const c of String(e.id)) h=(h*31+c.charCodeAt(0))>>>0;
      if (e.flank==null) e.flank=((h%2001)/1000-1);
      const roll=((h>>>11)%1000)/1000;
      e.steerRole=roll<ROLE_LEAD_SHARE?'lead':roll<ROLE_LEAD_SHARE+ROLE_PINCER_SHARE?'pincer':'chase';
      e.leadK=.6+((h>>>21)%401)/1000;
    },
    // Velocity of each player (px/s over ~0.4s) and the centre of the ordinary
    // pack around them, computed once per tick.
    steerInfo(players,now){
      const info=new Map();
      for (const p of players) {
        const {x:vx,y:vy}=this.playerVelocity(p,now)||{x:0,y:0};
        let cx=0,cy=0,n=0;
        for (const o of this.enemies) {
          if (o.hp<=0||o.tier||o.part||o.parentId||TYPES[o.type].fixed) continue;
          if (Math.hypot(o.x-p.x,o.y-p.y)>STEER_PACK_R) continue;
          cx+=o.x;cy+=o.y;n++;
        }
        info.set(String(p._id),{vx,vy,cx:n?cx/n:p.x,cy:n?cy/n:p.y,n});
      }
      return info;
    },
    // Angle to turn a chasing velocity so it heads for the role's target point.
    roleTurn(e,p,steer,dist,nx,ny,base){
      if (!steer||e.steerRole==='chase'||dist<=ROLE_NEAR) return 0;
      const s=steer.get(String(p._id));
      if (!s) return 0;
      let tx,ty;
      if (e.steerRole==='lead') {
        const t=Math.min(LEAD_MAX_S,Math.max(LEAD_MIN_S,dist/Math.max(base,1)))*e.leadK;
        tx=clampWorld(p.x+s.vx*t,this.mode);ty=clampWorld(p.y+s.vy*t,this.mode);
      } else {
        if (s.n<PINCER_MIN_PACK) return 0;
        const ux=p.x-s.cx,uy=p.y-s.cy,u=Math.hypot(ux,uy);
        if (u<1) return 0;
        tx=clampWorld(p.x+ux/u*PINCER_RING,this.mode);ty=clampWorld(p.y+uy/u*PINCER_RING,this.mode);
      }
      const dx=tx-e.x,dy=ty-e.y,d=Math.hypot(dx,dy);
      if (d<1) return 0;
      const w=Math.min(1,(dist-ROLE_NEAR)/ROLE_FADE);
      const bx=nx*(1-w)+dx/d*w,by=ny*(1-w)+dy/d*w;
      if (!(Math.hypot(bx,by)>1e-3)) return 0;
      return Math.atan2(nx*by-ny*bx,nx*bx+ny*by);
    },
    // Player velocity in px/s over the last ~0.4s, or null without a trail.
    playerVelocity(p,now=this.lastTime??0){
      const trail=this.trails.get(String(p._id));
      if (!trail||trail.length<2) return null;
      let past=trail[0];
      for (const q of trail) {if (now-q.t>=400) past=q;else break;}
      const span=(now-past.t)/1000;
      return span>.05?{x:(p.x-past.x)/span,y:(p.y-past.y)/span}:null;
    },
    // Unit aim at the player's position ahead by `seconds`, for 'lead' enemies.
    leadAim(e,p,now,seconds){
      if (this.mode!=='pve'||e.tier||e.part) return null;
      this.assignRole(e);
      if (e.steerRole!=='lead') return null;
      const v=this.playerVelocity(p,now);
      if (!v) return null;
      const tx=p.x+v.x*seconds,ty=p.y+v.y*seconds;
      const dx=tx-e.x,dy=ty-e.y,d=Math.hypot(dx,dy);
      return d>1?{x:dx/d,y:dy/d}:null;
    },
    countAttackSlots(crowd){
      if (!crowd) {this.attackSlots=null;return;}
      let regular=0,busy=0;
      for (const o of this.enemies) {
        if (o.hp<=0||o.tier||o.part||o.parentId||TYPES[o.type].fixed) continue;
        regular++;
        if (o.phase&&o.phase!=='hunt'&&o.phase!=='recover') busy++;
      }
      this.attackSlots={cap:Math.max(ATTACK_SLOT_MIN,Math.ceil(regular*ATTACK_SLOT_SHARE)),busy};
    },
    attackSlotFull(e){
      const s=this.attackSlots;
      if (!s||e.tier||e.part||e.parentId) return false;
      return s.busy>=s.cap;
    },
    takeAttackSlot(e){
      if (this.attackSlots&&!e.tier&&!e.part&&!e.parentId) this.attackSlots.busy++;
    },
    // Unit vector from the player toward the side most living enemies are on,
    // or null when they surround the player evenly.
    packSide(player){
      let sx=0,sy=0,n=0;
      for (const o of this.enemies) {
        if (o.hp<=0||o.part||o.tier) continue;
        const dx=o.x-player.x,dy=o.y-player.y,d=Math.hypot(dx,dy);
        if (d<1) continue;
        sx+=dx/d;sy+=dy/d;n++;
      }
      if (n<CLUMP_MIN) return null;
      const m=Math.hypot(sx,sy);
      return m/n>=CLUMP_SPREAD?{x:sx/m,y:sy/m}:null;
    },
    // Speed factor for ordinary PvE enemies: REGULAR_PACE, plus catch-up when far.
    pace(e,dist){
      if (this.mode!=='pve'||e.tier||e.part||e.parentId||TYPES[e.type].fixed) return 1;
      const own=TYPES[e.type].speed*(e.speedScale||1)*REGULAR_PACE;
      if (!(own>0)||dist<=CATCHUP_FROM) return REGULAR_PACE;
      const want=own*(1+(CATCHUP_MAX-1)*Math.min(1,(dist-CATCHUP_FROM)/CATCHUP_SPAN));
      return REGULAR_PACE*Math.max(1,Math.min(want,Math.max(own,CATCHUP_CAP))/own);
    },
    // 필드 이벤트 보상 구슬. 결정은 난이도·계약 배율을 받는다.
    dropFieldReward(player,x,y,{shards=0,seals=0,xp=0}={},now){
      if (!player) return;
      const diff=this.difficulty||'normal';
      const dDrop=META.DIFFICULTY_DROPS[diff]||META.DIFFICULTY_DROPS.normal;
      const meta=player.meta&&player.meta.enabled?player.meta:null;
      const contractMult=(diff!=='easy'&&meta)?meta.contractRewardMult||1:1;
      const owner=String(player._id);
      if (shards>0) this.orbs.push({id:`sh-${++this.sequence}`,kind:'shard',owner,x:Math.round(x),y:Math.round(y),r:12,xp:0,
        amount:Math.max(1,Math.round(shards*dDrop.shardMult*contractMult)),born:now});
      if (seals>0) this.orbs.push({id:`sl-${++this.sequence}`,kind:'seal',owner,x:Math.round(x+14),y:Math.round(y-8),r:13,xp:0,amount:seals,autoCollectAt:now+800,born:now});
      if (xp>0) this.dropOrb(x,y-20,xp,1);
    },
    finishFieldEvent(playerId,now){
      const event=this.fieldEvent;
      if (!event) return;
      this.fieldEvent=null;
      this.decoys=this.decoys.filter(d=>d.fieldEventId!==event.id);
      if (event.kind==='rush') {
        this.nextSpawn=Math.max(this.nextSpawn,now+3000);
        this.nextRingWave=Math.max(this.nextRingWave??now,now+3000);
      }
      this.fieldEventEnd={kind:event.kind,x:event.x,y:event.y,ok:!!playerId,at:now};
      if (!playerId) return;
      const fx=FIELD_FX[event.kind],player=(this.lastPlayers||[]).find(p=>String(p._id)===String(playerId));
      if (player&&(fx.rewardShards||fx.rewardSeals||fx.rewardXp)) {
        const at=event.kind==='rush'?player:event;
        let rewardShards=fx.rewardShards||0;
        let rewardSeals=fx.rewardSeals||0;
        if (event.golden&&event.kind==='rush'&&rewardShards>0) {
          rewardShards=Math.round(rewardShards*1.5);
        }
        if (event.golden&&event.kind==='ward') {
          if (rewardShards>0) rewardShards=Math.round(rewardShards*1.5);
          if (rewardSeals>0) {
            const extra=Math.max(0,Math.round(rewardSeals*1.5)-rewardSeals);
            const room=Math.max(0,2-(this.miracleSealsGiven||0));
            const add=Math.min(extra,room);
            if (add>0) {rewardSeals+=add;this.miracleSealsGiven=(this.miracleSealsGiven||0)+add;}
          }
          const shieldAmt=Math.round((player.hpmax||100)*0.30);
          const curShield=(player.shieldUntil||0)>now?(player.shield||0):0;
          player.shield=Math.max(curShield,shieldAmt);
          player.shieldUntil=Math.max(player.shieldUntil||0,now+8000);
        }
        this.dropFieldReward(player,at.x,at.y,{shards:rewardShards,seals:rewardSeals,
          xp:fx.rewardXp?Math.round(xpForLevel(player.lv||1)*fx.rewardXp):0},now);
      }
      this.onFieldEventClear?.(playerId);
    },
    startFieldEvent(kind,player,now){
      const fx=FIELD_FX[kind];
      const miracleRank=(player?.meta?.enabled&&player.meta.eventMiracleRank)||0;
      const miracleChance=[0,0.15,0.25,0.35][miracleRank]||0;
      const golden=miracleChance>0&&this.random()<miracleChance;
      const base={id:++this.sequence,playerId:String(player._id),kind,startedAt:now,endsAt:now+fx.durationMs,spawned:0,kills:0,held:0,goal:0,...(golden?{golden:true}:{})};
      if (kind==='rush') {
        this.ringWave=null;
        this.ringWaveChallenge=null;
        const goal=fx.goal[Math.min(fx.goal.length-1,this.fieldRushCount++)];
        return {...base,x:player.x,y:player.y,r:0,inner:fx.inner,outer:fx.outer,goal};
      }
      const at=this.aroundPlayer(player,450+this.random()*250,110);
      if (kind==='convoy') {
        // 보물수레는 플레이어가 있던 자리를 지나 반대편으로 빠져나간다.
        const dx=player.x-at.x,dy=player.y-at.y,len=Math.hypot(dx,dy)||1;
        return {...base,x:at.x,y:at.y,r:fx.r,vx:dx/len*fx.speed,vy:dy/len*fx.speed,hits:0,nextHitAt:0};
      }
      if (kind==='ward') {
        this.nextRingWave=(this.nextRingWave??now)+5000;
        if (this.ringWave) this.ringWave.at+=5000;
      }
      return {...base,x:at.x,y:at.y,r:fx.r};
    },
    stepFieldEvent(players,level,elapsed,now,dt,bossUp){
      if (this.mode!=='pve') return;
      if (this.fieldEvent&&(now>=this.fieldEvent.endsAt||bossUp||this.bossDelay)) this.finishFieldEvent(null,now);
      const player=players.find(p=>!p.tutorial&&!p.dps&&p.meta?.enabled&&p.meta.fieldEventsEnabled);
      if (!player||bossUp||this.bossDelay) return;
      if (!this.fieldEvent&&this.fieldEventStage!==level&&(level<=3?level===2:((level-4)%5===1||(level-4)%5===3))&&elapsed>=threatStartMs(level)+pveWaveMs(level)*.4) {
        this.fieldEventStage=level;
        const allowed=Array.isArray(player.meta.enabledFieldEvents)&&player.meta.enabledFieldEvents.length?player.meta.enabledFieldEvents:FIELD_EVENTS;
        this.fieldEventOrder=this.fieldEventOrder.filter(k=>allowed.indexOf(k)>=0);
        if (!this.fieldEventOrder.length) this.fieldEventOrder=allowed.slice();
        const [kind]=this.fieldEventOrder.splice(Math.floor(this.random()*this.fieldEventOrder.length),1);
        this.fieldEvent=this.startFieldEvent(kind,player,now);
      }
      const event=this.fieldEvent;
      if (!event||player.choosingAugment) return;
      if (event.kind==='convoy') this.stepTreasureCart(event,player,now,dt,level);
      else if (event.kind==='rush') this.stepRushRift(event,player,now,level);
      else if (event.kind==='blood') this.stepBloodAltar(event,player,now,dt);
      else this.stepWardDoll(event,player,now,level);
    },
    // 보물수레: 호위가 따라 나오고, 플레이어 검이 도는 고리에 수레가 걸칠 때마다 결정이 튄다.
    stepTreasureCart(event,player,now,dt,level){
      const fx=FIELD_FX.convoy;
      if (!event.spawned) {
        event.spawned=fx.escorts;
        for (let i=0;i<fx.escorts;i++) {
          const a=i/fx.escorts*Math.PI*2;
          const e=this.spawn(player,fx.escortType,now,{x:clampWorld(event.x+Math.cos(a)*80,this.mode,32),y:clampWorld(event.y+Math.sin(a)*80,this.mode,32)},level);
          if (e) e.fieldEventId=event.id;
        }
      }
      event.x=clampWorld(event.x+event.vx*dt,this.mode,fx.r);
      event.y=clampWorld(event.y+event.vy*dt,this.mode,fx.r);
      if (now<event.nextHitAt) return;
      const reach=bladeReach(player),gap=Math.hypot(player.x-event.x,player.y-event.y);
      if (gap>reach.outer+event.r||gap<reach.inner-event.r) return;
      event.nextHitAt=now+fx.hitEveryMs;
      event.hits++;
      const a=this.random()*Math.PI*2;
      this.dropFieldReward(player,event.x+Math.cos(a)*(event.r+16),event.y+Math.sin(a)*(event.r+16),{shards:fx.shardsPerHit*(event.golden?2:1)},now);
      if (event.hits>=fx.maxHits) {
        if (event.golden&&(this.miracleSealsGiven||0)<2) {
          this.miracleSealsGiven=(this.miracleSealsGiven||0)+1;
          this.dropFieldReward(player,event.x,event.y,{seals:1},now);
        }
        this.finishFieldEvent(event.playerId,now);
      }
    },
    // 무쌍 러시: 시작 자리를 둘러싼 도넛 균열에서 변칙 개체가 섞인 무리가 몰려나온다.
    stepRushRift(event,player,now,level){
      const fx=FIELD_FX.rush;
      const wave=Math.min(fx.waves,1+Math.floor((now-event.startedAt)/fx.waveEveryMs));
      const target=Math.ceil(event.goal*wave/fx.waves);
      const pool=this.pveNormalPool(level).filter(type=>TYPES[type]&&!TYPES[type].fixed);
      while (event.spawned<target) {
        const i=event.spawned++;
        const a=this.random()*Math.PI*2,d=event.inner+this.random()*(event.outer-event.inner);
        const type=pool.length?pool[Math.floor(this.random()*pool.length)]:FIELD_EVENT_ENEMIES[i%FIELD_EVENT_ENEMIES.length];
        const e=this.spawn(player,type,now,{x:clampWorld(event.x+Math.cos(a)*d,this.mode,32),y:clampWorld(event.y+Math.sin(a)*d,this.mode,32)},level);
        if (!e) {event.goal--;continue;}
        e.fieldEventId=event.id;
        if (event.golden&&(event.goldenSpawned||0)<2) {
          event.goldenSpawned=(event.goldenSpawned||0)+1;
          this.applyVariant(e,'golden',now);
        } else if (this.random()<fx.variantShare) this.forceVariant(e,now);
      }
    },
    // 피의 제단: 2초 동안 올라서 있으면 최대 체력 20%를 내고 증강을 한 장 더 고른다.
    stepBloodAltar(event,player,now,dt){
      const fx=FIELD_FX.blood,id=String(player._id);
      const inside=Math.hypot(player.x-event.x,player.y-event.y)<=event.r;
      event.held=inside?Math.min(fx.holdMs,event.held+dt*1000):0;
      if (event.held<fx.holdMs) return;
      const cost=event.golden?0:Math.ceil(player.hpmax*fx.costPct);
      const offerOpts=event.golden?{minTier:'prismatic',prismatic:true}:undefined;
      if (player.hp>cost&&this.grantFieldOffer?.(id,offerOpts)) {
        if (cost>0) player.hp-=cost;
        this.finishFieldEvent(id,now);
      }
    },
    // 수호 거점: 플레이어가 다가가면 인형이 깨어나고, 몰려오는 적에게서 8초 지키면 성공.
    stepWardDoll(event,player,now,level){
      const fx=FIELD_FX.ward;
      if (!event.armedAt) {
        if (Math.hypot(player.x-event.x,player.y-event.y)>event.r) return;
        event.armedAt=now;
        event.endsAt=now+fx.holdMs+1000;
        this.decoys.push({id:`doll-${event.id}`,owner:'field',fieldEventId:event.id,hidden:true,x:event.x,y:event.y,r:fx.lure,hp:1,hpmax:1,until:event.endsAt});
      }
      const doll=this.decoys.find(d=>d.fieldEventId===event.id);
      const pool=this.pveNormalPool(level).filter(type=>TYPES[type]&&!TYPES[type].fixed);
      const wave=Math.min(fx.waves,1+Math.floor((now-event.armedAt)/(fx.holdMs/fx.waves)));
      while (pool.length&&event.spawned<fx.attackersPerWave*wave) {
        const a=this.random()*Math.PI*2;
        const e=this.spawn(player,pool[Math.floor(this.random()*pool.length)],now,{x:clampWorld(event.x+Math.cos(a)*fx.attackRing,this.mode,32),y:clampWorld(event.y+Math.sin(a)*fx.attackRing,this.mode,32)},level);
        event.spawned++;
        if (!e) continue;
        e.fieldEventId=event.id;
        if (doll&&doll.hpmax===1) doll.hp=doll.hpmax=Math.max(1,Math.round(fx.dollHpPerPower*(e.power||1)));
      }
      if (!doll||doll.hp<=0) {this.finishFieldEvent(null,now);return;}
      event.dollHp=doll.hp;event.dollHpMax=doll.hpmax;
      if (now>=event.armedAt+fx.holdMs) this.finishFieldEvent(event.playerId,now);
    },
    // 정예는 일반 적 두 마리 분량의 동시 등장 상한을 차지한다.
    spawnWeightCount(aliveOnly=false){
      let n=0;
      for (const e of this.enemies) {
        if (e.part||(aliveOnly&&!(e.hp>0))) continue;
        n+=e.tier==='elite'?2:1;
      }
      return n;
    },
    stepBossEncore(player,now,dt){
      const encore=this.bossEncore;
      if (!encore) return;
      if (now>=encore.until) {
        this.bossEncore=null;
        return;
      }
      if (!player||player.choosingAugment) return;
      const r=encore.r||95;
      const inside=Math.hypot(player.x-encore.x,player.y-encore.y)<=r;
      encore.held=inside?Math.min(1500,(encore.held||0)+dt*1000):Math.max(0,(encore.held||0)-dt*600);
      if (encore.held>=1500) {
        this.bossEncore=null;
        const pool=(this.pveBossPool||[]).filter(t=>t!==encore.prevBossType);
        const bossType=pool.length?pool[Math.floor(this.random()*pool.length)]:encore.prevBossType;
        const foe=this.spawn(player,bossType,now,this.aroundPlayer(player,520),encore.level||this.threatLevel||5);
        if (foe) {
          foe.hp=foe.hpmax=Math.max(1,Math.round(foe.hpmax*0.75));
          foe.encoreBoss=true;
          if (foe.pairId) {
            const twin=this.byId(foe.pairId);
            if (twin) {twin.hp=twin.hpmax=Math.max(1,Math.round(twin.hpmax*0.75));twin.encoreBoss=true;}
          }
          this.bossRing=this.makeBossRing(player,foe,now);
          this.pveBossRestUntil=null;
        }
      }
    },
    stepRingWave(players,level,now,bossUp){
      if (this.ringWaveChallenge&&now>=this.ringWaveChallenge.endsAt) this.ringWaveChallenge=null;
      if (this.ringWave&&this.ringWave.level!==level) {this.ringWave=null;this.ringWaveChallenge=null;}
      if (this.ringWave&&now>=this.ringWave.at) {
        const w=this.ringWave;this.ringWave=null;
        const player=players.find(p=>String(p._id)===w.playerId)||players[0];
        const waveId=++this._ringWaveSeq||(this._ringWaveSeq=1);
        let spawnedCount=0;
        for (const s of w.spots) {
          const foe=this.spawn(player,s.type,now,{x:s.x,y:s.y},level);
          if (foe) {foe.ringWaveId=waveId;spawnedCount++;}
        }
        if (spawnedCount>0) this.ringWaveChallenge={id:waveId,alive:spawnedCount,endsAt:now+7000};
      }
      if (level<2||bossUp||this.bossDelay) {if (this.nextRingWave!=null&&bossUp) this.nextRingWave=Math.max(this.nextRingWave,now+RING_WAVE_FIRST_MS);return;}
      if (this.nextRingWave==null) {this.nextRingWave=now+RING_WAVE_FIRST_MS;return;}
      if (this.ringWave||now<this.nextRingWave) return;
      this.nextRingWave=now+(contracts.anyContract(players,'swarmSurge')?contracts.CONTRACT_FX.swarmSurge.ringEveryMs:RING_WAVE_EVERY_MS);
      const regular=this.spawnWeightCount(true);
      const cap=this.batch19Cap(spawnPlan(level,players.length,this.mode).cap,players);
      const count=RING_WAVE_SIZE;
      if (cap-regular<count) return;
      const player=players[Math.floor(this.random()*players.length)],slots=count+RING_WAVE_GAP;
      const start=this.random()*Math.PI*2,spots=[];
      const open=this.pveNormalPool(level).filter(type=>!TYPES[type].fixed);
      if (!open.length) return;
      const chasers=open.filter(type=>type==='stalker'||type==='charger');
      for (let i=0;i<count;i++) {
        const a=start+(i+1)*Math.PI*2/slots;
        const {x,y}=this.clearOfPillars(clampWorld(player.x+Math.cos(a)*RING_WAVE_R,this.mode,30),clampWorld(player.y+Math.sin(a)*RING_WAVE_R,this.mode,30),30);
        // Spots squashed against a wall would land on the player: the wall closes that side anyway.
        if (Math.hypot(x-player.x,y-player.y)<RING_WAVE_R*.6) continue;
        const pool=chasers.length&&this.random()<.5?chasers:open;
        const type=pool[Math.floor(this.random()*pool.length)];
        spots.push({x,y,type});
      }
      if (spots.length) this.ringWave={at:now+RING_WAVE_LEAD_MS,playerId:String(player._id),level,spots};
    },
    aroundPlayer(player,d,pad=40){
      let best=null,bestD=-1;
      const start=this.random()*Math.PI*2;
      for (let i=0;i<12;i++) {
        const a=start+i*Math.PI/6;
        const x=clampWorld(player.x+Math.cos(a)*d,this.mode,pad),y=clampWorld(player.y+Math.sin(a)*d,this.mode,pad);
        const got=Math.hypot(x-player.x,y-player.y);
        if (got>=d-1) return this.clearOfPillars(x,y,pad);
        if (got>bestD) {best={x,y};bestD=got;}
      }
      return this.clearOfPillars(best.x,best.y,pad);
    },
    // Where the player has been heading over the last ~0.6s (unit vector), or
    // null while standing still.
    playerHeading(player,now=this.lastTime??0){
      const trail=this.trails.get(String(player._id));
      if (!trail||!trail.length) return null;
      let past=trail[0];
      for (const q of trail) {if (now-q.t>=600) past=q;else break;}
      const dx=player.x-past.x,dy=player.y-past.y,d=Math.hypot(dx,dy);
      return d>=60?{x:dx/d,y:dy/d}:null;
    },
    // Leash landing point: a fair distance away (at least LEASH_MIN even near
    // walls), not on top of another enemy, and mostly ahead of where the player
    // is moving so the returning enemy meets them instead of chasing again.
    leashSpot(player,e){
      const heading=this.playerHeading(player);
      const base=heading?Math.atan2(heading.y,heading.x):null;
      let best=null,bestScore=-Infinity;
      for (let i=0;i<10;i++) {
        const d=LEASH_TO+this.random()*LEASH_SPREAD;
        let at;
        if (base!==null&&i<7) {
          // Ahead: within +-55 degrees of the heading, widening on retries.
          const a=base+(this.random()*2-1)*(55+i*10)*Math.PI/180;
          at={x:clampWorld(player.x+Math.cos(a)*d,this.mode,e.r),y:clampWorld(player.y+Math.sin(a)*d,this.mode,e.r)};
        } else at=this.aroundPlayer(player,d,e.r);
        at=this.clearOfPillars(at.x,at.y,e.r);
        const got=Math.hypot(at.x-player.x,at.y-player.y);
        const free=this.enemies.every(o=>o===e||o.hp<=0||Math.hypot(o.x-at.x,o.y-at.y)>o.r+e.r+8);
        const score=(got>=LEASH_MIN?2:0)+(free?1:0)+got/10000;
        if (score>bestScore) {best=at;bestScore=score;}
        if (got>=LEASH_MIN&&free) break;
      }
      return best;
    },
  });
}
module.exports = {install, FIELD_FX, bladeReach, expectedPveLevel, threatScale, enemyXp, spawnPlan, pveRegularXpScale, REGULAR_DAMAGE, LOBBY_MAX_ENEMIES, LOBBY_SWORD_HP_RATE, LEASH_FROM, LEASH_TO, LEASH_SPREAD, LEASH_MIN};
