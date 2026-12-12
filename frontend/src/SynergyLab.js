import React, {useCallback, useEffect, useMemo, useState} from 'react';
import rules from './gameRules';
import SynergyIcon from './synergyArt';
import {CodexArena} from './CodexLab';
import DescriptionText from './DescriptionText';
import {LabSearch} from './LabControls';

const TIER_LABEL={silver:'실버',gold:'골드',prismatic:'프리즘',transcendent:'초월'};
const TIER_ORDER={silver:0,gold:1,prismatic:2,transcendent:3};
const SKILL_IDS=new Set(rules.SKILLS.map(s=>s.id));
const SPELL_IDS=new Set(rules.SPELLS.map(s=>s.id));

function defaultPicked(tier,augments){
  const sorted=[...augments].sort((a,b)=>{
    const reqA=a.requires||a.requiresAll?1:0,reqB=b.requires||b.requiresAll?1:0;
    if(reqA!==reqB)return reqA-reqB;
    return (TIER_ORDER[a.tier]??9)-(TIER_ORDER[b.tier]??9);
  });
  return sorted.slice(0,tier).map(a=>a.id);
}

function buildPreset(syn,pickedIds,augments){
  const byId=new Map(augments.map(a=>[a.id,a]));
  const picked=pickedIds.map(id=>byId.get(id)).filter(Boolean);
  const skills=[],spells=[];
  for(const a of picked){
    for(const r of [].concat(a.requires||[],a.requiresAll||[])){
      if(SKILL_IDS.has(r)&&!skills.includes(r))skills.push(r);
      if(SPELL_IDS.has(r)&&!spells.includes(r))spells.push(r);
    }
  }
  const augIds=picked.map(a=>a.id);
  const needsExtra=new Set();
  for(const a of picked){
    for(const n of [].concat(a.needsAugment||[]))if(!augIds.includes(n))needsExtra.add(n);
  }
  return {
    augments:[...needsExtra,...augIds],
    skills,
    spells,
    shooters:syn.id==='resolve',
    situations:[`${syn.name} (${picked.length}장 장착)`],
  };
}

export default function SynergyLab({devTools=false}){
  const [query,setQuery]=useState('');
  const [selectedId,setSelectedId]=useState(()=>new URLSearchParams(window.location.search).get('item'));
  const [pickedIds,setPickedIds]=useState(null);
  const [showCards,setShowCards]=useState(true);

  const entries=useMemo(()=>{
    const activeAugs=rules.AUGMENTS.filter(a=>!a.learn&&!rules.RETIRED.has(a.id));
    return rules.SYNERGIES.map(syn=>{
      const augs=activeAugs.filter(a=>rules.synergiesOf(a.id).includes(syn.id))
        .sort((a,b)=>(TIER_ORDER[a.tier]??9)-(TIER_ORDER[b.tier]??9));
      return {syn,augs};
    });
  },[]);

  const filtered=useMemo(()=>{
    const q=query.trim().toLowerCase();
    if(!q)return entries;
    return entries.filter(({syn,augs})=>
      syn.name.toLowerCase().includes(q)
      ||syn.id.toLowerCase().includes(q)
      ||(syn.summary||'').toLowerCase().includes(q)
      ||(syn.effects||[]).some(e=>(e.title+e.description).toLowerCase().includes(q))
      ||augs.some(a=>a.name.toLowerCase().includes(q))
    );
  },[entries,query]);

  const current=useMemo(()=>entries.find(e=>e.syn.id===selectedId)||null,[entries,selectedId]);

  useEffect(()=>{
    const onPop=()=>setSelectedId(new URLSearchParams(window.location.search).get('item'));
    window.addEventListener('popstate',onPop);
    return ()=>window.removeEventListener('popstate',onPop);
  },[]);

  const selectSynergy=useCallback(id=>{
    setSelectedId(id);
    setPickedIds(null);
    const url=new URL(window.location.href);
    if(id)url.searchParams.set('item',id);else url.searchParams.delete('item');
    window.history.pushState(null,'',url);
  },[]);

  if(current){
    const {syn,augs}=current;
    const tiers=syn.tiers||[];
    const defaultTier=tiers[tiers.length-1]||2;
    const activeIds=pickedIds||defaultPicked(defaultTier,augs);
    const pickedSet=new Set(activeIds);
    const count=activeIds.length;
    const tier=tiers.reduce((acc,t)=>count>=t?t:acc,0);
    const preset=buildPreset(syn,activeIds,augs);
    const toggleAug=id=>{
      const next=new Set(activeIds);
      if(next.has(id))next.delete(id);else next.add(id);
      setPickedIds([...next]);
    };
    const pseudoItem={
      id:`syn_${syn.id}_${activeIds.join(',')||'empty'}`,
      codexId:'__player__',
      name:`${syn.name} (${count}장${tier?` · ${tier}세트`:''})`,
      section:'synergy',
      tier:tier>=9?'transcendent':tier>=6?'prismatic':tier>=4?'gold':'silver',
      description:syn.summary||'',
      synergyPreset:preset,
    };
    const idx=entries.findIndex(e=>e.syn.id===syn.id);
    const step=delta=>{
      const next=entries[idx+delta];
      if(next)selectSynergy(next.syn.id);
    };
    const nameOf=id=>rules.SKILLS.concat(rules.SPELLS).find(s=>s.id===id)?.name||id;
    const headerExtra=<div className="syn-lab-detail">
      <div className="syn-lab-bar" style={{'--syn-color':syn.color||'#8fa59a'}}>
        <div className="syn-lab-head">
          <SynergyIcon id={syn.id} className="syn-lab-icon"/>
          <div>
            <strong>{syn.name}</strong>
            <span className="syn-lab-summary">{syn.summary} · {count}/{augs.length}장 장착 · 가중치 [{(syn.offerWeights||[]).join(', ')||'기본'}]</span>
          </div>
        </div>
        <div className="syn-lab-tier-btns" role="group" aria-label="시너지 단계 프리셋">
          {tiers.map(t=><button key={t} type="button" className={`lab-ghost${tier===t?' on':''}`} onClick={()=>setPickedIds(defaultPicked(t,augs))}>{t}세트</button>)}
          <button type="button" className="lab-ghost" onClick={()=>setPickedIds([])}>비우기</button>
          <button type="button" className={`lab-ghost${showCards?' on':''}`} onClick={()=>setShowCards(v=>!v)}>포함 증강 ({count}/{augs.length})</button>
        </div>
      </div>
      <div className="syn-lab-effects">
        {(syn.effects||[]).map(eff=><div key={eff.count} className={`syn-lab-eff${tier>=eff.count?' on':''}`} onClick={()=>setPickedIds(defaultPicked(eff.count,augs))} role="button" tabIndex={0}>
          <span className="syn-lab-eff-num">{eff.count}</span>
          <div><b>{eff.title}</b> <DescriptionText text={eff.description}/></div>
        </div>)}
      </div>
      {showCards&&<div className="syn-lab-cards">
        {augs.map(a=>{
          const on=pickedSet.has(a.id);
          return <div key={a.id} className={`syn-lab-card tier-${a.tier}${on?' on':''}`}>
            <button type="button" className="syn-lab-card-btn" aria-pressed={on} onClick={()=>toggleAug(a.id)}>
              <span className="syn-lab-card-tier">{TIER_LABEL[a.tier]||a.tier}</span>
              <span>{a.name}</span>
              {a.requires&&<small>{nameOf(Array.isArray(a.requires)?a.requires[0]:a.requires)}</small>}
            </button>
            <a className="syn-lab-card-link" href={`?lab&section=augment&item=${encodeURIComponent(a.id)}`} title={`${a.name} 증강 페이지로`}>↗</a>
          </div>;
        })}
      </div>}
    </div>;
    return <CodexArena key={pseudoItem.id} item={pseudoItem} related={[]} nameOf={nameOf}
      onClose={()=>selectSynergy(null)} onStep={step}
      canStep={{prev:idx>0,next:idx<entries.length-1}}
      devTools={devTools} showExample={true} headerExtra={headerExtra}/>;
  }

  return <div className="codex-content">
    <div className="lab-toolbar">
      <LabSearch label="시너지 검색" placeholder="시너지 이름·효과·포함 증강 검색" value={query} onChange={e=>setQuery(e.target.value)}/>
      <span className="syn-lab-total">총 {filtered.length}개 시너지</span>
    </div>
    <div className="codex-grid">
      {filtered.map(({syn,augs})=><button key={syn.id} type="button" className="lab-card syn-lab-grid-card"
        style={{'--syn-color':syn.color||'#8fa59a'}} onClick={()=>selectSynergy(syn.id)}>
        <div className="syn-lab-grid-head">
          <SynergyIcon id={syn.id} className="syn-lab-icon"/>
          <div className="syn-lab-grid-title">
            <strong>{syn.name}</strong>
            <span>{(syn.tiers||[]).join('/')}세트 · {augs.length}장</span>
          </div>
        </div>
        {syn.summary&&<p className="syn-lab-grid-sum">{syn.summary}</p>}
        <ul className="syn-lab-grid-effs">
          {(syn.effects||[]).map(e=><li key={e.count}><b>{e.count}</b> {e.title}</li>)}
        </ul>
      </button>)}
    </div>
  </div>;
}
