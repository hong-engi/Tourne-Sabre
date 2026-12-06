import React, {useRef, useState} from 'react';
import {flushSync} from 'react-dom';
import {makePlayer} from './canvas';

const adjectives=['fluffy','sleepy','tiny','brave','happy','cozy','sunny','bouncy','gentle','lucky','speedy','curious','frosty','mellow','fuzzy','golden','sneaky','clever','silly','cosmic'];
const nouns=['bunny','fox','otter','panda','tiger','badger','raven','gecko','koala','kitten','puppy','turtle','falcon','robin','hedgehog','ferret','hamster','sparrow','capybara','penguin'];
function randomNickname(){
  return adjectives[Math.floor(Math.random()*adjectives.length)]+nouns[Math.floor(Math.random()*nouns.length)];
}

const {normalizeDifficulty} = require('./gameRules');
const DIFFICULTY_KEY='tourne-sabre-difficulty';
const HARD_KEY='tourne-sabre-hard-mode';
const NICKNAME_KEY = 'tourne-sabre-nickname';
const ENTRY_HOLD_MS = 500;
const FLIGHT_MS = 760;
const IMPACT_AT = 0.66;
const CLASH_SCALE = 2;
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

function loadNickname() {
  try { return window.localStorage.getItem(NICKNAME_KEY) ?? ''; } catch { return ''; }
}

function flySabresToButton(emblem, button) {
  if (!emblem?.offsetHeight || typeof button?.animate !== 'function'
    || window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches) return [];
  const {left, top, width, height} = button.getBoundingClientRect();
  const targetX = left + width / 2;
  const targetY = top + height / 2;
  const pose = (x, y, angle, scale = 1) => `translate(${x}px, ${y}px) rotate(${angle}deg) scale(${scale})`;
  return Array.from(emblem.children, (sabre, index) => {
    const direction = index === 0 ? 1 : -1;
    const bounds = sabre.getBoundingClientRect();
    const x = targetX - (bounds.left + bounds.width / 2);
    const y = targetY - (bounds.top + bounds.height / 2);
    return sabre.animate([
      {transform: pose(0, 0, direction * 45), offset: 0, easing: 'ease-out'},
      {transform: pose(-direction * 120, -14, -direction * 20, 1.4), offset: 0.32, easing: 'ease-in'},
      {transform: pose(x, y, direction * 45, CLASH_SCALE), offset: IMPACT_AT, easing: 'ease-out'},
      {transform: pose(x - direction * 16, y - 8, direction * 26, CLASH_SCALE), offset: 0.78, easing: 'ease-in-out'},
      {transform: pose(x, y, direction * 45, CLASH_SCALE), offset: 1},
    ], {duration: FLIGHT_MS, fill: 'forwards'});
  });
}

function setCardEntering(button, on) {
  const card = button?.closest?.('.lobby-card');
  if (!card) return;
  card.style.minHeight = on ? `${card.offsetHeight}px` : '';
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

export function Textbox({onJoin, disabled, difficulty: controlledDifficulty, emblemRef, firstTutorial, settingsButton, renderSettings}) {
  const [name, setName] = useState(loadNickname);
  const [localDifficulty] = useState(loadDifficulty);
  const difficulty = controlledDifficulty ?? localDifficulty;
  const [joining, setJoining] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const entryButton = useRef(null);

  function changeName(event) {
    const nextName = event.target.value;
    setName(nextName);
    try { window.localStorage.setItem(NICKNAME_KEY, nextName); } catch { /* private mode */ }
  }

  async function join(mode, button) {
    if (joining || disabled || !button) return;
    const before = button.getBoundingClientRect().top;
    setCardEntering(button, true);
    flushSync(() => {
      setJoining(mode);
      setError('');
    });
    const shift = before - button.getBoundingClientRect().top;
    let flight = [];
    let labelFade;
    try {
      // Measure the landing point before translating the button away from its final position.
      flight = flySabresToButton(emblemRef?.current, button);
      const canAnimate = typeof button.animate === 'function' && !window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
      if (shift && canAnimate) {
        button.animate([{transform: `translateY(${shift}px)`}, {transform: 'translateY(0)'}], {duration: 220, easing: 'ease-out'});
      }
      if (flight.length) {
        labelFade = playClash(button, button.querySelector('.arena-entry-spark'), button.querySelector('.arena-entry-label'));
        await Promise.allSettled(flight.map(animation => animation.finished));
      }
      await new Promise(resolve => window.setTimeout(resolve, ENTRY_HOLD_MS));
      flight.forEach(animation => animation.cancel());
      flight = [];
      labelFade?.cancel();
      setLoading(true);
      const nameToUse = name.trim() || randomNickname();
      const tutorial = mode === 'tutorial';
      const runId = tutorial ? await makePlayer(nameToUse, difficulty, true) : await makePlayer(nameToUse, difficulty);
      setJoining(null);
      setLoading(false);
      onJoin(runId, tutorial);
    } catch (err) {
      setError('The arena is unavailable. Please try again.');
      setCardEntering(button, false);
      setJoining(null);
      setLoading(false);
    } finally {
      flight.forEach(animation => animation.cancel());
      labelFade?.cancel();
    }
  }
  const settingsTutorialButton = onStart => <button className="settings-option tutorial-entry-button"
    type="button" disabled={disabled || !!joining} onClick={() => {
      flushSync(onStart);
      join('tutorial', entryButton.current);
    }}>
    튜토리얼 시작
  </button>;
  if (renderSettings) return renderSettings(firstTutorial ? null : settingsTutorialButton);
  const renderEntryButton = (mode, primary) => {
    const tutorial = mode === 'tutorial';
    const busy = joining === mode;
    const label = tutorial
      ? loading && busy ? '입장 중…' : '튜토리얼 시작'
      : loading && busy ? 'ENTERING…' : disabled ? 'CONNECTING…' : 'ENTER THE ARENA';
    return <button ref={primary ? entryButton : null} className={`arena-entry-button${tutorial ? ' tutorial-entry-button' : ''}`}
      type={primary ? 'submit' : 'button'} disabled={disabled || !!joining} aria-busy={busy}
      onClick={primary ? undefined : event => join(mode, event.currentTarget)}>
      <span className="arena-entry-label">{label}</span>
      <span className="arena-entry-spark" aria-hidden="true"/>
    </button>;
  };
  return <>
    {!joining && settingsButton}
    <form className="join-form" onSubmit={event => {
      event.preventDefault();
      join('arena', entryButton.current);
    }}>
      {!joining && <>
        <label htmlFor="player-name" className="visually-hidden">CHOOSE YOUR NAME</label>
        <input id="player-name" placeholder="CHOOSE YOUR NAME" maxLength={18} value={name} onChange={changeName} autoComplete="off"/>
      </>}
      {(!firstTutorial || joining !== 'tutorial') && renderEntryButton(!firstTutorial && joining === 'tutorial' ? 'tutorial' : 'arena', true)}
      {firstTutorial && joining !== 'arena' && renderEntryButton('tutorial', false)}
      {error && <p className="join-error" role="alert">{error}</p>}
    </form>
  </>;
}
