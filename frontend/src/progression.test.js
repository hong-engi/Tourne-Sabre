import {AUGMENTS,SKILLS,SPELLS,canChoose,offerCount,modifiers,stats,resolveDamage,levelForXp,xpForLevel,rollOffer} from './gameRules';
import {Player} from './object';
import {createSkills,activate,updateWeapon} from './skills';
test('normal levels grow stats; only milestone levels grant augmentation choices',()=>{
  const p=new Player('test');p.xpup(230);
  expect(p.lv).toBe(3);expect(p.hpmax).toBe(116);expect(p.hp).toBe(116);expect(p.r).toBe(25);
  expect(stats(3,[]).damage).toBeCloseTo(11.6);
  expect(stats(10,[]).hpmax).toBe(172);expect(stats(10,[]).damage).toBeCloseTo(17.2);
  expect([79,80,229,230,830,1330].map(levelForXp)).toEqual([1,2,2,3,5,6]);
  expect([1,2,3,5,6,9].map(xpForLevel)).toEqual([0,80,230,830,1330,3800]);
  expect(modifiers(['harvest','scent']).xpScale).toBe(1.5);
  expect([2,3,5,6,15,18].map(level=>offerCount(level))).toEqual([0,1,1,2,5,6]);
});
test('augments across three rarities; offers come from one rarity and only offered picks are valid',()=>{
  expect(new Set(AUGMENTS.map(a=>a.id)).size).toBe(AUGMENTS.length);
  // Every requirement names a real skill or spell.
  const kit=new Set([...SKILLS,...SPELLS].map(s=>s.id));
  AUGMENTS.filter(a=>a.requires).forEach(a=>[].concat(a.requires).forEach(id=>expect(kit.has(id)).toBe(true)));
  expect(new Set(AUGMENTS.map(a=>a.tier))).toEqual(new Set(['silver','gold','prismatic','transcendent']));
  expect(AUGMENTS.find(a=>a.id==='thorns')).toMatchObject({tree:'resolve',tier:'gold'});
  const offer=rollOffer([],()=>.5);
  expect(offer.options).toHaveLength(3);
  expect(offer.options.every(id=>AUGMENTS.find(a=>a.id===id).tier===offer.tier)).toBe(true);
  expect(canChoose([],3,offer.options[0],offer)).toBe(true);
  expect(canChoose([],3,AUGMENTS.find(a=>!offer.options.includes(a.id)).id,offer)).toBe(false);
  expect(canChoose([],2,offer.options[0],offer)).toBe(false);
});
test('giant, rotation and reach augmentations modify the real weapon envelope',()=>{
  const p=new Player('test');p.skills=createSkills();p.augments=['length','spin','reach','duration'];
  activate(p,'KeyW',0);activate(p,'KeyR',0);updateWeapon(p,175,1/60);
  expect(p.sw_h).toBeCloseTo(165*1.3);expect(p.sw_r).toBeCloseTo(15+165*1.3/2+155*1.75);
  expect(p.skills.until.giant).toBe(4000);expect(p.sw_speed).toBeCloseTo(Math.PI*1.3);
});
test('twin thrust supports three charges then sequential recharge',()=>{
  const p=new Player('test');p.augments=['twin'];p.skills=createSkills();p.skills.charges=3;
  expect(activate(p,'KeyR',100)).toBe('thrust');
  expect(activate(p,'KeyR',500)).toBe('thrust');
  expect(activate(p,'KeyR',900)).toBe('thrust');
  expect(activate(p,'KeyR',1300)).toBe(false);
  updateWeapon(p,3600,0);expect(p.skills.charges).toBe(1);
  updateWeapon(p,7100,0);expect(p.skills.charges).toBe(2);
  updateWeapon(p,10600,0);expect(p.skills.charges).toBe(3);
});
test('shield absorption and immortal are real defenses; last stand triggers once',()=>{
  const p={hp:10,shield:12,shieldUntil:5000,augments:['immortal']};
  expect(resolveDamage(p,15,1000).hp).toBe(10); // the breaking hit is absorbed whole
  p.shield=0;
  const survived=resolveDamage(p,50,1000);
  expect(survived.hp).toBe(1);expect(survived.reviveUsed).toBe(true);
  expect(resolveDamage({...p,...survived},50,4000).hp).toBe(1);
  expect(resolveDamage({...p,...survived},50,6000).hp).toBe(0);
});

test('arena XP pickups are sparse and mostly small', () => {
  const {PICKUP_COUNT,rollPickupXp}=require('./gameRules');
  expect(PICKUP_COUNT).toBeLessThan(1000);
  expect(rollPickupXp(()=>0)).toBe(1);
  expect(rollPickupXp(()=>0.999)).toBe(16);
  let sum=0;const n=5000;
  for(let i=0;i<n;i++){const v=rollPickupXp();expect(v).toBeGreaterThanOrEqual(1);expect(v).toBeLessThanOrEqual(16);sum+=v;}
  expect(sum/n).toBeLessThan(5);
});
