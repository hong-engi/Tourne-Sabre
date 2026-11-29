import {render, screen, fireEvent, waitFor} from '@testing-library/react';
import TouchControls, {TouchJoystick, computeJoystickVector} from './TouchControls';
import {Player} from './object';
import {createSkills, activate, skillSnapshot} from './skills';
import frameUpdate from './frameUpdater';
import {arenaZoom} from './mapdraw';
import App from './App';
import {activateSkill} from './canvas';

if (typeof window !== 'undefined' && !window.PointerEvent) {
  class MockPointerEvent extends MouseEvent {
    constructor(type, params = {}) {
      super(type, params);
      this.pointerId = params.pointerId ?? 0;
      this.pointerType = params.pointerType ?? 'mouse';
    }
  }
  window.PointerEvent = MockPointerEvent;
}

jest.mock('./map', () => ({
  map: {
    sync: jest.fn(),
    kill: jest.fn(),
    attackEnemies: jest.fn(),
    hazards: {list: [], at: 0},
    enemyMotion: {sample: () => [], delay: 60},
    playerMotion: {sample: () => [], delay: 120},
    enemyList: [],
    itemList: [],
    playerList: [],
    pendingItems: new Set(),
    serverNow: () => Date.now(),
    sharedArena: () => false,
  },
  shotAt: jest.fn(),
}));

jest.mock('./canvas', () => {
  const React = require('react');
  return {
    __esModule: true,
    default: function MockCanvas({onStatus, myref}) {
      React.useEffect(() => {
        onStatus({name: 'Sabre', hp: 80, hpmax: 125, xp: 60, lv: 2}, true);
      }, [onStatus]);
      return <button onClick={() => myref.current.appearThis({lv: 3, xp: 210})}>Simulate death</button>;
    },
    makePlayer: jest.fn(() => Promise.resolve()),
    activateSkill: jest.fn(),
    setJoystickMove: jest.fn(),
    switchMode: jest.fn(() => Promise.resolve()),
    death: jest.fn(),
  };
});

afterEach(() => {
  jest.clearAllMocks();
  window.localStorage.clear();
});

test('computeJoystickVector applies deadzone, clamps knob radius, and reaches full power near rim', () => {
  expect(computeJoystickVector(3, 4)).toEqual({x: 0, y: 0, knobX: 3, knobY: 4});
  const mid = computeJoystickVector(22, 0, 44, 0.14);
  expect(mid.x).toBeGreaterThan(0.4);
  expect(mid.x).toBeLessThan(0.6);
  expect(mid.y).toBe(0);
  expect(mid.knobX).toBe(22);

  const far = computeJoystickVector(80, 60, 44, 0.14);
  expect(far.x).toBeCloseTo(0.8, 5);
  expect(far.y).toBeCloseTo(0.6, 5);
  expect(Math.hypot(far.knobX, far.knobY)).toBeCloseTo(44, 5);
});

test('TouchJoystick tracks a single active pointer, ignores secondary touches, and resets on release or disable', () => {
  const onMove = jest.fn();
  const view = render(<TouchJoystick disabled={false} onMove={onMove} />);
  const zone = screen.getByRole('application', {name: '이동 조이스틱'});

  fireEvent.pointerDown(zone, {pointerId: 1, pointerType: 'touch', clientX: 100, clientY: 200});
  fireEvent.pointerMove(window, {pointerId: 1, pointerType: 'touch', clientX: 144, clientY: 200});
  expect(onMove).toHaveBeenLastCalledWith(1, 0);

  // Second touch inside the zone must not hijack the active joystick pointer.
  fireEvent.pointerDown(zone, {pointerId: 2, pointerType: 'touch', clientX: 50, clientY: 50});
  fireEvent.pointerMove(window, {pointerId: 2, pointerType: 'touch', clientX: 50, clientY: 10});
  expect(onMove).toHaveBeenLastCalledWith(1, 0);

  fireEvent.pointerUp(window, {pointerId: 1, pointerType: 'touch'});
  expect(onMove).toHaveBeenLastCalledWith(0, 0);

  fireEvent.pointerDown(zone, {pointerId: 3, pointerType: 'touch', clientX: 100, clientY: 200});
  fireEvent.pointerMove(window, {pointerId: 3, pointerType: 'touch', clientX: 100, clientY: 156});
  expect(onMove).toHaveBeenLastCalledWith(0, -1);

  view.rerender(<TouchJoystick disabled={true} onMove={onMove} />);
  expect(onMove).toHaveBeenLastCalledWith(0, 0);
});

test('TouchControls right-hand pad casts immediately on pointerDown without double-firing click and respects cooldowns', () => {
  const p = new Player('test');
  p.skills = createSkills();
  p.augments = ['twin'];
  p.skills.charges = 3;
  const cast = jest.fn();
  const move = jest.fn();

  const view = render(
    <TouchControls skills={skillSnapshot(p, 0)} onActivate={cast} onMove={move} paused={false} movePaused={false} />
  );
  const q = screen.getByRole('button', {name: 'Q 역회전 베기'});
  const d = screen.getByRole('button', {name: 'D 점멸'});
  const r = screen.getByRole('button', {name: 'R 찌르기'});

  expect(r).toHaveTextContent('3/3');
  fireEvent.pointerDown(q, {pointerId: 4, pointerType: 'touch'});
  fireEvent.click(q);
  expect(cast).toHaveBeenCalledTimes(1);
  expect(cast).toHaveBeenCalledWith('KeyQ');

  fireEvent.pointerDown(d, {pointerId: 5, pointerType: 'touch'});
  expect(cast).toHaveBeenCalledWith('KeyD');

  activate(p, 'KeyQ', 100);
  view.rerender(
    <TouchControls skills={skillSnapshot(p, 500)} onActivate={cast} onMove={move} paused={false} movePaused={false} />
  );
  expect(screen.getByRole('button', {name: 'Q 역회전 베기'})).toHaveAttribute('data-state', 'cooldown');
  expect(screen.getByRole('button', {name: 'Q 역회전 베기'})).toBeDisabled();
});

test('frameUpdate accepts diagonal analog joystick input and keeps facing normalized', () => {
  const me = new Player('hero');
  me.skills = createSkills();
  me.dead = () => false;
  me.augmentMenuOpen = false;
  frameUpdate(me, {}, null, 1000, 1 / 30, {x: 0.6, y: 0.8});
  expect(me.skills.facing.x).toBeCloseTo(0.6, 5);
  expect(me.skills.facing.y).toBeCloseTo(0.8, 5);
  expect(me.pos.x).toBeGreaterThan(0);
  expect(me.pos.y).toBeGreaterThan(0);
});

test('arenaZoom keeps desktop at 1 and zooms out on phone viewports', () => {
  expect(arenaZoom({width: 1280, height: 720})).toBe(1);
  expect(arenaZoom({width: 844, height: 390})).toBeCloseTo(0.65, 2);
  expect(arenaZoom({width: 390, height: 844})).toBe(0.55);
});

test('App switches to left-joystick and right-skill touch controls when toggled or touched', async () => {
  render(<App />);
  fireEvent.click(screen.getByRole('button', {name: '모바일 패드'}));
  expect(screen.getByText(/왼손 조이스틱 이동/)).toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', {name: /enter the arena/i}));
  await waitFor(() => expect(screen.getByRole('application', {name: '이동 조이스틱'})).toBeInTheDocument());

  fireEvent.pointerDown(screen.getByRole('button', {name: 'Q 역회전 베기'}), {pointerId: 7, pointerType: 'touch'});
  expect(activateSkill).toHaveBeenCalledWith('KeyQ');
});
