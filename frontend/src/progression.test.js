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

test('combined attenuation, shield and multipliers keep final damage finite and non-negative',()=>{
  const combos=[
    ['originGuard','armor','ironOrbit','resolveA','resolveB'],
    ['armor','armor','ironOrbit','ironOrbit'],
    [],
  ];
  const amounts=[0,-25,1,50,1e6];
  for (const augments of combos) {
    for (const shield of [0,15,500]) {
      for (const amount of amounts) {
        const player={hp:100,shield,shieldUntil:5000,augments,blades:3};
        const res=resolveDamage(player,amount,1000,2000);
        expect(Number.isFinite(res.hp)).toBe(true);
        expect(res.hp).toBeGreaterThanOrEqual(0);
        expect(Number.isFinite(res.shield)).toBe(true);
        expect(res.shield).toBeGreaterThanOrEqual(0);
      }
    }
  }
});
