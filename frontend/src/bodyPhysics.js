// Shared circle-body physics. Velocities are world units/second.
const {worldLimit,modifiers}=require('./gameRules');
const WORLD_LIMIT=worldLimit();
const RUSH_PHASES=new Set(['charge','dash','lunge','run','pushDash','glide']);
function isRushing(e){return RUSH_PHASES.has(e.phase)||(e.phase==='active'&&(e.type==='shellback'||e.type==='shotbug'));}
function isDashing(e){return isRushing(e)||e.phase==='dashSweep'||e.phase==='rush';}
function pairGap(a,b,contactGap){
  if(!((a.kind==='player'&&b.kind==='enemy')||(a.kind==='enemy'&&b.kind==='player')))return 0;
  const gap=typeof contactGap==='function'?contactGap(a,b):contactGap;
  if(!(gap>0))return 0;
  const enemy=a.kind==='enemy'?a:b;
  return isDashing(enemy)?0:gap;
}
function inverseMass(b){return b.fixed?0:1/(b.mass||Math.max(.5,(b.r/25)**2));}
function key(b){return String(b.id||b._id);}
function hashNormal(ka,kb){
  let hash=0;const text=ka+'|'+kb;for(let i=0;i<text.length;i++)hash=(hash*31+text.charCodeAt(i))>>>0;
  const angle=hash/0xffffffff*Math.PI*2;
  return {x:Math.cos(angle),y:Math.sin(angle),distance:0};
}
function clampBody(b,limit=WORLD_LIMIT){if(b.fixed)return;b.x=Math.max(-limit+b.r,Math.min(limit-b.r,b.x));b.y=Math.max(-limit+b.r,Math.min(limit-b.r,b.y));}
function sweep(a,b,pa,pb,gap=0){
  if(!pa||!pb)return null;
  const rx=pb.x-pa.x,ry=pb.y-pa.y;
  const dx=(b.x-pb.x)-(a.x-pa.x),dy=(b.y-pb.y)-(a.y-pa.y);
  const radius=a.r+b.r+gap,c=rx*rx+ry*ry-radius*radius;
  const aa=dx*dx+dy*dy,bb=2*(rx*dx+ry*dy),disc=bb*bb-4*aa*c;
  if(c<=0||aa<1e-8||disc<0)return null;
  const t=(-bb-Math.sqrt(disc))/(2*aa);
  if(t<0||t>1)return null;
  return {t,pa,pb};
}
const CELL_STRIDE=65536,CELL_BIAS=32768;
const cellHash=(cx,cy)=>(cx+CELL_BIAS)*CELL_STRIDE+(cy+CELL_BIAS);
const NEIGHBORS=[[1,0],[-1,1],[0,1],[1,1]];

function separateBodies(bodies,{previous,impulses=true,iterations=60,ignore,mode,contactGap,maxGap=0}={}){
  const boundary=worldLimit(mode);
  const n=bodies.length;
  if(n<2){if(n===1)clampBody(bodies[0],boundary);return [];}
  const keys=new Array(n),inv=new Array(n);
  let maxR=0;
  for(let i=0;i<n;i++){
    const b=bodies[i];
    keys[i]=key(b);
    inv[i]=inverseMass(b);
    if(b.r>maxR)maxR=b.r;
  }
  const contacts=new Map();
  // Swept tests stop fast bodies swapping sides between simulation ticks.
  if(previous){
    const prev=new Array(n),minX=new Float64Array(n),maxX=new Float64Array(n),minY=new Float64Array(n),maxY=new Float64Array(n);
    for(let i=0;i<n;i++){
      const b=bodies[i],p=previous.get(keys[i]);
      prev[i]=p||null;
      if(p){
        const r=b.r+maxGap;
        minX[i]=(p.x<b.x?p.x:b.x)-r;maxX[i]=(p.x>b.x?p.x:b.x)+r;
        minY[i]=(p.y<b.y?p.y:b.y)-r;maxY[i]=(p.y>b.y?p.y:b.y)+r;
      }
    }
    for(let i=0;i<n;i++){
      const pa=prev[i];if(!pa)continue;
      const a=bodies[i],ax0=minX[i],ax1=maxX[i],ay0=minY[i],ay1=maxY[i],invA=inv[i];
      for(let j=i+1;j<n;j++){
        const pb=prev[j];if(!pb)continue;
        if(invA+inv[j]===0)continue;
        if(ax1<minX[j]||maxX[j]<ax0||ay1<minY[j]||maxY[j]<ay0)continue;
        const b=bodies[j];
        if(ignore&&ignore(a,b))continue;
        const hit=sweep(a,b,pa,pb,pairGap(a,b,contactGap));
        if(!hit)continue;
        if(!a.fixed){a.x=hit.pa.x+(a.x-hit.pa.x)*hit.t;a.y=hit.pa.y+(a.y-hit.pa.y)*hit.t;}
        if(!b.fixed){b.x=hit.pb.x+(b.x-hit.pb.x)*hit.t;b.y=hit.pb.y+(b.y-hit.pb.y)*hit.t;}
      }
    }
  }
  let penetration=0;
  const resolvePair=(i,j)=>{
    const invA=inv[i],invB=inv[j],sum=invA+invB;
    if(!sum)return;
    const a=bodies[i],b=bodies[j];
    const physicalRadius=a.r+b.r,gap=pairGap(a,b,contactGap),radius=physicalRadius+gap,limit=radius+.75;
    const dx=b.x-a.x,dy=b.y-a.y;
    const d2=dx*dx+dy*dy;
    if(d2>limit*limit)return;
    if(ignore&&ignore(a,b))return;
    let nx,ny,d;
    if(d2>1e-16){d=Math.sqrt(d2);nx=dx/d;ny=dy/d;}
    else{const h=hashNormal(keys[i],keys[j]);nx=h.x;ny=h.y;d=0;}
    const ka=keys[i],kb=keys[j];
    const pair=ka<kb?ka+'|'+kb:kb+'|'+ka;
    const closing=((a.vx||0)-(b.vx||0))*nx+((a.vy||0)-(b.vy||0))*ny;
    if(d2<=(physicalRadius+.75)**2&&!contacts.has(pair)){
      const intent=((a.intentVx??a.vx??0)-(b.intentVx??b.vx??0))*nx+((a.intentVy??a.vy??0)-(b.intentVy??b.vy??0))*ny;
      contacts.set(pair,{pair,a,b,nx,ny,closingSpeed:Math.max(0,closing,intent),x:(a.x+b.x)/2,y:(a.y+b.y)/2});
    }
    if(impulses&&closing>0){
      const force=1.2*closing/sum;
      a.vx=(a.vx||0)-force*invA*nx;a.vy=(a.vy||0)-force*invA*ny;
      b.vx=(b.vx||0)+force*invB*nx;b.vy=(b.vy||0)+force*invB*ny;
    }
    const overlap=radius+.25-d;
    if(overlap>0){
      if(overlap>penetration)penetration=overlap;
      const ratioA=overlap*invA/sum,ratioB=overlap*invB/sum;
      a.x-=nx*ratioA;a.y-=ny*ratioA;
      b.x+=nx*ratioB;b.y+=ny*ratioB;
      if(!a.fixed)clampBody(a,boundary);
      if(!b.fixed)clampBody(b,boundary);
    }
  };
  const useGrid=n>16;
  const cellSize=Math.max(80,maxR*2+maxGap+2);
  const invCell=1/cellSize;
  const grid=useGrid?new Map():null;
  const activeCells=useGrid?[]:null;
  for(let pass=0;pass<iterations;pass++){
    penetration=0;
    if(!useGrid){
      for(let i=0;i<n;i++)for(let j=i+1;j<n;j++)resolvePair(i,j);
    }else{
      grid.clear();
      activeCells.length=0;
      for(let i=0;i<n;i++){
        const b=bodies[i];
        const cx=Math.floor(b.x*invCell),cy=Math.floor(b.y*invCell);
        const h=cellHash(cx,cy);
        let bucket=grid.get(h);
        if(!bucket){bucket=[];grid.set(h,bucket);activeCells.push([cx,cy,bucket]);}
        bucket.push(i);
      }
      for(let c=0;c<activeCells.length;c++){
        const cell=activeCells[c],cx=cell[0],cy=cell[1],bucket=cell[2];
        const blen=bucket.length;
        for(let a=0;a<blen;a++)for(let b=a+1;b<blen;b++)resolvePair(bucket[a],bucket[b]);
        for(let k=0;k<4;k++){
          const nb=grid.get(cellHash(cx+NEIGHBORS[k][0],cy+NEIGHBORS[k][1]));
          if(!nb)continue;
          for(let a=0;a<blen;a++)for(let b=0;b<nb.length;b++)resolvePair(bucket[a],nb[b]);
        }
      }
    }
    for(let i=0;i<n;i++)if(!bodies[i].fixed)clampBody(bodies[i],boundary);
    if(penetration<.001)break;
  }
  return Array.from(contacts.values());
}
function predictPlayer(player,obstacles){
  const boundary=worldLimit(player.mode);
  const body={id:player.id,x:player.pos.x,y:player.pos.y,r:player.r,vx:player.speed.x*30,vy:player.speed.y*30};
  const contactGap=modifiers(player.augments).contactGap;
  const nearby=[];
  const pr=player.r||25,px=body.x,py=body.y,pid=player.id;
  for(let i=0;i<obstacles.length;i++){
    const b=obstacles[i];
    if(!(b.hp>0)||b.passThrough||(b.id||b._id)===pid)continue;
    const reach=pr+(b.r||0)+80;
    const dx=b.x-px,dy=b.y-py;
    if(dx*dx+dy*dy<=reach*reach)nearby.push(b);
  }
  if(!nearby.length)return;
  const contacts=new Map();
  const bodyKey=key(body);
  for(let pass=0;pass<20;pass++){
    let penetration=0;
    for(let i=0;i<nearby.length;i++){
      const b=nearby[i];
      const gap=b.type&&contactGap&&!isDashing(b)?contactGap:0;
      const radius=body.r+b.r+gap,limit=radius+.75;
      const dx=b.x-body.x,dy=b.y-body.y;
      const d2=dx*dx+dy*dy;
      if(d2>limit*limit)continue;
      let nx,ny,d;
      if(d2>1e-16){d=Math.sqrt(d2);nx=dx/d;ny=dy/d;}
      else{const h=hashNormal(bodyKey,key(b));nx=h.x;ny=h.y;d=0;}
      const kb=key(b);
      if(!contacts.has(kb))contacts.set(kb,{nx,ny});
      const overlap=radius+.25-d;
      if(overlap>0){
        if(overlap>penetration)penetration=overlap;
        body.x-=nx*overlap;body.y-=ny*overlap;
        clampBody(body,boundary);
      }
    }
    clampBody(body,boundary);
    if(penetration<.001)break;
  }
  player.pos.x=body.x;player.pos.y=body.y;
  contacts.forEach(c=>{
    const into=player.speed.x*c.nx+player.speed.y*c.ny;
    if(into>0){player.speed.x-=into*c.nx;player.speed.y-=into*c.ny;}
  });
}
module.exports={WORLD_LIMIT,inverseMass,separateBodies,predictPlayer,isRushing,isDashing};
