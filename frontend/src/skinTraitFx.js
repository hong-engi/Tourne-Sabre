// Small in-world indicators for sword-skin traits (docs/SKIN_DESIGN.md).
const {SKIN_TRAIT_VALS,astralPhase}=require('./skinTraits');
const {playerWeaponFrame}=require('./playerWeaponGeometry');

const TAU=Math.PI*2;
const crowns=new Map();

// 타종: gold fills the blade from the hilt; embers past 50, a shake just before full.
function paintBellGauge(ctx,p,angle,radius,w,h,reduced,paint,type,time){
  const bell=p.skinTrait?.bell||0;
  if(bell<=0)return;
  const max=SKIN_TRAIT_VALS.skin_swordsaint_blade.gaugeMax,frac=Math.min(1,bell/max);
  const {tip,hilt}=playerWeaponFrame(type,w,h),len=hilt-tip;
  ctx.save();
  ctx.rotate(-angle+(!reduced&&bell>=max-5?Math.sin(time/28)*.035:0));
  ctx.save();
  ctx.beginPath();ctx.rect(-w*2,hilt-radius-len*frac,w*4,len*frac);ctx.clip();
  ctx.filter='sepia(1) saturate(5) hue-rotate(5deg) brightness(1.35)';
  if(!reduced){ctx.shadowColor='#ffd66b';ctx.shadowBlur=6+10*frac;}
  paint(ctx,w,h,radius);
  ctx.restore();
  if(!reduced&&bell>50){
    for(let i=0;i<5;i++){
      const k=((time/600+i/5)%1),y=hilt-radius-len*frac*(.2+.8*((i*.37)%1))-k*18;
      ctx.fillStyle=`rgba(255,${180+i*12},90,${(1-k).toFixed(3)})`;
      ctx.fillRect(Math.sin(time/90+i*2)*w*.8-1.5,y,3,3);
    }
  }
  ctx.restore();
}

function drawCrown(ctx,s,alpha){
  ctx.save();ctx.globalAlpha*=alpha;
  ctx.fillStyle='#e8b23a';ctx.strokeStyle='#5a1010';ctx.lineWidth=1.5;
  ctx.beginPath();ctx.moveTo(-s,s*.45);ctx.lineTo(-s,-s*.2);ctx.lineTo(-s*.5,s*.15);ctx.lineTo(0,-s*.55);
  ctx.lineTo(s*.5,s*.15);ctx.lineTo(s,-s*.2);ctx.lineTo(s,s*.45);ctx.closePath();ctx.fill();ctx.stroke();
  ctx.fillStyle='#d4143c';ctx.beginPath();ctx.arc(0,s*.18,s*.16,0,TAU);ctx.fill();
  ctx.restore();
}
// 패왕의 포효: crown on the knight's head while ready; it rises away on the roar and settles back when ready.
function drawRoarCrown(ctx,p,headY,time,reduced){
  const ready=!!p.skinTrait?.roarReady;
  let c=crowns.get(p.id);
  if(!c){c={ready,at:-1e9};crowns.set(p.id,c);}
  if(c.ready!==ready){c.ready=ready;c.at=time;}
  const age=time-c.at,s=7;
  if(ready){
    const k=reduced?1:Math.min(1,age/260);
    ctx.save();ctx.translate(0,headY-(1-k)*22);drawCrown(ctx,s,k);ctx.restore();
    return;
  }
  if(reduced||age>420)return;
  const k=age/420;
  // Cape flare: two crimson flaps snap out from the shoulders as the roar fires.
  const open=Math.sin(Math.min(1,k*1.6)*Math.PI);
  ctx.save();ctx.globalAlpha*=.85*(1-k*.6);ctx.fillStyle='#9b1742';ctx.strokeStyle='#f15c8e';ctx.lineWidth=1.5;
  [-1,1].forEach(function(side){
    ctx.beginPath();ctx.moveTo(side*8,headY+12);
    ctx.quadraticCurveTo(side*(18+14*open),headY+14,side*(16+22*open),headY+34+6*open);
    ctx.lineTo(side*(10+8*open),headY+40);ctx.quadraticCurveTo(side*10,headY+26,side*6,headY+16);ctx.closePath();
    ctx.fill();ctx.stroke();
  });
  ctx.restore();
  ctx.save();ctx.translate(0,-k*30);
  if(k<.35){ctx.shadowColor='#ff3355';ctx.shadowBlur=14;}
  drawCrown(ctx,s,1-k);
  ctx.restore();
}

// 서약: a small gold shield beside the knight while the block is ready.
function drawOathShield(ctx,p,time,reduced){
  if(!p.skinTrait?.oathReady)return;
  const bob=reduced?0:Math.sin(time/320)*2;
  ctx.save();ctx.translate(p.r+10,-4+bob);
  ctx.fillStyle='#ffe9a8';ctx.strokeStyle='#b07a1e';ctx.lineWidth=1.5;
  ctx.beginPath();ctx.moveTo(-6,-7);ctx.lineTo(6,-7);ctx.lineTo(6,0);ctx.quadraticCurveTo(6,6,0,9);ctx.quadraticCurveTo(-6,6,-6,0);ctx.closePath();
  if(!reduced){ctx.shadowColor='#ffd66b';ctx.shadowBlur=8;}
  ctx.fill();ctx.shadowBlur=0;ctx.stroke();
  ctx.fillStyle='#b07a1e';ctx.fillRect(-1,-5,2,10);ctx.fillRect(-4,-2,8,2);
  ctx.restore();
}

function drawSkinBody(ctx,p,headY,time,reduced){
  const skin=p.skinTrait?.skin;
  if(skin==='skin_crimson_sovereign'){
    ctx.save();ctx.translate(0,headY);drawRoarCrown(ctx,p,0,time,reduced);ctx.restore();
  }
  else if(skin==='skin_gilded_aegis')drawOathShield(ctx,p,time,reduced);
}


// Spin afterimages per sword skin (SKIN_DESIGN.md). Drawn inside the blade's trail layer,
// around the sword's origin; poses are {t,angle,radius,w,h}, oldest first.
const SKIN_TRAILS={
  skin_crimson_sovereign:{band:'220,30,70',edge:'255,154,188',width:.9,petals:true},
  skin_astral_eclipse:{band:'97,81,206',edge:'228,220,255',width:.35,stars:true},
  skin_prism_kaleidoscope:{lines:['200,80,255','90,170,255','255,120,200']},
  skin_hellfire_obsidian:{band:'40,16,20',edge:'220,38,38',width:.3,embers:true},
  skin_gilded_aegis:{band:'245,203,92',edge:'255,240,190',width:.4},
};
const ECLIPSE_TRAIL={band:'200,190,255',edge:'255,255,255',width:.7,stars:true,glow:true};
function bladeSpan(pose){
  const {tip,hilt}=playerWeaponFrame('sabre',pose.w,pose.h);
  const a=Math.abs(tip-pose.radius),b=Math.abs(hilt-pose.radius);
  return {inner:Math.min(a,b),outer:Math.max(a,b)};
}
const at=(angle,d)=>({x:-d*Math.sin(angle),y:-d*Math.cos(angle)});
function hash(n){const x=Math.sin(n*12.9898)*43758.5453;return x-Math.floor(x);}
function paintSkinTrail(ctx,skin,poses,now,time,life,serverNow){
  let look=SKIN_TRAILS[skin];
  if(!look||!poses.length)return;
  // 성운 일식검: the trail flares white-violet through each eclipse.
  if(skin==='skin_astral_eclipse'&&serverNow&&astralPhase(serverNow).eclipse)look=ECLIPSE_TRAIL;
  const all=poses.concat([now]);
  for(let i=0;i<all.length-1;i++){
    const p0=all[i],p1=all[i+1],age=Math.min(1,(time-p0.t)/life),fade=(1-age)*(1-age);
    if(fade<=0)continue;
    const s0=bladeSpan(p0),s1=bladeSpan(p1);
    if(look.lines){
      look.lines.forEach(function(c,k){
        const f=.55+k*.18,d0=s0.inner+(s0.outer-s0.inner)*f,d1=s1.inner+(s1.outer-s1.inner)*f;
        const a=at(p0.angle,d0),b=at(p1.angle,d1);
        ctx.strokeStyle=`rgba(${c},${(.75*fade).toFixed(3)})`;ctx.lineWidth=2;
        ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke();
      });
      continue;
    }
    const in0=s0.outer-(s0.outer-s0.inner)*look.width,in1=s1.outer-(s1.outer-s1.inner)*look.width;
    const a=at(p0.angle,in0),b=at(p0.angle,s0.outer),c=at(p1.angle,s1.outer),d=at(p1.angle,in1);
    ctx.fillStyle=`rgba(${look.band},${((look.glow?.7:.42)*fade).toFixed(3)})`;
    ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.lineTo(c.x,c.y);ctx.lineTo(d.x,d.y);ctx.closePath();ctx.fill();
    ctx.strokeStyle=`rgba(${look.edge},${(.7*fade).toFixed(3)})`;ctx.lineWidth=1.5;
    ctx.beginPath();ctx.moveTo(b.x,b.y);ctx.lineTo(c.x,c.y);ctx.stroke();
    const seed=Math.floor(p0.t/40),r=hash(seed);
    if(look.petals&&r<.12){
      const q=at(p0.angle,s0.outer+4+age*14);
      ctx.save();ctx.translate(q.x,q.y);ctx.rotate(seed+age*4);ctx.fillStyle=`rgba(255,110,150,${fade.toFixed(3)})`;
      ctx.beginPath();ctx.ellipse(0,0,4,2,0,0,TAU);ctx.fill();ctx.restore();
    }
    if(look.stars&&r<(look.glow?.4:.18)){
      const q=at(p0.angle,in0+(s0.outer-in0)*hash(seed+1));
      ctx.fillStyle=`rgba(255,248,214,${fade.toFixed(3)})`;ctx.fillRect(q.x-1,q.y-1,2,2);
      if(r<.06){ctx.fillRect(q.x-3,q.y-.5,6,1);ctx.fillRect(q.x-.5,q.y-3,1,6);}
    }
    if(look.embers&&r<.25){
      const q=at(p0.angle,in0+(s0.outer-in0)*hash(seed+2));
      ctx.fillStyle=`rgba(255,${80+Math.round(hash(seed+3)*90)},60,${fade.toFixed(3)})`;ctx.fillRect(q.x-1,q.y-1+age*10,2,2);
    }
  }
}

// Ground slam marks per sword skin, drawn over the shared slam crack (SKIN_DESIGN.md).
const SLAM_MARKS={
  bell(ctx,r,k,fade,reduced){
    ctx.strokeStyle='#d9a441';ctx.lineWidth=3;ctx.lineCap='round';
    const grow=reduced?1:Math.min(1,k*3);
    for(let i=0;i<4;i++){
      const a=Math.PI*(.3+i*.133);
      ctx.beginPath();ctx.moveTo(Math.cos(a)*r*.18,Math.sin(a)*r*.18);
      ctx.lineTo(Math.cos(a)*r*(.18+.32*grow),Math.sin(a)*r*(.18+.32*grow));ctx.stroke();
    }
  },
  crown(ctx,r,k,fade,reduced){
    ctx.strokeStyle='#f15c8e';ctx.lineWidth=3;ctx.lineCap='round';ctx.lineJoin='round';
    const grow=reduced?1:Math.min(1,k*3);
    for(let i=0;i<5;i++){
      const a=-Math.PI/2+(i-2)*.5,d=r*.55*grow;
      ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(Math.cos(a)*d*.55,Math.sin(a)*d*.55);
      ctx.lineTo(Math.cos(a+.18)*d*.75,Math.sin(a+.18)*d*.75);ctx.lineTo(Math.cos(a)*d,Math.sin(a)*d);ctx.stroke();
      ctx.fillStyle='#ffb1cb';ctx.beginPath();ctx.arc(Math.cos(a)*d,Math.sin(a)*d,3,0,TAU);ctx.fill();
    }
  },
  moon(ctx,r,k){
    ctx.save();ctx.beginPath();ctx.arc(0,0,r,0,TAU);ctx.clip();
    ctx.fillStyle='rgba(30,22,70,.45)';ctx.fillRect(-r,-r,r*2,r*2);
    const x=-r*1.2+k*r*2.4;
    const g=ctx.createRadialGradient(x,0,0,x,0,r*.7);g.addColorStop(0,'rgba(228,220,255,.55)');g.addColorStop(1,'rgba(228,220,255,0)');
    ctx.fillStyle=g;ctx.beginPath();ctx.arc(x,0,r*.7,0,TAU);ctx.fill();
    ctx.restore();
  },
  kaleido(ctx,r,k,fade,reduced){
    const open=reduced?1:Math.min(1,k*2.5),rr=r*open,colors=['rgba(200,80,255,.28)','rgba(90,170,255,.28)','rgba(255,120,200,.28)'];
    ctx.save();ctx.rotate(reduced?0:k*.6);
    for(let i=0;i<12;i++){
      ctx.fillStyle=colors[i%3];
      ctx.beginPath();ctx.moveTo(0,0);ctx.arc(0,0,rr,i*TAU/12,(i+1)*TAU/12);ctx.closePath();ctx.fill();
    }
    ctx.strokeStyle='rgba(233,212,255,.8)';ctx.lineWidth=1.5;
    for(let i=0;i<6;i++){
      const a=i*TAU/6,b=a+TAU/6;
      ctx.beginPath();ctx.moveTo(Math.cos(a)*rr*.6,Math.sin(a)*rr*.6);ctx.lineTo(Math.cos(b)*rr*.6,Math.sin(b)*rr*.6);ctx.stroke();
    }
    ctx.restore();
  },
  lava(ctx,r,k,fade,reduced,seed){
    ctx.lineCap='round';ctx.lineJoin='round';
    const glow=reduced?1:.6+.4*Math.sin(k*Math.PI*3);
    for(let i=0;i<6;i++){
      let a=seed+i*TAU/6,x=0,y=0;
      ctx.strokeStyle=`rgba(255,${90+i*12},40,${glow.toFixed(3)})`;ctx.lineWidth=3;
      ctx.beginPath();ctx.moveTo(0,0);
      for(let j=1;j<=4;j++){a+=(hash(seed*7+i*5+j)-.5)*.8;x+=Math.cos(a)*r*.13;y+=Math.sin(a)*r*.13;ctx.lineTo(x,y);}
      ctx.stroke();
    }
  },
  crest(ctx,r){
    const s=r*.32;
    ctx.strokeStyle='#f3d77b';ctx.fillStyle='rgba(243,215,123,.18)';ctx.lineWidth=3;
    ctx.beginPath();ctx.moveTo(-s*.7,-s*.8);ctx.lineTo(s*.7,-s*.8);ctx.lineTo(s*.7,0);ctx.quadraticCurveTo(s*.7,s*.6,0,s);
    ctx.quadraticCurveTo(-s*.7,s*.6,-s*.7,0);ctx.closePath();ctx.fill();ctx.stroke();
    ctx.beginPath();ctx.moveTo(0,-s*1.25);ctx.lineTo(0,s*1.2);ctx.moveTo(-s*.35,-s*.95);ctx.lineTo(s*.35,-s*.95);ctx.stroke();
  },
};
function drawSlamMark(ctx,mark,x,y,r,k,fade,reduced,seed){
  const fn=SLAM_MARKS[mark];
  if(!fn)return;
  ctx.save();ctx.translate(x,y);ctx.globalAlpha=fade;fn(ctx,r,k,fade,reduced,seed||0);ctx.restore();
}

module.exports={paintBellGauge,drawSkinBody,paintSkinTrail,drawSlamMark};
