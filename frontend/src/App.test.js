import {render, screen, fireEvent, waitFor} from '@testing-library/react';
import App from './App';
import {makePlayer, activateSkill, setManualPause, setAutoCast, sendPlaytestMemo, captureScreenshot} from './canvas';
import {DEFAULT_SKILLS, DEFAULT_SPELLS, xpForLevel} from './gameRules';
const defaults = {skills: [], spells: []};

jest.mock('./canvas', () => {
  const React = require('react');
  return {
    __esModule: true,
    default: function MockCanvas({onStatus, myref}) {
      React.useEffect(() => {onStatus({name: 'Sabre', hp: 80, hpmax: 108, xp: 90, lv: 2, ...(global.mockHudExtra || {})}, true);}, [onStatus]);
      return <button onClick={() => myref.current.appearThis({lv: 3, xp: 210, survivalSeconds: 65})}>Simulate death</button>;
    },
    makePlayer: jest.fn(() => Promise.resolve()),
    activateSkill: jest.fn(),
    setManualPause: jest.fn(),
    setAutoCast: jest.fn(),
    toggleManualPause: jest.fn(),
    captureScreenshot: jest.fn(() => 'data:image/jpeg;base64,AAAA'),
    sendPlaytestMemo: jest.fn(() => Promise.resolve({ok: true, t: 5, screenshot: 'shots/x.jpg'})),
    switchMode: jest.fn(() => Promise.resolve()),
  };
});

// Most tests start past the first-run controls tutorial.
beforeEach(() => {document.cookie = 'ts_controls_tutorial=1; path=/';});

afterEach(() => {delete global.mockHudExtra;jest.clearAllMocks();jest.restoreAllMocks();window.localStorage.clear();});

test('a blank name joins with a random adjective+noun nickname and allows re-entry', async () => {
  jest.spyOn(Math,'random').mockReturnValue(0);
  render(<App/>);
  expect(screen.queryByRole('heading', {level: 1})).not.toBeInTheDocument();
  expect(screen.getByPlaceholderText('CHOOSE YOUR NAME')).toBeInTheDocument();
  const enter = screen.getByRole('button', {name: /enter the arena/i});
  expect(enter).toBeEnabled();
  expect(screen.getByLabelText('CHOOSE YOUR NAME')).not.toBeRequired();
  fireEvent.click(enter);
  await waitFor(() => expect(screen.queryByLabelText('CHOOSE YOUR NAME')).not.toBeInTheDocument());
  expect(makePlayer).toHaveBeenCalledWith('fluffybunny', defaults, 'pve', false);
  expect(screen.getByRole('region', {name:'전투 스킬'})).toBeInTheDocument();
  expect(screen.queryByRole('progressbar', {name: 'Health'})).not.toBeInTheDocument();
  expect(screen.queryByRole('region', {name: 'Player status'})).not.toBeInTheDocument();
  expect(screen.getByRole('progressbar', {name: 'Experience'})).toHaveAttribute('aria-valuemax', String(xpForLevel(3)));
  fireEvent.click(screen.getByRole('button', {name: 'Simulate death'}));
  expect(screen.getByRole('heading', {level: 1, name: 'Reign Ended'})).toBeInTheDocument();
  expect(screen.getByRole('status')).toHaveTextContent('Level 3 / 210XP / 01:05');
  expect(screen.getByLabelText('CHOOSE YOUR NAME')).toBeInTheDocument();
});

test('the 쫄보 모드 toggle joins in easy mode and is remembered', async () => {
  const {unmount} = render(<App/>);
  fireEvent.click(screen.getByRole('button', {name: '설정'}));
  const toggle = screen.getByRole('switch', {name: /쫄보 모드/});
  expect(toggle).toHaveAttribute('aria-checked', 'false');
  fireEvent.click(toggle);
  expect(toggle).toHaveAttribute('aria-checked', 'true');
  fireEvent.click(screen.getByRole('button', {name: /enter the arena/i}));
  await waitFor(() => expect(makePlayer).toHaveBeenCalledWith(expect.any(String), defaults, 'pve', true));
  unmount();
  render(<App/>);
  fireEvent.click(screen.getByRole('button', {name: '설정'}));
  expect(screen.getByRole('switch', {name: /쫄보 모드/})).toHaveAttribute('aria-checked', 'true');
});

test('keeps the join form available when the backend rejects entry and supports selecting PvP mode', async () => {
  makePlayer.mockRejectedValueOnce(new Error('offline'));
  render(<App/>);
  fireEvent.click(screen.getByRole('button', {name: /PvP 멀티/i}));
  fireEvent.change(screen.getByLabelText('CHOOSE YOUR NAME'), {target: {value: '  Sabre  '}});
  fireEvent.click(screen.getByRole('button', {name: /enter the arena/i}));
  expect(makePlayer).toHaveBeenCalledWith('Sabre', {skills: DEFAULT_SKILLS, spells: DEFAULT_SPELLS}, 'pvp', false);
  expect(await screen.findByRole('alert')).toHaveTextContent('unavailable');
  expect(screen.getByRole('button', {name: /enter the arena/i})).toBeEnabled();
});

test('T (ㅅ) opens a memo with a screenshot on the augment screen without changing the pause', async () => {
  global.mockHudExtra = {augmentMenuOpen: true, augments: [], augmentOffer: null};
  captureScreenshot.mockReturnValue('data:image/jpeg;base64,AAAA');
  sendPlaytestMemo.mockResolvedValue({ok: true, t: 5});
  render(<App/>);
  fireEvent.click(screen.getByRole('button', {name: /enter the arena/i}));
  await waitFor(() => expect(screen.getByRole('dialog', {name: /증강/})).toBeInTheDocument());
  fireEvent.keyDown(document.body, {key: 'ㅅ', code: 'KeyT'});
  const dialog = await screen.findByRole('dialog', {name: '플레이 메모'});
  expect(dialog).toBeInTheDocument();
  expect(setManualPause).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText('플레이테스트 메모'), {target: {value: '증강이 너무 약함'}});
  fireEvent.keyDown(document.body, {key: 'Escape', code: 'Escape'});
  await waitFor(() => expect(screen.queryByRole('dialog', {name: '플레이 메모'})).not.toBeInTheDocument());
  expect(sendPlaytestMemo).toHaveBeenCalledWith('증강이 너무 약함', expect.objectContaining({screen: 'augment', screenshot: 'data:image/jpeg;base64,AAAA', voice: false}));
  expect(setManualPause).not.toHaveBeenCalled();
  expect(screen.getByRole('dialog', {name: /증강/})).toBeInTheDocument();
});

test('T during PvE play pauses and resumes after the memo', async () => {
  render(<App/>);
  fireEvent.click(screen.getByRole('button', {name: /enter the arena/i}));
  await waitFor(() => expect(screen.getByRole('region', {name:'전투 스킬'})).toBeInTheDocument());
  fireEvent.keyDown(document.body, {key: 'ㅅ', code: 'KeyT'});
  expect(await screen.findByRole('dialog', {name: '일시정지'})).toBeInTheDocument();
  expect(setManualPause).toHaveBeenCalledWith(true);
  fireEvent.keyDown(document.body, {key: 'Escape', code: 'Escape'});
  await waitFor(() => expect(setManualPause).toHaveBeenCalledWith(false));
});

test('the pause button lets players turn both spell slots on and off', async () => {
  render(<App/>);
  fireEvent.click(screen.getByRole('button', {name: /enter the arena/i}));
  fireEvent.click(await screen.findByRole('button', {name: '일시정지'}));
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
});

test('first entry shows the controls tutorial and keeps the run paused until 확인', async () => {
  document.cookie = 'ts_controls_tutorial=; max-age=0; path=/';
  render(<App/>);
  fireEvent.click(screen.getByRole('button', {name: /enter the arena/i}));
  await waitFor(() => expect(screen.getByRole('dialog', {name: '조작 방법'})).toBeInTheDocument());
  expect(setManualPause).toHaveBeenCalledWith(true);
  expect(setManualPause).not.toHaveBeenCalledWith(false);
  fireEvent.click(screen.getByRole('button', {name: '확인'}));
  expect(screen.queryByRole('dialog', {name: '조작 방법'})).not.toBeInTheDocument();
  expect(setManualPause).toHaveBeenLastCalledWith(false);
  expect(document.cookie).toContain('ts_controls_tutorial=1');
});
