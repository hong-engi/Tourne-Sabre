const test = require('node:test');
const assert = require('node:assert');
const express = require('express');
const { createReviewsRouter } = require('./routes/reviews');

function fakeStore() {
  const rows = [];
  return {
    rows,
    hasText: async (deviceId, text) => rows.some(r => r.deviceId === deviceId && r.text === text),
    add: async doc => { rows.push(doc); return `id${rows.length}`; },
  };
}

async function setup() {
  const store = fakeStore();
  const clock = { t: Date.UTC(2026, 0, 1, 12) };
  const app = express();
  app.use('/reviews', createReviewsRouter({ store, now: () => clock.t }));
  const server = await new Promise(r => { const s = app.listen(0, () => r(s)); });
  const post = async (body, headers = {}) => {
    const res = await fetch(`http://127.0.0.1:${server.address().port}/reviews`, {
      method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body),
    });
    return { status: res.status, json: await res.json() };
  };
  return { store, clock, post, close: () => server.close() };
}

const ok = (o = {}) => ({ text: 'a long enough review', category: 'bug', deviceId: 'device-0001', ...o });

test('reviews: rejects invalid input and stores a hashed ip, never the raw one', async () => {
  const { store, post, close } = await setup();
  try {
    assert.strictEqual((await post(ok({ text: 'short' }))).status, 400);
    assert.strictEqual((await post(ok({ category: 'x' }))).status, 400);
    assert.strictEqual((await post(ok({ deviceId: 'a b' }))).status, 400);
    const res = await post(ok({ nickname: 'n'.repeat(40), run: { lv: 5, junk: 'x' } }), { 'x-forwarded-for': '203.0.113.9, 10.0.0.1' });
    assert.deepStrictEqual([res.status, res.json.ok, res.json.coins], [200, true, 1]);
    const row = store.rows[0];
    assert.strictEqual(row.nickname.length, 24);
    assert.deepStrictEqual(row.run, { lv: 5 });
    assert.ok(!JSON.stringify(row).includes('203.0.113.9'));
  } finally { close(); }
});

test('reviews: back-to-back reviews are accepted, duplicate text is not', async () => {
  const { post, close } = await setup();
  try {
    assert.strictEqual((await post(ok())).status, 200);
    for (let i = 0; i < 12; i++) {
      const res = await post(ok({ text: `review number ${i} here` }));
      assert.deepStrictEqual([res.status, res.json.coins], [200, 1]);
    }
    assert.strictEqual((await post(ok())).status, 400); // same text again
  } finally { close(); }
});
