'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createServer } = require('./server');

const server = createServer();
let baseUrl;

test.before(async () => {
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});
test.after(async () => new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve())));

test('serves the UI and plan document', async () => {
  const [home, plan] = await Promise.all([fetch(`${baseUrl}/`), fetch(`${baseUrl}/plan.md`)]);
  assert.equal(home.status, 200);
  assert.match(home.headers.get('content-type'), /text\/html/);
  assert.match(await home.text(), /효과 이미지 제작실/);
  assert.equal(plan.status, 200);
  assert.match(await plan.text(), /이미지 제작 목록/);
});

test('API returns manifest entries with exact prompt text and no-store caching', async () => {
  const response = await fetch(`${baseUrl}/api/items`);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  const { items } = await response.json();
  assert.equal(items.length, 20);
  const first = items[0];
  const prompt = fs.readFileSync(path.resolve(__dirname, '../../frontend/art-source/effect-image-plan', first.prompt), 'utf8');
  assert.equal(first.prompt_text, prompt);
  assert.equal(first.id, '01-saw-throw');
});

test('reference route serves the original PNG bytes and supports HEAD', async () => {
  const referencePath = path.resolve(__dirname, '../../frontend/art-source/effect-image-plan/references/01-saw-throw.png');
  const original = fs.readFileSync(referencePath);
  const response = await fetch(`${baseUrl}/references/01-saw-throw.png`);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('content-type'), 'image/png');
  assert.deepEqual(Buffer.from(await response.arrayBuffer()), original);
  const head = await fetch(`${baseUrl}/references/01-saw-throw.png`, { method: 'HEAD' });
  assert.equal(head.status, 200);
  assert.equal(Number(head.headers.get('content-length')), original.length);
  assert.equal(await head.text(), '');
});

test('prompt download is manifest-selected and includes attachment metadata', async () => {
  const response = await fetch(`${baseUrl}/prompts/01-saw-throw.txt`);
  assert.equal(response.status, 200);
  assert.match(response.headers.get('content-disposition'), /01-saw-throw\.txt/);
  assert.equal(await response.text(), fs.readFileSync(path.resolve(__dirname, '../../frontend/art-source/effect-image-plan/prompts/01-saw-throw.txt'), 'utf8'));
  assert.equal((await fetch(`${baseUrl}/prompts/not-in-plan.txt`)).status, 404);
  assert.equal((await fetch(`${baseUrl}/references/not-in-plan.png`)).status, 404);
});

test('rejects unsupported methods, encoded traversal, and arbitrary files', async () => {
  const post = await fetch(`${baseUrl}/api/items`, { method: 'POST' });
  assert.equal(post.status, 405);
  assert.equal(post.headers.get('allow'), 'GET, HEAD');
  for (const url of [
    '/prompts/%2e%2e%2fREADME.txt',
    '/references/%2e%2e%2fREADME.png',
    '/%2e%2e/AGENTS.md',
    '/frontend/art-source/effect-image-plan/manifest.json'
  ]) {
    assert.equal((await fetch(`${baseUrl}${url}`)).status, 404, url);
  }
});
