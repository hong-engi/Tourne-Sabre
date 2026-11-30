import React, {useState} from 'react';
import {makePlayer, setAutoCast as setCanvasAutoCast} from './canvas';
import Loadout,{loadLoadout,saveLoadout,loadAutoCast,saveAutoCast,defAt} from './Loadout';
import {SLOTS} from './skills';

const adjectives=['fluffy','sleepy','tiny','brave','happy','cozy','sunny','bouncy','gentle','lucky','speedy','curious','frosty','mellow','fuzzy','golden','sneaky','clever','silly','cosmic'];
const nouns=['bunny','fox','otter','panda','tiger','badger','raven','gecko','koala','kitten','puppy','turtle','falcon','robin','hedgehog','ferret','hamster','sparrow','capybara','penguin'];
function randomNickname(){
  return adjectives[Math.floor(Math.random()*adjectives.length)]+nouns[Math.floor(Math.random()*nouns.length)];
}

const EASY_KEY='tourne-sabre-easy-mode';
function loadEasy(){try{return window.localStorage.getItem(EASY_KEY)==='1';}catch(err){return false;}}
function saveEasy(on){try{window.localStorage.setItem(EASY_KEY,on?'1':'0');}catch(err){/* private mode */}}

export function Textbox({onJoin, disabled, autoCast: controlledAutoCast, onAutoCastChange}) {
  const [name, setName] = useState('');
  const [mode, setMode] = useState('pve');
  const [easy, setEasy] = useState(loadEasy);
  const [joining, setJoining] = useState(false);
  const [error, setError] = useState('');
  // QWER skills and D/F spells, remembered between visits.
  const [loadout, setLoadout] = useState(loadLoadout);
  const [localAutoCast, setLocalAutoCast] = useState(loadAutoCast);
  const autoCast = controlledAutoCast || localAutoCast;
  function change(next) {setLoadout(next);saveLoadout(next);}
  function toggleAutoCast(code) {
    const next = {...autoCast, [code]: !autoCast[code]};
    if (onAutoCastChange) onAutoCastChange(next);
    else {
      setLocalAutoCast(next);
      saveAutoCast(next);
    }
    if (typeof setCanvasAutoCast === 'function') setCanvasAutoCast(next);
  }
  async function submit(event) {
    event.preventDefault();
    if (joining || disabled) return;
    setJoining(true);
    setError('');
    if (typeof setCanvasAutoCast === 'function') setCanvasAutoCast(autoCast);
    try {
      await makePlayer(name.trim() || randomNickname(), loadout, mode, easy);
      setJoining(false);
      onJoin();
    } catch (err) {
      setError('The arena is unavailable. Please try again.');
      setJoining(false);
    }
  }
  return <form className="join-form" onSubmit={submit}>
    <label htmlFor="player-name" className="visually-hidden">CHOOSE YOUR NAME</label>
    <input id="player-name" placeholder="CHOOSE YOUR NAME" maxLength={18} value={name} onChange={event => setName(event.target.value)} autoComplete="off" disabled={joining}/>
    <div className="mode-select" role="group" aria-label="게임 모드 선택">
      <button type="button" className={`mode-option ${mode==='pve'?'mode-selected':''}`} onClick={()=>setMode('pve')} disabled={joining}>
        <strong>PvE 솔로</strong>
        <span>혼자 플레이 · 증강 선택</span>
      </button>
      <button type="button" className={`mode-option ${mode==='pvp'?'mode-selected':''}`} onClick={()=>setMode('pvp')} disabled={joining}>
        <strong>PvP 멀티</strong>
        <span>경쟁 · 보스 쟁탈 · 증강 잠금</span>
      </button>
    </div>
    <button type="button" className={`easy-toggle${easy ? ' easy-on' : ''}`} role="switch" aria-checked={easy} disabled={joining}
      onClick={() => {setEasy(!easy); saveEasy(!easy);}}>
      <span className="easy-switch" aria-hidden="true"><span/></span>
      <strong>쫄보 모드</strong>
      <span className="easy-desc">체력 1.5배 · 적 체력 절반 · 경험치 2배 (PvE)</span>
    </button>
    <Loadout loadout={loadout} onChange={change} disabled={joining}/>
    <div className="autocast-group">
      <div className="autocast-row" role="group" aria-label="자동 시전">
        {SLOTS.map((slot, i) => {
          const def = defAt(loadout, i);
          const on = !!(autoCast && autoCast[slot.code]);
          return (
            <button
              type="button"
              key={slot.code}
              className={`autocast-toggle${slot.spell ? ' autocast-spell' : ''}${on ? ' autocast-on' : ''}`}
              aria-pressed={on}
              aria-label={`${slot.key} ${def ? def.name : slot.key} 자동 시전`}
              disabled={joining}
              onClick={() => toggleAutoCast(slot.code)}
            >
              {on ? '자동' : '수동'}
            </button>
          );
        })}
      </div>
    </div>
    <button type="submit" disabled={disabled || joining}>{joining ? 'ENTERING…' : disabled ? 'CONNECTING…' : 'ENTER THE ARENA'}<span aria-hidden="true">↗</span></button>
    {error && <p className="join-error" role="alert">{error}</p>}
  </form>;
}
