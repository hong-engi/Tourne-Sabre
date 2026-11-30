import {Player} from './object';
import {createSkills, activate, updateWeapon, skillSnapshot, addKills, chainRefund, executeRefund, setSkillPause} from './skills';
function player() {const p = new Player('test'); p.skills = createSkills(); return p;}
test('reversal persists, cooldown prevents repeated toggles', () => {
  const p = player();
  expect(activate(p,'KeyQ',100)).toBe('reverse');
  expect(activate(p,'KeyQ',101)).toBe(false);
  updateWeapon(p,200,1/30);
  expect(p.sw_angle).toBeGreaterThan(0);
  expect(activate(p,'KeyQ',3401)).toBe('reverse');
  expect(p.skills.direction).toBe(1);
});
test('giant and haste stack and expire without permanently changing the weapon', () => {
  const p = player(); activate(p,'KeyW',100); activate(p,'KeyE',100);
  updateWeapon(p,200,1/30);
  expect(p.sw_h).toBeCloseTo(181.5); expect(p.sw_speed).toBeCloseTo(Math.PI*1.5);
  updateWeapon(p,3300,1/30);
  expect(p.sw_h).toBeCloseTo(110); expect(p.sw_w).toBe(44); expect(p.sw_speed).toBe(Math.PI);
});
test('thrust locks the sword against movement changes, reaches its target and resumes rotation afterward', () => {
  const p = player(); p.sw_angle=-Math.PI/2; p.skills.facing={x:0,y:-1}; activate(p,'KeyR',100);
  for(const now of [101,200]){
    p.skills.facing={x:-1,y:0};updateWeapon(p,now,1/60);expect(p.sw_angle).toBe(-Math.PI/2);
  }
  updateWeapon(p,275,1/30);
  const enemy = new Player('target',270,0);
  expect(p.trytohit(enemy)).toBe(true);
  expect(p.attackMultiplier).toBe(2.4);
  for(const now of [300,449]){updateWeapon(p,now,1/60);expect(p.sw_angle).toBe(-Math.PI/2);}
  updateWeapon(p,500,0);
  expect(p.trytohit(enemy)).toBe(false);
  expect(p.sw_r).toBe(70);
  updateWeapon(p,501,1/60);expect(p.sw_angle).not.toBe(-Math.PI/2);
});

test('HUD snapshots distinguish instant cast, cooldown, and ready with augmented timings',()=>{
  const p=player();activate(p,'KeyQ',100);
  expect(skillSnapshot(p,150)[0].state).toBe('active');
  expect(skillSnapshot(p,500)[0].state).toBe('cooldown');
  expect(skillSnapshot(p,3400)[0].state).toBe('ready');
  p.augments=['haste','duration'];activate(p,'KeyE',1200);activate(p,'KeyW',1200);
  const bar=skillSnapshot(p,1300);
  expect(bar[2].cooldown).toBe(4500);expect(bar[1].duration).toBe(4000);expect(bar[1].activeRemaining).toBe(3900);
});
test('Q whips one full turn in the reversed direction, then keeps the normal speed',()=>{
  const {Player}=require('./object');const {createSkills,activate,updateWeapon,Q_SPIN_MS}=require('./skills');
  const p=new Player('test');p.skills=createSkills();p.augments=[];p.sw_angle=0;
  activate(p,'KeyQ',0);
  let travelled=0;for(let t=0;t<Q_SPIN_MS;t+=10){const before=p.sw_angle;updateWeapon(p,t,.01);travelled+=Math.atan2(Math.sin(p.sw_angle-before),Math.cos(p.sw_angle-before));}
  expect(p.skills.direction).toBe(-1);
  expect(Math.abs(travelled)).toBeCloseTo(Math.PI*2,1);expect(travelled).toBeGreaterThan(0);
  updateWeapon(p,Q_SPIN_MS+10,.01);expect(p.sw_speed).toBeCloseTo(-Math.PI);
});
test('팽이 charges to double spin and damage, then loses the bonus while moving',()=>{
  const p=player();p.augments=['top'];
  updateWeapon(p,1000,1);
  expect(p.combatState.top).toBe(1);
  expect(p.sw_speed).toBeCloseTo(Math.PI*2);
  expect(p.attackMultiplier).toBe(2);
  p.speed.x=14;
  updateWeapon(p,3500,2.5);
  expect(p.combatState.top).toBe(.5);
  expect(p.attackMultiplier).toBe(1.5);
  updateWeapon(p,6000,2.5);
  expect(p.combatState.top).toBe(0);
  expect(p.attackMultiplier).toBe(1);
});
test('회오리 베기 extends the reverse swing and boosts only its damage',()=>{
  const p=player();p.augments=['cyclone'];
  expect(activate(p,'KeyQ',0)).toBe('reverse');
  updateWeapon(p,150,0);
  expect(p.sw_h).toBeCloseTo(275);
  expect(p.attackMultiplier).toBeCloseTo(2.25); // reverse ×1.5 × cyclone ×1.5
  updateWeapon(p,300,0);
  expect(p.sw_h).toBeCloseTo(110);
  expect(p.attackMultiplier).toBe(1);
});
test('질주 칼날 adds +100% blade length at rest and +15% at full speed, stacking additively with 장검',()=>{
  const p=player();p.augments=['runner'];
  updateWeapon(p,100,0);
  expect(p.sw_h).toBeCloseTo(220);
  p.speed.x=7;
  updateWeapon(p,200,0);
  expect(p.sw_h).toBeCloseTo(173.25);
  p.speed.x=14;
  updateWeapon(p,300,0);
  expect(p.sw_h).toBeCloseTo(126.5);
  p.augments=['runner','length'];p.speed.x=0;
  updateWeapon(p,400,0);
  expect(p.sw_h).toBeCloseTo(253);
});
test('첫 박자 swells the blade while waiting and keeps it swollen through the 2s hit window',()=>{
  const p=player();p.augments=['firstBeat'];
  updateWeapon(p,3100,0);
  expect(p.sw_h).toBeCloseTo(165);
  p.skills.lastHitAt=3100;p.skills.firstBeatUntil=5100;
  updateWeapon(p,3200,0);
  expect(p.sw_h).toBeCloseTo(165);
  updateWeapon(p,5101,0);
  expect(p.sw_h).toBeCloseTo(110);
});
const loadoutPlayer=(skills,spells=['blink','heal'])=>{const p=player();p.loadout=skills;p.spells=spells;p.augments=[];p.sw_angle=0;return p;};
test('쌍검 reduces both swords to 75%, preserves other blades and restores the main sword on expiry',()=>{
  for(const augments of [['doubleEdge'],['doubleEdge','xR01']]) {
    const p=loadoutPlayer(['twinBlade','giant','accel','turret']);p.augments=augments;
    activate(p,'KeyQ',0);activate(p,'KeyW',0);activate(p,'KeyE',0);updateWeapon(p,100,0);
    expect(p.blades.find(b=>b.blade==='main').power).toBe(.75);
    expect(p.blades.find(b=>b.blade==='twin').power).toBe(.75);
    expect(p.blades.find(b=>b.blade==='back').power).toBe(.6);
    expect(p.attackMultiplier).toBeCloseTo(1.33*.75);
    expect(p.sw_speed).toBeCloseTo(Math.PI*1.5);
    updateWeapon(p,3000,0);
    expect(p.blades.find(b=>b.blade==='twin')).toBeUndefined();
    expect(p.blades.find(b=>b.blade==='main').power).toBe(1);
    expect(p.attackMultiplier).toBe(1);
  }
});
test('검 포탑 deals full power and keeps both copied 쌍검 swords at 75%',()=>{
  const p=loadoutPlayer(['turret','twinBlade','giant','accel']);p.augments=['turretCommand'];
  activate(p,'KeyQ',0);updateWeapon(p,50,0);
  expect(p.blades.find(b=>b.blade==='turret-1').power).toBe(1);
  activate(p,'KeyW',100);updateWeapon(p,150,0);
  expect(p.blades.find(b=>b.blade==='turret-1').power).toBe(.75);
  expect(p.blades.find(b=>b.blade==='turret-1/twin').power).toBe(.75);
  updateWeapon(p,3100,0);
  expect(p.blades.find(b=>b.blade==='turret-1').power).toBe(1);
});
test('skills follow the loadout: any skill on any key, state keyed by skill id',()=>{
  const p=loadoutPlayer(['slam','thrust','dash','turret']);
  expect(activate(p,'KeyW',100)).toBe('thrust');expect(p.skills.until.thrust).toBe(450);
  const bar=skillSnapshot(p,200);
  expect(bar.map(s=>`${s.key}:${s.id}`)).toEqual(['Q:slam','W:thrust','E:dash','R:turret','D:blink','F:heal']);
  expect(bar[1].state).toBe('active');
  expect(activate(p,'KeyQ',300)).toBe('slam');
  expect(p.skills.bursts).toEqual([{kind:'slam',x:p.pos.x,y:p.pos.y}]);
});
test('dash lunges along the facing direction and sweeps the blade across the front',()=>{
  const p=loadoutPlayer(['dash','giant','accel','thrust']);p.pos.x=0;p.pos.y=0;p.skills.facing={x:1,y:0};
  activate(p,'KeyQ',0);
  const angles=[];
  for(let t=10;t<=250;t+=20){updateWeapon(p,t,.02);angles.push(p.sw_angle);expect(p.combatState.dash).toBe(true);}
  expect(p.pos.x).toBeGreaterThan(200);expect(p.pos.y).toBeCloseTo(0);
  // The blade starts on one side of the facing direction and ends on the other.
  const side=a=>-Math.cos(a);
  expect(Math.sign(side(angles[0]-Math.PI/2))).not.toBe(0);
  expect(angles[0]).toBeGreaterThan(angles[angles.length-1]);
  expect(p.attackMultiplier).toBeCloseTo(1.8);
  updateWeapon(p,300,.02);expect(p.combatState.dash).toBe(false);const x=p.pos.x;updateWeapon(p,320,.02);expect(p.pos.x).toBe(x);
});
test('turret stands where it was placed, twin blade mirrors the sword, boomerang flies out and back',()=>{
  const p=loadoutPlayer(['turret','twinBlade','boomerang','thrust']);p.pos.x=50;p.pos.y=60;p.skills.facing={x:0,y:-1};
  activate(p,'KeyQ',0);activate(p,'KeyW',0);activate(p,'KeyE',0);
  p.pos.x=400;updateWeapon(p,450,.02);
  const blade=name=>p.blades.find(b=>b.blade.startsWith(name));
  expect(blade('turret')).toMatchObject({x:50,y:60});
  expect(blade('twin')).toBeUndefined(); // The thrown sword leaves this slot empty.
  // At the apex the boomerang is where it was thrown toward, not dragged along with the player.
  expect(blade('boomerang').x).toBeCloseTo(50);expect(blade('boomerang').y).toBeCloseTo(60-320);
  p.pos.x=50;updateWeapon(p,150,.02);p.pos.x=400;updateWeapon(p,200,.02);
  expect(blade('boomerang').x).toBeCloseTo(50);expect(blade('boomerang').y).toBeLessThan(60-150);
  // On the way back it homes to the player's current position.
  updateWeapon(p,880,.02);expect(Math.hypot(blade('boomerang').x-400,blade('boomerang').y-60)).toBeLessThan(120);
  updateWeapon(p,950,.02);expect(blade('boomerang')).toBeUndefined();expect(blade('twin')).toBeDefined();
  updateWeapon(p,6100,.02);expect(blade('turret')).toBeUndefined();expect(blade('twin')).toBeUndefined();
});
test('extra swords share the circle evenly instead of overlapping',()=>{
  const p=loadoutPlayer(['twinBlade','giant','accel','thrust']);p.augments=['doubleEdge'];
  activate(p,'KeyQ',0);updateWeapon(p,100,.02);
  const angle=name=>p.blades.find(b=>b.blade===name).sw_angle-p.sw_angle;
  expect(angle('twin')).toBeCloseTo(Math.PI*2/3);expect(angle('back')).toBeCloseTo(Math.PI*4/3);
  const back=p.blades.find(b=>b.blade==='back');
  expect(back.sw_h).toBeLessThan(p.sw_h);
  expect(back.sw_r+back.sw_h/2).toBeCloseTo(p.sw_r+p.sw_h/2);
});
test('turrets copy the player sword, including giant size',()=>{
  const p=loadoutPlayer(['turret','giant','accel','thrust']);p.augments=['turretCommand'];
  activate(p,'KeyQ',0);activate(p,'KeyW',0);updateWeapon(p,100,.02);
  const t=p.blades.find(b=>b.blade.startsWith('turret'));
  expect(t.sw_h).toBe(p.sw_h);expect(t.sw_w).toBe(58);
});

test('turret thrust locks its own sword angle and extends with the player',()=>{
  const p=loadoutPlayer(['turret','thrust','giant','accel']);p.augments=['turretCommand'];
  activate(p,'KeyQ',0);updateWeapon(p,100,.1);
  const angle=p.blades.find(b=>b.blade==='turret-1').sw_angle;
  p.sw_angle=2;activate(p,'KeyW',100);updateWeapon(p,275,.02);
  const t=p.blades.find(b=>b.blade==='turret-1');
  expect(t.sw_angle).toBe(angle);expect(t.sw_r).toBeCloseTo(p.sw_r);expect(t.sw_r).toBeGreaterThan(200);
  updateWeapon(p,500,.02);expect(p.blades.find(b=>b.blade==='turret-1').sw_r).toBe(70);
});

test('without 분신 지휘 a turret swings only its own sword and copies no skills',()=>{
  const p=loadoutPlayer(['turret','twinBlade','giant','slam']);
  p.pos.x=50;p.pos.y=60;activate(p,'KeyQ',0);
  p.pos.x=800;activate(p,'KeyW',100);activate(p,'KeyE',100);activate(p,'KeyR',100);updateWeapon(p,150,.02);
  const own=p.blades.filter(b=>b.blade.startsWith('turret'));
  expect(own.map(b=>b.blade)).toEqual(['turret-1']);
  expect(own[0].sw_h).toBe(p.skills.turrets[0].copy.sw_h);
  expect(p.skills.turrets[0].copy.skills.until.giant||0).toBe(0);
  expect(p.skills.bursts.filter(b=>b.source)).toHaveLength(0);
});
test('turrets cast twin blade and boomerang from their own fixed position',()=>{
  const p=loadoutPlayer(['turret','twinBlade','boomerang','dash']);p.augments=['turretCommand'];
  p.pos.x=50;p.pos.y=60;activate(p,'KeyQ',0);
  p.pos.x=800;p.skills.facing={x:1,y:0};
  activate(p,'KeyW',100);activate(p,'KeyE',100);activate(p,'KeyR',100);
  updateWeapon(p,230,.02);
  expect(p.blades.find(b=>b.blade==='turret-1')).toMatchObject({x:50,y:60});
  expect(p.blades.find(b=>b.blade==='turret-1/twin')).toBeUndefined();
  updateWeapon(p,550,.02);
  expect(p.blades.find(b=>b.blade==='turret-1/boomerang')).toMatchObject({x:370,y:60,power:1.5});
  updateWeapon(p,990,.02);
  expect(p.blades.find(b=>b.blade==='turret-1/boomerang').x).toBeLessThan(80);
  updateWeapon(p,6100,.02);expect(p.blades.some(b=>b.blade.startsWith('turret-'))).toBe(false);
});

test('two turrets copy slam, expire independently and never recursively summon',()=>{
  const p=loadoutPlayer(['turret','slam','reverse','accel']);p.augments=['turretTwin','aftershock','turretCommand','haste','haste','haste','haste'];
  p.pos.x=500;activate(p,'KeyQ',0);p.pos.x=700;activate(p,'KeyQ',8400);
  expect(p.skills.turrets).toHaveLength(2);
  expect(p.skills.turrets.every(t=>t.copy.skills.turrets.length===0)).toBe(true);
  p.pos.x=1000;activate(p,'KeyW',8401);updateWeapon(p,8402,.02);
  expect(p.skills.bursts).toEqual([
    {kind:'slam',x:1000,y:0},
    {kind:'slam',x:500,y:0,source:'turret-1'},
    {kind:'slam',x:700,y:0,source:'turret-2'},
  ]);
  p.skills.bursts=[];updateWeapon(p,9002,.02);
  expect(p.skills.bursts.map(b=>b.source)).toEqual([undefined,'turret-2']);
  expect(p.skills.turrets.map(t=>t.id)).toEqual([2]);
  p.skills.bursts=[];updateWeapon(p,9003,.02);expect(p.skills.bursts).toHaveLength(0);
  activate(p,'KeyE',9050);activate(p,'KeyR',9050);updateWeapon(p,9100,.02);
  expect(p.skills.turrets.every(t=>t.copy.skills.direction===p.skills.direction)).toBe(true);
  expect(p.skills.turrets.every(t=>t.copy.sw_speed===p.sw_speed)).toBe(true);
  updateWeapon(p,9601,.02);
  expect(p.skills.bursts.filter(b=>b.kind==='aftershock')).toEqual([
    {kind:'aftershock',x:1000,y:0},
    {kind:'aftershock',x:700,y:0,source:'turret-2'},
  ]);
});

test('rapid slam casts each leave two aftershocks at their original positions',()=>{
  const p=loadoutPlayer(['slam','turret','reverse','accel']);
  p.augments=['aftershock'];p.noCooldown=true;
  activate(p,'KeyQ',100);
  p.pos.x=300;activate(p,'KeyQ',450);
  updateWeapon(p,1650,0);
  expect(p.skills.bursts.filter(b=>b.kind==='aftershock').map(b=>b.x)).toEqual([0,300,0,300]);
});

test('noCooldown skips skill and spell cooldowns while preserving thrust duration, turret recall and expansion casts',()=>{
  const p=loadoutPlayer(['reverse','giant','thrust','turret'],['blink','heal']);
  p.noCooldown=true;
  expect(activate(p,'KeyQ',0)).toBe('reverse');
  expect(activate(p,'KeyQ',10)).toBe('reverse');
  expect(activate(p,'KeyW',10)).toBe('giant');
  expect(activate(p,'KeyW',20)).toBe('giant');
  expect(activate(p,'KeyE',20)).toBe('thrust');
  expect(activate(p,'KeyE',50)).toBe(false);
  expect(activate(p,'KeyE',400)).toBe('thrust');
  expect(Number.isNaN(p.skills.charges)).toBe(false);
  expect(activate(p,'KeyD',400)).toBe('blink');
  expect(activate(p,'KeyD',410)).toBe('blink');

  p.augments=['xR02'];
  expect(activate(p,'KeyR',500)).toBe('turret');
  expect(activate(p,'KeyR',520)).toBe('turretRecall');
  expect(activate(p,'KeyR',540)).toBe('turret');

  const exp=loadoutPlayer(['iaido','reverse','giant','accel']);
  exp.noCooldown=true;
  expect(activate(exp,'KeyQ',1000)).toBe('iaido');
  expect(activate(exp,'KeyQ',1010)).toBe('iaido');
});

test('dash invulnerability ends on time and thrust poses identify both attack legs',()=>{
 const p=loadoutPlayer(['dash','thrust','boomerang','twinBlade']);
 activate(p,'KeyQ',0);updateWeapon(p,250,.01);expect(p.pos.y).toBeLessThan(-315);expect(p.combatState.dashInvulnerable).toBe(true);
 updateWeapon(p,659,0);expect(p.combatState.dashInvulnerable).toBe(true);
 updateWeapon(p,660,0);expect(p.combatState.dashInvulnerable).toBe(false);
 activate(p,'KeyW',1000);updateWeapon(p,1100,0);expect(p.blades[0]).toMatchObject({thrustToken:1,thrustPhase:'out'});
 updateWeapon(p,1200,0);expect(p.blades[0]).toMatchObject({thrustToken:1,thrustPhase:'return'});
});

test('artillery stocks two turret charges that refill one at a time',()=>{
  const p=loadoutPlayer(['turret','slam','reverse','accel']);p.augments=['turretTwin'];
  expect(activate(p,'KeyQ',0)).toBe('turret');
  expect(activate(p,'KeyQ',100)).toBe('turret');
  expect(p.skills.turrets).toHaveLength(2);
  expect(activate(p,'KeyQ',200)).not.toBe('turret');
});
test('execute refunds 3s per thrust kill and rolls overflow into the next charge',()=>{
  const p=loadoutPlayer(['thrust','giant','accel','reverse']);p.augments=['execute','twin'];
  updateWeapon(p,9000,1/60);
  expect(p.skills.charges).toBe(4);
  for(const t of [9000,9400,9800,10200]){
    expect(activate(p,'KeyQ',t)).toBe('thrust');
  }
  expect(p.skills.charges).toBe(0);
  expect(p.skills.cooldowns.thrust).toBeCloseTo(11450);
  executeRefund(p,1,10300);
  expect(p.skills.charges).toBe(1);
  expect(p.skills.cooldowns.thrust).toBeCloseTo(10550);
});
test('chain trims at most 80% of what is left after the spin-up ends',()=>{
  const p=loadoutPlayer(['accel','giant','thrust','reverse']);p.augments=['chain'];
  expect(activate(p,'KeyQ',0)).toBe('accel');
  // 연쇄 itself cuts the 5000ms cooldown to 4500ms.
  expect(p.skills.chainBudget).toBeCloseTo(.8*4500);
  const full=p.skills.cooldowns.accel,budget=p.skills.chainBudget;
  expect(budget).toBeGreaterThan(0);
  chainRefund(p,1000,100);
  expect(full-p.skills.cooldowns.accel).toBeCloseTo(budget);
  chainRefund(p,5,200);expect(full-p.skills.cooldowns.accel).toBeCloseTo(budget);
});
test('bloodlust kills refresh every stack while the streak lasts',()=>{
  const p=loadoutPlayer(['accel','giant','thrust','reverse']);p.augments=['bloodlust'];
  addKills(p,2,0);addKills(p,1,3500);
  expect(p.skills.bloodlust).toEqual([7500,7500,7500]);
});

test('reverse scales with spin speed, xR01 spins opposite, xR02 keeps turret alive',()=>{
  const p=loadoutPlayer(['reverse','twinBlade','turret','giant']);
  p.augments=['spin','spin','spin','spin','xR01','xR02'];
  expect(activate(p,'KeyQ',1000)).toBe('reverse');
  expect(p.skills.until.reverse).toBe(1000+Math.round(300/2.2));
  expect(activate(p,'KeyW',2000)).toBe('twinBlade');
  updateWeapon(p,2050,.05);
  const twin=p.blades.find(b=>b.blade==='twin');
  expect(twin).toBeDefined();expect(twin.twinToken).toBe(1);
  expect(activate(p,'KeyE',3000)).toBe('turret');
  expect(activate(p,'KeyE',3100)).toBe('turretRecall');
  expect(p.skills.turrets[0].until).toBeGreaterThan(3100);
});

test('endlessDance allSkills refund shaves 2s off every equipped QWER skill including charges',()=>{
  const {applyBookResult}=require('./skillCasts');
  const p=loadoutPlayer(['crossScar','giant','accel','thrust']);
  p.augments=['endlessDance'];
  expect(activate(p,'KeyQ',1000)).toBe('crossScar');
  expect(activate(p,'KeyW',1000)).toBe('giant');
  expect(activate(p,'KeyE',1000)).toBe('accel');
  expect(activate(p,'KeyR',1000)).toBe('thrust');
  const beforeQ=p.skills.book.chargeAt.crossScar;
  const beforeW=p.skills.cooldowns.giant;
  const beforeE=p.skills.cooldowns.accel;
  const beforeR=p.skills.cooldowns.thrust;
  applyBookResult(p,{refunds:[{allSkills:true,ms:2000}],flags:{dance:4000}},1500);
  expect(p.skills.book.chargeAt.crossScar).toBe(beforeQ-2000);
  expect(p.skills.cooldowns.giant).toBe(beforeW-2000);
  expect(p.skills.cooldowns.accel).toBe(beforeE-2000);
  expect(p.skills.cooldowns.thrust).toBe(beforeR-2000);
  expect(p.skills.book.danceUntil).toBe(5500);
});

test('solo pause freezes cooldowns, active buffs and charge recovery across resume',()=>{
  const p=player();p.augments=['twin'];p.spells=['bloodFuel','ignite'];
  activate(p,'KeyQ',100);activate(p,'KeyR',100);activate(p,'KeyD',100);
  setSkillPause(p,true,200);
  const before=skillSnapshot(p,200);
  expect(skillSnapshot(p,20200)).toEqual(before);
  setSkillPause(p,false,20200);
  expect(skillSnapshot(p,20200)).toEqual(before);
  expect(p.skills.castAt.reverse).toBe(20100);
  expect(p.skills.spellUntil.bloodFuel).toBe(26100);
  expect(activate(p,'KeyQ',20201)).toBe(false);
  expect(activate(p,'KeyQ',23500)).toBe('reverse');
});

test('pause shifts expansion charge, recast and turret timers but not durations or positions',()=>{
  const p=player();p.skills.book={chargeAt:{needleRain:4000},recast:{markShot:{until:3000,left:1}},history:[{x:0,y:2,t:0}]};
  p.skills.turrets=[{x:10,y:20,born:100,until:6100,duration:6000}];
  setSkillPause(p,true,1000);setSkillPause(p,false,5000);
  expect(p.skills.book.chargeAt.needleRain).toBe(8000);
  expect(p.skills.book.recast.markShot.until).toBe(7000);
  expect(p.skills.book.history[0]).toEqual({x:0,y:2,t:4000});
  expect(p.skills.turrets[0]).toEqual({x:10,y:20,born:4100,until:10100,duration:6000});
});
test('역회전 베기 is blocked while the boomerang is out and returns once it is back',()=>{
  const p=loadoutPlayer(['reverse','boomerang','thrust','giant']);
  const code=id=>skillSnapshot(p,0).find(s=>s.id===id).code;
  expect(activate(p,code('boomerang'),100)).toBe('boomerang');
  const snap=skillSnapshot(p,400).find(s=>s.id==='reverse');
  expect(snap.locked).toBe(true);
  expect(activate(p,code('reverse'),400)).toBe(false);
  expect(skillSnapshot(p,1100).find(s=>s.id==='reverse').locked).toBeUndefined();
  expect(activate(p,code('reverse'),1100)).toBe('reverse');
});
