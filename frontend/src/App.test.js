import {act, render, screen, fireEvent, waitFor} from '@testing-library/react';
import App from './App';
import {makePlayer, activateSkill, setManualPause, setAutoCast, sendPlaytestMemo, captureScreenshot, confirmTutorial, finishTutorial} from './canvas';
import {xpForLevel} from './gameRules';

jest.mock('./canvas', () => {
  const React = require('react');
  return {
    __esModule: true,
    default: function MockCanvas({onStatus, myref}) {
      React.useEffect(() => {
        const pushStatus = extra => onStatus({name: 'Sabre', hp: 80, hpmax: 108, xp: 90, lv: 2, ...(global.mockHudExtra || {}), ...extra}, true);
        global.mockHudStatus = pushStatus;
        pushStatus({});
        return () => { delete global.mockHudStatus; };
      }, [onStatus]);
      return <button onClick={() => myref.current.appearThis({lv: 3, xp: 210, survivalSeconds: 65})}>Simulate death</button>;
    },
    makePlayer: jest.fn(() => Promise.resolve()),
    activateSkill: jest.fn(),
    setManualPause: jest.fn(),
    setAutoCast: jest.fn(),
    confirmTutorial: jest.fn(),
    finishTutorial: jest.fn(() => Promise.resolve()),
    toggleManualPause: jest.fn(),
    captureScreenshot: jest.fn(() => 'data:image/jpeg;base64,AAAA'),
    sendPlaytestMemo: jest.fn(() => Promise.resolve({ok: true, t: 5, screenshot: 'shots/x.jpg'})),
  };
});

// Most tests start past the first-run controls tutorial.
beforeEach(() => {document.cookie = 'ts_controls_tutorial=1; path=/';});

afterEach(() => {delete global.mockHudExtra;delete global.mockHudStatus;jest.clearAllMocks();jest.restoreAllMocks();window.localStorage.clear();});

async function enterArena() {
  jest.useFakeTimers();
  try {
    fireEvent.click(screen.getByRole('button', {name: /enter the arena/i}));
    await act(async () => {jest.advanceTimersByTime(1000);});
  } finally {
    jest.useRealTimers();
  }
}

test('a blank name joins half a second after both swords land and allows re-entry', async () => {
  jest.spyOn(Math,'random').mockReturnValue(0);
  render(<App/>);
  const title = screen.getByRole('heading', {level: 1, name: 'TOURNE SABRE'});
  const emblem = title.querySelector('.lobby-emblem');
  expect(emblem.children).toHaveLength(2);
  expect(screen.getByPlaceholderText('CHOOSE YOUR NAME')).toBeInTheDocument();
  const enter = screen.getByRole('button', {name: /enter the arena/i});
  expect(enter).toBeEnabled();
  expect(screen.getByLabelText('CHOOSE YOUR NAME')).not.toBeRequired();
  Object.defineProperty(emblem, 'offsetHeight', {value: 44});
  enter.animate = jest.fn();
  const land = [];
  for (const sword of emblem.children) {
    const finished = new Promise(resolve => land.push(resolve));
    sword.animate = jest.fn(() => ({finished, cancel: jest.fn()}));
  }
  jest.useFakeTimers();
  try {
    fireEvent.click(enter);
    await act(async () => {land[0]();});
    act(() => {jest.advanceTimersByTime(1000);});
    expect(makePlayer).not.toHaveBeenCalled();
    await act(async () => {land[1]();});
    act(() => {jest.advanceTimersByTime(499);});
    expect(makePlayer).not.toHaveBeenCalled();
    await act(async () => {jest.advanceTimersByTime(1);});
  } finally {
    jest.useRealTimers();
  }
  expect(screen.queryByLabelText('CHOOSE YOUR NAME')).not.toBeInTheDocument();
  expect(makePlayer).toHaveBeenCalledWith('fluffybunny', false);
  expect(screen.getByRole('region', {name:'전투 스킬'})).toBeInTheDocument();
  expect(screen.getByRole('progressbar', {name: 'Health'})).toHaveAttribute('aria-valuenow', '80');
  expect(screen.queryByRole('region', {name: 'Player status'})).not.toBeInTheDocument();
  expect(screen.getByRole('progressbar', {name: 'Experience'})).toHaveAttribute('aria-valuemax', String(xpForLevel(3)));
  fireEvent.click(screen.getByRole('button', {name: 'Simulate death'}));
  expect(screen.getByRole('heading', {level: 1, name: 'Reign Ended'})).toBeInTheDocument();
  expect(screen.getByRole('status')).toHaveTextContent('Level 3 / 210XP / 01:05');
  expect(screen.getByLabelText('CHOOSE YOUR NAME')).toHaveValue('');
});

test('the 쫄보 모드 toggle joins in easy mode and is remembered', async () => {
  const {unmount} = render(<App/>);
  const card = screen.getByRole('region', {name: 'Tourne Sabre'});
  fireEvent.change(screen.getByLabelText('CHOOSE YOUR NAME'), {target: {value: 'Sabre'}});
  fireEvent.click(screen.getByRole('button', {name: '설정'}));
  expect(screen.getByRole('region', {name: '설정'})).toBe(card);
  expect(screen.queryByRole('button', {name: /enter the arena/i})).not.toBeInTheDocument();
  const toggle = screen.getByRole('switch', {name: /쫄보 모드/});
  expect(toggle).toHaveAttribute('aria-checked', 'false');
  fireEvent.click(toggle);
  expect(toggle).toHaveAttribute('aria-checked', 'true');
  const back = screen.getByRole('button', {name: '뒤로가기'});
  expect(back).toHaveFocus();
  fireEvent.click(back);
  expect(screen.getByRole('region', {name: 'Tourne Sabre'})).toBe(card);
  expect(screen.getByRole('button', {name: '설정'})).toHaveFocus();
  await enterArena();
  expect(makePlayer).toHaveBeenCalledWith('Sabre', true);
  unmount();
  render(<App/>);
  expect(screen.getByLabelText('CHOOSE YOUR NAME')).toHaveValue('Sabre');
  fireEvent.click(screen.getByRole('button', {name: '설정'}));
  expect(screen.getByRole('switch', {name: /쫄보 모드/})).toHaveAttribute('aria-checked', 'true');
});

test('keeps the PvE join form available when the backend rejects entry', async () => {
  makePlayer.mockRejectedValueOnce(new Error('offline'));
  render(<App/>);
  expect(screen.queryByRole('group', {name: '게임 모드 선택'})).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', {name: '순위표 펼치기'}));
  expect(screen.getByRole('tab', {name: 'PvE'})).toBeInTheDocument();
  expect(screen.queryByRole('tab', {name: 'PvP'})).not.toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('CHOOSE YOUR NAME'), {target: {value: '  Sabre  '}});
  await enterArena();
  expect(makePlayer).toHaveBeenCalledWith('Sabre', false);
  expect(await screen.findByRole('alert')).toHaveTextContent('unavailable');
  expect(screen.getByRole('button', {name: /enter the arena/i})).toBeEnabled();
});

test('T (ㅅ) opens a memo with a screenshot on the augment screen without changing the pause', async () => {
  global.mockHudExtra = {augmentMenuOpen: true, augments: [], augmentOffer: null};
  captureScreenshot.mockReturnValue('data:image/jpeg;base64,AAAA');
  sendPlaytestMemo.mockResolvedValue({ok: true, t: 5});
  render(<App/>);
  await enterArena();
  await waitFor(() => expect(screen.getByRole('dialog', {name: /증강/})).toBeInTheDocument());
  fireEvent.keyDown(document.body, {key: 'ㅅ', code: 'KeyT'});
  const dialog = await screen.findByRole('dialog', {name: '플레이 메모'});
  expect(dialog).toBeInTheDocument();
  expect(setManualPause).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText('플레이테스트 메모'), {target: {value: '증강이 너무 약함'}});
  const attach = screen.getByRole('checkbox', {name: /스크린샷 첨부/});
  expect(attach).not.toBeChecked();
  fireEvent.click(attach);
  fireEvent.keyDown(document.body, {key: 'Escape', code: 'Escape'});
  await waitFor(() => expect(screen.queryByRole('dialog', {name: '플레이 메모'})).not.toBeInTheDocument());
  expect(sendPlaytestMemo).toHaveBeenCalledWith('증강이 너무 약함', expect.objectContaining({screen: 'augment', screenshot: 'data:image/jpeg;base64,AAAA', voice: false}));
  expect(setManualPause).not.toHaveBeenCalled();
  expect(screen.getByRole('dialog', {name: /증강/})).toBeInTheDocument();
});

test('T during PvE play pauses for feedback and resumes after closing it', async () => {
  render(<App/>);
  await enterArena();
  await waitFor(() => expect(screen.getByRole('region', {name:'전투 스킬'})).toBeInTheDocument());
  fireEvent.keyDown(document.body, {key: 'ㅅ', code: 'KeyT'});
  expect(await screen.findByRole('dialog', {name: '플레이 메모'})).toBeInTheDocument();
  expect(screen.queryByRole('dialog', {name: '일시정지'})).not.toBeInTheDocument();
  expect(screen.queryByRole('button', {name: '게임 종료'})).not.toBeInTheDocument();
  expect(setManualPause).toHaveBeenCalledWith(true);
  fireEvent.keyDown(document.body, {key: 'Escape', code: 'Escape'});
  await waitFor(() => expect(setManualPause).toHaveBeenCalledWith(false));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});

test('Esc opens the pause menu with spell settings and keeps feedback separate', async () => {
  render(<App/>);
  await enterArena();
  await screen.findByRole('button', {name: '일시정지'});
  fireEvent.keyDown(document.body, {key: 'Escape', code: 'Escape'});
  expect(screen.getByRole('dialog', {name: '일시정지'})).toBeInTheDocument();
  expect(captureScreenshot).not.toHaveBeenCalled();
  expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  expect(setManualPause).toHaveBeenCalledWith(true);
  const toggle = screen.getByRole('switch', {name: /주문도 자동 시전/});
  expect(toggle).toHaveAttribute('aria-checked', 'false');
  fireEvent.click(toggle);
  expect(toggle).toHaveAttribute('aria-checked', 'true');
  expect(setAutoCast).toHaveBeenLastCalledWith(expect.objectContaining({KeyD: true, KeyF: true}));
  fireEvent.click(toggle);
  expect(toggle).toHaveAttribute('aria-checked', 'false');
  expect(setAutoCast).toHaveBeenLastCalledWith(expect.objectContaining({KeyD: false, KeyF: false}));
  expect(JSON.parse(window.localStorage.getItem('tourne-sabre-autocast'))).toMatchObject({KeyD: false, KeyF: false});
  fireEvent.keyDown(document.body, {key: 'Escape', code: 'Escape'});
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(setManualPause).toHaveBeenLastCalledWith(false);
  fireEvent.click(screen.getByRole('button', {name: '피드백'}));
  expect(screen.getByRole('dialog', {name: '플레이 메모'})).toBeInTheDocument();
  expect(screen.getByRole('textbox', {name: '플레이테스트 메모'})).toHaveFocus();
});

test('a completed tutorial can be restarted from lobby settings', async () => {
  render(<App/>);
  expect(screen.queryByRole('button', {name: '튜토리얼 시작'})).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', {name: '설정'}));
  const startTutorial = screen.getByRole('button', {name: '튜토리얼 시작'});
  expect(screen.getByRole('region', {name: '설정'})).toContainElement(startTutorial);
  jest.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(44);
  const originalAnimate = Element.prototype.animate;
  const animated = [];
  Element.prototype.animate = function () {
    animated.push(this);
    return {finished: Promise.resolve(), cancel: jest.fn()};
  };
  jest.useFakeTimers();
  try {
    await act(async () => fireEvent.click(startTutorial));
    expect(screen.queryByRole('region', {name: '설정'})).not.toBeInTheDocument();
    const enter = screen.getByRole('button', {name: /enter the arena/i});
    const emblem = screen.getByRole('heading', {name: 'TOURNE SABRE'}).querySelector('.lobby-emblem');
    expect(animated.filter(element => element === enter)).toHaveLength(1);
    expect(animated).toEqual(expect.arrayContaining(Array.from(emblem.children)));
    expect(animated).not.toContain(startTutorial);
    expect(makePlayer).not.toHaveBeenCalled();
    await act(async () => {jest.advanceTimersByTime(1000);});
  } finally {
    jest.useRealTimers();
    if (originalAnimate) Element.prototype.animate = originalAnimate;
    else delete Element.prototype.animate;
  }
  expect(makePlayer).toHaveBeenCalledWith(expect.any(String), false, true);
});

test('first entry teaches scripted picks and completes after the level-five demonstration', async () => {
  document.cookie = 'ts_controls_tutorial=; max-age=0; path=/';
  global.mockHudExtra = {
    xp: 0, lv: 1, augments: [], augmentMenuOpen: false, tutorialPhase: 'move',
    augmentOffer: {tutorial: true, skillOnly: true, tier: 'silver', options: ['learn_thrust']},
  };
  render(<App/>);
  expect(screen.getByRole('button', {name: '튜토리얼 시작'})).toBeEnabled();
  await enterArena();
  expect(makePlayer).toHaveBeenCalledWith(expect.any(String), false, true);
  const tutorial = () => screen.getByRole('region', {name: '게임 튜토리얼'});
  expect(tutorial()).toHaveTextContent('방향키로 이동하세요.');
  expect(tutorial()).not.toHaveTextContent('초록색 표식');
  act(() => global.mockHudStatus({tutorialPhase: 'marker'}));
  expect(tutorial()).toHaveTextContent('초록색 표식으로 이동해 보세요.');
  expect(tutorial()).not.toHaveTextContent('방향키로 이동하세요.');
  act(() => global.mockHudStatus({tutorialPhase: 'intro', tutorialConfirm: true}));
  expect(tutorial()).toHaveTextContent('주위를 도는 검이 기본 공격이에요.');
  fireEvent.click(screen.getByRole('button', {name: '확인'}));
  expect(confirmTutorial).toHaveBeenCalledTimes(1);
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  act(() => global.mockHudStatus({...global.mockHudExtra, tutorialPhase: 'target'}));
  expect(tutorial()).toHaveTextContent('초록색 표식에 서서 회전하는 검으로 표적을 맞혀 보세요.');
  act(() => global.mockHudStatus({tutorialPhase: 'target', tutorialConfirm: true, tutorialResult: '표적을 맞혔어요!'}));
  expect(tutorial()).toHaveTextContent('표적을 맞혔어요!');
  fireEvent.click(screen.getByRole('button', {name: '확인'}));
  expect(confirmTutorial).toHaveBeenCalledTimes(2);
  act(() => global.mockHudStatus({tutorialPhase: 'targetPractice'}));
  expect(tutorial()).toHaveTextContent('빙글빙글 돌아가며 표식에 서서 표적을 맞춰 보세요.');
  act(() => global.mockHudStatus({...global.mockHudExtra, tutorialPhase: 'basic'}));
  expect(tutorial()).toHaveTextContent('회전하는 검이 적을 맞히도록');
  act(() => global.mockHudStatus({...global.mockHudExtra, tutorialPhase: 'basicKill'}));
  expect(tutorial()).toHaveTextContent('계속 적에게 검을 맞혀 쓰러뜨려 보세요.');
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  act(() => global.mockHudStatus({...global.mockHudExtra, tutorialPhase: 'basicKill', augmentMenuOpen: true}));
  const picker = screen.getByRole('dialog', {name: '시작 스킬 선택'});
  expect(picker).toContainElement(tutorial());
  expect(tutorial()).toHaveTextContent('찌르기 카드를 선택하세요.');
  expect(tutorial()).not.toHaveTextContent('목표 5레벨');
  expect(picker.querySelector('.augment-offer').previousElementSibling).toContainElement(tutorial());
  expect(picker.querySelectorAll('.augment-card')).toHaveLength(3);
  expect(picker.querySelectorAll('.augment-learn-head + .augment-card')).toHaveLength(3);
  expect(picker.querySelectorAll('.augment-choice-required > .augment-tutorial-highlight > .augment-tutorial-ring')).toHaveLength(4);
  expect(picker.querySelector('.augment-choice-required > .augment-tutorial-highlight > .augment-tutorial-hand')).toBeInTheDocument();
  expect(picker.querySelectorAll('.augment-card[aria-disabled="true"]')).toHaveLength(2);
  expect(picker.querySelector('.augment-choice-required')).toHaveTextContent('찌르기');
  expect(picker.querySelectorAll('.augment-choice-dimmed')).toHaveLength(2);
  expect(screen.queryByRole('button', {name: '확인'})).not.toBeInTheDocument();
  expect(screen.queryByRole('button', {name: /다시 뽑기/})).not.toBeInTheDocument();

  const showRun = extra => act(() => global.mockHudStatus({augments: ['learn_thrust'], augmentMenuOpen: false, ...extra}));
  showRun({tutorialPhase: 'move'});
  expect(tutorial()).toHaveTextContent('이동하기');
  showRun({tutorialPhase: 'thrust'});
  expect(tutorial()).toHaveTextContent('찌르기가 자동으로 발동해');
  showRun({tutorialPhase: 'pickup', tutorialCast: 1});
  expect(tutorial()).toHaveTextContent('적이 떨어뜨린 경험치 조각에 다가가');
  const experienceBar = screen.getByRole('progressbar', {name: 'Experience'});
  expect(experienceBar.closest('main')).not.toHaveClass('tutorial-experience-active');
  showRun({tutorialPhase: 'pickup', tutorialCast: 1, tutorialConfirm: true, tutorialResult: '경험치 조각을 주웠어요!'});
  expect(experienceBar.closest('main')).toHaveClass('tutorial-experience-active');
  expect(tutorial()).toHaveTextContent('바가 가득 차면 레벨이 오르고 증강을 고를 수 있어요.');
  fireEvent.keyDown(window, {key: 'Enter', code: 'Enter'});
  expect(confirmTutorial).toHaveBeenCalledTimes(3);
  showRun({tutorialPhase: 'level', tutorialCast: 1});
  fireEvent.keyDown(window, {key: 'Enter', code: 'Enter'});
  expect(confirmTutorial).toHaveBeenCalledTimes(3);
  expect(experienceBar.closest('main')).not.toHaveClass('tutorial-experience-active');
  expect(tutorial()).toHaveTextContent('2레벨에 도달할 때까지');
  showRun({lv: 2, xp: xpForLevel(2), augmentMenuOpen: true,
    augmentOffer: {tutorial: true, tier: 'silver', options: ['cyclone'], acquisitions: {cyclone: 'reverse'}}});
  expect(tutorial()).toHaveTextContent('역회전 베기 아이콘을 클릭해 보세요.');
  const skillPicker = screen.getByRole('dialog');
  const [left, skillReward, right] = skillPicker.querySelectorAll('.augment-choice');
  expect(left).toHaveClass('augment-choice-dimmed');
  expect(skillReward).toHaveClass('augment-choice-required');
  expect(right).toHaveClass('augment-choice-dimmed');
  expect(skillPicker.querySelector('[aria-label="실버 등급"]')).toBeInTheDocument();
  expect(skillReward).toHaveTextContent('역회전 베기 습득');
  expect(skillReward).toHaveTextContent('회오리 베기');
  expect(skillReward.querySelector('.augment-card')).toHaveAttribute('aria-disabled', 'true');
  expect(skillReward.querySelector('.augment-skill-frame .augment-tutorial-hand')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', {name: '역회전 베기 설명 보기'}));
  const preview = screen.getByRole('dialog', {name: '역회전 베기'});
  expect(preview.querySelector('.run-tutorial-bubble')).toHaveTextContent('맞은 적을 밀쳐내는 스킬이에요.');
  fireEvent.click(screen.getByRole('button', {name: '닫기'}));
  expect(tutorial()).toHaveTextContent('증강은 이번 판에서 검이나 스킬을 강화해 주는 효과예요.');
  expect(skillPicker.querySelectorAll('.augment-choice > .augment-tutorial-highlight')).toHaveLength(3);
  expect(skillReward.querySelector('.augment-card')).toHaveAttribute('aria-disabled', 'true');
  fireEvent.keyDown(skillPicker, {key: 'Enter', code: 'Enter'});
  expect(tutorial()).toHaveTextContent('회오리 베기를 얻으면 역회전할 때 검이 길어지고 더 큰 피해를 줘요.');
  expect(skillPicker.querySelectorAll('.augment-choice > .augment-tutorial-highlight')).toHaveLength(1);
  expect(skillReward.querySelector('.augment-card')).toHaveAttribute('aria-disabled', 'true');
  fireEvent.click(screen.getByRole('button', {name: '다음'}));
  expect(tutorial()).toHaveTextContent('회오리 베기 카드를 선택하세요.');
  expect(tutorial()).toHaveTextContent('역회전 베기 스킬과 회오리 베기 증강을 같이 얻어요.');
  expect(skillReward.querySelector('.augment-card')).not.toHaveAttribute('aria-disabled');
  expect(skillReward.querySelectorAll('.augment-tutorial-ring')).toHaveLength(4);
  expect(skillReward.querySelector('.augment-tutorial-hand')).toBeInTheDocument();

  const reverseSlot = {id: 'reverse', code: 'skill:reverse', name: '역회전 베기', cooldown: 3000};
  const cooldownLesson = {lv: 2, augments: ['learn_thrust', 'cyclone'], tutorialPhase: 'level', tutorialCast: 2};
  showRun({...cooldownLesson, skills: [{...reverseSlot, active: true}]});
  expect(screen.getByRole('group', {name: '역회전 베기 (자동 시전)'}).querySelector('.tutorial-cooldown-highlight')).toBeNull();
  showRun({...cooldownLesson, skills: [{...reverseSlot, remaining: 2800}]});
  const cooldownHighlight = screen.getByRole('group', {name: '역회전 베기 (자동 시전)'}).querySelector('.tutorial-cooldown-highlight');
  expect(cooldownHighlight).toBeInTheDocument();
  showRun({...cooldownLesson, skills: [reverseSlot]});
  showRun({...cooldownLesson, skills: [{...reverseSlot, remaining: 2300}]});
  expect(screen.getByRole('group', {name: '역회전 베기 (자동 시전)'}).querySelector('.tutorial-cooldown-highlight')).toBe(cooldownHighlight);

  showRun({lv: 3, xp: xpForLevel(3), augments: ['learn_thrust', 'cyclone'], augmentMenuOpen: true,
    augmentOffer: {tutorial: true, tier: 'prismatic', options: ['emberBloom'], acquisitions: {emberBloom: 'ignite'}}});
  expect(tutorial()).toHaveTextContent('점화 아이콘을 클릭해 보세요.');
  const spellReward = screen.getByRole('dialog').querySelector('.augment-choice-required');
  expect(spellReward).toHaveTextContent('점화 습득');
  expect(spellReward).toHaveTextContent('잿불 꽃');
  expect(spellReward.querySelector('.augment-card')).toHaveAttribute('aria-disabled', 'true');
  expect(spellReward.querySelector('.augment-skill-frame .augment-tutorial-hand')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', {name: '점화 설명 보기'}));
  expect(screen.getByRole('dialog', {name: '점화'}).querySelector('.run-tutorial-bubble')).toHaveTextContent('불붙은 검에 맞은 적');
  fireEvent.click(screen.getByRole('button', {name: '닫기'}));
  expect(tutorial()).toHaveTextContent('점화 주문과 프리즘 증강 잿불 꽃을 함께 얻어요.');
  expect(spellReward.querySelector('.augment-card')).not.toHaveAttribute('aria-disabled');
  expect(spellReward.querySelector('.augment-tutorial-hand')).toBeInTheDocument();

  const final = {augments: ['learn_thrust', 'cyclone', 'emberBloom', 'reverseWindBlade', 'merryGoRound'], lv: 5, xp: xpForLevel(5), tutorialPhase: 'carousel', tutorialCast: 5};
  showRun(final);
  expect(tutorial()).toHaveTextContent('적에게 다가가 역회전 베기를 발동시켜 보세요.');
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  showRun({...final, tutorialComplete: true});
  expect(screen.getByRole('dialog', {name: '튜토리얼 완료'})).toBeInTheDocument();
  expect(document.cookie).toContain('ts_controls_tutorial=1');
  await act(async () => fireEvent.click(screen.getByRole('button', {name: '이어서 플레이'})));
  expect(finishTutorial).toHaveBeenCalledWith(false);
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});
