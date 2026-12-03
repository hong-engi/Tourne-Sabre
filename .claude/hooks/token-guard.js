#!/usr/bin/env node
// PreToolUse guard against token-heavy reads: whole-file Read of big files,
// and grep output without a width/line cap (augment definitions are one line of hundreds of chars).
const fs = require('fs');

const MAX_LINES = 400;
const BINARY = /\.(png|jpe?g|gif|webp|svg|pdf|ipynb|ico|mp3|wav|ogg)$/i;

function deny(reason) {
  process.stdout.write(JSON.stringify({
    hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: reason },
  }));
  process.exit(0);
}

function checkRead(input) {
  const file = input.file_path;
  if (!file || input.limit || BINARY.test(file)) return;
  let text;
  try { text = fs.readFileSync(file, 'utf8'); } catch (e) { return; }
  const lines = text.split('\n').length;
  if (lines <= MAX_LINES) return;
  deny(`token-guard: ${file} has ${lines} lines. Read it with offset/limit around the lines you need (pick the file and symbol from that directory's INDEX.md, find the line with grep -n), or hand wide exploration to the explorer subagent.`);
}

const GREP = /(^|[|;&(\s])(grep|rg|egrep|fgrep)\s/;
// Output already capped: piped into cut/head/tail/wc/sort -u..., or grep flags that print counts, names or quiet.
const CAPPED = /\|\s*(cut|head|tail|wc|awk|sed)\b|\s-[a-zA-Z]*[lcqLo][a-zA-Z]*(\s|$)|--(count|files-with-matches|files-without-match|quiet|only-matching|max-count)\b|\s-m\s?\d/;

function checkBash(input) {
  const cmd = input.command || '';
  if (!GREP.test(cmd) || CAPPED.test(cmd)) return;
  deny('token-guard: grep output is uncapped. Pipe it through `| cut -c1-200 | head -N` (or use -c/-l/-o/-m) so long one-line definitions do not flood the context, then rerun.');
}

let raw = '';
process.stdin.on('data', d => { raw += d; });
process.stdin.on('end', () => {
  let data;
  try { data = JSON.parse(raw); } catch (e) { process.exit(0); }
  const input = data.tool_input || {};
  if (data.tool_name === 'Read') checkRead(input);
  else if (data.tool_name === 'Bash') checkBash(input);
  process.exit(0);
});
