import React, {useEffect, useRef, useState} from 'react';
import {ENEMY_NAMES} from './enemyNames';

const ARRIVAL_MS=5000;

const clock=ms=>{
  const s=Math.ceil(Math.max(0,ms)/1000);
  return `${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`;
};
const counted=types=>{
  const tally=new Map();
  for (const t of types) tally.set(t,(tally.get(t)||0)+1);
  return [...tally].map(([t,n])=>`${ENEMY_NAMES[t]||t}${n>1?` ×${n}`:''}`).join(' · ');
};
const arrivals=next=>[
  next.boss&&{kind:'boss',label:'보스',text:counted([next.boss])},
  next.elites&&{kind:'elite',label:'정예',text:counted(next.elites)},
  next.types&&{kind:'new',label:'신규',text:counted(next.types)},
].filter(Boolean);

export default function ThreatHud({threat}){
  const timed=Number.isFinite(threat.nextIn);
  const seen=useRef({level:threat.level,next:threat.next});
  const [arrived,setArrived]=useState(null);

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

  return <section className="threat-hud" aria-label="위협도" title="전투 시간이 흐르면 위협도가 오르고 적이 강해집니다.">
    <div className="threat-head">
      <span className="threat-level">위협도 {threat.level}</span>
      {timed&&<span className="threat-timer" aria-label="다음 위협도까지">{clock(threat.nextIn)}</span>}
    </div>
    {arrived&&<ul key={arrived.level} className="threat-arrived" aria-live="polite" aria-label={`위협도 ${arrived.level} 등장`}>
      {arrived.rows.map(r=><li key={r.kind} className={`threat-arrived-${r.kind}`}><span className="threat-arrived-tag">{r.label}</span><span className="threat-arrived-names">{r.text}</span></li>)}
    </ul>}
  </section>;
}
