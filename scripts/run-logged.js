const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const { constants } = require('node:os');
const path = require('node:path');
const { stripVTControlCharacters } = require('node:util');

const ROOT = path.resolve(__dirname, '..');
const LOGS = path.join(ROOT, 'output', 'run-logs');

function readLog(fd, position, size) {
  const buffer = Buffer.alloc(size);
  const bytes = fs.readSync(fd, buffer, 0, size, position);
  return stripVTControlCharacters(buffer.toString('utf8', 0, bytes));
}

function runLogged(label, command, args, options = {}) {
  fs.mkdirSync(LOGS, { recursive: true, mode: 0o700 });
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const directory = fs.mkdtempSync(path.join(LOGS, `${stamp}-${label}-`));
  const logfile = path.join(directory, 'output.log');
  const fd = fs.openSync(logfile, 'wx+', 0o600);
  const startedAt = Date.now();
  try {
    const result = spawnSync(command, args, { ...options, stdio: ['inherit', fd, fd] });
    if (result.error) fs.writeSync(fd, `\n${result.error.message}\n`);
    const status = result.status ?? (result.signal ? 128 + constants.signals[result.signal] : 1);
    const elapsed = ((Date.now() - startedAt) / 1000).toFixed(1);
    const warning = !status && /compiled with warnings/i.test(readLog(fd, 0, 4096));
    const summary = `[${label}] exit ${status}, ${elapsed}s${warning ? ', 경고 있음' : ''} · ${logfile}`;
    if (status === 0) {
      console.log(summary);
    } else {
      const size = fs.fstatSync(fd).size;
      const offset = Math.max(0, size - 8192);
      const tail = readLog(fd, offset, size - offset).trimEnd().split(/\r?\n/).slice(-12);
      console.error(summary);
      for (const line of tail) {
        if (line) console.error(line.length > 240 ? `${line.slice(0, 240)}…` : line);
      }
    }
    return status;
  } finally {
    fs.closeSync(fd);
  }
}

function buildFrontend(root = ROOT) {
  const env = { ...process.env };
  const nodeOptions = env.NODE_OPTIONS || '';
  const legacyProvider = '--openssl-legacy-provider';
  if (!nodeOptions.split(/\s+/).includes(legacyProvider)) {
    env.NODE_OPTIONS = `${nodeOptions} ${legacyProvider}`.trim();
  }
  return runLogged('frontend-build', 'npm', ['run', 'build'], { cwd: path.join(root, 'frontend'), env });
}

if (require.main === module) {
  const [task, ...args] = process.argv.slice(2);
  if (args.length === 0 && task === 'frontend-build') {
    process.exitCode = buildFrontend();
  } else if (args.length === 0 && task === 'push-main') {
    process.exitCode = runLogged('push-main', 'git', ['push', 'origin', 'main'], { cwd: ROOT });
  } else {
    console.error('Usage: node scripts/run-logged.js frontend-build|push-main');
    process.exitCode = 2;
  }
}

module.exports = { buildFrontend, runLogged };
