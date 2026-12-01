import {resolveDamage} from './gameRules';
import {Player} from './object';
import {createSkills,activate,updateWeapon} from './skills';
test('giant, rotation and reach augmentations modify the real weapon envelope',()=>{
  const p=new Player('test');p.skills=createSkills();p.augments=['length','spin','reach','duration'];
  activate(p,'KeyW',0);activate(p,'KeyR',0);updateWeapon(p,175,1/60);
  expect(p.sw_h).toBeCloseTo(181.5*1.15);expect(p.sw_r).toBeCloseTo(15+181.5*1.15/2+155*1.75);
  expect(p.skills.until.giant).toBe(4000);expect(p.sw_speed).toBeCloseTo(Math.PI*1.15);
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
