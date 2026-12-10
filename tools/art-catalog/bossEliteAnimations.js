// Boss (8) and Elite (24) animation timelines derived directly from
// frontend/src/enemyMotion.js and frontend/src/drawVariants.js.
// Keep this table in sync whenever enemyMotion.js or enemySheetArt.js changes.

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

// Extra sheet keys that belong to a boss/elite character.
const CHARACTER_EXTRA_SHEETS = {
  gatekeeper: ['gatekeeperMace', 'gatekeeperB', 'gatekeeperBMace'],
  rootcrown: ['rootcrownExposed'],
  duelist: ['duelistWalk', 'duelistSlash', 'duelistDash', 'duelistWave'],
  bladedancer: ['bladedancerUnarmed'],
  clockJudge: ['clockJudgeWalk', 'clockJudgeThrust', 'clockJudgeShockwave'],
  sporeShepherd: ['sporeShepherdThrow'],
  gateMarshal: ['gateMarshalMace'],
  mortarHermit: ['mortarHermitWalk'],
};

const BOSS_ELITE_ANIMATIONS = {
  // ===== BOSSES (8) =====
  swordsaint: [
    loopAnim('idle_or_move', '항상 (대기·이동 공통)', 'swordsaint', WALK_SEQ, 320, 'reduced 시 프레임 1 고정'),
  ],

  forge: [
    holdAnim('action_impact', 'bodyActionAt 이후 0~180ms', 'forge', 2),
    holdAnim('windup_or_vent', 'phase=windup 또는 vent', 'forge', 1),
    loopAnim('charge', 'phase=charge', 'forge', WALK_SEQ, 130),
    holdAnim('bump', 'phase=bump', 'forge', 2),
    loopAnim('walk', '이동 중 (isWalking)', 'forge', WALK_SEQ, 240),
    loopAnim('idle', '정지 대기', 'forge', WALK_SEQ, 380),
  ],

  rootcrown: [
    loopAnim('exposed', 'armor > 1 (노출 상태)', 'rootcrownExposed', [0, 1], 400),
    holdAnim('windup', 'phase=windup (drawVariants 폴백)', 'rootcrown', 1),
    holdAnim('active', 'phase=active (drawVariants 폴백)', 'rootcrown', 2),
    holdAnim('idle', '기본 대기 (drawVariants 폴백)', 'rootcrown', 0),
  ],

  gatekeeper: [
    holdAnim('mace_windup', '비격노·비호위·pattern=0, phase=windup', 'gatekeeperMace', 0, '쌍둥이 B는 gatekeeperBMace 사용'),
    holdAnim('mace_recover', '비격노·비호위·pattern=0, phase=recover (bodyActionAt 후 0~260ms)', 'gatekeeperMace', 1, '쌍둥이 B는 gatekeeperBMace 사용'),
    loopAnim('walk', 'phase=hunt && 속도 > 8 (drawVariants 폴백)', 'gatekeeper', WALK_SEQ, 140, '쌍둥이 B는 gatekeeperB 사용'),
    holdAnim('idle', '정지 또는 기타 phase', 'gatekeeper', 1, '쌍둥이 B는 gatekeeperB 사용'),
  ],

  maestro: [
    holdAnim('action_impact', 'bodyActionAt 이후 0~260ms', 'maestro', 2),
    holdAnim('windup', 'phase=windup', 'maestro', 1),
    holdAnim('idle', '기본 대기·이동', 'maestro', 0),
  ],

  stormray: [
    holdAnim('glide', 'phase=glide', 'stormray', 2),
    timelineAnim('action_burst', 'bodyActionAt 이후 0~300ms', 'stormray', 'once', [
      { frame: 0, from_ms: 0, to_ms: 100, duration_ms: 100 },
      { frame: 1, from_ms: 100, to_ms: 200, duration_ms: 100 },
      { frame: 2, from_ms: 200, to_ms: 300, duration_ms: 100 },
    ]),
    loopAnim('leap_up', 'phase=leapUp', 'stormray', WALK_SEQ, 100),
    loopAnim('hunt_move', 'phase=hunt && isWalking', 'stormray', WALK_SEQ, 140),
    loopAnim('idle', '기타 대기·이동', 'stormray', WALK_SEQ, 200),
  ],

  crab: [
    holdAnim('windup', 'phase=windup', 'crab', 1),
    loopAnim('charge', 'phase=charge', 'crab', WALK_SEQ, 120),
    loopAnim('walk', '이동 중 (isWalking)', 'crab', WALK_SEQ, 200),
    holdAnim('idle', '정지 대기', 'crab', 1),
  ],

  centipede: [
    holdAnim('run', 'phase=run', 'centipede', 2),
    loopAnim('coil', 'phase=coil', 'centipede', [0, 1], 300),
    holdAnim('action_impact', 'bodyActionAt 이후 0~200ms', 'centipede', 2),
    holdAnim('windup', 'phase=windup', 'centipede', 1),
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
    holdAnim('windup', 'phase=windup', 'warden', 2),
    holdAnim('active', 'phase=active', 'warden', 0),
    loopAnim('walk', 'phase=hunt && isWalking', 'warden', WALK_SEQ, 200),
    holdAnim('idle', '정지 대기', 'warden', 1),
  ],

  alchemist: [
    holdAnim('recover', 'phase=recover', 'alchemist', 2),
    loopAnim('action_throw', 'bodyActionAt 이후 0~200ms', 'alchemist', [0, 2], 120),
    holdAnim('windup', 'phase=windup', 'alchemist', 0),
    loopAnim('walk', '이동 중 (isWalking)', 'alchemist', WALK_SEQ, 140),
    loopAnim('idle', '정지 대기', 'alchemist', [1, 2], 420),
  ],

  bladedancer: [
    holdAnim('armed_static', '기본 상태 (drawSprites 단일 이미지)', 'bladedancer', 0, '1프레임 정적 스프라이트'),
    holdAnim('unarmed', 'e.unarmed=true', 'bladedancerUnarmed', 0, '1프레임 정적 스프라이트'),
  ],

  smith: [
    holdAnim('windup', 'phase=windup', 'smith', 1),
    holdAnim('vent_or_cooled', 'phase=vent 또는 cooled', 'smith', 0),
    loopAnim('walk', '이동 중 (isWalking)', 'smith', [0, 2], 240),
    holdAnim('idle', '정지 대기', 'smith', 0),
  ],

  scrapper: [
    holdAnim('static', '항상 (drawSprites 단일 이미지)', 'scrapper', 0, '1프레임 정적 스프라이트 + 사격 반동 코드 모션'),
  ],

  gardener: [
    holdAnim('static', '항상 (drawSprites 단일 이미지)', 'gardener', 0, '1프레임 정적 스프라이트 + 내려찍기 눌림 코드 모션'),
  ],

  bogroot: [
    holdAnim('windup', 'phase=windup', 'bogroot', 0),
    holdAnim('action_impact', 'bodyActionAt 이후 0~150ms', 'bogroot', 2),
    holdAnim('recover', 'phase=recover', 'bogroot', 0),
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
    holdAnim('static', '항상 (1프레임 정적)', 'valveKnight', 0, '코드 모션(slammer/lifter/cooled 눌림)만 사용'),
  ],

  scrapCaptain: [
    holdAnim('static', '항상 (1프레임 정적)', 'scrapCaptain', 0, '코드 모션(pattern=0 사격 반동, pattern=1 내려찍기 눌림/lifter)만 사용'),
  ],

  sabreSentinel: [
    holdAnim('static', '항상 (drawSprites 단일 이미지)', 'sabreSentinel', 0, '코드 모션(shaker/돌진 밀림)만 사용'),
  ],

  slagWarden: [
    loopAnim('windup', 'phase=windup', 'slagWarden', [0, 1], 140),
    timelineAnim('action_shot', 'bodyActionAt 이후 0~300ms (drawVariants once 폴백)', 'slagWarden', 'once', [
      { frame: 0, from_ms: 0, to_ms: 100, duration_ms: 100 },
      { frame: 1, from_ms: 100, to_ms: 200, duration_ms: 100 },
      { frame: 2, from_ms: 200, to_ms: 300, duration_ms: 100 },
    ]),
    holdAnim('idle', '기타 대기·이동', 'slagWarden', 0),
  ],

  ventKeeper: [
    loopAnim('windup', 'phase=windup', 'ventKeeper', [0, 1], 120),
    holdAnim('venting', 'phase=venting', 'ventKeeper', 1),
    timelineAnim('exposed', 'phase=exposed', 'ventKeeper', 'once', [
      { frame: 1, from_ms: 0, to_ms: 120, duration_ms: 120 },
      { frame: 2, from_ms: 120, to_ms: 240, duration_ms: 120 },
      { frame: 0, from_ms: 240, to_ms: null, note: 'exposed 나머지 구간' },
    ]),
    holdAnim('idle', '기본 대기·이동', 'ventKeeper', 0),
  ],

  rootBinder: [
    holdAnim('windup', 'phase=windup', 'rootBinder', 1),
    holdAnim('rooting', 'phase=rooting', 'rootBinder', 2),
    holdAnim('recover_snap', 'phase=recover (0~240ms)', 'rootBinder', 3),
    holdAnim('idle', '기본 대기·이동', 'rootBinder', 0),
  ],

  sporeShepherd: [
    timelineAnim('throw', 'phase=windup 또는 recover(bodyActionAt 후 0~330ms)', 'sporeShepherdThrow', 'once', [
      { frame: 0, phase: 'windup', from_ms: 0, to_ms: null, note: 'windup 전체' },
      { frame: 1, phase: 'recover', from_ms: 0, to_ms: 165, duration_ms: 165 },
      { frame: 2, phase: 'recover', from_ms: 165, to_ms: 330, duration_ms: 165 },
    ]),
    loopAnim('walk_or_idle', '기본 대기·이동', 'sporeShepherd', WALK_SEQ, 200),
  ],

  gateMarshal: [
    holdAnim('mace_windup', 'phase=windup', 'gateMarshalMace', 0),
    holdAnim('mace_recover', 'phase=recover (bodyActionAt 후 0~300ms)', 'gateMarshalMace', 1),
    loopAnim('walk', 'phase=hunt && isWalking', 'gateMarshal', WALK_SEQ, 150),
    holdAnim('idle', '정지 대기', 'gateMarshal', 1),
  ],

  echoDrummer: [
    holdAnim('tell_strike', 'phase=windup/echoTell && bodyActionAt 후 0~150ms', 'echoDrummer', 1),
    holdAnim('tell_ready', 'phase=windup/echoTell (기본)', 'echoDrummer', 0),
    timelineAnim('action_beat', 'bodyActionAt 이후 0~300ms (drawVariants once 폴백)', 'echoDrummer', 'once', [
      { frame: 0, from_ms: 0, to_ms: 100, duration_ms: 100 },
      { frame: 1, from_ms: 100, to_ms: 200, duration_ms: 100 },
      { frame: 2, from_ms: 200, to_ms: 300, duration_ms: 100 },
    ]),
    holdAnim('idle', '기타 대기·이동', 'echoDrummer', 0),
  ],

  galeHunter: [
    holdAnim('windup', 'phase=windup', 'galeHunter', 0),
    holdAnim('glide', 'phase=glide', 'galeHunter', 1),
    holdAnim('recover_land', 'phase=recover (0~350ms)', 'galeHunter', 2),
    loopAnim('walk_or_idle', '기본 대기·이동', 'galeHunter', WALK_SEQ, 160),
  ],

  windCaller: [
    timelineAnim('cast', 'phase=recover && bodyActionAt 후 0~300ms', 'windCaller', 'once', [
      { frame: 1, from_ms: 0, to_ms: 150, duration_ms: 150 },
      { frame: 2, from_ms: 150, to_ms: 300, duration_ms: 150 },
    ]),
    holdAnim('idle', '기본 대기·이동·준비', 'windCaller', 0),
  ],

  mortarHermit: [
    loopAnim('walk', 'phase=hunt && isWalking', 'mortarHermitWalk', [0, 1], 120),
    holdAnim('fire_recoil', 'bodyActionAt 이후 0~110ms', 'mortarHermit', 1),
    holdAnim('idle', '정지 대기', 'mortarHermit', 0),
  ],

  rubbleGuard: [
    holdAnim('windup', 'phase=windup', 'rubbleGuard', 0),
    holdAnim('slam_impact', 'phase=recover && bodyActionAt 후 0~180ms', 'rubbleGuard', 1),
    holdAnim('idle_or_recover', '기타 대기·이동·회수 후반', 'rubbleGuard', 2),
  ],

  railRavager: [
    holdAnim('windup', 'phase=windup', 'railRavager', 1),
    loopAnim('crawl', '이동 중 (isWalking)', 'railRavager', WALK_SEQ, 90),
    holdAnim('idle', '정지 대기', 'railRavager', 1),
  ],

  plateStriker: [
    holdAnim('tell_impact', 'phase=windup/flankTell && bodyActionAt 후 0~220ms', 'plateStriker', 2),
    holdAnim('tell_ready', 'phase=windup/flankTell (기본)', 'plateStriker', 1),
    holdAnim('action_impact', 'bodyActionAt 이후 0~260ms', 'plateStriker', 2),
    loopAnim('walk', '이동 중 (isWalking)', 'plateStriker', [0, 2], 240),
    holdAnim('idle', '정지 대기', 'plateStriker', 0),
  ],
};

module.exports = {
  CHARACTER_EXTRA_SHEETS,
  BOSS_ELITE_ANIMATIONS,
};
