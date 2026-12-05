const test=require('node:test');
const assert=require('node:assert');
const {shouldRestart}=require('./supervisor');

test('restart waits for a pending change and an empty, reachable arena', ()=>{
  assert.ok(shouldRestart('app.js',[]));
  assert.ok(!shouldRestart('app.js',[{name:'otter'}]));
  assert.ok(!shouldRestart('app.js',null));
  assert.ok(!shouldRestart(null,[]));
});
