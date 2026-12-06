// Review-reward coins and the device id, kept in localStorage.
const COINS_KEY = 'tourne-sabre-coins';
const DEVICE_KEY = 'tourne-sabre-device-id';
const CHANGE_EVENT = 'tourne-sabre-coins-change';

function readCoins() {
  try {
    const value = Math.floor(Number(window.localStorage.getItem(COINS_KEY)));
    return Number.isFinite(value) && value > 0 ? value : 0;
  } catch (err) {
    return 0;
  }
}

function writeCoins(value) {
  try { window.localStorage.setItem(COINS_KEY, String(value)); } catch (err) { /* private mode */ }
  if (typeof window.dispatchEvent === 'function' && typeof CustomEvent === 'function') {
    window.dispatchEvent(new CustomEvent(CHANGE_EVENT, {detail: value}));
  }
}

function getCoins() {
  return readCoins();
}

function addCoins(amount) {
  const add = Math.floor(Number(amount));
  if (!(add > 0)) return readCoins();
  const total = readCoins() + add;
  writeCoins(total);
  return total;
}

// Returns true and deducts when the wallet covers the amount.
function spendCoins(amount) {
  const cost = Math.floor(Number(amount));
  const have = readCoins();
  if (!(cost > 0) || have < cost) return false;
  writeCoins(have - cost);
  return true;
}

// Calls listener(total) on every wallet change (also from other tabs); returns an unsubscribe function.
function subscribeCoins(listener) {
  const onChange = () => listener(readCoins());
  const onStorage = e => { if (e.key === COINS_KEY || e.key === null) onChange(); };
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

module.exports = {getCoins, addCoins, spendCoins, subscribeCoins, getDeviceId};
