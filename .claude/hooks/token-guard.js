#!/usr/bin/env node
// PreToolUse guard against token-heavy reads:
// - whole-file Read of big files, by lines or bytes (augment/CSS files have very long lines),
// - re-reading an unchanged file range already read this session (read-once idea, MIT, Boucle-framework),
// - grep output without a width/line cap (augment definitions are one line of hundreds of chars),
//   from Bash or from the Grep tool in content mode,
// - main-session code reading past a per-prompt line budget (subagents carry agent_id and are exempt),
//   so wide exploration goes to the explorer subagent instead of Opus.
// TOKEN_GUARD_DISABLED=1 turns it all off; TOKEN_BUDGET_LINES changes the budget (0 = no budget).
const fs = require('fs');
const os = require('os');
const path = require('path');

const MAX_LINES = 400;
const MAX_BYTES = 24000;
// Hooks cannot see compaction, so past this the earlier read may be gone from context.
const REREAD_TTL_MS = 20 * 60 * 1000;
const BINARY = /\.(png|jpe?g|gif|webp|svg|pdf|ipynb|ico|mp3|wav|ogg)$/i;
const BUDGET = Number(process.env.TOKEN_BUDGET_LINES || 600);
const CODE = /\.(jsx?|cjs|mjs|css|json|py|sh)$/i;
const GREP_HEAD_MAX = 40;
const CACHE_DIR = path.join(os.tmpdir(), 'claude-token-guard');
const HOW = 'Read it with offset/limit around the lines you need (pick the file and symbol from that directory\'s INDEX.md, find the line with grep -n), or hand wide exploration to the explorer subagent.';

function deny(reason) {
  process.stdout.write(JSON.stringify({
    hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: reason },
  }));
  process.exit(0);
}

function loadCache(file) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { return {}; }
}

function saveCache(file, cache) {
  try {
    fs.mkdirSync(CACHE_DIR, { recursive: true });
    const now = Date.now();
    Object.keys(cache).forEach(k => { if (now - cache[k].time > REREAD_TTL_MS) delete cache[k]; });
    fs.writeFileSync(file, JSON.stringify(cache));
  } catch (e) { /* a broken cache must never block a read */ }
}

function checkSize(file, stat) {
  if (stat.size > MAX_BYTES) deny(`token-guard: ${file} is ${stat.size} bytes. ${HOW}`);
  const lines = fs.readFileSync(file, 'utf8').split('\n').length;
  if (lines > MAX_LINES) deny(`token-guard: ${file} has ${lines} lines. ${HOW}`);
}

const safe = s => String(s).replace(/[^\w-]/g, '_');

function checkReread(file, stat, input, sessionId, agentId) {
  const cacheFile = path.join(CACHE_DIR, `${safe(sessionId)}${agentId ? '-' + safe(agentId) : ''}.json`);
  const cache = loadCache(cacheFile);
  const key = `${path.resolve(file)}#${input.offset || ''}:${input.limit || ''}`;
  const prev = cache[key];
  const now = Date.now();
  if (prev && prev.mtime === stat.mtimeMs && prev.size === stat.size && now - prev.time < REREAD_TTL_MS) {
    const ago = Math.max(1, Math.round((now - prev.time) / 60000));
    deny(`token-guard: ${path.basename(file)} (same range) was read ${ago}m ago and is unchanged, so it is already in context; use that copy. If it is really gone from context (e.g. after compaction), read a different offset/limit range; a plain re-read is allowed after 20m.`);
  }
  cache[key] = { mtime: stat.mtimeMs, size: stat.size, time: now };
  saveCache(cacheFile, cache);
}

function charge(data, file, lines) {
  if (!BUDGET || data.agent_id || !data.session_id || !data.prompt_id || !CODE.test(file) || lines <= 0) return;
  const cacheFile = path.join(CACHE_DIR, `budget-${safe(data.session_id)}.json`);
  const cache = loadCache(cacheFile);
  const used = cache.prompt === data.prompt_id ? cache.used : 0;
  if (used > 0 && used + lines > BUDGET) {
    deny(`token-guard: the main session has read ${used} lines of code for this request; ${lines} more would pass the ${BUDGET}-line budget. ` +
      'Hand the remaining exploration to the explorer subagent (Haiku) and ask for file:line + a one-line summary, ' +
      'or look a symbol up with `node tools/codeindex/find.js <symbol>` (definition + uses, capped). Then read only the exact lines you will edit.');
  }
  try {
    fs.mkdirSync(CACHE_DIR, { recursive: true });
    fs.writeFileSync(cacheFile, JSON.stringify({ prompt: data.prompt_id, used: used + lines, time: Date.now() }));
  } catch (e) { /* never block on a broken cache */ }
}

function checkRead(data) {
  const input = data.tool_input || {};
  const file = input.file_path;
  if (!file || BINARY.test(file)) return;
  let stat;
  try { stat = fs.statSync(file); } catch (e) { return; }
  if (!stat.isFile()) return;
  if (!input.limit) checkSize(file, stat);
  if (data.session_id) checkReread(file, stat, input, data.session_id, data.agent_id);
  let total;
  try { total = fs.readFileSync(file, 'utf8').split('\n').length; } catch (e) { return; }
  const start = Math.max(0, (input.offset || 1) - 1);
  charge(data, file, Math.min(input.limit || total, total - start));
}

const SED_RANGE = /\bsed\s+-n\s+['"]?(\d+),(\d+)p['"]?\s+(\S+)/g;

function chargeSed(data, cmd) {
  let m;
  while ((m = SED_RANGE.exec(cmd))) charge(data, m[3].replace(/['"]/g, ''), Number(m[2]) - Number(m[1]) + 1);
}

function checkGrepTool(input) {
  if (input.output_mode !== 'content') return;
  if (input.head_limit && input.head_limit <= GREP_HEAD_MAX) return;
  deny(`token-guard: Grep in content mode needs head_limit <= ${GREP_HEAD_MAX}; long one-line definitions (skillBook.js, gameRules.js) flood the context. ` +
    'Use output_mode files_with_matches/count, set head_limit, or run `node tools/codeindex/find.js <symbol>`.');
}

const GREP = /(^|[|;&(\s])(grep|rg|egrep|fgrep)\s/;
// Output already capped: piped into cut/head/tail/wc/sort -u..., or grep flags that print counts, names or quiet.
const CAPPED = /\|\s*(cut|head|tail|wc|awk|sed)\b|\s-[a-zA-Z]*[lcqLo][a-zA-Z]*(\s|$)|--(count|files-with-matches|files-without-match|quiet|only-matching|max-count)\b|\s-m\s?\d/;

function checkBash(data) {
  const cmd = (data.tool_input || {}).command || '';
  chargeSed(data, cmd);
  if (!GREP.test(cmd) || CAPPED.test(cmd)) return;
  deny('token-guard: grep output is uncapped. Pipe it through `| cut -c1-200 | head -N` (or use -c/-l/-o/-m) so long one-line definitions do not flood the context, then rerun.');
}

if (process.env.TOKEN_GUARD_DISABLED === '1') process.exit(0);

let raw = '';
process.stdin.on('data', d => { raw += d; });
process.stdin.on('end', () => {
  let data;
  try { data = JSON.parse(raw); } catch (e) { process.exit(0); }
  if (data.tool_name === 'Read') checkRead(data);
  else if (data.tool_name === 'Bash') checkBash(data);
  else if (data.tool_name === 'Grep') checkGrepTool(data.tool_input || {});
  process.exit(0);
});
