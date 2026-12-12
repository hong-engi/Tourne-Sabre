const itemdb = require('../db/itemdb');
const playerdb = require('../db/playerdb');
const progression = require('./progression');
const runtime = require('./runtime');
const { playLog } = require('./playLog');
const dpsPractice = require('./dpsPractice');
const runResume = require('./runResume');
const rules = require('../../../frontend/src/gameRules');
const cooldownSync = require('./cooldownSync');
const { BOSSES } = require('./bestiary');

const RECONNECT_GRACE_MS = 8000;

// 판 끝 결과 화면에 보낼 기록(docs/RUN_RESULTS.md). playLog 요약에서 화면에 쓰는 값만 고른다.
function runStats(summary) {
  const ach = summary.ach || {};
  const danger = summary.danger || {};
  return {
    durationSec: summary.durationSec, kills: summary.kills, killsPerMin: summary.killsPerMin,
    damageDealt: summary.damageDealt, avgDps: summary.avgDps, peakDps: summary.peakDps,
    damageTaken: summary.damageTaken, shieldAbsorbed: summary.shieldAbsorbed, shieldGained: summary.shieldGained || 0, mitigatedDamage: summary.mitigatedDamage || 0, hitsTaken: summary.hitsTaken,
    healFromAttacks: summary.healFromAttacks, spellsCast: summary.spellsCast || {}, peakThreat: summary.peakThreat,
    dealtBySource: summary.dealtBySource || {}, killsByType: summary.killsByType || {},
    bosses: (ach.bossEncounters && ach.bossEncounters.list) || [], projectilesDeflected: ach.projectilesDeflected || 0,
    variantsKilled: Object.values(ach.variantsKilled || {}).reduce((a, n) => a + (Number(n) || 0), 0),
    minHpRatio: danger.minHpRatio, lowHpSec: danger.lowHpSec, peakNearby: danger.peakNearby, burstDangerCount: danger.bursts || 0,
    maxHit: summary.maxHit || null, bestMultiKill: summary.bestMultiKill || null,
    closeCalls: summary.closeCalls || { count: 0 }, totalMovedPx: summary.totalMovedPx || 0,
    worstHit: summary.worstHit || null, nemesis: summary.nemesis || null,
    highTierAugs: summary.highTierAugs || null, afterRevive: summary.afterRevive || null,
    stillRatio: summary.stillRatio || 0, favoriteSkillAug: summary.favoriteSkillAug || null,
    topSynergies: summary.topSynergies || null, xpSplit: summary.xpSplit || null,
    peakSpeed: summary.peakSpeed || 0, slowedSec: summary.slowedSec || 0, sprintSec: summary.sprintSec || 0,
    fastestLevelSec: summary.fastestLevelSec ?? null, lv8Sec: summary.lv8Sec ?? null,
    critStats: summary.critStats || null, longestNoHitSec: summary.longestNoHitSec || 0,
    comboAugs: summary.comboAugs || null, atkGrowth: summary.atkGrowth || null,
    maxSingleAttackHits: summary.maxSingleAttackHits || null, nearDeathKills: summary.nearDeathKills || 0,
    peakThreatSec: summary.peakThreatSec || 0, arenaPositioning: summary.arenaPositioning || null,
    highRiskAugs: summary.highRiskAugs || null, hottestThreat: summary.hottestThreat || null,
    biggestOverkill: summary.biggestOverkill || null, unusedSpells: summary.unusedSpells || null,
    turningPointAug: summary.turningPointAug || null, dpsInflation: summary.dpsInflation || null,
    peakShotsNear: summary.peakShotsNear || null, lastTenSec: summary.lastTenSec || null,
    peakNearbyTypes: summary.peakNearbyTypes || null, deathReceipt: summary.deathReceipt || null,
  };
}

function debugBoss(id, boss) {
  const p = playerdb.get(id);
  if (!p || p.hp <= 0) throw new Error('플레이 중이 아닙니다');
  if (p.mode === 'pvp') throw new Error('PvE에서만 쓸 수 있습니다');
  if (p.tutorial && !p.tutorialFinished) throw new Error('튜토리얼이 끝난 뒤 사용할 수 있습니다.');
  const order = Math.max(1, Math.floor(Number(boss) || 1));
  const threat = order * 5;
  const arena = runtime.arenaFor(p._id);
  const bossType = order <= BOSSES.length ? BOSSES[order - 1] : undefined;
  if (!arena.debugJumpTo(threat, Date.now(), bossType)) throw new Error('PvE 방이 아닙니다');
  const startingAugments = p.tutorial || p.dps ? 0 : rules.PVE_DIFFICULTIES[p.difficulty]?.startingAugments || 0;
  while ((p.bonusAugments || 0) < startingAugments + order - 1) progression.grantBossChoiceSync(p._id);
  return { ok: true, threat, bonusAugments: p.bonusAugments || 0 };
}

function attachGameplay(io, { reconnectGraceMs = RECONNECT_GRACE_MS, allowDpsPractice = false } = {}) {
  let previousDpsBuild = null;
  itemdb.setOnChange(row => {
    if (io.engine.clientsCount > 0) io.emit('items:patch', [row]);
  });

  const leaving = new Map();
  const claimed = (pid, except) => [...io.sockets.sockets.values()].some(s => s !== except && s.data && s.data.pid === pid);
  const keep = pid => {
    const timer = pid && leaving.get(pid);
    if (timer) clearTimeout(timer);
    if (pid) leaving.delete(pid);
  };

  io.on('connection', socket => {
    socket.data = { pid: null, missingAt: 0 };
    socket.emit('items:init', itemdb.list());
    socket.on('items:sync', ack => {
      const list = itemdb.list();
      if (typeof ack === 'function') ack(list);
      else socket.emit('items:init', list);
    });
    socket.on('newplayer', (playerid, ack) => {
      socket.data.pid = playerid ? String(playerid) : null;
      keep(socket.data.pid);
      if (typeof ack === 'function') ack({ known: !!playerdb.get(socket.data.pid) });
    });
    // 휴대폰이 페이지를 버려도 이어 할 수 있게, 지금 판을 짧게 적어 돌려준다.
    socket.on('run:snapshot', (_payload, ack) => {
      if (typeof ack !== 'function') return;
      try { ack(runResume.snapshot(playerdb.get(socket.data.pid))); } catch (err) { ack(null); }
    });
    socket.on('player:join', (payload, ack) => {
      try {
        if (payload && payload.mode === 'pvp') throw new Error('PvP mode is no longer available.');
        const now = Date.now();
        const randomDps = payload?.dpsDraft === 'random';
        const dps = allowDpsPractice && payload?.dps ? dpsPractice.create(payload.dps, randomDps ? 'random' : 'manual') : null;
        const repeat = dps && payload.dpsDraft === 'repeat';
        if (repeat && previousDpsBuild?.dps.settings.picks !== dps.settings.picks) {
          throw new Error('같은 빌드의 증강 선택 횟수가 일치하지 않습니다.');
        }
        const id = payload && String(payload.id ?? payload._id);
        keep(id);
        const existing = payload && payload.rejoin ? playerdb.get(id) : null;
        const record = existing || playerdb.addSync(payload);
        socket.data.pid = record._id;
        // 로비 배경 영웅: 실제 전투를 돌리되 기록·출발 증강·기원 축복은 남기지 않는다.
        if (payload?.lobby) {
          record.lobby = true;
          // 로비 영웅은 페이지가 뽑은 스킬·주문(슬롯 제한 없이)을 들고 시작한다.
          record.loadout = rules.validSkills(payload.loadout);
          record.spells = (Array.isArray(payload.spells) ? payload.spells : []).filter((id, i, list) => rules.SPELLS.some(s => s.id === id) && list.indexOf(id) === i);
        }
        if (!existing) {
          if (!payload?.rejoin && !dps && !record.tutorial && !record.lobby) progression.startOriginRun(record);
          runtime.createPveArena(record._id, record.difficulty);
          if (dps) {
            if (repeat) {
              const build = structuredClone(previousDpsBuild);
              const { _id, color } = record;
              Object.assign(record, build, { _id, color });
              dps.phase = 'ready';
              dps.selection = build.dps.selection;
              dps.choices = build.dps.choices;
              dps.arenaSeed = build.dps.arenaSeed;
              record.lastAugmentGrant = null;
            }
            record.dps = dps;
            if (randomDps) progression.chooseRandomDpsBuild(record);
            else if (!repeat) progression.ensureOfferSync(record._id);
          } else {
            const resume = payload.rejoin && !record.tutorial && !record.lobby && payload.resume;
            const resumed = resume && runResume.apply(record, resume, now);
            if (payload.rejoin) {
              const replaced = resumed ? record.replacedRunAugments : payload.replacedRunAugments;
              record.replacedRunAugments = Array.isArray(replaced) ? replaced.filter(id => typeof id === 'string') : [];
            }
            if (resumed) progression.ensureOfferSync(record._id);
            const startingAugments = rules.PVE_DIFFICULTIES[record.difficulty].startingAugments;
            if (!record.tutorial && !record.lobby) {
              if (!payload.rejoin && startingAugments) record.bonusAugments = (record.bonusAugments || 0) + startingAugments;
              if (startingAugments || record.originBlessings.includes('originSpecialist')) {
                progression.ensureOfferSync(record._id);
                record.choosingAugment = !!record.augmentOffer;
              }
            }
            if (resumed) record.choosingAugment = true;
            playLog.start(record, now);
            if (resume) runResume.applyLog(record, resume, now);
          }
        } else runtime.arenaFor(record._id);
        if (record.tutorial && !record.tutorialFinished) progression.ensureOfferSync(record._id);
        const players = [progression.playerPublic(record, now)];
        if (typeof ack === 'function') ack({ ok: true, player: progression.playerRecord(record), players, serverTime: now });
      } catch (err) {
        if (typeof ack === 'function') ack({ ok: false, error: err.message });
      }
    });
    if (allowDpsPractice) socket.on('dps:start', (payload, ack) => {
      try {
        const p = playerdb.get(socket.data.pid);
        if (!p || p._id !== payload?.id) throw new Error('측정 런을 찾을 수 없습니다.');
        const build = p.dps?.phase === 'ready' ? structuredClone(p) : null;
        dpsPractice.start(p, runtime.arenaFor(p._id), payload.settings, Date.now());
        build.dps.arenaSeed = p.dps.arenaSeed;
        previousDpsBuild = build;
        ack({ ok: true, player: progression.playerRecord(p) });
      } catch (err) {
        ack({ ok: false, error: err.message });
      }
    });
    socket.on('mode:switch', (payload, ack) => {
      if (typeof ack === 'function') ack({ ok: false, error: 'PvP mode is no longer available.' });
    });
    socket.on('player:sync', payload => {
      if (!payload) return;
      const known = playerdb.get(payload.id ?? payload._id);
      if (!known) {
        const now = Date.now();
        if (now - socket.data.missingAt > 1000) {
          socket.data.missingAt = now;
          socket.emit('player:missing');
        }
        return;
      }
      if (known.lobby && payload.lobbyView && Number.isFinite(payload.lobbyView.hx) && Number.isFinite(payload.lobbyView.hy)) {
        known.lobbyView = {hx: Math.min(4000, Math.max(100, payload.lobbyView.hx)), hy: Math.min(4000, Math.max(100, payload.lobbyView.hy))};
      }
      const beforeOffer = known.augmentOffer;
      const row = progression.syncSync(payload);
      if (row && !beforeOffer && row.augmentOffer) socket.emit('player:record', progression.playerRecord(row));
    });
    socket.on('enemy:attack', (payload, ack) => {
      try {
        const result = runtime.handleAttack(payload, Date.now());
        if (typeof ack === 'function') ack(result);
      } catch (err) {
        if (typeof ack === 'function') ack({ hits: [], xp: 0, error: 'Invalid attack' });
      }
    });
    socket.on('item:ate', payload => {
      if (!payload) return;
      const picker = payload.playerId && playerdb.get(payload.playerId);
      if (progression.isStealthed(picker, Date.now())) return;
      const row = itemdb.updateSync(payload, { notify: false });
      socket.broadcast.emit('items:patch', [row]);
    });
    socket.on('orb:collect', payload => {
      const pid = socket.data && socket.data.pid;
      if (!pid || !payload || !payload.id) return;
      const p = playerdb.get(pid);
      const now = Date.now();
      if (!p || p.hp <= 0 || progression.isStealthed(p, now) ||
          (p.dps && (p.choosingAugment || !dpsPractice.canFight(p, now)))) return;
      const arena = runtime.arenaFor(pid);
      const orb = arena.collectOrb(payload.id, pid);
      if (orb && orb.kind === 'chest') {
        const opened = arena.openChest(p, Date.now(), orb);
        if (opened.xp) socket.emit('orb:award', { xp: opened.xp, x: orb.x, y: orb.y });
      } else if (orb && orb.kind === 'weapon') arena.takeLootWeapon(pid, orb.weapon);
      else if (orb && orb.kind === 'augment') progression.grantBossChoiceSync(pid, orb.count || 1, !!orb.prismatic);
      else if (orb && orb.golden) {
        arena.goldenGem(p);
        playLog.orbXp(pid, orb.xp);
      } else if (orb && (orb.kind === 'shard' || orb.kind === 'seal' || orb.kind === 'essence')) {
        const delta = { shards: 0, seals: 0, essences: 0 };
        if (orb.kind === 'shard') delta.shards = orb.amount || 0;
        else if (orb.kind === 'seal') delta.seals = orb.amount || 0;
        else if (orb.kind === 'essence') delta.essences = orb.amount || 0;
        p.runWallet = p.runWallet || { shards: 0, seals: 0, essences: 0 };
        p.runWallet.shards += delta.shards;
        p.runWallet.seals += delta.seals;
        p.runWallet.essences += delta.essences;
        p.runShards = p.runWallet.shards;
        socket.emit('currencies:earn', { ...delta, jackpot: !!orb.jackpot, x: orb.x, y: orb.y });
      } else if (orb && orb.heal) {
        const heal = Math.round((p.hpmax || 100) * orb.heal * rules.modifiers(p.augments).healScale);
        progression.applyAttackOutcome(pid, { heal });
        arena.healEvent(p, heal, Date.now());
      } else if (orb) playLog.orbXp(pid, orb.xp);
    });
    socket.on('roulette:resolve', (payload, ack) => {
      const id = payload && payload.id;
      if (!id) { if (typeof ack === 'function') ack({ ok: false }); return; }
      const p = playerdb.get(id);
      const arena = runtime.arenaFor(id);
      const res = p && arena && typeof arena.resolveDoomRoulette === 'function'
        ? arena.resolveDoomRoulette(p, payload.spinId, Date.now())
        : null;
      if (typeof ack === 'function') ack({ ok: !!res, result: res });
    });
    socket.on('player:kill', (payload, ack) => {
      const id = payload && (payload.id || payload);
      if (!id) return;
      const p = playerdb.get(id);
      let result;
      if (p?.dps) {
        dpsPractice.finish(p, Date.now(), payload.reason === 'kill' ? 'death' : 'quit');
        result = dpsPractice.snapshot(p, true);
      }
      const arena = runtime.arenaFor(id);
      const salvaged = arena && typeof arena.salvageShards === 'function' ? arena.salvageShards(id) : { shards: 0, seals: 0, essences: 0 };
      if ((salvaged.shards || salvaged.seals || salvaged.essences) && p) {
        p.runWallet = p.runWallet || { shards: 0, seals: 0, essences: 0 };
        p.runWallet.shards += salvaged.shards || 0;
        p.runWallet.seals += salvaged.seals || 0;
        p.runWallet.essences += salvaged.essences || 0;
        p.runShards = p.runWallet.shards;
        socket.emit('currencies:earn', { ...salvaged, salvaged: true });
      }
      // 결과 화면에 이번 판에서 얻은 재화(줍지 못한 것 회수분 포함)를 보여 준다.
      if (!p?.dps && p) {
        result = {
          runWallet: { ...(p.runWallet || { shards: 0, seals: 0, essences: 0 }) },
          recap: { takenBySource: { ...(p.runTakenBySource || {}) }, deathSource: p.runDeathSource || null },
          build: {
            originBlessings: p.originBlessings || [],
            skills: p.loadout || [],
            spells: p.spells || [],
            augments: (p.augments || []).concat(p.replacedRunAugments || []),
          },
        };
      }
      const summary = playLog.end(id, payload && payload.reason === 'quit' ? 'quit' : 'kill');
      if (result && result.runWallet && summary) result.stats = runStats(summary);
      runtime.removePveArena(id);
      playerdb.removeSync(id);
      if (socket.data.pid === String(id)) socket.data.pid = null;
      if (typeof ack === 'function') ack(result);
    });
    socket.on('player:spell', (payload, ack) => {
      try {
        const id = payload && payload.id;
        const spell = payload && payload.spell;
        const row = progression.castSpellSync(id, spell, runtime.arenaFor(id));
        playLog.spell(id, spell);
        if (typeof ack === 'function') ack({ ok: true, row: progression.playerRecord(row) });
      } catch (err) {
        if (typeof ack === 'function') ack({ ok: false, error: err.message });
      }
    });
    socket.on('augment:choose', (payload, ack) => {
      try {
        if (payload && payload.player) progression.syncSync(payload.player);
        const prev = playerdb.get(payload.id);
        const before = prev ? {
          loadout: [...(prev.loadout || [])],
          spells: [...(prev.spells || [])],
          augments: [...(prev.augments || [])],
        } : {};
        const row = progression.chooseSync(payload.id, payload.augment);
        const arena = runtime.arenaFor(payload.id);
        if (arena && typeof arena.combatState === 'function' && row) {
          const state = arena.combatState(row._id);
          const sk = state && state.skillState;
          const mod = rules.modifiers(row.augments || []);
          const skipAbility = !!(row.tutorial && !row.tutorialFinished);
          cooldownSync.resetChosenCooldowns(state, sk, row, mod, before, payload.augment, Date.now(), rules, rules.AUGMENT_VALS, { skipAbility });
        }
        if (typeof ack === 'function') ack({ ok: true, row: progression.playerRecord(row) });
      } catch (err) {
        if (typeof ack === 'function') ack({ ok: false, error: err.message });
      }
    });
    socket.on('augment:reroll', (payload, ack) => {
      try {
        const row = progression.rerollSync(payload.id, payload.index);
        if (typeof ack === 'function') ack({ ok: true, row: progression.playerRecord(row) });
      } catch (err) {
        if (typeof ack === 'function') ack({ ok: false, error: err.message });
      }
    });
    socket.on('augment:synergyFocus', (payload, ack) => {
      try {
        const row = progression.chooseSynergyFocusSync(payload.id, payload.synergyId);
        if (typeof ack === 'function') ack({ ok: true, row: progression.playerRecord(row) });
      } catch (err) {
        if (typeof ack === 'function') ack({ ok: false, error: err.message });
      }
    });
    socket.on('tutorial:finish', (payload, ack) => {
      try {
        if (!payload || !socket.data.pid || String(payload.id) !== socket.data.pid) throw new Error('현재 연결된 플레이어의 튜토리얼만 완료할 수 있습니다.');
        const row = progression.finishTutorialSync(payload && payload.id);
        if (typeof ack === 'function') ack({ ok: true, row: progression.playerRecord(row) });
      } catch (err) {
        if (typeof ack === 'function') ack({ ok: false, error: err.message });
      }
    });
    socket.on('player:revive', (payload, ack) => {
      try {
        if (!payload || !socket.data.pid || String(payload.id) !== socket.data.pid) throw new Error('현재 연결된 플레이어만 부활할 수 있습니다.');
        const row = progression.reviveSync(payload.id);
        playLog.noteCoinRevive(payload.id);
        const arena = runtime.arenaFor(payload.id);
        if (arena && arena.bleeds) for (const [key, b] of arena.bleeds) if (b && String(b.id) === String(payload.id)) arena.bleeds.delete(key);
        if (typeof ack === 'function') ack({ ok: true, row: progression.playerRecord(row) });
      } catch (err) {
        if (typeof ack === 'function') ack({ ok: false, error: err.message });
      }
    });
    socket.on('disconnect', () => {
      const pid = socket.data && socket.data.pid;
      if (!pid || claimed(pid, socket)) return;
      keep(pid);
      const remove = () => {
        leaving.delete(pid);
        if (claimed(pid, socket) || !playerdb.get(pid)) return;
        playLog.end(pid, 'disconnect');
        runtime.removePveArena(pid);
        playerdb.removeSync(pid);
      };
      if (!(reconnectGraceMs > 0)) return remove();
      const timer = setTimeout(remove, reconnectGraceMs);
      if (timer.unref) timer.unref();
      leaving.set(pid, timer);
    });
  });
  return { detach: () => itemdb.setOnChange(null) };
}

module.exports = { attachGameplay, debugBoss };
