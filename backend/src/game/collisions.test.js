const test = require('node:test');
const assert = require('node:assert/strict');
const {CollisionWorld}=require('./collisions');
const {separateBodies,predictPlayer}=require('../../../frontend/src/bodyPhysics');

test('collision world passes its arena mode to shared body bounds',()=>{
  const pveEnemy={id:'pve',type:'stalker',x:3500,y:-3500,r:20,hp:100};
  new CollisionWorld().resolve([], [pveEnemy],1000);
  assert.deepEqual({x:pveEnemy.x,y:pveEnemy.y},{x:2180,y:-2180});

  const pvpEnemy={id:'pvp',type:'stalker',x:3500,y:-3500,r:20,hp:100};
  new CollisionWorld('pvp').resolve([], [pvpEnemy],1000);
  assert.deepEqual({x:pvpEnemy.x,y:pvpEnemy.y},{x:2980,y:-2980});
});

test('shared contact gap respects rushes and leaves player-player pairs unchanged',()=>{
  const player={id:'p',kind:'player',x:0,y:0,r:25,fixed:true};
  const enemy={id:'e',kind:'enemy',type:'stalker',phase:'hunt',x:47,y:0,r:20};
  const contacts=separateBodies([player,enemy],{contactGap:5});
  assert.ok(enemy.x>=50.25);
  assert.equal(contacts.length,0);

  const rushing={...enemy,x:40,phase:'dash'};
  separateBodies([player,rushing],{contactGap:5});
  assert.ok(rushing.x>=45.25&&rushing.x<50);

  const players=[{id:'p1',kind:'player',x:0,y:0,r:25},{id:'p2',kind:'player',x:52,y:0,r:25}];
  separateBodies(players,{contactGap:5});
  assert.equal(players[1].x,52);
});

test('player prediction preserves the augment gap but keeps actual dash contact distance',()=>{
  const player={id:'p',mode:'pve',pos:{x:0,y:0},r:25,speed:{x:0,y:0},augments:['untouchable']};
  const enemy={id:'e',type:'stalker',phase:'hunt',x:47,y:0,r:20,hp:100};
  predictPlayer(player,[enemy]);
  assert.ok(enemy.x-player.pos.x>=50.25);

  const rushing={id:'p',mode:'pve',pos:{x:0,y:0},r:25,speed:{x:0,y:0},augments:['untouchable']};
  const mite={id:'e',type:'mite',phase:'dash',x:40,y:0,r:20,hp:100};
  predictPlayer(rushing,[mite]);
  assert.ok(mite.x-rushing.pos.x>=45.25&&mite.x-rushing.pos.x<50);
});

test('contact events carry the enemy knockback direction away from the player',()=>{
  const world=new CollisionWorld();
  const player={id:'p',_id:'p',hp:100,x:0,y:0,r:25};
  const enemy={id:'e',type:'stalker',phase:'hunt',hp:100,x:30,y:0,r:20};
  const {events}=world.resolve([player],[enemy],1000);
  assert.equal(events.length,1);
  assert.ok(events[0].nx>0);
  assert.ok(Math.abs(events[0].ny)<1e-12);
});
