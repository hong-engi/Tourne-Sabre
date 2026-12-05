const {test} = require('node:test');
const assert = require('node:assert/strict');
const {PlayLogger} = require('./playLog');
const {EnemyArena} = require('./enemies');

const player = (over={}) => ({_id:'abcdef123456',name:'tester',x:0,y:0,r:25,hp:100,hpmax:100,lv:1,xp:0,augments:[],loadout:['thrust'],spells:['heal'],...over});

test('run timing excludes repeated and still-open pauses', () => {
  const log = new PlayLogger({dir:'/logs', write:()=>{}});
  const arena = new EnemyArena(()=>0), p = player();
  log.start(p, 0);
  log.attack(p._id, {hits:[{damage:30,killed:true}]}, 1500);
  log.damage(p._id, {raw:80, before:{hp:100,hpmax:100}, after:{hp:20}}, 1500);

  log.setPaused(p._id, true, 2000);
  log.setPaused(p._id, true, 5000);
  log.tick([{...p, hp:20, choosingAugment:true}], arena, 12000);
  const [sample] = log.get(p._id).samples;
  assert.equal(sample.t, 2, 'time stops at the first pause');
  assert.equal(sample.paused, true);

  log.setPaused(p._id, false, 14000);
  log.tick([{...p, hp:60}], arena, 15000);
  log.setPaused(p._id, true, 16000);
  const summary = log.end(p._id, 'quit', 26000);
  const wallSec = 26, pausedSec = (14000 - 2000) / 1000 + (26000 - 16000) / 1000;
  assert.equal(summary.durationSec, wallSec - pausedSec);
});
