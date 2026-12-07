import React, { useEffect, useRef, useState } from 'react';
import { soloTransport } from './soloTransport';

const {
  ACHIEVEMENTS,
  ACHIEVEMENT_MAP,
  ACHIEVEMENT_TIERS,
  applyRunCountersToLifetime,
  evaluateRunAchievements,
  evaluateLifetimeAchievements,
} = require('./achievements');
const { getAchievementState, getLastRunNewAchievements, getMetaState } = require('./metaStore');

const DISPLAY_MS = 3200;

export default function AchievementToast({ playerId, lowSpec }) {
  const [visible, setVisible] = useState([]);
  const timers = useRef(new Set());

  useEffect(() => {
    const pending = timers.current;
    return () => pending.forEach(clearTimeout);
  }, []);

  useEffect(() => {
    timers.current.forEach(clearTimeout);
    timers.current.clear();
    setVisible([]);
    if (!playerId) return undefined;

    // Progress snapshots contain the whole run, so project each one from the same saved totals.
    const achievementState = getAchievementState();
    const metaState = getMetaState();
    const announced = new Set(Object.keys(achievementState.unlocked));
    const announce = ids => {
      const additions = [];
      for (const id of ids) {
        if (announced.has(id)) continue;
        announced.add(id);
        additions.push({ id, unlockedCount: announced.size });
      }
      if (!additions.length) return;
      setVisible(current => current.concat(additions));
      const timer = setTimeout(() => {
        timers.current.delete(timer);
        setVisible(current => current.filter(notice => !additions.includes(notice)));
      }, DISPLAY_MS);
      timers.current.add(timer);
    };

    const onProgress = summary => {
      if (summary?.id !== playerId) return;
      const defeatedBosses = metaState.defeatedBosses.concat(summary.ach.bossEncounters.types);
      const liveMeta = { ...metaState, defeatedBosses };
      const liveState = applyRunCountersToLifetime(summary, achievementState);
      const run = evaluateRunAchievements(summary, liveState, liveMeta, true);
      const lifetime = evaluateLifetimeAchievements(liveState, liveMeta);
      announce(run.newlyUnlocked.concat(lifetime.newlyUnlocked));
    };
    const onEnd = summary => {
      if (summary?.id === playerId) announce(getLastRunNewAchievements());
    };

    soloTransport.on('run:progress', onProgress);
    soloTransport.on('run:end', onEnd);
    return () => {
      soloTransport.off('run:progress', onProgress);
      soloTransport.off('run:end', onEnd);
    };
  }, [playerId]);

  return (
    <div className={`ach-toast-stack${lowSpec ? ' ach-toast-lowspec' : ''}`} role="status">
      {visible.map(({ id, unlockedCount }) => {
        const achievement = ACHIEVEMENT_MAP[id];
        const tier = ACHIEVEMENT_TIERS[achievement.tier] || ACHIEVEMENT_TIERS.bronze;
        return (
          <div key={id} className="ach-toast" style={{ '--ach-tier-color': tier.color }}>
            <div className="ach-toast-header">
              <div className="ach-toast-kicker">업적 달성! ({tier.name})</div>
              <span className="ach-progress-text" aria-label={`전체 업적 ${ACHIEVEMENTS.length}개 중 ${unlockedCount}개 달성`}>
                {unlockedCount} / {ACHIEVEMENTS.length}
              </span>
            </div>
            <div className="ach-toast-name">{achievement.name}</div>
          </div>
        );
      })}
    </div>
  );
}
