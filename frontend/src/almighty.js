// Almighty mode (lobby secret word "almighty"): every currency reads as unlimited and spending deducts nothing.
// The flag lives in this device's localStorage; typing the word again turns it off.
const ALMIGHTY_KEY = 'tourne-sabre-almighty';
const ALMIGHTY_WORD = 'almighty';
const ALMIGHTY_AMOUNT = 999999999;
const CHANGE_EVENTS = ['tourne-sabre-coins-change', 'tourne-sabre-meta-change'];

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

// Shows unlimited balances as ∞.
function formatAmount(value) {
  const n = Number(value) || 0;
  return n >= ALMIGHTY_AMOUNT ? '∞' : n.toLocaleString();
}

// Returns a function fed each typed key; it answers true when the last keys spell the word.
function createAlmightyTracker() {
  let typed = '';
  return function press(key) {
    if (typeof key !== 'string' || key.length !== 1) return false;
    typed = (typed + key.toLowerCase()).slice(-ALMIGHTY_WORD.length);
    if (typed !== ALMIGHTY_WORD) return false;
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
  formatAmount: formatAmount,
  createAlmightyTracker: createAlmightyTracker,
};
