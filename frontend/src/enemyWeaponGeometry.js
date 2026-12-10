const bounds=require('./enemyWeaponBounds.json');
const {orientedBoxTouchesBox}=require('./arenaGeometry');

// CommonJS shared with the backend: no array destructuring, spread or for-of,
// or the production build injects ESM helpers and module.exports throws (blank page).
const hitRects={};
Object.keys(bounds).forEach(type=>{
  const {rectangles,handle}=bounds[type];
  hitRects[type]=rectangles.concat(handle||[]);
});

function weaponSpriteWidth(type,width,length) {
  const size=bounds[type].size;
  return Math.min(width,length*size[0]/size[1]);
}

function localBladeRects(type,width,length,radius) {
  const art=bounds[type],drawWidth=weaponSpriteWidth(type,width,length);
  const sx=drawWidth/art.size[0],sy=length/art.size[1],top=-radius-length/2;
  return hitRects[type].map(r=>[r[0]*sx-drawWidth/2,top+r[1]*sy,(r[2]-r[0])*sx,(r[3]-r[1])*sy]);
}

function orbitalBladePose(type,enemy,sword,offset=0) {
  return {type,x:enemy.x,y:enemy.y,heading:-enemy.angle-Math.PI/2+offset,
    width:sword.sw_w,length:sword.sw_h,radius:enemy.r+sword.sw_r};
}

function bladeHazardType(hazard) {
  const type=hazard.bladeArt||(hazard.redSabre&&(hazard.sourceType||'duelist'));
  return Object.prototype.hasOwnProperty.call(bounds,type)?type:null;
}

function hazardBladePose(hazard,progress) {
  const {x,y,angle,length,width,spread,sweepReverse,from}=hazard;
  const type=bladeHazardType(hazard),scale=hazard.sizeScale||1;
  if (hazard.kind==='cone') {
    const heading=angle-spread/2+spread*(sweepReverse?1-progress:progress);
    let bladeLength=length*.8,tipOffset=0;
    if (from!=null&&from<length) {
      const art=bounds[type],tipRow=art.rectangles[0][1],endRow=art.rectangles[art.rectangles.length-1][3];
      const rowScale=(length-from)/(endRow-tipRow);
      bladeLength=art.size[1]*rowScale;
      tipOffset=tipRow*rowScale;
    }
    return {type,x,y,heading,width:44*scale,length:bladeLength,radius:length-bladeLength/2+tipOffset,mirrored:sweepReverse};
  }
  const bladeLength=Math.min(110*scale,length),end=length-bladeLength/2;
  const start=Math.min(bladeLength/2,end);
  return {type,x,y,heading:angle,width:Math.min(32*scale,width),length:bladeLength,radius:start+(end-start)*progress};
}

function bladeShotType(shot) {
  if (shot.kind==='sickle') return 'sickler';
  if (shot.kind==='clockhand') return 'clockhand';
  if (shot.kind!=='sabreWave') return null;
  if (shot.sourceType) return Object.prototype.hasOwnProperty.call(bounds,shot.sourceType)?shot.sourceType:null;
  if (shot.red??(shot.r===11)) return shot.r===13?'bladedancer':'duelist';
  return 'swordsaint';
}

function shotBladePose(shot,spinAngle=shot.spinAngle||0) {
  const type=bladeShotType(shot);
  if (!type) return null;
  const scale=shot.sizeScale||1;
  const heading=Number.isFinite(shot.turnAim)?shot.turnAim+(shot.turnSpin||0):Math.atan2(shot.vy||0,shot.vx||0);
  if (type==='sickler') {
    const size=2*((shot.r||11)+11*scale);
    return {type,x:shot.x,y:shot.y,heading:heading+spinAngle,width:size,length:size,radius:0};
  }
  if (type==='clockhand') {
    return {type,x:shot.x,y:shot.y,heading:spinAngle,width:24*scale,length:96*scale,radius:0};
  }
  return {type,x:shot.x,y:shot.y,heading,width:48*scale,length:124*scale,radius:0};
}

function bladeTouches(pose,x,y,r,travel=0) {
  const {type,heading,width,length,radius,mirrored}=pose;
  const dx=x-pose.x,dy=y-pose.y,c=Math.cos(heading),s=Math.sin(heading);
  const localX=(c*dy-s*dx)*(mirrored?-1:1),localY=-c*dx-s*dy;
  const art=bounds[type],drawWidth=weaponSpriteWidth(type,width,length);
  const sx=drawWidth/art.size[0],sy=length/art.size[1];
  const top=-radius-length/2;
  if (Math.abs(localX)>drawWidth/2+r||localY<top+Math.min(0,travel)-r||localY>top+length+Math.max(0,travel)+r) return false;
  const rects=hitRects[type];
  for (let i=0;i<rects.length;i++) {
    const rect=rects[i],left=rect[0],first=rect[1],right=rect[2],last=rect[3];
    const gapX=Math.max(0,left*sx-drawWidth/2-localX,localX-(right*sx-drawWidth/2));
    const gapY=Math.max(0,top+first*sy+Math.min(0,travel)-localY,localY-(top+last*sy+Math.max(0,travel)));
    if (gapX*gapX+gapY*gapY<=r*r) return true;
  }
  return false;
}

function bladeTouchesBox(pose,box,travel=0) {
  const {type,heading,width,length,radius,mirrored}=pose;
  const c=Math.cos(heading),s=Math.sin(heading);
  const sign=mirrored?-1:1;
  return localBladeRects(type,width,length,radius).some(rect=>{
    const x=(rect[0]+rect[2]/2)*sign;
    const y=rect[1]+(rect[3]+travel)/2;
    return orientedBoxTouchesBox(box,pose.x-s*x-c*y,pose.y+c*x-s*y,rect[2]/2,(rect[3]+Math.abs(travel))/2,-s,c);
  });
}

function bladeTouchesSword(pose,weapon) {
  const reach=Math.hypot(pose.width/2,pose.length/2);
  if (pose.x+reach<weapon.minX||pose.x-reach>weapon.maxX||pose.y+reach<weapon.minY||pose.y-reach>weapon.maxY) return false;
  const dx=weapon.x-pose.x,dy=weapon.y-pose.y;
  const c=Math.cos(pose.heading),s=Math.sin(pose.heading);
  const x=c*dy-s*dx,y=-c*dx-s*dy;
  const cos=-(weapon.s*c+weapon.c*s),sin=weapon.s*s-weapon.c*c;
  const cAbs=Math.abs(cos),sAbs=Math.abs(sin);
  const target=localBladeRects(pose.type,pose.width,pose.length,pose.radius);
  const rects=weapon.rects;
  for (let i=0;i<rects.length;i+=4) {
    const midX=(rects[i]+rects[i+2])/2,midY=(rects[i+1]+rects[i+3])/2;
    const halfW=(rects[i+2]-rects[i])/2,halfH=(rects[i+3]-rects[i+1])/2;
    const centerX=x+cos*midX-sin*midY,centerY=y+sin*midX+cos*midY;
    for (let j=0;j<target.length;j++) {
      const left=target[j][0],top=target[j][1],width=target[j][2],height=target[j][3];
      const boxW=width/2,boxH=height/2;
      const ox=centerX-left-boxW,oy=centerY-top-boxH;
      if (Math.abs(ox)<=boxW+halfW*cAbs+halfH*sAbs&&Math.abs(oy)<=boxH+halfW*sAbs+halfH*cAbs&&
          Math.abs(ox*cos+oy*sin)<=halfW+boxW*cAbs+boxH*sAbs&&
          Math.abs(oy*cos-ox*sin)<=halfH+boxW*sAbs+boxH*cAbs) return true;
    }
  }
  return false;
}

module.exports={weaponSpriteWidth,localBladeRects,orbitalBladePose,bladeHazardType,hazardBladePose,bladeShotType,shotBladePose,bladeTouches,bladeTouchesBox,bladeTouchesSword};
