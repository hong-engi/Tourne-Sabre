const { spawnSync } = require('node:child_process');
const crypto = require('node:crypto');
const fs = require('node:fs');
const { constants } = require('node:os');
const path = require('node:path');
const { stripVTControlCharacters } = require('node:util');

const ROOT = path.resolve(__dirname, '..');
const LOGS = path.join(ROOT, 'output', 'run-logs');
const SLEEP_ARRAY = new Int32Array(new SharedArrayBuffer(4));
const LOCK_POLL_MS = 500;
const LOCK_STALE_MS = 15 * 60 * 1000;
const LOCK_PARSE_GRACE_MS = 5000;

function sleepSync(ms) {
  Atomics.wait(SLEEP_ARRAY, 0, 0, ms);
}

function isProcessAlive(pid) {
  if (!Number.isInteger(pid) || pid <= 0) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return error.code === 'EPERM';
  }
}

function readLockInfo(lockPath) {
  try {
    const stat = fs.statSync(lockPath);
    const raw = fs.readFileSync(lockPath, 'utf8').trim();
    if (!raw) return { stat, info: null };
    try {
      return { stat, info: JSON.parse(raw) };
    } catch {
      return { stat, info: null };
    }
  } catch (error) {
    if (error.code === 'ENOENT') return null;
    throw error;
  }
}

function isLockStale(entry) {
  if (!entry) return false;
  const ageMs = Date.now() - entry.stat.mtimeMs;
  if (ageMs > LOCK_STALE_MS) return true;
  if (!entry.info) return ageMs > LOCK_PARSE_GRACE_MS;
  return !isProcessAlive(entry.info.pid);
}

function withFileLock(name, fn) {
  fs.mkdirSync(LOGS, { recursive: true, mode: 0o700 });
  const lockPath = path.join(LOGS, `.${name}.lock`);
  const token = crypto.randomBytes(8).toString('hex');
  const payload = JSON.stringify({ pid: process.pid, token, startedAt: new Date().toISOString() }) + '\n';
  let notified = false;
  let lastStaleIno = null;

  while (true) {
    try {
      const fd = fs.openSync(lockPath, 'wx', 0o600);
      try {
        fs.writeSync(fd, payload);
      } finally {
        fs.closeSync(fd);
      }
      break;
    } catch (error) {
      if (error.code !== 'EEXIST') throw error;
      const entry = readLockInfo(lockPath);
      if (!entry) continue;
      if (isLockStale(entry)) {
        if (lastStaleIno === entry.stat.ino) {
          try {
            fs.unlinkSync(lockPath);
          } catch (unlinkError) {
            if (unlinkError.code !== 'ENOENT') throw unlinkError;
          }
          lastStaleIno = null;
          continue;
        }
        lastStaleIno = entry.stat.ino;
      } else {
        lastStaleIno = null;
        if (!notified) {
          const owner = entry.info?.pid ? `pid ${entry.info.pid}` : '다른 프로세스';
          console.error(`[${name}] 다른 빌드가 진행 중이어서 대기합니다 (${owner})`);
          notified = true;
        }
      }
      sleepSync(LOCK_POLL_MS);
    }
  }

  try {
    return fn();
  } finally {
    const current = readLockInfo(lockPath);
    if (current?.info?.token === token) {
      try {
        fs.unlinkSync(lockPath);
      } catch (error) {
        if (error.code !== 'ENOENT') throw error;
      }
    }
  }
}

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
  return withFileLock('frontend-build', () => {
    const env = { ...process.env };
    const nodeOptions = env.NODE_OPTIONS || '';
    const legacyProvider = '--openssl-legacy-provider';
    if (!nodeOptions.split(/\s+/).includes(legacyProvider)) {
      env.NODE_OPTIONS = `${nodeOptions} ${legacyProvider}`.trim();
    }
    return runLogged('frontend-build', 'npm', ['run', 'build'], { cwd: path.join(root, 'frontend'), env });
  });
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
