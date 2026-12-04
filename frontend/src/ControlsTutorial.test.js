import React from 'react';
import {render, screen, fireEvent} from '@testing-library/react';
import ControlsTutorial, {tutorialSeen, markTutorialSeen} from './ControlsTutorial';

beforeEach(() => {
  document.cookie = 'ts_controls_tutorial=; max-age=0; path=/';
  window.localStorage.clear();
});

test('explains keyboard movement and how to cast spells after the first augment', () => {
  const onClose = jest.fn();
  const {rerender} = render(<ControlsTutorial step="move" onClose={onClose}/>);
  expect(screen.getByRole('region', {name: '게임 튜토리얼'})).toHaveTextContent('방향키로 이동하세요.');
  rerender(<ControlsTutorial step="complete" onClose={onClose}/>);
  expect(screen.getByRole('region', {name: '게임 튜토리얼'})).toHaveTextContent('획득한 주문은 D·F 키로 시전해요.');
  fireEvent.click(screen.getByRole('button', {name: '닫기'}));
  expect(onClose).toHaveBeenCalledTimes(1);
});

test.each([
  ['joystick', '왼쪽 조이스틱을 끌어 움직이세요.'],
  ['follow', '화면을 누르면 그쪽으로 이동해요.'],
])('shows the %s touch movement instruction', (touchMoveMode, copy) => {
  render(<ControlsTutorial step="move" touch touchMoveMode={touchMoveMode} spellAuto onClose={jest.fn()}/>);
  expect(screen.getByRole('region', {name: '게임 튜토리얼'})).toHaveTextContent(copy);
});

test('the seen flag is stored in a cookie and localStorage', () => {
  expect(tutorialSeen()).toBe(false);
  markTutorialSeen();
  expect(document.cookie).toContain('ts_controls_tutorial=1');
  expect(window.localStorage.getItem('ts_controls_tutorial')).toBe('1');
  expect(tutorialSeen()).toBe(true);
});
