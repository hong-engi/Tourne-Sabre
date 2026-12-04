const {AUGMENT_VALS: V, modifiers} = require('./gameRules');

const number = new Intl.NumberFormat('ko-KR', {maximumFractionDigits: 2});
export const percent = ratio => `${number.format(ratio * 100)}%`;
const bonus = (label, ratio) => `${label} ${ratio > 0 ? '+' : ''}${percent(ratio)}`;
const stacks = count => `${number.format(count)}스택`;
const stackBonus = (label, count, perStack) => bonus(label, count * perStack);
const liveCount = (timers, now) => timers?.filter(until => until > now).length || 0;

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

export default function augmentProgress(player, now) {
  const {skills, augments} = player;
  const mod = modifiers(augments);
  const at = skills.pauseAt ?? now;
  const display = {};
  for (const id of new Set(augments)) {
    if (!mod.own[id]) continue;
    const value = player.augmentProgress?.[id];
    if (Object.prototype.hasOwnProperty.call(serverLabels, id) && Number.isFinite(value)) display[id] = serverLabels[id](value);
    else if (Object.prototype.hasOwnProperty.call(localLabels, id)) display[id] = localLabels[id](skills, at, mod);
  }
  return display;
}
