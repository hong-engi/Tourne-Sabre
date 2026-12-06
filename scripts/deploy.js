#!/usr/bin/env node
// Render deploy with checks on both sides of the push.
//
//   node scripts/deploy.js            check origin/main, push it to release, verify the live site
//   node scripts/deploy.js --check [ref]  only the pre-deploy check (default origin/main; nothing is pushed)
//   node scripts/deploy.js --verify   only check the live site
//
// The pre-deploy check runs on a clean worktree of origin/main (never the working
// tree): the CommonJS helper test, the production build, then the runtime stage
// of the Dockerfile rebuilt file by file from its COPY lines and started with
// NODE_ENV=production, and finally headless Chrome must render the lobby.
// It catches the two failures that took the site down: a backend require missing
// from the image (Render keeps the old deploy) and a blank page from a bundle
// that throws at load.
const { spawn, spawnSync } = require('child_process');
const fs = require('fs');
const net = require('net');
const os = require('os');
const path = require('path');
const { buildFrontend, runLogged } = require('./run-logged');

const ROOT = path.resolve(__dirname, '..');
const SITE = process.env.DEPLOY_SITE || 'https://tourne-sabre-sg.onrender.com';
const CHROME = process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
// Rendered only once React mounts the lobby (the title id survives lobby redesigns).
const LOBBY_MARK = 'id="lobby-title"';
const DEPLOY_TIMEOUT_MS = 20 * 60 * 1000;

const log = msg => console.log(`[deploy] ${msg}`);
function fail(msg) {
  throw new Error(msg);
}
function run(cmd, args, opts = {}) {
  const r = spawnSync(cmd, args, { stdio: 'inherit', ...opts });
  if (r.status !== 0) fail(`${cmd} ${args.join(' ')} (exit ${r.status})`);
}
function out(cmd, args, opts = {}) {
  const r = spawnSync(cmd, args, { encoding: 'utf8', ...opts });
  if (r.status !== 0) fail(`${cmd} ${args.join(' ')}: ${r.stderr || r.stdout}`);
  return r.stdout.trim();
}
const sleep = ms => new Promise(r => setTimeout(r, ms));
function freePort() {
  return new Promise((resolve, reject) => {
    const s = net.createServer();
    s.listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => resolve(port)); });
    s.on('error', reject);
  });
}
async function fetchText(url, timeoutMs = 60000) {
  const res = await fetch(url, { signal: AbortSignal.timeout(timeoutMs), cache: 'no-store' });
  return { status: res.status, headers: res.headers, text: await res.text() };
}
function mainChunk(html) {
  const m = /static\/js\/main\.[0-9a-f]+\.chunk\.js/.exec(html);
  return m ? m[0] : null;
}

// Headless Chrome must render the React lobby with no uncaught error.
function checkLobby(url) {
  if (!fs.existsSync(CHROME)) fail(`Chrome이 없습니다 (${CHROME}). CHROME_PATH로 지정하세요.`);
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'deploy-chrome-'));
  try {
    const r = spawnSync(CHROME, ['--headless=new', '--disable-gpu', '--no-first-run', `--user-data-dir=${profile}`,
      '--enable-logging=stderr', '--v=0', '--virtual-time-budget=10000', '--dump-dom', url],
    { encoding: 'utf8', timeout: 120000 });
    const errors = (r.stderr || '').split('\n').filter(l => /Uncaught|is not defined|Cannot assign to read only/.test(l));
    if (errors.length) fail(`페이지에서 오류가 났습니다 (${url}):\n${errors.slice(0, 5).join('\n')}`);
    if (!(r.stdout || '').includes(LOBBY_MARK)) fail(`로비 화면이 그려지지 않았습니다 (${url}): 빈 화면일 가능성이 큽니다.`);
  } finally {
    fs.rmSync(profile, { recursive: true, force: true });
  }
}

// The Dockerfile's last stage, rebuilt from its COPY lines: a file the backend
// needs but the image leaves out fails here the same way it fails on Render.
function assembleImage(src, dest) {
  const lines = fs.readFileSync(path.join(src, 'Dockerfile'), 'utf8').split('\n');
  const lastFrom = lines.map(l => /^FROM\b/i.test(l.trim())).lastIndexOf(true);
  for (const raw of lines.slice(lastFrom + 1)) {
    const line = raw.trim();
    if (!/^COPY\b/i.test(line)) continue;
    const parts = line.split(/\s+/).slice(1);
    const fromStage = parts[0].startsWith('--from=');
    const args = parts.filter(p => !p.startsWith('--'));
    const target = path.join(dest, args.pop());
    const intoDir = args.length > 1 || /\/$/.test(parts[parts.length - 1]);
    const sources = [];
    for (const s of args) {
      const rel = fromStage ? s.replace(/^\/app\//, '') : s;
      if (/[*?]/.test(rel)) {
        const dir = path.join(src, path.dirname(rel));
        const re = new RegExp('^' + path.basename(rel).replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '[^/]*').replace(/\?/g, '.') + '$');
        for (const f of fs.readdirSync(dir)) if (re.test(f) && fs.statSync(path.join(dir, f)).isFile()) sources.push(path.join(dir, f));
      } else sources.push(path.join(src, rel));
    }
    for (const s of sources) {
      if (!fs.existsSync(s)) fail(`Dockerfile의 COPY 대상이 없습니다: ${path.relative(src, s)}`);
      const to = intoDir || fs.statSync(s).isFile() && /\/$/.test(target) ? path.join(target, path.basename(s)) : target;
      fs.mkdirSync(path.dirname(to), { recursive: true });
      fs.cpSync(s, to, { recursive: true });
    }
  }
}

async function startImage(dir) {
  const port = await freePort();
  const env = { ...process.env, NODE_ENV: 'production', PORT: String(port) };
  delete env.MONGODB_URI;
  const child = spawn(process.execPath, ['backend/src/app.js'], { cwd: dir, env, stdio: ['ignore', 'pipe', 'pipe'] });
  let output = '';
  child.stdout.on('data', d => { output += d; });
  child.stderr.on('data', d => { output += d; });
  const base = `http://127.0.0.1:${port}`;
  for (let i = 0; i < 60; i++) {
    if (child.exitCode !== null) fail(`프로덕션 서버가 시작하자마자 종료됐습니다:\n${output.slice(-3000)}`);
    try { if ((await fetchText(`${base}/healthz`, 2000)).status === 200) return { child, base, output: () => output }; } catch (e) { /* not up yet */ }
    await sleep(500);
  }
  child.kill();
  fail(`프로덕션 서버가 30초 안에 /healthz에 응답하지 않았습니다:\n${output.slice(-3000)}`);
}

async function check(ref) {
  const sha = out('git', ['rev-parse', ref], { cwd: ROOT });
  log(`배포 전 점검: ${ref} (${sha.slice(0, 8)})`);
  for (const pkg of ['frontend', 'backend']) {
    if (!fs.existsSync(path.join(ROOT, pkg, 'node_modules'))) fail(`${pkg}/node_modules가 없습니다. npm ci --prefix ${pkg} 먼저 실행하세요.`);
  }
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'deploy-check-'));
  const tree = path.join(tmp, 'tree'), image = path.join(tmp, 'image');
  let server = null;
  try {
    run('git', ['worktree', 'add', '--detach', '--quiet', tree, sha], { cwd: ROOT });
    fs.symlinkSync(path.join(ROOT, 'frontend', 'node_modules'), path.join(tree, 'frontend', 'node_modules'));

    const testStatus = runLogged('deploy-shared-modules', 'npx',
      ['react-scripts', 'test', '--watchAll=false', 'src/shared-modules.test.js'],
      { cwd: path.join(tree, 'frontend'), env: { ...process.env, CI: 'true' } });
    if (testStatus !== 0) fail('CommonJS 공유 모듈 검사에 실패했습니다.');
    if (buildFrontend(tree) !== 0) fail('프런트 프로덕션 빌드에 실패했습니다.');

    assembleImage(tree, image);
    fs.symlinkSync(path.join(ROOT, 'backend', 'node_modules'), path.join(image, 'backend', 'node_modules'));
    server = await startImage(image);
    const index = await fetchText(`${server.base}/`);
    const chunk = mainChunk(index.text);
    if (index.status !== 200 || !chunk) fail(`/ 응답이 이상합니다 (status ${index.status})`);
    if ((await fetchText(`${server.base}/${chunk}`)).status !== 200) fail(`번들을 받을 수 없습니다: ${chunk}`);

    checkLobby(`${server.base}/`);
    log(`점검 통과 (${sha.slice(0, 8)}, ${chunk})`);
    return { sha, chunk };
  } finally {
    if (server) server.child.kill();
    spawnSync('git', ['worktree', 'remove', '--force', tree], { cwd: ROOT });
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

async function verify({ chunk, pushedAt } = {}) {
  log(`배포 확인: ${SITE}`);
  const started = Date.now();
  let index = null, live = null;
  for (;;) {
    try {
      index = await fetchText(`${SITE}/`);
      live = mainChunk(index.text);
      if (!pushedAt) break;
      if (live && live === chunk) break;
      if (live) {
        const head = await fetch(`${SITE}/${live}`, { method: 'HEAD', cache: 'no-store' });
        const built = Date.parse(head.headers.get('last-modified') || '');
        if (built >= pushedAt) break;
      }
    } catch (e) { /* cold start or swap in progress */ }
    if (Date.now() - started > DEPLOY_TIMEOUT_MS) {
      fail(`20분 안에 새 버전이 올라오지 않았습니다 (지금 ${live || '응답 없음'}). Render 대시보드의 Events/Logs에서 빌드·시작 오류를 확인하세요.`);
    }
    await sleep(15000);
  }
  const health = await fetchText(`${SITE}/healthz`);
  if (health.status !== 200) fail(`/healthz ${health.status}: ${health.text.slice(0, 200)}`);
  checkLobby(`${SITE}/`);
  log(`배포 사이트 정상: ${live}, healthz ${health.text}`);
}

(async () => {
  const mode = process.argv[2] || '';
  if (mode === '--verify') return verify();
  run('git', ['fetch', '--quiet', 'origin', 'main', 'release'], { cwd: ROOT });
  if (mode === '--check') { await check(process.argv[3] || 'origin/main'); return; }
  const result = await check('origin/main');
  const release = out('git', ['rev-parse', 'origin/release'], { cwd: ROOT });
  if (release === result.sha) log('release가 이미 같은 커밋입니다. 배포 사이트만 확인합니다.');
  const pushedAt = Date.now() - 60000;
  if (release !== result.sha) {
    log(`release ← ${result.sha.slice(0, 8)} 푸시`);
    const pushStatus = runLogged('deploy-push', 'git', ['push', 'origin', `${result.sha}:refs/heads/release`], { cwd: ROOT });
    if (pushStatus !== 0) fail('release 푸시에 실패했습니다.');
  }
  await verify({ chunk: result.chunk, pushedAt: release === result.sha ? 0 : pushedAt });
})().catch(err => {
  console.error(`[deploy] 실패: ${err.message || err}`);
  process.exitCode = 1;
});
