const playerdb = require('../db/playerdb');
const { playLog } = require('./playLog');
const dpsPractice = require('./dpsPractice');
const cooldownSync = require('./cooldownSync');
const rules = require('../../../frontend/src/gameRules');
const V = rules.AUGMENT_VALS;
const {TUTORIAL_PICKS,TUTORIAL_PHASES} = playerdb;

const spellTimes = new Map();
const gamblerOffers = new WeakMap();
const kit = p => ({ skills: p.loadout, spells: p.spells });
const clampCoord = (v,mode='pve') => Math.max(-rules.worldLimit(mode)+25, Math.min(rules.worldLimit(mode)-25, v));

const wire = v => (typeof v === 'number' && !Number.isInteger(v) ? Math.round(v * 100) / 100 : v);

// 작은 승리 & 생명의 뿌리: permanent max-hp stacks earned during the run.
const grownHp = (p, hpmax) => {
  const stTier = rules.synergyTier(p.augments, 'stacking');
  const stCap = stTier >= 9 ? 2.0 : stTier >= 6 ? 1.3 : 1;
  return Math.round(
    hpmax *
    (1 + (p.smallWinStacks || 0) * rules.AUGMENT_VALS.smallWin.hp) *
    (1 + Math.min(rules.AUGMENT_VALS.healVitalGrowth.maxCap * stCap, (p.healVitalGrowthStacks || 0) * rules.AUGMENT_VALS.healVitalGrowth.maxHpPerCast))
  );
};

function isStealthed(p, now = Date.now()) {
  return Boolean(p && (p.stealthUntil || 0) > now);
}

function playerPublic(p, now = Date.now(), debuffs) {
  if (!p) return null;
  return {
    _id: p._id,
    name: p.name,
    x: wire(p.x),
    y: wire(p.y),
    vx: wire(p.vx),
    vy: wire(p.vy),
    r: p.r,
    sw_angle: wire(p.sw_angle),
    sw_r: p.sw_r,
    sw_w: p.sw_w,
    sw_h: p.sw_h,
    sw_speed: p.sw_speed,
    hp: p.hp,
    hpmax: p.hpmax,
    shieldBreakAt: p.shieldBreakAt,
    lv: p.lv,
    color: p.color,
    mode: p.mode || 'pve',
    bossBuff: (p.bossBuffUntil || 0) > now,
    invulnerable: (p.invulnerableUntil || 0) > now,
    poisoned: (p.poisonUntil || 0) > now,
    ...(debuffs?{debuffs}:{}),
  };
}

function playerRecord(p, debuffs) {
  if (!p) return null;
  return {
    _id: p._id,
    lv: p.lv,
    xp: p.xp || 0,
    hp: p.hp,
    hpmax: p.hpmax,
    shield: p.shield,
    shieldUntil: p.shieldUntil,
    shieldBreakAt: p.shieldBreakAt,
    impactHurtSeq: p.impactHurtSeq || 0,
    reviveUsed: p.reviveUsed,
    tutorial: !!p.tutorial,
    tutorialFinished: !!p.tutorialFinished,
    tutorialDeaths: p.tutorialDeaths || 0,
    ...(p.dps ? { dps: dpsPractice.snapshot(p) } : {}),
    tutorialSpread: p.tutorialSpread || null,
    tutorialWindStep: p.tutorialWindStep || 0,
    invulnerableUntil: p.invulnerableUntil,
    sleepUntil: p.sleepUntil || 0,
    augments: p.augments,
    loadout: p.loadout,
    spells: p.spells,
    originBlessings: p.originBlessings || [],
    originSpecialistSkill: p.originSpecialistSkill || null,
    originReviveUsed: !!p.originReviveUsed,
    focusedSkill: p.focusedSkill,
    skipped: (p.skippedAugments || []).length,
    lostAugments: p.lostAugments || [],
    devoured: p.devoured || [],
    goldenKills: p.goldenKills || 0,
    smallWinStacks: p.smallWinStacks || 0,
    healVitalGrowthStacks: p.healVitalGrowthStacks || 0,
    runShards: p.runShards || 0,
    runWallet: p.runWallet || { shards: 0, seals: 0, essences: 0 },
    equippedSkin: p.equippedSkin || null,
    activeContracts: p.activeContracts || [],
    metaCritBuffUntil: p.metaCritBuffUntil || 0,
    augmentOffer: publicAugmentOffer(p),
    bonusAugments: p.bonusAugments || 0,
    lastAugmentGrant: p.lastAugmentGrant || null,
    mode: p.mode || 'pve',
    difficulty: p.difficulty,
    stealthUntil: p.stealthUntil || 0,
    stealthOrigin: p.stealthOrigin || null,
    pveCooldownUntil: p.pveCooldownUntil || 0,
    pveFreeUntil: p.pveFreeUntil || 0,
    bossBuffUntil: p.bossBuffUntil || 0,
    poisonUntil: p.poisonUntil || 0,
    slowUntil: p.slowUntil || 0,
    slowFactor: p.slowFactor ?? 1,
    ...(debuffs!==undefined?{debuffs}:{}),
    physicsSeq: p.physicsSeq,
    physicsX: p.physicsX,
    physicsY: p.physicsY,
    physicsVx: p.physicsVx,
    physicsVy: p.physicsVy,
    physicsHits: p.physicsHits || [],
  };
}

function damageSync(id, amount, now = Date.now(), brinkUntil = 0, source = '') {
  const p = playerdb.get(id);
  // 로비 배경 영웅은 체력이 줄지 않는다.
  if (!p || p.lobby || isStealthed(p, now)) return undefined;
  let change = rules.resolveDamage(p, Math.max(0, Number(amount) || 0), now, brinkUntil);
  const before = {
    hp: p.hp,
    hpmax: p.hpmax,
    shield: p.shieldUntil > now ? p.shield || 0 : 0,
    reviveUsed: !!p.reviveUsed,
  };
  Object.assign(p, change);
  // 판 끝 결과 화면용: 받은 피해를 원인별로 모으고 마지막으로 쓰러뜨린 원인을 남긴다.
  const lost = Math.max(0, before.hp - p.hp);
  if (lost > 0 && p.meta && p.meta.enabled !== false && p.meta.bloodRallyPct > 0) {
    const sk = p.skillState || (p.skillState = {});
    const cap = Math.round((p.hpmax || 100) * 0.25);
    const add = Math.min(cap, Math.round(lost * p.meta.bloodRallyPct));
    sk.bloodRallyPool = Math.min(cap, (sk.bloodRallyUntil > now ? (sk.bloodRallyPool || 0) : 0) + add);
    sk.bloodRallyMax = Math.max(sk.bloodRallyPool, sk.bloodRallyUntil > now ? (sk.bloodRallyMax || 0) : 0);
    sk.bloodRallyUntil = now + 3000;
  }
  if (lost > 0 && !p.tutorial) {
    const key = String(source || 'unknown');
    p.runTakenBySource = p.runTakenBySource || {};
    p.runTakenBySource[key] = (p.runTakenBySource[key] || 0) + lost;
    if (p.hp <= 0) p.runDeathSource = key;
  }
  if (p.hp < before.hp && !(source && String(source).endsWith(':bleed'))) {
    p.impactHurtSeq = (p.impactHurtSeq || 0) + 1;
  }
  if (change.lastStandTriggeredAt && p.meta && p.meta.enabled) {
    p.metaCritBuffUntil = now + (p.meta.lastStandCritBuffMs || 0);
  }
  if (p.tutorial && !p.tutorialFinished && p.hp <= 0) {
    p.hp = p.hpmax;
    p.tutorialDeaths = (p.tutorialDeaths || 0) + 1;
    p.invulnerableUntil = Math.max(p.invulnerableUntil || 0, now + 2500);
    p.poisonUntil = 0;
    p.slowUntil = 0;
    p.slowFactor = 1;
    change = { ...change, hp: p.hp, tutorialRevived: true };
  }
  if (before.shield > 0 && change.shield === 0) p.shieldBreakAt = now;
  if (p.dps) {
    dpsPractice.add(p.dps, 'damageTaken', before.hp - p.hp);
    if (p.hp <= 0) dpsPractice.finish(p, now, 'death');
  }
  return { before, after: { ...change, hpmax: p.hpmax } };
}

function syncExtras(p) {
  if (!p) return;
  rules.setExtras(p.augments, {
    skipped: (p.skippedAugments || []).length,
    lost: p.lostAugments || [],
    devoured: p.devoured || [],
    goldenKills: p.goldenKills || 0,
    meta: p.meta || null,
    banned: p.bannedAugments || [],
    originBlessings: p.originBlessings || [],
    originSpecialistSkill: p.originSpecialistSkill || null,
  });
}

function startOriginRun(p) {
  if (!p || p.mode === 'pvp' || p.tutorial || p.dps || p.originRollComplete) return p;
  p.originRollComplete = true;
  const result = rules.rollOriginBlessings(p.meta, p.augments || [], kit(p));
  if (!result.blessings.length) return p;
  p.originBlessings = result.blessings;
  if (result?.augment && !p.augments.includes(result.augment)) {
    setAugments(p, [...p.augments, result.augment]);
    p.bonusAugments = (p.bonusAugments || 0) + 1;
  }
  syncExtras(p);
  const hpmax = rules.stats(p.lv, p.augments, p.difficulty).hpmax;
  p.hp += hpmax - p.hpmax;
  p.hpmax = hpmax;
  return p;
}

function originSpecialistOffer(p) {
  if (!p?.originBlessings?.includes('originSpecialist') || p.originSpecialistSkill || (p.loadout || []).length) return null;
  const options = rules.SKILLS
    .filter(skill => rules.isOriginAttackSkill(skill.id, p.meta) && !(p.loadout || []).includes(skill.id))
    .map(skill => rules.LEARN_PREFIX + skill.id)
    .filter(id => rules.offerOptionAvailable(p.augments, kit(p), id));
  if (!options.length) return null;
  const acquisitions = {};
  for (const option of options) acquisitions[option] = option.slice(rules.LEARN_PREFIX.length);
  return {tier:'silver', options, acquisitions, abilityCount:0, skillOnly:true, startSkillChoiceAll:true, originSpecialist:true,
    rerolled:options.map(()=>false), seen:[], boss:false};
}

function ensureOfferSync(id) {
  const p = playerdb.get(id);
  if (!p || p.hp <= 0 || p.mode === 'pvp' || p.augmentOffer) return p;
  const specialistOffer = originSpecialistOffer(p);
  if (specialistOffer) {
    p.augmentOffer = specialistOffer;
    return p;
  }
  if ((p.augments || []).length >= rules.offerCount(p.lv,p.bonusAugments||0)) return p;
  if (p.dps && p.dps.phase !== 'draft') return p;
  syncExtras(p);
  if (p.tutorial && !p.tutorialFinished) {
    const step = p.tutorialPicks || 0;
    const augment = TUTORIAL_PICKS[step];
    if (!augment) return p;
    p.augmentOffer = rules.tutorialOffer(p.augments, kit(p), augment, step + 1, p.tierPity);
    return p;
  }
  // A boss reward is shown before a waiting level reward (AUGMENT_PLAN.md);
  // the level offer it displaced comes back unchanged afterwards.
  const boss = (p.bossOffersPending || 0) > 0;
  if (!boss && p.stashedOffer) {
    const stashed = p.stashedOffer;
    p.stashedOffer = null;
    const loadout = kit(p);
    const sameSize = stashed.abilityCount === rules.kitOf(loadout).length;
    if (sameSize && stashed.options.every(aid=>rules.offerOptionAvailable(p.augments,loadout,aid,stashed.acquisitions?.[aid]))) {
      p.augmentOffer = stashed;
      return p;
    }
  }
  const pityKey = boss ? 'bossPity' : 'tierPity';
  const goldUp = !boss && !p.fateUsed && (p.augments || []).includes('fateScale');
  const prismUp = boss && (p.prismaticOffersPending || 0) > 0;
  const offer = rules.rollOffer(p.augments, Math.random, kit(p), p[pityKey], p.lv || 1, boss, goldUp, prismUp, p.meta);
  if (!offer) {
    if (p.dps) p.dps.phase = 'exhausted';
    return p;
  }
  if (!boss && !offer.skillOnly && !offer.synergyFocusPending && !offer.allSilverSweep && p.meta && p.meta.enabled && (p.meta.fusionIntuitionRank || 0) > 0 && (p.fusionIntuitionCount || 0) < 3) {
    const rank = Math.min(3, Math.floor(p.meta.fusionIntuitionRank || 0));
    const chance = rank === 1 ? 0.10 : rank === 2 ? 0.18 : rank >= 3 ? 0.25 : 0;
    const currentKit = rules.kitOf(kit(p));
    const ownedSet = new Set(p.augments || []);
    const candidates = (rules.COMBOS || []).filter(c =>
      !ownedSet.has(c.id) &&
      !offer.options.includes(c.id) &&
      Array.isArray(c.requiresAll) && c.requiresAll.length > 0 &&
      c.requiresAll.every(reqId => currentKit.includes(reqId)) &&
      rules.available(c, p.augments, kit(p), p.meta, p.bannedAugments || [])
    );
    if (candidates.length > 0 && Math.random() < chance) {
      const combo = candidates[Math.floor(Math.random() * candidates.length)];
      offer.options.push(combo.id);
      if (Array.isArray(offer.rerolled)) offer.rerolled.push(false);
      if (Array.isArray(offer.rerollCount)) offer.rerollCount.push(0);
      offer.fusionSlotId = combo.id;
      p.fusionIntuitionCount = (p.fusionIntuitionCount || 0) + 1;
    }
  }
  if (goldUp && !offer.skillOnly) p.fateUsed = true;
  p.augmentOffer = offer;
  // 시너지 집중 대기 제안은 등급이 아직 없다. 천장은 시너지를 고른 뒤 실제 등급으로 한 번만 센다.
  if (!offer.skillOnly && !offer.synergyFocusPending) p[pityKey] = rules.nextPity(p[pityKey], offer.tier, p.meta);
  return p;
}

function syncSync(body) {
  if (!body) return null;
  const p = playerdb.get(body.id ?? body._id);
  if (!p || p.hp <= 0) return null;
  const drafting = p.dps && ['draft', 'ready', 'exhausted'].includes(p.dps.phase);
  const xp = drafting ? p.xp : Math.max(0, Number(body.xp) || 0);
  const previousLv=p.lv||1;
  const lv = rules.levelForXp(xp);
  const hpmax = grownHp(p, rules.stats(lv, p.augments, p.difficulty, p.mode==='pvp').hpmax);
  const ack = body.physicsAck || {};
  const dx = (p.physicsX || 0) - (Number(ack.x) || 0);
  const dy = (p.physicsY || 0) - (Number(ack.y) || 0);
  const dvx = (p.physicsVx || 0) - (Number(ack.vx) || 0);
  const dvy = (p.physicsVy || 0) - (Number(ack.vy) || 0);
  const x = Number(body.pos?.x ?? NaN);
  const y = Number(body.pos?.y ?? NaN);
  const hasPosition = Number.isFinite(x) && Number.isFinite(y);
  const speedX = Number(body.speed?.x) || 0;
  const speedY = Number(body.speed?.y) || 0;

  if (hasPosition) {
    p.x = clampCoord(x + dx,p.mode);
    p.y = clampCoord(y + dy,p.mode);
  }
  if ((p.augments || []).includes('giantEvolution') && p.giantEvoBase == null) p.giantEvoBase = p.lv || lv;
  p.r = Math.round(25 * rules.modifiers(p.augments).bodyScale * (1 + rules.giantEvoStacks(p.augments, lv, p.giantEvoBase) * rules.AUGMENT_VALS.giantEvolution.size) * 100) / 100;
  p.vx = speedX + dvx / 30;
  p.vy = speedY + dvy / 30;
  p.intentVx = Number.isFinite(body.impactIntent?.x) ? body.impactIntent.x : speedX * 30;
  p.intentVy = Number.isFinite(body.impactIntent?.y) ? body.impactIntent.y : speedY * 30;
  p.sw_angle = body.sw_angle;
  p.sw_r = body.sw_r;
  p.sw_w = body.sw_w;
  p.sw_h = body.sw_h;
  p.sw_speed = body.sw_speed;
  // Keep the drawn position paired with its enemy snapshot, before pending server corrections.
  p.enemyView = hasPosition&&Number.isFinite(body.vt)?{t:body.vt,x:clampCoord(x,p.mode),y:clampCoord(y,p.mode),r:p.r}:null;
  const prevSkillState = p.skillState;
  p.skillState = body.combatState || {};
  if (prevSkillState) {
    if (prevSkillState.bloodRallyUntil) {
      p.skillState.bloodRallyPool = prevSkillState.bloodRallyPool;
      p.skillState.bloodRallyMax = prevSkillState.bloodRallyMax;
      p.skillState.bloodRallyUntil = prevSkillState.bloodRallyUntil;
    }
    if (Array.isArray(prevSkillState.refunds) && prevSkillState.refunds.length) {
      p.skillState.refunds = prevSkillState.refunds;
    }
  }
  if (p.tutorial && !p.tutorialFinished && TUTORIAL_PHASES.has(body.tutorialPhase)) p.tutorialPhase = body.tutorialPhase;
  p.moveScale = Number.isFinite(body.moveScale) ? Math.max(0, Math.min(10, body.moveScale)) : 1;
  // Every PvE player has their own arena, so the augment picker always pauses it,
  // whoever else is online. PvP never opens or pauses for augments.
  dpsPractice.update(p, Date.now());
  p.choosingAugment = p.mode !== 'pvp' && !!body.augmentMenuOpen;
  playLog.setPaused(p._id, p.choosingAugment);
  p.xp = xp;
  p.lv = lv;
  const levelHeal=Math.max(0,lv-previousLv)*Math.round(hpmax*.1);
  p.hp = Math.min(rules.hpCap(hpmax, p.augments), p.hp + Math.max(0, hpmax - p.hpmax)+levelHeal);
  p.hpmax = hpmax;
  return ensureOfferSync(p._id);
}

// A new augments array has no extras until syncExtras runs; keep 성흔 and bans attached right away.
function setAugments(p, list) {
  p.augments = list;
  syncExtras(p);
}

// Pass 성흔 and bans explicitly: callers may hand in a scratch augments list with no extras.
function randomAugmentPool(p, tier, excludeSet) {
  const owned = p.augments || [];
  const k = kit(p);
  return rules.AUGMENTS.filter(a => a.tier === tier && (!excludeSet || !excludeSet.has(a.id)) && rules.available(a, owned, k, p.meta, p.bannedAugments || []));
}

function pickRandomAugment(p, tier, excludeSet) {
  const pool = randomAugmentPool(p, tier, excludeSet);
  if (!pool.length) return null;
  return pool[Math.floor(Math.random() * pool.length)].id;
}

function nextTierUp(tier, meta) {
  const order = ['silver', 'gold', 'prismatic', 'transcendent'];
  const lockTrans = !!(meta && meta.enabled && (!Array.isArray(meta.unlockedTranscendentTrees) || meta.unlockedTranscendentTrees.length === 0 || (meta.lockedTiers && meta.lockedTiers.indexOf('transcendent') >= 0)));
  const maxIdx = lockTrans ? order.indexOf('prismatic') : order.length - 1;
  const idx = order.indexOf(tier);
  return idx >= 0 && idx < maxIdx ? order[idx + 1] : order[maxIdx];
}

function gamblerRoll(offer, meta, luck = 0) {
  const tier = offer.tier || 'silver';
  const gambler = V.gamblerChoice;
  const scale = 1 + Math.max(0, luck || 0);
  return {
    tier,
    boostedTier: tier === 'transcendent' ? tier : nextTierUp(tier, meta),
    boostChance: tier === 'transcendent' ? 0 : Math.min(0.95, (gambler.upChance[tier] || 0) * scale),
    bonusChance: tier === 'transcendent' ? Math.min(0.95, gambler.transcendentBonusChance * scale) : 0,
  };
}

function gamblerOdds(p, offer) {
  const luck = rules.modifiers(p.augments).luck || 0;
  const { tier, boostedTier, boostChance, bonusChance } = gamblerRoll(offer, p.meta, luck);
  const main = {};
  const add = (result, chance) => { main[result] = (main[result] || 0) + chance; };
  const basePool = randomAugmentPool(p, tier);
  if (tier === boostedTier) {
    add(basePool.length ? tier : 'none', 1);
  } else {
    add(basePool.length ? tier : 'none', 1 - boostChance);
    if (boostChance > 0) add(randomAugmentPool(p, boostedTier).length ? boostedTier : 'none', boostChance);
  }
  if (tier !== 'transcendent') return { main };

  // The primary reward is granted before the bonus roll and can change which gold augments qualify.
  const eligibleShare = basePool.length ? basePool.filter(a => {
    const after = { ...p, augments: [...(p.augments || []), a.id] };
    syncExtras(after);
    return randomAugmentPool(after, 'gold').length > 0;
  }).length / basePool.length : Number(randomAugmentPool(p, 'gold').length > 0);
  return { main, bonusGold: bonusChance * eligibleShare };
}

function publicAugmentOffer(p) {
  const offer = p.augmentOffer;
  if (!offer?.options?.includes(rules.GAMBLER_HIDDEN_ID)) return offer;
  const { extraBlades, swordCrit } = rules.modifiers(p.augments);
  const inputs = [p.augments, p.loadout, p.spells, p.meta, p.bannedAugments, p.lostAugments, p.devoured, extraBlades, swordCrit];
  const cached = gamblerOffers.get(offer);
  if (cached && inputs.every((value, index) => value === cached.inputs[index])) return cached.offer;
  const published = { ...offer, gamblerOdds: gamblerOdds(p, offer) };
  gamblerOffers.set(offer, { inputs, offer: published });
  return published;
}

function canChooseOffer(p, augment) {
  const metaArg = p && p.tutorial && !p.tutorialFinished ? rules.META.NOOP_META : undefined;
  return p && p.hp > 0 && rules.canChoose(p.augments, p.lv, augment, p.augmentOffer, p.bonusAugments || 0)
    && rules.offerOptionAvailable(
      p.augments,
      kit(p),
      augment,
      p.augmentOffer.tutorial && rules.AUGMENTS.find(a => a.id === augment)?.learn ? undefined : p.augmentOffer.acquisitions?.[augment],
      metaArg
    );
}

function chooseSync(id, augment) {
  const raw = playerdb.get(id);
  if (raw && raw.mode === 'pvp') {
    throw new Error('PvP 모드에서는 증강을 선택할 수 없습니다. PvE로 전환해 주세요.');
  }
  const p = ensureOfferSync(id);
  if (!canChooseOffer(p, augment)) {
    throw new Error('지금 제시된 증강 중에서 골라 주세요.');
  }
  const prevHpmax = p.hpmax;
  const tutorialChoice = p.tutorial && !p.tutorialFinished;
  if (tutorialChoice && (!p.augmentOffer.tutorial || augment !== TUTORIAL_PICKS[p.tutorialPicks || 0])) {
    throw new Error('튜토리얼에서 안내한 증강을 선택해 주세요.');
  }
  const chosenOffer = p.augmentOffer;
  const ability = p.augmentOffer.acquisitions?.[augment];
  const acquired = ability && rules.acquireAbility(kit(p), p.augments, ability);
  if (!tutorialChoice && !chosenOffer.allSilverSweep) {
    p.skippedAugments = [...new Set([...(p.skippedAugments || []), ...p.augmentOffer.options.filter(aid => aid !== augment && aid !== rules.GAMBLER_HIDDEN_ID && !String(aid).startsWith(rules.LEARN_PREFIX))])];
  }
  const grantAdded = [];
  const grantReplaced = [];
  if (augment === rules.GAMBLER_HIDDEN_ID) {
    const exclude = new Set([rules.GAMBLER_HIDDEN_ID]);
    const luck = rules.modifiers(p.augments).luck || 0;
    const { tier, boostedTier, boostChance, bonusChance } = gamblerRoll(chosenOffer, p.meta, luck);
    const targetTier = tier !== 'transcendent' && Math.random() < boostChance ? boostedTier : tier;
    const first = pickRandomAugment(p, targetTier, exclude);
    if (first) {
      setAugments(p, [...p.augments, first]);
      grantAdded.push(first);
      exclude.add(first);
    }
    if (tier === 'transcendent' && Math.random() < bonusChance) {
      const bonusGold = pickRandomAugment(p, 'gold', exclude);
      if (bonusGold) {
        setAugments(p, [...p.augments, bonusGold]);
        grantAdded.push(bonusGold);
        p.bonusAugments = (p.bonusAugments || 0) + 1;
      }
    }
  } else {
    setAugments(p, [...p.augments, augment]);
  }
  if (acquired) {
    p.loadout = acquired.skills;
    p.spells = acquired.spells;
  }
  if (chosenOffer.allSilverSweep && Array.isArray(chosenOffer.options)) {
    for (const oid of chosenOffer.options) {
      if (oid === augment || oid === rules.GAMBLER_HIDDEN_ID) continue;
      const def = rules.AUGMENTS.find(x => x.id === oid);
      if (!def) continue;
      if (String(oid).startsWith(rules.LEARN_PREFIX)) {
        const abilityId = chosenOffer.acquisitions?.[oid] || oid.slice(rules.LEARN_PREFIX.length);
        const isSkill = rules.SKILLS.some(s => s.id === abilityId);
        const isSpell = rules.SPELLS.some(s => s.id === abilityId);
        if (p.augments.includes(oid) || (p.loadout || []).includes(abilityId) || (p.spells || []).includes(abilityId)) continue;
        if (isSkill && (p.loadout || []).length >= rules.skillCap(p.augments, p.meta)) continue;
        if (isSpell && (p.spells || []).length >= rules.spellCap(p.meta, p.augments)) continue;
        const acq = rules.acquireAbility(kit(p), p.augments, abilityId);
        if (acq) {
          p.loadout = acq.skills;
          p.spells = acq.spells;
        }
        setAugments(p, [...p.augments, oid]);
        p.bonusAugments = (p.bonusAugments || 0) + 1;
        grantAdded.push(oid);
      } else {
        if (rules.rank(p.augments, oid) >= rules.stackMax(def)) continue;
        const acqAbility = chosenOffer.acquisitions?.[oid];
        if (acqAbility) {
          const acq = rules.acquireAbility(kit(p), p.augments, acqAbility);
          if (acq) {
            p.loadout = acq.skills;
            p.spells = acq.spells;
          }
        }
        setAugments(p, [...p.augments, oid]);
        p.bonusAugments = (p.bonusAugments || 0) + 1;
        grantAdded.push(oid);
      }
    }
  }
  if (chosenOffer.fusionSlotId && augment === chosenOffer.fusionSlotId) {
    const combo = (rules.COMBOS || []).find(c => c.id === augment) || rules.AUGMENTS.find(a => a.id === augment);
    if (combo && Array.isArray(combo.requiresAll)) {
      const sk = p.skillState || (p.skillState = {});
      sk.refunds = Array.isArray(sk.refunds) ? sk.refunds : [];
      for (const reqId of combo.requiresAll) {
        sk.refunds.push({ id: reqId, pct: 1 });
        spellTimes.delete(p._id + ':' + reqId);
      }
    }
    p.runWallet = p.runWallet || { shards: 0, seals: 0, essences: 0 };
    p.runWallet.shards = (p.runWallet.shards || 0) + 8;
    p.runShards = p.runWallet.shards;
  }
  if (chosenOffer.originSpecialist && ability && rules.isOriginAttackSkill(ability, p.meta)) {
    p.originSpecialistSkill = ability;
    syncExtras(p);
  }
  if (augment === 'singleFocus') p.focusedSkill = rules.lostSkillOf(p.augments, p.loadout);
  if (augment === 'augmentCopier') {
    for (let i = 0; i < rules.AUGMENT_VALS.augmentCopier.copies; i++) {
      const owned = p.augments;
      const stackable = [...new Set(owned)].filter(aid => {
        const a = rules.AUGMENTS.find(x => x.id === aid);
        return a && rules.stackMax(a) > 1 && rules.rank(owned, aid) < rules.stackMax(a);
      });
      let pick = stackable.length ? stackable[Math.floor(Math.random() * stackable.length)] : null;
      if (!pick) {
        const pool = rules.AUGMENTS.filter(a => a.tier === 'gold' && rules.available(a, owned, kit(p), p.meta, p.bannedAugments || []));
        pick = pool.length ? pool[Math.floor(Math.random() * pool.length)].id : null;
      }
      if (!pick) break;
      setAugments(p, [...owned, pick]);
      p.bonusAugments = (p.bonusAugments || 0) + 1;
    }
  }
  const luck = rules.modifiers(p.augments).luck || 0;
  if (augment === 'mysteryTicket') {
    const v = V.mysteryTicket;
    const pC = Math.min(0.6, v.prismaticChance * (1 + luck));
    const gC = Math.min(0.7, v.goldChance * (1 + luck * 0.5));
    const r = Math.random();
    const tier = r < pC ? 'prismatic' : r < pC + gC ? 'gold' : 'silver';
    const pick = pickRandomAugment(p, tier);
    if (pick) {
      setAugments(p, [...p.augments, pick]);
      p.bonusAugments = (p.bonusAugments || 0) + 1;
      grantAdded.push(pick);
    }
  } else if (augment === 'blackMarketBundle') {
    const v = V.blackMarketBundle;
    const gC = Math.min(0.8, v.goldChance * (1 + luck));
    for (let i = 0; i < v.count; i++) {
      const tier = Math.random() < gC ? 'gold' : 'silver';
      const pick = pickRandomAugment(p, tier);
      if (!pick) break;
      setAugments(p, [...p.augments, pick]);
      p.bonusAugments = (p.bonusAugments || 0) + 1;
      grantAdded.push(pick);
    }
  } else if (augment === 'prismaticPouch') {
    const pick = pickRandomAugment(p, 'prismatic');
    if (pick) {
      setAugments(p, [...p.augments, pick]);
      p.bonusAugments = (p.bonusAugments || 0) + 1;
      grantAdded.push(pick);
    }
  } else if (augment === 'goldenSack') {
    for (let i = 0; i < V.goldenSack.count; i++) {
      const pick = pickRandomAugment(p, 'gold');
      if (!pick) break;
      setAugments(p, [...p.augments, pick]);
      p.bonusAugments = (p.bonusAugments || 0) + 1;
      grantAdded.push(pick);
    }
  } else if (augment === 'forbiddenBox') {
    const pick = pickRandomAugment(p, 'transcendent');
    if (pick) {
      setAugments(p, [...p.augments, pick]);
      p.bonusAugments = (p.bonusAugments || 0) + 1;
      grantAdded.push(pick);
    }
  } else if (augment === 'augmentReforge') {
    const indices = [];
    p.augments.forEach((aid, idx) => {
      if (aid === 'augmentReforge' || String(aid).startsWith(rules.LEARN_PREFIX)) return;
      const a = rules.AUGMENTS.find(x => x.id === aid);
      if (a && a.tier !== 'transcendent') indices.push(idx);
    });
    const picks = [];
    while (picks.length < V.augmentReforge.count && indices.length) {
      picks.push(indices.splice(Math.floor(Math.random() * indices.length), 1)[0]);
    }
    const nextOwned = p.augments.slice();
    for (const idx of picks) {
      const oldId = nextOwned[idx];
      const oldTier = (rules.AUGMENTS.find(x => x.id === oldId) || {}).tier || 'silver';
      const newId = pickRandomAugment({ ...p, augments: nextOwned }, nextTierUp(oldTier, p.meta));
      if (newId) {
        nextOwned[idx] = newId;
        grantReplaced.push(oldId);
        grantAdded.push(newId);
      }
    }
    setAugments(p, nextOwned);
  } else if (augment === 'silverAlchemy') {
    const indices = [];
    p.augments.forEach((aid, idx) => {
      if (String(aid).startsWith(rules.LEARN_PREFIX)) return;
      const a = rules.AUGMENTS.find(x => x.id === aid);
      if (a && a.tier === 'silver') indices.push(idx);
    });
    if (indices.length > 0) {
      const nextOwned = p.augments.slice();
      for (const idx of indices) {
        const oldId = nextOwned[idx];
        const newId = pickRandomAugment({ ...p, augments: nextOwned }, 'gold');
        if (newId) {
          nextOwned[idx] = newId;
          grantReplaced.push(oldId);
          grantAdded.push(newId);
        }
      }
      setAugments(p, nextOwned);
    } else {
      const pick = pickRandomAugment(p, 'prismatic');
      if (pick) {
        setAugments(p, [...p.augments, pick]);
        p.bonusAugments = (p.bonusAugments || 0) + 1;
        grantAdded.push(pick);
      }
    }
  } else if (augment === 'tableFlip') {
    const indices = [];
    p.augments.forEach((aid, idx) => {
      if (aid === 'tableFlip' || String(aid).startsWith(rules.LEARN_PREFIX)) return;
      indices.push(idx);
    });
    const count = Math.round(indices.length * V.tableFlip.ratio);
    const picks = [];
    while (picks.length < count && indices.length) {
      picks.push(indices.splice(Math.floor(Math.random() * indices.length), 1)[0]);
    }
    const nextOwned = p.augments.slice();
    for (const idx of picks) {
      const oldId = nextOwned[idx];
      const oldTier = (rules.AUGMENTS.find(x => x.id === oldId) || {}).tier || 'silver';
      const newId = pickRandomAugment({ ...p, augments: nextOwned }, nextTierUp(oldTier, p.meta), new Set([oldId]));
      if (newId) {
        nextOwned[idx] = newId;
        grantReplaced.push(oldId);
        grantAdded.push(newId);
      }
    }
    setAugments(p, nextOwned);
  }
  if (grantAdded.length || grantReplaced.length) {
    p.lastAugmentGrant = { at: Date.now(), source: augment, added: grantAdded, replaced: grantReplaced };
  }
  p.loadout = rules.learnedSkills(p.loadout, p.augments);
  if (tutorialChoice) p.tutorialPicks = Math.min(TUTORIAL_PICKS.length, (p.tutorialPicks || 0) + 1);
  const hpmax = grownHp(p, rules.stats(p.lv, p.augments, p.difficulty, p.mode==='pvp').hpmax);
  p.hpmax = hpmax;
  if (p.augmentOffer.boss && !(chosenOffer.picksRemaining > 1)) {
    p.bossOffersPending = Math.max(0, (p.bossOffersPending || 0) - 1);
    p.prismaticOffersPending = Math.max(0, (p.prismaticOffersPending || 0) - 1);
  }
  if (augment === 'giantEvolution') p.giantEvoBase = p.lv;
  if (augment === 'bossSummonTicket' && p.mode !== 'pvp') p.pendingBossSummon = true;
  if (chosenOffer.picksRemaining > 1 && !chosenOffer.allSilverSweep && augment !== rules.GAMBLER_HIDDEN_ID) {
    const pickedDef = rules.AUGMENTS.find(a => a.id === augment);
    const conflicts = pickedDef && pickedDef.offerConflicts ? pickedDef.offerConflicts : [];
    const remainingOptions = [];
    const remainingRerolled = [];
    const remainingRerollCount = [];
    const nextAcq = Object.assign({}, chosenOffer.acquisitions);
    delete nextAcq[augment];
    for (let i = 0; i < chosenOffer.options.length; i++) {
      const oid = chosenOffer.options[i];
      if (oid === augment || conflicts.indexOf(oid) >= 0) {
        delete nextAcq[oid];
        continue;
      }
      remainingOptions.push(oid);
      remainingRerolled.push(!!(chosenOffer.rerolled && chosenOffer.rerolled[i]));
      remainingRerollCount.push((chosenOffer.rerollCount && chosenOffer.rerollCount[i]) || 0);
    }
    if (remainingOptions.length > 0) {
      p.bonusAugments = (p.bonusAugments || 0) + 1;
      p.augmentOffer = Object.assign({}, chosenOffer, {
        options: remainingOptions,
        rerolled: remainingRerolled,
        rerollCount: remainingRerollCount,
        acquisitions: nextAcq,
        picksRemaining: chosenOffer.picksRemaining - 1,
      });
    } else {
      p.augmentOffer = null;
    }
  } else {
    p.augmentOffer = null;
  }
  syncExtras(p);
  if (augment === 'riskyGamble') {
    const v = rules.AUGMENT_VALS.riskyGamble;
    p.hp = Math.max(1, Math.round(p.hp * (1 - v.hpCost)));
    p.bonusAugments = (p.bonusAugments || 0) + v.bonusPicks;
  }
  // Glass cannon locks part of the bar; never let a pick kill the player.
  p.hp = Math.max(1, Math.min(rules.hpCap(hpmax, p.augments), p.hp + hpmax - prevHpmax));
  if (p.dps) dpsPractice.completePick(p, augment, ability, chosenOffer);
  return ensureOfferSync(id);
}

function chooseRandomDpsBuild(p) {
  ensureOfferSync(p._id);
  while (p.dps.phase === 'draft') {
    const options = p.augmentOffer?.options.filter(id => canChooseOffer(p, id));
    if (!options?.length) {
      p.dps.phase = 'exhausted';
      break;
    }
    chooseSync(p._id, options[Math.floor(Math.random() * options.length)]);
  }
  p.lastAugmentGrant = null;
}

function grantFieldChoiceSync(id, opts) {
  const p=playerdb.get(id);
  if (!p||p.hp<=0||p.mode!=='pve'||p.augmentOffer||p.dps||p.tutorial) return false;
  const prismatic = !!(opts && (opts.prismatic || opts.minTier === 'prismatic'));
  const offer=rules.rollOffer(p.augments,Math.random,kit(p),p.bossPity,p.lv||1,true,false,prismatic,p.meta,undefined,true);
  if (!offer) return false;
  p.bonusAugments=(p.bonusAugments||0)+1;
  p.augmentOffer={...offer,boss:false};
  return true;
}

function grantBossChoiceSync(id,count=1,prismatic=false) {
  const p=playerdb.get(id);
  if (!p||p.hp<=0||p.mode==='pvp') return null;
  if (p.dps || (p.tutorial && !p.tutorialFinished)) return p;
  p.bonusAugments=(p.bonusAugments||0)+count;
  p.bossOffersPending=(p.bossOffersPending||0)+count;
  if (prismatic) p.prismaticOffersPending=(p.prismaticOffersPending||0)+count;
  if (p.augmentOffer&&!p.augmentOffer.boss) {p.stashedOffer=p.augmentOffer;p.augmentOffer=null;}
  return ensureOfferSync(id);
}

function rerollSync(id, index) {
  const raw = playerdb.get(id);
  if (raw && raw.mode === 'pvp') {
    throw new Error('PvP 모드에서는 증강을 선택할 수 없습니다. PvE로 전환해 주세요.');
  }
  const p = ensureOfferSync(id);
  if (!p || !p.augmentOffer) throw new Error('다시 뽑을 증강이 없습니다.');
  if (p.augmentOffer.tutorial) throw new Error('튜토리얼 증강은 다시 뽑을 수 없습니다.');
  if (p.augmentOffer.startSkillChoiceAll) throw new Error('원하는 스킬을 직접 고르는 선택지는 다시 뽑을 수 없습니다.');
  syncExtras(p);
  const offer = rules.rerollOffer(p.augments, p.augmentOffer, Number(index), Math.random, kit(p), p.meta);
  if (!offer) {
    throw new Error(
      (p.augmentOffer.rerolled || [])[index]
        ? '이 증강은 이미 다시 뽑았습니다.'
        : '바꿔 줄 증강이 남아 있지 않습니다.'
    );
  }
  p.augmentOffer = offer;
  return p;
}

function chooseSynergyFocusSync(id, synergyId) {
  const raw = playerdb.get(id);
  if (raw && raw.mode === 'pvp') throw new Error('PvP 모드에서는 사용할 수 없습니다.');
  const p = ensureOfferSync(id);
  if (!p || !p.augmentOffer || !p.augmentOffer.synergyFocusPending) {
    throw new Error('시너지 집중 선택 상태가 아닙니다.');
  }
  const choices = p.augmentOffer.synergyFocusChoices || [];
  if (choices.indexOf(synergyId) < 0) throw new Error('유효한 시너지가 아닙니다.');
  syncExtras(p);
  const pityKey = p.augmentOffer.boss ? 'bossPity' : 'tierPity';
  const offer = rules.rollOffer(p.augments, Math.random, kit(p), p[pityKey], p.lv || 1, false, false, false, p.meta, synergyId);
  if (!offer) throw new Error('해당 시너지의 증강을 만들 수 없습니다.');
  p.augmentOffer = offer;
  if (!offer.skillOnly) p[pityKey] = rules.nextPity(p[pityKey], offer.tier, p.meta);
  return p;
}

function finishTutorialSync(id) {
  const p = playerdb.get(id);
  if (!p || !p.tutorial) throw new Error('튜토리얼 플레이어를 찾을 수 없습니다.');
  if (p.tutorialFinished) return p;
  if ((p.lv || 1) < 5 || playerdb.tutorialPickCount(p.augments) !== TUTORIAL_PICKS.length) {
    throw new Error('레벨 5에 도달하고 튜토리얼 증강 5개를 선택해 주세요.');
  }
  p.tutorialFinished = true;
  p.augmentOffer = null;
  return p;
}

// Coin revive in a solo run: restores a fallen PvE player to full health with brief invulnerability.
function reviveSync(id, now = Date.now()) {
  const p = playerdb.get(id);
  if (!p || p.mode === 'pvp' || p.dps || p.tutorial) throw new Error('이 판에서는 부활할 수 없습니다.');
  if (!(p.hp <= 0)) throw new Error('쓰러진 상태에서만 부활할 수 있습니다.');
  p.hp = rules.hpCap(p.hpmax, p.augments);
  p.reviveHold = false;
  p.invulnerableUntil = Math.max(p.invulnerableUntil || 0, now + 3000);
  p.poisonUntil = 0;
  p.slowUntil = 0;
  p.slowFactor = 1;
  p.shield = 0;
  p.shieldUntil = 0;
  return p;
}

// The server owns cooldowns for D/F spells whose effects it applies.
function castSpellSync(id, spellId, arena, now = Date.now()) {
  const p = playerdb.get(id);
  const spell = rules.SPELLS.find(s => s.id === spellId);
  if (!p || p.hp <= 0 || !spell || !p.spells?.includes(spellId) ||
      (p.dps && (!dpsPractice.canFight(p, now) || p.choosingAugment))) {
    throw new Error('그 주문을 사용할 수 없습니다.');
  }
  if (isStealthed(p, now)) {
    throw new Error('은신 중에는 스킬을 사용할 수 없습니다.');
  }
  if ((p.sleepUntil || 0) > now) {
    throw new Error('수면 중에는 스킬을 사용할 수 없습니다.');
  }
  const notReady = () => new Error(`${spell.name} 주문이 아직 준비되지 않았습니다.`);
  const state = arena && arena.combatState(String(p._id), p.lv || 1), sk = state && arena.sk(state);
  if (sk) {
    // Gate on the arena's cooldown timeline: it gets the same per-spell cuts, refunds
    // and resets as the client, so a spell the client shows as ready is not rejected.
    const mod = rules.modifiers(p.augments);
    cooldownSync.applyServerRefunds(state, sk, p, mod, now, rules, V);
    const cd = cooldownSync.skillCooldownMs(p, mod, spellId, rules, V);
    if (!arena.noCooldown && cooldownSync.serverCooldownRemaining(state, sk, p, mod, spellId, now, rules, V) > cd * 0.1) throw notReady();
    sk.castAt[spellId] = now;
    // Heal restores over 5s: the arena's skill engine ticks it out.
    arena.castSpell(p, spellId, now);
    return p;
  }
  const key = `${id}|${spellId}`;
  if (now < (spellTimes.get(key) || 0)) throw notReady();
  spellTimes.set(key, now + spell.cooldown * 0.9 * rules.modifiers(p.augments).spellCooldown);
  if (spellTimes.size > 2000) {
    for (const [k, until] of spellTimes) if (until < now) spellTimes.delete(k);
  }
  return p;
}

function applyAttackOutcome(id, result, now = Date.now()) {
  const p = playerdb.get(id);
  if (!p || !result) return null;
  if(result.dashInvulnerableUntil>now)p.invulnerableUntil=Math.max(p.invulnerableUntil||0,result.dashInvulnerableUntil);
  // 불사: once the 5s invulnerability ends, restore 30% max health.
  if (p.reviveHealAt && now >= p.reviveHealAt) {
    if (p.hp > 0) result.heal = (result.heal || 0) + Math.round((p.hpmax || 100) * V.immortal.heal * rules.modifiers(p.augments).healScale);
    p.reviveHealAt = 0;
  }
  if (result.heal && p.hp > 0) {
    const cap = rules.hpCap(p.hpmax, p.augments);
    const over = Math.max(0, p.hp + result.heal - cap);
    const wasFull = p.hp >= cap;
    p.hp = Math.min(cap, p.hp + result.heal);
    // 초과 회복 저장: a heal taken at full health turns partly into a shield.
    if (wasFull && rules.modifiers(p.augments).own.overhealShield) {
      const oMod = rules.modifiers(p.augments), v = V.overhealShield, active = p.shieldUntil > now ? p.shield || 0 : 0;
      p.shield = Math.max(active, Math.min(Math.round((p.hpmax || 100) * v.cap * (oMod.stackCapMult || 1)), active + Math.round(result.heal * v.share * (1 + (oMod.stackRate || 0)))));
      p.shieldUntil = Math.max(p.shieldUntil || 0, now + v.durationMs);
    }
    // 흡혈 군주: half of overheal becomes a shield (stacking up to 12% max HP).
    const lordMod = over > 0 ? rules.modifiers(p.augments) : null;
    if (lordMod && lordMod.vampLord) {
      const bonus = Math.round(over * V.vampLord.shieldShare);
      if (bonus > 0) {
        const active = p.shieldUntil > now ? p.shield || 0 : 0;
        const maxOver = Math.round((p.hpmax || 100) * V.vampLord.shieldCap);
        p.shield = Math.max(active, Math.min(maxOver, active + bonus));
        p.shieldUntil = Math.max(p.shieldUntil || 0, now + 86400000);
        const spilled = bonus - Math.max(0, p.shield - active);
        if (spilled > 0 && lordMod.own.overflowingCup) p.overflowPool = Math.min((p.overflowPool || 0) + spilled, (p.hpmax || 100) * 10);
      }
    }
  }
  // Expansion skills: blood costs never kill; shields keep the larger value
  // (60% max health cap), refills add onto the current shield.
  if (result.hpCost && p.hp > 0) {
    p.hp = Math.max(1, p.hp - result.hpCost);
  }
  if ((result.shield || result.shieldAdd) && p.hp > 0) {
    const active = p.shieldUntil > now ? p.shield || 0 : 0;
    const cap = Math.round((p.hpmax || 100) * (result.shieldCap || 0.6));
    p.shield = Math.min(cap, Math.max(active, result.shield || 0) + (result.shieldAdd || 0));
    p.shieldUntil = Math.max(p.shieldUntil || 0, now + (result.shieldMs || (active ? 0 : 2000)));
  }
  if (result.shieldGained) {
    // Spoils stacks up to 20% max health but never shrinks a bigger shield (barrier).
    const active = p.shieldUntil > now ? p.shield || 0 : 0;
    const sMod = rules.modifiers(p.augments);
    const spoilsMax = V.spoils.max * (sMod.stackCapMult || 1) + (sMod.own.devourShield ? V.devourShield.shieldCapBonus : 0);
    p.shield = Math.max(active, Math.min(Math.round((p.hpmax || 100) * spoilsMax), active + result.shieldGained));
    p.shieldUntil = Math.max(p.shieldUntil || 0, now + V.spoils.ms);
  }
  return p;
}

function applyBossKillReward(id, now = Date.now()) {
  const p = playerdb.get(id);
  if (!p || p.hp <= 0) return null;
  const cap = rules.hpCap(p.hpmax, p.augments), missing = Math.max(0, cap - p.hp);
  p.hp = Math.min(cap, p.hp + Math.round(missing * 0.5));
  const bonus = Math.round((p.hpmax || 100) * 0.5);
  const activeShield = p.shieldUntil > now ? p.shield || 0 : 0;
  p.shield = Math.max(activeShield, bonus);
  p.shieldUntil = Math.max(p.shieldUntil || 0, now + rules.BOSS_SHIELD_MS);
  p.bossBuffUntil = Math.max(p.bossBuffUntil || 0, now + rules.BOSS_BUFF_MS);
  p.pveFreeUntil = Math.max(p.pveFreeUntil || 0, now + rules.BOSS_PVE_FREE_MS);
  return p;
}

function clearTimers() {
  spellTimes.clear();
}

// Async wrappers keep existing callers (.then / await) 100% compatible.
async function damage(id, amount, now = Date.now()) { return damageSync(id, amount, now); }
async function sync(body) { return syncSync(body); }
async function ensureOffer(id) { return ensureOfferSync(id); }
async function choose(id, augment) { return chooseSync(id, augment); }
async function reroll(id, index) { return rerollSync(id, index); }
async function castSpell(id, spellId, arena) { return castSpellSync(id, spellId, arena); }

module.exports = {
  damage,
  damageSync,
  sync,
  syncSync,
  choose,
  chooseSync,
  chooseRandomDpsBuild,
  grantBossChoiceSync,
  grantFieldChoiceSync,
  reroll,
  rerollSync,
  chooseSynergyFocusSync,
  ensureOffer,
  ensureOfferSync,
  startOriginRun,
  castSpell,
  castSpellSync,
  applyAttackOutcome,
  applyBossKillReward,
  finishTutorialSync,
  reviveSync,
  isStealthed,
  playerPublic,
  playerRecord,
  clearTimers,
};
