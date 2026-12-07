// Finished runs: the scoreboard and, later, play statistics.
//
// With MONGODB_URI set, every run is written to the `runs` collection of that
// database (MongoDB Atlas in production), so the board survives redeploys.
// Without it (local dev, tests) runs live in memory and vanish on restart.
//
// One document per run. The fixed fields below are what the scoreboard and
// simple stats need; `stats` keeps the rest of the play-log summary (damage,
// danger, spells cast, kills by threat ...) for later analysis.
const mongoose = require('mongoose');
const {normalizeDifficulty} = require('../../../frontend/src/gameRules');

// Historical 'pve' rows belong to Hard. Historical 'easy' rows used the old XP bonus.
const BOARD_STORAGE = { easy: 'easy-start', pve: 'normal', hard: 'pve', 'super-hard': 'super-hard', hell: 'hell', pvp: 'pvp' };
const BOARDS = Object.keys(BOARD_STORAGE);
const BOARD_IDS_BY_STORAGE = Object.fromEntries(Object.entries(BOARD_STORAGE).map(([board, storage]) => [storage, board]));
const MEMORY_CAP = 5000;
const NAME_MAX = 16;

const runSchema = new mongoose.Schema({
  v: { type: Number, default: 1 },          // document version
  playerId: String,
  name: String,
  board: { type: String, enum: [...Object.values(BOARD_STORAGE), 'easy'] },
  mode: String,                             // mode the run started in
  difficulty: String,
  visitedPvp: Boolean,                      // a PvE run that moved to PvP at some point
  score: Number,                            // = xp
  xp: Number,
  lv: Number,
  peakThreat: Number,
  durationSec: Number,
  kills: Number,
  bosses: Number,
  died: Boolean,
  reason: String,                           // death | kill | quit | disconnect | shutdown | delete
  augments: [String],
  loadout: [String],
  spells: [String],
  startedAt: Date,
  endedAt: Date,
  titleId: String,
  badgeId: String,
  stats: mongoose.Schema.Types.Mixed,
}, { collection: 'runs', versionKey: false });
runSchema.index({ board: 1, score: -1 });
runSchema.index({ endedAt: -1 });

const Run = mongoose.models.Run || mongoose.model('Run', runSchema);

const num = v => (Number.isFinite(Number(v)) ? Number(v) : 0);
const cleanName = name => String(name || '').replace(/\s+/g, ' ').trim().slice(0, NAME_MAX) || '이름 없음';

// Play-log summary -> run document.
function fromSummary(s) {
  if (!s) return null;
  const mode = s.mode === 'pvp' ? 'pvp' : 'pve';
  const difficulty = mode === 'pve' ? normalizeDifficulty(s.difficulty ?? s.hard) : undefined;
  const board = BOARD_STORAGE[mode === 'pvp' ? 'pvp' : difficulty === 'normal' ? 'pve' : difficulty];
  const {
    id, name, mode: _m, hard: _h, difficulty: _d, visitedPvp, finalXp, finalLv, peakThreat, durationSec, kills, bosses,
    died, reason, augments, loadout, spells, startedAt, endedAt, ...stats
  } = s;
  return {
    v: 1,
    playerId: String(id || ''),
    name: cleanName(name),
    board,
    mode,
    difficulty,
    visitedPvp: !!visitedPvp,
    score: Math.round(num(finalXp)),
    xp: Math.round(num(finalXp)),
    lv: num(finalLv) || 1,
    peakThreat: num(peakThreat) || 1,
    durationSec: num(durationSec),
    kills: num(kills),
    bosses: num(bosses),
    died: !!died,
    reason: String(reason || ''),
    augments: Array.isArray(augments) ? augments.map(String) : [],
    loadout: Array.isArray(loadout) ? loadout.map(String) : [],
    spells: Array.isArray(spells) ? spells.map(String) : [],
    startedAt: startedAt ? new Date(startedAt) : null,
    endedAt: endedAt ? new Date(endedAt) : new Date(),
    titleId: s.titleId ? String(s.titleId) : undefined,
    badgeId: s.badgeId ? String(s.badgeId) : undefined,
    stats,
  };
}

// Row sent to the browser.
function publicRow(r) {
  return {
    id: r._id ? String(r._id) : undefined,
    playerId: r.playerId,
    name: r.name,
    board: BOARD_IDS_BY_STORAGE[r.board] ?? r.board,
    visitedPvp: !!r.visitedPvp,
    score: r.score,
    lv: r.lv,
    peakThreat: r.peakThreat,
    durationSec: r.durationSec,
    kills: r.kills,
    titleId: r.titleId || undefined,
    badgeId: r.badgeId || undefined,
    bosses: r.bosses || 0,
    died: !!r.died,
    endedAt: r.endedAt instanceof Date ? r.endedAt.toISOString() : r.endedAt,
  };
}

const byScore = (a, b) => b.score - a.score || a.durationSec - b.durationSec || String(a.endedAt).localeCompare(String(b.endedAt));

class RunStore {
  constructor({ model = Run, log = console } = {}) {
    this.model = model;
    this.log = log;
    this.memory = [];
    this.pending = new Set();
    this.uri = null;
    this.retryTimer = null;
  }

  get usingMongo() {
    return !!this.uri && mongoose.connection.readyState === 1;
  }
  get storage() {
    if (!this.uri) return 'memory';
    return this.usingMongo ? 'mongo' : 'mongo-connecting';
  }

  // Connects in the background and keeps retrying; the game never waits on it.
  connect(uri = process.env.MONGODB_URI) {
    if (!uri) {
      this.log.log('Scoreboard: MONGODB_URI not set, runs are kept in memory only.');
      return Promise.resolve(false);
    }
    this.uri = uri;
    const attempt = () => mongoose.connect(uri, { serverSelectionTimeoutMS: 10000 })
      .then(() => {
        this.log.log('Scoreboard: connected to MongoDB.');
        return this.flushMemoryToMongo().then(() => true);
      })
      .catch(err => {
        this.log.error('Scoreboard: MongoDB connection failed, retrying in 30s:', err.message);
        clearTimeout(this.retryTimer);
        this.retryTimer = setTimeout(attempt, 30000);
        if (this.retryTimer.unref) this.retryTimer.unref();
        return false;
      });
    return attempt();
  }

  // Runs that ended before the connection came up.
  async flushMemoryToMongo() {
    const unsaved = this.memory.filter(r => !r.saved);
    if (!unsaved.length) return;
    try {
      await this.model.insertMany(unsaved.map(({ saved, ...doc }) => doc), { ordered: false });
      unsaved.forEach(r => { r.saved = true; });
    } catch (err) {
      this.log.error('Scoreboard: could not upload buffered runs:', err.message);
    }
  }

  // Saves one run from a play-log summary. Never throws.
  record(summary) {
    const doc = fromSummary(summary);
    if (!doc) return Promise.resolve(null);
    const row = { ...doc, saved: false };
    this.memory.push(row);
    if (this.memory.length > MEMORY_CAP) this.memory.splice(0, this.memory.length - MEMORY_CAP);
    if (!this.usingMongo) return Promise.resolve(row);
    const p = this.model.create(doc)
      .then(created => { row.saved = true; row._id = created._id; return row; })
      .catch(err => { this.log.error('Scoreboard: run save failed:', err.message); return row; })
      .finally(() => this.pending.delete(p));
    this.pending.add(p);
    return p;
  }

  async top(board = 'pve', limit = 10) {
    const b = BOARD_STORAGE[BOARDS.includes(board) ? board : 'pve'];
    const n = Math.max(1, Math.min(50, Math.floor(num(limit)) || 10));
    if (this.usingMongo) {
      try {
        const rows = await this.model.find({ board: b, score: { $gt: 0 } })
          .sort({ score: -1, durationSec: 1, endedAt: 1 })
          .limit(n)
          .select('-stats -augments -loadout -spells')
          .lean();
        return rows.map(publicRow);
      } catch (err) {
        this.log.error('Scoreboard: query failed, using memory:', err.message);
      }
    }
    return this.memory.filter(r => r.board === b && r.score > 0).sort(byScore).slice(0, n).map(publicRow);
  }

  // Waits (bounded) for in-flight writes, e.g. before the process exits.
  flush(timeoutMs = 4000) {
    if (!this.pending.size) return Promise.resolve();
    return Promise.race([
      Promise.allSettled([...this.pending]),
      new Promise(resolve => { const t = setTimeout(resolve, timeoutMs); if (t.unref) t.unref(); }),
    ]);
  }

  clear() {
    this.memory = [];
  }
}

const runStore = new RunStore();
module.exports = { RunStore, runStore, fromSummary, publicRow, BOARDS, BOARD_STORAGE };
