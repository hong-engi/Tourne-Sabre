const TAU=Math.PI*2;
const DEG=Math.PI/180;
const PURSUIT_RANGE=500;
const PURSUIT_COOLDOWN=5000;

function createLateBossCombat({phase,stop,aimAt,turnToward,dmg,keepRange,chase,clamp}){
  function destination(A,e,x,y,r,from){return A.bossDestination(e,x,y,r,from);}
  function featherVolley(A,e,now,aim,homingDelay=200,turnRate=1.35,indices=null){
    e.bodyActionAt=now;
    const base=aim==null?(e.facing||0):aim;
    for(const i of (indices||[-3,-2,-1,0,1,2,3])){
      const a=base+i*18*DEG;
      A.addShot(e,{kind:'feather',x:e.x+Math.cos(a)*(e.r+8),y:e.y+Math.sin(a)*(e.r+8),vx:Math.cos(a)*340,vy:Math.sin(a)*340,r:14,
        damage:dmg(A,e,13,now),until:now+2600,finite:true,swattable:true,homing:turnRate,homingAt:now+homingDelay,homingUntil:now+1400});
    }
  }
  function stormray(A,e,c){
    const {now}=c,enraged=e.hp<e.hpmax*.5;
    e.armor=e.phase==='rest'?1.4:1;
    if(e.featherAt&&now>=e.featherAt){
      e.featherAt=0;
      const indices=e.featherIndices||null;e.featherIndices=null;
      featherVolley(A,e,now,e.featherAngle,indices?350:200,indices?.9:1.35,indices);
    }
    if(e.featherSecondWarnAt&&now>=e.featherSecondWarnAt){
      e.featherSecondWarnAt=0;
      const base=Math.atan2(c.p.y-e.y,c.p.x-e.x);
      e.featherAngle=base;e.featherAt=now+350;e.featherIndices=[-1,0,1];
      for(const i of [-1,0,1])A.addHazard(e,{kind:'line',x:e.x,y:e.y,angle:base+i*18*DEG,length:360,width:10,armAt:e.featherAt,until:e.featherAt,telegraph:true,style:'wind'});
    }
    if(e.phase==='glide'){
      const dx=e.glideEndX-e.x,dy=e.glideEndY-e.y,d=Math.hypot(dx,dy);
      if(d>1450*c.dt&&now<e.phaseUntil){
        e.vx=dx/d*1450;e.vy=dy/d*1450;return;
      }
      if(d>0&&d<=1450*c.dt){e.x=e.glideEndX;e.y=e.glideEndY;}
      stop(e);e.passThrough=false;e.invulnUntil=0;
        if(enraged){
          const a=Math.atan2(e.y-e.glideStartY,e.x-e.glideStartX),len=Math.hypot(e.x-e.glideStartX,e.y-e.glideStartY);
          A.addHazard(e,{kind:'line',x:e.glideStartX,y:e.glideStartY,angle:a,length:len,width:68,armAt:now,until:now+2800,damage:dmg(A,e,14,now),tick:true,tickMs:400,effect:'slow',force:.65,hitSlow:{ms:600,factor:.65},art:'windWisp',fx:'stormGlideShear'});
          const base=Math.atan2(c.p.y-e.y,c.p.x-e.x);
          e.featherAngle=base;e.featherAt=now+350;e.featherIndices=[-3,-2,2,3];
          for(const i of [-3,-2,2,3])A.addHazard(e,{kind:'line',x:e.x,y:e.y,angle:base+i*18*DEG,length:360,width:10,armAt:e.featherAt,until:e.featherAt,telegraph:true,style:'wind'});
          e.featherSecondWarnAt=now+350;
          e.restUntil=now+2100;phase(e,'rest',2100,now);e.armor=1.4;
        }else{
          featherVolley(A,e,now,Math.atan2(c.p.y-e.y,c.p.x-e.x),350,.9);
          e.restUntil=now+2600;phase(e,'rest',2600,now);e.armor=1.4;
        }
      return;
    }
    if(e.phase==='leapUp'){
      stop(e);
      if(now>=e.phaseUntil){
        e.x=e.leapX;e.y=e.leapY;e.warp=(e.warp||0)+1;
        A.addHazard(e,{kind:'circle',x:e.x,y:e.y,r:190,armAt:now,until:now+500,damage:dmg(A,e,12,now),effect:'push',force:440,wind:true,art:'windWisp'});
        e.leapReady=now+5500;phase(e,'leapRecover',750,now);
      }
      return;
    }
    if(e.phase==='leapRecover'){stop(e);if(now>=e.phaseUntil){e.phase='hunt';e.nextAttack=now+550;}return;}
    if(e.phase==='windup'&&e.gliding&&now>=e.phaseUntil){
      e.gliding=false;e.passThrough=true;
      const dx=e.glideEndX-e.x,dy=e.glideEndY-e.y,len=Math.hypot(dx,dy);
      phase(e,'glide',Math.max(50,len/1450*1000+110),now);e.invulnUntil=e.phaseUntil;
      A.addHazard(e,{kind:'line',x:e.x,y:e.y,angle:Math.atan2(dy,dx),length:len,width:76,armAt:now,until:e.phaseUntil,
        damage:dmg(A,e,22,now),rushPhase:'glide',art:'windWisp'});
      return;
    }
    if(e.phase==='windup'&&now>=e.phaseUntil){
      if(e.windPattern){
        if(e.vortex){
          A.addHazard(e,{kind:'circle',x:e.x,y:e.y,r:enraged?400:360,armAt:now,until:now+(enraged?2400:2000),damage:dmg(A,e,12,now),effect:'swirl',force:enraged?420:360,wind:true,art:'windWisp',fx:'stormWindCurrent'});
          if(enraged){
            const cx=A.bossRing?.boss==='stormray'?A.bossRing.x:e.x,cy=A.bossRing?.boss==='stormray'?A.bossRing.y:e.y;
            for(const a of [Math.PI/4,3*Math.PI/4]){
              A.addHazard(e,{kind:'line',x:cx-Math.cos(a)*380,y:cy-Math.sin(a)*380,angle:a,length:760,width:70,armAt:now+650,until:now+1850,damage:0,effect:'push',force:260,wind:true});
            }
          }
        }else if(enraged){
          A.addHazard(e,{kind:'circle',x:e.x,y:e.y,r:420,armAt:now,until:now+700,damage:0,effect:'pull',force:320,wind:true,art:'windWisp',fx:'stormWindCurrent'});
          A.addHazard(e,{kind:'circle',x:e.x,y:e.y,r:360,showAt:now+700,armAt:now+700,until:now+1600,
            damage:dmg(A,e,12,now),effect:'push',force:440,onePush:true,wind:true,art:'windWisp',fx:'stormWindCurrent'});
        }else A.addHazard(e,{kind:'circle',x:e.x,y:e.y,r:360,armAt:now,until:now+1600,damage:dmg(A,e,12,now),effect:'push',force:360,onePush:true,wind:true,art:'windWisp',fx:'stormWindCurrent'});
        A.addHazard(e,{kind:'ring',x:e.x,y:e.y,from:345,to:345,band:30,gapSize:0,armAt:now+(enraged?700:0),until:now+1600,
          damage:dmg(A,e,10,now),wind:true});
        const max=enraged?5:4,owned=A.enemies.filter(o=>o.hp>0&&o.summonerId===e.id&&o.type==='chick').length;
        const count=Math.min(max-owned,enraged?4:3);
        for(let i=0;i<count;i++){
          const a=(i+owned)*TAU/max,p=destination(A,e,c.p.x+Math.cos(a)*190,c.p.y+Math.sin(a)*190,16);
          const l=A.spawnPart(e,'chick',p,now);l.summonerId=e.id;l.hp=l.hpmax=A.bossPartHp(e,24);
          l.windBrood=enraged;
        }
      }
      e.bodyActionAt=now;e.phase='hunt';e.nextAttack=now+950;
    }
    if(e.phase==='rest'){
      stop(e);
      if(now>=e.phaseUntil){e.phase='hunt';e.nextAttack=now+550;}
      return;
    }
    if(e.phase!=='hunt'){stop(e);return;}
    if(c.dist<170&&now>=(e.leapReady||0)&&now>=(e.restUntil||0)){
      e.hugSince=e.hugSince||now;
      if(now-e.hugSince>=1500){
        const point=destination(A,e,c.p.x,c.p.y,e.r);
        e.leapX=point.x;e.leapY=point.y;e.leapStart=now;
        A.addHazard(e,{kind:'circle',...point,r:115,armAt:now+800,until:now+980,damage:dmg(A,e,18,now),blast:true,art:'windWisp',fx:'stormDiveImpact'});
        e.invulnUntil=now+800;phase(e,'leapUp',800,now);stop(e);return;
      }
    }else e.hugSince=0;
    const far=c.dist>=PURSUIT_RANGE;
    const pursuit=far&&now>=(e.pursuitReadyAt||0);
    if(far&&!pursuit){chase(e,c,2.5);return;}
    if(pursuit||now>=(e.nextAttack||0)){
      if(!pursuit)e.pattern=((e.pattern||0)+1)%3;
      const pattern=pursuit?0:e.pattern;
      aimAt(e,c);e.targetId=String(c.p._id);
      if(pattern===1){
        e.windPattern=true;e.vortex=A.random()<.35;
        // Warn over the full damaging radius (the push/vortex and its 345 rim).
        A.addHazard(e,{kind:'circle',x:e.x,y:e.y,r:e.vortex&&enraged?400:360,armAt:now+750,until:now+750,telegraph:true,wind:true,art:'windWisp'});
        phase(e,'windup',750,now);
      }else if(pattern===2){
        e.windPattern=false;e.featherAt=now+650;e.featherAngle=e.facing;
        for(let i=-3;i<=3;i++){
          const a=e.facing+i*18*DEG;
          A.addHazard(e,{kind:'line',x:e.x,y:e.y,angle:a,length:420,width:10,armAt:e.featherAt,until:e.featherAt,telegraph:true,style:'wind'});
        }
        phase(e,'windup',800,now);
      }else{
        e.pursuitReadyAt=now+PURSUIT_COOLDOWN;
        e.windPattern=false;
        const sx={x:e.x,y:e.y};
        const ex=pursuit?destination(A,e,c.p.x,c.p.y,e.r,sx):railDestination(A,e,c.p,920,480);
        e.glideStartX=sx.x;e.glideStartY=sx.y;e.glideEndX=ex.x;e.glideEndY=ex.y;
        const len=Math.hypot(ex.x-sx.x,ex.y-sx.y);e.aimX=(ex.x-sx.x)/(len||1);e.aimY=(ex.y-sx.y)/(len||1);e.gliding=true;
        const a=Math.atan2(ex.y-sx.y,ex.x-sx.x);
        A.addHazard(e,{kind:'line',x:sx.x,y:sx.y,angle:a,length:len,width:76,armAt:now+850,until:now+850,damage:0,telegraph:true,arrow:true,art:'windWisp'});
        A.addHazard(e,{kind:'circle',x:ex.x,y:ex.y,r:90,armAt:now+850,until:now+850,damage:0,telegraph:true,art:'windWisp'});
        phase(e,'windup',850,now);
      }
      stop(e);return;
    }
    keepRange(e,c,380,60);
    e.vx-=c.ny*c.base*.65;e.vy+=c.nx*c.base*.65;
  }

  function startClawSweep(A,e,c){
    const {now}=c;
    aimAt(e,c);stop(e);
    for(let i=0;i<3;i++){
      const armAt=now+800+i*380;
      A.addHazard(e,{kind:'cone',x:e.x,y:e.y,angle:e.facing+[-18,18,0][i]*DEG,length:340,spread:165*DEG,
        armAt,until:armAt+180,damage:dmg(A,e,24,now),sweep:true,sweepReverse:i===1});
    }
    e.patternKind='sweep';phase(e,'windup',1740,now);
  }

  function rubble(A,e,now){
    return A.enemies.filter(o=>o.hp>0&&o.parentId===e.id&&o.type==='debris'&&o.expireAt>now);
  }

  function dropRubble(A,e,p,now){
    const existing=rubble(A,e,now);
    if(existing.length>=4){existing[0].hp=0;existing[0].silent=true;}
    const part=A.spawnPart(e,'debris',p,now);
    part.expireAt=now+11000;
    return part;
  }

  function crab(A,e,c){
    const {now}=c,enraged=e.hp<e.hpmax*.5;
    if(!e.armed){
      e.armed=true;
      for(const side of [-1,1]){
        const g=A.spawnPart(e,'cannon',{x:e.x,y:e.y+side*56},now);
        g.attach={angle:side*Math.PI/2,dist:56};g.side=side;
      }
      e.frostTrailAt=now+900;
    }
    const cannons=A.enemies.filter(o=>o.hp>0&&o.parentId===e.id&&o.type==='cannon');
    e.armor=e.phase==='exposed'?1.5:1;
    if(now>=e.frostTrailAt&&Math.hypot(e.vx||0,e.vy||0)>2){
      e.frostTrailAt=now+900;
      A.addHazard(e,{kind:'circle',x:e.x,y:e.y,r:75,armAt:now,until:now+4500,effect:'slow',force:.5,frost:true,style:'frost'});
      for(const h of A.hazards.filter(h=>h.sourceId===e.id&&h.r===75&&h.frost&&h.until>now).slice(0,-6))h.until=0;
    }
    if(e.phase==='charge'){
      const dx=e.chargeEnd.x-e.x,dy=e.chargeEnd.y-e.y,d=Math.hypot(dx,dy);
      if(d<=680*c.dt||now>=e.chargeEndAt){
        e.passThrough=false;startClawSweep(A,e,c);
      }else{e.vx=dx/d*680;e.vy=dy/d*680;}
      return;
    }
    if(e.patternFireAt&&now>=e.patternFireAt){
      e.patternFireAt=0;
      if(e.patternKind==='line'){
        for(const g of cannons){
          const a=g.aimAngle,dx=Math.cos(a),dy=Math.sin(a);
          g.bodyActionAt=now-80;
          A.addCombatEffect(g,'crabMuzzle',now,160,{x:g.x+dx*(g.r+4),y:g.y+dy*(g.r+4),r:35,angle:a});
          A.addShot(e,{kind:'cannonball',x:g.x+dx*(g.r+12),y:g.y+dy*(g.r+12),vx:dx*840,vy:dy*840,r:16,
            damage:dmg(A,e,20,now),until:now+760/840*1000,finite:true});
        }
      }else if(e.patternKind==='drop'){
        for(const point of e.dropPoints){
          dropRubble(A,e,point,now);
          if(enraged)A.addHazard(e,{kind:'circle',...point,r:110,armAt:now,until:now+5000,effect:'slow',force:.5,frost:true,style:'frost'});
        }
        const showAt=now+450,armAt=showAt+850;
        A.addHazard(e,{kind:'circle',x:e.x+Math.cos(e.facing)*90,y:e.y+Math.sin(e.facing)*90,r:130,
          showAt,born:showAt,armAt,until:armAt+180,damage:dmg(A,e,22,now),blast:true,fx:'crabBombard'});
        A.addHazard(e,{kind:'circle',x:e.x,y:e.y,r:220,showAt,born:showAt,armAt,until:armAt+300,effect:'push',force:520,wind:true});
        e.patternKind='slam';e.patternFireAt=armAt;phase(e,'windup',1480,now);
      }else if(e.patternKind==='slam'){
        for(const part of rubble(A,e,now)){
          if(Math.hypot(part.x-e.x,part.y-e.y)>220)continue;
          const a=Math.atan2(part.y-e.y,part.x-e.x)+(A.random()-.5)*50*DEG;
          part.slideVx=Math.cos(a)*520;part.slideVy=Math.sin(a)*520;
          part.slideUntil=now+650;
          A.addHazard(part,{kind:'circle',x:part.x,y:part.y,r:part.r,armAt:now,until:part.slideUntil,
            damage:dmg(A,e,18,now),effect:'push',force:400,parentBossId:e.id,sliding:true});
        }
      }
    }
    if(e.phase==='windup'){
      stop(e);
      if(now<e.phaseUntil)return;
      if(e.patternKind==='sweep'){
        phase(e,'exposed',2000,now);e.exposedUntil=e.phaseUntil;e.armor=1.5;return;
      }
      if(e.patternKind==='charge'){
        const dx=e.chargeEnd.x-e.x,dy=e.chargeEnd.y-e.y,len=Math.hypot(dx,dy);
        e.chargeEndAt=now+Math.max(50,len/680*1000);e.phase='charge';e.passThrough=true;
        A.addHazard(e,{kind:'line',x:e.x,y:e.y,angle:Math.atan2(dy,dx),length:len,width:64,armAt:now,until:e.chargeEndAt,
          damage:dmg(A,e,18,now),arrow:true,fx:'crabCharge'});
        return;
      }
      e.phase='hunt';e.nextAttack=now+(enraged&&!cannons.length?750:1000);
    }
    if(e.phase==='exposed'||e.phase==='recover'){
      stop(e);
      if(now>=e.phaseUntil){e.phase='hunt';e.nextAttack=now+650;}
      return;
    }
    if(e.sutureEndAt){
      stop(e);
      if(now>=e.sutureEndAt){e.sutureEndAt=0;e.hp=Math.min(e.hpmax,e.hp+Math.round(e.hpmax*(enraged?.08:.06)));}
      return;
    }
    if(e.hp<e.hpmax*.85&&now>=(e.sutureReady||0)){
      e.sutureReady=now+(enraged?10500:14000);e.sutureEndAt=now+1800;e.sutureDamage=0;e.sutureHits=0;stop(e);
      A.addHazard(e,{kind:'line',x:e.x,y:e.y,angle:e.facing||0,length:124,width:16,armAt:now,until:e.sutureEndAt,style:'heal',fx:'crabShellSuture'});
      if(enraged)dropRubble(A,e,destination(A,e,(e.x+c.p.x)/2,(e.y+c.p.y)/2,28),now);
      return;
    }
    const far=c.dist>=PURSUIT_RANGE;
    const pursuit=far&&now>=(e.pursuitReadyAt||0);
    if(!pursuit&&(far||now<(e.nextAttack||0))){chase(e,c,far?2.5:1);return;}
    if(!pursuit){
      e.pattern=((e.pattern??-1)+1)%3;
    }
    const pattern=pursuit?2:e.pattern;
    e.targetId=String(c.p._id);aimAt(e,c);stop(e);
    if(pattern===0){
      if(!cannons.length){
        e.patternKind='bombard';
        for(let j=0;j<2;j++){
          const a=A.random()*TAU,r=j?110:0,armAt=now+900+j*250;
          const p=destination(A,e,c.p.x+Math.cos(a)*r,c.p.y+Math.sin(a)*r,50);
          A.addHazard(e,{kind:'circle',...p,r:80,armAt,until:armAt+160,damage:dmg(A,e,18,now),blast:true,hitSlow:{ms:1200,factor:.5},parentBossId:e.id});
          A.addHazard(e,{kind:'circle',...p,r:80,showAt:armAt,born:armAt,armAt,until:armAt+3500,damage:0,effect:'slow',force:.5,frost:true,parentBossId:e.id});
        }
        phase(e,'windup',1310,now);
      }else{
      e.directNext=!e.directNext;
      if(e.directNext){
        e.patternKind='bombard';
        const count=enraged?3:2,interval=enraged?350:390;
        for(let i=0;i<cannons.length;i++)for(let j=0;j<count;j++){
          const a=A.random()*TAU,r=j?110:0,showAt=now+i*190+j*interval,armAt=showAt+800;
          const p=destination(A,e,c.p.x+Math.cos(a)*r,c.p.y+Math.sin(a)*r,50);
          A.addHazard(cannons[i],{kind:'circle',...p,r:80,showAt,born:showAt,armAt,until:armAt+160,
            damage:dmg(A,e,20,now),bomb:true,parentBossId:e.id});
        }
        phase(e,'windup',960+(cannons.length-1)*190+(count-1)*interval,now);
      }else{
        e.patternKind='line';e.patternFireAt=now+750;
        for(const g of cannons){
          g.aimAngle=Math.atan2(c.p.y-g.y,c.p.x-g.x);
          g.bodyWindupUntil=e.patternFireAt;
          A.addHazard(g,{kind:'line',x:g.x,y:g.y,angle:g.aimAngle,length:760,width:32,armAt:e.patternFireAt,until:e.patternFireAt,
            telegraph:true,arrow:true,parentBossId:e.id});
        }
        phase(e,'windup',900,now);
      }
      }
    }else if(pattern===1){
      e.patternKind='drop';e.patternFireAt=now+750;
      e.dropPoints=[-1,1].map(side=>destination(A,e,c.p.x-c.ny*side*150,c.p.y+c.nx*side*150,28));
      for(const p of e.dropPoints)A.addHazard(e,{kind:'circle',...p,r:50,armAt:e.patternFireAt,until:e.patternFireAt+180,
        damage:dmg(A,e,14,now),blast:true,fx:'bombExplosion'});
      phase(e,'windup',750,now);
    }else if(c.dist>240){
      e.pursuitReadyAt=now+PURSUIT_COOLDOWN;
      const wind=enraged&&!cannons.length?520:650;
      const distance=pursuit?c.dist:360;
      e.patternKind='charge';e.chargeEnd=destination(A,e,e.x+c.nx*distance,e.y+c.ny*distance,e.r);
      const dx=e.chargeEnd.x-e.x,dy=e.chargeEnd.y-e.y;
      A.addHazard(e,{kind:'line',x:e.x,y:e.y,angle:Math.atan2(dy,dx),length:Math.hypot(dx,dy),width:64,
        armAt:now+wind,until:now+wind,telegraph:true,arrow:true});
      phase(e,'windup',wind,now);
    }else startClawSweep(A,e,c);
  }

  function railDestination(A,e,target,range,limit){
    const dx=target.x-e.x,dy=target.y-e.y,d=Math.hypot(dx,dy)||1;
    let x=e.x+dx/d*range,y=e.y+dy/d*range;
    const arena=A.bossRing;
    if(arena?.boss===e.type){
      const rx=x-arena.x,ry=y-arena.y,r=Math.hypot(rx,ry);
      if(r>limit){x=arena.x+rx/r*limit;y=arena.y+ry/r*limit;}
    }
    return destination(A,e,x,y,e.r,{x:e.x,y:e.y});
  }

  function prepareRail(A,e,c,warning,pursuit=false){
    const {now}=c;
    const end=pursuit?destination(A,e,c.p.x,c.p.y,e.r,{x:e.x,y:e.y}):railDestination(A,e,c.p,960,490);
    const x=e.x,y=e.y,dx=end.x-x,dy=end.y-y,len=Math.hypot(dx,dy),angle=Math.atan2(dy,dx);
    e.rail={x,y,len,angle};e.runEndX=end.x;e.runEndY=end.y;e.running=true;e.passThrough=false;
    e.facing=angle;stop(e);
    const armAt=now+warning;
    A.addHazard(e,{kind:'line',x,y,angle,length:len,width:74,armAt,until:armAt,telegraph:true,arrow:true,art:'windWisp'});
    A.addHazard(e,{kind:'circle',x:end.x,y:end.y,r:70,armAt,until:armAt,telegraph:true});
    phase(e,'windup',warning,now);
  }

  function centipede(A,e,c){
    const {now}=c,enraged=e.hp<e.hpmax*.5;
    e.armor=e.phase==='coil'?1.4:1;
    if(!e.body){
      e.body=[];e.facing=Math.atan2(c.ny,c.nx);
      for(let i=0;i<9;i++){
        const d=68+i*56,p={x:e.x-Math.cos(e.facing)*d,y:e.y-Math.sin(e.facing)*d},s=A.spawnPart(e,'segment',p,now);
        s.index=i;s.r=44;s.facing=e.facing;s.contact=Math.round(14*(e.power||1));e.body.push(s.id);
      }
    }
    if(e.phase==='run'){
      const dx=e.runEndX-e.x,dy=e.runEndY-e.y,d=Math.hypot(dx,dy),step=1350*c.dt;
      if(d>step&&now<(e.railEndAt||Infinity)){
        e.vx=dx/d*1350;e.vy=dy/d*1350;return;
      }
      if(d>0&&d<=step){e.x=e.runEndX;e.y=e.runEndY;}
      stop(e);e.passThrough=false;
      A.addCombatEffect(e,'centipedeRailBrake',now,240,{r:e.r*1.2,angle:e.rail?.angle??e.facing});
      if(enraged&&e.rail){
        const {x,y,angle}=e.rail;
        A.addHazard(e,{kind:'line',x,y,angle,length:Math.hypot(e.x-x,e.y-y),width:56,armAt:now,until:now+2400,
          damage:dmg(A,e,7,now),tick:true,tickMs:400,fire:true,art:'forgeFlame'});
      }
      if(enraged&&!e.secondRun){e.secondRun=true;phase(e,'railTurn',650,now);return;}
      e.secondRun=false;phase(e,'coil',enraged?1000:1400,now);e.armor=1.4;
      if(enraged){
        e.coilShotAt=e.phaseUntil;e.glassAngle=Math.atan2(c.p.y-e.y,c.p.x-e.x);
        warnGlass(A,e,e.glassAngle,now+550,e.coilShotAt);
      }
      return;
    }
    if(e.phase==='railTurn'){
      stop(e);
      if(now>=e.phaseUntil){
        const prevAngle=e.rail?.angle??e.facing??0;
        const perpX=-Math.sin(prevAngle),perpY=Math.cos(prevAngle);
        const side=Math.sign((c.p.x-e.x)*perpX+(c.p.y-e.y)*perpY)||1;
        const shiftEnd=destination(A,e,c.p.x+perpX*side*110,c.p.y+perpY*side*110,e.r,{x:e.x,y:e.y});
        const dx=shiftEnd.x-e.x,dy=shiftEnd.y-e.y,len=Math.hypot(dx,dy),angle=Math.atan2(dy,dx);
        e.rail={x:e.x,y:e.y,len,angle};e.runEndX=shiftEnd.x;e.runEndY=shiftEnd.y;e.running=true;e.passThrough=false;e.facing=angle;
        const armAt=now+650;
        A.addHazard(e,{kind:'line',x:e.x,y:e.y,angle,length:len,width:74,armAt,until:armAt,telegraph:true,arrow:true,art:'windWisp'});
        A.addHazard(e,{kind:'circle',x:shiftEnd.x,y:shiftEnd.y,r:70,armAt,until:armAt,telegraph:true});
        phase(e,'windup',650,now);
      }
      return;
    }
    if(e.phase==='coil'){
      stop(e);
      if(now>=e.phaseUntil){
        if(e.coilShotAt){glassBurst(A,e,now,e.glassAngle);e.coilShotAt=0;}
        e.phase='hunt';e.armor=1;e.nextAttack=now+500;
      }
      return;
    }
    if(e.phase==='dash'){
      if(now>=e.phaseUntil){stop(e);e.phase='hunt';e.nextAttack=now+850;}
      return;
    }
    if(e.phase==='windup'){
      stop(e);
      if(now<e.phaseUntil)return;
      if(e.running){
        const {x,y,len,angle}=e.rail;
        e.running=false;e.phase='run';e.passThrough=true;e.railEndAt=now+Math.max(100,len/1350*1000+120);
        A.addHazard(e,{kind:'line',x,y,angle,length:len,width:74,armAt:now,until:e.railEndAt,damage:dmg(A,e,22,now),rushPhase:'run',art:'windWisp'});
        return;
      }
      if(e.glassShot){
        e.glassShot=false;glassBurst(A,e,now,e.glassAngle);
        const side=Math.sin(e.glassAngle-e.facing)<0?-1:1;
        e.vx=-Math.sin(e.glassAngle)*side*520;e.vy=Math.cos(e.glassAngle)*side*520;
        phase(e,'dash',350,now);return;
      }
      e.phase='hunt';e.nextAttack=now+850;
    }
    if(e.phase==='recover'){
      stop(e);e.running=false;e.secondRun=false;e.glassShot=false;
      if(now>=e.phaseUntil){e.phase='hunt';e.nextAttack=now+850;}
      return;
    }
    const far=c.dist>=PURSUIT_RANGE;
    const pursuit=far&&now>=(e.pursuitReadyAt||0);
    if(far&&!pursuit){chase(e,c,2.5);return;}
    if(!pursuit&&now<(e.nextAttack||0)){
      const turn=(c.dist-305)/150,gain=clamp(turn,-1,1);
      const tangentX=c.nx*gain-c.ny*.8,tangentY=c.ny*gain+c.nx*.8;
      const len=Math.hypot(tangentX,tangentY)||1;
      turnToward(e,{...c,nx:tangentX/len,ny:tangentY/len},2.4);
      e.vx=Math.cos(e.facing)*c.base;e.vy=Math.sin(e.facing)*c.base;return;
    }
    if(!pursuit)e.pattern=((e.pattern??-1)+1)%4;
    const pattern=pursuit?3:e.pattern;
    e.targetId=String(c.p._id);stop(e);
    if(pattern===0){
      e.body.map(id=>A.byId(id)).filter(Boolean).forEach((s,i)=>{
        const side=enraged?(i%2?1:-1):Math.sign(c.ny*Math.cos(s.facing)-c.nx*Math.sin(s.facing))||1;
        const angle=s.facing+side*Math.PI/2,showAt=now+i*100,armAt=showAt+550;
        A.addHazard(e,{kind:'circle',x:s.x+Math.cos(angle)*55,y:s.y+Math.sin(angle)*55,r:64,
          showAt,born:showAt,armAt,until:armAt+150,damage:dmg(A,e,18,now),blast:true,art:'burrowStrike'});
      });
      phase(e,'windup',1500,now);
    }else if(pattern===1){
      aimAt(e,c);e.glassShot=true;e.glassAngle=e.facing;
      warnGlass(A,e,e.glassAngle,now,now+650);phase(e,'windup',650,now);
    }else if(pattern===2){
      const px=c.p.intentVx??(c.p.vx||0)*30,py=c.p.intentVy??(c.p.vy||0)*30;
      const angle=Math.hypot(px,py)>20?Math.atan2(py,px):Math.atan2(c.ny,c.nx);
      const dx=Math.sin(angle)*95,dy=-Math.cos(angle)*95;
      [-1,1].forEach((side,i)=>{
        const p=destination(A,e,c.p.x+side*dx,c.p.y+side*dy,24),armAt=now+650+i*400;
        A.addHazard(e,{kind:'circle',...p,r:90,angle:angle+side*Math.PI/4,armAt,until:armAt+150,damage:dmg(A,e,20,now),blast:true,order:i+1,fx:'centipedePlateImpact'});
      });
      phase(e,'windup',1200,now);
    }else{
      e.pursuitReadyAt=now+PURSUIT_COOLDOWN;
      e.secondRun=false;prepareRail(A,e,c,1100,pursuit);
    }
  }

  function warnGlass(A,e,angle,showAt,armAt){
    for(let i=-2;i<=2;i++)A.addHazard(e,{kind:'line',x:e.x,y:e.y,angle:angle+i*14*DEG,length:520,width:i===0?22:12,
      showAt,born:showAt,armAt,until:armAt,telegraph:true});
  }
  function glassBurst(A,e,now,angle){
    e.bodyActionAt=now;
    const base=angle??e.facing??0;
    const mouth=e.r+8;
    A.addCombatEffect(e,'centipedeGlassFlash',now,160,{x:e.x+Math.cos(base)*mouth,y:e.y+Math.sin(base)*mouth,r:50,angle:base});
    for(let i=-2;i<=2;i++){
      const a=base+i*14*DEG,center=i===0;
      A.addShot(e,{kind:'glass',x:e.x+Math.cos(a)*(e.r+8),y:e.y+Math.sin(a)*(e.r+8),vx:Math.cos(a)*(center?440:390),vy:Math.sin(a)*(center?440:390),r:center?18:11,
        damage:dmg(A,e,center?20:12,now),until:now+2400,finite:true,swattable:!center});
    }
  }
  return {stormray,crab,centipede};
}

function followLateBossPart(A,e,now,dt=0.05){
  if(!(e.slideUntil>now))return;
  const drag=Math.exp(-3*dt),distance=(1-drag)/3;
  e.x+=e.slideVx*distance;e.y+=e.slideVy*distance;
  e.slideVx*=drag;e.slideVy*=drag;e.vx=e.slideVx;e.vy=e.slideVy;
  for(const h of A.hazards)if(h.sourceId===e.id&&h.sliding){h.x=e.x;h.y=e.y;}
}

function interruptSuture(A,e,amount,now,info){
  if(amount>0&&e.sutureEndAt>now){
    e.sutureDamage=(e.sutureDamage||0)+amount;
    if(info?.sword)e.sutureHits=(e.sutureHits||0)+1;
    if(e.sutureDamage>=e.hpmax*.04||e.sutureHits>=2){
      e.sutureEndAt=0;e.sutureDamage=0;e.sutureHits=0;e.staggerUntil=now+600;e.phase='hunt';e.phaseUntil=now;e.nextAttack=now+600;A.cancelHazards(e.id,h=>h.style==='heal'||h.effect==='heal');
    }
  }
}

function onLateBossPartKilled(A,parent,part,now,credit){
  if(parent.type==='crab'&&part.type==='cannon'){
    parent.staggerUntil=now+800;parent.nextAttack=Math.max(parent.nextAttack||0,now+800);
    const damage=Math.min(parent.hp,Math.round(parent.hpmax*.05));
    parent.hp-=damage;
    A.reward(credit)?.hits.push({id:parent.id,x:parent.x,y:parent.y,damage,killed:parent.hp===0});
    if(!parent.hp)A.onKilled(parent,credit,now);
  }
  if(parent.type==='crab'&&part.type==='debris'&&parent.hp<parent.hpmax*.5&&!part.silent){
    for(let i=0;i<4;i++){const a=i*TAU/4;A.addShot(parent,{kind:'glass',x:part.x,y:part.y,vx:Math.cos(a)*260,vy:Math.sin(a)*260,r:8,damage:A.outgoing(parent,12*(parent.power||1),now),until:now+1500,finite:true,swattable:true});}
  }
}

module.exports={createLateBossCombat,followLateBossPart,interruptSuture,onLateBossPartKilled};
