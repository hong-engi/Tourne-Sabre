const {worldLimit,stats,hpCap}=require('./gameRules');
const pveEdge=worldLimit('pve')-25,pvpEdge=worldLimit('pvp')-25;
import {Player} from './object';

test('player bounds follow the active game mode',()=>{
  const p=new Player('test');
  p.pos.x=3500;p.pos.y=-3500;p.bound();
  expect(p.pos).toMatchObject({x:pveEdge,y:-pveEdge});
  p.mode='pvp';p.pos.x=3500;p.pos.y=-3500;p.bound();
  expect(p.pos).toMatchObject({x:pvpEdge,y:-pvpEdge});
});

test('level-ups grant extra healing for each gained level within the health cap',()=>{
  const p=new Player('test');p.hp=50;
  p.xpup(230);
  expect(p.lv).toBe(3);
  expect(p.hpmax).toBe(stats(3,[]).hpmax);
  expect(p.hp).toBeGreaterThan(50);
  expect(p.hp).toBeLessThanOrEqual(p.hpmax);

  const capped=new Player('test');capped.augments=['glassCannon'];capped.hp=50;
  capped.xpup(230);
  expect(capped.hp).toBeGreaterThan(50);
  expect(capped.hp).toBeLessThanOrEqual(hpCap(stats(3,[]).hpmax,['glassCannon'])); // glass cannon leaves part of the bar empty

  const dead=new Player('test');dead.hp=0;
  dead.xpup(230);
  expect(dead.hp).toBe(0);
  expect(dead.hpmax).toBe(stats(3,[]).hpmax);
});
