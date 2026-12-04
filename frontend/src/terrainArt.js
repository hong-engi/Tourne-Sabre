const FIELD_SHEETS={
  swordsaint:require('./assets/pixel/terrain/354-swordsaint-field-tiles.png'),
  forge:require('./assets/pixel/terrain/357-forge-field-tiles.png'),
  rootcrown:require('./assets/pixel/terrain/360-rootcrown-field-tiles.png'),
  gatekeeper:require('./assets/pixel/terrain/363-gatekeeper-field-tiles.png'),
  maestro:require('./assets/pixel/terrain/366-maestro-field-tiles.png'),
  stormray:require('./assets/pixel/terrain/369-stormray-field-tiles.png'),
  crab:require('./assets/pixel/terrain/372-crab-field-tiles.png'),
  centipede:require('./assets/pixel/terrain/375-centipede-field-tiles.png'),
};

const ARENA_SHEETS={
  swordsaint:require('./assets/pixel/terrain/356-swordsaint-arena-tiles.png'),
  forge:require('./assets/pixel/terrain/359-forge-arena-tiles.png'),
  rootcrown:require('./assets/pixel/terrain/362-rootcrown-arena-tiles.png'),
  gatekeeper:require('./assets/pixel/terrain/365-gatekeeper-arena-tiles.png'),
  maestro:require('./assets/pixel/terrain/368-maestro-arena-tiles.png'),
  stormray:require('./assets/pixel/terrain/371-stormray-arena-tiles.png'),
  crab:require('./assets/pixel/terrain/374-crab-arena-tiles.png'),
  centipede:require('./assets/pixel/terrain/377-centipede-arena-tiles.png'),
};

const images=new Map();
const FIELD_CELL=128,ARENA_CELL=64;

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
  const left=camera.x-size.width/2,top=camera.y-size.height/2;
  const startX=Math.floor(left/FIELD_CELL),endX=Math.ceil((left+size.width)/FIELD_CELL);
  const startY=Math.floor(top/FIELD_CELL),endY=Math.ceil((top+size.height)/FIELD_CELL);
  ctx.save();
  ctx.imageSmoothingEnabled=false;
  for(let y=startY;y<endY;y++)for(let x=startX;x<endX;x++){
    const tile=hashCell(x,y,theme.length)%4;
    drawCell(ctx,image,FIELD_CELL,tile,x*FIELD_CELL-Math.round(left),y*FIELD_CELL-Math.round(top));
  }
  ctx.restore();
  return true;
}

function arenaAccent(theme,x,y){
  if(theme==='swordsaint'){
    if(y===0&&x===-1)return 3;
    if(y===0&&x===0)return 4;
    return x===0&&y===1?5:-1;
  }
  if(theme==='gatekeeper'||theme==='centipede')return y===0?3+((x%3+3)%3):-1;
  const stride=theme==='forge'?5:theme==='maestro'?4:theme==='rootcrown'?7:theme==='stormray'?6:theme==='crab'?5:6;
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
  const half=ARENA_CELL/2;
  const minX=Math.floor((Math.max(-extent,left)+half)/ARENA_CELL),maxX=Math.ceil((Math.min(extent,right)+half)/ARENA_CELL);
  const minY=Math.floor((Math.max(-extent,top)+half)/ARENA_CELL),maxY=Math.ceil((Math.min(extent,bottom)+half)/ARENA_CELL);
  ctx.save();
  ctx.imageSmoothingEnabled=false;
  for(let y=minY;y<maxY;y++)for(let x=minX;x<maxX;x++){
    const accent=arenaAccent(theme,x,y);
    const tile=accent>=0?accent:hashCell(x,y,theme.length*53)%3;
    drawCell(ctx,image,ARENA_CELL,tile,x*ARENA_CELL-half,y*ARENA_CELL-half);
  }
  ctx.restore();
  return true;
}
