// Pixel-art shield bubble and its shatter. Both rasterize the same faceted
// pixel ring in the bubble's own frame, then rotate it with the spin, so the
// cells turn with the bubble instead of snapping to the screen grid.
const TAU=Math.PI*2;
const PX=2;
const FACETS=10;
const SPIN_MS=2400;
const SHATTER_MS=420;
const COLORS={outline:'#16335c',deep:'#4f8fd8',rim:'#8cc8ff',light:'#d4efff',white:'#ffffff',fill:'#9ed4ff'};

const wrap=a=>((a%TAU)+TAU)%TAU;
const hash=(x,y)=>{const n=Math.sin(x*127.1+y*311.7)*43758.5453;return n-Math.floor(n);};

function ringCells(radius){
  const rp=Math.max(4,Math.round(radius/PX)),cells=[];
  for(let iy=-rp-1;iy<=rp;iy++)for(let ix=-rp-1;ix<=rp;ix++){
    const cx=ix+.5,cy=iy+.5,d=Math.hypot(cx,cy);
    if(d>rp+1.6||d<rp-3.25)continue;
    const angle=Math.atan2(cy,cx),turn=wrap(angle)/TAU*FACETS;
    const facet=Math.floor(turn)%FACETS,within=turn-Math.floor(turn);
    cells.push({ix,iy,angle,facet,joint:within<.12||within>.88,rim:Math.abs(d-rp)<.75,edge:d>=rp+.75,depth:rp-d});
  }
  return {rp,cells};
}

// Screen-space offset turned into the rotated ring frame.
function local(dx,dy,rotation){
  const c=Math.cos(rotation),s=Math.sin(rotation);
  return [dx*c+dy*s,-dx*s+dy*c];
}

function cell(ctx,ix,iy,color,alpha){
  ctx.globalAlpha=alpha;ctx.fillStyle=color;
  ctx.fillRect(ix*PX,iy*PX,PX,PX);
}

export function shieldRotation(time,reduced){
  return reduced?0:time/SPIN_MS;
}

export function drawShieldBubble(ctx,radius,time,reduced,{left=Infinity}={}){
  const rotation=shieldRotation(time,reduced);
  const {cells}=ringCells(radius);
  const shine=reduced?null:wrap(time/650);
  // The last second blinks in hard steps so the end is readable without a timer.
  const fading=left<1200&&!reduced&&Math.floor(time/90)%2===0;
  const base=ctx.globalAlpha;
  ctx.save();ctx.rotate(rotation);
  for(const c of cells){
    let color,alpha;
    // Shine and highlight stay fixed on screen while the ring turns under them.
    const screenAngle=c.angle+rotation;
    if(c.edge){
      color=COLORS.outline;alpha=.75;
    }else if(c.rim){
      const near=shine!==null&&Math.abs(((screenAngle-shine+Math.PI)%TAU+TAU)%TAU-Math.PI)<.32;
      color=near?COLORS.white:c.joint?COLORS.light:c.facet%2?COLORS.rim:COLORS.deep;
      alpha=near?1:.9;
    }else if(c.depth>.75&&c.depth<2.25&&wrap(screenAngle+Math.PI)-Math.PI>-2.6&&wrap(screenAngle+Math.PI)-Math.PI<-1.6){
      color=COLORS.white;alpha=.85;
    }else if(c.depth<1.75){
      if((c.ix+c.iy)&1)continue;
      color=COLORS.fill;alpha=.45;
    }else{
      if((c.ix&1)||(c.iy&1))continue;
      color=COLORS.fill;alpha=.25;
    }
    cell(ctx,c.ix,c.iy,color,base*alpha*(fading?.45:1));
  }
  ctx.restore();
}

export function drawShieldShatter(ctx,x,y,radius,elapsed,born,reduced){
  if(elapsed>=SHATTER_MS)return false;
  const t=elapsed/SHATTER_MS,ease=1-(1-t)*(1-t);
  const rotation=shieldRotation(born,reduced);
  const {rp,cells}=ringCells(radius);
  const flash=elapsed<70,base=ctx.globalAlpha;
  ctx.save();
  ctx.translate(x,y);ctx.rotate(rotation);
  for(const c of cells){
    if(c.edge||(!c.rim&&!flash))continue;
    if(!c.rim){if((c.ix+c.iy)&1)continue;cell(ctx,c.ix,c.iy,COLORS.white,.55*base);continue;}
    // Pixels drop out in a dither pattern as the shards fly.
    if(hash(c.ix,c.iy)<t*t*1.2)continue;
    const mid=(c.facet+.5)/FACETS*TAU;
    const spread=reduced?0:ease*(5+hash(c.facet,3)*4);
    const fall=local(0,reduced?0:t*t*3,rotation);
    const ox=Math.cos(mid)*spread+fall[0],oy=Math.sin(mid)*spread+fall[1];
    const color=flash||c.joint?COLORS.white:c.facet%2?COLORS.light:COLORS.rim;
    cell(ctx,c.ix+ox,c.iy+oy,color,base*(1-t*t*.7));
  }
  if(!reduced){
    for(let i=0;i<8;i++){
      const a=(i+.5)/8*TAU+hash(i,born%97)*.4,d=rp+2+Math.round(ease*(8+hash(i,7)*5));
      if(t>.75+hash(i,1)*.25)continue;
      const drop=local(0,t*t*4,rotation);
      cell(ctx,Math.cos(a)*d+drop[0],Math.sin(a)*d+drop[1],i%2?COLORS.white:COLORS.light,base*(1-t));
    }
  }
  ctx.restore();
  return true;
}
