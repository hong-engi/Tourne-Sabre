// The game was renamed from Tourne Sabre to ArcBlade. Move saved data from the
// old 'tourne-sabre…' localStorage keys to the new 'arcblade…' keys once, before
// any other module reads storage, so players keep their progress.
var OLD_PREFIX = 'tourne-sabre';
var NEW_PREFIX = 'arcblade';

function migrateLegacyStorage(storage) {
  if (!storage) return 0;
  var keys = [];
  var i;
  for (i = 0; i < storage.length; i++) {
    var key = storage.key(i);
    if (key && key.indexOf(OLD_PREFIX) === 0) keys.push(key);
  }
  for (i = 0; i < keys.length; i++) {
    var oldKey = keys[i];
    var newKey = NEW_PREFIX + oldKey.slice(OLD_PREFIX.length);
    if (storage.getItem(newKey) === null) storage.setItem(newKey, storage.getItem(oldKey));
    storage.removeItem(oldKey);
  }
  return keys.length;
}

try {
  if (typeof window !== 'undefined') migrateLegacyStorage(window.localStorage);
} catch (err) {
  // Storage can be unavailable (private mode, blocked cookies); the game still runs.
}

module.exports = {migrateLegacyStorage};
