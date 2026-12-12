const express = require('express');
const mongoose = require('mongoose');
const { createHash, randomBytes } = require('node:crypto');
const { PVE_DIFFICULTIES } = require('../../../frontend/src/gameRules');
const { CURRENCY_GAIN_MULTIPLIER, scaleCurrencyReward } = require('../../../frontend/src/almighty');
const {
  FIRST_KILL_BOSSES,
  META_NODES,
  META_SKINS,
  normalizeMetaState,
  canUpgradeNode,
  applyUpgrade,
  respecState,
  canBuySkin,
  applyBuySkin,
  canBuyArmor,
  applyBuyArmor,
  META_ARMORS,
  getExchangeRate,
} = require('../../../frontend/src/metaTree');
const {
  ACHIEVEMENT_MAP,
  ACHIEVEMENT_TITLE_MAP,
  ACHIEVEMENT_BADGE_MAP,
  migrateLegacyFirstKills,
  applyRunCountersToLifetime,
  evaluateRunAchievements,
  evaluateLifetimeAchievements,
  applyClaimAchievement,
  applyClaimAllAchievements,
  getClaimedAchievementSkins,
  computeUnlockedBadges,
  getUnlockedTitles,
  mergeGuestAchievements,
  validateRunSummaryForAchievements,
} = require('../../../frontend/src/achievements');

const difficulties = Object.keys(PVE_DIFFICULTIES);
const accountSchema = new mongoose.Schema({
  _id: String,
  nickname: String,
  tutorialCompleted: Boolean,
  best: { type: Map, of: Number, default: undefined },
  coins: Number,
  shards: Number,
  seals: Number,
  essences: Number,
  metaState: { type: mongoose.Schema.Types.Mixed, default: undefined },
  secretSwordSkins: { type: [String], default: undefined },
  secretUnlockAll: { type: Boolean, default: undefined },
  achievementState: { type: mongoose.Schema.Types.Mixed, default: undefined },
  achievementGuestMerged: Boolean,
  createdAt: Date,
}, { versionKey: false });
const sessionSchema = new mongoose.Schema({
  _id: String,
  accountId: String,
  expiresAt: { type: Date, expires: 0 },
}, { versionKey: false });
const Account = mongoose.model('Account', accountSchema);
const Session = mongoose.model('AccountSession', sessionSchema);
const SESSION_MS = 30 * 24 * 60 * 60 * 1000;
const TOKEN = /^[\w-]{43}$/;
const MAX_COIN_DELTA = 1000000;

function cookieToken(req, name) {
  const pair = req.headers.cookie?.split(/;\s*/).find(cookie => cookie.startsWith(name + '='));
  const token = pair?.slice(name.length + 1);
  return TOKEN.test(token || '') ? token : null;
}

function tokenHash(token) {
  return createHash('sha256').update(token).digest('hex');
}

function accountMetaState(account) {
  const meta = account.metaState || {};
  const owned = Array.isArray(meta.ownedSkins) ? meta.ownedSkins : [];
  const ranks = account.secretUnlockAll
    ? Object.fromEntries(META_NODES.map(node => [node.id, node.maxRank]))
    : meta.ranks;
  const achievementSkins = getClaimedAchievementSkins(account.achievementState);
  const secretSkins = account.secretSwordSkins || [];
  // The cheat that unlocks a sword also unlocks its armor.
  const secretArmors = META_ARMORS.filter(armor => secretSkins.includes(armor.skin)).map(armor => armor.id);
  const ownedArmors = (Array.isArray(meta.ownedArmors) ? meta.ownedArmors : []).concat(secretArmors);
  return normalizeMetaState({ ...meta, ranks, ownedSkins: owned.concat(achievementSkins, secretSkins), ownedArmors });
}

function accountAchievementState(account, meta = accountMetaState(account)) {
  return evaluateLifetimeAchievements(migrateLegacyFirstKills(account.achievementState, meta), meta);
}

async function updateAccountAchievements(account, apply) {
  for (let attempt = 0; account && attempt < 5; attempt++) {
    const { update, filter, ...result } = apply(account);
    if (!update) return { account, ...result };
    const saved = await Account.findOneAndUpdate({
      _id: account._id,
      achievementState: { $eq: account.achievementState ?? null },
      ...filter,
    }, update, { new: true }).lean();
    if (saved) return { account: saved, ...result };
    account = await Account.findById(account._id).lean();
  }
  return { account, conflict: true };
}

function saveLifetimeAchievements(account) {
  return updateAccountAchievements(account, current => {
    const { state, newlyUnlocked } = accountAchievementState(current, normalizeMetaState(current.metaState));
    return { update: newlyUnlocked.length ? { $set: { achievementState: state } } : null };
  });
}

function publicAccount(account) {
  if (!account) return null;
  const normMeta = accountMetaState(account);
  const { state: normAch } = accountAchievementState(account, normMeta);
  return {
    id: account._id,
    nickname: account.nickname ?? null,
    tutorialCompleted: account.tutorialCompleted === true,
    best: account.best || {},
    coins: Math.max(0, account.coins || 0),
    shards: Math.max(0, account.shards || 0),
    seals: Math.max(0, account.seals || 0),
    essences: Math.max(0, account.essences || 0),
    metaState: normMeta,
    achievementState: normAch,
  };
}

function accountRoutes({ clientId = process.env.GOOGLE_CLIENT_ID, origin = process.env.GOOGLE_LOGIN_ORIGIN } = {}) {
  const router = express.Router();
  const secure = process.env.NODE_ENV === 'production';
  const sessionCookie = secure ? '__Host-ts-session' : 'ts-session';
  const nonceCookie = secure ? '__Host-ts-login' : 'ts-login';
  const cookieOptions = { httpOnly: true, sameSite: 'lax', secure, path: '/' };
  let google;

  router.use((req, res, next) => {
    res.set('Cache-Control', 'no-store');
    if (!clientId || !origin) {
      if (req.method === 'GET') return res.json({ clientId: null, account: null });
      return res.status(404).end();
    }
    if (req.method !== 'GET' && req.get('Origin') !== origin) return res.status(403).end();
    if (mongoose.connection.readyState !== 1) return res.status(503).end();
    next();
  });
  router.use(express.json({ limit: '16kb' }));
  const syncRunCooldown = new Map();

  const run = handler => (req, res, next) => handler(req, res).catch(next);
  const currentSession = req => resolveSession(req, sessionCookie);

  router.get('/', run(async (req, res) => {
    const session = await currentSession(req);
    const account = session && await Account.findById(session.accountId).lean();
    if (account) return res.json({ clientId, origin, account: publicAccount(account) });
    const nonce = cookieToken(req, nonceCookie) || randomBytes(32).toString('base64url');
    res.cookie(nonceCookie, nonce, cookieOptions);
    res.json({ clientId, origin, nonce, account: null });
  }));

  router.post('/google', run(async (req, res) => {
    const nonce = cookieToken(req, nonceCookie);
    const credential = req.body?.credential;
    if (!nonce || typeof credential !== 'string' || !credential) return res.status(400).end();

    if (!google) {
      const { OAuth2Client } = require('google-auth-library');
      google = new OAuth2Client();
    }
    let claims;
    try {
      const ticket = await google.verifyIdToken({ idToken: credential, audience: clientId });
      claims = ticket.getPayload();
    } catch {
      return res.status(401).end();
    }
    if (!claims?.sub || claims.nonce !== nonce) return res.status(401).end();

    const account = await Account.findOneAndUpdate(
      { _id: claims.sub },
      { $setOnInsert: { createdAt: new Date() } },
      { upsert: true, new: true },
    ).lean();
    const previous = await currentSession(req);
    if (previous) await Session.deleteOne({ _id: previous._id });
    const token = randomBytes(32).toString('base64url');
    await Session.create({ _id: tokenHash(token), accountId: account._id, expiresAt: new Date(Date.now() + SESSION_MS) });
    res.clearCookie(nonceCookie, cookieOptions);
    res.cookie(sessionCookie, token, { ...cookieOptions, maxAge: SESSION_MS });
    res.json({ account: publicAccount(account) });
  }));

  router.put('/nickname', run(async (req, res) => {
    const session = await currentSession(req);
    if (!session) return res.status(401).end();
    if (session.accountId !== req.body?.accountId) return res.status(409).end();
    const nickname = typeof req.body.nickname === 'string' ? req.body.nickname.trim() : '';
    if (!nickname || nickname.length > 18) return res.status(400).end();

    const filter = { _id: session.accountId };
    if (req.body.ifUnset === true) filter.nickname = null;
    const updated = await Account.findOneAndUpdate(filter, { $set: { nickname } }, { new: true }).lean();
    const account = updated || await Account.findById(session.accountId).lean();
    if (!account) return res.status(401).end();
    res.json({ nickname: account.nickname });
  }));

  router.put('/best', run(async (req, res) => {
    const session = await currentSession(req);
    if (!session) return res.status(401).end();
    if (session.accountId !== req.body?.accountId) return res.status(409).end();
    const scores = req.body?.best;
    if (!scores || typeof scores !== 'object' || Array.isArray(scores)) return res.status(400).end();
    const tutorialCompleted = req.body?.tutorialCompleted;
    if (tutorialCompleted !== undefined && typeof tutorialCompleted !== 'boolean') return res.status(400).end();
    const max = {};
    for (const difficulty of Object.keys(scores)) {
      const score = scores[difficulty];
      if (!difficulties.includes(difficulty) || !Number.isSafeInteger(score) || score < 0) return res.status(400).end();
      max['best.' + difficulty] = score;
    }
    const update = {};
    if (Object.keys(max).length) update.$max = max;
    if (tutorialCompleted === true) update.$set = { tutorialCompleted: true };
    const query = Object.keys(update).length
      ? Account.findByIdAndUpdate(session.accountId, update, { new: true })
      : Account.findById(session.accountId);
    const account = await query.lean();
    if (!account) return res.status(401).end();
    res.json({ account: publicAccount(account) });
  }));

  // Coins change by deltas so devices sharing an account never overwrite each other.
  router.post('/coins', run(async (req, res) => {
    const session = await currentSession(req);
    if (!session) return res.status(401).end();
    if (session.accountId !== req.body?.accountId) return res.status(409).end();
    const delta = req.body?.delta;
    if (!Number.isSafeInteger(delta) || Math.abs(delta) > MAX_COIN_DELTA) return res.status(400).end();
    const filter = delta < 0 ? { _id: session.accountId, coins: { $gte: -delta } } : { _id: session.accountId };
    const updated = delta ? await Account.findOneAndUpdate(filter, { $inc: { coins: delta } }, { new: true }).lean() : null;
    const account = updated || await Account.findById(session.accountId).lean();
    if (!account) return res.status(401).end();
    res.json({ account: publicAccount(account), applied: !!updated || !delta });
  }));

  router.post('/shards', run(async (req, res) => {
    const session = await currentSession(req);
    if (!session) return res.status(401).end();
    if (session.accountId !== req.body?.accountId) return res.status(409).end();
    const delta = req.body?.delta;
    if (!Number.isSafeInteger(delta) || Math.abs(delta) > MAX_COIN_DELTA) return res.status(400).end();
    const filter = delta < 0 ? { _id: session.accountId, shards: { $gte: -delta } } : { _id: session.accountId };
    const updated = delta ? await Account.findOneAndUpdate(filter, { $inc: { shards: delta } }, { new: true }).lean() : null;
    const account = updated || await Account.findById(session.accountId).lean();
    if (!account) return res.status(401).end();
    res.json({ account: publicAccount(account), applied: !!updated || !delta });
  }));

  router.post('/currencies', run(async (req, res) => {
    const session = await currentSession(req);
    if (!session) return res.status(401).end();
    if (session.accountId !== req.body?.accountId) return res.status(409).end();
    const d = req.body?.delta || {};
    const ds = Math.floor(Number(d.shards) || 0), dl = Math.floor(Number(d.seals) || 0), de = Math.floor(Number(d.essences) || 0);
    if (Math.abs(ds) > MAX_COIN_DELTA || Math.abs(dl) > MAX_COIN_DELTA || Math.abs(de) > MAX_COIN_DELTA) return res.status(400).end();
    const filter = { _id: session.accountId };
    if (ds < 0) filter.shards = { $gte: -ds };
    if (dl < 0) filter.seals = { $gte: -dl };
    if (de < 0) filter.essences = { $gte: -de };
    const inc = {};
    if (ds) inc.shards = ds;
    if (dl) inc.seals = dl;
    if (de) inc.essences = de;
    const updated = Object.keys(inc).length ? await Account.findOneAndUpdate(filter, { $inc: inc }, { new: true }).lean() : null;
    const account = updated || await Account.findById(session.accountId).lean();
    if (!account) return res.status(401).end();
    res.json({ account: publicAccount(account), applied: !!updated || !Object.keys(inc).length });
  }));

  router.post('/meta/upgrade', run(async (req, res) => {
    const session = await currentSession(req);
    if (!session) return res.status(401).end();
    if (session.accountId !== req.body?.accountId) return res.status(409).end();
    const nodeId = typeof req.body?.nodeId === 'string' ? req.body.nodeId : '';
    const existing = await Account.findById(session.accountId).lean();
    if (!existing) return res.status(401).end();
    const wallet = { shards: Math.max(0, existing.shards || 0), seals: Math.max(0, existing.seals || 0), essences: Math.max(0, existing.essences || 0) };
    const current = normalizeMetaState(existing.metaState);
    if (req.body?.expectedRank !== undefined && req.body.expectedRank !== (current.ranks[nodeId] || 0)) {
      return res.status(409).json({ account: publicAccount(existing) });
    }
    if (!canUpgradeNode(nodeId, current, wallet)) return res.status(400).json({ account: publicAccount(existing) });
    const applied = applyUpgrade(nodeId, current);
    const filter = { _id: session.accountId, 'metaState.ranks': { $eq: existing.metaState?.ranks ?? null } };
    if (applied.cost.shards) filter.shards = { $gte: applied.cost.shards };
    if (applied.cost.seals) filter.seals = { $gte: applied.cost.seals };
    if (applied.cost.essences) filter.essences = { $gte: applied.cost.essences };
    const inc = {};
    if (applied.cost.shards) inc.shards = -applied.cost.shards;
    if (applied.cost.seals) inc.seals = -applied.cost.seals;
    if (applied.cost.essences) inc.essences = -applied.cost.essences;
    const updated = await Account.findOneAndUpdate(filter, { ...(Object.keys(inc).length ? { $inc: inc } : {}), $set: { 'metaState.ranks': applied.state.ranks } }, { new: true }).lean();
    if (!updated) {
      const latest = await Account.findById(session.accountId).lean();
      return latest ? res.status(409).json({ account: publicAccount(latest) }) : res.status(401).end();
    }
    const saved = await saveLifetimeAchievements(updated);
    res.json({ account: publicAccount(saved.account) });
  }));

  router.post('/meta/respec', run(async (req, res) => {
    const session = await currentSession(req);
    if (!session) return res.status(401).end();
    if (session.accountId !== req.body?.accountId) return res.status(409).end();
    const existing = await Account.findById(session.accountId).lean();
    if (!existing) return res.status(401).end();
    const respec = respecState(normalizeMetaState(existing.metaState));
    const inc = {};
    if (respec.refund.shards) inc.shards = respec.refund.shards;
    if (respec.refund.seals) inc.seals = respec.refund.seals;
    if (respec.refund.essences) inc.essences = respec.refund.essences;
    const updated = await Account.findOneAndUpdate(
      { _id: session.accountId, 'metaState.ranks': { $eq: existing.metaState?.ranks ?? null } },
      { ...(Object.keys(inc).length ? { $inc: inc } : {}), $set: {
        'metaState.ranks': respec.state.ranks,
        'metaState.disabledUnlocks': respec.state.disabledUnlocks,
        'metaState.activeContracts': respec.state.activeContracts,
      } },
      { new: true },
    ).lean();
    if (!updated) {
      const latest = await Account.findById(session.accountId).lean();
      return latest ? res.status(409).json({ account: publicAccount(latest) }) : res.status(401).end();
    }
    res.json({ account: publicAccount(updated) });
  }));

  // Full progress wipe: currencies, meta tree, unlocks, achievements, best scores. Nickname and login stay.
  router.post('/reset', run(async (req, res) => {
    const session = await currentSession(req);
    if (!session) return res.status(401).end();
    if (session.accountId !== req.body?.accountId) return res.status(409).end();
    const updated = await Account.findByIdAndUpdate(session.accountId, {
      $set: { coins: 0, shards: 0, seals: 0, essences: 0, achievementGuestMerged: true },
      $unset: { metaState: '', secretSwordSkins: '', secretUnlockAll: '', achievementState: '', best: '', tutorialCompleted: '' },
    }, { new: true }).lean();
    if (!updated) return res.status(401).end();
    res.json({ account: publicAccount(updated) });
  }));

  router.put('/meta/preferences', run(async (req, res) => {
    const session = await currentSession(req);
    if (!session) return res.status(401).end();
    if (session.accountId !== req.body?.accountId) return res.status(409).end();
    const existing = await Account.findById(session.accountId).lean();
    if (!existing) return res.status(401).end();
    const current = accountMetaState(existing);
    const next = normalizeMetaState({
      ...current,
      disabledUnlocks: req.body?.disabledUnlocks ?? current.disabledUnlocks,
      activeContracts: req.body?.activeContracts ?? current.activeContracts,
      equippedSkin: req.body?.equippedSkin !== undefined ? req.body.equippedSkin : current.equippedSkin,
      equippedArmor: req.body?.equippedArmor !== undefined ? req.body.equippedArmor : current.equippedArmor,
    });
    const set = {};
    if (req.body?.disabledUnlocks !== undefined) set['metaState.disabledUnlocks'] = next.disabledUnlocks;
    if (req.body?.activeContracts !== undefined) set['metaState.activeContracts'] = next.activeContracts;
    if (req.body?.equippedSkin !== undefined) set['metaState.equippedSkin'] = next.equippedSkin;
    if (req.body?.equippedSkin !== undefined || req.body?.equippedArmor !== undefined) set['metaState.equippedArmor'] = next.equippedArmor;
    if (!Object.keys(set).length) return res.json({ account: publicAccount(existing) });
    const updated = await Account.findOneAndUpdate(
      { _id: session.accountId, 'metaState.ranks': { $eq: existing.metaState?.ranks ?? null } },
      { $set: set }, { new: true },
    ).lean();
    if (!updated) {
      const latest = await Account.findById(session.accountId).lean();
      return latest ? res.status(409).json({ account: publicAccount(latest) }) : res.status(401).end();
    }
    res.json({ account: publicAccount(updated) });
  }));

  router.post('/meta/skin', run(async (req, res) => {
    const session = await currentSession(req);
    if (!session) return res.status(401).end();
    if (session.accountId !== req.body?.accountId) return res.status(409).end();
    const skinId = typeof req.body?.skinId === 'string' ? req.body.skinId : '';
    const existing = await Account.findById(session.accountId).lean();
    if (!existing) return res.status(401).end();
    const wallet = { shards: Math.max(0, existing.shards || 0), seals: Math.max(0, existing.seals || 0), essences: Math.max(0, existing.essences || 0) };
    const current = accountMetaState(existing);
    if (!canBuySkin(skinId, current, wallet)) return res.status(400).end();
    const applied = applyBuySkin(skinId, current);
    const filter = { _id: session.accountId, 'metaState.ownedSkins': { $ne: skinId }, secretSwordSkins: { $ne: skinId } };
    if (applied.cost.shards) filter.shards = { $gte: applied.cost.shards };
    if (applied.cost.seals) filter.seals = { $gte: applied.cost.seals };
    if (applied.cost.essences) filter.essences = { $gte: applied.cost.essences };
    const inc = {};
    if (applied.cost.shards) inc.shards = -applied.cost.shards;
    if (applied.cost.seals) inc.seals = -applied.cost.seals;
    if (applied.cost.essences) inc.essences = -applied.cost.essences;
    const updated = await Account.findOneAndUpdate(filter, {
      $inc: inc,
      $addToSet: { 'metaState.ownedSkins': skinId },
      $set: { 'metaState.equippedSkin': applied.state.equippedSkin, 'metaState.equippedArmor': applied.state.equippedArmor },
    }, { new: true }).lean();
    if (!updated) return res.status(409).end();
    res.json({ account: publicAccount(updated) });
  }));

  router.post('/meta/armor', run(async (req, res) => {
    const session = await currentSession(req);
    if (!session) return res.status(401).end();
    if (session.accountId !== req.body?.accountId) return res.status(409).end();
    const armorId = typeof req.body?.armorId === 'string' ? req.body.armorId : '';
    const existing = await Account.findById(session.accountId).lean();
    if (!existing) return res.status(401).end();
    const wallet = { shards: Math.max(0, existing.shards || 0), seals: Math.max(0, existing.seals || 0), essences: Math.max(0, existing.essences || 0) };
    const current = accountMetaState(existing);
    if (!canBuyArmor(armorId, current, wallet)) return res.status(400).end();
    const applied = applyBuyArmor(armorId, current);
    const filter = { _id: session.accountId, 'metaState.ownedArmors': { $ne: armorId } };
    if (applied.cost.shards) filter.shards = { $gte: applied.cost.shards };
    if (applied.cost.seals) filter.seals = { $gte: applied.cost.seals };
    if (applied.cost.essences) filter.essences = { $gte: applied.cost.essences };
    const inc = {};
    if (applied.cost.shards) inc.shards = -applied.cost.shards;
    if (applied.cost.seals) inc.seals = -applied.cost.seals;
    if (applied.cost.essences) inc.essences = -applied.cost.essences;
    const updated = await Account.findOneAndUpdate(filter, {
      $inc: inc,
      $addToSet: { 'metaState.ownedArmors': armorId },
      $set: { 'metaState.equippedArmor': applied.state.equippedArmor },
    }, { new: true }).lean();
    if (!updated) return res.status(409).end();
    res.json({ account: publicAccount(updated) });
  }));

  router.post('/meta/exchange', run(async (req, res) => {
    const session = await currentSession(req);
    if (!session) return res.status(401).end();
    if (session.accountId !== req.body?.accountId) return res.status(409).end();
    const from = typeof req.body?.from === 'string' ? req.body.from : '';
    const to = typeof req.body?.to === 'string' ? req.body.to : '';
    const count = Math.floor(Number(req.body?.count));
    const rate = getExchangeRate(from, to);
    if (!rate || !Number.isFinite(count) || count < 1 || count > 10000) return res.status(400).end();
    const cost = rate.give * count;
    const gain = rate.receive * count;
    const updated = await Account.findOneAndUpdate(
      { _id: session.accountId, [from]: { $gte: cost } },
      { $inc: { [from]: -cost, [to]: gain } },
      { new: true }
    ).lean();
    if (!updated) return res.status(409).end();
    res.json({ account: publicAccount(updated) });
  }));

  router.post('/meta/code', run(async (req, res) => {
    const session = await currentSession(req);
    if (!session) return res.status(401).end();
    if (session.accountId !== req.body?.accountId) return res.status(409).end();
    const code = req.body?.code;
    if (code !== 'unlockskin' && code !== 'allunlock') return res.status(400).end();
    const update = { $addToSet: { secretSwordSkins: { $each: META_SKINS.map(skin => skin.id) } } };
    if (code === 'allunlock') update.$set = { secretUnlockAll: true };
    const updated = await Account.findByIdAndUpdate(session.accountId, update, { new: true }).lean();
    if (!updated) return res.status(401).end();
    res.json({ account: publicAccount(updated) });
  }));

  router.post('/meta/boss-kill', run(async (req, res) => {
    const session = await currentSession(req);
    if (!session) return res.status(401).end();
    if (session.accountId !== req.body?.accountId) return res.status(409).end();
    const bossType = typeof req.body?.bossType === 'string' ? req.body.bossType : '';
    if (!bossType) return res.status(400).end();
    const existing = await Account.findById(session.accountId).lean();
    if (!existing) return res.status(401).end();
    const normMeta = normalizeMetaState(existing.metaState);
    const metaUpdate = existing.metaState === null
      ? { $set: { metaState: { ...normMeta, defeatedBosses: [bossType] } } }
      : { $addToSet: { 'metaState.defeatedBosses': bossType } };
    const updated = await Account.findByIdAndUpdate(session.accountId, metaUpdate, { new: true }).lean();
    if (!updated) return res.status(401).end();
    const saved = await saveLifetimeAchievements(updated);
    res.json({ account: publicAccount(saved.account) });
  }));

  router.post('/achievements/sync-run', run(async (req, res) => {
    const session = await currentSession(req);
    if (!session) return res.status(401).end();
    if (session.accountId !== req.body?.accountId) return res.status(409).end();
    const now = Date.now();
    const lastSync = syncRunCooldown.get(session.accountId) || 0;
    if (now - lastSync < 10000) return res.status(429).end();
    syncRunCooldown.set(session.accountId, now);

    const summary = req.body?.summary;
    const existing = await Account.findById(session.accountId).lean();
    if (!existing) return res.status(401).end();
    const result = await updateAccountAchievements(existing, account => {
      const normMeta = normalizeMetaState(account.metaState);
      const check = validateRunSummaryForAchievements(summary, normMeta);
      if (!check.ok) return { error: check.reason };

      const runId = String(req.body?.runId || summary.runId || '');
      let ach = migrateLegacyFirstKills(account.achievementState, normMeta);
      if (runId && ach.processedRunIds.includes(runId)) return { newlyUnlocked: [] };
      if (runId) ach.processedRunIds.push(runId);

      const bossTypes = Array.isArray(summary.ach?.bossEncounters?.types) ? summary.ach.bossEncounters.types : [];
      const newBosses = [...new Set(bossTypes.filter(id => FIRST_KILL_BOSSES.includes(id) && !normMeta.defeatedBosses.includes(id)))];
      normMeta.defeatedBosses.push(...newBosses);
      ach = applyRunCountersToLifetime(summary, ach);
      const runEval = evaluateRunAchievements(summary, ach, normMeta);
      const lifeEval = evaluateLifetimeAchievements(runEval.state, normMeta);
      const update = { $set: { achievementState: lifeEval.state } };
      let filter;
      if (newBosses.length && account.metaState === null) {
        filter = { metaState: { $type: 'null' } };
        update.$set.metaState = normMeta;
      } else if (newBosses.length) {
        update.$addToSet = { 'metaState.defeatedBosses': { $each: newBosses } };
      }
      return { update, filter, newlyUnlocked: runEval.newlyUnlocked.concat(lifeEval.newlyUnlocked) };
    });
    if (!result.account) return res.status(401).end();
    if (result.error) return res.status(400).json({ error: result.error });
    const account = publicAccount(result.account);
    if (result.conflict) return res.status(409).json({ account });
    res.json({ account, newlyUnlocked: result.newlyUnlocked });
  }));

  function claimAchievements(all) {
    return run(async (req, res) => {
      const session = await currentSession(req);
      if (!session) return res.status(401).end();
      if (session.accountId !== req.body?.accountId) return res.status(409).end();
      const id = req.body?.achievementId;
      if (!all && (typeof id !== 'string' || !Object.hasOwn(ACHIEVEMENT_MAP, id))) return res.status(400).end();
      const multiplier = req.body?.currencyGainBoost === true ? CURRENCY_GAIN_MULTIPLIER : 1;

      const existing = await Account.findById(session.accountId).lean();
      const result = await updateAccountAchievements(existing, account => {
        const meta = accountMetaState(account);
        const { state: ach } = accountAchievementState(account, meta);
        const applied = all ? applyClaimAllAchievements(ach, meta) : applyClaimAchievement(id, ach, meta);
        if (!applied) return { invalid: true };
        const claimedIds = all ? applied.claimedIds : [id];
        const reward = scaleCurrencyReward(applied.reward, multiplier);
        if (!claimedIds.length) return { claimedIds, reward };

        const inc = {};
        for (const currency of ['shards', 'seals', 'essences', 'coins']) {
          if (reward[currency]) inc[currency] = reward[currency];
        }
        const update = { $set: { achievementState: applied.achState } };
        if (Object.keys(inc).length) update.$inc = inc;
        return { update, claimedIds, reward };
      });
      if (!result.account) return res.status(401).end();
      const account = publicAccount(result.account);
      if (result.conflict) return res.status(409).json({ account });
      if (result.invalid) return res.status(400).json({ account });
      res.json({ account, claimedIds: result.claimedIds, reward: result.reward });
    });
  }

  router.post('/achievements/claim', claimAchievements(false));
  router.post('/achievements/claim-all', claimAchievements(true));

  router.put('/achievements/preferences', run(async (req, res) => {
    const session = await currentSession(req);
    if (!session) return res.status(401).end();
    if (session.accountId !== req.body?.accountId) return res.status(409).end();
    const existing = await Account.findById(session.accountId).lean();
    if (!existing) return res.status(401).end();

    const { state: normAch } = accountAchievementState(existing);
    const unlockedTitles = getUnlockedTitles(normAch);
    const unlockedBadges = computeUnlockedBadges(normAch);

    const reqTitle = req.body?.equippedTitle;
    const reqBadge = req.body?.equippedBadge;
    const equippedTitle = reqTitle && ACHIEVEMENT_TITLE_MAP[reqTitle] && unlockedTitles.indexOf(reqTitle) >= 0 ? reqTitle : null;
    const equippedBadge = reqBadge && ACHIEVEMENT_BADGE_MAP[reqBadge] && unlockedBadges.indexOf(reqBadge) >= 0 ? reqBadge : null;

    const updated = await Account.findByIdAndUpdate(
      session.accountId,
      { $set: { 'achievementState.equippedTitle': equippedTitle, 'achievementState.equippedBadge': equippedBadge } },
      { new: true },
    ).lean();
    res.json({ account: publicAccount(updated || existing) });
  }));

  router.post('/achievements/merge-guest', run(async (req, res) => {
    const session = await currentSession(req);
    if (!session) return res.status(401).end();
    if (session.accountId !== req.body?.accountId) return res.status(409).end();
    const existing = await Account.findById(session.accountId).lean();
    const result = await updateAccountAchievements(existing, account => {
      if (account.achievementGuestMerged) return { merged: false };
      const normMeta = normalizeMetaState(account.metaState);
      const curAch = migrateLegacyFirstKills(account.achievementState, normMeta);
      const merged = mergeGuestAchievements(curAch, req.body?.guestAchievementState);
      const evalRes = evaluateLifetimeAchievements(merged, normMeta);
      return {
        filter: { achievementGuestMerged: { $ne: true } },
        update: { $set: { achievementState: evalRes.state, achievementGuestMerged: true } },
        merged: true,
      };
    });
    if (!result.account) return res.status(401).end();
    const account = publicAccount(result.account);
    if (result.conflict) return res.status(409).json({ account });
    res.json({ account, merged: result.merged });
  }));

  router.post('/logout', run(async (req, res) => {
    const token = cookieToken(req, sessionCookie);
    if (token) await Session.deleteOne({ _id: tokenHash(token) });
    res.clearCookie(sessionCookie, cookieOptions).status(204).end();
  }));

  router.use((err, req, res, next) => {
    if (!err.status) console.error('Account request failed:', err.name);
    res.status(err.status || 503).end();
  });
  return router;
}

const DEFAULT_SESSION_COOKIE = process.env.NODE_ENV === 'production' ? '__Host-ts-session' : 'ts-session';
async function resolveSession(req, cookieName = DEFAULT_SESSION_COOKIE) {
  if (mongoose.connection.readyState !== 1) return null;
  const token = cookieToken(req, cookieName);
  return token ? Session.findOne({ _id: tokenHash(token), expiresAt: { $gt: new Date() } }).lean() : null;
}

module.exports = { accountRoutes, Account, currentSession: resolveSession };
