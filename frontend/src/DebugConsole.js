import React, {useEffect, useState} from 'react';
import {debugJumpToBoss} from './canvas';
import {FEEDBACK_ENABLED} from './buildFlags';
import './debug-console.css';

// Dev-only playtest console (` key or the DEBUG button): jump a PvE run straight
// to a boss. Hidden in production builds and on anything but localhost; the
// server refuses the call there too.
const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]', '::1']);
export const DEBUG_CONSOLE_ENABLED = FEEDBACK_ENABLED
  && typeof window !== 'undefined' && LOCAL_HOSTS.has(window.location.hostname);
export const DEBUG_CONSOLE_CODE = 'Backquote';

// Levels a normal run reaches by each boss (PVE_ROADMAP.md, BOSS2_FORGE_PLAN.md).
const BOSSES = [
  {order: 1, name: '종루의 검성', threat: 5, level: 9},
  {order: 2, name: '용광로 대포', threat: 10, level: 13},
];

export default function DebugConsole() {
  const [open, setOpen] = useState(false);
  const [matchLevel, setMatchLevel] = useState(true);
  const [status, setStatus] = useState('');
  useEffect(() => {
    const onKey = e => {
      if (e.code !== DEBUG_CONSOLE_CODE || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.target && e.target.closest && e.target.closest('input, textarea, select, [contenteditable="true"]')) return;
      e.preventDefault();
      setOpen(v => !v);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  const jump = async boss => {
    setStatus(`${boss.name} 준비 중…`);
    try {
      await debugJumpToBoss(boss.order, matchLevel ? boss.level : 0);
      setStatus(`위협도 ${boss.threat}로 이동했어요. 몇 초 뒤 ${boss.name} 보스가 나와요.${matchLevel ? ` Lv. ${boss.level}까지 올렸으니 밀린 증강을 고르세요.` : ''}`);
    } catch (err) {
      const msg = err && err.response && err.response.data && err.response.data.error;
      setStatus(`실패: ${msg || (err && err.message) || err}`);
    }
  };
  if (!DEBUG_CONSOLE_ENABLED) return null;
  return <div className="debug-console">
    <button type="button" className="debug-console-toggle" onClick={() => setOpen(v => !v)} title="디버그 콘솔 (` 키)">DEBUG</button>
    {open && <section className="debug-console-panel" aria-label="디버그 콘솔">
      <header>디버그 · localhost 전용</header>
      {BOSSES.map(b => <button type="button" key={b.order} className="mode-switch-btn" onClick={() => jump(b)}>
        보스 {b.order} · {b.name} <small>위협도 {b.threat}{matchLevel ? ` · Lv. ${b.level}` : ''}</small>
      </button>)}
      <label><input type="checkbox" checked={matchLevel} onChange={e => setMatchLevel(e.target.checked)}/> 그 시점 레벨로 올리기 (이전 보스 보상 포함)</label>
      {status && <p role="status">{status}</p>}
    </section>}
  </div>;
}
