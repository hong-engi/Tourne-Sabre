const {test}=require('node:test');const assert=require('node:assert/strict');
const {EnemyArena}=require('./enemies');
const rules=require('../../../frontend/src/gameRules');
// Far away from any spawn ring; a bare test player with a custom loadout.
const pl=(loadout,augments=[],spells=['blink','heal'])=>({_id:'p',x:0,y:0,r:25,hp:100,hpmax:100,lv:1,sw_angle:0,sw_r:65,sw_w:40,sw_h:100,
  augments,loadout,spells,poses:[{sw_angle:Math.PI,sw_r:65,sw_w:1,sw_h:1}]});
const arena=()=>{const a=new EnemyArena(()=>.5);a.reactSpread=0;a.cooldownJitter=0;a.nextSpawn=Infinity;a.startedAt=0;return a;};
const foe=(a,player,x,y,hp=1000)=>{const e=a.spawn(player,'charger',0,{x,y});e.x=x;e.y=y;e.hp=e.hpmax=hp;return e;};
const cast=(id,extra={})=>({kind:'cast',id,x:0,y:0,ox:0,oy:0,dx:0,dy:-1,...extra});

test('skill, spell and augment catalogs have unique ids and valid prerequisites',()=>{
 for(const [name,catalog] of [['skills',rules.SKILLS],['spells',rules.SPELLS],['augments',rules.AUGMENTS]]){
  assert.equal(new Set(catalog.map(item=>item.id)).size,catalog.length,`${name} ids are unique`);
 }
 const abilityIds=new Set([...rules.SKILLS,...rules.SPELLS].map(item=>item.id));
 for(const augment of rules.AUGMENTS.filter(a=>!rules.RETIRED.has(a.id))){
  for(const id of [].concat(augment.requires||[],augment.requiresAll||[]))assert.ok(abilityIds.has(id),`${augment.id} requires missing skill or spell ${id}`);
 }
});
test('a delayed skill cannot damage before arming or repeat its hit',()=>{
 const a=arena(),p=pl(['iaido','giant','accel','thrust']);
 const e=foe(a,p,0,-150);e.fixed=true;
 a.attack({...p,bursts:[cast('iaido')]},1000);
 const zone=a.zones.find(z=>z.skill==='iaido');
 assert.ok(zone);
 a.step([p],zone.armAt-1);
 assert.equal(e.hp,e.hpmax);
 a.step([p],zone.armAt);
 const afterHit=e.hp;
 assert.ok(afterHit<e.hpmax);
 a.step([p],zone.armAt+1);
 assert.equal(e.hp,afterHit);
});

test('a lethal-hit save preserves health and pays out its recovery once',()=>{
 const a=arena(),p=pl(rules.DEFAULT_SKILLS,['oath']);
 a.attack(p,900);
 const damage=[{id:'p',amount:p.hp*2,source:'x'}];
 const first=a.shapeIncoming([p],damage,1000)[0];
 const remaining=p.hp-first.amount;
 assert.ok(Number.isFinite(remaining)&&remaining>0);
 const expiry=a.attackState.get(p._id).sk.undyingUntil;
 assert.equal(a.shapeIncoming([{...p,hp:remaining}],damage,expiry-1).length,0);
 const recovery=a.attack(p,expiry).heal;
 assert.ok(Number.isFinite(recovery)&&recovery>0&&recovery<=p.hpmax);
 assert.equal(a.attack(p,expiry+1).heal||0,0);
});

test('an attack response drains pending shield output and reports scheduled healing',()=>{
 const a=arena(),p=pl(['crossScar','giant','accel','thrust'],[],['bladeVeil','heal']);
 a.attack(p,900);
 a.castSpell(p,'heal',1000);
 const response=a.attack({...p,bursts:[cast('bladeVeil')]},1000);
 assert.ok(Number.isFinite(response.shield)&&response.shield>0);
 assert.equal(a.attack(p,1001).shield||0,0);
 const healingAt=a.attackState.get(p._id).sk.hot.nextAt;
 const heal=a.attack(p,healingAt).heal;
 assert.ok(Number.isFinite(heal)&&heal>0&&heal<=p.hpmax);
 assert.equal(a.attack(p,healingAt+1).heal||0,0);
});

test('the server rejects blades from inactive or unowned periodic augments',()=>{
 const blade={blade:'sk-kingsMarch-0',sw_angle:-Math.PI/2,sw_r:40,sw_w:22,sw_h:50};
 for (const augments of [['kingsMarch'],[]]) {
  const a=arena(),p=pl(rules.DEFAULT_SKILLS,augments);
  const e=foe(a,p,100,0);
  a.attack({...p,poses:[blade]},1000);
  assert.equal(e.hp,e.hpmax);
 }
});

test('patched specs do not mutate the table',()=>{
 const base=JSON.stringify(rules.specFor('crossScar',[]));
 for (const a of rules.AUGMENTS.filter(a=>a.patch)) rules.specFor([].concat(a.requires||a.requiresAll)[0],[a.id]);
 assert.equal(JSON.stringify(rules.specFor('crossScar',[])),base);
});
test('skill area snapshots express timing relative to the snapshot clock',()=>{
 const a=arena(),p=pl(['iaido','giant','accel','thrust'],['bladeRain']);
 const target=foe(a,p,0,-150);target.fixed=true;
 a.attack({...p,bursts:[cast('iaido')]},1000);
 a.step([p],1000);
 const now=1200;
 for (const skill of ['bladeRain','iaido']) {
  const zone=a.zones.find(z=>z.skill===skill);
  assert.ok(zone);
  const row=a.state(now).skillZones.find(z=>z.id===zone.id);
  assert.equal(row.age,now-zone.born);
  assert.equal(row.armIn,zone.armAt-now);
  assert.equal(row.left,zone.until-now);
  assert.equal(row.every,zone.every);
 }
});

test('echo snapshots expose their origin and distinguish the leading echo',()=>{
 const a=arena(),p=pl(['crossScar','giant','accel','thrust'],['timeSplitter','causalKnot']);
 const origin={x:10,y:20};
 a.attack({...p,bursts:[cast('crossScar',origin)]},1000);
 const echoes=a.state(1200).skillZones.filter(z=>z.echo);
 assert.ok(echoes.some(row=>row.echoLead===true));
 assert.ok(echoes.some(row=>row.echoLead===false));
 for (const row of echoes) {
  assert.equal(row.castX,origin.x);
  assert.equal(row.castY,origin.y);
 }
 a.shapeIncoming([p],[{id:'p',amount:p.hp*10,source:'x'}],1500);
 assert.equal(a.attack(p,1600).flags.knotUsed,true);
});

test('replaying a turret leap recast does not deal landing damage again',()=>{
 const a=arena(),p=pl(['turret','giant','accel','thrust'],['magnetLeap']);
 const e=foe(a,p,60,0);e.fixed=true;
 a.attack({...p,bursts:[cast('turret')]},1000);
 const recast={kind:'recast',id:'turret',leap:true,x:0,y:0,ox:200,oy:0,dx:0,dy:-1};
 a.attack({...p,bursts:[recast]},1500);
 a.step([p],1520);
 const afterLanding=e.hp;
 assert.ok(afterLanding<e.hpmax);
 a.attack({...p,bursts:[recast]},1530);
 a.step([p],1540);
 assert.equal(e.hp,afterLanding);
});

test('overheal shielding stays bounded by the excess and the health-scaled cap',()=>{
 const playerdb=require('../db/playerdb');
 const progression=require('./progression');
 playerdb.clear();
 try {
  const added=playerdb.addSync({name:'vl',mode:'pve',loadout:rules.DEFAULT_SKILLS,spells:['blink','heal']});
  const player=playerdb.get(added._id);
  player.augments=['vampLord'];player.hpmax=200;player.hp=195;
  const heal=25;
  const over=heal-(player.hpmax-player.hp);
  progression.applyAttackOutcome(added._id,{heal},1000);
  assert.equal(player.hp,player.hpmax);
  assert.ok(player.shield>0&&player.shield<=over);
  const first=player.shield;
  progression.applyAttackOutcome(added._id,{heal:player.hpmax},1500);
  const cap=Math.round(player.hpmax*rules.AUGMENT_VALS.vampLord.shieldCap);
  assert.ok(player.shield>=first&&player.shield<=cap);
 } finally {
  playerdb.clear();
 }
});

test('repeat kills of the same variant do not stack its absorption',()=>{
 const a=arena(),p=pl(rules.DEFAULT_SKILLS,['anomalyDevour']);
 a.attack(p,1000);
 const kill=(t)=>{
  const e=foe(a,p,300,0,10);
  a.applyVariant(e,'swift',t);
  a.damageEnemy(e,e.hp*10,p._id,{flags:{}},t);
 };
 kill(1100);
 assert.ok(p.devoured.includes('swift'));
 const afterFirst=p.devoured.slice();
 kill(1200);
 assert.deepEqual(p.devoured,afterFirst);
});
