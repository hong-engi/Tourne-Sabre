import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import DescriptionText from './DescriptionText';
import PixelNightSky, { PixelNebulaFog } from './PixelNightSky';
import { PixelDisc, PixelLinks } from './PixelConstellation';
import { UpgradeGems } from './SkillStars';
import PixelCloseIcon from './PixelCloseIcon';
import ContractBoard from './ContractBoard';
import SkinCarousel from './SkinCarousel';
import MetaTreeTutorial, { useMetaTreeTutorial } from './MetaTreeTutorial';
import { META_ICONS, META_BRANCH_EMBLEMS, META_NODE_ICONS, META_NEBULA_SPIRALS } from './metaArt';
import './meta-tree.css';
import { formatAmount } from './almighty';
import { localUnlockMode } from './localUnlockMode';
import { installDescTip } from './DescriptionText';
import { API_ORIGIN } from './apiConfig';
const {
  META_BRANCHES,
  META_NODES,
  NODE_MAP,
  nextCostOf,
  canUpgradeNode,
  allNodesMaxed,
  heartProgress,
  branchProgress,
  branchHasAffordable,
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
  core_sword_heart: [500, 250],
  b1_hp: [500, 310],
  b1_atk: [488, 222],
  b1_ring_crusher: [471, 140],
  unlock_slot_skill4: [393, 183],
  unlock_skill_upgrade_max: [414, 90],
  unlock_skills_tactical: [273, 249],
  unlock_start_skill_pick: [304, 125],
  unlock_skills_arcane: [207, 384],
  b1_length: [345, 297],
  b1_arena_clash: [291, 396],
  unlock_synergy_element: [358, 451],
  unlock_boss_mid: [467, 421],
  unlock_transcendent_power: [456, 528],
  b1_trophy_sustain: [526, 524],
  b1_last_stand: [667, 529],
  b1_blitz_hunt: [692, 260],
  b1_boss_spoils: [635, 437],
  unlock_boss_late: [703, 386],
  b1_boss_encore: [762, 229],
  b1_blood_rally: [414, 337],
  unlock_diff_hard: [588, 361],
  unlock_diff_superhard: [580, 249],
  unlock_contracts: [630, 113],
  unlock_diff_hell: [543, 119],
  b2_speed: [500, 310],
  b2_spin: [527, 210],
  unlock_synergy_resonance: [454, 131],
  b2_crit_chance: [349, 201],
  b2_telegraph_graze: [435, 262],
  unlock_transcendent_tempo: [371, 93],
  b2_crit_dmg: [256, 139],
  b2_orbit_charge: [225, 282],
  unlock_variant_t1: [392, 368],
  unlock_variant_t2_agile: [314, 306],
  b2_variant_core: [408, 521],
  unlock_variant_t2_space: [535, 527],
  b2_variant_harvest: [250, 453],
  b2_variant_chain: [678, 422],
  b2_haste: [577, 391],
  unlock_slot_spell2: [635, 230],
  unlock_synergy_chrono: [728, 296],
  unlock_spells_tactical: [583, 98],
  b2_dual_spell_rhythm: [693, 153],
  b3_magnet: [500, 310],
  unlock_variant_golden: [494, 216],
  b3_shard_jackpot: [437, 154],
  b3_xp_golden: [373, 208],
  unlock_event_altar: [279, 231],
  unlock_event_rush: [317, 311],
  b3_golden_fever: [398, 313],
  b3_event_miracle: [280, 424],
  b3_extra_reroll: [460, 370],
  b3_reroll_alchemy: [355, 441],
  b3_ban_extra: [500, 462],
  b3_double_pick: [420, 539],
  b3_all_silver_sweep: [560, 565],
  b3_fate_surge: [639, 518],
  b3_chain_upgrade: [723, 444],
  unlock_transcendent_fortune: [697, 344],
  unlock_synergy_fortune: [589, 336],
  b3_synergy_focus: [619, 222],
  b3_fusion_intuition: [648, 135],
  unlock_synergy_chaos: [528, 95],
};

const KEYSTONE_LABELS = {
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
  unlock_synergy_resonance: '공명·소환',
  unlock_synergy_chrono: '시간·축적',
  unlock_transcendent_tempo: '폭풍·관통 초월',
  unlock_boss_mid: '성채·무대',
  unlock_boss_late: '폭풍·철갑',
  b1_last_stand: '최후의 보루',
  b1_boss_encore: '연전의 맹세',
  unlock_contracts: '계약',
  b2_variant_chain: '변칙 전염',
  b2_orbit_charge: '원심 충전',
  unlock_event_rush: '보물·파도',
  unlock_event_altar: '제단·거점',
  unlock_synergy_fortune: '도박·장난감',
  unlock_synergy_chaos: '변칙·만화경',
  unlock_transcendent_fortune: '스킬 초월',
  b3_double_pick: '더블 찬스',
  b3_golden_fever: '황금 열병',
  b3_chain_upgrade: '연쇄 승격',
  b3_fusion_intuition: '융합 직감',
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

export function PixelContractsIcon({ size = 32, locked = false }) {
  return (
    <img
      src={META_ICONS.dockContracts}
      width={size}
      height={size}
      className="meta-px-icon"
      style={locked ? { filter: 'grayscale(1)' } : undefined}
      alt=""
      aria-hidden="true"
    />
  );
}

export function PixelSkinsIcon({ size = 32 }) {
  return <img src={META_ICONS.dockSkins} width={size} height={size} className="meta-px-icon" alt="" aria-hidden="true" />;
}

export function ShardCounter({ className = '', value }) {
  const [wallet, setWallet] = useState(() => (value != null ? value : getWallet()));
  const normalize = v => (typeof v === 'number' ? { shards: v, seals: 0, essences: 0 } : (v || { shards: 0, seals: 0, essences: 0 }));
  const target = normalize(wallet);
  const [shown, setShown] = useState(target);
  const [deltaDir, setDeltaDir] = useState({ shards: '', seals: '', essences: '' });
  const shownRef = useRef(target);
  shownRef.current = shown;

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

  const targetShards = target.shards || 0;
  const targetSeals = target.seals || 0;
  const targetEssences = target.essences || 0;

  useEffect(() => {
    const prev = shownRef.current;
    const nextTarget = { shards: targetShards, seals: targetSeals, essences: targetEssences };
    const keys = ['shards', 'seals', 'essences'];
    const changed = keys.filter(k => (prev[k] || 0) !== nextTarget[k]);
    if (!changed.length) return undefined;
    const still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (still) {
      setShown(nextTarget);
      return undefined;
    }
    const nextDir = { shards: '', seals: '', essences: '' };
    changed.forEach(k => { nextDir[k] = nextTarget[k] > (prev[k] || 0) ? 'is-up' : 'is-down'; });
    setDeltaDir(nextDir);
    const steps = 8;
    let step = 0;
    const start = { ...prev };
    const interval = window.setInterval(() => {
      step += 1;
      const t = step / steps;
      if (step >= steps) {
        window.clearInterval(interval);
        setShown(nextTarget);
      } else {
        setShown({
          shards: Math.round((start.shards || 0) + (nextTarget.shards - (start.shards || 0)) * t),
          seals: Math.round((start.seals || 0) + (nextTarget.seals - (start.seals || 0)) * t),
          essences: Math.round((start.essences || 0) + (nextTarget.essences - (start.essences || 0)) * t),
        });
      }
    }, 44);
    const clearDir = window.setTimeout(() => setDeltaDir({ shards: '', seals: '', essences: '' }), 460);
    return () => {
      window.clearInterval(interval);
      window.clearTimeout(clearDir);
    };
  }, [targetShards, targetSeals, targetEssences]);

  return (
    <span className={`shard-counter ${className}`.trim()}>
      <span className={`shard-counter-item ${deltaDir.shards}`.trim()} data-tip="에메랄드 결정" data-tip-sub="적 처치와 업적 보상으로 얻으며, 성흔 강화와 스킨 구매에 사용합니다." data-effect-detail="" tabIndex={0}>
        <PixelShardIcon /><span>{formatAmount(shown.shards)}</span>
      </span>
      <span className={`shard-counter-item ${deltaDir.seals}`.trim()} data-tip="보스 인장" data-tip-sub="보스·정예 무리 처치와 업적 보상으로 얻으며, 성흔 해금·강화와 스킨 구매에 사용합니다." data-effect-detail="" tabIndex={0}>
        <PixelSealIcon /><span>{formatAmount(shown.seals)}</span>
      </span>
      <span className={`shard-counter-item ${deltaDir.essences}`.trim()} data-tip="초월 정수" data-tip-sub="후반 보스·고난도 정예·황금 개체 처치와 업적 보상으로 얻으며, 고급 성흔 강화와 스킨 구매에 사용합니다." data-effect-detail="" tabIndex={0}>
        <PixelEssenceIcon /><span>{formatAmount(shown.essences)}</span>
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

function areContractsUnlocked(metaState) {
  return (metaState.ranks.unlock_contracts || 0) > 0;
}

export function MetaContractsDockButton(props) {
  const [unlocked, setUnlocked] = useState(() => areContractsUnlocked(getMetaState()));

  useEffect(() => {
    const unsubscribe = subscribeMeta(next => setUnlocked(areContractsUnlocked(next.metaState)));
    setUnlocked(areContractsUnlocked(getMetaState()));
    return unsubscribe;
  }, []);

  return <MetaViewDockButton view="contracts" icon={<PixelContractsIcon size={32} locked={!unlocked} />} {...props} />;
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

function CostTag({ cost, wallet, shake = false }) {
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
        const isShort = (w[p[0]] || 0) < cost[p[0]];
        return (
          <span key={p[0]} className={`meta-cost-part${isShort ? ' is-short' : ''}${isShort && shake ? ' is-shaking' : ''}`}>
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

const NODE_SIZES = { 'size-sm': 44, 'size-md': 50, 'size-lg': 58, 'size-root': 68 };
const NODE_FRAME_INSET = 4;
const NODE_SEG_INSET = 5;
const BRANCH_NODE_COLORS = {
  power: { owned: '#ffd43b', available: '#c49b3a', locked: '#7a6330' },
  tempo: { owned: '#3ef0ad', available: '#35a67c', locked: '#2a6b58' },
  fortune: { owned: '#cf9bff', available: '#9b6ad6', locked: '#64448f' },
};

const ROOT_IDS = ['b1_hp', 'b2_speed', 'b3_magnet'];
const HEART_STAR_POS = [500, 250];
const WALLET_ORIGIN_POS = [110, 608];
const CURRENCY_COLORS = { shards: '#34d399', seals: '#f59e0b', essences: '#c084fc' };

// 전체 바운딩 박스(상단 2성운 ~ 하단 성운 라벨)가 캔버스 세로 중앙(y=310)에 오도록 중심을 (500, 250)에 두고 R = 200, 120° 등간격 정삼각형 배치
const HUB_PORTAL_META = {
  power: { roman: 'I', color: '#f5c97a', pos: [327, 150] },
  tempo: { roman: 'II', color: '#6ee7b7', pos: [673, 150] },
  fortune: { roman: 'III', color: '#d8b4fe', pos: [500, 450] },
};
const HUB_PORTALS = META_BRANCHES.map(b => ({
  id: b.id,
  roman: HUB_PORTAL_META[b.id].roman,
  title: b.name,
  color: HUB_PORTAL_META[b.id].color || b.color,
  emblem: META_BRANCH_EMBLEMS[b.id],
  pos: HUB_PORTAL_META[b.id].pos,
}));

function HubMiniConstellation({ branchId, ranks, color, posMap = NODE_POS }) {
  const nodes = META_NODES.filter(n => n.branch === branchId);
  const edges = [];
  nodes.forEach(node => {
    const to = posMap[node.id];
    if (!to) return;
    (node.requires || []).forEach(reqId => {
      const from = posMap[reqId];
      const fromNode = NODE_MAP[reqId];
      if (!from || !fromNode || fromNode.branch !== branchId) return;
      const owned = (ranks[reqId] || 0) > 0 && (ranks[node.id] || 0) > 0;
      edges.push({ id: `${reqId}-${node.id}`, x1: from[0], y1: from[1], x2: to[0], y2: to[1], owned });
    });
  });

  return (
    <svg className="meta-hub-mini-constellation" viewBox="40 0 920 620" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
      {edges.map(e => (
        <line
          key={e.id}
          x1={e.x1}
          y1={e.y1}
          x2={e.x2}
          y2={e.y2}
          stroke={color}
          strokeOpacity={e.owned ? 0.88 : 0.44}
          strokeWidth={e.owned ? 5.2 : 3.4}
          strokeLinecap="round"
        />
      ))}
      {nodes.map(node => {
        const pos = posMap[node.id];
        if (!pos) return null;
        const isRoot = ROOT_IDS.indexOf(node.id) >= 0;
        const owned = (ranks[node.id] || 0) > 0;
        if (isRoot) {
          return (
            <g key={node.id}>
              <circle cx={pos[0]} cy={pos[1]} r={26} fill={color} fillOpacity={owned ? 0.32 : 0.2} />
              <circle cx={pos[0]} cy={pos[1]} r={13} fill={owned ? '#fff9dc' : color} fillOpacity={owned ? 0.96 : 0.88} />
              <circle cx={pos[0]} cy={pos[1]} r={6} fill="#ffffff" fillOpacity={owned ? 0.98 : 0.78} />
            </g>
          );
        }
        if (owned) {
          return (
            <g key={node.id}>
              <circle cx={pos[0]} cy={pos[1]} r={15} fill={color} fillOpacity={0.32} />
              <circle cx={pos[0]} cy={pos[1]} r={8} fill={color} fillOpacity={0.96} />
              <circle cx={pos[0]} cy={pos[1]} r={3.8} fill="#ffffff" fillOpacity={0.98} />
            </g>
          );
        }
        return (
          <g key={node.id}>
            <circle cx={pos[0]} cy={pos[1]} r={11} fill={color} fillOpacity={0.18} />
            <circle cx={pos[0]} cy={pos[1]} r={6.2} fill={color} fillOpacity={0.78} />
            <circle cx={pos[0]} cy={pos[1]} r={2.4} fill="#ffffff" fillOpacity={0.62} />
          </g>
        );
      })}
    </svg>
  );
}

const NODE_DEPTH = (() => {
  const depth = {};
  const compute = id => {
    if (depth[id] != null) return depth[id];
    const node = NODE_MAP[id];
    if (!node || !node.requires || !node.requires.length) {
      depth[id] = 0;
      return 0;
    }
    depth[id] = 0;
    const d = 1 + Math.max(...node.requires.map(compute));
    depth[id] = d;
    return d;
  };
  META_NODES.forEach(n => compute(n.id));
  return depth;
})();

function isBranchComplete(branchId, ranks) {
  const nodes = META_NODES.filter(n => n.branch === branchId && !n.requiresAllMax);
  return nodes.length > 0 && nodes.every(n => (ranks[n.id] || 0) >= n.maxRank);
}

function getAncestorEdges(targetId) {
  const edges = [];
  const seen = {};
  const walk = id => {
    if (seen[id]) return;
    seen[id] = true;
    const node = NODE_MAP[id];
    const to = NODE_POS[id];
    if (!node || !to) return;
    const palette = BRANCH_NODE_COLORS[node.branch] || BRANCH_NODE_COLORS.power;
    const reqs = node.requires && node.requires.length ? node.requires : [];
    reqs.forEach(reqId => {
      const from = NODE_POS[reqId];
      if (!from) return;
      edges.push({
        fromId: reqId,
        toId: id,
        x1: from[0],
        y1: from[1],
        x2: to[0],
        y2: to[1],
        depth: NODE_DEPTH[reqId] || 0,
        color: palette.owned,
      });
      walk(reqId);
    });
  };
  walk(targetId);
  return edges;
}

// 별자리 펼치기(BFS): 중앙 루트 별(깊이 0)에서 한 깊이씩 선이 뻗어 닿으면 별이 나타나고, 그 다음 깊이로 이어진다.
const UNFOLD_DEPTH = (() => {
  const depth = {};
  const queue = [];
  META_NODES.forEach(n => {
    if (n.requiresAllMax || !n.requires || !n.requires.length) {
      depth[n.id] = 0;
      if (!n.requiresAllMax) queue.push(n.id);
    }
  });
  let head = 0;
  while (head < queue.length) {
    const id = queue[head++];
    META_NODES.forEach(n => {
      if (depth[n.id] == null && n.requires && n.requires.indexOf(id) >= 0) {
        depth[n.id] = depth[id] + 1;
        queue.push(n.id);
      }
    });
  }
  return depth;
})();
const UNFOLD_MORPH_BASE = 340;
const UNFOLD_STEP = 92;
const UNFOLD_LINE_GAP = 50;
const UNFOLD_EDGE_DUR = 140;
// 성운 페이지: 모핑으로 얇은 선이 먼저 들어오고, 뒤이어 강화된 선이 루트부터 한 깊이씩 천천히 굵어진다. 별은 굵은 선이 닿을 때 나타난다.
const UNFOLD_GROW_STEP = 300;
const UNFOLD_SIBLING_OFFSET = (() => {
  const byBucket = {};
  const offset = {};
  META_NODES.forEach(n => {
    const key = `${n.branch}:${UNFOLD_DEPTH[n.id] || 0}`;
    const idx = byBucket[key] || 0;
    byBucket[key] = idx + 1;
    offset[n.id] = idx * 18;
  });
  return offset;
})();
function unfoldDelayOf(nodeId, afterMorph = false) {
  const base = afterMorph ? UNFOLD_MORPH_BASE : 0;
  const step = afterMorph ? UNFOLD_GROW_STEP : UNFOLD_STEP;
  return base + (UNFOLD_DEPTH[nodeId] || 0) * step + (UNFOLD_SIBLING_OFFSET[nodeId] || 0);
}
function withGrowTiming(line) {
  const out = { ...line, delay: 0, dur: 0 };
  if (!line.thick) return out;
  const dFrom = UNFOLD_DEPTH[line.fromId] || 0;
  const dTo = UNFOLD_DEPTH[line.toId] || 0;
  out.growDelay = UNFOLD_MORPH_BASE + dFrom * UNFOLD_GROW_STEP;
  out.growDur = Math.max(1, dTo - dFrom) * UNFOLD_GROW_STEP;
  return out;
}
function withUnfoldTiming(line) {
  const dFrom = UNFOLD_DEPTH[line.fromId] || 0;
  const dTo = UNFOLD_DEPTH[line.toId] || 0;
  const delay = dFrom * UNFOLD_STEP + UNFOLD_LINE_GAP;
  const dur = dTo > dFrom ? Math.max(UNFOLD_EDGE_DUR, dTo * UNFOLD_STEP - delay) : UNFOLD_EDGE_DUR;
  return { ...line, delay, dur };
}

function hubLines(metaState, wallet) {
  const heartLit = (metaState.ranks.core_sword_heart || 0) > 0 && metaState.disabledUnlocks.indexOf('core_sword_heart') < 0;
  return HUB_PORTALS.map(portal => {
    const palette = BRANCH_NODE_COLORS[portal.id] || BRANCH_NODE_COLORS.power;
    const prog = branchProgress(portal.id, metaState);
    const complete = prog.total > 0 && prog.have >= prog.total;
    const inProgress = prog.have > 0;
    const affordable = branchHasAffordable(portal.id, metaState, wallet);
    const base = {
      id: `__hub__->${portal.id}`,
      fromId: 'core_sword_heart',
      toId: portal.id,
      x1: HEART_STAR_POS[0],
      y1: HEART_STAR_POS[1],
      x2: portal.pos[0],
      y2: portal.pos[1],
      delay: 60,
      dur: 220,
    };
    if (heartLit || complete) return { ...base, color: palette.owned, thick: true, active: true };
    if (inProgress) return { ...base, color: palette.owned, active: true };
    if (affordable) return { ...base, color: palette.available };
    return { ...base, color: palette.locked };
  });
}

function metaTreeLines(metaState, wallet, branchId, posMap = NODE_POS) {
  const lines = [];
  const addLink = (reqId, node) => {
    if (branchId && node.branch !== branchId) return;
    const from = posMap[reqId];
    const to = posMap[node.id];
    if (!from || !to) return;
    const fromNode = NODE_MAP[reqId];
    if (branchId && fromNode && fromNode.branch !== branchId) return;
    const crossBranch = fromNode && fromNode.branch !== node.branch;
    const bothOwned = (metaState.ranks[reqId] || 0) > 0 && (metaState.ranks[node.id] || 0) > 0;
    const canBuy = canUpgradeNode(node.id, metaState, wallet);
    const palette = BRANCH_NODE_COLORS[node.branch] || BRANCH_NODE_COLORS.power;
    const base = { id: `${reqId}->${node.id}`, fromId: reqId, toId: node.id, x1: from[0], y1: from[1], x2: to[0], y2: to[1] };
    if (bothOwned) lines.push({ ...base, color: palette.owned, thick: true, active: true, alpha: crossBranch ? 0.55 : 1 });
    else if (canBuy) lines.push({ ...base, color: palette.available, alpha: crossBranch ? 0.55 : 1 });
    else lines.push({ ...base, color: palette.locked, alpha: crossBranch ? 0.55 : 1 });
  };
  META_NODES.forEach(node => (node.requires || []).forEach(reqId => addLink(reqId, node)));
  // 성운 페이지에서는 별자리 선이 모핑과 함께 얇게 통째로 들어온 뒤, 강화된 선이 루트부터 천천히 굵어진다.
  if (branchId) return lines.map(withGrowTiming);
  return lines.map(withUnfoldTiming);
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

const NODE_POS_STORAGE_KEY = 'arcblade_meta_node_pos_v1';
// 배치 편집은 개발자용 좌표 저장 도구라 로컬 개발 서버에서만 보인다.
const SHOW_LAYOUT_EDIT = typeof window !== 'undefined' && /^(localhost|127\.0\.0\.1|\[::1\])$/.test(window.location.hostname);
function loadInitialNodePos() {
  const base = {};
  Object.keys(NODE_POS).forEach(k => { base[k] = [NODE_POS[k][0], NODE_POS[k][1]]; });
  if (!SHOW_LAYOUT_EDIT) return base;
  try {
    const raw = window.localStorage && window.localStorage.getItem(NODE_POS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      Object.keys(base).forEach(k => {
        const v = parsed && parsed[k];
        if (Array.isArray(v) && v.length === 2 && Number.isFinite(v[0]) && Number.isFinite(v[1])) {
          base[k] = [Math.round(v[0]), Math.round(v[1])];
        }
      });
    }
  } catch {}
  return base;
}

export default function MetaTreeModal({ onClose, view = 'tree', embedded = false }) {
  const [wallet, setWallet] = useState(() => getWallet());
  const [metaState, setMetaState] = useState(() => getMetaState());
  const [nodePosMap, setNodePosMap] = useState(() => loadInitialNodePos());
  const [layoutEdit, setLayoutEdit] = useState(false);
  const [dragInfo, setDragInfo] = useState(null);
  const [savePosState, setSavePosState] = useState('');
  const stageRef = useRef(null);
  const dragRef = useRef(null);
  const tab = view;
  const [activeBranch, setActiveBranch] = useState(null);
  const [morphOrigin, setMorphOrigin] = useState(null);
  const [morphPhase, setMorphPhase] = useState(null);
  const [selectedId, setSelectedId] = useState(null);
  const [portrait, setPortrait] = useState(matchPortrait);
  const [infoDockTop, setInfoDockTop] = useState(false);
  const popoverRef = useRef(null);
  const constellationWrapRef = useRef(null);
  const lastTapRef = useRef({ id: null, t: 0 });
  const [confirmReset, setConfirmReset] = useState(false);
  const [actionPending, setActionPending] = useState(false);
  const [actionError, setActionError] = useState('');
  const [rankFill, setRankFill] = useState(null);
  const [nodeFlash, setNodeFlash] = useState(null);
  const [unlockingIds, setUnlockingIds] = useState([]);
  const [respecNodes, setRespecNodes] = useState(null);
  const [heartAbsorb, setHeartAbsorb] = useState(false);
  const [branchCelebrate, setBranchCelebrate] = useState(null);
  const [costShake, setCostShake] = useState(false);
  const [skyEvent, setSkyEvent] = useState(null);
  const [fxVersion, setFxVersion] = useState(0);
  const fxRef = useRef({ sweeps: [], bursts: [], orbs: [] });
  const timersRef = useRef([]);
  const actionRef = useRef(false);
  const tutorial = useMetaTreeTutorial();
  const tutorialStep = tab === 'tree' && !localUnlockMode ? tutorial.step : null;

  const schedule = (fn, ms) => {
    const id = window.setTimeout(() => {
      timersRef.current = timersRef.current.filter(t => t !== id);
      fn();
    }, ms);
    timersRef.current.push(id);
    return id;
  };

  useEffect(() => () => {
    timersRef.current.forEach(id => window.clearTimeout(id));
    timersRef.current = [];
  }, []);

  const isReducedMotion = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  const pushFx = ({ sweeps, bursts, orbs }) => {
    if (isReducedMotion()) return;
    if (sweeps && sweeps.length) fxRef.current.sweeps.push(...sweeps);
    if (bursts && bursts.length) fxRef.current.bursts.push(...bursts);
    if (orbs && orbs.length) fxRef.current.orbs.push(...orbs);
    setFxVersion(v => v + 1);
  };

  const triggerSky = (branch, meteors = 0, strong = false) => {
    if (isReducedMotion()) return;
    setSkyEvent(prev => ({ id: (prev ? prev.id : 0) + 1, branch, meteors, strong }));
  };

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

  function triggerPathScan(nodeId) {
    if (isReducedMotion()) return;
    const edges = getAncestorEdges(nodeId);
    if (!edges.length) return;
    const now = performance.now();
    const minDepth = Math.min(...edges.map(e => e.depth));
    pushFx({
      sweeps: edges.map(e => ({
        kind: 'pathScan',
        x1: e.x1,
        y1: e.y1,
        x2: e.x2,
        y2: e.y2,
        color: e.color,
        start: now + (e.depth - minDepth) * 75,
        dur: 260,
      })),
    });
  }

  async function handleNodeClick(node, rank) {
    setRankFill(null);
    const wasSelected = selectedId === node.id;
    setSelectedId(node.id);
    if (!wasSelected && rank < node.maxRank) {
      triggerPathScan(node.id);
    }
    const now = Date.now();
    const last = lastTapRef.current;
    if (last.id !== node.id || now - last.t >= DOUBLE_TAP_MS) {
      lastTapRef.current = { id: node.id, t: now };
      return;
    }

    lastTapRef.current = { id: null, t: 0 };
    if (!canUpgradeNode(node.id, metaState, wallet)) {
      // 선행 조건은 충족했지만 재화가 부족하면 부족한 재화 태그를 짧게 흔든다.
      const missingReqs = (node.requires || []).some(rid => !(metaState.ranks[rid] > 0));
      const cost = nextCostOf(node.id, metaState.ranks);
      if (!missingReqs && cost && !isReducedMotion()) {
        setCostShake(false);
        schedule(() => setCostShake(true), 10);
        schedule(() => setCostShake(false), 360);
      }
      return;
    }

    const prevRanks = { ...metaState.ranks };
    const spentCost = nextCostOf(node.id, prevRanks);
    const prevBranchDone = isBranchComplete(node.branch, prevRanks);
    const prevHeartReady = allNodesMaxed(metaState);

    const saved = await saveTreeAction(() => upgradeMetaNode(node.id), '성흔을 강화하지 못했습니다. 잠시 후 다시 시도해 주세요.');
    if (!saved) return;

    const nextRank = rank + 1;
    const nextRanks = { ...prevRanks, [node.id]: nextRank };
    const isNowMax = nextRank >= node.maxRank;
    const reduced = isReducedMotion();

    if (node.maxRank > 1 && !reduced) {
      setRankFill({ id: node.id, rank: nextRank });
    }
    if (reduced) return;

    const t0 = performance.now();
    const pos = NODE_POS[node.id];
    const palette = BRANCH_NODE_COLORS[node.branch] || BRANCH_NODE_COLORS.power;
    const sweeps = [];
    const bursts = [];
    const orbs = [];

    // 1) 이전 성흔 → 현재 성흔으로 선 점등 스윕
    const parents = node.requires && node.requires.length
      ? node.requires.filter(rid => (prevRanks[rid] || 0) > 0)
      : [];
    if (pos) {
      parents.forEach(pid => {
        const from = NODE_POS[pid];
        if (!from) return;
        const fromNode = NODE_MAP[pid];
        const crossBranch = fromNode && fromNode.branch !== node.branch;
        sweeps.push({
          kind: 'upgrade',
          lineId: `${pid}->${node.id}`,
          x1: from[0],
          y1: from[1],
          x2: pos[0],
          y2: pos[1],
          color: palette.owned,
          dash: crossBranch ? [2, 2] : undefined,
          alpha: crossBranch ? 0.55 : 1,
          start: t0,
          dur: 340,
        });
      });

      // 2) 강화 원 플래시 & MAX 각성 버스트
      const arriveDelay = parents.length ? 160 : 0;
      bursts.push({
        kind: isNowMax ? 'max' : 'upgrade',
        x: pos[0],
        y: pos[1],
        color: palette.owned,
        start: t0 + arriveDelay,
        dur: isNowMax ? 680 : 480,
      });

      // 3) 소모된 재화 픽셀 조각이 하단 카운터 → 노드로 비행
      if (spentCost) {
        let cIdx = 0;
        ['shards', 'seals', 'essences'].forEach(key => {
          if (!(spentCost[key] > 0)) return;
          const count = spentCost[key] >= 5 ? 3 : 2;
          for (let i = 0; i < count; i++) {
            orbs.push({
              x1: WALLET_ORIGIN_POS[0] + cIdx * 32 + i * 6,
              y1: WALLET_ORIGIN_POS[1],
              x2: pos[0],
              y2: pos[1],
              color: CURRENCY_COLORS[key],
              start: t0 + i * 45,
              dur: 280,
              arc: (i % 2 === 0 ? 1 : -1) * (12 + i * 5),
              small: true,
            });
          }
          cIdx += 1;
        });
      }

      // 4) 허브 뷰에서만 심장 별로 에너지 오브 흡수
      if (!activeBranch && !node.requiresAllMax) {
        orbs.push({
          x1: pos[0],
          y1: pos[1],
          x2: HEART_STAR_POS[0],
          y2: HEART_STAR_POS[1],
          color: palette.owned,
          start: t0 + 180,
          dur: 500,
          arc: pos[0] < 500 ? -24 : 24,
        });
        bursts.push({
          kind: 'heart',
          x: HEART_STAR_POS[0],
          y: HEART_STAR_POS[1],
          color: '#f5d27a',
          start: t0 + 660,
          dur: 420,
        });
        schedule(() => {
          setHeartAbsorb(false);
          schedule(() => setHeartAbsorb(true), 16);
          schedule(() => setHeartAbsorb(false), 500);
        }, 640);
      }

      // 5) 하위 성흔 연쇄 해금 예고 (이번 강화로 선행 조건이 새로 충족된 자식 노드)
      if (rank === 0) {
        const newlyUnlocked = META_NODES.filter(child => {
          if (!child.requires || child.requires.indexOf(node.id) < 0) return false;
          if ((prevRanks[child.id] || 0) > 0) return false;
          const wasMet = child.requires.every(rid => (prevRanks[rid] || 0) > 0);
          const nowMet = child.requires.every(rid => (nextRanks[rid] || 0) > 0);
          return !wasMet && nowMet;
        });
        if (newlyUnlocked.length) {
          newlyUnlocked.forEach((child, i) => {
            const cPos = NODE_POS[child.id];
            if (!cPos) return;
            const cPalette = BRANCH_NODE_COLORS[child.branch] || palette;
            sweeps.push({
              kind: 'unlock',
              lineId: `${node.id}->${child.id}`,
              x1: pos[0],
              y1: pos[1],
              x2: cPos[0],
              y2: cPos[1],
              color: cPalette.owned,
              start: t0 + 320 + i * 60,
              dur: 300,
            });
            bursts.push({
              kind: 'unlock',
              x: cPos[0],
              y: cPos[1],
              color: cPalette.owned,
              start: t0 + 560 + i * 60,
              dur: 380,
            });
          });
          const ids = newlyUnlocked.map(c => c.id);
          schedule(() => setUnlockingIds(ids), 480);
          schedule(() => setUnlockingIds(prev => prev.filter(id => ids.indexOf(id) < 0)), 1080);
        }
      }
    }

    // 6) 성운 완주 & 전체 완주(심장 별 개방 준비) 세리머니
    const nowBranchDone = isBranchComplete(node.branch, nextRanks);
    const branchJustFinished = !prevBranchDone && nowBranchDone;
    if (branchJustFinished) {
      setBranchCelebrate(node.branch);
      schedule(() => setBranchCelebrate(prev => (prev === node.branch ? null : prev)), 1350);
    }
    const nowHeartReady = allNodesMaxed({ ...metaState, ranks: nextRanks });
    if (!activeBranch && !prevHeartReady && nowHeartReady) {
      HUB_PORTALS.forEach((portal, i) => {
        const col = (BRANCH_NODE_COLORS[portal.id] || BRANCH_NODE_COLORS.power).owned;
        orbs.push({
          x1: portal.pos[0],
          y1: portal.pos[1],
          x2: HEART_STAR_POS[0],
          y2: HEART_STAR_POS[1],
          color: col,
          start: t0 + 260 + i * 110,
          dur: 620,
          arc: i === 0 ? -30 : i === 1 ? 30 : 12,
        });
      });
    }

    pushFx({ sweeps, bursts, orbs });

    // 노드 원 번쩍임 CSS 트리거
    const flashKey = t0;
    setNodeFlash({ id: node.id, kind: isNowMax ? 'max' : 'upgrade', key: flashKey });
    schedule(() => setNodeFlash(prev => (prev && prev.key === flashKey ? null : prev)), isNowMax ? 720 : 520);

    // 7) 배경 밤하늘 성운 점화 & 유성 트리거
    const meteorCount = (!prevHeartReady && nowHeartReady) || branchJustFinished ? 2 : isNowMax ? 1 : 0;
    triggerSky(node.branch, meteorCount, isNowMax || branchJustFinished);
  }

  async function handleRespec() {
    const prevRanks = { ...metaState.ranks };
    const hasAnyRank = Object.keys(prevRanks).some(k => (prevRanks[k] || 0) > 0);
    if (!hasAnyRank) {
      setConfirmReset(false);
      setActionError('초기화할 성흔이 없습니다.');
      schedule(() => setActionError(''), 1800);
      return;
    }
    const ownedIds = META_NODES.filter(n => {
      if (!((prevRanks[n.id] || 0) > 0)) return false;
      return activeBranch ? n.branch === activeBranch : !!n.requiresAllMax;
    }).map(n => n.id);
    const saved = await saveTreeAction(respecMetaTree, '성흔을 초기화하지 못했습니다. 잠시 후 다시 시도해 주세요.');
    if (!saved) {
      setConfirmReset(false);
      return;
    }
    setConfirmReset(false);
    setSelectedId(null);

    if (!ownedIds.length || isReducedMotion()) return;

    const t0 = performance.now();
    const maxDepth = Math.max(0, ...ownedIds.map(id => NODE_DEPTH[id] || 0));
    const sweeps = [];
    const bursts = [];
    const orbs = [];
    const nodeDelays = {};

    // 바깥(리프) → 뿌리 역순으로 소등 & 환급 픽셀 비행
    ownedIds.forEach(id => {
      const node = NODE_MAP[id];
      const pos = NODE_POS[id];
      if (!node || !pos) return;
      const revDepth = maxDepth - (NODE_DEPTH[id] || 0);
      const delay = revDepth * 65;
      nodeDelays[id] = delay;
      const palette = BRANCH_NODE_COLORS[node.branch] || BRANCH_NODE_COLORS.power;

      bursts.push({
        kind: 'respec',
        x: pos[0],
        y: pos[1],
        color: palette.owned,
        start: t0 + delay,
        dur: 380,
      });

      // 환급 픽셀 오브 2개씩 재화 카운터 방향으로 비행
      const orbColor = node.branch === 'tempo' ? CURRENCY_COLORS.shards : node.branch === 'fortune' ? CURRENCY_COLORS.essences : CURRENCY_COLORS.seals;
      orbs.push({
        x1: pos[0],
        y1: pos[1],
        x2: WALLET_ORIGIN_POS[0] + (revDepth % 3) * 28,
        y2: WALLET_ORIGIN_POS[1],
        color: orbColor,
        start: t0 + delay + 40,
        dur: 420,
        arc: pos[0] > 500 ? 22 : -18,
        small: true,
      });

      const parents = node.requires && node.requires.length
        ? node.requires.filter(rid => (prevRanks[rid] || 0) > 0)
        : [];
      parents.forEach(pid => {
        const from = NODE_POS[pid];
        if (!from) return;
        const fromNode = NODE_MAP[pid];
        const crossBranch = fromNode && fromNode.branch !== node.branch;
        sweeps.push({
          kind: 'respec',
          x1: from[0],
          y1: from[1],
          x2: pos[0],
          y2: pos[1],
          color: palette.owned,
          dash: crossBranch ? [2, 2] : undefined,
          alpha: crossBranch ? 0.55 : 1,
          start: t0 + delay,
          dur: 280,
        });
      });
    });

    setRespecNodes(nodeDelays);
    pushFx({ sweeps, bursts, orbs });
    triggerSky('all', 2, true);
    schedule(() => setRespecNodes(null), maxDepth * 65 + 480);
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

  const contractsUnlocked = areContractsUnlocked(metaState);

  const heart = heartProgress(metaState);
  const heartReady = allNodesMaxed(metaState);
  const selNode = selectedId ? NODE_MAP[selectedId] : null;
  const selPos = selNode ? (nodePosMap[selNode.id] || NODE_POS[selNode.id]) : null;
  const selRank = selNode ? (metaState.ranks[selNode.id] || 0) : 0;
  const selCost = selNode ? nextCostOf(selNode.id, metaState.ranks) : null;
  const selMissingReqs = selNode ? (selNode.requires || []).filter(rid => !(metaState.ranks[rid] > 0)) : [];
  const selActive = selNode ? (selRank > 0 && (!selNode.toggleableInLobby || metaState.disabledUnlocks.indexOf(selNode.id) < 0)) : false;

  // 설명 창은 별 위에 뜨지 않고 창 아래(또는 위)에 붙는다. 고른 별이 화면 아래쪽이면 위로 옮겨 그 별을 가리지 않는다.
  useLayoutEffect(() => {
    const wrap = constellationWrapRef.current;
    if (!wrap || !selPos) return undefined;
    const stage = wrap.querySelector('.meta-constellation-stage');
    if (!stage) return undefined;
    const update = () => {
      const y = stage.clientHeight * viewPoint(selPos, portrait)[1] - wrap.scrollTop;
      setInfoDockTop(y > wrap.clientHeight * 0.55);
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(wrap);
    wrap.addEventListener('scroll', update);
    return () => {
      observer.disconnect();
      wrap.removeEventListener('scroll', update);
    };
  }, [tab, activeBranch, selPos, portrait]);

  const enterBranch = portal => {
    if (morphPhase) return;
    setSelectedId(null);
    const origin = { id: portal.id, dx: portal.pos[0] - 500, dy: portal.pos[1] - 310, pos: portal.pos };
    setMorphOrigin(origin);
    setActiveBranch(portal.id);
    if (isReducedMotion()) {
      setMorphPhase(null);
      return;
    }
    setMorphPhase('enter');
    schedule(() => {
      setMorphPhase(null);
    }, 360);
  };

  const exitToHub = () => {
    if (morphPhase || !activeBranch) return;
    setSelectedId(null);
    const currentPortal = HUB_PORTALS.find(p => p.id === activeBranch);
    if (currentPortal) {
      setMorphOrigin({
        id: currentPortal.id,
        dx: currentPortal.pos[0] - 500,
        dy: currentPortal.pos[1] - 310,
        pos: currentPortal.pos,
      });
    }
    if (isReducedMotion()) {
      setActiveBranch(null);
      setMorphPhase(null);
      return;
    }
    setMorphPhase('exit');
    schedule(() => {
      setActiveBranch(null);
      setMorphPhase(null);
    }, 340);
  };

  const hubNodes = META_NODES.filter(n => n.requiresAllMax);
  const branchNodes = activeBranch ? META_NODES.filter(n => n.branch === activeBranch) : [];
  const showHubLayer = !activeBranch || morphPhase === 'enter' || morphPhase === 'exit';
  const showNebulaLayer = !!activeBranch;

  const activeOriginPos = morphOrigin?.pos
    || (activeBranch && HUB_PORTAL_META[activeBranch]?.pos)
    || [500, 310];
  const originVp = viewPoint(activeOriginPos, portrait);
  const morphStyle = {
    '--morph-dx': `${(originVp[0] - 0.5) * 100}%`,
    '--morph-dy': `${(originVp[1] - 0.5) * 100}%`,
    '--morph-ox': pct(originVp[0]),
    '--morph-oy': pct(originVp[1]),
  };

  const startNodeDrag = (e, nodeId) => {
    if (!layoutEdit || !stageRef.current) return;
    e.preventDefault();
    e.stopPropagation();
    const rect = stageRef.current.getBoundingClientRect();
    dragRef.current = { nodeId, rect };
    const cur = nodePosMap[nodeId] || NODE_POS[nodeId] || [500, 310];
    setDragInfo({ nodeId, x: cur[0], y: cur[1] });
    const onMove = ev => {
      if (!dragRef.current) return;
      const { nodeId: id, rect: r } = dragRef.current;
      const u = Math.min(0.97, Math.max(0.03, (ev.clientX - r.left) / Math.max(1, r.width)));
      const v = Math.min(0.97, Math.max(0.03, (ev.clientY - r.top) / Math.max(1, r.height)));
      const nx = portrait ? Math.round(v * 1000) : Math.round(u * 1000);
      const ny = portrait ? Math.round((1 - u) * 620) : Math.round(v * 620);
      setDragInfo({ nodeId: id, x: nx, y: ny });
      setNodePosMap(prev => {
        const next = { ...prev, [id]: [nx, ny] };
        try { window.localStorage && window.localStorage.setItem(NODE_POS_STORAGE_KEY, JSON.stringify(next)); } catch {}
        return next;
      });
    };
    const onUp = () => {
      dragRef.current = null;
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  const saveNodePos = async () => {
    setSavePosState('저장 중...');
    try {
      const res = await fetch(`${API_ORIGIN}/lab/meta-node-pos`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ positions: nodePosMap }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      setSavePosState('저장됨!');
      schedule(() => setSavePosState(''), 1800);
    } catch (err) {
      setSavePosState('저장 실패');
      schedule(() => setSavePosState(''), 2200);
    }
  };

  const resetNodePos = () => {
    const fresh = {};
    Object.keys(NODE_POS).forEach(k => { fresh[k] = [NODE_POS[k][0], NODE_POS[k][1]]; });
    setNodePosMap(fresh);
    setDragInfo(null);
    try { window.localStorage && window.localStorage.removeItem(NODE_POS_STORAGE_KEY); } catch {}
  };

  const renderNodeAnchor = node => {
    const pos = nodePosMap[node.id] || NODE_POS[node.id];
    if (!pos) return null;
    const vp = viewPoint(pos, portrait);
    const rank = metaState.ranks[node.id] || 0;
    const isMax = rank >= node.maxRank;
    const canBuy = canUpgradeNode(node.id, metaState, wallet);
    const isHeart = !!node.requiresAllMax;
    const isNebulaRoot = !isHeart && ROOT_IDS.indexOf(node.id) >= 0;
    const isRoot = isNebulaRoot || !node.requires || node.requires.length === 0;
    const stateClass = isMax ? 'is-max' : rank > 0 ? 'is-owned' : canBuy ? 'is-available' : isRoot ? 'is-root' : 'is-locked';
    const isSelected = selNode && selNode.id === node.id;
    const sizeClass = isNebulaRoot ? 'size-root' : nodeSizeClass(node);
    const heartFill = isHeart ? (rank > 0 || heartReady ? 1 : heart.have / Math.max(1, heart.total)) : 0;
    const heartLit = isHeart && rank > 0 && metaState.disabledUnlocks.indexOf(node.id) < 0;
    const heartClass = isHeart ? ` meta-heart${heartLit ? ' is-lit' : ''}${heartAbsorb ? ' is-absorbing' : ''}` : '';
    const rootClass = isNebulaRoot ? ' is-nebula-root' : '';
    const flashClass = nodeFlash && nodeFlash.id === node.id ? (nodeFlash.kind === 'max' ? ' is-just-maxed' : ' is-just-upgraded') : '';
    const unlockClass = unlockingIds.indexOf(node.id) >= 0 ? ' is-unlocking' : '';
    const respecDelay = respecNodes && respecNodes[node.id];
    const respecClass = respecDelay != null ? ' is-respeccing' : '';
    const palette = BRANCH_NODE_COLORS[node.branch];
    const anchorStyle = palette
      ? { left: pct(vp[0]), top: pct(vp[1]), '--b-owned': palette.owned, '--b-available': palette.available }
      : { left: pct(vp[0]), top: pct(vp[1]) };
    if (respecDelay != null) anchorStyle['--respec-delay'] = `${respecDelay}ms`;
    anchorStyle['--unfold-delay'] = `${isHeart ? 0 : unfoldDelayOf(node.id, true)}ms`;
    return (
      <div
        key={node.id}
        className={`meta-node-anchor branch-${node.branch} ${stateClass}${rootClass}${isSelected ? ' is-selected' : ''}${heartClass}${flashClass}${unlockClass}${respecClass}`}
        style={anchorStyle}
      >
        {!isHeart && <span className="meta-node-star-seed" aria-hidden="true" />}
        <button
          type="button"
          className={isHeart ? 'meta-node-btn meta-heart-btn' : `meta-node-btn ${sizeClass} ${stateClass}${rootClass}${layoutEdit ? ' is-draggable' : ''}`}
          title={layoutEdit ? `${node.id} [${pos[0]}, ${pos[1]}] (드래그 이동)` : node.name}
          onPointerDown={layoutEdit && !isHeart ? e => startNodeDrag(e, node.id) : undefined}
          onClick={e => {
            e.stopPropagation();
            if (layoutEdit) return;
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
              <span className="meta-node-glyph" style={{ inset: node.maxRank > 1 ? NODE_SEG_INSET : NODE_FRAME_INSET }}>
                <NodeGlyph
                  id={node.id}
                  category={node.category}
                  size={NODE_SIZES[sizeClass] - 2 * (node.maxRank > 1 ? NODE_SEG_INSET : NODE_FRAME_INSET)}
                />
              </span>
            </>
          )}
        </button>
        {isHeart && (
          <span className="meta-heart-caption">
            <span className="meta-heart-caption-name">{node.name}</span>
            <span className="meta-heart-caption-prog">{heart.have} / {heart.total}</span>
          </span>
        )}
      </div>
    );
  };

  const modal = (
    <section className={`meta-tree-modal${tab === 'skins' ? ' is-skins' : ''}`} role="dialog" aria-modal="true" aria-label={META_VIEW_LABELS[tab]} onClick={e => e.stopPropagation()}>
        <button type="button" className="meta-close-btn" onClick={onClose} aria-label="닫기" title="닫기">
          <PixelCloseIcon />
        </button>
        {tab === 'tree' && activeBranch && morphPhase !== 'exit' && (
          <nav className="meta-branch-nav" aria-label="성운 이동" onClick={e => e.stopPropagation()}>
            <button
              type="button"
              className="meta-px-btn meta-branch-back-btn"
              onClick={exitToHub}
            >
              ← 성좌 허브
            </button>
            <div className="meta-branch-tabs" role="tablist">
              {HUB_PORTALS.map(portal => {
                const prog = branchProgress(portal.id, metaState);
                const affordable = branchHasAffordable(portal.id, metaState, wallet);
                const complete = prog.total > 0 && prog.have >= prog.total;
                const isActive = activeBranch === portal.id;
                const celebrating = branchCelebrate === portal.id;
                return (
                  <button
                    key={portal.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    className={`meta-branch-tab branch-${portal.id}${isActive ? ' is-active' : ''}${complete ? ' is-complete' : ''}${celebrating ? ' is-celebrating' : ''}`}
                    style={{ '--b-tab-color': portal.color }}
                    onClick={() => {
                      if (morphPhase) return;
                      if (activeBranch !== portal.id) {
                        setSelectedId(null);
                        setMorphOrigin({
                          id: portal.id,
                          dx: portal.pos[0] - 500,
                          dy: portal.pos[1] - 310,
                          pos: portal.pos,
                        });
                        setActiveBranch(portal.id);
                      }
                    }}
                  >
                    <img src={portal.emblem} width={18} height={18} className="meta-branch-tab-emblem" alt="" aria-hidden="true" />
                    <span className="meta-branch-tab-name">{portal.title}</span>
                    <span className="meta-branch-tab-prog">{prog.have}/{prog.total}</span>
                    {affordable && <span className="meta-branch-dot" aria-label="강화 가능" />}
                  </button>
                );
              })}
            </div>
            {SHOW_LAYOUT_EDIT && <div className="meta-layout-edit-bar">
              <button
                type="button"
                className={`meta-px-btn meta-layout-edit-btn${layoutEdit ? ' is-active' : ''}`}
                onClick={() => {
                  setSelectedId(null);
                  setLayoutEdit(v => !v);
                }}
              >
                {layoutEdit ? '배치 편집 중' : '배치 편집'}
              </button>
              {layoutEdit && (
                <>
                  <button type="button" className="meta-px-btn meta-layout-edit-btn" onClick={saveNodePos}>
                    {savePosState || '저장'}
                  </button>
                  <button type="button" className="meta-px-btn meta-layout-edit-btn" onClick={resetNodePos}>
                    되돌리기
                  </button>
                  {dragInfo && (
                    <span className="meta-layout-coord-badge">
                      {dragInfo.nodeId}: [{dragInfo.x}, {dragInfo.y}]
                    </span>
                  )}
                </>
              )}
            </div>}
          </nav>
        )}
        {tab === 'tree' && (
          <div className="meta-constellation-wrap" ref={constellationWrapRef}>
            <div
              ref={stageRef}
              className={`meta-constellation-stage${activeBranch ? ` is-branch is-nebula-view branch-${activeBranch}` : ' is-hub'}${morphPhase ? ` is-morph-${morphPhase}` : ''}${layoutEdit ? ' is-layout-edit' : ''}${portrait ? ' is-portrait' : ''}`}
              style={morphStyle}
              onClick={() => setSelectedId(null)}
            >
              <PixelNightSky poleU={0.5} poleV={0.5} skyEvent={skyEvent} />

              {showHubLayer && (
                <div className={`meta-stage-layer meta-stage-hub${morphPhase === 'enter' ? ' is-morph-enter' : morphPhase === 'exit' ? ' is-morph-exit' : ''}`}>
                  {HUB_PORTALS.map(portal => {
                    const [x, y] = viewPoint(portal.pos, portrait);
                    return <PixelNebulaFog key={portal.id} branch={portal.id} skyEvent={skyEvent} style={{ left: pct(x), top: pct(y) }} />;
                  })}
                  <PixelLinks
                    portrait={portrait}
                    lines={hubLines(metaState, wallet)}
                    fxRef={fxRef}
                    fxVersion={fxVersion}
                    idlePulse
                    smooth
                  />
                  {HUB_PORTALS.map(portal => {
                    const vp = viewPoint(portal.pos, portrait);
                    const prog = branchProgress(portal.id, metaState);
                    const affordable = branchHasAffordable(portal.id, metaState, wallet);
                    const complete = prog.total > 0 && prog.have >= prog.total;
                    const inProgress = prog.have > 0;
                    const celebrating = branchCelebrate === portal.id;
                    const spiralUrl = META_NEBULA_SPIRALS?.[portal.id];
                    return (
                      <div
                        key={portal.id}
                        className={`meta-hub-portal meta-hub-portal-anchor branch-${portal.id}${complete ? ' is-complete' : inProgress ? ' is-in-progress' : ''}${affordable ? ' is-affordable' : ''}${celebrating ? ' is-celebrating' : ''}`}
                        style={{ left: pct(vp[0]), top: pct(vp[1]), '--b-portal-color': portal.color }}
                      >
                        <button
                          type="button"
                          className="meta-hub-portal-btn"
                          onClick={e => {
                            e.stopPropagation();
                            enterBranch(portal);
                          }}
                        >
                          <span className="meta-hub-portal-ring">
                            <span className="meta-hub-portal-bg" aria-hidden="true">
                              {spiralUrl ? (
                                <img src={spiralUrl} alt="" className="meta-hub-portal-spiral" />
                              ) : (
                                <span className="meta-hub-portal-spiral-fallback" />
                              )}
                            </span>
                            <HubMiniConstellation branchId={portal.id} ranks={metaState.ranks} color={portal.color} posMap={nodePosMap} />
                            {affordable && <span className="meta-branch-dot meta-hub-portal-dot" aria-label="강화 가능" />}
                          </span>
                          <span className="meta-hub-portal-label">
                            <span className="meta-hub-portal-title">{portal.roman}. {portal.title}</span>
                            <span className="meta-hub-portal-prog">
                              {prog.have}/{prog.total}
                              {affordable && <span className="meta-branch-dot meta-hub-portal-label-dot" aria-hidden="true" />}
                            </span>
                          </span>
                        </button>
                      </div>
                    );
                  })}
                  {hubNodes.map(renderNodeAnchor)}
                </div>
              )}

              {showNebulaLayer && (
                <div
                  key={activeBranch}
                  className={`meta-stage-layer meta-stage-nebula branch-${activeBranch}${morphPhase === 'enter' ? ' is-morph-enter' : morphPhase === 'exit' ? ' is-morph-exit' : ''}`}
                >
                  <PixelNebulaFog branch={activeBranch} skyEvent={skyEvent} />
                  <div className="meta-nebula-backdrop" aria-hidden="true">
                    {META_NEBULA_SPIRALS?.[activeBranch] ? (
                      <img
                        src={META_NEBULA_SPIRALS[activeBranch]}
                        alt=""
                        className="meta-nebula-spiral-img"
                      />
                    ) : (
                      <span className="meta-nebula-spiral-fallback" />
                    )}
                  </div>
                  <PixelLinks
                    portrait={portrait}
                    lines={metaTreeLines(metaState, wallet, activeBranch, nodePosMap)}
                    fxRef={fxRef}
                    fxVersion={fxVersion}
                    idlePulse
                    smooth
                  />
                  {branchNodes.map(renderNodeAnchor)}
                </div>
              )}
            </div>
          </div>
        )}
        {tab === 'tree' && selNode && selPos && (
          <div
            key={selNode.id}
            ref={popoverRef}
            className={`meta-node-popover branch-${selNode.branch} ${selActive ? 'is-active ' : ''}${infoDockTop ? 'is-top' : 'is-bottom'}`}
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
              <CostTag cost={selCost} wallet={wallet} shake={costShake} />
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
        {tutorialStep && <MetaTreeTutorial step={tutorialStep} onNext={tutorial.next} />}

        {tab === 'contracts' && (
          <ContractBoard metaState={metaState} unlocked={contractsUnlocked} />
        )}

        {tab === 'skins' && (
          <SkinCarousel metaState={metaState} wallet={wallet} walletNode={<ShardCounter value={wallet} />} />
        )}

        {(tab === 'tree' || actionPending || actionError) && (
          <div className="meta-bottom-overlay">
            {tab === 'tree' && (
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
                        onClick={handleRespec}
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
                  onClick={e => {
                    e.stopPropagation();
                    setConfirmReset(v => !v);
                  }}
                >
                  <PixelResetIcon />
                </button>
              </div>
            )}
          </div>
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
