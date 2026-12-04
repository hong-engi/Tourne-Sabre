import React, {useEffect, useMemo, useRef, useState} from 'react';
import {addEffect, resetEffects} from './mapdraw';
import {MotionBuffer} from './motion';
import {mergeShots} from './map';
import {setWorld} from './skillCasts';
import {bindGameInput, LAB_CODES} from './input';
import {LabFold, LabStage, makeLabPlayer, showLabHit, POLL_MS, INTERP_DELAY, LAB_SESSION} from './LabStage';
import {LabIconButton, LabToggle} from './LabControls';
import {API_ORIGIN} from './apiConfig';
import {FEEDBACK_ENABLED} from './buildFlags';

const rules=require('./gameRules');
const API=`${API_ORIGIN}/lab`;
const KEY='codex:__player__';

const PLAYER_STAT_FIELDS=[
  ['hp','기본 체력',v=>v>=1,1],
  ['hpPerLevel','레벨당 체력',v=>v>=0,0],
  ['damage','기본 공격력',v=>v>=0,0],
  ['damagePerLevel','레벨당 공격력',v=>v>=0,0],
  ['moveAccel','이동 가속도',v=>v>0,0.1],
  ['swSpeedDeg','검 회전 속도 (°/s)',v=>v>0,1],
  ['swLength','검 길이',v=>v>0,1],
  ['swWidth','검 두께',v=>v>0,1],
  ['bladeGap','몸체-검 간격',v=>v>=0,0],
  ['r','몸체 반경',v=>v>0,1],
  ['knockback','검 넉백',v=>v>=0,0],
];

function PlayerStatEditor({field,label,value,min,isValid,onSave}){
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
    try{await onSave(field,number);setStatus('saved');}
    catch(err){setStatus('error');}
    finally{saving.current=false;}
  };
  return <label>
    <span>{label}</span>
    <input type="number" step="any" min={min} value={draft} readOnly={status==='saving'} aria-label={label}
      onChange={e=>{setDraft(e.target.value);setStatus('');}}
      onBlur={save}
      onKeyDown={e=>{
        if(e.key==='Enter'){e.preventDefault();save();e.currentTarget.blur();}
        else if(e.key==='Escape'&&!e.isComposing){e.preventDefault();e.stopPropagation();setDraft(String(value));setStatus('');}
      }}/>
    {status==='error'&&<span className="lab-saved error" role="alert">저장 실패</span>}
    {status==='invalid'&&<span className="lab-saved error" role="alert">잘못된 값</span>}
  </label>;
}

export default function PlayerLab({devTools=FEEDBACK_ENABLED}){
  const [stats,setStats]=useState(()=>({...rules.PLAYER_BASE}));
  const [level,setLevel]=useState(1);
  const [reduced,setReduced]=useState(()=>window.matchMedia?.('(prefers-reduced-motion: reduce)').matches||false);
  const [showBladeHitboxes,setShowBladeHitboxes]=useState(()=>new URLSearchParams(window.location.search).get('hitboxes')==='1');
  const [run,setRun]=useState(0);
  const [error,setError]=useState(null);
  const [hud,setHud]=useState({hp:stats.hp,hpmax:stats.hp});
  const effectiveReduced=devTools?reduced:(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches||false);

  const scenes=useRef({});
  const meRef=useRef(null);
  const keysRef=useRef({});

  useEffect(()=>{
    let live=true;
    fetch(`${API}/player`).then(r=>r.ok?r.json():null).then(data=>{
      if(!live||!data)return;
      Object.assign(rules.PLAYER_BASE,data);
      setStats({...rules.PLAYER_BASE});
    }).catch(()=>{});
    return ()=>{live=false;};
  },[]);

  const computed=useMemo(()=>({
    hpmax:Math.round(stats.hp+stats.hpPerLevel*Math.max(0,level-1)),
    damage:stats.damage+stats.damagePerLevel*Math.max(0,level-1),
  }),[level,stats]);
  const reach=Math.round(stats.r+stats.bladeGap+stats.swLength);
  const setup=useMemo(()=>({lv:level,hpmax:computed.hpmax,pack:4}),[level,computed.hpmax]);

  useEffect(()=>{
    const me=makeLabPlayer(setup);
    me.lv=level;me.hpmax=computed.hpmax;me.hp=computed.hpmax;
    meRef.current=me;
    resetEffects();
    delete scenes.current[KEY];
    const input=bindGameInput(window,()=>true,code=>meRef.current?.cast(code),LAB_CODES);
    keysRef.current=input.keys;
    return ()=>{input.dispose();keysRef.current={};};
  },[level,run]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(()=>{
    const me=meRef.current;
    if(!me)return;
    const prevMax=me.hpmax||computed.hpmax;
    me.hpmax=computed.hpmax;
    me.hp=Math.max(1,Math.min(computed.hpmax,Math.round(me.hp*(computed.hpmax/prevMax))));
  },[computed.hpmax]);

  useEffect(()=>{
    let stop=false,timer,failSince=0;
    const poll=async()=>{
      const started=performance.now(),me=meRef.current;
      if(!document.hidden&&me){
        try{
          const body={x:me.pos.x,y:me.pos.y,vx:me.speed.x*30,vy:me.speed.y*30,
            sw_angle:me.sw_angle,sw_r:me.sw_r,sw_w:me.sw_w,sw_h:me.sw_h,
            poses:me.swordPoses.splice(0),bursts:me.skills.bursts.splice(0),skillState:me.combatState,
            hp:me.hp,lv:me.lv,shield:0,setup,spellCasts:[],session:LAB_SESSION};
          const res=await fetch(`${API}/codex/__player__/step`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
          if(!res.ok)throw new Error('step failed');
          const scene=await res.json(),at=performance.now();
          if(stop)return;
          setWorld(scene.enemies||[],scene.walls||[]);
          (scene.attackHits||[]).forEach(showLabHit);
          if(scene.damageTaken>0)me.hp=Math.max(1,me.hp-scene.damageTaken);
          let entry=scenes.current[KEY];
          if(!entry){entry={enemyMotion:new MotionBuffer(INTERP_DELAY),dummyMotion:new MotionBuffer(INTERP_DELAY),projectiles:{list:[],at:0},seenBlasts:new Set()};scenes.current[KEY]=entry;}
          entry.scene=scene;entry.at=at;
          entry.enemyMotion.push(scene.enemies||[],at);
          entry.projectiles=mergeShots(entry.projectiles,scene.projectiles||[],at,INTERP_DELAY);
          for(const blast of scene.blasts||[]){if(entry.seenBlasts.has(blast.id))continue;entry.seenBlasts.add(blast.id);addEffect(blast.kind==='pop'?'balloonPop':'bomb',blast,'');}
          if(entry.seenBlasts.size>200)entry.seenBlasts=new Set([...entry.seenBlasts].slice(-50));
          setHud({hp:me.hp,hpmax:me.hpmax});
          setError(null);failSince=0;
        }catch(err){
          if(!stop){failSince=failSince||Date.now();if(Date.now()-failSince>2500)setError('백엔드(:8080)에 연결할 수 없습니다.');}
        }
      }
      if(!stop)timer=setTimeout(poll,Math.max(0,POLL_MS-(performance.now()-started)));
    };
    poll();
    return ()=>{stop=true;clearTimeout(timer);};
  },[setup,run]);

  const saveStat=async(key,value)=>{
    const res=await fetch(`${API}/player`,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({key,value})});
    const data=await res.json();
    if(!res.ok)throw new Error(data.error||'save failed');
    Object.assign(rules.PLAYER_BASE,data);
    setStats({...rules.PLAYER_BASE});
  };

  const reset=()=>{
    setRun(r=>r+1);
    fetch(`${API}/codex/__player__/reset`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({setup,session:LAB_SESSION})}).catch(()=>{});
  };

  return <div className="lab-player-wrap">
    <header className="lab-modal-bar">
      <div className="lab-modal-title">
        <h2>플레이어</h2>
        <span className="lab-hint">Lv.{level} · HP {hud.hp}/{hud.hpmax}</span>
      </div>
      <div className="lab-modal-controls">
        <label>레벨
          <select value={level} aria-label="플레이어 레벨" onChange={e=>setLevel(Number(e.target.value))}>
            {Array.from({length:12},(_,i)=>i+1).map(lv=><option key={lv} value={lv}>Lv.{lv}</option>)}
          </select>
        </label>
        {devTools&&<LabToggle icon="motion" label="모션 감소" checked={reduced} onChange={e=>setReduced(e.target.checked)}/>}
        {devTools&&<label><input type="checkbox" checked={showBladeHitboxes} onChange={e=>setShowBladeHitboxes(e.target.checked)}/> 칼 판정</label>}
        <LabIconButton icon="reset" label="처음부터" onClick={reset}/>
      </div>
    </header>
    {error&&<p className="lab-error" role="alert">{error}</p>}
    <div className="lab-modal-body">
      <LabStage type={KEY} tier="normal" scenes={scenes} reduced={effectiveReduced} cameraMode="player" showBladeHitboxes={devTools&&showBladeHitboxes} playable meRef={meRef} keysRef={keysRef} hint={devTools?null:undefined}/>
      <aside className="lab-sidebar">
        <p className="lab-summary">플레이어 기본 능력치와 검 규격입니다. {devTools?'수치를 바꾸면 훈련장에 즉시 반영되고 gameRules.js에 저장됩니다.':'레벨에 따른 기본 체력과 공격력 변화를 확인할 수 있습니다.'}</p>
        <dl className="lab-stats">
          <div><dt>Lv.{level} 최대 체력</dt><dd>{computed.hpmax}</dd></div>
          <div><dt>Lv.{level} 공격력</dt><dd>{Number(computed.damage.toFixed(2))}</dd></div>
          <div><dt>검 최대 사거리</dt><dd>{reach}</dd></div>
          <div><dt>초당 회전</dt><dd>{(stats.swSpeedDeg/360).toFixed(2)}회</dd></div>
        </dl>
        <LabFold id="player-stats" title="기본 능력치" defaultOpen>
          {devTools?<div className="codex-coeffs">
            {PLAYER_STAT_FIELDS.map(([key,label,isValid,min])=>
              <PlayerStatEditor key={key} field={key} label={label} value={stats[key]} min={min} isValid={isValid} onSave={saveStat}/>
            )}
          </div>:<dl className="lab-stats">
            {PLAYER_STAT_FIELDS.map(([key,label])=>
              <div key={key}><dt>{label}</dt><dd>{stats[key]}</dd></div>
            )}
          </dl>}
        </LabFold>
      </aside>
    </div>
  </div>;
}
