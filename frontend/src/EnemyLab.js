// Enemy lab: static bestiary grid; clicking an enemy opens a fullscreen live
// arena where you directly fight that enemy with the real server AI, with notes
// saved to ENEMY_NOTES.json at the repository root. Open with ?lab.
import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {addEffect, resetEffects} from './mapdraw';
import {MotionBuffer} from './motion';
import {mergeShots} from './map';
import {bindGameInput,LAB_CODES} from './input';
import {activate} from './skills';
import {ENEMY_NAMES, ENEMY_SUMMARY, BOSS_PATTERNS} from './enemyNames';
import {LabFold, LabPortrait, LabStage, makeLabPlayer, showLabHit, POLL_MS, INTERP_DELAY, LAB_SESSION} from './LabStage';
import CodexLab from './CodexLab';
import AugmentIdeas from './AugmentIdeas';
import {groupEnemies, themeOf} from './enemyThemes';
import {API_ORIGIN} from './apiConfig';
import {FEEDBACK_ENABLED} from './buildFlags';
import './EnemyLab.css';

const API=`${API_ORIGIN}/lab`;
const TIERS=[['all','전체'],['legacy','기존'],['normal','일반'],['elite','정예'],['boss','보스'],['noted','메모 있음']];
const LEGACY=new Set(['spinner','charger','stalker','bomber','spitter','splitter','mite']);
const CAMERA_MODES=[['player','내 캐릭터'],['mid','중간 추적'],['fixed','카메라 고정'],['enemy','적 시점']];

export const SECTIONS=[['enemy','몬스터'],['skill','스킬'],['spell','주문'],['augment','증강'],['augmentIdea','증강 아이디어']];
const PUBLIC_SECTIONS=SECTIONS.filter(([k])=>k!=='augmentIdea');
export const sectionFromUrl=(search,devTools=FEEDBACK_ENABLED)=>{
  const t=new URLSearchParams(search).get('tab');
  const list=devTools?SECTIONS:PUBLIC_SECTIONS;
  return list.some(([k])=>k===t)?t:'enemy';
};
export const labGroup=t=>LEGACY.has(t.type)?'legacy':t.tier;
export function filterTypes(types,filter,notes,query){
  const q=query.trim().toLowerCase();
  return types.filter(t=>{
    if(filter==='noted'&&!notes[t.type])return false;
    if(!['all','noted'].includes(filter)&&labGroup(t)!==filter)return false;
    if(!q)return true;
    return [t.type,ENEMY_NAMES[t.type],ENEMY_SUMMARY[t.type],notes[t.type]?.text].some(s=>s&&s.toLowerCase().includes(q));
  });
}

const ENEMY_STAT_FIELDS=[
  ['hp','체력',value=>value>=1],
  ['speed','속도',value=>value>=0],
  ['xp','경험치',value=>value>=0],
  ['contact','충돌',value=>value>=0],
  ['r','반경',value=>value>0],
];

function EnemyStatEditor({type,field,label,value,onSave}){
  const [draft,setDraft]=useState(String(value));
  const [status,setStatus]=useState('');
  const saving=useRef(false);
  useEffect(()=>{setDraft(String(value));},[value]);
  const [, , isValid]=ENEMY_STAT_FIELDS.find(([key])=>key===field);
  const save=async()=>{
    if(saving.current||draft===String(value))return;
    const number=Number(draft);
    if(draft.trim()===''||!Number.isFinite(number)||!isValid(number)){
      setDraft(String(value));setStatus('invalid');return;
    }
    saving.current=true;setStatus('saving');
    try{await onSave(type,field,number);setStatus('saved');}
    catch(err){setStatus('error');}
    finally{saving.current=false;}
  };
  return <label>{label}
    <input type="number" step="any" min={field==='hp'?1:0} value={draft} readOnly={status==='saving'} aria-label={label}
      onChange={e=>{setDraft(e.target.value);setStatus('');}}
      onBlur={save}
      onKeyDown={e=>{
        if(e.key==='Enter'){e.preventDefault();save();e.currentTarget.blur();}
        else if(e.key==='Escape'&&!e.isComposing){e.preventDefault();e.stopPropagation();setDraft(String(value));setStatus('');}
      }}/>
    {status==='error'&&<span role="alert">저장 실패</span>}
    {status==='invalid'&&<span role="alert">올바른 값을 입력하세요</span>}
  </label>;
}

function NoteEditor({type,note,onSave}){
  const [text,setText]=useState(note?.text||'');
  const [saved,setSaved]=useState('saved');
  const timer=useRef(null),latest=useRef({text});
  latest.current={text};
  useEffect(()=>{setText(note?.text||'');setSaved('saved');},[type]); // eslint-disable-line react-hooks/exhaustive-deps
  const save=useCallback(async(next=latest.current)=>{
    clearTimeout(timer.current);timer.current=null;setSaved('saving');
    try{await onSave(type,next);setSaved('saved');}catch(err){setSaved('error');}
  },[onSave,type]);
  const schedule=next=>{setSaved('dirty');clearTimeout(timer.current);timer.current=setTimeout(()=>save(next),700);};
  useEffect(()=>()=>{if(timer.current){clearTimeout(timer.current);timer.current=null;onSave(type,latest.current).catch(()=>{});}},[type]); // eslint-disable-line react-hooks/exhaustive-deps
  return <div className="lab-note">
    <div className="lab-note-head">
      <label htmlFor="lab-note-text">수정 메모</label>
      <span className={`lab-saved ${saved}`}>{{saved:'저장됨',saving:'저장 중…',dirty:'입력 중',error:'저장 실패'}[saved]}</span>
    </div>
    <textarea id="lab-note-text" value={text} placeholder="예: 창 찌르기 예고가 너무 짧음. 0.8초 → 1.1초로. 회복 중 피격 판정 커지게."
      onChange={e=>{setText(e.target.value);schedule({text:e.target.value});}}
      onBlur={()=>saved==='dirty'&&save()}
      onKeyDown={e=>{if((e.metaKey||e.ctrlKey)&&e.key==='s'){e.preventDefault();save();}}}/>
    <p className="lab-hint">자동 저장 · ⌘/Ctrl+S · 저장 위치 <code>ENEMY_NOTES.json</code></p>
  </div>;
}

export function IdeaMemo({tab}){
  const [open,setOpen]=useState(false);
  const [text,setText]=useState('');
  const [ideas,setIdeas]=useState([]);
  const [status,setStatus]=useState('');
  const label=(SECTIONS.find(([k])=>k===tab)||[])[1]||'';
  useEffect(()=>{fetch(`${API}/ideas`).then(r=>r.ok?r.json():[]).then(v=>setIdeas(Array.isArray(v)?v:[])).catch(()=>{});},[]);
  const inputRef=useRef(null);
  const returnTo=useRef(null);
  useEffect(()=>{
    const onKey=e=>{
      if(e.code==='Equal'&&(e.metaKey||e.ctrlKey)&&!e.altKey){
        e.preventDefault();
        if(document.activeElement!==inputRef.current)returnTo.current=document.activeElement;
        setOpen(true);
        setTimeout(()=>inputRef.current?.focus(),0);
      }
    };
    window.addEventListener('keydown',onKey,true);return ()=>window.removeEventListener('keydown',onKey,true);
  },[]);
  // Hand focus back to whatever field the user was typing in before the hotkey.
  const close=useCallback(()=>{
    setOpen(false);
    const back=returnTo.current;returnTo.current=null;
    if(back&&back.isConnected&&back!==document.body)setTimeout(()=>back.focus(),0);
  },[]);
  // Esc closes this box first, before the Lab's own Esc (close item) sees it.
  useEffect(()=>{
    if(!open)return;
    const onKey=e=>{if(e.key==='Escape'&&!e.isComposing){e.preventDefault();e.stopImmediatePropagation();close();}};
    window.addEventListener('keydown',onKey,true);return ()=>window.removeEventListener('keydown',onKey,true);
  },[open,close]);
  const save=async()=>{
    if(!text.trim())return;
    try{
      const res=await fetch(`${API}/ideas`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({tab,text})});
      if(!res.ok)throw new Error();
      const idea=await res.json();
      setIdeas(v=>[...v,idea]);setText('');close();setStatus('저장됨');setTimeout(()=>setStatus(''),1500);
    }catch(err){setStatus('저장 실패');}
  };
  const mine=ideas.filter(i=>i.tab===tab);
  return <div className="lab-idea">
    {open&&<div className="lab-idea-box" role="dialog" aria-label={`새 ${label} 아이디어`}>
      <input ref={inputRef} autoFocus value={text} placeholder={`새 ${label} 아이디어 · Enter 저장 · Esc 닫기`} aria-label="아이디어 내용"
        onChange={e=>setText(e.target.value)}
        onKeyDown={e=>{
          if(e.nativeEvent.isComposing||e.keyCode===229)return;
          if(e.key==='Enter'){e.preventDefault();save();}
          else if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close();}
        }}/>
      {mine.length>0&&<ul>{mine.slice(-5).reverse().map(i=><li key={i.at}>{i.text}</li>)}</ul>}
    </div>}
    {status&&<span className="lab-idea-status" role="status">{status}</span>}
    <button className="lab-idea-btn" onClick={()=>{if(open)close();else{returnTo.current=null;setOpen(true);}}} aria-label="새 아이디어 메모" title="새 아이디어 메모 (⌘+=)">+{mine.length>0&&<small>{mine.length}</small>}</button>
  </div>;
}

export default function EnemyLab({devTools=FEEDBACK_ENABLED}={}){
  const sections=devTools?SECTIONS:PUBLIC_SECTIONS;
  const tiers=useMemo(()=>devTools?TIERS:TIERS.filter(([k])=>k!=='noted'),[devTools]);
  const [section,setSection]=useState(()=>sectionFromUrl(window.location.search,devTools));
  const [types,setTypes]=useState([]);
  const [notes,setNotes]=useState({});
  const [filter,setFilter]=useState('all');
  const [query,setQuery]=useState('');
  const [selected,setSelected]=useState(()=>new URLSearchParams(window.location.search).get('enemy')||null);
  const [playable,setPlayable]=useState(true);
  const [attack,setAttack]=useState(false);
  const [still,setStill]=useState(false);
  const [cameraMode,setCameraMode]=useState('player');
  const [reduced,setReduced]=useState(()=>window.matchMedia?.('(prefers-reduced-motion: reduce)').matches||false);
  const effectivePlayable=devTools?playable:true;
  const effectiveCamera=devTools?cameraMode:'player';
  const effectiveReduced=devTools?reduced:(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches||false);
  const [error,setError]=useState(null);
  const [showAll,setShowAll]=useState(false);
  const [byTheme,setByTheme]=useState(()=>{try{return localStorage.getItem('enemyLabSort')!=='list';}catch{return true;}});
  const groupRefs=useRef({});
  const scenes=useRef({});
  const meRef=useRef(null);
  const keysRef=useRef({});
  const [stats,setStats]=useState({});

  useEffect(()=>{
    const req=devTools
      ?Promise.all([fetch(`${API}/types`).then(r=>r.json()),fetch(`${API}/notes`).then(r=>r.json())])
      :fetch(`${API}/types`).then(r=>r.json()).then(t=>[t,{}]);
    req
      .then(([t,n])=>{setTypes(t);setNotes(n);setError(null);})
      .catch(()=>setError(devTools?'백엔드(8080)에 연결할 수 없습니다. `npm start --prefix backend`가 실행 중인지 확인하세요.':'도감 데이터를 불러올 수 없습니다. 잠시 후 다시 시도해 주세요.'));
  },[devTools]);

  // Bind real game keyboard controls when fighting directly in the lab.
  useEffect(()=>{
    if(!selected||!effectivePlayable){keysRef.current={};return;}
    meRef.current=makeLabPlayer();
    resetEffects();
    const input=bindGameInput(window,()=>true,code=>{
      if(meRef.current)activate(meRef.current,code,performance.now());
    },LAB_CODES);
    keysRef.current=input.keys;
    return ()=>{input.dispose();keysRef.current={};};
  },[selected,effectivePlayable]);

  // Poll/step the live server simulation ONLY for the currently open fullscreen enemy.
  useEffect(()=>{
    if(!selected)return;
    delete scenes.current[selected];
    let stop=false,timer;
    const poll=async()=>{
      const started=performance.now();
      if(!document.hidden){
        try{
          let scene,at;
          if(effectivePlayable&&meRef.current){
            const me=meRef.current;
            const poses=me.swordPoses.splice(0);
            const bursts=me.skills.bursts.splice(0);
            const body={
              x:me.pos.x,y:me.pos.y,vx:me.speed.x*30,vy:me.speed.y*30,
              sw_angle:me.sw_angle,sw_r:me.sw_r,sw_w:me.sw_w,sw_h:me.sw_h,
              poses,bursts,skillState:me.combatState,session:LAB_SESSION,
            };
            const res=await fetch(`${API}/step/${selected}`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
            scene=await res.json();at=performance.now();
            if(stop)return;
            (scene.attackHits||[]).forEach(showLabHit);
            if((scene.attackHits||[]).some(h=>h.deflectSpin)&&me.skills)me.skills.direction*=-1;
            for(const c of scene.corrections||[]){
              me.pos.x+=c.dx||0;me.pos.y+=c.dy||0;
              me.speed.x+=(c.dvx||0)/30;me.speed.y+=(c.dvy||0)/30;
            }
            if(scene.damageTaken>0){
              addEffect('hurt',{...me.pos,id:me.id},`−${scene.damageTaken}`,at);
              me.hp-=scene.damageTaken;
              if(me.hp<=0)me.hp=me.hpmax;
            }
            me.poisoned=!!scene.dummy?.poisoned;
          }else{
            const params=new URLSearchParams({types:selected,attack:attack?'1':'0',still:still?'1':'0',session:LAB_SESSION});
            const data=await fetch(`${API}/state?${params}`).then(r=>r.json());
            at=performance.now();
            if(stop)return;
            scene=data[selected];
          }
          if(scene){
            let entry=scenes.current[selected];
            if(!entry){
              entry={enemyMotion:new MotionBuffer(INTERP_DELAY),dummyMotion:new MotionBuffer(INTERP_DELAY),projectiles:{list:[],at:0},seenBlasts:new Set()};
              scenes.current[selected]=entry;
            }
            entry.scene=scene;
            entry.at=at;
            entry.enemyMotion.push(scene.enemies||[],at);
            entry.dummyMotion.push([{id:'lab-dummy',...scene.dummy,sw_speed:-3.1}],at);
            entry.projectiles=mergeShots(entry.projectiles,scene.projectiles||[],at,INTERP_DELAY);
            for(const blast of scene.blasts||[]){
              if(entry.seenBlasts.has(blast.id))continue;
              entry.seenBlasts.add(blast.id);
              addEffect(blast.kind==='pop'?'balloonPop':'bomb',blast,'');
            }
            if(entry.seenBlasts.size>200)entry.seenBlasts=new Set([...entry.seenBlasts].slice(-50));
            const next={hits:scene.hits,damage:scene.damage};
            setStats(s=>{
              const prev=s[selected];
              if(prev&&prev.hits===next.hits&&prev.damage===next.damage)return s;
              return {...s,[selected]:next};
            });
          }
          setError(null);
        }catch(err){if(!stop)setError(devTools?'시뮬레이션 응답이 없습니다. 백엔드를 확인하세요.':'시뮬레이션 응답이 없습니다. 잠시 후 다시 시도해 주세요.');}
      }
      if(!stop)timer=setTimeout(poll,Math.max(0,POLL_MS-(performance.now()-started)));
    };
    poll();
    return ()=>{stop=true;clearTimeout(timer);};
  },[attack,still,selected,effectivePlayable,devTools]);

  useEffect(()=>{
    const url=new URL(window.location.href);
    if(selected&&section==='enemy')url.searchParams.set('enemy',selected);else url.searchParams.delete('enemy');
    if(section==='enemy')url.searchParams.delete('tab');else url.searchParams.set('tab',section);
    window.history.replaceState(null,'',url);
  },[selected,section]);
  const openSection=k=>{
    if(k!==section){
      const url=new URL(window.location.href);
      url.searchParams.delete('item');
      window.history.replaceState(null,'',url);
    }
    setSection(k);
    if(k!=='enemy')setSelected(null);
  };

  const filtered=useMemo(()=>filterTypes(types,filter,notes,query),[types,filter,notes,query]);
  const groups=useMemo(()=>byTheme?groupEnemies(filtered):[{key:'all',items:filtered}],[byTheme,filtered]);
  const shown=useMemo(()=>groups.flatMap(g=>g.items),[groups]);
  const changeSort=v=>{setByTheme(v);try{localStorage.setItem('enemyLabSort',v?'theme':'list');}catch{}};
  const current=types.find(t=>t.type===selected);
  const currentIdx=current?shown.findIndex(t=>t.type===current.type):-1;
  const counts=useMemo(()=>Object.fromEntries(tiers.map(([k])=>[k,filterTypes(types,k,notes,'').length])),[tiers,types,notes]);
  const noted=Object.entries(notes);

  useEffect(()=>{
    const onKey=e=>{
      if(e.target.tagName==='TEXTAREA'||e.target.tagName==='INPUT'||e.target.tagName==='SELECT')return;
      if(section!=='enemy')return;
      if(e.key==='Escape')setSelected(null);
      else if(selected&&shown.length>1){
        const prev=(e.metaKey&&(e.key==='ArrowLeft'||e.key==='ArrowUp'))||(!effectivePlayable&&!e.metaKey&&e.key==='ArrowLeft');
        const next=(e.metaKey&&(e.key==='ArrowRight'||e.key==='ArrowDown'))||(!effectivePlayable&&!e.metaKey&&e.key==='ArrowRight');
        if(prev||next){
          e.preventDefault();
          const idx=shown.findIndex(t=>t.type===selected);
          if(idx>=0)setSelected(shown[(idx+(next?1:-1)+shown.length)%shown.length].type);
        }
      }
    };
    window.addEventListener('keydown',onKey);return ()=>window.removeEventListener('keydown',onKey);
  },[selected,shown,effectivePlayable,section]);

  const saveNote=useCallback(async(type,note)=>{
    const res=await fetch(`${API}/notes/${type}`,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(note)});
    if(!res.ok)throw new Error('save failed');
    const saved=await res.json();
    setNotes(n=>{const next={...n};if(saved)next[type]=saved;else delete next[type];return next;});
  },[]);
  const saveEnemyStat=useCallback(async(type,key,value)=>{
    const res=await fetch(`${API}/types/${type}`,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({key,value})});
    if(!res.ok)throw new Error('save failed');
    const updated=await res.json();
    setTypes(items=>items.map(item=>item.type===type?{...item,[key]:updated[key]}:item));
  },[]);
  const reset=type=>{
    const entry=scenes.current[type];
    if(entry){entry.enemyMotion.clear();entry.dummyMotion.clear();entry.projectiles={list:[],at:0};entry.seenBlasts?.clear();entry.resetCamera=true;}
    if(effectivePlayable){meRef.current=makeLabPlayer();resetEffects();}
    return fetch(`${API}/reset/${type}`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({session:LAB_SESSION})});
  };

  const stepSelected=delta=>{
    if(currentIdx<0||shown.length<2)return;
    setSelected(shown[(currentIdx+delta+shown.length)%shown.length].type);
  };

  return <div className="lab">
    <header className="lab-header">
      <div>
        <h1>도감{devTools&&<span> · 수정 메모</span>}</h1>
        <p>{devTools
          ?(section==='augmentIdea'?'전체화면으로 열면 열람 완료로 기록됩니다. 메모 구현 요청 시 열람 완료와 적용 요청 항목이 구현 대상에 들어갑니다.'
            :section==='enemy'?'몬스터를 클릭하면 해당 적과 직접 싸워보며 패턴을 테스트할 수 있습니다.'
            :'카드를 클릭하면 실제 게임 엔진으로 이펙트를 확인할 수 있습니다. 발동 조건이 필요한 효과는 그 상황을 만들어 둡니다.')
          :(section==='enemy'?'몬스터를 클릭하면 움직임과 패턴 설명을 확인할 수 있습니다.'
            :'카드를 클릭하면 이펙트와 설명을 확인할 수 있습니다.')}</p>
      </div>
      <nav className="lab-sections" role="tablist" aria-label="도감 종류">
        {sections.map(([k,l])=><button key={k} role="tab" aria-selected={section===k} className={section===k?'on':''} onClick={()=>openSection(k)}>{l}</button>)}
      </nav>
      <a className="lab-back" href={window.location.pathname}>게임으로 ↗</a>
    </header>
    {devTools&&<IdeaMemo tab={section==='augmentIdea'?'augment':section}/>}
    <div className="lab-main">
    {devTools&&section==='augmentIdea'?<AugmentIdeas/>:section!=='enemy'?<CodexLab key={section} section={section} devTools={devTools}/>:<>
    <div className="lab-toolbar">
      <div className="lab-tabs" role="tablist">
        {tiers.map(([k,l])=><button key={k} role="tab" aria-selected={filter===k} className={filter===k?'on':''} onClick={()=>setFilter(k)}>{l}<em>{counts[k]||0}</em></button>)}
      </div>
      <input className="lab-search" type="search" placeholder={devTools?'이름·설명·메모 검색':'이름·설명 검색'} value={query} onChange={e=>setQuery(e.target.value)} aria-label="적 검색"/>
      <div className="lab-tabs" role="group" aria-label="몬스터 정렬">
        <span className="lab-hint">정렬</span>
        <button type="button" aria-pressed={byTheme} className={byTheme?'on':''} onClick={()=>changeSort(true)}>보스 컨셉</button>
        <button type="button" aria-pressed={!byTheme} className={!byTheme?'on':''} onClick={()=>changeSort(false)}>목록</button>
      </div>
      {devTools&&<button className="lab-ghost" onClick={()=>setShowAll(v=>!v)}>메모 전체 {noted.length}</button>}
    </div>
    {byTheme&&!current&&groups.length>1&&<nav className="lab-tabs codex-jump" aria-label="컨셉 바로가기">
      {groups.map(g=><button key={g.key} type="button" onClick={()=>groupRefs.current[g.key]?.scrollIntoView({block:'center'})}>{g.title}<em>{g.items.length}</em></button>)}
    </nav>}
    {error&&<p className="lab-error" role="alert">{error}</p>}
    {devTools&&showAll&&<section className="lab-allnotes" aria-label="모든 메모">
      {noted.length?noted.map(([t,n])=><button key={t} onClick={()=>{setSelected(t);setShowAll(false);}}>
        <b>{ENEMY_NAMES[t]||t}</b><p>{n.text}</p></button>)
        :<p className="lab-hint">아직 메모가 없습니다.</p>}
    </section>}
    <ul className={`lab-grid${current?' hidden':''}`}>
      {groups.map(g=><React.Fragment key={g.key}>
      {g.title&&<li className="codex-group" ref={el=>{groupRefs.current[g.key]=el;}}><h2>{g.title}<em>{g.items.length}</em>{g.concept&&<small>{g.concept}</small>}</h2></li>}
      {g.items.map(t=>{
        const note=devTools?notes[t.type]:null;
        return <li key={t.type}>
          <button className={`lab-card ${selected===t.type?'on':''}`} onClick={()=>setSelected(t.type)} aria-pressed={selected===t.type}>
            <LabPortrait info={t} width={232} height={150}/>
            <span className="lab-card-title">
              <b>{ENEMY_NAMES[t.type]||t.type}</b>
              {note&&<i className="lab-dot" title="메모 있음"/>}
              <span className={`lab-tier ${labGroup(t)}`}>{TIERS.find(x=>x[0]===labGroup(t))?.[1]}</span>
            </span>
            <span className="lab-card-sub">{ENEMY_SUMMARY[t.type]}</span>
          </button>
        </li>;
      })}
      </React.Fragment>)}
      {!shown.length&&!error&&<li className="lab-hint">조건에 맞는 적이 없습니다.</li>}
    </ul>
    {current&&<div className="lab-modal" role="dialog" aria-modal="true" aria-label={`${ENEMY_NAMES[current.type]||current.type} 실시간 전투`}>
      <header className="lab-modal-bar">
        <div className="lab-modal-title">
          <h2>{ENEMY_NAMES[current.type]||current.type}</h2>
          {devTools&&<code>{current.type}</code>}
          <span className={`lab-tier ${labGroup(current)}`}>{TIERS.find(x=>x[0]===labGroup(current))?.[1]}</span>
          {themeOf(current.type)&&<span className="lab-hint">{themeOf(current.type).title}</span>}
        </div>
        <div className="lab-modal-controls">
          {devTools&&<>
            <label><input type="checkbox" checked={playable} onChange={e=>setPlayable(e.target.checked)}/> 직접 조작</label>
            <select value={cameraMode} aria-label="카메라 모드" onChange={e=>setCameraMode(e.target.value)}>
              {CAMERA_MODES.map(([v,l])=><option key={v} value={v}>{l}</option>)}
            </select>
            {!playable&&<>
              <label><input type="checkbox" checked={attack} onChange={e=>setAttack(e.target.checked)}/> 더미가 공격</label>
              <label><input type="checkbox" checked={still} onChange={e=>setStill(e.target.checked)}/> 더미 정지</label>
            </>}
            <label><input type="checkbox" checked={reduced} onChange={e=>setReduced(e.target.checked)}/> 모션 감소</label>
          </>}
          <button className="lab-ghost" onClick={()=>reset(current.type)}>처음부터</button>
          <button className="lab-close" onClick={()=>setSelected(null)} aria-label="목록으로">×</button>
        </div>
      </header>
      <div className="lab-modal-body">
        {shown.length>1&&<>
          <button className="lab-edge-nav lab-edge-prev" onClick={()=>stepSelected(-1)} aria-label="이전 적" title="이전 적 (⌘+←/↑)">‹</button>
          <button className="lab-edge-nav lab-edge-next" onClick={()=>stepSelected(1)} aria-label="다음 적" title="다음 적 (⌘+→/↓)">›</button>
        </>}
        <LabStage type={current.type} tier={current.tier} scenes={scenes} reduced={effectiveReduced} cameraMode={effectiveCamera} playable={effectivePlayable} meRef={meRef} keysRef={keysRef}/>
        <aside className="lab-sidebar">
          <p className="lab-summary">{ENEMY_SUMMARY[current.type]}</p>
          {BOSS_PATTERNS[current.type]&&<LabFold id="enemy-patterns" title={`보스 패턴 ${BOSS_PATTERNS[current.type].length}개`} defaultOpen={!devTools}><section className="lab-patterns" aria-label="보스 패턴 목록">
            <ul>
              {BOSS_PATTERNS[current.type].map(p=><li key={p.name}><b>{p.name}</b><p>{p.desc}</p></li>)}
            </ul>
          </section></LabFold>}
          {devTools&&<>
            <LabFold id="enemy-stats" title="능력치 · 피격 통계">
            <div className="codex-coeffs">
              {ENEMY_STAT_FIELDS.map(([key,label])=><EnemyStatEditor key={`${current.type}-${key}`} type={current.type} field={key} label={label} value={current[key]} onSave={saveEnemyStat}/>)}
            </div>
            <p className="lab-hint">Enter 저장 · Esc 취소 · 전투에는 백엔드 재시작 후 적용됩니다.</p>
            <dl className="lab-stats">
              <div><dt>등장</dt><dd>{current.tier==='boss'?'위협 5배수':current.tier==='elite'?'위협 3·8·13… (2~3마리 무리)':current.unlock?`위협 ${current.unlock}+`:'소환'}</dd></div>
              <div><dt>피격</dt><dd>{stats[current.type]?.hits??0}회 / {stats[current.type]?.damage??0}</dd></div>
            </dl>
            </LabFold>
            <NoteEditor key={current.type} type={current.type} note={notes[current.type]} onSave={saveNote}/>
          </>}
        </aside>
      </div>
    </div>}
    </>}
    </div>
  </div>;
}
