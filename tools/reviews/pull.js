#!/usr/bin/env node
// Pulls player reviews from the Atlas `reviews` collection (backend/src/db/reviewStore.js)
// into tools/reviews/reviews.json (gitignored: player text and deviceId stay local).
//
//   node tools/reviews/pull.js                  # new reviews only (status 'new')
//   node tools/reviews/pull.js --all            # every review, including already read
//   node tools/reviews/pull.js --since <ISO>    # only reviews created at/after that time
//   node tools/reviews/pull.js --mark-read      # then set status 'read' in Atlas for the fetched ones
//
// MONGODB_URI comes from the environment or a gitignored .env.local (same lookup as tools/stats/report.js).
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '../..');
const OUT = path.join(__dirname, 'reviews.json');
const args = process.argv.slice(2);
const flag = name => args.includes(`--${name}`);
const opt = name => { const i = args.indexOf(`--${name}`); return i >= 0 && args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : null; };

function loadUri() {
  if (process.env.MONGODB_URI) return process.env.MONGODB_URI;
  for (const f of [path.join(ROOT, '.env.local'), path.join(ROOT, 'backend/.env.local'), path.join(ROOT, 'tools/stats/.env.local')]) {
    if (!fs.existsSync(f)) continue;
    const m = fs.readFileSync(f, 'utf8').match(/^\s*MONGODB_URI\s*=\s*["']?([^"'\r\n]+)/m);
    if (m) return m[1].trim();
  }
  return null;
}

function readLocal() {
  try { return JSON.parse(fs.readFileSync(OUT, 'utf8')); }
  catch (e) { if (e.code === 'ENOENT') return []; throw e; }
}

async function main() {
  const uri = loadUri();
  if (!uri) throw new Error('MONGODB_URI가 없습니다. 환경 변수나 .env.local에 넣어 주세요.');
  let since = null;
  if (opt('since')) {
    since = new Date(opt('since'));
    if (Number.isNaN(since.getTime())) throw new Error('--since 값이 올바른 날짜가 아닙니다.');
  }
  const mongoose = require(path.join(ROOT, 'backend/node_modules/mongoose'));
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 15000 });
  try {
    const col = mongoose.connection.collection('reviews');
    const query = {};
    if (!flag('all')) query.status = 'new';
    if (since) query.createdAt = { $gte: since };
    const docs = await col.find(query).sort({ createdAt: -1 }).toArray();

    // Merge by id; keep a locally edited status unless Atlas has a newer one.
    const byId = new Map(readLocal().map(r => [r.id, r]));
    for (const d of docs) {
      byId.set(String(d._id), {
        id: String(d._id), text: d.text, category: d.category, nickname: d.nickname || '',
        deviceId: d.deviceId, version: d.version || '', run: d.run || null,
        createdAt: d.createdAt instanceof Date ? d.createdAt.toISOString() : d.createdAt,
        status: d.status || 'new',
      });
    }
    const merged = [...byId.values()].sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
    fs.writeFileSync(OUT, JSON.stringify(merged, null, 2) + '\n');

    if (flag('mark-read') && docs.length) {
      await col.updateMany({ _id: { $in: docs.map(d => d._id) }, status: 'new' }, { $set: { status: 'read' } });
    }

    const counts = {};
    for (const d of docs) counts[d.category] = (counts[d.category] || 0) + 1;
    console.log(`가져온 리뷰 ${docs.length}건 (${Object.entries(counts).map(([k, v]) => `${k} ${v}`).join(', ') || '없음'}) -> ${path.relative(ROOT, OUT)} (총 ${merged.length}건)`);
    for (const d of docs) {
      const run = d.run ? ` [Lv${d.run.lv ?? '?'} ${d.run.survivalSeconds ?? '?'}s ${d.run.difficulty || ''}]` : '';
      console.log(`\n- ${d.createdAt instanceof Date ? d.createdAt.toISOString() : d.createdAt} (${d.category}) ${d.nickname || '익명'} v${d.version || '?'}${run}\n  ${String(d.text).replace(/\s+/g, ' ')}`);
    }
    if (flag('mark-read') && docs.length) console.log(`\nAtlas에서 ${docs.length}건을 read로 표시했습니다.`);
  } finally {
    await mongoose.disconnect();
  }
}

main().catch(e => { console.error(e.message); process.exit(1); });
