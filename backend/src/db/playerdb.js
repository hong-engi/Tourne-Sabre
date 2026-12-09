const rules = require('../../../frontend/src/gameRules');

// In-memory store for active arena players. Live match state is ephemeral
// (cleared on restart), so keeping it in RAM avoids remote DB round-trips on
// every 50ms AI tick and player sync.
const players = new Map();
const TUTORIAL_PICKS = Object.freeze(['learn_thrust', 'cyclone', 'emberBloom', 'reverseWindBlade', 'merryGoRound']);
const TUTORIAL_PHASES = new Set(['intro','move','marker','target','targetPractice','basic','thrust','kill','pickup','level','reverse','ignite','igniteSpread','wind','carousel']);

function tutorialPickCount(augments) {
  let count = 0;
  while (count < TUTORIAL_PICKS.length) {
    const pick = augments[count];
    const expected = TUTORIAL_PICKS[count];
    if (pick !== expected && !((count === 1 && pick === 'learn_reverse') || (count === 2 && (pick === 'learn_ignite' || pick === 'igniteSpread')))) break;
    count++;
  }
  return count;
}

function createRecord(player) {
  const id = String(player.id ?? player._id);
  const requestedDifficulty = rules.normalizeDifficulty(player.difficulty ?? player.hard);
  const restoring = player.rejoin === true;
  const augments = restoring && Array.isArray(player.augments) ? [...player.augments] : [];
  const loadout = restoring
    ? rules.learnedSkills(player.loadout, augments)
    : [];
  const level = Math.max(1, Number(player.lv) || 1);
  const metaEnabled = player.mode !== 'pvp' && player.tutorial !== true && !(player.dps && player.dps.disableMeta);
  const meta = rules.META.compileMeta(player.metaState, metaEnabled);
  const difficulty = restoring || rules.META.isDifficultyUnlocked(meta, requestedDifficulty) ? requestedDifficulty : 'normal';
  const keepClientHP = difficulty === 'hard';
  const originBlessings = restoring && meta.originStar && Array.isArray(player.originBlessings)
    ? [...new Set(player.originBlessings.filter(id => Object.hasOwn(rules.ORIGIN_BLESSINGS, id)))]
    : [];
  const originSpecialistSkill = originBlessings.includes('originSpecialist') && rules.isOriginAttackSkill(player.originSpecialistSkill, meta)
    ? player.originSpecialistSkill : null;
  rules.setExtras(augments, { meta, banned: [], originBlessings, originSpecialistSkill });
  const spells = restoring ? rules.validSpells(player.spells, meta, augments) : [];
  const baseHP = rules.stats(level, augments, difficulty, false, meta).hpmax;
  const hpmax = keepClientHP ? Number(player.hpmax) || baseHP : baseHP;
  return {
    _id: id,
    name: player.name || '',
    x: Number(player.pos?.x ?? player.x) || 0,
    y: Number(player.pos?.y ?? player.y) || 0,
    vx: Number(player.speed?.x ?? player.vx) || 0,
    vy: Number(player.speed?.y ?? player.vy) || 0,
    r: Number(player.r) || 25,
    sw_angle: Number(player.sw_angle) || 0,
    sw_r: Number(player.sw_r) || 65,
    sw_w: Number(player.sw_w) || 40,
    sw_h: Number(player.sw_h) || 100,
    sw_speed: Number(player.sw_speed) || 0,
    physicsX: 0,
    physicsY: 0,
    physicsVx: 0,
    physicsVy: 0,
    physicsSeq: 0,
    physicsHits: [],
    intentVx: 0,
    intentVy: 0,
    attackMultiplier: Number(player.attackMultiplier) || 1,
    augments,
    originBlessings,
    originSpecialistSkill,
    originReviveUsed: restoring && originBlessings.includes('originRevive') && player.originReviveUsed === true,
    originRollComplete: restoring,
    difficulty,
    tutorial: player.tutorial === true,
    tutorialPhase: player.tutorial === true && TUTORIAL_PHASES.has(player.tutorialPhase) ? player.tutorialPhase : undefined,
    tutorialFinished: restoring && player.tutorialFinished === true,
    tutorialPicks: restoring ? tutorialPickCount(augments) : 0,
    tutorialDeaths: restoring ? Math.max(0, Math.floor(Number(player.tutorialDeaths) || 0)) : 0,
    augmentOffer: null,
    // Rejoins restore the same client-held run progress as XP and owned augments.
    // Regular join/sync packets cannot grant new boss rewards.
    bonusAugments: player.rejoin ? Math.max(0, Math.min(1000, Math.floor(Number(player.bonusAugments) || 0))) : 0,
    spells,
    loadout,
    focusedSkill: augments.includes('singleFocus')
      ? (loadout.includes(player.focusedSkill) ? player.focusedSkill : rules.lostSkillOf(augments, loadout))
      : null,
    meta,
    metaState: rules.META.normalizeMetaState(player.metaState),
    bannedAugments: [],
    bansUsed: 0,
    metaLastStandUsed: false,
    metaCritBuffUntil: 0,
    runShards: 0,
    runWallet: { shards: 0, seals: 0, essences: 0 },
    equippedSkin: meta && meta.enabled ? meta.equippedSkin || null : null,
    activeContracts: meta && meta.enabled && Array.isArray(meta.activeContracts) ? meta.activeContracts.slice() : [],
    tierPity: { gold: 0, prismatic: 0, transcendent: 0 },
    bossPity: { gold: 0, prismatic: 0, transcendent: 0 },
    bossOffersPending: 0,
    stashedOffer: null,
    shield: 0,
    shieldUntil: 0,
    invulnerableUntil: 0,
    reviveUsed: false,
    choosingAugment: false,
    mode: 'pve',
    skillState: {},
    hp: Number.isFinite(Number(player.hp)) ? (keepClientHP ? Number(player.hp) : Math.min(Number(player.hp), hpmax)) : hpmax,
    hpmax,
    xp: Math.max(0, Number(player.xp) || 0),
    lv: level,
    color: player.color || '#FFFFFF',
  };
}

function get(id) {
  if (id == null) return null;
  return players.get(String(id)) || null;
}

function list() {
  return [...players.values()];
}

function listLiving() {
  const out = [];
  for (const p of players.values()) {
    if (p.hp > 0) out.push(p);
  }
  return out;
}

function addSync(player) {
  const record = createRecord(player);
  players.set(record._id, record);
  return record;
}

function removeSync(id) {
  if (id == null) return false;
  return players.delete(String(id));
}

function clear() {
  players.clear();
}

function applyPhysicsCorrection(c) {
  const p = get(c.id);
  if (!p || !(p.hp > 0)) return null;
  p.x += c.dx;
  p.y += c.dy;
  p.vx += c.dvx / 30;
  p.vy += c.dvy / 30;
  p.physicsX += c.dx;
  p.physicsY += c.dy;
  p.physicsVx += c.dvx;
  p.physicsVy += c.dvy;
  p.physicsSeq += 1;
  // Recent enemy knockbacks by source, so the client can skip the ones it
  // already applied when it predicted the contact itself.
  if (c.src != null) {
    if (!Array.isArray(p.physicsHits)) p.physicsHits = [];
    p.physicsHits.push({ seq: p.physicsSeq, src: String(c.src), dvx: Math.round(c.dvx * 100) / 100, dvy: Math.round(c.dvy * 100) / 100 });
    if (p.physicsHits.length > 8) p.physicsHits.splice(0, p.physicsHits.length - 8);
  }
  return p;
}

// Legacy callback wrappers kept for REST routes and existing callers.
function getAll(callback) {
  if (callback) callback(list());
}

function add(player, callback) {
  const record = addSync(player);
  if (callback) callback(record);
}

function removeAll(callback) {
  clear();
  if (callback) callback();
}

function remove(id, callback) {
  removeSync(id);
  if (callback) callback();
}

function getOne(id, callback) {
  if (callback) callback(get(id));
}

function update(player, callback) {
  require('../game/progression')
    .sync(player)
    .then(row => callback && callback(row || null))
    .catch(err => {
      console.error(err.message);
      if (callback) callback(null);
    });
}

function damage(id, dhp, callback) {
  require('../game/progression')
    .damage(id, dhp)
    .then(change => callback && callback(change))
    .catch(err => {
      console.error(err.message);
      if (callback) callback();
    });
}

module.exports = {
  get,
  list,
  listLiving,
  addSync,
  removeSync,
  clear,
  applyPhysicsCorrection,
  getAll,
  add,
  remove,
  removeAll,
  getOne,
  update,
  damage,
  TUTORIAL_PICKS,
  TUTORIAL_PHASES,
  tutorialPickCount,
};
