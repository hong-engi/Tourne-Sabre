import React from 'react';
import {render, screen, fireEvent, act, waitFor, within} from '@testing-library/react';
import PauseMemo, {AUTO_FINISH_MS} from './PauseMemo';

class FakeRecognition {
  constructor() { FakeRecognition.last = this; this.started = 0; }
  start() { this.started++; }
  stop() { this.stopped = true; }
  say(transcript, isFinal) {
    const r = [{transcript}]; r.isFinal = isFinal;
    this.onresult({resultIndex: 0, results: [r]});
  }
}

afterEach(() => { delete window.webkitSpeechRecognition; window.localStorage.clear(); });

test('typed memo is saved with ESC and then the game resumes', async () => {
  const onSave = jest.fn().mockResolvedValue({ok: true, t: 42});
  const onResume = jest.fn();
  render(<PauseMemo onSave={onSave} onResume={onResume}/>);
  const box = screen.getByLabelText('플레이테스트 메모');
  expect(box).toHaveFocus();
  fireEvent.change(box, {target: {value: '돌진병이 너무 겹침'}});
  fireEvent.keyDown(box, {key: 'Escape', code: 'Escape'});
  await waitFor(() => expect(onResume).toHaveBeenCalled());
  expect(onSave).toHaveBeenCalledWith('돌진병이 너무 겹침', {voice: false});
});

test('the ESC pause screen lists the augments the player has chosen',()=>{
  render(<PauseMemo augments={['bloodlust','sanctuary','gravity']} onSave={jest.fn()} onResume={jest.fn()}/>);
  const panel=screen.getByRole('dialog',{name:'일시정지'});
  expect(within(panel).getByRole('heading',{name:'내 증강'})).toBeInTheDocument();
  expect(within(panel).getByText('피의 갈증')).toBeInTheDocument();
  expect(within(panel).getByText('수호 성역')).toBeInTheDocument();
  expect(within(panel).getByText('중력장')).toBeInTheDocument();
  expect(within(panel).getByText(/12초마다 발밑에 5초 동안/)).toBeInTheDocument();
});

test('ESC with an empty memo just resumes; a failed save keeps the draft and stays paused', async () => {
  const onResume = jest.fn();
  const {unmount} = render(<PauseMemo onSave={jest.fn()} onResume={onResume}/>);
  fireEvent.keyDown(window, {key: 'Escape', code: 'Escape'});
  await waitFor(() => expect(onResume).toHaveBeenCalledTimes(1));
  unmount();

  const resume2 = jest.fn();
  render(<PauseMemo onSave={jest.fn().mockRejectedValue(new Error('offline'))} onResume={resume2}/>);
  const box = screen.getByLabelText('플레이테스트 메모');
  fireEvent.change(box, {target: {value: '메모'}});
  fireEvent.keyDown(window, {key: 'Escape', code: 'Escape'});
  expect(await screen.findByText(/저장 실패: offline/)).toBeInTheDocument();
  expect(resume2).not.toHaveBeenCalled();
  expect(box).toHaveValue('메모');
});

test('dictation appends final Korean speech and Ctrl+Enter saves without resuming', async () => {
  window.webkitSpeechRecognition = FakeRecognition;
  const onSave = jest.fn().mockResolvedValue({ok: true, t: 12});
  const onResume = jest.fn();
  render(<PauseMemo onSave={onSave} onResume={onResume}/>);
  fireEvent.click(screen.getByRole('button', {name: /말로 메모/}));
  const rec = FakeRecognition.last;
  expect(rec.lang).toBe('ko-KR');
  expect(rec.started).toBe(1);
  const box = screen.getByLabelText('플레이테스트 메모');
  act(() => rec.say('보스 체력이', false));
  expect(box).toHaveValue('보스 체력이');
  act(() => rec.say('보스 체력이 너무 많아요', true));
  expect(box).toHaveValue('보스 체력이 너무 많아요');
  act(() => rec.onend());
  expect(rec.started).toBe(2);
  fireEvent.keyDown(box, {key: 'Enter', ctrlKey: true});
  expect(await screen.findByText('저장됨 · 전투 12초')).toBeInTheDocument();
  expect(onSave).toHaveBeenCalledWith('보스 체력이 너무 많아요', {voice: true});
  expect(onResume).not.toHaveBeenCalled();
  expect(box).toHaveValue('');
});

test('auto-listen preference starts dictation when the pause opens', () => {
  window.webkitSpeechRecognition = FakeRecognition;
  window.localStorage.setItem('tourne-sabre.memoAutoVoice', '1');
  FakeRecognition.last = null;
  render(<PauseMemo onSave={jest.fn()} onResume={jest.fn()}/>);
  expect(FakeRecognition.last && FakeRecognition.last.started).toBe(1);
  expect(screen.getByRole('button', {name: /듣는 중/})).toBeInTheDocument();
});

test('the voice memo key listens immediately and pressing it again saves and resumes', async () => {
  window.webkitSpeechRecognition = FakeRecognition;
  FakeRecognition.last = null;
  const onSave = jest.fn().mockResolvedValue({ok: true, t: 5});
  const onResume = jest.fn();
  render(<PauseMemo listen onSave={onSave} onResume={onResume}/>);
  const rec = FakeRecognition.last;
  expect(rec.started).toBe(1);
  act(() => rec.say('스폰이 몰려요', true));
  const box = screen.getByLabelText('플레이테스트 메모');
  expect(box).not.toHaveFocus();
  // T typed inside the memo box is just text (ㅅ on Korean layouts).
  expect(fireEvent.keyDown(box, {key: 'ㅅ', code: 'KeyT'})).toBe(true);
  expect(onResume).not.toHaveBeenCalled();
  const mic = screen.getByRole('button', {name: /듣는 중/});
  expect(mic).toHaveFocus();
  expect(fireEvent.keyDown(mic, {key: 'ㅅ', code: 'KeyT'})).toBe(false);
  await waitFor(() => expect(onResume).toHaveBeenCalled());
  expect(rec.stopped).toBe(true);
  expect(onSave).toHaveBeenCalledWith('스폰이 몰려요', {voice: true});
});

test('a denied microphone stops dictation instead of restarting forever', () => {
  window.webkitSpeechRecognition = FakeRecognition;
  render(<PauseMemo listen onSave={jest.fn()} onResume={jest.fn()}/>);
  const rec = FakeRecognition.last;
  act(() => { rec.onerror({error: 'not-allowed'}); });
  expect(screen.getByRole('status')).toHaveTextContent('마이크 권한이 거부');
  expect(screen.getByRole('button', {name: /말로 메모/})).toBeInTheDocument();
  expect(rec.started).toBe(1);
});

test('a T memo saves and resumes by itself once speech goes quiet', async () => {
  jest.useFakeTimers();
  try {
    window.webkitSpeechRecognition = FakeRecognition;
    const onSave = jest.fn().mockResolvedValue({ok: true, t: 7});
    const onResume = jest.fn();
    render(<PauseMemo listen onSave={onSave} onResume={onResume}/>);
    const rec = FakeRecognition.last;
    // Silence before anything is said never ends the memo.
    act(() => { jest.advanceTimersByTime(AUTO_FINISH_MS * 3); });
    expect(onResume).not.toHaveBeenCalled();
    act(() => rec.say('보스가', true));
    act(() => { jest.advanceTimersByTime(AUTO_FINISH_MS - 100); });
    act(() => rec.say('너무 세요', false));
    act(() => { jest.advanceTimersByTime(AUTO_FINISH_MS - 100); });
    expect(onResume).not.toHaveBeenCalled();
    act(() => rec.say('너무 세요', true));
    await act(async () => { jest.advanceTimersByTime(AUTO_FINISH_MS); });
    expect(onSave).toHaveBeenCalledWith('보스가 너무 세요', {voice: true});
    expect(onResume).toHaveBeenCalled();
    expect(rec.stopped).toBe(true);
  } finally {
    jest.useRealTimers();
  }
});

test('ESC-opened dictation does not auto-finish', () => {
  jest.useFakeTimers();
  try {
    window.webkitSpeechRecognition = FakeRecognition;
    const onResume = jest.fn();
    render(<PauseMemo onSave={jest.fn()} onResume={onResume}/>);
    fireEvent.click(screen.getByRole('button', {name: /말로 메모/}));
    act(() => FakeRecognition.last.say('메모', true));
    act(() => { jest.advanceTimersByTime(AUTO_FINISH_MS * 3); });
    expect(onResume).not.toHaveBeenCalled();
  } finally {
    jest.useRealTimers();
  }
});

test('the screenshot taken when the memo opened is attached unless unchecked', async () => {
  const onSave = jest.fn().mockResolvedValue({ok: true, t: 3, screenshot: 'shots/a.jpg'});
  const shot = 'data:image/jpeg;base64,AAAA';
  render(<PauseMemo paused={false} context={{screen: 'augment', offer: ['a', 'b'], screenshot: shot}} onSave={onSave} onResume={jest.fn()}/>);
  expect(screen.getByRole('dialog', {name: '플레이 메모'})).toBeInTheDocument();
  const box = screen.getByLabelText('플레이테스트 메모');
  fireEvent.change(box, {target: {value: '첫 메모'}});
  fireEvent.keyDown(box, {key: 'Enter', ctrlKey: true});
  await waitFor(() => expect(onSave).toHaveBeenCalledWith('첫 메모', {screen: 'augment', offer: ['a', 'b'], voice: false, screenshot: shot}));
  expect(await screen.findByRole('status')).toHaveTextContent('스크린샷 포함');
  fireEvent.click(screen.getByLabelText(/스크린샷 첨부/));
  fireEvent.change(box, {target: {value: '둘째 메모'}});
  fireEvent.keyDown(box, {key: 'Enter', ctrlKey: true});
  await waitFor(() => expect(onSave).toHaveBeenLastCalledWith('둘째 메모', {screen: 'augment', offer: ['a', 'b'], voice: false}));
});

test('production pause screen has no memo box and ESC resumes', () => {
  const onResume = jest.fn();
  const onSave = jest.fn();
  render(<PauseMemo feedback={false} augments={[]} onSave={onSave} onResume={onResume}/>);
  expect(screen.getByRole('dialog', {name: '일시정지'})).toBeInTheDocument();
  expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  expect(screen.queryByText(/메모/)).not.toBeInTheDocument();
  fireEvent.keyDown(window, {key: 'Escape', code: 'Escape'});
  expect(onResume).toHaveBeenCalled();
  expect(onSave).not.toHaveBeenCalled();
});
