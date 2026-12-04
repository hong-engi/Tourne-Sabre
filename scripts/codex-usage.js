const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const readline = require('node:readline');
const { parseArgs } = require('node:util');

const ROOT = fs.realpathSync(path.join(__dirname, '..'));
const codexLogHome = process.env.CODEX_HOME || path.join(os.homedir(), '.codex');
const DAY = 24 * 60 * 60 * 1000;
const USAGE = 'node scripts/codex-usage.js [--since <ISO date with offset>] [--until <ISO date with offset>] [--limit <0–50>]';
const format = new Intl.NumberFormat('ko-KR');

function parseDate(value, fallback) {
  if (value === undefined) return fallback;
  const timestamp = Date.parse(value);
  if (!/(?:Z|[+-]\d{2}:\d{2})$/.test(value) || !Number.isFinite(timestamp)) {
    throw new Error('시각에는 시간대를 붙이세요. 예시 2026-12-05T00:00:00+09:00');
  }
  return timestamp;
}

function* rollouts(directory, since) {
  if (!fs.existsSync(directory)) return;
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const filename = path.join(directory, entry.name);
    if (entry.isDirectory()) yield* rollouts(filename, since);
    if (entry.isFile() && /^rollout-.*\.jsonl$/.test(entry.name) && fs.statSync(filename).mtimeMs >= since) {
      yield filename;
    }
  }
}

function isProjectDirectory(cwd) {
  if (typeof cwd !== 'string') return false;
  const relative = path.relative(ROOT, path.resolve(cwd));
  return relative !== '..' && !relative.startsWith('..' + path.sep) && !path.isAbsolute(relative);
}

function summarize(records) {
  const counts = { calls: 0, cached: 0, uncached: 0, output: 0, compacted: 0 };
  for (const { usage } of records) {
    if (!usage) {
      counts.compacted++;
      continue;
    }
    counts.calls++;
    counts.cached += usage.cached_input_tokens || 0;
    counts.uncached += usage.input_tokens - (usage.cached_input_tokens || 0);
    counts.output += usage.output_tokens || 0;
  }
  return counts;
}

async function collect({ since, until }) {
  const records = new Map();
  let invalidLines = 0;
  for (const directory of ['sessions', 'archived_sessions']) {
    for (const filename of rollouts(path.join(codexLogHome, directory), since)) {
      const input = fs.createReadStream(filename, { encoding: 'utf8' });
      const lines = readline.createInterface({ input, crlfDelay: Infinity });
      let meta;
      let activeTurn;
      const rootTurns = new Map();
      try {
        for await (const line of lines) {
          if (!line) continue;
          let event;
          try {
            event = JSON.parse(line);
          } catch (error) {
            if (!(error instanceof SyntaxError)) throw error;
            invalidLines++;
            if (!meta) break;
            continue;
          }
          const { type, payload, timestamp } = event;
          if (!meta) {
            if (type !== 'session_meta' || !isProjectDirectory(payload?.cwd)) break;
            meta = payload;
            continue;
          }
          if (type === 'event_msg' && payload?.type === 'task_started') {
            activeTurn = payload.root_turn_id || payload.turn_id;
            rootTurns.set(payload.turn_id, activeTurn);
          }
          if (type !== 'token_usage_record' && type !== 'compacted') continue;
          const time = Date.parse(timestamp);
          if (!(time >= since && time < until)) continue;
          if (type === 'token_usage_record' && (payload?.thread_id !== meta.id || !Number.isFinite(payload.usage?.input_tokens))) continue;
          const turn = type === 'compacted'
            ? activeTurn
            : payload.root_turn_id || rootTurns.get(payload.turn_id) || payload.turn_id;
          const key = [meta.id, type, payload?.response_id || timestamp].join('/');
          const role = meta.thread_source || (meta.source?.subagent ? 'subagent' : 'user');
          records.set(key, { turn, role, usage: type === 'token_usage_record' ? payload.usage : null });
        }
      } finally {
        lines.close();
        input.destroy();
      }
    }
  }
  return { records: [...records.values()], invalidLines };
}

function groupBy(records, field) {
  const groups = new Map();
  for (const record of records) {
    const key = record[field] || 'unknown';
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(record);
  }
  return [...groups].map(([key, group]) => [key, summarize(group)]);
}

function printRow(label, counts) {
  const values = Object.values(counts).map(value => format.format(value));
  console.log([label, ...values].join('\t'));
}

async function main() {
  const { values } = parseArgs({ options: {
    since: { type: 'string' }, until: { type: 'string' }, limit: { type: 'string', default: '5' }, help: { type: 'boolean' },
  } });
  if (values.help) {
    console.log(USAGE);
    return;
  }
  const until = parseDate(values.until, Date.now());
  const since = parseDate(values.since, until - 7 * DAY);
  const limit = Number(values.limit);
  if (since >= until || !/^\d+$/.test(values.limit) || limit > 50) throw new Error('시각 범위와 --limit 값을 확인하세요.');
  const { records, invalidLines } = await collect({ since, until });
  console.log(`Codex 로컬 기록 · ${new Date(since).toISOString()} ~ ${new Date(until).toISOString()} (종료 시각 제외)`);
  if (!records.length) {
    console.log('이 저장소 경로에서 집계 가능한 사용량 기록이 없습니다.');
    return;
  }
  console.log('구분\t모델 응답\t캐시 입력\t미적중 입력\t출력\t압축 기록');
  printRow('전체', summarize(records));
  for (const [role, counts] of groupBy(records, 'role')) printRow(role, counts);
  if (limit) {
    console.log('\n원래 턴 ID · 미적중 입력+출력 순');
    const turns = groupBy(records.filter(record => record.turn), 'turn');
    turns.sort((a, b) => (b[1].uncached + b[1].output) - (a[1].uncached + a[1].output));
    for (const [turn, counts] of turns.slice(0, limit)) printRow(turn, counts);
  }
  if (invalidLines) console.log(`파싱하지 못한 JSONL 줄 ${format.format(invalidLines)}개`);
}

main().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
