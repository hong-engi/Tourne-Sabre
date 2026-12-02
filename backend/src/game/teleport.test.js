const test=require('node:test');
const assert=require('node:assert');
const {EnemyArena}=require('./enemies');
function seeded(seed=7){return ()=>{seed=(seed*16807)%2147483647;return (seed-1)/2147483646;};}

test('a shroom teleport bumps warp so clients snap, and rewind never shows it mid-jump',()=>{
  const a=new EnemyArena(seeded());
  a.nextSpawn=Infinity;a.startedAt=0;a.lastTime=0;
  for (let l=1;l<=200;l++) a.encounters.add(l);
  const p={_id:'p',x:0,y:0,r:25,hp:100,hpmax:100,lv:1,augments:[]};
  const e=a.spawn(p,'shroom',0,{x:240,y:0});
  let t=0;const from={x:e.x,y:e.y};
  for (let i=0;i<400&&!e.warp;i++){t+=33;a.step([p],t);}
  assert.ok(e.warp>=1,'shroom teleported and bumped warp');
  const to={x:e.x,y:e.y};
  a.posHistory=[{t:1000,pos:new Map([[e.id,{...from,angle:0,warp:0}]])},{t:1100,pos:new Map([[e.id,{...to,angle:0,warp:1}]])}];
  const mid=a.seenPose(e,1050);
  assert.deepEqual({x:mid.x,y:mid.y},to);
});
