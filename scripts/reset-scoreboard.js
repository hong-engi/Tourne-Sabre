#!/usr/bin/env node
const fs = require('fs');
const path = require('path');

const SERVICE = 'https://tourne-sabre-sg.onrender.com';
const DATABASE = 'tourne_sabre';
const BOARDS = { pve: '일반', hard: '하드', 'super-hard': '슈퍼하드', hell: '지옥', pvp: 'PvP' };
const LIMIT = 50;
const SORT = { score: -1, durationSec: 1, endedAt: 1 };
const ENV_FILE = path.join(__dirname, '../tools/stats/.env.local');
const USAGE = `사용법: node scripts/reset-scoreboard.js [--apply]
  옵션 없이 실행하면 초기화 대상만 확인합니다.
  --apply           일반·하드·슈퍼하드·지옥·PvP 점수를 보관하고 순위에서 내립니다.
  접속 설정          tools/stats/.env.local에 MONGODB_URI=운영_Atlas_URI`;

class ResetError extends Error {}

function loadUri() {
  const config = fs.existsSync(ENV_FILE) ? fs.readFileSync(ENV_FILE, 'utf8') : '';
  const value = config.match(/^[ \t]*MONGODB_URI[ \t]*=([^\r\n]*)/m)?.[1] || '';
  const uri = value.trim().replace(/^(['"])(.*)\1$/, '$2');
  if (!/^mongodb\+srv:\/\//i.test(uri)) {
    throw new ResetError('tools/stats/.env.local에 운영 Atlas의 mongodb+srv:// 연결 문자열을 설정하세요.');
  }
  return uri;
}

async function publicScores(board) {
  const url = `${SERVICE}/scores?board=${board}&limit=${LIMIT}`;
  const data = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(90000) })
    .then(response => response.ok ? response.json() : null)
    .catch(() => null);
  if (data?.board === board && data.storage === 'mongo' && Array.isArray(data.entries)) {
    return data.entries;
  }
  throw new ResetError(`Render에서 ${BOARDS[board]} 운영 점수판을 확인할 수 없습니다.`);
}

async function verifyTarget(runs, storage) {
  for (const board of Object.keys(BOARDS)) {
    const [published, stored] = await Promise.all([
      publicScores(board),
      runs.find({ board: storage[board], score: { $gt: 0 } }).sort(SORT).limit(LIMIT).project({ score: 1 }).toArray(),
    ]);
    const scores = new Map(stored.map(run => [String(run._id), run.score]));
    if (published.length !== scores.size || published.some(run => scores.get(run.id) !== run.score)) {
      throw new ResetError(`${BOARDS[board]} 점수판과 Atlas 기록이 다릅니다. 운영 DB 설정을 확인한 뒤 다시 실행하세요.`);
    }
  }
}

async function resetScores(runs, storage, apply) {
  const cutoff = new Date();
  const filter = {
    board: { $in: Object.keys(BOARDS).map(board => storage[board]) },
    score: { $gt: 0 },
    $or: [{ endedAt: { $lte: cutoff } }, { endedAt: null }],
  };
  await verifyTarget(runs, storage);
  const byBoard = await runs.aggregate([{ $match: filter }, { $group: { _id: '$board', count: { $sum: 1 } } }]).toArray();
  const counts = new Map(byBoard.map(row => [row._id, row.count]));
  console.log(Object.entries(BOARDS).map(([board, label]) => `${label} ${counts.get(storage[board]) || 0}건`).join(' · '));
  if (!byBoard.length) {
    console.log('초기화할 기존 점수가 없습니다.');
    return;
  }
  if (!apply) {
    console.log('미리보기입니다. 초기화하려면 --apply를 붙여 다시 실행하세요.');
    return;
  }

  let modifiedCount;
  try {
    ({ modifiedCount } = await runs.updateMany(filter, [
      { $set: { scoreBeforeReset: { $ifNull: ['$scoreBeforeReset', '$score'] }, score: 0 } },
    ], { writeConcern: { w: 'majority' } }));
  } catch {
    throw new ResetError('DB 업데이트가 완료됐는지 확인할 수 없습니다. 미리보기로 남은 기록을 확인하세요.');
  }
  console.log(`기존 점수 ${modifiedCount}건을 보관했습니다.`);
  const [remaining, published] = await Promise.all([
    runs.countDocuments(filter),
    Promise.all(Object.keys(BOARDS).map(publicScores)),
  ]);
  if (remaining || published.flat().some(run => !run.endedAt || !(new Date(run.endedAt) > cutoff))) {
    throw new ResetError('초기화 대상이 순위에 남아 있습니다. 미리보기로 남은 기록을 확인하세요.');
  }
  console.log('Render에서 기존 순위가 내려간 것을 확인했습니다. 실행 중 끝난 새 런의 점수는 유지됩니다.');
}

async function main(args) {
  if (args.length === 1 && ['--help', '-h'].includes(args[0])) {
    console.log(USAGE);
    return;
  }
  if (args.length > 1 || (args.length === 1 && args[0] !== '--apply')) {
    console.error(USAGE);
    process.exitCode = 1;
    return;
  }

  const uri = loadUri();
  let mongoose;
  try {
    mongoose = require('../backend/node_modules/mongoose');
  } catch {
    throw new ResetError('먼저 저장소 루트에서 npm ci --prefix backend를 실행하세요.');
  }
  try {
    try {
      await mongoose.connect(uri, { serverSelectionTimeoutMS: 15000 });
    } catch {
      throw new ResetError('Atlas에 연결할 수 없습니다. URI, DB 권한, Atlas 네트워크 접근 설정을 확인하세요.');
    }
    const db = mongoose.connection.db;
    if (db.databaseName !== DATABASE) throw new ResetError(`Atlas URI가 ${DATABASE} DB를 가리켜야 합니다.`);
    const { BOARD_STORAGE } = require('../backend/src/db/runStore');
    await resetScores(db.collection('runs'), BOARD_STORAGE, args[0] === '--apply');
  } finally {
    await mongoose.disconnect();
  }
}

main(process.argv.slice(2)).catch(error => {
  const message = error instanceof ResetError
    ? error.message
    : '점수판을 처리하지 못했습니다. 미리보기로 상태를 확인하세요.';
  console.error(message);
  process.exitCode = 1;
});
