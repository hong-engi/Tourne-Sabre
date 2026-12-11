describe('SoloTransport worker message format', () => {
  let OriginalWorker;
  let workers;

  beforeEach(() => {
    jest.resetModules();
    OriginalWorker = global.Worker;
    workers = [];
    global.Worker = jest.fn(function MockWorker(url) {
      this.url = url;
      this.posted = [];
      this.terminated = false;
      this.postMessage = jest.fn(msg => {
        this.posted.push(msg);
      });
      this.terminate = jest.fn(() => {
        this.terminated = true;
      });
      workers.push(this);
    });
  });

  afterEach(() => {
    global.Worker = OriginalWorker;
    jest.useRealTimers();
  });

  test('sends {event, args} and attaches requestId only when an ack callback is given', () => {
    const {SoloTransport} = require('./soloTransport');
    const transport = new SoloTransport();
    const worker = workers[workers.length - 1];
    expect(worker).toBeDefined();

    // Not connected yet: ack receives null and nothing is posted.
    const earlyAck = jest.fn();
    transport.emit('room:create', {mode: 'pve'}, earlyAck);
    expect(earlyAck).toHaveBeenCalledWith(null);
    expect(worker.posted).toHaveLength(0);

    // Connect event marks transport connected without dispatching to listeners unless registered.
    worker.onmessage({data: {event: 'connect', args: []}});
    expect(transport.connected).toBe(true);

    // Fire-and-forget emit has { event, args } with no requestId.
    transport.emit('input', {dx: 1, dy: 0});
    expect(worker.posted[0]).toEqual({event: 'input', args: [{dx: 1, dy: 0}]});
    expect(Object.prototype.hasOwnProperty.call(worker.posted[0], 'requestId')).toBe(false);

    // Ack emit attaches requestId and resolves with args[0] when reply arrives.
    const ack = jest.fn();
    transport.emit('room:create', {mode: 'pve'}, ack);
    const sent = worker.posted[1];
    expect(sent).toEqual({
      event: 'room:create',
      args: [{mode: 'pve'}],
      requestId: expect.any(Number),
    });

    worker.onmessage({data: {requestId: sent.requestId, args: [{ok: true}]}});
    expect(ack).toHaveBeenCalledWith({ok: true});
  });

  test('dispatches worker events and resolves pending acks with null on disconnect/error', () => {
    const {SoloTransport} = require('./soloTransport');
    const transport = new SoloTransport();
    const worker = workers[workers.length - 1];

    const onState = jest.fn();
    transport.on('state', onState);
    worker.onmessage({data: {event: 'connect', args: []}});
    worker.onmessage({data: {event: 'state', args: [{hp: 100}]}});
    expect(onState).toHaveBeenCalledWith({hp: 100});

    const pendingAck = jest.fn();
    transport.emit('room:leave', pendingAck);
    worker.onmessage({data: {event: 'disconnect', args: [{message: 'closed'}]}});

    expect(transport.connected).toBe(false);
    expect(worker.terminated).toBe(true);
    expect(pendingAck).toHaveBeenCalledWith(null);
  });
});
