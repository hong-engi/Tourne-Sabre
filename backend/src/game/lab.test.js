const test=require('node:test');
const assert=require('node:assert');
const fs=require('fs');
const os=require('os');
const path=require('path');
const {EnemyLab,readNotes,writeNote,readFeedback,writeFeedback,writeName,writeDescription,readCoeffs,writeCoeff,writeEnemyStat,readAugmentIdeas,writeAugmentIdea}=require('./lab');

function seeded(seed=7) {
  return ()=>{seed=(seed*16807)%2147483647;return (seed-1)/2147483646;};
}

test('augment idea review persists independently of the draft status and later edits', t=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'lab-augment-ideas-'));
  t.after(()=>fs.rmSync(dir,{recursive:true}));
  const file=path.join(dir,'ideas.json');
  const ideas=[{id:'a',effect:'효과',status:'hold'},{id:'b',effect:'또 다른 효과'}];
  fs.writeFileSync(file,JSON.stringify(ideas));

  writeAugmentIdea('a',{reviewed:true},file);
  writeAugmentIdea('a',{feedback:'피드백'},file);
  assert.throws(()=>writeAugmentIdea('b',{reviewed:'true'},file),/must be a boolean/);
  const [reviewed,untouched]=readAugmentIdeas(file);
  assert.strictEqual(reviewed.reviewed,true);
  assert.strictEqual(reviewed.status,'hold');
  assert.strictEqual(reviewed.feedback,'피드백');
  assert.deepStrictEqual(untouched,ideas[1]);
});

test('lab lists every non-part enemy type', ()=>{
  const types=new EnemyLab().types();
  assert.ok(types.length>=40);
  assert.ok(types.some(t=>t.type==='lancer'&&t.tier==='normal'));
  assert.ok(types.some(t=>t.tier==='boss'));
  assert.ok(!types.some(t=>t.tier==='part'));
});

test('each lab type simulates its own enemy and the dummy never dies', ()=>{
  const lab=new EnemyLab({random:seeded()});
  const t0=1e6;
  for (const {type} of lab.types()) {
    let state;
    for (let k=1;k<=20;k++) state=lab.step(type,t0+k*110,{attack:k%2===0});
    assert.strictEqual(state.type,type);
    // Self-destructing enemies may be in the 1.2s respawn gap.
    assert.ok(state.enemies.length>0||lab.sims.get(type).respawnAt>0,`${type} has enemies or is respawning`);
    assert.ok(Number.isFinite(state.dummy.x)&&Number.isFinite(state.dummy.y));
  }
});

test('lab simulations stay separate and reset brings the subject back', ()=>{
  const lab=new EnemyLab({random:seeded(3)});
  lab.step('flea',1000);lab.step('lancer',1000);
  assert.notStrictEqual(lab.sims.get('flea').arena,lab.sims.get('lancer').arena);
  const sim=lab.reset('lancer',2000);
  assert.strictEqual(sim.arena.enemies.filter(e=>e.type==='lancer').length,1);
  assert.throws(()=>lab.reset('nope'));
});

test('playable lab step uses user position/poses and spawns companions for support enemies', ()=>{
  const lab=new EnemyLab({random:seeded(9)});
  const menderState=lab.stepPlay('mender',1000,{x:0,y:0,sw_angle:0,sw_r:65,sw_w:40,sw_h:100});
  assert.ok(menderState.enemies.length>=3,'mender spawns with hurt allies');
  const bannerState=lab.stepPlay('banner',1000,{x:0,y:0,sw_angle:0,sw_r:65,sw_w:40,sw_h:100});
  assert.ok(bannerState.enemies.length>=3,'banner spawns with allies to buff');
  const sim=lab.reset('lancer',2000);
  const target=sim.arena.enemies[0];
  const res=lab.stepPlay('lancer',2050,{x:target.x,y:target.y+100,sw_angle:0,sw_r:65,sw_w:40,sw_h:100,poses:[{sw_angle:0,sw_r:65,sw_w:40,sw_h:100}]});
  assert.ok(res.attackHits.length>0,'player sword hits the enemy in playable mode');
  assert.ok(target.hp<target.hpmax);
});

test('a lagging tab resumes from now instead of replaying', ()=>{
  const lab=new EnemyLab({random:seeded(5)});
  lab.step('charger',1000);
  lab.step('charger',600000);
  assert.ok(lab.sims.get('charger').clock>=599900);
});

test('notes save, update status and delete on empty text', ()=>{
  const file=path.join(fs.mkdtempSync(path.join(os.tmpdir(),'lab-notes-')),'notes.json');
  assert.deepStrictEqual(readNotes(file),{});
  writeNote('lancer',{text:'예고 더 길게',status:'todo'},file);
  writeNote('flea',{text:'메모',status:'weird'},file);
  const notes=readNotes(file);
  assert.strictEqual(notes.lancer.status,'todo');
  assert.strictEqual(notes.flea.status,'note');
  assert.deepStrictEqual(Object.keys(notes),['flea','lancer']);
  writeNote('lancer',{text:'  '},file);
  assert.ok(!readNotes(file).lancer);
  assert.throws(()=>writeNote('nope',{text:'x'},file));
});

test('codex training ground carries the kit and respawns its pack', ()=>{
  const lab=new EnemyLab({random:seeded(11)});
  const setup={loadout:['thrust','reverse','giant','accel'],spells:['blink','heal'],augments:['vampire'],pack:3,enemyHp:.5};
  const state=lab.codexStep('vampire',1000,{x:0,y:0,hp:150,setup});
  assert.strictEqual(state.type,'codex:vampire');
  const sim=lab.sims.get('codex:vampire');
  assert.deepStrictEqual(sim.dummy.augments,['vampire']);
  assert.strictEqual(sim.dummy.loadout[0],'thrust');
  assert.strictEqual(sim.arena.enemies.filter(e=>e.labSlot!=null).length,3);
  assert.ok(sim.arena.enemies.every(e=>e.hp<=Math.ceil(e.hpmax*.5)),'enemies start at the requested health');
  for (const e of sim.arena.enemies) e.hp=0;
  for (let k=1;k<=15;k++) lab.codexStep('vampire',1000+k*100,{x:0,y:0,hp:150,setup});
  assert.strictEqual(sim.arena.enemies.filter(e=>e.hp>0&&e.labSlot!=null).length,3,'killed pack comes back');
  // A changed setup rebuilds the sim; low health reaches the server dummy.
  lab.codexStep('vampire',3000,{x:0,y:0,hp:30,setup:{...setup,boss:true}});
  const next=lab.sims.get('codex:vampire');
  assert.notStrictEqual(next,sim);
  assert.strictEqual(next.dummy.hp,30);
  assert.ok(next.arena.enemies.some(e=>e.type==='swordsaint'));
  // Increasing augment stacks rebuilds the sim with all stacked copies.
  lab.codexStep('vampire',3500,{x:0,y:0,hp:150,setup:{...setup,augments:['vampire','vampire','vampire']}});
  const stacked=lab.sims.get('codex:vampire');
  assert.notStrictEqual(stacked,next);
  assert.deepStrictEqual(stacked.dummy.augments,['vampire','vampire','vampire']);
  assert.throws(()=>lab.codexStep('nope',4000,{}));
});

test('codex step casts expansion skills through the real skill engine', ()=>{
  const lab=new EnemyLab({random:seeded(13)});
  const setup={loadout:['crossScar','reverse','giant','accel'],spells:['blink','heal'],augments:[],pack:2,frozen:true};
  lab.codexStep('crossScar',1000,{x:0,y:0,hp:150,setup});
  const res=lab.codexStep('crossScar',1100,{x:0,y:0,hp:150,setup,bursts:[{kind:'cast',id:'crossScar',x:0,y:0,ox:0,oy:0,dx:0,dy:-1}]});
  assert.ok(res.skillZones.length>0,'crossScar leaves a skill zone to draw');
  const sim=lab.sims.get('codex:crossScar');
  sim.arena.enemies.forEach(e=>{e.hp=e.hpmax=500;});
  const home=sim.arena.enemies.map(e=>[e.x,e.y]);
  lab.codexStep('crossScar',1600,{x:0,y:0,hp:150,setup});
  assert.deepStrictEqual(sim.arena.enemies.map(e=>[e.x,e.y]),home,'frozen targets stay put');
});

test('Lab accepts repeated skill casts and burst effects without server cooldowns', ()=>{
  const lab=new EnemyLab({random:seeded(13)});
  const setup={loadout:['crossScar','slam','giant','accel'],spells:['blink','heal'],augments:['blinkStrike'],pack:2,frozen:true};
  const input={x:0,y:0,hp:150,setup,bursts:[
    {kind:'cast',id:'crossScar',x:0,y:0,ox:0,oy:0,dx:0,dy:-1},
    {kind:'slam',x:0,y:0},
    {kind:'blinkStrike',x:0,y:0},
  ]};
  lab.codexStep('crossScar',1000,{...input,bursts:[]});
  for(const now of [1100,1200,1300]){
    const result=lab.codexStep('crossScar',now,input);
    const sim=lab.sims.get('codex:crossScar');
    assert.strictEqual(sim.arena.attackState.get('lab-dummy').sk.castAt.crossScar,now);
    assert.ok(result.skillZones.some(z=>z.skill==='crossScar'));
    for(const kind of ['slam','blinkStrike'])assert.ok(result.attackHits.some(h=>h.burst===kind),`${kind} at ${now}`);
  }
  assert.strictEqual(lab.reset('spinner',1000).arena.noCooldown,true,'enemy tab also bypasses server cooldowns');
});

test('normal arenas enforce skill cooldowns even if the player submits noCooldown', ()=>{
  const {EnemyArena}=require('./enemies');
  const arena=new EnemyArena(seeded(13));
  const player={_id:'player',x:0,y:0,r:25,hp:150,lv:5,loadout:['iaido','slam','giant','accel'],augments:[],noCooldown:true};
  const state=arena.combatState('player',5),mod=require('../../../frontend/src/gameRules').modifiers([]);
  const burst={kind:'cast',id:'iaido',x:0,y:0,dx:0,dy:-1};
  arena.castSkill(player,state,mod,burst,1000);
  arena.castSkill(player,state,mod,burst,1100);
  assert.strictEqual(state.sk.castAt.iaido,1000);
});

test('skill feedback writes keep the shared file shape and older verdicts', ()=>{
  const file=path.join(fs.mkdtempSync(path.join(os.tmpdir(),'fb-')),'feedback.json');
  fs.writeFileSync(file,JSON.stringify({thrust:{text:'old',verdict:'keep',at:'x'}}));
  writeFeedback('thrust',{text:' 더 길게 '},file,new Date(0));
  writeFeedback('vampire',{text:'좋음'},file,new Date(0));
  let all=readFeedback(file);
  assert.deepStrictEqual(all.thrust,{text:'더 길게',verdict:'keep',at:new Date(0).toISOString()});
  assert.strictEqual(all.vampire.text,'좋음');
  writeFeedback('vampire',{text:''},file);
  all=readFeedback(file);
  assert.ok(!all.vampire);
  assert.throws(()=>writeFeedback('nope',{text:'x'},file));
});

test('sessions isolate concurrent lab tabs so far-apart players do not teleport shared enemies', ()=>{
  const lab=new EnemyLab({random:seeded(19)});
  let a,b;
  for (let k=0;k<35;k++) {
    const t=1000+k*33;
    a=lab.stepPlay('charger',t,{x:0,y:0,session:'tab-a'});
    b=lab.stepPlay('charger',t+10,{x:1000,y:900,session:'tab-b'});
  }
  assert.ok(a.enemies[0]&&Math.hypot(a.enemies[0].x,a.enemies[0].y)<500,'tab-a charger stays near (0,0)');
  assert.ok(['windup','charge'].includes(a.enemies[0].phase),'tab-a charger winds up and charges normally');
  assert.ok(b.enemies[0]&&Math.hypot(b.enemies[0].x-1000,b.enemies[0].y-900)<1000,'tab-b charger stays near (1000,900)');

  const beforeB=lab.sims.get('tab-b:charger');
  lab.reset('charger',3000,'tab-a');
  assert.strictEqual(lab.sims.get('tab-b:charger'),beforeB,'resetting tab-a leaves tab-b untouched');

  const setup={loadout:['thrust','reverse','giant','accel'],spells:['blink','heal'],augments:[]};
  lab.codexStep('thrust',1000,{x:0,y:0,hp:150,setup,session:'tab-a'});
  lab.codexStep('thrust',1000,{x:1000,y:900,hp:150,setup,session:'tab-b'});
  const ca=lab.codexStep('thrust',1100,{x:0,y:0,hp:150,setup,session:'tab-a'});
  const cb=lab.codexStep('thrust',1100,{x:1000,y:900,hp:150,setup,session:'tab-b'});
  assert.strictEqual(ca.dummy.x,0);
  assert.strictEqual(cb.dummy.x,1000);
  assert.notStrictEqual(lab.sims.get('tab-a:codex:thrust'),lab.sims.get('tab-b:codex:thrust'));
  assert.ok(ca.enemies.every(e=>Math.hypot(e.x,e.y)<700));
  assert.ok(cb.enemies.every(e=>Math.hypot(e.x-1000,e.y-900)<1000));
});

test('writeDescription rewrites the named entry when skill and augment ids collide', () => {
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'desc-'));
  const file=path.join(dir,'rules.js');
  fs.writeFileSync(file,"[{id:'reverse',name:'역류',description:'A'},\n{id:'reverse',name:'역회전 베기',description:'B'}]");
  const saved=writeDescription('reverse',{text:"새 'B'\r\n\r\n다음 줄",name:'역회전 베기'},[file]);
  assert.equal(saved.description,"새 'B'\n\n다음 줄");
  assert.equal(fs.readFileSync(file,'utf8'),"[{id:'reverse',name:'역류',description:'A'},\n{id:'reverse',name:'역회전 베기',description:'새 \\'B\\'\\n\\n다음 줄'}]");
});

test('renaming an entry keeps tooltip and coefficient edits scoped to its section', t=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'lab-name-'));
  t.after(()=>fs.rmSync(dir,{recursive:true}));
  const file=path.join(dir,'rules.js');
  fs.writeFileSync(file,`const AUGMENTS=[{id:'reverse',name:'역류',power:2,description:'증강'}];
const SKILLS=[{id:'reverse',name:'역회전 베기',power:3,description:'스킬'}];
module.exports={AUGMENTS,SKILLS};`);
  assert.deepEqual(writeName('augment','learn_reverse',{name:' 역류 '},[file]),{section:'skill',id:'reverse',name:'역류'});
  writeName('augment','reverse',{name:"밤의 '역류' \\"},[file]);
  writeDescription('reverse',{section:'augment',text:'새 증강 설명'},[file]);
  writeCoeff('reverse',{section:'skill',index:0,value:4},[file]);
  const {AUGMENTS,SKILLS}=require(file);
  assert.deepEqual(AUGMENTS,[{id:'reverse',name:"밤의 '역류' \\",power:2,description:'새 증강 설명'}]);
  assert.deepEqual(SKILLS,[{id:'reverse',name:'역류',power:4,description:'스킬'}]);
});

test('coefficients come from the item literal, skip card previews, and write back in place', () => {
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'coeff-'));
  const file=path.join(dir,'book.js');
  fs.writeFileSync(file,"U('echo','X','잔영','gold','lance','설명',\n  {vals:{power:1.2,cooldownCut:.1},preview:{fx:[{r:100,power:1}]}}),\nX('Q01','잔상','gold','옛 설명',{vals:{cooldownCut:.1}}),");
  assert.deepEqual(readCoeffs('echo',{},[file]).map(c=>[c.key,c.value]),[['power',1.2],['cooldownCut',.1]]);
  writeCoeff('echo',{index:0,value:1.5},[file]);
  writeDescription('xQ01',{text:'새 설명'},[file]);
  assert.equal(fs.readFileSync(file,'utf8'),"U('echo','X','잔영','gold','lance','설명',\n  {vals:{power:1.5,cooldownCut:.1},preview:{fx:[{r:100,power:1}]}}),\nX('Q01','잔상','gold','새 설명',{vals:{cooldownCut:.1}}),");
});

test('nested skill coefficients retain angle units and skip numbers in text and comments', t=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'skill-coeffs-'));
  t.after(()=>fs.rmSync(dir,{recursive:true}));
  const file=path.join(dir,'book.js');
  const source="[{id:'crossScar',description:'예시 power:100,',fx:[{angle:-45*R,status:{slow:[.5, 6000]}}], /* power:100, */ duration: 0}]";
  fs.writeFileSync(file,source);
  const coeffs=readCoeffs('crossScar',{},[file]);
  assert.deepEqual(coeffs.map(c=>[c.key,c.value]),[['angleDeg',-45],['slow[0]',.5],['slow[1]',6000],['duration',0]]);
  writeCoeff('crossScar',{index:0,value:-30},[file]);
  writeCoeff('crossScar',{index:2,value:4500},[file]);
  assert.equal(fs.readFileSync(file,'utf8'),source.replace('-45*R','-30*R').replace('6000','4500'));
});

test('enemy stat edits only replace the requested field in its definition file', t=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'enemy-stats-'));
  t.after(()=>fs.rmSync(dir,{recursive:true}));
  const files=['enemies.js','bestiary.js'].map(name=>path.join(dir,name));
  const classic='const TYPES = {\n  spinner: {r:24,hp:45,speed:88,xp:24,contact:13,unlock:2},\n};';
  const bestiary='const SPECS = {\n  lancer: {r:20,hp:45,speed:55,xp:26,contact:9,unlock:3},\n};\nconst THEME_TUNING={\n  lancer:{range:185,spread:150*DEG},\n};';
  fs.writeFileSync(files[0],classic);
  fs.writeFileSync(files[1],bestiary);
  assert.equal(writeEnemyStat('spinner',{key:'hp',value:99},files).hp,99);
  assert.equal(writeEnemyStat('lancer',{key:'speed',value:0},files).speed,0);
  assert.throws(()=>writeEnemyStat('lancer',{key:'r',value:0},files),/invalid enemy stat/);
  assert.throws(()=>writeEnemyStat('lancer',{key:'unlock',value:5},files),/invalid enemy stat/);
  assert.deepEqual(writeEnemyStat('lancer',{key:'spreadDeg',value:120,tune:true},files).tune,[{key:'range',value:185},{key:'spreadDeg',value:120}]);
  assert.equal(fs.readFileSync(files[0],'utf8'),classic.replace('hp:45','hp:99'));
  assert.equal(fs.readFileSync(files[1],'utf8'),bestiary.replace('speed:55','speed:0').replace('150*DEG','120*DEG'));
});
