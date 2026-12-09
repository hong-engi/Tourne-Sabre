import React, { useEffect, useState } from 'react';
import DescriptionText from './DescriptionText';
import { PixelShardIcon, PixelSealIcon, PixelEssenceIcon } from './MetaTreeModal';
import { META_ICONS } from './metaArt';
import { CoinIcon, showClaimedRewardShower } from './CoinShower';
import PixelCloseIcon from './PixelCloseIcon';
import './achievements.css';

const {
  ACHIEVEMENT_CATEGORIES,
  ACHIEVEMENT_TIERS,
  ACHIEVEMENTS,
  ACHIEVEMENT_TITLES,
  ACHIEVEMENT_TITLE_MAP,
  ACHIEVEMENT_BADGES,
  ACHIEVEMENT_BADGE_MAP,
  computeUnlockedBadges,
  getUnlockedTitles,
} = require('./achievements');
const {
  getAchievementState,
  getMetaState,
  getUnclaimedCount,
  claimAchievement,
  claimAllAchievements,
  equipTitle,
  equipBadge,
  subscribeMeta,
} = require('./metaStore');

function getAchievementProgressText(ach, achState, metaState) {
  if (!ach || ach.scope !== 'lifetime' || !ach.condition) return null;
  const ctx = {
    lifetime: (achState && achState.counters) || {},
    meta: {
      defeatedBosses: (metaState && metaState.defeatedBosses) || [],
      unlockedNodeCount: Object.keys((metaState && metaState.ranks) || {}).length,
    },
  };
  const parts = String(ach.condition.metric || '').split('.');
  let val = ctx;
  for (let i = 0; i < parts.length; i += 1) {
    if (val == null) return null;
    val = val[parts[i]];
  }
  const { op, target } = ach.condition;
  if (op === 'gte' && typeof target === 'number') {
    const cur = Number(val) || 0;
    return `${Math.min(cur, target)} / ${target}`;
  }
  if (op === 'contains_all' && Array.isArray(target)) {
    const list = Array.isArray(val) ? val : [];
    let matched = 0;
    for (let i = 0; i < target.length; i += 1) {
      if (list.indexOf(target[i]) >= 0) matched += 1;
    }
    return `${matched} / ${target.length}`;
  }
  return null;
}

const OPEN_EVENT = 'tourne-sabre-open-achievements';

export function requestOpenAchievements() {
  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function' && typeof CustomEvent === 'function') {
    window.dispatchEvent(new CustomEvent(OPEN_EVENT));
  }
}

// 업적 훈장: 붉은 리본에 매달린 금 메달(트로피는 순위표에서 쓴다).
export function PixelScrollIcon({ size = 32 }) {
  return <img src={META_ICONS.dockAchievements} width={size} height={size} className="meta-px-icon" alt="" aria-hidden="true" />;
}

export function AchievementsDockButton({ active = false, onSelect }) {
  const [unclaimed, setUnclaimed] = useState(() => getUnclaimedCount());
  useEffect(() => subscribeMeta(snap => setUnclaimed(snap.unclaimedCount || 0)), []);
  return (
    <button
      type="button"
      className={`lobby-dock-button ach-dock-btn${unclaimed > 0 ? ' is-unclaimed' : ''}${active ? ' is-active' : ''}`}
      aria-pressed={active || undefined}
      onClick={() => (onSelect ? onSelect('achievements') : requestOpenAchievements())}
      title={unclaimed > 0 ? `업적 및 보상 (미수령 ${unclaimed}개)` : '업적 및 보상'}
    >
      <PixelScrollIcon size={32} />
      <span>업적</span>
      {unclaimed > 0 && (
        <span className="lobby-dock-badge" aria-hidden="true">
          {unclaimed > 9 ? '9+' : unclaimed}
        </span>
      )}
    </button>
  );
}

export function AchievementsModal({ open, onClose, embedded = false }) {
  const [achState, setAchState] = useState(() => getAchievementState());
  const [tab, setTab] = useState('all');
  const [claiming, setClaiming] = useState(false);
  const [claimFailed, setClaimFailed] = useState(false);

  useEffect(() => {
    if (!open) return undefined;
    setClaimFailed(false);
    setAchState(getAchievementState());
    return subscribeMeta(snap => {
      if (snap.achievementState) setAchState(snap.achievementState);
    });
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = e => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  async function handleClaim(id) {
    setClaiming(true);
    setClaimFailed(false);
    try {
      const reward = id ? await claimAchievement(id) : (await claimAllAchievements())?.reward;
      if (reward) showClaimedRewardShower(reward);
      else setClaimFailed(true);
    } finally {
      setClaiming(false);
    }
  }

  const unlockedMap = achState.unlocked || {};
  const claimedList = achState.claimed || [];
  const metaState = getMetaState();
  const totalUnlocked = Object.keys(unlockedMap).length;
  const unclaimedCount = getUnclaimedCount();
  const unlockedTitles = getUnlockedTitles(achState);
  const unlockedBadges = computeUnlockedBadges(achState);

  const filtered = ACHIEVEMENTS.filter(a => tab === 'all' || a.category === tab);
  filtered.sort((a, b) => {
    const aUnl = !!unlockedMap[a.id];
    const bUnl = !!unlockedMap[b.id];
    const aClaimed = claimedList.indexOf(a.id) >= 0;
    const bClaimed = claimedList.indexOf(b.id) >= 0;
    const aRank = aUnl && !aClaimed ? 0 : aUnl ? 1 : 2;
    const bRank = bUnl && !bClaimed ? 0 : bUnl ? 1 : 2;
    return aRank - bRank;
  });

  const modal = (
    <div className="ach-modal" role="dialog" aria-modal="true" aria-label="업적 및 보상" onClick={e => e.stopPropagation()}>
        <header className="ach-header">
          <div className="ach-header-top">
            <div className="ach-title-group">
              <PixelScrollIcon size={24} />
              <h2>업적 및 보상</h2>
            </div>
            <button type="button" className="ach-close-btn" onClick={onClose} aria-label="닫기" title="닫기">
              <PixelCloseIcon />
            </button>
          </div>
          <div className="ach-header-sub">
            <span className="ach-progress-pill">
              <span className="ach-progress-text">{totalUnlocked} / {ACHIEVEMENTS.length}</span>
              <span className="ach-progress-bar" aria-hidden="true">
                <span className="ach-progress-fill" style={{ width: `${ACHIEVEMENTS.length ? Math.round((totalUnlocked / ACHIEVEMENTS.length) * 100) : 0}%` }} />
              </span>
            </span>
            <button
              type="button"
              className={`ach-claim-all-btn${unclaimedCount > 0 ? ' is-ready' : ''}`}
              disabled={claiming || unclaimedCount <= 0}
              onClick={() => handleClaim()}
            >
              모두 수령{unclaimedCount > 0 ? ` (${unclaimedCount})` : ''}
            </button>
          </div>
          {claimFailed && <span role="alert">보상 수령을 완료하지 못했습니다.</span>}
        </header>

        <div className="ach-equip-bar">
          <label className="ach-equip-field">
            <span>칭호</span>
            <select
              value={achState.equippedTitle || ''}
              onChange={e => equipTitle(e.target.value || null)}
            >
              <option value="">없음</option>
              {ACHIEVEMENT_TITLES.map(t => (
                <option key={t.id} value={t.id} disabled={unlockedTitles.indexOf(t.id) < 0}>
                  {t.name}{unlockedTitles.indexOf(t.id) < 0 ? ' (잠김)' : ''}
                </option>
              ))}
            </select>
          </label>
          <label className="ach-equip-field">
            <span>배지</span>
            <select
              value={achState.equippedBadge || ''}
              onChange={e => equipBadge(e.target.value || null)}
            >
              <option value="">없음</option>
              {ACHIEVEMENT_BADGES.map(b => (
                <option key={b.id} value={b.id} disabled={unlockedBadges.indexOf(b.id) < 0}>
                  {b.name}{unlockedBadges.indexOf(b.id) < 0 ? ' (잠김)' : ''}
                </option>
              ))}
            </select>
          </label>
          {((achState.equippedTitle && ACHIEVEMENT_TITLE_MAP[achState.equippedTitle]) ||
            (achState.equippedBadge && ACHIEVEMENT_BADGE_MAP[achState.equippedBadge])) && (
            <div className="ach-equip-previews">
              {achState.equippedTitle && ACHIEVEMENT_TITLE_MAP[achState.equippedTitle] && (
                <span
                  className="ach-title-preview"
                  style={{ color: ACHIEVEMENT_TITLE_MAP[achState.equippedTitle].color }}
                >
                  [{ACHIEVEMENT_TITLE_MAP[achState.equippedTitle].name}]
                </span>
              )}
              {achState.equippedBadge && ACHIEVEMENT_BADGE_MAP[achState.equippedBadge] && (
                <span
                  className="ach-badge-preview"
                  style={{ borderColor: ACHIEVEMENT_BADGE_MAP[achState.equippedBadge].cssToken.borderColor }}
                >
                  {ACHIEVEMENT_BADGE_MAP[achState.equippedBadge].name}
                </span>
              )}
            </div>
          )}
        </div>

        <div className="ach-tabs-wrap">
          <nav className="ach-tabs" role="tablist" aria-label="업적 분류">
            <button type="button" role="tab" aria-selected={tab === 'all'} className={`ach-tab${tab === 'all' ? ' ach-tab-on' : ''}`} onClick={() => setTab('all')}>전체</button>
            {ACHIEVEMENT_CATEGORIES.map(c => (
              <button
                key={c.id}
                type="button"
                role="tab"
                aria-selected={tab === c.id}
                className={`ach-tab${tab === c.id ? ' ach-tab-on' : ''}`}
                onClick={() => setTab(c.id)}
              >
                {c.name}
              </button>
            ))}
          </nav>
        </div>

        <div className="ach-list-wrap">
          <div className="ach-list">
            {filtered.map(a => {
              const unlocked = !!unlockedMap[a.id];
              const claimed = claimedList.indexOf(a.id) >= 0;
              const tier = ACHIEVEMENT_TIERS[a.tier] || ACHIEVEMENT_TIERS.bronze;
              const isHiddenLocked = a.hidden && !unlocked;
              const r = a.reward || {};
              const hasRewards = r.shards > 0 || r.seals > 0 || r.essences > 0 || r.coins > 0 || (r.titleId && ACHIEVEMENT_TITLE_MAP[r.titleId]) || r.skinId;
              const progressText = !unlocked ? getAchievementProgressText(a, achState, metaState) : null;
              return (
                <div
                  key={a.id}
                  data-tier={a.tier}
                  className={`ach-card${unlocked ? ' ach-card-unlocked' : ' ach-card-locked'}${claimed ? ' ach-card-claimed' : ''}${unlocked && !claimed ? ' ach-card-ready' : ''}`}
                  style={{ '--ach-tier-color': tier.color }}
                >
                  <div className="ach-card-head">
                    <div className="ach-card-title-row">
                      <span className="ach-tier-tag">{tier.name}</span>
                      <strong className="ach-card-name">{isHiddenLocked ? '???' : a.name}</strong>
                      {a.scope === 'lifetime' && <span className="ach-scope-tag">누적</span>}
                    </div>
                    <div className="ach-card-status">
                      {unlocked && !claimed && (
                        <button type="button" className="ach-claim-btn" disabled={claiming} onClick={() => handleClaim(a.id)}>수령</button>
                      )}
                      {claimed && <span className="ach-claimed-label">수령 완료</span>}
                      {!unlocked && <span className="ach-locked-label">미달성</span>}
                    </div>
                  </div>
                  <p className="ach-card-desc">
                    {isHiddenLocked ? '조건을 달성하면 공개됩니다.' : <DescriptionText text={a.description} />}
                  </p>
                  {!isHiddenLocked && (hasRewards || progressText) && (
                    <div className="ach-card-footer">
                      {hasRewards && (
                        <div className="ach-rewards-row">
                          {r.shards > 0 && <span className="ach-rew-chip"><PixelShardIcon size={12} />{r.shards}</span>}
                          {r.seals > 0 && <span className="ach-rew-chip"><PixelSealIcon size={12} />{r.seals}</span>}
                          {r.essences > 0 && <span className="ach-rew-chip"><PixelEssenceIcon size={12} />{r.essences}</span>}
                          {r.coins > 0 && <span className="ach-rew-chip"><CoinIcon size={12} />{r.coins}</span>}
                          {r.titleId && ACHIEVEMENT_TITLE_MAP[r.titleId] && (
                            <span className="ach-rew-chip ach-rew-title">칭호: {ACHIEVEMENT_TITLE_MAP[r.titleId].name}</span>
                          )}
                          {r.skinId && <span className="ach-rew-chip ach-rew-skin">검 스킨</span>}
                        </div>
                      )}
                      {progressText && <span className="ach-card-progress">{progressText}</span>}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
  );
  if (embedded) return modal;
  return (
    <div className="ach-backdrop" onClick={onClose}>
      {modal}
    </div>
  );
}
