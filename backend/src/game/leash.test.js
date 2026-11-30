const test=require('node:test');
const assert=require('node:assert');
const {EnemyArena}=require('./enemies');
function seeded(seed=11){return ()=>{seed=(seed*16807)%2147483647;return (seed-1)/2147483646;};}

test('far stragglers warp to a fair distance, never next to the player',()=>{
  for (const [px,py] of [[0,0],[1150,1150],[-1150,0]]) {
    const a=new EnemyArena(seeded(5));
    a.nextSpawn=Infinity;a.startedAt=0;a.lastTime=0;
    for (let l=1;l<=200;l++) a.encounters.add(l);
    const p={_id:'p',x:px,y:py,r:25,hp:100,hpmax:100,lv:1,augments:[]};
    const e=a.spawn(p,'stalker',0,{x:px>0?-1150:1150,y:py>0?-1150:1150});
    a.step([p],33);
    const d=Math.hypot(e.x-p.x,e.y-p.y);
    assert.equal(e.warp,1);
    assert.ok(d>=700&&d<=960,`warped to ${Math.round(d)}`);
  }
});
