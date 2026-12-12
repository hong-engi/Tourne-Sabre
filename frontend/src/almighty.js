// Almighty mode (lobby secret word "almighty"): every currency reads as unlimited and spending deducts nothing.
// The flag lives in this device's localStorage; typing the word again turns it off.
const ALMIGHTY_KEY = 'arcblade-almighty';
const CURRENCY_GAIN_KEY = 'arcblade-currency-gain-10x';
const CURRENCY_GAIN_MULTIPLIER = 10;
const ALMIGHTY_WORD = 'almighty';
const ALMIGHTY_AMOUNT = 999999999;
const CHANGE_EVENTS = ['arcblade-coins-change', 'arcblade-meta-change'];

function isAlmighty() {
  try { return window.localStorage.getItem(ALMIGHTY_KEY) === '1'; } catch (err) { return false; }
}

function setAlmighty(on) {
  try {
    if (on) window.localStorage.setItem(ALMIGHTY_KEY, '1');
    else window.localStorage.removeItem(ALMIGHTY_KEY);
  } catch (err) { /* private mode */ }
  if (typeof window.dispatchEvent === 'function' && typeof CustomEvent === 'function') {
    for (let i = 0; i < CHANGE_EVENTS.length; i++) {
      window.dispatchEvent(new CustomEvent(CHANGE_EVENTS[i], { detail: { earned: false, delta: null } }));
    }
  }
  return !!on;
}

function toggleAlmighty() {
  return setAlmighty(!isAlmighty());
}

function enableCurrencyGainBoost() {
  try {
    window.localStorage.setItem(CURRENCY_GAIN_KEY, '1');
    return true;
  } catch (err) {
    return false;
  }
}

function currencyGainMultiplier() {
  try {
    if (window.localStorage.getItem(CURRENCY_GAIN_KEY) === '1') return CURRENCY_GAIN_MULTIPLIER;
  } catch (err) { /* storage may be blocked */ }
  return 1;
}

function scaleCurrencyReward(reward, multiplier) {
  if (multiplier === 1) return reward;
  const scaled = Object.assign({}, reward);
  const currencies = ['coins', 'shards', 'seals', 'essences'];
  for (let i = 0; i < currencies.length; i++) {
    const key = currencies[i];
    if (scaled[key] > 0) scaled[key] *= multiplier;
  }
  return scaled;
}

// Shows unlimited balances as ∞.
function formatAmount(value) {
  const n = Number(value) || 0;
  return n >= ALMIGHTY_AMOUNT ? '∞' : n.toLocaleString();
}

// Returns a function fed each typed key; it answers true when the last keys spell the word.
function createCodeTracker(word) {
  let typed = '';
  return function press(key) {
    if (typeof key !== 'string' || key.length !== 1) return false;
    typed = (typed + key.toLowerCase()).slice(-word.length);
    if (typed !== word) return false;
    typed = '';
    return true;
  };
}

module.exports = {
  ALMIGHTY_AMOUNT: ALMIGHTY_AMOUNT,
  ALMIGHTY_WORD: ALMIGHTY_WORD,
  isAlmighty: isAlmighty,
  setAlmighty: setAlmighty,
  toggleAlmighty: toggleAlmighty,
  CURRENCY_GAIN_MULTIPLIER: CURRENCY_GAIN_MULTIPLIER,
  enableCurrencyGainBoost: enableCurrencyGainBoost,
  currencyGainMultiplier: currencyGainMultiplier,
  scaleCurrencyReward: scaleCurrencyReward,
  formatAmount: formatAmount,
  createCodeTracker: createCodeTracker,
};
