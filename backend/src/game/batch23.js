// Augment batch 23 (Gemini spec 10): installed onto EnemyArena beside batch22.js.
const rules=require('../../../frontend/src/gameRules');
const {modifiers}=rules,V=rules.AUGMENT_VALS;
const SERVER_KEYS=['shadowAt'];
const SKILL_IDS=new Set(rules.SKILLS.map(s=>s.id));
const regularFoe=e=>e.hp>0&&!e.tier&&!e.part&&!e.parentId&&!e.fixed&&e.type!=='segment';

const methods={
  // 그림자 쌍검: a hit by any other of the player's blades arms the enemy; the twin blade landing inside the window crits for sure and is consumed.
  batch23Shadow(e,blade,id,mod,skill,now){
    if (!mod.own.shadowTwinBlade||skill.twin!==true) return false;
    const marks=e.shadowAt||(e.shadowAt={});
    if (blade!=='twin'&&!blade.includes('/')&&!/^(turret|clone|orb)-/.test(blade)) {marks[id]=now;return false;}
    if (blade!=='twin'||now-(marks[id]??-1e9)>V.shadowTwinBlade.windowMs) return false;
    delete marks[id];
    return true;
  },
  // The client reports when 쌍검 is out, so its end follows 칼춤 extensions, 검무 순환 and 시간 분열 without re-deriving them here.
  batch23TwinEdge(player,id,mod,state,blades,now){
    const own=mod.own;
    if (!own.twinCross&&!own.twinCrossBlast&&!own.twinOrbitDetour) return;
    const sk=this.sk(state),main=blades.get('main')||[];
    const on=main.some(p=>p&&p.skillState&&p.skillState.twin);
    const was=!!sk.twinOn;
    sk.twinOn=on;
    if (!was||on||!(player.hp>0)) return;
    if (own.twinCross) {
      const v=V.twinCross,c=this.ctxAt(player,id,sk,mod,now,{x:player.x,y:player.y},0,-1);
      this.addZone(c,'twinBlade',{look:'twinCross',shape:'circle',at:'self',r:v.radius,power:v.power,last:650,tag:'cross'},{crossW:v.width});
    }
    if (own.twinOrbitDetour) {
      const v=V.twinOrbitDetour,h=sk.heading||{x:0,y:-1},lim=rules.worldLimit(this.mode)-40;
      const at={x:Math.max(-lim,Math.min(lim,player.x+h.x*v.dist)),y:Math.max(-lim,Math.min(lim,player.y+h.y*v.dist))};
      const c=this.ctxAt(player,id,sk,mod,now,at,h.x,h.y);
      this.addZone(c,'twinOrbitDetour',{look:'twinOrbitDetour',shape:'circle',at:'self',r:v.radius,every:v.everyMs,ticks:Math.max(1,Math.round(v.durationMs/v.everyMs)),power:v.power,last:v.durationMs,tag:'detour'},{aug:true});
    }
  },
  // 귀환 일격: the bonus carried over from the last throw, spent over the next hits of the other blades.
  batch23Return(state){
    const sk=this.sk(state),r=sk.returnStrike;
    if (!r||r.left<=0) return 1;
    r.left--;
    return 1+r.bonus;
  },
  batch23Attack(player,id,mod,state,blades,now){
    this.batch23TwinEdge(player,id,mod,state,blades,now);
    if (!mod.own.returnStrike) return;
    const sk=this.sk(state);
    if (blades.get('boomerang')) {sk.rsSeen=now;return;}
    if (sk.rsSeen===undefined||now-sk.rsSeen<300) return;
    const v=V.returnStrike;
    sk.rsSeen=undefined;
    if (sk.boomHits>0) {
      const raw=sk.boomHits*v.perHit;
      sk.returnStrike={bonus:v.max>0?Math.min(v.max*(mod.stackCapMult||1),raw):raw,left:v.charges};
    }
    sk.boomHits=0;
  },
  batch23Blade(e,blade,id,mod,state,now,hit){
    if (blade!=='boomerang') return;
    const pose=(hit&&hit.pose)||{};
    if (mod.own.returnStrike) {
      const sk=this.sk(state);
      if (sk.rsTurn!==pose.turn) {sk.rsTurn=pose.turn;sk.boomHits=0;}
      sk.boomHits=(sk.boomHits||0)+Math.max(1,this.stackStep(sk,'returnStrike',1,mod));
    }
    if (mod.own.boomerangPull&&pose.phase==='back'&&regularFoe(e)) {
      const p=this.playerInfo.get(id);
      if (!p) return;
      const v=V.boomerangPull,dx=p.x-e.x,dy=p.y-e.y,d=Math.hypot(dx,dy)||1,mass=Math.max(.5,e.mass||1);
      const pull=v.pull*this.domScale(id,mod)/mass;
      e.pushVx=(e.pushVx||0)+dx/d*pull;e.pushVy=(e.pushVy||0)+dy/d*pull;
      e.staggerUntil=Math.max(e.staggerUntil||0,now+v.durationMs);this.markDom(e,id,e.staggerUntil,mod);
    }
  },
  batch23Tail(ctx,skill){
    const {mod,sk,now,id}=ctx,own=mod.own;
    if (ctx.source) return;
    if (skill!=='turret') return;
    if (own.throwTurret) {
      const v=V.throwTurret;
      this.boom(id,'throwTurret',ctx.origin,v.radius,v.power,now,{look:'turretDrop',tag:'blast'});
    }
    if (own.decoyTurret) {
      const v=V.decoyTurret,last=sk.liveTurrets&&sk.liveTurrets[sk.liveTurrets.length-1],at=last||ctx.pos;
      this.decoys.push({id:`d-${++this.sequence}`,owner:id,turretId:last?last.id:undefined,x:at.x,y:at.y,r:v.radius,hp:1e9,hpmax:1e9,until:now+v.durationMs,hidden:true,normalOnly:true});
    }
  },
  // 지원 사격: every standing turret fires a sword beam along a skill cast's direction.
  batch23Cast(ctx,skill){
    const {mod,sk,now,id}=ctx;
    if (!mod.own.turretSupportFire||skill==='turret'||!SKILL_IDS.has(skill)||ctx.source||ctx.copy||ctx.echo) return;
    const v=V.turretSupportFire,cap={counts:new Map(),max:v.maxHitsPerEnemy};
    for (const t of (sk.liveTurrets||[]).filter(t=>t.until>now)) {
      this.addZone(Object.assign({},ctx,{pos:{x:t.x,y:t.y}}),'turretSupportFire',{look:'turret',shape:'line',at:'self',len:v.len,w:v.width,power:v.power,tag:'support'},{cap,aug:true});
    }
    void id;
  },
};
function install(Arena,serverOnly){
  Object.assign(Arena.prototype,methods);
  for (const k of SERVER_KEYS) serverOnly.add(k);
}
module.exports={install};
