#!/usr/bin/env node
// Lists every memo still waiting for work, across all memo sources, so a
// "메모 확인" pass cannot silently skip one of them. Read-only.
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..', '..');
const full = process.argv.includes('--full');

function readJson(rel, fallback) {
  try { return JSON.parse(fs.readFileSync(path.join(ROOT, rel), 'utf8')); }
  catch (e) { return e.code === 'ENOENT' ? fallback : { __error: e.message }; }
}

function readJsonl(rel) {
  try {
    return fs.readFileSync(path.join(ROOT, rel), 'utf8')
      .split('\n').filter(Boolean)
      .map((line) => { try { return JSON.parse(line); } catch { return null; } })
      .filter(Boolean);
  } catch (e) { return []; }
}

const clip = (s, n = 160) => {
  const t = String(s || '').replace(/\s+/g, ' ').trim();
  return full || t.length <= n ? t : t.slice(0, n) + '…';
};

const sections = [];

const handled = new Map(readJsonl('backend/logs/play/memos.handled.jsonl').map((h) => [h.at, h.status]));
const play = readJsonl('backend/logs/play/memos.jsonl')
  .filter((m) => !['done', 'skipped'].includes(handled.get(m.at)));
sections.push({
  title: '플레이 메모 — backend/logs/play/memos.jsonl',
  items: play.map((m) => `[${m.at}] ${handled.get(m.at) ? `(${handled.get(m.at)}) ` : ''}${clip(m.text)}${m.screenshot ? ` 📷 ${m.screenshot}` : ''}${m.pickedAugments && m.pickedAugments.length ? ` [선택 증강: ${m.pickedAugments.join(', ')}]` : ''}`),
});

const enemy = readJson('ENEMY_NOTES.json', {});
sections.push({
  title: 'Lab 몬스터 메모 — ENEMY_NOTES.json',
  error: enemy.__error,
  items: enemy.__error ? [] : Object.entries(enemy)
    .filter(([, v]) => v && String(v.text || '').trim())
    .map(([id, v]) => `${id} [${v.status || '?'}] ${clip(v.text)}`),
});

const feedback = readJson('tools/feedback/feedback.json', {});
sections.push({
  title: 'Lab 스킬/주문/증강 피드백 — tools/feedback/feedback.json',
  error: feedback.__error,
  items: feedback.__error ? [] : Object.entries(feedback)
    .filter(([, v]) => v && String(v.text || '').trim())
    .map(([id, v]) => `${id}: ${clip(v.text)}`),
});

const ideas = readJson('LAB_IDEAS.json', []);
sections.push({
  title: 'Lab 새 아이디어 — LAB_IDEAS.json',
  error: ideas.__error,
  items: Array.isArray(ideas) ? ideas.map((i) => `[${i.tab}] ${clip(i.text)}`) : [],
});

const drafts = readJson('AUGMENT_IDEAS.json', []);
const isTarget = (d) => d.reviewed === true || d.status === 'apply';
sections.push({
  title: '증강 아이디어 초안 — AUGMENT_IDEAS.json (열람 완료·적용 요청 = 구현 대상)',
  error: drafts.__error,
  items: Array.isArray(drafts) ? drafts.filter(isTarget).map((d) =>
    `#${d.id} ${d.name} [${d.tier || '등급 없음'}/${d.status || 'review'}${d.reviewed ? '/열람' : ''}] ${clip(d.effect)}${d.feedback ? `\n      ↳ 피드백: ${clip(d.feedback)}` : ''}`) : [],
});
sections.push({
  title: '증강 아이디어 초안 — 미열람인데 피드백(질문)이 있는 항목 (답만 하고 문구는 보존)',
  items: Array.isArray(drafts) ? drafts.filter((d) => !isTarget(d) && String(d.feedback || '').trim())
    .map((d) => `#${d.id} ${d.name} [${d.status || 'review'}] ↳ ${clip(d.feedback)}`) : [],
});

// Player reviews pulled with `node tools/reviews/pull.js` (gitignored); status 'new' = unread.
const reviews = readJson('tools/reviews/reviews.json', []);
sections.push({
  title: '플레이어 리뷰 — tools/reviews/reviews.json (먼저 `node tools/reviews/pull.js`)',
  error: reviews.__error,
  items: Array.isArray(reviews) ? reviews.filter((r) => (r.status || 'new') === 'new').map((r) =>
    `[${r.createdAt}] (${r.category}) ${r.nickname || '익명'} v${r.version || '?'}${r.run ? ` Lv${r.run.lv ?? '?'}` : ''}: ${clip(r.text)}`) : [],
});

let total = 0;
for (const s of sections) {
  total += s.items.length;
  console.log(`\n## ${s.title}: ${s.error ? `읽기 실패 (${s.error})` : `${s.items.length}건`}`);
  for (const line of s.items) console.log(`  - ${line}`);
}
console.log(`\n총 ${total}건${full ? '' : ' (긴 글은 잘림, 전체는 --full)'}`);
