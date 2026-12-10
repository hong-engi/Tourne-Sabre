const {worldLimit}=require('./gameRules');
const {WORLD_LIMIT,separateBodies,predictPlayer}=require('./bodyPhysics');

test('body separation keeps the pve default and applies pvp arena bounds',()=>{
  expect(WORLD_LIMIT).toBe(worldLimit('pve'));
  const pve={id:'pve',x:4000,y:-4000,r:25};
  separateBodies([pve]);
  expect(pve).toMatchObject({x:worldLimit('pve')-25,y:-(worldLimit('pve')-25)});

  const pvp={id:'pvp',x:4000,y:-4000,r:25};
  separateBodies([pvp],{mode:'pvp'});
  expect(pvp).toMatchObject({x:worldLimit('pvp')-25,y:-(worldLimit('pvp')-25)});
});

test('player prediction infers mode-specific bounds from the player',()=>{
  const obstacle={id:'wall',x:3000,y:0,r:25,hp:100};
  const pve={id:'pve',mode:'pve',pos:{x:3000,y:0},r:25,speed:{x:0,y:0}};
  predictPlayer(pve,[obstacle]);
  expect(pve.pos.x).toBeLessThanOrEqual(worldLimit('pve')-pve.r);

  const pvp={id:'pvp',mode:'pvp',pos:{x:3000,y:0},r:25,speed:{x:0,y:0}};
  predictPlayer(pvp,[obstacle]);
  expect(pvp.pos.x).toBeLessThanOrEqual(worldLimit('pvp')-pvp.r);
});

test('player prediction keeps sideways movement after a swept enemy contact',()=>{
  const player={id:'p',pos:{x:0,y:60},r:25,speed:{x:-10,y:10}};
  const enemy={id:'e',type:'stalker',x:0,y:0,r:20,hp:32};

  predictPlayer(player,[enemy],{x:50,y:-5});

  expect(player.pos.x).toBeCloseTo(36);
  expect(player.pos.y).toBeCloseTo(60);
  expect(player.speed.x).toBeCloseTo(0);
  expect(player.speed.y).toBeCloseTo(10);
});

test('overlapping bodies are pushed apart without moving the fixed one',()=>{
  const bodies=[{id:'player',x:400,y:500,r:25,fixed:true},{id:'enemy',x:430,y:500,r:24}];
  separateBodies(bodies,{mode:'pve'});
  expect(bodies[0].x).toBe(400);
  expect(Math.hypot(bodies[1].x-400,bodies[1].y-500)).toBeGreaterThanOrEqual(25+24-1e-6);
  expect(bodies[1].y).toBe(500);
  const p={id:'local',mode:'pve',pos:{x:400,y:500},r:25,speed:{x:0,y:0}};
  predictPlayer(p,[{id:'foe',x:420,y:500,r:24,hp:100}]);
  expect(p.pos.x).toBeGreaterThan(300);expect(p.pos.x).toBeLessThan(400);
  expect(p.pos.y).toBe(500);
});
