import React from 'react';
import {render, screen, fireEvent, waitFor, within} from '@testing-library/react';
import PauseMemo from './PauseMemo';
import PauseMenu from './PauseMenu';

afterEach(() => { window.localStorage.clear(); });

test('typed memo is saved with ESC and then the game resumes', async () => {
  const onSave = jest.fn().mockResolvedValue({ok: true, t: 42});
  const onClose = jest.fn();
  render(<PauseMemo onSave={onSave} onClose={onClose}/>);
  const box = screen.getByLabelText('플레이테스트 메모');
  expect(box).toHaveFocus();
  fireEvent.change(box, {target: {value: '돌진병이 너무 겹침'}});
  fireEvent.keyDown(box, {key: 'Escape', code: 'Escape'});
  await waitFor(() => expect(onClose).toHaveBeenCalled());
  expect(onSave).toHaveBeenCalledWith('돌진병이 너무 겹침', {});
});

test('the ESC pause screen lists the augments the player has chosen',()=>{
  render(<PauseMenu augments={['bloodlust','sanctuary','gravity']} onResume={jest.fn()}/>);
  const panel=screen.getByRole('dialog',{name:'일시정지'});
  expect(within(panel).getByRole('heading',{name:'내 증강'})).toBeInTheDocument();
  expect(within(panel).getByText('피의 갈증')).toBeInTheDocument();
  expect(within(panel).getByText('수호 성역')).toBeInTheDocument();
  expect(within(panel).getByText('중력장')).toBeInTheDocument();
  expect(within(panel).getByText(/12초마다 발밑에 5초 동안/)).toBeInTheDocument();
});

test('ESC with an empty memo just resumes; a failed save keeps the draft and stays paused', async () => {
  const onClose = jest.fn();
  const {unmount} = render(<PauseMemo onSave={jest.fn()} onClose={onClose}/>);
  fireEvent.keyDown(window, {key: 'Escape', code: 'Escape'});
  await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
  unmount();

  const resume2 = jest.fn();
  render(<PauseMemo onSave={jest.fn().mockRejectedValue(new Error('offline'))} onClose={resume2}/>);
  const box = screen.getByLabelText('플레이테스트 메모');
  fireEvent.change(box, {target: {value: '메모'}});
  fireEvent.keyDown(window, {key: 'Escape', code: 'Escape'});
  expect(await screen.findByText(/저장 실패: offline/)).toBeInTheDocument();
  expect(resume2).not.toHaveBeenCalled();
  expect(box).toHaveValue('메모');
});

test('selected augment chips are saved as pickedAugments', async () => {
  const onSave = jest.fn().mockResolvedValue({ok: true, t: 12});
  render(<PauseMemo augments={['bloodlust', 'sanctuary', 'gravity']} onSave={onSave} onClose={jest.fn()}/>);
  fireEvent.click(screen.getByRole('button', {name: '피의 갈증'}));
  fireEvent.click(screen.getByRole('button', {name: '중력장'}));
  expect(screen.getByRole('button', {name: '피의 갈증'})).toHaveAttribute('aria-pressed', 'true');
  const box = screen.getByLabelText('플레이테스트 메모');
  fireEvent.change(box, {target: {value: '너무 약함'}});
  fireEvent.keyDown(box, {key: 'Enter', ctrlKey: true});
  await waitFor(() => expect(onSave).toHaveBeenCalledWith('너무 약함', {pickedAugments: ['bloodlust', 'gravity']}));
  expect(screen.getByRole('button', {name: '피의 갈증'})).toHaveAttribute('aria-pressed', 'false');
});

test('the screenshot taken when the memo opened is attached unless unchecked', async () => {
  const onSave = jest.fn().mockResolvedValue({ok: true, t: 3, screenshot: 'shots/a.jpg'});
  const shot = 'data:image/jpeg;base64,AAAA';
  render(<PauseMemo context={{screen: 'augment', offer: ['a', 'b'], screenshot: shot}} onSave={onSave} onClose={jest.fn()}/>);
  expect(screen.getByRole('dialog', {name: '플레이 메모'})).toBeInTheDocument();
  const box = screen.getByLabelText('플레이테스트 메모');
  fireEvent.change(box, {target: {value: '첫 메모'}});
  fireEvent.keyDown(box, {key: 'Enter', ctrlKey: true});
  await waitFor(() => expect(onSave).toHaveBeenCalledWith('첫 메모', {screen: 'augment', offer: ['a', 'b'], screenshot: shot}));
  expect(await screen.findByRole('status')).toHaveTextContent('스크린샷 포함');
  fireEvent.click(screen.getByLabelText(/스크린샷 첨부/));
  fireEvent.change(box, {target: {value: '둘째 메모'}});
  fireEvent.keyDown(box, {key: 'Enter', ctrlKey: true});
  await waitFor(() => expect(onSave).toHaveBeenLastCalledWith('둘째 메모', {screen: 'augment', offer: ['a', 'b']}));
});

test('the pause menu closes on Esc', () => {
  const onResume = jest.fn();
  render(<PauseMenu onResume={onResume}/>);
  expect(screen.getByRole('dialog', {name: '일시정지'})).toBeInTheDocument();
  fireEvent.keyDown(window, {key: 'Escape', code: 'Escape'});
  expect(onResume).toHaveBeenCalled();
});
