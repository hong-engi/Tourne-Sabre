import {CHARGE} from './gameRules';
import {MotionBuffer} from './motion';
test('positions and swords interpolate between snapshots rather than snapping',()=>{
  const m=new MotionBuffer(100);
  m.push([{id:'a',x:0,y:10,angle:3.1,facing:3.1}],1000);
  m.push([{id:'a',x:10,y:30,angle:-3.1,facing:-3.1}],1100);
  const [p]=m.sample(1150);
  expect(p.x).toBe(5);expect(p.y).toBe(20);expect(p.angle).toBeCloseTo(Math.PI);expect(p.facing).toBeCloseTo(Math.PI);
});
test('packet gaps extrapolate only 100ms and clearing removes stale enemies',()=>{
  const m=new MotionBuffer(100);m.push([{id:'a',x:0,y:0,vx:100,vy:0,angle:0}],1000);
  expect(m.sample(2000)[0].x).toBe(10);
  m.clear();expect(m.sample(2000)).toEqual([]);
});

test('charge telegraph shrinks to a fixed destination with interpolated movement',()=>{
  const {chargeTelegraph}=require('./gameRules');
  const m=new MotionBuffer(100);
  m.push([{id:'ai-1',type:'charger',phase:'charge',x:0,y:0,chargeEndX:CHARGE.distance,chargeEndY:0}],1000);
  m.push([{id:'ai-1',type:'charger',phase:'charge',x:100,y:0,chargeEndX:CHARGE.distance,chargeEndY:0}],1100);
  const early=chargeTelegraph(m.sample(1125)[0]),late=chargeTelegraph(m.sample(1175)[0]);
  expect(early.length).toBe(261);expect(late.length).toBe(211);
  expect(early.endX).toBe(late.endX);
});
test('charge extrapolation stops at its destination and recovery hides the lane',()=>{
  const {chargeTelegraph}=require('./gameRules');const m=new MotionBuffer(100);
  m.push([{id:'ai-1',type:'charger',phase:'charge',x:CHARGE.distance-6,y:0,vx:520,vy:0,chargeEndX:CHARGE.distance,chargeEndY:0}],1000);
  const e=m.sample(1500)[0];expect(e.x).toBe(CHARGE.distance);expect(chargeTelegraph(e).length).toBe(0);
  expect(chargeTelegraph({...e,phase:'recover'})).toBeNull();
});
test('bomber fuseLeft and spitter aim interpolate smoothly between snapshots',()=>{
  const m=new MotionBuffer(100);
  m.push([{id:'b',x:0,y:0,fuseLeft:900,aimX:1,aimY:0}],1000);
  m.push([{id:'b',x:0,y:0,fuseLeft:800,aimX:0,aimY:1}],1100);
  const [s]=m.sample(1150);
  expect(s.fuseLeft).toBeCloseTo(850);
  expect(s.aimX).toBeCloseTo(Math.SQRT1_2,2);
  expect(s.aimY).toBeCloseTo(Math.SQRT1_2,2);
});

test('stampAt reports the server time of what is on screen',()=>{
  const {MotionBuffer}=require('./motion');
  const m=new MotionBuffer(60);
  m.push([{id:'a',x:0,y:0}],1000,5000);
  m.push([{id:'a',x:10,y:0}],1050,5050);
  m.push([{id:'a',x:0,y:0}],1080,5000);
  expect(m.stampAt(1085)).toBeCloseTo(5025);
  expect(m.stampAt(1200)).toBeCloseTo(5050+90);
});

test('a leash warp snaps to the new spot instead of sliding', () => {
  const m = new MotionBuffer(0);
  m.push([{id:'a',x:0,y:0}], 0);
  m.push([{id:'a',x:900,y:0,warp:1}], 100);
  expect(m.sample(50)[0].x).toBe(900);
  m.push([{id:'a',x:1000,y:0,warp:1}], 200);
  expect(m.sample(150)[0].x).toBe(950);
});

// Phones often get 20Hz snapshots in bursts (radio/network stalls, a busy
// main thread). Timed by server stamp with an adaptive delay, enemies keep
// moving at an even speed instead of hitching once per stall.
test('bursty mobile delivery still moves enemies at an even pace', () => {
  const run=lateness=>{
    const m=new MotionBuffer(60),speed=200,arrivals=[];
    for(let s=0;s<6000;s+=50)arrivals.push({s,a:s+lateness(s)});
    arrivals.sort((x,y)=>x.a-y.a);
    let k=0,prev,worst=0;
    for(let now=0;now<6000;now+=1000/60){
      while(k<arrivals.length&&arrivals[k].a<=now){const {s}=arrivals[k++];m.push([{id:'e',x:s*speed/1000,y:0,vx:speed,vy:0}],now,s+90000);}
      const r=m.sample(now)[0];
      if(now>2000&&r&&prev!==undefined)worst=Math.max(worst,Math.abs(r.x-prev-speed/60));
      if(r)prev=r.x;
    }
    return {worst,delay:m.currentDelay()};
  };
  const steady=run(()=>40);
  expect(steady.worst).toBeLessThan(.5);expect(steady.delay).toBeLessThan(75);
  const stalls=run(s=>{const ph=s%1000;return ph<150?40+150-ph:40;});
  expect(stalls.worst).toBeLessThan(1.5);expect(stalls.delay).toBeLessThanOrEqual(200);
});
