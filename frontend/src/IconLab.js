// Lab 아이콘 tab (?lab&tab=icon): pixel editor for description icons.
// All icon pixels are stored directly as colored layers in iconBadges.json.
import React, {useCallback, useEffect, useRef, useState} from 'react';
import {DESCRIPTION_ICONS, ICON_BADGES, IconSvg, badgedShape, pathCells, cellsPath} from './DescriptionText';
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
const savedDraft=badge=>({color:badge?.color||'',cells:badgeCells(badge)});
const sameDraft=(a,b)=>a.color===b.color&&a.cells.size===b.cells.size&&[...a.cells].every(([k,c])=>b.cells.get(k)===c);
const draftBadge=d=>({color:d.color||'',layers:cellsToLayers(d.cells)});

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
  const [hover,setHover]=useState(null);
  const [status,setStatus]=useState('');
  const history=useRef({});
  const stroke=useRef(null);
  const svgRef=useRef(null);

  const draftOf=useCallback(id=>drafts[id]||savedDraft(saved[id]),[drafts,saved]);
  const draft=draftOf(selected);
  const dirty=id=>!!drafts[id]&&!sameDraft(drafts[id],savedDraft(saved[id]));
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
  const setDraft=useCallback(next=>setDrafts(d=>({...d,[selected]:typeof next==='function'?next(d[selected]||savedDraft(saved[selected])):next})),[selected,saved]);
  const editCells=useCallback(fn=>setDraft(cur=>{const cells=new Map(cur.cells);fn(cells);return {...cur,cells};}),[setDraft]);

  const paint=useCallback((from,to,mode)=>{
    const line=lineCells(from,to).filter(([x,y])=>inGrid(x,y)).map(([x,y])=>key(x,y));
    editCells(cells=>{
      for(const k of line){
        if(mode==='erase')cells.delete(k);
        else cells.set(k,color);
      }
    });
  },[editCells,color]);

  const pick=c=>{
    const picked=draft.cells.get(key(...c));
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
          if(inGrid(x+dx,y+dy)&&!cells.has(nk))add.push(nk);
        }
      }
      for(const k of add)cells.set(k,OUTLINE);
    });
  };
  const clear=()=>{remember();editCells(cells=>{cells.clear();});};
  const revert=()=>{remember();setDraft(savedDraft(saved[selected]));};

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
      else if(e.key==='i')setTool('pick');
    };
    window.addEventListener('keydown',onKey);
    return ()=>window.removeEventListener('keydown',onKey);
  },[save,undo,shift]);

  const [vx,,vw]=(shape?.vb||'0 0 16 16').split(' ').map(Number);

  return <div className="icon-lab">
    <aside className="icon-lab-list" aria-label="아이콘 목록">
      {DESCRIPTION_ICONS.map(({id,label})=><button key={id} className={id===selected?'on':''} onClick={()=>{setSelected(id);setStatus('');}}>
        <span className="icon-lab-thumb"><IconSvg shape={shapeOf(id)}/></span>
        <span>{label}</span>
        {dirty(id)&&<em aria-label="저장 안 됨">●</em>}
      </button>)}
    </aside>

    <section className="icon-lab-editor">
      <div className="icon-lab-tools">
        <div className="icon-lab-group">
          <button className={tool==='pen'?'on':''} onClick={()=>setTool('pen')} title="연필 (B)">연필</button>
          <button className={tool==='erase'?'on':''} onClick={()=>setTool('erase')} title="지우개 (E) · 우클릭으로도 지워집니다">지우개</button>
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
          <button onClick={autoOutline} title="칠한 칸 둘레에 검정 테두리를 붙입니다">자동 테두리</button>
          <button onClick={undo} title="되돌리기 (⌘Z)">되돌리기</button>
          <button onClick={clear} title="모든 칸을 지웁니다">비우기</button>
          <button onClick={revert} disabled={!dirty(selected)}>저장본으로</button>
        </div>
      </div>

      <div className="icon-lab-options">
        <label title="수치 글자에 쓰이는 색입니다">글자 색
          <input type="color" value={draft.color||defaultColor(selected)} onChange={e=>setDraft(cur=>({...cur,color:e.target.value.toLowerCase()}))}/>
          <button type="button" disabled={!draft.color} onClick={()=>{remember();setDraft(cur=>({...cur,color:''}));}}>기본색</button>
        </label>
      </div>

      <div className="icon-lab-canvas">
        <svg ref={svgRef} viewBox={`${X0} 0 ${COLS} ${ROWS}`} width={COLS*CELL} height={ROWS*CELL} shapeRendering="crispEdges"
          onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={endStroke} onPointerCancel={endStroke}
          onPointerLeave={()=>setHover(null)} onContextMenu={e=>e.preventDefault()}>
          <rect x={X0} y={0} width={COLS} height={ROWS} fill="#ffffff"/>
          <rect x={vx} y={0} width={vw} height={ROWS} fill="#0000000a"/>
          {[...draft.cells].map(([k,c])=>{const [x,y]=k.split(',').map(Number);return <rect key={k} x={x} y={y} width={1} height={1} fill={c}/>;})}
          <g stroke="#00000020" strokeWidth={.04} shapeRendering="geometricPrecision">
            {Array.from({length:COLS+1},(_,i)=><line key={`v${i}`} x1={X0+i} y1={0} x2={X0+i} y2={ROWS}/>)}
            {Array.from({length:ROWS+1},(_,i)=><line key={`h${i}`} x1={X0} y1={i} x2={X0+COLS} y2={i}/>)}
          </g>
          <rect x={vx} y={0} width={vw} height={ROWS} fill="none" stroke="#2d7a4f99" strokeWidth={.06} strokeDasharray=".3 .2" shapeRendering="geometricPrecision"/>
          {hover&&<rect x={hover[0]} y={hover[1]} width={1} height={1} fill="none" stroke={tool==='erase'?'#e03030':'#000000aa'} strokeWidth={.08} shapeRendering="geometricPrecision"/>}
        </svg>
      </div>
      {status&&!status.startsWith('저장')&&<p className="icon-lab-status" role="status">{status}</p>}
      <p className="icon-lab-help">연필 B · 지우개 E · 스포이드 I · 왼쪽 클릭 칠하기 · 우클릭 지우기 · ⌥Option+클릭으로도 색 집기 · 방향키로 그림 전체 이동 · ⌘Z 되돌리기 · ⌘S 저장. 점선은 실제 아이콘 범위입니다.</p>
    </section>

    <aside className="icon-lab-preview">
      <h3>미리보기</h3>
      <div className="icon-lab-tooltip">
        <StatSample id={selected} shape={shape} size={13} color={draft.color}/>
        <StatSample id={selected} shape={shape} size={16} color={draft.color}/>
        <StatSample id={selected} shape={shape} size={22} color={draft.color}/>
      </div>
      <div className="icon-lab-big"><IconSvg shape={shape}/></div>
      <div className="icon-lab-save">
        <button className="primary" onClick={save} disabled={!dirty(selected)}>저장</button>
        <span>{status.startsWith('저장')?status:dirty(selected)?'저장 안 됨':''}</span>
      </div>
      <p className="icon-lab-help">저장하면 <code>frontend/src/iconBadges.json</code>에 기록되고 게임 설명 아이콘에 바로 반영됩니다.</p>
    </aside>
  </div>;
}
