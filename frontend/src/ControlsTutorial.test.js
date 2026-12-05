import React from 'react';
import {render, screen, fireEvent} from '@testing-library/react';
import ControlsTutorial, {TutorialComplete, tutorialSeen, markTutorialSeen} from './ControlsTutorial';

beforeEach(() => {
  document.cookie = 'ts_controls_tutorial=; max-age=0; path=/';
  window.localStorage.clear();
});

test('explains keyboard movement and how to cast Ignite after obtaining it', () => {
  const {rerender} = render(<ControlsTutorial step="move" picks={1}/>);
  expect(screen.getByRole('region', {name: '게임 튜토리얼'})).toHaveTextContent('방향키로 이동하세요.');
  rerender(<ControlsTutorial step="practice" picks={3}/>);
  expect(screen.getByRole('region', {name: '게임 튜토리얼'})).toHaveTextContent('D 키를 눌러 점화를 시전하세요.');
});

test('explains unranked continuation and offers a fresh start', () => {
  const onChoose = jest.fn();
  render(<TutorialComplete onChoose={onChoose}/>);
  expect(screen.getByRole('dialog')).toHaveTextContent('순위표와 플레이 기록에 반영되지 않습니다.');
  fireEvent.click(screen.getByRole('button', {name: '이어서 플레이'}));
  fireEvent.click(screen.getByRole('button', {name: '처음부터 다시 시작'}));
  expect(onChoose.mock.calls).toEqual([[false], [true]]);
});

test.each([
  ['joystick', '왼쪽 조이스틱을 원하는 방향으로 밀어 보세요.'],
  ['follow', '가고 싶은 방향의 화면을 꾹 눌러 보세요.'],
])('shows the %s touch movement instruction', (touchMoveMode, copy) => {
  render(<ControlsTutorial step="move" picks={1} touch touchMoveMode={touchMoveMode}/>);
  const tutorial = screen.getByRole('region', {name: '게임 튜토리얼'});
  expect(tutorial).toHaveTextContent(copy);
  expect(tutorial).not.toHaveTextContent('방향키');
});

test('the seen flag is stored in a cookie and localStorage', () => {
  expect(tutorialSeen()).toBe(false);
  markTutorialSeen();
  expect(document.cookie).toContain('ts_controls_tutorial=1');
  expect(window.localStorage.getItem('ts_controls_tutorial')).toBe('1');
  expect(tutorialSeen()).toBe(true);
});
