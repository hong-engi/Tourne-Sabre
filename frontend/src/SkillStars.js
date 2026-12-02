import React from 'react';
const rules=require('./gameRules');

export const SKILL_GEM_SLOTS=4;
const GEM='M2 0h1v1h1v1h1v1H4v1H3v1H2V4H1V3H0V2h1V1h1z';
const STAR='M3 0h1v1H3zM2 1h3v1H2zM0 2h7v1H0zM1 3h5v1H1zM2 4h3v1H2zM1 5h2v1H1zM4 5h2v1H4zM1 6h1v1H1zM5 6h1v1H5z';

export const skillMastered=used=>used>=rules.SKILL_UPGRADE_MAX;

// Four gems track upgrades; the last upgrade replaces them with one gold star.
export default function SkillStars({used=0,next=false,className=''}){
  if(skillMastered(used))return <span className={`skill-stars skill-stars-mastered ${className}`} role="img" aria-label="마스터">
    <svg className="skill-master-star" viewBox="0 0 7 7" shapeRendering="crispEdges" aria-hidden="true"><path d={STAR}/></svg>
  </span>;
  const filled=Math.min(used,SKILL_GEM_SLOTS),masterNext=next&&used+1>=rules.SKILL_UPGRADE_MAX;
  return <span className={`skill-stars ${className}`} role="img" aria-label={`강화 ${filled}/${SKILL_GEM_SLOTS}`}>
    {Array.from({length:SKILL_GEM_SLOTS},(_,i)=><svg key={i} className={`upgrade-gem${i<filled?' on':''}${next&&!masterNext&&i===filled?' next':''}`} viewBox="0 0 5 5" shapeRendering="crispEdges" aria-hidden="true">
      <path d={GEM}/>{i<filled&&<rect className="gem-hi" x="1" y="2" width="1" height="1"/>}
    </svg>)}
  </span>;
}
