// Looping effect sketch for a codex card (Lab skill/spell/augment tabs and
// tools/feedback). Draws one catalog item from its fx/move/blades data on a
// 220×165 canvas; the player stands low in the frame facing up.
// No destructuring/spread: Babel helpers would turn this CommonJS file into
// an ES module in the production build.
// Canvas-only and dependency-light so the feedback page can load it as a
// plain <script> (window.codexPreview) next to skillZoneFx / reverseAfterimage.
(function () {
  const node=typeof module!=='undefined';
  /* eslint-disable global-require */
  const zoneFx=node?require('./skillZoneFx'):window.skillZoneFx;
  const afterimage=node?require('./reverseAfterimage'):window.reverseAfterimage;
  const ghostTrailFx=node?require('./ghostTrailFx'):window.ghostTrailFx;
  const W=220,H=165,SC=.24,PX=W/2,PY=H*.74,DEFAULT_LOOP=2600;
  const GHOST_RUN_MS=1350;
  const TIER={silver:'#c9d1db',gold:'#f2c14e',prismatic:'#c58cff',transcendent:'#ff7ad9'};
  const FOES=[[0,-230],[-110,-170],[105,-300],[-40,-420]];
  const loops=new WeakMap();
  const flightMs=f=>f.flight?1000*f.flight.range/f.flight.speed:0;
  const liveMs=f=>f.flight&&f.flight.landMs!=null?f.flight.landMs:Math.max((f.every||0)*((f.ticks||1)-1)+250,f.last||f.ms||0);
  function timeline(spec){let end=1200;
    (spec.fx||[]).forEach(f=>{end=Math.max(end,(f.delay||0)+flightMs(f)+liveMs(f)+500);});
    if(spec.blades)end=Math.max(end,2600);
    if(spec.wallAugment)end=Math.max(end,spec.wall.ms+(spec.vals.durationMs&&spec.wallAugment==='wallLaunch'?spec.vals.durationMs:0));
    return Math.min(Math.max(end+600,DEFAULT_LOOP),spec.wallAugment?6500:5200);}
  function moveAt(spec,t){ // player offset and where the move started/ended
    const m=spec.move;if(!m)return {x:0,y:0,end:{x:0,y:0}};
    let d=m.dist||160,tx=0,ty=-d;
    if(m.kind==='nearest'){tx=FOES[0][0];ty=FOES[0][1]+(m.stop||70);}
    if(m.kind==='gate')return {x:0,y:0,end:{x:0,y:-m.dist}};
    const mt=m.delay?t-m.delay:t;
    const k=m.kind==='dash'?Math.min(1,Math.max(0,mt)/(m.ms||180)):(mt>0?1:0);
    return {x:tx*k,y:ty*k,end:{x:tx,y:ty}};}
  function ghostPathAt(t){
    const p=Math.min(1,Math.max(0,t/GHOST_RUN_MS));
    return {x:150*Math.sin(p*2*Math.PI),y:-410*p,t};
  }
  function drawGhostPath(ctx,t){
    const end=Math.min(t,GHOST_RUN_MS),start=Math.max(0,t-ghostTrailFx.lifetime);
    if(end<=start)return;
    const points=[];
    for(let at=start;at<end;at+=20)points.push(ghostPathAt(at));
    points.push(ghostPathAt(end));
    ctx.save();ctx.translate(PX,PY);ctx.scale(SC,SC);
    ghostTrailFx.draw(ctx,points,t,0,0,14);
    ctx.restore();
  }
  function anchorPos(f,me,end){
    if(f.at==='origin')return {x:0,y:0};
    if(f.at==='dest')return end;
    if(f.at==='nearest'||f.at==='nearestPoint')return {x:FOES[0][0],y:FOES[0][1]};
    if(f.at==='point'||f.at==='front')return {x:me.x,y:me.y-(f.off||f.len||250)};
    return me;}
  function drawSword(ctx,x,y,a,len,col,widthScale=1){ctx.save();ctx.translate(x,y);ctx.rotate(a);ctx.strokeStyle=col;ctx.lineWidth=3*widthScale;ctx.lineCap='round';
    ctx.beginPath();ctx.moveTo(0,-25*SC);ctx.lineTo(0,-(25+100*len)*SC);ctx.stroke();ctx.restore();}
  function drawWallAugment(ctx,spec,t,P,reduce){
    if(t<0)return;
    const f=spec.wall,v=spec.vals,id=spec.wallAugment;
    const wall=(x,y,angle,left,age,len=f.len)=>{
      if(left<=0)return;
      const p=P(x,y);
      ctx.save();ctx.translate(p[0],p[1]);ctx.rotate(angle);ctx.scale(SC,SC);ctx.translate(-len/2,0);
      zoneFx.wall(ctx,len,30,left,reduce,age);ctx.restore();
    };
    const until=f.ms-t;
    if(id==='wallCitadel'){
      wall(0,-175,0,until,t,210);wall(0,35,0,until,t,210);
      wall(-105,-70,Math.PI/2,until,t,210);wall(105,-70,Math.PI/2,until,t,210);
    }else if(id==='roundWall'){
      for(let i=0;i<6;i++){
        const a=i*Math.PI/3,ap=v.radius*Math.cos(Math.PI/6)*1.5;
        wall(Math.cos(a)*ap,-70+Math.sin(a)*ap,a+Math.PI/2,until,t,v.radius*1.5);
      }
    }else if(id==='wallNet'){
      wall(0,-110,0,until,t);
      if(t>=550){
        wall(0,-245,0,until+550,t-550);
        if(until>0){
          const start=P(0,-110),end=P(0,-245);
          ctx.save();ctx.strokeStyle='rgba(150,225,255,.4)';ctx.lineWidth=v.width*SC;
          ctx.beginPath();ctx.moveTo(start[0],start[1]);ctx.lineTo(end[0],end[1]);ctx.stroke();
          ctx.strokeStyle='#d2f5ff';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(start[0],start[1]);ctx.lineTo(end[0],end[1]);ctx.stroke();ctx.restore();
        }
      }
    }else if(id==='wallLaunch'&&until<=0){
      wall(0,-f.off-v.speed*(-until)/1000,0,v.durationMs+until,-until);
    }else wall(0,-f.off,0,until,t);
  }
  function drawAux(ctx,f,t,P,me,reduce){
    if(t<0)return;const ms=f.ms||(f.ticks?f.ticks*1000:1500);if(t>Math.min(ms,3000)&&!['heal','cost'].includes(f.t))return;
    const px=P(me.x,me.y),x=px[0],y=px[1];ctx.save();
    const ring=(r,col,dash)=>{ctx.strokeStyle=col;ctx.lineWidth=2;if(dash)ctx.setLineDash(dash);ctx.beginPath();ctx.arc(x,y,r,0,7);ctx.stroke();ctx.setLineDash([]);};
    const k=(t%900)/900;
    switch(f.t){
      case 'shield':ring(11,'rgba(120,190,255,.95)');ctx.fillStyle='rgba(120,190,255,.18)';ctx.beginPath();ctx.arc(x,y,11,0,7);ctx.fill();break;
      case 'guard':case 'parry':case 'record':ring(10,f.t==='parry'?'#fff2a8':'#f2c14e',null);break;
      case 'heal':case 'hot':if(t<1400){ctx.fillStyle='rgba(120,230,140,'+(1-t/1400)+')';ctx.font='bold 13px sans-serif';ctx.fillText('+',x+8,y-6-t/60);ctx.fillText('+',x-14,y-2-t/80);}break;
      case 'cost':if(t<700){ctx.fillStyle='rgba(230,60,80,'+(1-t/700)+')';ctx.font='bold 12px sans-serif';ctx.fillText('−',x+8,y-4-t/50);}break;
      case 'buff':{// 피의 연료: red neon bloom behind the body, matching the arena effect.
        const pulse=reduce?1:.8+.2*Math.sin(t/170),g=ctx.createRadialGradient(x,y,2,x,y,16);
        g.addColorStop(0,'rgba(255,60,80,'+(.55*pulse)+')');g.addColorStop(.55,'rgba(255,31,61,'+(.28*pulse)+')');g.addColorStop(1,'rgba(255,31,61,0)');
        ctx.globalCompositeOperation='lighter';ctx.fillStyle=g;ctx.beginPath();ctx.arc(x,y,16,0,7);ctx.fill();break;}
      case 'shots':{ctx.translate(x,y);ctx.scale(SC,SC);zoneFx.draw(ctx,{skill:'mirrorShield',tag:f.tag,kind:'circle',r:f.r||120,age:t,armIn:-t,left:ms-t},{reduced:reduce});break;}
      case 'sanctum':case 'banner':{ctx.translate(x,y);ctx.scale(SC,SC);
        zoneFx.draw(ctx,{skill:f.t==='banner'?'warBanner':'sanctuary',kind:'circle',r:f.r||160,age:t,armIn:-t,left:ms-t},{reduced:reduce,tint:'140,220,150'});break;}
      case 'wall':{const pwx=P(me.x,me.y-(f.off||120)),wx=pwx[0],wy=pwx[1];ctx.translate(wx-(f.len||220)*SC/2,wy);ctx.scale(SC,SC);zoneFx.wall(ctx,f.len||220,30,ms-t,reduce,t);break;}
      case 'decoy':{
        const wave=(t%900)/900;
        if(!reduce){ctx.strokeStyle='rgba(143,208,255,'+(0.55*(1-wave))+')';ctx.lineWidth=1.5;ctx.beginPath();ctx.arc(x,y,7+wave*11,0,7);ctx.stroke();}
        ctx.globalAlpha=.72;ctx.fillStyle='rgba(120,210,255,.32)';ctx.beginPath();ctx.arc(x,y,8,0,7);ctx.fill();
        ctx.fillStyle='#8fd0ff';ctx.beginPath();ctx.arc(x,y-2,5,0,7);ctx.fill();
        ctx.fillRect(x-4,y+2,8,7);
        break;
      }
      case 'trail':{ctx.fillStyle='rgba(200,230,255,.25)';ctx.fillRect(x-3,y,6,40);break;}
      case 'beat':ring(8+k*6,'rgba(255,255,255,'+(1-k)+')');break;
      default:break;
    }
    ctx.restore();}
  // Draw `item` at time `now` (ms). `scale` is the canvas pixel ratio.
  function draw(ctx,item,now,{reduced:reduce=false,scale=2}={}){
    const spec=item.fx||{generic:true,fx:[]};
    let loop=loops.get(item);if(!loop){loop=timeline(spec);loops.set(item,loop);}
    const t=(now%loop)-300;const accent=TIER[item.tier]||'#7fb2ff';
    ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,W*scale,H*scale);ctx.setTransform(scale,0,0,scale,0,0);
    ctx.fillStyle='#1d2129';ctx.fillRect(0,0,W,H);
    const P=(x,y)=>[PX+x*SC,PY+y*SC];
    ctx.strokeStyle='rgba(255,255,255,.05)';ctx.lineWidth=1;for(let x=0;x<W;x+=22){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,H);ctx.stroke();}
    const mv=moveAt(spec,Math.max(t,-1));const me=spec.ghostTrail?ghostPathAt(t):{x:mv.x,y:mv.y};
    if(spec.ghostTrail&&!reduce)drawGhostPath(ctx,t);
    const aug=spec.combatAugment,wallAugment=spec.wallAugment,v=spec.vals||{};
    if(aug==='lightWrist')me.x=Math.sin(Math.max(0,t)/500)*v.movement*470;
    if(wallAugment==='wallPassage')me.y=-Math.min(190,Math.max(0,t-250)/5);
    if(spec.wallAugment)drawWallAugment(ctx,spec,t,P,reduce);
    const strike=t>=0&&t%380<140,hit=Math.floor(t/380);
    let flash=0,slow=aug==='criticalOpening'&&t>=0;
    if(strike&&['heavySwing','closeCombat','decisiveHit','criticalOpening','bleedingEdge','critHarvest','overkill','deathSentence','battleRhythm','bloodPrice'].includes(aug))flash=.55;
    (spec.fx||[]).forEach(f=>{
      const c=Object.assign({},anchorPos(f,me,mv.end));c.x+=f.side||0;c.y-=(f.drift||0)*Math.max(0,t)/1000;const start=f.delay||0;
      if(f.t!=='hit'){drawAux(ctx,f,t,P,me,reduce);return;}
      const st=start+flightMs(f),live=liveMs(f);
      const flying=f.flight&&t>=start&&t<st;
      const warn=t>=0&&t<start&&(f.warn||start>=300||f.tag==='scarEcho');const on=t>=st&&t<st+live;
      if(!warn&&!flying&&!on)return;
      const fade=on?1-Math.min(1,(t-st)/live)*.7:.5;
      const sinceHit=f.flight&&f.every?(t-st)%f.every:t-st;
      if(on&&sinceHit<200)flash=Math.max(flash,1-sinceHit/200);
      if((on&&f.status&&f.status.slow)||(f.status&&f.status.root))slow=slow||on;
      if(f.scarId!=null&&f.tag!=='scarEcho')return;
      const col=f.status&&(f.status.slow||f.status.root)&&!f.power?'120,200,255':f.status&&f.status.burn?'255,140,60':f.status&&f.status.bleed?'230,60,80':'255,235,170';
      ctx.save();const flight=f.flight?Math.min(f.flight.range,Math.max(0,t-start)/1000*f.flight.speed):0;const pcx=P(c.x,c.y-flight),cx=pcx[0],cy=pcx[1];ctx.translate(cx,cy);
      ctx.save();ctx.scale(SC,SC);
      if(f.centered&&f.len){const a=-Math.PI/2+(f.angle||0);ctx.translate(-Math.cos(a)*f.len/2,-Math.sin(a)*f.len/2);}
      const rendered=zoneFx.draw(ctx,{id:f.scarId,skill:item.id==='xQ01'?'reverse':item.previewSkill||item.id,
        tag:f.tag,kind:f.shape,angle:-Math.PI/2+(f.angle||0),r:f.r,length:f.len,width:f.w,spread:f.spread,
        age:t,armIn:(flying?start:st)-t,left:st+live-t,every:f.every,ticks:f.ticks,warn:f.warn,red:!!f.red,echo:f.echo,echoLead:f.echoLead!==false,castX:0,castY:0},{reduced:reduce,tint:'120,230,220'});
      ctx.restore();if(rendered){ctx.restore();return;}
      ctx.rotate(f.angle||0);
      ctx.beginPath();
      if(f.shape==='circle'){ctx.arc(0,0,(f.r||100)*SC,0,7);if(f.ring){ctx.arc(0,0,Math.max(0,(f.r-f.ring))*SC,0,7,true);}}
      else if(f.shape==='cone'){const s=(f.spread||1.6)/2;ctx.moveTo(0,0);ctx.arc(0,0,(f.len||200)*SC,-Math.PI/2-s,-Math.PI/2+s);ctx.closePath();}
      else {const w=(f.w||50)*SC,l=(f.len||250)*SC;ctx.rect(-w/2,-l,w,l);}
      if(warn){ctx.setLineDash([4,3]);ctx.strokeStyle='rgba(255,90,90,.85)';ctx.lineWidth=1.2;ctx.stroke();ctx.fillStyle='rgba(255,60,60,.12)';ctx.fill('evenodd');ctx.setLineDash([]);}
      else{ctx.fillStyle=`rgba(${col},${.42*fade})`;ctx.fill('evenodd');ctx.strokeStyle=`rgba(${col},${.9*fade})`;ctx.lineWidth=1.2;ctx.stroke();}
      ctx.restore();});
    if(spec.move&&spec.move.kind==='gate'&&t>=0){[[0,0],[0,-spec.move.dist]].forEach(q=>{const x=q[0],y=q[1];const pa=P(x,y),a=pa[0],b=pa[1];ctx.strokeStyle='#9ef';ctx.lineWidth=2;ctx.beginPath();ctx.ellipse(a,b,9,13,0,0,7);ctx.stroke();});}
    if((spec.move&&spec.move.kind==='turret')||spec.turret){const pa=P(0,spec.turret?-160:-(spec.move.dist||160)),a=pa[0],b=pa[1];drawSword(ctx,a,b,now/220,.75,'rgba(180,220,255,.8)');ctx.fillStyle='#8ab';ctx.fillRect(a-5,b-5,10,10);}
    if(spec.mirrorClone&&t>=0&&t<2000){
      const o=P(0,0),ox=o[0],oy=o[1];const life=Math.max(0,1-t/2000),ca=-Math.PI/1000*t*2;
      ctx.save();ctx.globalAlpha=.75*Math.min(1,life*4);
      ctx.strokeStyle='rgba(140,230,255,.85)';ctx.lineWidth=2;ctx.beginPath();ctx.arc(ox,oy,10,-Math.PI/2,-Math.PI/2+6.283*life);ctx.stroke();
      ctx.fillStyle='#7cdfff';ctx.beginPath();ctx.arc(ox,oy,25*SC,0,7);ctx.fill();
      if(!reduce){ctx.strokeStyle='rgba(165,245,255,.45)';ctx.lineWidth=4;ctx.beginPath();ctx.arc(ox,oy,26,ca-Math.PI/2-.9,ca-Math.PI/2);ctx.stroke();}
      drawSword(ctx,ox,oy,ca,.95,'#a8f4ff');
      ctx.restore();
    }
    if(spec.causalGhost){
      const g=P(-90,85),gx=g[0],gy=g[1],h=P(me.x,me.y),hx=h[0],hy=h[1];
      ctx.save();ctx.strokeStyle='rgba(242,193,78,.55)';ctx.lineWidth=1.5;ctx.setLineDash([4,4]);
      ctx.beginPath();ctx.moveTo(gx,gy);ctx.lineTo(hx,hy);ctx.stroke();ctx.setLineDash([]);
      ctx.fillStyle='rgba(205,160,255,.35)';ctx.strokeStyle='#f2c14e';ctx.lineWidth=1.5;
      ctx.beginPath();ctx.arc(gx,gy,8,0,7);ctx.fill();ctx.stroke();
      ctx.fillStyle='#e8c4ff';ctx.beginPath();ctx.arc(gx,gy,4.5,0,7);ctx.fill();
      ctx.restore();
    }
    if(spec.thornBastion&&t>=0){
      const pulse=t%700,impact=pulse>=220&&pulse<380;
      if(impact){const o=P(0,-8),ox=o[0],oy=o[1];ctx.save();ctx.strokeStyle='#ffe699';ctx.lineWidth=2;
        for(let i=0;i<4;i++){const a=i*Math.PI/2+t/150;ctx.beginPath();ctx.moveTo(ox+Math.cos(a)*3,oy+Math.sin(a)*3);ctx.lineTo(ox+Math.cos(a)*9,oy+Math.sin(a)*9);ctx.stroke();}ctx.restore();}
    }
    if(spec.critConversion&&t>=0){
      const o=P(0,0),ox=o[0],oy=o[1],pulse=(t%500)/500;
      ctx.save();ctx.strokeStyle='#fff1a6';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(ox,oy-12);ctx.lineTo(ox,oy-36);ctx.stroke();
      ctx.fillStyle='#fff1a6';ctx.beginPath();ctx.arc(ox,oy-39,3+2*(1-pulse),0,7);ctx.fill();ctx.restore();
    }
    if(spec.orbVolley&&t>=0){
      const phase=(t%spec.orbRegen)/spec.orbRegen,from=P(0,-60),to=P(FOES[0][0],FOES[0][1]);
      const x=from[0]+(to[0]-from[0])*phase,y=from[1]+(to[1]-from[1])*phase;
      ctx.save();ctx.fillStyle='rgba(145,225,255,.35)';ctx.beginPath();ctx.arc(x,y,8,0,7);ctx.fill();
      ctx.fillStyle='#b8f2ff';ctx.beginPath();ctx.arc(x,y,4,0,7);ctx.fill();
      const center=P(0,0),cx=center[0],cy=center[1];
      for(let i=0;i<spec.orbCount;i++){const a=(reduce?0:now/500)+i*Math.PI*2/spec.orbCount,rad=14;ctx.fillStyle=i%2?'#8bdfff':'#d2f7ff';ctx.beginPath();ctx.arc(cx+Math.cos(a)*rad,cy+Math.sin(a)*rad,1.7,0,7);ctx.fill();}
      ctx.restore();
    }
    FOES.forEach((q,i)=>{let x=q[0],y=q[1];
      if(spec.thornBastion&&i===0&&t>=0){const pulse=t%700;y=pulse<220?-150+95*pulse/220:-55-Math.min(1,(pulse-220)/160)*95;}
      if(spec.untouchable&&i===0)y=-70;
      if(aug==='closeCombat'&&i===0)y=-55;
      if(wallAugment==='wallIntercept'&&i===0)y=-Math.max(120,230-Math.max(0,t)/4);
      if(wallAugment==='wallLaunch'&&i===0&&t>spec.wall.ms+150)y-=Math.min(140,(t-spec.wall.ms-150)/2);
      if(['bloodiedBlade','overkill','battleRhythm'].includes(aug)&&t>=0&&i<=hit%4&&t%380>140)return;
      const pa=P(x,y),a=pa[0],b=pa[1];ctx.fillStyle=flash>0?`rgb(255,${255-120*flash},${255-160*flash})`:slow?'#7ab8e8':'#c4545b';ctx.beginPath();ctx.arc(a,b,5.5,0,7);ctx.fill();
      if(i===0&&aug==='bleedingEdge'&&t>=320){ctx.fillStyle='#fb7890';ctx.fillRect(a-4,b+8,2,4);ctx.fillRect(a+3,b+6,2,3);}
      if(i===0&&wallAugment==='wallIntercept'&&t>=440&&t<440+v.stunMs){
        ctx.fillStyle='#d4f3ff';ctx.fillRect(a-6,b-11,3,2);ctx.fillRect(a+3,b-11,3,2);
      }
      if(i>0&&i<3&&aug==='overkill'&&strike){
        const from=P(FOES[0][0],FOES[0][1]);ctx.strokeStyle='#c6f2ff';ctx.lineWidth=1.5;
        ctx.beginPath();ctx.moveTo(from[0],from[1]);ctx.lineTo(a,b);ctx.stroke();
      }
      if(i===0&&aug==='deathSentence'){ctx.fillStyle='#303640';ctx.fillRect(a-8,b-11,16,2);ctx.fillStyle='#ff8585';ctx.fillRect(a-8,b-11,7,2);}
      if(spec.untouchable&&i===0){const start=P(0,-230);ctx.strokeStyle='rgba(160,230,255,.65)';ctx.lineWidth=1;ctx.setLineDash([2,3]);ctx.beginPath();ctx.moveTo(start[0],start[1]);ctx.lineTo(a,b-6);ctx.stroke();ctx.setLineDash([]);}
    });
    const ppx=P(me.x,me.y),px=ppx[0],py=ppx[1];
    const bt=spec.move?t-(spec.move.delay||0):-1;
    if(spec.move&&spec.move.kind==='blink'&&bt>=0&&bt<350){const pox=P(0,0),ox=pox[0],oy=pox[1];ctx.strokeStyle='rgba(160,220,255,'+(1-bt/350)+')';ctx.setLineDash([3,3]);ctx.beginPath();ctx.moveTo(ox,oy);ctx.lineTo(px,py);ctx.stroke();ctx.setLineDash([]);}
    const active=arr=>arr&&t>=0&&t<arr[1];
    const cyclone=spec.cyclone&&t>=0&&t<300?1+spec.cyclone*Math.sin(Math.PI*t/300):1;
    const passage=wallAugment==='wallPassage'&&me.y<-spec.wall.off&&t<850+v.durationMs;
    const growth=aug==='bloodiedBlade'?Math.min(v.maxStacks,Math.max(0,hit))*v.length:passage?v.length:0;
    const len=(active(spec.length)?spec.length[0]:1)*cyclone*(1+growth);
    const topTime=spec.top?Math.max(0,t):0;
    const topSpin=topTime<1000?topTime**2/2000:topTime-500;
    const spin=aug==='heavySwing'?1-v.spinCut:aug==='lightWrist'?1+Math.min(v.maxSpin,v.movement*v.conversion):1;
    const angle=spec.classicReverse||spec.afterSpin?(t<0?t/1000*Math.PI:-Math.min(t,300)/300*Math.PI*2-Math.max(0,t-300)/1000*Math.PI)
      :Math.PI/1000*(t<0?t:spec.spin?Math.min(t,spec.spin[1])*spec.spin[0]+Math.max(0,t-spec.spin[1]):t*spin+topSpin+(aug==='overloadSpin'?v.spin*[380,760,1140,1520].reduce((sum,at)=>sum+Math.max(0,t-at),0):0));
    const phase=spec.phase&&t>=0&&t<spec.phase;
    ctx.globalAlpha=phase?.45:1;
    const swordCol=spec.fire&&t>=0&&t<2500?'#ff9a3c':item.fx?'#e9eef7':accent;
    if(spec.afterSpin&&afterimage){
      ctx.save();ctx.translate(px,py);ctx.scale(SC,SC);
      afterimage.draw(ctx,t-300,0,1,170,(c,r,isHead)=>{
        afterimage.silhouette(c,r,isHead);
      },reduce);ctx.restore();
    }
    if(spec.top){
      ctx.save();ctx.translate(px,py);ctx.scale(SC,SC);
      zoneFx.topAura(ctx,25,Math.min(1,topTime/1000),angle,reduce);ctx.restore();
    }
    const critFlash=strike&&(aug==='decisiveHit'?hit===v.hits:['criticalOpening','bleedingEdge','critHarvest','bloodPrice'].includes(aug)&&hit%2===1);
    drawSword(ctx,px,py,angle,len,critFlash?'#ffdf89':passage||(wallAugment==='wallCitadel'&&t>=0)?'#b6f2ff':swordCol,1+Math.max(0,cyclone-1)*.5);
    if(aug==='critHarvest'&&t>=0){
      const left=Math.max(0,1-(t+Math.floor((hit+1)/2)*v.refundMs)/2500);
      ctx.fillStyle='#303640';ctx.fillRect(px-10,py+9,20,2);
      ctx.fillStyle=critFlash?'#ffdf89':'#90bad7';ctx.fillRect(px-10,py+9,20*left,2);
    }
    if(aug==='ironOrbit')drawSword(ctx,px,py,angle+Math.PI,.65,'#b6f2ff');
    if(spec.twin&&t>=0&&t<3000)drawSword(ctx,px,py,angle+Math.PI,1,'#bcd');
    ctx.fillStyle='#ffd27a';ctx.beginPath();ctx.arc(px,py,25*SC,0,7);ctx.fill();ctx.globalAlpha=1;
    if(spec.blades&&t>=0&&t<Math.min(spec.blades.ms||3000,3000)){const n=spec.blades.count||3,r=(spec.blades.r||180)*SC;
      for(let i=0;i<n;i++){
        const a=now/600*(spec.blades.speed||1.5)+i*Math.PI*2/n;
        const bx=px+Math.cos(a)*r,by=py+Math.sin(a)*r;
        if(spec.blades.doll){
          ctx.fillStyle='rgba(255,212,110,.3)';ctx.strokeStyle='#ffd56a';ctx.lineWidth=1.2;
          ctx.beginPath();ctx.arc(bx,by,5.5,0,7);ctx.fill();ctx.stroke();
          drawSword(ctx,bx,by,a+Math.PI/2,.55,'#ffe699');
        }else drawSword(ctx,bx,by,a+Math.PI/2,.45,'#bfe');
      }}
    if(spec.generic){ // shared augments: sword + tier glow
      const pulse=(Math.sin(now/260)+1)/2;ctx.strokeStyle=accent;ctx.globalAlpha=.25+.35*pulse;ctx.lineWidth=2;ctx.beginPath();ctx.arc(px,py,(25+110)*SC,0,7);ctx.stroke();ctx.globalAlpha=1;}
    if(t>=0&&t<180){ctx.strokeStyle='rgba(255,255,255,'+(1-t/180)+')';ctx.lineWidth=2;ctx.beginPath();ctx.arc(px,py,(25+t/3)*SC*2,0,7);ctx.stroke();}
  }
  const api={draw,W,H};
  if(node)module.exports=api;else window.codexPreview=api;
}());
