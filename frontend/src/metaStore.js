// 3-currency wallet (shards, seals, essences) & permanent skill tree state.
// Guests keep data in localStorage; signed-in accounts sync via /account/currencies and /account/meta/*.
const {
  emptyWallet,
  emptyMetaState,
  normalizeCost,
  normalizeMetaState,
  canUpgradeNode,
  applyUpgrade,
  respecState,
  canBuySkin,
  applyBuySkin,
  canBuyArmor,
  applyBuyArmor,
  META_ARMORS,
  META_NODES,
  META_SKINS,
  totalSpentByCurrency,
  getExchangeRate,
  canExchange,
} = require('./metaTree');
const {
  ACHIEVEMENTS,
  emptyAchievementState,
  normalizeAchievementState,
  migrateLegacyFirstKills,
  applyRunCountersToLifetime,
  evaluateRunAchievements,
  evaluateLifetimeAchievements,
  applyClaimAchievement,
  applyClaimAllAchievements,
  getClaimedAchievementSkins,
  getUnclaimedCount: calcUnclaimedCount,
} = require('./achievements');
const { getCoins, addCoins, spendCoins, bindCoinAccount } = require('./coins');

const { localUnlockMode, localUnlockStorageKey } = require('./localUnlockMode');
const WALLET_KEY = localUnlockStorageKey('arcblade-wallet');
const META_KEY = localUnlockStorageKey('arcblade-meta-state');
const ACH_KEY = localUnlockStorageKey('arcblade-achievements');
const localRanks = localUnlockMode
  ? META_NODES.reduce((ranks, node) => { ranks[node.id] = node.maxRank; return ranks; }, {})
  : null;
const localSkins = localUnlockMode ? META_SKINS.map(skin => skin.id) : null;
const localArmors = localUnlockMode ? META_ARMORS.map(armor => armor.id) : null;
const localAchievements = localUnlockMode ? ACHIEVEMENTS.map(achievement => achievement.id) : null;
const localUnlockedAchievements = localUnlockMode
  ? localAchievements.reduce((unlocked, id) => { unlocked[id] = 1; return unlocked; }, {})
  : null;
const { ALMIGHTY_AMOUNT, CURRENCY_GAIN_MULTIPLIER, isAlmighty, currencyGainMultiplier, scaleCurrencyReward } = require('./almighty');
const CHANGE_EVENT = 'arcblade-meta-change';
const ACCOUNT_PATH = process.env.NODE_ENV === 'development' ? '/api/account' : '/account';

let accountId = null;
let flushing = null;
const syncingBossDefeats = new Set();
const syncingAchievements = new Map();
let lastRunNewAchievements = [];

const walletCacheKey = id => 'arcblade-wallet:' + id;
const walletPendingKey = id => 'arcblade-wallet-pending:' + id;
const walletImportKey = id => 'arcblade-wallet-imported:' + id;
const metaCacheKey = id => 'arcblade-meta-state:' + id;
const bossDefeatsPendingKey = id => 'arcblade-boss-defeats-pending:' + id;
const achCacheKey = id => 'arcblade-achievements:' + id;
const achImportKey = id => 'arcblade-ach-imported:' + id;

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
  if (isAlmighty()) return { shards: ALMIGHTY_AMOUNT, seals: ALMIGHTY_AMOUNT, essences: ALMIGHTY_AMOUNT };
  return readWallet();
}

// The stored balance, ignoring almighty mode.
function readWallet() {
  const key = accountId ? walletCacheKey(accountId) : WALLET_KEY;
  const cached = readJson(key);
  if (cached) return normalizeCost(cached);
  if (localUnlockMode) return emptyWallet();
  // Migrate legacy single-shard key if present
  try {
    const legacy = Math.floor(Number(window.localStorage.getItem('arcblade-shards')));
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
  const saved = readJson(accountId ? metaCacheKey(accountId) : META_KEY);
  if (localUnlockMode) return normalizeMetaState(Object.assign({}, saved, { ranks: localRanks, ownedSkins: localSkins, ownedArmors: localArmors }));
  if (accountId) return normalizeMetaState(saved);
  const owned = saved && Array.isArray(saved.ownedSkins) ? saved.ownedSkins : [];
  return normalizeMetaState(Object.assign({}, saved, {
    ownedSkins: owned.concat(getClaimedAchievementSkins(readJson(ACH_KEY))),
  }));
}

function writeMetaState(state) {
  writeJson(accountId ? metaCacheKey(accountId) : META_KEY, normalizeMetaState(state));
  notify(false, null);
}

function getAchievementState() {
  const key = accountId ? achCacheKey(accountId) : ACH_KEY;
  const saved = readJson(key);
  if (localUnlockMode) {
    return normalizeAchievementState(Object.assign({}, saved, {
      unlocked: localUnlockedAchievements,
      claimed: localAchievements,
    }));
  }
  return migrateLegacyFirstKills(normalizeAchievementState(saved), getMetaState());
}

function writeAchievementState(state) {
  const key = accountId ? achCacheKey(accountId) : ACH_KEY;
  writeJson(key, normalizeAchievementState(state));
  notify(false, null);
}

function getUnclaimedCount() {
  return calcUnclaimedCount(getAchievementState());
}

function getLastRunNewAchievements() {
  return lastRunNewAchievements.slice();
}

function cacheAccountMeta(id, state) {
  const current = normalizeMetaState(readJson(metaCacheKey(id)));
  const next = normalizeMetaState(state);
  next.defeatedBosses = Array.from(new Set(current.defeatedBosses.concat(next.defeatedBosses)));
  next.firstBossKills = Array.from(new Set(current.firstBossKills.concat(next.firstBossKills)));
  writeJson(metaCacheKey(id), next);
  return next;
}

function cacheAccountAchievements(id, achState, mergedMeta) {
  const normAch = normalizeAchievementState(achState);
  const evalRes = evaluateLifetimeAchievements(normAch, mergedMeta);
  writeJson(achCacheKey(id), evalRes.state);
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
  flushBossDefeats();
  if (!id || typeof fetch !== 'function') return;
  if (flushing) return flushing;
  const delta = readPending(id);
  if (!delta.shards && !delta.seals && !delta.essences) return;
  flushing = fetch(ACCOUNT_PATH + '/currencies', {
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
    flushing = null;
    if ((left.shards || left.seals || left.essences) && accountId === id) return flushMeta();
    return true;
  }).catch(() => { flushing = null; return false; });
  return flushing;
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
      const mergedMeta = account.metaState ? cacheAccountMeta(id, account.metaState) : getMetaState();
      if (account.achievementState) cacheAccountAchievements(id, account.achievementState, mergedMeta);
      flushBossDefeats();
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
    const mergedMeta = cacheAccountMeta(id, account.metaState);
    cacheAccountAchievements(id, account.achievementState, mergedMeta);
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
        const curW = readWallet();
        writeJson(walletCacheKey(id), {
          shards: curW.shards + merge.shards,
          seals: curW.seals + merge.seals,
          essences: curW.essences + merge.essences,
        });
        queueDelta(merge);
      }
    }
    flushMeta();
    let achImported = false;
    try { achImported = window.localStorage.getItem(achImportKey(id)) === '1'; } catch (err) { achImported = true; }
    if (!achImported) {
      try { window.localStorage.setItem(achImportKey(id), '1'); } catch (err) { /* private mode */ }
      const guestAch = normalizeAchievementState(readJson(ACH_KEY));
      const hasGuest = Object.keys(guestAch.unlocked).length > 0 || guestAch.counters.totalKills > 0 || guestAch.counters.totalBossKills > 0;
      if (hasGuest && typeof fetch === 'function') {
        writeJson(ACH_KEY, emptyAchievementState());
        syncAchievements('/achievements/merge-guest', { guestAchievementState: guestAch });
      }
    }
  }
  notify();
}

function addCurrencies(delta) {
  const d = normalizeCost(delta);
  if (!d.shards && !d.seals && !d.essences) return getWallet();
  const cur = readWallet();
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
  if (!accountId || typeof fetch !== 'function') return Promise.resolve(null);
  const id = accountId;
  return fetch(ACCOUNT_PATH + path, {
    method: method,
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(Object.assign({ accountId: id }, payload || {})),
  }).then(async res => {
    const result = await res.json();
    if (result && result.account && accountId === result.account.id) {
      const pend = readPending(accountId);
      writeJson(walletCacheKey(accountId), {
        shards: Math.max(0, (result.account.shards || 0) + pend.shards),
        seals: Math.max(0, (result.account.seals || 0) + pend.seals),
        essences: Math.max(0, (result.account.essences || 0) + pend.essences),
      });
      const mergedMeta = result.account.metaState ? cacheAccountMeta(accountId, result.account.metaState) : getMetaState();
      if (result.account.achievementState) cacheAccountAchievements(accountId, result.account.achievementState, mergedMeta);
      if (Number.isFinite(result.account.coins)) bindCoinAccount(result.account);
      notify();
    }
    return res.ok && accountId === id ? result : null;
  }).catch(() => null);
}

function syncAchievements(path, payload) {
  const id = accountId;
  const pending = Promise.all([syncingAchievements.get(id), postAccountMeta(path, 'POST', payload)]).then(() => {
    if (syncingAchievements.get(id) === pending) syncingAchievements.delete(id);
  });
  syncingAchievements.set(id, pending);
}

async function claimAccountAchievements(path, payload) {
  const id = accountId;
  await syncingAchievements.get(id);
  if (accountId !== id) return null;
  return postAccountMeta(path, 'POST', Object.assign({}, payload, {
    currencyGainBoost: currencyGainMultiplier() === CURRENCY_GAIN_MULTIPLIER,
  }));
}

// In almighty mode a signed-in account is first credited the cost, so the server's balance check passes and nets to zero.
async function postPurchase(path, payload, grant) {
  if (!accountId || typeof fetch !== 'function') return null;
  const id = accountId;
  if (await flushMeta() === false || accountId !== id) return null;
  if (grant && !await postAccountMeta('/currencies', 'POST', { delta: normalizeCost(grant) })) return null;
  if (accountId !== id) return null;
  return postAccountMeta(path, 'POST', payload);
}

function upgradeMetaNode(nodeId) {
  const wallet = getWallet();
  const state = getMetaState();
  if (!canUpgradeNode(nodeId, state, wallet)) return false;
  const applied = applyUpgrade(nodeId, state);
  if (!applied) return false;
  const almighty = isAlmighty();
  if (accountId) return postPurchase('/meta/upgrade', { nodeId: nodeId, expectedRank: state.ranks[nodeId] || 0 }, almighty ? applied.cost : null).then(Boolean);
  if (!almighty) writeWallet({
    shards: Math.max(0, wallet.shards - applied.cost.shards),
    seals: Math.max(0, wallet.seals - applied.cost.seals),
    essences: Math.max(0, wallet.essences - applied.cost.essences),
  });
  writeMetaState(applied.state);
  const evalRes = evaluateLifetimeAchievements(getAchievementState(), applied.state);
  if (evalRes.newlyUnlocked.length) writeAchievementState(evalRes.state);
  return true;
}

function respecMetaTree() {
  if (localUnlockMode) return false;
  const state = getMetaState();
  const hasRanks = Object.keys(state.ranks || {}).some(k => (state.ranks[k] || 0) > 0);
  const res = respecState(state);
  if (!hasRanks && !res.refund.shards && !res.refund.seals && !res.refund.essences) return false;
  if (accountId) return postAccountMeta('/meta/respec', 'POST', {}).then(Boolean);
  const wallet = readWallet();
  writeWallet({
    shards: wallet.shards + res.refund.shards,
    seals: wallet.seals + res.refund.seals,
    essences: wallet.essences + res.refund.essences,
  });
  writeMetaState(res.state);
  return true;
}

function toggleMetaUnlock(nodeId) {
  const state = getMetaState();
  const list = state.disabledUnlocks.slice();
  const idx = list.indexOf(nodeId);
  if (idx >= 0) list.splice(idx, 1);
  else list.push(nodeId);
  const next = normalizeMetaState(Object.assign({}, state, { disabledUnlocks: list }));
  if (accountId) return postAccountMeta('/meta/preferences', 'PUT', { disabledUnlocks: next.disabledUnlocks }).then(Boolean);
  writeMetaState(next);
  return true;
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
    activeContracts: next.activeContracts,
  });
}

function clearContracts() {
  const state = getMetaState();
  if (!state.activeContracts.length) return;
  const next = normalizeMetaState(Object.assign({}, state, { activeContracts: [] }));
  writeMetaState(next);
  postAccountMeta('/meta/preferences', 'PUT', {
    activeContracts: next.activeContracts,
  });
}

function buySkin(skinId) {
  const wallet = getWallet();
  const state = getMetaState();
  if (!canBuySkin(skinId, state, wallet)) return false;
  const applied = applyBuySkin(skinId, state);
  if (!applied) return false;
  const almighty = isAlmighty();
  if (!almighty) writeWallet({
    shards: Math.max(0, wallet.shards - applied.cost.shards),
    seals: Math.max(0, wallet.seals - applied.cost.seals),
    essences: Math.max(0, wallet.essences - applied.cost.essences),
  });
  writeMetaState(applied.state);
  postPurchase('/meta/skin', { skinId: skinId }, almighty ? applied.cost : null);
  return true;
}

function equipSkin(skinId) {
  const state = getMetaState();
  const nextSkin = state.equippedSkin === skinId ? null : skinId;
  const next = normalizeMetaState(Object.assign({}, state, { equippedSkin: nextSkin }));
  writeMetaState(next);
  postAccountMeta('/meta/preferences', 'PUT', {
    equippedSkin: next.equippedSkin,
  });
}

function buyArmor(armorId) {
  const wallet = getWallet();
  const state = getMetaState();
  if (!canBuyArmor(armorId, state, wallet)) return false;
  const applied = applyBuyArmor(armorId, state);
  if (!applied) return false;
  const almighty = isAlmighty();
  if (!almighty) writeWallet({
    shards: Math.max(0, wallet.shards - applied.cost.shards),
    seals: Math.max(0, wallet.seals - applied.cost.seals),
    essences: Math.max(0, wallet.essences - applied.cost.essences),
  });
  writeMetaState(applied.state);
  postPurchase('/meta/armor', { armorId: armorId }, almighty ? applied.cost : null);
  return true;
}

function equipArmor(armorId) {
  const state = getMetaState();
  const nextArmor = state.equippedArmor === armorId ? null : armorId;
  const next = normalizeMetaState(Object.assign({}, state, { equippedArmor: nextArmor }));
  writeMetaState(next);
  postAccountMeta('/meta/preferences', 'PUT', {
    equippedArmor: next.equippedArmor,
  });
}

async function unlockByCode(code) {
  if (accountId) return Boolean(await postAccountMeta('/meta/code', 'POST', { code: code }));
  const state = getMetaState();
  state.ownedSkins = META_SKINS.map(skin => skin.id);
  state.ownedArmors = META_ARMORS.map(armor => armor.id);
  if (code === 'allunlock') {
    state.ranks = META_NODES.reduce((ranks, node) => { ranks[node.id] = node.maxRank; return ranks; }, {});
  }
  writeMetaState(state);
  return true;
}

async function flushBossDefeats() {
  const id = accountId;
  if (!id || syncingBossDefeats.has(id) || typeof fetch !== 'function') return;
  const key = bossDefeatsPendingKey(id);
  let pending = readJson(key) || [];
  if (!pending.length) return;
  syncingBossDefeats.add(id);
  try {
    while (accountId === id && pending.length) {
      const bossType = pending[0];
      const result = await postAccountMeta('/meta/boss-kill', 'POST', { bossType: bossType });
      if (result?.account?.id !== id) return;
      pending = (readJson(key) || []).filter(type => type !== bossType);
      writeJson(key, pending);
    }
  } finally {
    syncingBossDefeats.delete(id);
  }
}

function recordBossDefeat(bossType) {
  if (!bossType) return null;
  const state = getMetaState();
  const defeated = state.defeatedBosses.slice();
  const isNew = defeated.indexOf(bossType) < 0;
  if (isNew) defeated.push(bossType);
  const nextMeta = Object.assign({}, state, { defeatedBosses: defeated });
  writeMetaState(nextMeta);
  const evalRes = evaluateLifetimeAchievements(getAchievementState(), nextMeta);
  if (evalRes.newlyUnlocked.length) writeAchievementState(evalRes.state);
  if (accountId) {
    if (isNew) {
      const key = bossDefeatsPendingKey(accountId);
      const pending = readJson(key) || [];
      if (pending.indexOf(bossType) < 0) writeJson(key, pending.concat(bossType));
    }
    flushBossDefeats();
  }
  return null;
}

function recordRunForAchievements(summary) {
  if (!summary || summary.mode !== 'pve' || summary.visitedPvp) {
    lastRunNewAchievements = [];
    return [];
  }
  let meta = getMetaState();
  const bossTypes = summary.ach && summary.ach.bossEncounters && Array.isArray(summary.ach.bossEncounters.types)
    ? summary.ach.bossEncounters.types
    : [];
  if (bossTypes.length) {
    const defeated = meta.defeatedBosses.slice();
    const added = [];
    for (let i = 0; i < bossTypes.length; i++) {
      const bt = typeof bossTypes[i] === 'string' ? bossTypes[i] : '';
      if (bt && defeated.indexOf(bt) < 0) {
        defeated.push(bt);
        added.push(bt);
      }
    }
    if (added.length) {
      meta = Object.assign({}, meta, { defeatedBosses: defeated });
      writeMetaState(meta);
      if (accountId) {
        const key = bossDefeatsPendingKey(accountId);
        const pending = readJson(key) || [];
        let nextPending = pending.slice();
        for (let i = 0; i < added.length; i++) {
          if (nextPending.indexOf(added[i]) < 0) nextPending.push(added[i]);
        }
        writeJson(key, nextPending);
        flushBossDefeats();
      }
    }
  }
  let ach = getAchievementState();
  const runId = String(summary.runId || '');
  if (runId && ach.processedRunIds.indexOf(runId) >= 0) {
    lastRunNewAchievements = [];
    return [];
  }
  if (runId) {
    ach.processedRunIds.push(runId);
    if (ach.processedRunIds.length > 30) ach.processedRunIds.splice(0, ach.processedRunIds.length - 30);
  }
  ach = applyRunCountersToLifetime(summary, ach);
  const runEval = evaluateRunAchievements(summary, ach, meta);
  const lifeEval = evaluateLifetimeAchievements(runEval.state, meta);
  const newly = runEval.newlyUnlocked.concat(lifeEval.newlyUnlocked);
  lastRunNewAchievements = newly;
  writeAchievementState(lifeEval.state);
  if (accountId) {
    syncAchievements('/achievements/sync-run', { runId: runId, summary: summary });
  }
  return newly;
}

function saveGuestAchievementClaim(res) {
  writeAchievementState(res.achState);
  writeMetaState(res.metaState);
  const reward = scaleCurrencyReward(res.reward, currencyGainMultiplier());
  addCurrencies(reward);
  if (reward.coins > 0) addCoins(reward.coins);
  return reward;
}

async function claimAchievement(id) {
  if (accountId) {
    const res = await claimAccountAchievements('/achievements/claim', { achievementId: id });
    return res ? res.reward : null;
  }
  const res = applyClaimAchievement(id, getAchievementState(), getMetaState());
  if (!res) return null;
  return saveGuestAchievementClaim(res);
}

async function claimAllAchievements() {
  if (accountId) return claimAccountAchievements('/achievements/claim-all', {});
  const res = applyClaimAllAchievements(getAchievementState(), getMetaState());
  if (!res.claimedIds.length) return null;
  res.reward = saveGuestAchievementClaim(res);
  return res;
}

function equipTitle(titleId) {
  const ach = getAchievementState();
  const nextTitle = ach.equippedTitle === titleId ? null : titleId;
  const next = normalizeAchievementState(Object.assign({}, ach, { equippedTitle: nextTitle }));
  writeAchievementState(next);
  postAccountMeta('/achievements/preferences', 'PUT', {
    equippedTitle: next.equippedTitle,
    equippedBadge: next.equippedBadge,
  });
}

function equipBadge(badgeId) {
  const ach = getAchievementState();
  const nextBadge = ach.equippedBadge === badgeId ? null : badgeId;
  const next = normalizeAchievementState(Object.assign({}, ach, { equippedBadge: nextBadge }));
  writeAchievementState(next);
  postAccountMeta('/achievements/preferences', 'PUT', {
    equippedTitle: next.equippedTitle,
    equippedBadge: next.equippedBadge,
  });
}

async function exchangeCurrency(from, to, count) {
  const n = Math.floor(Number(count));
  const rate = getExchangeRate(from, to);
  if (!rate || !Number.isFinite(n) || n < 1 || n > 10000) return false;
  const wallet = Object.assign({}, getWallet(), { coins: getCoins() });
  if (!canExchange(wallet, from, to, n)) return false;

  if (accountId) {
    const result = await postAccountMeta('/meta/exchange', 'POST', {
      accountId: accountId,
      from: from,
      to: to,
      count: n,
    });
    if (!result || !result.account) return false;
    bindCoinAccount(result.account);
    return true;
  }

  const cost = rate.give * n;
  const gain = rate.receive * n;
  if (from === 'coins') {
    if (!spendCoins(cost)) return false;
  } else {
    const cur = readWallet();
    cur[from] = Math.max(0, (cur[from] || 0) - cost);
    writeWallet(cur, false);
  }
  if (to === 'coins') {
    addCoins(gain);
  } else {
    const cur = readWallet();
    cur[to] = Math.max(0, (cur[to] || 0) + gain);
    writeWallet(cur, true, { [to]: gain });
  }
  notify();
  return true;
}

function subscribeMeta(listener, onEarned) {
  const snap = () => ({
    wallet: getWallet(),
    shards: getShards(),
    metaState: getMetaState(),
    achievementState: getAchievementState(),
    unclaimedCount: getUnclaimedCount(),
  });
  const onChange = event => {
    listener(snap());
    if (onEarned && event.detail && event.detail.earned) onEarned(event.detail.delta);
  };
  const onStorage = e => {
    if (e.key === null || String(e.key).indexOf(WALLET_KEY) === 0 || String(e.key).indexOf(META_KEY) === 0 || String(e.key).indexOf(ACH_KEY) === 0) {
      listener(snap());
    }
  };
  window.addEventListener(CHANGE_EVENT, onChange);
  window.addEventListener('storage', onStorage);
  const onOnline = () => flushMeta();
  window.addEventListener('online', onOnline);
  return () => {
    window.removeEventListener(CHANGE_EVENT, onChange);
    window.removeEventListener('storage', onStorage);
    window.removeEventListener('online', onOnline);
  };
}

module.exports = {
  getWallet: getWallet,
  getShards: getShards,
  addShards: addShards,
  addCurrencies: addCurrencies,
  unlockByCode: unlockByCode,
  getMetaState: getMetaState,
  upgradeMetaNode: upgradeMetaNode,
  respecMetaTree: respecMetaTree,
  toggleMetaUnlock: toggleMetaUnlock,
  toggleContract: toggleContract,
  clearContracts: clearContracts,
  buySkin: buySkin,
  equipSkin: equipSkin,
  buyArmor: buyArmor,
  equipArmor: equipArmor,
  recordBossDefeat: recordBossDefeat,
  exchangeCurrency: exchangeCurrency,
  subscribeMeta: subscribeMeta,
  bindMetaAccount: bindMetaAccount,
  flushMeta: flushMeta,
  getAchievementState: getAchievementState,
  getUnclaimedCount: getUnclaimedCount,
  getLastRunNewAchievements: getLastRunNewAchievements,
  recordRunForAchievements: recordRunForAchievements,
  claimAchievement: claimAchievement,
  claimAllAchievements: claimAllAchievements,
  equipTitle: equipTitle,
  equipBadge: equipBadge,
};
