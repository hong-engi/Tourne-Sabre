import {act, render, screen, fireEvent, waitFor} from '@testing-library/react';
import App from './App';
import {makePlayer, setManualPause, setAutoCast, sendPlaytestMemo, captureScreenshot, confirmTutorial, finishTutorial} from './canvas';

jest.mock('./canvas', () => {
  const React = require('react');
  return {
    __esModule: true,
    default: function MockCanvas({onStatus}) {
      React.useEffect(() => {
        const pushStatus = extra => onStatus({name: 'Sabre', hp: 80, hpmax: 108, xp: 90, lv: 2, ...(global.mockHudExtra || {}), ...extra}, true);
        global.mockHudStatus = pushStatus;
        pushStatus({});
        return () => { delete global.mockHudStatus; };
      }, [onStatus]);
      return null;
    },
    makePlayer: jest.fn(() => Promise.resolve()),
    holdIntro: jest.fn(),
    releaseIntro: jest.fn(),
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

// Most tests use the returning-player lobby.
beforeEach(() => {document.cookie = 'ts_controls_tutorial=1; path=/';});

afterEach(() => {delete global.mockHudExtra;delete global.mockHudStatus;jest.clearAllMocks();jest.restoreAllMocks();window.localStorage.clear();});

async function enterArena(buttonName = /enter the arena/i) {
  jest.useFakeTimers('modern');
  try {
    fireEvent.click(screen.getByRole('button', {name: buttonName}));
    for (let i = 0; i < 4; i++) await act(async () => {jest.advanceTimersByTime(700);});
  } finally {
    jest.useRealTimers();
  }
}

test('the super-hard mode setting is sent on entry and restored on reload', async () => {
  window.localStorage.setItem('tourne-sabre-meta-state', JSON.stringify({ranks: {unlock_diff_hard: 1, unlock_variant_t1: 1, unlock_diff_superhard: 1}}));
  const {unmount} = render(<App/>);
  fireEvent.click(screen.getByRole('button', {name: '설정'}));
  fireEvent.change(screen.getByLabelText('닉네임'), {target: {value: 'Sabre'}});
  fireEvent.click(screen.getByRole('button', {name: '저장'}));
  fireEvent.click(screen.getByRole('button', {name: '뒤로가기'}));
  fireEvent.click(screen.getByRole('radio', {name: '슈퍼하드'}));
  await enterArena();
  expect(makePlayer).toHaveBeenCalledWith('Sabre', 'super-hard');
  unmount();

  render(<App/>);
  expect(screen.getByRole('radio', {name: '슈퍼하드'})).toBeChecked();
  fireEvent.click(screen.getByRole('button', {name: '설정'}));
  expect(screen.getByLabelText('닉네임')).toHaveValue('Sabre');
});

test('a rejected arena entry lets the player try again', async () => {
  makePlayer.mockRejectedValueOnce(new Error('offline'));
  render(<App/>);
  await enterArena();
  expect(screen.getByRole('alert')).toBeInTheDocument();
  expect(screen.getByRole('button', {name: /enter the arena/i})).toBeEnabled();
  await enterArena();
  expect(screen.getByRole('region', {name: '전투 스킬'})).toBeInTheDocument();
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
  expect(sendPlaytestMemo).toHaveBeenCalledWith('증강이 너무 약함', expect.objectContaining({screen: 'augment', screenshot: 'data:image/jpeg;base64,AAAA'}));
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

test('Esc pauses and resumes the run while spell settings reach the engine', async () => {
  render(<App/>);
  await enterArena();
  fireEvent.keyDown(document.body, {key: 'Escape', code: 'Escape'});
  expect(screen.getByRole('dialog', {name: '일시정지'})).toBeInTheDocument();
  expect(setManualPause).toHaveBeenLastCalledWith(true);
  fireEvent.click(screen.getByRole('switch', {name: /주문도 자동 시전/}));
  expect(setAutoCast).toHaveBeenLastCalledWith(expect.objectContaining({KeyD: true, KeyF: true}));
  fireEvent.keyDown(document.body, {key: 'Escape', code: 'Escape'});
  expect(screen.queryByRole('dialog', {name: '일시정지'})).not.toBeInTheDocument();
  expect(setManualPause).toHaveBeenLastCalledWith(false);
});

test('a completed tutorial can be restarted from lobby settings', async () => {
  render(<App/>);
  fireEvent.click(screen.getByRole('button', {name: '설정'}));
  jest.useFakeTimers('modern');
  try {
    await act(async () => fireEvent.click(screen.getByRole('button', {name: '튜토리얼 시작'})));
    for (let i = 0; i < 4; i++) await act(async () => {jest.advanceTimersByTime(700);});
  } finally {
    jest.useRealTimers();
  }
  expect(makePlayer).toHaveBeenCalledWith(expect.any(String), 'normal', true);
});

test('first entry through the arena button starts a regular run', async () => {
  document.cookie = 'ts_controls_tutorial=; max-age=0; path=/';
  render(<App/>);
  await enterArena();
  expect(makePlayer).toHaveBeenCalledWith(expect.any(String), 'normal');
  expect(screen.queryByRole('region', {name: '게임 튜토리얼'})).not.toBeInTheDocument();
});

test('the first-visit tutorial button starts the tutorial and continues the same run after completion', async () => {
  document.cookie = 'ts_controls_tutorial=; max-age=0; path=/';
  global.mockHudExtra = {xp: 0, lv: 1, augments: [], tutorialPhase: 'move'};
  render(<App/>);
  await enterArena('튜토리얼 시작');
  expect(makePlayer).toHaveBeenCalledWith(expect.any(String), 'normal', true);
  expect(screen.getByRole('region', {name: '게임 튜토리얼'})).toBeInTheDocument();

  act(() => global.mockHudStatus({tutorialPhase: 'target', tutorialConfirm: true}));
  fireEvent.click(screen.getByRole('button', {name: '확인'}));
  expect(confirmTutorial).toHaveBeenCalledTimes(1);

  act(() => global.mockHudStatus({tutorialPhase: 'carousel', tutorialComplete: true}));
  const completion = screen.getByRole('dialog', {name: '튜토리얼 완료'});
  fireEvent.keyDown(completion, {key: 'Enter', code: 'Enter'});
  expect(document.cookie).toContain('ts_controls_tutorial=1');
  await act(async () => fireEvent.click(screen.getByRole('button', {name: '이어서 플레이'})));
  expect(finishTutorial).toHaveBeenCalledWith(false);
  expect(makePlayer).toHaveBeenCalledTimes(1);
});
