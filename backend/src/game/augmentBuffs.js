const {AUGMENT_VALS: V, giantEvoStacks} = require('../../../frontend/src/gameRules');

const liveCount = (timers, now) => (Array.isArray(timers) ? timers.filter(until => until > now).length : 0);
const shortNum = n => {
  const v = Math.round(n || 0);
  if (v >= 10000) return `${Math.round(v / 1000)}k`;
  if (v >= 1000) return `${(v / 1000).toFixed(1)}k`;
  return v;
};
const bitCount = mask => {
  let n = mask | 0, c = 0;
  while (n) { n &= n - 1; c++; }
  return c;
};

function makeBuff(id, opts) {
  const activeRemaining = Math.max(0, Math.round(opts.activeRemaining || 0));
  const duration = Math.max(0, Math.round(opts.duration || 0));
  const cooldownRemaining = activeRemaining > 0 ? 0 : Math.max(0, Math.round(opts.cooldownRemaining || 0));
  const cooldown = Math.max(0, Math.round(opts.cooldown || 0));
  const stacks = opts.stacks === undefined ? null : opts.stacks;
  let state = opts.state;
  if (!state) {
    if (activeRemaining > 0) state = 'active';
    else if (cooldownRemaining > 0) state = 'cooldown';
    else if (stacks !== null && stacks !== '' && stacks !== 0) state = 'stack';
    else state = 'ready';
  }
  return {
    id,
    kind: 'augment',
    state,
    activeRemaining,
    duration,
    cooldownRemaining,
    cooldown,
    stacks,
    detail: opts.detail || null,
  };
}

const cdAt = (nextAt, cd, now, extra = {}) => makeBuff(extra.id, {
  cooldownRemaining: (nextAt || 0) - now,
  cooldown: cd,
  activeRemaining: extra.activeRemaining || 0,
  duration: extra.duration || 0,
  stacks: extra.stacks,
  state: extra.state,
  detail: extra.detail,
});

const cycleBuff = (id, now, intervalMs, activeMs, activeFirst = true, detailActive = null) => {
  const phase = ((now % intervalMs) + intervalMs) % intervalMs;
  if (activeFirst) {
    if (phase < activeMs) {
      return makeBuff(id, {activeRemaining: activeMs - phase, duration: activeMs, detail: detailActive});
    }
    return makeBuff(id, {cooldownRemaining: intervalMs - phase, cooldown: Math.max(1, intervalMs - activeMs)});
  }
  const waitMs = Math.max(1, intervalMs - activeMs);
  if (phase < waitMs) {
    return makeBuff(id, {cooldownRemaining: waitMs - phase, cooldown: waitMs});
  }
  return makeBuff(id, {activeRemaining: intervalMs - phase, duration: activeMs, detail: detailActive});
};

// Phase 1: 전용 픽셀 아이콘을 보유한 증강 84종 중 서버 측 상태 수집기
const readers = {
  // --- 쿨타임 단독 ---
  bloodShield: ({sk, now}) => cdAt(sk.icd?.bloodShield, V.bloodShield.intervalMs, now, {id: 'bloodShield'}),
  bloodStorm: ({sk, now}) => cdAt(sk.icd?.bloodStorm, V.bloodStorm.intervalMs, now, {id: 'bloodStorm'}),
  bossRush: ({sk, now}) => cdAt(sk.icd?.bossRush, V.bossRush.intervalMs, now, {id: 'bossRush'}),
  cloneSwap: ({sk, now}) => cdAt(sk.icd?.cloneSwap, V.cloneSwap.cooldownMs, now, {id: 'cloneSwap'}),
  contactCounterBlade: ({sk, now}) => cdAt(sk.icd?.contactCounterBlade, V.contactCounterBlade.intervalMs, now, {id: 'contactCounterBlade'}),
  deathDomino: ({sk, now}) => cdAt(sk.icd?.domino, V.deathDomino.intervalMs, now, {id: 'deathDomino'}),
  discoBall: ({sk, now}) => cdAt(sk.icd?.discoBall, V.discoBall.intervalMs, now, {id: 'discoBall'}),
  doom: ({sk, now}) => cdAt(sk.icd?.doom, V.doom.intervalMs, now, {id: 'doom'}),
  dragonBreath: ({sk, now}) => cdAt(sk.icd?.dragonBreath, V.dragonBreath.intervalMs, now, {id: 'dragonBreath'}),
  elasticArm: ({sk, now}) => cdAt(sk.icd?.elasticArm, V.elasticArm.intervalMs, now, {id: 'elasticArm'}),
  elementalist: ({sk, now}) => cdAt(sk.icd?.elementalist, V.elementalist.intervalMs, now, {id: 'elementalist'}),
  elementReverse: ({sk, now}) => cdAt(sk.icd?.elementReverse, V.elementReverse.intervalMs, now, {id: 'elementReverse'}),
  glance: ({sk, now}) => cdAt(sk.icd?.glance, V.glance.intervalMs, now, {id: 'glance'}),
  gravityFlip: ({sk, now}) => cdAt(sk.icd?.gravityFlip, V.gravityFlip.intervalMs, now, {id: 'gravityFlip'}),
  hpSwap: ({sk, now}) => cdAt(sk.icd?.hpSwap, V.hpSwap.intervalMs, now, {id: 'hpSwap'}),
  lightspeedSlash: ({sk, now}) => cdAt(sk.icd?.lightspeedSlash, V.lightspeedSlash.intervalMs, now, {id: 'lightspeedSlash'}),
  oneStrikeKill: ({sk, now}) => cdAt(sk.icd?.oneStrikeKill, V.oneStrikeKill.intervalMs, now, {id: 'oneStrikeKill'}),
  scarCollector: ({sk, now}) => cdAt(sk.icd?.scar, V.scarCollector.intervalMs, now, {id: 'scarCollector'}),
  scratchTicket: ({sk, now}) => cdAt(sk.icd?.scratchTicket, V.scratchTicket.intervalMs, now, {id: 'scratchTicket'}),
  selfDestruct: ({sk, now}) => cdAt(sk.icd?.selfDestruct, V.selfDestruct.intervalMs, now, {id: 'selfDestruct'}),
  skillCopier: ({sk, now}) => cdAt(sk.icd?.skillCopier, V.skillCopier.intervalMs, now, {id: 'skillCopier'}),
  skillRoulette: ({sk, now}) => cdAt(sk.icd?.skillRoulette, V.skillRoulette.intervalMs, now, {id: 'skillRoulette'}),
  smite: ({state, now}) => cdAt(state.smiteAt, V.smite.intervalMs, now, {id: 'smite'}),
  spellSwapper: ({sk, now}) => cdAt(sk.icd?.spellSwapper, V.spellSwapper.intervalMs, now, {id: 'spellSwapper'}),
  suicideSatellite: ({sk, now}) => cdAt(sk.icd?.suicideSatellite, V.suicideSatellite.intervalMs, now, {id: 'suicideSatellite'}),
  wildCardSpell: ({sk, now}) => cdAt(sk.icd?.wildCardSpell, V.wildCardSpell.intervalMs, now, {id: 'wildCardSpell'}),

  // --- 쿨타임 + 지속시간 ---
  bewildered: ({sk, now}) => cdAt(sk.icd?.bewildered, V.bewildered.intervalMs, now, {id: 'bewildered'}),
  blindRoulette: ({sk, now}) => cdAt(sk.icd?.blindRoulette, V.blindRoulette.intervalMs, now, {
    id: 'blindRoulette',
    activeRemaining: (sk.blindHealRegen?.until || 0) - now,
    duration: V.blindRoulette.healMs,
  }),
  bossTransform: ({sk, now}) => cdAt(sk.icd?.bossTransform, V.bossTransform.intervalMs, now, {
    id: 'bossTransform',
    activeRemaining: (sk.bossFormUntil || 0) - now,
    duration: V.bossTransform.durationMs,
  }),
  brinkRoar: ({sk, now}) => cdAt(sk.roarAt, V.brinkRoar.cooldownMs, now, {
    id: 'brinkRoar',
    activeRemaining: (sk.roarUntil || 0) - now,
    duration: V.brinkRoar.durationMs,
  }),
  casinoRoyale: ({sk, now}) => cdAt(sk.icd?.casinoRoyale, V.casinoRoyale.intervalMs, now, {
    id: 'casinoRoyale',
    activeRemaining: (sk.casino?.until || 0) - now,
    duration: V.casinoRoyale.durationMs,
  }),
  chaosBlade: ({sk, now}) => cdAt(sk.icd?.chaosBlade, V.chaosBlade.intervalMs, now, {
    id: 'chaosBlade',
    activeRemaining: (sk.chaosUntil || 0) - now,
    duration: V.chaosBlade.durationMs,
  }),
  comboMaster: ({sk, now}) => cdAt(sk.icd?.comboMaster, V.comboMaster.intervalMs, now, {id: 'comboMaster'}),
  doomRoulette: ({sk, now}) => cdAt(sk.icd?.doomRoulette, V.doomRoulette.intervalMs, now, {
    id: 'doomRoulette',
    activeRemaining: (sk.frenzyUntil || 0) - now,
    duration: V.doomRoulette.frenzyMs,
  }),
  fateFloorRoulette: ({sk, now}) => cdAt(sk.icd?.fateFloorRoulette, V.fateFloorRoulette.intervalMs, now, {id: 'fateFloorRoulette'}),
  floorDrawing: ({sk, now}) => cdAt(sk.icd?.floorDrawing, V.floorDrawing.intervalMs, now, {id: 'floorDrawing'}),
  galeResonance: ({sk, now}) => cdAt(sk.icd?.galeResonance, V.galeResonance.icdMs, now, {id: 'galeResonance'}),
  goldenCoinFlip: ({sk, now}) => cdAt(sk.icd?.goldenCoinFlip, V.goldenCoinFlip.intervalMs, now, {
    id: 'goldenCoinFlip',
    activeRemaining: (sk.goldCoin?.until || 0) - now,
    duration: V.goldenCoinFlip.durationMs,
  }),
  gravityToy: ({sk, now}) => cdAt(sk.icd?.gravityToy, V.gravityToy.intervalMs, now, {
    id: 'gravityToy',
    activeRemaining: (sk.gravToy?.until || 0) - now,
    duration: V.gravityToy.durationMs,
  }),
  jackpotOverdrive: ({sk, now}) => cdAt(sk.jackpotFeverCdAt, V.jackpotOverdrive.feverCooldownMs, now, {
    id: 'jackpotOverdrive',
    activeRemaining: (sk.jackpotFeverUntil || 0) - now,
    duration: V.jackpotOverdrive.feverMs,
  }),
  mirrorRoom: ({sk, now}) => cdAt(sk.icd?.mirrorRoom, V.mirrorRoom.intervalMs, now, {
    id: 'mirrorRoom',
    activeRemaining: (sk.mirrorUntil || 0) - now,
    duration: V.mirrorRoom.durationMs,
  }),
  nearMiss: ({sk, now}) => cdAt(sk.icd?.nearMiss, V.nearMiss.intervalMs, now, {id: 'nearMiss'}),
  nebula: ({sk, now}) => cdAt(sk.icd?.nebula, V.nebula.intervalMs, now, {
    id: 'nebula',
    activeRemaining: (sk.nebulaUntil || 0) - now,
    duration: V.nebula.durationMs,
  }),
  powerZone: ({sk, now}) => cdAt(sk.icd?.powerZone, V.powerZone.intervalMs, now, {id: 'powerZone'}),
  randomAugmentTrial: ({sk, now}) => cdAt(sk.icd?.randomAugmentTrial, V.randomAugmentTrial.intervalMs, now, {
    id: 'randomAugmentTrial',
    activeRemaining: (sk.trial?.until || 0) - now,
    duration: V.randomAugmentTrial.durationMs,
  }),
  ringMiniGame: ({sk, now}) => cdAt(sk.icd?.ringMiniGame, V.ringMiniGame.intervalMs, now, {id: 'ringMiniGame'}),
  soulBond: ({sk, now}) => cdAt(sk.icd?.soulBond, V.soulBond.intervalMs, now, {
    id: 'soulBond',
    activeRemaining: (sk.soul?.until || 0) - now,
    duration: 4000,
  }),
  tightrope: ({sk, now}) => cdAt(sk.icd?.tightrope, V.tightrope.intervalMs, now, {id: 'tightrope'}),
  timeLoop: ({sk, now}) => cdAt(sk.m17?.loopCd, V.timeLoop.intervalMs, now, {
    id: 'timeLoop',
    activeRemaining: sk.m17?.loop ? (sk.m17.loop.at || 0) - now : 0,
    duration: V.timeLoop.windowMs,
  }),
  timeStop: ({sk, now}) => cdAt(sk.icd?.timeStop, V.timeStop.intervalMs, now, {
    id: 'timeStop',
    activeRemaining: (sk.stopUntil || 0) - now,
    duration: V.timeStop.durationMs,
  }),
  toughen: ({sk, now}) => cdAt(sk.icd?.toughen, V.toughen.intervalMs, now, {
    id: 'toughen',
    activeRemaining: (sk.toughUntil || 0) - now,
    duration: V.toughen.durationMs,
  }),
  unlimitedBladeWorks: ({sk, now}) => cdAt(sk.icd?.unlimitedBladeWorks, V.unlimitedBladeWorks.intervalMs, now, {
    id: 'unlimitedBladeWorks',
    activeRemaining: (sk.ubw29?.until || 0) - now,
    duration: V.unlimitedBladeWorks.durationMs,
  }),

  // --- 주기 기반 발동 ---
  bladeWalk: ({now}) => cycleBuff('bladeWalk', now, V.bladeWalk.intervalMs, V.bladeWalk.durationMs, true, '검의 산책 발동 중'),
  borrowedPower: ({now}) => cycleBuff('borrowedPower', now, V.borrowedPower.intervalMs, V.borrowedPower.penaltyMs, false, '약화 구간'),
  bowlingBall: ({now}) => cycleBuff('bowlingBall', now, V.bowlingBall.intervalMs, V.bowlingBall.durationMs, true, '볼링공 변신 중'),
  endlessScabbard: ({now}) => cycleBuff('endlessScabbard', now, V.endlessScabbard.intervalMs, V.endlessScabbard.durationMs, true, '황금 검 발동 중'),
  savedMana: ({now}) => cycleBuff('savedMana', now, V.savedMana.cycleMs, V.savedMana.buffMs, false, '저축된 마나 해방 중'),
  sheath: ({now}) => cycleBuff('sheath', now, V.sheath.cycleMs, V.sheath.shieldMs, false, '검집 보호막 활성'),
  swordChorus: ({now}) => cycleBuff('swordChorus', now, V.swordChorus.intervalMs, V.swordChorus.durationMs, true, '합체 검 발동 중'),
  windupClockBlade: ({now}) => cycleBuff('windupClockBlade', now, V.windupClockBlade.intervalMs, V.windupClockBlade.fastMs, true, '태엽 가속 중'),
  workshopHeart: ({now}) => cycleBuff('workshopHeart', now, V.workshopHeart.intervalMs, V.workshopHeart.durationMs, true, '공방 인형 활성'),

  // --- 스택 / 충전 / 준비 / 복합 ---
  balance: ({sk, now}) => cdAt(sk.icd?.balance, V.balance.intervalMs, now, {
    id: 'balance',
    state: sk.balanceReady ? 'active' : undefined,
    detail: sk.balanceReady ? '무게 중심 준비됨' : null,
  }),
  glassCannonApex: ({sk, now}) => cdAt(sk.wardAt, V.glassCannonApex.wardIntervalMs, now, {
    id: 'glassCannonApex',
    state: sk.wardReady ? 'active' : undefined,
    detail: sk.wardReady ? '1회 방어막 준비됨' : null,
  }),
  dawnForge: ({sk, now}) => cdAt(sk.icd?.dawnForge, V.dawnForge.intervalMs, now, {
    id: 'dawnForge',
    stacks: sk.forge || 0,
    detail: `단조 ${sk.forge || 0}스택`,
  }),
  doubleOrNothing: ({sk, now}) => {
    const bustRem = (sk.donBustUntil || 0) - now;
    const wins = sk.donWins || 0;
    return cdAt(sk.icd?.doubleOrNothing, V.doubleOrNothing.intervalMs, now, {
      id: 'doubleOrNothing',
      activeRemaining: bustRem > 0 ? bustRem : 0,
      duration: V.doubleOrNothing.intervalMs,
      stacks: bustRem > 0 ? '!' : wins,
      detail: bustRem > 0 ? '실패 페널티 적용 중' : `연승 ${wins}회`,
    });
  },
  eraserSword: ({sk, now}) => {
    const n = liveCount(sk.erase, now);
    const maxUntil = Array.isArray(sk.erase) ? Math.max(0, ...sk.erase) : 0;
    return makeBuff('eraserSword', {
      activeRemaining: maxUntil > now ? maxUntil - now : 0,
      duration: V.eraserSword.durationMs,
      stacks: n,
      detail: `지우개 ${n}스택`,
    });
  },
  endlessDance: ({sk}) => {
    const step = sk.rot?.endlessDance || 0;
    return makeBuff('endlessDance', {stacks: step, detail: `검무 ${step}단계`});
  },
  fourBreaths: ({sk}) => {
    const step = sk.rot?.fourBreaths || 0;
    return makeBuff('fourBreaths', {stacks: step, detail: `호흡 ${step}단계`});
  },
  reverseChainReset: ({sk}) => {
    const step = sk.rot?.reverseChainReset || 0;
    return makeBuff('reverseChainReset', {stacks: step, detail: `역순 연쇄 ${step}단계`});
  },
  grudge: ({sk, now}) => {
    const g = sk.grudge;
    const rem = g && g.until > now ? g.until - now : 0;
    const stacks = g && g.until > now ? (g.stacks || 1) : 0;
    return cdAt(sk.icd?.grudge, V.grudge.durationMs, now, {
      id: 'grudge',
      activeRemaining: rem,
      duration: V.grudge.durationMs,
      stacks,
      detail: stacks ? `원한 ${stacks}중첩` : null,
    });
  },
  killChain: ({sk, now}) => {
    const kills = Array.isArray(sk.chainKills) ? sk.chainKills.filter(t => now - t <= V.killChain.windowMs).length : 0;
    return cdAt(sk.icd?.killChain, V.killChain.intervalMs, now, {
      id: 'killChain',
      stacks: kills,
      detail: kills ? `연쇄 처치 ${kills}` : null,
    });
  },
  mirrorGuard: ({sk, now}) => {
    const mg = sk.mirrorGuard || {};
    const n = mg.n ?? 0;
    return cdAt(mg.nextAt, V.mirrorGuard.regenMs, now, {
      id: 'mirrorGuard',
      stacks: n,
      state: n > 0 ? 'stack' : undefined,
      detail: `거울 조각 ${n}개`,
    });
  },
  oneShotDuel: ({sk}) => {
    const n = sk.duelWards ?? V.oneShotDuel.wards;
    return makeBuff('oneShotDuel', {
      stacks: n,
      state: n > 0 ? 'stack' : 'cooldown',
      detail: `남은 방어막 ${n}회`,
    });
  },
  pacifistCounter: ({sk, now}) => {
    const quiet = sk.pacifistStart ? Math.min(V.pacifistCounter.quietMs, Math.max(0, now - sk.pacifistStart)) : 0;
    const pct = Math.floor((quiet / V.pacifistCounter.quietMs) * 100);
    return cdAt(sk.icd?.pacifist, V.pacifistCounter.intervalMs, now, {
      id: 'pacifistCounter',
      stacks: pct > 0 && pct < 100 ? `${pct}%` : null,
      detail: pct >= 100 ? '역습 준비 완료' : `충전 ${pct}%`,
    });
  },
  risingFervor: ({sk, now}) => {
    const stacks = sk.fervorStacks || 0;
    const fullRem = (sk.fervorFullUntil || 0) - now;
    return makeBuff('risingFervor', {
      activeRemaining: fullRem > 0 ? fullRem : 0,
      duration: 4000,
      stacks,
      detail: `기세 ${stacks}/${V.risingFervor.maxStacks}`,
    });
  },
  turnEconomy: ({sk, now}) => {
    const count = sk.distinct ? (sk.distinct.size || 0) : 0;
    return cdAt(sk.icd?.turn, V.turnEconomy.intervalMs, now, {
      id: 'turnEconomy',
      stacks: count,
      detail: count ? `최근 적중 ${count}체` : null,
    });
  },
  anomalyTamer: ({arena, player}) => {
    const pid = String(player._id);
    const list = arena.enemies || [];
    let count = 0;
    for (let i = 0; i < list.length; i++) {
      const e = list[i];
      if (e && e.allyOf === pid && e.hp > 0) count++;
    }
    return makeBuff('anomalyTamer', {
      stacks: count,
      state: count > 0 ? 'stack' : 'ready',
      detail: `아군 변칙 ${count}/${V.anomalyTamer.max}`,
    });
  },

  // --- 영구 누적 (Phase 1 전용 아이콘 3종 + Phase 2A 9종) ---
  anomalyDevour: ({arena, player, sk, now}) => {
    const n = bitCount(arena.devourMask(player));
    return cdAt(sk.icd?.devourCloud, V.anomalyDevour.shadowMs, now, {
      id: 'anomalyDevour',
      stacks: n,
      detail: `흡수한 변칙 ${n}종`,
    });
  },
  goldenAge: ({player}) => {
    const n = Math.min(V.goldenAge.max, player.goldenKills || 0);
    return makeBuff('goldenAge', {
      stacks: n,
      state: 'stack',
      detail: `황금 처치 ${n}/${V.goldenAge.max}`,
    });
  },
  shadowLegion: ({sk, now}) => {
    const souls = sk.eliteSouls || 0;
    return cdAt(sk.icd?.shadowLegion, V.shadowLegion.intervalMs, now, {
      id: 'shadowLegion',
      stacks: souls,
      detail: `정예 영혼 ${souls}체`,
    });
  },
  bladeEdgeConvert: ({mod}) => {
    const pct = Math.max(0, Math.round(((mod.bladeEdgeScale || 1) - 1) * 100));
    return makeBuff('bladeEdgeConvert', {
      stacks: pct ? `${pct}%` : 0,
      state: 'stack',
      detail: `검 피해 +${pct}%`,
    });
  },
  bossPunch: ({sk}) => {
    const n = sk.punch || 0;
    return makeBuff('bossPunch', {
      stacks: n,
      state: n > 0 ? 'stack' : 'ready',
      detail: `보스 일격 ${n}/${V.bossPunch.max} (+${Math.round(n * V.bossPunch.power * 100)}%)`,
    });
  },
  collectorDream: ({mod}) => {
    const n = mod.collected || 0;
    return makeBuff('collectorDream', {
      stacks: n,
      state: 'stack',
      detail: `건너뛴 증강 ${n}/${V.collectorDream.max}종`,
    });
  },
  creatorGift: ({mod}) => {
    const n = mod.silverCount || 0;
    return makeBuff('creatorGift', {
      stacks: n,
      state: 'stack',
      detail: `실버 증강 ${n}/${V.creatorGift.maxSilver}개`,
    });
  },
  giantEvolution: ({player}) => {
    const n = giantEvoStacks(player.augments, player.lv, player.giantEvoBase);
    return makeBuff('giantEvolution', {
      stacks: n,
      state: 'stack',
      detail: `성장 ${n}/${V.giantEvolution.maxStacks}스택`,
    });
  },
  goldSupremacy: ({arena}) => {
    const bonus = typeof arena.goldSupremacyBonus === 'function' ? arena.goldSupremacyBonus() : 0;
    const pct = Math.round(bonus * 100);
    return makeBuff('goldSupremacy', {
      stacks: pct ? `${pct}%` : 0,
      state: pct > 0 ? 'stack' : 'ready',
      detail: `바닥 구슬 피해 +${pct}%`,
    });
  },
  healVitalGrowth: ({player, sk}) => {
    const n = sk.healGrowthStacks || player.healVitalGrowthStacks || 0;
    return makeBuff('healVitalGrowth', {
      stacks: n,
      state: 'stack',
      detail: `생명의 뿌리 ${n}스택`,
    });
  },
  legendarySword: ({sk}) => {
    const done = !!sk.legendDone;
    const kills = sk.legendKills || 0;
    return makeBuff('legendarySword', {
      state: done ? 'active' : 'stack',
      stacks: done ? 'MAX' : kills,
      detail: done ? '전설의 검 각성 완료' : `처치 ${kills}/${V.legendarySword.kills}`,
    });
  },
  smallWin: ({player}) => {
    const n = player.smallWinStacks || 0;
    return makeBuff('smallWin', {
      stacks: n,
      state: 'stack',
      detail: `최대 체력 +${Math.round(n * V.smallWin.hp * 100)}% (${n}스택)`,
    });
  },

  // --- Phase 2B A1: 부활 / 치명 방어 / 긴급 자동 방어 / 보호막 (18종) ---
  oath: ({sk, now}) => cdAt(sk.icd?.oath, V.oath.intervalMs, now, {
    id: 'oath',
    activeRemaining: (sk.oathUntil || sk.undyingUntil || 0) - now,
    duration: V.oath.durationMs,
    detail: (sk.oathUntil || sk.undyingUntil || 0) > now ? '불사 상태 활성' : null,
  }),
  guardianSpirit: ({sk, now}) => cdAt(sk.icd?.guardianSpirit, V.guardianSpirit.intervalMs, now, {
    id: 'guardianSpirit',
    activeRemaining: sk.icd?.guardianSpirit ? sk.icd.guardianSpirit - V.guardianSpirit.intervalMs + V.guardianSpirit.invulnMs - now : 0,
    duration: V.guardianSpirit.invulnMs,
  }),
  magicalGirl: ({sk, now}) => cdAt(sk.icd?.magicalGirl, V.magicalGirl.intervalMs, now, {
    id: 'magicalGirl',
    activeRemaining: (sk.magicUntil || 0) - now,
    duration: V.magicalGirl.durationMs,
    stacks: sk.hearts?.left > 0 ? sk.hearts.left : null,
  }),
  lifeAnchor: ({sk, now}) => cdAt(sk.icd?.lifeAnchor, V.lifeAnchor.intervalMs, now, {
    id: 'lifeAnchor',
    activeRemaining: (sk.anchor?.until || 0) - now,
    duration: V.lifeAnchor.durationMs,
    detail: sk.anchor && now < sk.anchor.until ? '생명의 닻 설치됨' : null,
  }),
  kingOfBrink: ({sk, now}) => cdAt(sk.icd?.kingOfBrink, V.kingOfBrink.intervalMs, now, {
    id: 'kingOfBrink',
    activeRemaining: sk.icd?.kingOfBrink ? sk.icd.kingOfBrink - V.kingOfBrink.intervalMs + V.kingOfBrink.invulnMs - now : 0,
    duration: V.kingOfBrink.invulnMs,
  }),
  healAutoTrigger: ({sk, now}) => cdAt(sk.icd?.healAutoTrigger, V.healAutoTrigger.autoIcdMs, now, {
    id: 'healAutoTrigger',
    activeRemaining: sk.icd?.healAutoTrigger ? sk.icd.healAutoTrigger - V.healAutoTrigger.autoIcdMs + V.healAutoTrigger.autoDurationMs - now : 0,
    duration: V.healAutoTrigger.autoDurationMs,
  }),
  ghostAutoPhase: ({sk, now}) => cdAt(sk.icd?.ghostAutoPhase, V.ghostAutoPhase.autoIcdMs, now, {
    id: 'ghostAutoPhase',
    activeRemaining: sk.icd?.ghostAutoPhase ? sk.icd.ghostAutoPhase - V.ghostAutoPhase.autoIcdMs + V.ghostAutoPhase.autoDurationMs - now : 0,
    duration: V.ghostAutoPhase.autoDurationMs,
  }),
  bloodFuelEmergencyTransfusion: ({sk, now}) => cdAt(sk.icd?.bloodFuelAuto, V.bloodFuelEmergencyTransfusion.autoIcdMs, now, {
    id: 'bloodFuelEmergencyTransfusion',
    activeRemaining: sk.icd?.bloodFuelAuto ? sk.icd.bloodFuelAuto - V.bloodFuelEmergencyTransfusion.autoIcdMs + V.bloodFuelEmergencyTransfusion.autoDurationMs - now : 0,
    duration: V.bloodFuelEmergencyTransfusion.autoDurationMs,
  }),
  veilAutoAegis: ({sk, now}) => cdAt(sk.icd?.veilAutoAegis, V.veilAutoAegis.autoIcdMs, now, {
    id: 'veilAutoAegis',
    activeRemaining: sk.icd?.veilAutoAegis ? sk.icd.veilAutoAegis - V.veilAutoAegis.autoIcdMs + V.veilAutoAegis.autoDurationMs - now : 0,
    duration: V.veilAutoAegis.autoDurationMs,
  }),
  escape: ({sk, now}) => cdAt(sk.icd?.escape, V.escape.intervalMs, now, {id: 'escape'}),
  exhaustAutoWard: ({sk, now}) => cdAt(sk.icd?.exhaustAutoWard, V.exhaustAutoWard.autoIcdMs, now, {
    id: 'exhaustAutoWard',
    activeRemaining: sk.icd?.exhaustAutoWard ? sk.icd.exhaustAutoWard - V.exhaustAutoWard.autoIcdMs + V.exhaustAutoWard.autoDurationMs - now : 0,
    duration: V.exhaustAutoWard.autoDurationMs,
  }),
  guardianAura: ({sk, now}) => cdAt(sk.wardAt, V.guardianAura.intervalMs, now, {
    id: 'guardianAura',
    state: sk.wardReady ? 'active' : undefined,
    detail: sk.wardReady ? '1회 방어막 준비됨' : null,
  }),
  frostMail: ({sk, now}) => cdAt(sk.icd?.frostMail, V.frostMail.intervalMs, now, {
    id: 'frostMail',
    activeRemaining: sk.shieldSrc === 'frost' ? (sk.shieldSrcUntil || 0) - now : 0,
    duration: V.frostMail.shieldMs,
  }),
  shieldDump: ({sk, now}) => cdAt(sk.icd?.shieldDump, V.shieldDump.intervalMs, now, {
    id: 'shieldDump',
    activeRemaining: sk.shieldSrc === 'shieldDump' ? (sk.shieldSrcUntil || 0) - now : 0,
    duration: V.shieldDump.shieldMs,
  }),
  miniShield: ({mod, sk, now}) => {
    const count = V.miniShield.count + (mod.synergy?.summoner >= 9 && now < (sk.synSummonFrenzyUntil || 0) ? 2 : 0);
    const back = Array.isArray(sk.mini?.back) ? sk.mini.back.slice(0, count) : [];
    let ready = 0;
    let nextRegen = 0;
    for (let i = 0; i < count; i++) {
      const t = back[i] || 0;
      if (now >= t) ready++;
      else if (!nextRegen || t < nextRegen) nextRegen = t;
    }
    return cdAt(nextRegen, V.miniShield.regenMs, now, {
      id: 'miniShield',
      stacks: ready,
      state: ready > 0 ? 'stack' : undefined,
      detail: `미니 방패 ${ready}/${count}`,
    });
  },
  phaseError: ({sk, now}) => cdAt(sk.phaseErrorAt, V.phaseError.intervalMs, now, {id: 'phaseError'}),
  glitchStep: ({sk, now}) => cdAt(sk.icd?.glitchStep, V.glitchStep.intervalMs, now, {id: 'glitchStep'}),
  aoeAbsorb: ({sk, now}) => cdAt(sk.aoeAbsorbAt, V.aoeAbsorb.cooldownMs, now, {
    id: 'aoeAbsorb',
    state: sk.aoeStore ? 'active' : undefined,
    detail: sk.aoeStore ? '흡수한 광역 파동 저장됨' : null,
  }),

  // --- Phase 2B A3: 2초+ 플레이어 지속 버프 (서버 16종) ---
  healCrisisBoost: ({sk, now}) => makeBuff('healCrisisBoost', {
    activeRemaining: (sk.healCrisisUntil || 0) - now,
    duration: V.healCrisisBoost.buffMs,
    detail: (sk.healCrisisUntil || 0) > now ? '위기 피해 감소 활성' : null,
  }),
  critRhythmCross: ({sk, now}) => makeBuff('critRhythmCross', {
    activeRemaining: (sk.crossCritUntil || 0) - now,
    duration: V.critRhythmCross.buffMs,
    detail: (sk.crossCritUntil || 0) > now ? '검 치명타율 증가' : null,
  }),
  bloodFuelOverfill: ({sk, now}) => makeBuff('bloodFuelOverfill', {
    activeRemaining: (sk.b35fillUntil || (sk.shieldSrc === 'bloodFuelOverfill' ? sk.shieldSrcUntil : 0) || 0) - now,
    duration: V.bloodFuelOverfill.shieldMs,
    detail: (sk.b35fillUntil || 0) > now ? '선혈 보호막 활성' : null,
  }),
  ghostWispBarrier: ({sk, now}) => makeBuff('ghostWispBarrier', {
    activeRemaining: sk.shieldSrc === 'ghostWispBarrier' ? (sk.shieldSrcUntil || 0) - now : 0,
    duration: V.ghostWispBarrier.shieldMs,
  }),
  healOverhealFury: ({sk, now}) => {
    const rem = (sk.b35furyUntil || 0) - now;
    const stacks = rem > 0 ? (sk.b35fury || 0) : 0;
    return makeBuff('healOverhealFury', {
      activeRemaining: rem,
      duration: V.healOverhealFury.buffMs,
      stacks,
      detail: stacks ? `넘쳐나는 생기 ${stacks}스택` : null,
    });
  },
  parryCritCounter: ({sk, now}) => makeBuff('parryCritCounter', {
    activeRemaining: (sk.parryCritUntil || 0) - now,
    duration: V.parryCritCounter.buffMs,
    detail: (sk.parryCritUntil || 0) > now ? '일섬 치명타 강화' : null,
  }),
  secondDawn: ({sk, now}) => makeBuff('secondDawn', {
    activeRemaining: sk.shieldSrc === 'dawn' ? (sk.shieldSrcUntil || 0) - now : 0,
    duration: V.secondDawn.shieldMs,
  }),
  accelShieldSpin: ({sk, now}) => makeBuff('accelShieldSpin', {
    activeRemaining: sk.shieldSrc === 'accelShieldSpin' ? (sk.shieldSrcUntil || 0) - now : 0,
    duration: V.accelShieldSpin.shieldMs,
  }),
  ghostCritAmbush: ({arena, player, now}) => {
    const pid = String(player._id);
    const list = arena.enemies || [];
    let maxUntil = 0;
    for (let i = 0; i < list.length; i++) {
      const e = list[i];
      if (e && e.hp > 0 && e.ghostAmbushBy === pid && (e.ghostAmbushUntil || 0) > maxUntil) {
        maxUntil = e.ghostAmbushUntil;
      }
    }
    return makeBuff('ghostCritAmbush', {
      activeRemaining: maxUntil - now,
      duration: V.ghostCritAmbush.windowMs,
      detail: maxUntil > now ? '유령 습격 확정 치명' : null,
    });
  },
  chainRush: ({sk, now}) => {
    const rem = sk.free?.blink && sk.rushHitAt ? (sk.rushHitAt + V.chainRush.windowMs - now) : 0;
    return makeBuff('chainRush', {
      activeRemaining: rem,
      duration: V.chainRush.windowMs,
      stacks: rem > 0 && sk.rushChain ? sk.rushChain : null,
      detail: rem > 0 ? '무료 연쇄 돌진 가능' : null,
    });
  },
  healBulletPurge: ({sk, now}) => makeBuff('healBulletPurge', {
    activeRemaining: sk.shieldSrc === 'healBulletPurge' ? (sk.shieldSrcUntil || 0) - now : 0,
    duration: V.healBulletPurge.shieldMs,
  }),
  comboBladeVeilBlink: ({sk, now}) => makeBuff('comboBladeVeilBlink', {
    activeRemaining: sk.shieldSrc === 'veilBlink' ? (sk.shieldSrcUntil || 0) - now : 0,
    duration: V.comboBladeVeilBlink.shieldMs,
  }),
  critStreak: ({sk, now}) => makeBuff('critStreak', {
    activeRemaining: (sk.icd?.critStreak || 0) - now,
    duration: V.critStreak.durationMs,
    detail: (sk.icd?.critStreak || 0) > now ? '연속 치명 피해 증가' : null,
  }),
  ghostPhaseDodge: ({sk, now}) => {
    const rem = (sk.b35dodgeUntil || 0) - now;
    const stacks = rem > 0 ? (sk.b35dodge || 0) : 0;
    return makeBuff('ghostPhaseDodge', {
      activeRemaining: rem,
      duration: V.ghostPhaseDodge.buffMs,
      stacks,
      detail: stacks ? `반투명 회피 ${stacks}스택` : null,
    });
  },
  wallPassage: ({sk, now}) => makeBuff('wallPassage', {
    activeRemaining: (sk.wallPassageUntil || 0) - now,
    duration: V.wallPassage.durationMs,
    detail: (sk.wallPassageUntil || 0) > now ? '칼날 통로 강화 중' : null,
  }),
  healToHarm: ({sk, now}) => makeBuff('healToHarm', {
    activeRemaining: (sk.harmUntil || 0) - now,
    duration: V.healToHarm.durationMs,
    detail: (sk.harmUntil || 0) > now ? '회복의 반대편 피해 증폭' : null,
  }),

  // --- Phase 2B A2: 3초+ 주기 / 긴 쿨타임 발동 (서버 35종) ---
  miniBossFriend: ({sk, now}) => cdAt(sk.icd?.miniBossFriend, V.miniBossFriend.intervalMs, now, {
    id: 'miniBossFriend',
    activeRemaining: (sk.miniKing?.until || 0) - now,
    duration: V.miniBossFriend.durationMs,
  }),
  bloodSpellCast: ({sk, now}) => {
    const vals = sk.bloodSpellAt ? Object.values(sk.bloodSpellAt) : [];
    const maxAt = vals.reduce((a, b) => (b > a ? b : a), 0);
    return cdAt(maxAt, V.bloodSpellCast.cooldownMs, now, {id: 'bloodSpellCast'});
  },
  timeGarden: ({mod, sk, now}) => {
    const nextAt = mod.own.sereneYard ? sk.icd?.sereneYard : sk.icd?.timeGarden;
    const interval = mod.own.sereneYard
      ? V.sereneYard.intervalMs
      : (mod.own.frozenGarden ? V.frozenGarden.intervalMs : V.timeGarden.intervalMs);
    return cdAt(nextAt, interval, now, {
      id: 'timeGarden',
      activeRemaining: (sk.gardenUntil || 0) - now,
      duration: V.timeGarden.zone.last,
    });
  },
  kingsMarch: ({sk, now}) => cdAt(sk.icd?.kingsMarch, V.kingsMarch.intervalMs, now, {
    id: 'kingsMarch',
    activeRemaining: (sk.activeUntil?.kingsMarch || 0) - now,
    duration: V.kingsMarch.durationMs,
  }),
  ufoAbduct: ({sk, now}) => cdAt(sk.icd?.ufoAbduct, V.ufoAbduct.intervalMs, now, {id: 'ufoAbduct'}),
  gravityWell: ({sk, now}) => cdAt(sk.icd?.gravityWell, V.gravityWell.intervalMs, now, {id: 'gravityWell'}),
  weaponThief: ({sk, now}) => makeBuff('weaponThief', {
    activeRemaining: (sk.stolenUntil || 0) - now,
    duration: V.weaponThief.durationMs,
    detail: (sk.stolenUntil || 0) > now ? '강탈한 무기 강화 중' : null,
  }),
  buffRoulette: ({sk, now}) => cdAt(sk.icd?.buffRoulette, V.buffRoulette.intervalMs, now, {id: 'buffRoulette'}),
  preyMark: ({sk, now}) => cdAt(sk.icd?.preyMark, V.preyMark.intervalMs, now, {id: 'preyMark'}),
  enemyInfighting: ({sk, now}) => cdAt(sk.icd?.enemyInfighting, V.enemyInfighting.intervalMs, now, {id: 'enemyInfighting'}),
  eraOfWall: ({sk, now}) => cdAt(sk.icd?.eraOfWall, V.eraOfWall.intervalMs, now, {id: 'eraOfWall'}),
  gravityTarget: ({sk, now}) => cdAt(sk.icd?.gravityTarget, V.gravityTarget.intervalMs, now, {id: 'gravityTarget'}),
  firstBeat: ({mod, state, now}) => {
    const interval = V.firstBeat.intervalMs + (mod.own.holdBreath ? V.holdBreath.extraIntervalMs : 0);
    const dur = mod.own.holdBreath ? V.holdBreath.windowMs : V.firstBeat.windowMs;
    const rem = (state.firstBeatUntil || 0) - now;
    const cd = (state.firstBeatReadyAt || 0) - now;
    return makeBuff('firstBeat', {
      activeRemaining: rem,
      duration: dur,
      cooldownRemaining: rem > 0 ? 0 : cd,
      cooldown: interval,
      state: rem > 0 ? 'active' : cd > 0 ? 'cooldown' : 'ready',
      detail: rem > 0 ? '첫 박자 강화 활성' : cd <= 0 ? '첫 박자 준비됨' : null,
    });
  },
  doomReserve: ({sk, now}) => cdAt(sk.icd?.doom, V.doomReserve.intervalMs, now, {id: 'doomReserve'}),
  bloodSeal: ({sk, now}) => cdAt(sk.icd?.bloodSeal, V.bloodSeal.intervalMs, now, {id: 'bloodSeal'}),
  echoArt: ({sk, now}) => cdAt(sk.icd?.echoArt, V.echoArt.intervalMs, now, {id: 'echoArt'}),
  glitchClone: ({sk, now}) => cdAt(sk.glitchCloneAt, V.glitchClone.intervalMs, now, {
    id: 'glitchClone',
    activeRemaining: (sk.glitchCloneUntil || 0) - now,
    duration: V.glitchClone.durationMs,
  }),
  meteorFall: ({sk, now}) => cdAt(sk.icd?.meteorFall, V.meteorFall.intervalMs, now, {id: 'meteorFall'}),
  infiniteThrust: ({sk, now}) => cdAt(sk.icd?.infiniteThrust, V.infiniteThrust.intervalMs, now, {id: 'infiniteThrust'}),
  riposte: ({mod, state, now}) => cdAt(
    state.riposteAt,
    mod.own.counterRhythm ? V.counterRhythm.cooldownMs : V.riposte.cooldownMs,
    now,
    {
      id: 'riposte',
      activeRemaining: (state.riposteUntil || 0) - now,
      duration: V.riposte.windowMs,
    },
  ),
  bombCourier: ({sk, now}) => cdAt(sk.icd?.bombCourier, V.bombCourier.intervalMs, now, {id: 'bombCourier'}),
  trapReversal: ({sk, now}) => cdAt(sk.icd?.trapReversal, V.trapReversal.intervalMs, now, {
    id: 'trapReversal',
    activeRemaining: (sk.hazardImmuneUntil || 0) - now,
    duration: V.trapReversal.immuneMs,
  }),
  eraOfIaido: ({sk, now}) => cdAt(sk.icd?.eraOfIaido, V.eraOfIaido.intervalMs, now, {id: 'eraOfIaido'}),
  eyeOfTyphoon: ({sk, now}) => cdAt(sk.icd?.eyeOfTyphoon, V.eyeOfTyphoon.intervalMs, now, {id: 'eyeOfTyphoon'}),
  markChainLeap: ({sk, now}) => cdAt(sk.icd?.markChainLeap, V.markChainLeap.icdMs, now, {
    id: 'markChainLeap',
    activeRemaining: sk.eyeDashAt ? (sk.eyeDashAt + V.markChainLeap.windowMs - now) : 0,
    duration: V.markChainLeap.windowMs,
  }),
  codeEcho: ({sk, now}) => cdAt(sk.icd?.codeEcho, V.codeEcho.intervalMs, now, {id: 'codeEcho'}),
  straightLunge: ({sk, now}) => cdAt(sk.lungeAt, V.straightLunge.intervalMs, now, {id: 'straightLunge'}),
  blackHoleTip: ({sk, now}) => cdAt(sk.icd?.blackHole, V.blackHoleTip.cooldownMs, now, {id: 'blackHoleTip'}),
  hornetNest: ({sk, now}) => cdAt(sk.icd?.hornetNest, V.hornetNest.intervalMs, now, {id: 'hornetNest'}),
  turretTeleport: ({sk, now}) => cdAt(sk.icd?.turretTeleport, V.turretTeleport.intervalMs, now, {id: 'turretTeleport'}),
  heavenSmite: ({sk, now}) => cdAt(sk.icd?.heavenSmite, V.heavenSmite.intervalMs, now, {id: 'heavenSmite'}),
  wormMarch: ({sk, now}) => cdAt(sk.icd?.wormMarch, V.wormMarch.intervalMs, now, {id: 'wormMarch'}),
  eraOfCross: ({sk, now}) => cdAt(sk.icd?.eraOfCross, V.eraOfCross.intervalMs, now, {id: 'eraOfCross'}),
  needleReload: ({sk, now}) => cdAt(sk.icd?.needleReload, V.needleReload.intervalMs, now, {id: 'needleReload'}),
  thornCloak: ({sk, now}) => cdAt(sk.icd?.thornCloak, V.thornCloak.intervalMs, now, {id: 'thornCloak'}),

  // --- Phase 2B A4: 스택 / 충전 / N회 카운터 (서버 34종) ---
  decisiveHit: ({state}) => {
    const n = state.decisiveHits || 0;
    const ready = n >= V.decisiveHit.hits;
    return makeBuff('decisiveHit', {
      stacks: ready ? '!' : n,
      state: ready ? 'active' : 'stack',
      detail: ready ? '확정 치명타 준비됨' : `타격 ${n}/${V.decisiveHit.hits}`,
    });
  },
  frictionHeat: ({sk}) => {
    const n = sk.heatHits || 0;
    return makeBuff('frictionHeat', {stacks: n, detail: `마찰열 ${n}/${V.frictionHeat.hits}`});
  },
  refluxBlade: ({sk}) => {
    const n = sk.refluxHits || 0;
    return makeBuff('refluxBlade', {stacks: n, detail: `역류 ${n}/${V.refluxBlade.hits}`});
  },
  resonanceBell: ({sk, now}) => cdAt(sk.icd?.bell, V.resonanceBell.icdMs, now, {
    id: 'resonanceBell',
    stacks: sk.bellHits || 0,
    detail: `공명 종 ${sk.bellHits || 0}/${V.resonanceBell.hits}`,
  }),
  catPunch: ({sk}) => {
    const n = sk.catHits || 0;
    return makeBuff('catPunch', {stacks: n, detail: `고양이 펀치 ${n}/${V.catPunch.hits}`});
  },
  glassSword: ({sk, now}) => {
    const brokenRem = (sk.glassUntil || 0) - now;
    const reformRem = sk.glassUntil && now >= sk.glassUntil ? (sk.glassUntil + V.glassSword.reformMs - now) : 0;
    const n = sk.glassHits || 0;
    return makeBuff('glassSword', {
      cooldownRemaining: brokenRem > 0 ? brokenRem : 0,
      cooldown: V.glassSword.breakMs,
      activeRemaining: reformRem > 0 ? reformRem : 0,
      duration: V.glassSword.reformMs,
      stacks: brokenRem > 0 ? '!' : n,
      detail: brokenRem > 0 ? '유리 검 파손' : reformRem > 0 ? '재형성 강화 중' : `타격 ${n}/${V.glassSword.hits}`,
    });
  },
  luckySeven: ({sk}) => {
    const h = (sk.lucky || 0) % V.luckySeven.hits;
    return makeBuff('luckySeven', {
      stacks: h,
      detail: `타격 ${h}/${V.luckySeven.hits} · 처치 ${sk.luckyKills || 0}/${V.luckySeven.kills}`,
    });
  },
  rainbowKing: ({sk, now}) => {
    const rem = Math.max((sk.activeUntil?.giantRainbow || 0) - now, (sk.rainbowPauseUntil || 0) - now);
    const n = sk.sevenHits || 0;
    return makeBuff('rainbowKing', {
      activeRemaining: rem > 0 ? rem : 0,
      duration: V.rainbowKing.durationMs,
      stacks: n,
      detail: rem > 0 ? '일곱 빛의 검왕 발동 중' : `타격 ${n}/${V.rainbowKing.hits}`,
    });
  },
  tipWatch: ({sk}) => {
    const ready = !!sk.tipBuffReady;
    const n = sk.tipHits || 0;
    return makeBuff('tipWatch', {
      stacks: ready ? '!' : n,
      state: ready ? 'active' : 'stack',
      detail: ready ? '다음 스킬 강화 준비됨' : `칼끝 적중 ${n}/${V.tipWatch.hits}`,
    });
  },
  energyRelease: ({sk}) => {
    const n = sk.energyCasts || 0;
    return makeBuff('energyRelease', {stacks: n, detail: `시전 ${n}/${V.energyRelease.casts}`});
  },
  slotMachine: ({sk, now}) => {
    const rem = (sk.slotTripleSwordUntil || 0) - now;
    const n = sk.slotCount || 0;
    return makeBuff('slotMachine', {
      activeRemaining: rem > 0 ? rem : 0,
      duration: V.slotMachine.tripleDamageMs,
      stacks: n,
      detail: rem > 0 ? '슬롯 잭팟 활성' : `시전 ${n}/${V.slotMachine.casts}`,
    });
  },
  battleRhythm: ({state, now}) => {
    const rem = (state.battleRhythmUntil || 0) - now;
    const hits = Array.isArray(state.battleRhythmHits)
      ? state.battleRhythmHits.filter(t => now - t <= V.battleRhythm.windowMs).length
      : 0;
    return makeBuff('battleRhythm', {
      activeRemaining: rem > 0 ? rem : 0,
      duration: V.battleRhythm.durationMs,
      stacks: rem > 0 ? null : hits,
      detail: rem > 0 ? '전투의 리듬 피해 증가' : `적중 ${hits}/${V.battleRhythm.hits}`,
    });
  },
  giantGem: ({sk, now}) => {
    const n = Array.isArray(sk.gemKills) ? sk.gemKills.filter(k => now - k.at <= V.giantGem.windowMs).length : 0;
    return makeBuff('giantGem', {stacks: n, detail: `연속 처치 ${n}/${V.giantGem.kills}`});
  },
  giantSeismicHits: ({sk, now}) => cdAt(sk.icd?.giantSeismicHits, V.giantSeismicHits.icdMs, now, {
    id: 'giantSeismicHits',
    stacks: sk.giantHitCount || 0,
    detail: `거신 타격 ${sk.giantHitCount || 0}/${V.giantSeismicHits.hitsPerProc}`,
  }),
  twinResonanceWave: ({sk, now}) => cdAt(sk.icd?.twinResonanceWave, V.twinResonanceWave.icdMs, now, {
    id: 'twinResonanceWave',
    stacks: sk.twinHitCount || 0,
    detail: `쌍검 타격 ${sk.twinHitCount || 0}/${V.twinResonanceWave.hitsPerProc}`,
  }),
  comboAccelCross: ({sk, now}) => cdAt(sk.icd?.comboAccelCross, V.comboAccelCross.icdMs, now, {
    id: 'comboAccelCross',
    stacks: sk.accelCrossHits || 0,
    detail: `가속 타격 ${sk.accelCrossHits || 0}/${V.comboAccelCross.hitsPerProc}`,
  }),
  zigzagRun: ({sk, now}) => {
    const live = Array.isArray(sk.zigzagBuffs) ? sk.zigzagBuffs.filter(b => b && b.until > now) : [];
    const maxUntil = live.reduce((a, b) => (b.until > a ? b.until : a), 0);
    return makeBuff('zigzagRun', {
      activeRemaining: maxUntil > now ? maxUntil - now : 0,
      duration: V.zigzagRun.durationMs,
      stacks: live.length,
      detail: live.length ? `지그재그 ${live.length}스택` : null,
    });
  },
  sustainedFire: ({sk, now}) => {
    const st = sk.sustain;
    const active = st && now - st.last <= V.sustainedFire.resetMs;
    const maxN = Math.round(V.sustainedFire.max / V.sustainedFire.damage);
    const n = active ? Math.min(maxN, Math.floor((now - st.start) / V.sustainedFire.stepMs) + 1) : 0;
    return makeBuff('sustainedFire', {
      activeRemaining: active ? (st.last + V.sustainedFire.resetMs - now) : 0,
      duration: V.sustainedFire.resetMs,
      stacks: n,
      detail: n ? `지속 화력 +${Math.round(n * V.sustainedFire.damage * 100)}%` : null,
    });
  },
  persistentAim: ({sk}) => {
    const pct = Math.round((sk.persistCrit || 0) * 100);
    return makeBuff('persistentAim', {
      stacks: pct ? `${pct}%` : 0,
      state: pct > 0 ? 'stack' : 'ready',
      detail: `누적 치명타율 +${pct}%`,
    });
  },
  bloodFuelOverdrive: ({sk, now}) => {
    const od = sk.overdrive;
    const rem = od && od.until > now ? od.until - now : 0;
    const stacks = rem > 0 ? (od.stacks || 0) : 0;
    return makeBuff('bloodFuelOverdrive', {
      activeRemaining: rem,
      duration: V.bloodFuelOverdrive.intervalMs * V.bloodFuelOverdrive.maxStacks,
      stacks,
      detail: stacks ? `폭주 ${stacks}스택` : null,
    });
  },
  parryRage: ({sk, now}) => {
    const rem = (sk.parryRageUntil || 0) - now;
    const stacks = rem > 0 ? (sk.parryRage || 0) : 0;
    return makeBuff('parryRage', {
      activeRemaining: rem,
      duration: V.parryRage.durationMs,
      stacks,
      detail: stacks ? `분노 ${stacks}스택` : null,
    });
  },
  damagePiggyBank: ({sk, now}) => {
    const pool = Math.round(sk.piggyPool || 0);
    return cdAt(sk.icd?.damagePiggyBank, V.damagePiggyBank.intervalMs, now, {
      id: 'damagePiggyBank',
      stacks: pool > 0 ? shortNum(pool) : 0,
      detail: `저장 피해 ${pool}`,
    });
  },
  shockAbsorb: ({sk}) => {
    const pool = Math.round(sk.stored || 0);
    return makeBuff('shockAbsorb', {
      stacks: pool > 0 ? shortNum(pool) : 0,
      state: pool > 0 ? 'stack' : 'ready',
      detail: `흡수 피해 ${pool}`,
    });
  },
  shieldRetort: ({player, sk, now}) => {
    const valid = (player.shieldUntil || 0) > now && (player.shield || 0) > 0;
    const pool = valid ? Math.round(sk.absorbed || 0) : 0;
    return makeBuff('shieldRetort', {
      stacks: pool > 0 ? shortNum(pool) : 0,
      state: pool > 0 ? 'stack' : 'ready',
      detail: `반격 저장 ${pool}`,
    });
  },
  parryPayback: ({sk}) => {
    const pool = Math.round(sk.parrySaved || 0);
    return makeBuff('parryPayback', {
      stacks: pool > 0 ? shortNum(pool) : 0,
      state: pool > 0 ? 'stack' : 'ready',
      detail: `되갚음 저장 ${pool}`,
    });
  },
  bloodCraver: ({sk}) => {
    const loss = Math.round(sk.cravedLoss || 0);
    return makeBuff('bloodCraver', {
      stacks: loss > 0 ? shortNum(loss) : 0,
      state: loss > 0 ? 'active' : 'ready',
      detail: loss > 0 ? `회수 가능 체력 ${loss}` : '갈망 대기',
    });
  },
  deathAuction: ({sk, now}) => {
    const a = sk.auction;
    const rem = a && a.until > now ? a.until - now : 0;
    const kills = rem > 0 ? (a.kills || 0) : 0;
    return makeBuff('deathAuction', {
      activeRemaining: rem,
      duration: V.deathAuction.durationMs,
      stacks: rem > 0 ? `${kills}/${V.deathAuction.kills}` : null,
      detail: rem > 0 ? `유예 해제 처치 ${kills}/${V.deathAuction.kills}` : null,
    });
  },
  wispEscort: ({sk, now}) => {
    const w = sk.wisp || {n: V.wispEscort.count, regenAt: 0};
    return cdAt(w.n < V.wispEscort.count ? w.regenAt : 0, V.wispEscort.regenMs, now, {
      id: 'wispEscort',
      stacks: w.n ?? V.wispEscort.count,
      state: (w.n ?? V.wispEscort.count) > 0 ? 'stack' : undefined,
      detail: `도깨비불 ${w.n ?? V.wispEscort.count}/${V.wispEscort.count}`,
    });
  },
  returnStrike: ({sk}) => {
    const left = sk.returnStrike?.left || 0;
    return makeBuff('returnStrike', {
      stacks: left,
      state: left > 0 ? 'active' : 'ready',
      detail: left > 0 ? `귀환 강화 ${left}회 남음` : null,
    });
  },
  reverse: ({state}) => {
    const left = state.charges || 0;
    return makeBuff('reverse', {
      stacks: left,
      state: left > 0 ? 'active' : 'ready',
      detail: left > 0 ? `역류 강화 ${left}타 남음` : null,
    });
  },
  slowReverse: ({sk, now}) => {
    const sl = sk.slowLoad;
    const rem = sl && sl.left > 0 && sl.until > now ? sl.until - now : 0;
    return makeBuff('slowReverse', {
      activeRemaining: rem,
      duration: V.slowReverse.windowMs,
      stacks: rem > 0 ? sl.left : 0,
      detail: rem > 0 ? `둔화 역전 ${sl.left}타 남음` : null,
    });
  },
  accelOverload: ({sk}) => {
    const hits = sk.overload31?.hits || 0;
    return makeBuff('accelOverload', {
      stacks: hits,
      state: hits > 0 ? 'active' : 'ready',
      detail: hits > 0 ? `과부하 ${hits}타 누적` : null,
    });
  },
  overflowingCup: ({player, sk, now}) => {
    const pool = Math.round(player.overflowPool || 0);
    return cdAt(sk.overflowCupAt, V.overflowingCup.intervalMs, now, {
      id: 'overflowingCup',
      stacks: pool > 0 ? shortNum(pool) : 0,
      detail: `넘치는 잔 ${pool}`,
    });
  },
  bloodFuelCrimsonLord: ({sk, now}) => {
    const rem = (sk.bloodFuelUntil || 0) - now;
    const pool = Math.round(sk.crimsonLordPool || 0);
    return makeBuff('bloodFuelCrimsonLord', {
      activeRemaining: rem > 0 ? rem : 0,
      duration: V.bloodFuelCrimsonLord.invulnMs,
      stacks: pool > 0 ? shortNum(pool) : null,
      state: rem > 0 ? 'active' : !sk.crimsonLordSaved ? 'ready' : 'cooldown',
      detail: sk.crimsonLordSaved ? '불사 발동 완료' : pool > 0 ? `저장 피해 ${pool}` : '불사 준비됨',
    });
  },
};

const entries = Object.entries(readers);

module.exports = function buildAugmentBuffs(arena, player, state, mod, sk, now) {
  const list = [];
  const ctx = {arena, player, state, mod, sk, now};
  for (let i = 0; i < entries.length; i++) {
    const id = entries[i][0];
    if (mod.own[id]) {
      const item = entries[i][1](ctx);
      if (item) list.push(item);
    }
  }
  return list;
};
