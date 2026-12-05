const test = require('node:test');
const assert = require('node:assert/strict');
const {Player}=require('./object');
const rules=require('../../frontend/src/gameRules');const pveEdge=rules.worldLimit('pve')-25,pvpEdge=rules.worldLimit('pvp')-25;

test('backend player bounds follow the active mode',()=>{
  const p=new Player('test');
  p.pos.x=3500;p.pos.y=-3500;p.bound();
  assert.deepEqual({x:p.pos.x,y:p.pos.y},{x:pveEdge,y:-pveEdge});
  p.mode='pvp';p.pos.x=3500;p.pos.y=-3500;p.bound();
  assert.deepEqual({x:p.pos.x,y:p.pos.y},{x:pvpEdge,y:-pvpEdge});
});

test('backend level-ups heal per gained level within the cap and do not revive',()=>{
  const p=new Player('test');p.hp=50;p.xpup(230);
  assert.equal(p.hpmax,rules.stats(p.lv,[]).hpmax);assert.ok(p.lv>1&&p.hp>50&&p.hp<=p.hpmax);

  const capped=new Player('test');capped.augments=['glassCannon'];capped.hp=50;capped.xpup(230);
  assert.ok(capped.hp>50&&capped.hp<=capped.hpmax);

  const dead=new Player('test');dead.hp=0;dead.xpup(230);
  assert.equal(dead.hp,0);assert.equal(dead.hpmax,rules.stats(dead.lv,[]).hpmax);
});
