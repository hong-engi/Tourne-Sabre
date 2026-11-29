import {holdInBossRing} from './frameUpdater';

const body=(x,y,vx=0,vy=0)=>({r:25,pos:{x,y},speed:{x:vx,y:vy}});

test('the boss ring holds the player inside and keeps only the sliding velocity', () => {
  const ring={x:100,y:0,r:560};
  const me=body(800,0,10,4);
  expect(holdInBossRing(me,ring)).toBe(true);
  expect(me.pos.x).toBeCloseTo(100+535);
  expect(me.pos.y).toBeCloseTo(0);
  expect(me.speed.x).toBeCloseTo(0);
  expect(me.speed.y).toBe(4);
});

test('inside the ring, or with no ring, nothing changes', () => {
  const me=body(300,200,5,5);
  expect(holdInBossRing(me,{x:0,y:0,r:560})).toBe(false);
  expect(holdInBossRing(me,null)).toBe(false);
  expect(me.pos).toEqual({x:300,y:200});
});
