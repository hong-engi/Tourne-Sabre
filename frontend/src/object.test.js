import {Player} from './object';

test('player bounds follow the active game mode',()=>{
  const p=new Player('test');
  p.pos.x=3500;p.pos.y=-3500;p.bound();
  expect(p.pos).toMatchObject({x:2175,y:-2175});
  p.mode='pvp';p.pos.x=3500;p.pos.y=-3500;p.bound();
  expect(p.pos).toMatchObject({x:2975,y:-2975});
});

test('level-ups grant extra healing for each gained level within the health cap',()=>{
  const p=new Player('test');p.hp=50;
  p.xpup(230);
  expect(p.lv).toBe(3);
  expect(p.hpmax).toBe(116);
  expect(p.hp).toBe(90); // +16 max-health growth and +24 extra level healing

  const capped=new Player('test');capped.augments=['glassCannon'];capped.hp=50;
  capped.xpup(230);
  expect(capped.hp).toBe(81); // 70% hp cap for 116 max HP

  const dead=new Player('test');dead.hp=0;
  dead.xpup(230);
  expect(dead.hp).toBe(0);
  expect(dead.hpmax).toBe(116);
});
