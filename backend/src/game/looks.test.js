const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('fs');
const path=require('path');
const {EnemyArena}=require('./enemies');
const rules=require('../../../frontend/src/gameRules');
const {LOOKS}=require('../../../frontend/src/skillZoneFx');

const sources=[
  ...fs.readdirSync(__dirname).filter(f=>f.endsWith('.js')&&!f.endsWith('.test.js')).map(f=>path.join(__dirname,f)),
  ...['skillBook.js','codexCatalog.js'].map(f=>path.join(__dirname,'../../../frontend/src',f)),
];

// drawEnemies.js paints these itself, before the LOOKS table is consulted.
const DRAWN_DIRECTLY=new Set(['tempestSuction']);

test('every look named in zone creation code and previews is registered in LOOKS',()=>{
  const unknown=[];
  let seen=0;
  for(const file of sources){
    const text=fs.readFileSync(file,'utf8');
    for(const m of text.matchAll(/\blook\s*:\s*(\[[^\]]*\]|[^,}]+)/g)){
      for(const q of m[1].matchAll(/'([A-Za-z0-9]+)'/g)){
        seen++;
        if(!LOOKS[q[1]]&&!DRAWN_DIRECTLY.has(q[1]))unknown.push(`${path.basename(file)}: ${q[1]}`);
      }
    }
  }
  assert.ok(seen>300,'the scan reads the look literals');
  assert.deepEqual(unknown,[]);
});

test('a zone without a look fails the snapshot instead of drawing nothing on the client',()=>{
  const a=new EnemyArena(()=>.5);
  a.nextSpawn=Infinity;a.startedAt=0;
  const base={id:'z-x',owner:'p',skill:'crossScar',shape:'line',x:0,y:0,born:0,armAt:0,nextAt:0,until:5000,power:1,hitIds:new Set()};
  a.zones.push({...base,look:'crossScar'});
  assert.equal(a.state(100).skillZones[0].look,'crossScar');
  a.zones.push({...base,id:'z-y'});
  assert.throws(()=>a.state(100),/has no look/);
});

const pl=(loadout,augments,spells)=>({_id:'p',x:0,y:0,r:25,hp:100,hpmax:100,lv:1,sw_angle:0,sw_r:65,sw_w:40,sw_h:100,
  augments,loadout,spells,poses:[{sw_angle:Math.PI,sw_r:65,sw_w:1,sw_h:1}]});
const cast=id=>({kind:'cast',id,x:0,y:0,ox:0,oy:0,dx:0,dy:-1});

test('zones created by every augment with every skill and spell carry a registered look',()=>{
  const skillSets=[['reverse','giant','accel','thrust'],['dash','twinBlade','turret','boomerang'],['slam','crossScar','needleRain','iaido'],['sawThrow','parryStance','swordWall']];
  const spellSets=[];
  const spellIds=rules.SPELLS.map(s=>s.id);
  for(let i=0;i<spellIds.length;i+=2)spellSets.push(spellIds.slice(i,i+2));
  const missing=new Set();
  let zones=0;
  for(const augment of rules.AUGMENTS.map(x=>x.id).concat([undefined])){
    const owned=augment?[augment]:[];
    const runs=skillSets.map(s=>({loadout:s,spells:['blink','heal'],casts:s})).concat(spellSets.map(s=>({loadout:['reverse','giant','accel','thrust'],spells:s,casts:s})));
    for(const run of runs){
      const a=new EnemyArena(()=>.5);
      a.reactSpread=0;a.cooldownJitter=0;a.nextSpawn=Infinity;a.startedAt=0;
      const p=pl(run.loadout,owned,run.spells);
      for(let i=0;i<3;i++){const e=a.spawn(p,'charger',0,{x:(i-1)*90,y:-140});e.x=(i-1)*90;e.y=-140;e.hp=e.hpmax=1e6;e.fixed=true;}
      let t=1000;
      for(const id of run.casts){
        a.attack({...p,bursts:[cast(id)]},t);
        for(let k=0;k<12;k++){
          t+=100;a.step([p],t);
          const snapshot=a.state(t).skillZones;
          for(const z of snapshot){
            zones++;
            if(!LOOKS[z.look])missing.add(`${augment||'none'}/${id}: ${z.skill}/${z.tag} look=${z.look}`);
          }
        }
        t+=3000;
      }
    }
  }
  assert.ok(zones>1000,'the scenarios produce zones');
  assert.deepEqual([...missing].slice(0,20),[]);
});

test('every non-part enemy type has a sprite in drawSprites or a Web UI manifest entry',()=>{
  const {TYPES}=require('./enemies');
  const drawSprites=fs.readFileSync(path.join(__dirname,'../../../frontend/src/drawSprites.js'),'utf8');
  const manifestText=fs.readFileSync(path.join(__dirname,'../../../frontend/art-source/effect-image-plan/manifest.json'),'utf8');
  const missing=[];
  for(const [type,spec] of Object.entries(TYPES)){
    if(spec.part)continue;
    const hasSprite=drawSprites.includes(`${type}:`)||drawSprites.includes(`'${type}'`)||drawSprites.includes(`"${type}"`);
    const hasManifest=manifestText.includes(type);
    if(!hasSprite&&!hasManifest)missing.push(type);
  }
  assert.deepEqual(missing,[]);
});
