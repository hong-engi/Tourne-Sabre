// Augment batch 19 (Gemini spec 06): installed onto EnemyArena beside batch18.js.
const rules=require('../../../frontend/src/gameRules');
const BOOK=require('../../../frontend/src/skillBook');
const bestiary=require('./bestiary');
const {modifiers}=rules,V=rules.AUGMENT_VALS;
const near=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const H=p=>p.hpmax||100;
const SERVER_KEYS=['hingeCd','lineCd','rushElite','scissorHit'];
// Transcendent augments whose whole effect runs on the server, so a borrowed one needs no client part.
const TRIAL_POOL=['bladeFall','bladeShards','critBlessing','nukeChain','damageCompound','heavenSmite','devourerStar','lightTrail'];

function segmentGap(p,a,b){
  const dx=b.x-a.x,dy=b.y-a.y,len2=dx*dx+dy*dy;
  const t=len2?Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.y-a.y)*dy)/len2)):0;
  return Math.hypot(p.x-(a.x+dx*t),p.y-(a.y+dy*t));
}
const tipOf=(player,pose)=>{
  const ox=pose.x??player.x,oy=pose.y??player.y,reach=(player.r||25)+pose.sw_r+pose.sw_h/2;
  return {x:ox-Math.sin(pose.sw_angle)*reach,y:oy-Math.cos(pose.sw_angle)*reach};
};

const methods={
  // Borrowed-augment and skip-count facts that modifiers() reads beside the owned list.
  batch19Sync(p,now){
    const st=this.attackState.get(String(p._id)),t=st&&st.sk&&st.sk.trial;
    // Keep the run's meta (성흔) and bans: dropping them here turns off 쌍검 각성 and other meta effects mid-strike.
    rules.setExtras(p.augments,{trial:t&&now<t.until?t.id:null,skipped:(p.skippedAugments||[]).length,lost:p.lostAugments,devoured:p.devoured,goldenKills:p.goldenKills,meta:p.meta||null,banned:p.bannedAugments||[],originBlessings:p.originBlessings||[],originSpecialistSkill:p.originSpecialistSkill||null});
  },
  batch19Periodic(p,id,sk,mod,now,{timed}){
    const own=mod.own;
    if (own.damagePiggyBank&&now>=(sk.icd.damagePiggyBank||0)) {
      const v=V.damagePiggyBank,pool=sk.piggyPool||0;
      sk.icd.damagePiggyBank=now+v.intervalMs;
      sk.piggyPool=0;
      if (pool>0) {
        const base=Math.max(1,this.skillBase(p,mod,sk,now));
        this.boom(id,'damagePiggyBank',{x:p.x,y:p.y},v.radius,Math.min(v.cap*(mod.stackCapMult||1),pool*v.share/base),now,{look:'damagePiggyBank',tag:'piggy'});
      }
    }
    timed('randomAugmentTrial',V.randomAugmentTrial.intervalMs,()=>{
      const pool=TRIAL_POOL.filter(a=>!rules.RETIRED.has(a)&&!(p.augments||[]).includes(a));
      if (!pool.length) return;
      sk.trial={id:pool[Math.floor(this.random()*pool.length)],until:now+V.randomAugmentTrial.durationMs};
      this.batch19Sync(p,now);
    });
    timed('skillRoulette',V.skillRoulette.intervalMs,ctx=>{
      const v=V.skillRoulette,kit=rules.kitOf({skills:p.loadout,spells:p.spells});
      const pool=BOOK.NEW_SKILLS.filter(s=>!kit.includes(s.id)&&!(s.pveOnly&&this.mode==='pvp')).map(s=>s.id);
      const t=this.enemies.filter(e=>!(e.spawnUntil>now)&&!(e.invulnUntil>now)&&e.hp>0&&!e.part&&near(e,p)<700).sort((a,b)=>near(a,p)-near(b,p))[0],d=t?near(t,p)||1:1;
      const dx=t?(t.x-p.x)/d:0,dy=t?(t.y-p.y)/d:-1,state=this.combatState(id,p.lv||1);
      for (let i=0;i<v.count&&pool.length;i++) {
        const spellId=pool.splice(Math.floor(this.random()*pool.length),1)[0];
        sk.rouletteNow=spellId;
        this.castSkill(p,state,mod,{kind:'cast',id:spellId,x:p.x,y:p.y,ox:p.x,oy:p.y,dx,dy,copy:true},ctx.now);
        sk.rouletteNow=null;
      }
    });
    timed('bloodAltar',V.bloodAltar.intervalMs,()=>{
      const spend=Math.max(0,Math.min(Math.round(H(p)*V.bloodAltar.drain),(p.hp||0)-1-(sk.hpCost||0)));
      sk.hpCost=(sk.hpCost||0)+spend;
    });
    if (own.bossRush&&this.mode==='pve') timed('bossRush',V.bossRush.intervalMs,()=>{
      const v=V.bossRush;
      if ((sk.rushN||0)>=v.maxSpawns||this.bossDelay||this.bossFightActive()) return;
      const foe=this.spawn(p,bestiary.ELITES[Math.floor(this.random()*bestiary.ELITES.length)],now,this.aroundPlayer(p,460),this.threat(now).level);
      foe.rushElite=id;
      sk.rushN=(sk.rushN||0)+1;
    });
  },
  batch19Tick(players,now,dt){
    for (const p of players) {
      if (!(p.hp>0)) continue;
      this.batch19Sync(p,now);
      const id=String(p._id),st=this.attackState.get(id),sk=st&&st.sk;
      if (!sk) continue;
      const mod=modifiers(p.augments);
      if (mod.own.oneShotDuel) {
        const v=V.oneShotDuel;
        if (sk.duelWards===undefined) {sk.duelWards=v.wards;sk.duelAt=now+v.regenMs;}
        if (sk.duelWards>=v.wards) sk.duelAt=now+v.regenMs;
        else if (now>=sk.duelAt) {sk.duelWards++;sk.duelAt=now+v.regenMs;}
      }
    }
    void dt;
  },
  // Called for every incoming hit; true drops it.
  batch19Incoming(p,id,sk,mod,amount,now){
    if (!mod.own.oneShotDuel||!(amount>0)) return false;
    if (sk.duelWards===undefined) {sk.duelWards=V.oneShotDuel.wards;sk.duelAt=now+V.oneShotDuel.regenMs;}
    if (sk.duelWards<=0) return false;
    sk.duelWards--;
    this.reward(id).hits.push({id:`ward-${++this.sequence}`,x:p.x,y:p.y,damage:0,deflect:true});
    return true;
  },
  batch19Dealt(credit,mod,info,dealt){
    if (!mod.own.damagePiggyBank||info.flags?.aug==='damagePiggyBank'||!(dealt>0)) return;
    const owner=this.playerInfo.get(credit);
    if (!owner) return;
    const sk=this.sk(this.combatState(credit,owner.lv||1));
    sk.piggyPool=(sk.piggyPool||0)+dealt*(1+(mod.stackRate||0));
  },
  batch19Kill(e,credit,killer,mod,sk,now,boost){
    if (mod.own.bloodAltar&&!e.part) sk.pendingHeal=(sk.pendingHeal||0)+Math.round(H(killer)*V.bloodAltar.killHeal*boost*mod.healScale);
    void now;
  },
  rushReward(e){
    const owner=this.playerInfo.get(e.rushElite);
    if (!owner||!(owner.hp>0)||this.mode!=='pve') return;
    const v=V.bossRush;
    for (let i=0;i<v.crystals;i++) this.dropOrb(e.x+(this.random()-.5)*60,e.y+(this.random()-.5)*60,v.xp);
    require('./progression').grantBossChoiceSync(e.rushElite,1,false);
  },
  batch19Cap(cap,players){
    return players.some(p=>modifiers(p.augments).own.bossRush)?Math.max(1,Math.ceil(cap*V.bossRush.capScale)):cap;
  },
  // Sword-hit hooks; ctx is the strikeHooks context.
  batch19Strike(player,sk,mod,e,ctx,now){
    const own=mod.own,id=String(player._id);
    // A vanished shadow variant is not there to touch.
    if (own.elasticHinge&&ctx.main&&(e.variant||e.big)&&!(e.hiddenUntil>now)) sk.flags.hinge=V.elasticHinge.durationMs;
    if (own.glassSword&&ctx.sword&&now>=(sk.glassUntil||0)) {
      const v=V.glassSword;
      sk.glassHits=(sk.glassHits||0)+1;
      if (sk.glassHits>=v.hits) {
        sk.glassHits=0;sk.glassUntil=now+v.breakMs;sk.flags.glassBreak=v.breakMs;
        this.boom(id,'glassSword',{x:player.x,y:player.y},v.radius,v.power,now,{look:'glassSword',tag:'glass'});
      }
      sk.flags.glassHits=sk.glassHits;
    }
  },
  // Cross-hit between a forward-spinning and a counter-spinning ring blade; called for every landed blade hit.
  batch19Blade(e,blade,main,id,mod,base,now,hit){
    if (!mod.own.scissorCut||!(main||/^(storm-\d+|twin)$/.test(blade))) return;
    const v=V.scissorCut,players=e.scissorHit||(e.scissorHit=new Map());
    let t=players.get(id);
    if (!t) players.set(id,t={});
    const ss=hit&&hit.pose&&hit.pose.skillState;
    const reverse=ss&&ss.counter===true;
    const opposite=t[reverse?'fwd':'rev'];
    t[reverse?'rev':'fwd']={blade,at:now};
    if (opposite&&opposite.blade!==blade&&now-opposite.at<=v.windowMs&&now>=(t.crossAt||0)) {
      t.crossAt=now+v.cooldownMs;
      this.damageEnemy(e,Math.max(1,Math.round(base*v.damage)),id,{flags:{aug:'scissorCut',shock:true,fromX:e.x,fromY:e.y}},now);
    }
  },
  // Per-attack sword geometry: broken glass, 자석 칼끝, 검기 낚시줄. `blades` maps blade name to its poses.
  batch19Attack(player,id,mod,state,blades,now){
    const own=mod.own,sk=this.sk(state);
    if (own.glassSword&&now<(sk.glassUntil||0)) blades.delete('main');
    const main=blades.get('main'),q=main&&main[main.length-1];
    if (own.magnetTip&&q&&now>=(sk.icd.magnetTip||0)) {
      const v=V.magnetTip,tip=tipOf(player,q);
      const shot=this.projectiles.find(s=>s.owner==='enemy'&&s.until>now&&!s.unblockable&&near(s,tip)<v.radius+(s.r||0));
      if (shot) {
        sk.icd.magnetTip=now+v.intervalMs;
        this.clearShot(shot,id,now);
        this.reward(id).hits.push({id:shot.id,x:shot.x,y:shot.y,damage:0,deflect:true});
      }
    }
    const sat=blades.get('storm-0'),s0=sat&&sat[sat.length-1];
    if (own.auraFishingLine&&q&&s0) {
      const v=V.auraFishingLine,a=tipOf(player,q),b=tipOf(player,s0),mid={x:(a.x+b.x)/2,y:(a.y+b.y)/2};
      for (const e of this.enemies) {
        if (!(e.hp>0)||e.tier||e.part||e.parentId||e.fixed||now<(e.lineCd||0)) continue;
        if (segmentGap(e,a,b)>v.width/2+(e.r||0)) continue;
        e.lineCd=now+v.cooldownMs;
        const d=near(e,mid)||1,k=v.pull*this.domScale(id)/Math.max(.5,e.mass||1);
        e.pushVx=(e.pushVx||0)+(mid.x-e.x)/d*k;e.pushVy=(e.pushVy||0)+(mid.y-e.y)/d*k;
        e.staggerUntil=Math.max(e.staggerUntil||0,now+300);this.markDom(e,id,e.staggerUntil);
      }
      let z=sk.thread;
      if (!z||!this.zones.includes(z)) {
        z={id:`z-${++this.sequence}`,owner:id,skill:'auraFishingLine',look:'lightThread',shape:'line',born:now,armAt:now,nextAt:now,ticksLeft:0,power:0,base:0,status:{},hitIds:new Set(),aug:true,tag:'thread'};
        this.zones.push(z);sk.thread=z;
      }
      Object.assign(z,{x:a.x,y:a.y,angle:Math.atan2(b.y-a.y,b.x-a.x),len:Math.max(1,near(a,b)),w:v.width,until:now+250});
    }
  },
  // Rehit interval override for a blade, or 0 for the default.
  batch19Rehit(blade,mod,poses,state,now){
    if (mod.own.shurikenForm&&/^storm-\d+$/.test(blade)) return V.shurikenForm.rehitMs;
    if (mod.own.spiralDrill&&blade==='main'&&poses[poses.length-1].skillState?.drill===true) {
      const sp=Math.max(0.5,(mod.spin||1)*(mod.synergy?.spinManiac>=9&&now&&now<(state?.sk?.synSpinOverdriveUntil||0)?2:1));
      return Math.max(50,Math.round(V.spiralDrill.rehitMs/sp));
    }
    return 0;
  },
};
function install(Arena,serverOnly){
  Object.assign(Arena.prototype,methods);
  for (const k of SERVER_KEYS) serverOnly.add(k);
}
module.exports={install,TRIAL_POOL,segmentGap,tipOf};
