const express = require('express');
const mongoose = require('mongoose');
const { createHash, randomBytes } = require('node:crypto');
const { PVE_DIFFICULTIES } = require('../../../frontend/src/gameRules');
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
  getExchangeRate,
} = require('../../../frontend/src/metaTree');
const {
  ACHIEVEMENT_MAP,
  ACHIEVEMENT_TITLE_MAP,
  ACHIEVEMENT_BADGE_MAP,
  normalizeAchievementState,
  migrateLegacyFirstKills,
  applyRunCountersToLifetime,
  evaluateRunAchievements,
  evaluateLifetimeAchievements,
  canClaimAchievement,
  applyClaimAchievement,
  applyClaimAllAchievements,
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
  if (!account.secretSwordSkins?.length && !account.secretUnlockAll) return normalizeMetaState(meta);
  const owned = Array.isArray(meta.ownedSkins) ? meta.ownedSkins : [];
  const ranks = account.secretUnlockAll
    ? Object.fromEntries(META_NODES.map(node => [node.id, node.maxRank]))
    : meta.ranks;
  return normalizeMetaState({ ...meta, ranks, ownedSkins: owned.concat(account.secretSwordSkins || []) });
}

function publicAccount(account) {
  if (!account) return null;
  const normMeta = accountMetaState(account);
  const normAch = migrateLegacyFirstKills(normalizeAchievementState(account.achievementState), normMeta);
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
    const curAch = migrateLegacyFirstKills(normalizeAchievementState(updated.achievementState), normalizeMetaState(updated.metaState));
    const evalRes = evaluateLifetimeAchievements(curAch, updated.metaState);
    if (evalRes.newlyUnlocked.length) {
      const saved = await Account.findByIdAndUpdate(session.accountId, { $set: { achievementState: evalRes.state } }, { new: true }).lean();
      return res.json({ account: publicAccount(saved || updated) });
    }
    res.json({ account: publicAccount(updated) });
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
    });
    const set = {};
    if (req.body?.disabledUnlocks !== undefined) set['metaState.disabledUnlocks'] = next.disabledUnlocks;
    if (req.body?.activeContracts !== undefined) set['metaState.activeContracts'] = next.activeContracts;
    if (req.body?.equippedSkin !== undefined) set['metaState.equippedSkin'] = next.equippedSkin;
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
      $set: { 'metaState.equippedSkin': applied.state.equippedSkin },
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
    if (normMeta.defeatedBosses.indexOf(bossType) < 0) normMeta.defeatedBosses.push(bossType);
    const metaUpdate = existing.metaState && typeof existing.metaState === 'object'
      ? { $addToSet: { 'metaState.defeatedBosses': bossType } }
      : { $set: { metaState: normMeta } };
    const updated = await Account.findByIdAndUpdate(session.accountId, metaUpdate, { new: true }).lean();
    if (!updated) return res.status(401).end();
    const curAch = migrateLegacyFirstKills(normalizeAchievementState(updated.achievementState), normalizeMetaState(updated.metaState));
    const evalRes = evaluateLifetimeAchievements(curAch, updated.metaState);
    if (evalRes.newlyUnlocked.length) {
      const saved = await Account.findByIdAndUpdate(session.accountId, { $set: { achievementState: evalRes.state } }, { new: true }).lean();
      return res.json({ account: publicAccount(saved || updated) });
    }
    res.json({ account: publicAccount(updated) });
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
    const normMeta = normalizeMetaState(existing.metaState);
    const check = validateRunSummaryForAchievements(summary, normMeta);
    if (!check.ok) return res.status(400).json({ error: check.reason });

    const bossTypes = Array.isArray(summary?.ach?.bossEncounters?.types) ? summary.ach.bossEncounters.types : [];
    let metaChanged = false;
    for (let i = 0; i < bossTypes.length; i++) {
      const bt = typeof bossTypes[i] === 'string' ? bossTypes[i] : '';
      if (bt && FIRST_KILL_BOSSES.indexOf(bt) >= 0 && normMeta.defeatedBosses.indexOf(bt) < 0) {
        normMeta.defeatedBosses.push(bt);
        metaChanged = true;
      }
    }

    let ach = migrateLegacyFirstKills(normalizeAchievementState(existing.achievementState), normMeta);
    const runId = String(req.body?.runId || summary.runId || '');
    if (runId && ach.processedRunIds.indexOf(runId) >= 0) {
      return res.json({ account: publicAccount(existing), newlyUnlocked: [] });
    }
    if (runId) {
      ach.processedRunIds.push(runId);
      if (ach.processedRunIds.length > 30) ach.processedRunIds.splice(0, ach.processedRunIds.length - 30);
    }
    ach = applyRunCountersToLifetime(summary, ach);
    const runEval = evaluateRunAchievements(summary, ach, normMeta);
    const lifeEval = evaluateLifetimeAchievements(runEval.state, normMeta);
    const newlyUnlocked = runEval.newlyUnlocked.concat(lifeEval.newlyUnlocked);
    const setFields = { achievementState: lifeEval.state };
    if (metaChanged) {
      if (existing.metaState && typeof existing.metaState === 'object') setFields['metaState.defeatedBosses'] = normMeta.defeatedBosses;
      else setFields.metaState = normMeta;
    }
    const updated = await Account.findByIdAndUpdate(
      session.accountId,
      { $set: setFields },
      { new: true },
    ).lean();
    res.json({ account: publicAccount(updated || existing), newlyUnlocked });
  }));

  router.post('/achievements/claim', run(async (req, res) => {
    const session = await currentSession(req);
    if (!session) return res.status(401).end();
    if (session.accountId !== req.body?.accountId) return res.status(409).end();
    const achievementId = typeof req.body?.achievementId === 'string' ? req.body.achievementId : '';
    if (!ACHIEVEMENT_MAP[achievementId]) return res.status(400).end();

    const existing = await Account.findById(session.accountId).lean();
    if (!existing) return res.status(401).end();
    const normMeta = normalizeMetaState(existing.metaState);
    const normAch = migrateLegacyFirstKills(normalizeAchievementState(existing.achievementState), normMeta);
    if (!canClaimAchievement(achievementId, normAch)) return res.status(400).end();
    const applied = applyClaimAchievement(achievementId, normAch, normMeta);
    if (!applied) return res.status(400).end();

    const inc = {};
    if (applied.reward.shards) inc.shards = applied.reward.shards;
    if (applied.reward.seals) inc.seals = applied.reward.seals;
    if (applied.reward.essences) inc.essences = applied.reward.essences;
    if (applied.reward.coins) inc.coins = applied.reward.coins;
    const update = {
      ...(Object.keys(inc).length ? { $inc: inc } : {}),
      $set: { achievementState: applied.achState, 'metaState.ownedSkins': applied.metaState.ownedSkins },
    };
    const updated = await Account.findOneAndUpdate(
      { _id: session.accountId, 'achievementState.claimed': { $ne: achievementId } },
      update,
      { new: true },
    ).lean();
    if (!updated) return res.status(409).end();
    res.json({ account: publicAccount(updated), reward: applied.reward });
  }));

  router.post('/achievements/claim-all', run(async (req, res) => {
    const session = await currentSession(req);
    if (!session) return res.status(401).end();
    if (session.accountId !== req.body?.accountId) return res.status(409).end();

    const existing = await Account.findById(session.accountId).lean();
    if (!existing) return res.status(401).end();
    const normMeta = normalizeMetaState(existing.metaState);
    const normAch = migrateLegacyFirstKills(normalizeAchievementState(existing.achievementState), normMeta);
    const applied = applyClaimAllAchievements(normAch, normMeta);
    if (!applied.claimedIds.length) {
      return res.json({ account: publicAccount(existing), claimedIds: [], reward: applied.reward });
    }
    const inc = {};
    if (applied.reward.shards) inc.shards = applied.reward.shards;
    if (applied.reward.seals) inc.seals = applied.reward.seals;
    if (applied.reward.essences) inc.essences = applied.reward.essences;
    if (applied.reward.coins) inc.coins = applied.reward.coins;
    const updated = await Account.findOneAndUpdate(
      { _id: session.accountId, 'achievementState.claimed': { $nin: applied.claimedIds } },
      {
        ...(Object.keys(inc).length ? { $inc: inc } : {}),
        $set: { achievementState: applied.achState, 'metaState.ownedSkins': applied.metaState.ownedSkins },
      },
      { new: true },
    ).lean();
    if (!updated) return res.status(409).end();
    res.json({ account: publicAccount(updated), claimedIds: applied.claimedIds, reward: applied.reward });
  }));

  router.put('/achievements/preferences', run(async (req, res) => {
    const session = await currentSession(req);
    if (!session) return res.status(401).end();
    if (session.accountId !== req.body?.accountId) return res.status(409).end();
    const existing = await Account.findById(session.accountId).lean();
    if (!existing) return res.status(401).end();

    const normMeta = normalizeMetaState(existing.metaState);
    const normAch = migrateLegacyFirstKills(normalizeAchievementState(existing.achievementState), normMeta);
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
    if (!existing) return res.status(401).end();
    if (existing.achievementGuestMerged) return res.json({ account: publicAccount(existing), merged: false });

    const normMeta = normalizeMetaState(existing.metaState);
    const curAch = migrateLegacyFirstKills(normalizeAchievementState(existing.achievementState), normMeta);
    const merged = mergeGuestAchievements(curAch, req.body?.guestAchievementState);
    const evalRes = evaluateLifetimeAchievements(merged, normMeta);
    const updated = await Account.findOneAndUpdate(
      { _id: session.accountId, achievementGuestMerged: { $ne: true } },
      { $set: { achievementState: evalRes.state, achievementGuestMerged: true } },
      { new: true },
    ).lean();
    res.json({ account: publicAccount(updated || existing), merged: !!updated });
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
