// Shared (browser + backend) geometry for enemy hazards and dash slash. Keep it
// plain CommonJS without spread or for...of: the production build and the
// Node server both load it.
const {playerHurtbox,circleTouchesBox,orientedBoxTouchesBox,firstEllipseHit}=require('./arenaGeometry');

function angleDiff(a,b){return Math.atan2(Math.sin(a-b),Math.cos(a-b));}
// Current radius of an expanding/closing ring, `elapsed` ms after it armed.
function ringRadius(h,elapsed,duration){
  var t=Math.max(0,Math.min(1,elapsed/Math.max(1,duration)));
  return h.from+(h.to-h.from)*t;
}
function circleRadius(h,elapsed){
  if (!(h.growMs>0)) return h.r;
  return h.r*Math.max(0,Math.min(1,elapsed/h.growMs));
}
// Does a circle (x, y, r) overlap hazard h? For rings pass the ring radius.
function hazardTouches(h,x,y,r,radius){
  var dx=x-h.x,dy=y-h.y;
  if (h.kind==='circle') return Math.hypot(dx,dy)<h.r+r;
  if (h.kind==='line') {
    var c=Math.cos(h.angle),s=Math.sin(h.angle),u=dx*c+dy*s,v=-dx*s+dy*c;
    if (h.roundEnds) {
      var cap=h.width/2;
      return Math.hypot(u-Math.max(cap,Math.min(h.length-cap,u)),v)<=cap+r;
    }
    return u>=-r&&u<=h.length+r&&Math.abs(v)<=h.width/2+r;
  }
  var d=Math.hypot(dx,dy),a=Math.atan2(dy,dx);
  if (h.kind==='cone') return d<=h.length+r&&(d<r||Math.abs(angleDiff(a,h.angle))<=h.spread/2+Math.asin(Math.min(1,r/Math.max(d,1))));
  if (h.kind==='ring') {
    if (!(Math.abs(d-radius)<=h.band/2+r)) return false;
    var gaps=h.gapCount||1;
    for (var g=0;h.gapSize>0&&g<gaps;g++) {
      if (Math.abs(angleDiff(a,(h.gapAngle||0)+g*(Math.PI*2/gaps)))<=h.gapSize/2) return false;
    }
    return true;
  }
  return false;
}
function hazardTouchesBox(h,box,radius){
  const x=box.x,y=box.y,rx=box.rx||box.halfW,ry=box.ry||box.halfH;
  if(h.kind==='circle')return circleTouchesBox(h.x,h.y,h.r,box);
  if(h.kind==='line'){
    const c=Math.cos(h.angle),s=Math.sin(h.angle),halfLength=h.length/2;
    if(h.roundEnds){
      const cap=h.width/2,far=h.length-cap;
      return circleTouchesBox(h.x+c*cap,h.y+s*cap,cap,box)||circleTouchesBox(h.x+c*far,h.y+s*far,cap,box)||
        (far>cap&&orientedBoxTouchesBox(box,h.x+c*halfLength,h.y+s*halfLength,halfLength-cap,cap,c,s));
    }
    return orientedBoxTouchesBox(box,h.x+c*halfLength,h.y+s*halfLength,halfLength,h.width/2,c,s);
  }
  const dx=x-h.x,dy=y-h.y,d=Math.hypot(dx,dy);
  const support=d>1e-9?Math.hypot(rx*dx,ry*dy)/d:Math.max(rx,ry);
  if(h.kind==='ring'){
    if(!(d-support<=radius+h.band/2&&d+support>=radius-h.band/2))return false;
    return hazardTouches(h,x,y,0,d);
  }
  if(h.kind!=='cone'||!(d-support<=h.length))return false;
  if((dx/rx)*(dx/rx)+(dy/ry)*(dy/ry)<=1)return true;
  const halfAngle=h.spread/2;
  if(Math.abs(angleDiff(Math.atan2(dy,dx),h.angle))<=halfAngle)return true;
  for(let side=-1;side<=1;side+=2){
    const a=h.angle+side*halfAngle;
    if(firstEllipseHit(h.x,h.y,h.x+Math.cos(a)*h.length,h.y+Math.sin(a)*h.length,x,y,rx,ry)!==null)return true;
  }
  return false;
}

function dashPathHitbox(pose,bodyRadius,dash){
  var path=pose.dashPath,dx=pose.x-path.x,dy=pose.y-path.y,length=Math.hypot(dx,dy);
  if (!(length>0)) return null;
  var endReach=bodyRadius+pose.sw_r+pose.sw_h/2-dash.lungeReach*Math.sin(path.progress*Math.PI);
  var halfWidth=endReach*Math.sin(Math.min(dash.sweepHalfAngle,Math.PI/2));
  return halfWidth>0?{x:path.x,y:path.y,dx:dx/length,dy:dy/length,length:length,halfWidth:halfWidth}:null;
}
function dashPathTouches(path,circle){
  var dx=circle.x-path.x,dy=circle.y-path.y;
  var along=dx*path.dx+dy*path.dy,across=-dx*path.dy+dy*path.dx;
  var beyondEnd=Math.max(0,-along,along-path.length);
  var beyondSide=Math.max(0,Math.abs(across)-path.halfWidth);
  return beyondEnd*beyondEnd+beyondSide*beyondSide<=circle.r*circle.r;
}
// Movement effects on the local player from armed hazards: frost slows (the
// strongest one only, never stacking), magnets pull, wind pushes. Returns a
// speed multiplier and a velocity push in units per second.
// elapsed: ms since the list's armIn/left were measured (avoids copying every hazard each frame).
function hazardForces(list,x,y,r,elapsed){
  var slow=1,px=0,py=0,pulled=false,push=0,pushX=0,pushY=0,late=elapsed||0;
  const box=playerHurtbox(x,y,r||25);
  for (var i=0;i<list.length;i++) {
    var h=list[i];
    if ((!h.effect&&!h.bounceWall)||h.armIn-late>0||h.left-late<0) continue;
    var radius=h.kind==='ring'?ringRadius(h,late-h.armIn,h.left-h.armIn):0;
    var activeH=h;
    if (h.kind==='line'&&h.growMs>0) {
      var gl=h.length*Math.max(0,Math.min(1,(late-h.armIn)/h.growMs));
      if (gl<=0) continue;
      activeH=Object.assign({},h,{length:gl});
    }
    if (!hazardTouchesBox(activeH,box,radius)) continue;
    if (h.effect==='slow') slow=Math.min(slow,h.force||.7);
    else if (h.effect==='pull'&&!pulled) {
      // Multiple magnets never add up.
      var dx=h.x-x,dy=h.y-y,d=Math.hypot(dx,dy)||1;pulled=true;
      px+=dx/d*(h.force||150);py+=dy/d*(h.force||150);
    } else if (h.effect==='push') {
      var rx=x-h.x,ry=y-h.y,rd=Math.hypot(rx,ry)||1,force=h.force||300;
      if(h.onePush){
        if(force>push){push=force;pushX=rx/rd*force;pushY=ry/rd*force;}
      }else{
        px+=rx/rd*force;py+=ry/rd*force;
      }
    } else if (h.effect==='swirl') {
      var sx=x-h.x,sy=y-h.y,sd=Math.hypot(sx,sy)||1,sf=h.force||300;
      px+=(-sy-sx*.35)/sd*sf;py+=(sx-sy*.35)/sd*sf;
    } else if (h.effect==='wind') {px+=Math.cos(h.angle)*(h.force||200);py+=Math.sin(h.angle)*(h.force||200);}
    else if (h.bounceWall&&h.kind==='line') {
      var bnx=-Math.sin(h.angle),bny=Math.cos(h.angle),bside=Math.sign((x-h.x)*bnx+(y-h.y)*bny)||1,bf=h.force||620;
      px+=bnx*bside*bf;py+=bny*bside*bf;
    }
  }
  return {slow:slow,px:px+pushX,py:py+pushY};
}
module.exports={angleDiff:angleDiff,ringRadius:ringRadius,circleRadius:circleRadius,hazardTouches:hazardTouches,hazardTouchesBox:hazardTouchesBox,hazardForces:hazardForces,dashPathHitbox:dashPathHitbox,dashPathTouches:dashPathTouches};
