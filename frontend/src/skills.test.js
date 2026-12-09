import {SKILLS} from './gameRules';
import {BASE_SWORD_H as H,BASE_SWORD_W as W} from './skills';
const SK=id=>SKILLS.find(x=>x.id===id);
import {Player} from './object';
import {createSkills, activate, updateWeapon, skillSnapshot, chainRefund, setSkillPause} from './skills';
import {applyBookResult} from './skillCasts';
function player() {const p = new Player('test'); p.skills = createSkills(); return p;}
test('reversal persists, cooldown prevents repeated toggles', () => {
  const p = player();
  expect(activate(p,'KeyQ',100)).toBe('reverse');
  expect(activate(p,'KeyQ',101)).toBe(false);
  expect(skillSnapshot(p,101)[0].state).not.toBe('ready');
  updateWeapon(p,200,1/30);
  expect(p.sw_angle).toBeGreaterThan(0);
  expect(activate(p,'KeyQ',100+p.skills.cooldowns.reverse+1)).toBe('reverse');
  expect(p.skills.direction).toBe(1);
});
test('reversal sends a cast for the tutorial wind blade reward', () => {
  const p = player();
  p.augments = ['learn_thrust', 'cyclone', 'emberBloom', 'reverseWindBlade'];
  p.loadout = ['thrust', 'reverse'];
  expect(activate(p, 'skill:reverse', 100)).toBe('reverse');
  expect(p.skills.bursts).toContainEqual(expect.objectContaining({kind: 'cast', id: 'reverse'}));
});
test('giant and haste stack and expire without permanently changing the weapon', () => {
  const p = player(); activate(p,'KeyW',100); activate(p,'KeyE',100);
  updateWeapon(p,200,1/30);
  expect(p.sw_h).toBeCloseTo(H*SK('giant').lengthScale); expect(p.sw_speed).toBeCloseTo(Math.PI*SK('accel').spinScale);
  updateWeapon(p,100+Math.max(SK('giant').duration,SK('accel').duration)+100,1/30);
  expect(p.sw_h).toBeCloseTo(H); expect(p.sw_w).toBe(W); expect(p.sw_speed).toBe(Math.PI);
});
test('augmented cooldown and duration are shorter or longer than the base ones',()=>{
  const cast=p=>{activate(p,'KeyQ',100);activate(p,'KeyE',1200);activate(p,'KeyW',1200);return skillSnapshot(p,1300);};
  const base=cast(player());
  const p=player();p.augments=['haste','duration'];
  const bar=cast(p);
  expect(bar[2].cooldown).toBeLessThan(base[2].cooldown);
  expect(bar[1].duration).toBeGreaterThan(base[1].duration);
  expect(bar[1].activeRemaining).toBeLessThanOrEqual(bar[1].duration);
});
const loadoutPlayer=(skills,spells=['blink','heal'])=>{const p=player();p.loadout=skills;p.spells=spells;p.augments=[];p.sw_angle=0;return p;};
test('쌍검 gives the extra sword only while active and restores the main sword on expiry',()=>{
  for(const augments of [['doubleEdge'],['doubleEdge','xR01']]) {
    const p=loadoutPlayer(['twinBlade','giant','accel','turret']);p.augments=augments;
    activate(p,'KeyQ',0);activate(p,'KeyW',0);activate(p,'KeyE',0);updateWeapon(p,100,0);
    expect(p.blades.find(b=>b.blade==='twin')).toBeDefined();
    updateWeapon(p,Math.max(SK('twinBlade').duration,SK('giant').duration,SK('accel').duration)+100,0);
    expect(p.blades.find(b=>b.blade==='twin')).toBeUndefined();
    expect(p.blades.find(b=>b.blade==='main').power).toBe(1);
    expect(p.attackMultiplier).toBe(1);
  }
});
test('skills follow the loadout: any skill on any key, state keyed by skill id',()=>{
  const p=loadoutPlayer(['slam','thrust','dash','turret']);
  expect(activate(p,'KeyW',100)).toBe('thrust');expect(p.skills.until.thrust).toBeGreaterThan(100);
  const bar=skillSnapshot(p,200);
  expect(bar.find(s=>s.id==='slam').code).toBe('skill:slam');
  expect(bar.find(s=>s.id==='thrust').state).toBe('active');
  expect(activate(p,'KeyQ',300)).toBe('slam');
  expect(p.skills.bursts).toContainEqual(expect.objectContaining({kind:'slam'}));
});
test('two turrets copy slam, start duration together at cap and never recursively summon',()=>{
  const p=loadoutPlayer(['turret','slam','reverse','accel']);p.augments=['turretTwin','aftershock','turretCommand','haste','haste','haste','haste'];
  p.pos.x=500;activate(p,'KeyQ',0);
  expect(p.skills.turrets).toHaveLength(1);
  expect(p.skills.turrets[0].waiting).toBe(true);
  expect(p.skills.turrets[0].until).toBe(Infinity);
  expect(activate(p,'KeyQ',500)).toBe(false);
  expect(skillSnapshot(p,500).find(s=>s.id==='turret').state).toBe('cooldown');
  p.pos.x=700;activate(p,'KeyQ',8400);
  expect(p.skills.turrets).toHaveLength(2);
  expect(p.skills.turrets.every(t=>t.copy.skills.turrets.length===0)).toBe(true);
  p.pos.x=1000;activate(p,'KeyW',8401);updateWeapon(p,8402,.02);
  expect(p.skills.turrets.every(t=>t.copy.skills.turrets.length===0)).toBe(true);
  const [first,second]=p.skills.turrets;
  expect(first.waiting).toBe(false);
  expect(first.until).toBe(second.until);
  updateWeapon(p,first.until+1,.02);
  expect(p.skills.turrets).toHaveLength(0);
});

test('noCooldown never leaves a NaN charge count after repeated casts',()=>{
  const p=loadoutPlayer(['reverse','giant','thrust','turret'],['blink','heal']);
  p.noCooldown=true;
  for(const key of ['KeyQ','KeyW','KeyE','KeyE','KeyD','KeyR','KeyR'])activate(p,key,Math.max(0,p.skills.last||0)+10);
  p.augments=['xR02'];
  activate(p,'KeyR',500);activate(p,'KeyR',520);
  expect(Number.isNaN(p.skills.charges)).toBe(false);
});

test('dash invulnerability ends on time',()=>{
 const p=loadoutPlayer(['dash','thrust','boomerang','twinBlade']);
 activate(p,'KeyQ',0);updateWeapon(p,250,.01);expect(p.combatState.dashInvulnerable).toBe(true);
 updateWeapon(p,2000,0);expect(p.combatState.dashInvulnerable).toBe(false);
});

test('chain refunds at most its budget, and an exhausted budget refunds nothing more',()=>{
  const p=loadoutPlayer(['accel','giant','thrust','reverse']);p.augments=['chain'];
  expect(activate(p,'KeyQ',0)).toBe('accel');
  const full=p.skills.cooldowns.accel,budget=p.skills.chainBudget;
  expect(budget).toBeGreaterThan(0);
  expect(budget).toBeLessThanOrEqual(full);
  chainRefund(p,1000,100);
  const refunded=full-p.skills.cooldowns.accel;
  expect(refunded).toBeGreaterThan(0);expect(refunded).toBeLessThanOrEqual(budget+1e-6);
  chainRefund(p,5,200);expect(full-p.skills.cooldowns.accel).toBeCloseTo(refunded);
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

test('applyBookResult syncs rejected cooldown to server remaining time and refills charges on resetAll',()=>{
  const p=player();p.loadout=['slam','needleRain','giant','accel'];
  p.skills.cooldowns.slam=100;
  applyBookResult(p,{cooldownSync:[{id:'slam',gate:'gap',readyIn:450}],refunds:[],flags:{}},1000);
  expect(p.skills.cooldowns.slam).toBe(1450);

  p.augments=['wallNet'];
  p.skills.book={charges:{swordWall:0},chargeAt:{swordWall:5000}};
  applyBookResult(p,{refunds:[],flags:{resetAll:1}},1200);
  expect(p.skills.book.chargeAt.swordWall).toBe(0);
  expect(p.skills.book.charges.swordWall).toBe(2);
});

test('chargedSlam blocks duplicate slam cast while charge is pending',()=>{
  const p=player();p.augments=['chargedSlam'];p.loadout=['slam','reverse','giant','accel'];
  expect(activate(p,'KeyQ',1000)).toBe('slam');
  const firstChargeAt=p.skills.slamChargeAt;
  expect(firstChargeAt).toBeGreaterThan(1000);
  p.skills.cooldowns.slam=1100;
  expect(activate(p,'KeyQ',1200)).toBe(false);
  expect(p.skills.slamChargeAt).toBe(firstChargeAt);
});
