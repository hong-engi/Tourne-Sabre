import {render,screen,fireEvent,within} from '@testing-library/react';
import Loadout,{swapInto,loadLoadout,saveLoadout} from './Loadout';
import {DEFAULT_SKILLS,DEFAULT_SPELLS,SPELLS} from './gameRules';

afterEach(()=>window.localStorage.clear());
test('swapping a skill that sits on another key trades the two keys',()=>{
  const base={skills:DEFAULT_SKILLS,spells:DEFAULT_SPELLS};
  const swapped=swapInto(base,0,DEFAULT_SKILLS[3]).skills;
  expect(swapped[0]).toBe(DEFAULT_SKILLS[3]);
  expect(swapped[3]).toBe(DEFAULT_SKILLS[0]);
  expect(new Set(swapped).size).toBe(swapped.length);
  const spells=swapInto(base,4,DEFAULT_SPELLS[1]).spells;
  expect(spells[0]).toBe(DEFAULT_SPELLS[1]);
  expect(new Set(spells).size).toBe(spells.length);
});
test('saved loadouts are validated when read back',()=>{
  saveLoadout({skills:[],spells:['ignite','exhaust']});
  expect(loadLoadout().spells).toEqual(['ignite','exhaust']);
  window.localStorage.setItem('tourne-sabre-loadout','{"skills":["dash","dash","x","y"],"spells":["nope"]}');
  expect(loadLoadout().spells).toEqual(DEFAULT_SPELLS);
});