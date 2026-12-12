// Enemy lab: static bestiary grid; clicking an enemy opens a fullscreen live
// arena where you directly fight that enemy with the real server AI, with notes
// saved to ENEMY_NOTES.json at the repository root. Open with ?lab.
import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {addEffect, resetEffects} from './mapdraw';
import {MotionBuffer} from './motion';
import {mergeShots} from './map';
import {bindGameInput,LAB_CODES} from './input';
import {ENEMY_NAMES, ENEMY_SUMMARY, BOSS_PATTERNS, VARIANTS} from './enemyNames';
import {variantIconUrls} from './variantArt';
import {LabEffectPreview, LabFold, LabPortrait, LabStage, makeLabPlayer, showLabHit, POLL_MS, INTERP_DELAY, LAB_SESSION} from './LabStage';
import {LabIconButton, LabNameEditor, LabNavigation, LabSearch, LabToggle} from './LabControls';
import CodexLab, {commitThen, DescriptionEditor, isComposingKey} from './CodexLab';
import AugmentIdeas from './AugmentIdeas';
import IconLab from './IconLab';
import PlayerLab from './PlayerLab';
import SynergyLab from './SynergyLab';
import {groupEnemies, themeOf, themeTitle} from './enemyThemes';
import {API_ORIGIN} from './apiConfig';
import {FEEDBACK_ENABLED} from './buildFlags';
import './EnemyLab.css';

const API=`${API_ORIGIN}/lab`;
const TIERS=[['all','전체'],['legacy','기존'],['normal','일반'],['elite','정예'],['boss','보스'],['variant','변칙'],['noted','메모 있음']];
const LEGACY=new Set(['spinner','charger','stalker','bomber','spitter','splitter','mite']);
const LAB_VARIANTS=[['','기본 개체'],...VARIANTS.map(v=>[v.id,v.name])];
const variantOf=id=>VARIANTS.find(v=>v.id===id);
// 변칙 개체 share their base enemy type, so their notes live under their own key.
const VARIANT_NOTE='variant:';
export const noteKeyOf=(type,variant)=>variant?VARIANT_NOTE+variant:type;
const PLAYER_BURN_PREVIEW={id:'burn',name:'플레이어 화상',info:{type:'player'},summary:'화상이 적용되면 기사 양쪽에서 불꽃과 불씨가 올라옵니다.'};
const CAMERA_MODES=[['player','내 캐릭터'],['mid','중간 추적'],['fixed','카메라 고정'],['enemy','적 시점']];

function VariantEffects({types,reduced}){
  const [id,setId]=useState(VARIANTS[0].id);
  const [playing,setPlaying]=useState(true);
  const [replay,setReplay]=useState(0);
  const examples=useMemo(()=>[
    ...VARIANTS.map(v=>({...v,info:{type:v.type,...types.find(t=>t.type===v.type),variant:v.id}})),
    PLAYER_BURN_PREVIEW,
  ],[types]);
  const current=examples.find(example=>example.id===id);
  return <section className="lab-effect-preview" aria-labelledby="lab-effect-title">
    <LabEffectPreview key={id} info={current.info} name={current.name} reduced={reduced} playing={playing} replay={replay}/>
    <div className="lab-effect-controls">
      <h2 id="lab-effect-title">이펙트 미리보기</h2>
      <select aria-label="미리 볼 이펙트" value={id} onChange={e=>{setId(e.target.value);setPlaying(true);}}>
        {examples.map(v=><option key={v.id} value={v.id}>{v.name}</option>)}
      </select>
      {!reduced&&<div className="lab-tool-group">
        <button type="button" className="lab-ghost" onClick={()=>setPlaying(v=>!v)}>{playing?'일시정지':'재생'}</button>
        <button type="button" className="lab-ghost" onClick={()=>{setReplay(v=>v+1);setPlaying(true);}}>처음부터</button>
      </div>}
      <p>{current.summary}</p>
    </div>
  </section>;
}

export const SECTIONS=[['enemy','몬스터'],['player','플레이어'],['skill','스킬'],['spell','주문'],['augment','증강'],['synergy','시너지'],['augmentIdea','증강 아이디어'],['icon','아이콘']];
const PUBLIC_SECTIONS=SECTIONS.filter(([k])=>k!=='augmentIdea'&&k!=='icon');
export const sectionFromUrl=(search,devTools=FEEDBACK_ENABLED)=>{
  const t=new URLSearchParams(search).get('tab');
  const list=devTools?SECTIONS:PUBLIC_SECTIONS;
  return list.some(([k])=>k===t)?t:'enemy';
};
export const labGroup=t=>LEGACY.has(t.type)?'legacy':t.tier;
const enemyName=type=>ENEMY_NAMES[type]||type;
export function filterTypes(types,filter,notes,query,nameOf=enemyName,summaryOf=type=>ENEMY_SUMMARY[type]){
  const q=query.trim().toLowerCase();
  return types.filter(t=>{
    if(filter==='noted'&&!notes[t.type])return false;
    if(!['all','noted'].includes(filter)&&labGroup(t)!==filter)return false;
    if(!q)return true;
    return [t.type,nameOf(t.type),summaryOf(t.type),notes[t.type]?.text].some(s=>s&&s.toLowerCase().includes(q));
  });
}

const ENEMY_STAT_FIELDS=[
  ['hp','체력',value=>value>=1],
  ['speed','속도',value=>value>=0],
  ['xp','경험치',value=>value>=0],
  ['contact','충돌',value=>value>=0],
  ['r','반경',value=>value>0],
];

// Behaviour numbers from bestiary.js THEME_TUNING; `Deg` keys are degrees in the source (`150*DEG`).
const TUNE_LABELS={
  swordLen:'검 길이',swordLenDual:'쌍검 길이',swordWidth:'검 두께',swordOffset:'검 거리',
  spinDeg:'회전 속도 °/s',spinSlowDeg:'느린 회전 °/s',spinFastDeg:'빠른 회전 °/s',
  slowMs:'느린 회전 ms',fastMs:'빠른 회전 ms',
  thrustLength:'찌르기 길이',thrustWidth:'찌르기 폭',thrustDamage:'찌르기 피해',thrustRange:'찌르기 거리',
  slamReach:'내려찍기 사거리',slamFanDeg:'내려찍기 각도°',slamDamage:'내려찍기 피해',
  slashLength:'베기 길이',slashSpreadDeg:'베기 각도°',slashDamage:'베기 피해',
  dashLength:'돌진 길이',dashWidth:'돌진 폭',dashSpeed:'돌진 속도',dashMs:'돌진 ms',dashDamage:'돌진 피해',
  waveSpeed:'검기 속도',waveDamage:'검기 피해',waveReturnMs:'검기 회수 ms',waveTaken:'검기 중 받는 피해×',
  spinR:'회전 베기 반경',spinDamage:'회전 베기 피해',spinCooldownMs:'회전 베기 쿨타임 ms',throwCooldownMs:'검 던지기 쿨타임 ms',catchWarnMs:'회수 베기 최소 예고 ms',
  dashThrough:'조준 지점 이후 돌진 거리',dashKnockback:'돌진 넉백 속도',
  regrowMs:'풍선 재생성 ms',range:'공격 거리',keep:'유지 거리',turn:'선회 rad/s',windup:'예고 ms',windupMs:'돌진 준비 ms',dashWindup:'돌진 준비 ms',active:'공격 ms',recover:'후딜 ms',recoverMs:'회복 ms',staggerRecoverMs:'경직 회복 ms',unarmedMs:'창 없는 시간 ms',cooldown:'재사용 ms',
  maskDashWarnMs:'분신 돌진 예고 ms',maskDashSpeed:'분신 돌진 속도',maskDashEveryMs:'분신 돌진 주기 ms',
  ringRadius:'대형 반경',minShotRange:'최소 사격 거리',shotRange:'최대 사격 거리',shotSpeed:'투사체 속도',
  maskSwapMinMs:'바꿔치기 최소 간격 ms',maskSwapMaxMs:'바꿔치기 최대 간격 ms (체력 50% 이상)',
  maskSwapLowMaxMs:'바꿔치기 최대 간격 ms (체력 50% 미만)',maskSwapFxMs:'바꿔치기 연출 ms',
  length:'공격 길이',spreadDeg:'공격 각도°',damage:'피해',r:'반경',speed:'투사체 속도',lifeMs:'투사체 ms',
};
// Numeric fields of backend VARIANTS (variants.js); unknown keys show their own name.
const VARIANT_LABELS={
  chance:'등장 확률',hp:'체력×',xp:'경험치×',r:'반경×',speed:'속도×',haste:'가속',windup:'예고×',burnTick:'화상 피해',burnEvery:'화상 간격 ms',burnMs:'화상 지속 ms',
  slowFactor:'둔화 배율',slowMs:'둔화 ms',cloudDelay:'구름 지연 ms',cloudGrowMs:'독 구름 확산 ms',cloudR:'구름 반경',cloudMs:'구름 지속 ms',tick:'틱 피해',
  minChildren:'최소 분열 수',maxChildren:'최대 분열 수',childR:'새끼 반경×',childHp:'새끼 체력×',childXp:'새끼 경험치×',spread:'퍼짐',every:'주기 ms',hideMs:'은신 ms',hideSpeed:'은신 속도×',
  jitter:'주기 편차 ms',warnMs:'예고 ms',near:'최소 거리',far:'최대 거리',tearDelay:'균열 지연 ms',tearR:'균열 반경',tearDamage:'균열 피해',
  taken:'받는 피해×',arcDeg:'방패 각도°',turnDeg:'고개 회전 속도 °/s',lifeMs:'지속 ms',flee:'도주 속도×',minSpeed:'최소 도주 속도',
  attackMs:'공격 시간 ms',fleeMs:'도주 시간 ms',dashEvery:'돌진 주기 ms',dashRange:'돌진 사거리',dashWarnMs:'돌진 예고 ms',dashLength:'돌진 거리',dashMs:'돌진 ms',dashWidth:'돌진 폭',dashDamage:'돌진 피해',
  trailEvery:'장판 간격 ms',trailR:'장판 반경',trailMs:'장판 지속 ms',trailSlow:'장판 둔화',puffEvery:'독 구름 주기 ms',puffDelay:'독 구름 지연 ms',puffR:'독 구름 반경',puffMs:'독 구름 지속 ms',warpCooldownMs:'순간이동 대기 ms',
};
const tuneLabel=key=>TUNE_LABELS[key]||key;

function EnemyStatEditor({type,field,label,value,onSave,isValid=ENEMY_STAT_FIELDS.find(([key])=>key===field)?.[2]||Number.isFinite}){
  const [draft,setDraft]=useState(String(value));
  const [status,setStatus]=useState('');
  const saving=useRef(false);
  useEffect(()=>{setDraft(String(value));},[value]);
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
  return <label title={field}>{label}
    <input type="number" step="any" min={field==='hp'?1:undefined} value={draft} readOnly={status==='saving'} aria-label={label}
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
    <textarea id="lab-note-text" value={text}
      onChange={e=>{setText(e.target.value);schedule({text:e.target.value});}}
      onBlur={()=>saved==='dirty'&&save()}
      onKeyDown={e=>{if((e.metaKey||e.ctrlKey)&&e.key==='s'){e.preventDefault();save();}}}/>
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
      <input ref={inputRef} autoFocus value={text} placeholder={`새 ${label} 아이디어`} aria-label="아이디어 내용"
        onChange={e=>setText(e.target.value)}
        onKeyDown={e=>{
          if(e.nativeEvent.isComposing||e.keyCode===229)return;
          if(e.key==='Enter'){e.preventDefault();save();}
          else if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close();}
        }}/>
      {mine.length>0&&<ul>{mine.slice(-5).reverse().map(i=><li key={i.at}>{i.text}</li>)}</ul>}
    </div>}
    {status&&<span className="lab-idea-status" role="status">{status}</span>}
    <LabIconButton className="lab-idea-btn" icon="plus" label="새 아이디어 메모" aria-expanded={open}
      onClick={()=>{if(open)close();else{returnTo.current=null;setOpen(true);}}}>
      {mine.length>0&&<small aria-hidden="true">{mine.length}</small>}
    </LabIconButton>
  </div>;
}

export default function EnemyLab({devTools=FEEDBACK_ENABLED}={}){
  const sections=devTools?SECTIONS:PUBLIC_SECTIONS;
  const tiers=useMemo(()=>devTools?TIERS:TIERS.filter(([k])=>k!=='noted'),[devTools]);
  const [section,setSection]=useState(()=>sectionFromUrl(window.location.search,devTools));
  const [types,setTypes]=useState([]);
  const [names,setNames]=useState({});
  const [summaries,setSummaries]=useState({});
  const [patternDescs,setPatternDescs]=useState({});
  const [notes,setNotes]=useState({});
  const [filter,setFilter]=useState(()=>new URLSearchParams(window.location.search).get('view')==='variants'?'variant':'all');
  const [query,setQuery]=useState('');
  const [selected,setSelected]=useState(()=>new URLSearchParams(window.location.search).get('enemy')||null);
  const [playable,setPlayable]=useState(true);
  const [attack,setAttack]=useState(false);
  const [still,setStill]=useState(false);
  const [variant,setVariant]=useState(()=>new URLSearchParams(window.location.search).get('variant')||'');
  const [floorPreview,setFloorPreview]=useState('auto');
  const [cameraMode,setCameraMode]=useState('player');
  const [reduced,setReduced]=useState(()=>window.matchMedia?.('(prefers-reduced-motion: reduce)').matches||false);
  const [showBladeHitboxes,setShowBladeHitboxes]=useState(()=>new URLSearchParams(window.location.search).get('hitboxes')==='1');
  const effectivePlayable=devTools?playable:true;
  const effectiveCamera=devTools?cameraMode:'player';
  const effectiveReduced=devTools?reduced:(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches||false);
  const [error,setError]=useState(null);
  const [showAll,setShowAll]=useState(false);
  const [byTheme,setByTheme]=useState(()=>{try{return localStorage.getItem('enemyLabSort')!=='list';}catch{return true;}});
  const groupRefs=useRef({});
  const searchRef=useRef(null);
  const focusSearchRef=useRef(false);
  const scenes=useRef({});
  const meRef=useRef(null);
  const keysRef=useRef({});
  const [stats,setStats]=useState({});
  const [variantStats,setVariantStats]=useState({});

  useEffect(()=>{
    const req=devTools
      ?Promise.all([fetch(`${API}/types`).then(r=>r.json()),fetch(`${API}/notes`).then(r=>r.json())])
      :fetch(`${API}/types`).then(r=>r.json()).then(t=>[t,{}]);
    req
      .then(([t,n])=>{setTypes(t);setNotes(n);setError(null);})
      .catch(()=>setError(devTools?'백엔드(8080)에 연결할 수 없습니다.':'도감 데이터를 불러올 수 없습니다. 잠시 후 다시 시도해 주세요.'));
  },[devTools]);
  useEffect(()=>{
    if(!devTools)return;
    fetch(`${API}/variants`).then(r=>r.ok?r.json():{}).then(setVariantStats).catch(()=>{});
  },[devTools]);

  // Bind real game keyboard controls when fighting directly in the lab.
  useEffect(()=>{
    if(!selected||!effectivePlayable){keysRef.current={};return;}
    meRef.current=makeLabPlayer();
    resetEffects();
    const input=bindGameInput(window,()=>true,code=>meRef.current?.cast(code),LAB_CODES);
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
              poses,bursts,skillState:me.combatState,session:LAB_SESSION,variant,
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
              addEffect('hurt',{...me.pos,id:me.id,noImpact:!!scene.bleedOnly},`−${scene.damageTaken}`,at);
              me.hp-=scene.damageTaken;
              if(me.hp<=0)me.hp=me.hpmax;
            }
            me.poisoned=!!scene.dummy?.poisoned;
          }else{
            const params=new URLSearchParams({types:selected,attack:attack?'1':'0',still:still?'1':'0',session:LAB_SESSION,variant});
            const data=await fetch(`${API}/state?${params}`).then(r=>r.json());
            at=performance.now();
            if(stop)return;
            scene=data[selected];
            (scene?.killHits||[]).forEach(showLabHit);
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
        }catch(err){if(!stop)setError(devTools?'시뮬레이션 응답이 없습니다.':'시뮬레이션 응답이 없습니다. 잠시 후 다시 시도해 주세요.');}
      }
      if(!stop)timer=setTimeout(poll,Math.max(0,POLL_MS-(performance.now()-started)));
    };
    poll();
    return ()=>{stop=true;clearTimeout(timer);};
  },[attack,still,selected,effectivePlayable,devTools,variant]);

  useEffect(()=>{
    const url=new URL(window.location.href);
    if(selected&&section==='enemy')url.searchParams.set('enemy',selected);else url.searchParams.delete('enemy');
    if(section==='enemy')url.searchParams.delete('tab');else url.searchParams.set('tab',section);
    if(variant&&section==='enemy')url.searchParams.set('variant',variant);else url.searchParams.delete('variant');
    if(filter==='variant'&&section==='enemy')url.searchParams.set('view','variants');else url.searchParams.delete('view');
    window.history.replaceState(null,'',url);
  },[selected,section,variant,filter]);
  const openSection=k=>{
    if(k!==section){
      const url=new URL(window.location.href);
      url.searchParams.delete('item');
      window.history.replaceState(null,'',url);
    }
    setSection(k);
    if(k!=='enemy')setSelected(null);
  };

  const nameOf=useCallback(type=>names[`enemy:${type}`]||enemyName(type),[names]);
  const summaryOf=useCallback(type=>summaries[type]??ENEMY_SUMMARY[type],[summaries]);
  const filtered=useMemo(()=>filterTypes(types,filter,notes,query,nameOf,summaryOf),[types,filter,notes,query,nameOf,summaryOf]);
  const groups=useMemo(()=>byTheme?groupEnemies(filtered,nameOf):[{key:'all',items:filtered}],[byTheme,filtered,nameOf]);
  const shown=useMemo(()=>groups.flatMap(g=>g.items),[groups]);
  const changeSort=v=>{setByTheme(v);try{localStorage.setItem('enemyLabSort',v?'theme':'list');}catch{}};
  const current=types.find(t=>t.type===selected);
  const currentTheme=current&&themeOf(current.type);
  const currentIdx=current?shown.findIndex(t=>t.type===current.type):-1;
  const counts=useMemo(()=>Object.fromEntries(tiers.map(([k])=>[k,k==='variant'?VARIANTS.length:filterTypes(types,k,notes,'').length])),[tiers,types,notes]);
  const variantCards=useMemo(()=>{
    if(filter!=='variant')return [];
    const q=query.trim().toLowerCase();
    return VARIANTS.filter(v=>!q||[v.id,v.name,v.summary].some(s=>s.toLowerCase().includes(q)))
      .map(v=>({...v,info:{...(types.find(t=>t.type===v.type)||{type:v.type}),variant:v.id}}));
  },[filter,query,types]);
  const openVariant=v=>{setVariant(v.id);setSelected(v.type);};
  const currentVariant=variantOf(variant);
  const noted=Object.entries(notes);

  const stepRef=useRef(null);
  useEffect(()=>{
    const onKey=e=>{
      if(section!=='enemy')return;
      const typing=['TEXTAREA','INPUT','SELECT'].includes(e.target.tagName);
      const metaStep=e.metaKey&&['ArrowLeft','ArrowUp','ArrowRight','ArrowDown'].includes(e.key);
      if(typing&&!metaStep)return;
      if(e.key==='Escape')setSelected(null);
      else if(selected&&(filter==='variant'||shown.length>1)){
        const prev=(e.metaKey&&(e.key==='ArrowLeft'||e.key==='ArrowUp'))||(!effectivePlayable&&!e.metaKey&&e.key==='ArrowLeft');
        const next=(e.metaKey&&(e.key==='ArrowRight'||e.key==='ArrowDown'))||(!effectivePlayable&&!e.metaKey&&e.key==='ArrowRight');
        if(prev||next){
          if(!isComposingKey(e))e.preventDefault();
          if(filter==='variant')commitThen(e.target,()=>stepRef.current(next?1:-1),e);
          else{
          const idx=shown.findIndex(t=>t.type===selected);
          if(idx>=0){const to=shown[(idx+(next?1:-1)+shown.length)%shown.length].type;commitThen(e.target,()=>setSelected(to),e);}
          }
        }
      }
    };
    window.addEventListener('keydown',onKey);return ()=>window.removeEventListener('keydown',onKey);
  },[selected,shown,effectivePlayable,section,filter,variant]);

  const saveNote=useCallback(async(type,note)=>{
    const res=await fetch(`${API}/notes/${encodeURIComponent(type)}`,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(note)});
    if(!res.ok)throw new Error('save failed');
    const saved=await res.json();
    setNotes(n=>{const next={...n};if(saved)next[type]=saved;else delete next[type];return next;});
  },[]);
  const saveName=useCallback(async(section,id,name)=>{
    const res=await fetch(`${API}/name/${section}/${id}`,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({name})});
    if(!res.ok)throw new Error('save failed');
    const saved=await res.json();
    setNames(items=>({...items,[`${saved.section}:${saved.id}`]:saved.name}));
  },[]);
  const saveSummary=useCallback(async(type,text)=>{
    const res=await fetch(`${API}/description/${type}`,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({text,section:'enemy'})});
    if(!res.ok)throw new Error('save failed');
    const saved=await res.json();
    setSummaries(items=>({...items,[saved.id]:saved.description}));
  },[]);
  const savePattern=useCallback(async(type,index,text)=>{
    const res=await fetch(`${API}/boss-pattern/${type}/${index}`,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({text})});
    if(!res.ok)throw new Error('save failed');
    const saved=await res.json();
    setPatternDescs(items=>({...items,[`${saved.type}:${saved.index}`]:saved.desc}));
  },[]);
  const saveEnemyStat=useCallback(async(type,key,value)=>{
    const res=await fetch(`${API}/types/${type}`,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({key,value})});
    if(!res.ok)throw new Error('save failed');
    const updated=await res.json();
    setTypes(items=>items.map(item=>item.type===type?{...item,[key]:updated[key]}:item));
  },[]);
  const saveEnemyTune=useCallback(async(type,key,value)=>{
    const res=await fetch(`${API}/types/${type}`,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({key,value,tune:true})});
    if(!res.ok)throw new Error('save failed');
    const updated=await res.json();
    setTypes(items=>items.map(item=>item.type===type?{...item,tune:updated.tune}:item));
  },[]);
  const saveVariantStat=useCallback(async(id,key,value)=>{
    const res=await fetch(`${API}/variants/${id}`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({key,value})});
    if(!res.ok)throw new Error('save failed');
    const updated=await res.json();
    setVariantStats(items=>({...items,[id]:updated}));
  },[]);
  const reset=type=>{
    const entry=scenes.current[type];
    if(entry){entry.enemyMotion.clear();entry.dummyMotion.clear();entry.projectiles={list:[],at:0};entry.seenBlasts?.clear();entry.resetCamera=true;}
    if(effectivePlayable){meRef.current=makeLabPlayer();resetEffects();}
    return fetch(`${API}/reset/${type}`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({session:LAB_SESSION,variant})});
  };

  const stepSelected=stepRef.current=delta=>{
    if(filter==='variant'){
      const i=Math.max(0,VARIANTS.findIndex(v=>v.id===variant));
      openVariant(VARIANTS[(i+delta+VARIANTS.length)%VARIANTS.length]);
      return;
    }
    if(currentIdx<0||shown.length<2)return;
    setSelected(shown[(currentIdx+delta+shown.length)%shown.length].type);
  };

  const exitToSearch=useCallback(()=>{focusSearchRef.current=true;setSelected(null);},[]);
  useEffect(()=>{
    if(!current&&focusSearchRef.current){
      focusSearchRef.current=false;
      searchRef.current?.focus();
    }
  },[current]);
  const showGroupNav=byTheme&&!current&&filter!=='variant'&&groups.length>1;
  return <div className="lab">
    <header className="lab-header">
      <h1>도감</h1>
      <nav className="lab-sections" role="tablist" aria-label="도감 종류">
        {sections.map(([k,l])=><button key={k} role="tab" aria-selected={section===k} className={section===k?'on':''}
          onClick={()=>openSection(k)}>{l}</button>)}
      </nav>
      <div className="lab-header-links">
        <a className="lab-back" href="?lab&tab=effects">이펙트 비교</a>
        <a className="lab-back" href={window.location.pathname}>게임으로</a>
      </div>
    </header>
    {devTools&&section!=='icon'&&<IdeaMemo tab={section==='augmentIdea'?'augment':section}/>}
    <div className="lab-main">
    {devTools&&section==='augmentIdea'?<AugmentIdeas/>:devTools&&section==='icon'?<IconLab/>:section==='player'?<PlayerLab devTools={devTools}/>:section==='synergy'?<SynergyLab devTools={devTools}/>:section!=='enemy'?<CodexLab key={section} section={section} devTools={devTools} names={names} onSaveName={saveName}/>:<>
    <div className={`codex-layout${showGroupNav?' has-group-nav':''}`}>
    {showGroupNav&&<nav className="lab-tabs codex-jump" aria-label="컨셉 바로가기">
      {groups.map(g=><button key={g.key} type="button" onClick={()=>groupRefs.current[g.key]?.scrollIntoView({block:'center'})}><span>{g.title}</span><em>{g.items.length}</em></button>)}
    </nav>}
    <div className="codex-content">
    <div className="lab-toolbar">
      <LabSearch inputRef={searchRef} label="적 검색" placeholder={devTools?'이름·설명·메모 검색':'이름·설명 검색'} value={query} onChange={e=>setQuery(e.target.value)}/>
      <div className="lab-tabs" role="tablist" aria-label="몬스터 등급">
        {tiers.map(([k,l])=><button key={k} role="tab" aria-selected={filter===k} className={filter===k?'on':''} onClick={()=>setFilter(k)}>{l}<em>{counts[k]||0}</em></button>)}
      </div>
      <div className="lab-tool-group" role="group" aria-label="몬스터 정렬">
        <LabIconButton icon="grid" label="보스 컨셉" aria-pressed={byTheme} onClick={()=>changeSort(true)}/>
        <LabIconButton icon="list" label="목록" aria-pressed={!byTheme} onClick={()=>changeSort(false)}/>
      </div>
      {devTools&&<LabIconButton icon="notes" label="메모 전체" aria-expanded={showAll} onClick={()=>setShowAll(v=>!v)}>
        <span className="lab-tool-count" aria-hidden="true">{noted.length}</span>
      </LabIconButton>}
    </div>
    {error&&<p className="lab-error" role="alert">{error}</p>}
    {filter==='variant'&&!current&&<VariantEffects types={types} reduced={effectiveReduced}/>}
    {devTools&&showAll&&<section className="lab-allnotes" aria-label="모든 메모">
      {noted.length?noted.map(([t,n])=>{
        const v=t.startsWith(VARIANT_NOTE)?variantOf(t.slice(VARIANT_NOTE.length)):null;
        return <button key={t} onClick={()=>{if(v)openVariant(v);else{setVariant('');setSelected(t);}setShowAll(false);}}>
          <b>{v?v.name:nameOf(t)}</b><p>{n.text}</p></button>;})
        :<p className="lab-hint">아직 메모가 없습니다.</p>}
    </section>}
    <ul className={`lab-grid${current?' hidden':''}`}>
      {filter==='variant'?variantCards.map(v=><li key={v.id}>
        <button className={`lab-card enemy-card ${selected&&variant===v.id?'on':''}`} onClick={()=>openVariant(v)}>
          <LabPortrait info={v.info} name={v.name} width={232} height={150}/>
          <span className="lab-card-title"><b>{v.name}</b><span className="lab-tier variant">변칙</span>
            <img className="lab-variant-icon" src={variantIconUrls[v.id]} alt="" aria-hidden="true"/>
          </span>
          <span className="lab-card-sub">{v.summary}</span>
        </button>
      </li>):groups.map(g=><React.Fragment key={g.key}>
      {g.title&&<li className="codex-group" ref={el=>{groupRefs.current[g.key]=el;}}><h2>{g.title}<em>{g.items.length}</em>{g.concept&&<small>{g.concept}</small>}</h2></li>}
      {g.items.map(t=>{
        const note=devTools?notes[t.type]:null;
        return <li key={t.type}>
          <button className={`lab-card enemy-card ${selected===t.type?'on':''}`} onClick={()=>{setVariant('');setSelected(t.type);}} aria-pressed={selected===t.type}>
            <LabPortrait info={t} name={nameOf(t.type)} width={232} height={150}/>
            <span className="lab-card-title">
              <b>{nameOf(t.type)}</b>
              {note&&<i className="lab-dot" title="메모 있음"/>}
              <span className={`lab-tier ${labGroup(t)}`}>{TIERS.find(x=>x[0]===labGroup(t))?.[1]}</span>
            </span>
            <span className="lab-card-sub">{summaryOf(t.type)}</span>
          </button>
        </li>;
      })}
      </React.Fragment>)}
      {(filter==='variant'?!variantCards.length:!shown.length)&&!error&&<li className="lab-hint">조건에 맞는 적이 없습니다.</li>}
    </ul>
    </div>
    </div>
    {current&&<div className="lab-modal" role="dialog" aria-modal="true" aria-label={`${nameOf(current.type)} 실시간 전투`}>
      <header className="lab-modal-bar">
        <div className="lab-modal-title">
          {/* A 변칙 개체 is shown under its own name; the base enemy only supplies the body. */}
          {currentVariant?<>
            <h2>{currentVariant.name}</h2>
            {devTools&&<code>{currentVariant.id}</code>}
            <span className="lab-tier variant">변칙</span>
            <img className="lab-variant-icon detail" src={variantIconUrls[currentVariant.id]} alt="" aria-hidden="true"/>
          </>:<>
            {devTools?<LabNameEditor key={current.type} name={nameOf(current.type)} onSave={name=>saveName('enemy',current.type,name)}/>:<h2>{nameOf(current.type)}</h2>}
            {devTools&&<code>{current.type}</code>}
            <span className={`lab-tier ${labGroup(current)}`}>{TIERS.find(x=>x[0]===labGroup(current))?.[1]}</span>
            {currentTheme&&<span className="lab-hint">{themeTitle(currentTheme,nameOf)}</span>}
          </>}
        </div>
        <div className="lab-modal-controls">
          <LabSearch label="적 검색" placeholder={devTools?'이름·설명·메모 검색':'이름·설명 검색'}
            value={query} readOnly onClick={exitToSearch} onFocus={exitToSearch}/>
          {devTools&&<>
            <LabToggle icon="controller" label="직접 조작" checked={playable} onChange={e=>setPlayable(e.target.checked)}/>
            <label><input type="checkbox" checked={showBladeHitboxes} onChange={e=>setShowBladeHitboxes(e.target.checked)}/> 칼 판정</label>
            <select value={cameraMode} aria-label="카메라 모드" onChange={e=>setCameraMode(e.target.value)}>
              {CAMERA_MODES.map(([v,l])=><option key={v} value={v}>{l}</option>)}
            </select>
            {!playable&&<>
              <LabToggle icon="sword" label="더미가 공격" checked={attack} onChange={e=>setAttack(e.target.checked)}/>
              <LabToggle icon="pause" label="더미 정지" checked={still} onChange={e=>setStill(e.target.checked)}/>
            </>}
          </>}
          <select value={floorPreview} aria-label="바닥 발판" onChange={e=>setFloorPreview(e.target.value)}>
            <option value="auto">바닥: 기본</option>
            {['swordsaint','forge','rootcrown','gatekeeper','maestro','stormray','crab','centipede'].map(b=>(
              <optgroup key={b} label={nameOf(b)}>
                <option value={`field:${b}`}>필드 · {nameOf(b)}</option>
                <option value={`arena:${b}`}>보스방 · {nameOf(b)}</option>
              </optgroup>
            ))}
          </select>
          <select value={variant} aria-label="변칙 개체" onChange={e=>setVariant(e.target.value)}>
            {LAB_VARIANTS.map(([v,l])=><option key={v} value={v}>{l}</option>)}
          </select>
          <LabIconButton icon="reset" label="처음부터" onClick={()=>reset(current.type)}/>
          <LabIconButton icon="close" label="목록으로" onClick={()=>setSelected(null)}/>
        </div>
      </header>
      <div className="lab-modal-body">
        {(filter==='variant'||shown.length>1)&&<LabNavigation onStep={stepSelected} previous={filter==='variant'?'이전 변칙':'이전 적'} next={filter==='variant'?'다음 변칙':'다음 적'}/>}
        <LabStage type={current.type} tier={current.tier} scenes={scenes} reduced={effectiveReduced} cameraMode={effectiveCamera}
          showBladeHitboxes={devTools&&showBladeHitboxes} floorPreview={floorPreview}
          playable={effectivePlayable} meRef={meRef} keysRef={keysRef} label={`${nameOf(current.type)} 실시간 전투`} hint={devTools?null:undefined}>
          {devTools&&<div className="codex-stage-panels">
            <LabFold id="enemy-stats" title="능력치 · 피격 통계">
              <div className="codex-coeffs">
                {ENEMY_STAT_FIELDS.map(([key,label])=><EnemyStatEditor key={`${current.type}-${key}`} type={current.type} field={key} label={label} value={current[key]} onSave={saveEnemyStat}/>)}
              </div>
              {current.tune?.length>0&&<>
                <h4 className="lab-tune-title">세부 수치</h4>
                <div className="codex-coeffs">
                  {current.tune.map(({key,value})=><EnemyStatEditor key={`${current.type}-tune-${key}`} type={current.type} field={key} label={tuneLabel(key)} value={value} onSave={saveEnemyTune} isValid={Number.isFinite}/>)}
                </div>
              </>}
              {devTools&&variantStats[variant]?.length>0&&<>
                <h4 className="lab-tune-title">변칙 수치 · {currentVariant?.name||variant}</h4>
                <div className="codex-coeffs">
                  {variantStats[variant].map(({key,value})=><EnemyStatEditor key={`variant-${variant}-${key}`} type={variant} field={key} label={VARIANT_LABELS[key]||key} value={value} onSave={saveVariantStat} isValid={n=>Number.isFinite(n)&&n>=0&&(key!=='chance'||n<=1)}/>)}
                </div>
              </>}
              <dl className="lab-stats">
                <div><dt>등장</dt><dd>{current.tier==='boss'?'위협 5배수':current.tier==='elite'?'위협 3·8·13… (2~3마리 무리)':current.unlock?`PvE 테마 구간 · PvP 위협 ${current.unlock}+`:'소환'}</dd></div>
                <div><dt>피격</dt><dd>{stats[current.type]?.hits??0}회 / {stats[current.type]?.damage??0}</dd></div>
              </dl>
            </LabFold>
            <label><input type="checkbox" checked={reduced} onChange={e=>setReduced(e.target.checked)}/> 모션 감소</label>
          </div>}
        </LabStage>
        <aside className="lab-sidebar">
          {currentVariant?<p className="lab-summary">{currentVariant.summary}</p>
          :devTools?<DescriptionEditor key={`summary-${current.type}`} item={{description:summaryOf(current.type)||''}} onSave={(_,text)=>saveSummary(current.type,text)}/>:<p className="lab-summary">{summaryOf(current.type)}</p>}
          {!currentVariant&&BOSS_PATTERNS[current.type]&&<LabFold id="enemy-patterns" title={`보스 패턴 ${BOSS_PATTERNS[current.type].length}개`} defaultOpen={!devTools}><section className="lab-patterns" aria-label="보스 패턴 목록">
            <ul>
              {BOSS_PATTERNS[current.type].map((p,i)=>{
                const desc=patternDescs[`${current.type}:${i}`]??p.desc;
                return <li key={p.name}><b>{p.name}</b>{devTools?<DescriptionEditor key={`${current.type}-${i}`} item={{description:desc}} onSave={(_,text)=>savePattern(current.type,i,text)}/>:<p>{desc}</p>}</li>;
              })}
            </ul>
          </section></LabFold>}
          {devTools&&<NoteEditor key={`note-${noteKeyOf(current.type,variant)}`} type={noteKeyOf(current.type,variant)} note={notes[noteKeyOf(current.type,variant)]} onSave={saveNote}/>}
        </aside>
      </div>
    </div>}
    </>}
    </div>
  </div>;
}
