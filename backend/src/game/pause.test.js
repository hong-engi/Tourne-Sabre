const {test}=require('node:test');
const assert=require('node:assert/strict');
const {EnemyArena}=require('./enemies');
const {TIME_FIELDS}=require('./bestiary');

test('a fully paused arena freezes contacts and preserves combat timers',()=>{
  const arena=new EnemyArena(()=>0);
  const player={_id:'p',x:0,y:0,r:25,hp:100,lv:1,sw_angle:0,sw_r:65,sw_w:40,sw_h:100,
    augments:[],loadout:['reverse','giant','accel','thrust']};
  const pausedAt=1100;
  arena.step([player],1000);
  arena.step([player],pausedAt);
  const enemy=arena.enemies[0];
  assert.ok(enemy);
  Object.assign(enemy,{burnUntil:pausedAt+1100,burnTick:pausedAt+600,
    bleedUntil:pausedAt+1300,bleedTick:pausedAt+650,stunUntil:pausedAt+500,skSlowUntil:pausedAt+700});

  const zone={id:'z',owner:'p',born:pausedAt-100,armAt:pausedAt+250,nextAt:pausedAt+250,until:pausedAt+1500};
  const renderZone={id:'rz',born:pausedAt-100,until:pausedAt+900};
  const hazard={id:'h',kind:'line',x:0,y:0,born:pausedAt,armAt:pausedAt+400,until:pausedAt+1200};
  const shot={id:'s',x:500,y:500,vx:0,vy:0,r:6,returnAt:pausedAt+600,until:pausedAt+800};
  arena.zones.push(zone);
  arena.renderZones.push(renderZone);
  arena.hazards.push(hazard);
  arena.projectiles.push(shot);

  const zoneTimeLeft=zone.until-pausedAt;
  const timers=[
    ['enemy','enemies',enemy,['burnUntil','burnTick','bleedUntil','bleedTick','stunUntil','skSlowUntil']],
    ['skill zone','zones',zone,['born','armAt','nextAt','until']],
    ['render zone','renderZones',renderZone,['born','until']],
    ['hazard','hazards',hazard,['born','armAt','until']],
    ['shot','projectiles',shot,['returnAt','until']],
  ];
  const remaining=now=>timers.map(([, , item, fields])=>fields.map(field=>item[field]-now));
  const before=remaining(pausedAt);
  player.choosingAugment=true;
  Object.assign(enemy,{x:player.x,y:player.y,spawnReadyAt:0});
  const pausedPosition={x:enemy.x,y:enemy.y};
  const resumedAt=pausedAt+4000;
  for (let now=pausedAt+100;now<=resumedAt;now+=100) {
    assert.deepEqual(arena.step([player],now),[]);
    assert.deepEqual(arena.playerCorrections,[]);
  }
  assert.deepEqual({x:enemy.x,y:enemy.y},pausedPosition);

  for (const [name,list,item] of timers) assert.ok(arena[list].includes(item),name+' remains during pause');
  assert.deepEqual(remaining(resumedAt),before);

  player.choosingAugment=false;
  const afterResume=resumedAt+100;
  arena.step([player],afterResume);
  assert.ok(arena.zones.includes(zone));
  assert.equal(zone.until-afterResume,zoneTimeLeft-(afterResume-resumedAt));
});

test('pause preserves enemy pattern timers, TIME_FIELDS, boss ring and tamed variant timers',()=>{
  const arena=new EnemyArena(()=>0);
  const player={_id:'p',x:0,y:0,r:25,hp:100,lv:1,sw_angle:0,sw_r:65,sw_w:40,sw_h:100,
    augments:[],loadout:['reverse','giant','accel','thrust']};
  const pausedAt=1100;
  arena.step([player],1000);
  arena.step([player],pausedAt);
  const enemy=arena.enemies[0];
  assert.ok(enemy);

  const enemyFields=[...new Set(['nextShot','nextHop',...TIME_FIELDS,'tamedBurnUntil','tamedBurnAt'])];
  for (let i=0;i<enemyFields.length;i++) enemy[enemyFields[i]]=pausedAt+500+i*10;

  const ringObstacle={regenAt:pausedAt+900,brokenAt:pausedAt-200};
  arena.bossRing={bossId:enemy.id,born:pausedAt-300,obstacles:[ringObstacle]};

  const tamedFields=['until','nextAttackAt','variantNextAt','hiddenUntil','riftAt','riftDoneAt','blockFlashUntil'];
  const tamed={id:'t1',vx:10,vy:10,hitAt:new Map([['e1',pausedAt+600]])};
  for (let i=0;i<tamedFields.length;i++) tamed[tamedFields[i]]=pausedAt+1000+i*25;
  const tamedQueueItem={at:pausedAt+400,until:pausedAt+1200};
  const tamedZone={id:'tz',skill:'anomalyTamer',born:pausedAt-150,armAt:pausedAt+300,until:pausedAt+1400};
  arena.tamedVariants.push(tamed);
  arena.tamedDamageQueue.push(tamedQueueItem);
  arena.renderZones.push(tamedZone);

  const snapshotRemaining=now=>({
    enemy:enemyFields.map(f=>enemy[f]-now),
    ring:[arena.bossRing.born-now,ringObstacle.regenAt-now,ringObstacle.brokenAt-now],
    tamed:[...tamedFields.map(f=>tamed[f]-now),tamed.hitAt.get('e1')-now],
    queue:[tamedQueueItem.at-now,tamedQueueItem.until-now],
    zone:[tamedZone.born-now,tamedZone.armAt-now,tamedZone.until-now],
  });
  const before=snapshotRemaining(pausedAt);

  player.choosingAugment=true;
  const resumedAt=pausedAt+3000;
  for (let now=pausedAt+100;now<=resumedAt;now+=100) arena.step([player],now);

  assert.deepEqual(snapshotRemaining(resumedAt),before);
  assert.equal(tamed.vx,0);
  assert.equal(tamed.vy,0);

  player.choosingAugment=false;
  const afterResume=resumedAt+100;
  arena.step([player],afterResume);
  assert.equal(ringObstacle.regenAt-afterResume,before.ring[1]-(afterResume-resumedAt));
});
