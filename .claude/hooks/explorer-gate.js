#!/usr/bin/env node
// Wide code exploration belongs to the explorer subagent. For the main session only (subagents carry agent_id):
// - PreToolUse: deny searching code directories or more than MAX_FILES named files per call, and dumping code through the shell;
// - PreToolUse: while an explorer is running, deny every code read, so the main session waits for its report.
// SubagentStart/SubagentStop keep the list of running explorers.
// EXPLORER_GATE_DISABLED=1 turns it off. Scripts that open files themselves (python, node -e) are not parsed.
const fs = require('fs');
const os = require('os');
const path = require('path');

// A missed SubagentStop must not lock the session out for good.
const RUNNING_TTL_MS = 15 * 60 * 1000;
// Searching a few files already known by name costs less than starting an explorer.
const MAX_FILES = 3;
const DIR = path.join(os.tmpdir(), 'claude-explorer-gate');
const CODE_FILE = /\.(jsx?|cjs|mjs|tsx?|css|py|sh)$/i;
const CODE_DIR = /(^|\/)(frontend|backend|tools|scripts)(\/|$)/;
const NOT_CODE = /(^|\/)(docs|output|logs|node_modules|scratchpad)(\/|$)|\.(md|jsonl?|log|txt)$/i;

const ASK = `If the whole request needs at most ${MAX_FILES} code files, search those by name. Otherwise do not split this into smaller calls: ask Agent(subagent_type: "explorer") for file:line + a one-line summary, wait for its report, then Read only those lines with offset/limit.`;
const READ = 'Use Read with offset/limit.';
const WAIT = 'An explorer is still running. Do not read or search code until its report arrives: do work that needs no code, or end the turn; you are resumed automatically. Do not poll.';

const safe = s => String(s).replace(/[^\w-]/g, '_');
const markerDir = session => path.join(DIR, safe(session));

function deny(reason) {
  process.stdout.write(JSON.stringify({
    hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: `explorer-gate: ${reason}` },
  }));
  process.exit(0);
}

function explorerRunning(session) {
  try {
    const dir = markerDir(session);
    return fs.readdirSync(dir).some(f => Date.now() - fs.statSync(path.join(dir, f)).mtimeMs < RUNNING_TTL_MS);
  } catch (e) { return false; }
}

function track(data) {
  if (!data.session_id || !data.agent_id) return;
  const file = path.join(markerDir(data.session_id), safe(data.agent_id));
  try {
    if (data.hook_event_name === 'SubagentStop') fs.rmSync(file, { force: true });
    else if (data.agent_type === 'explorer') {
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, '');
    }
  } catch (e) { /* tracking must never break a subagent */ }
}

const isNamedFile = p => CODE_FILE.test(p) && !/[*?[{$]/.test(p);
const isCode = p => !NOT_CODE.test(p) && (CODE_FILE.test(p) || CODE_DIR.test(p));

// Splits a command into simple commands: [{words, piped}]. Quotes are respected, heredoc bodies dropped.
function parse(command) {
  const src = command.replace(/<<-?\s*(['"]?)(\w+)\1([^\n]*)\n[\s\S]*?\n\s*\2(?=\n|$)/g, '$3');
  const list = [];
  let words = [], word = null, quote = '', piped = false;
  const endWord = () => { if (word !== null) words.push(word); word = null; };
  const endCommand = nextPiped => { endWord(); if (words.length) list.push({ words, piped }); words = []; piped = nextPiped; };
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quote) {
      if (c === quote) quote = '';
      else if (c === '\\' && quote === '"') word += src[++i] || '';
      else word += c;
    } else if (c === '"' || c === "'") { quote = c; word = word || ''; }
    else if (c === '\\') { i++; if (src[i] !== '\n') word = (word || '') + (src[i] || ''); }
    else if (c === '|') { const or = src[i + 1] === '|'; if (or) i++; endCommand(!or); }
    else if (c === '>' && src[i + 1] === '&') { i++; word = (word || '') + '>&'; }
    else if (';&\n()`'.includes(c)) endCommand(false);
    else if (/\s/.test(c)) endWord();
    else word = (word || '') + c;
  }
  endCommand(false);
  return list;
}

const WRAPPERS = new Set(['rtk', 'proxy', 'command', 'time', 'env', 'do', 'then', 'else', 'if', 'while', '!', '{']);
const SEARCH = new Set(['grep', 'egrep', 'fgrep', 'rg', 'ag']);
const DUMP = new Set(['cat', 'head', 'tail', 'less', 'more', 'nl', 'bat', 'awk']);

function checkBash(command, running) {
  const searched = new Set();
  for (const { words, piped } of parse(command)) {
    let w = words.slice();
    while (w.length && (WRAPPERS.has(w[0]) || /^\w+=/.test(w[0]))) w.shift();
    if (!w.length) continue;
    let name = path.basename(w[0]);
    if (name === 'git' && w[1] === 'grep') { name = 'grep'; w = ['grep', '-r', ...w.slice(2)]; }
    const flags = w.slice(1).filter(a => a.startsWith('-'));
    // A redirect target is written, not read.
    const args = w.slice(1).filter((a, i) => !a.startsWith('-') && !/^\d*>/.test(a) && !/^\d*>>?$/.test(w[i]));
    if (SEARCH.has(name)) {
      // Counting matches in a known file (checking an edit) is not exploration.
      if (flags.some(f => /^-[a-zA-Z]*[cq][a-zA-Z]*$/.test(f) || f === '--count' || f === '--quiet') && !running) continue;
      const paths = flags.some(f => f === '-e' || f === '-f') ? args : args.slice(1);
      const recursive = name === 'rg' || name === 'ag' || flags.some(f => /^-[a-zA-Z]*[rR]/.test(f) || f === '--recursive');
      const wide = recursive && !piped && (!paths.length || paths.some(p => /^\.{0,2}\/?$/.test(p)));
      const code = paths.filter(isCode);
      code.forEach(p => searched.add(p));
      const small = !wide && code.every(isNamedFile) && searched.size <= MAX_FILES;
      if (wide || code.length) { if (running) deny(WAIT); if (!small) deny(`this search is too wide for the main session. ${ASK}`); }
    } else if (name === 'find' && args.some(isCode)) deny(running ? WAIT : `this search is too wide for the main session. ${ASK}`);
    else if (DUMP.has(name) && args.some(isCode)) deny(running ? WAIT : `do not print code through the shell. ${READ}`);
    else if (name === 'sed' && flags.some(f => /^-[a-zA-Z]*n/.test(f)) && !flags.some(f => /^-i/.test(f)) && args.some(isCode)) {
      if (running) deny(WAIT);
      // token-guard budgets numeric ranges; anything else would go uncounted.
      if (!/^\d+(,\d+)?p$/.test(args[0])) deny(`use a plain numeric range (sed -n 10,40p file) or Read with offset/limit.`);
    } else if (running && name === 'node' && args.some(a => /codeindex\/find\.js$/.test(a))) deny(WAIT);
  }
}

function checkTool(data) {
  if (data.agent_id) return;
  const input = data.tool_input || {}, running = explorerRunning(data.session_id);
  const root = data.cwd || process.cwd();
  const rel = p => path.relative(process.env.CLAUDE_PROJECT_DIR || root, path.resolve(root, p));
  if (data.tool_name === 'Bash') checkBash(input.command || '', running);
  else if (data.tool_name === 'Read') {
    if (running && input.file_path && isCode(rel(input.file_path)) && CODE_FILE.test(input.file_path)) deny(WAIT);
  } else if (data.tool_name === 'Grep' || data.tool_name === 'Glob') {
    const target = input.path ? rel(input.path) : '';
    if (target && !isCode(target)) return;
    if (running) deny(WAIT);
    if (!isNamedFile(target)) deny(`this search is too wide for the main session. ${ASK}`);
  }
}

if (process.env.EXPLORER_GATE_DISABLED === '1') process.exit(0);

let raw = '';
process.stdin.on('data', d => { raw += d; });
process.stdin.on('end', () => {
  let data;
  try { data = JSON.parse(raw); } catch (e) { process.exit(0); }
  if (data.hook_event_name === 'SubagentStart' || data.hook_event_name === 'SubagentStop') track(data);
  else checkTool(data);
  process.exit(0);
});
