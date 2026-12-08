// Hidden rewards use the two settings toggles as inputs.
// Each token is a button's data-secret value; every toggle appears an even number of times, so it ends where it began.
const SECRET_SEQUENCE = ['spell', 'spell', 'low', 'spell', 'low', 'spell', 'low', 'low'];
const SECRET_COINS = 100;
const SECRET_SHARDS = 1000;
const SECRET_CURRENCY_AMOUNT = 100;
const SECRET_IDLE_MS = 5000;
const SWORD_SKIN_SEQUENCE = ['low', 'spell', 'spell', 'low', 'low', 'spell', 'spell', 'low'];

const SECRET_CODES = [
  { id: 'coins', label: '코인 +100', sequence: SECRET_SEQUENCE, reward: { coins: SECRET_COINS } },
  { id: 'shards', label: `결정 +${SECRET_SHARDS}`, sequence: ['low', 'low', 'spell', 'low', 'spell', 'low', 'spell', 'spell'], reward: { shards: SECRET_SHARDS } },
  { id: 'seals', label: '인장 +100', sequence: ['spell', 'spell', 'spell', 'low', 'low', 'low', 'spell', 'low'], reward: { seals: SECRET_CURRENCY_AMOUNT } },
  { id: 'essences', label: '정수 +100', sequence: ['low', 'low', 'low', 'spell', 'spell', 'spell', 'low', 'spell'], reward: { essences: SECRET_CURRENCY_AMOUNT } },
  { id: 'allCurrencies', label: `결정 +${SECRET_SHARDS} · 인장·정수 각 +${SECRET_CURRENCY_AMOUNT}`, sequence: ['spell', 'spell', 'low', 'low', 'spell', 'spell', 'low', 'low'], reward: { shards: SECRET_SHARDS, seals: SECRET_CURRENCY_AMOUNT, essences: SECRET_CURRENCY_AMOUNT } },
  { id: 'swordSkins', label: '모든 검 스킨 해금', sequence: SWORD_SKIN_SEQUENCE },
];

// Returns a function that takes each press's token and answers true when the legacy coin sequence just completed.
function createSecretTracker(now) {
  const clock = now || (() => Date.now());
  let index = 0;
  let lastAt = 0;
  return function press(token) {
    const at = clock();
    if (at - lastAt > SECRET_IDLE_MS) index = 0;
    lastAt = at;
    if (token === SECRET_SEQUENCE[index]) index += 1;
    else index = token === SECRET_SEQUENCE[0] ? 1 : 0;
    if (index < SECRET_SEQUENCE.length) return false;
    index = 0;
    return true;
  };
}

function createSecretCodeTracker(now) {
  const clock = now || (() => Date.now());
  let buffer = [];
  let lastAt = 0;
  return function press(token) {
    const at = clock();
    if (at - lastAt > SECRET_IDLE_MS) buffer = [];
    lastAt = at;
    if (!token) {
      buffer = [];
      return null;
    }
    buffer.push(token);
    if (buffer.length > 8) buffer.shift();
    if (buffer.length === 8) {
      for (let i = 0; i < SECRET_CODES.length; i++) {
        const entry = SECRET_CODES[i];
        let match = true;
        for (let j = 0; j < 8; j++) {
          if (buffer[j] !== entry.sequence[j]) { match = false; break; }
        }
        if (match) {
          buffer = [];
          return entry;
        }
      }
    }
    return null;
  };
}

module.exports = {
  SECRET_SEQUENCE: SECRET_SEQUENCE,
  SECRET_COINS: SECRET_COINS,
  SECRET_CURRENCY_AMOUNT: SECRET_CURRENCY_AMOUNT,
  SECRET_IDLE_MS: SECRET_IDLE_MS,
  SWORD_SKIN_SEQUENCE: SWORD_SKIN_SEQUENCE,
  SECRET_CODES: SECRET_CODES,
  createSecretTracker: createSecretTracker,
  createSecretCodeTracker: createSecretCodeTracker,
};
