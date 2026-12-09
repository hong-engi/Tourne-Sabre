// 계약판 계약의 전투 효과 수치와 판정. 계약 목록·이름·보상 배율은 frontend/src/metaTree.js.
const CONTRACT_FX = {
  bossOnePlusOne: { twinHpScale: 0.8 },
  dualVariant: { secondVariantChance: 0.35, bonusVariantChance: 0.15 },
  enemyOverdrive: { haste: 0.2, move: 1.15 },
  steelArmor: { platePct: 0.25, knockResist: 0.6, slowResist: 0.6 },
  swarmSurge: { eliteCount: 3, ringEveryMs: 20000 },
  toughHorde: { hp: 1.25 },
};

function hasContract(p, id) {
  return !!(p && p.meta && p.meta.enabled && Array.isArray(p.meta.activeContracts) && p.meta.activeContracts.indexOf(id) >= 0);
}

// 살아 있는 플레이어 중 한 명이라도 맺었으면 참.
function anyContract(players, id) {
  return (players || []).some(p => p && p.hp > 0 && hasContract(p, id));
}

// 강철 갑옷: 최대 체력 비율만큼 먼저 깎이는 갑옷을 두른다.
function addPlate(e) {
  if (!e || e.plate > 0) return;
  e.plate = e.platemax = Math.max(1, Math.round(e.hpmax * CONTRACT_FX.steelArmor.platePct));
}

module.exports = { CONTRACT_FX, hasContract, anyContract, addPlate };
