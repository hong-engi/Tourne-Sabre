// Browser/server shared synergy (set bonus) definitions and helpers.
// Plain CommonJS: avoid spread and for-of so production Babel builds emit no ES-module helpers.

const SYNERGIES = [
  {
    id: 'swordWind',
    name: '검바람',
    summary: '검풍·검기 강화 · 금빛 검풍',
    color: '#fbbf24',
    tiers: [2, 4],
    offerWeights: [1.5],
    effects: [
      {
        count: 2,
        title: '날카로운 기류',
        description: '검풍·검기 계열 피해가 {damage=25%}, 폭과 사거리가 {range=20%} 늘어납니다.',
        vals: {damage: 0.25, size: 0.20},
      },
      {
        count: 4,
        title: '금빛 검풍',
        description: '검풍·검기 계열 피해가 {damage=40%}, 폭과 사거리가 {range=30%} 늘어납니다. 검풍·검기가 4회 발동할 때마다 가장 가까운 적 방향으로 {atk=160%} 피해의 금빛 관통 검풍을 날립니다.',
        vals: {damage: 0.40, size: 0.30, everyCasts: 4, power: 1.6, len: 520, width: 110, speed: 1250},
      },
    ],
  },
  {
    id: 'crit',
    name: '치명',
    summary: '치명타 피해 · 집중 검기',
    color: '#ff6b6b',
    tiers: [2, 4, 6, 9],
    effects: [
      {
        count: 2,
        title: '치명 피해',
        description: '치명타 피해가 {critDmg=15%} 늘어납니다.',
        vals: {critDamage: 0.15},
      },
      {
        count: 4,
        title: '치명 집중',
        description: '{crit}가 적중하면 집중 스택을 1 얻습니다(3초마다). 4스택이 쌓이면 4초 동안 집중 상태가 되어 치명타 피해가 {critDmg=1.3배}로 늘어납니다.',
        vals: {stackCooldownMs: 3000, stacksNeeded: 4, durationMs: 4000, focusCritMult: 1.3},
      },
      {
        count: 6,
        title: '집중 검기',
        description: '집중 스택 {cd}이 2초로 줄어듭니다. 집중 상태 동안 검 {crit}가 적중하면 검 방향으로 관통 검기를 날려 {atk=90%} 피해를 줍니다(0.25초마다).',
        vals: {stackCooldownMs: 2000, waveIcdMs: 250, wavePower: 0.9, waveLen: 460, waveWidth: 64},
      },
      {
        count: 9,
        title: '절대 집중',
        description: '집중 상태 지속시간이 6초가 되고 치명타 피해가 {critDmg=1.8배}로 늘어납니다. 집중 상태에 돌입하면 주변 넓은 {range}에 확정 {crit} 일섬을 터뜨려 {atk=220%} 피해를 줍니다.',
        vals: {durationMs: 6000, focusCritMult: 1.8, novaRadius: 340, novaPower: 2.2},
      },
    ],
  },
  {
    id: 'swordResonance',
    name: '검의 공명',
    summary: '추가 검 수 비례 강화',
    color: '#7dd3fc',
    tiers: [2, 4, 6, 9],
    offerWeights: [1.32, 1.52, 1.7],
    effects: [
      {
        count: 2,
        title: '공명 칼날',
        description: '추가 검의 피해가 {sword=15%} 늘어납니다.',
        vals: {extraBladeDamage: 0.15},
      },
      {
        count: 4,
        title: '동조 회전',
        description: '현재 돌고 있는 추가 검 1자루당 모든 검이 {spin=4%} 빨리 돌고 피해가 {sword=3%} 늘어납니다(최대 10자루 적용).',
        vals: {spinPerBlade: 0.04, damagePerBlade: 0.03, maxBlades: 10},
      },
      {
        count: 6,
        title: '빛의 일제 사격',
        description: '6초마다 현재 돌고 있는 추가 검마다 가장 가까운 적을 향해 {atk=75%} 피해를 주는 빛의 검기 1발을 일제히 발사합니다.',
        vals: {intervalMs: 6000, boltPower: 0.75, boltLen: 420, boltWidth: 42},
      },
      {
        count: 9,
        title: '공명 폭주',
        description: '추가 검 1자루당 검이 {spin=6%} 빨리 돌고 피해가 {sword=5%} 늘어납니다(최대 14자루 적용). 빛의 검기가 4초마다 {atk=100%} 피해를 주며, 12초마다 4초 동안 공명 폭주해 모든 검이 {spin=1.5배} 빨리 돌고 {sword=1.35배} 피해를 줍니다.',
        vals: {spinPerBlade: 0.06, damagePerBlade: 0.05, maxBlades: 14, intervalMs: 4000, boltPower: 1.0, overdriveEveryMs: 12000, overdriveDurationMs: 4000, overdriveSpinMult: 1.5, overdriveDamageMult: 1.35},
      },
    ],
  },
  {
    id: 'summoner',
    name: '소환사',
    summary: '소환물 강화 · 표식',
    color: '#c084fc',
    tiers: [2, 4, 7, 10],
    effects: [
      {
        count: 2,
        title: '영혼 결속',
        description: '모든 소환물의 피해가 {damage=15%} 늘어납니다.',
        vals: {summonDamage: 0.15},
      },
      {
        count: 4,
        title: '거대 소환',
        description: '모든 소환물의 크기와 공격 {range}가 +25% 증가합니다.',
        vals: {summonSize: 0.25},
      },
      {
        count: 7,
        title: '지휘 표식',
        description: '모든 소환물의 공격 및 재소환 속도가 +25% 증가합니다. 본체 검에 맞은 적은 3초 동안 표식이 남아 모든 소환물에게 {def=1.35배} 피해를 받습니다.',
        vals: {summonSpeed: 0.25, markMs: 3000, markDamageMult: 1.35},
      },
      {
        count: 10,
        title: '총공격 호령',
        description: '10초마다 4초 동안 모든 소환물이 1.5배 커지고 공격 속도·피해가 {damage=1.5배}로 늘어납니다. 효과가 끝날 때 모든 소환물 자리에서 영혼 파동이 동시에 터져 {atk=120%} 피해를 줍니다.',
        vals: {everyMs: 10000, durationMs: 4000, frenzySizeMult: 1.5, frenzyDamageMult: 1.5, waveRadius: 200, wavePower: 1.2},
      },
    ],
  },
  {
    id: 'spinManiac',
    name: '회전광',
    summary: '회전 가속 · 검풍 파동',
    color: '#5eead4',
    tiers: [2, 4, 6, 9],
    offerWeights: [1, 1, 1],
    effects: [
      {
        count: 2,
        title: '고속 회전',
        description: '검이 {spin=15%} 빨리 돕니다.',
        vals: {spin: 0.15},
      },
      {
        count: 4,
        title: '검풍 발생',
        description: '검이 10바퀴 돌 때마다 내 주위에 검풍 파동이 퍼져 주변 적에게 {atk=110%} 피해를 줍니다.',
        vals: {turns: 10, hitFallback: 12, radius: 220, power: 1.1},
      },
      {
        count: 6,
        title: '광풍 방출',
        description: '검풍 파동의 {range}가 넓어지고 피해가 {atk=160%}로 늘어나며, 주변 적과 적 투사체를 바깥으로 밀쳐냅니다.',
        vals: {radius: 300, power: 1.6, push: 900},
      },
      {
        count: 9,
        title: '폭풍의 화신',
        description: '검풍 {range}가 더 넓어지고 피해가 {atk=220%}로 늘어나며, 밀려난 적이 벽이나 다른 적과 부딪히면 {atk=90%} 추가 충돌 피해를 입습니다. 10초마다 3초 동안 검이 {spin=2배} 빨리 돕니다.',
        vals: {radius: 370, power: 2.2, push: 1200, collisionPower: 0.9, overdriveEveryMs: 10000, overdriveDurationMs: 3000, overdriveSpinMult: 2.0},
      },
    ],
  },
  {
    id: 'speedDemon',
    name: '폭주족',
    summary: '이동 속도 · 질주 파동',
    color: '#fbbf24',
    tiers: [2, 4, 6, 9],
    offerWeights: [1.38, 1.6, 1.8],
    effects: [
      {
        count: 2,
        title: '가속 본능',
        description: '{speed=15%} 빨라집니다.',
        vals: {movement: 0.15},
      },
      {
        count: 4,
        title: '질주 파동',
        description: '일정 거리를 이동할 때마다 내 주위에 질주 파동이 퍼져 주변 적에게 {atk=90%} 피해를 줍니다.',
        vals: {stepDist: 650, radius: 180, power: 0.9},
      },
      {
        count: 6,
        title: '바람 장막',
        description: '질주 파동의 {range}가 넓어지고 피해가 {atk=135%}로 늘어나며, 일정 거리를 이동할 때마다 피해를 1회 막는 바람 장막이 생성됩니다.',
        vals: {radius: 240, power: 1.35, wardDist: 2200},
      },
      {
        count: 9,
        title: '러너스 하이',
        description: '일정 거리를 이동할 때마다 5초 동안 러너스 하이가 발동합니다. 지속 중 모든 적과 적 투사체가 {slow=55%} 느려지고 접촉 피해를 받지 않으며, 질주 파동의 {range}가 1.6배, 피해가 {damage=1.8배}로 늘어납니다.',
        vals: {highDist: 5500, durationMs: 5000, enemySlow: 0.45, highRadiusMult: 1.6, highPowerMult: 1.8},
      },
    ],
  },
  {
    id: 'titan',
    name: '거신',
    summary: '거대 검 · 대지 분쇄',
    color: '#f59e0b',
    tiers: [2, 4, 6, 9],
    offerWeights: [1.05, 1.12, 1.18],
    effects: [
      {
        count: 2,
        title: '거대한 칼날',
        description: '검이 {len=15%} 길어지고 검 폭이 15% 넓어집니다.',
        vals: {length: 0.15, width: 0.15},
      },
      {
        count: 4,
        title: '육중한 칼날',
        description: '늘어난 {len}의 35%만큼 검 폭이 추가로 넓어집니다. 검에 맞은 적을 더 강하게 밀쳐내며 50% 확률로 1초 동안 기절시킵니다(적마다 3.5초 면역).',
        vals: {widthPerLength: 0.35, push: 420, stunChance: 0.5, stunMs: 1000, stunCooldownMs: 3500},
      },
      {
        count: 6,
        title: '대지 쪼개기',
        description: '검으로 20회 적중할 때마다 칼날 궤적 전체를 따라 지면 충격파가 터져 넓은 {range}에 {atk=220%} 피해를 줍니다.',
        vals: {hits: 20, power: 2.2, width: 120},
      },
      {
        count: 9,
        title: '거신의 강림',
        description: '12초마다 4초 동안 검 길이와 폭이 {len=1.5배} 커지며, 지속 중 대지 쪼개기 충격파가 8회 적중마다 터져 {atk=300%} 피해를 줍니다.',
        vals: {everyMs: 12000, durationMs: 4000, giantLengthMult: 1.5, giantWidthMult: 1.5, giantHits: 8, power: 3.0},
      },
    ],
  },
  {
    id: 'demolitionist',
    name: '폭파광',
    summary: '폭발 강화 · 연쇄 유폭',
    color: '#fb7185',
    tiers: [2, 4, 6, 9],
    offerWeights: [1.3, 1.45, 1.6],
    effects: [
      {
        count: 2,
        title: '화약 증폭',
        description: '폭발 피해가 {damage=15%} 늘어나고 폭발 {range}가 15% 넓어집니다.',
        vals: {damage: 0.15, radius: 0.15},
      },
      {
        count: 4,
        title: '충격 여파',
        description: '폭발 피해가 {damage=30%}, 폭발 {range}가 30% 늘어나고, 폭발에 맞은 적은 2초 동안 {slow=30%} 느려집니다.',
        vals: {damage: 0.3, radius: 0.3, slow: 0.7, slowMs: 2000},
      },
      {
        count: 6,
        title: '2차 유폭',
        description: '폭발 피해가 {damage=45%}, 폭발 {range}가 45% 늘어나며, 폭발 0.4초 뒤 같은 자리에 55% 위력의 2차 폭발이 터집니다. 폭발에 맞은 적은 30% 확률로 1초 동안 기절합니다(적마다 3초 면역).',
        vals: {damage: 0.45, radius: 0.45, echoDelayMs: 400, echoPowerRatio: 0.55, stunChance: 0.3, stunMs: 1000, stunCooldownMs: 3000},
      },
      {
        count: 9,
        title: '초대형 대폭발',
        description: '폭발 피해가 {damage=60%}, 폭발 {range}가 60% 늘어납니다. 폭발이 12회 일어날 때마다 그 자리에 초대형 3단 폭발이 터져 총 {atk=550%} 피해와 확정 1.5초 기절을 줍니다(적마다 3초 면역).',
        vals: {damage: 0.6, radius: 0.6, count: 12, megaRadius: 300, megaPower: 2.0, megaStages: 3, megaStunMs: 1500, stunCooldownMs: 3000},
      },
    ],
  },
  {
    id: 'pyromancer',
    name: '화염술사',
    summary: '화상 · 과열 불기둥',
    color: '#fb923c',
    tiers: [2, 4, 6, 9],
    offerWeights: [1.28, 1.45, 1.6],
    effects: [
      {
        count: 2,
        title: '화염 증폭',
        description: '화염과 화상 피해가 {damage=15%} 늘어납니다.',
        vals: {fireDamage: 0.15},
      },
      {
        count: 4,
        title: '열기 축적',
        description: '불타는 적이 받는 화염·화상 피해가 1초마다 {def=15%} 늘어납니다(최대 60%).',
        vals: {heatPerSec: 0.15, maxHeat: 0.6},
      },
      {
        count: 6,
        title: '과열',
        description: '열기 축적 속도가 1초마다 +30%로 빨라지고, 최대치에 도달한 적은 과열 상태가 되어 {slow=30%} 느려집니다.',
        vals: {heatPerSec: 0.3, overheatSlow: 0.7},
      },
      {
        count: 9,
        title: '태양 불기둥',
        description: '열기 축적 상한이 +120%로 늘어납니다. 과열 상태인 적에게 4초마다 불기둥이 내리꽂혀 {atk=150%} 화염 피해를 주고, 주변 적을 3초 동안 불태워 매초 {atk=35%} 화상 피해를 줍니다.',
        vals: {maxHeat: 1.2, pillarEveryMs: 4000, pillarRadius: 150, pillarPower: 1.5, pillarBurn: 0.35, pillarBurnMs: 3000},
      },
    ],
  },
  {
    id: 'chronomancer',
    name: '시간술사',
    summary: '재사용 단축 · 시간 왜곡',
    color: '#60a5fa',
    tiers: [2, 4, 6, 9],
    effects: [
      {
        count: 2,
        title: '시간 단축',
        description: '모든 스킬의 재사용 대기시간이 {cd=10%} 감소합니다.',
        vals: {cooldownCut: 0.1},
      },
      {
        count: 4,
        title: '시간 왜곡',
        description: '스킬을 20회 시전할 때마다 4초 동안 시간 왜곡이 발동해 모든 적과 적 투사체가 {slow=30%} 느려집니다.',
        vals: {castsNeeded: 20, durationMs: 4000, enemySlow: 0.7},
      },
      {
        count: 6,
        title: '시간 가속',
        description: '시간 왜곡에 필요한 시전 횟수가 15회로 줄어들고, 시간 왜곡 중 모든 스킬의 재사용 대기시간 회복 속도가 1.5배가 됩니다.',
        vals: {castsNeeded: 15, warpCooldownCut: 0.33},
      },
      {
        count: 9,
        title: '시간 지배',
        description: '시간 왜곡 중에는 적과 적 투사체가 {slow=55%} 느려지고, 나는 {speed=1.3배} 빨라지며 검이 {spin=30%} 빨리 돕니다. 돌입하는 순간 모든 스킬의 남은 {cd}이 절반으로 줄어듭니다.',
        vals: {enemySlow: 0.45, selfMoveBonus: 0.3, selfSpinBonus: 0.3, enterRefund: 0.5},
      },
    ],
  },
  {
    id: 'dominator',
    name: '지배자',
    summary: '군중 제어 · 제압 증폭',
    color: '#a78bfa',
    tiers: [2, 4, 6, 9],
    offerWeights: [1, 1, 1],
    effects: [
      {
        count: 2,
        title: '강한 압박',
        description: '밀쳐내기 강도와 둔화·기절 지속시간이 +20% 증가합니다.',
        vals: {controlBonus: 0.2},
      },
      {
        count: 4,
        title: '제압',
        description: '밀쳐내기 강도와 둔화·기절 지속시간이 40% 늘어나고, 제어 효과에 걸린 적에게 주는 모든 피해가 {damage=20%} 늘어납니다(종료 후 1.5초 유지).',
        vals: {controlBonus: 0.4, bonusDamage: 0.2, lingerMs: 1500},
      },
      {
        count: 6,
        title: '압박 파동',
        description: '제압 상태인 적을 5회 타격할 때마다 중력 파동이 터져 주변 적을 끌어당기고 0.6초 동안 기절시킵니다(적마다 3초 면역).',
        vals: {hitsNeeded: 5, radius: 220, pull: 260, stunMs: 600, stunCooldownMs: 3000},
      },
      {
        count: 9,
        title: '절대 지배',
        description: '밀쳐내기 강도와 둔화·기절 지속시간이 2배가 되고, 제압 추가 피해가 {damage=50%}로 늘어납니다. 12초마다 화면 안 모든 적을 1.5초 동안 속박·기절시키며(보스는 1.5초 동안 {slow=55%} 느려짐) 제압을 강제 발동합니다.',
        vals: {controlBonus: 1.0, bonusDamage: 0.5, everyMs: 12000, stunMs: 1500, bossSlow: 0.45, bossSlowMs: 1500},
      },
    ],
  },
  {
    id: 'resolve',
    name: '불굴',
    summary: '최대 체력 · 철벽 방어',
    color: '#86efac',
    tiers: [2, 4, 6, 9],
    offerWeights: [1, 1, 1],
    effects: [
      {
        count: 2,
        title: '강철 체격',
        description: '최대 체력이 {hp=15%} 늘고 피해를 {guard=8%} 방어합니다.',
        vals: {hpBonus: 0.15, damageCut: 0.08},
      },
      {
        count: 4,
        title: '철벽 충전',
        description: '5초마다 6초 동안 {shield=10%}와 철벽 스택을 1 얻습니다(공격이나 투사체를 막을 때마다 남은 충전 시간이 주기의 20%만큼 줄어듭니다). 5스택에 도달하면 철벽 파동이 터져 주변 적에게 {atk=120%} 피해를 주고 밀쳐냅니다.',
        vals: {intervalMs: 5000, shieldPct: 0.1, shieldMs: 6000, blockRefund: 0.2, stacksNeeded: 5, waveRadius: 230, wavePower: 1.2, wavePush: 750},
      },
      {
        count: 6,
        title: '금강불괴',
        description: '철벽 충전 주기가 4초로 줄어들고 충전마다 {shield=15%}를 얻습니다. 5스택 철벽 파동의 {range}가 넓어지고 피해가 {atk=180%}로 늘어나며 주변 적 투사체를 모두 소멸시킵니다.',
        vals: {intervalMs: 4000, shieldPct: 0.15, waveRadius: 310, wavePower: 1.8, wavePush: 1000},
      },
      {
        count: 9,
        title: '불굴의 요새',
        description: '최대 체력이 {hp=30%} 늘고 피해를 {guard=15%} 방어합니다. 철벽 충전이 3초마다 {shield=20%}로 강화되며, 5스택 철벽 파동 시 3초 동안 무적이 되고 주변 적을 밀쳐내며 {atk=80%} 피해를 주는 황금 충격 고리가 유지됩니다.',
        vals: {hpBonus: 0.3, damageCut: 0.15, intervalMs: 3000, shieldPct: 0.2, waveRadius: 340, wavePower: 1.8, wavePush: 1100, invulnerableMs: 3000, ringRadius: 200, ringPush: 1100, ringPower: 0.8},
      },
    ],
  },
  {
    id: 'immortal',
    name: '불사신',
    summary: '회복 증폭 · 생명 파동',
    color: '#f43f5e',
    tiers: [2, 4, 6, 9],
    offerWeights: [1.12, 1.2, 1.28],
    effects: [
      {
        count: 2,
        title: '생명력 증폭',
        description: '모든 {hp} 회복량이 15% 늘어납니다.',
        vals: {healBonus: 0.15},
      },
      {
        count: 4,
        title: '넘치는 생명',
        description: '누적 {hp} 회복량(초과 회복 포함)이 최대 {hp=15%}에 도달할 때마다 생명 파동이 터져 주변 적에게 {atk=90%} 피해를 줍니다.',
        vals: {thresholdPct: 0.15, radius: 220, power: 0.9},
      },
      {
        count: 6,
        title: '생명의 샘',
        description: '생명 파동의 {range}가 넓어지고 피해가 {atk=130%}로 늘어나며, 파동에 맞은 적은 2초 동안 {slow=30%} 느려집니다.',
        vals: {radius: 300, power: 1.3, slow: 0.7, slowMs: 2000},
      },
      {
        count: 9,
        title: '불사의 심장',
        description: '모든 {hp} 회복량이 30% 늘어납니다. 생명 파동이 터질 때마다 4초 동안 {shield=15%}를 얻고, {atk=160%} 파동이 2연속으로 넓게 퍼지며 준 피해의 12%만큼 {hp}을 회복합니다.',
        vals: {healBonus: 0.3, shieldPct: 0.15, shieldMs: 4000, radius: 360, power: 1.6, secondDelayMs: 300, lifesteal: 0.12},
      },
    ],
  },
  {
    id: 'gambler',
    name: '도박사',
    summary: '운 상승 · 증강 도박 · 주사위',
    color: '#38bdf8',
    tiers: [2, 4, 6, 9],
    effects: [
      {
        count: 2,
        title: '행운의 시작',
        description: '운이 10% 좋아집니다!',
        vals: {luck: 0.1},
      },
      {
        count: 4,
        title: '승부사의 패',
        description: '운이 15% 좋아집니다! 증강 선택 시 카드 선택지가 1장 늘어납니다.',
        vals: {luck: 0.15, extraChoices: 1},
      },
      {
        count: 6,
        title: '황금 판돈',
        description: '운이 20% 좋아집니다! 확률 발동과 적 처치 시 20% 확률로 경험치 결정이 추가로 떨어지며, 증강 선택마다 각 카드를 한 번 더 다시 뽑을 수 있습니다.',
        vals: {luck: 0.2, extraReroll: 1, dropChance: 0.2, dropXp: 6},
      },
      {
        count: 9,
        title: '운명의 주사위',
        description: '운이 30% 좋아집니다! 15초마다 거대한 운명의 주사위를 굴려 5초 동안 눈(1~6)에 따른 잭팟 효과를 얻습니다.',
        vals: {luck: 0.3, diceIntervalMs: 15000, diceDurationMs: 5000},
      },
    ],
  },
  {
    id: 'toy',
    name: '장난감',
    summary: '장난감 상자 · 기믹 소환',
    color: '#f472b6',
    tiers: [2, 4, 6, 9],
    offerWeights: [2.05, 2.5, 3],
    effects: [
      {
        count: 2,
        title: '태엽 감기',
        description: '{speed=10%} 빨라지고 검이 {spin=10%} 빨리 돕니다.',
        vals: {movement: 0.1, spin: 0.1},
      },
      {
        count: 4,
        title: '장난감 상자',
        description: '10초마다 장난감 상자가 열려 점프대·미니 팽이·폭죽 상자 중 하나를 소환하고, 4초 동안 적중 시 주변에 {atk=65%} 장난감 충격파를 일으킵니다.',
        vals: {intervalMs: 10000, durationMs: 4000, summonCount: 1, bouncePower: 0.65, bounceRadius: 150},
      },
      {
        count: 6,
        title: '더블 장난감',
        description: '9초마다 장난감 상자가 2종을 동시에 소환하며, 장난감 기믹의 피해와 {range}가 커지고 4.5초 동안 장난감 충격파가 {atk=95%} 피해를 줍니다.',
        vals: {intervalMs: 9000, durationMs: 4500, summonCount: 2, bouncePower: 0.95, bounceRadius: 190},
      },
      {
        count: 9,
        title: '놀이공원 개장',
        description: '장난감 상자 {cd}이 7초로 줄어들어 3종을 모두 소환하고 장난감 충격파 피해가 {atk=125%}로 늘어납니다. 4초 동안 주변 적을 끌어당기는 회전목마 오라가 펼쳐집니다.',
        vals: {intervalMs: 7000, durationMs: 4000, summonCount: 3, carouselRadius: 260, carouselPull: 340, bouncePower: 1.25},
      },
    ],
  },
  {
    id: 'anomaly',
    name: '변칙',
    summary: '회피 · 글리치 잔상 · 현실 오류',
    color: '#a855f7',
    tiers: [2, 4, 6, 9],
    offerWeights: [2.05, 2.5, 3],
    effects: [
      {
        count: 2,
        title: '오차 회피',
        description: '회피율이 10% 오르고 주는 피해가 {damage=10%} 늘어납니다.',
        vals: {dodge: 0.1, damage: 0.1},
      },
      {
        count: 4,
        title: '글리치 잔상',
        description: '6초마다 직전 검 궤적이나 스킬의 글리치 잔상이 0.8초 뒤 50% 위력으로 한 번 더 발동합니다.',
        vals: {intervalMs: 6000, delayMs: 800, echoPower: 0.5},
      },
      {
        count: 6,
        title: '데이터 축소',
        description: '회피율이 20% 오르고, 글리치가 발동하면 주변 적이 3초 동안 30% 작아지며 받는 피해가 {def=25%} 늘어납니다.',
        vals: {dodge: 0.2, shrinkScale: 0.7, shrinkMs: 3000, vulnBonus: 0.25, shrinkRadius: 340},
      },
      {
        count: 9,
        title: '현실 글리치',
        description: '회피율이 30% 오르고, 글리치 잔상이 4초마다 80% 위력으로 나타나며, 축소된 적이 받는 피해가 {def=40%} 늘어납니다. 12초마다 4초 동안 현실 글리치가 일어나 적의 움직임·중력·크기가 뒤틀리고, 피아식별 오류로 적들끼리 부딪혀 {atk=50%} 피해를 입습니다.',
        vals: {dodge: 0.3, intervalMs: 4000, echoPower: 0.8, vulnBonus: 0.4, realityEveryMs: 12000, realityDurationMs: 4000, infightPower: 0.5},
      },
    ],
  },
  {
    id: 'cartoon',
    name: '만화경',
    summary: '밀쳐내기 · 모루 · 만화 피버',
    color: '#fb923c',
    tiers: [2, 4, 6, 9],
    offerWeights: [2.4, 3, 3.6],
    effects: [
      {
        count: 2,
        title: '과장된 타격',
        description: '밀쳐내기 강도가 15%, 검 피해가 {sword=10%} 늘어납니다.',
        vals: {knockback: 0.15, swordDamage: 0.1},
      },
      {
        count: 4,
        title: '거대 모루',
        description: '15회 적중마다 대상 머리 위에 거대한 모루가 떨어져 {atk=200%} 피해를 주고 2초 동안 기절시킵니다(보스는 2초 동안 {slow=45%} 느려짐).',
        vals: {hits: 15, anvilPower: 2.0, stunMs: 2000, bossSlowMs: 2000},
      },
      {
        count: 6,
        title: '만화 충돌',
        description: '밀쳐내기 강도가 50% 늘어납니다. 모루가 착지하면 주변에 {atk=55%} 충격파가 퍼져 밀쳐내고, 밀려난 적이 벽이나 다른 적과 부딪히면 {atk=100%} 2차 만화 폭발이 일어나 1.5초 동안 {slow=35%} 느려집니다.',
        vals: {knockback: 0.5, aoeRadius: 175, aoePower: 0.55, aoePush: 720, crashRadius: 140, crashPower: 1.0, crashSlow: 0.65, crashSlowMs: 1500},
      },
      {
        count: 9,
        title: '만화 피버',
        description: '20초마다 3.5초 동안 만화 피버가 발동해 접촉 피해를 받지 않고 부딪힌 적을 강하게 튕겨내며 이동 경로에 폭죽과 모루가 떨어집니다.',
        vals: {feverEveryMs: 20000, feverDurationMs: 3500, feverPush: 1100, feverDropMs: 450},
      },
    ],
  },
  {
    id: 'stacking',
    name: '축적',
    summary: '스택 가속 · 상한 확장',
    color: '#22c55e',
    tiers: [2, 4, 6, 9],
    offerWeights: [1.14, 1.24, 1.34],
    effects: [
      {
        count: 2,
        title: '빠른 축적',
        description: '모든 증강의 스택이 15% 더 빨리 쌓입니다.',
        vals: {rate: 0.15},
      },
      {
        count: 4,
        title: '가속 축적',
        description: '모든 증강의 스택이 30% 더 빨리 쌓입니다.',
        vals: {rate: 0.3},
      },
      {
        count: 6,
        title: '한계 돌파',
        description: '모든 증강의 스택이 50% 더 빨리 쌓이고, 스택 최대 상한이 1.3배가 됩니다.',
        vals: {rate: 0.5, capMult: 1.3},
      },
      {
        count: 9,
        title: '만개한 축적',
        description: '모든 증강의 스택이 100% 더 빨리 쌓이고, 스택 최대 상한이 2배가 되며 최대치에 도달한 증강 1개당 전체 피해가 {damage=5%} 늘어납니다.',
        vals: {rate: 1.0, capMult: 2.0, fullBonusPerAug: 0.05},
      },
    ],
  },
];

const SYNERGY_MAP = {};
SYNERGIES.forEach(function(s) { SYNERGY_MAP[s.id] = s; });

const SYNERGY_TAGS = {
  swordWind: [
    'voidSlash', 'comboThrustBoomerang', 'endlessCombo', 'mirrorRoom', 'spinBoomerang',
    'energyRelease', 'waveShot', 'clockHands', 'galeResonance', 'reverseWindBlade',
    'retreatGust', 'stormTrail', 'crescent', 'giantCritWave', 'igniteFlameWave',
    'centrifugalThrow', 'returningFlames', 'phoenix', 'twinResonanceWave', 'turretSupportFire',
    'wallBladeVolley', 'parryVortexBlade', 'decoyEchoPuppet', 'veilBladeBarrage', 'iaidoSpiritBomb',
  ].join(' '),

  crit: [
    'decisiveHit', 'criticalOpening', 'bleedingEdge', 'critHarvest', 'bloodPrice', 'critEdge', 'keenEye', 'heavyCrit',
    'critTip', 'critThrust', 'critHeal', 'critChain', 'critExecute', 'critShock', 'critBurst', 'critLord',
    'critConversion', 'relentless', 'resonanceSatellite', 'overCrit', 'critStreak', 'critChainBlast', 'superCrit', 'exhaustCritPunish',
    'veilCritEdge', 'critLotto', 'critJackpot', 'weakSpot', 'rapierForm', 'shadowTwinBlade', 'critRhythmCross', 'jackpotOverdrive',
    'persistentAim', 'eraOfCross', 'tipMastery', 'reverseCrit', 'needleCritVolley', 'parryCritCounter', 'decoyCritBait', 'bloodFuelCritFrenzy',
    'accelCritSpin', 'twinCritSync', 'giantCritWave', 'igniteScorchCrit', 'ghostCritAmbush', 'healCritBlessing',
  ].join(' '),

  swordResonance: [
    'ironOrbit', 'doubleEdge', 'frenzy', 'extraBlade', 'guardians', 'mirrorSatellite', 'guardSword', 'endlessScabbard',
    'fixedSatellite', 'chaseSatellite', 'resonanceSatellite', 'splitFragments', 'allSwords', 'splitClones', 'reverseTwin', 'planetSystem',
    'spaceDefense', 'swordChorus', 'bladeCloneBug', 'diceSword', 'splitSword', 'xW01', 'xR01', 'nebula',
    'kingsMarch', 'rainbowKing', 'fanSpread', 'shurikenForm', 'crossHolyBlades', 'trinityBlades', 'constellationLink', 'shieldSatellite',
    'accelSatellite', 'bladeResonance', 'lingeringTwin', 'twinOrbitDetour', 'growingTwinBlades', 'bladeDanceCycle', 'houndTwinBlade', 'myriadBladeDance',
    'bladeCorridor', 'vitalSplit', 'triBladeFormation', 'ghostSpectralBlades', 'healRadiantBlades', 'bloodFuelCrimsonBlades', 'veilOrbitBlades', 'reverseDualEdge',
    'comboAccelTwin', 'twinLongEdge', 'twinBladeParry',
  ].join(' '),

  summoner: [
    'decoyIronStuffing', 'decoyRecycle', 'decoyThorns', 'decoyBackstab', 'decoyWideTaunt', 'ghostPhantomClone', 'decoyBladeSpin', 'decoyFireworks',
    'decoyCritBait', 'decoySoulLink', 'comboDecoyBlink', 'bloodFuelVampOrb', 'turretOverclock', 'decoyBulletSponge', 'decoyVortexDoll', 'decoyEchoPuppet',
    'ghostPhantomLord', 'decoyMarchingGolem', 'decoyMatryoshka', 'wallResonancePulse', 'twinBladeParry', 'twinResonanceWave', 'comboTwinCross', 'ghostSpectralBlades',
    'bloodFuelCrimsonBlades', 'healRadiantBlades', 'veilOrbitBlades', 'veilBladeBarrage', 'turretTwin', 'turretCommand', 'mirrorDash', 'orb',
    'orbPrism', 'orbVolley', 'mirrorWorld', 'cloneMastery', 'allyConvert', 'anomalyTamer', 'miniBossFriend', 'copyPaste',
    'dogWalk', 'bombCourier', 'scarecrowParty', 'hornetNest', 'wispEscort', 'endlessTurret', 'turretLegion', 'turretRebellion',
    'decoyLegion', 'trojanHorse', 'workshopHeart', 'shadowCloneBlade', 'turretGate', 'miniShield', 'tauntFlag', 'giantCactus',
    'miniMe', 'dashSquad', 'catSpirit', 'eraOfTurret', 'allyStake', 'comboDecoyTurret', 'warBanner', 'shadowTrap',
    'invulnBell', 'mineDefuser',
  ].join(' '),

  spinManiac: [
    'veilSwiftOrbit', 'giantSwing', 'twinSwiftStep', 'ghostPhaseSpin', 'bloodFuelRush', 'healDurationExtend', 'exhaustSiphonSpeed', 'accelShieldSpin',
    'accelOverheat', 'igniteFlameWave', 'decoySoulLink', 'bloodFuelBerserk', 'healOverhealFury', 'veilOverloadSpin', 'accelPhantomOrbit', 'bloodFuelPerpetualEngine',
    'veilCitadelStorm', 'lightWrist', 'overloadSpin', 'spin', 'top', 'bloodlust', 'quickStart', 'recoilSpin',
    'gearShift', 'twinOrbit', 'accelPedal', 'allRoundSlash', 'crescentOrbit', 'refluxBlade', 'shortBlade', 'disarm',
    'fanBlade', 'speedrunMode', 'bladeTempest', 'fidgetSpinner', 'clockHands', 'merryGoRound', 'voidSlash', 'chainsawMode',
    'nunchuckSpin', 'pendulumArc', 'spiralDrill', 'elasticHinge', 'scissorCut', 'metronomeBlade', 'angleLockSpin', 'accelSatellite',
    'reverseOrbit', 'windupClockBlade', 'sonicSword', 'spinBoomerang', 'circleMove', 'orbitMove', 'hitAccel', 'energyDrink',
    'bladeCorridor', 'spinInertia', 'mainspring', 'whirlwindSaw', 'reverseRebound', 'igniteQuickSpark',
  ].join(' '),

  speedDemon: [
    'veilSwiftOrbit', 'twinSwiftStep', 'igniteQuickSpark', 'ghostPhaseSpin', 'bloodFuelRush', 'iaidoQuickDraw', 'ghostBreath', 'decoySwiftEscape',
    'exhaustSiphonSpeed', 'reverseMomentum', 'accelCritSpin', 'ghostSlipstream', 'comboGhostBlink', 'igniteFireTrail', 'ghostAfterimageNova', 'lightWrist',
    'fleet', 'momentum', 'pursuit', 'pursuitDash', 'nearMiss', 'sharpTurn', 'rubberBlade', 'antBody',
    'bodyBashKing', 'speedrunMode', 'meteorStep', 'runawayTrain', 'speedSwitch', 'xD02', 'highwayDash', 'blinkPinball',
    'ghostRampage', 'chainRush', 'portal', 'spiralDrill', 'enrageReversal', 'staticCharge', 'jumpPad', 'warBanner',
    'hitAccel', 'energyDrink', 'parryStride', 'giantSwing', 'sprintSpin', 'secondDawn', 'ghostPhantomLord',
  ].join(' '),

  titan: [
    'veilLongBlade', 'igniteLongFlame', 'turretWideBlade', 'healVitalEdge', 'giantCrushSlow', 'bloodFuelBleedEdge', 'giantProjectileCleave', 'giantVitality',
    'accelCentrifugalReach', 'comboGiantParry', 'exhaustPowerTheft', 'giantSwing', 'cyclone', 'length', 'duration', 'runner',
    'knockback', 'firstBeat', 'colossus', 'titanForm', 'offsetOrbit', 'ellipseSlash', 'twinOrbit', 'crescentOrbit',
    'handleStrike', 'bladeExtend', 'reversedSize', 'mercuryBlade', 'bladeHone', 'maceTip', 'giantSatellite', 'disarm',
    'screenSword', 'mirrorGiant', 'giantEvolution', 'invisibleGiantBlade', 'swordChorus', 'snowballSword', 'wallPassage', 'xW01',
    'fortress', 'rpsSword', 'weaponThief', 'rapierForm', 'whipBlade', 'halfGreatsword', 'antennaBlade', 'shotAbsorbBlade',
    'bloodSword', 'legendarySword', 'giantPad', 'fixedGiantBlade', 'doubleOrNothing', 'mountainSplitter', 'bossTransform', 'giantSlayerBlade',
    'bladeCorridor', 'twinLongEdge',
  ].join(' '),

  demolitionist: [
    'corpseBomb', 'critBurst', 'chainReaction', 'frictionHeat', 'tipBlast', 'critChainBlast', 'collapse', 'shotBurst',
    'bombMania', 'meteorFall', 'tauntFlag', 'nukeChain', 'selfDestruct', 'fireworkBlade', 'aoeAbsorb', 'meteorStep',
    'spaceSlash', 'bombCourier', 'xQ10', 'xD04', 'accelBurst', 'twinCrossBlast', 'meteorSlam', 'heatLeft',
    'doom', 'turretWell', 'gravityWell', 'emberBloom', 'devourerStar', 'dawnForge', 'suicideSatellite', 'bladeResonance',
    'mineDefuser', 'overloadReact', 'meltReact', 'triElementBlast', 'explosiveBarrel', 'crossBurst', 'cannonCorpse', 'criticalMass',
    'doomReserve', 'harvestFestival', 'damagePiggyBank', 'fallingSlamBlades', 'thermalShock', 'sonicBlast',
  ].join(' '),

  pyromancer: [
    'igniteAshGuard', 'igniteCinderRefund', 'accelOverheat', 'crossSearingX', 'igniteScorchCrit', 'igniteFlameWave', 'igniteStackingBurn', 'igniteCauterize',
    'decoyFireworks', 'comboSlamIgnite', 'ignitePyreExecute', 'igniteSupernova', 'igniteLongFlame', 'igniteQuickSpark', 'wildfire', 'frictionHeat',
    'soulFlame', 'emberSpread', 'stackBlast', 'elementalist', 'wispEscort', 'dragonBreath', 'igniteSpread', 'xW08',
    'xF04', 'igniteBurst', 'dashFlame', 'earthSplitIaido', 'kindling', 'phoenix', 'emberBloom', 'meteorFall',
    'overloadReact', 'meltReact', 'triElementBlast', 'campfire', 'igniteFireTrail', 'igniteSolarBlade', 'comboIgniteFuel', 'returningFlames',
    'thermalShock',
  ].join(' '),

  chronomancer: [
    'iaidoSheathGuard', 'wallShelter', 'crossBloodSip', 'decoyRecycle', 'reverseMomentum', 'needleCritVolley', 'twinCritSync', 'igniteCinderRefund',
    'ghostReapCd', 'bloodFuelSiphonCd', 'healKillRefund', 'exhaustShatterCd', 'veilHitRefund', 'ghostSlipstream', 'comboGhostBlink', 'comboBloodFuelBlink',
    'comboHealBlink', 'comboExhaustBlink', 'parryVortexBlade', 'haste', 'chrono', 'perpetual', 'manaLoop', 'doubleCast',
    'warLord', 'skillEcho', 'singleFocus', 'timeStop', 'wizard', 'skillCopy', 'cooldownDecor', 'volleyCast',
    'accelZone', 'turnEconomy', 'echoArt', 'fourBreaths', 'timeGarden', 'timeSplitter', 'endlessDance', 'execute',
    'gemcutter', 'smiteExecute', 'xQ03', 'xD03', 'boomerangCatch', 'reverseChainReset', 'skillEchoMark', 'skillCopier',
    'elitePredator', 'accelLink', 'chain', 'dashRefund', 'slamEcho', 'frozenGarden', 'sereneYard', 'speedSwitch',
    'healAutoTrigger', 'bloodFuelEmergencyTransfusion', 'veilAutoAegis', 'comboAccelCross', 'reverseEcho', 'rethrust',
  ].join(' '),

  dominator: [
    'needleFrostTip', 'crossWideCut', 'giantCrushSlow', 'healCleansingPulse', 'twinLongEdge', 'exhaustWideWave', 'exhaustDullShots', 'ghostChillPass',
    'decoyBackstab', 'decoyWideTaunt', 'exhaustShatterCd', 'veilChillRim', 'comboThrustWall', 'crossGravitySnap', 'igniteStackingBurn', 'healSanctuaryTrail',
    'exhaustCritPunish', 'exhaustWitherDot', 'exhaustWeightCrush', 'giantSeismicHits', 'comboGiantParry', 'slamShatterWave', 'healVitalGrowth', 'exhaustPowerTheft',
    'exhaustChainCollapse', 'comboExhaustBlink', 'veilShatterStun', 'comboIaidoSaw', 'ghostHauntMark', 'decoyVortexDoll', 'bloodFuelCrimsonBlades', 'bloodFuelBloodBoil',
    'healRadiantBlades', 'exhaustFragile', 'knockback', 'untouchable', 'critShock', 'smiteStun', 'shardMail', 'sharpTip',
    'handleStrike', 'maceTip', 'chainCollision', 'chainKnock', 'collapse', 'collisionRebound', 'levelShock', 'gravityFlip',
    'blackHoleTip', 'lilliput', 'resonanceBell', 'gravityToy', 'knockbackBilliards', 'godParry', 'fearGaze', 'iceSlide',
    'wallIntercept', 'xQ05', 'xQ10', 'reverseKnockStun', 'endlessFreeze', 'escape', 'gravityWell', 'timeStop',
    'magneticSword', 'bossStagger', 'bewildered', 'absoluteZero', 'wallRebound', 'shadowTrap', 'boomerangDrag', 'decoyTurret',
    'hammerThrow', 'yoyoEnemy', 'turretWell', 'wallPinStun', 'billiardKnockback', 'dizzyVortex', 'enemyInfighting', 'goblinClub',
    'stakePin', 'slamLaunch',
  ].join(' '),

  resolve: [
    'veilThickLayer', 'ghostBreath', 'healInstantBurst', 'twinCrossGuard', 'ghostWispBarrier', 'parryRecovery', 'decoyIronStuffing', 'decoySwiftEscape',
    'bloodFuelThickSkin', 'healCrisisBoost', 'veilMendFinish', 'iaidoSheathGuard', 'wallShelter', 'slamBastion', 'igniteAshGuard', 'turretWard',
    'exhaustDullShots', 'parryWeakPoint', 'giantProjectileCleave', 'accelShieldSpin', 'decoyThorns', 'bloodFuelOverfill', 'veilChillRim', 'comboReverseParry',
    'ghostPhaseDodge', 'decoySoulLink', 'bloodFuelVampOrb', 'healRadiantNova', 'healBulletPurge', 'exhaustShieldSteal', 'veilCritEdge', 'veilShotClear',
    'veilRetaliateWave', 'veilOverloadSpin', 'comboBladeVeilBlink', 'parryVortexBlade', 'igniteFireTrail', 'ghostSpectralBlades', 'ghostAfterimageNova', 'thrustLanceClear',
    'wallMirrorReflect', 'comboGiantParry', 'slamShatterWave', 'healVitalGrowth', 'exhaustPowerTheft', 'twinBladeParry', 'ironOrbit', 'armor',
    'riposte', 'spoils', 'thorns', 'untouchable', 'orb', 'thornBastion', 'brink', 'hardShell',
    'guardSword', 'overhealShield', 'damageSpread', 'bloodShield', 'guardianAura', 'collisionRebound', 'miniShield', 'duelArena',
    'eraserSword', 'spaceDefense', 'dimShield', 'allIn', 'swordWallPrison', 'parryPro', 'barrierReflector', 'frostMail',
    'sheath', 'toughen', 'thornCloak', 'sanctuary', 'fortress', 'magicalGirl', 'shieldSatellite', 'invulnBell',
    'fillGap', 'bluffGuard', 'colossus', 'heavySteps', 'ironStance', 'parryDance', 'parryExtend', 'magnetTip',
    'underUmbrella', 'windbreakSpin', 'brinkRoar', 'fixedGiantBlade',
  ].join(' '),

  immortal: [
    'healInstantBurst', 'healDurationExtend', 'parryRecovery', 'bloodFuelFreshStart', 'healCrisisBoost', 'veilMendFinish', 'crossBloodSip', 'decoyRecycle',
    'bloodFuelOverfill', 'healKillRefund', 'exhaustDrainTouch', 'giantVitality', 'igniteCauterize', 'ghostSoulSiphon', 'bloodFuelCritFrenzy', 'bloodFuelExtendKill',
    'bloodFuelCrimsonWave', 'comboBloodFuelBlink', 'healCritBlessing', 'healOverhealFury', 'healSanctuaryTrail', 'comboHealBlink', 'vampire', 'breather',
    'immortal', 'critHeal', 'brink', 'vampLord', 'elitePredator', 'bossLoot', 'preyMark', 'overhealShield',
    'quickAid', 'healReflect', 'xF07', 'bloodFuelOverdrive', 'bloodSeal', 'tidy', 'scarCollector', 'healToHarm',
    'sanctuary', 'timeShell', 'lifeAnchor', 'oath', 'causalKnot', 'dawnForge', 'timeLoop', 'monsterPacman',
    'treasureMap', 'bloodAltar', 'campfire', 'phoenixFeather', 'guardianSpirit', 'kingOfBrink', 'bloodFuelCrimsonLord', 'bloodFuelPerpetualEngine',
    'healAutoTrigger', 'healImmortalDawn', 'healEternalSpring', 'bloodFuelEmergencyTransfusion', 'ghostAutoPhase', 'overflowingCup',
  ].join(' '),

  gambler: [
    'gamblerSword', 'singleFocus', 'dice', 'fateScale', 'doomRoulette', 'blindRoulette', 'fateFloorRoulette', 'augmentCopier', 'gamblerChest', 'rpsSword',
    'fireworkBlade', 'mysteryBoxAddict', 'critLotto', 'critJackpot', 'diceSword', 'xpGamble', 'allOrNothing', 'randomAugmentTrial',
    'skillRoulette', 'riskyGamble', 'spellSwapper', 'buffRoulette', 'bloodLottery', 'fateCoin', 'chaosBlade', 'scratchTicket',
    'doubleOrNothing', 'wildBoomerang', 'slotMachine', 'goldenCoinFlip', 'cursedDice', 'highRoller', 'wildCardSpell', 'casinoRoyale',
    'jackpotOverdrive', 'mysteryTicket', 'luckyReroll', 'augmentReforge', 'blackMarketBundle', 'prismaticPouch', 'silverAlchemy', 'gamblerChoice',
    'goldenSack', 'forbiddenBox', 'tableFlip', 'extraOfferSlots',
  ].join(' '),

  toy: [
    'rpsSword', 'fireworkBlade', 'gravityToy', 'top', 'fidgetSpinner', 'merryGoRound', 'jumpPad', 'giantPad',
    'iceSlide', 'ringMiniGame', 'floorDrawing', 'bowlingBall', 'blinkPinball', 'boomerangPingPong', 'knockbackBilliards', 'deathDomino',
    'sawSkate', 'discoBall', 'windupClockBlade', 'metronomeBlade', 'trojanHorse', 'workshopHeart', 'snowmanRoll', 'rubberBlade',
    'treasureMap', 'hammerThrow', 'yoyoEnemy', 'diceSword', 'gamblerChest', 'mysteryBoxAddict', 'vendingMachine', 'scarecrowParty',
    'invulnBell', 'decoyMatryoshka',
  ].join(' '),

  anomaly: [
    'bossOnePlusOne', 'eraserSword', 'bladeCloneBug', 'copyPaste', 'invertedControls', 'speedSwitch', 'monsterPacman', 'pacifistCounter',
    'bossTransform', 'miniBoss', 'enemyShrinker', 'lilliput', 'brobdingnag', 'antBody', 'invisibleGiantBlade', 'bladeWalk',
    'screenSword', 'mirrorGiant', 'zeroGravitySpin', 'turretRebellion', 'allSwords', 'planetSystem', 'anomalyTamer', 'anomalyDevour',
    'elasticHinge', 'glassCannon', 'debt', 'skillCopier', 'mirrorSatellite', 'glassCannonApex', 'oneShotDuel', 'phaseError',
    'glitchStep', 'codeEcho', 'glitchClone', 'frameSkip',
  ].join(' '),

  cartoon: [
    'vendingMachine', 'rainbowKing', 'fanBlade', 'chainsawMode', 'laserPointer', 'antennaBlade', 'clockHands', 'energyDrink',
    'damagePiggyBank', 'anvilDrop', 'giantBoulder', 'ufoAbduct', 'catPunch', 'catSpirit', 'dogWalk', 'hornetNest',
    'wormMarch', 'giantCactus', 'magicalGirl', 'iaidoSpiritBomb', 'elasticArm', 'spaceDefense', 'miniBossFriend', 'miniMe',
    'ghostFleet', 'bombCourier', 'scarecrowParty', 'goblinClub', 'magnetMan', 'rainbowPrismBlade', 'hammerThrow', 'bossPunch',
    'runawayTrain', 'monsterPacman',
  ].join(' '),

  stacking: [
    'fidgetSpinner', 'snowballSword', 'eraserSword', 'enemyShrinker', 'antennaBlade', 'damagePiggyBank', 'bloodlust', 'spoils',
    'accelPedal', 'bladeExtend', 'bladeHone', 'isolation', 'sustainedFire', 'bossPunch', 'giantEvolution', 'damageCompound',
    'delayStamp', 'shotAbsorbBlade', 'zigzagRun', 'circleMove', 'bloodFuelOverdrive', 'growingTwinBlades', 'returnStrike', 'embeddedNeedles',
    'sawBleed', 'parryRage', 'parryPayback', 'parryPro', 'dawnForge', 'wallBank', 'accelBurst', 'overhealShield',
    'persistentAim', 'risingFervor', 'veilCounterDischarge', 'turretOverclock', 'healVitalGrowth', 'veilOverloadSpin', 'healOverhealFury', 'decoyBulletSponge',
    'mainspring', 'accelOverload', 'gearTeeth', 'sawArmorShred', 'giantVitality', 'giantProjectileCleave', 'ghostPhaseDodge', 'igniteStackingBurn',
    'shockAbsorb', 'angleLockSpin', 'goldenAge', 'parryWhiffWave',
  ].join(' '),

};

const AUGMENT_SYNERGIES = Object.create(null);
SYNERGIES.forEach(function(s) {
  const raw = SYNERGY_TAGS[s.id];
  if (!raw) return;
  const ids = raw.trim().split(/\s+/);
  for (let i = 0; i < ids.length; i++) {
    const id = ids[i];
    if (!id) continue;
    if (!AUGMENT_SYNERGIES[id]) AUGMENT_SYNERGIES[id] = [];
    if (AUGMENT_SYNERGIES[id].indexOf(s.id) < 0) {
      AUGMENT_SYNERGIES[id].push(s.id);
    }
  }
});

function synergiesOf(augmentId) {
  const list = AUGMENT_SYNERGIES[augmentId];
  return list ? list.slice() : [];
}

function synergyCounts(owned) {
  const counts = {};
  for (let i = 0; i < SYNERGIES.length; i++) {
    counts[SYNERGIES[i].id] = 0;
  }
  if (!Array.isArray(owned) || !owned.length) return counts;
  const seen = Object.create(null);
  for (let i = 0; i < owned.length; i++) {
    const id = owned[i];
    if (!id || seen[id]) continue;
    seen[id] = true;
    const list = AUGMENT_SYNERGIES[id];
    if (!list) continue;
    for (let j = 0; j < list.length; j++) {
      counts[list[j]] += 1;
    }
  }
  return counts;
}

function tierForCount(synergy, count) {
  let active = 0;
  const tiers = synergy ? synergy.tiers : [];
  for (let i = 0; i < tiers.length; i++) {
    if (count >= tiers[i]) active = tiers[i];
  }
  return active;
}

function synergyTier(owned, synergyId) {
  const synergy = SYNERGY_MAP[synergyId];
  if (!synergy) return 0;
  const counts = synergyCounts(owned);
  return tierForCount(synergy, counts[synergyId] || 0);
}

function activeSynergies(owned) {
  const counts = synergyCounts(owned);
  const list = [];
  for (let i = 0; i < SYNERGIES.length; i++) {
    const synergy = SYNERGIES[i];
    const count = counts[synergy.id] || 0;
    if (count <= 0) continue;
    const tier = tierForCount(synergy, count);
    let nextTier = null;
    for (let j = 0; j < synergy.tiers.length; j++) {
      if (synergy.tiers[j] > count) {
        nextTier = synergy.tiers[j];
        break;
      }
    }
    list.push({synergy: synergy, count: count, tier: tier, nextTier: nextTier});
  }
  list.sort(function(a, b) {
    if (b.tier !== a.tier) return b.tier - a.tier;
    if (b.count !== a.count) return b.count - a.count;
    return 0;
  });
  return list;
}

const DEFAULT_OFFER_WEIGHTS = [1.2, 1.35, 1.45];

// offerWeights is tuned per synergy so a focused player reaches the final tier at the 4th boss
// about half the time (tools/synergy-sim). Values below 1 do nothing: multi-tag cards take the max.
function weightForCount(count, tiers, weights) {
  const t = tiers || [2, 4, 6, 9];
  const w = weights || DEFAULT_OFFER_WEIGHTS;
  if (count >= t[t.length - 1]) return 1;
  for (let i = t.length - 2; i >= 0; i--) {
    if (count >= t[i]) return w[i] || 1;
  }
  return 1;
}

function synergyOfferWeight(owned, augmentId, precomputedCounts) {
  const list = AUGMENT_SYNERGIES[augmentId];
  if (!list || !list.length) return 1;
  const counts = precomputedCounts || synergyCounts(owned);
  let best = 1;
  for (let i = 0; i < list.length; i++) {
    const syn = SYNERGY_MAP[list[i]];
    const w = weightForCount(counts[list[i]] || 0, syn && syn.tiers, syn && syn.offerWeights);
    if (w > best) best = w;
  }
  return best;
}

module.exports = {
  SYNERGIES: SYNERGIES,
  SYNERGY_MAP: SYNERGY_MAP,
  SYNERGY_TAGS: SYNERGY_TAGS,
  synergiesOf: synergiesOf,
  synergyCounts: synergyCounts,
  synergyTier: synergyTier,
  activeSynergies: activeSynergies,
  synergyOfferWeight: synergyOfferWeight,
  weightForCount: weightForCount,
};
