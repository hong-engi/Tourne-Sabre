import draw, {resetEffects} from './mapdraw';
import {Player} from './object';
const skillZoneFx=require('./skillZoneFx');

jest.mock('./map', () => ({map: {
  playerMotion: {sample: () => []}, enemyMotion: {sample: () => []},
  itemList: [], orbs: [], hazards: [], skillZones: [],
  serverNow: () => 1000,
}}));

// Track canvas state through real renderer calls, including save/restore.
function recordingContext() {
  let state = {globalAlpha: 1, filter: 'none', shadowBlur: 0};
  const stack = [], hues = new Set(), fills = [], images = [];
  const methods = {
    save: () => stack.push({...state}),
    restore: () => {state = stack.pop();},
    getTransform: () => ({a: 1, b: 0}),
    measureText: () => ({width: 40}),
    createRadialGradient: () => ({addColorStop() {}}),
    fill: () => fills.push({color: state.fillStyle, blur: state.shadowBlur}),
    drawImage: () => images.push({...state}),
  };
  const ctx = new Proxy({}, {
    get: (_, key) => key in methods ? methods[key] : key in state ? state[key] : () => {},
    set: (_, key, value) => {
      state[key] = value;
      if (key === 'filter' && value.startsWith('hue-rotate(')) hues.add(value);
      return true;
    },
  });
  return {ctx, hues, fills, images};
}

beforeEach(resetEffects);
afterEach(() => jest.restoreAllMocks());

test('ignite glows only on current blades while trails and flames stay unblurred', () => {
  jest.spyOn(HTMLImageElement.prototype, 'complete', 'get').mockReturnValue(true);
  jest.spyOn(HTMLImageElement.prototype, 'naturalWidth', 'get').mockReturnValue(64);
  jest.spyOn(HTMLImageElement.prototype, 'naturalHeight', 'get').mockReturnValue(128);
  jest.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() => ({drawImage() {}}));
  const p = new Player('Mobile');
  p.combatState = {ignite: true, fast: true};
  p.blades = [{blade: 'twin', sw_angle: Math.PI, sw_r: 65, sw_w: 40, sw_h: 100}];
  const flamesSpy=jest.spyOn(skillZoneFx,'flames').mockImplementation((ctx,w,h,time,reduced,paintFx)=>{
    expect(ctx.shadowBlur).toBe(0);
    expect(paintFx(ctx,'localFlame',0,0,h,time,{reduced})).toBe(true);
  });
  const recording = recordingContext();
  for (let frame = 0; frame < 20; frame++) {
    p.sw_angle += .2;
    draw(recording.ctx, p, {width: 390, height: 844, dpr: 1.5}, frame * 16.67, false);
  }
  const glowing = recording.images.filter(image => image.shadowColor === '#ff7a2a' && image.shadowBlur > 0);
  expect(glowing.length).toBeGreaterThan(0);
  expect(glowing.every(image => image.globalAlpha === 1)).toBe(true);
  expect(recording.images.some(image => image.globalAlpha < 1 && image.shadowBlur === 0)).toBe(true);
  expect(flamesSpy).toHaveBeenCalled();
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
