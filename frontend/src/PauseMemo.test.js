import React from 'react';
import {render, screen, fireEvent, waitFor} from '@testing-library/react';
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
  expect(await screen.findByRole('status')).toBeInTheDocument();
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

test('the screenshot taken when the memo opened is attached only while its checkbox is checked', async () => {
  const onSave = jest.fn().mockResolvedValue({ok: true, t: 3});
  const shot = 'data:image/jpeg;base64,AAAA';
  render(<PauseMemo context={{screen: 'augment', offer: ['a', 'b'], screenshot: shot}} onSave={onSave} onClose={jest.fn()}/>);
  const box = screen.getByLabelText('플레이테스트 메모');
  const checkbox = screen.getByLabelText(/스크린샷 첨부/);
  fireEvent.change(box, {target: {value: '첫 메모'}});
  fireEvent.keyDown(box, {key: 'Enter', ctrlKey: true});
  await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
  expect(onSave.mock.calls[0][1]).not.toHaveProperty('screenshot');
  expect(onSave.mock.calls[0][1]).toMatchObject({screen: 'augment', offer: ['a', 'b']});
  fireEvent.click(checkbox);
  fireEvent.change(box, {target: {value: '둘째 메모'}});
  fireEvent.keyDown(box, {key: 'Enter', ctrlKey: true});
  await waitFor(() => expect(onSave).toHaveBeenCalledTimes(2));
  expect(onSave.mock.calls[1][1]).toHaveProperty('screenshot', shot);
});

test('the pause menu closes on Esc', () => {
  const onResume = jest.fn();
  render(<PauseMenu onResume={onResume}/>);
  expect(screen.getByRole('dialog', {name: '일시정지'})).toBeInTheDocument();
  fireEvent.keyDown(window, {key: 'Escape', code: 'Escape'});
  expect(onResume).toHaveBeenCalled();
});
