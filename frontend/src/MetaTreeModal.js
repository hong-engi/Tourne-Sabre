import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import DescriptionText from './DescriptionText';
import PixelNightSky from './PixelNightSky';
import { PixelDisc, PixelLinks } from './PixelConstellation';
import { UpgradeGems } from './SkillStars';
import PixelCloseIcon from './PixelCloseIcon';
import ContractBoard from './ContractBoard';
import SkinCarousel from './SkinCarousel';
import MetaTreeTutorial, { META_TUTORIAL_NODE, useMetaTreeTutorial } from './MetaTreeTutorial';
import { META_ICONS, META_BRANCH_EMBLEMS, META_NODE_ICONS } from './metaArt';
import './meta-tree.css';
import { formatAmount } from './almighty';
import { localUnlockMode } from './localUnlockMode';
import { installDescTip } from './DescriptionText';
const {
  META_NODES,
  NODE_MAP,
  nextCostOf,
  canUpgradeNode,
  allNodesMaxed,
  heartProgress,
} = require('./metaTree');
const {
  getWallet,
  getMetaState,
  upgradeMetaNode,
  respecMetaTree,
  toggleMetaUnlock,
  subscribeMeta,
} = require('./metaStore');

const NODE_POS = {
  core_sword_heart: [500, 556],

  // Left: 도전의 성운 (power, 16 nodes)
  b1_hp: [419, 471],
  unlock_diff_easy: [305, 530],
  unlock_diff_hard: [420, 385],
  b1_atk: [353, 389],
  unlock_slot_skill4: [347, 313],
  unlock_skills_tactical: [377, 233],
  unlock_skill_upgrade_max: [315, 160],
  unlock_skills_arcane: [239, 106],
  unlock_start_skill_pick: [336, 98],
  b1_length: [262, 343],
  unlock_synergy_element: [221, 241],
  unlock_boss_mid: [286, 470],
  b1_boss_bounty: [159, 524],
  unlock_boss_late: [159, 437],
  b1_last_stand: [138, 329],
  unlock_transcendent_power: [176, 178],

  // Center: 변칙의 성운 (tempo, 14 nodes)
  b2_speed: [520, 438],
  b2_spin: [494, 334],
  b2_haste: [555, 330],
  b2_crit_chance: [435, 263],
  b2_crit_dmg: [415, 176],
  unlock_synergy_tactical: [501, 244],
  unlock_transcendent_tempo: [486, 139],
  unlock_slot_spell2: [597, 227],
  unlock_spells_tactical: [583, 140],
  unlock_variant_t1: [607, 360],
  unlock_diff_superhard: [683, 252],
  unlock_variant_t2: [640, 177],
  unlock_diff_hell: [706, 148],
  unlock_contracts: [643, 70],

  // Right: 운명의 성운 (fortune, 12 nodes)
  b3_magnet_jackpot: [624, 452],
  unlock_variant_golden: [697, 381],
  b3_xp_golden: [776, 294],
  unlock_field_events: [847, 204],
  unlock_synergy_fortune: [770, 425],
  b3_synergy_focus: [819, 360],
  unlock_synergy_chaos: [898, 297],
  b3_lucky_reroll: [666, 528],
  b3_ban_extra: [781, 530],
  unlock_transcendent_fortune: [847, 462],
  b3_fate_surge: [897, 507],
  b3_double_pick: [813, 585],
};

const KEYSTONE_LABELS = {
  unlock_diff_easy: '쉬움',
  unlock_diff_hard: '하드',
  unlock_diff_superhard: '슈퍼하드',
  unlock_diff_hell: '지옥',
  unlock_slot_skill4: '스킬 4칸',
  unlock_skills_tactical: '전술 검술서',
  unlock_skill_upgrade_max: '5강 해금',
  unlock_skills_arcane: '비전 검술서',
  unlock_start_skill_pick: '시작 검술',
  unlock_synergy_element: '화염·제압',
  unlock_transcendent_power: '거신·불굴 초월',
  unlock_slot_spell2: '주문 2칸',
  unlock_spells_tactical: '전술 주문서',
  unlock_synergy_tactical: '공명·시간',
  unlock_transcendent_tempo: '폭풍·관통 초월',
  unlock_boss_mid: '성채·무대',
  unlock_boss_late: '폭풍·철갑',
  b1_last_stand: '최후의 보루',
  unlock_contracts: '계약',
  unlock_field_events: '돌발 이벤트',
  unlock_synergy_fortune: '도박·장난감',
  unlock_synergy_chaos: '변칙·만화경',
  unlock_transcendent_fortune: '스킬 초월',
  b3_double_pick: '더블 찬스',
};

function nodeSizeClass(node) {
  if (KEYSTONE_LABELS[node.id]) return 'size-lg';
  if (node.category === 'mechanic' || node.category === 'unlock_variant' || node.category === 'unlock_augment' || node.category === 'crit') return 'size-md';
  return 'size-sm';
}

function NodeGlyph({ id, category, size }) {
  const icon = META_NODE_ICONS[id];
  if (icon) {
    return (
      <svg width={size} height={size} viewBox={icon.viewBox} className="meta-node-icon" aria-hidden="true">
        <image href={icon.url} width="16" height="16" />
      </svg>
    );
  }
  if (category === 'stat') {
    return (
      <svg width={size} height={size} viewBox="1.75 1.75 10.5 10.5" aria-hidden="true" shapeRendering="crispEdges">
        <rect x="6" y="2" width="2" height="10" fill="currentColor" />
        <rect x="2" y="6" width="10" height="2" fill="currentColor" />
      </svg>
    );
  }
  if (category === 'crit') {
    return (
      <svg width={size} height={size} viewBox="0.75 0.75 12.5 12.5" aria-hidden="true" shapeRendering="crispEdges">
        <rect x="6" y="1" width="2" height="12" fill="currentColor" />
        <rect x="1" y="6" width="12" height="2" fill="currentColor" />
        <rect x="4" y="4" width="6" height="6" fill="currentColor" />
      </svg>
    );
  }
  if (category === 'unlock_boss' || category === 'unlock_difficulty') {
    return (
      <svg width={size} height={size} viewBox="0.5 0.5 13 13" aria-hidden="true" shapeRendering="crispEdges">
        <rect x="3" y="2" width="8" height="7" fill="currentColor" />
        <rect x="4" y="9" width="2" height="3" fill="currentColor" />
        <rect x="8" y="9" width="2" height="3" fill="currentColor" />
      </svg>
    );
  }
  if (category === 'unlock_skill' || category === 'unlock_augment' || category === 'unlock_variant') {
    return (
      <svg width={size} height={size} viewBox="0.5 0.5 13 13" aria-hidden="true" shapeRendering="crispEdges">
        <rect x="3" y="2" width="8" height="10" fill="currentColor" />
        <rect x="5" y="4" width="4" height="2" fill="#070d12" />
        <rect x="5" y="8" width="4" height="2" fill="#070d12" />
      </svg>
    );
  }
  return (
    <svg width={size} height={size} viewBox="0.75 0.75 12.5 12.5" aria-hidden="true" shapeRendering="crispEdges">
      <rect x="6" y="1" width="2" height="12" fill="currentColor" />
      <rect x="3" y="4" width="8" height="6" fill="currentColor" />
    </svg>
  );
}

export function PixelShardIcon({ size = 16 }) {
  return <img src={META_ICONS.shard} width={size} height={size} className="meta-px-icon" alt="" aria-hidden="true" />;
}

export function PixelSealIcon({ size = 16 }) {
  return <img src={META_ICONS.seal} width={size} height={size} className="meta-px-icon" alt="" aria-hidden="true" />;
}

export function PixelEssenceIcon({ size = 16 }) {
  return <img src={META_ICONS.essence} width={size} height={size} className="meta-px-icon" alt="" aria-hidden="true" />;
}

export function PixelTreeIcon({ size = 32 }) {
  return <img src={META_ICONS.dockTree} width={size} height={size} className="meta-px-icon" alt="" aria-hidden="true" />;
}

export function PixelContractsIcon({ size = 32 }) {
  return <img src={META_ICONS.dockContracts} width={size} height={size} className="meta-px-icon" alt="" aria-hidden="true" />;
}

export function PixelSkinsIcon({ size = 32 }) {
  return <img src={META_ICONS.dockSkins} width={size} height={size} className="meta-px-icon" alt="" aria-hidden="true" />;
}

export function ShardCounter({ className = '', value }) {
  const [wallet, setWallet] = useState(() => (value != null ? value : getWallet()));
  useEffect(() => {
    installDescTip();
  }, []);
  useEffect(() => {
    if (value != null) {
      setWallet(typeof value === 'number' ? { shards: value, seals: 0, essences: 0 } : value);
      return undefined;
    }
    return subscribeMeta(next => setWallet(next.wallet));
  }, [value]);
  const w = typeof wallet === 'number' ? { shards: wallet, seals: 0, essences: 0 } : (wallet || { shards: 0, seals: 0, essences: 0 });
  return (
    <span className={`shard-counter ${className}`.trim()}>
      <span className="shard-counter-item" data-tip="에메랄드 결정" data-tip-sub="적 처치와 업적 보상으로 얻으며, 성흔 강화와 스킨 구매에 사용합니다." data-effect-detail="" tabIndex={0}>
        <PixelShardIcon /><span>{formatAmount(w.shards)}</span>
      </span>
      <span className="shard-counter-item" data-tip="보스 인장" data-tip-sub="보스·정예 무리 처치와 업적 보상으로 얻으며, 성흔 해금·강화와 스킨 구매에 사용합니다." data-effect-detail="" tabIndex={0}>
        <PixelSealIcon /><span>{formatAmount(w.seals)}</span>
      </span>
      <span className="shard-counter-item" data-tip="초월 정수" data-tip-sub="후반 보스·고난도 정예·황금 개체 처치와 업적 보상으로 얻으며, 고급 성흔 강화와 스킨 구매에 사용합니다." data-effect-detail="" tabIndex={0}>
        <PixelEssenceIcon /><span>{formatAmount(w.essences)}</span>
      </span>
    </span>
  );
}

let pendingOpenMetaTree = null;
export function requestOpenMetaTree(view = 'tree') {
  pendingOpenMetaTree = view;
  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
    window.dispatchEvent(new CustomEvent('open-meta-tree', { detail: { view } }));
  }
}

export function consumePendingMetaTree() {
  const v = pendingOpenMetaTree;
  pendingOpenMetaTree = null;
  return v;
}

function MetaViewDockButton({ view, icon, active = false, onSelect }) {
  return (
    <button
      type="button"
      className={`lobby-dock-button${active ? ' is-active' : ''}`}
      aria-pressed={active || undefined}
      onClick={() => (onSelect ? onSelect(view) : requestOpenMetaTree(view))}
    >
      {icon}<span>{META_VIEW_LABELS[view]}</span>
    </button>
  );
}

export function MetaTreeDockButton(props) {
  return <MetaViewDockButton view="tree" icon={<PixelTreeIcon size={32} />} {...props} />;
}

export function MetaContractsDockButton(props) {
  return <MetaViewDockButton view="contracts" icon={<PixelContractsIcon size={32} />} {...props} />;
}

export function MetaSkinsDockButton(props) {
  return <MetaViewDockButton view="skins" icon={<PixelSkinsIcon size={32} />} {...props} />;
}

export function MetaExchangeButton({ onSelect }) {
  return (
    <button
      type="button"
      className="lobby-exchange-button"
      aria-label="재화 교환소"
      aria-haspopup="dialog"
      title="재화 교환소"
      onClick={onSelect}
    >
      <img src={META_ICONS.exchange} width={24} height={24} alt="" />
      <span className="lobby-exchange-label">교환소</span>
    </button>
  );
}

function CostTag({ cost, wallet }) {
  if (!cost) return <span className="meta-cost-tag is-max">MAX</span>;
  const w = wallet || {};
  const parts = [
    ['shards', PixelShardIcon],
    ['seals', PixelSealIcon],
    ['essences', PixelEssenceIcon],
  ].filter(p => cost[p[0]] > 0);
  if (!parts.length) return null;
  return (
    <span className="meta-cost-tag">
      {parts.map(p => {
        const Icon = p[1];
        return (
          <span key={p[0]} className={`meta-cost-part${(w[p[0]] || 0) < cost[p[0]] ? ' is-short' : ''}`}>
            <Icon size={12} />{cost[p[0]]}
          </span>
        );
      })}
    </span>
  );
}

const DOUBLE_TAP_MS = 350;
const RANK_FILL_MS = 650;
const HEART_ART = [
  '........#........',
  '........#........',
  '........#........',
  '.......###.......',
  '....+..###..+....',
  '.....+.#@#.+.....',
  '......+@@@+......',
  '...###@@@@@###...',
  '#####@@@@@@@#####',
  '...###@@@@@###...',
  '......+@@@+......',
  '.....+.#@#.+.....',
  '....+..###..+....',
  '.......###.......',
  '........#........',
  '........#........',
  '........#........',
];
const HEART_PATHS = (() => {
  const out = { '@': '', '#': '', '+': '' };
  HEART_ART.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) if (out[row[x]] != null) out[row[x]] += `M${x} ${y}h1v1h-1z`;
  });
  return out;
})();
const HEART_OUTLINE = (() => {
  const filled = (x, y) => y >= 0 && y < HEART_ART.length && x >= 0 && x < HEART_ART[y].length && (HEART_ART[y][x] === '#' || HEART_ART[y][x] === '@');
  let d = '';
  for (let y = -1; y <= HEART_ART.length; y++) {
    for (let x = -1; x <= HEART_ART[0].length; x++) {
      if (!filled(x, y) && (filled(x - 1, y) || filled(x + 1, y) || filled(x, y - 1) || filled(x, y + 1))) d += `M${x} ${y}h1v1h-1z`;
    }
  }
  return d;
})();

function PixelHeartStar({ size = 76, fill = 0 }) {
  const rows = Math.round(Math.max(0, Math.min(1, fill)) * HEART_ART.length);
  return (
    <svg className="meta-heart-star" width={size} height={size} viewBox="-1 -1 19 19" aria-hidden="true" shapeRendering="crispEdges">
      <defs>
        <clipPath id="meta-heart-fill-clip"><rect x="-1" y={HEART_ART.length - rows} width="19" height={rows} /></clipPath>
      </defs>
      <g transform="translate(1 1)" className="meta-heart-shade">
        <path d={HEART_PATHS['#']} /><path d={HEART_PATHS['@']} /><path d={HEART_PATHS['+']} />
      </g>
      <path d={HEART_OUTLINE} className="meta-heart-outline" />
      <g className="meta-heart-empty">
        <path d={HEART_PATHS['+']} className="meta-heart-spark" />
        <path d={HEART_PATHS['#']} className="meta-heart-ray" />
        <path d={HEART_PATHS['@']} className="meta-heart-core" />
      </g>
      <g className="meta-heart-fill" clipPath="url(#meta-heart-fill-clip)">
        <path d={HEART_PATHS['+']} className="meta-heart-spark" />
        <path d={HEART_PATHS['#']} className="meta-heart-ray" />
        <path d={HEART_PATHS['@']} className="meta-heart-core" />
      </g>
    </svg>
  );
}
const RESET_ICON = 'M3 1h4v1H3zM8 1h1v1H8zM2 2h1v1H2zM7 2h2v1H7zM1 3h1v1H1zM6 3h3v1H6zM1 4h1v3H1zM9 6h1v1H9zM2 7h1v1H2zM8 7h1v1H8zM3 8h5v1H3z';

function PixelResetIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 10 10" aria-hidden="true" shapeRendering="crispEdges">
      <path d={RESET_ICON} transform="translate(1 1)" className="px-x-shade" />
      <path d={RESET_ICON} fill="currentColor" />
    </svg>
  );
}

const NODE_SIZES = { 'size-sm': 44, 'size-md': 50, 'size-lg': 58 };
const NODE_FRAME_INSET = 6;
const NODE_GLYPH_INSET = NODE_FRAME_INSET + 1;
const BRANCH_NODE_COLORS = {
  power: { owned: '#ffd43b', available: '#7d6420' },
  tempo: { owned: '#3ef0ad', available: '#1d6b50' },
  fortune: { owned: '#cf9bff', available: '#6a3fa0' },
};

const LOCKED_LINE_COLOR = '#2f4a57';
const LOCKED_LINE_DASH = [2, 3];
// 요구 조건은 아니지만 화면에서 이어 주는 보조 연결선: [출발, 도착]
const EXTRA_LINKS = [['unlock_diff_easy', 'b1_boss_bounty']];

function metaTreeLines(metaState, wallet) {
  const lines = [];
  const heartLit = (metaState.ranks.core_sword_heart || 0) > 0 && metaState.disabledUnlocks.indexOf('core_sword_heart') < 0;
  ['b1_hp', 'unlock_diff_easy', 'b2_speed', 'b3_magnet_jackpot'].forEach(rootId => {
    const p = NODE_POS[rootId];
    const palette = BRANCH_NODE_COLORS[(NODE_MAP[rootId] || {}).branch] || BRANCH_NODE_COLORS.power;
    const reachable = (metaState.ranks[rootId] || 0) > 0 || canUpgradeNode(rootId, metaState, wallet);
    const line = { x1: 500, y1: 560, x2: p[0], y2: p[1] };
    if (heartLit || (metaState.ranks[rootId] || 0) > 0) lines.push({ ...line, color: palette.owned, thick: true });
    else if (reachable) lines.push({ ...line, color: '#2b4652' });
    else lines.push({ ...line, color: LOCKED_LINE_COLOR, dash: LOCKED_LINE_DASH });
  });
  const addLink = (reqId, node) => {
    const from = NODE_POS[reqId];
    const to = NODE_POS[node.id];
    if (!from || !to) return;
    const fromNode = NODE_MAP[reqId];
    const crossBranch = fromNode && fromNode.branch !== node.branch;
    const bothOwned = (metaState.ranks[reqId] || 0) > 0 && (metaState.ranks[node.id] || 0) > 0;
    const canBuy = canUpgradeNode(node.id, metaState, wallet);
    const palette = BRANCH_NODE_COLORS[node.branch] || BRANCH_NODE_COLORS.power;
    const base = { x1: from[0], y1: from[1], x2: to[0], y2: to[1] };
    if (bothOwned) lines.push({ ...base, color: palette.owned, thick: true, dash: crossBranch ? [2, 2] : undefined, alpha: crossBranch ? 0.55 : 1 });
    else if (canBuy) lines.push({ ...base, color: palette.available, dash: crossBranch ? [2, 2] : undefined, alpha: crossBranch ? 0.55 : 1 });
    else lines.push({ ...base, color: LOCKED_LINE_COLOR, dash: LOCKED_LINE_DASH, alpha: crossBranch ? 0.55 : 1 });
  };
  META_NODES.forEach(node => (node.requires || []).forEach(reqId => addLink(reqId, node)));
  EXTRA_LINKS.forEach(pair => { if (NODE_MAP[pair[1]]) addLink(pair[0], NODE_MAP[pair[1]]); });
  return lines;
}

const META_VIEW_LABELS = { tree: '성흔', contracts: '계약', skins: '스킨' };

// 세로 휴대폰 화면에서는 1000×620 별자리 판을 눕혀(중심이 왼쪽, 성운이 오른쪽으로 뻗음) 620×1000으로 그린다.
const PORTRAIT_QUERY = '(orientation: portrait) and (max-width: 860px)';
const matchPortrait = () => !!(window.matchMedia && window.matchMedia(PORTRAIT_QUERY).matches);
// 판 좌표 → 화면 비율(0~1) 좌표.
function viewPoint(p, portrait) {
  return portrait ? [(620 - p[1]) / 620, p[0] / 1000] : [p[0] / 1000, p[1] / 620];
}
const pct = v => `${v * 100}%`;
const BRANCH_HEADERS = [
  {
    id: 'power',
    roman: 'I.',
    title: '도전의 성운',
    color: '#f5c97a',
    emblem: META_BRANCH_EMBLEMS.power,
    landscape: { left: '15%', top: '3%', transform: 'translateX(-50%)', alignItems: 'center' },
    portrait: { left: '10px', top: '10px', alignItems: 'flex-start' },
  },
  {
    id: 'tempo',
    roman: 'II.',
    title: '변칙의 성운',
    color: '#6ee7b7',
    emblem: META_BRANCH_EMBLEMS.tempo,
    portraitStack: true,
    landscape: { left: '48%', top: '3%', transform: 'translateX(-50%)', alignItems: 'center' },
    portrait: { right: '8px', top: '41%', transform: 'translateY(-50%)', alignItems: 'flex-end' },
  },
  {
    id: 'fortune',
    roman: 'III.',
    title: '운명의 성운',
    color: '#d8b4fe',
    emblem: META_BRANCH_EMBLEMS.fortune,
    landscape: { left: '82%', top: '3%', transform: 'translateX(-50%)', alignItems: 'center' },
    portrait: { right: '10px', bottom: '10px', alignItems: 'flex-end' },
  },
];
function branchHeaderStyle(header, portrait) {
  return { ...(portrait ? header.portrait : header.landscape), color: header.color };
}

export default function MetaTreeModal({ onClose, view = 'tree', embedded = false }) {
  const [wallet, setWallet] = useState(() => getWallet());
  const [metaState, setMetaState] = useState(() => getMetaState());
  const tab = view;
  const [selectedId, setSelectedId] = useState(null);
  const [portrait, setPortrait] = useState(matchPortrait);
  const [popoverAbove, setPopoverAbove] = useState(false);
  const popoverRef = useRef(null);
  const lastTapRef = useRef({ id: null, t: 0 });
  const [confirmReset, setConfirmReset] = useState(false);
  const [actionPending, setActionPending] = useState(false);
  const [actionError, setActionError] = useState('');
  const [rankFill, setRankFill] = useState(null);
  const actionRef = useRef(false);
  const tutorial = useMetaTreeTutorial(metaState.ranks[META_TUTORIAL_NODE] || 0);
  const tutorialStep = tab === 'tree' && !localUnlockMode ? tutorial.step : null;

  useEffect(() => {
    if (tutorialStep === 'unlock') setSelectedId(META_TUTORIAL_NODE);
  }, [tutorialStep]);

  async function saveTreeAction(action, error) {
    if (actionRef.current) return false;
    actionRef.current = true;
    setActionPending(true);
    setActionError('');
    try {
      if (await action()) return true;
      setActionError(error);
      return false;
    } finally {
      actionRef.current = false;
      setActionPending(false);
    }
  }

  async function handleNodeClick(node, rank) {
    setRankFill(null);
    setSelectedId(node.id);
    const now = Date.now();
    const last = lastTapRef.current;
    if (last.id !== node.id || now - last.t >= DOUBLE_TAP_MS) {
      lastTapRef.current = { id: node.id, t: now };
      return;
    }

    lastTapRef.current = { id: null, t: 0 };
    if (!canUpgradeNode(node.id, metaState, wallet)) return;
    const saved = await saveTreeAction(() => upgradeMetaNode(node.id), '성흔을 강화하지 못했습니다. 잠시 후 다시 시도해 주세요.');
    if (saved && node.maxRank > 1 && !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      setRankFill({ id: node.id, rank: rank + 1 });
    }
  }

  useEffect(() => {
    if (!rankFill) return undefined;
    const skip = () => setRankFill(null);
    const timeout = window.setTimeout(skip, RANK_FILL_MS);
    document.addEventListener('pointerdown', skip, true);
    return () => {
      window.clearTimeout(timeout);
      document.removeEventListener('pointerdown', skip, true);
    };
  }, [rankFill]);

  useEffect(() => {
    return subscribeMeta(next => {
      setWallet(next.wallet);
      setMetaState(next.metaState);
    });
  }, []);

  useEffect(() => {
    if (!window.matchMedia) return undefined;
    const mq = window.matchMedia(PORTRAIT_QUERY);
    const onChange = () => setPortrait(mq.matches);
    if (mq.addEventListener) mq.addEventListener('change', onChange); else mq.addListener(onChange);
    return () => { if (mq.removeEventListener) mq.removeEventListener('change', onChange); else mq.removeListener(onChange); };
  }, []);

  useEffect(() => {
    const onKey = e => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const contractsUnlocked = (metaState.ranks.unlock_contracts || 0) > 0;

  const heart = heartProgress(metaState);
  const heartReady = allNodesMaxed(metaState);
  const selNode = selectedId ? NODE_MAP[selectedId] : null;
  const selPos = selNode ? NODE_POS[selNode.id] : null;
  const popoverGap = selNode?.requiresAllMax ? 44 : 28;
  const selView = selPos ? viewPoint(selPos, portrait) : null;
  const selRank = selNode ? (metaState.ranks[selNode.id] || 0) : 0;
  const selCost = selNode ? nextCostOf(selNode.id, metaState.ranks) : null;
  const selMissingReqs = selNode ? (selNode.requires || []).filter(rid => !(metaState.ranks[rid] > 0)) : [];
  const selActive = selNode ? (selRank > 0 && (!selNode.toggleableInLobby || metaState.disabledUnlocks.indexOf(selNode.id) < 0)) : false;

  useLayoutEffect(() => {
    const popover = popoverRef.current;
    if (!popover || !selPos) return undefined;

    const stage = popover.parentElement;
    const wrap = stage.parentElement;
    const updatePosition = () => {
      const roomAbove = stage.clientHeight * viewPoint(selPos, portrait)[1] - wrap.scrollTop;
      const roomBelow = wrap.clientHeight - roomAbove;
      const requiredHeight = popover.offsetHeight + popoverGap + 2;
      setPopoverAbove(roomBelow < requiredHeight && roomAbove > roomBelow);
    };

    updatePosition();
    const observer = new ResizeObserver(updatePosition);
    observer.observe(wrap);
    observer.observe(stage);
    observer.observe(popover);
    wrap.addEventListener('scroll', updatePosition);
    return () => {
      observer.disconnect();
      wrap.removeEventListener('scroll', updatePosition);
    };
  }, [tab, selPos, popoverGap, portrait]);

  const modal = (
    <section className={`meta-tree-modal${tab === 'skins' ? ' is-skins' : ''}`} role="dialog" aria-modal="true" aria-label={META_VIEW_LABELS[tab]} onClick={e => e.stopPropagation()}>
        <button type="button" className="meta-close-btn" onClick={onClose} aria-label="닫기" title="닫기">
          <PixelCloseIcon />
        </button>
        {tab === 'tree' && (
          <div className="meta-constellation-wrap">
            <div
              className={`meta-constellation-stage${portrait ? ' is-portrait' : ''}`}
              onClick={() => setSelectedId(null)}
            >
              <PixelNightSky portrait={portrait} poleU={portrait ? 0.103 : 0.5} poleV={portrait ? 0.5 : 0.897} />
              <PixelLinks portrait={portrait} lines={metaTreeLines(metaState, wallet)} />

              {BRANCH_HEADERS.map(header => {
                const stacked = portrait && header.portraitStack;
                return (
                  <div
                    key={header.id}
                    className={`meta-branch-header${stacked ? ' is-stacked' : ''}`}
                    style={branchHeaderStyle(header, portrait)}
                  >
                    <span className="meta-branch-header-row">
                      <img src={header.emblem} width={stacked ? 24 : 32} height={stacked ? 24 : 32} className="meta-branch-emblem" alt="" aria-hidden="true" />
                      <span className="meta-branch-header-title">
                        {stacked ? header.roman : `${header.roman} ${header.title}`}
                      </span>
                    </span>
                    {stacked && <span className="meta-branch-header-title">{header.title}</span>}
                  </div>
                );
              })}

              {META_NODES.map(node => {
                const pos = NODE_POS[node.id];
                if (!pos) return null;
                const vp = viewPoint(pos, portrait);
                const rank = metaState.ranks[node.id] || 0;
                const isMax = rank >= node.maxRank;
                const canBuy = canUpgradeNode(node.id, metaState, wallet);
                const isRoot = !node.requires || node.requires.length === 0;
                const stateClass = isMax ? 'is-max' : rank > 0 ? 'is-owned' : canBuy ? 'is-available' : isRoot ? 'is-root' : 'is-locked';
                const isSelected = selNode && selNode.id === node.id;
                const tutorialTarget = tutorialStep === 'unlock' && node.id === META_TUTORIAL_NODE ? ' is-tutorial-target' : '';
                const sizeClass = nodeSizeClass(node);
                const isHeart = !!node.requiresAllMax;
                const heartFill = isHeart ? (rank > 0 || heartReady ? 1 : heart.have / Math.max(1, heart.total)) : 0;
                const heartLit = isHeart && rank > 0 && metaState.disabledUnlocks.indexOf(node.id) < 0;
                const heartClass = isHeart ? ` meta-heart${heartLit ? ' is-lit' : ''}` : '';
                const palette = BRANCH_NODE_COLORS[node.branch];
                const anchorStyle = palette
                  ? { left: pct(vp[0]), top: pct(vp[1]), '--b-owned': palette.owned, '--b-available': palette.available }
                  : { left: pct(vp[0]), top: pct(vp[1]) };
                return (
                  <div
                    key={node.id}
                    className={`meta-node-anchor branch-${node.branch} ${stateClass}${isSelected ? ' is-selected' : ''}${heartClass}${tutorialTarget}`}
                    style={anchorStyle}
                  >
                    <button
                      type="button"
                      className={isHeart ? 'meta-node-btn meta-heart-btn' : `meta-node-btn ${sizeClass} ${stateClass}`}
                      title={node.name}
                      onClick={e => {
                        e.stopPropagation();
                        handleNodeClick(node, rank);
                      }}
                    >
                      {isHeart ? <PixelHeartStar fill={heartFill} /> : (
                        <>
                          <PixelDisc
                            size={NODE_SIZES[sizeClass]}
                            segments={node.maxRank > 1 ? node.maxRank : 0}
                            filled={rank}
                            fillDuration={rankFill?.id === node.id && rankFill.rank === rank ? RANK_FILL_MS : 0}
                          />
                          <span className="meta-node-glyph" style={{ inset: NODE_FRAME_INSET }}>
                            <NodeGlyph
                              id={node.id}
                              category={node.category}
                              size={NODE_SIZES[sizeClass] - 2 * NODE_GLYPH_INSET}
                            />
                          </span>
                        </>
                      )}
                    </button>
                  </div>
                );
              })}

              {selNode && selPos && (
                <div
                  ref={popoverRef}
                  className={`meta-node-popover ${selActive ? 'is-active ' : ''}${popoverAbove ? 'is-above' : 'is-below'}`}
                  style={{
                    '--meta-popover-anchor': pct(selView[0]),
                    top: `calc(${pct(selView[1])} + ${popoverAbove ? -popoverGap : popoverGap}px)`,
                  }}
                  onClick={e => e.stopPropagation()}
                >
                  <div className="meta-inspector-head">
                    <span className="meta-inspector-title">
                      <span className="meta-inspector-name">{selNode.name}</span>
                      {selNode.maxRank > 1 && (
                        <UpgradeGems
                          key={selNode.id}
                          className="meta-inspector-gems"
                          filled={selRank}
                          total={selNode.maxRank}
                          animateLatest={rankFill?.id === selNode.id && rankFill.rank === selRank}
                        />
                      )}
                    </span>
                    <CostTag cost={selCost} wallet={wallet} />
                  </div>
                  {selNode.requiresAllMax && !heartReady && selRank === 0 ? (
                    <p className="meta-inspector-desc">{heart.have} / {heart.total}</p>
                  ) : (
                    <p className="meta-inspector-desc"><DescriptionText text={selNode.description} /></p>
                  )}
                  {selMissingReqs.length > 0 && (
                    <p className="meta-inspector-req">
                      선행 필요: {selMissingReqs.map(id => (NODE_MAP[id] ? NODE_MAP[id].name : id)).join(', ')}
                    </p>
                  )}
                  {selNode.toggleableInLobby && selRank > 0 && (
                    <div className="meta-inspector-actions">
                      <button type="button" className="meta-px-btn" disabled={actionPending} onClick={() => saveTreeAction(() => toggleMetaUnlock(selNode.id), '성흔 설정을 저장하지 못했습니다. 잠시 후 다시 시도해 주세요.')}>
                        {selActive ? '사용 중' : '꺼짐'}
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
        {tutorialStep && <MetaTreeTutorial step={tutorialStep} onNext={tutorial.next} />}

        {tab === 'contracts' && (
          <ContractBoard metaState={metaState} unlocked={contractsUnlocked} />
        )}

        {tab === 'skins' && (
          <SkinCarousel metaState={metaState} wallet={wallet} />
        )}

        {(tab !== 'contracts' || actionPending || actionError) && (
          <footer className="meta-bottom-bar">
            {tab !== 'contracts' && (
              <div className="meta-bottom-group">
                <ShardCounter value={wallet} />
              </div>
            )}
            {actionPending && <span className="meta-action-status" role="status">성흔 저장 중</span>}
            {actionError && <span className="meta-action-error" role="alert">{actionError}</span>}
            {tab === 'tree' && !localUnlockMode && (
              <div className="meta-bottom-group meta-reset-wrap">
                {confirmReset && (
                  <div className="meta-reset-confirm" role="alertdialog" aria-label="성흔 초기화 확인">
                    <p>강화한 성흔을 모두 초기화할까요?</p>
                    <div className="meta-reset-confirm-actions">
                      <button
                        type="button"
                        className="meta-px-btn meta-px-btn-respec"
                        disabled={actionPending}
                        onClick={async () => {
                          if (await saveTreeAction(respecMetaTree, '성흔을 초기화하지 못했습니다. 잠시 후 다시 시도해 주세요.')) setConfirmReset(false);
                        }}
                      >
                        초기화
                      </button>
                      <button type="button" className="meta-px-btn" onClick={() => setConfirmReset(false)}>취소</button>
                    </div>
                  </div>
                )}
                <button
                  type="button"
                  className="meta-px-btn meta-px-btn-respec meta-reset-btn"
                  aria-label="성흔 초기화"
                  title="성흔 초기화"
                  onClick={() => setConfirmReset(v => !v)}
                >
                  <PixelResetIcon />
                </button>
              </div>
            )}
          </footer>
        )}
    </section>
  );
  if (embedded) return modal;
  return (
    <div className="meta-tree-backdrop" onClick={onClose}>
      {modal}
    </div>
  );
}
