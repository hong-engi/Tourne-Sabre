import React, {useEffect, useState} from 'react';
import {getCoins, subscribeCoins} from './coins';

// Shown when a solo run's player falls and holds enough coins: spend them to continue or give up.
export default function RevivePrompt({cost, busy, onRevive, onDecline, onReview}) {
  const [coins, setCoins] = useState(getCoins);
  useEffect(() => subscribeCoins(setCoins), []);
  return <div className="augment-overlay pause-memo-overlay revive-overlay" role="dialog" aria-modal="true" aria-label="부활">
    <div className="augment-panel pause-memo revive-panel">
      <div className="augment-header" style={{display: 'block'}}>
        <h2>쓰러졌습니다</h2>
      </div>
      <p className="pause-memo-hint">코인 {cost}개로 부활 (보유 {coins}개)</p>
      <div className="pause-memo-actions">
        <button type="button" className="mode-switch-btn" disabled={busy || coins < cost} onClick={onRevive} autoFocus>코인 {cost}개로 부활</button>
        <button type="button" className="mode-switch-btn" disabled={busy} onClick={onReview}>리뷰 남기기</button>
        <button type="button" className="mode-switch-btn pause-memo-resume" disabled={busy} onClick={onDecline}>포기</button>
      </div>
    </div>
  </div>;
}
