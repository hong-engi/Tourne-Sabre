const {test}=require('node:test');const assert=require('node:assert/strict');
const {EnemyArena}=require('./enemies');
const {canChoose,resolveDamage,stats}=require('../../../frontend/src/gameRules');
const GR=require('../../../frontend/src/gameRules');const V=GR.AUGMENT_VALS,SK=id=>GR.SKILLS.find(s=>s.id===id),SP=id=>GR.SPELLS.find(s=>s.id===id);
const B=stats(1,[]).damage,R=Math.round,RV=R(B*SK('reverse').damageScale);
const p=()=>({_id:'p',x:0,y:0,r:25,hp:100,lv:1,sw_angle:0,sw_r:65,sw_w:40,sw_h:100,augments:[],loadout:['reverse','giant','accel','thrust']});
test('tip and knockback affect server-confirmed damage and enemy position',()=>{
 const a=new EnemyArena(()=>0),player={...p(),augments:['tip','knockback']};const e=a.spawn(player,'charger');e.x=0;e.y=-130;
 const r=a.attack(player,1000);assert.equal(r.hits[0].damage,R(B*V.tip.damage),'tip +50%');assert.ok(e.pushVy<0&&e.staggerUntil>1000);
});
test('weight pushes each enemy independently and waits between pushes on the same enemy',()=>{
 const a=new EnemyArena(()=>0),player={...p(),augments:['knockback']};
 const first=a.spawn(player,'stalker');first.x=0;first.y=-90;first.hp=500;
 const swing={...player,poses:[{sw_angle:Math.PI,sw_r:65,sw_w:40,sw_h:100},{sw_angle:0,sw_r:65,sw_w:40,sw_h:100}]};
 a.attack(swing,1000);
 const push=first.pushVy;
 // Every plain sword hit also nudges a little; weight adds its push on top.
 const b=new EnemyArena(()=>0),plain=b.spawn(p(),'stalker');plain.x=0;plain.y=-90;plain.hp=500;
 b.attack({...p(),poses:swing.poses},1000);const nudge=plain.pushVy;
 assert.ok(nudge<0&&Math.abs(nudge)<Math.abs(push));
 const second=a.spawn(player,'stalker');second.x=0;second.y=-90;second.hp=500;
 assert.equal(a.attack(swing,1250).hits.filter(h=>h.damage).length,2);
 assert.equal(first.pushVy,push+nudge);
 assert.equal(second.pushVy,push);
 a.attack(swing,3000);
 assert.equal(first.pushVy,push*2+nudge);
 assert.equal(second.pushVy,push+nudge);
});
test('heavy critical chance is rolled once per sword strike (5% chance, +13% crit damage)',()=>{
 const rolls=[.11,.03,.03],a=new EnemyArena(()=>rolls.shift()??1),player={...p(),augments:['heavyCrit']};
 const e=a.spawn(player,'charger');e.x=0;e.y=-90;e.hp=500;
 rolls.splice(0,rolls.length,.11,.03,.03);
 const swing={...player,poses:[{sw_angle:Math.PI,sw_r:65,sw_w:40,sw_h:100},{sw_angle:0,sw_r:65,sw_w:40,sw_h:100}]};
 assert.equal(a.attack(swing,1000).hits[0].damage,10);
 assert.equal(a.attack(swing,1250).hits[0].damage,Math.round(10*(2+require('../../../frontend/src/gameRules').AUGMENT_VALS.heavyCrit.critDamage)));
 assert.equal(a.attack(swing,1600).hits[0].damage,Math.round(10*(2+require('../../../frontend/src/gameRules').AUGMENT_VALS.heavyCrit.critDamage)));
});
test('reversal bonus applies to five hits; a new Q token refreshes it',()=>{
 const a=new EnemyArena(()=>0),player={...p(),augments:['reverse'],skillState:{reverseToken:1}};const e=a.spawn(player,'charger');e.hp=500;e.x=0;e.y=-90;
 const swing={...player,poses:[{sw_angle:Math.PI,sw_r:65,sw_w:40,sw_h:100},{sw_angle:0,sw_r:65,sw_w:40,sw_h:100}]};
 for(let i=0;i<5;i++)assert.equal(a.attack(swing,1000+i*250).hits[0].damage,RV);
 assert.equal(a.attack(swing,2300).hits[0].damage,B);
 swing.skillState.reverseToken=2;assert.equal(a.attack(swing,2600).hits[0].damage,RV);
});
test('the server applies 팽이 charge and 회오리 베기 damage to a reverse hit',()=>{
 const damage=(augments,skillState)=>{
  const a=new EnemyArena(()=>0),player={...p(),augments,loadout:['reverse','giant','accel','thrust']};
  const e=a.spawn(player,'charger');e.hp=e.hpmax=500;e.x=0;e.y=-90;
  const pose={blade:'main',sw_angle:0,sw_r:65,sw_w:40,sw_h:100,skillState};
  return a.attack({...player,poses:[pose]},1000).hits[0].damage;
 };
 assert.equal(damage(['top'],{top:1}),R(B*(1+V.top.bonus)));
 assert.equal(damage(['cyclone'],{whirl:true}),R(B*SK('reverse').damageScale*V.cyclone.damage),'reverse ×1.5 × cyclone ×1.25');
 assert.equal(damage(['cyclone'],{whirl:false}),B);
 assert.equal(damage(['cyclone'],{whirl:true,thrust:true}),R(B*SK('thrust').damageScale));
 assert.equal(damage(['top','cyclone'],{top:1,whirl:true}),R(B*SK('reverse').damageScale*V.cyclone.damage*(1+V.top.bonus)));
});
test('ignite burns targets hit by whirl, reverse and thrust sword poses',()=>{
 for (const skillState of [{whirl:true},{whirl:true,reverseToken:1},{thrust:true}]) {
  const a=new EnemyArena(()=>0),player={...p(),loadout:['reverse','thrust','giant','accel'],skillState};
  const e=a.spawn(player,'charger');e.x=0;e.y=-90;e.hp=500;
  a.castSpell(player,'ignite',1000);
  const swing={...player,poses:[{sw_angle:Math.PI,sw_r:65,sw_w:40,sw_h:100,skillState},{sw_angle:0,sw_r:65,sw_w:40,sw_h:100,skillState}]};
  a.attack(swing,1100);
  assert.ok(e.burnUntil>1100,JSON.stringify(skillState));
  assert.equal(e.burnDamage,B*SP('ignite').burnPower,'ignite deals 60% of base attack damage per second');
 }
});
test('shockwave hits nearby targets and loot grants shield on confirmed kills',()=>{
 const a=new EnemyArena(()=>0),player={...p(),augments:['quake','spoils'],skillState:{giant:true}};
 const e=a.spawn(player,'stalker'),other=a.spawn(player,'stalker');e.x=0;e.y=-130;e.hp=1;other.x=65;other.y=-130;
 const r=a.attack(player,1000);assert.equal(r.shieldGained,R(stats(1,player.augments).hpmax*V.spoils.shield),"1% of max health");assert.ok(r.hits.some(h=>h.shock));assert.ok(r.hits.some(h=>h.shockwave));
});
test('selection keeps the room but pauses attacks and AI against that player',()=>{
 const a=new EnemyArena(()=>0),player=p();a.step([player],1000);const before=a.snapshot();
 player.choosingAugment=true;assert.deepEqual(a.step([player],1100),[]);assert.equal(a.enemies.length,before.length);
 assert.deepEqual(a.attack(player,1200),{hits:[],xp:0});
 assert.equal(resolveDamage({...player,hp:5},50,1200).hp,5);
});
test('variant taming keeps three owner-bound allies and ignores their own kills',()=>{
 const arena=new EnemyArena(()=>.5),player={...p(),augments:['anomalyTamer']};
 arena.playerInfo.set('p',player);
 const killVariant=(kind,now,flags)=>{
  const e=arena.spawn(player,'charger',now,{x:0,y:-120});
  if(kind==='big')arena.makeBig(e,1);
  else arena.applyVariant(e,kind,now);
  arena.damageEnemy(e,e.hp,'p',{flags},now);
  return e;
 };
 killVariant('swift',1000);
 const fire=killVariant('fire',1100);
 killVariant('big',1200);
 killVariant('frost',1300);
 let rows=arena.state(1300).tamedVariants;
 assert.equal(rows.length,3);
 assert.ok(rows.every(a=>a.owner==='p'&&a.tamed));
 assert.ok(rows.some(a=>a.big));
 assert.equal(rows.find(a=>a.variant==='fire').hpmax,Math.round(fire.hpmax*V.anomalyTamer.hpScale));
 killVariant('rift',1400,{aug:'anomalyTamer'});
 assert.deepEqual(arena.state(1400).tamedVariants.map(a=>a.id),rows.map(a=>a.id));
 const ally=arena.tamedVariantTargets(1400).find(a=>a.variant==='fire');
 arena.damageTamedVariant(ally,1,1400);
 assert.equal(arena.state(1400).tamedVariants.find(a=>a.id===ally.id).hp,ally.hpmax-1);
 rows=arena.state(1300+V.anomalyTamer.durationMs).tamedVariants;
 assert.equal(rows.length,0);
});
test('offers are one rarity, OFFER_TOTAL distinct choices, and only offered augments can be taken',()=>{
 const {rollOffer,rerollOffer,AUGMENTS,OFFER_TOTAL}=require('../../../frontend/src/gameRules');
 let seed=1;const random=()=>(seed=(seed*16807)%2147483647)/2147483647;
 for(let i=0;i<50;i++){
  const offer=rollOffer([],random,{skills:['reverse','giant','accel','thrust'],spells:['blink','heal']});
  assert.equal(offer.options.length,OFFER_TOTAL);assert.equal(new Set(offer.options).size,OFFER_TOTAL);
  assert.ok(offer.options.every(id=>AUGMENTS.find(a=>a.id===id).tier===offer.tier));
  // Rerolling one card swaps only that card, once.
  const next=rerollOffer([],offer,1,random);
  assert.equal(next.tier,offer.tier);assert.equal(next.options[0],offer.options[0]);assert.deepEqual(next.options.filter((_,k)=>k!==1),offer.options.filter((_,k)=>k!==1));
  assert.ok(!offer.options.includes(next.options[1]));assert.equal(AUGMENTS.find(a=>a.id===next.options[1]).tier,offer.tier);
  assert.deepEqual(next.rerolled,offer.options.map((_,k)=>k===1));
  assert.equal(rerollOffer([],next,1,random),null,'each card rerolls once');
  const last=rerollOffer([],rerollOffer([],next,0,random),2,random);
  assert.ok(last.rerolled.slice(0,3).every(Boolean));
  assert.ok(!last.options.includes(offer.options[1])&&!last.options.includes(offer.options[0]),'rerolled-away cards do not come back');
  assert.equal(new Set(last.options).size,OFFER_TOTAL);
 }
 const offer={tier:'gold',options:['thorns','tip','chain']};
 assert.equal(canChoose([],3,'thorns',offer),true);
 assert.equal(canChoose([],3,'vampire',offer),false,'not offered');
 assert.equal(canChoose(Array(GR.offerCount(1)).fill('armor'),1,'thorns',offer),false,'no pick left at this level');
 assert.equal(canChoose(['armor','armor','armor'],8,'armor',{tier:'silver',options:['armor']}),false,'max rank');
});
test('thorns cut body hits by 80% and hit back with 75% of attack power',()=>{
 const bare=new EnemyArena(()=>0),plain={...p()};bare.nextSpawn=Infinity;
 const b=bare.spawn(plain,'charger');b.hp=b.hpmax=500;b.x=50;b.y=0;
 const full=bare.step([plain],1000)[0].amount;
 for(const lv of [1,11]){
  const a=new EnemyArena(()=>0),player={...p(),lv,augments:['thorns']};a.nextSpawn=Infinity;
  const e=a.spawn(player,'charger');e.hp=e.hpmax=500;e.x=50;e.y=0;
  const events=a.step([player],1000);
  const reflected=Math.round(stats(lv,player.augments).damage*require('../../../frontend/src/gameRules').AUGMENT_VALS.thorns.power);
  assert.equal(events.length,1);assert.equal(e.hp,500-reflected);
  if(lv===1)assert.equal(events[0].amount,Math.max(1,Math.round(full*V.thorns.contactTaken)),'80% less body damage');
  assert.equal(resolveDamage({...player,hp:100},events[0].amount,1000).hp,100-events[0].amount);
  const r=a.attack({...player,sw_angle:Math.PI},1100);
  assert.ok(r.hits.some(h=>h.thorns&&h.damage===reflected));
 }
});
test('upgrade prerequisites and the sword critical threshold apply to rerolls',()=>{
 const {AUGMENTS,rerollOffer}=require('../../../frontend/src/gameRules');
 const reroll=(id,owned)=>{
  const {tier}=AUGMENTS.find(a=>a.id===id);
  const [first,...seen]=AUGMENTS.filter(a=>a.tier===tier&&a.id!==id).map(a=>a.id);
  return rerollOffer(owned,{tier,options:[first],seen},0,()=>0)?.options[0];
 };
 assert.equal(reroll('thornBastion',[]),undefined);
 assert.equal(reroll('thornBastion',['thorns']),'thornBastion');
 assert.equal(reroll('orbVolley',['orb']),undefined);
 assert.equal(reroll('orbVolley',['orb','orbPrism']),'orbVolley');
 assert.equal(reroll('critConversion',['critEdge','heavyCrit','keenEye','keenEye']),undefined);
 assert.equal(reroll('critConversion',['critEdge','critShock']),'critConversion');
});
test('critical conversion transfers the sword roll to skill damage without doubling the sword chance',()=>{
 const a=new EnemyArena(()=>1),base={...p(),augments:['critEdge','critLord','heavyCrit']};
 const enemy=a.spawn(base,'charger');enemy.x=0;enemy.y=-100;enemy.hp=500;
 a.attack({...base,sw_angle:Math.PI},1000);
 a.random=()=>.2;
 a.damageEnemy(enemy,10,'p',{},1100);
 assert.equal(enemy.hp,490);
 const player={...base,augments:[...base.augments,'critConversion']};
 a.attack({...player,sw_angle:Math.PI},1200);
 a.damageEnemy(enemy,10,'p',{},1300);
 assert.equal(enemy.hp,490-R(10*GR.modifiers(player.augments).critDamage));
 a.random=()=>.65;
 const hit=a.attack(player,1400).hits.filter(h=>h.damage).at(-1);
 assert.equal(hit.damage,10);
 assert.equal(hit.crit,undefined);
});
test('thorn bastion replaces the return damage and adds outward shove only on contact',()=>{
 const run=upgraded=>{
  const a=new EnemyArena(()=>1);
  const player={...p(),augments:upgraded?['thorns','thornBastion']:['thorns']};
  const e=a.spawn(player,'charger');e.hp=e.hpmax=500;e.contact=40;e.x=50;e.y=0;
  const [incoming]=a.resolveContacts([player],1000);
  assert.equal(incoming.amount,R(e.contact*(upgraded?V.thornBastion:V.thorns).contactTaken));
  assert.equal(e.hp,500-R(B*(upgraded?V.thornBastion:V.thorns).power));
  return e.pushVx;
 };
 assert.ok(run(true)>run(false));
});
test('stacked augments respect pick limits and multiply the full sword length',()=>{
 const {modifiers,canChoose}=require('../../../frontend/src/gameRules');
 const many=n=>Array(n).fill('haste');
 assert.ok(Math.abs(modifiers(many(3)).hasteCooldown-(1-V.haste.cooldownCut)**3)<1e-9,'each copy multiplies by the haste cut');
 assert.ok(Math.abs(modifiers(many(10)).hasteCooldown-(1-V.haste.cooldownCut)**10)<1e-9,'no 60% cooldown cap: multiplies freely');
 // haste+perpetual also reach the 시간술사 synergy, so compare against a pair that has it too.
 assert.ok(Math.abs(modifiers(many(3).concat(['perpetual'])).hasteCooldown-modifiers(['haste','perpetual']).hasteCooldown*(1-V.haste.cooldownCut)**2)<1e-9,'perpetual multiplies too');
 assert.equal(modifiers(['colossus']).length,V.colossus.lengthScale);
 assert.equal(modifiers(['titanForm']).length,V.titanForm.lengthScale);
 // The titan synergy adds its own flat bonus, so check the scale multiplies the whole flat sum.
 const big=modifiers(['titanForm','colossus','length','length','length']);
 assert.ok(Math.abs(big.lengthScale-V.titanForm.lengthScale*V.colossus.lengthScale)<1e-9);
 assert.ok(big.lengthFlat>=3*V.length.length-1e-9,'three length stacks all count');
 assert.ok(Math.abs(big.length-(1+big.lengthFlat)*big.lengthScale)<1e-9,'length bonuses combine past the old cap');
 assert.equal(canChoose(Array(2).fill('length'),18,'length',{tier:'silver',options:['length']}),true);
 assert.equal(canChoose(Array(3).fill('length'),18,'length',{tier:'silver',options:['length']}),true,'length stacks to 99');
 assert.equal(canChoose(Array(2).fill('reach'),18,'reach',{tier:'silver',options:['reach']}),false,'reach stack max 2');
 assert.equal(modifiers(['reach','reach','reach','pierce','pierce','twin']).thrustCharges,1,'skills no longer have charges');
 assert.equal(canChoose(['tip'],6,'tip',{tier:'gold',options:['tip']}),false,'unique augments stay single');
});
test('tip bonus also applies to the tip of extra swords orbiting the player',()=>{
 const a=new EnemyArena(()=>0),player=p();const e=a.spawn(player,'charger');e.hp=e.hpmax=500;e.x=0;e.y=110;
 const back={blade:'back',sw_angle:Math.PI,sw_r:40,sw_w:30,sw_h:60,power:.6};
 assert.equal(a.attack({...player,augments:['doubleEdge','tip'],poses:[back]},1000).hits[0].damage,5,'back blade tip +50%');
 e.y=75;
 assert.equal(a.attack({...player,augments:['doubleEdge','tip'],poses:[back]},3000).hits[0].damage,3,'mid-blade gets no tip bonus');
});
test('extra blades need their augment; nova bursts are gone',()=>{
 const a=new EnemyArena(()=>0),player=p();const e=a.spawn(player,'charger');e.hp=e.hpmax=500;e.x=0;e.y=110;
 const back={blade:'back',sw_angle:Math.PI,sw_r:40,sw_w:30,sw_h:60,power:.6};
 assert.equal(a.attack({...player,poses:[back]},1000).hits.length,0,'no doubleEdge');
 assert.equal(a.attack({...player,augments:['doubleEdge'],poses:[back]},1200).hits[0].damage,3);
 assert.ok(!a.attack({...player,augments:['nova'],sw_angle:Math.PI,lv:3,bursts:[{kind:'nova',x:0,y:0}]},1800).hits.some(h=>h.burst),'nova was removed');
});
test('revised augments: corpse bomb 100% attack, no chained corpse bombs, riposte window, vampire kill cap',()=>{
 const a=new EnemyArena(()=>0);a.nextSpawn=Infinity;const pl={...p(),sw_angle:0,augments:['corpseBomb']};
 const first=a.spawn(pl,'stalker'),near=a.spawn(pl,'stalker'),far=a.spawn(pl,'stalker');
 first.x=0;first.y=-110;first.hp=1;first.hpmax=10000;near.x=0;near.y=-200;near.hp=near.hpmax=1000;far.x=0;far.y=-300;far.hp=far.hpmax=1000;
 a.attack(pl,1000);assert.equal(near.hp,1000-B,'100% of player attack');assert.equal(far.hp,1000);
 const b=new EnemyArena(()=>0);b.nextSpawn=Infinity;const rp={...p(),augments:['riposte']};
 const e=b.spawn(rp,'charger');e.hp=e.hpmax=500;e.x=0;e.y=-90;
 const swing={...rp,poses:[{sw_angle:Math.PI,sw_r:65,sw_w:40,sw_h:100},{sw_angle:0,sw_r:65,sw_w:40,sw_h:100}]};
 b.attack(rp,900);
 assert.equal(b.shapeIncoming([rp],[{id:'p',amount:40,source:'x'}],1000)[0].amount,R(40*V.riposte.taken),'25% less damage');
 assert.equal(b.shapeIncoming([rp],[{id:'p',amount:40,source:'x'}],2000)[0].amount,40,'once per 5s');
 assert.equal(b.attack(swing,1500).hits[0].damage,R(B*V.riposte.damage));assert.equal(b.attack(swing,1750).hits[0].damage,R(B*V.riposte.damage),'every hit in the window');
 assert.equal(b.attack(swing,2100).hits[0].damage,B,'window closed');
});
test('new augments: first beat, debt, storm math, breather',()=>{
 const mk=augments=>{const a=new EnemyArena(()=>.99);a.nextSpawn=Infinity;const pl={...p(),augments,hpmax:100};
  const e=a.spawn(pl,'charger');e.hp=e.hpmax=5000;e.x=0;e.y=-90;
  return {a,pl,e,swing:{...pl,poses:[{sw_angle:Math.PI,sw_r:65,sw_w:40,sw_h:100},{sw_angle:0,sw_r:65,sw_w:40,sw_h:100}]}};};
 let t=mk(['firstBeat']);
 assert.equal(t.a.attack(t.swing,5000).hits[0].damage,R(B*V.firstBeat.damage),'first hit: x1.5');assert.equal(t.a.attack(t.swing,5250).hits[0].damage,R(B*V.firstBeat.damage),'2s window');
 assert.equal(t.a.attack(t.swing,7300).hits[0].damage,B,'window over');
 assert.equal(t.a.attack(t.swing,13100).hits[0].damage,R(B*V.firstBeat.damage),'ready again after 8s');
 t=mk(['debt']);assert.equal(t.a.attack(t.swing,1000).hits[0].damage,R(B*V.debt.damage),'all damage x1.25');
 t=mk(['stormMath']);const o=t.a.spawn(t.pl,'charger');o.hp=o.hpmax=5000;o.x=200;o.y=0;
 let bolt=false;for(let i=0;i<10;i++)bolt=t.a.attack(t.swing,1000+i*250).hits.some(h=>h.lightning&&h.damage===Math.round(10*require('../../../frontend/src/gameRules').AUGMENT_VALS.stormMath.power))||bolt;
 assert.ok(bolt);
 t=mk(['breather']);t.pl.hp=50;t.swing.hp=50;t.a.attack(t.swing,6000);
 assert.equal(t.a.attack(t.swing,8100).heal,6,'3% per second (3x baseline)');
 const baseRegen=mk([]);baseRegen.pl.hp=50;baseRegen.swing.hp=50;baseRegen.a.attack(baseRegen.swing,6000);
 assert.equal(baseRegen.a.attack(baseRegen.swing,8100).heal,2,'baseline 1% per second');
});
test('wildfire jumps to the two nearest enemies within 220',()=>{
 const a=new EnemyArena(()=>0);a.nextSpawn=Infinity;const pl={...p(),augments:['wildfire']};
 a.playerInfo.set('p',{augments:pl.augments,lv:1});
 const dead=a.spawn(pl,'charger'),n1=a.spawn(pl,'charger'),n2=a.spawn(pl,'charger'),n3=a.spawn(pl,'charger'),far=a.spawn(pl,'charger');
 [[dead,0,-500],[n1,100,-500],[n2,-150,-500],[n3,0,-300],[far,600,-500]].forEach(([e,x,y])=>{e.x=x;e.y=y;e.hp=e.hpmax=500;});
 a.burn(dead,'p',5,1000);dead.hp=1;a.damageEnemy(dead,10,'p',{},1000);
 assert.ok(n1.burnUntil>1000&&n2.burnUntil>1000,'two nearest catch fire');
 assert.ok(!(n3.burnUntil>1000),'only two');assert.ok(!(far.burnUntil>1000),'out of range');
});

test('berserk tiers, glass cannon empty bar and tempest invulnerability',()=>{
 const rules=require('../../../frontend/src/gameRules');
 assert.ok(rules.hpCap(100,['glassCannon'])<100,'glass cannon leaves part of the health bar empty');
 assert.equal(rules.hpCap(100,['glassCannon'])/100,rules.hpCap(200,['glassCannon'])/200,'the empty share remains proportional as max health grows');
 const hit=hp=>{const a=new EnemyArena(()=>0);a.nextSpawn=Infinity;const pl={...p(),hp,hpmax:100,augments:['berserk']};
  const e=a.spawn(pl,'charger');e.hp=e.hpmax=500;e.x=0;e.y=-90;
  return a.attack({...pl,poses:[{sw_angle:Math.PI,sw_r:65,sw_w:40,sw_h:100},{sw_angle:0,sw_r:65,sw_w:40,sw_h:100}]},1000).hits[0].damage;};
 assert.equal(hit(R(100*V.berserk.hp1)+10),B);assert.equal(hit(R(100*V.berserk.hp1)),R(B*V.berserk.damage1));assert.equal(hit(R(100*V.berserk.hp2)),R(B*V.berserk.damage2));assert.equal(hit(R(100*V.berserk.hp3)),R(B*V.berserk.damage3));
 const a=new EnemyArena(()=>0);a.nextSpawn=Infinity;const pl={...p(),loadout:['accel','giant','thrust','reverse'],augments:['tempest']};
 a.attack({...pl,bursts:[{kind:'cast',id:'accel',x:0,y:0,ox:0,oy:0,dx:0,dy:-1}]},1000);
 assert.equal(a.invulnerableUntil.get('p'),3000,'invulnerable for the 2s spin-up');
});

test('crit augments, guillotine, brink and gravity rework',()=>{
 const {modifiers}=require('../../../frontend/src/gameRules');
 const AV=require('../../../frontend/src/gameRules').AUGMENT_VALS;
 // critEdge stands in for critLord's crit-synergy count without touching crit damage.
 assert.equal(modifiers(['heavyCrit','heavyCrit','critLord']).critDamage,modifiers(['heavyCrit','critEdge']).critDamage*AV.critLord.critDamage);
 assert.equal(modifiers(['heavyCrit']).critChance,V.heavyCrit.chance);
 assert.equal(modifiers(['critBurst']).critChance,V.critBurst.chance);
 assert.equal(modifiers(['wildfire']).igniteCooldown,1-V.wildfire.cooldownCut);
 assert.equal(modifiers(['critChain']).allCritChance,V.critChain.allChance);
 assert.equal(modifiers(['blinkStrike']).blinkCooldown,1-V.blinkStrike.cooldownCut);
 const g=new EnemyArena(()=>.99);g.nextSpawn=Infinity;const gpl={...p(),augments:['guillotine']};
 const ge=g.spawn(gpl,'charger');ge.hpmax=100;ge.hp=25;ge.x=0;ge.y=-90;
 const gswing={...gpl,poses:[{sw_angle:Math.PI,sw_r:65,sw_w:40,sw_h:100},{sw_angle:0,sw_r:65,sw_w:40,sw_h:100}]};
 assert.ok(g.attack(gswing,1000).hits[0].killed,'25 - 10 lands under 20%');
 const boss=g.spawn(gpl,'swordsaint');boss.hpmax=1000;boss.hp=100;boss.x=0;boss.y=-110;
 g.attack(gswing,1200);assert.ok(boss.hp>0,'bosses are exempt');
 const br=new EnemyArena(()=>.99);br.nextSpawn=Infinity;const bpl={...p(),hp:20,hpmax:100,augments:['brink']};
 const be=br.spawn(bpl,'charger');be.hp=be.hpmax=500;be.x=0;be.y=-90;
 const bres=br.attack({...bpl,poses:[{sw_angle:Math.PI,sw_r:65,sw_w:40,sw_h:100},{sw_angle:0,sw_r:65,sw_w:40,sw_h:100}]},1000);
 assert.equal(bres.hits[0].damage,Math.round(10*require('../../../frontend/src/gameRules').AUGMENT_VALS.brink.damage));assert.equal(bres.heal,0,'2.5% of all damage dealt rounds down');
 assert.equal(br.shapeIncoming([bpl],[{id:'p',amount:50,source:'x'}],1000)[0].amount,R(50*V.brink.taken));
 const gr=new EnemyArena(()=>.99);gr.nextSpawn=Infinity;const grpl={...p(),augments:['gravity']};
 const gf=gr.spawn(grpl,'charger');gf.hp=gf.hpmax=500;gf.x=200;gf.y=0;
 gr.step([grpl],1000);assert.equal(gf.hp,496);
});
test('critChain bounces to two nearby enemies and critShock enforces a 4s per-enemy cooldown',()=>{
 const cc=new EnemyArena(()=>0);cc.nextSpawn=Infinity;const cpl={...p(),augments:['critChain']};
 const main=cc.spawn(cpl,'charger');main.x=0;main.y=-90;main.hp=main.hpmax=500;
 const n1=cc.spawn(cpl,'charger');n1.x=40;n1.y=-90;n1.hp=n1.hpmax=500;
 const n2=cc.spawn(cpl,'charger');n2.x=-40;n2.y=-90;n2.hp=n2.hpmax=500;
 const n3=cc.spawn(cpl,'charger');n3.x=150;n3.y=-90;n3.hp=n3.hpmax=500;
 cc.attack({...cpl,poses:[{sw_angle:Math.PI,sw_r:65,sw_w:40,sw_h:100},{sw_angle:0,sw_r:65,sw_w:40,sw_h:100}]},1000);
 assert.ok(n1.hp<500&&n2.hp<500,'bounces to two nearest enemies');
 assert.equal(n3.hp,500,'does not hit a third enemy');

 const cs=new EnemyArena(()=>0);cs.nextSpawn=Infinity;const spl={...p(),augments:['critShock']};
 const se=cs.spawn(spl,'charger');se.x=0;se.y=-90;se.hp=se.hpmax=500;
 const sswing={...spl,poses:[{sw_angle:Math.PI,sw_r:65,sw_w:40,sw_h:100},{sw_angle:0,sw_r:65,sw_w:40,sw_h:100}]};
 cs.attack(sswing,1000);
 assert.equal(se.stunUntil,1000+V.critShock.stunMs,'first crit stuns');
 se.stunUntil=0;
 cs.attack(sswing,1000+V.critShock.cooldownMs/4);
 assert.equal(se.stunUntil,0,'4s cooldown blocks second stun at 2000ms');
 cs.attack(sswing,1000+V.critShock.cooldownMs);
 assert.equal(se.stunUntil,1000+V.critShock.cooldownMs+V.critShock.stunMs,'stuns again after 4s');
});
test('피의 치명 heals a share of max HP only when a critical hit kills',()=>{
 const a=new EnemyArena(()=>0),player={...p(),hp:20,hpmax:200,augments:['critHeal']};
 const swing={...player,poses:[{sw_angle:Math.PI,sw_r:65,sw_w:40,sw_h:100},{sw_angle:0,sw_r:65,sw_w:40,sw_h:100}]};
 const foe=a.spawn(player,'charger');foe.x=0;foe.y=-90;foe.hp=foe.hpmax=15;
 assert.equal(a.attack(swing,1000).heal,Math.round(200*require('../../../frontend/src/gameRules').AUGMENT_VALS.critHeal.heal));
 const survivor=a.spawn(player,'charger');survivor.x=0;survivor.y=-90;survivor.hp=survivor.hpmax=500;
 assert.equal(a.attack(swing,1100).heal,0,'critical non-kills do not heal');
});
test('pierce increases thrust damage by 25% per stack instead of range, and CAPS drops cooldownReduction',()=>{
 const {modifiers,CAPS}=require('../../../frontend/src/gameRules');
 assert.equal(CAPS.cooldownReduction,undefined);
 assert.equal(modifiers(['pierce']).pierce,1+V.pierce.damage);
 assert.equal(modifiers(['pierce','pierce']).pierce,1+2*V.pierce.damage);
 assert.equal(modifiers(['pierce']).reach,1);
 assert.equal(modifiers(['pierce']).thrustCooldown,1-V.pierce.cooldownCut);
 const a=new EnemyArena(()=>.99);a.nextSpawn=Infinity;
 const pl={...p(),augments:['pierce'],skillState:{thrust:true}};
 const e=a.spawn(pl,'charger');e.hp=e.hpmax=500;e.x=0;e.y=-90;
 const r=a.attack({...pl,poses:[{blade:'main',sw_angle:0,sw_r:65,sw_w:40,sw_h:100,skillState:{thrust:true},thrustToken:1,thrustPhase:'out'}]},1000);
 assert.equal(r.hits[0].damage,R(B*SK('thrust').damageScale*(1+V.pierce.damage)),'base × thrust × pierce');
});
test('vampire and smallWin heal percentages of max HP without kill/count caps',()=>{
 const a=new EnemyArena(()=>.99);a.nextSpawn=Infinity;
 const pl={...p(),hpmax:380,augments:['vampire','vampire']};
 for(let i=0;i<6;i++){const e=a.spawn(pl,'stalker');e.x=0;e.y=-90;e.hp=1;}
 const r=a.attack({...pl,poses:[{sw_angle:Math.PI,sw_r:65,sw_w:40,sw_h:100},{sw_angle:0,sw_r:65,sw_w:40,sw_h:100}]},1000);
 assert.equal(r.heal,Math.round(380*V.vampire.heal*2*6),'2% max HP per kill with no 5-kill cap');

 const b=new EnemyArena(()=>.99);b.nextSpawn=Infinity;
 const sw={...p(),hp:380,hpmax:380,augments:['smallWin']};
 for(let k=0;k<11;k++){
  for(let i=0;i<15;i++){const e=b.spawn(sw,'stalker');e.x=0;e.y=-90;e.hp=1;}
  const r2=b.attack({...sw,poses:[{sw_angle:Math.PI,sw_r:65,sw_w:40,sw_h:100},{sw_angle:0,sw_r:65,sw_w:40,sw_h:100}]},1000+k*200);
  assert.equal(r2.heal,Math.round(380*0.01),'1% max HP per 15 kills even past 10 triggers');
 }
});

test('확정된 일격 counts sword hits and resets after the sixth',()=>{
 const a=new EnemyArena(()=>.9),player={...p(),augments:['decisiveHit']};
 const e=a.spawn(player,'stalker');Object.assign(e,{x:0,y:-90,hp:500,hpmax:500});
 const swing={...player,poses:[{sw_angle:Math.PI,sw_r:65,sw_w:40,sw_h:100},{sw_angle:0,sw_r:65,sw_w:40,sw_h:100}]};
 const damage=Array.from({length:7},(_,i)=>a.attack(swing,1000+i*250).hits.find(h=>h.id===e.id)?.damage);
 assert.deepEqual(damage,[10,10,10,10,10,20,10]);
});

test('과잉 살상 splits the overflow once, including when a bounce kills',()=>{
 const a=new EnemyArena(()=>.9),player={...p(),augments:['overkill']};
 a.attack(player,1000);
 const make=(id,x,hp)=>{const e=a.spawn(player,'stalker');return Object.assign(e,{id,x,y:100,hp,hpmax:hp});};
 const first=make('first',0,10),close=make('close',10,1),next=make('next',20,100),outside=make('outside',30,100);
 a.damageEnemy(first,30,player._id,{},1100);
 assert.deepEqual([first.hp,close.hp,next.hp,outside.hp],[0,0,97,100]);
});
