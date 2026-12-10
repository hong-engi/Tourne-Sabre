// Boss (8) and Elite (24) animation timelines derived directly from
// frontend/src/enemyMotion.js and frontend/src/drawVariants.js.
// Keep this table in sync whenever enemyMotion.js or enemySheetArt.js changes.

const WALK_SEQ = [0, 1, 2, 1];
const LOOP_6_SEQ = [0, 1, 2, 3, 4, 5];
const LOOP_4_SEQ = [0, 1, 2, 3];

function loopAnim(action, trigger, sheet, sequence, frameMs, note) {
  const out = {
    action,
    trigger,
    sheet,
    mode: 'loop',
    sequence,
    frame_ms: frameMs,
    cycle_ms: sequence.length * frameMs,
  };
  if (note) out.note = note;
  return out;
}

function holdAnim(action, trigger, sheet, frame, note) {
  const out = {
    action,
    trigger,
    sheet,
    mode: 'hold',
    frame,
  };
  if (note) out.note = note;
  return out;
}

function timelineAnim(action, trigger, sheet, mode, steps, note) {
  const out = {
    action,
    trigger,
    sheet,
    mode,
    steps,
  };
  if (note) out.note = note;
  return out;
}

function evenSteps(frames, totalMs) {
  const stepMs = Math.round(totalMs / frames);
  return Array.from({ length: frames }, (_, i) => {
    const from = i * stepMs;
    const to = i === frames - 1 ? totalMs : (i + 1) * stepMs;
    return { frame: i, from_ms: from, to_ms: to, duration_ms: to - from };
  });
}

// Extra sheet keys that belong to a boss/elite character.
const CHARACTER_EXTRA_SHEETS = {
  // Bosses
  swordsaint: ['swordsaintCastThrust', 'swordsaintFanSlam', 'swordsaintRainbowDash'],
  forge: ['forgeCoreCannon', 'forgeSteamCharge', 'forgeCoreVent'],
  rootcrown: ['rootcrownExposed', 'rootcrownRootCast', 'rootcrownSeedSpawn'],
  gatekeeper: [
    'gatekeeperMace',
    'gatekeeperB',
    'gatekeeperBMace',
    'gatekeeperMaceSlam',
    'gatekeeperShieldRush',
    'gatekeeperBMaceSlam',
    'gatekeeperBShieldRush',
  ],
  maestro: ['maestroConduct', 'maestroEncore'],
  stormray: ['stormrayFlyLoop', 'stormrayGlideFeathers', 'stormrayDiveSlam'],
  crab: ['crabClawSweep', 'crabChargeSlam', 'crabShellSuture'],
  centipede: ['centipedePlateSlam', 'centipedeGlassSpit', 'centipedeRailCoil'],

  // Elites
  duelist: ['duelistWalk', 'duelistSlash', 'duelistDash', 'duelistWave'],
  warden: ['wardenStakeSlam', 'wardenChainWhip'],
  alchemist: ['alchemistPotionThrow', 'alchemistRingCast'],
  bladedancer: ['bladedancerUnarmed', 'bladedancerWalk', 'bladedancerSpinSlash', 'bladedancerBladeThrow'],
  smith: ['smithHammerSlam', 'smithOverheatVent'],
  scrapper: ['scrapperWalk', 'scrapperCannonFire'],
  gardener: ['gardenerWalk', 'gardenerThornCast'],
  bogroot: ['bogrootRootPath', 'bogrootBogSpread'],
  clockJudge: ['clockJudgeWalk', 'clockJudgeThrust', 'clockJudgeShockwave'],
  valveKnight: ['valveKnightWalk', 'valveKnightSteamVent'],
  scrapCaptain: ['scrapCaptainWalk', 'scrapCaptainMortarBarrage', 'scrapCaptainMaceSmash'],
  sabreSentinel: ['sabreSentinelWalk', 'sabreSentinelBlinkSlash'],
  slagWarden: ['slagWardenWalk', 'slagWardenCannonBurst'],
  ventKeeper: ['ventKeeperWalk', 'ventKeeperRingVent'],
  rootBinder: ['rootBinderWalk', 'rootBinderGridBind'],
  sporeShepherd: ['sporeShepherdThrow', 'sporeShepherdPoisonLine'],
  gateMarshal: ['gateMarshalMace', 'gateMarshalGateSummon'],
  echoDrummer: ['echoDrummerWalk', 'echoDrummerDoubleBeat'],
  galeHunter: ['galeHunterArcGlide'],
  windCaller: ['windCallerWalk', 'windCallerVortexBurst'],
  mortarHermit: ['mortarHermitWalk', 'mortarHermitRicochetFire'],
  rubbleGuard: ['rubbleGuardWalk', 'rubbleGuardBoulderRoll'],
  railRavager: ['railRavagerLCharge'],
  plateStriker: ['plateStrikerAltSlam'],
};

const BOSS_ELITE_ANIMATIONS = {
  // ===== BOSSES (8) =====
  swordsaint: [
    timelineAnim('cast_thrust', '찌르기·검기 시전 (windup/active/recover)', 'swordsaintCastThrust', 'once', evenSteps(6, 1400)),
    timelineAnim('fan_slam', '부채꼴 내려찍기 (windup/active/recover)', 'swordsaintFanSlam', 'once', evenSteps(6, 1500)),
    timelineAnim('rainbow_dash', '무지개 돌진 (windup/dash/recover)', 'swordsaintRainbowDash', 'once', evenSteps(4, 1100)),
    loopAnim('idle_or_move', '항상 (대기·이동 공통)', 'swordsaint', WALK_SEQ, 320, 'reduced 시 프레임 1 고정'),
  ],

  forge: [
    timelineAnim('core_cannon', '노심 관통포 발사 (windup/active/recover)', 'forgeCoreCannon', 'once', evenSteps(6, 1400)),
    timelineAnim('steam_charge', '철궤도 증기 쇄도 (phase=charge)', 'forgeSteamCharge', 'once', evenSteps(6, 1500)),
    timelineAnim('core_vent', '노심 방열과 냉각 (phase=vent/cooled)', 'forgeCoreVent', 'once', evenSteps(6, 1800)),
    holdAnim('action_impact', 'bodyActionAt 이후 0~180ms (폴백)', 'forge', 2),
    holdAnim('windup_or_vent', 'phase=windup 또는 vent (폴백)', 'forge', 1),
    loopAnim('charge', 'phase=charge (폴백)', 'forge', WALK_SEQ, 130),
    holdAnim('bump', 'phase=bump', 'forge', 2),
    loopAnim('walk', '이동 중 (isWalking)', 'forge', WALK_SEQ, 240),
    loopAnim('idle', '정지 대기', 'forge', WALK_SEQ, 380),
  ],

  rootcrown: [
    timelineAnim('root_cast', '뿌리 파동·길 시전 (windup/active/recover)', 'rootcrownRootCast', 'once', evenSteps(6, 1400)),
    timelineAnim('seed_spawn', '알 산란·씨앗 발사 (windup/active/recover)', 'rootcrownSeedSpawn', 'once', evenSteps(4, 960)),
    loopAnim('exposed', 'armor > 1 (노출 상태)', 'rootcrownExposed', [0, 1], 400),
    holdAnim('windup', 'phase=windup (drawVariants 폴백)', 'rootcrown', 1),
    holdAnim('active', 'phase=active (drawVariants 폴백)', 'rootcrown', 2),
    holdAnim('idle', '기본 대기 (drawVariants 폴백)', 'rootcrown', 0),
  ],

  gatekeeper: [
    timelineAnim('mace_slam', '철퇴 내려찍기 (쌍둥이 A)', 'gatekeeperMaceSlam', 'once', evenSteps(6, 1500)),
    timelineAnim('shield_rush', '방패 돌진·수호 (쌍둥이 A)', 'gatekeeperShieldRush', 'once', evenSteps(4, 1000)),
    timelineAnim('mace_slam_b', '철퇴 내려찍기 (쌍둥이 B)', 'gatekeeperBMaceSlam', 'once', evenSteps(6, 1500)),
    timelineAnim('shield_rush_b', '방패 돌진·수호 (쌍둥이 B)', 'gatekeeperBShieldRush', 'once', evenSteps(4, 1000)),
    holdAnim('mace_windup', '비격노·비호위·pattern=0, phase=windup (폴백)', 'gatekeeperMace', 0, '쌍둥이 B는 gatekeeperBMace 사용'),
    holdAnim('mace_recover', '비격노·비호위·pattern=0, phase=recover (bodyActionAt 후 0~260ms, 폴백)', 'gatekeeperMace', 1, '쌍둥이 B는 gatekeeperBMace 사용'),
    loopAnim('walk', 'phase=hunt && 속도 > 8 (drawVariants 폴백)', 'gatekeeper', WALK_SEQ, 140, '쌍둥이 B는 gatekeeperB 사용'),
    holdAnim('idle', '정지 또는 기타 phase', 'gatekeeper', 1, '쌍둥이 B는 gatekeeperB 사용'),
  ],

  maestro: [
    timelineAnim('conduct', '지휘·메아리 북 시전 (windup/active/recover)', 'maestroConduct', 'once', evenSteps(6, 1400)),
    timelineAnim('encore', '막간 환영·음표 사격 (windup/active/recover)', 'maestroEncore', 'once', evenSteps(4, 960)),
    holdAnim('action_impact', 'bodyActionAt 이후 0~260ms (폴백)', 'maestro', 2),
    holdAnim('windup', 'phase=windup (폴백)', 'maestro', 1),
    holdAnim('idle', '기본 대기·이동', 'maestro', 0),
  ],

  stormray: [
    loopAnim('fly_loop', '비행·이동 중 (isWalking)', 'stormrayFlyLoop', LOOP_6_SEQ, 140, '6프레임 840ms 순환'),
    timelineAnim('glide_feathers', '폭풍 활공·깃칼 사격 (phase=glide/windup)', 'stormrayGlideFeathers', 'once', evenSteps(6, 1400)),
    timelineAnim('dive_slam', '도약 낙하 내려찍기 (phase=leapUp/dive/recover)', 'stormrayDiveSlam', 'once', evenSteps(6, 1500)),
    holdAnim('glide', 'phase=glide (폴백)', 'stormray', 2),
    timelineAnim('action_burst', 'bodyActionAt 이후 0~300ms (폴백)', 'stormray', 'once', [
      { frame: 0, from_ms: 0, to_ms: 100, duration_ms: 100 },
      { frame: 1, from_ms: 100, to_ms: 200, duration_ms: 100 },
      { frame: 2, from_ms: 200, to_ms: 300, duration_ms: 100 },
    ]),
    loopAnim('leap_up', 'phase=leapUp (폴백)', 'stormray', WALK_SEQ, 100),
    loopAnim('hunt_move', 'phase=hunt && isWalking (폴백)', 'stormray', WALK_SEQ, 140),
    loopAnim('idle', '기타 대기·이동', 'stormray', WALK_SEQ, 200),
  ],

  crab: [
    timelineAnim('claw_sweep', '집게 3연속 쓸기 (windup/active/recover)', 'crabClawSweep', 'once', evenSteps(6, 1600)),
    timelineAnim('charge_slam', '집게 돌진·내려찍기 (phase=charge/recover)', 'crabChargeSlam', 'once', evenSteps(6, 1500)),
    loopAnim('shell_suture', '갑각 봉합 (수리/방어 지속)', 'crabShellSuture', LOOP_4_SEQ, 200, '4프레임 800ms 순환'),
    holdAnim('windup', 'phase=windup (폴백)', 'crab', 1),
    loopAnim('charge', 'phase=charge (폴백)', 'crab', WALK_SEQ, 120),
    loopAnim('walk', '이동 중 (isWalking)', 'crab', WALK_SEQ, 200),
    holdAnim('idle', '정지 대기', 'crab', 1),
  ],

  centipede: [
    timelineAnim('plate_slam', '강판 교차 내려치기 (windup/active/recover)', 'centipedePlateSlam', 'once', evenSteps(6, 1400)),
    timelineAnim('glass_spit', '유리 산탄 발사 (windup/active/recover)', 'centipedeGlassSpit', 'once', evenSteps(4, 880)),
    timelineAnim('rail_coil', '철로 질주·웅크림 (phase=run/coil)', 'centipedeRailCoil', 'once', evenSteps(4, 1000)),
    holdAnim('run', 'phase=run (폴백)', 'centipede', 2),
    loopAnim('coil', 'phase=coil (폴백)', 'centipede', [0, 1], 300),
    holdAnim('action_impact', 'bodyActionAt 이후 0~200ms (폴백)', 'centipede', 2),
    holdAnim('windup', 'phase=windup (폴백)', 'centipede', 1),
    holdAnim('idle', '기본 대기·이동', 'centipede', 0),
  ],

  // ===== ELITES (24) =====
  duelist: [
    loopAnim('walk', 'phase=hunt && isWalking', 'duelistWalk', [0, 1, 2, 3, 4, 5, 6, 7], 120, '8프레임 960ms 순환'),
    timelineAnim('slash', 'tech=0, phase=windup/recover', 'duelistSlash', 'once', [
      { frame: 0, phase: 'windup', from_ms: 0, to_ms: 220, duration_ms: 220 },
      { frame: 1, phase: 'windup', from_ms: 220, to_ms: null, note: 'windup 종료까지 유지' },
      { frame: 2, phase: 'recover', from_ms: 0, to_ms: 70, duration_ms: 70 },
      { frame: 3, phase: 'recover', from_ms: 70, to_ms: 300, duration_ms: 230 },
      { frame: 4, phase: 'recover', from_ms: 300, to_ms: 470, duration_ms: 170 },
      { frame: 5, phase: 'recover', from_ms: 470, to_ms: null, note: 'recover 종료까지 유지' },
    ], 'sideways: 좌향 시 좌우 반전'),
    timelineAnim('dash', 'tech=1, phase=windup/dash/recover', 'duelistDash', 'once', [
      { frame: 0, phase: 'windup', from_ms: 0, to_ms: 470, duration_ms: 470 },
      { frame: 1, phase: 'windup', from_ms: 470, to_ms: null, note: 'windup 종료까지 유지' },
      { frame: 1, phase: 'dash', from_ms: 0, to_ms: 70, duration_ms: 70 },
      { frame: 2, phase: 'dash', from_ms: 70, to_ms: null, note: 'dash 종료까지 유지' },
      { frame: 3, phase: 'recover', from_ms: 0, to_ms: null, note: 'recover 전체' },
    ], 'sideways: 좌향 시 좌우 반전'),
    timelineAnim('triple_wave', 'tech=2, phase=windup/recover', 'duelistWave', 'once', [
      { frame: 0, phase: 'windup', from_ms: 0, to_ms: 220, duration_ms: 220 },
      { frame: 1, phase: 'windup', from_ms: 220, to_ms: null, note: 'windup 종료까지 유지' },
      { frame: 2, phase: 'recover', from_ms: 0, to_ms: 300, duration_ms: 300 },
      { frame: 3, phase: 'recover', from_ms: 300, to_ms: null, note: 'recover 종료까지 유지' },
    ]),
    holdAnim('idle', '정지 대기 (drawVariants 폴백)', 'duelist', 1),
  ],

  warden: [
    timelineAnim('stake_slam', '말뚝 박기·근접 내려치기 (windup/active/recover)', 'wardenStakeSlam', 'once', evenSteps(6, 1100)),
    timelineAnim('chain_whip', '사슬 파동 휘두르기 (windup/active/recover)', 'wardenChainWhip', 'once', evenSteps(6, 1100)),
    holdAnim('windup', 'phase=windup (폴백)', 'warden', 2),
    holdAnim('active', 'phase=active (폴백)', 'warden', 0),
    loopAnim('walk', 'phase=hunt && isWalking', 'warden', WALK_SEQ, 200),
    holdAnim('idle', '정지 대기', 'warden', 1),
  ],

  alchemist: [
    timelineAnim('potion_throw', '약병 탄 투척 (windup/active/recover)', 'alchemistPotionThrow', 'once', evenSteps(6, 1000)),
    timelineAnim('ring_cast', '궤도 고리 시전 (windup/active/recover)', 'alchemistRingCast', 'once', evenSteps(6, 1200)),
    holdAnim('recover', 'phase=recover (폴백)', 'alchemist', 2),
    loopAnim('action_throw', 'bodyActionAt 이후 0~200ms (폴백)', 'alchemist', [0, 2], 120),
    holdAnim('windup', 'phase=windup (폴백)', 'alchemist', 0),
    loopAnim('walk', '이동 중 (isWalking)', 'alchemist', WALK_SEQ, 140),
    loopAnim('idle', '정지 대기', 'alchemist', [1, 2], 420),
  ],

  bladedancer: [
    loopAnim('walk', '이동 중 (isWalking)', 'bladedancerWalk', LOOP_6_SEQ, 120, '6프레임 720ms 순환'),
    timelineAnim('spin_slash', '회전 베기 (windup/active/recover)', 'bladedancerSpinSlash', 'once', evenSteps(6, 1200)),
    timelineAnim('blade_throw', '검 던지기·회수 (windup/active/recover)', 'bladedancerBladeThrow', 'once', evenSteps(6, 1300)),
    holdAnim('armed_static', '기본 대기 (drawSprites 단일 이미지)', 'bladedancer', 0, '1프레임 정적 스프라이트'),
    holdAnim('unarmed', 'e.unarmed=true', 'bladedancerUnarmed', 0, '1프레임 정적 스프라이트'),
  ],

  smith: [
    timelineAnim('hammer_slam', '망치 내려찍기 (windup/active/recover)', 'smithHammerSlam', 'once', evenSteps(6, 1100)),
    timelineAnim('overheat_vent', '과열 증기 방출·냉각 (phase=vent/cooled)', 'smithOverheatVent', 'once', evenSteps(6, 1400)),
    holdAnim('windup', 'phase=windup (폴백)', 'smith', 1),
    holdAnim('vent_or_cooled', 'phase=vent 또는 cooled (폴백)', 'smith', 0),
    loopAnim('walk', '이동 중 (isWalking)', 'smith', [0, 2], 240),
    holdAnim('idle', '정지 대기', 'smith', 0),
  ],

  scrapper: [
    loopAnim('walk', '이동 중 (isWalking)', 'scrapperWalk', LOOP_6_SEQ, 120, '6프레임 720ms 순환'),
    timelineAnim('cannon_fire', '고철 탄 사격·반동 (windup/active/recover)', 'scrapperCannonFire', 'once', evenSteps(6, 1100)),
    holdAnim('static', '정지 대기 (drawSprites 단일 이미지)', 'scrapper', 0, '1프레임 정적 스프라이트 + 사격 반동 코드 모션'),
  ],

  gardener: [
    loopAnim('walk', '이동 중 (isWalking)', 'gardenerWalk', LOOP_6_SEQ, 120, '6프레임 720ms 순환'),
    timelineAnim('thorn_cast', '묘목 심기·가시 시전 (windup/active/recover)', 'gardenerThornCast', 'once', evenSteps(6, 1300)),
    holdAnim('static', '정지 대기 (drawSprites 단일 이미지)', 'gardener', 0, '1프레임 정적 스프라이트 + 내려찍기 눌림 코드 모션'),
  ],

  bogroot: [
    timelineAnim('root_path', '속박 뿌리 길 뻗기·취약 (windup/active/recover)', 'bogrootRootPath', 'once', evenSteps(6, 1300)),
    timelineAnim('bog_spread', '둔화 늪 퍼뜨리기 (windup/active/recover)', 'bogrootBogSpread', 'once', evenSteps(4, 900)),
    holdAnim('windup', 'phase=windup (폴백)', 'bogroot', 0),
    holdAnim('action_impact', 'bodyActionAt 이후 0~150ms (폴백)', 'bogroot', 2),
    holdAnim('recover', 'phase=recover (폴백)', 'bogroot', 0),
    loopAnim('walk', '이동 중 (isWalking)', 'bogroot', WALK_SEQ, 340),
    holdAnim('idle', '정지 대기', 'bogroot', 1),
  ],

  clockJudge: [
    loopAnim('walk', '이동 중 (isWalking, 비공격)', 'clockJudgeWalk', [0, 1, 2, 3, 4, 5], 150, '6프레임 900ms 순환'),
    holdAnim('idle', '정지 대기 (비공격)', 'clockJudgeWalk', 2),
    timelineAnim('thrust', '분침 찌르기 (windup: pattern=0, active/recover: pattern=1)', 'clockJudgeThrust', 'once', [
      { frame: 0, phase: 'windup', from_ms: 0, to_ms: 130, duration_ms: 130 },
      { frame: 1, phase: 'windup', from_ms: 130, to_ms: null, note: 'windup 종료까지 유지' },
      { frame: 2, phase: 'active', from_ms: 0, to_ms: 120, duration_ms: 120, note: '검 없음(거대 분침 별도 렌더)' },
      { frame: 3, phase: 'active', from_ms: 120, to_ms: null, note: '검 없음, active 종료까지 유지' },
      { frame: 4, phase: 'recover', from_ms: 0, to_ms: 350, duration_ms: 350 },
      { frame: 5, phase: 'recover', from_ms: 350, to_ms: null, note: 'recover 종료까지 유지' },
    ], 'sideways: 좌향 시 좌우 반전'),
    timelineAnim('shockwave', '고리 충격파 (windup: pattern=1, active/recover: pattern=0)', 'clockJudgeShockwave', 'once', [
      { frame: 0, phase: 'windup', from_ms: 0, to_ms: 200, duration_ms: 200 },
      { frame: 1, phase: 'windup', from_ms: 200, to_ms: 420, duration_ms: 220 },
      { frame: 2, phase: 'windup', from_ms: 420, to_ms: null, note: 'windup 종료까지 유지' },
      { frame: 3, phase: 'active', from_ms: 0, to_ms: null, note: 'active 전체' },
      { frame: 4, phase: 'recover', from_ms: 0, to_ms: 450, duration_ms: 450 },
      { frame: 5, phase: 'recover', from_ms: 450, to_ms: null, note: 'recover 종료까지 유지' },
    ]),
  ],

  valveKnight: [
    loopAnim('walk', '방패 걷기 (isWalking)', 'valveKnightWalk', LOOP_6_SEQ, 120, '6프레임 720ms 순환'),
    timelineAnim('steam_vent', '내압 방출·방패 개방 (windup/active/recover)', 'valveKnightSteamVent', 'once', evenSteps(6, 1700)),
    holdAnim('static', '정지 대기 (1프레임 정적)', 'valveKnight', 0, '코드 모션(slammer/lifter/cooled 눌림) 병행'),
  ],

  scrapCaptain: [
    loopAnim('walk', '이동 중 (isWalking)', 'scrapCaptainWalk', LOOP_6_SEQ, 120, '6프레임 720ms 순환'),
    timelineAnim('mortar_barrage', '등 뒤 박격포 포격 (pattern=0)', 'scrapCaptainMortarBarrage', 'once', evenSteps(6, 1400)),
    timelineAnim('mace_smash', '전방 철퇴 강타 (pattern=1)', 'scrapCaptainMaceSmash', 'once', evenSteps(6, 1500)),
    holdAnim('static', '정지 대기 (1프레임 정적)', 'scrapCaptain', 0, '코드 모션 병행'),
  ],

  sabreSentinel: [
    loopAnim('walk', '이동 중 (isWalking)', 'sabreSentinelWalk', LOOP_6_SEQ, 120, '6프레임 720ms 순환'),
    timelineAnim('blink_slash', '사브르 설치·순간이동 참격 (windup/active/recover)', 'sabreSentinelBlinkSlash', 'once', evenSteps(6, 1300)),
    holdAnim('static', '정지 대기 (drawSprites 단일 이미지)', 'sabreSentinel', 0, '코드 모션(shaker/돌진 밀림) 병행'),
  ],

  slagWarden: [
    loopAnim('walk', '이동 중 (isWalking)', 'slagWardenWalk', LOOP_6_SEQ, 120, '6프레임 720ms 순환'),
    timelineAnim('cannon_burst', '슬래그 파편 포격 (windup/active/recover)', 'slagWardenCannonBurst', 'once', evenSteps(6, 1100)),
    loopAnim('windup', 'phase=windup (폴백)', 'slagWarden', [0, 1], 140),
    timelineAnim('action_shot', 'bodyActionAt 이후 0~300ms (drawVariants once 폴백)', 'slagWarden', 'once', [
      { frame: 0, from_ms: 0, to_ms: 100, duration_ms: 100 },
      { frame: 1, from_ms: 100, to_ms: 200, duration_ms: 100 },
      { frame: 2, from_ms: 200, to_ms: 300, duration_ms: 100 },
    ]),
    holdAnim('idle', '기타 대기·이동', 'slagWarden', 0),
  ],

  ventKeeper: [
    loopAnim('walk', '이동 중 (isWalking)', 'ventKeeperWalk', LOOP_6_SEQ, 120, '6프레임 720ms 순환'),
    timelineAnim('ring_vent', '도넛 증기 방출·약점 노출 (windup/venting/exposed)', 'ventKeeperRingVent', 'once', evenSteps(6, 1400)),
    loopAnim('windup', 'phase=windup (폴백)', 'ventKeeper', [0, 1], 120),
    holdAnim('venting', 'phase=venting (폴백)', 'ventKeeper', 1),
    timelineAnim('exposed', 'phase=exposed (폴백)', 'ventKeeper', 'once', [
      { frame: 1, from_ms: 0, to_ms: 120, duration_ms: 120 },
      { frame: 2, from_ms: 120, to_ms: 240, duration_ms: 120 },
      { frame: 0, from_ms: 240, to_ms: null, note: 'exposed 나머지 구간' },
    ]),
    holdAnim('idle', '기본 대기·이동', 'ventKeeper', 0),
  ],

  rootBinder: [
    loopAnim('walk', '이동 중 (isWalking)', 'rootBinderWalk', LOOP_6_SEQ, 120, '6프레임 720ms 순환'),
    timelineAnim('grid_bind', '격자 뿌리 구속 시전 (windup/rooting/recover)', 'rootBinderGridBind', 'once', evenSteps(6, 1200)),
    holdAnim('windup', 'phase=windup (폴백)', 'rootBinder', 1),
    holdAnim('rooting', 'phase=rooting (폴백)', 'rootBinder', 2),
    holdAnim('recover_snap', 'phase=recover (0~240ms, 폴백)', 'rootBinder', 3),
    holdAnim('idle', '기본 대기·이동', 'rootBinder', 0),
  ],

  sporeShepherd: [
    timelineAnim('poison_line', '독 선형 장판 시전 (windup/active/recover)', 'sporeShepherdPoisonLine', 'once', evenSteps(6, 1200)),
    timelineAnim('throw', 'phase=windup 또는 recover(bodyActionAt 후 0~330ms)', 'sporeShepherdThrow', 'once', [
      { frame: 0, phase: 'windup', from_ms: 0, to_ms: null, note: 'windup 전체' },
      { frame: 1, phase: 'recover', from_ms: 0, to_ms: 165, duration_ms: 165 },
      { frame: 2, phase: 'recover', from_ms: 165, to_ms: 330, duration_ms: 165 },
    ]),
    loopAnim('walk_or_idle', '기본 대기·이동', 'sporeShepherd', WALK_SEQ, 200),
  ],

  gateMarshal: [
    timelineAnim('gate_summon', '거대 성문 소환·쓰러뜨리기 (windup/active/recover)', 'gateMarshalGateSummon', 'once', evenSteps(6, 1300)),
    holdAnim('mace_windup', 'phase=windup', 'gateMarshalMace', 0),
    holdAnim('mace_recover', 'phase=recover (bodyActionAt 후 0~300ms)', 'gateMarshalMace', 1),
    loopAnim('walk', 'phase=hunt && isWalking', 'gateMarshal', WALK_SEQ, 150),
    holdAnim('idle', '정지 대기', 'gateMarshal', 1),
  ],

  echoDrummer: [
    loopAnim('walk', '이동 중 (isWalking)', 'echoDrummerWalk', LOOP_6_SEQ, 120, '6프레임 720ms 순환'),
    timelineAnim('double_beat', '메아리 2연타 북치기 (windup/echoTell/recover)', 'echoDrummerDoubleBeat', 'once', evenSteps(6, 1100)),
    holdAnim('tell_strike', 'phase=windup/echoTell && bodyActionAt 후 0~150ms (폴백)', 'echoDrummer', 1),
    holdAnim('tell_ready', 'phase=windup/echoTell (기본 폴백)', 'echoDrummer', 0),
    timelineAnim('action_beat', 'bodyActionAt 이후 0~300ms (drawVariants once 폴백)', 'echoDrummer', 'once', [
      { frame: 0, from_ms: 0, to_ms: 100, duration_ms: 100 },
      { frame: 1, from_ms: 100, to_ms: 200, duration_ms: 100 },
      { frame: 2, from_ms: 200, to_ms: 300, duration_ms: 100 },
    ]),
    holdAnim('idle', '기타 대기·이동', 'echoDrummer', 0),
  ],

  galeHunter: [
    timelineAnim('arc_glide', '곡선 호 활공·칼바람 (windup/glide/recover)', 'galeHunterArcGlide', 'once', evenSteps(6, 1200)),
    holdAnim('windup', 'phase=windup (폴백)', 'galeHunter', 0),
    holdAnim('glide', 'phase=glide (폴백)', 'galeHunter', 1),
    holdAnim('recover_land', 'phase=recover (0~350ms, 폴백)', 'galeHunter', 2),
    loopAnim('walk_or_idle', '기본 대기·이동', 'galeHunter', WALK_SEQ, 160),
  ],

  windCaller: [
    loopAnim('walk', '부유 이동 중 (isWalking)', 'windCallerWalk', LOOP_6_SEQ, 120, '6프레임 720ms 순환'),
    timelineAnim('vortex_burst', '소용돌이 호출·깃칼 방사 (windup/active/recover)', 'windCallerVortexBurst', 'once', evenSteps(6, 1200)),
    timelineAnim('cast', 'phase=recover && bodyActionAt 후 0~300ms (폴백)', 'windCaller', 'once', [
      { frame: 1, from_ms: 0, to_ms: 150, duration_ms: 150 },
      { frame: 2, from_ms: 150, to_ms: 300, duration_ms: 150 },
    ]),
    holdAnim('idle', '기본 대기·이동·준비', 'windCaller', 0),
  ],

  mortarHermit: [
    timelineAnim('ricochet_fire', '도탄 연쇄 포격 발사 (windup/active/recover)', 'mortarHermitRicochetFire', 'once', evenSteps(6, 1100)),
    loopAnim('walk', 'phase=hunt && isWalking', 'mortarHermitWalk', [0, 1], 120),
    holdAnim('fire_recoil', 'bodyActionAt 이후 0~110ms (폴백)', 'mortarHermit', 1),
    holdAnim('idle', '정지 대기', 'mortarHermit', 0),
  ],

  rubbleGuard: [
    loopAnim('walk', '이동 중 (isWalking)', 'rubbleGuardWalk', LOOP_6_SEQ, 120, '6프레임 720ms 순환'),
    timelineAnim('boulder_roll', '잔해 벽 낙하·바위 굴리기 (windup/active/recover)', 'rubbleGuardBoulderRoll', 'once', evenSteps(6, 1200)),
    holdAnim('windup', 'phase=windup (폴백)', 'rubbleGuard', 0),
    holdAnim('slam_impact', 'phase=recover && bodyActionAt 후 0~180ms (폴백)', 'rubbleGuard', 1),
    holdAnim('idle_or_recover', '기타 대기·이동·회수 후반', 'rubbleGuard', 2),
  ],

  railRavager: [
    timelineAnim('l_charge', 'L자 철로 돌진·90도 선회 (windup/charge/recover)', 'railRavagerLCharge', 'once', evenSteps(6, 1200)),
    holdAnim('windup', 'phase=windup (폴백)', 'railRavager', 1),
    loopAnim('crawl', '이동 중 (isWalking)', 'railRavager', WALK_SEQ, 90),
    holdAnim('idle', '정지 대기', 'railRavager', 1),
  ],

  plateStriker: [
    timelineAnim('alt_slam', '좌우 교차 강판 강타 (windup/flankTell/recover)', 'plateStrikerAltSlam', 'once', evenSteps(6, 1200)),
    holdAnim('tell_impact', 'phase=windup/flankTell && bodyActionAt 후 0~220ms (폴백)', 'plateStriker', 2),
    holdAnim('tell_ready', 'phase=windup/flankTell (기본 폴백)', 'plateStriker', 1),
    holdAnim('action_impact', 'bodyActionAt 이후 0~260ms (폴백)', 'plateStriker', 2),
    loopAnim('walk', '이동 중 (isWalking)', 'plateStriker', [0, 2], 240),
    holdAnim('idle', '정지 대기', 'plateStriker', 0),
  ],
};

module.exports = {
  CHARACTER_EXTRA_SHEETS,
  BOSS_ELITE_ANIMATIONS,
};
