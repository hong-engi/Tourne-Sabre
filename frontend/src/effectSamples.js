import {drawNativeEffectSampleSprite as sprite} from './mapdraw';

const TAU=Math.PI*2,CELL=3,WINDUP_MS=1400,TRAIL_RADIUS=30,TRAIL_FADE_MS=1400;
const clamp=value=>Math.max(0,Math.min(1,value));
const ink=(rgb,alpha)=>`rgba(${rgb},${clamp(alpha)})`;
const WARM='255,120,80',ICE='150,215,255';
const CENTER={x:200,y:124},AIM={x:78,y:143,angle:-.18,length:248,width:42};
export const EFFECT_SAMPLE_SIZE={width:400,height:248};
export const EFFECT_SAMPLE_ART=['art398','localFlame','poisonBubble','art703','art704','art696','art700','emberBloom','art678','electrifiedMark'];
export const EFFECT_SAMPLE_GROUPS=[['shape','기본 도형'],['element','속성 이펙트'],['skill','스킬·증강']];

function warning(shape,duration=2200){
  return time=>({hazards:[{...shape,harmful:true,total:WINDUP_MS,armIn:WINDUP_MS-time,left:duration-time}]});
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
      hazards.push({kind:'circle',style:'frost',vfx:'frost',x,y,r:TRAIL_RADIUS,armIn:-age,left:2600-age});
    }
  }
  return {hazards,trail:true};
}

export const EFFECT_SAMPLES=[
  {id:'line',group:'shape',label:'직선',duration:2200,frame:warning({kind:'line',...AIM,bar:true}),detail:'직사각형 예고의 폭과 충전 진행을 픽셀 격자에 맞춥니다.'},
  {id:'arrow',group:'shape',label:'화살표',duration:WINDUP_MS,frame:warning({kind:'line',...AIM,width:56,arrow:true},WINDUP_MS),detail:'돌진 예고를 비교합니다. 픽셀 시안은 화살촉과 안쪽 면이 함께 밝아집니다.'},
  {id:'circle',group:'shape',label:'원',duration:2200,frame:warning({kind:'circle',...CENTER,r:79}),detail:'반경을 그대로 두고 원의 바깥 윤곽을 픽셀 격자에서 만듭니다.'},
  {id:'ring',group:'shape',label:'고리',duration:2200,frame:warning({kind:'ring',...CENTER,from:76,to:76,band:26,gapAngle:-.18,gapSize:.72,gapCount:2}),detail:'안팎의 경계와 고리에서 비어 있는 방향을 함께 표시합니다.'},
  {id:'cone',group:'shape',label:'부채꼴',duration:2200,frame:warning({kind:'cone',...AIM,spread:.78}),detail:'부채꼴의 사거리와 벌어진 각도를 같은 격자에 맞춥니다.'},
  {id:'frost-trail',group:'element',label:'냉기 경로',duration:5200,initial:2380,frame:frostTrail,detail:'겹친 경로는 테두리 없이 같은 색으로 이어집니다. 사라지기 1.4초 전부터 서서히 옅어집니다.'},
  {id:'frost-field',group:'element',label:'냉기 장판',duration:2600,frame:field({kind:'circle',...CENTER,r:75,style:'frost'},2600),detail:'가운데에서 여섯 방향으로 뻗은 큰 눈 결정이 장판 위에 그대로 유지됩니다.'},
  {id:'flame',group:'element',label:'불꽃 장판',duration:2400,frame:field({kind:'circle',...CENTER,r:74,style:'fire'},2400),detail:'그을린 바닥 사이로 불길이 이어지고 가운데에서 불꽃이 솟습니다.'},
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
function shapeMask(h){
  const {kind,r=0,from=0,band=0,length=0,width=0,arrow,spread=0,gapSize=0,gapAngle=0,gapCount=1}=h;
  const key=[kind,r,from,band,length,width,!!arrow,spread,gapSize,gapAngle,gapCount].join(':');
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
      const onEdge=inside&&!(contains(cx-CELL,cy)&&contains(cx+CELL,cy)&&contains(cx,cy-CELL)&&contains(cx,cy+CELL));
      if(onEdge)edgeStart=edgeStart??x;
      else if(edgeStart!==null){edge.rect(edgeStart,y,x-edgeStart,CELL);edgeStart=null;}
    }
  }
  const mask={fill,edge};
  masks.set(key,mask);
  return mask;
}

function shape(ctx,h,fill,edge){
  const paths=shapeMask(h);
  if(fill){ctx.fillStyle=fill;ctx.fill(paths.fill);}
  if(edge){ctx.fillStyle=edge;ctx.fill(paths.edge);}
}

function pixelRect(ctx,x,y,w,h,color){
  const left=Math.round(x/CELL)*CELL,top=Math.round(y/CELL)*CELL;
  ctx.fillStyle=color;
  ctx.fillRect(left,top,Math.max(CELL,Math.round((x+w-left)/CELL)*CELL),Math.max(CELL,Math.round((y+h-top)/CELL)*CELL));
}

const TRAIL_LEVELS=32;
const trailColumns=Math.ceil(EFFECT_SAMPLE_SIZE.width/CELL);
const trailRows=Math.ceil(EFFECT_SAMPLE_SIZE.height/CELL);
const trailCoverage=new Uint8Array(trailColumns*trailRows);
const trailHalfRows=Array.from({length:2*TRAIL_RADIUS/CELL},(_,i)=>{
  const y=(i+.5)*CELL-TRAIL_RADIUS;
  return Math.round(Math.sqrt(TRAIL_RADIUS**2-y*y)/CELL);
});

function addPixelRun(paths,level,start,end,row){
  if(!paths[level])paths[level]=new Path2D();
  paths[level].rect(start*CELL,row*CELL,(end-start)*CELL,CELL);
}

function frostTrailCoverage(ctx,hazards){
  trailCoverage.fill(0);
  for(const {x,y,left} of hazards){
    const level=Math.round(TRAIL_LEVELS*clamp(left/TRAIL_FADE_MS));
    if(level===0)continue;
    const center=Math.round(x/CELL),top=Math.round((y-TRAIL_RADIUS)/CELL);
    for(let i=0;i<trailHalfRows.length;i++){
      const row=top+i;
      if(row<0||row>=trailRows)continue;
      const offset=row*trailColumns,half=trailHalfRows[i];
      const start=Math.max(0,center-half),end=Math.min(trailColumns,center+half);
      // Keep the freshest coverage in each cell so overlaps never brighten.
      for(let col=start;col<end;col++){
        const index=offset+col;
        if(level>trailCoverage[index])trailCoverage[index]=level;
      }
    }
  }

  const paths=[];
  for(let row=0;row<trailRows;row++){
    let previous=0,start=0;
    for(let col=0;col<=trailColumns;col++){
      const level=col===trailColumns?0:trailCoverage[row*trailColumns+col];
      if(level===previous)continue;
      if(previous)addPixelRun(paths,previous,start,col,row);
      start=col;
      previous=level;
    }
  }
  paths.forEach((path,level)=>{
    ctx.fillStyle=ink('112,189,234',.56*level/TRAIL_LEVELS);
    ctx.fill(path);
  });
}

function rasterPalette(radius,levelAt){
  const paths=[],extent=Math.ceil(radius/CELL);
  for(let row=-extent;row<extent;row++){
    const y=(row+.5)*CELL/radius;
    let previous=0,start=-extent;
    for(let col=-extent;col<=extent;col++){
      const level=col===extent?0:levelAt((col+.5)*CELL/radius,y);
      if(level===previous)continue;
      if(previous)addPixelRun(paths,previous,start,col,row);
      start=col;
      previous=level;
    }
  }
  return paths;
}

function paintPalette(ctx,paths,colors){
  paths.forEach((path,level)=>{
    ctx.fillStyle=colors[level-1];
    ctx.fill(path);
  });
}

const crystals=new Map();
const ICE_COLORS=['#30638780','#579cce','#98ddf8','#e5faff'];
function frostField(ctx,h){
  if(!crystals.has(h.r)){
    const arms=[];
    for(let i=0;i<6;i++){
      const angle=-Math.PI/2+i*TAU/6;
      arms.push([Math.cos(angle),Math.sin(angle)]);
    }
    crystals.set(h.r,rasterPalette(h.r,(x,y)=>{
      const distance=Math.hypot(x,y);
      if(distance<.08)return 4;
      let nearest=Infinity;
      for(const [dx,dy] of arms){
        const forward=x*dx+y*dy,across=Math.abs(y*dx-x*dy);
        if(forward<0)continue;
        if(forward<=.92)nearest=Math.min(nearest,across+.045*forward);
        if(forward>=.35&&forward<=.58&&across<.25){
          nearest=Math.min(nearest,Math.abs(across-(forward-.35)*1.05)+.032);
        }
        if(forward>=.61&&forward<=.78&&across<.16){
          nearest=Math.min(nearest,Math.abs(across-(forward-.61)*.9)+.048);
        }
      }
      const innerRim=Math.abs(distance-.16)<.025;
      if(innerRim||nearest<.047)return 4;
      if(nearest<.08)return 3;
      if(nearest<.108)return 2;
      return distance<.74+.09*Math.cos(Math.atan2(y,x)*6)?1:0;
    }));
  }
  ctx.globalAlpha*=clamp(h.left/550);
  paintPalette(ctx,crystals.get(h.r),ICE_COLORS);
}

const FIRE_COLORS=['#421b247c','#6b251bbb','#a82d18e6','#df4a14','#ff7818','#ffae27','#ffde67','#fff2b4'];
const FIRE_TONGUES=[
  // Horizontal center, base height, height, and half-width in units of the radius.
  [-.53,.10,.65,.19],[-.35,.29,.83,.28],[-.13,.34,1.10,.31],
  [.10,.29,.90,.33],[.35,.28,1.02,.25],[.53,.10,.65,.21],[.04,.02,.92,.27],
];
const FIRE_FRAMES=10,FIRE_FRAME_MS=100;
const fireFields=new Map();
function fireField(ctx,h,reduced){
  const age=-h.armIn;
  const frame=reduced?2:Math.floor(age/FIRE_FRAME_MS)%FIRE_FRAMES;
  const cacheKey=`${h.r}:${frame}`;
  if(!fireFields.has(cacheKey)){
    const phase=frame/FIRE_FRAMES*TAU;
    const tongues=FIRE_TONGUES.map(([x,base,height,width],i)=>({
      x,base,width,height:height*(.92+.13*Math.sin(phase*2+i*2.5)),
      bend:.12*Math.sin(phase+i*2.1),wave:phase+i*.95,
    }));
    fireFields.set(cacheKey,rasterPalette(h.r,(x,y)=>{
      const distance=Math.hypot(x,y);
      if(distance>.99)return 0;
      const angle=Math.atan2(y,x);
      const rim=.82+.09*Math.sin(angle*7)+.06*Math.cos(angle*11+1.5);
      const vein=Math.pow(Math.abs(Math.cos(angle*4+distance*6+Math.sin(angle*3+distance*13))),11);
      const heat=Math.max(0,1-distance/rim);
      let glow=distance<rim?.10+heat*.15+vein*(.22+.30*heat)*(.83+.17*Math.sin(phase+distance*5)):0;
      for(const {x:origin,base,height,width,bend,wave} of tongues){
        const rise=(base-y)/height;
        if(rise<0||rise>=1)continue;
        const half=width*Math.pow(1-rise,.66)*(.67+.28*Math.sin(Math.PI*rise));
        const wavering=(bend+.07*Math.sin(wave+rise*8))*rise;
        const edge=Math.abs(x-origin-wavering)/half;
        if(edge<1)glow=Math.max(glow,(.54+.48*(1-edge))*(1-.27*rise));
      }
      return Math.min(FIRE_COLORS.length,Math.ceil(glow*FIRE_COLORS.length));
    }));
  }
  ctx.globalAlpha*=clamp(h.left/520);
  paintPalette(ctx,fireFields.get(cacheKey),FIRE_COLORS);
}

function fireJet(ctx,h,time,reduced){
  const fade=clamp(h.left/700);
  const seed=Math.abs(Math.round(h.x*11+h.y*17))%100;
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
    const charge=clamp(1-h.armIn/h.total),pulse=reduced?.65:.5-.5*Math.cos(TAU*time/880);
    shape(ctx,h,ink(WARM,.07+.13*charge+.11*pulse),ink('255,178,139',.42+.17*charge+.32*pulse));
    if(h.bar&&charge>0)pixelRect(ctx,0,-h.width/2,h.length*charge,h.width,ink('255,178,139',.42));
  }else if(h.style==='frost')frostField(ctx,h);
  else if(h.style==='fire'){
    if(h.kind==='circle')fireField(ctx,h,reduced);
    else fireJet(ctx,h,time,reduced);
  }else if(h.style==='poison'){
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

export function drawPixelEffectSample(ctx,{hazards=[],zones=[],walls=[],trail=false},time,reduced){
  if(trail)frostTrailCoverage(ctx,hazards);
  else for(const h of hazards)pixelHazard(ctx,h,time,reduced);
  for(const z of zones)pixelZone(ctx,z,reduced);
  for(const w of walls){
    ctx.save();ctx.translate(w.x,w.y);ctx.rotate(w.angle);
    shape(ctx,{kind:'line',...w},ink('120,200,255',.10));
    const count=Math.max(1,Math.ceil(w.length/Math.max(48,w.width*3))),length=w.length/count;
    for(let i=0;i<count;i++)sprite(ctx,'art700',(i+.5)*length,0,length,w.age,{height:w.width*1.15,reduced,alpha:.92});
    ctx.restore();
  }
}
