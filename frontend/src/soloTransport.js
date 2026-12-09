import {API_ORIGIN} from './apiConfig';
import {getDeviceId} from './coins';
import {localUnlockMode} from './localUnlockMode';
const {getAchievementState, recordRunForAchievements} = require('./metaStore');

const ACK_TIMEOUT_MS = 3000;

export class SoloTransport {
  constructor() {
    this.connected = false;
    this.error = null;
    this.listeners = new Map();
    this.pending = new Map();
    this.nextRequestId = 1;
    try {
      const hash = process.env.REACT_APP_SOLO_WORKER_HASH || '';
      const url = `${process.env.PUBLIC_URL || ''}/solo-engine.js${hash ? `?v=${encodeURIComponent(hash)}` : ''}`;
      this.worker = new Worker(url);
      this.worker.onmessage = event => this.receive(event.data);
      this.worker.onerror = event => this.fail(event.message || 'Local game worker failed');
      this.worker.onmessageerror = () => this.fail('Local game worker message could not be read');
    } catch (error) {
      this.worker = null;
      this.fail(error.message || 'Local game worker could not start');
    }
  }

  on(event, listener) {
    if (!this.listeners.has(event)) this.listeners.set(event, new Set());
    this.listeners.get(event).add(listener);
    return this;
  }

  off(event, listener) {
    this.listeners.get(event)?.delete(listener);
  }

  receive(message) {
    if (!message) return;
    if (Object.prototype.hasOwnProperty.call(message, 'requestId')) {
      const pending = this.pending.get(message.requestId);
      if (pending) {
        clearTimeout(pending.timer);
        this.pending.delete(message.requestId);
        pending.resolve((message.args || [])[0]);
      }
      return;
    }
    if (message.event === 'connect') this.connected = true;
    if (message.event === 'disconnect' || message.event === 'error') {
      this.fail(message.args?.[0]?.message || 'Local game worker disconnected');
      return;
    }
    this.dispatch(message.event, message.args || []);
  }

  dispatch(event, args) {
    const listeners = this.listeners.get(event);
    if (listeners) listeners.forEach(listener => listener(...args));
  }

  fail(message) {
    this.error = message;
    this.connected = false;
    if (this.worker) this.worker.terminate();
    this.worker = null;
    this.pending.forEach(({timer, resolve}) => {
      clearTimeout(timer);
      resolve(null);
    });
    this.pending.clear();
  }

  emit(event, ...args) {
    const callback = typeof args[args.length - 1] === 'function' ? args.pop() : null;
    if (!this.connected) {
      if (callback) callback(null);
      return;
    }
    const message = {event, args};
    if (callback) {
      const requestId = this.nextRequestId++;
      message.requestId = requestId;
      const timer = setTimeout(() => {
        this.pending.delete(requestId);
        callback(null);
      }, ACK_TIMEOUT_MS);
      this.pending.set(requestId, {timer, resolve: callback});
    }
    try {
      this.worker.postMessage(message);
    } catch (error) {
      this.fail(error.message || 'Local game worker message failed');
    }
  }
}

export const soloTransport = new SoloTransport();

const SCORES_PATH = process.env.NODE_ENV === 'development' ? '/api/scores' : '/scores';

// A finished solo run goes to the public scoreboard. Failures only lose that
// one row, so they are not shown to the player.
soloTransport.on('run:end', summary => {
  if (!summary) return;
  recordRunForAchievements(summary);
  if (localUnlockMode || typeof fetch !== 'function') return;
  const ach = getAchievementState();
  const payload = Object.assign({}, summary, {
    titleId: ach.equippedTitle || undefined,
    badgeId: ach.equippedBadge || undefined,
      deviceId: getDeviceId(),
  });
  fetch(SCORES_PATH, {
      credentials: 'same-origin',
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({summary: payload}),
    keepalive: true,
  }).catch(() => {});
});
