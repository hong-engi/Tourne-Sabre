const STORAGE_PREFIX = 'tourne-sabre-personal-best:';
const sessionBests = new Map();

export function readPersonalBestRun(difficulty, accountId = null) {
  const key = STORAGE_PREFIX + (accountId ? `account:${accountId}:` : '') + difficulty;
  const session = sessionBests.get(key);
  try {
    const saved = window.localStorage.getItem(key);
    const value = JSON.parse(saved);
    const record = typeof value === 'number' ? {xp: value} : value;
    if (Number.isSafeInteger(record?.xp) && record.xp >= 0 && record.xp > (session?.xp ?? -1)) return record;
  } catch { /* Use the in-memory record when storage is unavailable. */ }
  return session ?? null;
}

export function readPersonalBest(difficulty, accountId = null) {
  return readPersonalBestRun(difficulty, accountId)?.xp ?? null;
}

export function savePersonalBest(difficulty, xp, accountId = null, runId) {
  const previous = readPersonalBestRun(difficulty, accountId);
  if (!Number.isSafeInteger(xp) || xp < 0 || xp < (previous?.xp ?? -1)) return false;
  const improved = xp !== previous?.xp;
  if (!improved && (!runId || previous.runId)) return false;
  const record = {xp, runId};
  const key = STORAGE_PREFIX + (accountId ? `account:${accountId}:` : '') + difficulty;
  try {
    window.localStorage.setItem(key, JSON.stringify(record));
    sessionBests.delete(key);
  } catch {
    sessionBests.set(key, record);
  }
  return improved;
}
