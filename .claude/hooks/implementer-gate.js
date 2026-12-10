#!/usr/bin/env node
// Code changes past a small size belong to the implementer subagent. For the main session only (subagents carry agent_id):
// - PreToolUse Edit/Write: deny once a user request would change more than LIMIT lines of code;
// - PreToolUse Bash: deny in-place edits, redirects and inline scripts that write code, since their size cannot be counted.
// UserPromptSubmit starts a new count; agent reports and task notifications continue the current one.
// Files the main session owns (docs/SUBAGENTS.md) are free. IMPLEMENTER_GATE_LINES changes the limit (0 = off).
const fs = require('fs');
const os = require('os');
const path = require('path');

const LIMIT = Number(process.env.IMPLEMENTER_GATE_LINES || 20);
const DIR = path.join(os.tmpdir(), 'claude-implementer-gate');
const ROOT = process.env.CLAUDE_PROJECT_DIR || process.cwd();
const CODE = /^(frontend|backend|tools|scripts)\/(?!.*node_modules\/).*\.(jsx?|cjs|mjs|tsx?|css|py|sh)$/i;
const MAIN_OWNED = /^frontend\/src\/(.*\/)?((mapdraw|gameRules|skills)\.js|[^/]*([eE]ffect|Fx|Art)[^/]*\.js)$/;
const AUTOMATED = /<(task-notification|agent-message|cross-session-message|side-sessions-event|ci-monitor-event)\b|\[SYSTEM NOTIFICATION/;
const ASK = 'Hand the change to Agent(subagent_type: "implementer") with the goal, files, constraints and done criteria, then review its diff. ' +
  'If another session is editing the same files, tell the user instead of working around this.';

function deny(reason) {
  process.stdout.write(JSON.stringify({
    hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: `implementer-gate: ${reason}` },
  }));
  process.exit(0);
}

const countFile = session => path.join(DIR, String(session).replace(/[^\w-]/g, '_'));

function used(session) {
  try { return Number(fs.readFileSync(countFile(session), 'utf8')) || 0; } catch (e) { return 0; }
}

function save(session, lines) {
  try {
    fs.mkdirSync(DIR, { recursive: true });
    fs.writeFileSync(countFile(session), String(lines));
  } catch (e) { /* a broken counter must never block an edit */ }
}

function gated(file, cwd) {
  const rel = path.relative(ROOT, path.resolve(cwd || ROOT, file));
  return CODE.test(rel) && !MAIN_OWNED.test(rel);
}

// Lines between the common start and the common end of the two texts.
function changedLines(before, after) {
  const a = before ? before.split('\n') : [], b = after ? after.split('\n') : [];
  let start = 0, end = 0;
  while (start < a.length && start < b.length && a[start] === b[start]) start++;
  while (end < a.length - start && end < b.length - start && a[a.length - 1 - end] === b[b.length - 1 - end]) end++;
  return Math.max(a.length, b.length) - start - end;
}

function checkEdit(data) {
  const input = data.tool_input || {};
  if (!input.file_path || !gated(input.file_path, data.cwd)) return;
  let current = '';
  try { current = fs.readFileSync(input.file_path, 'utf8'); } catch (e) { /* new file */ }
  let lines;
  if (data.tool_name === 'Write') lines = changedLines(current, input.content || '');
  else {
    const times = input.replace_all && input.old_string ? current.split(input.old_string).length - 1 : 1;
    lines = changedLines(input.old_string || '', input.new_string || '') * times;
  }
  const before = used(data.session_id);
  if (before + lines > LIMIT) {
    deny(`the main session has changed ${before} lines of code for this request; ${lines} more would pass the ${LIMIT}-line limit. ${ASK}`);
  }
  save(data.session_id, before + lines);
}

const PATHS = /[\w./~-]+\.(?:jsx?|cjs|mjs|tsx?|css|py|sh)\b/g;
const IN_PLACE = /(^|[\s;&|(])(g?sed\s+(-\w+\s+)*-\w*i|perl\s+(-\w+\s+)*-\w*i)/;
const HEREDOC_SCRIPT = /^[^\n]*\b(?:python3?|node|ruby|perl)\b[^\n]*<<-?\s*(['"]?)(\w+)\1[^\n]*\n[\s\S]*?\n\s*\2(?=\n|$)/gm;
const INLINE_SCRIPT = /\b(?:python3?|node|ruby|perl)\s+-\w*[ce]\s+(?:'[^']*'|"(?:\\[\s\S]|[^"\\])*")/g;
const WRITES = /writeFile|appendFile|createWriteStream|write_text|\.write\(|open\([^)]*,\s*['"][wa+]/;

function checkBash(data) {
  const command = (data.tool_input || {}).command || '';
  const hit = text => (text.match(PATHS) || []).find(p => gated(p, data.cwd));
  const shell = command.replace(/<<-?\s*(['"]?)(\w+)\1([^\n]*)\n[\s\S]*?\n\s*\2(?=\n|$)/g, '$3');
  const inPlace = shell.split(/\n|;|&&|\|\|/).filter(part => IN_PLACE.test(part)).map(hit).find(Boolean);
  const redirect = (shell.match(/(>>?|\btee\s+(-a\s+)?)\s*['"]?[\w./~-]+/g) || []).map(hit).find(Boolean);
  // Only paths named inside the script count, not ones elsewhere in the command.
  const scripts = (command.match(HEREDOC_SCRIPT) || []).concat(shell.match(INLINE_SCRIPT) || []);
  const script = scripts.filter(text => WRITES.test(text)).map(hit).find(Boolean);
  const file = inPlace || redirect || script;
  if (file) deny(`this command writes code (${file}) where the size cannot be counted. Use Edit for a change within ${LIMIT} lines. ${ASK}`);
}

if (!LIMIT) process.exit(0);

let raw = '';
process.stdin.on('data', d => { raw += d; });
process.stdin.on('end', () => {
  let data;
  try { data = JSON.parse(raw); } catch (e) { process.exit(0); }
  if (data.agent_id || !data.session_id) process.exit(0);
  if (data.hook_event_name === 'UserPromptSubmit') {
    if (!AUTOMATED.test(data.prompt || '')) save(data.session_id, 0);
  } else if (data.tool_name === 'Bash') checkBash(data);
  else checkEdit(data);
  process.exit(0);
});
