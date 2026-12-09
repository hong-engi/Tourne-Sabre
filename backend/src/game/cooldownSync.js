const { playLog } = require('./playLog');

const COOLDOWN_AUG_RE = /cooldown|haste|accel|chrono|warLord|garden|serene|refund|shave|golden|dance|breath|economy|harvest|dud|bloodSpell|chainRush|decoyBlink|slamShatter|slamEcho|slamIgnite|parry|veil|needle|iaido|cross|ghost|sweep/i;

function isQwerSkill(id, rules) {
  return rules.SKILLS.some((s) => s.id === id);
}

function findDef(id, rules) {
  return rules.SKILLS.find((s) => s.id === id) || rules.SPELLS.find((s) => s.id === id) || null;
}

function skillCooldownMs(player, mod, id, rules, V) {
  const d = findDef(id, rules);
  const spec = rules.specFor ? rules.specFor(id, player.augments) : null;
  const baseCd = (spec ? spec.cooldown : d && d.cooldown) || 0;
  if (!baseCd) return 0;
  const isQ = isQwerSkill(id, rules);
  const specialistCut = mod.originSpecialistSkill === id && V.originSpecialist ? V.originSpecialist.cooldownCut : 0;
  const skillCdMult = mod[`${id}Cooldown`] ?? 1;
  return baseCd * skillCdMult * (isQ ? mod.hasteCooldown : mod.spellCooldown) * (1 - specialistCut);
}

// Aggregates real-time client cooldown accelerators observable by the server
// (warLord, garden/accelZone, accelLink) so stacked haste does not trip fixed gates.
function effectiveAccelRate(sk, mod, player, now, rules, V) {
  const own = (mod && mod.own) || {};
  const rush = (sk && (sk.cdRushUntil || 0) > now) ? ((V.warLord && V.warLord.rate) || 2) : 1;
  const gardenRate = (sk && (sk.gardenUntil || 0) > now) ? (sk.gardenRate || (V.timeGarden && V.timeGarden.rate) || 1.25) : 1;
  let accelLinkRate = 1;
  if (own.accelLink && sk && sk.castAt && sk.castAt.accel != null) {
    const accelSpec = rules.specFor ? rules.specFor('accel', player.augments) : null;
    const accelDef = findDef('accel', rules);
    const accelDur = (accelSpec && accelSpec.duration) || (accelDef && accelDef.duration) || 3000;
    if (now - sk.castAt.accel < accelDur + 1500) {
      accelLinkRate = (V.accelLink && V.accelLink.rate) || 1.5;
    }
  }
  return Math.min(6, rush * gardenRate * accelLinkRate);
}

function computeCooldownGap({ baseCd, skillCdMult, isQ, mod, sk, player, now, rules, V, hasRefund, charged, specialistCut = 0 }) {
  if (charged) return 0;
  const chronoCut = (mod.synergy && mod.synergy.chronomancer >= 6 && (sk.synChronoUntil || 0) > now) ? 0.67 : 1;
  const fullCd = baseCd * skillCdMult * (isQ ? mod.hasteCooldown : mod.spellCooldown) * (1 - specialistCut) * chronoCut;
  if (fullCd <= 0) return 0;
  const accelRate = effectiveAccelRate(sk, mod, player, now, rules, V);
  const baseRatio = hasRefund ? 0.15 : 0.6;
  const relaxedRatio = Math.max(0.1, baseRatio / accelRate);
  return Math.max(Math.min(fullCd, 80), fullCd * relaxedRatio);
}

function serverCooldownRemaining(state, sk, player, mod, id, now, rules, V) {
  if (!id) return 0;
  let maxLeft = 0;
  const c = sk && sk.charges && sk.charges[id];
  if (c && c.left <= 0 && c.next > now) {
    maxLeft = Math.max(maxLeft, c.next - now);
  }
  if (sk && sk.castAt && sk.castAt[id] != null) {
    const cd = skillCooldownMs(player, mod, id, rules, V);
    const chronoCut = (mod.synergy && mod.synergy.chronomancer >= 6 && (sk.synChronoUntil || 0) > now) ? 0.67 : 1;
    const accelRate = effectiveAccelRate(sk, mod, player, now, rules, V);
    const estEnd = sk.castAt[id] + (cd * chronoCut) / accelRate;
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

  const cd = skillCooldownMs(player, mod, id, rules, V);
  const d = findDef(id, rules);
  const spec = rules.specFor ? rules.specFor(id, player.augments) : null;
  const maxCharges = (spec && spec.charges) || (d && d.charges) || 0;

  if (sk.castAt && sk.castAt[id] != null) {
    if (pct >= 1) {
      sk.castAt[id] = now - Math.max(cd, 60000);
    } else {
      const left = Math.max(0, sk.castAt[id] + cd - now);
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
  skillCooldownMs,
  effectiveAccelRate,
  computeCooldownGap,
  serverCooldownRemaining,
  refillChargesFromTimeline,
  shaveServerCooldown,
  resetServerCooldown,
  applyServerRefunds,
  rejectCast,
};
