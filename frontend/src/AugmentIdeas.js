// Lab 증강 아이디어 tab (?lab&tab=augmentIdea): unimplemented augment drafts
// from AUGMENT_IDEAS.json that the user refines before they are applied.
import React, {useCallback, useEffect, useRef, useState} from 'react';

const API='http://localhost:8080/lab';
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
  return <>
    <textarea {...props} value={text}
      onChange={e=>{latest.current=e.target.value;setText(e.target.value);setState('dirty');clearTimeout(timer.current);timer.current=setTimeout(flush,700);}}
      onBlur={flush}
      onKeyDown={e=>{if((e.metaKey||e.ctrlKey)&&(e.key==='s'||e.key==='Enter')){e.preventDefault();flush();}}}/>
    {state!=='saved'&&<span className={`lab-saved ${state}`}>{state==='error'?'저장 실패':'입력 중'}</span>}
  </>;
}

// Memoized so saving one card does not re-render the hundreds of others.
const IdeaCard=React.memo(function IdeaCard({idea:i,save,pick}){
  return <li className={`idea-card ${i.status||'review'}`}>
    <div className="idea-head">
      <span className="idea-no">{i.id}</span>
      <b>{i.name}</b>
      <select className="lab-select" aria-label={`${i.name} 등급`} value={i.tier||''} onChange={e=>pick(i.id,{tier:e.target.value})}>
        {TIERS.map(([k,l])=><option key={k} value={k}>{l}</option>)}
      </select>
      <select className="lab-select" aria-label={`${i.name} 상태`} value={i.status||'review'} onChange={e=>pick(i.id,{status:e.target.value})}>
        {IDEA_STATUS.map(([k,l])=><option key={k} value={k}>{l}</option>)}
      </select>
    </div>
    <DraftField className="idea-effect" rows={3} aria-label={`${i.name} 효과`} value={i.effect} onSave={effect=>save(i.id,{effect})}/>
    <DraftField className="idea-feedback" rows={2} aria-label={`${i.name} 피드백`} placeholder="피드백" value={i.feedback||''} onSave={feedback=>save(i.id,{feedback})}/>
  </li>;
});

export default function AugmentIdeas(){
  const [ideas,setIdeas]=useState([]);
  const [query,setQuery]=useState('');
  const [status,setStatus]=useState('all');
  const [source,setSource]=useState('all');
  const [error,setError]=useState(null);

  useEffect(()=>{
    fetch(`${API}/augment-ideas`).then(r=>{if(!r.ok)throw new Error();return r.json();})
      .then(v=>setIdeas(Array.isArray(v)?v:[]))
      .catch(()=>setError('백엔드(8080)에서 증강 아이디어를 불러오지 못했습니다.'));
  },[]);
  const save=useCallback(async(id,patch)=>{
    const res=await fetch(`${API}/augment-ideas/${id}`,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(patch)});
    if(!res.ok)throw new Error('save failed');
    const saved=await res.json();
    setIdeas(list=>list.map(i=>i.id===id?saved:i));
  },[]);
  const pick=useCallback((id,patch)=>save(id,patch).then(()=>setError(null)).catch(()=>setError('저장하지 못했습니다.')),[save]);

  // Status and search decide which cards show; typing feedback must not hide the card being typed in.
  const shown=filterIdeas(ideas,{query,status,source});
  const count=k=>filterIdeas(ideas,{status:k,source}).length;
  const sources=[...new Set(ideas.map(i=>i.source))];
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
      <span className="lab-hint codex-count">자동 저장 · <code>AUGMENT_IDEAS.json</code></span>
    </div>
    {error&&<p className="lab-error" role="alert">{error}</p>}
    <ul className="lab-grid idea-grid">
      {shown.map(i=>{
        const title=`${i.source} · ${i.group}`;
        const head=title!==lastGroup?(lastGroup=title):null;
        return <React.Fragment key={i.id}>
          {head&&<li className="codex-group"><h2>{head}</h2></li>}
          <IdeaCard idea={i} save={save} pick={pick}/>
        </React.Fragment>;
      })}
      {!shown.length&&<li className="lab-hint">조건에 맞는 항목이 없습니다.</li>}
    </ul>
  </>;
}
