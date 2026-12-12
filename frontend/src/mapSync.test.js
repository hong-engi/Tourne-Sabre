import {stats} from './gameRules';
import { MapState, compactPlayerSync } from './map';
import { Player } from './object';
import { createSkills } from './skills';

function createMockSocket() {
  const listeners = new Map();
  const sent = [];
  return {
    connected: true,
    sent,
    on(event, fn) {
      listeners.set(event, fn);
    },
    emit(event, payload, ack) {
      sent.push({ event, payload, ack });
    },
    trigger(event, data) {
      const fn = listeners.get(event);
      if (fn) fn(data);
    },
  };
}

test('compactPlayerSync strips heavy local-only fields like swordPoses and skills', () => {
  const p = new Player('Hero');
  p.skills = createSkills();
  p.swordPoses = Array.from({ length: 100 }, () => ({ sw_angle: 1 }));
  p.blades = [{ blade: 'main', sw_angle: 0 }];
  p.lastPvpHit = { other: 123 };

  const compact = compactPlayerSync(p);
  expect(compact.id).toBe(p.id);
  expect(compact.pos).toEqual({ x: p.pos.x, y: p.pos.y });
  expect(compact.swordPoses).toBeUndefined();
  expect(compact.blades).toBeUndefined();
  expect(compact.skills).toBeUndefined();
  expect(compact.lastPvpHit).toBeUndefined();
});

test('compactPlayerSync omits false combatState flags and attackEnemies is throttled by its interval', async () => {
  const p = new Player('Hero');
  p.skills = createSkills();
  p.combatState = { giant: false, fast: true, thrust: false, reverseToken: 2 };
  const compact = compactPlayerSync(p);
  expect(compact.combatState).toEqual({ fast: true, reverseToken: 2 });

  const state = new MapState();
  const socket = createMockSocket();
  state.attachSocket(socket);
  state.attackEnemies(p, () => {}, 100);
  socket.sent[0].ack({ hits: [], xp: 0 });
  await new Promise(r => setTimeout(r, 0));
  const next = state.nextAttack;
  expect(next).toBeGreaterThan(100);
  state.attackEnemies(p, () => {}, next - 1);
  expect(socket.sent.filter(m => m.event === 'enemy:attack')).toHaveLength(1);
  state.attackEnemies(p, () => {}, next);
  expect(socket.sent.filter(m => m.event === 'enemy:attack')).toHaveLength(2);
});

test('MapState applies items:init and incremental items:patch in place', () => {
  const state = new MapState();
  const socket = createMockSocket();
  state.attachSocket(socket);

  socket.trigger('items:init', [
    { _id: 'i1', x: 10, y: 20, color: '#FFAAAA', xp: 5, r: 6 },
    { _id: 'i2', x: 30, y: 40, color: '#AAFFAA', xp: 8, r: 7 },
  ]);
  expect(state.itemList).toHaveLength(2);

  socket.trigger('items:patch', [{ _id: 'i1', x: 500, y: -300, color: '#AAAAFF', xp: 12, r: 9 }]);
  expect(state.itemList).toHaveLength(2);
  expect(state.itemList[0]).toEqual({ _id: 'i1', x: 500, y: -300, color: '#AAAAFF', xp: 12, r: 9 });
});

test('player sync stamps the position with the timestamp used for drawing the frame', () => {
  const state = new MapState();
  const socket = createMockSocket();
  state.attachSocket(socket);
  state.applyArenaState({ t: 5000 }, 1000);
  state.applyArenaState({ t: 5050 }, 1050);
  state.sync(new Player('Hero'), 1085);
  expect(socket.sent[0].payload.vt).toBe(5025);
});

test('player sync recovers an invalid local position from the arena state', () => {
  const state = new MapState();
  const socket = createMockSocket();
  state.attachSocket(socket);
  const player = new Player('Hero');
  player.pos.x = NaN;
  player.speed.y = Infinity;
  state.sync(player, 100);
  expect(socket.sent).toHaveLength(0);

  state.applyArenaState({players:[{_id:player.id,x:-275,y:420}]}, 110);
  state.sync(player, 120);
  expect(socket.sent[0].payload.pos).toEqual({x:-275,y:420});
  expect(socket.sent[0].payload.speed).toEqual({x:0,y:0});
});

test('the first cast after a tutorial pause reaches the engine after the resume sync', () => {
  const state = new MapState();
  const socket = createMockSocket();
  state.attachSocket(socket);
  const p = new Player('Hero');
  p.skills = createSkills();
  p.tutorial = true;
  p.augmentMenuOpen = true;
  state.sync(p, 100);

  const burst = {kind: 'cast', id: 'reverse'};
  p.augmentMenuOpen = false;
  p.skills.bursts.push(burst);
  state.requestSync();
  state.sync(p, 108);
  state.attackEnemies(p, () => {}, 108);

  expect(socket.sent.map(row => row.event)).toEqual(['player:sync', 'player:sync', 'enemy:attack']);
  expect(socket.sent[1].payload.augmentMenuOpen).toBe(false);
  expect(socket.sent[2].payload.bursts).toEqual([burst]);
  socket.sent[2].ack({hits: [], xp: 0});
});

test('delayed hazard packets preserve the countdown on the arena clock', () => {
  const state = new MapState();
  state.applyArenaState({ t: 5000, hazards: [{ id: 'h', armIn: 200 }] }, 1000);
  state.applyArenaState({ t: 5050, hazards: [{ id: 'h', armIn: 150 }] }, 1170);
  state.applyArenaState({ t: 5025, hazards: [] }, 1171);
  expect(state.hazards.at).toBe(1050);
  expect(state.hazards.list[0].armIn - (1170 - state.hazards.at)).toBe(30);
});

test('MapState streams player:sync and enemy:attack over WebSocket and preserves pending level-up HP', async () => {
  const state = new MapState();
  const socket = createMockSocket();
  state.attachSocket(socket);

  const p = new Player('Hero');
  p.skills = createSkills();
  state.setActivePlayer(p);

  p.xpup(80);
  expect(p.lv).toBe(2);
  expect(p.hp).toBe(stats(2,[]).hpmax);

  // Preserve the level-up heal when the server snapshot still shows level 1.
  const startingHp = stats(1, []).hpmax;
  socket.trigger('arena:state', {
    enemies: [{ id: 'e1', type: 'stalker', x: 100, y: 0, hp: 30, hpmax: 30, r: 18 }],
    players: [{ _id: p.id, name: p.name, x: 0, y: 0, vx: 0, vy: 0, r: 25, hp: 100, hpmax: 100, lv: 1 }],
    projectiles: [],
    hazards: [],
    blasts: [],
    threat: { level: 1, elapsed: 5000 },
    me: { _id: p.id, lv: 1, hp: startingHp, hpmax: startingHp, augments: [], shield: 0, shieldUntil: 0, physicsSeq: 0 },
  });
  expect(p.hp).toBe(stats(2,[]).hpmax);
  expect(state.enemyList).toHaveLength(1);
  expect(state.playerList).toHaveLength(1);

  // sync() emits player:sync over WebSocket no faster than its interval.
  state.sync(p, 100);
  const next = state.nextSync;
  expect(next).toBeGreaterThan(100);
  state.sync(p, next - 1);
  expect(socket.sent.filter(m => m.event === 'player:sync')).toHaveLength(1);
  state.sync(p, next);
  expect(socket.sent.filter(m => m.event === 'player:sync')).toHaveLength(2);

  // attackEnemies() sends enemy:attack via ack and applies result.record.
  let received = null;
  state.attackEnemies(p, r => { received = r; }, 1000);
  const atk = socket.sent.find(m => m.event === 'enemy:attack');
  expect(atk).toBeDefined();
  atk.ack({
    hits: [{ id: 'e1', damage: 12, killed: false }],
    xp: 0,
    record: { _id: p.id, lv: 2, hp: 106, hpmax: 108, augments: [], shield: 20, shieldUntil: Date.now() + 5000, physicsSeq: 0 },
  });
  await Promise.resolve();
  expect(received.hits).toHaveLength(1);
  expect(p.hp).toBe(106);
  expect(p.shield).toBe(20);
});



test('server boss choices schedule the picker once and never enter client sync payloads',()=>{
  const state=new MapState(),p=new Player('reward');p.skills=createSkills();
  const record={hp:100,hpmax:100,lv:1,augments:[],bonusAugments:1,mode:'pve'};
  state.applyRecord(p,record);
  expect(p.bonusAugments).toBe(1);expect(p.augmentMenuAt).toBeGreaterThan(0);
  const scheduled=p.augmentMenuAt;state.applyRecord(p,record);
  expect(p.augmentMenuAt).toBe(scheduled);
  expect(compactPlayerSync(p)).not.toHaveProperty('bonusAugments');
});

test('stale snapshots preserve wound recovery from a locally predicted level-up',()=>{
  const state=new MapState(),p=new Player('level');p.skills=createSkills();p.hp=40;p.xpup(80);
  const healed=p.hp;
  expect(healed).toBeGreaterThan(40);
  state.applyRecord(p,{hp:40,hpmax:120,lv:1,augments:[],mode:'pve'});
  expect(p.hp).toBe(healed);
});


test('forgotten-player rejoin carries earned boss choices with existing run progress',async()=>{
  const state=new MapState(),p=new Player('rejoin-bonus'),socket=createMockSocket();
  p.skills=createSkills();p.bonusAugments=2;state.setActivePlayer(p);state.attachSocket(socket);
  const joining=state.rejoin(p);
  const sent=socket.sent.find(row=>row.event==='player:join');
  expect(sent.payload).toMatchObject({rejoin:true,bonusAugments:2});
  sent.ack({ok:true,player:{_id:p.id,hp:100,hpmax:100,lv:1,augments:[],bonusAugments:2}});
  await joining;expect(p.bonusAugments).toBe(2);
});
