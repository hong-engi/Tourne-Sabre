const LOCAL_UNLOCK_WORD = 'unlockall';
const PARAM = 'unlock-all';
const location = typeof window === 'undefined' ? null : window.location;
const canUseLocalUnlockMode = Boolean(location &&
  ['localhost', '127.0.0.1', '[::1]'].indexOf(location.hostname) >= 0);
const localUnlockMode = canUseLocalUnlockMode && new URL(location.href).searchParams.get(PARAM) === '1';

function toggleLocalUnlockMode() {
  if (!canUseLocalUnlockMode) return;
  const url = new URL(location.href);
  if (localUnlockMode) url.searchParams.delete(PARAM);
  else url.searchParams.set(PARAM, '1');
  location.assign(url.href);
}

function localUnlockStorageKey(key) {
  return localUnlockMode ? key + ':local-unlock' : key;
}

module.exports = {LOCAL_UNLOCK_WORD, canUseLocalUnlockMode, localUnlockMode, toggleLocalUnlockMode, localUnlockStorageKey};
