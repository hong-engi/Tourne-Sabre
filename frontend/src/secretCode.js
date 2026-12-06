// Hidden settings-menu code: pressing the two toggles in this order grants coins.
// Each token is a button's data-secret value; every toggle appears an even number of times, so it ends where it began.
const SECRET_SEQUENCE = ['spell', 'spell', 'low', 'spell', 'low', 'spell', 'low', 'low'];
const SECRET_COINS = 100;
const SECRET_IDLE_MS = 5000;

// Returns a function that takes each press's token and answers true when the sequence just completed.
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

module.exports = {SECRET_SEQUENCE, SECRET_COINS, SECRET_IDLE_MS, createSecretTracker};
