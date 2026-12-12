import React, {useEffect, useRef, useState} from 'react';
import {API_ORIGIN} from './apiConfig';
import {GAME_VERSION} from './version';
import {addCoins, getDeviceId} from './coins';
import {currencyGainMultiplier} from './almighty';
import {CoinIcon} from './CoinShower';

const MIN_LENGTH = 10;
const MAX_LENGTH = 2000;
const CATEGORIES = [
  {id: 'bug', label: '버그'},
  {id: 'balance', label: '밸런스'},
  {id: 'idea', label: '제안'},
  {id: 'other', label: '기타'},
];

function runSummary(run) {
  if (!run || !Number.isFinite(run.lv)) return undefined;
  const out = {lv: run.lv};
  if (Number.isFinite(run.survivalSeconds)) out.survivalSeconds = run.survivalSeconds;
  if (run.difficulty) out.difficulty = run.difficulty;
  return out;
}

export default function ReviewModal({onClose, lastRun, nickname}) {
  const [category, setCategory] = useState('bug');
  const [length, setLength] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [thanks, setThanks] = useState(null);
  const textRef = useRef(null);
  const composing = useRef(false);
  const valid = length >= MIN_LENGTH && length <= MAX_LENGTH;

  useEffect(() => {
    const onKey = e => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      if (!busy && !composing.current && !e.isComposing && e.keyCode !== 229) onClose();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [busy, onClose]);

  const submit = async () => {
    const text = textRef.current?.value.trim() || '';
    if (busy || composing.current || text.length < MIN_LENGTH || text.length > MAX_LENGTH) return;
    setBusy(true);
    setError('');
    try {
      const run = runSummary(lastRun);
      const res = await fetch(`${API_ORIGIN}/reviews`, {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          text, category, nickname, deviceId: getDeviceId(), version: GAME_VERSION,
          ...(run ? {run} : {}),
        }),
      });
      const body = await res.json().catch(() => null);
      if (res.ok && body && body.ok) {
        const gained = (Math.floor(Number(body.coins)) || 0) * currencyGainMultiplier();
        const total = addCoins(gained);
        setThanks({gained, total});
        setLength(0);
      } else {
        setError(`${(body && body.error) || '리뷰를 보내지 못했습니다.'}`);
      }
    } catch (err) {
      setError('네트워크 오류로 리뷰를 보내지 못했습니다. 잠시 뒤 다시 시도해 주세요.');
    } finally {
      setBusy(false);
    }
  };

  return <div className="augment-overlay pause-memo-overlay review-overlay" role="dialog" aria-modal="true" aria-label="리뷰 남기기">
    <div className="augment-panel pause-memo review-panel">
      <div className="augment-header review-head">
        <h2>리뷰 남기기</h2>
        <div className="revive-reward" aria-label="리뷰 1건마다 코인 1개"><CoinIcon/> +1</div>
      </div>
      {thanks ? <>
        <p className="review-thanks" role="status">리뷰 고맙습니다! 코인 {thanks.gained}개를 받았습니다. 보유 코인 {thanks.total}개</p>
        <div className="pause-memo-actions">
          <button type="button" className="mode-switch-btn" onClick={() => setThanks(null)}>한 건 더 쓰기</button>
          <button type="button" className="mode-switch-btn pause-memo-resume" onClick={onClose} autoFocus>닫기</button>
        </div>
      </> : <>
        <div className="pause-memo-pick-list" role="group" aria-label="분류">
          {CATEGORIES.map(c => <button key={c.id} type="button" className={`pause-memo-pick${category === c.id ? ' selected' : ''}`}
            aria-pressed={category === c.id} onClick={() => setCategory(c.id)}>{c.label}</button>)}
        </div>
        <textarea ref={textRef} className="pause-memo-text" aria-label="리뷰 내용" rows={6} maxLength={MAX_LENGTH} autoFocus
          placeholder="불편했던 점이나 바라는 점을 적어 주세요 (10자 이상)"
          onCompositionStart={() => { composing.current = true; }}
          onCompositionEnd={e => { composing.current = false; setLength(e.currentTarget.value.trim().length); }}
          onInput={e => { if (!composing.current) setLength(e.currentTarget.value.trim().length); }}
          onKeyDown={e => {
            if (composing.current || e.nativeEvent.isComposing || e.keyCode === 229) return;
            if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); submit(); }
          }}/>
        <p className="pause-memo-hint">{length} / {MAX_LENGTH}자{length < MIN_LENGTH ? ` · ${MIN_LENGTH}자 이상 필요` : ''}</p>
        {error && <p className="pause-memo-status review-error" role="alert">{error}</p>}
        <div className="pause-memo-actions">
          <button type="button" className="mode-switch-btn" disabled={!valid || busy} onClick={submit}>{busy ? '보내는 중...' : '보내기'}</button>
          <button type="button" className="mode-switch-btn pause-memo-resume" disabled={busy} onClick={onClose}>닫기 (Esc)</button>
        </div>
      </>}
    </div>
  </div>;
}
