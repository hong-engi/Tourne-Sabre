const test=require('node:test');
const assert=require('node:assert');
const {EnemyLab}=require('./lab');

function seeded(seed=7) {
  return ()=>{seed=(seed*16807)%2147483647;return (seed-1)/2147483646;};
}

test('each lab type simulates its own enemy and positions stay finite', ()=>{
  const lab=new EnemyLab({random:seeded()});
  const t0=1e6;
  for (const {type} of lab.types()) {
    let state;
    for (let k=1;k<=20;k++) state=lab.step(type,t0+k*110,{attack:k%2===0});
    assert.strictEqual(state.type,type);
    assert.ok(Number.isFinite(state.dummy.x)&&Number.isFinite(state.dummy.y));
    for (const e of state.enemies) assert.ok(Number.isFinite(e.x)&&Number.isFinite(e.y),`${type} position is finite`);
  }
});

test('normal arenas enforce skill cooldowns even if the player submits noCooldown', ()=>{
  const {EnemyArena}=require('./enemies');
  const arena=new EnemyArena(seeded(13));
  const player={_id:'player',x:0,y:0,r:25,hp:150,lv:5,loadout:['iaido','slam','giant','accel'],augments:[],noCooldown:true};
  const state=arena.combatState('player',5),mod=require('../../../frontend/src/gameRules').modifiers([]);
  const burst={kind:'cast',id:'iaido',x:0,y:0,dx:0,dy:-1};
  arena.castSkill(player,state,mod,burst,1000);
  arena.castSkill(player,state,mod,burst,1100);
  assert.strictEqual(state.sk.castAt.iaido,1000);
});
