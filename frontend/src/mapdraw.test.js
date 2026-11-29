import draw, {resetEffects} from './mapdraw';
import {Player} from './object';

jest.mock('./map', () => ({map: {
  playerMotion: {sample: () => []}, enemyMotion: {sample: () => []},
  itemList: [], orbs: [], hazards: [], skillZones: [],
  serverNow: () => 1000,
}}));

// Track canvas state through real renderer calls, including save/restore.
function recordingContext() {
  let state = {globalAlpha: 1, filter: 'none', shadowBlur: 0};
  const stack = [], blurred = [], hues = new Set(), fills = [];
  const methods = {
    save: () => stack.push({...state}),
    restore: () => {state = stack.pop();},
    getTransform: () => ({a: 1, b: 0}),
    measureText: () => ({width: 40}),
    createRadialGradient: () => ({addColorStop() {}}),
    fill: () => fills.push(state.fillStyle),
  };
  const ctx = new Proxy({}, {
    get: (_, key) => key in methods ? methods[key] : key in state ? state[key] : () => {},
    set: (_, key, value) => {
      state[key] = value;
      if (key === 'shadowBlur' && value > 0 && state.shadowColor === '#ff7a2a') blurred.push(value);
      if (key === 'filter' && value.startsWith('hue-rotate(')) hues.add(value);
      return true;
    },
  });
  return {ctx, blurred, hues, fills};
}

beforeEach(resetEffects);

test('ignite keeps flames on the main and extra blade without blurring their trails', () => {
  const p = new Player('Mobile');
  p.combatState = {ignite: true, fast: true};
  p.blades = [{blade: 'twin', sw_angle: Math.PI, sw_r: 65, sw_w: 40, sw_h: 100}];
  const recording = recordingContext();
  for (let frame = 0; frame < 20; frame++) {
    p.sw_angle += .2;
    draw(recording.ctx, p, {width: 390, height: 844, dpr: 1.5}, frame * 16.67, false);
  }
  expect(recording.blurred).toEqual([]);
  expect(recording.fills.filter(fill => fill === 'rgba(255,104,42,.55)')).toHaveLength(20 * 2 * 5);
});

test('rainbow blades reuse a bounded set of sprite tints across an entire hue cycle', () => {
  const p = new Player('Rainbow');
  p.combatState = {rainbow: true};
  const recording = recordingContext();
  for (let frame = 0; frame < 240; frame++) {
    draw(recording.ctx, p, {width: 390, height: 844, dpr: 1.5}, frame * 16.67, false);
  }
  expect(recording.hues.size).toBe(24);
});
