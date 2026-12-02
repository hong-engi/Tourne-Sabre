import React from 'react';
const rules=require('./gameRules');

export const SKILL_STAR_SLOTS=4;
const STAR='M3 0h1v1H3zM2 1h3v1H2zM0 2h7v1H0zM1 3h5v1H1zM2 4h3v1H2zM1 5h2v1H1zM4 5h2v1H4zM1 6h1v1H1zM5 6h1v1H5z';

export const skillMastered=used=>used>=rules.SKILL_UPGRADE_MAX;

// The last upgrade has no slot of its own: it turns the full row gold.
export default function SkillStars({used=0,next=false,className=''}){
  const mastered=skillMastered(used),filled=Math.min(used,SKILL_STAR_SLOTS);
  const masterNext=next&&!mastered&&used+1>=rules.SKILL_UPGRADE_MAX;
  const label=mastered?'마스터':`강화 ${filled}/${SKILL_STAR_SLOTS}`;
  return <span className={`skill-stars${mastered?' skill-stars-mastered':''}${masterNext?' skill-stars-master-next':''} ${className}`} role="img" aria-label={label}>
    {Array.from({length:SKILL_STAR_SLOTS},(_,i)=><svg key={i} className={`skill-star${i<filled?' on':''}${next&&!masterNext&&i===filled?' next':''}`} viewBox="0 0 7 7" shapeRendering="crispEdges" aria-hidden="true">
      <path d={STAR}/>
    </svg>)}
  </span>;
}
