import {minimapPoint} from './Minimap';
const {worldLimit} = require('./gameRules');

test('minimap maps the PvE walls and centre onto its pixel grid', () => {
  const W = worldLimit('pve');
  expect(minimapPoint(-W, -W, W, 72)).toEqual({x: 1, y: 1});
  expect(minimapPoint(W, W, W, 72)).toEqual({x: 70, y: 70});
  const c = minimapPoint(0, 0, W, 72);
  expect(c.x).toBeGreaterThanOrEqual(35); expect(c.x).toBeLessThanOrEqual(36);
  // Anything beyond the wall stays on the frame's inner edge.
  expect(minimapPoint(5000, -5000, W, 72)).toEqual({x: 70, y: 1});
});
