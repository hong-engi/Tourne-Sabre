#!/usr/bin/env node
// Player-facing description audit: lists every skill, spell, augment, synergy tier, origin, 성흔 node,
// contract, skin and armor description and checks keyword links, markup and (with --impl) whether the
// augment has any behavior code. Writes docs/DESCRIPTION_AUDIT_ENTRIES.md (or prints a summary with --summary).
// usage: node tools/desc-audit/audit.js [--impl] [--summary]
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '../..');
const SRC = path.join(ROOT, 'frontend/src');
const r = require(path.join(SRC, 'gameRules'));
const m = require(path.join(SRC, 'metaTree'));
const args = process.argv.slice(2);

const ICONS = ['atk', 'sword', 'damage', 'damage_minus', 'hp', 'shield', 'guard', 'def', 'cd', 'crit', 'swordCrit', 'critDmg', 'speed', 'slow', 'spin', 'len', 'range'];
// The word a value-less icon stands for in a sentence (DescriptionText NOUN_LABEL + icon labels).
const NOUN = { hp: '체력', crit: '치명타', swordCrit: '검 치명타 확률', cd: '재사용 대기시간', shield: '보호막', range: '범위', len: '검 길이', spin: '회전 속도', speed: '이동 속도', def: '받는 피해', critDmg: '치명타 피해', atk: '공격력', sword: '검 피해', damage: '피해', guard: '받는 피해 감소', slow: '둔화', damage_minus: '주는 피해 감소' };
const hasBatchim = w => { const c = w.charCodeAt(w.length - 1); return c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28 !== 0; };
// Same token grammar as DescriptionText.js TOKEN_RE.
const TOKEN_RE = /(\{detail=(?:[^{}]|\{[a-zA-Z0-9_]+(?:=[^{}]*)?\})+\}|\(\{[a-zA-Z0-9_]+(?:=[^}]*)?\}\)|\{\([a-zA-Z0-9_]+(?:=[^)]*)?\)\}|\{[a-zA-Z0-9_]+(?:=[^}]*)?\})/g;
const QUOTE_RE = /['‘]([^'‘’\n]+)['’]/g;
// Phrases that contain a skill name but mean something else.
const NOT_REFS = ['발도 돌진', '동안 탈진', '반대편에 거대 검', '부메랑 검기', '미니 검 포탑', '미니 부메랑', '작은 검벽'];

const kitIds = new Set(r.SKILLS.concat(r.SPELLS).map(s => s.id));
const dead = a => r.RETIRED.has(a.id) || (a.requires && [].concat(a.requires).every(x => !kitIds.has(x))) || (a.requiresAll && a.requiresAll.some(x => !kitIds.has(x)));
const refNames = new Map();
for (const list of [r.SKILLS, r.SPELLS, r.AUGMENTS.filter(a => !a.learn)]) for (const d of list) if (!refNames.has(d.name)) refNames.set(d.name, d);
const skillNames = r.SKILLS.concat(r.SPELLS).map(s => s.name).filter(n => n !== '회복');
const augById = new Map(r.AUGMENTS.map(a => [a.id, a]));
const synIds = new Set(r.SYNERGIES.map(s => s.id));

function entries() {
  const out = [];
  const add = (kind, d, extra) => out.push(Object.assign({ kind, id: d.id, name: d.name, description: d.description }, extra || {}));
  for (const s of r.SKILLS) add('스킬', s);
  for (const s of r.SPELLS) add('주문', s);
  for (const a of r.AUGMENTS) add(a.learn ? '습득' : '증강', a, { tier: a.tier, dead: dead(a), synergies: a.synergies });
  for (const s of r.SYNERGIES) (s.effects || []).forEach(e => out.push({ kind: '시너지', id: `${s.id}@${e.count}`, name: `${s.name} ${e.count}`, description: e.description }));
  for (const o of Object.values(r.ORIGIN_BLESSINGS)) add('기원', o);
  for (const n of m.META_NODES) add('성흔', n);
  for (const c of m.META_CONTRACTS) add('계약', c);
  for (const s of m.META_SKINS) add('스킨', s);
  for (const s of m.META_ARMORS) add('갑옷', s);
  return out;
}

function check(e) {
  const out = [];
  const add = (code, msg) => out.push(`${code} ${msg}`);
  const d = String(e.description || '');
  if (!d.trim()) { if (e.kind !== '성흔') add('EMPTY', '설명 없음'); return out; }
  const rest = d.replace(TOKEN_RE, '');
  if (/[{}]/.test(rest)) add('M-RAW', `날것으로 보이는 마크업 "${rest.match(/.{0,12}[{}].{0,12}/)[0]}"`);
  for (const t of d.matchAll(TOKEN_RE)) {
    const tok = t[0];
    if (tok.startsWith('{detail=')) continue;
    const before = d.slice(0, t.index), after = d.slice(t.index + tok.length);
    const inner = tok.replace(/^\(?\{\(?/, '').replace(/\)?\}\)?$/, '');
    const eq = inner.indexOf('=');
    const id = eq >= 0 ? inner.slice(0, eq) : inner;
    const val = eq >= 0 ? inner.slice(eq + 1).trim() : '';
    if (id === 'text') continue;
    if (!ICONS.includes(id)) { add('M-UNKNOWN', `없는 토큰 ${tok}`); continue; }
    const parens = /^\(\{|^\{\(/.test(tok);
    const lineCd = id === 'cd' && /(^|\n)$/.test(before) && /^\s*(\n|$)/.test(after);
    if (!parens && !lineCd && /^\s*(\.|\n|$)/.test(after)) add('M-END', `문장이 토큰으로 끝남 "${before.slice(-10)}${tok}"`);
    const pm = after.match(/^(을|를|이|가|은|는|과|와|으로|로)/);
    if (pm) {
      const p = pm[1];
      if (val && ['을', '이', '은', '과', '으로'].includes(p)) add('M-PARTICLE', `수치 뒤 조사 '${p}' "${tok}${p}"`);
      if (!val) {
        const b = hasBatchim(NOUN[id]);
        const ok = { 을: b, 를: !b, 이: b, 가: !b, 은: b, 는: !b, 과: b, 와: !b, 으로: b, 로: !b }[p];
        if (!ok) add('M-PARTICLE', `아이콘(${NOUN[id]}) 뒤 조사 '${p}'`);
      }
    }
    if (!val && !parens && id !== 'range') add('I-NOUN', `값 없는 아이콘이 '${NOUN[id]}' 낱말을 대신함`);
    if (val) {
      const signed = /^[+-]/.test(val);
      const midCd = id === 'cd' && /재사용 대기시간이\s*$/.test(before);
      if (lineCd && !/^-/.test(val) && /%$/.test(val)) add('M-SIGN', `줄 끝 재사용 대기시간 감소에 '-'가 없음 ${tok}`);
      if (midCd && /^-/.test(val)) add('M-SIGN', `'재사용 대기시간이' 뒤 감소 수치에 '-' ${tok}`);
      if (['slow', 'guard', 'damage_minus', 'shield', 'atk'].includes(id) && signed) add('M-SIGN', `부호 없이 쓰는 토큰에 부호 ${tok}`);
      if (['crit', 'swordCrit', 'critDmg', 'spin', 'len', 'sword', 'damage', 'def'].includes(id) && /%$/.test(val) && !signed && !/~/.test(val) && !/(이|가) $/.test(before.slice(-2)) && /^\s*(늘어|높아|빨라|길어|느려|커|줄어|낮아|짧아)/.test(after)) add('M-SIGN', `증감 수치에 부호가 없음 ${tok}`);
      if (/^\+.*배$/.test(val)) add('M-SIGN', `배율에 + 부호 ${tok}`);
    }
    if (id === 'speed') {
      if (/이동 속도[가는]? $/.test(before.slice(-8))) add('M-WORD', `아이콘이 이미 '이동 속도'인데 낱말을 또 씀 ${tok}`);
      if (/^\+/.test(val) && /^\s*빨라/.test(after)) add('M-SIGN', `빨라지는 수치에 + 부호(빼고 쓰거나 곱연산이면 배로) ${tok}`);
    }
  }
  for (const line of d.split('\n')) {
    const t = line.trim();
    if (!t || /^\{cd=[^}]*\}$/.test(t)) continue;
    let plain = t.replace(TOKEN_RE, x => (x.startsWith('{text=') ? x.slice(6, -1) : x.startsWith('{detail=') || x.startsWith('(') ? '' : 'X')).trim();
    for (let k = 0; k < 3; k++) plain = plain.replace(/\s*\([^()]*\)\s*\.?$/, '.').replace(/\.\.$/, '.');
    if (plain.replace(/[·\s]/g, "") && !/다[.!]?$/.test(plain)) add('P-END', `문장 끝 "${t.slice(-14)}"`);
  }
  if (/주검/.test(d)) add('P-WORD', `'주검'`);
  if (/(눌러|누르면|클릭|드래그|탭하)/.test(d)) add('P-HINT', '조작 안내 문구');
  if (/(합연산|곱연산)/.test(d)) add('P-WORD', '합연산·곱연산 설명');
  if (/최대\s*\d+회\s*선택/.test(d)) add('P-WORD', '최대 선택 횟수');
  if (/\d+\s*(px|픽셀)/.test(d)) add('P-DIST', '절대 거리 수치');
  if (/ {2,}/.test(d)) add('P-SPACE', '연속 공백');
  // links: quoted names must resolve; skill/spell names should be quoted once
  const linked = d.replace(TOKEN_RE, x => (x.startsWith('{text=') || x.startsWith('{detail=') ? x : ' '));
  const quoted = new Set();
  for (const q of linked.matchAll(QUOTE_RE)) {
    quoted.add(q[1]);
    if (!refNames.has(q[1])) add('L-BROKEN', `'${q[1]}'은(는) 스킬·주문·증강 이름이 아니라 툴팁이 없음`);
  }
  let unq = linked.replace(QUOTE_RE, ' ');
  for (const p of NOT_REFS) unq = unq.split(p).join(' ');
  for (const n of skillNames) {
    if (n === e.name || quoted.has(n)) continue;
    if (new RegExp(`(^|[^가-힣])${n}(?=[이가을를은는의과와로에도만]|으로|\\s|[.,)}]|$)`).test(unq)) add('L-UNLINKED', `'${n}'에 따옴표가 없어 툴팁이 없음`);
  }
  if (e.synergies) for (const s of e.synergies) if (!synIds.has(s)) add('L-SYN', `없는 시너지 태그 ${s}`);
  return out;
}

function implScan(list) {
  const files = [];
  const walk = dir => { for (const f of fs.readdirSync(dir)) { const p = path.join(dir, f); if (fs.statSync(p).isDirectory()) { if (f !== 'node_modules') walk(p); } else if (/\.js$/.test(f) && !/\.test\.js$/.test(f)) files.push(p); } };
  walk(SRC); walk(path.join(ROOT, 'backend/src'));
  const skip = /^(synergies|augmentGroups|version|CodexLab|codexCatalog|codexPreview|codexScenario|augmentIcon|AugmentIdeas|achievements|augmentProgress)\.js$/;
  const lines = [];
  for (const f of files) if (!skip.test(path.basename(f))) for (const l of fs.readFileSync(f, 'utf8').split('\n')) lines.push(l);
  const res = new Map();
  for (const e of list) {
    if (e.kind !== '증강' || e.dead || augById.get(e.id).patch) continue; // patch: specFor가 스킬 정의를 직접 바꾼다
    const re = new RegExp(`\\b${e.id}\\b`);
    const hits = lines.filter(l => re.test(l) && !new RegExp(`id:\\s*'${e.id}'`).test(l));
    if (!hits.length) res.set(e.id, 'IMPL 동작 코드가 없음(아무 데서도 쓰지 않음)');
    else if (hits.every(l => new RegExp(`cut\\('${e.id}'\\)`).test(l))) res.set(e.id, 'IMPL 재사용 대기시간 감소만 구현되고 설명의 나머지 효과는 코드에 없음');
  }
  return res;
}

const list = entries();
const impl = args.includes('--impl') ? implScan(list) : new Map();
const rows = list.map(e => {
  const issues = e.dead ? [] : check(e);
  if (impl.has(e.id)) issues.unshift(impl.get(e.id));
  return Object.assign(e, { issues });
});
const counts = {};
for (const row of rows) for (const i of row.issues) { const c = i.split(' ')[0]; counts[c] = (counts[c] || 0) + 1; }
const live = rows.filter(x => !x.dead);
if (args.includes('--summary')) {
  console.log(`전체 ${rows.length}, 점검 ${live.length}, 제외(은퇴·선행 스킬 없음) ${rows.length - live.length}`);
  console.log(counts);
  for (const x of live) if (x.issues.some(i => !/^(I-NOUN)/.test(i))) console.log(x.kind, x.id, x.name, '|', x.issues.filter(i => !/^(I-NOUN)/.test(i)).join(' / '));
  process.exit(0);
}
const esc = s => String(s).replace(/\|/g, '\\|').replace(/\n/g, ' ');
const md = [
  '# 설명 점검 항목별 결과',
  '',
  '자동 생성 파일이다. `node tools/desc-audit/audit.js --impl`로 다시 만든다. 요약과 판단은 [DESCRIPTION_AUDIT.md](DESCRIPTION_AUDIT.md)에 있다.',
  '',
  `점검 ${live.length}개, 제외 ${rows.length - live.length}개(은퇴했거나 선행 스킬이 게임에 없어 나오지 않는 증강). 코드: ${Object.entries(counts).map(([k, v]) => `${k} ${v}`).join(', ')}.`,
  '',
  '코드 뜻: IMPL 동작 없음 · L 툴팁 링크 · M 수치 아이콘·마크업 · I-NOUN 값 없는 아이콘이 낱말 자리 · M-WORD 아이콘과 같은 낱말 중복 · P 문장 규칙. 빈칸은 문제 없음.',
  '',
  '| 종류 | id | 이름 | 결과 |',
  '|---|---|---|---|',
];
for (const x of live) md.push(`| ${x.kind} | \`${x.id}\` | ${esc(x.name || '')} | ${esc(x.issues.join(' · '))} |`);
md.push('', '## 제외한 증강', '', live.length === rows.length ? '없음' : rows.filter(x => x.dead).map(x => `\`${x.id}\``).join(' '), '');
fs.writeFileSync(path.join(ROOT, 'docs/DESCRIPTION_AUDIT_ENTRIES.md'), md.join('\n'));
console.log(`docs/DESCRIPTION_AUDIT_ENTRIES.md: ${live.length}개 점검`, counts);
