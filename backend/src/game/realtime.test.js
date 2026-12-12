const rules = require('../../../frontend/src/gameRules');
const { test, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const playerdb = require('../db/playerdb');
const itemdb = require('../db/itemdb');
const progression = require('./progression');
const runtime = require('./runtime');
const runResume = require('./runResume');
const GameObject = require('../object');

beforeEach(() => {
  playerdb.clear();
  itemdb.clear();
  itemdb.setOnChange(null);
  progression.clearTimers();
  runtime.reset();
  runtime.setIo(null);
});

test('itemdb emits single-item diffs on update', () => {
  const seeded = itemdb.seed(20, () => GameObject.Item.randomItem());
  const patched = [];
  itemdb.setOnChange(row => patched.push(row));

  const target = seeded[0];
  const updated = itemdb.updateSync({ id: target._id, pos: { x: 123, y: -456 }, color: '#FFAAAA', xp: 9, r: 7 });
  assert.equal(updated._id, target._id);
  assert.equal(itemdb.get(target._id).x, 123);
  assert.equal(itemdb.get(target._id).y, -456);
  assert.equal(patched.length, 1);
  assert.deepEqual(patched[0], updated);
});

test('in-memory progression preserves physics ledger corrections, offers, choices, spells, and damage', () => {
  const p = playerdb.addSync({
    id: 'p1',
    name: 'Tester',
    pos: { x: 10, y: 20 },
    speed: { x: 0, y: 0 },
    hp: 100,
    hpmax: 100,
    xp: 0,
    lv: 1,
    spells: ['blink', 'heal'],
    loadout: ['reverse', 'giant', 'accel', 'thrust'],
  });
  assert.equal(p._id, 'p1');
  assert.deepEqual(p.loadout, []);
  assert.deepEqual(p.spells, []);
  const arena = runtime.arenaFor('p1');
  assert.throws(() => progression.castSpellSync('p1', 'heal', arena, 1000), /사용할 수 없습니다/);

  // Server applies knockback while client has not yet acked seq 1.
  const fix = { dx: 40, dy: -15, dvx: 90 };
  playerdb.applyPhysicsCorrection({ id: 'p1', dx: fix.dx, dy: fix.dy, dvx: fix.dvx, dvy: 0 });
  assert.equal(p.physicsSeq, 1);

  // Client syncs old position with ack.x=0 and enough XP for the first milestone offer.
  const random = Math.random;
  Math.random = () => 0;
  let synced;
  try { synced = progression.syncSync({
    id: 'p1',
    pos: { x: 12, y: 20 },
    speed: { x: 1, y: 0 },
    sw_angle: 0.5,
    sw_r: 65,
    sw_w: 40,
    sw_h: 100,
    sw_speed: 0.1,
    xp: 80,
    vt: 1000,
    physicsAck: { seq: 0, x: 0, y: 0, vx: 0, vy: 0 },
  }); } finally { Math.random = random; }
  assert.equal(synced.x, 12 + fix.dx, 'unacked physics dx preserved');
  assert.equal(synced.y, 20 + fix.dy, 'unacked physics dy preserved');
  assert.ok(synced.vx > 1, 'unacked physics velocity preserved');
  assert.deepEqual(synced.enemyView, { t: 1000, x: 12, y: 20, r: 25 });
  assert.equal(synced.lv, 2);
  assert.equal(synced.hpmax, rules.stats(2, []).hpmax);
  assert.ok(synced.hp > 100 && synced.hp <= synced.hpmax, 'a level up heals without passing the maximum');
  assert.equal(synced.augmentOffer.options.length, rules.OFFER_TOTAL);
  assert.ok(Object.keys(synced.augmentOffer.acquisitions).length <= rules.OFFER_MAX_SKILLS);

  const firstOption = Object.keys(synced.augmentOffer.acquisitions)[0];
  const learned = synced.augmentOffer.acquisitions[firstOption];
  const chosen = progression.chooseSync('p1', firstOption);
  assert.deepEqual(chosen.augments, [firstOption]);
  assert.deepEqual([...chosen.loadout, ...chosen.spells], [learned]);
  // The Lv.1 starting pick leaves one more pick pending at Lv.2.
  assert.equal(chosen.augmentOffer === null, rules.offerCount(chosen.lv) <= chosen.augments.length);

  const dmg = progression.damageSync('p1', 30, 1000);
  assert.equal(dmg.before.hp - dmg.after.hp, 30);
  p.lv = 3;
  p.augmentOffer = {tier:'gold',options:['timeShell'],acquisitions:{timeShell:'heal'}};
  progression.chooseSync('p1', 'timeShell');
  assert.equal(progression.playerRecord(p).spells.at(-1), 'heal');
  const restored = playerdb.addSync({...p,id:'restored-spells',rejoin:true});
  assert.deepEqual(restored.spells,p.spells);
  const healed = progression.castSpellSync('p1', 'heal', arena, 2000);
  const hot = [...arena.attackState.values()].map(st => st.sk && st.sk.hot).find(Boolean);
  assert.ok(healed && hot, 'heal-over-time started');
});

test('Origin Specialist accepts a starting skill and applies the blessing to it', () => {
  const p = playerdb.addSync({ id: 'specialist', hp: 100 });
  p.originBlessings = ['originSpecialist'];
  const offer = progression.ensureOfferSync(p._id).augmentOffer;
  assert.equal(offer.originSpecialist, true);
  const option = offer.options[0];
  const skill = option.slice(rules.LEARN_PREFIX.length);

  const chosen = progression.chooseSync(p._id, option);
  assert.deepEqual(chosen.loadout, [skill]);
  assert.equal(rules.modifiers(chosen.augments).originSpecialistSkill, skill);
  assert.equal(chosen.augmentOffer, null);
});

test('shield break is reported only when damage depletes a live shield', () => {
  const p = playerdb.addSync({ id: 'p1', hp: 100 });
  Object.assign(p, { shield: 20, shieldUntil: 2000 });
  progression.damageSync('p1', 10, 1000);
  assert.equal(p.shield, 10);
  assert.equal(progression.playerRecord(p).shieldBreakAt, undefined);

  progression.damageSync('p1', 10, 1100);
  assert.equal(p.hp, 100);
  assert.equal(p.shield, 0);
  assert.equal(progression.playerRecord(p).shieldBreakAt, 1100);
  assert.equal(progression.playerPublic(p, 1100).shieldBreakAt, 1100);

  Object.assign(p, { shield: 20, shieldUntil: 2000, invulnerableUntil: 1800 });
  progression.damageSync('p1', 30, 1300);
  assert.equal(p.shield, 20);
  assert.equal(p.shieldBreakAt, 1100);
  progression.damageSync('p1', 30, 2000);
  assert.equal(p.hp, 70);
  assert.equal(p.shieldBreakAt, 1100);
});

test('runtime tick broadcasts only each socket player’s private PvE arena state', () => {
  playerdb.addSync({ id: 'p1', name: 'One', mode: 'pve', pos: { x: 0, y: 0 }, speed: { x: 0, y: 0 }, hp: 100, hpmax: 100, xp: 0, lv: 1 });
  const emitted = [];
  const fakeSocket = {
    data: { pid: 'p1' },
    emit(event, payload) {
      emitted.push({ event, payload });
    },
  };
  const fakeIo = {
    engine: { clientsCount: 1 },
    volatile: { emit: () => {} },
    sockets: { sockets: new Map([['s1', fakeSocket]]) },
  };
  runtime.setIo(fakeIo);
  runtime.tick(1000);

  const states = emitted.filter(e => e.event === 'arena:state');
  const mes = emitted.filter(e => e.event === 'arena:me');
  assert.equal(states.length, 1);
  assert.equal(states[0].payload.mode, 'pve');
  assert.equal(states[0].payload.players.length, 1);
  assert.equal(states[0].payload.players[0]._id, 'p1');
  assert.equal(mes.length, 1);
  assert.equal(mes[0].payload._id, 'p1');
  assert.equal(mes[0].payload.hp, 100);
  runtime.tick(1050);
  assert.equal(emitted.filter(e => e.event === 'arena:me').length, 1, 'an unchanged record is not resent');
  playerdb.get('p1').hp = 80;
  runtime.tick(1100);
  const mesAfter = emitted.filter(e => e.event === 'arena:me');
  assert.equal(mesAfter.length, 2);
  assert.equal(mesAfter[1].payload.hp, 80);
});

test('a player killed on the server still receives the final hp=0 record', () => {
  playerdb.addSync({ id: 'p1', name: 'One', mode: 'pve', pos: { x: 0, y: 0 }, speed: { x: 0, y: 0 }, hp: 100, hpmax: 100, xp: 0, lv: 1 });
  const emitted = [];
  const fakeSocket = { data: { pid: 'p1' }, emit(event, payload) { emitted.push({ event, payload }); } };
  runtime.setIo({ engine: { clientsCount: 1 }, sockets: { sockets: new Map([['s1', fakeSocket]]) } });
  runtime.tick(1000);
  progression.damageSync('p1', 9999, 1020);
  assert.ok(playerdb.get('p1').hp <= 0);
  const before = emitted.length;
  runtime.tick(1050);
  const after = emitted.slice(before);
  assert.equal(after.filter(e => e.event === 'arena:state').length, 0, 'no more arena frames once dead');
  const mes = after.filter(e => e.event === 'arena:me');
  assert.equal(mes.length, 1);
  assert.equal(mes[0].payload.hp, 0);
  runtime.tick(1100);
  assert.equal(emitted.length, before + 1, 'the death record is sent once');
});

test('enemy snapshots leave server-only AI fields behind and round floats', () => {
  const {EnemyArena}=require('./testArena');
const {SERVER_ONLY}=require('./enemies');
  const a = new EnemyArena(() => 0.37);
  const p = { _id: 'p', x: 0, y: 0, hp: 100, hpmax: 100, lv: 5, augments: [], r: 25 };
  for (let t = 1000; t < 6000; t += 50) a.step([p], t);
  const rows = a.snapshot(6000);
  assert.ok(rows.length > 0);
  for (const row of rows) {
    for (const k of Object.keys(row)) assert.ok(!SERVER_ONLY.has(k), `${k} leaked`);
    for (const k of ['x', 'y', 'vx', 'vy']) assert.equal(row[k], Math.round(row[k] * 100) / 100);
  }
});

test('burn snapshots preserve the visual timer without sending damage bookkeeping', () => {
  const {EnemyArena}=require('./testArena');
  const arena = new EnemyArena(() => .37);
  const enemy = arena.spawn({_id: 'p', x: 0, y: 0, lv: 5}, 'charger');
  arena.applyStatus(enemy, {burn: [.35, 3000]}, 1000, 'p', 20);
  assert.equal(enemy.burnBy, 'p');
  assert.ok(enemy.burnDamage > 0);
  const row = arena.snapshot(1000).find(e => e.id === enemy.id);
  assert.equal(row.burnUntil, 4000);
  for (const key of ['burnBy', 'burnDamage', 'burnTick']) {
    assert.equal(Object.hasOwn(row, key), false, `${key} leaked`);
  }
  assert.equal(enemy.burnBy, 'p', 'snapshot leaves the combat state intact');
});

test('runtime handleAttack applies heal/shield outcomes directly in memory and returns updated record', () => {
  const p = playerdb.addSync({ id: 'p1', name: 'One', mode: 'pve', pos: { x: 0, y: 0 }, speed: { x: 0, y: 0 }, hp: 50, hpmax: 100, xp: 0, lv: 1 });
  p.augments = ['spoils'];
  const enemy = runtime.arenaFor('p1').spawn(p, 'stalker');
  enemy.x = 0;
  enemy.y = -110;
  enemy.hp = 1;

  const result = runtime.handleAttack({ id: 'p1', pos: { x: 0, y: 0 }, poses: [{ sw_angle: 0, sw_r: 65, sw_w: 40, sw_h: 100 }], bursts: [] }, 5000);
  assert.ok(result.shieldGained > 0);
  assert.equal(p.shield, result.shieldGained);
  assert.ok(result.record && result.record.shield === result.shieldGained);
});

test('tutorial reverse casts emit wind blades and return the completed demonstration step', () => {
  const pos = { x: 0, y: 0 };
  const p = playerdb.addSync({ id: 'p1', name: 'One', mode: 'pve', pos, speed: pos, hp: 100, tutorial: true });
  p.augments = ['learn_thrust', 'cyclone', 'emberBloom', 'reverseWindBlade'];
  p.loadout = ['thrust', 'reverse'];
  p.lv = 4;
  const body = { id: 'p1', pos, poses: [], bursts: [{ kind: 'cast', id: 'reverse', x: 0, y: 0, dx: 1, dy: 0 }] };

  const result = runtime.handleAttack(body, 5000);
  assert.equal(result.record.tutorialWindStep, 4);
  assert.equal(p.tutorialWindStep, 4);
  assert.ok(runtime.stateForPlayer('p1', 5050).skillZones.some(zone => zone.look === 'windBlade'));

  p.augments.push('merryGoRound');
  p.lv = 5;
  assert.equal(runtime.handleAttack(body, 9000).record.tutorialWindStep, 5);
});

test('back-to-back attacks 50ms apart both register hits and moving poses hit at earlier positions', () => {
  const {EnemyArena}=require('./testArena');
  const a = new EnemyArena(() => 0.37);
  const p = { _id: 'p1', x: 0, y: 0, hp: 100, hpmax: 100, lv: 5, augments: [], r: 25, sw_angle: 0, sw_r: 65, sw_w: 40, sw_h: 100 };
  const e1 = a.spawn(p, 'stalker', 1000, { x: 0, y: -110 });
  const e2 = a.spawn(p, 'stalker', 1000, { x: 300, y: -110 });
  e1.hp = 100;
  e2.hp = 100;

  const r1 = a.attack({ ...p, poses: [{ blade: 'main', x: 0, y: 0, sw_angle: 0, sw_r: 65, sw_w: 40, sw_h: 100 }] }, 1050);
  assert.equal(r1.hits.length, 1);

  // 50ms later, player has moved to x=500, but earlier pose at x=300 still hits e2.
  const r2 = a.attack({ ...p, x: 500, y: 0, poses: [{ blade: 'main', x: 300, y: 0, sw_angle: 0, sw_r: 65, sw_w: 40, sw_h: 100 }] }, 1100);
  assert.equal(r2.hits.length, 1);
  assert.equal(r2.hits[0].id, e2.id);
});

test('lag compensation hits a fast enemy using its ~100ms-ago recorded position', () => {
  const {EnemyArena}=require('./testArena');
  const a = new EnemyArena(() => 0.37);
  const p = { _id: 'p1', x: 0, y: 0, hp: 1e6, hpmax: 1e6, lv: 5, augments: [], r: 25, sw_angle: 0, sw_r: 65, sw_w: 40, sw_h: 100 };
  const e = a.spawn(p, 'stalker', 1000, { x: 0, y: -110 });
  e.hp = 100;
  a.step([p], 1000);
  // Move enemy out of sword reach by 1100ms, keeping its 1000ms position in posHistory.
  e.x = 400;
  e.y = -110;
  a.posHistory.push({ t: 1000, pos: new Map([[e.id, { x: 0, y: -110 }]]) });
  const res = a.attack({ ...p, poses: [{ blade: 'main', x: 0, y: 0, sw_angle: 0, sw_r: 65, sw_w: 40, sw_h: 100 }] }, 1100);
  assert.equal(res.hits.length, 1);
  assert.equal(res.hits[0].id, e.id);
});

test('snapshot omits unused enemy fields and default values', () => {
  const {EnemyArena}=require('./testArena');
  const a = new EnemyArena(() => 0.37);
  const p = { _id: 'p1', x: 0, y: 0, hp: 100, hpmax: 100, lv: 5, augments: [], r: 25 };
  const e = a.spawn(p, 'stalker', 1000, { x: 100, y: 0 });
  e.tier = 'normal';
  e.armor = 1;
  e.angularVelocity = 2.7;
  e.aimX = 0;
  e.aimY = 0;
  const [row] = a.snapshot(1000);
  for (const dropped of ['level', 'xp', 'power', 'contact', 'seed', 'armor', 'angularVelocity', 'aimX', 'aimY', 'tier']) {
    assert.equal(row[dropped], undefined, `${dropped} should be omitted`);
  }
  assert.equal(row.phase, 'hunt', 'phase is preserved');
});

test('runtime skips lobby sockets and filters out-of-range non-boss enemies', () => {
  const p = playerdb.addSync({ id: 'p1', name: 'One', mode: 'pve', pos: { x: 0, y: 0 }, speed: { x: 0, y: 0 }, hp: 100, hpmax: 100, xp: 0, lv: 1 });

  const lobbyEmitted = [];
  const playerEmitted = [];
  const fakeIo = {
    engine: { clientsCount: 2 },
    sockets: {
      sockets: new Map([
        ['lobby', { data: { pid: null }, emit: (e, d) => lobbyEmitted.push({ e, d }) }],
        ['player', { data: { pid: 'p1' }, emit: (e, d) => playerEmitted.push({ e, d }) }],
      ]),
    },
  };
  runtime.setIo(fakeIo);
  runtime.tick(1000);

  assert.equal(lobbyEmitted.length, 0, 'lobby socket receives no arena:state');
  assert.ok(playerEmitted.some(x => x.e === 'arena:state'));

  const filtered = runtime.filterStateForPlayer({
    enemies: [
      { id: 'near', x: 200, y: 0, r: 20 },
      { id: 'far', x: 2500, y: 0, r: 20 },
      { id: 'boss', x: 2500, y: 0, r: 40, tier: 'boss' },
    ],
    projectiles: [{ id: 's1', x: 100, y: 0 }, { id: 's2', x: 2500, y: 0 }],
    hazards: [],
    blasts: [],
    skillZones: [],
    walls: [],
    decoys: [],
  }, p);
  assert.deepEqual(filtered.enemies.map(e => e.id), ['near', 'boss']);
  assert.deepEqual(filtered.projectiles.map(s => s.id), ['s1']);
});


test('a resume snapshot restores the player at the arena position', () => {
  const pos = { x: -275, y: 420 };
  const player = playerdb.addSync({ id: 'before-refresh', pos });
  const saved = runResume.snapshot(player);

  const restored = playerdb.addSync({ ...saved.player, id: 'after-refresh', rejoin: true });
  assert.deepEqual({ x: restored.x, y: restored.y }, pos);
});

test('an invalid player sync keeps the arena position and drops its rewind pose', () => {
  const pos = { x: -275, y: 420 };
  const player = playerdb.addSync({ id: 'invalid-movement', pos });
  progression.syncSync({ id: player._id, pos: { x: null, y: NaN }, vt: 1000 });

  assert.deepEqual({ x: player.x, y: player.y }, pos);
  assert.equal(player.enemyView, null);
});

test('forgotten-player rejoin restores boss choice progress, regular sync cannot add it',()=>{
  const fresh=playerdb.addSync({id:'fresh-bonus',hp:100,hpmax:100,lv:1,bonusAugments:9});
  assert.equal(fresh.bonusAugments,0);
  const restored=playerdb.addSync({id:'restored-bonus',hp:100,hpmax:100,lv:1,xp:0,augments:[],rejoin:true,bonusAugments:1});
  const offered=progression.ensureOfferSync(restored._id);
  assert.equal(offered.bonusAugments,1);assert.ok(offered.augmentOffer);
  progression.syncSync({id:restored._id,xp:0,pos:{x:0,y:0},speed:{x:0,y:0},bonusAugments:9});
  assert.equal(restored.bonusAugments,1);
});
