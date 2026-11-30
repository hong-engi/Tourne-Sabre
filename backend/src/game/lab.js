// Enemy lab: one private EnemyArena per enemy type, separate from the real
// arena, so the bestiary page can show every enemy moving and attacking with
// the actual server AI. A dummy player circles the enemy; it never dies, and
// it can optionally swing its sword so reactions (shields, cores, parts)
// show up. Nothing here touches the database.
const fs=require('fs');
const path=require('path');
const {EnemyArena,TYPES}=require('./enemies');
const rules=require('../../../frontend/src/gameRules');

const MAX_STEP_MS=150,IDLE_DROP_MS=60000;
// Sword pose of the dummy, matching the player's default blade.
const SWORD={sw_r:65,sw_w:40,sw_h:100};
// Classic spells whose effect lives in the arena (heal/barrier are client-side in the codex).
const SERVER_SPELLS=new Set(['ignite','exhaust','smite','heal']);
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
    boss:!!setup.boss,far:!!setup.far,frozen:!!setup.frozen,shooters:!!setup.shooters,
  };
}

class EnemyLab {
  constructor({random=Math.random}={}) {this.random=random;this.sims=new Map();}
  types() {
    return Object.entries(TYPES).filter(([,s])=>s.tier!=='part').map(([type,s])=>({type,tier:s.tier||'normal',unlock:Number.isFinite(s.unlock)?s.unlock:null,
      r:s.r,hp:s.hp,speed:s.speed,xp:s.xp,contact:s.contact}));
  }
  reset(type,now=Date.now(),session='') {
    if (!TYPES[type]) throw new Error(`unknown enemy type ${type}`);
    const arena=new EnemyArena(this.random);
    arena.noCooldown=true;
    // Only the chosen enemy: no random spawns, no elite/boss encounters.
    arena.nextSpawn=Infinity;arena.startedAt=now;arena.lastTime=now;
    for (let l=1;l<=200;l++) arena.encounters.add(l);
    const dummy={_id:'lab-dummy',name:'dummy',x:0,y:0,r:25,hp:100,hpmax:100,lv:5,augments:[],sw_angle:0,...SWORD};
    const sim={type,arena,dummy,clock:now,last:now,seen:now,angle:0,hits:0,damage:0};
    this.sims.set(simKey(type,session),sim);
    this.spawnSubject(sim,now);
    return sim;
  }
  spawnSubject(sim,now) {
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
    sim.arena.spawn(sim.dummy,sim.type,now,{x:d,y:-40});
  }
  // Advance a type's simulation to `now` (bounded steps) and return its state.
  step(type,now=Date.now(),{attack=false,move=true,session=''}={}) {
    let sim=this.sims.get(simKey(type,session));
    if (!sim) sim=this.reset(type,now,session);
    const {arena,dummy}=sim;
    sim.seen=now;
    // A tab that stopped polling resumes from now instead of replaying.
    if (now-sim.clock>1500) sim.clock=now-100;
    let t=sim.clock;
    const target=Math.min(now,t+1500);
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
        arena.attack({...dummy,poses},t);
      }
      // Bring the subject back when it dies so the page never goes empty.
      this.respawn(sim,t);
    }
    sim.clock=t;
    for (const [key,other] of this.sims) if (now-other.seen>IDLE_DROP_MS) this.sims.delete(key);
    const state=arena.state(t);
    return {...state,type,dummy:{x:dummy.x,y:dummy.y,vx:dummy.vx||0,vy:dummy.vy||0,r:dummy.r,sw_angle:dummy.sw_angle,...SWORD},hits:sim.hits,damage:sim.damage};
  }
  // Playable lab step: the user directly controls the knight and fights the spawned enemy.
  stepPlay(type,now=Date.now(),input={}) {
    let sim=this.sims.get(simKey(type,input.session));
    if (!sim) sim=this.reset(type,now,input.session);
    return this.play(sim,now,input);
  }
  // Skill/spell/augment codex: a private training ground where the knight
  // carries the chosen kit and augments, against a respawning pack set up so
  // the effect's trigger (kills, low health, getting hit, a boss…) happens.
  codexReset(id,setup={},now=Date.now(),session='') {
    if (!codexIds().has(id)) throw new Error(`unknown codex id ${id}`);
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
    const {pack,enemyHp,boss,far,frozen,shooters}=sim.codex;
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
      if (enemyHp<1&&!s.boss) e.hp=Math.max(1,Math.round(e.hpmax*enemyHp));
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
    sim.arena.enemies=[];sim.arena.hazards=[];sim.arena.projectiles=[];this.spawnSubject(sim,t);
  }
  play(sim,now,input={}) {
    const {arena,dummy}=sim;
    sim.seen=now;
    if (now-sim.clock>1500) sim.clock=now-100;
    if (Number.isFinite(input.x)) dummy.x=Math.max(-2900,Math.min(2900,input.x));
    if (Number.isFinite(input.y)) dummy.y=Math.max(-2900,Math.min(2900,input.y));
    if (Number.isFinite(input.vx)) dummy.vx=input.vx;
    if (Number.isFinite(input.vy)) dummy.vy=input.vy;
    if (Number.isFinite(input.sw_angle)) dummy.sw_angle=input.sw_angle;
    if (Number.isFinite(input.sw_r)) dummy.sw_r=input.sw_r;
    if (Number.isFinite(input.sw_w)) dummy.sw_w=input.sw_w;
    if (Number.isFinite(input.sw_h)) dummy.sw_h=input.sw_h;
    dummy.skillState=input.skillState||{};
    // The codex keeps the client's health so low-health augments can fire.
    dummy.hp=sim.codex&&Number.isFinite(input.hp)?Math.max(1,Math.min(dummy.hpmax,input.hp)):dummy.hpmax;
    let t=sim.clock,damageTaken=0;
    const corrections=[];
    const target=Math.min(now,t+1500);
    if (sim.codex) for (const id of Array.isArray(input.spellCasts)?input.spellCasts.slice(0,4):[])
      if (SERVER_SPELLS.has(id)&&dummy.spells.includes(id)) arena.castSpell(dummy,id,t);
    while (t<target) {
      const dt=Math.min(33,target-t);t+=dt;
      arena.startedAt=t;// stay at threat 1
      const events=arena.step([dummy],t);
      if (arena.playerCorrections.length) corrections.push(...arena.playerCorrections);
      for (const e of events) {sim.hits++;sim.damage+=e.amount;damageTaken+=e.amount;}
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
    return {...state,type:sim.type,dummy:{x:dummy.x,y:dummy.y,vx:dummy.vx||0,vy:dummy.vy||0,r:dummy.r,sw_angle:dummy.sw_angle,sw_r:dummy.sw_r,sw_w:dummy.sw_w,sw_h:dummy.sw_h,poisoned:(dummy.poisonUntil||0)>t},
      hits:sim.hits,damage:sim.damage,damageTaken,corrections,attackHits,attack};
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
  if (!TYPES[type]) throw new Error(`unknown enemy type ${type}`);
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
const IDEA_TABS=['enemy','skill','spell','augment'];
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
// Tooltip text edited in the Lab is written back into the source literal so
// the game, the Lab and tools/feedback all keep one description.
const DESCRIPTION_FILES=[path.join(__dirname,'../../../frontend/src/gameRules.js'),path.join(__dirname,'../../../frontend/src/skillBook.js')];
function writeDescription(id,{text='',name=''}={},files=DESCRIPTION_FILES) {
  const clean=String(text).replace(/\s*\n\s*/g,' ').trim().slice(0,2000);
  if (!clean) throw new Error('empty description');
  if (!/^[A-Za-z0-9_]+$/.test(id)) throw new Error(`bad id ${id}`);
  // Skill and augment ids can collide (reverse), so the name picks the entry.
  const esc=String(name).replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
  const head=new RegExp(`\\{\\s*id:'${id}'`+(name?`[^\\n]*?name:'${esc}'`:''));
  for (const file of files) {
    const src=fs.readFileSync(file,'utf8'),m=head.exec(src);
    if (!m) continue;
    const next=src.indexOf("{id:'",m.index+1),end=next<0?src.length:next;
    const re=/description:'((?:[^'\\\n]|\\.)*)'/g;re.lastIndex=m.index;
    const d=re.exec(src);
    if (!d||d.index>end) throw new Error(`no description literal for ${id}`);
    const lit=clean.replace(/\\/g,'\\\\').replace(/'/g,"\\'");
    fs.writeFileSync(file,src.slice(0,d.index)+`description:'${lit}'`+src.slice(d.index+d[0].length));
    return {id,description:clean};
  }
  throw new Error(`unknown codex id ${id}`);
}
module.exports={writeDescription,DESCRIPTION_FILES,EnemyLab,readNotes,writeNote,NOTES_FILE,STATUSES,readFeedback,writeFeedback,FEEDBACK_FILE,cleanSetup,readIdeas,addIdea,IDEAS_FILE};
