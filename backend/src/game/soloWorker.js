const { attachGameplay, debugBoss } = require('./gameplayTransport');
const runtime = require('./runtime');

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
