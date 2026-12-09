const test = require('node:test');
const assert = require('node:assert/strict');
const { EnemyArena } = require('./enemies');
const { playLog } = require('./playLog');
const rules = require('../../../frontend/src/gameRules');

function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

function makePlayer(extra = {}) {
  return {
    _id: 'p1',
    name: 'tester',
    x: 0,
    y: 0,
    r: 25,
    hp: 200,
    hpmax: 200,
    lv: 5,
    sw_angle: 0,
    sw_r: 35,
    sw_w: 18,
    sw_h: 90,
    loadout: ['slam', 'thrust', 'accel', 'needleRain'],
    spells: ['blink', 'heal'],
    augments: [],
    noCooldown: false,
    ...extra,
  };
}

test('slamShatterWave max refund allows immediate slam cast and burst without silent drop', () => {
  const arena = new EnemyArena(seeded(17));
  const augs = ['slamShatterWave', 'slamFreeze'];
  const player = makePlayer({ augments: augs });
  const state = arena.combatState(player._id, player.lv);
  const sk = arena.sk(state);
  const slamCd = rules.SKILLS.find((s) => s.id === 'slam').cooldown;

  const t0 = 10000;
  arena.attack({
    ...player,
    poses: [],
    bursts: [
      { kind: 'cast', id: 'slam', x: 0, y: 0, dx: 0, dy: -1, ox: 0, oy: 0 },
      { kind: 'slam', x: 0, y: 0 },
    ],
  }, t0);

  assert.equal(sk.castAt.slam, t0);
  assert.ok(state.burstAt.slam > t0);

  // Simulate slamShatterWave max refund (3000ms) pushed to sk.refunds
  const maxRefund = rules.AUGMENT_VALS.slamShatterWave.maxRefundMs;
  sk.refunds.push({ id: 'slam', ms: maxRefund });

  // Client is ready at t0 + (slamCd - maxRefund)
  const t1 = t0 + Math.max(200, slamCd - maxRefund);
  const res = arena.attack({
    ...player,
    poses: [],
    bursts: [
      { kind: 'cast', id: 'slam', x: 0, y: 0, dx: 0, dy: -1, ox: 0, oy: 0 },
      { kind: 'slam', x: 0, y: 0 },
    ],
  }, t1);

  assert.equal(sk.castAt.slam, t1, 'second slam cast should be accepted');
  assert.ok(res.hits.some((h) => h.burst === 'slam'), 'second slam burst should not evaporate');
  assert.equal((res.cooldownSync || []).length, 0, 'no rejection sync expected');
});

test('stacked accelZone (1.75x) + warLord (2x) + accelLink allows accelerated slam and thrust recasts', () => {
  const arena = new EnemyArena(seeded(23));
  const augs = ['accelZone', 'warLord', 'accelLink', 'slamFreeze'];
  const player = makePlayer({ augments: augs });
  const state = arena.combatState(player._id, player.lv);
  const sk = arena.sk(state);

  const t0 = 20000;
  // Activate warLord + accelZone + accel
  sk.cdRushUntil = t0 + 5000;
  arena.attack({
    ...player,
    poses: [],
    bursts: [
      { kind: 'cast', id: 'accel', x: 0, y: 0, dx: 0, dy: -1, ox: 0, oy: 0 },
      { kind: 'cast', id: 'slam', x: 0, y: 0, dx: 0, dy: -1, ox: 0, oy: 0 },
      { kind: 'slam', x: 0, y: 0 },
      { kind: 'cast', id: 'thrust', x: 0, y: 0, dx: 0, dy: -1, ox: 0, oy: 0 },
    ],
  }, t0);

  // With 1.75x * 2x * accelLink (>3.5x), client finishes a ~4000-5000ms cd in ~1100ms
  const t1 = t0 + 1100;
  const res = arena.attack({
    ...player,
    poses: [],
    bursts: [
      { kind: 'cast', id: 'slam', x: 0, y: 0, dx: 0, dy: -1, ox: 0, oy: 0 },
      { kind: 'slam', x: 0, y: 0 },
      { kind: 'cast', id: 'thrust', x: 0, y: 0, dx: 0, dy: -1, ox: 0, oy: 0 },
    ],
  }, t1);

  assert.equal(sk.castAt.slam, t1, 'accelerated slam cast accepted');
  assert.equal(sk.castAt.thrust, t1, 'accelerated thrust cast accepted');
  assert.ok(res.hits.some((h) => h.burst === 'slam'), 'accelerated slam burst accepted');
  assert.equal((res.cooldownSync || []).length, 0);
});

test('goldenGem full reset immediately restores D/F spell, slam, and charged skill (needleRain)', () => {
  const arena = new EnemyArena(seeded(31));
  const augs = ['slamFreeze', 'wallNet'];
  const player = makePlayer({ augments: augs, loadout: ['slam', 'swordWall', 'accel', 'needleRain'] });
  const state = arena.combatState(player._id, player.lv);
  const sk = arena.sk(state);

  const t0 = 30000;
  // Cast blink (D/F spell), slam, and drain needleRain charges
  arena.attack({
    ...player,
    poses: [],
    bursts: [
      { kind: 'cast', id: 'blink', x: 0, y: 0, dx: 0, dy: -1, ox: 0, oy: 0 },
      { kind: 'cast', id: 'slam', x: 0, y: 0, dx: 0, dy: -1, ox: 0, oy: 0 },
      { kind: 'slam', x: 0, y: 0 },
      { kind: 'cast', id: 'swordWall', x: 0, y: 0, dx: 0, dy: -1, ox: 0, oy: 0 },
    ],
  }, t0);

  // Trigger goldenGem reset
  arena.lastTime = t0 + 100;
  arena.goldenGem(player);

  const t1 = t0 + 150;
  const res = arena.attack({
    ...player,
    poses: [],
    bursts: [
      { kind: 'cast', id: 'blink', x: 0, y: 0, dx: 0, dy: -1, ox: 0, oy: 0 },
      { kind: 'cast', id: 'slam', x: 0, y: 0, dx: 0, dy: -1, ox: 0, oy: 0 },
      { kind: 'slam', x: 0, y: 0 },
      { kind: 'cast', id: 'swordWall', x: 0, y: 0, dx: 0, dy: -1, ox: 0, oy: 0 },
    ],
  }, t1);

  assert.equal(sk.castAt.blink, t1, 'D/F spell blink accepted after goldenGem');
  assert.equal(sk.charges.swordWall.left, 1, 'charged swordWall refilled to max (2) then spent 1 on recast');
  assert.equal(sk.castAt.slam, t1, 'slam cast accepted after goldenGem');
  assert.ok(res.hits.some((h) => h.burst === 'slam'), 'slam burst accepted after goldenGem');
  assert.equal(sk.castAt.swordWall, t1, 'charged skill swordWall accepted after goldenGem');
  assert.equal((res.cooldownSync || []).length, 0);
});

test('early cast/burst rejection logs castRejected to playLog and returns cooldownSync instead of silent drop', () => {
  const arena = new EnemyArena(seeded(41));
  const player = makePlayer({ _id: 'p-reject-test', augments: ['slamFreeze', 'accelLink'] });
  const state = arena.combatState(player._id, player.lv);

  const prevEnabled = playLog.enabled;
  playLog.enabled = true;
  const t0 = 40000;
  playLog.start(player, t0);

  try {
    arena.attack({
      ...player,
      poses: [],
      bursts: [
        { kind: 'cast', id: 'slam', x: 0, y: 0, dx: 0, dy: -1, ox: 0, oy: 0 },
        { kind: 'slam', x: 0, y: 0 },
      ],
    }, t0);

    // Send early cast + burst 100ms later
    const t1 = t0 + 100;
    const res = arena.attack({
      ...player,
      poses: [],
      bursts: [
        { kind: 'cast', id: 'slam', x: 0, y: 0, dx: 0, dy: -1, ox: 0, oy: 0 },
        { kind: 'slam', x: 0, y: 0 },
      ],
    }, t1);

    assert.equal(res.hits.some((h) => h.burst === 'slam'), false, 'early slam burst must not land');
    assert.ok(Array.isArray(res.cooldownSync) && res.cooldownSync.length >= 1, 'cooldownSync must be returned');
    const syncEntry = res.cooldownSync.find((s) => s.id === 'slam');
    assert.ok(syncEntry && syncEntry.readyIn > 0, 'cooldownSync readyIn must reflect remaining server time');

    const session = playLog.get(player._id);
    const rejectedEvent = session && session.events.find((ev) => ev.type === 'castRejected' && ev.skill === 'slam');
    assert.ok(rejectedEvent, 'playLog must record castRejected event');
    assert.ok(rejectedEvent.remainingMs > 0);
    assert.ok(Array.isArray(rejectedEvent.augments) && rejectedEvent.augments.includes('accelLink'));
  } finally {
    playLog.sessions.delete(String(player._id));
    playLog.enabled = prevEnabled;
  }
});
