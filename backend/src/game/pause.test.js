const {test}=require('node:test');
const assert=require('node:assert/strict');
const {EnemyArena}=require('./enemies');

test('a fully paused arena preserves enemy status, skill zone, hazard and shot timers',()=>{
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
  const resumedAt=pausedAt+4000;
  for (let now=pausedAt+100;now<=resumedAt;now+=100) arena.step([player],now);

  for (const [name,list,item] of timers) assert.ok(arena[list].includes(item),name+' remains during pause');
  assert.deepEqual(remaining(resumedAt),before);

  player.choosingAugment=false;
  const afterResume=resumedAt+100;
  arena.step([player],afterResume);
  assert.ok(arena.zones.includes(zone));
  assert.equal(zone.until-afterResume,zoneTimeLeft-(afterResume-resumedAt));
});
