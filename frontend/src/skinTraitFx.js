// Small in-world indicators for sword-skin traits (docs/SKIN_DESIGN.md).
const {SKIN_TRAIT_VALS}=require('./skinTraits');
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

module.exports={paintBellGauge,drawSkinBody};
