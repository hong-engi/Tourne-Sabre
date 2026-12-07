// Additional threat-level elites. EnemyArena supplies the shared movement,
// damage, hazard, and projectile systems; these handlers only schedule attacks.
const TAU=Math.PI*2;
const DEG=Math.PI/180;

const ELITE_SPECS={
  sabreSentinel: {r:40,hp:215,speed:58,xp:82,contact:13,tier:'elite',beta:true},
  slagWarden:    {r:50,hp:285,speed:48,xp:92,contact:15,tier:'elite',beta:true},
  ventKeeper:    {r:50,hp:240,speed:42,xp:86,contact:12,tier:'elite',beta:true},
  rootBinder:    {r:40,hp:260,speed:38,xp:88,contact:12,tier:'elite',beta:true},
  sporeShepherd: {r:40,hp:205,speed:48,xp:80,contact:10,tier:'elite',beta:true},
  gateMarshal:   {r:40,hp:280,speed:55,xp:92,contact:15,tier:'elite',beta:true},
  echoDrummer:   {r:40,hp:235,speed:50,xp:85,contact:12,tier:'elite',beta:true},
  galeHunter:    {r:30,hp:225,speed:72,xp:86,contact:13,tier:'elite',beta:true},
  windCaller:    {r:40,hp:220,speed:45,xp:84,contact:10,tier:'elite',beta:true},
  mortarHermit:  {r:38,hp:300,speed:30,xp:95,contact:16,tier:'elite',beta:true},
  rubbleGuard:   {r:50,hp:305,speed:50,xp:94,contact:16,tier:'elite',beta:true},
  railRavager:   {r:33,hp:275,speed:65,xp:92,contact:15,tier:'elite',beta:true},
  plateStriker:  {r:35,hp:290,speed:52,xp:93,contact:15,tier:'elite',beta:true},
};

// The glide covers exactly the telegraphed arrow (370ms).
const GALE_HUNTER_GLIDE=340;

function createEliteAI(helpers){
  const {phase,stop,chase,keepRange,aimAt,dmg,reacted,edgeOf,clamp}=helpers;
  const finish=(A,e,now,cooldown)=>{e.phase='hunt';e.nextAttack=now+cooldown;e.targetId=null;};
  const lock=(e,c)=>{e.targetId=String(c.p._id);e.lockX=c.p.x;e.lockY=c.p.y;aimAt(e,c);};
  const ready=(A,e,c,now,range,cooldown)=>e.phase==='hunt'&&now>=(e.nextAttack||0)&&c.dist<range&&reacted(A,e,now,true);
  const targetLine=(A,e,c,now,length,width,windup,damage)=>{
    lock(e,c);phase(e,'windup',windup,now);
    A.addHazard(e,{kind:'line',x:e.x,y:e.y,angle:e.facing,length,width,armAt:now+windup,until:now+windup+180,damage:dmg(A,e,damage,now),arrow:true});
  };
  const lineShot=(A,e,c,now)=>{
    A.addShot(e,{kind:'slag',x:e.x+e.aimX*(e.r+10),y:e.y+e.aimY*(e.r+10),vx:e.aimX*320,vy:e.aimY*320,r:17,
      damage:dmg(A,e,16,now),until:now+2600,finite:true,pierce:true});
  };
  return {
    sabreSentinel(A,e,c){
      const now=c.now;
      const swing=(angle,arm,extra)=>A.addHazard(e,{kind:'cone',x:e.x,y:e.y,angle,spread:62*DEG,length:260,armAt:arm,until:arm+200,damage:dmg(A,e,16,now),sweep:true,bladeArt:'sabreSentinel',...extra});
      if(e.phase==='windup'&&now>=e.phaseUntil){
        swing(e.facing+Math.PI,now+360,{sweepReverse:true});
        phase(e,'secondTell',360,now);return;
      }
      if(e.phase==='secondTell'&&now>=e.phaseUntil){phase(e,'recover',850,now);return;}
      if(e.phase==='recover'&&now>=e.phaseUntil)finish(A,e,now,2200);
      if(ready(A,e,c,now,330,2200)){lock(e,c);phase(e,'windup',520,now);swing(e.facing,now+520);}
      if(e.phase==='hunt')chase(e,c,.85);else stop(e);
    },
    slagWarden(A,e,c){
      const now=c.now;
      if(e.phase==='windup'&&now>=e.phaseUntil){e.bodyActionAt=now-100;lineShot(A,e,c,now);phase(e,'recover',1000,now);}
      if(e.phase==='recover'&&now>=e.phaseUntil)finish(A,e,now,2100);
      if(ready(A,e,c,now,470,2100))targetLine(A,e,c,now,390,34,700,0);
      if(e.phase==='hunt'){keepRange(e,c,350,90,.55);aimAt(e,c);}else stop(e);
    },
    ventKeeper(A,e,c){
      const now=c.now;
      if(e.phase==='windup'&&now>=e.phaseUntil){e.bodyActionAt=now;phase(e,'venting',700,now);return;}
      if(e.phase==='venting'&&now>=e.phaseUntil)phase(e,'exposed',1100,now);
      if(e.phase==='exposed'&&now>=e.phaseUntil)finish(A,e,now,2200);
      if(ready(A,e,c,now,310,2200)){
        lock(e,c);phase(e,'windup',760,now);
        A.addHazard(e,{kind:'cone',x:e.x,y:e.y,angle:e.facing,length:310,spread:54*DEG,armAt:now+760,until:now+1460,damage:dmg(A,e,4,now),tick:true,tickMs:260,art:'ventKeeperSteam'});
      }
      if(e.phase==='hunt')chase(e,c,.65);else stop(e);
    },
    rootBinder(A,e,c){
      const now=c.now;
      if(e.phase==='windup'&&now>=e.phaseUntil){phase(e,'rooting',520,now);return;}
      if(e.phase==='rooting'&&now>=e.phaseUntil)phase(e,'recover',750,now);
      if(e.phase==='recover'&&now>=e.phaseUntil)finish(A,e,now,2400);
      if(ready(A,e,c,now,430,2400)){
        // The three root lines warn in place for the whole windup, so the
        // telegraph is exactly where the roots burst (centre first, sides 170ms later).
        lock(e,c);phase(e,'windup',850,now);
        const a=e.facing,dx=Math.cos(a),dy=Math.sin(a),sideX=-dy,sideY=dx;
        for(let i=-1;i<=1;i++){
          const arm=now+850+Math.abs(i)*170;
          A.addHazard(e,{kind:'line',x:e.lockX-dx*185+sideX*i*70,y:e.lockY-dy*185+sideY*i*70,angle:a,length:370,width:30,
            armAt:arm,until:arm+190,damage:dmg(A,e,14,now),root:true,art:'rootStrand'});
        }
      }
      if(e.phase==='hunt')keepRange(e,c,290,90,.35);else stop(e);
    },
    sporeShepherd(A,e,c){
      const now=c.now;
      if(e.phase==='windup'&&now>=e.phaseUntil){e.bodyActionAt=now;phase(e,'recover',1050,now);return;}
      if(e.phase==='recover'&&now>=e.phaseUntil)finish(A,e,now,2500);
      if(ready(A,e,c,now,470,2500)){
        lock(e,c);phase(e,'windup',780,now);
        const a=e.facing;
        for(let i=0;i<3;i++){
          const side=i-1,px=clamp(e.lockX+Math.cos(a+Math.PI/2)*side*105,-edgeOf(A,75),edgeOf(A,75));
          const py=clamp(e.lockY+Math.sin(a+Math.PI/2)*side*105,-edgeOf(A,75),edgeOf(A,75)),arm=now+780+i*340;
          A.addHazard(e,{kind:'circle',x:px,y:py,r:62,armAt:arm,until:arm+260,damage:dmg(A,e,13,now),poison:true,poisonDamage:dmg(A,e,2,now),art:'sporeShepherdImpact'});
        }
      }
      if(e.phase==='hunt')keepRange(e,c,360,100,.5);else stop(e);
    },
    gateMarshal(A,e,c){
      const now=c.now;
      if(e.phase==='windup'&&now>=e.phaseUntil){e.bodyActionAt=now;phase(e,'recover',1150,now);return;}
      if(e.phase==='recover'&&now>=e.phaseUntil)finish(A,e,now,2300);
      if(ready(A,e,c,now,400,2300)){
        // The shockwave band itself is the warning: same place, same size.
        lock(e,c);phase(e,'windup',850,now);
        const a=e.facing;
        A.addHazard(e,{kind:'line',x:e.lockX-Math.cos(a)*210,y:e.lockY-Math.sin(a)*210,angle:a,length:420,width:54,
          armAt:now+850,until:now+850+330,damage:dmg(A,e,19,now),art:'gatekeeperCrack'});
      }
      if(e.phase==='hunt')chase(e,c,.75);else stop(e);
    },
    echoDrummer(A,e,c){
      const now=c.now;
      const beat=arm=>A.addHazard(e,{kind:'circle',x:e.lockX,y:e.lockY,r:72,armAt:arm,until:arm+190,damage:dmg(A,e,15,now),echo:true});
      if(e.phase==='windup'&&now>=e.phaseUntil){
        e.bodyActionAt=now-100;beat(now+480);
        phase(e,'echoTell',480,now);return;
      }
      if(e.phase==='echoTell'&&now>=e.phaseUntil){
        e.bodyActionAt=now-100;
        phase(e,'recover',900,now);return;
      }
      if(e.phase==='recover'&&now>=e.phaseUntil)finish(A,e,now,2400);
      if(ready(A,e,c,now,390,2400)){lock(e,c);phase(e,'windup',760,now);beat(now+760);}
      if(e.phase==='hunt')chase(e,c,.7);else stop(e);
    },
    galeHunter(A,e,c){
      const now=c.now;
      if(e.phase==='windup'&&now>=e.phaseUntil){phase(e,'glide',370,now);return;}
      if(e.phase==='glide'){
        e.vx=e.dashX*GALE_HUNTER_GLIDE/.37;e.vy=e.dashY*GALE_HUNTER_GLIDE/.37;
        if(now>=e.phaseUntil){stop(e);phase(e,'recover',950,now);}return;
      }
      if(e.phase==='recover'&&now>=e.phaseUntil)finish(A,e,now,2100);
      if(ready(A,e,c,now,440,2100)){
        lock(e,c);e.dashX=e.aimX;e.dashY=e.aimY;phase(e,'windup',500,now);
        A.addHazard(e,{kind:'line',x:e.x,y:e.y,angle:e.facing,length:GALE_HUNTER_GLIDE,width:54,armAt:now+500,until:now+500,damage:0,telegraph:true,arrow:true});
      }
      if(e.phase==='hunt')keepRange(e,c,270,80,.65);else if(e.phase!=='glide')stop(e);
    },
    windCaller(A,e,c){
      const now=c.now;
      if(e.phase==='windup'&&now>=e.phaseUntil){
        for(const off of [-.34,0,.34]){
          const a=e.facing+off;
          A.addShot(e,{kind:'feather',x:e.x+Math.cos(a)*(e.r+5),y:e.y+Math.sin(a)*(e.r+5),vx:Math.cos(a)*300,vy:Math.sin(a)*300,
            r:9,damage:dmg(A,e,12,now),until:now+2300});
        }
        e.bodyActionAt=now;phase(e,'recover',900,now);return;
      }
      if(e.phase==='recover'&&now>=e.phaseUntil)finish(A,e,now,2200);
      if(ready(A,e,c,now,460,2200)){
        lock(e,c);phase(e,'windup',720,now);
        A.addHazard(e,{kind:'circle',x:e.lockX,y:e.lockY,r:145,armAt:now+720,until:now+1140,damage:0,effect:'push',force:420,wind:true,art:'windWisp'});
        for(const off of [-.34,0,.34])A.addHazard(e,{kind:'line',x:e.x,y:e.y,angle:e.facing+off,length:320,width:18,armAt:now+720,until:now+720,damage:0,telegraph:true});
      }
      if(e.phase==='hunt')keepRange(e,c,340,100,.65);else stop(e);
    },
    mortarHermit(A,e,c){
      const now=c.now;
      // Each shell landing kicks the barrel once (0, 390 and 780ms into the barrage).
      if(e.phase==='windup'&&now>=e.phaseUntil){e.bodyActionAt=now;e.shellShot=0;phase(e,'barrage',980,now);return;}
      if(e.phase==='barrage'){const t=now-(e.phaseUntil-980),k=t>=780?2:t>=390?1:0;if(k>(e.shellShot||0)){e.shellShot=k;e.bodyActionAt=now;}}
      if(e.phase==='barrage'&&now>=e.phaseUntil)phase(e,'exposed',1450,now);
      if(e.phase==='exposed'&&now>=e.phaseUntil)finish(A,e,now,2700);
      if(ready(A,e,c,now,620,2700)){
        lock(e,c);phase(e,'windup',1000,now);
        const points=[[e.lockX,e.lockY],[e.lockX+95,e.lockY-65],[e.lockX-95,e.lockY+65]];
        for(let i=0;i<points.length;i++){
          const x=clamp(points[i][0],-edgeOf(A,80),edgeOf(A,80)),y=clamp(points[i][1],-edgeOf(A,80),edgeOf(A,80)),arm=now+1000+i*390;
          A.addHazard(e,{kind:'circle',x,y,r:68,armAt:arm,until:arm+190,damage:dmg(A,e,16,now),blast:true,fx:'mortarImpact'});
        }
      }
      if(e.phase==='hunt')keepRange(e,c,440,100,.35);else stop(e);
    },
    rubbleGuard(A,e,c){
      const now=c.now;
      if(e.phase==='windup'&&now>=e.phaseUntil){e.bodyActionAt=now;phase(e,'recover',1000,now);return;}
      if(e.phase==='recover'&&now>=e.phaseUntil)finish(A,e,now,2600);
      if(ready(A,e,c,now,470,2600)){
        lock(e,c);phase(e,'windup',850,now);
        const a=e.facing,sideX=-Math.sin(a),sideY=Math.cos(a);
        for(const s of [-1,1]){
          const x=clamp(e.lockX+sideX*s*100,-edgeOf(A,65),edgeOf(A,65)),y=clamp(e.lockY+sideY*s*100,-edgeOf(A,65),edgeOf(A,65));
          A.addHazard(e,{kind:'circle',x,y,r:54,armAt:now+850,until:now+5150,damage:0,effect:'slow',force:.55});
        }
      }
      if(e.phase==='hunt')chase(e,c,.55);else stop(e);
    },
    railRavager(A,e,c){
      const now=c.now;
      if(e.phase==='windup'&&now>=e.phaseUntil){
        const dist=Math.hypot(e.runX-e.x,e.runY-e.y)||1,duration=Math.max(240,dist/620*1000);
        e.runVx=(e.runX-e.x)/duration*1000;e.runVy=(e.runY-e.y)/duration*1000;e.bodyActionAt=now;phase(e,'charge',duration,now);return;
      }
      if(e.phase==='charge'){
        e.vx=e.runVx;e.vy=e.runVy;
        if(now>=e.phaseUntil){e.x=e.runX;e.y=e.runY;stop(e);e.bodyActionAt=now;phase(e,'recover',1150,now);}return;
      }
      if(e.phase==='recover'&&now>=e.phaseUntil)finish(A,e,now,2300);
      if(ready(A,e,c,now,560,2300)){
        lock(e,c);const edge=edgeOf(A,e.r+6),len=Math.min(620,Math.max(100,c.dist-35));
        e.runX=clamp(e.x+e.aimX*len,-edge,edge);e.runY=clamp(e.y+e.aimY*len,-edge,edge);
        phase(e,'windup',760,now);
        A.addHazard(e,{kind:'line',x:e.x,y:e.y,angle:e.facing,length:Math.hypot(e.runX-e.x,e.runY-e.y),width:68,
          armAt:now+760,until:now+1300,damage:dmg(A,e,20,now),arrow:true});
      }
      if(e.phase==='hunt')keepRange(e,c,390,100,.4);else if(e.phase!=='charge')stop(e);
    },
    plateStriker(A,e,c){
      const now=c.now;
      const strike=arm=>{
        const a=e.facing+e.strikeSide*Math.PI/2,px=clamp(e.lockX+Math.cos(a)*112,-edgeOf(A,75),edgeOf(A,75)),py=clamp(e.lockY+Math.sin(a)*112,-edgeOf(A,75),edgeOf(A,75));
        A.addHazard(e,{kind:'circle',x:px,y:py,r:88,armAt:arm,until:arm+210,damage:dmg(A,e,17,now),blast:true,fx:'plateStrike'});
      };
      if(e.phase==='windup'&&now>=e.phaseUntil){
        e.bodyActionAt=now;
        if(e.strikesLeft>1){e.strikesLeft--;e.strikeSide=-e.strikeSide;strike(now+820);phase(e,'flankTell',430,now);}else phase(e,'recover',1150,now);
        return;
      }
      if(e.phase==='flankTell'&&now>=e.phaseUntil)phase(e,'windup',390,now);
      if(e.phase==='recover'&&now>=e.phaseUntil)finish(A,e,now,2500);
      if(ready(A,e,c,now,390,2500)){lock(e,c);e.strikesLeft=2;e.strikeSide=A.random()<.5?1:-1;phase(e,'windup',700,now);strike(now+700);}
      if(e.phase==='hunt')chase(e,c,.75);else stop(e);
    },
  };
}

module.exports={ELITE_SPECS,createEliteAI};
