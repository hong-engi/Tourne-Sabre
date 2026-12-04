import React, {useCallback, useEffect, useRef, useState} from 'react';

export const AUTO_FINISH_MS = 1800;

export function isMemoShortcut(e) {
  return e.code === 'KeyT' && !e.ctrlKey && !e.metaKey && !e.altKey
    && !e.target?.closest?.('input, textarea, select, [contenteditable="true"]');
}

export function speechRecognitionClass() {
  if (typeof window === 'undefined') return null;
  return window.SpeechRecognition || window.webkitSpeechRecognition || null;
}

const VOICE_ERRORS = {
  'not-allowed': '마이크 권한이 거부되었습니다. 주소창의 마이크 설정을 허용해 주세요.',
  'service-not-allowed': '이 브라우저에서는 음성 인식을 쓸 수 없습니다.',
  'audio-capture': '마이크를 찾을 수 없습니다.',
  network: '음성 인식 서버에 연결하지 못했습니다.',
};

export default function PauseMemo({onSave, onClose, listen = false, context}) {
  const [text, setText] = useState('');
  const [interim, setInterim] = useState('');
  const [listening, setListening] = useState(false);
  const [status, setStatus] = useState('');
  const screenshot = context && context.screenshot;
  const [withShot, setWithShot] = useState(false);
  const recRef = useRef(null);
  const usedVoice = useRef(false);
  const textRef = useRef(null);
  const micRef = useRef(null);
  const finishTimer = useRef(null);
  const finishMemo = useRef(null);
  const saving = useRef(false);
  const recognizedResults = useRef(new Set());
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
    recognizedResults.current.clear();
    const rec = new Recognition();
    rec.lang = 'ko-KR';
    rec.continuous = true;
    rec.interimResults = true;
    rec.onresult = event => {
      let finalText = '', pending = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const r = event.results[i];
        if (r.isFinal) {
          if (!recognizedResults.current.has(i)) {
            recognizedResults.current.add(i);
            finalText += r[0].transcript;
          }
        } else pending += r[0].transcript;
      }
      if (finalText) {
        usedVoice.current = true;
        setText(prev => (prev && !/\s$/.test(prev) ? prev + ' ' : prev) + finalText.trim());
      }
      setInterim(pending);
      // Auto-finish (T flow only): every new result restarts the quiet timer.
      if (listen) {
        clearFinish();
        if (usedVoice.current || finalText) finishTimer.current = setTimeout(() => finishMemo.current?.(), AUTO_FINISH_MS);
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
      recognizedResults.current.clear();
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
    if (!body || saving.current) return false;
    saving.current = true;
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
    } finally {
      saving.current = false;
    }
  }, [onSave, context, withShot]);

  const close = useCallback(async () => {
    stopVoice();
    if (saving.current) return;
    if (currentText() && !(await save())) return;
    // The run may have ended while the save was in flight.
    if (textRef.current) onClose();
  }, [save, stopVoice, onClose]);
  finishMemo.current = close;

  // Handle Esc before an underlying augment picker can close.
  useEffect(() => {
    const onKey = e => {
      const esc = e.key === 'Escape' || e.code === 'Escape';
      if (!esc && !isMemoShortcut(e)) return;
      e.stopPropagation();
      if (esc && e.isComposing) return;
      e.preventDefault();
      if (!e.repeat) close();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [close]);

  useEffect(() => {
    const previousFocus = document.activeElement;
    // Focus the microphone after T so the same shortcut can end dictation.
    const field = listen && micRef.current ? micRef.current : textRef.current;
    field?.focus();
    if (listen) startVoice();
    return () => {
      stopVoice();
      if (previousFocus?.isConnected) previousFocus.focus();
    };
  }, [listen, startVoice, stopVoice]);

  return <div className="augment-overlay pause-memo-overlay" role="dialog" aria-modal="true" aria-label="플레이 메모">
    <div className="augment-panel pause-memo">
      <div className="augment-header" style={{display:'block'}}>
        <h2>플레이테스트 메모</h2>
        {listen && Recognition && <p>말이 끝나면 자동으로 저장합니다. T를 다시 누르면 바로 저장하고 닫습니다.</p>}
      </div>
      <textarea
        ref={textRef}
        className="pause-memo-text"
        aria-label="플레이테스트 메모"
        placeholder="예: 3분쯤 돌진병이 한꺼번에 몰려서 피할 틈이 없음"
        value={text}
        onChange={e => { clearFinish(); setText(e.target.value); }}
        onKeyDown={e => {
          if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); save(); }
        }}
        rows={4}
      />
      {interim && <p className="pause-memo-hint" aria-hidden="true">{interim}</p>}
      <div className="pause-memo-actions">
        {Recognition ? (
          <button ref={micRef} type="button" className={`mode-switch-btn pause-memo-mic${listening ? ' listening' : ''}`} aria-pressed={listening} onClick={() => (listening ? stopVoice() : startVoice())}>
            {listening ? '● 듣는 중 · 끄기' : '🎤 말로 메모'}
          </button>
        ) : <span className="pause-memo-hint">이 브라우저는 음성 입력을 지원하지 않습니다 (Chrome 권장).</span>}
        <button type="button" className="mode-switch-btn" onClick={save}>저장 (⌘/Ctrl+Enter)</button>
        <button type="button" className="mode-switch-btn pause-memo-resume" onClick={close}>저장하고 닫기 (Esc)</button>
      </div>
      {screenshot && <label className="pause-memo-shot">
        <input type="checkbox" checked={withShot} onChange={e => setWithShot(e.target.checked)}/>
        <img src={screenshot} alt="메모를 연 순간의 게임 화면"/> 스크린샷 첨부
      </label>}
      {status && <p className="pause-memo-status" role="status">{status}</p>}
    </div>
  </div>;
}
