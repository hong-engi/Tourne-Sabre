// Lab codex tabs (?lab&tab=skill|spell|augment): clicking a card opens a live
// training ground where the knight carries the ability and the real skill engine
// (client skills.js + server skillEngine.js) draws its effects. Situations the
// effect needs (low health, weak enemies, a boss, a crowd…) are set up from
// codexScenario.js. Feedback is saved to tools/feedback/feedback.json.
import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {createPortal} from 'react-dom';
import {addEffect, resetEffects} from './mapdraw';
import {
  startDoomRoulette,
  onDoomRouletteResult,
  startBlindRoulette,
  onBlindRouletteResult,
  startFateFloorRoulette,
  onFateFloorResult,
  resetRouletteUi,
  brakeDoomRoulette,
  isDoomRoulettePaused,
} from './rouletteOverlay';
import {MotionBuffer} from './motion';
import {mergeShots} from './map';
import {bindGameInput,LAB_CODES} from './input';
import {activate, addKills, addBloodiedBladeKills, chainRefund, executeRefund, skillFor, spellFor} from './skills';
import {LabFold, LabStage, makeLabPlayer, showLabHit, POLL_MS, INTERP_DELAY, LAB_SESSION} from './LabStage';
import {scenarioFor, SKILL_CODES, SPELL_CODES} from './codexScenario';
import {absorbLabDamage} from './defenseFx';
import {SORTS, groupAugments, relatedAugments} from './augmentGroups';
import {API_ORIGIN} from './apiConfig';
import {FEEDBACK_ENABLED} from './buildFlags';
import {LabNameEditor, LabSearch} from './LabControls';
import DescriptionText,{DESCRIPTION_ICONS,DescIcon,hasDescriptionDetails,plainDescription,statColorStyle} from './DescriptionText';
import SkillIcon from './SkillIcon';
import SynergyIcon from './synergyArt';
const rules=require('./gameRules');
const {catalog}=require('./codexCatalog');
const {META_SKINS,SKIN_MAP}=require('./metaTree');
const STEP_KEYS=['ArrowLeft','ArrowUp','ArrowRight','ArrowDown'];
// Blurring a field ends a Korean IME composition there; switching first would
// let the half-typed syllable land in the next item's autofocused field.
export const isComposingKey=e=>e.isComposing||e.keyCode===229;
let pendingCommit=false;
export function commitThen(target,fn,event){
  if(pendingCommit)return;
  if(!target||!['TEXTAREA','INPUT'].includes(target.tagName)){fn();return;}
  if(event&&isComposingKey(event)){
    // Blurring mid-composition makes the Korean IME commit the last syllable twice, and macOS
    // repeats the shortcut's keydown after the commit; let the keystroke end the composition first.
    pendingCommit=true;
    let done=false,timer=null;
    const go=()=>{
      if(done)return;done=true;
      target.removeEventListener('compositionend',onEnd);clearTimeout(timer);
      target.blur();
      setTimeout(()=>{pendingCommit=false;fn();},0);
    };
    const onEnd=()=>setTimeout(go,0);
    target.addEventListener('compositionend',onEnd);
    timer=setTimeout(go,300);
    return;
  }
  target.blur();setTimeout(fn,0);
}
const EXAMPLE_KEY='codexLab.showExample';
const FOCUS_FEEDBACK_KEY='codexLab.focusFeedback';
const SORT_KEY='codexLab.augmentSort';
const {setWorld,applyBookResult}=require('./skillCasts');

const API=`${API_ORIGIN}/lab`;
const AUTO_EVERY=350;
const LEVEL_UP_EVERY=3000;
const SECTION_NAMES={skill:'스킬',spell:'주문',augment:'증강'};
const TIER_LABEL={silver:'실버',gold:'골드',prismatic:'자수정',transcendent:'초월'};
const TIER_COLOR={silver:'#b8c4ce',gold:'#f2c14e',prismatic:'#d3a6ff',transcendent:'#ff9be2'};
const NO_NAMES={};

export function filterItems(items,{query='',written='all'},feedback){
  const q=query.trim().toLowerCase();
  return items.filter(i=>{
    if(written==='done'&&!feedback[i.id])return false;
    if(written==='todo'&&feedback[i.id])return false;
    if(!q)return true;
    return [i.id,i.name,i.description,plainDescription(i.description),i.meta,...(i.tags||[]).map(t=>t.name),feedback[i.id]?.text].some(s=>s&&s.toLowerCase().includes(q));
  });
}

function SynergyTags({tags,plain=false}){
  if(!tags?.length)return null;
  return tags.map(t=><span key={t.id} className="codex-tag" style={!plain&&t.color?{'--tag-color':t.color}:undefined}>
    {!plain&&rules.SYNERGY_MAP[t.id]&&<SynergyIcon id={t.id} className="codex-tag-icon"/>}{t.name}
  </span>);
}

function FeedbackEditor({id,entry,onSave,autoFocus=true}){
  const [text,setText]=useState(entry?.text||'');
  const [saved,setSaved]=useState('saved');
  const timer=useRef(null),latest=useRef(text);
  latest.current=text;
  useEffect(()=>{setText(entry?.text||'');setSaved('saved');},[id]); // eslint-disable-line react-hooks/exhaustive-deps
  const save=useCallback(async(next=latest.current)=>{
    clearTimeout(timer.current);timer.current=null;setSaved('saving');
    try{await onSave(id,next);setSaved('saved');}catch(err){setSaved('error');}
  },[onSave,id]);
  useEffect(()=>()=>{if(timer.current){clearTimeout(timer.current);timer.current=null;onSave(id,latest.current).catch(()=>{});}},[id]); // eslint-disable-line react-hooks/exhaustive-deps
  return <div className="lab-note">
    <div className="lab-note-head">
      <label htmlFor="codex-feedback">피드백</label>
      <span className={`lab-saved ${saved}`}>{{saved:'저장됨',saving:'저장 중…',dirty:'입력 중',error:'저장 실패'}[saved]}</span>
    </div>
    <textarea id="codex-feedback" autoFocus={autoFocus} value={text}
      onChange={e=>{setText(e.target.value);setSaved('dirty');clearTimeout(timer.current);const v=e.target.value;timer.current=setTimeout(()=>save(v),700);}}
      onBlur={()=>saved==='dirty'&&save()}
      onKeyDown={e=>{
        if((e.metaKey||e.ctrlKey)&&(e.key==='s'||e.key==='Enter')){e.preventDefault();save();}
      }}/>
  </div>;
}

// Situation toggles start from the scenario and can be changed by hand.
export function DescriptionEditor({item,onSave}){
  const [editing,setEditing]=useState(false);
  const [text,setText]=useState(item.description);
  const [error,setError]=useState('');
  const textareaRef=useRef(null);
  const busy=useRef(false);
  useEffect(()=>{setText(item.description);},[item.description]);
  const save=async()=>{
    if(busy.current)return;
    const clean=text.trim();
    if(!clean||clean===item.description){setEditing(false);return;}
    busy.current=true;
    try{await onSave(item,clean);setEditing(false);setError('');}catch(err){setError('저장 실패');}
    finally{busy.current=false;}
  };
  const cancel=()=>{busy.current=true;setText(item.description);setError('');setEditing(false);setTimeout(()=>{busy.current=false;},0);};
  const insertToken=icon=>{
    const el=textareaRef.current;
    const start=typeof el?.selectionStart==='number'?el.selectionStart:text.length;
    const end=typeof el?.selectionEnd==='number'?el.selectionEnd:start;
    const selected=text.slice(start,end);
    const token=selected?`{${icon.id}=${selected}}`:`{${icon.id}=}`;
    const next=text.slice(0,start)+token+text.slice(end);
    const caret=selected?start+token.length:start+icon.id.length+2;
    setText(next);
    requestAnimationFrame(()=>{
      if(!textareaRef.current)return;
      textareaRef.current.focus();
      textareaRef.current.setSelectionRange(caret,caret);
    });
  };
  const toggleBold=()=>{
    const el=textareaRef.current;
    if(!el)return;
    const value=el.value;
    let start=el.selectionStart,end=el.selectionEnd;
    const open='{text=';
    let inner,from,to;
    const whole=/^\{text=([\s\S]*)\}$/.exec(value.slice(start,end));
    if(whole){inner=whole[1];from=start;to=end;}
    else if(value.slice(start-open.length,start)===open&&value[end]==='}'){inner=value.slice(start,end);from=start-open.length;to=end+1;}
    let next,selStart,selEnd;
    if(inner!==undefined){
      next=value.slice(0,from)+inner+value.slice(to);
      selStart=from;selEnd=from+inner.length;
    }else{
      const selected=value.slice(start,end);
      next=value.slice(0,start)+open+selected+'}'+value.slice(end);
      selStart=start+open.length;selEnd=selStart+selected.length;
    }
    setText(next);
    requestAnimationFrame(()=>{
      if(!textareaRef.current)return;
      textareaRef.current.focus();
      textareaRef.current.setSelectionRange(selStart,selEnd);
    });
  };
  if(!editing)return <p className="lab-summary codex-desc-edit" onClick={()=>setEditing(true)}><DescriptionText text={item.description}/></p>;
  return <div className="codex-desc-editor">
    <div className="codex-desc-toolbar" role="toolbar" aria-label="아이콘 삽입">
      {DESCRIPTION_ICONS.map(icon=><button key={icon.id} type="button" className={`codex-desc-insert desc-stat-${icon.id}`} style={statColorStyle(icon.id)}
        title={icon.sample} onMouseDown={e=>e.preventDefault()} onClick={()=>insertToken(icon)}>
        <span className="desc-icon"><DescIcon id={icon.id}/></span>
        <span className="codex-desc-insert-label">{icon.label}</span>
      </button>)}
      <button type="button" className="codex-desc-insert desc-text-bold"
        title="{text=강조} (⌘B)" onMouseDown={e=>e.preventDefault()} onClick={()=>insertToken({id:'text'})}>
        <span className="codex-desc-insert-label">B 텍스트</span>
      </button>
    </div>
    <textarea ref={textareaRef} autoFocus value={text} aria-label="툴팁 설명" rows={4} onChange={e=>setText(e.target.value)}
      onBlur={e=>{if(document.activeElement!==e.target)save();}}
      onKeyDown={e=>{
        // e.code, not e.key: with the Korean IME the B key reports 'ㅠ' and arrives mid-composition.
        if((e.metaKey||e.ctrlKey)&&!e.altKey&&!e.shiftKey&&e.code==='KeyB'){e.preventDefault();toggleBold();return;}
        if(e.nativeEvent.isComposing||e.keyCode===229)return;
        if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();save();}
        else if(e.key==='Escape'){e.preventDefault();e.stopPropagation();cancel();}
      }}/>
    <div className="codex-desc-preview" aria-label="미리보기">
      {text.trim()?<DescriptionText text={text} interactiveDetails={false}/>:<span className="codex-desc-preview-empty">설명을 입력하세요</span>}
    </div>
    <div className="codex-desc-actions">
      <span className="codex-desc-hint">Enter 저장 · Shift+Enter 줄바꿈 · ⌘B 굵게 · Esc 취소</span>
      <button type="button" className="lab-ghost" onMouseDown={e=>e.preventDefault()} onClick={cancel}>취소</button>
      <button type="button" className="lab-ghost codex-desc-save" onMouseDown={e=>e.preventDefault()} onClick={save}>저장</button>
    </div>
    {error&&<p className="lab-saved error" role="alert">{error}</p>}
  </div>;
}

const COEFF_LABELS={cooldown:'재사용 대기(ms)',duration:'지속(ms)',durationMs:'지속 시간(ms)',charges:'충전',power:'피해 계수',range:'사거리',radius:'반경',distance:'거리',
  len:'길이',w:'폭',r:'반경',max:'최대 선택',delay:'지연(ms)',every:'간격(ms)',ticks:'타격 횟수',last:'유지(ms)',speed:'속도',count:'개수',
  cooldownCut:'재사용 대기 감소',damage:'피해',chance:'확률',heal:'회복',movement:'이동 속도',length:'검 길이',
  lengthScale:'검 길이 배율',width:'검 굵기',hpScale:'최대 체력 배율',hpCap:'체력 상한',giantMs:'지속 증가(ms)',invulnerableMs:'무적 증가(ms)',
  damageCut:'받는 피해 감소',contactTaken:'접촉 피해 배율',contactKnockback:'접촉 넉백 배율',critDamage:'치명타 피해',allChance:'전체 치명타 확률',xp:'경험치 배율',size:'크기',
  blades:'검 개수',regenMs:'재생성(ms)',amount:'양',knockback:'넉백',spinScale:'회전 배율',damageScale:'피해 배율',burnPower:'화상 계수',invulnerable:'무적(ms)',
  stunMs:'기절(ms)',staggerMs:'경직(ms)',tickMs:'타격 간격(ms)',slow:'이동 속도 배율',slowMs:'둔화(ms)',angleDeg:'각도(°)',
  'slow[0]':'이동 속도 배율','slow[1]':'둔화(ms)','speed[0]':'이동 속도 배율','speed[1]':'이동 속도 효과(ms)',
  'spin[0]':'회전 배율','spin[1]':'회전 효과(ms)',push:'밀쳐내는 힘',burnMs:'화상(ms)',
  damagePerLevel:'레벨당 피해',forks:'기본 연쇄 대상 수',levelsPerFork:'연쇄 대상 추가 레벨 간격',
  forkRadius:'연쇄 반경',forkPower:'연쇄 피해 배율',invulnerabilityTailMs:'돌진 후 무적(ms)'};
const SYNERGY_COLORS=['#38bdf8','#f472b6','#a3e635','#facc15','#fb923c','#c084fc','#2dd4bf','#f87171'];

function SynergyCreateForm({onCreate,onCancel,defaultBind=false,bindLabel=''}){
  const [name,setName]=useState('');
  const [description,setDescription]=useState('');
  const [color,setColor]=useState(SYNERGY_COLORS[0]);
  const [bind,setBind]=useState(defaultBind);
  const [saving,setSaving]=useState(false);
  const [error,setError]=useState('');
  const submit=async()=>{
    const clean=name.trim();
    if(!clean||saving)return;
    setSaving(true);setError('');
    try{
      await onCreate({name:clean,description:description.trim(),color},bind);
      setName('');setDescription('');
    }catch(err){
      setError(err?.message||'생성에 실패했습니다.');
    }finally{setSaving(false);}
  };
  return <div className="codex-syn-form">
    <div className="codex-syn-form-row">
      <input type="text" value={name} maxLength={40} placeholder="새 시너지 이름 (예: 출혈, 소환 강화)" aria-label="새 시너지 이름"
        onChange={e=>setName(e.target.value)}
        onKeyDown={e=>{if(e.key==='Escape'&&!isComposingKey(e)){e.preventDefault();e.stopPropagation();onCancel?.();}}}/>
      <div className="codex-syn-colors" role="group" aria-label="시너지 색상">
        {SYNERGY_COLORS.map(c=><button key={c} type="button" className={color===c?'on':''} style={{background:c}} aria-label={`색상 ${c}`} aria-pressed={color===c} onClick={()=>setColor(c)}/>)}
      </div>
    </div>
    <textarea rows={2} value={description} placeholder="시너지 묶음 설명 (어떤 컨셉·증강을 모으는지 적어 주세요)" aria-label="새 시너지 설명"
      onChange={e=>setDescription(e.target.value)}
      onKeyDown={e=>{
        if(isComposingKey(e))return;
        if((e.metaKey||e.ctrlKey)&&e.key==='Enter'){e.preventDefault();submit();}
        else if(e.key==='Escape'){e.preventDefault();e.stopPropagation();onCancel?.();}
      }}/>
    <div className="codex-syn-form-actions">
      {bindLabel&&<label><input type="checkbox" checked={bind} onChange={e=>setBind(e.target.checked)}/> {bindLabel}</label>}
      <div className="codex-syn-form-btns">
        {onCancel&&<button type="button" className="lab-ghost" onClick={onCancel}>취소</button>}
        <button type="button" className="lab-ghost codex-syn-submit" disabled={!name.trim()||saving} onClick={submit}>{saving?'저장 중…':'만들기'}</button>
      </div>
    </div>
    {error&&<p className="lab-saved error" role="alert">{error}</p>}
  </div>;
}

function CustomSynergyRow({synergy,count,onUpdate,onDelete}){
  const [desc,setDesc]=useState(synergy.description||'');
  const [saving,setSaving]=useState(false);
  useEffect(()=>{setDesc(synergy.description||'');},[synergy.description]);
  const dirty=desc.trim()!==(synergy.description||'').trim();
  const saveDesc=async()=>{
    if(!dirty||saving)return;
    setSaving(true);
    try{await onUpdate(synergy.id,{description:desc});}finally{setSaving(false);}
  };
  return <li className="codex-syn-custom-item">
    <div className="codex-syn-custom-head">
      <span className="codex-syn-dot" style={{background:synergy.color}}/>
      <b>{synergy.name}</b>
      <span className="codex-syn-tag">태그</span>
      <span className="lab-hint">{count}개 증강</span>
      <div className="codex-syn-custom-actions">
        {dirty&&<button type="button" className="lab-ghost" disabled={saving} onClick={saveDesc}>설명 저장</button>}
        <button type="button" className="idea-delete" onClick={()=>onDelete(synergy.id)}>삭제</button>
      </div>
    </div>
    <textarea rows={2} value={desc} placeholder="시너지 설명 입력" aria-label={`${synergy.name} 시너지 설명`}
      onChange={e=>setDesc(e.target.value)}
      onKeyDown={e=>{if(!isComposingKey(e)&&(e.metaKey||e.ctrlKey)&&e.key==='Enter'){e.preventDefault();saveDesc();}}}/>
  </li>;
}

function SynergyManager({custom,assignCount,onCreate,onUpdate,onDelete,onClose}){
  return <section className="codex-syn-panel" aria-label="시너지 묶음 관리">
    <div className="codex-syn-panel-head">
      <h3>새 시너지 묶음 만들기</h3>
      <button type="button" className="lab-ghost" onClick={onClose}>닫기</button>
    </div>
    <SynergyCreateForm onCreate={onCreate}/>
    {custom.length>0&&<ul className="codex-syn-custom-list">
      {custom.map(s=><CustomSynergyRow key={s.id} synergy={s} count={assignCount[s.id]||0} onUpdate={onUpdate} onDelete={onDelete}/>)}
    </ul>}
  </section>;
}

function anchorLabPopup(el,width=340,estHeight=200){
  if(!el||!el.getBoundingClientRect)return null;
  const rect=el.getBoundingClientRect();
  const vw=typeof window!=='undefined'?window.innerWidth:1024;
  const vh=typeof window!=='undefined'?window.innerHeight:768;
  const boxW=Math.min(width,vw-24);
  const left=Math.max(12,Math.min(rect.left,vw-boxW-12));
  const above=rect.bottom+estHeight>vh&&rect.top>estHeight;
  return {left,top:above?rect.top-8:rect.bottom+8,above};
}

function SynergyHoverPopup({synergy,pos}){
  if(!synergy||!pos)return null;
  const effects=Array.isArray(synergy.effects)?synergy.effects:[];
  const tierSummary=Array.isArray(synergy.tiers)&&synergy.tiers.length?`${synergy.tiers.join('/')}세트`:'';
  return createPortal(<div className={`codex-syn-popup${pos.above?' above':''}`}
    style={{left:pos.left,top:pos.top,'--syn-color':synergy.color||'#8fa59a'}} role="tooltip">
    <div className="codex-syn-popup-head">
      <span className="codex-syn-dot" style={{background:synergy.color||'#8fa59a'}}/>
      <span className="codex-syn-popup-name">{synergy.name}</span>
      {synergy.summary&&<span className="codex-syn-popup-summary">{synergy.summary}</span>}
      {synergy.custom
        ?<span className="codex-syn-tag">태그</span>
        :tierSummary&&<span className="codex-syn-popup-tiers-label">{tierSummary}</span>}
    </div>
    {effects.length>0
      ?<ul className="codex-syn-popup-list">
        {effects.map(eff=><li key={eff.count}>
          <span className="codex-syn-popup-num">{eff.count}</span>
          <span><b>{eff.title}</b> <DescriptionText text={eff.description}/></span>
        </li>)}
      </ul>
      :<p className="codex-syn-popup-desc">{synergy.description?<DescriptionText text={synergy.description}/>:'설명이 아직 없습니다.'}</p>}
  </div>,document.body);
}

function AugmentHoverPopup({item,pos}){
  if(!item||!pos)return null;
  return createPortal(<div className={`codex-syn-popup codex-aug-popup${pos.above?' above':''}`}
    style={{left:pos.left,top:pos.top,'--syn-color':TIER_COLOR[item.tier]||'#8fa59a'}} role="tooltip">
    <div className="codex-syn-popup-head">
      <span className="codex-syn-popup-name">{item.name}</span>
      <SynergyTags tags={item.tags}/>
      <span className={`lab-tier codex-${item.tier||item.section}`}>{item.tier?TIER_LABEL[item.tier]:item.kind}</span>
    </div>
    {item.meta&&<p className="codex-aug-popup-meta">{item.meta}</p>}
    <p className="codex-syn-popup-desc"><DescriptionText text={item.description}/></p>
  </div>,document.body);
}

function SynergyAssignEditor({itemId,synergies,selectedIds,onToggle,onCreate}){
  const [creating,setCreating]=useState(false);
  const [hoverTip,setHoverTip]=useState(null);
  useEffect(()=>{setHoverTip(null);},[itemId]);
  const selectedSet=useMemo(()=>new Set(selectedIds),[selectedIds]);
  const names=selectedIds.map(id=>synergies.find(s=>s.id===id)?.name).filter(Boolean).join(' · ')||'공용';
  const showTip=(s,el)=>{
    const pos=anchorLabPopup(el);
    if(pos)setHoverTip({synergy:s,pos});
  };
  return <LabFold id="codex-synergies" title={`시너지 · ${names}`} defaultOpen>
    <div className="codex-syn-chips" role="group" aria-label="증강 시너지 선택" onMouseLeave={()=>setHoverTip(null)}>
      {synergies.map(s=>{
        const on=selectedSet.has(s.id);
        return <button key={s.id} type="button" className={`codex-syn-chip${on?' on':''}`}
          style={{'--syn-color':s.color||'#8fa59a'}} aria-pressed={on}
          onMouseEnter={e=>showTip(s,e.currentTarget)}
          onMouseLeave={()=>setHoverTip(cur=>cur?.synergy?.id===s.id?null:cur)}
          onFocus={e=>showTip(s,e.currentTarget)}
          onBlur={()=>setHoverTip(cur=>cur?.synergy?.id===s.id?null:cur)}
          onClick={()=>onToggle(itemId,s.id)}>
          <span className="codex-syn-dot" style={{background:s.color||'#8fa59a'}}/>
          <span>{s.name}</span>
          {s.custom&&<span className="codex-syn-tag">태그</span>}
        </button>;
      })}
    </div>
    <SynergyHoverPopup synergy={hoverTip?.synergy} pos={hoverTip?.pos}/>
    {creating
      ?<SynergyCreateForm defaultBind bindLabel="이 증강에 바로 묶기" onCancel={()=>setCreating(false)}
          onCreate={async(payload,bind)=>{await onCreate(payload,bind?itemId:null);setCreating(false);}}/>
      :<button type="button" className="lab-ghost codex-syn-add-btn" onClick={()=>setCreating(true)}>+ 새 시너지 묶음</button>}
  </LabFold>;
}
export function CoeffEditor({item}){
  const [list,setList]=useState(null);
  const [draft,setDraft]=useState({});
  const [status,setStatus]=useState('');
  const q=`section=${item.section}`;
  useEffect(()=>{
    let live=true;
    fetch(`${API}/coeffs/${item.id}?${q}`).then(r=>r.ok?r.json():[]).then(v=>{if(live){setList(Array.isArray(v)?v:[]);setDraft({});}}).catch(()=>live&&setList([]));
    return ()=>{live=false;};
  },[item.id,q]);
  const save=async c=>{
    const raw=draft[c.index];
    if(raw===undefined||Number(raw)===c.value||raw===''||!Number.isFinite(Number(raw))){setDraft(d=>{const n={...d};delete n[c.index];return n;});return;}
    try{
      const res=await fetch(`${API}/coeffs/${item.id}`,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({section:item.section,index:c.index,value:Number(raw)})});
      if(!res.ok)throw new Error();
      setList(await res.json());setDraft(d=>{const n={...d};delete n[c.index];return n;});setStatus('저장됨');
    }catch(err){setStatus('저장 실패');}
  };
  if(!list)return null;
  return <LabFold id="codex-coeffs" title={`계수${list.length?` ${list.length}개`:''}${status?` · ${status}`:''}`}>
    {list.length?<div className="codex-coeffs">
      {list.map(c=><label key={c.index} title={c.key}>
        <span>{COEFF_LABELS[c.key]||c.key}</span>
        <input type="number" step="any" value={draft[c.index]??c.value} aria-label={`${COEFF_LABELS[c.key]||c.key} 계수`}
          onChange={e=>setDraft(d=>({...d,[c.index]:e.target.value}))} onBlur={()=>save(c)}
          onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();save(c);}else if(e.key==='Escape'){e.stopPropagation();setDraft(d=>{const n={...d};delete n[c.index];return n;});}}}/>
      </label>)}
    </div>:<p className="lab-hint">편집 가능한 계수가 없습니다.</p>}
  </LabFold>;
}

function initialOptions(sc){
  return {auto:sc.autoCodes.length>0,lowHp:sc.hpRatio<1,hpRatio:sc.hpRatio<1?sc.hpRatio:.3,
    enemyLow:sc.setup.enemyHp<1,enemyHp:sc.setup.enemyHp<1?sc.setup.enemyHp:.3,
    crowd:sc.setup.pack>0,boss:sc.setup.boss,far:sc.setup.far,frozen:sc.setup.frozen,shooters:!!sc.setup.shooters,levelUp:sc.levelUp,stack:1};
}
function setupFrom(sc,o,item){
  const maxStack=item?.section==='augment'?(item.maxStack||1):1;
  const count=Math.max(1,Math.min(maxStack,o.stack||1));
  const augments=maxStack>1?sc.setup.augments.filter(id=>id!==item.id).concat(Array(count).fill(item.id)):sc.setup.augments;
  const mod=rules.modifiers(augments);
  const hpmax=Math.round(sc.setup.hpmax*mod.hpScale);
  return {...sc.setup,augments,hpmax,pack:o.crowd?(sc.setup.pack||4):0,enemyHp:o.enemyLow?o.enemyHp:1,boss:o.boss,far:o.far,frozen:o.frozen,shooters:o.shooters};
}

function nearestEnemy(me,enemies){
  let best=null,dist=Infinity;
  for(const e of enemies||[]){if(!(e.hp>0))continue;const d=Math.hypot(e.x-me.pos.x,e.y-me.pos.y);if(d<dist){dist=d;best=e;}}
  return best;
}

export function CodexArena({related,onSelect,item,nameOf,onClose,onStep,canStep,feedback,onSave,onSaveDescription,onSaveName,showExample=true,onShowExample,devTools=FEEDBACK_ENABLED,synergyProps,searchProps,headerExtra}){
  const apiId=item.codexId||item.id;
  const scenario=useMemo(()=>scenarioFor(item,nameOf),[item,nameOf]);
  const nameOfRef=useRef(nameOf);nameOfRef.current=nameOf;
  const [opts,setOpts]=useState(()=>initialOptions(scenario));
  const [reduced,setReduced]=useState(()=>window.matchMedia?.('(prefers-reduced-motion: reduce)').matches||false);
  const [showBladeHitboxes,setShowBladeHitboxes]=useState(()=>new URLSearchParams(window.location.search).get('hitboxes')==='1');
  const [swordSkin,setSwordSkin]=useState(()=>{
    const id=new URLSearchParams(window.location.search).get('skin');
    return SKIN_MAP[id]?id:'';
  });
  const changeSwordSkin=event=>{
    const id=event.target.value;
    const url=new URL(window.location.href);
    if(id)url.searchParams.set('skin',id);else url.searchParams.delete('skin');
    window.history.replaceState(window.history.state,'',url);
    setSwordSkin(id);
  };
  const effectiveShowExample=devTools?showExample:true;
  // With the live example open, moving between items keeps keys on the stage unless asked otherwise.
  const [focusFeedback,setFocusFeedback]=useState(()=>{try{return localStorage.getItem(FOCUS_FEEDBACK_KEY)==='on';}catch{return false;}});
  const changeFocusFeedback=on=>{setFocusFeedback(on);try{localStorage.setItem(FOCUS_FEEDBACK_KEY,on?'on':'off');}catch{}};
  const effectiveReduced=devTools?reduced:(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches||false);
  const [error,setError]=useState(null);
  const [run,setRun]=useState(0);
  const [hud,setHud]=useState({hp:0,hpmax:1,hits:0,taken:0});
  const [relatedTip,setRelatedTip]=useState(null);
  useEffect(()=>{setRelatedTip(null);},[item.id]);
  const showRelatedTip=(r,el)=>{
    const pos=anchorLabPopup(el,290,140);
    if(pos)setRelatedTip({item:r,pos});
  };
  const scenes=useRef({});
  const meRef=useRef(null);
  const keysRef=useRef({});
  const pendingSpells=useRef([]);
  const key=`codex:${item.id}`;
  const setup=useMemo(()=>setupFrom(scenario,opts,item),[scenario,opts,item]);
  const setupKey=JSON.stringify(setup);
  const optsRef=useRef(opts);optsRef.current=opts;
  const lockHp=me=>{
    const o=optsRef.current;
    if(o.lowHp){const cap=Math.max(1,Math.round(me.hpmax*o.hpRatio));if(me.hp>cap||me.hp<=0)me.hp=cap;}
    else if(me.hp<=0)me.hp=rules.hpCap(me.hpmax,me.augments);
  };

  // Fresh knight with this item's kit whenever the setup or run changes.
  useEffect(()=>{
    const me=makeLabPlayer(setup);
    if(scenario.cooldowns)me.noCooldown=false;
    me.lv=setup.lv;me.hpmax=setup.hpmax;me.hp=rules.hpCap(setup.hpmax,me.augments||setup.augments);lockHp(me);
    meRef.current=me;
    resetEffects();resetRouletteUi();pendingSpells.current=[];
    me.pendingRouletteResolve=null;
    delete scenes.current[key];
    const cast=code=>{
      const me=meRef.current;if(!me)return;
      const now=performance.now();
      const from={x:me.pos.x,y:me.pos.y},id=activate(me,code,now);
      if(!id)return;
      if(id==='blink'){addEffect('blink',from,'');addEffect('blink',me.pos,'');}
      if(id==='ghost')addEffect('ghost',me.pos,nameOfRef.current(id));
      if(id==='turret')addEffect('turret',from,'');
      if(id==='ignite')addEffect('ignite',me.pos,nameOfRef.current(id));
      if(id==='exhaust')addEffect('exhaust',me.pos,nameOfRef.current(id));
      if(id==='barrier'){
        const spell=spellFor(me,code);
        const active=me.shieldUntil>now?me.shield||0:0;
        me.shield=Math.max(active,Math.round(me.hpmax*spell.amount));
        me.shieldUntil=Math.max(me.shieldUntil||0,now+spell.duration);
        addEffect('shield',me.pos,nameOfRef.current(id));
      }
      if(id==='heal')addEffect('heal',{...me.pos,id:me.id},nameOfRef.current(id));
      if(['ignite','exhaust','heal'].includes(id))pendingSpells.current.push(id);
      return id;
    };
    meRef.current.cast=cast;
    const input=bindGameInput(window,()=>true,cast,LAB_CODES);
    keysRef.current=input.keys;
    const onRouletteKey=e=>{
      if((e.code==='Space'||e.key===' ')&&isDoomRoulettePaused()){
        e.preventDefault();
        brakeDoomRoulette(performance.now());
      }
    };
    const onRouletteClick=()=>{
      if(isDoomRoulettePaused())brakeDoomRoulette(performance.now());
    };
    window.addEventListener('keydown',onRouletteKey);
    window.addEventListener('pointerdown',onRouletteClick);
    return ()=>{
      input.dispose();
      keysRef.current={};
      window.removeEventListener('keydown',onRouletteKey);
      window.removeEventListener('pointerdown',onRouletteClick);
      resetRouletteUi();
    };
  },[item.id,setupKey,run]); // eslint-disable-line react-hooks/exhaustive-deps

  // Server step loop + auto-cast + level-up situation.
  useEffect(()=>{
    let stop=false,timer,failSince=0;
    const nextTry={};let nextLevel=performance.now()+1200;
    const poll=async()=>{
      const started=performance.now(),me=meRef.current;
      if(!document.hidden&&me){
        const o=optsRef.current,entry=scenes.current[key];
        const enemies=entry?.scene?.enemies||[];
        if(o.auto)for(const code of scenario.autoCodes){
          if(started<(nextTry[code]||0))continue;
          const target=nearestEnemy(me,enemies);
          if(target){
            const dx=target.x-me.pos.x,dy=target.y-me.pos.y,l=Math.hypot(dx,dy)||1;
            const angle=item.id==='wallNet'?(me.wallNetAutoCast%2===1?.55:-.55):0;
            me.skills.facing={x:(dx*Math.cos(angle)-dy*Math.sin(angle))/l,y:(dx*Math.sin(angle)+dy*Math.cos(angle))/l};
          }
          const castId=me.cast(code);
          let wait=AUTO_EVERY;
          if(castId){
            const def=skillFor(me,code)||spellFor(me,code);
            const spec=def&&rules.specFor(def.id,me.augments);
            const hasRecast=!!(spec&&spec.recast)||(def?.id==='turret'&&rules.modifiers(me.augments).own.xR02);
            wait=item.id==='wallNet'?700:hasRecast?900:Math.max(1000,((spec?.duration??def?.duration)||0)+350);
            if(item.id==='wallNet')me.wallNetAutoCast=(me.wallNetAutoCast||0)+1;
          }
          nextTry[code]=started+wait;
        }
        if(o.levelUp&&started>=nextLevel){
          nextLevel=started+LEVEL_UP_EVERY;me.lv+=1;
          addEffect('levelUp',{...me.pos,id:me.id},`Lv. ${me.lv}`);
        }
        try{
          const bursts=me.skills.bursts.splice(0);
          for(const burst of bursts)if(burst.kind==='slam')burst.vt=entry?.enemyMotion.stampAt(started);
          const rouletteResolve=me.pendingRouletteResolve||undefined;
          me.pendingRouletteResolve=null;
          const body={x:me.pos.x,y:me.pos.y,vx:me.speed.x*30,vy:me.speed.y*30,
            sw_angle:me.sw_angle,sw_r:me.sw_r,sw_w:me.sw_w,sw_h:me.sw_h,
            poses:me.swordPoses.splice(0),bursts,skillState:me.combatState,
            hp:me.hp,lv:me.lv,shield:me.shieldUntil>performance.now()?me.shield||0:0,setup,spellCasts:pendingSpells.current.splice(0),rouletteResolve,session:LAB_SESSION};
          const res=await fetch(`${API}/codex/${apiId}/step`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
          if(!res.ok)throw new Error('step failed');
          const scene=await res.json(),at=performance.now();
          if(stop)return;
          setWorld(scene.enemies||[],scene.walls||[]);
          (scene.attackHits||[]).forEach(showLabHit);
          const result={...(scene.attack||{}),hits:scene.attackHits||[]};
          applyBookResult(me,result,at);
          if(result.flags?.gravityFlipInvuln)me.invulnerableUntil=Math.max(me.invulnerableUntil||0,Date.now()+result.flags.gravityFlipInvuln);
          if(me.skills&&Array.isArray(me.skills.rouletteQueue)&&me.skills.rouletteQueue.length){
            const rq=me.skills.rouletteQueue.splice(0,me.skills.rouletteQueue.length);
            for(const ev of rq){
              if(ev.type==='doomSpin'){
                startDoomRoulette(ev.data,at,spinId=>{me.pendingRouletteResolve=spinId;});
              }else if(ev.type==='doomResult')onDoomRouletteResult(ev.data,at);
              else if(ev.type==='blindSpin')startBlindRoulette(ev.data,at);
              else if(ev.type==='blindResult')onBlindRouletteResult(ev.data,at);
              else if(ev.type==='fateSpin')startFateFloorRoulette(ev.data,at);
              else if(ev.type==='fateResult')onFateFloorResult(ev.data,me.pos,at);
            }
          }
          addKills(me,result.hits.filter(h=>h.killed).length,at);
          addBloodiedBladeKills(me,result.kills,at);
          chainRefund(me,result.hits.filter(h=>h.damage>0).length,at);
          executeRefund(me,result.thrustKills,at);
          // The Lab simulates incoming hits before processing this poll's attacks.
          const incoming=absorbLabDamage(me,scene.damageTaken||0,at);
          const shieldGain=(result.shieldGained||0)+(result.shieldAdd||0);
          if(shieldGain>0||result.shield>0){me.shield=Math.min(me.hpmax*(result.shieldCap||.6),Math.max(me.shield||0,result.shield||0)+shieldGain);me.shieldUntil=at+(result.shieldMs||5000);}
          if(result.hits.some(h=>h.damage>0))me.skills.lastHitAt=at;
          if(me.reviveHealAt&&Date.now()>=me.reviveHealAt){
            me.reviveHealAt=0;
            const revHeal=Math.round(me.hpmax*rules.AUGMENT_VALS.immortal.heal*rules.modifiers(me.augments).healScale);
            me.hp=Math.min(rules.hpCap(me.hpmax,me.augments),me.hp+revHeal);
            addEffect('heal',{...me.pos,id:me.id},'');
          }
          if(result.heal>0){
            const cap=rules.hpCap(me.hpmax,me.augments);
            const over=Math.max(0,me.hp+result.heal-cap);
            me.hp=Math.min(cap,me.hp+result.heal);
            const healFeedback=result.healFeedback??result.heal;
            if(healFeedback>0)addEffect('heal',{...me.pos,id:me.id},'');
            if(over>0&&rules.modifiers(me.augments).vampLord){
              const bonus=Math.round(over*rules.AUGMENT_VALS.vampLord.shieldShare);
              if(bonus>0){
                const active=me.shieldUntil>at?me.shield||0:0;
                const maxOver=Math.round(me.hpmax*rules.AUGMENT_VALS.vampLord.shieldCap);
                me.shield=Math.max(active,Math.min(maxOver,active+bonus));
                me.shieldUntil=Math.max(me.shieldUntil||0,at+86400000);
                addEffect('shield',me.pos,'보호막');
              }
            }
          }
          if(result.hpCost>0)me.hp=Math.max(1,me.hp-result.hpCost);
          if(result.shieldGained||result.shield||result.shieldAdd)addEffect('shield',me.pos,'보호막');
          for(const c of scene.corrections||[]){me.pos.x+=c.dx||0;me.pos.y+=c.dy||0;me.speed.x+=(c.dvx||0)/30;me.speed.y+=(c.dvy||0)/30;}
          if(incoming.shieldBroken)addEffect('shieldBreak',{...me.pos,r:me.r});
          if(incoming.damage>0){
            const nowMs=Date.now();
            if((me.invulnerableUntil||0)<=nowMs){
              const change=rules.resolveDamage({hp:me.hp,hpmax:me.hpmax,shield:0,shieldUntil:0,augments:me.augments,combatState:me.combatState,reviveUsed:me.reviveUsed,invulnerableUntil:me.invulnerableUntil||0},incoming.damage,nowMs,scene.brinkMs>0?nowMs+scene.brinkMs:0);
              addEffect('hurt',{...me.pos,id:me.id,noImpact:!!scene.bleedOnly},`−${incoming.damage}`,at);
              me.hp=change.hp;me.reviveUsed=change.reviveUsed;me.invulnerableUntil=change.invulnerableUntil;
              if(change.reviveHealAt){me.reviveHealAt=change.reviveHealAt;addEffect('shield',me.pos,'불사 무적');}
            }
          }
          lockHp(me);
          let next=scenes.current[key];
          if(!next){next={enemyMotion:new MotionBuffer(INTERP_DELAY),dummyMotion:new MotionBuffer(INTERP_DELAY),projectiles:{list:[],at:0},seenBlasts:new Set()};scenes.current[key]=next;}
          next.scene=scene;next.at=at;
          next.enemyMotion.push(scene.enemies||[],at,scene.t);
          next.projectiles=mergeShots(next.projectiles,scene.projectiles||[],at,INTERP_DELAY);
          for(const blast of scene.blasts||[]){if(next.seenBlasts.has(blast.id))continue;next.seenBlasts.add(blast.id);addEffect(blast.kind==='pop'?'balloonPop':'bomb',blast,'');}
          if(next.seenBlasts.size>200)next.seenBlasts=new Set([...next.seenBlasts].slice(-50));
          setHud(h=>{const n={hp:Math.round(me.hp),hpmax:me.hpmax,hits:scene.hits,taken:scene.damage};
            return h.hp===n.hp&&h.hpmax===n.hpmax&&h.hits===n.hits&&h.taken===n.taken?h:n;});
          failSince=0;
          setError(null);
        }catch(err){
          // Single dropped polls (backend restarts, slow ticks) are normal; only report a sustained outage.
          if(!failSince)failSince=Date.now();
          if(!stop&&Date.now()-failSince>3000)setError(devTools?'훈련장 응답이 없습니다.':'미리보기 응답이 없습니다. 잠시 후 다시 시도해 주세요.');
        }
      }
      if(!stop)timer=setTimeout(poll,Math.max(0,POLL_MS-(performance.now()-started)));
    };
    poll();
    return ()=>{stop=true;clearTimeout(timer);};
  },[item.id,setupKey,run,scenario]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(()=>{
    const onKey=e=>{
      const step=e.metaKey&&canStep&&STEP_KEYS.includes(e.key);
      if(!step&&['TEXTAREA','INPUT','SELECT'].includes(e.target.tagName))return;
      if(e.key==='Escape')onClose();
      else if(step){
        if(!isComposingKey(e))e.preventDefault();
        const dir=e.key==='ArrowRight'||e.key==='ArrowDown'?1:-1;
        commitThen(e.target,()=>onStep(dir),e);
      }
    };
    window.addEventListener('keydown',onKey);return ()=>window.removeEventListener('keydown',onKey);
  },[onClose,onStep,canStep]);

  const restart=()=>{
    fetch(`${API}/codex/${apiId}/reset`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({setup,session:LAB_SESSION})}).catch(()=>{});
    setRun(r=>r+1);
  };
  const toggle=k=>e=>setOpts(o=>({...o,[k]:e.target.checked}));
  const maxStack=item.section==='augment'?(item.maxStack||1):1;
  const setStack=fn=>setOpts(o=>({...o,stack:Math.max(1,Math.min(maxStack,fn(o.stack||1)))}));
  const keyHint=['방향키 이동',
    ...scenario.loadout.map((id,i)=>`${SKILL_CODES[i].slice(3)} ${nameOf(id)}`),
    ...scenario.spells.map((id,i)=>`${SPELL_CODES[i].slice(3)} ${nameOf(id)}`)].join(' · ');
  const needs=item.requires?.length?item.requires.map(nameOf).join(item.requiresAll?' + ':' 또는 '):null;

  const metaLine=[item.meta,!devTools&&maxStack>1?`최대 ${maxStack}회 선택`:''].filter(Boolean).join(' · ');
  const isAugment=item.section==='augment';
  const autoCastToggle=scenario.autoCodes.length>0&&<label><input type="checkbox" checked={opts.auto} onChange={toggle('auto')}/> 자동 시전</label>;
  const stagePanels=devTools&&effectiveShowExample&&<div className="codex-stage-panels">
    <LabFold id="codex-situation" title={`훈련장 상황${scenario.situations.length?` · ${scenario.situations.length}개 적용`:''}`}>
      <section className="codex-situation" aria-label="발동 상황">
        {needs&&<p className="lab-hint">장착한 필요 스킬 · {needs}</p>}
        {scenario.situations.length>0&&<ul>{scenario.situations.map(s=><li key={s}>{s}</li>)}</ul>}
        <div className="codex-toggles">
          <label><input type="checkbox" checked={opts.lowHp} onChange={toggle('lowHp')}/> 내 체력 {Math.round(opts.hpRatio*100)}%</label>
          <label><input type="checkbox" checked={opts.enemyLow} onChange={toggle('enemyLow')}/> 적 체력 {Math.round(opts.enemyHp*100)}%</label>
          <label><input type="checkbox" checked={opts.crowd} onChange={toggle('crowd')}/> 적 무리</label>
          <label><input type="checkbox" checked={opts.boss} onChange={toggle('boss')}/> 보스</label>
          <label><input type="checkbox" checked={opts.far} onChange={toggle('far')}/> 멀리 있는 적</label>
          <label><input type="checkbox" checked={opts.frozen} onChange={toggle('frozen')}/> 적 고정</label>
          <label><input type="checkbox" checked={opts.shooters} onChange={toggle('shooters')}/> 투사체 쏘는 적</label>
          <label><input type="checkbox" checked={opts.levelUp} onChange={toggle('levelUp')}/> 레벨업 연출</label>
        </div>
      </section>
    </LabFold>
    <LabFold id="codex-stats" title={`통계 · 체력 ${hud.hp}/${hud.hpmax}`}>
      <dl className="lab-stats">
        <div><dt>내 체력</dt><dd>{hud.hp} / {hud.hpmax}</dd></div>
        <div><dt>받은 피해</dt><dd>{hud.hits}회 / {hud.taken}</dd></div>
      </dl>
    </LabFold>
    {autoCastToggle}
    <label><input type="checkbox" checked={reduced} onChange={e=>setReduced(e.target.checked)}/> 모션 감소</label>
  </div>;

  return <div className="lab-modal" role="dialog" aria-modal="true" aria-label={`${item.name} 실전 미리보기`}>
    <header className="lab-modal-bar">
      <div className="lab-modal-title">
        {devTools&&onSaveName?<LabNameEditor name={item.name} onSave={name=>onSaveName(item.section,item.id,name)}/>:<h2>{item.name}</h2>}
        {devTools&&<code>{item.id}</code>}
        <SynergyTags tags={item.tags}/>
        <span className={`lab-tier codex-${item.tier||item.section}`}>{item.group}</span>
      </div>
      <div className="lab-modal-controls">
        {searchProps&&<LabSearch label={searchProps.label} placeholder={searchProps.placeholder}
          value={searchProps.value} readOnly onClick={searchProps.onExit} onFocus={searchProps.onExit}/>}
        {devTools&&<label><input type="checkbox" checked={showExample} onChange={e=>onShowExample(e.target.checked)}/> 실제 예시</label>}
        {devTools&&effectiveShowExample&&<label><input type="checkbox" checked={focusFeedback} onChange={e=>changeFocusFeedback(e.target.checked)}/> 이동 시 피드백 창에 focus</label>}
        {devTools&&effectiveShowExample&&<label><input type="checkbox" checked={showBladeHitboxes} onChange={e=>setShowBladeHitboxes(e.target.checked)}/> 칼 판정</label>}
        {effectiveShowExample&&<label>검 스킨 <select className="lab-select" value={swordSkin} onChange={changeSwordSkin}>
          <option value="">기본 사브르</option>
          {META_SKINS.map(skin=><option key={skin.id} value={skin.id}>{skin.name}</option>)}
        </select></label>}
        <button className="lab-ghost" onClick={restart}>처음부터</button>
        <button className="lab-close" onClick={onClose} aria-label="목록으로">×</button>
      </div>
    </header>
    {error&&<p className="lab-error codex-error" role="alert">{error}</p>}
    {headerExtra}
    <div className={`lab-modal-body${effectiveShowExample?'':' codex-text-only'}`}>
      {canStep&&<>
        <button className="lab-edge-nav lab-edge-prev" onClick={()=>onStep(-1)} aria-label="이전 항목" data-tooltip="이전 항목">‹</button>
        <button className="lab-edge-nav lab-edge-next" onClick={()=>onStep(1)} aria-label="다음 항목" data-tooltip="다음 항목">›</button>
      </>}
      {effectiveShowExample&&<LabStage type={key} tier={opts.boss?'boss':'normal'} scenes={scenes} reduced={effectiveReduced} cameraMode="player" playable
        showBladeHitboxes={devTools&&showBladeHitboxes} touchOptions={!devTools&&autoCastToggle} swordSkin={swordSkin||null}
        meRef={meRef} keysRef={keysRef} label={`${item.name} 실전 미리보기`} hint={devTools?null:keyHint}>
        {stagePanels}
      </LabStage>}
      <aside className="lab-sidebar">
        {devTools?<DescriptionEditor item={item} onSave={onSaveDescription}/>:<p className="lab-summary codex-desc"><DescriptionText text={item.description}/></p>}
        {item.timing&&<p className="lab-hint">{item.timing}</p>}
        {devTools&&<CoeffEditor key={`${item.section}:${item.id}`} item={item}/>}
        {metaLine&&<p className="lab-hint">{metaLine}</p>}
        {devTools&&maxStack>1&&<div className="codex-stack" role="group" aria-label="증강 스택">
          <span>스택</span>
          <div className="codex-stack-controls">
            <button type="button" className="lab-ghost" onClick={()=>setStack(s=>s-1)} disabled={opts.stack<=1} aria-label="스택 감소">−</button>
            <span className="codex-stack-val">{opts.stack} / {maxStack}</span>
            <button type="button" className="lab-ghost" onClick={()=>setStack(s=>s+1)} disabled={opts.stack>=maxStack} aria-label="스택 증가">+</button>
          </div>
        </div>}
        {devTools&&isAugment&&synergyProps&&<SynergyAssignEditor itemId={item.id} synergies={synergyProps.synergies} selectedIds={synergyProps.selectedIds} onToggle={synergyProps.onToggle} onCreate={synergyProps.onCreate}/>}
        {related.length>0&&<LabFold id="codex-related" title="연관 증강" defaultOpen={!devTools}>
          {related.map(g=><div key={g.key} className="codex-related" role="group" aria-label={g.title}>
            <span>{g.title}</span>
            <div>{g.items.map(r=><button key={r.id} type="button" className={`lab-ghost codex-related-${r.tier}`}
              onMouseEnter={e=>showRelatedTip(r,e.currentTarget)}
              onMouseLeave={()=>setRelatedTip(cur=>cur?.item?.id===r.id?null:cur)}
              onFocus={e=>showRelatedTip(r,e.currentTarget)}
              onBlur={()=>setRelatedTip(cur=>cur?.item?.id===r.id?null:cur)}
              onClick={()=>{setRelatedTip(null);commitThen(document.activeElement,()=>onSelect(r.id));}}>{r.name}</button>)}</div>
          </div>)}
          <AugmentHoverPopup item={relatedTip?.item} pos={relatedTip?.pos}/>
        </LabFold>}
        {devTools&&<FeedbackEditor key={item.id} id={item.id} entry={feedback} onSave={onSave} autoFocus={!effectiveShowExample||focusFeedback}/>}
      </aside>
    </div>
  </div>;
}

const CodexCard=React.memo(function CodexCard({item,entry,devTools,onSelect}){
  const isAugment=item.section==='augment';
  const metaLine=[item.meta,item.maxStack>1?`최대 ${item.maxStack}회 선택`:''].filter(Boolean).join(' · ');
  const hasDetails=hasDescriptionDetails(item.description);
  const Card=hasDetails?'div':'button';
  return <li><Card className="lab-card codex-card" onClick={()=>onSelect(item.id)}>
    {hasDetails&&<button type="button" className="visually-hidden desc-card-action" aria-label={`${item.name} 열기`}/>}
    {!isAugment&&<span className="skill-card-icon"><SkillIcon id={item.id}/></span>}
    <span className="codex-body">
      <span className="lab-card-title">
        <b>{item.name}</b>
        {devTools&&!isAugment&&<code className="codex-id">{item.id}</code>}
        {devTools&&entry&&<i className="lab-dot" title="피드백 있음"/>}
        <span className={`lab-tier codex-${item.tier||item.section}`}>{item.tier?TIER_LABEL[item.tier]:item.kind}</span>
      </span>
      {metaLine&&<span className="lab-card-sub codex-meta">{metaLine}</span>}
      <span className="lab-card-sub codex-desc"><DescriptionText text={item.description}/></span>
      {item.timing&&<span className="lab-card-sub codex-meta">{item.timing}</span>}
      {item.tags?.length>0&&<span className="codex-card-tags"><SynergyTags tags={item.tags} plain/></span>}
      {devTools&&entry?.text&&<span className="codex-fb">{entry.text}</span>}
    </span>
  </Card></li>;
});

export default function CodexLab({section,devTools=FEEDBACK_ENABLED,names=NO_NAMES,onSaveName}){
  const [descs,setDescs]=useState({});
  const [synData,setSynData]=useState({custom:[],assign:{}});
  const [synOpen,setSynOpen]=useState(false);
  const allSynergies=useMemo(()=>[...rules.SYNERGIES,...synData.custom.map(s=>({...s,custom:true}))],[synData.custom]);
  const synergyMap=useMemo(()=>Object.fromEntries(allSynergies.map(s=>[s.id,s])),[allSynergies]);
  const synergiesOfAugment=useCallback(id=>Object.prototype.hasOwnProperty.call(synData.assign,id)?synData.assign[id]:rules.synergiesOf(id),[synData.assign]);
  const displayRules=useMemo(()=>{
    if(names===NO_NAMES||!Object.keys(names).length)return rules;
    const rename=(item,name)=>name&&item.name!==name?{...item,name}:item;
    return {...rules,
      SKILLS:rules.SKILLS.map(s=>rename(s,names[`skill:${s.id}`])),
      SPELLS:rules.SPELLS.map(s=>rename(s,names[`spell:${s.id}`])),
      AUGMENTS:rules.AUGMENTS.map(a=>rename(a,a.learn?names[`skill:${a.learn}`]:names[`augment:${a.id}`])),
    };
  },[names]);
  const nameOf=useCallback(id=>displayRules.SKILLS.concat(displayRules.SPELLS).find(s=>s.id===id)?.name||id,[displayRules]);
  const items=useMemo(()=>catalog(displayRules,{includePreviews:false}).filter(i=>i.section===section).map(i=>{
    let next=descs[i.id]?{...i,description:descs[i.id]}:i;
    if(section==='augment'){
      const tags=synergiesOfAugment(i.id).map(id=>synergyMap[id]).filter(Boolean).map(s=>({id:s.id,name:s.name,color:s.color}));
      next={...next,tags:tags.length?tags:[{id:'common',name:'공용'}]};
    }
    return next;
  }),[displayRules,section,descs,synergiesOfAugment,synergyMap]);
  const saveDescription=useCallback(async(item,text)=>{
    const res=await fetch(`${API}/description/${item.id}`,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({text,section:item.section})});
    if(!res.ok)throw new Error('save failed');
    const saved=await res.json();
    setDescs(d=>({...d,[item.id]:saved.description}));
  },[]);
  const [feedback,setFeedback]=useState({});
  const [query,setQuery]=useState('');
  const [written,setWritten]=useState('all');
  const [sort,setSort]=useState(()=>{try{const v=new URLSearchParams(window.location.search).get('sort')||localStorage.getItem(SORT_KEY);return SORTS.some(s=>s[0]===v)?v:'tier';}catch{return 'tier';}});
  const changeSort=useCallback(v=>{
    setSort(v);
    try{localStorage.setItem(SORT_KEY,v);}catch{}
  },[]);
  const groupRefs=useRef({});
  const searchRef=useRef(null);
  const focusSearchRef=useRef(false);
  const [selected,setSelected]=useState(()=>new URLSearchParams(window.location.search).get('item'));
  const [synTip,setSynTip]=useState(null);
  const [error,setError]=useState(null);
  const isAugment=section==='augment';
  const [showExample,setShowExample]=useState(()=>{try{return localStorage.getItem(EXAMPLE_KEY)!=='off';}catch{return true;}});
  const changeShowExample=useCallback(on=>{
    setShowExample(on);
    try{localStorage.setItem(EXAMPLE_KEY,on?'on':'off');}catch{}
  },[]);

  useEffect(()=>{
    if(!devTools){setFeedback({});setError(null);return;}
    fetch(`${API}/feedback`).then(r=>r.json()).then(f=>{setFeedback(f||{});setError(null);})
      .catch(()=>setError('피드백을 불러오지 못했습니다. 백엔드(8080) 연결 실패.'));
  },[devTools]);
  useEffect(()=>{
    if(section!=='augment'||!devTools){setSynData({custom:[],assign:{}});return;}
    fetch(`${API}/synergies`).then(r=>r.ok?r.json():null).then(v=>{
      if(!v||typeof v!=='object')return;
      setSynData({
        custom:Array.isArray(v.custom)?v.custom:[],
        assign:v.assign&&typeof v.assign==='object'&&!Array.isArray(v.assign)?v.assign:{},
      });
    }).catch(()=>{});
  },[section,devTools]);
  useEffect(()=>{
    const url=new URL(window.location.href);
    if(selected)url.searchParams.set('item',selected);else url.searchParams.delete('item');
    window.history.replaceState(null,'',url);
  },[selected]);

  const shown=useMemo(()=>filterItems(items,{query,written:devTools?written:'all'},devTools?feedback:{}),[items,query,written,feedback,devTools]);
  const current=items.find(i=>i.id===selected);
  const groups=useMemo(()=>section==='augment'?groupAugments(shown,sort,displayRules,{synergies:allSynergies,synergiesOf:synergiesOfAugment}):[{key:'all',items:shown}],[section,shown,sort,displayRules,allSynergies,synergiesOfAugment]);
  const showGroupNav=isAugment&&!current&&groups.length>1;
  const ordered=useMemo(()=>Array.from(new Set(groups.flatMap(g=>g.items))),[groups]);
  const related=useMemo(()=>current?.section==='augment'?relatedAugments(current,items,displayRules):[],[current,items,displayRules]);
  useEffect(()=>{setSynTip(null);},[sort,current,section]);
  const synForGroup=g=>{
    if(sort!=='synergy')return null;
    if(synergyMap[g.key])return synergyMap[g.key];
    if(g.key==='rest')return {id:'rest',name:'공용',color:'#8fa59a',description:'특정 시너지에 속하지 않는 공용 증강입니다.'};
    return null;
  };
  const showSynTip=(g,el)=>{
    const syn=synForGroup(g);
    const pos=syn&&anchorLabPopup(el);
    if(syn&&pos)setSynTip({synergy:syn,pos});
  };
  const hideSynTip=g=>setSynTip(cur=>cur?.synergy?.id===g.key?null:cur);
  const count=items.filter(i=>feedback[i.id]).length;
  const assignCount=useMemo(()=>{
    const counts={};
    if(!isAugment)return counts;
    for(const a of rules.AUGMENTS){
      for(const sid of synergiesOfAugment(a.id))counts[sid]=(counts[sid]||0)+1;
    }
    return counts;
  },[isAugment,synergiesOfAugment]);

  const createCustomSynergy=useCallback(async(payload,bindAugmentId=null)=>{
    const res=await fetch(`${API}/synergies`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});
    const body=await res.json().catch(()=>({}));
    if(!res.ok)throw new Error(body.error||'시너지 생성 실패');
    let nextData={custom:body.custom||[],assign:body.assign||{}};
    if(bindAugmentId&&body.synergy?.id){
      const prev=Object.prototype.hasOwnProperty.call(nextData.assign,bindAugmentId)?nextData.assign[bindAugmentId]:rules.synergiesOf(bindAugmentId);
      const nextIds=prev.includes(body.synergy.id)?prev:[...prev,body.synergy.id];
      const bindRes=await fetch(`${API}/synergies/augment/${bindAugmentId}`,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({synergies:nextIds})});
      if(bindRes.ok){const b=await bindRes.json();nextData={custom:b.custom||nextData.custom,assign:b.assign||nextData.assign};}
    }
    setSynData(nextData);
  },[]);
  const updateCustomSynergy=useCallback(async(id,patch)=>{
    const res=await fetch(`${API}/synergies/${id}`,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(patch)});
    if(!res.ok)throw new Error('시너지 수정 실패');
    const body=await res.json();
    setSynData({custom:body.custom||[],assign:body.assign||{}});
  },[]);
  const deleteCustomSynergy=useCallback(async id=>{
    const res=await fetch(`${API}/synergies/${id}`,{method:'DELETE'});
    if(!res.ok)throw new Error('시너지 삭제 실패');
    const body=await res.json();
    setSynData({custom:body.custom||[],assign:body.assign||{}});
  },[]);
  const toggleAugmentSynergy=useCallback(async(augId,synId)=>{
    const prev=synergiesOfAugment(augId);
    const next=prev.includes(synId)?prev.filter(id=>id!==synId):[...prev,synId];
    const res=await fetch(`${API}/synergies/augment/${augId}`,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({synergies:next})});
    if(!res.ok)return;
    const body=await res.json();
    setSynData({custom:body.custom||[],assign:body.assign||{}});
  },[synergiesOfAugment]);

  const saveFeedback=useCallback(async(id,text)=>{
    const res=await fetch(`${API}/feedback/${id}`,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({text})});
    if(!res.ok)throw new Error('save failed');
    const saved=await res.json();
    setFeedback(f=>{const next={...f};if(saved)next[id]=saved;else delete next[id];return next;});
  },[]);
  const step=useCallback(delta=>{
    const list=ordered.some(i=>i.id===selected)?ordered:items,idx=list.findIndex(i=>i.id===selected);
    if(idx>=0)setSelected(list[(idx+delta+list.length)%list.length].id);
  },[ordered,items,selected]);
  const close=useCallback(()=>setSelected(null),[]);
  const exitToSearch=useCallback(()=>{focusSearchRef.current=true;setSelected(null);},[]);
  const searchPlaceholder=devTools?'이름·설명·피드백 검색':'이름·설명 검색';
  const searchLabel=`${SECTION_NAMES[section]} 검색`;
  useEffect(()=>{
    if(!current&&focusSearchRef.current){
      focusSearchRef.current=false;
      searchRef.current?.focus();
    }
  },[current]);

  return <>
    <div className={`codex-layout${showGroupNav?' has-group-nav':''}`}>
      {showGroupNav&&<nav className="lab-tabs codex-jump" aria-label="묶음 바로가기" onMouseLeave={()=>setSynTip(null)}>
        {groups.map(g=><button key={g.key} type="button"
          onMouseEnter={e=>showSynTip(g,e.currentTarget)}
          onMouseLeave={()=>hideSynTip(g)}
          onFocus={e=>showSynTip(g,e.currentTarget)}
          onBlur={()=>hideSynTip(g)}
          onClick={()=>{setSynTip(null);groupRefs.current[g.key]?.scrollIntoView({block:'center'});}}>
          <span>{g.title}</span><em>{g.items.length}</em>
        </button>)}
      </nav>}
      <div className="codex-content">
        <div className="lab-toolbar">
          {isAugment&&<div className="lab-tabs" role="group" aria-label="증강 정렬">
            <span className="lab-hint">정렬</span>
            {SORTS.map(([k,l])=><button key={k} type="button" aria-pressed={sort===k} className={sort===k?'on':''} onClick={()=>changeSort(k)}>{l}</button>)}
          </div>}
          <LabSearch inputRef={searchRef} label={searchLabel} placeholder={searchPlaceholder} value={query} onChange={e=>setQuery(e.target.value)}/>
          {devTools&&<>
            {isAugment&&<button type="button" className={`lab-ghost${synOpen?' on':''}`} aria-expanded={synOpen} onClick={()=>setSynOpen(o=>!o)}>+ 시너지 묶음</button>}
            <select className="lab-select" value={written} onChange={e=>setWritten(e.target.value)} aria-label="피드백 작성 여부">
              <option value="all">모두</option><option value="todo">피드백 없음</option><option value="done">피드백 있음</option>
            </select>
            <span className="lab-hint codex-count">피드백 {count} / {items.length}</span>
          </>}
        </div>
        {error&&<p className="lab-error" role="alert">{error}</p>}
        {isAugment&&devTools&&synOpen&&!current&&<SynergyManager custom={synData.custom} assignCount={assignCount} onCreate={createCustomSynergy} onUpdate={updateCustomSynergy} onDelete={deleteCustomSynergy} onClose={()=>setSynOpen(false)}/>}
        <ul className={`lab-grid codex-grid${isAugment?' codex-augment-grid':''}${current?' hidden':''}`}>
          {groups.map(g=>{
            const groupSyn=synForGroup(g);
            return <React.Fragment key={g.key}>
              {g.title&&<li className="codex-group" ref={el=>{groupRefs.current[g.key]=el;}}><h2>
                {groupSyn
                  ?<span className="codex-group-syn-label" onMouseEnter={e=>showSynTip(g,e.currentTarget)} onMouseLeave={()=>hideSynTip(g)}>{g.title}</span>
                  :g.title}
                <em>{g.items.length}</em>{g.custom&&<span className="codex-syn-tag">태그</span>}{g.description&&<small>{g.description}</small>}
              </h2></li>}
              {g.items.map(i=><CodexCard key={i.id} item={i} entry={feedback[i.id]} devTools={devTools} onSelect={setSelected}/>)}
            </React.Fragment>;
          })}
          {!shown.length&&<li className="lab-hint">조건에 맞는 항목이 없습니다.</li>}
        </ul>
      </div>
    </div>
    {!current&&<SynergyHoverPopup synergy={synTip?.synergy} pos={synTip?.pos}/>}
    {current&&<CodexArena key={current.id} item={current} nameOf={nameOf} related={related} onSelect={setSelected} onSaveDescription={saveDescription} onSaveName={onSaveName} onClose={close} onStep={step} canStep={(ordered.length||items.length)>1}
      feedback={feedback[current.id]} onSave={saveFeedback} showExample={showExample} onShowExample={changeShowExample} devTools={devTools}
      searchProps={{label:searchLabel,placeholder:searchPlaceholder,value:query,onExit:exitToSearch}}
      synergyProps={isAugment?{synergies:allSynergies,selectedIds:synergiesOfAugment(current.id),onToggle:toggleAugmentSynergy,onCreate:createCustomSynergy}:null}/>}
  </>;
}
