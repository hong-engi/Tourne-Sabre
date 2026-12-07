import React, { useEffect, useRef } from 'react';
const rules=require('./gameRules');

export const SKILL_GEM_SLOTS=4;
const GEM='M2 0h1v1h1v1h1v1H4v1H3v1H2V4H1V3H0V2h1V1h1z';
const STAR='M3 0h1v1H3zM2 1h3v1H2zM0 2h7v1H0zM1 3h5v1H1zM2 4h3v1H2zM1 5h2v1H1zM4 5h2v1H4zM1 6h1v1H1zM5 6h1v1H5z';

// 마운트된 채로 filled가 늘면 새로 켜진 보석만 박히는 애니메이션을 한 번 재생한다.
export function UpgradeGems({filled=0,total=1,className=''}){
  const prevRef=useRef(filled);
  const from=prevRef.current;
  useEffect(()=>{prevRef.current=filled;},[filled]);
  return <span className={`skill-stars ${className}`} role="img" aria-label={`강화 ${filled}/${total}`}>
    {Array.from({length:total},(_,i)=><svg key={i} className={`upgrade-gem${i<filled?' on':''}${i>=from&&i<filled?' is-set':''}`} viewBox="0 0 5 5" shapeRendering="crispEdges" aria-hidden="true">
      <path d={GEM}/>{i<filled&&<rect className="gem-hi" x="1" y="2" width="1" height="1"/>}
    </svg>)}
  </span>;
}

export const skillMastered=(used,max=rules.SKILL_UPGRADE_MAX)=>used>=max;

// Gems track upgrades; the last upgrade replaces them with one gold star.
export default function SkillStars({used=0,next=false,max=rules.SKILL_UPGRADE_MAX,className=''}){
  const mastered=skillMastered(used,max),masterNext=next&&skillMastered(used+1,max);
  if(mastered||masterNext)return <span className={`skill-stars ${mastered?'skill-stars-mastered':'skill-stars-master-next'} ${className}`} role="img" aria-label={mastered?'마스터':'선택 시 마스터'}>
    <svg className="skill-master-star" viewBox="0 0 7 7" shapeRendering="crispEdges" aria-hidden="true"><path d={STAR}/></svg>
  </span>;
  const gemSlots=Math.max(1,max-1);
  const filled=Math.min(used,gemSlots);
  return <span className={`skill-stars ${className}`} role="img" aria-label={`강화 ${filled}/${gemSlots}`}>
    {Array.from({length:gemSlots},(_,i)=><svg key={i} className={`upgrade-gem${i<filled?' on':''}${next&&i===filled?' next':''}`} viewBox="0 0 5 5" shapeRendering="crispEdges" aria-hidden="true">
      <path d={GEM}/>{i<filled&&<rect className="gem-hi" x="1" y="2" width="1" height="1"/>}
    </svg>)}
  </span>;
}
