import swordsaintField from './assets/pixel/terrain/1232-swordsaint-field-tiles-v2.png';
import forgeField from './assets/pixel/terrain/1234-forge-field-tiles-v2.png';
import rootcrownField from './assets/pixel/terrain/1236-rootcrown-field-tiles-v2.png';
import gatekeeperField from './assets/pixel/terrain/1238-gatekeeper-field-tiles-v2.png';
import maestroField from './assets/pixel/terrain/1240-maestro-field-tiles-v2.png';
import stormrayField from './assets/pixel/terrain/1242-stormray-field-tiles-v2.png';
import crabField from './assets/pixel/terrain/1244-crab-field-tiles-v2.png';
import centipedeField from './assets/pixel/terrain/1246-centipede-field-tiles-v2.png';

import swordsaintArena from './assets/pixel/terrain/1233-swordsaint-arena-tiles-v2.png';
import forgeArena from './assets/pixel/terrain/1235-forge-arena-tiles-v2.png';
import rootcrownArena from './assets/pixel/terrain/1237-rootcrown-arena-tiles-v2.png';
import gatekeeperArena from './assets/pixel/terrain/1239-gatekeeper-arena-tiles-v2.png';
import maestroArena from './assets/pixel/terrain/1241-maestro-arena-tiles-v2.png';
import stormrayArena from './assets/pixel/terrain/1243-stormray-arena-tiles-v2.png';
import crabArena from './assets/pixel/terrain/1245-crab-arena-tiles-v2.png';
import centipedeArena from './assets/pixel/terrain/1247-centipede-arena-tiles-v2.png';

import swordsaintCenter from './assets/pixel/terrain/1248-swordsaint-arena-center.png';
import forgeCenter from './assets/pixel/terrain/1249-forge-arena-center.png';
import gatekeeperCenter from './assets/pixel/terrain/1251-gatekeeper-arena-center.png';
import maestroCenter from './assets/pixel/terrain/1252-maestro-arena-center.png';
import stormrayCenter from './assets/pixel/terrain/1253-stormray-arena-center.png';
import crabCenter from './assets/pixel/terrain/1254-crab-arena-center.png';
import centipedeCenter from './assets/pixel/terrain/1255-centipede-arena-center.png';

const FIELD_SHEETS={
  swordsaint:swordsaintField,
  forge:forgeField,
  rootcrown:rootcrownField,
  gatekeeper:gatekeeperField,
  maestro:maestroField,
  stormray:stormrayField,
  crab:crabField,
  centipede:centipedeField,
};

const ARENA_SHEETS={
  swordsaint:swordsaintArena,
  forge:forgeArena,
  rootcrown:rootcrownArena,
  gatekeeper:gatekeeperArena,
  maestro:maestroArena,
  stormray:stormrayArena,
  crab:crabArena,
  centipede:centipedeArena,
};

const ARENA_CENTERS={
  swordsaint:swordsaintCenter,
  forge:forgeCenter,
  gatekeeper:gatekeeperCenter,
  maestro:maestroCenter,
  stormray:stormrayCenter,
  crab:crabCenter,
  centipede:centipedeCenter,
};

const images=new Map();
const FIELD_CELL=128,ARENA_CELL=64,TERRAIN_SCALE=2.5;

function imageFor(source){
  let image=images.get(source);
  if(image)return image;
  image=new Image();image.src=source;images.set(source,image);
  return image;
}

function hashCell(x,y,seed){
  let value=Math.imul(x+101,374761393)^Math.imul(y+37,668265263)^seed;
  value=Math.imul(value^(value>>>13),1274126177);
  return (value^(value>>>16))>>>0;
}

function drawCell(ctx,image,cellSize,index,x,y,size=cellSize){
  ctx.drawImage(image,index*cellSize,0,cellSize,cellSize,x,y,size,size);
}

export function drawFieldTerrain(ctx,camera,size,theme){
  const source=FIELD_SHEETS[theme];
  if(!source||typeof Image==='undefined')return false;
  const image=imageFor(source);
  if(!image.complete||!image.naturalWidth)return false;
  const drawSize=Math.round(FIELD_CELL*TERRAIN_SCALE);
  const left=camera.x-size.width/2,top=camera.y-size.height/2;
  const startX=Math.floor(left/drawSize),endX=Math.ceil((left+size.width)/drawSize);
  const startY=Math.floor(top/drawSize),endY=Math.ceil((top+size.height)/drawSize);
  ctx.save();
  ctx.imageSmoothingEnabled=false;
  for(let y=startY;y<endY;y++)for(let x=startX;x<endX;x++){
    const tile=hashCell(x,y,theme.length)%4;
    drawCell(ctx,image,FIELD_CELL,tile,x*drawSize-Math.round(left),y*drawSize-Math.round(top),drawSize);
  }
  ctx.restore();
  return true;
}

function arenaAccent(theme,x,y){
  if(theme==='swordsaint'){
    if(x===0&&y===0)return 4;
    if((x===0&&Math.abs(y)>0&&Math.abs(y)%4===0)||(y===0&&Math.abs(x)>0&&Math.abs(x)%4===0))return 3;
    if(Math.abs(x)===Math.abs(y)&&Math.abs(x)>=3&&Math.abs(x)<=5)return 5;
    return -1;
  }
  if(theme==='gatekeeper'||theme==='centipede')return y===0?3+((x%3+3)%3):-1;
  if(theme==='forge'&&(Math.abs(x)===5||Math.abs(y)===5)&&Math.abs(x)<=5&&Math.abs(y)<=5&&(x+y)%2===0)return 5;
  const stride=theme==='forge'?7:theme==='maestro'?4:theme==='rootcrown'?7:theme==='stormray'?6:theme==='crab'?6:6;
  const hash=hashCell(x,y,theme.length*91);
  if(hash%stride!==0)return -1;
  if(theme==='maestro'&&Math.hypot(x,y)>2&&hash%2)return -1;
  if(theme==='stormray'&&Math.hypot(x,y)<3)return -1;
  if(theme==='rootcrown'&&Math.hypot(x,y)<2)return -1;
  return 3+hash%3;
}

export function drawArenaTerrain(ctx,theme,extent,{left,top,right,bottom}){
  const source=ARENA_SHEETS[theme];
  if(!source||typeof Image==='undefined')return false;
  const image=imageFor(source);
  if(!image.complete||!image.naturalWidth)return false;
  const cell=image.naturalHeight||ARENA_CELL;
  const drawSize=Math.round(cell*TERRAIN_SCALE);
  const count=Math.max(1,Math.floor(image.naturalWidth/cell));
  const half=drawSize/2;
  const minX=Math.floor((Math.max(-extent,left)+half)/drawSize),maxX=Math.ceil((Math.min(extent,right)+half)/drawSize);
  const minY=Math.floor((Math.max(-extent,top)+half)/drawSize),maxY=Math.ceil((Math.min(extent,bottom)+half)/drawSize);
  ctx.save();
  ctx.imageSmoothingEnabled=false;
  for(let y=minY;y<maxY;y++)for(let x=minX;x<maxX;x++){
    let tile;
    if(count>=6){
      const accent=arenaAccent(theme,x,y);
      tile=accent>=0?accent:hashCell(x,y,theme.length*53)%3;
    }else{
      tile=hashCell(x,y,theme.length*53)%count;
    }
    drawCell(ctx,image,cell,tile,x*drawSize-half,y*drawSize-half,drawSize);
  }
  ctx.restore();
  return true;
}

const CENTER_SCALE=2;

export function drawArenaCenter(ctx,theme){
  const source=ARENA_CENTERS[theme];
  if(!source||typeof Image==='undefined')return false;
  const image=imageFor(source);
  if(!image.complete||!image.naturalWidth)return false;
  const width=image.naturalWidth*CENTER_SCALE,height=image.naturalHeight*CENTER_SCALE;
  ctx.save();
  ctx.imageSmoothingEnabled=false;
  ctx.drawImage(image,-width/2,-height/2,width,height);
  ctx.restore();
  return true;
}
