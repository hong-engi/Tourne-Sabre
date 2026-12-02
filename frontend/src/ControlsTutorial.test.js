import React from 'react';
import {render, screen, fireEvent, act} from '@testing-library/react';
import ControlsTutorial, {tutorialSeen, markTutorialSeen} from './ControlsTutorial';

beforeEach(() => {
  document.cookie = 'ts_controls_tutorial=; max-age=0; path=/';
  window.localStorage.clear();
});

test('keyboard tutorial shows arrow and D/F keycaps and closes only on 확인', () => {
  jest.useFakeTimers();
  const onClose = jest.fn();
  render(<ControlsTutorial touch={false} onClose={onClose}/>);
  expect(screen.getByText('방향키로 이동')).toBeInTheDocument();
  expect(screen.getByText('D·F 주문 사용 · 스킬은 자동 시전')).toBeInTheDocument();
  expect(document.querySelector('[data-code="KeyQ"]')).toBeNull();
  fireEvent.keyDown(window, {code: 'ArrowUp', key: 'ArrowUp'});
  expect(document.querySelector('[data-code="ArrowUp"]')).toHaveClass('keycap-down');
  fireEvent.keyDown(window, {code: 'KeyD', key: 'ㅇ'});
  act(() => { jest.advanceTimersByTime(5000); });
  expect(onClose).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', {name: '확인'}));
  expect(onClose).toHaveBeenCalled();
  jest.useRealTimers();
});

test('the seen flag is stored in a cookie', () => {
  expect(tutorialSeen()).toBe(false);
  markTutorialSeen();
  expect(document.cookie).toContain('ts_controls_tutorial=1');
  expect(tutorialSeen()).toBe(true);
});
