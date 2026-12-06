const { execFileSync, spawn } = require('node:child_process');
const { createHash } = require('node:crypto');
const { readFileSync, writeFileSync } = require('node:fs');
const { createRequire } = require('node:module');
const path = require('node:path');
const { version, gameRevision } = require('./package.json');
const releaseModule = path.join(__dirname, 'src', 'version.js');

function readReleases() {
  const history = readFileSync(path.join(__dirname, 'VERSION_HISTORY.md'), 'utf8');
  return history.split(/^## /m).slice(1).flatMap(section => {
    const [title, ...lines] = section.split(/\r?\n/);
    const match = /^v(\S+)$/.exec(title.trim());
    return match ? [{version: match[1], changes: lines.filter(line => line.startsWith('- ')).map(line => line.slice(2))}] : [];
  });
}

function renderReleaseModule(releases) {
  const entries = releases.map(release => `  ${JSON.stringify(release)},`).join('\n');
  return `// Generated from VERSION_HISTORY.md by npm run version:sync.\nexport const RELEASES = [\n${entries}\n];\nexport const GAME_VERSION = RELEASES[0].version;\n`;
}

function syncVersion(releases) {
  const latest = releases[0]?.version;
  const match = /^(\d+\.\d+\.\d+)(?:\.([1-9]\d*))?([+-].+)?$/.exec(latest ?? '');
  if (!match) throw new Error('VERSION_HISTORY.md에 "## v1.2.3" 형식의 출시 제목을 추가해 주세요.');
  const [, base, revision, suffix = ''] = match;
  const target = base + suffix;
  const targetRevision = Number(revision ?? 0);
  if (!Number.isSafeInteger(targetRevision)) throw new Error(`게임 리비전 ${revision}을 저장할 수 없습니다.`);
  const lock = require('./package-lock.json');
  if (target !== version || target !== lock.version) {
    execFileSync('npm', ['version', target, '--allow-same-version', '--no-git-tag-version', '--ignore-scripts'], {
      cwd: __dirname, stdio: 'inherit',
    });
  }
  if (targetRevision !== gameRevision) {
    const file = path.join(__dirname, 'package.json');
    const pkg = JSON.parse(readFileSync(file, 'utf8'));
    pkg.gameRevision = targetRevision;
    writeFileSync(file, JSON.stringify(pkg, null, 2) + '\n');
  }
  const source = renderReleaseModule(releases);
  if (source !== readFileSync(releaseModule, 'utf8')) writeFileSync(releaseModule, source);
  console.log(`게임 버전 v${latest}`);
}

function buildSoloEngine(mode) {
  const requireFromReactScripts = createRequire(require.resolve('react-scripts/package.json'));
  const requireFromReactPreset = createRequire(requireFromReactScripts.resolve('babel-preset-react-app/package.json'));
  const webpack = requireFromReactScripts('webpack');
  const outputPath = path.join(__dirname, 'public');
  const filename = 'solo-engine.js';
  return new Promise((resolve, reject) => {
    webpack({
      mode,
      target: 'webworker',
      entry: path.resolve(__dirname, '../backend/src/game/soloWorker.js'),
      output: { path: outputPath, filename },
      devtool: false,
      node: { fs: 'empty' },
      plugins: [new webpack.DefinePlugin({ 'process.env.PLAY_LOG': JSON.stringify('0') })],
      module: {
        rules: [{
          test: /\.js$/,
          exclude: /node_modules/,
          use: {
            loader: requireFromReactScripts.resolve('babel-loader'),
            options: {
              babelrc: false,
              configFile: false,
              presets: [[requireFromReactPreset.resolve('@babel/preset-env'), { modules: false, targets: { chrome: '70' } }]],
            },
          },
        }],
      },
    }, (error, stats) => {
      if (error) return reject(error);
      if (stats.hasErrors()) return reject(new Error(stats.toString({ all: false, errors: true, errorDetails: true })));
      try {
        const contents = readFileSync(path.join(outputPath, filename));
        resolve(createHash('sha256').update(contents).digest('hex').slice(0, 12));
      } catch (readError) {
        reject(readError);
      }
    });
  });
}

async function run() {
  const [command, ...args] = process.argv.slice(2);
  const releases = readReleases();
  const latest = releases[0]?.version;
  if (command === 'sync-version') return syncVersion(releases);
  if (command !== 'start' && command !== 'build') throw new Error(`Unsupported react-scripts command: ${command}`);
  const packageVersion = gameRevision ? version.replace(/^(\d+\.\d+\.\d+)/, `$1.${gameRevision}`) : version;
  if (latest !== packageVersion) {
    throw new Error(`VERSION_HISTORY.md의 최신 출시 항목(${latest ? `v${latest}` : '없음'})과 package.json의 게임 버전(v${packageVersion})이 다릅니다. 출시 제목을 확인한 뒤 npm run version:sync --prefix frontend를 실행해 주세요.`);
  }
  if (readFileSync(releaseModule, 'utf8') !== renderReleaseModule(releases)) {
    throw new Error('버전 기록이 src/version.js에 반영되지 않았습니다. npm run version:sync --prefix frontend를 실행해 주세요.');
  }
  const hash = await buildSoloEngine(command === 'build' ? 'production' : 'development');
  const reactScripts = require.resolve('react-scripts/bin/react-scripts');
  const options = command === 'build' ? ['--require=./check-build-files.js'] : [];
  const child = spawn(process.execPath, [reactScripts, ...options, command, ...args], {
    cwd: __dirname,
    env: {
      ...process.env,
      REACT_APP_SOLO_WORKER_HASH: hash,
    },
    stdio: 'inherit',
  });
  for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => child.kill(signal));
  child.on('error', error => { console.error(error); process.exitCode = 1; });
  child.on('exit', code => { process.exitCode = code ?? 1; });
}

run().catch(error => { console.error(error); process.exitCode = 1; });
