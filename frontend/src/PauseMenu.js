import React, {useEffect, useRef, useState} from 'react';
import {OwnedAugments} from './AugmentPicker';
import {AugmentIcon} from './augmentIcon';
import {LowSpecToggle, SpellAutoToggle, TouchMoveSelector} from './SettingsMenu';
import {isMemoShortcut} from './PauseMemo';
const rules = require('./gameRules');

function QuitControl({onQuit}) {
  const [confirm, setConfirm] = useState(false);
  if (!onQuit) return null;
  if (!confirm) return <button type="button" className="mode-switch-btn pause-quit" onClick={() => setConfirm(true)}>게임 종료</button>;
  return <span className="pause-quit-confirm" role="group" aria-label="게임 종료 확인">
    <span>이번 판을 끝낼까요?</span>
    <button type="button" className="mode-switch-btn pause-quit pause-quit-yes" autoFocus onClick={onQuit}>종료</button>
    <button type="button" className="mode-switch-btn" onClick={() => setConfirm(false)}>취소</button>
  </span>;
}

export default function PauseMenu({onResume, onQuit, onOpenMemo, memoOpen, modeBadge, augments = [], originBlessings = [], augmentProgress, lostAugments, pendingAugments, onChooseAugment, lowSpec, onLowSpecChange, lowSpecRecommended, onDismissLowSpecRecommendation, spellAuto, onSpellAutoChange, touchMode, touchMoveMode, onTouchMoveModeChange, children}) {
  const resumeRef = useRef(null);
  const openMemoRef = useRef(onOpenMemo);
  openMemoRef.current = onOpenMemo;
  useEffect(() => {
    const onKey = e => {
      if (!memoOpen && !e.repeat && openMemoRef.current && isMemoShortcut(e)) {
        e.preventDefault();
        openMemoRef.current();
        return;
      }
      if (memoOpen) return;
      if (e.key !== 'Escape' && e.code !== 'Escape') return;
      e.preventDefault();
      if (!e.repeat) onResume();
    };
    window.addEventListener('keydown', onKey, true);
    if (!memoOpen) resumeRef.current.focus({preventScroll: touchMode});
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onResume, memoOpen, touchMode]);

  const canChoose = pendingAugments > 0 && onChooseAugment;
  return <div className="augment-overlay pause-memo-overlay pause-menu-overlay" role="dialog" aria-modal="true" aria-label="일시정지">
    <div className="augment-panel pause-memo pause-menu">
      <div className="augment-header">
        <h2>일시정지</h2>
        {modeBadge}
      </div>
      <LowSpecToggle enabled={lowSpec} onChange={onLowSpecChange} recommended={lowSpecRecommended} onDismissRecommendation={onDismissLowSpecRecommendation}/>
      <SpellAutoToggle enabled={spellAuto} onChange={onSpellAutoChange}/>
      {touchMode && <TouchMoveSelector mode={touchMoveMode} onChange={onTouchMoveModeChange}/>}
      {children}
      {originBlessings.length > 0 && <div className="pause-memo-augments pause-origin-blessings">
        <h3>기원의 별</h3>
        <ul>{originBlessings.map(id => {
          const b = rules.ORIGIN_BLESSINGS[id];
          return b && <li key={id}><AugmentIcon id={id} name={b.name} tier={b.tier}/><strong>{b.name}</strong> {b.description}</li>;
        })}</ul>
      </div>}
      {(augments.length > 0 || canChoose) && <div className="pause-memo-augments">
        <h3>내 증강</h3>
        <OwnedAugments owned={augments} augmentProgress={augmentProgress} lostAugments={lostAugments}/>
        {canChoose && <button type="button" className="mode-switch-btn" onClick={onChooseAugment}>증강 선택 ({pendingAugments}회)</button>}
      </div>}
      <div className="pause-memo-actions">
        <QuitControl onQuit={onQuit}/>
        <button ref={resumeRef} type="button" className="mode-switch-btn pause-memo-resume" onClick={onResume}>계속하기 (Esc)</button>
      </div>
    </div>
  </div>;
}
