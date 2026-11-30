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
  assert.ok(items.length > 0);
  const first = items[0];
  const prompt = fs.readFileSync(path.resolve(__dirname, '../../frontend/art-source/effect-image-plan', first.prompt), 'utf8');
  assert.equal(first.prompt_text, prompt);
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

test('serves processed PNG and GIF preview only for exact manifest paths', async (t) => {
  const os = require('node:os');
  const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'effect-images-fixture-'));
  const id = 'fixture-effect';
  fs.mkdirSync(path.join(tempRoot, 'processed'));
  fs.mkdirSync(path.join(tempRoot, 'previews'));
  const png = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10, 1]);
  const gif = Buffer.from('GIF89a-fixture');
  fs.writeFileSync(path.join(tempRoot, 'processed', `${id}.png`), png);
  fs.writeFileSync(path.join(tempRoot, 'previews', `${id}.gif`), gif);
  fs.writeFileSync(path.join(tempRoot, 'manifest.json'), JSON.stringify([{
    id,
    reference: `references/${id}.png`,
    prompt: `prompts/${id}.txt`,
    processing: {
      output: `processed/${id}.png`, preview: `previews/${id}.gif`,
      frame_size: [32, 48], frames: 4, columns: 2, rows: 2, status: '가공 완료'
    }
  }]));
  const fixtureServer = createServer({ planDir: tempRoot });
  await new Promise((resolve) => fixtureServer.listen(0, '127.0.0.1', resolve));
  const fixtureUrl = `http://127.0.0.1:${fixtureServer.address().port}`;
  t.after(async () => {
    await new Promise((resolve, reject) => fixtureServer.close((error) => error ? reject(error) : resolve()));
    fs.rmSync(tempRoot, { recursive: true, force: true });
  });

  const [output, preview] = await Promise.all([
    fetch(`${fixtureUrl}/processed/${id}.png`),
    fetch(`${fixtureUrl}/previews/${id}.gif`)
  ]);
  assert.equal(output.status, 200);
  assert.equal(output.headers.get('content-type'), 'image/png');
  assert.deepEqual(Buffer.from(await output.arrayBuffer()), png);
  assert.equal(preview.status, 200);
  assert.equal(preview.headers.get('content-type'), 'image/gif');
  assert.deepEqual(Buffer.from(await preview.arrayBuffer()), gif);
  assert.equal((await fetch(`${fixtureUrl}/processed/${id}.png`, { method: 'HEAD' })).status, 200);
  assert.equal((await fetch(`${fixtureUrl}/previews/not-in-manifest.gif`)).status, 404);
  assert.equal((await fetch(`${fixtureUrl}/processed/${id}.txt`)).status, 404);
});
