#!/usr/bin/env node
// Writes INDEX.md maps (file → one-line role + grep-able symbols) into the main code directories.
// Descriptions live in descriptions.json so regeneration never loses them.
//   node tools/codeindex/build.js          write every INDEX.md
//   node tools/codeindex/build.js --check  list files with no description (exit 1 if any) and stale entries
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const ROOT = path.resolve(__dirname, '../..');
const DESC_FILE = path.join(__dirname, 'descriptions.json');
const MAX_SYMBOLS = 12;

const GROUPS = [
  { out: 'frontend/src', title: '프런트엔드 소스', dirs: ['frontend/src'],
    note: '`gameRules.js`·`bodyPhysics.js` 등 CommonJS 모듈은 백엔드와 공유한다.' },
  { out: 'backend/src', title: '백엔드 서버', dirs: ['backend/src', 'backend/src/routes', 'backend/src/models', 'backend/src/db'],
    note: '게임 시뮬레이션은 [game/INDEX.md](game/INDEX.md).' },
  { out: 'backend/src/game', title: '서버 게임 시뮬레이션', dirs: ['backend/src/game'] },
  { out: 'tools', title: '도구·스크립트', dirs: ['tools/art-catalog', 'tools/codeindex', 'tools/desc-audit', 'tools/effect-images', 'tools/feedback', 'tools/memo', 'tools/pixel', 'tools/stats', 'tools/synergy-sim', 'scripts'] },
];

const SKIP = /(^|\/)(package-lock\.json|INDEX\.md|README\.md)$/;
const SIDE = [
  { key: '테스트', re: /\.test\.js$/ },
  { key: '스타일', re: /\.css$/ },
];

function tracked(dir) {
  const out = execSync(`git ls-files -co --exclude-standard -- "${dir}"`, { cwd: ROOT }).toString();
  return out.split('\n').filter(Boolean);
}

function symbols(text) {
  const found = [];
  const add = n => { if (n && found.indexOf(n) < 0) found.push(n); };
  let m;
  const exp = /^export\s+(?:default\s+)?(?:async\s+)?(?:function\*?|const|let|class)\s+([A-Za-z_$][\w$]*)/gm;
  while ((m = exp.exec(text))) add(m[1]);
  const named = /^export\s*\{([^}]*)\}/gm;
  while ((m = named.exec(text))) m[1].split(',').forEach(s => add(s.trim().split(/\s+as\s+/).pop()));
  const cjs = /module\.exports\s*=\s*\{([^}]*)\}/.exec(text);
  if (cjs) cjs[1].split(',').forEach(s => add(s.trim().split(':')[0].trim()));
  const prop = /^(?:module\.)?exports\.([A-Za-z_$][\w$]*)\s*=/gm;
  while ((m = prop.exec(text))) add(m[1]);
  const whole = /module\.exports\s*=\s*(?:async\s+)?function\s+([A-Za-z_$][\w$]*)/.exec(text);
  if (whole) add(whole[1]);
  const method = /^ {2}([A-Za-z_$][\w$]*)\s*\([^)]*\)\s*\{/gm;
  while ((m = method.exec(text))) if (!/^(if|for|while|switch|catch|function|return)$/.test(m[1])) add(m[1]);
  if (found.length < 3) {
    const fn = /^ {0,4}(?:async\s+)?function\s+([A-Za-z_$][\w$]*)/gm;
    while ((m = fn.exec(text))) add(m[1]);
  }
  const list = found.filter(s => /^[A-Za-z_$][\w$]*$/.test(s));
  return list.length > MAX_SYMBOLS ? list.slice(0, MAX_SYMBOLS).concat('…') : list;
}

function collect(group) {
  const rows = [];
  const side = {};
  const subdirs = {};
  group.dirs.forEach(dir => {
    tracked(dir).forEach(file => {
      const rel = path.relative(dir, file);
      if (rel.indexOf('node_modules') >= 0 || SKIP.test(file)) return;
      if (rel.indexOf('/') >= 0) {
        const sub = path.join(dir, rel.split('/')[0]);
        if (!GROUPS.some(g => g.dirs.indexOf(sub) >= 0)) subdirs[sub] = (subdirs[sub] || 0) + 1;
        return;
      }
      const s = SIDE.find(x => x.re.test(file));
      if (s) { (side[s.key] = side[s.key] || []).push(path.relative(group.out, file)); return; }
      rows.push(file);
    });
  });
  return { rows: rows.sort(), side, subdirs };
}

function render(group, data, desc) {
  const lines = [
    `# ${group.out} — ${group.title}`,
    '',
    '자동 생성 파일이다. 설명은 `tools/codeindex/descriptions.json`에서 고치고 `node tools/codeindex/build.js`로 다시 만든다.',
    '찾는 법: 아래에서 파일·심볼을 고른 뒤 `grep -n <심볼> <파일> | cut -c1-200`으로 줄을 찾고 그 근처만 읽는다.',
  ];
  if (group.note) lines.push('', group.note);
  lines.push('', '| 파일 | 줄 | 역할 | 주요 심볼 |', '|---|---|---|---|');
  data.rows.forEach(file => {
    const abs = path.join(ROOT, file);
    const text = fs.existsSync(abs) ? fs.readFileSync(abs, 'utf8') : '';
    const n = text.split('\n').length;
    const syms = /\.js$/.test(file) ? symbols(text).map(s => s === '…' ? s : '`' + s + '`').join(' ') : '';
    const rel = path.relative(group.out, file);
    lines.push(`| [${rel}](${rel}) | ${n} | ${(desc[file] || '').replace(/\|/g, '\\|')} | ${syms} |`);
  });
  const sideKeys = Object.keys(data.side);
  const subKeys = Object.keys(data.subdirs).sort();
  if (sideKeys.length || subKeys.length) lines.push('');
  sideKeys.forEach(k => lines.push(`- **${k}**: ${data.side[k].sort().map(f => '`' + f + '`').join(', ')}`));
  subKeys.forEach(sub => {
    const rel = path.relative(group.out, sub);
    lines.push(`- **${rel}/** (${data.subdirs[sub]}개): ${desc[sub + '/'] || ''}`);
  });
  return lines.join('\n') + '\n';
}

const desc = JSON.parse(fs.readFileSync(DESC_FILE, 'utf8'));
const check = process.argv.indexOf('--check') >= 0;
const missing = [];
const seen = {};
GROUPS.forEach(group => {
  const data = collect(group);
  data.rows.forEach(f => { seen[f] = 1; if (!desc[f]) missing.push(f); });
  Object.keys(data.subdirs).forEach(s => { seen[s + '/'] = 1; if (!desc[s + '/']) missing.push(s + '/'); });
  if (!check) fs.writeFileSync(path.join(ROOT, group.out, 'INDEX.md'), render(group, data, desc));
});
const stale = Object.keys(desc).filter(k => !seen[k]);
if (missing.length) console.log('설명 없음:\n  ' + missing.join('\n  '));
if (stale.length) console.log('없는 파일의 설명:\n  ' + stale.join('\n  '));
if (!check) console.log(`INDEX.md ${GROUPS.length}개 작성`);
process.exit(check && missing.length ? 1 : 0);
