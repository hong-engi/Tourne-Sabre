// Browser/server shared, dependency-free permanent skill tree (3 currencies, 64 nodes, contracts, skins).
// Stays CommonJS for the backend: avoid spread (...) and for...of.
const BOOK = require('./skillBook');

const DIFFICULTY_DROPS = {
  easy: { shardMult: 0.75, elitePackSealBonus: 0, bossSealFixed: 1, bossEssenceByIndex: [0, 1, 1, 1], elitePackEssenceChance: 0, goldenEssenceChance: 0.15 },
  normal: { shardMult: 1.0, elitePackSealBonus: 0, bossSealBonus: 0, bossEssenceByIndex: [1, 1, 2, 2], elitePackEssenceChance: 0, goldenEssenceChance: 0.30 },
  hard: { shardMult: 1.35, elitePackSealBonus: 0, bossSealBonus: 1, bossEssenceByIndex: [1, 1, 2, 3], elitePackEssenceChance: 0.09, goldenEssenceChance: 0.35 },
  'super-hard': { shardMult: 1.75, elitePackSealBonus: 1, bossSealBonus: 1, bossEssenceByIndex: [1, 2, 3, 4], elitePackEssenceChance: 0.17, goldenEssenceChance: 0.45 },
  hell: { shardMult: 2.25, elitePackSealBonus: 1, bossSealBonus: 2, bossEssenceByIndex: [2, 3, 4, 5], elitePackEssenceChance: 0.25, goldenEssenceChance: 0.60 },
};
const SHARD_DIFFICULTY_MULT = {};
(function () {
  const keys = Object.keys(DIFFICULTY_DROPS);
  for (let i = 0; i < keys.length; i++) {
    SHARD_DIFFICULTY_MULT[keys[i]] = DIFFICULTY_DROPS[keys[i]].shardMult;
  }
})();

const FIRST_KILL_BOSSES = ['gatekeeper', 'maestro', 'stormray', 'crab', 'centipede'];

const DEFAULT_UNLOCKED_DIFFICULTIES = ['easy', 'normal'];
const DEFAULT_UNLOCKED_BOSS_SETS = ['swordsaint', 'forge', 'rootcrown'];
const DEFAULT_UNLOCKED_SKILLS = ['reverse', 'giant', 'accel', 'thrust', 'twinBlade', 'boomerang', 'slam'];
const DEFAULT_UNLOCKED_SPELLS = ['blink', 'ghost', 'heal', 'ignite'];

const META_BRANCHES = [
  { id: 'power', name: '도전의 성운', color: '#e8bc77' },
  { id: 'tempo', name: '변칙의 성운', color: '#82d9ba' },
  { id: 'fortune', name: '운명의 성운', color: '#d6a2ff' },
];

const META_NODES = [
  { id: 'b1_hp', branch: 'power', subBranch: 'trunk', name: '강철 체격', category: 'stat', maxRank: 5, costs: [{ shards: 20 }, { shards: 35 }, { shards: 55 }, { shards: 80 }, { shards: 110 }], vals: { flatHpPerRank: 8 }, description: '기본 최대 체력이 {text=+8} 늘어납니다.', requires: [], toggleableInLobby: false },
  { id: 'b1_atk', branch: 'power', subBranch: 'arms', name: '예리한 칼날', category: 'stat', maxRank: 5, costs: [{ shards: 40 }, { shards: 65 }, { shards: 95 }, { shards: 130 }, { shards: 170 }], vals: { flatDamagePerRank: 0.7 }, description: '기본 공격력이 {text=+0.7} 늘어납니다.', requires: ['b1_hp'], toggleableInLobby: false },
  { id: 'unlock_slot_skill4', branch: 'power', subBranch: 'arms', name: '네 번째 검술 칸', category: 'mechanic', maxRank: 1, costs: [{ shards: 100, seals: 2 }], vals: { baseSkillCap: 4 }, description: '장착할 수 있는 기본 {text=스킬 칸이 3칸에서 4칸}으로 늘어납니다.', requires: ['b1_atk'], toggleableInLobby: false },
  { id: 'b1_length', branch: 'power', subBranch: 'arms', name: '장검 수련', category: 'stat', maxRank: 4, costs: [{ shards: 35 }, { shards: 60 }, { shards: 90 }, { shards: 125 }], vals: { lengthPerRank: 0.04 }, description: '검이 {len=4%} 길어집니다.', requires: ['b1_atk'], toggleableInLobby: false },
  { id: 'unlock_skills_tactical', branch: 'power', subBranch: 'arms', name: '전술 검술서', category: 'unlock_skill', maxRank: 1, costs: [{ seals: 3 }], vals: { unlockGroup: 'skills_tactical' }, description: '\'검 포탑\'을 포함한 {text=전술 스킬 3종}과 전용 증강을 해금합니다.', requires: ['unlock_slot_skill4'], toggleableInLobby: true },
  { id: 'unlock_skill_upgrade_max', branch: 'power', subBranch: 'arms', name: '극한 검술 연마', category: 'mechanic', maxRank: 1, costs: [{ shards: 180, seals: 4 }], vals: { skillUpgradeMax: 5 }, description: '스킬과 주문 하나당 얻을 수 있는 {text=전용 증강 한도가 3개에서 5개}로 늘어납니다.', requires: ['unlock_slot_skill4'], toggleableInLobby: false },
  { id: 'unlock_skills_arcane', branch: 'power', subBranch: 'arms', name: '비전 검술서', category: 'unlock_skill', maxRank: 1, costs: [{ seals: 6 }], vals: { unlockGroup: 'skills_arcane' }, description: '남은 {text=비전 스킬 4종}과 전용 증강을 해금합니다.', requires: ['unlock_skills_tactical'], toggleableInLobby: true },
  { id: 'unlock_start_skill_pick', branch: 'power', subBranch: 'arms', name: '시작 검술 지정', category: 'mechanic', maxRank: 1, costs: [{ shards: 200, seals: 6, essences: 2 }], vals: { startSkillChoiceAll: true }, description: '판 시작 시 무작위 3장 대신 해금된 {text=모든 스킬 중 원하는 1개}를 직접 골라 출발합니다.', requires: ['unlock_skills_tactical', 'unlock_skill_upgrade_max'], toggleableInLobby: false },
  { id: 'unlock_synergy_element', branch: 'power', subBranch: 'arms', name: '화염과 제압', category: 'unlock_augment', maxRank: 1, costs: [{ shards: 80, seals: 3 }], vals: { unlockGroup: 'synergy_element', synergies: ['pyromancer', 'demolitionist', 'dominator'] }, description: '{text=화염술사, 폭파광, 지배자} 시너지 및 관련 증강이 선택지에 등장하도록 해금합니다.', requires: ['b1_length'], toggleableInLobby: true },
  { id: 'unlock_boss_mid', branch: 'power', subBranch: 'challenge', name: '성채와 무대', category: 'unlock_boss', maxRank: 1, costs: [{ shards: 120, seals: 4 }], vals: { bossSets: ['gatekeeper', 'maestro'], globalShardBonus: 0.10 }, description: '{text=쌍둥이 수문장}과 {text=잔향 악단장} 보스 세트를 해금하고, 모든 판의 결정 획득량이 {text=10%} 늘어납니다.', requires: ['b1_blood_rally'], toggleableInLobby: false },
  { id: 'b1_trophy_sustain', branch: 'power', subBranch: 'challenge', name: '승전의 숨결', category: 'mechanic', maxRank: 3, costs: [{ shards: 75, seals: 1 }, { shards: 130, seals: 1 }, { shards: 200, seals: 2 }], vals: { eliteHealPctPerRank: 0.03, bossHealPctPerRank: 0.08 }, description: '정예를 처치하면 최대 {hp=3%}, 보스를 처치하면 {hp=8%}를 회복합니다.', requires: ['unlock_boss_mid'], toggleableInLobby: false },
  { id: 'b1_boss_spoils', branch: 'power', subBranch: 'challenge', name: '군주의 전리품', category: 'mechanic', maxRank: 3, costs: [{ shards: 60, seals: 1 }, { shards: 110, seals: 2 }, { shards: 170, seals: 3 }], vals: { doubleBossRewardChancePerRank: 0.04 }, description: '보스 처치 시 {text=4%} 확률로 보스 증강 보석이 하나 더 떨어집니다.', requires: ['unlock_boss_mid'], toggleableInLobby: false },
  { id: 'unlock_boss_late', branch: 'power', subBranch: 'challenge', name: '폭풍과 철갑', category: 'unlock_boss', maxRank: 1, costs: [{ shards: 250, seals: 6, essences: 2 }], vals: { bossSets: ['stormray', 'crab', 'centipede'], globalShardBonus: 0.10 }, description: '{text=폭풍 가오리}, {text=이동성채 소라게}, {text=철갑 지네왕} 보스 세트를 해금하고, 모든 판의 결정 획득량이 {text=10%} 늘어납니다.', requires: ['b1_boss_spoils'], toggleableInLobby: false },
  { id: 'b1_last_stand', branch: 'power', subBranch: 'challenge', name: '최후의 보루', category: 'mechanic', maxRank: 3, costs: [{ essences: 3 }, { essences: 4 }, { essences: 5 }], vals: { healPctPerRank: 0.10, invulnMsByRank: [1500, 2000, 2500], critBuffMsPerRank: 1000, knockbackRadius: 280, knockbackForce: 1100 }, description: '한 판에 한 번 치명상을 입으면 쓰러지지 않고 최대 체력의 {hp=10%}를 회복하며, 주변 적을 강하게 밀쳐내고 잠시 동안 모든 공격이 확정 {crit}로 적중합니다.', requires: ['b1_trophy_sustain'], toggleableInLobby: false },
  { id: 'unlock_transcendent_power', branch: 'power', subBranch: 'challenge', name: '거신과 불굴의 초월', category: 'unlock_augment', maxRank: 1, costs: [{ seals: 6, essences: 3 }], vals: { unlockGroup: 'transcendent_power', transcendentTrees: ['titan', 'resolve'] }, description: '{text=거신}과 {text=불굴} 계열의 {text=초월 등급} 증강이 선택지와 등급 승격에서 등장하도록 해금합니다.', requires: ['unlock_boss_mid', 'unlock_synergy_element'], toggleableInLobby: true },
  { id: 'unlock_diff_hard', branch: 'power', subBranch: 'trials', name: '하드 모드 개방', category: 'unlock_difficulty', maxRank: 1, costs: [{ seals: 2 }], vals: { difficulty: 'hard' }, description: '적이 강해지는 대신 결정 {text=1.35배}, 보스 인장과 {text=초월 정수}를 더 얻는 {text=하드 난이도}를 해금합니다.', requires: ['b1_hp'], toggleableInLobby: false },
  { id: 'unlock_diff_superhard', branch: 'power', subBranch: 'trials', name: '슈퍼하드 개방', category: 'unlock_difficulty', maxRank: 1, costs: [{ seals: 4, essences: 1 }], vals: { difficulty: 'super-hard' }, description: '일반 적의 절반이 변칙 개체로 등장하고 결정 {text=1.75배}와 추가 인장·정수를 얻는 {text=슈퍼하드 난이도}를 해금합니다.', requires: ['unlock_diff_hard'], toggleableInLobby: false },
  { id: 'unlock_diff_hell', branch: 'power', subBranch: 'trials', name: '지옥 개방', category: 'unlock_difficulty', maxRank: 1, costs: [{ seals: 6, essences: 4 }], vals: { difficulty: 'hell' }, description: '모든 일반 적이 변칙 개체로 등장하고 결정 {text=2.25배}와 최고 수준의 인장·정수를 얻는 {text=지옥 난이도}를 해금합니다.', requires: ['unlock_diff_superhard'], toggleableInLobby: false },
  { id: 'unlock_contracts', branch: 'power', subBranch: 'trials', name: '고난도 계약', category: 'mechanic', maxRank: 1, costs: [{ seals: 8, essences: 6 }], vals: { contractsBoard: true }, description: '보스 1+1, 이중 변칙, 강철 갑옷 등 {text=자발적 고난도 계약}을 켜고 재화 보상을 증폭할 수 있는 계약판을 해금합니다.', requires: ['unlock_diff_superhard'], toggleableInLobby: false },
  { id: 'b1_blood_rally', branch: 'power', subBranch: 'challenge', name: '혈투의 회수', category: 'mechanic', maxRank: 3, costs: [{ shards: 10 }, { shards: 20, seals: 1 }, { shards: 35, seals: 2 }], vals: { rallyPctByRank: [0, 0.40, 0.50, 0.60], durationMs: 3000, shockwaveAtkPct: 1.40 }, description: '피해를 받으면 3초 동안 잃은 {hp}의 40%/50%/60%가 잔여 체력으로 남으며, 검으로 적을 맞혀 되찾을 수 있습니다. 모두 되찾으면 충격파로 {atk=140%} 피해를 줍니다.', requires: ['b1_hp'], toggleableInLobby: false },
  { id: 'b1_ring_crusher', branch: 'power', subBranch: 'arms', name: '포위망 분쇄', category: 'mechanic', maxRank: 3, costs: [{ shards: 12 }, { shards: 22 }, { shards: 36, seals: 1 }], vals: { healPctByRank: [0, 0.06, 0.08, 0.10], lengthMultByRank: [1, 1.2, 1.25, 1.3], windowMs: 7000, buffMs: 6000 }, description: '포위 웨이브가 나타난 뒤 7초 안에 포위 적을 모두 처치하면 최대 {hp=6%/8%/10%}를 회복하고 결정 꾸러미를 얻습니다. 직후 6초 동안 검이 {len=1.2/1.25/1.3배} 길어집니다.', requires: ['b1_atk'], toggleableInLobby: false },
  { id: 'b1_arena_clash', branch: 'power', subBranch: 'arms', name: '결투장의 패기', category: 'mechanic', maxRank: 3, costs: [{ shards: 16, seals: 1 }, { shards: 28, seals: 2 }, { shards: 44, seals: 3 }], vals: { maxMultByRank: [1, 1.15, 1.25, 1.35] }, description: '보스 전장 안에서 보스와 가까이 싸울수록 검이 최대 {len=1.15/1.25/1.35배} 길어지고 {sword=1.15/1.25/1.35배} 늘어납니다. 보스를 처치하면 전장 경계가 폭발해 주변 일반 적을 쓸어 담습니다.', requires: ['b1_length'], toggleableInLobby: false },
  { id: 'b1_blitz_hunt', branch: 'power', subBranch: 'challenge', name: '속전속결 현상금', category: 'mechanic', maxRank: 3, costs: [{ shards: 18, seals: 1 }, { shards: 32, seals: 2 }, { shards: 50, seals: 3 }], vals: { sealChanceByRank: [0, 0.40, 0.70, 1.0], eliteLimitMs: 18000, bossLimitMs: 30000, buffMs: 8000, spinBonus: 0.25, damageMult: 1.25 }, description: '정예를 18초, 보스를 30초 안에 처치하면 추가 결정과 {text=40%/70%/100% 확률로 보스 인장}을 얻고, 8초 동안 검이 {spin=25%} 빨리 돌며 {damage=1.25배} 늘어납니다.', requires: ['unlock_diff_hard'], toggleableInLobby: false },
  { id: 'b1_boss_encore', branch: 'power', subBranch: 'challenge', name: '연전의 맹세', category: 'mechanic', maxRank: 1, costs: [{ seals: 4, essences: 2 }], vals: { ringDurationMs: 6000, channelMs: 1500, guaranteedEssences: 1 }, description: '보스를 처치한 자리에 6초 동안 도전의 진이 열립니다. 진 안에 1.5초 머무르면 체력이 줄어든 {text=추가 보스가 즉시 난입}하며, 처치 시 보스 증강 보석과 초월 정수 1개를 확정으로 얻습니다.', requires: ['unlock_boss_late'], toggleableInLobby: true },

  { id: 'b2_speed', branch: 'tempo', subBranch: 'trunk', name: '경쾌한 보법', category: 'stat', maxRank: 4, costs: [{ shards: 20 }, { shards: 40 }, { shards: 65 }, { shards: 95 }], vals: { moveSpeedPerRank: 0.025 }, description: '{speed=2.5%} 빨라집니다.', requires: [], toggleableInLobby: false },
  { id: 'b2_spin', branch: 'tempo', subBranch: 'crit_flow', name: '가속 손목', category: 'stat', maxRank: 4, costs: [{ shards: 40 }, { shards: 70 }, { shards: 105 }, { shards: 145 }], vals: { spinPerRank: 0.03 }, description: '검이 {spin=3%} 빨리 돕니다.', requires: ['b2_speed'], toggleableInLobby: false },
  { id: 'b2_haste', branch: 'tempo', subBranch: 'spell_flow', name: '신속 순환', category: 'stat', maxRank: 4, costs: [{ shards: 40 }, { shards: 70 }, { shards: 105 }, { shards: 145 }], vals: { cooldownCutPerRank: 0.025 }, description: '모든 스킬과 주문의 재사용 대기시간이 {cd=2.5%} 감소합니다.', requires: ['b2_speed'], toggleableInLobby: false },
  { id: 'unlock_slot_spell2', branch: 'tempo', subBranch: 'spell_flow', name: '두 번째 주문 칸', category: 'mechanic', maxRank: 1, costs: [{ shards: 100, seals: 2 }], vals: { baseSpellCap: 2 }, description: '장착할 수 있는 {text=주문 칸이 1칸(D)에서 2칸(D·F)}으로 늘어납니다.', requires: ['b2_haste'], toggleableInLobby: false },
  { id: 'unlock_spells_tactical', branch: 'tempo', subBranch: 'spell_flow', name: '전술 주문서', category: 'unlock_skill', maxRank: 1, costs: [{ seals: 2 }], vals: { unlockGroup: 'spells_tactical' }, description: '\'탈진\'을 포함한 {text=전술 주문 4종}과 전용 증강을 해금합니다.', requires: ['unlock_slot_spell2'], toggleableInLobby: true },
  { id: 'unlock_synergy_resonance', branch: 'tempo', subBranch: 'crit_flow', name: '공명과 소환', category: 'unlock_augment', maxRank: 1, costs: [{ shards: 50, seals: 2 }], vals: { unlockGroup: 'synergy_resonance', synergies: ['swordResonance', 'summoner'] }, description: '{text=검의 공명, 소환사} 시너지 및 관련 증강이 선택지에 등장하도록 해금합니다.', requires: ['b2_spin'], toggleableInLobby: true },
  { id: 'unlock_synergy_chrono', branch: 'tempo', subBranch: 'spell_flow', name: '시간과 축적', category: 'unlock_augment', maxRank: 1, costs: [{ shards: 50, seals: 2 }], vals: { unlockGroup: 'synergy_chrono', synergies: ['chronomancer', 'stacking'] }, description: '{text=시간술사, 축적} 시너지 및 관련 증강이 선택지에 등장하도록 해금합니다.', requires: ['b2_haste'], toggleableInLobby: true },
  { id: 'b2_crit_chance', branch: 'tempo', subBranch: 'crit_flow', name: '급소 포착', category: 'crit', maxRank: 4, costs: [{ shards: 60, seals: 1 }, { shards: 95, seals: 1 }, { shards: 140, seals: 2 }, { shards: 195, seals: 2 }], vals: { swordCritPerRank: 0.03 }, description: '기본 검 {crit} 확률이 {text=3%} 늘어납니다.', requires: ['b2_spin'], toggleableInLobby: false },
  { id: 'b2_crit_dmg', branch: 'tempo', subBranch: 'crit_flow', name: '치명 증폭', category: 'crit', maxRank: 3, costs: [{ shards: 90, essences: 1 }, { shards: 140, essences: 1 }, { shards: 200, essences: 2 }], vals: { critDamagePerRank: 0.10 }, description: '치명타 피해가 {critDmg=10%} 늘어납니다.', requires: ['b2_crit_chance'], toggleableInLobby: false },
  { id: 'unlock_transcendent_tempo', branch: 'tempo', subBranch: 'crit_flow', name: '폭풍과 관통의 초월', category: 'unlock_augment', maxRank: 1, costs: [{ seals: 6, essences: 3 }], vals: { unlockGroup: 'transcendent_tempo', transcendentTrees: ['storm', 'lance'] }, description: '{text=폭풍}과 {text=관통} 계열의 {text=초월 등급} 증강이 선택지와 등급 승격에서 등장하도록 해금합니다.', requires: ['b2_crit_chance', 'unlock_synergy_resonance'], toggleableInLobby: true },
  { id: 'unlock_variant_t1', branch: 'tempo', subBranch: 'variants', name: '원소 변칙 생태', category: 'unlock_variant', maxRank: 1, costs: [{ shards: 60, seals: 2 }], vals: { variants: ['big', 'fire', 'frost', 'toxic'] }, description: '{text=거대, 화염, 냉기, 역병} 변칙 개체가 필드에 등장하며, 처치 시 높은 경험치와 결정을 떨어뜨립니다.', requires: ['b2_speed'], toggleableInLobby: false },
  { id: 'unlock_variant_t2_agile', branch: 'tempo', subBranch: 'variants', name: '기동 변칙 생태', category: 'unlock_variant', maxRank: 1, costs: [{ shards: 90, seals: 2, essences: 1 }], vals: { variants: ['swift', 'frenzy', 'split', 'shadow'] }, description: '{text=질풍, 광란, 분열, 그림자} 변칙 개체가 필드에 등장하도록 해금합니다.', requires: ['unlock_variant_t1'], toggleableInLobby: false },
  { id: 'unlock_variant_t2_space', branch: 'tempo', subBranch: 'variants', name: '이공간 변칙 생태', category: 'unlock_variant', maxRank: 1, costs: [{ shards: 90, seals: 2, essences: 1 }], vals: { variants: ['rift', 'shield', 'gravity'] }, description: '{text=균열, 방패, 중력} 변칙 개체가 필드에 등장하도록 해금합니다.', requires: ['unlock_variant_t1'], toggleableInLobby: false },
  { id: 'b2_variant_harvest', branch: 'tempo', subBranch: 'variants', name: '변칙 채집', category: 'utility', maxRank: 3, costs: [{ shards: 70, seals: 1 }, { shards: 110, seals: 2, essences: 1 }, { shards: 160, seals: 3, essences: 1 }], vals: { variantBonusShard: 1, essenceChancePerRank: 0.005, essenceCapBase: 1, essenceCapPerRank: 2 }, description: '변칙 개체를 처치하면 고정 결정 {text=+1개}와 {text=0.5%} 확률로 초월 정수를 얻습니다(랭크에 따라 확률·상한 증가).', requires: ['unlock_variant_t2_agile'], toggleableInLobby: false },
  { id: 'b2_variant_core', branch: 'tempo', subBranch: 'variants', name: '변칙 핵 파쇄', category: 'mechanic', maxRank: 3, costs: [{ shards: 14, seals: 1 }, { shards: 26, seals: 2 }, { shards: 42, seals: 3 }], vals: { durationMs: 5000, atkPctByRank: [0, 1.0, 1.3, 1.6] }, description: '변칙 개체를 처치하면 5초 동안 불안정한 변칙 핵이 남습니다. 검으로 핵을 베면 {text=그 변칙의 힘을 적에게 역으로 터뜨려} {atk=100%/130%/160%} 피해와 변칙 효과를 입힙니다.', requires: ['unlock_variant_t1'], toggleableInLobby: false },
  { id: 'b2_variant_chain', branch: 'tempo', subBranch: 'variants', name: '변칙 연쇄 전염', category: 'mechanic', maxRank: 3, costs: [{ seals: 2, essences: 1 }, { seals: 3, essences: 2 }, { seals: 5, essences: 3 }], vals: { windowMs: 5000, maxChainByRank: [0, 1, 2, 3] }, description: '변칙 개체를 처치하면 주변 일반 적 1마리가 체력이 절반인 변칙 개체로 변이합니다. 5초 안에 연달아 처치하면 {text=최대 1/2/3연쇄까지} 결정 보너스와 초월 정수 획득 기회가 늘어납니다.', requires: ['unlock_variant_t2_space'], toggleableInLobby: true },
  { id: 'b2_telegraph_graze', branch: 'tempo', subBranch: 'crit_flow', name: '간발의 간파', category: 'mechanic', maxRank: 3, costs: [{ shards: 14, seals: 1 }, { shards: 26, seals: 2 }, { shards: 42, seals: 3 }], vals: { buffMs: 3000, spinBonusByRank: [0, 0.25, 0.35, 0.45], spellCdCutMsByRank: [0, 1000, 1500, 2000] }, description: '적의 공격 예고 범위에서 발동 직전에 빠져나오면 {text=간파}가 발동해 3초 동안 검이 {spin=25%/35%/45%} 빨리 돌고, 모든 주문의 남은 {cd=1초/1.5초/2초} 줄어듭니다.', requires: ['b2_spin'], toggleableInLobby: false },
  { id: 'b2_dual_spell_rhythm', branch: 'tempo', subBranch: 'spell_flow', name: '쌍주문 교차 공명', category: 'mechanic', maxRank: 3, costs: [{ shards: 16, seals: 1 }, { shards: 28, seals: 2 }, { shards: 44, seals: 3 }], vals: { spinBuffMs: 2000, spinBonusByRank: [0, 0.20, 0.28, 0.35], comboWindowMs: 4000, waveAtkPctByRank: [0, 1.2, 1.5, 1.8], cdCutPctByRank: [0, 0.15, 0.20, 0.25] }, description: '주문을 시전하면 2초 동안 검이 {spin=20%/28%/35%} 빨리 돕니다. 4초 안에 다른 주문을 이어 쓰면 공명 파동이 터져 {atk=120%/150%/180%} 피해를 주고 두 주문의 남은 {cd=15%/20%/25%} 감소합니다.', requires: ['unlock_slot_spell2'], toggleableInLobby: false },
  { id: 'b2_orbit_charge', branch: 'tempo', subBranch: 'crit_flow', name: '원심 충전', category: 'mechanic', maxRank: 3, costs: [{ seals: 2, essences: 1 }, { seals: 4, essences: 2 }, { seals: 6, essences: 3 }], vals: { maxStacks: 3, stepMs: 1000, maxAtkPctByRank: [0, 0.75, 1.0, 1.2] }, description: '검이 적을 맞히지 않고 도는 동안 1초마다 원심력이 충전됩니다(최대 3단계). 다음 검 적중 시 확정 {crit}와 관통 충격파로 최대 {atk=75%/100%/120%} 피해를 줍니다.', requires: ['b2_crit_dmg'], toggleableInLobby: false },

  { id: 'b3_magnet', branch: 'fortune', subBranch: 'trunk', name: '자석 수집가', category: 'utility', maxRank: 4, costs: [{ shards: 20 }, { shards: 40 }, { shards: 65 }, { shards: 95 }], vals: { magnetRadiusPctPerRank: 0.25 }, description: '경험치 조각과 결정의 흡수 범위가 {text=25%} 넓어집니다.', requires: [], toggleableInLobby: false },
  { id: 'unlock_variant_golden', branch: 'fortune', subBranch: 'events_synergy', name: '황금 개체 출현', category: 'unlock_variant', maxRank: 1, costs: [{ shards: 45 }], vals: { variants: ['golden'], baseGoldenChance: 0.01 }, description: '처치 시 막대한 경험치와 결정 8개를 주고, 난이도에 따라 15~60% 확률로 초월 정수를 떨어뜨리는 {text=황금 변칙 개체}가 필드에 등장합니다.', requires: ['b3_magnet'], toggleableInLobby: false },
  { id: 'b3_shard_jackpot', branch: 'fortune', subBranch: 'events_synergy', name: '결정 대박', category: 'utility', maxRank: 4, costs: [{ shards: 35, seals: 1 }, { shards: 65, seals: 1 }, { shards: 100, seals: 2 }, { shards: 145, seals: 2 }], vals: { jackpotChancePerRank: 0.05, jackpotMult: 2 }, description: '정예나 보스를 처치하면 {text=5%} 확률로 결정이 2배로 떨어집니다.', requires: ['unlock_variant_golden'], toggleableInLobby: false },
  { id: 'b3_xp_golden', branch: 'fortune', subBranch: 'events_synergy', name: '황금 추적자', category: 'utility', maxRank: 4, costs: [{ shards: 35 }, { shards: 55 }, { shards: 80 }, { shards: 105 }], vals: { xpBonusPerRank: 0.03, totalXpBonusCap: 0.60, goldenChanceBonusPerRank: 0.0035 }, description: '적 처치 경험치가 {text=3%} 늘어나고, 황금 변칙 개체가 나타날 확률이 {text=0.35%} 늘어납니다.', requires: ['unlock_variant_golden'], toggleableInLobby: false },
  { id: 'unlock_event_rush', branch: 'fortune', subBranch: 'events_synergy', name: '전장의 보물과 파도', category: 'mechanic', maxRank: 1, costs: [{ shards: 85, seals: 2 }], vals: { events: ['convoy', 'rush'] }, description: '전투 중 가끔 {text=보물수레}와 {text=무쌍 러시} 돌발 이벤트가 발생하도록 해금합니다.', requires: ['b3_xp_golden'], toggleableInLobby: true },
  { id: 'unlock_event_altar', branch: 'fortune', subBranch: 'events_synergy', name: '제단과 수호 거점', category: 'mechanic', maxRank: 1, costs: [{ shards: 85, seals: 2 }], vals: { events: ['blood', 'ward'] }, description: '전투 중 가끔 {text=피의 제단}과 {text=수호 거점} 돌발 이벤트가 발생하도록 해금합니다.', requires: ['b3_xp_golden'], toggleableInLobby: true },
  { id: 'unlock_synergy_fortune', branch: 'fortune', subBranch: 'synergy', name: '도박과 장난감', category: 'unlock_augment', maxRank: 1, costs: [{ seals: 4 }], vals: { unlockGroup: 'synergy_fortune', synergies: ['gambler', 'toy'] }, description: '{text=도박사}와 {text=장난감} 시너지 및 관련 증강이 선택지에 등장하도록 해금합니다.', requires: ['b3_magnet'], toggleableInLobby: true },
  { id: 'b3_synergy_focus', branch: 'fortune', subBranch: 'synergy', name: '시너지 집중', category: 'mechanic', maxRank: 4, costs: [{ shards: 70, essences: 1 }, { shards: 110, essences: 1 }, { shards: 160, essences: 2 }, { shards: 210, essences: 2 }], vals: { synergyFocusChancePerRank: 0.04, synergyChoiceCount: 3 }, description: '레벨업 증강 제안 시 {text=4%} 확률로 시너지 3개 중 1개를 고른 뒤, 해당 시너지 증강만 선택지에 등장합니다.', requires: ['unlock_synergy_fortune'], toggleableInLobby: false },
  { id: 'unlock_synergy_chaos', branch: 'fortune', subBranch: 'synergy', name: '변칙과 만화경', category: 'unlock_augment', maxRank: 1, costs: [{ seals: 8, essences: 3 }], vals: { unlockGroup: 'synergy_chaos', synergies: ['anomaly', 'cartoon'] }, description: '{text=변칙}과 {text=만화경} 시너지 및 관련 증강이 선택지에 등장하도록 해금합니다.', requires: ['b3_synergy_focus'], toggleableInLobby: true },
  { id: 'b3_extra_reroll', branch: 'fortune', subBranch: 'offer_dopamine', name: '재도전의 패', category: 'mechanic', maxRank: 1, costs: [{ shards: 60, seals: 1 }], vals: { extraReroll: 1 }, description: '증강 선택마다 각 카드를 {text=한 번 더} 다시 뽑을 수 있습니다.', requires: ['b3_magnet'], toggleableInLobby: false },
  { id: 'b3_reroll_alchemy', branch: 'fortune', subBranch: 'offer_dopamine', name: '승격의 주사위', category: 'mechanic', maxRank: 4, costs: [{ shards: 45, seals: 1 }, { shards: 70, seals: 1 }, { shards: 100, seals: 1 }, { shards: 135, seals: 1 }], vals: { upgradeChancePerRank: 0.04, maxTotalUpgradeChance: 0.95 }, description: '증강을 다시 뽑을 때 {text=4%} 확률로 카드 등급이 한 단계 오릅니다.', requires: ['b3_extra_reroll'], toggleableInLobby: false },
  { id: 'b3_ban_extra', branch: 'fortune', subBranch: 'offer_dopamine', name: '한 장 더', category: 'mechanic', maxRank: 4, costs: [{ shards: 50, seals: 1 }, { shards: 85, seals: 1 }, { shards: 130, seals: 1 }, { shards: 185, seals: 1 }], vals: { bonusSlotChancePerRank: 0.03 }, description: '증강 제안 시 {text=3%} 확률로 카드가 1장 더 나타납니다.', requires: ['b3_extra_reroll'], toggleableInLobby: false },
  { id: 'b3_fate_surge', branch: 'fortune', subBranch: 'offer_dopamine', name: '운명의 가호', category: 'mechanic', maxRank: 4, costs: [{ essences: 1 }, { essences: 2 }, { essences: 3 }, { essences: 4 }], vals: { luckPerRank: 0.04, offerSurgeChancePerRank: 0.03 }, description: '운이 {text=4%} 좋아지고, 증강 제안 시 {text=3%} 확률로 제시되는 모든 카드의 등급이 한 단계 오릅니다(자수정에서 초월로는 오르지 않습니다).', requires: ['b3_ban_extra'], toggleableInLobby: false },
  { id: 'b3_double_pick', branch: 'fortune', subBranch: 'offer_dopamine', name: '더블 찬스', category: 'mechanic', maxRank: 4, costs: [{ essences: 2 }, { essences: 2 }, { essences: 3 }, { essences: 4 }], vals: { doublePickChancePerRank: 0.02 }, description: '레벨업 증강 제안 시 {text=2%} 확률로 같은 선택지에서 증강을 {text=2장} 고를 수 있습니다.', requires: ['b3_ban_extra'], toggleableInLobby: false },
  { id: 'unlock_transcendent_fortune', branch: 'fortune', subBranch: 'offer_dopamine', name: '비전 스킬의 초월', category: 'unlock_augment', maxRank: 1, costs: [{ seals: 6, essences: 3 }], vals: { unlockGroup: 'transcendent_fortune', transcendentTrees: ['skill'] }, description: '{text=스킬} 계열의 {text=초월 등급} 증강이 선택지와 등급 승격에서 등장하도록 해금합니다.', requires: ['b3_synergy_focus', 'b3_ban_extra'], toggleableInLobby: true },
  { id: 'b3_golden_fever', branch: 'fortune', subBranch: 'events_synergy', name: '황금 열병', category: 'mechanic', maxRank: 3, costs: [{ shards: 16, seals: 1 }, { shards: 28, seals: 2 }, { shards: 44, seals: 3 }], vals: { procChanceByRank: [0, 0.25, 0.35, 0.45], buffMs: 8000, moveSpeedBonus: 0.30 }, description: '황금 변칙 개체를 처치하면 {text=25%/35%/45% 확률로 황금 열병}이 터져 황금 개체가 추가로 몰려나오고, 8초 동안 {speed=30%} 빨라지며 전장의 조각을 끌어들입니다.', requires: ['b3_xp_golden'], toggleableInLobby: false },
  { id: 'b3_event_miracle', branch: 'fortune', subBranch: 'events_synergy', name: '기적의 전장 변이', category: 'mechanic', maxRank: 3, costs: [{ shards: 18, seals: 1 }, { shards: 32, seals: 2 }, { shards: 50, seals: 3 }], vals: { miracleChanceByRank: [0, 0.15, 0.25, 0.35] }, description: '전장 돌발 이벤트가 발생할 때 {text=15%/25%/35% 확률로 황금 변이 이벤트}로 승격되어, 보상이 크게 늘어나고 특수 보너스가 붙습니다.', requires: ['unlock_event_rush'], toggleableInLobby: false },
  { id: 'b3_chain_upgrade', branch: 'fortune', subBranch: 'offer_dopamine', name: '기적의 연쇄 승격', category: 'mechanic', maxRank: 3, costs: [{ essences: 2 }, { essences: 4 }, { essences: 6 }], vals: { chainChanceByRank: [0, 0.20, 0.30, 0.40] }, description: '증강 카드의 등급이 오를 때 {text=20%/30%/40% 확률로 한 번 더 승격}하며, 자수정에서 초월 등급까지 오를 수 있습니다. 자수정 이상 연쇄 시 이번 선택의 다시 뽑기 횟수를 되돌려받습니다.', requires: ['b3_fate_surge'], toggleableInLobby: false },
  { id: 'b3_all_silver_sweep', branch: 'fortune', subBranch: 'offer_dopamine', name: '실버 싹쓸이', category: 'mechanic', maxRank: 3, costs: [{ shards: 16, seals: 1 }, { shards: 28, seals: 2 }, { shards: 44, seals: 3 }], vals: { sweepChanceByRank: [0, 0.25, 0.35, 0.45] }, description: '증강 제안에 실버 카드만 등장하면 {text=25%/35%/45% 확률로 실버 싹쓸이}가 발동해 제시된 카드를 모두 한 번에 얻습니다.', requires: ['b3_ban_extra'], toggleableInLobby: false },
  { id: 'b3_fusion_intuition', branch: 'fortune', subBranch: 'synergy', name: '운명의 융합 직감', category: 'mechanic', maxRank: 3, costs: [{ seals: 2, essences: 1 }, { seals: 4, essences: 2 }, { seals: 6, essences: 3 }], vals: { procChanceByRank: [0, 0.10, 0.18, 0.25] }, description: '융합 가능한 스킬·주문 조합을 갖추고 있으면 증강 제안 시 {text=10%/18%/25% 확률로 해당 융합 카드가 보너스 선택지}로 함께 나타납니다. 선택 시 두 기술의 {cd}이 초기화되고 결정이 쏟아집니다.', requires: ['b3_synergy_focus'], toggleableInLobby: false },

  { id: 'core_sword_heart', branch: 'core', subBranch: 'core', name: '기원의 별', category: 'mechanic', maxRank: 1, costs: [{}], description: 'PvE를 시작할 때 {text=무작위 가호}를 얻습니다.', requires: [], requiresAllMax: true, toggleableInLobby: true },
];

const META_CONTRACTS = [
  { id: 'bossOnePlusOne', name: '쌍둥이 보스', bonusRewardPct: 0.60, description: '보스가 매번 2체씩, 각각 체력 80%로 함께 등장합니다.' },
  { id: 'dualVariant', name: '이중 변칙', bonusRewardPct: 0.30, description: '변칙 출현 확률이 15%p 늘어나고, 변칙 개체 생성 시 35% 확률로 2번째 변칙이 중첩됩니다.' },
  { id: 'enemyOverdrive', name: '광폭화', bonusRewardPct: 0.45, description: '적의 공격 주기가 20% 빨라지고 이동 속도가 1.15배가 됩니다.' },
  { id: 'steelArmor', name: '강철 갑옷', bonusRewardPct: 0.30, description: '정예·보스·변칙 개체가 최대 체력 25%의 갑옷을 두릅니다. 갑옷이 남아 있는 동안 넉백과 둔화 효과가 60% 줄어듭니다.' },
  { id: 'swarmSurge', name: '포위 증원', bonusRewardPct: 0.25, description: '정예 무리가 1마리씩 늘어나고 포위 웨이브가 30초 대신 20초마다 옵니다.' },
  { id: 'toughHorde', name: '질긴 군세', bonusRewardPct: 0.20, description: '모든 적의 최대 체력이 25% 늘어납니다.' },
];

const META_SKINS = [
  {
    id: 'skin_swordsaint_blade',
    name: '종루의 검',
    condition: { defeatedBoss: 'swordsaint', label: '종루의 검성 1회 처치' },
    cost: { shards: 350, seals: 4, essences: 1 },
    description: '종루의 검성이 휘두르던 대검입니다. 장착하면 기사가 금빛 장식이 들어간 흑철 갑옷을 입습니다.',
  },
  {
    id: 'skin_crimson_sovereign',
    name: '심홍 패왕검',
    unlockType: 'achievement',
    condition: { achievementId: 'boss_all_eight', label: "업적 '여덟 군주의 종언' 달성" },
    cost: { shards: 0, seals: 0, essences: 0 },
    description: '여덟 군주의 패기를 담은 진홍빛 검신에 왕관 모양의 금빛 코등이가 달린 검입니다.',
  },
  {
    id: 'skin_astral_eclipse',
    name: '성운 일식검',
    unlockType: 'achievement',
    condition: { achievementId: 'combat_boss8_run', label: "업적 '끝없는 검무' 달성" },
    cost: { shards: 0, seals: 0, essences: 0 },
    description: '밤하늘처럼 어두운 검신 양쪽으로 은빛 날이 뻗고, 두 초승달 사이에 월장석이 박혀 있습니다.',
  },
  {
    id: 'skin_prism_kaleidoscope',
    name: '만화경 프리즘검',
    unlockType: 'achievement',
    condition: { achievementId: 'build_fortune_chaos', label: "업적 '운명의 변칙자' 달성" },
    cost: { shards: 0, seals: 0, essences: 0 },
    description: '휘어진 검날의 보랏빛 수정판 사이로 밝은 자주색 틈이 이어집니다.',
  },
  {
    id: 'skin_hellfire_obsidian',
    name: '흑요석 지옥검',
    unlockType: 'achievement',
    condition: { achievementId: 'chal_hell_boss4', label: "업적 '지옥 행군자' 달성" },
    cost: { shards: 0, seals: 0, essences: 0 },
    description: '한쪽 날이 톱니처럼 갈라진 흑요석 검으로, 검신의 균열에 용암이 흐릅니다.',
  },
  {
    id: 'skin_gilded_aegis',
    name: '황금 서약검',
    unlockType: 'achievement',
    condition: { achievementId: 'chal_contract_all5', label: "업적 '6계약의 패자' 달성" },
    cost: { shards: 0, seals: 0, essences: 0 },
    description: '여섯 계약을 모두 정복한 증표로 흰 검신에 금을 입히고 방패 모양 코등이를 달았습니다.',
  },
];

// Knight armor sold apart from its sword (docs/SKIN_DESIGN.md §2). 종루 armor comes with its sword.
// `art: false` marks a placeholder: the knight keeps the base sprite with a tint until the sheets exist.
const ARMOR_COST = { shards: 280, seals: 3, essences: 1 };
const META_ARMORS = [
  { id: 'armor_swordsaint', skin: 'skin_swordsaint_blade', name: '종루의 흑철 갑옷', bundled: true, art: true, cost: { shards: 0, seals: 0, essences: 0 },
    description: '금빛 장식이 들어간 흑철 갑옷입니다. 종루의 검을 얻으면 함께 얻습니다.' },
  { id: 'armor_crimson', skin: 'skin_crimson_sovereign', name: '심홍 패왕 갑주', art: true, tint: 'sepia(1) saturate(3) hue-rotate(300deg) brightness(.8)', cost: ARMOR_COST,
    description: '진홍 망토와 금빛 왕관 장식이 달린 갑주입니다.' },
  { id: 'armor_astral', skin: 'skin_astral_eclipse', name: '성운 일식 갑주', art: true, tint: 'sepia(1) saturate(2) hue-rotate(205deg) brightness(.75)', cost: ARMOR_COST,
    description: '밤하늘빛 판금에 은빛 초승달 견갑을 두른 갑주입니다.' },
  { id: 'armor_prism', skin: 'skin_prism_kaleidoscope', name: '만화경 수정 갑주', art: true, tint: 'sepia(1) saturate(2.2) hue-rotate(230deg) brightness(.95)', cost: ARMOR_COST,
    description: '보랏빛 수정판을 겹겹이 이어 붙인 갑주입니다.' },
  { id: 'armor_hellfire', skin: 'skin_hellfire_obsidian', name: '흑요석 업화 갑주', art: true, tint: 'sepia(1) saturate(3) hue-rotate(320deg) brightness(.55)', cost: ARMOR_COST,
    description: '흑요석 판 사이로 용암빛 균열이 흐르는 갑주입니다.' },
  { id: 'armor_gilded', skin: 'skin_gilded_aegis', name: '황금 서약 갑주', art: true, tint: 'sepia(1) saturate(2.4) hue-rotate(5deg) brightness(1.05)', cost: ARMOR_COST,
    description: '흰 판금에 금을 입히고 가슴에 방패 문장을 새긴 갑주입니다.' },
];
const NODE_MAP = Object.create(null);
for (let i = 0; i < META_NODES.length; i++) NODE_MAP[META_NODES[i].id] = META_NODES[i];
const CONTRACT_MAP = Object.create(null);
for (let i = 0; i < META_CONTRACTS.length; i++) CONTRACT_MAP[META_CONTRACTS[i].id] = META_CONTRACTS[i];
const SKIN_MAP = Object.create(null);
for (let i = 0; i < META_SKINS.length; i++) SKIN_MAP[META_SKINS[i].id] = META_SKINS[i];
const ARMOR_MAP = Object.create(null);
for (let i = 0; i < META_ARMORS.length; i++) ARMOR_MAP[META_ARMORS[i].id] = META_ARMORS[i];

function emptyWallet() {
  return { shards: 0, seals: 0, essences: 0 };
}

function emptyMetaState() {
  return { ranks: {}, disabledUnlocks: [], activeContracts: [], ownedSkins: [], equippedSkin: null, ownedArmors: [], equippedArmor: null, firstBossKills: [], defeatedBosses: [] };
}

function normalizeCost(raw) {
  const c = raw && typeof raw === 'object' ? raw : {};
  return {
    shards: Math.max(0, Math.floor(Number(c.shards) || 0)),
    seals: Math.max(0, Math.floor(Number(c.seals) || 0)),
    essences: Math.max(0, Math.floor(Number(c.essences) || 0)),
  };
}

// Legacy node IDs that were split into separate nodes. Existing saves inherit equivalent ranks.
const LEGACY_SPLIT_RANKS = {
  b1_boss_bounty: [
    { id: 'b1_trophy_sustain', map: function (r) { return r; } },
    { id: 'b1_boss_spoils', map: function (r) { return r; } },
  ],
  b3_magnet_jackpot: [
    { id: 'b3_magnet', map: function (r) { return r; } },
    { id: 'b3_shard_jackpot', map: function (r) { return r; } },
  ],
  b3_lucky_reroll: [
    { id: 'b3_extra_reroll', map: function (r) { return r > 0 ? 1 : 0; } },
    { id: 'b3_reroll_alchemy', map: function (r) { return r; } },
  ],
  unlock_variant_t2: [
    { id: 'unlock_variant_t2_agile', map: function (r) { return r > 0 ? 1 : 0; } },
    { id: 'unlock_variant_t2_space', map: function (r) { return r > 0 ? 1 : 0; } },
    { id: 'b2_variant_harvest', map: function (r) { return r > 0 ? 2 : 0; } },
  ],
  unlock_synergy_tactical: [
    { id: 'unlock_synergy_resonance', map: function (r) { return r > 0 ? 1 : 0; } },
    { id: 'unlock_synergy_chrono', map: function (r) { return r > 0 ? 1 : 0; } },
  ],
  unlock_field_events: [
    { id: 'unlock_event_rush', map: function (r) { return r > 0 ? 1 : 0; } },
    { id: 'unlock_event_altar', map: function (r) { return r > 0 ? 1 : 0; } },
  ],
};

const LEGACY_SPLIT_DISABLED = {
  unlock_synergy_tactical: ['unlock_synergy_resonance', 'unlock_synergy_chrono'],
  unlock_field_events: ['unlock_event_rush', 'unlock_event_altar'],
};

function normalizeMetaState(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const ranks = {};
  const rawRanks = src.ranks && typeof src.ranks === 'object' ? src.ranks : {};
  const keys = Object.keys(rawRanks);
  for (let i = 0; i < keys.length; i++) {
    const id = keys[i];
    const rawVal = Math.max(0, Math.floor(Number(rawRanks[id]) || 0));
    if (rawVal <= 0) continue;
    const node = NODE_MAP[id];
    if (node) {
      const r = Math.min(node.maxRank, rawVal);
      if (r > (ranks[id] || 0)) ranks[id] = r;
      continue;
    }
    const split = LEGACY_SPLIT_RANKS[id];
    if (split) {
      for (let j = 0; j < split.length; j++) {
        const target = NODE_MAP[split[j].id];
        if (!target) continue;
        const mapped = Math.max(0, Math.min(target.maxRank, split[j].map(rawVal)));
        if (mapped > (ranks[target.id] || 0)) ranks[target.id] = mapped;
      }
    }
  }
  const disabledUnlocks = [];
  if (Array.isArray(src.disabledUnlocks)) {
    for (let i = 0; i < src.disabledUnlocks.length; i++) {
      const uid = src.disabledUnlocks[i];
      if (NODE_MAP[uid] && NODE_MAP[uid].toggleableInLobby && disabledUnlocks.indexOf(uid) < 0) {
        disabledUnlocks.push(uid);
      } else if (LEGACY_SPLIT_DISABLED[uid]) {
        const targets = LEGACY_SPLIT_DISABLED[uid];
        for (let j = 0; j < targets.length; j++) {
          const tid = targets[j];
          if (NODE_MAP[tid] && NODE_MAP[tid].toggleableInLobby && disabledUnlocks.indexOf(tid) < 0) disabledUnlocks.push(tid);
        }
      }
    }
  }
  const activeContracts = [];
  if (Array.isArray(src.activeContracts)) {
    for (let i = 0; i < src.activeContracts.length; i++) {
      const cid = src.activeContracts[i];
      if (CONTRACT_MAP[cid] && activeContracts.indexOf(cid) < 0) activeContracts.push(cid);
    }
  }
  const ownedSkins = [];
  if (Array.isArray(src.ownedSkins)) {
    for (let i = 0; i < src.ownedSkins.length; i++) {
      const sid = src.ownedSkins[i];
      if (SKIN_MAP[sid] && ownedSkins.indexOf(sid) < 0) ownedSkins.push(sid);
    }
  }
  const equippedSkin = src.equippedSkin && ownedSkins.indexOf(src.equippedSkin) >= 0 ? src.equippedSkin : null;
  const ownedArmors = [];
  for (let i = 0; i < META_ARMORS.length; i++) {
    const armor = META_ARMORS[i];
    const listed = Array.isArray(src.ownedArmors) && src.ownedArmors.indexOf(armor.id) >= 0;
    if ((listed || armor.bundled) && ownedSkins.indexOf(armor.skin) >= 0) ownedArmors.push(armor.id);
  }
  // Before armor was sold apart, equipping the 종루 sword also dressed the knight; keep that look.
  const wantedArmor = src.equippedArmor === undefined && equippedSkin === 'skin_swordsaint_blade' ? 'armor_swordsaint' : src.equippedArmor;
  const equippedArmor = wantedArmor && ownedArmors.indexOf(wantedArmor) >= 0 ? wantedArmor : null;
  const firstBossKills = Array.isArray(src.firstBossKills) ? src.firstBossKills.slice() : [];
  const defeatedBosses = Array.isArray(src.defeatedBosses) ? src.defeatedBosses.slice() : [];
  return { ranks: ranks, disabledUnlocks: disabledUnlocks, activeContracts: activeContracts, ownedSkins: ownedSkins, equippedSkin: equippedSkin, ownedArmors: ownedArmors, equippedArmor: equippedArmor, firstBossKills: firstBossKills, defeatedBosses: defeatedBosses };
}

function totalSpentByCurrency(ranks) {
  const r = ranks || {};
  const sum = emptyWallet();
  for (let i = 0; i < META_NODES.length; i++) {
    const n = META_NODES[i];
    const rank = Math.max(0, Math.min(n.maxRank, Math.floor(Number(r[n.id]) || 0)));
    for (let k = 0; k < rank; k++) {
      const c = normalizeCost(n.costs[k]);
      sum.shards += c.shards;
      sum.seals += c.seals;
      sum.essences += c.essences;
    }
  }
  return sum;
}

function nextCostOf(nodeId, ranks) {
  const n = NODE_MAP[nodeId];
  if (!n) return null;
  const cur = Math.max(0, Math.floor(Number(ranks && ranks[nodeId]) || 0));
  if (cur >= n.maxRank) return null;
  return normalizeCost(n.costs[cur]);
}

function canAfford(wallet, cost) {
  const w = normalizeCost(wallet);
  const c = normalizeCost(cost);
  return w.shards >= c.shards && w.seals >= c.seals && w.essences >= c.essences;
}

function canUpgradeNode(nodeId, state, wallet) {
  const n = NODE_MAP[nodeId];
  if (!n) return false;
  const norm = normalizeMetaState(state);
  const cost = nextCostOf(nodeId, norm.ranks);
  if (!cost || !canAfford(wallet, cost)) return false;
  const reqNodes = n.requires || [];
  for (let i = 0; i < reqNodes.length; i++) {
    if (!((norm.ranks[reqNodes[i]] || 0) > 0)) return false;
  }
  if (n.requiresAllMax && !allNodesMaxed(norm)) return false;
  return true;
}

function allNodesMaxed(state) {
  const norm = normalizeMetaState(state);
  for (let i = 0; i < META_NODES.length; i++) {
    const n = META_NODES[i];
    if (n.requiresAllMax) continue;
    if ((norm.ranks[n.id] || 0) < n.maxRank) return false;
  }
  return true;
}

function heartProgress(state) {
  const norm = normalizeMetaState(state);
  let have = 0, total = 0;
  for (let i = 0; i < META_NODES.length; i++) {
    const n = META_NODES[i];
    if (n.requiresAllMax) continue;
    total += n.maxRank;
    have += Math.min(n.maxRank, norm.ranks[n.id] || 0);
  }
  return { have: have, total: total };
}

function branchProgress(branchId, state) {
  const norm = normalizeMetaState(state);
  let have = 0, total = 0;
  for (let i = 0; i < META_NODES.length; i++) {
    const n = META_NODES[i];
    if (n.branch !== branchId || n.requiresAllMax) continue;
    total += n.maxRank;
    have += Math.min(n.maxRank, norm.ranks[n.id] || 0);
  }
  return { have: have, total: total };
}

function branchHasAffordable(branchId, state, wallet) {
  const norm = normalizeMetaState(state);
  for (let i = 0; i < META_NODES.length; i++) {
    const n = META_NODES[i];
    if (n.branch !== branchId) continue;
    if (canUpgradeNode(n.id, norm, wallet)) return true;
  }
  return false;
}

function applyUpgrade(nodeId, state) {
  const norm = normalizeMetaState(state);
  const cost = nextCostOf(nodeId, norm.ranks);
  if (!cost) return null;
  const nextRanks = Object.assign({}, norm.ranks);
  nextRanks[nodeId] = (nextRanks[nodeId] || 0) + 1;
  return {
    cost: cost,
    state: Object.assign({}, norm, { ranks: nextRanks }),
  };
}

function respecState(state) {
  const norm = normalizeMetaState(state);
  return {
    refund: totalSpentByCurrency(norm.ranks),
    state: {
      ranks: {},
      disabledUnlocks: [],
      activeContracts: [],
      ownedSkins: norm.ownedSkins.slice(),
      equippedSkin: norm.equippedSkin,
      ownedArmors: norm.ownedArmors.slice(),
      equippedArmor: norm.equippedArmor,
      firstBossKills: norm.firstBossKills.slice(),
      defeatedBosses: norm.defeatedBosses.slice(),
    },
  };
}

function canBuySkin(skinId, state, wallet) {
  const skin = SKIN_MAP[skinId];
  if (!skin || skin.unlockType === 'achievement') return false;
  const norm = normalizeMetaState(state);
  if (norm.ownedSkins.indexOf(skinId) >= 0) return false;
  if (skin.condition && skin.condition.defeatedBoss && norm.defeatedBosses.indexOf(skin.condition.defeatedBoss) < 0) return false;
  return canAfford(wallet, skin.cost);
}

function applyBuySkin(skinId, state) {
  const skin = SKIN_MAP[skinId];
  if (!skin) return null;
  const norm = normalizeMetaState(state);
  if (norm.ownedSkins.indexOf(skinId) >= 0) return null;
  const nextOwned = norm.ownedSkins.concat(skinId);
  return {
    cost: normalizeCost(skin.cost),
    state: normalizeMetaState(Object.assign({}, norm, { ownedSkins: nextOwned, equippedSkin: skinId,
      equippedArmor: skinId === 'skin_swordsaint_blade' ? 'armor_swordsaint' : norm.equippedArmor })),
  };
}

function canBuyArmor(armorId, state, wallet) {
  const armor = ARMOR_MAP[armorId];
  if (!armor || armor.bundled) return false;
  const norm = normalizeMetaState(state);
  if (norm.ownedArmors.indexOf(armorId) >= 0 || norm.ownedSkins.indexOf(armor.skin) < 0) return false;
  return canAfford(wallet, armor.cost);
}

function applyBuyArmor(armorId, state) {
  const armor = ARMOR_MAP[armorId];
  if (!armor) return null;
  const norm = normalizeMetaState(state);
  if (norm.ownedArmors.indexOf(armorId) >= 0 || norm.ownedSkins.indexOf(armor.skin) < 0) return null;
  return {
    cost: normalizeCost(armor.cost),
    state: Object.assign({}, norm, { ownedArmors: norm.ownedArmors.concat(armorId), equippedArmor: armorId }),
  };
}

// Matching sword and armor turn on the set's kill effect.
function skinSetActive(state) {
  const norm = normalizeMetaState(state);
  const armor = norm.equippedArmor && ARMOR_MAP[norm.equippedArmor];
  return !!(armor && norm.equippedSkin && armor.skin === norm.equippedSkin);
}

function hasAffordableUpgrade(wallet, state) {
  const norm = normalizeMetaState(state);
  for (let i = 0; i < META_NODES.length; i++) {
    if (canUpgradeNode(META_NODES[i].id, norm, wallet)) return true;
  }
  return false;
}

function isUnlockActive(nodeId, norm) {
  return (norm.ranks[nodeId] || 0) > 0 && norm.disabledUnlocks.indexOf(nodeId) < 0;
}

function rankOf(nodeId, norm) {
  return norm.ranks[nodeId] || 0;
}

const NOOP_META = {
  enabled: false,
  flatHp: 0, flatDamage: 0, moveSpeed: 0, length: 0, spin: 0, cooldownCut: 0, swordCrit: 0, critDamage: 0, luck: 0,
  magnetRadiusPct: 0, jackpotChance: 0, jackpotMult: 2, xpBonus: 0, totalXpBonusCap: 0.5, goldenChanceBonus: 0,
  extraReroll: 0, rerollUpgradeChance: 0, rerollUpgradeMax: 0, bonusSlotChance: 0,
  lastStandRank: 0, lastStandHealPct: 0, lastStandInvulnMs: 0, lastStandCritBuffMs: 0, lastStandKbRadius: 280, lastStandKbForce: 1100,
  eliteHealPct: 0, bossHealPct: 0, doubleBossRewardChance: 0, doublePickChance: 0, offerSurgeChance: 0,
  synergyFocusChance: 0, synergyChoiceCount: 0, startSkillChoiceAll: false,
  globalShardBonus: 0, variantBonusShard: 0, variantEssenceChance: 0,
  bloodRallyPct: 0, ringCrusherRank: 0, arenaClashRank: 0, blitzHuntRank: 0, bossEncoreEnabled: false,
  variantCoreRank: 0, variantChainRank: 0, telegraphGrazeRank: 0, dualSpellRhythmRank: 0, orbitChargeRank: 0,
  goldenFeverRank: 0, eventMiracleRank: 0, chainUpgradeRank: 0, allSilverSweepRank: 0, fusionIntuitionRank: 0,
  fieldEventsEnabled: false, contractsEnabled: false, activeContracts: [], contractRewardMult: 1,
  unlockedDifficulties: ['easy', 'normal', 'hard', 'super-hard', 'hell'],
  unlockedBossSets: ['swordsaint', 'forge', 'rootcrown', 'gatekeeper', 'maestro', 'stormray', 'crab', 'centipede'],
  unlockedVariants: ['golden', 'big', 'fire', 'frost', 'toxic', 'swift', 'frenzy', 'split', 'shadow', 'rift', 'shield', 'gravity'],
  lockedAbilities: [], lockedSynergies: [], lockedTiers: [],
  baseSkillCap: 4, baseSpellCap: 2, skillUpgradeMax: 5,
  unlockedTranscendentTrees: ['titan', 'resolve', 'storm', 'lance', 'skill'],
  equippedSkin: null,
  equippedArmor: null,
  cacheKey: 'noop',
};

function compileMeta(state, enabled, difficulty) {
  if (enabled === false) return NOOP_META;
  const norm = normalizeMetaState(state);
  const rHp = rankOf('b1_hp', norm);
  const rAtk = rankOf('b1_atk', norm);
  const rLen = rankOf('b1_length', norm);
  const rSustain = rankOf('b1_trophy_sustain', norm);
  const rSpoils = rankOf('b1_boss_spoils', norm);
  const rLast = rankOf('b1_last_stand', norm);
  const rSpd = rankOf('b2_speed', norm);
  const rSpin = rankOf('b2_spin', norm);
  const rCd = rankOf('b2_haste', norm);
  const rCrit = rankOf('b2_crit_chance', norm);
  const rCritD = rankOf('b2_crit_dmg', norm);
  const rHarvest = rankOf('b2_variant_harvest', norm);
  const rMag = rankOf('b3_magnet', norm);
  const rJackpot = rankOf('b3_shard_jackpot', norm);
  const rXp = rankOf('b3_xp_golden', norm);
  const rSyn = rankOf('b3_synergy_focus', norm);
  const rExtraReroll = rankOf('b3_extra_reroll', norm);
  const rRerollAlch = rankOf('b3_reroll_alchemy', norm);
  const rBan = rankOf('b3_ban_extra', norm);
  const rFate = rankOf('b3_fate_surge', norm);
  const rDouble = rankOf('b3_double_pick', norm);
  const rBloodRally = rankOf('b1_blood_rally', norm);
  const rRingCrusher = rankOf('b1_ring_crusher', norm);
  const rArenaClash = rankOf('b1_arena_clash', norm);
  const rBlitzHunt = rankOf('b1_blitz_hunt', norm);
  const rVariantCore = rankOf('b2_variant_core', norm);
  const rVariantChain = rankOf('b2_variant_chain', norm);
  const rTelegraphGraze = rankOf('b2_telegraph_graze', norm);
  const rDualSpellRhythm = rankOf('b2_dual_spell_rhythm', norm);
  const rOrbitCharge = rankOf('b2_orbit_charge', norm);
  const rGoldenFever = rankOf('b3_golden_fever', norm);
  const rEventMiracle = rankOf('b3_event_miracle', norm);
  const rChainUpgrade = rankOf('b3_chain_upgrade', norm);
  const rAllSilverSweep = rankOf('b3_all_silver_sweep', norm);
  const rFusionIntuition = rankOf('b3_fusion_intuition', norm);

  const unlockedDifficulties = DEFAULT_UNLOCKED_DIFFICULTIES.slice();
  if (rankOf('unlock_diff_hard', norm) > 0) unlockedDifficulties.push('hard');
  if (rankOf('unlock_diff_superhard', norm) > 0) unlockedDifficulties.push('super-hard');
  if (rankOf('unlock_diff_hell', norm) > 0) unlockedDifficulties.push('hell');

  const unlockedBossSets = DEFAULT_UNLOCKED_BOSS_SETS.slice();
  let globalShardBonus = 0;
  if (rankOf('unlock_boss_mid', norm) > 0) {
    unlockedBossSets.push('gatekeeper', 'maestro');
    globalShardBonus += 0.10;
  }
  if (rankOf('unlock_boss_late', norm) > 0) {
    unlockedBossSets.push('stormray', 'crab', 'centipede');
    globalShardBonus += 0.10;
  }

  const unlockedVariants = [];
  if (rankOf('unlock_variant_golden', norm) > 0) unlockedVariants.push('golden');
  if (rankOf('unlock_variant_t1', norm) > 0) unlockedVariants.push('big', 'fire', 'frost', 'toxic');
  if (rankOf('unlock_variant_t2_agile', norm) > 0) unlockedVariants.push('swift', 'frenzy', 'split', 'shadow');
  if (rankOf('unlock_variant_t2_space', norm) > 0) unlockedVariants.push('rift', 'shield', 'gravity');

  const lockedAbilities = [];
  if (!isUnlockActive('unlock_spells_tactical', norm)) {
    lockedAbilities.push('exhaust');
    for (let i = 0; i < BOOK.NEW_SPELLS.length; i++) lockedAbilities.push(BOOK.NEW_SPELLS[i].id);
  }
  if (!isUnlockActive('unlock_skills_tactical', norm)) {
    lockedAbilities.push('turret');
    for (let i = 0; i < 2 && i < BOOK.NEW_SKILLS.length; i++) lockedAbilities.push(BOOK.NEW_SKILLS[i].id);
  }
  if (!isUnlockActive('unlock_skills_arcane', norm)) {
    for (let i = 2; i < BOOK.NEW_SKILLS.length; i++) lockedAbilities.push(BOOK.NEW_SKILLS[i].id);
  }

  const lockedSynergies = [];
  if (!isUnlockActive('unlock_synergy_element', norm)) lockedSynergies.push('pyromancer', 'demolitionist', 'dominator');
  if (!isUnlockActive('unlock_synergy_resonance', norm)) lockedSynergies.push('swordResonance', 'summoner');
  if (!isUnlockActive('unlock_synergy_chrono', norm)) lockedSynergies.push('chronomancer', 'stacking');
  if (!isUnlockActive('unlock_synergy_fortune', norm)) lockedSynergies.push('gambler', 'toy');
  if (!isUnlockActive('unlock_synergy_chaos', norm)) lockedSynergies.push('anomaly', 'cartoon');

  const enabledFieldEvents = [];
  if (isUnlockActive('unlock_event_rush', norm)) enabledFieldEvents.push('convoy', 'rush');
  if (isUnlockActive('unlock_event_altar', norm)) enabledFieldEvents.push('blood', 'ward');

  const unlockedTranscendentTrees = [];
  if (isUnlockActive('unlock_transcendent_power', norm)) unlockedTranscendentTrees.push('titan', 'resolve');
  if (isUnlockActive('unlock_transcendent_tempo', norm)) unlockedTranscendentTrees.push('storm', 'lance');
  if (isUnlockActive('unlock_transcendent_fortune', norm)) unlockedTranscendentTrees.push('skill');

  const lockedTiers = [];
  if (unlockedTranscendentTrees.length === 0) lockedTiers.push('transcendent');

  const contractsEnabled = rankOf('unlock_contracts', norm) > 0 && difficulty !== 'easy';
  const activeContracts = contractsEnabled ? norm.activeContracts.slice() : [];
  let contractRewardMult = 1;
  for (let i = 0; i < activeContracts.length; i++) {
    const c = CONTRACT_MAP[activeContracts[i]];
    if (c) contractRewardMult += c.bonusRewardPct;
  }

  const nLast = NODE_MAP.b1_last_stand.vals;
  const vSustain = NODE_MAP.b1_trophy_sustain.vals, vSpoils = NODE_MAP.b1_boss_spoils.vals;
  const vFate = NODE_MAP.b3_fate_surge.vals, vDouble = NODE_MAP.b3_double_pick.vals;
  const vReroll = NODE_MAP.b3_reroll_alchemy.vals, vSyn = NODE_MAP.b3_synergy_focus.vals;
  const vMag = NODE_MAP.b3_magnet.vals, vJackpot = NODE_MAP.b3_shard_jackpot.vals;
  const vHarvest = NODE_MAP.b2_variant_harvest.vals;
  return {
    enabled: true,
    originStar: isUnlockActive('core_sword_heart', norm),
    flatHp: rHp * 8,
    flatDamage: rAtk * 0.7,
    moveSpeed: rSpd * 0.025,
    length: rLen * 0.04,
    spin: rSpin * 0.03,
    cooldownCut: rCd * 0.025,
    swordCrit: rCrit * 0.03,
    critDamage: rCritD * 0.10,
    luck: rFate * vFate.luckPerRank,
    magnetRadiusPct: rMag * vMag.magnetRadiusPctPerRank,
    jackpotChance: rJackpot * vJackpot.jackpotChancePerRank,
    jackpotMult: vJackpot.jackpotMult,
    xpBonus: rXp * 0.03,
    totalXpBonusCap: rXp > 0 ? 0.6 : 0.5,
    goldenChanceBonus: rXp * 0.0035,
    extraReroll: rExtraReroll > 0 ? 1 : 0,
    rerollUpgradeChance: rRerollAlch * vReroll.upgradeChancePerRank,
    rerollUpgradeMax: vReroll.maxTotalUpgradeChance,
    bonusSlotChance: rBan * 0.03,
    lastStandRank: rLast,
    lastStandHealPct: rLast * 0.10,
    lastStandInvulnMs: rLast > 0 ? nLast.invulnMsByRank[rLast - 1] : 0,
    lastStandCritBuffMs: rLast * 1000,
    lastStandKbRadius: nLast.knockbackRadius,
    lastStandKbForce: nLast.knockbackForce,
    eliteHealPct: rSustain * vSustain.eliteHealPctPerRank,
    bossHealPct: rSustain * vSustain.bossHealPctPerRank,
    doubleBossRewardChance: rSpoils * vSpoils.doubleBossRewardChancePerRank,
    doublePickChance: rDouble * vDouble.doublePickChancePerRank,
    offerSurgeChance: rFate * vFate.offerSurgeChancePerRank,
    synergyFocusChance: rSyn * vSyn.synergyFocusChancePerRank,
    synergyChoiceCount: vSyn.synergyChoiceCount,
    startSkillChoiceAll: rankOf('unlock_start_skill_pick', norm) > 0,
    globalShardBonus: globalShardBonus,
    variantBonusShard: rHarvest > 0 ? vHarvest.variantBonusShard : 0,
    variantEssenceChance: rHarvest * vHarvest.essenceChancePerRank,
    variantEssenceCap: rHarvest > 0 ? (vHarvest.essenceCapBase + rHarvest * vHarvest.essenceCapPerRank) : 0,
    bloodRallyPct: [0, 0.40, 0.50, 0.60][rBloodRally] || 0,
    ringCrusherRank: rRingCrusher,
    arenaClashRank: rArenaClash,
    blitzHuntRank: rBlitzHunt,
    bossEncoreEnabled: isUnlockActive('b1_boss_encore', norm),
    variantCoreRank: rVariantCore,
    variantChainRank: isUnlockActive('b2_variant_chain', norm) ? rVariantChain : 0,
    telegraphGrazeRank: rTelegraphGraze,
    dualSpellRhythmRank: rDualSpellRhythm,
    orbitChargeRank: rOrbitCharge,
    goldenFeverRank: rGoldenFever,
    eventMiracleRank: rEventMiracle,
    chainUpgradeRank: rChainUpgrade,
    allSilverSweepRank: rAllSilverSweep,
    fusionIntuitionRank: rFusionIntuition,
    fieldEventsEnabled: enabledFieldEvents.length > 0,
    enabledFieldEvents: enabledFieldEvents,
    contractsEnabled: contractsEnabled,
    activeContracts: activeContracts,
    contractRewardMult: contractRewardMult,
    unlockedDifficulties: unlockedDifficulties,
    unlockedBossSets: unlockedBossSets,
    unlockedVariants: unlockedVariants,
    lockedAbilities: lockedAbilities,
    lockedSynergies: lockedSynergies,
    lockedTiers: lockedTiers,
    baseSkillCap: rankOf('unlock_slot_skill4', norm) > 0 ? 4 : 3,
    baseSpellCap: rankOf('unlock_slot_spell2', norm) > 0 ? 2 : 1,
    skillUpgradeMax: rankOf('unlock_skill_upgrade_max', norm) > 0 ? 5 : 3,
    unlockedTranscendentTrees: unlockedTranscendentTrees,
    equippedSkin: norm.equippedSkin,
    equippedArmor: norm.equippedArmor,
    cacheKey: [rSpd, rLen, rSpin, rCd, rCrit, rCritD, rFate, isUnlockActive('core_sword_heart', norm) ? 'h' : ''].join(','),
  };
}

function isDifficultyUnlocked(meta, diff) {
  if (!meta || !meta.enabled) return true;
  return (meta.unlockedDifficulties || DEFAULT_UNLOCKED_DIFFICULTIES).indexOf(diff) >= 0;
}

const EXCHANGE_CURRENCIES = ['shards', 'seals', 'essences', 'coins'];
const EXCHANGE_BASE_VALUE = { shards: 1, seals: 20, essences: 60, coins: 120 };

function gcdInt(a, b) {
  let x = Math.abs(a), y = Math.abs(b);
  while (y) {
    const t = x % y;
    x = y;
    y = t;
  }
  return x || 1;
}

function getExchangeRate(from, to) {
  if (EXCHANGE_CURRENCIES.indexOf(from) < 0 || EXCHANGE_CURRENCIES.indexOf(to) < 0 || from === to) return null;
  const rawGive = 2 * EXCHANGE_BASE_VALUE[to];
  const rawReceive = EXCHANGE_BASE_VALUE[from];
  const g = gcdInt(rawGive, rawReceive);
  return { give: rawGive / g, receive: rawReceive / g };
}

function canExchange(walletWithCoins, from, to, count) {
  const n = Math.floor(Number(count));
  if (!Number.isFinite(n) || n < 1) return false;
  const rate = getExchangeRate(from, to);
  if (!rate) return false;
  const have = Math.max(0, Math.floor(Number(walletWithCoins && walletWithCoins[from]) || 0));
  return have >= rate.give * n;
}

module.exports = {
  SHARD_DIFFICULTY_MULT: SHARD_DIFFICULTY_MULT,
  DIFFICULTY_DROPS: DIFFICULTY_DROPS,
  FIRST_KILL_BOSSES: FIRST_KILL_BOSSES,
  FIRST_KILL_BOUNTY_UNIFIED: true,
  DEFAULT_UNLOCKED_DIFFICULTIES: DEFAULT_UNLOCKED_DIFFICULTIES,
  DEFAULT_UNLOCKED_BOSS_SETS: DEFAULT_UNLOCKED_BOSS_SETS,
  DEFAULT_UNLOCKED_SKILLS: DEFAULT_UNLOCKED_SKILLS,
  DEFAULT_UNLOCKED_SPELLS: DEFAULT_UNLOCKED_SPELLS,
  META_BRANCHES: META_BRANCHES,
  META_NODES: META_NODES,
  allNodesMaxed: allNodesMaxed,
  heartProgress: heartProgress,
  branchProgress: branchProgress,
  branchHasAffordable: branchHasAffordable,
  META_CONTRACTS: META_CONTRACTS,
  META_SKINS: META_SKINS,
  META_ARMORS: META_ARMORS,
  ARMOR_MAP: ARMOR_MAP,
  NODE_MAP: NODE_MAP,
  CONTRACT_MAP: CONTRACT_MAP,
  SKIN_MAP: SKIN_MAP,
  emptyWallet: emptyWallet,
  emptyMetaState: emptyMetaState,
  normalizeCost: normalizeCost,
  normalizeMetaState: normalizeMetaState,
  totalSpentByCurrency: totalSpentByCurrency,
  nextCostOf: nextCostOf,
  canAfford: canAfford,
  canUpgradeNode: canUpgradeNode,
  applyUpgrade: applyUpgrade,
  respecState: respecState,
  canBuySkin: canBuySkin,
  applyBuySkin: applyBuySkin,
  canBuyArmor: canBuyArmor,
  applyBuyArmor: applyBuyArmor,
  skinSetActive: skinSetActive,
  hasAffordableUpgrade: hasAffordableUpgrade,
  compileMeta: compileMeta,
  isDifficultyUnlocked: isDifficultyUnlocked,
  EXCHANGE_CURRENCIES: EXCHANGE_CURRENCIES,
  EXCHANGE_BASE_VALUE: EXCHANGE_BASE_VALUE,
  getExchangeRate: getExchangeRate,
  canExchange: canExchange,
};
