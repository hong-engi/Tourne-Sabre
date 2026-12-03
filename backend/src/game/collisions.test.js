const test = require('node:test');
const assert = require('node:assert/strict');
const {CollisionWorld}=require('./collisions');
const {separateBodies,predictPlayer}=require('../../../frontend/src/bodyPhysics');

test('collision world passes its arena mode to shared body bounds',()=>{
  const pveEnemy={id:'pve',type:'stalker',x:3500,y:-3500,r:20,hp:100};
  new CollisionWorld().resolve([], [pveEnemy],1000);
  assert.deepEqual({x:pveEnemy.x,y:pveEnemy.y},{x:1180,y:-1180});

  const pvpEnemy={id:'pvp',type:'stalker',x:3500,y:-3500,r:20,hp:100};
  new CollisionWorld('pvp').resolve([], [pvpEnemy],1000);
  assert.deepEqual({x:pvpEnemy.x,y:pvpEnemy.y},{x:2980,y:-2980});
});

test('colliding stalkers keep moving together and cannot swap sides',()=>{
  const world=new CollisionWorld();
  const rear={id:'rear',type:'stalker',x:0,y:0,r:17,hp:32};
  const front={...rear,id:'front',x:34.25};
  world.resolve([], [rear,front],1000);

  rear.x=90;rear.y=16;
  front.x+=20;front.y=16;
  world.resolve([], [rear,front],1150);

  assert.ok(Math.abs(rear.x-55)<1e-8);
  assert.ok(front.x-rear.x>=34.24);
  assert.equal(rear.y,16);
  assert.equal(front.y,16);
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

test('lancer is non-solid during dash on server and client, then solid during windup',()=>{
  const world=new CollisionWorld();
  const player={id:'p',_id:'p',mode:'pve',hp:100,x:0,y:0,r:25,pos:{x:0,y:0},speed:{x:0,y:0}};
  const lancer={id:'l',type:'lancer',phase:'dash',hp:100,x:30,y:0,r:20};
  const result=world.resolve([player],[lancer],1000);
  assert.deepEqual(result.events,[]);
  assert.deepEqual(result.corrections,[]);
  assert.deepEqual({x:lancer.x,y:lancer.y,pushVx:lancer.pushVx,staggerUntil:lancer.staggerUntil},
    {x:30,y:0,pushVx:undefined,staggerUntil:undefined});

  const ally={id:'ally',type:'stalker',phase:'hunt',hp:100,x:30,y:0,r:20};
  const dashBody={id:'d',type:'lancer',phase:'dash',hp:100,x:0,y:0,r:20};
  new CollisionWorld().resolve([],[dashBody,ally],1000);
  assert.deepEqual({x:dashBody.x,y:dashBody.y,allyX:ally.x,allyY:ally.y},{x:0,y:0,allyX:30,allyY:0});

  const predictedPlayer={id:'p',mode:'pve',pos:{x:0,y:0},r:25,speed:{x:0,y:0}};
  const predictedLancer={id:'l',type:'lancer',phase:'dash',x:30,y:0,r:20,hp:100};
  assert.deepEqual(predictPlayer(predictedPlayer,[predictedLancer]),[]);
  assert.deepEqual(predictedPlayer.pos,{x:0,y:0});

  lancer.phase='windup';
  const windup=world.resolve([player],[lancer],1100);
  assert.equal(windup.events.length,1);
  assert.equal(windup.events[0].id,'p');
  assert.ok(lancer.x>=45.24,'windup lancer separates from the player again');

  const windupPlayer={id:'p',mode:'pve',pos:{x:0,y:0},r:25,speed:{x:0,y:0}};
  const windupLancer={id:'l',type:'lancer',phase:'windup',x:30,y:0,r:20,hp:100};
  predictPlayer(windupPlayer,[windupLancer]);
  assert.ok(windupLancer.x-windupPlayer.pos.x>=45.24,'client prediction treats windup lancer as solid');
});

test('lancer dash crossing does not create a contact sweep when it exits into windup',()=>{
  const world=new CollisionWorld();
  const player={id:'p',_id:'p',hp:100,x:0,y:0,r:25};
  const lancer={id:'l',type:'lancer',phase:'dash',hp:100,x:-100,y:0,r:20};
  world.resolve([player],[lancer],1000);
  lancer.x=100;
  assert.deepEqual(world.resolve([player],[lancer],1050).events,[]);
  lancer.phase='windup';
  assert.deepEqual(world.resolve([player],[lancer],1100).events,[]);
  assert.equal(lancer.x,100);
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

test('thorns reduce only player contact knockback and thorn bastion removes it',()=>{
  const hit=augments=>{
    const world=new CollisionWorld();
    const player={id:'p',_id:'p',hp:100,x:0,y:0,r:25,augments};
    const enemy={id:'e',type:'stalker',phase:'hunt',hp:100,x:30,y:0,r:20};
    return {result:world.resolve([player],[enemy],1000),enemy};
  };
  const plain=hit([]),thorns=hit(['thorns']),bastion=hit(['thorns','thornBastion']);
  assert.equal(thorns.result.events[0].amount,plain.result.events[0].amount);
  assert.equal(bastion.result.events[0].amount,plain.result.events[0].amount);
  assert.equal(thorns.result.corrections[0].dvx,plain.result.corrections[0].dvx*.2);
  assert.equal(thorns.result.corrections[0].dvy,plain.result.corrections[0].dvy*.2);
  assert.equal(bastion.result.corrections[0].dvx,0);
  assert.equal(bastion.result.corrections[0].dvy,0);
  assert.equal(thorns.enemy.pushVx,plain.enemy.pushVx);
  assert.equal(bastion.enemy.pushVx,plain.enemy.pushVx);
});

test('glancing collisions still report contact when bodies slide out of range',()=>{
  const world=new CollisionWorld();
  const player={id:'p',_id:'p',hp:100,x:0,y:0,r:25};
  const enemy={id:'e',type:'stalker',phase:'hunt',hp:100,x:50,y:-5,r:20};
  world.resolve([player],[enemy],1000);
  enemy.x=0;enemy.y=45;

  const {events}=world.resolve([player],[enemy],1100);
  assert.equal(events.length,1);
  assert.ok(events[0].nx>0);
  assert.ok(Math.abs(events[0].ny)<1e-12);
  assert.ok(Math.abs(enemy.x-45)<1e-8);
  assert.equal(enemy.y,45);
});
