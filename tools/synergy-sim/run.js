'use strict';
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const { Worker, isMainThread, parentPort } = require('node:worker_threads');
const root = process.env.TOURNE_SIM_ROOT || path.resolve(__dirname,'../..');
const file = path.join(root,'frontend/src/gameRules.js');
const synergy = require(path.join(root,'frontend/src/synergies.js'));
const CUR = [2,4,6,9];
const NEW = {
  anomaly:[2,3,4,5],toy:[2,3,4,6],cartoon:[2,3,4,6],
  crit:[2,3,5,7],pyromancer:[2,3,5,7],chronomancer:[2,3,5,7],immortal:[2,3,5,7],stacking:[2,3,5,7],
  swordResonance:[2,4,6,8],spinManiac:[2,4,6,8],titan:[2,4,6,8],demolitionist:[2,4,6,8],
  summoner:CUR,speedDemon:CUR,resolve:CUR,gambler:CUR,dominator:[2,5,7,10],
};
const IDS = synergy.SYNERGIES.map(s=>s.id);
const TIER = ['silver','gold','prismatic','transcendent'];
const END = 18;
const CHECK = ['first','second','third'];
const ON = 1, OFF = 0, PROPOSAL = 2;
let mode = ON, rerollOne = false, schedule;
let rules, eligible, byId, byTier, upgrades, purchase;
const countCache = new WeakMap(), weightCache = new WeakMap(), rankCache = new WeakMap();
const kitCache = new WeakMap(), targetCache = new WeakMap(), upgradeCache = new WeakMap(), abilityCache = new WeakMap();
function cached(map,key,create) {
  let value = map.get(key);
  if (value === undefined) { value = create(); map.set(key,value); }
  return value;
}
const owns = owned=>cached(rankCache,owned,()=>{
  const ranks=Object.create(null);
  for(const id of owned) ranks[id]=(ranks[id]||0)+1;
  return ranks;
});
const counts = owned=>owned ? cached(countCache,owned,()=>synergy.synergyCounts(owned)) : synergy.synergyCounts(owned);
const stage = (owned,id)=>{
  const n=counts(owned)[id]||0;
  const t=synergy.SYNERGY_MAP[id]?.tiers||[];
  for(let i=t.length-1;i>=0;i--) if(n>=t[i]) return t[i];
  return 0;
};
const MAX_WEIGHT=Math.max(1.45,...synergy.SYNERGIES.flatMap(s=>s.offerWeights||[]));
function cardWeight(card, progress) {
  const weights=cached(weightCache,progress,()=>{
    const w=Object.create(null);
    for (const id of IDS) {
      const n=progress[id], t=mode===PROPOSAL?NEW[id]:(synergy.SYNERGY_MAP[id]?.tiers||CUR);
      w[id]=synergy.weightForCount(n,t,synergy.SYNERGY_MAP[id]?.offerWeights);
    }
    return w;
  });
  let w=1;
  for(const id of card.synergies) w=Math.max(w,weights[id]);
  return w;
}
function pickRegular(tier,owned,loadout,rng,blocked,selected,onlyUpgrade=false,weighted=true) {
  const pool=(onlyUpgrade?upgrades:byTier)[tier];
  if(!pool.length) return null;
  const usingWeights=weighted&&mode!==OFF;
  const progress=usingWeights?counts(owned):null;
  const valid=a=>!blocked.includes(a.id)&&!selected.includes(a.id)&&eligible(a,owned,loadout);
  for(let i=0;i<25;i++) {
    const a=pool[Math.floor(rng()*pool.length)];
    if(!valid(a)) continue;
    if(!usingWeights||rng()*MAX_WEIGHT<cardWeight(a,progress)) return a.id;
  }
  const remaining=pool.filter(valid);
  if(!remaining.length) return null;
  if(!usingWeights) return remaining[Math.floor(rng()*remaining.length)].id;
  const weights=remaining.map(a=>cardWeight(a,progress));
  let roll=rng()*weights.reduce((a,b)=>a+b,0);
  for(let i=0;i<weights.length;i++) if((roll-=weights[i])<0) return remaining[i].id;
  return remaining.at(-1).id;
}
const NONE=[];
const SIDE_EFFECTS=new Set(['riskyGamble','gamblerChoice','augmentCopier','mysteryTicket','blackMarketBundle','prismaticPouch','goldenSack','forbiddenBox','augmentReforge','silverAlchemy','tableFlip','singleFocus']);
function fastDraw(owned,loadout,tier,size,rng,blocked) {
  const picks=[];
  while(picks.length<size) {
    const id=pickRegular(tier,owned,loadout,rng,blocked,picks);
    if(!id) break;
    picks.push(id);
  }
  if(tier!=='transcendent'&&picks.length&&!picks.some(id=>byId[id].requires||byId[id].requiresAll)) {
    const replacement=pickRegular(tier,owned,loadout,rng,blocked,picks,true);
    if(replacement) picks[picks.length-1]=replacement;
  }
  return picks;
}
function fastLearn(groups,getKit,owned,loadout,tier,rng,blocked,excluded,skillsOnly) {
  const list=groups[tier];
  const ownedKits=cached(abilityCache,owned,()=>new WeakMap());
  const kits=cached(ownedKits,loadout,()=>new Map());
  function find(g) {
    if(excluded.includes(g.id)||(skillsOnly&&!g.isSkill)) return null;
    if(!kits.has(g.id)) kits.set(g.id,getKit(loadout,owned,g.id));
    const kit=kits.get(g.id);
    if(!kit) return null;
    const ok=a=>!blocked.includes(a.id)&&eligible(a,owned,kit);
    for(let i=0;i<8;i++) {
      const a=g.cards[Math.floor(rng()*g.cards.length)];
      if(ok(a)) return a.id;
    }
    const cards=g.cards.filter(ok);
    return cards.length?cards[Math.floor(rng()*cards.length)].id:null;
  }
  if(!list.length) return null;
  for(let i=0;i<12;i++) {
    const g=list[Math.floor(rng()*list.length)];
    const id=find(g);
    if(id) return {id,ability:g.id};
  }
  const remaining=[];
  for(const g of list) {
    const id=find(g);
    if(id) remaining.push({id,ability:g.id});
  }
  return remaining.length?remaining[Math.floor(rng()*remaining.length)]:null;
}
function replace(source,from,to) {
  if(!source.includes(from)) throw Error('Source pattern missing: '+from);
  return source.replace(from,to);
}
const SOURCE=fs.readFileSync(file,'utf8');
function createRules(fast) {
  if(!fast) return require(file);
  const m=new Module(file,module);
  m.filename=file;
  let s=SOURCE;
  const patch=(a,b)=>{s=replace(s,a,b);};
  patch("const BOOK=require('./skillBook');","const hooks=globalThis.__tourneSimHooks;\nconst BOOK=require('./skillBook');");
  patch('const synergyCounts=SYNERGY_MOD.synergyCounts;', 'const synergyCounts=hooks.counts;');
  patch('const synergyTier=SYNERGY_MOD.synergyTier;', 'const synergyTier=hooks.stage;');
  patch('function kitOf(loadout) {','function kitOf(loadout) {return loadout ? hooks.cache(hooks.kitCache,loadout,()=>actualKitOf(loadout)) : actualKitOf(loadout);}\nfunction actualKitOf(loadout) {');
  patch('function rank(owned,id) {return (owned || []).filter(x=>x===id).length;}','function rank(owned,id) {return owned ? hooks.owns(owned)[id]||0 : 0;}');
  patch('function upgradeTargets(a) {','function upgradeTargets(a) {return a ? hooks.cache(hooks.targetCache,a,()=>actualUpgradeTargets(a)) : [];}\nfunction actualUpgradeTargets(a) {');
  patch('function skillUpgrades(owned,id) {','function skillUpgrades(owned,id) {\n if(!owned)return 0;\n return hooks.cache(hooks.upgradeCache,owned,()=>{const tally=Object.create(null);for(const aid of owned){for(const target of upgradeTargets(hooks.byId[aid]))tally[target]=(tally[target]||0)+1;}return tally;})[id]||0;\n}\nfunction originalSkillUpgrades(owned,id) {');
  patch('function drawAcquisition(owned,loadout,tier,random,blockedIds,blockedAbilities,offeredIds=blockedIds,metaArg,synergyFilter) {','function drawAcquisition(owned,loadout,tier,random,blockedIds,blockedAbilities,offeredIds=blockedIds,metaArg,synergyFilter) {\n return hooks.fastLearn(hooks.groups,acquireAbility,owned,loadout,tier,random,blockedIds,blockedAbilities,false);\n}\nfunction originalDrawAcquisition(owned,loadout,tier,random,blockedIds,blockedAbilities,offeredIds=blockedIds,metaArg,synergyFilter) {');
  patch('function drawAugments(owned,loadout,tier,size,random,blockedIds,synergyFilter,metaArg) {','function drawAugments(owned,loadout,tier,size,random,blockedIds,synergyFilter,metaArg) {return hooks.fastDraw(owned,loadout,tier,size,random,blockedIds);}\nfunction originalDrawAugments(owned,loadout,tier,size,random,blockedIds,synergyFilter,metaArg) {');
  const start=s.indexOf('    const eligible=a=>a.tier===cardTier');
  const end=s.indexOf('\n  }\n  const rerollCount=',start);
  if(start<0||end<0) throw Error('Reroll sampler location');
  s=s.slice(0,start)+`    pick=hooks.pickRegular(cardTier,owned,loadout,random,blockedIds,[]);
    if(!pick&&upgraded){upgraded=false;cardTier=baseTier;pick=hooks.pickRegular(cardTier,owned,loadout,random,blockedIds,[]);}
    if(!pick)return null;`+s.slice(end);
  s=s.replaceAll('AUGMENTS.find(a=>a.id===id)','hooks.byId[id]').replaceAll('AUGMENTS.find(a=>a.id===previous)','hooks.byId[previous]');
  globalThis.__tourneSimHooks={fastLearn,fastDraw,pickRegular,counts,stage,owns,cache:cached,kitCache,targetCache,upgradeCache};
  m._compile(s,file);
  return m.exports;
}
function initialize(fast) {
  rules=createRules(fast);
  eligible=rules.available;
  byId=Object.fromEntries(rules.AUGMENTS.map(a=>[a.id,a]));
  const all=rules.AUGMENTS.filter(a=>!a.learn&&!rules.RETIRED.has(a.id));
  byTier=Object.fromEntries(TIER.map(t=>[t,all.filter(a=>a.tier===t)]));
  upgrades=Object.fromEntries(TIER.map(t=>[t,byTier[t].filter(a=>a.requires||a.requiresAll)]));
  if(fast) {
    const groups=Object.fromEntries(TIER.map(t=>[t,new Map()]));
    const skillIds=new Set(rules.SKILLS.map(a=>a.id)), spellIds=new Set(rules.SPELLS.map(a=>a.id));
    for(const a of all) {
      const targets=[].concat(a.requires||[]);
      if(a.requiresAll||targets.length!==1) continue;
      const id=targets[0], isSkill=skillIds.has(id);
      if(!isSkill&&!spellIds.has(id)) continue;
      const byAbility=groups[a.tier];
      if(!byAbility.has(id)) byAbility.set(id,{id,isSkill,cards:[]});
      byAbility.get(id).cards.push(a);
    }
    globalThis.__tourneSimHooks.byId=byId;
    globalThis.__tourneSimHooks.groups=Object.fromEntries(TIER.map(t=>[t,[...groups[t].values()]]));
  }
  const server=fs.readFileSync(path.join(root,'backend/src/game/progression.js'),'utf8');
  const start=server.indexOf("  const chosenOffer = p.augmentOffer;");
  const end=server.indexOf('  if (grantAdded.length || grantReplaced.length)',start);
  if(start<0||end<0) throw Error('Server pick rules location');
  const source=server.slice(start,end).replace('const luck = rules.modifiers(p.augments).luck || 0;','const luck = [0,0.1,0.15,0.2,0.3][[0,2,4,6,9].indexOf(rules.synergyTier(p.augments,"gambler"))] || 0;');
  const choose=new Function('p','augment','rules','kit','pickRandomAugment','nextTierUp','V','Math','tutorialChoice','setAugments','gamblerRoll',source);
  const nextTierFn=t=>TIER[Math.min(3,TIER.indexOf(t)+1)];
  const gamblerRollFn=(offer)=>({tier:offer.tier||'silver',boostedTier:offer.tier==='transcendent'?'transcendent':nextTierFn(offer.tier||'silver'),boostChance:offer.tier==='transcendent'?0:(rules.AUGMENT_VALS.gamblerChoice.upChance[offer.tier||'silver']||0),bonusChance:offer.tier==='transcendent'?rules.AUGMENT_VALS.gamblerChoice.transcendentBonusChance:0});
  purchase=(p,offer,id,rng)=>{
    p.augmentOffer=offer;
    if(!offer.acquisitions[id]&&byId[id]&&!SIDE_EFFECTS.has(id)) {
      p.augments=p.augments.concat(id);
    } else {
      choose(p,id,rules,kit,pick,nextTierFn,rules.AUGMENT_VALS,Object.assign(Object.create(Math),{random:rng}),false,(pl,next)=>{pl.augments=next;},gamblerRollFn);
    }
    if(byId[id]?.learn) p.loadout=rules.learnedSkills(p.loadout,p.augments);
    if(id==='riskyGamble') p.extraPicks+=rules.AUGMENT_VALS.riskyGamble.bonusPicks;
    if(id==='bossSummonTicket') p.summoned+=rules.AUGMENT_VALS.bossSummonTicket.rewards;
    function pick(a,t,exclude) {
      const loadout=kit(a), blocked=exclude?[...exclude]:NONE;
      if(fast) return pickRegular(t,a.augments,loadout,rng,blocked,NONE,false,false);
      const cards=byTier[t].filter(c=>!blocked.includes(c.id)&&eligible(c,a.augments,loadout));
      return cards.length?cards[Math.floor(rng()*cards.length)].id:null;
    }
  };
}
function kit(p) {
  if(p.loadout!==p.cachedKit?.skills||p.spells!==p.cachedKit?.spells) p.cachedKit={skills:p.loadout,spells:p.spells};
  return p.cachedKit;
}
function rngFor(index, stream) {
  let state=(Math.imul(index+1,0x9e3779b1)^stream)>>>0;
  return ()=>{
    state=(state+0x6d2b79f5)>>>0;
    let x=Math.imul(state^(state>>>15),1|state);
    x^=x+Math.imul(x^(x>>>7),61|x);
    return ((x^(x>>>14))>>>0)/4294967296;
  };
}
function chooseWithTarget(offer,owned,target,rng) {
  const hits=[];
  for(const id of offer.options) if(byId[id]?.synergies.includes(target)&&!owns(owned)[id]) hits.push(id);
  return hits.length?hits[Math.floor(rng()*hits.length)]:null;
}
function fallback(offer,affinity,rng) {
  let best=0;
  let selected=[];
  for(const id of offer.options) {
    const ability=offer.acquisitions[id]||byId[id]?.learn;
    const score=ability?(affinity[ability]||0):0;
    if(score>best) {best=score;selected=[];}
    if(score===best) selected.push(id);
  }
  return selected[Math.floor(rng()*selected.length)];
}
function simulate(target,trial,metrics) {
  const rng=rngFor(trial,0x4fd28165), decision=rngFor(trial,0xb78ac155);
  const p={loadout:[],spells:[],augments:[],extraPicks:0,summoned:0};
  let pity,bossPity,fateUsed=false,bossDouble=false,turn=0;
  const affinity=metrics.affinity, firstAt=Array(11).fill(0);
  function pick(lv,boss=false,prism=false) {
    const gold=!boss&&!fateUsed&&p.augments.includes('fateScale');
    let offer=rules.rollOffer(p.augments,rng,kit(p),boss?bossPity:pity,lv,boss,gold,prism);
    if(!offer) throw Error('Offer is empty');
    if(!offer.skillOnly) {
      if(gold) fateUsed=true;
      if(boss) bossPity=rules.nextPity(bossPity,offer.tier);
      else pity=rules.nextPity(pity,offer.tier);
    }
    let choice=chooseWithTarget(offer,p.augments,target,decision);
    if(!choice&&!offer.skillOnly&&rerollOne) {
      const indices=offer.options.map((id,i)=>id!==rules.GAMBLER_HIDDEN_ID?i:-1).filter(i=>i>=0);
      if(indices.length) {
        const index=indices[Math.floor(decision()*indices.length)];
        offer=rules.rerollOffer(p.augments,offer,index,rng,kit(p))||offer;
        choice=chooseWithTarget(offer,p.augments,target,decision);
      }
    } else if(!choice&&!offer.skillOnly) {
      const limit=1+(p.augments.includes('dice')?rules.AUGMENT_VALS.dice.extra:0)+(rules.synergyTier(p.augments,'gambler')>=6?1:0);
      for(let pass=0;pass<limit&&!choice;pass++) {
        for(let index=0;index<offer.options.length&&!choice;index++) {
          if(offer.options[index]===rules.GAMBLER_HIDDEN_ID||offer.rerolled[index]) continue;
          const next=rules.rerollOffer(p.augments,offer,index,rng,kit(p));
          if(next) {offer=next;choice=chooseWithTarget(offer,p.augments,target,decision);}
        }
      }
    }
    purchase(p,offer,choice||fallback(offer,affinity,decision),rng);
    turn++;
    const n=counts(p.augments)[target];
    for(let g=1;g<=10&&g<=n;g++) if(!firstAt[g]) firstAt[g]=turn;
  }
  function extra(lv) {
    let safety=0;
    while(p.extraPicks||p.summoned) {
      if(++safety>12) throw Error('Reward loop');
      if(p.summoned){p.summoned--;pick(lv,true,true);}
      else{p.extraPicks--;pick(lv);}
    }
  }
  const record=i=>{metrics.hist[i][counts(p.augments)[target]]++;};
  const wave=schedule||{bossLevels:[9,14,END],end:END};
  for(let lv=1;lv<=wave.end;lv++) {
    pick(lv); extra(lv);
    if(lv===wave.bossLevels[0]) record(0);
    if(lv===wave.bossLevels[1]) record(1);
    if(wave.bossLevels.includes(lv)) {
      const double=!bossDouble&&p.augments.includes('bossOnePlusOne');
      if(double) bossDouble=true;
      for(let i=0;i<(double?2:1);i++) {pick(lv,true);extra(lv);}
    }
  }
  record(2);
  for(let i=1;i<=10;i++) if(firstAt[i]) metrics.time[i][firstAt[i]]++;
}
function run(job) {
  mode=job.mode;
  rerollOne=job.rerollOne||false;
  schedule=job.schedule;
  const hist=CHECK.map(()=>Array(65).fill(0));
  const time=Array.from({length:11},()=>Array(65).fill(0));
  const defs=byTier.silver.concat(...TIER.slice(1).map(t=>byTier[t])).filter(a=>a.synergies.includes(job.target));
  const affinity=Object.create(null);
  for(const a of defs) for(const ability of [].concat(a.requiresAll||a.requires||[])) {
    affinity[ability]=(affinity[ability]||0)+({silver:4,gold:3,prismatic:2,transcendent:1})[a.tier];
  }
  for(let trial=job.start;trial<job.start+job.size;trial++) simulate(job.target,trial,{hist,time,affinity});
  return {...job,hist,time};
}
if(isMainThread){
  const dir=path.dirname(__filename), jobMode=process.argv[2]||'full';
  const jobs=[];
  if(jobMode==='reference'){
    for(const target of ['crit','anomaly','summoner','dominator','gambler']) {
      jobs.push({target,mode:ON,fast:false,start:0,size:400},{target,mode:ON,fast:true,start:0,size:10000});
    }
  } else if(jobMode==='boss4') {
    const r=require(file);
    const checkpoints=[
      {type:'roadmap',bossLevels:[9,14,18],end:22},
      {type:'sameXP',bossLevels:[7988,29729,86191].map(r.levelForXp),end:r.levelForXp(178049)}
    ];
    console.log(JSON.stringify(checkpoints));
    for(const schedule of checkpoints) for(const target of IDS) jobs.push({target,mode:ON,fast:true,start:0,size:10000,rerollOne:true,schedule});
  } else if(jobMode==='pick') {
    const schedule={type:'target35',bossLevels:[9,16,24],end:33};
    for(const target of process.env.TARGETS.split(',')) jobs.push({target,mode:ON,fast:true,start:0,size:10000,rerollOne:true,schedule});
  } else if(jobMode==='target35') {
    const schedule={type:'target35',bossLevels:[9,16,24],end:33};
    for(const target of IDS) jobs.push({target,mode:ON,fast:true,start:0,size:10000,rerollOne:true,schedule});
  } else if(jobMode==='one-reroll') {
    for(const m of [ON,PROPOSAL]) for(const target of IDS) jobs.push({target,mode:m,fast:true,start:0,size:10000,rerollOne:true});
  } else {
    for(const m of [ON,OFF,PROPOSAL]) for(const target of IDS) jobs.push({target,mode:m,fast:true,start:0,size:10000});
  }
  const outDir=process.env.TOURNE_SIM_OUT||path.join(dir,'out');
  fs.mkdirSync(outDir,{recursive:true});
  const out=path.join(outDir,jobMode+'.jsonl');
  fs.writeFileSync(out,'');
  for(let i=0;i<Math.min(jobs.length,Number(process.env.TOURNE_SIM_WORKERS||6));i++){
    const worker=new Worker(__filename);
    worker.on('message',result=>{
      fs.appendFileSync(out,JSON.stringify(result)+'\n');
      const row=result.hist[2], n=result.size;
      console.log(result.mode,result.fast?'fast':'original',result.target,n,'6+',Math.round(row.slice(6).reduce((a,b)=>a+b,0)*1000/n)/10,'9+',Math.round(row.slice(9).reduce((a,b)=>a+b,0)*1000/n)/10);
      if(jobs.length) worker.postMessage(jobs.shift());else worker.terminate();
    });
    worker.on('error',e=>{console.error(e);process.exit(1);});
    worker.postMessage(jobs.shift());
  }
} else {
  let lastFast;
  parentPort.on('message',job=>{if(lastFast!==job.fast){initialize(job.fast);lastFast=job.fast;} parentPort.postMessage(run(job));});
}
