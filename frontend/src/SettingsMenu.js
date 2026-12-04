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

const MODE_RECOMMENDATIONS = {
  lowSpec: {
    title: '저사양 모드 추천',
    message: '플레이 중 화면이 자주 끊겼어요. 저사양 모드로 화면을 그리는 부담을 줄일까요?',
  },
  easy: {
    title: '쫄보 모드 추천',
    message: '다음 판은 쫄보 모드로 시작할까요? 내 체력이 1.5배가 되고 적의 체력은 절반으로 줄어요.',
  },
};

export function ModeRecommendation({kind, onEnable, onSkip}) {
  const recommendation = MODE_RECOMMENDATIONS[kind];
  if (!recommendation) return null;
  return <section id={`mode-recommendation-${kind}`} className={`mode-recommendation mode-recommendation-${kind}`} aria-label={recommendation.title}>
    <p>{recommendation.message}</p>
    <div className="mode-recommendation-actions">
      <button type="button" onClick={onEnable}>{kind === 'easy' ? '쫄보 모드 켜기' : '저사양 모드 켜기'}</button>
      <button type="button" className="mode-recommendation-skip" onClick={onSkip}>건너뛰기</button>
    </div>
  </section>;
}

export default function SettingsMenu({easy, onEasyChange, lowSpec = false, onLowSpecChange, controlMode, onControlModeChange, touchMoveMode = 'joystick', onTouchMoveModeChange, spellAuto, onSpellAutoChange, recommendations = [], onDismissRecommendation, tutorialAction}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);
  const recommended = new Set(recommendations);
  const recommendationKey = ['lowSpec', 'easy'].filter(kind => recommended.has(kind)).join('|');

  useEffect(() => {
    if (recommendationKey) setOpen(true);
  }, [recommendationKey]);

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
      {recommendations.map(kind => <ModeRecommendation key={kind} kind={kind}
        onEnable={() => {
          if (kind === 'easy') onEasyChange(true);
          if (kind === 'lowSpec') onLowSpecChange?.(true);
          onDismissRecommendation?.(kind);
        }}
        onSkip={() => onDismissRecommendation?.(kind)}/>) }
      <button type="button" className={`easy-toggle${easy ? ' easy-on' : ''}${recommended.has('easy') ? ' settings-recommended' : ''}`}
        role="switch" aria-checked={easy} aria-describedby={recommended.has('easy') ? 'mode-recommendation-easy' : undefined}
        onClick={() => {
          onEasyChange(recommended.has('easy') ? true : !easy);
          if (recommended.has('easy')) onDismissRecommendation?.('easy');
        }}>
        <span className="easy-switch" aria-hidden="true"><span/></span>
        <strong>쫄보 모드{recommended.has('easy') && <span className="settings-recommendation-tag">추천</span>}</strong>
        <span className="easy-desc">체력 1.5배 · 적 체력 절반 · 경험치 1.3배 (PvE)</span>
      </button>
      {onLowSpecChange && <button type="button" className={`easy-toggle${lowSpec ? ' easy-on' : ''}${recommended.has('lowSpec') ? ' settings-recommended' : ''}`}
        role="switch" aria-checked={lowSpec} aria-describedby={recommended.has('lowSpec') ? 'mode-recommendation-lowSpec' : undefined}
        onClick={() => {
          onLowSpecChange(recommended.has('lowSpec') ? true : !lowSpec);
          if (recommended.has('lowSpec')) onDismissRecommendation?.('lowSpec');
        }}>
        <span className="easy-switch" aria-hidden="true"><span/></span>
        <strong>저사양 모드{recommended.has('lowSpec') && <span className="settings-recommendation-tag">추천</span>}</strong>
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
      {tutorialAction?.(() => setOpen(false))}
    </div>}
  </div>;
}
