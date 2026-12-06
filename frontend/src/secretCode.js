// Each settings toggle appears an even number of times, so it ends where it began.
const SECRET_SEQUENCE = ['spell', 'spell', 'low', 'spell', 'low', 'spell', 'low', 'low'];
const DIFFICULTY_SECRET_SEQUENCE = ['easy', 'hard', 'easy', 'super-hard', 'hell', 'normal'];
const SECRET_COINS = 100;
const SECRET_IDLE_MS = 5000;

function createSecretTracker(now = Date.now, sequence = SECRET_SEQUENCE) {
  const presses = [];
  let lastAt = 0;
  return function press(token) {
    const at = now();
    if (at - lastAt > SECRET_IDLE_MS) presses.length = 0;
    lastAt = at;
    presses.push(token);
    if (presses.length > sequence.length) presses.shift();
    if (presses.length !== sequence.length || !sequence.every((step, index) => step === presses[index])) return false;
    presses.length = 0;
    return true;
  };
}

module.exports = {SECRET_SEQUENCE, DIFFICULTY_SECRET_SEQUENCE, SECRET_COINS, SECRET_IDLE_MS, createSecretTracker};
