const test = require('node:test');
const assert = require('node:assert/strict');
const {CollisionWorld}=require('./collisions');

test('collision world passes its arena mode to shared body bounds',()=>{
  const pveEnemy={id:'pve',type:'stalker',x:3500,y:-3500,r:20,hp:100};
  new CollisionWorld().resolve([], [pveEnemy],1000);
  assert.deepEqual({x:pveEnemy.x,y:pveEnemy.y},{x:2180,y:-2180});

  const pvpEnemy={id:'pvp',type:'stalker',x:3500,y:-3500,r:20,hp:100};
  new CollisionWorld('pvp').resolve([], [pvpEnemy],1000);
  assert.deepEqual({x:pvpEnemy.x,y:pvpEnemy.y},{x:2980,y:-2980});
});
