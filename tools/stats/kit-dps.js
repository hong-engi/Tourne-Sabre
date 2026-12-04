// PvE dummy DPS with the real client skill engine (frontend/src/skills.js) driving
// the real server arena. See docs/PVE_DPS_EXPERIMENT.md.
// node tools/stats/kit-dps.js [--seed N] [--builds N] [--policy acquire|random] [--solo] [--points 9:8,24:25] [--boss-levels 9,16,24] [--secs 30] [--json out.json]
require('./clientLoader');
const fs=require('fs'),path=require('path');
const args=process.argv.slice(2),opt=(k,d)=>{const i=args.indexOf('--'+k);return i>=0?args[i+1]:d;};
const SEED=Number(opt('seed',41077)),BUILDS=Number(opt('builds',80)),SECS=Number(opt('secs',30));
const POLICY=opt('policy','acquire');
// Boss kills before the 2nd/3rd/4th boss (docs/SYNERGY_THRESHOLD_HANDOFF.md): each adds one boss offer pick.
const BOSS_LEVELS=opt('boss-levels','9,16,24').split(',').map(Number);
const POINTS=opt('points','9:8,16:16,24:25,33:35,18:19,26:30').split(',').map(s=>{const [lv,n]=s.split(':').map(Number);return {lv,n};});
const lcg=seed=>()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/2**32);
const hash=(...xs)=>xs.join('|').split('').reduce((h,c)=>(Math.imul(h,31)+c.charCodeAt(0))>>>0,2166136261);
// Server and client code call Math.random directly (skillEcho, vitalSplit, scar jitter, ...).
// Reseeding it per measurement makes every run of the same seed identical.
let mathRng=lcg(1);Math.random=()=>mathRng();
let clock=0;
global.performance={now:()=>clock};

const r=require('../../frontend/src/gameRules');
const S=require('../../frontend/src/skills');
const C=require('../../frontend/src/skillCasts');
const {Player}=require('../../frontend/src/object');
const {EnemyArena}=require('../../backend/src/game/enemies');

// The client's attack-result handler, taken verbatim from frameUpdater.js.
const fuSrc=fs.readFileSync(path.resolve(__dirname,'../../frontend/src/frameUpdater.js'),'utf8');
const head='map.attackEnemies(me,result=>{',at=fuSrc.indexOf(head);
if(at<0)throw new Error('frameUpdater.js: attackEnemies callback not found');
let depth=1,i=at+head.length;
for(;i<fuSrc.length&&depth;i++){if(fuSrc[i]==='{')depth++;else if(fuSrc[i]==='}')depth--;}
const onResultBody=fuSrc.slice(at+head.length,i-1);
const noop=()=>{};
const deps={V:r.AUGMENT_VALS,modifiers:r.modifiers,applyBookResult:C.applyBookResult,chainRefund:S.chainRefund,executeRefund:S.executeRefund,
  addKills:S.addKills,addBloodiedBladeKills:S.addBloodiedBladeKills,noteBossKill:S.noteBossKill||noop,hitEffect:noop,addEffect:noop,gainXp:noop,showHeal:noop,
  map:{serverNow:()=>clock},performance:global.performance};
const onResult=new Function('deps','me','result','with(deps){'+onResultBody+'}');

const SERVER_SPELLS=['heal','barrier','ignite','exhaust','smite'];
const CODES=S.SLOTS.map(s=>s.code);
const STAND=90,WALK=300;

function measure(lv,augments,kit,tag){
  mathRng=lcg(hash(SEED,tag));
  clock=1000;
  const {hpmax}=r.stats(lv,augments);
  const me=new Player('sample',0,0);
  Object.assign(me,{id:'sample',lv,augments:augments.slice(),loadout:kit.skills.slice(),spells:kit.spells.slice(),hp:hpmax,hpmax,skills:S.createSkills(),mode:'pve'});
  const p={_id:'sample',id:'sample',mode:'pve',x:0,y:0,r:25,hp:hpmax,hpmax,lv,augments:me.augments,loadout:me.loadout,spells:me.spells,sw_angle:0,sw_r:me.sw_r,sw_w:me.sw_w,sw_h:me.sw_h};
  const a=new EnemyArena(lcg(hash(SEED,tag,'arena')));
  const reward=a.reward.bind(a);
  a.reward=id=>{const res=reward(id);if(res)res.drops??=[];return res;};
  a.nextSpawn=Infinity;a.startedAt=clock;a.seededMilestones=true;
  for(let k=1;k<10;k++)a.encounters.add(k);
  const DX=0,DY=-STAND;
  const e=a.spawn(p,'charger',clock,{x:DX,y:DY},1);e.hp=e.hpmax=1e8;e.tier='boss';
  const casts={},attackErrors={};let crits=0,hits=0,error=null,moveSum=0,spinSum=0,frames=0;
  const V=r.AUGMENT_VALS,mod0=r.modifiers(augments),ghostMove=r.SPELLS.find(x=>x.id==='ghost').movement;
  const dt=1/60,end=clock+SECS*1000;
  let nextTick=clock;
  try{
    while(clock<end){
      clock+=1000/60;
      C.setWorld(a.enemies.filter(x=>x.hp>0));
      const dx=DX-me.pos.x,dy=DY-me.pos.y,dist=Math.hypot(dx,dy)||1;
      me.skills.facing={x:dx/dist,y:dy/dist};
      if(dist>STAND+10&&!me.skills.dash){const step=Math.min(dist-STAND,WALK*dt);me.pos.x+=dx/dist*step;me.pos.y+=dy/dist*step;}
      me.speed.x=me.speed.y=0;
      for(const code of CODES){
        const id=S.activate(me,code,clock);
        if(!id)continue;
        casts[id]=(casts[id]||0)+1;
        if(SERVER_SPELLS.includes(id)){
          Object.assign(p,{x:me.pos.x,y:me.pos.y});
          if(id==='barrier'){
            const sp=r.SPELLS.find(s=>s.id==='barrier');p.shield=Math.round(p.hpmax*sp.amount);p.shieldUntil=clock+sp.duration;a.spellHooks(p,id,clock);
          }else a.castSpell(p,id,clock);
          a.takeSpellRefund&&a.takeSpellRefund(p.id);
        }
      }
      S.updateWeapon(me,clock,dt,clock);
      // Same factors as frameUpdater.js movement, minus slows and hazard forces.
      const mod=r.modifiers(me.augments),ghostOn=clock<(me.skills.spellUntil.ghost||0);
      const chrono=mod.synergy?.chronomancer>=9&&clock<(me.skills.synChronoUntil||0)?1.3:1;
      moveSum+=mod.movement*chrono*(me.skills.pursuitUntil>clock?(me.skills.pursuitMove||V.pursuit.movement):1)*(ghostOn?(mod.own.ghostRampage?V.ghostRampage.movement:ghostMove)*(mod.own.xD02?1+V.xD02.speed:1):1)*(me.skillSpeed??1);
      spinSum+=Math.abs(me.sw_speed||0)/(r.PLAYER_BASE.swSpeedDeg*Math.PI/180);frames++;
      me.skills.events.splice(0);
      me.swordPoses=me.swordPoses||[];
      for(const b of me.blades)me.swordPoses.push({blade:b.blade,skillState:b.skillState,thrustToken:b.thrustToken,thrustPhase:b.thrustPhase,dashPath:b.dashPath,turn:b.turn,phase:b.phase,
        x:b.x??me.pos.x,y:b.y??me.pos.y,sw_angle:b.sw_angle,sw_r:b.sw_r,sw_w:b.sw_w,sw_h:b.sw_h,vt:Math.round(clock)});
      Object.assign(p,{x:me.pos.x,y:me.pos.y,sw_angle:me.sw_angle,sw_r:me.sw_r,sw_w:me.sw_w,sw_h:me.sw_h,sw_speed:me.sw_speed,skillState:me.combatState,hp:p.hp});
      if(clock>=nextTick){
        nextTick+=50;
        a.step([p],clock);
        Object.assign(e,{x:DX,y:DY,vx:0,vy:0,pushVx:0,pushVy:0});
        const poses=me.swordPoses.splice(0),bursts=me.skills.bursts.splice(0);
        let res;
        // The live server answers a throwing attack with an error and keeps running,
        // so a thrown tick only loses that tick's hits.
        try{res=a.attack({...p,poses,bursts},clock);}
        catch(err){const k=String(err&&err.stack||err).split('\n').slice(0,2).join(' ').replace(/\/Users\/[^ ]*Tourne-Sabre\//g,'').replace(/\s+/g,' ');attackErrors[k]=(attackErrors[k]||0)+1;continue;}
        for(const h of res.hits||[]){hits++;if(h.crit)crits++;}
        onResult(deps,me,res);
      }
    }
  }catch(err){error=String(err&&err.stack||err).split('\n').slice(0,2).join(' ');}
  const lost=1e8-e.hp;
  const valid=!error&&Number.isFinite(e.hp)&&e.hp>0;
  return {dps:valid?lost/SECS:NaN,hp:e.hp,error,crits,hits,casts,attackErrors,moveStatic:mod0.movement,move:moveSum/(frames||1),spin:spinSum/(frames||1)};
}

function kitOf(k){return {skills:k.skills.slice(),spells:k.spells.slice()};}
// The real PvE pick sequence: Lv.1 start skill card, then offerCount(level) picks,
// each a uniform choice among the offered cards (acquisition cards add their ability).
function buildRun(run){
  const rng=lcg(hash(SEED,'build',run));
  const owned=[];let kit={skills:[],spells:[]},pity,lv=1;
  const kitAt={},snaps={};
  const want=new Map(POINTS.map(pt=>[pt.n,true]));
  const maxN=Math.max(...POINTS.map(pt=>pt.n));
  let guard=0;
  while(owned.length-1<maxN&&guard++<400){
    const bossesDone=BOSS_LEVELS.filter(b=>b<lv).length,levelDone=owned.length>=r.offerCount(lv)+bossesDone;
    const bossNow=levelDone&&BOSS_LEVELS.includes(lv)&&owned.length<r.offerCount(lv)+bossesDone+1;
    if(levelDone&&!bossNow&&lv<Math.max(...POINTS.map(pt=>pt.lv))){lv++;continue;}
    const o=r.rollOffer(owned,rng,kit,pity,lv,bossNow);
    const options=o?o.options.filter(id=>id!==r.GAMBLER_HIDDEN_ID):[];
    if(!options.length)break;
    const grants=options.filter(id=>id.startsWith(r.LEARN_PREFIX)||o.acquisitions[id]);
    const pool=POLICY==='acquire'&&grants.length?grants:options;
    const id=pool[Math.floor(rng()*pool.length)];
    const learn=id.startsWith(r.LEARN_PREFIX)?id.slice(r.LEARN_PREFIX.length):null,ability=learn||o.acquisitions[id];
    owned.push(id);
    if(ability){const next=r.acquireAbility(kit,owned,ability);if(next)kit=next;}
    if(!o.skillOnly&&!bossNow)pity=r.nextPity(pity,o.tier);
    kitAt[lv]=kit.skills.length+'+'+kit.spells.length;
    const n=owned.length-1;
    if(want.has(n)&&!snaps[n])snaps[n]={owned:owned.slice(),kit:kitOf(kit),lv};
  }
  return {snaps,kitAt,start:owned[0]};
}

const q=(xs,p)=>{const a=xs.filter(Number.isFinite).sort((x,y)=>x-y);return a.length?a[Math.min(a.length-1,Math.floor(a.length*p))]:NaN;};
const QS=[.25,.5,.65,.75,.9];
if(args.includes('--probe-move')){
  const lv=24;
  for(const a of r.AUGMENTS.filter(a=>/\{speed|이동 속도/.test(a.description||'')&&!a.id.startsWith(r.LEARN_PREFIX))){
    const need=[].concat(a.requiresAll||a.requires||[]),kit={skills:need.filter(id=>r.SKILLS.some(x=>x.id===id)),spells:need.filter(id=>r.SPELLS.some(x=>x.id===id))};
    const m=measure(lv,[a.id],kit,'probe|'+a.id);
    console.log(a.id.padEnd(16),'상시',m.moveStatic.toFixed(2),'평균',m.move.toFixed(3),m.error||'');
  }
  process.exit(0);
}
if(args.includes('--solo')){
  const lv=Number(opt('lv',10)),none=measure(lv,[],{skills:[],spells:[]},'solo|none');
  console.log(`Lv.${lv} 무증강 단독 장착 DPS (검만: ${none.dps.toFixed(2)})`);
  for(const d of r.SKILLS.concat(r.SPELLS)){
    const spell=r.SPELLS.includes(d),m=measure(lv,[],{skills:spell?[]:[d.id],spells:spell?[d.id]:[]},'solo|'+d.id);
    console.log(' ',d.id.padEnd(12),d.name.padEnd(8),Number.isFinite(m.dps)?m.dps.toFixed(2):'NaN',(m.dps/none.dps).toFixed(2),JSON.stringify(m.casts),m.error||'');
  }
  process.exit(0);
}
const rows=[],kitStats={};
const t0=Date.now();
for(let run=0;run<BUILDS;run++){
  const b=buildRun(run);
  for(const [lv,k] of Object.entries(b.kitAt)){(kitStats[lv]=kitStats[lv]||{})[k]=(kitStats[lv][k]||0)+1;}
  const cache={};
  const base=(lv,owned,kit,label)=>{const key=[lv,label,kit.skills.join('+'),kit.spells.join('+')].join('|');return cache[key]||(cache[key]=measure(lv,owned,kit,[run,key].join('|')));};
  for(const pt of POINTS){
    const s=b.snaps[pt.n];if(!s)continue;
    const kit=s.kit;
    const tag=[run,pt.lv,pt.n].join('|'),m=measure(pt.lv,s.owned,kit,tag);
    if(!Number.isFinite(m.hp)){
      let lo=0,hi=s.owned.length;
      while(hi-lo>1){const mid=(lo+hi)>>1;if(Number.isFinite(measure(pt.lv,s.owned.slice(0,mid),kit,tag).hp))lo=mid;else hi=mid;}
      m.culprit=s.owned[hi-1];
    }
    const same=base(pt.lv,[],kit,'same'),lv1=base(1,[],kit,'lv1'),start=base(1,[],{skills:kit.skills.length?[r.SKILLS.some(x=>x.id===b.start.slice(r.LEARN_PREFIX.length))?b.start.slice(r.LEARN_PREFIX.length):kit.skills[0]]:[],spells:[]},'start');
    rows.push({run,lv:pt.lv,n:pt.n,atLv:s.lv,kit,owned:s.owned,dps:m.dps,hp:m.hp,error:m.error,culprit:m.culprit,attackErrors:m.attackErrors,moveStatic:m.moveStatic,move:m.move,spin:m.spin,sameMove:same.move,sameSpin:same.spin,crits:m.crits,hits:m.hits,casts:m.casts,same:same.dps,lv1:lv1.dps,start:start.dps});
  }
}
const fmt=v=>Number.isFinite(v)?+v.toFixed(2):null;
console.log(`seed ${SEED} builds ${BUILDS} secs ${SECS} policy ${POLICY} (${((Date.now()-t0)/1000).toFixed(0)}s)`);
console.log('kit size by level (skills+spells):',JSON.stringify(Object.fromEntries(Object.entries(kitStats).filter(([lv])=>[2,4,6,8,10,12,18].includes(+lv)))));
for(const pt of POINTS){
  const g=rows.filter(x=>x.lv===pt.lv&&x.n===pt.n),ok=g.filter(x=>Number.isFinite(x.dps));
  const col=f=>QS.map(p=>fmt(q(ok.map(f),p)));
  console.log(`\nLv.${pt.lv} · 증강 ${pt.n}개 (시작 카드 제외, 보스 보상 포함): 유효 ${ok.length}/${g.length}`);
  console.log('  DPS            ',col(x=>x.dps).join(' / '));
  console.log('  동일 레벨 무증강 ',col(x=>x.same).join(' / '));
  console.log('  ÷동일 레벨       ',col(x=>x.dps/x.same).join(' / '));
  console.log('  ÷Lv.1 같은 키트  ',col(x=>x.dps/x.lv1).join(' / '));
  console.log('  ÷Lv.1 시작 스킬  ',col(x=>x.dps/x.start).join(' / '));
  console.log('  이동 속도 상시   ',col(x=>x.moveStatic).join(' / '));
  console.log('  이동 속도 평균   ',col(x=>x.move).join(' / '),' (동일 레벨 무증강 중앙값',fmt(q(ok.map(x=>x.sameMove),.5))+')');
  console.log('  검 회전 ÷기본    ',col(x=>x.spin).join(' / '),' (동일 레벨 무증강 중앙값',fmt(q(ok.map(x=>x.sameSpin),.5))+')');
  const kits={};ok.forEach(x=>{const k=x.kit.skills.length+'+'+x.kit.spells.length;kits[k]=(kits[k]||0)+1;});
  console.log('  키트 크기',JSON.stringify(kits));
  const lvs={};g.forEach(x=>lvs[x.atLv]=(lvs[x.atLv]||0)+1);console.log('  증강 수 도달 레벨',JSON.stringify(lvs));
  for(const x of g.filter(x=>!Number.isFinite(x.dps)))console.log('  제외 run',x.run,'hp',x.hp,x.culprit?'원인 증강 '+x.culprit:'',x.error||'',JSON.stringify(x.kit),x.owned.join(','));
  const errs={};let errBuilds=0;
  for(const x of ok){const ks=Object.keys(x.attackErrors||{});if(ks.length)errBuilds++;ks.forEach(k=>errs[k]=(errs[k]||0)+x.attackErrors[k]);}
  if(errBuilds)console.log('  공격 예외 발생 빌드',errBuilds,'(유효 표본에 포함, 예외 틱은 피해 없음)');
  Object.entries(errs).sort((a,b)=>b[1]-a[1]).forEach(([k,v])=>console.log('    ',v,'틱',k.slice(0,160)));
}
for(const pt of POINTS){
  const ok=rows.filter(x=>x.lv===pt.lv&&x.n===pt.n&&Number.isFinite(x.dps));
  const by={};
  ok.forEach(x=>x.kit.skills.concat(x.kit.spells).forEach(id=>{(by[id]=by[id]||[]).push(x);}));
  console.log(`\nLv.${pt.lv}·${pt.n} 능력별(보유 빌드) n / DPS 중앙값 / ÷동일 레벨 중앙값 / ÷Lv.1 같은 키트 중앙값`);
  Object.entries(by).sort((x,y)=>q(y[1].map(v=>v.dps),.5)-q(x[1].map(v=>v.dps),.5)).forEach(([id,xs])=>
    console.log('  ',id.padEnd(12),String(xs.length).padStart(3),fmt(q(xs.map(v=>v.dps),.5)),fmt(q(xs.map(v=>v.dps/v.same),.5)),fmt(q(xs.map(v=>v.dps/v.lv1),.5))));
}
const out=opt('json');
if(out)fs.writeFileSync(out,JSON.stringify(rows));
