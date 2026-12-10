const {arenaExtents,clampArenaPoint,limitArenaVelocity,firstCircleHit,stageArena}=require('../../../frontend/src/arenaGeometry');
const {bossArenaProfile}=require('./bossArenas');
const {wire}=require('./enemySnapshot');
const BOSS_RING_R=560,BOSS_RING_SHRINK_MS=3500;
// Enemy shots that fly through iron pillars: arcing, returning or tethered kinds.
const SHOT_WALL_EXEMPT=new Set(['sickle','sabreWave','spear','poison','cannonball','guardianOrb']);
function install(EnemyArena, ctx) {
  const {TYPES,worldEdge}=ctx;
  Object.assign(EnemyArena.prototype, {
    makeBossRing(player,foe,now){
      const {shape,props,fromScale}=bossArenaProfile(foe.type,this.random);
      const {left,right,top,bottom}=arenaExtents(shape),edge=worldEdge(this.mode);
      const x=Math.max(-edge+left,Math.min(edge-right,(player.x+foe.x)/2));
      const y=Math.max(-edge+top,Math.min(edge-bottom,(player.y+foe.y)/2));
      if(foe.type==='rootcrown'){foe.x=x;foe.y=y;}
      return {...shape,x,y,boss:foe.type,bossId:foe.id,pairId:foe.pairId,
        fromScale,born:now,shrinkMs:BOSS_RING_SHRINK_MS,
        obstacles:props.map((prop,i)=>({...prop,id:i,x:x+prop.x,y:y+prop.y}))};
    },
    bossFightActive(){
      return this.enemies.some(e=>e.hp>0&&(e.tier==='boss'||e.miniboss||e.type==='gatekeeper'&&e.phase==='core'));
    },
    currentBossArena(now){
      const arena=this.bossRing;
      if(!arena)return null;
      const t=arena.shrinkMs?Math.min(1,Math.max(0,(now-arena.born)/arena.shrinkMs)):1;
      const from=arena.fromScale??((arena.from||arena.r)/arena.r);
      return {...arena,obstacles:arena.obstacles||[],scale:1+(from-1)*(1-t)**2,phase:t<1?'closing':'settled'};
    },
    // Derived, never stored: the theme whose iron pillars stand during its normal and elite phases (the Lab may force one).
    stageTheme(){
      if(this.bossRing||this.mode!=='pve')return null;
      if(this.stageThemeOverride)return this.stageThemeOverride;
      if(this.lobby||this.dps||this.tutorialActive())return null;
      const level=this.threatLevel||1;
      if(level<=3)return null;
      const slot=Math.floor((level-4)/5);
      // The boss order is rolled by the HUD preview; reading it here must not consume randomness.
      if(slot>0&&slot>=this.pveBossOrder.length)return null;
      return this.pveBossAt(level)==='forge'?'forge':null;
    },
    currentWalls(now){return this.currentBossArena(now)||stageArena(this.stageTheme());},
    currentObstacles(now){return this.currentWalls(now)?.obstacles||[];},
    bossRingRadius(now){
      const arena=this.currentBossArena(now);
      return arena?arena.r*arena.scale:0;
    },
    bossArenaSnapshot(now){
      const {bossId,pairId,born,shrinkMs,fromScale,obstacles,...shape}=this.currentBossArena(now);
      return {...shape,r:wire(shape.r*shape.scale),to:shape.r,obstacles};
    },
    clampBossPlayer(player,now,from,arena=this.currentWalls(now)){
      if(!arena)return;
      const point=clampArenaPoint(arena,player.x,player.y,player.r||25,{from});
      player.x=point.x;player.y=point.y;
      const v=limitArenaVelocity(point,{x:player.vx||0,y:player.vy||0});
      player.vx=v.x;player.vy=v.y;
    },
    bossDestination(e,x,y,r=e.r,from){
      const edge=worldEdge(this.mode);
      x=Math.max(r-edge,Math.min(edge-r,x));y=Math.max(r-edge,Math.min(edge-r,y));
      const arena=this.bossRing;
      if(!arena||arena.boss!==e.type)return {x,y};
      return clampArenaPoint(arena,x,y,r,{from,obstacles:false});
    },
    // First wall a shot meets on its way from (x0,y0) along (vx,vy) for dt seconds: iron-or-any pillars,
    // the boss ring and the world edge. The normal points out of the wall, toward free space.
    firstShotContact(arena,x0,y0,vx,vy,r,dt,kind,world){
      const x1=x0+vx*dt,y1=y0+vy*dt;
      let best=null;
      const consider=(t,x,y,nx,ny,id)=>{if(!best||t<best.t)best={t,x,y,nx,ny,id};};
      for(const o of arena?arena.obstacles:[]){
        if(o.regenAt||(kind&&o.kind!==kind))continue;
        const t=firstCircleHit(x0,y0,x1,y1,o.x,o.y,o.r+r);
        if(t===null)continue;
        const hx=x0+(x1-x0)*t,hy=y0+(y1-y0)*t,d=Math.hypot(hx-o.x,hy-o.y)||1;
        const nx=(hx-o.x)/d,ny=(hy-o.y)/d;
        if(vx*nx+vy*ny>=0)continue;
        consider(t,hx,hy,nx,ny,o.id);
      }
      if(!world)return best;
      const lim=worldEdge(this.mode)-r;
      if(x1>lim&&vx>0){const t=Math.max(0,(lim-x0)/(x1-x0));consider(t,lim,y0+(y1-y0)*t,-1,0,'edge');}
      else if(x1<-lim&&vx<0){const t=Math.max(0,(-lim-x0)/(x1-x0));consider(t,-lim,y0+(y1-y0)*t,1,0,'edge');}
      if(y1>lim&&vy>0){const t=Math.max(0,(lim-y0)/(y1-y0));consider(t,x0+(x1-x0)*t,lim,0,-1,'edge');}
      else if(y1<-lim&&vy<0){const t=Math.max(0,(-lim-y0)/(y1-y0));consider(t,x0+(x1-x0)*t,-lim,0,1,'edge');}
      if(arena&&arena.type!=='open'){
        const outside=(x,y)=>clampArenaPoint(arena,x,y,r,{obstacles:false}).normals.length>0;
        let lo=0,hi=null;
        if(outside(x0,y0))hi=0;
        else{
          const steps=Math.max(1,Math.ceil(Math.hypot(x1-x0,y1-y0)/16));
          for(let i=1;i<=steps&&hi===null;i++){
            if(outside(x0+(x1-x0)*i/steps,y0+(y1-y0)*i/steps)){hi=i/steps;lo=(i-1)/steps;}
          }
          if(hi!==null)for(let pass=0;pass<14;pass++){
            const mid=(lo+hi)/2;
            if(outside(x0+(x1-x0)*mid,y0+(y1-y0)*mid))hi=mid;else lo=mid;
          }
        }
        if(hi!==null){
          const pt=clampArenaPoint(arena,x0+(x1-x0)*hi,y0+(y1-y0)*hi,r,{obstacles:false}),n=pt.normals[0];
          if(n&&vx*n.x+vy*n.y>0)consider(hi,pt.x,pt.y,-n.x,-n.y,'wall');
        }
      }
      return best;
    },
    // Moves a shot for dt seconds with exact contacts: the leftover motion continues along the reflected
    // direction. `bounces` reflections are allowed; the next contact ends the shot. Both the live shots and
    // the telegraph path (traceBouncePath) use this, so they agree whatever the tick length.
    advanceShot(x,y,vx,vy,r,dt,now,{bounces=Infinity,kind=null,world=true}={}){
      const contacts=[];
      let used=0;
      for(let pass=0;pass<8&&dt>1e-9;pass++){
        const hit=this.firstShotContact(this.currentWalls(now+used*1000),x,y,vx,vy,r,dt,kind,world);
        if(!hit){x+=vx*dt;y+=vy*dt;break;}
        const spent=dt*hit.t,bounced=contacts.length<bounces;
        used+=spent;dt-=spent;
        contacts.push({x:hit.x,y:hit.y,id:hit.id,bounced});
        x=hit.x;y=hit.y;
        if(!bounced)return {x,y,vx,vy,contacts,ended:true};
        const dot=vx*hit.nx+vy*hit.ny;
        vx-=2*dot*hit.nx;vy-=2*dot*hit.ny;
        x+=hit.nx*.01;y+=hit.ny*.01;
      }
      return {x,y,vx,vy,contacts,ended:false};
    },
    // How an enemy shot meets walls: bouncing shots reflect off everything, roller wheels off iron pillars,
    // other straight shots stop at iron. Shots that pierce, land, return, turn or recall pass through.
    shotWallRule(s,ironWalls){
      if(s.bounces)return {bounces:Math.max(0,s.bouncesLeft)};
      if(!ironWalls)return null;
      if(s.kind==='wheel')return {bounces:Infinity,kind:'iron',world:false,wheel:true};
      if(s.pierce||s.land||s.returnAt||s.returnStart!=null||s.recallBlade||s.turnMs||s.magnet||!(s.damage>0)||SHOT_WALL_EXEMPT.has(s.kind))return null;
      return {bounces:0,kind:'iron',world:false};
    },
    traceBouncePath(x,y,angle,speed,r,maxBounces,maxMs,now,startDelayMs=0){
      const moved=this.advanceShot(x,y,Math.cos(angle)*speed,Math.sin(angle)*speed,r,maxMs/1000,now+startDelayMs,{bounces:maxBounces});
      const segs=[];
      let sx=x,sy=y;
      for(const c of moved.contacts){
        segs.push({x1:sx,y1:sy,x2:c.x,y2:c.y,bounced:c.bounced,obstacleId:c.id});
        sx=c.x;sy=c.y;
      }
      if(!moved.ended)segs.push({x1:sx,y1:sy,x2:moved.x,y2:moved.y,bounced:false,obstacleId:null});
      return segs;
    },
    // Iron pillars push spawns and drops out so nothing lands where the player cannot reach.
    clearOfPillars(x,y,r,now=this.lastTime??0){
      const pillars=this.currentObstacles(now).filter(o=>o.kind==='iron'&&!o.regenAt);
      for(let pass=0;pass<2&&pillars.length;pass++)for(const o of pillars){
        const dx=x-o.x,dy=y-o.y,d=Math.hypot(dx,dy),lim=o.r+r+4;
        if(d>=lim)continue;
        x=o.x+(d?dx/d:1)*lim;y=o.y+(d?dy/d:0)*lim;
      }
      return {x,y};
    },
    // Ground enemies that cannot cross pillars.
    pillarBound(e){
      const spec=TYPES[e.type];
      return !(e.passThrough||e.airborne||e.fixed||e.part||e.parentId||spec.fixed||spec.sharesHp||spec.tier==='part');
    },
    // A hunter held against a pillar (under 25% of its wanted progress for 250 ms) slides along the pillar
    // toward the player at base speed, holding that heading for 400 ms so it does not jitter.
    pillarDetour(e,hit,from,want,dt,now,nx,ny){
      const speed=Math.hypot(want.x,want.y),n=e.phase==='hunt'&&hit?hit.normals[0]:null;
      if(!n||!(speed>1)){e.stuckAt=0;return;}
      if(!(e.detourUntil>now)){
        const progress=((e.x-from.x)*want.x+(e.y-from.y)*want.y)/speed;
        if(progress>=.25*speed*dt||want.x*nx+want.y*ny<.2*speed){e.stuckAt=0;return;}
        if(!e.stuckAt){e.stuckAt=now;return;}
        if(now-e.stuckAt<250)return;
        e.detourDir=-n.y*nx+n.x*ny>=0?1:-1;e.stuckAt=0;
      }
      e.detourX=-n.y*e.detourDir;e.detourY=n.x*e.detourDir;e.detourUntil=now+400;
    },
    // A flame strip stops where its centre line first meets an iron pillar (measured from clipX/clipY when given).
    clipLineToPillars(h){
      const ox=h.clipX??h.x,oy=h.clipY??h.y,off=Math.hypot(h.x-ox,h.y-oy),total=off+h.length;
      const ex=ox+Math.cos(h.angle)*total,ey=oy+Math.sin(h.angle)*total;
      let reach=total;
      for(const o of this.currentObstacles(this.lastTime??0)){
        if(o.kind!=='iron'||o.regenAt)continue;
        const t=firstCircleHit(ox,oy,ex,ey,o.x,o.y,o.r);
        if(t!==null)reach=Math.min(reach,t*total);
      }
      if(reach<total)h.length=Math.max(12,Math.round(reach-off));
    },
    clampBossEnemy(e,arena,from){
      const point=clampArenaPoint(arena,e.x,e.y,e.r,{from,obstacles:!TYPES[e.type]?.fixed&&!e.fixed&&!TYPES[e.type]?.sharesHp});
      if(!point.normals.length)return null;
      e.x=point.x;e.y=point.y;
      const v=limitArenaVelocity(point,{x:e.vx||0,y:e.vy||0});
      const push=limitArenaVelocity(point,{x:e.pushVx||0,y:e.pushVy||0});
      e.vx=v.x;e.vy=v.y;e.pushVx=push.x;e.pushVy=push.y;
      return point;
    },
    updateBossRing(now){
      const g=this.bossRing;
      if (!g) {
        const stage=stageArena(this.stageTheme());
        if (stage) for (const e of this.enemies) if (e.hp>0&&this.pillarBound(e)) this.clampBossEnemy(e,stage);
        return;
      }
      if (!this.enemies.some(e=>(e.id===g.bossId||e.id===g.pairId)&&e.hp>0)) {this.bossRing=null;return;}
      const arena=this.currentBossArena(now);
      for (const e of this.enemies) {
        if(e.hp>0)this.clampBossEnemy(e,arena);
      }
    },
  });
}
module.exports = {install, BOSS_RING_R, BOSS_RING_SHRINK_MS};
