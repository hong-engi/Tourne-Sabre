const rules = require('../../../frontend/src/gameRules');
const V = rules.AUGMENT_VALS;

function near(a, b) {
  return Math.hypot((a.x || 0) - (b.x || 0), (a.y || 0) - (b.y || 0));
}

function luckChance(mod, base) {
  return Math.min(0.95, Math.max(0, base) * (1 + (mod?.luck || 0)));
}

function stackStep(sk, key, baseGain, mod) {
  const acc = sk.stackAcc || (sk.stackAcc = {});
  const mult = 1 + (mod?.stackRate || 0);
  const next = (acc[key] || 0) + baseGain * mult;
  const whole = Math.floor(next + 1e-9);
  acc[key] = next - whole;
  return whole;
}

function stackCap(baseCap, mod, allowUncap = true) {
  if (!allowUncap) return baseCap;
  return Math.max(1, Math.round(baseCap * (mod?.stackCapMult || 1)));
}

function countFullStacks(p, sk, mod, now) {
  if (sk && mod) {
    sk.stackRate = mod.stackRate || 0;
    sk.stackCapMult = mod.stackCapMult || 1;
  }
  if (!p || !sk || !(mod?.synergy?.stacking >= 9)) return 0;
  const own = mod.own || {};
  const capMult = mod.stackCapMult || 1;
  let full = Math.max(0, Math.min(12, Math.floor(p.skillState?.clientFullStacks || 0)));
  if (own.persistentAim && (sk.persistCrit || 0) >= V.persistentAim.maxChance * capMult - 1e-5) full++;
  if (own.risingFervor && ((sk.fervorStacks || 0) >= stackCap(V.risingFervor.maxStacks, mod) || (sk.fervorFullUntil || 0) > now)) full++;
  if (own.bossPunch && (sk.punch || 0) >= stackCap(V.bossPunch.max, mod)) full++;
  if (own.eraserSword && (sk.erase?.filter(u => u > now).length || 0) >= stackCap(V.eraserSword.max, mod)) full++;
  if (own.zigzagRun && (sk.zigzagBuffs?.filter(buff => buff.until > now).length || 0) >= stackCap(V.zigzagRun.maxStacks, mod)) full++;
  if (own.sustainedFire && sk.sustain && now - sk.sustain.last <= V.sustainedFire.resetMs) {
    const stepMs = Math.max(100, V.sustainedFire.stepMs / (1 + (mod.stackRate || 0)));
    const cur = Math.floor((now - sk.sustain.start) / stepMs) * V.sustainedFire.damage;
    if (cur >= V.sustainedFire.max * capMult - 1e-5) full++;
  }
  if (own.giantEvolution && rules.giantEvoStacks(p.augments, p.lv || 1, p.giantEvoBase) >= stackCap(V.giantEvolution.maxStacks, mod)) full++;
  if (own.overhealShield && p.shieldUntil > now && (p.shield || 0) >= (p.hpmax || 100) * V.overhealShield.cap * capMult - 2) full++;
  if (own.bloodFuelOverdrive && sk.overdrive && (sk.overdrive.stacks || 0) >= stackCap(V.bloodFuelOverdrive.maxStacks, mod)) full++;
  if (own.parryRage && (sk.parryRageUntil || 0) > now && (sk.parryRage || 0) >= stackCap(V.parryRage.maxStacks, mod)) full++;
  if (own.healVitalGrowth && (sk.healGrowthStacks || 0) >= stackCap(Math.round(V.healVitalGrowth.maxCap / V.healVitalGrowth.damagePerStack), mod)) full++;
  if (own.healOverhealFury && (sk.b35furyUntil || 0) > now && (sk.b35fury || 0) >= stackCap(V.healOverhealFury.maxStacks, mod)) full++;
  if (own.ghostPhaseDodge && (sk.b35dodgeUntil || 0) > now && (sk.b35dodge || 0) >= stackCap(Math.round(V.ghostPhaseDodge.maxBonus / V.ghostPhaseDodge.damagePerPass), mod)) full++;
  if (own.shockAbsorb && (sk.stored || 0) >= V.shockAbsorb.cap * capMult * Math.max(1, rules.stats(p.lv || 1, p.augments).damage) - 1) full++;
  if (own.turretOverclock && sk.turretStacks && Object.values(sk.turretStacks).some(v => v >= stackCap(V.turretOverclock.maxStacks, mod))) full++;
  if (own.goldenAge && (p.goldenKills || 0) >= stackCap(V.goldenAge.max, mod)) full++;
  if (own.creatorGift) {
    const silvers = (p.augments || []).filter(id => rules.AUGMENTS.find(a => a.id === id)?.tier === 'silver').length;
    if (silvers >= V.creatorGift.maxSilver) full++;
  }
  if (own.collectorDream && (p.skippedAugments || []).length >= V.collectorDream.max) full++;
  return full;
}

function buildBonusSkills(sk, mod, now) {
  const syn = mod?.synergy || {};
  const list = [];
  const pushCd = (id, name, color, icon, nextAt, cd, until, dur, description) => {
    const active = until > now;
    const activeRemaining = active ? Math.max(0, until - now) : 0;
    const remaining = active ? 0 : Math.max(0, (nextAt || 0) - now);
    list.push({ id, name, color, icon, remaining, cooldown: cd, active, activeRemaining, duration: dur, description });
  };
  if (syn.toy >= 4) {
    const cd = syn.toy >= 9 ? 7000 : syn.toy >= 6 ? 9000 : 10000;
    const dur = syn.toy >= 6 ? 4500 : 4000;
    pushCd('toyBox', '장난감 상자', '#f472b6', 'toy', sk.synToyBoxAt, cd, sk.synToyBounceUntil || 0, dur, '장난감 기믹을 소환하고 튕기는 충격파를 발동합니다.');
  }
  if (syn.gambler >= 9) {
    pushCd('fateDice', '운명의 주사위', '#38bdf8', 'dice', sk.synFateDiceAt, 15000, sk.synFateDice?.until || 0, 5000, '15초마다 주사위를 굴려 눈(1~6)에 따른 잭팟 버프를 얻습니다.');
  }
  if (syn.anomaly >= 4) {
    const cd = syn.anomaly >= 9 ? 4000 : 6000;
    pushCd('glitchEcho', '글리치 잔상', '#a855f7', 'glitch', sk.synGlitchAt, cd, 0, 800, '직전 검 궤적·스킬의 글리치 잔상을 재발동합니다.');
  }
  if (syn.anomaly >= 9) {
    pushCd('realityGlitch', '현실 글리치', '#c084fc', 'error', sk.synRealityGlitchAt, 12000, sk.synRealityGlitchUntil || 0, 4000, '적 버벅임·중력 왜곡·피아식별 오류를 일으킵니다.');
  }
  if (syn.cartoon >= 9) {
    pushCd('cartoonFever', '만화 피버', '#fb923c', 'fever', sk.synCartoonFeverAt, 20000, sk.synCartoonFeverUntil || 0, 3500, '접촉 피해 무시·충돌 넉백·이동 경로 폭죽 및 모루 낙하');
  }
  if (syn.swordResonance >= 9) {
    pushCd('resonanceOverdrive', '공명 폭주', '#7dd3fc', 'resonance', sk.synResonanceOverdriveAt, 12000, sk.synResonanceOverdriveUntil || 0, 4000, '추가 검이 공명 폭주하며 검기를 더 자주 발사합니다.');
  }
  if (syn.summoner >= 9) {
    pushCd('summonFrenzy', '총공격 호령', '#c084fc', 'summon', sk.synSummonFrenzyAt, 10000, sk.synSummonFrenzyUntil || 0, 4000, '모든 소환물이 초거대화하고 광폭화합니다.');
  }
  if (syn.spinManiac >= 9) {
    pushCd('spinOverdrive', '폭풍의 화신', '#5eead4', 'spin', sk.synSpinOverdriveAt, 10000, sk.synSpinOverdriveUntil || 0, 3000, '검 회전 속도가 2배가 됩니다.');
  }
  if (syn.titan >= 9) {
    pushCd('titanGiant', '거신의 강림', '#f59e0b', 'titan', sk.synTitanGiantAt, 12000, sk.synTitanGiantUntil || 0, 4000, '검이 초거대 검으로 증폭됩니다.');
  }
  if (syn.dominator >= 9) {
    pushCd('domBind', '절대 지배', '#a78bfa', 'dominate', sk.synDomBindAt, 12000, 0, 1500, '화면 안 모든 적을 속박·기절시킵니다.');
  }
  if (syn.resolve >= 4) {
    const cd = syn.resolve >= 9 ? 3000 : syn.resolve >= 6 ? 4000 : 5000;
    pushCd('ironCharge', '철벽 충전', '#86efac', 'shield', sk.synResolveAt, cd, sk.synResolveInvulnUntil || 0, 3000, '보호막과 철벽 스택을 얻어 5스택 시 철벽 파동을 방출합니다.');
  }
  return list;
}

exports.install = function(EnemyArena) {
  Object.assign(EnemyArena.prototype, {
    luckChance,
    stackStep,
    stackCap,
    synergyExtraTick(p, id, sk, mod, now, dt) {
      const syn = mod?.synergy || {};
      const every = ms => this.noCooldown ? Math.min(ms, 4000) : ms;
      if (syn.stacking >= 9) {
        sk.synStackFullCount = countFullStacks(p, sk, mod, now);
      } else {
        sk.synStackFullCount = 0;
      }

      // Gambler 9: 운명의 주사위 (every 15s)
      if (syn.gambler >= 9 && now >= (sk.synFateDiceAt || 0)) {
        sk.synFateDiceAt = now + every(15000);
        let roll = 1 + Math.floor(this.random() * 6);
        if (roll <= 3 && this.random() < (mod.luck || 0)) {
          roll = Math.max(roll, 1 + Math.floor(this.random() * 6));
        }
        sk.synFateDice = { roll, until: now + 5000 };
        sk.flags.synFateDice = { roll, ms: 5000 };
        this.addRenderZone('synFateDice','gamblerDice',p,now,700,{owner:id,look:'gamblerDice',follow:true,r:22});
        if (roll >= 5) {
          this.boom(id, 'synFateDice', { x: p.x, y: p.y }, 260, roll === 6 ? 2.2 : 1.8, now, {look:'goldJackpot', tag: 'goldJackpot' });
        }
        if (roll === 6) {
          const ctx = { player: p, id, state: this.combatState(id, p.lv || 1), sk, mod, now, pos: { x: p.x, y: p.y } };
          this.shaveCooldowns(ctx, 3000);
          for (let i = 0; i < 4; i++) {
            const a = this.random() * Math.PI * 2;
            this.reward(id).drops.push({ id: `dice-${++this.sequence}`, x: p.x + Math.cos(a) * 45, y: p.y + Math.sin(a) * 45, xp: 8 });
          }
        }
      }

      // Toy 4/6/9: 장난감 상자
      if (syn.toy >= 4 && now >= (sk.synToyBoxAt || 0)) {
        const tier = syn.toy;
        const cd = tier >= 9 ? 7000 : tier >= 6 ? 9000 : 10000;
        const dur = tier >= 6 ? 4500 : 4000;
        const count = tier >= 9 ? 3 : tier >= 6 ? 2 : 1;
        sk.synToyBoxAt = now + every(cd);
        sk.synToyBounceUntil = now + dur;
        sk.flags.synToyBox = dur;
        this.addRenderZone('synToyBox','toyBox',p,now,550,{owner:id,look:'toyBox',r:25});
        const pool = ['jumpPad', 'miniTop', 'fireworkBox'];
        const chosen = [];
        while (chosen.length < count && pool.length) {
          chosen.push(pool.splice(Math.floor(this.random() * pool.length), 1)[0]);
        }
        const base = this.skillBase(p, mod, sk, now);
        chosen.forEach((kind, idx) => {
          const a = this.random() * Math.PI * 2 + idx * 2.1;
          const dist = 70 + this.random() * 50;
          const x = p.x + Math.cos(a) * dist;
          const y = p.y + Math.sin(a) * dist;
          if (kind === 'jumpPad') {
            this.zones.push({ id: `z-${++this.sequence}`, owner: id, skill: 'synToyBox',look:'synToyBox', tag: 'toyJumpPad', shape: 'circle', x, y, r: tier >= 6 ? 115 : 90, born: now, armAt: now, nextAt: now, every: 700, ticksLeft: Math.ceil(dur / 700), until: now + dur, power: tier >= 6 ? 0.85 : 0.6, push: tier >= 6 ? 850 : 620, pushOut: true, angle: a, base, hitIds: new Set(), aug: true });
          } else if (kind === 'miniTop') {
            this.zones.push({ id: `z-${++this.sequence}`, owner: id, skill: 'synToyBox',look:'synToyBox', tag: 'toyMiniTop', shape: 'circle', x, y, r: tier >= 6 ? 105 : 80, born: now, armAt: now, nextAt: now, every: 350, ticksLeft: Math.ceil(dur / 350), until: now + dur, power: tier >= 6 ? 0.55 : 0.38, base, hitIds: new Set(), aug: true });
          } else {
            this.zones.push({ id: `z-${++this.sequence}`, owner: id, skill: 'synToyBox',look:'toyFireworkBox', tag: 'toyFireworkBox', shape: 'circle', x, y, r: tier >= 6 ? 155 : 120, born: now, armAt: now + 500, nextAt: now + 500, ticksLeft: 1, until: now + 800, power: tier >= 6 ? 1.55 : 1.1, status: { burn: [0.25, 2500] }, base, hitIds: new Set(), aug: true, isExplosion: true });
          }
        });
        if (tier >= 9) {
          this.zones.push({ id: `z-${++this.sequence}`, owner: id, skill: 'synToyBox',look:'synToyBox', tag: 'toyCarousel', shape: 'circle', x: p.x, y: p.y, r: 260, born: now, armAt: now, nextAt: now, every: 250, ticksLeft: 16, until: now + 4000, power: 0.25, pull: 340, follow: true, base, hitIds: new Set(), aug: true });
        }
      }

      // Anomaly 4/6/9: 글리치 잔상
      if (syn.anomaly >= 4 && now >= (sk.synGlitchAt || 0)) {
        const tier = syn.anomaly;
        const cd = tier >= 9 ? 4000 : 6000;
        const last = sk.lastAnomalyCtx;
        if (last && now - last.at < 8000) {
          sk.synGlitchAt = now + every(cd);
          const echoPower = tier >= 9 ? 0.8 : 0.5;
          const x = last.x ?? p.x, y = last.y ?? p.y;
          (sk.later || (sk.later = [])).push({
            at: now + 800,
            run: (t) => {
              const at = t || (now + 800);
              const curMod = rules.modifiers(p.augments);
              const base = this.skillBase(p, curMod, sk, at);
              this.zones.push({ id: `z-${++this.sequence}`, owner: id, skill: 'synAnomalyGlitch', look: 'synAnomalyGlitch', tag: 'glitchEcho', shape: last.shape || 'circle', x, y, r: last.r || 150, len: last.len || 240, w: last.w || 64, dx: last.dx || 1, dy: last.dy || 0, born: at, armAt: at, nextAt: at, ticksLeft: 1, until: at + 300, power: echoPower, base, hitIds: new Set(), aug: true });
              if (tier >= 6) {
                const vuln = tier >= 9 ? 0.4 : 0.25;
                for (const e of this.enemies) {
                  if (e.hp > 0 && !e.part && near(e, p) < 340 + (e.r || 0)) {
                    e.anomalyShrinkUntil = Math.max(e.anomalyShrinkUntil || 0, at + 3000);
                    e.anomalyVuln = Math.max(e.anomalyVuln || 0, vuln);
                  }
                }
              }
            }
          });
        }
      }

      // Anomaly 9: 현실 글리치 (every 12s for 4s: lag + gravity + shrink + friendly fire)
      if (syn.anomaly >= 9) {
        if (now >= (sk.synRealityGlitchAt || 0)) {
          sk.synRealityGlitchAt = now + every(12000);
          sk.synRealityGlitchUntil = now + 4000;
          sk.flags.synRealityGlitch = 4000;
        }
        if (now < (sk.synRealityGlitchUntil || 0) && now >= (sk.synRealityStepAt || 0)) {
          sk.synRealityStepAt = now + 500;
          const nearby = this.enemies.filter(e => e.hp > 0 && !e.part && near(e, p) < 760);
          for (const e of nearby) {
            if (!e.fixed && !e.parentId) {
              if (e.glitchPrev && this.random() < 0.5) {
                e.x = e.x * 0.45 + e.glitchPrev.x * 0.55;
                e.y = e.y * 0.45 + e.glitchPrev.y * 0.55;
              }
              e.glitchPrev = { x: e.x, y: e.y };
              const ang = this.random() * Math.PI * 2;
              const push = e.tier === 'boss' ? 120 : 340;
              e.pushVx = (e.pushVx || 0) + Math.cos(ang) * push;
              e.pushVy = (e.pushVy || 0) + Math.sin(ang) * push;
            }
            e.anomalyShrinkUntil = Math.max(e.anomalyShrinkUntil || 0, now + 800);
            e.anomalyVuln = Math.max(e.anomalyVuln || 0, 0.4);
          }
          // Friendly-fire collision error among nearby enemies
          const ffBase = Math.round(this.skillBase(p, mod, sk, now) * 0.5);
          for (let i = 0; i < nearby.length; i++) {
            const a = nearby[i];
            if (a.hp <= 0) continue;
            for (let j = i + 1; j < nearby.length; j++) {
              const b = nearby[j];
              if (b.hp <= 0) continue;
              if (near(a, b) < (a.r || 20) + (b.r || 20) + 18) {
                this.damageEnemy(a, Math.max(1, ffBase), id, { flags: { aug: 'synAnomalyInfight', shock: true, fromX: b.x, fromY: b.y } }, now);
                this.damageEnemy(b, Math.max(1, ffBase), id, { flags: { aug: 'synAnomalyInfight', shock: true, fromX: a.x, fromY: a.y } }, now);
                break;
              }
            }
          }
        }
      }

      // Cartoon 9: 만화 피버 (every 20s for 3.5s)
      if (mod.own.glitchClone) {
        const v = rules.AUGMENT_VALS.glitchClone;
        if (now >= (sk.glitchCloneAt || 0)) {
          sk.glitchCloneAt = now + v.intervalMs;
          sk.glitchCloneUntil = now + v.durationMs;
          sk.glitchCloneTickAt = now;
        }
        if (now < (sk.glitchCloneUntil || 0) && now >= (sk.glitchCloneTickAt || 0)) {
          sk.glitchCloneTickAt = now + v.tickMs;
          const cands = this.enemies.filter(e => !(e.spawnUntil > now) && !(e.invulnUntil > now) && e.hp > 0 && !e.part && near(e, p) < v.range + (e.r || 0));
          if (cands.length) {
            const t = cands[Math.floor(this.random() * cands.length)];
            this.zones.push({ id: `z-${++this.sequence}`, owner: id, skill: 'glitchClone', look: 'synAnomalyGlitch', tag: 'glitchClone', shape: 'circle', x: t.x, y: t.y, r: v.radius, born: now, armAt: now, nextAt: now, ticksLeft: 1, until: now + 260, power: v.power, base: this.skillBase(p, mod, sk, now), status: { slow: [v.slow, v.slowMs] }, hitIds: new Set(), aug: true });
          }
        }
      }
      if (syn.cartoon >= 9) {
        if (now >= (sk.synCartoonFeverAt || 0)) {
          sk.synCartoonFeverAt = now + every(20000);
          sk.synCartoonFeverUntil = now + 3500;
          sk.flags.synCartoonFever = 3500;
        }
        if (now < (sk.synCartoonFeverUntil || 0) && now >= (sk.synCartoonDropAt || 0)) {
          sk.synCartoonDropAt = now + 450;
          const base = this.skillBase(p, mod, sk, now);
          const isAnvil = Math.floor(now / 450) % 2 === 0;
          this.zones.push({
            id: `z-${++this.sequence}`,
            owner: id,
            skill: 'synCartoonFever',
            look: isAnvil ? 'cartoonFeverDrop' : 'cartoonFeverBox',
            tag: isAnvil ? 'cartoonFeverDrop' : 'toyFireworkBox',
            shape: 'circle',
            x: p.x,
            y: p.y,
            r: 130,
            born: now,
            armAt: now,
            nextAt: now,
            ticksLeft: 1,
            until: now + 350,
            power: 1.15,
            push: 650,
            pushOut: true,
            base,
            hitIds: new Set(),
            aug: true,
            isExplosion: !isAnvil,
          });
        }
      }

      sk.flags.bonusSkills = buildBonusSkills(sk, mod, now);
    },

    synergyExtraHit(e, amount, credit, attacker, mod, info, now) {
      if (!mod || !attacker) return amount;
      const st = this.attackState.get(credit);
      const sk = st && this.sk(st);
      const syn = mod.synergy || {};
      if (info.sword && mod.cartoonSwordDamage) amount = Math.round(amount * (1 + mod.cartoonSwordDamage));
      if (syn.anomaly >= 6 && e.anomalyShrinkUntil > now) amount = Math.round(amount * (1 + (e.anomalyVuln || 0.25)));
      if (syn.stacking >= 9 && sk && sk.synStackFullCount > 0) amount = Math.round(amount * (1 + sk.synStackFullCount * (mod.stackFullDamage || 0.05)));
      if (syn.gambler >= 9 && sk && sk.synFateDice && sk.synFateDice.until > now) {
        const r = sk.synFateDice.roll;
        const bonus = r >= 6 ? 1.65 : r === 5 ? 1.5 : r >= 3 ? 1.35 : 1.2;
        amount = Math.round(amount * bonus);
      }
      if (sk && syn.anomaly >= 4 && (info.sword || info.skillSword)) {
        sk.lastAnomalyCtx = { at: now, x: e.x, y: e.y, shape: 'circle', r: 145 };
      }
      if (sk && syn.toy >= 4 && now < (sk.synToyBounceUntil || 0) && !info.flags?.aug && this.icd(sk, 'synToyBounce', 350, now)) {
        const tier = syn.toy;
        const r = tier >= 6 ? 190 : 150;
        const pwr = tier >= 9 ? 1.25 : tier >= 6 ? 0.95 : 0.65;
        this.zones.push({ id: `z-${++this.sequence}`, owner: credit, skill: 'synToyBox',look:'synToyBox', tag: 'toyBounce', shape: 'circle', x: e.x, y: e.y, r, born: now, armAt: now, nextAt: now, ticksLeft: 1, until: now + 320, power: pwr, base: this.skillBase(attacker, mod, sk, now), hitIds: new Set(), aug: true });
      }
      if (sk && syn.cartoon >= 4 && info.flags?.aug !== 'cartoonAnvil' && info.flags?.aug !== 'cartoonCrash') {
        sk.cartoonHits = (sk.cartoonHits || 0) + 1;
        if (syn.cartoon >= 6 && (info.sword || info.skillSword) && e.tier !== 'boss') {
          e.cartoonKnock = { by: credit, until: now + 1500, base: this.skillBase(attacker, mod, sk, now) };
        }
        if (sk.cartoonHits >= 15 && this.icd(sk, 'synCartoonAnvil', 600, now)) {
          sk.cartoonHits = 0;
          const base = this.skillBase(attacker, mod, sk, now);
          const anvilDmg = Math.max(1, Math.round(base * 2.0));
          this.addRenderZone('synCartoon','cartoonAnvil',e,now,280,{owner:credit,look:'cartoonAnvilProp',r:32});
          this.damageEnemy(e, anvilDmg, credit, { flags: { aug: 'cartoonAnvil', shock: true, fromX: e.x, fromY: e.y } }, now);
          if (e.hp > 0) {
            if (e.tier === 'boss') {
              e.skSlow = Math.min(e.skSlow && e.skSlowUntil > now ? e.skSlow : 1, 0.55);
              e.skSlowUntil = Math.max(e.skSlowUntil || 0, now + 2000);
            } else {
              this.applyStatus(e, { stun: 2000 }, now, credit, 0);
            }
          }
          if (syn.cartoon >= 6) {
            this.zones.push({ id: `z-${++this.sequence}`, owner: credit, skill: 'synCartoon',look:'synCartoon', tag: 'cartoonAnvilWave', shape: 'circle', x: e.x, y: e.y, r: 175, born: now, armAt: now, nextAt: now, ticksLeft: 1, until: now + 300, power: 0.55, push: 720, pushOut: true, base, hitIds: new Set([e.id]), aug: true });
            for (const o of this.enemies) {
              if (o !== e && o.hp > 0 && !o.part && o.tier !== 'boss' && near(o, e) < 175 + (o.r || 0)) {
                o.cartoonKnock = { by: credit, until: now + 1500, base };
              }
            }
          }
        }
      }
      return amount;
    },

    synergyExtraIncoming(p, id, sk, mod, amount, ev, now) {
      const own = mod.own;
      if (own.frameSkip && amount > 0 && this.icd(sk, 'frameSkip', rules.AUGMENT_VALS.frameSkip.intervalMs, now)) {
        const v = rules.AUGMENT_VALS.frameSkip;
        this.reward(id).hits.push({ id: `frameSkip-${++this.sequence}`, x: p.x, y: p.y, damage: 0, dodge: true });
        this.zones.push({ id: `z-${++this.sequence}`, owner: id, skill: 'frameSkip', look: 'synAnomalyGlitch', tag: 'frameSkip', shape: 'circle', x: p.x, y: p.y, r: v.radius, born: now, armAt: now, nextAt: now, ticksLeft: 1, until: now + 300, power: v.power, push: v.push, base: this.skillBase(p, mod, sk, now), hitIds: new Set(), aug: true });
        return true;
      }
      if (own.phaseError && amount > 0 && now >= (sk.phaseErrorAt || 0) && this.random() < rules.AUGMENT_VALS.phaseError.dodge) {
        const v = rules.AUGMENT_VALS.phaseError;
        sk.phaseErrorAt = now + v.intervalMs;
        sk.flags.phaseErrorMs = v.durationMs;
        this.reward(id).hits.push({ id: `phaseError-${++this.sequence}`, x: p.x, y: p.y, damage: 0, dodge: true });
        return true;
      }
      if (mod.anomalyDodge > 0 && amount > 0 && this.random() < luckChance(mod, mod.anomalyDodge)) {
        this.reward(id).hits.push({ id: `anomalyDodge-${++this.sequence}`, x: p.x, y: p.y, damage: 0, dodge: true });
        return true;
      }
      if ((mod.synergy?.cartoon || 0) >= 9 && now < (sk.synCartoonFeverUntil || 0) && String(ev.source || '').endsWith(':contact')) {
        return true;
      }
      return false;
    },

    gamblerProcDrop(credit, mod, sk, pos, now) {
      if ((mod?.synergy?.gambler || 0) >= 6 && pos && this.icd(sk, 'synGamblerDrop', 400, now) && this.random() < luckChance(mod, 0.2)) {
        this.reward(credit).drops.push({ id: `gamb-${++this.sequence}`, x: pos.x, y: pos.y, xp: 6 });
      }
    },

    synergyExtraKill(e, credit, mod, sk, now) {
      if ((mod?.synergy?.gambler || 0) >= 6 && this.icd(sk, 'synGamblerDrop', 400, now) && this.random() < luckChance(mod, 0.2)) {
        this.reward(credit).drops.push({ id: `gamb-${++this.sequence}`, x: e.x, y: e.y, xp: 6 });
      }
    },
  });
};
