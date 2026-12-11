// Enemy lab: one private EnemyArena per enemy type, separate from the real
// arena, so the bestiary page can show every enemy moving and attacking with
// the actual server AI. A dummy player circles the enemy; it never dies, and
// it can optionally swing its sword so reactions (shields, cores, parts)
// show up. Nothing here touches the database.
const fs=require('fs');
const path=require('path');
const {EnemyArena,TYPES}=require('./enemies');
const {SPECS,themeOf}=require('./bestiary');
const {ELITE_SPECS}=require('./bossElites');
const rules=require('../../../frontend/src/gameRules');

const MAX_STEP_MS=150,IDLE_DROP_MS=60000;
// Sword pose of the dummy, matching the player's default blade.
const SWORD={sw_r:65,sw_w:40,sw_h:100};
// Classic spells whose effect lives in the arena (heal/barrier are client-side in the codex).
const SERVER_SPELLS=new Set(['ignite','exhaust','heal']);
const codexIds=()=>new Set([...rules.SKILLS,...rules.SPELLS,...rules.AUGMENTS].map(x=>x.id));
const num=(v,lo,hi,d)=>Number.isFinite(Number(v))?Math.max(lo,Math.min(hi,Number(v))):d;
const cleanSession=s=>typeof s==='string'&&s.trim()?s.trim().slice(0,64):'';
const simKey=(base,session)=>{const sid=cleanSession(session);return sid?`${sid}:${base}`:base;};
// Codex training setup, sanitised: kit, augments and the trigger situation.
function cleanSetup(setup={}) {
  const augIds=new Set(rules.AUGMENTS.map(a=>a.id));
  return {
    loadout:rules.validSkills(setup.loadout),spells:rules.validSpells(setup.spells),
    augments:(Array.isArray(setup.augments)?setup.augments:[]).filter(id=>augIds.has(id)).slice(0,12),
    lv:Math.round(num(setup.lv,1,30,10)),hpmax:Math.round(num(setup.hpmax,30,400,150)),
    pack:Math.round(num(setup.pack,1,8,4)),enemyHp:num(setup.enemyHp,.05,1,1),
    boss:!!setup.boss,lowBoss:!!setup.lowBoss,far:!!setup.far,frozen:!!setup.frozen,shooters:!!setup.shooters,variants:!!setup.variants,
  };
}

const variantsModule=require('./variants');
const LAB_VARIANTS=new Set(['big',...variantsModule.KINDS]);
const labVariant=v=>v==null?undefined:LAB_VARIANTS.has(v)?v:'';

class EnemyLab {
  constructor({random=Math.random}={}) {this.random=random;this.sims=new Map();}
  types() {
    const sources=ENEMY_SPEC_FILES.map(file=>fs.readFileSync(file,'utf8'));
    return Object.keys(TYPES).filter(type=>TYPES[type].tier!=='part').map(type=>enemyStats(type,sources));
  }
  reset(type,now=Date.now(),session='',variant='') {
    if (!TYPES[type]) throw new Error(`unknown enemy type ${type}`);
    const arena=new EnemyArena(this.random);
    arena.noCooldown=true;
    // Only the chosen enemy: no random spawns, no elite/boss encounters.
    arena.nextSpawn=Infinity;arena.startedAt=now;arena.lastTime=now;
    for (let l=1;l<=200;l++) arena.encounters.add(l);
    // A normal or elite of the forge theme fights among its iron pillars (a new arena per subject clears this).
    if (TYPES[type].tier!=='boss'&&themeOf(type)==='forge') arena.stageThemeOverride='forge';
    const dummy={_id:'lab-dummy',name:'dummy',x:0,y:0,r:25,hp:100,hpmax:100,lv:5,augments:[],sw_angle:0,...SWORD};
    const sim={type,arena,dummy,clock:now,last:now,seen:now,angle:0,hits:0,damage:0,variant:labVariant(variant)||''};
    this.sims.set(simKey(type,session),sim);
    this.spawnSubject(sim,now);
    return sim;
  }
  spawnSubject(sim,now) {
    const before=new Set(sim.arena.enemies);
    this.spawnSubjectBodies(sim,now);
    if (!sim.variant) return;
    for (const e of sim.arena.enemies) if (!before.has(e)&&e.type===sim.type) {
      if (sim.variant==='big') sim.arena.makeBig(e,1);
      else sim.arena.applyVariant(e,sim.variant,now);
    }
  }
  spawnSubjectBodies(sim,now) {
    const tier=TYPES[sim.type].tier,d=tier==='boss'?330:260;
    if (sim.type==='stalker') {
      for (let i=0;i<3;i++) sim.arena.spawn(sim.dummy,'stalker',now,{x:d+i*28,y:-70+i*38});
      return;
    }
    if (sim.type==='mender') {
      sim.arena.spawn(sim.dummy,'mender',now,{x:d+90,y:-40});
      const ally1=sim.arena.spawn(sim.dummy,'shellback',now,{x:d-90,y:20});
      ally1.hp=Math.max(1,Math.round(ally1.hpmax*.45));
      const ally2=sim.arena.spawn(sim.dummy,'lancer',now,{x:d-20,y:-110});
      ally2.hp=Math.max(1,Math.round(ally2.hpmax*.55));
      return;
    }
    if (sim.type==='banner') {
      sim.arena.spawn(sim.dummy,'banner',now,{x:d+70,y:-40});
      sim.arena.spawn(sim.dummy,'shellback',now,{x:d-50,y:-20});
      sim.arena.spawn(sim.dummy,'spitter',now,{x:d+10,y:85});
      return;
    }
    const enemy=sim.arena.spawn(sim.dummy,sim.type,now,{x:d,y:-40});
    if(tier==='boss')sim.arena.bossRing=sim.arena.makeBossRing(sim.dummy,enemy,now);
  }
  // Advance a type's simulation to `now` (bounded steps) and return its state.
  step(type,now=Date.now(),{attack=false,move=true,session='',variant}={}) {
    let sim=this.sims.get(simKey(type,session));
    variant=labVariant(variant);
    if (!sim||(variant!=null&&sim.variant!==variant)) sim=this.reset(type,now,session,variant);
    const {arena,dummy}=sim;
    sim.seen=now;
    // A tab that stopped polling resumes from now instead of replaying.
    if (now-sim.clock>1500) sim.clock=now-100;
    let t=sim.clock;
    const target=Math.min(now,t+1500);
    const killHits=[];
    while (t<target) {
      const dt=Math.min(33,target-t);t+=dt;
      if (move) {
        // Walk a slow circle so aimed attacks have to lead or miss.
        sim.angle+=dt/1000*.45;
        const R=TYPES[type].tier==='boss'?170:120;
        const nx=Math.cos(sim.angle)*R,ny=Math.sin(sim.angle)*R*.7;
        dummy.vx=(nx-dummy.x)/(dt/1000);dummy.vy=(ny-dummy.y)/(dt/1000);dummy.x=nx;dummy.y=ny;
      } else {dummy.vx=0;dummy.vy=0;}
      const prev=dummy.sw_angle;dummy.sw_angle+=dt/1000*3.1;
      dummy.hp=dummy.hpmax;
      arena.startedAt=t;// stay at threat 1
      const events=arena.step([dummy],t);
      for (const e of events) {sim.hits++;sim.damage+=e.amount;}
      if (attack) {
        const poses=[];for (let k=1;k<=4;k++) poses.push({sw_angle:prev+(dummy.sw_angle-prev)*k/4,...SWORD});
        arena.lastAttack.delete(String(dummy._id));
        for(const hit of arena.attack({...dummy,poses},t).hits)if(hit.killed)killHits.push(hit);
      }
      // Bring the subject back when it dies so the page never goes empty.
      this.respawn(sim,t);
    }
    sim.clock=t;
    for (const [key,other] of this.sims) if (now-other.seen>IDLE_DROP_MS) this.sims.delete(key);
    const state=arena.state(t);
    return {...state,t,type,dummy:{x:dummy.x,y:dummy.y,vx:dummy.vx||0,vy:dummy.vy||0,r:dummy.r,sw_angle:dummy.sw_angle,...SWORD,debuffs:arena.playerDebuffs(dummy,t)},hits:sim.hits,damage:sim.damage,killHits};
  }
  // Playable lab step: the user directly controls the knight and fights the spawned enemy.
  stepPlay(type,now=Date.now(),input={}) {
    let sim=this.sims.get(simKey(type,input.session));
    const variant=labVariant(input.variant);
    if (!sim||(variant!=null&&sim.variant!==variant)) sim=this.reset(type,now,input.session,variant);
    return this.play(sim,now,input);
  }
  // Skill/spell/augment codex: a private training ground where the knight
  // carries the chosen kit and augments, against a respawning pack set up so
  // the effect's trigger (kills, low health, getting hit, a boss…) happens.
  codexReset(id,setup={},now=Date.now(),session='') {
    if (id!=='__player__'&&!codexIds().has(id)) throw new Error(`unknown codex id ${id}`);
    const clean=cleanSetup(setup);
    const arena=new EnemyArena(this.random);
    arena.noCooldown=true;
    arena.nextSpawn=Infinity;arena.startedAt=now;arena.lastTime=now;
    for (let l=1;l<=200;l++) arena.encounters.add(l);
    const dummy={_id:'lab-dummy',name:'dummy',x:0,y:0,r:25,hp:clean.hpmax,hpmax:clean.hpmax,lv:clean.lv,
      loadout:clean.loadout,spells:clean.spells,augments:clean.augments,sw_angle:0,...SWORD};
    const sim={type:`codex:${id}`,codex:clean,setupKey:JSON.stringify(clean),arena,dummy,clock:now,last:now,seen:now,angle:0,hits:0,damage:0};
    this.sims.set(simKey(sim.type,session),sim);
    this.spawnPack(sim,now);
    return sim;
  }
  codexStep(id,now=Date.now(),input={}) {
    const key=`codex:${id}`;
    let sim=this.sims.get(simKey(key,input.session));
    if (!sim||(input.setup&&JSON.stringify(cleanSetup(input.setup))!==sim.setupKey)) sim=this.codexReset(id,input.setup||{},now,input.session);
    return this.play(sim,now,input);
  }
  spawnPack(sim,now,only=null) {
    const {pack,enemyHp,boss,lowBoss,far,frozen,shooters,variants}=sim.codex;
    const featuredVariants=['fire','frost','rift','toxic'];
    const slots=[];
    for (let i=0;i<pack;i++) {
      const a=-Math.PI/2+(i-(pack-1)/2)*.62,d=far&&i%2===1?520:230+(i%3)*45;
      slots.push({slot:i,type:shooters&&i%2===0?'lantern':i%3===2?'charger':'spinner',x:Math.cos(a)*d,y:Math.sin(a)*d});
    }
    if (boss) slots.push({slot:pack,type:'swordsaint',x:0,y:-380,boss:true});
    for (const s of slots) {
      if (only&&!only.has(s.slot)) continue;
      const e=sim.arena.spawn(sim.dummy,s.type,now,{x:sim.dummy.x+s.x,y:sim.dummy.y+s.y});
      if (!e) continue;
      e.labSlot=s.slot;
      if (variants&&!s.boss&&s.slot<featuredVariants.length) sim.arena.applyVariant(e,featuredVariants[s.slot],now);
      if (enemyHp<1&&(!s.boss||lowBoss)) e.hp=Math.max(1,Math.round(e.hpmax*enemyHp));
      if (frozen) e.labHome={x:e.x,y:e.y};
    }
  }
  missing(sim) {
    if (!sim.codex) return sim.arena.enemies.some(e=>e.type===sim.type&&e.hp>0)?null:'all';
    const alive=new Set(sim.arena.enemies.filter(e=>e.hp>0&&e.labSlot!=null).map(e=>e.labSlot));
    const want=sim.codex.pack+(sim.codex.boss?1:0),gone=new Set();
    for (let i=0;i<want;i++) if (!alive.has(i)) gone.add(i);
    return gone.size?gone:null;
  }
  respawn(sim,t) {
    const gone=this.missing(sim);
    if (!gone) {sim.respawnAt=0;return;}
    if (!sim.respawnAt) {sim.respawnAt=t+(sim.codex?900:1200);return;}
    if (t<sim.respawnAt) return;
    sim.respawnAt=0;
    if (sim.codex) {sim.arena.enemies=sim.arena.enemies.filter(e=>e.hp>0);this.spawnPack(sim,t,gone);return;}
    sim.arena.enemies=[];sim.arena.hazards=[];sim.arena.projectiles=[];sim.arena.bossRing=null;this.spawnSubject(sim,t);
  }
  play(sim,now,input={}) {
    const {arena,dummy}=sim;
    sim.seen=now;
    if (now-sim.clock>1500) sim.clock=now-100;
    // Lab arenas are PvE-sized: keep the dummy inside the same walls as its enemies.
    const edge=rules.worldLimit(arena.mode)-25;
    if (Number.isFinite(input.x)) dummy.x=Math.max(-edge,Math.min(edge,input.x));
    if (Number.isFinite(input.y)) dummy.y=Math.max(-edge,Math.min(edge,input.y));
    if (Number.isFinite(input.vx)) dummy.vx=input.vx;
    if (Number.isFinite(input.vy)) dummy.vy=input.vy;
    if (Number.isFinite(input.sw_angle)) dummy.sw_angle=input.sw_angle;
    if (Number.isFinite(input.sw_r)) dummy.sw_r=input.sw_r;
    if (Number.isFinite(input.sw_w)) dummy.sw_w=input.sw_w;
    if (Number.isFinite(input.sw_h)) dummy.sw_h=input.sw_h;
    dummy.skillState=input.skillState||{};
    if (sim.codex) {
      if (Number.isFinite(input.lv)) dummy.lv=Math.max(1,Math.min(60,Math.round(input.lv)));
      dummy.shield=input.shield>0?input.shield:0;
      dummy.shieldUntil=dummy.shield>0?now+5000:0;
    }
    // The codex keeps the client's health so low-health augments can fire.
    dummy.hp=sim.codex&&Number.isFinite(input.hp)?Math.max(1,Math.min(dummy.hpmax,input.hp)):dummy.hpmax;
    let t=sim.clock,damageTaken=0,impactDamageTaken=0,brinkUntil=0;
    const corrections=[];
    const target=Math.min(now,t+1500);
    if (sim.codex) for (const id of Array.isArray(input.spellCasts)?input.spellCasts.slice(0,4):[])
      if (SERVER_SPELLS.has(id)&&dummy.spells.includes(id)) arena.castSpell(dummy,id,t);
    while (t<target) {
      const dt=Math.min(33,target-t);t+=dt;
      arena.startedAt=t;// stay at threat 1
      const events=arena.step([dummy],t);
      if (arena.playerCorrections.length) corrections.push(...arena.playerCorrections);
      for (const e of events) {
        sim.hits++;sim.damage+=e.amount;damageTaken+=e.amount;
        if (e.amount>0&&!(e.source&&String(e.source).endsWith(':bleed'))) impactDamageTaken+=e.amount;
        if (e.brinkUntil) brinkUntil=e.brinkUntil;
      }
      for (const e of arena.enemies) if (e.labHome) {e.x=e.labHome.x;e.y=e.labHome.y;e.vx=0;e.vy=0;}
      this.respawn(sim,t);
    }
    const poses=Array.isArray(input.poses)?input.poses:[];
    const bursts=Array.isArray(input.bursts)?input.bursts:[];
    let attackResult={hits:[],xp:0};
    if (poses.length||bursts.length) {
      arena.lastAttack.delete(String(dummy._id));
      attackResult=arena.attack({...dummy,poses,bursts},t);
      this.respawn(sim,t);
    }
    sim.clock=t;
    for (const [key,other] of this.sims) if (now-other.seen>IDLE_DROP_MS) this.sims.delete(key);
    const state=arena.state(t);
    const {hits:attackHits=[],...attack}=attackResult;
    return {...state,t,type:sim.type,dummy:{x:dummy.x,y:dummy.y,vx:dummy.vx||0,vy:dummy.vy||0,r:dummy.r,sw_angle:dummy.sw_angle,sw_r:dummy.sw_r,sw_w:dummy.sw_w,sw_h:dummy.sw_h,poisoned:(dummy.poisonUntil||0)>t,debuffs:arena.playerDebuffs(dummy,t)},
      hits:sim.hits,damage:sim.damage,damageTaken,bleedOnly:damageTaken>0&&impactDamageTaken===0,brinkMs:Math.max(0,brinkUntil-t),corrections,attackHits,attack};
  }
}

// Notes the user writes per enemy, kept in the repository so later work can
// read them (ENEMY_NOTES.json at the repo root).
const NOTES_FILE=process.env.ENEMY_NOTES_FILE||path.join(__dirname,'../../../ENEMY_NOTES.json');
const STATUSES=['note','todo','done'];
function readNotes(file=NOTES_FILE) {
  try {return JSON.parse(fs.readFileSync(file,'utf8'));} catch (err) {return {};}
}
function writeNote(type,{text='',status='note'}={},file=NOTES_FILE,now=new Date()) {
  // Keys are enemy types, or `variant:<id>` for a 변칙 개체 note (variants share their base type).
  const variantKey=/^variant:(.+)$/.exec(type);
  if (variantKey?!LAB_VARIANTS.has(variantKey[1]):!TYPES[type]) throw new Error(`unknown enemy type ${type}`);
  const notes=readNotes(file);
  const clean=String(text).slice(0,20000);
  if (!clean.trim()) delete notes[type];
  else notes[type]={text:clean,status:STATUSES.includes(status)?status:'note',updatedAt:now.toISOString()};
  const sorted=Object.fromEntries(Object.keys(notes).sort().map(k=>[k,notes[k]]));
  fs.writeFileSync(file,JSON.stringify(sorted,null,2)+'\n');
  return notes[type]||null;
}
// Skill/spell/augment feedback, shared with tools/feedback (same file and
// shape: {id: {text, at}}; an older entry's verdict is kept).
const FEEDBACK_FILE=process.env.SKILL_FEEDBACK_FILE||path.join(__dirname,'../../../tools/feedback/feedback.json');
function readFeedback(file=FEEDBACK_FILE) {
  try {return JSON.parse(fs.readFileSync(file,'utf8'));} catch (err) {return {};}
}
function writeFeedback(id,{text=''}={},file=FEEDBACK_FILE,now=new Date()) {
  if (!codexIds().has(id)) throw new Error(`unknown codex id ${id}`);
  const all=readFeedback(file),prev=all[id]||{};
  const clean=String(text).slice(0,20000).trim();
  if (!clean&&!prev.verdict) delete all[id];
  else all[id]={text:clean,...(prev.verdict?{verdict:prev.verdict}:{}),at:now.toISOString()};
  fs.mkdirSync(path.dirname(file),{recursive:true});
  fs.writeFileSync(file,JSON.stringify(all,null,1));
  return all[id]||null;
}
// New-content ideas jotted from any Lab tab (LAB_IDEAS.json at the repo root).
const IDEAS_FILE=process.env.LAB_IDEAS_FILE||path.join(__dirname,'../../../LAB_IDEAS.json');
const IDEA_TABS=['enemy','player','skill','spell','augment'];
function readIdeas(file=IDEAS_FILE) {
  try {const v=JSON.parse(fs.readFileSync(file,'utf8'));return Array.isArray(v)?v:[];} catch (err) {return [];}
}
function addIdea({tab,text=''}={},file=IDEAS_FILE,now=new Date()) {
  if (!IDEA_TABS.includes(tab)) throw new Error(`unknown tab ${tab}`);
  const clean=String(text).slice(0,20000).trim();
  if (!clean) throw new Error('empty idea');
  const all=readIdeas(file),idea={tab,text:clean,at:now.toISOString()};
  all.push(idea);
  fs.writeFileSync(file,JSON.stringify(all,null,2)+'\n');
  return idea;
}
// Augment drafts reviewed in the Lab's 증강 아이디어 tab (AUGMENT_IDEAS.json).
const AUGMENT_IDEAS_FILE=process.env.AUGMENT_IDEAS_FILE||path.join(__dirname,'../../../AUGMENT_IDEAS.json');
const AUGMENT_IDEA_FIELDS={effect:null,feedback:null,tier:['','silver','gold','prismatic','transcendent'],status:['review','apply','hold']};
function readAugmentIdeas(file=AUGMENT_IDEAS_FILE) {
  try {return JSON.parse(fs.readFileSync(file,'utf8'));} catch (err) {if (err.code==='ENOENT') return [];throw err;}
}
function writeAugmentIdea(id,patch={},file=AUGMENT_IDEAS_FILE,now=new Date()) {
  const all=readAugmentIdeas(file),idea=all.find(i=>i.id===id);
  if (!idea) throw new Error(`unknown augment idea ${id}`);
  if (patch.reviewed!==undefined) {
    if (typeof patch.reviewed!=='boolean') throw new Error('reviewed must be a boolean');
    idea.reviewed=patch.reviewed;
  }
  for (const [key,allowed] of Object.entries(AUGMENT_IDEA_FIELDS)) {
    if (patch[key]===undefined) continue;
    const value=String(patch[key]).slice(0,20000);
    if (allowed&&!allowed.includes(value)) throw new Error(`bad ${key} ${value}`);
    if (key==='effect'&&!value.trim()) throw new Error('empty effect');
    idea[key]=value;
  }
  idea.updatedAt=now.toISOString();
  fs.writeFileSync(file,JSON.stringify(all,null,2)+'\n');
  return idea;
}
function deleteAugmentIdeas(ids,file=AUGMENT_IDEAS_FILE) {
  if (!Array.isArray(ids)||!ids.length) throw new Error('no augment ideas to delete');
  const gone=new Set(ids),all=readAugmentIdeas(file),kept=all.filter(i=>!gone.has(i.id));
  const removed=all.map((idea,index)=>({index,idea})).filter(r=>gone.has(r.idea.id));
  fs.writeFileSync(file,JSON.stringify(kept,null,2)+'\n');
  return {deleted:removed.length,removed};
}
// Undo of a delete: entries go back to the positions deleteAugmentIdeas reported.
function restoreAugmentIdeas(removed,file=AUGMENT_IDEAS_FILE) {
  if (!Array.isArray(removed)||!removed.length||!removed.every(r=>r&&Number.isInteger(r.index)&&r.idea&&typeof r.idea.id==='string')) throw new Error('nothing to restore');
  const all=readAugmentIdeas(file),have=new Set(all.map(i=>i.id));
  let restored=0;
  for (const {index,idea} of [...removed].sort((a,b)=>a.index-b.index)) {
    if (have.has(idea.id)) continue;
    all.splice(index,0,idea);have.add(idea.id);restored++;
  }
  fs.writeFileSync(file,JSON.stringify(all,null,2)+'\n');
  return {restored};
}
const DESCRIPTION_FILES=[path.join(__dirname,'../../../frontend/src/gameRules.js'),path.join(__dirname,'../../../frontend/src/skillBook.js')];
const ENEMY_NAMES_FILE=path.join(__dirname,'../../../frontend/src/enemyNames.js');
const ENTRY_BLOCKS={
  skill:/\bconst (?:NEW_)?SKILLS\s*=\s*(?=\[)/g,
  spell:/\bconst (?:NEW_)?SPELLS\s*=\s*(?=\[)/g,
  augment:/\b(?:const (?:AUGMENTS|EXCLUSIVE|COMBOS|COMMONS|MOVED|TRANSCENDENT)\s*=\s*(?=\[)|AUGMENTS\.push(?=\(\s*\{))/g,
};
function matchClose(src,open) {
  let depth=0,quote=null;
  for (let i=open;i<src.length;i++) {
    const c=src[i];
    if (quote) {if (c==='\\') i++;else if (c===quote) quote=null;continue;}
    if (c==='/'&&src[i+1]==='/') {const next=src.indexOf('\n',i+2);i=next<0?src.length:next;continue;}
    if (c==='/'&&src[i+1]==='*') {const next=src.indexOf('*/',i+2);i=next<0?src.length:next+1;continue;}
    if (c==="'"||c==='"'||c==='`') quote=c;
    else if (c==='{'||c==='('||c==='[') depth++;
    else if ((c==='}'||c===')'||c===']')&&--depth===0) return i+1;
  }
  return src.length;
}
function findEntry(id,{section,name},files) {
  if (!/^[A-Za-z0-9_]+$/.test(id)) throw new Error(`bad id ${id}`);
  if (section&&!Object.hasOwn(ENTRY_BLOCKS,section)) throw new Error(`unknown codex section ${section}`);
  const heads=[new RegExp(`\\{\\s*id\\s*:\\s*'${id}'`,'g'),new RegExp(`\\b(U|T|Cx)\\(\\s*'${id}'`,'g')];
  if (/^x[A-Z]\d\d$/.test(id)) heads.push(new RegExp(`\\b(X)\\(\\s*'${id.slice(1)}'`,'g'));
  const combo=/^combo(\d+)$/.exec(id);
  if (combo) heads.push(new RegExp(`\\b(C)\\(\\s*${combo[1]}\\s*,`,'g'));
  for (const file of files) {
    const src=fs.readFileSync(file,'utf8');
    const blocks=section?Array.from(src.matchAll(ENTRY_BLOCKS[section]),m=>{
      const start=m.index+m[0].length;
      return [start,matchClose(src,start)];
    }):[[0,src.length]];
    for (const head of heads) {
      for (const m of src.matchAll(head)) {
        const start=m.index+(m[1]?.length||0);
        if (!blocks.some(([from,to])=>start>=from&&start<to)) continue;
        const entry={file,src,start,end:matchClose(src,start),call:m[1]};
        if (!section&&name&&entryText(entry,'name')?.literal!==quoteText(String(name))) continue;
        return entry;
      }
    }
  }
  throw new Error(`unknown codex id ${id}`);
}
const ARG_FIELDS={U:{name:2,description:5},T:{name:2,description:3},X:{name:1,description:3},C:{name:1,description:5},Cx:{name:1,description:4}};
const SINGLE_QUOTED=String.raw`'(?:[^'\\\r\n]|\\.)*'`;
function entryText({src,start,end,call},field) {
  const parts=/\/(?:\/[^\n]*|\*[\s\S]*?\*\/)|'(?:[^'\\]|\\[\s\S])*'|"(?:[^"\\]|\\[\s\S])*"|`(?:[^`\\]|\\[\s\S])*`|[([{,]/g;
  const literalRe=new RegExp(`^${call?'':`${field}\\s*:\\s*`}(${SINGLE_QUOTED})$`);
  let at=start+1,index=0;
  parts.lastIndex=at;
  while (at<end-1) {
    const token=parts.exec(src);
    const stop=!token||token.index>=end-1;
    if (stop||token[0]===',') {
      const next=stop?end-1:token.index;
      const part=src.slice(at,next).trimEnd();
      const literal=literalRe.exec(part.trimStart())?.[1];
      if (literal&&(!call||index===ARG_FIELDS[call][field])) return {at:at+part.length-literal.length,literal};
      if (stop) break;
      at=next+1;
      index++;
    } else if (token[0]==='{'||token[0]==='('||token[0]==='[') {
      parts.lastIndex=matchClose(src,token.index);
    }
  }
}
function quoteText(value) {
  return `'${value.replace(/\\/g,'\\\\').replace(/'/g,"\\'").replace(/\n/g,'\\n').replace(/\u2028/g,'\\u2028').replace(/\u2029/g,'\\u2029')}'`;
}
function writeEntryText(entry,field,value) {
  const text=entryText(entry,field);
  if (!text) throw new Error(`no ${field} literal`);
  const {file,src}=entry;
  fs.writeFileSync(file,src.slice(0,text.at)+quoteText(value)+src.slice(text.at+text.literal.length));
}
function writeEnemyText(table,type,value,enemyFile) {
  enemySpecIndex(type);
  const src=fs.readFileSync(enemyFile,'utf8');
  const head=new RegExp(`\\b${table}\\s*=\\s*\\{`).exec(src);
  if (!head) throw new Error(`missing ${table}`);
  const start=head.index+head[0].length-1,end=matchClose(src,start);
  const entry={file:enemyFile,src,start,end};
  if (entryText(entry,type)) writeEntryText(entry,type,value);
  else fs.writeFileSync(enemyFile,src.slice(0,start+1)+`\n  ${type}:${quoteText(value)},`+src.slice(start+1));
}
function writeDescription(id,{text='',section,name=''}={},files=DESCRIPTION_FILES,enemyFile=ENEMY_NAMES_FILE) {
  const clean=String(text).replace(/\r\n?/g,'\n').trim().slice(0,2000);
  if (!clean) throw new Error('empty description');
  if (section==='enemy') writeEnemyText('ENEMY_SUMMARY',id,clean,enemyFile);
  else writeEntryText(findEntry(id,{section,name},files),'description',clean);
  return {id,description:clean};
}
function topLevelObjects(src,open,close) {
  const out=[];
  for (let i=open+1;i<close-1;i++) {
    const c=src[i];
    if (c==="'"||c==='"'||c==='`'||c==='/'&&(src[i+1]==='/'||src[i+1]==='*')) {
      const skip=/^(?:'(?:[^'\\]|\\[\s\S])*'|"(?:[^"\\]|\\[\s\S])*"|`(?:[^`\\]|\\[\s\S])*`|\/\/[^\n]*|\/\*[\s\S]*?\*\/)/.exec(src.slice(i));
      if (skip) i+=skip[0].length-1;
    } else if (c==='{'||c==='['||c==='(') {
      const end=matchClose(src,i);
      if (c==='{') out.push([i,end]);
      i=end-1;
    }
  }
  return out;
}
function writeBossPattern(type,index,{text=''}={},enemyFile=ENEMY_NAMES_FILE) {
  enemySpecIndex(type);
  const clean=String(text).replace(/\r\n?/g,'\n').trim().slice(0,2000);
  if (!clean) throw new Error('empty description');
  const src=fs.readFileSync(enemyFile,'utf8');
  const head=/\bBOSS_PATTERNS\s*=\s*\{/.exec(src);
  if (!head) throw new Error('missing BOSS_PATTERNS');
  const table=head.index+head[0].length-1,tableEnd=matchClose(src,table);
  const key=new RegExp(`(?:[{,]\\s*)${type}\\s*:\\s*\\[`,'g');
  key.lastIndex=table;
  const m=key.exec(src);
  if (!m||m.index>=tableEnd) throw new Error(`no boss patterns for ${type}`);
  const open=m.index+m[0].length-1;
  const at=Number(index),pattern=Number.isInteger(at)?topLevelObjects(src,open,matchClose(src,open))[at]:null;
  if (!pattern) throw new Error(`no pattern ${index}`);
  writeEntryText({file:enemyFile,src,start:pattern[0],end:pattern[1]},'desc',clean);
  return {type,index:at,desc:clean};
}
function writeName(section,id,{name}={},files=DESCRIPTION_FILES,enemyFile=ENEMY_NAMES_FILE) {
  const clean=typeof name==='string'?name.trim():'';
  if (!clean||/[\x00-\x1f\x7f\u2028\u2029]/.test(clean)) throw new Error('invalid name');
  if (section==='enemy') {
    writeEnemyText('ENEMY_NAMES',id,clean,enemyFile);
  } else {
    if (!Object.hasOwn(ENTRY_BLOCKS,section)) throw new Error(`unknown codex section ${section}`);
    if (section==='augment'&&id.startsWith(rules.LEARN_PREFIX)) {
      return writeName('skill',id.slice(rules.LEARN_PREFIX.length),{name:clean},files,enemyFile);
    }
    writeEntryText(findEntry(id,{section},files),'name',clean);
  }
  return {section,id,name:clean};
}
// Every plain `key:number` inside the item's literal (top-level fields, vals,
// fx parameters), in source order; `index` addresses one for writeCoeff.
// Card-only preview sketches are skipped: the game never reads them.
const NUMBER_LITERAL=String.raw`-?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?`;
const COEFF_RE=new RegExp(String.raw`([A-Za-z_$][\w$]*)\s*:\s*(${NUMBER_LITERAL})(?:\s*\*\s*(?:R|DEG))?(?=\s*[,})\]])|([A-Za-z_$][\w$]*)\s*:\s*\[\s*((?:${NUMBER_LITERAL}\s*,\s*)*${NUMBER_LITERAL})\s*\]`,'gi');
function coeffList(src,start,end) {
  const out=[];
  let body=src.slice(start,end).replace(/'(?:[^'\\]|\\[\s\S])*'|"(?:[^"\\]|\\[\s\S])*"|`(?:[^`\\]|\\[\s\S])*`|\/\*[\s\S]*?\*\/|\/\/[^\n]*/g,
    token=>token.startsWith('/')?' '.repeat(token.length):'~'.repeat(token.length));
  const preview=/\bpreview\s*:\s*[\[{]/g;
  let match;
  while ((match=preview.exec(body))) {
    const close=matchClose(body,preview.lastIndex-1);
    body=body.slice(0,match.index)+'~'.repeat(close-match.index)+body.slice(close);
    preview.lastIndex=close;
  }
  let m;COEFF_RE.lastIndex=0;
  while ((m=COEFF_RE.exec(body))) {
    const at=start+m.index+m[0].indexOf(':')+1;
    if (m[1]) {
      const offset=m[0].indexOf(m[2],at-start-m.index);
      const key=/\*\s*(?:R|DEG)$/.test(m[0])?`${m[1]}Deg`:m[1];
      out.push({key,value:Number(m[2]),at:start+m.index+offset,len:m[2].length});
    } else {
      const offset=m[0].indexOf('[')+1;
      const entries=m[0].slice(offset).matchAll(new RegExp(NUMBER_LITERAL,'gi'));
      let index=0;
      for (const value of entries) out.push({key:`${m[3]}[${index++}]`,value:Number(value[0]),at:start+m.index+offset+value.index,len:value[0].length});
    }
  }
  return out;
}
function readCoeffs(id,{section,name=''}={},files=DESCRIPTION_FILES) {
  const {src,start,end}=findEntry(id,{section,name},files);
  return coeffList(src,start,end).map(({key,value},index)=>({index,key,value}));
}
function writeCoeff(id,{section,name='',index,value}={},files=DESCRIPTION_FILES) {
  if (!Number.isFinite(value)||!Number.isInteger(index)||index<0) throw new Error('invalid coefficient');
  const {file,src,start,end}=findEntry(id,{section,name},files);
  const c=coeffList(src,start,end)[index];
  if (!c) throw new Error(`no coefficient ${index} for ${id}`);
  writeNumber(file,src,c,value);
  return readCoeffs(id,{section,name},files);
}
function writeNumber(file,src,entry,value) {
  fs.writeFileSync(file,src.slice(0,entry.at)+String(value)+src.slice(entry.at+entry.len));
}

// Spec literals: base enemies, theme bosses/elites, then the extra threat-level elites.
const ENEMY_SPEC_FILES=[path.join(__dirname,'enemies.js'),path.join(__dirname,'bestiary.js'),path.join(__dirname,'bossElites.js')];
const ENEMY_STATS=['hp','speed','xp','contact','r'];
function enemySpecIndex(type) {
  if (!Object.hasOwn(TYPES,type)||TYPES[type].tier==='part') throw new Error(`unknown enemy type ${type}`);
  return Object.hasOwn(ELITE_SPECS,type)?2:Object.hasOwn(SPECS,type)?1:0;
}
function enemyStatEntries(type,src) {
  const head=new RegExp(`^  ${type}:\\s*\\{`,'m').exec(src);
  if (!head) return [];
  const open=head.index+head[0].length-1;
  return coeffList(src,open,matchClose(src,open)).filter(entry=>ENEMY_STATS.includes(entry.key));
}
// Per-type behaviour numbers (blade size, spin, attack reach...) in bestiary.js THEME_TUNING.
const TUNE_FILE_INDEX=1;
function enemyTuneEntries(type,src) {
  const table=/\bTHEME_TUNING\s*=\s*\{/.exec(src);
  if (!table) return [];
  const tableOpen=table.index+table[0].length-1,tableEnd=matchClose(src,tableOpen);
  const head=new RegExp(`^  ${type}:\\s*\\{`,'mg');
  head.lastIndex=tableOpen;
  const m=head.exec(src);
  if (!m||m.index>=tableEnd) return [];
  const open=m.index+m[0].length-1;
  return coeffList(src,open,matchClose(src,open));
}
function enemyStats(type,sources) {
  const spec=TYPES[type];
  const entries=enemyStatEntries(type,sources[enemySpecIndex(type)]);
  const tune=sources[TUNE_FILE_INDEX]==null?null:enemyTuneEntries(type,sources[TUNE_FILE_INDEX]).map(({key,value})=>({key,value}));
  return {type,tier:spec.tier||'normal',unlock:Number.isFinite(spec.unlock)?spec.unlock:null,
    ...Object.fromEntries(ENEMY_STATS.map(key=>[key,spec[key]])),
    ...Object.fromEntries(entries.map(({key,value})=>[key,value])),
    ...(tune?{tune}:{})};
}
function writeEnemyStat(type,{key,value,tune=false}={},files=ENEMY_SPEC_FILES) {
  const specIndex=enemySpecIndex(type),index=tune?TUNE_FILE_INDEX:specIndex;
  if (typeof key!=='string'||!Number.isFinite(value)) throw new Error('invalid enemy stat');
  if (!tune&&(!ENEMY_STATS.includes(key)||value<0||(key==='hp'&&value<1)||(key==='r'&&value===0))) throw new Error('invalid enemy stat');
  const src=fs.readFileSync(files[index],'utf8');
  const entry=(tune?enemyTuneEntries(type,src):enemyStatEntries(type,src)).find(entry=>entry.key===key);
  if (!entry) throw new Error(`no ${key} literal for ${type}`);
  writeNumber(files[index],src,entry,value);
  return enemyStats(type,files.map(file=>fs.readFileSync(file,'utf8')));
}

// 변칙 개체 parameters: each numeric field of one VARIANTS entry in variants.js.
const VARIANT_FILE=path.join(__dirname,'variants.js');
function variantStatEntries(id,src) {
  const table=/\bVARIANTS\s*=\s*\{/.exec(src);
  if (!table) return [];
  const tableOpen=table.index+table[0].length-1,tableEnd=matchClose(src,tableOpen);
  const head=new RegExp(`^  ${id}:\\s*\\{`,'mg');
  head.lastIndex=tableOpen;
  const m=head.exec(src);
  if (!m||m.index>=tableEnd) return [];
  const open=m.index+m[0].length-1;
  return coeffList(src,open,matchClose(src,open));
}
function readVariantStats(file=VARIANT_FILE) {
  const src=fs.readFileSync(file,'utf8');
  return Object.fromEntries(Object.keys(variantsModule.VARIANTS).map(id=>[id,variantStatEntries(id,src).map(({key,value})=>({key,value}))]));
}
function writeVariantStat(id,{key,value}={},file=VARIANT_FILE) {
  if (!Object.hasOwn(variantsModule.VARIANTS,id)||typeof key!=='string'||!Number.isFinite(value)||value<0||(key==='chance'&&value>1)) throw new Error('invalid variant stat');
  const src=fs.readFileSync(file,'utf8');
  const entry=variantStatEntries(id,src).find(e=>e.key===key);
  if (!entry) throw new Error(`no ${key} literal for variant ${id}`);
  writeNumber(file,src,entry,value);
  if (file===VARIANT_FILE) variantsModule.VARIANTS[id][key]=value;
  return readVariantStats(file)[id];
}

const PLAYER_STAT_FILE=path.join(__dirname,'../../../frontend/src/gameRules.js');
const PLAYER_STAT_FIELDS=['hp','hpPerLevel','damage','damagePerLevel','moveAccel','swSpeedDeg','swLength','swWidth','bladeGap','r','knockback'];
function playerStatEntries(src) {
  const head=/\bPLAYER_BASE\s*=\s*\{/.exec(src);
  if (!head) return [];
  const open=head.index+head[0].length-1;
  return coeffList(src,open,matchClose(src,open)).filter(entry=>PLAYER_STAT_FIELDS.includes(entry.key));
}
function readPlayerStats(file=PLAYER_STAT_FILE) {
  const src=fs.readFileSync(file,'utf8');
  const entries=playerStatEntries(src);
  return {...rules.PLAYER_BASE,...Object.fromEntries(entries.map(({key,value})=>[key,value]))};
}
function writePlayerStat({key,value}={},file=PLAYER_STAT_FILE) {
  if (!PLAYER_STAT_FIELDS.includes(key)||!Number.isFinite(value)||value<0||(key==='hp'&&value<1)||(['r','swLength','swWidth','swSpeedDeg','moveAccel'].includes(key)&&value<=0)) {
    throw new Error('invalid player stat');
  }
  const src=fs.readFileSync(file,'utf8');
  const entry=playerStatEntries(src).find(e=>e.key===key);
  if (!entry) throw new Error(`no ${key} literal for PLAYER_BASE`);
  writeNumber(file,src,entry,value);
  if (file===PLAYER_STAT_FILE&&rules.PLAYER_BASE) rules.PLAYER_BASE[key]=value;
  return readPlayerStats(file);
}

// Lab-only custom synergy tags & augment assignments (LAB_SYNERGIES.json).
const LAB_SYNERGIES_FILE=process.env.LAB_SYNERGIES_FILE||path.join(__dirname,'../../../LAB_SYNERGIES.json');
const CUSTOM_SYNERGY_COLORS=['#38bdf8','#f472b6','#a3e635','#facc15','#fb923c','#c084fc','#2dd4bf','#f87171'];
const HEX_COLOR_RE=/^#[0-9a-fA-F]{6}$/;
const sameIdList=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
function readLabSynergies(file=LAB_SYNERGIES_FILE) {
  try {
    const raw=JSON.parse(fs.readFileSync(file,'utf8'));
    const custom=Array.isArray(raw?.custom)?raw.custom.filter(s=>s&&typeof s.id==='string'&&typeof s.name==='string').map(s=>({
      id:s.id,name:s.name,description:typeof s.description==='string'?s.description:'',
      color:HEX_COLOR_RE.test(s.color)?s.color:CUSTOM_SYNERGY_COLORS[0],
      ...(s.createdAt?{createdAt:s.createdAt}:{}),
      ...(s.updatedAt?{updatedAt:s.updatedAt}:{}),
    })):[];
    const assign={};
    if (raw?.assign&&typeof raw.assign==='object'&&!Array.isArray(raw.assign)) {
      for (const [k,v] of Object.entries(raw.assign)) {
        if (Array.isArray(v)) assign[k]=v.filter(id=>typeof id==='string'&&id);
      }
    }
    return {custom,assign};
  } catch (err) {
    if (err.code==='ENOENT') return {custom:[],assign:{}};
    throw err;
  }
}
function writeLabSynergiesFile(data,file=LAB_SYNERGIES_FILE) {
  fs.mkdirSync(path.dirname(file),{recursive:true});
  fs.writeFileSync(file,JSON.stringify(data,null,2)+'\n');
}
function nextCustomSynergyId(custom) {
  const used=new Set([...Object.keys(rules.SYNERGY_MAP),...custom.map(s=>s.id)]);
  let n=1;
  while (used.has(`custom_${n}`)) n++;
  return `custom_${n}`;
}
function checkDuplicateSynergyName(name,custom,excludeId=null) {
  const lower=name.toLowerCase();
  if (rules.SYNERGIES.some(s=>s.name.toLowerCase()===lower)) throw new Error(`duplicate synergy name ${name}`);
  if (custom.some(s=>s.id!==excludeId&&s.name.toLowerCase()===lower)) throw new Error(`duplicate synergy name ${name}`);
}
function createCustomSynergy({name='',description='',color=''}={},file=LAB_SYNERGIES_FILE,now=new Date()) {
  const cleanName=String(name).trim().slice(0,40);
  if (!cleanName) throw new Error('empty synergy name');
  const data=readLabSynergies(file);
  checkDuplicateSynergyName(cleanName,data.custom);
  const cleanDesc=String(description).replace(/\r\n?/g,'\n').trim().slice(0,2000);
  const pickedColor=HEX_COLOR_RE.test(String(color))?String(color):CUSTOM_SYNERGY_COLORS[data.custom.length%CUSTOM_SYNERGY_COLORS.length];
  const synergy={id:nextCustomSynergyId(data.custom),name:cleanName,description:cleanDesc,color:pickedColor,createdAt:now.toISOString()};
  data.custom.push(synergy);
  writeLabSynergiesFile(data,file);
  return {synergy,custom:data.custom,assign:data.assign};
}
function updateCustomSynergy(id,{name,description,color}={},file=LAB_SYNERGIES_FILE,now=new Date()) {
  const data=readLabSynergies(file);
  const synergy=data.custom.find(s=>s.id===id);
  if (!synergy) throw new Error(`unknown custom synergy ${id}`);
  if (name!==undefined) {
    const cleanName=String(name).trim().slice(0,40);
    if (!cleanName) throw new Error('empty synergy name');
    checkDuplicateSynergyName(cleanName,data.custom,id);
    synergy.name=cleanName;
  }
  if (description!==undefined) synergy.description=String(description).replace(/\r\n?/g,'\n').trim().slice(0,2000);
  if (color!==undefined&&HEX_COLOR_RE.test(String(color))) synergy.color=String(color);
  synergy.updatedAt=now.toISOString();
  writeLabSynergiesFile(data,file);
  return {synergy,custom:data.custom,assign:data.assign};
}
function deleteCustomSynergy(id,file=LAB_SYNERGIES_FILE) {
  const data=readLabSynergies(file);
  const idx=data.custom.findIndex(s=>s.id===id);
  if (idx<0) throw new Error(`unknown custom synergy ${id}`);
  data.custom.splice(idx,1);
  for (const augId of Object.keys(data.assign)) {
    const filtered=data.assign[augId].filter(sid=>sid!==id);
    if (sameIdList(filtered,rules.synergiesOf(augId))) delete data.assign[augId];
    else data.assign[augId]=filtered;
  }
  writeLabSynergiesFile(data,file);
  return {custom:data.custom,assign:data.assign};
}
function writeAugmentSynergies(augmentId,{synergies}={},file=LAB_SYNERGIES_FILE) {
  if (!rules.AUGMENTS.some(a=>a.id===augmentId)) throw new Error(`unknown augment ${augmentId}`);
  if (!Array.isArray(synergies)) throw new Error('synergies must be an array');
  const data=readLabSynergies(file);
  const valid=new Set([...Object.keys(rules.SYNERGY_MAP),...data.custom.map(s=>s.id)]);
  const cleanIds=[];
  for (const sid of synergies) {
    if (typeof sid==='string'&&valid.has(sid)&&!cleanIds.includes(sid)) cleanIds.push(sid);
  }
  if (sameIdList(cleanIds,rules.synergiesOf(augmentId))) delete data.assign[augmentId];
  else data.assign[augmentId]=cleanIds;
  writeLabSynergiesFile(data,file);
  return {id:augmentId,synergies:cleanIds,custom:data.custom,assign:data.assign};
}
const ICON_BADGES_FILE=process.env.ICON_BADGES_FILE||path.join(__dirname,'../../../frontend/src/iconBadges.json');
function readIconBadges(file=ICON_BADGES_FILE) {
  try {return JSON.parse(fs.readFileSync(file,'utf8'));} catch (err) {if (err.code==='ENOENT') return {}; throw err;}
}
function writeIconBadge(id,{base=null,layers=[],cut='',color=''}={},file=ICON_BADGES_FILE) {
  if (!/^[A-Za-z][A-Za-z0-9_]*$/.test(String(id))) throw new Error('invalid icon id');
  if (base!=null&&!/^[A-Za-z][A-Za-z0-9_]*$/.test(String(base))) throw new Error('invalid base icon');
  if (!Array.isArray(layers)) throw new Error('layers must be an array');
  const clean=layers.filter(l=>l&&l.d).map(l=>{
    if (!/^#[0-9a-fA-F]{6}$/.test(String(l.fill))) throw new Error('invalid fill');
    if (!/^(M-?\d+ -?\d+h\d+v\d+H-?\d+z)+$/.test(String(l.d))) throw new Error('invalid path');
    return {fill:String(l.fill).toLowerCase(),d:String(l.d)};
  });
  if (cut&&!/^(M-?\d+ -?\d+h\d+v\d+H-?\d+z)+$/.test(String(cut))) throw new Error('invalid cut path');
  if (color&&!/^#[0-9a-fA-F]{6}$/.test(String(color))) throw new Error('invalid color');
  const all=readIconBadges(file);
  if (!clean.length&&!base&&!cut&&!color) delete all[id];
  else all[id]={...(base?{base:String(base)}:{}),...(cut?{cut:String(cut)}:{}),...(color?{color:String(color).toLowerCase()}:{}),layers:clean};
  fs.writeFileSync(file,JSON.stringify(all,null,2)+'\n');
  return all;
}
module.exports={readIconBadges,writeIconBadge,ICON_BADGES_FILE,writeName,writeDescription,writeBossPattern,readCoeffs,writeCoeff,writeEnemyStat,readVariantStats,writeVariantStat,readPlayerStats,writePlayerStat,DESCRIPTION_FILES,EnemyLab,readNotes,writeNote,NOTES_FILE,STATUSES,readFeedback,writeFeedback,FEEDBACK_FILE,cleanSetup,readIdeas,addIdea,readAugmentIdeas,writeAugmentIdea,deleteAugmentIdeas,restoreAugmentIdeas,IDEAS_FILE,LAB_SYNERGIES_FILE,readLabSynergies,createCustomSynergy,updateCustomSynergy,deleteCustomSynergy,writeAugmentSynergies};
