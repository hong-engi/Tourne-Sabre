import {drawEffectSample,drawNativeEffectSampleSprite as sprite} from './mapdraw';

const CELL=3,TRAIL_RADIUS=30;
const EMBER_RADIUS=250,EMBER_DURATION=3000;
const clamp=value=>Math.max(0,Math.min(1,value));
const ink=(rgb,alpha)=>`rgba(${rgb},${clamp(alpha)})`;
const CENTER={x:200,y:124};
export const EFFECT_SAMPLE_SIZE={width:400,height:248};
export const EFFECT_SAMPLE_ART=['art703','emberBloom'];
export const EFFECT_SAMPLE_GROUPS=[['element','속성 이펙트'],['skill','스킬·증강']];

function emberFrame(time){
  return {zones:[{
    ...CENTER,kind:'circle',r:EMBER_RADIUS,look:'emberField',
    id:'preview-emberField',owner:'effect-sample',age:time,armIn:-time,left:EMBER_DURATION-time,
  }]};
}

function frostTrail(time,count){
  const hazards=[];
  const columns=count===6?2:1,rows=count/columns;
  const distance=304/columns;
  const start=Math.max(0,Math.ceil((time-2600)/220)),end=Math.floor(time/220);
  for(let lane=0;lane<count;lane++){
    const col=lane%columns,row=Math.floor(lane/columns);
    for(let i=start;i<=end;i++){
      const born=i*220,age=time-born;
      const travel=(born/12+row*37)%(distance*2);
      const x=Math.round(46+col*distance+Math.min(travel,distance*2-travel));
      const y=Math.round(124+(row-(rows-1)/2)*44+Math.sin(i*.43+lane)*12);
      hazards.push({kind:'circle',style:'frost',vfx:'frost',trail:true,effect:'slow',x,y,r:TRAIL_RADIUS,armIn:-age,left:2600-age});
    }
  }
  return {hazards};
}

// 서리 달팽이 얼음길(띠)·냉기 원과 냉기 변종 자국을 한 화면에 놓아 같은 무늬인지 본다.
function frostShapes(time){
  const age=Math.min(time,1500),left=5000-age;
  const base={style:'frost',effect:'slow',armIn:-age,left};
  const hazards=[
    {...base,kind:'line',x:18,y:58,angle:0,length:270,width:64},
    {...base,kind:'circle',x:322,y:150,r:72,harmful:true},
  ];
  for(let i=0;i<7;i++)hazards.push({...base,kind:'circle',trail:true,x:40+i*34,y:180+Math.round(Math.sin(i*.9)*10),r:TRAIL_RADIUS,left:2600-i*120});
  return {hazards};
}

export const EFFECT_SAMPLES=[
  {id:'frost-trail',group:'element',label:'냉기 경로',duration:5200,initial:2380,frame:frostTrail,detail:'냉기 경로 전체를 밝은 얼음색으로 한 번에 채웁니다.'},
  {id:'frost-shapes',group:'element',label:'냉기 장판 모양',duration:5200,initial:1500,frame:frostShapes,detail:'서리 달팽이 얼음길·냉기 원과 냉기 변종 자국을 같은 무늬로 그립니다.'},
  {id:'ember',group:'skill',label:'잿불 꽃',duration:EMBER_DURATION,zoom:.43,frame:emberFrame,detail:'발동 직후의 불꽃과 바닥에 남는 불길을 비교합니다.'},
];

let emberCirclePaths;
function emberCircle(){
  if(emberCirclePaths)return emberCirclePaths;
  const fill=new Path2D(),edge=new Path2D();
  const first=Math.floor(-EMBER_RADIUS/CELL)*CELL,last=Math.ceil(EMBER_RADIUS/CELL)*CELL;
  const contains=(x,y)=>x*x+y*y<=EMBER_RADIUS*EMBER_RADIUS;
  for(let y=first;y<EMBER_RADIUS;y+=CELL){
    let fillStart=null,edgeStart=null;
    for(let x=first;x<=last;x+=CELL){
      const cx=x+CELL/2,cy=y+CELL/2;
      const inside=x<last&&contains(cx,cy);
      if(inside)fillStart=fillStart??x;
      else if(fillStart!==null){fill.rect(fillStart,y,x-fillStart,CELL);fillStart=null;}
      const onEdge=inside&&!(contains(cx-CELL,cy)&&contains(cx+CELL,cy)&&contains(cx,cy-CELL)&&contains(cx,cy+CELL));
      if(onEdge)edgeStart=edgeStart??x;
      else if(edgeStart!==null){edge.rect(edgeStart,y,x-edgeStart,CELL);edgeStart=null;}
    }
  }
  emberCirclePaths={fill,edge};
  return emberCirclePaths;
}

function drawPixelEmber(ctx,z,reduced){
  const fade=clamp(z.left/300);
  const {fill,edge}=emberCircle();
  ctx.save();
  ctx.translate(z.x,z.y);
  ctx.fillStyle=ink('255,104,40',.12*fade);
  ctx.fill(fill);
  ctx.fillStyle=ink('255,150,68',.50*fade);
  ctx.fill(edge);
  sprite(ctx,'art703',0,0,z.r*2*(48/43),z.age,{reduced,alpha:.92*fade});
  if(z.age<360)sprite(ctx,'emberBloom',0,0,z.r*2,z.age,{reduced,alpha:1-z.age/360});
  ctx.restore();
}

export function drawUpdatedEffectSample(ctx,{hazards,zones},time,reduced){
  if(hazards){
    const trailHazards=hazards.map(h=>({...h,trail:true}));
    drawEffectSample(ctx,{hazards:trailHazards},EFFECT_SAMPLE_SIZE,time,reduced);
  }else for(const z of zones)drawPixelEmber(ctx,z,reduced);
}
