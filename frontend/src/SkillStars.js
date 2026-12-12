import React from 'react';
const rules=require('./gameRules');

export const SKILL_GEM_SLOTS=rules.SKILL_UPGRADE_MAX;
const GEM='M2 0h1v1h1v1h1v1H4v1H3v1H2V4H1V3H0V2h1V1h1z';

export function UpgradeGems({filled=0,total=1,className='',animateLatest=false}){
  return <span className={`skill-stars ${className}`} role="img" aria-label={`강화 ${filled}/${total}`}>
    {Array.from({length:total},(_,i)=><svg key={i} className={`upgrade-gem${i<filled?' on':''}${animateLatest&&i===filled-1?' is-set':''}`} viewBox="0 0 5 5" shapeRendering="crispEdges" aria-hidden="true">
      <path d={GEM}/>{i<filled&&<rect className="gem-hi" x="1" y="2" width="1" height="1"/>}
    </svg>)}
  </span>;
}

export const skillMastered=(used,max=rules.SKILL_UPGRADE_MAX)=>used>=max;

// Keep all upgrade gem slots; the last slot glows gold when mastered.
export default function SkillStars({used=0,next=false,max=rules.SKILL_UPGRADE_MAX,className=''}){
  const mastered=skillMastered(used,max),masterNext=next&&skillMastered(used+1,max);
  const gemSlots=Math.max(1,max);
  const filled=Math.min(used,gemSlots);
  const label=mastered?'마스터':masterNext?'선택 시 마스터':`강화 ${filled}/${gemSlots}`;
  return <span className={`skill-stars${mastered?' skill-stars-mastered':masterNext?' skill-stars-master-next':''} ${className}`} role="img" aria-label={label}>
    {Array.from({length:gemSlots},(_,i)=>{
      const isLast=i===gemSlots-1;
      const isOn=i<filled;
      const isNext=next&&i===filled;
      return <svg key={i} className={`upgrade-gem${isOn?' on':''}${isNext?' next':''}${isLast?' last':''}`} viewBox="0 0 5 5" shapeRendering="crispEdges" aria-hidden="true">
        <path d={GEM}/>{isOn&&<rect className="gem-hi" x="1" y="2" width="1" height="1"/>}
      </svg>;
    })}
  </span>;
}
