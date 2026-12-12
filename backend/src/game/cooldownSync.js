const { playLog } = require('./playLog');

const COOLDOWN_AUG_RE = /cooldown|haste|accel|chrono|warLord|garden|serene|refund|shave|golden|dance|breath|economy|harvest|dud|bloodSpell|chainRush|decoyBlink|slamShatter|slamEcho|slamIgnite|parry|veil|needle|iaido|cross|ghost|sweep/i;

function isQwerSkill(id, rules) {
  return rules.SKILLS.some((s) => s.id === id);
}

function findDef(id, rules) {
  return rules.SKILLS.find((s) => s.id === id) || rules.SPELLS.find((s) => s.id === id) || null;
}

function blinkComboCut(sk, mod, now, V) {
  const own = (mod && mod.own) || {};
  let cut = 1;
  if (own.comboHealBlink && sk && ((sk.hot && sk.hot.left > 0) || (sk.castAt && sk.castAt.heal != null && now - sk.castAt.heal < 10000))) {
    cut *= 1 - V.comboHealBlink.blinkCdCut;
  }
  if (own.comboGhostBlink && sk && sk.castAt && sk.castAt.ghost != null && now - sk.castAt.ghost < 10000) {
    cut *= 1 - V.comboGhostBlink.blinkCdCut;
  }
  return cut;
}

function skillDurationMs(player, mod, id, rules, V) {
  const d = findDef(id, rules);
  const spec = rules.specFor ? rules.specFor(id, player.augments) : null;
  const own = (mod && mod.own) || {};
  const ts = own.timeSplitter && V && V.timeSplitter ? V.timeSplitter.durationScale : 1;
  if (spec) {
    return spec.scarSwing && rules.crossScarDuration ? rules.crossScarDuration(spec.scarSwing) : (spec.duration || 0);
  }
  if (!d) return 0;
  if (id === 'reverse') return own.merryGoRound && V.merryGoRound ? V.merryGoRound.durationMs : (d.duration || 300);
  if (id === 'giant') return Math.round((mod.giantDuration || d.duration || 0) * ts);
  if (id === 'accel') {
    const base = own.whirlwindSaw && V.whirlwindSaw ? V.whirlwindSaw.durationMs : ((d.duration || 0) - (own.tempest && V.tempest ? V.tempest.durationCutMs : 0));
    return Math.round(base * ts);
  }
  if (id === 'twinBlade') {
    const base = Math.max(d.duration || 0, own.bladeDanceCycle && V.bladeDanceCycle ? V.bladeDanceCycle.durationMs : 0) + (own.myriadBladeDance && V.myriadBladeDance ? (V.myriadBladeDance.durationAddMs || 0) : 0);
    return Math.round(base * ts);
  }
  if (id === 'turret') {
    const base = (d.duration || 0) + (mod.turretTwin && V.turretTwin ? V.turretTwin.durationMs : 0) + (own.turretGate && V.turretGate ? V.turretGate.durationMs : 0);
    return Math.round(base * ts * (own.turretRebellion && V.turretRebellion ? V.turretRebellion.durationScale : 1));
  }
  if (id === 'ignite') return (d.duration || 0) + (own.burningWeakness && V.burningWeakness ? Math.round((d.duration || 0) * V.burningWeakness.durationBonus) : 0);
  if (id === 'ghost') return (d.duration || 0) + (own.ghostBreath && V.ghostBreath ? V.ghostBreath.extraMs : 0);
  if (id === 'heal') return (d.duration || 0) + (own.healDurationExtend && V.healDurationExtend ? V.healDurationExtend.extraMs : 0);
  if (id === 'boomerang') return Math.round((d.duration || 0) * (own.homingBoomerang && V.homingBoomerang ? 1 - V.homingBoomerang.speedCut : 1) * (own.boomerangTether && V.boomerangTether ? (V.boomerangTether.durationScale || 1.5) : 1));
  return d.duration || 0;
}

function skillCooldownMs(player, mod, id, rules, V, sk = null, now = 0) {
  const d = findDef(id, rules);
  const spec = rules.specFor ? rules.specFor(id, player.augments) : null;
  const baseCd = (spec ? spec.cooldown : d && d.cooldown) || 0;
  if (!baseCd) return 0;
  const isQ = isQwerSkill(id, rules);
  const specialistCut = mod.originSpecialistSkill === id && V.originSpecialist ? V.originSpecialist.cooldownCut : 0;
  const skillCdMult = mod[`${id}Cooldown`] ?? 1;
  const blinkCut = id === 'blink' ? blinkComboCut(sk, mod, now, V) : 1;
  return baseCd * skillCdMult * blinkCut * (isQ ? mod.hasteCooldown : mod.spellCooldown) * (1 - specialistCut);
}

// Aggregates real-time client cooldown accelerators observable by the server
// (warLord, garden/accelZone, accelLink, ghostSlipstream) so stacked haste does not trip fixed gates.
function effectiveAccelRate(sk, mod, player, now, rules, V) {
  const own = (mod && mod.own) || {};
  const rush = (sk && (sk.cdRushUntil || 0) > now) ? ((V.warLord && V.warLord.rate) || 2) : 1;
  const gardenRate = (sk && (sk.gardenUntil || 0) > now) ? (sk.gardenRate || (V.timeGarden && V.timeGarden.rate) || 1.25) : 1;
  let accelLinkRate = 1;
  if (own.accelLink && sk && sk.castAt && sk.castAt.accel != null) {
    const accelDur = skillDurationMs(player, mod, 'accel', rules, V) || 3000;
    if (now - sk.castAt.accel < accelDur + 1500) {
      accelLinkRate = (V.accelLink && V.accelLink.rate) || 1.25;
    }
  }
  let slipRate = 1;
  if (own.ghostSlipstream && sk && sk.castAt && sk.castAt.ghost != null) {
    const ghostDur = skillDurationMs(player, mod, 'ghost', rules, V) || 6000;
    if (now - sk.castAt.ghost < ghostDur + 500) {
      slipRate = (V.ghostSlipstream && V.ghostSlipstream.cdRate) || 1.4;
    }
  }
  const autoHealRate = (own.healAutoTrigger && sk && (sk.healUntil || 0) > now) ? ((V.healAutoTrigger && V.healAutoTrigger.skillCdRate) || 1.35) : 1;
  const autoFuelRate = (own.bloodFuelEmergencyTransfusion && sk && (sk.bloodFuelUntil || 0) > now) ? ((V.bloodFuelEmergencyTransfusion && V.bloodFuelEmergencyTransfusion.skillCdRate) || 1.35) : 1;
  const autoVeilRate = (own.veilAutoAegis && sk && (sk.veilUntil || 0) > now) ? ((V.veilAutoAegis && V.veilAutoAegis.skillCdRate) || 1.4) : 1;
  return Math.min(6, rush * gardenRate * accelLinkRate * slipRate * autoHealRate * autoFuelRate * autoVeilRate);
}

function computeCooldownGap({ id = null, baseCd, skillCdMult, isQ, mod, sk, player, now, rules, V, hasRefund, charged, specialistCut = 0 }) {
  if (charged) return 0;
  const blinkCut = id === 'blink' ? blinkComboCut(sk, mod, now, V) : 1;
  const fullCd = baseCd * skillCdMult * blinkCut * (isQ ? mod.hasteCooldown : mod.spellCooldown) * (1 - specialistCut);
  if (fullCd <= 0) return 0;
  const own = (mod && mod.own) || {};
  const crossAccelRate = (id === 'crossScar' && own.comboAccelCross && sk && sk.castAt && sk.castAt.accel != null && now - sk.castAt.accel < (skillDurationMs(player, mod, 'accel', rules, V) || 3000) + 1500) ? ((V.comboAccelCross && V.comboAccelCross.crossCdRate) || 1.5) : 1;
  const accelRate = Math.min(6, effectiveAccelRate(sk, mod, player, now, rules, V) * crossAccelRate);
  const baseRatio = hasRefund ? 0.15 : 0.6;
  const relaxedRatio = Math.max(0.1, baseRatio / accelRate);
  const canEndEarly = !id || id === 'boomerang' || (id === 'turret' && (own.xR02 || own.turretBlast || own.turretLeap)) || (id === 'accel' && own.emergencyBrake) || (id === 'iaido' && (own.iaidoCounter || own.sheathStillness));
  const minDur = canEndEarly ? 0 : skillDurationMs(player, mod, id, rules, V);
  return Math.max(Math.min(fullCd, 80), minDur + fullCd * relaxedRatio);
}

function serverCooldownRemaining(state, sk, player, mod, id, now, rules, V) {
  if (!id) return 0;
  let maxLeft = 0;
  const accelRate = effectiveAccelRate(sk, mod, player, now, rules, V);
  const c = sk && sk.charges && sk.charges[id];
  if (c && c.left <= 0 && c.next > now) {
    maxLeft = Math.max(maxLeft, (c.next - now) / accelRate);
  }
  if (sk && sk.castAt && sk.castAt[id] != null) {
    const dur = skillDurationMs(player, mod, id, rules, V);
    const cd = skillCooldownMs(player, mod, id, rules, V, sk, now);
    const estEnd = sk.castAt[id] + dur + cd / accelRate;
    if (estEnd > now) maxLeft = Math.max(maxLeft, estEnd - now);
  }
  if (id === 'slam' && state && state.burstAt && state.burstAt.slam > now) {
    maxLeft = Math.max(maxLeft, state.burstAt.slam - now);
  }
  if (id === 'blink' && state && state.burstAt && state.burstAt.blinkStrike > now) {
    maxLeft = Math.max(maxLeft, state.burstAt.blinkStrike - now);
  }
  return Math.max(0, Math.round(maxLeft));
}

function refillChargesFromTimeline(c, maxCharges, cd, now) {
  if (!c || !maxCharges) return;
  while (c.left < maxCharges && c.next && now >= c.next) {
    c.left++;
    c.next = c.left < maxCharges ? c.next + cd : 0;
  }
}

function shaveServerCooldown(state, sk, player, mod, id, refund, now, rules, V) {
  if (!sk || !id) return;
  const ms = refund && refund.ms ? refund.ms : 0;
  const pct = refund && refund.pct ? refund.pct : 0;
  if (!ms && !pct) return;

  const dur = skillDurationMs(player, mod, id, rules, V);
  const cd = skillCooldownMs(player, mod, id, rules, V, sk, now);
  const d = findDef(id, rules);
  const spec = rules.specFor ? rules.specFor(id, player.augments) : null;
  const maxCharges = (spec && spec.charges) || (d && d.charges) || 0;

  if (sk.castAt && sk.castAt[id] != null) {
    if (pct >= 1) {
      sk.castAt[id] = now - Math.max(dur + cd, 60000);
    } else {
      const left = Math.max(0, sk.castAt[id] + dur + cd - now);
      const cut = ms || left * pct;
      sk.castAt[id] -= cut;
    }
  }

  if (maxCharges && sk.charges && sk.charges[id]) {
    const c = sk.charges[id];
    if (pct >= 1) {
      c.left = maxCharges;
      c.next = 0;
    } else if (c.next) {
      const left = Math.max(0, c.next - now);
      const cut = ms || left * pct;
      c.next -= cut;
      refillChargesFromTimeline(c, maxCharges, cd, now);
    }
  }

  if (state && state.burstAt) {
    if (id === 'slam' && state.burstAt.slam) {
      if (pct >= 1) {
        state.burstAt.slam = 0;
      } else {
        const left = Math.max(0, state.burstAt.slam - now);
        const cut = ms || left * pct;
        state.burstAt.slam = Math.max(0, state.burstAt.slam - cut);
      }
    }
    if (id === 'blink' && state.burstAt.blinkStrike) {
      if (pct >= 1) {
        state.burstAt.blinkStrike = 0;
      } else {
        const left = Math.max(0, state.burstAt.blinkStrike - now);
        const cut = ms || left * pct;
        state.burstAt.blinkStrike = Math.max(0, state.burstAt.blinkStrike - cut);
      }
    }
  }
}

function resetServerCooldown(state, sk, player, mod, id, now, rules, V) {
  shaveServerCooldown(state, sk, player, mod, id, { pct: 1 }, now, rules, V);
  if (sk && sk.free && sk.free[id]) sk.free[id] = false;
}

const AUGMENT_ICD_KEYS = {
  giantCritWave: ['b35giantWave'],
  decoyCritBait: ['b35bait'],
  healKillRefund: ['b35healKill'],
  igniteFlameWave: ['b35flameWave'],
  igniteCauterize: ['b35cauter'],
  bloodFuelCrimsonWave: ['b35crimson'],
  resonanceBell: ['bell'],
  turnEconomy: ['turn'],
  blackHoleTip: ['blackHole'],
  bloodFuelEmergencyTransfusion: ['bloodFuelAuto'],
  ghostAutoPhase: ['ghostAutoPhase', 'ghostAutoHeal'],
  bloodFuelPerpetualEngine: ['perpetualLance'],
  healEternalSpring: ['eternalSpring', 'eternalSpringPassive'],
  exhaustResonanceBreak: ['exhaustResRefund'],
  anomalyDevour: ['devourCloud'],
};

function resetChosenCooldowns(state, sk, player, mod, before, chosenId, now, rules, V, options = {}) {
  if (!player) return;
  const skipAbility = !!options.skipAbility;
  if (!skipAbility) {
    const prevSkills = new Set((before && before.loadout) || []);
    const prevSpells = new Set((before && before.spells) || []);
    const abilities = new Set();
    if (typeof chosenId === 'string' && rules && rules.LEARN_PREFIX && chosenId.startsWith(rules.LEARN_PREFIX)) {
      abilities.add(chosenId.slice(rules.LEARN_PREFIX.length));
    }
    for (const id of player.loadout || []) if (id && !prevSkills.has(id)) abilities.add(id);
    for (const id of player.spells || []) if (id && !prevSpells.has(id)) abilities.add(id);
    for (const id of abilities) {
      resetServerCooldown(state, sk, player, mod, id, now, rules, V);
      if (sk && id === 'parryStance') sk.parryReadyAt = 0;
    }
  }
  const prevCounts = new Map();
  for (const id of (before && before.augments) || []) prevCounts.set(id, (prevCounts.get(id) || 0) + 1);
  const nextCounts = new Map();
  for (const id of player.augments || []) nextCounts.set(id, (nextCounts.get(id) || 0) + 1);
  const chosenAugs = new Set();
  if (chosenId) chosenAugs.add(chosenId);
  for (const [id, count] of nextCounts) if (count > (prevCounts.get(id) || 0)) chosenAugs.add(id);
  for (const augId of chosenAugs) {
    if (sk && sk.icd) {
      sk.icd[augId] = 0;
      const mapped = AUGMENT_ICD_KEYS[augId];
      if (mapped) for (const key of mapped) sk.icd[key] = 0;
    }
    if (sk) {
      if (augId === 'guardianAura' || augId === 'glassCannonApex') { sk.wardAt = 0; sk.wardReady = true; }
      else if (augId === 'overflowingCup') sk.overflowCupAt = 0;
      else if (augId === 'aoeAbsorb') sk.aoeAbsorbAt = 0;
      else if (augId === 'shotBetrayal') sk.betrayAt = 0;
      else if (augId === 'rainbowPrismBlade') sk.prismHealAt = 0;
      else if (augId === 'shieldSatellite') sk.shieldSatCd = 0;
      else if (augId === 'glitchClone') sk.glitchCloneAt = 0;
      else if (augId === 'bloodSpellCast') sk.bloodSpellAt = {};
    }
    if (state) {
      if (augId === 'smite' || augId === 'xD03' || augId === 'judgmentSmite' || augId === 'smiteExecute') state.smiteAt = 0;
      else if (augId === 'riposte' || augId === 'counterRhythm' || augId === 'markedRiposte') state.riposteAt = 0;
    }
  }
}

function collectEquippedIds(player, sk, state, rules) {
  const ids = new Set(rules.validSkills(player.loadout || []));
  for (const sp of player.spells || []) if (sp) ids.add(sp);
  if (sk && sk.castAt) for (const k of Object.keys(sk.castAt)) ids.add(k);
  if (sk && sk.charges) for (const k of Object.keys(sk.charges)) ids.add(k);
  if (state && state.burstAt) {
    if (state.burstAt.slam) ids.add('slam');
    if (state.burstAt.blinkStrike) ids.add('blink');
  }
  return ids;
}

function applyServerRefunds(state, sk, player, mod, now, rules, V) {
  if (!sk) return;
  if (sk.flags && sk.flags.resetAll && !sk._resetAllApplied) {
    sk._resetAllApplied = true;
    const ids = collectEquippedIds(player, sk, state, rules);
    for (const id of ids) resetServerCooldown(state, sk, player, mod, id, now, rules, V);
    sk.lastPassiveReverseAt = -Infinity;
  }
  const refunds = sk.refunds || [];
  for (const r of refunds) {
    if (!r || r._serverApplied) continue;
    r._serverApplied = true;
    if (r.allSkills) {
      for (const sid of rules.validSkills(player.loadout || [])) {
        shaveServerCooldown(state, sk, player, mod, sid, r, now, rules, V);
      }
      if (r.pct >= 1) {
        for (const sp of player.spells || []) {
          if (sp) shaveServerCooldown(state, sk, player, mod, sp, r, now, rules, V);
        }
      }
      continue;
    }
    if (r.longest) {
      let bestId = null;
      let bestLeft = 0;
      for (const sid of rules.validSkills(player.loadout || [])) {
        const left = serverCooldownRemaining(state, sk, player, mod, sid, now, rules, V);
        if (left > bestLeft) {
          bestLeft = left;
          bestId = sid;
        }
      }
      if (bestId) shaveServerCooldown(state, sk, player, mod, bestId, r, now, rules, V);
      continue;
    }
    if (r.id) {
      shaveServerCooldown(state, sk, player, mod, r.id, r, now, rules, V);
    }
  }
}

function rejectCast(state, sk, player, mod, id, gate, readyIn, now, chargesLeft, rules, V) {
  const safeReadyIn = Math.max(0, Math.round(readyIn || 0));
  if (sk) {
    sk.cooldownSync = sk.cooldownSync || [];
    sk.cooldownSync.push({
      id,
      gate,
      readyIn: safeReadyIn,
      ...(chargesLeft !== undefined ? { charges: chargesLeft } : {}),
    });
    const logMap = sk._rejectLogAt || (sk._rejectLogAt = {});
    const logKey = `${id}:${gate}`;
    if (now - (logMap[logKey] || -Infinity) >= 500) {
      logMap[logKey] = now;
      const augIds = (player.augments || [])
        .map((a) => (typeof a === 'string' ? a : a && a.id))
        .filter((aid) => aid && COOLDOWN_AUG_RE.test(aid));
      const rush = (sk.cdRushUntil || 0) > now ? ((V && V.warLord && V.warLord.rate) || 2) : 1;
      const chronoCut = (mod && mod.synergy && mod.synergy.chronomancer >= 6 && (sk.synChronoUntil || 0) > now) ? 0.67 : 1;
      const accelRate = (rules && V) ? effectiveAccelRate(sk, mod, player, now, rules, V) : rush;
      playLog.note(String(player._id), 'castRejected', {
        skill: id,
        gate,
        remainingMs: safeReadyIn,
        augments: augIds,
        cooldownMods: {
          hasteCooldown: mod ? mod.hasteCooldown : 1,
          spellCooldown: mod ? mod.spellCooldown : 1,
          rush,
          chronoCut,
          accelRate,
        },
      }, now);
    }
  }
}

module.exports = {
  isQwerSkill,
  findDef,
  skillDurationMs,
  skillCooldownMs,
  effectiveAccelRate,
  computeCooldownGap,
  serverCooldownRemaining,
  refillChargesFromTimeline,
  shaveServerCooldown,
  resetServerCooldown,
  resetChosenCooldowns,
  collectEquippedIds,
  applyServerRefunds,
  rejectCast,
};
