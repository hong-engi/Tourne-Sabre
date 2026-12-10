const test = require('node:test');
const assert = require('node:assert/strict');
const {CollisionWorld}=require('./collisions');
const {separateBodies,predictPlayer}=require('../../../frontend/src/bodyPhysics');
const {playerHurtbox}=require('../../../frontend/src/arenaGeometry');
// Center distance at which an r=20 enemy touches the side of the player's hurtbox.
const TOUCH=playerHurtbox(0,0,25).halfW+20;

test('collision world passes its arena mode to shared body bounds',()=>{
  const place=mode=>{
    const enemy={id:'e',type:'stalker',x:3500,y:-3500,r:20,hp:100};
    new CollisionWorld(mode).resolve([], [enemy],1000);
    return enemy;
  };
  const pve=place(),pvp=place('pvp');
  assert.ok(Number.isFinite(pve.x)&&Number.isFinite(pvp.x));
  assert.ok(Math.abs(pve.x)<3500&&Math.abs(pvp.x)<3500,'both modes pull the body inside');
  assert.ok(Math.abs(pvp.x)>Math.abs(pve.x),'pvp arena is wider than pve');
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
  const enemy={id:'e',kind:'enemy',type:'stalker',phase:'hunt',x:TOUCH-3,y:0,r:20};
  separateBodies([player,enemy],{contactGap:5});
  assert.ok(enemy.x>=TOUCH,'bodies no longer overlap');

  const rushing={...enemy,x:TOUCH-3,phase:'dash'};
  separateBodies([player,rushing],{contactGap:5});
  assert.ok(rushing.x>=TOUCH&&rushing.x<enemy.x,'a rush keeps less gap than a normal walk');

  const players=[{id:'p1',kind:'player',x:0,y:0,r:25},{id:'p2',kind:'player',x:52,y:0,r:25}];
  separateBodies(players,{contactGap:5});
  assert.equal(players[1].x,52);
});

test('player prediction keeps the same gap as the shared separation',()=>{
  const player={id:'p',mode:'pve',pos:{x:0,y:0},r:25,speed:{x:0,y:0},augments:['untouchable']};
  const enemy={id:'e',type:'stalker',phase:'hunt',x:TOUCH-3,y:0,r:20,hp:100};
  predictPlayer(player,[enemy]);
  const serverPlayer={id:'p',_id:'p',hp:100,x:0,y:0,r:25,augments:['untouchable']},twin={id:'e',type:'stalker',phase:'hunt',x:TOUCH-3,y:0,r:20,hp:100};
  new CollisionWorld().resolve([serverPlayer],[twin],1000);
  assert.ok(enemy.x-player.pos.x>=TOUCH);
  assert.ok(Math.abs((enemy.x-player.pos.x)-(twin.x-serverPlayer.x))<1e-6,'prediction and server share one rule');
});

test('lancer is non-solid during dash on server and client, then solid during windup',()=>{
  const world=new CollisionWorld();
  const player={id:'p',_id:'p',mode:'pve',hp:100,x:0,y:0,r:25,pos:{x:0,y:0},speed:{x:0,y:0}};
  const lancer={id:'l',type:'lancer',phase:'dash',hp:100,x:30,y:0,r:20};
  const result=world.resolve([player],[lancer],1000);
  assert.deepEqual(result.events,[]);
  assert.deepEqual(result.corrections,[]);
  assert.equal(lancer.x,30);

  const predictedPlayer={id:'p',mode:'pve',pos:{x:0,y:0},r:25,speed:{x:0,y:0}};
  const predictedLancer={id:'l',type:'lancer',phase:'dash',x:30,y:0,r:20,hp:100};
  assert.deepEqual(predictPlayer(predictedPlayer,[predictedLancer]),[]);
  assert.deepEqual(predictedPlayer.pos,{x:0,y:0});

  lancer.phase='windup';
  const windup=world.resolve([player],[lancer],1100);
  assert.equal(windup.events.length,1);
  assert.ok(lancer.x-player.x>=TOUCH,'windup lancer separates from the player again');

  const windupPlayer={id:'p',mode:'pve',pos:{x:0,y:0},r:25,speed:{x:0,y:0}};
  const windupLancer={id:'l',type:'lancer',phase:'windup',x:30,y:0,r:20,hp:100};
  predictPlayer(windupPlayer,[windupLancer]);
  assert.ok(windupLancer.x-windupPlayer.pos.x>=TOUCH,'client prediction treats windup lancer as solid');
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

test('glancing collisions still report contact when bodies slide out of range',()=>{
  const world=new CollisionWorld();
  const player={id:'p',_id:'p',hp:100,x:0,y:0,r:25};
  const enemy={id:'e',type:'stalker',phase:'hunt',hp:100,x:50,y:-5,r:20};
  world.resolve([player],[enemy],1000);
  enemy.x=0;enemy.y=60;

  const {events}=world.resolve([player],[enemy],1100);
  assert.equal(events.length,1);
  assert.ok(events[0].nx>0);
  assert.ok(Math.abs(events[0].ny)<1e-12);
  assert.ok(enemy.x>=TOUCH&&enemy.x<50,'stays on the side it touched');
  assert.equal(enemy.y,60);
});
