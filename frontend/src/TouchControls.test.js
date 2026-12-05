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

test('touch skill and spell controls expose their full descriptions and cooldowns on focus',()=>{
  const p=new Player('hero');p.skills=createSkills();
  render(<TouchControls skills={skillSnapshot(p,0)} onActivate={jest.fn()} onMove={jest.fn()}/>);
  const spell=screen.getByRole('button',{name:'돌격'});
  spell.focus();
  expect(spell).toHaveFocus();
  expect(document.getElementById('touch-skill-tooltip-KeyD')).toHaveTextContent('재사용 대기시간 12.0초');
});

test('sortByAutoCast preserves relative order within auto and manual groups', () => {
  const items = [{code: 'KeyQ'}, {code: 'KeyW'}, {code: 'KeyE'}, {code: 'KeyR'}];
  const sorted = sortByAutoCast(items, {KeyQ: false, KeyW: true, KeyE: false, KeyR: true});
  expect(sorted.map(i => i.code)).toEqual(['KeyW', 'KeyR', 'KeyQ', 'KeyE']);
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

test('practice target takes one hit per marker and the fifth hit returns to the first marker', () => {
  const me = new Player('hero');
  me.skills = createSkills();
  me.tutorial = true;
  me.tutorialPhase = 'target';
  let now = 1000;
  const step = () => frameUpdate(me, {}, null, now += 34, 1 / 30);
  step();
  const target = me.tutorialTarget;
  const first = {...me.tutorialMarker};
  const hitFrom = ({x, y}) => {
    Object.assign(me.pos, {x, y});
    me.blades = [];
    me.sw_angle = Math.atan2(x - target.x, y - target.y);
    step();
  };

  hitFrom({x: target.x, y: target.y - (first.y - target.y)});
  expect(target.hp).toBe(5);
  hitFrom({x: first.x, y: first.y + (target.y - first.y) * 0.4});
  expect(target.hp).toBe(4);
  expect(me.tutorialConfirm.nextPhase).toBe('targetPractice');
  me.tutorialPhase = me.tutorialConfirm.nextPhase;
  me.tutorialConfirm = null;
  hitFrom(first);
  expect(target.hp).toBe(4);

  const visited = [first];
  for (const hp of [3, 2, 1]) {
    const marker = me.tutorialMarker;
    expect(visited).not.toContainEqual(marker);
    visited.push(marker);
    hitFrom(marker);
    expect(target.hp).toBe(hp);
  }
  expect(me.tutorialMarker).toEqual(first);
  hitFrom(first);
  expect(target.hp).toBe(0);
  expect(me.tutorialMarker).toBeNull();
  expect(me.tutorialConfirm.nextPhase).toBe('basic');
});

test('arenaZoom keeps desktop at 1 and zooms out on phone viewports', () => {
  expect(arenaZoom({width: 1280, height: 720})).toBe(1);
  expect(arenaZoom({width: 844, height: 390})).toBeCloseTo(0.65, 2);
  expect(arenaZoom({width: 390, height: 844})).toBe(0.55);
});

test('TouchControls marks auto-cast spells on their buttons and keeps skills passive', () => {
  const p = new Player('test');
  p.skills = createSkills();
  const cast = jest.fn();
  render(<TouchControls skills={skillSnapshot(p, 0)} autoCast={{KeyD: true, KeyF: false}} onActivate={cast} onMove={jest.fn()} paused={false} movePaused={false} />);
  const pad = screen.getByRole('region', {name: '전투 스킬'});
  expect(pad.querySelectorAll('kbd')).toHaveLength(0);
  const mainRow = pad.querySelector('.touch-main-row');
  expect(within(mainRow).queryAllByRole('button')).toHaveLength(0);
  expect(within(mainRow).getAllByRole('img').map(i => i.getAttribute('aria-label'))).toEqual(['역회전 베기 (자동 시전)', '거대 검 (자동 시전)', '회전 가속 (자동 시전)', '찌르기 (자동 시전)']);
  const blink=screen.getByRole('button',{name:'돌격 (자동 시전)'});
  expect(within(blink).getByText('AUTO')).toBeInTheDocument();
  expect(screen.queryByRole('button',{name:'돌격 자동 시전'})).not.toBeInTheDocument();
  fireEvent.click(blink);
  expect(cast).toHaveBeenCalledWith('KeyD');
  fireEvent.click(screen.getByRole('button',{name:'회복'}));
  expect(cast).toHaveBeenCalledWith('KeyF');
});

test('nextAutoCastCodes always casts skills when an enemy is in reach, and spells only when toggled on', () => {
  const p = new Player('hero');
  p.skills = createSkills();
  setWorld([]);
  expect(nextAutoCastCodes(p, {}, 1000)).toEqual([]);
  setWorld([{x: p.pos.x + 100, y: p.pos.y, r: 20, hp: 10}]);
  const codes = nextAutoCastCodes(p, {}, 1000);
  expect(codes).toContain('skill:thrust');
  expect(codes).not.toContain('KeyD');
  expect(nextAutoCastCodes(p, {KeyD: true}, 1000)).toContain('KeyD');
  activate(p, 'skill:thrust', 1000);
  expect(nextAutoCastCodes(p, {}, 1100)).not.toContain('skill:thrust');
  p.augmentPaused = true;
  expect(nextAutoCastCodes(p, {KeyD: true}, 1900)).toEqual([]);
  setWorld([]);
});

test('the tutorial waits through the thrust return before showing its confirmation', () => {
  const me = new Player('hero');
  me.skills = createSkills();
  me.augments = ['learn_thrust'];
  me.tutorial = true;
  me.tutorialPhase = 'thrust';
  const started = 1000;
  expect(activate(me, 'skill:thrust', started)).toBe('thrust');
  me.tutorialCast = {step: 1, at: started};
  const ended = me.skills.until.thrust;
  frameUpdate(me, {}, null, started, 1 / 30);
  expect(me.blades[0].thrustPhase).toBe('out');
  expect(me.tutorialConfirm).toBeFalsy();
  frameUpdate(me, {}, null, ended - 1, 1 / 30);
  expect(me.blades[0].thrustPhase).toBe('return');
  expect(me.tutorialConfirm).toBeFalsy();
  frameUpdate(me, {}, null, ended, 1 / 30);
  expect(me.tutorialConfirm).toEqual({text: '찌르기가 발동했어요!', nextPhase: 'kill'});
});
