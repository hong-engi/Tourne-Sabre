const {AUGMENT_VALS: V, giantEvoStacks} = require('../../../frontend/src/gameRules');

const liveCount = (timers, now) => timers?.filter(until => until > now).length || 0;
const readers = {
  persistentAim: ({sk}) => sk.persistCrit || 0,
  risingFervor: ({sk}) => sk.fervorStacks || 0,
  doubleOrNothing: ({sk, now}) => now < sk.donBustUntil
    ? V.doubleOrNothing.bustDamage - 1 : (sk.donWins || 0) * V.doubleOrNothing.damageStep,
  bossPunch: ({sk}) => sk.punch || 0,
  eraserSword: ({sk, now}) => liveCount(sk.erase, now),
  zigzagRun: ({sk, now}) => sk.zigzagBuffs?.filter(buff => buff.until > now).length || 0,
  bloodFuelOverdrive: ({sk, now}) => sk.overdrive?.until > now ? sk.overdrive.stacks : 0,
  parryRage: ({sk, now}) => sk.parryRageUntil > now ? sk.parryRage : 0,
  parryPayback: ({sk}) => sk.parrySaved || 0,
  returnStrike: ({sk}) => sk.returnStrike?.left > 0 ? sk.returnStrike.bonus : 0,
  shockAbsorb: ({sk}) => sk.stored || 0,
  shieldRetort: ({sk, player, now}) => player.shieldUntil > now && player.shield > 0 ? sk.absorbed || 0 : 0,
  dawnForge: ({sk}) => sk.forge || 0,
  damagePiggyBank: ({sk, player, mod, arena, now}) => Math.min(
    V.damagePiggyBank.cap, (sk.piggyPool || 0) * V.damagePiggyBank.share / Math.max(1, arena.skillBase(player, mod, sk, now))
  ),
  sustainedFire: ({sk, now}) => sk.sustain && now - sk.sustain.last <= V.sustainedFire.resetMs
    ? Math.min(V.sustainedFire.max, Math.floor((now - sk.sustain.start) / V.sustainedFire.stepMs) * V.sustainedFire.damage) : 0,
  giantEvolution: ({player}) => giantEvoStacks(player.augments, player.lv, player.giantEvoBase),
  goldSupremacy: ({arena}) => arena.goldSupremacyBonus(),
  shadowLegion: ({sk}) => sk.eliteSouls || 0,
  bloodCraver: ({sk, mod}) => Math.round((sk.cravedLoss || 0) * V.bloodCraver.returnScale * mod.healScale),
  oneShotDuel: ({sk}) => sk.duelWards ?? V.oneShotDuel.wards,
  wispEscort: ({sk}) => sk.wisp?.n ?? V.wispEscort.count,
  smallWin: ({player}) => player.smallWinStacks || 0,
  goldenAge: ({player}) => Math.min(V.goldenAge.max, player.goldenKills || 0),
  anomalyDevour: ({arena, player}) => arena.devourMask(player),
};
const entries = Object.entries(readers);

module.exports = function augmentProgress(arena, player, mod, sk, now) {
  const progress = {};
  const context = {arena, player, mod, sk, now};
  for (const [id, read] of entries) {
    if (mod.own[id]) progress[id] = read(context);
  }
  return progress;
};
