import {makeLabPlayer} from './LabStage';
import {activate} from './skills';
import {applyBookResult} from './skillCasts';
import {absorbLabDamage,defenseState} from './defenseFx';
const rules=require('./gameRules');

test('lab damage breaks an active shield once and the breaking hit spills nothing into health',()=>{
  const p={shield:20,shieldUntil:2000};
  expect(absorbLabDamage(p,10,1000)).toEqual({damage:0,shieldBroken:false});
  expect(absorbLabDamage(p,15,1100)).toEqual({damage:0,shieldBroken:true});
  expect(absorbLabDamage(p,15,1200)).toEqual({damage:15,shieldBroken:false});
  p.shield=20;
  expect(absorbLabDamage(p,10,2000)).toEqual({damage:10,shieldBroken:true});
  expect(p.shield).toBe(0);
  expect(absorbLabDamage(p,10,2100)).toEqual({damage:10,shieldBroken:false});
});

test('parry cannot be cast; the server trigger opens the counter window, then ends',()=>{
  const p=makeLabPlayer({loadout:['parryStance','reverse','giant','accel']});
  expect(activate(p,'KeyQ',1000)).toBe(false);
  applyBookResult(p,{flags:{parryAuto:{ms:9000,age:0}}},1000);
  expect(p.skills.cooldowns.parryStance).toBeGreaterThan(0);
  expect(defenseState(p,1000)).toEqual([expect.objectContaining({id:'parryStance',parry:true})]);
  const fx=rules.specFor('parryStance').fx,parryMs=fx.find(f=>f.t==='parry').ms,endMs=Math.max(...fx.map(f=>f.ms||0));
  expect(defenseState(p,1000+parryMs-1)[0].parry).toBe(true);
  expect(defenseState(p,1000+parryMs)[0]?.parry||false).toBe(false);
  expect(defenseState(p,1000+endMs)).toEqual([]);
  applyBookResult(p,{flags:{parryAuto:{ms:0,age:0}}},1800);
  expect(defenseState(p,1800)[0].parry).toBe(true);
});

const defensive=rules.SKILLS.concat(rules.SPELLS).filter(s=>rules.specFor(s.id)?.fx.some(f=>['guard','parry','shield','record'].includes(f.t))&&s.id!=='parryStance').map(s=>s.id);
test.each(defensive)('%s activates and repeats before its normal cooldown',id=>{
  const isSkill=rules.SKILLS.some(s=>s.id===id);
  const p=makeLabPlayer(isSkill?{loadout:[id,'reverse','giant','accel']}:{spells:[id,'blink']});
  const key=isSkill?'KeyQ':'KeyD';
  for(const now of [1000,1100]){
    expect(activate(p,key,now)).toBe(id);
    expect(defenseState(p,now)[0]).toMatchObject({id,age:0});
  }
});
