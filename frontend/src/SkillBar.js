import React from 'react';
import SkillIcon from './SkillIcon';
import SkillTooltip from './SkillTooltip';
import ChargePips from './ChargePips';
import SkillStars,{skillMastered} from './SkillStars';
import toyBox from './assets/pixel/effects/223-toy-box.png';
import gamblerDice from './assets/pixel/effects/222-gambler-dice.png';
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

const BONUS_GLYPHS={
  toy:'★',dice:'◈',glitch:'⚡',error:'!',fever:'✦',resonance:'❖',summon:'◎',spin:'↻',titan:'▲',dominate:'▼',shield:'⛨',
};
const BONUS_ART={toy:toyBox,dice:gamblerDice};

export function BonusSkillBar({bonusSkills,paused}){
  const list=bonusSkills||[];
  if(!list.length)return null;
  return <div className="bonus-skill-bar" aria-label="시너지 발동 스킬">
    {list.map(bs=>{
      const state=paused?'paused':bs.active?'active':bs.remaining>0?'cooldown':'ready';
      const timer=bs.active?`${(bs.activeRemaining/1000).toFixed(1)}s`:bs.remaining>0?`${Math.ceil(bs.remaining/1000)}`:null;
      const progress=bs.active?Math.max(0,Math.min(1,(bs.activeRemaining||0)/(bs.duration||1))):bs.remaining>0?Math.max(0,Math.min(1,1-(bs.remaining||0)/(bs.cooldown||1))):1;
      const tipId=`bonus-skill-tip-${bs.id}`;
      return <div key={bs.id} className={`bonus-skill-slot bonus-skill-${state}`} style={{'--bonus-color':bs.color||'#7dd3fc'}} role="group" tabIndex={0} aria-label={bs.name} aria-describedby={tipId}>
        {BONUS_ART[bs.icon]
          ? <img className="bonus-skill-icon" src={BONUS_ART[bs.icon]} alt="" aria-hidden="true" draggable="false"/>
          : <span className="bonus-skill-glyph" aria-hidden="true">{BONUS_GLYPHS[bs.icon]||'◆'}</span>}
        {timer&&<span className="bonus-skill-timer">{timer}</span>}
        <span className="bonus-skill-track" aria-hidden="true"><span style={{width:`${progress*100}%`}}/></span>
        <SkillTooltip id={tipId} description={`${bs.name}: ${bs.description}`} cooldown={bs.cooldown}/>
      </div>;
    })}
  </div>;
}

// Skills are passive tiles. Spell buttons remain available for manual casting
// while enabled auto-cast spells are marked directly on their slot.
export default function SkillBar({skills,bonusSkills,augments,onActivate,paused,autoCast,highlightCooldown,spellCap=2,skillUpgradeMax=rules.SKILL_UPGRADE_MAX}){
  const list=skills||[];
  const isAuto=spec=>Boolean(autoCast&&autoCast[spec.code]);
  // Manual spells sit at the right end of the bar.
  const main=list.filter(s=>!s.spell),spellList=list.filter(s=>s.spell);
  const spells=[...spellList.filter(isAuto),...spellList.filter(s=>!isAuto(s))];
  return <div className="skill-bar-stack">
    <BonusSkillBar bonusSkills={bonusSkills} paused={paused}/>
    <section className="skill-bar" aria-label="전투 스킬">
    {main.map(spec=>{
      const v=slotView(spec,paused),tooltipId=`skill-tooltip-${spec.code}`;
      const label=v.state==='paused'?'일시 정지':v.state==='active'?'발동 중':v.state==='cooldown'?'재사용 대기':'자동 시전 대기';
      const upgrades=rules.skillUpgrades(augments,spec.id);
      return <div key={spec.code} className={`skill-slot skill-${v.state} skill-auto-only${skillMastered(upgrades,skillUpgradeMax)?' skill-mastered':''}`} data-state={v.state} role="group" tabIndex={0} aria-label={`${spec.name} (자동 시전)`} aria-describedby={`skill-status-${spec.code} ${tooltipId}`}>
        {highlightCooldown===spec.id&&<span className="tutorial-cooldown-highlight" aria-hidden="true"/>}
        {upgrades>0&&<SkillStars used={upgrades} max={skillUpgradeMax}/>}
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
      const auto=isAuto(spec);
      const label=v.state==='paused'?'일시 정지':v.state==='active'?'발동 중':v.state==='cooldown'?(v.charged?'충전 중':'재사용 대기'):v.charging?'준비 완료 · 충전 중':'준비 완료';
      return <span key={spec.code} className="skill-slot-wrap">
        <button className={`skill-slot skill-${v.state}${v.charging?' skill-charging':''} skill-spell${auto?' skill-autocast':''}`} data-state={v.state} data-charging={v.charging?'true':'false'} onClick={()=>onActivate(spec.code)} disabled={v.blocked} aria-label={auto?`${spec.name} 자동 시전`:`${spec.key} ${spec.name}`} aria-describedby={`skill-status-${spec.code} ${tooltipId}`}>
          {auto?<span className="spell-auto-label" aria-hidden="true">AUTO</span>:<kbd>{spec.key}</kbd>}
          <span className="skill-visual" aria-hidden="true"><SkillIcon id={spec.icon||spec.id} code={spec.code}/>{v.state==='cooldown'&&<span className="skill-cooldown-count">{v.timer}</span>}</span>
          {v.charged&&<ChargePips charges={spec.charges} maxCharges={spec.maxCharges} rechargeRemaining={v.recharge} cooldown={v.cooldown}/>}
          <span className="skill-name">{spec.name}</span>
          <span id={`skill-status-${spec.code}`} className="skill-state-label">{label}</span>
          <SkillTooltip id={tooltipId} description={spec.description||abilityDescription(spec.id)} cooldown={v.cooldown}/>
          <span className="skill-detail">{v.state==='active'?v.timer:v.state==='cooldown'?'초':' '}</span>
          {(v.active||v.remaining>0||v.charging)&&<span className="skill-timer-track" aria-hidden="true"><span style={{width:`${Math.max(0,Math.min(1,v.progress))*100}%`}}/></span>}
        </button>
      </span>;
    })}
    {spellCap < 2 && (
      <span className="skill-slot-wrap">
        <div className="skill-slot skill-spell skill-slot-locked" role="group" tabIndex={0} aria-label="F 주문 칸 잠김" title="성흔에서 '두 번째 주문 칸' 해금 시 개방">
          <kbd>F</kbd>
          <span className="skill-name">잠김</span>
          <span className="skill-state-label">미해금</span>
        </div>
      </span>
    )}
  </section>
  </div>;
}
