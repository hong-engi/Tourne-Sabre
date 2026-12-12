import {CHARGE} from './gameRules';
import {MotionBuffer} from './motion';
test('packet gaps extrapolate only 100ms and clearing removes stale enemies',()=>{
  const m=new MotionBuffer(100);m.push([{id:'a',x:0,y:0,vx:100,vy:0,angle:0}],1000);
  expect(m.sample(2000)[0].x).toBe(10);
  m.clear();expect(m.sample(2000)).toEqual([]);
});

test('charge extrapolation never passes its destination',()=>{
  const m=new MotionBuffer(100);
  m.push([{id:'ai-1',type:'charger',phase:'charge',x:CHARGE.distance-6,y:0,vx:520,vy:0,chargeEndX:CHARGE.distance,chargeEndY:0}],1000);
  const e=m.sample(1500)[0];expect(e.x).toBeLessThanOrEqual(CHARGE.distance);
});

test('invalid motion keeps the last known pose until a valid warp arrives', () => {
  const m = new MotionBuffer(0);
  m.push([{id:'a',x:30,y:40,vx:Infinity}], 0);
  expect(m.sample(25)[0]).toMatchObject({x:30,y:40});

  m.push([{id:'a',x:NaN,y:50,warp:1},{id:'unknown',x:null,y:0}], 50);
  expect(m.sample(75)).toEqual([expect.objectContaining({id:'a',x:30,y:40})]);

  m.push([{id:'a',x:900,y:800,warp:1}], 100);
  expect(m.sample(90)[0]).toMatchObject({x:900,y:800});
});

test('render corrections cannot move an actor in an older snapshot', () => {
  const m = new MotionBuffer(0);
  m.push([{id:'a',x:30,y:40}], 0);
  m.push([], 50);

  m.sample(25)[0].x = 100;

  expect(m.sample(25)[0].x).toBe(30);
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
    return {worst};
  };
  const steady=run(()=>40);
  const frame=200/60;
  expect(steady.worst).toBeLessThan(frame*.15);
  const stalls=run(s=>{const ph=s%1000;return ph<150?40+150-ph:40;});
  expect(stalls.worst).toBeLessThan(frame*.45);
});
