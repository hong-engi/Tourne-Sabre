// Additional threat-level elites. EnemyArena supplies the shared movement,
// damage, hazard, and projectile systems; these handlers only schedule attacks.
const TAU=Math.PI*2;
const DEG=Math.PI/180;

const ELITE_SPECS={
  sabreSentinel: {r:40,hp:405,speed:62,xp:46,contact:13,tier:'elite',beta:true},
  slagWarden:    {r:50,hp:155,speed:46,xp:46,contact:15,tier:'elite',beta:true},
  ventKeeper:    {r:50,hp:150,speed:44,xp:46,contact:12,tier:'elite',beta:true},
  rootBinder:    {r:40,hp:155,speed:40,xp:46,contact:12,tier:'elite',beta:true},
  sporeShepherd: {r:40,hp:140,speed:48,xp:45,contact:10,tier:'elite',beta:true},
  gateMarshal:   {r:40,hp:165,speed:54,xp:47,contact:15,tier:'elite',beta:true},
  echoDrummer:   {r:40,hp:145,speed:50,xp:45,contact:12,tier:'elite',beta:true},
  galeHunter:    {r:30,hp:135,speed:74,xp:46,contact:13,tier:'elite',beta:true},
  windCaller:    {r:40,hp:135,speed:46,xp:46,contact:10,tier:'elite',beta:true},
  mortarHermit:  {r:38,hp:165,speed:30,xp:48,contact:16,tier:'elite',beta:true},
  rubbleGuard:   {r:50,hp:170,speed:44,xp:48,contact:16,tier:'elite',beta:true},
  railRavager:   {r:33,hp:160,speed:64,xp:47,contact:15,tier:'elite',beta:true},
  plateStriker:  {r:35,hp:165,speed:52,xp:47,contact:15,tier:'elite',beta:true},
};

function createEliteAI(helpers){
  const {phase,stop,chase,keepRange,aimAt,dmg,reacted,edgeOf,clamp}=helpers;
  const finish=(A,e,now,cooldown)=>{e.phase='hunt';e.nextAttack=now+cooldown;e.targetId=null;};
  const lock=(e,c)=>{e.targetId=String(c.p._id);e.lockX=c.p.x;e.lockY=c.p.y;aimAt(e,c);};
  const ready=(A,e,c,now,range,cooldown)=>e.phase==='hunt'&&now>=(e.nextAttack||0)&&c.dist<range&&reacted(A,e,now,true);
  const playerAxis=(A,e,c,now)=>{
    const v=A.playerVelocity?A.playerVelocity(c.p,now):null;
    const len=v?Math.hypot(v.x,v.y):0;
    return len>20?Math.atan2(v.y,v.x):e.facing;
  };
  return {
    // Sabre sentinel: plunges 3 sabre blades around the player, then warps along them in sequence picking each up.
    sabreSentinel(A,e,c){
      const now=c.now;
      if(e.phase==='plant'&&now>=e.phaseUntil){
        const pts=e.sabrePts||[];
        if(pts.length>=2){
          const firstArm=now+650;
          phase(e,'slash',650+(pts.length-1)*400+180,now);
          e.sabreBlades=pts.map(pt=>({
            x:pt.x,y:pt.y,
            marker:A.addHazard(e,{kind:'circle',x:pt.x,y:pt.y,r:22,armAt:now,until:e.phaseUntil,damage:0,art:'sabrePlanted'})
          }));
          for(let i=0;i<pts.length-1;i++){
            const a=pts[i],b=pts[i+1],dx=b.x-a.x,dy=b.y-a.y,arm=firstArm+i*400;
            A.addHazard(e,{kind:'line',x:a.x,y:a.y,angle:Math.atan2(dy,dx),length:Math.hypot(dx,dy),width:44,
              armAt:arm,until:arm+180,damage:dmg(A,e,18,now)});
          }
          e.sabreStep=0;e.sabreWarpAt=firstArm;
        }else{
          phase(e,'recover',850,now);
        }
        return;
      }
      if(e.phase==='slash'){
        if(e.sabreWarpAt&&now>=e.sabreWarpAt){
          const blades=e.sabreBlades||[],idx=e.sabreStep||0;
          const b1=blades[idx],b2=blades[idx+1];
          if(b1&&b2){
            e.x=b2.x;e.y=b2.y;e.warp=(e.warp||0)+1;e.bodyActionAt=now;
            if(b1.marker)b1.marker.until=now;
            if(b2.marker)b2.marker.until=now;
          }
          e.sabreStep=idx+1;
          e.sabreWarpAt=e.sabreStep<blades.length-1?now+400:0;
        }
        if(now>=e.phaseUntil){
          for(const b of e.sabreBlades||[])if(b.marker)b.marker.until=now;
          e.sabreBlades=null;
          phase(e,'recover',850,now);
        }
        stop(e);return;
      }
      if(e.phase==='recover'&&now>=e.phaseUntil)finish(A,e,now,2200);
      if(ready(A,e,c,now,360,2200)){
        lock(e,c);phase(e,'plant',500,now);
        const lim=edgeOf(A,40),baseA=A.random()*TAU,pts=[];
        for(let i=0;i<3;i++){
          const a=baseA+i*TAU/3,rad=180+A.random()*60;
          const px=clamp(e.lockX+Math.cos(a)*rad,-lim,lim),py=clamp(e.lockY+Math.sin(a)*rad,-lim,lim);
          pts.push({x:px,y:py});
          A.addHazard(e,{kind:'circle',x:px,y:py,r:68,armAt:now+500,until:now+640,damage:dmg(A,e,16,now),art:'sabrePlant'});
        }
        e.sabrePts=pts;
      }
      if(e.phase==='hunt')chase(e,c,.85);else stop(e);
    },
    // Slag warden (reworked): fires a 3-way unblockable slag fan and spills a molten slag pool ahead.
    slagWarden(A,e,c){
      const now=c.now;
      if(e.phase==='windup'&&now>=e.phaseUntil){
        e.bodyActionAt=now-100;
        for(const off of [-18*DEG,0,18*DEG]){
          const a=e.facing+off;
          A.addShot(e,{kind:'slag',x:e.x+Math.cos(a)*(e.r+10),y:e.y+Math.sin(a)*(e.r+10),vx:Math.cos(a)*300,vy:Math.sin(a)*300,r:14,
            damage:dmg(A,e,15,now),until:now+2100,finite:true,unblockable:true});
        }
        phase(e,'recover',1050,now);return;
      }
      if(e.phase==='recover'&&now>=e.phaseUntil)finish(A,e,now,2100);
      if(ready(A,e,c,now,460,2100)){
        lock(e,c);phase(e,'windup',750,now);
        for(const off of [-18*DEG,0,18*DEG]){
          A.addHazard(e,{kind:'line',x:e.x,y:e.y,angle:e.facing+off,length:320,width:22,armAt:now+750,until:now+750,damage:0,telegraph:true});
        }
        const lim=edgeOf(A,75),px=clamp(e.x+e.aimX*150,-lim,lim),py=clamp(e.y+e.aimY*150,-lim,lim);
        A.addHazard(e,{kind:'circle',x:px,y:py,r:72,armAt:now+750,until:now+4750,damage:dmg(A,e,4,now),tick:true,tickMs:400,fire:true});
      }
      if(e.phase==='hunt'){keepRange(e,c,320,90,.55);aimAt(e,c);}else stop(e);
    },
    // Vent keeper (reworked): releases an expanding radial steam ring, then cools down exposed (140% taken).
    ventKeeper(A,e,c){
      const now=c.now;
      e.armor=e.phase==='exposed'?1.4:1;
      if(e.phase==='windup'&&now>=e.phaseUntil){e.bodyActionAt=now;phase(e,'venting',550,now);return;}
      if(e.phase==='venting'&&now>=e.phaseUntil){phase(e,'exposed',1200,now);return;}
      if(e.phase==='exposed'&&now>=e.phaseUntil)finish(A,e,now,2100);
      if(ready(A,e,c,now,260,2100)){
        lock(e,c);phase(e,'windup',650,now);
        A.addHazard(e,{kind:'ring',x:e.x,y:e.y,from:50,to:195,band:38,gapAngle:0,gapSize:0,armAt:now+650,until:now+1200,
          damage:dmg(A,e,10,now),tick:true,tickMs:240,fire:true,art:'ventKeeperSteam'});
      }
      if(e.phase==='hunt')chase(e,c,.75);else stop(e);
    },
    // Root binder: 3 parallel root lines followed by a 90-degree 2-line grid leaving one escape lane open.
    rootBinder(A,e,c){
      const now=c.now;
      if(e.phase==='windup'&&now>=e.phaseUntil){
        const a=(e.rootAngle??e.facing)+Math.PI/2,dx=Math.cos(a),dy=Math.sin(a),sideX=-dy,sideY=dx;
        const rel=(c.p.x-e.lockX)*sideX+(c.p.y-e.lockY)*sideY;
        const skip=rel>38?1:rel<-38?-1:0;
        for(let i=-1;i<=1;i++){
          if(i===skip)continue;
          A.addHazard(e,{kind:'line',x:e.lockX-dx*185+sideX*i*76,y:e.lockY-dy*185+sideY*i*76,angle:a,length:370,width:30,
            armAt:now+650,until:now+840,damage:dmg(A,e,14,now),root:true,art:'rootStrand'});
        }
        phase(e,'rooting',840,now);return;
      }
      if(e.phase==='rooting'&&now>=e.phaseUntil)phase(e,'recover',750,now);
      if(e.phase==='recover'&&now>=e.phaseUntil)finish(A,e,now,2400);
      if(ready(A,e,c,now,430,2400)){
        lock(e,c);phase(e,'windup',850,now);e.rootAngle=e.facing;
        const a=e.facing,dx=Math.cos(a),dy=Math.sin(a),sideX=-dy,sideY=dx;
        for(let i=-1;i<=1;i++){
          const arm=now+850+Math.abs(i)*170;
          A.addHazard(e,{kind:'line',x:e.lockX-dx*185+sideX*i*76,y:e.lockY-dy*185+sideY*i*76,angle:a,length:370,width:30,
            armAt:arm,until:arm+190,damage:dmg(A,e,14,now),root:true,art:'rootStrand'});
        }
      }
      if(e.phase==='hunt')keepRange(e,c,290,90,.35);else stop(e);
    },
    // Spore shepherd: drops 3 poison spores, then connects spore 1->3 with a lingering poison line.
    sporeShepherd(A,e,c){
      const now=c.now;
      if(e.phase==='drop'&&now>=e.phaseUntil){
        e.bodyActionAt=now;
        const pts=e.sporePts;
        if(pts&&pts.length===2){
          const dx=pts[1].x-pts[0].x,dy=pts[1].y-pts[0].y;
          A.addHazard(e,{kind:'line',x:pts[0].x,y:pts[0].y,angle:Math.atan2(dy,dx),length:Math.hypot(dx,dy),width:48,
            armAt:now+550,until:now+2950,damage:dmg(A,e,3,now),tick:true,tickMs:400,poison:true,fixedLength:true});
        }
        phase(e,'windTell',550,now);return;
      }
      if(e.phase==='windTell'&&now>=e.phaseUntil){phase(e,'recover',1000,now);return;}
      if(e.phase==='recover'&&now>=e.phaseUntil)finish(A,e,now,2500);
      if(ready(A,e,c,now,470,2500)){
        lock(e,c);phase(e,'drop',1460,now);
        const a=e.facing,lim=edgeOf(A,75),pts=[];
        for(let i=0;i<3;i++){
          const side=i-1,px=clamp(e.lockX+Math.cos(a+Math.PI/2)*side*105,-lim,lim),py=clamp(e.lockY+Math.sin(a+Math.PI/2)*side*105,-lim,lim),arm=now+780+i*340;
          if(i!==1)pts.push({x:px,y:py});
          A.addHazard(e,{kind:'circle',x:px,y:py,r:62,armAt:arm,until:arm+260,damage:dmg(A,e,13,now),poison:true,poisonDamage:dmg(A,e,2,now),art:'sporeShepherdImpact'});
        }
        e.sporePts=pts;
      }
      if(e.phase==='hunt')keepRange(e,c,360,100,.5);else stop(e);
    },
    // Gate marshal: drops a shot-blocking gate ahead of the player, then topples it forward unless destroyed.
    gateMarshal(A,e,c){
      const now=c.now;
      if(e.phase==='plant'&&now>=e.phaseUntil){
        const g=A.spawnPart(e,'marshalGate',{x:e.gateX,y:e.gateY},now);
        if(g){
          A.addHazard(e,{kind:'line',x:e.gateX,y:e.gateY,angle:e.gateAngle+Math.PI,length:210,width:140,armAt:now+1200,until:now+1400,
            damage:dmg(A,e,22,now),effect:'push',force:360,art:'gatekeeperCrack',gateDrop:true});
          e.gateId=g.id;e.gateDropAt=now+1200;phase(e,'topple',1400,now);
        }else phase(e,'recover',1000,now);
        return;
      }
      if(e.phase==='topple'){
        if(e.gateDropAt&&now>=e.gateDropAt){
          e.gateDropAt=0;e.bodyActionAt=now;
          const g=A.byId(e.gateId);if(g){g.hp=0;g.silent=true;}
        }
        if(now>=e.phaseUntil)phase(e,'recover',1050,now);
        stop(e);return;
      }
      if(e.phase==='recover'&&now>=e.phaseUntil)finish(A,e,now,2300);
      if(ready(A,e,c,now,340,2300)){
        lock(e,c);phase(e,'plant',450,now);
        const lim=edgeOf(A,60);
        e.gateAngle=e.facing;
        e.gateX=clamp(c.p.x+e.aimX*110,-lim,lim);e.gateY=clamp(c.p.y+e.aimY*110,-lim,lim);
        A.addHazard(e,{kind:'circle',x:e.gateX,y:e.gateY,r:46,armAt:now+450,until:now+550,damage:0,telegraph:true});
      }
      if(e.phase==='hunt')chase(e,c,.75);else stop(e);
    },
    // Echo drummer: strikes two spots where the player walked 1s and 2s ago.
    echoDrummer(A,e,c){
      const now=c.now;
      if(e.phase==='windup'&&now>=e.phaseUntil){e.bodyActionAt=now-100;phase(e,'echoTell',450,now);return;}
      if(e.phase==='echoTell'&&now>=e.phaseUntil){e.bodyActionAt=now-100;phase(e,'recover',900,now);return;}
      if(e.phase==='recover'&&now>=e.phaseUntil)finish(A,e,now,2400);
      if(ready(A,e,c,now,420,2400)){
        lock(e,c);phase(e,'windup',750,now);
        const id=String(c.p._id),lim=edgeOf(A,80);
        const t1=A.trailPoint?A.trailPoint(id,now-1000):null,t2=A.trailPoint?A.trailPoint(id,now-2000):null;
        const p1={x:clamp(t1?t1.x:e.lockX,-lim,lim),y:clamp(t1?t1.y:e.lockY,-lim,lim)};
        let p2x=t2?t2.x:e.lockX-e.aimX*95,p2y=t2?t2.y:e.lockY-e.aimY*95;
        if(Math.hypot(p2x-p1.x,p2y-p1.y)<60){
          const ax=playerAxis(A,e,c,now);
          p2x=c.p.x-Math.cos(ax)*95;p2y=c.p.y-Math.sin(ax)*95;
        }
        const p2={x:clamp(p2x,-lim,lim),y:clamp(p2y,-lim,lim)};
        A.addHazard(e,{kind:'circle',x:p1.x,y:p1.y,r:76,armAt:now+750,until:now+940,damage:dmg(A,e,16,now),echo:true,fx:'maestroDrumImpact'});
        A.addHazard(e,{kind:'circle',x:p2.x,y:p2.y,r:76,armAt:now+1200,until:now+1390,damage:dmg(A,e,16,now),echo:true,fx:'maestroDrumImpact'});
      }
      if(e.phase==='hunt')chase(e,c,.7);else stop(e);
    },
    // Gale hunter: glides along a 150-degree 5-segment arc around the player, leaving wind gusts.
    galeHunter(A,e,c){
      const now=c.now;
      if(e.phase==='windup'&&now>=e.phaseUntil){e.glideStart=now;phase(e,'glide',420,now);return;}
      if(e.phase==='glide'){
        const pts=e.arcPts||[],t=clamp((now-e.glideStart)/420,0,1);
        const seg=Math.min(4,Math.floor(t*5)),local=(t*5)-seg;
        if(pts.length>=6){
          const a=pts[seg],b=pts[seg+1];
          e.x=a.x+(b.x-a.x)*local;e.y=a.y+(b.y-a.y)*local;
          e.vx=(b.x-a.x)/.084;e.vy=(b.y-a.y)/.084;e.facing=Math.atan2(e.vy,e.vx);
        }
        e.passThrough=true;
        if(now>=e.phaseUntil){e.passThrough=false;stop(e);phase(e,'recover',950,now);}
        return;
      }
      if(e.phase==='recover'&&now>=e.phaseUntil)finish(A,e,now,2100);
      if(ready(A,e,c,now,440,2100)){
        lock(e,c);phase(e,'windup',600,now);
        const rad=clamp(c.dist,160,260),startA=Math.atan2(e.y-c.p.y,e.x-c.p.x),dir=A.random()<.5?1:-1;
        const lim=edgeOf(A,36),pts=[{x:e.x,y:e.y}];
        for(let i=1;i<=5;i++){
          const a=startA+dir*(150*DEG)*(i/5);
          pts.push({x:clamp(c.p.x+Math.cos(a)*rad,-lim,lim),y:clamp(c.p.y+Math.sin(a)*rad,-lim,lim)});
        }
        e.arcPts=pts;
        for(let i=0;i<5;i++){
          const a=pts[i],b=pts[i+1],dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy),ang=Math.atan2(dy,dx);
          A.addHazard(e,{kind:'line',x:a.x,y:a.y,angle:ang,length:len,width:54,armAt:now+600,until:now+600,damage:0,telegraph:true,arrow:true});
          A.addHazard(e,{kind:'line',x:a.x,y:a.y,angle:ang,length:len,width:54,showAt:now+600,born:now+600,armAt:now+600,until:now+1020,damage:dmg(A,e,18,now)});
          A.addHazard(e,{kind:'line',x:a.x,y:a.y,angle:ang,length:len,width:48,showAt:now+1020,born:now+1020,armAt:now+1020,until:now+3820,
            damage:dmg(A,e,3,now),tick:true,tickMs:400,effect:'wind',force:260,wind:true,art:'galeWind'});
        }
      }
      if(e.phase==='hunt')keepRange(e,c,240,80,.65);else if(e.phase!=='glide')stop(e);
    },
    // Wind caller: spawns a vortex behind the player that pulls inward then blasts outward with tangential feathers.
    windCaller(A,e,c){
      const now=c.now;
      if(e.phase==='windup'&&now>=e.phaseUntil){phase(e,'pull',500,now);return;}
      if(e.phase==='pull'&&now>=e.phaseUntil){
        e.bodyActionAt=now;
        for(let i=0;i<5;i++){
          const a=i*TAU/5,px=e.vortexX+Math.cos(a)*120,py=e.vortexY+Math.sin(a)*120,ta=a+Math.PI/2;
          A.addShot(e,{kind:'feather',x:px,y:py,vx:Math.cos(ta)*320,vy:Math.sin(ta)*320,r:9,damage:dmg(A,e,12,now),until:now+2200,unblockable:true});
        }
        phase(e,'recover',900,now);return;
      }
      if(e.phase==='recover'&&now>=e.phaseUntil)finish(A,e,now,2200);
      if(ready(A,e,c,now,460,2200)){
        lock(e,c);phase(e,'windup',750,now);
        const ax=playerAxis(A,e,c,now),lim=edgeOf(A,165);
        e.vortexX=clamp(c.p.x-Math.cos(ax)*90,-lim,lim);e.vortexY=clamp(c.p.y-Math.sin(ax)*90,-lim,lim);
        A.addHazard(e,{kind:'circle',x:e.vortexX,y:e.vortexY,r:165,armAt:now+750,until:now+1250,damage:0,effect:'pull',force:360,wind:true,art:'windWisp',fx:'stormWindCurrent'});
        A.addHazard(e,{kind:'circle',x:e.vortexX,y:e.vortexY,r:165,showAt:now+1250,born:now+1250,armAt:now+1250,until:now+1430,damage:dmg(A,e,16,now),effect:'push',force:440,wind:true,blast:true,fx:'stormWindCurrent'});
      }
      if(e.phase==='hunt')keepRange(e,c,340,100,.65);else stop(e);
    },
    // Mortar hermit: fires a primary shell that bounces 150px toward the player for a second blast + slow pool.
    mortarHermit(A,e,c){
      const now=c.now;
      if(e.phase==='windup'&&now>=e.phaseUntil){
        e.bodyActionAt=now;
        const dx=c.p.x-e.mortarX,dy=c.p.y-e.mortarY,d=Math.hypot(dx,dy)||1,lim=edgeOf(A,70);
        const bx=clamp(e.mortarX+dx/d*150,-lim,lim),by=clamp(e.mortarY+dy/d*150,-lim,lim);
        A.addHazard(e,{kind:'line',x:e.mortarX,y:e.mortarY,angle:Math.atan2(by-e.mortarY,bx-e.mortarX),length:Math.hypot(bx-e.mortarX,by-e.mortarY),width:14,armAt:now+550,until:now+550,damage:0,telegraph:true});
        A.addHazard(e,{kind:'circle',x:bx,y:by,r:64,armAt:now+550,until:now+740,damage:dmg(A,e,16,now),blast:true,fx:'mortarImpact'});
        A.addHazard(e,{kind:'circle',x:bx,y:by,r:54,showAt:now+740,born:now+740,armAt:now+740,until:now+3740,damage:0,effect:'slow',force:.55});
        e.ricochetAt=now+550;phase(e,'bounce',550,now);return;
      }
      if(e.phase==='bounce'&&now>=e.phaseUntil){e.bodyActionAt=now;phase(e,'exposed',1450,now);return;}
      if(e.phase==='exposed'&&now>=e.phaseUntil)finish(A,e,now,2700);
      if(ready(A,e,c,now,620,2700)){
        lock(e,c);phase(e,'windup',950,now);
        const lim=edgeOf(A,76);
        e.mortarX=clamp(e.lockX,-lim,lim);e.mortarY=clamp(e.lockY,-lim,lim);
        A.addHazard(e,{kind:'circle',x:e.mortarX,y:e.mortarY,r:72,armAt:now+950,until:now+1140,damage:dmg(A,e,18,now),blast:true,fx:'mortarImpact'});
      }
      if(e.phase==='hunt')keepRange(e,c,440,100,.35);else stop(e);
    },
    // Rubble guard: drops two flanking rubble walls to funnel the player, then rolls a huge boulder down the lane.
    rubbleGuard(A,e,c){
      const now=c.now;
      if(e.phase==='wallDrop'&&now>=e.phaseUntil){
        for(const pt of e.wallPts||[]){
          const w=A.spawnPart(e,'rubbleWall',{x:pt.x,y:pt.y},now);
          if(w)w.expireAt=now+7000;
        }
        const a=Math.atan2(e.laneY-e.y,e.laneX-e.x);
        e.boulderAngle=a;e.boulderAt=now+850;
        A.addHazard(e,{kind:'line',x:e.x,y:e.y,angle:a,length:420,width:64,armAt:now+850,until:now+850,damage:0,telegraph:true,arrow:true});
        phase(e,'boulderTell',850,now);return;
      }
      if(e.phase==='boulderTell'&&now>=e.phaseUntil){
        e.bodyActionAt=now;
        const a=e.boulderAngle??e.facing;
        A.addShot(e,{kind:'slag',x:e.x+Math.cos(a)*(e.r+22),y:e.y+Math.sin(a)*(e.r+22),vx:Math.cos(a)*420,vy:Math.sin(a)*420,r:30,
          damage:dmg(A,e,20,now),until:now+1400,finite:true,pierce:true,unblockable:true});
        phase(e,'recover',1050,now);return;
      }
      if(e.phase==='recover'&&now>=e.phaseUntil)finish(A,e,now,2600);
      if(ready(A,e,c,now,470,2600)){
        lock(e,c);phase(e,'wallDrop',600,now);
        const a=e.facing,sideX=-Math.sin(a),sideY=Math.cos(a),lim=edgeOf(A,65),pts=[];
        e.laneX=e.lockX;e.laneY=e.lockY;
        for(const s of [-1,1]){
          const px=clamp(e.lockX+sideX*s*105,-lim,lim),py=clamp(e.lockY+sideY*s*105,-lim,lim);
          pts.push({x:px,y:py});
          A.addHazard(e,{kind:'circle',x:px,y:py,r:38,armAt:now+600,until:now+720,damage:dmg(A,e,10,now)});
        }
        e.wallPts=pts;
      }
      if(e.phase==='hunt')chase(e,c,.55);else stop(e);
    },
    // Rail ravager: charges in a 2-segment L-shaped rail dash, leaving burning rails behind.
    railRavager(A,e,c){
      const now=c.now;
      if(e.phase==='windup'&&now>=e.phaseUntil){
        const d1=Math.hypot(e.run1X-e.x,e.run1Y-e.y)||1,dur1=Math.max(220,d1/680*1000);
        e.runVx=(e.run1X-e.x)/dur1*1000;e.runVy=(e.run1Y-e.y)/dur1*1000;
        e.bodyActionAt=now;phase(e,'charge1',dur1,now);return;
      }
      if(e.phase==='charge1'){
        e.vx=e.runVx;e.vy=e.runVy;
        if(now>=e.phaseUntil){
          e.x=e.run1X;e.y=e.run1Y;stop(e);
          e.railTurnAt=now+380;phase(e,'turnWait',380,now);
        }
        return;
      }
      if(e.phase==='turnWait'&&now>=e.phaseUntil){
        const d2=Math.hypot(e.run2X-e.x,e.run2Y-e.y)||1,dur2=Math.max(200,d2/680*1000);
        e.runVx=(e.run2X-e.x)/dur2*1000;e.runVy=(e.run2Y-e.y)/dur2*1000;
        e.bodyActionAt=now;phase(e,'charge2',dur2,now);return;
      }
      if(e.phase==='charge2'){
        e.vx=e.runVx;e.vy=e.runVy;
        if(now>=e.phaseUntil){e.x=e.run2X;e.y=e.run2Y;stop(e);phase(e,'recover',1150,now);}
        return;
      }
      if(e.phase==='recover'&&now>=e.phaseUntil)finish(A,e,now,2300);
      if(ready(A,e,c,now,540,2300)){
        lock(e,c);phase(e,'windup',720,now);
        const edge=edgeOf(A,e.r+8),l1=Math.min(420,Math.max(120,c.dist-20));
        e.run1X=clamp(e.x+e.aimX*l1,-edge,edge);e.run1Y=clamp(e.y+e.aimY*l1,-edge,edge);
        const a1=Math.atan2(e.run1Y-e.y,e.run1X-e.x),len1=Math.hypot(e.run1X-e.x,e.run1Y-e.y);
        const side=(c.p.x-e.run1X)*(-Math.sin(a1))+(c.p.y-e.run1Y)*Math.cos(a1)>=0?1:-1;
        const a2=a1+side*Math.PI/2;
        e.run2X=clamp(e.run1X+Math.cos(a2)*300,-edge,edge);e.run2Y=clamp(e.run1Y+Math.sin(a2)*300,-edge,edge);
        const len2=Math.hypot(e.run2X-e.run1X,e.run2Y-e.run1Y);
        const d1=Math.max(220,len1/680*1000),d2=Math.max(200,len2/680*1000);
        A.addHazard(e,{kind:'line',x:e.x,y:e.y,angle:a1,length:len1,width:68,armAt:now+720,until:now+720+d1,damage:dmg(A,e,20,now),arrow:true});
        A.addHazard(e,{kind:'line',x:e.x,y:e.y,angle:a1,length:len1,width:34,showAt:now+720+d1,born:now+720+d1,armAt:now+720+d1,until:now+720+d1+3500,
          damage:dmg(A,e,4,now),tick:true,tickMs:400,fire:true,art:'forgeFlame'});
        A.addHazard(e,{kind:'line',x:e.run1X,y:e.run1Y,angle:a2,length:len2,width:68,armAt:now+720+d1+380,until:now+720+d1+380+d2,damage:dmg(A,e,20,now),arrow:true});
        A.addHazard(e,{kind:'line',x:e.run1X,y:e.run1Y,angle:a2,length:len2,width:34,showAt:now+720+d1+380+d2,born:now+720+d1+380+d2,armAt:now+720+d1+380+d2,until:now+720+d1+380+d2+3500,
          damage:dmg(A,e,4,now),tick:true,tickMs:400,fire:true,art:'forgeFlame'});
      }
      if(e.phase==='hunt')keepRange(e,c,380,100,.4);else if(e.phase!=='charge1'&&e.phase!=='charge2')stop(e);
    },
    // Plate striker: slams two symmetric 300x62 parallel lanes flanking the player's path.
    plateStriker(A,e,c){
      const now=c.now;
      const slam=(side,arm)=>{
        const ax=e.slamAxis??e.facing,px=-Math.sin(ax)*side*79,py=Math.cos(ax)*side*79,lim=edgeOf(A,80);
        const cx=clamp(e.lockX+px,-lim,lim),cy=clamp(e.lockY+py,-lim,lim);
        A.addHazard(e,{kind:'line',x:cx-Math.cos(ax)*150,y:cy-Math.sin(ax)*150,angle:ax,length:300,width:62,
          armAt:arm,until:arm+200,damage:dmg(A,e,18,now),fx:'plateStrike'});
      };
      if(e.phase==='slam1'&&now>=e.phaseUntil){
        e.bodyActionAt=now;slam(-e.strikeSide,now+650);phase(e,'slam2',650,now);return;
      }
      if(e.phase==='slam2'&&now>=e.phaseUntil){e.bodyActionAt=now;phase(e,'recover',1150,now);return;}
      if(e.phase==='recover'&&now>=e.phaseUntil)finish(A,e,now,2500);
      if(ready(A,e,c,now,420,2500)){
        lock(e,c);e.slamAxis=playerAxis(A,e,c,now);e.strikeSide=A.random()<.5?1:-1;
        slam(e.strikeSide,now+700);phase(e,'slam1',700,now);
      }
      if(e.phase==='hunt')chase(e,c,.75);else stop(e);
    },
  };
}

module.exports={ELITE_SPECS,createEliteAI};
