const rules = require('../../../frontend/src/gameRules');

const WARMUP_MS = 10000;
const BOSS_REWARD_LEVELS = [9, 16, 24, 33];
const totals = () => ({ damage: 0, kills: 0, damageTaken: 0 });

function validateSettings(settings) {
  const { picks, threat, seconds, hp, speed, attack } = settings;
  if (!Number.isInteger(picks) || picks < 0 || picks >= 1000 ||
      !Number.isInteger(threat) || threat < 1 || threat > 1000 ||
      !Number.isInteger(seconds) || seconds < 10 || seconds > 30 ||
      ![hp, speed, attack].every(scale => Number.isFinite(scale) && scale > 0)) {
    throw new Error('증강 수, 위협도, 측정 시간과 적의 배율을 확인해 주세요.');
  }
  return { picks, threat, seconds, hp, speed, attack };
}

function create(settings = {}, selection = 'manual') {
  return {
    settings: validateSettings(settings), selection,
    phase: 'draft', choices: [], bossRewardLevel: 0,
    elapsedMs: 0, warmup: totals(), measured: totals(), samples: [],
  };
}

function completePick(p, id, ability, offer) {
  const run = p.dps;
  const learned = id.startsWith(rules.LEARN_PREFIX) ? id.slice(rules.LEARN_PREFIX.length) : null;
  run.choices.push({ id, ability: ability || learned, level: p.lv, boss: !!offer.boss });
  // The initial skill card is separate from later level and boss rewards.
  if (run.choices.length - 1 >= run.settings.picks) {
    run.phase = 'ready';
    return;
  }
  if (p.augments.length < rules.offerCount(p.lv, p.bonusAugments)) return;
  if (BOSS_REWARD_LEVELS.includes(p.lv) && run.bossRewardLevel !== p.lv) {
    run.bossRewardLevel = p.lv;
    p.bonusAugments++;
    p.bossOffersPending++;
    return;
  }
  if (p.lv >= 1000) {
    run.phase = 'exhausted';
    return;
  }
  p.lv++;
  p.xp = rules.xpForLevel(p.lv);
  const hpmax = rules.stats(p.lv, p.augments, p.difficulty).hpmax;
  p.hp = Math.min(rules.hpCap(hpmax, p.augments), p.hp + hpmax - p.hpmax + Math.round(hpmax * 0.1));
  p.hpmax = hpmax;
}

function start(p, arena, settings, now) {
  const run = p?.dps;
  if (run?.phase !== 'ready') throw new Error('증강 선택을 먼저 마쳐 주세요.');
  run.settings = validateSettings({ ...run.settings, ...settings, picks: run.settings.picks });
  const { threat, hp, speed, attack } = run.settings;
  let seed = run.arenaSeed ?? Math.floor(Math.random() * 2 ** 32);
  run.arenaSeed = seed;
  arena.random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
  // DPS practice measures against the fixed baseline, whatever difficulty the practice player carries.
  arena.pveRules = rules.BASE_RULES;
  arena.enemyHpScale = arena.pveRules.enemyHp * hp;
  arena.enemyMoveScale = speed;
  arena.enemyAttackScale = attack;
  arena.dps = run;
  arena.jumpToThreat(threat, now);
  run.theme = arena.pveBossAt(threat);
  run.phase = 'warmup';
  run.startedAt = run.lastAt = now;
  run.playerId = p._id;
  run.build = {
    level: p.lv, augments: [...p.augments], skills: [...p.loadout], spells: [...p.spells],
    focusedSkill: p.focusedSkill, hp: p.hp, hpmax: p.hpmax,
  };
  p.choosingAugment = false;
}

function update(p, now) {
  const run = p.dps;
  if (run?.phase !== 'warmup' && run?.phase !== 'measure') return;
  if (!p.choosingAugment) run.elapsedMs += Math.max(0, now - run.lastAt);
  run.lastAt = Math.max(now, run.lastAt);
  const end = WARMUP_MS + run.settings.seconds * 1000;
  if (run.elapsedMs >= end) {
    run.elapsedMs = end;
    run.phase = 'done';
    run.reason = 'time';
  } else if (run.elapsedMs >= WARMUP_MS) {
    run.phase = 'measure';
  }
}

function canFight(p, now) {
  if (!p.dps) return true;
  update(p, now);
  return p.dps.phase === 'warmup' || p.dps.phase === 'measure';
}

function add(run, field, value) {
  if (!Number.isFinite(value) || value <= 0) return;
  if (run.phase === 'warmup') run.warmup[field] += value;
  if (run.phase === 'measure') {
    run.measured[field] += value;
    const second = Math.floor((run.elapsedMs - WARMUP_MS) / 1000);
    const sample = run.samples[second] || (run.samples[second] = totals());
    sample[field] += value;
  }
}

function finish(p, now, reason) {
  if (!p?.dps || p.dps.phase === 'done') return;
  update(p, now);
  if (p.dps.phase === 'done') return;
  p.dps.phase = 'done';
  p.dps.reason = reason;
}

function snapshot(p, details = false) {
  const run = p.dps;
  const measuredMs = Math.max(0, run.elapsedMs - WARMUP_MS);
  const summary = {
    settings: run.settings, selection: run.selection, phase: run.phase, reason: run.reason,
    picked: Math.max(0, run.choices.length - 1), xp: p.xp,
    warmupMs: Math.min(run.elapsedMs, WARMUP_MS), measuredMs,
    ...run.measured,
    dps: measuredMs > 0 ? run.measured.damage * 1000 / measuredMs : null,
  };
  if (!details || !run.build) return summary;
  return {
    ...summary, startedAt: new Date(run.startedAt).toISOString(),
    arenaSeed: run.arenaSeed, theme: run.theme,
    build: run.build, choices: run.choices, warmup: run.warmup,
    final: { level: p.lv, hp: p.hp, hpmax: p.hpmax, augments: p.augments },
    samples: Array.from({ length: Math.ceil(measuredMs / 1000) }, (_, second) => ({
      second: second + 1, ms: Math.min(1000, measuredMs - second * 1000),
      ...(run.samples[second] || totals()),
    })),
  };
}

module.exports = { create, completePick, start, update, canFight, add, finish, snapshot };
