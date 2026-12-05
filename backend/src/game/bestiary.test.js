const {test}=require('node:test');
const assert=require('node:assert/strict');
const {EnemyArena,TYPES,TUNING,threatScale,spawnPlan}=require('./enemies');
const {SPECS,AI,BOSSES,pveNormalPool,encounterFor}=require('./bestiary');
const {stats,xpForLevel}=require('../../../frontend/src/gameRules');
const playerdb=require('../db/playerdb');
const progression=require('./progression');
const player=(o={})=>({_id:'human',x:0,y:0,r:25,hp:100,lv:1,sw_angle:0,sw_r:65,sw_w:40,sw_h:100,...o});
const quiet=()=>{const a=new EnemyArena(()=>.3);a.reactSpread=0;a.cooldownJitter=0;a.nextSpawn=Infinity;a.startedAt=0;a.lastTime=1000;a.encounters=new Set([3,5,8,10,13,15]);return a;};

test('every new type spawns, acts and survives a long simulated fight without errors',()=>{
  for (const type of Object.keys(SPECS).filter(t=>SPECS[t].tier!=='part')) {
    const a=quiet(),p=player();
    const e=a.spawn(p,type,1000,{x:220,y:40});
    for (let now=1050;now<=16000;now+=50) {
      // The player strafes in a circle so attacks resolve and target moves.
      p.x=Math.cos(now/900)*120;p.y=Math.sin(now/900)*120;p.sw_angle=now/200;
      a.step([p],now);
      for (const h of a.hazards) assert.ok(Number.isFinite(h.armAt)&&Number.isFinite(h.until),`${type} hazard timing`);
    }
    assert.ok(a.enemies.every(o=>Number.isFinite(o.x)&&Number.isFinite(o.y)),`${type} positions stay finite`);
    assert.ok(a.state(16000).hazards.every(h=>Number.isFinite(h.armIn)),type);
    void e;
  }
});
test('PvP type unlocks stay cumulative and default encounters retain their milestones',()=>{
  let seed=7;const a=new EnemyArena(()=>(seed=(seed*16807)%2147483647)/2147483647,{mode:'pvp'});
  const early=new Set(),late=new Set();
  for (let i=0;i<400;i++) {early.add(a.pickType(1));late.add(a.pickType(20));}
  assert.ok(!early.has('magnet')&&late.has('magnet'));
  assert.ok(!late.has('warden')&&!late.has('swordsaint')&&!late.has('egg'));
  assert.deepEqual(encounterFor(3),{tier:'elite',type:'duelist',boss:'swordsaint',count:2});
  assert.equal(encounterFor(8).boss,'forge');assert.equal(encounterFor(8).count,2);
  assert.deepEqual(encounterFor(5),{tier:'boss',type:'swordsaint'});
  assert.equal(encounterFor(4),null);
});
test('PvE boss cycles use matching themes and expose each boss once per cycle',()=>{
  const a=new EnemyArena(()=>.37,{mode:'pve'});
  assert.equal(a.pveBossAt(5),'swordsaint');
  assert.notDeepEqual(Array.from({length:8},(_,i)=>a.pveBossAt(i*5+5)),BOSSES);
  for(const start of [0,8,16]){
    const cycle=Array.from({length:8},(_,i)=>a.pveBossAt((start+i)*5+5));
    assert.equal(new Set(cycle).size,8);
    assert.deepEqual(new Set(cycle),new Set(BOSSES));
    if(start) assert.notEqual(cycle[0],a.pveBossAt(start*5));
    for (const [i,boss] of cycle.entries()) {
      const bossThreat=(start+i+1)*5;
      assert.equal(a.pveEncounter(bossThreat).type,boss);
      assert.equal(a.pveEncounter(bossThreat-2).boss,boss);
      for (let threat=bossThreat-4;threat<=bossThreat;threat++) {
        const pool=a.pveNormalPool(threat);
        assert.ok(pool.length>=3&&pool.length<=4);
        assert.deepEqual(pool,pveNormalPool(boss,threat));
      }
    }
  }
});
test('PvE spawns use the current roster even when enemies from earlier threats survive',()=>{
  const a=new EnemyArena(()=>.4,{mode:'pve'});
  const normal=a.pveNormalPool(20);
  a.enemies=['spinner','sickler','lancer','pendulum','clockhand'].map(type=>({type,hp:10}));
  assert.equal(a.pickType(20),normal[1]);
  a.ringWave={level:19,at:1000,playerId:'p',spots:[{type:'spinner',x:300,y:0}]};
  a.stepRingWave([player()],20,1000,false);
  assert.equal(a.ringWave,null);
  assert.equal(a.enemies.length,5);
  for (const boss of BOSSES) {
    for (let threat=1;threat<=5;threat++) {
      const pool=pveNormalPool(boss,threat);
      const summonTypes=pool.includes('splitter')?2:1;
      assert.ok(pool.length+summonTypes<=5);
    }
  }
});
test('threat scaling: health, damage and spawn rate keep rising',()=>{
  const l1=threatScale(1),l10=threatScale(10),l20=threatScale(20);
  assert.ok(l10.hp>l1.hp&&l20.hp>l10.hp,'hp keeps growing');
  assert.ok(l10.power>2&&l20.power>l10.power,'damage keeps growing');
  assert.equal(l1.hp,1);
  assert.ok(spawnPlan(10).interval===1000&&spawnPlan(1).interval===1000&&spawnPlan(10).cap>spawnPlan(1).cap&&spawnPlan(10).pack>=spawnPlan(1).pack);
});
test('a boss spawns once at threat 5 and regular spawns thin out around it',()=>{
  const a=new EnemyArena(()=>.4,{mode:'pvp'}),p=player();
  a.step([p],0);p.lv=9;a.encounters.add(3);
  a.step([p],100);
  const boss=a.enemies.find(e=>e.type==='swordsaint');
  assert.equal(boss.xp,0,'bosses pay out only the augment pick');
  a.step([p],200);
  assert.equal(a.enemies.filter(e=>e.type==='swordsaint').length,1);
});
test('lancer starts its long-range attack, sidesteps, and throws a fast long-lived spear',()=>{
  const a=quiet(),p=player();
  const e=a.spawn(p,'lancer',1000,{x:379,y:0});e.nextAttack=0;
  const attackStart={x:e.x,y:e.y},startDist=Math.hypot(e.x-p.x,e.y-p.y);
  a.step([p],1050);
  assert.equal(e.phase,'dash');assert.equal(e.unarmed,true);
  assert.ok(startDist>280&&startDist<=380,'attack starts beyond the old range and at the new limit');
  assert.ok(Math.hypot(e.dashToX-p.x,e.dashToY-p.y)>=320-1,'dash destination stays outside preferred range');
  const deltaX=e.dashToX-attackStart.x,deltaY=e.dashToY-attackStart.y;
  assert.ok(Math.abs(Math.hypot(deltaX,deltaY)-190)<12,'sidestep follows the broad sideways arc');
  assert.ok(Math.abs(Math.hypot(e.vx,e.vy)-620)<1e-8,'dash uses the intended speed');
  assert.equal(a.step([p],1200).length,0,'approach dash deals no early damage');
  const dashEndAt=Math.ceil(e.phaseUntil/50)*50;
  a.step([p],dashEndAt);
  assert.equal(e.phase,'windup');
  const h=a.hazards.find(h=>h.sourceId===e.id);
  assert.equal(h.kind,'line');assert.equal(h.bar,true);assert.equal(h.damage,0);
  assert.equal(h.length,(e.r+10)+576,'warning covers spear origin plus its flight distance');
  const launchAt=Math.ceil(h.armAt/50)*50;
  for(let now=dashEndAt+50;now<launchAt;now+=50){
    const hits=a.step([p],now);
    if(now===launchAt-50) assert.equal(hits.length,0,'warning deals no early damage');
  }
  // The aim is locked at windup start; move far down that line before release.
  p.x=h.x+Math.cos(h.angle)*512;p.y=h.y+Math.sin(h.angle)*512;
  a.step([p],launchAt);
  const spear=a.projectiles.find(s=>s.kind==='spear');
  assert.ok(spear&&spear.pierce);
  assert.ok(Math.abs(Math.hypot(spear.vx,spear.vy)-960)<1e-8);
  assert.equal(spear.until,launchAt+600,'spear remains active for 600ms');
  assert.ok(Math.hypot(spear.x-p.x,spear.y-p.y)>720*.45+spear.r+p.r,'target is beyond the old throw reach');
  let hits=[];
  for(let now=launchAt+50;now<=launchAt+550;now+=50) hits.push(...a.step([p],now));
  assert.ok(hits.some(d=>d.source==='lancer'&&d.amount===14));
});
test('elite and big drops visibly rise one tier without changing XP',()=>{
  const a=quiet();
  const normal=a.dropOrb(0,0,26),elite=a.dropOrb(0,0,75,1),big=a.dropOrb(0,0,26,1);
  assert.deepEqual([normal.kind,elite.kind,big.kind],['chip','elite','gem']);
  assert.deepEqual([normal.xp,elite.xp,big.xp],[26,75,26]);
});
test('big-enemy projectile size scale is present in the state sent to the client',()=>{
  const a=quiet(),e=a.spawn(player(),'sickler',1000,{x:300,y:0});
  e.big=1;e.r=Math.round(e.r*1.35);
  a.addShot(e,{kind:'sickle',x:0,y:0,vx:100,vy:0,r:11,damage:1,until:5000});
  const shot=a.state(1000).projectiles[0];
  assert.ok(Math.abs(shot.sizeScale-e.r/19)<1e-6);
  assert.ok(shot.r>11);
});
test('each completed PvE boss encounter drops an augment gem for each living participant',()=>{
  playerdb.clear();
  const joined=playerdb.addSync({id:'joined',mode:'pve',hp:100,hpmax:100,lv:1,loadout:['reverse','giant','accel','thrust']});
  const dead=playerdb.addSync({id:'dead',mode:'pve',hp:0,hpmax:100,lv:1});
  const a=quiet();a.lastPlayers=[joined,dead];
  const boss=a.spawn(joined,'swordsaint',1000,{x:500,y:0});
  a.damageEnemy(boss,boss.hp,'joined',{},1100);
  const gems=a.orbs.filter(o=>o.kind==='augment');
  assert.deepEqual(gems.map(o=>o.owner),['joined']);
  assert.equal(playerdb.get('joined').bonusAugments,0,'the reward waits for the gem pickup');
  assert.equal(a.collectOrb(gems[0].id,'dead'),null,'only the owner can take the gem');
  const gem=a.collectOrb(gems[0].id,'joined');
  progression.grantBossChoiceSync('joined',gem.count,!!gem.prismatic);
  assert.equal(playerdb.get('joined').bonusAugments,1);
  assert.equal(progression.playerRecord(playerdb.get('joined')).bonusAugments,1);
  assert.equal(playerdb.get('dead').bonusAugments,0);
  assert.ok(playerdb.get('joined').augmentOffer,'bonus creates a server-owned augment offer');
  progression.syncSync({id:'joined',xp:0,pos:{x:0,y:0},speed:{},bonusAugments:99});
  assert.equal(playerdb.get('joined').bonusAugments,1,'client cannot set the bonus count');
  playerdb.clear();
});
test('server sync heals each gained level once and ignores client bonus counts',()=>{
  playerdb.clear();
  playerdb.addSync({id:'leveling',mode:'pve',hp:50,hpmax:100,lv:1});
  const xp=xpForLevel(3),max=stats(3,[]).hpmax,expected=Math.min(max,50+(max-100)+2*Math.round(max*.1));
  progression.syncSync({id:'leveling',xp,pos:{},speed:{}});
  assert.equal(playerdb.get('leveling').hp,expected);
  progression.syncSync({id:'leveling',xp,pos:{},speed:{}});
  assert.equal(playerdb.get('leveling').hp,expected,'repeat sync does not grant level healing again');
  playerdb.clear();
});
test('sickler telegraphs with a bar, pierces players, and returns faster',()=>{
  const a=quiet(),p=player();
  const e=a.spawn(p,'sickler',1000,{x:200,y:0});e.nextAttack=0;
  a.step([p],1050);
  assert.equal(e.phase,'windup');
  assert.ok(a.hazards.some(h=>h.sourceId===e.id&&h.bar));
  a.step([p],1650);
  const s=a.projectiles.find(o=>o.kind==='sickle');
  assert.ok(s&&s.pierce);
  const outSpeed=Math.hypot(s.vx,s.vy);
  s.x=p.x;s.y=p.y;
  const hit=a.step([p],1700);
  assert.ok(hit.some(d=>d.source==='sickler'));
  assert.ok(a.bleeds.has('human|sickler:bleed'),'sickle applies its named bleeding effect');
  assert.ok(a.projectiles.includes(s),'pierces without disappearing');
  a.step([p],2500);
  assert.ok(Math.hypot(s.vx,s.vy)<outSpeed,'decelerates before turning');
  a.step([p],2950);
  assert.ok(s.returning,'boomerang reverses toward sickler');
  assert.ok(Math.hypot(s.vx,s.vy)>outSpeed,'returns faster than outbound');
});
test('roller completes three re-aimed launches after its initial roll',()=>{
  const a=quiet(),p=player(),e=a.spawn(p,'roller',1000,{x:300,y:0});e.nextAttack=0;
  a.step([p],1050);assert.equal(e.phase,'windup');
  a.step([p],1750);
  const wheel=a.projectiles.find(s=>s.kind==='wheel');
  assert.equal(wheel.rollsLeft,3);
  let remaining=wheel.rollsLeft,relaunches=0;
  for(let now=1800;now<=6000;now+=50){
    a.step([p],now);
    if(wheel.rollsLeft<remaining){relaunches++;remaining=wheel.rollsLeft;}
  }
  assert.equal(relaunches,3,'the initial throw is followed by three actual relaunches');
  assert.equal(remaining,0,'the fourth total pass ends the wheel');
});
test('sickler catches returning sickle near center with no unarmed gap',()=>{
  const a=quiet(),p=player();
  const e=a.spawn(p,'sickler',1000,{x:200,y:0});e.nextAttack=0;
  a.step([p],1050);
  a.step([p],1650);
  const s=a.projectiles.find(o=>o.kind==='sickle');
  assert.ok(s);
  s.returning=true;s.returnStart=2500;s.outVx=340;s.outVy=0;s.outSpeed=340;
  a.step([p],2930);
  // At 18px in front of sickler (inside e.r=19), sickle should still fly closer rather than vanishing early.
  s.x=e.x-18;s.y=e.y;s.vx=476;s.vy=0;
  a.step([p],2960);
  assert.ok(a.projectiles.includes(s),'sickle does not disappear 18px in front of sickler');
  // Once slightly in front of center (~10px), sickle is caught and unarmed clears on the same tick.
  s.x=e.x-10;s.y=e.y;s.vx=476;s.vy=0;
  a.step([p],2990);
  assert.ok(!a.projectiles.includes(s),'sickle is caught slightly in front of center');
  assert.equal(Boolean(a.snapshot(2990)[0].unarmed),false,'no gap between catch and held sickle');
});
test('shellback blocks frontal sword hits completely but not hits from behind',()=>{
  const a=quiet(),p=player();
  const front=a.spawn(p,'shellback',1000,{x:0,y:-110});front.facing=Math.PI/2;front.guarding=true;front.hp=front.hpmax=500;
  a.damageEnemy(front,20,'human',{nx:0,ny:-1},1000);
  assert.equal(front.hp,500);
  assert.equal(a.reward('human').hits[0].blocked,true);
  a.damageEnemy(front,20,'human',{nx:0,ny:1},1000);
  assert.equal(front.hp,480);
});
test('skeleton falls to a core first; finishing the core is the only kill that pays',()=>{
  const a=quiet(),p=player();
  const e=a.spawn(p,'skeleton',1000,{x:300,y:0});
  a.damageEnemy(e,e.hp+10000,'human',{},1000);
  assert.equal(e.phase,'core');assert.equal(e.hp,e.hpmax);
  assert.equal(a.reward('human').xp,0);
  a.damageEnemy(e,10000,'human',{},1000);
  a.damageEnemy(e,10000,'human',{},1499);
  assert.equal(e.hp,e.hpmax,'core is protected during transformation');
  a.damageEnemy(e,e.hp,'human',{},1500);
  assert.equal(a.orbs.reduce((s,o)=>s+o.xp,0),e.xp);assert.equal(a.reward('human').kills,1);
});
test('skeleton reassembles at half health if the core is left alone',()=>{
  const a=quiet(),p=player();
  const e=a.spawn(p,'skeleton',1000,{x:300,y:0});
  a.damageEnemy(e,e.hp,'human',{});
  a.step([p],1050);a.step([p],3400);
  assert.equal(e.phase,'hunt');assert.equal(e.reassembled,true);assert.equal(e.hp,Math.round(e.fullHp*.5));
});
test('parts pay nothing and collapse with their owner',()=>{
  const a=quiet(),p=player();
  const b=a.spawn(p,'balloon',1000,{x:300,y:0});
  const parts=a.enemies.filter(o=>o.parentId===b.id);
  assert.equal(parts.length,2);
  a.damageEnemy(parts[0],99,'human',{});
  assert.equal(a.reward('human').xp,0);assert.equal(a.reward('human').kills,0);
  a.damageEnemy(b,999,'human',{});
  a.damageEnemy(b,999,'human',{});
  a.damageEnemy(b,999,'human',{});
  assert.ok(parts.every(o=>o.hp<=0));
});
test('herald reinforcements: interrupted signal calls nobody, a finished one calls two',()=>{
  const a=quiet(),p=player();
  const e=a.spawn(p,'herald',1000,{x:300,y:0});e.nextAttack=0;
  a.step([p],1050);assert.equal(e.phase,'signal');
  a.damageEnemy(e,1,'human',{});assert.equal(e.phase,'hunt');
  e.nextAttack=0;a.step([p],1100);a.step([p],2650);
  const before=a.enemies.length;
  a.step([p],4000);
  assert.equal(a.enemies.filter(o=>!o.part).length,before+2);
  assert.ok(a.enemies.filter(o=>o!==e).every(o=>o.xp===0));
});
test('seeds become traps where they land unless swatted, and frost slows without damage',()=>{
  const a=quiet(),p=player({x:-600});
  const e=a.spawn(p,'seeder',1000,{x:0,y:0});
  a.addShot(e,{kind:'seed',x:0,y:0,vx:0,vy:0,r:9,damage:5,until:1300,land:{kind:'circle',r:32,arm:700,last:6000,damage:14,once:true,trap:true,art:'seedTrap'}});
  a.step([p],1050);a.step([p],1300);
  assert.ok(a.hazards.some(h=>h.trap));
  assert.ok(a.state(1300).hazards.some(h=>h.art==='seedTrap'&&h.armIn===700));
  const s=a.spawn(p,'snail',1300,{x:300,y:300});s.nextAttack=0;a.step([p],1350);
  const frost=a.hazards.find(h=>h.sourceId===s.id);
  assert.equal(frost.effect,'slow');assert.equal(frost.damage,0);
});
test('roller wheel cannot be batted or blocked even with parry',()=>{
  for (const augments of [[],['parry']]) {
    const a=quiet(),p={...player(),augments};
    const roller=a.spawn(p,'roller',1000,{x:600,y:0});
    const shot=a.addShot(roller,{kind:'wheel',x:0,y:-110,vx:0,vy:200,r:18,damage:15,until:5000,unblockable:true});
    a.attack(p,1000);
    assert.equal(shot.owner,'enemy');assert.equal(shot.vy,200);
  }
});
test('centipede segments share the head health, once per blade pass',()=>{
  const a=quiet(),p=player();
  const head=a.spawn(p,'centipede',1000,{x:600,y:0});a.step([p],1050);
  const segs=a.enemies.filter(o=>o.type==='segment');
  assert.ok(segs.length>=2);
  const hp=head.hp;a.attackSerial=7;
  a.damageEnemy(segs[0],10,'human',{sweep:true});a.damageEnemy(segs[1],10,'human',{sweep:true});
  assert.equal(head.hp,hp-10);
  assert.ok(segs.every(s=>s.hp>0));
});
test('centipede segments maintain fixed chain spacing and bend limit through turns, rushes, and contacts',()=>{
  const a=quiet(),p=player({x:0,y:0});
  const head=a.spawn(p,'centipede',1000,{x:400,y:0});
  const checkChain=(tag)=>{
    const segs=head.body.map(id=>a.byId(id));
    assert.equal(segs.length,9,tag);
    for (let i=0;i<segs.length;i++) {
      const anchor=i===0?head:segs[i-1],seg=segs[i],want=i===0?48:39;
      const dist=Math.hypot(seg.x-anchor.x,seg.y-anchor.y);
      assert.ok(Math.abs(dist-want)<0.5,`${tag} seg ${i} dist=${dist}`);
      const back=(anchor.facing||0)+Math.PI;
      const ang=Math.atan2(seg.y-anchor.y,seg.x-anchor.x);
      const diff=Math.abs(Math.atan2(Math.sin(ang-back),Math.cos(ang-back)));
      assert.ok(diff<=0.52+1e-3,`${tag} seg ${i} bend=${diff}`);
    }
  };
  let now=1000;
  a.step([p],now+=50);checkChain('spawn');
  for (let i=0;i<10;i++) {a.step([p],now+=50);checkChain(`chase-${i}`);}
  p.x=head.x+400;p.y=head.y+200;
  for (let i=0;i<20;i++) {a.step([p],now+=50);checkChain(`uturn-${i}`);}
  head.phase='run';head.passThrough=true;head.runEndX=head.x-300;head.runEndY=head.y;
  for (let i=0;i<15;i++) {a.step([p],now+=50);checkChain(`run-${i}`);}
  p.x=head.x+20;p.y=head.y;
  a.step([p],now+=50);checkChain('contact');
});
test('all types are known to the spawner and have sane stats',()=>{
  for (const [type,spec] of Object.entries(TYPES)) {
    assert.ok(spec.r>0&&spec.hp>0,type);
    if (!spec.tier&&type!=='mite'&&type!=='leech') assert.ok(Number.isFinite(spec.unlock),type);
    if (spec.tier&&spec.tier!=='part') assert.ok(AI[type],type);
  }
});

test('shellback moves faster and bashes with its body only after the warning',()=>{
  const a=quiet(),p=player(),e=a.spawn(p,'shellback',1000,{x:220,y:0});
  e.facing=Math.PI;e.nextAttack=0;
  assert.ok(TYPES.shellback.speed>=80);
  assert.equal(a.step([p],1050).length,0);assert.equal(e.phase,'windup');
  assert.equal(a.hazards[0].damage,0);
  assert.equal(a.step([p],1700).length,0);
  const start=e.x;
  a.step([p],1750);assert.equal(e.phase,'active');assert.ok(e.x<start);
  const events=[];
  for(let t=1800;t<=2150;t+=50)events.push(...a.step([p],t));
  assert.ok(events.some(d=>d.amount===13),'actual body impact deals bash damage');
});

test('mender continuously heals up to 3 allies without cooldown',()=>{
  const a=quiet(),p=player();
  const m=a.spawn(p,'mender',1000,{x:200,y:0});m.nextAttack=0;
  const allies=[1,2,3,4].map(i=>{const al=a.spawn(p,'lancer',1000,{x:220+i*20,y:0});al.hp=10;return al;});
  a.step([p],1050);
  assert.equal(m.linkIds.length,3);
  assert.ok(allies.slice(0,3).every(al=>al.hp>10));
});

test('broodmother lays 2-3 eggs at once and seeder traps bypass i-frames',()=>{
  const a=quiet(),p=player();
  const b=a.spawn(p,'brood',1000,{x:200,y:0});b.nextAttack=0;
  a.step([p],1050);a.step([p],1700);
  const eggs=a.enemies.filter(e=>e.type==='egg');
  assert.ok(eggs.length>=2&&eggs.length<=3);
  a.addHazard(b,{kind:'circle',x:p.x,y:p.y,r:40,armAt:1700,until:3000,damage:14,once:true,trap:true,noIframes:true});
  a.addHazard(b,{kind:'circle',x:p.x,y:p.y,r:40,armAt:1700,until:3000,damage:14,once:true,trap:true,noIframes:true});
  const hits=a.step([p],1750).filter(d=>d.amount===14);
  assert.equal(hits.length,2,'two traps trigger without i-frames blocking the second');
});

test('leech is invulnerable while lunging and hits even if player moves away; sickler hits twice on return',()=>{
  const a=quiet(),p=player();
  const l=a.spawn(p,'leech',1000,{x:30,y:0});
  l.phase='lunge';l.phaseUntil=1300;l.aimX=-1;l.aimY=0;l.invulnUntil=1300;l.passThrough=true;
  a.damageEnemy(l,50,'human',{},1020);
  assert.equal(l.hp,l.hpmax,'leech is invulnerable during lunge');
  const dmg=a.step([p],1030);
  assert.ok(dmg.some(d=>d.source==='leech:contact'));
  assert.ok(a.playerCorrections.length>0,'player is knocked back');

  const s=a.spawn(p,'sickler',2000,{x:200,y:0});
  const shot=a.addShot(s,{kind:'sickle',x:0,y:0,vx:-200,vy:0,r:11,damage:13,until:5000,pierce:true});
  assert.equal(a.step([p],2050).filter(d=>d.source==='sickler').length,1);
  shot.returning=true;shot.hitIds=[];shot.x=0;shot.y=0;
  assert.equal(a.step([p],3000).filter(d=>d.source==='sickler').length,1,'returning boomerang deals second hit within SOURCE_IFRAMES');
});

test('balloon pops balloons when porter is hit and regrows up to 5; snail slows 50% with telegraph',()=>{
  const a=quiet(),p=player();
  const b=a.spawn(p,'balloon',1000,{x:200,y:0});
  const parts=a.enemies.filter(o=>o.parentId===b.id);
  assert.equal(parts.length,2);
  a.damageEnemy(parts[0],10,'human',{},1020);
  assert.equal(parts[0].hp,parts[0].hpmax,'balloonPart is invulnerable to direct hits');
  a.damageEnemy(b,10,'human',{},1050);
  assert.equal(b.hp,b.hpmax,'porter hp stays intact while balloons absorb hit');
  assert.equal(a.enemies.filter(o=>o.hp>0&&o.parentId===b.id).length,1,'one balloon popped');
  for(let t=1100;t<=14000;t+=3000)a.step([p],t);
  assert.equal(a.enemies.filter(o=>o.hp>0&&o.parentId===b.id).length,5,'regrows up to 5 balloons');

  const s=a.spawn(p,'snail',14000,{x:200,y:0});s.nextAttack=0;s.nextSpecial=Infinity;
  a.step([p],14050);
  const trail=a.hazards.find(h=>h.sourceId===s.id&&h.effect==='slow');
  assert.equal(trail.force,0.5);
  s.nextSpecial=0;a.step([p],14100);
  assert.equal(s.phase,'windup');
  assert.ok(a.hazards.some(h=>h.sourceId===s.id&&h.telegraph));
});

test('masker spawns 2 invulnerable decoys sharing HP and all 3 fire shots',()=>{
  const a=quiet(),p=player();
  const m=a.spawn(p,'masker',1000,{x:240,y:0});
  a.step([p],1050);
  const decoys=a.enemies.filter(o=>o.parentId===m.id&&o.type==='decoy');
  assert.equal(decoys.length,2);
  a.damageEnemy(decoys[0],50,'human',{},1100);
  assert.equal(decoys[0].hp,m.hp,'decoy is invulnerable and shares masker hp');
  m.nextAttack=0;decoys.forEach(d=>d.nextAttack=0);
  a.step([p],1200);a.step([p],1700);
  assert.ok(a.projectiles.length>=2,'masker and decoys fire straight projectiles');
});

test('warden warns before planting up to 5 permanent stakes; gatekeeper closer twin deflects spin',()=>{
  const a=quiet(),p=player();
  const w=a.spawn(p,'warden',1000,{x:300,y:0});w.regrowAt=0;
  a.step([p],1050);
  assert.ok(a.hazards.some(h=>h.sourceId===w.id&&h.damage>0),'warning slam before stake');
  a.step([p],1800);
  assert.equal(a.enemies.filter(o=>o.parentId===w.id&&o.type==='stake').length,1);

  const g1=a.spawn(p,'gatekeeper',2000,{x:100,y:0});
  const g2=a.enemies.find(o=>o.id===g1.pairId);
  g2.x=300;g2.y=0;g1.roleCheckAt=0;g2.roleCheckAt=0;
  a.step([p],2050);
  assert.equal(g1.role,'guard','closer twin guards');
  assert.equal(g2.role,'attack','farther twin attacks');
  const g1StartHp=g1.hp;
  g1.x=0;g1.y=-110;
  const r=a.attack(p,2100);
  assert.equal(g1.hp,g1StartHp,'blue shield blocks all damage');
  assert.ok(r.hits.some(h=>h.deflectSpin),'blue shield reverses sword spin');
});

test('duelist cycles through sword techniques without record phase',()=>{
  const a=quiet(),p=player();
  const d=a.spawn(p,'duelist',1000,{x:200,y:0});d.nextAttack=0;
  a.step([p],1050);
  assert.equal(d.phase,'windup');assert.equal(d.armor,1);
  assert.ok(a.hazards.some(h=>h.sourceId===d.id&&h.sweep),'tech 0: crescent sweep');
  assert.ok(a.state(1050).hazards.some(h=>h.sweep&&h.redSabre),'clients get redSabre so the sword swing is drawn');
  d.phase='hunt';d.nextAttack=0;a.hazards=[];
  a.step([p],1100);
  assert.ok(a.hazards.some(h=>h.sourceId===d.id&&h.arrow),'tech 1: iai dash');
  a.step([p],1700);
  assert.equal(d.phase,'dash');
  d.phase='hunt';d.nextAttack=0;a.hazards=[];
  a.step([p],1750);a.step([p],2350);
  assert.equal(a.state(2350).projectiles.filter(s=>s.kind==='sabreWave'&&s.red).length,3,'tech 2: clients receive all three red blade waves');
});

test('alchemist fires 6-potion bursts; swordsaint uses dual blade when enraged; rootcrown rework patterns, expose, seeds, and phase 2',()=>{
  const a=quiet(),p=player();
  const al=a.spawn(p,'alchemist',1000,{x:250,y:0});al.nextSpecial=0;al.nextAttack=Infinity;
  for(let t=1050;t<=1900;t+=120)a.step([p],t);
  assert.equal(a.projectiles.length,6,'alchemist fires 6-potion burst');

  const ss=a.spawn(p,'swordsaint',2000,{x:200,y:0});
  ss.hp=Math.round(ss.hpmax*.4);
  a.step([p],2050);
  assert.equal(ss.sword.dual,true,'enraged swordsaint wields dual blades');
  assert.ok(Math.abs(ss.angularVelocity)>=2.4,'faster blade rotation');

  const rc=a.spawn(p,'rootcrown',3000,{x:300,y:0},15);rc.nextAttack=0;rc.nextSpecial=Infinity;
  a.step([p],3050);
  const knots=a.enemies.filter(o=>o.parentId===rc.id&&o.type==='knot'&&o.hp>0);
  assert.equal(knots.length,3,'spawns 3 knots');
  assert.ok(Math.abs(Math.hypot(knots[0].x-rc.x,knots[0].y-rc.y)-260)<2,'knots at radius 260');
  assert.equal(rc.armor,1,'knots no longer cut damage');
  assert.equal(a.hazards.filter(h=>h.sourceId===rc.id&&h.kind==='line'&&h.art==='rootWave').length,3,'pattern 0: 3-way 30-deg line wave');

  rc.nextAttack=3100;a.hazards=[];
  a.step([p],3100);
  assert.equal(a.hazards.filter(h=>h.sourceId===rc.id&&h.art==='rootBog').length,1,'pattern 1: rot swamp');
  a.step([p],3800);
  const seeds=a.projectiles.filter(s=>s.sourceId===rc.id&&s.kind==='seed');
  assert.equal(seeds.length,3,'pattern 1: 3 swattable thorn seeds');
  assert.ok(seeds.every(s=>s.swattable),'seeds are swattable');
  a.clearShot(seeds[0],p._id,3810);
  a.step([p],3810);
  assert.equal(a.projectiles.filter(s=>s.sourceId===rc.id&&s.kind==='seed').length,2,'swatting seed removes it before landing');

  const k0=knots[0];
  k0.nextAttack=0;a.step([p],3850);
  assert.ok(a.hazards.some(h=>h.sourceId===k0.id&&h.rootTether&&h.length===480),'knot fires 480px root tether');

  // Armor scaling & expose/regrow
  a.damageEnemy(knots[0],9999,p._id,{},3860);
  a.step([p],3870);
  assert.equal(rc.armor,1,'knots no longer cut damage');
  a.damageEnemy(knots[1],9999,p._id,{},3880);
  a.step([p],3890);
  assert.equal(rc.armor,1,'knots no longer cut damage');
  rc.hp=Math.round(rc.hpmax*.4);
  a.damageEnemy(knots[2],9999,p._id,{},3900);
  assert.ok(a.enemies.filter(o=>o.parentId===rc.id&&o.type==='mite'&&o.hp>0).length===2,'phase 2 knot kill spawns 2 mites');
  assert.ok(a.hazards.some(h=>h.sourceId===rc.id&&h.art==='sporeBurst'&&h.r===110),'phase 2 knot kill spawns spore burst');
  a.step([p],3910);
  assert.equal(rc.armor,1.6,'0 knots exposes core to 1.6');
  assert.ok(rc.exposedUntil>3910,'exposed for 5s');
  a.step([p],12920);
  assert.equal(a.enemies.filter(o=>o.parentId===rc.id&&o.type==='knot'&&o.hp>0).length,3,'knots regrow after 9s');

  // Phase 2 targeted root path 2 lines
  rc.nextAttack=13000;a.hazards=[];
  rc.pattern=1;
  a.step([p],13000);
  assert.equal(a.hazards.filter(h=>h.sourceId===rc.id&&h.art==='rootBurst').length,6,'first root path line');
  a.step([p],14100);
  assert.equal(a.hazards.filter(h=>h.sourceId===rc.id&&h.art==='rootBurst'&&h.armAt>=14750).length,6,'phase 2 second root path line after first arm + 450ms');

  // Death cleanup
  a.damageEnemy(rc,999999,p._id,{},14200);
  assert.equal(a.enemies.filter(o=>(o.parentId===rc.id||o.summonerId===rc.id)&&o.hp>0).length,0,'all knots/summons cleared on boss death');
  assert.equal(a.hazards.filter(h=>h.sourceId===rc.id||h.parentBossId===rc.id).length,0,'all boss hazards cleared on death');
});

test('forge exposes heat and stormray fires seven swattable feathers with a timed turn',()=>{
  const a=quiet(),p=player();
  const f=a.spawn(p,'forge',1000,{x:200,y:0});f.nextAttack=0;
  a.step([p],1050);
  assert.equal(a.snapshot(1050).find(e=>e.id===f.id).heat,1,'heat exposed in snapshot');
  const hazards=a.state(1050).hazards;
  assert.ok(hazards.some(h=>h.art==='forgeSlam'&&h.r===90&&h.armIn===650));
  assert.ok(hazards.some(h=>h.art==='forgeFlame'&&h.width===30&&h.armIn===770));

  const sr=a.spawn(p,'stormray',2000,{x:250,y:0});
  sr.pattern=1;sr.nextAttack=0;
  a.step([p],2050);a.step([p],2700);
  const feathers=a.projectiles.filter(s=>s.kind==='feather');
  assert.equal(feathers.length,7,'feathers are fired in seven directions');
  assert.equal(feathers[0].until,5300,'feathers expire after 2.6 seconds');
  assert.ok(feathers.every(s=>s.swattable&&s.homingAt===2900&&s.homingUntil===4100));
  feathers[0].x=0;feathers[0].y=-110;
  const r=a.attack(p,2750);
  assert.ok(r.hits.some(h=>h.deflect),'homing feathers can be swatted by sword');
});

test('destroying the resonance bell cancels its three rings and exposes the maestro',()=>{
  const a=quiet(),p=player();
  const maestro=a.spawn(p,'maestro',1000,{x:250,y:0});
  Object.assign(maestro,{phase:'hunt',pattern:2,nextAttack:0});
  a.step([p],1050);
  const rings=a.state(1050).hazards.filter(h=>h.art==='resonanceRipple');
  assert.deepEqual(rings.map(h=>h.armIn),[600,1700,2800]);
  assert.ok(rings.every(h=>h.kind==='ring'&&h.from===50&&h.to===520&&h.gapCount===2&&Math.abs(h.gapSize-80*Math.PI/180)<.01));
  a.damageEnemy(a.byId(maestro.bellId),999,p._id,{},1100);
  assert.equal(maestro.phase,'stunned');
  assert.equal(maestro.vulnerableUntil,4100);
  assert.ok(!a.hazards.some(h=>h.art==='resonanceRipple'));
});

test('twin gatekeepers are a boss encounter and award the PvP boss buff only after both die',()=>{
  const {BOSSES,ELITES}=require('./bestiary');
  assert.ok(BOSSES.includes('gatekeeper'));assert.ok(!ELITES.includes('gatekeeper'));
  assert.deepEqual(encounterFor(20),{tier:'boss',type:'gatekeeper'});
  const a=quiet(),p=player();a.mode='pvp';
  const first=a.spawn(p,'gatekeeper',1000,{x:200,y:0}),second=a.byId(first.pairId);
  assert.equal(first.tier,'boss');assert.equal(second.tier,'boss');
  assert.equal(first.hpmax+second.hpmax,TYPES.gatekeeper.hp*2);
  first.role=second.role='attack';
  a.damageEnemy(first,10000,p._id,{},1100);
  assert.equal(first.phase,'core');
  assert.deepEqual(a.bossKills,[]);
  assert.equal(a.reward(p._id).xp,0);
  a.damageEnemy(first,10000,p._id,{},1650);
  a.step([p],1700);assert.equal(second.enraged,true);
  a.damageEnemy(second,10000,p._id,{},1750);
  assert.deepEqual(a.bossKills,[p._id]);
  assert.equal(a.reward(p._id).xp,TYPES.gatekeeper.xp);
  assert.equal(a.nextPvpBossAt,1750+TUNING.PVP_BOSS_EVERY_MS);
});

test('a same-type pack reaching range together winds up at staggered times',()=>{
  let seq=0;const rolls=[.05,.5,.95];
  const a=new EnemyArena(()=>rolls[(seq++)%3]);a.nextSpawn=Infinity;a.startedAt=0;a.lastTime=1000;a.encounters=new Set([3,5,8,10,13,15]);
  const p=player(),pack=[0,1,2].map(i=>{const e=a.spawn(p,'lancer',1000,{x:200,y:-60+i*60});e.nextAttack=0;return e;});
  const started={};
  for (let t=1020;t<1800;t+=20) {a.step([p],t);for (const e of pack) if (e.phase==='dash'&&started[e.id]==null) started[e.id]=t;}
  const times=Object.values(started).sort((x,y)=>x-y);
  assert.equal(times.length,3);
  assert.ok(times[2]-times[0]>=300,`windups spread out: ${times}`);
});
test('far chasers curve in from their own side instead of a straight line',()=>{
  const a=quiet(),p=player(),dirs=new Set();
  for (let i=0;i<4;i++) {
    const e=a.spawn(p,'shellback',1000,{x:600,y:0});e.x=600;e.y=0;
    a.step([p],1020+i);dirs.add(Math.sign(Math.round(e.vy)));
  }
  assert.ok(dirs.has(1)&&dirs.has(-1),'packs fan out to both sides');
});
test('PvE enemy spawns and boss parts use the strength curve for their threat',()=>{
  const a=quiet(),p=player();
  const firstBoss=threatScale(5,'pve'),later=threatScale(10,'pve');
  assert.equal(firstBoss.eliteHp,1.4);
  assert.equal(firstBoss.elitePower,1.64);
  assert.deepEqual(spawnPlan(15,1,'pve'),spawnPlan(1,1,'pve'));
  assert.ok(later.hp>firstBoss.hp&&later.eliteHp>firstBoss.eliteHp&&later.elitePower>firstBoss.elitePower);
  const forge=a.spawn(p,'forge',1000,{x:300,y:0},10);
  const turret=a.spawnPart(forge,'forgeTurret',{x:300,y:100},1000);
  const stalker=a.spawn(p,'stalker',1000,{x:300,y:0},10);
  assert.equal(forge.hpmax,Math.round(TYPES.forge.hp*later.eliteHp));
  assert.equal(turret.hpmax,Math.round(TYPES.forgeTurret.hp*later.eliteHp));
  assert.equal(stalker.hpmax,Math.round(TYPES.stalker.hp*later.hp));
  assert.ok(Math.abs(stalker.power-forge.power)<1e-9);
});
test('swordsaint telegraphs one pass-through dash that damages and knocks back on contact',()=>{
  for(const dodge of [false,true]){
    const a=quiet(),p=player();
    const e=a.spawn(p,'swordsaint',1000,{x:900,y:0},5);
    a.step([p],1050);
    assert.equal(e.phase,'slow','distance does not trigger a separate dash');
    Object.assign(e,{pattern:3,phaseUntil:1070});
    a.step([p],1070);
    assert.equal(e.phase,'dashWindup');
    const warning=a.hazards.find(h=>h.sourceId===e.id&&h.arrow&&h.telegraph);
    assert.ok(warning.length>e.x+200,'the warning extends past the player');
    const initialAngle=warning.angle,initialLength=warning.length;
    p.x=-100;p.y=100;
    a.step([p],1320);
    assert.notEqual(warning.angle,initialAngle,'the warning tracks during the first 70%');
    assert.ok(warning.length>initialLength,'the warning also tracks target distance');
    const lockedAngle=warning.angle,lockedLength=warning.length;
    if(dodge)p.y=360;
    a.step([p],1360);
    assert.equal(warning.angle,lockedAngle,'the warning stops tracking during the final 30%');
    assert.equal(warning.length,lockedLength);
    const hits=[],knocks=[];
    for(let t=1400;t<=2410;t+=40){
      hits.push(...a.step([p],t).filter(d=>d.source==='swordsaint:dash'));
      knocks.push(...a.playerCorrections.filter(c=>c.src===`${e.id}:dash`));
      if(e.phase==='recover')break;
    }
    assert.equal(e.phase,'recover');
    assert.ok(Math.hypot(e.x-warning.x-Math.cos(lockedAngle)*lockedLength,e.y-warning.y-Math.sin(lockedAngle)*lockedLength)<1,
      'the boss follows the locked warning to its endpoint');
    assert.equal(hits.length,dodge?0:1);
    assert.equal(knocks.length,dodge?0:1);
    if(!dodge){
      assert.ok(hits[0].amount>0);
      assert.ok(knocks[0].dvx<0,'knockback follows the dash direction');
    }
  }
});
test('swordsaint spins to the locked aim before each blade launches a five-way fan',()=>{
  for(const [dual,dir] of [[false,1],[true,-1]]){
    const a=quiet(),p=player(),e=a.spawn(p,'swordsaint',1000,{x:220,y:0});
    if(dual)e.hp=e.hpmax*.5;
    Object.assign(e,{phase:'slow',phaseUntil:1050,pattern:1,angle:.2,blade:{r:70,dir}});
    a.step([p],1050);
    const aim=e.facing,fanCount=dual?2:1;
    assert.equal(e.phase,'waveWindup');
    assert.equal(e.sword.dual,dual);
    assert.equal(a.hazards.length,fanCount*5);

    p.y=120;
    a.step([p],1350);
    assert.ok(dir*(e.angle-.2)>2,'the blade advances quickly in its original spin direction');
    a.step([p],1650);
    const radius=e.r+e.sword.sw_r;
    a.step([p],1700);
    assert.ok(Math.abs(Math.sin(e.angle+aim+Math.PI/2))<1e-9);
    assert.ok(Math.cos(e.angle+aim+Math.PI/2)>.999);
    assert.equal(e.sword,null);
    const shots=a.projectiles.filter(s=>s.kind==='sabreWave');
    assert.equal(shots.length,fanCount*5);
    for(const [i,shot] of shots.entries()){
      const heading=aim+(i>=5?Math.PI:0),angle=heading+((i%5)-2)*Math.PI/10;
      assert.ok(Math.hypot(shot.vx-Math.cos(angle)*460,shot.vy-Math.sin(angle)*460)<1e-6);
      assert.ok(Math.hypot(shot.x-shot.vx*.05-e.x-Math.cos(heading)*radius,shot.y-shot.vy*.05-e.y-Math.sin(heading)*radius)<1e-6);
    }
    const returning=shots.filter(s=>s.recallBlade);
    assert.equal(returning.length,fanCount);
    if(dual){
      Object.assign(returning[0],{x:e.x-60,y:e.y});
      Object.assign(returning[1],{x:e.x+300,y:e.y});
      a.step([p],2300);a.step([p],2350);
      assert.equal(e.sword,null);
      assert.equal(a.projectiles.filter(s=>s.recallBlade).length,1);
      Object.assign(returning[1],{x:e.x+60,y:e.y});
      a.step([p],2400);a.step([p],2450);
      assert.equal(e.sword.dual,true);
    }
  }
});
test('a PvE boss start flags field orbs for vacuum and delays the boss briefly',()=>{
  const a=new EnemyArena(()=>.4),p=player();
  a.reactSpread=0;a.step([p],0);a.nextSpawn=Infinity;
  const orb=a.dropOrb(900,900,20);
  a.step([p],200001);
  assert.ok(!a.enemies.some(e=>e.type==='swordsaint'),'boss waits for the vacuum');
  assert.equal(orb.vac,true);assert.equal(a.state(200001).orbs[0].vac,true);
  a.step([p],200600);assert.ok(!a.bossRing);
  a.step([p],201100);
  assert.ok(a.enemies.some(e=>e.type==='swordsaint')&&a.bossRing,'boss arrives after the delay');
});
test('a PvE boss closes the field into a ring that holds enemies until the boss dies',()=>{
  const a=new EnemyArena(()=>.4),p=player();
  a.reactSpread=0;a.step([p],0);a.nextSpawn=Infinity;
  a.step([p],200001);a.step([p],201100);
  const boss=a.enemies.find(e=>e.type==='swordsaint');
  assert.ok(boss&&a.bossRing,'ring opens with the boss');
  const ring=a.state(200001).bossRing;assert.ok(ring.r>1000&&ring.to===TUNING.BOSS_RING_R);
  const far=a.spawn(p,'stalker',200001,{x:a.bossRing.x+1500,y:a.bossRing.y});far.x=a.bossRing.x+1500;far.y=a.bossRing.y;
  a.step([p],205000);
  assert.ok(Math.hypot(far.x-a.bossRing.x,far.y-a.bossRing.y)<=560,'held inside');
  assert.equal(a.state(205000).bossRing.r,560);
  boss.hp=0;a.step([p],205100);
  assert.equal(a.bossRing,null);assert.equal(a.state(205100).bossRing,undefined);
});
test('swordsaint slam wave reaches the boss arena edge from an offset boss position',()=>{
  const a=quiet(),p=player(),e=a.spawn(p,'swordsaint',1000,{x:300,y:0});
  a.bossRing={x:0,y:0,r:560};e.phase='slow';e.phaseUntil=900;e.pattern=2;
  a.step([p],1050);
  const wave=a.hazards.find(h=>h.sourceId===e.id&&h.kind==='ring');
  assert.equal(wave.to,860,'560px arena radius plus boss offset');
  assert.deepEqual(a.state(1050).hazards.filter(h=>h.style==='saintSlam').map(h=>h.kind),['cone','ring']);
});
test('swordsaint slam hits a fan around each blade: one fan with one sword, two once enraged',()=>{
  const {hazardTouches,ringRadius}=require('../../../frontend/src/hazardGeometry');
  for (const enraged of [false,true]) {
    const a=quiet(),p=player({x:-200,y:-120}),e=a.spawn(p,'swordsaint',1000,{x:0,y:0});
    if (enraged) e.hp=e.hpmax*.4;
    e.phase='slow';e.phaseUntil=900;e.pattern=2;e.angle=0.7;
    a.step([p],1050);
    const dir=-e.angle-Math.PI/2;
    const cones=a.hazards.filter(h=>h.sourceId===e.id&&h.kind==='cone');
    assert.equal(cones.length,enraged?2:1);
    assert.ok(Math.abs(Math.cos(cones[0].angle-dir)-1)<1e-9,'fan centred on the blade');
    const at=(a2,d)=>[Math.cos(a2)*d,Math.sin(a2)*d];
    const hit=(a2,d)=>cones.some(h=>hazardTouches(h,...at(a2,d),10,0));
    assert.ok(hit(dir,150),'in front of the blade');
    assert.equal(hit(dir+Math.PI,150),enraged,'behind: only the second blade covers it');
    assert.ok(!hit(dir+Math.PI/2,150),'side is safe');
    const wave=a.hazards.find(h=>h.sourceId===e.id&&h.kind==='ring'),r=ringRadius(wave,250,500);
    assert.ok(hazardTouches(wave,...at(dir,r),10,r)&&!hazardTouches(wave,...at(dir+Math.PI/2,r),10,r),'wave follows the fans');
    // Blades hold still during the windup so the telegraph stays true.
    const angle=e.angle;a.step([p],1300);assert.equal(e.angle,angle);
    assert.ok(e.sword.sw_h>(enraged?185:155),'longer blade');
  }
});
test('wheel hit slows the player',()=>{
  const a=quiet(),p=player();
  const roller=a.spawn(p,'roller',1000,{x:-600,y:0});
  a.addShot(roller,{kind:'wheel',x:0,y:0,vx:0,vy:0,r:18,damage:15,until:9e9,pierce:true,unblockable:true});
  a.step([p],4000);assert.ok(p.slowUntil>4000&&p.slowFactor<1,'wheel slows');
});
test('exhaust stops dashes in progress and prevents new ones',()=>{
  const a=quiet(),p=player();
  const h=a.spawn(p,'hound',1000,{x:200,y:0});h.phase='lunge';h.phaseUntil=2000;h.aimX=1;h.aimY=0;h.exhaustUntil=5000;
  a.step([p],1050);assert.equal(h.phase,'recover');assert.equal(h.vx,0);
  const c=a.spawn(p,'charger',1000,{x:300,y:0});c.phase='windup';c.phaseUntil=1000;c.aimX=-1;c.aimY=0;c.exhaustUntil=5000;
  a.step([p],1100);assert.notEqual(c.phase,'charge');
});
test('big variants are marked, stronger and pay more xp', ()=>{
  const a=quiet(),p=player();
  const e=a.spawn(p,'charger',1000,{x:300,y:0}),hp=e.hpmax,xp=e.xp,r=e.r;
  a.makeBig(e,1);
  assert.equal(e.big,1);assert.equal(e.hpmax,Math.round(hp*2.5));assert.ok(e.r>r*1.3);assert.equal(e.xp,Math.round(xp*2.5));
  assert.equal(a.snapshot(1000).find(o=>o.id===e.id).big,1);
  const boss=a.spawn(p,'swordsaint',1000,{x:-300,y:0});a.makeBig(boss,1);assert.ok(!boss.big);
});

test('forge cycles anvil → sparks → scrap, vents at three heat and cools exposed',()=>{
  const a=quiet(),p=player();
  const f=a.spawn(p,'forge',1000,{x:220,y:0});f.nextAttack=0;
  a.step([p],1050);
  assert.equal(f.heat,1);assert.ok(a.hazards.some(h=>h.art==='forgeSlam'&&h.r===90),'anvil first');
  f.phaseUntil=0;a.step([p],1100);f.nextAttack=0;a.step([p],1150);
  assert.equal(f.heat,2);assert.equal(a.hazards.filter(h=>h.telegraph&&h.width===10).length,7,'spark fan telegraph');
  a.step([p],1600);
  const sparks=a.projectiles.filter(s=>s.kind==='spark');
  assert.equal(sparks.length,7);assert.ok(sparks.every(s=>s.swattable&&s.until<=1600+1600),'sparks are swattable and short-lived');
  f.phaseUntil=0;a.step([p],1650);f.nextAttack=0;a.step([p],1700);
  assert.equal(f.heat,3);a.step([p],2450);
  const slag=a.projectiles.find(s=>s.kind==='slag');
  assert.ok(slag&&slag.batable,'scrap shot fired');
  f.phaseUntil=0;a.step([p],2500);f.nextAttack=0;a.step([p],2550);
  assert.equal(f.phase,'vent');
  assert.ok(a.hazards.some(h=>h.kind==='cone'&&h.art==='flameJet'&&h.armAt===2550+750));
  a.step([p],2550+1600);
  a.step([p],2550+1650);
  assert.equal(f.phase,'cooled');assert.equal(f.heat,0);assert.equal(f.armor,1.6,'cooled forge takes 160%');
});

test('a batted scrap shot heats and staggers the forge; any sword can bat it',()=>{
  const a=quiet(),p=player();
  const f=a.spawn(p,'forge',1000,{x:0,y:-400});
  Object.assign(f,{heat:1,phase:'windup',phaseUntil:99999});
  const s=a.addShot(f,{kind:'slag',x:0,y:-110,vx:0,vy:300,r:22,damage:20,until:5000,finite:true,batable:true,pierce:true,unblockable:true});
  const r=a.attack(p,1100);
  assert.ok(r.hits.some(h=>h.deflect),'sword bats the scrap');
  assert.equal(s.owner,'player');assert.ok(s.vy<0,'flies away from the player');
  s.x=f.x;s.y=f.y+60;const hp=f.hp;
  a.step([p],1150);
  assert.ok(f.hp<hp,'batted scrap damages the forge');
  assert.equal(f.heat,2);assert.ok(f.staggerUntil>1150);
  f.heat=3;require('./bestiary').slagHitsForge(f,1200);assert.equal(f.heat,3,'heat caps at three');
});

test('forge answers distance with mortar and hugging with an eruption, neither adding heat',()=>{
  const a=quiet(),p=player();
  const f=a.spawn(p,'forge',1000,{x:500,y:0});f.nextAttack=0;
  a.step([p],1050);
  assert.equal(f.phase,'mortar');assert.equal(f.heat,0);
  assert.equal(a.hazards.filter(h=>h.r===80&&h.damage>0).length,3,'three mortar shells');
  const b=quiet(),q=player();
  const g=b.spawn(q,'forge',1000,{x:120,y:0});g.nextAttack=99999;
  for (let now=1050;now<=2700;now+=50) b.step([q],now);
  assert.equal(g.phase,'erupt');assert.equal(g.heat,0);
  assert.ok(b.hazards.some(h=>h.effect==='push'&&h.r===g.r+150),'eruption pushes away');
  g.phase='cooled';g.phaseUntil=99999;g.eruptReady=0;g.hugSince=1;
  b.step([q],3000);assert.equal(g.phase,'cooled','no eruption while cooling');
});

test('forge turrets and the swinging vent only appear below half health',()=>{
  const a=quiet(),p=player();
  const f=a.spawn(p,'forge',1000,{x:220,y:0});
  Object.assign(f,{pattern:1,nextAttack:0});a.step([p],1050);
  assert.equal(a.enemies.filter(o=>o.type==='forgeTurret').length,0,'no turrets early');
  f.hp=f.hpmax*.4;Object.assign(f,{phase:'hunt',pattern:1,nextAttack:0});a.step([p],1100);
  assert.equal(a.enemies.filter(o=>o.type==='forgeTurret'&&o.hp>0).length,2,'two turrets late');
  Object.assign(f,{phase:'hunt',heat:3,nextAttack:0});a.step([p],1200);
  const cone=f.ventHazard;assert.ok(cone&&Math.abs(f.ventSweep)>0);
  const start=cone.angle;a.step([p],1200+750+400);
  assert.ok(Math.abs(cone.angle-start)>.1,'late vent swings');
  assert.ok(!('ventHazard' in a.snapshot(2350).find(e=>e.id===f.id)),'vent hazard stays on the server');
});

test('a fleeing player is chased and shelled ahead of their run',()=>{
  const a=quiet(),p=player({x:-600,y:0});
  const f=a.spawn(p,'forge',1000,{x:0,y:0});f.nextAttack=99999;f.mortarReady=1e9;
  const startX=f.x;let now=1000,shells=null;
  for (let i=0;i<10;i++) {now+=50;p.y-=15;a.step([p],now);}
  f.nextAttack=0;f.mortarReady=0;
  for (let i=0;i<40&&!shells;i++) {
    now+=50;p.y-=15;a.step([p],now); // running along -y at 300 px/s
    const hs=a.hazards.filter(h=>h.r===80&&h.damage>0);
    if (hs.length) shells=hs;
  }
  assert.ok(shells&&shells.length===3,'three shells');
  const ys=shells.map(h=>h.y).sort((x,y)=>x-y);
  assert.ok(ys[0]<p.y-150,'a shell lands ahead of the runner');
  for (let i=0;i<60;i++) {now+=50;a.step([p],now);}
  assert.ok(f.x<startX||Math.hypot(f.x,f.y)>0,'forge keeps moving');
  const far=quiet(),q=player({x:-900,y:0}),g=far.spawn(q,'forge',1000,{x:0,y:0});g.nextAttack=99999;g.mortarReady=1e9;
  for (let t=1050;t<=3050;t+=50) far.step([q],t);
  assert.ok(-g.x>80,'forge rolls toward a distant player');
});
test('theme elites: gardener saplings shield it, smith vents at 3 heat, batted slag staggers the scrap gunner',()=>{
  const {slagHitsForge}=require('./bestiary');
  let a=quiet(),p=player();
  const g=a.spawn(p,'gardener',1000,{x:300,y:0});
  a.step([p],1050);a.step([p],1100);
  const saps=a.enemies.filter(o=>o.parentId===g.id&&o.type==='sapling');
  assert.equal(saps.length,2);assert.equal(g.armor,.5);
  for (const s of saps) s.hp=0;
  a.step([p],1150);a.step([p],1200);
  assert.equal(g.armor,1.5);
  a=quiet();p=player();
  const sm=a.spawn(p,'smith',1000,{x:150,y:0});
  let t=1000;
  while (sm.phase!=='cooled'&&t<12000) a.step([p],t+=50);
  assert.equal(sm.phase,'cooled');a.step([p],t+50);assert.equal(sm.armor,1.6);
  a=quiet();p=player();
  const sc=a.spawn(p,'scrapper',1000,{x:300,y:0});
  slagHitsForge(sc,2000);
  assert.equal(sc.staggerUntil,3200);assert.equal(sc.vulnerableUntil,4200);
});
test('theme monsters: pendulum fan, valve knight pressure, knot stump rootlets, gale wind, rail crawler coil and flank chain',()=>{
  const {THEME_TUNING:T,slagHitsForge,onDamage}=require('./bestiary');
  const until=(a,p,done,from=1000,to=12000)=>{let t=from;while (!done()&&t<to) a.step([p],t+=50);return t;};
  // Pendulum: the fan sweeps from the player's side.
  // Spawned facing away, it cannot finish turning before its first swing.
  let a=quiet(),p=player({y:100});
  const pd=a.spawn(p,'pendulum',1000,{x:150,y:0});pd.facing=0;
  until(a,p,()=>a.hazards.some(h=>h.sourceId===pd.id&&h.sweep));
  const fan=a.hazards.find(h=>h.sourceId===pd.id&&h.sweep);
  assert.equal(fan.spread,T.pendulum.spread);assert.equal(fan.length,T.pendulum.length);
  const side=Math.sin(Math.atan2(p.y-fan.y,p.x-fan.x)-fan.angle);
  assert.ok(Math.abs(side)>.1);assert.equal(!!fan.sweepReverse,side>0);
  // Valve knight: frontal hits are blocked and fill the gauge; full pressure vents, then it opens up.
  a=quiet();p=player();
  const vk=a.spawn(p,'valveKnight',1000,{x:400,y:0});vk.facing=Math.PI;vk.guarding=true;
  for (let i=0;i<T.valveKnight.maxPressure;i++) assert.equal(onDamage(a,vk,10,{nx:1,ny:0},1000+i*T.valveKnight.blockCdMs),0);
  assert.equal(vk.heat,T.valveKnight.maxPressure);
  assert.equal(onDamage(a,vk,10,{nx:-1,ny:0},2000),10,'the back is open');
  const ventAt=until(a,p,()=>vk.phase==='cooled');
  assert.equal(vk.phase,'cooled');a.step([p],ventAt+50);
  assert.equal(vk.armor,T.valveKnight.cooledTaken);assert.equal(vk.heat,0);
  // Scrap bombardier: its own batted slag staggers it.
  const sc=a.spawn(p,'scrapCaptain',1000,{x:300,y:0});
  slagHitsForge(sc,2000);assert.equal(sc.staggerUntil,2000+T.scrapCaptain.batStaggerMs);
  // Knot stump: each rootlet guards it; with both cut it is exposed.
  a=quiet();p=player();
  const ks=a.spawn(p,'knotstump',1000,{x:300,y:0});
  a.step([p],1050);a.step([p],1100);
  const knots=a.enemies.filter(o=>o.parentId===ks.id&&o.type==='rootlet');
  assert.equal(knots.length,T.knotstump.knots);assert.equal(ks.armor,1-T.knotstump.knotGuard*knots.length);
  for (const k of knots) k.hp=0;
  a.step([p],1150);a.step([p],1200);
  assert.equal(ks.armor,T.knotstump.exposedTaken);
  // Gale wing: a damage-free wind lane, then two cuttable homing feathers.
  a=quiet();p=player();
  const gw=a.spawn(p,'galewing',1000,{x:300,y:0});
  until(a,p,()=>a.projectiles.some(s=>s.sourceId===gw.id));
  const wind=a.hazards.find(h=>h.sourceId===gw.id&&h.effect==='wind');
  assert.ok(wind&&wind.damage===0&&wind.force===T.galewing.windForce);
  const feathers=a.projectiles.filter(s=>s.sourceId===gw.id);
  assert.equal(feathers.length,2);assert.ok(feathers.every(s=>s.swattable&&s.homing===T.galewing.featherHoming));
  // Rail crawler: a finished run coils into a weak spot; the next attack bursts along one flank.
  a=quiet();p=player();
  const rc=a.spawn(p,'railCrawler',1000,{x:200,y:0});
  const coilAt=until(a,p,()=>rc.phase==='coil');
  assert.equal(rc.phase,'coil');a.step([p],coilAt+50);assert.equal(rc.armor,T.railCrawler.coilTaken);
  p.y=80;until(a,p,()=>rc.chain,coilAt+50);
  const chain=a.hazards.filter(h=>h.sourceId===rc.id&&h.kind==='circle');
  assert.equal(chain.length,4);
});
