import React from 'react';
import {augmentIconSrc} from './augmentIcon';
import toyBox from './assets/pixel/effects/223-toy-box.png';
import gamblerDice from './assets/pixel/effects/222-gambler-dice.png';
import glitchEcho from './assets/pixel/effects/1283-synergy-hud-glitch-echo.png';
import realityGlitch from './assets/pixel/effects/1284-synergy-hud-reality-glitch.png';
import cartoonFever from './assets/pixel/effects/1285-synergy-hud-cartoon-fever.png';
import resonanceOverdrive from './assets/pixel/effects/1286-synergy-hud-resonance-overdrive.png';
import summonFrenzy from './assets/pixel/effects/1287-synergy-hud-summon-frenzy.png';
import spinOverdrive from './assets/pixel/effects/1288-synergy-hud-spin-overdrive.png';
import titanGiant from './assets/pixel/effects/1289-synergy-hud-titan-giant.png';
import domBind from './assets/pixel/effects/1290-synergy-hud-dom-bind.png';
import ironCharge from './assets/pixel/effects/1291-synergy-hud-iron-charge.png';

const rules = require('./gameRules');
const AUGMENT_MAP = new Map(rules.AUGMENTS.map(a => [a.id, a]));

// 시너지 보너스 전용 아이콘 (11종 전체 연결 완료)
const SYNERGY_ART = {
  toy: toyBox,
  dice: gamblerDice,
  glitch: glitchEcho,
  error: realityGlitch,
  fever: cartoonFever,
  resonance: resonanceOverdrive,
  summon: summonFrenzy,
  spin: spinOverdrive,
  titan: titanGiant,
  dominate: domBind,
  shield: ironCharge,
};

const SYNERGY_GLYPHS = {
  toy: '★',
  dice: '⚄',
  glitch: '⚡',
  error: '!',
  fever: '✦',
  resonance: '❖',
  summon: '◎',
  spin: '↻',
  titan: '▲',
  dominate: '▼',
  shield: '⛨',
};

function formatTime(ms, isActive) {
  if (!ms || ms <= 0) return null;
  if (isActive && ms < 10000) return `${(ms / 1000).toFixed(1)}`;
  return `${Math.ceil(ms / 1000)}`;
}

function sweepDeg(buff) {
  if (buff.state === 'active' && buff.duration > 0) {
    const ratio = Math.max(0, Math.min(1, 1 - (buff.activeRemaining || 0) / buff.duration));
    return Math.round(ratio * 360);
  }
  if (buff.state === 'cooldown' && buff.cooldown > 0) {
    const ratio = Math.max(0, Math.min(1, (buff.cooldownRemaining || 0) / buff.cooldown));
    return Math.round(ratio * 360);
  }
  return 0;
}

export default function AugmentBuffBar({buffs = [], augmentProgress = null, paused = false}) {
  if (!buffs.length) return null;
  const visible = buffs.filter(b => b.kind === 'synergy' || augmentIconSrc(b.id));
  if (!visible.length) return null;

  return (
    <div className="augment-buff-bar" role="region" aria-label="증강 및 시너지 상태">
      {visible.map(buff => {
        const isSynergy = buff.kind === 'synergy';
        const aug = isSynergy ? null : AUGMENT_MAP.get(buff.id);
        const name = isSynergy ? buff.name : (aug?.name || buff.id);
        const desc = isSynergy ? buff.description : (aug?.description || '');
        const iconSrc = isSynergy ? (SYNERGY_ART[buff.icon] || null) : augmentIconSrc(buff.id);
        const state = paused ? 'paused' : (buff.state || 'ready');
        const isActive = state === 'active';
        const isCooldown = state === 'cooldown';
        const timer = isActive
          ? formatTime(buff.activeRemaining, true)
          : isCooldown
            ? formatTime(buff.cooldownRemaining, false)
            : null;
        const deg = (isActive || isCooldown) ? sweepDeg(buff) : 0;
        const hasStacks = buff.stacks !== null && buff.stacks !== undefined && buff.stacks !== '' && buff.stacks !== 0;
        const statusText = buff.detail || (!isSynergy && augmentProgress ? augmentProgress[buff.id] : null);
        const tipId = `buff-tip-${buff.kind}-${buff.id}`;

        return (
          <div
            key={`${buff.kind}:${buff.id}`}
            className={`buff-slot buff-${state}${isSynergy ? ' buff-synergy' : ''}`}
            style={isSynergy && buff.color ? {'--buff-accent': buff.color} : undefined}
            role="group"
            tabIndex={0}
            aria-label={statusText ? `${name}: ${statusText}` : name}
            aria-describedby={tipId}
          >
            {iconSrc
              ? <img className="buff-icon" src={iconSrc} alt="" aria-hidden="true" draggable="false"/>
              : <span className="buff-glyph" aria-hidden="true">{SYNERGY_GLYPHS[buff.icon] || '◆'}</span>}
            {deg > 0 && (
              <span
                className={`buff-sweep${isActive ? ' buff-sweep-active' : ''}`}
                style={{'--sweep': `${deg}deg`}}
                aria-hidden="true"
              />
            )}
            {timer && <span className={`buff-timer${isActive ? ' buff-timer-active' : ''}`} aria-hidden="true">{timer}</span>}
            {hasStacks && <span className="buff-badge" aria-hidden="true">{buff.stacks}</span>}
            <div id={tipId} className="buff-tooltip" role="tooltip">
              <div className="buff-tooltip-title">{name}</div>
              {statusText && <div className="buff-tooltip-status">{statusText}</div>}
              {desc && <div className="buff-tooltip-desc">{desc}</div>}
            </div>
          </div>
        );
      })}
    </div>
  );
}
