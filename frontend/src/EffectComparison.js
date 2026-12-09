import React,{useEffect,useLayoutEffect,useRef,useState} from 'react';
import {drawEffectSample,loadEffectSampleSprites} from './mapdraw';
import {drawUpdatedEffectSample,EFFECT_SAMPLE_ART,EFFECT_SAMPLE_GROUPS,EFFECT_SAMPLES,EFFECT_SAMPLE_SIZE} from './effectSamples';
import './EffectComparison.css';

const DEFAULT_SAMPLE=EFFECT_SAMPLES.find(sample=>sample.id==='frost-trail');
const initialSample=()=>{
  const id=new URLSearchParams(window.location.search).get('effect');
  return EFFECT_SAMPLES.find(sample=>sample.id===id)||DEFAULT_SAMPLE;
};
const prefersReducedMotion=()=>window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const seconds=time=>`${(time/1000).toFixed(2)}초`;
const VIEWS=[['both','나란히'],['before','기존만'],['after','픽셀만']];
const PANELS=[
  {id:'before',label:'기존 이펙트',draw:(ctx,frame,time,reduced)=>drawEffectSample(ctx,frame,EFFECT_SAMPLE_SIZE,time,reduced)},
  {id:'after',label:'픽셀 시안',draw:drawUpdatedEffectSample},
];

export default function EffectComparison(){
  const [sample,setSample]=useState(initialSample);
  const [time,setTime]=useState(()=>sample.initial||0);
  const [playing,setPlaying]=useState(()=>!prefersReducedMotion());
  const [reduced,setReduced]=useState(prefersReducedMotion);
  const [speed,setSpeed]=useState(1);
  const [view,setView]=useState('both');
  const [count,setCount]=useState(1);
  const [artReady,setArtReady]=useState(false);
  const currentTime=useRef(time);
  const before=useRef(null),after=useRef(null);
  const {width,height}=EFFECT_SAMPLE_SIZE;
  const isTrail=sample.id==='frost-trail';
  const stillTime=playing?0:time;

  useEffect(()=>{
    let mounted=true;
    loadEffectSampleSprites(EFFECT_SAMPLE_ART).then(()=>{if(mounted)setArtReady(true);});
    return ()=>{mounted=false;};
  },[]);

  useLayoutEffect(()=>{
    const sizeScale=Math.max(1,Math.min(3,window.devicePixelRatio||1));
    const panels=PANELS.map(panel=>{
      const canvas=panel.id==='before'?before.current:after.current;
      if(!canvas)return null;
      const pixelWidth=Math.round(width*sizeScale),pixelHeight=Math.round(height*sizeScale);
      if(canvas.width!==pixelWidth||canvas.height!==pixelHeight){
        canvas.width=pixelWidth;
        canvas.height=pixelHeight;
      }
      return {ctx:canvas.getContext('2d'),draw:panel.draw};
    }).filter(panel=>panel?.ctx);
    if(!panels.length)return;
    const render=()=>{
      const ms=Math.min(sample.duration-1,playing?currentTime.current:stillTime);
      const frame=sample.frame(ms,count);
      const zoom=sample.zoom||1;
      for(const {ctx,draw} of panels){
        ctx.setTransform(sizeScale,0,0,sizeScale,0,0);
        ctx.clearRect(0,0,width,height);
        ctx.save();
        ctx.translate(width/2,height/2);ctx.scale(zoom,zoom);ctx.translate(-width/2,-height/2);
        draw(ctx,frame,ms,reduced);
        ctx.restore();
      }
    };
    render();
    if(!playing)return;
    let animation,previous=null,displayedAt=0;
    const animate=stamp=>{
      if(previous===null)previous=stamp;
      const delta=stamp-previous;
      if(delta>=30){
        previous=stamp;
        currentTime.current=(currentTime.current+Math.min(100,delta)*speed)%sample.duration;
        render();
        if(stamp-displayedAt>=64){
          setTime(currentTime.current);
          displayedAt=stamp;
        }
      }
      animation=requestAnimationFrame(animate);
    };
    animation=requestAnimationFrame(animate);
    return ()=>cancelAnimationFrame(animation);
  },[sample,stillTime,playing,speed,reduced,view,count,artReady,width,height]);

  function seek(value){
    currentTime.current=value;
    setTime(value);
  }

  function select(next){
    seek(next.initial||0);
    setSample(next);
    if(next===sample)return;
    const url=new URL(window.location.href);
    url.searchParams.set('effect',next.id);
    try{
      window.history.replaceState(window.history.state,'',url);
    }catch{
      // The preview still switches when an embedded browser blocks history updates.
    }
  }

  function togglePlaying(){
    setTime(currentTime.current);
    setPlaying(value=>!value);
  }

  return <main className="effect-comparison">
    <header className="effect-comparison-header">
      <div>
        <a className="effect-back" href="?lab">‹ 도감</a>
        <h1>이펙트 비교</h1>
      </div>
      <div className="effect-segments" role="group" aria-label="비교 화면">
        {VIEWS.map(([id,label])=><button type="button" key={id} aria-pressed={id===view} onClick={()=>setView(id)}>{isTrail&&id==='after'?'변경 후만':label}</button>)}
      </div>
    </header>

    <div className="effect-comparison-layout">
      <aside className="effect-samples" aria-label="미리 볼 이펙트">
        {EFFECT_SAMPLE_GROUPS.map(([id,label])=><section key={id} aria-labelledby={`effect-group-${id}`}>
          <h2 id={`effect-group-${id}`}>{label}</h2>
          <div>
            {EFFECT_SAMPLES.filter(item=>item.group===id).map(item=><button type="button" key={item.id} aria-pressed={item===sample} onClick={()=>select(item)}>{item.label}</button>)}
          </div>
        </section>)}
      </aside>

      <section className="effect-workspace" aria-labelledby="effect-sample-title">
        <div className="effect-sample-heading">
          <div><h2 id="effect-sample-title">{sample.label}</h2><p>{sample.detail}</p></div>
          {isTrail&&<label>냉기 개체 <select value={count} onChange={event=>setCount(Number(event.target.value))}>
            {[1,3,6].map(n=><option key={n} value={n}>{n}마리</option>)}
          </select></label>}
        </div>

        <div className={`effect-panels${view==='both'?'':' effect-panel-single'}`} aria-busy={!artReady}>
          {PANELS.filter(panel=>view==='both'||view===panel.id).map(panel=>{
            const isBefore=panel.id==='before';
            const label=isTrail&&!isBefore?'변경 후':panel.label;
            const method=isTrail?(isBefore?'개별 장판':'통합 경로'):(isBefore?'게임 렌더러':'직접 픽셀 렌더링');
            return <figure key={panel.id} className={`effect-panel effect-panel-${panel.id}`}>
              <figcaption>{label}<span>{method}</span></figcaption>
              <canvas ref={isBefore?before:after} width={width} height={height} role="img" aria-label={`${sample.label} · ${label}`} />
            </figure>;
          })}
        </div>

        <div className="effect-playback">
          <div className="effect-tools">
            <button type="button" className="effect-play" onClick={togglePlaying}>{playing?'일시정지':'재생'}</button>
            <button type="button" onClick={()=>{setPlaying(false);seek(0);}}>처음</button>
            <label>속도 <select value={speed} onChange={event=>setSpeed(Number(event.target.value))}>
              <option value={.25}>0.25×</option><option value={.5}>0.5×</option><option value={1}>1×</option><option value={2}>2×</option>
            </select></label>
            <label><input type="checkbox" checked={reduced} onChange={event=>setReduced(event.target.checked)} /> 모션 줄이기</label>
          </div>
          <label className="effect-timeline">
            <span>재생 위치</span>
            <input type="range" min="0" max={sample.duration} step="1" value={Math.round(time)}
              onChange={event=>{setPlaying(false);seek(Number(event.target.value));}} aria-valuetext={seconds(time)} />
            <span className="effect-time">{seconds(time)} / {seconds(sample.duration)}</span>
          </label>
        </div>
      </section>
    </div>
  </main>;
}
