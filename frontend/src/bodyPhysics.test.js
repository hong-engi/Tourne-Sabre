const {WORLD_LIMIT,separateBodies,predictPlayer}=require('./bodyPhysics');

test('body separation keeps the pve default and applies pvp arena bounds',()=>{
  expect(WORLD_LIMIT).toBe(2200);
  const pve={id:'pve',x:4000,y:-4000,r:25};
  separateBodies([pve]);
  expect(pve).toMatchObject({x:2175,y:-2175});

  const pvp={id:'pvp',x:4000,y:-4000,r:25};
  separateBodies([pvp],{mode:'pvp'});
  expect(pvp).toMatchObject({x:2975,y:-2975});
});

test('player prediction infers mode-specific bounds from the player',()=>{
  const obstacle={id:'wall',x:3000,y:0,r:25,hp:100};
  const pve={id:'pve',mode:'pve',pos:{x:3000,y:0},r:25,speed:{x:0,y:0}};
  predictPlayer(pve,[obstacle]);
  expect(pve.pos.x).toBeLessThanOrEqual(2175);

  const pvp={id:'pvp',mode:'pvp',pos:{x:3000,y:0},r:25,speed:{x:0,y:0}};
  predictPlayer(pvp,[obstacle]);
  expect(pvp.pos.x).toBeLessThanOrEqual(2975);
});


test('overlap resolution uses the arena edge rather than the pair contact distance',()=>{
  const bodies=[{id:'player',x:400,y:500,r:25,fixed:true},{id:'enemy',x:430,y:500,r:24}];
  separateBodies(bodies,{mode:'pve'});
  expect(bodies[1].x).toBeGreaterThanOrEqual(449);
  expect(bodies[1].y).toBe(500);
  const p={id:'local',mode:'pve',pos:{x:400,y:500},r:25,speed:{x:0,y:0}};
  predictPlayer(p,[{id:'foe',x:420,y:500,r:24,hp:100}]);
  expect(p.pos.x).toBeGreaterThan(300);expect(p.pos.x).toBeLessThan(400);
  expect(p.pos.y).toBe(500);
});
