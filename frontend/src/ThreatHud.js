import React from 'react';
import {ENEMY_NAMES} from './enemyNames';

const clock=ms=>{
  const s=Math.ceil(Math.max(0,ms)/1000);
  return `${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`;
};
const counted=types=>{
  const tally=new Map();
  for (const t of types) tally.set(t,(tally.get(t)||0)+1);
  return [...tally].map(([t,n])=>`${ENEMY_NAMES[t]||t}${n>1?` ×${n}`:''}`).join(' · ');
};

export default function ThreatHud({threat}){
  const next=threat.next||{},timed=Number.isFinite(threat.nextIn);
  const rows=[
    next.boss&&{kind:'boss',label:'보스',text:counted([next.boss])},
    next.elites&&{kind:'elite',label:'정예',text:counted(next.elites)},
    next.types&&{kind:'new',label:'신규',text:counted(next.types)},
  ].filter(Boolean);
  return <section className="threat-hud" aria-label="위협도" title="전투 시간이 흐르면 위협도가 오르고 적이 강해집니다.">
    <div className="threat-head">
      <span className="threat-level">위협도 {threat.level}</span>
      {timed&&<span className="threat-timer">→ {threat.level+1} <b>{clock(threat.nextIn)}</b></span>}
    </div>
    {timed&&<ul className="threat-next" aria-label={`위협도 ${threat.level+1}에 등장`}>
      {rows.length?rows.map(r=><li key={r.kind} className={`threat-next-${r.kind}`}><span className="threat-next-tag">{r.label}</span><span className="threat-next-names">{r.text}</span></li>)
        :<li className="threat-next-none"><span className="threat-next-names">적 강화</span></li>}
    </ul>}
  </section>;
}
