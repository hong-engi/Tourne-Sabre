import React, {useEffect, useLayoutEffect, useMemo, useRef, useState} from 'react';
import {createPortal} from 'react-dom';
import {playRewardShower} from './CoinShower';
import {redeemCode} from './cheatCodes';
import PixelCloseIcon from './PixelCloseIcon';
import {resetAccountProgress} from './accountReset';

const {PVE_DIFFICULTIES} = require('./gameRules');
const {DIFFICULTY_DROPS} = require('./metaTree');

export const DIFFICULTY_LABELS = {easy: '쉬움', normal: '일반', hard: '하드', 'super-hard': '슈퍼하드', hell: '지옥'};

const DIFFICULTY_NOTES = {
  easy: '최대 체력이 늘어나며, 증강 두 개를 받고 시작합니다!',
  hard: '내 공격력이 줄어들고, 적이 주는 피해가 늘어납니다.',
  'super-hard': '변칙 개체가 더 많이 등장하고, 내 공격력이 줄어들며, 적이 주는 피해가 크게 늘어납니다.',
  hell: '모든 일반 적이 변칙 개체로 나오고, 내 공격력이 줄어들며, 적이 더 빠르게 움직이고 더 자주 공격하며 주는 피해가 매우 커집니다.',
};

// '일반' 설명은 기본 문구 뒤에 농담 한 줄을 붙이고, 말풍선을 새로 띄울 때마다 다른 줄로 바꾼다.
const SECRET_QUIP = '아래 아래 위 아래 위 아래 위 위';
const NORMAL_QUIPS = [
  '칼은 원래 이 정도로 돕니다.',
  '적들도 오늘은 평범하게 출근했습니다.',
  '표준 규격 칼날, 표준 규격 위기.',
  '오늘의 운세: 무난함.',
  '무난하다는 말에 속으면 안 됩니다.',
  '개발자가 가장 많이 쓰러져 본 난이도입니다.',
  '칼날도 돌고, 인생도 돕니다.',
  '쉬움을 누르지 않은 당신, 멋집니다.',
  '간도 딱 이 정도가 맛있습니다.',
  '적의 기분: 보통.',
  '검집은 오늘도 개점휴업입니다.',
  '적과의 안전거리는 적이 정합니다.',
  '방패는 별매입니다.',
  '돌다 보면 길도 보이고 어지럽기도 합니다.',
  '적이 모여 있는 건 회의 중이라서 그렇습니다.',
  '돌진 베기는 늦잠 잔 기사의 출근길입니다.',
  '한 바퀴만 더 돌고 쉰다고 했습니다.',
  '기사도 뒤로 걸을 수 있습니다. 자주 씁니다.',
  '적에게 등을 보이면 먼저 인사하러 옵니다.',
  '랜덤은 공평합니다. 기분은 별개입니다.',
  '칼은 연마했고 각오는 아직입니다.',
  '투구를 쓰면 표정 관리가 쉽습니다.',
  '적의 공격 예고는 정중한 편입니다.',
  '기사단 체조 첫 동작은 옆으로 피하기입니다.',
  '보스의 자기소개는 보통 바닥부터 시작합니다.',
  '기사단 단체 사진에는 잔상이 찍힙니다.',
  '멀리서 보면 장관이고 가까이서 보면 장판입니다.',
  '사격수의 인사는 유난히 빠릅니다.',
  '보스전에서 가장 인기 있는 자리는 바닥 표시 밖입니다.',
  '오늘의 추천 각도는 살아남는 쪽입니다.',
  '적의 회의 안건은 대체로 당신입니다.',
  '증강을 고르는 동안에는 고민이 제일 강합니다.',
  '발밑이 반짝여서 기뻤던 적이 한 번은 있습니다.',
  '말풍선을 오래 읽어도 검은 어지러워하지 않습니다.',
  '지옥 쪽에서 따뜻한 바람이 불어옵니다.',
  '적이 포위하면 인기 투표라고 생각해 봅니다.',
  '반짝이는 걸 줍다 보면 어디로 가던 중인지 잊습니다.',
  '칼날은 돌고 심장은 뜁니다. 업무 분담입니다.',
  '오늘은 냉정하게 싸우기로 했습니다. 첫 피격 전까지는요.',
  '연습 때는 정말 잘 피했습니다.',
  '적도 나름 최선을 다하고 있습니다. 꽤 티가 납니다.',
  '황금 개체는 퇴근이 빠릅니다.',
  '위급할 땐 칼끝보다 발끝이 먼저입니다.',
  // 게임 팁: 수치가 바뀌어도 틀리지 않도록 규칙만 적는다.
  '팁: 스킬은 알아서 시전되고, 주문은 칸에 표시된 키로 써요.',
  '팁: 돌진 베기는 이동 방향으로 무적 돌진하며 적을 베어냅니다.',
  '팁: 돌진 베기는 돌진하는 동안 무적이고 칼날 피해가 두 배입니다.',
  '팁: 주문 자동 시전은 설정에서 켤 수 있습니다.',
  '팁: 점선 윤곽과 ! 표시는 곧 공격이 온다는 신호입니다.',
  '팁: 금색 고리가 보이면 적을 때릴 기회입니다.',
  '팁: 황금 개체는 경험치를 다섯 배 주지만 금방 사라집니다.',
  '팁: 사격수는 체력이 절반 아래로 떨어지면 더 빨리 쏩니다.',
  '팁: 수문장은 균열 핵을 부숴야 다시 일어나지 못합니다.',
  '팁: 검무사는 검기를 날리는 동안 피해를 더 받습니다.',
  '팁: 위협도가 5 오를 때마다 보스가 나타납니다.',
  '팁: 증강 선택지는 선택지마다 한 번씩 다시 뽑을 수 있습니다.',
  '팁: 보스를 잡으면 증강 선택지가 네 개로 늘어납니다.',
  '팁: 같은 태그 증강을 모으면 시너지가 켜집니다.',
  '팁: 향기 증강은 경험치를 더 멀리서 끌어옵니다.',
  '팁: 부활 비용은 쓸 때마다 두 배가 됩니다.',
  '팁: 리뷰를 남기면 부활에 쓰는 코인을 받습니다.',
  SECRET_QUIP,
];
function pickNormalQuip(previous) {
  const pool = NORMAL_QUIPS.filter(quip => quip !== previous);
  return pool[Math.floor(Math.random() * pool.length)];
}

// 사슬 고리 하나하나를 따로 그려, 잡아당기면 자물쇠 쪽에서 바깥으로 흔들림이 번진다.
// 앞을 보는 둥근 고리와 옆으로 누운 납작한 고리가 번갈아 이어진다(1칸 = 2px).
const CHAIN_PAIRS = 14;
const CHAIN_WIDTH = CHAIN_PAIRS * 7;
const CHAIN_LINK_SHAPES = (() => {
  const links = [];
  for (let k = 0; k < CHAIN_PAIRS; k += 1) {
    const x = k * 7;
    links.push([
      ['var(--chain-hi)', `M${x + 1} 0h3v1h-3z`],
      ['var(--chain-mid)', `M${x} 1h1v2h-1z M${x + 4} 1h1v2h-1z`],
      ['var(--chain-lo)', `M${x + 1} 3h3v1h-3z`],
    ]);
    links.push([
      ['var(--chain-bridge)', `M${x + 4} 1h4v1h-4z`],
      ['var(--chain-lo)', `M${x + 4} 2h4v1h-4z`],
    ]);
  }
  return links;
})();

function randomBetween(min, max) {
  return Math.round((min + Math.random() * (max - min)) * 10) / 10;
}

// 자물쇠(버튼 가운데)에 가까운 고리부터 먼저, 더 크게 흔들린다.
function createChain(chain) {
  const origin = (CHAIN_WIDTH - chain.shift) / 7 - 0.5;
  const links = CHAIN_LINK_SHAPES.map((shape, i) => {
    const distance = Math.abs(i - origin);
    return {
      delay: Math.round(chain.delay + distance * 22 + Math.random() * 18),
      amp: Math.round(Math.max(0.18, 1 - distance / 10) * (0.8 + Math.random() * 0.4) * 100) / 100,
      twist: i % 2 ? -1 : 1,
    };
  });
  return Object.assign({x: 0}, chain, {links});
}

function createLockLayout() {
  const thirdSign = Math.random() < 0.5 ? -1 : 1;
  const third = Math.random() < 0.55
    ? {angle: thirdSign * randomBetween(80, 90), x: randomBetween(-14, 14), y: 0}
    : {angle: thirdSign * randomBetween(4, 12), x: 0, y: randomBetween(-5, 5)};
  return {
    chains: [
      {angle: randomBetween(14, 27), y: randomBetween(-4, 3), shift: randomBetween(-10, 10), delay: 0, dur: 430, dir: 1},
      {angle: randomBetween(-27, -14), y: randomBetween(-3, 4), shift: randomBetween(-10, 10), delay: 26, dur: 490, dir: -1},
      Object.assign({shift: randomBetween(-10, 10), delay: 48, dur: 540, dir: 1}, third),
    ].map(createChain),
    lock: {
      x: randomBetween(-4, 4),
      y: randomBetween(-2, 2),
      tilt: randomBetween(-8, 8),
    },
  };
}

const DIFFICULTY_ORDER = ['easy', 'normal', 'hard', 'super-hard', 'hell'];
const round5 = value => Math.round(value / 5) * 5;
const pctText = ratio => `${Math.round(ratio * 100)}%`;

function buildDifficultyRows() {
  const base = PVE_DIFFICULTIES.normal;
  const baseDrop = DIFFICULTY_DROPS.normal;
  const sealTotal = drop =>
    [1, 1, 2, 2].reduce((sum, b) => sum + (drop.bossSealFixed != null ? drop.bossSealFixed : b + (drop.bossSealBonus || 0)), 0)
    + 12 * 0.35 * (1 + (drop.elitePackSealBonus || 0));
  const essenceTotal = drop =>
    drop.bossEssenceByIndex.reduce((a, b) => a + b, 0) + 12 * (drop.elitePackEssenceChance || 0);
  const baseSeal = sealTotal(baseDrop);
  const baseEssence = essenceTotal(baseDrop);

  const combat = [
    {label: '내 최대 체력', values: DIFFICULTY_ORDER.map(d => pctText(PVE_DIFFICULTIES[d].playerHp / base.playerHp))},
    {label: '내 공격력', values: DIFFICULTY_ORDER.map(d => pctText(PVE_DIFFICULTIES[d].attack / base.attack))},
    {label: '적 체력', values: DIFFICULTY_ORDER.map(d => pctText((PVE_DIFFICULTIES[d].enemyHp ?? 1) / (base.enemyHp ?? 1)))},
    {label: '적 공격력', values: DIFFICULTY_ORDER.map(d => pctText((PVE_DIFFICULTIES[d].enemyAttack ?? 1) / (base.enemyAttack ?? 1)))},
    {label: '적 이동 속도', values: DIFFICULTY_ORDER.map(d => pctText((PVE_DIFFICULTIES[d].enemySpeed ?? 1) / (base.enemySpeed ?? 1)))},
    {label: '적 공격 속도', values: DIFFICULTY_ORDER.map(d => pctText(1 + (PVE_DIFFICULTIES[d].enemyHaste || 0)))},
    {label: '변칙 개체 확률', values: DIFFICULTY_ORDER.map(d => pctText(PVE_DIFFICULTIES[d].variantChance ?? 0))},
    {label: '변칙 추가 경험치', values: DIFFICULTY_ORDER.map(d => PVE_DIFFICULTIES[d].variantChance === 0 ? '-' : pctText(PVE_DIFFICULTIES[d].variantBonusXp ?? 1))},
    {label: '시작 증강', values: DIFFICULTY_ORDER.map(d => PVE_DIFFICULTIES[d].startingAugments ? `+${PVE_DIFFICULTIES[d].startingAugments}개` : '-')},
  ];
  const rewards = [
    {label: '에메랄드 결정', values: DIFFICULTY_ORDER.map(d => pctText(DIFFICULTY_DROPS[d].shardMult / baseDrop.shardMult))},
    {label: '보스 인장', values: DIFFICULTY_ORDER.map(d => d === 'normal' ? '100%' : `약 ${round5((sealTotal(DIFFICULTY_DROPS[d]) / baseSeal) * 100)}%`)},
    {label: '초월 정수', values: DIFFICULTY_ORDER.map(d => d === 'normal' ? '100%' : `약 ${round5((essenceTotal(DIFFICULTY_DROPS[d]) / baseEssence) * 100)}%`)},
  ];
  return [
    {section: '전투', rows: combat},
    {section: '보상', rows: rewards},
  ];
}

function DifficultyInfoModal({difficulty, unlockedDifficulties, onClose}) {
  const sections = useMemo(buildDifficultyRows, []);
  const columns = DIFFICULTY_ORDER.map((value, index) => ({value, index}))
    .filter(({value}) => !unlockedDifficulties || unlockedDifficulties.includes(value));
  useEffect(() => {
    const onKeyDown = event => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [onClose]);

  return createPortal(
    <div className="difficulty-info-backdrop" onClick={onClose}>
      <div className="difficulty-info-modal" role="dialog" aria-modal="true" aria-labelledby="difficulty-info-title"
        onClick={event => event.stopPropagation()}>
        <header className="difficulty-info-header">
          <h2 id="difficulty-info-title">난이도 상세 비교</h2>
          <button type="button" className="difficulty-info-close" aria-label="닫기" onClick={onClose}>
            <PixelCloseIcon size={16}/>
          </button>
        </header>
        <div className="difficulty-info-table-wrap">
          <table className="difficulty-info-table">
            <thead>
              <tr>
                <th scope="col">항목</th>
                {columns.map(({value}) => (
                  <th key={value} scope="col" data-difficulty={value} className={difficulty === value ? 'is-current' : undefined}>
                    {DIFFICULTY_LABELS[value]}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {sections.map(({section, rows}) => (
                <React.Fragment key={section}>
                  <tr className="difficulty-info-section">
                    <th scope="rowgroup" colSpan={columns.length + 1}>{section}</th>
                  </tr>
                  {rows.map(row => (
                    <tr key={row.label}>
                      <th scope="row">{row.label}</th>
                      {columns.map(({value, index}) => (
                        <td key={value} className={difficulty === value ? 'is-current' : undefined}>
                          {row.values[index]}
                        </td>
                      ))}
                    </tr>
                  ))}
                </React.Fragment>
              ))}
            </tbody>
          </table>
        </div>
        <p className="difficulty-info-footnote">일반 난이도(100%) 기준이며, 보스 인장·초월 정수는 평균 획득량 근사치입니다.</p>
      </div>
    </div>,
    document.body,
  );
}

const DIFFICULTY_HOLD_MS = 350;

export function DifficultySelector({difficulty, unlockedDifficulties, onChange, disabled = false}) {
  const root = useRef(null);
  const tooltipRef = useRef(null);
  const touchPress = useRef(null);
  const [hovered, setHovered] = useState(null);
  const [held, setHeld] = useState(null);
  const [infoOpen, setInfoOpen] = useState(false);
  const [chainPull, setChainPull] = useState(null);
  const lockLayouts = useMemo(
    () => Object.fromEntries(Object.keys(DIFFICULTY_LABELS).map(key => [key, createLockLayout()])),
    [],
  );
  useEffect(() => () => clearTimeout(touchPress.current?.timer), []);
  const startTouchPress = (event, value) => {
    if (!event.isPrimary) return;
    clearTimeout(touchPress.current?.timer);
    touchPress.current = null;
    setHeld(null);
    if (event.pointerType !== 'touch') return;

    setHovered(null);
    const press = {pointerId: event.pointerId, opened: false};
    press.timer = setTimeout(() => {
      press.opened = true;
      setHeld(value);
    }, DIFFICULTY_HOLD_MS);
    touchPress.current = press;
  };
  const endTouchPress = event => {
    const press = touchPress.current;
    if (!press || press.pointerId !== event.pointerId) return;
    clearTimeout(press.timer);
    setHeld(null);
  };
  const shown = infoOpen ? null : held || hovered;
  const quip = useRef(null);
  const quipFor = useRef(null);
  if (shown !== quipFor.current) {
    quipFor.current = shown;
    if (shown === 'normal') quip.current = pickNormalQuip(quip.current);
  }
  const normalQuip = quip.current || NORMAL_QUIPS[0];
  const normalNote = normalQuip === SECRET_QUIP ? normalQuip : `기본 난이도입니다. ${normalQuip}`;
  useLayoutEffect(() => {
    const tooltip = tooltipRef.current;
    if (!tooltip) return undefined;

    const updatePosition = () => {
      const anchor = tooltip.parentElement.getBoundingClientRect();
      const width = tooltip.offsetWidth;
      const centeredLeft = anchor.left + (anchor.width - width) / 2;
      const margin = 12;
      const viewportWidth = document.documentElement.clientWidth;
      const left = Math.max(margin, Math.min(centeredLeft, viewportWidth - width - margin));
      tooltip.style.setProperty('--difficulty-note-shift', `${left - centeredLeft}px`);
    };

    updatePosition();
    const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(updatePosition) : null;
    observer?.observe(root.current);
    observer?.observe(tooltip);
    window.addEventListener('resize', updatePosition);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', updatePosition);
    };
  }, [shown]);
  return <div ref={root} className="lobby-difficulty">
    <div className="settings-segment" role="radiogroup" aria-label="난이도">
      {Object.entries(DIFFICULTY_LABELS).map(([value, label]) => {
        const locked = unlockedDifficulties ? !unlockedDifficulties.includes(value) : false;
        const pullCount = chainPull?.difficulty === value ? chainPull.count : 0;
        const note = locked ? '성흔에서 이 난이도를 해금할 수 있습니다.'
          : value === 'normal' ? normalNote : DIFFICULTY_NOTES[value];
        return <span key={value} className="lobby-difficulty-item"
          onPointerEnter={event => { if (event.pointerType === 'mouse') setHovered(value); }}
          onPointerLeave={event => { if (event.pointerType === 'mouse') setHovered(current => current === value ? null : current); }}>
          <button type="button" role="radio" aria-checked={difficulty === value} disabled={disabled}
            aria-disabled={locked || undefined}
            data-difficulty={value}
            aria-describedby={note && shown === value ? `difficulty-note-${value}` : undefined}
            className={`settings-option${difficulty === value ? ' settings-option-on' : ''}`}
            onPointerDown={event => startTouchPress(event, value)}
            onPointerUp={endTouchPress}
            onPointerCancel={endTouchPress}
            onLostPointerCapture={endTouchPress}
            onContextMenu={event => { if (touchPress.current) event.preventDefault(); }}
            onClick={event => {
              if (event.detail && touchPress.current?.opened) return;
              if (locked) setChainPull(previous => ({difficulty: value, count: (previous?.count || 0) + 1}));
              else onChange(value);
            }}>{label}{locked && <span key={pullCount} aria-hidden="true"
              className={`difficulty-lock-overlay${pullCount ? ' difficulty-lock-rattling' : ''}`}>
              <span className="difficulty-chains">
                {lockLayouts[value].chains.map((chain, index) => (
                  <span key={index} className="difficulty-chain-track" data-layer={index}
                    style={{
                      '--chain-angle': `${chain.angle}deg`,
                      '--chain-x': `${chain.x}px`,
                      '--chain-y': `${chain.y}px`,
                      '--chain-shift': `${chain.shift}px`,
                      '--rattle-delay': `${chain.delay}ms`,
                      '--rattle-dur': `${chain.dur}ms`,
                      '--rattle-dir': chain.dir,
                    }}>
                    <svg className="difficulty-chain-strand" width={CHAIN_WIDTH * 2} height="8"
                      viewBox={`0 0 ${CHAIN_WIDTH} 4`} shapeRendering="crispEdges">
                      {CHAIN_LINK_SHAPES.map((shape, linkIndex) => (
                        <g key={linkIndex} className="difficulty-chain-link"
                          style={{
                            '--link-delay': `${chain.links[linkIndex].delay}ms`,
                            '--link-amp': chain.links[linkIndex].amp,
                            '--link-twist': chain.links[linkIndex].twist,
                          }}>
                          {shape.map(part => <path key={part[1]} fill={part[0]} d={part[1]}/>)}
                        </g>
                      ))}
                    </svg>
                  </span>
                ))}
              </span>
              <span className="difficulty-lock-wrap"
                style={{
                  '--lock-x': `${lockLayouts[value].lock.x}px`,
                  '--lock-y': `${lockLayouts[value].lock.y}px`,
                  '--lock-tilt': `${lockLayouts[value].lock.tilt}deg`,
                }}>
                <svg className="difficulty-lock" width="16" height="20" viewBox="0 0 8 10" shapeRendering="crispEdges">
                  <path fill="#e6edf4" d="M2 0h4v1H2z M1 1h1v3H1z"/>
                  <path fill="#aeb9c6" d="M2 1h1v1H2z M5 1h1v1H5z"/>
                  <path fill="#6f7b89" d="M6 1h1v3H6z"/>
                  <path fill="#2b333c" d="M2 3h1v1H2z M5 3h1v1H5z"/>
                  <path fill="#fbe7ad" d="M0 4h7v1H0z"/>
                  <path fill="#c99a42" d="M7 4h1v1H7z"/>
                  <path fill="#e8c06a" d="M0 5h1v3H0z"/>
                  <path fill="#d4a64c" d="M1 5h6v3H1z"/>
                  <path fill="#a2742a" d="M7 5h1v4H7z"/>
                  <path fill="#b0822f" d="M0 8h7v1H0z"/>
                  <path fill="#5e3e17" d="M0 9h8v1H0z"/>
                  <path fill="#fff4cf" d="M1 5h1v1H1z M6 7h1v1H6z"/>
                  <path fill="#2a180a" d="M3 5h2v1H3z M3 6h2v1H3z"/>
                  <path fill="#4a2e12" d="M3 7h2v1H3z"/>
                </svg>
              </span>
            </span>}</button>
          {note && shown === value &&
            <span ref={tooltipRef} id={`difficulty-note-${value}`} role="tooltip"
              className="lobby-difficulty-note" data-difficulty={value}>
              {note}
            </span>}
        </span>;
      })}
    </div>
    <button type="button" className="difficulty-info-button" aria-label="난이도 상세 비교" aria-haspopup="dialog"
      onClick={() => setInfoOpen(true)}>
      <svg width="3" height="11" viewBox="0 0 3 11" shapeRendering="crispEdges" aria-hidden="true">
        <path fill="currentColor" d="M0 0h3v3H0z M0 5h3v6H0z"/>
      </svg>
    </button>
    {infoOpen && <DifficultyInfoModal difficulty={difficulty} unlockedDifficulties={unlockedDifficulties}
      onClose={() => setInfoOpen(false)}/>}
  </div>;
}

// 8x8 pixel gear, drawn like the tooltip clock so it stays crisp.
const GEAR = [
  '...##...',
  '.#.##.#.',
  '..####..',
  '####.###',
  '###.####',
  '..####..',
  '.#.##.#.',
  '...##...',
];
function PixelGear() {
  const rects = [];
  GEAR.forEach((row, y) => [...row].forEach((c, x) => { if (c === '#') rects.push(<rect key={`${x}-${y}`} x={x} y={y} width="1" height="1"/>); }));
  return <svg className="settings-gear" viewBox="0 0 8 8" width="16" height="16" shapeRendering="crispEdges" aria-hidden="true" focusable="false">{rects}</svg>;
}

export function SettingsButton({onClick, expanded}) {
  return <button type="button" className="settings-button lobby-dock-button" aria-expanded={expanded} onClick={onClick}>
    <PixelGear/><span>설정</span>
  </button>;
}

const RESET_STEPS = [
  {title: '계정을 초기화할까요?', body: '모든 재화, 진행 사항, 해금 요소가 사라집니다.', layout: 'row'},
  {title: '정말 초기화할까요?', body: '되돌릴 수 없습니다. 성흔·계약·스킨·업적이 모두 삭제됩니다.', layout: 'row-reverse'},
  {title: '마지막 확인입니다', body: '확인을 누르면 즉시 초기화되고 게임이 새로 시작됩니다.', layout: 'column-reverse'},
];

export function AccountResetRow({accountId}) {
  const dialog = useRef(null);
  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const current = RESET_STEPS[step];
  const close = () => { dialog.current?.close(); setStep(0); };
  const confirm = async () => {
    if (step < RESET_STEPS.length - 1) { setStep(step + 1); return; }
    setBusy(true);
    const ok = await resetAccountProgress(accountId);
    if (ok) { window.location.reload(); return; }
    setBusy(false);
    setFailed(true);
    close();
  };
  return <div className="settings-account">
    <div className="settings-row">
      <span className="settings-label">계정 초기화</span>
      <button type="button" className="settings-option" aria-haspopup="dialog" onClick={() => {
        setFailed(false);
        setStep(0);
        dialog.current.showModal();
      }}>초기화</button>
    </div>
    {failed && <span className="settings-account-status" role="alert">초기화하지 못했습니다. 다시 시도해 주세요.</span>}
    <dialog ref={dialog} className="account-sign-in-dialog" aria-labelledby="account-reset-title"
      onClose={() => setStep(0)}
      onKeyDown={event => { if (event.key === 'Escape') event.stopPropagation(); }}>
      <h2 id="account-reset-title">{current.title}</h2>
      <p>{current.body}</p>
      <p>{step + 1} / {RESET_STEPS.length}</p>
      <div className="account-dialog-actions" style={{flexDirection: current.layout, alignItems: 'center'}}>
        <button type="button" className="mode-switch-btn" disabled={busy} onClick={close}>취소</button>
        <button type="button" className="mode-switch-btn" disabled={busy} onClick={confirm}>
          {step === RESET_STEPS.length - 1 ? (busy ? '초기화 중…' : '모두 삭제') : '확인'}
        </button>
      </div>
    </dialog>
  </div>;
}

export function LowSpecToggle({enabled, onChange, recommended = false, onDismissRecommendation}) {
  if (!onChange) return null;
  return <button type="button" className={`setting-toggle${enabled ? ' setting-on' : ''}${recommended ? ' settings-recommended' : ''}`}
    role="switch" aria-checked={enabled} aria-describedby={recommended ? 'mode-recommendation-lowSpec' : undefined}
    onClick={() => {
      onChange(recommended ? true : !enabled);
      if (recommended) onDismissRecommendation?.('lowSpec');
    }}>
    <span className="setting-switch" aria-hidden="true"><span/></span>
    <strong>저사양 모드{recommended && <span className="settings-recommendation-tag">추천</span>}</strong>
  </button>;
}

export function SpellAutoToggle({enabled, onChange}) {
  if (!onChange) return null;
  return <button type="button" className={`setting-toggle${enabled ? ' setting-on' : ''}`}
    role="switch" aria-checked={enabled} onClick={() => onChange(!enabled)}>
    <span className="setting-switch" aria-hidden="true"><span/></span>
    <strong>주문도 자동 시전</strong>
  </button>;
}

export function TouchMoveSelector({mode, onChange}) {
  if (!onChange) return null;
  return <div className="settings-row">
    <span className="settings-label" id="settings-touch-move-label">터치 이동</span>
    <div className="settings-segment" role="radiogroup" aria-labelledby="settings-touch-move-label">
      {[['joystick', '조이스틱'], ['follow', '터치 위치']].map(([value, label]) =>
        <button key={value} type="button" role="radio" aria-checked={mode === value}
          className={`settings-option${mode === value ? ' settings-option-on' : ''}`}
          onClick={() => onChange(value)}>{label}</button>)}
    </div>
  </div>;
}

const MODE_RECOMMENDATIONS = {
  lowSpec: {
    title: '저사양 모드 추천',
    message: '플레이 중 화면이 자주 끊겼어요. 저사양 모드로 화면을 그리는 부담을 줄일까요?',
  },
};

export function ModeRecommendation({kind, onEnable, onSkip}) {
  const recommendation = MODE_RECOMMENDATIONS[kind];
  if (!recommendation) return null;
  return <section id={`mode-recommendation-${kind}`} className={`mode-recommendation mode-recommendation-${kind}`} aria-label={recommendation.title}>
    <p>{recommendation.message}</p>
    <div className="mode-recommendation-actions">
      <button type="button" onClick={onEnable}>저사양 모드 켜기</button>
      <button type="button" className="mode-recommendation-skip" onClick={onSkip}>건너뛰기</button>
    </div>
  </section>;
}

export default function SettingsMenu({onBack, nickname, onNicknameChange, nicknameSaved = true, savingNickname, nicknameSaveFailed,
  lowSpec = false, onLowSpecChange, controlMode, onControlModeChange, touchMoveMode = 'joystick', onTouchMoveModeChange,
  spellAuto, onSpellAutoChange, recommendations = [], onDismissRecommendation, tutorialAction, accountSection, accountId}) {
  const [nicknameDraft, setNicknameDraft] = useState(nickname);
  useEffect(() => setNicknameDraft(nickname), [nickname]);
  const trimmedNickname = nicknameDraft?.trim();
  const canSaveNickname = trimmedNickname && (!nicknameSaved || trimmedNickname !== nickname) && !savingNickname;
  const recommended = new Set(recommendations);
  const [codeDraft, setCodeDraft] = useState('');
  const [codeBusy, setCodeBusy] = useState(false);
  const codeDialog = useRef(null);
  const submitCode = async event => {
    event.preventDefault();
    if (!codeDraft.trim() || codeBusy) return;
    setCodeBusy(true);
    try {
      const result = await redeemCode(codeDraft);
      playRewardShower(null, result.label, result.icons);
      if (result.ok) {
        setCodeDraft('');
        codeDialog.current?.close();
      }
    } finally {
      setCodeBusy(false);
    }
  };

  return <div className="lobby-settings">
    <header className="lobby-settings-header">
      <h1 className="settings-title">설정</h1>
      <button type="button" className="settings-button lobby-settings-back"
        aria-label="뒤로가기" onClick={onBack}>
        <svg viewBox="0 0 8 8" width="24" height="24" shapeRendering="crispEdges" aria-hidden="true" focusable="false">
          <path fill="currentColor" d="M3 1h1v2h4v2H4v2H3V6H2V5H1V3h1V2h1z"/>
        </svg>
      </button>
    </header>
    {recommendations.map(kind => <ModeRecommendation key={kind} kind={kind}
      onEnable={() => {
        if (kind === 'lowSpec') onLowSpecChange?.(true);
        onDismissRecommendation?.(kind);
      }}
      onSkip={() => onDismissRecommendation?.(kind)}/>) }
    {onNicknameChange && <section className="settings-group">
      <form className="settings-nickname" onSubmit={event => {
        event.preventDefault();
        if (!canSaveNickname) return;
        onNicknameChange(trimmedNickname);
        setNicknameDraft(trimmedNickname);
      }}>
        <label className="settings-label" htmlFor="player-name">닉네임</label>
        <div className="settings-nickname-controls">
          <input id="player-name" maxLength={18} value={nicknameDraft} onChange={event => setNicknameDraft(event.target.value)}
            disabled={savingNickname} autoComplete="off"/>
          <button type="submit" className="settings-option" disabled={!canSaveNickname}>{savingNickname ? '저장 중…' : '저장'}</button>
        </div>
        {nicknameSaveFailed && <span role="alert">닉네임을 저장하지 못했습니다. 다시 시도해 주세요.</span>}
      </form>
    </section>}
    <section className="settings-group">
      <LowSpecToggle enabled={lowSpec} onChange={onLowSpecChange} recommended={recommended.has('lowSpec')} onDismissRecommendation={onDismissRecommendation}/>
      <SpellAutoToggle enabled={spellAuto} onChange={onSpellAutoChange}/>
      <div className="settings-row">
        <span className="settings-label" id="settings-control-label">조작 방식</span>
        <div className="settings-segment" role="radiogroup" aria-labelledby="settings-control-label">
          {[['keyboard', '키보드'], ['touch', '터치']].map(([value, label]) =>
            <button key={value} type="button" role="radio" aria-checked={controlMode === value}
              className={`settings-option${controlMode === value ? ' settings-option-on' : ''}`}
              onClick={() => onControlModeChange(value)}>{label}</button>)}
        </div>
      </div>
      {controlMode === 'touch' && <TouchMoveSelector mode={touchMoveMode} onChange={onTouchMoveModeChange}/>}
    </section>
    <section className="settings-group settings-group-minor">
      {tutorialAction}
      {accountSection}
      <div className="settings-row">
        <span className="settings-label">코드 입력</span>
        <button type="button" className="settings-option" aria-haspopup="dialog"
          onClick={() => codeDialog.current.showModal()}>입력</button>
      </div>
      <dialog ref={codeDialog} className="account-sign-in-dialog" aria-labelledby="settings-code-title"
        onClose={() => setCodeDraft('')}
        onKeyDown={event => { if (event.key === 'Escape') event.stopPropagation(); }}>
        <h2 id="settings-code-title">코드 입력</h2>
        <form className="settings-nickname" onSubmit={submitCode}>
          <input id="settings-code" aria-labelledby="settings-code-title" maxLength={24} value={codeDraft}
            onChange={event => setCodeDraft(event.target.value)} disabled={codeBusy}
            autoComplete="off" autoCapitalize="off" spellCheck={false}/>
          <div className="account-dialog-actions">
            <button type="button" className="mode-switch-btn" disabled={codeBusy} onClick={() => codeDialog.current.close()}>취소</button>
            <button type="submit" className="mode-switch-btn" disabled={!codeDraft.trim() || codeBusy}>입력</button>
          </div>
        </form>
      </dialog>
      <AccountResetRow accountId={accountId}/>
    </section>
  </div>;
}
