import React, { useState } from 'react';
import PixelNightSky from './PixelNightSky';
import { PixelHex, PixelLinks } from './PixelConstellation';
import { PixelCornerFrame, PixelRuneCircle, PixelSealChains } from './ContractSigil';
import { META_CONTRACT_ICONS } from './metaArt';
const { META_CONTRACTS } = require('./metaTree');
const { toggleContract, clearContracts } = require('./metaStore');

// 계약: 왼쪽은 계약 목록, 오른쪽은 여섯 계약 인장이 원을 이루는 픽셀 서약진.
// 좌표는 정사각 640×640 기준으로 두고, 무대는 컨테이너의 짧은 변에 맞춰 정사각으로 키운다.
const STAGE_SIZE = 640;
const CENTER = [320, 320];
const SOCKET_R = 205;

const CONTRACT_STYLE = {
  bossOnePlusOne: { color: '#f87171', dim: '#7f2a2a', bg: '#1f0b0d', glyph: 'M2 10h10v2H2zM2 4h2v6H2zM6 3h2v7H6zM10 4h2v6h-2zM4 7h2v3H4zM8 7h2v3H8z' },
  dualVariant: { color: '#d8b4fe', dim: '#543578', bg: '#140d1f', glyph: 'M4 3h2v2H4zM3 5h4v4H3zM4 9h2v2H4zM8 3h2v2H8zM7 5h4v4H7zM8 9h2v2H8z' },
  enemyOverdrive: { color: '#f5c97a', dim: '#665029', bg: '#17120a', glyph: 'M7 1h3v2H7zM6 3h3v2H6zM4 5h6v2H4zM7 7h3v2H7zM6 9h2v2H6zM5 11h2v2H5z' },
  steelArmor: { color: '#7dd3fc', dim: '#2c5870', bg: '#0a1720', glyph: 'M3 2h8v2H3zM2 4h10v4H2zM3 8h8v2H3zM5 10h4v2H5zM6 12h2v1H6z' },
  swarmSurge: { color: '#6ee7b7', dim: '#26614d', bg: '#0a1914', glyph: 'M5 2h4v4H5zM2 8h3v3H2zM9 8h3v3H9zM6 9h2v2H6z' },
  toughHorde: { color: '#f9a8d4', dim: '#7a3560', bg: '#1d0b17', glyph: 'M3 3h3v1H3zM8 3h3v1H8zM2 4h10v4H2zM3 8h8v2H3zM5 10h4v1H5zM6 11h2v1H6z' },
};
const DEFAULT_STYLE = { color: '#e6f2ec', dim: '#3b524b', bg: '#0b141b', glyph: 'M5 5h4v4H5z' };

// 맺은 계약 수별 단계 이름. 모두 맺으면 마지막 이름을 쓴다.
const PACT_TIERS = ['봉인', '서약 I', '서약 II', '서약 III', '맹약 IV', '맹약 V', '육망 혈약'];
function tierName(count, total) {
  if (count >= total) return PACT_TIERS[PACT_TIERS.length - 1];
  return PACT_TIERS[Math.min(count, PACT_TIERS.length - 2)];
}

const SOCKETS = META_CONTRACTS.map((c, i) => {
  const a = -Math.PI / 2 + (i * Math.PI * 2) / META_CONTRACTS.length;
  return { id: c.id, a, x: Math.round(CENTER[0] + Math.cos(a) * SOCKET_R), y: Math.round(CENTER[1] + Math.sin(a) * SOCKET_R) };
});

function styleOf(id) {
  return CONTRACT_STYLE[id] || DEFAULT_STYLE;
}

function pctOf(c) {
  return Math.round(c.bonusRewardPct * 100);
}

function ContractGlyph({ id, size = 14 }) {
  const iconUrl = META_CONTRACT_ICONS[id];
  if (iconUrl) {
    return (
      <img
        className="contract-glyph"
        src={iconUrl}
        alt=""
        width={size}
        height={size}
        draggable={false}
        aria-hidden="true"
      />
    );
  }
  return (
    <svg className="contract-glyph" width={size} height={size} viewBox="0 0 14 14" aria-hidden="true" shapeRendering="crispEdges">
      <path d={styleOf(id).glyph} fill="currentColor" />
    </svg>
  );
}

// 잠금 자물쇠(해금 전 계약판 표시용).
function PixelLock({ size = 14 }) {
  return (
    <svg className="contract-lock-icon" width={size} height={size} viewBox="0 0 14 14" aria-hidden="true" shapeRendering="crispEdges">
      <path className="contract-lock-shackle" d="M5 1h4v1H5zM4 2h2v3H4zM8 2h2v3H8z" fill="currentColor" />
      <path d="M3 5h8v7H3z" fill="currentColor" />
      <path d="M6 7h2v2H6zM6.5 9h1v2h-1z" fill="#060b10" />
    </svg>
  );
}

function hexVars(id) {
  const s = styleOf(id);
  return { '--c-color': s.color, '--c-dim': s.dim, '--c-bg': s.bg };
}

function boardLines(active, unlocked) {
  const lines = [];
  const n = SOCKETS.length;
  const spokeDelay = unlocked ? 180 : 640;
  const spokeDur = unlocked ? 240 : 220;
  const hexDelay = unlocked ? 480 : 720;
  for (let i = 0; i < n; i++) {
    const s = SOCKETS[i];
    const on = active.indexOf(s.id) >= 0;
    lines.push({
      x1: CENTER[0], y1: CENTER[1], x2: s.x, y2: s.y,
      color: on ? styleOf(s.id).color : '#22303c',
      dash: on ? undefined : [1, 2],
      alpha: on ? 0.8 : 1,
      delay: spokeDelay, dur: spokeDur,
    });
  }
  // 서약한 인장끼리는 한 칸 건너 이어져(두 삼각형), 여섯을 모두 맺으면 육망성이 된다.
  for (let i = 0; i < n; i++) {
    const a = SOCKETS[i], b = SOCKETS[(i + 2) % n];
    const both = active.indexOf(a.id) >= 0 && active.indexOf(b.id) >= 0;
    lines.push({
      x1: a.x, y1: a.y, x2: b.x, y2: b.y,
      color: both ? '#fde68a' : '#1a2530',
      thick: both,
      dash: both ? undefined : [1, 3],
      delay: hexDelay, dur: 360,
    });
  }
  if (!unlocked) return lines.map(l => Object.assign({}, l, { color: '#1a2530', thick: false, dash: [1, 3], alpha: 1 }));
  return lines;
}

function boardRings(unlocked) {
  const outerDelay = unlocked ? 380 : 640;
  return [
    { cx: CENTER[0], cy: CENTER[1], r: 92, color: '#3a3320', dash: [2, 2], delay: 0, dur: 420 },
    { cx: CENTER[0], cy: CENTER[1], r: SOCKET_R, color: '#243440', delay: outerDelay, dur: 420 },
    { cx: CENTER[0], cy: CENTER[1], r: 266, color: '#16232c', dash: [2, 2], delay: outerDelay, dur: 420 },
    { cx: CENTER[0], cy: CENTER[1], r: 286, color: '#101a21', dash: [1, 3], delay: outerDelay, dur: 420 },
  ];
}

export default function ContractBoard({ metaState, unlocked }) {
  const active = metaState.activeContracts;
  const [focusId, setFocusId] = useState(null);
  const [hoverId, setHoverId] = useState(null);
  const [rattle, setRattle] = useState({ seq: 0, x: CENTER[0], y: CENTER[1] });

  let bonusPct = 0;
  let maxPct = 0;
  for (let i = 0; i < META_CONTRACTS.length; i++) {
    maxPct += pctOf(META_CONTRACTS[i]);
    if (active.indexOf(META_CONTRACTS[i].id) >= 0) bonusPct += pctOf(META_CONTRACTS[i]);
  }
  const count = META_CONTRACTS.filter(c => active.indexOf(c.id) >= 0).length;
  const complete = count === META_CONTRACTS.length;
  const shownId = hoverId || focusId;
  const shown = shownId ? META_CONTRACTS.find(c => c.id === shownId) : null;

  const coreStyle = { left: `${CENTER[0] / (STAGE_SIZE / 100)}%`, top: `${CENTER[1] / (STAGE_SIZE / 100)}%` };

  const pick = id => {
    if (!unlocked) return;
    setFocusId(id);
    toggleContract(id);
  };

  const triggerSealRattle = e => {
    if (unlocked) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = rect.width ? ((e.clientX - rect.left) / rect.width) * STAGE_SIZE : CENTER[0];
    const y = rect.height ? ((e.clientY - rect.top) / rect.height) * STAGE_SIZE : CENTER[1];
    setRattle(prev => ({ seq: prev.seq + 1, x, y }));
  };

  return (
    <div className={`contract-board${unlocked ? '' : ' is-sealed'}${complete ? ' is-complete' : ''}`}>
      {unlocked && <aside className="contract-inventory">
        <div className="contract-inventory-head">
          <span>계약 목록</span>
          <span className="contract-count">{count} / {META_CONTRACTS.length}</span>
        </div>
        <div className="contract-inventory-list">
          {META_CONTRACTS.map(c => {
            const on = active.indexOf(c.id) >= 0;
            return (
              <button
                key={c.id}
                type="button"
                className={`contract-row${on ? ' is-on' : ''}${shownId === c.id ? ' is-focus' : ''}`}
                style={hexVars(c.id)}
                onClick={() => pick(c.id)}
                onMouseEnter={() => setHoverId(c.id)}
                onMouseLeave={() => setHoverId(null)}
              >
                <span className="contract-row-hex">
                  <PixelHex size={30} />
                  <ContractGlyph id={c.id} size={20} />
                </span>
                <span className="contract-row-text">
                  <span className="contract-row-name">{c.name}</span>
                  <span className="contract-row-pct">보상 +{pctOf(c)}%</span>
                </span>
                <span className="contract-row-pip" aria-hidden="true" />
              </button>
            );
          })}
        </div>
        <div className="contract-detail">
          {shown ? (
            <>
              <div className="contract-detail-head" style={hexVars(shown.id)}>
                <span className="contract-detail-name">{shown.name}</span>
                <span className="contract-detail-state">{active.indexOf(shown.id) >= 0 ? '서약 중' : '미서약'}</span>
              </div>
              <p className="contract-detail-desc">{shown.description}</p>
              <p className="contract-detail-pct">재화 보상 +{pctOf(shown)}%</p>
            </>
          ) : (
            <p className="contract-detail-desc">계약을 맺을수록 적이 강해지고, 재화 보상이 늘어납니다.</p>
          )}
        </div>
        <button
          type="button"
          className="meta-px-btn meta-px-btn-respec contract-clear-btn"
          disabled={count === 0}
          onClick={() => { clearContracts(); setFocusId(null); }}
        >
          모든 계약 파기
        </button>
      </aside>}

      <div className="contract-stage-wrap">
        <PixelNightSky poleV={0.5} aurora />
        <PixelCornerFrame />
        <div className="contract-stage" onClick={!unlocked ? triggerSealRattle : undefined}>
          <PixelLinks rings={boardRings(unlocked)} lines={boardLines(active, unlocked)} viewW={STAGE_SIZE} viewH={STAGE_SIZE} />
          <PixelRuneCircle state={!unlocked ? 'sealed' : complete ? 'complete' : 'open'} socketAngles={SOCKETS.map(s => s.a)} />

          <div className="contract-core" style={coreStyle}>
            <PixelHex size={156} />
            {unlocked ? (
              <div className="contract-core-text">
                <span className="contract-core-tier">{tierName(count, META_CONTRACTS.length)}</span>
                <span className="contract-core-pct">+{bonusPct}%</span>
                <span className="contract-core-sub">재화 보상</span>
                <span className="contract-core-gauge" aria-hidden="true">
                  <span style={{ width: `${maxPct ? (bonusPct / maxPct) * 100 : 0}%` }} />
                </span>
              </div>
            ) : null}
          </div>

          {SOCKETS.map((s, i) => {
            const c = META_CONTRACTS[i];
            const on = active.indexOf(c.id) >= 0;
            const below = s.y > CENTER[1];
            return (
              <div
                key={s.id}
                className={`contract-socket-anchor${on ? ' is-on' : ''}${shownId === c.id ? ' is-focus' : ''}${below ? ' label-below' : ' label-above'}`}
                style={Object.assign({ left: `${s.x / (STAGE_SIZE / 100)}%`, top: `${s.y / (STAGE_SIZE / 100)}%`, '--reveal-delay': unlocked ? '420ms' : '680ms' }, hexVars(c.id))}
              >
                <button
                  type="button"
                  className="contract-socket"
                  title={c.name}
                  disabled={!unlocked}
                  onClick={() => pick(c.id)}
                  onMouseEnter={() => setHoverId(c.id)}
                  onMouseLeave={() => setHoverId(null)}
                >
                  <PixelHex size={72} />
                  <ContractGlyph id={c.id} size={44} />
                </button>
                <span className="contract-socket-label">
                  <span className="contract-socket-name">{c.name}</span>
                  <span className="contract-socket-pct">{unlocked ? `+${pctOf(c)}%` : '???'}</span>
                </span>
              </div>
            );
          })}
          {!unlocked && <PixelSealChains center={CENTER} sockets={SOCKETS} rattle={rattle} />}
          {!unlocked && (
            <div className="contract-core contract-core-overlay" style={coreStyle}>
              <span className="contract-core-sealed">
                <span key={rattle.seq} className={rattle.seq ? 'contract-lock-rattle' : 'contract-lock-intro'}>
                  <PixelLock size={40} />
                </span>
              </span>
              <div className="contract-seal-banner">
                <span className="contract-seal-banner-title">봉인됨</span>
                <span className="contract-seal-banner-sub">변칙의 성운에서 해금</span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
