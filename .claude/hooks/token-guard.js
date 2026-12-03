#!/usr/bin/env node
// PreToolUse guard against token-heavy reads:
// - whole-file Read of big files, by lines or bytes (augment/CSS files have very long lines),
// - re-reading an unchanged file range already read this session (read-once idea, MIT, Boucle-framework),
// - grep output without a width/line cap (augment definitions are one line of hundreds of chars).
// TOKEN_GUARD_DISABLED=1 turns it off.
const fs = require('fs');
const os = require('os');
const path = require('path');

const MAX_LINES = 400;
const MAX_BYTES = 24000;
// Hooks cannot see compaction, so past this the earlier read may be gone from context.
const REREAD_TTL_MS = 20 * 60 * 1000;
const BINARY = /\.(png|jpe?g|gif|webp|svg|pdf|ipynb|ico|mp3|wav|ogg)$/i;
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

function checkReread(file, stat, input, sessionId) {
  const cacheFile = path.join(CACHE_DIR, `${String(sessionId).replace(/[^\w-]/g, '_')}.json`);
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

function checkRead(input, sessionId) {
  const file = input.file_path;
  if (!file || BINARY.test(file)) return;
  let stat;
  try { stat = fs.statSync(file); } catch (e) { return; }
  if (!stat.isFile()) return;
  if (!input.limit) checkSize(file, stat);
  if (sessionId) checkReread(file, stat, input, sessionId);
}

const GREP = /(^|[|;&(\s])(grep|rg|egrep|fgrep)\s/;
// Output already capped: piped into cut/head/tail/wc/sort -u..., or grep flags that print counts, names or quiet.
const CAPPED = /\|\s*(cut|head|tail|wc|awk|sed)\b|\s-[a-zA-Z]*[lcqLo][a-zA-Z]*(\s|$)|--(count|files-with-matches|files-without-match|quiet|only-matching|max-count)\b|\s-m\s?\d/;

function checkBash(input) {
  const cmd = input.command || '';
  if (!GREP.test(cmd) || CAPPED.test(cmd)) return;
  deny('token-guard: grep output is uncapped. Pipe it through `| cut -c1-200 | head -N` (or use -c/-l/-o/-m) so long one-line definitions do not flood the context, then rerun.');
}

if (process.env.TOKEN_GUARD_DISABLED === '1') process.exit(0);

let raw = '';
process.stdin.on('data', d => { raw += d; });
process.stdin.on('end', () => {
  let data;
  try { data = JSON.parse(raw); } catch (e) { process.exit(0); }
  const input = data.tool_input || {};
  if (data.tool_name === 'Read') checkRead(input, data.session_id);
  else if (data.tool_name === 'Bash') checkBash(input);
  process.exit(0);
});
