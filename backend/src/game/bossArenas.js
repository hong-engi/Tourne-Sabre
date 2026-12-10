const {getArenaVertices}=require('../../../frontend/src/arenaGeometry');

const TAU=Math.PI*2;
const radial=(r,angle)=>({x:r*Math.cos(angle),y:r*Math.sin(angle)});
const regularPolygon=(sides,r)=>Array.from({length:sides},(_,i)=>radial(r,TAU*i/sides));
const forgeRadius=540/Math.cos(Math.PI/8);

const PROFILES={
  vanguard:{type:'roundedRect',r:520,halfWidth:520,halfHeight:520,corner:0,fromScale:1050/520},
  swordsaint:{type:'circle',r:560,fromScale:1100/560},
  forge:{type:'polygon',r:forgeRadius,vertices:regularPolygon(8,forgeRadius),
    props:[0,1,2,3].map(i=>({...radial(310,Math.PI/4+i*Math.PI/2),r:38,kind:'iron'}))},
  rootcrown:{type:'polarWave',r:620,waves:[{frequency:3,amplitude:65}],
    props:[0,1,2].map(i=>({...radial(228,TAU*i/3+Math.PI*5/12),r:32,kind:'stump'}))},
  gatekeeper:{type:'roundedRect',r:620,halfWidth:620,halfHeight:440,corner:100,
    props:[-240,240].map(x=>({x,y:0,r:42,kind:'column'}))},
  maestro:{type:'ellipse',r:640,rx:640,ry:480},
  stormray:{type:'polarWave',r:540,waves:[{frequency:4,amplitude:50}]},
  crab:{type:'polygon',r:650,vertices:[{x:-370,y:-520},{x:370,y:-520},{x:580,y:115},
    {x:475,y:520},{x:-475,y:520},{x:-580,y:115}],
    props:[-275,275].map(x=>({x,y:92,r:44,kind:'breakwater'}))},
  centipede:{type:'polarWave',r:535,waves:[{frequency:3,amplitude:58,sine:true},
    {frequency:5,amplitude:38},{frequency:7,amplitude:22,sine:true}]},
};

function edgeClearance(vertices,p){
  let distance=Infinity;
  for(let i=0;i<vertices.length;i++){
    const a=vertices[i],b=vertices[(i+1)%vertices.length],dx=b.x-a.x,dy=b.y-a.y;
    const t=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.y-a.y)*dy)/(dx*dx+dy*dy)));
    distance=Math.min(distance,Math.hypot(p.x-a.x-dx*t,p.y-a.y-dy*t));
  }
  return distance;
}

function cocoons(shape,phase){
  const edge=getArenaVertices({...shape,x:0,y:0},192),placed=[];
  for(let i=0;i<3;i++){
    const lobe=(Math.PI/2-phase)/3+i*TAU/3;
    const wanted=lobe+[.07,.14,-.11][i],radius=[272,308,288][i];
    let best=null,bestScore=-Infinity;
    for(let offset=-5;offset<=5;offset++)for(let r=212;r<=radius;r+=4){
      const point=radial(r,wanted+offset*Math.PI/72),space=edgeClearance(edge,point);
      if(space<241)continue;
      if(placed.some(p=>Math.hypot(point.x-p.x,point.y-p.y)<320))continue;
      const score=-Math.abs(offset)-Math.abs(r-radius)/6;
      if(score>bestScore){best=point;bestScore=score;}
    }
    if(!best)return [0,1,2].map(j=>({...radial(202,(Math.PI/2-phase)/3+j*TAU/3),r:40,kind:'cocoon',breakable:true}));
    placed.push({...best,r:40,kind:'cocoon',breakable:true});
  }
  return placed;
}

function bossArenaProfile(boss,random){
  const {props=[],fromScale=2,...shape}=PROFILES[boss]||PROFILES.swordsaint;
  if(boss!=='centipede')return {shape,props,fromScale};
  const phase=random()*TAU;
  shape.waves=shape.waves.map((wave,i)=>i===0?{...wave,phase}:wave);
  return {shape,props:cocoons(shape,phase),fromScale};
}

module.exports={bossArenaProfile};
