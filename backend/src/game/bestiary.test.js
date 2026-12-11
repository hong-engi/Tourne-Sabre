const {test}=require('node:test');
const assert=require('node:assert/strict');
const {EnemyArena}=require('./testArena');
const {TYPES}=require('./enemies');
const {SPECS}=require('./bestiary');
const {stats,xpForLevel}=require('../../../frontend/src/gameRules');
const playerdb=require('../db/playerdb');
const progression=require('./progression');
const player=(o={})=>({_id:'human',x:0,y:0,r:25,hp:100,lv:1,sw_angle:0,sw_r:65,sw_w:40,sw_h:100,...o});
const quiet=()=>{const a=new EnemyArena(()=>.3);a.reactSpread=0;a.cooldownJitter=0;a.nextSpawn=Infinity;a.startedAt=0;a.lastTime=1000;a.encounters=new Set([3,5,8,10,13,15]);return a;};

test('every new type spawns, acts and survives a long simulated fight without errors',()=>{
  for (const type of Object.keys(SPECS).filter(t=>SPECS[t].tier!=='part')) {
    const a=quiet(),p=player();
    const e=a.spawn(p,type,1000,{x:220,y:40});
    for (let now=1050;now<=16000;now+=50) {
      // The player strafes in a circle so attacks resolve and target moves.
      p.x=Math.cos(now/900)*120;p.y=Math.sin(now/900)*120;p.sw_angle=now/200;
      a.step([p],now);
      for (const h of a.hazards) assert.ok(Number.isFinite(h.armAt)&&Number.isFinite(h.until),`${type} hazard timing`);
    }
    assert.ok(a.enemies.every(o=>Number.isFinite(o.x)&&Number.isFinite(o.y)),`${type} positions stay finite`);
    assert.ok(a.state(16000).hazards.every(h=>Number.isFinite(h.armIn)),type);
    void e;
  }
});
test('elite and big drops keep the XP they are given',()=>{
  const a=quiet();
  const normal=a.dropOrb(0,0,26),elite=a.dropOrb(0,0,75,1),big=a.dropOrb(0,0,26,1);
  assert.deepEqual([normal.xp,elite.xp,big.xp],[26,75,26]);
});
test('big-enemy projectile size scale is present in the state sent to the client',()=>{
  const a=quiet(),e=a.spawn(player(),'sickler',1000,{x:300,y:0});
  e.big=1;e.r=Math.round(e.r*1.35);
  a.addShot(e,{kind:'sickle',x:0,y:0,vx:100,vy:0,r:11,damage:1,until:5000});
  const shot=a.state(1000).projectiles[0];
  assert.ok(Math.abs(shot.sizeScale-e.r/19)<1e-6);
  assert.ok(shot.r>11);
});
test('each completed PvE boss encounter drops an augment gem for each living participant',()=>{
  playerdb.clear();
  const joined=playerdb.addSync({id:'joined',mode:'pve',hp:100,hpmax:100,lv:1,loadout:['reverse','giant','accel','thrust']});
  const dead=playerdb.addSync({id:'dead',mode:'pve',hp:0,hpmax:100,lv:1});
  const a=quiet();a.lastPlayers=[joined,dead];
  const boss=a.spawn(joined,'swordsaint',1000,{x:500,y:0});
  a.damageEnemy(boss,boss.hp,'joined',{},1100);
  const gems=a.orbs.filter(o=>o.kind==='augment');
  assert.deepEqual(gems.map(o=>o.owner),['joined']);
  assert.equal(playerdb.get('joined').bonusAugments,0,'the reward waits for the gem pickup');
  assert.equal(a.collectOrb(gems[0].id,'dead'),null,'only the owner can take the gem');
  const gem=a.collectOrb(gems[0].id,'joined');
  progression.grantBossChoiceSync('joined',gem.count,!!gem.prismatic);
  assert.equal(playerdb.get('joined').bonusAugments,1);
  assert.equal(progression.playerRecord(playerdb.get('joined')).bonusAugments,1);
  assert.equal(playerdb.get('dead').bonusAugments,0);
  assert.ok(playerdb.get('joined').augmentOffer,'bonus creates a server-owned augment offer');
  progression.syncSync({id:'joined',xp:0,pos:{x:0,y:0},speed:{},bonusAugments:99});
  assert.equal(playerdb.get('joined').bonusAugments,1,'client cannot set the bonus count');
  playerdb.clear();
});
test('server sync heals each gained level once and ignores client bonus counts',()=>{
  playerdb.clear();
  playerdb.addSync({id:'leveling',mode:'pve',hp:50,hpmax:100,lv:1});
  const xp=xpForLevel(3),max=stats(3,[]).hpmax;
  progression.syncSync({id:'leveling',xp,pos:{},speed:{}});
  const healed=playerdb.get('leveling').hp;
  assert.ok(healed>50&&healed<=max);
  progression.syncSync({id:'leveling',xp,pos:{},speed:{}});
  assert.equal(playerdb.get('leveling').hp,healed,'repeat sync does not grant level healing again');
  playerdb.clear();
});
test('a shield can block and reverse a sword swung from the same position that lands with the opposite swing',()=>{
  for (const [type,variant] of [['shellback'],['valveKnight'],['charger','shield']]) {
    for (const blocked of [true,false]) {
      const a=quiet(),p=player();
      const guard=a.spawn(p,type,1000,{x:0,y:-110});
      Object.assign(guard,{facing:0,guarding:true,variant,shieldAngle:0});
      const hp=guard.hp;
      const poses=[blocked?-.18:.18,0].map(sw_angle=>({...p,sw_angle,blade:'main'}));
      const hit=a.attack({...p,poses},1100).hits.find(h=>h.id===guard.id);
      assert.equal(!!hit?.blocked,blocked,type);
      assert.equal(!!hit?.deflectSpin,blocked,type);
      assert.equal(guard.hp===hp,blocked,type);
    }
  }
});

test('a traveling attack uses its own direction while an explosion uses the player position',()=>{
  const a=quiet(),p=player();
  const guard=a.spawn(p,'shellback',1000,{x:110,y:0});
  Object.assign(guard,{facing:Math.PI,guarding:true});
  a.playerInfo.set(p._id,p);
  const hp=guard.hp;
  const line={owner:p._id,skill:'needleRain',shape:'line',x:200,y:0,angle:Math.PI,len:180,w:20,base:10,power:1,hitIds:new Set()};
  a.fireZone(line,p,1100);
  assert.ok(guard.hp<hp);
  const beforeBlast=guard.hp;
  a.fireZone({owner:p._id,skill:'bombCourier',shape:'circle',x:200,y:0,r:100,base:10,power:1,hitIds:new Set(),landedAt:1150,dirX:-1,dirY:0},p,1150);
  assert.equal(guard.hp,beforeBlast);
});
test('skeleton falls to a core first; finishing the core is the only kill that pays',()=>{
  const a=quiet(),p=player();
  const e=a.spawn(p,'skeleton',1000,{x:300,y:0});
  a.damageEnemy(e,e.hp+10000,'human',{},1000);
  assert.equal(e.phase,'core');assert.equal(e.hp,e.hpmax);
  assert.equal(a.reward('human').xp,0);
  a.damageEnemy(e,10000,'human',{},1000);
  a.damageEnemy(e,10000,'human',{},e.invulnUntil-1);
  assert.equal(e.hp,e.hpmax,'core is protected during transformation');
  a.damageEnemy(e,e.hp,'human',{},e.invulnUntil);
  assert.equal(a.orbs.reduce((s,o)=>s+o.xp,0),e.xp);assert.equal(a.reward('human').kills,1);
});
test('parts pay nothing and collapse with their owner',()=>{
  const a=quiet(),p=player();
  const b=a.spawn(p,'balloon',1000,{x:300,y:0});
  const parts=a.enemies.filter(o=>o.parentId===b.id);
  assert.equal(parts.length,2);
  a.damageEnemy(parts[0],99,'human',{});
  assert.equal(a.reward('human').xp,0);assert.equal(a.reward('human').kills,0);
  a.damageEnemy(b,999,'human',{});
  a.damageEnemy(b,999,'human',{});
  a.damageEnemy(b,999,'human',{});
  assert.ok(parts.every(o=>o.hp<=0));
});
test('centipede segments share the head health, once per blade pass',()=>{
  const a=quiet(),p=player();
  const head=a.spawn(p,'centipede',1000,{x:600,y:0});a.step([p],1050);
  const segs=a.enemies.filter(o=>o.type==='segment');
  assert.ok(segs.length>=2);
  const hp=head.hp;a.attackSerial=7;
  a.damageEnemy(segs[0],10,'human',{sweep:true});a.damageEnemy(segs[1],10,'human',{sweep:true});
  assert.equal(head.hp,hp-10);
  assert.ok(segs.every(s=>s.hp>0));
});
test('centipede links survive turns, rushes and contact with finite positions',()=>{
  const a=quiet(),p=player();
  const head=a.spawn(p,'centipede',1000,{x:400,y:0});
  let now=1050;
  a.step([p],now);
  const ids=head.body.slice();
  assert.ok(ids.length>0);
  const step=()=>{
    a.step([p],now+=50);
    assert.deepEqual(head.body,ids);
    let anchor=head;
    for (const id of ids) {
      const link=a.byId(id);
      assert.equal(link.parentId,head.id);
      const gap=Math.hypot(link.x-anchor.x,link.y-anchor.y);
      assert.ok(Number.isFinite(gap)&&gap>0);
      anchor=link;
    }
  };
  for (let i=0;i<10;i++) step();
  p.x=head.x+400;p.y=head.y+200;
  for (let i=0;i<20;i++) step();
  Object.assign(head,{phase:'run',passThrough:true,runEndX:head.x-300,runEndY:head.y});
  for (let i=0;i<15;i++) step();
  p.x=head.x+20;p.y=head.y;
  step();
});

test('enemy types define finite positive health and collision radius',()=>{
  for (const [type,spec] of Object.entries(TYPES)) {
    assert.ok(Number.isFinite(spec.hp)&&spec.hp>0,type);
    assert.ok(Number.isFinite(spec.r)&&spec.r>0,type);
  }
});

test('distinct traps each apply damage during the same frame',()=>{
  const a=quiet(),p=player();
  const source=a.spawn(p,'brood',1000,{x:200,y:0});
  const trap={kind:'circle',x:p.x,y:p.y,r:40,armAt:1000,until:3000,damage:14,once:true,trap:true};
  a.addHazard(source,trap);
  a.addHazard(source,trap);
  assert.equal(a.step([p],1050).filter(d=>d.amount===trap.damage).length,2);
  assert.ok(a.step([p],1100).every(d=>d.amount!==trap.damage));
});

test('leech is invulnerable while lunging and hits even if player moves away; sickler hits twice on return',()=>{
  const a=quiet(),p=player();
  const l=a.spawn(p,'leech',1000,{x:30,y:0});
  l.phase='lunge';l.phaseUntil=1300;l.aimX=-1;l.aimY=0;l.invulnUntil=1300;l.passThrough=true;
  a.damageEnemy(l,50,'human',{},1020);
  assert.equal(l.hp,l.hpmax,'leech is invulnerable during lunge');
  const dmg=a.step([p],1030);
  assert.ok(dmg.some(d=>d.source==='leech:contact'));
  assert.ok(a.playerCorrections.length>0,'player is knocked back');

  const s=a.spawn(p,'sickler',2000,{x:200,y:0});
  const shot=a.addShot(s,{kind:'sickle',x:0,y:0,vx:-200,vy:0,r:11,damage:13,until:5000,pierce:true});
  assert.equal(a.step([p],2050).filter(d=>d.source==='sickler').length,1);
  shot.returning=true;shot.hitIds=[];shot.x=0;shot.y=0;
  assert.equal(a.step([p],3000).filter(d=>d.source==='sickler').length,1,'returning boomerang can hit the same player again');
});

test('a balloon shield absorbs a hit without also damaging its owner',()=>{
  const a=quiet(),p=player();
  const owner=a.spawn(p,'balloon',1000,{x:200,y:0});
  const activeParts=()=>a.enemies.filter(e=>e.hp>0&&e.parentId===owner.id);
  const before=activeParts().length;
  assert.ok(before>0);
  a.damageEnemy(owner,10,p._id,{},1050);
  assert.equal(owner.hp,owner.hpmax);
  assert.equal(activeParts().length,before-1);
  assert.equal(owner.invulnUntil,1350);
  // Popping a balloon grants 0.3s invulnerability so follow-up hits do not chain-pop balloons.
  a.damageEnemy(owner,10,p._id,{},1349);
  assert.equal(owner.hp,owner.hpmax);
  assert.equal(activeParts().length,before-1);
  a.damageEnemy(owner,10,p._id,{},1350);
  assert.equal(owner.hp,owner.hpmax);
  assert.equal(activeParts().length,before-2);
});

test('a decoy mirrors its owner’s health without taking independent damage',()=>{
  const a=quiet(),p=player();
  const owner=a.spawn(p,'masker',1000,{x:240,y:0});
  a.step([p],1050);
  const decoy=a.enemies.find(e=>e.parentId===owner.id&&e.type==='decoy');
  assert.ok(decoy);
  const hp=owner.hp;
  a.damageEnemy(decoy,50,p._id,{},1100);
  assert.equal(owner.hp,hp);
  assert.equal(decoy.hp,owner.hp);
});

test('a sword deflected by the gatekeeper shield cannot also damage it',()=>{
  const a=quiet(),p=player();
  const guard=a.spawn(p,'gatekeeper',1000,{x:100,y:0});
  const partner=a.byId(guard.pairId);
  partner.x=300;partner.y=0;guard.roleCheckAt=partner.roleCheckAt=0;
  a.step([p],1050);
  guard.x=0;guard.y=-110;
  const hp=guard.hp;
  const result=a.attack(p,1100);
  assert.ok(result.hits.some(hit=>hit.deflectSpin));
  assert.equal(guard.hp,hp);
});

test('a duelist sword sweep includes its blade metadata in the hazard snapshot',()=>{
  const a=quiet(),p=player();
  const duelist=a.spawn(p,'duelist',1000,{x:200,y:0});
  duelist.nextAttack=0;
  a.step([p],1050);
  const sweep=a.hazards.find(h=>h.sourceId===duelist.id&&h.sweep);
  assert.ok(sweep);
  const row=a.state(1050).hazards.find(h=>h.id===sweep.id);
  assert.ok(row.sweep&&row.redSabre);
});

test('a boss death removes its living summons and active hazards',()=>{
  const a=quiet(),p=player();
  const boss=a.spawn(p,'rootcrown',1000,{x:300,y:0},15);
  boss.nextAttack=0;
  a.step([p],1050);
  const summons=a.enemies.filter(e=>e.parentId===boss.id||e.summonerId===boss.id);
  assert.ok(summons.some(e=>e.hp>0));
  assert.ok(a.hazards.some(h=>h.sourceId===boss.id));
  a.damageEnemy(boss,boss.hpmax*10,p._id,{},1100);
  assert.ok(summons.every(e=>e.hp<=0));
  assert.ok(a.hazards.every(h=>h.sourceId!==boss.id&&h.parentBossId!==boss.id));
});

test('the forge snapshot carries the current heat value',()=>{
  const a=quiet(),p=player();
  const forge=a.spawn(p,'forge',1000,{x:200,y:0});
  forge.nextAttack=0;
  a.step([p],1050);
  assert.ok(forge.heat>0);
  assert.equal(a.snapshot(1050).find(e=>e.id===forge.id).heat,forge.heat);
});

test('destroying the resonance bell removes its pending hazard rings',()=>{
  const a=quiet(),p=player();
  const maestro=a.spawn(p,'maestro',1000,{x:250,y:0});
  Object.assign(maestro,{phase:'hunt',pattern:2,nextAttack:0});
  a.step([p],1050);
  assert.ok(a.hazards.some(h=>h.art==='resonanceRipple'));
  const bell=a.byId(maestro.bellId);
  a.damageEnemy(bell,bell.hpmax*10,p._id,{},1100);
  assert.ok(a.hazards.every(h=>h.art!=='resonanceRipple'));
});

test('the paired boss grants its PvP completion reward only once, after both die',()=>{
  const a=quiet(),p=player();
  const first=a.spawn(p,'gatekeeper',1000,{x:200,y:0}),second=a.byId(first.pairId);
  // Exercise reward accounting independently of PvP spawn scaling.
  a.mode='pvp';
  first.role=second.role='attack';
  a.damageEnemy(first,first.hpmax*10,p._id,{},1100);
  a.damageEnemy(first,first.hpmax*10,p._id,{},1650);
  assert.deepEqual(a.bossKills,[]);
  assert.equal(a.reward(p._id).xp,0);
  a.damageEnemy(second,second.hpmax*10,p._id,{},1750);
  assert.deepEqual(a.bossKills,[p._id]);
  assert.equal(a.reward(p._id).bossKill,true);
  const reward=a.reward(p._id).kills;
  a.damageEnemy(second,second.hpmax*10,p._id,{},1800);
  assert.deepEqual(a.bossKills,[p._id]);
  assert.equal(a.reward(p._id).kills,reward);
});

test('a swordsaint dash deals damage and knockback once per crossed player',()=>{
  const a=quiet(),p=player();
  const e=a.spawn(p,'swordsaint',1000,{x:900,y:0},5);
  a.step([p],1050);
  Object.assign(e,{pattern:3,phaseUntil:1070});
  a.step([p],1070);
  p.x=-100;
  const hits=[],knocks=[];
  for(let t=1110;t<=2410;t+=40){
    hits.push(...a.step([p],t).filter(d=>d.source==='swordsaint:dash'));
    knocks.push(...a.playerCorrections.filter(c=>c.src===`${e.id}:dash`));
  }
  assert.equal(hits.length,1);
  assert.ok(Number.isFinite(hits[0].amount)&&hits[0].amount>0);
  assert.equal(knocks.length,1);
  assert.ok(knocks[0].dvx<0);
});

test('a PvE boss closes the field into a ring that holds enemies until the boss dies',()=>{
  const a=new EnemyArena(()=>.4),p=player();
  a.reactSpread=0;a.step([p],0);a.nextSpawn=Infinity;
  a.step([p],200001);a.step([p],201100);
  const boss=a.enemies.find(e=>e.type==='swordsaint');
  assert.ok(boss&&a.bossRing,'ring opens with the boss');
  const far=a.spawn(p,'stalker',200001,{x:a.bossRing.x+1500,y:a.bossRing.y});far.x=a.bossRing.x+1500;far.y=a.bossRing.y;
  a.step([p],205000);
  const ring=a.state(205000).bossRing;
  assert.ok(Math.hypot(far.x-ring.x,far.y-ring.y)+far.r<=ring.r,'held inside');
  boss.hp=0;a.step([p],205100);
  assert.equal(a.bossRing,null);assert.equal(a.state(205100).bossRing,undefined);
});
test('the forge publishes its steam cones as hazards without leaking the internal field',()=>{
  const a=quiet(),p=player();
  const forge=a.spawn(p,'forge',1000,{x:220,y:0});
  forge.hp=forge.hpmax*.4;
  Object.assign(forge,{phase:'hunt',heat:3,nextAttack:0});
  a.step([p],1050);
  assert.equal(forge.ventHazards.length,4);
  assert.ok(forge.ventHazards.every(v=>a.state(1050).hazards.some(h=>h.id===v.hazard.id)));
  assert.ok(!Object.hasOwn(a.snapshot(1050).find(e=>e.id===forge.id),'ventHazards'));
});

test('a guarded valve knight only takes sword damage from the open side',()=>{
  const {onDamage}=require('./bestiary');
  const a=quiet(),p=player();
  const knight=a.spawn(p,'valveKnight',1000,{x:400,y:0});
  Object.assign(knight,{facing:Math.PI,guarding:true});
  assert.equal(onDamage(a,knight,10,{nx:1,ny:0},1000),0);
  assert.ok(onDamage(a,knight,10,{nx:-1,ny:0},1000)>0);
});

test('clockhand swings 60/90/120 alternating fans while turning head and attack, then throws a growing boomerang that leaves two arc scars before returning',()=>{
  const a=quiet(),p=player(),e=a.spawn(p,'clockhand',1000,{x:150,y:0}),seen=new Map();
  let maxScale=1,sawShot=false,sawScar=false,returned=false;
  const dg=(x,y)=>Math.atan2(Math.sin(x-y),Math.cos(x-y))*180/Math.PI;
  for (let now=1050;now<=9000;now+=25) {
    a.step([p],now);
    for (const h of a.hazards) {
      if (h.sourceId===e.id&&h.bladeArt==='clockhand'&&h.damage>0) {
        if (!seen.has(h.id)) seen.set(h.id,{angle:h.angle,faces:[],spread:h.spread,length:h.length,sweepReverse:!!h.sweepReverse,warn:h.armAt-now});
        if (now>=h.armAt&&now<=h.until) seen.get(h.id).faces.push(e.facing);
      }
      if (h.sourceId===e.id&&h.art==='clockScar') {
        assert.ok(sawShot,'swings leave no scar');
        assert.equal(h.kind,'ring');
        assert.equal(h.gapCount,2);
        sawScar=true;
      }
    }
    const shot=a.projectiles.find(s=>s.kind==='clockhand'&&s.sourceId===e.id);
    if (shot) {
      sawShot=true;
      maxScale=Math.max(maxScale,shot.sizeScale||1);
    } else if (sawShot&&!e.unarmed) {
      returned=true;
      break;
    }
  }
  const fans=[...seen.values()];
  assert.equal(fans.length,3);
  assert.deepEqual(fans.map(f=>Math.round(f.spread*180/Math.PI)),[60,90,120]);
  assert.ok(fans[0].length<fans[1].length&&fans[1].length<fans[2].length,'each swing reaches farther');
  assert.deepEqual(fans.map(f=>f.sweepReverse),[false,true,false]);
  assert.ok(fans.every(f=>f.warn>=300));
  const edge=(f,side)=>f.angle+(f.sweepReverse?-1:1)*side*f.spread/2;
  for (let k=1;k<3;k++) assert.ok(Math.abs(dg(edge(fans[k],-1),edge(fans[k-1],1)))<.01,'each swing starts where the last one ended');
  const turned=fans.map(f=>dg(f.faces[f.faces.length-1],f.faces[0]));
  assert.ok(turned[0]>10&&turned[1]<-10&&turned[2]>10,'head turns with each swing');
  assert.ok(sawShot,'throws hour hand after 3 swings');
  assert.ok(maxScale>1.15,'boomerang grows as it flies out');
  assert.ok(sawScar,'leaves a scar before returning');
  assert.ok(returned,'boomerang returns to clockhand');
});

test('killing the clockhand while its thrown hand carves leaves the scar unfinished',()=>{
  const a=quiet(),p=player(),e=a.spawn(p,'clockhand',1000,{x:150,y:0});
  let now=1050,mark;
  for (;now<=9000&&!mark;now+=25) {a.step([p],now);mark=a.hazards.find(h=>h.sourceId===e.id&&h.art==='clockScar');}
  assert.ok(mark,'starts carving');
  const gap=mark.gapSize;
  assert.ok(gap>72*Math.PI/180+.1,'arcs are not complete yet');
  e.hp=0;
  for (const end=now+400;now<end;now+=25) a.step([p],now);
  assert.ok(a.hazards.includes(mark),'the cut part stays');
  assert.equal(mark.gapSize,gap);
  assert.ok(!a.projectiles.some(s=>s.kind==='clockhand'&&s.until>now),'the thrown hand is gone');
});
