import React from 'react';

// Pixel pips for charge skills: one square per charge, lit when stored. The
// next charge fills from the bottom while it recharges.
export default function ChargePips({charges,maxCharges,rechargeRemaining,cooldown,className=''}){
  const max=Math.max(1,maxCharges||2),have=Math.max(0,Math.min(max,charges||0));
  const fill=have<max&&rechargeRemaining>0&&cooldown>0?Math.max(0,Math.min(1,1-rechargeRemaining/cooldown)):0;
  return <span className={`charge-pips${max>4?' charge-pips-many':''}${className?` ${className}`:''}`} aria-hidden="true" data-charges={have} data-max={max}>
    {Array.from({length:max},(_,i)=><span key={i} className={`charge-pip${i<have?' charge-pip-full':''}`}>
      {i===have&&fill>0&&<span className="charge-pip-fill" style={{height:`${Math.round(fill*100)}%`}}/>}
    </span>)}
  </span>;
}
