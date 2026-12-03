// Lab 아이콘 tab (?lab&tab=icon): pixel editor for badge layers drawn on top of
// description icons. The base icon is reused unchanged; saving writes iconBadges.json.
import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {DESCRIPTION_ICONS, ICON_PATHS, ICON_BADGES, IconSvg, badgedShape, pathCells, cellsPath} from './DescriptionText';
import {API_ORIGIN} from './apiConfig';
import './IconLab.css';

const API=`${API_ORIGIN}/lab`;
const X0=0, COLS=17, ROWS=16, CELL=30;
const OUTLINE='#140e16';
const PALETTE=[['#ff4b4b','빨강'],[OUTLINE,'검정 테두리'],['#ffffff','흰색'],['#ffd166','노랑'],['#5bc0ff','파랑'],['#63db78','초록']];
const LABEL=Object.fromEntries(DESCRIPTION_ICONS.map(i=>[i.id,i.label]));
const key=(x,y)=>`${x},${y}`;
const inGrid=(x,y)=>x>=X0&&x<X0+COLS&&y>=0&&y<ROWS;

function badgeCells(badge){
  const cells=new Map();
  for(const layer of badge?.layers||[])for(const [x,y] of pathCells(layer.d))cells.set(key(x,y),layer.fill.toLowerCase());
  return cells;
}
export function cellsToLayers(cells){
  const byFill=new Map();
  for(const [k,fill] of cells)byFill.set(fill,[...(byFill.get(fill)||[]),k.split(',').map(Number)]);
  return [...byFill.keys()].sort((a,b)=>a===OUTLINE?-1:b===OUTLINE?1:a.localeCompare(b)).map(fill=>({fill,d:cellsPath(byFill.get(fill))}));
}
const savedDraft=(id,badge)=>({base:badge?.base||(ICON_PATHS[id]?null:'crit'),color:badge?.color||'',cells:badgeCells(badge),cut:new Set(pathCells(badge?.cut).map(([x,y])=>key(x,y)))});
const sameDraft=(a,b)=>a.base===b.base&&a.color===b.color&&a.cells.size===b.cells.size&&[...a.cells].every(([k,c])=>b.cells.get(k)===c)&&
  a.cut.size===b.cut.size&&[...a.cut].every(k=>b.cut.has(k));
const cutPath=cut=>cellsPath([...cut].map(k=>k.split(',').map(Number)));
const draftBadge=d=>({base:d.base,color:d.color||'',cut:cutPath(d.cut),layers:cellsToLayers(d.cells)});

function lineCells([x0,y0],[x1,y1]){
  const out=[],dx=Math.abs(x1-x0),dy=-Math.abs(y1-y0),sx=x0<x1?1:-1,sy=y0<y1?1:-1;
  let err=dx+dy,x=x0,y=y0;
  for(;;){
    out.push([x,y]);
    if(x===x1&&y===y1)return out;
    const e2=2*err;
    if(e2>=dy){err+=dy;x+=sx;}
    if(e2<=dx){err+=dx;y+=sy;}
  }
}

function defaultColor(id){
  const el=document.createElement('span');
  el.className=`desc-stat-${id}`;
  document.body.appendChild(el);
  const m=getComputedStyle(el).color.match(/\d+/g)||[0,0,0];
  el.remove();
  return '#'+m.slice(0,3).map(n=>Number(n).toString(16).padStart(2,'0')).join('');
}

function StatSample({id,shape,size,color}){
  return <span className="icon-lab-sample" style={{fontSize:size}}>
    <span className={`desc-stat desc-stat-${id}`} style={color?{color}:undefined}>
      <span className="desc-icon" aria-hidden="true"><IconSvg shape={shape}/></span>
      <span className="desc-stat-val">+10%</span>
    </span> {LABEL[id]}
  </span>;
}

export default function IconLab(){
  const [saved,setSaved]=useState(()=>({...ICON_BADGES}));
  const [selected,setSelected]=useState(()=>{
    const q=new URLSearchParams(window.location.search).get('item');
    return DESCRIPTION_ICONS.some(i=>i.id===q)?q:DESCRIPTION_ICONS[0].id;
  });
  const [drafts,setDrafts]=useState({});
  const [color,setColor]=useState('#ff4b4b');
  const [tool,setTool]=useState('pen');
  const [protect,setProtect]=useState(false);
  const [dimBase,setDimBase]=useState(false);
  const [hover,setHover]=useState(null);
  const [status,setStatus]=useState('');
  const history=useRef({});
  const stroke=useRef(null);
  const svgRef=useRef(null);

  const draftOf=useCallback(id=>drafts[id]||savedDraft(id,saved[id]),[drafts,saved]);
  const draft=draftOf(selected);
  const dirty=id=>!!drafts[id]&&!sameDraft(drafts[id],savedDraft(id,saved[id]));
  const baseShape=ICON_PATHS[draft.base||selected];
  const fullBase=useMemo(()=>new Set(pathCells(baseShape?.d).map(([x,y])=>key(x,y))),[baseShape]);
  const baseSet=useMemo(()=>new Set([...fullBase].filter(k=>!draft.cut.has(k))),[fullBase,draft.cut]);
  const shapeOf=id=>badgedShape(id,draftBadge(draftOf(id)));
  const shape=shapeOf(selected);

  useEffect(()=>{
    const url=new URL(window.location.href);
    url.searchParams.set('item',selected);
    window.history.replaceState(null,'',url);
  },[selected]);

  const remember=useCallback(()=>{
    const stack=history.current[selected]||(history.current[selected]=[]);
    stack.push(draft);
    if(stack.length>200)stack.shift();
  },[selected,draft]);
  const setDraft=useCallback(next=>setDrafts(d=>({...d,[selected]:typeof next==='function'?next(d[selected]||savedDraft(selected,saved[selected])):next})),[selected,saved]);
  const editCells=useCallback(fn=>setDraft(cur=>{const cells=new Map(cur.cells),cut=new Set(cur.cut);fn(cells,cut);return {...cur,cells,cut};}),[setDraft]);

  const paint=useCallback((from,to,mode)=>{
    const line=lineCells(from,to).filter(([x,y])=>inGrid(x,y)).map(([x,y])=>key(x,y));
    if(mode!=='restore'&&protect&&line.some(k=>baseSet.has(k)))setStatus('원본 칸 보호가 켜져 있어 원본 아이콘 칸은 칠하거나 지울 수 없습니다.');
    editCells((cells,cut)=>{
      for(const k of line){
        if(mode==='restore'){cut.delete(k);cells.delete(k);continue;}
        if(protect&&fullBase.has(k)&&!cut.has(k))continue;
        if(mode==='erase'){cells.delete(k);if(fullBase.has(k))cut.add(k);}
        else cells.set(k,color);
      }
    });
  },[editCells,protect,baseSet,fullBase,color]);

  const pick=c=>{
    const k=key(...c);
    let picked=draft.cells.get(k);
    if(!picked&&baseSet.has(k)){
      const m=getComputedStyle(svgRef.current).color.match(/\d+/g);
      if(m)picked='#'+m.slice(0,3).map(n=>Number(n).toString(16).padStart(2,'0')).join('');
    }
    if(picked){setColor(picked);setTool('pen');}
  };
  const cellAt=e=>{
    const r=svgRef.current.getBoundingClientRect();
    return [Math.floor((e.clientX-r.left)/r.width*COLS)+X0,Math.floor((e.clientY-r.top)/r.height*ROWS)];
  };
  const onPointerDown=e=>{
    e.preventDefault();
    const c=cellAt(e);
    if(e.altKey||tool==='pick'){pick(c);return;}
    e.currentTarget.setPointerCapture(e.pointerId);
    remember();
    const mode=e.button===2?'erase':tool;
    stroke.current={mode,last:c};
    setStatus('');
    paint(c,c,mode);
  };
  const onPointerMove=e=>{
    const c=cellAt(e);
    setHover(inGrid(...c)?c:null);
    if(!stroke.current)return;
    paint(stroke.current.last,c,stroke.current.mode);
    stroke.current.last=c;
  };
  const endStroke=()=>{stroke.current=null;};

  const undo=useCallback(()=>{
    const prev=history.current[selected]?.pop();
    if(prev)setDraft(prev);
  },[selected,setDraft]);
  const shift=useCallback((dx,dy)=>{
    remember();
    editCells(cells=>{
      const moved=[...cells].map(([k,c])=>{const [x,y]=k.split(',').map(Number);return [x+dx,y+dy,c];});
      cells.clear();
      for(const [x,y,c] of moved)if(inGrid(x,y))cells.set(key(x,y),c);
    });
  },[remember,editCells]);
  const autoOutline=()=>{
    remember();
    editCells(cells=>{
      const add=[];
      for(const [k,c] of cells){
        if(c===OUTLINE)continue;
        const [x,y]=k.split(',').map(Number);
        for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++){
          const nk=key(x+dx,y+dy);
          if(inGrid(x+dx,y+dy)&&!cells.has(nk)&&!baseSet.has(nk))add.push(nk);
        }
      }
      for(const k of add)cells.set(k,OUTLINE);
    });
  };
  const clear=()=>{remember();editCells((cells,cut)=>{cells.clear();cut.clear();});};
  const revert=()=>{remember();setDraft(savedDraft(selected,saved[selected]));};
  const changeBase=base=>{remember();setDraft(cur=>({...cur,base:base||null}));};

  const save=useCallback(async()=>{
    setStatus('저장 중…');
    try{
      const res=await fetch(`${API}/icon-badges/${selected}`,{method:'PUT',headers:{'Content-Type':'application/json'},
        body:JSON.stringify(draftBadge(draft))});
      if(!res.ok)throw new Error((await res.json().catch(()=>({}))).error||'save failed');
      const all=await res.json();
      for(const k of Object.keys(ICON_BADGES))delete ICON_BADGES[k];
      Object.assign(ICON_BADGES,all);
      setSaved(all);
      setDrafts(d=>{const n={...d};delete n[selected];return n;});
      setStatus('저장됨');
    }catch(err){setStatus(`저장 실패: ${err.message}`);}
  },[selected,draft]);

  useEffect(()=>{
    const onKey=e=>{
      const mod=e.metaKey||e.ctrlKey;
      if(mod&&e.key.toLowerCase()==='s'){e.preventDefault();save();return;}
      if(/^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName))return;
      if(mod&&e.key.toLowerCase()==='z'){e.preventDefault();undo();return;}
      if(mod)return;
      const arrows={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};
      if(arrows[e.key]){e.preventDefault();shift(...arrows[e.key]);}
      else if(e.key==='b')setTool('pen');
      else if(e.key==='e')setTool('erase');
      else if(e.key==='r')setTool('restore');
      else if(e.key==='i')setTool('pick');
    };
    window.addEventListener('keydown',onKey);
    return ()=>window.removeEventListener('keydown',onKey);
  },[save,undo,shift]);

  const [vx,,vw]=(shape?.vb||'0 0 16 16').split(' ').map(Number);
  const ownPath=!!ICON_PATHS[selected];

  return <div className="icon-lab">
    <aside className="icon-lab-list" aria-label="아이콘 목록">
      {DESCRIPTION_ICONS.map(({id,label})=><button key={id} className={id===selected?'on':''} onClick={()=>{setSelected(id);setStatus('');}}>
        <span className={`icon-lab-thumb desc-stat-${id}`} style={draftOf(id).color?{color:draftOf(id).color}:undefined}><IconSvg shape={shapeOf(id)}/></span>
        <span>{label}</span>
        {dirty(id)&&<em aria-label="저장 안 됨">●</em>}
      </button>)}
    </aside>

    <section className="icon-lab-editor">
      <div className="icon-lab-tools">
        <div className="icon-lab-group">
          <button className={tool==='pen'?'on':''} onClick={()=>setTool('pen')} title="연필 (B)">연필</button>
          <button className={tool==='erase'?'on':''} onClick={()=>setTool('erase')} title="지우개 (E) · 우클릭으로도 지워집니다. 원본 칸도 지워집니다">지우개</button>
          <button className={tool==='restore'?'on':''} onClick={()=>setTool('restore')} title="원본 복구 (R) · 지운 원본 칸을 되살립니다">원본 복구</button>
          <button className={tool==='pick'?'on':''} onClick={()=>setTool('pick')} title="스포이드 (I) · 누른 칸의 색을 집어 연필로 돌아갑니다. ⌥Option+클릭도 됩니다">스포이드</button>
        </div>
        <div className="icon-lab-group icon-lab-palette">
          {PALETTE.map(([c,l])=><button key={c} className={`swatch${color===c&&tool==='pen'?' on':''}`} style={{background:c}} title={l}
            aria-label={l} onClick={()=>{setColor(c);setTool('pen');}}/>)}
          <label className="swatch-custom" title="다른 색">
            <input type="color" value={color} onChange={e=>{setColor(e.target.value.toLowerCase());setTool('pen');}}/>
          </label>
        </div>
        <div className="icon-lab-group">
          <button onClick={autoOutline} title="칠한 칸 둘레에 검정 테두리를 붙입니다. 원본 아이콘 칸은 건너뜁니다.">자동 테두리</button>
          <button onClick={undo} title="되돌리기 (⌘Z)">되돌리기</button>
          <button onClick={clear} title="그린 칸을 모두 지우고 지운 원본 칸도 되살립니다">처음부터</button>
          <button onClick={revert} disabled={!dirty(selected)}>저장본으로</button>
        </div>
      </div>

      <div className="icon-lab-options">
        <label>원본
          <select value={draft.base||''} onChange={e=>changeBase(e.target.value)}>
            {ownPath&&<option value="">{LABEL[selected]} (자기 아이콘)</option>}
            {Object.keys(ICON_PATHS).filter(k=>k!==selected).map(k=><option key={k} value={k}>{LABEL[k]||k}</option>)}
          </select>
        </label>
        <label title="원본 아이콘 칸과 수치 글자에 쓰이는 색입니다">글자 색
          <input type="color" value={draft.color||defaultColor(selected)} onChange={e=>setDraft(cur=>({...cur,color:e.target.value.toLowerCase()}))}/>
          <button type="button" disabled={!draft.color} onClick={()=>{remember();setDraft(cur=>({...cur,color:''}));}}>기본색</button>
        </label>
        <label><input type="checkbox" checked={protect} onChange={e=>setProtect(e.target.checked)}/> 원본 칸 보호</label>
        <label><input type="checkbox" checked={dimBase} onChange={e=>setDimBase(e.target.checked)}/> 원본 흐리게</label>
      </div>

      <div className={`icon-lab-canvas desc-stat-${selected}`} style={draft.color?{color:draft.color}:undefined}>
        <svg ref={svgRef} viewBox={`${X0} 0 ${COLS} ${ROWS}`} width={COLS*CELL} height={ROWS*CELL} shapeRendering="crispEdges"
          onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={endStroke} onPointerCancel={endStroke}
          onPointerLeave={()=>setHover(null)} onContextMenu={e=>e.preventDefault()}>
          <rect x={X0} y={0} width={COLS} height={ROWS} fill="#ffffff"/>
          <rect x={vx} y={0} width={vw} height={ROWS} fill="#0000000a"/>
          {[...fullBase].map(k=>{const [x,y]=k.split(',').map(Number);const gone=draft.cut.has(k);
            return <rect key={`b${k}`} x={x} y={y} width={1} height={1} fill="currentColor" opacity={gone?.13:dimBase?.3:1}/>;})}
          {[...draft.cells].map(([k,c])=>{const [x,y]=k.split(',').map(Number);return <rect key={k} x={x} y={y} width={1} height={1} fill={c}/>;})}
          <g stroke="#00000020" strokeWidth={.04} shapeRendering="geometricPrecision">
            {Array.from({length:COLS+1},(_,i)=><line key={`v${i}`} x1={X0+i} y1={0} x2={X0+i} y2={ROWS}/>)}
            {Array.from({length:ROWS+1},(_,i)=><line key={`h${i}`} x1={X0} y1={i} x2={X0+COLS} y2={i}/>)}
          </g>
          <rect x={vx} y={0} width={vw} height={ROWS} fill="none" stroke="#2d7a4f99" strokeWidth={.06} strokeDasharray=".3 .2" shapeRendering="geometricPrecision"/>
          {hover&&<rect x={hover[0]} y={hover[1]} width={1} height={1} fill="none" stroke={tool==='erase'||tool==='restore'||(protect&&tool==='pen'&&baseSet.has(key(...hover)))?'#e03030':'#000000aa'} strokeWidth={.08} shapeRendering="geometricPrecision"/>}
        </svg>
      </div>
      {status&&!status.startsWith('저장')&&<p className="icon-lab-status" role="status">{status}</p>}
      <p className="icon-lab-help">연필 B · 지우개 E · 원본 복구 R · 스포이드 I · 왼쪽 클릭 칠하기 · 우클릭 지우기(원본 칸 포함) · 흐린 칸은 지운 원본 칸(원본 복구로 되살림) · ⌥Option+클릭으로도 색 집기 · 방향키로 칠한 그림 전체 이동 · ⌘Z 되돌리기 · ⌘S 저장. 점선은 실제 아이콘 범위입니다.</p>
    </section>

    <aside className="icon-lab-preview">
      <h3>미리보기</h3>
      <div className="icon-lab-tooltip">
        <StatSample id={selected} shape={shape} size={13} color={draft.color}/>
        <StatSample id={selected} shape={shape} size={16} color={draft.color}/>
        <StatSample id={selected} shape={shape} size={22} color={draft.color}/>
      </div>
      <div className={`icon-lab-big desc-stat-${selected}`} style={draft.color?{color:draft.color}:undefined}><IconSvg shape={shape}/></div>
      <div className="icon-lab-save">
        <button className="primary" onClick={save} disabled={!dirty(selected)}>저장</button>
        <span>{status.startsWith('저장')?status:dirty(selected)?'저장 안 됨':''}</span>
      </div>
      <p className="icon-lab-help">저장하면 <code>frontend/src/iconBadges.json</code>에 기록되고 게임 설명 아이콘에 바로 반영됩니다.</p>
    </aside>
  </div>;
}
