import React, { useEffect, useRef, useState } from 'react';
import './skin-carousel.css';
import sabreSprite from './assets/pixel/sabre.png';
import swordsaintSwordSprite from './assets/pixel/weapons/307-swordsaint-sword.png';
const { META_SKINS, canBuySkin } = require('./metaTree');
const { buySkin, equipSkin } = require('./metaStore');

// 팔레트가 없는 스킨(보스 처치형)의 미리보기 색.
const FALLBACK_PALETTE = { bladeCore: '#dbeafe', bladeEdge: '#60a5fa', hilt: '#fbbf24', trail: 'rgba(147, 197, 253, 0.5)', spark: '#fef3c7' };
const BLADE_W = 24;
const BLADE_H = 44;

// 24×44 격자에 세로 검을 찍는다. 확대는 CSS(image-rendering: pixelated)가 맡는다.
function drawBlade(ctx, p) {
  ctx.clearRect(0, 0, BLADE_W, BLADE_H);
  const px = (x, y, c) => { ctx.fillStyle = c; ctx.fillRect(x, y, 1, 1); };
  const cx = 12;
  // 잔상 호
  ctx.fillStyle = p.trail;
  for (let y = 6; y < 30; y++) {
    const off = Math.round(5 + Math.sin((y - 6) / 24 * Math.PI) * 5);
    ctx.fillRect(cx - off - 1, y, 1, 1);
    ctx.fillRect(cx + off + 1, y, 1, 1);
  }
  // 칼끝
  px(cx, 2, p.bladeEdge);
  px(cx - 1, 3, p.bladeEdge); px(cx, 3, p.bladeCore); px(cx + 1, 3, p.bladeEdge);
  // 칼날
  for (let y = 4; y < 30; y++) {
    px(cx - 2, y, '#05080b');
    px(cx - 1, y, p.bladeEdge);
    px(cx, y, p.bladeCore);
    px(cx + 1, y, p.bladeEdge);
    px(cx + 2, y, '#05080b');
  }
  for (let y = 6; y < 28; y += 7) px(cx, y, p.spark);
  // 코등이
  for (let x = cx - 6; x <= cx + 6; x++) { px(x, 30, p.hilt); px(x, 31, '#05080b'); }
  px(cx - 6, 29, p.hilt); px(cx + 6, 29, p.hilt);
  px(cx - 7, 30, p.spark); px(cx + 7, 30, p.spark);
  // 손잡이·폼멜
  for (let y = 32; y < 39; y++) { px(cx - 1, y, '#3f2a1d'); px(cx, y, y % 2 ? '#6b4a2f' : '#3f2a1d'); px(cx + 1, y, '#3f2a1d'); }
  px(cx - 1, 39, p.hilt); px(cx, 39, p.spark); px(cx + 1, 39, p.hilt);
  px(cx, 40, p.hilt);
}

const DEFAULT_SKIN = {
  id: 'default',
  isDefault: true,
  name: '기본 사브르',
  description: '처음부터 함께한 기본 사브르입니다.',
};
const SKINS = [DEFAULT_SKIN].concat(META_SKINS);

function isOwned(skin, metaState) {
  return skin.isDefault || metaState.ownedSkins.indexOf(skin.id) >= 0;
}

function isEquipped(skin, metaState) {
  return skin.isDefault ? !metaState.equippedSkin : metaState.equippedSkin === skin.id;
}

function equip(skin, metaState) {
  if (isEquipped(skin, metaState)) return;
  // equipSkin은 같은 id를 다시 넣으면 해제한다: 기본 검 장착 = 현재 스킨 해제.
  equipSkin(skin.isDefault ? metaState.equippedSkin : skin.id);
}

const SKIN_SPRITES = {
  default: sabreSprite,
  skin_swordsaint_blade: swordsaintSwordSprite,
};

function SkinArt({ skin }) {
  if (SKIN_SPRITES[skin.id]) return <img className="skin-blade-art is-sprite" src={SKIN_SPRITES[skin.id]} alt="" draggable={false} />;
  return <SkinBladeArt palette={skin.palette} />;
}

function SkinBladeArt({ palette }) {
  const ref = useRef(null);
  useEffect(() => {
    const c = ref.current;
    if (c) drawBlade(c.getContext('2d'), palette || FALLBACK_PALETTE);
  }, [palette]);
  return <canvas ref={ref} className="skin-blade-art" width={BLADE_W} height={BLADE_H} />;
}

function PixelLock() {
  return (
    <svg className="skin-lock-icon" viewBox="0 0 12 14" width="48" height="56" shapeRendering="crispEdges" aria-hidden="true">
      <path d="M3 1h6v1H3zM2 2h1v4H2zM9 2h1v4H9zM4 3h4v1H4zM4 3h1v3H4zM7 3h1v3H7z" fill="#9ca3af" />
      <path d="M1 6h10v7H1z" fill="#facc15" />
      <path d="M1 6h10v1H1z" fill="#fef08a" />
      <path d="M1 12h10v1H1zM10 7h1v5h-1z" fill="#a16207" />
      <path d="M5 8h2v1H5zM5.5 9h1v2h-1z" fill="#1c1917" />
    </svg>
  );
}

function costText(cost) {
  const parts = [];
  if (cost.shards) parts.push(`${cost.shards} 결정`);
  if (cost.seals) parts.push(`${cost.seals} 인장`);
  if (cost.essences) parts.push(`${cost.essences} 정수`);
  return parts.join(' · ');
}

function wrap(i) {
  const n = SKINS.length;
  return ((i % n) + n) % n;
}

export default function SkinCarousel({ metaState, wallet }) {
  const [index, setIndex] = useState(() => {
    const i = SKINS.findIndex(s => isEquipped(s, metaState));
    return i >= 0 ? i : 0;
  });
  const go = d => setIndex(i => wrap(i + d));

  useEffect(() => {
    const onKey = e => {
      if (e.key === 'ArrowLeft') go(-1);
      else if (e.key === 'ArrowRight') go(1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const skin = SKINS[index];
  const owned = isOwned(skin, metaState);
  const equipped = isEquipped(skin, metaState);
  const canBuy = !skin.isDefault && canBuySkin(skin.id, metaState, wallet);

  let action;
  if (owned) {
    action = (
      <button type="button" className={`skin-action-btn${equipped ? ' is-equipped' : ''}`} disabled={equipped} onClick={() => equip(skin, metaState)}>
        {equipped ? '장착 중' : '장착'}
      </button>
    );
  } else if (skin.unlockType === 'achievement') {
    action = <button type="button" className="skin-action-btn" disabled>업적 해금</button>;
  } else {
    action = (
      <button type="button" className="skin-action-btn is-buy" disabled={!canBuy} onClick={() => buySkin(skin.id)}>
        {costText(skin.cost)}
      </button>
    );
  }

  return (
    <div className="skin-carousel">
      <div className="skin-stage">
        <button type="button" className="skin-arrow is-left" onClick={() => go(-1)} aria-label="이전 스킨">
          <svg viewBox="0 0 6 10" width="18" height="30" shapeRendering="crispEdges"><path d="M4 0h2v2H4zM2 2h2v2H2zM0 4h2v2H0zM2 6h2v2H2zM4 8h2v2H4z" fill="currentColor" /></svg>
        </button>
        <div className="skin-track">
          {[-2, -1, 0, 1, 2].map(off => {
            const s = SKINS[wrap(index + off)];
            if (SKINS.length < 5 && Math.abs(off) === 2) return null;
            const sOwned = isOwned(s, metaState);
            const sEquipped = isEquipped(s, metaState);
            const cls = [
              'skin-card',
              `pos-${off < 0 ? 'm' : 'p'}${Math.abs(off)}`,
              sOwned ? 'is-owned' : 'is-locked',
              sEquipped ? 'is-equipped' : '',
              s.palette && s.palette.hueShiftCycle ? 'is-prism' : '',
            ].join(' ');
            return (
              <button
                type="button"
                key={s.id}
                className={cls}
                onClick={() => off !== 0 && go(off)}
                tabIndex={off === 0 ? -1 : 0}
                aria-label={s.name}
              >
                <span className="skin-card-art">
                  <SkinArt skin={s} />
                </span>
                {!sOwned && (
                  <span className="skin-lock">
                    <span className="skin-lock-chain is-a" />
                    <span className="skin-lock-chain is-b" />
                    <PixelLock />
                  </span>
                )}
                <span className="skin-card-name">{s.name}</span>
                {sEquipped && <span className="skin-card-badge">장착 중</span>}
              </button>
            );
          })}
        </div>
        <button type="button" className="skin-arrow is-right" onClick={() => go(1)} aria-label="다음 스킨">
          <svg viewBox="0 0 6 10" width="18" height="30" shapeRendering="crispEdges"><path d="M0 0h2v2H0zM2 2h2v2H2zM4 4h2v2H4zM2 6h2v2H2zM0 8h2v2H0z" fill="currentColor" /></svg>
        </button>
      </div>

      <div className="skin-pips">
        {SKINS.map((s, i) => (
          <button
            type="button"
            key={s.id}
            className={`skin-pip${i === index ? ' is-on' : ''}${isOwned(s, metaState) ? ' is-owned' : ''}`}
            onClick={() => setIndex(i)}
            aria-label={s.name}
          />
        ))}
      </div>

      <div className="skin-info">
        <div className="skin-info-text">
          <span className="skin-info-name">{skin.name}</span>
          <p className="skin-info-desc">{skin.description}</p>
          {!owned && skin.condition && <p className="skin-info-cond">해금 조건: {skin.condition.label}</p>}
        </div>
        {action}
      </div>
    </div>
  );
}
