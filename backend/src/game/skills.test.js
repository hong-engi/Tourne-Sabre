const {test}=require('node:test');const assert=require('node:assert/strict');
const {EnemyArena}=require('./enemies');
const rules=require('../../../frontend/src/gameRules');
const V=rules.AUGMENT_VALS,R=Math.round,SK=id=>rules.SKILLS.find(s=>s.id===id),SP=id=>rules.SPELLS.find(s=>s.id===id);
const B=rules.stats(1,[]).damage;
const p=(extra={})=>({_id:'p',x:0,y:0,r:25,hp:100,lv:1,sw_angle:Math.PI,sw_r:65,sw_w:40,sw_h:100,augments:[],...extra});
const seeded=seed=>()=>(seed=(seed*16807)%2147483647)/2147483647;

test('early offers reduce rare tier odds and every miss raises the corresponding weight',()=>{
 const sum=o=>o.silver+o.gold+o.prismatic+o.transcendent;
 const base=rules.tierOdds({});
 assert.ok(Math.abs(sum(base)-100)<1e-9);
 assert.ok(Math.abs(base.silver-rules.TIER_ODDS.silver)<1e-9&&Math.abs(base.transcendent-rules.TIER_ODDS.transcendent)<1e-9);
 const early=rules.tierOdds({},false,false,false,true);
 for(const id of ['gold','prismatic','transcendent'])assert.ok(early[id]<base[id],id);
 assert.deepEqual(rules.tierOdds({},true,false,false,true),rules.tierOdds({},true));
 let pity=rules.nextPity({},'silver');
 assert.deepEqual(pity,{gold:1,prismatic:1,transcendent:1});
 assert.ok(rules.tierOdds(pity).gold>base.gold);
 pity=rules.nextPity(pity,'gold');assert.deepEqual(pity,{gold:0,prismatic:2,transcendent:2});
 assert.deepEqual(rules.nextPity(pity,'prismatic'),{gold:1,prismatic:0,transcendent:3});
 const boss=rules.tierOdds({},true);
 assert.equal(boss.silver,0);assert.ok(Math.abs(sum(boss)-100)<1e-9);
 assert.ok(Math.abs(boss.gold-rules.BOSS_ODDS.gold)<1e-9);
 assert.equal(rules.rollOffer([],seeded(1),undefined,{}).tier,'silver');
});
test('long-run tier shares match the plan targets',()=>{
 const random=seeded(9);let pity={},boss={};const n={},b={};
 for(let i=0;i<40000;i++){
  const t=rules.rollOffer([],random,FOUR,pity).tier;n[t]=(n[t]||0)+1;pity=rules.nextPity(pity,t);
  const u=rules.rollOffer([],random,FOUR,boss,1,true);b[u.tier]=(b[u.tier]||0)+1;boss=rules.nextPity(boss,u.tier);assert.ok(u.boss);
 }
 const T=rules.TIER_TARGET;assert.ok(Math.abs(n.gold/40000-T.gold)<.02&&Math.abs(n.prismatic/40000-T.prismatic)<.02&&Math.abs(n.transcendent/40000-T.transcendent)<.015);
 assert.equal(b.silver,undefined,'boss rewards are gold or better');
 assert.ok(Math.abs(b.transcendent/40000-rules.BOSS_TARGET.transcendent)<.02);
});
test('every level-up gives an augment pick',()=>{
 assert.deepEqual([1,2,3,4,5,6,7,8,9,10,11,14].map(l=>rules.offerCount(l)),[1,2,3,4,5,6,7,8,9,10,11,14]);
 assert.equal(rules.offerCount(8,1),9);
 assert.deepEqual([2,4,5,6,7,8,9].map(rules.xpForLevel),[2,4,5,6,7,8,9].map(l=>rules.LEVEL_XP_TABLE[l-1]));
 for(let l=2;l<30;l++)assert.ok(rules.xpForLevel(l+1)>rules.xpForLevel(l),'xp needed keeps rising');
 for(let l=1;l<40;l++){assert.equal(rules.levelForXp(rules.xpForLevel(l)),l);if(l>1)assert.equal(rules.levelForXp(rules.xpForLevel(l)-1),l-1);}
});
const FOUR={skills:['reverse','giant','accel','thrust','dash','slam','turret','twinBlade'],spells:['blink','heal']};
test('an offer always shows OFFER_TOTAL cards, topping up a short tier from the next tiers',()=>{
 const trans=rules.AUGMENTS.filter(a=>a.tier==='transcendent'&&!a.requires&&!a.requiresAll&&!a.needsAugment);
 const owned=trans.slice(1).map(a=>a.id);
 for(let i=0;i<50;i++){
  const random=seeded(100+i),o=rules.rollOffer(owned,()=>i%2?random():.999,FOUR,{},20);
  assert.equal(o.options.length,rules.OFFER_TOTAL,JSON.stringify(o));
  assert.equal(new Set(o.options).size,rules.OFFER_TOTAL);
  assert.ok(o.options.every(id=>!owned.includes(id)));
 }
 const o=rules.rollOffer(owned,()=>.999,FOUR,{},20);
 // The rolled tier leads; the kit's own transcendent skill upgrades can share that pool with trans[0].
 assert.equal(o.tier,'transcendent');
 const first=rules.AUGMENTS.find(a=>a.id===o.options[0]);
 assert.equal(first.tier,'transcendent');assert.ok(!owned.includes(first.id));
 const swapped=rules.rerollOffer(owned,o,1,()=>0,FOUR);
 assert.ok(swapped);assert.notEqual(swapped.options[1],o.options[1]);
 assert.equal(rules.AUGMENTS.find(a=>a.id===swapped.options[1]).tier,rules.AUGMENTS.find(a=>a.id===o.options[1]).tier,'a filled card rerolls within its own tier');
});
test('skill augments are offered only to players who brought that skill',()=>{
 const random=seeded(4),kit={skills:['dash','turret','slam','boomerang'],spells:['ghost','smite']};
 const offered=new Set();
 for(let i=0;i<400;i++)for(const pity of [{},{gold:20},{prismatic:40},{gold:20,prismatic:40}])(rules.rollOffer([],()=>random(),kit,pity)?.options||[]).forEach(id=>offered.add(id));
 for(const id of ['cyclone','duration','reach','pierce','chain','tempest','quake','twin','execute','blinkStrike','wildfire','frenzy','mirror','pursuit'])assert.ok(!offered.has(id),id);
 for(const id of ['momentum','longThrow','turretTwin','aftershock','mirrorDash','pursuitDash'])assert.ok(offered.has(id),id);
 assert.deepEqual(rules.validSkills(['dash','dash','slam','turret']),['dash','slam','turret'],'duplicates are dropped');
 assert.deepEqual(rules.validSkills(['dash','twinBlade','slam','turret']),['dash','twinBlade','slam','turret']);
});
test('skill blades only count for players who brought the skill, with server-owned power',()=>{
 const a=new EnemyArena(()=>0);const e=a.spawn(p(),'charger');e.hp=e.hpmax=500;e.x=0;e.y=110;
 const twin={blade:'twin',sw_angle:Math.PI,sw_r:65,sw_w:40,sw_h:100,power:5,skillState:{twin:true}};
 assert.equal(a.attack(p({sw_angle:0,poses:[twin]}),1000).hits.length,0,'twin blade not brought');
 assert.equal(a.attack(p({sw_angle:0,loadout:['twinBlade','giant','accel','thrust'],poses:[twin]}),1200).hits[0].damage,R(B*SK('twinBlade').damageScale),'power is the 쌍검 split (쌍검 split) whatever the client says');
 const turret={blade:'turret-1',sw_angle:Math.PI,sw_r:65,sw_w:40,sw_h:100};
 const kit=['turret','giant','accel','thrust'];
 e.x=900;e.y=110;
 assert.equal(a.attack(p({sw_angle:0,loadout:kit,poses:[turret]}),1400).hits.length,0,'a turret pose without a position is dropped');
 assert.equal(a.attack(p({sw_angle:0,loadout:kit,poses:[{...turret,x:900,y:0}]}),1600).hits[0].damage,R(B*SK('turret').damageScale),'turret deals its listed share');
});
test('dash slash hits harder and launches the enemy',()=>{
 const a=new EnemyArena(()=>0),player=p({sw_angle:0,skillState:{dash:true}});const e=a.spawn(player,'stalker');e.hp=e.hpmax=500;e.x=0;e.y=-110;
 const hit=a.attack(player,1000).hits[0];assert.equal(hit.damage,R(B*SK('dash').damageScale));
 assert.ok(e.pushVy<-1000&&e.staggerUntil>1000);
 a.lastTime=1000;a.step([{...player,x:0,y:400}],1100);assert.ok(e.y<-150,`flew back to ${e.y}`);
});
test('dash movement hits on both sides at the landing slash width',()=>{
 const a=new EnemyArena(()=>0),dash=SK('dash'),sw_r=65,sw_h=100;
 const width=(25+sw_r+sw_h/2)*Math.sin(dash.sweepHalfAngle);
 const q=p({x:160,loadout:['dash']});
 const place=(x,y)=>{const e=a.spawn(q,'stalker');Object.assign(e,{x,y,r:1,hp:500,hpmax:500});return e;};
 const left=place(80,width-2),right=place(80,2-width),outside=place(80,width+2),landing=place(240,width-2);
 const pose=(from,x,progress)=>({blade:'main',x,y:0,sw_angle:-Math.PI/2,sw_r:sw_r+dash.lungeReach*Math.sin(progress*Math.PI),sw_w:40,sw_h,skillState:{dash:true},dashPath:{x:from,y:0,progress,token:500}});
 const first=a.attack({...q,poses:[pose(0,160,.5)]},1000).hits;
 assert.deepEqual(first.map(h=>h.id).sort(),[left.id,right.id].sort());
 assert.ok(first.every(h=>h.damage===R(B*dash.damageScale)));
 left.x=240;right.x=240;
 const last=a.attack({...q,x:320,poses:[pose(160,320,1)]},1100).hits;
 assert.deepEqual(last.map(h=>h.id),[landing.id]);
 assert.equal(outside.hp,500);
});
test('slam needs the skill, respects its cooldown, pushes enemies, and two aftershocks use the original impact position',()=>{
 const a=new EnemyArena(()=>0);const e=a.spawn(p(),'charger');e.hp=e.hpmax=500;e.x=100;e.y=0;
 const slam={kind:'slam',x:0,y:0},kit=['slam','giant','accel','thrust'];
 assert.ok(!a.attack(p({bursts:[slam]}),1000).hits.some(h=>h.burst),'not brought');
 const r=a.attack(p({loadout:kit,bursts:[slam]}),1200);
 assert.ok(r.hits.some(h=>h.burst==='slam'));assert.equal(r.hits.find(h=>h.id===e.id).damage,R(B*SK('slam').power));assert.ok(e.pushVx>500);
 assert.ok(!a.attack(p({loadout:kit,bursts:[slam]}),2000).hits.some(h=>h.burst),'cooldown');
 assert.ok(!a.attack(p({loadout:kit,bursts:[{kind:'aftershock',x:0,y:0}]}),2200).hits.some(h=>h.burst),'aftershock needs the augment');
 const b=new EnemyArena(()=>0),q=p({loadout:kit,augments:['aftershock']});
 b.attack({...q,bursts:[slam]},1000);
 assert.ok(b.attack({...q,bursts:[{kind:'aftershock',x:0,y:0}]},1600).hits.some(h=>h.burst==='aftershock'));
 assert.ok(!b.attack({...q,bursts:[{kind:'aftershock',x:0,y:0}]},1800).hits.some(h=>h.burst),'second is still pending');
 const second=b.attack({...q,x:500,bursts:[{kind:'aftershock',x:30,y:0},{kind:'aftershock',x:0,y:0}]},2200);
 assert.deepEqual(second.hits.filter(h=>h.burst==='aftershock').map(h=>h.x),[0]);
 assert.ok(!b.attack({...q,bursts:[{kind:'aftershock',x:0,y:0}]},2300).hits.some(h=>h.burst),'only twice');
});
test('ignite burns struck enemies each second, and wildfire spreads it on death',()=>{
 const a=new EnemyArena(()=>0),player=p({sw_angle:0,spells:['ignite','heal'],augments:['wildfire']});
 const e=a.spawn(player,'charger'),near=a.spawn(player,'charger');e.hp=e.hpmax=500;e.x=0;e.y=-110;near.hp=near.hpmax=500;near.x=900;near.y=900;
 a.castSpell(player,'ignite',1000);
 a.attack(player,1000);assert.equal(e.hp,500-B);assert.equal(e.burnUntil,1000+SP('ignite').burnMs);
 a.lastTime=1900;a.step([{...player,x:0,y:-3000}],2000);
 assert.equal(e.hp,500-B-R(B*SP('ignite').burnPower),'burn tick');
 a.attack(player,2100); // drain rewards
 e.hp=1;near.x=e.x+60;near.y=e.y;a.lastTime=2900;a.step([{...player,x:0,y:-3000}],3000);
 assert.ok(near.burnUntil>3000,'wildfire spread');
 const r=a.attack({...player,sw_angle:Math.PI},3100);assert.ok(r.hits.some(h=>h.burn&&h.killed));
});
test('exhaust slows nearby enemies and softens their hits; smite strikes the nearest',()=>{
 const a=new EnemyArena(()=>0),player=p();const e=a.spawn(player,'stalker'),far=a.spawn(player,'stalker');
 e.x=200;e.y=0;far.x=1000;far.y=0;e.hp=e.hpmax=500;
 a.castSpell(player,'exhaust',1000);
 assert.equal(e.exhaustUntil,4000);assert.ok(!far.exhaustUntil);
 assert.equal(a.outgoing(e,20,1500),R(20*SP('exhaust').damageScale));assert.equal(a.outgoing(far,20,1500),20);
 a.castSpell({...player,lv:3},'smite',1000);
 assert.equal(e.hp,420);assert.equal(far.hp,far.hpmax);
 assert.ok(a.attack({...player,sw_angle:Math.PI},1100).hits.some(h=>h.smite));
});
test('prismatics: storm blades, storm lord bolts, chain reaction and vampire lord',()=>{
 const a=new EnemyArena(()=>0);a.nextSpawn=Infinity;a.startedAt=0;
 const storm={blade:'storm-0',sw_angle:Math.PI,sw_r:65,sw_w:40,sw_h:100};
 const e=a.spawn(p(),'charger');e.hp=e.hpmax=500;e.x=0;e.y=110;
 assert.equal(a.attack(p({sw_angle:0,poses:[storm]}),1000).hits.length,0,'needs bladeStorm');
 assert.equal(a.attack(p({sw_angle:0,augments:['bladeStorm'],poses:[storm]}),1200).hits[0].damage,10);
 // Storm lord strikes the three nearest every 1.5 seconds.
 const b=new EnemyArena(()=>0);b.nextSpawn=Infinity;b.startedAt=0;const lord=p({augments:['stormLord']});
 const foes=[0,1,2,3].map(i=>{const f=b.spawn(lord,'charger');f.hp=f.hpmax=500;f.x=100+i*60;f.y=0;return f;});
 b.step([lord],1000);assert.deepEqual(foes.map(f=>f.hp),[492,492,492,500]);
 b.step([lord],1500);assert.equal(foes[0].hp,492,'cooldown');
 b.step([lord],2500);assert.equal(foes[0].hp,484,'fires again at 1.5s');
 // Chain reaction: a kill explodes (200%); its kills explode once more at 100%, then stop.
 const c=new EnemyArena(()=>0);c.nextSpawn=Infinity;const boom=p({sw_angle:0,augments:['chainReaction']});
 const first=c.spawn(boom,'stalker'),second=c.spawn(boom,'stalker'),third=c.spawn(boom,'stalker');
 first.x=0;first.y=-110;first.hp=1;second.x=0;second.y=-220;second.hp=5;third.x=0;third.y=-330;third.hp=500;third.hpmax=500;
 const r=c.attack(boom,1000);assert.equal(second.hp,0);assert.equal(third.hp,495);assert.ok(c.orbs.reduce((s,o)=>s+o.xp,0)>=first.xp+second.xp);
 // Vampire lord heals 1% of all damage dealt (uncapped).
 const d=new EnemyArena(()=>0);d.nextSpawn=Infinity;const vamp=p({sw_angle:0,lv:81,augments:['vampLord']});
 const target=d.spawn(vamp,'charger');target.hp=target.hpmax=5000;target.x=0;target.y=-110;
 assert.equal(d.attack(vamp,1000).heal,Math.round(rules.stats(vamp.lv,[]).damage*V.vampLord.lifesteal));
 // Non-sword damage (skills, procs) credited to the knight counts too.
 d.damageEnemy(target,1000,String(vamp._id));assert.equal(d.attack({...vamp,sw_angle:Math.PI},1100).heal,10);
});

test('turret skills use turretCommand skillPower damage, including thrust, dash and copied blades',()=>{
 for (const [skillState,blade,expected] of [[{thrust:true},'turret-1','thrust'],[{dash:true},'turret-1','dash'],[{giant:true},'turret-1','giant'],[{twin:true},'turret-1/twin','twinBlade'],[{},'turret-1/boomerang','boomerang']].map(([a,b,id])=>[a,b,R(B*SK(id).damageScale*(['thrust','dash','giant'].includes(id)?V.turretCommand.skillPower:1))])) {
  const a=new EnemyArena(()=>0),q=p({sw_angle:0,loadout:['turret','thrust','twinBlade','boomerang'],augments:['turretCommand'],skillState});
  const e=a.spawn(q,'stalker');e.hp=e.hpmax=500;e.x=900;e.y=110;
  q.poses=[{blade,x:900,y:0,sw_angle:Math.PI,sw_r:65,sw_w:40,sw_h:100,power:999}];
  assert.ok(Math.abs(a.attack(q,1000).hits.find(h=>h.id===e.id).damage-expected)<=1,blade);
  if(skillState.dash)assert.ok(e.pushVy>1000);
 }
 const a=new EnemyArena(()=>0),q=p({sw_angle:0,loadout:['turret','thrust','giant','accel']});
 const e=a.spawn(q,'stalker');e.x=900;e.y=110;
 for(const blade of ['turret-1/twin','turret-1/turret-2','turret-1/main','turret-1/boomerang']) {
  assert.equal(a.attack({...q,poses:[{blade,x:900,y:0,sw_angle:Math.PI,sw_r:65,sw_w:40,sw_h:100}]},1000+a.attackSerial*200).hits.length,0,blade);
 }
});

test('without 분신 지휘 a turret only swings its own sword',()=>{
 const pose=(blade,extra={})=>({blade,x:900,y:0,sw_angle:Math.PI,sw_r:65,sw_w:40,sw_h:100,...extra});
 const hitOf=(blade,extra)=>{
  const a=new EnemyArena(()=>0),q=p({sw_angle:0,loadout:['turret','giant','twinBlade','slam']});a.nextSpawn=Infinity;
  const e=a.spawn(q,'stalker');e.hp=e.hpmax=500;e.x=900;e.y=110;
  return a.attack({...q,poses:[pose(blade,extra)]},1000).hits.find(h=>h.id===e.id);
 };
 assert.equal(hitOf('turret-1').damage,B,'plain 100% sword');
 assert.equal(hitOf('turret-1',{skillState:{giant:true}}).damage,B,'skill states are ignored');
 assert.equal(hitOf('turret-1/twin'),undefined,'copied blades need 분신 지휘');
 const a=new EnemyArena(()=>0),q=p({sw_angle:0,loadout:['turret','slam']});a.nextSpawn=Infinity;
 const e=a.spawn(q,'stalker');e.x=1000;e.y=0;e.hp=e.hpmax=500;
 a.attack({...q,poses:[pose('turret-1')],bursts:[{kind:'slam',x:900,y:0,source:'turret-1'}]},1000);
 assert.equal(e.hp,500,'turret slams need 분신 지휘');
});

test('two turrets slam and aftershock independently at their origins with server cooldowns',()=>{
 const a=new EnemyArena(()=>0),q=p({sw_angle:0,loadout:['turret','slam','thrust','dash'],augments:['aftershock','turretTwin','turretCommand']});
 const pose=(id,x)=>({blade:`turret-${id}`,x,y:0,sw_angle:0,sw_r:65,sw_w:40,sw_h:100});
 q.poses=[pose(1,900),pose(2,1400)];
 const foes=[100,1000,1500].map(x=>{const e=a.spawn(q,'stalker');e.x=x;e.y=0;e.hp=e.hpmax=500;return e;});
 const bursts=[{kind:'slam',x:0,y:0},{kind:'slam',x:900,y:0,source:'turret-1'},{kind:'slam',x:1400,y:0,source:'turret-2'}];
 a.attack({...q,bursts},1000);assert.deepEqual(foes.map(e=>e.hp),[475,475,475]);
 a.attack({...q,bursts},1200);assert.deepEqual(foes.map(e=>e.hp),[475,475,475],'repeats blocked per caster');
 const after=bursts.map(b=>({...b,kind:'aftershock'}));
 a.attack({...q,bursts:after},1600);assert.deepEqual(foes.map(e=>e.hp),[467,467,467]);
 a.attack({...q,bursts:after},2200);assert.deepEqual(foes.map(e=>e.hp),[459,459,459]);
 a.attack({...q,bursts:after},2300);assert.deepEqual(foes.map(e=>e.hp),[459,459,459],'aftershock only twice');
 const b=new EnemyArena(()=>0);
 assert.equal(b.attack({...q,bursts:[{kind:'slam',source:'turret-3',x:900,y:0}]},1000).hits.length,0,'missing turret');
 assert.equal(b.attack({...q,bursts:[{kind:'slam',source:'turret-1',x:1000,y:0}]},1200).hits.length,0,'incorrect origin');
 assert.ok(b.attack({...q,bursts:[bursts[1]]},1400).hits.some(h=>h.burst==='slam'),'invalid burst did not spend cooldown');
});

test('thrust hits the same tip target once on each leg, even in a batched packet after the skill ends',()=>{
 const a=new EnemyArena(()=>0),q=p({sw_angle:Math.PI,loadout:['thrust','giant','accel','dash']});
 const e=a.spawn(q,'charger',1000,{x:0,y:290});e.hp=e.hpmax=500;
 const pose=leg=>({blade:'main',sw_angle:Math.PI,sw_r:220,sw_w:40,sw_h:100,thrustToken:1,thrustPhase:leg});
 const result=a.attack({...q,poses:[pose('out'),pose('return')]},1000);
 assert.deepEqual(result.hits.filter(h=>h.id===e.id).map(h=>h.damage),[R(B*SK('thrust').damageScale),R(B*SK('thrust').damageScale)]);
 assert.equal(e.hp,500-2*R(B*SK('thrust').damageScale));assert.equal(e.stunUntil,1000+SK('thrust').stunMs);
 assert.equal(a.attack({...q,poses:[pose('out'),pose('return')]},1100).hits.length,0,'each leg hits at most once');
 a.nextSpawn=Infinity;a.lastTime=1000;a.step([q],1150);assert.equal(e.y,290,'stun stops the charging AI');
});

test('a missed thrust leg does not consume its hit before the blade reaches the enemy',()=>{
 const a=new EnemyArena(()=>0),q=p({loadout:['thrust','giant','accel','dash']});
 const e=a.spawn(q,'charger',1000,{x:0,y:290});e.hp=500;
 const pose={blade:'main',sw_angle:Math.PI,sw_r:65,sw_w:40,sw_h:100,thrustToken:1,thrustPhase:'out'};
 assert.equal(a.attack({...q,poses:[pose]},1000).hits.length,0);
 assert.equal(a.attack({...q,poses:[{...pose,sw_r:220}]},1050).hits.filter(h=>h.id===e.id).length,1);
});

test('dash grants server immunity through the dash and 400ms afterward, without accepting immediate recasts',()=>{
 const a=new EnemyArena(()=>0),q=p({loadout:['dash','giant','accel','thrust']});
 const cast={kind:'cast',id:'dash',x:0,y:0,ox:0,oy:0,dx:1,dy:0};
 a.attack({...q,bursts:[cast]},1000);
 assert.equal(a.tryHit(q._id,'enemy',1659),false);
 a.attack({...q,bursts:[cast]},1500);
 assert.equal(a.tryHit(q._id,'enemy',1661),true);
});

test('slam reaches farther, interrupts a charger, and applies three seconds of half-speed movement',()=>{
 const a=new EnemyArena(()=>0),q=p({loadout:['slam','giant','accel','thrust']});a.nextSpawn=Infinity;a.lastTime=1000;
 const e=a.spawn(q,'charger',1000,{x:240,y:0});e.hp=500;e.phase='charge';e.phaseUntil=2000;e.aimX=-1;e.aimY=0;e.chargeEndX=-46;e.chargeEndY=0;
 a.attack({...q,sw_angle:Math.PI,bursts:[{kind:'slam',x:0,y:0}]},1000);
 assert.equal(e.hp,475);assert.equal(e.skSlow,.5);assert.equal(e.skSlowUntil,4000);assert.ok(e.pushVx>=1000);
 a.step([q],1050);assert.equal(e.phase,'recover');assert.ok(e.x>240,'charge follows the knockback');
});

test('turret main swords inherit tip and main-hit augment hooks and keep their own cast buffs',()=>{
 const a=new EnemyArena(()=>0),q=p({sw_angle:0,loadout:['turret','thrust','giant','accel'],augments:['tip','frostlet','turretCommand']});
 const e=a.spawn(q,'charger',1000,{x:900,y:130});e.hp=500;
 const pose={blade:'turret-1',x:900,y:0,sw_angle:Math.PI,sw_r:65,sw_w:40,sw_h:100,skillState:{giant:true}};
 const hit=a.attack({...q,poses:[pose]},1000).hits.find(h=>h.id===e.id);
 assert.equal(hit.damage,20,'100% x giant 1.33 x tip 1.5');assert.equal(e.skSlow,.8);assert.ok(e.pushVy>0);
});

test('turret copies cast expansion skills with their exclusive augments at the turret position',()=>{
 const a=new EnemyArena(()=>0),q=p({sw_angle:0,loadout:['turret','iaido','giant','accel'],augments:['horizon','turretCommand']});a.nextSpawn=Infinity;a.lastTime=1000;
 const pose={blade:'turret-1',x:900,y:0,sw_angle:0,sw_r:65,sw_w:40,sw_h:100};
 const burst={kind:'cast',id:'iaido',x:900,y:0,ox:900,oy:0,dx:1,dy:0,source:'turret-1'};
 a.attack({...q,poses:[pose],bursts:[burst]},1000);
 const zones=a.zones.filter(z=>z.skill==='iaido');
 assert.ok(zones.length>=1&&zones.every(z=>z.len===640),'exclusive augment patches the slash');
 assert.ok(zones.every(z=>z.x===900&&z.base===10),'all effects originate at the turret and deal 100%');
 const count=a.zones.length;a.attack({...q,poses:[pose],bursts:[burst]},1050);assert.equal(a.zones.length,count,'turret cooldown enforced');
});
test('offer sizes follow the combined kit and each acquisition includes an eligible same-tier augment',()=>{
 const skills=['reverse','giant','accel','thrust'],spells=['blink','heal'];
 const cases=[
  [[],[],0,3],[[],['blink'],0,3],[['thrust'],['blink'],0,3],
  [skills.slice(0,3),[],1,2],[skills,[],2,1],
  [skills,['blink'],2,1],[skills.slice(0,3),spells,2,1],[skills,spells,3,0],
 ];
 for(const [heldSkills,heldSpells,general,learn] of cases){
  const kit={skills:heldSkills,spells:heldSpells};
  assert.equal(rules.rollOffer([],()=>0,kit,{},5,true).options.length,4);
  for(const roll of [0,.65,.9,.999]){
   let first=true;
   const random=()=>{if(first){first=false;return roll;}return 0;};
   const offer=rules.rollOffer([],random,kit,{},5);
   assert.equal(offer.options.length,general+learn);
   assert.equal(new Set(offer.options).size,offer.options.length);
   const pairs=Object.entries(offer.acquisitions);
   assert.equal(pairs.length,learn);
   assert.equal(new Set(pairs.map(([,ability])=>ability)).size,learn);
   for(const [id,ability] of pairs){
    const augment=rules.AUGMENTS.find(a=>a.id===id);
    assert.equal(augment.tier,offer.tier);
    assert.ok(![...heldSkills,...heldSpells].includes(ability));
    assert.ok(rules.offerOptionAvailable([],kit,id,ability));
   }
  }
 }
 const kit={skills:[],spells:[]};
 const offer=rules.rollOffer([],()=>.65,kit,{},5);
 const at=offer.options.findIndex(id=>offer.acquisitions[id]);
 const next=rules.rerollOffer([],offer,at,()=>0,kit);
 assert.ok(next&&next.acquisitions[next.options[at]]);
 assert.ok(!next.acquisitions[offer.options[at]]);
 assert.equal(rules.AUGMENTS.find(a=>a.id===next.options[at]).tier,offer.tier);
});
test('skill slot augments retain their caps, and upgrades per skill stop at three',()=>{
 const full={skills:['reverse','giant','accel','thrust'],spells:['blink','heal']};
 assert.equal(rules.skillCap([]),4);assert.equal(rules.skillCap(['skillSlots6']),6);assert.equal(rules.skillCap(['skillSlots6','skillSlots8']),8);
 assert.deepEqual(rules.learnedSkills([],['learn_thrust','haste','learn_dash']),['thrust','dash']);
 const owned=['xQ02','thrustPierce','execute','pursuit'].filter(id=>rules.upgradeTargets(rules.AUGMENTS.find(a=>a.id===id)).includes('thrust')).slice(0,3);
 assert.equal(owned.length,3);
 const seen=new Set();
 for(let i=0;i<300;i++)for(const pity of [{},{gold:20}])(rules.rollOffer(owned,seeded(900+i),full,pity,5)?.options||[]).forEach(id=>seen.add(id));
 assert.ok(!seen.has('twin')&&!seen.has('reach'),'a skill with 3 upgrades gets no more');
});
