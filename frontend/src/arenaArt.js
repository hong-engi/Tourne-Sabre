import {drawArenaCenter,drawArenaTerrain} from './terrainArt';
const {arenaRadiusAt,getArenaVertices,stageArena}=require('./arenaGeometry');

const TAU=Math.PI*2;
const COLORS={
  swordsaint:{floor:'#23252b',mask:'rgba(11,13,18,.72)',wall:'#6e665c',detail:'#6b5d47'},
  forge:{floor:'#231f1e',mask:'rgba(38,15,10,.76)',wall:'#6f4f45',detail:'#613e31'},
  rootcrown:{floor:'#1d241f',mask:'rgba(9,18,13,.76)',wall:'#4f5a44',detail:'#4c4634'},
  gatekeeper:{floor:'#202630',mask:'rgba(10,15,25,.75)',wall:'#5d6b7d',detail:'#695843'},
  maestro:{floor:'#271d23',mask:'rgba(26,10,20,.78)',wall:'#6f4656',detail:'#6c5942'},
  stormray:{floor:'#22252c',mask:'rgba(11,16,26,.76)',wall:'#717d8a',detail:'#5e6a78'},
  crab:{floor:'#1c282b',mask:'rgba(7,24,33,.78)',wall:'#556b6d',detail:'#5a6e6b'},
  centipede:{floor:'#251c29',mask:'rgba(24,8,31,.78)',wall:'#654d68',detail:'#5e3848'},
};

function outline(ctx,vertices){
  ctx.moveTo(vertices[0].x,vertices[0].y);
  for(let i=1;i<vertices.length;i++)ctx.lineTo(vertices[i].x,vertices[i].y);
  ctx.closePath();
}

function path(ctx,points){
  ctx.beginPath();
  ctx.moveTo(points[0][0],points[0][1]);
  for(let i=1;i<points.length;i++)ctx.lineTo(points[i][0],points[i][1]);
  ctx.stroke();
}

function oval(ctx,x,y,rx,ry,fill){
  ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,TAU);
  if(fill)ctx.fill();else ctx.stroke();
}

function pavers(ctx,extent,w,h,color,stagger=.5){
  ctx.strokeStyle=color;ctx.lineWidth=2;ctx.beginPath();
  const max=Math.ceil(extent/h);
  for(let j=-max;j<=max;j++){
    const y=j*h,offset=(j%2)*w*stagger;
    ctx.moveTo(-extent,y);ctx.lineTo(extent,y);
    for(let x=-Math.ceil(extent/w)*w+offset;x<=extent;x+=w){
      ctx.moveTo(x,y);ctx.lineTo(x,y+h);
    }
  }
  ctx.stroke();
}

function bellSquare(ctx,extent){
  pavers(ctx,extent,96,65,'#25272d');
  ctx.strokeStyle='#54504a';ctx.lineWidth=3;
  oval(ctx,0,0,108,108);
  ctx.beginPath();ctx.moveTo(-66,41);ctx.quadraticCurveTo(-41,24,-39,-12);
  ctx.bezierCurveTo(-36,-78,36,-78,39,-12);ctx.quadraticCurveTo(41,24,66,41);
  ctx.closePath();ctx.stroke();
  oval(ctx,0,-61,9,9);oval(ctx,0,50,12,8);
}

function forgeDeck(ctx,extent){
  pavers(ctx,extent,106,88,'#634036',0);
  ctx.fillStyle='#211f22';
  ctx.beginPath();
  for(let y=-Math.ceil(extent/88)*88;y<extent;y+=88)for(let x=-Math.ceil(extent/106)*106;x<extent;x+=106){
    ctx.rect(x+8,y+8,90,72);
  }
  ctx.fill();
  ctx.fillStyle='#514442';ctx.beginPath();
  for(let y=-Math.ceil(extent/88)*88;y<extent;y+=88)for(let x=-Math.ceil(extent/106)*106;x<extent;x+=106){
    for(let i=0;i<4;i++)ctx.rect(x+21+i*19,y+20,7,48);
  }
  ctx.fill();
}

function roots(ctx,extent){
  for(let i=0;i<9;i++){
    ctx.save();ctx.rotate(i*TAU/9);
    ctx.strokeStyle=i%3===0?'#474735':'#333c2e';ctx.lineWidth=i%3===0?15:6;
    ctx.beginPath();ctx.moveTo(0,0);ctx.bezierCurveTo(110,-75,extent*.58,90,extent,8);ctx.stroke();
    ctx.strokeStyle='#35382f';ctx.lineWidth=4;
    path(ctx,[[extent*.32,0],[extent*.48,-38],[extent*.64,-56]]);
    path(ctx,[[extent*.51,11],[extent*.71,60],[extent*.81,64]]);
    ctx.restore();
  }
}

function gateHall(ctx,extent){
  pavers(ctx,extent,106,70,'#232a33');
  ctx.fillStyle='#45303a';ctx.fillRect(-extent,-62,extent*2,124);
  ctx.strokeStyle='#64504c';ctx.lineWidth=2;
  for(const y of [-54,-44,44,54])path(ctx,[[-extent,y],[extent,y]]);
  ctx.strokeStyle='#20232c';ctx.lineWidth=5;
  for(const x of [-86,86])path(ctx,[[x,-extent],[x,extent]]);
  ctx.strokeStyle='#5c5559';ctx.lineWidth=1;
  for(const x of [-86,86])path(ctx,[[x,-extent],[x,extent]]);
}

function operaStage(ctx,extent){
  pavers(ctx,extent,196,27,'#382830');
  ctx.strokeStyle='#55433e';ctx.lineWidth=1.5;
  for(let i=0;i<5;i++)oval(ctx,0,0,195+i*12,111+i*9);
  ctx.fillStyle='#5c4741';
  for(const [x,y] of [[-93,-144],[112,141],[177,-88],[-189,69]]){
    oval(ctx,x,y,7,4,true);ctx.fillRect(x+5,y-19,2,19);
  }
}

function stormAltar(ctx,extent){
  pavers(ctx,extent,142,99,'#222d3b');
  ctx.strokeStyle='#202a37';ctx.lineWidth=5;
  for(let x=-1000;x<=1000;x+=190){
    path(ctx,[[x,-extent],[x-25,-extent*.32],[x+56,-35],[x-44,extent*.45],[x+14,extent]]);
  }
  ctx.strokeStyle='#46525d';ctx.lineWidth=1;
  for(let x=-900;x<=900;x+=190)path(ctx,[[x,-extent*.7],[x-24,-122],[x+50,0],[x+75,34]]);
}

function reef(ctx,extent){
  pavers(ctx,extent,128,97,'#212b2e');
  for(const y of [-145,145]){
    ctx.fillStyle='#252e31';ctx.fillRect(-extent,y-15,extent*2,30);
    ctx.strokeStyle='#3d494a';ctx.lineWidth=14;ctx.setLineDash([7,10]);
    path(ctx,[[-extent,y],[extent,y]]);ctx.setLineDash([]);
  }
}

function membrane(ctx,extent,time,reduced){
  const pulse=reduced?.55:.55+.17*Math.sin(time/800);
  for(let i=0;i<11;i++){
    ctx.save();ctx.rotate(i*2.399963);
    ctx.strokeStyle=`rgba(116,49,72,${pulse})`;ctx.lineWidth=i%3===0?8:4;
    ctx.beginPath();ctx.moveTo(8,0);ctx.bezierCurveTo(170,-115,extent*.59,105,extent,30);ctx.stroke();
    ctx.strokeStyle='#4a2a3e';ctx.lineWidth=3;
    path(ctx,[[extent*.35,0],[extent*.52,-35],[extent*.66,-48]]);
    ctx.restore();
  }
  ctx.fillStyle='#3c3138';
  for(let x=-Math.ceil(extent/58)*58;x<extent;x+=58)ctx.fillRect(x,-57,19,114);
  ctx.strokeStyle='#52404a';ctx.lineWidth=4;
  for(const y of [-35,35])path(ctx,[[-extent,y],[extent,y]]);
}

const FLOOR={swordsaint:bellSquare,forge:forgeDeck,rootcrown:roots,gatekeeper:gateHall,
  maestro:operaStage,stormray:stormAltar,crab:reef,centipede:membrane};

function bellOverlay(ctx){
  ctx.strokeStyle='#6b5d47';ctx.lineWidth=3;
  oval(ctx,0,0,108,108);oval(ctx,0,0,260,260);
  for(let i=0;i<12;i++){
    const a=i*TAU/12,r0=i%3===0?238:248;
    path(ctx,[[Math.cos(a)*r0,Math.sin(a)*r0],[Math.cos(a)*260,Math.sin(a)*260]]);
  }
  ctx.beginPath();ctx.moveTo(-66,41);ctx.quadraticCurveTo(-41,24,-39,-12);
  ctx.bezierCurveTo(-36,-78,36,-78,39,-12);ctx.quadraticCurveTo(41,24,66,41);
  ctx.closePath();ctx.stroke();
}

function forgeOverlay(ctx){
  ctx.strokeStyle='#613e31';ctx.lineWidth=4;
  ctx.strokeRect(-220,-220,440,440);
  ctx.lineWidth=2;ctx.strokeRect(-310,-310,620,620);
}

function gateOverlay(ctx,extent){
  ctx.strokeStyle='#695843';ctx.lineWidth=3;
  for(const x of [-580,580]){
    ctx.strokeRect(x-16,-78,32,156);
    path(ctx,[[x,-extent],[x,extent]]);
  }
}

function operaOverlay(ctx){
  ctx.strokeStyle='#6c5942';ctx.lineWidth=2;
  for(let i=0;i<5;i++)oval(ctx,0,0,195+i*14,111+i*10);
}

function stormOverlay(ctx,extent){
  ctx.strokeStyle='#5e6a78';ctx.lineWidth=3;
  for(const s of [-1,1]){
    path(ctx,[[s*260,-extent*.75],[s*220,-180],[s*290,-40],[s*230,140],[s*280,extent*.75]]);
  }
}

function crabOverlay(ctx,extent){
  ctx.strokeStyle='#5a6e6b';ctx.lineWidth=4;ctx.setLineDash([12,14]);
  for(const y of [-145,145])path(ctx,[[-extent,y],[extent,y]]);
  ctx.setLineDash([]);
}

function membraneOverlay(ctx,extent,time,reduced){
  const pulse=reduced?.55:.55+.17*Math.sin(time/800);
  for(let i=0;i<9;i++){
    ctx.save();ctx.rotate(i*2.399963);
    ctx.strokeStyle=`rgba(116,49,72,${pulse})`;ctx.lineWidth=i%3===0?7:4;
    ctx.beginPath();ctx.moveTo(24,0);ctx.bezierCurveTo(170,-115,extent*.59,105,extent,30);ctx.stroke();
    ctx.restore();
  }
}

const OVERLAY={
  swordsaint:bellOverlay,forge:forgeOverlay,rootcrown:roots,gatekeeper:gateOverlay,
  maestro:operaOverlay,stormray:stormOverlay,crab:crabOverlay,centipede:membraneOverlay,
};

function drawArenaOverlay(ctx,boss,extent,time,reduced){
  const fn=OVERLAY[boss];
  if(!fn)return;
  ctx.save();
  ctx.globalAlpha=boss==='rootcrown'||boss==='centipede'?.28:.24;
  fn(ctx,extent,time,reduced);
  ctx.restore();
}

function rimDetails(ctx,vertices,arena,palette,time,reduced,camera){
  ctx.strokeStyle=palette.detail;
  const boss=arena.boss;
  for(let i=0;i<vertices.length;i+=3){
    const p=vertices[i],dx=p.x-arena.x,dy=p.y-arena.y,d=Math.hypot(dx,dy),nx=dx/d,ny=dy/d;
    if(boss==='maestro'&&ny>-.3)continue;
    const amount=boss==='centipede'?14+i%9:boss==='forge'?9:9+i%7;
    ctx.globalAlpha=i%2?.36:.65;
    if(boss==='forge'){
      oval(ctx,p.x+nx*9,p.y+ny*9,amount*.65,amount*.33);
      oval(ctx,p.x+nx*20,p.y+ny*20,amount*.33,amount*.58);
    }else if(boss==='rootcrown'){
      path(ctx,[[p.x-ny*13,p.y+nx*13],[p.x+nx*9,p.y+ny*9],[p.x+nx*13+ny*12,p.y+ny*13-nx*12]]);
    }else if(boss==='crab'){
      ctx.beginPath();
      ctx.moveTo(p.x+nx*10-ny*12,p.y+ny*10+nx*12);
      ctx.quadraticCurveTo(p.x+nx*22,p.y+ny*22,p.x+nx*8+ny*10,p.y+ny*8-nx*10);
      ctx.stroke();
    }else if(boss==='maestro'){
      const q=vertices[(i+4)%vertices.length];
      ctx.beginPath();ctx.moveTo(p.x,p.y);
      ctx.quadraticCurveTo((p.x+q.x)/2,(p.y+q.y)/2+25,q.x,q.y);
      ctx.stroke();
      oval(ctx,p.x-nx*10,p.y-ny*10,3,2);
    }else if(boss==='gatekeeper'){
      path(ctx,[[p.x-ny*7,p.y+nx*7],[p.x+nx*10-ny*7,p.y+ny*10+nx*7],
        [p.x+nx*10+ny*7,p.y+ny*10-nx*7],[p.x+ny*7,p.y-nx*7]]);
    }else{
      path(ctx,[[p.x-nx*4,p.y-ny*4],[p.x+nx*amount-ny*3,p.y+ny*amount+nx*3]]);
    }
  }
  ctx.globalAlpha=1;
  if(boss!=='stormray'||reduced)return;
  const theta=Math.atan2(camera.y-arena.y,camera.x-arena.x);
  if(Math.hypot(camera.x-arena.x,camera.y-arena.y)<arenaRadiusAt(arena,theta)-42)return;
  for(let i=0;i<5;i++){
    const angle=theta+(i-2)*.035,r=arenaRadiusAt(arena,angle)+(time/10+i*11)%30;
    const x=arena.x+Math.cos(angle)*r,y=arena.y+Math.sin(angle)*r;
    ctx.globalAlpha=.35;path(ctx,[[x,y],[x-Math.sin(angle)*11,y+Math.cos(angle)*11]]);
  }
  ctx.globalAlpha=1;
}

function drawProp(ctx,o,time,reduced,serverNow){
  const colors={iron:['#292528','#64534d'],stump:['#33342a','#696047'],column:['#2c303b','#6e7685'],
    breakwater:['#293239','#677777'],cocoon:['#3a273b','#8a5a78']};
  const [base,edge]=colors[o.kind],r=o.r;
  if(o.regenAt){
    const since=serverNow-o.brokenAt,remaining=o.regenAt-serverNow;
    if(since>=0&&since<450){
      ctx.fillStyle=edge;ctx.globalAlpha=1-since/450;
      for(let i=0;i<8;i++){
        const a=i*TAU/8,d=r*(.55+(reduced?0:since/375));
        ctx.fillRect(o.x+Math.cos(a)*d,o.y+Math.sin(a)*d,5,4);
      }
      ctx.globalAlpha=1;
    }
    if(remaining>1200)return;
    ctx.fillStyle=base;ctx.strokeStyle=edge;ctx.setLineDash([6,5]);
    ctx.globalAlpha=reduced?.7:.53+.18*Math.sin(time/115);
    oval(ctx,o.x,o.y,r*.9,r*.82,true);oval(ctx,o.x,o.y,r,r,false);
    ctx.setLineDash([]);ctx.globalAlpha=1;
    return;
  }
  ctx.fillStyle='rgba(10,10,15,.35)';oval(ctx,o.x+7,o.y+8,r*1.05,r*.96,true);
  ctx.fillStyle=base;ctx.strokeStyle=edge;ctx.lineWidth=2;
  oval(ctx,o.x,o.y,r,r,true);oval(ctx,o.x,o.y,r,r);
  if(o.kind==='stump'){
    oval(ctx,o.x-3,o.y-3,r*.67,r*.54);oval(ctx,o.x-5,o.y-4,r*.34,r*.27);
  }else if(o.kind==='cocoon'){
    for(let j=-1;j<=1;j++)oval(ctx,o.x+j*r*.37,o.y-4,r*.26,r*.78);
  }else{
    ctx.beginPath();ctx.moveTo(o.x-r*.57,o.y-r*.45);ctx.lineTo(o.x+r*.5,o.y-r*.62);
    ctx.lineTo(o.x+r*.7,o.y+r*.3);ctx.lineTo(o.x-r*.35,o.y+r*.51);ctx.closePath();ctx.stroke();
  }
}

export function drawBossArena(ctx,camera,size,time,reduced,arena,serverNow,stageTheme){
  const {width,height}=size,ox=width/2-camera.x,oy=height/2-camera.y;
  if(!arena){
    // Normal and elite phases: only the theme's pillars, no boundary or floor.
    const stage=stageArena(stageTheme);
    if(!stage)return;
    ctx.save();ctx.translate(ox,oy);
    for(const obstacle of stage.obstacles)drawProp(ctx,obstacle,time,reduced,serverNow);
    ctx.restore();
    return;
  }
  const vertices=getArenaVertices(arena),palette=COLORS[arena.boss]||COLORS.swordsaint;
  ctx.save();ctx.translate(ox,oy);
  ctx.beginPath();ctx.rect(-ox,-oy,width,height);outline(ctx,vertices);
  ctx.fillStyle=palette.mask;ctx.fill('evenodd');
  ctx.beginPath();outline(ctx,vertices);
  ctx.save();ctx.clip();ctx.fillStyle=palette.floor;ctx.fillRect(-ox,-oy,width,height);
  ctx.translate(arena.x,arena.y);
  const extent=Math.ceil(arena.r+180);
  const left=-ox-arena.x,top=-oy-arena.y;
  if(drawArenaTerrain(ctx,arena.boss,extent,{left,top,right:left+width,bottom:top+height})){
    drawArenaOverlay(ctx,arena.boss,extent,time,reduced);
    drawArenaCenter(ctx,arena.boss);
  }else{
    (FLOOR[arena.boss]||bellSquare)(ctx,extent,time,reduced);
  }
  ctx.restore();
  ctx.beginPath();outline(ctx,vertices);
  ctx.strokeStyle='rgba(16,16,22,.42)';ctx.lineWidth=13;ctx.stroke();
  ctx.strokeStyle=palette.wall;ctx.lineWidth=3;ctx.stroke();
  rimDetails(ctx,vertices,arena,palette,time,reduced,camera);
  for(const obstacle of arena.obstacles||[])drawProp(ctx,obstacle,time,reduced,serverNow);
  ctx.restore();
}
