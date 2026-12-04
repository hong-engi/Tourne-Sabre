import {render,screen,fireEvent,waitFor,act,within} from '@testing-library/react';
import AugmentPicker,{AugmentCard,SynergyBar} from './AugmentPicker';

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
  expect(within(screen.getByRole('tooltip')).getByText('0.8초 동안 기절').tagName).toBe('STRONG');
  fireEvent.click(detail);
  fireEvent.keyDown(detail,{key:'Enter'});
  expect(choose).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button',{name:'가위바위보 검 선택'}));
  expect(choose).toHaveBeenCalledTimes(1);
});

test('shows the offered rarity with three cards, picks one, and rerolls a single card once',async()=>{
  const choose=jest.fn(()=>Promise.resolve()),reroll=jest.fn(()=>Promise.resolve());
  const hud={lv:3,augments:[],augmentOffer:{tier:'silver',options:['spoils','tip','vampire'],rerolled:[false,true,false]}};
  const close=jest.fn();
  render(<AugmentPicker hud={hud} onChoose={choose} onReroll={reroll} onClose={close}/>);
  expect(screen.getByRole('dialog')).toHaveTextContent('실버');
  // A pending pick cannot be put off: no close button, Escape does nothing.
  expect(screen.queryByRole('button',{name:/나중에 선택|닫기/})).not.toBeInTheDocument();
  fireEvent.keyDown(screen.getByRole('dialog'),{key:'Escape'});
  expect(close).not.toHaveBeenCalled();
  const cards=screen.getAllByRole('button',{name:/실버/});
  expect(cards).toHaveLength(3);expect(cards[0]).toHaveTextContent('전리품');
  // Stack cap as three empty slots instead of '최대 3회' text.
  expect(cards[2].querySelectorAll('.augment-card-rank .augment-slot')).toHaveLength(3);
  expect(cards[2].querySelectorAll('.augment-card-rank .augment-slot-on')).toHaveLength(0);
  expect(cards[2].querySelector('.augment-card-description')).not.toHaveTextContent(/최대 3[회장]/);
  expect(cards[0].querySelector('.augment-card-rank')).toBeNull();
  // A tap right as the picker appears (finger still down from moving) is ignored.
  fireEvent.click(cards[0]);
  expect(choose).not.toHaveBeenCalled();
  await armed();
  fireEvent.click(cards[0]);
  await waitFor(()=>expect(choose).toHaveBeenCalledWith('spoils'));
  expect(screen.getAllByRole('button',{name:/다시 뽑기/})).toHaveLength(3);
  expect(screen.getByRole('button',{name:'칼끝 일격 · 다시 뽑기 사용함'})).toBeDisabled();
  fireEvent.click(screen.getByRole('button',{name:'흡혈 다시 뽑기'}));
  await waitFor(()=>expect(reroll).toHaveBeenCalledWith(2));
  expect(screen.queryByText(/다음 확률/)).not.toBeInTheDocument();
});
test('without a pending pick it lists owned augments only',()=>{
  render(<AugmentPicker hud={{lv:3,augments:['armor','armor'],augmentOffer:null}} onChoose={jest.fn()} onReroll={jest.fn()} onClose={jest.fn()}/>);
  expect(screen.getByRole('heading',{name:'획득한 증강'})).toBeInTheDocument();
  expect(screen.getByText('단단한 피부')).toBeInTheDocument();
  expect(screen.queryByRole('button',{name:/다시 뽑기/})).not.toBeInTheDocument();
});
test('a card this build does not know still shows and can be picked',async()=>{
  const onChoose=jest.fn();
  render(<AugmentPicker hud={{lv:2,augments:[],augmentOffer:{tier:'gold',options:['frostMail','futureCard','chrono'],rerolled:[false,false,false]}}} onChoose={onChoose} onReroll={jest.fn()} onClose={jest.fn()}/>);
  expect(screen.getAllByRole('button',{name:/다시 뽑기/})).toHaveLength(3);
  await armed();
  fireEvent.click(screen.getByText('새 증강'));
  expect(onChoose).toHaveBeenCalledWith('futureCard');
});
test('arrow keys held for movement do not scroll the panel',()=>{
  render(<AugmentPicker hud={{lv:2,augments:['armor'],augmentOffer:null}} onChoose={jest.fn()} onReroll={jest.fn()} onClose={jest.fn()}/>);
  const close=screen.getByRole('button',{name:'닫기'});
  ['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].forEach(key=>expect(fireEvent.keyDown(close,{key,code:key})).toBe(false));
});
test('while choosing, owned augments collapse into chips with stack counts',()=>{
  const hud={lv:6,augments:['armor'],augmentOffer:{tier:'silver',options:['armor','tip','vampire'],rerolled:[]}};
  render(<AugmentPicker hud={hud} onChoose={jest.fn()} onReroll={jest.fn()} onClose={jest.fn()}/>);
  const owned=screen.getByRole('region',{name:'보유 증강'});
  expect(owned.querySelectorAll('.augment-chip')).toHaveLength(1);
  expect(owned.querySelector('.augment-chip [aria-label="1/3회 선택"]')).toBeInTheDocument();
  const card=screen.getByRole('button',{name:/실버 단단한 피부/});
  expect(card.querySelectorAll('.augment-slot')).toHaveLength(3);
  expect(card.querySelectorAll('.augment-slot-on')).toHaveLength(1);
  fireEvent.mouseEnter(owned.querySelector('.augment-chip'));
  expect(owned).toHaveTextContent('단단한 피부');
});
test('a second tap closes a mobile synergy detail while its button stays focused',()=>{
  render(<div className="touch-ui"><SynergyBar owned={['armor']}/></div>);
  const chip=screen.getByRole('button');
  fireEvent.mouseOver(chip);
  fireEvent.focusIn(chip);
  expect(screen.queryByLabelText(/시너지 효과/)).not.toBeInTheDocument();
  fireEvent.click(chip);
  expect(screen.getByRole('region',{name:/시너지 효과/})).toBeInTheDocument();
  fireEvent.click(chip);
  expect(screen.queryByLabelText(/시너지 효과/)).not.toBeInTheDocument();
});
test('a boss reward offer is titled as a boss kill reward',()=>{
  const hud={lv:2,bonusAugments:1,augments:[],augmentOffer:{tier:'gold',boss:true,options:['thorns','tip','chain'],rerolled:[]}};
  render(<AugmentPicker hud={hud} onChoose={jest.fn()} onReroll={jest.fn()} onClose={jest.fn()}/>);
  expect(screen.getByRole('heading',{name:/보스 처치 보상/})).toBeInTheDocument();
});
test('lists augments and skill acquisitions in offer order and picks them by number',async()=>{
  const choose=jest.fn(()=>Promise.resolve());
  const hud={lv:3,augments:[],augmentOffer:{tier:'silver',options:['spoils','thrustPierce','vampire'],acquisitions:{thrustPierce:'thrust'},rerolled:[]}};
  render(<AugmentPicker hud={hud} onChoose={choose} onReroll={jest.fn()} onClose={jest.fn()}/>);
  expect(screen.getByRole('dialog')).toHaveFocus();
  const cards=screen.getAllByRole('button',{name:/실버/});
  expect(cards).toHaveLength(3);
  expect(cards[1].closest('.augment-choice')).toHaveTextContent('찌르기 습득');
  cards.forEach(card=>{
    expect(card).not.toHaveFocus();
    expect(card.closest('.augment-offer')).toBe(cards[0].closest('.augment-offer'));
  });
  await armed();
  expect(screen.queryByTitle('재사용 대기시간 3초')).not.toBeInTheDocument();
  const skill=screen.getByRole('button',{name:'찌르기 설명 보기'});
  fireEvent.mouseEnter(within(skill).getByText('찌르기 습득'));
  expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
  fireEvent.mouseEnter(skill.querySelector('.augment-skill-frame'));
  expect(screen.getByRole('tooltip')).toHaveClass('above');
  fireEvent.mouseLeave(skill.querySelector('.augment-skill-frame'));
  expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
  fireEvent.click(skill);
  const detail=within(screen.getByRole('dialog',{name:'찌르기'}));
  expect(detail.queryByTitle('재사용 대기시간 3초')).not.toBeInTheDocument();
  expect(detail.queryByTitle('지속시간 0.35초')).not.toBeInTheDocument();
  expect(detail.getByText('재사용 대기시간 3초')).toHaveAttribute('role','tooltip');
  expect(detail.getByText('지속시간 0.35초')).toHaveAttribute('role','tooltip');
  fireEvent.click(screen.getByRole('button',{name:'닫기'}));
  fireEvent.keyDown(window,{key:'2',code:'Digit2'});
  await waitFor(()=>expect(choose).toHaveBeenCalledWith('thrustPierce'));
});
