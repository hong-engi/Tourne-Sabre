import React, {useRef, useState} from 'react';
import {flushSync} from 'react-dom';
import {makePlayer, holdIntro, releaseIntro} from './canvas';

const adjectives=['fluffy','sleepy','tiny','brave','happy','cozy','sunny','bouncy','gentle','lucky','speedy','curious','frosty','mellow','fuzzy','golden','sneaky','clever','silly','cosmic'];
const nouns=['bunny','fox','otter','panda','tiger','badger','raven','gecko','koala','kitten','puppy','turtle','falcon','robin','hedgehog','ferret','hamster','sparrow','capybara','penguin'];
function randomNickname(){
  return adjectives[Math.floor(Math.random()*adjectives.length)]+nouns[Math.floor(Math.random()*nouns.length)];
}

const {normalizeDifficulty} = require('./gameRules');
const DIFFICULTY_KEY='arcblade-difficulty';
const HARD_KEY='arcblade-hard-mode';
const NICKNAME_KEY = 'arcblade-nickname';
const ENTRY_HOLD_MS = 500;
const FLIGHT_MS = 760;
const IMPACT_AT = 0.66;
const CLASH_SCALE = 2;
const LOBBY_EXIT_MS = 620;
const LENS_MAP_SIZE = 256;
const SVG_NS = 'http://www.w3.org/2000/svg';
export function loadDifficulty(){
  try {
    return normalizeDifficulty(window.localStorage.getItem(DIFFICULTY_KEY) ?? (window.localStorage.getItem(HARD_KEY)==='1'));
  } catch {
    return 'normal';
  }
}
export function saveDifficulty(value){
  try { window.localStorage.setItem(DIFFICULTY_KEY,normalizeDifficulty(value)); } catch { /* private mode */ }
}

export function loadNickname() {
  try {
    const saved = window.localStorage.getItem(NICKNAME_KEY)?.trim();
    if (saved) return saved;
  } catch { /* Storage may be blocked. */ }
  const nickname = randomNickname();
  saveNickname(nickname);
  return nickname;
}

export function saveNickname(nickname) {
  try { window.localStorage.setItem(NICKNAME_KEY, nickname); } catch { /* Storage may be blocked. */ }
}

function flySabresToButton(emblem, button, swordSrc) {
  if (typeof button?.animate !== 'function'
    || window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches) return [];
  const {left, top, width, height} = button.getBoundingClientRect();
  const targetX = left + width / 2;
  const targetY = top + height / 2;
  const pose = (x, y, angle, scale = 1, direction = 1) =>
    `translate(${x}px, ${y}px) rotate(${angle}deg) scale(${scale}) scaleX(${direction})`;

  if (emblem?.offsetHeight) {
    return Array.from(emblem.children, (sabre, index) => {
      const direction = index === 0 ? 1 : -1;
      const bounds = sabre.getBoundingClientRect();
      const x = targetX - (bounds.left + bounds.width / 2);
      const y = targetY - (bounds.top + bounds.height / 2);
      return sabre.animate([
        {transform: pose(0, 0, direction * 45, 1, direction), offset: 0, easing: 'ease-out'},
        {transform: pose(-direction * 120, -14, -direction * 20, 1.4, direction), offset: 0.32, easing: 'ease-in'},
        {transform: pose(x, y, direction * 45, CLASH_SCALE, direction), offset: IMPACT_AT, easing: 'ease-out'},
        {transform: pose(x - direction * 16, y - 8, direction * 26, CLASH_SCALE, direction), offset: 0.78, easing: 'ease-in-out'},
        {transform: pose(x, y, direction * 45, CLASH_SCALE, direction), offset: 1},
      ], {duration: FLIGHT_MS, fill: 'forwards'});
    });
  }

  if (!swordSrc) return [];
  const host = button.closest?.('.lobby-layer') || document.body;
  const hostRect = host.getBoundingClientRect();
  const anchorX = targetX - hostRect.left;
  const anchorY = targetY - hostRect.top;
  const sideOffset = Math.max(width * 0.78, 220);

  return [1, -1].map(direction => {
    const sabre = document.createElement('img');
    sabre.src = swordSrc;
    sabre.alt = '';
    sabre.className = 'arena-entry-sabre pixel-sprite';
    sabre.setAttribute('aria-hidden', 'true');
    sabre.style.left = `${anchorX}px`;
    sabre.style.top = `${anchorY}px`;
    host.appendChild(sabre);
    const anim = sabre.animate([
      {transform: pose(-direction * sideOffset, -34, -direction * 35, 1.15, direction), opacity: 0, offset: 0, easing: 'ease-out'},
      {transform: pose(-direction * (sideOffset * 0.72), -18, -direction * 18, 1.5, direction), opacity: 1, offset: 0.24, easing: 'ease-in'},
      {transform: pose(0, 0, direction * 45, CLASH_SCALE, direction), opacity: 1, offset: IMPACT_AT, easing: 'ease-out'},
      {transform: pose(-direction * 16, -8, direction * 26, CLASH_SCALE, direction), opacity: 1, offset: 0.78, easing: 'ease-in-out'},
      {transform: pose(0, 0, direction * 45, CLASH_SCALE, direction), opacity: 1, offset: 1},
    ], {duration: FLIGHT_MS, fill: 'forwards'});
    return {
      cancel() {
        anim.cancel();
        sabre.remove();
      },
    };
  });
}

function setCardEntering(button, on) {
  const card = button?.closest?.('.lobby-card');
  if (!card) return;
  card.classList.toggle('lobby-card-entering', on);
}

function playClash(button, spark, label) {
  const delay = FLIGHT_MS * IMPACT_AT;
  spark?.animate?.([
    {opacity: 1, transform: 'translate(-50%, -50%) scale(.8)'},
    {opacity: 1, transform: 'translate(-50%, -50%) scale(2.4)', offset: .35},
    {opacity: 0, transform: 'translate(-50%, -50%) scale(3.2)'},
  ], {duration: 320, delay, easing: 'ease-out'});
  button?.animate?.([
    {transform: 'translate(0, 0)'},
    {transform: 'translate(-3px, 2px)'},
    {transform: 'translate(3px, -1px)'},
    {transform: 'translate(-2px, 1px)'},
    {transform: 'translate(0, 0)'},
  ], {duration: 200, delay, easing: 'linear'});
  return label?.animate?.([{opacity: 1}, {opacity: 0}], {duration: 100, delay: delay - 100, fill: 'forwards'});
}

// Displacement map for a fisheye bulge at full strength: each texel points at the pixel it
// should show, pulled towards the centre so the middle swells and pushes out to the corners.
// Offsets are stored relative to the longer side, so the same `scale` works on both axes.
function lensMapUrl(width, height) {
  const map = document.createElement('canvas');
  map.width = map.height = LENS_MAP_SIZE;
  const g = map.getContext('2d');
  if (!g) return null;
  const image = g.createImageData(LENS_MAP_SIZE, LENS_MAP_SIZE);
  const longer = Math.max(width, height);
  for (let y = 0; y < LENS_MAP_SIZE; y++) {
    for (let x = 0; x < LENS_MAP_SIZE; x++) {
      const px = (x + .5) / LENS_MAP_SIZE * 2 - 1;
      const py = (y + .5) / LENS_MAP_SIZE * 2 - 1;
      const r2 = (px * px + py * py) / 2;
      const i = (y * LENS_MAP_SIZE + x) * 4;
      image.data[i] = Math.round((.5 + (px * r2 - px) / 2 * width / longer) * 255);
      image.data[i + 1] = Math.round((.5 + (py * r2 - py) / 2 * height / longer) * 255);
      image.data[i + 2] = 128;
      image.data[i + 3] = 255;
    }
  }
  g.putImageData(image, 0, 0);
  return map.toDataURL();
}

function svgNode(name, attributes) {
  const node = document.createElementNS(SVG_NS, name);
  Object.keys(attributes).forEach(key => node.setAttribute(key, attributes[key]));
  return node;
}

// The lobby's own pixels (card, sabres and backdrop) bulge like a fisheye lens and pour out
// towards the four corners while fading, uncovering the arena intro in canvas.js.
function playLobbyExit(button) {
  const layer = button?.closest?.('.lobby-layer');
  const idle = {finished: Promise.resolve(), cancel() {}};
  if (!layer || window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches) return idle;
  const {width, height} = layer.getBoundingClientRect();
  const url = width && height ? lensMapUrl(width, height) : null;
  let svg = null;
  let displace = null;
  let shift = null;
  if (url) {
    const id = 'lobby-lens-exit';
    svg = svgNode('svg', {width: '0', height: '0', 'aria-hidden': 'true'});
    svg.style.position = 'absolute';
    const filter = svgNode('filter', {id, x: '0', y: '0', width: String(width), height: String(height),
      filterUnits: 'userSpaceOnUse', primitiveUnits: 'userSpaceOnUse', 'color-interpolation-filters': 'sRGB'});
    // Every primitive stays in sRGB: a linearRGB conversion would move the map's neutral grey
    // off centre and skew the whole picture diagonally instead of bulging it evenly.
    const srgb = {'color-interpolation-filters': 'sRGB'};
    filter.appendChild(svgNode('feImage', Object.assign({href: url, x: '0', y: '0', width: String(width), height: String(height),
      preserveAspectRatio: 'none', result: 'lens'}, srgb)));
    // The neutral texel is 128/255, not exactly half; shift the source back by that sliver.
    shift = svgNode('feOffset', Object.assign({in: 'SourceGraphic', dx: '0', dy: '0', result: 'source'}, srgb));
    filter.appendChild(shift);
    displace = svgNode('feDisplacementMap', Object.assign({in: 'source', in2: 'lens', scale: '0', xChannelSelector: 'R', yChannelSelector: 'G'}, srgb));
    filter.appendChild(displace);
    svg.appendChild(filter);
    document.body.appendChild(svg);
    layer.style.filter = `url(#${id})`;
  }
  let frame = 0;
  let done;
  const finished = new Promise(resolve => { done = resolve; });
  const cleanup = () => {
    window.cancelAnimationFrame(frame);
    svg?.remove();
    layer.style.filter = '';
  };
  const startedAt = performance.now();
  const step = now => {
    const t = Math.min(1, (now - startedAt) / LOBBY_EXIT_MS);
    const scale = t * t * Math.max(width, height);
    displace?.setAttribute('scale', String(scale));
    const bias = String(scale * (128 / 255 - .5));
    shift?.setAttribute('dx', bias);
    shift?.setAttribute('dy', bias);
    const fade = Math.min(1, Math.max(0, (t - .45) / .55));
    layer.style.opacity = String(1 - fade * fade);
    if (t < 1) frame = window.requestAnimationFrame(step);
    else {
      cleanup();
      done();
    }
  };
  frame = window.requestAnimationFrame(step);
  return {
    finished,
    cancel() {
      cleanup();
      layer.style.opacity = '';
      done();
    },
  };
}

export function Textbox({onJoin, onEnteringChange, disabled, difficulty: controlledDifficulty, emblemRef, emblemSword, firstTutorial, nickname, renderSettings}) {
  const [localDifficulty] = useState(loadDifficulty);
  const difficulty = controlledDifficulty ?? localDifficulty;
  const [joining, setJoining] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const entryButton = useRef(null);

  async function join(mode, button) {
    if (joining || disabled || !button) return;
    const before = button.getBoundingClientRect().top;
    setCardEntering(button, true);
    flushSync(() => {
      onEnteringChange?.(true);
      setJoining(mode);
      setError('');
    });
    const shift = before - button.getBoundingClientRect().top;
    let flight = [];
    let labelFade;
    let exit = null;
    try {
      // Measure the landing point before translating the button away from its final position.
      flight = flySabresToButton(emblemRef?.current, button, emblemSword);
      const canAnimate = typeof button.animate === 'function' && !window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
      if (shift && canAnimate) {
        button.animate([{transform: `translateY(${shift}px)`}, {transform: 'translateY(0)'}], {duration: 220, easing: 'ease-out'});
      }
      if (flight.length) {
        labelFade = playClash(button, button.querySelector('.arena-entry-spark'), button.querySelector('.arena-entry-label'));
        // The lens exit starts the moment the sabres clash; the recoil plays on inside it.
        await new Promise(resolve => window.setTimeout(resolve, FLIGHT_MS * IMPACT_AT));
      } else await new Promise(resolve => window.setTimeout(resolve, ENTRY_HOLD_MS));
      setLoading(true);
      // The arena waits at its bent first frame until the lobby has poured out of the screen.
      holdIntro();
      exit = playLobbyExit(button);
      const tutorial = mode === 'tutorial';
      const runId = tutorial ? await makePlayer(nickname, difficulty, true) : await makePlayer(nickname, difficulty);
      await exit.finished;
      releaseIntro();
      flight.forEach(animation => animation.cancel());
      flight = [];
      labelFade?.cancel();
      setJoining(null);
      setLoading(false);
      onJoin(runId, tutorial);
      onEnteringChange?.(false);
    } catch (err) {
      exit?.cancel();
      releaseIntro();
      setError('The arena is unavailable. Please try again.');
      setCardEntering(button, false);
      onEnteringChange?.(false);
      setJoining(null);
      setLoading(false);
    } finally {
      flight.forEach(animation => animation.cancel());
      labelFade?.cancel();
    }
  }
  const settingsTutorialButton = onStart => <div className="settings-row">
    <span className="settings-label">튜토리얼</span>
    <button className="settings-option" aria-label="튜토리얼 시작"
      type="button" disabled={disabled || !!joining} onClick={() => {
        flushSync(onStart);
        join('tutorial', entryButton.current);
      }}>
      시작
    </button>
  </div>;
  if (renderSettings) return renderSettings(firstTutorial ? null : settingsTutorialButton);
  const renderEntryButton = (mode, primary) => {
    const tutorial = mode === 'tutorial';
    const busy = joining === mode;
    const label = tutorial
      ? loading && busy ? '입장 중…' : '튜토리얼 시작'
      : loading && busy ? 'ENTERING…' : disabled ? 'CONNECTING…' : 'ENTER THE ARENA';
    return <button ref={primary ? entryButton : null} className={`arena-entry-button${tutorial ? ' tutorial-entry-button' : ''}`}
      data-difficulty={tutorial ? undefined : difficulty}
      type={primary ? 'submit' : 'button'} disabled={disabled || !!joining} aria-busy={busy}
      onClick={primary ? undefined : event => join(mode, event.currentTarget)}>
      <span className="arena-entry-label">{label}</span>
      <span className="arena-entry-spark" aria-hidden="true"/>
    </button>;
  };
  return <form className="join-form" onSubmit={event => {
    event.preventDefault();
    join('arena', entryButton.current);
  }}>
      {(!firstTutorial || joining !== 'tutorial') && renderEntryButton(!firstTutorial && joining === 'tutorial' ? 'tutorial' : 'arena', true)}
      {firstTutorial && joining !== 'arena' && renderEntryButton('tutorial', false)}
      {error && <p className="join-error" role="alert">{error}</p>}
  </form>;
}
