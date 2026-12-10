const {test}=require('node:test');const assert=require('node:assert/strict');
const {EnemyArena}=require('./testArena');
const rules=require('../../../frontend/src/gameRules');
const SK=id=>[...rules.SKILLS,...rules.SPELLS].find(s=>s.id===id);
const p=(extra={})=>({_id:'p',x:0,y:0,r:25,hp:100,lv:1,sw_angle:Math.PI,sw_r:65,sw_w:40,sw_h:100,augments:[],...extra});
test('dash movement hits on both sides at the landing slash width',()=>{
 const a=new EnemyArena(()=>0),dash=SK('blink'),sw_r=65,sw_h=100;
 const width=(25+sw_r+sw_h/2)*Math.sin(dash.sweepHalfAngle);
 const q=p({x:160,spells:['blink']});
 const place=(x,y)=>{const e=a.spawn(q,'stalker');Object.assign(e,{x,y,r:1,hp:500,hpmax:500});return e;};
 const left=place(80,width-2),right=place(80,2-width),outside=place(80,width+2),landing=place(240,width-2);
 const pose=(from,x,progress)=>({blade:'main',x,y:0,sw_angle:-Math.PI/2,sw_r:sw_r+dash.lungeReach*Math.sin(progress*Math.PI),sw_w:40,sw_h,skillState:{dash:true},dashPath:{x:from,y:0,progress,token:500}});
 const first=a.attack({...q,poses:[pose(0,160,.5)]},1000).hits;
 assert.deepEqual(first.map(h=>h.id).sort(),[left.id,right.id].sort());
 assert.ok(first.every(h=>h.damage>0));
 left.x=240;right.x=240;
 const last=a.attack({...q,x:320,poses:[pose(160,320,1)]},1100).hits;
 assert.deepEqual(last.map(h=>h.id),[landing.id]);
 assert.equal(outside.hp,500);
});
test('thrust hits the same tip target once on each leg, even in a batched packet after the skill ends',()=>{
 const a=new EnemyArena(()=>0),q=p({sw_angle:Math.PI,loadout:['thrust','giant','accel','dash']});
 const e=a.spawn(q,'charger',1000,{x:0,y:290});e.hp=e.hpmax=500;
 const pose=leg=>({blade:'main',sw_angle:Math.PI,sw_r:220,sw_w:40,sw_h:100,thrustToken:1,thrustPhase:leg});
 const result=a.attack({...q,poses:[pose('out'),pose('return')]},1000);
 assert.equal(result.hits.filter(h=>h.id===e.id).length,2,'one hit per leg');
 assert.equal(a.attack({...q,poses:[pose('out'),pose('return')]},1100).hits.length,0,'each leg hits at most once');
});
test('a missed thrust leg does not consume its hit before the blade reaches the enemy',()=>{
 const a=new EnemyArena(()=>0),q=p({loadout:['thrust','giant','accel','dash']});
 const e=a.spawn(q,'charger',1000,{x:0,y:290});e.hp=500;
 const pose={blade:'main',sw_angle:Math.PI,sw_r:65,sw_w:40,sw_h:100,thrustToken:1,thrustPhase:'out'};
 assert.equal(a.attack({...q,poses:[pose]},1000).hits.length,0);
 assert.equal(a.attack({...q,poses:[{...pose,sw_r:220}]},1050).hits.filter(h=>h.id===e.id).length,1);
});
