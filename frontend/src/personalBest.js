const STORAGE_PREFIX = 'tourne-sabre-personal-best:';
const sessionBests = new Map();

export function readPersonalBest(difficulty) {
  try {
    const saved = window.localStorage.getItem(STORAGE_PREFIX + difficulty);
    const xp = saved === null ? null : Number(saved);
    if (Number.isFinite(xp) && xp >= 0) return Math.max(xp, sessionBests.get(difficulty) ?? 0);
  } catch { /* Use the in-memory record when storage is unavailable. */ }
  return sessionBests.get(difficulty) ?? null;
}

export function savePersonalBest(difficulty, xp) {
  if (!Number.isFinite(xp) || xp < 0 || xp <= (readPersonalBest(difficulty) ?? -1)) return false;
  try {
    window.localStorage.setItem(STORAGE_PREFIX + difficulty, String(xp));
    sessionBests.delete(difficulty);
  } catch {
    sessionBests.set(difficulty, xp);
  }
  return true;
}
