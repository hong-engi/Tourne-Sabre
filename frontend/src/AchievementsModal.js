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
  getUnclaimedCount,
  claimAchievement,
  claimAllAchievements,
  equipTitle,
  equipBadge,
  subscribeMeta,
} = require('./metaStore');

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

  useEffect(() => {
    if (!open) return undefined;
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

  const unlockedMap = achState.unlocked || {};
  const claimedList = achState.claimed || [];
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
          <div className="ach-title-group">
            <PixelScrollIcon />
            <h2>업적 및 보상</h2>
            <span className="ach-progress-pill">
              <span className="ach-progress-text">{totalUnlocked} / {ACHIEVEMENTS.length}</span>
              <span className="ach-progress-bar" aria-hidden="true">
                <span className="ach-progress-fill" style={{ width: `${ACHIEVEMENTS.length ? Math.round((totalUnlocked / ACHIEVEMENTS.length) * 100) : 0}%` }} />
              </span>
            </span>
          </div>
          <div className="ach-header-actions">
            <button
              type="button"
              className="ach-claim-all-btn"
              disabled={unclaimedCount <= 0}
              onClick={() => showClaimedRewardShower(claimAllAchievements()?.reward)}
            >
              모두 수령 {unclaimedCount > 0 ? `(${unclaimedCount})` : ''}
            </button>
            <button type="button" className="ach-close-btn" onClick={onClose} aria-label="닫기" title="닫기">
              <PixelCloseIcon />
            </button>
          </div>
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

        <div className="ach-list">
          {filtered.map(a => {
            const unlocked = !!unlockedMap[a.id];
            const claimed = claimedList.indexOf(a.id) >= 0;
            const tier = ACHIEVEMENT_TIERS[a.tier] || ACHIEVEMENT_TIERS.bronze;
            const isHiddenLocked = a.hidden && !unlocked;
            const r = a.reward || {};
            return (
              <div
                key={a.id}
                className={`ach-card${unlocked ? ' ach-card-unlocked' : ''}${claimed ? ' ach-card-claimed' : ''}${unlocked && !claimed ? ' ach-card-ready' : ''}`}
                style={{ '--ach-tier-color': tier.color }}
              >
                <div className="ach-card-main">
                  <div className="ach-card-head">
                    <span className="ach-tier-tag">{tier.name}</span>
                    <strong className="ach-card-name">{isHiddenLocked ? '???' : a.name}</strong>
                    {a.scope === 'lifetime' && <span className="ach-scope-tag">누적</span>}
                  </div>
                  <p className="ach-card-desc">
                    {isHiddenLocked ? '조건을 달성하면 공개됩니다.' : <DescriptionText text={a.description} />}
                  </p>
                  {!isHiddenLocked && (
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
                </div>
                <div className="ach-card-action">
                  {unlocked && !claimed && (
                    <button type="button" className="ach-claim-btn" onClick={() => showClaimedRewardShower(claimAchievement(a.id))}>수령</button>
                  )}
                  {claimed && <span className="ach-claimed-label">수령 완료</span>}
                  {!unlocked && <span className="ach-locked-label">미달성</span>}
                </div>
              </div>
            );
          })}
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
