const express = require('express');
const cors = require('cors');
const http = require('http');
const fs = require('fs');
const path = require('path');
const bodyParser = require('body-parser');
const mapRouter = require('./routes/map');
const itemdb = require('./db/itemdb');
const playerdb = require('./db/playerdb');
const runtime = require('./game/runtime');
const { playLog } = require('./game/playLog');
const { runStore, BOARDS } = require('./db/runStore');
const { attachGameplay } = require('./game/gameplayTransport');
const { accountRoutes, currentSession } = require('./routes/account');
const { createScoresRouter } = require('./routes/scores');

// A dropped socket (network blip, Render instance swap) keeps its player for a
// short grace period so the reconnecting client can reclaim it.
const RECONNECT_GRACE_MS = 8000;

function createServer({ reconnectGraceMs = RECONNECT_GRACE_MS, gameplay = true } = {}) {
  const app = express();

  app.use(cors());
  app.use('/account', accountRoutes());
  // Mounted before the 8mb JSON parser: reviews carry their own 16kb limit.
  app.use('/reviews', require('./routes/reviews')());
  // Browser solo runs submit their result here (own 32kb limit).
  app.use('/scores', createScoresRouter());
  app.use(bodyParser.json({ limit: '8mb' })); // memo screenshots
  app.use(bodyParser.urlencoded({ extended: true }));

  app.use('/map', (req, res, next) => {
    if (gameplay || req.path === '/client-error' || /^\/player\/[^/]+\/memo$/.test(req.path)) return next();
    if (req.method === 'GET' && req.path === '/player') return res.json([]);
    return res.status(503).json({ error: 'Server gameplay is disabled.' });
  }, mapRouter);
  app.use('/lab', require('./routes/lab'));
  app.get('/healthz', (req, res) => {
    res.json({ ok: true, dbReady: true, storage: 'memory', scoreboard: runStore.storage });
  });
  // Scoreboard: best runs per difficulty or PvP.
  app.get('/scores', async (req, res) => {
    const board = BOARDS.includes(req.query.board) ? req.query.board : 'pve';
    const session = await currentSession(req).catch(() => null);
    const entries = await runStore.top(board, req.query.limit, { viewerAccountId: session?.accountId || null });
    res.set('Cache-Control', 'no-store');
    res.json({ board, storage: runStore.storage, entries });
  });

  // Serve the production React build from the same port when available.
  const buildDir = path.join(__dirname, '../../frontend/build');
  if (fs.existsSync(path.join(buildDir, 'index.html'))) {
    app.use(express.static(buildDir));
    app.get('/', (req, res) => {
      res.sendFile(path.join(buildDir, 'index.html'));
    });
  } else {
    app.get('/', (req, res) => {
      res.status(418).send('Hi');
    });
  }

  const server = http.createServer(app);
  let io = null;
  if (gameplay) {
    const socketIo = require('socket.io');
    io = socketIo(server, { cors: { origin: '*' }, perMessageDeflate: false, pingInterval: 25000, pingTimeout: 20000 });
    attachGameplay(io, { reconnectGraceMs });
  }
  return { app, server, io };
}

function boot() {
  // Flush unfinished runs to disk when the server is stopped.
  for (const signal of ['SIGINT', 'SIGTERM']) {
    process.once(signal, () => {
      playLog.endAll('shutdown');
      runtime.stop();
      // Let scoreboard writes for the runs just ended reach MongoDB.
      runStore.flush().finally(() => process.exit(0));
    });
  }

  playerdb.clear();
  itemdb.clear();

  playLog.onEnd(summary => runStore.record(summary));
  runStore.connect(process.env.MONGODB_URI);

  const { server } = createServer({ gameplay: false });

  const port = Number(process.env.PORT) || 8080;
  server.listen(port, () => console.log(`Listening on port ${port} (server gameplay disabled)`));
  return { server, io: null };
}

if (require.main === module) boot();

module.exports = { createServer, boot };
