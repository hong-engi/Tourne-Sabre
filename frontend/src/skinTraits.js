// Browser/server shared sword-skin combat traits (docs/SKIN_DESIGN.md §4).
const SKIN_TRAIT_VALS = {
  // 타종: sword hits fill the bell; a full bell stuns everything nearby, bosses too.
  skin_swordsaint_blade: { gaugeMax: 60, hitGain: 1, critGain: 3, radius: 400, power: 3, stunMs: 1500 },
  // 패왕의 위압: flat damage, more on elites/bosses; taking a hit roars and fears normal enemies.
  skin_crimson_sovereign: { damage: 0.1, eliteDamage: 0.2, roarCooldownMs: 10000, roarRadius: 450, fearMs: 2500, fearedDamage: 0.2 },
  // 위상 변화: waxing = spin, waning = sword damage; each switch opens a short eclipse with both and a longer blade.
  skin_astral_eclipse: { cycleMs: 8000, eclipseMs: 1500, spin: 0.25, damage: 0.25, length: 0.3 },
  // 굴절: a sword hit may refract a shard to nearby enemies, or back into the same one.
  skin_prism_kaleidoscope: { chance: 0.25, targets: 2, range: 260, power: 0.6, selfPower: 0.4 },
  // 업화: sword hits may burn; more often at low HP; burning enemies take more sword damage.
  skin_hellfire_obsidian: { chance: 0.15, lowHpChance: 0.3, lowHp: 0.4, burnPower: 0.3, burnMs: 3000, burningDamage: 0.15 },
  // 서약: a shield blocks one hit; when it breaks it bursts and pushes enemies away.
  skin_gilded_aegis: { cooldownMs: 15000, radius: 260, power: 2, push: 700 },
};

// Astral phase from server time, so the server (damage) and client (spin, length, look) agree.
function astralPhase(serverTime) {
  const v = SKIN_TRAIT_VALS.skin_astral_eclipse;
  const t = ((serverTime % (v.cycleMs * 2)) + v.cycleMs * 2) % (v.cycleMs * 2);
  const waxing = t < v.cycleMs;
  const eclipse = t % v.cycleMs < v.eclipseMs;
  return { waxing: waxing, eclipse: eclipse, spin: waxing || eclipse, damage: !waxing || eclipse };
}

module.exports = { SKIN_TRAIT_VALS: SKIN_TRAIT_VALS, astralPhase: astralPhase };
