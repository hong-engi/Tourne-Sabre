const {test} = require('node:test');
const assert = require('node:assert/strict');
const {EnemyArena,swordHits,TYPES,TUNING,REWIND_MS} = require('./enemies');
const {orbitalBladePose,hazardBladePose,shotBladePose,bladeTouches}=require('../../../frontend/src/enemyWeaponGeometry');
const {THEME_TUNING} = require('./bestiary');
const {CHARGE,SKILLS,PVE_WAVE_MS,pveWaveMs,AUGMENT_VALS:V,modifiers,stats,worldLimit} = require('../../../frontend/src/gameRules');
const player = () => ({_id:'human',x:0,y:0,r:25,hp:100,lv:1,sw_angle:0,sw_r:65,sw_w:40,sw_h:100});
test('all three archetypes spawn near an active player and stop when the room empties',()=>{
  const arena=new EnemyArena(()=>.25); arena.step([player()],1000);
  assert.deepEqual(arena.enemies.map(e=>e.type),['stalker','charger','spitter']);
  assert.ok(arena.enemies.every(e=>Math.hypot(e.x,e.y)<700));
  arena.step([],1100); assert.equal(arena.enemies.length,0);
});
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
test('charger telegraphs, locks its aim, charges, then coasts into recovery',()=>{
  const arena=new EnemyArena(()=>0); const p=player();
  const e=arena.spawn(p,'charger'); e.x=250; e.y=0; arena.nextSpawn=Infinity;
  arena.step([p],1000); assert.equal(e.phase,'windup'); assert.equal(Math.abs(e.vx),0);
  p.y=200; arena.step([p],1900);
  assert.equal(e.phase,'charge'); assert.equal(e.aimY,0); assert.ok(e.vx<0);
  for(let now=1950;now<=2850;now+=50)arena.step([p],now);
  assert.equal(e.phase,'recover');
  const coast=Math.hypot(e.vx,e.vy);
  assert.ok(coast>0,'carries residual momentum into recovery');
  for(let now=2900;now<=3600;now+=50)arena.step([p],now);
  assert.ok(Math.hypot(e.vx,e.vy)<coast,'coasts down smoothly');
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
  assert.ok(arena.tryHit(String(p._id),e.id,950));
  assert.equal(arena.resolveContacts([p],1000).length,1);
  assert.equal(arena.playerCorrections.length,1);
  assert.equal(arena.resolveContacts([p],1050).length,0);
  assert.equal(arena.playerCorrections.length,0);
  e.x=100;
  assert.equal(arena.resolveContacts([p],1100).length,0);
  e.x=30;
  assert.equal(arena.resolveContacts([p],1150).length,1);
  assert.equal(arena.playerCorrections.length,1);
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
test('sword geometry follows size',()=>{
  const p=player();
  assert.equal(swordHits(p,{x:0,y:-180,r:5}),false);
  assert.equal(swordHits({...p,sw_h:190},{x:0,y:-180,r:5}),true);
});
test('a longer player sword has one blade hitbox that ends at the tip',()=>{
  const p={...player(),sw_h:190,sw_r:110};
  const tip=-(p.r+p.sw_r+p.sw_h/2);
  const hit=(x,y)=>{
    const arena=new EnemyArena(()=>0),e=arena.spawn(p,'stalker',1000,{x,y});
    e.r=.25;
    return arena.attack(p,1000).hits.length>0;
  };
  assert.equal(hit(0,tip+.25),true,'the blade reaches the tip');
  assert.equal(hit(4,tip+.25),true,'the end has the same hitbox width as the blade');
  assert.equal(hit(10,tip+.25),false,'outside the blade width misses');
  assert.equal(hit(0,tip-5),false,'beyond the tip misses');
});
test('player weapon contact reflects shots and the sword grip deals damage without augments',()=>{
  const reflect=x=>{
    const a=new EnemyArena(()=>0),p={...player(),augments:['parry']};
    const shot={id:'test-shot',kind:'seed',owner:'enemy',sourceId:'shooter',x,y:-105,vx:0,vy:100,r:1,damage:10,until:2000};
    a.projectiles.push(shot);a.attack(p,1000);
    return shot.owner;
  };
  const grip=augments=>{
    const a=new EnemyArena(()=>0),p={...player(),augments};
    const target=a.spawn(p,'stalker',1000,{x:0,y:-45});target.r=.25;
    return a.attack(p,1000).hits[0]?.damage||0;
  };
  assert.equal(reflect(0),'player');
  assert.equal(reflect(16),'enemy');
  const baseDamage=grip([]);
  assert.ok(baseDamage>0);
  assert.ok(grip(['handleStrike'])>baseDamage);
  assert.equal(grip(['dualTip']),baseDamage);
});
test('bowling contact mode suppresses the fallback sword until the shared phase ends',()=>{
  const hit=now=>{
    const a=new EnemyArena(()=>0),p={...player(),augments:['bowlingBall']};
    a.spawn(p,'stalker',now,{x:0,y:-110});
    return a.attack(p,now).hits.length;
  };
  assert.equal(hit(V.bowlingBall.intervalMs),0);
  assert.equal(hit(V.bowlingBall.intervalMs+V.bowlingBall.durationMs),1);
});

test('charge destination stays fixed, remaining distance shrinks, and movement cannot overshoot',()=>{
  const arena=new EnemyArena(()=>0),p=player(),e=arena.spawn(p,'charger');
  e.x=250;e.y=0;arena.nextSpawn=Infinity;
  arena.step([p],1000);
  const end={x:e.chargeEndX,y:e.chargeEndY};
  assert.equal(Math.round(Math.hypot(end.x-e.x,end.y-e.y)),CHARGE.distance);
  // The client draws the windup arrow from the endpoint, so the snapshot must carry it.
  const row=arena.snapshot(1000).find(r=>r.id===e.id);
  assert.equal(row.phase,'windup');assert.ok(Number.isFinite(row.chargeEndX)&&Number.isFinite(row.chargeEndY));
  let previous=CHARGE.distance;
  for(const now of [1900,2000,2100,2200,2300,2400]){
    arena.step([p],now);
    assert.equal(e.chargeEndX,end.x);assert.equal(e.chargeEndY,end.y);
    const distance=Math.hypot(end.x-e.x,end.y-e.y);
    assert.ok(distance<=previous);assert.ok(e.x>=end.x);
    previous=distance;
  }
  arena.step([p],2500);
  assert.equal(e.phase,'recover');
  assert.ok(e.x<=end.x,'coasts smoothly past endpoint with inertia');
});
test('AI snapshots never expose monster name fields, including legacy state',()=>{
  const arena=new EnemyArena(()=>0);const e=arena.spawn(player(),'spinner');
  assert.equal(Object.hasOwn(e,'name'),false);
  e.name='legacy monster name';
  assert.equal(Object.hasOwn(arena.snapshot()[0],'name'),false);
});
test('body contact never moves the player server-side and monsters do not damage each other',()=>{
  const arena=new EnemyArena(()=>0),p=player();arena.nextSpawn=Infinity;
  const a=arena.spawn(p,'spinner'),b=arena.spawn(p,'spinner');
  a.x=30;a.y=0;b.x=-40;b.y=0;
  const events=arena.step([p],1000);
  assert.equal(p.x,0);assert.equal(p.y,0);
  assert.ok(Math.hypot(a.x,a.y)>=p.r+a.r);
  assert.equal(a.hp,a.hpmax);assert.equal(b.hp,b.hpmax);
  assert.equal(events.filter(event=>event.source==='spinner:contact').length,2);
  assert.ok(arena.playerCorrections.every(c=>c.dx===0&&c.dy===0));
  assert.ok(arena.playerCorrections.some(c=>c.dvx<0));
});
test('enemy attacks respect the global and per-source hit windows',()=>{
  const arena=new EnemyArena(()=>0);
  assert.ok(arena.tryHit('human','a',1000));
  assert.equal(arena.tryHit('human','b',1800),false);
  assert.equal(arena.tryHit('human','a',2000),false);
  assert.ok(arena.tryHit('human','b',2000));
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
test('threat rises with player level in pvp: higher-level spawns are tougher and hit harder',()=>{
  const arena=new EnemyArena(()=>0,{mode:'pvp'}),p=player();arena.step([p],1000);
  const early=arena.spawn(p,'stalker',1000);
  p.lv=7;
  arena.step([p],2000);
  assert.equal(arena.threat(2000).level,4);
  const late=arena.spawn(p,'stalker',2000);
  assert.ok(late.hpmax>early.hpmax);assert.ok(late.contact>early.contact);assert.equal(late.xp,early.xp);
  arena.step([],2e6);assert.equal(arena.threat(2e6).level,1,'an empty room resets');
});
test('pvp mode spawns by nearby max player level, ignores stealthed players, and tracks boss last-hit',()=>{
  const arena=new EnemyArena(()=>0,{mode:'pvp',nearbyRadius:500});
  const low={...player(),_id:'low',x:0,y:0,lv:1};
  const high={...player(),_id:'high',x:120,y:0,lv:9};
  const hidden={...player(),_id:'ghost',x:0,y:0,lv:20,stealthUntil:5000};
  arena.step([low,high,hidden],1000);
  assert.equal(arena.threat(1000).level,5,'stealthed lv20 does not raise threat');
  assert.ok(arena.enemies.some(e=>e.tier==='boss'),'boss spawns at threat 5 in pvp');
  assert.equal(arena.attack(hidden,1000).hits.length,0,'stealthed player cannot attack');
  const boss=arena.enemies.find(e=>e.tier==='boss');
  boss.x=120;boss.y=-90;boss.hp=1;
  const res=arena.attack(high,1500);
  assert.equal(res.bossKill,true);
  assert.deepEqual(arena.bossKills,['high']);
});
test('bomber fuses when close, then explodes on the player and spares nearby monsters',()=>{
  const arena=new EnemyArena(()=>0),p=player();arena.nextSpawn=Infinity;arena.startedAt=0;
  const b=arena.spawn(p,'bomber',1000);b.x=85;b.y=0;
  arena.step([p],1000);assert.equal(b.phase,'hunt','does not fuse when still far');
  b.x=55;b.y=0;
  const other=arena.spawn(p,'charger',1000);other.x=55;other.y=90;other.hp=other.hpmax=500;
  arena.step([p],1050);assert.equal(b.phase,'fuse');
  assert.ok(arena.snapshot(1050).find(e=>e.id===b.id).fuseLeft>0);
  const events=arena.step([p],1050+1000);
  assert.ok(events.some(e=>e.amount===Math.round(TUNING.BOMB_DAMAGE*b.power)));assert.equal(other.hp,500,"blast spares other monsters");
  assert.ok(!arena.enemies.includes(b));assert.equal(arena.state(2050).blasts.length,1);
});
test('a bomber cut down by the sword is defused and does not explode',()=>{
  const arena=new EnemyArena(()=>0),p=player();
  const b=arena.spawn(p,'bomber',0);b.x=0;b.y=-110;b.hp=1;
  const other=arena.spawn(p,'stalker',0);other.x=60;other.y=-150;
  const r=arena.attack({...p},1000);
  assert.ok(!r.hits.some(h=>h.burst==='bomb'));assert.ok(arena.orbs.reduce((s,o)=>s+o.xp,0)>=b.xp);assert.equal(other.hp,other.hpmax);
  assert.equal(arena.state(1050).blasts.length,0);
});
test('spitter aims, fires shots that cannot be blocked by blades; normal shots need parry to be swatted',()=>{
  const arena0=new EnemyArena(()=>0),p0={...player(),augments:['parry']};arena0.nextSpawn=Infinity;arena0.startedAt=0;
  const s=arena0.spawn(p0,'spitter',0);s.x=300;s.y=0;s.nextShot=0;
  arena0.step([p0],1000);assert.equal(s.phase,'aim');
  s.x=300;s.y=0;arena0.step([p0],1600);
  assert.equal(arena0.projectiles.length,1);const spit=arena0.projectiles[0];
  spit.x=0;spit.y=-110;
  const r0=arena0.attack({...p0},1700);
  assert.ok(!r0.hits.some(h=>h.deflect),'spitter shots cannot be blocked or parried');
  assert.equal(arena0.projectiles.length,1);
  for(const parry of [false,true]){
    const arena=new EnemyArena(()=>0),p={...player(),augments:parry?['parry']:[]};arena.nextSpawn=Infinity;arena.startedAt=0;
    const foe=arena.spawn(p,'lantern',0);foe.x=300;foe.y=0;
    const shot={id:'s-def',owner:'enemy',sourceId:foe.id,sourceType:'lantern',x:0,y:-110,vx:-100,vy:0,r:9,damage:11,until:9e9};
    arena.projectiles.push(shot);
    const r=arena.attack({...p},1700);
    if(!parry){
      assert.ok(!r.hits.some(h=>h.deflect),'without an augment a blade cannot remove a shot');
      assert.equal(arena.projectiles.length,1);assert.equal(shot.owner,'enemy');continue;
    }
    assert.ok(r.hits.some(h=>h.deflect));
    assert.equal(shot.owner,'player');shot.x=foe.x-30;shot.y=foe.y;shot.vx=100;shot.vy=0;
    arena.step([p],1750);assert.ok(foe.hp<foe.hpmax,'reflected shot hits the enemy');
  }
  const arena=new EnemyArena(()=>0),p=player();arena.nextSpawn=Infinity;arena.startedAt=0;
  arena.projectiles.push({id:'s-x',owner:'enemy',sourceId:'ai-9',x:5,y:0,vx:0,vy:0,r:9,damage:14,until:9e9});
  assert.deepEqual(arena.step([p],1000).filter(e=>e.amount===14).length,1);
});
test('splitter pays the same total XP with three or four dashing mites',()=>{
  for (const [roll,count] of [[0,4],[.75,3]]) {
    const arena=new EnemyArena(()=>roll),p=player();
    const s=arena.spawn(p,'splitter',0,{x:0,y:-110},4);s.hp=1;
    arena.attack(p,1000);
    assert.equal(arena.orbs.reduce((acc,o)=>acc+o.xp,0),TYPES.splitter.xp);
    assert.equal(arena.enemies.length,count);
    assert.ok(arena.enemies.every(e=>e.type==='mite'&&e.phase==='dash'&&e.level===s.level));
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
test('ghosted players pass through bodies without contact damage',()=>{
  const arena=new EnemyArena(()=>0),p={...player(),skillState:{ghost:true}};arena.nextSpawn=Infinity;arena.startedAt=0;
  const e=arena.spawn(p,'stalker',0);e.x=10;e.y=0;
  assert.equal(arena.step([p],1000).length,0);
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
  assert.ok(worst<25,`largest change in one 50ms tick: ${worst.toFixed(1)} px/s`);
  assert.ok(Math.hypot(s.aimX,s.aimY)>.99,'faces the player');
});
test('starting 3 enemy types come at threat 1 and grow into themed packs',()=>{
  for(const type of ['stalker','charger','spitter'])assert.equal(TYPES[type].unlock,1,type);
  assert.ok(TYPES.spinner.unlock>1&&TYPES.bomber.unlock>TYPES.spinner.unlock,'later types unlock after the starters');
  let seed=5;const arena=new EnemyArena(()=>(seed=(seed*16807)%2147483647)/2147483647),p={...player(),x:0,y:0};
  for(let t=0;t<=10000;t+=50)arena.step([p],t);
  assert.ok(arena.enemies.length>=8,`after 10s: ${arena.enemies.length}`);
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
  assert.equal(e.phase,'recover');
  assert.ok(e.y<-110&&e.y>-175,'moves outward over the first tick, away from the charge endpoint');
  assert.ok(e.vy<0);
});

test('a charger still accelerates if its recovery phase outlasts knockback stagger',()=>{
  const arena=new EnemyArena(()=>0),p=player();arena.nextSpawn=Infinity;arena.startedAt=0;arena.lastTime=1000;
  // Inside CATCHUP_FROM (450) so distance catch-up does not mask the slow start.
  const e=arena.spawn(p,'charger',1000,{x:400,y:0});
  e.phase='recover';e.phaseUntil=1600;e.staggerUntil=1250;e.pushVx=700;
  for(let now=1050;now<=1550;now+=50)arena.step([p],now);
  assert.equal(e.moveVx,0);
  arena.step([p],1600);
  assert.equal(e.phase,'hunt');
  const firstSpeed=-(e.vx-e.pushVx);
  // Under ~30% of its hunt speed (38 x REGULAR_PACE 1.2 = 45.6).
  assert.ok(firstSpeed>0&&firstSpeed<14,'pursuit starts slowly after the stationary phase');
  arena.step([p],1650);
  assert.ok(-(e.vx-e.pushVx)>firstSpeed);
});

test('spitter tracks player while aiming and fires a faster red shot every 3rd attack',()=>{
  const arena=new EnemyArena(()=>0),p=player();arena.nextSpawn=Infinity;arena.startedAt=0;
  const s=arena.spawn(p,'spitter',0,{x:300,y:0});s.nextShot=0;
  let t=100;
  for(let shot=1;shot<=3;shot++){
    s.nextShot=t;arena.step([p],t);assert.equal(s.phase,'aim');
    p.y=120;arena.step([p],t+200);
    assert.ok(s.aimY>0,'aim tracks moving player during windup');
    assert.equal(s.charged,shot===3);
    arena.step([p],t+600);
    const proj=arena.projectiles.at(-1);
    const spd=Math.hypot(proj.vx,proj.vy);
    if(shot<3){assert.ok(spd<300);assert.equal(proj.kind,undefined);}
    else{assert.ok(spd>400,'3rd shot is faster');assert.equal(proj.kind,'spitRed');assert.equal(proj.damage,Math.round(TUNING.SPIT_CHARGED_DAMAGE*s.power));}
    assert.equal(arena.state(t+600).projectiles.at(-1).kind,shot===3?'spitRed':'spit');
    arena.projectiles=[];t+=3000;
  }
});

test('splitter and mite move in repeated short hops with inertia coasting',()=>{
  for(const type of ['splitter','mite']){
    const arena=new EnemyArena(()=>0),p=player();arena.nextSpawn=Infinity;arena.startedAt=0;arena.lastTime=1000;
    const e=arena.spawn(p,type,1000,{x:500,y:0});
    arena.step([p],1050);const peak=Math.hypot(e.vx,e.vy);
    arena.step([p],1200);const coast=Math.hypot(e.vx,e.vy);
    assert.ok(peak>coast&&coast>0,`${type} coasts down after initial hop`);
  }
});

test('a charger knocks each player back once per charge, including recovery',()=>{
  const arena=new EnemyArena(()=>0),p=player();arena.nextSpawn=Infinity;arena.startedAt=0;arena.lastTime=1000;
  const c=arena.spawn(p,'charger',1000,{x:-10,y:0});
  c.phase='charge';c.phaseUntil=2000;c.aimX=1;c.aimY=0;c.chargeEndX=280;c.chargeEndY=0;
  const events=arena.step([p],1050);
  assert.ok(events.some(event=>event.source==='charger:contact'));
  const corr=arena.playerCorrections.find(x=>x.id===String(p._id));
  assert.ok(corr&&corr.dvx>600,'player is knocked back strongly along charge');
  assert.equal(c.pushVx||0,0,'charger is not pushed back');
  p.x=200;arena.resolveContacts([p],1100);
  p.x=0;assert.equal(arena.resolveContacts([p],1150).length,0);
  assert.equal(arena.playerCorrections.length,0);
  p.x=200;c.phase='recover';arena.resolveContacts([p],1200);
  p.x=0;assert.equal(arena.resolveContacts([p],1250).length,0);
  assert.equal(arena.playerCorrections.length,0);
  p.x=200;c.phase='windup';arena.resolveContacts([p],1300);
  // Recovery pushed the charger out of the player; a new charge starts overlapping again.
  p.x=0;c.x=-10;c.phase='charge';assert.equal(arena.resolveContacts([p],1350).length,1);
  assert.equal(arena.playerCorrections.length,1);
});

test('charger gains speed then coasts smoothly into recovery',()=>{
  const a=new EnemyArena(()=>0),p=player();a.nextSpawn=Infinity;a.startedAt=1000;a.lastTime=1000;
  const e=a.spawn(p,'charger',1000,{x:300,y:0});
  a.step([p],1050);
  p.y=500; // Keep collision response out of the motion profile.
  const speeds=[];
  for(let t=1900;t<=2800;t+=50){a.step([p],t);speeds.push(Math.hypot(e.vx,e.vy));}
  assert.ok(speeds[0]>0&&speeds[0]<speeds[5],'accelerates after windup');
  assert.ok(speeds[12]>0&&speeds[12]<speeds[8],'decelerates before recovery');
  assert.equal(e.phase,'recover');
  assert.ok(Math.hypot(e.vx,e.vy)>0,'coasts with inertia instead of snapping to zero');
});

test('spinner closes the old dead zone and brings its short blade into range',()=>{
  const a=new EnemyArena(()=>0),p=player();a.nextSpawn=Infinity;a.startedAt=1000;a.lastTime=1000;
  const e=a.spawn(p,'spinner',1000,{x:145,y:0});
  let bladeHit=false;
  for(let t=1050;t<=11000;t+=50){
    const events=a.step([p],t);
    if(t===1050)assert.ok(e.vx<0,'approaches instead of backing away at distance 145');
    if(events.some(d=>d.source==='spinner:blade'))bladeHit=true;
  }
  assert.ok(bladeHit,'its own blade can reach a stationary player');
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
test('enemy orbit swords hit with the blade and grip',()=>{
  const T=THEME_TUNING.spinner,e={x:0,y:0,r:24,angle:Math.PI};
  const pose=orbitalBladePose('spinner',e,{sw_w:T.swordWidth,sw_h:T.swordLen,sw_r:T.swordOffset});
  assert.equal(bladeTouches(pose,0,93,2),true,'the exposed blade reaches players inside its visible edge');
  assert.equal(bladeTouches(pose,0,57,2),true,'the grip hits');
  assert.equal(bladeTouches(pose,0,45,2),false,'the space behind the grip stays clear');
});
test('curved enemy sabres use the mirrored pixel blade during each sweep direction',()=>{
  const hazard={kind:'cone',x:0,y:0,angle:0,length:260,spread:Math.PI/2,bladeArt:'sabreSentinel'};
  const forward=hazardBladePose(hazard,.5),reverse=hazardBladePose({...hazard,sweepReverse:true},.5);
  assert.equal(bladeTouches(forward,198,14,2),true,'the curved blade reaches the forward sweep position');
  assert.equal(bladeTouches(reverse,198,-14,2),true,'the mirrored curve reaches the reversed sweep position');
  assert.equal(bladeTouches(forward,198,-14,2),false,'the visible inner curve leaves the opposite side clear');
  assert.equal(bladeTouches(reverse,198,14,2),false,'the reversed curve keeps its opposite side clear');
});
test('enemy sword-wave collision follows the projectile blade, guard and grip',()=>{
  const shot={kind:'sabreWave',sourceType:'duelist',x:0,y:0,vx:100,vy:0};
  const pose=shotBladePose(shot);
  assert.equal(bladeTouches(pose,60,0,1),true,'the blade tip travels with the sword wave');
  assert.equal(bladeTouches(pose,10,0,1),true,'the central blade travels with the sword wave');
  assert.equal(bladeTouches(pose,-25,0,1),true,'the guard travels with the sword wave');
  assert.equal(bladeTouches(pose,-50,0,1),true,'the grip travels with the sword wave');
  assert.equal(bladeTouches(pose,-65,0,1),false,'the space behind the grip stays clear');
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
  assert.equal(hit(1050),false,'the windup blade is harmless');
});

test('red spit and boomerangs survive a blade with or without reflection',()=>{
  for(const kind of ['spitRed','sickle'])for(const augments of [[],['parry']]){
    const a=new EnemyArena(()=>0),p={...player(),augments};
    const shot={id:'test-shot',kind,owner:'enemy',sourceId:'test-enemy',x:0,y:-110,vx:10,vy:0,r:10,damage:24,until:5000};
    a.projectiles.push(shot);
    const result=a.attack(p,1000);
    assert.equal(a.projectiles[0],shot);assert.equal(shot.owner,'enemy');
    assert.ok(!result.hits.some(h=>h.deflect));
  }
});

test('splitters coast farther between longer hops and expose synchronized bounce timing',()=>{
  const a=new EnemyArena(()=>0),p=player();a.nextSpawn=Infinity;a.startedAt=1000;a.lastTime=1000;
  const e=a.spawn(p,'splitter',1000,{x:500,y:0});
  a.step([p],1050);const first=e.nextHop,from=e.x;
  a.step([p],1200);
  assert.ok(a.snapshot(1200)[0].hopProgress>0&&a.snapshot(1200)[0].hopProgress<1);
  for(let t=1250;t<=1900;t+=50)a.step([p],t);
  assert.equal(e.nextHop,first,'one long coast rather than another early hop');
  assert.ok(from-e.x>55,'coasts farther than the previous short hop');
  assert.ok(Math.hypot(e.vx,e.vy)>20,'retains momentum between hops');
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

test('splitter mites dash away from the player and are invulnerable while scattering',()=>{
  const a=new EnemyArena(()=>0),p=player();a.nextSpawn=Infinity;a.startedAt=1000;a.lastTime=1000;
  const s=a.spawn(p,'splitter',1000,{x:0,y:-110});s.hp=1;
  a.attack({...p},1000);
  const mites=a.enemies.filter(e=>e.type==='mite');
  assert.ok(mites.length>=3);
  assert.ok(mites.every(m=>m.aimY<0),'mites scatter away from player');
  const hpBefore=mites[0].hp;
  a.damageEnemy(mites[0],100,'human',{},1100);
  assert.equal(mites[0].hp,hpBefore,'invulnerable while dashing away');
  a.damageEnemy(mites[0],100,'human',{},1400);
  assert.equal(mites[0].hp,0,'vulnerable once dash ends');
});

test('spinner backs away when blade is opposite and approaches within 1/3 turn',()=>{
  const a=new EnemyArena(()=>0),p=player();a.nextSpawn=Infinity;a.startedAt=1000;a.lastTime=1000;
  const e=a.spawn(p,'spinner',1000,{x:145,y:0});
  e.angle=Math.PI; // blade points +y while player is at -x (opposite side)
  a.step([p],1050);
  assert.ok(e.vx>0,'backs off when blade is on the opposite side');
  e.angle=0; // blade within 1/3 turn of sweeping player
  e.moveVx=0;e.moveVy=0;
  a.step([p],1100);
  assert.ok(e.vx<0,'approaches when blade is about to sweep player');
});

test('stalker pack size grows with threat level',()=>{
  const a=new EnemyArena(()=>0,{mode:'pvp'});a.startedAt=0;a.nextSpawn=0;
  const p={...player(),lv:20}; // high threat level
  a.step([p],100);
  a.enemies=a.enemies.filter(e=>e.type!=='stalker');
  a.pickType=()=>'stalker';
  a.nextSpawn=200;
  a.step([p],200);
  const count=a.enemies.filter(e=>e.type==='stalker').length;
  assert.ok(count>=5,`expected >=5 stalkers at high threat, got ${count}`);
});

const shotAt=(id,x,y)=>({id,owner:'enemy',sourceId:'test-enemy',sourceType:'lantern',x,y,vx:-100,vy:0,r:9,damage:11,until:9e9});
const quietArena=()=>{const a=new EnemyArena(()=>0);a.nextSpawn=Infinity;a.startedAt=0;return a;};
test('guardian orbs eat a shot, pop, and come back one slot every 1.5s',()=>{
  const a=quietArena(),p={...player(),augments:['orb']};
  const shot=shotAt('s-orb',0,-77);a.projectiles.push(shot);
  const orb0={blade:'orb-0',sw_angle:0,sw_r:52,sw_w:22,sw_h:22};
  const r=a.attack({...p,sw_angle:Math.PI,poses:[orb0]},1000);
  assert.equal(r.orbs.length,6);assert.equal(r.orbs[0],false);assert.ok(r.orbs.slice(1).every(Boolean));
  assert.ok(r.hits.some(h=>h.deflect));assert.equal(a.projectiles.length,0,'the shot is gone without 반사');
  // A popped orb no longer hits.
  const foe=a.spawn(p,'stalker',1000);foe.x=0;foe.y=-77;const hp=foe.hp;
  a.attack({...p,sw_angle:Math.PI,poses:[orb0]},1200);assert.equal(foe.hp,hp);
  assert.equal(a.attack({...p,sw_angle:Math.PI,poses:[]},2400).orbs[0],false,'still down before 1.5s');
  const back=a.attack({...p,sw_angle:Math.PI,poses:[orb0]},2600);
  assert.ok(foe.hp<hp,'the slot is back after 1.5s and strikes again');assert.equal(back.orbs[0],false,'popping on that enemy');
});
test('orb volley refills spent slots before firing an extra orb without consuming a slot',()=>{
  const a=quietArena(),p={...player(),sw_angle:Math.PI,augments:['orb','orbPrism','orbVolley']};
  const near=a.spawn(p,'stalker',1000),far=a.spawn(p,'stalker',1000);
  Object.assign(near,{x:0,y:-310,hp:500});Object.assign(far,{x:0,y:-360,hp:500});
  const forward={blade:'orb-0',sw_angle:0,sw_r:52,sw_w:22,sw_h:22};
  const behind={...forward,blade:'orb-1',sw_angle:Math.PI};
  a.projectiles.push(shotAt('deflected',0,-77));
  const result=a.attack({...p,poses:[forward,behind]},1000);
  assert.equal(result.orbs.length,12);
  assert.deepEqual(result.orbs.slice(0,2),[false,true]);
  assert.ok(result.hits.some(h=>h.deflect));
  assert.equal(a.projectiles.length,0);
  assert.equal(a.attack({...p,poses:[forward,behind]},1490).orbs[0],false);
  assert.ok(a.attack({...p,poses:[forward,behind]},1500).orbs.every(Boolean));
  assert.equal(a.projectiles.length,0,'the refill consumes this interval');
  assert.ok(a.attack({...p,poses:[forward,behind]},2000).orbs.every(Boolean));
  assert.deepEqual(a.state(2000).projectiles.map(s=>[s.kind,s.owner]),[['guardianOrb','player']]);
  assert.equal(a.projectiles[0].y,-77);
  a.stepProjectiles([p],2040,.7);
  const mod=modifiers(p.augments),summon=mod.synergy.summoner>=2?mod.summonDamageScale:1;
  assert.equal(near.hp,500-Math.round(stats(1,p.augments).damage*V.orb.power*summon));
  assert.equal(far.hp,500);
  assert.equal(a.projectiles.length,0);
});
test('reverse gale follows the caster and deals exactly three hits without pulling',()=>{
  const a=quietArena(),p={...player(),loadout:['reverse'],augments:['reverseGale'],sw_angle:Math.PI};
  const enemy=a.spawn(p,'stalker',1000);
  Object.assign(enemy,{x:500,y:0,hp:500,hpmax:500});
  a.attack({...p,bursts:[{kind:'cast',id:'reverse',x:0,y:0,dx:0,dy:-1,reverseDur:300}]},1000);
  assert.equal(a.state(1000).skillZones.find(z=>z.tag==='gale').follow,1);
  a.stepSkills([p],1299,.05);
  assert.equal(enemy.hp,500);
  p.x=300;
  const perHit=Math.round(stats(1,p.augments).damage*V.reverseGale.power);
  for(let i=0;i<3;i++){
    a.stepSkills([p],1300+i*V.reverseGale.tickMs,.05);
    assert.equal(enemy.hp,500-(i+1)*perHit);
  }
  a.stepSkills([p],1300+3*V.reverseGale.tickMs,.05);
  assert.equal(enemy.hp,500-3*perHit);
  assert.equal(enemy.pushVx||0,0);
});
test('reverse impact amplifies the shove and stuns on collision with an ordinary enemy',()=>{
  const a=quietArena(),p={...player(),augments:['reverseKnockStun'],skillState:{whirl:true}};
  const enemy=a.spawn(p,'stalker',1000),obstacle=a.spawn(p,'stalker',1000);
  Object.assign(enemy,{x:0,y:-90,hp:500,hpmax:500});
  Object.assign(obstacle,{x:0,y:-210,hp:500,hpmax:500});
  a.attack(p,1000);
  const reverse=SKILLS.find(s=>s.id==='reverse');
  assert.ok(Math.abs(enemy.pushVy+reverse.knockback*V.reverseKnockStun.knockback/enemy.mass)<1e-6);
  a.pushTick(1050);
  assert.ok(!enemy.stunUntil);
  enemy.y=obstacle.y+enemy.r+obstacle.r;
  a.pushTick(1100);
  assert.equal(enemy.stunUntil,1100+V.reverseKnockStun.stunMs);
  assert.equal(a.snapshot(1100).find(e=>e.id===enemy.id).reverseStunLeft,V.reverseKnockStun.stunMs);
  a.pushTick(1150);
  assert.equal(enemy.stunUntil,1100+V.reverseKnockStun.stunMs);
});
test('an orb returns a shot with 반사 and triggers 투사체 폭발 at the same time',()=>{
  const a=quietArena(),p={...player(),augments:['orb','parry','shotBurst']};
  const foe=a.spawn(p,'lantern',0,{x:65,y:-77}),hp=foe.hp;
  const shot=shotAt('s-orb2',0,-77);a.projectiles.push(shot);
  const r=a.attack({...p,sw_angle:Math.PI,poses:[{blade:'orb-0',sw_angle:0,sw_r:52,sw_w:22,sw_h:22}]},1000);
  assert.equal(shot.owner,'player');assert.ok(shot.vx>0);assert.ok(shot.until>1000);
  assert.deepEqual(r.hits.filter(h=>h.burst==='corpse').map(h=>[h.x,h.y]),[[shot.x,shot.y]]);
  assert.ok(r.hits.some(h=>h.aug==='shotBurst'&&h.damage>0));assert.ok(foe.hp<hp);
});
test('반짝이는 파편 throws shards once per shot without stopping it',()=>{
  const a=quietArena(),p={...player(),augments:['shards']};
  const foe=a.spawn(p,'lantern',0);foe.x=200;foe.y=-110;const hp=foe.hp;
  const shot=shotAt('s-shard',0,-110);a.projectiles.push(shot);
  const r=a.attack({...p},1000);
  assert.ok(r.hits.some(h=>h.shard&&h.damage>0));assert.ok(foe.hp<hp);
  assert.equal(shot.owner,'enemy');assert.ok(shot.until>1000,'the shot keeps flying');
  const after=foe.hp;a.attack({...p},1100);assert.equal(foe.hp,after,'one burst per shot');
});
test('the sword wall stops shots, returns them with 반사 and throws shards with 반짝이는 파편',()=>{
  for (const augments of [[],['parry'],['shards']]) {
    const a=quietArena(),p={...player(),augments};
    const foe=a.spawn(p,'lantern',0);foe.x=300;foe.y=0;const hp=foe.hp;
    a.sk(a.combatState('human',1));
    a.walls.push({id:'w-1',owner:'human',x:100,y:-60,cx:100,cy:0,angle:Math.PI/2,len:120,w:30,until:9e9,nx:1,ny:0});
    const shot={...shotAt('s-wall',110,0),vx:-200};a.projectiles.push(shot);
    a.stepSkills([p],1000,.05);
    if (augments.includes('parry')) {assert.equal(shot.owner,'player');assert.ok(shot.vx>0);}
    else assert.equal(shot.until,0);
    assert.equal(foe.hp<hp,augments.includes('shards'));
  }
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
  const light=hit('stalker',true),heavy=hit('charger',true),plain=hit('charger',false);
  assert.ok(light>heavy&&heavy>0);
  // Plain sword: 70% of the old giant push; giant: 130%.
  assert.ok(Math.abs(plain/heavy-.7/1.3)<1e-9,'plain sword pushes 0.7/1.3 of the giant');
  assert.equal(hit('pillar',true),0);
});
test('plain sword knockback never staggers and leaves dashing enemies alone',()=>{
  const hit=phase=>{
    const a=new EnemyArena(()=>0),p=player();
    const e=a.spawn(p,'charger',1000,{x:0,y:-110});e.hp=e.hpmax=1000;if(phase){e.phase=phase;e.phaseUntil=5000;}
    const before=e.staggerUntil||0;a.attack(p,1000);
    return {push:Math.hypot(e.pushVx||0,e.pushVy||0),stagger:(e.staggerUntil||0)>before,phase:e.phase};
  };
  const idle=hit(null),dashing=hit('charge');
  assert.ok(idle.push>0&&!idle.stagger);
  assert.equal(dashing.push,0);assert.ok(!dashing.stagger);assert.equal(dashing.phase,'charge');
});

test('poison puddle applies lingering poisonUntil and DoT damage after stepping out',()=>{
  const a=new EnemyArena(()=>0),p=player({x:0,y:0});a.nextSpawn=Infinity;
  a.addHazard({type:'shroom'},{kind:'circle',x:0,y:0,r:100,armAt:1000,until:5000,damage:1,tick:true,tickMs:250,poison:true});
  const first=a.step([p],1000);
  assert.equal(first.length,1);
  assert.equal(first[0].source,'shroom:poison');
  assert.equal(p.poisonUntil,3000);
  // Step outside the puddle: lingering ticks should still fire at 1500, 2000, 2500.
  p.x=500;
  assert.equal(a.step([p],1499).length,0);
  const linger=a.step([p],1500);
  assert.equal(linger.length,1);
  assert.equal(linger[0].amount,1);
  assert.equal(linger[0].source,'shroom:poison');
  // After poisonUntil expires, no more lingering ticks fire.
  assert.equal(a.step([p],3050).length,0);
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

test('a PvE boss holds its threat until both paired bosses die, then starts a fresh wave',()=>{
  const a=new EnemyArena(()=>.3),p={...player(),augments:['bossOnePlusOne']};
  a.nextSpawn=Infinity;
  a.step([p],0);
  a.step([p],4*PVE_WAVE_MS);
  a.step([p],4*PVE_WAVE_MS+1000);
  const bosses=a.enemies.filter(e=>e.tier==='boss');
  assert.equal(bosses.length,2);
  const killAt=10*PVE_WAVE_MS;
  a.step([p],killAt);
  assert.equal(a.threatPreview(killAt).level,5);
  assert.equal(a.threatPreview(killAt).nextIn,null);
  assert.ok(!a.encounters.has(10));
  a.damageEnemy(bosses[0],bosses[0].hp,p._id,{},killAt);
  assert.equal(a.threatPreview(killAt).level,5);
  a.damageEnemy(bosses[1],bosses[1].hp,p._id,{},killAt);
  const next=a.threatPreview(killAt);
  assert.equal(next.level,6);
  assert.equal(next.nextIn,pveWaveMs(6));
  assert.equal(next.elapsed,killAt);
  a.step([p],killAt+pveWaveMs(6)-1);
  assert.equal(a.threatLevel,6);
  a.step([p],killAt+pveWaveMs(6));
  assert.equal(a.threatLevel,7);
});
test('ordinary PvE enemies spawned at threat 5 stay XP-free after the threat changes',()=>{
  const a=new EnemyArena(()=>.3),p=player(),at={x:500,y:0};
  a.step([p],0);
  const earlier=a.spawn(p,'stalker',0,at,4);
  const ordinary=a.spawn(p,'stalker',0,at,5);
  a.applyVariant(ordinary,'golden',0);
  a.threatLevel=6;
  a.damageEnemy(ordinary,ordinary.hp,p._id,{},1000);
  assert.equal(a.orbs.length,0);
  a.damageEnemy(earlier,earlier.hp,p._id,{},1000);
  assert.equal(a.orbs.reduce((sum,o)=>sum+o.xp,0),TYPES.stalker.xp);
  assert.equal(a.spawn(p,'stalker',1000,at).xp,24);
  assert.equal(a.spawn(p,'stalker',1000,at,15).xp,54);
  assert.ok(a.spawn(p,'swordsaint',1000,at,5).xp>0);
  assert.ok(new EnemyArena(()=>.3,{mode:'pvp'}).spawn(p,'stalker',1000,at,5).xp>0);
});
test('golden enemies flee along a wall, then make their own attack before fleeing again, and vanish',()=>{
  const arena=new EnemyArena(()=>.3),p=player();
  arena.nextSpawn=Infinity;
  const edge=worldLimit(arena.mode)-TYPES.charger.r;
  p.x=edge-130;
  const enemy=arena.applyVariant(arena.spawn(p,'charger',1000,{x:edge,y:0}),'golden',1000);
  arena.step([p],1050);
  assert.ok(Math.abs(enemy.y)>10);
  assert.equal(arena.snapshot(1050).find(e=>e.id===enemy.id).goldLeft,7950);
  const movedAlongWall=enemy.y;
  for(let now=1100;now<=1500;now+=50)arena.step([p],now);
  assert.ok(Math.abs(enemy.y)>Math.abs(movedAlongWall)+80);
  // No golden shots any more: it uses the charger's own charge instead.
  const phases=new Set();let fledAfter=false;
  for(let now=1550;now<=7000;now+=50){
    p.x=enemy.x-130;p.y=enemy.y;
    arena.step([p],now);phases.add(enemy.phase);
    if(phases.has('charge')&&enemy.goldMode==='flee')fledAfter=true;
  }
  assert.ok(phases.has('windup')&&phases.has('charge'),'the charger charges while golden');
  assert.ok(fledAfter,'it flees again after its attack');
  assert.ok(!arena.projectiles.some(s=>s.kind==='golden'));
  arena.step([p],9000);
  assert.ok(!arena.enemies.includes(enemy));
  assert.equal(arena.orbs.length,0);
});
test('debug jump clears the room and brings the requested boss through the normal boss path',()=>{
  const a=new EnemyArena(()=>.3,{mode:'pve'});
  const p={_id:'dbg',x:0,y:0,r:25,hp:100,lv:1,sw_angle:0,sw_r:65,sw_w:40,sw_h:100};
  a.step([p],1000);a.spawn(p,'stalker',1000,{x:300,y:0});
  assert.ok(a.debugJumpTo(10,2000,'forge'));
  assert.equal(a.enemies.length,0);
  assert.ok(a.encounters.has(5)&&a.encounters.has(8)&&!a.encounters.has(10));
  for (let now=2050;now<=12000;now+=50) a.step([p],now);
  assert.equal(a.threatLevel,10);
  const boss=a.enemies.find(e=>e.tier==='boss');
  assert.equal(boss&&boss.type,'forge');
  assert.ok(!a.enemies.some(e=>e.type==='swordsaint'||e.tier==='elite'),'earlier milestones are skipped');
  assert.equal(new EnemyArena(()=>.3,{mode:'pvp'}).debugJumpTo(10,0),false);
});
test('elite encounters arrive as a pack of the coming boss theme elites',()=>{
  const a=new EnemyArena(()=>.3,{mode:'pve'});
  const {THEME_ELITES}=require('./bestiary');
  for(const threat of [3,8,13,18,28]){
    const boss=a.pveEncounter(threat).boss;
    const theme=THEME_ELITES[boss],pack=a.elitePack(threat);
    assert.equal(pack.length,2);
    assert.ok(pack.every(t=>theme.includes(t)));
    assert.equal(new Set(pack).size,Math.min(theme.length,pack.length));
  }
  const p={_id:'pack',x:0,y:0,r:25,hp:100,lv:1,sw_angle:0,sw_r:65,sw_w:40,sw_h:100};
  a.step([p],1000);a.debugJumpTo(3,2000);
  for (let now=2050;now<=12000;now+=50) a.step([p],now);
  assert.equal(a.threatLevel,3);
  const pack=a.enemies.filter(e=>e.tier==='elite');
  assert.equal(pack.length,2);
  assert.ok(pack.every(e=>THEME_ELITES.swordsaint.includes(e.type)));
});
test('a tight pack of ordinary enemies spreads out instead of stacking while it chases',()=>{
  const arena=new EnemyArena(()=>0.5);const p=player();p.x=1200;arena.nextSpawn=Infinity;
  const pack=Array.from({length:12},(_,i)=>{const e=arena.spawn(p,'stalker');e.x=-300+(i%3)*4;e.y=(i>>2)*4;return e;});
  const spread=()=>{const cx=pack.reduce((s,e)=>s+e.x,0)/pack.length,cy=pack.reduce((s,e)=>s+e.y,0)/pack.length;return pack.reduce((s,e)=>s+Math.hypot(e.x-cx,e.y-cy),0)/pack.length;};
  const before=spread();
  for(let now=1000;now<=4000;now+=50)arena.step([p],now);
  assert.ok(spread()>before*3,'pack is wider than the starting clump');
});
