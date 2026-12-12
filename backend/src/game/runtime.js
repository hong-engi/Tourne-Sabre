const { EnemyArena } = require('./enemies');
const playerdb = require('../db/playerdb');
const progression = require('./progression');
const { playLog } = require('./playLog');
const dpsPractice = require('./dpsPractice');
const { hpCap } = require('../../../frontend/src/gameRules');
const pveArenas = new Map();
let timer = null;
let ioRef = null;

function setIo(io) {
  ioRef = io;
}

function publishBossDefeat(playerId, bossType) {
  const player = playerdb.get(playerId);
  if (player?.hp > 0) player.hp = hpCap(player.hpmax, player.augments);
  playLog.boss(playerId, Date.now(), bossType);
  if (!ioRef) return;
  for (const socket of ioRef.sockets.sockets.values()) {
    if (String(socket.data?.pid) === String(playerId)) socket.emit('boss:defeated', bossType);
  }
}

function createPveArena(id, difficulty = 'normal', meta = playerdb.get(id)?.meta) {
  const key = String(id);
  const a = new EnemyArena(Math.random, {
    mode: 'pve',
    difficulty,
    lobby: !!playerdb.get(id)?.lobby,
    bossPool: meta?.unlockedBossSets,
    onBossDefeat: publishBossDefeat,
    onBossStart: (pid, bossType) => playLog.bossStart(pid, bossType, Date.now()),
    onVariantKill: (pid, variantId) => playLog.noteVariantKill(pid, variantId),
    onFieldEventClear: (pid) => playLog.noteFieldEvent(pid),
    grantFieldOffer: progression.grantFieldChoiceSync,
    onGimmickBreak: (pid) => playLog.noteGimmickBreak(pid),
  });
  pveArenas.set(key, a);
  return a;
}

function removePveArena(id) {
  if (id == null) return;
  pveArenas.delete(String(id));
}

function arenaFor(id) {
  const p = id != null ? playerdb.get(id) : null;
  if (!p || p.mode !== 'pve') return null;
  return pveArenas.get(String(p._id)) || createPveArena(p._id, p.difficulty);
}

function reset() {
  pveArenas.clear();
}

// The swing runs on a copy (packet position and poses), so carry back what its
// hit and kill hooks wrote onto the player: kill-driven stacks, timers and direct heals.
const KEPT_ON_ATTACK = ['smallWinStacks', 'healVitalGrowthStacks', 'goldenKills', 'devoured'];
const KEPT_UNTIL_ON_ATTACK = ['invulnerableUntil', 'sleepUntil'];
function keepAttackWrites(stored, attacker, hpBefore) {
  KEPT_ON_ATTACK.forEach(k => { if (attacker[k] !== stored[k]) stored[k] = attacker[k]; });
  KEPT_UNTIL_ON_ATTACK.forEach(k => {
    if ((attacker[k] || 0) > (stored[k] || 0)) stored[k] = attacker[k];
  });
  if (attacker.hp > hpBefore && stored.hp === hpBefore) {
    stored.hp = Math.min(hpCap(stored.hpmax, stored.augments), attacker.hp);
  }
}

function handleAttack(body, now = Date.now()) {
  const stored = body && playerdb.get(body.id);
  if (!stored || stored.hp <= 0 || stored.mode !== 'pve') throw new Error('Active PvE player not found.');
  if (!dpsPractice.canFight(stored, now)) return { hits: [], xp: 0 };
  const attacker = { ...stored, poses: body.poses, bursts: body.bursts };
  const pos = body.pos || {};
  if (Number.isFinite(pos.x) && Number.isFinite(pos.y)) {
    attacker.x = pos.x;
    attacker.y = pos.y;
  }
  const targetArena = arenaFor(stored._id);
  const hpBefore = stored.hp;
  const result = targetArena.attack(attacker, now);
  const windDemonstrated = attacker.tutorialWindStep > (stored.tutorialWindStep || 0);
  if (windDemonstrated) stored.tutorialWindStep = attacker.tutorialWindStep;
  keepAttackWrites(stored, attacker, hpBefore);
  playLog.attack(attacker._id, result, now, targetArena.threat(now).level);
  const updated = progression.applyAttackOutcome(attacker._id, result, now);
  if (updated && result.heal > 0) targetArena.healEvent(updated, result.heal, now);
  if (updated && (updated.hp !== hpBefore || windDemonstrated || result.heal || result.hpCost || result.shield || result.shieldAdd || result.shieldGained)) {
    result.record = progression.playerRecord(updated);
  }
  return result;
}

function applyArenaStep(targetArena, arenaPlayers, now) {
  const events = targetArena.step(arenaPlayers, now);
  playLog.tick(arenaPlayers, targetArena, now);

  for (const c of targetArena.playerCorrections) {
    playerdb.applyPhysicsCorrection(c);
  }
  for(const p of arenaPlayers)targetArena.clampBossPlayer(p,now);
  targetArena.physicsLedger = new Map(
    arenaPlayers.map(p => [
      String(p._id),
      {
        seq: p.physicsSeq || 0,
        x: p.physicsX || 0,
        y: p.physicsY || 0,
        vx: p.physicsVx || 0,
        vy: p.physicsVy || 0,
        hits: p.physicsHits || [],
      },
    ])
  );

  for (const event of events) {
    if (event.type === 'orbXp') {
      playLog.orbXp(event.id, event.xp);
      if (ioRef) {
        for (const socket of ioRef.sockets.sockets.values()) {
          if (socket.data && String(socket.data.pid) === String(event.id)) {
            socket.emit('orb:award', { xp: event.xp, x: event.x, y: event.y });
          }
        }
      }
      continue;
    }
    const change = progression.damageSync(event.id, event.amount, now, event.brinkUntil, event.source);
    if (change?.after.originReviveUsed) targetArena.triggerOriginRevive(playerdb.get(event.id), now);
    if (change && change.after && change.after.lastStandTriggeredAt) {
      playLog.noteLastStand(event.id);
      const p = playerdb.get(event.id);
      if (p) targetArena.triggerLastStandKnockback(p, now);
    }
    if (change) playLog.damage(event.id, { source: event.source, raw: event.amount, ...change });
  }
}

function filterStateForPlayer(state, me, range = 1600) {
  if (!state || !me) return state;
  const mx = me.x || 0;
  const my = me.y || 0;
  const inRange = (x, y, pad = 0) => Math.abs((x || 0) - mx) <= range + pad && Math.abs((y || 0) - my) <= range + pad;
  return {
    ...state,
    // Bosses and elites stay visible at any range so the minimap can show them.
    enemies: state.enemies.filter(e => e.tier === 'boss' || e.tier === 'elite' || inRange(e.x, e.y, e.r || 0)),
    projectiles: state.projectiles.filter(s => inRange(s.x, s.y, 120)),
    hazards: state.hazards.filter(h => inRange(h.x, h.y, h.r || h.length || 0)),
    blasts: state.blasts.filter(b => inRange(b.x, b.y, b.r || 0)),
    skillZones: state.skillZones.filter(z => inRange(z.x, z.y, z.r || z.length || 0)),
    walls: state.walls.filter(w => inRange(w.x, w.y, w.length || 0)),
    decoys: state.decoys.filter(d => inRange(d.x, d.y)),
    tamedVariants: (state.tamedVariants || []).filter(a => inRange(a.x, a.y, a.r)),
    variantCores: (state.variantCores || []).filter(c => inRange(c.x, c.y, 40)),
    orbs: (state.orbs || []).filter(o => (!o.owner || o.owner === String(me._id)) && (o.kind === 'capture' || inRange(o.x, o.y, o.r || 0))),
  };
}

function arenaState(arena, me, now) {
  const state = arena.state(now);
  state.mode = 'pve';
  state.t = now; // lets sword poses name the snapshot they were drawn against
  state.players = [progression.playerPublic(me, now)];
  return filterStateForPlayer(state, me);
}

function stateForPlayer(id, now = Date.now()) {
  const me = playerdb.get(id);
  if (!me || me.hp <= 0 || me.mode !== 'pve') return null;
  return arenaState(arenaFor(me._id), me, now);
}

function holdsForRevive(p) {
  return !!p && p.mode === 'pve' && !p.dps && !p.tutorial;
}

function tick(now = Date.now()) {
  for (const id of pveArenas.keys()) {
    const p = playerdb.get(id);
    if (!p || p.mode !== 'pve' || (p.hp <= 0 && !holdsForRevive(p))) pveArenas.delete(id);
  }

  // A fallen solo player keeps a frozen arena while the client offers a revive.
  const players = playerdb.list().filter(p => p.hp > 0 || holdsForRevive(p));
  for (const p of players) p.reviveHold = p.hp <= 0;
  const pvePlayers = players.filter(p => p.mode === 'pve');
  const connected = ioRef ? ioRef.engine.clientsCount : 0;
  // Save idle CPU when all arenas are completely empty and nobody is connected.
  if (!players.length && !pveArenas.size && !connected) return;

  for (const p of pvePlayers) {
    // 로비 배경 영웅: 주문·증강의 체력 소모까지 매 틱 되돌려 체력을 무한으로 유지한다.
    if (p.lobby && p.hp < p.hpmax) p.hp = p.hpmax;
    const targetArena = arenaFor(p._id);
    if (p.lobby) targetArena.lobbyView = p.lobbyView;
    if (dpsPractice.canFight(p, now)) applyArenaStep(targetArena, [p], now);
    const autoShards = targetArena.drainAutoShards(now);
    if (autoShards.length && ioRef) {
      for (const orb of autoShards) {
        const delta = { shards: 0, seals: 0, essences: 0 };
        if (orb.kind === 'shard') delta.shards = orb.amount || 0;
        else if (orb.kind === 'seal') delta.seals = orb.amount || 0;
        else if (orb.kind === 'essence') delta.essences = orb.amount || 0;
        p.runWallet = p.runWallet || { shards: 0, seals: 0, essences: 0 };
        p.runWallet.shards += delta.shards;
        p.runWallet.seals += delta.seals;
        p.runWallet.essences += delta.essences;
        p.runShards = p.runWallet.shards;
        ioRef.emit('currencies:earn', { ...delta, jackpot: !!orb.jackpot, x: orb.x, y: orb.y });
      }
    }
  }

  if (ioRef && connected > 0) {
    for (const socket of ioRef.sockets.sockets.values()) {
      const pid = socket.data && socket.data.pid;
      const me = pid && playerdb.get(pid);
      if (!me) continue;
      const playerArena = me.hp > 0 ? arenaFor(me._id) : null;
      const debuffs = playerArena?.playerDebuffs(me, now) ?? null;
      // A dead player gets no more arena frames, but must still receive the
      // final hp=0 record below, or the client never learns it died.
      if (playerArena && (!me.dps || ['warmup', 'measure'].includes(me.dps.phase))) {
        (socket.volatile || socket).emit('arena:state', arenaState(playerArena, me, now));
      }
      const record = progression.playerRecord(me, debuffs);
      const key = JSON.stringify(record);
      if (socket.data.lastMe === key) continue;
      socket.data.lastMe = key;
      socket.emit('arena:me', record);
    }
  }
}

function start(io) {
  if (io) ioRef = io;
  if (timer) return;
  timer = setInterval(() => {
    try {
      tick(Date.now());
    } catch (err) {
      console.error('AI update failed:', err.message);
    }
  }, 50);
}

function stop() {
  if (!timer) return;
  clearInterval(timer);
  timer = null;
}

module.exports = {
  pveArenas,
  arenaFor,
  createPveArena,
  removePveArena,
  reset,
  start,
  stop,
  tick,
  setIo,
  handleAttack,
  stateForPlayer,
  filterStateForPlayer,
};
