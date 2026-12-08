// POST /scores: a solo PvE run finished in the browser worker. The client sends
// the worker's play-log summary; the server checks it and stores it like a
// server-run summary. Client numbers cannot be fully trusted, so obvious
// tampering (impossible XP rates, bad fields, floods) is rejected.
const express = require('express');
const rules = require('../../../frontend/src/gameRules');
const { runStore } = require('../db/runStore');
const { currentSession } = require('./account');

const MIN_SEC = 3;
const MAX_SEC = 6 * 3600;
const MAX_XP_PER_SEC = 500;      // local playtests peak near 100
const WINDOW_MS = 10 * 60 * 1000;
const MAX_PER_WINDOW = 30;
const SEEN_CAP = 5000;
const REASONS = ['death', 'kill', 'quit', 'disconnect'];
const STAT_KEYS = ['memos', 'peakLv', 'killsPerMin', 'damageDealt', 'avgDps', 'peakDps', 'damageTaken', 'rawDamageTaken',
  'shieldAbsorbed', 'hitsTaken', 'takenPerMin', 'takenBySource', 'killsByThreat', 'healFromAttacks', 'shieldGained', 'spellsCast', 'danger'];

const finite = v => typeof v === 'number' && Number.isFinite(v);
const strings = (v, max) => (Array.isArray(v) ? v.slice(0, max).map(x => String(x).slice(0, 40)) : []);

function clientIp(req) {
  const fwd = req.headers['x-forwarded-for'];
  const first = typeof fwd === 'string' ? fwd.split(',')[0].trim() : '';
  return first || req.ip || '';
}

// Returns a play-log summary safe to store, or an error string.
function checkSummary(s, now) {
  if (!s || typeof s !== 'object') return '형식이 올바르지 않습니다.';
  if (s.mode !== 'pve' || s.visitedPvp) return 'PvE 기록만 제출할 수 있습니다.';
  if (!Object.prototype.hasOwnProperty.call(rules.PVE_DIFFICULTIES, s.difficulty)) return '난이도가 올바르지 않습니다.';
  const { finalXp, finalLv, durationSec } = s;
  if (![finalXp, finalLv, durationSec].every(finite)) return '수치가 올바르지 않습니다.';
  if (finalXp < 0 || finalLv < 1 || durationSec < MIN_SEC || durationSec > MAX_SEC) return '수치가 범위를 벗어났습니다.';
  if (finalXp > durationSec * MAX_XP_PER_SEC) return '기록을 확인할 수 없습니다.';
  const started = Date.parse(s.startedAt), ended = Date.parse(s.endedAt);
  if (!finite(started) || !finite(ended) || ended < started || ended > now + 60000 || ended < now - 24 * 3600 * 1000) return '시각이 올바르지 않습니다.';
  const out = {
    id: String(s.id || '').slice(0, 64), name: s.name, mode: 'pve', difficulty: s.difficulty, visitedPvp: false,
    finalXp, finalLv, durationSec,
    peakThreat: finite(s.peakThreat) ? s.peakThreat : 1, kills: finite(s.kills) ? s.kills : 0, bosses: finite(s.bosses) ? s.bosses : 0,
    died: !!s.died, reason: REASONS.includes(s.reason) ? s.reason : 'quit',
    augments: strings(s.augments, 200), loadout: strings(s.loadout, 20), spells: strings(s.spells, 20),
    startedAt: new Date(started).toISOString(), endedAt: new Date(ended).toISOString(),
    titleId: typeof s.titleId === 'string' && s.titleId ? s.titleId.slice(0, 40) : undefined,
    badgeId: typeof s.badgeId === 'string' && s.badgeId ? s.badgeId.slice(0, 40) : undefined,
    deviceId: typeof s.deviceId === 'string' && s.deviceId ? s.deviceId.slice(0, 64) : undefined,
    client: 'browser',
  };
  // Keep the analysis fields only; JSON round-trip drops anything exotic.
  for (const key of STAT_KEYS) if (s[key] !== undefined) out[key] = JSON.parse(JSON.stringify(s[key]));
  return out;
}

function createScoresRouter({ store = runStore, now = Date.now, getSession = currentSession } = {}) {
  const router = express.Router();
  const hits = new Map();
  const seen = new Set();
  router.use(express.json({ limit: '32kb' }));
  router.use((err, req, res, next) => {
    if (!err) return next();
    res.status(err.status === 413 ? 413 : 400).json({ ok: false, error: '요청 형식이 올바르지 않습니다.' });
  });

  router.post('/', async (req, res) => {
    const t = now();
    const ip = clientIp(req);
    const recent = (hits.get(ip) || []).filter(at => t - at < WINDOW_MS);
    if (recent.length >= MAX_PER_WINDOW) return res.status(429).json({ ok: false, error: '잠시 후 다시 시도해 주세요.' });
    recent.push(t);
    hits.set(ip, recent);
    if (hits.size > SEEN_CAP) hits.clear();

    const summary = checkSummary(req.body && req.body.summary, t);
    if (typeof summary === 'string') return res.status(400).json({ ok: false, error: summary });
    const key = `${summary.id}:${summary.startedAt}`;
    if (seen.has(key)) return res.json({ ok: true, duplicate: true });
    seen.add(key);
    if (seen.size > SEEN_CAP) seen.clear();

    const session = await getSession(req).catch(() => null);
    if (session && session.accountId) {
      summary.accountId = String(session.accountId);
      delete summary.name;
      delete summary.deviceId;
    }

    await store.record(summary);
    res.json({ ok: true });
  });

  return router;
}

module.exports = { createScoresRouter, checkSummary };
