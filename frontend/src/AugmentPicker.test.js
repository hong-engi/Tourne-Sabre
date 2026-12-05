import {render,screen,fireEvent,waitFor,act,within} from '@testing-library/react';
import AugmentPicker,{AugmentCard,SynergyBar} from './AugmentPicker';
import {TIERS} from './gameRules';

const armed=()=>act(()=>new Promise(r=>setTimeout(r,750)));

test('tutorial alternatives cannot be picked by pointer or number key',async()=>{
  const choose=jest.fn(()=>Promise.resolve());
  const hud={lv:2,augments:['learn_thrust'],augmentOffer:{
    tier:'silver',options:['spoils','learn_reverse','vampire'],tutorial:true,requiredPick:'learn_reverse',
  }};
  render(<AugmentPicker hud={hud} onChoose={choose}/>);
  await armed();
  const alternative=screen.getByRole('button',{name:/전리품/});
  expect(alternative).toHaveAttribute('aria-disabled','true');
  fireEvent.click(alternative);
  fireEvent.keyDown(window,{code:'Digit1'});
  expect(choose).not.toHaveBeenCalled();
  fireEvent.keyDown(window,{code:'Digit2'});
  await waitFor(()=>expect(choose).toHaveBeenCalledWith('learn_reverse'));
});

test('effect details open without selecting the augment',()=>{
  const choose=jest.fn();
  const augment={id:'rpsSword',name:'가위바위보 검',tier:'transcendent',description:'{text=5초마다 무기가 바뀝니다.}\n{detail=망치|적을 {text=0.8초 동안 기절}시킵니다.}'};
  render(<AugmentCard augment={augment} owned={[]} onClick={choose}/>);
  const detail=screen.getByRole('button',{name:/망치/});
  expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
  fireEvent.mouseOver(detail);
  expect(screen.getByRole('tooltip')).toBeInTheDocument();
  fireEvent.click(detail);
  fireEvent.keyDown(detail,{key:'Enter'});
  expect(choose).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button',{name:'가위바위보 검 선택'}));
  expect(choose).toHaveBeenCalledTimes(1);
});

test('a pending pick shows three cards that cannot be dismissed, picks one, and rerolls a single card once',async()=>{
  const choose=jest.fn(()=>Promise.resolve()),reroll=jest.fn(()=>Promise.resolve());
  const hud={lv:3,augments:[],augmentOffer:{tier:'silver',options:['spoils','tip','vampire'],rerolled:[false,true,false]}};
  const close=jest.fn();
  render(<AugmentPicker hud={hud} onChoose={choose} onReroll={reroll} onClose={close}/>);
  // A pending pick cannot be put off: no close button, Escape does nothing.
  expect(screen.queryByRole('button',{name:'닫기'})).not.toBeInTheDocument();
  fireEvent.keyDown(screen.getByRole('dialog'),{key:'Escape'});
  expect(close).not.toHaveBeenCalled();
  const cards=screen.getAllByRole('button',{name:new RegExp(TIERS.find(t=>t.id==='silver').name)});
  expect(cards).toHaveLength(3);
  // A tap right as the picker appears (finger still down from moving) is ignored.
  fireEvent.click(cards[0]);
  expect(choose).not.toHaveBeenCalled();
  await armed();
  fireEvent.click(cards[0]);
  await waitFor(()=>expect(choose).toHaveBeenCalledWith('spoils'));
  const rerolls=screen.getAllByRole('button',{name:/다시 뽑기/});
  expect(rerolls).toHaveLength(3);
  expect(rerolls[1]).toBeDisabled();
  fireEvent.click(rerolls[2]);
  await waitFor(()=>expect(reroll).toHaveBeenCalledWith(2));
  expect(reroll).toHaveBeenCalledTimes(1);
});
test('a card this build does not know still shows and can be picked',async()=>{
  const onChoose=jest.fn();
  render(<AugmentPicker hud={{lv:2,augments:[],augmentOffer:{tier:'gold',options:['frostMail','futureCard','chrono'],rerolled:[false,false,false]}}} onChoose={onChoose} onReroll={jest.fn()} onClose={jest.fn()}/>);
  expect(screen.getAllByRole('button',{name:/다시 뽑기/})).toHaveLength(3);
  await armed();
  const cards=screen.getAllByRole('button',{name:new RegExp(TIERS.find(t=>t.id==='gold').name)});
  expect(cards).toHaveLength(3);
  fireEvent.click(cards[1]);
  expect(onChoose).toHaveBeenCalledWith('futureCard');
});
test('arrow keys held for movement do not scroll the panel',()=>{
  const hud={lv:2,augments:[],augmentOffer:{tier:'silver',options:['spoils','tip','vampire'],rerolled:[]}};
  render(<AugmentPicker hud={hud} onChoose={jest.fn()} onReroll={jest.fn()} onClose={jest.fn()}/>);
  const panel=screen.getByRole('dialog');
  ['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].forEach(key=>expect(fireEvent.keyDown(panel,{key,code:key})).toBe(false));
});
test('a second tap closes a mobile synergy detail while its button stays focused',()=>{
  render(<div className="touch-ui"><SynergyBar owned={['armor']}/></div>);
  const chip=screen.getByRole('button');
  fireEvent.mouseOver(chip);
  fireEvent.focusIn(chip);
  expect(screen.queryByRole('region',{name:/시너지 효과/})).not.toBeInTheDocument();
  fireEvent.click(chip);
  expect(screen.getByRole('region',{name:/시너지 효과/})).toBeInTheDocument();
  fireEvent.click(chip);
  expect(screen.queryByRole('region',{name:/시너지 효과/})).not.toBeInTheDocument();
});
test('augments and skill acquisitions are offered in order and picked by number',async()=>{
  const choose=jest.fn(()=>Promise.resolve());
  const hud={lv:3,augments:[],augmentOffer:{tier:'silver',options:['spoils','thrustPierce','vampire'],acquisitions:{thrustPierce:'thrust'},rerolled:[]}};
  render(<AugmentPicker hud={hud} onChoose={choose} onReroll={jest.fn()} onClose={jest.fn()}/>);
  expect(screen.getByRole('dialog')).toHaveFocus();
  expect(screen.getAllByRole('button',{name:/다시 뽑기/})).toHaveLength(3);
  await armed();
  fireEvent.keyDown(window,{key:'2',code:'Digit2'});
  await waitFor(()=>expect(choose).toHaveBeenCalledWith('thrustPierce'));
});
