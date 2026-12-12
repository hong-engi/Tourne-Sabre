'use strict';

const rules = require('../../../frontend/src/gameRules');
const { AUGMENT_VALS: V, modifiers, PLAYER_BASE } = rules;
const cooldownSync = require('./cooldownSync');

function H(p) { return Math.max(1, (p && p.hpmax) || 100); }
function near(a, b) { return Math.hypot((a.x || 0) - (b.x || 0), (a.y || 0) - (b.y || 0)); }

function luckJackpotWeight(baseWeight, maxWeight, luck) {
  const l = Math.max(0, Math.min(1, luck || 0));
  return baseWeight + (maxWeight - baseWeight) * l;
}

const DEG = Math.PI / 180;

// Exact painted wedge boundaries (in standard Canvas radians, 12 o'clock = -90 deg)
// measured directly from 1233-doom, 1234-blind, 1235-fate-floor wheel sprites so
// icons, highlights, and pointer landing align 100% with the pixel-art wedges.
function buildSlots(kind, luck) {
  if (kind === 'doom') {
    const v = V.doomRoulette;
    const jpProb = luckJackpotWeight(v.jackpotWeight, v.jackpotLuckMax, luck);
    const rest = (100 - jpProb) / 5;
    const raw = [
      { key: 'jackpot',   label: '황금 잭팟',     color: '#ffd84a', startDeg: -99.5, endDeg: -80.5, prob: jpProb,       jackpot: true },
      { key: 'explosion', label: '대파멸 폭발',   color: '#ff3b5c', startDeg: -80.5, endDeg:   0.0, prob: rest * 1.05 },
      { key: 'charge',    label: '×2 충전',       color: '#ff6b4a', startDeg:   0.0, endDeg:  60.0, prob: rest * 0.94 },
      { key: 'bumper',    label: '파멸의 범퍼카', color: '#38e8ff', startDeg:  60.0, endDeg: 120.0, prob: rest * 1.05 },
      { key: 'gravity',   label: '중력 붕괴',     color: '#9c6bff', startDeg: 120.0, endDeg: 180.0, prob: rest * 1.00 },
      { key: 'frenzy',    label: '광란의 심판',   color: '#ff9d2e', startDeg: 180.0, endDeg: 260.5, prob: rest * 0.96 },
    ];
    return normalizeSlots(raw);
  }
  if (kind === 'blind') {
    const v = V.blindRoulette;
    const jpProb = luckJackpotWeight(v.jackpotWeight, v.jackpotLuckMax, luck);
    const rest = (100 - jpProb) / 4;
    const raw = [
      { key: 'jackpot', label: '황금 잭팟',   color: '#ffd84a', startDeg: -104.0, endDeg: -76.0, prob: jpProb,       jackpot: true },
      { key: 'shatter', label: '섬광 파쇄',   color: '#5ce6ff', startDeg:  -76.0, endDeg:  14.5, prob: rest * 1.04 },
      { key: 'heal',    label: '생명의 축복', color: '#4cff9a', startDeg:   14.5, endDeg:  90.0, prob: rest * 0.99 },
      { key: 'bolts',   label: '연쇄 벼락',   color: '#78b4ff', startDeg:   90.0, endDeg: 165.5, prob: rest * 0.99 },
      { key: 'blind',   label: '암흑 실명',   color: '#b46cff', startDeg:  165.5, endDeg: 256.0, prob: rest * 0.98 },
    ];
    return normalizeSlots(raw);
  }
  // fate floor roulette (9 painted wedges on 1235-fate-floor-roulette-wheel.png)
  const v = V.fateFloorRoulette;
  const jpProb = luckJackpotWeight(v.jackpotWeight, v.jackpotLuckMax, luck);
  const rest = (100 - jpProb) / 8;
  const raw = [
    { key: 'jackpot', label: '황금 잭팟',   color: '#ffd84a', startDeg: -103.0, endDeg: -77.0, prob: jpProb,       jackpot: true },
    { key: 'beam',    label: '파멸 광선',   color: '#54e8ff', startDeg:  -77.0, endDeg: -45.0, prob: rest * 0.95 },
    { key: 'blast',   label: '발밑 대폭발', color: '#ff5d6c', startDeg:  -45.0, endDeg:   0.0, prob: rest * 1.05 },
    { key: 'bolts',   label: '추적 낙뢰',   color: '#8ab8ff', startDeg:    0.0, endDeg:  45.0, prob: rest * 1.05 },
    { key: 'freeze',  label: '빙결 발판',   color: '#8ef6ff', startDeg:   45.0, endDeg:  90.0, prob: rest * 1.15 },
    { key: 'beam',    label: '파멸 광선',   color: '#54e8ff', startDeg:   90.0, endDeg: 135.0, prob: rest * 0.95 },
    { key: 'beam',    label: '파멸 광선',   color: '#54e8ff', startDeg:  135.0, endDeg: 180.0, prob: rest * 0.95 },
    { key: 'blast',   label: '발밑 대폭발', color: '#ff5d6c', startDeg:  180.0, endDeg: 225.0, prob: rest * 1.00 },
    { key: 'bolts',   label: '추적 낙뢰',   color: '#8ab8ff', startDeg:  225.0, endDeg: 257.0, prob: rest * 0.90 },
  ];
  return normalizeSlots(raw);
}

function normalizeSlots(raw) {
  const out = [];
  for (let i = 0; i < raw.length; i++) {
    const start = raw[i].startDeg * DEG;
    const end = raw[i].endDeg * DEG;
    out.push({
      key: raw[i].key,
      label: raw[i].label,
      color: raw[i].color,
      jackpot: !!raw[i].jackpot,
      prob: raw[i].prob,
      start,
      end,
      span: end - start,
    });
  }
  return out;
}

function pickSlotIndex(slots, rng) {
  let total = 0;
  for (let i = 0; i < slots.length; i++) total += (slots[i].prob || slots[i].span || 1);
  let roll = rng() * total;
  for (let i = 0; i < slots.length; i++) {
    roll -= (slots[i].prob || slots[i].span || 1);
    if (roll <= 0) return i;
  }
  return slots.length - 1;
}

function targetableEnemies(arena, p, range, now) {
  return arena.enemies.filter(
    e => !(e.spawnUntil > now) && !(e.invulnUntil > now) && e.hp > 0 && !e.part && near(e, p) < range + (e.r || 0)
  );
}

function pushBlast(arena, x, y, r, kind, now, extra) {
  const b = { id: `rb-${++arena.sequence}`, x, y, r, kind: kind || 'nova', at: now, born: now };
  if (extra) Object.assign(b, extra);
  arena.blasts.push(b);
}

// Spawn a crisp multi-ring cluster of native-scale pixel explosions instead of stretching
// a single small sprite to huge radii (prevents giant blocky low-res pixels on large AoEs).
function spawnExplosionCluster(arena, id, aug, center, totalRadius, now, opts) {
  const look = (opts && opts.look) || 'giantShatterBurst';
  const blastKind = (opts && opts.blastKind) || 'bomb';
  const dur = (opts && opts.dur) || 460;
  const baseR = Math.min(135, Math.max(95, Math.round(totalRadius * 0.34)));
  arena.addRenderZone(aug, look, center, now, dur, { owner: id, look, r: baseR });
  if (blastKind) pushBlast(arena, center.x, center.y, baseR, blastKind, now);
  if (totalRadius >= 220) {
    const innerN = 6;
    const innerDist = totalRadius * 0.48;
    const innerR = Math.min(120, Math.round(baseR * 0.88));
    for (let i = 0; i < innerN; i++) {
      const a = (i * Math.PI * 2) / innerN;
      const pt = { x: center.x + Math.cos(a) * innerDist, y: center.y + Math.sin(a) * innerDist };
      arena.addRenderZone(aug, look, pt, now, dur + 40, { owner: id, look, r: innerR });
      if (blastKind && i % 2 === 0) pushBlast(arena, pt.x, pt.y, innerR, blastKind, now);
    }
  }
  if (totalRadius >= 320) {
    const outerN = 10;
    const outerDist = totalRadius * 0.84;
    const outerR = Math.min(115, Math.round(baseR * 0.84));
    for (let i = 0; i < outerN; i++) {
      const a = (i * Math.PI * 2) / outerN + 0.18;
      const pt = { x: center.x + Math.cos(a) * outerDist, y: center.y + Math.sin(a) * outerDist };
      arena.addRenderZone(aug, look, pt, now, dur + 80, { owner: id, look, r: outerR });
      if (blastKind && i % 2 === 0) pushBlast(arena, pt.x, pt.y, outerR, blastKind, now);
    }
  }
}

const rouletteMethods = {
  // Called from periodicAugments for every living player
  stepRoulettes(p, id, sk, mod, now, ctxFor, timed) {
    const own = mod.own;
    const base = this.skillBase(p, mod, sk, now);

    // 1. Active ongoing roulette effects (bumper car, gravity collapse, frenzy, blind heal regen, blind wheel projectiles, shatter waves)
    this.tickRouletteEffects(p, id, sk, mod, base, now);

    // 2. Doom Roulette (paused central wheel)
    if (own.doomRoulette) {
      const v = V.doomRoulette;
      const interval = this.lab ? Math.min(v.intervalMs, 4800) : v.intervalMs;
      if (sk.doomPending) {
        // Safety fallback if client never resolves (e.g. headless test)
        if (now >= sk.doomPending.fallbackAt) {
          this.resolveDoomRoulette(p, sk.doomPending.spinId, now);
        }
      } else {
        timed('doomRoulette', interval, () => {
          const slots = buildSlots('doom', mod.luck || 0);
          const winIdx = pickSlotIndex(slots, () => this.random());
          const spinId = `dr-${++this.sequence}`;
          const mult = sk.doomMult || 1;
          sk.doomPending = {
            spinId,
            slots,
            winIdx,
            mult,
            startedAt: now,
            fallbackAt: now + 22000,
          };
          sk.flags.doomRouletteSpin = {
            spinId,
            slots,
            winIdx,
            mult,
            spinMs: v.spinMs,
            lab: !!this.lab,
          };
        });
      }
    }

    // 3. Blind Roulette (realtime huge translucent sawtooth wheel covering center screen)
    if (own.blindRoulette) {
      const v = V.blindRoulette;
      const interval = this.lab ? Math.min(v.intervalMs, 4000) : v.intervalMs;
      if (sk.blindPending && now >= sk.blindPending.resolveAt) {
        const pend = sk.blindPending;
        sk.blindPending = null;
        this.executeBlindRoulette(p, id, sk, mod, base, pend, now);
      } else if (sk.blindPending) {
        // Active spinning sawtooth rim shreds enemies & clears shots on contact!
        if (now >= (sk.blindPending.nextSawAt || 0)) {
          sk.blindPending.nextSawAt = now + (v.sawTickMs || 220);
          const sawDmg = Math.max(1, Math.round(base * (v.sawPower || 0.75)));
          const inner = v.sawInner || 170;
          const outer = v.sawOuter || 350;
          for (const e of this.enemies) {
            if (e.hp <= 0 || e.part || e.spawnUntil > now || e.invulnUntil > now) continue;
            const d = near(e, p);
            const er = e.r || 16;
            if (d <= outer + er && d >= Math.max(0, inner - er)) {
              this.damageEnemy(e, sawDmg, id, { flags: { aug: 'blindRoulette', shock: true, fromX: p.x, fromY: p.y } }, now);
              if (e.hp > 0 && !e.fixed && e.type !== 'segment') {
                const dx = e.x - p.x;
                const dy = e.y - p.y;
                const len = Math.hypot(dx, dy) || 1;
                // Tangential spin + slight outward kick from spinning sawtooth blades
                const tx = -dy / len;
                const ty = dx / len;
                const k = (v.sawPush || 260) * (e.tier === 'boss' ? 0.25 : 1) / Math.max(0.5, e.mass || 1);
                e.pushVx = (e.pushVx || 0) + (tx * 0.75 + (dx / len) * 0.45) * k;
                e.pushVy = (e.pushVy || 0) + (ty * 0.75 + (dy / len) * 0.45) * k;
              }
            }
          }
          // Sawtooth rim also shreds enemy projectiles passing through it
          for (const s of this.projectiles) {
            if (s.owner !== 'enemy' || s.until <= now || s.unblockable) continue;
            const d = Math.hypot(s.x - p.x, s.y - p.y);
            if (d <= outer + (s.r || 8) && d >= Math.max(0, inner - (s.r || 8))) {
              this.clearShot(s, id, now);
            }
          }
        }
      } else {
        timed('blindRoulette', interval, () => {
          const slots = buildSlots('blind', mod.luck || 0);
          const winIdx = pickSlotIndex(slots, () => this.random());
          const spinId = `br-${++this.sequence}`;
          sk.blindPending = {
            spinId,
            slots,
            winIdx,
            resolveAt: now + v.spinMs,
            nextSawAt: now + 120,
          };
          sk.flags.blindRouletteSpin = {
            spinId,
            slots,
            winIdx,
            spinMs: v.spinMs,
          };
        });
      }
    }

    // 4. Fate Floor Roulette (realtime floor wheel under knight)
    if (own.fateFloorRoulette) {
      const v = V.fateFloorRoulette;
      const interval = this.lab ? Math.min(v.intervalMs, 3400) : v.intervalMs;
      if (sk.fatePending && now >= sk.fatePending.resolveAt) {
        const pend = sk.fatePending;
        sk.fatePending = null;
        this.executeFateFloorRoulette(p, id, sk, mod, base, pend, now);
      } else if (!sk.fatePending) {
        timed('fateFloorRoulette', interval, () => {
          const slots = buildSlots('fate', mod.luck || 0);
          const winIdx = pickSlotIndex(slots, () => this.random());
          const winAngle = this.random() * Math.PI * 2;
          const spinId = `fr-${++this.sequence}`;
          sk.fatePending = {
            spinId,
            slots,
            winIdx,
            winAngle,
            radius: v.radius,
            resolveAt: now + v.spinMs,
          };
          sk.flags.fateFloorSpin = {
            spinId,
            slots,
            winIdx,
            winAngle,
            radius: v.radius,
            spinMs: v.spinMs,
          };
        });
      }
    }
  },

  tickRouletteEffects(p, id, sk, mod, base, now) {
    // A. Bumper Car mode (stays active as long as shield > 0)
    if (sk.bumperActive) {
      const v = V.doomRoulette;
      const hasShield = (p.shield || 0) > 0 && (p.shieldUntil || 0) > now;
      if (!hasShield && now > (sk.bumperGrantedAt || 0) + 320) {
        this.bumperCarPop(p, id, sk, mod, now);
      } else {
        sk.flags.bumperCar = { active: true, speed: v.bumperSpeed, mult: sk.bumperMult || 1 };
        // Ram nearby enemies on contact while driving
        const pr = (p.r || PLAYER_BASE.r || 25) + 16;
        for (const e of this.enemies) {
          if (e.hp <= 0 || e.part || e.spawnUntil > now || e.invulnUntil > now) continue;
          const d = near(e, p);
          if (d <= pr + (e.r || 20)) {
            this.bumperCarRam(p, id, sk, mod, e, now);
          }
        }
      }
    }

    // B. Gravity Collapse (0.9s pull -> shatter explosion)
    if (sk.gravityCollapse) {
      const g = sk.gravityCollapse;
      if (now < g.until) {
        const list = targetableEnemies(this, p, V.doomRoulette.range, now);
        for (const e of list) {
          if (e.fixed) continue;
          const dx = g.x - e.x;
          const dy = g.y - e.y;
          const dist = Math.hypot(dx, dy);
          if (dist > 14) {
            const pull = (e.tier === 'boss' ? 140 : 420) * (1 / Math.max(0.6, e.mass || 1));
            e.pushVx = (e.pushVx || 0) + (dx / dist) * pull * 0.25;
            e.pushVy = (e.pushVy || 0) + (dy / dist) * pull * 0.25;
          }
        }
      } else {
        sk.gravityCollapse = null;
        const v = V.doomRoulette;
        const mult = g.mult || 1;
        const r = Math.min(720, Math.round(320 * (1 + (mult - 1) * 0.22)));
        pushBlast(this, g.x, g.y, r, 'bomb', now);
        this.addRenderZone('doomRoulette', 'wellEnd', g, now, 480, { owner: id, look: 'wellEnd', r });
        const list = this.enemies.filter(e => !(e.spawnUntil > now) && !(e.invulnUntil > now) && e.hp > 0 && !e.part && Math.hypot(e.x - g.x, e.y - g.y) <= r + (e.r || 0));
        const dmg = Math.max(1, Math.round(base * v.gravityPower * mult));
        for (const e of list) {
          this.damageEnemy(e, dmg, id, { flags: { aug: 'doomRoulette', shock: true, fromX: g.x, fromY: g.y } }, now);
          if (e.hp > 0) {
            e.skSlow = Math.min(e.skSlow || 1, 1 - v.gravitySlow);
            e.skSlowUntil = Math.max(e.skSlowUntil || 0, now + v.gravitySlowMs);
          }
        }
        sk.flags.doomFx = { kind: 'gravityPop', x: g.x, y: g.y, r };
      }
    }

    // C. Frenzy of Judgment (8s continuous cooldown reset)
    if (sk.frenzyUntil && now < sk.frenzyUntil) {
      sk.flags.resetAll = true;
      const state = this.attackState.get(id);
      if (state) cooldownSync.applyServerRefunds(state, sk, p, mod, now, rules, V);
    }

    // D. Blind Roulette Healing Regen (5% max HP per sec for 5s)
    if (sk.blindHealRegen) {
      const hr = sk.blindHealRegen;
      if (now >= hr.nextAt && now <= hr.until + 80) {
        hr.nextAt += 1000;
        const amount = Math.max(1, Math.round(H(p) * hr.rate * (mod.healScale || 1)));
        sk.pendingHeal = (sk.pendingHeal || 0) + amount;
      }
      if (now > hr.until) sk.blindHealRegen = null;
    }

    // E. Blind Roulette Shatter Waves (expanding outward from player)
    if (sk.shatterWaves && sk.shatterWaves.length) {
      const next = [];
      for (const w of sk.shatterWaves) {
        const t = Math.min(1, (now - w.born) / w.durationMs);
        const curR = w.maxR * t;
        for (const e of this.enemies) {
          if (e.hp <= 0 || e.part || e.spawnUntil > now || e.invulnUntil > now || w.hitIds.has(e.id)) continue;
          if (Math.hypot(e.x - w.x, e.y - w.y) <= curR + (e.r || 0)) {
            w.hitIds.add(e.id);
            this.damageEnemy(e, w.dmg, id, { flags: { aug: 'blindRoulette', shock: true, fromX: w.x, fromY: w.y } }, now);
            if (e.hp > 0) {
              e.skSlow = Math.min(e.skSlow || 1, 1 - w.slow);
              e.skSlowUntil = Math.max(e.skSlowUntil || 0, now + w.slowMs);
            }
          }
        }
        // Clear enemy projectiles caught by the expanding shockwave
        for (const s of this.projectiles) {
          if (s.owner === 'enemy' && s.until > now && !s.unblockable && Math.hypot(s.x - w.x, s.y - w.y) <= curR + (s.r || 8)) {
            this.clearShot(s, id, now);
          }
        }
        if (t < 1) next.push(w);
      }
      sk.shatterWaves = next;
    }

    // F. Blind Roulette Jackpot Giant Wheel Projectiles
    if (sk.blindWheels && sk.blindWheels.length) {
      const next = [];
      for (const wh of sk.blindWheels) {
        const dt = Math.min(0.1, Math.max(0.016, (now - wh.lastAt) / 1000));
        wh.lastAt = now;
        wh.x += wh.vx * dt;
        wh.y += wh.vy * dt;
        wh.angle = (wh.angle || 0) + dt * 11;
        // Damage enemies on contact (every 280ms per enemy for grinding feel)
        for (const e of this.enemies) {
          if (e.hp <= 0 || e.part || e.spawnUntil > now || e.invulnUntil > now) continue;
          if (Math.hypot(e.x - wh.x, e.y - wh.y) <= wh.r + (e.r || 16)) {
            if (now >= (wh.hitCd[e.id] || 0)) {
              wh.hitCd[e.id] = now + 280;
              this.damageEnemy(e, wh.dmg, id, { flags: { aug: 'blindRoulette', shock: true, fromX: wh.x, fromY: wh.y } }, now);
            }
          }
        }
        // Wipe enemy projectiles touched by the giant spinning wheel
        for (const s of this.projectiles) {
          if (s.owner === 'enemy' && s.until > now && !s.unblockable && Math.hypot(s.x - wh.x, s.y - wh.y) <= wh.r + (s.r || 8)) {
            this.clearShot(s, id, now);
          }
        }
        if (now < wh.until) next.push(wh);
      }
      sk.blindWheels = next;
    }
  },

  bumperCarRam(p, id, sk, mod, e, now) {
    const v = V.doomRoulette;
    const seen = e.bumperHitAt || (e.bumperHitAt = {});
    if (now < (seen[id] || 0)) return false;
    seen[id] = now + v.bumperHitIcdMs;
    const mult = sk.bumperMult || 1;
    const base = this.skillBase(p, mod, sk, now);
    const dmg = Math.max(1, Math.round(base * v.bumperHitPower * mult));
    const r = Math.round(v.bumperHitRadius * Math.min(1.8, 1 + (mult - 1) * 0.15));
    pushBlast(this, e.x, e.y, r, 'bomb', now);
    this.addRenderZone('doomRoulette', 'shieldRetort', e, now, 360, { owner: id, look: 'shieldRetort', r });
    for (const t of this.enemies) {
      if (t.hp <= 0 || t.part || t.spawnUntil > now || t.invulnUntil > now) continue;
      if (Math.hypot(t.x - e.x, t.y - e.y) <= r + (t.r || 0)) {
        this.damageEnemy(t, dmg, id, { flags: { aug: 'doomRoulette', shock: true, fromX: p.x, fromY: p.y } }, now);
        if (t.hp > 0 && !t.fixed && t.type !== 'segment') {
          const dx = t.x - p.x;
          const dy = t.y - p.y;
          const d = Math.hypot(dx, dy) || 1;
          const k = v.bumperPush * (t.tier === 'boss' ? 0.35 : 1) / Math.max(0.5, t.mass || 1);
          t.pushVx = (t.pushVx || 0) + (dx / d) * k;
          t.pushVy = (t.pushVy || 0) + (dy / d) * k;
          t.staggerUntil = Math.max(t.staggerUntil || 0, now + 350);
        }
      }
    }
    return true;
  },

  bumperCarPop(p, id, sk, mod, now) {
    if (!sk.bumperActive) return;
    sk.bumperActive = false;
    const v = V.doomRoulette;
    const mult = sk.bumperMult || 1;
    const base = this.skillBase(p, mod, sk, now);
    const r = Math.round(v.bumperPopRadius * Math.min(2, 1 + (mult - 1) * 0.2));
    const dmg = Math.max(1, Math.round(base * v.bumperPopPower * mult));
    spawnExplosionCluster(this, id, 'doomRoulette', p, r, now, { look: 'giantShatterBurst', blastKind: 'bomb', dur: 480 });
    for (const e of targetableEnemies(this, p, r, now)) {
      this.damageEnemy(e, dmg, id, { flags: { aug: 'doomRoulette', shock: true, fromX: p.x, fromY: p.y } }, now);
      if (e.hp > 0 && !e.fixed && e.type !== 'segment') {
        const dx = e.x - p.x;
        const dy = e.y - p.y;
        const d = Math.hypot(dx, dy) || 1;
        const k = v.bumperPush * 1.2 * (e.tier === 'boss' ? 0.35 : 1) / Math.max(0.5, e.mass || 1);
        e.pushVx = (e.pushVx || 0) + (dx / d) * k;
        e.pushVy = (e.pushVy || 0) + (dy / d) * k;
      }
    }
    const until = now + v.bumperPopInvulnMs;
    this.invulnerableUntil.set(id, Math.max(this.invulnerableUntil.get(id) || 0, until));
    p.invulnerableUntil = Math.max(p.invulnerableUntil || 0, until);
    sk.flags.bumperCar = { active: false, popped: true, x: p.x, y: p.y, r };
  },

  // Triggered when frontend finishes the paused Doom Roulette spin
  resolveDoomRoulette(p, spinId, now) {
    if (!p) return null;
    const id = String(p._id);
    const state = this.attackState.get(id);
    if (!state) return null;
    const sk = this.sk(state);
    const pend = sk.doomPending;
    if (!pend || (spinId && pend.spinId !== spinId)) return null;
    sk.doomPending = null;

    const mod = modifiers(p.augments);
    const v = V.doomRoulette;
    const base = this.skillBase(p, mod, sk, now);
    const slot = pend.slots[pend.winIdx] || pend.slots[0];

    if (slot.key === 'charge') {
      sk.doomMult = Math.min(v.multMax, (sk.doomMult || 1) * 2);
      sk.flags.doomRouletteResult = { key: 'charge', label: `×${sk.doomMult} 파멸 충전!`, mult: sk.doomMult };
      return { key: 'charge', mult: sk.doomMult };
    }

    const mult = sk.doomMult || 1;
    sk.doomMult = 1;

    const runExplosion = () => {
      const list = targetableEnemies(this, p, v.range, now);
      const blastR = Math.min(920, Math.round(520 * (1 + (mult - 1) * 0.15)));
      spawnExplosionCluster(this, id, 'doomRoulette', p, Math.min(480, blastR), now, { look: 'giantShatterBurst', blastKind: 'bomb', dur: 520 });
      for (const e of list) {
        const isBoss = e.tier === 'boss';
        const missingBonus = isBoss ? 1 : (1 + Math.max(0, 1 - e.hp / Math.max(1, e.hpmax || 1)) * 0.75);
        const dmg = Math.max(1, Math.round(base * (isBoss ? v.doomBossPower : v.doomPower) * missingBonus * mult));
        this.damageEnemy(e, dmg, id, { flags: { aug: 'doomRoulette', shock: true, fromX: p.x, fromY: p.y } }, now);
        if (isBoss && e.hp > 0) {
          // Direct boss stun (2s) as requested
          e.stunUntil = Math.max(e.stunUntil || 0, now + v.doomBossStunMs);
        }
      }
    };

    const runBumper = () => {
      sk.bumperActive = true;
      sk.bumperMult = mult;
      sk.bumperGrantedAt = now;
      const shieldAmt = Math.round(H(p) * v.bumperShield);
      sk.pendingShield = Math.max(sk.pendingShield || 0, shieldAmt);
      sk.pendingShieldMs = Math.max(sk.pendingShieldMs || 0, 600000);
      sk.pendingShieldCap = Math.max(sk.pendingShieldCap || 0.6, v.bumperShield + 0.1);
      // Also apply immediately on player so bumper stays active right away
      p.shield = Math.max(p.shield || 0, shieldAmt);
      p.shieldUntil = Math.max(p.shieldUntil || 0, now + 600000);
      sk.flags.bumperCar = { active: true, speed: v.bumperSpeed, mult };
    };

    const runGravity = () => {
      sk.gravityCollapse = { x: p.x, y: p.y, until: now + v.gravityMs, mult };
      sk.flags.doomFx = { kind: 'gravityPull', x: p.x, y: p.y, ms: v.gravityMs };
    };

    const runFrenzy = () => {
      const ms = v.frenzyMs;
      sk.frenzyUntil = Math.max(sk.frenzyUntil || 0, now + ms);
      sk.buffs.push({ dmg: v.frenzyDamage * mult, steal: 0, until: now + ms });
      sk.flags.doomFrenzy = ms;
      sk.flags.resetAll = true;
      cooldownSync.applyServerRefunds(state, sk, p, mod, now, rules, V);
    };

    if (slot.key === 'jackpot') {
      runExplosion();
      runBumper();
      runGravity();
      runFrenzy();
      this.reward(id).xp += Math.round(v.jackpotXp * mult);
      sk.flags.doomRouletteResult = { key: 'jackpot', label: '황금 잭팟!! 모든 파멸 개방!', mult, jackpot: true };
    } else if (slot.key === 'explosion') {
      runExplosion();
      sk.flags.doomRouletteResult = { key: 'explosion', label: '대파멸 폭발!', mult };
    } else if (slot.key === 'bumper') {
      runBumper();
      sk.flags.doomRouletteResult = { key: 'bumper', label: '파멸의 범퍼카 변신!', mult };
    } else if (slot.key === 'gravity') {
      runGravity();
      sk.flags.doomRouletteResult = { key: 'gravity', label: '중력 붕괴!', mult };
    } else if (slot.key === 'frenzy') {
      runFrenzy();
      sk.flags.doomRouletteResult = { key: 'frenzy', label: '광란의 심판!', mult };
    }
    return { key: slot.key, mult };
  },

  executeBlindRoulette(p, id, sk, mod, base, pend, now) {
    const v = V.blindRoulette;
    const slot = pend.slots[pend.winIdx] || pend.slots[0];

    if (slot.key === 'jackpot') {
      // Giant spinning roulette wheel projectile!
      const list = targetableEnemies(this, p, v.range, now).sort((a, b) => near(a, p) - near(b, p));
      let ang = p.sw_angle || 0;
      if (list.length) ang = Math.atan2(list[0].y - p.y, list[0].x - p.x);
      sk.blindWheels = sk.blindWheels || [];
      sk.blindWheels.push({
        id: `bw-${++this.sequence}`,
        x: p.x,
        y: p.y,
        vx: Math.cos(ang) * v.jackpotSpeed,
        vy: Math.sin(ang) * v.jackpotSpeed,
        r: v.jackpotRadius,
        angle: 0,
        lastAt: now,
        until: now + v.jackpotFlightMs,
        dmg: Math.max(1, Math.round(base * v.jackpotPower)),
        hitCd: {},
      });
      this.reward(id).xp += v.jackpotXp;
      sk.flags.blindRouletteResult = { key: 'jackpot', label: '황금 잭팟! 파멸 원판 투척!', jackpot: true };
      return;
    }

    if (slot.key === 'shatter') {
      sk.shatterWaves = sk.shatterWaves || [];
      sk.shatterWaves.push({
        x: p.x,
        y: p.y,
        born: now,
        durationMs: 460,
        maxR: v.shatterRadius,
        dmg: Math.max(1, Math.round(base * v.shatterPower)),
        slow: v.shatterSlow,
        slowMs: v.shatterSlowMs,
        hitIds: new Set(),
      });
      pushBlast(this, p.x, p.y, v.shatterRadius, 'bomb', now);
      this.addRenderZone('blindRoulette', 'iceShatter', p, now, 520, { owner: id, look: 'iceShatter', r: v.shatterRadius });
      sk.flags.blindRouletteResult = { key: 'shatter', x: p.x, y: p.y, r: v.shatterRadius };
      return;
    }

    if (slot.key === 'heal') {
      sk.blindHealRegen = { until: now + v.healMs, nextAt: now + 1000, rate: v.healPerSec };
      // Push nearby enemies away immediately
      this.addRenderZone('blindRoulette', 'sanctuary', p, now, 850, { owner: id, look: 'sanctuary', follow: true, r: v.healPushRadius });
      for (const e of targetableEnemies(this, p, v.healPushRadius, now)) {
        if (!e.fixed && e.type !== 'segment') {
          const dx = e.x - p.x;
          const dy = e.y - p.y;
          const d = Math.hypot(dx, dy) || 1;
          const k = v.healPush * (e.tier === 'boss' ? 0.35 : 1) / Math.max(0.5, e.mass || 1);
          e.pushVx = (e.pushVx || 0) + (dx / d) * k;
          e.pushVy = (e.pushVy || 0) + (dy / d) * k;
          e.staggerUntil = Math.max(e.staggerUntil || 0, now + 300);
        }
      }
      sk.flags.blindRouletteResult = { key: 'heal', label: '생명의 축복!' };
      return;
    }

    if (slot.key === 'bolts') {
      const list = targetableEnemies(this, p, v.boltRange, now)
        .sort((a, b) => near(a, p) - near(b, p))
        .slice(0, v.boltTargets);
      const dmg = Math.max(1, Math.round(base * v.boltPower));
      for (const e of list) {
        this.damageEnemy(e, dmg, id, { flags: { aug: 'blindRoulette', smite: true, lightning: true, fromX: e.x, fromY: e.y - 300 } }, now);
        pushBlast(this, e.x, e.y, 70, 'rouletteBolt', now);
      }
      sk.flags.blindRouletteResult = { key: 'bolts', label: '연쇄 벼락!' };
      return;
    }

    if (slot.key === 'blind') {
      const list = targetableEnemies(this, p, v.range, now);
      for (const e of list) {
        e.blindUntil = Math.max(e.blindUntil || 0, now + v.blindMs);
        e.skSlow = Math.min(e.skSlow || 1, 1 - v.blindSlow);
        e.skSlowUntil = Math.max(e.skSlowUntil || 0, now + v.blindMs);
        this.cancelDash(e, now);
      }
      sk.buffs.push({ dmg: v.blindDamage, steal: 0, until: now + v.blindMs });
      this.addRenderZone('blindRoulette', 'exhaustRing', p, now, 650, { owner: id, look: 'exhaustRing', r: 420 });
      sk.flags.blindRouletteResult = { key: 'blind', label: '암흑 실명!' };
    }
  },

  executeFateFloorRoulette(p, id, sk, mod, base, pend, now) {
    const v = V.fateFloorRoulette;
    const slot = pend.slots[pend.winIdx] || pend.slots[0];
    const ang = pend.winAngle || 0;

    if (slot.key === 'jackpot') {
      // 360-degree omnidirectional beams + huge blast + XP
      const dmg = Math.max(1, Math.round(base * v.jackpotPower));
      const hitSet = new Set();
      spawnExplosionCluster(this, id, 'fateFloorRoulette', p, v.jackpotBlastRadius, now, { look: 'giantShatterBurst', blastKind: 'bomb', dur: 500 });
      for (let k = 0; k < 8; k++) {
        const ra = ang + (k * Math.PI) / 4;
        this.addRenderZone('fateFloorRoulette', 'laserPointer', p, now, 480, { owner: id, look: 'laserPointer', kind: 'line', angle: ra, length: v.beamLen, width: 64 });
      }
      for (const e of targetableEnemies(this, p, v.beamLen, now)) {
        const d = near(e, p);
        let hit = d <= v.jackpotBlastRadius + (e.r || 0);
        if (!hit) {
          // Check 8 omnidirectional rays
          const ea = Math.atan2(e.y - p.y, e.x - p.x);
          for (let k = 0; k < 8; k++) {
            const ra = ang + (k * Math.PI) / 4;
            const diff = Math.abs(Math.atan2(Math.sin(ea - ra), Math.cos(ea - ra)));
            if (diff <= 0.16) { hit = true; break; }
          }
        }
        if (hit && !hitSet.has(e.id)) {
          hitSet.add(e.id);
          this.damageEnemy(e, dmg, id, { flags: { aug: 'fateFloorRoulette', shock: true, fromX: p.x, fromY: p.y } }, now);
        }
      }
      this.reward(id).xp += v.jackpotXp;
      sk.flags.fateFloorResult = { key: 'jackpot', label: '황금 잭팟!', winAngle: ang, radius: v.radius, jackpot: true };
      return;
    }

    if (slot.key === 'beam') {
      const dmg = Math.max(1, Math.round(base * v.beamPower));
      const half = v.beamSpread * 0.5;
      for (const e of targetableEnemies(this, p, v.beamLen, now)) {
        const ea = Math.atan2(e.y - p.y, e.x - p.x);
        const diff = Math.abs(Math.atan2(Math.sin(ea - ang), Math.cos(ea - ang)));
        if (diff <= half + Math.atan2((e.r || 16), Math.max(40, near(e, p)))) {
          this.damageEnemy(e, dmg, id, { flags: { aug: 'fateFloorRoulette', shock: true, fromX: p.x, fromY: p.y } }, now);
        }
      }
      this.addRenderZone('fateFloorRoulette', 'laserPointer', p, now, 480, { owner: id, look: 'laserPointer', kind: 'line', angle: ang, length: v.beamLen, width: 96 });
      sk.flags.fateFloorResult = { key: 'beam', winAngle: ang, len: v.beamLen, spread: v.beamSpread, radius: v.radius };
      return;
    }

    if (slot.key === 'blast') {
      const dmg = Math.max(1, Math.round(base * v.blastPower));
      spawnExplosionCluster(this, id, 'fateFloorRoulette', p, v.blastRadius, now, { look: 'giantShatterBurst', blastKind: 'bomb', dur: 460 });
      for (const e of targetableEnemies(this, p, v.blastRadius, now)) {
        this.damageEnemy(e, dmg, id, { flags: { aug: 'fateFloorRoulette', shock: true, fromX: p.x, fromY: p.y } }, now);
        if (e.hp > 0 && !e.fixed && e.type !== 'segment') {
          const dx = e.x - p.x;
          const dy = e.y - p.y;
          const d = Math.hypot(dx, dy) || 1;
          const k = v.blastPush * (e.tier === 'boss' ? 0.35 : 1) / Math.max(0.5, e.mass || 1);
          e.pushVx = (e.pushVx || 0) + (dx / d) * k;
          e.pushVy = (e.pushVy || 0) + (dy / d) * k;
        }
      }
      sk.flags.fateFloorResult = { key: 'blast', label: '발밑 대폭발!', winAngle: ang, radius: v.blastRadius };
      return;
    }

    if (slot.key === 'bolts') {
      const targets = targetableEnemies(this, p, v.boltRange, now)
        .sort((a, b) => near(a, p) - near(b, p))
        .slice(0, v.boltCount);
      const dmg = Math.max(1, Math.round(base * v.boltPower));
      for (const t of targets) {
        this.damageEnemy(t, dmg, id, { flags: { aug: 'fateFloorRoulette', smite: true, lightning: true, fromX: t.x, fromY: t.y - 300 } }, now);
        pushBlast(this, t.x, t.y, v.boltRadius, 'rouletteBolt', now);
        // Small splash around bolt impact
        for (const e of this.enemies) {
          if (e.id === t.id || e.hp <= 0 || e.part || e.spawnUntil > now || e.invulnUntil > now) continue;
          if (Math.hypot(e.x - t.x, e.y - t.y) <= v.boltRadius + (e.r || 0)) {
            this.damageEnemy(e, Math.max(1, Math.round(dmg * 0.5)), id, { flags: { aug: 'fateFloorRoulette', shock: true, fromX: t.x, fromY: t.y } }, now);
          }
        }
      }
      sk.flags.fateFloorResult = { key: 'bolts', label: '추적 낙뢰!', winAngle: ang, radius: v.radius };
      return;
    }

    if (slot.key === 'freeze') {
      const dmg = Math.max(1, Math.round(base * v.freezePower));
      spawnExplosionCluster(this, id, 'fateFloorRoulette', p, v.radius, now, { look: 'iceBreak', blastKind: null, dur: 480 });
      for (const e of targetableEnemies(this, p, v.radius, now)) {
        this.damageEnemy(e, dmg, id, { flags: { aug: 'fateFloorRoulette', shock: true, fromX: p.x, fromY: p.y } }, now);
        if (e.hp > 0) {
          // Freeze ALL enemies inside the floor disc, INCLUDING BOSSES!
          e.stunUntil = Math.max(e.stunUntil || 0, now + v.freezeMs);
          e.iceRootUntil = Math.max(e.iceRootUntil || 0, now + v.freezeMs);
        }
      }
      sk.flags.fateFloorResult = { key: 'freeze', label: '빙결 발판!', winAngle: ang, radius: v.radius };
    }
  },
};

module.exports = { rouletteMethods, buildSlots };
