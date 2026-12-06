#!/usr/bin/env node
// Player statistics report from the `runs` collection (see backend/src/db/runStore.js).
//
//   node tools/stats/report.js                 # all runs, write output/stats/report-<date>.md
//   node tools/stats/report.js --days 7        # last 7 days
//   node tools/stats/report.js --board normal   # one stored board: normal | pve (hard) | super-hard | hell | easy (historical) | pvp
//   node tools/stats/report.js --stdout        # print instead of writing a file
//   node tools/stats/report.js --from-jsonl backend/logs/play/index.jsonl   # local play logs, no DB
//
// MONGODB_URI comes from the environment or from a gitignored .env.local
// (repository root or backend/). The script only reads.
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '../..');
const rules = require(path.join(ROOT, 'frontend/src/gameRules'));
const { fromSummary } = require(path.join(ROOT, 'backend/src/db/runStore'));

const args = process.argv.slice(2);
const opt = name => { const i = args.indexOf(`--${name}`); return i >= 0 ? (args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : true) : null; };

function loadUri() {
  if (process.env.MONGODB_URI) return process.env.MONGODB_URI;
  for (const f of [path.join(ROOT, '.env.local'), path.join(ROOT, 'backend/.env.local')]) {
    if (!fs.existsSync(f)) continue;
    const m = fs.readFileSync(f, 'utf8').match(/^\s*MONGODB_URI\s*=\s*["']?([^"'\r\n]+)/m);
    if (m) return m[1].trim();
  }
  return null;
}

async function loadRuns({ days, board }) {
  const since = days ? new Date(Date.now() - days * 86400000) : null;
  const jsonl = opt('from-jsonl');
  let rows;
  if (jsonl) {
    rows = fs.readFileSync(path.resolve(jsonl), 'utf8').split('\n').filter(Boolean).map(l => fromSummary(JSON.parse(l)));
  } else {
    const uri = loadUri();
    if (!uri) throw new Error('MONGODB_URI가 없습니다. 환경 변수나 .env.local에 넣어 주세요.');
    const mongoose = require(path.join(ROOT, 'backend/node_modules/mongoose'));
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 15000 });
    const q = {};
    if (since) q.endedAt = { $gte: since };
    if (board) q.board = board;
    rows = await mongoose.connection.db.collection('runs').find(q).toArray();
    for (const run of rows) run.score = run.scoreBeforeReset ?? run.score;
    await mongoose.disconnect();
  }
  return rows.filter(r => r && (!since || new Date(r.endedAt) >= since) && (!board || r.board === board));
}

// ---------- helpers ----------
const names = new Map([...rules.AUGMENTS, ...rules.SKILLS, ...rules.SPELLS].map(x => [x.id, x.name]));
const label = id => (names.has(id) ? `${names.get(id)} (\`${id}\`)` : `\`${id}\``);
const n = v => Number(v) || 0;
const avg = xs => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
const median = xs => { if (!xs.length) return 0; const s = [...xs].sort((a, b) => a - b), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const pct = (a, b) => (b ? `${(a / b * 100).toFixed(1)}%` : '-');
const fmt = (v, d = 0) => Number(v).toLocaleString('ko-KR', { maximumFractionDigits: d, minimumFractionDigits: d });
const clock = sec => { const s = Math.round(n(sec)), h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), r = s % 60; return `${h ? `${h}:` : ''}${String(m).padStart(h ? 2 : 1, '0')}:${String(r).padStart(2, '0')}`; };
const table = (head, rows) => rows.length
  ? [`| ${head.join(' | ')} |`, `| ${head.map(() => '---').join(' | ')} |`, ...rows.map(r => `| ${r.join(' | ')} |`)].join('\n')
  : '_데이터 없음_';
const countBy = (xs, key) => { const m = new Map(); for (const x of xs) { const k = key(x); m.set(k, (m.get(k) || 0) + 1); } return m; };
const BOARD_NAME = { normal: '일반', pve: '하드', 'super-hard': '슈퍼하드', hell: '지옥', easy: '이전 쫄보 모드', pvp: 'PvP' };
const PVE_BOARDS = ['normal', 'pve', 'super-hard', 'hell', 'easy'];

function report(runs, { days, board }) {
  const out = [];
  const title = `# 플레이어 통계 (${new Date().toISOString().slice(0, 10)})`;
  const scope = [days ? `최근 ${days}일` : '전체 기간', board ? BOARD_NAME[board] : '모든 보드'].join(' · ');
  out.push(title, '', `범위: ${scope} · 판 ${fmt(runs.length)}개 · 플레이어(이름 기준) ${fmt(new Set(runs.map(r => r.name)).size)}명`);
  if (!runs.length) return out.join('\n') + '\n';
  const first = runs.reduce((a, r) => (new Date(r.endedAt) < a ? new Date(r.endedAt) : a), new Date());
  out.push(`기록 시작: ${first.toISOString().slice(0, 16).replace('T', ' ')} UTC`, '');

  out.push('## 보드별 요약', '', table(
    ['보드', '판', '점수 평균', '점수 중앙값', '최고 점수', '시간 평균', '시간 중앙값', '위협 평균', '최고 위협', '레벨 평균', '사망 비율', '보스 처치/판'],
    Object.keys(BOARD_NAME).map(b => {
      const rs = runs.filter(r => r.board === b);
      if (!rs.length) return null;
      return [BOARD_NAME[b], fmt(rs.length), fmt(avg(rs.map(r => n(r.score)))), fmt(median(rs.map(r => n(r.score)))), fmt(Math.max(...rs.map(r => n(r.score)))),
        clock(avg(rs.map(r => n(r.durationSec)))), clock(median(rs.map(r => n(r.durationSec)))), fmt(avg(rs.map(r => n(r.peakThreat))), 1), fmt(Math.max(...rs.map(r => n(r.peakThreat)))),
        fmt(avg(rs.map(r => n(r.lv))), 1), pct(rs.filter(r => r.died).length, rs.length), fmt(avg(rs.map(r => n(r.bosses))), 2)];
    }).filter(Boolean)), '');

  out.push('## 판이 끝난 이유', '', table(['이유', '판', '비율'],
    [...countBy(runs, r => r.reason || '?')].sort((a, b) => b[1] - a[1]).map(([k, c]) => [k, fmt(c), pct(c, runs.length)])), '',
  '_death = 사망, kill/delete = 직접 종료, disconnect = 창 닫음/끊김, shutdown = 서버 재시작(배포)._', '');

  const pveRuns = runs.filter(r => r.board !== 'pvp');
  const deaths = pveRuns.filter(r => r.died);
  out.push('## PvE: 죽은 위협도', '', table(['위협도', '사망', '사망 중 비율'],
    [...countBy(deaths, r => n(r.peakThreat))].sort((a, b) => a[0] - b[0]).map(([k, c]) => [k, fmt(c), pct(c, deaths.length)])), '');

  const bySource = new Map();
  for (const r of deaths) for (const [k, v] of Object.entries((r.stats && r.stats.takenBySource) || {})) bySource.set(k, (bySource.get(k) || 0) + n(v));
  const totalTaken = [...bySource.values()].reduce((a, b) => a + b, 0);
  out.push('## PvE: 죽은 판에서 받은 피해 출처', '', table(['출처', '피해 합계', '비율'],
    [...bySource].sort((a, b) => b[1] - a[1]).slice(0, 15).map(([k, v]) => [`\`${k}\``, fmt(v), pct(v, totalTaken)])), '');

  // Augments: pick rate and how picking runs scored relative to their board average.
  const boardAvg = Object.fromEntries(PVE_BOARDS.map(b => [b, avg(pveRuns.filter(r => r.board === b).map(r => n(r.score)))]));
  const aug = new Map();
  for (const r of pveRuns) for (const id of new Set(r.augments || [])) {
    const a = aug.get(id) || { runs: 0, rel: [], threat: [] };
    a.runs++; a.rel.push(boardAvg[r.board] ? n(r.score) / boardAvg[r.board] : 1); a.threat.push(n(r.peakThreat));
    aug.set(id, a);
  }
  const augRows = [...aug].map(([id, a]) => [id, a.runs, avg(a.rel), avg(a.threat)]);
  const tier = id => { const x = rules.AUGMENTS.find(y => y.id === id); return x ? x.tier : '?'; };
  out.push('## PvE: 증강 픽률', '', '_점수 지수 = 그 증강을 고른 판의 점수 ÷ 같은 보드 평균 점수 (1.00이 평균). 오래 산 판일수록 증강을 많이 고르므로 지수가 높게 나오는 경향이 있습니다. 판 수가 적으면 믿기 어렵습니다._', '');
  out.push('### 많이 고른 증강', '', table(['증강', '등급', '고른 판', '픽률', '점수 지수', '평균 위협'],
    augRows.sort((a, b) => b[1] - a[1]).slice(0, 20).map(([id, c, rel, th]) => [label(id), tier(id), fmt(c), pct(c, pveRuns.length), rel.toFixed(2), fmt(th, 1)])), '');
  const solid = augRows.filter(r => r[1] >= Math.max(3, Math.ceil(pveRuns.length * 0.03)));
  out.push('### 점수 지수 높은 증강 (3판 이상)', '', table(['증강', '고른 판', '점수 지수'],
    [...solid].sort((a, b) => b[2] - a[2]).slice(0, 10).map(([id, c, rel]) => [label(id), fmt(c), rel.toFixed(2)])), '');
  out.push('### 점수 지수 낮은 증강 (3판 이상)', '', table(['증강', '고른 판', '점수 지수'],
    [...solid].sort((a, b) => a[2] - b[2]).slice(0, 10).map(([id, c, rel]) => [label(id), fmt(c), rel.toFixed(2)])), '');
  const never = rules.AUGMENTS.filter(a => !aug.has(a.id));
  out.push(`### 한 번도 안 고른 증강: ${never.length}개`, '', never.length ? never.map(a => `${a.name}`).join(', ') : '_없음_', '');

  const skill = new Map();
  for (const r of runs) for (const id of r.loadout || []) { const s = skill.get(id) || { runs: 0, score: [] }; s.runs++; s.score.push(n(r.score)); skill.set(id, s); }
  out.push('## 스킬 사용 (로드아웃)', '', table(['스킬', '판', '사용률', '점수 평균'],
    [...skill].sort((a, b) => b[1].runs - a[1].runs).map(([id, s]) => [label(id), fmt(s.runs), pct(s.runs, runs.length), fmt(avg(s.score))])), '');
  const combos = countBy(runs.filter(r => (r.loadout || []).length), r => (r.loadout || []).map(id => names.get(id) || id).join(' / '));
  out.push('### 많이 쓴 로드아웃 조합', '', table(['조합', '판'], [...combos].sort((a, b) => b[1] - a[1]).slice(0, 10).map(([k, c]) => [k, fmt(c)])), '');

  const spellCast = new Map(), spellPick = new Map();
  for (const r of runs) {
    for (const id of r.spells || []) spellPick.set(id, (spellPick.get(id) || 0) + 1);
    for (const [id, c] of Object.entries((r.stats && r.stats.spellsCast) || {})) spellCast.set(id, (spellCast.get(id) || 0) + n(c));
  }
  out.push('## 주문', '', table(['주문', '장착한 판', '시전 합계', '판당 시전'],
    [...spellPick].sort((a, b) => b[1] - a[1]).map(([id, c]) => [label(id), fmt(c), fmt(spellCast.get(id) || 0), fmt((spellCast.get(id) || 0) / c, 1)])), '');

  const day = countBy(runs, r => new Date(new Date(r.endedAt).getTime() + 9 * 3600000).toISOString().slice(0, 10));
  out.push('## 날짜별 판 수 (KST)', '', table(['날짜', '판', '플레이어'],
    [...day].sort((a, b) => a[0].localeCompare(b[0])).slice(-31).map(([d, c]) => [d, fmt(c), fmt(new Set(runs.filter(r => new Date(new Date(r.endedAt).getTime() + 9 * 3600000).toISOString().slice(0, 10) === d).map(r => r.name)).size)])), '');

  const players = new Map();
  for (const r of runs) { const p = players.get(r.name) || { runs: 0, best: 0, time: 0 }; p.runs++; p.best = Math.max(p.best, n(r.score)); p.time += n(r.durationSec); players.set(r.name, p); }
  out.push('## 많이 한 플레이어', '', table(['이름', '판', '총 플레이', '최고 점수'],
    [...players].sort((a, b) => b[1].runs - a[1].runs).slice(0, 15).map(([k, p]) => [k, fmt(p.runs), clock(p.time), fmt(p.best)])), '');

  for (const b of Object.keys(BOARD_NAME)) {
    const top = runs.filter(r => r.board === b).sort((x, y) => n(y.score) - n(x.score)).slice(0, 10);
    if (!top.length) continue;
    out.push(`## ${BOARD_NAME[b]} 상위 10판`, '', table(['#', '이름', '점수', '위협', 'Lv', '시간', '보스', '증강'],
      top.map((r, i) => [i + 1, r.name, fmt(r.score), r.peakThreat, r.lv, clock(r.durationSec), n(r.bosses), (r.augments || []).length])), '');
  }
  return out.join('\n') + '\n';
}

(async () => {
  const days = opt('days') ? Number(opt('days')) : null;
  const board = Object.keys(BOARD_NAME).includes(opt('board')) ? opt('board') : null;
  const runs = await loadRuns({ days, board });
  const md = report(runs, { days, board });
  if (opt('stdout')) { process.stdout.write(md); return; }
  const file = typeof opt('out') === 'string' ? path.resolve(opt('out'))
    : path.join(ROOT, 'output/stats', `report-${new Date().toISOString().slice(0, 10)}.md`);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, md);
  console.log(`${runs.length}판 → ${path.relative(process.cwd(), file)}`);
})().catch(err => { console.error('통계 실패:', err.message); process.exit(1); });
