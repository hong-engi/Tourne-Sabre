#!/usr/bin/env node
// Symbol lookup with capped output: definitions first (with a few context lines), then where it is used.
// Usage: node tools/codeindex/find.js <symbol|id> [more...] [--ctx N] [--uses N] [--width N]
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '../..');
const DIRS = ['frontend/src', 'backend/src', 'tools', 'scripts'];
const EXCLUDE = [':!**/node_modules/**', ':!frontend/build/**', ':!**/INDEX.md', ':!**/*.min.js'];

const args = process.argv.slice(2);
const opt = { ctx: 3, uses: 8, width: 200 };
const names = [];
for (let i = 0; i < args.length; i++) {
  const m = /^--(ctx|uses|width)$/.exec(args[i]);
  if (m) opt[m[1]] = Number(args[++i]);
  else names.push(args[i]);
}
if (!names.length) {
  console.log('Usage: node tools/codeindex/find.js <symbol|id> [more...] [--ctx 3] [--uses 8] [--width 200]');
  process.exit(1);
}

const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const clip = s => {
  const t = s.replace(/\t/g, '  ');
  return t.length > opt.width ? t.slice(0, opt.width) + ` …(+${t.length - opt.width})` : t;
};

function grep(name) {
  try {
    const out = execFileSync('git', ['grep', '-n', '-I', '-w', '-F', '-e', name, '--', ...DIRS, ...EXCLUDE],
      { cwd: ROOT, maxBuffer: 64 * 1024 * 1024 }).toString();
    return out.split('\n').filter(Boolean).map(l => {
      const m = /^([^:]+):(\d+):(.*)$/.exec(l);
      return m && { file: m[1], line: Number(m[2]), text: m[3] };
    }).filter(Boolean);
  } catch (e) {
    return [];
  }
}

function isDefinition(name, text) {
  const n = esc(name);
  return [
    new RegExp(`\\b(function\\*?|class|const|let|var)\\s+${n}\\b`),
    new RegExp(`^\\s*(async\\s+)?${n}\\s*\\([^)]*\\)\\s*\\{`),
    new RegExp(`^\\s*(['"]?)${n}\\1\\s*:`),
    new RegExp(`\\b(id|key|name)\\s*:\\s*['"]${n}['"]`),
    new RegExp(`\\bexports\\.${n}\\s*=|\\.prototype\\.${n}\\s*=`),
  ].some(re => re.test(text));
}

const fileCache = {};
function lines(file) {
  if (!fileCache[file]) fileCache[file] = fs.readFileSync(path.join(ROOT, file), 'utf8').split('\n');
  return fileCache[file];
}

names.forEach(name => {
  const hits = grep(name);
  console.log(`== ${name}: ${hits.length} hits`);
  if (!hits.length) return;
  const defs = hits.filter(h => isDefinition(name, h.text));
  const uses = hits.filter(h => !defs.includes(h));
  defs.slice(0, 6).forEach(h => {
    console.log(`-- def ${h.file}:${h.line}`);
    const src = lines(h.file);
    for (let i = h.line - 1; i < Math.min(src.length, h.line + opt.ctx); i++) console.log(`${i + 1}: ${clip(src[i])}`);
  });
  if (defs.length > 6) console.log(`(+${defs.length - 6} more definitions)`);
  if (uses.length) {
    const perFile = {};
    uses.forEach(h => { perFile[h.file] = (perFile[h.file] || 0) + 1; });
    console.log(`-- uses: ${Object.keys(perFile).map(f => `${f}×${perFile[f]}`).join(', ')}`);
    uses.slice(0, opt.uses).forEach(h => console.log(`${h.file}:${h.line}: ${clip(h.text.trim())}`));
    if (uses.length > opt.uses) console.log(`(+${uses.length - opt.uses} more; raise --uses to see them)`);
  }
});
