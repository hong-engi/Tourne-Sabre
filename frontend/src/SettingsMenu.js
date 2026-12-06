import React, {useEffect, useRef, useState} from 'react';
import {playCoinShower} from './CoinShower';
import {createSecretTracker, SECRET_COINS} from './secretCode';

export const DIFFICULTY_LABELS = {normal: '일반', hard: '하드', 'super-hard': '슈퍼하드'};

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

export default function SettingsMenu({onBack, nickname, onNicknameChange, difficulty, onDifficultyChange, lowSpec = false, onLowSpecChange, controlMode, onControlModeChange, touchMoveMode = 'joystick', onTouchMoveModeChange, spellAuto, onSpellAutoChange, recommendations = [], onDismissRecommendation, tutorialAction}) {
  const [nicknameDraft, setNicknameDraft] = useState(nickname);
  const trimmedNickname = nicknameDraft?.trim();
  const recommended = new Set(recommendations);
  const tracker = useRef(null);
  const [secretNote, setSecretNote] = useState('');
  if (!tracker.current) tracker.current = createSecretTracker();
  useEffect(() => {
    if (!secretNote) return undefined;
    const timer = setTimeout(() => setSecretNote(''), 2500);
    return () => clearTimeout(timer);
  }, [secretNote]);
  const watchSecret = e => {
    const button = e.target.closest && e.target.closest('button');
    if (!button) return;
    if (tracker.current(button.dataset.secret || '')) {
      playCoinShower(SECRET_COINS);
      setSecretNote(`비밀 코드! 코인 ${SECRET_COINS}개`);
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
    <div className="settings-row">
      <span className="settings-label" id="settings-difficulty-label">난이도</span>
      <div className="settings-segment" role="radiogroup" aria-labelledby="settings-difficulty-label">
        {Object.entries(DIFFICULTY_LABELS).map(([value, label]) =>
          <button key={value} type="button" role="radio" aria-checked={difficulty === value}
            data-difficulty={value}
            className={`settings-option${difficulty === value ? ' settings-option-on' : ''}`}
            onClick={() => onDifficultyChange(value)}>{label}</button>)}
      </div>
    </div>
    {difficulty === 'hard' && <span className="settings-label">일반보다 내 체력이 줄고 적의 체력이 늘어요.</span>}
    {difficulty === 'super-hard' && <span className="settings-label">변칙 개체가 더 많이 등장하고, 적이 주는 피해가 늘어나며, 내 공격력이 더 감소합니다.</span>}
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
    {secretNote && <p className="settings-label" role="status">{secretNote}</p>}
  </div>;
}
