import React from 'react';
import {SKILLS} from './skills';
import SkillIcon from './SkillIcon';
import SkillTooltip from './SkillTooltip';
import ChargePips from './ChargePips';
const rules=require('./gameRules');
const abilityDescription=id=>{
  const spec=[...rules.SKILLS,...rules.SPELLS].find(item=>item.id===id)||rules.specFor(id,[]);
  return (spec&&spec.description)||'';
};

export default function SkillBar({skills,onActivate,paused,autoCast}){
  const list=skills&&skills.length?skills:SKILLS;
  return <section className="skill-bar" aria-label="전투 스킬">{list.map(spec=>{
    const skill=skills && skills.find(s=>s.code===spec.code);
    const remaining=skill?skill.remaining:0;
    const active=skill && skill.active;
    const charged=Boolean(skill && skill.charges!==undefined);
    const locked=Boolean(skill&&skill.locked);
    const state=paused||locked?'paused':active?'active':remaining>0?'cooldown':'ready';
    const charging=charged && skill.charges<(skill.maxCharges||2) && skill.rechargeRemaining>0;
    const label=locked&&!paused?'부메랑 회수 대기':state==='paused'?'일시 정지':state==='active'?'발동 중':state==='cooldown'?(charged?'충전 중':'재사용 대기'):charging?'준비 완료 · 충전 중':'준비 완료';
    const cooldown=skill?skill.cooldown:spec.cooldown;
    const duration=skill?skill.duration:spec.duration;
    const activeRemaining=skill?skill.activeRemaining:0;
    const recharge=skill?skill.rechargeRemaining:0;
    const progress=state==='active'?Math.max(0,Math.min(1,activeRemaining/(duration||1))):state==='cooldown'?1-remaining/cooldown:charged && recharge>0?1-recharge/cooldown:1;
    const blocked=paused||locked||remaining>0||((spec.id||spec.icon)==='thrust' && active);
    const timer=state==='active'?`${(activeRemaining/1000).toFixed(1)}s`:state==='cooldown'?`${(remaining/1000).toFixed(1)}`:null;
    const isAuto=Boolean(autoCast&&autoCast[spec.code]);
    const description=(skill&&skill.description)||spec.description||abilityDescription(spec.id);
    const tooltipId=`skill-tooltip-${spec.code}`;
    return <button key={spec.code} className={`skill-slot skill-${state}${charging?' skill-charging':''}${spec.spell?' skill-spell':''}${isAuto?' skill-autocast':''}`} data-state={state} data-charging={charging?'true':'false'} onClick={()=>onActivate(spec.code)} disabled={blocked} aria-label={`${spec.key} ${spec.name}`} aria-describedby={`skill-status-${spec.code} ${tooltipId}`}>
      <kbd>{spec.key}</kbd>
      {isAuto && <span className="skill-auto-badge">자동</span>}
      <span className="skill-visual" aria-hidden="true"><SkillIcon id={spec.icon||spec.id} code={spec.code}/>{state==='cooldown'&&<span className="skill-cooldown-count">{timer}</span>}</span>
      {charged && <ChargePips charges={skill.charges} maxCharges={skill.maxCharges} rechargeRemaining={recharge} cooldown={cooldown}/>}
      <span className="skill-name">{spec.name}</span>
      <span id={`skill-status-${spec.code}`} className="skill-state-label">{label}</span>
      <SkillTooltip id={tooltipId} description={description} cooldown={cooldown}/>
      <span className="skill-detail">{state==='active'?timer:skill && skill.charges!==undefined?`${skill.charges} / ${skill.maxCharges||2}회${charging?` · ${(recharge/1000).toFixed(1)}s`:''}`:state==='cooldown'?'초':' '}</span>
      {(active||remaining>0||charging) && <span className="skill-timer-track" aria-hidden="true"><span style={{width:`${Math.max(0,Math.min(1,progress))*100}%`}}/></span>}
    </button>;
  })}</section>;
}
