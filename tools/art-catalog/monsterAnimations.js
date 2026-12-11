// Regular monster and part (55) animation timelines derived directly from
// frontend/src/enemyMotion.js and frontend/src/drawVariants.js.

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
  const out = { action, trigger, sheet, mode: 'hold', frame };
  if (note) out.note = note;
  return out;
}

function timelineAnim(action, trigger, sheet, mode, steps, note) {
  const out = { action, trigger, sheet, mode, steps };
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

const MONSTER_EXTRA_SHEETS = {
  // Regular monsters
  vanguard: ['vanguardCharge', 'vanguardFanShot'],
  stalker: ['stalkerWalk'],
  charger: ['chargerWalk', 'chargerChargeDash'],
  bomber: ['bomberFuseSwell'],
  spitter: ['spitterShotFire'],
  splitter: ['splitterCrystalHop'],
  mite: ['miteBouncePounce'],
  lancer: ['lancerSpearThrow'],
  sickler: ['sicklerSickleThrow'],
  pendulum: ['pendulumAttack', 'pendulumWalk', 'pendulumAxeSweep'],
  clockhand: ['clockhandAttack', 'clockhandWalk', 'clockhandTickSlash'],
  bellows: ['bellowsWalk', 'bellowsFlameBlast'],
  roller: ['rollerWheelLaunch'],
  salamander: ['salamanderWalk', 'salamanderFlameBreath'],
  balloon: ['balloonBombDrop'],
  shroom: ['shroomSporeBlink'],
  seeder: ['seederWalk', 'seederSeedScatter'],
  knotstump: ['knotstumpExposed', 'knotstumpRootBurst'],
  brood: ['broodEggLay'],
  magnet: ['magnetSlam', 'magnetPullSlam'],
  skeleton: ['skeletonCollapse', 'skeletonBoneRing'],
  bell: ['bellRingShockwave'],
  masker: ['maskerWalk'],
  herald: ['heraldHornCall'],
  lantern: ['lanternOpenPulse'],
  hound: ['houndBleedBite'],
  galewing: ['galewingFlyLoop', 'galewingCrosswindSlash'],
  sculptor: ['sculptorWalk', 'sculptorPillarPush'],
  snail: ['snailWalk', 'snailFrostSlide'],
  mender: ['menderWalk', 'menderSutureHeal'],
  shotbug: ['shotbugShardBlast'],
  railCrawler: ['railCrawlerCrawlLoop', 'railCrawlerRailDashCoil'],
  chick: ['chickDiveSwoop'],

  // Parts / summons
  stake: ['stakePulse'],
  sapling: ['saplingVineShot'],
  rootlet: ['rootletPulse'],
  marshalGate: ['marshalGateSlam'],
  rubbleWall: ['rubbleWallDrop'],
  segment: ['railCrawlerSegment'],
};

const PART_IDS = new Set([
  'egg',
  'pillar',
  'balloonPart',
  'decoy',
  'stake',
  'knot',
  'sapling',
  'rootlet',
  'resobell',
  'cannon',
  'debris',
  'drum',
  'segment',
  'bannerFlag',
  'sabreBlade',
  'marshalGate',
  'rubbleWall',
]);

const MONSTER_ANIMATIONS = {
  spinner: [
    loopAnim('walk', '이동 중 (isWalking)', 'spinner', WALK_SEQ, 140),
    holdAnim('idle', '정지 대기', 'spinner', 1),
  ],
  charger: [
    timelineAnim('charge_dash', '돌진 준비·가속 돌격·제동 (windup 180ms~ / charge / recover ~280ms)', 'chargerChargeDash', 'once', [
      { frame: 1, ms: 420 },
      { frame: 2, ms: 120 },
      { frame: 3, ms: 380 },
      { frame: 4, ms: 280 },
    ]),
    loopAnim('walk', '이동 중 (isWalking, 속도·체구 비례 보폭)', 'chargerWalk', LOOP_6_SEQ, 216, '6프레임 속도 비례 순환'),
    holdAnim('windup_crouch', '돌진 준비 시작 (windup <180ms)', 'chargerWalk', 2),
    holdAnim('idle', '정지 대기·복귀', 'chargerWalk', 3),
  ],
  stalker: [
    loopAnim('walk', '이동 중 (isWalking)', 'stalkerWalk', LOOP_6_SEQ, 120, '6프레임 720ms 순환'),
    loopAnim('sprint', 'phase=hunt && 속도 > 160 (폴백)', 'stalker', WALK_SEQ, 80),
    loopAnim('walk_or_idle', '정지 대기·기본 폴백', 'stalker', WALK_SEQ, 110),
  ],
  bomber: [
    timelineAnim('fuse_swell', '도화선 점화·폭발 직전 팽창 (phase=fuse)', 'bomberFuseSwell', 'once', evenSteps(6, 900)),
    loopAnim('fuse', 'phase=fuse (점화 가속 폴백)', 'bomber', WALK_SEQ, 55, 'fuseLeft/7 ms (55~140ms 가변)'),
    loopAnim('walk_or_idle', '기본 이동·대기', 'bomber', WALK_SEQ, 120),
  ],
  spitter: [
    timelineAnim('shot_fire', '조준 응축·탄 발사 반동 (aim/bodyActionAt)', 'spitterShotFire', 'once', evenSteps(6, 900)),
    timelineAnim('spit', 'bodyActionAt 이후 0~240ms (폴백)', 'spitter', 'once', [
      { frame: 1, from_ms: 0, to_ms: 90, duration_ms: 90 },
      { frame: 2, from_ms: 90, to_ms: 240, duration_ms: 150 },
    ]),
    holdAnim('aim_charge', 'phase=aim && phaseAge > 380ms (폴백)', 'spitter', 1),
    holdAnim('idle', '기본 대기·이동', 'spitter', 0),
  ],
  splitter: [
    timelineAnim('crystal_hop', '도약 튕김·균열 맥동 (hopProgress)', 'splitterCrystalHop', 'once', evenSteps(4, 640)),
    holdAnim('hop_land', 'hopProgress > 0.86 (폴백)', 'splitter', 2),
    holdAnim('hop_launch', 'hopProgress < 0.33 (폴백)', 'splitter', 1),
    holdAnim('idle', '기본 대기·이동', 'splitter', 0),
  ],
  mite: [
    timelineAnim('bounce_pounce', '고무공 도약·덮치기 (windup/lunge)', 'miteBouncePounce', 'once', evenSteps(4, 560)),
    loopAnim('walk', '이동 중 (isWalking)', 'mite', WALK_SEQ, 120),
    holdAnim('idle', '정지 대기', 'mite', 1),
  ],
  lancer: [
    timelineAnim('spear_throw', '장창 겨냥·관통 투척 (windup/dash/recover)', 'lancerSpearThrow', 'once', evenSteps(6, 1000)),
    loopAnim('dash', 'phase=dash (폴백)', 'lancer', [1, 3], 80),
    loopAnim('walk', 'phase=hunt && 속도 > 8 (drawVariants 폴백)', 'lancer', [0, 1, 2, 3], 240, '4프레임 960ms 순환'),
    holdAnim('idle', '정지 대기', 'lancer', 0),
  ],
  sickler: [
    timelineAnim('sickle_throw', '회수칼 투척·팔로우 (windup/active/recover)', 'sicklerSickleThrow', 'once', evenSteps(6, 1000)),
    holdAnim('windup', 'phase=windup (폴백)', 'sickler', 0),
    loopAnim('walk', '이동 중 (isWalking)', 'sickler', WALK_SEQ, 120),
    holdAnim('idle', '정지 대기', 'sickler', 1),
  ],
  pendulum: [
    loopAnim('walk', '이동 중 (isWalking)', 'pendulumWalk', LOOP_6_SEQ, 120, '6프레임 720ms 순환'),
    timelineAnim('axe_sweep', '도끼 휘두르기 몸동작 (windup/active/recover)', 'pendulumAxeSweep', 'once', [
      { frame: 0, from_ms: 0, to_ms: 180, duration_ms: 180 },
      { frame: 1, from_ms: 180, to_ms: 300, duration_ms: 120 },
      { frame: 2, from_ms: 300, to_ms: 575, duration_ms: 275 },
      { frame: 3, from_ms: 575, to_ms: 850, duration_ms: 275 },
      { frame: 4, from_ms: 850, to_ms: 1110, duration_ms: 260 },
      { frame: 5, from_ms: 1110, to_ms: 1800, duration_ms: 690 },
    ]),
    holdAnim('idle', '기본 상태', 'pendulumAxeSweep', 5, '손에 859-pendulum-axe-burning을 겹쳐 그림'),
  ],
  clockhand: [
    loopAnim('walk', '태엽 걸음 이동 중 (isWalking)', 'clockhandWalk', LOOP_6_SEQ, 120, '6프레임 720ms 순환'),
    timelineAnim('tick_slash', '태엽 감기·3박자 째깍 절단 (windup/active/recover)', 'clockhandTickSlash', 'once', [
      { frame: 0, from_ms: 0, to_ms: 180, duration_ms: 180 },
      { frame: 1, from_ms: 180, to_ms: 800, duration_ms: 620 },
      { frame: 2, from_ms: 800, to_ms: 902, duration_ms: 102 },
      { frame: 3, from_ms: 902, to_ms: 1140, duration_ms: 238 },
      { frame: 2, from_ms: 1140, to_ms: 1266, duration_ms: 126 },
      { frame: 4, from_ms: 1266, to_ms: 1560, duration_ms: 294 },
      { frame: 2, from_ms: 1560, to_ms: 1704, duration_ms: 144 },
      { frame: 3, from_ms: 1704, to_ms: 2040, duration_ms: 336 },
      { frame: 4, from_ms: 2040, to_ms: 2490, duration_ms: 450 },
    ], '휘두르기 3회(340/420/480ms)마다 프레임 2(젖힘)→타격(3·4·3) 재생, 던지기 예고 동안 프레임 4 유지. 광분 시 휘두르기 구간은 0.7배'),
    holdAnim('attack', 'phase=active (drawVariants 시트 전환 폴백)', 'clockhandAttack', 0, '1프레임 정적'),
    holdAnim('idle', '기본 상태', 'clockhand', 0, '1프레임 정적 + 코드 모션'),
  ],
  bellows: [
    loopAnim('walk', '이동 중 (isWalking)', 'bellowsWalk', LOOP_6_SEQ, 120, '6프레임 720ms 순환'),
    timelineAnim('flame_blast', '바람 흡입·화염 부채꼴 분사 (windup/active/recover)', 'bellowsFlameBlast', 'once', evenSteps(6, 1200)),
    holdAnim('static', '정지 대기 (1프레임 정적)', 'bellows', 0, '코드 모션(windup 팽창 + 사격 반동) 병행'),
  ],
  roller: [
    timelineAnim('wheel_launch', '바퀴 가속 굴리기·반동 (windup/active/recover)', 'rollerWheelLaunch', 'once', [
      { frame: 0, from_ms: 0, to_ms: 400, duration_ms: 400 },
      { frame: 1, from_ms: 400, to_ms: 560, duration_ms: 160 },
      { frame: 2, from_ms: 560, to_ms: 700, duration_ms: 140 },
      { frame: 3, from_ms: 700, to_ms: 810, duration_ms: 110 },
      { frame: 4, from_ms: 810, to_ms: 930, duration_ms: 120 },
      { frame: 5, from_ms: 930, to_ms: 1100, duration_ms: 170 },
    ]),
    loopAnim('roll', '이동 중 (isWalking)', 'roller', [0, 1, 0, 2], 150),
    holdAnim('idle', '정지 대기', 'roller', 0),
  ],
  salamander: [
    timelineAnim('flame_breath', '화로 예열·화염 부채꼴 분사 (windup/active/recover)', 'salamanderFlameBreath', 'once', evenSteps(6, 1000)),
    holdAnim('dash', 'phase=dash', 'salamander', 1),
    holdAnim('active', 'phase=active (폴백)', 'salamander', 2),
    loopAnim('walk', '이동 중 (isWalking)', 'salamanderWalk', LOOP_6_SEQ, 120, '6프레임 720ms 순환'),
    holdAnim('idle', '정지 대기', 'salamander', 1),
  ],
  balloon: [
    timelineAnim('bomb_drop', '등짐 폭탄 투하·반동 부유 (windup/active/recover)', 'balloonBombDrop', 'once', evenSteps(6, 960)),
    loopAnim('float', '항상 (부유 순환)', 'balloon', WALK_SEQ, 200),
  ],
  shroom: [
    timelineAnim('spore_blink', '독 포자 분출·순간이동 잠행 (windup/active/recover)', 'shroomSporeBlink', 'once', evenSteps(6, 1000)),
    timelineAnim('windup', 'phase=windup (폴백)', 'shroom', 'once', [
      { frame: 0, from_ms: 0, to_ms: 150, duration_ms: 150 },
      { frame: 1, from_ms: 150, to_ms: null, note: 'windup 종료까지 유지' },
    ]),
    timelineAnim('recover', 'phase=recover (폴백)', 'shroom', 'once', [
      { frame: 2, from_ms: 0, to_ms: 220, duration_ms: 220 },
      { frame: 0, from_ms: 220, to_ms: null, note: 'recover 종료까지 유지' },
    ]),
    loopAnim('walk', '이동 중 (isWalking)', 'shroom', [0, 2], 240),
    loopAnim('idle', '정지 대기', 'shroom', [0, 2], 540),
  ],
  seeder: [
    timelineAnim('seed_scatter', '가시 씨앗 3연 투척 (windup/bodyActionAt)', 'seederSeedScatter', 'once', evenSteps(6, 1000)),
    holdAnim('windup', 'phase=windup (폴백)', 'seeder', 1),
    holdAnim('action_shot', 'bodyActionAt 이후 0~260ms (폴백)', 'seeder', 2),
    loopAnim('walk', '이동 중 (isWalking)', 'seederWalk', LOOP_6_SEQ, 120, '6프레임 720ms 순환'),
    loopAnim('idle', '정지 대기', 'seeder', WALK_SEQ, 220),
  ],
  knotstump: [
    timelineAnim('root_burst', '뿌리 매듭 식재·직선 뿌리 파열 (windup/active/recover)', 'knotstumpRootBurst', 'once', evenSteps(6, 1100)),
    loopAnim('exposed', 'armor > 1 (노출 상태)', 'knotstumpExposed', [0, 1], 200),
    holdAnim('static', '기본 상태 (1프레임 정적)', 'knotstump', 0, '코드 모션(호흡·shaker·slammer)'),
  ],
  brood: [
    timelineAnim('egg_lay', '알집 수축·산란 투하 (windup/bodyActionAt)', 'broodEggLay', 'once', evenSteps(6, 1000)),
    holdAnim('windup', 'phase=windup (폴백)', 'brood', 1),
    holdAnim('action_impact', 'bodyActionAt 이후 0~240ms (폴백)', 'brood', 2),
    loopAnim('walk', '이동 중 (isWalking)', 'brood', WALK_SEQ, 140),
    loopAnim('idle', '정지 대기', 'brood', [0, 1], 480),
  ],
  shellback: [
    holdAnim('windup_or_recover', 'phase=windup 또는 recover (폴백)', 'shellback', 1),
    loopAnim('spin_active', 'phase=active (폴백)', 'shellback', [0, 2], 70),
    loopAnim('walk', '이동 중 (isWalking)', 'shellback', WALK_SEQ, 120),
    holdAnim('idle', '정지 대기', 'shellback', 1),
  ],
  banner: [
    loopAnim('walk', '이동 중 (isWalking)', 'banner', WALK_SEQ, 150),
    loopAnim('idle', '정지 대기', 'banner', [1, 2], 480),
  ],
  magnet: [
    timelineAnim('pull_slam', '자력 끌기·양팔 내려치기 (pull/windup/recover)', 'magnetPullSlam', 'once', evenSteps(6, 1100)),
    holdAnim('slam_windup', 'phase=windup (폴백)', 'magnetSlam', 0),
    holdAnim('slam_recover', 'phase=recover (bodyActionAt 후 0~260ms, 폴백)', 'magnetSlam', 1),
    timelineAnim('pull', 'phase=pull', 'magnet', 'loop', [
      { frame: 1, from_ms: 0, to_ms: 800, duration_ms: 800 },
      { frame: 'loop [1,2] @360ms', from_ms: 800, to_ms: null, note: 'pull 지속 구간 순환' },
    ]),
    loopAnim('walk', '이동 중 (isWalking)', 'magnet', [0, 2], 360),
    holdAnim('idle', '정지 대기', 'magnet', 0),
  ],
  skeleton: [
    timelineAnim('bone_ring', '뼈 고리 충격파 방출 (windup/active/recover)', 'skeletonBoneRing', 'once', evenSteps(6, 1000)),
    timelineAnim('collapse', 'skeletonCore 상태, bodyActionAt 이후 0~320ms', 'skeletonCollapse', 'once', [
      { frame: 0, from_ms: 0, to_ms: 85, duration_ms: 85 },
      { frame: 1, from_ms: 85, to_ms: 200, duration_ms: 115 },
      { frame: 2, from_ms: 200, to_ms: 320, duration_ms: 120 },
    ]),
    timelineAnim('windup', 'phase=windup (폴백)', 'skeleton', 'once', [
      { frame: 1, from_ms: 0, to_ms: 600, duration_ms: 600 },
      { frame: 0, from_ms: 600, to_ms: null, note: 'windup 나머지 구간' },
    ]),
    holdAnim('active', 'phase=active (폴백)', 'skeleton', 2),
    loopAnim('walk', '이동 중 (isWalking)', 'skeleton', WALK_SEQ, 160),
    holdAnim('idle', '정지 대기', 'skeleton', 1),
  ],
  bell: [
    timelineAnim('ring_shockwave', '박자 종 치기·충격파 공명 (windup/bodyActionAt)', 'bellRingShockwave', 'once', evenSteps(6, 1000)),
    holdAnim('action_ring', 'bodyActionAt 이후 0~200ms (폴백)', 'bell', 1),
    loopAnim('windup', 'phase=windup (폴백)', 'bell', WALK_SEQ, 110),
    loopAnim('walk', '이동 중 (isWalking)', 'bell', WALK_SEQ, 200),
    loopAnim('idle', '정지 대기', 'bell', WALK_SEQ, 260),
  ],
  masker: [
    loopAnim('mask_dash', 'maskDashLeft > 0 && !maskDashWarnLeft', 'masker', [0, 2], 90),
    loopAnim('walk', 'phase=hunt && isWalking', 'maskerWalk', LOOP_6_SEQ, 120, '6프레임 720ms 순환'),
    holdAnim('idle', '정지 대기', 'masker', 1),
  ],
  herald: [
    timelineAnim('horn_call', '나팔 숨 모으기·증원 신호 불기 (phase=signal/bodyActionAt)', 'heraldHornCall', 'once', evenSteps(6, 1100)),
    holdAnim('signal', 'phase=signal (폴백)', 'herald', 1),
    holdAnim('action_cast', 'bodyActionAt 이후 0~260ms (폴백)', 'herald', 2),
    holdAnim('idle', '기본 대기·이동', 'herald', 0),
  ],
  lantern: [
    timelineAnim('open_pulse', '등껍질 개방·4방향 공명 발광 (phase=open)', 'lanternOpenPulse', 'once', evenSteps(6, 1000)),
    timelineAnim('open', 'phase=open (폴백)', 'lantern', 'once', [
      { frame: 1, from_ms: 0, to_ms: 120, duration_ms: 120 },
      { frame: 2, from_ms: 120, to_ms: null, note: 'open 종료까지 유지' },
    ]),
    holdAnim('closed', '기본 닫힘 대기·이동', 'lantern', 0),
  ],
  flea: [
    holdAnim('leap_rise', 'leapArc > 0 (상승 폴백)', 'flea', 1),
    holdAnim('leap_fall', 'leapArc > 0 (하강 폴백)', 'flea', 2),
    timelineAnim('windup', 'phase=windup (폴백)', 'flea', 'once', [
      { frame: 2, from_ms: 0, to_ms: 120, duration_ms: 120 },
      { frame: 0, from_ms: 120, to_ms: null, note: 'windup 나머지' },
    ]),
    holdAnim('recover_land', 'phase=recover (0~160ms, 폴백)', 'flea', 2),
    holdAnim('idle', '기본 대기', 'flea', 0),
  ],
  hound: [
    timelineAnim('bleed_bite', '도약 덮치기·출혈 물어뜯기 (windup/lunge/recover)', 'houndBleedBite', 'once', evenSteps(6, 960)),
    holdAnim('windup', 'phase=windup (폴백)', 'hound', 1),
    holdAnim('lunge', 'phase=lunge (폴백)', 'hound', 2),
    timelineAnim('recover', 'phase=recover (폴백)', 'hound', 'once', [
      { frame: 1, from_ms: 0, to_ms: 200, duration_ms: 200 },
      { frame: 0, from_ms: 200, to_ms: null, note: 'recover 나머지' },
    ]),
    loopAnim('walk', '이동 중 (isWalking)', 'hound', WALK_SEQ, 105),
    holdAnim('idle', '정지 대기', 'hound', 0),
  ],
  galewing: [
    loopAnim('fly_loop', '비행 날갯짓 (이동·대기)', 'galewingFlyLoop', LOOP_6_SEQ, 120, '6프레임 720ms 순환'),
    timelineAnim('crosswind_slash', '횡풍 전개·교차 칼바람 베기 (windup/active/recover)', 'galewingCrosswindSlash', 'once', evenSteps(6, 1100)),
    holdAnim('static', '폴백 (1프레임 정적)', 'galewing', 0, '코드 모션(날갯짓 스케일 변형) 병행'),
  ],
  sculptor: [
    timelineAnim('pillar_push', '흙기둥 설치·삽 밀어 발사 (windup/pushDash/recover)', 'sculptorPillarPush', 'once', evenSteps(6, 1100)),
    loopAnim('walk', 'phase=hunt && isWalking', 'sculptorWalk', [0, 1], 120),
    holdAnim('windup', 'phase=windup (폴백)', 'sculptor', 1),
    holdAnim('push_dash', 'phase=pushDash (폴백)', 'sculptor', 2),
    timelineAnim('recover', 'phase=recover (폴백)', 'sculptor', 'once', [
      { frame: 2, from_ms: 0, to_ms: 250, duration_ms: 250 },
      { frame: 0, from_ms: 250, to_ms: null, note: 'recover 나머지' },
    ]),
    holdAnim('idle', '정지 대기', 'sculptor', 0),
  ],
  snail: [
    timelineAnim('frost_slide', '껍질 수납 활주·서리 박격 발사 (windup/bodyActionAt)', 'snailFrostSlide', 'once', evenSteps(6, 1000)),
    holdAnim('action_shot', 'bodyActionAt 이후 0~160ms (폴백)', 'snail', 0),
    loopAnim('walk', '이동 중 (isWalking)', 'snailWalk', LOOP_6_SEQ, 120, '6프레임 720ms 순환'),
    holdAnim('idle', '정지 대기', 'snail', 1),
  ],
  mender: [
    timelineAnim('suture_heal', '봉합 회복 시전·치유 기도 (e.mending=true)', 'menderSutureHeal', 'once', evenSteps(6, 1000)),
    loopAnim('mending', 'e.mending=true (폴백)', 'mender', [0, 0, 1, 0], 200),
    loopAnim('walk', '이동 중 (isWalking)', 'menderWalk', LOOP_6_SEQ, 120, '6프레임 720ms 순환'),
    loopAnim('idle', '정지 대기', 'mender', [0, 1], 480),
  ],
  shotbug: [
    timelineAnim('shard_blast', '유리 산탄 충전·5갈래 발사 반동 (windup/active/recover)', 'shotbugShardBlast', 'once', evenSteps(6, 1000)),
    holdAnim('windup_charge', 'phase=windup && phaseAge > 450ms (폴백)', 'shotbug', 1),
    timelineAnim('active', 'phase=active (폴백)', 'shotbug', 'once', [
      { frame: 1, from_ms: 0, to_ms: 130, duration_ms: 130 },
      { frame: 2, from_ms: 130, to_ms: null, note: 'active 나머지' },
    ]),
    timelineAnim('recover', 'phase=recover (폴백)', 'shotbug', 'once', [
      { frame: 2, from_ms: 0, to_ms: 150, duration_ms: 150 },
      { frame: 0, from_ms: 150, to_ms: null, note: 'recover 나머지' },
    ]),
    holdAnim('idle', '기본 대기·이동', 'shotbug', 0),
  ],
  railCrawler: [
    loopAnim('crawl_loop', '다리 기어가기 (이동 중)', 'railCrawlerCrawlLoop', LOOP_6_SEQ, 120, '6프레임 720ms 순환'),
    timelineAnim('rail_dash_coil', '직선 질주·웅크림·옆구리 폭발 (windup/dash/coil)', 'railCrawlerRailDashCoil', 'once', evenSteps(6, 1200)),
    holdAnim('static', '정지 대기 (1프레임 정적)', 'railCrawler', 0, '코드 모션(coil/shaker/dash dust) 병행'),
  ],
  leech: [
    holdAnim('windup', 'phase=windup (폴백)', 'leech', 0),
    holdAnim('lunge', 'phase=lunge (폴백)', 'leech', 1),
    holdAnim('recover', 'phase=recover (0~200ms, 폴백)', 'leech', 2),
    holdAnim('hop', 'hopProgress < 1 (0~0.3: f1, 0.3~0.65: f2, 이후 f0)', 'leech', 1),
    loopAnim('walk', '이동 중 (isWalking)', 'leech', [0, 2], 160),
    loopAnim('idle', '정지 대기', 'leech', [0, 2], 260),
  ],
  chick: [
    timelineAnim('dive_swoop', '날개 접기 예고·직선 급강하 (windup/lunge)', 'chickDiveSwoop', 'once', evenSteps(6, 840)),
    holdAnim('windup', 'phase=windup (폴백)', 'chick', 2),
    holdAnim('lunge', 'phase=lunge (폴백)', 'chick', 1),
    loopAnim('flap', '기본 대기·이동', 'chick', WALK_SEQ, 100),
  ],
  vanguard: [
    loopAnim('walk', '이동 중 (isWalking), 멈추면 0번', 'vanguard', [0, 1, 2, 3, 4, 5], 140),
    timelineAnim('charge', '방패 낮춤·달굼 예고와 강돌진 (pattern 0: windup/dash/recover)', 'vanguardCharge', 'once', [
      { frame: 0, from_ms: 0, to_ms: 250, duration_ms: 250 },
      { frame: 1, from_ms: 250, to_ms: 500, duration_ms: 250 },
      { frame: 2, from_ms: 500, to_ms: 750, duration_ms: 250 },
      { frame: 3, from_ms: 750, to_ms: 880, duration_ms: 130 },
      { frame: 4, from_ms: 880, to_ms: 1010, duration_ms: 130 },
      { frame: 5, from_ms: 1010, to_ms: 1910, duration_ms: 900 },
    ]),
    timelineAnim('fan_shot', '포구 열기·장전과 5갈래 사격 (pattern 1: windup/recover)', 'vanguardFanShot', 'once', [
      { frame: 0, from_ms: 0, to_ms: 325, duration_ms: 325 },
      { frame: 1, from_ms: 325, to_ms: 650, duration_ms: 325 },
      { frame: 2, from_ms: 650, to_ms: 790, duration_ms: 140 },
      { frame: 3, from_ms: 790, to_ms: 1500, duration_ms: 710 },
    ]),
  ],

  // ===== PARTS / SUMMONS (17) =====
  egg: [
    timelineAnim('hatch_countdown', 'hatchLeft 잔여 시간 기준', 'egg', 'once', [
      { frame: 0, note: 'hatchLeft > 820ms' },
      { frame: 1, note: '330ms < hatchLeft <= 820ms' },
      { frame: 2, note: 'hatchLeft <= 330ms' },
    ]),
  ],
  pillar: [
    holdAnim('procedural', '코드 렌더(전장 기둥)', 'procedural', 0, '스프라이트 시트 없음'),
  ],
  balloonPart: [
    loopAnim('float', '항상 (부유 순환)', 'balloonPart', WALK_SEQ, 270),
  ],
  decoy: [
    holdAnim('procedural', '코드 렌더(분신/미끼)', 'procedural', 0, '스프라이트 시트 없음'),
  ],
  stake: [
    loopAnim('pulse', '박힘·사슬 장력 진동 (상시 순환)', 'stakePulse', LOOP_4_SEQ, 160, '4프레임 640ms 순환'),
    holdAnim('static', '폴백 (drawSprites 단일 이미지)', 'stake', 0, '1프레임 정적'),
  ],
  knot: [
    holdAnim('windup', 'phase=windup', 'knot', 1),
    loopAnim('idle', '기본 대기', 'knot', WALK_SEQ, 480),
  ],
  sapling: [
    timelineAnim('vine_shot', '속박 덩굴 발사 (windup/active/recover)', 'saplingVineShot', 'once', evenSteps(4, 680)),
    loopAnim('sway', '항상 (흔들림 순환)', 'sapling', WALK_SEQ, 270),
  ],
  rootlet: [
    loopAnim('pulse', '맥동·뿌리 보호 (상시 순환)', 'rootletPulse', LOOP_4_SEQ, 160, '4프레임 640ms 순환'),
    holdAnim('static', '폴백 (1프레임 정적)', 'rootlet', 0, '코드 모션(호흡 스케일) 병행'),
  ],
  resobell: [
    holdAnim('action_ring', 'bodyActionAt 이후 0~220ms', 'resobell', 1),
    loopAnim('idle', '기본 진동', 'resobell', WALK_SEQ, 330),
  ],
  cannon: [
    timelineAnim('fire_recoil', 'bodyActionAt 이후 80~300ms', 'cannon', 'once', [
      { frame: 2, from_ms: 80, to_ms: 185, duration_ms: 105 },
      { frame: 3, from_ms: 185, to_ms: 300, duration_ms: 115 },
    ]),
    holdAnim('windup', 'bodyWindupUntil > now', 'cannon', 1),
    holdAnim('idle', '기본 대기', 'cannon', 0),
  ],
  debris: [
    holdAnim('procedural', '코드 렌더(잔해)', 'procedural', 0, '스프라이트 시트 없음'),
  ],
  drum: [
    holdAnim('procedural', '코드 렌더(북)', 'procedural', 0, '스프라이트 시트 없음'),
  ],
  segment: [
    loopAnim('rail_crawler_segment', '궤도 벌레 전용 마디 (parentType=railCrawler, 이동 거리 16px마다 [0,1,2,3] 전환)', 'railCrawlerSegment', [0, 1, 2, 3], 0, '시간이 아닌 이동 거리 기반'),
    loopAnim('crawl_by_distance', '지네 마디 이동 거리 16px마다 [0,1,2,1] 전환 (속도 > 5)', 'segment', WALK_SEQ, 0, '시간이 아닌 이동 거리 기반'),
    holdAnim('idle', '정지 대기', 'segment', 1),
  ],
  bannerFlag: [
    loopAnim('wave', '항상 (깃발 펄럭임)', 'bannerFlag', WALK_SEQ, 160),
  ],
  sabreBlade: [
    holdAnim('static', '폴백 (1프레임 정적)', 'sabreBlade', 0),
  ],
  marshalGate: [
    timelineAnim('slam', '소환 기립·전방 쓰러짐 (summon/slam)', 'marshalGateSlam', 'once', evenSteps(6, 1000)),
    holdAnim('static', '폴백 (1프레임 정적)', 'marshalGate', 0),
  ],
  rubbleWall: [
    timelineAnim('drop', '낙하 안착·균열 진동 (spawn/drop)', 'rubbleWallDrop', 'once', evenSteps(4, 680)),
    holdAnim('static', '폴백 (1프레임 정적)', 'rubbleWall', 0),
  ],
};

module.exports = {
  MONSTER_EXTRA_SHEETS,
  PART_IDS,
  MONSTER_ANIMATIONS,
};
