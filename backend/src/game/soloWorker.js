const { attachGameplay, debugBoss } = require('./gameplayTransport');
const runtime = require('./runtime');
const { playLog } = require('./playLog');

const handlers = new Map();
const publish = (event, ...args) => self.postMessage({ event, args });

const socket = {
  on: (event, handle) => handlers.set(event, handle),
  emit: publish,
  broadcast: { emit() {} },
};

const transport = {
  engine: { clientsCount: 1 },
  sockets: { sockets: new Map([['solo', socket]]) },
  emit: publish,
  on(event, handle) {
    if (event === 'connection') handle(socket);
  },
};

attachGameplay(transport, { reconnectGraceMs: 0, allowDpsPractice: true });

// Track runs in memory (no files in a worker) and hand each finished summary
// to the page, which submits it to the scoreboard.
playLog.enabled = true;
playLog.write = () => {};
playLog.onEnd(summary => publish('run:end', summary));
playLog.onProgress(summary => publish('run:progress', summary));

self.onmessage = ({ data }) => {
  const { event, args = [], requestId } = data;
  const reply = (...result) => self.postMessage({ requestId, args: result });

  if (event === 'boss:debug' && process.env.NODE_ENV !== 'production') {
    const { id, boss } = args[0] || {};
    try {
      reply(debugBoss(id, boss));
    } catch (err) {
      reply({ ok: false, error: err.message });
    }
    return;
  }

  const handle = handlers.get(event);
  if (!handle) {
    if (requestId != null) reply({ ok: false, error: 'Unknown solo engine command' });
    return;
  }

  try {
    if (requestId == null) handle(...args);
    else handle(...args, reply);
    if (event === 'player:join' && socket.data.pid) runtime.start(transport);
    if (event === 'player:kill' && !socket.data.pid) runtime.stop();
  } catch (err) {
    if (requestId != null) reply({ ok: false, error: err.message });
    else console.error('Solo engine command failed:', event, err);
  }
};

publish('connect');
