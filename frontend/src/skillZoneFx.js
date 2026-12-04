// Canvas effects shared with the feedback page. World coordinates, origin at
// the zone centre; the server supplies relative timing, never wall-clock time.
(function () {
  const TAU=Math.PI*2;
  const SUPPORTED=new Set(['crescent','crossScar','needleRain','iaido','horizon','sawThrow','bloodSeal',
      'afterimage','chainRush','magnetLeap','retreatGust','stormTrail','bladeRain','gravityWell','turretWell',
      'phoenix','execCircle','timeGarden','frostMail','freezeWave','emberBloom','sanctuary','warBanner','markShot',
      'lifeAnchor','blink','decoy','turret','mirrorShield','corpseFrost',
      // Augment zones
      'tipBlast','comboMaster','critChainBlast','anchorBlast','oathReturn','killChain','shieldRetort','shardMail',
      'fireworkBlade','xpBomb','catPunch','sonicBlast','ghostSlam','igniteFusion','dawnForge','elementalist',
      'highwayDash','tauntFlag','rainbowKing','doom','heatLeft','blinkPinball',
      'bladeFall','bombMania','meteorFall','meteorStep','meteorSlam','fallingSlamBlades','heavenSmite','anvilDrop','ufoAbduct','wormMarch',
      'energyRelease','waveShot','mirrorShard','laserPointer','discoBall','chaosConcert','endlessCombo',
      'rearGuard','lightTrail','dashFlame','mirrorGiant','spaceSlash','ghostFleet','dragonBreath','voidSlash','clockHands',
      'clockSaw','bladeShards','giantShatter','boomerangSplit','bombCourier','wispEscort','magicalGirl','giantBoulder','runawayTrain',
      'bladeRing','dimShield','gravityFlip','portal','levelShock','iceSlide','treasureMap',
      'allyConvert','copyPaste','miniBossFriend','trojanHorse','giantCactus','hornetNest','dogWalk',
      'powerZone','explosiveBarrel','invulnBell','jumpPad','giantPad','shadowTrap','campfire','allyStake','elementReverse','floorDrawing','ringMiniGame',
      'swordWall','slam','mineDefuser','glassSword','damagePiggyBank','overloadReact','meltReact','triElementBlast',
      'synToyBox','synAnomalyGlitch','synCartoon','synCartoonFever','synFateDice','scratchTicket','wildCardSpell','casinoRoyale','jackpotOverdrive','risingFervor']);
  const BURST_ART={catPunch:'catPaw',fireworkBlade:'fireworkBurst',igniteFusion:'igniteFusionBlast',
    glassSword:'glassShatter',damagePiggyBank:'coinBurst'};
  // Several skills share one look through the zone tag (goldJackpot comes from
  // casinoRoyale, jackpotOverdrive and synFateDice).
  const TAG_BURST_ART={toyFireworkBox:'fireworkBurst',goldJackpot:'coinBurst',cartoonCrash:'fireworkBurst'};
  const REACTION_GROUP={overloadReact:0,meltReact:1,triElementBlast:3};
  const FALL_ART={
    meteorSword:{key:'meteorSword',frames:6,land:3},
    needleDownpour:{key:'needleDownpour',frames:6,land:3,scale:1.45,offset:.57},
    meteor:{key:'meteorRock',frames:6,land:3},
    anvil:{key:'anvilDrop',frames:4,land:1},
    cartoonAnvil:{key:'anvilDrop',frames:4,land:1},
    cartoonFeverDrop:{key:'anvilDrop',frames:4,land:1},
  };
  const clamp=n=>Math.max(0,Math.min(1,n));
  function timing(z,armIn=z.armIn) {
    const active=z.impactAge??-armIn,duration=Math.max(1,z.left+active);
    return {active,duration,progress:clamp(active/duration),
      charge:armIn>0?clamp((z.age||0)/Math.max(1,(z.age||0)+armIn)):1,
      fade:clamp(z.left/Math.min(180,duration)),
      beat:z.every?((Math.max(0,active)%z.every)/z.every):clamp(active/250)};
  }
  function style(z,tint) {
    if(z.red)return '255,95,95';
    if(z.echo==='echoArt')return '125,245,255';
    if(z.echo==='timeSplitter')return '205,160,255';
    if(z.skill==='blink')return '140,185,255';
    if(z.skill==='decoy')return '155,220,255';
    if(z.skill==='afterimage'&&z.tag==='echo2')return '165,200,255';
    if(['phoenix','emberBloom','meteorFall','meteorStep','meteorSlam','fallingSlamBlades','dashFlame','heatLeft','igniteFusion','dawnForge','dragonBreath','bombMania','wispEscort','bombCourier','fireworkBlade'].includes(z.skill))return '255,152,82';
    if(['freezeWave','frostMail','corpseFrost','iceSlide'].includes(z.skill))return '166,226,255';
    if(z.skill==='bloodSeal')return '255,135,158';
    if(['gravityWell','turretWell','gravityFlip','portal','dimShield','spaceSlash','voidSlash','doom','ghostFleet'].includes(z.skill))return '196,172,255';
    if(['heavenSmite','levelShock','xpBomb','treasureMap','clockSaw','clockHands','anvilDrop','miniBossFriend','synFateDice','casinoRoyale','jackpotOverdrive','risingFervor','scratchTicket'].includes(z.skill))return '255,224,118';
    if(['synToyBox'].includes(z.skill))return '244,114,182';
    if(['synAnomalyGlitch','wildCardSpell'].includes(z.skill))return '168,85,247';
    if(['synCartoon','synCartoonFever'].includes(z.skill))return '251,146,60';
    if(['giantCactus','hornetNest','ufoAbduct'].includes(z.skill))return '136,228,142';
    if(z.skill==='magicalGirl')return '255,155,210';
    if(z.skill==='elementalist'){
      if(z.tag==='elem0')return '255,152,82';
      if(z.tag==='elem1')return '136,228,142';
      if(z.tag==='elem2')return '255,224,118';
      return '166,238,255';
    }
    return tint;
  }
  function arc(ctx,r,start,end,color,width=2,ccw=false){
    ctx.beginPath();ctx.arc(0,0,Math.max(0,r),start,end,ccw);ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();
  }
  function line(ctx,x,y,xx,yy,color,width=2){
    ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(xx,yy);ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();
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
  // Returns false for an unknown zone so the existing range display remains
  // available for new skills. Range cues use the server hitbox; rain falls toward points inside it.
  // Standing objects the augments drop on the floor (barrel, bell, pads, trap, fire, stake, red field).
  function drawProp(ctx,z,t,r,reduced,paintFx){
    const tag=z.tag,a=reduced?0:t.active,pulse=reduced?.5:.5+.5*Math.sin(a/240);
    const shadow=()=>{ctx.fillStyle='rgba(0,0,0,.25)';ctx.beginPath();ctx.ellipse(0,r*.75,r*.9,r*.32,0,0,TAU);ctx.fill();};
    if(tag==='barrel'){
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
    if(tag==='bell'){
      shadow();
      if(paintFx?.(ctx,'invulnBell',0,0,r*2.5,0,{frame:0}))return true;
      ctx.save();ctx.translate(0,-r*.9);ctx.rotate(reduced?0:Math.sin(a/260)*.14);ctx.translate(0,r*.9);
      ctx.beginPath();ctx.arc(0,-r*.2,r*.8,Math.PI,0);ctx.lineTo(r*1.05,r*.6);ctx.lineTo(-r*1.05,r*.6);ctx.closePath();
      ctx.fillStyle='#e8c23c';ctx.fill();ctx.strokeStyle='#7a5a12';ctx.lineWidth=2;ctx.stroke();
      ctx.beginPath();ctx.arc(0,r*.72,r*.2,0,TAU);ctx.fillStyle='#7a5a12';ctx.fill();
      ctx.restore();
      return true;
    }
    if(tag==='bellRing'){
      arc(ctx,r,0,TAU,'rgba(255,238,150,.55)',2);
      if(paintFx?.(ctx,'invulnBell',0,0,Math.min(76,r*1.2),t.active,{left:z.left,reduced}))return true;
    }
    if(tag==='jumpPad'||tag==='giantPad'||tag==='miniRing'){
      const big=tag!=='jumpPad',fill=big?'rgba(255,214,70,':'rgba(90,230,200,',edge=big?'rgba(255,238,150,':'rgba(170,255,235,';
      ctx.beginPath();ctx.arc(0,0,r,0,TAU);ctx.fillStyle=fill+(.2+.12*pulse)+')';ctx.fill();
      if(paintFx?.(ctx,'jumpPad',0,0,r*2.15,a,{group:big?1:0,reduced}))return true;
      arc(ctx,r,0,TAU,edge+.9+')',2.5);arc(ctx,r*(.55+.25*pulse),0,TAU,edge+(.5*(1-pulse))+')',1.5);
      for(let i=0;i<2;i++){
        const y=r*.35-i*r*.4;
        ctx.beginPath();ctx.moveTo(-r*.4,y);ctx.lineTo(0,y-r*.35);ctx.lineTo(r*.4,y);ctx.strokeStyle=edge+'.95)';ctx.lineWidth=3;ctx.stroke();
      }
      return true;
    }
    if(tag==='shadowTrap'){
      ctx.beginPath();ctx.arc(0,0,r,0,TAU);ctx.fillStyle='rgba(40,20,70,.4)';ctx.fill();
      arc(ctx,r,0,TAU,'rgba(160,110,230,.85)',2);
      for(let i=0;i<8;i++){
        const ang=i*TAU/8;
        ctx.beginPath();ctx.moveTo(Math.cos(ang-.18)*r*.95,Math.sin(ang-.18)*r*.95);ctx.lineTo(Math.cos(ang)*r*.5,Math.sin(ang)*r*.5);ctx.lineTo(Math.cos(ang+.18)*r*.95,Math.sin(ang+.18)*r*.95);
        ctx.fillStyle='rgba(190,150,255,.65)';ctx.fill();
      }
      return true;
    }
    if(tag==='campfire'){
      arc(ctx,r,0,TAU,'rgba(255,150,70,'+(.28+.2*pulse)+')',1.5);
      ctx.beginPath();ctx.arc(0,0,r,0,TAU);ctx.fillStyle='rgba(255,140,60,.07)';ctx.fill();
      line(ctx,-16,10,16,2,'#6b3f1f',5);line(ctx,-16,2,16,10,'#6b3f1f',5);
      flames(ctx,34,40,a,reduced);
      return true;
    }
    if(tag==='powerZone'){
      ctx.beginPath();ctx.arc(0,0,r,0,TAU);ctx.fillStyle='rgba(255,80,80,'+(.12+.08*pulse)+')';ctx.fill();
      ctx.setLineDash([8,6]);arc(ctx,r,0,TAU,'rgba(255,120,110,.85)',2);ctx.setLineDash([]);
      for(let i=0;i<3;i++){
        const y=((a/900+i/3)%1),h=r*.5*(1-y);
        ctx.beginPath();ctx.moveTo(-r*.25,r*.3-y*r*.7+h*.2);ctx.lineTo(0,r*.3-y*r*.7-h*.25);ctx.lineTo(r*.25,r*.3-y*r*.7+h*.2);
        ctx.strokeStyle='rgba(255,170,150,'+(.8*(1-y))+')';ctx.lineWidth=2.5;ctx.stroke();
      }
      return true;
    }
    if(tag==='allyStake'){
      const beat=z.every?((Math.max(0,t.active)%z.every)/z.every):0;
      arc(ctx,r*beat,0,TAU,'rgba(255,225,150,'+(.7*(1-beat))+')',3);
      arc(ctx,r,0,TAU,'rgba(255,225,150,.18)',1);
      ctx.beginPath();ctx.moveTo(-9,10);ctx.lineTo(0,-34);ctx.lineTo(9,10);ctx.closePath();ctx.fillStyle='#b78b52';ctx.fill();ctx.strokeStyle='#4d3418';ctx.lineWidth=2;ctx.stroke();
      line(ctx,-13,10,13,10,'#4d3418',3);
      return true;
    }
    return false;
  }
  function drawFallingSprite(ctx,z,t,r,reduced,paintFx){
    const fall=FALL_ART[z.tag];
    if(!fall||z.armIn>300)return false;
    const frame=z.armIn>0
      ? Math.min(fall.land-1,Math.floor((1-z.armIn/300)*fall.land))
      : fall.land+Math.min(fall.frames-fall.land-1,Math.floor(t.progress*(fall.frames-fall.land)));
    if(paintFx?.(ctx,fall.key,0,-r*(fall.offset??.65),r*(fall.scale??2),0,{frame:reduced?(z.armIn>0?0:fall.land):frame}))return true;
    if(z.tag!=='needleDownpour')return false;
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
  // Augment zones that borrow existing art instead of their own sprites.
  const ALIAS={returningFlames:'phoenix',eraOfCross:'crossScar'};
  const BOOM_ART={
    emergencyBrake:{key:'bombExplosion',filter:'hue-rotate(190deg) saturate(.55) brightness(1.35)'},
    overflowingCup:{key:'bombExplosion',filter:'hue-rotate(-25deg) saturate(1.6) brightness(.9)'},
    titanSteps:{key:'gatekeeperSlam'},cannonCorpse:{key:'bombExplosion'}};
  const SLASH_LINES=new Set(['eraOfIaido','mountainSplitter','reverseRewind','tipMastery']);
  const THROWN_LINES={rethrust:'thrust',thousandSpears:'thrust',piercingExecute:'thrust',infiniteThrust:'thrust',combo5:'thrust',
    comboThrustDash:'thrust',comboThrustBoomerang:'thrust',elasticArm:'thrust',centrifugalThrow:'sabre'};
  const REUSE_ZONES=new Set(['eraOfTurret','eraOfBoomerang','eraOfSaw','unlimitedBladeWorks','eyeOfTyphoon','cycloneTail','earthPlant',
    'windPath',].concat(Object.keys(BOOM_ART),Array.from(SLASH_LINES),Object.keys(THROWN_LINES)));
  function drawReuse(ctx,z,t,r,reduced,paintArt,paintFx,tint){
    const skill=z.skill,color=style(z,tint),ink=a=>`rgba(${color},${a})`,spin=reduced?0:t.active;
    if(z.kind==='line'&&!SLASH_LINES.has(skill)&&!THROWN_LINES[skill]&&skill!=='windPath')return false;
    ctx.save();
    ctx.globalAlpha*=t.fade;
    ctx.lineCap='round';
    const boom=BOOM_ART[skill];
    if(z.kind==='line'){
      ctx.rotate(z.angle||0);
      if(z.centered)ctx.translate(-(z.length||0)/2,0);
      const len=z.length||100,w=z.width||24,travel=reduced?len*.65:len*clamp(t.active/180),fade=1-t.progress;
      if(SLASH_LINES.has(skill)){
        ctx.fillStyle=ink(.1*fade);ctx.fillRect(0,-w/2,len,w);
        line(ctx,0,0,len,0,ink(.3),Math.max(3,w*.5*fade));
        line(ctx,0,0,len,0,'rgba(240,252,255,.95)',Math.max(2,w*.12*fade));
        const arcW=Math.min(90,w*1.6);
        paintArt?.(ctx,'crescent',travel,0,arcW,Math.PI/2,fade,0,1,arcW*.42);
        if(skill==='reverseRewind')paintFx?.(ctx,'blinkRift',len,0,Math.min(70,w*1.4),t.active,{left:z.left,reduced});
      }else if(THROWN_LINES[skill]==='thrust'){
        const out=reduced?1:clamp(t.active/120),tip=len*(1-(1-out)*(1-out)),bladeLen=96,bladeW=35;
        line(ctx,0,0,tip,0,ink(.35*fade),Math.max(4,w*.45));
        line(ctx,Math.max(0,tip-bladeLen*1.6),0,tip,0,'rgba(240,252,255,.9)',3);
        if(!paintArt?.(ctx,'sabre',tip-bladeLen/2,0,bladeW,Math.PI/2,1,0,1,bladeLen))
          sword(ctx,tip-bladeLen,0,Math.PI/2,bladeLen,ink(.95));
        if(skill==='piercingExecute')paintFx?.(ctx,'executionCross',0,0,Math.min(80,w*1.6),t.active,{left:z.left,reduced});
      }else if(THROWN_LINES[skill]){
        line(ctx,Math.max(0,travel-120),0,travel,0,ink(.4*fade),3);
        if(!paintArt?.(ctx,THROWN_LINES[skill],travel,0,22,Math.PI/2,1,0,1,60))
          sword(ctx,Math.max(0,travel-60),0,Math.PI/2,60,ink(.95));
      }else{
        ctx.fillStyle=ink(.08*fade);ctx.fillRect(0,-w/2,len,w);
        const n=Math.max(2,Math.round(len/60));
        for(let i=0;i<n;i++)if(!paintFx?.(ctx,'windWispAnimation',len*(i+.5)/n,0,Math.min(56,w*1.6),t.active+i*80,{reduced}))
          line(ctx,len*i/n+6,0,len*(i+1)/n-6,0,ink(.5*fade),2);
      }
    }else if(boom){
      if(boom.filter)ctx.filter=boom.filter;
      paintFx?.(ctx,boom.key,0,0,r*1.9,t.active,{left:z.left,reduced});
      ctx.filter='none';
      arc(ctx,r,0,TAU,ink(.4),1.5);
    }else{
      arc(ctx,r,0,TAU,ink(.2),1);
      if(skill==='eraOfTurret'){
        paintArt?.(ctx,'turretBase',0,0,40,0,1);
        paintArt?.(ctx,'sabre',0,0,14,spin/90,1,0,1,40);
      }else if(skill==='eraOfBoomerang'){
        const bladeH=Math.max(30,r*.9);
        if(!paintArt?.(ctx,'sabre',0,0,bladeH*.36,spin/45,1,0,1,bladeH))arc(ctx,r*.6,0,TAU,ink(.8),3);
      }else if(skill==='eraOfSaw'){
        paintFx?.(ctx,'playerSaw',0,0,r*2,0,{angle:spin/70});
      }else if(skill==='unlimitedBladeWorks'){
        if(z.moving)paintArt?.(ctx,'sabre',0,0,17,(z.angle||0)+Math.PI/2,1,0,1,48);
        else paintFx?.(ctx,'giantSwordShards',0,0,r*3,z.impactAge??t.active,{reduced});
      }else if(skill==='eyeOfTyphoon'||skill==='cycloneTail'){
        paintFx?.(ctx,'bladeTempest',0,0,r*2,t.active,{reduced});
      }else if(skill==='earthPlant'){
        arc(ctx,r,0,TAU,ink(.35),2);
        paintFx?.(ctx,'meteorSword',0,-Math.min(r*.3,40),Math.min(r*.6,96),0,{frame:5});
      }
    }
    ctx.restore();
    return true;
  }
  function draw(ctx,z,{tint='120,230,220',reduced=false,paintGhost,paintArt,paintFx}={}) {
    if(z.left<=0)return true;
    const lingeringScar=z.tag==='scarEcho';
    const armIn=lingeringScar?z.armIn-z.every:z.armIn;
    const t=timing(z,armIn),warning=armIn>0,r=z.r||0,skill=z.skill;
    if(ALIAS[skill])return draw(ctx,Object.assign({},z,{skill:ALIAS[skill]}),{tint,reduced,paintGhost,paintArt,paintFx});
    if(warning&&THROWN_LINES[skill]==='thrust')return true;
    if(!warning&&REUSE_ZONES.has(skill)&&drawReuse(ctx,z,t,r,reduced,paintArt,paintFx,tint))return true;
    if(skill==='dashSquad'){
      const run=260,fade=t.active>run?1-(t.active-run)/240:1;
      if(warning||fade<=0)return true;
      const len=z.length||320,w=z.width||90,a=z.angle||0,p=Math.min(1,t.active/run),x=len*(1-(1-p)**2);
      ctx.save();
      ctx.globalAlpha*=fade;
      ctx.lineCap='round';
      ctx.save();ctx.rotate(a);
      line(ctx,Math.max(0,x-150),0,x,0,'rgba(160,215,255,.3)',w*.45);
      line(ctx,Math.max(0,x-100),0,x,0,'rgba(235,250,255,.85)',3);
      ctx.restore();
      ctx.translate(Math.cos(a)*x,Math.sin(a)*x);
      if(!reduced)paintGhost?.(ctx,{mode:'echo2',angle:a});
      ctx.restore();
      return true;
    }
    if(skill==='reverse'&&z.tag==='reverseEcho'){
      const spin=300,a0=z.bladeAngle||0,dir=z.spinDirection||1;
      if(warning||t.active>spin+200)return true;
      const p=Math.min(1,t.active/spin),fade=t.active>spin?1-(t.active-spin)/200:1,a=-(a0+dir*p*TAU);
      ctx.save();
      ctx.globalAlpha*=.7*fade;
      ctx.lineCap='round';
      arc(ctx,r*.92,Math.min(a,a+dir*1.4),Math.max(a,a+dir*1.4),'rgba(181,228,255,.4)',10);
      ctx.rotate(a);
      line(ctx,0,0,r,0,'rgba(225,245,255,.9)',5);
      ctx.restore();
      return true;
    }
    if(skill==='reverse'&&z.tag==='gale'){
      if(warning||!z.every||t.active>=z.every*z.ticks)return true;
      const beat=Math.floor(t.active/z.every),p=reduced?.4:t.beat,fade=1-p;
      ctx.save();
      ctx.globalAlpha*=fade;
      ctx.lineCap='round';
      arc(ctx,r,0,TAU,'rgba(181,228,255,.3)',1.5);
      for(let i=0;i<3;i++){
        const a=i*TAU/3-beat*.55-p*.7;
        arc(ctx,r*(.52+p*.44),a,a+.95,'rgba(171,225,255,.56)',8);
        arc(ctx,r*(.55+p*.44),a+.18,a+.95,'#eefaff',2.5);
      }
      ctx.restore();
      return true;
    }
    if(!SUPPORTED.has(skill)&&!z.echo)return false;
    if((skill==='slam'&&z.tag!=='meteorSword'&&z.tag!=='meteor')||(skill==='swordWall'&&z.tag!=='prison'))return false;
    // The crescent rides on the dash: nothing shows until the slash goes off.
    if(skill==='crescent'&&warning)return true;
    ctx.save();
    const color=style(z,tint),ink=a=>`rgba(${color},${a})`;
    const ghost=opts=>{
      if(paintGhost){paintGhost(ctx,opts||{});return;}
      fallbackGhost(ctx,ink,opts);
    };
    ctx.globalAlpha*=warning?1:t.fade;
    ctx.lineCap='round';
    if(!warning&&z.kind==='circle'&&drawProp(ctx,z,t,r,reduced,paintFx)){ctx.restore();return true;}
    if(warning&&(z.tag==='soulDoll'||z.tag==='trojan')){
      const key=z.tag==='trojan'?'trojanHorse':'soulDoll';
      const options=z.tag==='trojan'?{frame:0}:{reduced};
      if(paintFx?.(ctx,key,0,0,z.tag==='trojan'?77:49,z.age,options)){ctx.restore();return true;}
    }
    // Preparation fills over the actual server delay, rather than pulsing
    // identically to an active hit. Delayed projectiles stay hidden until fired.
    if(warning){
      if(z.echo){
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
        ctx.restore();return true;
      }
      if(z.kind==='line'){
        if(skill==='iaido'&&(!z.tag||z.tag==='iaidoChain')){
          ctx.rotate(z.angle||0);
          if(z.centered)ctx.translate(-(z.length||0)/2,0);
          const len=z.length||100,w=z.width||60,c=t.charge,c2=c*c;
          const g=ctx.createLinearGradient(0,-w/2,0,w/2);
          g.addColorStop(0,'rgba(120,230,220,0)');
          g.addColorStop(.5,ink(.06+.32*Math.pow(c,1.35)));
          g.addColorStop(1,'rgba(120,230,220,0)');
          ctx.fillStyle=g;ctx.fillRect(0,-w/2,len,w);
          const coreG=ctx.createLinearGradient(0,-w*.22,0,w*.22);
          coreG.addColorStop(0,'rgba(220,252,255,0)');
          coreG.addColorStop(.5,`rgba(225,253,255,${(.12+.42*c2).toFixed(3)})`);
          coreG.addColorStop(1,'rgba(220,252,255,0)');
          ctx.fillStyle=coreG;ctx.fillRect(0,-w*.22,len,w*.44);
          const reach=len*c;
          line(ctx,0,0,reach,0,ink(.25+.55*c),6+10*c);
          line(ctx,0,0,reach,0,`rgba(242,254,255,${(.5+.5*c).toFixed(3)})`,1.5+2.8*c);
          if(!reduced&&c>.05){
            const s=5+10*c2;
            ctx.fillStyle=`rgba(255,255,255,${(.5+.5*c).toFixed(3)})`;
            ctx.beginPath();ctx.moveTo(reach-s*1.4,0);ctx.lineTo(reach,s*.35);ctx.lineTo(reach+s*1.4,0);ctx.lineTo(reach,-s*.35);ctx.closePath();ctx.fill();
            ctx.beginPath();ctx.moveTo(reach,-s*1.1);ctx.lineTo(reach+s*.3,0);ctx.lineTo(reach,s*1.1);ctx.lineTo(reach-s*.3,0);ctx.closePath();ctx.fill();
          }
        }else if(z.warn){
          ctx.rotate(z.angle||0);
          if(z.centered)ctx.translate(-(z.length||0)/2,0);
          ctx.fillStyle=ink(.07);ctx.fillRect(0,-z.width/2,z.length,z.width);
          ctx.setLineDash([9,8]);ctx.strokeStyle=ink(.45);ctx.lineWidth=1;ctx.strokeRect(0,-z.width/2,z.length,z.width);ctx.setLineDash([]);
          line(ctx,0,0,z.length*t.charge,0,ink(.4+.5*t.charge),2+3*t.charge);
        }
      }else if(r){
        if(skill==='iaido'&&(!z.tag||z.tag==='iaidoChain')){
          const c=t.charge,c2=c*c;
          const rg=ctx.createRadialGradient(0,0,r*.08,0,0,r);
          rg.addColorStop(0,`rgba(225,253,255,${(.08+.3*c2).toFixed(3)})`);
          rg.addColorStop(.65,ink(.08+.26*c));
          rg.addColorStop(1,'rgba(120,230,220,0)');
          ctx.fillStyle=rg;ctx.beginPath();ctx.arc(0,0,r,0,TAU);ctx.fill();
          arc(ctx,r*c,0,TAU,`rgba(235,253,255,${(.35+.55*c).toFixed(3)})`,2+3*c);
          ctx.restore();return true;
        }
        if(skill==='afterimage'&&z.tag==='echo2'){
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
          ctx.restore();return true;
        }
        if(skill==='decoy'){
          if(t.charge>=.7){
            const k=(t.charge-.7)/.3;
            ctx.setLineDash([7,6]);arc(ctx,r,0,TAU,ink(.25+.65*k),2);ctx.setLineDash([]);
            arc(ctx,r*(1-k*.55),0,TAU,ink(.4+.5*k),2.5);
            for(let i=0;i<6;i++){const a=i*TAU/6;line(ctx,Math.cos(a)*r*.9,Math.sin(a)*r*.9,Math.cos(a)*r*.55,Math.sin(a)*r*.55,ink(.45*k),2);}
          }else{
            ctx.setLineDash([6,8]);arc(ctx,r,0,TAU,ink(.16),1);ctx.setLineDash([]);
          }
          ctx.restore();return true;
        }
        if(FALL_ART[z.tag])ctx.setLineDash([6,6]);
        const downpour=z.tag==='needleDownpour';
        arc(ctx,r,0,TAU,ink(downpour?.13:.2),1);
        arc(ctx,r,-Math.PI/2,-Math.PI/2+TAU*t.charge,ink(downpour?.35:.8),downpour?1.5:3);
        if(FALL_ART[z.tag]){
          ctx.setLineDash([]);
          drawFallingSprite(ctx,z,t,r,reduced,paintFx);
        }
        if(skill==='afterimage'){
          ctx.save();ctx.globalAlpha*=.3+.42*t.charge;
          ghost({mode:'echo',warning:true,charge:t.charge,reduced});
          ctx.restore();
        }
        if(skill==='execCircle'){
          line(ctx,-r*.45,0,r*.45,0,ink(.4),2);line(ctx,0,-r*.45,0,r*.45,ink(.4),2);
          arc(ctx,r*(1-.65*t.charge),0,TAU,ink(.3),1);
        }
      }
      ctx.restore();return true;
    }
    if(z.echo&&z.echoLead!==false)drawEchoCaster(ctx,z,t,ink,ghost,reduced);
    if(drawFallingSprite(ctx,z,t,r,reduced,paintFx)){
      arc(ctx,r,0,TAU,ink(z.tag==='needleDownpour'?.4*t.fade:.55),1.5);
      ctx.restore();return true;
    }
    const burst=TAG_BURST_ART[z.tag]||BURST_ART[skill],reaction=REACTION_GROUP[skill];
    if((burst||reaction!=null)&&paintFx?.(ctx,burst||'elementalReaction',0,0,r*2,t.active,{left:z.left,group:reaction,reduced})){
      arc(ctx,r,0,TAU,ink(.45),1.5);
      ctx.restore();return true;
    }
    if(skill==='iaido'&&(!z.tag||z.tag==='iaidoChain')&&z.kind==='circle'&&r){
      const p=t.progress,fade=Math.pow(1-p,1.35),flash=Math.max(0,1-p*3.8);
      if(flash>0){
        const fg=ctx.createRadialGradient(0,0,0,0,0,r);
        fg.addColorStop(0,`rgba(255,255,255,${(.45*flash).toFixed(3)})`);
        fg.addColorStop(.7,ink(.32*flash));
        fg.addColorStop(1,'rgba(120,230,220,0)');
        ctx.fillStyle=fg;ctx.beginPath();ctx.arc(0,0,r,0,TAU);ctx.fill();
      }
      const split=(reduced?.06:.18)*r*p;
      arc(ctx,r+split,0,TAU,ink(.55*fade),Math.max(2,14*fade));
      arc(ctx,Math.max(0,r-split),0,TAU,ink(.45*fade),Math.max(2,10*fade));
      arc(ctx,r,0,TAU,`rgba(255,255,255,${(.92*fade).toFixed(3)})`,Math.max(2,5*(.35+.65*flash)));
      ctx.restore();return true;
    }
    if(skill==='crescent'&&z.kind==='cone'){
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
      ctx.restore();return true;
    }
    if(z.kind==='line'){
      ctx.rotate(z.angle||0);
      if(z.centered)ctx.translate(-(z.length||0)/2,0);
      const len=z.length||100,w=z.width||24,travel=reduced?len*.65:len*clamp(t.active/180),fade=1-t.progress;
      if(skill==='phoenix'){
        const reach=reduced?len:len*clamp((t.active+80)/220);
        ctx.beginPath();ctx.moveTo(0,0);ctx.quadraticCurveTo(reach*.5,-w*.5,reach,0);ctx.quadraticCurveTo(reach*.5,w*.5,0,0);ctx.fillStyle=ink(.3);ctx.fill();
        for(let i=-1;i<=1;i++)line(ctx,Math.max(0,reach-len*.55),i*w*.15,reach-8,0,ink(i===0?.95:.5),i===0?5:2);
        if(!paintFx?.(ctx,'phoenixFlight',Math.max(0,reach-22),0,Math.min(w,76),t.active,{angle:Math.PI/2,reduced}))
          paintArt?.(ctx,'phoenix',Math.max(0,reach-22),0,Math.min(w,54),Math.PI/2,.9);
      }else if(skill==='crossScar'){
        // Per-stroke seed from the zone id keeps the brushed shape stable across snapshots.
        let h=0;{const sid=String(z.id||'');for(let i=0;i<sid.length;i++)h=(h*31+sid.charCodeAt(i))>>>0;}
        const rnd=k=>((Math.sin(h*.0137+k*12.9898)*43758.5453)%1+1)%1;
        const peak=len*(.3+.35*rnd(1)),bow=w*(rnd(2)-.5)*.5,top=w*(.22+.18*rnd(3)),bot=w*(.18+.18*rnd(4));
        const draw=reduced?len:len*clamp((t.active+40)/150);
        const scarFade=lingeringScar?(.4+.6*Math.max(0,1-t.active/250))*clamp(z.left/500):fade;
        ctx.save();ctx.beginPath();ctx.rect(0,-w,draw,w*2);ctx.clip();
        ctx.beginPath();ctx.moveTo(0,0);ctx.quadraticCurveTo(peak*.6,-top*.9+bow,peak,-top+bow);ctx.quadraticCurveTo(len*.8,-top*.35+bow*.5,len,bow*.3);
        ctx.quadraticCurveTo(len*.75,bot*.4+bow*.5,peak,bot+bow);ctx.quadraticCurveTo(peak*.5,bot*.8,0,0);ctx.closePath();
        ctx.fillStyle=ink(.35*scarFade);ctx.fill();
        ctx.beginPath();ctx.moveTo(0,0);ctx.quadraticCurveTo(peak,bow*.8,len,bow*.3);
        ctx.strokeStyle=lingeringScar?`rgba(235,255,255,${(.95*scarFade).toFixed(3)})`:'rgba(235,255,255,.95)';
        ctx.lineWidth=Math.max(1.5,(3+6*rnd(5))*scarFade);ctx.lineCap='round';ctx.stroke();
        const sx=len*(.15+.3*rnd(6)),sl=len*(.2+.25*rnd(7));
        line(ctx,sx,-top*.45+bow*.6,sx+sl,top*.15+bow*.6,ink(.75*scarFade),1+1.5*rnd(8));
        ctx.restore();
      }else if(skill==='needleRain'||skill==='markShot'){
        line(ctx,Math.max(0,travel-100),0,travel,0,ink(.4),3);
        const bladeLength=Math.min(65,len*.2);
        if(skill!=='markShot'||!paintFx?.(ctx,'markArrow',travel-bladeLength/2,0,bladeLength,t.active,{reduced,angle:Math.PI/2}))sword(ctx,Math.max(0,travel-bladeLength),0,Math.PI/2,bladeLength,ink(.95));
      }else if(skill==='turret'){
        const head=reduced?len*.7:len*clamp(t.active/180);
        ctx.fillStyle=ink(.14);ctx.fillRect(0,-w/2,len,w);
        line(ctx,0,0,head,0,'rgba(235,255,255,.85)',4);
        for(let i=3;i>=1;i--){
          const px=Math.max(0,head-i*34);
          if(px>0)sword(ctx,px,0,Math.PI/2,44,ink(.45*(1-i/4)));
        }
        sword(ctx,head,0,Math.PI/2,54,'rgba(245,255,255,.95)');
      }else if(skill==='laserPointer'){
        line(ctx,0,0,len,0,'rgba(255,95,120,.28)',Math.max(6,w*.55*fade));
        line(ctx,0,0,len,0,'rgba(255,235,240,.95)',Math.max(2,w*.18*fade));
        ctx.beginPath();ctx.arc(len,0,Math.max(3,w*.28*fade),0,TAU);ctx.fillStyle='rgba(255,240,245,.95)';ctx.fill();
      }else if(skill==='discoBall'){
        const hue=Math.round(((z.angle||0)*57+t.active*.35)%360);
        line(ctx,0,0,len,0,`hsla(${hue},95%,65%,${.35*fade})`,Math.max(4,w*.5*fade));
        line(ctx,0,0,len,0,`hsla(${hue},100%,88%,${.9*fade})`,Math.max(2,w*.16*fade));
        for(let i=1;i<=3;i++){
          const px=len*i/4;ctx.beginPath();ctx.arc(px,0,3,0,TAU);ctx.fillStyle='rgba(255,255,255,.9)';ctx.fill();
        }
      }else if(skill==='waveShot'||skill==='chaosConcert'){
        const head=reduced?len*.65:len*clamp(t.active/210);
        ctx.fillStyle=ink(.08*fade);ctx.fillRect(0,-w/2,len,w);
        for(let i=0;i<3;i++){
          const px=Math.max(12,head-i*38);
          ctx.beginPath();ctx.arc(px-w*.4,0,w*.55,-Math.PI*.38,Math.PI*.38);
          ctx.strokeStyle=ink((.85-i*.22)*fade);ctx.lineWidth=3-i*.6;ctx.stroke();
        }
      }else if(skill==='dashFlame'){
        ctx.fillStyle='rgba(255,130,55,.16)';ctx.fillRect(0,-w/2,len,w);
        for(let i=0;i<5;i++){
          const px=len*(i+.5)/5;
          ctx.save();ctx.translate(px,0);flames(ctx,w*.7,w*.65,t.active+i*90,reduced,paintFx);ctx.restore();
        }
      }else if(skill==='spaceSlash'||skill==='voidSlash'||skill==='mirrorGiant'){
        ctx.fillStyle=ink(.22*fade);ctx.fillRect(0,-w/2,len,w);
        if(skill!=='spaceSlash'||!paintFx?.(ctx,'spaceRiftSlash',len/2,0,Math.min(len,w*3),t.active,{left:z.left,reduced})){
          line(ctx,0,0,len,0,'rgba(240,250,255,.95)',Math.max(2,w*.2*fade));
          line(ctx,len*.15,-w*.28,len*.85,w*.28,ink(.7*fade),1.5);
        }
      }else if(skill==='clockHands'){
        line(ctx,0,0,len,0,ink(.85*fade),Math.max(3,w*.18));
        for(let i=1;i<=4;i++){const px=len*i/5;line(ctx,px,-w*.22,px,w*.22,ink(.65*fade),1.5);}
      }else if(skill==='ghostFleet'){
        ctx.fillStyle=ink(.14*fade);ctx.fillRect(0,-w/2,len,w);
        if(!paintFx?.(ctx,'ghostFleet',travel,0,Math.min(94,w*1.5),t.active,{reduced})){
          line(ctx,0,-w*.25,travel,-w*.25,ink(.7*fade),2);
          line(ctx,0,w*.25,travel,w*.25,ink(.7*fade),2);
          ctx.beginPath();ctx.moveTo(travel+10,0);ctx.lineTo(travel-14,-w*.3);ctx.lineTo(travel-14,w*.3);ctx.closePath();
          ctx.fillStyle=ink(.55*fade);ctx.fill();
        }
      }else if(skill==='iaido'&&(!z.tag||z.tag==='iaidoChain')){
        const p=t.progress,fade=Math.pow(1-p,1.35),flash=Math.max(0,1-p*3.8);
        const split=(reduced?.12:(.08+.55*Math.pow(p,.65)))*w,bandH=w*.42;
        for(const dir of [-1,1]){
          const cy=dir*split;
          const bg=ctx.createLinearGradient(0,cy-bandH/2,0,cy+bandH/2);
          bg.addColorStop(0,'rgba(120,230,220,0)');
          bg.addColorStop(.5,ink(.48*fade));
          bg.addColorStop(1,'rgba(120,230,220,0)');
          ctx.fillStyle=bg;ctx.fillRect(0,cy-bandH/2,len,bandH);
        }
        line(ctx,0,0,len,0,ink(.78*fade),Math.max(4,w*.28*fade));
        line(ctx,0,0,len,0,`rgba(255,255,255,${(.96*(.4+.6*flash)).toFixed(3)})`,Math.max(2,6*(.35+.65*flash)));
        if(flash>0){
          for(const px of [len*.15,len*.55,len*.88]){
            const s=(10+w*.22)*flash;
            line(ctx,px-s*.7,-s,px+s*.7,s,`rgba(255,255,255,${(.9*flash).toFixed(3)})`,2.5);
          }
        }
        if(!reduced)for(let i=1;i<=5;i++){
          const px=len*i/6,sy=(i%2?1:-1)*(10+w*.4*p);
          line(ctx,px-14,sy*.4,px+14,sy,ink(.55*fade),2);
        }
      }else{
        ctx.fillStyle=ink(.08);ctx.fillRect(0,-w/2,len,w);
        const slant=skill==='crossScar'?w*.3:0;
        line(ctx,0,slant,len,-slant,ink(.16),w*.6*(1-t.progress));
        line(ctx,0,slant,len,-slant,ink(.9),Math.max(2,w*.06*(1-t.progress)));
        if(!reduced)for(let i=1;i<=4;i++){
          const x=len*i/5;line(ctx,x-10,-w*.25*(1-t.progress),x+10,w*.25*(1-t.progress),ink(.4),2);
        }
      }
    }else if(z.kind==='cone'){
      ctx.rotate(z.angle||0);
      const len=z.length||180,half=(z.spread||1.2)/2;
      if(skill==='dragonBreath'){
        const reach=reduced?len:len*clamp((t.active+60)/220);
        ctx.beginPath();ctx.moveTo(0,0);ctx.arc(0,0,reach,-half,half);ctx.closePath();ctx.fillStyle='rgba(255,115,45,.26)';ctx.fill();
        ctx.beginPath();ctx.moveTo(0,0);ctx.arc(0,0,reach*.72,-half*.65,half*.65);ctx.closePath();ctx.fillStyle='rgba(255,215,115,.35)';ctx.fill();
        arc(ctx,reach*.95,-half,half,'rgba(255,180,95,.85)',2.5);
      }else{
        const head=reduced?half:-half+(z.spread||1.2)*clamp(t.active/180),tail=Math.max(-half,head-.65);
        ctx.beginPath();ctx.moveTo(0,0);ctx.arc(0,0,len,-half,half);ctx.closePath();ctx.fillStyle=ink(.05);ctx.fill();
        ctx.beginPath();ctx.arc(0,0,len,tail,head);ctx.arc(0,0,len*.62,head,tail,true);ctx.closePath();ctx.fillStyle=ink(.38);ctx.fill();
        arc(ctx,len*.96,tail,head,ink(.95),3);
      }
    }else if(skill==='sawThrow'&&z.tag!=='sawKing'){
      ctx.rotate(reduced?0:t.active/85);
      if(!paintFx?.(ctx,'playerSaw',0,0,r*2,t.active,{reduced})){
      ctx.beginPath();for(let i=0;i<32;i++){
        const a=i*TAU/32,rr=r*(i%2?.72:.96),x=Math.cos(a)*rr,y=Math.sin(a)*rr;
        if(i===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);
      }ctx.closePath();ctx.fillStyle=ink(.18);ctx.fill();ctx.strokeStyle=ink(.85);ctx.lineWidth=2;ctx.stroke();
      arc(ctx,r*.38,0,TAU,ink(.7),3);line(ctx,-r*.24,0,r*.24,0,ink(.6),2);}
    }else if(skill==='bladeRain'){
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
    }else if((skill==='gravityWell'||skill==='turretWell')&&z.tag!=='wellEnd'){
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
    }else if(skill==='sanctuary'){
      const green=a=>`rgba(105,232,160,${a})`,spin=reduced?0:t.active/11000;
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
    }else if(skill==='timeGarden'||skill==='warBanner'){
      arc(ctx,r,0,TAU,ink(.45),2);arc(ctx,r*.86,0,TAU,ink(.2),1);
      const spin=reduced?0:t.active/4000;
      for(let i=0;i<12;i++){
        const a=i*TAU/12+spin;line(ctx,Math.cos(a)*r*.92,Math.sin(a)*r*.92,Math.cos(a)*r*.98,Math.sin(a)*r*.98,ink(.65),2);
      }
      if(skill==='timeGarden'){
        line(ctx,0,0,Math.cos(spin)*r*.5,Math.sin(spin)*r*.5,ink(.45),2);
        line(ctx,0,0,Math.sin(spin)*r*.28,-Math.cos(spin)*r*.28,ink(.65),3);
      }else if(skill==='warBanner'){
        if(!paintFx?.(ctx,'warBannerWave',0,-22,76,t.active,{reduced})){
          line(ctx,0,14,0,-45,ink(.95),4);
          ctx.beginPath();ctx.moveTo(0,-45);ctx.lineTo(35,-35);ctx.lineTo(0,-23);ctx.closePath();ctx.fillStyle=ink(.65);ctx.fill();
        }
      }else{
        line(ctx,-14,0,14,0,ink(.75),5);line(ctx,0,-14,0,14,ink(.75),5);
      }
    }else if(skill==='mirrorShield'){
      const turn=reduced?0:t.active/900;
      if(z.tag==='concaveMirror'){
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
    }else if(skill==='frostMail'||skill==='freezeWave'||skill==='corpseFrost'){
      if(z.tag==='icicle'){
        for(let i=0;i<12;i++){
          ctx.save();ctx.rotate(i*TAU/12);ctx.beginPath();ctx.moveTo(r*.55,-7);ctx.lineTo(r*.98,0);ctx.lineTo(r*.55,7);ctx.closePath();ctx.fillStyle=ink(.8);ctx.fill();ctx.restore();
        }
      }
      const radius=skill==='freezeWave'?r*(reduced?1:clamp(t.active/190)):r;
      arc(ctx,radius,0,TAU,ink(.65),3);
      for(let i=0;i<8;i++){
        ctx.save();ctx.rotate(i*TAU/8);const d=radius*.74;
        line(ctx,d-12,0,d+12,0,ink(.7),2);line(ctx,d-6,-7,d+6,7,ink(.7),2);line(ctx,d-6,7,d+6,-7,ink(.7),2);ctx.restore();
      }
    }else if(skill==='lifeAnchor'){
      if(!paintFx?.(ctx,'lifeAnchorAnimation',0,-12,64,z.age,{reduced})){
        paintFx?.(ctx,'lifeAnchor',0,-12,64);
      }
    }else if(skill==='bloodSeal'){
      arc(ctx,r*.8,0,TAU,ink(.8),2);ctx.rotate(Math.PI/4);ctx.strokeStyle=ink(.8);ctx.lineWidth=2;ctx.strokeRect(-r*.42,-r*.42,r*.84,r*.84);
    }else if(skill==='stormTrail'){
      // A plain ground patch: soft fill with a thin solid edge, fading out over its life.
      const life=clamp(z.left/600);
      ctx.beginPath();ctx.arc(0,0,r,0,TAU);ctx.fillStyle=ink(.16*life);ctx.fill();
      arc(ctx,r,0,TAU,ink(.45*life),1.5);
    }else if(skill==='blink'){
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
    }else if(skill==='afterimage'){
      const second=z.tag==='echo2',sweep=reduced?1:clamp(t.active/190);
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
    }else if(skill==='decoy'){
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
    }else if(skill==='clockSaw'){
      const spin=reduced?0:t.active/90;
      if(paintFx?.(ctx,'clockSaw',0,0,r*2.14,0,{angle:spin})){ctx.restore();return true;}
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
    }else if(skill==='bladeRing'||z.tag==='prison'){
      const spin=reduced?0:t.active/140;
      arc(ctx,r,0,TAU,ink(.3),1.5);
      if(z.tag==='moon'||z.tag==='prison'){
        const key=z.tag==='moon'?'moonBlade':'swordWallPrison';
        if(paintFx?.(ctx,key,0,0,r*2.12,t.active,{reduced})){ctx.restore();return true;}
      }
      if(z.tag!=='prison')arc(ctx,z.ring||r*.36,0,TAU,ink(.2),1);
      for(let i=0;i<6;i++){
        const a=spin+i*TAU/6,br=r*.72;
        sword(ctx,Math.cos(a)*br,Math.sin(a)*br,a+Math.PI/2,36,ink(.88));
      }
    }else if(skill==='dimShield'){
      if(z.tag==='dimMirror'){
        ctx.beginPath();
        for(let i=0;i<8;i++){const a=i*TAU/8+(reduced?0:t.active/900);if(i===0)ctx.moveTo(Math.cos(a)*r,Math.sin(a)*r);else ctx.lineTo(Math.cos(a)*r,Math.sin(a)*r);}
        ctx.closePath();ctx.fillStyle=ink(.1);ctx.fill();ctx.strokeStyle=ink(.75);ctx.lineWidth=2;ctx.stroke();
      }else{
        const expand=reduced?1:clamp(t.active/180);
        arc(ctx,r*expand,0,TAU,ink(.8),3);
        for(let i=0;i<8;i++){const a=i*TAU/8,d=r*(.35+.6*expand);line(ctx,Math.cos(a)*(d-8),Math.sin(a)*(d-8),Math.cos(a)*(d+8),Math.sin(a)*(d+8),ink(.85),2.5);}
      }
    }else if(skill==='gravityFlip'){
      const isPull=z.tag==='pull';
      arc(ctx,r,0,TAU,ink(.35),1.5);
      for(let i=0;i<3;i++){
        const phase=reduced?(i+1)/4:((t.active/500+i/3)%1);
        const rr=r*(isPull?1-phase*.85:.2+.8*phase);
        arc(ctx,rr,0,TAU,ink(.75*(1-phase)),2);
      }
    }else if(skill==='portal'){
      const spin=reduced?0:t.active/320;
      arc(ctx,r,0,TAU,ink(.8),2.5);
      if(z.tag==='gate'&&paintFx?.(ctx,'dimensionalPortal',0,0,r*2,t.active,{reduced})){ctx.restore();return true;}
      for(let i=0;i<3;i++){arc(ctx,r*(.3+.25*i),spin+i,spin+i+Math.PI*1.3,ink(.65),2);}
      ctx.beginPath();ctx.arc(0,0,r*.2,0,TAU);ctx.fillStyle=ink(.55);ctx.fill();
    }else if(skill==='treasureMap'){
      ctx.setLineDash([6,6]);arc(ctx,r,0,TAU,ink(.7),2);ctx.setLineDash([]);
      if(paintFx?.(ctx,'treasureMapMark',0,0,Math.min(60,r),t.active,{reduced})){ctx.restore();return true;}
      const s=Math.min(26,r*.45);
      line(ctx,-s,-s,s,s,'rgba(255,220,95,.95)',5);line(ctx,-s,s,s,-s,'rgba(255,220,95,.95)',5);
    }else if(skill==='iceSlide'){
      arc(ctx,r,0,TAU,ink(.45),2);
      ctx.save();ctx.rotate(z.angle||0);
      for(let i=-1;i<=1;i++){
        const ox=i*r*.28;
        line(ctx,ox-10,-r*.28,ox+8,0,ink(.85),2.5);line(ctx,ox+8,0,ox-10,r*.28,ink(.85),2.5);
      }
      ctx.restore();
    }else if(skill==='heavenSmite'||skill==='levelShock'){
      const expand=reduced?1:clamp(t.active/180);
      arc(ctx,r*expand,0,TAU,ink(.8),3);
      if(skill==='heavenSmite')line(ctx,0,-r*1.8,0,0,'rgba(255,245,195,.85)',Math.max(3,10*(1-t.progress)));
      if(!paintFx?.(ctx,'smiteImpact',0,0,r*1.5,t.active,{left:z.left,reduced})){
        for(let i=0;i<6;i++){const a=i*TAU/6;line(ctx,0,0,Math.cos(a)*r*.8*expand,Math.sin(a)*r*.8*expand,ink(.85),2);}
      }
    }else if(skill==='ufoAbduct'){
      arc(ctx,r,0,TAU,ink(.6),2);
      ctx.beginPath();ctx.moveTo(-r*.22,-r*.85);ctx.lineTo(r*.22,-r*.85);ctx.lineTo(r*.55,0);ctx.lineTo(-r*.55,0);ctx.closePath();
      ctx.fillStyle=ink(.18);ctx.fill();
      if(!paintFx?.(ctx,'ufoAbduct',0,-r*.9,Math.min(118,r*1.1),t.active,{reduced})){
        ctx.beginPath();ctx.ellipse(0,-r*.88,r*.38,r*.14,0,0,TAU);ctx.fillStyle=ink(.85);ctx.fill();
      }
    }else if(skill==='bladeFall'){
      const drop=reduced?0:(1-clamp(t.active/160))*r*1.1;
      arc(ctx,r*clamp(t.active/160),0,TAU,ink(.7),2.5);
      sword(ctx,0,-drop,Math.PI,Math.min(72,r*.9),ink(.92));
    }else if(skill==='wispEscort'){
      if(paintFx?.(ctx,'wispEscort',0,0,r*1.5,t.active,{reduced})){ctx.restore();return true;}
      ctx.beginPath();ctx.arc(0,0,r*.55,0,TAU);ctx.fillStyle=ink(.45);ctx.fill();
      ctx.beginPath();ctx.arc(0,0,r*.28,0,TAU);ctx.fillStyle='rgba(255,245,215,.9)';ctx.fill();
      flames(ctx,r*.9,r*.9,t.active,reduced,paintFx);
    }else if(skill==='magicalGirl'){
      if(z.tag==='heart'&&paintFx?.(ctx,'magicalGirlHeart',0,0,r*1.45)){ctx.restore();return true;}
      const spin=reduced?0:t.active/150;
      arc(ctx,r*.75,0,TAU,ink(.7),2);
      for(let i=0;i<5;i++){const a=spin+i*TAU/5;line(ctx,0,0,Math.cos(a)*r*.7,Math.sin(a)*r*.7,'rgba(255,220,245,.9)',2.5);}
    }else if(skill==='sonicBlast'||skill==='highwayDash'){
      for(let i=0;i<3;i++){
        const expand=reduced?(.4+.25*i):clamp((t.active-i*45)/200);
        if(expand>0)arc(ctx,r*expand,0,TAU,ink(.85*(1-expand*.6)),3-i*.6);
      }
    }else if(skill==='boomerangSplit'){
      ctx.rotate(z.angle||0);
      const spin=reduced?0:t.active/75;
      if(!reduced&&z.moving)line(ctx,-r*1.25,0,-r*.2,0,ink(.45),2.5);
      if(!paintArt?.(ctx,'glassShot',0,0,r*1.7,spin+Math.PI/2,1)){
        ctx.rotate(spin);
        ctx.beginPath();ctx.moveTo(14,0);ctx.lineTo(-8,-6);ctx.lineTo(-4,0);ctx.lineTo(-8,6);ctx.closePath();
        ctx.fillStyle='rgba(235,253,255,.95)';ctx.fill();
        ctx.strokeStyle=ink(.9);ctx.lineWidth=1.8;ctx.stroke();
      }
    }else if(skill==='shardMail'||skill==='bladeShards'||skill==='giantShatter'){
      const expand=reduced?1:clamp(t.active/180);
      arc(ctx,r*expand,0,TAU,ink(.55),2);
      for(let i=0;i<6;i++){
        const a=i*TAU/6+(reduced?0:t.active/200),d=r*(.35+.5*expand);
        ctx.save();ctx.translate(Math.cos(a)*d,Math.sin(a)*d);ctx.rotate(a);
        ctx.beginPath();ctx.moveTo(9,0);ctx.lineTo(-5,-4);ctx.lineTo(-5,4);ctx.closePath();
        ctx.fillStyle=ink(.9);ctx.fill();ctx.restore();
      }
    }else if(skill==='fireworkBlade'){
      const expand=reduced?1:clamp(t.active/200),cols=['rgba(255,130,180,.9)','rgba(130,240,255,.9)','rgba(255,225,115,.9)'];
      arc(ctx,r*expand,0,TAU,ink(.6),2);
      for(let i=0;i<12;i++){
        const a=i*TAU/12;line(ctx,Math.cos(a)*r*.25*expand,Math.sin(a)*r*.25*expand,Math.cos(a)*r*.92*expand,Math.sin(a)*r*.92*expand,cols[i%3],2.5);
      }
    }else if(skill==='giantCactus'){
      arc(ctx,r*.7,0,TAU,ink(.55),2);
      const size=Math.min(115,r*1.75);
      if(!paintFx?.(ctx,'giantCactusAnimation',0,0,size,t.active,{reduced})&&!paintFx?.(ctx,'giantCactus',0,0,size))
        for(let i=0;i<8;i++){const a=i*TAU/8;line(ctx,Math.cos(a)*r*.4,Math.sin(a)*r*.4,Math.cos(a)*r*.95,Math.sin(a)*r*.95,ink(.9),2.5);}
    }else if(skill==='hornetNest'){
      arc(ctx,r*.75,0,TAU,ink(.35),1.5);
      for(let i=0;i<5;i++){
        const a=i*TAU/5+(reduced?0:t.active/110),d=r*.45;
        const x=Math.cos(a)*d,y=Math.sin(a)*d;
        if(!paintFx?.(ctx,'hornet',x,y,25,t.active+i*57,{angle:a+Math.PI/2,reduced})){
          ctx.beginPath();ctx.arc(x,y,4,0,TAU);ctx.fillStyle='rgba(255,218,75,.95)';ctx.fill();
        }
      }
    }else if(skill==='allyConvert'||skill==='copyPaste'||skill==='miniBossFriend'||skill==='trojanHorse'||skill==='dogWalk'){
      arc(ctx,r*.85,0,TAU,ink(.65),2);
      const key=z.tag==='soulDoll'?'soulDoll':skill==='miniBossFriend'?'miniSwordSaint':skill==='dogWalk'?'dogWalk':skill==='trojanHorse'?'trojanHorse':null;
      const options=skill==='trojanHorse'?{frame:1}:{reduced};
      if(key&&paintFx?.(ctx,key,0,0,Math.min(85,r*1.7),t.active,options)){ctx.restore();return true;}
      arc(ctx,r*.45,0,TAU,ink(.4),1.5);
      ctx.beginPath();ctx.arc(0,0,Math.max(4,r*.18),0,TAU);ctx.fillStyle=ink(.85);ctx.fill();
    }else if(skill==='wormMarch'){
      arc(ctx,r,0,TAU,ink(.52),2);
      paintFx?.(ctx,'wormMarch',0,0,Math.min(110,r*1.3),t.active,{reduced});
    }else if(skill==='mineDefuser'){
      if(z.mine){
        if(!paintFx?.(ctx,'defusedMine',0,0,Math.min(42,r),t.active,{reduced}))arc(ctx,9,0,TAU,ink(.72),2);
      }else{
        arc(ctx,r,0,TAU,ink(.66),2);
        paintFx?.(ctx,'bombExplosion',0,0,r*1.85,t.active,{left:z.left,reduced});
      }
    }else if(skill==='meteorFall'||skill==='meteorStep'||skill==='meteorSlam'||skill==='fallingSlamBlades'||skill==='bombMania'||skill==='igniteFusion'||skill==='dawnForge'||skill==='heatLeft'||skill==='bombCourier'){
      if(skill==='bombCourier'&&z.moving&&paintFx?.(ctx,'bombCourier',0,0,Math.min(64,r*1.2),t.active,{reduced})){
        ctx.restore();return true;
      }
      const expand=reduced?1:clamp(t.active/180);
      arc(ctx,r*expand,0,TAU,ink(.75),3);
      if(!paintFx?.(ctx,'bombExplosion',0,0,r*1.85,t.active,{left:z.left,reduced})){
        for(let i=0;i<8;i++){const a=i*TAU/8;line(ctx,Math.cos(a)*r*.25*expand,Math.sin(a)*r*.25*expand,Math.cos(a)*r*.9*expand,Math.sin(a)*r*.9*expand,ink(.8),3);}
      }
    }else{
      // Arrival bursts, execution, embers, well detonation and general blast rings.
      const expand=reduced?1:clamp(t.active/180);
      if(skill==='rainbowKing'){
        const hue=reduced?40:Math.round((t.active*.6)%360);
        arc(ctx,r*expand,0,TAU,`hsla(${hue},95%,68%,.85)`,3.5);
      }else{
        arc(ctx,r*expand,0,TAU,ink(.7),3);
      }
      const artKey=skill==='emberBloom'?'emberBloom':skill==='execCircle'?'executionCross':null;
      const painted=artKey&&paintFx?.(ctx,artKey,0,0,r*2,t.active,{left:z.left,reduced});
      if(!painted&&skill==='execCircle'){
        line(ctx,-r*.65,-r*.65,r*.65,r*.65,ink(.9),5*(1-t.progress)+1);
        line(ctx,-r*.65,r*.65,r*.65,-r*.65,ink(.9),5*(1-t.progress)+1);
      }else if(!painted)for(let i=0;i<8;i++){
        ctx.save();ctx.rotate(i*TAU/8);
        line(ctx,r*.3*expand,0,r*.85*expand,0,ink(.7),skill==='emberBloom'?4:2);ctx.restore();
      }
    }
    ctx.restore();return true;
  }
  // 검벽: one continuous, gently bowed wind wall (no separate blades). Thick
  // soft layers make the body; streaks flow along it and wisps rise off it.
  function wall(ctx,length,width,left,reduced,age,burn){
    age=age||0;
    const L=length,x0=0,h=width+44,flow=reduced?0:age/90,bow=length*(.08+(reduced?0:.06*(1-clamp(age/200))));
    const yAt=u=>-bow*Math.sin(Math.PI*u);
    const curve=(off,from,to)=>{
      ctx.beginPath();
      for(let i=0;i<=32;i++){const u=from+(to-from)*i/32,x=x0+L*u,y=yAt(u)+off;if(i)ctx.lineTo(x,y);else ctx.moveTo(x,y);}
    };
    ctx.save();ctx.globalAlpha*=clamp(left/240);ctx.lineCap='round';ctx.lineJoin='round';
    // Body: stacked soft strokes along the bow read as one solid curtain.
    const layers=burn
      ?[[h,'rgba(255,110,50,.14)'],[h*.72,'rgba(255,140,60,.2)'],[h*.46,'rgba(255,175,85,.28)'],[h*.2,'rgba(255,230,175,.55)']]
      :[[h,'rgba(120,200,255,.12)'],[h*.72,'rgba(150,220,255,.18)'],[h*.46,'rgba(185,235,255,.26)'],[h*.2,'rgba(225,248,255,.5)']];
    layers.forEach(layer=>{curve(0,0,1);ctx.strokeStyle=layer[1];ctx.lineWidth=layer[0];ctx.stroke();});
    // Edges.
    curve(-h*.42,0,1);ctx.strokeStyle=burn?'rgba(255,195,120,.65)':'rgba(210,245,255,.55)';ctx.lineWidth=1.5;ctx.stroke();
    curve(h*.42,0,1);ctx.strokeStyle=burn?'rgba(255,155,80,.4)':'rgba(210,245,255,.35)';ctx.lineWidth=1;ctx.stroke();
    // Wind streaks travelling along the wall.
    for(let k=0;k<6;k++){
      const off=(k/5-.5)*h*.7,len=.18+.08*(k%3),start=((flow*.09+k*.37)%(1+len))-len;
      const a=Math.max(0,start),b=Math.min(1,start+len);
      if(b<=a)continue;
      curve(off+Math.sin(flow+k)*3,a,b);ctx.strokeStyle=burn?`rgba(255,230,170,${.45+.15*(k%2)})`:`rgba(240,252,255,${.35+.1*(k%2)})`;ctx.lineWidth=k%2?2:1.2;ctx.stroke();
    }
    // Wisps lifting off the face.
    if(!reduced)for(let i=0;i<14;i++){
      const u=(i*.0731+.03)%1,rise=((age/700+i*.29)%1),x=x0+L*u,y=yAt(u)-h*.45*rise;
      ctx.fillStyle=burn?`rgba(255,205,115,${.65*(1-rise)})`:`rgba(235,250,255,${.55*(1-rise)})`;ctx.beginPath();ctx.arc(x,y,1.6+1.2*(1-rise),0,TAU);ctx.fill();
    }
    ctx.restore();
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
  const api={timing,draw,wall,topAura,flames};
  if(typeof module!=='undefined')module.exports=api;else window.skillZoneFx=api;
}());
