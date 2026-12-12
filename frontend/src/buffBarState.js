const rules = require('./gameRules');
const V = rules.AUGMENT_VALS;

function normalizeState(b, activeRemaining, cooldownRemaining) {
  if (activeRemaining > 0) return 'active';
  if (cooldownRemaining > 0) return 'cooldown';
  if (b.state === 'active' && !b.duration) return 'active';
  if (b.stacks !== null && b.stacks !== undefined && b.stacks !== '' && b.stacks !== 0) return 'stack';
  return 'ready';
}

export default function buildBuffBar(player, bonusSkills, now) {
  if (!player) return [];
  const list = [];

  // 1. 시너지 보너스 스킬 (4·9단계 자동 발동 11종)
  if (Array.isArray(bonusSkills)) {
    for (let i = 0; i < bonusSkills.length; i++) {
      const bs = bonusSkills[i];
      const activeRem = bs.active ? Math.max(0, bs.activeRemaining || 0) : 0;
      const cdRem = activeRem > 0 ? 0 : Math.max(0, bs.remaining || 0);
      list.push({
        id: bs.id,
        kind: 'synergy',
        name: bs.name,
        description: bs.description,
        icon: bs.icon,
        color: bs.color,
        state: activeRem > 0 ? 'active' : cdRem > 0 ? 'cooldown' : 'ready',
        activeRemaining: activeRem,
        duration: bs.duration || 0,
        cooldownRemaining: cdRem,
        cooldown: bs.cooldown || 0,
        stacks: null,
        detail: activeRem > 0
          ? `발동 중 (${(activeRem / 1000).toFixed(1)}초)`
          : cdRem > 0
            ? `재사용 대기 ${Math.ceil(cdRem / 1000)}초`
            : '준비 완료',
      });
    }
  }

  // 2. 서버에서 내려온 증강 버프 상태 보간 (일시정지 시 pauseAt 기준 동결)
  const s = player.skills || {};
  const at = s.pauseAt ?? now;
  const byId = new Map();
  const elapsed = Math.max(0, at - (player.augmentBuffsAt || at));
  const raw = Array.isArray(player.augmentBuffs) ? player.augmentBuffs : [];
  for (let i = 0; i < raw.length; i++) {
    const b = raw[i];
    const activeRemaining = Math.max(0, (b.activeRemaining || 0) - elapsed);
    const cooldownRemaining = activeRemaining > 0 ? 0 : Math.max(0, (b.cooldownRemaining || 0) - elapsed);
    byId.set(b.id, {
      ...b,
      activeRemaining,
      cooldownRemaining,
      state: normalizeState(b, activeRemaining, cooldownRemaining),
    });
  }

  // 3. 클라이언트 로컬 상태 증강 보강
  const own = new Set(player.augments || []);
  const setLocal = (id, patch) => {
    const prev = byId.get(id) || {
      id,
      kind: 'augment',
      state: 'ready',
      activeRemaining: 0,
      duration: 0,
      cooldownRemaining: 0,
      cooldown: 0,
      stacks: null,
      detail: null,
    };
    const next = {...prev, ...patch};
    next.activeRemaining = Math.max(0, next.activeRemaining || 0);
    next.cooldownRemaining = next.activeRemaining > 0 ? 0 : Math.max(0, next.cooldownRemaining || 0);
    next.state = normalizeState(next, next.activeRemaining, next.cooldownRemaining);
    byId.set(id, next);
  };

  if (own.has('diceSword')) {
    const roll = s.dice?.roll || 0;
    const rem = Math.max(0, (s.dice?.until || 0) - at);
    setLocal('diceSword', {
      activeRemaining: rem,
      duration: V.diceSword.durationMs,
      stacks: roll || null,
      detail: roll ? `주사위 눈 ${roll}` : null,
    });
  }
  if (own.has('gearShift')) {
    const gear = s.gear || 1;
    setLocal('gearShift', {
      stacks: gear,
      detail: `${gear}단 기어`,
    });
  }
  if (own.has('stepOffBlade')) {
    const rem = Math.max(0, (s.stepOffUntil || 0) - at);
    setLocal('stepOffBlade', {
      activeRemaining: rem,
      duration: V.stepOffBlade.durationMs,
      detail: rem > 0 ? '발 떼는 순간 발동 중' : null,
    });
  }
  if (own.has('volleyCast')) {
    const rem = s.volleyAt ? Math.max(0, s.volleyAt + V.volleyCast.intervalMs - at) : 0;
    setLocal('volleyCast', {
      activeRemaining: rem,
      duration: V.volleyCast.intervalMs,
      detail: rem > 0 ? '일제 사격 연쇄 가능' : null,
    });
  }
  if (own.has('galeResonance') && (s.galeResonanceUntil || 0) > at) {
    setLocal('galeResonance', {
      activeRemaining: s.galeResonanceUntil - at,
      duration: V.galeResonance.buffMs,
      detail: '검풍 공명 활성',
    });
  }
  if (own.has('suicideSatellite') && (s.satDownUntil || 0) > at) {
    const cur = byId.get('suicideSatellite');
    const rem = Math.max(cur?.cooldownRemaining || 0, s.satDownUntil - at);
    setLocal('suicideSatellite', {
      cooldownRemaining: rem,
      cooldown: V.suicideSatellite.regenMs,
      detail: '위성 재생성 대기',
    });
  }
  if (own.has('endlessDance') && (s.buffs?.danceUntil || 0) > at) {
    setLocal('endlessDance', {
      activeRemaining: s.buffs.danceUntil - at,
      duration: V.endlessDance.durationMs,
    });
  }
  if (own.has('bladeHone')) {
    const n = s.honeBossKills || 0;
    const pct = Math.round((V.bladeHone.base + n * V.bladeHone.perBoss) * 100);
    setLocal('bladeHone', {
      stacks: n,
      state: 'stack',
      detail: `보스 처치 ${n}회 (길이 +${pct}%)`,
    });
  }
  if (own.has('bloodiedBlade')) {
    const arr = Array.isArray(s.bloodiedBlade) ? s.bloodiedBlade.filter(u => u > at) : [];
    const maxUntil = arr.reduce((a, b) => (b > a ? b : a), 0);
    setLocal('bloodiedBlade', {
      activeRemaining: maxUntil > at ? maxUntil - at : 0,
      duration: V.bloodiedBlade.durationMs,
      stacks: arr.length,
      detail: arr.length ? `피 묻은 칼날 ${arr.length}/${V.bloodiedBlade.maxStacks}` : null,
    });
  }
  if (own.has('phaseError') && (s.phaseErrorUntil || 0) > at) {
    setLocal('phaseError', {
      activeRemaining: s.phaseErrorUntil - at,
      duration: V.phaseError.durationMs,
      detail: '위상 회피 가속 중',
    });
  }
  if (own.has('glitchStep') && (s.glitchStepUntil || 0) > at) {
    setLocal('glitchStep', {
      activeRemaining: s.glitchStepUntil - at,
      duration: V.glitchStep.durationMs,
      detail: '글리치 스텝 가속 중',
    });
  }
  if (own.has('accelZone')) {
    const rem = Math.max(0, (s.book?.garden?.until || 0) - at);
    setLocal('accelZone', {
      activeRemaining: rem,
      duration: V.accelZone.durationMs,
      detail: rem > 0 ? '가속 구역 활성' : null,
    });
  }
  if (own.has('exhaustSiphonSpeed')) {
    const rem = Math.max(0, (s.exhaustSiphonUntil || 0) - at);
    setLocal('exhaustSiphonSpeed', {
      activeRemaining: rem,
      duration: V.exhaustSiphonSpeed.durationMs,
      detail: rem > 0 ? '기력 탈취 가속 중' : null,
    });
  }
  if (own.has('elasticHinge')) {
    const rem = Math.max(0, (s.hingeUntil || 0) - at);
    setLocal('elasticHinge', {
      activeRemaining: rem,
      duration: V.elasticHinge.durationMs,
      detail: rem > 0 ? '변칙 공명 회전 가속' : null,
    });
  }
  if (own.has('lingeringTwin')) {
    const active = at >= (s.lingerFrom || 0) && at < (s.lingerUntil || 0);
    setLocal('lingeringTwin', {
      activeRemaining: active ? s.lingerUntil - at : 0,
      duration: V.lingeringTwin.durationMs,
      detail: active ? '남은 쌍검 회전 중' : null,
    });
  }
  // --- Phase 2B A2 (클라이언트 5종) ---
  if (own.has('allRoundSlash')) {
    const activeRem = Math.max(0, (s.burstUntil || 0) - at);
    const cdRem = activeRem > 0 ? 0 : Math.max(0, (s.burstNextAt || 0) - at);
    setLocal('allRoundSlash', {
      activeRemaining: activeRem,
      duration: V.allRoundSlash.durationMs,
      cooldownRemaining: cdRem,
      cooldown: V.allRoundSlash.intervalMs,
    });
  }
  if (own.has('passiveReverse')) {
    const cdRem = Math.max(0, (s.passiveReverseAt || 0) - at);
    setLocal('passiveReverse', {
      cooldownRemaining: cdRem,
      cooldown: V.passiveReverse.intervalMs,
    });
  }
  if (own.has('boomerangSatellite')) {
    const activeRem = s.boomSat ? Math.max(0, (s.boomSat.start || 0) + V.boomerangSatellite.flightMs - at) : 0;
    const cdRem = activeRem > 0 ? 0 : Math.max(0, (s.boomSatAt || 0) - at);
    setLocal('boomerangSatellite', {
      activeRemaining: activeRem,
      duration: V.boomerangSatellite.flightMs,
      cooldownRemaining: cdRem,
      cooldown: V.boomerangSatellite.intervalMs,
    });
  }
  if (own.has('mercuryBlade')) {
    const period = V.mercuryBlade.periodMs;
    const phase = ((at % period) + period) % period;
    const half = Math.round(period / 2);
    setLocal('mercuryBlade', {
      activeRemaining: phase < half ? half - phase : 0,
      duration: half,
      cooldownRemaining: phase >= half ? period - phase : 0,
      cooldown: period - half,
      detail: phase < half ? '수은 검 확장 구간' : '수은 검 수축 구간',
    });
  }
  if (own.has('bladeCorridor')) {
    const interval = V.bladeCorridor.intervalMs;
    const burst = V.bladeCorridor.burstMs;
    const phase = ((at % interval) + interval) % interval;
    setLocal('bladeCorridor', {
      activeRemaining: phase < burst ? burst - phase : 0,
      duration: burst,
      cooldownRemaining: phase >= burst ? interval - phase : 0,
      cooldown: interval - burst,
      detail: phase < burst ? '검의 회랑 가속 중' : null,
    });
  }
  // --- Phase 2B A4 (클라이언트 12종) ---
  const decayList = [
    ['bloodlust', s.bloodlust, V.bloodlust.durationMs, '피의 갈증'],
    ['comboRhythm', s.rhythm, V.comboRhythm.durationMs, '연타 리듬'],
    ['bladeExtend', s.bladeExtend, V.bladeExtend.durationMs, '칼날 연장술'],
    ['shotAbsorbBlade', s.shotGrow, V.shotAbsorbBlade.durationMs, '투사체 흡수'],
    ['growingTwinBlades', s.growTwin, V.growingTwinBlades.durationMs, '불어나는 칼날'],
  ];
  for (let i = 0; i < decayList.length; i++) {
    const [id, arrRaw, dur, label] = decayList[i];
    if (!own.has(id)) continue;
    const arr = Array.isArray(arrRaw) ? arrRaw.filter(u => u > at) : [];
    const maxUntil = arr.reduce((a, b) => (b > a ? b : a), 0);
    setLocal(id, {
      activeRemaining: maxUntil > at ? maxUntil - at : 0,
      duration: dur,
      stacks: arr.length,
      detail: arr.length ? `${label} ${arr.length}스택` : null,
    });
  }
  if (own.has('circleMove')) {
    const active = s.cirTouch && at - s.cirTouch <= V.circleMove.resetMs;
    const n = active ? (s.cirStacks || 0) : 0;
    setLocal('circleMove', {
      activeRemaining: active && n > 0 ? (s.cirTouch + V.circleMove.resetMs - at) : 0,
      duration: V.circleMove.resetMs,
      stacks: n,
      detail: n ? `원형 무빙 ${n}스택` : null,
    });
  }
  if (own.has('fidgetSpinner')) {
    const active = s.fidSince && s.fidLast && at - s.fidLast <= V.fidgetSpinner.resetMs;
    const n = active ? Math.min(V.fidgetSpinner.maxStacks, Math.floor((at - s.fidSince) / V.fidgetSpinner.stepMs)) : 0;
    setLocal('fidgetSpinner', {
      stacks: n,
      state: n > 0 ? 'active' : 'ready',
      detail: n ? `피젯 스피너 ${n}스택` : null,
    });
  }
  if (own.has('accelPedal')) {
    const maxN = Math.round(V.accelPedal.max / V.accelPedal.spin);
    const n = s.hurtAt ? Math.min(maxN, Math.floor(Math.max(0, at - s.hurtAt) / V.accelPedal.intervalMs)) : 0;
    setLocal('accelPedal', {
      stacks: n,
      state: n > 0 ? 'stack' : 'ready',
      detail: `가속 페달 +${Math.round(n * V.accelPedal.spin * 100)}%`,
    });
  }
  if (own.has('top')) {
    const pct = Math.round((s.topCharge || 0) * 100);
    setLocal('top', {
      stacks: pct > 0 ? `${pct}%` : 0,
      state: pct >= 100 ? 'active' : pct > 0 ? 'stack' : 'ready',
      detail: `팽이 충전 ${pct}%`,
    });
  }
  if (own.has('snowballSword')) {
    const pct = Math.round((s.snowball || 0) * 100);
    setLocal('snowballSword', {
      stacks: pct > 0 ? `${pct}%` : 0,
      state: pct > 0 ? 'stack' : 'ready',
      detail: `눈덩이 길이 +${pct}%`,
    });
  }
  if (own.has('antennaBlade')) {
    const active = s.lastHitAt && at - s.lastHitAt < V.antennaBlade.resetMs;
    const pct = active ? Math.round((s.antenna || 0) * 100) : 0;
    setLocal('antennaBlade', {
      activeRemaining: active && pct > 0 ? (s.lastHitAt + V.antennaBlade.resetMs - at) : 0,
      duration: V.antennaBlade.resetMs,
      stacks: pct > 0 ? `${pct}%` : 0,
      detail: pct > 0 ? `안테나 길이 +${pct}%` : null,
    });
  }
  if (own.has('mainspring')) {
    const active = (s.until?.accel || 0) > at;
    const n = active ? (s.springActive || 0) : (s.springStacks || 0);
    setLocal('mainspring', {
      activeRemaining: active ? s.until.accel - at : 0,
      duration: 4000,
      stacks: n,
      detail: active ? `태엽 해방 ${n}스택` : `태엽 감기 ${n}스택`,
    });
  }

  // 4. 보유 증강 획득 순서대로 안정 정렬
  const seen = new Set();
  const augs = player.augments || [];
  for (let i = 0; i < augs.length; i++) {
    const id = augs[i];
    if (seen.has(id)) continue;
    seen.add(id);
    const item = byId.get(id);
    if (item) list.push(item);
  }

  return list;
}
