import frameUpdate,{gainXp,updateAugmentMenu,LEVEL_UP_MENU_DELAY,hitEffect,showHeal} from './frameUpdater';
import {showLabHit} from './LabStage';
import {addEffect} from './mapdraw';
jest.mock('./map',()=>({map:{sync:jest.fn(),kill:jest.fn()}}));
jest.mock('./canvas',()=>({death:jest.fn()}));
jest.mock('./mapdraw',()=>({addEffect:jest.fn()}));
jest.mock('./skills',()=>({updateWeapon:jest.fn(),addKills:jest.fn(),bladeTouches:jest.fn(),chainRefund:jest.fn(),executeRefund:jest.fn(),setSkillPause:jest.requireActual('./skills').setSkillPause}));

const hero=augments=>({id:'hero',lv:2,augments,pos:{x:0,y:0},skills:{bursts:[]},augmentMenuOpen:false,dead:()=>false,xpup(){this.lv=3;}});
beforeEach(()=>jest.clearAllMocks());

test('a plain milestone leaves time to see the level-up before opening the picker',()=>{
  const me=hero([]);
  gainXp(me,100,1000);
  expect(me.augmentMenuOpen).toBe(false);
  expect(me.augmentMenuAt).toBe(1000+LEVEL_UP_MENU_DELAY);
  expect(addEffect).toHaveBeenCalledWith('levelUp',{x:0,y:0,id:'hero'},'Lv. 3',1000);
  frameUpdate(me,{},null,1000+LEVEL_UP_MENU_DELAY);
  expect(me.augmentMenuOpen).toBe(true);
  expect(me.augmentMenuAt).toBe(0);
});
test('ordinary levels show the effect without scheduling an augment picker',()=>{
  const me=hero([]);me.lv=1;me.xpup=function(){this.lv=2;};
  gainXp(me,40,1000);
  expect(addEffect).toHaveBeenCalledWith('levelUp',{x:0,y:0,id:'hero'},'Lv. 2',1000);
  expect(me.augmentMenuOpen).toBe(false);
  expect(me.augmentMenuAt).toBeUndefined();
});

test('XP without a level-up does not emit the level-up effect',()=>{
  const me=hero([]);me.xpup=()=>{};
  gainXp(me,1,1000);
  expect(addEffect).not.toHaveBeenCalled();
  expect(me.augmentMenuAt).toBeUndefined();
});

test('further XP does not postpone an already scheduled picker',()=>{
  const me=hero([]);
  gainXp(me,100,1000);
  me.xpup=function(){this.lv=6;};
  gainXp(me,300,1200);
  expect(me.augmentMenuAt).toBe(1000+LEVEL_UP_MENU_DELAY);
  expect(addEffect).toHaveBeenLastCalledWith('levelUp',{x:0,y:0,id:'hero'},'Lv. 6',1200);
});

test('in a shared arena the picker neither pops up nor pauses',()=>{
  const me=hero([]);
  gainXp(me,100,1000);
  expect(updateAugmentMenu(me,1000+LEVEL_UP_MENU_DELAY,true)).toBe(false);
  expect(me.augmentMenuOpen).toBe(false);
  expect(me.augmentMenuAt).toBe(0);
  expect(addEffect).toHaveBeenLastCalledWith('level',{x:0,y:0},'증강 선택 가능');
  me.augmentMenuOpen=true;
  expect(updateAugmentMenu(me,2000,true)).toBe(false);
  expect(me.augmentPaused).toBe(false);
  expect(updateAugmentMenu(me,2000,false)).toBe(true);
});

test('game and Lab route bleed before critical while preserving hit feedback',()=>{
  for(const showHit of [hitEffect,showLabHit]){
    addEffect.mockClear();
    showHit({x:4,y:5,damage:12,bleed:true,crit:true});
    expect(addEffect).toHaveBeenCalledWith('bleed',{x:4,y:5,damage:12,bleed:true,crit:true},'');
    expect(addEffect).not.toHaveBeenCalledWith('critical',expect.anything(),expect.anything());
    expect(addEffect).toHaveBeenCalledWith('impact',{x:4,y:5,damage:12,bleed:true,crit:true},'12');
    addEffect.mockClear();
    showHit({x:4,y:5,damage:12,crit:true});
    expect(addEffect).toHaveBeenCalledWith('critical',{x:4,y:5,damage:12,crit:true},'');
    expect(addEffect).toHaveBeenCalledWith('impact',{x:4,y:5,damage:12,crit:true},'12');
  }
});

test('burst and blocked hits retain priority; heal effects throttle at 350ms',()=>{
  hitEffect({burst:'smite',blocked:true,bleed:true,crit:true});
  expect(addEffect).toHaveBeenCalledWith('smite',{burst:'smite',blocked:true,bleed:true,crit:true},'');
  expect(addEffect).not.toHaveBeenCalledWith('bleed',expect.anything(),expect.anything());
  addEffect.mockClear();
  hitEffect({blocked:true,bleed:true,crit:true});
  expect(addEffect).toHaveBeenCalledWith('shield',{blocked:true,bleed:true,crit:true},'방어');
  expect(addEffect).not.toHaveBeenCalledWith('bleed',expect.anything(),expect.anything());
  addEffect.mockClear();
  const me={pos:{x:1,y:2},skills:{}};
  expect(showHeal(me,4,1000)).toBe(true);
  expect(showHeal(me,2,1349)).toBe(false);
  expect(showHeal(me,3,1350)).toBe(true);
  expect(addEffect).toHaveBeenNthCalledWith(1,'heal',me.pos,'',1000);
  expect(addEffect).toHaveBeenNthCalledWith(2,'heal',me.pos,'',1350);
});
