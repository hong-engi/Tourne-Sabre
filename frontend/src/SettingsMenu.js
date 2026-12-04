import React, {useEffect, useRef, useState} from 'react';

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

export function SpellAutoToggle({enabled, onChange}) {
  if (!onChange) return null;
  return <button type="button" className={`easy-toggle${enabled ? ' easy-on' : ''}`}
    role="switch" aria-checked={enabled} onClick={() => onChange(!enabled)}>
    <span className="easy-switch" aria-hidden="true"><span/></span>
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

export default function SettingsMenu({easy, onEasyChange, lowSpec = false, onLowSpecChange, controlMode, onControlModeChange, touchMoveMode = 'joystick', onTouchMoveModeChange, spellAuto, onSpellAutoChange}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onDown = e => { if (rootRef.current && !rootRef.current.contains(e.target)) setOpen(false); };
    const onKey = e => { if (e.key === 'Escape') setOpen(false); };
    window.addEventListener('pointerdown', onDown);
    window.addEventListener('keydown', onKey);
    return () => { window.removeEventListener('pointerdown', onDown); window.removeEventListener('keydown', onKey); };
  }, [open]);

  return <div className="settings-menu" ref={rootRef}>
    <button type="button" className={`settings-button${open ? ' settings-open' : ''}`} aria-expanded={open} aria-haspopup="dialog" onClick={() => setOpen(!open)}>
      <PixelGear/><span>설정</span>
    </button>
    {open && <div className="settings-panel" role="dialog" aria-label="설정">
      <div className="settings-title">설정</div>
      <button type="button" className={`easy-toggle${easy ? ' easy-on' : ''}`} role="switch" aria-checked={easy} onClick={() => onEasyChange(!easy)}>
        <span className="easy-switch" aria-hidden="true"><span/></span>
        <strong>쫄보 모드</strong>
        <span className="easy-desc">체력 1.5배 · 적 체력 절반 · 경험치 1.3배 (PvE)</span>
      </button>
      {onLowSpecChange && <button type="button" className={`easy-toggle${lowSpec ? ' easy-on' : ''}`} role="switch" aria-checked={lowSpec} onClick={() => onLowSpecChange(!lowSpec)}>
        <span className="easy-switch" aria-hidden="true"><span/></span>
        <strong>저사양 모드</strong>
      </button>}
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
    </div>}
  </div>;
}
