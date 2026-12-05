const { test, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const playerdb = require('../db/playerdb');
const progression = require('./progression');
const runtime = require('./runtime');
const rules = require('../../../frontend/src/gameRules');

const join = (id, mode, easy, extra = {}) => ({ id, name: id, mode, easy, pos: { x: 0, y: 0 }, speed: { x: 0, y: 0 }, hp: 100, hpmax: 100, xp: 0, lv: 1, ...extra });

beforeEach(() => {
  playerdb.clear();
  progression.clearTimers();
  runtime.reset();
});

test('쫄보 모드 cannot inflate HP beyond the server max', () => {
  const p = playerdb.addSync(join('e', 'pve', true, { hp: 9999, hpmax: 9999 }));
  assert.equal(p.hpmax, Math.round(rules.stats(1, []).hpmax * rules.EASY_MODE.hp));
  assert.ok(p.hp <= p.hpmax);
});
