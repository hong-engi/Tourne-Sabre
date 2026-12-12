// 휴대폰이 앱 전환 중에 페이지를 버리면 Worker 속 판도 같이 사라진다.
// 화면에 다시 세울 만큼만 판을 적어 두었다가(snapshot), 새 Worker에서 이어 붙인다(apply).
// 필드의 적·구슬·쿨다운은 담지 않는다: 위협 단계 시작부터 다시 몰려오고, 싸우던 보스는 처음부터 다시 나온다.
const runtime = require('./runtime');
const { playLog } = require('./playLog');

const RESUME_VERSION = 1;
const PLAYER_FIELDS = ['name', 'color', 'difficulty', 'lv', 'xp', 'hp', 'hpmax', 'augments', 'loadout', 'spells', 'focusedSkill',
  'originBlessings', 'originSpecialistSkill', 'originReviveUsed', 'bonusAugments', 'metaState'];
const RUN_FIELDS = ['runShards', 'runWallet', 'runTakenBySource', 'runDeathSource', 'replacedRunAugments', 'reviveUsed', 'tierPity', 'bossPity', 'bossOffersPending', 'metaLastStandUsed', 'augmentOffer', 'stashedOffer'];

const plain = value => (value === undefined ? undefined : JSON.parse(JSON.stringify(value)));
const pick = (src, keys) => Object.fromEntries(keys.filter(k => src[k] !== undefined).map(k => [k, plain(src[k])]));

function snapshot(record, now = Date.now()) {
  if (!record || record.lobby || record.tutorial || record.dps || !(record.hp > 0)) return null;
  const arena = runtime.arenaFor(record._id);
  const log = playLog.get(record._id);
  return {
    v: RESUME_VERSION,
    player: {
      ...pick(record, PLAYER_FIELDS),
      pos: { x: Number.isFinite(record.x) ? record.x : 0, y: Number.isFinite(record.y) ? record.y : 0 },
    },
    run: pick(record, RUN_FIELDS),
    arena: { threat: arena?.pveBossMilestone ?? arena?.threatLevel ?? 1 },
    log: log ? { activeMs: Math.max(0, Math.min(now, log.pausedAt ?? now) - log.startedAt - log.pausedMs), bosses: log.bosses, totals: plain(log.totals), peak: plain(log.peak) } : null,
  };
}

// player:join이 기록과 PvE 경기장을 새로 만든 직후, playLog.start 전에 부른다.
function apply(record, resume, now = Date.now()) {
  if (!resume || resume.v !== RESUME_VERSION) return false;
  const run = resume.run || {};
  for (const key of RUN_FIELDS) if (run[key] !== undefined) record[key] = plain(run[key]);
  const threat = Math.max(1, Math.floor(Number(resume.arena?.threat) || 1));
  if (threat > 1) runtime.arenaFor(record._id).jumpToThreat(threat, now);
  record.choosingAugment = !!record.augmentOffer;
  return true;
}

// playLog.start 다음에 불러 판 시간·처치 기록을 이어 붙인다.
function applyLog(record, resume, now = Date.now()) {
  const saved = resume && resume.log;
  const s = saved && playLog.get(record._id);
  if (!s) return;
  s.startedAt = now - Math.max(0, Number(saved.activeMs) || 0);
  s.bosses = Number(saved.bosses) || 0;
  if (saved.totals) Object.assign(s.totals, saved.totals);
  if (saved.peak) Object.assign(s.peak, saved.peak);
}

module.exports = { snapshot, apply, applyLog, RESUME_VERSION };
