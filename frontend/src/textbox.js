import React, {useRef, useState} from 'react';
import {makePlayer} from './canvas';

const adjectives=['fluffy','sleepy','tiny','brave','happy','cozy','sunny','bouncy','gentle','lucky','speedy','curious','frosty','mellow','fuzzy','golden','sneaky','clever','silly','cosmic'];
const nouns=['bunny','fox','otter','panda','tiger','badger','raven','gecko','koala','kitten','puppy','turtle','falcon','robin','hedgehog','ferret','hamster','sparrow','capybara','penguin'];
function randomNickname(){
  return adjectives[Math.floor(Math.random()*adjectives.length)]+nouns[Math.floor(Math.random()*nouns.length)];
}

const EASY_KEY='tourne-sabre-easy-mode';
const ENTRY_HOLD_MS = 500;
const FLIGHT_MS = 760;
const IMPACT_AT = 0.66;
const CLASH_SCALE = 2;
export function loadEasy(){try{return window.localStorage.getItem(EASY_KEY)==='1';}catch(err){return false;}}
export function saveEasy(on){try{window.localStorage.setItem(EASY_KEY,on?'1':'0');}catch(err){/* private mode */}}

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
    // Both sprite centres meet on the button, so the blades cross mid-length in an X.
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

function playClash(button, spark) {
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
}

export function Textbox({onJoin, disabled, easy: controlledEasy, emblemRef}) {
  const [name, setName] = useState('');
  const [localEasy] = useState(loadEasy);
  const easy = controlledEasy !== undefined ? controlledEasy : localEasy;
  const [joining, setJoining] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const entryButton = useRef(null);
  const clashSpark = useRef(null);
  async function submit(event) {
    event.preventDefault();
    if (joining || disabled) return;
    setJoining(true);
    setError('');
    let flight = [];
    try {
      flight = flySabresToButton(emblemRef?.current, entryButton.current);
      if (flight.length) {
        playClash(entryButton.current, clashSpark.current);
        await Promise.allSettled(flight.map(animation => animation.finished));
      }
      await new Promise(resolve => window.setTimeout(resolve, ENTRY_HOLD_MS));
      setLoading(true);
      const runId = await makePlayer(name.trim() || randomNickname(), easy);
      setJoining(false);
      setLoading(false);
      onJoin(runId);
    } catch (err) {
      setError('The arena is unavailable. Please try again.');
      setJoining(false);
      setLoading(false);
    } finally {
      flight.forEach(animation => animation.cancel());
    }
  }
  return <form className="join-form" onSubmit={submit}>
    <label htmlFor="player-name" className="visually-hidden">CHOOSE YOUR NAME</label>
    <input id="player-name" placeholder="CHOOSE YOUR NAME" maxLength={18} value={name} onChange={event => setName(event.target.value)} autoComplete="off" disabled={joining}/>
    <button ref={entryButton} className="arena-entry-button" type="submit" disabled={disabled || joining} aria-busy={joining}>
      {loading ? 'ENTERING…' : disabled ? 'CONNECTING…' : 'ENTER THE ARENA'}
      <span ref={clashSpark} className="arena-entry-spark" aria-hidden="true"/>
    </button>
    {error && <p className="join-error" role="alert">{error}</p>}
  </form>;
}
