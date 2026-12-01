import React from 'react';
import SkillIcon from './SkillIcon';
import SkillTooltip from './SkillTooltip';
import ChargePips from './ChargePips';
const rules=require('./gameRules');
const abilityDescription=id=>{
  const spec=[...rules.SKILLS,...rules.SPELLS].find(item=>item.id===id)||rules.specFor(id,[]);
  return (spec&&spec.description)||'';
};

// Display state shared by the desktop bar and the touch pad.
export function slotView(spec,paused){
  const remaining=spec.remaining||0,active=!!spec.active,locked=!!spec.locked;
  const charged=spec.charges!==undefined;
  const state=paused||locked?'paused':active?'active':remaining>0?'cooldown':'ready';
  const recharge=spec.rechargeRemaining||0,cooldown=spec.cooldown,duration=spec.duration,activeRemaining=spec.activeRemaining||0;
  const charging=charged&&spec.charges<(spec.maxCharges||2)&&recharge>0;
  const progress=state==='active'?Math.max(0,Math.min(1,activeRemaining/(duration||1))):state==='cooldown'?1-remaining/cooldown:charged&&recharge>0?1-recharge/cooldown:1;
  const timer=state==='active'?`${(activeRemaining/1000).toFixed(1)}s`:state==='cooldown'?`${(remaining/1000).toFixed(1)}`:null;
  const blocked=paused||locked||remaining>0||(spec.id==='thrust'&&active);
  return {state,charged,charging,progress,timer,blocked,recharge,cooldown,remaining,active};
}

// Skills are auto-cast, so they are shown but never pressed. Spells keep
// their D/F buttons and a toggle that hands them to auto-cast too.
export default function SkillBar({skills,onActivate,paused,autoCast,onToggleAuto}){
  const list=skills||[];
  const main=list.filter(s=>!s.spell),spells=list.filter(s=>s.spell);
  return <section className="skill-bar" aria-label="전투 스킬">
    {main.map(spec=>{
      const v=slotView(spec,paused),tooltipId=`skill-tooltip-${spec.code}`;
      const label=v.state==='paused'?'일시 정지':v.state==='active'?'발동 중':v.state==='cooldown'?'재사용 대기':'자동 시전 대기';
      return <div key={spec.code} className={`skill-slot skill-${v.state} skill-auto-only`} data-state={v.state} role="group" tabIndex={0} aria-label={`${spec.name} (자동 시전)`} aria-describedby={`skill-status-${spec.code} ${tooltipId}`}>
        <span className="skill-visual" aria-hidden="true"><SkillIcon id={spec.icon||spec.id} code={spec.code}/>{v.state==='cooldown'&&<span className="skill-cooldown-count">{v.timer}</span>}</span>
        <span className="skill-name">{spec.name}</span>
        <span id={`skill-status-${spec.code}`} className="skill-state-label">{label}</span>
        <SkillTooltip id={tooltipId} description={spec.description||abilityDescription(spec.id)} cooldown={v.cooldown}/>
        <span className="skill-detail">{v.state==='active'?v.timer:v.state==='cooldown'?'초':' '}</span>
        {(v.active||v.remaining>0)&&<span className="skill-timer-track" aria-hidden="true"><span style={{width:`${Math.max(0,Math.min(1,v.progress))*100}%`}}/></span>}
      </div>;
    })}
    {spells.map(spec=>{
      const v=slotView(spec,paused),tooltipId=`skill-tooltip-${spec.code}`;
      const isAuto=Boolean(autoCast&&autoCast[spec.code]);
      const label=v.state==='paused'?'일시 정지':v.state==='active'?'발동 중':v.state==='cooldown'?(v.charged?'충전 중':'재사용 대기'):v.charging?'준비 완료 · 충전 중':'준비 완료';
      return <span key={spec.code} className="skill-slot-wrap skill-spell-wrap">
        <button className={`skill-slot skill-${v.state}${v.charging?' skill-charging':''} skill-spell${isAuto?' skill-autocast':''}`} data-state={v.state} data-charging={v.charging?'true':'false'} onClick={()=>onActivate(spec.code)} disabled={v.blocked} aria-label={`${spec.key} ${spec.name}`} aria-describedby={`skill-status-${spec.code} ${tooltipId}`}>
          <kbd>{spec.key}</kbd>
          <span className="skill-visual" aria-hidden="true"><SkillIcon id={spec.icon||spec.id} code={spec.code}/>{v.state==='cooldown'&&<span className="skill-cooldown-count">{v.timer}</span>}</span>
          {v.charged&&<ChargePips charges={spec.charges} maxCharges={spec.maxCharges} rechargeRemaining={v.recharge} cooldown={v.cooldown}/>}
          <span className="skill-name">{spec.name}</span>
          <span id={`skill-status-${spec.code}`} className="skill-state-label">{label}</span>
          <SkillTooltip id={tooltipId} description={spec.description||abilityDescription(spec.id)} cooldown={v.cooldown}/>
          <span className="skill-detail">{v.state==='active'?v.timer:v.state==='cooldown'?'초':' '}</span>
          {(v.active||v.remaining>0||v.charging)&&<span className="skill-timer-track" aria-hidden="true"><span style={{width:`${Math.max(0,Math.min(1,v.progress))*100}%`}}/></span>}
        </button>
        {onToggleAuto&&<button type="button" className={`skill-auto-toggle${isAuto?' skill-auto-toggle-on':''}`} aria-pressed={isAuto} aria-label={`${spec.name} 자동 시전`} title={isAuto?'자동 시전 끄기':'자동 시전 켜기'} onClick={()=>onToggleAuto(spec.code)}>{isAuto?'자동':'수동'}</button>}
      </span>;
    })}
  </section>;
}
