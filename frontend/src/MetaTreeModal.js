import React, { useEffect, useState } from 'react';
import DescriptionText from './DescriptionText';
import './meta-tree.css';
const {
  META_BRANCHES,
  META_NODES,
  META_CONTRACTS,
  META_SKINS,
  totalSpentByCurrency,
  nextCostOf,
  canUpgradeNode,
  canBuySkin,
} = require('./metaTree');
const {
  getWallet,
  getMetaState,
  upgradeMetaNode,
  respecMetaTree,
  toggleMetaUnlock,
  toggleContract,
  buySkin,
  equipSkin,
  subscribeMeta,
} = require('./metaStore');
const { hasAffordableUpgrade } = require('./metaTree');

export function MetaTreeDockButton() {
  const [open, setOpen] = useState(false);
  const [canAfford, setCanAfford] = useState(() => hasAffordableUpgrade(getWallet(), getMetaState()));
  useEffect(() => subscribeMeta(next => setCanAfford(hasAffordableUpgrade(next.wallet, next.metaState))), []);
  return (
    <>
      <button type="button" className="lobby-dock-button" onClick={() => setOpen(true)}>
        <PixelShardIcon size={16} /><span>스킬트리</span>{canAfford && <span className="lobby-shard-badge">!</span>}
      </button>
      {open && <MetaTreeModal onClose={() => setOpen(false)} />}
    </>
  );
}

export function PixelShardIcon({ size = 14 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" aria-hidden="true" shapeRendering="crispEdges">
      <rect x="7" y="1" width="2" height="14" fill="#14532d" />
      <rect x="4" y="3" width="8" height="10" fill="#16a34a" />
      <rect x="2" y="6" width="12" height="4" fill="#22c55e" />
      <rect x="5" y="4" width="4" height="5" fill="#86efac" />
      <rect x="6" y="5" width="2" height="2" fill="#ecfdf5" />
    </svg>
  );
}

export function PixelSealIcon({ size = 14 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" aria-hidden="true" shapeRendering="crispEdges">
      <rect x="2" y="2" width="12" height="12" fill="#164e63" />
      <rect x="3" y="3" width="10" height="10" fill="#0891b2" />
      <rect x="5" y="5" width="6" height="6" fill="#22d3ee" />
      <rect x="7" y="7" width="2" height="2" fill="#cffafe" />
    </svg>
  );
}

export function PixelEssenceIcon({ size = 14 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" aria-hidden="true" shapeRendering="crispEdges">
      <rect x="6" y="1" width="4" height="14" fill="#4c1d95" />
      <rect x="3" y="4" width="10" height="8" fill="#9333ea" />
      <rect x="5" y="5" width="6" height="6" fill="#d6a2ff" />
      <rect x="7" y="6" width="2" height="3" fill="#faf5ff" />
    </svg>
  );
}

export function ShardCounter({ className = '', value }) {
  const [wallet, setWallet] = useState(() => (value != null ? value : getWallet()));
  useEffect(() => {
    if (value != null) {
      setWallet(typeof value === 'number' ? { shards: value, seals: 0, essences: 0 } : value);
      return undefined;
    }
    return subscribeMeta(next => setWallet(next.wallet));
  }, [value]);
  const w = typeof wallet === 'number' ? { shards: wallet, seals: 0, essences: 0 } : (wallet || { shards: 0, seals: 0, essences: 0 });
  return (
    <span className={`shard-counter ${className}`.trim()} title="에메랄드 결정 · 보스 인장 · 초월 정수">
      <PixelShardIcon /><span>{(w.shards || 0).toLocaleString()}</span>
      <PixelSealIcon /><span>{(w.seals || 0).toLocaleString()}</span>
      <PixelEssenceIcon /><span>{(w.essences || 0).toLocaleString()}</span>
    </span>
  );
}

function CostLabel({ cost }) {
  if (!cost) return <span>MAX</span>;
  const parts = [];
  if (cost.shards) parts.push(`${cost.shards} 결정`);
  if (cost.seals) parts.push(`${cost.seals} 인장`);
  if (cost.essences) parts.push(`${cost.essences} 정수`);
  return <span>{parts.join(' · ')}</span>;
}

export default function MetaTreeModal({ onClose }) {
  const [wallet, setWallet] = useState(() => getWallet());
  const [metaState, setMetaState] = useState(() => getMetaState());
  const [tab, setTab] = useState('tree');

  useEffect(() => {
    return subscribeMeta(next => {
      setWallet(next.wallet);
      setMetaState(next.metaState);
    });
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

  const spent = totalSpentByCurrency(metaState.ranks);
  const contractsUnlocked = (metaState.ranks.unlock_contracts || 0) > 0;
  let contractBonusPct = 0;
  for (let i = 0; i < metaState.activeContracts.length; i++) {
    const c = META_CONTRACTS.find(x => x.id === metaState.activeContracts[i]);
    if (c) contractBonusPct += Math.round(c.bonusRewardPct * 100);
  }

  const renderNode = node => {
    const rank = metaState.ranks[node.id] || 0;
    const cost = nextCostOf(node.id, metaState.ranks);
    const canBuy = canUpgradeNode(node.id, metaState, wallet);
    const isActive = rank > 0 && (!node.toggleableInLobby || metaState.disabledUnlocks.indexOf(node.id) < 0);
    const reqMissing = (node.requires || []).filter(rid => !(metaState.ranks[rid] > 0));

    return (
      <div key={node.id} className={`meta-node-card${isActive ? ' is-active' : rank === 0 && reqMissing.length ? ' is-inactive' : ''}`}>
        <div>
          <div className="meta-node-top">
            <span className="meta-node-name">{node.name}</span>
            <span className="meta-node-pips" aria-label={`랭크 ${rank}/${node.maxRank}`}>
              {Array.from({ length: node.maxRank }).map((_, idx) => (
                <span key={idx} className={`meta-pip${idx < rank ? ' filled' : ''}`} />
              ))}
            </span>
          </div>
          <p className="meta-node-desc"><DescriptionText text={node.description} /></p>
        </div>
        <div className="meta-node-foot">
          {node.toggleableInLobby && rank > 0 && (
            <button type="button" className="meta-px-btn" onClick={() => toggleMetaUnlock(node.id)}>
              {isActive ? '사용 중' : '꺼짐'}
            </button>
          )}
          <button type="button" className="meta-px-btn" disabled={!canBuy} onClick={() => upgradeMetaNode(node.id)}>
            <CostLabel cost={cost} />
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="meta-tree-backdrop" onClick={onClose}>
      <section className="meta-tree-modal" role="dialog" aria-modal="true" aria-label="영구 성장" onClick={e => e.stopPropagation()}>
        <header className="meta-tree-header">
          <div>
            <h2 className="meta-tree-title">영구 성장</h2>
            <p className="meta-tree-sub">
              투자: {spent.shards.toLocaleString()} 결정 · {spent.seals} 인장 · {spent.essences} 정수 (무료 초기화 시 스킨 유지)
            </p>
          </div>
          <div className="meta-tree-actions">
            <ShardCounter value={wallet} />
            <button type="button" className="meta-px-btn" onClick={() => setTab('tree')}>스킬트리</button>
            <button type="button" className="meta-px-btn" onClick={() => setTab('contracts')}>
              계약판{contractsUnlocked ? '' : ' (잠김)'}
            </button>
            <button type="button" className="meta-px-btn" onClick={() => setTab('skins')}>스킨</button>
            {tab === 'tree' && (
              <button
                type="button"
                className="meta-px-btn meta-px-btn-respec"
                disabled={!spent.shards && !spent.seals && !spent.essences}
                onClick={() => respecMetaTree()}
              >
                무료 초기화
              </button>
            )}
            <button type="button" className="meta-px-btn" onClick={onClose}>닫기</button>
          </div>
        </header>

        {tab === 'tree' && (
          <div className="meta-tree-columns">
            {META_BRANCHES.map(branch => {
              const nodes = META_NODES.filter(n => n.branch === branch.id);
              return (
                <div key={branch.id} className="meta-branch-col">
                  <h3 className="meta-branch-head" style={{ color: branch.color }}>
                    <span>{branch.name}</span>
                  </h3>
                  <div className="meta-unlock-list">{nodes.map(renderNode)}</div>
                </div>
              );
            })}
          </div>
        )}

        {tab === 'contracts' && (
          <div className="meta-branch-col">
            {!contractsUnlocked ? (
              <p className="meta-node-desc">기동과 변칙 브랜치의 &apos;고난도 계약판&apos; 노드를 해금하면 활성화됩니다.</p>
            ) : (
              <>
                <p className="meta-node-desc" style={{ marginBottom: 10 }}>
                  현재 적용 중인 재화 보상 배율: <strong>+{contractBonusPct}%</strong>
                </p>
                <div className="meta-unlock-list">
                  {META_CONTRACTS.map(c => {
                    const on = metaState.activeContracts.indexOf(c.id) >= 0;
                    return (
                      <div key={c.id} className={`meta-node-card${on ? ' is-active' : ''}`}>
                        <div className="meta-node-top">
                          <span className="meta-node-name">{c.name} (+{Math.round(c.bonusRewardPct * 100)}%)</span>
                          <button type="button" className="meta-px-btn" onClick={() => toggleContract(c.id)}>
                            {on ? '활성' : '끄기'}
                          </button>
                        </div>
                        <p className="meta-node-desc">{c.description}</p>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        )}

        {tab === 'skins' && (
          <div className="meta-unlock-list">
            {META_SKINS.map(skin => {
              const owned = metaState.ownedSkins.indexOf(skin.id) >= 0;
              const equipped = metaState.equippedSkin === skin.id;
              const canBuy = canBuySkin(skin.id, metaState, wallet);
              return (
                <div key={skin.id} className={`meta-node-card${equipped ? ' is-active' : ''}`}>
                  <div className="meta-node-top">
                    <span className="meta-node-name">{skin.name}</span>
                    {owned ? (
                      <button type="button" className="meta-px-btn" onClick={() => equipSkin(skin.id)}>
                        {equipped ? '장착 중 (해제)' : '장착'}
                      </button>
                    ) : (
                      <button type="button" className="meta-px-btn" disabled={!canBuy} onClick={() => buySkin(skin.id)}>
                        <CostLabel cost={skin.cost} />
                      </button>
                    )}
                  </div>
                  <p className="meta-node-desc">{skin.description} (해금 조건: {skin.condition.label})</p>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
