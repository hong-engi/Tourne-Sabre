const bounds=require('./enemyWeaponBounds.json');

function weaponSpriteWidth(type,width,length) {
  const [w,h]=bounds[type].size;
  return Math.min(width,length*w/h);
}

function localBladeRects(type,width,length,radius) {
  const art=bounds[type],drawWidth=weaponSpriteWidth(type,width,length);
  const sx=drawWidth/art.size[0],sy=length/art.size[1],top=-radius-length/2;
  return art.rectangles.map(([left,first,right,last])=>[left*sx-drawWidth/2,top+first*sy,(right-left)*sx,(last-first)*sy]);
}

function orbitalBladePose(type,enemy,sword,offset=0) {
  return {type,x:enemy.x,y:enemy.y,heading:-enemy.angle-Math.PI/2+offset,
    width:sword.sw_w,length:sword.sw_h,radius:enemy.r+(offset?(sword.backRadius??sword.sw_r):sword.sw_r)};
}

function bladeHazardType(hazard) {
  const type=hazard.bladeArt||(hazard.redSabre&&(hazard.sourceType||'duelist'));
  return Object.prototype.hasOwnProperty.call(bounds,type)?type:null;
}

function hazardBladePose(hazard,progress) {
  const {x,y,angle,length,width,spread,sweepReverse}=hazard;
  const type=bladeHazardType(hazard);
  if (hazard.kind==='cone') {
    const heading=angle-spread/2+spread*(sweepReverse?1-progress:progress);
    const bladeLength=length*.8;
    return {type,x,y,heading,width:44,length:bladeLength,radius:length-bladeLength/2,mirrored:sweepReverse};
  }
  const bladeLength=Math.min(110,length),end=length-bladeLength/2;
  const start=Math.min(bladeLength/2,end);
  return {type,x,y,heading:angle,width:Math.min(32,width),length:bladeLength,radius:start+(end-start)*progress};
}

function bladeShotType(shot) {
  if (shot.kind!=='sabreWave') return null;
  if (shot.sourceType) return Object.prototype.hasOwnProperty.call(bounds,shot.sourceType)?shot.sourceType:null;
  if (shot.red??(shot.r===11)) return shot.r===13?'bladedancer':'duelist';
  return 'swordsaint';
}

function shotBladePose(shot) {
  const type=bladeShotType(shot);
  if (!type) return null;
  const scale=shot.sizeScale||1;
  return {type,x:shot.x,y:shot.y,heading:Math.atan2(shot.vy||0,shot.vx||0),width:48*scale,length:124*scale,radius:0};
}

function bladeTouches(pose,x,y,r,travel=0) {
  const {type,heading,width,length,radius,mirrored}=pose;
  const dx=x-pose.x,dy=y-pose.y,c=Math.cos(heading),s=Math.sin(heading);
  const localX=(c*dy-s*dx)*(mirrored?-1:1),localY=-c*dx-s*dy;
  const art=bounds[type],drawWidth=weaponSpriteWidth(type,width,length);
  const sx=drawWidth/art.size[0],sy=length/art.size[1];
  const top=-radius-length/2;
  if (Math.abs(localX)>drawWidth/2+r||localY<top+Math.min(0,travel)-r||localY>top+length+Math.max(0,travel)+r) return false;
  for (const [left,first,right,last] of art.rectangles) {
    const gapX=Math.max(0,left*sx-drawWidth/2-localX,localX-(right*sx-drawWidth/2));
    const gapY=Math.max(0,top+first*sy+Math.min(0,travel)-localY,localY-(top+last*sy+Math.max(0,travel)));
    if (gapX*gapX+gapY*gapY<=r*r) return true;
  }
  return false;
}

function bladeTouchesSword(pose,sword) {
  const playerHeading=-sword.sw_angle-Math.PI/2,reach=sword.r+sword.sw_r;
  const dx=sword.x+Math.cos(playerHeading)*reach-pose.x;
  const dy=sword.y+Math.sin(playerHeading)*reach-pose.y;
  const c=Math.cos(pose.heading),s=Math.sin(pose.heading);
  const x=c*dy-s*dx,y=-c*dx-s*dy;
  const cos=Math.cos(playerHeading-pose.heading),sin=Math.sin(playerHeading-pose.heading);
  const cAbs=Math.abs(cos),sAbs=Math.abs(sin),halfW=sword.sw_w/2,halfH=sword.sw_h/2;
  const art=bounds[pose.type],width=weaponSpriteWidth(pose.type,pose.width,pose.length);
  const sx=width/art.size[0],sy=pose.length/art.size[1],top=-pose.radius-pose.length/2;
  for (const [left,first,right,last] of art.rectangles) {
    const ox=x-((left+right)*sx-width)/2,oy=y-(top+(first+last)*sy/2);
    const boxW=(right-left)*sx/2,boxH=(last-first)*sy/2;
    if (Math.abs(ox)<=boxW+halfW*cAbs+halfH*sAbs&&Math.abs(oy)<=boxH+halfW*sAbs+halfH*cAbs&&
        Math.abs(ox*cos+oy*sin)<=halfW+boxW*cAbs+boxH*sAbs&&
        Math.abs(oy*cos-ox*sin)<=halfH+boxW*sAbs+boxH*cAbs) return true;
  }
  return false;
}

module.exports={weaponSpriteWidth,localBladeRects,orbitalBladePose,bladeHazardType,hazardBladePose,bladeShotType,shotBladePose,bladeTouches,bladeTouchesSword};
