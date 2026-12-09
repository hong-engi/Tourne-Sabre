// Full account reset: wipes server progress for a signed-in account, then every local progress key.
const KEEP_KEYS = [
  'tourne-sabre-device-id',
  'tourne-sabre-low-spec-mode',
  'tourne-sabre-control-mode',
  'tourne-sabre-touch-move-mode',
  'tourne-sabre-nickname',
];
const ACCOUNT_PATH = process.env.NODE_ENV === 'development' ? '/api/account' : '/account';

function clearLocalProgress() {
  try {
    const storage = window.localStorage;
    const doomed = [];
    for (let i = 0; i < storage.length; i += 1) {
      const key = storage.key(i);
      if (key && (key.indexOf('tourne-sabre') === 0 || key.indexOf('ts_controls_tutorial') === 0) && KEEP_KEYS.indexOf(key) < 0) doomed.push(key);
    }
    doomed.forEach(key => storage.removeItem(key));
  } catch (err) { /* private mode */ }
}

// Resolves true when everything was wiped; false if the server refused (local data is then kept).
export async function resetAccountProgress(accountId) {
  if (accountId) {
    try {
      const res = await fetch(ACCOUNT_PATH + '/reset', {
        method: 'POST',
        credentials: 'same-origin',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({accountId}),
      });
      if (!res.ok) return false;
    } catch (err) { return false; }
  }
  clearLocalProgress();
  return true;
}
