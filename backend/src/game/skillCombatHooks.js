// Blade, strike, damage and kill hooks.
// Installed onto EnemyArena.prototype by skillEngine.js, which injects the shared helpers.
const rules=require('../../../frontend/src/gameRules');
const cooldownSync=require('./cooldownSync');
const {DASHERS,SHOOTERS}=require('./bestiary');
const {modifiers,stats,specFor}=rules,V=rules.AUGMENT_VALS;
const NOT_SUMMON=new Set(['segment','decoy','balloonPart','drum']);
// Bosses that leave killable summons or parts (고립 유도 stacks on them; the rest get a flat bonus).
const SUMMON_BOSSES=new Set(['rootcrown','forge','stormray','maestro','crab']);
// The client only starts the rewind after the flag round-trips; sweep hits before then must not count either.
const REFLUX_LATENCY_MS=500;

const methods=({QWER,SPELL_IDS,H,near,wardOn})=>({
  prismBoomerangHit(e,id,mod,base,pose,now){
    if (!(e.hp>0)||e.prismBoomTurn===pose.turn) return;
    e.prismBoomTurn=pose.turn;
    const v=V.prismBoomerang;
    for (const color of rules.prismBoomerangColors(pose.turn)) {
      if (!(e.hp>0)) return;
      if (color===0) this.burn(e,id,Math.max(1,Math.round(base*v.burn)),now,v.dotMs);
      else if (color===1) this.bleed(e,id,Math.max(1,Math.round(base*v.bleed)),now,v.dotMs);
      else if (color===2) this.damageEnemy(e,Math.max(1,Math.round(base*v.shock)),id,{flags:{aug:'prismBoomerang',shock:true,fromX:e.x,fromY:e.y}},now);
      else if (color===3) this.applyStatus(e,{slow:[v.slow,v.slowMs]},now,id,0);
      else if (color===4) this.applyStatus(e,{stun:v.stunMs},now,id,0);
      else if (color===5&&!e.fixed&&!e.part&&e.type!=='segment') {
        const p=this.playerInfo.get(id);
        if (!p) continue;
        const dx=p.x-e.x,dy=p.y-e.y,d=Math.hypot(dx,dy)||1,k=v.pull*this.domScale(id,mod)*(e.tier==='boss'?.35:1)/Math.max(.5,e.mass||1);
        e.pushVx=(e.pushVx||0)+dx/d*k;e.pushVy=(e.pushVy||0)+dy/d*k;
        e.staggerUntil=Math.max(e.staggerUntil||0,now+250);
      }
    }
  },
  bladeHooks(e,blade,main,id,mod,state,base,now,hit){
    const own=mod.own,sk=this.sk(state);
    this.batch19Blade(e,blade,main,id,mod,base,now,hit);
    this.batch20Blade(e,blade,main,id,mod,now);
    this.batch21Blade(e,blade,id,mod,now,hit);
    this.batch23Blade(e,blade,id,mod,state,now,hit);
    if (own.prismBoomerang&&blade==='boomerang'&&hit&&hit.pose&&hit.pose.phase==='back') this.prismBoomerangHit(e,id,mod,base,hit.pose,now);
    if (own.wildBoomerang&&(blade==='boomerang'||blade.startsWith('sk-boomSwarm-'))&&sk.wildBoom) {
      const v=V.wildBoomerang;
      if (sk.wildBoom.mode==='gold'&&(sk.wildBoom.dropped||0)<v.goldMaxCrystals) {
        sk.wildBoom.dropped=(sk.wildBoom.dropped||0)+1;
        this.reward(id).drops.push({id:`wb-${++this.sequence}`,x:e.x,y:e.y,xp:v.goldCrystalXp});
      } else if (sk.wildBoom.mode==='giant') {
        this.applyStatus(e,{stun:v.giantStunMs},now,id,0);
      }
    }
    const throwTurn=hit?.pose?.turn;
    if (own.boomerangSplit&&Number.isSafeInteger(throwTurn)&&(blade==='boomerang'||blade.startsWith('sk-boomSwarm-'))) {
      if (sk.splitTurn!==throwTurn) {sk.splitTurn=throwTurn;sk.splitHits=new Map();}
      if (!sk.splitHits.has(blade)) sk.splitHits.set(blade,new Set());
      const seen=sk.splitHits.get(blade);
      if (!seen.has(e.id)) {
        seen.add(e.id);
        const v=V.boomerangSplit,src=this.playerInfo.get(id)||e,a=Math.atan2(e.y-src.y,e.x-src.x);
        [-1,1].forEach(side=>{
          const ang=a+side*Math.PI/2;
          this.zones.push({id:`z-${++this.sequence}`,owner:id,skill:'boomerangSplit',look:'boomerangSplit',tag:'shard',shape:'circle',x:e.x,y:e.y,r:v.radius,angle:ang,born:now,armAt:now,nextAt:now,ticksLeft:1,until:now+v.range/v.speed*1000+1500,
            power:v.power,base,dirX:Math.cos(ang),dirY:Math.sin(ang),skipIds:new Set([e.id]),flight:{range:v.range,speed:v.speed,traveled:0,landMs:60},hitIds:new Set([e.id]),aug:true});
        });
      }
    }
    const revTwin=/^sk-reverseTwin-\d+$/.test(blade);
    if (own.reverseTwin&&(revTwin||main||/^(storm-\d+|twin)$/.test(blade))) {
      const v=V.reverseTwin,t=e.revHit||(e.revHit={});
      t[revTwin?'twin':'main']=now;
      if (t.main&&t.twin&&Math.abs(t.main-t.twin)<=v.crossWindowMs&&now>=(t.crossAt||0)) {
        t.crossAt=now+v.crossIntervalMs;
        this.damageEnemy(e,Math.max(1,Math.round(base*v.crossPower)),id,{flags:{aug:'reverseTwin',shock:true,fromX:e.x,fromY:e.y}},now);
      }
    }
    if (own.twinCrossBlast&&(blade==='twin'||blade==='main')&&sk.twinOn) {
      const v=V.twinCrossBlast,hits=e.twinHit||(e.twinHit=Object.create(null));
      const t=hits[id]||(hits[id]={});
      const previous=blade==='twin'?t.main:t.twin;
      t[blade]=now;
      if (previous!=null&&now-previous<=v.windowMs&&now>=(t.blastAt||0)) {
        delete t.main;delete t.twin;
        t.blastAt=now+v.intervalMs;
        this.zones.push(this.demoBlast({id:`z-${++this.sequence}`,owner:id,skill:'twinBlade',look:'twinCrossBlast',tag:'blast',shape:'circle',x:e.x,y:e.y,r:v.radius,born:now,armAt:now,nextAt:now,ticksLeft:1,until:now+300,power:v.power,base,hitIds:new Set(),aug:true},now));
      }
    }
  },
  // 전장의 지배자: shove on every level-up and run the cooldowns faster for a while.
  levelAugments(p,id,sk,mod,now){
    if (mod.own.giantEvolution&&p.giantEvoBase==null) p.giantEvoBase=p.lv||1;
    const lv=p.lv||1,seen=sk.lvSeen;
    sk.lvSeen=lv;
    if (!(lv>seen)) return;
    const own=mod.own;
    if (own.levelReset) this.shaveCooldowns({sk,player:p,state:this.combatState(id,lv)},1e7);
    if (own.levelShock) {
      const v=V.levelShock;
      this.zones.push({id:`z-${++this.sequence}`,owner:id,skill:'levelShock',look:'levelShock',tag:'pillar',shape:'circle',x:p.x,y:p.y,r:v.radius,born:now,armAt:now,nextAt:now,every:v.tickMs,ticksLeft:Math.round(v.durationMs/v.tickMs),until:now+v.durationMs,
        power:0,base:0,push:v.push,pushOut:true,status:{stun:v.stunMs},once:true,hitIds:new Set(),aug:true});
    }
    if (!own.warLord) return;
    const v=V.warLord;
    for (const e of this.enemies) {
      if (!(e.hp>0)||e.fixed||near(e,p)>=v.radius+e.r) continue;
      const d=near(e,p)||1,k=v.push*(e.tier==='boss'?.35:1)/Math.max(.5,e.mass||1);
      e.pushVx=(e.pushVx||0)+(e.x-p.x)/d*k;e.pushVy=(e.pushVy||0)+(e.y-p.y)/d*k;
      e.staggerUntil=Math.max(e.staggerUntil||0,now+300);
    }
    sk.cdRushUntil=now+v.durationMs;sk.flags.warLord=v.durationMs;
    this.reward(id).hits.push({id:`lv-${++this.sequence}`,x:p.x,y:p.y,damage:0,shockwave:true,r:v.radius});
  },
  // 반동 회전: shoving an enemy flips the blade's turning direction.
  recoilSpin(state,now){
    const sk=this.sk(state);
    if (this.icd(sk,'recoilSpin',V.recoilSpin.intervalMs,now)) sk.flags.recoil=V.recoilSpin.durationMs;
  },
  // 진공 회전: enemies inside the blade's orbit slide toward the blade and take extra sword damage meanwhile.
  vacuumPull(player,state,now){
    const id=String(player._id),v=V.vacuumSpin,dom=this.domScale(id),dt=Math.min(.1,Math.max(0,(now-(state.vacuumAt||now))/1000));
    state.vacuumAt=now;
    const pr=player.r||25,orbit=pr+(player.sw_r||0),outer=orbit+(player.sw_h||0)/2,a=Number.isFinite(player.sw_angle)?player.sw_angle:0;
    const tx=player.x-Math.sin(a)*orbit,ty=player.y-Math.cos(a)*orbit;
    for (const e of this.enemies) {
      if (!(e.hp>0)||e.spawnReadyAt>now||e.fixed||e.type==='segment'||near(e,player)>outer+(e.r||0)) continue;
      const gap=Math.hypot(tx-e.x,ty-e.y),step=Math.min(gap,v.pullSpeed*dom*dt*(e.tier==='boss'?.35:1));
      if (gap>1&&step>0) {e.x+=(tx-e.x)/gap*step;e.y+=(ty-e.y)/gap*step;}
      e.vacuumBy=id;e.vacuumUntil=now+300;this.markDom(e,id,e.vacuumUntil);
    }
  },
  // 연속 치명: two crits inside the window start a short damage buff.
  critStreak(id,now){
    const state=this.attackState.get(id);if (!state) return;
    const sk=this.sk(state),v=V.critStreak;
    if (sk.critAt&&sk.critAt[sk.critAt.length-1]===now) return;
    sk.critAt=(sk.critAt||[]).filter(t=>now-t<=v.windowMs);sk.critAt.push(now);
    if (sk.critAt.length>=v.hits&&this.icd(sk,'critStreak',v.durationMs,now)) {
      sk.critAt=[];
      sk.buffs.push({dmg:v.damage,steal:0,until:now+v.durationMs});
      sk.buffs=sk.buffs.filter(b=>b.until>now);
    }
  },
  // 콤보 마스터: sword, skill and spell all hit one enemy inside the window.
  comboMark(e,credit,attacker,mod,info,now){
    const flags=info.flags||{},kinds=[];
    if (info.sword) kinds.push('sword');
    // Sword swings driven by a skill (역회전, 돌진, 거대화, 쌍검, 찌르기) count as the skill hit.
    if (info.thrust||info.skillSword||QWER.has(flags.skill)) kinds.push('skill');
    if (SPELL_IDS.has(flags.skill)) kinds.push('spell');
    if (!kinds.length) return;
    const v=V.comboMaster,seen=e.combo||(e.combo={}),mine=seen[credit]||(seen[credit]={});
    for (const k of kinds) mine[k]=now;
    if (!['sword','skill','spell'].every(k=>now-(mine[k]??-Infinity)<=v.windowMs)) return;
    const state=this.attackState.get(credit);if (!state||!attacker) return;
    const sk=this.sk(state);
    if (!this.icd(sk,'comboMaster',v.intervalMs,now)) return;
    seen[credit]={};
    this.zones.push({id:`z-${++this.sequence}`,owner:credit,skill:'comboMaster',look:'comboMaster',shape:'circle',x:e.x,y:e.y,r:v.radius,born:now,armAt:now,nextAt:now,ticksLeft:1,until:now+300,power:v.power,
      base:this.skillBase(attacker,mod,sk,now),hitIds:new Set(),aug:true});
  },
  strikeHooks(player,state,mod,e,ctx){
    const sk=this.sk(state),own=mod.own,now=ctx.now,id=String(player._id);
    let factor=1;
    for (const b of sk.buffs) if (b.until>now&&!(b.from>now)) factor+=b.dmg;
    for (const z of this.zones) if (z.banner&&z.owner===id&&now<z.until&&near(z,player)<z.r) factor+=z.banner;
    const sks=ctx.skill;
    if (ctx.sword&&sk.aoeStore) this.releaseArea(id,sk,e,now);
    if (ctx.sword&&own.weaponThief) {
      if (e.tier&&now>=(e.thiefAt||0)) {e.thiefAt=now+V.weaponThief.cooldownMs;sk.stolenUntil=now+V.weaponThief.durationMs;sk.flags.thief=V.weaponThief.durationMs;}
      if (ctx.main&&now<(sk.stolenUntil||0)) factor*=V.weaponThief.damage;
    }
    if (own.tipFishing&&ctx.main&&ctx.tip&&!e.tier&&!e.part) this.hookEnemy(e,sk,now,id);
    if (own.dashMark&&ctx.sword) this.dashMarkHit(e,id,ctx,now);
    if ((own.hammerThrow||own.yoyoEnemy)&&ctx.sword&&!e.tier&&!e.part) {
      ctx.after.push(landed=>{if (landed&&e.hp>0) this.toyCatch(e,player,id,sk,mod,now);});
    }
    if (own.resonanceBell&&ctx.sword) {
      sk.bellHits=(sk.bellHits||0)+1;
      if (sk.bellHits>=V.resonanceBell.hits&&this.icd(sk,'bell',V.resonanceBell.icdMs,now)) {sk.bellHits=0;this.bellRing(player,id,now);}
    }
    if (sks&&(sks.giant||sks.fast||sks.thrust||sks.dash||sks.whirl||sks.twin)) {
      if (sk.castBoost&&now<sk.castBoost.until) factor*=sk.castBoost.factor;
      if (own.singleFocus) factor*=V.singleFocus.damage;
      if (own.wizard) factor*=V.wizard.damage;
    }
    if (e.exposedUntil>now) factor*=V.weakSpot.damage;
    if (own.openWound&&e.bleedUntil>now) factor*=1+V.openWound.vuln;
    if (own.exhaustFragile&&e.exhaustUntil>now) factor*=1+V.exhaustFragile.vuln;
    if (own.giantCrushSlow&&e.crushVulnUntil>now) factor*=1+V.giantCrushSlow.vuln;
    if (own.iaidoDeepCut&&e.deepCutUntil>now) factor*=1+V.iaidoDeepCut.vuln;
    if (own.sawArmorShred&&e.sawShredUntil>now) factor*=1+V.sawArmorShred.vulnPerStack*(e.sawShredStacks||0);
    if (own.parryWeakPoint&&e.parryWeakUntil>now) factor*=1+V.parryWeakPoint.vuln;
    if (own.ghostChillPass&&e.ghostVulnUntil>now) factor*=1+V.ghostChillPass.vuln;
    if (own.veilLongBlade&&sk.veilUntil>now) factor*=1+V.veilLongBlade.swordDamage;
    if (own.veilOverloadSpin&&sk.veilUntil>now&&sk.veilOverloadStacks>0) factor*=1+sk.veilOverloadStacks*V.veilOverloadSpin.swordPerBlock;
    if (own.thrustRipOut&&e.thrustRipUntil>now) factor*=1+V.thrustRipOut.vuln;
    if (own.wallMirrorReflect&&e.wallVulnUntil>now) factor*=1+V.wallMirrorReflect.vuln;
    if (own.needleThunderArc&&e.needleVulnUntil>now) factor*=1+V.needleThunderArc.vuln;
    if (own.twinResonanceWave&&e.twinResVulnUntil>now) factor*=1+V.twinResonanceWave.vuln;
    if (own.healRadiantBlades&&e.radiantVulnUntil>now) factor*=1+V.healRadiantBlades.vuln;
    if (own.healVitalGrowth&&sk.healGrowthStacks>0) factor*=1+sk.healGrowthStacks*V.healVitalGrowth.damagePerStack;
    if (own.veilBladeBarrage&&e.veilBarrageVulnUntil>now) factor*=1+V.veilBladeBarrage.vuln;
    if (own.veilCounterDischarge&&sk.veilUntil>now) sk.veilDischargeStacks=Math.min(this.stackCap(V.veilCounterDischarge.maxStacks,mod),(sk.veilDischargeStacks||0)+Math.max(1,this.stackStep(sk,'veilCounterDischarge',1,mod)));
    if (own.decoyMarchingGolem&&this.decoys.some(d=>d.owner===id&&d.until>now&&d.hp>0)) factor*=1+V.decoyMarchingGolem.ownerDamage;
    if (own.healImmortalDawn&&now<(sk.healUntil||0)) factor*=V.healImmortalDawn.damageScale;
    if (own.healEternalSpring&&e.springVulnUntil>now) factor*=1+V.healEternalSpring.vuln;
    if (own.bloodFuelPerpetualEngine&&now>=(sk.bloodFuelUntil||0)) factor*=1+V.bloodFuelPerpetualEngine.passiveDamage;
    if (own.exhaustTimeFreeze&&e.exhaustUntil>now) factor*=1+V.exhaustTimeFreeze.vuln;
    if (own.exhaustCurseDomain&&now>=(sk.exhaustDomainUntil||0)) {e.exhaustUntil=Math.max(e.exhaustUntil||0,now+V.exhaustCurseDomain.passiveExhaustMs);e.exhaustBy=id;}
    if (own.exhaustPowerTheft) {
      let cnt=0;
      for (const oe of this.enemies) if (oe.hp>0&&oe.exhaustUntil>now) cnt+=(oe.tier==='boss'||oe.tier==='elite')?V.exhaustPowerTheft.bossCount:1;
      cnt=Math.min(V.exhaustPowerTheft.maxCount,cnt);
      if (cnt>0) factor*=1+cnt*V.exhaustPowerTheft.damagePerEnemy;
    }
    if (own.exhaustResonanceBreak&&e.exhaustUntil>now) {
      e.exhaustResHits=(e.exhaustResHits||0)+1;
      if (e.exhaustResHits>=V.exhaustResonanceBreak.hits&&now>=(e.exhaustResIcd||0)) {
        e.exhaustResHits=0;e.exhaustResIcd=now+V.exhaustResonanceBreak.enemyIcdMs;
        this.damageEnemy(e,Math.max(1,Math.round(this.skillBase(player,mod,sk,now)*V.exhaustResonanceBreak.power)),id,{flags:{aug:'exhaustResonanceBreak'}},now);
        e.stunUntil=Math.max(e.stunUntil||0,now+V.exhaustResonanceBreak.stunMs);
        if (this.icd(sk,'exhaustResRefund',V.exhaustResonanceBreak.refundIcdMs,now)) this.shaveCooldowns({player,id,sk,mod,now},V.exhaustResonanceBreak.skillRefundMs);
      }
    }
    if (own.bloodFuelBloodBoil&&now<(sk.bloodFuelUntil||0)&&(sk.bloodBoilList||[]).length<V.bloodFuelBloodBoil.maxMarks&&!sk.bloodBoilList.includes(e)) {
      sk.bloodBoilList.push(e);e.bloodBoilUntil=now+V.bloodFuelBloodBoil.markMs;e.bloodBoilBy=id;
    }
    if (own.comboTwinCross&&ctx.skill&&ctx.skill.twin&&e.bleedUntil>now) factor*=1+V.comboTwinCross.bleedSwordBonus;
    if (own.comboAccelCross&&ctx.skill&&ctx.skill.fast) {
      sk.accelCrossHits=(sk.accelCrossHits||0)+1;
      if (sk.accelCrossHits>=V.comboAccelCross.hitsPerProc&&this.icd(sk,'comboAccelCross',V.comboAccelCross.icdMs,now)) {
        sk.accelCrossHits=0;this.spawnMiniCross(id,e.x,e.y,this.skillBase(player,mod,sk,now),V.comboAccelCross.powerScale,now,'accelCross');
      }
    }
    if (own.slamShatterWave&&e.slamMarkUntil>now&&now>=(e.slamMarkIcd||0)) {
      e.slamMarkIcd=now+V.slamShatterWave.icdMs;
      this.zones.push({id:`z-${++this.sequence}`,owner:id,skill:'slam',look:'seismicBurst',tag:'slamShatter',shape:'circle',x:e.x,y:e.y,r:V.slamShatterWave.radius,born:now,armAt:now,nextAt:now,ticksLeft:1,until:now+220,power:V.slamShatterWave.power,base:this.skillBase(player,mod,sk,now),hitIds:new Set(),aug:true});
      if ((sk.slamShatterRefund||0)<V.slamShatterWave.maxRefundMs) {sk.slamShatterRefund=(sk.slamShatterRefund||0)+V.slamShatterWave.refundMs;sk.refunds.push({id:'slam',ms:V.slamShatterWave.refundMs});}
    }
    if (own.wallResonancePulse&&this.icd(sk,'wallResonancePulse',V.wallResonancePulse.icdMs,now)) {
      for (const w of this.walls) if (w.owner===id&&now<w.until) this.zones.push({id:`z-${++this.sequence}`,owner:id,skill:'swordWall',look:'bladeResonance',tag:'wallResonance',shape:'circle',x:w.cx,y:w.cy,r:V.wallResonancePulse.radius,born:now,armAt:now,nextAt:now,ticksLeft:1,until:now+220,power:V.wallResonancePulse.power,base:this.skillBase(player,mod,sk,now),hitIds:new Set(),aug:true});
    }
    if (own.giantSeismicHits&&ctx.skill&&ctx.skill.giant) {
      sk.giantHitCount=(sk.giantHitCount||0)+1;
      if (sk.giantHitCount>=V.giantSeismicHits.hitsPerProc&&this.icd(sk,'giantSeismicHits',V.giantSeismicHits.icdMs,now)) {
        sk.giantHitCount=0;
        this.zones.push({id:`z-${++this.sequence}`,owner:id,skill:'giant',look:'seismicBurst',tag:'giantSeismic',shape:'circle',x:player.x,y:player.y,r:V.giantSeismicHits.radius,born:now,armAt:now,nextAt:now,ticksLeft:1,until:now+260,power:V.giantSeismicHits.power,base:this.skillBase(player,mod,sk,now),status:{stun:V.giantSeismicHits.stunMs},hitIds:new Set(),aug:true});
      }
    }
    if (own.twinResonanceWave&&ctx.skill&&ctx.skill.twin) {
      sk.twinHitCount=(sk.twinHitCount||0)+1;
      if (sk.twinHitCount>=V.twinResonanceWave.hitsPerProc&&this.icd(sk,'twinResonanceWave',V.twinResonanceWave.icdMs,now)) {
        sk.twinHitCount=0;const shared=new Set(),v=V.twinResonanceWave;
        for (const ang of [0,Math.PI/2,Math.PI,Math.PI*1.5]) this.zones.push({id:`z-${++this.sequence}`,owner:id,skill:'twinBlade',look:'thrust',tag:'twinResWave',shape:'line',x:player.x,y:player.y,angle:ang,len:v.len,w:v.width,born:now,armAt:now,nextAt:now,ticksLeft:1,until:now+220,power:v.power,base:this.skillBase(player,mod,sk,now),hitIds:shared,aug:true});
      }
    }
    if (own.healVitalEdge&&sk.healUntil>now) factor*=1+V.healVitalEdge.swordDamage;
    if (own.comboBladeVeilBlink&&sk.veilUntil>now&&ctx.skill&&ctx.skill.dash) factor*=1+V.comboBladeVeilBlink.blinkDamage;
    if (own.comboBloodFuelBlink&&sk.bloodFuelUntil>now&&ctx.skill&&ctx.skill.dash) {
      factor*=1+V.comboBloodFuelBlink.blinkDamage;
      const v=V.comboBloodFuelBlink;
      if (!sk.bloodBlinkHeal||now-sk.bloodBlinkHeal.at>500) sk.bloodBlinkHeal={at:now,seen:new Set(),healed:0};
      if (!sk.bloodBlinkHeal.seen.has(e.id)&&sk.bloodBlinkHeal.healed<v.maxHealPerCast) {
        sk.bloodBlinkHeal.seen.add(e.id);
        const step=Math.min(v.healPerHit,v.maxHealPerCast-sk.bloodBlinkHeal.healed);
        sk.bloodBlinkHeal.healed+=step;
        const amt=Math.round(H(player)*step*(mod.healScale||1));
        if (amt>0) sk.pendingHeal=(sk.pendingHeal||0)+amt;
      }
    }
    if (own.comboExhaustBlink&&ctx.skill&&ctx.skill.dash) {
      if (e.exhaustUntil>now) {
        factor*=1+V.comboExhaustBlink.blinkBonus;
        if (!sk.exhaustBlinkRefunded) {sk.exhaustBlinkRefunded=true;sk.refunds.push({id:'exhaust',ms:V.comboExhaustBlink.exhaustRefundMs});}
      }
      e.exhaustUntil=Math.max(e.exhaustUntil||0,now+V.comboExhaustBlink.exhaustMs);
      e.exhaustBy=id;
    }
    if (own.bloodFuelBerserk&&sk.bloodFuelUntil>now) {
      const hpRatio=Math.max(V.bloodFuelBerserk.minHpRatio,Math.min(1,(player.hp||0)/Math.max(1,H(player))));
      factor*=1+((1-hpRatio)/(1-V.bloodFuelBerserk.minHpRatio))*V.bloodFuelBerserk.maxExtraDamage;
    }
    if (own.decoyBackstab&&this.decoys.some(d=>d.owner===id&&d.until>now&&d.hp>0)) factor*=1+V.decoyBackstab.swordBonus;
    if (own.decoyBackstab&&this.decoys.some(d=>d.owner===id&&d.until>now&&d.hp>0&&near(d,e)<=V.decoyBackstab.radius)) factor*=1+V.decoyBackstab.vuln;
    if (own.veilChillRim&&sk.veilUntil>now) {e.slowUntil=Math.max(e.slowUntil||0,now+V.veilChillRim.durationMs);e.slowFactor=Math.min(e.slowFactor||1,V.veilChillRim.slow);}
    if (own.veilHitRefund&&sk.veilUntil>now&&(sk.veilHitRefund||0)<V.veilHitRefund.maxRefundMs) {sk.veilHitRefund=(sk.veilHitRefund||0)+V.veilHitRefund.refundMs;sk.refunds.push({id:'bladeVeil',ms:V.veilHitRefund.refundMs});}
    if (own.exhaustDrainTouch&&e.exhaustUntil>now&&this.icd(sk,'exhaustDrainTouch',V.exhaustDrainTouch.icdMs,now)) {
      const hpMax=H(player),amt=Math.round(hpMax*V.exhaustDrainTouch.healPct*(mod.healScale||1));
      if (amt>0) sk.pendingHeal=(sk.pendingHeal||0)+amt;
    }
    if (own.reverseLacerate&&ctx.skill&&ctx.skill.reverse) {
      if (e.bleedUntil>now) factor*=V.reverseLacerate.bleedBonusMult;
      this.bleed(e,id,Math.max(1,Math.round(this.skillBase(player,mod,sk,now)*V.reverseLacerate.bleedPower)),now,V.reverseLacerate.bleedMs,false,'reverseLacerate');
    }
    if (own.accelOverheat&&ctx.skill&&ctx.skill.fast) {
      this.applyStatus(e,{burn:[V.accelOverheat.burnPower,V.accelOverheat.burnMs]},now,id,this.skillBase(player,mod,sk,now));
    }
    if (own.comboAccelTwin&&ctx.skill&&ctx.skill.fast&&ctx.skill.twin) factor*=1+V.comboAccelTwin.swordBonus;
    // 박자 걷기: every sword hit deals +50% for 1.5s after casting dash.
    if (sk.beat&&now<sk.beat.until) factor+=sk.beat.power;
    // 연쇄 돌입: a dash that connects comes straight back; the chain length is capped so
    // the stacked dash invulnerability can never run forever.
    if (own.chainRush&&ctx.main&&ctx.skill.dash) {
      const chain=sk.rushChain||0;
      if (own.endlessRush) factor*=1+chain*V.endlessRush.damage;
      if (!sk.rushHit&&chain<(own.endlessRush?V.endlessRush.maxChains:V.chainRush.maxChains)) {
        sk.rushHit=true;sk.rushHitAt=now;
        sk.refunds.push({id:'blink',ms:V.chainRush.refundMs});sk.free=sk.free||{};sk.free.blink=true;
      }
    }
    if (own.dashRefund&&ctx.main&&ctx.skill.dash&&sk.dashRefundSeen&&!sk.dashRefundSeen.has(e.id)) {
      const v=V.dashRefund,n=sk.dashRefundSeen.size;
      sk.dashRefundSeen.add(e.id);
      const before=1-Math.pow(1-v.perHit,n),after=Math.min(v.max,1-Math.pow(1-v.perHit,n+1));
      if (after>before) sk.refunds.push({id:'blink',pct:(after-before)/(1-before)});
    }
    // weakSpot's crit chance joins the shared crit roll in enemies.js attack().
    if (own.balance&&sk.balanceReady&&this.icd(sk,'balance',V.balance.intervalMs,now)) {sk.balanceReady=false;ctx.extra+=V.balance.power;}
    if (own.healToHarm&&now<(sk.harmUntil||0)) factor*=V.healToHarm.damage;
    if (own.savedMana&&(now%V.savedMana.cycleMs)>=V.savedMana.lockMs) factor*=V.savedMana.damage;
    if (own.slowReverse&&ctx.main&&sk.slowLoad&&sk.slowLoad.left>0&&now<sk.slowLoad.until) {
      sk.slowLoad.left--;
      this.applyStatus(e,{slow:[sk.slowLoad.factor,V.slowReverse.slowMs]},now,id,0);
    }
    if (own.frostlet&&ctx.main&&this.icd(sk,'frostlet',V.frostlet.intervalMs,now)) this.applyStatus(e,{slow:[V.frostlet.slow,V.frostlet.slowMs]},now,id,0);
    if (own.xF08&&ctx.blade==='main'&&e.iceBreak?.[id]>now) {
      ctx.extra+=V.xF08.power;
      ctx.after.push(landed=>{
        if (!landed) return;
        delete e.iceBreak[id];
        this.addRenderZone('xF08','iceBreak',e,now,240,{owner:id,look:'iceBreak',r:e.r});
      });
    }
    if (own.xQ02&&ctx.main&&ctx.thrust) {
      if (own.pullStitches) this.batch32Stitch(e,id,ctx,now);
      ctx.after.push(landed=>{
        if (landed&&e.hp>0) this.bleed(e,id,Math.round(ctx.base*V.xQ02.power),now,V.xQ02.durationMs);
      });
    }
    if (own.glance&&ctx.main&&ctx.inner&&this.icd(sk,'glance',V.glance.intervalMs,now)) this.giveShield({sk,player,now},V.glance.shield*H(player),V.glance.shieldMs);
    if (ctx.main&&ctx.tip&&own.tipWatch&&++sk.tipHits>=V.tipWatch.hits) {sk.tipHits=0;sk.tipBuffReady=true;}
    if (own.kindling) {const k=e.kindle&&e.kindle.by===id?e.kindle:{by:id,n:0,at:0};k.n++;if (k.n>=V.kindling.hits&&now>=k.at){k.n=0;k.at=now+V.kindling.cooldownMs;this.burn(e,id,Math.max(1,Math.round(ctx.base*V.kindling.power)),now);}e.kindle=k;}
    if (own.codeEcho&&this.icd(sk,'codeEcho',V.codeEcho.intervalMs,now)) {
      const v=V.codeEcho;
      this.zones.push({id:`z-${++this.sequence}`,owner:id,skill:'codeEcho',look:'synAnomalyGlitch',tag:'codeEcho',shape:'circle',x:e.x,y:e.y,r:v.radius,born:now,armAt:now+v.delayMs,nextAt:now+v.delayMs,ticksLeft:1,until:now+v.delayMs+260,power:v.power,base:ctx.base,hitIds:new Set(),aug:true,warn:true});
    }
    if (own.rainbowKing&&now>=(sk.rainbowPauseUntil||0)&&++sk.sevenHits>=V.rainbowKing.hits) {
      const rk=V.rainbowKing;
      sk.sevenHits=0;
      const pick=Math.floor(this.random()*7);
      if (pick===0) {
        this.zones.push({id:`z-${++this.sequence}`,owner:id,skill:'rainbowKing',look:'rainbowKing',shape:'circle',x:player.x,y:player.y,r:rk.novaRadius,born:now,armAt:now,nextAt:now,ticksLeft:1,until:now+300,power:rk.novaPower,push:rk.novaPush,pushOut:true,base:ctx.base,hitIds:new Set(),aug:true});
      } else if (pick===1) {
        sk.buffs.push({dmg:rk.damage,steal:0,until:now+rk.durationMs});
        sk.rainbowPauseUntil=now+rk.durationMs;
        sk.flags.rainbowSpin=rk.durationMs;
      } else if (pick===2) {
        this.giveHeal({sk,player,mod,now},rk.heal*H(player));
        this.giveShield({sk,player,now},rk.shield*H(player),rk.durationMs);
        sk.flags.rainbowSpeed=rk.durationMs;
      } else if (pick===3) {
        this.enemies.filter(o=>!(o.spawnUntil>now)&&!(o.invulnUntil>now)&&o.hp>0&&near(o,player)<rk.boltRange+o.r).sort((a,b)=>near(a,player)-near(b,player)).slice(0,rk.boltCount)
          .forEach(o=>this.damageEnemy(o,Math.round(ctx.base*rk.boltPower),id,{flags:{lightning:true,aug:'rainbowKing',fromX:player.x,fromY:player.y}},now));
      } else if (pick===4) {
        this.zones.push({id:`z-${++this.sequence}`,owner:id,skill:'bladeRain',look:'bladeRain',tag:'rain',shape:'circle',x:player.x,y:player.y,r:rk.rainRadius,born:now,armAt:now,nextAt:now,every:rk.rainIntervalMs,ticksLeft:rk.rainTicks,until:now+rk.durationMs,power:rk.rainPower,base:ctx.base,status:{slow:[rk.rainSlow,rk.rainSlowMs]},hitIds:new Set(),aug:true,follow:true});
      } else if (pick===5) {
        sk.activeUntil=sk.activeUntil||{};sk.activeUntil.giantRainbow=now+rk.durationMs;
        sk.rainbowPauseUntil=now+rk.durationMs;
        sk.flags.giantRainbow=rk.durationMs;
      } else {
        const baseA=Number.isFinite(player.sw_angle)?player.sw_angle:0;
        for (let k=-3;k<=3;k++) {
          this.addZone(ctx,'needleRain',{look:'needleRain',tag:'needle'+((k+3)%5),shape:'line',at:'self',len:rk.needleLength,
            w:rk.needleWidth,power:rk.needlePower,push:rk.needlePush},{angle:baseA+k*rk.needleSpread*Math.PI/180,aug:true});
        }
      }
      sk.flags.rainbowProc=pick+1;
    }
    factor*=this.batch30Strike(player,sk,mod,e,ctx,now);
    factor*=this.batch31Strike(player,sk,mod,e,ctx,now);
    factor*=this.batch32Strike(player,sk,mod,e,ctx,now);
    factor*=this.batch33Strike(player,sk,mod,e,ctx,now);
    factor*=this.batch35Strike(player,sk,mod,e,ctx,now);
    if (own.comboRhythm&&ctx.main) {
      const seen=sk.rhythmAt||(sk.rhythmAt=new Map()),last=seen.get(e.id);
      if (last!==undefined&&now-last<=V.comboRhythm.windowMs) sk.flags.rhythm=(sk.flags.rhythm||0)+1;
      seen.set(e.id,now);
      if (seen.size>64) for (const [k,t] of seen) if (now-t>V.comboRhythm.windowMs) seen.delete(k);
    }
    if (own.frictionHeat&&ctx.main&&(sk.heatHits=(sk.heatHits||0)+1)>=V.frictionHeat.hits) {
      const v=V.frictionHeat;
      sk.heatHits=0;
      this.zones.push(this.demoBlast({id:`z-${++this.sequence}`,owner:id,skill:'emberBloom',look:'emberBloom',tag:'ember',shape:'circle',x:e.x,y:e.y,r:v.radius,born:now,armAt:now,nextAt:now,ticksLeft:1,until:now+300,power:v.power,base:ctx.base,
        status:{burn:[v.burn,v.burnMs]},hitIds:new Set(),aug:true},now));
    }
    if (own.refluxBlade&&ctx.main&&!ctx.skill.reflux&&now>=(sk.refluxLockUntil||0)&&(sk.refluxHits=(sk.refluxHits||0)+1)>=V.refluxBlade.hits) {
      sk.refluxHits=0;sk.refluxLockUntil=now+V.refluxBlade.rewindMs*2+REFLUX_LATENCY_MS;sk.flags.reflux=1;
    }
    if (own.straightLunge&&ctx.main&&now>=(sk.lungeAt||0)) {
      sk.lungeAt=now+V.straightLunge.intervalMs;sk.flags.lunge=V.straightLunge.reachMs;factor*=V.straightLunge.damage;
    }
    if (own.voidSlash&&ctx.main&&ctx.skill.voidReady&&ctx.skill.voidToken>(state.voidUsed||0)) {
      const v=V.voidSlash;
      state.voidUsed=ctx.skill.voidToken;
      this.zones.push({id:`z-${++this.sequence}`,owner:id,skill:'voidSlash',look:'voidSlash',shape:'line',x:player.x,y:player.y,angle:Math.atan2(-Math.cos(ctx.angle),-Math.sin(ctx.angle)),len:v.length,w:v.width,born:now,armAt:now,nextAt:now,ticksLeft:1,until:now+300,power:v.power,base:ctx.base,hitIds:new Set(),aug:true});
    }
    if (ctx.main) {
      sk.hits++;
      if (own.luckySeven&&(sk.lucky=(sk.lucky||0)+1)>=V.luckySeven.hits) {sk.lucky=0;factor*=V.luckySeven.damage;}
      if (own.nebula&&sk.hits%V.nebula.hits===0&&this.icd(sk,'nebula',V.nebula.intervalMs,now)) {sk.nebulaUntil=now+V.nebula.durationMs;sk.flags.nebula=V.nebula.durationMs;}
      sk.distinct=sk.distinct.filter(d=>now-d.at<V.turnEconomy.windowMs);
      if (!sk.distinct.some(d=>d.id===e.id)) sk.distinct.push({id:e.id,at:now});
      if (own.turnEconomy&&new Set(sk.distinct.map(d=>d.id)).size>=V.turnEconomy.targets&&this.icd(sk,'turn',V.turnEconomy.intervalMs,now)) {sk.distinct=[];sk.refunds.push({longest:true,ms:V.turnEconomy.refundMs});}
    }
    this.batch17Strike(player,sk,mod,e,ctx,now);
    this.batch19Strike(player,sk,mod,e,ctx,now);
    this.batch20Strike(player,sk,mod,e,ctx,now);
    this.batch21Strike(player,sk,mod,e,ctx,now);
    factor*=this.batch24Strike(id,mod,e,ctx,now);
    // A periodic blood seal triggers on the next direct sword hit.
    if (ctx.main&&e.seal&&e.seal.by===id&&e.seal.until>now&&++e.seal.hits>=e.seal.need) {
      const s=e.seal;e.seal=null;
      ctx.after.push(()=>{
        const amount=Math.round(s.base*s.power);
        this.damageEnemy(e,amount,id,{flags:{skill:'bloodSeal'}},now);
        if(s.heal)this.giveHeal({sk,player,mod,now},H(player)*s.heal);
      });
    }
    return factor;
  },
  // Everything a /enemy/attack response carries for the expansion.
  attackExtras(player,state,mod,result,now,nonVampExtra=0,dealt=0){
    const id=String(player._id),sk=this.sk(state),own=mod.own,h=H(player);
    const totalDealt=(sk.dealt||0)+dealt;
    const ctx={player,sk,mod,now,id};
    let heal=sk.pendingHeal||0;sk.pendingHeal=0;
    if (own.veilRazorAura&&now<(sk.veilUntil||0)&&now>=(sk.veilAuraAt||0)) {
      sk.veilAuraAt=now+V.veilRazorAura.everyMs;
      this.zones.push({id:`z-${++this.sequence}`,owner:id,skill:'bladeVeil',look:'ringBurst',tag:'veilRazorAura',shape:'circle',x:player.x,y:player.y,r:V.veilRazorAura.radius,born:now,armAt:now,nextAt:now,ticksLeft:1,until:now+200,power:V.veilRazorAura.power,base:this.skillBase(player,mod,sk,now),status:{bleed:[V.veilRazorAura.bleedPower,V.veilRazorAura.bleedMs]},hitIds:new Set(),aug:true});
    }
    if (own.igniteFireTrail&&now<(state.igniteUntil||0)) {
      if (!sk.fireTrailPos) sk.fireTrailPos={x:player.x,y:player.y};
      if (Math.hypot(player.x-sk.fireTrailPos.x,player.y-sk.fireTrailPos.y)>=V.igniteFireTrail.spacing) {
        sk.fireTrailPos={x:player.x,y:player.y};
        const active=this.zones.filter(z=>z.owner===id&&z.tag==='fireTrail'&&z.until>now);
        if (active.length>=V.igniteFireTrail.maxSegments) active[0].until=now;
        const v=V.igniteFireTrail;
        this.zones.push({id:`z-${++this.sequence}`,owner:id,skill:'ignite',look:'emberField',tag:'fireTrail',shape:'circle',x:player.x,y:player.y,r:v.radius,born:now,armAt:now,nextAt:now,ticksLeft:Math.round(v.durationMs/v.everyMs),every:v.everyMs,until:now+v.durationMs,power:v.power,base:this.skillBase(player,mod,sk,now),status:{burn:[0.3,3000]},hitIds:new Set(),fire:true,aug:true});
      }
    }
    if (own.ghostAutoPhase&&now<(sk.ghostUntil||0)&&this.icd(sk,'ghostAutoHeal',1000,now)) heal+=Math.round(h*V.ghostAutoPhase.healPerSec*mod.healScale);
    if (own.bloodFuelCrimsonLord&&now<(sk.bloodFuelUntil||0)&&totalDealt>0) sk.crimsonLordPool=(sk.crimsonLordPool||0)+totalDealt*V.bloodFuelCrimsonLord.storeShare;
    if (own.bloodFuelPerpetualEngine) {
      if (now>=(sk.bloodFuelUntil||0)&&totalDealt>0) heal+=Math.round(totalDealt*V.bloodFuelPerpetualEngine.passiveLifesteal*mod.healScale);
      if (now<(sk.bloodFuelUntil||0)&&this.icd(sk,'perpetualLance',V.bloodFuelPerpetualEngine.everyMs,now)) {
        const v=V.bloodFuelPerpetualEngine,t=this.enemies.filter(e=>!(e.spawnUntil>now)&&!(e.invulnUntil>now)&&e.hp>0&&Math.hypot(e.x-player.x,e.y-player.y)<=v.lanceRange+e.r).sort((a,b)=>Math.hypot(a.x-player.x,a.y-player.y)-Math.hypot(b.x-player.x,b.y-player.y))[0];
        if (t) {const ang=Math.atan2(t.y-player.y,t.x-player.x),shared=new Set();for (const k of [-0.15,0,0.15]) this.zones.push({id:`z-${++this.sequence}`,owner:id,skill:'bloodFuel',look:'thrust',tag:'bloodLance',shape:'line',x:player.x,y:player.y,angle:ang+k,len:v.lanceRange,w:v.lanceWidth,born:now,armAt:now,nextAt:now,ticksLeft:1,until:now+220,power:v.lancePower,base:this.skillBase(player,mod,sk,now),hitIds:shared,aug:true});}
      }
    }
    if (own.healEternalSpring) {
      if (now<(sk.healUntil||0)&&this.icd(sk,'eternalSpring',V.healEternalSpring.tickMs,now)) {
        const v=V.healEternalSpring;
        for (const s of this.projectiles) if (s.owner==='enemy'&&s.until>now&&!s.unblockable&&Math.hypot(s.x-player.x,s.y-player.y)<=v.auraRadius) this.clearShot(s,id,now);
        this.zones.push({id:`z-${++this.sequence}`,owner:id,skill:'heal',look:'sanctuary',tag:'eternalSpring',shape:'circle',x:player.x,y:player.y,r:v.auraRadius,born:now,armAt:now,nextAt:now,ticksLeft:1,until:now+200,power:v.auraPower,base:this.skillBase(player,mod,sk,now),hitIds:new Set(),follow:true,aug:true});
      }
      if (now>=(sk.healUntil||0)&&this.icd(sk,'eternalSpringPassive',1000,now)) heal+=Math.round(h*V.healEternalSpring.passiveHealPerSec*mod.healScale);
    }
    if (own.exhaustCurseDomain&&now<(sk.exhaustDomainUntil||0)&&now>=(sk.exhaustDomainAt||0)) {
      const v=V.exhaustCurseDomain;sk.exhaustDomainAt=now+v.everyMs;
      for (const e of this.enemies) if (e.hp>0&&Math.hypot(e.x-player.x,e.y-player.y)<=v.radius+e.r) {e.exhaustUntil=Math.max(e.exhaustUntil||0,now+1200);e.exhaustBy=id;}
      this.zones.push({id:`z-${++this.sequence}`,owner:id,skill:'exhaust',look:'exhaustRing',tag:'exhaustDomain',shape:'circle',x:player.x,y:player.y,r:v.radius,born:now,armAt:now,nextAt:now,ticksLeft:1,until:now+200,power:v.power,base:this.skillBase(player,mod,sk,now),hitIds:new Set(),follow:true,aug:true});
    }
    if (own.veilCitadelStorm) {
      if (now<(sk.veilUntil||0)) {
        const v=V.veilCitadelStorm;
        for (const s of this.projectiles) if (s.owner==='enemy'&&s.until>now&&!s.unblockable&&Math.hypot(s.x-player.x,s.y-player.y)<=70+(s.r||8)) {
          s.owner='player';s.sourceId=id;s.vx=-s.vx*v.reflectSpeed;s.vy=-s.vy*v.reflectSpeed;
          s.damage=Math.max(1,Math.round(this.skillBase(player,mod,sk,now)*v.reflectPower));s.until=now+v.flightMs;
        }
      } else if (this.icd(sk,'veilCitadelPassive',V.veilCitadelStorm.passiveEveryMs,now)) {
        this.giveShield(ctx,V.veilCitadelStorm.passiveShield*h,V.veilCitadelStorm.passiveShieldMs,'veilCitadel');
      }
    }
    if (own.igniteSolarBlade&&now<(state.igniteUntil||0)&&this.icd(sk,'igniteSolarAura',V.igniteSolarBlade.auraEveryMs,now)) {
      this.zones.push({id:`z-${++this.sequence}`,owner:id,skill:'ignite',look:'igniteBurst',tag:'solarAura',shape:'circle',x:player.x,y:player.y,r:V.igniteSolarBlade.auraRadius,born:now,armAt:now,nextAt:now,ticksLeft:1,until:now+200,power:V.igniteSolarBlade.auraPower,base:this.skillBase(player,mod,sk,now),status:{burn:[0.3*V.igniteSolarBlade.burnMult,3000]},hitIds:new Set(),fire:true,follow:true,aug:true});
    }
    if (own.igniteSupernova&&(sk.supernovaHeat||0)>=V.igniteSupernova.threshold&&this.icd(sk,'igniteSupernova',V.igniteSupernova.icdMs,now)) {
      sk.supernovaHeat-=V.igniteSupernova.threshold;
      const v=V.igniteSupernova,shared=new Set(),base=this.skillBase(player,mod,sk,now);
      this.zones.push({id:`z-${++this.sequence}`,owner:id,skill:'ignite',look:'igniteFusion',tag:'supernova',shape:'circle',x:player.x,y:player.y,r:v.radius,born:now,armAt:now,nextAt:now,ticksLeft:1,until:now+260,power:v.power,base,status:{stun:v.stunMs},hitIds:shared,fire:true,aug:true});
      const hotEnemy=this.enemies.filter(e=>!(e.spawnUntil>now)&&!(e.invulnUntil>now)&&e.hp>0&&e.burnUntil>now).sort((a,b)=>b.hp-a.hp)[0];
      if (hotEnemy) this.zones.push({id:`z-${++this.sequence}`,owner:id,skill:'ignite',look:'igniteFusion',tag:'supernova',shape:'circle',x:hotEnemy.x,y:hotEnemy.y,r:v.radius,born:now,armAt:now,nextAt:now,ticksLeft:1,until:now+260,power:v.power,base,status:{stun:v.stunMs},hitIds:shared,fire:true,aug:true});
    }
    if (own.ghostPhantomLord) {
      if (now<(sk.ghostUntil||0)&&this.icd(sk,'phantomLordBlades',V.ghostPhantomLord.everyMs,now)) {
        const v=V.ghostPhantomLord,targets=this.enemies.filter(e=>!(e.spawnUntil>now)&&!(e.invulnUntil>now)&&e.hp>0&&Math.hypot(e.x-player.x,e.y-player.y)<=v.range+e.r).sort((a,b)=>Math.hypot(a.x-player.x,a.y-player.y)-Math.hypot(b.x-player.x,b.y-player.y)).slice(0,v.targets);
        const dmg=Math.max(1,Math.round(this.skillBase(player,mod,sk,now)*v.power));
        for (const e of targets) {this.damageEnemy(e,dmg,id,{flags:{aug:'ghostPhantomLord',fromX:player.x,fromY:player.y}},now);e.stunUntil=Math.max(e.stunUntil||0,now+v.stunMs);}
      }
      if (now>=(sk.ghostUntil||0)&&this.icd(sk,'phantomPassive',V.ghostPhantomLord.passiveIcdMs,now)) sk.ghostUntil=now+V.ghostPhantomLord.passiveMs;
    }
    if (own.healRadiantBlades&&now<(sk.healUntil||0)&&this.icd(sk,'healRadiantBlades',400,now)) {
      this.zones.push({id:`z-${++this.sequence}`,owner:id,skill:'heal',look:'ringBurst',tag:'healRadiantBlade',shape:'circle',x:player.x,y:player.y,r:185,born:now,armAt:now,nextAt:now,ticksLeft:1,until:now+180,power:V.healRadiantBlades.bladePower,base:this.skillBase(player,mod,sk,now),hitIds:new Set(),aug:true});
    }
    if (own.bloodFuelCrimsonBlades&&now<(sk.bloodFuelUntil||0)&&this.icd(sk,'crimsonBlades',400,now)) {
      this.zones.push({id:`z-${++this.sequence}`,owner:id,skill:'bloodFuel',look:'ringBurst',tag:'crimsonBlades',shape:'circle',x:player.x,y:player.y,r:185,born:now,armAt:now,nextAt:now,ticksLeft:1,until:now+180,power:V.bloodFuelCrimsonBlades.power,base:this.skillBase(player,mod,sk,now),status:{slow:[V.bloodFuelCrimsonBlades.slow,V.bloodFuelCrimsonBlades.slowMs]},hitIds:new Set(),aug:true});
    }
    if (own.veilOrbitBlades&&now<(sk.veilUntil||0)&&this.icd(sk,'veilOrbitBlades',350,now)) {
      this.zones.push({id:`z-${++this.sequence}`,owner:id,skill:'bladeVeil',look:'ringBurst',tag:'veilOrbit',shape:'circle',x:player.x,y:player.y,r:175,born:now,armAt:now,nextAt:now,ticksLeft:1,until:now+180,power:V.veilOrbitBlades.power,base:this.skillBase(player,mod,sk,now),hitIds:new Set(),aug:true});
    }
    if (own.veilBladeBarrage&&now<(sk.veilUntil||0)&&this.icd(sk,'veilBladeBarrage',V.veilBladeBarrage.everyMs,now)) {
      const v=V.veilBladeBarrage,t=this.enemies.filter(e=>!(e.spawnUntil>now)&&!(e.invulnUntil>now)&&e.hp>0&&Math.hypot(e.x-player.x,e.y-player.y)<=500+e.r).sort((a,b)=>Math.hypot(a.x-player.x,a.y-player.y)-Math.hypot(b.x-player.x,b.y-player.y))[0];
      if (t) {
        const ang=Math.atan2(t.y-player.y,t.x-player.x),shared=new Set();
        for (const k of [-0.5,0.5]) this.zones.push({id:`z-${++this.sequence}`,owner:id,skill:'bladeVeil',look:'thrust',tag:'veilBarrage',shape:'line',x:player.x,y:player.y,angle:ang+k*v.spreadDeg*Math.PI/180,len:v.len,w:v.width,born:now,armAt:now,nextAt:now,ticksLeft:1,until:now+220,power:v.power,base:this.skillBase(player,mod,sk,now),hitIds:shared,aug:true});
      }
    }
    if (own.exhaustMiasmaAura&&now<(sk.exhaustMiasmaUntil||0)) {
      const v=V.exhaustMiasmaAura;
      for (const s of this.projectiles) if (s.owner==='enemy'&&s.until>now&&!s.miasmaSlowed&&Math.hypot(s.x-player.x,s.y-player.y)<=v.radius) {s.miasmaSlowed=true;s.vx*=v.shotSlow;s.vy*=v.shotSlow;}
      if (now>=(sk.exhaustMiasmaAt||0)) {
        sk.exhaustMiasmaAt=now+v.everyMs;
        for (const e of this.enemies) if (e.hp>0&&Math.hypot(e.x-player.x,e.y-player.y)<=v.radius+e.r) {e.exhaustUntil=Math.max(e.exhaustUntil||0,now+1000);e.exhaustBy=id;}
        this.zones.push({id:`z-${++this.sequence}`,owner:id,skill:'exhaust',look:'exhaustRing',tag:'exhaustMiasma',shape:'circle',x:player.x,y:player.y,r:v.radius,born:now,armAt:now,nextAt:now,ticksLeft:1,until:now+200,power:v.power,base:this.skillBase(player,mod,sk,now),hitIds:new Set(),follow:true,aug:true});
      }
    }
    if (own.decoyVortexDoll||own.decoyBulletSponge||own.decoyMarchingGolem) {
      for (const d of this.decoys) if (d.owner===id&&d.until>now&&d.hp>0) {
        if (own.decoyMarchingGolem) {
          const v=V.decoyMarchingGolem,t=this.enemies.filter(e=>!(e.spawnUntil>now)&&!(e.invulnUntil>now)&&e.hp>0).sort((a,b)=>Math.hypot(a.x-d.x,a.y-d.y)-Math.hypot(b.x-d.x,b.y-d.y))[0];
          const dt=Math.min(.25,Math.max(0,now-(d.golemMoveAt??now))/1000);d.golemMoveAt=now;
          if (t) {const dist=Math.hypot(t.x-d.x,t.y-d.y)||1,gap=(t.r||20)+24*(d.size||1);if (dist>gap) {const step=Math.min(dist-gap,v.moveSpeed*dt);d.x+=(t.x-d.x)/dist*step;d.y+=(t.y-d.y)/dist*step;}}
          if (!d.golemAt||now>=d.golemAt) {
            d.golemAt=now+v.everyMs;
            this.zones.push({id:`z-${++this.sequence}`,owner:id,skill:'decoy',look:'ringBurst',tag:'golemSlam',shape:'circle',x:d.x,y:d.y,r:v.radius,born:now,armAt:now,nextAt:now,ticksLeft:1,until:now+240,power:v.power,base:this.skillBase(player,mod,sk,now),status:{stun:v.stunMs},hitIds:new Set(),aug:true});
          }
        }
        if (own.decoyVortexDoll&&(!d.vortexAt||now>=d.vortexAt)) {
          const v=V.decoyVortexDoll;d.vortexAt=now+v.everyMs;
          for (const e of this.enemies) if (e.hp>0&&e.tier!=='boss'&&!e.fixed&&Math.hypot(e.x-d.x,e.y-d.y)<=v.radius+e.r) {
            const dx=d.x-e.x,dy=d.y-e.y,dist=Math.hypot(dx,dy)||1;
            e.pushVx=(e.pushVx||0)+dx/dist*v.pull;e.pushVy=(e.pushVy||0)+dy/dist*v.pull;
          }
          this.zones.push({id:`z-${++this.sequence}`,owner:id,skill:'decoy',look:'ringBurst',tag:'decoyVortex',shape:'circle',x:d.x,y:d.y,r:v.radius,born:now,armAt:now,nextAt:now,ticksLeft:1,until:now+240,power:v.power,base:this.skillBase(player,mod,sk,now),status:{stun:v.stunMs},hitIds:new Set(),aug:true});
        }
        if (own.decoyBulletSponge) {
          const v=V.decoyBulletSponge;
          for (const s of this.projectiles) if (s.owner==='enemy'&&s.until>now&&!s.unblockable&&Math.hypot(s.x-d.x,s.y-d.y)<=v.attractRadius) {
            if (Math.hypot(s.x-d.x,s.y-d.y)<=32+(s.r||8)) {this.clearShot(s,id,now);d.spongeCharges=Math.min(this.stackCap(v.maxCharges,mod),(d.spongeCharges||0)+Math.max(1,this.stackStep(sk,'decoyBulletSponge',1,mod)));}
            else {const spd=Math.hypot(s.vx,s.vy)||200,ang=Math.atan2(d.y-s.y,d.x-s.x);s.vx=Math.cos(ang)*spd;s.vy=Math.sin(ang)*spd;}
          }
          if ((!d.spongeAt||now>=d.spongeAt)&&(d.spongeCharges||0)>0) {
            d.spongeAt=now+v.everyMs;
            const t=this.enemies.filter(e=>!(e.spawnUntil>now)&&!(e.invulnUntil>now)&&e.hp>0&&Math.hypot(e.x-d.x,e.y-d.y)<=v.range+e.r).sort((a,b)=>Math.hypot(a.x-d.x,a.y-d.y)-Math.hypot(b.x-d.x,b.y-d.y))[0];
            if (t) this.zones.push({id:`z-${++this.sequence}`,owner:id,skill:'decoy',look:'thrust',tag:'decoyBeam',shape:'line',x:d.x,y:d.y,angle:Math.atan2(t.y-d.y,t.x-d.x),len:v.range,w:v.width,born:now,armAt:now,nextAt:now,ticksLeft:1,until:now+220,power:d.spongeCharges*v.powerPerCharge,base:this.skillBase(player,mod,sk,now),hitIds:new Set(),aug:true});
            d.spongeCharges=0;
          }
        }
      }
    }
    let hotTicked=false;
    if (sk.hot&&sk.hot.left>0&&now>=sk.hot.nextAt) {
      sk.hot.left--;sk.hot.nextAt+=(sk.hot.stepMs||1000);
      const pct=sk.hot.left===0?sk.hot.last:sk.hot.pct;
      heal+=Math.round(pct*h*mod.healScale);
      if (sk.hot.skill==='heal'&&own.healBulletPurge) {
        let cleared=0;
        for (const s of this.projectiles) if (s.owner==='enemy'&&s.until>now&&!s.unblockable&&Math.hypot(s.x-player.x,s.y-player.y)<=V.healBulletPurge.clearRadius) {this.clearShot(s,id,now);cleared++;}
        if (cleared>0) {
          const addPct=Math.min(V.healBulletPurge.maxShield-(sk.healPurgeShield||0),cleared*V.healBulletPurge.shieldPerClear);
          if (addPct>0) {sk.healPurgeShield=(sk.healPurgeShield||0)+addPct;this.giveShield(ctx,addPct*h,V.healBulletPurge.shieldMs,'healBulletPurge');}
        }
      }
      if (sk.hot.skill==='heal'&&own.healBeamSmite) {
        const v=V.healBeamSmite,targets=this.enemies.filter(e=>!(e.spawnUntil>now)&&!(e.invulnUntil>now)&&e.hp>0&&Math.hypot(e.x-player.x,e.y-player.y)<=v.range+e.r).sort((a,b)=>Math.hypot(a.x-player.x,a.y-player.y)-Math.hypot(b.x-player.x,b.y-player.y)).slice(0,v.targets);
        const dmg=Math.max(1,Math.round(this.skillBase(player,mod,sk,now)*v.power));
        for (const e of targets) {this.damageEnemy(e,dmg,id,{flags:{aug:'healBeamSmite',smite:true,r:e.r}},now);e.stunUntil=Math.max(e.stunUntil||0,now+v.stunMs);}
      }
      if (sk.hot.skill==='heal') {hotTicked=true;this.batch35HealTick(ctx);}
    }
    for (const z of this.zones) if (z.sanctum&&z.owner===id&&now<z.until&&near(z,player)<z.r&&now>=(z.healAt||0)) {z.healAt=now+1000;heal+=Math.round(z.sanctum.heal*h*mod.healScale);}
    if (sk.record&&now>=sk.record.until) {
      const r=sk.record;sk.record=null;
      const back=(r.max?Math.min(r.taken*r.share,r.max*h):r.taken*r.share)*mod.healScale;heal+=Math.round(back);
    }
    if (sk.oathUntil&&now>=sk.oathUntil) {heal+=Math.round((sk.oathHeal||0)*h*mod.healScale);sk.oathUntil=0;sk.oathHeal=0;}
    if (own.dawnForge&&this.icd(sk,'dawnForgeHeal',V.dawnForge.healIntervalMs,now)) heal+=Math.round(h*V.dawnForge.heal*mod.healScale);
    if (own.sheath&&(now%V.sheath.cycleMs)>=V.sheath.lockMs) {
      const cyc=Math.floor(now/V.sheath.cycleMs);
      if (sk.sheathCycle!==cyc) {sk.sheathCycle=cyc;this.giveShield(ctx,V.sheath.shield*h,V.sheath.shieldMs);}
    }
    // Kill-driven commons.
    const kills=result.kills||0;
    if (kills&&own.smallWin) {
      sk.kills+=kills;
      // Growth lives on the player so progression.syncSync folds it into hpmax.
      while (sk.kills>=V.smallWin.kills) {sk.kills-=V.smallWin.kills;player.smallWinStacks=(player.smallWinStacks||0)+1;}
    }
    if (kills&&own.luckySeven) {
      sk.luckyKills=(sk.luckyKills||0)+kills;
      while (sk.luckyKills>=V.luckySeven.kills) {sk.luckyKills-=V.luckySeven.kills;heal+=Math.round(V.luckySeven.heal*h*mod.healScale);}
    }
    const nonVampHeal=heal+nonVampExtra;
    // Lifesteal from buffs (F07): excluded from healToHarm.
    const steal=sk.buffs.filter(b=>b.until>now).reduce((m,b)=>Math.max(m,b.steal),0);
    if (steal&&totalDealt) heal+=Math.round(totalDealt*steal*(mod.healScale||1));
    sk.dealt=0;
    heal+=this.batch35Extras(ctx,state,heal+nonVampExtra,hotTicked);
    if (sk.shieldSrc&&!(player.shield>0)&&now>=sk.shieldSrcUntil) sk.shieldSrc=null;
    if (own.healToHarm&&nonVampHeal>0) sk.harmUntil=now+V.healToHarm.durationMs;
    if (heal+nonVampExtra>0&&own.dawnForge) sk.forge=Math.min(V.dawnForge.cap*(mod.stackCapMult||1)*this.skillBase(player,mod,sk,now),(sk.forge||0)+(heal+nonVampExtra)*V.dawnForge.gain*(1+(mod.stackRate||0)));
    cooldownSync.applyServerRefunds(state,sk,player,mod,now,rules,V);
    this.batch26ParrySync(sk,now);
    sk.flags.blitzFrenzyUntil=sk.blitzFrenzyUntil||0;
    sk.flags.ringCrusherUntil=sk.ringCrusherUntil||0;
    sk.flags.ringCrusherLenMult=now<(sk.ringCrusherUntil||0)?(sk.ringCrusherLenMult||1):1;
    sk.flags.goldenFeverUntil=sk.goldenFeverUntil||0;
    sk.flags.grazeSpinUntil=sk.grazeSpinUntil||0;
    sk.flags.grazeSpinBonus=sk.grazeSpinBonus||0;
    sk.flags.dualSpellSpinUntil=sk.dualSpellSpinUntil||0;
    sk.flags.dualSpellSpinBonus=sk.dualSpellSpinBonus||0;
    sk.flags.variantCoreSpinUntil=sk.variantCoreSpinUntil||0;
    const extra={heal,shield:sk.pendingShield||0,shieldMs:sk.pendingShieldMs||0,shieldCap:sk.pendingShieldCap||0,shieldAdd:Math.round(sk.shieldAdd||0),hpCost:sk.hpCost||0,refunds:sk.refunds,cooldownSync:sk.cooldownSync||[],flags:sk.flags,
      ...(own.miniShield&&sk.mini?{mini:{up:sk.mini.back.slice(0,V.miniShield.count+(mod.synergy&&mod.synergy.summoner>=9&&now<(sk.synSummonFrenzyUntil||0)?2:0)).map(t=>now>=t),a:now/1000*V.miniShield.turnSpeed%(Math.PI*2),sz:sk.mini.size||1}}:{}),...(wardOn(own)?{ward:!!sk.wardReady}:{})};
    if (sk.immortalSelfHeal>0) {sk.immortalWaveHeal=(sk.immortalWaveHeal||0)+sk.immortalSelfHeal;sk.immortalSelfHeal=0;}
    sk.pendingShield=0;sk.pendingShieldMs=0;sk.pendingShieldCap=0;sk.shieldAdd=0;sk.hpCost=0;sk.refunds=[];sk.cooldownSync=[];sk.flags={};sk._resetAllApplied=false;
    return extra;
  },
  // Trails (E12) sample the player's position on each attack.
  sampleTrail(player,state,now){
    const sk=this.sk(state);
    if ((!sk.trail||now>=sk.trail.until)&&sk.ghostUntil>now&&modifiers(player.augments).own.stormTrail)
      sk.trail={until:sk.ghostUntil,r:V.stormTrail.radius,last:V.stormTrail.durationMs,power:V.stormTrail.power,base:this.skillBase(player,modifiers(player.augments),sk,now),lx:null,ly:null};
    if (sk.ghostUntil>now) {
      const gMod=modifiers(player.augments),gOwn=gMod.own;
      if (gOwn.ghostChillPass||gOwn.ghostReapCd||gOwn.ghostCritAmbush||gOwn.ghostSoulSiphon||gOwn.ghostHauntMark) {
        if (gOwn.ghostReapCd&&(!sk.ghostReap||sk.ghostReap.until!==sk.ghostUntil)) sk.ghostReap={until:sk.ghostUntil,refunded:0,passed:new Set()};
        if (gOwn.ghostSoulSiphon&&(!sk.ghostSiphon||sk.ghostSiphon.until!==sk.ghostUntil)) sk.ghostSiphon={until:sk.ghostUntil,healed:0,passed:new Set()};
        if (gOwn.ghostCritAmbush&&(!sk.ghostAmbush||sk.ghostAmbush.until!==sk.ghostUntil)) sk.ghostAmbush={until:sk.ghostUntil,passed:new Set()};
        const pr=player.r||25;
        for (const e of this.enemies) if (e.hp>0&&Math.hypot(e.x-player.x,e.y-player.y)<=pr+(e.r||20)) {
          if (gOwn.ghostChillPass) {e.slowUntil=Math.max(e.slowUntil||0,now+V.ghostChillPass.durationMs);e.slowFactor=Math.min(e.slowFactor||1,V.ghostChillPass.slow);e.ghostVulnUntil=Math.max(e.ghostVulnUntil||0,now+V.ghostChillPass.durationMs);}
          if (gOwn.ghostReapCd&&!sk.ghostReap.passed.has(e.id)&&sk.ghostReap.refunded<V.ghostReapCd.maxRefundMs) {sk.ghostReap.passed.add(e.id);sk.ghostReap.refunded+=V.ghostReapCd.refundMs;sk.refunds.push({id:'ghost',ms:V.ghostReapCd.refundMs});}
          if (gOwn.ghostCritAmbush&&!sk.ghostAmbush.passed.has(e.id)) {sk.ghostAmbush.passed.add(e.id);e.ghostAmbushUntil=now+V.ghostCritAmbush.windowMs;e.ghostAmbushBy=String(player._id);}
          if (gOwn.ghostSoulSiphon&&!sk.ghostSiphon.passed.has(e.id)) {
            sk.ghostSiphon.passed.add(e.id);
            this.damageEnemy(e,Math.max(1,Math.round(this.skillBase(player,gMod,sk,now)*V.ghostSoulSiphon.power)),String(player._id),{flags:{skill:'ghost',aug:'ghostSoulSiphon'}},now);
            if (sk.ghostSiphon.healed<V.ghostSoulSiphon.maxHeal) {
              const step=Math.min(V.ghostSoulSiphon.healPerEnemy,V.ghostSoulSiphon.maxHeal-sk.ghostSiphon.healed);
              sk.ghostSiphon.healed+=step;
              const hpMax=H(player),amt=Math.round(hpMax*step*(gMod.healScale||1));
              if (amt>0) sk.pendingHeal=(sk.pendingHeal||0)+amt;
            }
          }
          if (gOwn.ghostHauntMark&&(sk.ghostHauntList||[]).length<V.ghostHauntMark.maxMarks&&!sk.ghostHauntList.includes(e)) {
            sk.ghostHauntList.push(e);e.hauntUntil=now+V.ghostHauntMark.markMs;e.hauntBy=String(player._id);
          }
        }
      }
      if (gOwn.ghostAfterimageNova&&sk.ghostOrbs&&sk.ghostOrbs.count<V.ghostAfterimageNova.maxOrbs&&Math.hypot(player.x-sk.ghostOrbs.lx,player.y-sk.ghostOrbs.ly)>=V.ghostAfterimageNova.spacing) {
        sk.ghostOrbs.lx=player.x;sk.ghostOrbs.ly=player.y;sk.ghostOrbs.count++;
        const v=V.ghostAfterimageNova;
        this.zones.push({id:`z-${++this.sequence}`,owner:String(player._id),skill:'ghost',look:'ringBurst',tag:'ghostOrb',shape:'circle',x:player.x,y:player.y,r:v.radius,born:now,armAt:now+v.delayMs,nextAt:now+v.delayMs,ticksLeft:1,until:now+v.delayMs+260,power:v.power,base:this.skillBase(player,gMod,sk,now),status:{slow:[v.slow,v.slowMs]},hitIds:new Set(),aug:true});
      }
      if (gOwn.ghostSpectralBlades&&this.icd(sk,'ghostSpectral',400,now)) {
        this.zones.push({id:`z-${++this.sequence}`,owner:String(player._id),skill:'ghost',look:'ringBurst',tag:'ghostSpectral',shape:'circle',x:player.x,y:player.y,r:190,born:now,armAt:now,nextAt:now,ticksLeft:1,until:now+180,power:V.ghostSpectralBlades.power,base:this.skillBase(player,gMod,sk,now),hitIds:new Set(),aug:true});
      }
    }
    const t=sk.trail;if (!t||now>=t.until) return;
    if (t.lx!==null&&Math.hypot(player.x-t.lx,player.y-t.ly)<V.stormTrail.spacing) return;
    t.lx=player.x;t.ly=player.y;
    this.zones.push({id:`z-${++this.sequence}`,owner:String(player._id),skill:'stormTrail',look:'stormTrail',shape:'circle',x:player.x,y:player.y,r:t.r,born:now,armAt:now,nextAt:now,every:V.stormTrail.intervalMs,ticksLeft:V.stormTrail.ticks,until:now+t.last,power:t.power,base:t.base,hitIds:new Set()});
  },
  // Batch 6 (kills, bosses, crowds, chains): multipliers on one hit.
  huntDamage(e,amount,credit,attacker,mod,info,now){
    const own=mod.own,flags=info.flags||{},dot=flags.burn||flags.bleed;
    if (own.chainCollision||own.wallBang||own.chainKnock||own.collapse) {e.lastBy=credit;e.lastByAt=now;}
    if (own.segmentCut&&(info.hitTarget||e.body)) amount*=1+V.segmentCut.damage;
    if (own.chargeSnipe&&this.dashWindup(e)) amount*=1+V.chargeSnipe.damage;
    // 분신 간파: the decoys share the masker's health bar, so each live decoy's 25% lands on that bar.
    if (own.cloneSight) amount*=1+V.cloneSight.power*this.enemies.filter(o=>o.parentId===e.id&&o.type==='decoy'&&o.hp>0).length;
    if (own.isolation&&e.tier==='boss') {
      if (!SUMMON_BOSSES.has(e.type)) amount*=1+V.isolation.solo;
      else if (e.isolate&&e.isolate[credit]) amount*=1+Math.min(V.isolation.max*(mod.stackCapMult||1),e.isolate[credit]*V.isolation.damage);
    }
    if (own.hazardReversal&&this.onHazard(attacker,now)) amount*=1+V.hazardReversal.damage;
    if (own.chaosAmp) amount*=1+Math.min(V.chaosAmp.max,this.statusKinds(e,now)*V.chaosAmp.per);
    if (own.counterWindow&&e.tier==='boss'&&now-(e.openAt??-Infinity)<=V.counterWindow.durationMs) amount*=1+V.counterWindow.damage;
    if (own.damageCompound&&!dot&&flags.aug!=='painEcho') {
      const v=V.damageCompound,marks=e.compound||(e.compound={}),last=marks[credit];
      const step=1+(v.step-1)*(1+(mod.stackRate||0)),cap=1+(v.max-1)*(mod.stackCapMult||1);
      const mult=last&&now-last.at<=v.windowMs?Math.min(cap,last.mult*step):1;
      marks[credit]={mult,at:now};
      amount*=mult;
    }
    const state=(own.battleHunger||own.endlessCombo||own.sustainedFire||own.grudge||own.bloodStorm)&&this.attackState.get(credit),sk=state&&this.sk(state);
    if (sk&&own.bloodStorm&&!dot&&e.bleedUntil>now&&flags.aug!=='bloodStorm'&&this.icd(sk,'bloodStorm',V.bloodStorm.intervalMs,now)) {
      const v=V.bloodStorm;
      this.enemies.filter(o=>!(o.spawnUntil>now)&&!(o.invulnUntil>now)&&o!==e&&o.hp>0&&!o.part&&!(o.bleedUntil>now)&&near(o,e)<v.range+o.r).sort((a,b)=>near(a,e)-near(b,e)).slice(0,v.targets).forEach(o=>{
        this.bleed(o,e.bleedBy,e.bleedDamage,now,Math.max(1000,e.bleedUntil-now),false,'bloodStorm');
      });
    }
    if (sk&&own.sustainedFire&&e.tier==='boss') {
      const v=V.sustainedFire,s=sk.sustain&&now-sk.sustain.last<=v.resetMs?sk.sustain:(sk.sustain={start:now,last:now});
      const stepMs=Math.max(100,v.stepMs/(1+(mod.stackRate||0)));
      amount*=1+Math.min(v.max*(mod.stackCapMult||1),Math.floor((now-s.start)/stepMs)*v.damage);
      s.last=now;
    }
    if (sk&&own.grudge&&sk.grudge&&now<sk.grudge.until&&sk.grudge.ids.has(e.id)) amount*=1+V.grudge.damage;
    if (sk&&own.battleHunger&&!dot) {
      if (sk.hungerAt===undefined) sk.hungerAt=now;
      else if (now-sk.hungerAt>=V.battleHunger.idleMs) {amount*=1+V.battleHunger.damage;sk.hungerAt=now;}
    }
    if (sk&&own.endlessCombo&&info.sword) this.comboStep(attacker,credit,mod,sk,now);
    amount=this.batch28Hit(e,amount,credit,mod,now);
    amount=this.batch30Hit(e,amount,credit,mod,now);
    return Math.max(1,Math.round(amount));
  },
  statusKinds(e,now){
    return (e.burnUntil>now)+(e.bleedUntil>now)+(e.skSlowUntil>now)+(e.stunUntil>now)+(e.exhaustUntil>now)+(e.seal&&e.seal.until>now?1:0)+(e.exposedUntil>now||e.exposeUntil>now?1:0);
  },
  dotGap(e,by,now){
    const owner=by&&this.playerInfo.get(by);
    if (!owner||!modifiers(owner.augments).own.stackBlast) return 1000;
    return this.statusKinds(e,now)>=V.stackBlast.kinds?V.stackBlast.tickMs:1000;
  },
  dashWindup(e){
    return (e.phase==='windup'||e.phase==='dashWindup')&&DASHERS.has(e.type);
  },
  onHazard(p,now){
    if (!p) return false;
    return this.hazards.some(h=>h.damage>0&&!h.telegraph&&now>=h.armAt&&now<=h.until&&(h.tick||h.dot||h.until-h.armAt>=1000)&&this.playerHazardTouches(h,p,now));
  },
  comboStep(p,id,mod,sk,now){
    const v=V.endlessCombo;
    if (!p) return;
    if (now-(sk.comboAt??-Infinity)>v.gapMs) sk.comboHits=0;
    sk.comboAt=now;
    if (++sk.comboHits<v.hits) return;
    sk.comboHits=0;
    const base=this.skillBase(p,mod,sk,now);
    for (let k=0;k<v.rays;k++) this.zones.push({id:`z-${++this.sequence}`,owner:id,skill:'endlessCombo',look:'slashArc',shape:'line',x:p.x,y:p.y,angle:k*Math.PI*2/v.rays,len:v.length,w:v.width,born:now,armAt:now,nextAt:now,ticksLeft:1,until:now+300,
      power:v.power,base,hitIds:new Set(),aug:true});
  },
  // 일망타진: the enemies one skill cast touches, counted per cast.
  sweepCount(sk,skill,key,list,now){
    const map=sk.sweep||(sk.sweep={}),k=String(key===undefined?sk.castAt[skill]:key);
    const s=map[skill]&&map[skill].key===k?map[skill]:(map[skill]={key:k,ids:new Set(),done:false});
    for (const e of list) s.ids.add(e.id);
    if (!s.done&&s.ids.size>=V.sweepAll.targets) {s.done=true;sk.refunds.push({id:skill,pct:V.sweepAll.cooldownCut});}
  },
  summonerBoss(e){
    if (NOT_SUMMON.has(e.type)) return null;
    const parent=this.byId(e.part?e.parentId:(e.summonerId||e.motherId));
    return parent&&parent.tier==='boss'?parent:null;
  },
  isolationKill(e,credit,now){
    const killer=this.playerInfo.get(credit),mod=killer&&modifiers(killer.augments);
    if (!mod||!mod.own.isolation) return;
    const boss=this.summonerBoss(e);
    if (!boss) return;
    const map=boss.isolate||(boss.isolate={}),st=this.attackState.get(credit),sk=st&&this.sk(st);
    map[credit]=(map[credit]||0)+(sk?Math.max(1,this.stackStep(sk,'isolation',1,mod)):1);
  },
  // 보스 전리품: one heal orb and a few crystals at the boss.
  bossLootStage(e,credit,now){
    const v=V.bossLoot,ratio=e.hp/e.hpmax,stages=(e.lootStage||(e.lootStage={}));
    const passed=[v.stage1,v.stage2,v.stage3].filter(t=>ratio<=t).length;
    while ((stages[credit]||0)<passed) {stages[credit]=(stages[credit]||0)+1;this.lootDrop(e,now);}
  },
  lootDrop(e,now){
    const v=V.bossLoot;
    if (this.orbs.length<260) this.orbs.push({id:`o-${++this.sequence}`,kind:'heal',x:Math.round(e.x),y:Math.round(e.y),r:9,xp:0,heal:v.heal});
    for (let i=0;i<v.crystals;i++) {
      const a=i*Math.PI*2/v.crystals+.5;
      this.dropOrb(e.x+Math.cos(a)*40,e.y+Math.sin(a)*40,v.xp);
    }
  },
  huntKill(e,credit,killer,mod,sk,now,flags,boost=1){
    const own=mod.own;
    if (own.quickAid&&sk.aid&&now<sk.aid.until) {
      sk.pendingHeal=(sk.pendingHeal||0)+Math.round(sk.aid.amount*V.quickAid.heal*boost*mod.healScale);
      sk.aid=null;
    }
    if (own.battleHunger) sk.hungerAt=now;
    if (own.deathAuction&&sk.auction&&now<sk.auction.until&&++sk.auction.kills>=V.deathAuction.kills) sk.auction=null;
    if (own.allSwords) sk.flags.soul=Math.min(V.allSwords.max,(sk.flags.soul||0)+1);
    if (own.bossPunch&&!e.tier&&!e.part) sk.punch=Math.min(this.stackCap(V.bossPunch.max,mod),(sk.punch||0)+Math.max(1,this.stackStep(sk,'bossPunch',1,mod)));
    if (own.deathDomino&&flags.aug!=='deathDomino'&&!e.part&&this.icd(sk,'domino',V.deathDomino.intervalMs,now)) {
      const t=this.enemies.filter(o=>!(o.spawnUntil>now)&&!(o.invulnUntil>now)&&o!==e&&o.hp>0&&!o.part&&!o.tier&&near(o,killer)<V.deathDomino.range+o.r).sort((a,b)=>a.hp-b.hp)[0];
      if (t) this.damageEnemy(t,t.hp,credit,{critRolled:true,flags:{aug:'deathDomino',shock:true,fromX:e.x,fromY:e.y}},now);
    }
    if (own.allyConvert&&!e.tier&&!e.part&&this.random()<V.allyConvert.chance) this.soulDoll(e,credit,killer,mod,sk,now);
    this.batch17Kill(e,credit,killer,mod,sk,now);
    this.batch19Kill(e,credit,killer,mod,sk,now,boost);
    this.batch21Kill(e,mod,sk);
    if (own.bossLoot&&e.tier==='boss') this.lootDrop(e,now);
    if (own.elitePredator&&e.tier==='elite') {
      sk.pendingHeal=(sk.pendingHeal||0)+Math.round(V.elitePredator.heal*boost*(killer.hpmax||100)*mod.healScale);
      this.shaveCooldowns({sk,player:killer,state:this.combatState(credit,killer.lv||1)},1e7);
    }
    if (own.preyMark&&e.preyBy===credit) sk.pendingHeal=(sk.pendingHeal||0)+Math.round(V.preyMark.heal*boost*(killer.hpmax||100)*mod.healScale);
    if (own.corpseFrost) {
      const v=V.corpseFrost,ticks=Math.max(1,Math.round(v.durationMs/v.intervalMs));
      this.zones.push({id:`z-${++this.sequence}`,owner:credit,skill:'corpseFrost',look:'corpseFrost',shape:'circle',x:e.x,y:e.y,r:v.radius,born:now,armAt:now,nextAt:now,every:v.intervalMs,ticksLeft:ticks,until:now+v.durationMs,
        power:0,base:0,status:{slow:[v.slow,v.slowMs]},hitIds:new Set(),aug:true});
    }
    if (own.soulFlame&&flags.aug!=='soulFlame') {
      const v=V.soulFlame,t=this.enemies.filter(o=>!(o.spawnUntil>now)&&!(o.invulnUntil>now)&&o!==e&&o.hp>0&&!o.part&&near(o,e)<v.range+o.r).sort((a,b)=>near(a,e)-near(b,e))[0];
      if (t) {
        const sb=this.skillBase(killer,mod,sk,now);
        this.damageEnemy(t,Math.max(1,Math.round(sb*v.power*boost)),credit,{flags:{aug:'soulFlame',shard:true,fromX:e.x,fromY:e.y}},now);
        if (t.hp>0) this.applyStatus(t,{burn:[v.burn,v.burnMs]},now,credit,sb);
      }
    }
    if (own.killChain&&flags.aug!=='killChain') {
      const v=V.killChain,kills=(sk.chainKills||[]).filter(t=>now-t<=v.windowMs);
      kills.push(now);sk.chainKills=kills;
      if (kills.length>=v.kills&&this.icd(sk,'killChain',v.intervalMs,now)) {
        sk.chainKills=[];
        this.zones.push({id:`z-${++this.sequence}`,owner:credit,skill:'killChain',look:'killChain',shape:'circle',x:killer.x,y:killer.y,r:v.radius,born:now,armAt:now,nextAt:now,ticksLeft:1,until:now+300,power:v.power*boost,
          base:this.skillBase(killer,mod,sk,now),hitIds:new Set(),aug:true});
      }
    }
    if (own.recycleShot&&flags.aug!=='recycleShot') {
      if (e.shooter||SHOOTERS.has(e.type)) {
        const v=V.recycleShot,aimed=Math.hypot(e.aimX||0,e.aimY||0)>.1,a=aimed?Math.atan2(e.aimY,e.aimX):Math.atan2(killer.y-e.y,killer.x-e.x),base=this.skillBase(killer,mod,sk,now);
        for (let i=0;i<v.count;i++) {
          const t=a+(i-(v.count-1)/2)*v.spread/Math.max(1,v.count-1)*2;
          this.projectiles.push({id:`s-${++this.sequence}`,owner:'player',sourceId:credit,kind:'guardianOrb',x:e.x,y:e.y,vx:Math.cos(t)*v.speed,vy:Math.sin(t)*v.speed,r:v.radius,
            damage:Math.max(1,Math.round(base*v.power*boost)),until:now+v.flightMs,aug:'recycleShot'});
        }
      }
    }
  },
  onSkillKill(e,credit,killer,mod,now,flags,info){
    if (!mod||!killer) return;
    const state=this.attackState.get(credit);if (!state) return;
    const sk=this.sk(state),own=mod.own,boost=(info&&info.killBoost)||1;
    if (own.fireworkBlade&&info&&info.sword&&!(flags&&flags.aug)) this.firework(e,credit,now);
    if (own.scarCollector&&(e.burnUntil>now||e.bleedUntil>now)&&this.icd(sk,'scar',V.scarCollector.intervalMs,now)) sk.pendingHeal=(sk.pendingHeal||0)+Math.round(V.scarCollector.heal*boost*(killer.hpmax||100)*mod.healScale);
    if (own.doom&&!own.doomReserve&&!(flags&&flags.aug)&&this.icd(sk,'doom',V.doom.intervalMs,now))
      this.zones.push(this.demoBlast({id:`z-${++this.sequence}`,owner:credit,skill:'doom',look:'doom',shape:'circle',x:e.x,y:e.y,r:V.doom.radius,born:now,armAt:now+V.doom.delayMs,nextAt:now+V.doom.delayMs,ticksLeft:1,until:now+V.doom.delayMs+300,power:V.doom.power*boost,base:stats(killer.lv||1,killer.augments,killer.difficulty,killer.mode==='pvp').damage*mod.damageScale,hitIds:new Set(),aug:true,warn:true},now));
    if (own.blackHoleTip&&info&&info.tip&&info.sword&&!(flags&&flags.aug)&&this.icd(sk,'blackHole',V.blackHoleTip.cooldownMs,now)) {
      const v=V.blackHoleTip,ctx=this.ctxAt(killer,credit,sk,mod,now,{x:e.x,y:e.y});
      this.addZone(ctx,'blackHoleTip',{look:'hidden',shape:'circle',at:'self',r:v.radius,every:v.pullMs,ticks:Math.round(v.durationMs/v.pullMs),power:0,pull:v.pull,last:v.durationMs,tag:'pull'});
      this.addZone(ctx,'blackHoleTip',{look:'gravityWell',shape:'circle',at:'self',r:v.radius,every:v.intervalMs,ticks:Math.round(v.durationMs/v.intervalMs),power:v.power*(info.killBoost||1),last:v.durationMs,tag:'blackhole'},{aug:true});
    }
    if (own.splitFragments) (sk.flags.frag||(sk.flags.frag=[])).push({x:Math.round(e.x),y:Math.round(e.y)});
    if (own.tipBlast&&info&&info.tip&&!(flags&&flags.aug)) {
      const v=V.tipBlast;
      this.zones.push(this.demoBlast({id:`z-${++this.sequence}`,owner:credit,skill:'tipBlast',look:'tipBlast',shape:'circle',x:e.x,y:e.y,r:v.radius,born:now,armAt:now,nextAt:now,ticksLeft:1,until:now+300,power:v.power*boost,
        base:this.skillBase(killer,mod,sk,now),hitIds:new Set(),aug:true},now));
    }
    if (own.needleReload&&flags&&flags.skill==='needleRain'&&this.icd(sk,'needleReload',V.needleReload.intervalMs,now)) {
      sk.refunds.push({id:'needleRain',pct:1});
      sk.free=sk.free||{};sk.free.needleRain=true;
      const c=sk.charges&&sk.charges.needleRain,spec=specFor('needleRain',killer.augments),max=(spec&&spec.charges)||0;
      if (c&&max) c.left=Math.min(max,c.left+1);
    }
    this.batch25Kill(e,credit,killer,mod,sk,now,flags);
    this.batch26Kill(e,credit,now);
    this.batch27Kill(e,credit,killer,mod,sk,now,flags||{});
    this.batch28Kill(e,credit,killer,mod,sk,now);
    this.batch32Kill(e,credit,killer,mod,sk,now,flags,info);
    this.batchAnomalyKill(e,credit,killer,mod,sk,now);
    this.huntKill(e,credit,killer,mod,sk,now,flags||{},boost);
    if (own.critChainBlast&&flags&&flags.crit&&!flags.aug) {
      const v=V.critChainBlast,base=this.skillBase(killer,mod,sk,now);
      for (let i=0,n=Math.min(v.max,e.critHits||0);i<n;i++) this.zones.push(this.demoBlast({id:`z-${++this.sequence}`,owner:credit,skill:'critChainBlast',look:'critChainBlast',shape:'circle',x:e.x,y:e.y,r:v.radius,born:now,armAt:now+i*v.gapMs,nextAt:now+i*v.gapMs,
        ticksLeft:1,until:now+i*v.gapMs+300,power:v.power*boost,base,hitIds:new Set(),aug:true},now,i===0));
    }
  },
  // Each full turn of the sword, read from the main blade's pose: 중력 검신 pulls, 거울 세계의 검 slashes.
  revolutions(player,state,mod,blades,now){
    const poses=blades.get('main'),pose=poses&&poses[poses.length-1],rev=pose&&pose.skillState&&pose.skillState.rev;
    if (mod.own.clockHands&&pose&&Number.isFinite(pose.sw_angle)) {
      if(poses.some(q=>q.iaidoLift)) this.sk(state).clockSector=undefined;
      if(!pose.iaidoLift) this.clockSweep(player,state,mod,pose,now);
    }
    if (!Number.isSafeInteger(rev)) return;
    const sk=this.sk(state),id=String(player._id);
    if (sk.rev===undefined||rev<sk.rev) {sk.rev=rev;return;}
    if (rev===sk.rev) return;
    const revDelta=rev-sk.rev;
    sk.rev=rev;
    this.batch20Revolution(player,id,sk,mod,pose,rev,now);
    this.batch35Revolution(player,id,sk,mod,pose,rev,state,now);
    if (mod.own.accelPhantomOrbit&&pose.skillState?.fast&&rev%V.accelPhantomOrbit.turnsPerZone===0) {
      const active=this.zones.filter(z=>z.owner===id&&z.tag==='accelPhantom'&&z.until>now);
      if (active.length>=V.accelPhantomOrbit.maxZones) active[0].until=now;
      const v=V.accelPhantomOrbit;
      this.zones.push({id:`z-${++this.sequence}`,owner:id,skill:'accel',look:'ringBurst',tag:'accelPhantom',shape:'circle',x:player.x,y:player.y,r:v.radius,born:now,armAt:now,nextAt:now,ticksLeft:Math.round(v.durationMs/v.everyMs),every:v.everyMs,until:now+v.durationMs,power:v.power,base:this.skillBase(player,mod,sk,now),hitIds:new Set(),aug:true});
    }
    if (mod.own.accelShieldSpin&&pose.skillState?.fast&&rev%V.accelShieldSpin.turnsPerShield===0) {
      const v=V.accelShieldSpin,used=sk.accelShieldGranted||0,add=Math.min(v.shield,v.maxShield-used);
      if (add>0) {sk.accelShieldGranted=used+add;this.giveShield(this.ctxAt(player,id,sk,mod,now),add*H(player),v.shieldMs,'accelShieldSpin');}
    }
    if (mod.synergy&&mod.synergy.spinManiac>=4&&!mod.own.chainsawMode&&!mod.own.focusArc) {
      sk.spinManiacRev=(sk.spinManiacRev||0)+revDelta;
      if (sk.spinManiacRev>=10) {
        sk.spinManiacRev%=10;
        this.emitWindWave(player,id,sk,mod,now);
      }
    }
    if (mod.own.gravityGod) {
      const v=V.gravityGod;
      this.addZone(this.ctxAt(player,id,sk,mod,now),'gravityGod',{look:'gravityPull',shape:'circle',at:'self',r:v.range,every:50,ticks:Math.round(v.pullMs/50),power:0,pull:v.pull,last:v.pullMs,follow:true,tag:'pull'});
    }
    if (mod.own.bladeTempest) this.tempestSweep(player,id,sk,now);
    if (mod.own.weaponThief&&now<(sk.stolenUntil||0)) {
      const v=V.weaponThief,wx=-Math.sin(pose.sw_angle),wy=-Math.cos(pose.sw_angle);
      this.addZone(this.ctxAt(player,id,sk,mod,now,{x:player.x,y:player.y},wx,wy),'weaponThief',{look:'slashArc',shape:'line',at:'self',len:v.waveLen,w:v.waveWidth,power:v.wavePower,once:true,tag:'thiefWave'},{aug:true});
    }
    if (mod.own.mirrorGiant) {
      const v=V.mirrorGiant,dx=-Math.sin(pose.sw_angle),dy=-Math.cos(pose.sw_angle),len=pose.sw_h*v.length,reach=Math.max((player.r||25)+pose.sw_r,(player.r||25)+8+len/2);
      const w=Math.round(v.width*(mod.width||1)*(mod.synergy?.titan>=9&&now<(sk.synTitanGiantUntil||0)?1.5:1));
      const ctx=this.ctxAt(player,id,sk,mod,now,{x:player.x-dx*reach,y:player.y-dy*reach},dx,dy);
      this.addZone(ctx,'mirrorGiant',{look:'mirrorGiant',shape:'line',at:'self',len,w,centered:true,delay:v.delayMs,power:v.power,once:true,warn:true,tag:'mirror'},{aug:true});
    }
  },
  // 빛의 궤적: every short step the blade tip moves leaves a light line behind.
  lightSegment(player,state,mod,blades,now){
    const sk=this.sk(state),v=V.lightTrail,poses=blades.get('main'),q=poses&&poses[poses.length-1];
    if (poses?.some(p=>p.iaidoLift)) sk.lightPrev=null;
    if (!q||q.iaidoLift||now<(sk.lightAt||0)) return;
    const reach=(player.r||25)+q.sw_r+q.sw_h/2,tip={x:(q.x??player.x)-Math.sin(q.sw_angle)*reach,y:(q.y??player.y)-Math.cos(q.sw_angle)*reach},prev=sk.lightPrev;
    sk.lightPrev=tip;sk.lightAt=now+v.segmentMs;
    if (!prev) return;
    const dx=tip.x-prev.x,dy=tip.y-prev.y,len=Math.hypot(dx,dy);
    if (len<8||len>420) return;
    const scanEvery=100;
    this.zones.push({id:`z-${++this.sequence}`,owner:String(player._id),skill:'lightTrail',look:'lightTrail',tag:'light',shape:'line',x:prev.x,y:prev.y,angle:Math.atan2(dy,dx),len,w:v.width,born:now,armAt:now,nextAt:now,every:scanEvery,
      ticksLeft:Math.ceil(v.durationMs/scanEvery),until:now+v.durationMs,power:v.power,base:this.skillBase(player,mod,sk,now),hitIds:new Set(),aug:true,lightCd:true});
  },
  splitClone(state,e,now){
    const sk=this.sk(state);
    if (!this.icd(sk,'splitClone',90,now)) return;
    const list=sk.flags.splitAt||(sk.flags.splitAt=[]);
    if (list.length<6) list.push({x:Math.round(e.x),y:Math.round(e.y)});
  },
  eraseStacks(state,now){
    const sk=state&&state.sk;
    return sk&&sk.erase?sk.erase.filter(t=>t>now).length:0;
  },
  firework(e,credit,now){
    const v=V.fireworkBlade,pick=Math.floor(this.random()*3);
    const status=pick===0?{stun:v.stunMs}:pick===1?{slow:[v.slow,v.slowMs]}:{bleed:[v.bleed,v.bleedMs]};
    this.boom(credit,'fireworkBlade',{x:e.x,y:e.y},v.radius,v.power,now,{look:'fireworkBlade',tag:'firework',status});
  },
  hammerBlow(e,nx,ny,invMass,now){
    const v=V.rpsSword;
    if (invMass>0&&!e.tier) {e.pushVx=(e.pushVx||0)+nx*175*(v.hammerKnock-1)*invMass;e.pushVy=(e.pushVy||0)+ny*175*(v.hammerKnock-1)*invMass;}
    if (now>=(e.rpsStunAt||0)) {e.rpsStunAt=now+1000;this.applyStatus(e,{stun:V.rpsSword.hammerStunMs},now,null,0);}
  },
  hookEnemy(e,sk,now,id){
    const v=V.tipFishing,list=(sk.hooked||[]).filter(id=>{const h=this.byId(id);return h&&h.hookedUntil>now&&id!==e.id;});
    list.push(e.id);
    while (list.length>v.max) {const old=this.byId(list.shift());if (old) old.hookedUntil=0;}
    e.hookedUntil=now+v.durationMs;sk.hooked=list;this.markDom(e,id,e.hookedUntil);
  },
  tempestSweep(player,id,sk,now){
    const v=V.bladeTempest;
    const list=this.enemies.filter(e=>!(e.spawnUntil>now)&&!(e.invulnUntil>now)&&e.hp>0&&!e.tier&&!e.part&&!e.fixed&&near(e,player)<v.range+e.r).slice(0,v.maxTargets);
    this.addRenderZone('bladeTempest','tempestSweep',{x:player.x,y:player.y},now,500,{owner:id,look:'tempestSweep',r:v.range});
    for (const e of list) {e.sweptUntil=now+v.durationMs;e.sweptBy=id;}
    sk.swept=list.map(e=>e.id);
  },
  bellRing(player,id,now){
    const v=V.resonanceBell,bosses=new Set(),ids=new Set();
    for (const e of this.enemies) {
      if (!(e.hp>0)||near(e,player)>=v.range+e.r) continue;
      if (e.tier==='boss') bosses.add(e.id);
      else {ids.add(e.id);this.cancelDash(e,now);}
    }
    this.hazards=this.hazards.filter(h=>{
      if (h.marker||!(h.armAt>now)) return true;
      if (ids.has(h.sourceId)) return false;
      if (bosses.has(h.sourceId)&&!h.bellDelayed) {h.bellDelayed=true;h.armAt+=v.bossDelayMs;h.until+=v.bossDelayMs;}
      return true;
    });
    this.reward(id).hits.push({id:`bell-${++this.sequence}`,x:player.x,y:player.y,damage:0,burst:'resonanceBell',r:v.range});
  },
  // 도박사의 상자: opening one gives a random pick of heal, damage buff or experience.
  openChest(p,now,orb){
    if(orb){
      const skill=orb.mystery?'mysteryBoxAddict':orb.vending?'vendingMachine':'gamblerChest';
      this.addRenderZone(skill,'chestOpen',{x:orb.x,y:orb.y},now,380,{owner:String(p._id),look:'chestOpen',r:orb.r||22,variant:orb.mystery?'mystery':orb.vending?'vending':'gambler'});
    }
    if (orb&&orb.mystery) {this.mysteryBox(p,now);return {};}
    if (orb&&orb.energy) return this.batch28Can(p,now);
    if (orb&&orb.vending) return this.vendingCan(p,now);
    const id=String(p._id),v=V.gamblerChest,mod=modifiers(p.augments),sk=this.sk(this.combatState(id,p.lv||1)),pick=Math.floor(this.random()*3);
    if (pick===0) {sk.pendingHeal=(sk.pendingHeal||0)+Math.round(H(p)*v.heal*mod.healScale);return {};}
    if (pick===1) {sk.buffs.push({dmg:v.damage,steal:0,until:now+v.buffMs});return {};}
    return {xp:Math.max(1,Math.round(Math.max(0,rules.xpForLevel((p.lv||1)+1)-(p.xp||0))*v.xpShare))};
  },
  arenaAugs(players){
    if (this.mode!=='pve') return null;
    let lilli=false,brob=false,speed=false,mini=false;
    for (const p of players) {const own=modifiers(p.augments).own;lilli=lilli||!!own.lilliput;brob=brob||!!own.brobdingnag;speed=speed||!!own.speedrunMode;mini=mini||!!own.miniBoss;}
    if (!lilli&&!brob&&!speed&&!mini) return null;
    return {lilli,brob,mini,knock:lilli?V.lilliput.knockback:1,speed:(lilli?V.lilliput.slow:1)*(speed?V.speedrunMode.enemySpeed:1)};
  },
  sizeEnemy(e,a){
    const done=e.arenaSized||(e.arenaSized={});
    if (a.lilli&&!done.l) {done.l=1;if (e.tier!=='boss'&&!e.part) e.r=Math.round(e.r*V.lilliput.sizeScale*10)/10;}
    if (a.mini&&!done.m) {
      done.m=1;
      if (e.tier==='boss'&&!e.part&&!e.parentId) {
        const v=V.miniBoss;
        e.r=Math.round(e.r*v.sizeScale*10)/10;e.hp=Math.round(e.hp*(1-v.hpCut));e.hpmax=Math.round(e.hpmax*(1-v.hpCut));e.speedScale=(e.speedScale||1)*v.speedScale;
      }
    }
    if (a.brob&&!done.b) {
      done.b=1;
      if (e.tier!=='boss'&&!e.part) e.r=Math.round(e.r*V.brobdingnag.sizeScale*10)/10;
      if (!e.part) {e.hp=Math.round(e.hp*V.brobdingnag.enemyHp);e.hpmax=Math.round(e.hpmax*V.brobdingnag.enemyHp);}
    }
  },
  clockSweep(player,state,mod,pose,now){
    const v=V.clockHands,tau=Math.PI*2,step=tau/v.sectors,sk=this.sk(state),id=String(player._id);
    const sector=Math.floor((((pose.sw_angle%tau)+tau)%tau)/step),prev=sk.clockSector;
    sk.clockSector=sector;
    if (prev===undefined||prev===sector||now<(sk.clockAt||0)) return;
    sk.clockAt=now+v.minGapMs;
    const cut=sector===(prev+1)%v.sectors?sector:sector===(prev+v.sectors-1)%v.sectors?prev:sector,a=cut*step;
    this.addZone(this.ctxAt(player,id,sk,mod,now,{x:player.x,y:player.y},-Math.sin(a),-Math.cos(a)),'clockHands',{look:'clockHands',shape:'line',at:'self',len:v.len,w:v.width,power:v.power,once:true,tag:'clock'},{aug:true,rehitMs:v.rehitMs});
  },
  cloneBug(state){
    const f=this.sk(state).flags;
    f.cloneBug=Math.min(V.bladeCloneBug.max,(f.cloneBug||0)+1);
  },
});
function install(Arena,shared){Object.assign(Arena.prototype,methods(shared));}
module.exports={install};
