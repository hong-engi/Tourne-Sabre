const TAU=Math.PI*2, EPS=1e-6;
const scaleOf=arena=>arena.scale??1;
const radiusOf=arena=>(arena.to??arena.r)*scaleOf(arena);
const facesByVertices=new WeakMap();

function polygonFaces(arena){
  const vertices=arena.vertices;
  const cached=facesByVertices.get(vertices);
  if(cached)return cached;
  const faces=vertices.map((p,i)=>{
    const q=vertices[(i+1)%vertices.length],dx=q.x-p.x,dy=q.y-p.y,d=Math.hypot(dx,dy);
    const sign=dy*p.x-dx*p.y<0?-1:1;
    const x=dy/d*sign,y=-dx/d*sign;
    return {x,y,limit:x*p.x+y*p.y};
  });
  facesByVertices.set(vertices,faces);
  return faces;
}

function rectRadius(arena,c,s,padding){
  const scale=scaleOf(arena),w=arena.halfWidth*scale-padding,h=arena.halfHeight*scale-padding;
  if(Math.min(w,h)<=0)return 0;
  const r=Math.max(0,arena.corner*scale-padding);
  c=Math.abs(c);s=Math.abs(s);
  const edge=Math.min(w/c,h/s);
  if(!r||c*edge<=w-r||s*edge<=h-r)return edge;
  const x=w-r,y=h-r,along=x*c+y*s,across=x*s-y*c;
  return along+Math.sqrt(Math.max(0,r*r-across*across));
}

function arenaRadiusAt(arena,angle,padding=0){
  const c=Math.cos(angle),s=Math.sin(angle),scale=scaleOf(arena);
  switch(arena.type){
    case 'polygon': {
      let r=Infinity;
      const faces=polygonFaces(arena);
      for(let i=0;i<faces.length;i++){
        const face=faces[i];
        const dot=c*face.x+s*face.y;
        if(dot>EPS)r=Math.min(r,(face.limit*scale-padding)/dot);
      }
      return Math.max(0,r);
    }
    case 'roundedRect': return rectRadius(arena,c,s,padding);
    case 'ellipse': {
      const x=arena.rx*scale,y=arena.ry*scale,fit=Math.max(0,1-padding/Math.min(x,y));
      return fit/Math.hypot(c/x,s/y);
    }
    case 'polarWave': {
      let r=radiusOf(arena);
      for(let i=0;i<arena.waves.length;i++){
        const wave=arena.waves[i];
        const a=wave.frequency*angle+(wave.phase||0);
        r+=wave.amplitude*scale*(wave.sine?Math.sin(a):Math.cos(a));
      }
      return Math.max(0,r-padding);
    }
    default: return Math.max(0,radiusOf(arena)-padding);
  }
}

function getArenaVertices(arena,count=96){
  if(arena.type==='polygon'){
    const scale=scaleOf(arena),points=arena.vertices,steps=Math.ceil(count/points.length),out=[];
    for(let i=0;i<points.length;i++){
      const p=points[i],q=points[(i+1)%points.length];
      for(let j=0;j<steps;j++){
        const t=j/steps;
        out.push({x:arena.x+scale*(p.x+(q.x-p.x)*t),y:arena.y+scale*(p.y+(q.y-p.y)*t)});
      }
    }
    return out;
  }
  return Array.from({length:count},(_,i)=>{
    const angle=TAU*i/count,r=arenaRadiusAt(arena,angle);
    return {x:arena.x+Math.cos(angle)*r,y:arena.y+Math.sin(angle)*r};
  });
}

function arenaExtents(arena){
  const {type}=arena,scale=scaleOf(arena);
  const points=type==='polygon'?arena.vertices.map(p=>({x:p.x*scale,y:p.y*scale})):
    getArenaVertices(Object.assign({},arena,{x:0,y:0}),type==='polarWave'?512:4);
  return points.reduce((edge,p)=>({
    left:Math.max(edge.left,-p.x),right:Math.max(edge.right,p.x),
    top:Math.max(edge.top,-p.y),bottom:Math.max(edge.bottom,p.y),
  }),{left:0,right:0,top:0,bottom:0});
}

function firstCircleHit(x0,y0,x1,y1,cx,cy,r){
  const x=x0-cx,y=y0-cy,dx=x1-x0,dy=y1-y0,c=x*x+y*y-r*r;
  if(c<=0)return 0;
  const a=dx*dx+dy*dy,b=x*dx+y*dy,disc=b*b-a*c;
  if(!a||b>=0||disc<0)return null;
  const t=(-b-Math.sqrt(disc))/a;
  return t<=1?t:null;
}

function playerHurtbox(x,y,r=25){
  return {x,y,halfW:r*.64,halfH:r*.896};
}

function circleTouchesBox(x,y,r,box){
  const dx=Math.max(0,Math.abs(x-box.x)-box.halfW);
  const dy=Math.max(0,Math.abs(y-box.y)-box.halfH);
  return dx*dx+dy*dy<=r*r;
}

function orientedBoxTouchesBox(box,x,y,halfW,halfH,c,s){
  const dx=box.x-x,dy=box.y-y,ac=Math.abs(c),as=Math.abs(s);
  return Math.abs(dx)<=box.halfW+halfW*ac+halfH*as&&
    Math.abs(dy)<=box.halfH+halfW*as+halfH*ac&&
    Math.abs(dx*c+dy*s)<=halfW+box.halfW*ac+box.halfH*as&&
    Math.abs(-dx*s+dy*c)<=halfH+box.halfW*as+box.halfH*ac;
}

function firstBoxHit(x0,y0,x1,y1,x,y,halfW,halfH){
  const dx=x1-x0,dy=y1-y0;
  if ((!dx&&Math.abs(x0-x)>halfW)||(!dy&&Math.abs(y0-y)>halfH)) return null;
  const ax=dx?(x-halfW-x0)/dx:-Infinity,bx=dx?(x+halfW-x0)/dx:Infinity;
  const ay=dy?(y-halfH-y0)/dy:-Infinity,by=dy?(y+halfH-y0)/dy:Infinity;
  const start=Math.max(0,Math.min(ax,bx),Math.min(ay,by));
  return start<=Math.min(1,Math.max(ax,bx),Math.max(ay,by))?start:null;
}

function firstCircleBoxHit(x0,y0,x1,y1,r,box){
  const {x,y,halfW,halfH}=box;
  // The swept circle's edge traces two strips and four rounded corners.
  let hit=Math.min(firstBoxHit(x0,y0,x1,y1,x,y,halfW+r,halfH)??Infinity,
    firstBoxHit(x0,y0,x1,y1,x,y,halfW,halfH+r)??Infinity);
  for(let sx=-1;sx<=1;sx+=2)for(let sy=-1;sy<=1;sy+=2){
    hit=Math.min(hit,firstCircleHit(x0,y0,x1,y1,x+sx*halfW,y+sy*halfH,r)??Infinity);
  }
  return hit===Infinity?null:hit;
}

function wallNormal(arena,angle,radius,padding){
  const epsilon=.001,c=Math.cos(angle),s=Math.sin(angle);
  const slope=(arenaRadiusAt(arena,angle+epsilon,padding)-arenaRadiusAt(arena,angle-epsilon,padding))/(2*epsilon);
  const x=radius*c+s*slope,y=radius*s-c*slope,d=Math.hypot(x,y);
  return d?{x:x/d,y:y/d}:{x:c,y:s};
}

function radialLimit(arena,x,y,padding){
  const dx=x-arena.x,dy=y-arena.y,angle=Math.atan2(dy,dx);
  return Math.hypot(dx,dy)-arenaRadiusAt(arena,angle,padding);
}

function sweepNotch(arena,start,end,r){
  if(radialLimit(arena,start.x,start.y,r)>EPS)return end;
  const dx=end.x-start.x,dy=end.y-start.y,steps=Math.ceil(Math.hypot(dx,dy)/16);
  if(steps<=1)return end;
  for(let i=1;i<=steps;i++){
    let lo=(i-1)/steps,hi=i/steps;
    if(radialLimit(arena,start.x+dx*hi,start.y+dy*hi,r)<=EPS)continue;
    for(let pass=0;pass<12;pass++){
      const mid=(lo+hi)/2;
      if(radialLimit(arena,start.x+dx*mid,start.y+dy*mid,r)>0)hi=mid;
      else lo=mid;
    }
    return {x:start.x+dx*hi,y:start.y+dy*hi};
  }
  return end;
}

function clampArenaPoint(arena,x,y,r=0,{from,obstacles=true,breakable=true}={}){
  const circles=obstacles?arena.obstacles||[]:[],normals=[];
  if(from&&arena.type==='polarWave'){
    const end=sweepNotch(arena,from,{x,y},r);
    x=end.x;y=end.y;
  }
  for(let pass=0;pass<2;pass++){
    if(from){
      let entry=1,hit=null;
      for(let i=0;i<circles.length;i++){
        const o=circles[i];
        if(o.regenAt||(!breakable&&o.breakable))continue;
        if(Math.hypot(from.x-o.x,from.y-o.y)<o.r+r-EPS)continue;
        const t=firstCircleHit(from.x,from.y,x,y,o.x,o.y,o.r+r);
        if(t!==null&&t<entry){entry=t;hit=o;}
      }
      if(hit){
        const hx=from.x+(x-from.x)*entry,hy=from.y+(y-from.y)*entry;
        const d=Math.hypot(hx-hit.x,hy-hit.y),nx=(hit.x-hx)/d,ny=(hit.y-hy)/d;
        const into=Math.max(0,(x-hx)*nx+(y-hy)*ny);
        x-=nx*(into+EPS);y-=ny*(into+EPS);
        normals.push({x:nx,y:ny});
        from={x:hx-nx*EPS,y:hy-ny*EPS};
      }else from=null;
    }
    for(let i=0;i<circles.length;i++){
      const o=circles[i];
      if(o.regenAt||(!breakable&&o.breakable))continue;
      const dx=x-o.x,dy=y-o.y,d=Math.hypot(dx,dy),limit=o.r+r;
      if(d>=limit)continue;
      const nx=d?dx/d:1,ny=d?dy/d:0;
      x=o.x+nx*(limit+EPS);y=o.y+ny*(limit+EPS);
      normals.push({x:-nx,y:-ny});
    }
    const dx=x-arena.x,dy=y-arena.y,d=Math.hypot(dx,dy),angle=Math.atan2(dy,dx);
    const limit=arenaRadiusAt(arena,angle,r);
    if(d>limit){
      x=arena.x+dx/d*limit;y=arena.y+dy/d*limit;
      normals.push(wallNormal(arena,angle,limit,r));
    }
  }
  return {x,y,normals};
}

function limitArenaVelocity(point,velocity){
  let {x,y}=velocity;
  for(let i=0;i<point.normals.length;i++){
    const normal=point.normals[i];
    const dot=x*normal.x+y*normal.y;
    if(dot>0){x-=dot*normal.x;y-=dot*normal.y;}
  }
  return {x,y};
}

// Fixed iron pillars of a theme's normal and elite phases. The arena is open
// (infinite radius), so clampArenaPoint only resolves the pillars. Shared and
// cached: never mutate it.
const STAGE_ARENAS={};
function stageArena(theme){
  if(theme!=='forge')return null;
  if(!STAGE_ARENAS.forge){
    const obstacles=[];
    for(let i=0;i<4;i++){
      const a=(45+90*i)*Math.PI/180;
      obstacles.push({id:`stage-in-${i}`,x:Math.cos(a)*380,y:Math.sin(a)*380,r:44,kind:'iron'});
    }
    for(let i=0;i<8;i++){
      const a=(22.5+45*i)*Math.PI/180;
      obstacles.push({id:`stage-out-${i}`,x:Math.cos(a)*780,y:Math.sin(a)*780,r:44,kind:'iron'});
    }
    STAGE_ARENAS.forge={type:'open',x:0,y:0,r:Infinity,obstacles};
  }
  return STAGE_ARENAS.forge;
}

module.exports={arenaRadiusAt,getArenaVertices,arenaExtents,firstCircleHit,clampArenaPoint,limitArenaVelocity,stageArena,
  playerHurtbox,circleTouchesBox,orientedBoxTouchesBox,firstBoxHit,firstCircleBoxHit};
