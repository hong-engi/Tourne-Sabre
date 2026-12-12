import React, {useEffect, useRef, useState} from 'react';
import SkillIcon from './SkillIcon';
import SkillTooltip from './SkillTooltip';
import ChargePips from './ChargePips';
import {skillMastered} from './SkillStars';
import {SkillLockBadge} from './SkillBar';
const rules=require('./gameRules');
const abilityDescription=id=>{
  const spec=[...rules.SKILLS,...rules.SPELLS].find(item=>item.id===id)||rules.specFor(id,[]);
  return (spec&&spec.description)||'';
};

const MAX_RADIUS = 44;
const DEADZONE = 0.14;
const FULL_AT = 0.85;
const FOLLOW_MAX_RADIUS = 48;
const FOLLOW_DEADZONE = 0.25;

export const TOUCH_MOVE_KEY = 'arcblade-touch-move-mode';

export function loadTouchMoveMode() {
  try { return window.localStorage.getItem(TOUCH_MOVE_KEY) === 'follow' ? 'follow' : 'joystick'; } catch (e) { return 'joystick'; }
}

function initialTouchMode() {
  if (typeof window === 'undefined') return false;
  if (new URLSearchParams(window.location.search).has('touch')) return true;
  const mq = q => typeof window.matchMedia === 'function' && window.matchMedia(q).matches;
  if (mq('(pointer: coarse)')) return true;
  const nav = window.navigator || {};
  const touchPoints = nav.maxTouchPoints || 0;
  // A keyboard case can give iPadOS a fine pointer and a Mac user agent.
  if (touchPoints > 1 && /Macintosh/.test(nav.userAgent || '')) return true;
  if (touchPoints > 0 && mq('(any-pointer: coarse)') && !mq('(any-hover: hover)')) return true;
  return /Android|iPhone|iPad|iPod|Mobile/i.test(nav.userAgent || '');
}

export function useDetectedTouch() {
  const [detectedTouch, setDetectedTouch] = useState(initialTouchMode);
  useEffect(() => {
    const onPointerDown = event => {
      if (event.pointerType === 'touch') setDetectedTouch(true);
    };
    const onMedia = event => {
      if (event.matches) setDetectedTouch(true);
    };
    const media = window.matchMedia?.('(pointer: coarse)');
    window.addEventListener('pointerdown', onPointerDown, {passive: true});
    media?.addEventListener?.('change', onMedia);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      media?.removeEventListener?.('change', onMedia);
    };
  }, []);
  return detectedTouch;
}

export function computeJoystickVector(dx, dy, maxRadius = MAX_RADIUS, deadzone = DEADZONE) {
  const dist = Math.hypot(dx, dy);
  if (!dist || !maxRadius) return {x: 0, y: 0, knobX: 0, knobY: 0};
  const scale = dist > maxRadius ? maxRadius / dist : 1;
  const knobX = dx * scale;
  const knobY = dy * scale;
  const norm = Math.min(1, dist / maxRadius);
  if (norm <= deadzone) return {x: 0, y: 0, knobX, knobY};
  const power = Math.min(1, (norm - deadzone) / (FULL_AT - deadzone));
  return {
    x: (dx / dist) * power,
    y: (dy / dist) * power,
    knobX,
    knobY,
  };
}

export function TouchJoystick({disabled, onMove}) {
  const zoneRef = useRef(null);
  const baseRef = useRef(null);
  const knobRef = useRef(null);
  const pointerIdRef = useRef(null);
  const originRef = useRef({x: 0, y: 0});
  const onMoveRef = useRef(onMove);
  onMoveRef.current = onMove;
  const [active, setActive] = useState(false);

  const reset = () => {
    pointerIdRef.current = null;
    setActive(false);
    if (baseRef.current) {
      baseRef.current.style.left = '';
      baseRef.current.style.top = '';
      baseRef.current.style.bottom = '';
    }
    if (knobRef.current) {
      knobRef.current.style.transform = 'translate3d(0px, 0px, 0)';
    }
    onMoveRef.current(0, 0);
  };

  useEffect(() => {
    if (disabled) reset();
  }, [disabled]);

  useEffect(() => {
    const move = event => {
      if (pointerIdRef.current === null || event.pointerId !== pointerIdRef.current) return;
      if (event.cancelable) event.preventDefault();
      const dx = event.clientX - originRef.current.x;
      const dy = event.clientY - originRef.current.y;
      const vec = computeJoystickVector(dx, dy);
      if (knobRef.current) {
        knobRef.current.style.transform = `translate3d(${vec.knobX.toFixed(1)}px, ${vec.knobY.toFixed(1)}px, 0)`;
      }
      onMoveRef.current(vec.x, vec.y);
    };
    const end = event => {
      if (pointerIdRef.current === null || event.pointerId !== pointerIdRef.current) return;
      reset();
    };
    const blur = () => {
      if (pointerIdRef.current !== null) reset();
    };
    window.addEventListener('pointermove', move, {passive: false});
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
    window.addEventListener('blur', blur);
    return () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', end);
      window.removeEventListener('pointercancel', end);
      window.removeEventListener('blur', blur);
      onMoveRef.current(0, 0);
    };
  }, []);

  const handlePointerDown = event => {
    if (disabled) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    if (pointerIdRef.current !== null) return;
    if (event.cancelable) event.preventDefault();
    pointerIdRef.current = event.pointerId;
    originRef.current = {x: event.clientX, y: event.clientY};
    setActive(true);
    try {
      zoneRef.current?.setPointerCapture?.(event.pointerId);
    } catch (_) {
      // Ignore if pointer capture is unavailable (e.g. synthetic test events).
    }
    const zone = zoneRef.current;
    const base = baseRef.current;
    if (zone && base) {
      const rect = zone.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        const pad = 58;
        const bx = Math.max(pad, Math.min(rect.width - pad, event.clientX - rect.left));
        const by = Math.max(pad, Math.min(rect.height - pad, event.clientY - rect.top));
        base.style.left = `${bx - 58}px`;
        base.style.top = `${by - 58}px`;
        base.style.bottom = 'auto';
        originRef.current = {x: rect.left + bx, y: rect.top + by};
      }
    }
    if (knobRef.current) {
      knobRef.current.style.transform = 'translate3d(0px, 0px, 0)';
    }
    onMoveRef.current(0, 0);
  };

  return (
    <div
      ref={zoneRef}
      className={`touch-joystick-zone${active ? ' touch-joystick-active' : ''}${disabled ? ' touch-joystick-disabled' : ''}`}
      role="application"
      aria-label="이동 조이스틱"
      onPointerDown={handlePointerDown}
    >
      <div ref={baseRef} className="touch-joystick-base" aria-hidden="true">
        <span className="touch-joystick-cross" />
        <div ref={knobRef} className="touch-joystick-knob" />
      </div>
    </div>
  );
}

export function TouchFollow({disabled, onMove}) {
  const zoneRef = useRef(null);
  const pointerIdRef = useRef(null);
  const onMoveRef = useRef(onMove);
  onMoveRef.current = onMove;
  const [active, setActive] = useState(false);

  const reset = () => {
    pointerIdRef.current = null;
    setActive(false);
    onMoveRef.current(0, 0);
  };

  const steer = (clientX, clientY) => {
    const zone = zoneRef.current;
    const rect = zone && zone.getBoundingClientRect();
    const cx = rect && rect.width > 0 ? rect.left + rect.width / 2 : window.innerWidth / 2;
    const cy = rect && rect.height > 0 ? rect.top + rect.height / 2 : window.innerHeight / 2;
    const vec = computeJoystickVector(clientX - cx, clientY - cy, FOLLOW_MAX_RADIUS, FOLLOW_DEADZONE);
    onMoveRef.current(vec.x, vec.y);
  };

  useEffect(() => {
    if (disabled) reset();
  }, [disabled]);

  useEffect(() => {
    const move = event => {
      if (pointerIdRef.current === null || event.pointerId !== pointerIdRef.current) return;
      if (event.cancelable) event.preventDefault();
      steer(event.clientX, event.clientY);
    };
    const end = event => {
      if (pointerIdRef.current === null || event.pointerId !== pointerIdRef.current) return;
      reset();
    };
    const blur = () => {
      if (pointerIdRef.current !== null) reset();
    };
    window.addEventListener('pointermove', move, {passive: false});
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
    window.addEventListener('blur', blur);
    return () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', end);
      window.removeEventListener('pointercancel', end);
      window.removeEventListener('blur', blur);
      onMoveRef.current(0, 0);
    };
  }, []);

  const handlePointerDown = event => {
    if (disabled) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    if (pointerIdRef.current !== null) return;
    if (event.cancelable) event.preventDefault();
    pointerIdRef.current = event.pointerId;
    setActive(true);
    try {
      zoneRef.current?.setPointerCapture?.(event.pointerId);
    } catch (_) {
      // Ignore if pointer capture is unavailable (e.g. synthetic test events).
    }
    steer(event.clientX, event.clientY);
  };

  return (
    <div
      ref={zoneRef}
      className={`touch-joystick-zone touch-follow-zone${active ? ' touch-follow-active' : ''}${disabled ? ' touch-joystick-disabled' : ''}`}
      role="application"
      aria-label="터치 위치 이동"
      onPointerDown={handlePointerDown}
    />
  );
}

export function sortByAutoCast(items, autoCast) {
  if (!autoCast) return items;
  return items
    .map((item, idx) => ({item, idx, auto: !!autoCast[item.code]}))
    .sort((a, b) => (a.auto === b.auto ? a.idx - b.idx : a.auto ? -1 : 1))
    .map(entry => entry.item);
}

export default function TouchControls({skills, augments, autoCast, onActivate, onMove, paused, movePaused, moveMode = 'joystick', manualSkills = false, highlightCooldown}) {
  const list = skills || [];
  const lastCastRef = useRef({});

  const castByPointer = (event, code, blocked) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    if (event.cancelable) event.preventDefault();
    event.stopPropagation();
    if (blocked) return;
    lastCastRef.current[code] = performance.now();
    onActivate(code);
  };

  const castByClick = (code, blocked) => {
    if (blocked) return;
    const lastCast = lastCastRef.current[code];
    if (lastCast !== undefined && performance.now() - lastCast < 400) return;
    onActivate(code);
  };

  const spells = sortByAutoCast(list.filter(spec => spec.spell), autoCast);
  const mainSkills = list.filter(spec => !spec.spell);

  // Skills auto-cast: a small tile with the cooldown, nothing to press.
  const renderSkill = spec => {
    const remaining = spec.remaining || 0;
    const state = paused ? 'paused' : spec.active ? 'active' : remaining > 0 ? 'cooldown' : 'ready';
    return (
      <span key={spec.code} className={`touch-skill-tile skill-${state}${skillMastered(rules.skillUpgrades(augments, spec.id)) ? ' skill-mastered' : ''}`} data-state={state} title={`${spec.name} (자동 시전)`} aria-label={`${spec.name} (자동 시전)`} role="img">
        {highlightCooldown === spec.id && <span className="tutorial-cooldown-highlight" aria-hidden="true"/>}
        <SkillIcon id={spec.icon || spec.id} code={spec.code} />
        {state === 'cooldown' && <span className="touch-skill-count">{Math.ceil(remaining / 1000)}</span>}
      </span>
    );
  };

  const renderButton = spec => {
    const skill = skills && skills.find(s => s.code === spec.code);
    const remaining = skill ? skill.remaining : 0;
    const active = skill && skill.active;
    const charged = Boolean(skill && skill.charges !== undefined);
    const locked = Boolean(skill && skill.locked);
    const disarmed = Boolean(skill && skill.disarmed);
    const state = paused || locked ? 'paused' : active ? 'active' : remaining > 0 ? 'cooldown' : 'ready';
    const cooldown = skill ? skill.cooldown : spec.cooldown;
    const activeRemaining = skill ? skill.activeRemaining : 0;
    const recharge = skill ? skill.rechargeRemaining : 0;
    const charging = charged && skill.charges < (skill.maxCharges || 2) && recharge > 0;
    // Lab casts use the same checks as its keyboard input, including recasts during cooldown.
    const blocked = paused || (!manualSkills && (locked || remaining > 0 || ((spec.id || spec.icon) === 'thrust' && active)));
    const timer = state === 'active'
      ? `${(activeRemaining / 1000).toFixed(1)}s`
      : state === 'cooldown'
        ? `${(remaining / 1000).toFixed(1)}`
        : null;
    const isAuto = Boolean(autoCast && autoCast[spec.code]);
    const description = (skill && skill.description) || spec.description || abilityDescription(spec.id);
    const tooltipId = `touch-skill-tooltip-${spec.code}`;
    return (
      <button
        key={spec.code}
        type="button"
        className={`touch-skill-btn skill-${state}${disarmed ? ' skill-disarmed' : ''}${charging ? ' skill-charging' : ''}${spec.spell ? ' skill-spell' : ' skill-main'}${isAuto ? ' touch-skill-autocast' : ''}${skillMastered(rules.skillUpgrades(augments, spec.id)) ? ' skill-mastered' : ''}`}
        data-state={disarmed ? 'locked' : state}
        data-charging={charging ? 'true' : 'false'}
        data-autocast={isAuto ? 'true' : 'false'}
        disabled={blocked}
        aria-label={disarmed ? `${spec.name} (무장 해제 잠김)` : isAuto ? `${spec.name} (자동 시전)` : `${spec.key || ''} ${spec.name}`.trim()}
        aria-describedby={tooltipId}
        onPointerDown={event => castByPointer(event, spec.code, blocked)}
        onClick={() => castByClick(spec.code, blocked)}
      >
        {isAuto && <span className="spell-auto-label" aria-hidden="true">AUTO</span>}
        {charged && (
          <ChargePips
            className="touch-charge-pips"
            charges={skill.charges}
            maxCharges={skill.maxCharges}
            rechargeRemaining={recharge}
            cooldown={cooldown}
          />
        )}
        <span className="touch-skill-visual" aria-hidden="true">
          <SkillIcon id={spec.icon || spec.id} code={spec.code} />
          {disarmed && <SkillLockBadge />}
          {!disarmed && state === 'cooldown' && <span className="touch-skill-count">{timer}</span>}
          {!disarmed && state === 'active' && <span className="touch-skill-active-time">{timer}</span>}
        </span>
        <span className="touch-skill-name">{spec.name}</span>
        <SkillTooltip id={tooltipId} className="touch-skill-tooltip" description={description} cooldown={cooldown} />
        {charging && (
          <span className="skill-timer-track" aria-hidden="true">
            <span style={{ width: `${Math.max(0, Math.min(1, 1 - recharge / (cooldown || 1))) * 100}%` }} />
          </span>
        )}
      </button>
    );
  };

  return (
    <div className="touch-controls">
      {moveMode === 'follow'
        ? <TouchFollow disabled={!!movePaused} onMove={onMove} />
        : <TouchJoystick disabled={!!movePaused} onMove={onMove} />}
      <section className="touch-skill-pad" aria-label="전투 스킬">
        <div className="touch-skill-row touch-spell-row" aria-label="주문">{spells.map(spec => (
          <span key={spec.code} className="touch-spell-wrap">
            {renderButton(spec)}
          </span>
        ))}</div>
        {mainSkills.length > 0 && <div className={`touch-skill-row touch-main-row${manualSkills ? '' : ' touch-auto-row'}`} aria-label={manualSkills ? '스킬' : '자동 스킬'}>
          {mainSkills.map(manualSkills ? renderButton : renderSkill)}
        </div>}
      </section>
    </div>
  );
}
