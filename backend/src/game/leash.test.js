const test=require('node:test');
const assert=require('node:assert');
const {EnemyArena,TUNING}=require('./enemies');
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
    assert.ok(d>=TUNING.LEASH_MIN&&d<=TUNING.LEASH_TO+TUNING.LEASH_SPREAD+40,`warped to ${Math.round(d)}`);
  }
});

test('a moving player gets stragglers warped ahead of them',()=>{
  let ahead=0;
  for (let seed=1;seed<=20;seed++) {
    const a=new EnemyArena(seeded(seed));
    a.nextSpawn=Infinity;a.startedAt=0;a.lastTime=0;
    for (let l=1;l<=200;l++) a.encounters.add(l);
    const p={_id:'p',x:-600,y:0,r:25,hp:100,hpmax:100,lv:1,augments:[]};
    const e=a.spawn(p,'stalker',0,{x:-1150,y:1150});
    e.x=1150;e.y=1150;// park it out of reach so it does not warp yet
    for (let t=0;t<=700;t+=35) {p.x=-600+t*.4;a.step([p],t);}
    e.x=-1180;e.y=-1180;a.step([p],735);
    assert.equal(e.warp>=1,true);
    if (e.x>p.x) ahead++;
  }
  assert.ok(ahead>=17,`ahead ${ahead}/20`);
});
