const {separateBodies,isRushing,isDashing,contactKnockback,hasIntangibleBody}=require('../../../frontend/src/bodyPhysics');
const {playerHurtbox,enemyHurtbox,ellipsesTouch}=require('../../../frontend/src/arenaGeometry');
const {modifiers,AUGMENT_VALS:V}=require('../../../frontend/src/gameRules');
const {attackRange}=require('./variants');
// Player positions are owned by their client, which already slides around
// enemies locally. The server therefore treats players as immovable: it only
// pushes enemies out of them and sends a velocity-only knockback, so the local
// player never snaps to a stale server-side position.
const ENEMY_PUSHBACK=480,ENEMY_STAGGER=400;
const CHARGE_DAMAGE=24;
function playerEnemy(c){
  if(c.a.kind===c.b.kind)return null;
  return c.a.kind==='player'?{player:c.a,enemy:c.b,nx:c.nx,ny:c.ny}:{player:c.b,enemy:c.a,nx:-c.nx,ny:-c.ny};
}
class CollisionWorld{
  constructor(mode='pve'){this.mode=mode==='pvp'?'pvp':'pve';this.previous=new Map();this.contactPairs=new Set();this.chargeHits=new WeakMap();this.spearUntil=new Map();}
  clear(){this.spearUntil.clear();this.previous.clear();this.contactPairs.clear();this.chargeHits=new WeakMap();}
  resolve(players,enemies,now,seenBody){
    // Ghosted players (the ghost spell) pass through bodies and take no contact damage.
    const living=players.filter(p=>p.hp>0&&!p.skillState?.ghost);
    // A charge passes through players. The charger stays non-solid against
    // them until it no longer overlaps anyone, instead of shoving them apart.
    for(const e of enemies){
      if(e.type!=='charger')continue;
      if(e.phase==='charge'){
        e.passThrough=true;
        if(!this.chargeHits.has(e))this.chargeHits.set(e,new Set());
      }else{
        if(e.phase!=='recover')this.chargeHits.delete(e);
        if(e.passThrough&&!living.some(p=>{const eb=enemyHurtbox(e.x,e.y,e.r,e.type),pb=playerHurtbox(p.x,p.y,p.r||25);return ellipsesTouch(eb.x,eb.y,eb.rx,eb.ry,pb.x,pb.y,pb.rx,pb.ry);}))e.passThrough=false;
      }
    }
    const bodies=[...living.map(p=>({id:String(p._id),kind:'player',source:p,x:p.x,y:p.y,r:p.r||25,fixed:true})),
      ...enemies.filter(e=>e.hp>0&&!hasIntangibleBody(e)).map(e=>({id:e.id,kind:'enemy',type:e.type,phase:e.phase,source:e,x:e.x,y:e.y,r:e.r,mass:e.mass??(e.type==='charger'?2.4:e.type==='stalker' ? .65 : 1)}))];
    const ignore=(a,b)=>(a.kind!==b.kind&&(a.kind==='enemy'?a:b).source.passThrough)||(a.kind==='enemy'&&b.kind==='enemy'&&(isRushing(a)||isRushing(b)||a.source.type==='segment'||b.source.type==='segment'));
    const contactGaps=new Map();
    let maxGap=0;
    for(const p of living){
      const gap=modifiers(p.augments).contactGap;
      if(gap>0){contactGaps.set(String(p._id),gap);maxGap=Math.max(maxGap,gap);}
    }
    const contactGap=maxGap>0?(a,b)=>contactGaps.get(a.kind==='player'?a.id:b.id)||0:undefined;
    for(const e of enemies)if(this.previous.get(e.id)?.warp!==(e.warp||0))this.previous.delete(e.id);
    let contacts=separateBodies(bodies,{previous:this.previous,impulses:false,ignore,mode:this.mode,contactGap,maxGap});
    if(seenBody){
      const sampled=new Set(),visible=[];
      for(const p of bodies)if(p.kind==='player'&&p.source.enemyView){
        const view=p.source.enemyView;
        for(const e of bodies)if(e.kind==='enemy'&&!isDashing(e.source)&&!e.source.passThrough){
          const seen=seenBody(p.source,e.source);
          if(seen===undefined||seen&&(isDashing({type:e.type,phase:seen.phase})||seen.passThrough))continue;
          const pair=[p.id,e.id].sort().join('|');
          sampled.add(pair);
          if(!seen)continue;
          const dx=seen.x-view.x,dy=seen.y-view.y,d=Math.hypot(dx,dy);
          // Wire rounding and the client's separation solver can leave touching bodies slightly apart.
          const eb=enemyHurtbox(seen.x,seen.y,seen.r,e.type),pb=playerHurtbox(view.x,view.y,p.r);
          if(ellipsesTouch(eb.x,eb.y,eb.rx,eb.ry,pb.x,pb.y,pb.rx,pb.ry,1))visible.push({pair,a:p,b:e,nx:d?dx/d:0,ny:d?dy/d:0});
        }
      }
      contacts=contacts.filter(c=>!sampled.has(c.pair)).concat(visible);
    }
    // Pass-through chargers still hit whoever they overlap (fusing bombers do not).
    for(const p of bodies)if(p.kind==='player')for(const e of bodies)if(e.kind==='enemy'&&e.source.passThrough&&!e.source.airborne&&!(e.source.type==='bomber'&&e.source.phase==='fuse')){
      const dx=e.x-p.x,dy=e.y-p.y,d=Math.hypot(dx,dy);
      const eb=enemyHurtbox(e.x,e.y,e.r,e.type),pb=playerHurtbox(p.x,p.y,p.r);
      if(ellipsesTouch(eb.x,eb.y,eb.rx,eb.ry,pb.x,pb.y,pb.rx,pb.ry))contacts.push({pair:[p.id,e.id].sort().join('|'),a:p,b:e,nx:d?dx/d:0,ny:d?dy/d:0});
    }
    const events=[],corrections=[],contactPairs=new Set();
    for(const c of contacts){
      const hit=playerEnemy(c);
      if(!hit||hit.player.source.choosingAugment)continue;
      const {player,enemy,nx,ny}=hit;
      if(enemy.source.type==='bomber'&&enemy.source.phase==='fuse')continue;
      const gap=contactGaps.get(player.id)||0;
      if(gap&&!isDashing(enemy))continue;
      // The centipede's connected body counts as one continuous contact.
      const pair=enemy.type==='segment'&&enemy.source.parentId?[player.id,enemy.source.parentId].sort().join('|'):c.pair;
      if(contactPairs.has(pair))continue;
      contactPairs.add(pair);
      const chargeHits=this.chargeHits.get(enemy.source);
      if(this.contactPairs.has(pair)||chargeHits?.has(player.id))continue;
      const knock=contactKnockback({...enemy.source,mass:enemy.mass},nx,ny);
      const {charging,bashing,lunging,enragedGate,mass}=knock;
      if(charging)chargeHits?.add(player.id);
      const contactDmg=bashing?Math.round(16*(enemy.source.power||1)):charging?Math.round(CHARGE_DAMAGE*(enemy.source.power||1)):
        lunging?Math.round(12*(enemy.source.power||1)):enragedGate?Math.round(24*(enemy.source.power||1)):enemy.source.contact??13;
      events.push({id:player.id,sourceId:enemy.id,amount:contactDmg,nx,ny,bodyContact:true});
      // src lets the client skip a knockback it already predicted locally.
      const playerMod=modifiers(player.source.augments),own=playerMod.own;
      const contactKnockbackScale=playerMod.contactKnockback??1;
      const pinned=(own.colossusDescent&&enemy.source.tier!=='boss')||own.anchorWeight||(player.source.shieldUntil>now&&player.source.shield>0&&own.hardShell)||(own.heavySteps&&player.source.skillState&&player.source.skillState.giant);
      corrections.push({id:player.id,src:String(enemy.id),dx:0,dy:0,dvx:pinned?0:knock.dvx*contactKnockbackScale,dvy:pinned?0:knock.dvy*contactKnockbackScale});
      if(!charging&&!bashing&&!enemy.source.fixed&&enemy.source.type!=='segment'){
        const push=ENEMY_PUSHBACK/Math.max(.6,mass);
        enemy.source.pushVx=(enemy.source.pushVx||0)+nx*push;
        enemy.source.pushVy=(enemy.source.pushVy||0)+ny*push;
        enemy.source.staggerUntil=now+ENEMY_STAGGER;
        if(own.anchorWeight&&enemy.r<player.r){
          const px=player.source.intentVx||0,py=player.source.intentVy||0,pl=Math.hypot(px,py);
          if(pl>1){
            const perpX=-py/pl,perpY=px/pl,side=Math.sign(nx*perpX+ny*perpY)||1,k=push*V.anchorWeight.push;
            enemy.source.pushVx+=perpX*side*k;enemy.source.pushVy+=perpY*side*k;
          }
        }
      }
    }
    this.heldSpearHits(living,enemies,now,events);
    for(const b of bodies)if(b.kind==='enemy'){b.source.x=b.x;b.source.y=b.y;}
    this.previous=new Map(bodies.map(b=>[b.id,{x:b.x,y:b.y,warp:b.source.warp||0}]));
    this.contactPairs=contactPairs;
    return {corrections,events};
  }
  // A lancer's held spear is a segment from its body along its facing; touching it hurts.
  heldSpearHits(players,enemies,now,events){
    const T=require('./bestiary').THEME_TUNING.lancer;
    for(const e of enemies){
      if(e.type!=='lancer'||e.hp<=0||e.unarmed||e.phase==='dash'||e.phase==='windup'||e.phase==='recover')continue;
      const dx=Math.cos(e.facing||0),dy=Math.sin(e.facing||0),scale=attackRange(e);
      for(const p of players){
        if(p.hp<=0||p.choosingAugment)continue;
        const id=String(p._id),key=`${e.id}|${id}`;
        if((this.spearUntil.get(key)||0)>now)continue;
        const t=Math.max(0,Math.min(T.heldLength*scale,(p.x-e.x)*dx+(p.y-e.y)*dy));
        const cx=e.x+dx*t,cy=e.y+dy*t,d=Math.hypot(p.x-cx,p.y-cy);
        if(d>=(p.r||25)+T.heldWidth*scale/2)continue;
        this.spearUntil.set(key,now+T.heldCooldownMs);
        const nx=d?(cx-p.x)/d:dx,ny=d?(cy-p.y)/d:dy;
        events.push({id,sourceId:e.id,amount:T.heldDamage,nx,ny});
      }
    }
    if(this.spearUntil.size>200)for(const [k,u] of this.spearUntil)if(u<=now)this.spearUntil.delete(k);
  }
}
module.exports={CollisionWorld,ENEMY_PUSHBACK};
