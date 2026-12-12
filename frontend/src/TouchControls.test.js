import {render, screen, fireEvent, waitFor, within} from '@testing-library/react';
import TouchControls, {TouchJoystick, computeJoystickVector, sortByAutoCast} from './TouchControls';
import {Player} from './object';
import {createSkills, activate, skillSnapshot, nextAutoCastCodes, AUTO_SYNC_WAIT_MS} from './skills';
import {setWorld} from './skillCasts';
import frameUpdate from './frameUpdater';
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

test('computeJoystickVector keeps the knob within its radius and returns finite power',()=>{
  const radius=44;
  [[3,4],[22,0],[80,60],[-500,300],[0,0]].forEach(([dx,dy])=>{
    const v=computeJoystickVector(dx,dy,radius,0.14);
    [v.x,v.y,v.knobX,v.knobY].forEach(n=>expect(Number.isFinite(n)).toBe(true));
    expect(Math.hypot(v.knobX,v.knobY)).toBeLessThanOrEqual(radius+1e-9);
    expect(Math.hypot(v.x,v.y)).toBeLessThanOrEqual(1+1e-9);
  });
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

test('touch skill and spell controls link their descriptions on focus',()=>{
  const p=new Player('hero');p.skills=createSkills();
  render(<TouchControls skills={skillSnapshot(p,0)} onActivate={jest.fn()} onMove={jest.fn()}/>);
  const spell=screen.getAllByRole('button')[0];
  spell.focus();
  expect(spell).toHaveFocus();
  const ids=spell.getAttribute('aria-describedby').split(' ');
  expect(ids.some(id=>document.getElementById(id)?.getAttribute('role')==='tooltip')).toBe(true);
});

test('frameUpdate accepts diagonal analog joystick input and keeps facing a unit vector', () => {
  const me = new Player('hero');
  me.skills = createSkills();
  me.dead = () => false;
  me.augmentMenuOpen = false;
  frameUpdate(me, {}, null, 1000, 1 / 30, {x: 0.6, y: 0.8});
  expect(Math.hypot(me.skills.facing.x, me.skills.facing.y)).toBeCloseTo(1, 5);
  expect(me.pos.x).toBeGreaterThan(0);
  expect(me.pos.y).toBeGreaterThan(0);
});

test('practice target loses health with each marker hit and the last hit clears the markers', () => {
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
  const hp0 = target.hp;
  expect(hp0).toBeGreaterThan(0);
  hitFrom({x: first.x, y: first.y + (target.y - first.y) * 0.4});
  expect(target.hp).toBeLessThan(hp0);
  expect(me.tutorialConfirm.nextPhase).toBe('targetPractice');
  me.tutorialPhase = me.tutorialConfirm.nextPhase;
  me.tutorialConfirm = null;
  const hpBefore = target.hp;
  hitFrom(first);
  expect(target.hp).toBe(hpBefore);

  const visited = [first];
  while (target.hp > 1) {
    const marker = me.tutorialMarker;
    expect(visited).not.toContainEqual(marker);
    visited.push(marker);
    const before = target.hp;
    hitFrom(marker);
    expect(target.hp).toBeLessThan(before);
  }
  expect(me.tutorialMarker).toEqual(first);
  hitFrom(first);
  expect(target.hp).toBe(0);
  expect(me.tutorialMarker).toBeNull();
  expect(me.tutorialConfirm.nextPhase).toBe('basic');
});

test('touch spell buttons cast their key and skills stay passive', () => {
  const p = new Player('test');
  p.skills = createSkills();
  const cast = jest.fn();
  render(<TouchControls skills={skillSnapshot(p, 0)} autoCast={{KeyD: true, KeyF: false}} onActivate={cast} onMove={jest.fn()} paused={false} movePaused={false} />);
  const pad = screen.getByRole('region', {name: '전투 스킬'});
  const buttons = within(pad).getAllByRole('button');
  expect(buttons).toHaveLength(2);
  buttons.forEach(button => fireEvent.click(button));
  expect(cast.mock.calls.map(c => c[0]).sort()).toEqual(['KeyD', 'KeyF']);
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

test('wind blade practice saves the sword for Reverse until the guided casts are done', () => {
  const p = new Player('hero');
  p.skills = createSkills();
  p.tutorial = true;
  p.tutorialPhase = 'wind';
  p.loadout = ['thrust', 'reverse'];
  p.augments = ['learn_thrust', 'cyclone', 'emberBloom', 'reverseWindBlade'];
  setWorld([{x: p.pos.x + 100, y: p.pos.y, r: 20, hp: 10}]);

  expect(nextAutoCastCodes(p, {}, 1000)).toEqual(['skill:reverse']);
  p.tutorialPhase = 'carousel';
  p.augments.push('merryGoRound');
  p.tutorialCarouselCasts = 1;
  expect(nextAutoCastCodes(p, {}, 1000)).toEqual(['skill:reverse']);
  p.tutorialCarouselCasts = 2;
  expect(nextAutoCastCodes(p, {}, 1000)).toContain('skill:thrust');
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

test('nextAutoCastCodes holds giant for accel when accel is almost ready, and casts at once otherwise', () => {
  const p = new Player('hero');
  p.loadout = ['giant', 'accel'];
  p.skills = createSkills();
  setWorld([{x: p.pos.x + 100, y: p.pos.y, r: 20, hp: 10}]);
  const now = 50000;
  const codeOf = id => skillSnapshot(p, now).find(s => s.id === id).code;
  p.skills.cooldowns.accel = now + AUTO_SYNC_WAIT_MS / 2;
  expect(nextAutoCastCodes(p, {}, now)).not.toContain(codeOf('giant'));
  p.skills.cooldowns.accel = now + AUTO_SYNC_WAIT_MS * 2;
  expect(nextAutoCastCodes(p, {}, now)).toContain(codeOf('giant'));
});

test('nextAutoCastCodes syncs twinBlade and giant on cooldown and range', () => {
  const p = new Player('hero');
  p.loadout = ['giant', 'twinBlade'];
  p.skills = createSkills();
  const now = 50000;
  const codeOf = id => skillSnapshot(p, now).find(s => s.id === id).code;
  const blade = (p.r || 0) + (p.sw_r || 0) + (p.sw_h || 0);
  const giantReach = (p.r || 0) + (p.sw_r || 0) + (p.sw_h || 0) * 1.3 + 40;
  // Between giantReach and twinBlade reach (blade + 120): both wait so they trigger together.
  setWorld([{x: p.pos.x + giantReach + 10, y: p.pos.y, r: 0, hp: 10}]);
  expect(nextAutoCastCodes(p, {}, now)).toEqual([]);
  // Once inside both ranges, both cast on the same tick.
  setWorld([{x: p.pos.x + Math.min(giantReach, blade + 120) - 10, y: p.pos.y, r: 0, hp: 10}]);
  expect(nextAutoCastCodes(p, {}, now)).toEqual([codeOf('giant'), codeOf('twinBlade')]);
  // One holds while the other is within AUTO_SYNC_WAIT_MS of coming off cooldown.
  p.skills.cooldowns.giant = now + AUTO_SYNC_WAIT_MS - 500;
  expect(nextAutoCastCodes(p, {}, now)).not.toContain(codeOf('twinBlade'));
  // Casts immediately if the partner is already active to overlap duration.
  delete p.skills.cooldowns.giant;
  p.skills.until.giant = now + 4000;
  expect(nextAutoCastCodes(p, {}, now)).toContain(codeOf('twinBlade'));
  setWorld([]);
});
