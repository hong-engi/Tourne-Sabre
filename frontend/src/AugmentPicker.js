import React,{useState,useRef,useEffect,useLayoutEffect,useCallback,useMemo} from 'react';
import {createPortal} from 'react-dom';
import SkillIcon from './SkillIcon';
import SkillStars from './SkillStars';
import {AbilityPreviewTutorial} from './ControlsTutorial';
import SynergyIcon from './synergyArt';
import DescriptionText,{DescIcon,IconSvg,extractDescriptionIcons,hasDescriptionDetails,statColorStyle} from './DescriptionText';
import {percent as formatPercent,buffById,mergeAugmentStatus} from './augmentProgress';
import {AugmentIcon,augmentIconSrc} from './augmentIcon';
const rules=require('./gameRules');
const {TIERS,AUGMENTS,SYNERGIES,SYNERGY_MAP,synergiesOf,synergyCounts,activeSynergies,rank,stackMax,offerCount}=rules;

const find=id=>id===rules.GAMBLER_HIDDEN_ID
  ? {id,tier:'prismatic',name:'미지의 카드',description:'제안 등급에 따라 무작위 증강을 얻습니다.'}
  : AUGMENTS.find(a=>a.id===id);
const synergiesFor=id=>synergiesOf(id).map(sid=>SYNERGY_MAP[sid]).filter(Boolean);
const unknownCard=(id,tier)=>({id,tier,name:'새 증강',description:'게임이 업데이트되어 이 카드를 표시하지 못했어요. 새로고침하면 내용이 보여요.'});
const tierOf=id=>TIERS.find(t=>t.id===id)||TIERS[0];

function HiddenCardOdds({main,bonusGold}){
  const outcomes=TIERS.filter(tier=>main[tier.id]>0).map(tier=>({
    id:tier.id,label:tier.name,color:tier.color,chance:main[tier.id],
  }));
  if(main.none>0)outcomes.push({id:'none',label:'기본 보상 없음',chance:main.none});
  return <>
    {outcomes.map(({id,label,color,chance},index)=><React.Fragment key={id}>
      {index>0&&' · '}
      <span style={color?{color}:undefined}>{label} {formatPercent(chance)}</span>
    </React.Fragment>)}
    {bonusGold!==undefined&&<><br/><span style={{color:tierOf('gold').color}}>추가 골드 {formatPercent(bonusGold)}</span></>}
  </>;
}

const COMMON_COLOR='#8ea69a';
export const DURATION_ICON={vb:'0 0 12 16',w:12,h:16,d:'M1 1h10v2H1zM1 13h10v2H1zM2 3h2v3H2zM8 3h2v3H8zM4 6h4v4H4zM2 10h2v3H2zM8 10h2v3H8zM5 11h2v2H5z'};

function abilityTimings(ability){
  if(!ability)return [];
  return [
    {id:'duration',label:'지속시간',ms:ability.duration,icon:<IconSvg shape={DURATION_ICON}/>},
    {id:'cd',label:'재사용 대기시간',ms:ability.cooldown,icon:<DescIcon id="cd"/>}
  ].filter(timing=>timing.ms>0);
}

function AbilityTimingIcons({ability,idPrefix='modal',focusable=true}){
  const timings=abilityTimings(ability);
  if(!timings.length)return null;
  return <span className="augment-skill-popup-timing">
    {timings.map(({id,label,ms,icon})=>{
      const value=`${ms/1000}초`;
      const tooltipId=`augment-skill-timing-${idPrefix}-${ability.id}-${id}`;
      return <span key={id} className={`desc-stat desc-stat-${id}`} style={statColorStyle(id)}
        tabIndex={focusable?0:undefined} aria-describedby={tooltipId}>
        <span className="desc-icon" aria-hidden="true">{icon}</span>
        <span>{value}</span>
        <span id={tooltipId} className="augment-skill-timing-tip" role="tooltip">{label} {value}</span>
      </span>;
    })}
  </span>;
}

function FitName({children,className='augment-card-name',min=12}){
  const ref=useRef(null);
  useLayoutEffect(()=>{
    const el=ref.current;
    if(!el)return undefined;
    const fit=()=>{
      el.style.fontSize='';
      let size=parseFloat(getComputedStyle(el).fontSize);
      while(el.scrollWidth>el.clientWidth&&size>min)el.style.fontSize=(--size)+'px';
    };
    fit();
    if(typeof ResizeObserver==='undefined'||!el.parentElement)return undefined;
    const ro=new ResizeObserver(fit);
    ro.observe(el.parentElement);
    return ()=>ro.disconnect();
  },[children,min]);
  return <span ref={ref} className={className}>{children}</span>;
}

// 5x5 pixel gem drawn on a grid (like the tooltip clock) so tier labels stay crisp.
// Transcendent swaps the body for rainbow rows.
const RAINBOW=['#ff5a5a','#ffe95a','#6be36b','#5ad2ff','#b45aff'];
export function PixelGem({tier}){
  return <svg className="pixel-gem" data-tier={tier} viewBox="0 0 5 5" shapeRendering="crispEdges" aria-hidden="true" focusable="false">
    <g className="gem-body"><rect x="2" y="0" width="1" height="5"/><rect x="1" y="1" width="3" height="3"/><rect x="0" y="2" width="5" height="1"/></g>
    <rect className="gem-hi" x="1" y="2" width="1" height="1"/><rect className="gem-hi" x="2" y="1" width="1" height="1"/>
    <g className="gem-rainbow">{[[2,1],[1,3],[0,5],[1,3],[2,1]].map(([x,w],y)=><rect key={y} x={x} y={y} width={w} height="1" fill={RAINBOW[y]}/>)}</g>
  </svg>;
}

// Stack count as pixel slots: 1/3 shows three slots with one filled. Augments
// that stack without a real cap (99) just say they can be picked again.
const UNCAPPED=10;
export function StackSlots({count,max,small=false}){
  const label=max>=UNCAPPED?(count?`중복 선택 가능 · ${count}회 선택`:'중복 선택 가능'):`${count}/${max}회 선택`;
  if(max>=UNCAPPED)return <span className={`augment-stack augment-stack-free${small?' augment-stack-small':''}`} title={label}>
    {small?(count?`×${count}`:null):<>중복 선택 가능{count?<b>×{count}</b>:null}</>}
  </span>;
  return <span className={`augment-stack${small?' augment-stack-small':''}`} role="img" aria-label={label} title={label}>
    {Array.from({length:max},(_,i)=><span key={i} className={`augment-slot${i<count?' augment-slot-on':''}`}/>)}
  </span>;
}

const REROLL_ROWS=['..XXXX.X.','.X....XX.','X.....XXX','X........','X.......X','X.......X','.X.....X.','..XXXXX..'];
const RerollIcon=()=><svg viewBox="0 0 9 8" shapeRendering="crispEdges" aria-hidden="true">{REROLL_ROWS.flatMap((row,y)=>[...row].map((c,x)=>c==='X'?<rect key={x+','+y} x={x} y={y} width="1" height="1" fill="currentColor"/>:null))}</svg>;
const abilities=new Map(rules.SKILLS.concat(rules.SPELLS).map(def=>[def.id,def]));
// Skill upgrades and 스킬 카드 show the skill they belong to.
function cardSkills(a){
  if(a.learn)return [a.learn];
  return [].concat(a.requiresAll||a.requires||[]).filter(id=>abilities.has(id)).slice(0,2);
}
function stackedResult(a,count){
  const vals=a.vals||{};
  const parts=[];
  const add=(label,key)=>{if(vals[key])parts.push(`${label} +${formatPercent(vals[key]*count)}`);};
  switch(a.id){
    case 'spin': add('검 회전 속도','speed'); break;
    case 'haste': parts.push(`재사용 대기시간 ${formatPercent(1-(1-vals.cooldownCut)**count)} 감소`); break;
    case 'length': add('검 길이','length'); break;
    case 'reach':
      add('찌르기 사거리','range');
      parts.push(`찌르기 재사용 대기시간 ${formatPercent(1-(1-vals.cooldownCut)**count)} 감소`);
      break;
    case 'pierce':
      add('찌르기 피해','damage');
      parts.push(`찌르기 재사용 대기시간 ${formatPercent(1-(1-vals.cooldownCut)**count)} 감소`);
      break;
    case 'fleet': add('이동 속도','movement'); break;
    case 'armor': parts.push(`받는 피해 ${formatPercent(1-(1-vals.damageCut)**count)} 감소`); break;
    case 'longThrow':
      add('부메랑 이동 거리','distance'); add('부메랑 크기','size');
      parts.push(`부메랑 재사용 대기시간 ${formatPercent(1-(1-vals.cooldownCut)**count)} 감소`);
      break;
    case 'momentum':
      add('돌진 베기 이동 거리','distance'); add('돌진 베기 피해','damage');
      parts.push(`돌진 베기 재사용 대기시간 ${formatPercent(1-(1-vals.cooldownCut)**count)} 감소`);
      break;
    case 'vampire': parts.push(`처치 시 최대 체력의 ${formatPercent(vals.heal*count)} 회복`); break;
    case 'keenEye': parts.push(`모든 공격 치명타 확률 +${formatPercent(vals.allChance*count)}`); break;
    default: return `${count}스택`;
  }
  return parts.join(' · ');
}
function currentResult(a,count,augmentProgress,buffBar){
  if(!count)return '';
  const live=augmentProgress?.[a.id];
  const buffMap=buffById(buffBar);
  const merged=mergeAugmentStatus(live,buffMap?.[a.id]);
  if(merged)return merged;
  const max=stackMax(a);
  return max>1?stackedResult(a,Math.min(count,max)):'';
}
export function descriptionWithCurrent(a,count,augmentProgress,buffBar){
  const result=currentResult(a,count,augmentProgress,buffBar);
  return result?`${a.description} (현재 ${result})`:a.description;
}
function isTouchUi(){
  if(typeof document!=='undefined'&&document.querySelector('.touch-ui'))return true;
  if(typeof window!=='undefined'&&typeof window.matchMedia==='function'&&window.matchMedia('(hover: none)').matches)return true;
  return false;
}
function anchorPopup(el,width,estHeight=160,preferAbove=false){
  if(!el||!el.getBoundingClientRect)return null;
  const rect=el.getBoundingClientRect();
  const vw=typeof window!=='undefined'?window.innerWidth:1024;
  const vh=typeof window!=='undefined'?window.innerHeight:768;
  const boxW=Math.min(width,vw-24);
  const left=Math.max(12,Math.min(rect.left,vw-boxW-12));
  const above=preferAbove||(rect.bottom+estHeight>vh&&rect.top>estHeight);
  return {left,top:above?rect.top-8:rect.bottom+8,above};
}
export function useAnchoredPopup(width,estHeight=160,dismissOnEscape=true){
  const [selectedId,setSelectedId]=useState(null);
  const [hoveredId,setHoveredId]=useState(null);
  const [pos,setPos]=useState(null);
  const rootRef=useRef(null);
  const popupRef=useRef(null);
  const anchorRefs=useRef({});
  const openId=selectedId||hoveredId;
  const setAnchorRef=useCallback(id=>el=>{
    if(el)anchorRefs.current[id]=el;
    else delete anchorRefs.current[id];
  },[]);
  useEffect(()=>{
    if(!openId){setPos(null);return undefined;}
    const update=()=>setPos(anchorPopup(anchorRefs.current[openId],width,estHeight));
    update();
    window.addEventListener('scroll',update,true);
    window.addEventListener('resize',update);
    return()=>{
      window.removeEventListener('scroll',update,true);
      window.removeEventListener('resize',update);
    };
  },[openId,width,estHeight]);
  useEffect(()=>{
    if(!selectedId)return undefined;
    const onDown=e=>{
      if(rootRef.current?.contains(e.target)||popupRef.current?.contains(e.target))return;
      setSelectedId(null);setHoveredId(null);
    };
    const onKey=e=>{
      if(e.key==='Escape'){e.stopPropagation();setSelectedId(null);setHoveredId(null);}
    };
    window.addEventListener('pointerdown',onDown);
    if(dismissOnEscape)window.addEventListener('keydown',onKey,true);
    return()=>{
      window.removeEventListener('pointerdown',onDown);
      if(dismissOnEscape)window.removeEventListener('keydown',onKey,true);
    };
  },[selectedId,dismissOnEscape]);
  return {selectedId,setSelectedId,setHoveredId,openId,pos,rootRef,popupRef,setAnchorRef};
}

export function SynergyBar({owned=[]}){
  const {selectedId,setSelectedId,setHoveredId,openId,pos,rootRef,popupRef,setAnchorRef}=useAnchoredPopup(360,220);
  const list=activeSynergies(owned);
  if(!list.length)return null;
  const openEntry=list.find(e=>e.synergy.id===openId)||null;
  return <section ref={rootRef} className="synergy-bar" aria-label="시너지 현황">
    <div className="synergy-bar-row">
      <span className="synergy-bar-label">시너지 현황</span>
      <div className="synergy-bar-chips">
        {list.map(({synergy,count,tier,nextTier})=>{
          const cap=nextTier||synergy.tiers[synergy.tiers.length-1];
          const isOpen=openId===synergy.id;
          return <button key={synergy.id} ref={setAnchorRef(synergy.id)} type="button"
            className={`synergy-chip${tier>=2?' synergy-chip-active':''}${isOpen?' synergy-chip-open':''}`}
            style={{'--synergy-color':synergy.color}}
            aria-pressed={selectedId===synergy.id}
            onPointerEnter={event=>{if(event.pointerType==='mouse')setHoveredId(synergy.id);}}
            onPointerLeave={()=>setHoveredId(cur=>cur===synergy.id?null:cur)}
            onFocus={()=>{if(!isTouchUi())setHoveredId(synergy.id);}}
            onBlur={()=>setHoveredId(cur=>cur===synergy.id?null:cur)}
            onClick={()=>{
              setHoveredId(null);
              setSelectedId(cur=>cur===synergy.id?null:synergy.id);
            }}>
            <SynergyIcon id={synergy.id} className="synergy-chip-icon"/>
            <span className="synergy-chip-name">{synergy.name}</span>
            <span className="synergy-chip-count">{count}/{cap}</span>
          </button>;
        })}
      </div>
    </div>
    {openEntry&&pos&&<SynergyDetail popupRef={popupRef} synergy={openEntry.synergy} count={openEntry.count} pos={pos} pinned={!!selectedId}/>}
  </section>;
}

function SynergyDetail({popupRef,synergy,count,pos,pinned}){
  return createPortal(<div ref={popupRef}
    className={`synergy-detail${pos.above?' above':''}${pinned?' pinned':''}`}
    style={{left:pos.left,top:pos.top,'--synergy-color':synergy.color}}
    role={pinned?'region':'tooltip'} aria-label={`${synergy.name} 시너지 효과`}
    onClick={event=>event.stopPropagation()}>
    <div className="synergy-detail-head">
      <SynergyIcon id={synergy.id} className="synergy-detail-icon"/>
      <span className="synergy-detail-name">{synergy.name}</span>
      {synergy.summary&&<span className="synergy-detail-summary">{synergy.summary}</span>}
      <span className="synergy-detail-count">{count}개 활성</span>
    </div>
    <ul className="synergy-detail-tiers">
      {synergy.effects.map(eff=>{
        const on=count>=eff.count;
        return <li key={eff.count} className={`synergy-tier-row${on?' synergy-tier-on':''}`}>
          <span className="synergy-tier-num">{eff.count}</span>
          <span className="synergy-tier-text"><b>{eff.title}</b> <DescriptionText text={eff.description}/></span>
        </li>;
      })}
    </ul>
  </div>,document.body);
}

// Badges sit inside a clickable card, so a click or tap pins the popup instead of picking the card.
function CardSynergyBadges({syns,counts}){
  const {selectedId,setSelectedId,setHoveredId,openId,pos,rootRef,popupRef,setAnchorRef}=useAnchoredPopup(360,220);
  const open=syns.find(s=>s.id===openId)||null;
  return <span ref={rootRef} className="augment-card-synergies">
    {syns.map(s=><span key={s.id} ref={setAnchorRef(s.id)}
      className={`augment-synergy-badge augment-synergy-badge-hover${openId===s.id?' augment-synergy-badge-open':''}`}
      style={{'--synergy-color':s.color}}
      onPointerEnter={event=>{if(event.pointerType==='mouse')setHoveredId(s.id);}}
      onPointerLeave={()=>setHoveredId(cur=>cur===s.id?null:cur)}
      onClick={event=>{
        event.stopPropagation();
        setHoveredId(null);
        setSelectedId(cur=>cur===s.id?null:s.id);
      }}><SynergyIcon id={s.id}/>{s.name}</span>)}
    {open&&pos&&<SynergyDetail popupRef={popupRef} synergy={open} count={counts[open.id]||0} pos={pos} pinned={!!selectedId}/>}
  </span>;
}

function TutorialHighlight({click=false}){
  return <span className={`augment-tutorial-highlight${click?' augment-tutorial-click':''}`} aria-hidden="true">
    {click&&[0,1,2,3].map(pulse=><span className="augment-tutorial-ring" key={pulse} style={{'--pulse':pulse}}/>)}
    {click&&<span className="augment-tutorial-hand"/>}
  </span>;
}

export function AugmentCard({augment,acquisition,owned,counts,augmentProgress,buffBar,lostAugments=[],disabled,selected,onClick,showTier,tierLabel,cardDescription,onSkillHover,onSkillLeave,onSkillOpen,tutorialHighlight,touchMode,upgradeMax=rules.SKILL_UPGRADE_MAX}){
  const tier=tierOf(augment.tier),count=rank(owned,augment.id);
  const activeCount=Math.max(0,count-rank(lostAugments,augment.id));
  const syns=synergiesFor(augment.id);
  const max=stackMax(augment),ability=abilities.get(acquisition);
  const skillIds=ability?[ability.id]:cardSkills(augment);
  const comboPrerequisites=!ability&&augment.requiresAll?.length===2&&skillIds.length===2;
  const titleSpellId=touchMode&&!ability&&!augment.learn&&skillIds.length===1&&!augmentIconSrc(augment.id)
    ? rules.SPELLS.find(spell=>spell.id===skillIds[0])?.id
    : undefined;
  const clickable=!!onClick;
  const hasDetails=hasDescriptionDetails(augment.description);
  const synCounts=counts||synergyCounts(owned);
  const triggers=clickable&&count===0&&syns.length>0
    ? syns.map(s=>({synergy:s,tier:(synCounts[s.id]||0)+1})).filter(t=>t.synergy.tiers.includes(t.tier))
    : [];
  const triggerSkill=(id,event)=>{
    const def=abilities.get(id);
    if(!def)return;
    if(isTouchUi()||event.nativeEvent?.pointerType==='touch'){
      event.stopPropagation();
      event.preventDefault();
      onSkillOpen?.(def,!!ability,tier.color);
    }
  };
  const hoverSkill=(id,event)=>{
    if(isTouchUi())return;
    const def=abilities.get(id);
    if(def)onSkillHover?.(def,!!ability,tier.color,event.currentTarget);
  };
  const renderSkillMark=(id,showPips)=>{
    const used=showPips?rules.skillUpgrades(owned,id):0;
    return <span className="augment-skill-mark" onClick={e=>triggerSkill(id,e)}>
      <span className={`augment-skill-frame${showPips&&used+1>=upgradeMax?' augment-skill-frame-master-next':''}`}
        onMouseEnter={e=>hoverSkill(id,e)} onMouseLeave={()=>onSkillLeave?.()}><SkillIcon id={id}/></span>
      {showPips&&<SkillStars used={used} next max={upgradeMax}/>}
    </span>;
  };
  const onKeyDown=clickable&&!hasDetails?event=>{
    if(disabled)return;
    if(event.key==='Enter'||event.key===' '){event.preventDefault();onClick();}
  }:undefined;
  const showLearnTiming=!!(ability&&augment.learn&&abilityTimings(ability).length);
  const learnHead=ability?<div className="augment-learn-head" style={{'--tier-color':tier.color}}
    role="button" tabIndex={0} aria-label={`${ability.name} 설명 보기`}
    onClick={e=>{e.stopPropagation();onSkillLeave?.();onSkillOpen?.(ability,true,tier.color);}}
    onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();e.stopPropagation();onSkillOpen?.(ability,true,tier.color);}}}>
    <span className="augment-skill-frame" onMouseEnter={e=>hoverSkill(ability.id,e)}
      onMouseLeave={()=>onSkillLeave?.()}><SkillIcon id={ability.id}/>{tutorialHighlight==='skill'&&<TutorialHighlight click/>}</span>
    <span className="augment-learn-text">
      <FitName className="augment-card-learn" min={10}>{ability.name} 습득</FitName>
      {showLearnTiming
        ? <AbilityTimingIcons ability={ability} idPrefix="card" focusable={false}/>
        : <FitName className="augment-skill-hint" min={9}>{isTouchUi()?'눌러서 관찰':'클릭하여 보기'}</FitName>}
    </span>
  </div>:null;
  return <>{learnHead}<div className={`augment-card augment-${augment.tier}${clickable?' augment-card-clickable':''}${selected?' augment-card-selected':''}`}
    style={{'--tier-color':tier.color}}
    role={clickable?(hasDetails?'group':'button'):undefined}
    tabIndex={clickable&&!hasDetails?(disabled?-1:0):undefined}
    aria-label={clickable&&ability&&augment.learn&&!hasDetails?`${ability.name} 습득`:undefined}
    aria-disabled={clickable&&disabled?true:undefined}
    aria-pressed={clickable&&!hasDetails&&selected!==undefined?selected:undefined}
    onClick={clickable&&!disabled?onClick:undefined}
    onKeyDown={onKeyDown}>
    {clickable&&hasDetails&&<button type="button" className="visually-hidden desc-card-action" disabled={disabled} aria-label={`${augment.name} 선택`}/>}
    <span className="augment-card-shine" aria-hidden="true"/>
    {(tutorialHighlight==='cyclone'||tutorialHighlight==='ember')&&<TutorialHighlight/>}
    {!augment.learn&&<span className={showTier?'augment-card-tier':'visually-hidden'}>{tierLabel||tier.name}</span>}
    {!(ability&&augment.learn)&&<span className="augment-card-head">
      {titleSpellId?renderSkillMark(titleSpellId,false):<AugmentIcon id={augment.id} name={augment.name} tier={augment.tier} className="augment-card-icon"/>}
      <FitName>{augment.learn?`${augment.name} 습득`:augment.name}</FitName>
    </span>}
    {!ability&&!titleSpellId&&skillIds.length>0&&<span className="augment-card-skill-row">
      <span className={`augment-card-skills${skillIds.length>1?' augment-card-skills-multi':''}`}>{skillIds.map((id,index)=>{
        const showPips=!augment.learn&&!comboPrerequisites&&(rules.SKILLS.some(s=>s.id===id)||rules.SPELLS.some(s=>s.id===id));
        return <React.Fragment key={id}>
          {comboPrerequisites&&index>0&&<span className="augment-skill-combo-times" aria-hidden="true">×</span>}
          {renderSkillMark(id,showPips)}
        </React.Fragment>;
      })}</span>
    </span>}
    {augment.needsAll?.length>0&&<span className="augment-card-fusion" aria-label={`융합: ${augment.needsAll.map(id=>AUGMENTS.find(a=>a.id===id)?.name||id).join(' + ')}`}>
      <span className="augment-card-fusion-label" aria-hidden="true">융합</span>
      {augment.needsAll.map((id,index)=>{
        const part=AUGMENTS.find(a=>a.id===id);
        return <React.Fragment key={id}>
          {index>0&&<span className="augment-skill-combo-times" aria-hidden="true">+</span>}
          <span className="augment-card-fusion-part" aria-hidden="true">{part&&<AugmentIcon id={part.id} name={part.name} tier={part.tier} className="augment-card-fusion-icon"/>}{part?part.name:id}</span>
        </React.Fragment>;
      })}
    </span>}
    {triggers.length>0&&<span className="augment-card-triggers">
      {triggers.map(t=><span key={t.synergy.id} className="augment-synergy-trigger" style={{'--synergy-color':t.synergy.color}}><SynergyIcon id={t.synergy.id} className="augment-trigger-icon"/>{t.synergy.name} {t.tier}세트!</span>)}
    </span>}
    <span className="augment-card-description">{cardDescription??<DescriptionText text={descriptionWithCurrent(augment,max>1?activeCount:0,augmentProgress,buffBar)}/>}</span>
    <span className="augment-card-bottom">
      {max>1&&<span className="augment-card-rank"><StackSlots count={count} max={max}/></span>}
      {!augment.learn&&(syns.length>0
        ? <CardSynergyBadges syns={syns} counts={synCounts}/>
        : <span className="augment-card-synergies"><span className="augment-synergy-common">공용</span></span>)}
    </span>
  </div></>;
}

const ARROWS=new Set(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight']);

// 터치 화면에서는 보유 증강 칩이 카드 아래로 밀려 안 보이므로, 머리글 버튼으로 전체 목록을 띄웁니다.
function OwnedAugmentsToggle({touchMode,pending,requiredPick,count,open,onToggle}){
  if(!touchMode||!(pending>0)||requiredPick||!count)return null;
  return <button type="button" className="mode-switch-btn augment-owned-toggle" aria-expanded={open} onClick={onToggle}>내 증강 {count}</button>;
}
function OwnedAugmentsSheet({open,touchMode,pending,owned,augmentProgress,buffBar,lostAugments,onClose}){
  if(!open||!touchMode||!(pending>0))return null;
  return <div className="augment-owned-sheet" role="dialog" aria-label="보유 증강">
    <div className="augment-owned-sheet-head"><h3>내 증강</h3><button type="button" className="mode-switch-btn augment-owned-toggle" onClick={onClose}>닫기</button></div>
    <OwnedAugments owned={owned} augmentProgress={augmentProgress} buffBar={buffBar} lostAugments={lostAugments}/>
  </div>;
}
export function AugmentTooltip({augment,description,count,pos,pinned,popupRef,id,className=''}){
  const syns=synergiesFor(augment.id);
  return <div ref={popupRef} id={id}
    className={`augment-chip-popup${pos.above?' above':''}${pinned?' pinned':''} ${className}`.trim()}
    style={{left:pos.left,top:pos.top,'--tier-color':tierOf(augment.tier).color}}
    role={pinned?'region':'tooltip'} aria-label={augment.name}>
    <div className="augment-chip-popup-head">
      <span className="augment-chip-popup-name">{augment.name}</span>
      {count}
      {syns.length>0&&<span className="augment-owned-badges">
        {syns.map(s=><span key={s.id} className="augment-synergy-badge augment-synergy-badge-sm" style={{'--synergy-color':s.color}}><SynergyIcon id={s.id}/>{s.name}</span>)}
      </span>}
    </div>
    <p className="augment-chip-popup-desc"><DescriptionText text={description} interactiveDetails={!!pinned}/></p>
  </div>;
}

export function OwnedAugments({owned=[],compact=false,augmentProgress={},buffBar,lostAugments=[],empty=null}){
  const {selectedId,setSelectedId,setHoveredId,openId,pos,rootRef,popupRef,setAnchorRef}=useAnchoredPopup(300,140);
  const buffMap=buffById(buffBar);
  const ownedAugments=owned.filter(id=>!String(id).startsWith(rules.LEARN_PREFIX));
  const list=[...new Set(ownedAugments)].map(find).filter(a=>a&&!a.learn);
  if(!list.length)return empty;
  const effectiveCount=a=>Math.max(0,rank(owned,a.id)-rank(lostAugments,a.id));
  const style=a=>({'--tier-color':tierOf(a.tier).color});
  const count=a=>{
    const max=stackMax(a);
    return max>1?<span className="augment-owned-count"><StackSlots count={rank(owned,a.id)} max={max} small/></span>:null;
  };
  // While choosing, owned augments shrink to one-line chips; details show in a floating popup.
  if(compact){
    const shown=openId&&find(openId);
    return <section ref={rootRef} className="augment-owned-list" aria-label="보유 증강" onMouseLeave={()=>setHoveredId(null)}>
      <h3>보유 증강 <span>{ownedAugments.length}</span></h3>
      <ul className="augment-chips">{list.map(a=>{
        const syns=synergiesFor(a.id);
        return <li key={a.id} ref={setAnchorRef(a.id)} className={`augment-chip augment-owned-${a.tier}${openId===a.id?' augment-chip-open':''}`} style={style(a)}
          onMouseEnter={()=>setHoveredId(a.id)}
          onMouseLeave={()=>setHoveredId(cur=>cur===a.id?null:cur)}
          onClick={()=>setSelectedId(cur=>cur===a.id?null:a.id)}>
          {augmentIconSrc(a.id)&&<AugmentIcon id={a.id} name={a.name} className="augment-chip-icon"/>}
          {syns.length>0
            ? syns.map(s=><SynergyIcon key={s.id} id={s.id} className="augment-chip-icon"/>)
            : <span className="augment-chip-dot augment-chip-dot-common"/>}
          {a.name}{count(a)}</li>;
      })}</ul>
      {shown&&pos&&createPortal(<AugmentTooltip augment={shown} count={count(shown)} pos={pos} pinned={!!selectedId} popupRef={popupRef}
        description={descriptionWithCurrent(shown,effectiveCount(shown),augmentProgress,buffMap)}/>,document.body)}
    </section>;
  }
  const groups=SYNERGIES.map(s=>({id:s.id,name:s.name,color:s.color,items:list.filter(a=>synergiesOf(a.id)[0]===s.id)}))
    .concat([{id:'common',name:'공용',color:COMMON_COLOR,items:list.filter(a=>synergiesOf(a.id).length===0)}])
    .filter(g=>g.items.length);
  return <section className="augment-owned-list augment-owned-full" aria-label="보유 증강">
    <SynergyBar owned={owned}/>
    <div className="augment-owned-trees">
      {groups.map(g=><div key={g.id} className={`augment-tree-col${g.id==='common'?' augment-tree-common':''}`} style={{'--tree-color':g.color}}>
        <h3>{g.name}</h3>
        <ul>{g.items.map(a=>{
          const syns=synergiesFor(a.id);
          return <li key={a.id} className={`augment-owned-row augment-owned-${a.tier}`} style={style(a)}>
            <span className="augment-owned-head">
              <span className="augment-owned-name"><AugmentIcon id={a.id} name={a.name} tier={a.tier} className="augment-owned-icon"/>{a.name}{count(a)}</span>
              {syns.length>1&&<span className="augment-owned-badges">
                {syns.map(s=><span key={s.id} className="augment-synergy-badge augment-synergy-badge-sm" style={{'--synergy-color':s.color}}><SynergyIcon id={s.id}/>{s.name}</span>)}
              </span>}
            </span>
            <span className="augment-owned-desc"><DescriptionText text={descriptionWithCurrent(a,effectiveCount(a),augmentProgress,buffMap)}/></span>
          </li>;
        })}</ul>
      </div>)}
    </div>
  </section>;
}

function AugmentIconLegend({texts}){
  const icons=extractDescriptionIcons(texts);
  if(!icons.length)return null;
  return <section className="augment-icon-legend" aria-label="아이콘 설명">
    <div className="augment-legend-title">아이콘 설명</div>
    <div className="augment-legend-list">
      {icons.map(icon=><span key={icon.id} className={`augment-legend-item desc-stat-${icon.id}`} style={statColorStyle(icon.id)}>
        <span className="desc-icon" aria-hidden="true"><DescIcon id={icon.id}/></span>
        <span className="augment-legend-label">{icon.label}</span>
      </span>)}
    </div>
  </section>;
}

// Touch picks: icon legend and '내 증강' sit in the fixed bottom bar, not in the scrolling list.
function TouchPickFooter({legend,ownedToggle,children}){
  const [legendOpen,setLegendOpen]=useState(false);
  return <div className="augment-confirm-bar">
    {legendOpen&&legend}
    {(legend||ownedToggle)&&<div className="augment-footer-tools">
      {legend&&<button type="button" className="mode-switch-btn augment-legend-toggle" aria-expanded={legendOpen} onClick={()=>setLegendOpen(v=>!v)}>{legendOpen?'아이콘 닫기':'아이콘 보기'}</button>}
      {ownedToggle}
    </div>}
    {children}
  </div>;
}

// On touch screens a finger still held from moving lands on a card the moment the picker appears.
const ARM_MS=700;

// Free start-skill pick: icon + name tiles; a tile opens the skill popup.
function StartSkillGrid({choices,openId,busy,canPick,onOpen}){
  return <div className="augment-skill-grid">{choices.map((id,index)=>{
    const a=find(id)||unknownCard(id,'silver'),def=abilities.get(a.learn);
    return <button type="button" key={id} className={`augment-skill-tile${openId===id?' augment-skill-tile-selected':''}`}
      disabled={busy||!canPick(id)} aria-haspopup="dialog" onClick={()=>onOpen(index)}>
      <span className="augment-skill-frame"><SkillIcon id={def?def.id:a.learn||id}/></span>
      <span className="augment-skill-tile-name">{def?def.name:a.name}</span>
    </button>;
  })}</div>;
}

function StartSkillPickButton({id,busy,onPick}){
  if(!id)return null;
  return <button type="button" className="augment-confirm augment-skill-modal-pick" autoFocus disabled={busy} onClick={()=>onPick(id)}>선택하기</button>;
}

function PickerInventory({pending,count,showDisclosure,...inventory}){
  if(!count)return null;
  if(!pending)return <OwnedAugments {...inventory}/>;
  if(!showDisclosure)return null;
  return <details className="augment-owned-disclosure">
    <summary>보유 증강 <span>{count}</span></summary>
    <OwnedAugments compact {...inventory}/>
  </details>;
}

export default function AugmentPicker({hud,touchMode,onChoose,onReroll,onChooseSynergyFocus,onClose,tutorialGuide,onCancelDraft}){
  const panel=useRef(null);
  const [busy,setBusy]=useState(false),[error,setError]=useState(''),[armed,setArmed]=useState(false);
  const [skillTip,setSkillTip]=useState(null),[skillModal,setSkillModal]=useState(null);
  const [pickerGuide,setPickerGuide]=useState(null);
  const [pickIndex,setPickIndex]=useState(null);
  const [ownedOpen,setOwnedOpen]=useState(false);
  const armedRef=useRef(false);
  useEffect(()=>{const t=setTimeout(()=>{armedRef.current=true;setArmed(true);},ARM_MS);return()=>clearTimeout(t);},[]);
  const owned=hud.augments||[],ownedAugments=owned.filter(id=>!String(id).startsWith(rules.LEARN_PREFIX));
  const pending=Math.max(0,offerCount(hud.lv,hud.bonusAugments||0)-owned.length);
  useEffect(()=>{setOwnedOpen(false);},[pending]);
  const synCounts=synergyCounts(owned);
  const serverOffer=pending?hud.augmentOffer:null;
  // A server that still sends one tutorial card only accepts that card.
  const singleTutorialPick=serverOffer?.tutorial&&serverOffer.options?.length===1?serverOffer.options[0]:null;
  const ownedKey=owned.join(',');
  const spellsKey=(hud.spells||[]).join(',');
  const expandedOffer=useMemo(()=>{
    if(!singleTutorialPick)return null;
    const acquired=ownedKey?ownedKey.split(','):[];
    const kit={skills:rules.learnedSkills([],acquired),spells:spellsKey.split(',')};
    return rules.tutorialOffer(acquired,kit,singleTutorialPick,acquired.length+1,undefined,()=>0.5);
  },[singleTutorialPick,ownedKey,spellsKey]);
  const offer=expandedOffer||serverOffer,focusPending=!!(offer&&offer.synergyFocusPending),tier=offer&&!focusPending&&tierOf(offer.tier);
  const skillOnly=!!(offer&&(offer.skillOnly||(!offer.tutorial&&offer.options?.length>0&&offer.options.every(id=>String(id).startsWith(rules.LEARN_PREFIX)))));
  const choices=offer?.options||[];
  const freePick=!!(offer&&offer.startSkillChoiceAll);
  const reverseLesson=tutorialGuide&&owned.length===1&&choices.find(id=>id==='cyclone'||id==='learn_reverse');
  const requiredPick=offer?.requiredPick||reverseLesson||(offer?.tutorial?choices[0]:null);
  const mixed=choices.some(id=>find(id)?.tier!==offer.tier);
  const wide=choices.length>3;
  const offerKey=offer?`${owned.length}:${choices.join()}`:'';
  const guidedReverse=!!tutorialGuide&&owned.length===1&&requiredPick==='cyclone';
  const guidedIgnite=!!tutorialGuide&&owned.length===2&&['emberBloom','igniteSpread','learn_ignite'].includes(requiredPick);
  const guidedAbility=guidedReverse?'reverse':guidedIgnite?'ignite':null;
  // The last tutorial pick first explains augment tiers, then asks for the card.
  const guidedTiers=!!tutorialGuide&&owned.length===4&&requiredPick==='merryGoRound';
  const firstStage=guidedAbility?'skill':guidedTiers?'tiers':null;
  const pickerStage=firstStage&&(pickerGuide?.offerKey===offerKey?pickerGuide.stage:firstStage);
  const explainingAugment=pickerStage==='augments'||pickerStage==='spell'||pickerStage==='cyclone'||pickerStage==='ember'||pickerStage==='tiers';
  const canPick=id=>!!id&&(!requiredPick||id===requiredPick)&&!explainingAugment&&pickerStage!=='skill';
  useEffect(()=>{setSkillTip(null);setSkillModal(null);setPickIndex(null);},[offerKey]);
  useEffect(()=>{const old=document.activeElement;return()=>old?.focus();},[]);
  // Focus the panel itself, not a card, so no card looks preselected; keys
  // (Esc, 1/2/3, Tab) still reach the dialog. Refocus it if a reroll button
  // that held focus becomes disabled.
  useEffect(()=>{
    if(!panel.current.contains(document.activeElement)||document.activeElement.disabled)panel.current.focus();
  },[offerKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const choose=id=>{if(!skillModal&&canPick(id))run(()=>onChoose(id));};
  const pickRef=useRef(null);
  const choosePicked=id=>{if(canPick(id))run(()=>onChoose(id));};
  const openStartSkill=index=>{
    const id=choices[index],a=find(id),def=a&&abilities.get(a.learn);
    if(def&&!busy&&canPick(id)){setSkillTip(null);setSkillModal({def,isAcquire:true,color:'#a2e8ff',pickId:id});}
  };
  pickRef.current=index=>{
    if(focusPending){const synId=(offer.synergyFocusChoices||[])[index];if(synId)run(()=>onChooseSynergyFocus(synId));return;}
    const id=choices[index];
    if(freePick){if(!skillModal)openStartSkill(index);}
    else if(find(id))choose(id);
  };
  useEffect(()=>{
    const onKey=e=>{
      if(e.repeat||e.ctrlKey||e.metaKey||e.altKey)return;
      if(e.target&&e.target.closest&&e.target.closest('input, textarea, select, [contenteditable="true"]'))return;
      if(document.querySelector('.pause-memo-overlay'))return;
      const m=/^(?:Digit|Numpad)([1-9])$/.exec(e.code||'');
      if(!m)return;
      e.preventDefault();pickRef.current(Number(m[1])-1);
    };
    window.addEventListener('keydown',onKey);
    return()=>window.removeEventListener('keydown',onKey);
  },[]);
  async function run(action){
    if(busy||!armedRef.current)return;setBusy(true);setError('');setSkillTip(null);setSkillModal(null);
    try{await action();}catch(err){setError(err.response?.data?.error||'저장하지 못했습니다. 다시 시도해 주세요.');}finally{setBusy(false);}
  }
  function handleSkillHover(def,isAcquire,color,el){
    if(!el||!el.getBoundingClientRect)return;
    const pos=anchorPopup(el,270,150,true);
    if(pos)setSkillTip({def,isAcquire,color,...pos});
  }
  function closeSkillModal(){
    if(skillModal.guided){
      setPickerGuide(guide=>guide?.offerKey===offerKey?guide:{offerKey,stage:guidedReverse?'augments':guidedIgnite?'spell':'select'});
      panel.current.focus({preventScroll:true});
    }
    setSkillModal(null);
  }
  function advanceAugmentGuide(){
    if(!explainingAugment||skillModal)return;
    if(pickerStage!=='augments')panel.current.focus({preventScroll:true});
    const next=pickerStage==='augments'?'cyclone':pickerStage==='spell'&&requiredPick==='emberBloom'?'ember':'select';
    setPickerGuide({offerKey,stage:next});
  }
  const live=!!hud.augmentLive;
  const pickedId=choices[pickIndex];
  const picked=canPick(pickedId)?(find(pickedId)||unknownCard(pickedId,offer.tier)):null;
  const hasTouchFooter=touchMode&&choices.length>0&&!freePick;
  const guideConfirm=!!tutorialGuide&&touchMode&&!!picked&&pickedId===requiredPick;
  const offerLegend=choices.length>0&&!freePick?<AugmentIconLegend texts={choices.map(id=>find(id)?.description)}/>:null;
  return <div className={`augment-overlay${live?' augment-overlay-live':''}${pending?' augment-overlay-picking':''}${skillOnly?' augment-overlay-skill':''}${requiredPick?' augment-overlay-tutorial':''}`}
    data-difficulty={skillOnly&&hud.difficulty&&hud.difficulty!=='normal'?hud.difficulty:undefined}
    onScrollCapture={()=>setSkillTip(null)}><section ref={panel} tabIndex={-1} className={`augment-panel${wide?' augment-panel-wide':''}${tier&&!skillOnly?` augment-panel-${tier.id}`:''}${armed?'':' augment-arming'}`} style={tier?{'--tier-color':tier.color}:undefined} onKeyDown={event=>{
    // A pending pick must be made: no closing until then.
    if(event.key==='Escape'){event.stopPropagation();if(skillModal){closeSkillModal();return;}if(!pending)onClose();}
    // Held movement keys must not scroll the panel.
    if(ARROWS.has(event.key))event.preventDefault();
    if(event.key==='Enter'&&explainingAugment){
      if(event.repeat&&event.target.closest('.run-tutorial-confirm'))event.preventDefault();
      if(!event.repeat&&event.target===panel.current)advanceAugmentGuide();
    }
    if(event.key==='Tab'){
      const buttons=[...panel.current.querySelectorAll('summary, [tabindex="0"], button:not(:disabled)')].filter(el=>el.tagName==='SUMMARY'||!el.closest('details:not([open])'));
      if(event.shiftKey && document.activeElement===buttons[0]){event.preventDefault();buttons[buttons.length-1]?.focus();}
      else if(!event.shiftKey && document.activeElement===buttons[buttons.length-1]){event.preventDefault();buttons[0]?.focus();}
    }
  }} role="dialog" aria-modal={!live} aria-labelledby="augment-title">
    <header className="augment-header">
      <div>
        <h2 id="augment-title">{pending?(offer&&offer.boss?'보스 처치 보상':skillOnly?'시작 스킬 선택':'증강 선택'):'획득한 증강'}</h2>
        <p>{pending>0&&tier&&!mixed&&!skillOnly&&<><span className={`augment-header-tier augment-header-tier-${tier.id}`}>{tier.name}</span> · </>}{hud.dps?`선택 ${hud.dps.picked} / ${hud.dps.settings.picks}`:pending?`남은 선택 ${pending}회`:`${ownedAugments.length}개 보유`}</p>
        {pending>0&&offer&&offer.doublePick&&(offer.picksRemaining||0)>1&&<p className="augment-double-banner">DOUBLE PICK! 2장 선택 가능</p>}
        {pending>0&&offer&&offer.allSilverSweep&&<p className="augment-double-banner augment-silver-sweep-banner" style={{color:'#ffd966'}}>실버 싹쓸이 · 모두 획득</p>}
        {pending>0&&offer&&offer.tierSurged&&<p className="augment-surge-banner">운명의 가호 · 등급 상승!</p>}
        {pending>0&&offer&&offer.chainRerollRecovered&&<p className="augment-surge-banner augment-chain-recover-banner">연쇄 승격 · 리롤 복구</p>}
      </div>
      {!pending&&<button className="augment-close" onClick={onClose}>닫기</button>}
      {onCancelDraft&&<button type="button" className="mode-switch-btn" disabled={busy} onClick={onCancelDraft}>선택 종료</button>}
      {!touchMode&&offerLegend}
      {pending>0&&tier&&!mixed&&!skillOnly&&<span className="augment-tier-badge" aria-label={`${tier.name} 등급`}><PixelGem tier={tier.id}/>{tier.name}{pickerStage==='tiers'&&<TutorialHighlight/>}</span>}
    </header>
    {live&&<p className="augment-live-note" role="status">다른 플레이어가 있어 게임이 멈추지 않아요. 고르는 동안에도 움직이고 싸울 수 있어요.</p>}
    {error&&<p role="alert" className="join-error">{error}</p>}
    {pending>0&&<SynergyBar owned={owned}/>}
    {pending>0&&!offer&&<p className="augment-waiting" role="status">증강을 준비하는 중…</p>}
    {tutorialGuide&&<div className={`tutorial-guide${skillModal?.guided?' tutorial-guide-obscured':''}`}>{pickerStage?React.cloneElement(tutorialGuide,{pickerStage,onPickerContinue:advanceAugmentGuide}):tutorialGuide}</div>}
    {pending>0&&offer&&offer.synergyFocusPending&&Array.isArray(offer.synergyFocusChoices)&&<div className="synergy-focus-picker">
      <p className="augment-double-banner">시너지 집중! 고른 시너지의 증강만 선택지에 나옵니다</p>
      <div className="synergy-focus-options">
        {offer.synergyFocusChoices.map((synId,index)=>{
          const syn=SYNERGY_MAP[synId];
          const count=synCounts[synId]||0;
          return <button key={synId} type="button" className="synergy-focus-card" style={{'--synergy-color':syn?syn.color:'#4f7264','--augment-choice-index':index}}
            disabled={busy} onClick={()=>run(()=>onChooseSynergyFocus(synId))}>
            <span className="synergy-focus-head">
              <SynergyIcon id={synId} className="synergy-focus-icon"/>
              <span className="synergy-focus-title">
                <span className="synergy-focus-name">{syn?syn.name:synId}</span>
                {syn&&syn.summary&&<span className="synergy-focus-summary">{syn.summary}</span>}
              </span>
              <span className="synergy-focus-count">{count}개 보유</span>
            </span>
            {syn&&<ul className="synergy-detail-tiers">
              {syn.effects.map(eff=><li key={eff.count} className={`synergy-tier-row${count>=eff.count?' synergy-tier-on':''}`}>
                <span className="synergy-tier-num">{eff.count}</span>
                <span className="synergy-tier-text"><b>{eff.title}</b> <DescriptionText text={eff.description}/></span>
              </li>)}
            </ul>}
          </button>;
        })}
      </div>
    </div>}
    {freePick&&<StartSkillGrid key={owned.length} choices={choices} openId={skillModal&&skillModal.pickId} busy={busy} canPick={canPick} onOpen={openStartSkill}/>}
    {!freePick&&choices.length>0&&<div className="augment-offer" key={owned.length}>{choices.map((id,index)=>{
      const isHidden=id===rules.GAMBLER_HIDDEN_ID;
      const a=find(id)||unknownCard(id,offer.tier),used=!!offer.rerolled?.[index];
      const odds=isHidden?offer.gamblerOdds:null;
      const upgraded=offer.upgradedIndex===index;
      const isFusionSlot=!!(offer.fusionSlotId&&offer.fusionSlotId===id);
      const required=id===requiredPick;
      const dimmed=requiredPick&&!required&&pickerStage!=='augments';
      const acquisition=offer.acquisitions?.[id]||(required&&guidedAbility)||(skillOnly?a.learn:undefined);
      const showClick=!!tutorialGuide&&required&&canPick(id)&&!guideConfirm&&!busy;
      const showOutline=pickerStage==='augments'||(required&&guideConfirm);
      return <div className={`augment-choice${upgraded?' augment-choice-upgraded':''}${isFusionSlot?' augment-choice-fusion':''}${isHidden?' augment-choice-hidden':''}${required?' augment-choice-required':''}${dimmed?' augment-choice-dimmed':''}`} key={id} style={{'--augment-choice-index':index,...(isFusionSlot?{outline:'2px solid #f5c542',borderRadius:'10px'}:null)}}>
        <AugmentCard augment={a} acquisition={acquisition} owned={owned} counts={synCounts} augmentProgress={hud.augmentProgress} buffBar={hud.buffBar} lostAugments={hud.lostAugments} disabled={busy||!canPick(id)} showTier={isHidden||mixed||upgraded||isFusionSlot} tierLabel={isHidden?(odds?'획득 확률':'무작위 보상'):isFusionSlot?'융합 직감':undefined} upgradeMax={hud?.skillUpgradeMax || rules.SKILL_UPGRADE_MAX}
          touchMode={touchMode}
          cardDescription={odds&&<HiddenCardOdds {...odds}/>}
          tutorialHighlight={required?pickerStage:undefined}
          selected={touchMode?pickIndex===index:undefined}
          onClick={touchMode?()=>setPickIndex(index):()=>choose(id)}
          onSkillHover={handleSkillHover}
          onSkillLeave={()=>setSkillTip(null)}
          onSkillOpen={(def,isAcquire,color)=>setSkillModal({def,isAcquire,color,guided:required&&isAcquire&&def.id===guidedAbility})}/>
        {(showClick||showOutline)&&<TutorialHighlight click={showClick}/>}
        {!isHidden&&!offer.tutorial&&!freePick&&<button className="augment-reroll" disabled={busy||used} aria-label={used?`${a.name} · 다시 뽑기 사용함`:`${a.name} 다시 뽑기`}
          title={used?'다시 뽑기 사용함':'다시 뽑기'} onClick={()=>run(()=>onReroll(index))}><RerollIcon/></button>}
      </div>;
    })}</div>}
    {hasTouchFooter&&<TouchPickFooter legend={offerLegend}
      ownedToggle={<OwnedAugmentsToggle touchMode={touchMode} pending={pending} requiredPick={requiredPick} count={ownedAugments.length} open={ownedOpen} onToggle={()=>setOwnedOpen(v=>!v)}/>}>
      <button type="button" className="augment-confirm" disabled={busy||!picked}
        onClick={()=>choose(pickedId)}>{picked?`'${picked.name}' 선택`:'증강을 눌러 고르세요'}
        {guideConfirm&&!busy&&<TutorialHighlight click/>}
      </button>
    </TouchPickFooter>}
    <PickerInventory key={offerKey} pending={pending} count={ownedAugments.length} showDisclosure={!hasTouchFooter||requiredPick}
      owned={owned} augmentProgress={hud.augmentProgress} buffBar={hud.buffBar} lostAugments={hud.lostAugments}/>
    {!pending&&ownedAugments.length>0&&<AugmentIconLegend texts={[...new Set(ownedAugments)].map(id=>find(id)?.description)}/>}
    {!pending&&!ownedAugments.length&&<p className="augment-waiting">레벨이 오를 때마다 증강을 고를 수 있어요.</p>}
  </section>
  <OwnedAugmentsSheet open={ownedOpen} touchMode={touchMode} pending={pending} owned={owned} augmentProgress={hud.augmentProgress} buffBar={hud.buffBar} lostAugments={hud.lostAugments} onClose={()=>setOwnedOpen(false)}/>
  {skillTip&&!skillModal&&<div className={`augment-skill-tooltip${skillTip.above?' above':''}`} style={{left:skillTip.left,top:skillTip.top,'--tier-color':skillTip.color}} role="tooltip">
    <div className="augment-skill-popup-head">
      <span className="augment-skill-frame"><SkillIcon id={skillTip.def.id}/></span>
      <div>
        <div className="augment-skill-popup-name">{skillTip.def.name}</div>
        {skillTip.isAcquire&&<div className="augment-skill-popup-sub">{rules.SPELLS.some(s=>s.id===skillTip.def.id)?'주문 습득':'스킬 습득'}</div>}
      </div>
    </div>
    <p className="augment-skill-popup-desc"><DescriptionText text={skillTip.def.description}/></p>
  </div>}
  {skillModal&&<div className="augment-skill-modal-backdrop" onClick={closeSkillModal} onKeyDown={event=>{
    if(event.key==='Escape'){event.stopPropagation();closeSkillModal();}
    if(event.key==='Tab'&&skillModal.guided)event.preventDefault();
  }}>
    <div className="augment-skill-dialog" role="dialog" aria-modal="true" aria-label={skillModal.def.name} onClick={e=>e.stopPropagation()}>
      <div className="augment-skill-modal" style={{'--tier-color':skillModal.color}}>
        <button type="button" className="augment-skill-modal-close" aria-label="닫기" autoFocus={skillModal.guided} onClick={closeSkillModal}>×</button>
        <div className="augment-skill-popup-head">
          <span className="augment-skill-frame"><SkillIcon id={skillModal.def.id}/></span>
          <div>
            <div className="augment-skill-popup-name">{skillModal.def.name}</div>
            {skillModal.isAcquire&&<AbilityTimingIcons ability={skillModal.def}/>}
          </div>
        </div>
        <p className="augment-skill-popup-desc"><DescriptionText text={skillModal.def.description}/></p>
        <StartSkillPickButton id={skillModal.pickId} busy={busy} onPick={choosePicked}/>
      </div>
      {skillModal.guided&&<AbilityPreviewTutorial ability={skillModal.def}/>}
    </div>
  </div>}
  </div>;
}
