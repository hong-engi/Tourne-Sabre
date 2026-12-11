import React, { useEffect, useMemo, useRef, useState } from 'react';
import './skin-carousel.css';
import sabreSprite from './assets/pixel/sabre.png';
import { SWORDSAINT_SKIN, swordsaintKnightArt, swordSkinArt } from './swordSkinArt';
import swordsaintSwordSprite from './assets/pixel/weapons/307-swordsaint-sword.png';
import knightSprite from './assets/pixel/knight.png';
import SkinParticles from './SkinParticles';
const { META_SKINS, META_ARMORS, canBuySkin, canBuyArmor } = require('./metaTree');
const { buySkin, equipSkin, buyArmor, equipArmor } = require('./metaStore');

const DEFAULT_SKIN = {
  id: 'default',
  isDefault: true,
  name: '기본 사브르',
  description: '처음부터 함께한 기본 사브르입니다.',
};
const SKINS = [DEFAULT_SKIN].concat(META_SKINS);
const DEFAULT_ARMOR = {
  id: 'armor_default',
  isDefault: true,
  isArmor: true,
  name: '기본 갑옷',
  description: '처음부터 입고 있던 강철 갑옷입니다.',
};
// 갑옷 목록은 검 목록과 같은 순서라서 검/갑옷을 바꿔도 같은 칸을 보고 있다.
const ARMORS = [DEFAULT_ARMOR].concat(META_ARMORS.map(a => Object.assign({ isArmor: true }, a)));

// 스킨별 무대 테마: accent는 무대 조명·프레임 색, particle은 SkinParticles 종류.
const LOCKED_ACCENT = '#6b7a8f';
export const SKIN_THEMES = {
  default: { accent: '#8fb7d6', particle: 'dust' },
  skin_swordsaint_blade: { accent: '#e8c06a', particle: 'dust' },
  skin_crimson_sovereign: { accent: '#e5484d', particle: 'petal' },
  skin_astral_eclipse: { accent: '#9b7bff', particle: 'star' },
  skin_prism_kaleidoscope: { accent: '#b781f2', particle: 'prism' },
  skin_hellfire_obsidian: { accent: '#ff6a2a', particle: 'ember' },
  skin_gilded_aegis: { accent: '#ffd75e', particle: 'dust' },
};

export function skinTheme(skin, owned) {
  if (!owned) return { accent: LOCKED_ACCENT, particle: 'dust', locked: true };
  const t = SKIN_THEMES[skin.skin || skin.id] || SKIN_THEMES.default;
  return { accent: t.accent, particle: t.particle, locked: false };
}

function isOwned(skin, metaState) {
  if (skin.isArmor) return skin.isDefault || (metaState.ownedArmors || []).indexOf(skin.id) >= 0;
  return skin.isDefault || metaState.ownedSkins.indexOf(skin.id) >= 0;
}

function isEquipped(skin, metaState) {
  if (skin.isArmor) return skin.isDefault ? !metaState.equippedArmor : metaState.equippedArmor === skin.id;
  return skin.isDefault ? !metaState.equippedSkin : metaState.equippedSkin === skin.id;
}

function equip(skin, metaState) {
  if (isEquipped(skin, metaState)) return;
  if (skin.isArmor) {
    equipArmor(skin.isDefault ? metaState.equippedArmor : skin.id);
    return;
  }
  // equipSkin은 같은 id를 다시 넣으면 해제한다: 기본 검 장착 = 현재 스킨 해제.
  equipSkin(skin.isDefault ? metaState.equippedSkin : skin.id);
}

const SKIN_SPRITES = {
  default: sabreSprite,
  [SWORDSAINT_SKIN]: swordsaintSwordSprite,
};

// 전용 그림이 없는 갑옷은 기본 기사에 색만 입힌 임시 그림이다.
function ArmorArt({ armor }) {
  const url = armor.id === 'armor_swordsaint' ? swordsaintKnightArt.knight : knightSprite;
  const style = armor.tint && !armor.art ? { filter: armor.tint } : undefined;
  return <img className="skin-knight-art is-armor" src={url} style={style} alt="" draggable={false} />;
}

function SkinArt({ skin }) {
  if (skin.isArmor) return <ArmorArt armor={skin} />;
  const url = swordSkinArt[skin.id]?.url || SKIN_SPRITES[skin.id] || sabreSprite;
  const blade = <img className="skin-blade-art is-sprite" src={url} alt="" draggable={false} />;
  return blade;
}

function PixelLock() {
  return (
    <svg className="skin-lock-icon" viewBox="0 0 16 20" width="48" height="60" shapeRendering="crispEdges" aria-hidden="true">
      {/* 강철 고리(샤클) */}
      <path fill="#eef4fa" d="M5 0h6v1H5z M4 1h2v1H4z M3 2h2v5H3z" />
      <path fill="#cfd9e4" d="M6 1h4v1H6z M5 2h1v1H5z" />
      <path fill="#8b98a8" d="M10 1h2v1H10z M11 2h2v5H11z" />
      <path fill="#5a6573" d="M5 3h1v4H5z M10 3h1v4H10z" />
      <path fill="#2b333c" d="M4 7h2v1H4z M10 7h2v1H10z" />
      {/* 황동 몸체 상단 베벨 */}
      <path fill="#fff2c2" d="M1 8h13v1H1z" />
      <path fill="#c99a42" d="M14 8h1v1H14z" />
      {/* 황동 몸체 */}
      <path fill="#e8c06a" d="M1 9h2v8H1z M3 9h10v1H3z" />
      <path fill="#d4a64c" d="M3 10h10v7H3z" />
      <path fill="#a2742a" d="M13 9h2v9H13z M2 17h11v1H2z" />
      <path fill="#7c541d" d="M1 17h1v1H1z M1 18h14v1H1z" />
      <path fill="#4a2f10" d="M1 19h14v1H1z" />
      {/* 모서리 리벳 */}
      <path fill="#5e3e17" d="M2 10h1v1H2z M13 10h1v1H13z M2 16h1v1H2z M13 16h1v1H13z" />
      <path fill="#fff4cf" d="M2 9h1v1H2z M12 10h1v1H12z" />
      {/* 열쇠 구멍 */}
      <path fill="#1c1108" d="M7 11h2v2H7z M7 13h2v3H7z" />
      <path fill="#3b240e" d="M6 12h1v1H6z M9 12h1v1H9z" />
      <path fill="#fff2c2" d="M7 16h2v1H7z" />
    </svg>
  );
}

const CHAIN_PAIRS = 18;
const CHAIN_WIDTH = CHAIN_PAIRS * 7;
const CHAIN_LINK_SHAPES = (() => {
  const links = [];
  for (let k = 0; k < CHAIN_PAIRS; k += 1) {
    const x = k * 7;
    links.push([
      ['var(--chain-hi)', `M${x + 1} 0h3v1h-3z`],
      ['var(--chain-mid)', `M${x} 1h1v2h-1z M${x + 4} 1h1v2h-1z`],
      ['var(--chain-lo)', `M${x + 1} 3h3v1h-3z`],
    ]);
    links.push([
      ['var(--chain-bridge)', `M${x + 4} 1h4v1h-4z`],
      ['var(--chain-lo)', `M${x + 4} 2h4v1h-4z`],
    ]);
  }
  return links;
})();

function randomBetween(min, max) {
  return Math.round((min + Math.random() * (max - min)) * 10) / 10;
}

function createSkinChain(chain) {
  const origin = (CHAIN_WIDTH - chain.shift) / 7 - 0.5;
  const links = CHAIN_LINK_SHAPES.map((_, i) => {
    const distance = Math.abs(i - origin);
    return {
      delay: Math.round(chain.delay + distance * 22 + Math.random() * 18),
      amp: Math.round(Math.max(0.18, 1 - distance / 10) * (0.8 + Math.random() * 0.4) * 100) / 100,
      twist: i % 2 ? -1 : 1,
    };
  });
  return Object.assign({ x: 0 }, chain, { links });
}

function createSkinLockLayout() {
  const thirdSign = Math.random() < 0.5 ? -1 : 1;
  const third = Math.random() < 0.5
    ? { angle: thirdSign * randomBetween(4, 14), x: 0, y: randomBetween(-10, 10) }
    : { angle: thirdSign * randomBetween(62, 76), x: randomBetween(-12, 12), y: 0 };
  return {
    chains: [
      { angle: randomBetween(34, 48), y: randomBetween(-12, 8), shift: randomBetween(-14, 14), delay: 0, dur: 430, dir: 1 },
      { angle: randomBetween(-48, -34), y: randomBetween(-8, 12), shift: randomBetween(-14, 14), delay: 26, dur: 490, dir: -1 },
      Object.assign({ shift: randomBetween(-14, 14), delay: 48, dur: 540, dir: 1 }, third),
    ].map(createSkinChain),
    lock: {
      x: randomBetween(-5, 5),
      y: randomBetween(-4, 4),
      tilt: randomBetween(-7, 7),
    },
  };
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

function circularDelta(i, pos, n) {
  let d = (((i - pos) % n) + n) % n;
  if (d > n / 2) d -= n;
  return d;
}

function prefersReducedMotion() {
  return typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export default function SkinCarousel({ metaState, wallet, walletNode = null }) {
  const [kind, setKind] = useState('sword');
  const ITEMS = kind === 'armor' ? ARMORS : SKINS;
  const [index, setIndex] = useState(() => {
    const i = SKINS.findIndex(s => isEquipped(s, metaState));
    return i >= 0 ? i : 0;
  });
  const [lockPull, setLockPull] = useState(null);
  const [burst, setBurst] = useState(null);
  const lockLayouts = useMemo(
    () => Object.fromEntries(SKINS.concat(ARMORS).map(s => [s.id, createSkinLockLayout()])),
    [],
  );

  const trackRef = useRef(null);
  const cardRefs = useRef([]);
  const dragRef = useRef(null);
  const suppressClickRef = useRef(false);
  const rafRef = useRef(0);
  const wheelTimerRef = useRef(0);
  const physRef = useRef({
    pos: index,
    vel: 0,
    target: index,
    mode: 'idle', // 'idle' | 'drag' | 'coast' | 'snap'
    lastTime: 0,
  });

  const stepPx = () => (typeof window !== 'undefined' && window.innerWidth <= 720 ? 130 : 190);

  const applyLayout = () => {
    const n = SKINS.length;
    const pos = physRef.current.pos;
    const isMobile = typeof window !== 'undefined' && window.innerWidth <= 720;

    for (let i = 0; i < n; i++) {
      const el = cardRefs.current[i];
      if (!el) continue;
      const delta = circularDelta(i, pos, n);
      const ad = Math.abs(delta);
      const sign = delta < 0 ? -1 : 1;

      let x;
      let scale;
      let brightness;
      let opacity;

      if (!isMobile) {
        x = ad <= 1 ? sign * 190 * ad : ad <= 2 ? sign * (190 + 150 * (ad - 1)) : sign * (340 + 120 * (ad - 2));
        scale = ad <= 1 ? 1.12 - 0.26 * ad : ad <= 2 ? 0.86 - 0.14 * (ad - 1) : Math.max(0.58, 0.72 - 0.12 * (ad - 2));
        brightness = ad <= 1 ? 1 - 0.15 * ad : ad <= 2 ? 0.85 - 0.25 * (ad - 1) : Math.max(0.4, 0.6 - 0.2 * (ad - 2));
        const maxVis = Math.min(2.75, n / 2);
        opacity = ad <= 2.15 ? 1 : ad >= maxVis ? 0 : 1 - (ad - 2.15) / (maxVis - 2.15);
      } else {
        x = ad <= 1 ? sign * 130 * ad : sign * (130 + 100 * (ad - 1));
        scale = ad <= 1 ? 1.12 - 0.32 * ad : Math.max(0.6, 0.8 - 0.16 * (ad - 1));
        brightness = ad <= 1 ? 1 - 0.15 * ad : Math.max(0.4, 0.85 - 0.25 * (ad - 1));
        const maxVis = Math.min(1.85, n / 2);
        opacity = ad <= 1.2 ? 1 : ad >= maxVis ? 0 : 1 - (ad - 1.2) / (maxVis - 1.2);
      }

      const zIndex = Math.round(30 - ad * 10);
      el.style.transform = `translate(-50%, -50%) translate3d(${x.toFixed(2)}px, 0, 0) scale(${scale.toFixed(4)})`;
      el.style.opacity = opacity.toFixed(3);
      el.style.zIndex = String(zIndex);
      el.style.pointerEvents = opacity < 0.05 ? 'none' : '';
      el.style.setProperty('--card-brightness', brightness.toFixed(3));
    }

    const rounded = wrap(Math.round(pos));
    setIndex(prev => (prev === rounded ? prev : rounded));
  };

  const stopLoop = () => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = 0;
    }
  };

  const stepPhysics = now => {
    const phys = physRef.current;
    const dt = phys.lastTime ? Math.min(0.05, Math.max(0.001, (now - phys.lastTime) / 1000)) : 1 / 60;
    phys.lastTime = now;

    if (phys.mode === 'coast') {
      phys.pos += phys.vel * dt;
      phys.vel *= Math.exp(-5.2 * dt);
      if (Math.abs(phys.vel) <= 2.4) {
        phys.target = Math.round(phys.pos + phys.vel * 0.14);
        phys.mode = 'snap';
      }
    } else if (phys.mode === 'snap') {
      const acc = -260 * (phys.pos - phys.target) - 26 * phys.vel;
      phys.vel += acc * dt;
      phys.pos += phys.vel * dt;
      if (Math.abs(phys.pos - phys.target) < 0.002 && Math.abs(phys.vel) < 0.01) {
        phys.pos = phys.target;
        phys.vel = 0;
        phys.mode = 'idle';
        applyLayout();
        rafRef.current = 0;
        return;
      }
    } else {
      rafRef.current = 0;
      return;
    }

    applyLayout();
    rafRef.current = requestAnimationFrame(stepPhysics);
  };

  const startLoop = () => {
    if (rafRef.current) return;
    physRef.current.lastTime = performance.now();
    rafRef.current = requestAnimationFrame(stepPhysics);
  };

  const animateTo = targetPos => {
    const phys = physRef.current;
    if (prefersReducedMotion()) {
      stopLoop();
      phys.pos = targetPos;
      phys.vel = 0;
      phys.target = targetPos;
      phys.mode = 'idle';
      applyLayout();
      return;
    }
    phys.target = targetPos;
    phys.mode = 'snap';
    startLoop();
  };

  const go = d => {
    const phys = physRef.current;
    const base = phys.mode === 'snap' ? phys.target : Math.round(phys.pos);
    animateTo(base + d);
  };

  const layoutRef = useRef(applyLayout);
  layoutRef.current = applyLayout;
  const goRef = useRef(go);
  goRef.current = go;
  const animateToRef = useRef(animateTo);
  animateToRef.current = animateTo;

  useEffect(() => {
    SKINS.forEach(s => {
      const url = swordSkinArt[s.id]?.url || SKIN_SPRITES[s.id] || sabreSprite;
      const img = new Image();
      img.src = url;
    });
    layoutRef.current();
  }, []);

  // 검/갑옷을 바꾸면 카드가 새로 그려지므로 위치를 다시 잡는다.
  useEffect(() => { layoutRef.current(); }, [kind]);

  useEffect(() => {
    const onResize = () => layoutRef.current();
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    const onKey = e => {
      if (e.key === 'ArrowLeft') goRef.current(-1);
      else if (e.key === 'ArrowRight') goRef.current(1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    const el = trackRef.current;
    if (!el) return;
    const onWheel = e => {
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY) || Math.abs(e.deltaX) <= 2) return;
      e.preventDefault();
      stopLoop();
      const phys = physRef.current;
      phys.pos += e.deltaX / stepPx();
      phys.vel = 0;
      phys.mode = 'idle';
      layoutRef.current();
      clearTimeout(wheelTimerRef.current);
      wheelTimerRef.current = setTimeout(() => {
        animateToRef.current(Math.round(physRef.current.pos));
      }, 110);
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      el.removeEventListener('wheel', onWheel);
      clearTimeout(wheelTimerRef.current);
    };
  }, []);

  useEffect(() => () => {
    stopLoop();
    clearTimeout(wheelTimerRef.current);
  }, []);

  const onTrackPointerDown = e => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    const phys = physRef.current;
    const wasMoving = phys.mode !== 'idle' && Math.abs(phys.vel) > 1.5;
    stopLoop();
    phys.vel = 0;
    phys.mode = 'idle';
    dragRef.current = {
      id: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      startPos: phys.pos,
      active: false,
      caughtMoving: wasMoving,
      samples: [{ x: e.clientX, t: performance.now() }],
    };
    suppressClickRef.current = wasMoving;
  };

  const onTrackPointerMove = e => {
    const d = dragRef.current;
    if (!d || d.id !== e.pointerId) return;
    const dx = e.clientX - d.startX;
    const dy = e.clientY - d.startY;
    if (!d.active) {
      if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
      if (Math.abs(dy) > Math.abs(dx)) {
        dragRef.current = null;
        return;
      }
      d.active = true;
      suppressClickRef.current = true;
      physRef.current.mode = 'drag';
      if (trackRef.current) {
        trackRef.current.classList.add('is-dragging');
        if (typeof trackRef.current.setPointerCapture === 'function') {
          try { trackRef.current.setPointerCapture(e.pointerId); } catch (_) {}
        }
      }
    }

    physRef.current.pos = d.startPos - dx / stepPx();
    applyLayout();

    const now = performance.now();
    d.samples.push({ x: e.clientX, t: now });
    while (d.samples.length > 2 && now - d.samples[0].t > 100) {
      d.samples.shift();
    }
  };

  const endTrackDrag = e => {
    const d = dragRef.current;
    if (!d || (e && d.id !== e.pointerId)) return;
    dragRef.current = null;
    if (trackRef.current) {
      trackRef.current.classList.remove('is-dragging');
      if (e && typeof trackRef.current.releasePointerCapture === 'function') {
        try { trackRef.current.releasePointerCapture(e.pointerId); } catch (_) {}
      }
    }

    const phys = physRef.current;
    if (!d.active) {
      if (d.caughtMoving) {
        animateTo(Math.round(phys.pos));
        setTimeout(() => { suppressClickRef.current = false; }, 0);
      }
      return;
    }

    const now = performance.now();
    const samples = d.samples;
    let vel = 0;
    if (samples.length >= 2) {
      const last = samples[samples.length - 1];
      let first = samples[0];
      for (let i = samples.length - 2; i >= 0; i--) {
        if (now - samples[i].t <= 100) first = samples[i];
        else break;
      }
      const dt = last.t - first.t;
      if (now - last.t < 80 && dt >= 8) {
        const pxPerSec = (last.x - first.x) / (dt / 1000);
        vel = Math.max(-28, Math.min(28, -pxPerSec / stepPx()));
      }
    }

    if (prefersReducedMotion()) {
      const target = Math.round(phys.pos + vel / 5.2);
      phys.pos = target;
      phys.vel = 0;
      phys.target = target;
      phys.mode = 'idle';
      applyLayout();
    } else if (Math.abs(vel) > 1.8) {
      phys.vel = vel;
      phys.mode = 'coast';
      startLoop();
    } else {
      let target = Math.round(phys.pos);
      const startRounded = Math.round(d.startPos);
      const disp = phys.pos - d.startPos;
      if (target === startRounded && Math.abs(disp) >= 0.35 && (vel === 0 || Math.sign(vel) === Math.sign(disp))) {
        target = startRounded + Math.sign(disp);
      }
      phys.vel = vel;
      phys.target = target;
      phys.mode = 'snap';
      startLoop();
    }

    setTimeout(() => { suppressClickRef.current = false; }, 0);
  };

  const onTrackClickCapture = e => {
    if (!suppressClickRef.current) return;
    suppressClickRef.current = false;
    e.preventDefault();
    e.stopPropagation();
  };

  const skin = ITEMS[index];
  const owned = isOwned(skin, metaState);
  const equipped = isEquipped(skin, metaState);
  const swordOwned = !skin.isArmor || skin.isDefault || metaState.ownedSkins.indexOf(skin.skin) >= 0;
  const canBuy = !skin.isDefault && (skin.isArmor ? canBuyArmor(skin.id, metaState, wallet) : canBuySkin(skin.id, metaState, wallet));
  const theme = skinTheme(skin, owned);

  // 장착 연출은 약 500ms 뒤 정리한다.
  useEffect(() => {
    if (!burst) return undefined;
    const t = setTimeout(() => setBurst(null), 560);
    return () => clearTimeout(t);
  }, [burst]);

  let action;
  if (owned) {
    action = (
      <button type="button" className={`skin-action-btn${equipped ? ' is-equipped' : ''}`} disabled={equipped} onClick={() => {
        equip(skin, metaState);
        setBurst(prev => ({ id: skin.id, count: (prev ? prev.count : 0) + 1 }));
      }}>
        {equipped ? '장착 중' : '장착'}
      </button>
    );
  } else if (!swordOwned) {
    action = <button type="button" className="skin-action-btn" disabled>검 먼저 필요</button>;
  } else if (skin.unlockType === 'achievement') {
    action = <button type="button" className="skin-action-btn" disabled>업적 해금</button>;
  } else {
    action = (
      <button type="button" className="skin-action-btn is-buy" disabled={!canBuy} onClick={() => (skin.isArmor ? buyArmor(skin.id) : buySkin(skin.id))}>
        {costText(skin.cost)}
      </button>
    );
  }

  return (
    <div className="skin-carousel" data-locked={theme.locked ? '' : undefined} style={{ '--skin-accent': theme.accent }}>
      <div className="skin-stage">
        <div className="skin-backdrop" aria-hidden="true">
          <span className="skin-sil is-left" />
          <span className="skin-sil is-right" />
          <span className="skin-floor" />
        </div>
        <SkinParticles accent={theme.accent} kind={theme.particle} locked={theme.locked} />
        {walletNode && <div className="skin-wallet">{walletNode}</div>}
        <div className="skin-kind" role="tablist" aria-label="꾸미기 종류">
          {[['sword', '검'], ['armor', '갑옷']].map(([k, label]) => (
            <button key={k} type="button" role="tab" aria-selected={kind === k}
              className={`skin-kind-btn${kind === k ? ' is-on' : ''}`} onClick={() => setKind(k)}>{label}</button>
          ))}
        </div>
        <button type="button" className="skin-arrow is-left" onClick={() => go(-1)} aria-label="이전 스킨">
          <svg viewBox="0 0 6 10" width="18" height="30" shapeRendering="crispEdges"><path d="M4 0h2v2H4zM2 2h2v2H2zM0 4h2v2H0zM2 6h2v2H2zM4 8h2v2H4z" fill="currentColor" /></svg>
        </button>
        <div
          ref={trackRef}
          className="skin-track"
          onPointerDown={onTrackPointerDown}
          onPointerMove={onTrackPointerMove}
          onPointerUp={endTrackDrag}
          onPointerCancel={endTrackDrag}
          onClickCapture={onTrackClickCapture}
        >
          {ITEMS.map((s, i) => {
            const sOwned = isOwned(s, metaState);
            const sEquipped = isEquipped(s, metaState);
            const isCenter = i === index;
            const cls = [
              'skin-card',
              isCenter ? 'is-center' : '',
              sOwned ? 'is-owned' : 'is-locked',
              sEquipped ? 'is-equipped' : '',
              swordSkinArt[s.id]?.hueShift ? 'is-prism' : '',
            ].filter(Boolean).join(' ');
            return (
              <button
                type="button"
                key={s.id}
                ref={el => { cardRefs.current[i] = el; }}
                className={cls}
                onClick={() => {
                  const base = Math.round(physRef.current.pos);
                  const d = circularDelta(i, base, ITEMS.length);
                  if (d !== 0) {
                    animateTo(base + d);
                  } else if (!sOwned) {
                    setLockPull(prev => ({ id: s.id, count: (prev && prev.id === s.id ? prev.count : 0) + 1 }));
                  }
                }}
                tabIndex={isCenter ? -1 : 0}
                aria-label={s.name}
              >
                <span className="skin-card-art" data-skin={s.skin || s.id}>
                  <SkinArt skin={s} />
                </span>
                {!sOwned && (() => {
                  const pullCount = lockPull && lockPull.id === s.id ? lockPull.count : 0;
                  const layout = lockLayouts[s.id];
                  return (
                    <span key={pullCount} className={`skin-lock${pullCount ? ' is-rattling' : ''}`} aria-hidden="true">
                      <span className="skin-lock-chains">
                        {layout.chains.map((chain, ci) => (
                          <span
                            key={ci}
                            className="skin-lock-chain-track"
                            data-layer={ci}
                            style={{
                              '--chain-angle': `${chain.angle}deg`,
                              '--chain-x': `${chain.x}px`,
                              '--chain-y': `${chain.y}px`,
                              '--chain-shift': `${chain.shift}px`,
                              '--rattle-delay': `${chain.delay}ms`,
                              '--rattle-dur': `${chain.dur}ms`,
                              '--rattle-dir': chain.dir,
                            }}
                          >
                            <svg
                              className="skin-lock-chain-strand"
                              width={CHAIN_WIDTH * 3}
                              height="12"
                              viewBox={`0 0 ${CHAIN_WIDTH} 4`}
                              shapeRendering="crispEdges"
                            >
                              {CHAIN_LINK_SHAPES.map((shape, linkIndex) => (
                                <g
                                  key={linkIndex}
                                  className="skin-lock-chain-link"
                                  style={{
                                    '--link-delay': `${chain.links[linkIndex].delay}ms`,
                                    '--link-amp': chain.links[linkIndex].amp,
                                    '--link-twist': chain.links[linkIndex].twist,
                                  }}
                                >
                                  {shape.map(part => <path key={part[1]} fill={part[0]} d={part[1]} />)}
                                </g>
                              ))}
                            </svg>
                          </span>
                        ))}
                      </span>
                      <span
                        className="skin-lock-wrap"
                        style={{
                          '--lock-x': `${layout.lock.x}px`,
                          '--lock-y': `${layout.lock.y}px`,
                          '--lock-tilt': `${layout.lock.tilt}deg`,
                        }}
                      >
                        <PixelLock />
                      </span>
                    </span>
                  );
                })()}
                {isCenter && sOwned && burst && burst.id === s.id && (
                  <span key={burst.count} className="skin-burst" aria-hidden="true" />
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
        {ITEMS.map((s, i) => (
          <button
            type="button"
            key={s.id}
            className={`skin-pip${i === index ? ' is-on' : ''}${isOwned(s, metaState) ? ' is-owned' : ''}`}
            onClick={() => {
              const phys = physRef.current;
              const base = phys.mode === 'snap' ? phys.target : Math.round(phys.pos);
              const d = circularDelta(i, base, ITEMS.length);
              if (d !== 0) animateTo(base + d);
            }}
            aria-label={s.name}
          />
        ))}
      </div>

      <div className="skin-info">
        <div className="skin-info-text">
          <span className="skin-info-name">{skin.name}</span>
          <p className="skin-info-desc">{skin.description}</p>
          {skin.isArmor && !skin.isDefault && !skin.art && <p className="skin-info-cond">전용 그림 준비 중: 지금은 색만 입힌 임시 모습입니다.</p>}
          {!owned && skin.condition && <p className="skin-info-cond">해금 조건: {skin.condition.label}</p>}
        </div>
        {action}
      </div>
    </div>
  );
}
