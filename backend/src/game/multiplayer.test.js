const { test, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const playerdb = require('../db/playerdb');
const progression = require('./progression');
const runtime = require('./runtime');
const { createServer } = require('../app');

let ioClient = null;
try {
  ioClient = require(path.join(__dirname, '../../../frontend/node_modules/socket.io-client'));
} catch (err) {
  ioClient = null;
}

const join = (id, mode = 'pve') => ({ id, name: id, mode, pos: { x: 0, y: 0 }, speed: { x: 0, y: 0 }, hp: 100, hpmax: 100, xp: 0, lv: 1 });
const sync = (id, open) => ({ id, pos: { x: 0, y: 0 }, speed: { x: 0, y: 0 }, xp: 0, augmentMenuOpen: open });

beforeEach(() => {
  playerdb.clear();
  progression.clearTimers();
  runtime.reset();
});

test('player records are always PvE and the augment picker pauses them', () => {
  playerdb.addSync(join('a', 'pve'));
  assert.equal(progression.syncSync(sync('a', true)).choosingAugment, true, 'solo PvE: paused');
  playerdb.addSync(join('c', 'pve'));
  assert.equal(progression.syncSync(sync('a', true)).choosingAugment, true, 'another PvE player online: still paused');
  const legacy = playerdb.addSync(join('b', 'pvp'));
  assert.equal(legacy.mode, 'pve', 'legacy callers cannot create a PvP record');
  assert.equal(progression.syncSync(sync('b', true)).choosingAugment, true);
});

function listen(options) {
  const { server, io } = createServer(options);
  return new Promise((resolve, reject) => {
    const onError = err => {
      io.close(() => {});
      reject(err);
    };
    server.once('error', onError);
    server.listen(0, '127.0.0.1', () => {
      server.off('error', onError);
      resolve({ server, io, url: `http://127.0.0.1:${server.address().port}` });
    });
  });
}
const connect = url => new Promise((resolve, reject) => {
  const s = ioClient(url, { transports: ['websocket'], reconnection: false, forceNew: true });
  s.once('connect', () => resolve(s));
  s.once('connect_error', err => {
    s.close();
    reject(err);
  });
});
const ask = (s, event, payload) => new Promise(resolve => s.emit(event, payload, resolve));
const wait = ms => new Promise(r => setTimeout(r, ms));
async function close(ctx, ...sockets) {
  sockets.forEach(s => s && s.close());
  if (!ctx) return;
  ctx.io.close();
  await new Promise(r => ctx.server.close(r));
}

test('a dropped socket keeps its player through the grace period and can reclaim it', { skip: !ioClient && 'socket.io-client not installed' }, async () => {
  let ctx = null;
  const sockets = [];
  try {
    ctx = await listen({ reconnectGraceMs: 200 });
    const first = await connect(ctx.url);
    sockets.push(first);
    assert.equal((await ask(first, 'player:join', join('p1'))).ok, true);
    playerdb.get('p1').augments = ['spoils'];
    first.close();
    await wait(50);
    assert.ok(playerdb.get('p1'), 'still present right after the drop');
    const again = await connect(ctx.url);
    sockets.push(again);
    assert.deepEqual(await ask(again, 'newplayer', 'p1'), { known: true });
    await wait(300);
    assert.deepEqual(playerdb.get('p1').augments, ['spoils'], 'reclaimed player survives past the grace period');
    again.close();
    await wait(300);
    assert.equal(playerdb.get('p1'), null, 'removed once the grace period expires');
  } finally {
    await close(ctx, ...sockets);
  }
});

test('a client the server forgot is told to rejoin and keeps its progress', { skip: !ioClient && 'socket.io-client not installed' }, async () => {
  let ctx = null;
  const sockets = [];
  try {
    ctx = await listen({ reconnectGraceMs: 0 });
    const s = await connect(ctx.url);
    sockets.push(s);
    assert.deepEqual(await ask(s, 'newplayer', 'ghost'), { known: false });
    const missing = new Promise(resolve => s.once('player:missing', resolve));
    s.emit('player:sync', sync('ghost', false));
    await missing;
    const res = await ask(s, 'player:join', { ...join('ghost'), lv: 4, xp: 200, hp: 70, augments: ['spoils'], rejoin: true });
    assert.equal(res.ok, true);
    assert.deepEqual(playerdb.get('ghost').augments, ['spoils']);
    assert.equal(playerdb.get('ghost').hp, 70);
    assert.ok(res.players.some(p => p._id === 'ghost'), 'visible to everyone again');
  } finally {
    await close(ctx, ...sockets);
  }
});

test('socket and HTTP joins reject PvP and PvE arena snapshots are per player', { skip: !ioClient && 'socket.io-client not installed' }, async () => {
  let ctx = null;
  const sockets = [];
  try {
    ctx = await listen({ reconnectGraceMs: 0 });
    const s = await connect(ctx.url);
    sockets.push(s);
    const rejected = await ask(s, 'player:join', join('legacy-pvp', 'pvp'));
    assert.deepEqual(rejected, { ok: false, error: 'PvP mode is no longer available.' });
    assert.equal(playerdb.get('legacy-pvp'), null);
    assert.equal((await ask(s, 'player:join', join('legacy-pve'))).ok, true);
    playerdb.addSync(join('other-pve'));
    const missingId = await fetch(`${ctx.url}/map/enemy`);
    assert.equal(missingId.status, 400);
    const unknownId = await fetch(`${ctx.url}/map/enemy?id=unknown`);
    assert.equal(unknownId.status, 404);
    const arenaResponse = await fetch(`${ctx.url}/map/enemy?id=legacy-pve`);
    assert.equal(arenaResponse.status, 200);
    const arenaState = await arenaResponse.json();
    assert.equal(arenaState.mode, 'pve');
    assert.ok(Number.isFinite(arenaState.t));
    assert.deepEqual(arenaState.players.map(player => player._id), ['legacy-pve']);
    assert.deepEqual(await ask(s, 'mode:switch', { id: 'legacy-pve', mode: 'pvp' }), {
      ok: false,
      error: 'PvP mode is no longer available.',
    });
    const httpRejected = await fetch(`${ctx.url}/map/player/add`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(join('http-pvp', 'pvp')),
    });
    assert.equal(httpRejected.status, 400);
    assert.equal((await httpRejected.json()).error, 'PvP mode is no longer available.');
    assert.equal(playerdb.get('http-pvp'), null);
  } finally {
    await close(ctx, ...sockets);
  }
});

test('over a real socket each tick delivers the shared state and the private record', { skip: !ioClient && 'socket.io-client not installed' }, async () => {
  let ctx = null;
  const sockets = [];
  try {
    ctx = await listen({ reconnectGraceMs: 0 });
    const s = await connect(ctx.url);
    sockets.push(s);
    const got = { state: 0, me: [] };
    s.on('arena:state', () => got.state++);
    s.on('arena:me', row => got.me.push(row));
    await ask(s, 'player:join', join('p9'));
    runtime.setIo(ctx.io);
    for (let i = 0; i < 4; i++) {
      if (i === 2) playerdb.get('p9').hp = 60;
      runtime.tick(1000 + i * 50);
      await wait(30);
    }
    assert.ok(got.state >= 2, 'broadcast states arrive');
    assert.deepEqual(got.me.map(r => r.hp), [100, 60], 'record arrives once, then on change');
  } finally {
    runtime.setIo(null);
    await close(ctx, ...sockets);
  }
});

test('a boss reward is gold or better and shown before a waiting level reward', () => {
  playerdb.addSync(join('boss1', 'pve'));
  const p = progression.syncSync({ ...sync('boss1', false), xp: 80 });
  assert.equal(p.lv, 2);
  const levelOffer = p.augmentOffer;
  assert.ok(levelOffer && !levelOffer.boss);
  const after = progression.grantBossChoiceSync('boss1');
  assert.ok(after.augmentOffer.boss, 'boss reward first');
  assert.notEqual(after.augmentOffer.tier, 'silver');
  progression.chooseSync('boss1', after.augmentOffer.options[0]);
  const back = playerdb.get('boss1');
  assert.equal(back.bossOffersPending, 0);
  assert.ok(back.augmentOffer && !back.augmentOffer.boss, 'the level reward comes back');
});
