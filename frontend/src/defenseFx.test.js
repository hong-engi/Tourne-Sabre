import {makeLabPlayer} from './LabStage';
import {activate} from './skills';
import {applyBookResult} from './skillCasts';
import {absorbLabDamage,defenseState,drawDefenseFx} from './defenseFx';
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

test('parry cannot be cast; the server trigger shows the counter window, then guard, and the cooldown',()=>{
  const p=makeLabPlayer({loadout:['parryStance','reverse','giant','accel']});
  expect(activate(p,'KeyQ',1000)).toBe(false);
  applyBookResult(p,{flags:{parryAuto:{ms:9000,age:0}}},1000);
  expect(p.skills.cooldowns.parryStance).toBe(10000);
  expect(defenseState(p,1000)).toEqual([expect.objectContaining({id:'parryStance',parry:true})]);
  expect(defenseState(p,1400)[0].parry).toBe(true);
  expect(defenseState(p,1600)[0]).toMatchObject({parry:false,label:'피해 감소'});
  expect(defenseState(p,2050)).toEqual([]);
  applyBookResult(p,{flags:{parryAuto:{ms:0,age:0}}},1800);
  expect(defenseState(p,1800)[0].parry).toBe(true);
  const ctx={save:jest.fn(),restore:jest.fn(),beginPath:jest.fn(),arc:jest.fn(),fill:jest.fn(),stroke:jest.fn(),fillText:jest.fn()};
  for(const reduced of [false,true]){
    drawDefenseFx(ctx,p,1800,reduced);
    expect(ctx.fillText).not.toHaveBeenCalled();
    expect(ctx.arc).toHaveBeenCalled();
  }
});

const defensive=rules.SKILLS.concat(rules.SPELLS).filter(s=>rules.specFor(s.id)?.fx.some(f=>['guard','parry','shield','record'].includes(f.t))&&s.id!=='parryStance').map(s=>s.id);
test.each(defensive)('%s visibly activates and repeats before its normal cooldown',id=>{
  const isSkill=rules.SKILLS.some(s=>s.id===id);
  const p=makeLabPlayer(isSkill?{loadout:[id,'reverse','giant','accel']}:{spells:[id,'blink']});
  const key=isSkill?'KeyQ':'KeyD';
  for(const now of [1000,1100]){
    expect(activate(p,key,now)).toBe(id);
    expect(defenseState(p,now)[0]).toMatchObject({id,age:0,label:expect.any(String)});
  }
});
