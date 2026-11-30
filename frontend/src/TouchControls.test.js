import {render, screen, fireEvent, waitFor, within} from '@testing-library/react';
import TouchControls, {TouchJoystick, computeJoystickVector, sortByAutoCast} from './TouchControls';
import {Player} from './object';
import {createSkills, activate, skillSnapshot, nextAutoCastCodes} from './skills';
import {setWorld} from './skillCasts';
import frameUpdate from './frameUpdater';
import {arenaZoom} from './mapdraw';
import App from './App';
import {activateSkill, setAutoCast} from './canvas';
import {loadAutoCast} from './Loadout';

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
    setAutoCast: jest.fn(),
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

test('TouchControls places DF on top row, QWER without alphabets on bottom row, and sorts manual buttons to the right', () => {
  const p = new Player('test');
  p.skills = createSkills();
  p.augments = ['twin'];
  p.skills.charges = 3;
  const cast = jest.fn();
  const move = jest.fn();
  const autoCast = {KeyQ: false, KeyW: true, KeyE: false, KeyR: true, KeyD: false, KeyF: true};

  const view = render(
    <TouchControls skills={skillSnapshot(p, 0)} autoCast={autoCast} onActivate={cast} onMove={move} paused={false} movePaused={false} />
  );
  const pad = screen.getByRole('region', {name: '전투 스킬'});
  expect(pad.querySelectorAll('kbd')).toHaveLength(0);

  const spellRow = pad.querySelector('.touch-spell-row');
  const mainRow = pad.querySelector('.touch-main-row');
  const rows = [...pad.querySelectorAll('.touch-skill-row')];
  expect(rows[0]).toBe(spellRow);
  expect(rows[1]).toBe(mainRow);

  const spellNames = within(spellRow).getAllByRole('button').map(b => b.getAttribute('aria-label'));
  expect(spellNames).toEqual(['회복 (자동 시전)', '점멸']);

  const mainNames = within(mainRow).getAllByRole('button').map(b => b.getAttribute('aria-label'));
  expect(mainNames).toEqual(['거대 검 (자동 시전)', '찌르기 (자동 시전)', '역회전 베기', '회전 가속']);

  const q = within(mainRow).getByRole('button', {name: '역회전 베기'});
  const d = within(spellRow).getByRole('button', {name: '점멸'});
  const r = within(mainRow).getByRole('button', {name: '찌르기 (자동 시전)'});

  const pips = r.querySelector('.charge-pips');
  expect(pips).toHaveAttribute('data-charges', '3');
  expect(pips).toHaveAttribute('data-max', '3');
  fireEvent.pointerDown(q, {pointerId: 4, pointerType: 'touch'});
  fireEvent.click(q);
  expect(cast).toHaveBeenCalledTimes(1);
  expect(cast).toHaveBeenCalledWith('KeyQ');

  fireEvent.pointerDown(d, {pointerId: 5, pointerType: 'touch'});
  expect(cast).toHaveBeenCalledWith('KeyD');

  activate(p, 'KeyQ', 100);
  view.rerender(
    <TouchControls skills={skillSnapshot(p, 500)} autoCast={autoCast} onActivate={cast} onMove={move} paused={false} movePaused={false} />
  );
  expect(screen.getByRole('button', {name: '역회전 베기'})).toHaveAttribute('data-state', 'cooldown');
  expect(screen.getByRole('button', {name: '역회전 베기'})).toBeDisabled();
});

test('touch skill and spell controls expose their full descriptions and cooldowns on focus',()=>{
  const p=new Player('hero');p.skills=createSkills();
  render(<TouchControls skills={skillSnapshot(p,0)} onActivate={jest.fn()} onMove={jest.fn()}/>);
  const spell=screen.getByRole('button',{name:'점멸'});
  spell.focus();
  expect(spell).toHaveFocus();
  expect(document.getElementById('touch-skill-tooltip-KeyD')).toHaveTextContent('재사용 대기시간 12.0초');
});

test('sortByAutoCast preserves relative order within auto and manual groups', () => {
  const items = [{code: 'KeyQ'}, {code: 'KeyW'}, {code: 'KeyE'}, {code: 'KeyR'}];
  const sorted = sortByAutoCast(items, {KeyQ: false, KeyW: true, KeyE: false, KeyR: true});
  expect(sorted.map(i => i.code)).toEqual(['KeyW', 'KeyR', 'KeyQ', 'KeyE']);
});

test('nextAutoCastCodes fires auto-cast slots when cooldown expires and skips manual, active thrust, or paused states', () => {
  const p = new Player('hero');
  p.skills = createSkills();
  const autoCast = {KeyQ: true, KeyW: false, KeyE: true, KeyR: true, KeyD: true, KeyF: false};

  setWorld([]);
  expect(nextAutoCastCodes(p, autoCast, 1000)).toEqual(['KeyQ', 'KeyE', 'KeyD']);
  setWorld([{x: p.pos.x + 150, y: p.pos.y, r: 20, hp: 10}]);
  expect(nextAutoCastCodes(p, autoCast, 1000)).toEqual(['KeyQ', 'KeyE', 'KeyR', 'KeyD']);

  activate(p, 'KeyQ', 1000);
  activate(p, 'KeyR', 1000);
  // KeyQ is busy for 3300ms (300ms swing + 3000ms cooldown); KeyR (thrust) is active for 350ms.
  expect(nextAutoCastCodes(p, autoCast, 1100)).toEqual(['KeyE', 'KeyD']);
  // After 350ms, thrust animation ended; KeyQ still cooling until 2800.
  p.skills.charges = 1;
  expect(nextAutoCastCodes(p, autoCast, 1400)).toEqual(['KeyE', 'KeyR', 'KeyD']);
  // At 4300ms, KeyQ cooldown finished so KeyQ is ready again.
  expect(nextAutoCastCodes(p, autoCast, 4300)).toEqual(['KeyQ', 'KeyE', 'KeyR', 'KeyD']);

  p.augmentPaused = true;
  expect(nextAutoCastCodes(p, autoCast, 1900)).toEqual([]);
  setWorld([]);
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

test('App lets user toggle per-slot auto-cast on the start page, persists it, and aligns mobile pad accordingly', async () => {
  render(<App />);
  const qAuto = screen.getByRole('button', {name: 'Q 역회전 베기 자동 시전'});
  const dAuto = screen.getByRole('button', {name: 'D 점멸 자동 시전'});
  expect(qAuto).toHaveAttribute('aria-pressed', 'false');
  fireEvent.click(qAuto);
  fireEvent.click(dAuto);
  expect(qAuto).toHaveAttribute('aria-pressed', 'true');
  expect(loadAutoCast()).toEqual({KeyQ: true, KeyW: false, KeyE: false, KeyR: false, KeyD: true, KeyF: false});
  expect(setAutoCast).toHaveBeenLastCalledWith({KeyQ: true, KeyW: false, KeyE: false, KeyR: false, KeyD: true, KeyF: false});

  expect(screen.queryByText(/방향키로 이동/)).not.toBeInTheDocument();
  // Settings picks the control scheme and remembers it.
  fireEvent.click(screen.getByRole('button', {name: '설정'}));
  expect(screen.getByRole('radio', {name: '키보드'})).toHaveAttribute('aria-checked', 'true');
  fireEvent.click(screen.getByRole('radio', {name: '터치'}));
  expect(screen.getByRole('radio', {name: '터치'})).toHaveAttribute('aria-checked', 'true');
  expect(window.localStorage.getItem('tourne-sabre-control-mode')).toBe('touch');

  fireEvent.click(screen.getByRole('button', {name: /enter the arena/i}));
  await waitFor(() => expect(screen.getByRole('application', {name: '이동 조이스틱'})).toBeInTheDocument());
  expect(screen.getByText('왼쪽 조이스틱을 끌어서 이동')).toBeInTheDocument();

  const mainRow = screen.getByRole('region', {name: '전투 스킬'}).querySelector('.touch-main-row');
  expect(within(mainRow).getAllByRole('button').map(b => b.getAttribute('aria-label'))).toEqual([
    '역회전 베기 (자동 시전)',
    '거대 검',
    '회전 가속',
    '찌르기',
  ]);

  fireEvent.pointerDown(screen.getByRole('button', {name: '거대 검'}), {pointerId: 7, pointerType: 'touch'});
  expect(activateSkill).toHaveBeenCalledWith('KeyW');
});
