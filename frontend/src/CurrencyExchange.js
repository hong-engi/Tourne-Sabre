import React, { useEffect, useState } from 'react';
import PixelCloseIcon from './PixelCloseIcon';
import { getCoins, subscribeCoins } from './coins';
import { exchangeCurrency, getWallet, subscribeMeta } from './metaStore';
import { EXCHANGE_CURRENCIES, getExchangeRate, canExchange } from './metaTree';
import { PixelShardIcon, PixelSealIcon, PixelEssenceIcon } from './MetaTreeModal';
import ownerSprite from './assets/pixel/meta/exchange-keeper.png';
import stageBackdrop from './assets/pixel/meta/exchange-backdrop.png';
import stageCounter from './assets/pixel/meta/exchange-counter.png';
import './currency-exchange.css';

// 교환소 주인 대사. 상황별 후보 중 하나를 무작위로 고른다.
const OWNER_LINES = {
  greet: ['어서 와, 뭐 바꿔줄까?', '그래그래, 오늘은 뭘 바꿔 갈래?', '재화라면 내가 제일 잘 알지.'],
  rich: ['너 돈이 그 정도로 많아?', '오호, 지갑이 두둑한데?', '그렇게 들고 다니면 무겁지 않아?'],
  poor: ['그래그래… 근데 가진 게 모자라는데?', '이걸로는 어림도 없지.', '주머니부터 채우고 와.'],
  done: ['그래그래, 거래 성사!', '믿고 맡겼다니 고맙구먼.', '또 와, 단골 대접 해줄게.'],
  fail: ['어라, 이상하네. 다시 해봐.', '잠깐, 장부가 꼬였어. 한 번 더!'],
};

const pickLine = (kind, prev) => {
  const pool = OWNER_LINES[kind];
  const options = pool.length > 1 ? pool.filter(l => l !== prev) : pool;
  return options[Math.floor(Math.random() * options.length)];
};

const CURRENCY_META = {
  shards: { label: '에메랄드 결정', short: '결정' },
  seals: { label: '보스 인장', short: '인장' },
  essences: { label: '초월 정수', short: '정수' },
  coins: { label: '코인', short: '코인' },
};

function CurrencyIcon({ kind, size = 18 }) {
  if (kind === 'shards') return <PixelShardIcon size={size} />;
  if (kind === 'seals') return <PixelSealIcon size={size} />;
  if (kind === 'essences') return <PixelEssenceIcon size={size} />;
  return (
    <svg className="exchange-coin-icon" width={size} height={size} viewBox="0 0 16 16" aria-hidden="true">
      <rect x="4" y="2" width="8" height="12" fill="#f5c542" />
      <rect x="2" y="4" width="12" height="8" fill="#f5c542" />
      <rect x="4" y="4" width="8" height="8" fill="#ffe27a" />
      <rect x="7" y="5" width="2" height="6" fill="#c98a18" />
    </svg>
  );
}

export default function CurrencyExchange({ wallet }) {
  const [coins, setCoins] = useState(getCoins);
  const [from, setFrom] = useState('coins');
  const [to, setTo] = useState('shards');
  const [count, setCount] = useState(1);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  const [ownerLine, setOwnerLine] = useState(() => pickLine('greet', ''));
  const [picking, setPicking] = useState(null);

  useEffect(() => subscribeCoins(setCoins), []);

  const fullWallet = {
    shards: Math.max(0, Math.floor(Number(wallet?.shards) || 0)),
    seals: Math.max(0, Math.floor(Number(wallet?.seals) || 0)),
    essences: Math.max(0, Math.floor(Number(wallet?.essences) || 0)),
    coins: Math.max(0, Math.floor(Number(coins) || 0)),
  };

  const rate = getExchangeRate(from, to);
  const maxCount = rate ? Math.max(1, Math.floor(fullWallet[from] / rate.give)) : 1;
  const safeCount = Math.max(1, Math.min(10000, Math.floor(Number(count) || 1)));
  const affordable = canExchange(fullWallet, from, to, safeCount);

  const say = kind => setOwnerLine(prev => pickLine(kind, prev));

  useEffect(() => {
    if (!rate) return;
    if (!affordable) setOwnerLine(prev => pickLine('poor', prev));
    else if (rate.give * safeCount >= 1000) setOwnerLine(prev => pickLine('rich', prev));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [from, to, safeCount]);

  const selectFrom = kind => {
    setStatus('');
    if (kind === to) {
      setTo(from);
    }
    setFrom(kind);
    setCount(1);
  };

  const selectTo = kind => {
    setStatus('');
    if (kind === from) {
      setFrom(to);
    }
    setTo(kind);
    setCount(1);
  };

  const swapSlots = () => {
    setStatus('');
    setFrom(to);
    setTo(from);
    setCount(1);
  };

  const pickCurrency = kind => {
    if (picking === 'from') selectFrom(kind);
    else selectTo(kind);
    setPicking(null);
  };

  // 팝업이 열려 있으면 Escape는 팝업만 닫는다(창 닫기보다 먼저 받도록 capture 단계).
  useEffect(() => {
    if (!picking) return undefined;
    const onKey = e => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      setPicking(null);
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [picking]);

  const renderSlot = side => {
    const kind = side === 'from' ? from : to;
    const amount = rate ? (side === 'from' ? rate.give : rate.receive) * safeCount : 0;
    return (
      <button
        type="button"
        className="exchange-slot"
        onClick={() => setPicking(side)}
        aria-haspopup="dialog"
        aria-label={`${side === 'from' ? '보낼' : '받을'} 재화: ${CURRENCY_META[kind].label}. 눌러서 바꾸기`}
      >
        <span className="exchange-slot-label">{side === 'from' ? '보낼 재화' : '받을 재화'} <span className="exchange-slot-caret" aria-hidden="true">▾</span></span>
        <span className="exchange-slot-card">
          <CurrencyIcon kind={kind} size={28} />
          <span className="exchange-slot-info">
            <span className="exchange-slot-name">{CURRENCY_META[kind].label}</span>
            <span className="exchange-slot-owned">보유: {fullWallet[kind].toLocaleString()}</span>
          </span>
          <span className={`exchange-slot-amount ${side === 'from' ? 'is-give' : 'is-gain'}`}>
            {side === 'from' ? '-' : '+'}{amount.toLocaleString()}
          </span>
        </span>
      </button>
    );
  };

  const handleExchange = async () => {
    if (!affordable || busy) return;
    setBusy(true);
    setStatus('');
    try {
      const ok = await exchangeCurrency(from, to, safeCount);
      if (ok) {
        setStatus(`${CURRENCY_META[to].short} +${rate.receive * safeCount} 교환 완료`);
        setCount(1);
        say('done');
      } else {
        setStatus('교환에 실패했습니다.');
        say('fail');
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="exchange-board">
      <div className="exchange-header">
        <h3 className="exchange-title">재화 교환소</h3>
        <p className="exchange-subtitle">보유한 재화를 다른 재화로 교환합니다. (교환 비율 2:1 기준)</p>
      </div>

      <div className="exchange-stage" style={{ backgroundImage: `url(${stageBackdrop}), linear-gradient(180deg, #1d2a3c 0%, #2b3b52 100%)` }}>
        <div className="exchange-owner-sprite" role="img" aria-label="교환소 주인" style={{backgroundImage:`url(${ownerSprite})`}} />
        <p className="exchange-owner-bubble" role="status" aria-live="polite">{ownerLine}</p>
        <div className="exchange-counter" aria-hidden="true" style={{ backgroundImage: `url(${stageCounter})` }} />
      </div>

      <div className="exchange-slots">
        {renderSlot('from')}

        <button type="button" className="exchange-swap-btn" onClick={swapSlots} aria-label="교환 방향 바꾸기" title="교환 방향 바꾸기">
          ⇄
        </button>

        {renderSlot('to')}
      </div>

      <div className="exchange-controls">
        <div className="exchange-rate-pill">
          비율 {rate ? `${rate.give} : ${rate.receive}` : '-'}
        </div>
        <div className="exchange-qty-group" role="group" aria-label="교환 횟수">
          {[1, 5, 10].map(n => (
            <button
              key={n}
              type="button"
              className={`meta-px-btn${safeCount === n ? ' is-active' : ''}`}
              onClick={() => setCount(n)}
            >
              ×{n}
            </button>
          ))}
          <button
            type="button"
            className={`meta-px-btn${safeCount === maxCount && maxCount > 1 ? ' is-active' : ''}`}
            onClick={() => setCount(maxCount)}
          >
            최대
          </button>
        </div>
        <button
          type="button"
          className="meta-px-btn exchange-submit-btn"
          disabled={!affordable || busy}
          onClick={handleExchange}
        >
          {busy ? '교환 중...' : '교환'}
        </button>
      </div>

      {status && <p className="exchange-status" role="status">{status}</p>}

      {picking && (
        <div className="exchange-picker-layer" onClick={() => setPicking(null)}>
          <div
            className="exchange-picker-popup"
            role="dialog"
            aria-label={`${picking === 'from' ? '보낼' : '받을'} 재화 선택`}
            onClick={e => e.stopPropagation()}
          >
            <div className="exchange-picker-title">{picking === 'from' ? '보낼 재화' : '받을 재화'}</div>
            {EXCHANGE_CURRENCIES.map(kind => {
              const current = picking === 'from' ? from : to;
              return (
                <button
                  key={kind}
                  type="button"
                  className={`exchange-pick-btn${current === kind ? ' is-selected' : ''}`}
                  onClick={() => pickCurrency(kind)}
                >
                  <CurrencyIcon kind={kind} size={20} />
                  <span className="exchange-pick-name">{CURRENCY_META[kind].label}</span>
                  <span className="exchange-pick-owned">{fullWallet[kind].toLocaleString()}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

// 성장 독(성흔·계약·스킨·업적)과 별개로 열리는 교환소 전용 창.
export function CurrencyExchangeModal({ onClose, closing = false, windowRef = null }) {
  const [wallet, setWallet] = useState(() => getWallet());

  useEffect(() => subscribeMeta(next => setWallet(next.wallet)), []);

  useEffect(() => {
    const onKey = e => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className={`exchange-backdrop${closing ? ' is-closing' : ''}`} onClick={closing ? undefined : onClose}>
      <div className="exchange-scrim" aria-hidden="true" />
      <section ref={windowRef} className="exchange-window" role="dialog" aria-modal="true" aria-label="재화 교환소" onClick={e => e.stopPropagation()}>
        <button type="button" className="meta-close-btn" onClick={onClose} aria-label="닫기" title="닫기">
          <PixelCloseIcon />
        </button>
        <CurrencyExchange wallet={wallet} />
      </section>
    </div>
  );
}
