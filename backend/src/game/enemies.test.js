const {test} = require('node:test');
const assert = require('node:assert/strict');
const {EnemyArena}=require('./testArena');
const {TYPES,TUNING,REWIND_MS}=require('./enemies');
const {THEME_TUNING} = require('./bestiary');
const {CHARGE} = require('../../../frontend/src/gameRules');
const player = () => ({_id:'human',x:0,y:0,r:25,hp:100,lv:1,sw_angle:0,sw_r:65,sw_w:40,sw_h:100});
test('tutorial waits for movement and limits enemies until the first experience pickup',()=>{
  const arena=new EnemyArena(()=>.25);
  const p={...player(),tutorial:true};
  const step=(phase,now)=>{
    p.tutorialPhase=phase;
    arena.step([p],now);
  };
  step(undefined,1000);
  assert.equal(arena.enemies.length,0);
  step('intro',2100);
  assert.equal(arena.enemies.length,0);
  step('move',3200);
  assert.equal(arena.enemies.length,0);
  step('marker',3750);
  assert.equal(arena.enemies.length,0);
  step('target',4300);
  assert.equal(arena.enemies.length,0);
  step('targetPractice',4350);
  assert.equal(arena.enemies.length,0);
  step('basic',4400);
  assert.deepEqual(arena.enemies.map(e=>e.type),['spitter','spitter']);
  assert.ok(arena.enemies.every(e=>Math.hypot(e.x-p.x,e.y-p.y)>220));
  arena.enemies.pop();
  step('basic',5400);
  assert.equal(arena.enemies.length,1);
  step('thrust',6500);
  assert.equal(arena.enemies.length,1);
  arena.enemies=[];
  step('thrust',7600);
  assert.equal(arena.enemies.length,1);
  step('pickup',8700);
  assert.equal(arena.enemies.length,2);
  step('level',9800);
  assert.ok(arena.enemies.length>2);
});
test('weapon attacks apply cooldown, drop XP orb once, and remove dead enemies',()=>{
  const arena=new EnemyArena(()=>0); const p=player(); const e=arena.spawn(p,'stalker');
  e.x=0;e.y=-90;e.hp=10;
  const result=arena.attack(p,1000);
  assert.equal(result.hits[0].killed,true);
  assert.equal(arena.orbs.reduce((s,o)=>s+o.xp,0),TYPES.stalker.xp);
  assert.equal(arena.enemies.length,0);assert.equal(arena.attack(p,1001).xp,0);
});
test('body contact triggers once until separation, then immediately damages and knocks back again',()=>{
  const arena=new EnemyArena(()=>0);const p=player();const e=arena.spawn(p,'stalker');
  e.x=30;e.y=0;
  assert.equal(arena.resolveContacts([p],1000).length,1);
  assert.equal(arena.resolveContacts([p],1050).length,0);
  e.x=100;
  assert.equal(arena.resolveContacts([p],1100).length,0);
  e.x=30;
  assert.equal(arena.resolveContacts([p],1150).length,1);
  e.x=100;
  arena.resolveContacts([p],1200);
  arena.invulnerableUntil.set(String(p._id),1300);
  e.x=30;
  assert.equal(arena.resolveContacts([p],1250).length,0);
});
test('stalker contact follows the paired screen positions for damage and knockback',()=>{
  const arena=new EnemyArena(()=>0),p=player(),e=arena.spawn(p,'stalker');
  e.x=150;e.y=0;
  arena.recordPoses(1000);
  p.enemyView={t:1000,x:0,y:0,r:p.r};
  e.x=30;
  assert.equal(arena.resolveContacts([p],1050).length,0);
  assert.equal(arena.playerCorrections.length,0);
  arena.recordPoses(1050);
  p.enemyView.t=1050;
  e.x=150;
  assert.equal(arena.resolveContacts([p],1100).length,1);
  assert.equal(arena.playerCorrections.length,1);
  assert.equal(arena.resolveContacts([p],1150).length,0);
});
test('the plain sword grip deals damage without augments',()=>{
  const a=new EnemyArena(()=>0),p=player();
  const target=a.spawn(p,'stalker',1000,{x:0,y:-45});target.r=.25;
  assert.ok((a.attack(p,1000).hits[0]?.damage||0)>0);
});
test('charge destination stays fixed, remaining distance shrinks, and movement cannot overshoot',()=>{
  const arena=new EnemyArena(()=>0),p=player(),e=arena.spawn(p,'charger');
  e.x=250;e.y=0;arena.nextSpawn=Infinity;
  arena.step([p],1000);
  const end={x:e.chargeEndX,y:e.chargeEndY};
  assert.ok(Number.isFinite(end.x)&&Number.isFinite(end.y));
  // The client draws the windup arrow from the endpoint, so the snapshot must carry it.
  const row=arena.snapshot(1000).find(r=>r.id===e.id);
  assert.equal(row.phase,'windup');assert.ok(Number.isFinite(row.chargeEndX)&&Number.isFinite(row.chargeEndY));
  let previous=Math.hypot(end.x-e.x,end.y-e.y),charged=false;
  for(let now=1050;now<=3000&&e.phase!=='recover';now+=50){
    arena.step([p],now);
    if(e.phase!=='charge')continue;
    charged=true;
    assert.equal(e.chargeEndX,end.x);assert.equal(e.chargeEndY,end.y);
    const distance=Math.hypot(end.x-e.x,end.y-e.y);
    assert.ok(distance<=previous);assert.ok(e.x>=end.x-1e-6);
    previous=distance;
  }
  assert.ok(charged);
  assert.equal(e.phase,'recover');
});
test('body contact never moves the player server-side and monsters do not damage each other',()=>{
  const arena=new EnemyArena(()=>0),p=player();arena.nextSpawn=Infinity;
  const a=arena.spawn(p,'spinner'),b=arena.spawn(p,'spinner');
  a.x=15;a.y=0;b.x=-40;b.y=0;
  const events=arena.step([p],1000);
  assert.equal(p.x,0);assert.equal(p.y,0);
  assert.equal(a.hp,a.hpmax);assert.equal(b.hp,b.hpmax);
  assert.ok(events.some(event=>event.source==='spinner:contact'));
  assert.ok(arena.playerCorrections.every(c=>c.dx===0&&c.dy===0));
});
test('enemy shots from the same or different sources can all hit together',()=>{
  const arena=new EnemyArena(()=>0),p=player();
  const core={id:'masker',type:'masker'},decoy={id:'decoy',type:'decoy'};
  const fire=(source,damage)=>arena.addShot(source,{kind:'mud',x:p.x,y:p.y,vx:0,vy:0,r:9,damage});
  fire(core,11);
  fire(core,12);
  fire(decoy,13);
  assert.deepEqual(arena.stepProjectiles([p],1000,.05).map(event=>event.amount),[11,12,13]);
  fire(core,14);
  assert.deepEqual(arena.stepProjectiles([p],1050,.05).map(event=>event.amount),[14]);
  arena.invulnerableUntil.set(String(p._id),1200);
  fire(decoy,15);
  assert.equal(arena.stepProjectiles([p],1100,.05).length,0);
});
test('a fast blade that passed an enemy between attack requests still hits it',()=>{
  const arena=new EnemyArena(()=>0),p=player();const e=arena.spawn(p,'charger');
  e.x=0;e.y=-110;arena.nextSpawn=Infinity;
  // Blade is now pointing away; the recorded poses swept straight through it.
  p.sw_angle=Math.PI;
  assert.equal(arena.attack({...p},1000).hits.length,0);
  const poses=[-1.2,1.2].map(a=>({sw_angle:a,sw_r:65,sw_w:40,sw_h:100}));
  assert.equal(arena.attack({...p,poses},1200).hits.length,1);
});
test('one blade pass hits an enemy once even across several attack requests',()=>{
  const arena=new EnemyArena(()=>0),p=player();const e=arena.spawn(p,'charger');e.hp=500;e.x=0;e.y=-110;
  const pose=a=>({sw_angle:a,sw_r:65,sw_w:40,sw_h:100});
  assert.equal(arena.attack({...p,poses:[pose(-.6),pose(-.3)]},1000).hits.length,1);
  assert.equal(arena.attack({...p,poses:[pose(0),pose(.3)]},1200).hits.length,0,'still inside the blade');
  assert.equal(arena.attack({...p,poses:[pose(1.5),pose(3)]},1400).hits.length,0,'blade left');
  assert.equal(arena.attack({...p,poses:[pose(-.9),pose(-.3)]},1600).hits.length,1,'next pass hits again');
});
test('a bomber cut down by the sword is defused and does not explode',()=>{
  const arena=new EnemyArena(()=>0),p=player();
  const b=arena.spawn(p,'bomber',0);b.x=0;b.y=-110;b.hp=1;
  const other=arena.spawn(p,'stalker',0);other.x=60;other.y=-150;
  const r=arena.attack({...p},1000);
  assert.ok(!r.hits.some(h=>h.burst==='bomb'));assert.ok(arena.orbs.reduce((s,o)=>s+o.xp,0)>=b.xp);assert.equal(other.hp,other.hpmax);
  assert.equal(arena.state(1050).blasts.length,0);
});
test('a bomber blast pushes the player away with the bomber knockback force',()=>{
  const a=new EnemyArena(()=>0),p=player();a.nextSpawn=Infinity;a.startedAt=1000;a.lastTime=1000;
  const b=a.spawn(p,'bomber',1000,{x:40,y:0});
  a.step([p],1050);
  const hits=a.step([p],1050+900).filter(d=>d.source==='bomber:blast');
  assert.equal(hits.length,1);
  const k=a.playerCorrections.find(c=>c.id===String(p._id));
  assert.ok(k,'blast knocks the player back');
  assert.ok(Math.abs(k.dvx+TUNING.BOMB_KNOCKBACK)<1e-6&&Math.abs(k.dvy)<1e-6,'pushed away from the blast at the bomber force');
  assert.ok(TUNING.BOMB_KNOCKBACK>260);
});
test('a bomber blast centered exactly on the player gives no NaN knockback',()=>{
  const a=new EnemyArena(()=>0),p=player();a.nextSpawn=Infinity;a.startedAt=1000;a.lastTime=1000;
  const b=a.spawn(p,'bomber',1000,{x:40,y:0});
  a.step([p],1050);b.x=p.x;b.y=p.y;
  const hits=a.step([p],1050+900).filter(d=>d.source==='bomber:blast');
  assert.equal(hits.length,1);
  assert.ok(a.playerCorrections.every(c=>Number.isFinite(c.dvx)&&Number.isFinite(c.dvy)&&Number.isFinite(c.dx)));
});
test('splitter pays the same total XP with three or four dashing mites',()=>{
  for (const [roll,count] of [[0,4],[.75,3]]) {
    const arena=new EnemyArena(()=>roll),p=player();
    const s=arena.spawn(p,'splitter',0,{x:0,y:-110},4);s.hp=1;
    arena.attack(p,1000);
    assert.equal(arena.orbs.reduce((acc,o)=>acc+o.xp,0),TYPES.splitter.xp);
    assert.equal(arena.enemies.length,count);
    assert.ok(arena.enemies.every(e=>e.type==='mite'));
    for (const mite of arena.enemies) arena.damageEnemy(mite,mite.hp,p._id,{},1400);
    assert.equal(arena.orbs.reduce((acc,o)=>acc+o.xp,0),TYPES.splitter.xp+TYPES.splitter.splitXp);// mites keep their own xp
  }
});
test('stalker accelerates within range up to a cap and resets on hit',()=>{
  const arena=new EnemyArena(()=>0),p=player();arena.nextSpawn=Infinity;arena.startedAt=0;arena.lastTime=1000;
  const s=arena.spawn(p,'stalker',1000,{x:350,y:0});s.hp=s.hpmax=100;
  arena.step([p],1050);
  const early=s.ramp;
  for(let t=1150;t<=13000;t+=100){s.x=350;s.y=0;arena.step([p],t);}
  assert.ok(s.ramp>early,'ramps up while in range');
  assert.ok(Math.hypot(s.vx,s.vy)>TYPES.stalker.speed&&Math.hypot(s.vx,s.vy)<=TUNING.STALKER_MAX_SPEED*1.08,'exceeds player speed but stays capped');
  arena.damageEnemy(s,5,'human',{},13000);
  assert.equal(s.ramp,0,'hit resets stalker ramp');
});
test('spitters steer smoothly: no velocity snaps while kiting around a moving player',()=>{
  const arena=new EnemyArena(()=>0);arena.nextSpawn=Infinity;arena.startedAt=0;
  const p={...player(),x:0,y:0};const s=arena.spawn(p,'spitter',0);s.x=250;s.y=0;s.nextShot=Infinity;
  let worst=0,prev=null;
  // The player walks back and forth across the spitter's preferred range.
  for(let t=50;t<=8000;t+=50){
    p.x=Math.sin(t/700)*160;
    arena.step([p],t);
    if(prev)worst=Math.max(worst,Math.hypot(s.vx-prev.vx,s.vy-prev.vy));
    prev={vx:s.vx,vy:s.vy};
  }
  assert.ok(worst<TYPES.spitter.speed*.5,`largest change in one 50ms tick: ${worst.toFixed(1)} px/s`);
});
test('spitter tracks the player for the first 2/3 of the aim, locks the angle for the last 1/3, and the enraged shot is exactly double',()=>{
  assert.equal(TUNING.SPIT_CHARGED_DAMAGE,TUNING.SPIT_DAMAGE*2);
  assert.equal(TUNING.SPIT_FAST_SPEED,TUNING.SPIT_SPEED*2);
  for (const charged of [false,true]) {
    const arena=new EnemyArena(()=>0);arena.nextSpawn=Infinity;arena.startedAt=0;
    const p={...player(),x:0,y:0};const s=arena.spawn(p,'spitter',0);s.x=300;s.y=0;s.nextShot=Infinity;
    if (charged) s.hp=s.hpmax*.5;
    arena.step([p],1000);
    s.phase='aim';s.phaseUntil=1000+TUNING.SPIT_AIM_MS;
    p.y=100;arena.step([p],1100);
    assert.ok(s.aimY>.1,'tracks during the first 2/3');
    p.y=-100;arena.step([p],1350);// 200ms left, still above the last 1/3 (183ms)
    assert.ok(s.aimY<-.1,'still tracks just before the lock');
    const locked={x:s.aimX,y:s.aimY};
    p.y=300;
    for (const t of [1400,1450,1500]) {arena.step([p],t);assert.deepEqual({x:s.aimX,y:s.aimY},locked,'angle is fixed during the last 1/3');}
    const before=arena.projectiles.length;
    arena.step([p],1560);
    const shot=arena.projectiles[before];
    assert.ok(shot&&shot.sourceType==='spitter:shot','fires when the aim ends');
    const speed=Math.hypot(shot.vx,shot.vy);
    assert.ok(Math.abs(shot.vx/speed-locked.x)<1e-6&&Math.abs(shot.vy/speed-locked.y)<1e-6,'fires along the locked angle');
    assert.ok(Math.abs(speed-(charged?TUNING.SPIT_FAST_SPEED:TUNING.SPIT_SPEED))<1e-6);
    assert.equal(shot.damage,Math.round((charged?TUNING.SPIT_CHARGED_DAMAGE:TUNING.SPIT_DAMAGE)*s.power));
  }
});
test('knockback carries enemies outward while gradually slowing',()=>{
  for(const type of ['spinner','stalker','splitter','mite','bomber','spitter','charger']){
    const arena=new EnemyArena(()=>0),p=player();arena.nextSpawn=Infinity;arena.startedAt=0;arena.lastTime=1000;
    const e=arena.spawn(p,type,1000,{x:600,y:0});e.nextShot=Infinity;
    e.pushVx=700;e.staggerUntil=1250;
    let lastX=e.x,lastPush=700;
    for(let now=1050;now<1250;now+=50){
      arena.step([p],now);
      assert.ok(e.x>lastX,`${type}: momentum continues outward during stagger`);
      assert.ok(e.pushVx<lastPush,`${type}: launch slows gradually`);
      assert.equal(e.moveVx,0,`${type}: pursuit is stopped during stagger`);
      lastX=e.x;lastPush=e.pushVx;
    }

  }
});

test('launch travel is independent of simulation tick size',()=>{
  const travel=step=>{
    const arena=new EnemyArena(()=>0),p=player();arena.nextSpawn=Infinity;arena.startedAt=0;arena.lastTime=1000;
    const e=arena.spawn(p,'splitter',1000,{x:600,y:0});e.pushVx=1000;e.staggerUntil=2000;
    for(let now=1000+step;now<=1300;now+=step)arena.step([p],now);
    return e.x-600;
  };
  assert.ok(Math.abs(travel(25)-travel(100))<1e-6);
});

test('a dash launch interrupts a charge and moves the enemy through momentum',()=>{
  const arena=new EnemyArena(()=>0),p={...player(),skillState:{dash:true}};
  arena.nextSpawn=Infinity;arena.startedAt=0;arena.lastTime=1000;
  const e=arena.spawn(p,'charger',1000,{x:0,y:-110});e.hp=500;
  e.phase='charge';e.phaseUntil=2000;e.aimX=0;e.aimY=1;e.chargeEndX=0;e.chargeEndY=176;
  arena.attack(p,1000);
  assert.equal(e.y,-110,'hit applies an impulse without teleporting');
  arena.step([p],1050);
  assert.notEqual(e.phase,'charge');
  assert.ok(e.y<-110&&-110-e.y<CHARGE.distance,'moves outward over the first tick, away from the charge endpoint');
  assert.ok(e.vy<0);
});

test('a charger knocks each player back once per charge, including recovery',()=>{
  const arena=new EnemyArena(()=>0),p=player();arena.nextSpawn=Infinity;arena.startedAt=0;arena.lastTime=1000;
  const c=arena.spawn(p,'charger',1000,{x:-10,y:0});
  c.phase='charge';c.phaseUntil=2000;c.aimX=1;c.aimY=0;c.chargeEndX=280;c.chargeEndY=0;
  const events=arena.step([p],1050);
  assert.ok(events.some(event=>event.source==='charger:contact'));
  const corr=arena.playerCorrections.find(x=>x.id===String(p._id));
  assert.ok(corr&&corr.dvx>0,'player is knocked back along the charge');
  assert.equal(c.pushVx||0,0,'charger is not pushed back');
  const knocks=arena.playerCorrections.filter(x=>x.dvx).length;
  p.x=200;arena.resolveContacts([p],1100);
  p.x=0;assert.equal(arena.resolveContacts([p],1150).length,0);
  p.x=200;c.phase='recover';arena.resolveContacts([p],1200);
  p.x=0;assert.equal(arena.resolveContacts([p],1250).length,0);
  assert.equal(arena.playerCorrections.filter(x=>x.dvx).length,knocks);
  p.x=200;c.phase='windup';arena.resolveContacts([p],1300);
  // Recovery pushed the charger out of the player; a new charge starts overlapping again.
  p.x=0;c.x=-10;c.phase='charge';assert.equal(arena.resolveContacts([p],1350).length,1);
  assert.equal(arena.playerCorrections.filter(x=>x.dvx).length,knocks+1);
});

test('charger gains speed then coasts smoothly into recovery',()=>{
  const a=new EnemyArena(()=>0),p=player();a.nextSpawn=Infinity;a.startedAt=1000;a.lastTime=1000;
  const e=a.spawn(p,'charger',1000,{x:300,y:0});
  a.step([p],1050);
  p.y=500; // Keep collision response out of the motion profile.
  const charge=[],recover=[];
  for(let t=1100;t<=3000;t+=50){
    a.step([p],t);
    const speed=Math.hypot(e.vx,e.vy);
    assert.ok(Number.isFinite(speed));
    if(e.phase==='charge')charge.push(speed);
    else if(e.phase==='recover')recover.push(speed);
  }
  const peak=Math.max(...charge);
  assert.ok(charge[0]>0&&charge[0]<peak,'accelerates after windup');
  assert.ok(charge[charge.length-1]<peak,'decelerates before recovery');
  // The first recover tick resets velocity; after that the charger coasts down without snapping to zero.
  const coast=recover.slice(1);
  assert.ok(coast.length>2&&coast.every((speed,i)=>speed>0&&speed<peak&&(i===0||speed<=coast[i-1])));
});

test('enemy blade hits use the enemy and player positions from the same rendered frame',()=>{
  const T=THEME_TUNING.spinner;
  const at={x:0,y:-(TYPES.spinner.r+T.swordOffset+T.swordLen*.5)},aim=Math.PI;
  const run=(enemyView,x=0)=>{
    const a=new EnemyArena(()=>0),p={...player(),x,enemyView};a.nextSpawn=Infinity;a.startedAt=1000;a.lastTime=1000;
    const e=a.spawn(p,'spinner',1000,at);
    e.angle=aim;
    a.recordPoses(1000);
    e.angle=aim+Math.PI;
    a.recordPoses(1040);
    return a.step([p],1050).filter(d=>d.source==='spinner:blade').length;
  };
  const view={t:1000,x:0,y:0,r:25};
  assert.equal(run(view,100),1,'the blade overlapped the player before a position correction');
  assert.equal(run({...view,x:100}),0,'the rendered player was clear of the blade');
  assert.equal(run({...view,t:1040}),0,'the next frame shows the blade pointing away');
  assert.equal(run({...view,t:1050-REWIND_MS-1}),0,'a stale client frame falls back to the live pose');
});
test('seenPose interpolates enemy position and blade angle along the shorter arc',()=>{
  const a=new EnemyArena(()=>0),e={id:'x',x:50,y:50,angle:3};
  const newest={x:10,y:20,angle:-Math.PI+.1};
  a.posHistory=[{t:100,pos:new Map([['x',{x:0,y:0,angle:Math.PI-.1}]])},{t:200,pos:new Map([['x',newest],['new',newest]])}];
  const s=a.seenPose(e,150);
  assert.ok(Math.abs(s.x-5)<1e-9&&Math.abs(s.y-10)<1e-9);
  assert.ok(Math.abs(Math.abs(s.angle)-Math.PI)<1e-9,'crosses ±π, not through 0');
  assert.deepEqual(a.seenPose(e,200),newest);
  assert.equal(a.seenPose({id:'new'},150),undefined,'an enemy appearing in the next frame cannot hit early');
});
test('swordsaint uses the blade presence and reach from the rendered frame',()=>{
  const hit=viewTime=>{
    const a=new EnemyArena(()=>0),p={...player(),y:-205,enemyView:{t:viewTime,x:0,y:-205,r:25}};
    a.nextSpawn=Infinity;a.startedAt=1000;a.lastTime=1000;
    const e=a.spawn(p,'swordsaint',1000,{x:0,y:0});
    const sword={sw_w:50,sw_h:130,sw_r:12};
    Object.assign(e,{angle:0,sword,phase:'slow',phaseUntil:2000,blade:{r:200,dir:1}});
    a.recordPoses(1000);
    e.sword={...sword,sw_r:130};
    a.recordPoses(1040);
    e.phase='dashWindup';
    return a.step([p],1050).some(d=>d.source==='swordsaint:blade');
  };
  assert.equal(hit(1020),false,'the earlier blade did not reach the player');
  assert.equal(hit(1040),true,'the rendered blade still reaches the player during a live windup');
});

test('fusing bomber stays fixed with no contact damage or knockback',()=>{
  const a=new EnemyArena(()=>0),p=player();a.nextSpawn=Infinity;a.startedAt=1000;a.lastTime=1000;
  const b=a.spawn(p,'bomber',1000,{x:40,y:0});
  const events=a.step([p],1050);
  assert.equal(b.phase,'fuse');
  assert.equal(b.fixed,true);
  assert.equal(events.length,0,'no contact damage while fusing');
  assert.equal(a.playerCorrections.length,0,'no knockback on player');
  const bx=b.x,by=b.y;
  a.burst(p,a.combatState(String(p._id),1),{hasteCooldown:1,own:{}},10,{kind:'slam',x:p.x,y:p.y},1100);
  a.step([p],1150);
  assert.equal(b.x,bx);assert.equal(b.y,by,'fusing bomber is not knocked back');
});

const shotAt=(id,x,y)=>({id,owner:'enemy',sourceId:'test-enemy',sourceType:'lantern',x,y,vx:-100,vy:0,r:9,damage:11,until:9e9});
const quietArena=()=>{const a=new EnemyArena(()=>0);a.nextSpawn=Infinity;a.startedAt=0;return a;};
test('반짝이는 파편 throws shards once per shot without stopping it',()=>{
  const a=quietArena(),p={...player(),augments:['shards']};
  const foe=a.spawn(p,'lantern',0);foe.x=200;foe.y=-110;const hp=foe.hp;
  a.projectiles.push(shotAt('s-shard',0,-110));
  const r=a.attack({...p},1000);
  assert.ok(foe.hp<hp);
  const after=foe.hp;a.attack({...p},1100);assert.equal(foe.hp,after,'one burst per shot');
});
test('every rushing enemy ignores monster bodies and swept crossings only while rushing',()=>{
  const {CollisionWorld}=require('./collisions');
  const cases=[['charger','charge'],['mite','dash'],['shellback','active'],['shotbug','active'],['leech','lunge'],['hound','lunge'],['salamander','dash'],['sculptor','pushDash'],['gatekeeper','dash'],['duelist','dash'],['swordsaint','dash'],['stormray','glide'],['centipede','run']];
  for(const [type,phase] of cases){
    const world=new CollisionWorld();
    const e={id:'rush',type,phase,x:-100,y:0,r:20,hp:100},block={id:'block',type:'spinner',phase:'hunt',x:0,y:0,r:24,hp:100};
    world.resolve([], [e,block],1000);
    e.x=10;world.resolve([], [e,block],1050);
    assert.equal(e.x,10,`${type}: crosses without being stopped`);
    assert.equal(block.x,0,`${type}: does not push the other monster`);
    e.phase='hunt';world.resolve([], [e,block],1100);
    assert.ok(Math.hypot(e.x-block.x,e.y-block.y)>=43.9,`${type}: solid after recovery`);
  }
});

test('giant main sword knocks enemies away with mass scaling and leaves fixed bodies in place',()=>{
  const hit=(type,giant)=>{
    const a=new EnemyArena(()=>0),p=player();p.skillState={giant};
    const e=a.spawn(p,type,1000,{x:0,y:-110});e.hp=e.hpmax=1000;
    const result=a.attack(p,1000);assert.ok(result.hits.length);
    return Math.hypot(e.pushVx||0,e.pushVy||0);
  };
  const light=hit('stalker',true),heavy=hit('charger',true);
  assert.ok(light>heavy&&heavy>0);
  assert.equal(hit('pillar',true),0);
});
test('poison puddle applies lingering poisonUntil and DoT damage after stepping out',()=>{
  const a=new EnemyArena(()=>0),p=player({x:0,y:0});a.nextSpawn=Infinity;
  a.addHazard({type:'shroom'},{kind:'circle',x:0,y:0,r:100,armAt:1000,until:5000,damage:1,tick:true,tickMs:250,poison:true});
  const first=a.step([p],1000);
  assert.equal(first.length,1);
  assert.equal(first[0].source,'shroom:poison');
  assert.ok(p.poisonUntil>1000);
  // Step outside the puddle: lingering ticks should still fire at 1500, 2000, 2500.
  p.x=500;
  const linger=a.step([p],1500);
  assert.equal(linger.length,1);
  assert.ok(linger[0].amount>0);
  assert.equal(linger[0].source,'shroom:poison');
  // After poisonUntil expires, no more lingering ticks fire.
  assert.equal(a.step([p],p.poisonUntil+50).length,0);
});
test('sword poses hit enemies where the player saw them (view-time rewind)',()=>{
  const make=(liveX=300)=>{
    const arena=new EnemyArena(()=>0);const p=player();const e=arena.spawn(p,'stalker');
    e.x=liveX;e.y=-90;e.hp=1000;e.hpmax=1000;
    arena.posHistory=[{t:1100,pos:new Map([[e.id,{x:0,y:-90}]])},{t:1250,pos:new Map([[e.id,{x:300,y:-90}]])}];
    return {arena,p};
  };
  const pose={blade:'main',x:0,y:0,sw_angle:0,sw_r:65,sw_w:40,sw_h:100};
  let {arena,p}=make();
  assert.equal(arena.attack({...p,poses:[{...pose,vt:1100}]},1300).hits.length,1,'enemy was on the blade on screen');
  ({arena,p}=make());
  assert.equal(arena.attack({...p,poses:[{...pose,vt:1250}]},1300).hits.length,0,'later view: enemy already gone');
  ({arena,p}=make());
  assert.equal(arena.attack({...p,poses:[{...pose,vt:1175}]},1300).hits.length,0,'interpolated halfway (x=150) misses');
  ({arena,p}=make(0));
  assert.equal(arena.attack({...p,poses:[{...pose,vt:1250}]},1300).hits.length,0,'live overlap does not replace the rendered position');
});
test('the arc between two attack packets is swept',()=>{
  const arena=new EnemyArena(()=>0);const p=player();const e=arena.spawn(p,'stalker');
  e.hp=1000;e.hpmax=1000;e.x=0;e.y=90; // directly behind the blade's start
  const pose=a=>({blade:'main',x:0,y:0,sw_angle:a,sw_r:65,sw_w:40,sw_h:100});
  assert.equal(arena.attack({...p,poses:[pose(-2.2)]},1000).hits.length,0);
  // The next packet starts on the other side; the gap passes through angle ±π.
  assert.equal(arena.attack({...p,poses:[pose(2.2)]},1050).hits.length,1);
});

test('a tight pack of ordinary enemies spreads out instead of stacking while it chases',()=>{
  const arena=new EnemyArena(()=>0.5);const p=player();p.x=1200;arena.nextSpawn=Infinity;
  const pack=Array.from({length:12},(_,i)=>{const e=arena.spawn(p,'stalker');e.x=-300+(i%3)*4;e.y=(i>>2)*4;return e;});
  const spread=()=>{const cx=pack.reduce((s,e)=>s+e.x,0)/pack.length,cy=pack.reduce((s,e)=>s+e.y,0)/pack.length;return pack.reduce((s,e)=>s+Math.hypot(e.x-cx,e.y-cy),0)/pack.length;};
  const before=spread();
  for(let now=1000;now<=4000;now+=50)arena.step([p],now);
  assert.ok(spread()>before,'pack is wider than the starting clump');
});
