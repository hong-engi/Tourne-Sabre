#!/usr/bin/env node
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const MAX_LINES = 300;
const MAX_BYTES = 20000;
const REREAD_TTL_MS = 20 * 60 * 1000;
const BUDGET = Number(process.env.TOKEN_BUDGET_LINES || 600);
const BINARY = /\.(png|jpe?g|gif|webp|svg|pdf|ipynb|ico|mp3|wav|ogg)$/i;
const CODE = /\.(jsx?|cjs|mjs|tsx?|css|json|py|sh)$/i;
const BLOCKED_PATH = /(^|\/)(node_modules\/|frontend\/build\/|package-lock\.json$)/;
const CACHE_DIR = path.join(os.tmpdir(), 'agy-token-guard');
const HOW = 'Read it with StartLine/EndLine around the lines you need (locate the symbol via INDEX.md, `node tools/codeindex/find.js <symbol>`, or capped `grep -n`).';

function normalizePath(p) {
  return String(p || '').replace(/\\/g, '/');
}

function respond(obj) {
  process.stdout.write(JSON.stringify(obj));
}

function allow() {
  respond({ decision: 'allow' });
}

function deny(reason) {
  respond({ decision: 'deny', reason });
}

function loadCache(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return {};
  }
}

function saveCache(file, cache) {
  try {
    fs.mkdirSync(CACHE_DIR, { recursive: true });
    const now = Date.now();
    for (const k of Object.keys(cache)) {
      if (now - cache[k].time > REREAD_TTL_MS) delete cache[k];
    }
    fs.writeFileSync(file, JSON.stringify(cache));
  } catch {
    // A broken cache must never block a tool call.
  }
}

const safe = s => String(s).replace(/[^\w-]/g, '_');
const promptHash = s => crypto.createHash('sha1').update(String(s || '')).digest('hex').slice(0, 12);

function chargeBudget(payload, file, lines) {
  if (!BUDGET || !payload.conversationId || !CODE.test(file) || lines <= 0) return null;
  const cacheFile = path.join(CACHE_DIR, `budget-${safe(payload.conversationId)}.json`);
  const cache = loadCache(cacheFile);
  const pKey = promptHash(payload.lastUserInput);
  const used = cache.prompt === pKey ? cache.used : 0;
  if (used > 0 && used + lines > BUDGET) {
    return `token-guard: this turn has read ${used} lines of code; ${lines} more would exceed the ${BUDGET}-line budget. Delegate wide exploration to the research subagent or run \`node tools/codeindex/find.js <symbol>\`, then read only the exact lines you will edit.`;
  }
  try {
    fs.mkdirSync(CACHE_DIR, { recursive: true });
    fs.writeFileSync(cacheFile, JSON.stringify({ prompt: pKey, used: used + lines, time: Date.now() }));
  } catch {
    // Ignore cache write errors.
  }
  return null;
}

function checkReadFile(payload, args) {
  const file = args.Path || args.path;
  if (!file || BINARY.test(file)) return allow();
  if (BLOCKED_PATH.test(normalizePath(file))) {
    return deny(`token-guard: blocked path (${file}).`);
  }

  let stat;
  try {
    stat = fs.statSync(file);
  } catch {
    return allow();
  }
  if (!stat.isFile()) return allow();

  let totalLines;
  try {
    totalLines = fs.readFileSync(file, 'utf8').split('\n').length;
  } catch {
    return allow();
  }

  const startLine = args.StartLine != null ? Number(args.StartLine) : null;
  const endLine = args.EndLine != null ? Number(args.EndLine) : null;

  if (!endLine && (stat.size > MAX_BYTES || totalLines > MAX_LINES)) {
    return deny(`token-guard: ${file} is ${totalLines} lines (${stat.size} bytes). Full reads over ${MAX_LINES} lines / ${MAX_BYTES} bytes are blocked. ${HOW}`);
  }
  if (endLine != null) {
    const span = endLine - (startLine || 1) + 1;
    if (span > MAX_LINES) {
      return deny(`token-guard: requested ${span} lines of ${file} (max ${MAX_LINES} per read). Narrow StartLine/EndLine.`);
    }
  }

  if (payload.conversationId) {
    const cacheFile = path.join(CACHE_DIR, `${safe(payload.conversationId)}.json`);
    const cache = loadCache(cacheFile);
    const key = `${path.resolve(file)}#${startLine || ''}:${endLine || ''}`;
    const prev = cache[key];
    const now = Date.now();
    if (prev && prev.mtime === stat.mtimeMs && prev.size === stat.size && now - prev.time < REREAD_TTL_MS) {
      const ago = Math.max(1, Math.round((now - prev.time) / 60000));
      return deny(`token-guard: ${path.basename(file)} (same range) was read ${ago}m ago and is unchanged, so it is already in context; reuse that copy.`);
    }
    cache[key] = { mtime: stat.mtimeMs, size: stat.size, time: now };
    saveCache(cacheFile, cache);
  }

  const start = Math.max(0, (startLine || 1) - 1);
  const reqLines = Math.min(endLine != null ? endLine - (startLine || 1) + 1 : totalLines, Math.max(0, totalLines - start));
  const budgetErr = chargeBudget(payload, file, reqLines);
  if (budgetErr) return deny(budgetErr);

  return allow();
}

const SED_RANGE = /\bsed\s+-n\s+['"]?(\d+),(\d+)p['"]?\s+(\S+)/g;
const GREP = /(^|[|;&(\s])(grep|rg|egrep|fgrep)\s/;
const GREP_CAPPED = /\|\s*(cut|head|tail|wc|awk|sed)\b|\s-[a-zA-Z]*[lcqLo][a-zA-Z]*(\s|$)|--(count|files-with-matches|files-without-match|quiet|only-matching|max-count)\b|\s-m\s?\d/;
const CAT_CMD = /(^|[|;&(\s])cat\s+([^\s|;&>]+)/;
const CAT_CAPPED = /\|\s*(head|tail|sed|wc|cut|grep|rg)\b/;

function checkRunCommand(payload, args) {
  const cmd = String(args.CommandLine || args.command || '');

  let m;
  SED_RANGE.lastIndex = 0;
  while ((m = SED_RANGE.exec(cmd))) {
    const err = chargeBudget(payload, m[3].replace(/['"]/g, ''), Number(m[2]) - Number(m[1]) + 1);
    if (err) return deny(err);
  }

  if (GREP.test(cmd) && !GREP_CAPPED.test(cmd)) {
    return deny('token-guard: grep output is uncapped. Pipe through `| cut -c1-200 | head -n 40` (or use -c/-l/-o/-m) so long lines do not flood context.');
  }

  const catMatch = CAT_CMD.exec(cmd);
  if (catMatch && !CAT_CAPPED.test(cmd)) {
    const target = catMatch[2].replace(/['"]/g, '');
    try {
      const stat = fs.statSync(target);
      if (stat.isFile()) {
        const lines = fs.readFileSync(target, 'utf8').split('\n').length;
        if (stat.size > MAX_BYTES || lines > MAX_LINES) {
          return deny(`token-guard: \`cat ${target}\` would dump ${lines} lines (${stat.size} bytes). Use \`read_file\` with StartLine/EndLine instead.`);
        }
      }
    } catch {
      // Ignore missing/non-file targets.
    }
  }

  return allow();
}

function main() {
  if (process.env.TOKEN_GUARD_DISABLED === '1') return allow();

  let payload;
  try {
    const raw = fs.readFileSync(0, 'utf8');
    payload = raw ? JSON.parse(raw) : {};
  } catch {
    return allow();
  }

  const toolCall = payload.toolCall || {};
  const name = toolCall.name || '';
  const args = toolCall.args || {};

  if (name === 'read_file') return checkReadFile(payload, args);
  if (name === 'run_command') return checkRunCommand(payload, args);
  return allow();
}

main();
