const {AUGMENT_VALS: V, modifiers} = require('./gameRules');

const number = new Intl.NumberFormat('ko-KR', {maximumFractionDigits: 2});
export const percent = ratio => `${number.format(ratio * 100)}%`;
const bonus = (label, ratio) => `${label} ${ratio > 0 ? '+' : ''}${percent(ratio)}`;
const stacks = count => `${number.format(count)}스택`;
const stackBonus = (label, count, perStack) => bonus(label, count * perStack);
const liveCount = (timers, now) => timers?.filter(until => until > now).length || 0;
export const formatSeconds = ms => `${Math.max(0.1, Math.ceil(ms / 100) / 10).toFixed(1)}초`;

// Same bit order as DEVOUR_KINDS in backend/src/game/batchAnomaly.js.
const DEVOUR_NAMES = ['질풍', '광란', '화염', '냉기', '역병', '분열', '그림자', '균열', '방패', '황금', '거대'];
const devourLabel = mask => {
  const names = DEVOUR_NAMES.filter((name, i) => mask & (1 << i));
  return `흡수 ${names.length}/${DEVOUR_NAMES.length}${names.length ? ` · ${names.join(' ')}` : ''}`;
};

const serverLabels = {
  goldenAge: count => `${stacks(count)} · ${bonus('주는 피해', count * V.goldenAge.damage)}`,
  anomalyDevour: devourLabel,
  persistentAim: value => bonus('검 치명타 확률', value),
  risingFervor: count => stackBonus('주는 피해', count, V.risingFervor.damagePerStack),
  doubleOrNothing: value => bonus('검 피해', value),
  bossPunch: stacks,
  eraserSword: count => stackBonus('검 피해', count, V.eraserSword.damage),
  zigzagRun: count => stackBonus('주는 피해', count, V.zigzagRun.damage),
  bloodFuelOverdrive: count => stackBonus('주는 피해', count, V.bloodFuelOverdrive.damage),
  parryRage: count => stackBonus('검 피해', count, V.parryRage.damage),
  parryPayback: value => `막아 낸 피해 ${number.format(value)}`,
  returnStrike: value => bonus('다음 검 적중 피해', value),
  shockAbsorb: value => `저장 피해 ${number.format(value)}`,
  shieldRetort: value => `막아 낸 피해 ${number.format(value)}`,
  dawnForge: value => `저장 피해 ${number.format(value)}`,
  damagePiggyBank: value => `폭발 피해 공격력의 ${percent(value)}`,
  sustainedFire: value => bonus('보스에게 주는 피해', value),
  giantEvolution: count => `${bonus('몸과 검 크기', count * V.giantEvolution.size)} · ${stackBonus('주는 피해', count, V.giantEvolution.damage)}`,
  goldSupremacy: value => bonus('주는 피해', value),
  shadowLegion: count => `영혼 ${count}마리`,
  bloodCraver: value => `다음 처치 회복량 ${number.format(value)}`,
  oneShotDuel: count => `방어막 ${count}/${V.oneShotDuel.wards}개`,
  wispEscort: count => `도깨비불 ${count}/${V.wispEscort.count}개`,
  smallWin: v => {
    const n = typeof v === 'object' ? (v.stacks || 0) : v;
    const k = typeof v === 'object' ? (v.kills || 0) : 0;
    return `${stacks(n)} · ${bonus('최대 체력', n * V.smallWin.hp)} · 처치 ${k}/${V.smallWin.kills}`;
  },
  healVitalGrowth: ({stacks: n = 0, cap = 8}) =>
    `${n}/${cap}스택 · ${bonus('최대 체력', n * V.healVitalGrowth.maxHpPerCast)} · ${bonus('주는 피해', n * V.healVitalGrowth.damagePerStack)}`,
  legendarySword: count => count >= V.legendarySword.kills ? '달성' : `처치 ${number.format(count)}/${V.legendarySword.kills}`,
  healOverhealFury: ({stacks: n = 0, cap = V.healOverhealFury.maxStacks, rem = 0}, elapsed = 0) => {
    const left = Math.max(0, rem - elapsed);
    return n > 0 && left > 0
      ? `${n}/${cap}스택 · ${bonus('주는 피해', n * V.healOverhealFury.damagePerStack)} · ${bonus('검 회전 속도', n * V.healOverhealFury.spinPerStack)} · 남은 ${formatSeconds(left)}`
      : `0/${cap}스택`;
  },
  ghostPhaseDodge: ({stacks: n = 0, cap = Math.round(V.ghostPhaseDodge.maxBonus / V.ghostPhaseDodge.damagePerPass), rem = 0}, elapsed = 0) => {
    const left = Math.max(0, rem - elapsed);
    return n > 0 && left > 0
      ? `${n}/${cap}스택 · ${bonus('주는 피해', n * V.ghostPhaseDodge.damagePerPass)} · 남은 ${formatSeconds(left)}`
      : `0/${cap}스택`;
  },
  turretOverclock: ({stacks: n = 0, cap = V.turretOverclock.maxStacks}) => n > 0
    ? `최고 ${n}/${cap}스택 · ${bonus('포탑 피해', n * V.turretOverclock.damagePerStack)} · ${bonus('회전 속도', n * V.turretOverclock.spinPerStack)}`
    : `0/${cap}스택`,
  veilOverloadSpin: ({stacks: n = 0, cap = V.veilOverloadSpin.maxStacks}) => n > 0
    ? `${n}/${cap}스택 · ${bonus('검 회전 속도', n * V.veilOverloadSpin.spinPerBlock)} · ${bonus('검 피해', n * V.veilOverloadSpin.swordPerBlock)}`
    : `0/${cap}스택`,
  veilCounterDischarge: ({stacks: n = 0, cap = V.veilCounterDischarge.maxStacks}) => n > 0
    ? `충전 ${n}/${cap}스택 · 폭발 피해 공격력의 ${percent(n * V.veilCounterDischarge.powerPerStack)}`
    : `충전 0/${cap}스택`,
  bloodFuelCrimsonLord: value => `저장 피해 ${number.format(value)}`,
  overhealShield: ({shield = 0, cap = 0, rem = 0}, elapsed = 0) => {
    const left = Math.max(0, rem - elapsed);
    return shield > 0 && left > 0
      ? `보호막 ${number.format(shield)}/${number.format(cap)} · 남은 ${formatSeconds(left)}`
      : `보호막 0/${number.format(cap)}`;
  },
  giantGem: count => `처치 ${number.format(count)}/${V.giantGem.kills}`,
};

const localLabels = {
  bloodlust: (s, now) => stackBonus('검 회전 속도', liveCount(s.bloodlust, now), V.bloodlust.spin),
  comboRhythm: (s, now) => stackBonus('검 회전 속도', liveCount(s.rhythm, now), V.comboRhythm.spin),
  bladeExtend: (s, now) => stackBonus('검 길이', liveCount(s.bladeExtend, now), V.bladeExtend.length),
  shotAbsorbBlade: (s, now) => stackBonus('검 길이', liveCount(s.shotGrow, now), V.shotAbsorbBlade.length),
  circleMove: s => stackBonus('검 회전 속도', s.cirStacks || 0, V.circleMove.spin),
  fidgetSpinner: (s, now) => stackBonus('검 회전 속도', s.fidSince
    ? Math.min(V.fidgetSpinner.maxStacks, Math.floor((now - s.fidSince) / V.fidgetSpinner.stepMs)) : 0, V.fidgetSpinner.spin),
  accelPedal: (s, now) => bonus('검 회전 속도', Math.min(V.accelPedal.max,
    Math.floor((now - (s.hurtAt ?? now)) / V.accelPedal.intervalMs) * V.accelPedal.spin)),
  top: s => bonus('검 회전 속도와 공격 피해', (s.topCharge || 0) * V.top.bonus),
  snowballSword: s => bonus('검 크기', s.snowball || 0),
  antennaBlade: s => bonus('검 길이', s.antenna || 0),
  bladeHone: s => bonus('보스 처치로 늘어난 검 길이', (s.honeBossKills || 0) * V.bladeHone.perBoss),
  growingTwinBlades: (s, now) => `추가 검 ${liveCount(s.growTwin, now)}자루`,
  diceSword: (s, now) => `추가 검 ${s.dice?.until > now ? s.dice.count : 0}자루`,
  creatorGift: (s, now, {silverCount}) => `${bonus('주는 피해', silverCount * V.creatorGift.damagePerSilver)} · ${bonus('검 회전 속도', silverCount * V.creatorGift.spinPerSilver)}`,
  bladeEdgeConvert: (s, now, mod) => `${bonus('검 길이', -(mod.bladeEdgeScale - 1))} · ${bonus('검 피해', mod.bladeEdgeScale - 1)}`,
  collectorDream: (s, now, {collected}) => `${bonus('주는 피해', collected * V.collectorDream.damagePer)} · ${bonus('검 회전 속도', collected * V.collectorDream.spinPer)} · ${bonus('이동 속도', collected * V.collectorDream.movePer)}`,
};

export function buffById(buffBar) {
  if (!buffBar) return null;
  if (!Array.isArray(buffBar)) return buffBar;
  const map = {};
  for (let i = 0; i < buffBar.length; i++) {
    const b = buffBar[i];
    if (b && b.kind === 'augment' && b.id) map[b.id] = b;
  }
  return map;
}

export function mergeAugmentStatus(live, buff) {
  if (!buff) return live || '';
  if (live) {
    if (buff.activeRemaining > 0 && !live.includes('남은 ')) {
      return `${live} · 남은 ${formatSeconds(buff.activeRemaining)}`;
    }
    if (buff.cooldownRemaining > 0 && !live.includes('남은 쿨')) {
      return `${live} · 남은 쿨 ${formatSeconds(buff.cooldownRemaining)}`;
    }
    return live;
  }
  const hasStacks = buff.stacks !== null && buff.stacks !== undefined && buff.stacks !== '' && buff.stacks !== 0;
  const stackText = typeof buff.stacks === 'number' ? stacks(buff.stacks) : String(buff.stacks);
  const detail = buff.detail ? String(buff.detail).trim() : '';
  if (buff.activeRemaining > 0) {
    if (detail) return `${detail} · 남은 ${formatSeconds(buff.activeRemaining)}`;
    return hasStacks
      ? `${stackText} · 활성 · 남은 ${formatSeconds(buff.activeRemaining)}`
      : `활성 · 남은 ${formatSeconds(buff.activeRemaining)}`;
  }
  if (buff.cooldownRemaining > 0) {
    return detail
      ? `${detail} · 남은 쿨 ${formatSeconds(buff.cooldownRemaining)}`
      : `남은 쿨 ${formatSeconds(buff.cooldownRemaining)}`;
  }
  if (buff.state === 'active') {
    return detail || (hasStacks ? `${stackText} · 활성` : '활성');
  }
  if (buff.state === 'stack' || hasStacks) {
    return detail || stackText;
  }
  return detail || '준비됨';
}

export default function augmentProgress(player, now) {
  const {skills, augments} = player;
  const mod = modifiers(augments);
  const at = skills.pauseAt ?? now;
  const elapsed = Math.max(0, at - (player.augmentBuffsAt || at));
  const display = {};
  for (const id of new Set(augments)) {
    if (!mod.own[id]) continue;
    const value = player.augmentProgress?.[id];
    const hasServer = Object.prototype.hasOwnProperty.call(serverLabels, id)
      && value !== undefined && value !== null
      && (typeof value === 'object' || Number.isFinite(value));
    if (hasServer) display[id] = serverLabels[id](value, elapsed);
    else if (Object.prototype.hasOwnProperty.call(localLabels, id)) display[id] = localLabels[id](skills, at, mod);
  }
  return display;
}
