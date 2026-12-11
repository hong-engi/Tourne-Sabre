// 실제 웨이브에서 스킬별 딜 비중을 잰다. 더미 대신 무대의 실제 적 생성을 쓰고, 봇이 가까운 적에게 다가가 검 길이 거리에서 옆으로 돌며 싸운다.
// node tools/stats/wave-share.js [--lv 10] [--secs 180] [--seeds 3] [--skills reverse,thrust] [--set giant.damageScale=2] [--dmg 0.4] [--probe]
require('./clientLoader');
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
// --set giant.damageScale=2,accel.damageScale=1.5: 스킬 정의 수치를 바꿔서 시험한다(파일은 안 바뀜).
for(const kv of (opt('set','')||'').split(',').filter(Boolean)){const [k,v]=kv.split('='),[id,key]=k.split('.'),d=r.SKILLS.find(x=>x.id===id);if(!d)throw new Error('no skill '+id);d[key]=+v;}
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
const LV=Number(opt('lv',10)),SEEDS=Number(opt('seeds',3)),WARM=Number(opt('warm',60));
const ONLY=opt('skills','');
// --dmg 0.4: 내 피해를 줄여 적이 남아돌게 한다. 적이 다 죽어 기다리는 시간이 길면 피해를 올려도 DPS가 안 늘어 비중이 낮게 잡힌다.
const DMG=Number(opt('dmg',1));
function run(kit,tag){
  mathRng=lcg(hash(SEED,tag));clock=1000;
  const {hpmax}=r.stats(LV,[]);
  const me=new Player('sample',0,0);
  Object.assign(me,{id:'sample',lv:LV,augments:[],loadout:kit.skills.slice(),spells:kit.spells.slice(),hp:hpmax,hpmax,skills:S.createSkills(),mode:'pve'});
  const p={_id:'sample',id:'sample',mode:'pve',x:0,y:0,r:25,hp:hpmax,hpmax,lv:LV,augments:me.augments,loadout:me.loadout,spells:me.spells,sw_angle:0,sw_r:me.sw_r,sw_w:me.sw_w,sw_h:me.sw_h};
  const a=new EnemyArena(lcg(hash(SEED,tag,'arena')));
  const reward=a.reward.bind(a);a.reward=id=>{const res=reward(id);if(res)res.drops??=[];return res;};
  const keys={};const dmg=a.damageEnemy.bind(a);let cur=null;
  a.damageEnemy=(e,amount,credit,info,...rest)=>{const f=info&&info.flags||{};cur=f.skill||(f.aug?'aug:'+f.aug:'')||(info&&info.blade)||f.blade||(info&&info.skill)||'';if(args.includes('--probe')){const k=String(info&&info.blade)+'|'+String(info&&info.skillSword)+'|'+String(info&&info.sword)+'|'+String(info&&info.thrust);keys[k]=(keys[k]||0)+1;}
    if(DMG!==1&&Number.isFinite(amount))amount=Math.max(1,Math.round(amount*DMG));
    const before=e.hp;const out=dmg(e,amount,credit,info,...rest);const lost=Math.max(0,before-Math.max(0,e.hp));if(lost>0&&clock>=warmEnd){const base=info&&info.blade==='main'&&!info.skillSword;const k=base?'base':'skill';tally[k]=(tally[k]||0)+lost;}return out;};
  const warmEnd=clock+WARM*1000;
  const tally={},dt=1/60,end=clock+(WARM+SECS)*1000,speed=WALK*r.modifiers([]).movement;
  let nextTick=clock,orbit=1,flip=clock+3000,error=null,kills=0;
  try{
    while(clock<end){
      clock+=1000/60;
      const live=a.enemies.filter(x=>x.hp>0&&!(x.spawnUntil>clock));
      C.setWorld(live);
      let t=null,best=1e18;for(const e of live){const d=(e.x-me.pos.x)**2+(e.y-me.pos.y)**2;if(d<best){best=d;t=e;}}
      if(clock>flip){orbit=-orbit;flip=clock+2000+Math.random()*3000;}
      if(t&&!me.skills.dash){
        const dx=t.x-me.pos.x,dy=t.y-me.pos.y,dist=Math.hypot(dx,dy)||1,ux=dx/dist,uy=dy/dist;
        me.skills.facing={x:ux,y:uy};
        // 검 길이 거리까지 다가간 뒤에는 적 둘레를 돈다. 너무 붙으면 뒤로 빠진다.
        const want=(me.sw_r||STAND)+(t.r||20)*.5,radial=dist>want+15?1:dist<want-25?-1:0;
        let mx=ux*radial+(-uy)*orbit*(radial?0.4:1),my=uy*radial+ux*orbit*(radial?0.4:1);const m=Math.hypot(mx,my)||1;
        me.pos.x+=mx/m*speed*dt;me.pos.y+=my/m*speed*dt;
      }
      me.speed.x=me.speed.y=0;
      for(const code of CODES){
        const id=S.activate(me,code,clock);if(!id)continue;
        if(SERVER_SPELLS.includes(id)){Object.assign(p,{x:me.pos.x,y:me.pos.y});if(id!=='barrier')a.castSpell(p,id,clock);a.takeSpellRefund&&a.takeSpellRefund(p.id);}
      }
      S.updateWeapon(me,clock,dt,clock);
      me.skills.events.splice(0);me.swordPoses=me.swordPoses||[];
      for(const b of me.blades)me.swordPoses.push({blade:b.blade,skillState:b.skillState,thrustToken:b.thrustToken,thrustPhase:b.thrustPhase,dashPath:b.dashPath,turn:b.turn,phase:b.phase,
        x:b.x??me.pos.x,y:b.y??me.pos.y,sw_angle:b.sw_angle,sw_r:b.sw_r,sw_w:b.sw_w,sw_h:b.sw_h,vt:Math.round(clock)});
      p.hp=p.hpmax;me.hp=me.hpmax;
      Object.assign(p,{x:me.pos.x,y:me.pos.y,sw_angle:me.sw_angle,sw_r:me.sw_r,sw_w:me.sw_w,sw_h:me.sw_h,sw_speed:me.sw_speed,skillState:me.combatState});
      if(clock>=nextTick){
        nextTick+=50;
        a.step([p],clock);
        const poses=me.swordPoses.splice(0),bursts=me.skills.bursts.splice(0);
        let res;try{res=a.attack({...p,poses,bursts},clock);}catch(err){continue;}
        for(const h of res.hits||[])if(h.killed)kills++;
        onResult(deps,me,res);
      }
    }
  }catch(err){error=String(err&&err.stack||err).split('\n').slice(0,2).join(' ');}
  return {tally,error,kills,keys};
}
const total=t=>Object.values(t).reduce((s,v)=>s+v,0);
if(args.includes('--probe')){
  for(const id of (ONLY||'reverse,thrust,turret').split(',')){const m=run({skills:[id],spells:[]},'probe|'+id);console.log(id,m.error||'',JSON.stringify(Object.fromEntries(Object.entries(m.tally).map(([k,v])=>[k,Math.round(v)]))));console.log(JSON.stringify(m.keys).slice(0,600));}
  process.exit(0);
}

// 검 기본 회전(blade main, 스킬 상태 아님)과 나머지(스킬 검·소환 검·스킬 장판)를 나눠 스킬 비중을 낸다.
const out=[];
let b0=0;for(let s=0;s<SEEDS;s++){const m=run({skills:[],spells:[]},'wave|none|'+s);b0+=(m.tally.base||0)+(m.tally.skill||0);}
const baseDps=b0/(SECS*SEEDS);console.log('검만 DPS',baseDps.toFixed(1),'(한계 비중 = 1 - 검만 DPS / 장착 DPS)');
for(const d of r.SKILLS.filter(d=>!ONLY||ONLY.split(',').includes(d.id))){
  let base=0,skill=0,kills=0,errs=[];
  for(let s=0;s<SEEDS;s++){const m=run({skills:[d.id],spells:[]},'wave|'+d.id+'|'+s);base+=m.tally.base||0;skill+=m.tally.skill||0;kills+=m.kills;if(m.error)errs.push(m.error);}
  const dps=(base+skill)/(SECS*SEEDS);out.push({id:d.id,name:d.name,share:skill/((base+skill)||1),marginal:1-baseDps/dps,dps:(base+skill)/(SECS*SEEDS),kills:kills/SEEDS,error:errs[0]||null});
  console.log(d.id.padEnd(12),d.name.padEnd(8),(100*skill/((base+skill)||1)).toFixed(0).padStart(3)+'%','한계',(100*(1-baseDps/dps)).toFixed(0).padStart(3)+'%','DPS',dps.toFixed(1),'처치',(kills/SEEDS).toFixed(0),errs[0]||'');
}
const jsonOut=opt('json',null);if(jsonOut)fs.writeFileSync(jsonOut,JSON.stringify({lv:LV,secs:SECS,warm:WARM,seeds:SEEDS,seed:SEED,baseDps,rows:out},null,1));
