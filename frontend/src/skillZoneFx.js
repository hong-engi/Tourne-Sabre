// Canvas effects shared with the feedback page. World coordinates, origin at
// the zone centre; the server supplies relative timing, never wall-clock time.
(function () {
  const { drawBlastFx } = typeof require === 'function' ? require('./blastFx') : {};
  const TAU=Math.PI*2;
  const clamp=n=>Math.max(0,Math.min(1,n));
  function timing(z,armIn=z.armIn) {
    const active=z.impactAge??(Number.isFinite(armIn)?-armIn:z.age||0);
    const duration=Math.max(1,z.left+active);
    return {active,duration,progress:clamp(active/duration),
      charge:armIn>0?clamp((z.age||0)/Math.max(1,(z.age||0)+armIn)):1,
      fade:clamp(z.left/Math.min(180,duration)),
      beat:z.every?((Math.max(0,active)%z.every)/z.every):clamp(active/250)};
  }
  function arc(ctx,r,start,end,color,width=2,ccw=false){
    ctx.beginPath();ctx.arc(0,0,Math.max(0,r),start,end,ccw);ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();
  }
  function line(ctx,x,y,xx,yy,color,width=2){
    ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(xx,yy);ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();
  }
  function capsulePath(ctx,len,w){
    if(!(len>0&&w>0))return false;
    const half=w/2,rx=Math.min(half,len/2);
    ctx.beginPath();
    ctx.moveTo(rx,-half);
    ctx.lineTo(len-rx,-half);
    ctx.ellipse(len-rx,0,rx,half,0,-Math.PI/2,Math.PI/2);
    ctx.lineTo(rx,half);
    ctx.ellipse(rx,0,rx,half,0,Math.PI/2,Math.PI*1.5);
    ctx.closePath();
    return true;
  }
  function sword(ctx,x,y,angle,length,color){
    ctx.save();ctx.translate(x,y);ctx.rotate(angle);
    ctx.beginPath();ctx.moveTo(-4,8);ctx.lineTo(-4,-length+10);ctx.lineTo(0,-length);ctx.lineTo(4,-length+10);ctx.lineTo(4,8);ctx.closePath();
    ctx.fillStyle=color;ctx.fill();line(ctx,-10,3,10,3,color,3);ctx.restore();
  }
  // Local flames over a body or blade; never a status ring.
  function flames(ctx,width,height,time,reduced=false,paintFx){
    if(paintFx){
      let drawn=false;
      for(let i=0;i<(reduced?1:3);i++)drawn=paintFx(ctx,'localFlame',(reduced?0:i-1)*width*.27,-height*.15,height*1.2,time+i*95,{reduced,alpha:.8})||drawn;
      if(drawn)return;
    }
    ctx.save();
    for(let i=0;i<5;i++){
      const phase=reduced?.45:(time/650+i*.19)%1;
      const x=(i-2)*width/5,y=height*.4-phase*height*.35;
      const w=width*.13,h=height*(.55+phase*.5);
      ctx.beginPath();ctx.moveTo(x-w,y);
      ctx.quadraticCurveTo(x-w*1.5,y-h*.35,x+Math.sin(i+phase*4)*w,y-h);
      ctx.quadraticCurveTo(x+w*.3,y-h*.3,x+w,y);ctx.closePath();
      ctx.fillStyle='rgba(255,104,42,.55)';ctx.fill();
      ctx.beginPath();ctx.moveTo(x-w*.45,y);ctx.lineTo(x,y-h*.6);ctx.lineTo(x+w*.45,y);ctx.closePath();
      ctx.fillStyle='rgba(255,226,141,.8)';ctx.fill();
    }
    ctx.restore();
  }
  function crescentRibbon(ctx,inner,outer,from,to,ccw,colorFill,colorEdge,edgeW){
    ctx.beginPath();ctx.arc(0,0,Math.max(0,outer),from,to,ccw);ctx.arc(0,0,Math.max(0,inner),to,from,!ccw);ctx.closePath();
    ctx.fillStyle=colorFill;ctx.fill();
    if(colorEdge)arc(ctx,outer-2,from,to,colorEdge,edgeW||3,ccw);
  }
  function fallbackGhost(ctx,ink,opts){
    const o=opts||{};
    ctx.save();
    arc(ctx,22,0,TAU,ink(.38),1.5);
    ctx.fillStyle=ink(.55);
    ctx.beginPath();ctx.arc(0,-15,10,0,TAU);ctx.fill();
    ctx.beginPath();ctx.moveTo(-13,18);ctx.lineTo(-10,-5);ctx.lineTo(10,-5);ctx.lineTo(13,18);ctx.closePath();ctx.fill();
    ctx.fillStyle='rgba(235,255,255,.75)';ctx.fillRect(-5,-17,10,3);
    const sw=Number.isFinite(o.sweepAngle)?o.sweepAngle:(o.second?Math.PI*.75:-Math.PI/4);
    sword(ctx,0,0,sw,74,ink(.9));
    ctx.restore();
  }
  function drawEchoCaster(ctx,z,t,ink,ghost,reduced){
    const castDx=Number.isFinite(z.castX)?z.castX-z.x:0;
    const castDy=Number.isFinite(z.castY)?z.castY-z.y:0;
    ctx.save();
    ctx.translate(castDx,castDy);
    const isTime=z.echo==='timeSplitter';
    if(z.armIn>0){
      ctx.save();
      ctx.globalAlpha*=.42+.48*t.charge;
      ghost({mode:z.echo,warning:true,charge:t.charge,angle:z.angle||0,reduced});
      ctx.restore();
      if(isTime){
        arc(ctx,46,0,TAU,'rgba(246,210,122,.28)',1.5);
        arc(ctx,46,-Math.PI/2,-Math.PI/2+TAU*t.charge,'rgba(246,210,122,.9)',2.5);
        for(let i=0;i<12;i++){
          const a=i*TAU/12;line(ctx,Math.cos(a)*41,Math.sin(a)*41,Math.cos(a)*46,Math.sin(a)*46,'rgba(246,210,122,.65)',1.5);
        }
        const hand=-Math.PI/2+TAU*t.charge;
        line(ctx,0,0,Math.cos(hand)*32,Math.sin(hand)*32,'rgba(255,232,165,.85)',2);
        line(ctx,0,0,Math.cos(hand*.25)*18,Math.sin(hand*.25)*18,'rgba(205,160,255,.85)',2.5);
        line(ctx,0,-52,0,52,'rgba(246,210,122,.35)',1.5);
      }else{
        arc(ctx,44,0,TAU,ink(.25),1.5);
        arc(ctx,44,-Math.PI/2,-Math.PI/2+TAU*t.charge,ink(.85),2.5);
        arc(ctx,32+8*t.charge,0,TAU,ink(.35*(1-t.charge)+.15),1.5);
      }
    }else if(t.active<280){
      const k=clamp(t.active/280),fade=1-k;
      ctx.save();
      ctx.globalAlpha*=fade*.85;
      ghost({mode:z.echo,warning:false,progress:k,angle:z.angle||0,reduced});
      ctx.restore();
      arc(ctx,34+38*k,0,TAU,isTime?`rgba(246,210,122,${.8*fade})`:ink(.8*fade),2.5);
      arc(ctx,20+26*k,0,TAU,ink(.55*fade),1.5);
      if(isTime){
        const r=30*(1-k*.5);
        line(ctx,-r,0,r,0,`rgba(246,210,122,${.85*fade})`,2);
        line(ctx,0,-r,0,r,`rgba(205,160,255,${.85*fade})`,2);
      }
    }
    ctx.restore();
  }
  // The pen origin sits at the zone centre; lines are rotated to the zone angle.
  function lineFrame(q){
    const ctx=q.ctx,z=q.z,t=q.t,reduced=q.reduced;
    ctx.rotate(z.angle||0);
    if(z.centered)ctx.translate(-(z.length||0)/2,0);
    const len=z.length||100,w=z.width||24;
    return {len,w,travel:reduced?len*.65:len*clamp(t.active/180),fade:1-t.progress};
  }
  function coneFrame(q){
    const z=q.z;
    q.ctx.rotate(z.angle||0);
    return {len:z.length||180,half:(z.spread||1.2)/2};
  }
  function colorOf(z,L,tint){
    if(z.red)return '255,95,95';
    if(z.echo==='echoArt')return '125,245,255';
    if(z.echo==='timeSplitter')return '205,160,255';
    return L.tint||tint;
  }
  function hazardShape(ctx,h){
    ctx.beginPath();
    if(h.kind==='circle')ctx.arc(0,0,h.r,0,TAU);
    else if(h.kind==='line'){ctx.save();ctx.rotate(h.angle);ctx.rect(0,-h.width/2,h.length,h.width);ctx.restore();}
    else if(h.kind==='cone'){
      if((h.spread||0)>=TAU-.02)ctx.arc(0,0,h.length,0,TAU);
      else{ctx.moveTo(0,0);ctx.arc(0,0,h.length,h.angle-h.spread/2,h.angle+h.spread/2);ctx.closePath();}
    }
  }
  // Tinted outline (dashed while arming) for zones that have no art of their own.
  function plain(q){
    const ctx=q.ctx,z=q.z,tint=q.L.tint||q.tint;
    isolated(ctx,pixels=>{
      hazardShape(pixels,z);
      if(z.armIn>0){
        pixels.fillStyle=`rgba(${tint},.08)`;pixels.fill();
        pixels.setLineDash([6,6]);pixels.lineDashOffset=q.reduced?0:-q.time/50;
        pixels.strokeStyle=`rgba(${tint},.7)`;pixels.lineWidth=2.5;pixels.stroke();
      }else{
        pixels.fillStyle=`rgba(${tint},${z.support?.1:.2})`;pixels.fill();
        pixels.strokeStyle=`rgba(${tint},.8)`;pixels.lineWidth=3;pixels.stroke();
      }
    });
    return true;
  }
  function plainRaw(q){return q.z.echo?standard(q):plain(q);}

  function drawFalling(q){
    const ctx=q.ctx,z=q.z,t=q.t,r=q.r,reduced=q.reduced,paintFx=q.paintFx,fall=q.L.fall;
    if(!fall||z.armIn>300)return false;
    const frame=z.armIn>0
      ? Math.min(fall.land-1,Math.floor((1-z.armIn/300)*fall.land))
      : fall.land+Math.min(fall.frames-fall.land-1,Math.floor(t.progress*(fall.frames-fall.land)));
    if(z.specialNeedle){
      const drop=z.armIn>0?(reduced?.6:z.armIn/300)*r*1.6:0,scale=r/17;
      // The rightmost pixel of the horizontal needle becomes the landing tip.
      if(paintFx?.(ctx,'art417',0,-drop-8*scale,24*scale,0,{angle:Math.PI/2,reduced}))return true;
    }
    if(paintFx?.(ctx,fall.key,0,-r*(fall.offset??.65),r*(fall.scale??2),0,{frame:reduced?(z.armIn>0?0:fall.land):frame}))return true;
    if(!fall.downpour)return false;
    if(z.armIn>0){
      const tip=-(reduced?.45:z.armIn/300*.55)*r;
      line(ctx,0,tip-r*.53,0,tip,'#d9f6ff',3);
      line(ctx,-5,tip-r*.43,5,tip-r*.43,'#86cbed',2.5);
    }else{
      const spread=r*(.15+(reduced?0:.35*t.progress));
      ctx.save();ctx.globalAlpha*=t.fade;
      line(ctx,-spread,3,spread,3,'#86cbed',2);
      line(ctx,-6,1,6,1,'#f0fdff',3);
      ctx.restore();
    }
    return true;
  }
  function withFall(then){
    return function(q){
      if(drawFalling(q)){
        if(!q.L.fall.noRing)arc(q.ctx,q.r,0,TAU,q.ink(q.L.fall.downpour?.4*q.t.fade:.55),1.5);
        return;
      }
      then(q);
    };
  }
  function withBurst(key,group,then){
    return function(q){
      if(q.paintFx?.(q.ctx,key,0,0,q.r*2,q.t.active,{left:q.z.left,group,reduced:q.reduced})){arc(q.ctx,q.r,0,TAU,q.ink(.45),1.5);return;}
      then(q);
    };
  }

  function barrelProp(q){
    const ctx=q.ctx,t=q.t,r=q.r,reduced=q.reduced,paintFx=q.paintFx;const a=reduced?0:t.active;const pulse=reduced?.5:.5+.5*Math.sin(a/240);const shadow=()=>{ctx.fillStyle='rgba(0,0,0,.25)';ctx.beginPath();ctx.ellipse(0,r*.75,r*.9,r*.32,0,0,TAU);ctx.fill();};
      shadow();
      if(paintFx?.(ctx,'explosiveBarrel',0,0,r*2.5))return true;
      ctx.fillStyle='#b4562c';ctx.fillRect(-r*.7,-r,r*1.4,r*1.8);
      ctx.fillStyle='#7c3a1c';ctx.fillRect(-r*.7,-r*.45,r*1.4,r*.18);ctx.fillRect(-r*.7,r*.2,r*1.4,r*.18);
      ctx.strokeStyle='#3a1a0c';ctx.lineWidth=2;ctx.strokeRect(-r*.7,-r,r*1.4,r*1.8);
      ctx.fillStyle='#ffd23d';ctx.beginPath();ctx.arc(0,-r*.1,r*.24,0,TAU);ctx.fill();
      line(ctx,0,-r,r*.25,-r*1.45,'#3a1a0c',2);
      ctx.beginPath();ctx.arc(r*.25,-r*1.5,2+2*pulse,0,TAU);ctx.fillStyle='#ff8a3d';ctx.fill();
      return true;
  }

  function bellProp(q){
    const ctx=q.ctx,t=q.t,r=q.r,reduced=q.reduced,paintFx=q.paintFx;const a=reduced?0:t.active;const shadow=()=>{ctx.fillStyle='rgba(0,0,0,.25)';ctx.beginPath();ctx.ellipse(0,r*.75,r*.9,r*.32,0,0,TAU);ctx.fill();};
      shadow();
      if(paintFx?.(ctx,'invulnBell',0,0,r*2.5,0,{frame:0}))return true;
      ctx.save();ctx.translate(0,-r*.9);ctx.rotate(reduced?0:Math.sin(a/260)*.14);ctx.translate(0,r*.9);
      ctx.beginPath();ctx.arc(0,-r*.2,r*.8,Math.PI,0);ctx.lineTo(r*1.05,r*.6);ctx.lineTo(-r*1.05,r*.6);ctx.closePath();
      ctx.fillStyle='#e8c23c';ctx.fill();ctx.strokeStyle='#7a5a12';ctx.lineWidth=2;ctx.stroke();
      ctx.beginPath();ctx.arc(0,r*.72,r*.2,0,TAU);ctx.fillStyle='#7a5a12';ctx.fill();
      ctx.restore();
      return true;
  }

  function bellRingProp(q){
    const ctx=q.ctx,z=q.z,t=q.t,r=q.r,reduced=q.reduced,paintFx=q.paintFx;
      arc(ctx,r,0,TAU,'rgba(255,238,150,.55)',2);
      if(paintFx?.(ctx,'art465',0,0,r*2,t.active,{left:z.left,reduced})||
        paintFx?.(ctx,'invulnBell',0,0,Math.min(76,r*1.2),t.active,{left:z.left,reduced}))return true;
  }

  function padProp(q){
    const ctx=q.ctx,t=q.t,r=q.r,reduced=q.reduced,paintFx=q.paintFx;const a=reduced?0:t.active;const pulse=reduced?.5:.5+.5*Math.sin(a/240);
      const big=q.L.bigPad,fill=big?'rgba(255,214,70,':'rgba(90,230,200,',edge=big?'rgba(255,238,150,':'rgba(170,255,235,';
      ctx.beginPath();ctx.arc(0,0,r,0,TAU);ctx.fillStyle=fill+(.2+.12*pulse)+')';ctx.fill();
      if(paintFx?.(ctx,'jumpPad',0,0,r*2.15,a,{group:big?1:0,reduced}))return true;
      arc(ctx,r,0,TAU,edge+.9+')',2.5);arc(ctx,r*(.55+.25*pulse),0,TAU,edge+(.5*(1-pulse))+')',1.5);
      for(let i=0;i<2;i++){
        const y=r*.35-i*r*.4;
        ctx.beginPath();ctx.moveTo(-r*.4,y);ctx.lineTo(0,y-r*.35);ctx.lineTo(r*.4,y);ctx.strokeStyle=edge+'.95)';ctx.lineWidth=3;ctx.stroke();
      }
      return true;
  }

  function shadowTrapProp(q){
    const ctx=q.ctx,r=q.r;
      if(q.paintFx?.(ctx,'art408',0,0,r*2,q.t.active,{reduced:q.reduced}))return true;
      ctx.beginPath();ctx.arc(0,0,r,0,TAU);ctx.fillStyle='rgba(40,20,70,.4)';ctx.fill();
      arc(ctx,r,0,TAU,'rgba(160,110,230,.85)',2);
      for(let i=0;i<8;i++){
        const ang=i*TAU/8;
        ctx.beginPath();ctx.moveTo(Math.cos(ang-.18)*r*.95,Math.sin(ang-.18)*r*.95);ctx.lineTo(Math.cos(ang)*r*.5,Math.sin(ang)*r*.5);ctx.lineTo(Math.cos(ang+.18)*r*.95,Math.sin(ang+.18)*r*.95);
        ctx.fillStyle='rgba(190,150,255,.65)';ctx.fill();
      }
      return true;
  }

  function campfireProp(q){
    const ctx=q.ctx,t=q.t,r=q.r,reduced=q.reduced;const a=reduced?0:t.active;const pulse=reduced?.5:.5+.5*Math.sin(a/240);
      if(q.paintFx?.(ctx,'art406',0,0,r*2,a,{reduced}))return true;
      arc(ctx,r,0,TAU,'rgba(255,150,70,'+(.28+.2*pulse)+')',1.5);
      ctx.beginPath();ctx.arc(0,0,r,0,TAU);ctx.fillStyle='rgba(255,140,60,.07)';ctx.fill();
      line(ctx,-16,10,16,2,'#6b3f1f',5);line(ctx,-16,2,16,10,'#6b3f1f',5);
      flames(ctx,34,40,a,reduced);
      return true;
  }

  function powerZoneProp(q){
    const ctx=q.ctx,t=q.t,r=q.r,reduced=q.reduced;const a=reduced?0:t.active;const pulse=reduced?.5:.5+.5*Math.sin(a/240);
      if(q.paintFx?.(ctx,'art409',0,0,r*2,a,{reduced}))return true;
      ctx.beginPath();ctx.arc(0,0,r,0,TAU);ctx.fillStyle='rgba(255,80,80,'+(.12+.08*pulse)+')';ctx.fill();
      ctx.setLineDash([8,6]);arc(ctx,r,0,TAU,'rgba(255,120,110,.85)',2);ctx.setLineDash([]);
      for(let i=0;i<3;i++){
        const y=((a/900+i/3)%1),h=r*.5*(1-y);
        ctx.beginPath();ctx.moveTo(-r*.25,r*.3-y*r*.7+h*.2);ctx.lineTo(0,r*.3-y*r*.7-h*.25);ctx.lineTo(r*.25,r*.3-y*r*.7+h*.2);
        ctx.strokeStyle='rgba(255,170,150,'+(.8*(1-y))+')';ctx.lineWidth=2.5;ctx.stroke();
      }
      return true;
  }

  function allyStakeProp(q){
    const ctx=q.ctx,z=q.z,r=q.r;
      if(q.paintFx?.(ctx,'art407',0,0,r*2,q.t.active,{reduced:q.reduced}))return true;
      if(z.impactAge!=null)instantDisc(q);
      arc(ctx,r,0,TAU,'rgba(255,225,150,.18)',1);
      ctx.beginPath();ctx.moveTo(-9,10);ctx.lineTo(0,-34);ctx.lineTo(9,10);ctx.closePath();ctx.fillStyle='#b78b52';ctx.fill();ctx.strokeStyle='#4d3418';ctx.lineWidth=2;ctx.stroke();
      line(ctx,-13,10,13,10,'#4d3418',3);
      return true;
  }

  function slashLineDraw(q,f){
    const ctx=q.ctx,t=q.t,ink=q.ink,reduced=q.reduced;const len=f.len,w=f.w;
        ctx.fillStyle=ink(.08);ctx.fillRect(0,-w/2,len,w);
        const slant=0;
        line(ctx,0,slant,len,-slant,ink(.16),w*.6*(1-t.progress));
        line(ctx,0,slant,len,-slant,ink(.9),Math.max(2,w*.06*(1-t.progress)));
        if(!reduced)for(let i=1;i<=4;i++){
          const x=len*i/5;line(ctx,x-10,-w*.25*(1-t.progress),x+10,w*.25*(1-t.progress),ink(.4),2);
        }
  }

  function coneSweepDraw(q,f){
    const ctx=q.ctx,z=q.z,t=q.t,ink=q.ink,reduced=q.reduced;const len=f.len,half=f.half;
        const head=reduced?half:-half+(z.spread||1.2)*clamp(t.active/180),tail=Math.max(-half,head-.65);
        ctx.beginPath();ctx.moveTo(0,0);ctx.arc(0,0,len,-half,half);ctx.closePath();ctx.fillStyle=ink(.05);ctx.fill();
        ctx.beginPath();ctx.arc(0,0,len,tail,head);ctx.arc(0,0,len*.62,head,tail,true);ctx.closePath();ctx.fillStyle=ink(.38);ctx.fill();
        arc(ctx,len*.96,tail,head,ink(.95),3);
  }

  function dragonBreathCone(q,f){
    const ctx=q.ctx,t=q.t;const len=f.len,half=f.half;
        ctx.save();ctx.beginPath();ctx.moveTo(0,0);ctx.arc(0,0,len,-half,half);ctx.closePath();ctx.clip();
        const painted=q.paintFx?.(ctx,'art423',len/2,0,len,t.active,{height:len*Math.sin(half)*2,reduced:q.reduced});
        ctx.restore();
        if(painted)return;
        const reach=len*clamp(t.active/(q.z.every||160));
        ctx.beginPath();ctx.moveTo(0,0);ctx.arc(0,0,reach,-half,half);ctx.closePath();ctx.fillStyle='rgba(255,115,45,.26)';ctx.fill();
        ctx.beginPath();ctx.moveTo(0,0);ctx.arc(0,0,reach*.72,-half*.65,half*.65);ctx.closePath();ctx.fillStyle='rgba(255,215,115,.35)';ctx.fill();
        arc(ctx,reach,-half,half,'rgba(255,180,95,.85)',2.5);
  }

  function emberFieldCircle(q){
    const ctx=q.ctx,z=q.z,t=q.t,r=q.r,ink=q.ink,reduced=q.reduced;
    // Opening burst, then a burning floor that fades out over its last 300 ms.
    if(t.active<360)ringBurstDraw(q,{art:'emberBloom',rayW:4});
    const fade=Number.isFinite(z.left)?clamp(z.left/300):1;
    ctx.save();ctx.globalAlpha*=fade;
    groundDisk(ctx,r,'rgba(255,104,40,.12)',ink(.5));
    if(!q.paintFx?.(ctx,'art703',0,0,r*2*(48/43),t.active,{reduced,alpha:.95})){
      const count=reduced?6:16;
      for(let i=0;i<count;i++){
        const a=i*2.39996,d=r*Math.sqrt((i+.5)/count)*.9;
        const phase=reduced?.5:((t.active+i*97)%700)/700;
        const x=Math.cos(a)*d,y=Math.sin(a)*d-phase*20,size=5-phase*3;
        ctx.save();ctx.globalAlpha*=Math.sin(Math.PI*phase);
        ctx.fillStyle=i%3?'rgba(255,150,60,.9)':'rgba(255,224,130,.95)';
        ctx.fillRect(Math.round(x-size/2),Math.round(y-size/2),Math.ceil(size),Math.ceil(size));
        ctx.restore();
      }
    }
    ctx.restore();
  }

  function ringBurstDraw(q,o){
    const ctx=q.ctx,z=q.z,t=q.t,r=q.r,ink=q.ink,reduced=q.reduced,paintFx=q.paintFx;o=o||{};
      // Arrival bursts, execution, embers, well detonation and general blast rings.
      const expand=reduced||o.instant?1:clamp(t.active/180);
      if(o.rainbow){
        const hue=reduced?40:Math.round((t.active*.6)%360);
        arc(ctx,r*expand,0,TAU,`hsla(${hue},95%,68%,.85)`,3.5);
      }else{
        arc(ctx,r*expand,0,TAU,ink(.7),3);
      }
      const painted=o.art&&paintFx?.(ctx,o.art,0,0,r*2,t.active,{left:z.left,reduced});
      if(!painted&&o.cross){
        line(ctx,-r*.65,-r*.65,r*.65,r*.65,ink(.9),5*(1-t.progress)+1);
        line(ctx,-r*.65,r*.65,r*.65,-r*.65,ink(.9),5*(1-t.progress)+1);
      }else if(!painted)for(let i=0;i<8;i++){
        ctx.save();ctx.rotate(i*TAU/8);
        line(ctx,r*.3*expand,0,r*.85*expand,0,ink(.7),o.rayW||2);ctx.restore();
      }
  }

  function phoenixLine(q,f){
    const ctx=q.ctx,t=q.t,ink=q.ink,reduced=q.reduced,paintFx=q.paintFx,paintArt=q.paintArt;const len=f.len,w=f.w;
        const reach=reduced?len:len*clamp((t.active+80)/220);
        ctx.beginPath();ctx.moveTo(0,0);ctx.quadraticCurveTo(reach*.5,-w*.5,reach,0);ctx.quadraticCurveTo(reach*.5,w*.5,0,0);ctx.fillStyle=ink(.3);ctx.fill();
        for(let i=-1;i<=1;i++)line(ctx,Math.max(0,reach-len*.55),i*w*.15,reach-8,0,ink(i===0?.95:.5),i===0?5:2);
        if(!paintFx?.(ctx,'phoenixFlight',Math.max(0,reach-22),0,Math.min(w,76),t.active,{angle:Math.PI/2,reduced}))
          paintArt?.(ctx,'phoenix',Math.max(0,reach-22),0,Math.min(w,54),Math.PI/2,.9);
  }

  function crossScarLine(q,f){
    const ctx=q.ctx,z=q.z,t=q.t,ink=q.ink;const len=f.len,w=f.w,fade=f.fade;
        // Per-stroke seed from the zone id keeps the brushed shape stable across snapshots.
        let h=0;{const sid=String(z.id||'');for(let i=0;i<sid.length;i++)h=(h*31+sid.charCodeAt(i))>>>0;}
        const rnd=k=>((Math.sin(h*.0137+k*12.9898)*43758.5453)%1+1)%1;
        const peak=len*(.3+.35*rnd(1)),bow=w*(rnd(2)-.5)*.5,top=w*(.22+.18*rnd(3)),bot=w*(.18+.18*rnd(4));
        const progress=q.reduced||!z.scarSweep?1:clamp(t.active/z.scarSweep);
        if(progress<=0)return;
        const draw=len*progress*progress*(3-2*progress);
        const scarFade=q.L.linger?(.4+.6*Math.max(0,1-t.active/250))*clamp(z.left/500):fade;
        ctx.save();ctx.beginPath();ctx.rect(z.scarReverse?len-draw:0,-w/2,draw,w);ctx.clip();
        ctx.fillStyle=ink(.16*scarFade);ctx.fillRect(0,-w/2,len,w);
        ctx.beginPath();ctx.moveTo(0,0);ctx.quadraticCurveTo(peak*.6,-top*.9+bow,peak,-top+bow);ctx.quadraticCurveTo(len*.8,-top*.35+bow*.5,len,bow*.3);
        ctx.quadraticCurveTo(len*.75,bot*.4+bow*.5,peak,bot+bow);ctx.quadraticCurveTo(peak*.5,bot*.8,0,0);ctx.closePath();
        ctx.fillStyle=ink(.35*scarFade);ctx.fill();
        ctx.beginPath();ctx.moveTo(0,0);ctx.quadraticCurveTo(peak,bow*.8,len,bow*.3);
        ctx.strokeStyle=cutEdge(q,q.L.linger?.95*scarFade:.95);
        ctx.lineWidth=Math.max(1.5,(3+6*rnd(5))*scarFade);ctx.lineCap='round';ctx.stroke();
        const sx=len*(.15+.3*rnd(6)),sl=len*(.2+.25*rnd(7));
        line(ctx,sx,-top*.45+bow*.6,sx+sl,top*.15+bow*.6,ink(.75*scarFade),1+1.5*rnd(8));
        ctx.restore();
  }

  function twinCrossCircle(q){
    const ctx=q.ctx,z=q.z,t=q.t,ink=q.ink,r=q.r,len=r*2,w=r*(100/240);
    let baseH=0;{const sid=String(z.id||'');for(let i=0;i<sid.length;i++)baseH=(baseH*31+sid.charCodeAt(i))>>>0;}
    const scarFade=(.5+.5*Math.max(0,1-t.active/280))*clamp(z.left/240);
    if(scarFade<=0)return;
    const sweepMs=260,bladeHoldEnd=430,bladeFadeEnd=620;
    const bladeL=Math.max(150,Math.min(260,r*1.05)),bladeW=Math.max(26,bladeL*.17);
    const bladePose=(age,side)=>{
      const p=q.reduced?.5:clamp(age/sweepMs);
      const s=p*p*(3-2*p);
      const cx=r*(-.55+.9*s);
      const cy=side*(36*(1-s)-12*s);
      const tilt=side*(-.38*(1-s)+.1*s);
      return {cx,cy,tilt};
    };
    const drawBladeAt=(pose,alpha)=>{
      if(alpha<=.02)return;
      ctx.save();
      ctx.globalAlpha*=alpha;
      ctx.translate(pose.cx,pose.cy);
      ctx.rotate(Math.PI/2+pose.tilt);
      ctx.translate(0,bladeL/2);
      if(!q.paintBlade?.(ctx,bladeW,bladeL)&&!q.paintArt?.(ctx,'sabre',0,-bladeL/2,bladeW,0,1,0,1,bladeL)){
        sword(ctx,0,0,0,bladeL,q.skinCut?cutEdge(q,.95):ink(.95));
      }
      ctx.restore();
    };
    const angles=[-Math.PI/4,Math.PI/4];
    // 1. Cross-scar slashes revealing behind the crossing blades.
    for(let i=0;i<2;i++){
      const armAge=t.active-i*25;
      const scarP=q.reduced?1:clamp((armAge-15)/230);
      if(scarP<=0)continue;
      const draw=len*scarP*scarP*(3-2*scarP);
      const h=(baseH+i*2654435761)>>>0;
      const rnd=k=>((Math.sin(h*.0137+k*12.9898)*43758.5453)%1+1)%1;
      const peak=len*(.35+.3*rnd(1)),bow=w*(rnd(2)-.5)*.38,top=w*(.24+.16*rnd(3)),bot=w*(.2+.16*rnd(4));
      ctx.save();
      ctx.rotate(angles[i]);
      ctx.translate(-r,0);
      ctx.beginPath();ctx.rect(0,-w/2,draw,w);ctx.clip();
      ctx.fillStyle=ink(.15*scarFade);ctx.fillRect(0,-w/2,len,w);
      ctx.beginPath();ctx.moveTo(0,0);ctx.quadraticCurveTo(peak*.6,-top*.9+bow,peak,-top+bow);ctx.quadraticCurveTo(len*.8,-top*.35+bow*.5,len,bow*.3);
      ctx.quadraticCurveTo(len*.75,bot*.4+bow*.5,peak,bot+bow);ctx.quadraticCurveTo(peak*.5,bot*.8,0,0);ctx.closePath();
      ctx.fillStyle=ink(.38*scarFade);ctx.fill();
      ctx.beginPath();ctx.moveTo(0,0);ctx.quadraticCurveTo(peak,bow*.8,len,bow*.3);
      ctx.strokeStyle=cutEdge(q,.95*scarFade);
      ctx.lineWidth=Math.max(2,(4+5*rnd(5))*scarFade);ctx.lineCap='round';ctx.stroke();
      const sx=len*(.18+.28*rnd(6)),sl=len*(.22+.24*rnd(7));
      line(ctx,sx,-top*.45+bow*.6,sx+sl,top*.15+bow*.6,ink(.78*scarFade),1.2+1.5*rnd(8));
      ctx.restore();
    }
    // 2. Two equipped swords visibly scissoring & crossing over the scars.
    if(!q.reduced&&t.active<bladeFadeEnd){
      const bladeAlpha=t.active<bladeHoldEnd?(.98-.18*clamp((t.active-sweepMs)/(bladeHoldEnd-sweepMs))):clamp(1-(t.active-bladeHoldEnd)/(bladeFadeEnd-bladeHoldEnd));
      for(let i=0;i<2;i++){
        const armAge=t.active-i*25;
        if(armAge<0)continue;
        const side=i===0?-1:1;
        ctx.save();
        ctx.rotate(angles[i]);
        if(armAge<sweepMs+40){
          for(let g=3;g>=1;g--){
            const ga=armAge-g*26;
            if(ga>=0)drawBladeAt(bladePose(ga,side),bladeAlpha*(.42-g*.1));
          }
        }
        drawBladeAt(bladePose(armAge,side),bladeAlpha);
        ctx.restore();
      }
    }
    // 3. Center clash flash when the two blades cross at (0, 0).
    if(!q.reduced&&t.active>=70&&t.active<=340){
      const fp=clamp((t.active-70)/270),fa=Math.sin(fp*Math.PI);
      const rx=r*(.24+.16*fp),ry=rx*.85;
      iaidoStar(ctx,0,0,rx,ry,cutEdge(q,.95*fa));
      arc(ctx,r*(.08+.18*fp),0,TAU,cutEdge(q,.65*fa),Math.max(1.5,4*(1-fp)));
    }
  }

  function needleLine(q,f,mark){
    const ctx=q.ctx,t=q.t,ink=q.ink,reduced=q.reduced,paintFx=q.paintFx;const len=f.len,travel=f.travel;
        line(ctx,Math.max(0,travel-100),0,travel,0,ink(.4),3);
        const bladeLength=Math.min(65,len*.2);
        if(!mark||!paintFx?.(ctx,'markArrow',travel-bladeLength/2,0,bladeLength,t.active,{reduced,angle:Math.PI/2})){
          sword(ctx,Math.max(0,travel-bladeLength),0,Math.PI/2,bladeLength,q.skinCut?cutEdge(q,.95):ink(.95));
        }
  }

  function turretLine(q,f){
    const ctx=q.ctx,t=q.t,ink=q.ink,reduced=q.reduced;const len=f.len,w=f.w;
        const head=reduced?len*.7:len*clamp(t.active/180);
        ctx.fillStyle=ink(.14);ctx.fillRect(0,-w/2,len,w);
        line(ctx,0,0,head,0,'rgba(235,255,255,.85)',4);
        for(let i=3;i>=1;i--){
          const px=Math.max(0,head-i*34);
          if(px>0)blade(q,px,44,.45*(1-i/4));
        }
        blade(q,head,54,1);
  }

  function laserLine(q,f){
    const ctx=q.ctx;const len=f.len,w=f.w,fade=f.fade;
        line(ctx,0,0,len,0,'rgba(255,48,92,.32)',Math.max(6,w*.68*fade));
        line(ctx,0,0,len,0,'rgba(255,88,128,.88)',Math.max(3,w*.26*fade));
        line(ctx,0,0,len,0,'rgba(255,248,250,.96)',Math.max(1.5,w*.1*fade));
        ctx.beginPath();ctx.arc(0,0,Math.max(3,w*.32*fade),0,TAU);ctx.fillStyle='rgba(255,245,248,.96)';ctx.fill();
  }

  function discoLine(q,f){
    const ctx=q.ctx,z=q.z,t=q.t;const len=f.len,w=f.w;
        const p=clamp((t.active||0)/250),env=Math.sin(p*Math.PI);
        if(env<=.01)return;
        const hue=Math.round((((z.angle||0)*57)%360+360)%360);
        line(ctx,0,0,len,0,`hsla(${hue},82%,32%,${.48*env})`,Math.max(6,w*.44));
        line(ctx,0,0,len,0,`rgba(255,255,255,${.85*env})`,Math.max(1.5,w*.1));
  }

  function waveLine(q,f){
    const ctx=q.ctx,t=q.t,ink=q.ink,reduced=q.reduced;const len=f.len,w=f.w,fade=f.fade;
        const head=reduced?len*.65:len*clamp(t.active/210);
        ctx.fillStyle=ink(.08*fade);ctx.fillRect(0,-w/2,len,w);
        for(let i=0;i<3;i++){
          const px=Math.max(12,head-i*38);
          ctx.beginPath();ctx.arc(px-w*.4,0,w*.55,-Math.PI*.38,Math.PI*.38);
          ctx.strokeStyle=ink((.85-i*.22)*fade);ctx.lineWidth=3-i*.6;ctx.stroke();
        }
  }

  function travelingWave(q){
    const {ctx,z,ink}=q,w=z.width||80;
    ctx.save();
    ctx.rotate(z.angle||0);
    ctx.beginPath();
    ctx.moveTo(-24,-w/2);
    ctx.quadraticCurveTo(24,0,-24,w/2);
    ctx.quadraticCurveTo(-10,0,-24,-w/2);
    ctx.fillStyle=ink(.45);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-21,-w/2+2);
    ctx.quadraticCurveTo(22,0,-21,w/2-2);
    ctx.lineWidth=3;
    ctx.strokeStyle='#e9faff';
    ctx.stroke();
    ctx.restore();
    return true;
  }

  function dashFlameLine(q,f){
    const ctx=q.ctx,t=q.t,reduced=q.reduced,paintFx=q.paintFx;const len=f.len,w=f.w;
        ctx.fillStyle='rgba(255,130,55,.16)';ctx.fillRect(0,-w/2,len,w);
        for(let i=0;i<5;i++){
          const px=len*(i+.5)/5;
          ctx.save();ctx.translate(px,0);flames(ctx,w*.7,w*.65,t.active+i*90,reduced,paintFx);ctx.restore();
        }
  }

  function spaceLine(q,f,rift){
    const ctx=q.ctx,z=q.z,t=q.t,ink=q.ink,reduced=q.reduced,paintFx=q.paintFx;const len=f.len,w=f.w,fade=f.fade;
        ctx.fillStyle=ink(.22*fade);ctx.fillRect(0,-w/2,len,w);
        const drawn=z.look==='turretWarp'
          ?paintFx?.(ctx,'art378',len/2,0,len,t.active,{left:z.left,reduced})
          :rift?paintFx?.(ctx,'spaceRiftSlash',len/2,0,Math.min(len,w*3),t.active,{left:z.left,reduced})
            :z.look==='voidSlash'?paintFx?.(ctx,'art403',len/2,0,len,t.active,{height:w,left:z.left,reduced}):false;
        if(!drawn){
          line(ctx,0,0,len,0,'rgba(240,250,255,.95)',Math.max(2,w*.2*fade));
          line(ctx,len*.15,-w*.28,len*.85,w*.28,ink(.7*fade),1.5);
        }
  }

  function clockHandsLine(q,f){
    const ctx=q.ctx,ink=q.ink;const len=f.len,w=f.w,fade=f.fade;
        line(ctx,0,0,len,0,ink(.85*fade),Math.max(3,w*.18));
        for(let i=1;i<=4;i++){const px=len*i/5;line(ctx,px,-w*.22,px,w*.22,ink(.65*fade),1.5);}
  }

  function ghostFleet(q){
    if(q.warning)return standard(q);
    const {ctx,z,t,ink,reduced,paintFx}=q,w=z.width,size=w*4/3;
    ctx.rotate(z.angle);
    if(!paintFx?.(ctx,'ghostFleet',-size*7/16,0,size,t.active,{reduced})){
      ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(-w,-w/2);ctx.lineTo(-w,w/2);ctx.closePath();
      ctx.fillStyle=ink(.55);ctx.fill();
    }
    line(ctx,-2,-w/2,-2,w/2,ink(.55),3);
    return true;
  }

  function elasticBlade(q){
    const {ctx,z,t,ink,paintBlade,paintFx,reduced}=q;
    const angle=z.angle||0;
    if(z.armIn<=0&&paintFx?.(ctx,'art461',Math.cos(angle)*z.length/2,Math.sin(angle)*z.length/2,z.length,t.active,
      {angle:z.angle,height:Math.max(10,z.width*.7),left:z.left,reduced}))return true;
    const length=z.length*clamp(Math.min(t.active/z.every,z.left/(t.duration-z.every)));
    if(length<=0)return true;
    ctx.rotate(z.angle+Math.PI/2);
    if(!paintBlade?.(ctx,z.width,length))sword(ctx,0,0,0,length,ink(.9));
    return true;
  }

  // Paints with the canvas state saved and restored around it. Effects draw at
  // full screen resolution; there is no pixel-grid rasterization step.
  function isolated(ctx,paint){
    ctx.save();
    try{paint(ctx);}finally{ctx.restore();}
  }

  function groundDisk(ctx,r,fill,edge){
    if(!(r>0))return;
    isolated(ctx,pixels=>{
      pixels.beginPath();pixels.arc(0,0,r,0,TAU);
      pixels.fillStyle=fill;pixels.fill();
      pixels.strokeStyle=edge;pixels.lineWidth=3;pixels.stroke();
    });
  }

  function isolatedShape(drawShape){
    return function(q,frame){isolated(q.ctx,()=>drawShape(q,frame));};
  }

  function cutEdge(q,alpha){
    return `rgba(${q.skinCut?.edge||'240,255,255'},${alpha})`;
  }

  function iaidoStar(ctx,x,y,rx,ry,color){
    if(!(rx>0&&ry>0))return;
    const tx=Math.max(1,ry*.24),ty=Math.max(1,rx*.18);
    ctx.fillStyle=color;
    ctx.beginPath();ctx.moveTo(x-rx,y);ctx.lineTo(x,y+tx);ctx.lineTo(x+rx,y);ctx.lineTo(x,y-tx);ctx.closePath();ctx.fill();
    ctx.beginPath();ctx.moveTo(x,y-ry);ctx.lineTo(x+ty,y);ctx.lineTo(x,y+ry);ctx.lineTo(x-ty,y);ctx.closePath();ctx.fill();
  }

  function iaidoNeedle(ctx,x0,x1,halfH,color){
    const span=x1-x0;
    if(!(span>0&&halfH>0))return;
    const mx=(x0+x1)/2;
    ctx.fillStyle=color;
    ctx.beginPath();
    ctx.moveTo(x0,0);
    ctx.quadraticCurveTo(mx,-halfH*2,x1,0);
    ctx.quadraticCurveTo(mx,halfH*2,x0,0);
    ctx.closePath();
    ctx.fill();
  }

  const IAIDO_SPARKS=[[0.14,-1,0.7,1.1],[0.27,1,1.0,0.85],[0.41,-1,0.9,1.25],[0.53,1,1.1,0.95],[0.66,-1,0.85,1.15],[0.78,1,0.95,0.8],[0.89,-1,0.65,1.0]];

  function iaidoRand(seed){
    let h=2166136261>>>0;
    const s=String(seed||'iaido');
    for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)>>>0;}
    return function(){
      h=(h+0x6d2b79f5)>>>0;
      let t=Math.imul(h^(h>>>15),1|h);
      t=(t+Math.imul(t^(t>>>7),61|t))^t;
      return ((t^(t>>>14))>>>0)/4294967296;
    };
  }

  function iaidoConcaveStar(ctx,cx,cy,rx,ry,q,fade,flash){
    if(!(rx>0&&ry>0))return;
    const rnd=iaidoRand(q.z?.id||Math.round((q.z?.angle||0)*100));
    const rr=(a,b)=>a+(b-a)*rnd();
    const pts=[
      [rr(1.02,1.2),0],
      [0,rr(.82,1.02)],
      [-rr(.82,1.0),0],
      [0,-rr(.82,1.02)]
    ];
    const armRatio=rr(.15,.18);
    const trace=(sx,sy)=>{
      const arm=Math.min(sx,sy)*armRatio;
      ctx.beginPath();
      ctx.moveTo(pts[0][0]*sx,pts[0][1]*sy);
      ctx.lineTo(arm,arm);
      ctx.lineTo(pts[1][0]*sx,pts[1][1]*sy);
      ctx.lineTo(-arm,arm);
      ctx.lineTo(pts[2][0]*sx,pts[2][1]*sy);
      ctx.lineTo(-arm,-arm);
      ctx.lineTo(pts[3][0]*sx,pts[3][1]*sy);
      ctx.lineTo(arm,-arm);
      ctx.closePath();
    };
    const white=a=>`rgba(255,255,255,${a})`;
    const layers=q.reduced
      ?[[1.0,9,white((.55+.15*flash)*fade),white(0)],
        [.46,1.5,white((.92+.08*flash)*fade),white(0)]]
      :[[1.08,14,white((.48+.15*flash)*fade),white(0)],
        [.86,7,white((.66+.18*flash)*fade),white(0)],
        [.64,2.5,white((.78+.2*flash)*fade),white(.12*fade)],
        [.38,1,white((.96+.04*flash)*fade),white(0)]];
    ctx.save();
    ctx.translate(cx,cy);
    ctx.globalCompositeOperation='lighter';
    for(let i=0;i<layers.length;i++){
      const [sc,blur,c0,c1]=layers[i];
      const sx=rx*sc,sy=ry*sc,rad=Math.max(sx,sy)*1.1;
      const g=ctx.createRadialGradient(0,0,0,0,0,rad);
      g.addColorStop(0,c0);
      g.addColorStop(.55,c0);
      g.addColorStop(1,c1);
      ctx.filter=`blur(${blur}px)`;
      trace(sx,sy);
      ctx.fillStyle=g;
      ctx.fill();
    }
    ctx.filter='none';
    ctx.restore();
  }

  function iaidoLine(q,{len,w}){
    const {ctx,t,ink,reduced}=q,p=t.progress,ease=1-Math.pow(1-p,3);
    const fade=Math.pow(1-p,1.3),flash=clamp(1-p*4.2),halfW=w/2;
    const outerSpread=reduced?1:ease;
    const innerSpread=reduced?.36:Math.pow(ease,1.35);
    const outerY=halfW*1.12*outerSpread;
    const split=halfW*.42*innerSpread;
    if(flash>0){
      const fw=Math.max(4,w*(.1+.9*outerSpread)),fh=fw/2;
      const fg=ctx.createLinearGradient(0,-fh,0,fh);
      fg.addColorStop(0,ink(0));
      fg.addColorStop(.26,ink(.36*flash));
      fg.addColorStop(.5,cutEdge(q,.55*flash));
      fg.addColorStop(.74,ink(.36*flash));
      fg.addColorStop(1,ink(0));
      ctx.fillStyle=fg;
      if(capsulePath(ctx,len,fw))ctx.fill();
    }
    // 빛의 막이 중심선에서 위아래 괄호 모양으로 갈라지며 바깥으로 퍼져나간다.
    if(outerY>split+.5){
      for(let dir=-1;dir<=1;dir+=2){
        const cg=ctx.createLinearGradient(0,dir*split,0,dir*outerY);
        cg.addColorStop(0,cutEdge(q,(.42+.42*flash)*fade));
        cg.addColorStop(.28,ink((.52+.22*flash)*fade));
        cg.addColorStop(.72,ink(.18*fade));
        cg.addColorStop(1,ink(0));
        ctx.beginPath();
        ctx.moveTo(0,0);
        ctx.bezierCurveTo(len*.2,dir*outerY,len*.8,dir*outerY,len,0);
        ctx.bezierCurveTo(len*.78,dir*split*1.28,len*.22,dir*split*1.28,0,0);
        ctx.closePath();
        ctx.fillStyle=cg;
        ctx.fill();
      }
    }
    const riftFade=clamp(1-p/.65);
    if(riftFade>0&&split>.5){
      iaidoNeedle(ctx,len*.02,len*.98,Math.max(1.5,split*.62),`rgba(7,12,24,${(.78*riftFade).toFixed(3)})`);
    }
    ctx.lineCap='round';
    for(let dir=-1;dir<=1;dir+=2){
      ctx.beginPath();
      ctx.moveTo(0,0);
      ctx.bezierCurveTo(len*.22,dir*split*1.28,len*.78,dir*split*1.28,len,0);
      ctx.strokeStyle=ink(.78*fade);ctx.lineWidth=Math.max(2,7*fade);ctx.stroke();
      ctx.strokeStyle=cutEdge(q,(.72+.28*flash)*fade);ctx.lineWidth=Math.max(1.2,2.8*(.5+.5*flash)*fade);ctx.stroke();
    }
    const starGrow=reduced?1:.78+.26*ease;
    const starRx=Math.min(len*.46,Math.max(len*.36,w*2.4))*starGrow;
    const starRy=Math.max(w*.48,32)*starGrow*(1-.18*p);
    iaidoConcaveStar(ctx,len*.5,0,starRx,starRy,q,fade,flash);
    if(flash>0){
      iaidoNeedle(ctx,0,len,2.2+4.2*flash,cutEdge(q,.95*flash));
      iaidoStar(ctx,0,0,(14+w*.12)*flash,(9+w*.08)*flash,cutEdge(q,.85*flash));
      iaidoStar(ctx,len,0,(13+w*.11)*flash,(9+w*.08)*flash,cutEdge(q,.85*flash));
    }
    if(!reduced){
      const shardRgb=q.skinCut?.shard;
      for(let i=0;i<IAIDO_SPARKS.length;i++){
        const [rx,dir,sz,spd]=IAIDO_SPARKS[i];
        const x=len*rx+Math.min(28,len*.055)*ease*spd;
        const y=dir*(split+halfW*.58*ease*spd);
        const a=(.88*fade)*(1-.25*p);
        const s=(4+4.5*flash)*sz;
        const col=shardRgb?`rgba(${shardRgb},${a})`:ink(a);
        line(ctx,x-s*3.2,y,x+s*.5,y,ink(.42*a),Math.max(1,s*.28));
        ctx.fillStyle=col;
        ctx.beginPath();
        ctx.moveTo(x+s*2.1,y);ctx.lineTo(x,y+s*.52);ctx.lineTo(x-s*1.5,y);ctx.lineTo(x,y-s*.52);
        ctx.closePath();ctx.fill();
        ctx.fillStyle=cutEdge(q,.7*a);
        ctx.beginPath();
        ctx.moveTo(x+s*1.2,y);ctx.lineTo(x,y+s*.24);ctx.lineTo(x-s*.7,y);ctx.lineTo(x,y-s*.24);
        ctx.closePath();ctx.fill();
      }
    }
  }

  function crescentCone(q){
    const ctx=q.ctx,z=q.z,t=q.t,ink=q.ink,reduced=q.reduced,paintFx=q.paintFx;
      // A blade arc swept across the real hit cone: the bright head travels
      // from one edge to the other in 0.2s, leaving a thinning crescent behind.
      ctx.rotate(z.angle||0);
      const reach=z.length||220,half=(z.spread||1.9)/2,sweep=reduced?1:clamp(t.active/200);
      const head=-half+2*half*sweep,tail=Math.max(-half,head-1.5);
      const outer=reach,inner=reach*.62;
      const steps=10;
      for(let i=0;i<steps;i++){
        const a0=tail+(head-tail)*i/steps,a1=tail+(head-tail)*(i+1)/steps,k=(i+1)/steps;
        const thick=inner+(outer-inner)*(1-.55*k);
        ctx.beginPath();ctx.arc(0,0,outer,a0,a1);ctx.arc(0,0,thick,a1,a0,true);ctx.closePath();
        ctx.fillStyle=ink(.12+.38*k);ctx.fill();
      }
      arc(ctx,outer-2,tail,head,'rgba(225,255,255,.95)',3);
      arc(ctx,outer*.86,tail+(head-tail)*.4,head,ink(.6),1.5);
      const hx=Math.cos(head)*outer,hy=Math.sin(head)*outer;
      paintFx?.(ctx,'crescentAnimation',hx*.87,hy*.87,reach*.62,t.active,
        {angle:head+Math.PI/2,reduced,alpha:.85});
      ctx.beginPath();ctx.arc(hx,hy,5,0,TAU);ctx.fillStyle='rgba(240,255,255,.95)';ctx.fill();
      return;
  }

  function iaidoCircleBurst(q){
    const ctx=q.ctx,t=q.t,r=q.r,ink=q.ink,reduced=q.reduced;
      const p=t.progress,ease=1-Math.pow(1-p,3),fade=Math.pow(1-p,1.3),flash=Math.max(0,1-p*4.2);
      if(flash>0){
        const fg=ctx.createRadialGradient(0,0,0,0,0,r);
        fg.addColorStop(0,cutEdge(q,.48*flash));
        fg.addColorStop(.7,ink(.34*flash));
        fg.addColorStop(1,ink(0));
        ctx.fillStyle=fg;ctx.beginPath();ctx.arc(0,0,r,0,TAU);ctx.fill();
      }
      const split=(reduced?.06:.18)*r*ease;
      const riftFade=clamp(1-p/.6);
      if(riftFade>0)arc(ctx,r,0,TAU,`rgba(7,12,24,${(.7*riftFade).toFixed(3)})`,Math.max(2,split*.85));
      arc(ctx,r+split,0,TAU,ink(.62*fade),Math.max(2,14*fade));
      arc(ctx,r+split,0,TAU,cutEdge(q,.72*fade),Math.max(1.2,2.8*fade));
      arc(ctx,Math.max(0,r-split),0,TAU,ink(.5*fade),Math.max(2,10*fade));
      arc(ctx,Math.max(0,r-split),0,TAU,cutEdge(q,.65*fade),Math.max(1.2,2.4*fade));
      if(flash>0)arc(ctx,r,0,TAU,cutEdge(q,.95*flash),Math.max(2,6*flash));
      return;
  }

  function sawCircle(q){
    const ctx=q.ctx,t=q.t,r=q.r,ink=q.ink,reduced=q.reduced,paintFx=q.paintFx;
      ctx.rotate(reduced?0:t.active/85);
      // 01-saw-throw.png(64x64)의 축 구멍·허브 중심이 (32.5, 32.5)라 0.5px 보정해 회전축을 맞춘다.
      const size=r*64/27,off=-size*0.5/64;
      if(!paintFx?.(ctx,'playerSaw',off,off,size,t.active,{reduced})){
      ctx.beginPath();for(let i=0;i<32;i++){
        const a=i*TAU/32,rr=r*(i%2?.72:.96),x=Math.cos(a)*rr,y=Math.sin(a)*rr;
        if(i===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);
      }ctx.closePath();ctx.fillStyle=ink(.18);ctx.fill();ctx.strokeStyle=ink(.85);ctx.lineWidth=2;ctx.stroke();
      arc(ctx,r*.38,0,TAU,ink(.7),3);line(ctx,-r*.24,0,r*.24,0,ink(.6),2);}
  }

  function bladeRainCircle(q){
    const ctx=q.ctx,t=q.t,r=q.r,ink=q.ink,reduced=q.reduced,paintArt=q.paintArt;
      arc(ctx,r,0,TAU,ink(.25),1);
      // Each impact has a fixed location and phase, so network snapshots
      // don't shuffle the rain or restart every sword's fall.
      for(let i=0;i<(reduced?5:11);i++){
        const a=i*2.39996,d=r*Math.sqrt((i+.5)/11)*.85,x=Math.cos(a)*d,y=Math.sin(a)*d;
        const phase=reduced?.8:((t.active+i*71)%500)/500,drop=(1-phase)*75;
        ctx.save();ctx.globalAlpha*=Math.sin(Math.PI*phase);
        if(!paintArt?.(ctx,'sabre',x,y-drop,14,Math.PI,.9,0,1,38))sword(ctx,x,y-drop,Math.PI,38,ink(.9));
        ctx.translate(x,y);ctx.scale(1,.35);arc(ctx,5+phase*13,0,TAU,ink(.5),2);ctx.restore();
      }
  }

  function wellCircle(q){
    const ctx=q.ctx,t=q.t,r=q.r,ink=q.ink,reduced=q.reduced,paintFx=q.paintFx;
      // The well pulls across its whole radius, so the art spans it too, but
      // stays see-through: a faint lens, a thin range rim, and a large swirl
      // at low opacity instead of a solid purple core.
      const spin=reduced?0:t.active/1400;
      [[1,.035],[.72,.03],[.45,.035]].forEach(function(ka){ctx.fillStyle=ink(ka[1]);ctx.beginPath();ctx.arc(0,0,r*ka[0],0,TAU);ctx.fill();});
      arc(ctx,r,0,TAU,ink(.3),1.5);
      for(let i=0;i<3;i++){
        const phase=reduced?(i+1)/4:((t.active/950+i/3)%1),rr=r*(1-phase*.85),a0=i*2+spin*2.6;
        arc(ctx,rr,a0,a0+Math.PI*1.25,ink(.08+phase*.22),2);
      }
      // Additive blend drops the sprite's dark outline and leaves a neon glow.
      ctx.save();ctx.rotate(spin);ctx.globalAlpha*=.42;ctx.globalCompositeOperation='lighter';
      const swirl=paintFx?.(ctx,'gravityCore',0,0,r*1.8,t.active,{reduced});
      ctx.restore();
      if(!swirl)arc(ctx,r*.12,0,TAU,ink(.5),3);
      if(!reduced)for(let i=0;i<12;i++){
        const a=i*TAU/12+spin*.5,phase=(t.active/700+i*.17)%1,d=r*(1-phase*.9);
        line(ctx,Math.cos(a)*(d+10),Math.sin(a)*(d+10),Math.cos(a)*d,Math.sin(a)*d,ink(.18+.25*(1-phase)),2);
      }
  }

  function sanctuaryCircle(q){
    if(q.paintFx?.(q.ctx,'art696',0,0,q.r*2*(48/43),q.t.active,{reduced:q.reduced,alpha:.92})){
      arc(q.ctx,q.r,0,TAU,'rgba(105,232,160,.45)',1.5);
      return;
    }
    isolated(q.ctx,ctx=>sanctuaryGlyphs(ctx,q.r,q.reduced?0:q.t.active/11000));
  }

  function sanctuaryGlyphs(ctx,r,spin){
      const green=a=>`rgba(105,232,160,${a})`;
      arc(ctx,r,0,TAU,green(.55),2);arc(ctx,r*.9,0,TAU,green(.3),1);
      ctx.save();ctx.rotate(spin);
      for(let triangle=0;triangle<2;triangle++){
        ctx.beginPath();
        for(let i=0;i<3;i++){
          const a=-Math.PI/2+triangle*Math.PI+i*TAU/3;
          const x=Math.cos(a)*r*.73,y=Math.sin(a)*r*.73;
          if(i===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);
        }
        ctx.closePath();ctx.strokeStyle=green(.4);ctx.lineWidth=2;ctx.stroke();
      }
      for(let i=0;i<12;i++){
        ctx.save();ctx.rotate(i*TAU/12);
        line(ctx,r*.78,-6,r*.84,0,green(.7),2);line(ctx,r*.84,0,r*.78,6,green(.7),2);
        if(i%2===0)line(ctx,r*.8,-8,r*.8,8,green(.6),1.5);
        ctx.restore();
      }
      ctx.restore();
      for(let i=0;i<4;i++){
        const a=i*TAU/4+Math.PI/4;
        line(ctx,Math.cos(a)*r*.13,Math.sin(a)*r*.13,Math.cos(a)*r*.33,Math.sin(a)*r*.33,green(.7),3);
      }
  }

  function gardenCircle(q,banner){
    const {ctx,t,r,ink,reduced,paintFx}=q;
    groundDisk(ctx,r,ink(.065),ink(.55));
    if(banner){
      if(!paintFx?.(ctx,'warBannerWave',0,-22,76,t.active,{reduced})){
        isolated(ctx,pixels=>{
          line(pixels,0,14,0,-45,ink(.95),4);
          pixels.beginPath();pixels.moveTo(0,-45);pixels.lineTo(35,-35);pixels.lineTo(0,-23);
          pixels.closePath();pixels.fillStyle=ink(.65);pixels.fill();
        });
      }
      return;
    }
    if(paintFx?.(ctx,'art697',0,0,r*2*(48/43),t.active,{reduced,alpha:.92}))return;
    const spin=reduced?0:t.active/4000;
    isolated(ctx,pixels=>{
      for(let i=0;i<12;i++){
        const a=i*TAU/12;
        line(pixels,Math.cos(a)*r*.88,Math.sin(a)*r*.88,Math.cos(a)*r*.96,Math.sin(a)*r*.96,ink(.65),3);
      }
      line(pixels,0,0,Math.cos(spin)*r*.48,Math.sin(spin)*r*.48,ink(.5),3);
      line(pixels,0,0,Math.sin(spin)*r*.26,-Math.cos(spin)*r*.26,ink(.65),4);
    });
  }

  function mirrorShieldCircle(q,concave){
    const ctx=q.ctx,t=q.t,r=q.r,reduced=q.reduced,paintFx=q.paintFx;
      const turn=reduced?0:t.active/900;
      if(concave){
        const rotation=turn*.55;
        arc(ctx,r,0,TAU,'rgba(190,231,255,.54)',1.5);
        for(let i=0;i<6;i++){
          const a=i*TAU/6+rotation;
          if(!paintFx?.(ctx,'concaveMirror',Math.cos(a)*r*.94,Math.sin(a)*r*.94,r*.5,0,{angle:a+Math.PI/2}))
            arc(ctx,r*.95,a-.16,a+.16,'rgba(207,241,255,.9)',4);
        }
      }else{
        arc(ctx,r,0,TAU,'rgba(160,220,255,.3)',7);
        arc(ctx,r,0,TAU,'rgba(225,245,255,.9)',2);
        for(let i=0;i<4;i++){const a=i*TAU/4+turn;arc(ctx,r*.9,a-.22,a+.22,'rgba(195,235,255,.95)',5);}
      }
  }

  function mirrorGuardShards(q){
    const ctx=q.ctx,z=q.z,r=q.r,paintFx=q.paintFx;
    const count=Math.max(0,Math.min(16,Math.round(z.charges||0)));
    const age=q.time||0;
    for(let i=0;i<count;i++){
      const a=i*TAU/count+(q.reduced?0:age/1300),x=Math.cos(a)*r*.9,y=Math.sin(a)*r*.9;
      if(!paintFx?.(ctx,'art421',x,y,38,age,{angle:a+Math.PI/2,reduced:q.reduced})){
        ctx.save();ctx.translate(x,y);ctx.rotate(a+Math.PI/2);
        ctx.beginPath();ctx.moveTo(-5,8);ctx.lineTo(0,-10);ctx.lineTo(5,8);ctx.closePath();
        ctx.fillStyle='rgba(215,245,255,.8)';ctx.fill();ctx.strokeStyle='rgba(255,255,255,.9)';ctx.lineWidth=1;ctx.stroke();ctx.restore();
      }
    }
  }

  function frostCircle(q,wave,icicle){
    const ctx=q.ctx,t=q.t,r=q.r,ink=q.ink,reduced=q.reduced;
      if(icicle){
        for(let i=0;i<12;i++){
          ctx.save();ctx.rotate(i*TAU/12);ctx.beginPath();ctx.moveTo(r*.55,-7);ctx.lineTo(r*.98,0);ctx.lineTo(r*.55,7);ctx.closePath();ctx.fillStyle=ink(.8);ctx.fill();ctx.restore();
        }
      }
      const radius=wave?r*(reduced?1:clamp(t.active/190)):r;
      if(q.paintFx?.(ctx,'art704',0,0,radius*2*(48/43),t.active,{reduced,alpha:.92})){
        arc(ctx,radius,0,TAU,ink(.45),2);return;
      }
      arc(ctx,radius,0,TAU,ink(.65),3);
      for(let i=0;i<8;i++){
        ctx.save();ctx.rotate(i*TAU/8);const d=radius*.74;
        line(ctx,d-12,0,d+12,0,ink(.7),2);line(ctx,d-6,-7,d+6,7,ink(.7),2);line(ctx,d-6,7,d+6,-7,ink(.7),2);ctx.restore();
      }
  }

  function lifeAnchorCircle(q){
    const ctx=q.ctx,z=q.z,reduced=q.reduced,paintFx=q.paintFx;
      if(!paintFx?.(ctx,'lifeAnchorAnimation',0,-12,64,z.age,{reduced})){
        paintFx?.(ctx,'lifeAnchor',0,-12,64);
      }
  }

  function bloodSealCircle(q){
    const ctx=q.ctx,r=q.r,ink=q.ink;
      arc(ctx,r*.8,0,TAU,ink(.8),2);ctx.rotate(Math.PI/4);ctx.strokeStyle=ink(.8);ctx.lineWidth=2;ctx.strokeRect(-r*.42,-r*.42,r*.84,r*.84);
  }

  function stormTrailClipRatio(z,t){
    const total=Math.max(1000,t.active+z.left);
    if(t.active<=1000)return 1;
    return clamp(z.left/Math.max(1,total-1000));
  }
  function stormTrailCircle(q){
    const ctx=q.ctx,z=q.z,r=q.r*stormTrailClipRatio(z,q.t),ink=q.ink;
    if(r<=0)return;
    const life=clamp(z.left/600);
    groundDisk(ctx,r,ink(.16*life),ink(.55*life));
  }

  function blinkCircle(q){
    const ctx=q.ctx,z=q.z,t=q.t,r=q.r,ink=q.ink,reduced=q.reduced,paintFx=q.paintFx,ghost=q.ghost;
      // X-D01 folded origin: spatial warp slit + twin orbiting spectral blades + departure ghost.
      const life=clamp(z.left/1000);
      arc(ctx,r,0,TAU,ink(.25),1.5);
      arc(ctx,r,-Math.PI/2,-Math.PI/2+TAU*life,ink(.75),2.5);
      if(!reduced){
        const pulse=t.beat;
        arc(ctx,r*(.35+.65*pulse),0,TAU,ink(.5*(1-pulse)),2);
      }
      // Vertical diamond spatial rift in the center.
      if(!paintFx?.(ctx,'blinkRift',0,0,r*1.5,t.active,{left:z.left,reduced,rift:true})){
      const pinch=reduced?.55:.45+.2*Math.sin(t.active/65);
      ctx.beginPath();ctx.moveTo(0,-r*.56);ctx.lineTo(r*.2*pinch,0);ctx.lineTo(0,r*.56);ctx.lineTo(-r*.2*pinch,0);ctx.closePath();
      ctx.fillStyle='rgba(200,238,255,.34)';ctx.fill();ctx.strokeStyle='rgba(230,250,255,.9)';ctx.lineWidth=2;ctx.stroke();
      }
      if(t.active<350){
        ctx.save();ctx.globalAlpha*=1-t.active/350;
        ghost({mode:'fold',warning:false,progress:t.active/350,reduced});
        ctx.restore();
      }
      const spin=reduced?0:t.active/85;
      for(let i=0;i<2;i++){
        const a=spin+i*Math.PI;
        if(!reduced)crescentRibbon(ctx,r*.42,r*.92,a-1.15,a,false,ink(.22),ink(.75),2);
        sword(ctx,0,0,a+Math.PI/2,r*.92,'rgba(220,248,255,.9)');
      }
      if(!reduced)for(let i=0;i<6;i++){
        const a=i*TAU/6+t.active/260,d=r*(.45+.35*((i%2)+1)/2);
        line(ctx,Math.cos(a)*d,Math.sin(a)*d,Math.cos(a)*(d+6),Math.sin(a)*(d+6),'rgba(225,248,255,.75)',1.5);
      }
  }

  function afterimageCircle(q,second){
    const ctx=q.ctx,t=q.t,r=q.r,ink=q.ink,reduced=q.reduced,ghost=q.ghost;
      const sweep=reduced?1:clamp(t.active/190);
      const span=Math.PI*1.55,startA=second?Math.PI*.6:-Math.PI*.9;
      const headA=second?startA-span*sweep:startA+span*sweep;
      const tailA=second?Math.min(startA,headA+1.25):Math.max(startA,headA-1.25);
      arc(ctx,r*(.45+.55*sweep),0,TAU,ink(second?.8:.65),second?3.5:2.5);
      crescentRibbon(ctx,r*.45,r*.96,tailA,headA,second,ink(.34),second?'rgba(235,230,255,.95)':'rgba(215,255,250,.95)',second?4.5:3.5);
      if(second){
        const gl=1-t.progress;
        line(ctx,-r*.32,-r*.32,r*.32,r*.32,`rgba(235,235,255,${.8*gl})`,3);
        line(ctx,-r*.32,r*.32,r*.32,-r*.32,`rgba(235,235,255,${.8*gl})`,3);
      }
      ctx.save();ctx.globalAlpha*=1-t.progress*.85;
      ghost({mode:second?'echo2':'echo',warning:false,progress:t.progress,sweepAngle:headA+Math.PI/2,second,reduced});
      ctx.restore();
  }

  function decoyCircle(q){
    const ctx=q.ctx,t=q.t,r=q.r,ink=q.ink,reduced=q.reduced;
      // X-D04 hologram prism shatter.
      const expand=reduced?1:clamp(t.active/210);
      arc(ctx,r*expand,0,TAU,ink(.85),3.5);
      arc(ctx,r*.65*expand,0,TAU,'rgba(225,248,255,.75)',2);
      for(let i=0;i<8;i++){
        const a=i*TAU/8+.2,d=r*(.28+.62*expand),s=10*(1-t.progress*.6);
        ctx.save();ctx.translate(Math.cos(a)*d,Math.sin(a)*d);ctx.rotate(a);
        ctx.beginPath();ctx.moveTo(s,0);ctx.lineTo(-s*.6,-s*.55);ctx.lineTo(-s*.6,s*.55);ctx.closePath();
        ctx.fillStyle='rgba(210,245,255,.8)';ctx.fill();ctx.restore();
      }
  }

  function clockSawCircle(q){
    const ctx=q.ctx,t=q.t,r=q.r,ink=q.ink,reduced=q.reduced,paintFx=q.paintFx;
      const spin=reduced?0:t.active/90,size=r*2.14;
      ctx.save();ctx.rotate(spin);
      // 80-clock-saw.png(64x64)의 회전 중심이 (32.0, 32.5)라 y를 0.5px 보정한다.
      const painted=paintFx?.(ctx,'clockSaw',0,-size*0.5/64,size,0);
      ctx.restore();
      if(painted){return;}
      ctx.save();ctx.rotate(spin);
      ctx.beginPath();
      for(let i=0;i<24;i++){
        const a=i*TAU/24,rr=r*(i%2?.76:.98);
        if(i===0)ctx.moveTo(Math.cos(a)*rr,Math.sin(a)*rr);else ctx.lineTo(Math.cos(a)*rr,Math.sin(a)*rr);
      }
      ctx.closePath();ctx.fillStyle=ink(.2);ctx.fill();ctx.strokeStyle=ink(.9);ctx.lineWidth=2;ctx.stroke();
      ctx.restore();
      line(ctx,0,0,Math.cos(spin*.6)*r*.55,Math.sin(spin*.6)*r*.55,ink(.9),2.5);
      line(ctx,0,0,Math.cos(-spin*.2)*r*.35,Math.sin(-spin*.2)*r*.35,ink(.7),3);
  }

  function bladeRingCircle(q,mode){
    const ctx=q.ctx,z=q.z,t=q.t,r=q.r,ink=q.ink,reduced=q.reduced,paintFx=q.paintFx;
    const spin=reduced?0:t.active/140,inner=Math.max(0,r-(z.ring??r*.37));
    const artRadius=mode==='ring'?28:mode==='prison'?44:0;
    if(artRadius){
      const cell=mode==='ring'?64:96,key=mode==='ring'?'bladeRing':'swordWallPrison';
      if(paintFx?.(ctx,key,0,0,r*cell/artRadius,t.active,{reduced})){
        // The artwork marks the outer edge. The server supplies the band width.
        if(z.ring&&inner>0)arc(ctx,inner,0,TAU,ink(.45),1.5);
        return;
      }
    }
    arc(ctx,r,0,TAU,ink(.3),1.5);
    if(mode==='moon'&&paintFx?.(ctx,'moonBlade',0,0,r*2.12,t.active,{reduced}))return;
    if(z.ring){
      ctx.beginPath();ctx.arc(0,0,r,0,TAU);
      if(inner>0){ctx.moveTo(inner,0);ctx.arc(0,0,inner,0,TAU);}
      ctx.fillStyle=ink(.14);ctx.fill('evenodd');
      if(inner>0)arc(ctx,inner,0,TAU,ink(.45),1.5);
    }
    if(mode==='moon'&&!z.ring)arc(ctx,r*.36,0,TAU,ink(.2),1);
    for(let i=0;i<6;i++){
      const a=spin+i*TAU/6,br=z.ring?(inner+r)/2:r*.72;
      sword(ctx,Math.cos(a)*br,Math.sin(a)*br,a+Math.PI/2,36,ink(.88));
    }
  }

  function dimShieldCircle(q,mirror){
    const ctx=q.ctx,t=q.t,r=q.r,ink=q.ink,reduced=q.reduced;
      if(mirror){
        ctx.beginPath();
        for(let i=0;i<8;i++){const a=i*TAU/8+(reduced?0:t.active/900);if(i===0)ctx.moveTo(Math.cos(a)*r,Math.sin(a)*r);else ctx.lineTo(Math.cos(a)*r,Math.sin(a)*r);}
        ctx.closePath();ctx.fillStyle=ink(.1);ctx.fill();ctx.strokeStyle=ink(.75);ctx.lineWidth=2;ctx.stroke();
      }else{
        const expand=reduced?1:clamp(t.active/180);
        arc(ctx,r*expand,0,TAU,ink(.8),3);
        for(let i=0;i<8;i++){const a=i*TAU/8,d=r*(.35+.6*expand);line(ctx,Math.cos(a)*(d-8),Math.sin(a)*(d-8),Math.cos(a)*(d+8),Math.sin(a)*(d+8),ink(.85),2.5);}
      }
  }

  function gravityFlipCircle(q,pull){
    const ctx=q.ctx,t=q.t,r=q.r,ink=q.ink,reduced=q.reduced;
    arc(ctx,r,0,TAU,ink(.35),1.5);
    if(pull&&q.paintFx?.(ctx,'art709',0,0,r*2*(48/43),t.active,{reduced,alpha:.92}))return;
      for(let i=0;i<3;i++){
        const phase=reduced?(i+1)/4:((t.active/500+i/3)%1);
        const rr=r*(pull?1-phase*.85:.2+.8*phase);
        arc(ctx,rr,0,TAU,ink(.75*(1-phase)),2);
      }
  }

  function portalCircle(q,gate){
    const ctx=q.ctx,t=q.t,r=q.r,ink=q.ink,reduced=q.reduced,paintFx=q.paintFx;
      if(gate){
        const age=Number.isFinite(q.z.age)?q.z.age:t.active;
        let scale=1;
        const ia=q.z.impactAge;
        const cd=2000;
        if(!reduced){
          if(Number.isFinite(ia)&&ia>=0&&ia<cd+320){
            if(ia<120){
              scale=1-.65*(ia/120);
            }else if(ia<cd){
              scale=.35;
            }else{
              const k=(ia-cd)/320;
              scale=k<.65?.35+.83*Math.sin((k/.65)*(Math.PI/2)):1.18-.18*((k-.65)/.35);
            }
          }else if(age>=0&&age<260){
            const k=age/260;
            scale=k<.7?1.08*Math.sin((k/.7)*(Math.PI/2)):1.08-.08*((k-.7)/.3);
          }
        }
        ctx.save();
        if(scale!==1)ctx.scale(scale,scale);
        const voidR=r*1.24;
        const voidGrad=ctx.createRadialGradient(0,0,r*.08,0,0,voidR);
        voidGrad.addColorStop(0,'rgba(2,1,6,.98)');
        voidGrad.addColorStop(.48,'rgba(4,2,10,.92)');
        voidGrad.addColorStop(.72,'rgba(10,4,20,.68)');
        voidGrad.addColorStop(.9,'rgba(14,5,26,.28)');
        voidGrad.addColorStop(1,'rgba(14,5,26,0)');
        ctx.beginPath();ctx.arc(0,0,voidR,0,TAU);ctx.fillStyle=voidGrad;ctx.fill();
        ctx.save();
        if(!reduced)ctx.rotate(age/420);
        const painted=paintFx?.(ctx,'dimensionalPortal',0,0,r*64/29,age,{reduced});
        ctx.restore();
        if(painted){
          const core=ctx.createRadialGradient(0,0,r*.04,0,0,r*.48);
          core.addColorStop(0,'rgba(2,1,6,.98)');
          core.addColorStop(.55,'rgba(6,2,14,.84)');
          core.addColorStop(1,'rgba(14,5,26,0)');
          ctx.beginPath();ctx.arc(0,0,r*.48,0,TAU);ctx.fillStyle=core;ctx.fill();
          ctx.restore();
          return;
        }
        ctx.restore();
      }
      const p=reduced?.25:t.progress;
      const blastR=reduced?r:r*(.88+.12*Math.pow(p,.35));
      const fade=reduced?1:clamp(1-p*.55);
      const g=ctx.createRadialGradient(0,0,0,0,0,blastR);
      g.addColorStop(0,ink(.78*fade));
      g.addColorStop(.72,ink(.52*fade));
      g.addColorStop(.92,ink(.32*fade));
      g.addColorStop(1,ink(0));
      ctx.beginPath();ctx.arc(0,0,blastR,0,TAU);ctx.fillStyle=g;ctx.fill();
  }

  function treasureMapCircle(q){
    const ctx=q.ctx,t=q.t,r=q.r,ink=q.ink,reduced=q.reduced,paintFx=q.paintFx;
      ctx.setLineDash([6,6]);arc(ctx,r,0,TAU,ink(.7),2);ctx.setLineDash([]);
      if(paintFx?.(ctx,'treasureMapMark',0,0,Math.min(60,r),t.active,{reduced})){return;}
      const s=Math.min(26,r*.45);
      line(ctx,-s,-s,s,s,'rgba(255,220,95,.95)',5);line(ctx,-s,s,s,-s,'rgba(255,220,95,.95)',5);
  }

  function iceSlideCircle(q){
    const ctx=q.ctx,z=q.z,r=q.r,ink=q.ink;
      arc(ctx,r,0,TAU,ink(.35),1.5);
      if(q.paintFx?.(ctx,'art705',0,0,r*2*(48/42),q.t.active,{angle:z.angle||0,reduced:q.reduced,alpha:.92}))return;
      ctx.save();ctx.rotate(z.angle||0);
      for(let i=-1;i<=1;i++){
        const ox=i*r*.28;
        line(ctx,ox-10,-r*.28,ox+8,0,ink(.85),2.5);line(ctx,ox+8,0,ox-10,r*.28,ink(.85),2.5);
      }
      ctx.restore();
  }

  function levelShockCircle(q){
    const ctx=q.ctx,z=q.z,t=q.t,r=q.r,ink=q.ink,reduced=q.reduced,paintFx=q.paintFx;
      const expand=reduced?1:clamp(t.active/180);
      arc(ctx,r*expand,0,TAU,ink(.8),3);
      if(!paintFx?.(ctx,'smiteImpact',0,0,r*1.5,t.active,{left:z.left,reduced})){
        for(let i=0;i<6;i++){const a=i*TAU/6;line(ctx,0,0,Math.cos(a)*r*.8*expand,Math.sin(a)*r*.8*expand,ink(.85),2);}
      }
  }

  function ufoCircle(q){
    const ctx=q.ctx,t=q.t,r=q.r,ink=q.ink,reduced=q.reduced,paintFx=q.paintFx;
      arc(ctx,r,0,TAU,ink(.6),2);
      ctx.beginPath();ctx.moveTo(-r*.22,-r*.85);ctx.lineTo(r*.22,-r*.85);ctx.lineTo(r*.55,0);ctx.lineTo(-r*.55,0);ctx.closePath();
      ctx.fillStyle=ink(.18);ctx.fill();
      if(!paintFx?.(ctx,'ufoAbduct',0,-r*.9,Math.min(118,r*1.1),t.active,{reduced})){
        ctx.beginPath();ctx.ellipse(0,-r*.88,r*.38,r*.14,0,0,TAU);ctx.fillStyle=ink(.85);ctx.fill();
      }
  }

  function bladeFallCircle(q){
    const ctx=q.ctx,t=q.t,r=q.r,reduced=q.reduced,paintBlade=q.paintBlade,paintArt=q.paintArt;
    const bladeL=Math.min(68,Math.max(48,r*1.1));
    const bladeW=Math.round(bladeL*.36);
    const sink=bladeL*.4;
    const slam=reduced?1:clamp(t.active/35);
    const landed=slam>=1;
    const tipY=landed?sink:-(1-slam*slam)*bladeL*.75;
    ctx.save();
    if(landed){
      ctx.beginPath();
      ctx.rect(-bladeW*2,-bladeL*2.2,bladeW*4,bladeL*2.2);
      ctx.clip();
    }
    ctx.translate(0,tipY-bladeL);
    ctx.rotate(Math.PI);
    if(!paintBlade?.(ctx,bladeW,bladeL)){
      paintArt?.(ctx,'sabre',0,-bladeL/2,bladeW,0,1,0,1,bladeL);
    }
    ctx.restore();
  }

  function wispCircle(q){
    const ctx=q.ctx,t=q.t,r=q.r,ink=q.ink,reduced=q.reduced,paintFx=q.paintFx;
      if(paintFx?.(ctx,'wispEscort',0,0,r*1.5,t.active,{reduced})){return;}
      ctx.beginPath();ctx.arc(0,0,r*.55,0,TAU);ctx.fillStyle=ink(.45);ctx.fill();
      ctx.beginPath();ctx.arc(0,0,r*.28,0,TAU);ctx.fillStyle='rgba(255,245,215,.9)';ctx.fill();
      flames(ctx,r*.9,r*.9,t.active,reduced,paintFx);
  }

  function magicalGirlCircle(q,heart){
    const ctx=q.ctx,t=q.t,r=q.r,ink=q.ink,reduced=q.reduced,paintFx=q.paintFx;
      if(heart&&paintFx?.(ctx,'magicalGirlHeart',0,0,r*1.45)){return;}
      const spin=reduced?0:t.active/150;
      arc(ctx,r*.75,0,TAU,ink(.7),2);
      for(let i=0;i<5;i++){const a=spin+i*TAU/5;line(ctx,0,0,Math.cos(a)*r*.7,Math.sin(a)*r*.7,'rgba(255,220,245,.9)',2.5);}
  }

  function sonicCircle(q){
    const ctx=q.ctx,t=q.t,r=q.r,ink=q.ink,reduced=q.reduced;
      for(let i=0;i<3;i++){
        const expand=reduced?(.4+.25*i):clamp((t.active-i*45)/200);
        if(expand>0)arc(ctx,r*expand,0,TAU,ink(.85*(1-expand*.6)),3-i*.6);
      }
  }

  function instantDisc(q){
    const life=1-clamp(q.t.active/220),ctx=q.ctx;
    ctx.beginPath();ctx.arc(0,0,q.r,0,TAU);ctx.fillStyle=q.ink(.16*life);ctx.fill();
    arc(ctx,q.r,0,TAU,q.ink(.68*life),2);
  }

  function boomerangCircle(q){
    const ctx=q.ctx,z=q.z,t=q.t,r=q.r,ink=q.ink,reduced=q.reduced,paintArt=q.paintArt;
      ctx.rotate(z.angle||0);
      const spin=reduced?0:t.active/75;
      if(!reduced&&z.moving)line(ctx,-r*1.25,0,-r*.2,0,ink(.45),2.5);
      if(!paintArt?.(ctx,'glassShot',0,0,r*1.7,spin+Math.PI/2,1)){
        ctx.rotate(spin);
        ctx.beginPath();ctx.moveTo(14,0);ctx.lineTo(-8,-6);ctx.lineTo(-4,0);ctx.lineTo(-8,6);ctx.closePath();
        ctx.fillStyle='rgba(235,253,255,.95)';ctx.fill();
        ctx.strokeStyle=ink(.9);ctx.lineWidth=1.8;ctx.stroke();
      }
  }

  function shardCircle(q){
    const ctx=q.ctx,t=q.t,r=q.r,ink=q.ink,reduced=q.reduced;
      const expand=reduced?1:clamp(t.active/180);
      arc(ctx,r*expand,0,TAU,ink(.55),2);
      for(let i=0;i<6;i++){
        const a=i*TAU/6+(reduced?0:t.active/200),d=r*(.35+.5*expand);
        ctx.save();ctx.translate(Math.cos(a)*d,Math.sin(a)*d);ctx.rotate(a);
        ctx.beginPath();ctx.moveTo(9,0);ctx.lineTo(-5,-4);ctx.lineTo(-5,4);ctx.closePath();
        ctx.fillStyle=ink(.9);ctx.fill();ctx.restore();
      }
  }

  function fireworkCircle(q){
    const ctx=q.ctx,t=q.t,r=q.r,ink=q.ink,reduced=q.reduced;
      const expand=reduced?1:clamp(t.active/200),cols=['rgba(255,130,180,.9)','rgba(130,240,255,.9)','rgba(255,225,115,.9)'];
      arc(ctx,r*expand,0,TAU,ink(.6),2);
      for(let i=0;i<12;i++){
        const a=i*TAU/12;line(ctx,Math.cos(a)*r*.25*expand,Math.sin(a)*r*.25*expand,Math.cos(a)*r*.92*expand,Math.sin(a)*r*.92*expand,cols[i%3],2.5);
      }
  }

  function cactusCircle(q){
    const ctx=q.ctx,t=q.t,r=q.r,ink=q.ink,reduced=q.reduced,paintFx=q.paintFx;
      arc(ctx,r*.7,0,TAU,ink(.55),2);
      const size=Math.min(115,r*1.75);
      if(!paintFx?.(ctx,'giantCactusAnimation',0,0,size,t.active,{reduced})&&!paintFx?.(ctx,'giantCactus',0,0,size))
        for(let i=0;i<8;i++){const a=i*TAU/8;line(ctx,Math.cos(a)*r*.4,Math.sin(a)*r*.4,Math.cos(a)*r*.95,Math.sin(a)*r*.95,ink(.9),2.5);}
  }

  function hornetCircle(q){
    const ctx=q.ctx,z=q.z,t=q.t,r=q.r,reduced=q.reduced,paintFx=q.paintFx;
    const idStr=String(z&&z.id||'');
    let seed=17;
    for(let c=0;c<idStr.length;c++) seed=(seed*31+idStr.charCodeAt(c))&0xffff;
    const hash=n=>{const s=Math.sin(n*127.1+seed*0.13)*43758.5453;return s-Math.floor(s);};
    const maxR=r*.72,now=reduced?0:t.active;
    const posAt=(i,ms)=>{
      const u=ms/1000;
      const fx=1.7+hash(i*11+1)*1.4,fy=1.9+hash(i*11+2)*1.5;
      const jx=4.3+hash(i*11+3)*2.6,jy=4.1+hash(i*11+4)*2.8;
      const px=hash(i*11+5)*TAU,py=hash(i*11+6)*TAU;
      const ax=maxR*(.55+hash(i*11+7)*.45),ay=maxR*(.55+hash(i*11+8)*.45);
      let x=(Math.sin(u*fx+px)*.72+Math.sin(u*jx+py*1.7)*.28)*ax;
      let y=(Math.cos(u*fy+py)*.72+Math.sin(u*jy+px*1.3)*.28)*ay;
      const d=Math.hypot(x,y);
      if(d>maxR){const k=maxR/d;x*=k;y*=k;}
      return {x,y};
    };
    for(let i=0;i<5;i++){
      const cur=posAt(i,now),prev=reduced?cur:posAt(i,now-24);
      const vx=cur.x-prev.x,vy=cur.y-prev.y;
      const flip=vx>0;
      const tilt=reduced?0:Math.max(-.45,Math.min(.45,-Math.atan2(vy,Math.abs(vx)+.001)*.75));
      const size=22+Math.round(hash(i*17+9)*6);
      const age=t.active*(.9+hash(i*19+3)*.35)+i*73+(seed%320);
      ctx.save();
      ctx.translate(cur.x,cur.y);
      if(flip) ctx.scale(-1,1);
      if(!paintFx?.(ctx,'hornet',0,0,size,age,{angle:tilt,reduced})){
        ctx.beginPath();ctx.arc(0,0,4,0,TAU);ctx.fillStyle='rgba(255,218,75,.95)';ctx.fill();
      }
      ctx.restore();
    }
  }

  function allyCircle(q,key,trojan){
    const ctx=q.ctx,t=q.t,r=q.r,ink=q.ink,reduced=q.reduced,paintFx=q.paintFx;
      arc(ctx,r*.85,0,TAU,ink(.65),2);
      const options=trojan?{frame:1}:{reduced};
      if(key&&paintFx?.(ctx,key,0,0,Math.min(85,r*1.7),t.active,options)){return;}
      arc(ctx,r*.45,0,TAU,ink(.4),1.5);
      ctx.beginPath();ctx.arc(0,0,Math.max(4,r*.18),0,TAU);ctx.fillStyle=ink(.85);ctx.fill();
  }

  function wormCircle(q){
    const ctx=q.ctx,t=q.t,r=q.r,ink=q.ink,reduced=q.reduced,paintFx=q.paintFx;
      arc(ctx,r,0,TAU,ink(.52),2);
      paintFx?.(ctx,'wormMarch',0,0,Math.min(110,r*1.3),t.active,{reduced});
  }

  function mineCircle(q){
    const ctx=q.ctx,z=q.z,t=q.t,r=q.r,ink=q.ink,reduced=q.reduced,paintFx=q.paintFx;
      if(z.mine){
        arc(ctx,r,0,TAU,ink(.33),1.5);
        if(!paintFx?.(ctx,'defusedMine',0,0,Math.min(42,r),t.active,{reduced}))arc(ctx,9,0,TAU,ink(.72),2);
      }else if(drawBlastFx){
        drawBlastFx(ctx,'bomber',0,0,r,t.progress,zoneSeed(z),reduced,{
          paintSprite:maxSize=>paintFx?.(ctx,'bombExplosion',0,0,maxSize,t.active,{left:z.left,reduced})
        });
      }else{
        arc(ctx,r,0,TAU,ink(.66),2);
        paintFx?.(ctx,'bombExplosion',0,0,r*1.85,t.active,{left:z.left,reduced});
      }
  }

  function meteorCircle(q,bomber){
    const ctx=q.ctx,z=q.z,t=q.t,r=q.r,ink=q.ink,reduced=q.reduced,paintFx=q.paintFx;
      if(bomber&&z.moving){
        const body=z.width||64;
        if(!paintFx?.(ctx,'bombCourier',0,0,body*4/3,t.active,{reduced})){
          ctx.fillStyle=ink(.55);ctx.beginPath();ctx.arc(0,0,body/2,0,TAU);ctx.fill();
        }
        arc(ctx,body/2,0,TAU,ink(.35),1.5);
        return;
      }
      const isBomber=bomber||z.look==='bombMania';
      if(drawBlastFx){
        drawBlastFx(ctx,isBomber?'bomber':'meteor',0,0,r,t.progress,zoneSeed(z),reduced,isBomber?{
          paintSprite:maxSize=>paintFx?.(ctx,'bombExplosion',0,0,maxSize,t.active,{left:z.left,reduced})
        }:null);
        return;
      }
      const expand=bomber||reduced?1:clamp(t.active/180);
      arc(ctx,r*expand,0,TAU,ink(.75),3);
      if(!paintFx?.(ctx,'bombExplosion',0,0,r*1.85,t.active,{left:z.left,reduced})){
        for(let i=0;i<8;i++){const a=i*TAU/8;line(ctx,Math.cos(a)*r*.25*expand,Math.sin(a)*r*.25*expand,Math.cos(a)*r*.9*expand,Math.sin(a)*r*.9*expand,ink(.8),3);}
      }
  }


  function ringWarn(q){
    const ctx=q.ctx,t=q.t,r=q.r,ink=q.ink,fall=q.L.fall,downpour=!!(fall&&fall.downpour),noRing=!!(fall&&fall.noRing);
    if(!noRing){
      if(fall)ctx.setLineDash([6,6]);
      arc(ctx,r,0,TAU,ink(downpour?.13:.2),1);
      arc(ctx,r,-Math.PI/2,-Math.PI/2+TAU*t.charge,ink(downpour?.35:.8),downpour?1.5:3);
      if(fall)ctx.setLineDash([]);
    }
    if(fall)drawFalling(q);
    if(q.L.warnExtra)q.L.warnExtra(q);
  }

  function echoWarn(q){
    const ctx=q.ctx,z=q.z,t=q.t,r=q.r,ink=q.ink,reduced=q.reduced,ghost=q.ghost;
        if(z.kind==='line'){
          ctx.save();ctx.rotate(z.angle||0);
          ctx.fillStyle=ink(.06+.1*t.charge);ctx.fillRect(0,-z.width/2,z.length,z.width);
          ctx.setLineDash([8,7]);ctx.strokeStyle=ink(.45+.3*t.charge);ctx.lineWidth=1.5;ctx.strokeRect(0,-z.width/2,z.length,z.width);ctx.setLineDash([]);
          line(ctx,0,0,z.length*t.charge,0,ink(.35+.5*t.charge),2);
          ctx.restore();
        }else if(z.kind==='cone'){
          ctx.save();ctx.rotate(z.angle||0);
          const half=(z.spread||1.6)/2,len=z.length||200;
          ctx.beginPath();ctx.moveTo(0,0);ctx.arc(0,0,len,-half,half);ctx.closePath();
          ctx.fillStyle=ink(.06+.1*t.charge);ctx.fill();
          ctx.setLineDash([8,7]);ctx.strokeStyle=ink(.5+.35*t.charge);ctx.lineWidth=1.5;ctx.stroke();ctx.setLineDash([]);
          ctx.restore();
        }else if(r){
          arc(ctx,r,0,TAU,ink(.25+.35*t.charge),1.5);
          ctx.fillStyle=ink(.05+.08*t.charge);ctx.beginPath();ctx.arc(0,0,r,0,TAU);ctx.fill();
        }
        if(z.echoLead!==false)drawEchoCaster(ctx,z,t,ink,ghost,reduced);
  }

  function dashedLineWarn(q){
    const ctx=q.ctx,z=q.z,t=q.t,ink=q.ink;
          ctx.rotate(z.angle||0);
          if(z.centered)ctx.translate(-(z.length||0)/2,0);
          ctx.fillStyle=ink(.07);ctx.fillRect(0,-z.width/2,z.length,z.width);
          ctx.setLineDash([9,8]);ctx.strokeStyle=ink(.45);ctx.lineWidth=1;ctx.strokeRect(0,-z.width/2,z.length,z.width);ctx.setLineDash([]);
          line(ctx,0,0,z.length*t.charge,0,ink(.4+.5*t.charge),2+3*t.charge);
  }

  function iaidoWarnLine(q){
    const ctx=q.ctx,z=q.z,t=q.t,ink=q.ink,reduced=q.reduced;
          ctx.rotate(z.angle||0);
          if(z.centered)ctx.translate(-(z.length||0)/2,0);
          const len=z.length||100,w=z.width||60,c=t.charge,c2=c*c;
          const g=ctx.createLinearGradient(0,-w/2,0,w/2);
          g.addColorStop(0,ink(0));
          g.addColorStop(.5,ink(.06+.32*Math.pow(c,1.35)));
          g.addColorStop(1,ink(0));
          ctx.fillStyle=g;if(capsulePath(ctx,len,w))ctx.fill();
          const coreG=ctx.createLinearGradient(0,-w*.22,0,w*.22);
          coreG.addColorStop(0,cutEdge(q,0));
          coreG.addColorStop(.5,cutEdge(q,.12+.42*c2));
          coreG.addColorStop(1,cutEdge(q,0));
          ctx.fillStyle=coreG;if(capsulePath(ctx,len,w*.44))ctx.fill();
          const reach=len*c;
          ctx.lineCap='round';
          line(ctx,0,0,reach,0,ink(.25+.55*c),6+10*c);
          line(ctx,0,0,reach,0,cutEdge(q,.5+.5*c),1.5+2.8*c);
          if(!reduced&&c>.05){
            const s=5+10*c2;
            ctx.fillStyle=cutEdge(q,.5+.5*c);
            ctx.beginPath();ctx.moveTo(reach-s*1.4,0);ctx.lineTo(reach,s*.35);ctx.lineTo(reach+s*1.4,0);ctx.lineTo(reach,-s*.35);ctx.closePath();ctx.fill();
            ctx.beginPath();ctx.moveTo(reach,-s*1.1);ctx.lineTo(reach+s*.3,0);ctx.lineTo(reach,s*1.1);ctx.lineTo(reach-s*.3,0);ctx.closePath();ctx.fill();
          }
  }

  function iaidoWarnRing(q){
    const ctx=q.ctx,t=q.t,r=q.r,ink=q.ink;
          const c=t.charge,c2=c*c;
          const rg=ctx.createRadialGradient(0,0,r*.08,0,0,r);
          rg.addColorStop(0,cutEdge(q,.08+.3*c2));
          rg.addColorStop(.65,ink(.08+.26*c));
          rg.addColorStop(1,ink(0));
          ctx.fillStyle=rg;ctx.beginPath();ctx.arc(0,0,r,0,TAU);ctx.fill();
          arc(ctx,r*c,0,TAU,cutEdge(q,.35+.55*c),2+3*c);
  }

  function afterimageEcho2Warn(q){
    const ctx=q.ctx,z=q.z,r=q.r,ink=q.ink,reduced=q.reduced,ghost=q.ghost;
          if(z.armIn>400){
            // Wait quietly outside the 1st slash ring until the 1st slash lands.
            ctx.setLineDash([6,6]);arc(ctx,r+10,0,TAU,ink(.5),1.5);ctx.setLineDash([]);
            for(let i=0;i<2;i++){
              const a=-Math.PI/2+i*Math.PI,px=Math.cos(a)*(r+10),py=Math.sin(a)*(r+10);
              ctx.beginPath();ctx.moveTo(px,py-5);ctx.lineTo(px+4,py);ctx.lineTo(px,py+5);ctx.lineTo(px-4,py);ctx.closePath();
              ctx.fillStyle=ink(.8);ctx.fill();
            }
          }else{
            const c2=clamp(1-z.armIn/400);
            arc(ctx,r,0,TAU,ink(.22),1.5);
            arc(ctx,r,-Math.PI/2,-Math.PI/2+TAU*c2,ink(.9),3);
            ctx.save();ctx.globalAlpha*=.35+.45*c2;
            ghost({mode:'echo2',warning:true,second:true,charge:c2,reduced});
            ctx.restore();
          }
  }

  function decoyWarn(q){
    const ctx=q.ctx,t=q.t,r=q.r,ink=q.ink;
          if(t.charge>=.7){
            const k=(t.charge-.7)/.3;
            ctx.setLineDash([7,6]);arc(ctx,r,0,TAU,ink(.25+.65*k),2);ctx.setLineDash([]);
            arc(ctx,r*(1-k*.55),0,TAU,ink(.4+.5*k),2.5);
            for(let i=0;i<6;i++){const a=i*TAU/6;line(ctx,Math.cos(a)*r*.9,Math.sin(a)*r*.9,Math.cos(a)*r*.55,Math.sin(a)*r*.55,ink(.45*k),2);}
          }else{
            ctx.setLineDash([6,8]);arc(ctx,r,0,TAU,ink(.16),1);ctx.setLineDash([]);
          }
  }

  function afterimageWarnExtra(q){
    const ctx=q.ctx,t=q.t,reduced=q.reduced,ghost=q.ghost;
          ctx.save();ctx.globalAlpha*=.3+.42*t.charge;
          ghost({mode:'echo',warning:true,charge:t.charge,reduced});
          ctx.restore();
  }

  function execCircleWarnExtra(q){
    const ctx=q.ctx,t=q.t,r=q.r,ink=q.ink;
          line(ctx,-r*.45,0,r*.45,0,ink(.4),2);line(ctx,0,-r*.45,0,r*.45,ink(.4),2);
          arc(ctx,r*(1-.65*t.charge),0,TAU,ink(.3),1);
  }

  function slashArcLine(q,f,rewind){
    const ctx=q.ctx,z=q.z,t=q.t,ink=q.ink,reduced=q.reduced,paintFx=q.paintFx,paintArt=q.paintArt;const len=f.len,w=f.w,travel=f.travel,fade=f.fade;
        if(z.skill==='mountainSplitter'&&z.tag==='split'&&paintFx?.(ctx,'art419',len/2,0,len,t.active,{height:w,left:z.left,reduced}))return;
        ctx.fillStyle=ink(.1*fade);ctx.fillRect(0,-w/2,len,w);
        line(ctx,0,0,len,0,ink(.3),Math.max(3,w*.5*fade));
        line(ctx,0,0,len,0,'rgba(240,252,255,.95)',Math.max(2,w*.12*fade));
        const arcW=Math.min(90,w*1.6);
        paintArt?.(ctx,'crescent',travel,0,arcW,Math.PI/2,fade,0,1,arcW*.42);
        if(rewind)paintFx?.(ctx,'blinkRift',len,0,Math.min(70,w*1.4),t.active,{left:z.left,reduced});
  }

  function thrustLine(q,f,exec){
    const ctx=q.ctx,z=q.z,t=q.t,ink=q.ink,reduced=q.reduced,paintFx=q.paintFx,paintArt=q.paintArt;const len=f.len,w=f.w,fade=f.fade;
        const out=reduced?1:clamp(t.active/120),tip=len*(1-(1-out)*(1-out)),bladeLen=96,bladeW=35;
        line(ctx,0,0,tip,0,ink(.35*fade),Math.max(4,w*.45));
        line(ctx,Math.max(0,tip-bladeLen*1.6),0,tip,0,'rgba(240,252,255,.9)',3);
        if(!paintArt?.(ctx,'sabre',tip-bladeLen/2,0,bladeW,Math.PI/2,1,0,1,bladeLen))
          sword(ctx,tip-bladeLen,0,Math.PI/2,bladeLen,ink(.95));
        if(exec)paintFx?.(ctx,'executionCross',0,0,Math.min(80,w*1.6),t.active,{left:z.left,reduced});
  }

  function sabreThrowLine(q,f){
    const ctx=q.ctx,ink=q.ink,paintArt=q.paintArt;const travel=f.travel,fade=f.fade;
        line(ctx,Math.max(0,travel-120),0,travel,0,ink(.4*fade),3);
        if(!paintArt?.(ctx,'sabre',travel,0,22,Math.PI/2,1,0,1,60))
          sword(ctx,Math.max(0,travel-60),0,Math.PI/2,60,ink(.95));
  }

  function windFanCone(q,f){
    const ctx=q.ctx,t=q.t,ink=q.ink,reduced=q.reduced,paintFx=q.paintFx;
    const len=f.len||500,spread=f.spread||Math.PI/2,fade=f.fade;
    const a0=-spread/2,a1=spread/2,phase=reduced?0:(t.active%500)/500;
    ctx.save();
    ctx.beginPath();ctx.moveTo(0,0);ctx.arc(0,0,len,a0,a1);ctx.closePath();
    ctx.fillStyle=ink(.07*fade);ctx.fill();
    const fanW=len*(96/90),fanH=Math.max(len*.5,len*2*Math.sin(Math.min(Math.PI*.48,spread/2))*1.05);
    if(!paintFx?.(ctx,'art702',len*.5,0,fanW,t.active,{height:fanH,reduced,alpha:fade*.95})){
      for(let i=0;i<3;i++){
        const p=(phase+i/3)%1,r=len*(.2+.8*p),alpha=fade*.55*(1-p);
        arc(ctx,r,a0*.9,a1*.9,ink(alpha),4);
      }
      for(let k=-1;k<=1;k++){
        const ang=k*spread*.28,dist=len*(.35+.45*((phase+(k+1)*.33)%1));
        paintFx?.(ctx,'windWispAnimation',Math.cos(ang)*dist,Math.sin(ang)*dist,64,t.active+(k+1)*90,{reduced,alpha:fade*.85});
      }
    }
    ctx.restore();
  }

  function turretEra(q){
    const ctx=q.ctx,paintArt=q.paintArt;const spin=q.reduced?0:q.t.active;
        arc(ctx,q.r,0,TAU,q.ink(.65),2);
        paintArt?.(ctx,'turretBase',0,0,40,0,1);
        paintArt?.(ctx,'sabre',0,0,14,spin/90,1,0,1,40);
  }

  function boomerangEra(q){
    const ctx=q.ctx,r=q.r,ink=q.ink,paintArt=q.paintArt;const spin=q.reduced?0:q.t.active;
        const bladeH=r*2;
        arc(ctx,r,0,TAU,ink(.45),1.5);
        if(q.z.look==='eraOfBoomerang'&&q.paintFx?.(ctx,'art502',0,0,bladeH,q.t.active,{angle:spin/45,reduced:q.reduced}))return;
        if(!paintArt?.(ctx,'sabre',0,0,bladeH*.36,spin/45,1,0,1,bladeH))arc(ctx,r*.6,0,TAU,ink(.8),3);
  }

  function sawEra(q){
    const ctx=q.ctx,size=q.r*64/27,off=-size*0.5/64;
    ctx.save();
    ctx.rotate(q.reduced?0:q.t.active/70);
    const drawn=q.paintFx?.(ctx,'playerSaw',off,off,size,0,{reduced:q.reduced});
    ctx.restore();
    return drawn;
  }

  function bladeWorksEra(q){
    const ctx=q.ctx,z=q.z,t=q.t,r=q.r,reduced=q.reduced,paintFx=q.paintFx,paintArt=q.paintArt;
    const swordSize=Math.max(88,r*6.4);
    const targetAngle=z.angle||0;
    ctx.save();
    if(z.armIn>0){
      const prepTotal=Math.max(1,(z.age||0)+z.armIn);
      const p=clamp((z.age||0)/prepTotal);
      const riseP=clamp(p/.45),riseEase=1-(1-riseP)**2;
      const aimP=clamp((p-.45)/.55),aimEase=aimP*aimP*(3-2*aimP);
      const liftY=reduced?0:20*(1-riseEase);
      const startAngle=-Math.PI/2;
      const diff=((targetAngle-startAngle+Math.PI*3)%TAU)-Math.PI;
      const curAngle=reduced?targetAngle:startAngle+diff*aimEase;
      ctx.globalAlpha*=reduced?clamp(p*2):riseEase;
      if(!paintFx?.(ctx,'art506',0,liftY,swordSize,z.age||0,{angle:curAngle,reduced})){
        paintArt?.(ctx,'sabre',0,liftY,swordSize*.24,curAngle+Math.PI/2,1,0,1,swordSize*.85);
      }
    }else if(z.moving){
      const flyAge=Math.max(0,-(z.armIn||0));
      const tailLen=reduced?54:Math.min(135,56+flyAge*.45);
      ctx.globalAlpha*=t.fade;
      ctx.save();
      ctx.rotate(targetAngle);
      // Tapered cyan-white slipstream behind the projected blade
      ctx.fillStyle='rgba(128,224,255,.32)';
      ctx.beginPath();ctx.moveTo(swordSize*.1,-9);ctx.lineTo(-tailLen,0);ctx.lineTo(swordSize*.1,9);ctx.closePath();ctx.fill();
      ctx.fillStyle='rgba(235,252,255,.85)';
      ctx.beginPath();ctx.moveTo(swordSize*.08,-3.5);ctx.lineTo(-tailLen*.72,0);ctx.lineTo(swordSize*.08,3.5);ctx.closePath();ctx.fill();
      if(!reduced){
        line(ctx,-swordSize*.18,-13,-tailLen*.65,-8,'rgba(175,240,255,.45)',1.5);
        line(ctx,-swordSize*.18,13,-tailLen*.65,8,'rgba(175,240,255,.45)',1.5);
        if(flyAge<110){
          const gate=1-flyAge/110,span=20+16*gate;
          line(ctx,-swordSize*.24,-span,-swordSize*.24,span,`rgba(220,248,255,${(.75*gate).toFixed(3)})`,2.5);
          line(ctx,-swordSize*.24-span*.45,0,-swordSize*.24+span*.45,0,`rgba(255,255,255,${(.85*gate).toFixed(3)})`,2);
        }
      }
      ctx.restore();
      if(!paintFx?.(ctx,'art506',0,0,swordSize,z.age||0,{angle:targetAngle,reduced})){
        paintArt?.(ctx,'sabre',0,0,swordSize*.24,targetAngle+Math.PI/2,1,0,1,swordSize*.85);
      }
    }else{
      const impactAge=z.impactAge??t.active;
      const k=reduced?0:clamp(impactAge/140);
      const scale=reduced?1.15:1.15+.35*k;
      ctx.globalAlpha*=reduced?t.fade:(1-k);
      ctx.rotate(targetAngle);
      ctx.scale(scale,scale);
      ctx.fillStyle='#fafafa';
      ctx.strokeStyle='#343434';
      ctx.lineWidth=4;
      ctx.beginPath();
      ctx.moveTo(-20,0);ctx.lineTo(-4,-3);ctx.lineTo(0,-10);ctx.lineTo(4,-3);
      ctx.lineTo(20,0);ctx.lineTo(4,3);ctx.lineTo(0,10);ctx.lineTo(-4,3);
      ctx.closePath();ctx.stroke();ctx.fill();
    }
    ctx.restore();
    return true;
  }

  function tempestEra(q){
    const ctx=q.ctx,t=q.t,r=q.r,reduced=q.reduced,paintFx=q.paintFx;
    return paintFx?.(ctx,'bladeTempest',0,0,r*96/43,t.active,{reduced});
  }

  function circle(ctx,r,fill,stroke,width){
    ctx.beginPath();ctx.arc(0,0,Math.max(0,r),0,TAU);
    if(fill){ctx.fillStyle=fill;ctx.fill();}
    if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=width||1;ctx.stroke();}
  }
  function squadDashRaw(q){
    const ctx=q.ctx,z=q.z,reduced=q.reduced;
    if(z.armIn>0)return true;
    const age=-z.armIn,run=260,progress=Math.min(1,age/run),length=z.length||320,a=z.angle||0;
    const distance=length*(reduced?.75:1-(1-progress)**2);
    ctx.rotate(a);
    ctx.globalAlpha*=Math.min(1,z.left/180);
    ctx.lineCap='round';ctx.beginPath();ctx.moveTo(Math.max(0,distance-180),0);ctx.lineTo(distance,0);
    ctx.lineWidth=Math.min(34,(z.width||96)*.42);ctx.strokeStyle='#8ce4ff88';ctx.stroke();
    ctx.lineWidth=5;ctx.strokeStyle='#ffffff';ctx.stroke();
    ctx.translate(distance,0);ctx.rotate(-a);
    q.ghost({mode:'squad',sweepAngle:-a-Math.PI/2+.9*(1-2*progress),blade:{w:32,h:92,r:50}});
    return true;
  }
  function swordStrikeRaw(q){
    const {ctx,z,reduced,t,warning,paintFx}=q;
    const r=z.r||60,length=Math.min(340,Math.max(220,r*1.85)),age=Math.max(0,t.active);
    // Frame 0 has 68 painted rows in a 64×96 cell, with its tip at (35.5,74).
    const scale=length/68,width=64*scale,height=96*scale;
    const tr=ctx.getTransform?.(),screenY=tr&&tr.d?tr.f/tr.d:0;
    const topY=-Math.max(length*1.35,screenY+height*.6+40);
    if(warning){
      // 예고 점선 원·조준선 대신 하늘에서 내려오는 가느다란 성광 수렴선만 표시한다.
      const c=t.charge,glowR=r*(.28+.45*c);
      ctx.save();
      const g=ctx.createRadialGradient(0,0,2,0,0,glowR);
      g.addColorStop(0,`rgba(255,248,204,${(.34*c).toFixed(3)})`);
      g.addColorStop(.55,`rgba(255,214,102,${(.16*c).toFixed(3)})`);
      g.addColorStop(1,'rgba(255,214,102,0)');
      ctx.fillStyle=g;ctx.beginPath();ctx.arc(0,0,glowR,0,TAU);ctx.fill();
      ctx.lineCap='butt';
      ctx.strokeStyle=`rgba(255,220,108,${(.18+.4*c).toFixed(3)})`;ctx.lineWidth=6+12*c;
      ctx.beginPath();ctx.moveTo(0,topY);ctx.lineTo(0,0);ctx.stroke();
      ctx.strokeStyle=`rgba(255,253,235,${(.32+.56*c).toFixed(3)})`;ctx.lineWidth=2+4*c;
      ctx.beginPath();ctx.moveTo(0,topY);ctx.lineTo(0,0);ctx.stroke();
      ctx.restore();
      return true;
    }
    const fall=reduced?1:Math.min(1,age/50);
    const beamBottom=topY+(r*.18-topY)*fall;
    if(age<380){
      const fade=Math.max(0,1-age/380);
      const punch=age<75?1+(1-age/75)*.4:1;
      const bwOuter=r*1.65*punch*(.35+.65*fade);
      const bwMid=r*1.05*punch*(.25+.75*fade);
      const bwCore=r*.45*punch*fade;
      ctx.save();ctx.lineCap='butt';
      ctx.fillStyle=`rgba(255,198,66,${(.34*fade).toFixed(3)})`;
      ctx.fillRect(-bwOuter/2,topY,bwOuter,beamBottom-topY);
      ctx.fillStyle=`rgba(255,230,122,${(.78*fade).toFixed(3)})`;
      ctx.fillRect(-bwMid/2,topY,bwMid,beamBottom-topY);
      ctx.fillStyle=`rgba(255,254,242,${(.96*fade).toFixed(3)})`;
      ctx.fillRect(-bwCore/2,topY,bwCore,beamBottom-topY);
      ctx.restore();
    }
    if(age<190){
      const lift=reduced?0:(1-fall)*(-topY);
      ctx.save();ctx.globalAlpha*=Math.min(1,(190-age)/105);
      if(!paintFx?.(ctx,'heavenSmite',-3.5*scale,-lift-26*scale,width,0,{height,frame:0})){
        sword(ctx,0,-lift-length,Math.PI,length,'#ffdf7b');
      }
      ctx.restore();
    }
    if(age<360){
      const u=age/360,fade=1-u;
      ctx.save();
      const flashR=r*(.55+.55*Math.min(1,age/150));
      const fg=ctx.createRadialGradient(0,0,2,0,0,flashR);
      fg.addColorStop(0,`rgba(255,254,240,${(.88*fade).toFixed(3)})`);
      fg.addColorStop(.5,`rgba(255,224,112,${(.52*fade).toFixed(3)})`);
      fg.addColorStop(1,'rgba(255,200,68,0)');
      ctx.fillStyle=fg;ctx.beginPath();ctx.arc(0,0,flashR,0,TAU);ctx.fill();
      if(!reduced){
        circle(ctx,r*(.5+.52*Math.min(1,age/180)),null,`rgba(255,228,130,${(.88*fade).toFixed(3)})`,5*fade+1);
        if(age<200){
          const sf=1-age/200;
          ctx.strokeStyle=`rgba(255,248,210,${(.82*sf).toFixed(3)})`;ctx.lineWidth=3.2*sf+.8;
          for(let i=0;i<10;i++){
            const a=i*TAU/10+zoneSeed(z)*.7,d0=r*.25,d1=r*(.62+.42*(1-sf));
            ctx.beginPath();ctx.moveTo(Math.cos(a)*d0,Math.sin(a)*d0);ctx.lineTo(Math.cos(a)*d1,Math.sin(a)*d1);ctx.stroke();
          }
        }
      }
      ctx.restore();
      const frame=reduced||age<220?2:3,alpha=clamp((360-age)/110);
      if(!paintFx?.(ctx,'heavenSmite',(frame===2?-3:4)*scale,-27*scale,width,0,{height,frame,alpha})){
        paintFx?.(ctx,'smiteImpact',0,0,length*.65,age,{reduced,alpha});
      }
    }
    return true;
  }
  function earthPlantRaw(q){
    const {ctx,z,reduced,t,warning}=q;
    const age=Math.max(0,-z.armIn),r=z.r||60,color='190,230,253';
    const fade=warning?1:Math.min(1,z.left/140);
    const length=Math.min(138,r*.86),width=length*.28,embed=.34;
    const slam=warning?0:reduced?1:Math.min(1,age/60);
    const lift=warning?length*(reduced?.42:.72*(1-t.charge**3)):length*.26*(1-slam*slam*slam);
    const shakeX=!warning&&!reduced&&age>=60&&age<160?Math.sin(age*.35)*2.2*(1-(age-60)/100):0;

    if(warning){
      ctx.setLineDash([6,5]);circle(ctx,r,`rgba(${color},.13)`,`rgba(${color},.75)`,2);
      ctx.setLineDash([]);
      const sr=10+8*(1-t.charge);
      ctx.save();ctx.fillStyle='rgba(14,20,28,.45)';
      ctx.beginPath();ctx.ellipse(0,0,sr,sr*.38,0,0,TAU);ctx.fill();ctx.restore();
    }else{
      const burst=Math.min(1,age/260),radius=r*(reduced?1:.32+.68*(1-(1-burst)**2));
      if(burst<1){
        circle(ctx,radius,`rgba(${color},${.16*(1-burst)})`,`rgba(${color},${.85*(1-burst)})`,3);
        ctx.save();ctx.strokeStyle=`rgba(255,255,255,${.5*(1-burst)})`;ctx.lineWidth=1.5;
        ctx.beginPath();ctx.arc(0,0,radius*.72,0,TAU);ctx.stroke();ctx.restore();
      }
      ctx.save();ctx.globalAlpha*=fade;
      // Back crater pit & radiating fissures in 2.5D ground perspective
      ctx.fillStyle='rgba(17,24,34,.82)';
      ctx.beginPath();ctx.ellipse(0,0,width*.58,width*.22,0,0,TAU);ctx.fill();
      ctx.strokeStyle=`rgba(139,216,255,${.58*(1-burst*.45)})`;ctx.lineWidth=1.5;ctx.stroke();
      const cracks=[
        [0,.45,.18,-.12,.38,.08],
        [1.05,.52,.2,-.1,.44,.06],
        [2.1,.48,.16,.14,.36,-.08],
        [3.14,.46,.18,-.1,.4,.07],
        [4.2,.5,.2,.12,.42,-.06],
        [5.25,.42,.15,-.09,.35,.09],
      ];
      for(let i=0;i<cracks.length;i++){
        const c=cracks[i],ca=Math.cos(c[0]),sa=Math.sin(c[0])*0.56,reach=r*c[1];
        const x1=ca*reach*.45,y1=sa*reach*.45+c[2]*12,x2=ca*reach,y2=sa*reach+c[4]*10;
        ctx.strokeStyle='rgba(15,23,34,.88)';ctx.lineWidth=3;
        ctx.beginPath();ctx.moveTo(ca*6,sa*6);ctx.lineTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke();
        ctx.strokeStyle=`rgba(204,242,255,${.78*(1-burst*.35)})`;ctx.lineWidth=1.2;
        ctx.beginPath();ctx.moveTo(ca*6,sa*6);ctx.lineTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke();
      }
      ctx.restore();
    }

    // Sword sprite clipped at the ground surface (y <= 2) so the tip stays buried
    ctx.save();
    ctx.globalAlpha*=fade;
    ctx.beginPath();
    ctx.rect(-length,-length*1.6,length*2,length*1.6+2);
    ctx.clip();
    ctx.translate(shakeX,-length*(1-embed)-lift);
    ctx.rotate(Math.PI-.06);
    if(!q.paintBlade?.(ctx,width,length)&&!q.paintArt?.(ctx,'sabre',0,-length/2,width,0,1,0,1,length)){
      sword(ctx,0,0,0,length,q.ink(.95));
    }
    ctx.restore();

    if(!warning){
      ctx.save();ctx.globalAlpha*=fade;
      // Foreground broken earth lip overlapping the blade entry point
      const lipW=width*.44;
      ctx.fillStyle='#192431';
      ctx.beginPath();
      ctx.moveTo(-lipW,0);ctx.lineTo(-lipW*.55,3.5);ctx.lineTo(-lipW*.15,1.5);
      ctx.lineTo(lipW*.2,4);ctx.lineTo(lipW*.65,2);ctx.lineTo(lipW,0);
      ctx.lineTo(lipW*.5,-1.5);ctx.lineTo(-lipW*.45,-1.5);ctx.closePath();
      ctx.fill();
      ctx.strokeStyle='rgba(165,232,255,.72)';ctx.lineWidth=1.2;
      ctx.beginPath();ctx.moveTo(-lipW*.85,0);ctx.lineTo(-lipW*.2,1.5);ctx.lineTo(lipW*.3,2);ctx.lineTo(lipW*.85,0);ctx.stroke();

      // Impact flash & flying earth/ice debris chunks
      if(age<130){
        const fl=1-age/130;
        ctx.fillStyle=`rgba(235,250,255,${.9*fl})`;
        ctx.beginPath();ctx.ellipse(0,0,width*.68*fl+6,5*fl+1.5,0,0,TAU);ctx.fill();
      }
      if(!reduced&&age<340){
        const k=age/340;
        for(let i=0;i<7;i++){
          const dir=(i-3)*1.15+(i%2?.3:-.25);
          const vx=dir*(14+(i*7)%13),vy=-(26+(i*11)%18);
          const cx=vx*k,cy=vy*k+44*k*k;
          const sz=i%3===0?3:2;
          ctx.fillStyle=i%3===0?'#d6f4ff':i%2?'#527a96':'#233242';
          ctx.globalAlpha=fade*(1-k*k);
          ctx.fillRect(Math.round(cx-sz/2),Math.round(cy-sz/2),sz,sz);
        }
      }
      ctx.restore();
    }
    return true;
  }
  function fuelExplosionRaw(q){
    const ctx=q.ctx,z=q.z,reduced=q.reduced;
    if(z.armIn>0)return true;
    const age=-z.armIn,r=z.r||220,spread=reduced?1:Math.min(1,.45+age/165),n=reduced?4:8;
    ctx.globalAlpha*=Math.min(1,z.left/170);
    circle(ctx,r*spread,'#ec512b31','#ffbf79',3);
    for(let i=0;i<n;i++){
      const a=i*TAU/n;
      q.paintFx?.(ctx,'localFlame',Math.cos(a)*r*spread*.72,Math.sin(a)*r*spread*.72,46,age+i*45,{reduced});
    }
    return true;
  }
  function windBladeCrescent(ctx,width,thickness,color){
    const tip=-width*.64,controlX=-tip;
    ctx.beginPath();
    ctx.moveTo(tip,-width/2);
    ctx.quadraticCurveTo(controlX,0,tip,width/2);
    ctx.quadraticCurveTo(controlX-thickness*2,0,tip,-width/2);
    ctx.closePath();
    ctx.fillStyle=color;
    ctx.fill();
  }
  const WIND_PALETTE={wake:'rgba(110,205,255,.35)',outer:'#68bfff',mid:'#b4edff',core:'#f3fdff'};
  const FIRE_WIND_PALETTE={wake:'rgba(255,95,30,.38)',outer:'#ff5e1a',mid:'#ffb347',core:'#fff2b2'};
  const GOLD_WIND_PALETTE={wake:'rgba(255,210,70,.38)',outer:'#f59e0b',mid:'#fde047',core:'#fffbeb'};
  function windBladeRaw(q,palette){
    const {ctx,z,reduced,t}=q;
    if(q.warning||z.left<=0)return true;
    const pal=palette||WIND_PALETTE;
    const width=z.width||100;
    const distance=z.moveLeft==null?(z.length||0)*(reduced?1:clamp(.25+t.active/160)):0;
    const wake=Math.min(width*.46,Math.max(0,t.active)*.9);
    isolated(ctx,pixels=>{
      pixels.rotate(z.angle||0);
      pixels.translate(distance,0);
      if(!reduced&&wake>width*.12){
        pixels.save();
        pixels.translate(-wake,0);
        windBladeCrescent(pixels,width*.8,width*.11,pal.wake);
        pixels.restore();
      }
      windBladeCrescent(pixels,width,width*.24,pal.outer);
      windBladeCrescent(pixels,width,width*.13,pal.mid);
      windBladeCrescent(pixels,width,width*.06,pal.core);
    });
    return true;
  }

  function reverseEchoRaw(q){
    if(!q.warning)reverseSweep(q);
    return true;
  }
  function reverseSweep(q){
    const ctx=q.ctx,z=q.z,t=q.t,r=q.r;
      const turns=z.every&&z.ticks?z.ticks:1,spin=(z.every&&z.ticks?z.every:300)*turns,a0=z.bladeAngle||0,dir=z.spinDirection||1;
      if(t.active>spin+200)return;
      const p=Math.min(1,t.active/spin),fade=t.active>spin?1-(t.active-spin)/200:1,a=-(a0+dir*p*TAU*turns);
      ctx.save();
      ctx.globalAlpha*=.7*fade;
      ctx.lineCap='round';
      arc(ctx,r*.92,Math.min(a,a+dir*1.4),Math.max(a,a+dir*1.4),'rgba(181,228,255,.4)',10);
      ctx.rotate(a);
      line(ctx,0,0,r,0,'rgba(225,245,255,.9)',5);
      ctx.restore();
  }

  function galeRaw(q){
    const ctx=q.ctx,z=q.z,t=q.t,r=q.r,reduced=q.reduced;
      if(q.warning||!z.every||t.active>=z.every*z.ticks)return true;
      const beat=Math.floor(t.active/z.every),p=reduced?.4:t.beat,fade=1-p;
      ctx.save();
      ctx.globalAlpha*=fade;
      if(q.paintFx?.(ctx,'art656',0,0,r*96/44,t.beat*z.every,
        {left:(1-t.beat)*z.every,reduced,angle:-beat*.55})){
        ctx.restore();
        return true;
      }
      ctx.lineCap='round';
      circle(ctx,r,'rgba(181,228,255,.12)');
      arc(ctx,r,0,TAU,'rgba(181,228,255,.7)',2);
      for(let i=0;i<3;i++){
        const a=i*TAU/3-beat*.55-p*.7;
        arc(ctx,r*.94,a,a+.95,'rgba(171,225,255,.56)',8);
        arc(ctx,r*.96,a+.18,a+.95,'#eefaff',2.5);
      }
      ctx.restore();
      return true;
  }

  function zoneSeed(z){
    let h=0;const sid=String(z.id||'');
    for(let i=0;i<sid.length;i++)h=(h*31+sid.charCodeAt(i))>>>0;
    return h;
  }
  function seeded(z,k){return ((Math.sin(zoneSeed(z)*.0137+k*12.9898)*43758.5453)%1+1)%1;}
  function blade(q,x,len,alpha){
    if(!q.paintArt?.(q.ctx,'sabre',x+len/2,0,len*.36,Math.PI/2,alpha,0,1,len))sword(q.ctx,x,0,Math.PI/2,len,q.ink(.95*alpha));
  }
  function boomArt(key,o){
    o=o||{};
    return function(q){
      const ctx=q.ctx,size=q.r*1.9*(o.scale||1);
      if(drawBlastFx&&(o.blastKind||key==='bombExplosion')){
        const kind=o.blastKind||'bomber';
        const isBomber=kind==='bomber';
        drawBlastFx(ctx,kind,0,0,q.r*(o.scale||1),q.t.progress,zoneSeed(q.z),q.reduced,isBomber?{
          paintSprite:maxSize=>q.paintFx?.(ctx,key,0,0,maxSize,q.t.active,{left:q.z.left,reduced:q.reduced,group:o.group,height:maxSize*(o.aspect||1)})
        }:null);
        return;
      }
      if(o.filter)ctx.filter=o.filter;
      q.paintFx?.(ctx,key,0,0,size,q.t.active,{left:q.z.left,reduced:q.reduced,group:o.group,height:size*(o.aspect||1)});
      ctx.filter='none';
      arc(ctx,q.r,0,TAU,q.ink(.4),1.5);
    };
  }
  function flyingSabre(q){
    if(!q.z.moving)return standard(q);
    const ctx=q.ctx;
    ctx.save();
    if(q.z.look==='satelliteThrow')arc(ctx,q.r,0,TAU,q.ink(.55),2);
    ctx.rotate(q.z.angle||0);
    blade(q,-23,46,1);
    ctx.restore();
    return true;
  }
  function polyline(ctx,pts,color,width){
    ctx.beginPath();pts.forEach(function(p,i){if(i)ctx.lineTo(p[0],p[1]);else ctx.moveTo(p[0],p[1]);});
    ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();
  }
  function bowWave(q){
    const ctx=q.ctx,z=q.z,r=q.r,p=q.reduced?.5:q.t.progress,fade=1-p,R=r*(.55+.35*p);
    ctx.rotate(z.angle||0);ctx.translate(-r*.35,0);
    [-1,1].forEach(function(s){
      const g=ctx.createRadialGradient(r*.3,s*R*.75,0,r*.3,s*R*.75,r*.35*(.6+p));
      g.addColorStop(0,'rgba(205,192,170,'+(.4*fade).toFixed(3)+')');g.addColorStop(1,'rgba(205,192,170,0)');
      ctx.fillStyle=g;ctx.beginPath();ctx.arc(r*.3,s*R*.75,r*.35*(.6+p),0,TAU);ctx.fill();
    });
    for(let i=0;i<5;i++){
      const y=(i-2)*r*.2,x=-r*(.1+.5*p),l=r*(.35+.3*seeded(z,i));
      line(ctx,x,y,x-l,y,'rgba(255,255,255,'+(.5*fade).toFixed(3)+')',1.5);
    }
    arc(ctx,R,-1.1,1.1,q.ink(.4*fade),9);
    arc(ctx,R,-.9,.9,'rgba(255,255,255,'+(.85*fade).toFixed(3)+')',2.5);
  }
  function crackCircle(q){
    const ctx=q.ctx,z=q.z,r=q.r,life=clamp(z.left/500),grow=q.reduced?1:clamp(q.t.active/160),n=7,paths=[];
    const g=ctx.createRadialGradient(0,0,0,0,0,r);
    g.addColorStop(0,'rgba(40,24,12,'+(.35*life).toFixed(3)+')');g.addColorStop(1,'rgba(40,24,12,0)');
    ctx.fillStyle=g;ctx.beginPath();ctx.arc(0,0,r,0,TAU);ctx.fill();
    for(let i=0;i<n;i++){
      let a=(i+seeded(z,i)*.6)*TAU/n,x=Math.cos(a)*r*.06,y=Math.sin(a)*r*.06;
      const step=r*(.7+.25*seeded(z,i+20))*grow/5,pts=[[x,y]];
      for(let s=1;s<=5;s++){
        a+=(seeded(z,i*7+s)-.5)*.8;x+=Math.cos(a)*step;y+=Math.sin(a)*step;pts.push([x,y]);
        if(s===2){
          const b=a+(seeded(z,i+40)<.5?-.7:.7);
          paths.push({w:2,pts:[[x,y],[x+Math.cos(b)*step,y+Math.sin(b)*step],[x+Math.cos(b+.3)*step*1.8,y+Math.sin(b+.3)*step*1.8]]});
        }
      }
      paths.push({w:3.4,pts});
    }
    ctx.lineJoin='round';ctx.lineCap='round';
    paths.forEach(function(p){polyline(ctx,p.pts,q.ink(.16*life),7);});
    paths.forEach(function(p){polyline(ctx,p.pts,'rgba(24,14,8,'+(.85*life).toFixed(3)+')',p.w);});
    paths.forEach(function(p){polyline(ctx,p.pts,q.ink(.75*life),1);});
  }
  function quakeRing(q){
    const ctx=q.ctx,r=q.r,n=Math.max(6,Math.round(r*TAU/90));
    arc(ctx,r,0,TAU,q.ink(.35),2);
    for(let i=0;i<n;i++){
      const a=i*TAU/n;
      q.paintFx?.(ctx,'gatekeeperSlam',Math.cos(a)*r,Math.sin(a)*r,70,q.t.active,{left:q.z.left,reduced:q.reduced});
    }
  }
  // One slash per damage tick, each at its own seeded angle.
  function flurryCircle(q){
    const ctx=q.ctx,z=q.z,t=q.t,r=q.r;
    const beat=Math.floor(Math.max(0,t.active)/(z.every||120)),p=q.reduced?.5:t.beat,size=r*1.6;
    ctx.beginPath();ctx.arc(0,0,r,0,TAU);ctx.fillStyle=q.ink(.18*(1-p));ctx.fill();
    arc(ctx,r,0,TAU,q.ink(.55*(1-p)),2);
    ctx.save();ctx.rotate(seeded(z,beat)*TAU);ctx.globalAlpha*=1-p;
    q.paintArt?.(ctx,'crescent',0,0,size,0,1,0,1,size*.42);
    line(ctx,-r*.8,0,r*.8,0,'rgba(240,255,255,.9)',2.5*(1-p)+.5);
    ctx.restore();
  }
  function floorDrawing(q){
    const {ctx,z,t,ink}=q,outline=z.outline;
    if(!outline||outline.length<6)return;
    ctx.beginPath();ctx.moveTo(outline[0],outline[1]);
    for(let j=2;j<outline.length;j+=2)ctx.lineTo(outline[j],outline[j+1]);
    ctx.closePath();
    ctx.fillStyle=ink(.24*(1-t.progress));ctx.fill('evenodd');
    ctx.save();
    ctx.clip('evenodd');
    q.paintFx?.(ctx,'art467',0,0,q.r*2,t.active,{left:z.left,reduced:q.reduced});
    ctx.restore();
    ctx.strokeStyle=ink(.8*(1-t.progress));ctx.lineWidth=2.5;ctx.stroke();
  }
  // 삼위일체 검: three blades shoot out from the knight to the corners of a big triangle, then it flashes.
  function trinityTriangle(q){
    const ctx=q.ctx,z=q.z,t=q.t,R=q.r,a0=z.angle||0,warning=z.armIn>0;
    const grow=warning?t.charge:1,fade=warning?1:1-t.progress,inner=Math.min(R*.9,z.reach||R/2.6);
    const reach=inner+(R-inner)*(q.reduced?1:grow*grow*(3-2*grow));
    const corner=k=>{const a=a0+k*TAU/3;return [Math.cos(a)*reach,Math.sin(a)*reach];};
    ctx.save();
    ctx.beginPath();
    for(let k=0;k<3;k++){const c=corner(k);if(k)ctx.lineTo(c[0],c[1]);else ctx.moveTo(c[0],c[1]);}
    ctx.closePath();
    ctx.fillStyle=warning?q.ink(.06+.08*grow):'rgba(255,246,200,'+(.3*fade).toFixed(3)+')';ctx.fill();
    if(warning)ctx.setLineDash([8,6]);
    ctx.strokeStyle=warning?q.ink(.35+.4*grow):'rgba(255,240,170,'+(.95*fade).toFixed(3)+')';ctx.lineWidth=warning?2:4;ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha*=warning?.9:fade;
    if(!warning&&q.paintFx?.(ctx,'art457',0,0,R*2,t.active,{left:z.left,angle:a0+Math.PI/2,reduced:q.reduced})){
      ctx.restore();
      return true;
    }
    for(let k=0;k<3;k++){const a=a0+k*TAU/3;sword(ctx,0,0,a+Math.PI/2,reach,warning?'rgba(225,240,255,.85)':'rgba(255,248,215,.95)');}
    ctx.restore();
    return true;
  }
  function spiritCircle(q,n){
    const ctx=q.ctx,t=q.t,r=q.r,spin=q.reduced?0:t.active/400;
    ctx.beginPath();ctx.arc(0,0,r,0,TAU);ctx.fillStyle=q.ink(.08);ctx.fill();
    ctx.save();ctx.filter='hue-rotate(210deg) saturate(1.2)';
    for(let i=0;i<n;i++){
      const a=spin+i*TAU/n,d=n>1?r*.6:0;
      q.paintFx?.(ctx,'wispEscort',Math.cos(a)*d,Math.sin(a)*d,n>1?r*.6:r*1.3,t.active+i*110,{reduced:q.reduced});
    }
    ctx.restore();
  }
  function vortexCircle(q){
    const ctx=q.ctx,t=q.t,r=q.r;
    ctx.save();ctx.rotate(q.reduced?0:t.active/300);
    const drawn=tempestEra(q);
    ctx.restore();
    if(!drawn)arc(ctx,r,0,TAU,q.ink(.55),1.5);
  }
  function poisonCloud(q){
    const ctx=q.ctx,t=q.t,r=q.r,z=q.z,drift=q.reduced?0:t.active/2400;
    if(!q.paintFx?.(ctx,'art706',0,0,r*2*(48/42),t.active,{reduced:q.reduced,alpha:.9})){
      ctx.save();ctx.beginPath();ctx.arc(0,0,r,0,TAU);ctx.clip();
      for(let i=0;i<7;i++){
        const a=i*2.39996+drift*(i%2?1:-1),d=i?r*(.3+.35*seeded(z,i)):0,br=r*(.45+.2*seeded(z,i+7));
        const x=Math.cos(a)*d,y=Math.sin(a)*d,g=ctx.createRadialGradient(x,y,0,x,y,br);
        g.addColorStop(0,q.ink(.24));g.addColorStop(1,q.ink(0));
        ctx.fillStyle=g;ctx.beginPath();ctx.arc(x,y,br,0,TAU);ctx.fill();
      }
      ctx.restore();
    }
    groundDisk(ctx,r,q.ink(.06),q.ink(.42));
    for(let i=0;i<5;i++){
      const a=i*2.39996,d=r*Math.sqrt((i+.5)/5)*.8;
      q.paintFx?.(ctx,'poisonBubble',Math.cos(a)*d,Math.sin(a)*d,r*.5,(t.active+i*170)%400,{reduced:q.reduced});
    }
  }
  function glowLine(q,f){
    const ctx=q.ctx,len=f.len,w=f.w,life=clamp(q.z.left/600);
    if(q.paintFx?.(ctx,'lightTrail',len/2,0,len,q.t.active,{height:w,reduced:q.reduced}))return;
    line(ctx,0,0,len,0,q.ink(.18*life),w);
    line(ctx,0,0,len,0,q.ink(.5*life),Math.max(3,w*.35));
    line(ctx,0,0,len,0,'rgba(255,255,240,'+(.9*life).toFixed(3)+')',2);
  }
  function threadLine(q,f){
    const ctx=q.ctx,t=q.t,len=f.len;
    ctx.lineCap='round';
    line(ctx,0,0,len,0,q.ink(.22),f.w);
    line(ctx,0,0,len,0,q.ink(.25),6);
    line(ctx,0,0,len,0,'rgba(245,255,255,.85)',1.6);
    if(q.reduced)return;
    for(let i=0;i<3;i++){
      const u=(t.active/900+i/3)%1;
      ctx.beginPath();ctx.arc(len*u,0,2+1.5*Math.sin(Math.PI*u),0,TAU);ctx.fillStyle='rgba(255,255,255,.9)';ctx.fill();
    }
  }
  function bindingLine(q,f){
    const key=q.z.look==='needleBinding'?'art420':'art425';
    if(q.paintFx?.(q.ctx,key,f.len/2,0,f.len,q.time,{height:f.w,reduced:q.reduced}))return;
    threadLine(q,f);
  }
  function netLine(q,f){
    const ctx=q.ctx,len=f.len,h=Math.max(8,f.w*.45),s=Math.max(12,Math.min(24,h*1.4));
    const tileH=h*2.2,step=Math.max(48,tileH*3),count=Math.max(1,Math.ceil(len/step)),segLen=len/count;
    let painted=!!q.paintFx;
    for(let i=0;i<count&&painted;i++){
      painted=q.paintFx(ctx,'art701',(i+0.5)*segLen,0,segLen,q.t.active,{height:tileH,reduced:q.reduced,alpha:.92});
    }
    if(painted){
      [-h,h].forEach(function(y){line(ctx,0,y,len,y,q.ink(.55),1.5);});
      return;
    }
    ctx.save();
    ctx.beginPath();ctx.rect(0,-h,len,2*h);ctx.fillStyle=q.ink(.06);ctx.fill();ctx.clip();
    ctx.beginPath();
    for(let x=-2*h;x<len+2*h;x+=s){ctx.moveTo(x,-h);ctx.lineTo(x+2*h,h);ctx.moveTo(x+2*h,-h);ctx.lineTo(x,h);}
    ctx.strokeStyle=q.skinCut?cutEdge(q,.55):'rgba(235,252,255,.55)';ctx.lineWidth=1.2;ctx.stroke();
    ctx.restore();
    [-h,h].forEach(function(y){line(ctx,0,y,len,y,q.ink(.8),2);});
  }
  function boltLine(q,f){
    const ctx=q.ctx,z=q.z,t=q.t,len=f.len,w=f.w,amp=Math.max(10,w*.7);
    const flick=q.reduced?0:Math.floor(t.active/60),n=Math.max(6,Math.round(len/16)),pts=[],forks=[];
    for(let i=0;i<=n;i++){const u=i/n;pts.push([len*u,(seeded(z,i+flick*31)-.5)*amp*1.6*Math.sin(Math.PI*u)]);}
    [.3,.62].forEach(function(u,k){
      const p=pts[Math.round(u*n)],dir=seeded(z,k+flick*7)<.5?-1:1,fork=[p];
      for(let j=1;j<=3;j++)fork.push([p[0]+j*len/n*.9,p[1]+dir*j*amp*.35+(seeded(z,j*5+k+flick)-.5)*amp*.4]);
      forks.push(fork);
    });
    ctx.save();ctx.lineJoin='round';
    ctx.beginPath();ctx.rect(0,-w/2,len,w);ctx.fillStyle=q.ink(.17);ctx.fill();ctx.clip();
    ctx.globalAlpha*=q.reduced?1:.75+.25*seeded(z,flick*3+1);
    polyline(ctx,pts,q.ink(.25),9);
    forks.forEach(function(p){polyline(ctx,p,q.ink(.6),1.6);});
    polyline(ctx,pts,q.ink(.85),3.2);
    polyline(ctx,pts,'rgba(255,255,255,.95)',1.3);
    ctx.restore();
    [0,len].forEach(function(x){q.paintFx?.(ctx,'electrifiedMark',x,0,Math.min(40,w*1.4),t.active,{reduced:q.reduced});});
  }
  function chainLine(q,f){
    const ctx=q.ctx,len=f.len,h=Math.max(12,Math.min(22,f.w*.9)),step=h*1.6,n=Math.max(1,Math.ceil(len/step));
    line(ctx,0,0,len,0,q.ink(.3),h*.7);
    let painted=true;
    for(let i=0;i<n&&painted;i++)painted=q.paintArt?.(ctx,'wardenChain',Math.min(len-h,step*(i+.5)),0,h*2,0,1,0,1,h);
    if(!painted)line(ctx,0,0,len,0,q.ink(.85),3);
  }
  // Swords stuck point-down along the path, kept upright on screen whatever the line's angle.
  function plantedSwords(q,f){
    const ctx=q.ctx,z=q.z,t=q.t,len=f.len,n=Math.max(2,Math.round(len/34)),h=Math.max(30,Math.min(44,f.w*1.2)),down=Math.PI/2-(z.angle||0);
    line(ctx,0,0,len,0,q.ink(.22),Math.max(4,f.w*.25));
    for(let i=0;i<n;i++){
      const pop=q.reduced?1:clamp((t.active-i*25)/90);
      if(pop<=0)continue;
      ctx.save();ctx.translate(len*(i+.5)/n,(seeded(z,i)-.5)*f.w*.4);ctx.rotate(down+(seeded(z,i+9)-.5)*.3);
      ctx.beginPath();ctx.ellipse(0,0,2.5,7,0,0,TAU);ctx.fillStyle='rgba(10,14,22,'+(.45*pop).toFixed(3)+')';ctx.fill();
      blade(q,-h*.85-(1-pop)*28,h,pop);
      ctx.restore();
    }
  }
  // Flies out and back over the zone's life, like the thrown blade.
  function boomerangLine(q,f){
    const ctx=q.ctx,t=q.t,len=f.len,p=q.reduced?.5:t.progress,x=len*(1-Math.abs(1-2*p)),size=Math.min(70,Math.max(36,f.w*1.4));
    line(ctx,0,0,x,0,q.ink(.25),3);
    ctx.save();ctx.translate(x,0);ctx.rotate(q.reduced?0:t.active/45);
    if(!q.paintFx?.(ctx,'moonBlade',0,0,size,t.active,{reduced:q.reduced}))arc(ctx,size*.4,0,Math.PI*1.4,q.ink(.9),4);
    ctx.restore();
  }
  function shardLine(q,f){
    const ctx=q.ctx,travel=f.travel,fade=f.fade;
    line(ctx,Math.max(0,travel-50),0,travel,0,q.ink(.35*fade),2);
    if(!q.paintArt?.(ctx,'glassShot',travel,0,16,Math.PI/2,fade,0,1,36))line(ctx,travel-12,0,travel,0,q.ink(.95),4);
  }
  function gustCone(q){
    const ctx=q.ctx,t=q.t,f=coneFrame(q),len=f.len,half=f.half,reach=q.reduced?len:len*clamp((t.active+60)/220);
    ctx.beginPath();ctx.moveTo(0,0);ctx.arc(0,0,reach,-half,half);ctx.closePath();ctx.fillStyle=q.ink(.1);ctx.fill();
    for(let i=0;i<5;i++){
      const a=-half+2*half*(i+.5)/5,d=reach*(.55+.07*((i*3)%5));
      q.paintFx?.(ctx,'windWispAnimation',Math.cos(a)*d,Math.sin(a)*d,Math.min(64,len*.35),t.active+i*60,{angle:a,reduced:q.reduced});
    }
  }

  function drawReuse(q,spec){
    const ctx=q.ctx,z=q.z,t=q.t,r=q.r,ink=q.ink;
    if(z.kind==='line'&&!spec.line)return false;
    ctx.save();
    ctx.globalAlpha*=t.fade;
    ctx.lineCap='round';
    if(z.kind==='line'){
      spec.line(q,lineFrame(q));
    }else if(spec.boom){
      boomArt(spec.boom.key,spec.boom)(q);
    }else if(spec.areaArt){
      if(!spec.areaArt(q))arc(ctx,r,0,TAU,ink(.55),1.5);
    }else{
      if(!spec.ownsBoundary)arc(ctx,r,0,TAU,ink(.2),1);
      if(spec.circle)spec.circle(q);
    }
    ctx.restore();
    return true;
  }
  // Skills that reuse existing art. Armed (or unable to draw their shape) they
  // show the plain outline.
  function reuse(spec){
    return {tint:spec.tint,draw:generic,raw:function(q){
      if(q.warning&&spec.hideWarn)return true;
      if(!q.warning&&drawReuse(q,spec))return true;
      return q.z.echo?standard(q):plain(q);
    }};
  }
  function kinds(lineFn,coneFn,circleFn){
    return function(q){
      const k=q.z.kind;
      if(k==='line')(lineFn||slashLineDraw)(q,lineFrame(q));
      else if(k==='cone'){if(coneFn)coneFn(q);else coneSweepDraw(q,coneFrame(q));}
      else (circleFn||ringBurstDraw)(q);
    };
  }
  const generic=kinds();
  function genericWarn(q){
    const z=q.z,L=q.L;
    if(z.kind==='line'){
      if(L.warnLine)L.warnLine(q);
      else if(z.warn)dashedLineWarn(q);
    }else if(q.r){
      if(L.warnRing)L.warnRing(q);
      else ringWarn(q);
    }
  }
  function standard(q){
    const ctx=q.ctx,z=q.z,L=q.L,t=q.t,warning=q.warning;
    if(warning&&L.warn==='hidden')return true;
    ctx.save();
    ctx.globalAlpha*=warning?1:t.fade;
    ctx.lineCap='round';
    if(!warning&&z.kind==='circle'&&L.prop&&L.prop(q)){ctx.restore();return true;}
    if(warning&&L.warnFx&&L.warnFx(q)){ctx.restore();return true;}
    if(warning){
      if(z.echo){
        echoWarn(q);
      }else genericWarn(q);
      ctx.restore();return true;
    }
    if(z.echo&&z.echoLead!==false)drawEchoCaster(ctx,z,t,q.ink,q.ghost,q.reduced);
    if(!paintZoneSheet(q))L.draw(q);
    ctx.restore();return true;
  }
  const CIRCLE_SHEETS={
    sonicBlast:'art459',lightspeedSlash:'art460',driftSpark:'art469',satelliteThrow:'art471',
    brinkRoar:'art472',echoMark:'art474',miniRing:'art476',catSpirit:'art483',endlessTrail:'art484',
    scratchTicket:'art488',jackpotOverdrive:'art498',risingFervor:'art499',
    overflowingCup:'art508',titanSteps:'art516',
    slamCenter:'art644',decoyFinalBlast:'art645',exhaustRing:'art646',reignite:'art647',
    iceBreak:'art651',wallImpact:'art652',ghostSlam:'art653',igniteBurst:'art654',
    accelOverload:'art658',twinCrossBlast:'art661',
    turretDrop:'art662',boomerangSplit:'art666',parryDash:'art669',highwayDash:'art670',
    blinkPinball:'art671',ghostRampage:'art672',exhaustPandemic:'art675',veilReflect:'art676',
    stormTrail:'stormTrailZone',synAnomalyGlitch:'glitchAnomalyPulse',elementalistVine:'elementalistVineZone',
  };
  const RING_BURST_TAGS={
    crimsonWave:'bloodFuelAura',crimsonLord:'bloodFuelAura',bloodBoil:'bloodFuelAura',crimsonBlades:'bloodFuelAura',
    radiantNova:'healPulseNova',immortalDawn:'healPulseNova',healRadiantEnd:'healPulseNova',cleansePulse:'healPulseNova',healRadiantBlade:'healPulseNova',
    ghostHaunt:'ghostSpiritWave',ghostOrb:'ghostSpiritWave',ghostSpectral:'ghostSpiritWave',
    veilDischarge:'bladeVeilAura',veilShatter:'bladeVeilAura',veilRazorAura:'bladeVeilAura',veilOrbit:'bladeVeilAura',veilRetaliate:'bladeVeilAura',
    decoyBlink:'decoyVortexPulse',golemSlam:'decoyVortexPulse',decoyVortex:'decoyVortexPulse',
  };
  // Radius in a 96px cell at the visible edge (at impact for one-shot art).
  // A zero means the sheet is contact/marker art with no area to mark.
  // Omitted sheets still need the boundary to show all of the live area.
  const SHEET_RADII={
    art459:44,art460:44,art469:42,art471:43,art472:44,art474:43,art476:45,
    art483:44,art484:43,art488:44,art495:43,art497:42,art498:44,art499:43,
    art508:44,art516:43,art644:42,art645:44,art646:44,art647:0,
    art651:0,art652:0,art653:45,art654:0,art658:43,art661:45,
    art662:44,art666:43,art669:0,art670:44,art672:43,art675:0,art676:0,
    stormTrailZone:44,bloodFuelAura:44,healPulseNova:44,ghostSpiritWave:44,
    bladeVeilAura:44,needleSplinterBurst:44,glitchAnomalyPulse:44,
    elementalistVineZone:44,decoyVortexPulse:44,
  };
  const LINE_SHEETS={lightThread:'art458',lightningLink:'art463',eraOfIaido:'art504',eraOfCross:'art505',dashFlame:'art659'};
  const TICK_SHEETS={allyStake:'art466',shadowSoul:'art482',eraOfTurret:'art501'};
  function paintZoneSheet(q){
    const {ctx,z,t,reduced,paintFx}=q;
    if(z.tag==='bank'&&z.kind==='circle'){
      return !!paintFx?.(ctx,'art668',0,0,Math.max(24,q.r*2.4),t.active,{angle:z.angle||0,left:z.left,reduced});
    }
    const lineKey=z.look==='lightningLink'
      ?(z.tag==='blinkBolt'?'art678':z.skill==='turretLink'?'art663':z.skill==='currentLink'?'art463':null)
      :(z.look==='iaido'&&z.spiritBomb?'art674':LINE_SHEETS[z.look]);
    if(lineKey&&z.kind==='line'){
      ctx.save();
      const {len,w}=lineFrame(q);
      const drawn=paintFx?.(ctx,lineKey,len/2,0,len,t.active,{height:Math.max(w,12),left:z.left,reduced});
      ctx.restore();
      return drawn;
    }
    const burstKey=z.look==='ringBurst'
      ?(z.tag==='splinter'?(z.skill==='needleRain'?'needleSplinterBurst':null):RING_BURST_TAGS[z.tag]):null;
    const key=z.tag==='jokerBlast'?'art495':(z.look==='iaido'&&z.tag==='iaidoBlink'?'art667':(burstKey||CIRCLE_SHEETS[z.look]));
    if(!key||z.kind!=='circle')return false;
    const age=z.look==='lightspeedSlash'&&z.every>0?t.active%z.every:t.active;
    const left=key==='art460'&&z.every>0?Math.min(z.left,z.every-age):z.left;
    const radius=SHEET_RADII[key];
    if(z.look==='stormTrail'){
      const clipR=q.r*stormTrailClipRatio(z,t);
      if(clipR<=0)return true;
      if(clipR<q.r){
        ctx.save();
        ctx.beginPath();
        ctx.arc(0,0,clipR,0,TAU);
        ctx.clip();
        const drawn=paintFx?.(ctx,key,0,0,radius?q.r*96/radius:q.r*2,age,{left,reduced});
        ctx.restore();
        return !!drawn;
      }
    }
    if(!paintFx?.(ctx,key,0,0,radius?q.r*96/radius:q.r*2,age,{left,reduced}))return false;
    if(radius==null)groundDisk(ctx,q.r,'transparent',q.ink(.32));
    return true;
  }

  // Signature skill accents per sword skin (docs/SKIN_DESIGN.md). Hit shapes stay as they are.
  const SKIN_SIG={
    iaido:{skin_swordsaint_blade:function(q){
      const z=q.z,ctx=q.ctx;if(z.kind!=='line'||z.armIn>0)return;
      ctx.rotate(z.angle||0);if(z.centered)ctx.translate(-(z.length||0)/2,0);
      ctx.translate(z.length||100,0);
      const k=Math.min(1,(z.age||0)/450);if(k>=1)return;
      for(let i=0;i<(q.reduced?1:3);i++){
        const w=Math.max(0,k-i*.15);if(w<=0)continue;
        const r=16+w*70,a=1-w;
        [0,TAU*.36,TAU*.64].forEach(function(at,j){
          const span=j?.55:.9;
          arc(ctx,r,at-span/2,at+span/2,`rgba(42,28,16,${(a*.9).toFixed(3)})`,6);
          arc(ctx,r,at-span/2,at+span/2,`rgba(217,164,65,${a.toFixed(3)})`,3.5);
        });
      }
    }},
    crossScar:{skin_crimson_sovereign:function(q){
      const z=q.z,ctx=q.ctx;if(z.kind!=='line'||z.armIn>0||(z.age||0)>500)return;
      ctx.rotate(z.angle||0);if(!z.centered)ctx.translate((z.length||0)/2,0);
      ctx.rotate(-(z.angle||0));
      const a=1-(z.age||0)/500,s=16;
      ctx.globalAlpha*=a;ctx.fillStyle='#e8b23a';ctx.strokeStyle='#5a1010';ctx.lineWidth=2;
      ctx.beginPath();ctx.moveTo(-s,s*.45);ctx.lineTo(-s,-s*.2);ctx.lineTo(-s*.5,s*.15);ctx.lineTo(0,-s*.55);
      ctx.lineTo(s*.5,s*.15);ctx.lineTo(s,-s*.2);ctx.lineTo(s,s*.45);ctx.closePath();ctx.fill();ctx.stroke();
      ctx.fillStyle='#d4143c';ctx.beginPath();ctx.arc(0,s*.18,s*.16,0,TAU);ctx.fill();
    }},
    needleFlight:{skin_astral_eclipse:function(q){
      const ctx=q.ctx;ctx.rotate(q.z.angle||0);
      const tail=q.reduced?30:70;
      const g=ctx.createLinearGradient(-tail,0,0,0);g.addColorStop(0,'rgba(169,151,255,0)');g.addColorStop(1,'rgba(228,220,255,.85)');
      ctx.fillStyle=g;ctx.beginPath();ctx.moveTo(-tail,0);ctx.lineTo(-4,-4);ctx.lineTo(4,0);ctx.lineTo(-4,4);ctx.closePath();ctx.fill();
      if(!q.reduced){ctx.fillStyle='rgba(255,246,200,.9)';for(let i=0;i<3;i++){const x=-14-i*16,y=Math.sin((q.z.age||0)/60+i*2)*4;ctx.fillRect(x-1,y-1,2,2);}}
    }},
    sawThrow:{skin_prism_kaleidoscope:function(q){
      const z=q.z,ctx=q.ctx;
      let r=z.r||24;
      if(z.kind==='line'){
        ctx.rotate(z.angle||0);if(z.centered)ctx.translate(-(z.length||0)/2,0);
        const len=z.length||100;r=Math.max(24,(z.width||24)/2);
        ctx.translate(q.reduced?len:len*clamp(q.t.progress),0);
      }
      ctx.rotate(q.reduced?0:(z.age||0)/90);
      const colors=['255,90,122','255,210,74','94,227,154','92,200,255','176,123,255','255,120,200'];
      for(let i=0;i<6;i++){
        ctx.fillStyle=`rgba(${colors[i]},.5)`;
        ctx.beginPath();ctx.moveTo(0,0);ctx.arc(0,0,r*.95,i*TAU/6,(i+1)*TAU/6);ctx.closePath();ctx.fill();
      }
    }},
  };
  // Returns false only when the zone has no registered look.
  function draw(ctx,z,{tint='120,230,220',skinCut,skinId,reduced=false,time,paintGhost,paintArt,paintFx,paintSilhouette,paintAfterSpin,paintBlade}={}) {
    const L=LOOKS[z.look];
    if(!L)return false;
    if(z.left<=0&&!L.always)return true;
    const armIn=(L.linger?z.armIn-z.every:z.armIn)-(reduced?0:(z.scarSweep||0)/2);
    const color=skinCut?.body||colorOf(z,L,tint);
    const q={ctx,z,L,t:timing(z,armIn),warning:armIn>0,r:z.r||0,skinCut,reduced,tint,time,paintGhost,paintArt,paintFx,paintSilhouette,paintAfterSpin,paintBlade,color,ink:a=>`rgba(${color},${a})`};
    q.ghost=opts=>{
      if(paintGhost){paintGhost(ctx,opts||{});return;}
      fallbackGhost(ctx,q.ink,opts);
    };
    const sig=skinId&&SKIN_SIG[z.look]?SKIN_SIG[z.look][skinId]:null,base=sig&&z.left>0?ctx.getTransform():null;
    const drawn=L.raw?L.raw(q):standard(q);
    if(base){ctx.save();ctx.setTransform(base);sig(q);ctx.restore();}
    const tickKey=TICK_SHEETS[z.look];
    if(tickKey&&z.impactAge>=0){
      const duration=z.look==='eraOfTurret'?240:220;
      if(z.impactAge<duration)paintFx?.(ctx,tickKey,0,0,q.r*2,z.impactAge,{left:duration-z.impactAge,reduced});
    }
    return drawn;
  }
  const LOOKS={};
  function def(names,spec){names.split(' ').forEach(function(n){LOOKS[n]=spec;});}
  const GOLD='255,224,118',ORANGE='255,152,82',ORANGE2='251,146,60',FROST='166,226,255',VIOLET='196,172,255',GREEN='136,228,142';
  const circleOnly=function(fn){return kinds(null,null,fn);};
  def('ringBurst slashLine coneSweep',{draw:generic});
  def('plain',{raw:plainRaw,draw:generic});
  def('outline',{raw:plain});
  def('hidden',{always:true,raw:function(){return true;}});
  [['synCritWave','255,107,107'],['synResonance','125,211,252'],['synSummonPulse','192,132,252'],
    ['synDemoEcho','251,113,133'],['synDemoMega','251,113,133'],['synDomPulse','167,139,250'],
    ['synResolveWave','134,239,172'],['synLifeWave','244,63,94']].forEach(function(p){LOOKS[p[0]]={tint:p[1],raw:plainRaw,draw:generic};});
  function waveBurstLook(key){
    return function(q){
      const ctx=q.ctx,z=q.z,tint=q.L.tint,rad=z.r||180;
      const total=Math.max(1,z.age+z.left),fade=1-Math.max(0,Math.min(1,z.age/total));
      if(q.paintFx?.(ctx,key,0,0,rad*2*(48/44),z.age,{left:z.left,reduced:q.reduced,alpha:.95})){
        arc(ctx,rad,0,TAU,`rgba(${tint},${(.35*fade).toFixed(3)})`,1.5);
        return true;
      }
      return plainRaw(q);
    };
  }
  def('synSpeedWave',{always:true,tint:'251,191,36',raw:waveBurstLook('art699')});
  def('synWindWave',{always:true,tint:'94,234,212',raw:waveBurstLook('art710')});

  // Zone looks drawn straight from the server snapshot (no echo or warning pass).
  def('synDomBind',{always:true,tint:'167,139,250',raw:function(q){
    const ctx=q.ctx,z=q.z,tint=q.L.tint,rad=z.r||750;
    const total=Math.max(1,z.age+z.left),u=Math.max(0,Math.min(1,z.age/total)),fade=1-u;
    const painted=q.paintFx?.(ctx,'art707',0,0,rad*2*(48/42),z.age,{left:z.left,reduced:q.reduced,alpha:.95});
    ctx.save();
    if(!painted){
      ctx.strokeStyle=`rgba(${tint},${(.75*fade).toFixed(3)})`;ctx.lineWidth=4*fade+1.5;
      ctx.beginPath();ctx.arc(0,0,rad*(.2+.8*u),0,TAU);ctx.stroke();
    }
    ctx.strokeStyle=`rgba(233,213,255,${(.45*fade).toFixed(3)})`;ctx.lineWidth=1.5;
    ctx.beginPath();ctx.arc(0,0,rad,0,TAU);ctx.stroke();
    ctx.restore();return true;
  }});
  def('synResolveAegis',{always:true,tint:'253,224,71',raw:function(q){
    const ctx=q.ctx,z=q.z,tint=q.L.tint,reduced=q.reduced;
    const pulse=reduced?.5:.5+.5*Math.sin(q.time/80),spin=reduced?0:q.time/220,rad=z.r||200;
    const painted=q.paintFx?.(ctx,'art708',0,0,rad*2*(48/44),q.time,{reduced,alpha:.95});
    ctx.save();
    ctx.fillStyle=`rgba(${tint},${(painted?.05:.06+.04*pulse).toFixed(3)})`;ctx.beginPath();ctx.arc(0,0,rad,0,TAU);ctx.fill();
    ctx.strokeStyle=`rgba(${tint},${(painted?.5:.75+.2*pulse).toFixed(3)})`;ctx.lineWidth=painted?1.5:3;ctx.beginPath();ctx.arc(0,0,rad,0,TAU);ctx.stroke();
    if(!painted){
      ctx.strokeStyle='rgba(255,251,224,.85)';ctx.lineWidth=2.5;
      for(let i=0;i<6;i++){const a=spin+i*TAU/6;ctx.beginPath();ctx.arc(0,0,rad+5,a-.22,a+.22);ctx.stroke();}
    }
    ctx.restore();return true;
  }});
  def('synSolarPillar',{always:true,tint:'251,146,60',raw:function(q){
    const ctx=q.ctx,z=q.z,tint=q.L.tint;
    const total=Math.max(1,z.age+z.left),u=Math.max(0,Math.min(1,z.age/total)),fade=1-u,rad=z.r||130;
    const tr=ctx.getTransform?.(),screenY=tr&&tr.d?tr.f/tr.d:0;
    const topY=-Math.max(rad*1.75,screenY+40);
    const fall=q.reduced?1:Math.min(1,z.age/60);
    const clipBottom=topY+(rad*.45-topY)*fall;
    ctx.save();
    ctx.fillStyle=`rgba(255,214,102,${(.32*fade).toFixed(3)})`;ctx.beginPath();ctx.arc(0,0,rad*(.45+.55*u),0,TAU);ctx.fill();
    ctx.strokeStyle=`rgba(${tint},${(.9*fade).toFixed(3)})`;ctx.lineWidth=3;ctx.beginPath();ctx.arc(0,0,rad,0,TAU);ctx.stroke();
    ctx.save();
    if(!q.reduced&&fall<1){
      ctx.beginPath();ctx.rect(-rad*1.5,topY,rad*3,clipBottom-topY);ctx.clip();
    }
    if(z.age<total*.78){
      const extFade=Math.max(0,1-z.age/(total*.78)),joinY=-rad*1.65;
      if(joinY>topY){
        const bw=rad*.48*(.5+.5*extFade),cw=rad*.2*(.5+.5*extFade);
        ctx.fillStyle=`rgba(251,146,60,${(.55*extFade).toFixed(3)})`;ctx.fillRect(-bw/2,topY,bw,joinY-topY+rad*.2);
        ctx.fillStyle=`rgba(255,246,204,${(.8*extFade).toFixed(3)})`;ctx.fillRect(-cw/2,topY,cw,joinY-topY+rad*.2);
      }
    }
    if(!q.paintFx?.(ctx,'solarPillar',0,-rad*.75,rad*2,z.age,{left:z.left,reduced:q.reduced})){
      ctx.fillStyle=`rgba(255,244,196,${(.45*fade).toFixed(3)})`;ctx.fillRect(-rad*.28,topY,rad*.56,-topY);
    }
    ctx.restore();
    ctx.restore();return true;
  }});
  def('lob',{always:true,raw:function(q){
    const ctx=q.ctx,z=q.z,reduced=q.reduced;
    if(z.castX==null)return plain(q);
    // 보복 포화: a blade arcs from where I was hit and lands on its target.
    const tint=q.tint,sx=z.castX-z.x,sy=z.castY-z.y,flight=Math.max(1,z.age+z.armIn),u=Math.max(0,Math.min(1,z.age/flight));
    ctx.save();
    if(u<1){
      const dist=Math.hypot(sx,sy),lift=(40+Math.min(140,dist*.5))*Math.sin(Math.PI*u);
      const bx=sx*(1-u),by=sy*(1-u)-lift;
      ctx.fillStyle='rgba(0,0,0,.25)';ctx.beginPath();ctx.ellipse(sx*(1-u),sy*(1-u),7,3,0,0,7);ctx.fill();
      ctx.translate(bx,by);ctx.rotate(reduced?0:z.age/40);
      if(!reduced){ctx.shadowColor=`rgb(${tint})`;ctx.shadowBlur=10;}
      if(!q.paintFx?.(ctx,'art414',0,0,44,z.age,{reduced})) {
        ctx.strokeStyle='#e9fffb';ctx.lineWidth=3;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(-18,0);ctx.lineTo(18,0);ctx.stroke();
        ctx.strokeStyle=`rgba(${tint},.9)`;ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(0,-10);ctx.lineTo(0,10);ctx.stroke();
      }
    }else{
      const f=Math.max(0,Math.min(1,z.left/200));
      ctx.globalAlpha=f;ctx.strokeStyle=`rgba(${tint},.9)`;ctx.lineWidth=2;
      ctx.beginPath();ctx.arc(0,0,(z.r||40)*(1.3-.5*f),0,7);ctx.stroke();
    }
    ctx.restore();return true;
  }});
  def('afterSpin',{always:true,raw:function(q){
    q.ctx.save();
    if(q.paintAfterSpin)q.paintAfterSpin(q.ctx,q.z);
    q.ctx.restore();return true;
  }});
  const CHEST_ART={gambler:'gamblerChest',mystery:'mysteryBox',vending:'vendingMachine'};
  function renderArt(paint){return {always:true,raw:function(q){paint(q);return true;}};}
  def('chestOpen',renderArt(function(q){q.paintFx?.(q.ctx,CHEST_ART[q.z.variant],0,0,(q.z.r||22)*2.5,q.z.age,{left:q.z.left,reduced:q.reduced});}));
  def('boulderRoll',renderArt(function(q){
    if(!q.paintFx?.(q.ctx,'giantBoulder',0,0,q.r*64/28,q.z.age,{reduced:q.reduced})){
      circle(q.ctx,q.r,'#414a56',q.ink(.65),2);
    }
  }));
  def('tempestSweep',renderArt(function(q){q.paintFx?.(q.ctx,'bladeTempest',0,0,q.r*96/43,q.z.age,{reduced:q.reduced,alpha:Math.min(1,q.z.left/120)});}));
  def('giantShatterBurst',renderArt(function(q){q.paintFx?.(q.ctx,'giantSwordShards',0,0,q.z.r*2,q.z.age,{left:q.z.left,reduced:q.reduced});}));
  def('magicalGirlStar',renderArt(function(q){q.paintFx?.(q.ctx,'magicalGirlStar',0,0,q.z.r*2,q.z.age,{left:q.z.left,reduced:q.reduced});}));
  def('devourerStar',renderArt(function(q){q.paintFx?.(q.ctx,'art412',0,0,q.z.r*2,q.z.age,{left:q.z.left,reduced:q.reduced});}));
  function tamedCircle(poison){
    return renderArt(function(q){
      const ctx=q.ctx,z=q.z;
      ctx.save();
      const warning=z.armIn>0;
      if(warning)ctx.setLineDash([8,7]);
      const fill=warning?null:poison?'#7954bf44':'#7be8e455';
      ctx.beginPath();ctx.arc(0,0,Math.max(0,z.r),0,TAU);
      if(fill){ctx.fillStyle=fill;ctx.fill();}
      ctx.strokeStyle='#a6e9fc';ctx.lineWidth=1.8;ctx.stroke();
      ctx.restore();
    });
  }
  def('tamedRift',tamedCircle(false));
  def('tamedPoison',tamedCircle(true));
  function propArt(key,offset){
    return renderArt(function(q){q.paintFx?.(q.ctx,key,0,offset,q.z.r*2,q.z.age,{alpha:Math.min(1,q.z.left/140),reduced:q.reduced});});
  }
  function resultArt(key,offset=-56,fallback){
    return renderArt(q=>{
      const {ctx,z,reduced,paintFx}=q,alpha=Math.min(1,z.left/130);
      if(!paintFx?.(ctx,key,0,offset,z.r*2,z.age,{left:z.left,variant:z.variant,reduced,alpha})&&fallback){
        paintFx?.(ctx,fallback,0,offset,z.r*2,z.age,{reduced,alpha});
      }
    });
  }
  def('buffRoulette',resultArt('art477',-56,'buffRoulette'));
  def('fateCoin',renderArt(q=>{
    const {ctx,z,reduced,paintFx}=q;
    const frame=z.variant==null?undefined:(reduced||z.age>=240?z.variant+2:Math.floor(z.age/65)%2);
    if(frame==null||!paintFx?.(ctx,'art481',0,-56,z.r*2,z.age,{frame,reduced,alpha:Math.min(1,z.left/130)})){
      paintFx?.(ctx,'fateCoin',0,-56,z.r*2,z.age,{reduced});
    }
  }));
  def('bewilderedContact',resultArt('art464',0));
  def('shadowTrapContact',resultArt('art468',0));
  def('cloneSwapEscape',resultArt('art470',0));
  def('phoenixRebirth',resultArt('art473',0));
  def('bossTransformForm',resultArt('art475',0));
  def('bloodLotteryJackpot',resultArt('art479'));
  def('skillCopierOrigin',resultArt('art480',0));
  def('chaosBladeMode',resultArt('art485'));
  def('bluffGuardProc',resultArt('art486',0));
  def('doubleOrNothingStreak',resultArt('art489'));
  def('slotMachineReel',renderArt(q=>{
    const {ctx,z,paintFx,reduced}=q;
    const spinning=!reduced&&z.age<240;
    const alpha=Math.min(1,z.left/100);
    for(let i=0;i<3;i++){
      const frame=spinning?3:Math.floor(z.variant/Math.pow(3,i))%3;
      paintFx?.(ctx,'art490',(i-1)*24,-56,z.r*2,z.age,{frame,alpha,reduced});
    }
  }));
  def('goldenCoinEdge',resultArt('art492'));
  def('cursedDiceRoll',resultArt('art493'));
  def('casinoRoyaleRule',renderArt(q=>{
    const {ctx,z,paintFx,reduced}=q;
    const age=z.age||0,left=z.left||0,result=((z.variant||0)%5+5)%5;
    const alpha=Math.min(1,Math.max(0,left/320));
    const spinMs=1150,spinning=!reduced&&age<spinMs;
    const stopAge=Math.max(0,age-spinMs);
    const size=68;
    ctx.save();
    ctx.translate(0,-62);
    if(!spinning&&result===4&&!reduced){
      const glowA=Math.max(0,0.55-stopAge/1000)*alpha;
      if(glowA>0.01){
        ctx.save();
        ctx.globalCompositeOperation='lighter';
        ctx.fillStyle=`rgba(255,240,74,${glowA})`;
        ctx.beginPath();ctx.arc(0,0,size*0.52,0,Math.PI*2);ctx.fill();
        ctx.restore();
      }
    }
    const bounce=reduced||spinning?1:stopAge<180?1+0.14*(1-stopAge/180):1;
    ctx.scale(bounce,bounce);
    if(paintFx?.(ctx,'casinoSlotFrame',0,0,size,age,{left,alpha,reduced})){
      const clipW=size*0.66,clipH=size*0.33;
      ctx.save();
      ctx.beginPath();
      ctx.rect(-clipW/2,-clipH/2,clipW,clipH);
      ctx.clip();
      let pos=result;
      if(!reduced){
        const u=Math.min(1,age/spinMs);
        const c1=1.25,c3=c1+1;
        const eased=u>=1?1:1+c3*Math.pow(u-1,3)+c1*Math.pow(u-1,2);
        const totalSteps=15;
        pos=(result-totalSteps)+totalSteps*eased;
      }
      const pitch=size*0.38,symSize=size*0.35;
      const base=Math.floor(pos);
      for(let k=base-1;k<=base+1;k++){
        const dy=(k-pos)*pitch;
        const sym=((k%5)+5)%5;
        paintFx?.(ctx,'casinoSlotSymbols',0,dy,symSize,0,{variant:sym,alpha,reduced});
      }
      ctx.restore();
    }else{
      paintFx?.(ctx,'art496',0,0,size*0.8,age,{left,variant:Math.min(3,result),alpha,reduced});
    }
    ctx.restore();
  }));
  def('casinoBlackjackCard',{tint:'75,245,210',draw:circleOnly(q=>{
    const {ctx,z,paintFx,reduced}=q;
    if(!paintFx?.(ctx,'casinoBlackjackCard',0,0,50,z.age||0,{angle:z.angle||0,reduced})){
      ctx.save();ctx.rotate(z.angle||0);
      ctx.fillStyle='#fef3c7';ctx.strokeStyle='#f59e0b';ctx.lineWidth=2;
      ctx.fillRect(-14,-10,28,20);ctx.strokeRect(-14,-10,28,20);
      ctx.restore();
    }
  })});
  def('casinoBustTimer',{tint:GOLD,draw:circleOnly(q=>{
    const {ctx,z,r,reduced}=q;
    const total=7000,left=Math.max(0,z.left||0);
    const charge=Math.max(0,Math.min(1,1-left/total));
    const urgent=left<=1500;
    const pulse=reduced||!urgent?1:0.78+0.22*Math.sin((q.now||0)/80);
    ctx.save();
    if(urgent&&r>0){
      ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);
      ctx.setLineDash([10,8]);
      if(!reduced)ctx.lineDashOffset=-((q.now||0)*0.04);
      ctx.lineWidth=2;
      ctx.strokeStyle=`rgba(255,209,102,${(0.32+0.28*(1-left/1500))*pulse})`;
      ctx.stroke();
      ctx.setLineDash([]);
    }
    const arcR=44;
    ctx.beginPath();ctx.arc(0,0,arcR,-Math.PI/2,-Math.PI/2+Math.PI*2*charge);
    ctx.lineWidth=urgent?4.5:3.5;
    ctx.lineCap='round';
    ctx.strokeStyle=urgent?`rgba(255,240,74,${0.95*pulse})`:'rgba(255,168,52,0.85)';
    ctx.stroke();
    ctx.restore();
  })});
  def('guardianSpiritSave',resultArt('art500',0));
  def('cartoonAnvilProp',propArt('cartoonAnvil',-16));
  def('gamblerDice',propArt('gamblerDice',-56));
  def('toyBox',propArt('toyBox',-20));

  def('dashSquad',{always:true,raw:squadDashRaw});
  // 영혼 분신(유체화 시작·끝 자리): 기존 분신 기사 그림이 검을 돌린다.
  def('phantomClone',{raw:function(q){
    const {ctx,z,reduced}=q;
    if(z.armIn>0)return true;
    const age=-z.armIn;
    ctx.save();ctx.globalAlpha*=Math.min(1,age/150)*Math.min(1,z.left/250);
    q.ghost({mode:'echo',sweepAngle:reduced?0:age/1000*TAU*1.6,blade:{w:30,h:88,r:62}});
    ctx.restore();return true;
  }});
  // 피의 구슬: 수호 구슬 그림을 붉게 돌려 쓴다. charges 비트가 살아 있는 구슬.
  def('vampOrbs',{raw:function(q){
    const {ctx,z,reduced,time,paintFx}=q,n=4,r=z.r||115;
    for(let i=0;i<n;i++){
      if(!((z.charges||0)&(1<<i)))continue;
      const a=(z.angle||0)+i*TAU/n,x=Math.cos(a)*r,y=Math.sin(a)*r;
      ctx.save();ctx.filter='hue-rotate(150deg) saturate(1.7) brightness(.95)';
      const ok=paintFx&&paintFx(ctx,'guardianOrbCore',x,y,30,(time||0)+i*110,{reduced});
      ctx.restore();
      if(!ok){ctx.beginPath();ctx.arc(x,y,11,0,TAU);ctx.fillStyle='#c8102e';ctx.fill();ctx.lineWidth=2;ctx.strokeStyle='#ff8a9a';ctx.stroke();}
    }
    return true;
  }});
  def('earthPlant',{always:true,raw:earthPlantRaw});
  def('heavenSmite',{always:true,raw:swordStrikeRaw});
  def('comboIgniteFuel',{always:true,raw:fuelExplosionRaw});
  def('windBlade',{always:true,raw:windBladeRaw});
  def('windBladeGold',{always:true,raw:q=>windBladeRaw(q,GOLD_WIND_PALETTE)});
  def('reverseEcho',{raw:reverseEchoRaw});
  def('gale',{raw:galeRaw});

  def('eraOfTurret',reuse({circle:turretEra,ownsBoundary:true}));
  def('eraOfBoomerang',reuse({circle:boomerangEra,ownsBoundary:true}));
  def('eraOfSaw',reuse({areaArt:sawEra}));
  def('unlimitedBladeWorks',{always:true,raw:bladeWorksEra});
  def('eyeOfTyphoon',reuse({areaArt:tempestEra}));
  def('cycloneTail',reuse({hideWarn:true,areaArt:tempestEra}));
  def('windPath',reuse({cone:windFanCone}));
  def('emergencyBrake',reuse({boom:{key:'bombExplosion',blastKind:'emergencyBrake'}}));
  def('overflowingCup',{tint:VIOLET,draw:circleOnly(instantDisc)});
  function burstSheet(key,fallback=instantDisc,artRadius=48){
    return circleOnly(q=>{
      if(!q.paintFx?.(q.ctx,key,0,0,q.r*96/artRadius,q.t.active,{angle:q.z.angle,left:q.z.left,reduced:q.reduced}))fallback(q);
    });
  }
  function alignedSheet(q,key,len,width,artLength,artWidth,fillWidth=false){
    if(len<=0)return false;
    const {ctx,z,t,reduced}=q,size=len*96/artLength;
    const verticalScale=width/(size*artWidth/96);
    ctx.save();ctx.translate(len/2,0);ctx.scale(1,fillWidth?verticalScale:Math.min(1,verticalScale));
    if(q.skinCut)ctx.filter=q.skinCut.sheetFilter;
    const drawn=q.paintFx?.(ctx,key,0,0,size,t.active,{left:z.left,reduced});
    ctx.restore();
    return drawn;
  }
  def('eraOfIaido eraOfCross',{draw:plain});
  def('tipMastery',{draw:kinds((q,f)=>{
    if(!alignedSheet(q,'tipMasterySlash',f.len,f.w,90,16))slashLineDraw(q,f);
  })});
  def('tipBindContact',{draw:circleOnly(q=>q.paintFx?.(q.ctx,'art517',0,0,q.r*2,q.t.active,{left:q.z.left,reduced:q.reduced}))});
  def('titanSteps',{tint:GOLD,draw:circleOnly(instantDisc)});
  def('wallPrisonBurst',{tint:FROST,draw:burstSheet('wallPrisonBlast')});
  def('seismicBurst',{tint:ORANGE,draw:burstSheet('art386',instantDisc,48)});
  def('bladePassageCross',{tint:FROST,draw:burstSheet('bladePassageCross')});
  def('bossInterceptContact',{tint:FROST,draw:burstSheet('bossInterceptContact')});
  def('kingOfBrinkSave',{tint:GOLD,draw:burstSheet('kingOfBrinkSave')});
  def('igniteSpread',{tint:ORANGE,raw:q=>{
    const {ctx,z,ink}=q,len=z.length||0,fade=clamp(z.left/230);
    ctx.save();ctx.rotate(z.angle||0);
    if(!alignedSheet(q,'igniteSpreadLink',len,z.width||12,86,15)){
      line(ctx,0,0,len,0,ink(.55*fade),3);
      for(let i=0;i<7;i++)circle(ctx,len*i/6,Math.sin(i*4)*4,1.7,ink(.85*fade));
    }
    ctx.restore();return true;
  }});
  def('cannonCorpse',{tint:'255,140,120',draw:burstSheet('cannonCorpseBlast')});
  def('cannonCorpseFlight',{draw:circleOnly(q=>{
    const {ctx,r,z,reduced}=q;
    const spin=(z.angle||0)+(reduced?0:q.t.active/55);
    if (!q.paintArt?.(ctx,z.corpseType,0,0,r*2,spin,.9)) q.paintArt?.(ctx,'skeleton',0,0,r*2,spin,.9);
    if(!q.paintFx?.(ctx,'cannonCorpseWind',0,0,r*2.5,q.t.active,{angle:z.angle,reduced}))arc(ctx,r,0,TAU,q.ink(.48),1.5);
  })});
  def('turretBlast',reuse({boom:{key:'bombExplosion'}}));
  def('slashArc',reuse({line:function(q,f){slashArcLine(q,f,false);}}));
  def('giantPulse',{raw:q=>{
    if(q.warning)return true;
    const {ctx,z,t,reduced,paintFx}=q,len=z.len||143,w=z.width||90;
    if(paintFx?.(ctx,'art657',0,0,len,t.active,{height:w,angle:z.angle||0,left:z.left,reduced}))return true;
    return travelingWave(q);
  }});
  def('igniteBurst',{tint:ORANGE,draw:circleOnly(instantDisc)});
  def('exhaustPandemic',{tint:'190,170,255',draw:circleOnly(instantDisc)});
  def('veilReflect',{tint:'160,225,255',draw:circleOnly(instantDisc)});
  def('iceBreak',{tint:'177,230,255',draw:circleOnly(boomArt('gatekeeperSlam',{filter:'hue-rotate(145deg)'}))});
  def('wallImpact',{draw:circleOnly(boomArt('gatekeeperSlam'))});
  // Sword-skin traits (skinTraits.js). Filled disks for hit areas; broken arcs only as accents.
  function skinFade(z){const total=Math.max(1,z.age+z.left);return Math.max(0,Math.min(1,z.age/total));}
  function skinDisk(ctx,r,inner,outer){
    const g=ctx.createRadialGradient(0,0,0,0,0,r);g.addColorStop(0,inner);g.addColorStop(1,outer);
    ctx.fillStyle=g;ctx.beginPath();ctx.arc(0,0,r,0,TAU);ctx.fill();
  }
  function skinBellShape(ctx,s,alpha){
    ctx.save();ctx.globalAlpha=alpha;
    ctx.fillStyle='#1c1a22';ctx.strokeStyle='#ffd66b';ctx.lineWidth=Math.max(1.5,s*.06);
    ctx.beginPath();ctx.moveTo(-s*.32,-s*.42);ctx.quadraticCurveTo(-s*.34,s*.1,-s*.55,s*.38);
    ctx.lineTo(s*.55,s*.38);ctx.quadraticCurveTo(s*.34,s*.1,s*.32,-s*.42);
    ctx.quadraticCurveTo(0,-s*.62,-s*.32,-s*.42);ctx.closePath();ctx.fill();ctx.stroke();
    ctx.fillStyle='#ffd66b';ctx.beginPath();ctx.arc(0,s*.48,s*.09,0,TAU);ctx.fill();
    ctx.fillRect(-s*.06,-s*.7,s*.12,s*.16);
    ctx.restore();
  }
  def('skinBell',{raw:function(q){
    const ctx=q.ctx,z=q.z,r=z.r||400,k=skinFade(z),drop=Math.min(1,z.age/180);
    const wave=Math.min(1,Math.max(0,(z.age-150)/450)),fade=1-k;
    if(wave>0)skinDisk(ctx,r*(.35+.65*wave),`rgba(20,16,30,${(.5*fade).toFixed(3)})`,`rgba(255,214,107,${(.16*fade).toFixed(3)})`);
    if(!q.reduced&&wave>0)for(let i=0;i<3;i++){
      const rr=r*(.25+.75*Math.min(1,wave*(1.15-i*.12))),a0=i*2.1+wave*.6;
      arc(ctx,rr,a0,a0+1.4,`rgba(255,214,107,${(.85*fade).toFixed(3)})`,3);
    }
    const s=Math.min(110,r*.28);
    ctx.save();ctx.translate(0,-(1-drop)*(1-drop)*s*2.4);
    if(!q.reduced&&drop>=1&&z.age<260)ctx.translate(Math.sin(z.age*.25)*4,0);
    skinBellShape(ctx,s,Math.min(1,fade*1.6));ctx.restore();
    return true;
  }});
  def('skinRoar',{raw:function(q){
    const ctx=q.ctx,z=q.z,r=z.r||450,k=skinFade(z),ease=1-(1-k)*(1-k),fade=1-k;
    skinDisk(ctx,r*(.2+.8*ease),`rgba(120,8,24,${(.08*fade).toFixed(3)})`,`rgba(220,30,60,${(.42*fade).toFixed(3)})`);
    if(!q.reduced)for(let i=0;i<8;i++){
      const a=i*TAU/8+k*.5,d=r*(.25+.7*ease);
      ctx.save();ctx.rotate(a);ctx.translate(d,0);ctx.rotate(k*3+i);
      ctx.fillStyle=`rgba(255,${70+i*8},90,${(.8*fade).toFixed(3)})`;
      ctx.beginPath();ctx.ellipse(0,0,9,4,0,0,TAU);ctx.fill();ctx.restore();
    }
    return true;
  }});
  const SKIN_PRISM=['#ff5a7a','#ffb347','#fff36b','#6bff9a','#6bc8ff','#b07bff'];
  function skinShard(ctx,x,y,angle,reduced,alpha){
    ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.globalAlpha=alpha;
    if(!reduced)SKIN_PRISM.forEach(function(c,i){ctx.strokeStyle=c;ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(-6,(i-2.5)*1.6);ctx.lineTo(-34-i*3,(i-2.5)*2.6);ctx.stroke();});
    ctx.fillStyle='#e9fbff';ctx.strokeStyle='#8fe3ff';ctx.lineWidth=1.5;
    ctx.beginPath();ctx.moveTo(10,0);ctx.lineTo(-4,-5);ctx.lineTo(-8,0);ctx.lineTo(-4,5);ctx.closePath();ctx.fill();ctx.stroke();
    ctx.restore();
  }
  def('skinPrismShard',{raw:function(q){
    const z=q.z,k=skinFade(z),d=(z.r||0)*Math.min(1,k*1.25);
    skinShard(q.ctx,Math.cos(z.angle||0)*d,Math.sin(z.angle||0)*d,z.angle||0,q.reduced,k>.8?(1-k)*5:1);
    return true;
  }});
  def('skinPrismBack',{raw:function(q){
    const ctx=q.ctx,z=q.z,k=skinFade(z),out=(z.r||24)+46,turn=.45;
    const d=k<turn?out*k/turn:out*(1-(k-turn)/(1-turn)),angle=-Math.PI/2;
    if(Math.abs(k-turn)<.12&&!q.reduced){
      ctx.save();ctx.translate(0,-out);ctx.rotate(k*6);ctx.globalAlpha=1-Math.abs(k-turn)/.12;
      SKIN_PRISM.forEach(function(c,i){ctx.fillStyle=c;ctx.beginPath();ctx.moveTo(0,0);ctx.arc(0,0,14,i*TAU/6,(i+1)*TAU/6);ctx.closePath();ctx.fill();});
      ctx.restore();
    }
    skinShard(ctx,0,-d,k<turn?angle:-angle,q.reduced,1);
    return true;
  }});
  def('skinOath',{raw:function(q){
    const ctx=q.ctx,z=q.z,r=z.r||260,k=skinFade(z),ease=1-(1-k)*(1-k),fade=1-k;
    skinDisk(ctx,r*(.3+.7*ease),`rgba(255,246,214,${(.35*fade).toFixed(3)})`,`rgba(255,196,64,${(.3*fade).toFixed(3)})`);
    if(!q.reduced)for(let i=0;i<6;i++){
      const a=i*TAU/6+.3,d=34+60*ease;
      ctx.save();ctx.rotate(a);ctx.translate(d,0);ctx.rotate(k*2);ctx.globalAlpha=fade;
      ctx.fillStyle='#ffe9a8';ctx.strokeStyle='#c8902a';ctx.lineWidth=1.5;
      ctx.beginPath();ctx.moveTo(0,-8);ctx.lineTo(7,2);ctx.lineTo(-5,7);ctx.closePath();ctx.fill();ctx.stroke();ctx.restore();
    }
    return true;
  }});
  def('rewindSlash',reuse({line:function(q,f){slashArcLine(q,f,true);}}));
  def('thrust',reuse({hideWarn:true,line:function(q,f){thrustLine(q,f,false);}}));
  def('piercingExecute',reuse({hideWarn:true,line:function(q,f){thrustLine(q,f,true);}}));
  def('sabreThrow',reuse({hideWarn:true,line:sabreThrowLine}));

  def('crescent',{warn:'hidden',draw:kinds(null,crescentCone,null)});
  const iaidoLineShape=isolatedShape(iaidoLine);
  def('iaido',{warnLine:isolatedShape(iaidoWarnLine),warnRing:isolatedShape(iaidoWarnRing),
    draw:kinds((q,f)=>{
      const sheath=q.z.sheath, key=sheath?'iaidoSheathReturn':q.z.horizonCut?'horizonCutArea':null;
      const drawn=key&&alignedSheet(q,key,f.len,f.w,sheath?90:88,sheath?14:27,true);
      if(!drawn)return iaidoLineShape(q,f);
      q.ctx.fillStyle=q.ink(.14*(1-q.t.progress));
      if(capsulePath(q.ctx,f.len,f.w))q.ctx.fill();
    },null,isolatedShape(function(q){
      if(q.z.kind==='circle'&&q.r)iaidoCircleBurst(q);else ringBurstDraw(q);
    }))});
  function iaidoTrailLine(q,f){
    const ctx=q.ctx,z=q.z,t=q.t,ink=q.ink;
    const pulse=q.reduced ? .55 : .55+.2*Math.sin(t.beat*TAU);
    const fade=clamp(z.left/600)*pulse,settle=.35+.65*clamp(t.active/250);
    const a=fade*settle,w=f.w;
    ctx.fillStyle=ink(.1*a);if(capsulePath(ctx,f.len,w*.24))ctx.fill();
    ctx.lineCap='round';
    line(ctx,0,0,f.len,0,ink(.7*a),3);
    line(ctx,0,0,f.len,0,cutEdge(q,.6*a),1.5);
  }
  def('iaidoTrail',{draw:kinds(isolatedShape(iaidoTrailLine),null,isolatedShape(function(q){
    const a=clamp(q.z.left/600)*.5;
    arc(q.ctx,q.r,0,TAU,q.ink(.7*a),3);
    arc(q.ctx,q.r,0,TAU,cutEdge(q,.5*a),1.5);
  }))});
  def('phoenix',{always:true,raw:q=>windBladeRaw(q,FIRE_WIND_PALETTE)});
  const crossScarLineShape=isolatedShape(crossScarLine);
  def('crossScar',{draw:kinds(crossScarLineShape)});
  def('scarEcho',{linger:true,draw:kinds(crossScarLineShape)});
  def('needleRain',{draw:kinds(function(q,f){needleLine(q,f,false);})});
  def('needleFlight',{raw:q=>{
    const {ctx,z,t,ink,paintArt,skinCut}=q;
    ctx.rotate(z.angle||0);
    const bladeLength=z.red?54:65,height=bladeLength+8;
    if(z.red){
      const halfWidth=(z.width||44)/2;
      line(ctx,0,-halfWidth,0,halfWidth,ink(.42),2);
    }else{
      const trail=Math.min(100,Math.hypot(z.vx||0,z.vy||0)*Math.max(0,t.active));
      if(trail>0){
        line(ctx,-trail,0,0,0,ink(skinCut ? .64 : .4),skinCut?5:3);
        if(skinCut){
          const color=skinCut.needleEdge||skinCut.edge;
          line(ctx,-trail*.75,0,0,0,`rgba(${color},.56)`,2);
        }
      }
    }
    ctx.save();
    if(skinCut&&!skinCut.useOriginalNeedle)ctx.filter=skinCut.sheetFilter;
    const drawn=paintArt?.(ctx,z.red?'lastNeedle':'needleFlight',-height/2,0,22,Math.PI/2,.95,0,1,height,true);
    ctx.restore();
    if(!drawn)sword(ctx,-bladeLength,0,Math.PI/2,bladeLength,skinCut?cutEdge(q,.95):ink(.95));
    return true;
  }});
  def('markShot',{draw:kinds(function(q,f){needleLine(q,f,true);})});
  def('turret',{draw:kinds(turretLine)});
  def('laserPointer',{draw:kinds(laserLine)});
  def('discoBall',{draw:kinds(discoLine)});
  def('waveShot',{raw:q=>{const z=q.z,w=z.width||80;if(q.paintFx?.(q.ctx,'art403',0,0,w*2,q.t.active,{height:w,left:z.left,reduced:q.reduced,angle:z.angle}))return true;return travelingWave(q);}});
  def('dashFlame',{tint:ORANGE,draw:kinds(dashFlameLine)});
  def('spaceSlash',{tint:VIOLET,draw:kinds(function(q,f){spaceLine(q,f,true);})});
  def('voidSlash',{tint:VIOLET,draw:kinds(function(q,f){spaceLine(q,f,false);})});
  def('mirrorGiant',{draw:kinds(function(q,f){spaceLine(q,f,false);})});
  def('clockHands',{tint:GOLD,draw:kinds(clockHandsLine)});
  def('ghostFleet',{tint:VIOLET,raw:ghostFleet});
  def('elasticArm',{raw:elasticBlade});
  def('dragonBreath',{tint:ORANGE,draw:kinds(null,q=>dragonBreathCone(q,coneFrame(q)))});

  def('sawThrow',{draw:kinds(function(q,f){
    slashLineDraw(q,f);
    const ctx=q.ctx;
    ctx.save();
    ctx.translate(q.reduced?f.len:f.len*clamp(q.t.progress),0);
    sawCircle(Object.assign({},q,{r:Math.max(24,f.w/2)}));
    ctx.restore();
  },null,sawCircle)});
  def('bladeRain',{draw:circleOnly(bladeRainCircle)});
  def('gravityWell turretWell',{tint:VIOLET,draw:circleOnly(wellCircle)});
  def('decoyFinalBlast',{tint:ORANGE,draw:circleOnly(instantDisc)});
  def('sawKingBurst',{tint:ORANGE,draw:burstSheet('sawKingExpiration',instantDisc,44)});
  def('reignite',{tint:ORANGE,draw:circleOnly(q=>ringBurstDraw(q,{instant:true}))});
  def('slamCenter',{tint:'255,220,140',draw:circleOnly(instantDisc)});
  def('wellEnd gravityTargetEnd',{tint:VIOLET,draw:circleOnly(q=>{
    if(!q.paintFx?.(q.ctx,q.z.look==='gravityTargetEnd'?'art512':'art388',0,0,q.r*2,q.t.active,{left:q.z.left,reduced:q.reduced}))ringBurstDraw(q,{instant:true});
  })});
  def('doomReserve',{tint:VIOLET,draw:circleOnly(q=>{if(!q.paintFx?.(q.ctx,'art515',0,0,q.r*2,q.t.active,{left:q.z.left,reduced:q.reduced}))instantDisc(q);})});
  def('sanctuary',{draw:circleOnly(sanctuaryCircle)});
  def('timeGarden',{draw:circleOnly(function(q){gardenCircle(q,false);})});
  def('sereneSanctuary sereneGarden',{tint:GREEN,draw:circleOnly(q=>{
    const sanctuary=q.z.look==='sereneSanctuary';
    const size=q.r*96/43;
    if(!q.paintFx?.(q.ctx,'sereneYardFields',0,0,size,q.t.active,{reduced:q.reduced,alpha:sanctuary?.84:.65})){
      if(sanctuary)sanctuaryCircle(q);
      else gardenCircle(q,false);
    }
  })});
  def('warBanner',{draw:circleOnly(function(q){gardenCircle(q,true);})});
  def('mirrorShield',{draw:circleOnly(function(q){mirrorShieldCircle(q,false);})});
  def('concaveMirror',{draw:circleOnly(function(q){mirrorShieldCircle(q,true);})});
  def('mirrorGuardShards',{draw:circleOnly(mirrorGuardShards)});
  def('frostMail',{tint:FROST,draw:circleOnly(q=>frostCircle(q,false,false))});
  def('corpseFrost',{tint:FROST,draw:circleOnly(q=>{
    if(!q.paintFx?.(q.ctx,'art398',0,0,q.r*2,q.t.active,{left:q.z.left,reduced:q.reduced}))frostCircle(q,false,false);
  })});
  def('frostMailIcicle',{tint:FROST,draw:circleOnly(function(q){frostCircle(q,false,true);})});
  def('freezeWave',{tint:FROST,draw:circleOnly(function(q){frostCircle(q,true,false);})});
  def('lifeAnchor',{draw:circleOnly(lifeAnchorCircle)});
  def('bloodSeal',{tint:'255,135,158',draw:circleOnly(bloodSealCircle)});
  def('stormTrail',{draw:circleOnly(stormTrailCircle)});
  def('blink',{tint:'140,185,255',draw:circleOnly(blinkCircle)});
  def('afterimage',{warnExtra:afterimageWarnExtra,draw:circleOnly(function(q){afterimageCircle(q,false);})});
  def('afterimageEcho2',{tint:'165,200,255',warnRing:afterimageEcho2Warn,draw:circleOnly(function(q){afterimageCircle(q,true);})});
  def('decoy',{tint:'155,220,255',warnRing:isolatedShape(decoyWarn),draw:circleOnly(isolatedShape(decoyCircle))});
  def('clockSaw',{tint:GOLD,draw:circleOnly(clockSawCircle)});
  def('bladeRing',{draw:circleOnly(function(q){bladeRingCircle(q,'ring');})});
  def('moonBlade',{draw:circleOnly(function(q){bladeRingCircle(q,'moon');})});
  def('swordWallPrison',{draw:circleOnly(function(q){bladeRingCircle(q,'prison');})});
  def('dimShield',{tint:VIOLET,draw:circleOnly(function(q){dimShieldCircle(q,false);})});
  def('dimMirror',{tint:VIOLET,draw:circleOnly(function(q){dimShieldCircle(q,true);})});
  def('gravityFlip',{tint:VIOLET,draw:circleOnly(q=>{
    if(!q.paintFx?.(q.ctx,'art393',0,0,q.r*2,q.t.active,{left:q.z.left,reduced:q.reduced}))gravityFlipCircle(q,false);
  })});
  def('gravityPull',{tint:VIOLET,draw:circleOnly(function(q){gravityFlipCircle(q,true);})});
  def('portal',{tint:VIOLET,draw:circleOnly(function(q){portalCircle(q,false);})});
  def('portalGate',{tint:VIOLET,draw:circleOnly(function(q){portalCircle(q,true);})});
  def('treasureMap',{tint:GOLD,draw:circleOnly(treasureMapCircle)});
  def('iceSlide',{tint:FROST,draw:circleOnly(iceSlideCircle)});
  def('levelShock',{tint:GOLD,draw:circleOnly(levelShockCircle)});
  def('ufoAbduct',{tint:GREEN,draw:circleOnly(ufoCircle)});
  def('bladeFall',{warn:'hidden',draw:circleOnly(bladeFallCircle)});
  def('wispEscort',{tint:ORANGE,draw:circleOnly(wispCircle)});
  def('magicalGirl',{tint:'255,155,210',draw:circleOnly(function(q){magicalGirlCircle(q,false);})});
  def('magicalGirlHeart',{tint:'255,155,210',draw:circleOnly(function(q){magicalGirlCircle(q,true);})});
  def('sonicBlast',{draw:circleOnly(instantDisc)});
  def('highwayDash',{draw:circleOnly(sonicCircle)});
  def('boomerangSplit',{draw:circleOnly(boomerangCircle)});
  def('bladeShards',{draw:circleOnly(shardCircle)});
  def('giantShatter',{draw:circleOnly(q=>{
    if(!q.paintFx?.(q.ctx,'art673',0,0,q.r*2.4,q.t.active,{angle:q.z.angle||0,left:q.z.left,reduced:q.reduced}))shardCircle(q);
  })});
  def('shardMail',{draw:circleOnly(q=>{
    if(!q.paintFx?.(q.ctx,'art390',0,0,q.r*2,q.t.active,{left:q.z.left,reduced:q.reduced}))shardCircle(q);
  })});
  def('giantCactus',{tint:GREEN,draw:circleOnly(cactusCircle)});
  def('hornetNest',{draw:circleOnly(hornetCircle)});
  def('allyConvert copyPaste',{draw:circleOnly(function(q){allyCircle(q,null,false);})});
  def('dogWalk',{draw:circleOnly(function(q){allyCircle(q,'dogWalk',false);})});
  def('soulDoll',{warnFx:function(q){return q.paintFx?.(q.ctx,'soulDoll',0,0,49,q.z.age,{reduced:q.reduced});},
    draw:circleOnly(function(q){allyCircle(q,'soulDoll',false);})});
  def('trojanHorse',{warnFx:function(q){return q.paintFx?.(q.ctx,'trojanHorse',0,0,77,q.z.age,{frame:0});},
    draw:circleOnly(function(q){allyCircle(q,'trojanHorse',true);})});
  def('miniBossFriend miniKing',{tint:GOLD,raw:function(q){
    const {ctx,z,reduced,ink,paintFx}=q,age=z.impactAge;
    const frame=age==null||age>=600?0:Math.min(5,Math.floor(age/100));
    if(!paintFx?.(ctx,'miniSwordSaint',0,0,88,0,{height:116,frame,reduced}))sword(ctx,0,26,0,58,ink(.95));
    return true;
  }});
  def('miniKingSlash',{tint:GOLD,raw:function(q){
    const {ctx,z,t,ink,warning}=q,half=z.spread/2,r=z.length;
    ctx.save();ctx.rotate(z.angle);
    ctx.beginPath();ctx.moveTo(0,0);ctx.arc(0,0,r,-half,half);ctx.closePath();
    ctx.fillStyle=ink(warning ? .08 : .22*t.fade);ctx.fill();
    if(warning){ctx.strokeStyle=ink(.55);ctx.lineWidth=2;ctx.stroke();}
    else if(!q.paintFx?.(ctx,'miniKingSlash',r*45/59,0,r*96/59,t.active,{height:r*96/59,left:z.left,reduced:q.reduced,alpha:t.fade})){
      arc(ctx,r,-half,half,ink(.95*t.fade),4);
      arc(ctx,r*.83,-half*.85,half*.85,ink(.55*t.fade),2);
    }
    ctx.restore();return true;
  }});
  def('miniKingDash',{tint:GOLD,raw:function(q){
    const {ctx,z,ink,warning}=q,w=z.width;
    ctx.save();ctx.rotate(z.angle);
    if(warning){
      ctx.fillStyle=ink(.2);ctx.fillRect(0,-w/2,z.length,w);
      line(ctx,0,-w/2,z.length,-w/2,ink(.72),2);
      line(ctx,0,w/2,z.length,w/2,ink(.72),2);
    }else if(!q.paintFx?.(ctx,'miniKingDash',-w*1.5,0,w*3,Math.max(0,q.t.active),{height:w,left:z.left,reduced:q.reduced})){
      line(ctx,-85,0,0,0,ink(.5),w*.52);
      line(ctx,-48,0,0,0,'rgba(255,250,224,.96)',w*.12);
    }
    ctx.restore();
    return true;
  }});
  def('miniKingWave',{tint:GOLD,raw:travelingWave});
  def('wormMarch',{draw:circleOnly(wormCircle)});
  def('mineDefuser',{draw:circleOnly(mineCircle)});
  def('meteorFall meteorStep meteorSlam fallingSlamBlades dawnForge heatLeft',{tint:ORANGE,draw:circleOnly(function(q){meteorCircle(q,false);})});
  def('bombMania',{tint:ORANGE,warnExtra:q=>{
    q.paintFx?.(q.ctx,'art404',0,-16,Math.min(74,q.r),q.z.age,{reduced:q.reduced});
  },draw:circleOnly(q=>meteorCircle(q,false))});
  def('bombCourier',{tint:ORANGE,draw:circleOnly(function(q){meteorCircle(q,true);})});
  def('rainbowKing',{draw:circleOnly(q=>{if(!q.paintFx?.(q.ctx,'art411',0,0,q.r*2,q.t.active,{left:q.z.left,reduced:q.reduced}))ringBurstDraw(q,{rainbow:true});})});
  def('emberBloom',{tint:ORANGE,draw:circleOnly(function(q){ringBurstDraw(q,{art:'emberBloom',rayW:4});})});
  def('driftSpark',{tint:ORANGE,draw:circleOnly(q=>ringBurstDraw(q,{art:'emberBloom',rayW:4,instant:true}))});
  def('emberField',{tint:ORANGE,draw:circleOnly(emberFieldCircle)});
  def('execCircle',{warnExtra:execCircleWarnExtra,draw:circleOnly(function(q){ringBurstDraw(q,{art:q.z.tag==='execPreview'?'art514':'executionCross',cross:true});})});

  def('xpBomb anvilDrop synFateDice casinoRoyale',{tint:GOLD,draw:generic});
  def('risingFervor',{tint:GOLD,draw:circleOnly(instantDisc)});
  def('scratchTicket jackpotOverdrive',{tint:GOLD,draw:circleOnly(instantDisc)});
  def('casinoBustBlast',{always:true,raw:function(q){
    const {ctx,r,t,reduced}=q;
    const p=reduced?.45:clamp(t.progress);
    const ease=1-(1-p)**3,fade=reduced?t.fade:clamp((1-p)*1.35);
    const waveR=Math.max(12,r*(reduced?.92:.28+.76*ease));
    ctx.save();
    ctx.globalAlpha*=fade;
    // Soft radial golden burst fill
    const g=ctx.createRadialGradient(0,0,0,0,0,waveR);
    g.addColorStop(0,`rgba(255,252,224,${(.72*(1-p*.65)).toFixed(3)})`);
    g.addColorStop(.42,`rgba(255,212,84,${(.46*(1-p*.5)).toFixed(3)})`);
    g.addColorStop(.82,`rgba(255,156,42,${(.22*(1-p*.4)).toFixed(3)})`);
    g.addColorStop(1,'rgba(255,156,42,0)');
    ctx.fillStyle=g;
    ctx.beginPath();ctx.arc(0,0,waveR,0,TAU);ctx.fill();
    // Crisp high-res shockwave rings
    arc(ctx,waveR,0,TAU,`rgba(255,222,102,${(.9*fade).toFixed(3)})`,Math.max(3,10*(1-p*.6)));
    arc(ctx,waveR*.84,0,TAU,`rgba(255,252,232,${(.75*fade).toFixed(3)})`,Math.max(2,4.5*(1-p*.6)));
    // Sharp golden light rays & diamond shards
    const rays=12;
    for(let i=0;i<rays;i++){
      const ang=i*(TAU/rays)+(i%2?.12:-.08);
      const inner=r*(reduced?.25:.12+.48*ease),outer=waveR*(i%2?.98:.86);
      const hw=Math.max(2,(i%2?8:12)*(1-p*.7));
      const nx=-Math.sin(ang)*hw,ny=Math.cos(ang)*hw;
      const cx=Math.cos(ang),sy=Math.sin(ang);
      ctx.fillStyle=i%2?'rgba(255,244,178,.85)':'rgba(255,204,72,.82)';
      ctx.beginPath();
      ctx.moveTo(cx*inner+nx*.4,sy*inner+ny*.4);
      ctx.lineTo(cx*outer,sy*outer);
      ctx.lineTo(cx*inner-nx*.4,sy*inner-ny*.4);
      ctx.closePath();ctx.fill();
    }
    if(!reduced&&p<.45){
      const coreK=1-p/.45,coreR=r*.3*coreK;
      ctx.fillStyle=`rgba(255,255,242,${(.95*coreK).toFixed(3)})`;
      ctx.beginPath();ctx.arc(0,0,coreR,0,TAU);ctx.fill();
    }
    ctx.restore();
    return true;
  }});
  def('doom',{tint:VIOLET,draw:circleOnly(q=>{if(!q.paintFx?.(q.ctx,'art410',0,0,q.r*2,q.t.active,{left:q.z.left,reduced:q.reduced}))generic(q);})});
  def('synToyBox',{tint:'244,114,182',draw:generic});
  def('synAnomalyGlitch',{tint:'168,85,247',draw:generic});
  def('wildCardSpell',{tint:VIOLET,draw:circleOnly(instantDisc)});
  def('synCartoon synCartoonFever',{tint:ORANGE2,draw:generic});
  def('elementalistFire',{tint:ORANGE,draw:generic});
  def('elementalistVine',{tint:GREEN,draw:generic});
  def('elementalistBolt',{tint:GOLD,draw:generic});
  def('elementalistFrost',{tint:'166,238,255',draw:generic});

  def('catPunch',{draw:withBurst('catPaw',undefined,generic)});
  def('glassSword',{draw:withBurst('glassShatter',undefined,generic)});
  def('damagePiggyBank',{draw:withBurst('coinBurst',undefined,generic)});
  def('overloadReact',{draw:withBurst('elementalReaction',0,generic)});
  def('meltReact',{draw:withBurst('elementalReaction',1,generic)});
  def('triElementBlast',{draw:withBurst('elementalReaction',3,generic)});
  def('fireworkBlade',{tint:ORANGE,draw:withBurst('fireworkBurst',undefined,circleOnly(fireworkCircle))});
  def('igniteFusion',{tint:ORANGE,draw:withBurst('igniteFusionBlast',undefined,circleOnly(function(q){meteorCircle(q,false);}))});
  def('toyFireworkBox',{tint:'244,114,182',draw:withBurst('fireworkBurst',undefined,generic)});
  def('cartoonFeverBox cartoonCrash',{tint:ORANGE2,draw:withBurst('fireworkBurst',undefined,generic)});
  def('goldJackpot',{tint:GOLD,draw:withBurst('coinBurst',undefined,generic)});

  def('meteorSword',{tint:ORANGE,fall:{key:'meteorSword',frames:6,land:3,noRing:true},draw:withFall(circleOnly(function(q){meteorCircle(q,false);}))});
  def('needleDownpour',{fall:{key:'needleDownpour',frames:6,land:3,scale:1.45,offset:.57,downpour:true},draw:withFall(generic)});
  def('meteor',{tint:ORANGE,fall:{key:'meteorRock',frames:6,land:3},draw:withFall(circleOnly(function(q){meteorCircle(q,false);}))});
  def('anvil',{tint:GOLD,fall:{key:'anvilDrop',frames:4,land:1},draw:withFall(generic)});
  def('cartoonFeverDrop cartoonAnvilDrop',{tint:ORANGE2,fall:{key:'anvilDrop',frames:4,land:1},draw:withFall(generic)});

  def('barrel',{prop:barrelProp,draw:generic});
  def('bell',{prop:bellProp,draw:generic});
  def('bellRing',{prop:bellRingProp,draw:generic});
  def('jumpPad',{prop:padProp,bigPad:false,draw:generic});
  def('giantPad',{prop:padProp,bigPad:true,draw:generic});
  def('miniRing',{tint:GOLD,draw:circleOnly(q=>{
    arc(q.ctx,q.r,0,TAU,q.ink(.85),3);
    arc(q.ctx,q.r-6,0,TAU,q.ink(.42),1);
  })});
  def('shadowTrap',{prop:shadowTrapProp,draw:generic});
  def('campfire',{prop:campfireProp,draw:generic});
  def('powerZone',{prop:powerZoneProp,draw:generic});
  def('allyStake',{prop:allyStakeProp,draw:generic});

  def('trainShield',{draw:circleOnly(bowWave)});
  def('boulderDust',{draw:circleOnly(q=>{
    const size=q.r*1.9;
    q.paintFx?.(q.ctx,'crabDebrisSlam',0,0,size,q.t.active,{height:size*.82,left:q.z.left,reduced:q.reduced});
  })});
  def('lightThread',{draw:kinds(threadLine)});
  def('needleBinding soulBondTether',{draw:kinds(bindingLine)});
  def('wallNet',{draw:kinds(isolatedShape(netLine))});
  def('lightningLink',{tint:'255,236,140',draw:kinds(boltLine)});
  def('chainBlade',{draw:kinds(chainLine)});
  def('swordLine',{draw:kinds(plantedSwords)});
  def('spinBoomerang',{draw:kinds(boomerangLine)});
  def('glassShard',{draw:kinds(shardLine)});
  def('veilShard',{raw:q=>{
    const {ctx,z,ink,t,reduced,paintFx}=q,w=z.width||60;
    ctx.rotate(z.angle||0);
    if(paintFx?.(ctx,'art641',0,0,w*1.5,t.active,{height:w,left:z.left,reduced}))return true;
    line(ctx,0,-w/2,0,w/2,ink(.65),3);
    q.paintArt?.(ctx,'glassShot',0,0,w,Math.PI/2,1);
    return true;
  }});
  def('rearGuard',{draw:kinds(function(q,f){thrustLine(q,f,false);})});
  def('lightTrail',{tint:GOLD,draw:kinds(glowLine)});
  def('dashPathEcho',{tint:'165,200,255',draw:kinds(function(q,f){slashArcLine(q,f,false);})});
  def('turretWarp',{tint:VIOLET,draw:kinds(function(q,f){spaceLine(q,f,true);})});
  def('echoThrust echoBoomerang echoDash',{tint:VIOLET,draw:plain});
  def('suddenStop',{tint:FROST,draw:kinds(null,q=>{
    const {ctx,ink,t,z,reduced,paintFx}=q,{len,half}=coneFrame(q),fade=1-t.progress;
    if(paintFx?.(ctx,'art643',len*0.45,0,len*1.1,t.active,{height:len*1.1,left:z.left,reduced})){
      ctx.beginPath();ctx.moveTo(0,0);ctx.arc(0,0,len,-half,half);ctx.closePath();
      ctx.strokeStyle=ink(.55*fade);ctx.lineWidth=2;ctx.stroke();
      return;
    }
    ctx.beginPath();ctx.moveTo(0,0);ctx.arc(0,0,len,-half,half);ctx.closePath();
    ctx.fillStyle=ink(.18*fade);ctx.fill();ctx.strokeStyle=ink(.86*fade);ctx.lineWidth=3;ctx.stroke();
  })});
  def('retreatGust',{draw:kinds(null,gustCone)});
  def('echoReverse catSpirit',{tint:VIOLET,draw:circleOnly(instantDisc)});
  def('echoMark',{tint:VIOLET,draw:circleOnly(function(q){portalCircle(q,true);})});
  def('suicideSatellite',{raw:flyingSabre,draw:circleOnly(boomArt('bombExplosion',{blastKind:'bomber'}))});
  def('satelliteThrow',{raw:flyingSabre,draw:circleOnly(q=>{
    if(!q.paintFx?.(q.ctx,'art379',0,0,q.r*2,q.t.active,{left:q.z.left,reduced:q.reduced})){
      instantDisc(q);
      q.paintFx?.(q.ctx,'criticalImpact',0,0,q.r*2,q.t.active,{left:q.z.left,reduced:q.reduced});
    }
  })});
  def('barrelBlast tauntFlag',{tint:ORANGE,draw:circleOnly(boomArt('bombExplosion',{blastKind:'bomber'}))});
  def('killChain',{tint:ORANGE,draw:circleOnly(boomArt('bombExplosion',{blastKind:'killChain'}))});
  def('critChainBlast',{tint:GOLD,draw:circleOnly(boomArt('bombExplosion',{blastKind:'crit'}))});
  def('anchorBlast',{tint:GOLD,draw:circleOnly(boomArt('bombExplosion',{blastKind:'anchorBlast'}))});
  def('crossBurst',{tint:'255,135,158',draw:circleOnly(isolatedShape(boomArt('bombExplosion',{blastKind:'crossBurst'})))});
  def('carvedX',{draw:circleOnly(isolatedShape(boomArt('executionCross')))});
  def('twinCross',{draw:circleOnly(isolatedShape(twinCrossCircle))});
  def('twinCrossBlast tipBlast houndDash hookStep blinkPinball parryDash',{draw:circleOnly(q=>{
    if(!q.paintFx?.(q.ctx,'art380',0,0,q.r*2,q.t.active,{left:q.z.left,reduced:q.reduced}))boomArt('criticalImpact')(q);
  })});
  def('bladeResonance',{draw:circleOnly(q=>{
    if(!q.paintFx?.(q.ctx,'art381',0,0,q.r*2,q.t.active,{left:q.z.left,reduced:q.reduced}))boomArt('deflectImpact')(q);
  })});
  def('parryPerfectBeat',{draw:burstSheet('parryPerfectBeat',instantDisc,45)});
  def('parryWave',{draw:circleOnly(q=>{
    const key=q.z.tag==='parryPayback'?'art415':'art381';
    if(!q.paintFx?.(q.ctx,key,0,0,q.r*2,q.t.active,{left:q.z.left,reduced:q.reduced})){instantDisc(q);boomArt('deflectImpact')(q);}
  })});
  def('turretDrop reboundSlam quakeLine doubleTremor slamLaunch followingAftershock',{draw:circleOnly(q=>{
    const key=q.z.look==='quakeLine'||q.z.look==='followingAftershock'?'art386':null;
    if(!key||!q.paintFx?.(q.ctx,key,0,0,q.r*2,q.t.active,{left:q.z.left,reduced:q.reduced}))boomArt('gatekeeperSlam')(q);
  })});
  def('ghostSlam',{tint:VIOLET,draw:circleOnly(boomArt('gatekeeperSlam',{filter:'hue-rotate(60deg) saturate(1.4)'}))});
  def('leapLanding',{draw:circleOnly(q=>{
    if(!q.paintFx?.(q.ctx,'art382',0,0,q.r*2,q.t.active,{left:q.z.left,reduced:q.reduced}))boomArt('stormDiveImpact',{aspect:.8})(q);
  })});
  def('accelOverload tempestEye',{draw:circleOnly(q=>{
    if(!tempestEra(q))instantDisc(q);
  })});
  def('reverseOrbit',{draw:circleOnly(q=>{
    if(!q.paintFx?.(q.ctx,'art383',0,0,q.r*2,q.t.active,{left:q.z.left,reduced:q.reduced}))boomArt('maestroDrumImpact',{filter:'hue-rotate(150deg)'})(q);
  })});
  def('comboMaster',{draw:circleOnly(q=>{
    if(!q.paintFx?.(q.ctx,'art384',0,0,q.r*2,q.t.active,{left:q.z.left,reduced:q.reduced}))boomArt('maestroDrumImpact')(q);
  })});
  def('floorDrawing',{tint:GOLD,draw:floorDrawing});
  def('oathReturn',{tint:GOLD,draw:circleOnly(boomArt('smiteImpact',{filter:'hue-rotate(180deg) saturate(1.6)'}))});
  def('shieldRetort',{draw:circleOnly(boomArt('staggerMark'))});
  def('elementReverse',{draw:circleOnly(boomArt('elementalReaction',{group:3}))});
  def('thermalShock',{tint:'255,165,100',draw:burstSheet('thermalShockBurst')});
  def('harvestFestival',{tint:GOLD,draw:burstSheet('harvestFestivalBurst')});
  def('iceShatter',{tint:FROST,draw:circleOnly(boomArt('glassShatter'))});
  def('crackedEarth',{tint:'255,190,120',draw:circleOnly(q=>{if(!q.paintFx?.(q.ctx,'art386',0,0,q.r*2,q.t.active,{left:q.z.left,reduced:q.reduced}))crackCircle(q);})});
  def('quakeGiant',{draw:circleOnly(quakeRing)});
  def('lightspeedSlash',{draw:circleOnly(flurryCircle)});
  def('trinityBlades',{raw:trinityTriangle});
  def('twinOrbitDetour',{draw:circleOnly(boomerangEra)});
  def('sentryTurret',{draw:circleOnly(turretEra)});
  def('sawSkate',{draw:circleOnly(sawCircle)});
  def('bladeVortex',{draw:circleOnly(vortexCircle)});
  def('endlessTrail',{draw:circleOnly(q=>{
    groundDisk(q.ctx,q.r,q.ink(.10),q.ink(.40));
  })});
  def('shadowSoul',{tint:VIOLET,draw:circleOnly(q=>{
    spiritCircle(q,1);
    arc(q.ctx,q.r,0,TAU,q.ink(.32),1);
  })});
  def('ghostRampage',{tint:VIOLET,draw:circleOnly(function(q){spiritCircle(q,3);})});
  def('poisonCloud',{tint:'170,120,220',draw:circleOnly(poisonCloud)});
  def('brinkRoar',{tint:'255,140,120',draw:circleOnly(instantDisc)});
  let blindWheelImg=null;
  def('blindWheelProj',{tint:'255,216,74',draw:circleOnly(q=>{
    const ctx=q.ctx,r=q.r||150,ang=q.z&&q.z.angle!=null?q.z.angle:(q.now||0)*0.01;
    if(!blindWheelImg&&typeof Image!=='undefined'){
      blindWheelImg=new Image();
      try{blindWheelImg.src=require('./assets/pixel/augments/1234-blind-roulette-wheel.png');}catch(_){}
    }
    ctx.save();
    ctx.rotate(ang);
    if(blindWheelImg&&blindWheelImg.complete&&blindWheelImg.naturalWidth>0){
      ctx.imageSmoothingEnabled=false;
      const d=r*1.12;
      ctx.drawImage(blindWheelImg,-d,-d,d*2,d*2);
    }else{
      ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);
      ctx.fillStyle='rgba(124,77,255,0.7)';ctx.fill();
      ctx.lineWidth=5;ctx.strokeStyle='#ffd84a';ctx.stroke();
    }
    ctx.restore();
  })});
  def('exhaustRing',{tint:'190,170,255',draw:circleOnly(q=>{
    groundDisk(q.ctx,q.r,q.ink(.11),q.ink(.65));
  })});

  // 검벽: the straight wall body matches the active collision strip.
  function wall(ctx,length,width,left,reduced,age,burn,frost,paintFx,skinCut){
    age=age||0;
    const L=length,x0=0,h=width,flow=reduced?0:age/90;
    const sweep=reduced?1:clamp(age/260);
    const body=skinCut?.body,shard=skinCut?.shard,edge=skinCut?.edge;
    ctx.save();
    const stroke=(off,from,to)=>{ctx.beginPath();ctx.moveTo(x0+L*from,off);ctx.lineTo(x0+L*to,off);};
    ctx.lineCap='butt';ctx.lineJoin='round';
    // The body is present across the full active strip, even during the initial glint.
    const layers=burn
      ?[[h,'rgba(255,110,50,.14)'],[h*.72,'rgba(255,140,60,.2)'],[h*.46,'rgba(255,175,85,.28)'],[h*.2,'rgba(255,230,175,.55)']]
      :skinCut
        ?[[h,`rgba(${body},.16)`],[h*.72,`rgba(${body},.22)`],[h*.46,`rgba(${shard},.30)`],[h*.2,`rgba(${edge},.55)`]]
        :[[h,'rgba(120,200,255,.12)'],[h*.72,'rgba(150,220,255,.18)'],[h*.46,'rgba(185,235,255,.26)'],[h*.2,'rgba(225,248,255,.5)']];
    layers.forEach(layer=>{stroke(0,0,1);ctx.strokeStyle=layer[1];ctx.lineWidth=layer[0];ctx.stroke();});
    // Edges.
    stroke(-h*.42,0,1);ctx.strokeStyle=burn?'rgba(255,195,120,.65)':skinCut?`rgba(${edge},.60)`:'rgba(210,245,255,.55)';ctx.lineWidth=1.5;ctx.stroke();
    stroke(h*.42,0,1);ctx.strokeStyle=burn?'rgba(255,155,80,.4)':skinCut?`rgba(${shard},.42)`:'rgba(210,245,255,.35)';ctx.lineWidth=1;ctx.stroke();
    // Wind streaks travelling along the wall.
    for(let k=0;k<6;k++){
      const off=(k/5-.5)*h*.7,len=.18+.08*(k%3),start=((flow*.09+k*.37)%(1+len))-len;
      const a=Math.max(0,start),b=Math.min(1,start+len);
      if(b<=a)continue;
      stroke(off+Math.sin(flow+k)*3,a,b);ctx.strokeStyle=burn?`rgba(255,230,170,${.45+.15*(k%2)})`:skinCut?`rgba(${edge},${.42+.14*(k%2)})`:`rgba(240,252,255,${.35+.1*(k%2)})`;ctx.lineWidth=k%2?2:1.2;ctx.stroke();
    }
    if(sweep<1){
      // The blade that raises the wall: a bright cut travels along it, leaving a thinning trail.
      const tail=Math.max(0,sweep-.4);
      stroke(0,tail,sweep);ctx.strokeStyle=burn?'rgba(255,225,170,.9)':skinCut?`rgba(${edge},.95)`:'rgba(240,252,255,.95)';ctx.lineWidth=5*(1-sweep*.5);ctx.stroke();
      stroke(0,Math.max(0,sweep-.18),sweep);ctx.strokeStyle='rgba(255,255,255,1)';ctx.lineWidth=2.5;ctx.stroke();
      sword(ctx,x0+L*sweep,0,Math.PI/2,h,burn?'rgba(255,225,170,.95)':skinCut?`rgba(${edge},.95)`:'rgba(235,250,255,.95)');
    }
    // Wisps lifting off the face.
    if(!reduced)for(let i=0;i<14;i++){
      const u=(i*.0731+.03)%1,rise=((age/700+i*.29)%1),x=x0+L*u,y=-h*.45*rise;
      ctx.fillStyle=burn?`rgba(255,205,115,${.65*(1-rise)})`:skinCut?`rgba(${edge},${.6*(1-rise)})`:`rgba(235,250,255,${.55*(1-rise)})`;ctx.beginPath();ctx.arc(x,y,1.6+1.2*(1-rise),0,TAU);ctx.fill();
    }
    ctx.restore();
    if((burn||frost)&&paintFx){
      const key=burn?'art642':'art655';
      const step=Math.max(48,width*2.2);
      const count=Math.max(1,Math.ceil(L/step));
      for(let i=0;i<count;i++){
        paintFx(ctx,key,x0+(i+0.5)*(L/count),0,L/count,age||0,{height:width*1.4,left,reduced});
      }
    }
  }
  function topAura(ctx,radius,charge,angle,reduced=false){
    if(!(charge>0))return;
    const foot=radius*.65,rx=radius*1.5,ry=radius*.55,full=charge>=.99;
    ctx.save();
    ctx.lineCap='round';
    ctx.beginPath();ctx.ellipse(0,foot,rx,ry,0,0,TAU);
    ctx.fillStyle=full?'rgba(120,255,214,.22)':`rgba(100,234,200,${.12*charge})`;ctx.fill();
    ctx.strokeStyle=full?'rgba(155,255,224,.55)':`rgba(105,234,204,${.28*charge})`;ctx.lineWidth=full?2:1.5;ctx.stroke();
    ctx.beginPath();ctx.ellipse(0,foot,rx,ry,0,-Math.PI/2,-Math.PI/2+TAU*charge);
    ctx.strokeStyle=full?'rgba(220,255,240,.98)':`rgba(185,255,232,${.45+.5*charge})`;ctx.lineWidth=full?3.2:1.5+1.5*charge;ctx.stroke();
    const barW=radius*1.8,barH=5,barX=-barW/2,barY=foot+ry+8;
    ctx.fillStyle='rgba(8,22,20,.72)';
    ctx.fillRect(barX-1,barY-1,barW+2,barH+2);
    ctx.fillStyle=full?'#a8ffdf':'#5de4c7';
    ctx.fillRect(barX,barY,barW*Math.min(1,charge),barH);
    if(full&&!reduced){
      for(let i=0;i<3;i++){
        const start=-angle+i*TAU/3;
        ctx.beginPath();ctx.ellipse(0,foot-8,rx+6,ry+6,0,start,start+.75);
        ctx.strokeStyle='rgba(170,255,228,.9)';ctx.lineWidth=2.8;ctx.stroke();
      }
    }
    ctx.restore();
  }
  const api={timing,draw,wall,topAura,flames,isolated,groundDisk,LOOKS};
  if(typeof module!=='undefined')module.exports=api;else window.skillZoneFx=api;
}());
