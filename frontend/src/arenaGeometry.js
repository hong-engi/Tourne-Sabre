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

// Per-enemy body collision ellipse scales [rx/r, ry/r] for player contact only.
// Sword and skill hit detection continues to use the full circular radius e.r.
// Continuously rotating enemies use isotropic circles (rx === ry) sized to their core.
const DEFAULT_ENEMY_BODY=[.72,.72];
const ENEMY_BODY_SCALE={
  alchemist:[.52,.74],balloon:[.52,.60],balloonPart:[.60,.78],banner:[.56,.80],bannerFlag:[.50,.62],
  bell:[.54,.78],bellows:[.46,.64],bladedancer:[.44,.50],bogroot:[.72,.64],bomber:[.48,.48],
  brood:[.62,.62],cannon:[.74,.74],centipede:[.68,.68],charger:[.72,.72],chick:[.45,.45],
  clockJudge:[.45,.78],clockhand:[.48,.64],crab:[.66,.66],debris:[.58,.58],decoy:[.46,.80],
  drum:[.74,.74],duelist:[.50,.78],echoDrummer:[.45,.60],egg:[.76,.84],flea:[.48,.65],
  forge:[.74,.74],galeHunter:[.50,.50],galewing:[.52,.52],gardener:[.54,.82],gateMarshal:[.72,.68],
  gatekeeper:[.74,.82],herald:[.58,.78],hound:[.56,.56],knot:[.74,.74],knotstump:[.50,.74],
  lancer:[.64,.64],lantern:[.50,.68],leech:[.58,.58],maestro:[.50,.80],magnet:[.78,.48],
  marshalGate:[.52,.76],masker:[.46,.80],mender:[.45,.82],mite:[.64,.64],mortarHermit:[.68,.74],
  pendulum:[.44,.76],pillar:[.58,.58],plateStriker:[.72,.56],railCrawler:[.64,.64],railRavager:[.53,.53],
  resobell:[.56,.80],roller:[.55,.55],rootBinder:[.46,.74],rootcrown:[.68,.76],rootlet:[.62,.70],
  rubbleGuard:[.64,.64],rubbleWall:[.72,.46],rollerWheel:[.76,.76],sabreBlade:[.34,.82],sabreSentinel:[.45,.52],salamander:[.58,.58],
  sapling:[.44,.76],scrapCaptain:[.56,.60],scrapper:[.54,.80],sculptor:[.64,.72],seeder:[.54,.58],
  segment:[.60,.60],shellback:[.70,.70],shotbug:[.68,.68],shroom:[.64,.78],sickler:[.62,.78],
  skeleton:[.56,.70],slagWarden:[.72,.68],smith:[.60,.65],snail:[.62,.60],spinner:[.46,.63],
  spitter:[.62,.62],splitter:[.58,.58],sporeShepherd:[.54,.72],stake:[.72,.72],stalker:[.56,.56],
  stormray:[.58,.58],swordsaint:[.56,.64],valveKnight:[.62,.80],vanguard:[.62,.62],ventKeeper:[.50,.72],
  warden:[.60,.78],windCaller:[.44,.64],
};

function enemyBodyScale(type){
  return (type&&ENEMY_BODY_SCALE[type])||DEFAULT_ENEMY_BODY;
}

function enemyHurtbox(x,y,r,type){
  const scale=enemyBodyScale(type),rad=r||20;
  const rx=rad*scale[0],ry=rad*scale[1];
  return {x:x,y:y,rx:rx,ry:ry,halfW:rx,halfH:ry};
}

function playerHurtbox(x,y,r=25){
  const rx=r*.64,ry=r*.896;
  return {x:x,y:y,rx:rx,ry:ry,halfW:rx,halfH:ry};
}

function ellipsesTouch(ax,ay,arx,ary,bx,by,brx,bry,gap){
  const g=gap||0,rx=arx+brx+g,ry=ary+bry+g;
  if(rx<=0||ry<=0)return false;
  const nx=(bx-ax)/rx,ny=(by-ay)/ry;
  return nx*nx+ny*ny<=1;
}

function enemyTouchesPlayer(enemy,player,gap){
  const eb=enemyHurtbox(enemy.x,enemy.y,enemy.r,enemy.type);
  const pb=playerHurtbox(player.x,player.y,player.r||25);
  return ellipsesTouch(eb.x,eb.y,eb.rx,eb.ry,pb.x,pb.y,pb.rx,pb.ry,gap);
}

function ellipseNormal(dx,dy,rx,ry){
  const ux=dx/rx,uy=dy/ry,u=Math.hypot(ux,uy);
  if(u<=1e-12)return {nx:1,ny:0,signedDist:-Math.min(rx,ry),u:0};
  const gx=dx/(rx*rx),gy=dy/(ry*ry),gl=Math.hypot(gx,gy);
  const nx=gx/gl,ny=gy/gl;
  return {nx:nx,ny:ny,signedDist:(1-1/u)*(dx*nx+dy*ny),u:u};
}

function firstEllipseHit(x0,y0,x1,y1,cx,cy,rx,ry){
  if(rx<=0||ry<=0)return null;
  return firstCircleHit(x0/rx,y0/ry,x1/rx,y1/ry,cx/rx,cy/ry,1);
}

function circleTouchesBox(x,y,r,box){
  const rx=(box.rx||box.halfW)+r,ry=(box.ry||box.halfH)+r;
  if(rx<=0||ry<=0)return false;
  const nx=(x-box.x)/rx,ny=(y-box.y)/ry;
  return nx*nx+ny*ny<=1;
}

function orientedBoxTouchesBox(box,x,y,halfW,halfH,c,s){
  const rx=box.rx||box.halfW,ry=box.ry||box.halfH;
  const dx=box.x-x,dy=box.y-y;
  const u0=dx*c+dy*s,v0=-dx*s+dy*c;
  if(Math.abs(u0)>halfW+Math.hypot(rx*c,ry*s))return false;
  if(Math.abs(v0)>halfH+Math.hypot(rx*s,ry*c))return false;
  const cu=Math.max(-halfW,Math.min(halfW,u0));
  const cv=Math.max(-halfH,Math.min(halfH,v0));
  const du=cu-u0,dv=cv-v0;
  const wx=du*c-dv*s,wy=du*s+dv*c;
  if((wx/rx)*(wx/rx)+(wy/ry)*(wy/ry)<=1)return true;
  const hwC=halfW*c,hwS=halfW*s,hhS=halfH*s,hhC=halfH*c;
  const x0=x-hwC+hhS,y0=y-hwS-hhC;
  const x1=x+hwC+hhS,y1=y+hwS-hhC;
  const x2=x+hwC-hhS,y2=y+hwS+hhC;
  const x3=x-hwC-hhS,y3=y-hwS+hhC;
  return firstEllipseHit(x0,y0,x1,y1,box.x,box.y,rx,ry)!==null||
    firstEllipseHit(x1,y1,x2,y2,box.x,box.y,rx,ry)!==null||
    firstEllipseHit(x2,y2,x3,y3,box.x,box.y,rx,ry)!==null||
    firstEllipseHit(x3,y3,x0,y0,box.x,box.y,rx,ry)!==null;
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
  return firstEllipseHit(x0,y0,x1,y1,box.x,box.y,(box.rx||box.halfW)+r,(box.ry||box.halfH)+r);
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
  ENEMY_BODY_SCALE,enemyBodyScale,enemyHurtbox,playerHurtbox,ellipsesTouch,enemyTouchesPlayer,ellipseNormal,firstEllipseHit,
  circleTouchesBox,orientedBoxTouchesBox,firstBoxHit,firstCircleBoxHit};
