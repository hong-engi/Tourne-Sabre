import {resolveDamage} from './gameRules';
test('shield absorption and immortal are real defenses; last stand triggers once',()=>{
  const p={hp:10,shield:12,shieldUntil:5000,augments:['immortal']};
  expect(resolveDamage(p,15,1000).hp).toBeGreaterThanOrEqual(p.hp); // the shield-breaking hit is absorbed
  p.shield=0;
  const survived=resolveDamage(p,50,1000);
  expect(survived.hp).toBeGreaterThan(0);expect(survived.hp).toBeLessThan(p.hp);
  expect(survived.reviveUsed).toBe(true);
  // the revive is spent: a hit soon after is survived (grace), a later hit is lethal
  expect(resolveDamage({...p,...survived},50,4000).hp).toBeGreaterThan(0);
  expect(resolveDamage({...p,...survived},50,6000).hp).toBe(0);
});
