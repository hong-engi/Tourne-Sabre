const { test, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const playerdb = require('../db/playerdb');
const progression = require('./progression');
const runtime = require('./runtime');
const { EnemyArena } = require('./enemies');
const rules = require('../../../frontend/src/gameRules');
const EASY_HP = Math.round(rules.stats(1, []).hpmax * rules.EASY_MODE.hp);

const join = (id, mode, easy, extra = {}) => ({ id, name: id, mode, easy, pos: { x: 0, y: 0 }, speed: { x: 0, y: 0 }, hp: 100, hpmax: 100, xp: 0, lv: 1, ...extra });
const sync = (id, xp = 0) => ({ id, pos: { x: 0, y: 0 }, speed: { x: 0, y: 0 }, xp });

beforeEach(() => {
  playerdb.clear();
  progression.clearTimers();
  runtime.reset();
});

test('쫄보 모드 gives 1.5x max HP in PvE, set by the server', () => {
  const p = playerdb.addSync(join('e', 'pve', true));
  assert.equal(p.hpmax, EASY_HP);
  assert.equal(progression.playerRecord(p).easy, true);
  const leveled = progression.syncSync(sync('e', rules.xpForLevel(5)));
  assert.equal(leveled.hpmax, rules.stats(5, [], true).hpmax);
  assert.equal(leveled.hpmax, Math.round(rules.stats(5, []).hpmax * rules.EASY_MODE.hp));
});

test('쫄보 모드 cannot inflate HP beyond its own max', () => {
  const p = playerdb.addSync(join('e', 'pve', true, { hp: 9999, hpmax: 9999 }));
  assert.equal(p.hpmax, EASY_HP);
  assert.equal(p.hp, EASY_HP);
});

test('쫄보 모드 arenas spawn enemies with half HP', () => {
  const normal = new EnemyArena(() => 0.5, { mode: 'pve' });
  const easy = new EnemyArena(() => 0.5, { mode: 'pve', easy: true });
  const player = { _id: 'p', x: 0, y: 0, hp: 100 };
  const a = normal.spawn(player, 'charger', 0);
  const b = easy.spawn(player, 'charger', 0);
  assert.equal(b.hpmax, Math.round(a.hpmax * rules.EASY_MODE.enemyHp));
  const pvp = new EnemyArena(() => 0.5, { mode: 'pvp', easy: true });
  assert.equal(pvp.spawn(player, 'charger', 0).hpmax, a.hpmax);
});

test('an easy PvE player gets an easy arena', () => {
  playerdb.addSync(join('e', 'pve', true));
  assert.equal(runtime.arenaFor('e').enemyHpScale, rules.EASY_MODE.enemyHp);
  playerdb.addSync(join('n', 'pve', false));
  assert.equal(runtime.arenaFor('n').enemyHpScale, 1);
});
