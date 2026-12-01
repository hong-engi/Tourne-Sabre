import {render,screen,fireEvent,within} from '@testing-library/react';
import Loadout,{swapInto,loadLoadout,saveLoadout} from './Loadout';
import {DEFAULT_SKILLS,DEFAULT_SPELLS,SPELLS} from './gameRules';

afterEach(()=>window.localStorage.clear());
test('swapping a skill that sits on another key trades the two keys',()=>{
  const base={skills:DEFAULT_SKILLS,spells:DEFAULT_SPELLS};
  expect(swapInto(base,0,'dash').skills).toEqual(['dash','giant','accel','thrust']);
  expect(swapInto(base,0,'thrust').skills).toEqual(['thrust','giant','accel','reverse']);
  expect(swapInto(base,5,'blink').spells).toEqual(['heal','blink']);
  expect(swapInto(base,4,'smite').spells).toEqual(['smite','heal']);
});
test('saved loadouts are validated when read back',()=>{
  saveLoadout({skills:[],spells:['ignite','smite']});
  expect(loadLoadout().spells).toEqual(['ignite','smite']);
  window.localStorage.setItem('tourne-sabre-loadout','{"skills":["dash","dash","x","y"],"spells":["nope"]}');
  expect(loadLoadout().spells).toEqual(DEFAULT_SPELLS);
});