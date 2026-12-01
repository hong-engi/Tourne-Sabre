// Lab 증강 아이디어 tab (?lab&tab=augmentIdea): unimplemented augment drafts
// from AUGMENT_IDEAS.json that the user refines before they are applied.
import React, {useCallback, useEffect, useRef, useState} from 'react';
import {commitThen,isComposingKey} from './CodexLab';
import {API_ORIGIN} from './apiConfig';

const API=`${API_ORIGIN}/lab`;
export const IDEA_STATUS=[['review','검토 중'],['apply','적용 요청'],['hold','보류']];
const TIERS=[['','등급 미정'],['silver','실버'],['gold','골드'],['prismatic','프리즘'],['transcendent','초월']];

export function filterIdeas(ideas,{query='',status='all',source='all'}){
  const q=query.trim().toLowerCase();
  return ideas.filter(i=>(status==='all'||(i.status||'review')===status)&&(source==='all'||i.source===source)&&
    (!q||[i.id,i.name,i.group,i.effect,i.feedback].some(s=>s&&s.toLowerCase().includes(q))));
}

// Typing is saved after a pause, on blur and when the card leaves the screen.
function DraftField({value,onSave,...props}){
  const [text,setText]=useState(value);
  const [state,setState]=useState('saved');
  const timer=useRef(null),latest=useRef(value),sent=useRef(value),save=useRef(onSave);
  save.current=onSave;
  const flush=useCallback(async()=>{
    clearTimeout(timer.current);
    const next=latest.current;
    if(next===sent.current)return;
    const before=sent.current;sent.current=next;
    try{await save.current(next);setState(latest.current===next?'saved':'dirty');}
    catch(err){sent.current=before;setState('error');}
  },[]);
  useEffect(()=>()=>{flush();},[flush]);
  return <span className="draft-field">
    <textarea {...props} value={text}
      onChange={e=>{latest.current=e.target.value;setText(e.target.value);setState('dirty');clearTimeout(timer.current);timer.current=setTimeout(flush,700);}}
      onBlur={flush}
      onKeyDown={e=>{if((e.metaKey||e.ctrlKey)&&(e.key==='s'||e.key==='Enter')){e.preventDefault();flush();}}}/>
    {state!=='saved'&&<span className={`lab-saved ${state}`}>{state==='error'?'저장 실패':'입력 중'}</span>}
  </span>;
}

const labelOf=(list,key)=>list.find(([k])=>k===key)?.[1];

// Memoized so saving one card does not re-render the hundreds of others.
const IdeaCard=React.memo(function IdeaCard({idea:i,checked,onOpen,onCheck,onDelete}){
  const status=i.status||'review';
  return <li className={`idea-item${checked?' checked':''}`}>
    <button className={`lab-card idea-card ${status}`} data-idea={i.id} onClick={()=>onOpen(i.id)}>
      <span className="lab-card-title">
        <span className="idea-no">{i.id}</span>
        <b>{i.name}</b>
        {i.reviewed===true&&<span className="idea-reviewed">✓ 열람 완료</span>}
        {status!=='review'&&<span className="lab-tier">{labelOf(IDEA_STATUS,status)}</span>}
        {i.tier&&<span className={`lab-tier codex-${i.tier}`}>{labelOf(TIERS,i.tier)}</span>}
      </span>
      <span className="lab-card-sub codex-desc">{i.effect}</span>
      {i.intent&&<span className="lab-card-sub idea-intent">노림수: {i.intent}</span>}
      {i.feedback&&<span className="codex-fb">{i.feedback}</span>}
    </button>
    <div className="idea-actions">
      <input type="checkbox" aria-label={`${i.name} 선택`} title="선택 (Shift+클릭으로 범위 선택)" checked={checked} onChange={e=>onCheck(i.id,e.nativeEvent.shiftKey)}/>
      <button className="idea-delete" aria-label={`${i.name} 삭제`} onClick={()=>onDelete([i.id])}>삭제</button>
    </div>
  </li>;
});

function IdeaDetail({idea:i,position,error,save,pick,onStep,onClose,onDelete}){
  useEffect(()=>{
    const onKey=e=>{
      if(e.isComposing&&!e.metaKey)return;
      if(e.target.closest?.('.lab-idea'))return;
      if(e.key==='Backspace'&&e.metaKey&&!e.ctrlKey&&!e.altKey&&!e.shiftKey){
        e.preventDefault();
        if(!e.repeat)commitThen(e.target,()=>onDelete(i.id),e);
      }
      else if(e.metaKey&&!e.ctrlKey&&!e.altKey&&!e.shiftKey&&/^Digit[1-4]$/.test(e.code)){
        e.preventDefault();
        pick(i.id,{tier:TIERS[Number(e.code.slice(5))][0]});
      }
      else if(e.key==='Escape'){if(!isComposingKey(e))e.preventDefault();commitThen(e.target,onClose,e);}
      else if(e.metaKey&&['ArrowLeft','ArrowUp','ArrowRight','ArrowDown'].includes(e.key)){
        if(!isComposingKey(e))e.preventDefault();
        const delta=e.key==='ArrowLeft'||e.key==='ArrowUp'?-1:1;
        commitThen(e.target,()=>{
          if((i.status||'review')==='review')pick(i.id,{status:'apply'});
          onStep(delta);
        },e);
      }
    };
    window.addEventListener('keydown',onKey);return ()=>window.removeEventListener('keydown',onKey);
  },[onStep,onClose,onDelete,pick,i.id,i.status]);
  return <div className="lab-modal" role="dialog" aria-modal="true" aria-label={`${i.name} 아이디어`}>
    <header className="lab-modal-bar">
      <div className="lab-modal-title">
        <h2>{i.name}</h2>
        <code>{i.id} · {i.source} · {i.group}</code>
      </div>
      <div className="lab-modal-controls">
        <select aria-label="등급" value={i.tier||''} onChange={e=>{pick(i.id,{tier:e.target.value});e.target.blur();}}>
          {TIERS.map(([k,l])=><option key={k} value={k}>{l}</option>)}
        </select>
        <select aria-label="상태" value={i.status||'review'} onChange={e=>{pick(i.id,{status:e.target.value});e.target.blur();}}>
          {IDEA_STATUS.map(([k,l])=><option key={k} value={k}>{l}</option>)}
        </select>
        <span className="lab-hint">{position}</span>
        <button className="lab-ghost idea-danger" onClick={()=>onDelete(i.id)} title="삭제 (⌘+⌫)">삭제</button>
        <button className="lab-close" onClick={onClose} aria-label="목록으로">×</button>
      </div>
    </header>
    <button className="lab-edge-nav lab-edge-prev" onClick={()=>onStep(-1)} aria-label="이전 항목" title="이전 (⌘+←/↑)">‹</button>
    <button className="lab-edge-nav lab-edge-next" onClick={()=>onStep(1)} aria-label="다음 항목" title="다음 (⌘+→/↓)">›</button>
    <div className="idea-detail">
      {error&&<p className="lab-error" role="alert">{error}</p>}
      <label>효과<DraftField className="idea-effect" rows={5} value={i.effect} onSave={effect=>save(i.id,{effect})}/></label>
      {i.intent&&<p className="idea-intent">노림수: {i.intent}</p>}
      <label>피드백<DraftField className="idea-feedback" rows={10} autoFocus placeholder="피드백" value={i.feedback||''} onSave={feedback=>save(i.id,{feedback})}/></label>
      <p className="lab-hint">자동 저장 · ⌘+화살표 이전/다음 · ⌘+1~4 실버·골드·프리즘·초월 · ⌘+⌫ 삭제 · ⌘+Z 삭제 취소 · Esc 목록</p>
    </div>
  </div>;
}

export default function AugmentIdeas(){
  const [ideas,setIdeas]=useState([]);
  const [query,setQuery]=useState('');
  const [status,setStatus]=useState('all');
  const [source,setSource]=useState('all');
  const [error,setError]=useState(null);

  const load=useCallback(()=>fetch(`${API}/augment-ideas`).then(r=>{if(!r.ok)throw new Error();return r.json();})
    .then(v=>setIdeas(Array.isArray(v)?v:[]))
    .catch(()=>setError('백엔드(8080)에서 증강 아이디어를 불러오지 못했습니다.')),[]);
  useEffect(()=>{load();},[load]);
  const save=useCallback(async(id,patch)=>{
    const res=await fetch(`${API}/augment-ideas/${id}`,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(patch)});
    if(!res.ok)throw new Error('save failed');
    const saved=await res.json();
    const fields=Object.fromEntries(Object.keys(patch).map(key=>[key,saved[key]]));
    setIdeas(list=>list.map(i=>i.id===id?{...i,...fields,updatedAt:saved.updatedAt}:i));
  },[]);
  const pick=useCallback((id,patch)=>save(id,patch).then(()=>setError(null)).catch(()=>setError('저장하지 못했습니다.')),[save]);

  const [selected,setSelected]=useState(()=>new URLSearchParams(window.location.search).get('item'));
  const lastOpen=useRef(null);
  useEffect(()=>{
    const url=new URL(window.location.href);
    if(selected)url.searchParams.set('item',selected);else url.searchParams.delete('item');
    window.history.replaceState(null,'',url);
    if(selected)lastOpen.current=selected;
    else if(lastOpen.current)document.querySelector(`[data-idea="${lastOpen.current}"]`)?.scrollIntoView?.({block:'center'});
  },[selected]);

  const shown=filterIdeas(ideas,{query,status,source});
  const count=k=>filterIdeas(ideas,{status:k,source}).length;
  const sources=[...new Set(ideas.map(i=>i.source))];
  const [checked,setChecked]=useState(()=>new Set());
  const anchor=useRef(null);
  const undoStack=useRef([]);
  const undoQueue=useRef(Promise.resolve());
  const typed=useRef(false);
  const remove=useCallback(async ids=>{
    typed.current=false;
    try{
      const res=await fetch(`${API}/augment-ideas/delete`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({ids})});
      if(!res.ok)throw new Error('delete failed');
      const {removed}=await res.json();
      if(removed?.length)undoStack.current.push(removed);
    }catch(err){setError('삭제하지 못했습니다.');return;}
    const gone=new Set(ids);
    setIdeas(list=>list.filter(i=>!gone.has(i.id)));
    setChecked(set=>new Set([...set].filter(id=>!gone.has(id))));
    setError(null);
  },[]);
  const shownRef=useRef(shown);
  shownRef.current=shown;
  const check=useCallback((id,range)=>{
    const from=anchor.current;anchor.current=id;
    setChecked(set=>{
      const next=new Set(set),on=!set.has(id),ids=shownRef.current.map(i=>i.id);
      const a=ids.indexOf(from),b=ids.indexOf(id);
      const targets=range&&a>=0&&b>=0?ids.slice(Math.min(a,b),Math.max(a,b)+1):[id];
      targets.forEach(t=>on?next.add(t):next.delete(t));
      return next;
    });
  },[]);
  const undo=useCallback(()=>{
    const removed=undoStack.current.pop();
    if(!removed)return;
    undoQueue.current=undoQueue.current.then(async()=>{
      try{
        const res=await fetch(`${API}/augment-ideas/restore`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({removed})});
        if(!res.ok)throw new Error('restore failed');
      }catch(err){undoStack.current.push(removed);setError('삭제를 취소하지 못했습니다.');return;}
      await load();
      setError(null);
      const first=removed[0].idea.id;
      setSelected(open=>open?first:open);
      setTimeout(()=>document.querySelector(`[data-idea="${first}"]`)?.scrollIntoView?.({block:'center'}),0);
    });
  },[load]);
  // Text fields keep their own undo once something has been typed since the last delete.
  useEffect(()=>{
    const isText=el=>el.tagName==='TEXTAREA'||(el.tagName==='INPUT'&&el.type!=='checkbox');
    const onInput=e=>{if(isText(e.target))typed.current=true;};
    const onKey=e=>{
      if(e.code!=='KeyZ'||!(e.metaKey||e.ctrlKey)||e.shiftKey||e.altKey)return;
      if(e.target.closest?.('.lab-idea')||(isText(e.target)&&typed.current)||!undoStack.current.length)return;
      e.preventDefault();undo();
    };
    window.addEventListener('input',onInput,true);window.addEventListener('keydown',onKey);
    return ()=>{window.removeEventListener('input',onInput,true);window.removeEventListener('keydown',onKey);};
  },[undo]);

  // Items hidden by a filter are never deleted along with the visible selection.
  const picked=shown.filter(i=>checked.has(i.id)).map(i=>i.id);

  // The open item stays in the sequence even after an edit drops it from the filter.
  const matching=new Set(shown);
  const sequence=ideas.filter(i=>i.id===selected||matching.has(i));
  const index=sequence.findIndex(i=>i.id===selected);
  const current=sequence[index];
  const currentId=current?.id,reviewed=current?.reviewed;
  useEffect(()=>{
    if(currentId&&reviewed!==true)pick(currentId,{reviewed:true});
  },[currentId,reviewed,pick]);
  const sequenceRef=useRef(sequence);
  sequenceRef.current=sequence;
  const step=useCallback(delta=>setSelected(id=>{
    const list=sequenceRef.current,at=list.findIndex(i=>i.id===id);
    return at<0?id:list[(at+delta+list.length)%list.length].id;
  }),[]);
  const close=useCallback(()=>setSelected(null),[]);
  const removeOpen=useCallback(id=>{
    const list=sequenceRef.current,at=list.findIndex(i=>i.id===id);
    const near=list[at+1]||list[at-1];
    lastOpen.current=near?.id||null;
    setSelected(near?near.id:null);
    remove([id]);
  },[remove]);
  let lastGroup='';
  return <>
    <div className="lab-toolbar">
      <div className="lab-tabs" role="tablist" aria-label="아이디어 상태">
        {[['all','전체'],...IDEA_STATUS].map(([k,l])=><button key={k} role="tab" aria-selected={status===k} className={status===k?'on':''} onClick={()=>setStatus(k)}>{l}<em>{count(k)}</em></button>)}
      </div>
      <select className="lab-select" value={source} onChange={e=>setSource(e.target.value)} aria-label="아이디어 묶음">
        <option value="all">모든 묶음</option>
        {sources.map(k=><option key={k} value={k}>{k} ({ideas.filter(i=>i.source===k).length})</option>)}
      </select>
      <input className="lab-search" type="search" placeholder="이름·효과·피드백 검색" value={query} onChange={e=>setQuery(e.target.value)} aria-label="증강 아이디어 검색"/>
      {picked.length>0&&<>
        <button className="lab-ghost idea-danger" onClick={()=>remove(picked)}>선택 삭제 {picked.length}</button>
        <button className="lab-ghost" onClick={()=>setChecked(new Set())}>선택 해제</button>
      </>}
      <span className="lab-hint codex-count">⌘+Z 삭제 취소 · 자동 저장 · <code>AUGMENT_IDEAS.json</code></span>
    </div>
    {error&&!current&&<p className="lab-error" role="alert">{error}</p>}
    <ul className={`lab-grid idea-grid${current?' hidden':''}`}>
      {shown.map(i=>{
        const title=`${i.source} · ${i.group}`;
        const head=title!==lastGroup?(lastGroup=title):null;
        return <React.Fragment key={i.id}>
          {head&&<li className="codex-group"><h2>{head}</h2></li>}
          <IdeaCard idea={i} checked={checked.has(i.id)} onOpen={setSelected} onCheck={check} onDelete={remove}/>
        </React.Fragment>;
      })}
      {!shown.length&&<li className="lab-hint">조건에 맞는 항목이 없습니다.</li>}
    </ul>
    {current&&<IdeaDetail key={current.id} idea={current} position={`${index+1} / ${sequence.length}`} error={error} save={save} pick={pick} onStep={step} onClose={close} onDelete={removeOpen}/>}
  </>;
}
