import React, {useEffect, useRef, useState} from 'react';
import {createPortal} from 'react-dom';
import {addCoins, getCoins, subscribeCoins} from './coins';
import {PixelEssenceIcon, PixelSealIcon, PixelShardIcon} from './MetaTreeModal';
import {installDescTip} from './DescriptionText';
import {formatAmount} from './almighty';
import './coins.css';
const {addCurrencies} = require('./metaStore');

const SHOWER_EVENT = 'tourne-sabre-coin-shower';
const COIN_COUNT = 160;
const COLUMNS = 28;
const FALL_SPREAD_MS = 1500;
const HOLD_MS = 2700;
const FADE_MS = 500;

const REWARD_KEYS = ['coins', 'shards', 'seals', 'essences'];
const REWARD_ICONS = {coins: CoinIcon, shards: PixelShardIcon, seals: PixelSealIcon, essences: PixelEssenceIcon};

// Rains the reward's currency icons over the whole screen, then grants `reward` once they have piled up.
// `icons` overrides which currency icons fall (an empty list shows only the label).
export function playRewardShower(reward, label, icons) {
  window.dispatchEvent(new CustomEvent(SHOWER_EVENT, {detail: {reward, label, icons}}));
}

export function showClaimedRewardShower(reward) {
  if (!reward) return;
  playRewardShower(null, undefined, REWARD_KEYS.filter(key => reward[key] > 0));
}

export function playCoinShower(amount) {
  playRewardShower({coins: amount}, `+${amount} 코인`);
}

function normalizeReward(reward) {
  const out = {};
  REWARD_KEYS.forEach(key => {
    const n = Math.floor(Number(reward && reward[key])) || 0;
    if (n > 0) out[key] = n;
  });
  return out;
}

function grantRewards(rewards) {
  const total = {coins: 0, shards: 0, seals: 0, essences: 0};
  rewards.forEach(reward => REWARD_KEYS.forEach(key => { total[key] += reward[key] || 0; }));
  if (total.coins) addCoins(total.coins);
  if (total.shards || total.seals || total.essences) addCurrencies({shards: total.shards, seals: total.seals, essences: total.essences});
}

function makeCoins(kinds) {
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
      kind: kinds[i % kinds.length],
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
  useEffect(() => {
    installDescTip();
    const unsubscribe = subscribeCoins(setCoins, () => setBump(n => n + 1));
    setCoins(getCoins());
    return unsubscribe;
  }, []);
  return <div className="coin-counter" role="status" aria-label={`보유 코인 ${formatAmount(coins)}개`} data-tip="코인" data-tip-sub="업적·리뷰 보상으로 얻으며, 전투 중 부활에 사용합니다." data-effect-detail="" tabIndex={0}>
    <CoinIcon className="coin-counter-icon"/>
    <span key={bump} className={bump ? 'coin-counter-value coin-counter-bump' : 'coin-counter-value'}>{formatAmount(coins)}</span>
  </div>;
}

export function CoinShower() {
  const [shower, setShower] = useState(null);
  const pending = useRef([]);
  useEffect(() => {
    const onShower = event => {
      const detail = event.detail || {};
      const reward = normalizeReward(detail.reward);
      const kinds = Array.isArray(detail.icons) ? detail.icons.filter(key => REWARD_ICONS[key]) : REWARD_KEYS.filter(key => reward[key]);
      if (!kinds.length && !detail.label) return;
      setShower(current => {
        // A second code during a shower just grants its reward when this one ends.
        if (current) { pending.current.push(reward); return current; }
        return {key: Date.now(), reward, kind: kinds[0] || 'coins', label: detail.label || '', coins: kinds.length ? makeCoins(kinds) : [], fading: false};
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
      grantRewards([shower.reward].concat(pending.current.splice(0)));
      setShower(current => current && {...current, fading: true});
    }, hold);
    const done = setTimeout(() => {
      if (pending.current.length) grantRewards(pending.current.splice(0));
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
    }}>{React.createElement(REWARD_ICONS[coin.kind])}</span>)}
    {shower.label && <div className={`coin-shower-label coin-shower-label-${shower.kind}`}>{shower.label}</div>}
  </div>, document.body);
}
