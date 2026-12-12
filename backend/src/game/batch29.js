const rules = require('../../../frontend/src/gameRules');
const cooldownSync = require('./cooldownSync');
const V = rules.AUGMENT_VALS;
const { SKILLS, SPELLS } = rules;
const SKILL_IDS = new Set(SKILLS.map(s => s.id));
const SERVER_SPELLS = new Set(['heal', 'ignite', 'exhaust']);

function near(a, b) {
  return Math.hypot((a.x || 0) - (b.x || 0), (a.y || 0) - (b.y || 0));
}

exports.install = function(EnemyArena) {
  Object.assign(EnemyArena.prototype, {
    batch29Fx(ctx, skill, fxList) {
      const { mod, sk, now } = ctx;
      const own = mod.own || {};
      let out = fxList;
      if (own.scratchTicket && SKILL_IDS.has(skill) && !ctx.copy && !ctx.source && this.icd(sk, 'scratchTicket', V.scratchTicket.intervalMs, now)) {
        const v = V.scratchTicket;
        const jackpotChance = this.luckChance(mod, 0.05);
        const waveChance = this.luckChance(mod, v.waveChance);
        const r = this.random();
        if (r < jackpotChance) {
          ctx.base *= v.jackpotScale;
          ctx.scratchJackpot = v.jackpotScale;
          sk.flags.scratchTicket = { kind: 'jackpot', scale: v.jackpotScale };
          out = out.map(f => Object.assign({}, f, {
            r: f.r ? Math.round(f.r * v.jackpotScale) : f.r,
            len: f.len ? Math.round(f.len * v.jackpotScale) : f.len,
            w: f.w ? Math.round(f.w * v.jackpotScale) : f.w,
          }));
          this.gamblerProcDrop(ctx.id, mod, sk, ctx.pos, now);
        } else if (r < jackpotChance + waveChance) {
          sk.flags.scratchTicket = { kind: 'wave' };
          this.zones.push({ id: `z-${++this.sequence}`, owner: ctx.id, skill: 'scratchTicket',look:'scratchTicket', tag: 'scratchWave', shape: 'circle', x: ctx.pos.x, y: ctx.pos.y, r: v.waveRadius, born: now, armAt: now, nextAt: now, ticksLeft: 1, until: now + 320, power: v.wavePower, base: ctx.base, hitIds: new Set(), aug: true });
          this.gamblerProcDrop(ctx.id, mod, sk, ctx.pos, now);
        } else {
          sk.flags.scratchTicket = { kind: 'stone' };
          const target = this.enemies.filter(e => !(e.spawnUntil>now)&&!(e.invulnUntil>now)&&e.hp > 0 && !e.part && near(e, ctx.player) < v.stoneRange + (e.r || 0)).sort((a, b) => near(a, ctx.player) - near(b, ctx.player))[0];
          const dx = target ? (target.x - ctx.pos.x) / (near(target, ctx.pos) || 1) : ctx.dx;
          const dy = target ? (target.y - ctx.pos.y) / (near(target, ctx.pos) || 1) : ctx.dy;
          this.projectiles.push({ id: `st-${++this.sequence}`, owner: 'player', sourceId: ctx.id, x: ctx.pos.x, y: ctx.pos.y, vx: dx * v.stoneSpeed, vy: dy * v.stoneSpeed, r: v.stoneRadius, damage: Math.max(1, Math.round(ctx.base * v.stonePower)), until: now + Math.round(v.stoneRange / v.stoneSpeed * 1000), kind: 'scratchStone', aug: 'scratchTicket' });
        }
      }
      if (skill === 'needleRain' && own.russianNeedles && out.length) {
        const v = V.russianNeedles;
        const clone = out.map(f => Object.assign({}, f));
        const picks = Math.max(1, Math.floor(clone.length / Math.max(1, v.perNeedles || 6)));
        const pool = clone.map((_, i) => i);
        for (let p = 0; p < picks && pool.length; p++) {
          const idx = pool.splice(Math.floor(this.random() * pool.length), 1)[0];
          clone[idx] = Object.assign({}, clone[idx], {
            power: (clone[idx].power || SKILLS.find(s => s.id === 'needleRain').fx[0].power) * v.specialDamage,
            status: Object.assign({}, clone[idx].status || {}, { stun: v.stunMs }),
            russianSpecial: true,
          });
        }
        out = clone;
        sk.flags.russianNeedles = picks;
      }
      return out;
    },

    batch29Tail(ctx, skill) {
      const { mod, sk, now } = ctx;
      const own = mod.own || {};
      if (skill === 'boomerang' && own.wildBoomerang && !ctx.copy && !ctx.source) {
        const v = V.wildBoomerang;
        const valid = ['gold', 'giant', 'dud'];
        const hasClientWild = valid.includes(ctx.burst && ctx.burst.wild);
        let mode = hasClientWild ? ctx.burst.wild : valid[Math.floor(this.random() * 3)];
        if (!hasClientWild && mode === 'dud' && this.random() < (mod.luck || 0)) {
          mode = this.random() < 0.5 ? 'gold' : 'giant';
        }
        sk.wildBoom = { mode, dropped: 0 };
        sk.flags.wildBoomerang = mode;
        if (mode === 'dud') {
          cooldownSync.shaveServerCooldown(ctx.state, sk, ctx.player, mod, 'boomerang', { pct: v.dudRefund }, now, rules, V);
        }
      }
      if (!ctx.copy && !ctx.source && (mod.synergy?.anomaly || 0) >= 4) {
        sk.lastAnomalyCtx = { at: now, x: ctx.pos.x, y: ctx.pos.y, dx: ctx.dx, dy: ctx.dy, shape: 'circle', r: 165 };
      }
      if (own.slotMachine && SKILL_IDS.has(skill) && !ctx.copy && !ctx.source) {
        const v = V.slotMachine;
        sk.slotCount = (sk.slotCount || 0) + 1;
        if (sk.slotCount >= v.casts) {
          sk.slotCount = 0;
          const syms = ['sword', 'bolt', 'heart'];
          const r0 = syms[Math.floor(this.random() * 3)];
          let r1 = syms[Math.floor(this.random() * 3)];
          let r2 = syms[Math.floor(this.random() * 3)];
          if (r0 !== r1 && r1 !== r2 && r0 !== r2 && this.random() < (mod.luck || 0)) {
            r2 = r0;
          }
          const reels = [r0, r1, r2];
          const counts = { sword: 0, bolt: 0, heart: 0 };
          reels.forEach(s => { counts[s]++; });
          let winSym = null, winCount = 1;
          for (const s of syms) {
            if (counts[s] > winCount) { winCount = counts[s]; winSym = s; }
          }
          if (winCount === 2) {
            if (winSym === 'sword') {
              sk.buffs.push({ dmg: v.pairDamage, until: now + v.pairDamageMs });
            } else if (winSym === 'bolt') {
              const targets = this.enemies.filter(e => !(e.spawnUntil>now)&&!(e.invulnUntil>now)&&e.hp > 0 && !e.part && near(e, ctx.player) < v.boltRange).sort((a, b) => near(a, ctx.player) - near(b, ctx.player)).slice(0, v.pairBoltTargets);
              for (const t of targets) {
                this.damageEnemy(t, Math.max(1, Math.round(ctx.base * v.pairBoltPower)), ctx.id, { flags: { lightning: true, aug: 'slotMachine', fromX: ctx.player.x, fromY: ctx.player.y } }, now);
              }
            } else if (winSym === 'heart') {
              sk.pendingHeal = (sk.pendingHeal || 0) + Math.round((ctx.player.hpmax || 100) * v.pairHeal * mod.healScale);
            }
          } else if (winCount === 3) {
            if (winSym === 'sword') {
              sk.buffs.push({ dmg: v.tripleDamage, until: now + v.tripleDamageMs });
              sk.slotTripleSwordUntil = now + v.tripleDamageMs;
              sk.flags.slotTripleSword = v.tripleDamageMs;
            } else if (winSym === 'bolt') {
              const targets = this.enemies.filter(e => !(e.spawnUntil>now)&&!(e.invulnUntil>now)&&e.hp > 0 && !e.part && near(e, ctx.player) < v.boltRange).sort((a, b) => near(a, ctx.player) - near(b, ctx.player)).slice(0, v.tripleBoltTargets);
              for (const t of targets) {
                this.damageEnemy(t, Math.max(1, Math.round(ctx.base * v.tripleBoltPower)), ctx.id, { flags: { lightning: true, aug: 'slotMachine', fromX: ctx.player.x, fromY: ctx.player.y } }, now);
                if (t.hp > 0 && t.tier !== 'boss') this.applyStatus(t, { stun: v.tripleBoltStunMs }, now, ctx.id, 0);
              }
            } else if (winSym === 'heart') {
              const h = ctx.player.hpmax || 100;
              sk.pendingHeal = (sk.pendingHeal || 0) + Math.round(h * v.tripleHeal * mod.healScale);
              this.giveShield(ctx, h * v.tripleShield, v.tripleShieldMs, 'slotMachine');
              this.invulnerableUntil.set(ctx.id, Math.max(this.invulnerableUntil.get(ctx.id) || 0, now + v.tripleInvulnMs));
              ctx.player.invulnerableUntil = Math.max(ctx.player.invulnerableUntil || 0, now + v.tripleInvulnMs);
            }
          }
          sk.flags.slotMachine = { reels, winSym, winCount };
          if (winCount >= 2) this.gamblerProcDrop(ctx.id, mod, sk, ctx.pos, now);
          const variant = syms.indexOf(r0) + 3 * syms.indexOf(r1) + 9 * syms.indexOf(r2);
          this.addRenderZone('slotMachine','slotMachineReel',ctx.player,now,520,{owner:ctx.id,look:'slotMachineReel',follow:true,r:16,variant});
        }
      }
    },

    batch29Spell(ctx, spellId) {
      const { mod, sk, now } = ctx;
      if (!mod.own.wildCardSpell || !this.icd(sk, 'wildCardSpell', V.wildCardSpell.intervalMs, now)) return;
      const v = V.wildCardSpell;
      const freeChance = this.luckChance(mod, v.freeChance);
      const refundChance = this.luckChance(mod, v.refundChance);
      const r = this.random();
      if (r < freeChance) {
        const equipped = new Set(ctx.player.spells || []);
        const pool = SPELLS.filter(s => s.id !== 'blink' && !equipped.has(s.id) && !(s.pveOnly && this.mode === 'pvp'));
        if (pool.length) {
          const pick = pool[Math.floor(this.random() * pool.length)];
          sk.flags.wildCardSpell = { kind: 'free', id: pick.id };
          this.gamblerProcDrop(ctx.id, mod, sk, ctx.pos, now);
          if (SERVER_SPELLS.has(pick.id)) {
            const refund = sk.spellRefund;
            this.castSpell(ctx.player, pick.id, now);
            sk.spellRefund = refund;
          } else if (pick.id === 'slam') {
            this.boom(ctx.id, 'wildCardSpell', ctx.pos, pick.radius, pick.power * v.freeScale, now, {
              look: 'wildCardSpell', push: pick.push, status: {slow: [pick.slow, pick.slowMs]},
            });
          } else if (rules.specFor(pick.id)) {
            const previous = sk.rouletteNow;
            sk.rouletteNow = pick.id;
            try {
              this.castSkill(ctx.player, ctx.state, mod, {kind: 'cast', id: pick.id,
                x: ctx.pos.x, y: ctx.pos.y, ox: ctx.pos.x, oy: ctx.pos.y, dx: ctx.dx, dy: ctx.dy, copy: true}, now, v.freeScale);
            } finally {
              sk.rouletteNow = previous;
            }
          }
        }
      } else if (r < freeChance + refundChance) {
        const spDef = SPELLS.find(s => s.id === spellId);
        const cd = (spDef?.cooldown || 15000) * (mod.spellCooldown || 1);
        this.shaveCooldowns(ctx, Math.round(cd * v.refundCut));
        sk.flags.wildCardSpell = { kind: 'refund', id: spellId };
        this.gamblerProcDrop(ctx.id, mod, sk, ctx.pos, now);
      } else {
        this.zones.push({ id: `z-${++this.sequence}`, owner: ctx.id, skill: 'wildCardSpell',look:'wildCardSpell', tag: 'jokerBlast', shape: 'circle', x: ctx.pos.x, y: ctx.pos.y, r: v.blastRadius, born: now, armAt: now, nextAt: now, ticksLeft: 1, until: now + 320, power: v.blastPower, push: v.blastPush, base: ctx.base, hitIds: new Set(), aug: true, isExplosion: true });
        sk.flags.wildCardSpell = { kind: 'blast', id: spellId };
      }
    },

    batch29Periodic(p, id, sk, mod, now, { ctxFor, timed }) {
      const own = mod.own || {};
      if (own.doubleOrNothing) timed('doubleOrNothing', V.doubleOrNothing.intervalMs, () => {
        const v = V.doubleOrNothing;
        if (this.random() < this.luckChance(mod, v.winChance)) {
          sk.donWins = Math.min(v.maxWins, (sk.donWins || 0) + 1);
          sk.donBustUntil = 0;
          sk.flags.doubleOrNothing = { win: true, wins: sk.donWins };
          this.gamblerProcDrop(id, mod, sk, p, now);
          this.addRenderZone('doubleOrNothing','doubleOrNothingStreak',p,now,800,{owner:id,look:'doubleOrNothingStreak',follow:true,r:34});
        } else {
          sk.donWins = 0;
          sk.donBustUntil = now + v.intervalMs;
          sk.flags.doubleOrNothing = { win: false, ms: v.intervalMs };
        }
      });

      if (own.goldenCoinFlip) timed('goldenCoinFlip', V.goldenCoinFlip.intervalMs, ctx => {
        const v = V.goldenCoinFlip;
        const edgeC = this.luckChance(mod, v.edgeChance);
        const r = this.random();
        const mode = r < edgeC ? 'edge' : r < edgeC + (1 - edgeC) * 0.5 ? 'heads' : 'tails';
        sk.goldCoin = { mode, until: now + v.durationMs };
        sk.flags.goldenCoinFlip = { mode, ms: v.durationMs };
        if (mode === 'tails' || mode === 'edge') {
          this.giveShield(ctx, (p.hpmax || 100) * v.shield, v.durationMs, 'goldenCoinFlip');
        }
        if (mode === 'edge') {
          this.addRenderZone('goldenCoinFlip','goldenCoinEdge',p,now,720,{owner:id,look:'goldenCoinEdge',follow:true,r:31});
          this.shaveCooldowns(ctx, v.edgeRefundMs);
          this.gamblerProcDrop(id, mod, sk, p, now);
        }
      });

      if (own.cursedDice) timed('cursedDice', V.cursedDice.intervalMs, () => {
        const v = V.cursedDice;
        let roll = 1 + Math.floor(this.random() * 20);
        if (roll <= 10 && this.random() < (mod.luck || 0)) {
          roll = Math.max(roll, 1 + Math.floor(this.random() * 20));
        }
        sk.d20 = { roll, until: now + v.durationMs };
        sk.flags.cursedDice = { roll, ms: v.durationMs };
        this.addRenderZone('cursedDice','cursedDiceRoll',p,now,750,{owner:id,look:'cursedDiceRoll',follow:true,r:28});
        if (roll > 10) this.gamblerProcDrop(id, mod, sk, p, now);
        if (roll === 20) {
          this.invulnerableUntil.set(id, Math.max(this.invulnerableUntil.get(id) || 0, now + v.nat20InvulnMs));
          p.invulnerableUntil = Math.max(p.invulnerableUntil || 0, now + v.nat20InvulnMs);
        }
      });

      if (own.casinoRoyale) {
        const v = V.casinoRoyale;
        if (sk.casino && sk.casino.rule === 'bust' && !sk.casino.settled && now >= sk.casino.until) {
          sk.casino.settled = true;
          this.boom(id, 'casinoRoyale', { x: p.x, y: p.y }, v.bustSurviveRadius, v.bustSurvivePower, now, { look: 'casinoBustBlast', tag: 'goldJackpot' });
          sk.pendingHeal = (sk.pendingHeal || 0) + Math.round((p.hpmax || 100) * v.bustSurviveHeal * mod.healScale);
          sk.flags.casinoSurvive = 1;
        }
        if (sk.casino && sk.casino.rule === 'blackjack' && sk.casino.until > now) {
          let boss = null, bestD = Infinity;
          for (const e of this.enemies) {
            if (!(e.hp > 0) || e.tier !== 'boss') continue;
            const d = Math.hypot(e.x - p.x, e.y - p.y);
            if (d < bestD) { bestD = d; boss = e; }
          }
          if (boss && this.icd(sk, 'casinoBossCard', v.bossCardIntervalMs, now)) {
            const dist = bestD || 1;
            const ctx = { player: p, id, state: this.combatState(id, p.lv || 1), sk, mod, now, dx: (boss.x - p.x) / dist, dy: (boss.y - p.y) / dist };
            this.addZone(ctx, 'casinoRoyale', {
              look: 'casinoBlackjackCard', shape: 'circle', at: 'self', r: 22,
              flight: { range: v.bossCardRange, speed: v.bossCardSpeed, contactRadius: 28, pursuit: boss },
              power: v.bossCardPower, once: true, tag: 'casinoBlackjackCard'
            }, { aug: true });
          }
        }
        timed('casinoRoyale', v.intervalMs, () => {
          const rulesList = ['gold', 'allIn', 'blackjack', 'bust', 'jackpot777'];
          let rule;
          if (this.random() < this.luckChance(mod, v.jackpotChance)) {
            rule = 'jackpot777';
          } else {
            const base = ['gold', 'allIn', 'blackjack', 'bust'];
            rule = base[Math.floor(this.random() * base.length)];
            if (rule === 'bust' && this.random() < (mod.luck || 0)) {
              const good = ['gold', 'allIn', 'blackjack'];
              rule = good[Math.floor(this.random() * good.length)];
            }
          }
          sk.casino = { rule, until: now + v.durationMs, settled: false };
          sk.flags.casinoRoyale = { rule, ms: v.durationMs };
          const variant = rulesList.indexOf(rule);
          this.addRenderZone('casinoRoyale', 'casinoRoyaleRule', p, now, 2400, { owner: id, look: 'casinoRoyaleRule', follow: true, r: 28, variant });
        });
      }
    },

    batch29Incoming(p, id, sk, mod, amount, ev, now) {
      const own = mod.own || {};
      if (own.bluffGuard && amount > 0) {
        const v = V.bluffGuard;
        if (this.random() < this.luckChance(mod, v.chance)) {
          const ctx = { player: p, id, state: this.combatState(id, p.lv || 1), sk, mod, now };
          this.giveShield(ctx, (p.hpmax || 100) * v.shield, v.shieldMs, 'bluffGuard');
          sk.flags.bluffGuard = { ok: true, ms: v.shieldMs };
          this.addRenderZone('bluffGuard','bluffGuardProc',p,now,240,{owner:id,look:'bluffGuardProc',follow:true,r:32});
          this.reward(id).hits.push({ id: `bluff-${++this.sequence}`, x: p.x, y: p.y, damage: 0, dodge: true });
          this.onResolveBlock(id, sk, mod, now);
          return { skip: true, mult: 1 };
        }
        sk.buffs.push({ dmg: 0, steal: 0, speed: 1 + v.speed, until: now + v.speedMs });
        sk.flags.bluffGuard = { ok: false, ms: v.speedMs };
      }
      let mult = 1;
      if (own.goldenCoinFlip && sk.goldCoin && sk.goldCoin.until > now && (sk.goldCoin.mode === 'tails' || sk.goldCoin.mode === 'edge')) {
        mult *= 1 - V.goldenCoinFlip.damageCut;
      }
      if (own.casinoRoyale && sk.casino && sk.casino.until > now) {
        if (sk.casino.rule === 'allIn') mult *= V.casinoRoyale.allInTaken;
      }
      if (own.risingFervor && amount > 0 && (sk.fervorStacks || 0) > 0) {
        sk.fervorStacks = Math.floor(sk.fervorStacks * (1 - V.risingFervor.hitLossRatio));
        sk.flags.risingFervor = sk.fervorStacks;
      }
      return { skip: false, mult };
    },

    batch29PreHit(e, amount, credit, attacker, mod, info, now) {
      if (!mod || !attacker) return { amount, info };
      const st = this.attackState.get(credit);
      const sk = st && this.sk(st);
      if (!sk) return { amount, info };
      const own = mod.own || {};

      if (own.doubleOrNothing && info.sword) {
        const v = V.doubleOrNothing;
        if (now < (sk.donBustUntil || 0)) amount = Math.round(amount * v.bustDamage);
        else if ((sk.donWins || 0) > 0) amount = Math.round(amount * (1 + sk.donWins * v.damageStep));
      }
      if (own.goldenCoinFlip && sk.goldCoin && sk.goldCoin.until > now && (sk.goldCoin.mode === 'heads' || sk.goldCoin.mode === 'edge')) {
        amount = Math.round(amount * (1 + V.goldenCoinFlip.damage));
      }
      if (own.cursedDice && sk.d20 && sk.d20.until > now) {
        const v = V.cursedDice, r = sk.d20.roll;
        if (r === 1) amount = Math.round(amount * v.fumbleDamage);
        else if (r >= 11 && r <= 19) amount = Math.round(amount * (1 + v.highDamage));
        else if (r === 20) {
          amount = Math.round(amount * v.nat20Damage);
          info = { ...info, critRolled: true, flags: { ...info.flags, crit: true } };
        }
      }
      if (own.casinoRoyale && sk.casino && sk.casino.until > now) {
        const v = V.casinoRoyale;
        if (sk.casino.rule === 'gold' || sk.casino.rule === 'jackpot777') {
          if (!info.flags?.crit) amount = Math.round(amount * this.critMultiplier(e, this.combatState(credit, attacker.lv || 1), mod, (mod.critChance || 0) + (mod.allCritChance || 0), now));
          info = { ...info, critRolled: true, flags: { ...info.flags, crit: true } };
          if (now >= (e.casinoGoldAt || 0)) {
            e.casinoGoldAt = now + v.goldEnemyIcdMs;
            this.dropOrb(e.x, e.y, v.goldCrystalXp);
          }
        } else if (sk.casino.rule === 'blackjack') {
          if (e.tier !== 'boss' && e.hp <= e.hpmax * v.execHpBelow) {
            amount = Math.max(amount, e.hp);
            info = { ...info, flags: { ...info.flags, execute: true } };
          }
        }
      }
      if (own.risingFervor && (sk.fervorStacks || 0) > 0) {
        amount = Math.round(amount * (1 + sk.fervorStacks * V.risingFervor.damagePerStack));
      }
      return { amount, info };
    },

    batch29PostCrit(e, amount, credit, attacker, mod, info, now) {
      if (!mod || !attacker) return amount;
      const st = this.attackState.get(credit);
      const sk = st && this.sk(st);
      if (!sk) return amount;
      const own = mod.own || {};

      if (own.persistentAim && info.sword) {
        const v = V.persistentAim;
        if (info.flags?.crit) {
          if (this.random() >= this.luckChance(mod, v.keepChance)) sk.persistCrit = 0;
        } else {
          const step = Math.max(1, this.stackStep(sk, 'persistentAim', 1, mod));
          const cap = v.maxChance * (mod.stackCapMult || 1);
          sk.persistCrit = Math.min(cap, Math.round(((sk.persistCrit || 0) + step * v.chanceStep) * 1000) / 1000);
        }
      }

      if (own.jackpotOverdrive) {
        const v = V.jackpotOverdrive;
        const fever = now < (sk.jackpotFeverUntil || 0);
        const icdMs = fever ? v.feverIcdMs : v.icdMs;
        if (now >= (sk.jackpotIcdAt || 0)) {
          const baseC = info.flags?.crit ? v.critChance : v.baseChance;
          const chance = this.luckChance(mod, baseC * (fever ? v.feverMult : 1));
          if (this.random() < chance) {
            sk.jackpotIcdAt = now + icdMs;
            amount = Math.round(amount * v.damage);
            this.boom(credit, 'jackpotOverdrive', e, v.blastRadius, v.blastPower, now, {look:'jackpotOverdrive', tag: 'goldJackpot' });
            if (fever) {
              const ctx = { player: attacker, id: credit, state: st, sk, mod, now };
              this.shaveCooldowns(ctx, v.feverRefundMs);
            } else if (now >= (sk.jackpotFeverCdAt || 0)) {
              sk.jackpotFeverUntil = now + v.feverMs;
              sk.jackpotFeverCdAt = now + v.feverCooldownMs;
              sk.flags.jackpotFever = v.feverMs;
            }
            sk.flags.jackpot777 = { x: Math.round(e.x), y: Math.round(e.y) };
            this.gamblerProcDrop(credit, mod, sk, e, now);
          }
        }
      }

      if (own.risingFervor && !info.flags?.aug && this.icd(sk, 'risingFervor', V.risingFervor.gainIcdMs, now)) {
        const v = V.risingFervor;
        const gain = Math.max(1, this.stackStep(sk, 'risingFervor', 1, mod));
        const cap = this.stackCap(v.maxStacks, mod);
        sk.fervorStacks = Math.min(cap, (sk.fervorStacks || 0) + gain);
        if (sk.fervorStacks >= cap) {
          sk.fervorStacks = 0;
          sk.fervorFullUntil = now + 5000;
          this.boom(credit, 'risingFervor', attacker, v.blastRadius, v.blastPower, now, {look:'risingFervor', tag: 'fervorBlast' });
          for (let i = 0; i < v.crystals; i++) {
            const a = this.random() * Math.PI * 2;
            this.reward(credit).drops.push({ id: `fv-${++this.sequence}`, x: attacker.x + Math.cos(a) * 40, y: attacker.y + Math.sin(a) * 40, xp: v.crystalXp });
          }
        }
        sk.flags.risingFervor = sk.fervorStacks;
      }

      return amount;
    },
  });
};
