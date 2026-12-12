'use strict';

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { originalPath, attachmentPath } = require('./originals');

const ROOT = path.resolve(__dirname, '../..');
const PLAN_DIR = path.join(ROOT, 'frontend/art-source/effect-image-plan');
const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.gif': 'image/gif',
  '.txt': 'text/plain; charset=utf-8'
};
const STATIC_FILES = new Map([
  ['/', path.join(__dirname, 'index.html')],
  ['/index.html', path.join(__dirname, 'index.html')],
  ['/blasts', path.join(__dirname, 'blasts.html')],
  ['/blasts.html', path.join(__dirname, 'blasts.html')],
  ['/blastFx.js', path.join(ROOT, 'frontend/src/blastFx.js')],
  ['/assets/05-bomb-explosion.png', path.join(ROOT, 'frontend/src/assets/pixel/effects/05-bomb-explosion.png')],
  ['/app.js', path.join(__dirname, 'app.js')],
  ['/style.css', path.join(__dirname, 'style.css')],
  ['/plan.md', path.join(ROOT, 'docs', 'EFFECT_IMAGE_PLAN.md')]
]);
const SAFE_ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

async function readProcessingRecords(planDir) {
  try {
    return JSON.parse(await fs.promises.readFile(path.join(planDir, 'processing-metadata.json'), 'utf8'));
  } catch (_error) {
    return {};
  }
}

function restoreProcessing(entry, records) {
  if (!entry || entry.processing) return entry;
  const catalog = records[entry.id]?.catalog;
  return catalog ? { ...entry, ...catalog } : entry;
}

function send(res, status, body, headers = {}) {
  res.writeHead(status, { 'X-Content-Type-Options': 'nosniff', ...headers });
  res.end(body);
}

function safeFileResponse(req, res, filePath, extraHeaders = {}) {
  fs.readFile(filePath, (error, bytes) => {
    if (error) {
      send(res, error.code === 'ENOENT' ? 404 : 500, 'Not found', { 'Content-Type': 'text/plain; charset=utf-8' });
      return;
    }
    res.writeHead(200, {
      'X-Content-Type-Options': 'nosniff',
      'Content-Type': MIME_TYPES[path.extname(filePath)] || 'application/octet-stream',
      'Content-Length': bytes.length,
      ...extraHeaders
    });
    res.end(req.method === 'HEAD' ? undefined : bytes);
  });
}

function createServer(options = {}) {
  const planDir = path.resolve(options.planDir || PLAN_DIR);
  const pixelDir = options.pixelDir;
  const server = http.createServer((req, res) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      send(res, 405, 'Method not allowed', { Allow: 'GET, HEAD', 'Content-Type': 'text/plain; charset=utf-8' });
      return;
    }

    let pathname;
    try {
      pathname = new URL(req.url, 'http://127.0.0.1').pathname;
    } catch (_error) {
      send(res, 400, 'Bad request');
      return;
    }

    if (pathname === '/api/items') {
      fs.readFile(path.join(planDir, 'manifest.json'), 'utf8', async (manifestError, raw) => {
        if (manifestError) {
          send(res, 500, 'Manifest unavailable', { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' });
          return;
        }
        let entries;
        try {
          entries = JSON.parse(raw);
          if (!Array.isArray(entries)) throw new Error('Manifest must be an array');
        } catch (_error) {
          send(res, 500, 'Invalid manifest', { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' });
          return;
        }
        const records = await readProcessingRecords(planDir);
        Promise.all(entries.map(async (rawEntry) => {
          const entry = restoreProcessing(rawEntry, records);
          const id = entry && entry.id;
          if (typeof id !== 'string' || !SAFE_ID.test(id) || entry.prompt !== `prompts/${id}.txt`) {
            return { ...entry, prompt_text: '' };
          }
          try {
            const prompt_text = await fs.promises.readFile(path.join(planDir, 'prompts', `${id}.txt`), 'utf8');
            return { ...entry, prompt_text };
          } catch (_error) {
            return { ...entry, prompt_text: '' };
          }
        })).then((items) => {
          const body = Buffer.from(JSON.stringify({ items }));
          res.writeHead(200, {
            'X-Content-Type-Options': 'nosniff',
            'Content-Type': 'application/json; charset=utf-8',
            'Content-Length': body.length,
            'Cache-Control': 'no-store'
          });
          res.end(req.method === 'HEAD' ? undefined : body);
        }).catch(() => send(res, 500, 'Unable to load items', { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' }));
      });
      return;
    }

    const refMatch = /^\/references\/([^/]+)\.png$/.exec(pathname);
    if (refMatch) {
      let id;
      try { id = decodeURIComponent(refMatch[1]); } catch (_error) { send(res, 404, 'Not found'); return; }
      if (!SAFE_ID.test(id)) { send(res, 404, 'Not found'); return; }
      fs.readFile(path.join(planDir, 'manifest.json'), 'utf8', (error, raw) => {
        if (error) { send(res, 500, 'Manifest unavailable'); return; }
        let item;
        try { item = JSON.parse(raw).find((entry) => entry.id === id && entry.reference === `references/${id}.png`); } catch (_error) { send(res, 500, 'Invalid manifest'); return; }
        if (!item) { send(res, 404, 'Not found'); return; }
        safeFileResponse(req, res, path.join(planDir, 'references', `${id}.png`), { 'Cache-Control': 'no-store' });
      });
      return;
    }

    const attachmentMatch = /^\/attachments\/([a-z0-9-]+)\/([1-9]\d?)\.png$/.exec(pathname);
    if (attachmentMatch) {
      const [, id, number] = attachmentMatch;
      fs.readFile(path.join(planDir, 'manifest.json'), 'utf8', (error, raw) => {
        if (error) { send(res, 500, 'Manifest unavailable'); return; }
        let item;
        try { item = JSON.parse(raw).find((entry) => entry.id === id); } catch (_error) { send(res, 500, 'Invalid manifest'); return; }
        const filePath = attachmentPath(item, Number(number) - 1, planDir);
        if (!filePath) { send(res, 404, 'Not found'); return; }
        safeFileResponse(req, res, filePath, { 'Cache-Control': 'no-store' });
      });
      return;
    }

    const originalMatch = /^\/originals\/([^/]+)\.png$/.exec(pathname);
    if (originalMatch) {
      let id;
      try { id = decodeURIComponent(originalMatch[1]); } catch (_error) { send(res, 404, 'Not found'); return; }
      if (!SAFE_ID.test(id)) { send(res, 404, 'Not found'); return; }
      fs.readFile(path.join(planDir, 'manifest.json'), 'utf8', (error, raw) => {
        if (error) { send(res, 500, 'Manifest unavailable'); return; }
        let item;
        try { item = JSON.parse(raw).find((entry) => entry.id === id); } catch (_error) { send(res, 500, 'Invalid manifest'); return; }
        const filePath = originalPath(item, planDir, pixelDir);
        if (!filePath) { send(res, 404, 'Not found'); return; }
        safeFileResponse(req, res, filePath, {
          'Cache-Control': 'no-store',
          'Content-Disposition': `inline; filename="${item.animation_source.split('/').pop()}"`
        });
      });
      return;
    }

    const processedMatch = /^\/(processed|previews)\/([^/]+)\.(png|gif)$/.exec(pathname);
    if (processedMatch) {
      const [, kind, encodedId, extension] = processedMatch;
      let id;
      try { id = decodeURIComponent(encodedId); } catch (_error) { send(res, 404, 'Not found'); return; }
      if (!SAFE_ID.test(id)) { send(res, 404, 'Not found'); return; }
      fs.readFile(path.join(planDir, 'manifest.json'), 'utf8', async (error, raw) => {
        if (error) { send(res, 500, 'Manifest unavailable'); return; }
        let item;
        try { item = JSON.parse(raw).find((entry) => entry.id === id); } catch (_error) { send(res, 500, 'Invalid manifest'); return; }
        if (item && !item.processing) item = restoreProcessing(item, await readProcessingRecords(planDir));
        const processing = item && item.processing;
        const expectedPath = kind === 'processed' ? `processed/${id}.png` : `previews/${id}.gif`;
        const expectedExtension = kind === 'processed' ? 'png' : 'gif';
        if (!processing || processing[kind === 'processed' ? 'output' : 'preview'] !== expectedPath || extension !== expectedExtension) {
          send(res, 404, 'Not found');
          return;
        }
        safeFileResponse(req, res, path.join(planDir, kind, `${id}.${extension}`), { 'Cache-Control': 'no-store' });
      });
      return;
    }

    const promptMatch = /^\/prompts\/([^/]+)\.txt$/.exec(pathname);
    if (promptMatch) {
      let id;
      try { id = decodeURIComponent(promptMatch[1]); } catch (_error) { send(res, 404, 'Not found'); return; }
      if (!SAFE_ID.test(id)) { send(res, 404, 'Not found'); return; }
      fs.readFile(path.join(planDir, 'manifest.json'), 'utf8', (error, raw) => {
        if (error) { send(res, 500, 'Manifest unavailable'); return; }
        let item;
        try { item = JSON.parse(raw).find((entry) => entry.id === id && entry.prompt === `prompts/${id}.txt`); } catch (_error) { send(res, 500, 'Invalid manifest'); return; }
        if (!item) { send(res, 404, 'Not found'); return; }
        safeFileResponse(req, res, path.join(planDir, 'prompts', `${id}.txt`), {
          'Cache-Control': 'no-store',
          'Content-Disposition': `attachment; filename="${id}.txt"`
        });
      });
      return;
    }

    const staticFile = STATIC_FILES.get(pathname);
    if (staticFile) {
      safeFileResponse(req, res, staticFile);
      return;
    }
    send(res, 404, 'Not found', { 'Content-Type': 'text/plain; charset=utf-8' });
  });
  return server;
}

if (require.main === module) {
  const port = Number(process.env.EFFECT_IMAGES_PORT) || 3003;
  createServer().listen(port, '127.0.0.1', () => {
    process.stdout.write(`Effect image planner: http://127.0.0.1:${port}\n`);
  });
}

module.exports = { createServer };
