const {test}=require('node:test');const assert=require('node:assert/strict');
const {EnemyArena,threatScale}=require('./enemies');
const {resolveDamage}=require('../../../frontend/src/gameRules');
const p=()=>({_id:'p',x:0,y:0,r:25,hp:100,lv:1,sw_angle:0,sw_r:65,sw_w:40,sw_h:100,augments:[],loadout:['reverse','giant','accel','thrust']});
const poses=()=>[{sw_angle:Math.PI,sw_r:65,sw_w:40,sw_h:100},{sw_angle:0,sw_r:65,sw_w:40,sw_h:100}];
// Counts how many random rolls one sword swing at a single target consumes.
const rollsPerSwing=augments=>{
 let calls=0;const a=new EnemyArena(()=>{calls++;return .5;});a.nextSpawn=Infinity;
 const player={...p(),augments},e=a.spawn(player,'charger');e.x=0;e.y=-90;e.hp=e.hpmax=500;
 calls=0;a.attack({...player,poses:poses()},1000);return calls;
};
test('heavy critical chance is rolled once per sword strike',()=>{
 assert.ok(rollsPerSwing(['heavyCrit'])<=1);
});
test('selection keeps the room but pauses attacks and AI against that player',()=>{
 const a=new EnemyArena(()=>0),player=p();a.step([player],1000);const before=a.snapshot();
 player.choosingAugment=true;assert.deepEqual(a.step([player],1100),[]);assert.equal(a.enemies.length,before.length);
 assert.deepEqual(a.attack(player,1200),{hits:[],xp:0});
 assert.equal(resolveDamage({...player,hp:5},50,1200).hp,5);
});
test('critical conversion does not roll the sword crit chance twice',()=>{
 const base=['critEdge','critLord','heavyCrit'];
 assert.ok(rollsPerSwing([...base,'critConversion'])<=Math.max(1,rollsPerSwing(base)));
});
test('overkill splits only part of the overflow once, including when a bounce kills',()=>{
 const a=new EnemyArena(()=>.9),player={...p(),augments:['overkill']};
 a.attack(player,1000);
 const make=(id,x,hp)=>{const e=a.spawn(player,'stalker');return Object.assign(e,{id,x,y:100,hp,hpmax:hp});};
 const first=make('first',0,10),close=make('close',10,1),next=make('next',20,100),outside=make('outside',30,100);
 const others=[close,next,outside],before=others.map(e=>e.hp);
 a.damageEnemy(first,30,player._id,{},1100);
 const dealt=others.reduce((sum,e,i)=>sum+before[i]-e.hp,0);
 assert.equal(first.hp,0);
 assert.ok(dealt>0&&dealt<=30-10,'bounce damage comes from the overflow only');
 assert.equal(close.hp,0,'a bounce can kill');
 const afterFirst=others.map(e=>e.hp);
 a.damageEnemy(close,5,player._id,{},1200);
 assert.deepEqual(others.map(e=>e.hp),afterFirst,'a bounce kill does not split again');
});

test('combined incoming attenuation, shield and multipliers yield finite non-negative damage and hp',()=>{
 const a=new EnemyArena(()=>.5);
 const player={...p(),hpmax:100,shield:20,shieldUntil:5000,blades:3,
  augments:['originGuard','armor','ironOrbit','heavySteps','thornCloak','toughen']};
 a.attack(player,1000);
 for (const raw of [0,10,500,1e6]) {
  const shaped=a.shapeIncoming([player],[{id:player._id,amount:raw,source:'contact'}],1100);
  for (const ev of shaped) {
   assert.ok(Number.isFinite(ev.amount)&&ev.amount>=0);
   const res=resolveDamage({...player},ev.amount,1100,ev.brinkUntil||0);
   assert.ok(Number.isFinite(res.hp)&&res.hp>=0);
   assert.ok(Number.isFinite(res.shield)&&res.shield>=0);
  }
 }
});

test('PvP threatScale returns finite positive multipliers across levels',()=>{
 for (const lv of [1,5,10]) {
  const s=threatScale(lv,'pvp');
  for (const k of ['hp','eliteHp','power','elitePower','speed']) {
   assert.ok(Number.isFinite(s[k])&&s[k]>0,`${k} at lv ${lv}`);
  }
 }
});
