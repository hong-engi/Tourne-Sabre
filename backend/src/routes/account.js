const express = require('express');
const mongoose = require('mongoose');
const { createHash, randomBytes } = require('node:crypto');
const { PVE_DIFFICULTIES } = require('../../../frontend/src/gameRules');
const {
  FIRST_KILL_BOSSES,
  FIRST_KILL_BOUNTY,
  normalizeMetaState,
  canUpgradeNode,
  applyUpgrade,
  respecState,
  canBuySkin,
  applyBuySkin,
} = require('../../../frontend/src/metaTree');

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

function publicAccount(account) {
  return account ? {
    id: account._id,
    nickname: account.nickname ?? null,
    tutorialCompleted: account.tutorialCompleted === true,
    best: account.best || {},
    coins: Math.max(0, account.coins || 0),
    shards: Math.max(0, account.shards || 0),
    seals: Math.max(0, account.seals || 0),
    essences: Math.max(0, account.essences || 0),
    metaState: normalizeMetaState(account.metaState),
  } : null;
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
  router.use(express.json({ limit: '8kb' }));

  const run = handler => (req, res, next) => handler(req, res).catch(next);
  const currentSession = async req => {
    const token = cookieToken(req, sessionCookie);
    return token && Session.findOne({ _id: tokenHash(token), expiresAt: { $gt: new Date() } }).lean();
  };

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
    if (!canUpgradeNode(nodeId, current, wallet)) return res.status(400).end();
    const applied = applyUpgrade(nodeId, current);
    const filter = { _id: session.accountId };
    if (applied.cost.shards) filter.shards = { $gte: applied.cost.shards };
    if (applied.cost.seals) filter.seals = { $gte: applied.cost.seals };
    if (applied.cost.essences) filter.essences = { $gte: applied.cost.essences };
    const inc = {};
    if (applied.cost.shards) inc.shards = -applied.cost.shards;
    if (applied.cost.seals) inc.seals = -applied.cost.seals;
    if (applied.cost.essences) inc.essences = -applied.cost.essences;
    const updated = await Account.findOneAndUpdate(filter, { ...(Object.keys(inc).length ? { $inc: inc } : {}), $set: { metaState: applied.state } }, { new: true }).lean();
    if (!updated) return res.status(409).end();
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
    const updated = await Account.findByIdAndUpdate(
      session.accountId,
      { ...(Object.keys(inc).length ? { $inc: inc } : {}), $set: { metaState: respec.state } },
      { new: true },
    ).lean();
    res.json({ account: publicAccount(updated) });
  }));

  router.put('/meta/preferences', run(async (req, res) => {
    const session = await currentSession(req);
    if (!session) return res.status(401).end();
    if (session.accountId !== req.body?.accountId) return res.status(409).end();
    const existing = await Account.findById(session.accountId).lean();
    if (!existing) return res.status(401).end();
    const current = normalizeMetaState(existing.metaState);
    const next = normalizeMetaState({
      ...current,
      disabledUnlocks: req.body?.disabledUnlocks ?? current.disabledUnlocks,
      activeContracts: req.body?.activeContracts ?? current.activeContracts,
      equippedSkin: req.body?.equippedSkin !== undefined ? req.body.equippedSkin : current.equippedSkin,
    });
    const updated = await Account.findByIdAndUpdate(session.accountId, { $set: { metaState: next } }, { new: true }).lean();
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
    const current = normalizeMetaState(existing.metaState);
    if (!canBuySkin(skinId, current, wallet)) return res.status(400).end();
    const applied = applyBuySkin(skinId, current);
    const filter = { _id: session.accountId };
    if (applied.cost.shards) filter.shards = { $gte: applied.cost.shards };
    if (applied.cost.seals) filter.seals = { $gte: applied.cost.seals };
    if (applied.cost.essences) filter.essences = { $gte: applied.cost.essences };
    const inc = {};
    if (applied.cost.shards) inc.shards = -applied.cost.shards;
    if (applied.cost.seals) inc.seals = -applied.cost.seals;
    if (applied.cost.essences) inc.essences = -applied.cost.essences;
    const updated = await Account.findOneAndUpdate(filter, { $inc: inc, $set: { metaState: applied.state } }, { new: true }).lean();
    if (!updated) return res.status(409).end();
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
    const current = normalizeMetaState(existing.metaState);
    if (current.defeatedBosses.indexOf(bossType) < 0) current.defeatedBosses.push(bossType);
    const inc = {};
    if (FIRST_KILL_BOSSES.indexOf(bossType) >= 0 && current.firstBossKills.indexOf(bossType) < 0) {
      current.firstBossKills.push(bossType);
      if (FIRST_KILL_BOUNTY.seals) inc.seals = FIRST_KILL_BOUNTY.seals;
      if (FIRST_KILL_BOUNTY.essences) inc.essences = FIRST_KILL_BOUNTY.essences;
    }
    const updated = await Account.findByIdAndUpdate(
      session.accountId,
      { ...(Object.keys(inc).length ? { $inc: inc } : {}), $set: { metaState: current } },
      { new: true },
    ).lean();
    res.json({ account: publicAccount(updated) });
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

module.exports = { accountRoutes };
