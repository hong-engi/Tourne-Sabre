const { spawn } = require('node:child_process');
const { createHash } = require('node:crypto');
const { readFileSync } = require('node:fs');
const { createRequire } = require('node:module');
const path = require('node:path');
const { version, gameRevision } = require('./package.json');

const requireFromReactScripts = createRequire(require.resolve('react-scripts/package.json'));
const requireFromReactPreset = createRequire(requireFromReactScripts.resolve('babel-preset-react-app/package.json'));
const webpack = requireFromReactScripts('webpack');

function buildSoloEngine(mode) {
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
  if (command !== 'start' && command !== 'build') throw new Error(`Unsupported react-scripts command: ${command}`);
  const hash = await buildSoloEngine(command === 'build' ? 'production' : 'development');
  const reactScripts = require.resolve('react-scripts/bin/react-scripts');
  const options = command === 'build' ? ['--require=./check-build-files.js'] : [];
  const versionHistory = readFileSync(path.join(__dirname, 'VERSION_HISTORY.md'), 'utf8');
  const gameVersion = gameRevision ? version.replace(/^(\d+\.\d+\.\d+)/, `$1.${gameRevision}`) : version;
  const child = spawn(process.execPath, [reactScripts, ...options, command, ...args], {
    cwd: __dirname,
    env: {
      ...process.env,
      REACT_APP_SOLO_WORKER_HASH: hash,
      REACT_APP_VERSION: gameVersion,
      REACT_APP_VERSION_HISTORY: versionHistory,
    },
    stdio: 'inherit',
  });
  for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => child.kill(signal));
  child.on('error', error => { console.error(error); process.exitCode = 1; });
  child.on('exit', code => { process.exitCode = code ?? 1; });
}

run().catch(error => { console.error(error); process.exitCode = 1; });
