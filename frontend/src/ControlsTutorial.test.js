import React from 'react';
import {render, screen, fireEvent} from '@testing-library/react';
import ControlsTutorial, {TutorialComplete, tutorialSeen, markTutorialSeen} from './ControlsTutorial';

beforeEach(() => {
  document.cookie = 'ts_controls_tutorial=; max-age=0; path=/';
  window.localStorage.clear();
});

test('the tutorial instruction changes when the lesson moves from movement to practice', () => {
  const {rerender} = render(<ControlsTutorial step="move" picks={1}/>);
  const moveText = screen.getByRole('region', {name: '게임 튜토리얼'}).textContent;
  expect(moveText).not.toBe('');
  rerender(<ControlsTutorial step="practice" picks={3}/>);
  const practiceText = screen.getByRole('region', {name: '게임 튜토리얼'}).textContent;
  expect(practiceText).not.toBe('');
  expect(practiceText).not.toBe(moveText);
});

test('the completion dialog offers continuing or a fresh start after the farewell', () => {
  const onChoose = jest.fn();
  render(<TutorialComplete onChoose={onChoose}/>);
  expect(screen.getByRole('dialog')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', {name: '다음'}));
  fireEvent.click(screen.getByRole('button', {name: '이어서 플레이'}));
  fireEvent.click(screen.getByRole('button', {name: '처음부터 다시 시작'}));
  expect(onChoose.mock.calls).toEqual([[false], [true]]);
});

test('the seen flag is stored in a cookie and localStorage', () => {
  expect(tutorialSeen()).toBe(false);
  markTutorialSeen();
  expect(document.cookie).toContain('ts_controls_tutorial=1');
  expect(window.localStorage.getItem('ts_controls_tutorial')).toBe('1');
  expect(tutorialSeen()).toBe(true);
});
