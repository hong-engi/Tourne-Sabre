import React, {useCallback, useEffect, useRef, useState} from 'react';
import {OwnedAugments} from './AugmentPicker';
import {SpellAutoToggle, TouchMoveSelector} from './SettingsMenu';
import {FEEDBACK_ENABLED} from './buildFlags';

// ESC pause screen with a playtest memo box. Memos can be typed or dictated
// with the browser's speech recognition (Chrome/Edge/Safari, Korean). They are
// saved to the run's play log and backend/logs/play/memos.jsonl.
const AUTO_VOICE_KEY = 'tourne-sabre.memoAutoVoice';
// T key (ㅅ on Korean layouts, matched by physical code): pause + dictate during
// play, save + resume on the pause screen unless the memo box has focus.
export const VOICE_MEMO_CODE = 'KeyT';
// T-opened memos save and resume on their own once speech has gone quiet.
export const AUTO_FINISH_MS = 1800;
const isEditable = el => !!(el && el.closest && el.closest('input, textarea, select, [contenteditable="true"]'));

export function speechRecognitionClass() {
  if (typeof window === 'undefined') return null;
  return window.SpeechRecognition || window.webkitSpeechRecognition || null;
}

function loadAutoVoice() {
  try { return window.localStorage.getItem(AUTO_VOICE_KEY) === '1'; } catch (err) { return false; }
}

const VOICE_ERRORS = {
  'not-allowed': '마이크 권한이 거부되었습니다. 주소창의 마이크 설정을 허용해 주세요.',
  'service-not-allowed': '이 브라우저에서는 음성 인식을 쓸 수 없습니다.',
  'audio-capture': '마이크를 찾을 수 없습니다.',
  network: '음성 인식 서버에 연결하지 못했습니다.',
};

// Production builds show a plain pause screen with no memo/feedback box.
export default function PauseMemo({feedback = FEEDBACK_ENABLED, ...props}) {
  return feedback ? <MemoPanel {...props}/> : <PausePanel {...props}/>;
}

// "게임 종료" with an inline confirm step, so a stray tap can't end the run.
export function QuitControl({onQuit, beforeQuit}) {
  const [confirm, setConfirm] = useState(false);
  if (!onQuit) return null;
  if (!confirm) return <button type="button" className="mode-switch-btn pause-quit" onClick={() => setConfirm(true)}>게임 종료</button>;
  return <span className="pause-quit-confirm" role="group" aria-label="게임 종료 확인">
    <span>이번 판을 끝낼까요?</span>
    <button type="button" className="mode-switch-btn pause-quit pause-quit-yes" autoFocus onClick={async () => { if (!beforeQuit || (await beforeQuit()) !== false) onQuit(); }}>종료</button>
    <button type="button" className="mode-switch-btn" onClick={() => setConfirm(false)}>취소</button>
  </span>;
}

function PausePanel({onResume, onQuit, paused = true, augments = [], augmentProgress, lostAugments, spellAuto, onSpellAutoChange, touchMode, touchMoveMode, onTouchMoveModeChange}) {
  const resumeRef = useRef(null);
  useEffect(() => {
    const onKey = e => {
      if (e.key !== 'Escape' && e.code !== 'Escape') return;
      e.preventDefault();
      if (!e.repeat) onResume();
    };
    window.addEventListener('keydown', onKey, true);
    if (resumeRef.current) resumeRef.current.focus();
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onResume]);
  return <div className="augment-overlay pause-memo-overlay" role="dialog" aria-modal="true" aria-label="일시정지">
    <div className="augment-panel pause-memo">
      <div className="augment-header" style={{display:'block'}}>
        <h2>{paused ? '일시정지' : '메뉴'}</h2>
        <p>{paused ? 'ESC를 누르면 다시 시작합니다.' : 'PvP에서는 게임이 멈추지 않습니다. ESC를 누르면 닫습니다.'}</p>
      </div>
      <SpellAutoToggle enabled={spellAuto} onChange={onSpellAutoChange}/>
      {touchMode && <TouchMoveSelector mode={touchMoveMode} onChange={onTouchMoveModeChange}/>}
      {augments.length > 0 && <div className="pause-memo-augments">
        <h3>내 증강</h3>
        <OwnedAugments owned={augments} augmentProgress={augmentProgress} lostAugments={lostAugments}/>
      </div>}
      <div className="pause-memo-actions">
        <QuitControl onQuit={onQuit}/>
        <button ref={resumeRef} type="button" className="mode-switch-btn pause-memo-resume" onClick={onResume}>{paused ? '계속하기' : '닫기'} (ESC)</button>
      </div>
    </div>
  </div>;
}

function MemoPanel({onSave, onResume, onQuit, listen = false, paused = true, context, augments = [], augmentProgress, lostAugments, spellAuto, onSpellAutoChange, touchMode, touchMoveMode, onTouchMoveModeChange}) {
  const [text, setText] = useState('');
  const [interim, setInterim] = useState('');
  const [listening, setListening] = useState(false);
  const [status, setStatus] = useState('');
  const [autoVoice, setAutoVoice] = useState(loadAutoVoice);
  const screenshot = context && context.screenshot;
  const [withShot, setWithShot] = useState(true);
  const recRef = useRef(null);
  const usedVoice = useRef(false);
  const textRef = useRef(null);
  const micRef = useRef(null);
  const finishTimer = useRef(null);
  const resumeRef = useRef(null);
  const latest = useRef({text: '', interim: ''});
  latest.current = {text, interim};
  const Recognition = speechRecognitionClass();

  const clearFinish = () => { clearTimeout(finishTimer.current); finishTimer.current = null; };

  const stopVoice = useCallback(() => {
    clearFinish();
    const rec = recRef.current;
    recRef.current = null;
    if (rec) { rec.onresult = rec.onend = rec.onerror = null; try { rec.stop(); } catch (err) {} }
    setListening(false);
  }, []);

  const startVoice = useCallback(() => {
    if (!Recognition || recRef.current) return;
    const rec = new Recognition();
    rec.lang = 'ko-KR';
    rec.continuous = true;
    rec.interimResults = true;
    rec.onresult = event => {
      let finalText = '', pending = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const r = event.results[i];
        if (r.isFinal) finalText += r[0].transcript; else pending += r[0].transcript;
      }
      if (finalText) {
        usedVoice.current = true;
        setText(prev => (prev && !/\s$/.test(prev) ? prev + ' ' : prev) + finalText.trim());
      }
      setInterim(pending);
      // Auto-finish (T flow only): every new result restarts the quiet timer.
      if (listen) {
        clearFinish();
        if (usedVoice.current || finalText) finishTimer.current = setTimeout(() => resumeRef.current && resumeRef.current(), AUTO_FINISH_MS);
      }
    };
    rec.onerror = event => {
      if (event.error === 'no-speech' || event.error === 'aborted') return;
      setStatus(VOICE_ERRORS[event.error] || `음성 인식 오류: ${event.error}`);
      // Permission/device errors would fail again on every restart.
      if (recRef.current === rec) { recRef.current = null; setListening(false); }
    };
    // Chrome ends a session after silence; keep listening until stopped.
    rec.onend = () => {
      if (recRef.current !== rec) return;
      try { rec.start(); } catch (err) { recRef.current = null; setListening(false); }
    };
    recRef.current = rec;
    try { rec.start(); setListening(true); setStatus(''); }
    catch (err) { recRef.current = null; setStatus('음성 인식을 시작하지 못했습니다.'); }
  }, [Recognition, listen]);

  const currentText = () => {
    const {text: t, interim: i} = latest.current;
    return [t.trim(), i.trim()].filter(Boolean).join(' ');
  };

  const save = useCallback(async () => {
    const body = currentText();
    if (!body) return false;
    const voice = usedVoice.current;
    setText(''); setInterim(''); usedVoice.current = false;
    const {screenshot: shot, ...extra} = context || {};
    try {
      const res = await onSave(body, {...extra, voice, ...(shot && withShot ? {screenshot: shot} : {})});
      setStatus(`저장됨${res && res.t != null ? ` · 전투 ${Math.round(res.t)}초` : ''}${res && res.screenshot ? ' · 스크린샷 포함' : ''}`);
      return true;
    } catch (err) {
      setText(body);
      setStatus(`저장 실패: ${(err && err.message) || err}`);
      return false;
    }
  }, [onSave, context, withShot]);

  // Saving before resuming must not lose the draft if the request fails.
  const resume = useCallback(async () => {
    stopVoice();
    if (currentText() && !(await save())) return;
    onResume();
  }, [onResume, save, stopVoice]);
  resumeRef.current = resume;
  // Quitting keeps the same rule: a draft that fails to save stops the quit.
  const beforeQuit = useCallback(async () => {
    stopVoice();
    return !(currentText() && !(await save()));
  }, [save, stopVoice]);

  // ESC anywhere on the pause screen saves the memo and resumes. Registered in
  // the capture phase so App's ESC toggle sees defaultPrevented and skips.
  useEffect(() => {
    const onKey = e => {
      const esc = e.key === 'Escape' || e.code === 'Escape';
      if (!esc && (e.code !== VOICE_MEMO_CODE || e.ctrlKey || e.metaKey || e.altKey || isEditable(e.target))) return;
      e.preventDefault();
      if (!e.repeat) resume();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [resume]);

  useEffect(() => {
    // Opened with T: keep focus off the memo box so T again saves and resumes.
    if (listen && micRef.current) micRef.current.focus();
    else if (textRef.current) textRef.current.focus();
    if (autoVoice || listen) startVoice();
    return stopVoice;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const toggleAutoVoice = e => {
    const on = e.target.checked;
    setAutoVoice(on);
    try { window.localStorage.setItem(AUTO_VOICE_KEY, on ? '1' : '0'); } catch (err) {}
  };

  return <div className="augment-overlay pause-memo-overlay" role="dialog" aria-modal="true" aria-label={paused ? '일시정지' : '플레이 메모'}>
    <div className="augment-panel pause-memo">
      <div className="augment-header" style={{display:'block'}}>
        <h2>{paused ? '일시정지' : '플레이테스트 메모'}</h2>
        <p>떠오른 피드백을 적거나 말하세요. ESC를 누르면 저장하고 {paused ? '다시 시작합니다' : '닫습니다'}.{context && context.screen === 'pvp' ? ' PvP에서는 게임이 멈추지 않습니다.' : ''}{Recognition ? ' 게임 중 어디서든 T 키를 누르면 바로 음성 메모를 시작하고, 말이 끝나면 저절로 저장하고 이어서 합니다. 다시 T를 누르면 바로 끝냅니다.' : ''}</p>
      </div>
      <SpellAutoToggle enabled={spellAuto} onChange={onSpellAutoChange}/>
      {touchMode && <TouchMoveSelector mode={touchMoveMode} onChange={onTouchMoveModeChange}/>}
      {paused && augments.length > 0 && <div className="pause-memo-augments">
        <h3>내 증강</h3>
        <OwnedAugments owned={augments} augmentProgress={augmentProgress} lostAugments={lostAugments}/>
      </div>}
      <textarea
        ref={textRef}
        className="pause-memo-text"
        aria-label="플레이테스트 메모"
        placeholder="예: 3분쯤 돌진병이 한꺼번에 몰려서 피할 틈이 없음"
        value={interim ? `${text}${text && !/\s$/.test(text) ? ' ' : ''}${interim}` : text}
        onChange={e => { clearFinish(); setInterim(''); setText(e.target.value); }}
        onKeyDown={e => {
          if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); save(); }
        }}
        rows={4}
      />
      <div className="pause-memo-actions">
        {Recognition ? (
          <button ref={micRef} type="button" className={`mode-switch-btn pause-memo-mic${listening ? ' listening' : ''}`} aria-pressed={listening} onClick={() => (listening ? stopVoice() : startVoice())}>
            {listening ? '● 듣는 중 · 끄기' : '🎤 말로 메모'}
          </button>
        ) : <span className="pause-memo-hint">이 브라우저는 음성 입력을 지원하지 않습니다 (Chrome 권장).</span>}
        <button type="button" className="mode-switch-btn" onClick={save}>저장 (⌘/Ctrl+Enter)</button>
        <QuitControl onQuit={onQuit} beforeQuit={beforeQuit}/>
        <button type="button" className="mode-switch-btn pause-memo-resume" onClick={resume}>계속하기 (ESC)</button>
      </div>
      {screenshot && <label className="pause-memo-shot">
        <input type="checkbox" checked={withShot} onChange={e => setWithShot(e.target.checked)}/>
        <img src={screenshot} alt="메모를 연 순간의 게임 화면"/> 스크린샷 첨부
      </label>}
      {Recognition && <label className="pause-memo-auto">
        <input type="checkbox" checked={autoVoice} onChange={toggleAutoVoice}/> 일시정지하면 바로 듣기
      </label>}
      {status && <p className="pause-memo-status" role="status">{status}</p>}
    </div>
  </div>;
}
