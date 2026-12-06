const STORAGE_PREFIX = 'tourne-sabre-personal-best:';
const sessionBests = new Map();

export function readPersonalBest(difficulty, accountId = null) {
  const key = STORAGE_PREFIX + (accountId ? `account:${accountId}:` : '') + difficulty;
  try {
    const saved = window.localStorage.getItem(key);
    const xp = saved === null ? null : Number(saved);
    if (Number.isSafeInteger(xp) && xp >= 0) return Math.max(xp, sessionBests.get(key) ?? 0);
  } catch { /* Use the in-memory record when storage is unavailable. */ }
  return sessionBests.get(key) ?? null;
}

export function savePersonalBest(difficulty, xp, accountId = null) {
  if (!Number.isSafeInteger(xp) || xp < 0 || xp <= (readPersonalBest(difficulty, accountId) ?? -1)) return false;
  const key = STORAGE_PREFIX + (accountId ? `account:${accountId}:` : '') + difficulty;
  try {
    window.localStorage.setItem(key, String(xp));
    sessionBests.delete(key);
  } catch {
    sessionBests.set(key, xp);
  }
  return true;
}
