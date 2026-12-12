// Live Lab arena shared by the enemy and codex (skill/spell/augment) tabs:
// the knight is driven locally with the real skill code while the private
// server simulation (backend/src/game/lab.js) owns enemies and damage.
import React, {useCallback, useEffect, useRef, useState} from 'react';
import {addEffect, drawLabPortrait, drawLabScene} from './mapdraw';
import {Player} from './object';
import {activate, createSkills, skillSnapshot, updateWeapon} from './skills';
import TouchControls, {loadTouchMoveMode, useDetectedTouch} from './TouchControls';
import {ENEMY_NAMES} from './enemyNames';
import {holdInBossRing} from './frameUpdater';
const {predictPlayer}=require('./bodyPhysics');
const {hazardForces}=require('./hazardGeometry');
const {modifiers,SPELLS}=require('./gameRules');
const {stageArena}=require('./arenaGeometry');

export const POLL_MS=33;
export const INTERP_DELAY=90;
export const LAB_SESSION=`lab-${Date.now().toString(36)}-${Math.random().toString(36).slice(2,8)}`;
const DEFAULT_HINT='방향키 이동 · Q 역회전 · W 가속 · E 찌르기 · R 거대화 · D/F 주문 · ⌘+방향키 적 전환';

export function makeLabPlayer(kit={}){
  const me=new Player('나',0,0);
  me.id='lab-dummy';
  if(kit.loadout)me.loadout=[...kit.loadout];
  if(kit.spells)me.spells=[...kit.spells];
  me.augments=[...(kit.augments||[])];
  me.lv=5;me.hp=150;me.hpmax=150;
  me.noCooldown=true;
  me.skills=createSkills();
  me.cast=code=>activate(me,code,performance.now());
  me.swordPoses=[];
  me.blades=[];
  return me;
}

// Same hit feedback as the game (frameUpdater's hitEffect).
export function showLabHit(hit){
  if(hit.burst)return addEffect(hit.burst,hit,'');
  if(hit.blocked)return addEffect('shield',hit);
  if(hit.smite)addEffect('smite',hit,'');
  if(hit.burn)return addEffect(hit.killed?'kill':'burn',hit,hit.killed?'':`${hit.damage}`);
  if(hit.deflect&&!hit.damage)return addEffect('deflect',hit,'');
  if(hit.lightning)addEffect('lightning',{...hit,fromX:hit.fromX,fromY:hit.fromY},'');
  if(hit.shard)addEffect('shard',{...hit,fromX:hit.fromX,fromY:hit.fromY},'');
  if(hit.shockwave)return addEffect('shockwave',hit,'');
  if(hit.bleed)addEffect('bleed',hit,'');
  else if(hit.crit)addEffect('critical',hit,'');
  if(hit.killed)return addEffect('kill',hit);
  if(hit.damage>0)addEffect('impact',hit,`${hit.damage}`);
}

// Static still portrait for the grid (drawn once; zero polling or rAF overhead).
export const LabPortrait=React.memo(function LabPortrait({info,name,width,height}){
  const ref=useRef(null);
  useEffect(()=>{
    const canvas=ref.current;if(!canvas)return;
    const dpr=Math.min(window.devicePixelRatio||1,2);
    canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);
    const ctx=canvas.getContext('2d',{alpha:false});
    let alive=true;
    const paint=()=>{
      if(!alive)return;
      ctx.setTransform(dpr,0,0,dpr,0,0);
      drawLabPortrait(ctx,info,{width,height},paint);
    };
    paint();
    return ()=>{alive=false;};
  },[info,width,height]);
  return <canvas ref={ref} style={{width,height}} className="lab-canvas" aria-label={`${name||ENEMY_NAMES[info.type]||info.type} 모습`}/>;
});

const EFFECT_PREVIEW_SIZE={width:440,height:216};

export function LabEffectPreview({info,name,reduced,playing,replay}){
  const ref=useRef(null);
  const elapsed=useRef(0);
  useEffect(()=>{elapsed.current=0;},[replay]);
  useEffect(()=>{
    const canvas=ref.current;
    if(!canvas)return;
    const ctx=canvas.getContext('2d',{alpha:false});
    if(!ctx)return;
    const dpr=Math.min(window.devicePixelRatio||1,2);
    const {width,height}=EFFECT_PREVIEW_SIZE;
    canvas.width=Math.round(width*dpr);
    canvas.height=Math.round(height*dpr);
    const player=info.type==='player'?makeLabPlayer():null;
    if(player){player.id='lab-burn-preview';player.combatState={mainHidden:true};}
    let frame,previous,alive=true;
    const paint=onReady=>{
      ctx.setTransform(dpr,0,0,dpr,0,0);
      drawLabPortrait(ctx,info,EFFECT_PREVIEW_SIZE,onReady,{time:elapsed.current,reduced,player});
    };
    const repaint=()=>{if(alive)paint();};
    const tick=now=>{
      if(previous!==undefined)elapsed.current+=Math.min(now-previous,100);
      previous=now;
      paint();
      frame=requestAnimationFrame(tick);
    };
    paint(repaint);
    if(playing&&!reduced)frame=requestAnimationFrame(tick);
    return ()=>{alive=false;if(frame!==undefined)cancelAnimationFrame(frame);};
  },[info,reduced,playing,replay]);
  return <canvas ref={ref} className="lab-effect-canvas" role="img" aria-label={`${name} 미리보기`}/>;
}

function LabTouchControls({meRef,onMove}){
  const [skills,setSkills]=useState([]);
  const [moveMode]=useState(loadTouchMoveMode);
  useEffect(()=>{
    const refresh=()=>{
      const me=meRef.current;
      if(me&&!document.hidden){
        const slots=skillSnapshot(me,performance.now());
        setSkills([...new Map(slots.map(slot=>[slot.code,slot])).values()]);
      }
    };
    refresh();
    const timer=setInterval(refresh,100);
    return ()=>clearInterval(timer);
  },[meRef]);
  return <TouchControls skills={skills} moveMode={moveMode} onMove={onMove} onActivate={code=>meRef.current?.cast(code)} manualSkills/>;
}

// Fullscreen live arena canvas for the single selected enemy at 60fps.
export const LabStage=React.memo(function LabStage({type,tier,scenes,reduced,cameraMode,showBladeHitboxes,playable,meRef,keysRef,label,hint=DEFAULT_HINT,touchOptions,floorPreview='auto',swordSkin,children}){
  const wrapRef=useRef(null);
  const canvasRef=useRef(null);
  const touchMove=useRef({x:0,y:0});
  const onMove=useCallback((x,y)=>{touchMove.current={x,y};},[]);
  const touchPlayable=useDetectedTouch()&&playable;
  useEffect(()=>{
    const wrap=wrapRef.current,canvas=canvasRef.current;
    if(!wrap||!canvas)return;
    const ctx=canvas.getContext('2d',{alpha:false});
    let width=640,height=420,dpr=Math.min(window.devicePixelRatio||1,2);
    const resize=()=>{
      const rect=wrap.getBoundingClientRect();
      width=Math.floor(rect.width)||240;
      height=Math.floor(rect.height)||220;
      dpr=Math.min(window.devicePixelRatio||1,2);
      canvas.width=Math.round(width*dpr);
      canvas.height=Math.round(height*dpr);
    };
    resize();
    let ro;
    if(typeof ResizeObserver!=='undefined'){ro=new ResizeObserver(resize);ro.observe(wrap);}
    else window.addEventListener('resize',resize);
    const zoom=tier==='boss'?.78:1;
    const camera={x:0,y:0,ready:false};
    let frame=0,lastTime;
    const loop=time=>{
      frame=requestAnimationFrame(loop);
      if(document.hidden){lastTime=undefined;return;}
      const dt=lastTime===undefined?1/60:Math.min(.06,Math.max(0,(time-lastTime)/1000));
      lastTime=time;
      const entry=scenes.current[type];
      if(entry?.resetCamera){camera.ready=false;entry.resetCamera=false;}
      ctx.setTransform(dpr,0,0,dpr,0,0);
      if(entry&&entry.scene){
        const enemies=entry.enemyMotion.sample(time);
        if(playable&&meRef.current){
          const me=meRef.current,keys=keysRef.current||{};
          const elapsed=Math.max(0,time-(entry.at||time));
          const ghost=time<(me.skills.spellUntil.ghost||0)||!!me.combatState?.ghost;
          const mod=modifiers(me.augments);
          const forces=ghost?{slow:1,px:0,py:0}:hazardForces((entry.scene.hazards||[]).map(h=>({...h,armIn:h.armIn-elapsed,left:h.left-elapsed})),me.pos.x,me.pos.y,me.r);
          if(me.cleansing){forces.slow=1;forces.px=0;forces.py=0;}
          me.hazardSlow=forces.slow;
          let dx=Number(!!keys.ArrowRight)-Number(!!keys.ArrowLeft);
          let dy=Number(!!keys.ArrowDown)-Number(!!keys.ArrowUp);
          if(!dx&&!dy)({x:dx,y:dy}=touchMove.current);
          const len=Math.hypot(dx,dy);
          if(len){
            dx/=len;dy/=len;
            const move=Math.min(1,len)*mod.movement*(me.skills.pursuitUntil>time?2:1)*(time<(me.skills.spellUntil.ghost||0)?SPELLS.find(s=>s.id==='ghost').movement:1)*forces.slow*(me.skillSpeed??1);
            me.addSpeed(dx*dt*30*3.6*move,dy*dt*30*3.6*move);
            me.skills.facing={x:dx,y:dy};
          }
          const previousPosition={x:me.pos.x,y:me.pos.y};
          const preparing=time<(me.skills.until.iaido||0);
          if(preparing){me.speed.x=0;me.speed.y=0;}
          else me.move(dt);
          if(!preparing&&(forces.px||forces.py))me.pos.move(forces.px*dt,forces.py*dt);
          const walls=entry.scene.bossRing||stageArena(entry.scene.stageTheme);
          holdInBossRing(me,walls,previousPosition);
          me.impactIntent={x:me.speed.x*30,y:me.speed.y*30};
          if(!ghost)predictPlayer(me,enemies,previousPosition);
          updateWeapon(me,time,dt,Number.isFinite(entry.scene.t)?entry.scene.t+elapsed:Date.now(),{list:entry.scene.skillZones,at:entry.at});
          holdInBossRing(me,walls);
          for(const ev of me.skills.events.splice(0))addEffect(ev.type,ev,'');
          me.swordPoses=me.swordPoses||[];
          for(const b of me.blades||[])if(!b.visualOnly)me.swordPoses.push(b);
          if(me.swordPoses.length>400)me.swordPoses.splice(0,me.swordPoses.length-400);
          drawLabScene(ctx,entry.scene,{width,height},time,{
            at:entry.at,zoom,reduced,enemies,player:me,projectiles:entry.projectiles,camera,cameraMode,dt,delay:INTERP_DELAY,showBladeHitboxes,floorPreview,swordSkin,
          });
        }else{
          const dummy=entry.dummyMotion.sample(time)[0]||entry.scene.dummy;
          drawLabScene(ctx,entry.scene,{width,height},time,{
            at:entry.at,zoom,reduced,enemies,dummy,projectiles:entry.projectiles,camera,cameraMode,dt,delay:INTERP_DELAY,showBladeHitboxes,floorPreview,
          });
        }
      }else{
        drawLabScene(ctx,null,{width,height},time,{zoom,reduced});
      }
    };
    frame=requestAnimationFrame(loop);
    return ()=>{
      cancelAnimationFrame(frame);
      if(ro)ro.disconnect();else window.removeEventListener('resize',resize);
    };
  },[type,tier,scenes,reduced,cameraMode,showBladeHitboxes,playable,meRef,keysRef,floorPreview,swordSkin]);
  return <div className={`lab-stage${touchPlayable?' lab-stage-touch':''}`} ref={wrapRef}>
    <canvas ref={canvasRef} className="lab-stage-canvas" aria-label={label||`${ENEMY_NAMES[type]||type} 실시간 전투`}/>
    {touchPlayable?<LabTouchControls key={type} meRef={meRef} onMove={onMove}/>:playable&&hint&&<div className="lab-controls-hint">{hint}</div>}
    {touchPlayable&&touchOptions&&<div className="codex-stage-panels">{touchOptions}</div>}
    {children}
  </div>;
});


// Open/closed is remembered per id so the memo box stays easy to reach.
export function LabFold({id,title,children,defaultOpen=false}){
  const key=`lab-fold-${id}`;
  const [open,setOpen]=useState(()=>{
    try{const v=window.localStorage.getItem(key);return v==null?defaultOpen:v==='1';}catch(err){return defaultOpen;}
  });
  return <details className="lab-fold" open={open} onToggle={e=>{
    const next=e.currentTarget.open;if(next===open)return;
    setOpen(next);try{window.localStorage.setItem(key,next?'1':'0');}catch(err){/* private mode */}
  }}>
    <summary>{title}</summary>
    <div className="lab-fold-body">{children}</div>
  </details>;
}
