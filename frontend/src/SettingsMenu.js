import React, {useEffect, useRef, useState} from 'react';
import {playCoinShower} from './CoinShower';
import {createSecretTracker, SECRET_COINS} from './secretCode';

export const DIFFICULTY_LABELS = {easy: '쉬움', normal: '일반', hard: '하드', 'super-hard': '슈퍼하드', hell: '지옥'};

const DIFFICULTY_NOTES = {
  easy: '최대 체력이 늘어나며, 증강 두 개를 받고 시작합니다!',
  hard: '내 체력이 줄어들고, 적의 체력이 늘어납니다.',
  'super-hard': '변칙 개체가 더 많이 등장하고, 적이 주는 피해가 늘어나며, 내 공격력이 더 감소합니다.',
  hell: '모든 일반 적이 변칙 개체로 나오고, 적이 주는 피해가 크게 늘며, 내 공격력이 더욱 감소합니다.',
};

// '일반' 설명은 기본 문구 뒤에 농담 한 줄을 붙이고, 말풍선을 새로 띄울 때마다 다른 줄로 바꾼다.
const NORMAL_QUIPS = [
  '칼은 원래 이 정도로 돕니다.',
  '적들도 오늘은 평범하게 출근했습니다.',
  '표준 규격 칼날, 표준 규격 위기.',
  '오늘의 운세: 무난함.',
  '무난하다는 말에 속으면 안 됩니다.',
  '개발자가 가장 많이 쓰러져 본 난이도입니다.',
  '칼날도 돌고, 인생도 돕니다.',
  '쉬움을 누르지 않은 당신, 멋집니다.',
  '간도 딱 이 정도가 맛있습니다.',
  '적의 기분: 보통.',
];
function pickNormalQuip(previous) {
  const pool = NORMAL_QUIPS.filter(quip => quip !== previous);
  return pool[Math.floor(Math.random() * pool.length)];
}

// 난이도 설명은 마우스를 올리면 말풍선으로 뜨고, 터치에서는 누를 때 고르면서 띄운 뒤 바깥을 누르면 닫는다.
export function DifficultySelector({difficulty, onChange, disabled = false}) {
  const root = useRef(null);
  const pointerType = useRef('mouse');
  const [hovered, setHovered] = useState(null);
  const [tapped, setTapped] = useState(null);
  useEffect(() => {
    if (!tapped) return undefined;
    const close = event => { if (!root.current || !root.current.contains(event.target)) setTapped(null); };
    document.addEventListener('pointerdown', close);
    return () => document.removeEventListener('pointerdown', close);
  }, [tapped]);
  const shown = hovered || tapped;
  const quip = useRef(null);
  const quipFor = useRef(null);
  if (shown !== quipFor.current) {
    quipFor.current = shown;
    if (shown === 'normal') quip.current = pickNormalQuip(quip.current);
  }
  return <div ref={root} className="lobby-difficulty">
    <div className="settings-segment" role="radiogroup" aria-label="난이도">
      {Object.entries(DIFFICULTY_LABELS).map(([value, label]) => {
        const note = value === 'normal' ? `기본 난이도입니다. ${quip.current || NORMAL_QUIPS[0]}` : DIFFICULTY_NOTES[value];
        return <span key={value} className="lobby-difficulty-item">
          <button type="button" role="radio" aria-checked={difficulty === value} disabled={disabled}
            data-difficulty={value}
            aria-describedby={note && shown === value ? `difficulty-note-${value}` : undefined}
            className={`settings-option${difficulty === value ? ' settings-option-on' : ''}`}
            onPointerDown={event => { pointerType.current = event.pointerType; }}
            onPointerEnter={event => { if (event.pointerType === 'mouse') setHovered(value); }}
            onPointerLeave={event => { if (event.pointerType === 'mouse') setHovered(current => current === value ? null : current); }}
            onClick={() => {
              onChange(value);
              setTapped(pointerType.current === 'mouse' ? null : value);
              pointerType.current = 'mouse';
            }}>{label}</button>
          {note && shown === value &&
            <span id={`difficulty-note-${value}`} role="tooltip" className="lobby-difficulty-note" data-difficulty={value}>{note}</span>}
        </span>;
      })}
    </div>
  </div>;
}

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

export function SettingsButton({onClick, expanded}) {
  return <button type="button" className="settings-button lobby-dock-button" aria-expanded={expanded} onClick={onClick}>
    <PixelGear/><span>설정</span>
  </button>;
}

export function SpellAutoToggle({enabled, onChange}) {
  if (!onChange) return null;
  return <button type="button" className={`setting-toggle${enabled ? ' setting-on' : ''}`}
    data-secret="spell" role="switch" aria-checked={enabled} onClick={() => onChange(!enabled)}>
    <span className="setting-switch" aria-hidden="true"><span/></span>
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
};

export function ModeRecommendation({kind, onEnable, onSkip}) {
  const recommendation = MODE_RECOMMENDATIONS[kind];
  if (!recommendation) return null;
  return <section id={`mode-recommendation-${kind}`} className={`mode-recommendation mode-recommendation-${kind}`} aria-label={recommendation.title}>
    <p>{recommendation.message}</p>
    <div className="mode-recommendation-actions">
      <button type="button" onClick={onEnable}>저사양 모드 켜기</button>
      <button type="button" className="mode-recommendation-skip" onClick={onSkip}>건너뛰기</button>
    </div>
  </section>;
}

export default function SettingsMenu({onBack, nickname, onNicknameChange, lowSpec = false, onLowSpecChange, controlMode, onControlModeChange, touchMoveMode = 'joystick', onTouchMoveModeChange, spellAuto, onSpellAutoChange, recommendations = [], onDismissRecommendation, tutorialAction}) {
  const [nicknameDraft, setNicknameDraft] = useState(nickname);
  const trimmedNickname = nicknameDraft?.trim();
  const recommended = new Set(recommendations);
  const tracker = useRef(null);
  if (!tracker.current) tracker.current = createSecretTracker();
  const watchSecret = e => {
    const button = e.target.closest && e.target.closest('button');
    if (!button) return;
    if (tracker.current(button.dataset.secret || '')) {
      playCoinShower(SECRET_COINS);
    }
  };

  return <div className="lobby-settings" onClickCapture={watchSecret}>
    <header className="lobby-settings-header">
      <h1 className="settings-title">설정</h1>
      <button type="button" className="settings-button lobby-settings-back"
        aria-label="뒤로가기" onClick={onBack}>
        <svg viewBox="0 0 8 8" width="24" height="24" shapeRendering="crispEdges" aria-hidden="true" focusable="false">
          <path fill="currentColor" d="M3 1h1v2h4v2H4v2H3V6H2V5H1V3h1V2h1z"/>
        </svg>
      </button>
    </header>
    {recommendations.map(kind => <ModeRecommendation key={kind} kind={kind}
      onEnable={() => {
        if (kind === 'lowSpec') onLowSpecChange?.(true);
        onDismissRecommendation?.(kind);
      }}
      onSkip={() => onDismissRecommendation?.(kind)}/>) }
    {onNicknameChange && <form className="settings-nickname" onSubmit={event => {
      event.preventDefault();
      if (!trimmedNickname || trimmedNickname === nickname) return;
      onNicknameChange(trimmedNickname);
      setNicknameDraft(trimmedNickname);
    }}>
      <label className="settings-label" htmlFor="player-name">닉네임</label>
      <div className="settings-nickname-controls">
        <input id="player-name" maxLength={18} value={nicknameDraft} onChange={event => setNicknameDraft(event.target.value)} autoComplete="off"/>
        <button type="submit" className="settings-option" disabled={!trimmedNickname || trimmedNickname === nickname}>저장</button>
      </div>
    </form>}
    {onLowSpecChange && <button type="button" className={`setting-toggle${lowSpec ? ' setting-on' : ''}${recommended.has('lowSpec') ? ' settings-recommended' : ''}`}
      data-secret="low" role="switch" aria-checked={lowSpec} aria-describedby={recommended.has('lowSpec') ? 'mode-recommendation-lowSpec' : undefined}
      onClick={() => {
        onLowSpecChange(recommended.has('lowSpec') ? true : !lowSpec);
        if (recommended.has('lowSpec')) onDismissRecommendation?.('lowSpec');
      }}>
      <span className="setting-switch" aria-hidden="true"><span/></span>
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
    {tutorialAction}
  </div>;
}
