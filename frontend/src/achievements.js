// Browser/server shared, dependency-free achievement & reward definitions and evaluators.
// Stays CommonJS for the backend: avoid spread (...) and for...of.
const { activeSynergies } = require('./synergies');
const { AUGMENTS } = require('./gameRules');
const { FIRST_KILL_BOSSES, compileMeta, normalizeMetaState } = require('./metaTree');

const AUGMENT_TIER_MAP = Object.create(null);
if (Array.isArray(AUGMENTS)) {
  for (let i = 0; i < AUGMENTS.length; i++) {
    AUGMENT_TIER_MAP[AUGMENTS[i].id] = AUGMENTS[i].tier;
  }
}

const ACHIEVEMENT_CATEGORIES = [
  { id: 'boss', name: '보스' },
  { id: 'combat', name: '전투' },
  { id: 'build', name: '빌드' },
  { id: 'challenge', name: '도전' },
  { id: 'collection', name: '수집' },
  { id: 'secret', name: '숨김' },
];

const ACHIEVEMENT_TIERS = {
  bronze: { id: 'bronze', name: '동', color: '#c88a55' },
  silver: { id: 'silver', name: '은', color: '#cbd5e1' },
  gold: { id: 'gold', name: '금', color: '#facc15' },
  transcendent: { id: 'transcendent', name: '초월', color: '#d6a2ff' },
};

const ACHIEVEMENT_TITLES = [
  {
    "id": "title_boss_slayer",
    "name": "군주 사냥꾼",
    "color": "#f59e0b",
    "sourceAchievementId": "boss_all_eight",
    "description": "여덟 보스를 모두 쓰러뜨린 사냥꾼에게 주어지는 칭호입니다."
  },
  {
    "id": "title_untouchable",
    "name": "무결점 검객",
    "color": "#38bdf8",
    "sourceAchievementId": "boss_no_hit",
    "description": "단 한 번의 피격도 허용하지 않고 보스를 제압한 검객의 칭호입니다."
  },
  {
    "id": "title_blade_dancer",
    "name": "회전검의 달인",
    "color": "#82d9ba",
    "sourceAchievementId": "combat_boss4_run",
    "description": "한 판에 네 명의 보스를 연달아 격파한 숙련자의 칭호입니다."
  },
  {
    "id": "title_endless_blade",
    "name": "끝없는 검무",
    "color": "#c084fc",
    "sourceAchievementId": "combat_boss8_run",
    "description": "한 판에 여덟 보스 세트를 모두 순환 돌파한 초월자의 칭호입니다."
  },
  {
    "id": "title_iron_deflector",
    "name": "탄환 절단자",
    "color": "#94a3b8",
    "sourceAchievementId": "combat_deflect_30",
    "description": "회전 검으로 적의 탄막을 수없이 튕겨 낸 방어 달인의 칭호입니다."
  },
  {
    "id": "title_synergy_architect",
    "name": "시너지 설계자",
    "color": "#60a5fa",
    "sourceAchievementId": "build_synergy_max",
    "description": "시너지를 최종 단계까지 완성한 빌드 설계자의 칭호입니다."
  },
  {
    "id": "title_chaos_weaver",
    "name": "운명의 변칙자",
    "color": "#f472b6",
    "sourceAchievementId": "build_fortune_chaos",
    "description": "도박·장난감·변칙·만화경의 극치를 다룬 이단자의 칭호입니다."
  },
  {
    "id": "title_grand_theorist",
    "name": "만상 박사",
    "color": "#d6a2ff",
    "sourceAchievementId": "build_synergy_encyclopedia",
    "description": "수많은 시너지의 정점을 두루 섭렵한 대현자의 칭호입니다."
  },
  {
    "id": "title_storm_breaker",
    "name": "폭풍 돌파자",
    "color": "#fb923c",
    "sourceAchievementId": "chal_superhard_boss4",
    "description": "변칙 개체가 들끓는 슈퍼하드 난이도를 뚫어 낸 도전자 칭호입니다."
  },
  {
    "id": "title_hellwalker",
    "name": "지옥 행군자",
    "color": "#ef4444",
    "sourceAchievementId": "chal_hell_boss4",
    "description": "모든 적이 변칙인 지옥 난이도에서 네 보스를 격파한 칭호입니다."
  },
  {
    "id": "title_oathbound",
    "name": "6계약의 패자",
    "color": "#fde047",
    "sourceAchievementId": "chal_contract_all5",
    "description": "고난도 계약 6개를 모두 짊어지고 승리한 패자의 칭호입니다."
  },
  {
    "id": "title_blade_reaper",
    "name": "만인참",
    "color": "#fb7185",
    "sourceAchievementId": "col_kills_10000",
    "description": "누적 일만 마리의 적을 베어 넘긴 전장의 수확자 칭호입니다."
  },
  {
    "id": "title_anomaly_hunter",
    "name": "변칙 사냥꾼",
    "color": "#a855f7",
    "sourceAchievementId": "col_variants_all11",
    "description": "열한 종류의 변칙 개체를 모두 추적해 처치한 사냥꾼 칭호입니다."
  },
  {
    "id": "title_pure_blade",
    "name": "무주문 검객",
    "color": "#e2e8f0",
    "sourceAchievementId": "sec_no_spell_boss2",
    "description": "주문에 기대지 않고 오직 검술만으로 승부하는 구도자의 칭호입니다."
  }
];

const ACHIEVEMENT_BADGES = [
  {
    "id": "badge_bronze_initiate",
    "name": "수련 검사 배지",
    "unlockRule": {
      "type": "total_unlocked",
      "target": 10
    },
    "cssToken": {
      "borderColor": "#cd7f32",
      "glowColor": "rgba(205, 127, 50, 0.35)",
      "frameStyle": "pixel-single",
      "glyph": "sword"
    },
    "description": "업적을 10개 이상 달성하면 해금되는 동빛 픽셀 테두리입니다."
  },
  {
    "id": "badge_silver_duelist",
    "name": "은빛 결투가 테두리",
    "unlockRule": {
      "type": "total_unlocked",
      "target": 25
    },
    "cssToken": {
      "borderColor": "#cbd5e1",
      "glowColor": "rgba(203, 213, 225, 0.45)",
      "frameStyle": "pixel-double",
      "glyph": "twin-swords"
    },
    "description": "업적을 25개 이상 달성하면 해금되는 은빛 이중 픽셀 테두리입니다."
  },
  {
    "id": "badge_gold_master",
    "name": "황금 검성 테두리",
    "unlockRule": {
      "type": "total_unlocked",
      "target": 40
    },
    "cssToken": {
      "borderColor": "#facc15",
      "glowColor": "rgba(250, 204, 21, 0.50)",
      "frameStyle": "pixel-ornate",
      "glyph": "crown-sword"
    },
    "description": "업적을 40개 이상 달성하면 해금되는 황금 장식 픽셀 테두리입니다."
  },
  {
    "id": "badge_transcendent_crown",
    "name": "초월의 왕관 테두리",
    "unlockRule": {
      "type": "total_unlocked",
      "target": 56
    },
    "cssToken": {
      "borderColor": "#d6a2ff",
      "glowColor": "rgba(214, 162, 255, 0.65)",
      "frameStyle": "pixel-prismatic",
      "glyph": "transcendent-star"
    },
    "description": "모든 업적 56개를 완수하면 해금되는 초월 등급 픽셀 테두리입니다."
  },
  {
    "id": "badge_boss_crest",
    "name": "여덟 군주의 문장",
    "unlockRule": {
      "type": "category_complete",
      "category": "boss"
    },
    "cssToken": {
      "borderColor": "#ef4444",
      "glowColor": "rgba(239, 68, 68, 0.45)",
      "frameStyle": "pixel-crest",
      "glyph": "skull-crown"
    },
    "description": "보스 정복·파훼 업적 12개를 모두 달성하면 해금되는 문장 배지입니다."
  },
  {
    "id": "badge_contract_seal",
    "name": "파계자의 인장",
    "unlockRule": {
      "type": "category_complete",
      "category": "challenge"
    },
    "cssToken": {
      "borderColor": "#fb923c",
      "glowColor": "rgba(251, 146, 60, 0.50)",
      "frameStyle": "pixel-seal",
      "glyph": "flame-chain"
    },
    "description": "난이도·계약 업적 9개를 모두 달성하면 해금되는 인장 배지입니다."
  },
  {
    "id": "badge_shadow_eye",
    "name": "숨겨진 눈",
    "unlockRule": {
      "type": "category_complete",
      "category": "secret"
    },
    "cssToken": {
      "borderColor": "#a855f7",
      "glowColor": "rgba(168, 85, 247, 0.50)",
      "frameStyle": "pixel-glitch",
      "glyph": "eye-mark"
    },
    "description": "숨김·이색 업적 7개를 모두 발견해 달성하면 해금되는 배지입니다."
  }
];

const ACHIEVEMENTS = [
  {
    "id": "boss_kill_swordsaint",
    "category": "boss",
    "tier": "bronze",
    "hidden": false,
    "scope": "lifetime",
    "name": "종루의 첫 승리",
    "description": "{text=종루의 검성}을 처음으로 처치합니다.",
    "condition": {
      "metric": "meta.defeatedBosses",
      "op": "includes",
      "target": "swordsaint",
      "filters": {
        "mode": "pve"
      }
    },
    "reward": {
      "shards": 25,
      "seals": 1,
      "essences": 0,
      "coins": 0,
      "titleId": null,
      "skinId": null
    },
    "hook": "frontend/src/metaStore.js:recordBossDefeat -> backend/src/routes/account.js:POST /meta/boss-kill",
    "trackingType": "existing"
  },
  {
    "id": "boss_kill_forge",
    "category": "boss",
    "tier": "bronze",
    "hidden": false,
    "scope": "lifetime",
    "name": "식어버린 용광로",
    "description": "{text=용광로 대포}를 처음으로 처치합니다.",
    "condition": {
      "metric": "meta.defeatedBosses",
      "op": "includes",
      "target": "forge",
      "filters": {
        "mode": "pve"
      }
    },
    "reward": {
      "shards": 25,
      "seals": 1,
      "essences": 0,
      "coins": 0,
      "titleId": null,
      "skinId": null
    },
    "hook": "frontend/src/metaStore.js:recordBossDefeat -> backend/src/routes/account.js:POST /meta/boss-kill",
    "trackingType": "existing"
  },
  {
    "id": "boss_kill_rootcrown",
    "category": "boss",
    "tier": "bronze",
    "hidden": false,
    "scope": "lifetime",
    "name": "꺾인 뿌리 왕관",
    "description": "{text=뿌리 왕관}을 처음으로 처치합니다.",
    "condition": {
      "metric": "meta.defeatedBosses",
      "op": "includes",
      "target": "rootcrown",
      "filters": {
        "mode": "pve"
      }
    },
    "reward": {
      "shards": 25,
      "seals": 1,
      "essences": 0,
      "coins": 0,
      "titleId": null,
      "skinId": null
    },
    "hook": "frontend/src/metaStore.js:recordBossDefeat -> backend/src/routes/account.js:POST /meta/boss-kill",
    "trackingType": "existing"
  },
  {
    "id": "boss_kill_gatekeeper",
    "category": "boss",
    "tier": "silver",
    "hidden": false,
    "scope": "lifetime",
    "name": "성채의 문을 열다",
    "description": "{text=쌍둥이 수문장}을 처음으로 처치합니다.",
    "condition": {
      "metric": "meta.defeatedBosses",
      "op": "includes",
      "target": "gatekeeper",
      "filters": {
        "mode": "pve"
      }
    },
    "reward": {
      "shards": 40,
      "seals": 2,
      "essences": 1,
      "coins": 0,
      "titleId": null,
      "skinId": null
    },
    "hook": "frontend/src/metaStore.js:recordBossDefeat -> backend/src/routes/account.js:POST /meta/boss-kill",
    "trackingType": "existing"
  },
  {
    "id": "boss_kill_maestro",
    "category": "boss",
    "tier": "silver",
    "hidden": false,
    "scope": "lifetime",
    "name": "끊어진 지휘봉",
    "description": "{text=잔향 악단장}을 처음으로 처치합니다.",
    "condition": {
      "metric": "meta.defeatedBosses",
      "op": "includes",
      "target": "maestro",
      "filters": {
        "mode": "pve"
      }
    },
    "reward": {
      "shards": 40,
      "seals": 2,
      "essences": 1,
      "coins": 0,
      "titleId": null,
      "skinId": null
    },
    "hook": "frontend/src/metaStore.js:recordBossDefeat -> backend/src/routes/account.js:POST /meta/boss-kill",
    "trackingType": "existing"
  },
  {
    "id": "boss_speedkill_30s",
    "category": "boss",
    "tier": "silver",
    "hidden": false,
    "scope": "run",
    "name": "일섬 속전속결",
    "description": "보스 조우 시작 후 {text=30초 이내}에 보스를 처치합니다.",
    "condition": {
      "metric": "run.ach.bossEncounters.minDurationSec",
      "op": "lte",
      "target": 30,
      "filters": {
        "mode": "pve",
        "bossesMin": 1
      }
    },
    "reward": {
      "shards": 35,
      "seals": 0,
      "essences": 0,
      "coins": 0,
      "titleId": null,
      "skinId": null
    },
    "hook": "backend/src/game/playLog.js:PlayLogger.bossStart & PlayLogger.boss -> backend/src/game/enemies.js",
    "trackingType": "new_counter"
  },
  {
    "id": "boss_gimmick_break_3",
    "category": "boss",
    "tier": "silver",
    "hidden": false,
    "scope": "run",
    "name": "약점 간파",
    "description": "한 판에서 보스 고유 기믹을 {text=3회 이상} 파훼합니다.",
    "condition": {
      "metric": "run.ach.bossGimmickBreaks",
      "op": "gte",
      "target": 3,
      "filters": {
        "mode": "pve"
      }
    },
    "reward": {
      "shards": 35,
      "seals": 0,
      "essences": 0,
      "coins": 0,
      "titleId": null,
      "skinId": null
    },
    "hook": "backend/src/game/enemies.js (boss gimmick resolution) -> backend/src/game/playLog.js:PlayLogger.noteGimmickBreak",
    "trackingType": "new_counter"
  },
  {
    "id": "boss_kill_stormray",
    "category": "boss",
    "tier": "gold",
    "hidden": false,
    "scope": "lifetime",
    "name": "폭풍을 가르다",
    "description": "{text=폭풍 가오리}를 처음으로 처치합니다.",
    "condition": {
      "metric": "meta.defeatedBosses",
      "op": "includes",
      "target": "stormray",
      "filters": {
        "mode": "pve"
      }
    },
    "reward": {
      "shards": 65,
      "seals": 3,
      "essences": 2,
      "coins": 0,
      "titleId": null,
      "skinId": null
    },
    "hook": "frontend/src/metaStore.js:recordBossDefeat -> backend/src/routes/account.js:POST /meta/boss-kill",
    "trackingType": "existing"
  },
  {
    "id": "boss_kill_crab",
    "category": "boss",
    "tier": "gold",
    "hidden": false,
    "scope": "lifetime",
    "name": "무너진 이동성채",
    "description": "{text=이동성채 소라게}를 처음으로 처치합니다.",
    "condition": {
      "metric": "meta.defeatedBosses",
      "op": "includes",
      "target": "crab",
      "filters": {
        "mode": "pve"
      }
    },
    "reward": {
      "shards": 65,
      "seals": 3,
      "essences": 2,
      "coins": 0,
      "titleId": null,
      "skinId": null
    },
    "hook": "frontend/src/metaStore.js:recordBossDefeat -> backend/src/routes/account.js:POST /meta/boss-kill",
    "trackingType": "existing"
  },
  {
    "id": "boss_kill_centipede",
    "category": "boss",
    "tier": "gold",
    "hidden": false,
    "scope": "lifetime",
    "name": "탈선한 철갑왕",
    "description": "{text=철갑 지네왕}을 처음으로 처치합니다.",
    "condition": {
      "metric": "meta.defeatedBosses",
      "op": "includes",
      "target": "centipede",
      "filters": {
        "mode": "pve"
      }
    },
    "reward": {
      "shards": 65,
      "seals": 3,
      "essences": 2,
      "coins": 0,
      "titleId": null,
      "skinId": null
    },
    "hook": "frontend/src/metaStore.js:recordBossDefeat -> backend/src/routes/account.js:POST /meta/boss-kill",
    "trackingType": "existing"
  },
  {
    "id": "boss_all_eight",
    "category": "boss",
    "tier": "gold",
    "hidden": false,
    "scope": "lifetime",
    "name": "여덟 군주의 종언",
    "description": "보스 {text=8종}을 모두 1회 이상 처치합니다.",
    "condition": {
      "metric": "meta.defeatedBosses",
      "op": "contains_all",
      "target": [
        "swordsaint",
        "forge",
        "rootcrown",
        "gatekeeper",
        "maestro",
        "stormray",
        "crab",
        "centipede"
      ],
      "filters": {
        "mode": "pve"
      }
    },
    "reward": {
      "shards": 120,
      "seals": 4,
      "essences": 3,
      "coins": 5,
      "titleId": "title_boss_slayer",
      "skinId": "skin_crimson_sovereign"
    },
    "hook": "frontend/src/metaStore.js:recordBossDefeat -> frontend/src/achievements.js:evaluateLifetimeAchievements",
    "trackingType": "existing"
  },
  {
    "id": "boss_no_hit",
    "category": "boss",
    "tier": "gold",
    "hidden": false,
    "scope": "run",
    "name": "완벽한 회피",
    "description": "보스 조우 동안 {text=피해를 받지 않고} 보스를 처치합니다.",
    "condition": {
      "metric": "run.ach.bossEncounters.noHitCount",
      "op": "gte",
      "target": 1,
      "filters": {
        "mode": "pve"
      }
    },
    "reward": {
      "shards": 75,
      "seals": 1,
      "essences": 1,
      "coins": 0,
      "titleId": "title_untouchable",
      "skinId": null
    },
    "hook": "backend/src/game/playLog.js:PlayLogger.bossStart & PlayLogger.damage & PlayLogger.boss",
    "trackingType": "new_counter"
  },
  {
    "id": "combat_first_boss_run",
    "category": "combat",
    "tier": "bronze",
    "hidden": false,
    "scope": "run",
    "name": "첫 관문 돌파",
    "description": "한 판에서 첫 번째 보스를 처치합니다.",
    "condition": {
      "metric": "run.bosses",
      "op": "gte",
      "target": 1,
      "filters": {
        "mode": "pve"
      }
    },
    "reward": {
      "shards": 20,
      "seals": 0,
      "essences": 0,
      "coins": 5,
      "titleId": null,
      "skinId": null
    },
    "hook": "backend/src/game/playLog.js:PlayLogger.boss & PlayLogger.summary",
    "trackingType": "existing"
  },
  {
    "id": "combat_survive_5m",
    "category": "combat",
    "tier": "bronze",
    "hidden": false,
    "scope": "run",
    "name": "5분의 검무",
    "description": "한 판에서 전투 시간 {text=5분 이상} 생존합니다.",
    "condition": {
      "metric": "run.durationSec",
      "op": "gte",
      "target": 300,
      "filters": {
        "mode": "pve"
      }
    },
    "reward": {
      "shards": 20,
      "seals": 0,
      "essences": 0,
      "coins": 0,
      "titleId": null,
      "skinId": null
    },
    "hook": "backend/src/game/playLog.js:PlayLogger.summary",
    "trackingType": "existing"
  },
  {
    "id": "combat_kills_300",
    "category": "combat",
    "tier": "silver",
    "hidden": false,
    "scope": "run",
    "name": "전장의 폭풍",
    "description": "한 판에서 적을 {text=300마리 이상} 처치합니다.",
    "condition": {
      "metric": "run.kills",
      "op": "gte",
      "target": 300,
      "filters": {
        "mode": "pve"
      }
    },
    "reward": {
      "shards": 25,
      "seals": 0,
      "essences": 0,
      "coins": 0,
      "titleId": null,
      "skinId": null
    },
    "hook": "backend/src/game/playLog.js:PlayLogger.attack & PlayLogger.summary",
    "trackingType": "existing"
  },
  {
    "id": "combat_boss2_run",
    "category": "combat",
    "tier": "silver",
    "hidden": false,
    "scope": "run",
    "name": "연속 격파",
    "description": "한 판에서 보스를 {text=2회 이상} 처치합니다.",
    "condition": {
      "metric": "run.bosses",
      "op": "gte",
      "target": 2,
      "filters": {
        "mode": "pve"
      }
    },
    "reward": {
      "shards": 30,
      "seals": 1,
      "essences": 0,
      "coins": 5,
      "titleId": null,
      "skinId": null
    },
    "hook": "backend/src/game/playLog.js:PlayLogger.boss & PlayLogger.summary",
    "trackingType": "existing"
  },
  {
    "id": "combat_peak_dps_500",
    "category": "combat",
    "tier": "silver",
    "hidden": false,
    "scope": "run",
    "name": "폭발하는 검기",
    "description": "한 판에서 순간 초당 피해 {text=500 이상}을 기록합니다.",
    "condition": {
      "metric": "run.peakDps",
      "op": "gte",
      "target": 500,
      "filters": {
        "mode": "pve"
      }
    },
    "reward": {
      "shards": 25,
      "seals": 0,
      "essences": 0,
      "coins": 0,
      "titleId": null,
      "skinId": null
    },
    "hook": "backend/src/game/playLog.js:PlayLogger.sample & PlayLogger.summary",
    "trackingType": "existing"
  },
  {
    "id": "combat_shield_500",
    "category": "combat",
    "tier": "silver",
    "hidden": false,
    "scope": "run",
    "name": "철벽의 검막",
    "description": "한 판에서 보호막으로 피해 {text=500 이상}을 흡수합니다.",
    "condition": {
      "metric": "run.shieldAbsorbed",
      "op": "gte",
      "target": 500,
      "filters": {
        "mode": "pve"
      }
    },
    "reward": {
      "shards": 25,
      "seals": 0,
      "essences": 0,
      "coins": 0,
      "titleId": null,
      "skinId": null
    },
    "hook": "backend/src/game/playLog.js:PlayLogger.damage & PlayLogger.summary",
    "trackingType": "existing"
  },
  {
    "id": "combat_deflect_30",
    "category": "combat",
    "tier": "silver",
    "hidden": false,
    "scope": "run",
    "name": "탄막 절단",
    "description": "한 판에서 회전 검으로 적 투사체를 {text=30발 이상} 쳐냅니다.",
    "condition": {
      "metric": "run.ach.projectilesDeflected",
      "op": "gte",
      "target": 30,
      "filters": {
        "mode": "pve"
      }
    },
    "reward": {
      "shards": 35,
      "seals": 0,
      "essences": 1,
      "coins": 0,
      "titleId": "title_iron_deflector",
      "skinId": null
    },
    "hook": "backend/src/game/enemies.js (projectile sword deflect) -> backend/src/game/playLog.js:PlayLogger.noteDeflect",
    "trackingType": "new_counter"
  },
  {
    "id": "combat_boss4_run",
    "category": "combat",
    "tier": "gold",
    "hidden": false,
    "scope": "run",
    "name": "네 보스의 정복자",
    "description": "한 판에서 보스를 {text=4회 이상} 처치합니다.",
    "condition": {
      "metric": "run.bosses",
      "op": "gte",
      "target": 4,
      "filters": {
        "mode": "pve"
      }
    },
    "reward": {
      "shards": 40,
      "seals": 1,
      "essences": 1,
      "coins": 5,
      "titleId": "title_blade_dancer",
      "skinId": null
    },
    "hook": "backend/src/game/playLog.js:PlayLogger.boss & PlayLogger.summary",
    "trackingType": "existing"
  },
  {
    "id": "combat_boss4_no_revive",
    "category": "combat",
    "tier": "gold",
    "hidden": false,
    "scope": "run",
    "requiresRunEnd": true,
    "name": "부활 없는 완주",
    "description": "코인 부활을 사용하지 않고 한 판에서 보스를 {text=4회 이상} 처치합니다.",
    "condition": {
      "metric": "run.bosses",
      "op": "gte",
      "target": 4,
      "filters": {
        "mode": "pve",
        "revivesUsedEq": 0
      }
    },
    "reward": {
      "shards": 65,
      "seals": 1,
      "essences": 1,
      "coins": 5,
      "titleId": null,
      "skinId": null
    },
    "hook": "backend/src/game/playLog.js:PlayLogger.summary (runFlags.revivesUsed)",
    "trackingType": "new_counter"
  },
  {
    "id": "combat_boss8_run",
    "category": "combat",
    "tier": "transcendent",
    "hidden": false,
    "scope": "run",
    "name": "끝없는 검무",
    "description": "한 판에서 보스를 {text=8회 이상} 처치합니다.",
    "condition": {
      "metric": "run.bosses",
      "op": "gte",
      "target": 8,
      "filters": {
        "mode": "pve"
      }
    },
    "reward": {
      "shards": 120,
      "seals": 2,
      "essences": 3,
      "coins": 5,
      "titleId": "title_endless_blade",
      "skinId": "skin_astral_eclipse"
    },
    "hook": "backend/src/game/playLog.js:PlayLogger.boss & PlayLogger.summary",
    "trackingType": "existing"
  },
  {
    "id": "build_synergy_tier2",
    "category": "build",
    "tier": "bronze",
    "hidden": false,
    "scope": "run",
    "name": "빌드의 첫걸음",
    "description": "한 판에서 시너지 {text=2단계(4개)} 이상을 활성화합니다.",
    "condition": {
      "metric": "run.synergies.maxTierIndex",
      "op": "gte",
      "target": 2,
      "filters": {
        "mode": "pve"
      }
    },
    "reward": {
      "shards": 15,
      "seals": 0,
      "essences": 0,
      "coins": 0,
      "titleId": null,
      "skinId": null
    },
    "hook": "frontend/src/synergies.js:activeSynergies <- backend/src/game/playLog.js:PlayLogger.summary",
    "trackingType": "existing"
  },
  {
    "id": "build_level_15",
    "category": "build",
    "tier": "bronze",
    "hidden": false,
    "scope": "run",
    "name": "성장의 궤도",
    "description": "한 판에서 {text=레벨 15 이상}에 도달합니다.",
    "condition": {
      "metric": "run.finalLv",
      "op": "gte",
      "target": 15,
      "filters": {
        "mode": "pve"
      }
    },
    "reward": {
      "shards": 20,
      "seals": 0,
      "essences": 0,
      "coins": 0,
      "titleId": null,
      "skinId": null
    },
    "hook": "backend/src/game/playLog.js:PlayLogger.tick & PlayLogger.summary",
    "trackingType": "existing"
  },
  {
    "id": "build_synergy_tier3",
    "category": "build",
    "tier": "silver",
    "hidden": false,
    "scope": "run",
    "name": "시너지 공명",
    "description": "한 판에서 시너지 {text=3단계(6·7개)} 이상을 활성화합니다.",
    "condition": {
      "metric": "run.synergies.maxTierIndex",
      "op": "gte",
      "target": 3,
      "filters": {
        "mode": "pve"
      }
    },
    "reward": {
      "shards": 25,
      "seals": 0,
      "essences": 0,
      "coins": 0,
      "titleId": null,
      "skinId": null
    },
    "hook": "frontend/src/synergies.js:activeSynergies <- backend/src/game/playLog.js:PlayLogger.summary",
    "trackingType": "existing"
  },
  {
    "id": "build_multi_synergy_3",
    "category": "build",
    "tier": "silver",
    "hidden": false,
    "scope": "run",
    "name": "다중 조합가",
    "description": "한 판에서 서로 다른 시너지 {text=3종 이상}을 2단계 이상 활성화합니다.",
    "condition": {
      "metric": "run.synergies.countAtLeastTier2",
      "op": "gte",
      "target": 3,
      "filters": {
        "mode": "pve"
      }
    },
    "reward": {
      "shards": 30,
      "seals": 0,
      "essences": 0,
      "coins": 0,
      "titleId": null,
      "skinId": null
    },
    "hook": "frontend/src/synergies.js:activeSynergies <- backend/src/game/playLog.js:PlayLogger.summary",
    "trackingType": "existing"
  },
  {
    "id": "build_level_25",
    "category": "build",
    "tier": "silver",
    "hidden": false,
    "scope": "run",
    "name": "만개한 검술",
    "description": "한 판에서 {text=레벨 25 이상}에 도달합니다.",
    "condition": {
      "metric": "run.finalLv",
      "op": "gte",
      "target": 25,
      "filters": {
        "mode": "pve"
      }
    },
    "reward": {
      "shards": 30,
      "seals": 1,
      "essences": 0,
      "coins": 0,
      "titleId": null,
      "skinId": null
    },
    "hook": "backend/src/game/playLog.js:PlayLogger.tick & PlayLogger.summary",
    "trackingType": "existing"
  },
  {
    "id": "build_transcendent_aug",
    "category": "build",
    "tier": "silver",
    "hidden": false,
    "scope": "run",
    "name": "초월의 선택",
    "description": "한 판에서 {text=초월 등급 증강}을 1개 이상 획득합니다.",
    "condition": {
      "metric": "run.augments.transcendentCount",
      "op": "gte",
      "target": 1,
      "filters": {
        "mode": "pve"
      }
    },
    "reward": {
      "shards": 30,
      "seals": 0,
      "essences": 1,
      "coins": 0,
      "titleId": null,
      "skinId": null
    },
    "hook": "backend/src/game/playLog.js:PlayLogger.summary -> frontend/src/gameRules.js (augment tier lookup)",
    "trackingType": "existing"
  },
  {
    "id": "build_synergy_max",
    "category": "build",
    "tier": "gold",
    "hidden": false,
    "scope": "run",
    "name": "궁극의 시너지",
    "description": "한 판에서 시너지 {text=최종 단계(9·10개)}를 완성합니다.",
    "condition": {
      "metric": "run.synergies.maxTierCount",
      "op": "gte",
      "target": 1,
      "filters": {
        "mode": "pve"
      }
    },
    "reward": {
      "shards": 35,
      "seals": 1,
      "essences": 0,
      "coins": 0,
      "titleId": "title_synergy_architect",
      "skinId": null
    },
    "hook": "frontend/src/synergies.js:activeSynergies <- backend/src/game/playLog.js:PlayLogger.summary",
    "trackingType": "existing"
  },
  {
    "id": "build_dual_max_synergy",
    "category": "build",
    "tier": "gold",
    "hidden": false,
    "scope": "run",
    "name": "쌍극의 완성",
    "description": "한 판에서 서로 다른 시너지 {text=2종}을 최종 단계까지 완성합니다.",
    "condition": {
      "metric": "run.synergies.maxTierCount",
      "op": "gte",
      "target": 2,
      "filters": {
        "mode": "pve"
      }
    },
    "reward": {
      "shards": 40,
      "seals": 0,
      "essences": 1,
      "coins": 0,
      "titleId": null,
      "skinId": null
    },
    "hook": "frontend/src/synergies.js:activeSynergies <- backend/src/game/playLog.js:PlayLogger.summary",
    "trackingType": "existing"
  },
  {
    "id": "build_fortune_chaos",
    "category": "build",
    "tier": "gold",
    "hidden": false,
    "scope": "run",
    "name": "운명의 변칙자",
    "description": "한 판에서 {text=도박사, 장난감, 변칙, 만화경} 중 하나의 시너지를 최종 단계까지 완성합니다.",
    "condition": {
      "metric": "run.synergies.maxTierIds",
      "op": "intersects",
      "target": [
        "gambler",
        "toy",
        "anomaly",
        "cartoon"
      ],
      "filters": {
        "mode": "pve"
      }
    },
    "reward": {
      "shards": 35,
      "seals": 0,
      "essences": 0,
      "coins": 0,
      "titleId": "title_chaos_weaver",
      "skinId": "skin_prism_kaleidoscope"
    },
    "hook": "frontend/src/synergies.js:activeSynergies <- backend/src/game/playLog.js:PlayLogger.summary",
    "trackingType": "existing"
  },
  {
    "id": "build_synergy_encyclopedia",
    "category": "build",
    "tier": "transcendent",
    "hidden": false,
    "scope": "lifetime",
    "name": "만상 박사",
    "description": "서로 다른 시너지 {text=10종 이상}을 각각 최종 단계까지 완성합니다.",
    "condition": {
      "metric": "lifetime.synergiesMaxed.length",
      "op": "gte",
      "target": 10,
      "filters": {
        "mode": "pve"
      }
    },
    "reward": {
      "shards": 120,
      "seals": 2,
      "essences": 2,
      "coins": 5,
      "titleId": "title_grand_theorist",
      "skinId": null
    },
    "hook": "frontend/src/achievements.js:applyRunCountersToLifetime (synergiesMaxed)",
    "trackingType": "new_counter"
  },
  {
    "id": "chal_hard_boss1",
    "category": "challenge",
    "tier": "bronze",
    "hidden": false,
    "scope": "run",
    "name": "하드의 첫 문턱",
    "description": "{text=하드 난이도} 이상에서 보스를 1회 이상 처치합니다.",
    "condition": {
      "metric": "run.bosses",
      "op": "gte",
      "target": 1,
      "filters": {
        "mode": "pve",
        "difficultyIn": [
          "hard",
          "super-hard",
          "hell"
        ]
      }
    },
    "reward": {
      "shards": 25,
      "seals": 0,
      "essences": 0,
      "coins": 0,
      "titleId": null,
      "skinId": null
    },
    "hook": "backend/src/game/playLog.js:PlayLogger.summary",
    "trackingType": "existing"
  },
  {
    "id": "chal_hard_boss4",
    "category": "challenge",
    "tier": "silver",
    "hidden": false,
    "scope": "run",
    "name": "하드 정복자",
    "description": "{text=하드 난이도} 이상에서 한 판에 보스를 {text=4회 이상} 처치합니다.",
    "condition": {
      "metric": "run.bosses",
      "op": "gte",
      "target": 4,
      "filters": {
        "mode": "pve",
        "difficultyIn": [
          "hard",
          "super-hard",
          "hell"
        ]
      }
    },
    "reward": {
      "shards": 35,
      "seals": 1,
      "essences": 0,
      "coins": 5,
      "titleId": null,
      "skinId": null
    },
    "hook": "backend/src/game/playLog.js:PlayLogger.summary",
    "trackingType": "existing"
  },
  {
    "id": "chal_superhard_boss1",
    "category": "challenge",
    "tier": "silver",
    "hidden": false,
    "scope": "run",
    "name": "변칙의 전선",
    "description": "{text=슈퍼하드 난이도} 이상에서 보스를 1회 이상 처치합니다.",
    "condition": {
      "metric": "run.bosses",
      "op": "gte",
      "target": 1,
      "filters": {
        "mode": "pve",
        "difficultyIn": [
          "super-hard",
          "hell"
        ]
      }
    },
    "reward": {
      "shards": 35,
      "seals": 0,
      "essences": 0,
      "coins": 0,
      "titleId": null,
      "skinId": null
    },
    "hook": "backend/src/game/playLog.js:PlayLogger.summary",
    "trackingType": "existing"
  },
  {
    "id": "chal_superhard_boss4",
    "category": "challenge",
    "tier": "gold",
    "hidden": false,
    "scope": "run",
    "name": "폭풍 돌파자",
    "description": "{text=슈퍼하드 난이도} 이상에서 한 판에 보스를 {text=4회 이상} 처치합니다.",
    "condition": {
      "metric": "run.bosses",
      "op": "gte",
      "target": 4,
      "filters": {
        "mode": "pve",
        "difficultyIn": [
          "super-hard",
          "hell"
        ]
      }
    },
    "reward": {
      "shards": 45,
      "seals": 1,
      "essences": 1,
      "coins": 0,
      "titleId": "title_storm_breaker",
      "skinId": null
    },
    "hook": "backend/src/game/playLog.js:PlayLogger.summary",
    "trackingType": "existing"
  },
  {
    "id": "chal_hell_boss1",
    "category": "challenge",
    "tier": "gold",
    "hidden": false,
    "scope": "run",
    "name": "지옥의 서막",
    "description": "{text=지옥 난이도}에서 보스를 1회 이상 처치합니다.",
    "condition": {
      "metric": "run.bosses",
      "op": "gte",
      "target": 1,
      "filters": {
        "mode": "pve",
        "difficultyIn": [
          "hell"
        ]
      }
    },
    "reward": {
      "shards": 45,
      "seals": 1,
      "essences": 1,
      "coins": 0,
      "titleId": null,
      "skinId": null
    },
    "hook": "backend/src/game/playLog.js:PlayLogger.summary",
    "trackingType": "existing"
  },
  {
    "id": "chal_contract_1",
    "category": "challenge",
    "tier": "gold",
    "hidden": false,
    "scope": "run",
    "name": "첫 번째 서약",
    "description": "{text=고난도 계약 1개 이상}을 켠 상태로 보스를 2회 이상 처치합니다.",
    "condition": {
      "metric": "run.bosses",
      "op": "gte",
      "target": 2,
      "filters": {
        "mode": "pve",
        "difficultyIn": ["normal", "hard", "super-hard", "hell"],
        "activeContractsMin": 1
      }
    },
    "reward": {
      "shards": 60,
      "seals": 1,
      "essences": 1,
      "coins": 0,
      "titleId": null,
      "skinId": null
    },
    "hook": "backend/src/game/playLog.js:PlayLogger.start & PlayLogger.summary (runFlags.activeContracts)",
    "trackingType": "new_counter"
  },
  {
    "id": "chal_contract_3",
    "category": "challenge",
    "tier": "gold",
    "hidden": false,
    "scope": "run",
    "name": "삼중 서약",
    "description": "{text=고난도 계약 3개 이상}을 켠 상태로 보스를 2회 이상 처치합니다.",
    "condition": {
      "metric": "run.bosses",
      "op": "gte",
      "target": 2,
      "filters": {
        "mode": "pve",
        "difficultyIn": ["normal", "hard", "super-hard", "hell"],
        "activeContractsMin": 3
      }
    },
    "reward": {
      "shards": 80,
      "seals": 1,
      "essences": 2,
      "coins": 0,
      "titleId": null,
      "skinId": null
    },
    "hook": "backend/src/game/playLog.js:PlayLogger.start & PlayLogger.summary (runFlags.activeContracts)",
    "trackingType": "new_counter"
  },
  {
    "id": "chal_hell_boss4",
    "category": "challenge",
    "tier": "transcendent",
    "hidden": false,
    "scope": "run",
    "name": "지옥 행군자",
    "description": "{text=지옥 난이도}에서 한 판에 보스를 {text=4회 이상} 처치합니다.",
    "condition": {
      "metric": "run.bosses",
      "op": "gte",
      "target": 4,
      "filters": {
        "mode": "pve",
        "difficultyIn": [
          "hell"
        ]
      }
    },
    "reward": {
      "shards": 70,
      "seals": 1,
      "essences": 1,
      "coins": 5,
      "titleId": "title_hellwalker",
      "skinId": "skin_hellfire_obsidian"
    },
    "hook": "backend/src/game/playLog.js:PlayLogger.summary",
    "trackingType": "existing"
  },
  {
    // 기존 달성과 보상 수령 기록이 같은 업적을 가리키도록 ID를 유지한다.
    "id": "chal_contract_all5",
    "category": "challenge",
    "tier": "transcendent",
    "hidden": false,
    "scope": "run",
    "name": "6계약의 패자",
    "description": "한 판에서 {text=고난도 계약 6개}를 모두 켜고 보스를 {text=4회 이상} 처치합니다.",
    "condition": {
      "metric": "run.bosses",
      "op": "gte",
      "target": 4,
      "filters": {
        "mode": "pve",
        "difficultyIn": ["normal", "hard", "super-hard", "hell"],
        "activeContractsAll": [
          "bossOnePlusOne",
          "dualVariant",
          "enemyOverdrive",
          "steelArmor",
          "swarmSurge",
          "toughHorde"
        ]
      }
    },
    "reward": {
      "shards": 120,
      "seals": 1,
      "essences": 2,
      "coins": 10,
      "titleId": "title_oathbound",
      "skinId": "skin_gilded_aegis"
    },
    "hook": "backend/src/game/playLog.js:PlayLogger.start & PlayLogger.summary (runFlags.activeContracts)",
    "trackingType": "new_counter"
  },
  {
    "id": "col_kills_1000",
    "category": "collection",
    "tier": "bronze",
    "hidden": false,
    "scope": "lifetime",
    "name": "천인참",
    "description": "누적 {text=1,000마리}의 적을 처치합니다.",
    "condition": {
      "metric": "lifetime.totalKills",
      "op": "gte",
      "target": 1000,
      "filters": {
        "mode": "pve"
      }
    },
    "reward": {
      "shards": 20,
      "seals": 0,
      "essences": 0,
      "coins": 5,
      "titleId": null,
      "skinId": null
    },
    "hook": "frontend/src/achievements.js:applyRunCountersToLifetime (totalKills)",
    "trackingType": "new_counter"
  },
  {
    "id": "col_bosses_25",
    "category": "collection",
    "tier": "silver",
    "hidden": false,
    "scope": "lifetime",
    "name": "보스 사냥꾼",
    "description": "누적 {text=25회}의 보스를 처치합니다.",
    "condition": {
      "metric": "lifetime.totalBossKills",
      "op": "gte",
      "target": 25,
      "filters": {
        "mode": "pve"
      }
    },
    "reward": {
      "shards": 30,
      "seals": 1,
      "essences": 0,
      "coins": 0,
      "titleId": null,
      "skinId": null
    },
    "hook": "frontend/src/achievements.js:applyRunCountersToLifetime (totalBossKills)",
    "trackingType": "new_counter"
  },
  {
    "id": "col_golden_10",
    "category": "collection",
    "tier": "silver",
    "hidden": false,
    "scope": "lifetime",
    "name": "황금 추적자",
    "description": "{text=황금 변칙 개체}를 누적 {text=10마리} 처치합니다.",
    "condition": {
      "metric": "lifetime.variantKills.golden",
      "op": "gte",
      "target": 10,
      "filters": {
        "mode": "pve"
      }
    },
    "reward": {
      "shards": 25,
      "seals": 0,
      "essences": 0,
      "coins": 0,
      "titleId": null,
      "skinId": null
    },
    "hook": "backend/src/game/enemies.js (variant kill) -> playLog.js:PlayLogger.noteVariantKill -> achievements.js:applyRunCountersToLifetime",
    "trackingType": "new_counter"
  },
  {
    "id": "col_field_events_10",
    "category": "collection",
    "tier": "silver",
    "hidden": false,
    "scope": "lifetime",
    "name": "돌발 해결사",
    "description": "전장 돌발 이벤트를 누적 {text=10회} 완료합니다.",
    "condition": {
      "metric": "lifetime.totalFieldEvents",
      "op": "gte",
      "target": 10,
      "filters": {
        "mode": "pve"
      }
    },
    "reward": {
      "shards": 30,
      "seals": 0,
      "essences": 0,
      "coins": 0,
      "titleId": null,
      "skinId": null
    },
    "hook": "backend/src/game/enemies.js (field event clear) -> playLog.js:PlayLogger.noteFieldEvent -> achievements.js:applyRunCountersToLifetime",
    "trackingType": "new_counter"
  },
  {
    "id": "col_meta_nodes_18",
    "category": "collection",
    "tier": "silver",
    "hidden": false,
    "scope": "lifetime",
    "name": "성장하는 뿌리",
    "description": "성흔 노드를 {text=18종 이상} 해금합니다.",
    "condition": {
      "metric": "meta.unlockedNodeCount",
      "op": "gte",
      "target": 18,
      "filters": {}
    },
    "reward": {
      "shards": 30,
      "seals": 0,
      "essences": 0,
      "coins": 5,
      "titleId": null,
      "skinId": null
    },
    "hook": "frontend/src/metaStore.js:upgradeMetaNode -> backend/src/routes/account.js:POST /meta/upgrade",
    "trackingType": "existing"
  },
  {
    "id": "col_kills_10000",
    "category": "collection",
    "tier": "gold",
    "hidden": false,
    "scope": "lifetime",
    "name": "만인참",
    "description": "누적 {text=10,000마리}의 적을 처치합니다.",
    "condition": {
      "metric": "lifetime.totalKills",
      "op": "gte",
      "target": 10000,
      "filters": {
        "mode": "pve"
      }
    },
    "reward": {
      "shards": 50,
      "seals": 1,
      "essences": 0,
      "coins": 0,
      "titleId": "title_blade_reaper",
      "skinId": null
    },
    "hook": "frontend/src/achievements.js:applyRunCountersToLifetime (totalKills)",
    "trackingType": "new_counter"
  },
  {
    "id": "col_variants_all11",
    "category": "collection",
    "tier": "gold",
    "hidden": false,
    "scope": "lifetime",
    "name": "변칙 도감 완성",
    "description": "변칙 개체 {text=11종}을 모두 1회 이상 처치합니다.",
    "condition": {
      "metric": "lifetime.variantKills.keys",
      "op": "contains_all",
      "target": [
        "golden",
        "big",
        "fire",
        "frost",
        "toxic",
        "swift",
        "frenzy",
        "split",
        "shadow",
        "rift",
        "shield"
      ],
      "filters": {
        "mode": "pve"
      }
    },
    "reward": {
      "shards": 50,
      "seals": 1,
      "essences": 1,
      "coins": 0,
      "titleId": "title_anomaly_hunter",
      "skinId": null
    },
    "hook": "backend/src/game/enemies.js (variant kill) -> playLog.js:PlayLogger.noteVariantKill -> achievements.js:applyRunCountersToLifetime",
    "trackingType": "new_counter"
  },
  {
    "id": "col_meta_nodes_35",
    "category": "collection",
    "tier": "gold",
    "hidden": false,
    "scope": "lifetime",
    "name": "완성된 계보",
    "description": "성흔 노드를 {text=35종 이상} 해금합니다.",
    "condition": {
      "metric": "meta.unlockedNodeCount",
      "op": "gte",
      "target": 35,
      "filters": {}
    },
    "reward": {
      "shards": 90,
      "seals": 1,
      "essences": 2,
      "coins": 5,
      "titleId": null,
      "skinId": null
    },
    "hook": "frontend/src/metaStore.js:upgradeMetaNode -> backend/src/routes/account.js:POST /meta/upgrade",
    "trackingType": "existing"
  },
  {
    "id": "sec_bomber_death",
    "category": "secret",
    "tier": "bronze",
    "hidden": true,
    "scope": "run",
    "requiresRunEnd": true,
    "name": "가까이 가지 마세요",
    "description": "{text=자폭병}의 공격으로 쓰러집니다.",
    "condition": {
      "metric": "run.ach.runFlags.deathSource",
      "op": "starts_with",
      "target": "bomber",
      "filters": {
        "mode": "pve",
        "died": true
      }
    },
    "reward": {
      "shards": 10,
      "seals": 0,
      "essences": 0,
      "coins": 0,
      "titleId": null,
      "skinId": null
    },
    "hook": "backend/src/game/playLog.js:PlayLogger.damage & PlayLogger.summary (runFlags.deathSource)",
    "trackingType": "new_counter"
  },
  {
    "id": "sec_brink_survive",
    "category": "secret",
    "tier": "bronze",
    "hidden": true,
    "scope": "run",
    "requiresRunEnd": true,
    "name": "실낱같은 목숨",
    "description": "최대 체력의 {hp=5%} 미만까지 떨어진 판에서 보스를 처치합니다.",
    "condition": {
      "metric": "run.danger.minHpRatio",
      "op": "lt",
      "target": 0.05,
      "filters": {
        "mode": "pve",
        "bossesMin": 1,
        "minHpRatioGt": 0
      }
    },
    "reward": {
      "shards": 15,
      "seals": 0,
      "essences": 0,
      "coins": 0,
      "titleId": null,
      "skinId": null
    },
    "hook": "backend/src/game/playLog.js:PlayLogger.watchHealth & PlayLogger.damage & PlayLogger.summary",
    "trackingType": "existing"
  },
  {
    "id": "sec_last_stand_boss",
    "category": "secret",
    "tier": "silver",
    "hidden": true,
    "scope": "run",
    "name": "죽음의 문턱에서",
    "description": "{text=최후의 보루}가 발동한 판에서 보스를 처치합니다.",
    "condition": {
      "metric": "run.ach.lastStandTriggers",
      "op": "gte",
      "target": 1,
      "filters": {
        "mode": "pve",
        "bossesMin": 1
      }
    },
    "reward": {
      "shards": 25,
      "seals": 0,
      "essences": 0,
      "coins": 0,
      "titleId": null,
      "skinId": null
    },
    "hook": "backend/src/game/progression.js:damage (b1_last_stand trigger) -> backend/src/game/playLog.js:PlayLogger.noteLastStand",
    "trackingType": "new_counter"
  },
  {
    "id": "sec_golden_3_run",
    "category": "secret",
    "tier": "silver",
    "hidden": true,
    "scope": "run",
    "name": "황금빛 질주",
    "description": "한 판에서 {text=황금 변칙 개체}를 {text=3마리 이상} 처치합니다.",
    "condition": {
      "metric": "run.ach.variantsKilled.golden",
      "op": "gte",
      "target": 3,
      "filters": {
        "mode": "pve"
      }
    },
    "reward": {
      "shards": 25,
      "seals": 0,
      "essences": 0,
      "coins": 0,
      "titleId": null,
      "skinId": null
    },
    "hook": "backend/src/game/enemies.js (variant kill) -> backend/src/game/playLog.js:PlayLogger.noteVariantKill",
    "trackingType": "new_counter"
  },
  {
    "id": "sec_no_spell_boss2",
    "category": "secret",
    "tier": "gold",
    "hidden": true,
    "scope": "run",
    "requiresRunEnd": true,
    "name": "무주문 검객",
    "description": "주문을 한 번도 사용하지 않고 한 판에서 보스를 {text=2회 이상} 처치합니다.",
    "condition": {
      "metric": "run.spellsCastTotal",
      "op": "eq",
      "target": 0,
      "filters": {
        "mode": "pve",
        "bossesMin": 2
      }
    },
    "reward": {
      "shards": 30,
      "seals": 0,
      "essences": 0,
      "coins": 0,
      "titleId": "title_pure_blade",
      "skinId": null
    },
    "hook": "backend/src/game/playLog.js:PlayLogger.spell & PlayLogger.summary",
    "trackingType": "existing"
  },
  {
    "id": "sec_single_boss_twin_contract",
    "category": "secret",
    "tier": "gold",
    "hidden": true,
    "scope": "run",
    "name": "쌍둥이 대 쌍둥이",
    "description": "{text=쌍둥이 보스} 계약을 켠 채로 {text=쌍둥이 수문장}을 처치합니다.",
    "condition": {
      "metric": "run.ach.bossEncounters.types",
      "op": "includes",
      "target": "gatekeeper",
      "filters": {
        "mode": "pve",
        "difficultyIn": ["normal", "hard", "super-hard", "hell"],
        "activeContractsIncludes": "bossOnePlusOne"
      }
    },
    "reward": {
      "shards": 80,
      "seals": 1,
      "essences": 2,
      "coins": 0,
      "titleId": null,
      "skinId": null
    },
    "hook": "backend/src/game/playLog.js:PlayLogger.boss & PlayLogger.summary (bossEncounters + runFlags.activeContracts)",
    "trackingType": "new_counter"
  },
  {
    "id": "sec_hell_twin_boss_run",
    "category": "secret",
    "tier": "transcendent",
    "hidden": true,
    "scope": "run",
    "name": "지옥의 이중주",
    "description": "{text=지옥 난이도}에서 {text=쌍둥이 보스} 계약을 켠 채 보스 조우를 2회 이상 돌파합니다.",
    "condition": {
      "metric": "run.bosses",
      "op": "gte",
      "target": 2,
      "filters": {
        "mode": "pve",
        "difficultyIn": [
          "hell"
        ],
        "activeContractsIncludes": "bossOnePlusOne"
      }
    },
    "reward": {
      "shards": 90,
      "seals": 1,
      "essences": 1,
      "coins": 5,
      "titleId": null,
      "skinId": null
    },
    "hook": "backend/src/game/playLog.js:PlayLogger.boss & PlayLogger.summary (runFlags.activeContracts)",
    "trackingType": "new_counter"
  }
];

const ACHIEVEMENT_MAP = Object.create(null);
for (let i = 0; i < ACHIEVEMENTS.length; i++) ACHIEVEMENT_MAP[ACHIEVEMENTS[i].id] = ACHIEVEMENTS[i];

const ACHIEVEMENT_TITLE_MAP = Object.create(null);
for (let i = 0; i < ACHIEVEMENT_TITLES.length; i++) ACHIEVEMENT_TITLE_MAP[ACHIEVEMENT_TITLES[i].id] = ACHIEVEMENT_TITLES[i];

const ACHIEVEMENT_BADGE_MAP = Object.create(null);
for (let i = 0; i < ACHIEVEMENT_BADGES.length; i++) ACHIEVEMENT_BADGE_MAP[ACHIEVEMENT_BADGES[i].id] = ACHIEVEMENT_BADGES[i];

function emptyAchievementState() {
  return {
    unlocked: {},
    claimed: [],
    equippedTitle: null,
    equippedBadge: null,
    counters: {
      totalKills: 0,
      totalBossKills: 0,
      totalFieldEvents: 0,
      variantKills: {},
      synergiesMaxed: [],
    },
    processedRunIds: [],
  };
}

function normalizeAchievementState(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const unlocked = {};
  const rawUnlocked = src.unlocked && typeof src.unlocked === 'object' ? src.unlocked : {};
  const uKeys = Object.keys(rawUnlocked);
  for (let i = 0; i < uKeys.length; i++) {
    const id = uKeys[i];
    if (!ACHIEVEMENT_MAP[id]) continue;
    const entry = rawUnlocked[id];
    const at = entry && typeof entry === 'object' ? Number(entry.unlockedAt) : Number(entry);
    unlocked[id] = { unlockedAt: Number.isFinite(at) && at > 0 ? Math.floor(at) : 1 };
  }
  const claimed = [];
  if (Array.isArray(src.claimed)) {
    for (let i = 0; i < src.claimed.length; i++) {
      const cid = src.claimed[i];
      if (ACHIEVEMENT_MAP[cid] && unlocked[cid] && claimed.indexOf(cid) < 0) claimed.push(cid);
    }
  }
  const rawCounters = src.counters && typeof src.counters === 'object' ? src.counters : {};
  const variantKills = {};
  const rawVk = rawCounters.variantKills && typeof rawCounters.variantKills === 'object' ? rawCounters.variantKills : {};
  const vkKeys = Object.keys(rawVk);
  for (let i = 0; i < vkKeys.length; i++) {
    const k = vkKeys[i];
    const v = Math.max(0, Math.floor(Number(rawVk[k]) || 0));
    if (v > 0) variantKills[k] = v;
  }
  const synergiesMaxed = [];
  if (Array.isArray(rawCounters.synergiesMaxed)) {
    for (let i = 0; i < rawCounters.synergiesMaxed.length; i++) {
      const sid = String(rawCounters.synergiesMaxed[i] || '');
      if (sid && synergiesMaxed.indexOf(sid) < 0) synergiesMaxed.push(sid);
    }
  }
  const processedRunIds = [];
  if (Array.isArray(src.processedRunIds)) {
    for (let i = 0; i < src.processedRunIds.length; i++) {
      const rid = String(src.processedRunIds[i] || '');
      if (rid && processedRunIds.indexOf(rid) < 0) processedRunIds.push(rid);
    }
  }
  if (processedRunIds.length > 30) processedRunIds.splice(0, processedRunIds.length - 30);

  const equippedTitle = src.equippedTitle && ACHIEVEMENT_TITLE_MAP[src.equippedTitle] ? src.equippedTitle : null;
  const equippedBadge = src.equippedBadge && ACHIEVEMENT_BADGE_MAP[src.equippedBadge] ? src.equippedBadge : null;

  return {
    unlocked: unlocked,
    claimed: claimed,
    equippedTitle: equippedTitle,
    equippedBadge: equippedBadge,
    counters: {
      totalKills: Math.max(0, Math.floor(Number(rawCounters.totalKills) || 0)),
      totalBossKills: Math.max(0, Math.floor(Number(rawCounters.totalBossKills) || 0)),
      totalFieldEvents: Math.max(0, Math.floor(Number(rawCounters.totalFieldEvents) || 0)),
      variantKills: variantKills,
      synergiesMaxed: synergiesMaxed,
    },
    processedRunIds: processedRunIds,
  };
}

function migrateLegacyFirstKills(achState, metaState) {
  const normAch = normalizeAchievementState(achState);
  const normMeta = normalizeMetaState(metaState);
  const firstKills = normMeta.firstBossKills || [];
  let changed = false;
  for (let i = 0; i < firstKills.length; i++) {
    const bossId = firstKills[i];
    if (FIRST_KILL_BOSSES.indexOf(bossId) < 0) continue;
    const achId = 'boss_kill_' + bossId;
    if (!ACHIEVEMENT_MAP[achId]) continue;
    if (!normAch.unlocked[achId]) {
      normAch.unlocked[achId] = { unlockedAt: 1 };
      changed = true;
    }
    if (normAch.claimed.indexOf(achId) < 0) {
      normAch.claimed.push(achId);
      changed = true;
    }
  }
  return changed ? normAch : normAch;
}

function summarizeRunMetrics(summary) {
  const s = summary && typeof summary === 'object' ? summary : {};
  const ach = s.ach && typeof s.ach === 'object' ? s.ach : {};
  const augments = Array.isArray(s.augments) ? s.augments : [];
  const activeSyn = activeSynergies(augments);
  let maxTierIndex = 0;
  let countAtLeastTier2 = 0;
  let maxTierCount = 0;
  const maxTierIds = [];
  for (let i = 0; i < activeSyn.length; i++) {
    const entry = activeSyn[i];
    const tIdx = Number(entry.tierIndex) || 0;
    if (tIdx > maxTierIndex) maxTierIndex = tIdx;
    if (tIdx >= 2) countAtLeastTier2++;
    if (entry.tiers && tIdx >= entry.tiers.length) {
      maxTierCount++;
      maxTierIds.push(entry.id);
    }
  }
  let transcendentCount = 0;
  for (let i = 0; i < augments.length; i++) {
    if (AUGMENT_TIER_MAP[augments[i]] === 'transcendent') transcendentCount++;
  }
  let spellsCastTotal = Number(s.spellsCastTotal);
  if (!Number.isFinite(spellsCastTotal)) {
    spellsCastTotal = 0;
    const sc = s.spellsCast && typeof s.spellsCast === 'object' ? s.spellsCast : {};
    const scKeys = Object.keys(sc);
    for (let i = 0; i < scKeys.length; i++) spellsCastTotal += Number(sc[scKeys[i]]) || 0;
  }
  const bossEnc = ach.bossEncounters && typeof ach.bossEncounters === 'object' ? ach.bossEncounters : {};
  const runFlags = ach.runFlags && typeof ach.runFlags === 'object' ? ach.runFlags : {};
  return {
    mode: s.mode || 'pve',
    visitedPvp: !!s.visitedPvp,
    difficulty: s.difficulty || 'normal',
    bosses: Number(s.bosses) || 0,
    durationSec: Number(s.durationSec) || 0,
    kills: Number(s.kills) || 0,
    peakDps: Number(s.peakDps) || 0,
    shieldAbsorbed: Number(s.shieldAbsorbed) || 0,
    finalLv: Number(s.finalLv) || 1,
    died: !!s.died,
    spellsCastTotal: spellsCastTotal,
    danger: s.danger && typeof s.danger === 'object' ? s.danger : { minHpRatio: 1 },
    synergies: {
      maxTierIndex: maxTierIndex,
      countAtLeastTier2: countAtLeastTier2,
      maxTierCount: maxTierCount,
      maxTierIds: maxTierIds,
    },
    augments: { transcendentCount: transcendentCount },
    ach: {
      bossEncounters: {
        types: Array.isArray(bossEnc.types) ? bossEnc.types : [],
        minDurationSec: Number.isFinite(Number(bossEnc.minDurationSec)) ? Number(bossEnc.minDurationSec) : 999999,
        noHitCount: Number(bossEnc.noHitCount) || 0,
      },
      projectilesDeflected: Number(ach.projectilesDeflected) || 0,
      bossGimmickBreaks: Number(ach.bossGimmickBreaks) || 0,
      variantsKilled: ach.variantsKilled && typeof ach.variantsKilled === 'object' ? ach.variantsKilled : {},
      fieldEventsCleared: Number(ach.fieldEventsCleared) || 0,
      lastStandTriggers: Number(ach.lastStandTriggers) || 0,
      runFlags: {
        activeContracts: Array.isArray(runFlags.activeContracts) ? runFlags.activeContracts : [],
        revivesUsed: Number(runFlags.revivesUsed) || 0,
        deathSource: runFlags.deathSource ? String(runFlags.deathSource) : null,
      },
    },
  };
}

function getMetricValue(path, ctx) {
  const parts = String(path || '').split('.');
  let cur = ctx;
  for (let i = 0; i < parts.length; i++) {
    if (cur == null) return undefined;
    const key = parts[i];
    if (key === 'keys' && typeof cur === 'object' && !Array.isArray(cur)) {
      cur = Object.keys(cur);
    } else {
      cur = cur[key];
    }
  }
  return cur;
}

function checkFilters(filters, ctx) {
  if (!filters || typeof filters !== 'object') return true;
  const run = ctx.run;
  const danger = run && run.danger ? run.danger : null;
  const runFlags = run && run.ach && run.ach.runFlags ? run.ach.runFlags : null;
  if (filters.mode && (!run || run.mode !== filters.mode || run.visitedPvp)) return false;
  if (filters.bossesMin != null && (!run || run.bosses < filters.bossesMin)) return false;
  if (filters.minHpRatioGt != null && (!danger || !(Number(danger.minHpRatio) > filters.minHpRatioGt))) return false;
  if (filters.died === true && (!run || !run.died)) return false;
  if (filters.revivesUsedEq != null && (!runFlags || runFlags.revivesUsed !== filters.revivesUsedEq)) return false;
  if (Array.isArray(filters.difficultyIn) && (!run || filters.difficultyIn.indexOf(run.difficulty) < 0)) return false;
  const contracts = runFlags && Array.isArray(runFlags.activeContracts) ? runFlags.activeContracts : [];
  if (filters.activeContractsMin != null && contracts.length < filters.activeContractsMin) return false;
  if (filters.activeContractsIncludes && contracts.indexOf(filters.activeContractsIncludes) < 0) return false;
  if (Array.isArray(filters.activeContractsAll)) {
    for (let i = 0; i < filters.activeContractsAll.length; i++) {
      if (contracts.indexOf(filters.activeContractsAll[i]) < 0) return false;
    }
  }
  return true;
}

function checkCondition(cond, ctx) {
  if (!cond) return false;
  if (!checkFilters(cond.filters, ctx)) return false;
  const val = getMetricValue(cond.metric, ctx);
  const target = cond.target;
  switch (cond.op) {
    case 'gte': return Number(val) >= Number(target);
    case 'lte': return Number(val) <= Number(target);
    case 'lt': return Number(val) < Number(target);
    case 'eq': return val === target;
    case 'includes': return Array.isArray(val) && val.indexOf(target) >= 0;
    case 'starts_with': return typeof val === 'string' && val.indexOf(String(target)) === 0;
    case 'contains_all': {
      if (!Array.isArray(val) || !Array.isArray(target)) return false;
      for (let i = 0; i < target.length; i++) {
        if (val.indexOf(target[i]) < 0) return false;
      }
      return true;
    }
    case 'intersects': {
      if (!Array.isArray(val) || !Array.isArray(target)) return false;
      for (let i = 0; i < target.length; i++) {
        if (val.indexOf(target[i]) >= 0) return true;
      }
      return false;
    }
    default: return false;
  }
}

function applyRunCountersToLifetime(summary, achState) {
  const next = normalizeAchievementState(achState);
  if (!summary || summary.mode === 'pvp' || summary.visitedPvp) return next;
  const run = summarizeRunMetrics(summary);
  next.counters.totalKills += Math.max(0, Math.floor(run.kills));
  next.counters.totalBossKills += Math.max(0, Math.floor(run.bosses));
  next.counters.totalFieldEvents += Math.max(0, Math.floor(run.ach.fieldEventsCleared));

  const vk = run.ach.variantsKilled;
  const vkKeys = Object.keys(vk);
  for (let i = 0; i < vkKeys.length; i++) {
    const k = vkKeys[i];
    const amt = Math.max(0, Math.floor(Number(vk[k]) || 0));
    if (amt > 0) next.counters.variantKills[k] = (next.counters.variantKills[k] || 0) + amt;
  }

  const maxIds = run.synergies.maxTierIds;
  for (let i = 0; i < maxIds.length; i++) {
    if (next.counters.synergiesMaxed.indexOf(maxIds[i]) < 0) next.counters.synergiesMaxed.push(maxIds[i]);
  }
  return next;
}

function evaluateRunAchievements(summary, achState, metaState, inProgress = false) {
  const next = normalizeAchievementState(achState);
  if (!summary || summary.mode !== 'pve' || summary.visitedPvp) {
    return { newlyUnlocked: [], state: next };
  }
  const run = summarizeRunMetrics(summary);
  const normMeta = normalizeMetaState(metaState);
  const ctx = {
    run: run,
    lifetime: next.counters,
    meta: {
      defeatedBosses: normMeta.defeatedBosses,
      unlockedNodeCount: Object.keys(normMeta.ranks).length,
    },
  };
  const now = Date.now();
  const newlyUnlocked = [];
  for (let i = 0; i < ACHIEVEMENTS.length; i++) {
    const ach = ACHIEVEMENTS[i];
    if (ach.scope !== 'run' || (inProgress && ach.requiresRunEnd)) continue;
    if (next.unlocked[ach.id]) continue;
    if (checkCondition(ach.condition, ctx)) {
      next.unlocked[ach.id] = { unlockedAt: now };
      newlyUnlocked.push(ach.id);
    }
  }
  return { newlyUnlocked: newlyUnlocked, state: next };
}

function evaluateLifetimeAchievements(achState, metaState) {
  const next = normalizeAchievementState(achState);
  const normMeta = normalizeMetaState(metaState);
  const ctx = {
    run: { mode: 'pve', visitedPvp: false },
    lifetime: next.counters,
    meta: {
      defeatedBosses: normMeta.defeatedBosses,
      unlockedNodeCount: Object.keys(normMeta.ranks).length,
    },
  };
  const now = Date.now();
  const newlyUnlocked = [];
  for (let i = 0; i < ACHIEVEMENTS.length; i++) {
    const ach = ACHIEVEMENTS[i];
    if (ach.scope !== 'lifetime') continue;
    if (next.unlocked[ach.id]) continue;
    if (checkCondition(ach.condition, ctx)) {
      next.unlocked[ach.id] = { unlockedAt: now };
      newlyUnlocked.push(ach.id);
    }
  }
  return { newlyUnlocked: newlyUnlocked, state: next };
}

function canClaimAchievement(id, achState) {
  const ach = ACHIEVEMENT_MAP[id];
  if (!ach) return false;
  const norm = normalizeAchievementState(achState);
  return !!norm.unlocked[id] && norm.claimed.indexOf(id) < 0;
}

function applyClaimAchievement(id, achState, metaState) {
  if (!canClaimAchievement(id, achState)) return null;
  const ach = ACHIEVEMENT_MAP[id];
  const nextAch = normalizeAchievementState(achState);
  const nextMeta = normalizeMetaState(metaState);
  nextAch.claimed.push(id);
  const r = ach.reward || {};
  if (r.skinId && nextMeta.ownedSkins.indexOf(r.skinId) < 0) {
    nextMeta.ownedSkins.push(r.skinId);
  }
  return {
    reward: {
      shards: r.shards || 0,
      seals: r.seals || 0,
      essences: r.essences || 0,
      coins: r.coins || 0,
      titleId: r.titleId || null,
      skinId: r.skinId || null,
    },
    achState: nextAch,
    metaState: nextMeta,
  };
}

function applyClaimAllAchievements(achState, metaState) {
  let curAch = normalizeAchievementState(achState);
  let curMeta = normalizeMetaState(metaState);
  const totalReward = { shards: 0, seals: 0, essences: 0, coins: 0 };
  const claimedIds = [];
  const newSkins = [];
  for (let i = 0; i < ACHIEVEMENTS.length; i++) {
    const id = ACHIEVEMENTS[i].id;
    const res = applyClaimAchievement(id, curAch, curMeta);
    if (!res) continue;
    curAch = res.achState;
    curMeta = res.metaState;
    totalReward.shards += res.reward.shards;
    totalReward.seals += res.reward.seals;
    totalReward.essences += res.reward.essences;
    totalReward.coins += res.reward.coins;
    claimedIds.push(id);
    if (res.reward.skinId) newSkins.push(res.reward.skinId);
  }
  return {
    claimedIds: claimedIds,
    reward: totalReward,
    newSkins: newSkins,
    achState: curAch,
    metaState: curMeta,
  };
}

function getClaimedAchievementSkins(achState) {
  return normalizeAchievementState(achState).claimed
    .map(id => ACHIEVEMENT_MAP[id].reward?.skinId)
    .filter(Boolean);
}

function getUnclaimedCount(achState) {
  const norm = normalizeAchievementState(achState);
  const uKeys = Object.keys(norm.unlocked);
  let count = 0;
  for (let i = 0; i < uKeys.length; i++) {
    if (norm.claimed.indexOf(uKeys[i]) < 0) count++;
  }
  return count;
}

function computeUnlockedBadges(achState) {
  const norm = normalizeAchievementState(achState);
  const unlockedCount = Object.keys(norm.unlocked).length;
  const catComplete = Object.create(null);
  for (let i = 0; i < ACHIEVEMENT_CATEGORIES.length; i++) {
    catComplete[ACHIEVEMENT_CATEGORIES[i].id] = true;
  }
  for (let i = 0; i < ACHIEVEMENTS.length; i++) {
    const a = ACHIEVEMENTS[i];
    if (!norm.unlocked[a.id]) catComplete[a.category] = false;
  }
  const result = [];
  for (let i = 0; i < ACHIEVEMENT_BADGES.length; i++) {
    const b = ACHIEVEMENT_BADGES[i];
    const rule = b.unlockRule || {};
    if (rule.type === 'total_unlocked' && unlockedCount >= rule.target) result.push(b.id);
    else if (rule.type === 'category_complete' && catComplete[rule.category]) result.push(b.id);
  }
  return result;
}

function getUnlockedTitles(achState) {
  const norm = normalizeAchievementState(achState);
  const result = [];
  for (let i = 0; i < ACHIEVEMENT_TITLES.length; i++) {
    const t = ACHIEVEMENT_TITLES[i];
    if (norm.unlocked[t.sourceAchievementId]) result.push(t.id);
  }
  return result;
}

function mergeGuestAchievements(accountAch, guestAch) {
  const acc = normalizeAchievementState(accountAch);
  const gst = normalizeAchievementState(guestAch);
  const gKeys = Object.keys(gst.unlocked);
  for (let i = 0; i < gKeys.length; i++) {
    const id = gKeys[i];
    const gAt = gst.unlocked[id].unlockedAt;
    if (!acc.unlocked[id] || gAt < acc.unlocked[id].unlockedAt) {
      acc.unlocked[id] = { unlockedAt: gAt };
    }
  }
  for (let i = 0; i < gst.claimed.length; i++) {
    const cid = gst.claimed[i];
    if (acc.unlocked[cid] && acc.claimed.indexOf(cid) < 0) acc.claimed.push(cid);
  }
  acc.counters.totalKills += gst.counters.totalKills;
  acc.counters.totalBossKills += gst.counters.totalBossKills;
  acc.counters.totalFieldEvents += gst.counters.totalFieldEvents;
  const gVk = Object.keys(gst.counters.variantKills);
  for (let i = 0; i < gVk.length; i++) {
    const k = gVk[i];
    acc.counters.variantKills[k] = (acc.counters.variantKills[k] || 0) + gst.counters.variantKills[k];
  }
  for (let i = 0; i < gst.counters.synergiesMaxed.length; i++) {
    const sid = gst.counters.synergiesMaxed[i];
    if (acc.counters.synergiesMaxed.indexOf(sid) < 0) acc.counters.synergiesMaxed.push(sid);
  }
  return acc;
}

function validateRunSummaryForAchievements(summary, metaState) {
  if (!summary || typeof summary !== 'object') return { ok: false, reason: 'missing_summary' };
  const durationSec = Number(summary.durationSec) || 0;
  if (durationSec < 3) return { ok: false, reason: 'too_short' };
  const meta = compileMeta(metaState, true);
  const diff = summary.difficulty || 'normal';
  if (meta.unlockedDifficulties.indexOf(diff) < 0) return { ok: false, reason: 'locked_difficulty' };
  const ach = summary.ach && typeof summary.ach === 'object' ? summary.ach : {};
  const runFlags = ach.runFlags && typeof ach.runFlags === 'object' ? ach.runFlags : {};
  const contracts = Array.isArray(runFlags.activeContracts) ? runFlags.activeContracts : [];
  if (contracts.length > 0 && !meta.contractsEnabled) return { ok: false, reason: 'locked_contracts' };

  const bosses = Number(summary.bosses) || 0;
  const kills = Number(summary.kills) || 0;
  const peakDps = Number(summary.peakDps) || 0;
  const deflected = Number(ach.projectilesDeflected) || 0;
  if (bosses > 1 + Math.floor(durationSec / 25)) return { ok: false, reason: 'bosses_cap' };
  if (kills > Math.max(50, Math.ceil(durationSec * 8))) return { ok: false, reason: 'kills_cap' };
  if (peakDps > 500000) return { ok: false, reason: 'dps_cap' };
  if (deflected > Math.ceil(durationSec * 5)) return { ok: false, reason: 'deflect_cap' };
  return { ok: true };
}

module.exports = {
  ACHIEVEMENT_CATEGORIES: ACHIEVEMENT_CATEGORIES,
  ACHIEVEMENT_TIERS: ACHIEVEMENT_TIERS,
  ACHIEVEMENTS: ACHIEVEMENTS,
  ACHIEVEMENT_MAP: ACHIEVEMENT_MAP,
  ACHIEVEMENT_TITLES: ACHIEVEMENT_TITLES,
  ACHIEVEMENT_TITLE_MAP: ACHIEVEMENT_TITLE_MAP,
  ACHIEVEMENT_BADGES: ACHIEVEMENT_BADGES,
  ACHIEVEMENT_BADGE_MAP: ACHIEVEMENT_BADGE_MAP,
  emptyAchievementState: emptyAchievementState,
  normalizeAchievementState: normalizeAchievementState,
  migrateLegacyFirstKills: migrateLegacyFirstKills,
  applyRunCountersToLifetime: applyRunCountersToLifetime,
  evaluateRunAchievements: evaluateRunAchievements,
  evaluateLifetimeAchievements: evaluateLifetimeAchievements,
  canClaimAchievement: canClaimAchievement,
  applyClaimAchievement: applyClaimAchievement,
  applyClaimAllAchievements: applyClaimAllAchievements,
  getUnclaimedCount: getUnclaimedCount,
  getClaimedAchievementSkins: getClaimedAchievementSkins,
  computeUnlockedBadges: computeUnlockedBadges,
  getUnlockedTitles: getUnlockedTitles,
  mergeGuestAchievements: mergeGuestAchievements,
  validateRunSummaryForAchievements: validateRunSummaryForAchievements,
};
