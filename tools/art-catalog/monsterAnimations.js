// Regular monster and part (54) animation timelines derived directly from
// frontend/src/enemyMotion.js and frontend/src/drawVariants.js.

const WALK_SEQ = [0, 1, 2, 1];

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

const MONSTER_EXTRA_SHEETS = {
  pendulum: ['pendulumAttack'],
  clockhand: ['clockhandAttack'],
  knotstump: ['knotstumpExposed'],
  magnet: ['magnetSlam'],
  skeleton: ['skeletonCollapse'],
  sculptor: ['sculptorWalk'],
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
    holdAnim('windup', 'phase=windup', 'charger', 0),
    holdAnim('charge', 'phase=charge', 'charger', 1),
    holdAnim('recover', 'phase=recover', 'charger', 2),
    loopAnim('walk', '이동 중 (isWalking)', 'charger', [2, 0], 250),
    holdAnim('idle', '정지 대기', 'charger', 2),
  ],
  stalker: [
    loopAnim('sprint', 'phase=hunt && 속도 > 160', 'stalker', WALK_SEQ, 80),
    loopAnim('walk_or_idle', '기본 이동·대기', 'stalker', WALK_SEQ, 110),
  ],
  bomber: [
    loopAnim('fuse', 'phase=fuse (점화 가속)', 'bomber', WALK_SEQ, 55, 'fuseLeft/7 ms (55~140ms 가변)'),
    loopAnim('walk_or_idle', '기본 이동·대기', 'bomber', WALK_SEQ, 120),
  ],
  spitter: [
    timelineAnim('spit', 'bodyActionAt 이후 0~240ms', 'spitter', 'once', [
      { frame: 1, from_ms: 0, to_ms: 90, duration_ms: 90 },
      { frame: 2, from_ms: 90, to_ms: 240, duration_ms: 150 },
    ]),
    holdAnim('aim_charge', 'phase=aim && phaseAge > 380ms', 'spitter', 1),
    holdAnim('idle', '기본 대기·이동', 'spitter', 0),
  ],
  splitter: [
    holdAnim('hop_land', 'hopProgress > 0.86', 'splitter', 2),
    holdAnim('hop_launch', 'hopProgress < 0.33', 'splitter', 1),
    holdAnim('idle', '기본 대기·이동', 'splitter', 0),
  ],
  mite: [
    loopAnim('walk', '이동 중 (isWalking)', 'mite', WALK_SEQ, 120),
    holdAnim('idle', '정지 대기', 'mite', 1),
  ],
  lancer: [
    loopAnim('dash', 'phase=dash', 'lancer', [1, 3], 80),
    loopAnim('walk', 'phase=hunt && 속도 > 8 (drawVariants 폴백)', 'lancer', [0, 1, 2, 3], 240, '4프레임 960ms 순환'),
    holdAnim('idle', '정지 대기', 'lancer', 0),
  ],
  sickler: [
    holdAnim('windup', 'phase=windup', 'sickler', 0),
    loopAnim('walk', '이동 중 (isWalking)', 'sickler', WALK_SEQ, 120),
    holdAnim('idle', '정지 대기', 'sickler', 1),
  ],
  pendulum: [
    holdAnim('attack', 'phase=active (drawVariants 시트 전환)', 'pendulumAttack', 0, '1프레임 정적'),
    holdAnim('idle', '기본 상태', 'pendulum', 0, '1프레임 정적 + 코드 모션'),
  ],
  clockhand: [
    holdAnim('attack', 'phase=active (drawVariants 시트 전환)', 'clockhandAttack', 0, '1프레임 정적'),
    holdAnim('idle', '기본 상태', 'clockhand', 0, '1프레임 정적 + 코드 모션'),
  ],
  bellows: [
    holdAnim('static', '항상 (1프레임 정적)', 'bellows', 0, '코드 모션(windup 팽창 + 사격 반동)'),
  ],
  roller: [
    loopAnim('roll', '이동 중 (isWalking)', 'roller', [0, 1, 0, 2], 150),
    holdAnim('idle', '정지 대기', 'roller', 0),
  ],
  salamander: [
    holdAnim('dash', 'phase=dash', 'salamander', 1),
    holdAnim('active', 'phase=active', 'salamander', 2),
    loopAnim('walk', '이동 중 (isWalking)', 'salamander', WALK_SEQ, 180),
    holdAnim('idle', '정지 대기', 'salamander', 1),
  ],
  balloon: [
    loopAnim('float', '항상 (부유 순환)', 'balloon', WALK_SEQ, 200),
  ],
  shroom: [
    timelineAnim('windup', 'phase=windup', 'shroom', 'once', [
      { frame: 0, from_ms: 0, to_ms: 150, duration_ms: 150 },
      { frame: 1, from_ms: 150, to_ms: null, note: 'windup 종료까지 유지' },
    ]),
    timelineAnim('recover', 'phase=recover', 'shroom', 'once', [
      { frame: 2, from_ms: 0, to_ms: 220, duration_ms: 220 },
      { frame: 0, from_ms: 220, to_ms: null, note: 'recover 종료까지 유지' },
    ]),
    loopAnim('walk', '이동 중 (isWalking)', 'shroom', [0, 2], 240),
    loopAnim('idle', '정지 대기', 'shroom', [0, 2], 540),
  ],
  seeder: [
    holdAnim('windup', 'phase=windup', 'seeder', 1),
    holdAnim('action_shot', 'bodyActionAt 이후 0~260ms', 'seeder', 2),
    loopAnim('walk', '이동 중 (isWalking)', 'seeder', WALK_SEQ, 160),
    loopAnim('idle', '정지 대기', 'seeder', WALK_SEQ, 220),
  ],
  knotstump: [
    loopAnim('exposed', 'armor > 1 (노출 상태)', 'knotstumpExposed', [0, 1], 200),
    holdAnim('static', '기본 상태 (1프레임 정적)', 'knotstump', 0, '코드 모션(호흡·shaker·slammer)'),
  ],
  brood: [
    holdAnim('windup', 'phase=windup', 'brood', 1),
    holdAnim('action_impact', 'bodyActionAt 이후 0~240ms', 'brood', 2),
    loopAnim('walk', '이동 중 (isWalking)', 'brood', WALK_SEQ, 140),
    loopAnim('idle', '정지 대기', 'brood', [0, 1], 480),
  ],
  shellback: [
    holdAnim('windup_or_recover', 'phase=windup 또는 recover', 'shellback', 1),
    loopAnim('spin_active', 'phase=active', 'shellback', [0, 2], 70),
    loopAnim('walk', '이동 중 (isWalking)', 'shellback', WALK_SEQ, 120),
    holdAnim('idle', '정지 대기', 'shellback', 1),
  ],
  banner: [
    loopAnim('walk', '이동 중 (isWalking)', 'banner', WALK_SEQ, 150),
    loopAnim('idle', '정지 대기', 'banner', [1, 2], 480),
  ],
  magnet: [
    holdAnim('slam_windup', 'phase=windup', 'magnetSlam', 0),
    holdAnim('slam_recover', 'phase=recover (bodyActionAt 후 0~260ms)', 'magnetSlam', 1),
    timelineAnim('pull', 'phase=pull', 'magnet', 'loop', [
      { frame: 1, from_ms: 0, to_ms: 800, duration_ms: 800 },
      { frame: 'loop [1,2] @360ms', from_ms: 800, to_ms: null, note: 'pull 지속 구간 순환' },
    ]),
    loopAnim('walk', '이동 중 (isWalking)', 'magnet', [0, 2], 360),
    holdAnim('idle', '정지 대기', 'magnet', 0),
  ],
  skeleton: [
    timelineAnim('collapse', 'skeletonCore 상태, bodyActionAt 이후 0~320ms', 'skeletonCollapse', 'once', [
      { frame: 0, from_ms: 0, to_ms: 85, duration_ms: 85 },
      { frame: 1, from_ms: 85, to_ms: 200, duration_ms: 115 },
      { frame: 2, from_ms: 200, to_ms: 320, duration_ms: 120 },
    ]),
    timelineAnim('windup', 'phase=windup', 'skeleton', 'once', [
      { frame: 1, from_ms: 0, to_ms: 600, duration_ms: 600 },
      { frame: 0, from_ms: 600, to_ms: null, note: 'windup 나머지 구간' },
    ]),
    holdAnim('active', 'phase=active', 'skeleton', 2),
    loopAnim('walk', '이동 중 (isWalking)', 'skeleton', WALK_SEQ, 160),
    holdAnim('idle', '정지 대기', 'skeleton', 1),
  ],
  bell: [
    holdAnim('action_ring', 'bodyActionAt 이후 0~200ms', 'bell', 1),
    loopAnim('windup', 'phase=windup', 'bell', WALK_SEQ, 110),
    loopAnim('walk', '이동 중 (isWalking)', 'bell', WALK_SEQ, 200),
    loopAnim('idle', '정지 대기', 'bell', WALK_SEQ, 260),
  ],
  masker: [
    loopAnim('mask_dash', 'maskDashLeft > 0 && !maskDashWarnLeft', 'masker', [0, 2], 90),
    loopAnim('walk', 'phase=hunt && isWalking', 'masker', WALK_SEQ, 130),
    holdAnim('idle', '정지 대기', 'masker', 1),
  ],
  herald: [
    holdAnim('signal', 'phase=signal', 'herald', 1),
    holdAnim('action_cast', 'bodyActionAt 이후 0~260ms', 'herald', 2),
    holdAnim('idle', '기본 대기·이동', 'herald', 0),
  ],
  lantern: [
    timelineAnim('open', 'phase=open', 'lantern', 'once', [
      { frame: 1, from_ms: 0, to_ms: 120, duration_ms: 120 },
      { frame: 2, from_ms: 120, to_ms: null, note: 'open 종료까지 유지' },
    ]),
    holdAnim('closed', '기본 닫힘 대기·이동', 'lantern', 0),
  ],
  flea: [
    holdAnim('leap_rise', 'leapArc > 0 (상승)', 'flea', 1),
    holdAnim('leap_fall', 'leapArc > 0 (하강)', 'flea', 2),
    timelineAnim('windup', 'phase=windup', 'flea', 'once', [
      { frame: 2, from_ms: 0, to_ms: 120, duration_ms: 120 },
      { frame: 0, from_ms: 120, to_ms: null, note: 'windup 나머지' },
    ]),
    holdAnim('recover_land', 'phase=recover (0~160ms)', 'flea', 2),
    holdAnim('idle', '기본 대기', 'flea', 0),
  ],
  hound: [
    holdAnim('windup', 'phase=windup', 'hound', 1),
    holdAnim('lunge', 'phase=lunge', 'hound', 2),
    timelineAnim('recover', 'phase=recover', 'hound', 'once', [
      { frame: 1, from_ms: 0, to_ms: 200, duration_ms: 200 },
      { frame: 0, from_ms: 200, to_ms: null, note: 'recover 나머지' },
    ]),
    loopAnim('walk', '이동 중 (isWalking)', 'hound', WALK_SEQ, 105),
    holdAnim('idle', '정지 대기', 'hound', 0),
  ],
  galewing: [
    holdAnim('static', '항상 (1프레임 정적)', 'galewing', 0, '코드 모션(날갯짓 스케일 변형)으로 표현'),
  ],
  sculptor: [
    loopAnim('walk', 'phase=hunt && isWalking', 'sculptorWalk', [0, 1], 120),
    holdAnim('windup', 'phase=windup', 'sculptor', 1),
    holdAnim('push_dash', 'phase=pushDash', 'sculptor', 2),
    timelineAnim('recover', 'phase=recover', 'sculptor', 'once', [
      { frame: 2, from_ms: 0, to_ms: 250, duration_ms: 250 },
      { frame: 0, from_ms: 250, to_ms: null, note: 'recover 나머지' },
    ]),
    holdAnim('idle', '정지 대기', 'sculptor', 0),
  ],
  snail: [
    holdAnim('action_shot', 'bodyActionAt 이후 0~160ms', 'snail', 0),
    loopAnim('walk', '이동 중 (isWalking)', 'snail', WALK_SEQ, 200),
    holdAnim('idle', '정지 대기', 'snail', 1),
  ],
  mender: [
    loopAnim('mending', 'e.mending=true', 'mender', [0, 0, 1, 0], 200),
    loopAnim('walk', '이동 중 (isWalking)', 'mender', [1, 2, 1, 0], 140),
    loopAnim('idle', '정지 대기', 'mender', [0, 1], 480),
  ],
  shotbug: [
    holdAnim('windup_charge', 'phase=windup && phaseAge > 450ms', 'shotbug', 1),
    timelineAnim('active', 'phase=active', 'shotbug', 'once', [
      { frame: 1, from_ms: 0, to_ms: 130, duration_ms: 130 },
      { frame: 2, from_ms: 130, to_ms: null, note: 'active 나머지' },
    ]),
    timelineAnim('recover', 'phase=recover', 'shotbug', 'once', [
      { frame: 2, from_ms: 0, to_ms: 150, duration_ms: 150 },
      { frame: 0, from_ms: 150, to_ms: null, note: 'recover 나머지' },
    ]),
    holdAnim('idle', '기본 대기·이동', 'shotbug', 0),
  ],
  railCrawler: [
    holdAnim('static', '항상 (1프레임 정적)', 'railCrawler', 0, '코드 모션(coil/shaker/dash dust)'),
  ],
  leech: [
    holdAnim('windup', 'phase=windup', 'leech', 0),
    holdAnim('lunge', 'phase=lunge', 'leech', 1),
    holdAnim('recover', 'phase=recover (0~200ms)', 'leech', 2),
    holdAnim('hop', 'hopProgress < 1 (0~0.3: f1, 0.3~0.65: f2, 이후 f0)', 'leech', 1),
    loopAnim('walk', '이동 중 (isWalking)', 'leech', [0, 2], 160),
    loopAnim('idle', '정지 대기', 'leech', [0, 2], 260),
  ],
  chick: [
    holdAnim('windup', 'phase=windup', 'chick', 2),
    holdAnim('lunge', 'phase=lunge', 'chick', 1),
    loopAnim('flap', '기본 대기·이동', 'chick', WALK_SEQ, 100),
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
    holdAnim('static', '항상 (drawSprites 단일 이미지)', 'stake', 0, '1프레임 정적'),
  ],
  knot: [
    holdAnim('windup', 'phase=windup', 'knot', 1),
    loopAnim('idle', '기본 대기', 'knot', WALK_SEQ, 480),
  ],
  sapling: [
    loopAnim('sway', '항상 (흔들림 순환)', 'sapling', WALK_SEQ, 270),
  ],
  rootlet: [
    holdAnim('static', '항상 (1프레임 정적)', 'rootlet', 0, '코드 모션(호흡 스케일)'),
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
    loopAnim('crawl_by_distance', '이동 거리 16px마다 [0,1,2,1] 전환 (속도 > 5)', 'segment', WALK_SEQ, 0, '시간이 아닌 이동 거리 기반'),
    holdAnim('idle', '정지 대기', 'segment', 1),
  ],
  bannerFlag: [
    loopAnim('wave', '항상 (깃발 펄럭임)', 'bannerFlag', WALK_SEQ, 160),
  ],
  sabreBlade: [
    holdAnim('static', '항상 (1프레임 정적)', 'sabreBlade', 0),
  ],
  marshalGate: [
    holdAnim('static', '항상 (1프레임 정적)', 'marshalGate', 0),
  ],
  rubbleWall: [
    holdAnim('static', '항상 (1프레임 정적)', 'rubbleWall', 0),
  ],
};

module.exports = {
  MONSTER_EXTRA_SHEETS,
  PART_IDS,
  MONSTER_ANIMATIONS,
};
