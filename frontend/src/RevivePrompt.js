import React, {useEffect, useRef, useState} from 'react';
import {getCoins, subscribeCoins} from './coins';
import {CoinIcon} from './CoinShower';

export default function RevivePrompt({cost, busy, reviewInvite, onChoose, onSkip, onReview}) {
  const [coins, setCoins] = useState(getCoins);
  const dialog = useRef(null);
  const reviewButton = useRef(null);
  useEffect(() => subscribeCoins(setCoins), []);
  useEffect(() => { if (!dialog.current.open) dialog.current.showModal(); }, []);
  useEffect(() => { if (reviewInvite) reviewButton.current.focus(); }, [reviewInvite]);

  const cancel = event => {
    event.preventDefault();
    if (reviewInvite) onSkip();
  };
  return <dialog ref={dialog} className={`revive-dialog${reviewInvite ? ' revive-dialog-invite' : ''}`}
    aria-labelledby="revive-title" onCancel={cancel}>
    {reviewInvite ? <div className="revive-review">
      <div className="revive-review-head">
        <h2 id="revive-title">리뷰 남기기</h2>
        <div className="revive-reward" aria-hidden="true"><CoinIcon/> +1</div>
      </div>
      <p>리뷰를 남기시면 <strong>코인 1개</strong>를 드려요.</p>
      <div className="revive-actions">
        <button type="button" className="revive-action" onClick={onSkip}>나중에</button>
        <button ref={reviewButton} type="button" className="revive-action revive-primary" onClick={onReview}>리뷰 쓰기</button>
      </div>
    </div> : <div className="revive-dock">
      <h2 id="revive-title">쓰러졌습니다</h2>
      <div className="revive-actions">
        <div className="revive-wallet"><span>보유 코인</span><strong><CoinIcon/> {coins}</strong></div>
        <button type="button" className="revive-action" disabled={busy} onClick={() => onChoose('end')}>런 종료</button>
        <button type="button" className="revive-action revive-primary" disabled={busy || coins < cost}
          aria-label={`부활하기, 코인 ${cost}개`} onClick={() => onChoose('revive')} autoFocus={coins >= cost}>
          부활하기 <span className="revive-cost" aria-hidden="true"><CoinIcon/> {cost}</span>
        </button>
      </div>
    </div>}
  </dialog>;
}
