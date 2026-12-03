import React, {useEffect, useRef, useState} from 'react';
import {ENEMY_NAMES, ENEMY_SUMMARY} from './enemyNames';

const ARRIVAL_MS=5000;

const clock=ms=>{
  const s=Math.ceil(Math.max(0,ms)/1000);
  return `${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`;
};
const enemyCounts=types=>{
  const tally=new Map();
  for (const t of types) tally.set(t,(tally.get(t)||0)+1);
  return [...tally];
};
const enemyLabel=(type,count=1)=>`${ENEMY_NAMES[type]||type}${count>1?` ×${count}`:''}`;
const counted=types=>enemyCounts(types).map(([type,count])=>enemyLabel(type,count)).join(' · ');
const arrivals=next=>[
  next.boss&&{kind:'boss',label:'보스',text:counted([next.boss])},
  next.elites&&{kind:'elite',label:'정예',text:counted(next.elites)},
  next.types&&{kind:'new',label:'신규',text:counted(next.types)},
].filter(Boolean);

export default function ThreatHud({threat,touch=false}){
  const timed=Number.isFinite(threat.nextIn);
  const seen=useRef({level:threat.level,next:threat.next});
  const hudRef=useRef(null);
  const triggerRef=useRef(null);
  const [arrived,setArrived]=useState(null);
  const [open,setOpen]=useState(false);
  const [hovered,setHovered]=useState(null);
  const [selected,setSelected]=useState(null);

  const close=()=>{
    setOpen(false);
    setHovered(null);
    setSelected(null);
  };

  // The server only previews the coming step, so the step that just began is the preview held before the level rose.
  useEffect(()=>{
    const prev=seen.current;
    if (threat.level>prev.level) {
      const rows=arrivals(prev.next||{});
      setArrived(rows.length?{level:threat.level,rows}:null);
    }
    seen.current={level:threat.level,next:threat.next};
  },[threat.level,threat.next]);

  useEffect(()=>{
    if (!arrived) return undefined;
    const id=setTimeout(()=>setArrived(null),ARRIVAL_MS);
    return ()=>clearTimeout(id);
  },[arrived]);

  useEffect(()=>{
    if (!open) return undefined;
    const dismissOutside=event=>{
      if (!hudRef.current?.contains(event.target)) close();
    };
    const dismissEscape=event=>{
      if (event.key!=='Escape'||event.repeat) return;
      event.preventDefault();
      close();
      triggerRef.current?.focus();
    };
    document.addEventListener('pointerdown',dismissOutside,true);
    document.addEventListener('keydown',dismissEscape,true);
    return ()=>{
      document.removeEventListener('pointerdown',dismissOutside,true);
      document.removeEventListener('keydown',dismissEscape,true);
    };
  },[open]);

  const roster=threat.roster;
  const groups=[
    {label:'보스',types:roster?.boss?[roster.boss]:[]},
    {label:'정예',types:roster?.elites||[]},
    {label:'일반',types:roster?.types||[]},
    {label:'소환',types:roster?.summons||[]},
  ].filter(group=>group.types.length);
  const activeEnemy=[hovered,selected].find(type=>groups.some(group=>group.types.includes(type)));

  return <section ref={hudRef} className="threat-hud" aria-label="위협도">
    <button ref={triggerRef} type="button" className="threat-head" aria-expanded={open}
      aria-controls="threat-roster" title="출현 적 목록" onClick={()=>open?close():setOpen(true)}>
      <span className="threat-level">위협도 {threat.level}</span>
      {timed&&<span className="threat-timer" aria-label="다음 위협도까지">{clock(threat.nextIn)}</span>}
      <span className="threat-chevron" aria-hidden="true"/>
    </button>
    {open&&<section id="threat-roster" className="threat-roster" aria-labelledby="threat-roster-title"
      onPointerLeave={()=>setHovered(null)}>
      <header className="threat-roster-head">
        <h2 id="threat-roster-title">위협도 {threat.level} 출현 적</h2>
        <button type="button" aria-label="출현 적 목록 닫기" onClick={()=>{close();triggerRef.current?.focus();}}>×</button>
      </header>
      <div className="threat-roster-list">
        {!groups.length&&<p>{roster?'출현 적이 없습니다.':'출현 목록을 불러오는 중입니다.'}</p>}
        {groups.map(({label,types})=><section key={label}>
          <h3>{label}</h3>
          <ul>{enemyCounts(types).map(([type,count])=><li key={type}>
            <button type="button" aria-expanded={type===activeEnemy} aria-controls="threat-enemy-info"
              onPointerEnter={event=>{if (!touch&&event.pointerType==='mouse') setHovered(type);}}
              onFocus={()=>{if (!touch) setHovered(type);}}
              onClick={()=>{setHovered(null);setSelected(previous=>previous===type?null:type);}}>
              {enemyLabel(type,count)}
            </button>
          </li>)}</ul>
        </section>)}
      </div>
      {activeEnemy&&<div id="threat-enemy-info" className="threat-enemy-info" aria-live="polite">
        <strong>{enemyLabel(activeEnemy)}</strong>
        <p>{ENEMY_SUMMARY[activeEnemy]||'등록된 설명이 없습니다.'}</p>
      </div>}
    </section>}
    {arrived&&!open&&<ul key={arrived.level} className="threat-arrived" aria-live="polite" aria-label={`위협도 ${arrived.level} 등장`}>
      {arrived.rows.map(r=><li key={r.kind} className={`threat-arrived-${r.kind}`}><span className="threat-arrived-tag">{r.label}</span><span className="threat-arrived-names">{r.text}</span></li>)}
    </ul>}
  </section>;
}
