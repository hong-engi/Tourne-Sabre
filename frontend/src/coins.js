// Review-reward coins and the device id. Guests keep coins in localStorage; a signed-in
// account keeps them on the server (POST /account/coins with deltas) and caches them here.
const {ALMIGHTY_AMOUNT, isAlmighty} = require('./almighty');
const {localUnlockStorageKey} = require('./localUnlockMode');
const COINS_KEY = localUnlockStorageKey('tourne-sabre-coins');
const DEVICE_KEY = 'tourne-sabre-device-id';
const CHANGE_EVENT = 'tourne-sabre-coins-change';
const ACCOUNT_PATH = process.env.NODE_ENV === 'development' ? '/api/account' : '/account';

let accountId = null;
let flushing = false;

const cacheKey = id => 'tourne-sabre-coins:' + id;
const pendingKey = id => 'tourne-sabre-coins-pending:' + id;
const importKey = id => 'tourne-sabre-coins-imported:' + id;

function readInt(key) {
  try {
    const value = Math.floor(Number(window.localStorage.getItem(key)));
    return Number.isFinite(value) ? value : 0;
  } catch (err) {
    return 0;
  }
}

function writeInt(key, value) {
  try { window.localStorage.setItem(key, String(value)); } catch (err) { /* private mode */ }
}

function notify(earned = false) {
  if (typeof window.dispatchEvent === 'function' && typeof CustomEvent === 'function') {
    window.dispatchEvent(new CustomEvent(CHANGE_EVENT, {detail: {earned: earned}}));
  }
}

function readCoins() {
  return Math.max(0, readInt(accountId ? cacheKey(accountId) : COINS_KEY));
}

function writeCoins(value, earned) {
  writeInt(accountId ? cacheKey(accountId) : COINS_KEY, Math.max(0, value));
  notify(earned);
}

// Sends the queued delta for the bound account; the server total then replaces the cache.
function flushCoins() {
  const id = accountId;
  if (!id || flushing || typeof fetch !== 'function') return;
  const delta = readInt(pendingKey(id));
  flushing = true;
  fetch(ACCOUNT_PATH + '/coins', {
    method: 'POST',
    credentials: 'same-origin',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({accountId: id, delta: delta}),
  }).then(response => {
    if (!response.ok) throw new Error('Coin sync failed');
    return response.json();
  }).then(result => {
    // A refused spend (not enough coins on the server) is dropped, not retried.
    writeInt(pendingKey(id), readInt(pendingKey(id)) - delta);
    const left = readInt(pendingKey(id));
    if (accountId === id && result && result.account) {
      writeInt(cacheKey(id), Math.max(0, (result.account.coins || 0) + left));
      notify();
    }
    flushing = false;
    if (left && accountId === id) flushCoins();
  }).catch(() => { flushing = false; });
}

function queueDelta(delta) {
  if (!accountId || !delta) return;
  writeInt(pendingKey(accountId), readInt(pendingKey(accountId)) + delta);
  flushCoins();
}

// Called with the signed-in account (or null). Guest coins move into the account once.
function bindCoinAccount(account) {
  const id = account && account.id ? account.id : null;
  if (id === accountId) {
    if (id && account && Number.isFinite(account.coins) && !readInt(pendingKey(id)) && !flushing) {
      writeInt(cacheKey(id), account.coins);
      notify();
    }
    return;
  }
  accountId = id;
  if (id) {
    if (Number.isFinite(account.coins)) writeInt(cacheKey(id), account.coins + readInt(pendingKey(id)));
    let imported = false;
    try { imported = window.localStorage.getItem(importKey(id)) === '1'; } catch (err) { imported = true; }
    const guest = Math.max(0, readInt(COINS_KEY));
    if (!imported) {
      try { window.localStorage.setItem(importKey(id), '1'); } catch (err) { /* private mode */ }
      if (guest > 0) {
        writeInt(COINS_KEY, 0);
        writeInt(cacheKey(id), readInt(cacheKey(id)) + guest);
        writeInt(pendingKey(id), readInt(pendingKey(id)) + guest);
      }
    }
    flushCoins();
  }
  notify();
}

function getCoins() {
  return isAlmighty() ? ALMIGHTY_AMOUNT : readCoins();
}

// 판 동안 얻은 코인 합계(결과 화면용). 판 밖에서는 null이라 세지 않는다.
let runCoinTally = null;
function startRunCoinTally() { runCoinTally = 0; }
function takeRunCoinTally() {
  const n = runCoinTally || 0;
  runCoinTally = null;
  return n;
}

function addCoins(amount) {
  const add = Math.floor(Number(amount));
  if (!(add > 0)) return readCoins();
  if (runCoinTally !== null) runCoinTally += add;
  const total = readCoins() + add;
  writeCoins(total, true);
  queueDelta(add);
  return total;
}

// Returns true and deducts when the wallet covers the amount.
function spendCoins(amount) {
  const cost = Math.floor(Number(amount));
  if (cost > 0 && isAlmighty()) return true;
  const have = readCoins();
  if (!(cost > 0) || have < cost) return false;
  writeCoins(have - cost);
  queueDelta(-cost);
  return true;
}

// Account sync and storage events update the balance without triggering the earning callback.
function subscribeCoins(listener, onEarned) {
  const onChange = event => {
    listener(getCoins());
    if (onEarned && event.detail.earned) onEarned();
  };
  const onStorage = e => { if (e.key === null || String(e.key).indexOf(COINS_KEY) === 0) listener(getCoins()); };
  window.addEventListener(CHANGE_EVENT, onChange);
  window.addEventListener('storage', onStorage);
  return () => {
    window.removeEventListener(CHANGE_EVENT, onChange);
    window.removeEventListener('storage', onStorage);
  };
}

function randomId(length) {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789_-';
  const bytes = new Uint8Array(length);
  if (window.crypto && window.crypto.getRandomValues) window.crypto.getRandomValues(bytes);
  else for (let i = 0; i < length; i++) bytes[i] = Math.floor(Math.random() * 256);
  let out = '';
  for (let i = 0; i < length; i++) out += chars[bytes[i] % chars.length];
  return out;
}

function getDeviceId() {
  try {
    const saved = window.localStorage.getItem(DEVICE_KEY);
    if (saved && /^[A-Za-z0-9_-]{16,}$/.test(saved)) return saved;
    const id = randomId(24);
    window.localStorage.setItem(DEVICE_KEY, id);
    return id;
  } catch (err) {
    return randomId(24);
  }
}

module.exports = {getCoins, addCoins, spendCoins, subscribeCoins, getDeviceId, bindCoinAccount, flushCoins, startRunCoinTally, takeRunCoinTally};
