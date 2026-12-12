const {worldLimit,modifiers}=require('./gameRules');
const {playerHurtbox,enemyHurtbox,ellipseNormal,firstEllipseHit}=require('./arenaGeometry');
const WORLD_LIMIT=worldLimit();
const CONTACT_TOLERANCE=.75;
const RUSH_PHASES=new Set(['charge','dash','lunge','dive','run','pushDash','glide','guardRush','enrageDash']);
function isRushing(e){return RUSH_PHASES.has(e.phase)||(e.phase==='active'&&(e.type==='shellback'||e.type==='shotbug'));}
function isDashing(e){return isRushing(e)||e.phase==='dashSweep'||e.phase==='rush';}
function hasIntangibleBody(e){return e.type==='lancer'&&e.phase==='dash';}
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
function pairEllipse(a,b){
  if(a.kind!=='player'&&b.kind!=='player')return null;
  if(a.kind==='player'&&b.kind==='player'){
    const pa=playerHurtbox(0,0,a.r),pb=playerHurtbox(0,0,b.r);
    return {rx:pa.rx+pb.rx,ry:pa.ry+pb.ry};
  }
  const p=a.kind==='player'?a:b,e=a.kind==='player'?b:a;
  const pb=playerHurtbox(0,0,p.r);
  const eb=e.type?enemyHurtbox(0,0,e.r,e.type):{rx:e.r,ry:e.r};
  return {rx:pb.rx+eb.rx,ry:pb.ry+eb.ry};
}
function sweep(a,b,pa,pb,gap=0){
  const rx=pb.x-pa.x,ry=pb.y-pa.y;
  const dx=(b.x-pb.x)-(a.x-pa.x),dy=(b.y-pb.y)-(a.y-pa.y);
  if(!Number.isFinite(rx)||!Number.isFinite(ry)||!Number.isFinite(dx)||!Number.isFinite(dy))return null;
  const ell=pairEllipse(a,b);
  if(ell){
    const erx=ell.rx+gap,ery=ell.ry+gap;
    const t=firstEllipseHit(rx,ry,rx+dx,ry+dy,0,0,erx,ery);
    if(t===null||t===0)return null;
    const n=ellipseNormal(rx+dx*t,ry+dy*t,erx,ery);
    return {t:t,nx:n.nx,ny:n.ny,remainingInward:Math.max(0,-(dx*n.nx+dy*n.ny)*(1-t))};
  }
  const radius=a.r+b.r+gap,c=rx*rx+ry*ry-radius*radius;
  const aa=dx*dx+dy*dy,bb=2*(rx*dx+ry*dy),disc=bb*bb-4*aa*c;
  if(!(c>0&&aa>=1e-8&&disc>=0))return null;
  const t=(-bb-Math.sqrt(disc))/(2*aa);
  if(!(t>=0&&t<=1))return null;
  const nx=(rx+dx*t)/radius,ny=(ry+dy*t)/radius;
  return {t,nx,ny,remainingInward:Math.max(0,-(dx*nx+dy*ny)*(1-t))};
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
    maxR=Math.max(maxR,b.kind==='player'?playerHurtbox(0,0,b.r).halfH:b.r);
  }
  const contacts=new Map();
  const respondToContact=(i,j,nx,ny,x,y,report)=>{
    const a=bodies[i],b=bodies[j];
    const closing=((a.vx||0)-(b.vx||0))*nx+((a.vy||0)-(b.vy||0))*ny;
    if(report){
      const ka=keys[i],kb=keys[j],pair=ka<kb?ka+'|'+kb:kb+'|'+ka;
      if(!contacts.has(pair)){
        const intent=((a.intentVx??a.vx??0)-(b.intentVx??b.vx??0))*nx+((a.intentVy??a.vy??0)-(b.intentVy??b.vy??0))*ny;
        contacts.set(pair,{pair,a,b,nx,ny,closingSpeed:Math.max(0,closing,intent),x,y});
      }
    }
    if(impulses&&closing>0){
      const force=1.2*closing/(inv[i]+inv[j]);
      a.vx=(a.vx||0)-force*inv[i]*nx;a.vy=(a.vy||0)-force*inv[i]*ny;
      b.vx=(b.vx||0)+force*inv[j]*nx;b.vy=(b.vy||0)+force*inv[j]*ny;
    }
  };
  // Swept tests stop fast bodies swapping sides between simulation ticks.
  if(previous){
    const prev=new Array(n),minX=new Float64Array(n),maxX=new Float64Array(n),minY=new Float64Array(n),maxY=new Float64Array(n);
    for(let i=0;i<n;i++){
      const b=bodies[i],p=previous.get(keys[i]);
      if(p&&Number.isFinite(b.x)&&Number.isFinite(b.y)&&Number.isFinite(p.x)&&Number.isFinite(p.y)){
        prev[i]=p;
        const r=(b.kind==='player'?playerHurtbox(0,0,b.r).halfH:b.r)+maxGap;
        minX[i]=(p.x<b.x?p.x:b.x)-r;maxX[i]=(p.x>b.x?p.x:b.x)+r;
        minY[i]=(p.y<b.y?p.y:b.y)-r;maxY[i]=(p.y>b.y?p.y:b.y)+r;
      }else{
        prev[i]=null;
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
        const gap=pairGap(a,b,contactGap);
        const hit=sweep(a,b,pa,pb,gap);
        if(!hit)continue;
        const {t,nx,ny,remainingInward}=hit;
        // A glancing hit can end the tick outside contact range.
        const x=(pa.x+pb.x+((a.x-pa.x)+(b.x-pb.x))*t)/2;
        const y=(pa.y+pb.y+((a.y-pa.y)+(b.y-pb.y))*t)/2;
        respondToContact(i,j,nx,ny,x,y,gap<=CONTACT_TOLERANCE);
        const correction=remainingInward/(invA+inv[j]);
        a.x-=nx*correction*invA;a.y-=ny*correction*invA;
        b.x+=nx*correction*inv[j];b.y+=ny*correction*inv[j];
      }
    }
  }
  let penetration=0;
  const resolvePair=(i,j)=>{
    const invA=inv[i],invB=inv[j],sum=invA+invB;
    if(!sum)return;
    const a=bodies[i],b=bodies[j];
    const ell=pairEllipse(a,b);
    const gap=pairGap(a,b,contactGap);
    const dx=b.x-a.x,dy=b.y-a.y;
    if(!Number.isFinite(dx)||!Number.isFinite(dy))return;
    if(ell){
      const rx=ell.rx+gap,ry=ell.ry+gap;
      if(!(Math.abs(dx)<=rx+CONTACT_TOLERANCE&&Math.abs(dy)<=ry+CONTACT_TOLERANCE))return;
      if(ignore&&ignore(a,b))return;
      const n=ellipseNormal(dx,dy,rx,ry);
      if(!(n.signedDist<=CONTACT_TOLERANCE))return;
      let nx=n.nx,ny=n.ny;
      if(n.u<=1e-12){const h=hashNormal(keys[i],keys[j]);nx=h.x;ny=h.y;}
      const phys=gap>0?ellipseNormal(dx,dy,ell.rx,ell.ry).signedDist:n.signedDist;
      respondToContact(i,j,nx,ny,(a.x+b.x)/2,(a.y+b.y)/2,phys<=CONTACT_TOLERANCE);
      const overlap=.25-n.signedDist;
      if(overlap>0){
        if(overlap>penetration)penetration=overlap;
        const ratioA=overlap*invA/sum,ratioB=overlap*invB/sum;
        a.x-=nx*ratioA;a.y-=ny*ratioA;
        b.x+=nx*ratioB;b.y+=ny*ratioB;
        if(!a.fixed)clampBody(a,boundary);
        if(!b.fixed)clampBody(b,boundary);
      }
      return;
    }
    const physicalRadius=a.r+b.r,radius=physicalRadius+gap,limit=radius+CONTACT_TOLERANCE;
    const d2=dx*dx+dy*dy;
    if(!(d2<=limit*limit))return;
    if(ignore&&ignore(a,b))return;
    let nx,ny,d;
    if(d2>1e-16){d=Math.sqrt(d2);nx=dx/d;ny=dy/d;}
    else{const h=hashNormal(keys[i],keys[j]);nx=h.x;ny=h.y;d=0;}
    respondToContact(i,j,nx,ny,(a.x+b.x)/2,(a.y+b.y)/2,d<=physicalRadius+CONTACT_TOLERANCE);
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
        if(!Number.isFinite(b.x)||!Number.isFinite(b.y))continue;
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
// Knockback a player gets from touching an enemy (world units/second), shared
// by the server's contact resolution and the client's instant prediction.
// (nx,ny) points from the player toward the enemy.
const CONTACT_KNOCKBACK=260,CHARGE_KNOCKBACK=1520;
function contactKnockback(enemy,nx,ny){
  const type=enemy.type,phase=enemy.phase;
  const charging=phase==='charge'&&type!=='crab',bashing=type==='shellback'&&phase==='active',lunging=(type==='leech'&&phase==='lunge')||(type==='chick'&&(phase==='lunge'||phase==='dive')),enragedGate=type==='gatekeeper'&&phase==='enrageDash';
  const mass=lunging?2.0:(enemy.mass??(type==='charger'?2.4:type==='stalker'?.65:1))||1;
  let kx=-nx,ky=-ny;
  if((charging||lunging||bashing)&&Number.isFinite(enemy.aimX)&&Number.isFinite(enemy.aimY)){
    const bx=-nx*.45+enemy.aimX,by=-ny*.45+enemy.aimY,bl=Math.hypot(bx,by);
    if(bl>1e-5){kx=bx/bl;ky=by/bl;}
  }
  const knock=charging?CHARGE_KNOCKBACK:(lunging||bashing)?460:enragedGate?480:CONTACT_KNOCKBACK*Math.min(1.6,Math.max(.65,Math.sqrt(mass)));
  return {dvx:kx*knock,dvy:ky*knock,mass,charging,bashing,lunging,enragedGate};
}
function predictPlayer(player,obstacles,previousPosition){
  const body={id:player.id,kind:'player',x:player.pos.x,y:player.pos.y,r:player.r||25};
  const contactGap=modifiers(player.augments).contactGap;
  const bodies=[body];
  const previous=previousPosition?new Map([[key(body),previousPosition]]):null;
  const from=previousPosition||body;
  const minX=Math.min(from.x,body.x),maxX=Math.max(from.x,body.x);
  const minY=Math.min(from.y,body.y),maxY=Math.max(from.y,body.y);
  // Index loops: for...of makes Babel import a helper, which turns this
  // CommonJS module into an ES module and crashes the production bundle.
  for(let i=0;i<obstacles.length;i++){
    const b=obstacles[i];
    if(!(b.hp>0)||b.passThrough||hasIntangibleBody(b)||(b.id||b._id)===player.id)continue;
    const gap=b.type&&contactGap&&!isDashing(b)?contactGap:0;
    const reach=body.r+b.r+gap+80;
    if(b.x<minX-reach||b.x>maxX+reach||b.y<minY-reach||b.y>maxY+reach)continue;
    const obstacle={id:b.id||b._id,kind:b.type?'enemy':'player',type:b.type,phase:b.phase,x:b.x,y:b.y,r:b.r,fixed:true,row:b};
    bodies.push(obstacle);
    if(previous)previous.set(key(obstacle),obstacle);
  }
  if(bodies.length===1)return [];
  const contacts=separateBodies(bodies,{previous,impulses:false,iterations:20,mode:player.mode,contactGap:contactGap||0,maxGap:contactGap||0});
  player.pos.x=body.x;player.pos.y=body.y;
  const touched=[];
  for(let i=0;i<contacts.length;i++){
    const contact=contacts[i];
    const sign=contact.a===body?1:-1;
    const nx=contact.nx*sign,ny=contact.ny*sign;
    const into=player.speed.x*nx+player.speed.y*ny;
    if(into>0){player.speed.x-=into*nx;player.speed.y-=into*ny;}
    const other=contact.a===body?contact.b:contact.a;
    if(other&&other.row)touched.push({row:other.row,nx,ny});
  }
  return touched;
}
module.exports={WORLD_LIMIT,inverseMass,separateBodies,predictPlayer,contactKnockback,isRushing,isDashing,hasIntangibleBody};
