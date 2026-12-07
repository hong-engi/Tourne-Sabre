// 3-currency wallet (shards, seals, essences) & permanent skill tree state.
// Guests keep data in localStorage; signed-in accounts sync via /account/currencies and /account/meta/*.
const {
  FIRST_KILL_BOSSES,
  FIRST_KILL_BOUNTY,
  emptyWallet,
  emptyMetaState,
  normalizeCost,
  normalizeMetaState,
  canUpgradeNode,
  applyUpgrade,
  respecState,
  canBuySkin,
  applyBuySkin,
  totalSpentByCurrency,
} = require('./metaTree');

const WALLET_KEY = 'tourne-sabre-wallet';
const META_KEY = 'tourne-sabre-meta-state';
const CHANGE_EVENT = 'tourne-sabre-meta-change';
const ACCOUNT_PATH = process.env.NODE_ENV === 'development' ? '/api/account' : '/account';

let accountId = null;
let flushing = false;

const walletCacheKey = id => 'tourne-sabre-wallet:' + id;
const walletPendingKey = id => 'tourne-sabre-wallet-pending:' + id;
const walletImportKey = id => 'tourne-sabre-wallet-imported:' + id;
const metaCacheKey = id => 'tourne-sabre-meta-state:' + id;

function readJson(key) {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch (err) {
    return null;
  }
}

function writeJson(key, value) {
  try { window.localStorage.setItem(key, JSON.stringify(value)); } catch (err) { /* private mode */ }
}

function notify(earned = false, delta = null) {
  if (typeof window.dispatchEvent === 'function' && typeof CustomEvent === 'function') {
    window.dispatchEvent(new CustomEvent(CHANGE_EVENT, { detail: { earned: earned, delta: delta } }));
  }
}

function getWallet() {
  const key = accountId ? walletCacheKey(accountId) : WALLET_KEY;
  const cached = readJson(key);
  if (cached) return normalizeCost(cached);
  // Migrate legacy single-shard key if present
  try {
    const legacy = Math.floor(Number(window.localStorage.getItem('tourne-sabre-shards')));
    if (legacy > 0 && !accountId) {
      const migrated = { shards: legacy, seals: 0, essences: 0 };
      writeJson(WALLET_KEY, migrated);
      return migrated;
    }
  } catch (err) { /* ignore */ }
  return emptyWallet();
}

function getShards() {
  return getWallet().shards;
}

function writeWallet(wallet, earned = false, delta = null) {
  writeJson(accountId ? walletCacheKey(accountId) : WALLET_KEY, normalizeCost(wallet));
  notify(earned, delta);
}

function getMetaState() {
  return normalizeMetaState(readJson(accountId ? metaCacheKey(accountId) : META_KEY));
}

function writeMetaState(state) {
  writeJson(accountId ? metaCacheKey(accountId) : META_KEY, normalizeMetaState(state));
  notify(false, null);
}

function readPending(id) {
  const p = readJson(walletPendingKey(id));
  return {
    shards: Math.floor(Number(p && p.shards) || 0),
    seals: Math.floor(Number(p && p.seals) || 0),
    essences: Math.floor(Number(p && p.essences) || 0),
  };
}

function flushMeta() {
  const id = accountId;
  if (!id || flushing || typeof fetch !== 'function') return;
  const delta = readPending(id);
  if (!delta.shards && !delta.seals && !delta.essences) return;
  flushing = true;
  fetch(ACCOUNT_PATH + '/currencies', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ accountId: id, delta: delta }),
  }).then(res => {
    if (!res.ok) throw new Error('Currency sync failed');
    return res.json();
  }).then(result => {
    const cur = readPending(id);
    const left = {
      shards: cur.shards - delta.shards,
      seals: cur.seals - delta.seals,
      essences: cur.essences - delta.essences,
    };
    writeJson(walletPendingKey(id), left);
    if (accountId === id && result && result.account) {
      writeJson(walletCacheKey(id), {
        shards: Math.max(0, (result.account.shards || 0) + left.shards),
        seals: Math.max(0, (result.account.seals || 0) + left.seals),
        essences: Math.max(0, (result.account.essences || 0) + left.essences),
      });
      notify();
    }
    flushing = false;
    if ((left.shards || left.seals || left.essences) && accountId === id) flushMeta();
  }).catch(() => { flushing = false; });
}

function queueDelta(delta) {
  if (!accountId || !delta) return;
  const cur = readPending(accountId);
  writeJson(walletPendingKey(accountId), {
    shards: cur.shards + (delta.shards || 0),
    seals: cur.seals + (delta.seals || 0),
    essences: cur.essences + (delta.essences || 0),
  });
  flushMeta();
}

function bindMetaAccount(account) {
  const id = account && account.id ? account.id : null;
  if (id === accountId) {
    if (id && account) {
      const pend = readPending(id);
      if (!pend.shards && !pend.seals && !pend.essences && !flushing) {
        writeJson(walletCacheKey(id), {
          shards: Math.max(0, account.shards || 0),
          seals: Math.max(0, account.seals || 0),
          essences: Math.max(0, account.essences || 0),
        });
      }
      if (account.metaState) writeJson(metaCacheKey(id), normalizeMetaState(account.metaState));
      notify();
    }
    return;
  }
  accountId = id;
  if (id) {
    const pend = readPending(id);
    writeJson(walletCacheKey(id), {
      shards: Math.max(0, (account.shards || 0) + pend.shards),
      seals: Math.max(0, (account.seals || 0) + pend.seals),
      essences: Math.max(0, (account.essences || 0) + pend.essences),
    });
    writeJson(metaCacheKey(id), normalizeMetaState(account.metaState));
    let imported = false;
    try { imported = window.localStorage.getItem(walletImportKey(id)) === '1'; } catch (err) { imported = true; }
    if (!imported) {
      try { window.localStorage.setItem(walletImportKey(id), '1'); } catch (err) { /* private mode */ }
      const guestW = normalizeCost(readJson(WALLET_KEY));
      const guestMeta = normalizeMetaState(readJson(META_KEY));
      const guestInv = totalSpentByCurrency(guestMeta.ranks);
      const merge = {
        shards: guestW.shards + guestInv.shards,
        seals: guestW.seals + guestInv.seals,
        essences: guestW.essences + guestInv.essences,
      };
      if (merge.shards || merge.seals || merge.essences) {
        writeJson(WALLET_KEY, emptyWallet());
        writeJson(META_KEY, emptyMetaState());
        const curW = getWallet();
        writeJson(walletCacheKey(id), {
          shards: curW.shards + merge.shards,
          seals: curW.seals + merge.seals,
          essences: curW.essences + merge.essences,
        });
        queueDelta(merge);
      }
    }
    flushMeta();
  }
  notify();
}

function addCurrencies(delta) {
  const d = normalizeCost(delta);
  if (!d.shards && !d.seals && !d.essences) return getWallet();
  const cur = getWallet();
  const next = {
    shards: cur.shards + d.shards,
    seals: cur.seals + d.seals,
    essences: cur.essences + d.essences,
  };
  writeWallet(next, true, d);
  queueDelta(d);
  return next;
}

function addShards(amount) {
  return addCurrencies({ shards: amount }).shards;
}

function postAccountMeta(path, method, payload) {
  if (!accountId || typeof fetch !== 'function') return;
  fetch(ACCOUNT_PATH + path, {
    method: method,
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(Object.assign({ accountId: accountId }, payload || {})),
  }).then(res => (res.ok ? res.json() : null)).then(result => {
    if (result && result.account && accountId === result.account.id) {
      const pend = readPending(accountId);
      writeJson(walletCacheKey(accountId), {
        shards: Math.max(0, (result.account.shards || 0) + pend.shards),
        seals: Math.max(0, (result.account.seals || 0) + pend.seals),
        essences: Math.max(0, (result.account.essences || 0) + pend.essences),
      });
      if (result.account.metaState) writeJson(metaCacheKey(accountId), normalizeMetaState(result.account.metaState));
      notify();
    }
  }).catch(() => {});
}

function upgradeMetaNode(nodeId) {
  const wallet = getWallet();
  const state = getMetaState();
  if (!canUpgradeNode(nodeId, state, wallet)) return false;
  const applied = applyUpgrade(nodeId, state);
  if (!applied) return false;
  writeWallet({
    shards: Math.max(0, wallet.shards - applied.cost.shards),
    seals: Math.max(0, wallet.seals - applied.cost.seals),
    essences: Math.max(0, wallet.essences - applied.cost.essences),
  });
  writeMetaState(applied.state);
  postAccountMeta('/meta/upgrade', 'POST', { nodeId: nodeId });
  return true;
}

function respecMetaTree() {
  const state = getMetaState();
  const res = respecState(state);
  if (!res.refund.shards && !res.refund.seals && !res.refund.essences) return false;
  const wallet = getWallet();
  writeWallet({
    shards: wallet.shards + res.refund.shards,
    seals: wallet.seals + res.refund.seals,
    essences: wallet.essences + res.refund.essences,
  });
  writeMetaState(res.state);
  postAccountMeta('/meta/respec', 'POST', {});
  return true;
}

function toggleMetaUnlock(nodeId) {
  const state = getMetaState();
  const list = state.disabledUnlocks.slice();
  const idx = list.indexOf(nodeId);
  if (idx >= 0) list.splice(idx, 1);
  else list.push(nodeId);
  const next = normalizeMetaState(Object.assign({}, state, { disabledUnlocks: list }));
  writeMetaState(next);
  postAccountMeta('/meta/preferences', 'PUT', {
    disabledUnlocks: next.disabledUnlocks,
    activeContracts: next.activeContracts,
    equippedSkin: next.equippedSkin,
  });
}

function toggleContract(contractId) {
  const state = getMetaState();
  const list = state.activeContracts.slice();
  const idx = list.indexOf(contractId);
  if (idx >= 0) list.splice(idx, 1);
  else list.push(contractId);
  const next = normalizeMetaState(Object.assign({}, state, { activeContracts: list }));
  writeMetaState(next);
  postAccountMeta('/meta/preferences', 'PUT', {
    disabledUnlocks: next.disabledUnlocks,
    activeContracts: next.activeContracts,
    equippedSkin: next.equippedSkin,
  });
}

function buySkin(skinId) {
  const wallet = getWallet();
  const state = getMetaState();
  if (!canBuySkin(skinId, state, wallet)) return false;
  const applied = applyBuySkin(skinId, state);
  if (!applied) return false;
  writeWallet({
    shards: Math.max(0, wallet.shards - applied.cost.shards),
    seals: Math.max(0, wallet.seals - applied.cost.seals),
    essences: Math.max(0, wallet.essences - applied.cost.essences),
  });
  writeMetaState(applied.state);
  postAccountMeta('/meta/skin', 'POST', { skinId: skinId });
  return true;
}

function equipSkin(skinId) {
  const state = getMetaState();
  const nextSkin = state.equippedSkin === skinId ? null : skinId;
  const next = normalizeMetaState(Object.assign({}, state, { equippedSkin: nextSkin }));
  writeMetaState(next);
  postAccountMeta('/meta/preferences', 'PUT', {
    disabledUnlocks: next.disabledUnlocks,
    activeContracts: next.activeContracts,
    equippedSkin: next.equippedSkin,
  });
}

function recordBossDefeat(bossType) {
  if (!bossType) return null;
  const state = getMetaState();
  let bounty = null;
  const defeated = state.defeatedBosses.slice();
  if (defeated.indexOf(bossType) < 0) defeated.push(bossType);
  const firstKills = state.firstBossKills.slice();
  if (FIRST_KILL_BOSSES.indexOf(bossType) >= 0 && firstKills.indexOf(bossType) < 0) {
    firstKills.push(bossType);
    bounty = FIRST_KILL_BOUNTY;
    const w = getWallet();
    writeWallet({
      shards: w.shards + bounty.shards,
      seals: w.seals + bounty.seals,
      essences: w.essences + bounty.essences,
    }, true, bounty);
  }
  writeMetaState(Object.assign({}, state, { defeatedBosses: defeated, firstBossKills: firstKills }));
  postAccountMeta('/meta/boss-kill', 'POST', { bossType: bossType });
  return bounty;
}

function subscribeMeta(listener, onEarned) {
  const onChange = event => {
    listener({ wallet: getWallet(), shards: getShards(), metaState: getMetaState() });
    if (onEarned && event.detail && event.detail.earned) onEarned(event.detail.delta);
  };
  const onStorage = e => {
    if (e.key === null || String(e.key).indexOf(WALLET_KEY) === 0 || String(e.key).indexOf(META_KEY) === 0) {
      listener({ wallet: getWallet(), shards: getShards(), metaState: getMetaState() });
    }
  };
  window.addEventListener(CHANGE_EVENT, onChange);
  window.addEventListener('storage', onStorage);
  return () => {
    window.removeEventListener(CHANGE_EVENT, onChange);
    window.removeEventListener('storage', onStorage);
  };
}

module.exports = {
  getWallet: getWallet,
  getShards: getShards,
  addShards: addShards,
  addCurrencies: addCurrencies,
  getMetaState: getMetaState,
  upgradeMetaNode: upgradeMetaNode,
  respecMetaTree: respecMetaTree,
  toggleMetaUnlock: toggleMetaUnlock,
  toggleContract: toggleContract,
  buySkin: buySkin,
  equipSkin: equipSkin,
  recordBossDefeat: recordBossDefeat,
  subscribeMeta: subscribeMeta,
  bindMetaAccount: bindMetaAccount,
  flushMeta: flushMeta,
};
