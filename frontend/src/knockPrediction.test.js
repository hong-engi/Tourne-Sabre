import {predictContactKnocks,reconcileServerKnocks} from './knockPrediction';
const {contactKnockback}=require('./bodyPhysics');

const makePlayer=()=>({id:'me',augments:[],speed:{x:0,y:0}});
const stalker={id:'e1',type:'stalker',hp:10,x:50,y:0,r:20};

test('a new enemy contact knocks the player back at once, matching the server formula',()=>{
  const p=makePlayer();
  expect(predictContactKnocks(p,[{row:stalker,nx:1,ny:0}],1000)).toBe(true);
  const {dvx}=contactKnockback(stalker,1,0);
  expect(p.speed.x).toBeCloseTo(dvx/30);
  expect(p.speed.x).toBeLessThan(0);
  // Still touching next frame: no second knock.
  expect(predictContactKnocks(p,[{row:stalker,nx:1,ny:0}],1016)).toBe(false);
});

test('thorns and thorn bastion scale only predicted body-contact knockback',()=>{
  const reduced=makePlayer();reduced.augments=['thorns'];
  expect(predictContactKnocks(reduced,[{row:stalker,nx:1,ny:0}],1000)).toBe(true);
  const {dvx}=contactKnockback(stalker,1,0);
  expect(reduced.speed.x).toBeCloseTo(dvx*.2/30);

  const blocked=makePlayer();blocked.augments=['thorns','thornBastion'];
  expect(predictContactKnocks(blocked,[{row:stalker,nx:1,ny:0}],1000)).toBe(true);
  expect(blocked.speed).toEqual({x:0,y:0});
});

test('the matching server knockback is skipped, an unpredicted one is kept',()=>{
  const p=makePlayer();
  predictContactKnocks(p,[{row:stalker,nx:1,ny:0}],1000);
  const skip=reconcileServerKnocks(p,[{seq:1,src:'e1',dvx:-250,dvy:0},{seq:2,src:'e2',dvx:0,dvy:300}],0,2,1080);
  expect(skip).toEqual({dvx:-250,dvy:0});
});

test('after the server knocked first, touching the same enemy does not knock again',()=>{
  const p=makePlayer();
  reconcileServerKnocks(p,[{seq:1,src:'e1',dvx:-250,dvy:0}],0,1,1000);
  expect(predictContactKnocks(p,[{row:stalker,nx:1,ny:0}],1060)).toBe(false);
  expect(p.speed.x).toBe(0);
});

test('fusing bombers, other players and a paused game are not predicted',()=>{
  const p=makePlayer();
  expect(predictContactKnocks(p,[{row:{id:'b',type:'bomber',phase:'fuse',hp:5},nx:1,ny:0}],1000)).toBe(false);
  expect(predictContactKnocks(p,[{row:{_id:'other',hp:5},nx:1,ny:0}],1000)).toBe(false);
  expect(predictContactKnocks(p,[{row:{...stalker,id:'e9'},nx:1,ny:0}],1000,{paused:true})).toBe(false);
  expect(p.speed).toEqual({x:0,y:0});
});
