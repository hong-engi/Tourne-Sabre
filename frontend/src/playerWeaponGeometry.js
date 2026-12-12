const bounds=require('./playerWeaponBounds.json');
// CommonJS shared with the backend: no array destructuring, spread or for-of,
// or the production build injects ESM helpers and module.exports throws (blank page).
const weaponRows={};
Object.keys(bounds).forEach(type=>{
  const {rectangles,handle}=bounds[type];
  let tip=Infinity,hilt=-Infinity;
  rectangles.forEach(rect=>{tip=Math.min(tip,rect[1]);hilt=Math.max(hilt,rect[3]);});
  handle.forEach(rect=>{hilt=Math.max(hilt,rect[3]);});
  weaponRows[type]={tip,hilt};
});

function mainWeaponType(rps,glass=false,disco=false) {
  if (disco) return 'discoBall';
  if (rps===0) return 'hammer';
  if (rps===1) return 'greatsword';
  return glass?'glassSword':'sabre';
}

function playerWeaponType(id,pose,r,own,rps) {
  if (id==='main') return mainWeaponType(rps,own.glassSword,own.discoBall);
  const local=id.slice(id.lastIndexOf('/')+1);
  if (/^(orb-|sk-(heart|bodyBlade)-)/.test(local)) return null;
  if (local.startsWith('sk-holyCross-')) return 'holySword';
  if (local.startsWith('sk-rearWing-')) return 'rearWing';
  if (local==='sk-nunchuck-0') return 'nunchuck';
  if (local.startsWith('storm-')) {
    if (own.shurikenForm&&pose.sw_r===-r) return 'shuriken';
    if (local==='storm-0'&&own.shieldSatellite) return 'shieldSatellite';
    if (own.spaceDefense) return 'spaceShield';
  }
  return 'sabre';
}

const SABRE_ROWS=[0,4,31,bounds.sabre.size[1]];
const GLASS_SWORD_ROWS=[0,6,36,bounds.sabre.size[1]];

function sabreSlices(width,height,glass=false) {
  const sourceRows=glass?GLASS_SWORD_ROWS:SABRE_ROWS;
  const tip=sourceRows[1],hilt=sourceRows[3]-sourceRows[2];
  // Very short swords still need room between the tip and the guard.
  const scale=Math.min(width/bounds.sabre.size[0],height/(tip+hilt+1));
  return {sourceRows,rows:[0,tip*scale,height-hilt*scale,height]};
}

function sabreHeightForBladeScale(width,height,nextWidth,bladeScale,glass=false) {
  const {sourceRows,rows}=sabreSlices(width,height,glass);
  const hilt=sourceRows[3]-sourceRows[2],minBlade=sourceRows[1]+1;
  const bladeHeight=rows[2]*bladeScale;
  return bladeHeight+hilt*Math.min(nextWidth/bounds.sabre.size[0],bladeHeight/minBlade);
}

function sabreRowY(row,{sourceRows,rows}) {
  let band=0;
  if (row>sourceRows[2]) band=2;
  else if (row>sourceRows[1]) band=1;
  const fraction=(row-sourceRows[band])/(sourceRows[band+1]-sourceRows[band]);
  return rows[band]+(rows[band+1]-rows[band])*fraction;
}

// Playtest: the hammer head read as too small to land hits; drawing and hit area share this frame.
const HAMMER_SCALE=1.2;
const DISCO_BALL_SCALE=.6;
function playerWeaponFrame(type,width,height) {
  const w=bounds[type].size[0],h=bounds[type].size[1];
  const {tip,hilt}=weaponRows[type];
  if (type==='sabre'||type==='glassSword') {
    const slices=sabreSlices(width,height,type==='glassSword');
    return {width,height,slices,tip:sabreRowY(tip,slices)-height/2,hilt:sabreRowY(hilt,slices)-height/2};
  }
  let scale=height/h;
  if (type==='hammer') scale*=HAMMER_SCALE;
  if (type==='discoBall') scale*=DISCO_BALL_SCALE;
  if (type==='greatsword') scale=height*.875/(hilt-tip);
  if (type==='shieldSatellite'||type==='shuriken') scale=Math.min(height,width*2)/Math.max(w,h);
  return {width:w*scale,height:h*scale,tip:(tip-h/2)*scale,hilt:(hilt-h/2)*scale};
}

function preparePlayerWeapon(pose,origin,r,type,includeHandle=false) {
  const x=pose.x??origin.x,y=pose.y??origin.y,c=Math.cos(pose.sw_angle),s=Math.sin(pose.sw_angle);
  const center=-r-pose.sw_r;
  const rects=[];
  let left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity,tipY,hiltY;
  const add=(x0,y0,x1,y1)=>{
    if (!(x1>x0&&y1>y0)) return;
    rects.push(x0,y0,x1,y1);
    left=Math.min(left,x0);right=Math.max(right,x1);top=Math.min(top,y0);bottom=Math.max(bottom,y1);
  };
  if (type) {
    const {rectangles,handle,size,damagingHandle}=bounds[type],frame=playerWeaponFrame(type,pose.sw_w,pose.sw_h);
    const sx=frame.width/size[0],sy=frame.height/size[1],originX=-frame.width/2,originY=center-frame.height/2;
    const mask=includeHandle||damagingHandle?rectangles.concat(handle):rectangles;
    for(let i=0;i<mask.length;i++){
      const m=mask[i],top=frame.slices?sabreRowY(m[1],frame.slices):m[1]*sy;
      const bottom=frame.slices?sabreRowY(m[3],frame.slices):m[3]*sy;
      add(originX+m[0]*sx,originY+top,originX+m[2]*sx,originY+bottom);
    }
    tipY=center+frame.tip;hiltY=center+frame.hilt;
  } else {
    add(-pose.sw_w/2,center-pose.sw_h/2,pose.sw_w/2,center+pose.sw_h/2);
    tipY=top;hiltY=bottom;
  }
  if(!rects.length) return {x,y,c,s,rects,left,right,top,bottom,tipY:center,hiltY:center,minX:Infinity,maxX:-Infinity,minY:Infinity,maxY:-Infinity};
  const midX=(left+right)/2,midY=(top+bottom)/2;
  const worldX=x+c*midX+s*midY,worldY=y-s*midX+c*midY;
  const extentX=(Math.abs(c)*(right-left)+Math.abs(s)*(bottom-top))/2;
  const extentY=(Math.abs(s)*(right-left)+Math.abs(c)*(bottom-top))/2;
  return {x,y,c,s,rects,left,right,top,bottom,tipY,hiltY,
    minX:worldX-extentX,maxX:worldX+extentX,minY:worldY-extentY,maxY:worldY+extentY};
}

function preparePlayerAttackWeapon(player,pose,blade,own) {
  const r=player.r||25,rps=own.rpsSword?(pose.skillState?.rps??player.skillState?.rps):undefined;
  const type=playerWeaponType(blade,pose,r,own,rps);
  return preparePlayerWeapon(pose,player,r,type,!!(own.handleStrike||own.dualTip));
}

function playerWeaponTouches(weapon,target) {
  const {x,y,r=0}=target;
  if (x+r<weapon.minX||x-r>weapon.maxX||y+r<weapon.minY||y-r>weapon.maxY) return false;
  const dx=x-weapon.x,dy=y-weapon.y,u=weapon.c*dx-weapon.s*dy,v=weapon.s*dx+weapon.c*dy;
  if (u+r<weapon.left||u-r>weapon.right||v+r<weapon.top||v-r>weapon.bottom) return false;
  const rects=weapon.rects,rr=r*r;
  for(let i=0;i<rects.length;i+=4){
    const gapX=Math.max(0,rects[i]-u,u-rects[i+2]);
    const gapY=Math.max(0,rects[i+1]-v,v-rects[i+3]);
    if (gapX*gapX+gapY*gapY<=rr) return true;
  }
  return false;
}

function playerWeaponContact(weapon,target) {
  const {c,s,rects}=weapon;
  const dx=target.x-weapon.x,dy=target.y-weapon.y;
  const u=c*dx-s*dy,v=s*dx+c*dy;
  const radius=target.r??0;
  let best=radius*radius,contact;
  for(let i=0;i<rects.length;i+=4){
    const du=Math.max(rects[i],Math.min(u,rects[i+2]))-u;
    const dv=Math.max(rects[i+1],Math.min(v,rects[i+3]))-v;
    const dist=du*du+dv*dv;
    if(dist>best)continue;
    best=dist;
    contact={x:c*du+s*dv,y:-s*du+c*dv};
    if(dist===0)break;
  }
  return contact;
}

module.exports={mainWeaponType,playerWeaponType,playerWeaponFrame,sabreSlices,sabreHeightForBladeScale,preparePlayerWeapon,preparePlayerAttackWeapon,playerWeaponTouches,playerWeaponContact};
