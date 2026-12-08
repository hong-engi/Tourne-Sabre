import {drawNativeEffectSampleSprite as sprite} from './mapdraw';

const TAU=Math.PI*2,CELL=3;
const clamp=value=>Math.max(0,Math.min(1,value));
const ink=(rgb,alpha)=>`rgba(${rgb},${clamp(alpha)})`;
const WARM='255,120,80',ICE='150,215,255';
const CENTER={x:200,y:124},AIM={x:78,y:143,angle:-.18,length:248,width:42};
export const EFFECT_SAMPLE_SIZE={width:400,height:248};
export const EFFECT_SAMPLE_ART=['art398','localFlame','poisonBubble','art703','art704','art696','art700','emberBloom','art678','electrifiedMark'];
export const EFFECT_SAMPLE_GROUPS=[['shape','기본 도형'],['element','속성 이펙트'],['skill','스킬·증강']];

function warning(shape){
  return time=>({hazards:[{...shape,harmful:true,total:1400,armIn:1400-time,left:2200-time}]});
}
function field(shape,duration){
  return time=>({hazards:[{...shape,total:0,armIn:-time,left:duration-time}]});
}
function zone(look,shape,duration,windup=0){
  return time=>({zones:[{...shape,look,id:`preview-${look}`,owner:'effect-sample',age:time,armIn:windup-time,left:duration-time}]});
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
      hazards.push({kind:'circle',style:'frost',vfx:'frost',x,y,r:30,armIn:-age,left:2600-age});
    }
  }
  return {hazards};
}

export const EFFECT_SAMPLES=[
  {id:'line',group:'shape',label:'직선',duration:2200,frame:warning({kind:'line',...AIM,bar:true}),detail:'직사각형 예고의 폭과 충전 진행을 픽셀 격자에 맞춥니다.'},
  {id:'arrow',group:'shape',label:'화살표',duration:2200,frame:warning({kind:'line',...AIM,arrow:true}),detail:'같은 사거리와 방향을 유지하고 화살촉을 계단형 픽셀로 그립니다.'},
  {id:'circle',group:'shape',label:'원',duration:2200,frame:warning({kind:'circle',...CENTER,r:79}),detail:'반경을 그대로 두고 원의 바깥 윤곽을 픽셀 격자에서 만듭니다.'},
  {id:'ring',group:'shape',label:'고리',duration:2200,frame:warning({kind:'ring',...CENTER,from:76,to:76,band:26,gapAngle:-.18,gapSize:.72,gapCount:2}),detail:'안팎의 경계와 고리에서 비어 있는 방향을 함께 표시합니다.'},
  {id:'cone',group:'shape',label:'부채꼴',duration:2200,frame:warning({kind:'cone',...AIM,spread:.78}),detail:'부채꼴의 사거리와 벌어진 각도를 같은 격자에 맞춥니다.'},
  {id:'frost-trail',group:'element',label:'냉기 경로',duration:5200,initial:2380,frame:frostTrail,detail:'220ms마다 장판이 생겨 2.6초간 남습니다. 오른쪽은 원형 윤곽을 재사용하고 파편을 결정 애니메이션으로 통일합니다.'},
  {id:'frost-field',group:'element',label:'냉기 장판',duration:2600,frame:field({kind:'circle',...CENTER,r:75,style:'frost'},2600),detail:'서리가 깔리는 범위, 결정의 애니메이션과 마지막 페이드를 비교합니다.'},
  {id:'flame',group:'element',label:'불꽃 장판',duration:2400,frame:field({kind:'circle',...CENTER,r:74,style:'fire'},2400),detail:'장판의 밝기 변화와 기존 픽셀 불꽃 프레임을 유지합니다.'},
  {id:'fire-jet',group:'element',label:'화염 분사',duration:2450,frame:field({kind:'cone',...AIM,spread:.82,style:'fire'},2450),detail:'안쪽 그라데이션을 세 가지 픽셀 색으로 표현하고 분사 범위는 같은 각도로 표시합니다.'},
  {id:'poison',group:'element',label:'독 장판',duration:2600,frame:field({kind:'circle',...CENTER,r:75,style:'poison'},2600),detail:'원형 독 장판과 떠오르는 거품을 같은 위치와 시간으로 비교합니다.'},
  {id:'iaido',group:'skill',label:'발도',duration:1200,frame:zone('iaido',{kind:'line',...AIM},1200,600),detail:'준비 중 차오르는 선과 발동 직후의 베기 궤적을 비교합니다.'},
  {id:'wall',group:'skill',label:'검벽',duration:3000,frame:time=>({walls:[{...AIM,owner:'effect-sample',age:time,left:3000-time}]}),detail:'벽의 길이와 폭을 맞추고 기존 검벽 애니메이션을 픽셀 그대로 그립니다.'},
  {id:'ember',group:'skill',label:'잿불 꽃',duration:3000,zoom:.43,frame:zone('emberField',{kind:'circle',...CENTER,r:250},3000),detail:'발동 직후의 불꽃과 바닥에 남는 불길을 비교합니다.'},
  {id:'frost-mail',group:'skill',label:'서리 갑주',duration:3000,zoom:.65,frame:zone('frostMail',{kind:'circle',...CENTER,r:150},3000),detail:'서리 갑주의 원형 범위와 기존 픽셀 시트 프레임을 사용합니다.'},
  {id:'sanctuary',group:'skill',label:'수호 성역',duration:5000,zoom:.61,frame:zone('sanctuary',{kind:'circle',...CENTER,r:160,support:true},5000),detail:'성역의 문양은 기존 시트를 유지하고 범위는 픽셀 윤곽으로 표시합니다.'},
  {id:'lightning',group:'skill',label:'돌격 번개',duration:620,frame:zone('lightningLink',{kind:'line',...AIM,width:80,tag:'blinkBolt'},620),detail:'불규칙하게 깜빡이는 번개 줄기를 꺾인 픽셀 선으로 표현합니다.'},
];

const masks=new Map();
function shapeMask(h,phase){
  const {kind,r=0,from=0,band=0,length=0,width=0,arrow,spread=0,gapSize=0,gapAngle=0,gapCount=1}=h;
  const key=[kind,r,from,band,length,width,!!arrow,spread,gapSize,gapAngle,gapCount,phase].join(':');
  if(masks.has(key))return masks.get(key);
  const outer=kind==='ring'?from+band/2:r;
  const inner=Math.max(0,from-band/2);
  const head=Math.min(length*.42,Math.max(24,width*.9));
  const halfWidth=width/2;
  const lateral=kind==='line'?width:kind==='cone'?length:outer;
  const start=length?0:-outer,end=length||outer;
  const fill=new Path2D(),edge=new Path2D();
  function contains(x,y){
    if(kind==='line'){
      if(x<0||x>length)return false;
      return Math.abs(y)<=(arrow&&length-x<head?width*.82*(length-x)/head:halfWidth);
    }
    const d=x*x+y*y;
    if(kind==='cone')return d<=length*length&&Math.abs(Math.atan2(y,x))<=spread/2;
    if(d>outer*outer||d<inner*inner)return false;
    if(!gapSize)return true;
    const sector=TAU/gapCount,angle=Math.atan2(y,x)-gapAngle;
    return Math.abs(angle-Math.round(angle/sector)*sector)>=gapSize/2;
  }
  const firstX=Math.floor(start/CELL)*CELL,lastX=Math.ceil(end/CELL)*CELL;
  for(let y=Math.floor(-lateral/CELL)*CELL;y<lateral;y+=CELL){
    let fillStart=null,edgeStart=null;
    for(let x=firstX;x<=lastX;x+=CELL){
      const cx=x+CELL/2,cy=y+CELL/2;
      const inside=x<lastX&&contains(cx,cy);
      if(inside)fillStart=fillStart??x;
      else if(fillStart!==null){fill.rect(fillStart,y,x-fillStart,CELL);fillStart=null;}
      let onEdge=inside&&!(contains(cx-CELL,cy)&&contains(cx+CELL,cy)&&contains(cx,cy-CELL)&&contains(cx,cy+CELL));
      if(onEdge&&phase>=0){
        const along=kind==='circle'||kind==='ring'?Math.atan2(cy,cx)*outer+TAU*outer:
          cx<CELL*2||cx>length-CELL*2?Math.abs(cy):cx;
        onEdge=Math.floor(along/CELL+phase)%5<3;
      }
      if(onEdge)edgeStart=edgeStart??x;
      else if(edgeStart!==null){edge.rect(edgeStart,y,x-edgeStart,CELL);edgeStart=null;}
    }
  }
  const mask={fill,edge};
  masks.set(key,mask);
  return mask;
}

function shape(ctx,h,fill,edge,phase=-1){
  const paths=shapeMask(h,phase);
  if(fill){ctx.fillStyle=fill;ctx.fill(paths.fill);}
  if(edge){ctx.fillStyle=edge;ctx.fill(paths.edge);}
}

function pixelRect(ctx,x,y,w,h,color){
  const left=Math.round(x/CELL)*CELL,top=Math.round(y/CELL)*CELL;
  ctx.fillStyle=color;
  ctx.fillRect(left,top,Math.max(CELL,Math.round((x+w-left)/CELL)*CELL),Math.max(CELL,Math.round((y+h-top)/CELL)*CELL));
}

function frost(ctx,h,reduced){
  const fade=clamp(h.left/900),seed=(h.x*13+h.y*7)%100;
  shape(ctx,h,ink(ICE,.15*fade),ink('175,230,255',.58*fade));
  for(let i=0;i<3;i++){
    const a=seed+i*2.1,d=h.r*(.25+i*.19);
    sprite(ctx,'art398',Math.round(Math.cos(a)*d),Math.round(Math.sin(a)*d),h.r*.46,-h.armIn+i*140,{reduced,alpha:.48*fade});
  }
}

function flame(ctx,h,time,reduced){
  const fade=clamp(h.left/700),pulse=reduced?.5:.5+.5*Math.sin(time/75);
  const seed=Math.abs(Math.round(h.x*11+h.y*17))%100;
  if(h.kind==='circle'){
    shape(ctx,h,ink('255,125,45',(.19+.05*pulse)*fade),ink('255,166,90',.68*fade));
    for(let i=0;i<(reduced?2:5);i++){
      const a=seed+i*1.26,d=h.r*(.25+(i%3)*.22);
      sprite(ctx,'localFlame',Math.cos(a)*d,Math.sin(a)*d-8,32,time+i*70,{reduced,alpha:.8*fade});
    }
    return;
  }
  const growth=reduced?1:1-Math.pow(1-clamp(-h.armIn/350),2);
  shape(ctx,h,null,ink('255,189,124',.62+.3*fade));
  if(!growth)return;
  ctx.save();ctx.scale(growth,growth);
  shape(ctx,h,ink('230,73,28',.30*fade));
  shape(ctx,{...h,length:h.length*.82,spread:h.spread*.83},ink('255,148,45',.36*fade));
  shape(ctx,{...h,length:h.length*.53,spread:h.spread*.64},ink('255,229,137',.44*fade));
  ctx.restore();
  for(let i=0;i<(reduced?3:8);i++){
    const age=reduced?(i+.5)/3:(time/620+seed*.13+i*.17)%1;
    const a=((i%5)-2)*h.spread*.19*Math.min(1,.4+age),d=h.length*growth*(.08+age*.82);
    sprite(ctx,'localFlame',Math.cos(a)*d,Math.sin(a)*d-6,18+age*18,time+i*70+seed*7,{reduced,alpha:(1-age*.7)*.9*fade});
  }
}

function pixelHazard(ctx,h,time,reduced){
  ctx.save();ctx.translate(h.x,h.y);ctx.rotate(h.angle||0);
  if(h.armIn>0){
    const charge=clamp(1-h.armIn/h.total),phase=reduced?0:Math.floor(time/120)%5;
    shape(ctx,h,ink(WARM,.08+.20*charge),ink('255,178,139',.6+.34*charge),phase);
    if(h.bar&&charge>0)pixelRect(ctx,0,-h.width/2,h.length*charge,h.width,ink('255,178,139',.42));
  }else if(h.style==='frost')frost(ctx,h,reduced);
  else if(h.style==='fire')flame(ctx,h,time,reduced);
  else if(h.style==='poison'){
    const fade=clamp(h.left/900),seed=Math.abs(Math.round(h.x*13+h.y*7))%100;
    shape(ctx,h,ink('150,85,200',.20*fade),ink('195,135,235',.58*fade));
    for(let i=0;i<(reduced?2:6);i++){
      const age=reduced?.4:(time/900+seed*.1+i*.19)%1;
      const a=seed+i*1.05,d=h.r*(.2+(i%3)*.24);
      sprite(ctx,'poisonBubble',Math.cos(a)*d,Math.sin(a)*d-age*10,16,age*400,{reduced,alpha:.8*fade});
    }
  }else{
    const pulse=reduced?.5:.5+.5*Math.sin(time/100);
    shape(ctx,h.arrow?{...h,arrow:false}:h,ink(WARM,.22+.08*pulse),ink('255,204,167',.86));
  }
  ctx.restore();
}

function pixelIaido(ctx,z,reduced){
  const teal='120,230,220',white='240,255,255';
  if(z.armIn>0){
    const charge=clamp(z.age/600);
    shape(ctx,z,ink(teal,.08+.24*charge));
    if(charge>0){
      pixelRect(ctx,0,-6,z.length*charge,12,ink(teal,.32+.48*charge));
      pixelRect(ctx,0,-1.5,z.length*charge,3,ink(white,.46+.5*charge));
    }
    return;
  }
  const progress=clamp(1-z.left/600),fade=Math.pow(1-progress,1.35),flash=clamp(1-progress*3.8);
  shape(ctx,z,ink(teal,.18*fade));
  for(let x=0;x<z.length;x+=CELL){
    const p=x/z.length,wing=Math.max(0,Math.min(p/.19,(1-p)/.3));
    const breadth=z.width*(reduced?.19:.19+.3*progress)*wing;
    const rim=Math.round(breadth/CELL)*CELL;
    pixelRect(ctx,x,-rim,CELL,Math.max(CELL,rim*.55),ink(teal,.78*fade));
    if(rim>0)pixelRect(ctx,x,rim*.45,CELL,rim*.55,ink(teal,.78*fade));
  }
  pixelRect(ctx,0,-3,z.length,6,ink(white,(.36+.6*flash)*fade));
}

function pixelBolt(ctx,z,reduced){
  const fade=clamp(z.left/180),flick=reduced?0:Math.floor(z.age/60);
  shape(ctx,z,ink('255,236,140',.17*fade));
  const segments=Math.max(6,Math.round(z.length/16));
  const offset=i=>Math.round(Math.sin(i*7.39+flick*3.72)*Math.sin(Math.PI*i/segments)*z.width*.39/CELL)*CELL;
  for(let i=0;i<segments;i++){
    const y=offset(i),dy=offset(i+1)-y,start=z.length*i/segments,end=z.length*(i+1)/segments;
    for(let x=Math.round(start/CELL)*CELL;x<end;x+=CELL){
      const step=Math.round((y+dy*(x-start)/(end-start))/CELL)*CELL;
      const prev=Math.round((y+dy*Math.max(0,x-start-CELL)/(end-start))/CELL)*CELL;
      pixelRect(ctx,x,Math.min(step,prev)-CELL,CELL,Math.abs(step-prev)+CELL*3,ink('255,220,101',.7*fade));
      pixelRect(ctx,x,Math.min(step,prev),CELL,Math.abs(step-prev)+CELL,ink('255,255,240',fade));
    }
  }
  for(const x of [0,z.length])sprite(ctx,'electrifiedMark',x,0,40,z.age,{reduced,alpha:fade});
}

function pixelZone(ctx,z,reduced){
  const fade=clamp(z.left/(z.look==='emberField'?300:180));
  ctx.save();ctx.translate(z.x,z.y);ctx.rotate(z.angle||0);
  if(z.look==='iaido')pixelIaido(ctx,z,reduced);
  else if(z.look==='lightningLink')pixelBolt(ctx,z,reduced);
  else{
    const art={emberField:'art703',frostMail:'art704',sanctuary:'art696'}[z.look];
    const color={emberField:'255,150,68',frostMail:ICE,sanctuary:'105,232,160'}[z.look];
    if(z.look==='emberField')shape(ctx,z,ink('255,104,40',.12*fade),ink(color,.50*fade));
    sprite(ctx,art,0,0,z.r*2*(48/43),z.age,{reduced,alpha:.92*fade});
    if(z.look==='emberField'&&z.age<360)sprite(ctx,'emberBloom',0,0,z.r*2,z.age,{reduced,alpha:1-z.age/360});
    if(z.look!=='emberField')shape(ctx,z,null,ink(color,.45*fade));
  }
  ctx.restore();
}

export function drawPixelEffectSample(ctx,{hazards=[],zones=[],walls=[]},time,reduced){
  for(const h of hazards)pixelHazard(ctx,h,time,reduced);
  for(const z of zones)pixelZone(ctx,z,reduced);
  for(const w of walls){
    ctx.save();ctx.translate(w.x,w.y);ctx.rotate(w.angle);
    shape(ctx,{kind:'line',...w},ink('120,200,255',.10));
    const count=Math.max(1,Math.ceil(w.length/Math.max(48,w.width*3))),length=w.length/count;
    for(let i=0;i<count;i++)sprite(ctx,'art700',(i+.5)*length,0,length,w.age,{height:w.width*1.15,reduced,alpha:.92});
    ctx.restore();
  }
}
