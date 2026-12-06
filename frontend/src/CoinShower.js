// Lobby coin counter and the coin-shower reward effect (secret code).
import React, {useEffect, useRef, useState} from 'react';
import {createPortal} from 'react-dom';
import {addCoins, getCoins, subscribeCoins} from './coins';
import './coins.css';

const SHOWER_EVENT = 'tourne-sabre-coin-shower';
const COIN_COUNT = 160;
const COLUMNS = 28;
const FALL_SPREAD_MS = 1500;
const HOLD_MS = 2700;
const FADE_MS = 500;

// Rains coins over the whole screen, then adds `amount` coins once they have piled up.
export function playCoinShower(amount) {
  window.dispatchEvent(new CustomEvent(SHOWER_EVENT, {detail: {amount}}));
}

function makeCoins() {
  const heights = new Array(COLUMNS).fill(0);
  const coins = [];
  for (let i = 0; i < COIN_COUNT; i++) {
    const column = Math.floor(Math.random() * COLUMNS);
    const stack = heights[column]++;
    coins.push({
      id: i,
      x: (column + .15 + Math.random() * .7) / COLUMNS * 100,
      lift: stack * 9 + Math.random() * 4,
      delay: Math.round(Math.pow(i / COIN_COUNT, .8) * FALL_SPREAD_MS),
      duration: 520 + Math.round(Math.random() * 360),
      spin: Math.random() < .5 ? -1 : 1,
      tilt: Math.round(Math.random() * 50 - 25),
    });
  }
  return coins;
}

export function CoinIcon({className}) {
  return <svg className={className} viewBox="0 0 8 8" width="16" height="16" shapeRendering="crispEdges" aria-hidden="true" focusable="false">
    <path fill="#7a4a12" d="M2 0h4v1h1v1h1v4h-1v1h-1v1h-4v-1h-1v-1h-1v-4h1v-1h1z"/>
    <path fill="#f5c542" d="M2 1h4v1h1v4h-1v1h-4v-1h-1v-4h1z"/>
    <path fill="#fff1a8" d="M2 2h1v1h-1zM3 1h2v1h-2z"/>
    <path fill="#c98a1c" d="M4 2h1v4h-1z"/>
  </svg>;
}

export function CoinCounter() {
  const [coins, setCoins] = useState(getCoins);
  const [bump, setBump] = useState(0);
  const previous = useRef(coins);
  useEffect(() => subscribeCoins(total => {
    if (total > previous.current) setBump(n => n + 1);
    previous.current = total;
    setCoins(total);
  }), []);
  return <div className="coin-counter" role="status" aria-label={`보유 코인 ${coins}개`}>
    <CoinIcon className="coin-counter-icon"/>
    <span key={bump} className={bump ? 'coin-counter-value coin-counter-bump' : 'coin-counter-value'}>{coins}</span>
  </div>;
}

export function CoinShower() {
  const [shower, setShower] = useState(null);
  const pending = useRef([]);
  useEffect(() => {
    const onShower = event => {
      const amount = Math.floor(Number(event.detail && event.detail.amount)) || 0;
      setShower(current => {
        // A second code during a shower just adds its coins when this one ends.
        if (current) { pending.current.push(amount); return current; }
        return {key: Date.now(), amount, coins: makeCoins(), fading: false};
      });
    };
    window.addEventListener(SHOWER_EVENT, onShower);
    return () => window.removeEventListener(SHOWER_EVENT, onShower);
  }, []);
  useEffect(() => {
    if (!shower) return undefined;
    const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const hold = reduced ? 600 : HOLD_MS;
    const fade = setTimeout(() => {
      addCoins(shower.amount + pending.current.splice(0).reduce((sum, n) => sum + n, 0));
      setShower(current => current && {...current, fading: true});
    }, hold);
    const done = setTimeout(() => {
      if (pending.current.length) addCoins(pending.current.splice(0).reduce((sum, n) => sum + n, 0));
      setShower(null);
    }, hold + FADE_MS);
    return () => { clearTimeout(fade); clearTimeout(done); };
  }, [shower && shower.key]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!shower) return null;
  return createPortal(<div key={shower.key} className={`coin-shower${shower.fading ? ' coin-shower-fading' : ''}`} aria-hidden="true">
    {shower.coins.map(coin => <span key={coin.id} className="coin-shower-coin" style={{
      left: `${coin.x}%`,
      '--lift': `${coin.lift}px`,
      '--tilt': `${coin.tilt}deg`,
      '--spin': coin.spin,
      animationDelay: `${coin.delay}ms`,
      animationDuration: `${coin.duration}ms`,
    }}><CoinIcon/></span>)}
    <div className="coin-shower-label">+{shower.amount} 코인</div>
  </div>, document.body);
}
