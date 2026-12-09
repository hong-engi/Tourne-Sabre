import React, {useCallback, useEffect, useRef, useState} from 'react';
import {API_ORIGIN} from './apiConfig';
import {FEEDBACK_ENABLED} from './buildFlags';

let activeMemoKeyHandler = null;
if (typeof window !== 'undefined') {
  window.addEventListener('keydown', e => {
    if (activeMemoKeyHandler) activeMemoKeyHandler(e);
  }, true);
}

export function isMemoShortcut(e) {
  return e.code === 'KeyT' && !e.ctrlKey && !e.metaKey && !e.altKey
    && !e.target?.closest?.('input, textarea, select, [contenteditable="true"]');
}

const rules = require('./gameRules');

export default function PauseMemo({onSave, onClose, augments = [], context}) {
  const [text, setText] = useState('');
  const [status, setStatus] = useState('');
  const [picked, setPicked] = useState([]);
  const screenshot = context && context.screenshot;
  const [withShot, setWithShot] = useState(false);
  const textRef = useRef(null);
  const saving = useRef(false);
  const latest = useRef({text: '', picked: []});
  latest.current = {text, picked};
  const owned = [...new Set(augments)]
    .filter(id => !String(id).startsWith(rules.LEARN_PREFIX))
    .map(id => rules.AUGMENTS.find(a => a.id === id))
    .filter(a => a && !a.learn);

  const togglePicked = id => setPicked(prev => (prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]));

  const currentText = () => latest.current.text.trim();

  const save = useCallback(async () => {
    const body = currentText();
    if (!body || saving.current) return false;
    saving.current = true;
    const pickedAugments = latest.current.picked;
    setText(''); setPicked([]);
    const {screenshot: shot, ...extra} = context || {};
    try {
      const res = await onSave(body, {...extra, ...(pickedAugments.length ? {pickedAugments} : {}), ...(shot && withShot ? {screenshot: shot} : {})});
      setStatus(`저장됨${res && res.t != null ? ` · 전투 ${Math.round(res.t)}초` : ''}${res && res.screenshot ? ' · 스크린샷 포함' : ''}`);
      return true;
    } catch (err) {
      setText(body); setPicked(pickedAugments);
      setStatus(`저장 실패: ${(err && err.message) || err}`);
      return false;
    } finally {
      saving.current = false;
    }
  }, [onSave, context, withShot]);

  const close = useCallback(async () => {
    if (saving.current) return;
    if (currentText() && !(await save())) return;
    // The run may have ended while the save was in flight.
    if (textRef.current) onClose();
  }, [save, onClose]);

  // Handle Esc before an underlying augment picker or modal can close.
  useEffect(() => {
    const onKey = e => {
      const esc = e.key === 'Escape' || e.code === 'Escape';
      if (!esc && !isMemoShortcut(e)) return;
      e.stopImmediatePropagation();
      e.stopPropagation();
      if (esc && e.isComposing) return;
      e.preventDefault();
      if (!e.repeat) close();
    };
    activeMemoKeyHandler = onKey;
    return () => {
      if (activeMemoKeyHandler === onKey) activeMemoKeyHandler = null;
    };
  }, [close]);

  useEffect(() => {
    const previousFocus = document.activeElement;
    textRef.current?.focus();
    return () => {
      if (previousFocus?.isConnected) previousFocus.focus();
    };
  }, []);

  return <div className="augment-overlay pause-memo-overlay playtest-memo-overlay" role="dialog" aria-modal="true" aria-label="플레이 메모">
    <div className="augment-panel pause-memo">
      <div className="augment-header" style={{display:'block'}}>
        <h2>플레이테스트 메모</h2>
      </div>
      <textarea
        ref={textRef}
        className="pause-memo-text"
        aria-label="플레이테스트 메모"
        placeholder="예: 3분쯤 돌진병이 한꺼번에 몰려서 피할 틈이 없음"
        value={text}
        onChange={e => setText(e.target.value)}
        onKeyDown={e => {
          if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); save(); }
        }}
        rows={4}
      />
      {owned.length > 0 && <div className="pause-memo-picks" role="group" aria-label="관련 증강 선택">
        <p className="pause-memo-hint">관련 있는 증강을 눌러 함께 저장 ({picked.length}개 선택)</p>
        <ul className="pause-memo-pick-list">{owned.map(a => <li key={a.id}>
          <button type="button" className={`pause-memo-pick${picked.includes(a.id) ? ' selected' : ''}`} aria-pressed={picked.includes(a.id)} onClick={() => togglePicked(a.id)}>{a.name}</button>
        </li>)}</ul>
      </div>}
      <div className="pause-memo-actions">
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

async function saveStandaloneMemo(text, {screenshot, ...ctx} = {}) {
  const res = await fetch(`${API_ORIGIN}/map/player/lab/memo`, {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify(screenshot ? {text, ctx, screenshot} : {text, ctx}),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

export function StandaloneMemoHost() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!FEEDBACK_ENABLED || open) return;
    const onKeyDown = e => {
      if (e.defaultPrevented || e.repeat || !isMemoShortcut(e)) return;
      e.preventDefault();
      setOpen(true);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  if (!FEEDBACK_ENABLED || !open) return null;
  const tab = typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('tab') : null;
  const screen = tab ? `lab:${tab}` : 'lab';
  return <PauseMemo context={{screen}} onSave={saveStandaloneMemo} onClose={() => setOpen(false)}/>;
}
