// drawLabScene draws the codex training ground: server skill zones, walls,
// decoys and the knight's detached blades, without touching the game map.
import {drawLabScene, drawLabPortrait, addEffect, resetEffects} from './mapdraw';
const skillZoneFx=require('./skillZoneFx');

function fakeContext(){
  const ctx=new Proxy({}, {
    get:(t,k)=>k in t?t[k]:(...args)=>k==='measureText'?{width:10}:k==='getTransform'?{a:1,b:0,c:0,d:1,e:0,f:0}:k==='createLinearGradient'||k==='createRadialGradient'?{addColorStop(){}}:undefined,
    set:(t,k,v)=>{t[k]=v;return true;},
  });
  return ctx;
}

test('lab scenes draw server skill zones, walls, decoys and detached blades', () => {
  resetEffects();
  const zoneDraw=jest.spyOn(skillZoneFx,'draw');
  const wallDraw=jest.spyOn(skillZoneFx,'wall');
  const ctx=fakeContext();
  const player={id:'lab-dummy',pos:{x:0,y:0},speed:{x:0,y:0},r:25,hp:100,hpmax:150,sw_angle:0,sw_r:65,sw_w:40,sw_h:100,
    skills:{book:null},blades:[{blade:'turret-1',x:120,y:0,sw_angle:1,sw_r:20,sw_w:20,sw_h:60}],swordPoses:[]};
  addEffect('levelUp',{x:0,y:0,id:'lab-dummy'},'Lv. 11');
  const scene={type:'codex:crescent',enemies:[],projectiles:[],hazards:[],
    skillZones:[{id:'z1',owner:'lab-dummy',skill:'crescent',look:'crescent',kind:'cone',x:0,y:-50,r:200,angle:-Math.PI/2,spread:1.7,age:40,armIn:-40,left:200}],
    walls:[{id:'w1',owner:'lab-dummy',x:0,y:-120,angle:0,length:220,width:30,left:900}],
    decoys:[{id:'d1',owner:'lab-dummy',x:60,y:40,left:900}]};
  expect(()=>drawLabScene(ctx,scene,{width:640,height:420},1000,{at:1000,player})).not.toThrow();
  const [,zone,opts]=zoneDraw.mock.calls[0];
  expect(zone).toMatchObject({skill:'crescent',kind:'cone'});
  expect(opts.tint).toBe('120,230,220'); // own zones use the player's teal
  expect(wallDraw).toHaveBeenCalled();
  zoneDraw.mockRestore();wallDraw.mockRestore();
});

test('lab scenes draw mirror clones, workshop dolls, reverse afterimage, echo zones, fold and causal-knot ghost', () => {
  resetEffects();
  const ctx=fakeContext();
  const player={id:'lab-dummy',pos:{x:0,y:0},speed:{x:0,y:0},r:25,hp:100,hpmax:150,sw_angle:0,sw_r:65,sw_w:40,sw_h:100,
    augments:['causalKnot','mirror','workshopHeart'],
    skills:{book:{gates:null,anchor:null,garden:null,banner:null,history:[{x:-120,y:40,t:100},{x:0,y:0,t:3200}]}},
    blades:[
      {blade:'clone-1',x:-80,y:-20,sw_angle:.5,sw_r:65,sw_w:40,sw_h:100,born:800,until:2800,duration:2000,faceLeft:true,spinDir:1},
      {blade:'sk-heart-0',sw_angle:1.2,sw_r:40,sw_w:30,sw_h:64,born:500,until:3500,duration:3000,doll:true},
    ],
    swordPoses:[]};
  const scene={type:'codex:mirror',enemies:[],projectiles:[],hazards:[],
    skillZones:[
      {id:'z1',owner:'lab-dummy',skill:'reverse',look:'afterSpin',tag:'afterSpin',kind:'circle',x:0,y:0,r:170,bladeAngle:.4,spinDirection:-1,age:400,armIn:-100,left:200},
      {id:'z2',owner:'lab-dummy',skill:'crescent',look:'crescent',kind:'cone',x:0,y:0,r:0,length:220,spread:1.7,angle:-Math.PI/2,age:300,armIn:300,left:550,echo:'timeSplitter',echoLead:true,castX:0,castY:0},
      {id:'z3',owner:'lab-dummy',skill:'blink',look:'blink',tag:'fold',kind:'circle',x:-60,y:0,r:60,age:150,armIn:-150,left:850,every:200},
    ],
    walls:[],decoys:[{id:'d1',owner:'lab-dummy',x:60,y:40,left:1500}]};
  expect(()=>drawLabScene(ctx,scene,{width:640,height:420},3300,{at:3300,player})).not.toThrow();
});

test('lab scenes and portraits render bannerFlag, decoy, twinB gatekeeper and unknown types without throwing', () => {
  resetEffects();
  const ctx=fakeContext();
  const getContextSpy=jest.spyOn(HTMLCanvasElement.prototype,'getContext').mockImplementation(()=>fakeContext());
  const scene={type:'codex:enemies',dummy:{x:0,y:0,r:25,sw_angle:0,sw_r:65,sw_w:40,sw_h:100},enemies:[
    {id:'e1',type:'bannerFlag',tier:'part',x:0,y:0,r:16,hp:20,hpmax:20,vx:0,vy:0},
    {id:'e2',type:'decoy',tier:'part',x:60,y:0,r:19,hp:1,hpmax:1,vx:0,vy:0,revealed:true},
    {id:'e3',type:'gatekeeper',tier:'elite',twinB:true,x:-60,y:0,r:28,hp:110,hpmax:110,vx:0,vy:0},
    {id:'e4',type:'unknownPart',tier:'part',x:0,y:60,r:16,hp:10,hpmax:10,vx:0,vy:0},
  ],projectiles:[],hazards:[]};
  expect(()=>drawLabScene(ctx,scene,{width:640,height:420},1000)).not.toThrow();
  expect(()=>drawLabPortrait(ctx,{type:'bannerFlag',r:16,hp:20},{width:160,height:160})).not.toThrow();
  getContextSpy.mockRestore();
});

test('boss hazard sprites appear only while the hit area is active', () => {
  const complete=jest.spyOn(HTMLImageElement.prototype,'complete','get').mockReturnValue(true);
  const width=jest.spyOn(HTMLImageElement.prototype,'naturalWidth','get').mockReturnValue(48);
  const height=jest.spyOn(HTMLImageElement.prototype,'naturalHeight','get').mockReturnValue(48);
  const atlasDraw=jest.fn();
  const getContext=jest.spyOn(HTMLCanvasElement.prototype,'getContext').mockImplementation(()=>{
    const buffer=fakeContext();buffer.drawImage=atlasDraw;return buffer;
  });
  const scene={type:'rootcrown',dummy:{x:0,y:0,r:25,sw_angle:0,sw_r:65,sw_w:40,sw_h:100},enemies:[],projectiles:[],hazards:[]};
  const hazard={id:'root',art:'rootBurst',kind:'circle',x:80,y:0,r:42,angle:1.2345,armIn:100,left:250,total:800,harmful:true};
  const ring={id:'echo',art:'resonanceRipple',kind:'ring',x:-80,y:0,from:180,to:60,band:30,gapAngle:1,gapSize:1.2,armIn:100,left:250,total:800,harmful:true};
  try {
    for(const [time,expected] of [[1000,false],[1150,true],[1251,false]]){
      const ctx=fakeContext();ctx.rotate=jest.fn();ctx.clip=jest.fn();ctx.arc=jest.fn();
      drawLabScene(ctx,{...scene,hazards:[hazard,ring]},{width:640,height:420},time,{at:1000});
      expect(ctx.rotate.mock.calls.some(([angle])=>angle===hazard.angle)).toBe(expected);
      if(expected){
        // A 48px-wide test atlas with six cells crops the third 8px cell at x=16.
        expect(atlasDraw.mock.calls.some(args=>args.length===9&&args[1]===16&&args[3]===8)).toBe(true);
        expect(ctx.clip).toHaveBeenCalled();
        // 50 ms into the ring: outer radius is 140 + 15, with the opening at angle 1.
        expect(ctx.arc).toHaveBeenCalledWith(0,0,155,1.6,1+Math.PI*2-.6);
      }
    }
  } finally {
    complete.mockRestore();width.mockRestore();height.mockRestore();getContext.mockRestore();
  }
});

test('processed slam sheets wait for impact, use snapshot time and retain a reduced-motion frame',()=>{
  const complete=jest.spyOn(HTMLImageElement.prototype,'complete','get').mockReturnValue(true);
  const width=jest.spyOn(HTMLImageElement.prototype,'naturalWidth','get').mockReturnValue(64);
  const height=jest.spyOn(HTMLImageElement.prototype,'naturalHeight','get').mockReturnValue(64);
  const atlasDraw=jest.fn();
  const getContext=jest.spyOn(HTMLCanvasElement.prototype,'getContext').mockImplementation(()=>{
    const buffer=fakeContext();buffer.drawImage=atlasDraw;return buffer;
  });
  const scene={dummy:{x:0,y:0,r:25,sw_angle:0,sw_r:65,sw_w:40,sw_h:100},enemies:[],projectiles:[],
    hazards:[{id:'slam-sheet',art:'gatekeeperSlam',kind:'circle',x:80,y:0,r:129,armIn:80,left:240,total:800,harmful:true}]};
  try{
    drawLabScene(fakeContext(),scene,{width:640,height:420},1000,{at:1000});
    expect(atlasDraw.mock.calls.filter(args=>args.length===9)).toHaveLength(0);
    drawLabScene(fakeContext(),scene,{width:640,height:420},1160,{at:1000});
    expect(atlasDraw.mock.calls.some(args=>args.length===9&&args[1]===32&&args[3]===16)).toBe(true);
    atlasDraw.mockClear();
    drawLabScene(fakeContext(),scene,{width:640,height:420},1160,{at:1000,reduced:true});
    expect(atlasDraw.mock.calls.some(args=>args.length===9&&args[1]===16&&args[3]===16)).toBe(true);
    atlasDraw.mockClear();
    drawLabScene(fakeContext(),scene,{width:640,height:420},1241,{at:1000});
    expect(atlasDraw.mock.calls.filter(args=>args.length===9)).toHaveLength(0);
  }finally{
    complete.mockRestore();width.mockRestore();height.mockRestore();getContext.mockRestore();
  }
});
