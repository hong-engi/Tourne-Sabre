const test = require('node:test');
const assert = require('node:assert/strict');
const rules = require('../../../frontend/src/gameRules');
const { swordSized } = require('./skillCasting');
const { wallBlockRefund } = require('./skillZones');
const V = rules.AUGMENT_VALS;

test('iaido, cross scar and sword wall grow with sword length but keep their width', () => {
  const mod = rules.modifiers(['colossus']);
  assert.ok(mod.length > 1);
  for (const [id, pick] of [['iaido', f => f.look === 'iaido'], ['crossScar', f => f.t === 'hit'], ['swordWall', f => f.t === 'wall']]) {
    const base = rules.specFor(id, []), sized = swordSized(id, base, mod);
    base.fx.forEach((f, i) => {
      if (!pick(f)) return;
      assert.equal(sized.fx[i].len, Math.round(f.len * mod.length), id);
      assert.equal(sized.fx[i].w, f.w, id);
    });
  }
  const plain = rules.specFor('iaido', []);
  assert.equal(swordSized('iaido', plain, rules.modifiers([])), plain);
});

test('버티는 성벽 lengthens the wall by its extra time', () => {
  const base = rules.specFor('swordWall', []), held = rules.specFor('swordWall', ['wallHold']);
  assert.equal(held.duration, base.duration + V.wallHold.extraMs);
  assert.equal(held.fx.find(f => f.t === 'wall').ms, base.fx.find(f => f.t === 'wall').ms + V.wallHold.extraMs);
});

test('검벽 흡수 refunds per blocked shot up to its cap for one wall', () => {
  const sk = { refunds: [] }, mod = rules.modifiers(['wallAbsorb']), wall = { group: 'g1' };
  for (let i = 0; i < 100; i++) wallBlockRefund(wall, sk, mod, true);
  const total = sk.refunds.filter(r => r.id === 'swordWall').reduce((s, r) => s + r.ms, 0);
  assert.equal(total, V.wallAbsorb.maxRefundMs);
  wallBlockRefund(wall, sk, mod, false);
  assert.equal(sk.refunds.length * V.wallAbsorb.refundMs, V.wallAbsorb.maxRefundMs);
});

test('방벽의 숨결 refunds a share of the remaining cooldown per block, up to its cap', () => {
  const sk = { refunds: [] }, mod = rules.modifiers(['wallShelter']), wall = { group: 'g1' };
  for (let i = 0; i < 100; i++) wallBlockRefund(wall, sk, mod, false);
  const pct = sk.refunds.reduce((s, r) => s + r.pct, 0);
  assert.ok(pct <= V.wallShelter.maxRefund + V.wallShelter.perBlockRefund - 1e-9);
  assert.ok(pct >= V.wallShelter.maxRefund - 1e-9);
});

test('십자참 보조 십자 grows with sword length but keeps its width', () => {
  const { EnemyArena } = require('./enemies');
  const { MINI_CROSS_LEN } = require('./skillCasting');
  const lens = augments => {
    const a = new EnemyArena(() => 0.5);
    a.playerInfo.set('p1', { _id: 'p1', lv: 5, augments });
    a.spawnMiniCross('p1', 0, 0, 10, 1, 1000, 't');
    return a.zones.map(z => [z.len, z.w]);
  };
  const k = rules.modifiers(['colossus']).length, plain = lens([]), long = lens(['colossus']);
  plain.forEach(([len]) => assert.equal(len, MINI_CROSS_LEN));
  long.forEach(([len, w], i) => { assert.equal(len, Math.round(MINI_CROSS_LEN * k)); assert.equal(w, plain[i][1]); });
});
