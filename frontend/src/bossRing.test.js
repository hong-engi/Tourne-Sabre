import {holdInBossRing} from './frameUpdater';

const body=(x,y,vx=0,vy=0)=>({r:25,pos:{x,y},speed:{x:vx,y:vy}});

test('the boss ring holds the player inside and keeps only the sliding velocity', () => {
  const ring={x:100,y:0,r:560};
  const me=body(800,0,10,4);
  expect(holdInBossRing(me,ring)).toBe(true);
  expect(me.pos.x).toBeCloseTo(ring.x+ring.r-me.r);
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

test('the rounded gate protects an inner pillar from a swept movement', () => {
  const ring={x:0,y:0,type:'roundedRect',halfWidth:620,halfHeight:440,corner:100,
    obstacles:[{x:240,y:0,r:42}]};
  const me=body(350,0,20,0);

  expect(holdInBossRing(me,ring,{x:130,y:0})).toBe(true);
  const pillar=ring.obstacles[0];
  expect(me.pos.x).toBeCloseTo(pillar.x-pillar.r-me.r);
  expect(me.pos.x).toBeLessThan(pillar.x);
  expect(me.speed.x).toBeCloseTo(0);
});

test('a destroyed cocoon is passable until it regrows', () => {
  const obstacle={x:250,y:0,r:40,regenAt:10000};
  const ring={x:0,y:0,type:'polarWave',r:535,waves:[{frequency:3,amplitude:58}],obstacles:[obstacle]};
  const me=body(350,0,20,0);
  const from={x:150,y:0};

  expect(holdInBossRing(me,ring,from)).toBe(false);
  obstacle.regenAt=0;
  expect(holdInBossRing(me,ring,from)).toBe(true);
  expect(me.pos.x).toBeCloseTo(obstacle.x-obstacle.r-me.r);
});
