const r=require('../../frontend/src/gameRules');
const {EnemyArena}=require('../../backend/src/game/enemies');
let seed=41077;
const rng=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/2**32);
function measure(lv,augments,loadout,spells){
  const {hpmax}=r.stats(lv,augments);
  const p={_id:'sample',x:0,y:0,r:25,hp:hpmax,hpmax,lv,augments,loadout,spells,sw_angle:0,sw_r:65,sw_w:40,sw_h:100};
  const a=new EnemyArena(rng);
  const reward=a.reward.bind(a);
  a.reward=id=>{const result=reward(id);if(result)result.drops??=[];return result;};
  a.nextSpawn=Infinity;
  a.startedAt=1000;
  a.seededMilestones=true;
  for(let i=1;i<10;i++) a.encounters.add(i);
  const e=a.spawn(p,'charger',1000,{x:0,y:-90},1); e.hp=e.hpmax=1e8;e.tier='boss';
  const next={};
  let crits=0,skillHits=0;
  for(let t=0;t<30000;t+=50){
    const now=1000+t;
    a.step([p],now);
    Object.assign(e,{x:0,y:-90,vx:0,vy:0,pushVx:0,pushVy:0});
    p.sw_angle=t*Math.PI/1000;
    const bursts=[];
    for(const id of loadout){
      if(now<(next[id]||0))continue;
      const d=r.SKILLS.find(x=>x.id===id);
      next[id]=now+d.cooldown;
      bursts.push(id==='slam'?{kind:'slam',x:0,y:0}:{kind:'cast',id,x:0,y:-90,dx:0,dy:-1});
    }
    for(const id of spells){
      if(now<(next[id]||0))continue;
      next[id]=now+r.SPELLS.find(x=>x.id===id).cooldown;
      a.castSpell(p,id,now);
    }
    for(const h of a.attack({...p,bursts},now).hits){
      if(h.crit)crits++;
      if(h.skill||h.burst)skillHits++;
    }
  }
  return [Number.isFinite(e.hp)&&e.hp>0?(1e8-e.hp)/30:NaN,crits,skillHits];
}
const targets=new Map([[19,18],[30,26]]);
const results=new Map([...targets.keys()].map(n=>[n,[]]));
for(let run=0;run<80;run++){
  const owned=[],skills=run%2?['slam','crossScar']:['slam','boomerang'],spells=run%2?['smite']:['ignite'];
  let pity,lv=2;
  for(let n=1;n<=36;n++){
    const o=r.rollOffer(owned,rng,{skills,spells},pity,lv++);
    const options=o?.options.filter(id=>id!==r.GAMBLER_HIDDEN_ID&&!id.startsWith(r.LEARN_PREFIX)&&!o.acquisitions[id])||[];
    if(!options.length)continue;
    owned.push(options[Math.floor(rng()*options.length)]);
    pity=r.nextPity(pity,o.tier);
    const at=targets.get(owned.length);
    if(!at)continue;
    const m=measure(at,owned,skills,spells),same=measure(at,[],skills,spells),base=measure(1,[],skills,spells);
    results.get(owned.length).push([m[0],same[0],m[0]/same[0],m[0]/base[0],m[1],m[2]]);
  }
}
for(const [n,rows] of results) console.log(n,rows.length,rows.filter(v=>Number.isFinite(v[0])).length,rows[0].map((_,i)=>{const a=rows.filter(v=>Number.isFinite(v[0])).map(v=>v[i]).sort((a,b)=>a-b);return [.25,.5,.65,.75,.9].map(q=>+a[Math.floor(a.length*q)].toFixed(2));}));
