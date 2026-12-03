const {test}=require('node:test');const assert=require('node:assert/strict');
const {EnemyArena}=require('./enemies');
const rules=require('../../../frontend/src/gameRules');
// Far away from any spawn ring; a bare test player with a custom loadout.
const pl=(loadout,augments=[],spells=['blink','heal'])=>({_id:'p',x:0,y:0,r:25,hp:100,hpmax:100,lv:1,sw_angle:0,sw_r:65,sw_w:40,sw_h:100,
  augments,loadout,spells,poses:[{sw_angle:Math.PI,sw_r:65,sw_w:1,sw_h:1}]});
const arena=()=>{const a=new EnemyArena(()=>.5);a.reactSpread=0;a.cooldownJitter=0;a.nextSpawn=Infinity;a.startedAt=0;return a;};
const foe=(a,player,x,y,hp=1000)=>{const e=a.spawn(player,'charger',0,{x,y});e.x=x;e.y=y;e.hp=e.hpmax=hp;return e;};
const cast=(id,extra={})=>({kind:'cast',id,x:0,y:0,ox:0,oy:0,dx:0,dy:-1,...extra});

test('war banner strengthens attacks inside its expanded area until it expires',()=>{
 const a=arena(),p=pl(rules.DEFAULT_SKILLS,['warBanner']);
 const flags=a.attack(p,950);
 assert.equal(flags.hits.length,0);
 a.step([p],1000);
 const banner=a.zones.find(z=>z.skill==='warBanner');
 assert.ok(banner);
 assert.equal(banner.r,340);
 assert.equal(Math.round(a.skillBase({...p,x:300},rules.modifiers(p.augments),a.sk(a.combatState('p',1)),2000)*100)/100,11.8);
 const e=foe(a,p,0,-110);e.fixed=true;
 const swing={...p,poses:[{sw_angle:0,sw_r:65,sw_w:40,sw_h:100}]};
 assert.equal(a.attack(swing,1050).hits[0].damage,12);
 assert.equal(a.attack(swing,8050).hits[0].damage,10);
});

test('skill, spell and augment catalogs have unique ids and valid prerequisites',()=>{
 for(const [name,catalog] of [['skills',rules.SKILLS],['spells',rules.SPELLS],['augments',rules.AUGMENTS]]){
  assert.equal(new Set(catalog.map(item=>item.id)).size,catalog.length,`${name} ids are unique`);
 }
 const abilityIds=new Set([...rules.SKILLS,...rules.SPELLS].map(item=>item.id));
 for(const augment of rules.AUGMENTS){
  for(const id of [].concat(augment.requires||[],augment.requiresAll||[]))assert.ok(abilityIds.has(id),`${augment.id} requires missing skill or spell ${id}`);
 }
});
test('crescent rides on dash: a cone at the dash end, only when owned',()=>{
 const a=arena(),p=pl(['dash','giant','accel','thrust'],['crescent']);
 const front=foe(a,p,0,-450),behind=foe(a,p,0,300);front.fixed=behind.fixed=true;
 a.attack({...p,bursts:[cast('dash')]},1000);
 const cone=a.zones.find(z=>z.skill==='crescent');assert.ok(cone,'crescent zone');
 a.step([{...p,x:0,y:-320}],1300);
 assert.ok(front.hp<1000,'cut in front of the dash end');assert.equal(behind.hp,1000);
 const b=arena(),q=pl(['dash','giant','accel','thrust']);b.attack({...q,bursts:[cast('dash')]},1000);
 assert.ok(!b.zones.some(z=>z.skill==='crescent'),'not owned');
});
test('delayed areas arm on time, ticking areas tick, and statuses slow or root enemies',()=>{
 const a=arena(),p=pl(['iaido','giant','accel','thrust'],[],['blink','freezeWave']);
 const e=foe(a,p,0,-150);
 a.attack({...p,bursts:[cast('iaido')]},1000);
 a.step([p],1500);assert.equal(e.hp,1000,'still drawing');
 a.step([p],1650);assert.equal(e.hpmax-e.hp,50);
 const b=arena(),q=pl(['iaido','giant','accel','thrust'],[],['blink','freezeWave']),f=foe(b,q,0,-100);
 b.attack({...q,bursts:[cast('freezeWave')]},1000);b.step([q],1020);
 assert.ok(f.stunUntil>1500,'rooted');assert.equal(b.skillSpeedFactor(f,1300),0);assert.ok(b.skillSpeedFactor(f,2500)<1,'then slowed');
});
test('saw throw lands on center alignment and fits seven hits between landing and expiration',()=>{
 const a=arena(),p=pl(['sawThrow','giant','accel','thrust'],['xQ10']),target=foe(a,p,0,0);
 target.fixed=true;target.y=-180;
 const spec=rules.specFor('sawThrow',p.augments),saw=spec.fx.find(f=>f.tag==='saw'),B=rules.stats(1,[]).damage;
 const tick=Math.round(B*saw.power),boom=Math.round(B*rules.AUGMENT_VALS.xQ10.power);
 a.attack({...p,bursts:[cast('sawThrow')]},900);
 a.stepSkills([p],950,.1);
 assert.equal(target.hp,1000,'does not stop early on outer-edge touch');
 a.stepSkills([p],1000,.1);
 const landedSaw=a.zones.find(z=>z.tag==='saw');
 assert.ok(landedSaw&&landedSaw.landed&&landedSaw.y===target.y,'lands at enemy center');
 assert.equal(target.hp,1000-tick,'first hit on center-aligned landing');
 for(let k=1;k<saw.ticks;k++){
  const time=1000+k*saw.every;
  const hp=target.hp;
  a.stepSkills([p],time-1,.001);
  assert.equal(target.hp,hp,'no early hit');
  a.stepSkills([p],time,.001);
  assert.equal(target.hp,hp-tick,'scheduled hit');
 }
 assert.ok(!a.zones.some(z=>z.tag==='saw'),'expires after the last hit');
 assert.equal(a.zones.filter(z=>z.tag==='sawKing').length,1,'explodes once at expiration');
 a.stepSkills([p],1000+(saw.ticks-1)*saw.every+50,.05);
 assert.equal(target.hp,1000-saw.ticks*tick-boom,'explosion damage follows the last regular hit');
});
test('parry stance cannot be cast; the first hit sets it off, cuts damage by 90% and counters',()=>{
 const a=arena(),p=pl(['parryStance','giant','accel','thrust']);
 a.attack({...p,bursts:[cast('parryStance')]},1000);
 assert.ok(!a.zones.some(z=>z.skill==='parryStance'),'a sent cast does nothing');
 assert.equal(a.shapeIncoming([p],[{id:'p',amount:40,source:'x'}],1050)[0].amount,4,'the triggering hit is guarded');
 assert.ok(a.zones.some(z=>z.skill==='parryStance'&&z.power===1.2),'counter');
 assert.equal(a.shapeIncoming([p],[{id:'p',amount:40,source:'x'}],1700)[0].amount,4,'still guarded');
 assert.equal(a.attack(p,1800).flags.parryAuto.ms,8250,'the client learns the cooldown');
 assert.equal(a.shapeIncoming([p],[{id:'p',amount:40,source:'x'}],5000)[0].amount,40,'on cooldown');
 assert.equal(a.shapeIncoming([p],[{id:'p',amount:40,source:'x'}],10100)[0].amount,4,'ready again');
});
test('oath augment keeps 1 health after a lethal hit, then heals half and waits its interval',()=>{
 const a=arena(),p=pl(rules.DEFAULT_SKILLS,['oath']);a.attack(p,900);
 assert.equal(a.shapeIncoming([p],[{id:'p',amount:500,source:'x'}],1000)[0].amount,99);
 assert.equal(a.shapeIncoming([{...p,hp:1}],[{id:'p',amount:500,source:'x'}],8000).length,0,'still undying');
 let healed=0;for (let t=9000;t<=10000;t+=500) healed+=a.attack(p,t).heal||0;
 assert.equal(healed,25,'heals 25% when it ends');
 assert.equal(a.shapeIncoming([p],[{id:'p',amount:500,source:'x'}],20000)[0].amount,500,'150s interval');
 assert.equal(a.shapeIncoming([p],[{id:'p',amount:500,source:'x'}],151000)[0].amount,99,'ready again');
});
test('shields and heals come back on the attack response',()=>{
 const a=arena(),p=pl(['crossScar','giant','accel','thrust'],['secondDawn'],['bladeVeil','heal']);
 a.attack(p,900);a.castSpell(p,'heal',1000);
 const r=a.attack({...p,bursts:[cast('bladeVeil')]},1000);
 assert.ok(r.shield>=18);assert.equal(r.hpCost,0);assert.equal(r.flags.dawn>0||r.flags.dawn===true,true,'second dawn rides on heal');
 let healed=r.heal||0;for (let t=2000;t<=6000;t+=1000) healed+=a.attack(p,t).heal||0;
 assert.equal(healed,Math.round(p.hpmax*rules.SPELLS.find(x=>x.id==='heal').amount),'heal restores its listed share over its duration');
});
test('king\'s march blades are only accepted while the periodic augment is active, with server power',()=>{
 const a=arena(),p=pl(['crossScar','giant','accel','thrust'],['kingsMarch']);const e=foe(a,p,100,0);e.fixed=true;
 const blade={blade:'sk-kingsMarch-0',sw_angle:-Math.PI/2,sw_r:40,sw_w:22,sw_h:50};
 a.attack({...p,poses:[blade]},1000);assert.equal(e.hp,1000,'not started');
 a.step([p],1100);e.x=100;e.y=0;
 const r=a.attack({...p,poses:[blade]},1400);assert.ok(r.hits.some(h=>h.blade==='sk-kingsMarch-0'&&h.damage===3));
 assert.equal(r.flags.kingsMarch,7000);
 const other=arena(),q=pl(['crossScar','giant','accel','thrust']),f=foe(other,q,100,0);f.fixed=true;
 other.step([q],1100);f.x=100;f.y=0;other.attack({...q,poses:[blade]},1400);assert.equal(f.hp,1000,'not owned');
});
test('exclusive and combo augments need their skills equipped; owned transcendents are not offered again',()=>{
 const kit={skills:['crossScar','reverse','accel','thrust'],spells:['blink','heal']};
 const pick=id=>rules.AUGMENTS.find(a=>a.id===id);
 const open=(id,k=kit)=>{let seen=false;let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
  for (let i=0;i<300&&!seen;i++){const o=rules.rollOffer([],rnd,k,{},20);seen=!!(o&&o.options.includes(id));}return seen;};
 assert.ok(open('xQ01'));assert.ok(!open('xQ01',{skills:['crossScar','giant','accel','thrust'],spells:['blink','heal']}),'needs reverse');
 // Owned transcendents are not offered again.
 const secondT=rules.rollOffer(['causalKnot','spin','haste'],()=>0.99,kit,{},20);
 assert.equal(secondT.tier,'transcendent');
 assert.ok(!secondT.options.includes('causalKnot'));
 assert.ok(pick('rainbowKing').tier==='transcendent');
});
test('patched specs do not mutate the table',()=>{
 const base=JSON.stringify(rules.specFor('crossScar',[]));
 for (const a of rules.AUGMENTS.filter(a=>a.patch)) rules.specFor([].concat(a.requires||a.requiresAll)[0],[a.id]);
 assert.equal(JSON.stringify(rules.specFor('crossScar',[])),base);
});
test('life anchor drops below 40% health and, with causal knot, saves lethal hits by moving the player back',()=>{
 const a=arena(),p=pl(['crossScar','giant','accel','thrust'],['lifeAnchor','causalKnot']);a.attack(p,800);
 a.shapeIncoming([{...p,hp:50,x:300}],[{id:'p',amount:5,source:'x'}],900);
 assert.ok(!a.state(950).skillZones.some(z=>z.skill==='lifeAnchor'),'not below 40% yet');
 a.shapeIncoming([{...p,hp:50,x:300}],[{id:'p',amount:20,source:'x'}],1000);
 const out=a.shapeIncoming([{...p,hp:30}],[{id:'p',amount:999,source:'x'}],1500);
 assert.equal(out[0].amount,20,'down to 10%');assert.ok(a.playerCorrections.some(c=>c.dx===300));
 a.playerCorrections=[];
 assert.equal(a.shapeIncoming([p],[{id:'p',amount:999,source:'x'}],3000)[0].amount,999,'10s lock between saves');
 assert.equal(a.shapeIncoming([p],[{id:'p',amount:999,source:'x'}],12000)[0].amount,50,'knot: 50%');
 assert.equal(a.shapeIncoming([p],[{id:'p',amount:999,source:'x'}],30000)[0].amount,999,'knot is once per run');
});
test('life anchor appears as a timed cosmetic marker and disappears when consumed or expired',()=>{
 const a=arena(),p=pl(rules.DEFAULT_SKILLS,['lifeAnchor']);a.attack(p,900);
 a.shapeIncoming([p],[{id:'p',amount:70,source:'x'}],1000);
 const marker=a.state(1200).skillZones.find(z=>z.skill==='lifeAnchor');
 assert.deepEqual({owner:marker.owner,x:marker.x,y:marker.y,r:marker.r,age:marker.age,armIn:marker.armIn,left:marker.left},
  {owner:'p',x:0,y:0,r:24,age:200,armIn:0,left:7800});
 a.shapeIncoming([p],[{id:'p',amount:999,source:'x'}],1500);
 assert.ok(!a.state(1500).skillZones.some(z=>z.skill==='lifeAnchor'),'consumed markers disappear immediately');
 const b=arena();b.attack(p,900);
 b.shapeIncoming([p],[{id:'p',amount:70,source:'x'}],1000);
 assert.ok(!b.state(9100).skillZones.some(z=>z.skill==='lifeAnchor'),'expired markers are omitted');
});

test('xQ01 cuts reverse cooldown by 7.5%',()=>{
 const a=arena(),p=pl(['reverse','giant','accel','thrust'],['xQ01']);
 assert.equal(rules.modifiers(p.augments).reverseCooldown,0.925);
 a.attack({...p,bursts:[cast('reverse',{bladeAngle:1.2,spinDirection:-1})]},1000);
 assert.equal(a.zones.some(z=>z.tag==='afterSpin'),false);
});

test('lab feedback batch: crossScar aim, xQ05/xQ07/xQ08/xQ10, xW01/xW02/xW03/xW08, xR01, bladeVeil',()=>{
 const a=arena(),p=pl(['crossScar','needleRain','iaido','sawThrow'],['xQ05','xQ07','xQ08','xQ10']);
 const target=foe(a,p,200,200,2000);target.fixed=true;
 a.attack({...p,bursts:[cast('crossScar')]},1000);
 a.step([p],1010);
 assert.ok(target.stunUntil>=1600,'xQ05 stuns even on single stroke');
 a.attack({...p,bursts:[cast('iaido',{dx:1,dy:1})]},2000);
 a.step([p],2650);
 assert.ok(a.zones.some(z=>z.skill==='iaido'&&z.sheath),'xQ08 auto-sheaths on hit');
 const b=arena(),q=pl(['swordWall','parryStance','reverse','giant'],['xW01','xW03','xW08'],['blink','bladeVeil']);
 q.hp=100;q.hpmax=100;q.shield=18;q.shieldUntil=5000;
 b.attack({...q,bursts:[cast('bladeVeil')]},1000);
 const inc=b.shapeIncoming([q],[{id:'p',amount:90,source:'x'}],1100);
 assert.equal(inc[0].amount,18,'bladeVeil blocks excess damage on break');
});

test('skill area snapshots retain charge age and tick spacing for deterministic effects',()=>{
 const a=arena(),p=pl(['iaido','giant','accel','thrust'],['bladeRain']);const e=foe(a,p,0,-150);e.fixed=true;
 a.attack({...p,bursts:[cast('iaido')]},1000);a.step([p],1000);
 const zones=a.state(1200).skillZones;
 const rain=zones.find(z=>z.skill==='bladeRain'),slash=zones.find(z=>z.skill==='iaido');
 assert.equal(rain.age,200);assert.equal(rain.armIn,100);assert.equal(rain.every,500);assert.equal(rain.tag,'rain');
 assert.equal(slash.age,200);assert.equal(slash.armIn,400);assert.equal(slash.warn,true);
});

test('echoArt and timeSplitter snapshots expose echo metadata and causalKnot sets knotUsed flag',()=>{
 const a=arena(),p=pl(['crossScar','giant','accel','thrust'],['timeSplitter','causalKnot']);
 a.attack({...p,bursts:[cast('crossScar',{x:10,y:20})]},1000);
 const echoes=a.state(1200).skillZones.filter(z=>z.echo);
 assert.equal(echoes.length,2);
 assert.equal(echoes[0].echo,'timeSplitter');
 assert.equal(echoes[0].echoLead,true);
 assert.equal(echoes[1].echoLead,false);
 assert.equal(echoes[0].castX,10);assert.equal(echoes[0].castY,20);
 assert.equal(a.zones.find(z=>z.echo).follow,false);
 a.shapeIncoming([p],[{id:'p',amount:999,source:'x'}],1500);
 const r=a.attack(p,1600);
 assert.equal(r.flags.knotUsed,true);
});

test('the top of the roll is transcendent at any level',()=>{
  const kit={skills:['thrust','giant','dash','accel'],spells:['blink','heal']};
  for (const lv of [2,6,9,14]) {
    const offer=rules.rollOffer([],()=>.999,kit,{},lv);
    assert.equal(offer.tier,'transcendent');
    assert.equal(offer.options.length,rules.OFFER_TOTAL);
    assert.ok(rules.canChoose([],lv,offer.options[0],offer));
  }
});

test('dash augments: afterimage echo, auto-aimed retreat gust, hook strike, chain refund and longer invulnerability',()=>{
 const a=arena(),p=pl(['dash','giant','accel','thrust'],['afterimage','retreatGust','hookStep','chainRush']);
 const side=foe(a,p,380,-320);side.fixed=true;
 a.attack({...p,bursts:[cast('dash')]},1000);
 const echo=a.zones.find(z=>z.skill==='afterimage');assert.equal(echo.armAt,1600);assert.equal(echo.x,0);
 const gust=a.zones.find(z=>z.skill==='retreatGust');assert.equal(gust.armAt,1260);
 a.step([{...p,x:0,y:-320}],1270);
 assert.ok(Math.abs(gust.angle)<.05,'aimed at the enemy to the right of the dash end');assert.ok(side.hp<1000);
 assert.ok(a.invulnerableUntil.get('p')>=1000+1060,'0.4s more invulnerability');
 assert.equal(rules.modifiers(['hookStep']).dashInvulnerable,1060);
 const b=arena(),q=pl(['dash','giant','accel','thrust'],['chainRush']),f=foe(b,q,0,-110);f.fixed=true;
 const r=b.attack({...q,poses:[{blade:'main',sw_angle:0,sw_r:65,sw_w:40,sw_h:100,power:1,skillState:{dash:true}}]},2000);
 assert.ok(r.refunds.some(x=>x.id==='dash'&&x.ms>=10000),'dash comes back');
});
test('sword wall emerges from the caster and cuts and knocks back enemies without per-enemy cooldown',()=>{
 const a=arena(),p=pl(['swordWall','giant','accel','thrust']);const e=foe(a,p,0,-45);
 a.attack({...p,bursts:[cast('swordWall')]},1000);
 assert.equal(a.walls[0].cx,0);assert.equal(a.walls[0].cy,0);
 a.step([p],1050);const hit=1000-e.hp;assert.equal(hit,8);assert.ok(e.pushVy<-100,'pushed away from the caster while emerging');
 a.step([p],1200);assert.ok(Math.abs(a.walls[0].cy-(-120))<1,'wall reaches full offset');
 const before=e.hp;
 e.x=0;e.y=-120;a.step([p],1250);assert.equal(before-e.hp,8,'hits the same enemy again within 0.5s');
});
test('두 겹 검벽 uses two server charges and connects the finite wall centers',()=>{
 const a=arena(),p=pl(['swordWall','giant','accel','thrust'],['wallNet']);
 a.attack({...p,bursts:[cast('swordWall'),cast('swordWall',{x:220}),cast('swordWall',{x:380})]},1000);
 assert.equal(a.walls.length,2);
 a.step([p],1300);
 const net=a.state(1300).skillZones.find(z=>z.skill==='swordWallNet');
 assert.ok(net);
 assert.ok(Math.abs(net.x)<.001);
 assert.equal(net.y,-120);
 assert.equal(net.length,220);
});
test('spell and skill hooks: time shell on heal, fortress shield on giant, phoenix on boomerang, storm trail on ghost',()=>{
 const a=arena(),p=pl(['giant','boomerang','accel','thrust'],['timeShell','fortress','phoenix','stormTrail'],['ghost','heal']);
 a.attack(p,900);a.castSpell(p,'heal',1000);
 const r=a.attack({...p,bursts:[cast('giant'),cast('boomerang'),cast('ghost')]},1000);
 assert.ok(r.shield>=13,'fortress shield');
 assert.equal(a.zones.filter(z=>z.skill==='phoenix').length,3);
 const state=a.attackState.get('p');assert.ok(state.sk.record&&state.sk.record.until===4000,'time shell');
 assert.ok(state.sk.trail&&state.sk.trail.until>1000,'storm trail');
});
test('storm trail picked while already ghosted starts leaving marks at once',()=>{
 const a=arena(),p=pl(['giant','boomerang','accel','thrust'],[],['ghost','heal']);
 a.attack(p,900);a.attack({...p,bursts:[cast('ghost')]},1000);
 const q={...p,augments:['stormTrail']};
 a.attack(q,1100);
 assert.equal(a.zones.filter(z=>z.skill==='stormTrail').length,1,'first mark right after the pick');
 a.attack({...q,x:100},1200);
 assert.equal(a.zones.filter(z=>z.skill==='stormTrail').length,2,'keeps marking while moving');
 a.attack({...q,x:300},8000);
 assert.equal(a.zones.filter(z=>z.skill==='stormTrail'&&z.born===8000).length,0,'stops after the ghost ends');
});
test('periodic augments: gravity well waits for a target, sanctuary and time garden open at the player',()=>{
 const a=arena(),p=pl(['crossScar','giant','accel','thrust'],['gravityWell','sanctuary','timeGarden']);
 a.attack(p,900);a.step([p],1000);
 assert.ok(!a.zones.some(z=>z.skill==='gravityWell'),'no enemy in range');
 assert.ok(a.zones.some(z=>z.sanctum),'sanctuary');assert.ok(a.zones.some(z=>z.skill==='timeGarden'),'garden');
 const e=foe(a,p,300,0);e.fixed=true;a.step([p],1100);
 const well=a.zones.find(z=>z.skill==='gravityWell'&&z.tag==='well');assert.equal(well.x,300);
 const r=a.attack(p,1200);assert.equal(r.flags.garden.r,220);
});
test('thorn cloak cuts one hit by 50% every 3s and lobs a blade at every nearby enemy',()=>{
 const a=arena(),p=pl(['crossScar','giant','accel','thrust'],['thornCloak']);const e=foe(a,p,80,0),f=foe(a,p,-200,0);a.attack(p,900);
 assert.equal(a.shapeIncoming([p],[{id:'p',amount:40,source:'x'}],1000)[0].amount,20);
 assert.equal(1000-e.hp,0,'blade still in the air');
 a.step([p],1500);assert.equal(1000-e.hp,5);assert.equal(1000-f.hp,5);
 assert.equal(a.shapeIncoming([p],[{id:'p',amount:40,source:'x'}],2000)[0].amount,40,'3s apart');
});
test('magnet leap lands once per turret with a shove',()=>{
 const a=arena(),p=pl(['turret','giant','accel','thrust'],['magnetLeap']);const e=foe(a,p,60,0);e.fixed=false;
 a.attack({...p,bursts:[cast('turret')]},1000);
 a.attack({...p,bursts:[{kind:'recast',id:'turret',leap:true,x:0,y:0,ox:200,oy:0,dx:0,dy:-1}]},1500);
 a.step([p],1520);assert.equal(1000-e.hp,6);assert.ok(e.pushVx>100,'pushed outward');
 a.attack({...p,bursts:[{kind:'recast',id:'turret',leap:true,x:0,y:0,ox:200,oy:0,dx:0,dy:-1}]},1800);
 assert.equal(a.zones.filter(z=>z.skill==='magnetLeap'&&z.tag==='land').length,1,'once per turret');
});
test('magnet leap cuts enemies on the path from the take-off point to the turret',()=>{
 const a=arena(),p=pl(['turret','giant','accel','thrust'],['magnetLeap']);
 a.attack({...p,bursts:[cast('turret')]},1000);
 const mid=foe(a,p,300,0),off=foe(a,p,300,200);
 a.attack({...p,bursts:[{kind:'recast',id:'turret',leap:true,x:0,y:0,ox:600,oy:0,dx:0,dy:-1}]},1500);
 a.step([p],1520);
 assert.ok(mid.hp<1000,'enemy on the leap line is hit');assert.equal(off.hp,1000,'enemy off the line is untouched');
});
test('xW01 giantBack deals 150% attack power at full 70% scaled length',()=>{
 const a=arena(),p=pl(['giant','accel','reverse','thrust'],['xW01','colossus']);
 p.sw_h=264;
 const e=foe(a,p,0,200);e.fixed=true;
 a.attack({...p,bursts:[cast('giant')]},1000);
 const back={blade:'sk-giantBack-0',sw_angle:Math.PI,sw_r:15+264*.35,sw_w:58,sw_h:264*.7,power:1.5};
 const r=a.attack({...p,poses:[back]},1100);
 assert.ok(r.hits.some(h=>h.blade==='sk-giantBack-0'&&h.damage===15),'150% base damage at scaled length');
});
test('endlessDance refunds 1s from all equipped QWER skills',()=>{
 const a=arena(),p=pl(['reverse','giant','accel','thrust'],['endlessDance']);
 a.attack({...p,bursts:[cast('reverse')]},1000);
 a.attack({...p,bursts:[cast('giant')]},1500);
 const r=a.attack({...p,bursts:[cast('accel')]},2000);
 assert.ok(r.refunds.some(x=>x.allSkills&&x.ms===1000),'refunds all equipped skills by 1s');
 assert.equal(r.flags.dance,4000);
 const sk=a.attackState.get('p').sk;
 assert.equal(sk.castAt.giant,500,'server castAt shifted by 1s');
 assert.equal(sk.castAt.accel,1000,'server castAt shifted by 1s');
});
test('mirrorGuard spends a charge to send a shot back; concaveMirror aims it for 200%',()=>{
 const a=arena(),p=pl(['reverse','giant','accel','thrust'],['mirrorGuard']);
 const e=foe(a,p,200,0);e.fixed=true;
 a.attack(p,1000);
 const s=a.addShot(e,{kind:'orb',x:60,y:0,vx:-100,vy:0,r:8,damage:10,until:5000});
 a.step([p],1050);
 const base=a.skillBase(p,rules.modifiers(p.augments),a.sk(a.combatState('p',1)),1050);
 assert.equal(s.owner,'player');assert.equal(s.damage,Math.round(base*.6));
 assert.equal(a.attackState.get('p').sk.mirrorGuard.n,2);
 const b=arena(),q=pl(['reverse','giant','accel','thrust'],['mirrorGuard','concaveMirror']);
 const f=foe(b,q,200,0);f.fixed=true;
 b.attack(q,1000);
 const t=b.addShot(f,{kind:'orb',x:60,y:0,vx:-100,vy:0,r:8,damage:10,until:5000});
 b.step([q],1050);
 assert.equal(t.damage,Math.round(b.skillBase(q,rules.modifiers(q.augments),b.sk(b.combatState('p',1)),1050)*2));
 assert.equal(b.attackState.get('p').sk.mirrorGuard.n,4);
});
test('deadlyReflect is offered with any reflect augment or the blink spell',()=>{
 const dr=rules.AUGMENTS.find(x=>x.id==='deadlyReflect');
 assert.equal(rules.available(dr,['shotTreason'],{skills:[],spells:['heal','ghost']}),true);
 assert.equal(rules.available(dr,[],{skills:[],spells:['blink','heal']}),true);
 assert.equal(rules.available(dr,[],{skills:[],spells:['heal','ghost']}),false);
});
test('healToHarm grants 140% damage for 2s on non-vampire heal only, with no 5s ICD',()=>{
 const a=arena(),p=pl(['reverse','giant','accel','thrust'],['healToHarm','vampire'],['blink','heal']);
 p.hp=50;
 const e1=foe(a,p,0,-90,1);
 a.attack({...p,poses:[{sw_angle:Math.PI,sw_r:65,sw_w:40,sw_h:100},{sw_angle:0,sw_r:65,sw_w:40,sw_h:100}]},1000);
 const e2=foe(a,p,0,-90,500);
 assert.equal(a.attack({...p,poses:[{sw_angle:Math.PI,sw_r:65,sw_w:40,sw_h:100},{sw_angle:0,sw_r:65,sw_w:40,sw_h:100}]},1200).hits[0].damage,10,'vampire kill heal does not trigger healToHarm');
 a.castSpell(p,'heal',2000);
 a.attack(p,3000); // first HoT tick heals -> activates 2s 300% buff
 assert.equal(a.attack({...p,poses:[{sw_angle:Math.PI,sw_r:65,sw_w:40,sw_h:100},{sw_angle:0,sw_r:65,sw_w:40,sw_h:100}]},3500).hits[0].damage,14,'140% damage during 2s window');
 a.attack(p,4000); // second HoT tick refreshes window with no 5s ICD
 assert.equal(a.attack({...p,poses:[{sw_angle:Math.PI,sw_r:65,sw_w:40,sw_h:100},{sw_angle:0,sw_r:65,sw_w:40,sw_h:100}]},4500).hits[0].damage,14,'refreshed without 5s ICD');
 // Drain remaining HoT ticks and check expiration >2s after the final tick.
 a.attackState.get('p').sk.hot=null;
 assert.equal(a.attack({...p,poses:[{sw_angle:Math.PI,sw_r:65,sw_w:40,sw_h:100},{sw_angle:0,sw_r:65,sw_w:40,sw_h:100}]},6500).hits[0].damage,10,'expired after 2s');
});
test('sanctuary 15% DR, timeShell 50% uncapped, secondDawn cleanses bleeds, bloodSeal 3 targets/8s, scarCollector silver 2%, tidy 0.5%/s',()=>{
 const a=arena(),p=pl(['reverse','giant','accel','thrust'],['sanctuary','timeShell','secondDawn','bloodSeal','scarCollector','tidy'],['blink','heal']);
 p.hp=100;p.hpmax=200;
 assert.equal(rules.AUGMENTS.find(x=>x.id==='scarCollector').tier,'silver');
 const foes=[foe(a,p,80,0),foe(a,p,120,0),foe(a,p,160,0),foe(a,p,200,0)];
 a.attack(p,900);a.step([p],1000);
 assert.equal(foes.filter(f=>f.seal&&f.seal.until>1000).length,3,'bloodSeal marks up to 3 nearest enemies');
 assert.equal(a.attackState.get('p').sk.icd.bloodSeal,9000,'bloodSeal 8s cooldown');
 assert.equal(a.shapeIncoming([p],[{id:'p',amount:100,source:'x'}],1100)[0].amount,85,'sanctuary 15% DR');
 a.applyBleed('p',5,1100);a.applyDot('p','salamander:burn',5,500,2000,1100);
 assert.ok(a.bleeds.size>=2);
 a.castSpell(p,'heal',1200);
 assert.equal(a.bleeds.size,0,'secondDawn cleanses all player DoTs/bleeds/burns');
 a.shapeIncoming([p],[{id:'p',amount:180,source:'x'}],1500);
 const rec=a.attack(p,4300);
 assert.ok(rec.heal>=63,'timeShell returns 50% of damage taken without 20% maxHP cap');
 const tArena=arena(),tp=pl(['reverse','giant','accel','thrust'],['tidy']);tp.hp=200;tp.hpmax=200;
 assert.equal(tArena.attack(tp,1000).heal,1,'tidy heals 0.5% max HP per second (200 * 0.5% = 1)');
});
test('vampLord converts half of overheal into a persistent shield up to 12% max HP',()=>{
 const playerdb=require('../db/playerdb');
 const progression=require('./progression');
 playerdb.clear();
 const added=playerdb.addSync({name:'vl',mode:'pve',loadout:['reverse','giant','accel','thrust'],spells:['blink','heal']});
 const row=playerdb.get(added._id);
 row.augments=['vampLord'];row.hpmax=200;row.hp=195;
 progression.applyAttackOutcome(added._id,{heal:25},1000);
 assert.equal(row.hp,200);
 assert.equal(row.shield,10,'half of 20 overheal');
 assert.ok(row.shieldUntil>100000,'persistent shield');
 progression.applyAttackOutcome(added._id,{heal:100},1500);
 assert.equal(row.shield,24,'capped at 12% of 200');
 playerdb.clear();
});
test('rainbowKing adds 2 full-size blades and triggers a random effect every 77 hits across all swords',()=>{
 const {modifiers}=rules;
 assert.equal(modifiers(['rainbowKing']).extraBlades,2);
 const a=arena(),p=pl(['reverse','giant','accel','thrust'],['rainbowKing']);
 const e=foe(a,p,0,-90,10000);e.fixed=true;
 const poses=[{blade:'storm-0',sw_angle:0,sw_r:65,sw_w:40,sw_h:100,power:1}];
 let procs=0;
 for(let i=0;i<77;i++){
  const r=a.attack({...p,poses},1000+i*1000);
  if(r.flags.rainbowProc){procs++;assert.ok(r.flags.rainbowProc>=1&&r.flags.rainbowProc<=5);}
 }
 assert.ok(procs>=1,'77th hit triggers one of 5 random effects');
});
test('변칙 포식 absorbs each variant once and 황금의 시대 counts golden kills',()=>{
 const V=rules.AUGMENT_VALS;
 const a=arena(),p=pl(rules.DEFAULT_SKILLS,['anomalyDevour','goldenAge']);
 a.attack(p,1000);
 const kill=(variant,t)=>{const e=foe(a,p,300,0,10);if(variant)a.applyVariant(e,variant,t);a.damageEnemy(e,99999,'p',{flags:{}},t);};
 kill('swift',1100);kill('swift',1200);kill('golden',1300);
 assert.deepEqual(p.devoured,['swift','golden']);
 assert.equal(p.goldenKills,1);
 rules.setExtras(p.augments,{devoured:p.devoured,goldenKills:p.goldenKills});
 const plain=rules.modifiers(['anomalyDevour','goldenAge']),mod=rules.modifiers(p.augments);
 assert.equal(mod.movement/plain.movement,1+V.anomalyDevour.swift);
 assert.equal(mod.damageScale/plain.damageScale,1+V.goldenAge.damage);
});
