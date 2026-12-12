import React, {useRef, useState} from 'react';

const icons={
  book:'M4 19.5A2.5 2.5 0 0 1 6.5 17H20M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2ZM8 7h8m-8 4h6',
  monster:'M7 4V2l3 4h4l3-4v2l3 5v7l-3 4H7l-3-4V9zM8 11h1m6 0h1m-6 5h4',
  sword:'M14.5 17.5 3 6V3h3l11.5 11.5M13 19l6-6m-3 3 4 4m-2 2 4-4',
  spell:'m4 20 12-12 4 4L8 24m5-13 4 4M5 3v6M2 6h6m11-5v4m-2-2h4',
  gem:'M3 8l4-5h10l4 5-9 13zM3 8h18M7 3l5 18 5-18',
  idea:'M9 18v-2c0-2-4-3-4-7a7 7 0 0 1 14 0c0 4-4 5-4 7v2zm1 4h4',
  enter:'M13 5h6a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-6m-3-3 4-4-4-4m4 4H3',
  search:'M15.5 15.5 21 21M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Z',
  grid:'M3 3h7v7H3zm11 0h7v7h-7zM3 14h7v7H3zm11 0h7v7h-7z',
  list:'M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01',
  notes:'M7 4h14v13H11l-4 4v-4H3V4zm0 5h10m-10 4h7',
  plus:'M12 5v14M5 12h14',
  minus:'M5 12h14',
  close:'m6 6 12 12M18 6 6 18',
  left:'m15 5-7 7 7 7',
  right:'m9 5 7 7-7 7',
  reset:'M3 4v6h6m-5.4 0a8.5 8.5 0 1 1 .8 7',
  eye:'M2 12s3-6 10-6 10 6 10 6-3 6-10 6-10-6-10-6Zm13 0a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
  bolt:'m13 2-9 12h7l-1 8 10-12h-7z',
  motion:'M3 6h4m-6 6h5m-3 6h4m4-12a7 7 0 1 1 0 12m3-9 4 3-4 3',
  play:'m8 5 12 7-12 7z',
  pause:'M9 5H6v14h3zm9 0h-3v14h3z',
  controller:'M6 7h12c2 0 3 2 3.5 4l.5 3c.5 3-2 4-4 2l-2-2H8l-2 2c-2 2-4.5 1-4-2l.5-3C3 9 4 7 6 7Zm0 4h4m-2-2v4m8-2h.01m3 1h.01',
  edit:'m4 16-1 5 5-1L20 8a2.8 2.8 0 0 0-4-4Zm10-10 4 4',
  trash:'M4 6h16m-14 0 1 15h10l1-15M9 6V3h6v3m-5 4v7m4-7v7',
  sliders:'M4 7h4m4 0h8M4 17h8m4 0h4M8 4v6m8 4v6',
  heart:'M20 5a5 5 0 0 0-8 1 5 5 0 0 0-8 6l8 8 8-8a5 5 0 0 0 0-7Z',
};

export function LabIcon({name}){
  return <svg className="lab-icon" width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" focusable="false"
    fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
    <path d={icons[name]}/>
  </svg>;
}

export function LabIconButton({icon,label,className='',children,...props}){
  return <button type="button" className={`lab-icon-button ${className}`} aria-label={label} data-tooltip={label} {...props}>
    <LabIcon name={icon}/>{children}
  </button>;
}

export function LabNameEditor({name,onSave}){
  const [draft,setDraft]=useState(null);
  const [saving,setSaving]=useState(false);
  const [error,setError]=useState('');
  const busy=useRef(false);
  const close=()=>{setDraft(null);setError('');};
  const cancel=()=>{busy.current=true;close();setTimeout(()=>{busy.current=false;},0);};
  const save=async()=>{
    const clean=draft?.trim();
    if(!clean||busy.current)return;
    if(clean===name){close();return;}
    busy.current=true;setSaving(true);
    try{await onSave(clean);close();}
    catch(err){setError('이름을 저장하지 못했습니다.');}
    finally{busy.current=false;setSaving(false);}
  };

  if(draft===null)return <>
    <h2>{name}</h2>
    <LabIconButton icon="edit" label="이름 편집" onClick={()=>setDraft(name)}/>
  </>;
  return <div className="lab-name-editor">
    <input autoFocus type="text" aria-label="이름" value={draft} readOnly={saving}
      onChange={e=>{setDraft(e.target.value);setError('');}}
      onBlur={e=>{if(document.activeElement!==e.target)save();}}
      onKeyDown={e=>{
        if(e.nativeEvent.isComposing||e.keyCode===229)return;
        if(e.key==='Enter'){e.preventDefault();save();}
        if(e.key==='Escape'){e.preventDefault();e.stopPropagation();if(!saving)cancel();}
      }}/>
    <LabIconButton icon="enter" label="이름 저장" onMouseDown={e=>e.preventDefault()} onClick={save} disabled={saving||!draft.trim()}/>
    <LabIconButton icon="close" label="이름 편집 취소" onMouseDown={e=>e.preventDefault()} onClick={cancel} disabled={saving}/>
    {error&&<span className="lab-saved error" role="alert">{error}</span>}
  </div>;
}

export function LabToggle({icon,label,checked,onChange}){
  return <label className="lab-icon-toggle" data-tooltip={label}>
    <input type="checkbox" aria-label={label} checked={checked} onChange={onChange}/>
    <LabIcon name={icon}/>
  </label>;
}

export function LabSearch({label,inputRef,...props}){
  return <div className="lab-search-field">
    <LabIcon name="search"/>
    <input ref={inputRef} className="lab-search" type="search" aria-label={label} {...props}/>
  </div>;
}

export function LabNavigation({onStep,previous='이전 항목',next='다음 항목',disabled=false}){
  return <div className="lab-detail-nav" role="group" aria-label="항목 이동">
    <LabIconButton className="lab-edge-nav lab-edge-prev" icon="left" label={previous} onClick={()=>onStep(-1)} disabled={disabled}/>
    <LabIconButton className="lab-edge-nav lab-edge-next" icon="right" label={next} onClick={()=>onStep(1)} disabled={disabled}/>
  </div>;
}
