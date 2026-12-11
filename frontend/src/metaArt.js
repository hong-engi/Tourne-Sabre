import shardIconUrl from './assets/pixel/meta/icon-shard.png';
import sealIconUrl from './assets/pixel/meta/icon-seal.png';
import essenceIconUrl from './assets/pixel/meta/icon-essence.png';
import exchangeIconUrl from './assets/pixel/meta/icon-exchange.png';
import contractsIconUrl from './assets/pixel/meta/icon-contracts.png';
import skinsIconUrl from './assets/pixel/meta/icon-skins.png';
import dockTreeUrl from './assets/pixel/meta/dock-tree.png';
import dockContractsUrl from './assets/pixel/meta/dock-contracts.png';
import dockSkinsUrl from './assets/pixel/meta/dock-skins.png';
import dockAchievementsUrl from './assets/pixel/meta/dock-achievements.png';

import contractTwinBossUrl from './assets/pixel/meta/865-contract-sigil-twin-boss.png';
import contractDualVariantUrl from './assets/pixel/meta/866-contract-sigil-dual-variant.png';
import contractOverdriveUrl from './assets/pixel/meta/867-contract-sigil-overdrive.png';
import contractSteelArmorUrl from './assets/pixel/meta/868-contract-sigil-steel-armor.png';
import contractSwarmSurgeUrl from './assets/pixel/meta/869-contract-sigil-swarm-surge.png';
import contractToughHordeUrl from './assets/pixel/meta/870-contract-sigil-tough-horde.png';

import emblemPowerUrl from './assets/pixel/meta/emblem-power.png';
import emblemTempoUrl from './assets/pixel/meta/emblem-tempo.png';
import emblemFortuneUrl from './assets/pixel/meta/emblem-fortune.png';

import nodeFrameDefaultUrl from './assets/pixel/meta/node-frame-default.png';
import nodeFrameActiveUrl from './assets/pixel/meta/node-frame-active.png';

import unlockDiffEasyUrl from './assets/pixel/meta/nodes/unlock_diff_easy.png';
import b1HpUrl from './assets/pixel/meta/nodes/b1_hp.png';
import b1AtkUrl from './assets/pixel/meta/nodes/b1_atk.png';
import unlockSlotSkill4Url from './assets/pixel/meta/nodes/unlock-slot-skill4.png';
import b1LengthUrl from './assets/pixel/meta/nodes/b1_length.png';
import unlockSkillsTacticalUrl from './assets/pixel/meta/nodes/unlock_skills_tactical.png';
import unlockSkillUpgradeMaxUrl from './assets/pixel/meta/nodes/unlock-skill-upgrade-max.png';
import unlockSkillsArcaneUrl from './assets/pixel/meta/nodes/unlock_skills_arcane.png';
import unlockStartSkillPickUrl from './assets/pixel/meta/nodes/unlock_start_skill_pick.png';
import unlockDiffHardUrl from './assets/pixel/meta/nodes/unlock_diff_hard.png';
import unlockSynergyElementUrl from './assets/pixel/meta/nodes/unlock-synergy-element.png';
import unlockBossMidUrl from './assets/pixel/meta/nodes/unlock_boss_mid.png';
import b1BossBountyUrl from './assets/pixel/meta/nodes/b1_boss_bounty.png';
import unlockBossLateUrl from './assets/pixel/meta/nodes/unlock_boss_late.png';
import b1LastStandUrl from './assets/pixel/meta/nodes/b1_last_stand.png';
import b2SpeedUrl from './assets/pixel/meta/nodes/b2_speed.png';
import b2SpinUrl from './assets/pixel/meta/nodes/b2_spin.png';
import b2HasteUrl from './assets/pixel/meta/nodes/b2_haste.png';
import unlockSlotSpell2Url from './assets/pixel/meta/nodes/unlock-slot-spell2.png';
import unlockSpellsTacticalUrl from './assets/pixel/meta/nodes/unlock_spells_tactical.png';
import unlockSynergyTacticalUrl from './assets/pixel/meta/nodes/unlock-synergy-tactical.png';
import b2CritChanceUrl from './assets/pixel/meta/nodes/b2_crit_chance.png';
import b2CritDmgUrl from './assets/pixel/meta/nodes/b2_crit_dmg.png';
import unlockTierTranscendentUrl from './assets/pixel/meta/nodes/unlock_tier_transcendent.png';
import unlockTranscendentPowerUrl from './assets/pixel/meta/nodes/unlock-transcendent-power.png';
import unlockTranscendentTempoUrl from './assets/pixel/meta/nodes/unlock-transcendent-tempo.png';
import unlockVariantT1Url from './assets/pixel/meta/nodes/unlock_variant_t1.png';
import unlockDiffSuperhardUrl from './assets/pixel/meta/nodes/unlock_diff_superhard.png';
import unlockVariantT2Url from './assets/pixel/meta/nodes/unlock_variant_t2.png';
import unlockDiffHellUrl from './assets/pixel/meta/nodes/unlock_diff_hell.png';
import unlockContractsUrl from './assets/pixel/meta/nodes/unlock_contracts.png';
import b3MagnetJackpotUrl from './assets/pixel/meta/nodes/b3_magnet_jackpot.png';
import unlockVariantGoldenUrl from './assets/pixel/meta/nodes/unlock_variant_golden.png';
import b3XpGoldenUrl from './assets/pixel/meta/nodes/b3_xp_golden.png';
import unlockFieldEventsUrl from './assets/pixel/meta/nodes/unlock_field_events.png';
import unlockSynergyFortuneUrl from './assets/pixel/meta/nodes/unlock_synergy_fortune.png';
import b3SynergyFocusUrl from './assets/pixel/meta/nodes/b3_synergy_focus.png';
import unlockSynergyChaosUrl from './assets/pixel/meta/nodes/unlock_synergy_chaos.png';
import b3LuckyRerollUrl from './assets/pixel/meta/nodes/b3_lucky_reroll.png';
import b3BanExtraUrl from './assets/pixel/meta/nodes/b3_ban_extra.png';
import b3FateSurgeUrl from './assets/pixel/meta/nodes/b3_fate_surge.png';
import b3DoublePickUrl from './assets/pixel/meta/nodes/b3_double_pick.png';

export const META_ICONS = {
  shard: shardIconUrl,
  seal: sealIconUrl,
  essence: essenceIconUrl,
  exchange: exchangeIconUrl,
  contracts: contractsIconUrl,
  skins: skinsIconUrl,
  dockTree: dockTreeUrl,
  dockContracts: dockContractsUrl,
  dockSkins: dockSkinsUrl,
  dockAchievements: dockAchievementsUrl,
};

export const META_CONTRACT_ICONS = {
  bossOnePlusOne: contractTwinBossUrl,
  dualVariant: contractDualVariantUrl,
  enemyOverdrive: contractOverdriveUrl,
  steelArmor: contractSteelArmorUrl,
  swarmSurge: contractSwarmSurgeUrl,
  toughHorde: contractToughHordeUrl,
};

export const META_BRANCH_EMBLEMS = {
  power: emblemPowerUrl,
  tempo: emblemTempoUrl,
  fortune: emblemFortuneUrl,
};

export const META_NODE_FRAMES = {
  default: nodeFrameDefaultUrl,
  active: nodeFrameActiveUrl,
};

// 투명 여백을 제외한 그림 전체를 감싸는 원. 지름과 중심은 16×16 원본 픽셀 좌표다.
function nodeIcon(url, diameter, centerX = 8, centerY = 8) {
  return { url, viewBox: `${centerX - diameter / 2} ${centerY - diameter / 2} ${diameter} ${diameter}` };
}

const transcendentIcon = nodeIcon(unlockTierTranscendentUrl, 14.87, 8, 7.5);

export const META_NODE_ICONS = {
  unlock_diff_easy: nodeIcon(unlockDiffEasyUrl, 10.78),
  b1_hp: nodeIcon(b1HpUrl, 11.67),
  b1_atk: nodeIcon(b1AtkUrl, 14.15),
  unlock_slot_skill4: nodeIcon(unlockSlotSkill4Url, 14.87, 8, 7.5),
  b1_length: nodeIcon(b1LengthUrl, 12.37, 7.5),
  unlock_skills_tactical: nodeIcon(unlockSkillsTacticalUrl, 14.87, 8, 7.5),
  unlock_skill_upgrade_max: nodeIcon(unlockSkillUpgradeMaxUrl, 14.87, 8, 7.5),
  unlock_skills_arcane: nodeIcon(unlockSkillsArcaneUrl, 14.15),
  unlock_start_skill_pick: nodeIcon(unlockStartSkillPickUrl, 12.81),
  unlock_diff_hard: nodeIcon(unlockDiffHardUrl, 12.81),
  unlock_synergy_element: nodeIcon(unlockSynergyElementUrl, 11.19, 8.5),
  unlock_boss_mid: nodeIcon(unlockBossMidUrl, 14.15),
  b1_boss_bounty: nodeIcon(b1BossBountyUrl, 14.15),
  unlock_boss_late: nodeIcon(unlockBossLateUrl, 10.45, 8, 7.5),
  b1_last_stand: nodeIcon(b1LastStandUrl, 12.81),
  b2_speed: nodeIcon(b2SpeedUrl, 12.81),
  b2_spin: nodeIcon(b2SpinUrl, 11.67),
  b2_haste: nodeIcon(b2HasteUrl, 12.21, 7.5, 8),
  unlock_slot_spell2: nodeIcon(unlockSlotSpell2Url, 11.67),
  unlock_spells_tactical: nodeIcon(unlockSpellsTacticalUrl, 13.61, 8, 7.5),
  unlock_synergy_tactical: nodeIcon(unlockSynergyTacticalUrl, 11.67),
  b2_crit_chance: nodeIcon(b2CritChanceUrl, 10.2),
  b2_crit_dmg: nodeIcon(b2CritDmgUrl, 14.15),
  unlock_tier_transcendent: transcendentIcon,
  unlock_transcendent_power: nodeIcon(unlockTranscendentPowerUrl, 14.87, 8, 7.5),
  unlock_transcendent_tempo: nodeIcon(unlockTranscendentTempoUrl, 14.87, 8, 7.5),
  unlock_transcendent_fortune: transcendentIcon,
  unlock_variant_t1: nodeIcon(unlockVariantT1Url, 10.78),
  unlock_diff_superhard: nodeIcon(unlockDiffSuperhardUrl, 11.67),
  unlock_variant_t2: nodeIcon(unlockVariantT2Url, 11.67),
  unlock_diff_hell: nodeIcon(unlockDiffHellUrl, 12.81),
  unlock_contracts: nodeIcon(unlockContractsUrl, 14.87, 8, 8.5),
  b3_magnet_jackpot: nodeIcon(b3MagnetJackpotUrl, 10.78),
  unlock_variant_golden: nodeIcon(unlockVariantGoldenUrl, 14.15),
  b3_xp_golden: nodeIcon(b3XpGoldenUrl, 10.2),
  unlock_field_events: nodeIcon(unlockFieldEventsUrl, 12.81),
  unlock_synergy_fortune: nodeIcon(unlockSynergyFortuneUrl, 14.15),
  b3_synergy_focus: nodeIcon(b3SynergyFocusUrl, 14.15),
  unlock_synergy_chaos: nodeIcon(unlockSynergyChaosUrl, 12.81),
  b3_lucky_reroll: nodeIcon(b3LuckyRerollUrl, 11.67),
  b3_ban_extra: nodeIcon(b3BanExtraUrl, 14.87, 8, 7.5),
  b3_fate_surge: nodeIcon(b3FateSurgeUrl, 11.32),
  b3_double_pick: nodeIcon(b3DoublePickUrl, 14.15),
};
