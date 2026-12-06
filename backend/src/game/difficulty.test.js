const { test, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const playerdb = require('../db/playerdb');
const progression = require('./progression');
const runtime = require('./runtime');
const rules = require('../../../frontend/src/gameRules');

const join = (id, extra = {}) => ({ id, name: id, pos: { x: 0, y: 0 }, speed: { x: 0, y: 0 }, hp: 100, hpmax: 100, xp: 0, lv: 1, ...extra });

beforeEach(() => {
  playerdb.clear();
  progression.clearTimers();
  runtime.reset();
});

test('Normal PvE cannot inflate HP beyond the server max', () => {
  const p = playerdb.addSync(join('p', { hp: 9999, hpmax: 9999 }));
  assert.equal(p.hpmax, rules.stats(1, []).hpmax);
  assert.ok(p.hp <= p.hpmax);
});
