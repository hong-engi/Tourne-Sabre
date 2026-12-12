import {effectArt} from './effectArt';
import { drawBlastFx } from './blastFx';
import {enemyWeaponArt} from './enemyWeaponArt';
import {map} from './map';
import {HAZARD_FRAME_COUNTS,hazardFrame} from './hazardAnimation';
import {
  drawState, sprites, sprite, spriteSilhouette, TAU, circle,
  paintPixelEffect, paintEffectArt, paintProcessedEffect,
} from './drawSprites';
import {
  HAZARD_TINT, ELEMENT_TINT, WEAPON_VARIANT_GLOW,
  paintEnemyWeapon, strokeEnemyBladeBounds, withWeaponVariant, drawWeaponVariantFx,
  drawPoisonBubble, drawPoisonFlask, drawPoisonFlaskBurst, variantShard,
  enemySpriteExtent, enemySheetPose, shouldFlipUpright,
} from './drawVariants';
const {effectFrame}=require('./effectAnimation');
const skillZoneFx=require('./skillZoneFx');
const {bladeHazardType,hazardBladePose,sweepShare,swingSpeed,swingsWeapon}=require('./enemyWeaponGeometry');
const {circleRadius,ringRadius}=require('./hazardGeometry');

const BOMB_RADIUS=155;
const BOSS_HAZARD_ART={
  gatekeeperCross:'gatekeeperCrack',gatekeeperTwinWave:'gatekeeperCrack',gatekeeperStake:'gatekeeperSlam',
  gatekeeperMagnet:'windWisp',gatekeeperChain:'chain',restMarch:'rhythmBar',maestroPulse:'resonanceRipple',
  maestroFakeBell:'resonanceRipple',maestroFail:'resonanceRipple'
};
function arrowPath(ctx,length,width){
  const head=Math.min(length*.42,Math.max(24,width*.9)),shaftLen=Math.max(0,length-head),hw=width/2,headW=width*.82;
  ctx.beginPath();
  ctx.moveTo(0,-hw);
  ctx.lineTo(shaftLen,-hw);
  ctx.lineTo(shaftLen,-headW);
  ctx.lineTo(length,0);
  ctx.lineTo(shaftLen,headW);
  ctx.lineTo(shaftLen,hw);
  ctx.lineTo(0,hw);
  ctx.closePath();
}
function lanternBurstPath(ctx,r,baseAngle,length,width){
  const hw=Math.min(r*.95,(width||18)/2),d=Math.asin(hw/r),x0=Math.sqrt(r*r-hw*hw);
  for(let i=0;i<4;i++){
    const a=(baseAngle||0)+i*Math.PI/2,ca=Math.cos(a),sa=Math.sin(a);
    if(i===0)ctx.moveTo(ca*x0+sa*hw,sa*x0-ca*hw);
    ctx.lineTo(ca*length+sa*hw,sa*length-ca*hw);
    ctx.lineTo(ca*length-sa*hw,sa*length+ca*hw);
    ctx.arc(0,0,r,a+d,a+Math.PI/2-d);
  }
  ctx.closePath();
}
function hazardShape(ctx,h,radius){
  ctx.beginPath();
  if(h.kind==='circle'&&h.fx==='lanternTentacles'&&h.length>h.r)lanternBurstPath(ctx,h.r,h.angle,h.length,h.width);
  else if(h.kind==='circle')ctx.arc(0,0,h.r,0,TAU);
  else if(h.kind==='line'&&h.arrow){ctx.save();ctx.rotate(h.angle);arrowPath(ctx,h.length,h.width);ctx.restore();}
  else if(h.kind==='line'&&h.roundEnds){
    const cap=h.width/2;
    ctx.save();ctx.rotate(h.angle);
    ctx.arc(cap,0,cap,Math.PI/2,Math.PI*1.5);ctx.arc(Math.max(cap,h.length-cap),0,cap,-Math.PI/2,Math.PI/2);ctx.closePath();
    ctx.restore();
  }
  else if(h.kind==='line'){ctx.save();ctx.rotate(h.angle);ctx.rect(0,-h.width/2,h.length,h.width);ctx.restore();}
  else if(h.kind==='cone'){
    if((h.spread||0)>=TAU-.02){
      ctx.arc(0,0,h.length,0,TAU);
      if(h.from>0){ctx.closePath();ctx.moveTo(h.from,0);ctx.arc(0,0,h.from,TAU,0,true);ctx.closePath();}
    }
    else{ctx.moveTo(0,0);ctx.arc(0,0,h.length,h.angle-h.spread/2,h.angle+h.spread/2);ctx.closePath();}
  }
  else if(h.kind==='ring'){
    const gaps=h.gapCount||1,step=TAU/gaps,inner=Math.max(0,radius-h.band/2),outer=radius+h.band/2;
    const gap=h.gapSize||0,angle=h.gapAngle||0;
    if(!gap){
      ctx.arc(0,0,outer,0,TAU);ctx.closePath();
      if(inner>0){ctx.moveTo(inner,0);ctx.arc(0,0,inner,TAU,0,true);ctx.closePath();}
      return;
    }
    for(let g=0;g<gaps;g++){
      const a0=angle+g*step+gap/2,a1=angle+(g+1)*step-gap/2;
      if(a1<=a0)continue;
      ctx.moveTo(Math.cos(a0)*outer,Math.sin(a0)*outer);
      ctx.arc(0,0,outer,a0,a1);
      if(inner>0)ctx.arc(0,0,inner,a1,a0,true);
      else ctx.lineTo(0,0);
      ctx.closePath();
    }
  }
}
const HAZARD_IMPACT_START={
  bombExplosion:3, crabBombard:2, gatekeeperSlam:1, magnetSlam:2, mortarImpact:1,
};
function hazardEffectFrame(key,spec,age,options){
  if(!spec)return 0;
  const first=HAZARD_IMPACT_START[key]||0;
  if(!first)return effectFrame(spec,age,options);
  if(options.reduced)return first;
  return first+effectFrame({...spec,frames:spec.frames-first},age,options);
}
function hazardSprite(h,reduced){
  const animated=`${h.art}Animation`;
  const key=sprites[animated]?.naturalWidth?animated:h.art;
  const image=sprites[key],spec=effectArt[key],age=-h.armIn;
  if(image?.complete&&image.naturalWidth){
    if(spec){
      const matchLifetime=['forgeSlam','burrowStrike'].includes(h.art);
      const frame=hazardEffectFrame(h.art,spec,age,{reduced,left:matchLifetime?h.left:undefined});
      return {key,frame,frames:spec.frames};
    }
    const frame=hazardFrame(h.art,age,h.left,reduced);
    if(key===animated&&frame!==null)return {key,frame,frames:HAZARD_FRAME_COUNTS[h.art]};
  }
  return {key:h.art,frame:0,frames:1};
}

function drawSaintSlamArt(ctx,h,radius,reduced){
  const age=-h.armIn,options={left:h.left,reduced},judgeRing=h.style==='clockJudgeShockwave';
  ctx.save();
  hazardShape(ctx,h,radius);
  ctx.clip();
  ctx.fillStyle='rgba(10,7,14,.6)';ctx.fillRect(-9999,-9999,19998,19998);
  if(!judgeRing)ctx.filter='hue-rotate(140deg) saturate(1.7) brightness(.95)';
  if(h.kind==='cone'){
    const width=h.length*1.6,height=width*72/80;
    ctx.rotate(h.angle+Math.PI/2);
    paintProcessedEffect(ctx,'saintSlamImpact',0,-height*(59/72-.5),width,age,{...options,height});
  }else if(h.kind==='ring'){
    const gaps=h.gapCount||1,step=TAU/gaps,arc=step-h.gapSize;
    const count=Math.max(1,Math.ceil(radius*arc/56)),width=radius*arc/count*1.22;
    const edge=radius+h.band*.24;
    const effectKey=judgeRing?'clockJudgeShockwave':'saintSlamWave';
    for(let g=0;g<gaps;g++){
      const start=h.gapAngle+g*step+h.gapSize/2;
      for(let i=0;i<count;i++){
        const angle=start+(i+.5)*arc/count;
        paintProcessedEffect(ctx,effectKey,Math.cos(angle)*edge,Math.sin(angle)*edge,width,age,
          {...options,angle:angle+Math.PI/2,height:width/2});
      }
    }
  }
  ctx.restore();
}

function drawGaleWind(ctx,h,reduced){
  // 860 gust sprite (96x64, flowing left to right) tiled at its own aspect so its height is the hazard width.
  const age=Math.max(0,-h.armIn),cone=h.kind==='cone';
  const seed=Math.abs(Math.round(h.x*7+h.y*3))%6;
  ctx.save();ctx.rotate(h.angle||0);
  ctx.globalAlpha=Math.min(1,h.left/260)*Math.min(1,.4+age/110);
  if(h.kind==='circle'){
    // Push burst: gusts blowing outward from the centre.
    for(let i=0;i<6;i++){
      const a=i*TAU/6+seed*.2;
      paintProcessedEffect(ctx,'galeWindGust',Math.cos(a)*h.r*.55,Math.sin(a)*h.r*.55,h.r*1.1,age+(seed+i)*80,
        {reduced,angle:a,height:h.r*.7});
    }
  }else if(cone){
    const count=Math.max(1,Math.round(h.spread/.42)),step=h.spread/count;
    const height=Math.max(16,2*Math.sin(step/2)*h.length*.75);
    for(let i=0;i<count;i++){
      const a=-h.spread/2+(i+.5)*step;
      paintProcessedEffect(ctx,'galeWindGust',Math.cos(a)*h.length*.5,Math.sin(a)*h.length*.5,h.length,age+(seed+i)*80,
        {reduced,angle:a,height});
    }
  }else{
    const count=Math.max(1,Math.round(h.length/(h.width*1.5))),width=h.length/count;
    for(let i=0;i<count;i++){
      paintProcessedEffect(ctx,'galeWindGust',(i+.5)*width,0,width,age+(seed+i)*80,{reduced,height:h.width});
    }
  }
  ctx.restore();
}
function drawGaleSlash(ctx,h,reduced){
  const age=Math.max(0,-h.armIn),life=Math.max(1,age+h.left),t=Math.min(1,age/life);
  const fade=Math.max(0,1-t*t),sweep=reduced?1:Math.min(1,t*4.5);
  const len=h.length*sweep,w=Math.max(4,h.width*(.62-.38*t));
  ctx.save();ctx.rotate(h.angle||0);
  ctx.fillStyle=`rgba(120,225,255,${(.75*fade).toFixed(3)})`;
  ctx.beginPath();
  ctx.moveTo(0,0);ctx.lineTo(len*.12,-w*.55);ctx.lineTo(len*.88,-w*.55);
  ctx.lineTo(len,0);ctx.lineTo(len*.88,w*.55);ctx.lineTo(len*.12,w*.55);
  ctx.closePath();ctx.fill();
  ctx.strokeStyle=`rgba(205,246,255,${(.92*fade).toFixed(3)})`;ctx.lineWidth=2;ctx.stroke();
  ctx.fillStyle=`rgba(245,253,255,${(.98*fade).toFixed(3)})`;
  ctx.beginPath();
  ctx.moveTo(0,0);ctx.lineTo(len*.5,-w*.24);ctx.lineTo(len,0);ctx.lineTo(len*.5,w*.24);
  ctx.closePath();ctx.fill();
  ctx.restore();
}
// Maestro pulses: rings of the pixel sound-wave crescent (resonance-ripple-animation, 4 frames of 36x50) travel outward
// from the centre; a thin pixel edge marks the hit circle in place of the old gradient disk and canvas arcs.
function drawResonanceRipple(ctx,h,reduced){
  const key='resonanceRippleAnimation';
  if(!sprites[key]?.complete||!sprites[key].naturalWidth)return false;
  const age=Math.max(0,-h.armIn),life=Math.max(1,age+h.left),t=Math.min(1,age/life);
  const fade=Math.min(1,h.left/140)*Math.min(1,.5+age/80);
  const frame=reduced?1:Math.floor(age/75)%4;
  ctx.save();ctx.globalAlpha=fade;
  ctx.strokeStyle='rgba(255,226,170,.8)';ctx.lineWidth=2;
  ctx.beginPath();ctx.arc(0,0,h.r,0,TAU);ctx.stroke();
  const count=8;
  for(let j=0;j<2;j++){
    const f=reduced?.5+j*.3:(t*1.5+j/2)%1,d=h.r*(.25+.65*f),height=Math.max(20,TAU*d/count*.9);
    for(let i=0;i<count;i++){
      const a=i*TAU/count+j*Math.PI/count;
      paintEffectArt(ctx,key,Math.cos(a)*d,Math.sin(a)*d,height*36/50,a,1-f*.6,frame,4,height);
    }
  }
  ctx.restore();
  return true;
}
// The maestro's rest march: five staff lines span the band, so the outer two are its edges, and the notes are the
// maestro's pixel note (353, 24x24) instead of canvas ellipses. No filled or outlined rectangle.
function drawRhythmStaff(ctx,h,reduced){
  const age=Math.max(0,-h.armIn),life=Math.max(1,age+h.left),t=Math.min(1,age/life);
  const fade=Math.min(1,h.left/160)*Math.min(1,.5+age/70),gap=h.width/4;
  ctx.save();ctx.globalAlpha=fade;ctx.rotate(h.angle||0);
  ctx.strokeStyle='rgba(255,236,190,.85)';ctx.lineWidth=2;
  for(let i=-2;i<=2;i++){
    const y=Math.round(i*gap);
    ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(h.length,y);ctx.stroke();
  }
  const notes=Math.max(2,Math.floor(h.length/(h.width*.9))),size=Math.max(16,h.width*.8);
  for(let k=0;k<notes;k++){
    const x=(k+.5)*h.length/notes,row=((k*3)%5)-2;
    const lift=reduced?0:Math.max(0,1-Math.abs(t*h.length-x)/(h.width*.6))*gap*.5;
    paintProcessedEffect(ctx,'musicNote',x,row*gap*.4-lift,size,0);
  }
  ctx.restore();
}
function drawThornBurst(ctx,h,reduced){
  const age=Math.max(0,-h.armIn),life=Math.max(1,age+h.left),ext=Math.min(1,age/70);
  const fade=Math.min(1,h.left/130);
  ctx.save();ctx.globalAlpha=fade;
  const g=ctx.createRadialGradient(0,0,h.r*.1,0,0,h.r);
  g.addColorStop(0,'rgba(54,86,32,.55)');g.addColorStop(1,'rgba(30,48,20,.08)');
  circle(ctx,0,0,h.r,g,'rgba(200,236,130,.74)',1.8);
  hazardShape(ctx,h,0);ctx.clip();
  const base=h.angle||0;
  for(let layer=0;layer<2;layer++){
    const count=layer?9:13;
    for(let i=0;i<count;i++){
      const a=base+layer*.2+i*TAU/count,len=h.r*(layer?.6:.95+.18*(i%3===0?1:0))*(.55+.45*ext),w=h.r*(layer?.1:.13);
      ctx.save();ctx.rotate(a);
      ctx.beginPath();ctx.moveTo(h.r*.1,-w);ctx.lineTo(len,0);ctx.lineTo(h.r*.1,w);ctx.closePath();
      ctx.fillStyle=layer?'#27401a':'#35541f';ctx.fill();
      ctx.strokeStyle='#a7d36a';ctx.lineWidth=1.2;ctx.stroke();
      ctx.fillStyle='#f4ffd2';
      ctx.beginPath();ctx.moveTo(len*.8,-w*.22);ctx.lineTo(len,0);ctx.lineTo(len*.8,w*.22);ctx.closePath();ctx.fill();
      ctx.restore();
    }
  }
  if(!reduced){
    const t=Math.min(1,age/life);
    ctx.fillStyle='#4a3a22';
    for(let i=0;i<9;i++){
      const a=base*1.7+i*TAU/9,d=h.r*(.4+.7*t),y=Math.sin(Math.PI*t)*-14*(1+i%3*.3);
      ctx.fillRect(Math.cos(a)*d-2,Math.sin(a)*d+y-2,4,4);
    }
  }
  ctx.restore();
}
// 720-pendulum-scar: the 192px cell holds the damaging band at radius 62-83, opening to the left.
// Frame 0 is the fresh cut, 1-2 smoulder in turn, 3 cools over the last 900ms.
function drawSlashScar(ctx,h,reduced){
  const age=Math.max(0,-h.armIn);
  const frame=h.left<900?3:age<200?0:reduced?1:1+Math.floor(age/240)%2;
  // The sheet shows the whole swing; only the part the axe has already cut is visible.
  // The swing's own two ends get a little room for the sheet's pointed tips.
  const arc=TAU-h.gapSize,middle=h.gapAngle+Math.PI,offset=Math.sin(middle-h.angle),whole=h.spread-arc<.01;
  const startTip=whole||offset<0?.3:0,endTip=whole||offset>0?.3:0;
  ctx.save();
  ctx.beginPath();ctx.moveTo(0,0);ctx.arc(0,0,h.from+h.band*2,middle-arc/2-startTip,middle+arc/2+endTip);ctx.closePath();ctx.clip();
  const painted=paintProcessedEffect(ctx,'pendulumScar',0,0,h.from*192/72.5,age,
    {frame,angle:h.angle,alpha:Math.min(1,h.left/400)});
  ctx.restore();
  return painted;
}
// Visible opaque bounds (cw × ch) inside one sprite cell for line-band hazards.
// Scaling by opaque height matches the drawn art directly to h.width without
// background boxes or squashed multi-tile repetition.
const LINE_BAND_ART={
  gatekeeperCrack:{cw:246,ch:81,fadeMs:220,singleUpTo:2.2},
  forgeFlameAnimation:{cw:236,ch:44,fadeMs:120},
  forgeFlame:{cw:62,ch:12,fadeMs:120},
  rootStrandAnimation:{cw:56,ch:9,fadeMs:220},
  rootStrand:{cw:62,ch:10,fadeMs:220},
  rootWaveAnimation:{cw:210,ch:38,fadeMs:220},
  glassLine:{cw:58,ch:6,fadeMs:220},
  gateTwinResonance:{cw:214,ch:72,fadeMs:120},
  maestroMarchBeat:{cw:33,ch:6,fadeMs:120,maxHeightRatio:3.5},
  stormGlideShear:{cw:246,ch:46,fadeMs:220},
  gatekeeperCharge:{cw:180,ch:80,fadeMs:120},
  crabCharge:{cw:186,ch:84,fadeMs:120},
  plateStrike:{cw:55,ch:53,fadeMs:120},
  valveShieldSlam:{cw:80,ch:25,fadeMs:120,single:true},
  houndBite:{cw:38,ch:24,fadeMs:120,single:true,offset:.65},
};
function drawLineBandSprite(ctx,key,h,frame,frames,alpha=1){
  const image=sprites[key];
  if(!image?.complete||!image.naturalWidth)return false;
  const fw=image.naturalWidth/frames,fh=image.naturalHeight;
  const meta=LINE_BAND_ART[key],cw=meta?.cw||fw,ch=meta?.ch||fh;
  const rawHeight=h.width*fh/ch;
  const height=meta?.maxHeightRatio?Math.min(rawHeight,h.width*meta.maxHeightRatio):rawHeight;
  ctx.save();
  ctx.globalAlpha*=alpha;
  ctx.rotate(h.angle||0);
  if(meta?.single){
    if(meta.offset!=null){
      const drawW=height*fw/fh;
      sprite(ctx,key,h.length*meta.offset-drawW/2,-height/2,drawW,height,frame,frames);
    }else{
      const drawW=h.length*fw/cw;
      const drawH=Math.min(height,drawW*(fh/fw)*1.35);
      sprite(ctx,key,h.length/2-drawW/2,-drawH/2,drawW,drawH,frame,frames);
    }
  }else{
    const tile=height*cw/fh,ratio=h.length/Math.max(1,tile);
    const count=ratio<=(meta?.singleUpTo||1.55)?1:Math.max(1,Math.round(ratio));
    const span=h.length/count,drawW=span*fw/cw;
    const drawH=Math.min(height,drawW*(fh/fw)*1.35);
    for(let i=0;i<count;i++){
      ctx.save();
      ctx.translate((i+.5)*span,0);
      if(i%2)ctx.scale(-1,1);
      sprite(ctx,key,-drawW/2,-drawH/2,drawW,drawH,frame,frames);
      ctx.restore();
    }
  }
  ctx.restore();
  return true;
}
function drawSabrePlant(ctx,h,reduced){
  const age=Math.max(0,-h.armIn),p=Math.min(1,age/180);
  const drop=reduced?0:Math.max(0,1-age/65);
  ctx.save();
  // Expanding impact ring and ground cracks
  const r=h.r*(0.45+0.55*p),fade=1-p*0.85;
  ctx.globalAlpha=fade;
  circle(ctx,0,0,r,'rgba(255,196,112,0.22)','rgba(255,222,148,0.92)',3);
  ctx.strokeStyle='rgba(255,236,184,0.85)';ctx.lineWidth=2;
  for(let i=0;i<6;i++){
    const a=i*Math.PI/3+0.25;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a)*r*0.25,Math.sin(a)*r*0.25);
    ctx.lineTo(Math.cos(a)*r*0.95,Math.sin(a)*r*0.95);
    ctx.stroke();
  }
  // Plunging curved sabre (311-sabre-sentinel-sword.png)
  ctx.globalAlpha=Math.min(1,fade*1.35);
  ctx.translate(0,-drop*54);
  ctx.rotate(Math.PI/2+0.18);
  paintEnemyWeapon(ctx,'sabreSentinel',30,72,-28);
  ctx.restore();
}
function drawSabrePlanted(ctx,h,reduced){
  const age=Math.max(0,-h.armIn);
  const fade=Math.min(1,(h.left??200)/140);
  const wobble=!reduced&&age<150?Math.sin(age*0.09)*(1-age/150)*0.18:0;
  ctx.save();
  ctx.globalAlpha=fade;
  // Ground crack & shadow at blade entry
  ctx.fillStyle='rgba(20,14,12,0.52)';
  ctx.beginPath();ctx.ellipse(0,3,15,6,0,0,TAU);ctx.fill();
  ctx.strokeStyle='rgba(255,196,112,0.75)';ctx.lineWidth=1.5;
  ctx.beginPath();ctx.ellipse(0,3,13,5,0,0,TAU);ctx.stroke();
  if(!reduced&&age<180){
    const sp=age/180;
    ctx.globalAlpha=fade*(1-sp);
    ctx.fillStyle='#ffe29c';
    for(let i=0;i<5;i++){
      const a=-Math.PI*0.85+i*Math.PI*0.18,d=8+sp*22;
      ctx.fillRect(Math.cos(a)*d-1.5,Math.sin(a)*d*0.6-1.5,3,3);
    }
    ctx.globalAlpha=fade;
  }
  // Planted curved sabre angled into the ground (tip embedded near (0,0))
  ctx.rotate(-Math.PI/2-0.22+wobble);
  paintEnemyWeapon(ctx,'sabreSentinel',28,66,30);
  ctx.restore();
}
function drawSmithHammerStrike(ctx,h,reduced){
  const age=Math.max(0,-h.armIn);
  if(age>280)return;
  const slamT=reduced?1:Math.min(1,age/85);
  const fade=age>170?Math.max(0,1-(age-170)/110):1;
  // Swing angle from raised (-1.35 rad) down to flat impact (0 rad), with slight bounce
  const bounce=!reduced&&age>85&&age<170?Math.sin((age-85)/85*Math.PI)*0.08:0;
  const rot=-1.35*(1-slamT*slamT)-bounce;
  ctx.save();
  ctx.globalAlpha=fade;
  ctx.translate(22,-8);
  ctx.rotate(rot);
  // Pixel-art forge hammer handle
  ctx.fillStyle='#5c3a24';
  ctx.fillRect(-4,-48,8,44);
  ctx.fillStyle='#8c5c3a';
  ctx.fillRect(-2,-46,3,40);
  // Heavy iron hammer head with molten orange strike face
  ctx.fillStyle='#2a262c';
  ctx.fillRect(-22,-62,44,20);
  ctx.fillStyle='#544e5a';
  ctx.fillRect(-19,-59,38,14);
  ctx.fillStyle='#ff8a2b';
  ctx.fillRect(-22,-46,44,4);
  ctx.fillStyle='#ffe082';
  ctx.fillRect(-16,-45,32,2);
  ctx.restore();
}
function drawHazardArt(ctx,h,reduced){
  if(h.art==='sabrePlant'){drawSabrePlant(ctx,h,reduced);return true;}
  if(h.art==='sabrePlanted'){drawSabrePlanted(ctx,h,reduced);return true;}
  if(h.art==='galeWind'){drawGaleWind(ctx,h,reduced);return true;}
  if(h.art==='galeSlash'){drawGaleSlash(ctx,h,reduced);return true;}
  if(h.art==='resonanceRipple'&&h.kind==='circle'&&drawResonanceRipple(ctx,h,reduced))return true;
  if(h.art==='rhythmBar'&&h.kind==='line'){drawRhythmStaff(ctx,h,reduced);return true;}
  if(h.art==='thornBurst'){drawThornBurst(ctx,h,reduced);return true;}
  if(h.art==='pendulumScar'&&h.kind==='ring'&&drawSlashScar(ctx,h,reduced))return true;
  if(h.art==='gatekeeperSlam'||h.art==='gatekeeperCrack'){
    const opts={left:h.left,reduced};
    if(h.art==='gatekeeperSlam'){
      const age=-h.armIn,frame=hazardEffectFrame(h.art,effectArt.gatekeeperSlam,age,opts);
      paintProcessedEffect(ctx,'gatekeeperSlam',0,0,h.r*2,age,{...opts,frame});
    }else{
      const spec=effectArt.gatekeeperCrack,frame=effectFrame(spec,-h.armIn,{reduced});
      drawLineBandSprite(ctx,'gatekeeperCrack',h,frame,spec.frames,Math.min(1,(h.left??220)/220));
    }
    return true;
  }
  const {key,frame,frames}=hazardSprite(h,reduced),image=sprites[key];
  if(!image?.complete||!image.naturalWidth||h.kind==='cone'||h.kind==='ring'||h.art==='windWisp')return false;
  const bog=h.art==='rootBog',trap=h.art==='seedTrap';
  const line=h.kind==='line',fire=h.art==='forgeSlam'||h.art==='forgeFlame',rhythm=h.art==='rhythmBar';
  const fade=bog?Math.min(1,h.left/500):line&&!rhythm?Math.min(1,h.left/(fire?120:220)):.8+.2*Math.min(1,h.left/80);
  if(line){
    return drawLineBandSprite(ctx,key,h,frame,frames,fade);
  }
  ctx.save();ctx.globalAlpha=fade;
  // 스프라이트만 그린다. 범위 원·테두리와 클리핑을 뺐다.
  ctx.rotate(h.angle||0);
  if(bog)ctx.filter='grayscale(1) sepia(1) saturate(4) hue-rotate(302deg) brightness(1.45)';
  if(trap){
    const age=Math.max(0,-h.armIn);
    const pop=reduced||age>=220?1:age<120?.35+(age/120)*.85:1.2-((age-120)/100)*.2;
    const size=h.r*2*pop;
    sprite(ctx,key,-size/2,-size/2,size,size,frame,frames);
  }else{
    const size=h.r*(bog||reduced||frames>1?2:1.8+.2*Math.min(1,-h.armIn/65))*(h.art==='rootBurst'?1.4:1);
    sprite(ctx,key,-size/2,-size/2,size,size,frame,frames);
  }
  ctx.restore();
  return true;
}

function drawHazardAccents(ctx,h,radius,reduced){
  const {key,frame,frames}=hazardSprite(h,reduced),image=sprites[key];
  if(!image?.complete||!image.naturalWidth)return;
  const age=-h.armIn;
  ctx.save();
  hazardShape(ctx,h,radius);ctx.clip();
  if(h.kind==='ring'){
    const gaps=h.gapCount||1,step=TAU/gaps,opening=h.gapSize||0;
    const span=step-opening;
    const size=h.band*(h.art==='potionSplash'?1.65:1.85);
    const marks=Math.max(1,Math.min(20,Math.round(radius*span/(size*1.8))));
    for(let g=0;g<gaps;g++)for(let i=0;i<marks;i++){
      const angle=(h.gapAngle||0)+g*step+opening/2+(i+.5)*span/marks;
      paintEffectArt(ctx,key,Math.cos(angle)*radius,Math.sin(angle)*radius,size,angle,.92,frame,frames);
    }
  }else if(h.kind==='cone'){
    const opacity=frames>1?.9:reduced?.88:.82+.14*Math.sin(age/65);
    for(const offset of [-.28,0,.28]){
      const angle=h.angle+offset*h.spread;
      const length=h.length*(offset===0?.96:.8);
      ctx.save();ctx.rotate(angle);
      ctx.globalAlpha=opacity;
      sprite(ctx,key,0,-length*.32,length,length*.64,frame,frames);
      ctx.restore();
    }
  }else if(h.kind==='circle'){
    for(let i=0;i<8;i++){
      const angle=i*TAU/8;
      const progress=reduced?.6:((age/690+i*.23)%1);
      const distance=h.r*(.2+.7*progress);
      paintEffectArt(ctx,key,Math.cos(angle)*distance,Math.sin(angle)*distance,h.r*.31,angle,.32+.43*Math.sin(Math.PI*progress),frame,frames);
    }
  }else if(h.kind==='line'){
    ctx.rotate(h.angle);
    const progress=Math.min(1,age/Math.max(1,h.left+age));
    for(let i=0;i<3;i++){
      const fraction=reduced?(i+1)/4:progress-i*.135;
      if(fraction<0)continue;
      paintEffectArt(ctx,key,h.length*fraction,(i-1)*h.width*.18,h.width*1.65,0,.9-i*.19,frame,frames);
    }
  }
  ctx.restore();
}

// The gatekeeper's chain uses the warden's pixel chain link (32x16 art) along the band; the band itself is the chain, with no
// rectangle behind it. Links overlap a little so the chain reads unbroken while it ripples.
function drawGateChain(ctx,h,time,reduced){
  const len=h.length,count=Math.max(2,Math.round(len/26)),gap=len/count;
  const fade=Math.min(1,(h.left??220)/220);
  ctx.save();ctx.rotate(h.angle||0);
  for(let i=0;i<count;i++){
    const u=(i+.5)*gap,env=Math.sin(Math.PI*(i+.5)/count),v=reduced?0:Math.sin(i*.8-time/120)*Math.min(6,h.width*.3)*env;
    if(!paintProcessedEffect(ctx,'wardenChain',u,v,gap*1.2,0,{alpha:fade,height:Math.max(h.width,gap*.6)})){ctx.restore();return false;}
  }
  ctx.restore();
  return true;
}
// Finished sheets drawn straight into the hit area. `peak` is the opaque extent at the fullest frame (diameter, band height or cone mouth),
// `lead` the peak frame that is reached within the first 80 ms, `hold` and `holdN` the looping middle of open/hold/close sheets,
// `crop` a band that keeps its tile size and cuts the last tile, so a growing band does not squash its art,
// `burn` the frames a round-ended trail loops (`burnMs` each), leaving out the jet frames of a blast,
// `silent` a damaging hazard whose animation comes from a paired visual hazard.
const SHEET_FX={
  forgeFlameBand:{shape:'band',peak:44,fade:true,still:3,crop:true,burn:[3,4,5,6],burnMs:350,tailFade:1.0,retractMs:650},
  bellowsSuction:{shape:'cone',peak:88,apex:21,reach:106,noClip:true},
  bellowsFireCone:{shape:'cone',peak:86,apex:11,reach:116},
  bellowsFlameBand:{shape:'band',peak:34,fade:true,crop:true,noFlip:true,muzzleTaper:true,growMs:320},
  smithHammerSlam:{shape:'circle',peak:96,lead:2,silent:true},
  smithLavaCrack:{shape:'band',peak:28,hold:4,holdN:2,growMs:260},
  // The roller's lingering trail: smouldering cracks only, so it never reads as the launch jet.
  rollerScorch:{shape:'band',peak:30,fade:true,crop:true,still:1,burn:[1,2,1,6],burnMs:320,tailFade:0.75,retractMs:1800,pixelErode:true},
  smithSteamVent:{shape:'cone',peak:110,apex:5,reach:125,hold:3,holdN:3},
  rootWaveAnimation:{shape:'band',peak:42,lead:2},
  rootcrownBog:{shape:'circle',peak:106,fade:true,still:2},
  rootcrownSeedTrap:{shape:'circle',peak:76,fade:true},
  rootPathBurst:{shape:'circle',peak:75,lead:2,silent:true},
  rootShockwaveAnimation:{shape:'circle',peak:249,lead:2,silent:true},
  rootcrownStrand:{shape:'band',peak:25,fade:true,still:2},
  sporeBurstAnimation:{shape:'circle',peak:104,lead:2,silent:true},
  rootKnotRegrowth:{shape:'circle',peak:60,lead:2,silent:true},
};
function sheetFrame(c,spec,age,left,reduced){
  const n=spec.frames;
  if(reduced)return c.still??c.hold??c.lead??n-1;
  age=Math.max(0,age);
  if(c.hold!=null){
    const close=c.hold+c.holdN;
    if(age<200)return Math.min(c.hold-1,Math.floor(age/200*c.hold));
    if(left<200)return Math.min(n-1,close+Math.floor((200-Math.max(0,left))/200*(n-close)));
    return c.hold+Math.floor(age/120)%c.holdN;
  }
  if(spec.mode==='loop')return Math.floor(age/spec.duration*n)%n;
  if(c.lead){
    if(age<80)return Math.floor(age/80*c.lead);
    return c.lead+Math.min(n-c.lead-1,Math.floor((age-80)/((spec.duration-80)/(n-c.lead))));
  }
  return Math.min(n-1,Math.floor(age/spec.duration*n));
}
let bandMaskCanvas=null;
function getBandMaskCanvas(w,h){
  if(typeof document==='undefined')return null;
  if(!bandMaskCanvas)bandMaskCanvas=document.createElement('canvas');
  const cw=Math.max(1,Math.ceil(w)),ch=Math.max(1,Math.ceil(h));
  if(bandMaskCanvas.width<cw)bandMaskCanvas.width=cw;
  if(bandMaskCanvas.height<ch)bandMaskCanvas.height=ch;
  return bandMaskCanvas;
}
function hazardSeed(id){
  if(typeof id==='number')return id|0;
  let s=2166136261;
  const str=String(id||'');
  for(let i=0;i<str.length;i++)s=Math.imul(s^str.charCodeAt(i),16777619);
  return s|0;
}
function erodeBandPixels(octx,drawW,drawH,bandW,progress,seed){
  if(progress<=0)return;
  if(progress>=1){octx.clearRect(0,0,drawW,drawH);return;}
  const cell=4,cy=drawH/2,halfW=Math.max(1,bandW/2);
  const cols=Math.ceil(drawW/cell),rows=Math.ceil(drawH/cell);
  for(let gy=0;gy<rows;gy++){
    const ny=Math.min(1,Math.abs((gy+.5)*cell-cy)/halfW);
    const edgeKeep=(1-ny)*.22;
    const rowHash=Math.imul(gy+1,668265263)^seed;
    for(let gx=0;gx<cols;gx++){
      const h=Math.imul(Math.imul(gx+1,374761393)^rowHash,1274126177);
      const noise=((h^(h>>>15))>>>0)/4294967296;
      const nx=((gx+.5)*cell)/Math.max(1,drawW);
      const keep=nx*.52+edgeKeep+noise*.26;
      if(progress>keep)octx.clearRect(gx*cell,gy*cell,cell,cell);
    }
  }
}
function drawSheetFx(ctx,h,key,visual,reduced){
  const c=SHEET_FX[key],spec=effectArt[key],image=sprites[key];
  if(!c||!spec||!image?.complete||!image.naturalWidth)return false;
  if(c.silent&&!visual)return true;
  const fw=image.naturalWidth/spec.frames,fh=image.naturalHeight;
  const frame=c.burn&&h.roundEnds&&!reduced?c.burn[Math.floor(Math.max(0,-h.armIn)/c.burnMs)%c.burn.length]:sheetFrame(c,spec,-h.armIn,h.left,reduced);
  const alpha=c.retractMs&&h.roundEnds?1:c.fade?Math.max(0,Math.min(1,h.left/150)):1;
  if(c.shape==='circle'){
    const size=2*h.r*fw/c.peak;
    paintProcessedEffect(ctx,key,0,0,size,0,{frame,alpha,height:size*fh/fw});
  }else if(c.shape==='band'){
    const height=h.width*fh/c.peak,tile=height*fw/fh;
    const count=Math.max(1,c.crop?Math.ceil(h.length/tile):Math.round(h.length/tile)),span=c.crop?tile:h.length/count;
    const grow=c.growMs&&!reduced?Math.min(1,Math.max(0.08,(-h.armIn)/c.growMs)):1;
    const visLen=h.length*grow;
    if(c.tailFade&&h.roundEnds){
      const drawW=Math.max(1,Math.ceil(h.length)),drawH=Math.max(1,Math.ceil(Math.max(h.width,height)));
      const oc=getBandMaskCanvas(drawW,drawH);
      if(oc){
        const octx=oc.getContext('2d');
        octx.save();
        octx.setTransform(1,0,0,1,0,0);
        octx.globalCompositeOperation='source-over';
        octx.globalAlpha=1;
        octx.imageSmoothingEnabled=false;
        octx.clearRect(0,0,drawW,drawH);
        const cap=h.width/2,cy=drawH/2;
        octx.beginPath();
        octx.arc(cap,cy,cap,Math.PI/2,Math.PI*1.5);
        octx.arc(Math.max(cap,h.length-cap),cy,cap,-Math.PI/2,Math.PI/2);
        octx.closePath();
        octx.clip();
        for(let i=0;i<count;i++){
          octx.save();octx.translate((i+.5)*span,cy);
          if(i%2&&!c.noFlip)octx.scale(-1,1);
          paintProcessedEffect(octx,key,0,0,span,0,{frame,alpha:1,height});
          octx.restore();
        }
        if(c.pixelErode){
          const retractP=c.retractMs&&h.left<c.retractMs?1-Math.max(0,h.left)/c.retractMs:0;
          if(retractP>0)erodeBandPixels(octx,drawW,drawH,h.width,retractP,hazardSeed(h.id));
        }else{
          const fadeLen=Math.min(drawW*0.6,h.width*c.tailFade);
          if(fadeLen>1){
            const p=c.retractMs&&h.left<c.retractMs?1-Math.max(0,h.left)/c.retractMs:0;
            const end=fadeLen+p*drawW,start=end-fadeLen;
            octx.globalCompositeOperation='destination-in';
            const grad=octx.createLinearGradient(start,0,end,0);
            grad.addColorStop(0,'rgba(0,0,0,0)');
            grad.addColorStop(1,'rgba(0,0,0,1)');
            octx.fillStyle=grad;
            octx.fillRect(0,0,drawW,drawH);
          }
        }
        octx.restore();
        ctx.save();
        ctx.rotate(h.angle||0);
        ctx.globalAlpha*=alpha;
        ctx.drawImage(oc,0,0,drawW,drawH,0,-drawH/2,drawW,drawH);
        ctx.restore();
        if(key==='rollerScorch'&&h.coolAge!=null&&h.coolAge<550&&sprites.forgeFlameBand?.complete){
          const flameAlpha=Math.max(0,1-h.coolAge/550);
          if(flameAlpha>0.01){
            ctx.save();
            ctx.globalAlpha*=flameAlpha;
            drawSheetFx(ctx,h,'forgeFlameBand',visual,reduced);
            ctx.restore();
          }
        }
        return true;
      }
    }
    ctx.save();
    if(h.roundEnds){hazardShape(ctx,h,0);ctx.clip();}
    ctx.rotate(h.angle||0);
    if(c.muzzleTaper){
      // Scale vertical slices near the nozzle so the whole flame (core + rim) flares out as a real cone.
      const drawLen=grow<1?visLen:h.length;
      const m=Math.min(drawLen,Math.min(h.length*0.4,52)),step=2,minScale=0.3;
      const prevAlpha=ctx.globalAlpha;
      ctx.globalAlpha=prevAlpha*alpha;
      for(let x=0;x<m;x+=step){
        const w=Math.min(step,m-x),t=Math.min(1,(x+w*0.5)/Math.min(h.length*0.4,52));
        const sy=minScale+(1-minScale)*t,dh=height*sy;
        const u=((x%tile)+tile)%tile,sx=frame*fw+(u/tile)*fw;
        const sw=Math.max(0.5,Math.min(fw-(u/tile)*fw,(w/tile)*fw));
        ctx.drawImage(image,sx,0,sw,fh,x,-dh/2,w+0.5,dh);
      }
      ctx.globalAlpha=prevAlpha;
      if(drawLen>m){
        ctx.beginPath();ctx.rect(m,-height,drawLen-m,height*2);ctx.clip();
        for(let i=0;i<count;i++){
          ctx.save();ctx.translate((i+.5)*span,0);
          if(i%2&&!c.noFlip)ctx.scale(-1,1);
          paintProcessedEffect(ctx,key,0,0,span,0,{frame,alpha,height});
          ctx.restore();
        }
      }
      ctx.restore();
      return true;
    }else if(c.crop&&!h.roundEnds){ctx.beginPath();ctx.rect(0,-height,h.length,height*2);ctx.clip();}
    else if(grow<1){ctx.beginPath();ctx.rect(-8,-height,visLen+8,height*2);ctx.clip();}
    if(c.growMs){
      // Molten origin burst at caster's feet so the fissure clearly erupts from smith
      ctx.save();
      ctx.globalAlpha=alpha*0.85;
      circle(ctx,0,0,h.width*0.72,'rgba(255,112,24,0.55)','rgba(255,214,110,0.9)',2);
      ctx.restore();
    }
    for(let i=0;i<count;i++){
      ctx.save();ctx.translate((i+.5)*span,0);
      if(i%2&&!c.noFlip)ctx.scale(-1,1);
      paintProcessedEffect(ctx,key,0,0,span,0,{frame,alpha,height});
      ctx.restore();
    }
    ctx.restore();
  }else{
    const run=c.reach-c.apex,scaleX=h.length/run,scaleY=scaleX*Math.tan(h.spread/2)*run/(c.peak/2);
    ctx.save();ctx.rotate(h.angle||0);
    paintProcessedEffect(ctx,key,(fw/2-c.apex)*scaleX,0,fw*scaleX,0,{frame,alpha,height:fh*scaleY});
    ctx.restore();
  }
  return true;
}
function drawBossHazardEffect(ctx,h,tint,reduced,sharedEdge){
  const key=h.fx==='valveSteam'&&h.kind==='circle'?'valveSteamBurst':h.fx,image=sprites[key];
  if(!image?.complete||!image.naturalWidth)return false;
  if(SHEET_FX[key])return drawSheetFx(ctx,h,key,false,reduced);
  const age=-h.armIn, angle=h.angle||0, opts={reduced,left:h.left,angle};
  if(h.kind==='circle'&&(key==='pillarMud'||key==='plateStrike')){
    // The perimeter is about 28 px from centre in the mud frames and 26 in the plate frames.
    const artRadius=key==='pillarMud'?28:26;
    ctx.save();
    const drawn=paintProcessedEffect(ctx,key,0,0,h.r*64/artRadius,age,opts);
    ctx.restore();
    return drawn;
  }
  if(key==='crabShellSuture'){
    const distance=h.length*.45;
    return paintProcessedEffect(ctx,key,Math.cos(angle)*distance,Math.sin(angle)*distance,h.length,age,opts);
  }
  if(h.kind==='line'){
    const spec=effectArt[key],meta=LINE_BAND_ART[key];
    const frames=spec?spec.frames*(spec.groups||1):1;
    const frame=spec?effectFrame(spec,age,opts):0;
    const alpha=Math.min(1,(h.left??220)/(meta?.fadeMs||220));
    return drawLineBandSprite(ctx,key,h,frame,frames,alpha);
  }
  // 스프라이트가 범위를 그리므로 같은 자리에 색 원·테두리를 덧그리지 않는다.
  // A valveSteam puff can be a circle hazard with no length/spread; it falls through to the generic circle art.
  if(key==='magnetPull'||(key==='valveSteam'&&h.kind!=='circle')){
    const width=h.length*1.08, offset=width*(.5-3/96);
    ctx.save();
    paintProcessedEffect(ctx,key,Math.cos(angle)*offset,Math.sin(angle)*offset,width,age,
      {...opts,height:2*h.length*Math.sin(h.spread/2)});
    ctx.restore();
  }else if(h.kind==='cone'){
    ctx.save();
    for(const k of [-.24,0,.24]){
      const direction=angle+k*h.spread,length=h.length*(k===0?1:.85);
      paintProcessedEffect(ctx,key,Math.cos(direction)*length*.46,Math.sin(direction)*length*.46,length,age,
        {...opts,angle:direction,alpha:k===0?1:.55,height:length*56/96});
    }
    ctx.restore();
  }else if(key==='stormWindCurrent'){
    // The 344 current (56x32) is sized to the circle so the wind itself fills the hit area.
    const inward=h.effect==='pull', swirl=h.effect==='swirl';
    if(swirl){
      const rings=reduced?[{d:.62,n:6}]:[{d:.74,n:9},{d:.4,n:5}];
      rings.forEach((ring,r)=>{
        const width=TAU*ring.d*h.r/ring.n*1.15;
        for(let i=0;i<ring.n;i++){
          const direction=i*TAU/ring.n+(reduced?0:age/(r?380:520))+r*.3;
          paintProcessedEffect(ctx,key,Math.cos(direction)*h.r*ring.d,Math.sin(direction)*h.r*ring.d,width,age+i*48,
            {...opts,angle:direction+Math.PI/2,height:width*32/56*1.3});
        }
      });
    }else{
      const count=reduced?6:12,width=h.r*.62;
      for(let i=0;i<count;i++){
        const direction=i*TAU/count+(i%2)*.18;
        const phase=reduced?.5:(age/650+i*.37)%1;
        const distance=h.r*(.2+.58*(inward?1-phase:phase));
        paintProcessedEffect(ctx,key,Math.cos(direction)*distance,Math.sin(direction)*distance,width,age+i*32,
          {...opts,angle:direction+(inward?Math.PI:0),height:width*32/56*1.3,alpha:.45+.55*Math.sin(phase*Math.PI)});
      }
    }
  }else if(key==='centipedePlateImpact'&&h.kind==='circle'){
    // The plate art is a horizontal band; cross two of them so the debris
    // covers the round hit area instead of a strip through it.
    for(const turn of [0,Math.PI/2])paintProcessedEffect(ctx,key,0,0,h.r*2.1,age,{...opts,angle:angle+turn});
  }else if(key==='bombExplosion'&&h.kind==='circle'){
    const frame=hazardEffectFrame(key,effectArt[key],age,opts);
    const total=Math.max(1,(h.left??0)+age);
    drawBlastFx(ctx,'bomber',0,0,h.r,Math.min(1,Math.max(0,age/total)),hazardSeed(h.id),reduced,{
      paintSprite:maxSize=>paintProcessedEffect(ctx,key,0,0,maxSize,age,{...opts,frame})
    });
    return true;
  }else{
    const frame=hazardEffectFrame(key,effectArt[key],age,opts);
    // 고리 위험(해골 충격파)은 r가 없으므로 지금 퍼진 반지름으로 크기를 잡는다.
    const size=h.kind==='ring'?(ringRadius(h,age,h.left+age)+(h.band||0)/2)*2:h.r*2.15;
    paintProcessedEffect(ctx,key,0,0,size,age,{...opts,frame});
  }
  return true;
}

function drawCombatEffect(ctx,h,reduced){
  const spec=effectArt[h.art],image=sprites[h.art];
  if(!spec||!image?.naturalWidth||h.armIn>0)return;
  if(SHEET_FX[h.art]){
    drawSheetFx(ctx,h,h.art,true,reduced);
    if(h.art==='smithHammerSlam')drawSmithHammerStrike(ctx,h,reduced);
    return;
  }
  const width=h.r*2,angle=h.angle||0;
  const offset=h.art==='crabMuzzle'||h.art==='centipedeGlassFlash'?width*.34:0;
  const height=width*image.naturalHeight*spec.frames/image.naturalWidth;
  paintProcessedEffect(ctx,h.art,Math.cos(angle)*offset,Math.sin(angle)*offset,width,-h.armIn,{reduced,height,angle});
}

function drawPendulumAxe(ctx,h,time,reduced){
  const progress=Math.max(0,Math.min(1,-h.armIn/Math.max(1,h.left-h.armIn)));
  // 859-pendulum-axe-burning: in the 48x112 cell the shaft runs along x=20.5 and the blade tip is at y=24.5.
  // The tip lands on h.length, 80px from the pivot; only flames reach past it.
  const px=h.length/80,left=-20.5*px,top=-h.length-24.5*px,width=48*px,height=112*px;
  const key='enemy-weapon:pendulum',{frames,frameMs}=enemyWeaponArt.pendulum;
  const frame=reduced?0:Math.floor(time/frameMs)%frames;
  const glow=WEAPON_VARIANT_GLOW[h.vfx];
  const presence=weaponPresence(h,progress),back=h.sweepReverse?1:-1;
  if(presence.alpha<=.01)return;
  for(let i=reduced||h.armIn>0?0:2;i>=0;i--){
    const t=progress-i*.032;
    if(t<0)continue;
    const step=sweepShare(h,t);
    const angle=h.angle+h.spread*((h.sweepReverse?1-step:step)-.5)+back*.32*presence.cock;
    ctx.save();ctx.rotate(angle+Math.PI/2);
    ctx.globalAlpha*=presence.alpha;
    if(presence.extend!==1)ctx.scale(1,presence.extend);
    if(h.sweepReverse)ctx.scale(-1,1);
    if(i){
      ctx.globalAlpha*=i===1?.34:.15;
      spriteSilhouette(ctx,key,left,top,width,height,glow||'#ff9a3c',frame,frames);
    }else if(sprites[key]?.naturalWidth){
      if(!reduced){ctx.shadowColor=glow||'#ff8a2e';ctx.shadowBlur=h.armIn>0?6:14;}
      withWeaponVariant(ctx,h.vfx,()=>sprite(ctx,key,left,top,width,height,frame,frames),false);
      if(h.armIn<=0){
        ctx.save();
        ctx.globalAlpha*=.24;
        spriteSilhouette(ctx,key,left,top,width,height,glow||'#fff1d7',frame,frames);
        ctx.restore();
      }
    }else{
      ctx.strokeStyle=glow||'#ab7052';ctx.lineWidth=6;
      ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(0,-h.length);ctx.stroke();
      ctx.fillStyle=glow||'#f0dad1';ctx.strokeStyle='#572d31';ctx.lineWidth=2;
      ctx.beginPath();ctx.moveTo(-4,-h.length);ctx.lineTo(16*px,-h.length);
      ctx.lineTo(17*px,-60*px);ctx.lineTo(10*px,-50*px);
      ctx.lineTo(-4,-66*px);ctx.closePath();ctx.fill();ctx.stroke();
    }
    if(!i)drawWeaponVariantFx(ctx,h.vfx,0,-87*px,9*px,9.6*px,time,reduced);
    ctx.restore();
  }
}

const bladeSpinClocks=new Map();
// Each snapshot re-bases the countdown with its network jitter; a sweep keeps its own start time and only drifts toward the server's.
function smoothBladeProgress(h,time){
  const implied=time+h.armIn,duration=Math.max(1,h.left-h.armIn);
  let clock=bladeSpinClocks.get(h.id);
  if(!clock||Math.abs(implied-clock.start)>300){clock={start:implied,seen:time};bladeSpinClocks.set(h.id,clock);}
  else if(clock.seen!==time){clock.start+=(implied-clock.start)*.04;clock.seen=time;}
  if(bladeSpinClocks.size>48)bladeSpinClocks.forEach((c,id)=>{if(time-c.seen>2000)bladeSpinClocks.delete(id);});
  return Math.max(0,Math.min(1,(time-clock.start)/duration));
}
// Weapons are drawn out at the start of the windup instead of popping in on arm: a quick
// snap out of the hilt (slight overshoot), a held cocked pose, then a fast return to the
// swing start just before it arms. They fade near the end of the swing.
// Visual only: the hit pose (hazardBladePose) is untouched.
const WEAPON_DRAW_MS=110,WEAPON_SET_MS=70,WEAPON_FADE_SHARE=.14;
function weaponPresence(h,progress){
  if(h.armIn>0){
    const total=Math.max(1,h.total||h.armIn),elapsed=Math.max(0,total-h.armIn);
    const drawMs=Math.min(WEAPON_DRAW_MS,total*.35),draw=Math.min(1,elapsed/drawMs);
    // easeOutBack: reaches full length fast and overshoots a touch before settling.
    const c=1.9,back=1+(c+1)*Math.pow(draw-1,3)+c*Math.pow(draw-1,2);
    const setMs=Math.min(WEAPON_SET_MS,total*.25),set=Math.max(0,Math.min(1,h.armIn/setMs));
    return {alpha:Math.min(1,draw*2.5),extend:.3+.7*back,cock:Math.min(1,draw*1.6)*set*set};
  }
  const tail=Math.max(0,Math.min(1,(1-progress)/WEAPON_FADE_SHARE));
  return {alpha:.35+.65*tail,extend:1,cock:0};
}
// The clockhand keeps its hand out during its swings and the throw turn without fading.
function clockhandPresence(){
  return {alpha:1,extend:1,cock:0};
}
function bladeProgress(h,time){
  if(h.armIn>0)return 0;
  return h.id==null?Math.max(0,Math.min(1,-h.armIn/Math.max(1,h.left-h.armIn))):smoothBladeProgress(h,time);
}
// Scales the weapon along its length from the hilt end (closest to the wielder).
function extendFromHilt(ctx,radius,length,extend){
  if(extend===1)return;
  const hilt=-radius+length/2;
  ctx.translate(0,hilt);ctx.scale(1,extend);ctx.translate(0,-hilt);
}
function drawHazardBlade(ctx,h,bladeType,time,reduced,showBladeHitboxes){
  const warning=h.armIn>0;
  const progress=bladeProgress(h,time);
  const blade=hazardBladePose(h,progress),drawn=weaponPresence(h,progress);
  const presence=bladeType==='clockhand'?clockhandPresence():drawn;
  if(presence.alpha<=.01)return;
  if(!warning&&bladeType==='bladedancer'&&h.kind==='cone'){
    // The wake covers only the ring the sword passes through.
    paintPixelEffect(ctx,0,0,h.length+12,pixels=>{
      hazardShape(pixels,{kind:'ring',band:blade.length,gapAngle:blade.heading-.325+Math.PI,gapSize:TAU-.65},blade.radius);
      pixels.fillStyle=`rgba(${ELEMENT_TINT[h.vfx]||'255,120,80'},${.3*presence.alpha})`;pixels.fill();
    });
  }
  const back=blade.mirrored?1:-1,cock=h.kind==='cone'?back*.32*presence.cock:0;
  const ghosts=!reduced&&!warning&&h.kind==='cone'?3:0;
  // The afterimages stretch out while the blade is fast and close up as it slows.
  const trail=.16*(swingsWeapon(h)?swingSpeed(progress):1);
  for(let k=ghosts;k>=0;k--){
    const angle=blade.heading+cock+back*k*trail;
    if(k>0&&Math.abs(angle-h.angle)>h.spread/2)continue;
    ctx.save();ctx.globalAlpha*=presence.alpha*(k?.22/k:1);
    ctx.rotate(angle+Math.PI/2);
    if(blade.mirrored)ctx.scale(-1,1);
    extendFromHilt(ctx,blade.radius,blade.length,presence.extend);
    withWeaponVariant(ctx,h.vfx,()=>paintEnemyWeapon(ctx,blade.type,blade.width,blade.length,blade.radius),!reduced&&k===0&&!warning);
    if(k===0&&!warning)drawWeaponVariantFx(ctx,h.vfx,0,-blade.radius-blade.length/2,-blade.radius+blade.length/2,blade.width/2,time,reduced);
    if(showBladeHitboxes&&k===0&&!warning)strokeEnemyBladeBounds(ctx,blade);
    ctx.restore();
  }
}
// A clockhand warning is a plain fan shown only during the initial windup before swinging begins.
function drawClockhandFan(ctx,h,next,time,element){
  if(!(h.armIn>0))return;
  const tint=element||'255,172,134';
  const fan=(swing,share,fill,dashed)=>{
    if(share<=.001)return;
    const dir=swing.sweepReverse?-1:1,arc=swing.spread*share;
    hazardShape(ctx,{kind:'cone',length:swing.length,angle:swing.angle-dir*(swing.spread-arc)/2,spread:arc},0);
    ctx.fillStyle=`rgba(${tint},${fill})`;ctx.fill();
    if(dashed){ctx.setLineDash([7,7]);ctx.strokeStyle=`rgb(${tint})`;ctx.lineWidth=2.5;ctx.stroke();ctx.setLineDash([]);}
  };
  fan(h,1,.12,true);
  fan(h,Math.max(0,Math.min(1,1-h.armIn/Math.max(1,h.total||h.armIn))),.18,false);
}
function paintHazardGround(ctx,h,radius,{fill,edge,width=3,dashed=false,offset=0,charge=0}){
  skillZoneFx.isolated(ctx,pixels=>{
    hazardShape(pixels,h,radius);
    pixels.fillStyle=fill;pixels.fill();
    if(charge>0){
      pixels.save();pixels.clip();pixels.rotate(h.angle);
      pixels.fillStyle=edge;pixels.globalAlpha*=.42;
      pixels.fillRect(0,-h.width/2,h.length*charge,h.width);
      pixels.restore();
    }
    pixels.setLineDash(dashed?[8,7]:[]);pixels.lineDashOffset=offset;
    pixels.strokeStyle=edge;pixels.lineWidth=width;pixels.stroke();
  });
}
function drawHazardArea(ctx,h,{warning,radius,tint,element,saintSlam,time,reduced}){
  if(warning){
    const total=Math.max(1,h.total||h.armIn),k=Math.max(0,Math.min(1,1-h.armIn/total));
    const warningEdge=element||(h.art==='rootBog'?'255,152,170':saintSlam?'255,222,130':h.harmful?'255,178,139':tint);
    if(h.kind==='ring'&&h.style==='clockJudgeShockwave'){
      // The ring sweeps everything between its gaps, so the warning shows those whole fans and fills them outward until the slam.
      const outer=Math.max(h.from,h.to)+h.band/2,fan=reach=>hazardShape(ctx,{...h,band:reach},reach/2);
      fan(outer);ctx.fillStyle=`rgba(${tint},.14)`;ctx.fill();
      if(k>0){fan(outer*k);ctx.fillStyle=`rgba(${tint},.2)`;ctx.fill();}
      fan(outer);ctx.setLineDash([8,7]);ctx.lineDashOffset=reduced?0:-time/40;
      ctx.strokeStyle=`rgba(${warningEdge},${.6+.34*k})`;ctx.lineWidth=3;ctx.stroke();ctx.setLineDash([]);
      return true;
    }
    paintHazardGround(ctx,h,radius,{
      fill:`rgba(${tint},${h.harmful?.08+.20*k:.06+.10*k})`,
      edge:`rgba(${warningEdge},${.6+.34*k})`,dashed:true,offset:reduced?0:-time/40,
      charge:h.kind==='line'&&h.bar?k:0,
    });
    if(h.kind==='ring'&&h.from!==h.to){
      paintHazardGround(ctx,h,h.to,{fill:`rgba(${tint},.035)`,edge:`rgba(${tint},.3)`,width:2,dashed:true});
    }
    if(h.bomb){
      // Arcing bomb drop animation from the thrower/porter into the landing circle.
      const sx=Number.isFinite(h.fromX)?h.fromX-h.x:0,sy=Number.isFinite(h.fromY)?h.fromY-h.y:-120;
      const bx=sx*(1-k),by=sy*(1-k)-Math.sin(k*Math.PI)*95;
      const bScale=.7+.45*Math.sin(k*Math.PI);
      circle(ctx,bx,by+12,6*(1-.4*Math.sin(k*Math.PI)),'rgba(7,16,24,.35)');
      circle(ctx,bx,by,8*bScale,'#3a3230','#ff9a5a',2);
      circle(ctx,bx+3*bScale,by-6*bScale,3*bScale,'#fff2a6');
    }
  }else if(h.style==='poison'&&h.kind==='circle'){
    const fade=Math.min(1,Math.max(0,h.left/900));
    if(h.flask&&!reduced&&h.armIn>-260)drawPoisonFlaskBurst(ctx,Math.min(1,-h.armIn/260),h.r);
    const cloudRadius=circleRadius(h,-h.armIn);
    if(cloudRadius<=0)return false;
    const scale=cloudRadius/h.r;
    skillZoneFx.groundDisk(ctx,cloudRadius,`rgba(150,85,200,${.20*fade})`,`rgba(195,135,235,${.58*fade})`);
    {
      const seed=Math.abs(Math.round(h.x*13+h.y*7))%100;
      for(let i=0;i<(reduced?2:6);i++){
        const cycle=reduced?.4:((time/900+seed*.1+i*.19)%1);
        const a=seed+i*1.05,d=cloudRadius*(.2+(i%3)*.24);
        const bx=Math.cos(a)*d,by=Math.sin(a)*d-cycle*10*scale;
        paintProcessedEffect(ctx,'poisonBubble',bx,by,16*scale,cycle*400,{reduced,alpha:fade*.8});
      }
    }
  }else if(h.style==='frost'&&h.kind==='circle'){
    const fade=Math.min(1,Math.max(0,h.left/900));
    skillZoneFx.groundDisk(ctx,h.r,`rgba(150,215,255,${.15*fade})`,`rgba(175,230,255,${.58*fade})`);
    const seed=(h.x*13+h.y*7)%100;
    for(let i=0;i<3;i++){
      const a=seed+i*2.1,d=h.r*(.25+i*.19);
      paintProcessedEffect(ctx,'art398',Math.cos(a)*d,Math.sin(a)*d,h.r*.46,-h.armIn+i*140,{reduced,alpha:.48*fade});
    }
  }else if(h.style==='chain'&&h.kind==='line'){
    const pulse=reduced?.5:.5+.5*Math.sin(time/60);
    hazardShape(ctx,h,radius);
    ctx.fillStyle=`rgba(${tint},${.14+.08*pulse})`;ctx.fill();
    ctx.save();ctx.rotate(h.angle);
    const steps=Math.max(2,Math.ceil(h.length/26));
    for(let i=0;i<steps;i++){
      const u=h.length*(i+.5)/steps,env=Math.sin(Math.PI*(i+.5)/steps);
      const v=reduced?0:Math.sin(i*.9-time/45)*(h.width*.42)*env;
      paintProcessedEffect(ctx,'wardenChain',u,v,h.length/steps*1.2);
    }
    ctx.restore();
  }else if(h.kind==='cone'&&h.sweep){
    const dur=Math.max(1,h.left-h.armIn),f=sweepShare(h,Math.max(0,Math.min(1,-h.armIn/dur)));
    const a0=h.angle-h.spread/2,cur=a0+h.spread*(h.sweepReverse?1-f:f);
    const back=h.sweepReverse?1:-1;
    skillZoneFx.isolated(ctx,pixels=>{
      hazardShape(pixels,h,radius);
      pixels.fillStyle=`rgba(${tint},.08)`;pixels.fill();
      // The wake trails the 34° sector used by the server hit check.
      hazardShape(pixels,{...h,angle:cur+back*.325,spread:.65},radius);
      pixels.fillStyle=`rgba(${tint},.16)`;pixels.fill();
      hazardShape(pixels,{...h,angle:cur,spread:34*Math.PI/180},radius);
      pixels.fillStyle=`rgba(${tint},.36)`;pixels.fill();
      pixels.strokeStyle='rgba(255,222,187,.9)';pixels.lineWidth=3;pixels.stroke();
    });
  }else if(h.style==='fire'&&h.kind==='cone'){
    const fade=Math.min(1,Math.max(0,h.left/220)),pulse=reduced?.5:.5+.5*Math.sin(time/75);
    // Once armed the fire pours out of the mouth (the cone's tip) over 350ms.
    const grow=reduced||h.armIn>0?1:Math.min(1,-h.armIn/350),eased=1-(1-grow)*(1-grow);
    const rad=Math.max(1,h.length*eased),halfSp=h.spread*.5;
    const grad=ctx.createRadialGradient(0,0,rad*.05,0,0,rad);
    grad.addColorStop(0,`rgba(255,240,160,${(.26+.06*pulse)*fade})`);
    grad.addColorStop(.45,`rgba(255,130,45,${(.18+.04*pulse)*fade})`);
    grad.addColorStop(.85,`rgba(220,60,20,${(.10+.03*pulse)*fade})`);
    grad.addColorStop(1,'rgba(180,35,15,0)');
    hazardShape(ctx,{...h,length:rad},radius);ctx.fillStyle=grad;ctx.fill();
    // The flame front animates independently of the active damage boundary.
    if(!h.noConeStroke){
      hazardShape(ctx,h,radius);
      ctx.strokeStyle=`rgba(255,189,124,${.62+.3*fade})`;ctx.lineWidth=2;ctx.stroke();
    }
    ctx.save();ctx.rotate(h.angle);
    for(let layer=0;layer<3;layer++){
      ctx.beginPath();ctx.moveTo(0,0);
      for(let j=-10;j<=10;j++){
        const angle=j/10*halfSp*(1-layer*.18);
        const flow=reduced?1:.92+.08*Math.sin(time/230+j*1.7-layer*2);
        const reach=rad*(1-layer*.18)*flow;
        ctx.lineTo(Math.cos(angle)*reach,Math.sin(angle)*reach);
      }
      ctx.closePath();ctx.fillStyle=['rgba(238,73,24,.12)','rgba(255,148,45,.16)','rgba(255,229,137,.22)'][layer];
      ctx.globalAlpha=fade;ctx.fill();
    }
    ctx.restore();
    {
      // The same pixel flames as the salamander's fire trail stream out from the mouth.
      const seed=Math.abs(Math.round(h.x*11+h.y*17))%100;
      for(let i=0;i<(reduced?3:8);i++){
        const cyc=reduced?(i+.5)/3:((time/620+seed*.13+i*.17)%1);
        const a=h.angle+((i%5)-2)*halfSp*.38*Math.min(1,.4+cyc);
        const d=rad*(.08+cyc*.82);
        paintProcessedEffect(ctx,'localFlame',Math.cos(a)*d,Math.sin(a)*d-6,18+cyc*18,time+i*70+seed*7,{reduced,alpha:(1-cyc*.65)*.55*fade});
      }
    }
  }else if(h.style==='fire'&&h.kind==='circle'){
    const fade=Math.min(1,Math.max(0,h.left/700)),pulse=reduced?.5:.5+.5*Math.sin(time/75);
    const rad=h.r;
    const seed=Math.abs(Math.round(h.x*11+h.y*17))%100;
    // 863 lava puddle pool (64x64, opaque radius ~27.5px) replaces the procedural orange circle when loaded.
    const drawn=paintProcessedEffect(ctx,'lavaPuddle',0,0,rad*64/27.5,time+seed*120,{reduced,alpha:fade});
    if(!drawn){
      skillZoneFx.groundDisk(ctx,rad,`rgba(255,125,45,${(.19+.05*pulse)*fade})`,`rgba(255,166,90,${.68*fade})`);
      for(let i=0,n=reduced||fireTrailCrowded?2:5;i<n;i++){
        const a=seed+i*1.26;
        const d=rad*(.25+(i%3)*.22);
        paintProcessedEffect(ctx,'localFlame',Math.cos(a)*d,Math.sin(a)*d-8,32,time+i*70,{reduced,alpha:fade*.8});
      }
    }
  }else if(h.blast&&h.kind==='circle'){
    const pulse=reduced?.5:.5+.5*Math.sin(time/55);
    const fill=saintSlam?tint:'255,150,80';
    const edge=saintSlam?'#ffd96b':'#ffd699';
    const inner=saintSlam?'rgba(255,236,170,.7)':'rgba(255,230,180,.7)';
    skillZoneFx.groundDisk(ctx,h.r,`rgba(${fill},${.28+.18*pulse})`,edge);
    circle(ctx,0,0,h.r*(.65+.25*pulse),null,inner,2);
  }else{
    const pulse=reduced?.5:.5+.5*Math.sin(time/100);
    const edge=element||(saintSlam?'255,232,160':h.harmful?'255,204,167':tint);
    paintHazardGround(ctx,h.arrow?{...h,arrow:false}:h,radius,{
      fill:`rgba(${tint},${h.harmful?.22+.08*pulse:.13})`,
      edge:`rgba(${edge},${h.harmful?.86:.58})`,
    });
  }
  return true;
}
const FIRE_TRAIL_FULL_FLAMES=12;
let fireTrailCrowded=false;
const FIRE_CELL=4;
const FIRE_FADE_MS=700;
const FIRE_FRAME_MS=85;
const FIRE_FLICKER_AMP=.28;
// 바깥에서 중심 순서. 변칙 속성으로 바뀐 화염 자국은 그 속성의 색으로 탄다.
const FIRE_TRAIL_TIER_MAX=[.09,.24,.48,.72];
const FIRE_TRAIL_PALETTES={
  fire:['rgba(110,22,12,.52)','rgba(164,34,14,.8)','rgba(232,82,20,.88)','rgba(255,148,32,.93)','rgba(255,238,142,.96)'],
  poison:['rgba(52,22,74,.52)','rgba(86,38,118,.8)','rgba(138,70,178,.88)','rgba(184,118,224,.93)','rgba(238,206,255,.96)'],
  frost:['rgba(24,62,118,.52)','rgba(42,102,178,.8)','rgba(76,160,232,.88)','rgba(142,216,255,.93)','rgba(232,250,255,.96)'],
  rift:['rgba(8,66,72,.52)','rgba(14,108,116,.8)','rgba(20,170,178,.88)','rgba(70,228,232,.93)','rgba(214,255,252,.96)'],
};
// 피해를 주는 냉기 자국(냉기 도롱뇽)은 가장자리를 깎지 않는 화염 자국 쪽에서 그린다.
// 냉기 변종 자국, 서리 달팽이의 얼음길·냉기 원, 소라게의 냉기 장판은 모두 같은 픽셀 서리 무늬로 그린다.
function isActiveFrostTrail(h,elapsed){
  if(h.style!=='frost'||h.armIn>elapsed)return false;
  if(h.kind==='circle')return h.trail?(!h.harmful||h.effect==='slow'):h.effect==='slow';
  return h.kind==='line'&&h.effect==='slow'&&!h.arrow;
}
function isActiveFireTrail(h,elapsed){
  return h.trail&&h.harmful&&h.kind==='circle'&&!!FIRE_TRAIL_PALETTES[h.style]&&h.armIn<=elapsed&&!isActiveFrostTrail(h,elapsed);
}
// 다른 장판(4px)보다 두 배 촘촘하게 쪼개 냉기 자국의 결을 곱게 보인다.
const FROST_CELL=2;
// 흰 테두리 → 하늘색 띠는 덮어 칠하고, 그 안쪽 서리와 얼음판은 '스크린'으로 겹쳐 바닥 무늬가 밝은 하늘빛으로 비쳐 보이게 한다.
// 결정 모서리에서 안쪽으로 뻗는 곧은 결 줄, 큰 얼음판의 광택 빛줄과 반짝임은 흰색으로 덮어 칠한다.
const FROST_TIERS=[
  {color:'rgba(248,253,255,.95)'},
  {color:'rgba(176,220,240,.85)'},
  {color:'rgb(190,222,232)',blend:'screen'},
  {color:'rgb(160,200,215)',blend:'screen'},
  {color:'rgb(225,242,248)',blend:'screen'},
  {color:'rgba(255,255,255,.92)'},
];
function frostNoise(gx,gy){
  let n=(Math.imul(gx,374761393)+Math.imul(gy,668265263))|0;
  n=Math.imul(n^(n>>>13),1274126177);
  return ((n^(n>>>16))>>>0)/4294967296;
}
// 얼음 광택: 40칸 구역마다 절반쯤, 긴 획과 짧은 획이 나란한 비스듬한 빛줄 한 쌍.
// 획은 늘 정해진 길이로 온전하게 그려 한두 칸짜리 조각이 남지 않는다.
// 빛줄은 가장자리에서 60px 넘게 들어간 큰 얼음판 한가운데에만 두어 테두리 띠나 금과 겹치지 않게 한다.
const FROST_SHEEN_DEPTH=60;
function frostSheen(gx,gy,field){
  const bx=Math.floor(gx/40),by=Math.floor(gy/40);
  if(frostNoise(bx*5+1,by*3-2)<.5)return false;
  const cx=bx*40+12+Math.floor(frostNoise(bx-9,by+4)*16),cy=by*40+12+Math.floor(frostNoise(bx+6,by-8)*16);
  const u=gx-cx,w=gy-cy,across=u+w,along=u-w;
  if(across<0||across>7||along<-14||along>14||field(cx,cy)<FROST_SHEEN_DEPTH)return false;
  return (across>=0&&across<=2&&along>=-14&&along<=14)||(across>=6&&across<=7&&along>=-2&&along<=10);
}
// 24칸 구역마다 많아야 하나, 작은 십자 반짝임. 구역 안 어디든 놓여 줄지어 보이지 않는다.
function frostGlint(gx,gy,field){
  const bx=Math.floor(gx/24),by=Math.floor(gy/24);
  if(frostNoise(bx+7,by-3)<.62)return false;
  const cx=bx*24+2+Math.floor(frostNoise(bx+3,by+3)*20),cy=by*24+2+Math.floor(frostNoise(bx-3,by+5)*20);
  const dx=Math.abs(gx-cx),dy=Math.abs(gy-cy);
  if(!((dx===0&&dy<=1)||(dy===0&&dx<=1))||field(cx,cy)<10)return false;
  for(let oy=-3;oy<=3;oy++)for(let ox=-3;ox<=3;ox++)if(frostSheen(cx+ox,cy+oy,field))return false;
  return true;
}
// 불 자국: 월드 격자에 "가운데 1, 가장자리 0"인 값을 Max로 모은다.
// 칸마다 한 번만 칠하므로 장판이 겹쳐도 투명도가 쌓이지 않고, 이동해도 무늬는 월드에 고정된다.
function stampTrailCircle(mask,h,elapsed,cell,fadeMs){
  const r=h.r,fade=Math.min(1,(h.left-elapsed)/fadeMs);
  const g0x=Math.floor((h.x-r)/cell),g1x=Math.floor((h.x+r)/cell);
  const g0y=Math.floor((h.y-r)/cell),g1y=Math.floor((h.y+r)/cell);
  for(let gy=g0y;gy<=g1y;gy++){
    const dy=(gy+.5)*cell-h.y;
    for(let gx=g0x;gx<=g1x;gx++){
      const dx=(gx+.5)*cell-h.x;
      const v=(1-Math.sqrt(dx*dx+dy*dy)/r)*fade;
      if(v<=0)continue;
      const key=gx*65536+gy;
      if(v>(mask.get(key)||0))mask.set(key,v);
    }
  }
}
// 냉기 자국은 화면에 보이는 범위만 덮는 격자 배열에 "가장자리에서 안쪽으로 몇 px인지"를 모은다.
// 원은 꼭짓점을 흩은 다각형, 띠는 들쭉날쭉한 옆선과 뾰족한 양끝으로 깎아 얼음 결정처럼 각지게 한다.
// 꼭짓점은 장판 위치로 정해 같은 장판은 매 프레임 같은 모양이다. 겹친 자국은 부드러운 합집합으로 잇는다.
const FROST_JOIN=6,FROST_EMPTY=-1e9;
function frostStampCell(grid,i,v){
  const old=grid.depth[i];
  if(old===FROST_EMPTY){grid.depth[i]=v;return;}
  const k=Math.max(FROST_JOIN-Math.abs(old-v),0)/FROST_JOIN;
  grid.depth[i]=Math.max(old,v)+k*k*FROST_JOIN/4;
}
// 세 마디로 번갈아 꺾이며 짧아지는 번개꼴 금.
function frostCrack(grid,ax,ay,a,len,seed){
  let bend=seed<.5?-.55:.55;
  for(let seg=0;seg<3;seg++){
    const bx=ax+Math.cos(a)*len,by=ay+Math.sin(a)*len;
    frostMarkLine(grid,ax,ay,bx,by);
    ax=bx;ay=by;a+=bend;bend=-bend;len*=.7;
  }
}
function frostMarkLine(grid,ax,ay,bx,by){
  const cell=FROST_CELL,steps=Math.ceil(Math.hypot(bx-ax,by-ay)/(cell*.5));
  for(let k=0;k<=steps;k++){
    const x=Math.floor((ax+(bx-ax)*k/steps)/cell)-grid.gx0,y=Math.floor((ay+(by-ay)*k/steps)/cell)-grid.gy0;
    if(x>=0&&y>=0&&x<grid.w&&y<grid.h)grid.facet[y*grid.w+x]=1;
  }
}
// 원: 둘레 40px마다 꼭짓점 하나(7~18개). 반지름은 0.95~1.08배로 흩어 실제 범위를 고르게 덮는다.
function frostPolygon(h){
  const sx=Math.round(h.x),sy=Math.round(h.y),n=Math.max(7,Math.min(18,Math.round(Math.PI*2*h.r/40))),step=Math.PI*2/n;
  const a0=frostNoise(sx,sy)*step,pts=[];
  for(let k=0;k<n;k++){
    const a=a0+(k+(frostNoise(sx+k*31,sy-k*17)-.5)*.35)*step,rr=h.r*(.95+frostNoise(sx-k*13,sy+k*29)*.13);
    pts.push([h.x+Math.cos(a)*rr,h.y+Math.sin(a)*rr]);
  }
  return pts;
}
function frostStampCircle(grid,h,fade){
  const pts=frostPolygon(h),n=pts.length,ex=new Float64Array(n),ey=new Float64Array(n),ec=new Float64Array(n);
  for(let k=0;k<n;k++){
    const [ax,ay]=pts[k],[bx,by]=pts[(k+1)%n],len=Math.hypot(bx-ax,by-ay);
    ex[k]=(by-ay)/len;ey[k]=-(bx-ax)/len;ec[k]=ex[k]*ax+ey[k]*ay;
  }
  const shrink=(1-fade)*h.r,pad=h.r*1.1+FROST_JOIN*1.5,cell=FROST_CELL;
  const c0=Math.max(grid.gx0,Math.floor((h.x-pad)/cell)),c1=Math.min(grid.gx0+grid.w-1,Math.floor((h.x+pad)/cell));
  const r0=Math.max(grid.gy0,Math.floor((h.y-pad)/cell)),r1=Math.min(grid.gy0+grid.h-1,Math.floor((h.y+pad)/cell));
  for(let gy=r0;gy<=r1;gy++){
    const py=(gy+.5)*cell,row=(gy-grid.gy0)*grid.w-grid.gx0;
    for(let gx=c0;gx<=c1;gx++){
      const px=(gx+.5)*cell;
      let v=1e9;
      for(let k=0;k<n;k++){const d=ec[k]-ex[k]*px-ey[k]*py;if(d<v)v=d;}
      v-=shrink;
      if(v>-FROST_JOIN*1.5)frostStampCell(grid,row+gx,v);
    }
  }
  // 큰 얼음판은 꼭짓점 몇 곳에서 가운데 쪽으로 꺾인 금을 긋는다.
  if(h.r<60||fade<1)return;
  const sx=Math.round(h.x),sy=Math.round(h.y);
  let last=-9;
  pts.forEach(([x,y],k)=>{
    // 금은 이웃 꼭짓점에 몰리지 않게 두 칸 넘게 띄운다.
    if(k-last<3||frostNoise(sx+k*11,sy+k*3)<.5)return;
    last=k;
    const a=Math.atan2(h.y-y,h.x-x)+(frostNoise(sx-k*5,sy+k*9)-.5)*.4;
    frostCrack(grid,x+Math.cos(a)*h.r*.05,y+Math.sin(a)*h.r*.05,a,h.r*(.11+frostNoise(sx+k,sy-k)*.05),frostNoise(sx+k*3,sy+k*7));
  });
}
// 띠: 26px마다 옆선 꼭짓점을 폭의 0.88~1.06배로 흩고, 양끝은 폭의 0.7배만큼 뾰족하게 내민다.
function frostStampLine(grid,h,fade){
  const half=h.width/2,len=h.length,ux=Math.cos(h.angle||0),uy=Math.sin(h.angle||0),sx=Math.round(h.x),sy=Math.round(h.y);
  const m=Math.max(1,Math.round(len/26)),top=[],bot=[];
  for(let j=0;j<=m;j++){
    top.push(half*(.88+frostNoise(sx+j*23,sy+j*41)*.18));
    bot.push(half*(.88+frostNoise(sx-j*37,sy+j*19)*.18));
  }
  const tip=half*.7,shrink=(1-fade)*half,cell=FROST_CELL,pad=half*1.1+tip+FROST_JOIN*1.5,ex=h.x+ux*len,ey=h.y+uy*len;
  const c0=Math.max(grid.gx0,Math.floor((Math.min(h.x,ex)-pad)/cell)),c1=Math.min(grid.gx0+grid.w-1,Math.floor((Math.max(h.x,ex)+pad)/cell));
  const r0=Math.max(grid.gy0,Math.floor((Math.min(h.y,ey)-pad)/cell)),r1=Math.min(grid.gy0+grid.h-1,Math.floor((Math.max(h.y,ey)+pad)/cell));
  for(let gy=r0;gy<=r1;gy++){
    const py=(gy+.5)*cell-h.y,row=(gy-grid.gy0)*grid.w-grid.gx0;
    for(let gx=c0;gx<=c1;gx++){
      const px=(gx+.5)*cell-h.x,a=px*ux+py*uy,t=-px*uy+py*ux;
      const f=Math.max(0,Math.min(m,a/len*m)),j=Math.min(m-1,Math.floor(f)),u=f-j;
      const side=t<0?top[j]+(top[j+1]-top[j])*u:bot[j]+(bot[j+1]-bot[j])*u;
      // 끝은 옆선과 45도로 만나는 뾰족한 촉: 끝에서 tip만큼 나간 점까지 |t|가 줄어든다.
      const v=Math.min(side-Math.abs(t),(a+tip)*.7-Math.abs(t)*.7,(len+tip-a)*.7-Math.abs(t)*.7)-shrink;
      if(v>-FROST_JOIN*1.5)frostStampCell(grid,row+gx,v);
    }
  }
  if(fade<1)return;
  // 옆선 꼭짓점 몇 곳에서 안쪽으로 비스듬히 꺾인 금. 같은 쪽 이웃 꼭짓점에는 잇달아 긋지 않는다.
  let lastTop=-9,lastBot=-9;
  for(let j=1;j<m;j++){
    const a=len*j/m,dir=frostNoise(sx+j*7,sy-j*5)<.5?-1:1;
    for(const up of [true,false]){
      if(j-(up?lastTop:lastBot)<2||frostNoise(sx+j*13+(up?5:0),sy-j*3)<.5)continue;
      if(up)lastTop=j;else lastBot=j;
      const t=up?-top[j]:bot[j],x0=h.x+ux*a-uy*t*.85,y0=h.y+uy*a+ux*t*.85;
      const ang=Math.atan2(uy,ux)+(up?1:-1)*(Math.PI/2-dir*.7);
      frostCrack(grid,x0,y0,ang,half*(.32+frostNoise(sx-j*3,sy+j*11)*.12),frostNoise(sx+j*17,sy+(up?1:2)));
    }
  }
}
// 모은 깊이를 다듬고, 바깥에서 몇 칸 안쪽인지로 테두리·띠·서리·얼음판을 나눈다.
const FROST_RIM_CELLS=3,FROST_FROST_CELLS=6;
function drawFrostTrail(ctx,hazards,size,viewX,viewY,elapsed){
  const cell=FROST_CELL,margin=FROST_JOIN*2+cell*2,list=[];
  let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity;
  for(const h of hazards){
    if(!isActiveFrostTrail(h,elapsed)||h.showIn>elapsed||h.left<elapsed)continue;
    const line=h.kind==='line',half=(line?h.width/2+h.width*.35:h.r)*1.1,ex=h.x+(line?Math.cos(h.angle||0)*h.length:0),ey=h.y+(line?Math.sin(h.angle||0)*h.length:0);
    x0=Math.min(x0,h.x-half,ex-half);x1=Math.max(x1,h.x+half,ex+half);
    y0=Math.min(y0,h.y-half,ey-half);y1=Math.max(y1,h.y+half,ey+half);
    list.push(h);
  }
  if(!list.length)return;
  x0=Math.max(x0,-viewX)-margin;x1=Math.min(x1,size.width-viewX)+margin;
  y0=Math.max(y0,-viewY)-margin;y1=Math.min(y1,size.height-viewY)+margin;
  if(x0>=x1||y0>=y1)return;
  const gx0=Math.floor(x0/cell),gy0=Math.floor(y0/cell),w=Math.floor(x1/cell)-gx0+1,hh=Math.floor(y1/cell)-gy0+1,n=w*hh;
  const grid={gx0,gy0,w,h:hh,depth:new Float32Array(n).fill(FROST_EMPTY),facet:new Uint8Array(n)};
  for(const h of list){
    const fade=Math.min(1,(h.left-elapsed)/700);
    if(h.kind==='line')frostStampLine(grid,h,fade);
    else frostStampCircle(grid,h,fade);
  }
  const depth=grid.depth,keep=new Uint8Array(n);
  for(let i=0;i<n;i++)if(depth[i]>0)keep[i]=1;
  // 3×3 이웃 가운데 다섯 칸 이상이 찬 칸만 남겨 한 칸짜리 돌기와 패임을 없앤다. 격자 맨 바깥 줄은 비워 둔다.
  const edge=new Uint8Array(n);
  for(let y=1;y<hh-1;y++)for(let x=1;x<w-1;x++){
    const i=y*w+x;
    if(!keep[i])continue;
    const c=keep[i-w-1]+keep[i-w]+keep[i-w+1]+keep[i-1]+keep[i]+keep[i+1]+keep[i+w-1]+keep[i+w]+keep[i+w+1];
    if(c>=5)edge[i]=255;
  }
  // 바깥에서 몇 칸 안쪽인지: 한 겹씩 벗기며 이웃 여덟 칸에 바로 앞 겹이 있으면 그 다음 겹이다.
  for(let r=1;r<=FROST_FROST_CELLS;r++){
    const p=r-1;
    for(let y=1;y<hh-1;y++)for(let x=1;x<w-1;x++){
      const i=y*w+x;
      if(edge[i]!==255)continue;
      if(edge[i-w-1]===p||edge[i-w]===p||edge[i-w+1]===p||edge[i-1]===p||edge[i+1]===p||edge[i+w-1]===p||edge[i+w]===p||edge[i+w+1]===p)edge[i]=r;
    }
  }
  const depthAt=(gx,gy)=>{
    const x=gx-gx0,y=gy-gy0;
    return x<0||y<0||x>=w||y>=hh?0:depth[y*w+x];
  };
  const tiers=new Int8Array(n).fill(-1);
  for(let y=1;y<hh-1;y++)for(let x=1;x<w-1;x++){
    const i=y*w+x,e=edge[i];
    if(!e)continue;
    if(e===1)tiers[i]=0;
    else if(e<=FROST_RIM_CELLS)tiers[i]=1;
    else if(frostGlint(gx0+x,gy0+y,depthAt)||frostSheen(gx0+x,gy0+y,depthAt))tiers[i]=5;
    else if(grid.facet[i])tiers[i]=4;
    else tiers[i]=e<=FROST_FROST_CELLS?2:3;
  }
  // 같은 단이 가로로 이어진 칸은 사각형 하나로 묶어 그리는 수를 줄인다.
  const paths=FROST_TIERS.map(()=>null);
  for(let y=1;y<hh-1;y++){
    let x=1;
    while(x<w-1){
      const t=tiers[y*w+x];
      let run=1;
      while(x+run<w-1&&tiers[y*w+x+run]===t)run++;
      if(t>=0){
        const path=paths[t]||(paths[t]=new Path2D());
        path.rect(Math.round(viewX+(gx0+x)*cell),Math.round(viewY+(gy0+y)*cell),cell*run,cell);
      }
      x+=run;
    }
  }
  ctx.save();
  for(let i=0;i<paths.length;i++){
    if(!paths[i])continue;
    ctx.globalCompositeOperation=FROST_TIERS[i].blend||'source-over';
    ctx.fillStyle=FROST_TIERS[i].color;
    ctx.fill(paths[i]);
  }
  ctx.restore();
}
// 실제 피해 반지름이 보이도록 원 안의 칸을 모두 칠하고, 위로 흐르는 노이즈로 일렁이게 한다.
function drawFireTrail(ctx,hazards,size,viewX,viewY,elapsed,time,reduced){
  let masks;
  for(const h of hazards){
    if(!isActiveFireTrail(h,elapsed)||h.showIn>elapsed||h.left<elapsed)continue;
    const x=viewX+h.x,y=viewY+h.y,r=h.r;
    if(x+r<0||x-r>size.width||y+r<0||y-r-FIRE_CELL*2>size.height)continue;
    if(!masks)masks=new Map();
    let mask=masks.get(h.style);
    if(!mask){mask=new Map();masks.set(h.style,mask);}
    stampTrailCircle(mask,h,elapsed,FIRE_CELL,FIRE_FADE_MS);
  }
  if(!masks)return;
  const step=reduced?0:Math.floor(time/FIRE_FRAME_MS),halfStep=step>>1,T=FIRE_TRAIL_TIER_MAX;
  ctx.save();
  masks.forEach((mask,style)=>{
    const colors=FIRE_TRAIL_PALETTES[style],paths=colors.map(()=>null);
    const paint=(t,x,y)=>(paths[t]||(paths[t]=new Path2D())).rect(x,y,FIRE_CELL,FIRE_CELL);
    mask.forEach((v,key)=>{
      const gy=((key%65536)+65536+32768)%65536-32768,gx=(key-gy)/65536;
      const n1=frostNoise(gx,gy+step),n2=frostNoise(gx+17,gy+halfStep+31);
      const wave=reduced?(n1-.5)*FIRE_FLICKER_AMP*.5:(n1*.65+n2*.35-.5)*FIRE_FLICKER_AMP;
      // 가장자리로 갈수록 일렁임을 줄여 테두리 색을 고르게 유지한다.
      const heat=v+wave*Math.min(1,v*2.2);
      const sx=Math.round(viewX+gx*FIRE_CELL),sy=Math.round(viewY+gy*FIRE_CELL);
      paint(heat<T[0]?0:heat<T[1]?1:heat<T[2]?2:heat<T[3]?3:4,sx,sy);
      // 뜨거운 칸 위로 솟는 불꽃 끝과 불티.
      if(heat<.56)return;
      const lick=frostNoise(gx+53,gy+step*2);
      if(lick>.58)paint(3,sx,sy-FIRE_CELL);
      if(!reduced&&lick>.88)paint(4,sx,sy-FIRE_CELL*2);
    });
    for(let i=0;i<paths.length;i++){
      if(!paths[i])continue;
      ctx.fillStyle=colors[i];
      ctx.fill(paths[i]);
    }
  });
  ctx.restore();
}
const WARDEN_WHIP_HANDS=[[8,22],[10,21],[44,35],[48,30],[37,46],[43,40]];
function wardenHandPoint(e,time,reduced){
  const drawn=enemySpriteExtent('warden',e.r);
  const pose=enemySheetPose(e,'warden',time,reduced,map.serverNow(time));
  const flip=pose?Boolean(pose.flip):shouldFlipUpright(e);
  const [px,py]=pose?.key==='enemy-sheet:wardenChainWhip'?(WARDEN_WHIP_HANDS[pose.frame]||WARDEN_WHIP_HANDS[3]):[42,41];
  return {x:e.x+(px-28)/32*drawn*(flip?-1:1),y:e.y+(py-32)/32*drawn};
}
function drawHazards(ctx,me,size,time,reduced,source=map.hazards,showBladeHitboxes=false,over=false){
  const elapsed=Math.max(0,time-(source.at??time));
  const hazards=source.list||[];
  const viewX=size.width/2-me.pos.x,viewY=size.height/2-me.pos.y;
  if(!over){
    drawFrostTrail(ctx,hazards,size,viewX,viewY,elapsed);
    drawFireTrail(ctx,hazards,size,viewX,viewY,elapsed,time,reduced);
    // Many overlapping fire circles draw fewer flames each.
    let fireCircles=0;
    for(let i=0;i<hazards.length;i++){const h=hazards[i];if(h.style==='fire'&&h.kind==='circle'&&h.armIn<=elapsed&&!isActiveFireTrail(h,elapsed))fireCircles++;}
    fireTrailCrowded=fireCircles>FIRE_TRAIL_FULL_FLAMES;
  }
  for(const raw of hazards){
    const isBellowsOver=raw.fx==='bellowsFlameBand'||raw.fx==='bellowsSuction'||raw.fx==='bellowsFireCone';
    if(over!==isBellowsOver)continue;
    if(raw.showIn>elapsed||isActiveFrostTrail(raw,elapsed)||isActiveFireTrail(raw,elapsed))continue;
    const h={...raw,art:BOSS_HAZARD_ART[raw.art]||raw.art,armIn:raw.armIn-elapsed,left:raw.left-elapsed};
    if(h.left<0)continue;
    // Attached attacks use the drawn body position, which is smoother than the snapshot position.
    const anchor=h.anchorId!=null&&drawState.renderEnemies.find(e=>e.id===h.anchorId);
    if(anchor){h.x=anchor.x;h.y=anchor.y;}
    if(h.style==='chain'&&h.kind==='line'&&h.endId!=null){
      const endOwner=drawState.renderEnemies.find(e=>e.id===h.endId);
      if(endOwner){
        const hand=wardenHandPoint(endOwner,time,reduced);
        const dx=hand.x-h.x,dy=hand.y-h.y;
        h.angle=Math.atan2(dy,dx);h.length=Math.hypot(dx,dy);
      }
    }
    const x=viewX+h.x,y=viewY+h.y;
    const reach=(h.length||0)+(h.r||0)+Math.max(h.from||0,h.to||0)+(h.width||0)+(h.band||0)+60;
    if(!Number.isFinite(x)||!Number.isFinite(y)||x<-reach||x>size.width+reach||y<-reach||y>size.height+reach)continue;
    const element=ELEMENT_TINT[h.vfx],tint=element||(h.art==='rootBog'?'230,95,119':h.rest?'165,215,182':HAZARD_TINT[h.style]||'255,120,80'),warning=h.armIn>0;
    const bladeType=bladeHazardType(h);
    const saintSlam=h.style==='saintSlam'||h.style==='clockJudgeShockwave';
    const radius=h.kind==='ring'?(warning?h.from:ringRadius(h,-h.armIn,h.left-h.armIn)):0;
    ctx.save();ctx.translate(x,y);
    if(h.fx==='pendulumAxe'){
      if(warning){
        paintPixelEffect(ctx,0,0,reach,pixels=>{
          hazardShape(pixels,h,radius);
          pixels.setLineDash([7,7]);pixels.strokeStyle=element?`rgb(${element})`:'#ffac86';
          pixels.lineWidth=2.5;pixels.stroke();
        });
      }
      paintPixelEffect(ctx,0,0,reach+h.length*.15,pixels=>drawPendulumAxe(pixels,h,time,reduced));
      ctx.restore();continue;
    }
    if(h.kind==='visual'){
      paintPixelEffect(ctx,0,0,reach,pixels=>drawCombatEffect(pixels,h,reduced));
      ctx.restore();continue;
    }
    if(bladeType){
      // growFrom marks the three swings. Only the first swing has a warning fan; subsequent swings have no telegraph.
      if(bladeType==='clockhand'&&h.growFrom&&warning){
        paintPixelEffect(ctx,0,0,reach,pixels=>drawClockhandFan(pixels,h,null,time,element));
      }
      // The judge and clockhand still hold their weapon during the warning, so the hazard blade appears only once they strike.
      if(!warning||(bladeType!=='clockJudge'&&bladeType!=='clockhand'))drawHazardBlade(ctx,h,bladeType,time,reduced,showBladeHitboxes);
      if(!warning||bladeType==='clockhand'){ctx.restore();continue;}
    }
    if(!warning&&h.art==='chain'&&h.kind==='line'){
      paintPixelEffect(ctx,0,0,reach,pixels=>drawGateChain(pixels,h,time,reduced));
      if(element)drawHazardVariantFx(ctx,h,warning,time,reduced,radius);
      ctx.restore();continue;
    }
    const sharedWindEdge=!warning&&h.fx==='stormWindCurrent'&&source.list.some(other=>
      other.kind==='ring'&&other.style==='wind'&&other.x===raw.x&&other.y===raw.y&&other.from===other.to&&
      other.armIn<=elapsed&&other.left>=elapsed&&Math.abs(other.from+other.band/2-h.r)<=1);
    if(!warning&&(h.fx||h.art)&&paintPixelEffect(ctx,0,0,reach,pixels=>
      drawBossHazardEffect(pixels,h,tint,reduced,sharedWindEdge)||(h.art&&drawHazardArt(pixels,h,reduced)))){
      if(element)drawHazardVariantFx(ctx,h,warning,time,reduced,radius);
      ctx.restore();continue;
    }
    if(warning&&h.noConeStroke){ctx.restore();continue;}
    const area=(target)=>drawHazardArea(target,h,{warning,radius,tint,element,saintSlam,time,reduced});
    const sourceDistance=h.bomb&&Number.isFinite(h.fromX)&&Number.isFinite(h.fromY)?Math.hypot(h.fromX-h.x,h.fromY-h.y):0;
    const areaReach=h.bomb?Math.max(reach,sourceDistance+120):reach;
    const areaDrawn=paintPixelEffect(ctx,0,0,areaReach,area);
    if(areaDrawn===false){ctx.restore();continue;}
    if(warning&&h.flask){
      const progress=Math.max(0,1-h.armIn/Math.max(1,h.total||h.armIn));
      paintPixelEffect(ctx,0,0,reach,pixels=>drawPoisonFlask(pixels,progress,reduced));
    }
    if(warning&&h.order){
      ctx.fillStyle='#ffecd4';ctx.font='700 20px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
      ctx.fillText(String(h.order),0,0);
    }
    if(warning&&h.rest){
      ctx.fillStyle='#a8d1b4';ctx.font='700 26px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
      ctx.fillText('𝄽',Math.cos(h.angle)*h.length*.5,Math.sin(h.angle)*h.length*.5);
    }
    if(!warning&&saintSlam)paintPixelEffect(ctx,0,0,reach,pixels=>drawSaintSlamArt(pixels,h,radius,reduced));
    if(h.art&&(!warning||(h.kind==='ring'&&h.from>h.to))){
      paintPixelEffect(ctx,0,0,reach,pixels=>drawHazardAccents(pixels,h,radius,reduced));
    }
    // Echo afterimage: show a ghostly copy of the player + sword at the recorded spot.
    if(h.style==='echo'&&h.kind==='line'&&Number.isFinite(h.fromX)&&Number.isFinite(h.fromY)){
      const gx=h.fromX-h.x,gy=h.fromY-h.y;
      const total=Math.max(1,h.total||1000),k=warning?Math.max(0,Math.min(1,1-h.armIn/total)):1;
      ctx.save();
      ctx.translate(gx,gy);
      ctx.globalAlpha=warning?.35+.4*k:.9;
      ctx.filter='sepia(.7) saturate(2) hue-rotate(10deg) brightness(1.3)';
      sprite(ctx,'knight',-22,-28,44,56);
      ctx.rotate(h.angle+Math.PI/2);
      sprite(ctx,'sabre',-16,-95-(warning?0:35),32,96);
      ctx.restore();
    }
    // Direction cues for movement fields.
    if(((h.effect==='wind'&&h.art!=='galeWind')||(h.effect==='pull'&&!warning&&h.fx!=='bellowsSuction'))&&!reduced){
      ctx.strokeStyle=`rgba(${tint},.75)`;ctx.lineWidth=2;
      for(let i=0;i<4;i++){
        const f=(time/600+i/4)%1;ctx.save();
        if(h.effect==='wind'){ctx.rotate(h.angle);const u=f*h.length,v=(i-1.5)*h.width/5;ctx.beginPath();ctx.moveTo(u-10,v-6);ctx.lineTo(u,v);ctx.lineTo(u-10,v+6);ctx.stroke();}
        else{const d=(1-f)*h.length;ctx.rotate(h.angle+(i-1.5)*h.spread/4);ctx.beginPath();ctx.moveTo(d+10,-6);ctx.lineTo(d,0);ctx.lineTo(d+10,6);ctx.stroke();}
        ctx.restore();
      }
    }
    if(element&&!(h.vfx==='toxic'&&h.style==='poison'&&h.kind==='circle'&&!warning))drawHazardVariantFx(ctx,h,warning,time,reduced,radius);
    ctx.restore();
  }
}
function drawHazardVariantFx(ctx,h,warning,time,reduced,radius){
  const reach=Math.max(h.length||0,h.r||0,radius||0)+Math.max(h.width||0,30);
  paintPixelEffect(ctx,0,0,reach,pixels=>{
    if(h.kind==='ring'){hazardShape(pixels,h,radius);pixels.clip();}
    paintHazardVariantFx(pixels,h,warning,time,reduced,radius);
  });
}
function paintHazardVariantFx(ctx,h,warning,time,reduced,radius){
  const seed=Math.abs(Math.round(h.x*7+h.y*13))%97,n=reduced?2:h.kind==='circle'?4:5;
  for(let i=0;i<n;i++){
    const t=(i+.5)/n,jitter=Math.sin(seed+i*2.7);
    let x=0,y=0;
    if(h.kind==='line'){x=Math.cos(h.angle)*h.length*t-Math.sin(h.angle)*jitter*(h.width||20)*.3;y=Math.sin(h.angle)*h.length*t+Math.cos(h.angle)*jitter*(h.width||20)*.3;}
    else if(h.kind==='cone'){const a=h.angle+jitter*(h.spread||0)*.4,d=h.length*(.3+.6*t);x=Math.cos(a)*d;y=Math.sin(a)*d;}
    else if(h.kind==='ring'){const a=seed+i*TAU/n;x=Math.cos(a)*radius;y=Math.sin(a)*radius;}
    else{const a=seed+i*2.4,d=(h.r||30)*(.2+.55*t);x=Math.cos(a)*d;y=Math.sin(a)*d;}
    const age=reduced?.35:(time/650+i/n+seed*.013)%1;
    ctx.globalAlpha=(warning?.75:1)*(1-age*.65);
    if(h.vfx==='toxic'){
      drawPoisonBubble(ctx,x,y-age*12,3.5+age*3,i%2);
    }else if(h.vfx==='fire'){
      paintProcessedEffect(ctx,'localFlame',x,y-6,22,time+i*80+seed*31,{reduced,alpha:.8});
    }else if(h.vfx==='frost'){
      variantShard(ctx,x,y-age*9,2,4,'#78bcebc9','#ecffff');
    }else if(h.vfx==='rift'){
      ctx.strokeStyle=i%2?'#ff78f0':'#08e8f0';ctx.lineWidth=1.5;
      ctx.beginPath();ctx.moveTo(x-5,y+3);ctx.lineTo(x,y-4);ctx.lineTo(x+2,y);ctx.lineTo(x+6,y-5);ctx.stroke();
    }
  }
}

export {
  BOMB_RADIUS, arrowPath, hazardShape, HAZARD_IMPACT_START,
  drawResonanceRipple, drawHazards,
};
