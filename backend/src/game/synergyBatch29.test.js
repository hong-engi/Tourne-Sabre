const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const rules = require('../../../frontend/src/gameRules');
const playerdb = require('../db/playerdb');
const progression = require('./progression');
const { EnemyArena } = require('./enemies');

describe('5 new synergies and 24 new augments', () => {
  it('registers all 5 new synergies and computes modifiers', () => {
    const ids = rules.SYNERGIES.map(s => s.id);
    for (const id of ['gambler', 'toy', 'anomaly', 'cartoon', 'stacking']) {
      assert.ok(ids.includes(id), `missing synergy ${id}`);
    }
    const gambler2 = ['gamblerSword', 'dice'];
    assert.equal(rules.synergyTier(gambler2, 'gambler'), 2);
    assert.equal(rules.modifiers(gambler2).luck, 0.1);

    const stack6 = ['bloodlust', 'spoils', 'comboRhythm', 'accelPedal', 'bladeExtend', 'risingFervor'];
    assert.equal(rules.synergyTier(stack6, 'stacking'), 6);
    assert.equal(rules.modifiers(stack6).stackRate, 0.5);
    assert.equal(rules.modifiers(stack6).stackCapMult, 1.3);

    const anomaly2 = ['eraserSword', 'hpSwap'];
    assert.equal(rules.modifiers(anomaly2).anomalyDodge, 0.1);
    assert.equal(rules.modifiers(anomaly2).anomalyDamage, 0.1);

    const cartoon6 = ['fanBlade', 'chainsawMode', 'laserPointer', 'clockHands', 'energyDrink', 'catPunch'];
    assert.equal(rules.modifiers(cartoon6).cartoonKnockback, 0.5);
    assert.equal(rules.modifiers(cartoon6).cartoonSwordDamage, 0.1);

    const toy2 = ['top', 'rootedTop'];
    assert.ok(rules.modifiers(toy2).movement > 1);
    assert.ok(rules.modifiers(toy2).spin > 1);
  });

  it('supports gambler 4 extra choice, gambler 6 extra reroll, luckyReroll, and gamblerChoice hidden card', () => {
    const g4 = ['gamblerSword', 'dice', 'fateScale', 'luckySeven'];
    const offer = rules.rollOffer(g4, () => 0.4, { skills: ['reverse', 'giant', 'accel', 'thrust'], spells: ['blink', 'heal'] }, {}, 10);
    assert.equal(offer.options.length, rules.OFFER_TOTAL + 1);

    const g6 = ['gamblerSword', 'fateScale', 'luckySeven', 'superCrit', 'doomRoulette', 'cooldownDecor'];
    const offer6 = rules.rollOffer(g6, () => 0.4, { skills: ['reverse', 'giant', 'accel', 'thrust'], spells: ['blink', 'heal'] }, {}, 10);
    const reroll1 = rules.rerollOffer(g6, offer6, 0, () => 0.2, { skills: ['reverse', 'giant', 'accel', 'thrust'], spells: ['blink', 'heal'] });
    assert.ok(reroll1);
    const reroll2 = rules.rerollOffer(g6, reroll1, 0, () => 0.2, { skills: ['reverse', 'giant', 'accel', 'thrust'], spells: ['blink', 'heal'] });
    assert.ok(reroll2, 'gambler 6 grants extra reroll');
    assert.equal(rules.rerollOffer(g6, reroll2, 0, () => 0.2, { skills: ['reverse', 'giant', 'accel', 'thrust'], spells: ['blink', 'heal'] }), null);

    const lrOffer = { tier: 'silver', options: ['armor', 'thorns', 'fleet'], acquisitions: {}, rerolled: [false, false, false], seen: [] };
    const upgraded = rules.rerollOffer(['luckyReroll'], lrOffer, 0, () => 0.01, { skills: ['reverse', 'giant', 'accel', 'thrust'], spells: ['blink', 'heal'] });
    assert.equal(upgraded.upgradedIndex, 0);
    assert.equal(rules.AUGMENTS.find(a => a.id === upgraded.options[0]).tier, 'gold');

    const hiddenOffer = rules.rollOffer(['gamblerChoice'], () => 0.4, { skills: ['reverse', 'giant', 'accel', 'thrust'], spells: ['blink', 'heal'] }, {}, 10);
    assert.ok(hiddenOffer.options.includes(rules.GAMBLER_HIDDEN_ID));
  });

  it('keeps offerCount - owned.length exact for instant-grant and transform augments', () => {
    const id = 'test-meta-gamble';
    playerdb.removeSync(id);
    const p = playerdb.addSync({ _id: id, name: 'tester', lv: 15, hp: 100, hpmax: 100, xp: 0, mode: 'pve' });
    p.augments = ['armor', 'thorns', 'fleet', 'spin', 'length'];
    p.loadout = ['reverse', 'giant', 'accel', 'thrust'];
    p.spells = ['blink', 'heal'];
    p.bonusAugments = 0;
    p.augmentOffer = { tier: 'gold', options: ['blackMarketBundle', 'prismaticPouch', 'augmentReforge'], acquisitions: {}, rerolled: [false, false, false], seen: [] };

    const beforeRemaining = rules.offerCount(p.lv, p.bonusAugments) - p.augments.length;
    progression.chooseSync(id, 'blackMarketBundle');
    const afterBundleRemaining = rules.offerCount(p.lv, p.bonusAugments) - p.augments.length;
    assert.equal(afterBundleRemaining, beforeRemaining - 1);

    p.augmentOffer = { tier: 'gold', options: ['augmentReforge', 'goldenSack', 'forbiddenBox'], acquisitions: {}, rerolled: [false, false, false], seen: [] };
    progression.chooseSync(id, 'augmentReforge');
    const afterReforgeRemaining = rules.offerCount(p.lv, p.bonusAugments) - p.augments.length;
    assert.equal(afterReforgeRemaining, beforeRemaining - 2);
  });

  it('executes stacking acceleration, cartoon anvil/crash, toy box, anomaly, and batch29 combat hooks', () => {
    const arena = new EnemyArena(() => 0.4);
    const p = {
      _id: 'p1', name: 'hero', x: 0, y: 0, vx: 0, vy: 0, r: 25, lv: 10, hp: 200, hpmax: 200,
      augments: [
        'risingFervor', 'persistentAim', 'doubleOrNothing', 'jackpotOverdrive', 'bluffGuard',
        'bloodlust', 'spoils', 'comboRhythm', 'accelPedal', 'bladeExtend',
        'top', 'rootedTop', 'jumpPad', 'giantPad',
        'fanBlade', 'chainsawMode', 'laserPointer', 'clockHands',
      ],
      loadout: ['reverse', 'giant', 'accel', 'thrust'],
      spells: ['blink', 'heal'],
    };
    const st = arena.combatState('p1', 10);
    const sk = arena.sk(st);
    const mod = rules.modifiers(p.augments);

    // Stacking 6 gives 1.5x gain
    const gained1 = arena.stackStep(sk, 'test', 1, mod);
    const gained2 = arena.stackStep(sk, 'test', 1, mod);
    assert.equal(gained1 + gained2, 3);

    // Toy 4 synergyTick spawns toy zone & populates bonusSkills
    arena.playerInfo.set('p1', p);
    arena.synergyExtraTick(p, 'p1', sk, mod, 1000, 0.016);
    assert.ok(arena.zones.some(z => z.skill === 'synToyBox'));
    assert.ok(Array.isArray(sk.flags.bonusSkills) && sk.flags.bonusSkills.some(b => b.id === 'toyBox'));

    // Cartoon 4 anvil drops after 15 hits
    const enemy = arena.spawn(p, 'charger', 1000, { x: 60, y: 0 });
    enemy.hp = 5000;
    enemy.hpmax = 5000;
    for (let i = 0; i < 15; i++) {
      arena.synergyExtraHit(enemy, 10, 'p1', p, mod, { sword: true }, 1000 + i * 50);
    }
    assert.ok(enemy.stunUntil > 1000, 'cartoon 4 anvil stuns target');

    // BluffGuard incoming dodge/speed hook
    const res = arena.batch29Incoming(p, 'p1', sk, mod, 20, { source: 'goblin:contact' }, 2000);
    assert.equal(typeof res.skip, 'boolean');
  });
});
