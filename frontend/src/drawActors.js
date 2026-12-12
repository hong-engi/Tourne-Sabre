import {effectArt} from './effectArt';
import {map} from './map';
import { SWORDSAINT_SKIN, swordSkinArt } from './swordSkinArt';
import { ARMOR_MAP } from './metaTree';
import {enemyWeaponArt} from './enemyWeaponArt';
import ghostTrailFx from './ghostTrailFx';
import {
  sprites, sprite, spriteSilhouette, IGNITE_NEON, AOE_NEON, neonBody, neonPaint,
  TAU, SWORDSAINT_RIBBON_GAP_MS, drawState, activeSwordEffects,
  dashAfterimages, bladeSizes, extraBladeTransitions, trails, swordSaintRibbons,
  actorFacing, knightFacing, circle,
  HEALTH_COLOR, PLAYER_HEALTH_COLOR, variantHealthColor, hasEnemyVariant,
  GOLDEN_LIFE_MS, drawCountdownBar, drawHealthFill, drawVulnerableBar, drawVariantHealthMark,
  paintPixelEffect, drawPixelGroundStatus, drawPixelDebuffs, paintProcessedEffect, arenaZoom,
} from './drawSprites';
import {
  paintOrb, VARIANT_FILTER, drawVariantBack, drawSwiftGhosts,
  drawSplitHalves, drawSplitSeam, drawVariantFront,
} from './drawVariants';
const skillZoneFx=require('./skillZoneFx');
const {mainWeaponType,playerWeaponType,playerWeaponFrame,sabreSlices,preparePlayerWeapon}=require('./playerWeaponGeometry');
const {drawDefenseFx}=require('./defenseFx');
const {drawShieldBubble}=require('./shieldFx');
const {paintBellGauge,drawSkinBody,paintSkinTrail}=require('./skinTraitFx');
const {modifiers,AUGMENT_VALS,SPELLS,prismBoomerangColors}=require('./gameRules');
const {CROSS_SCAR_SWING}=require('./skillBook');

const readyMarkStates=new Map();
const RED_PIXEL_CIRCLE=[
  [0,1,1,1,0],
  [1,2,2,2,1],
  [1,2,3,2,1],
  [1,2,2,2,1],
  [0,1,1,1,0],
];
const RED_PIXEL_PALETTE=['','#be123c','#ff3b5c','#ffd6de'];
function drawSonicBlastMark(ctx){
  const px=2,half=(RED_PIXEL_CIRCLE.length*px)/2;
  ctx.fillStyle='#24060d';
  ctx.fillRect(-half-1,-half+px,RED_PIXEL_CIRCLE.length*px+2,RED_PIXEL_CIRCLE.length*px-px*2+2);
  ctx.fillRect(-half+px,-half-1,RED_PIXEL_CIRCLE.length*px-px*2+2,RED_PIXEL_CIRCLE.length*px+2);
  for(let y=0;y<RED_PIXEL_CIRCLE.length;y++){
    for(let x=0;x<RED_PIXEL_CIRCLE[y].length;x++){
      const c=RED_PIXEL_CIRCLE[y][x];
      if(!c)continue;
      ctx.fillStyle=RED_PIXEL_PALETTE[c];
      ctx.fillRect(Math.round(-half+x*px),Math.round(-half+y*px),px,px);
    }
  }
}
// Ordered slot definitions for independent, stackable orbiting augment ready marks.
const READY_MARK_DEFS=[
  {id:'sonicBlast',draw:drawSonicBlastMark},
];
function drawReadyMarks(ctx,p,time,reduced){
  const marks=p.readyMarks;
  if(!marks)return;
  let state=readyMarkStates.get(p.id);
  if(!state){state={};readyMarkStates.set(p.id,state);}
  const visible=[];
  for(const def of READY_MARK_DEFS){
    const has=Object.prototype.hasOwnProperty.call(marks,def.id);
    if(!has){delete state[def.id];continue;}
    const ready=!!marks[def.id];
    let entry=state[def.id];
    if(!entry){entry={ready,at:ready?-1e9:time};state[def.id]=entry;}
    else if(entry.ready!==ready){entry.ready=ready;entry.at=time;}
    const age=time-entry.at;
    if(ready){
      const t=reduced?1:Math.min(1,age/220);
      const ease=1-Math.pow(1-t,3);
      visible.push({def,alpha:ease,scale:.65+.35*ease,radiusFrac:ease});
    }else if(!reduced&&age<140){
      const k=age/140;
      visible.push({def,alpha:1-k,scale:1+.25*k,radiusFrac:1});
    }
  }
  if(!visible.length)return;
  const orbitR=(p.r||25)+12;
  const baseAngle=reduced?-Math.PI/2:time/450;
  for(let i=0;i<visible.length;i++){
    const {def,alpha,scale,radiusFrac}=visible[i];
    const angle=baseAngle+(i*TAU)/visible.length;
    const r=orbitR*radiusFrac;
    const x=Math.round(Math.cos(angle)*r);
    const y=Math.round(Math.sin(angle)*r);
    ctx.save();
    ctx.globalAlpha*=alpha;
    ctx.translate(x,y);
    if(scale!==1)ctx.scale(scale,scale);
    def.draw(ctx,time,reduced);
    ctx.restore();
  }
}

// 시간 왜곡: the slowing field around a low-health owner.
function drawChronoField(ctx,p,x,y,time,reduced){
  if(!p||!(p.hp>0)||p.hp>(p.hpmax||100)*AUGMENT_VALS.chrono.hpBelow||!modifiers(p.augments).chrono)return;
  const pulse=reduced?.5:.5+.5*Math.sin(time/420);
  const {radius}=AUGMENT_VALS.chrono;
  paintPixelEffect(ctx,x,y,radius+6,pixels=>{
    if(paintProcessedEffect(pixels,'art391',0,0,radius*64/29,time,{reduced,alpha:.72}))return;
    pixels.setLineDash([10,8]);pixels.lineDashOffset=reduced?0:-time/60;
    circle(pixels,0,0,radius,`rgba(150,130,255,${.06+.03*pulse})`,`rgba(185,170,255,${.35+.25*pulse})`,2);
  });
}
// Faint well inside the gravity field: a dim centre, slow spiral arms and dust drifting inward.
function drawGravityWell(ctx,radius,time,reduced){
  const t=reduced?0:time;
  ctx.save();
  const g=ctx.createRadialGradient(0,0,0,0,0,radius);
  g.addColorStop(0,'rgba(4,8,18,.34)');g.addColorStop(.55,'rgba(20,40,62,.16)');g.addColorStop(1,'rgba(60,110,140,0)');
  ctx.fillStyle=g;ctx.beginPath();ctx.arc(0,0,radius,0,TAU);ctx.fill();
  // Arms are drawn piecewise so they fade in at the rim and thin out toward the centre, with no hard ends.
  ctx.lineCap='butt';
  const spin=t/2600,steps=36;
  for(let arm=0;arm<4;arm++){
    const base=spin+arm*TAU/4;
    for(let k=0;k<steps;k++){
      const u0=k/steps,u1=(k+1)/steps,um=(u0+u1)/2,fade=Math.sin(Math.PI*um)**1.4,thin=1-.65*um;
      const r0=radius*(.93-.8*u0),a0=base+u0*3.2,r1=radius*(.93-.8*u1),a1=base+u1*3.2;
      ctx.beginPath();ctx.moveTo(Math.cos(a0)*r0,Math.sin(a0)*r0);ctx.lineTo(Math.cos(a1)*r1,Math.sin(a1)*r1);
      ctx.strokeStyle=`rgba(120,180,214,${(.085*fade).toFixed(3)})`;ctx.lineWidth=radius*.075*thin;ctx.stroke();
      ctx.strokeStyle=`rgba(165,216,238,${(.16*fade).toFixed(3)})`;ctx.lineWidth=1.5+thin;ctx.stroke();
    }
  }
  for(let i=0;i<18;i++){
    const life=((t/3200+i*.618)%1),r=radius*(.92-.78*life),a=i*2.4+spin+life*3.2;
    ctx.fillStyle=`rgba(170,220,240,${(.35*Math.sin(life*Math.PI)).toFixed(3)})`;
    const s=3+2*(1-life);
    ctx.fillRect(Math.round(Math.cos(a)*r-s/2),Math.round(Math.sin(a)*r-s/2),s,s);
  }
  ctx.restore();
}
// 중력장: slow/crush field.
function drawGravityField(ctx,p,x,y,time,reduced){
  if(!p||!(p.hp>0)||!modifiers(p.augments).gravity)return;
  const pulse=reduced?.5:.5+.5*Math.sin(time/500);
  const {radius}=AUGMENT_VALS.gravity;
  paintPixelEffect(ctx,x,y,radius+6,pixels=>{
    drawGravityWell(pixels,radius,time,reduced);
    if(paintProcessedEffect(pixels,'gravityFieldHd',0,0,radius*256/116,time,{reduced,alpha:.85}))return;
    circle(pixels,0,0,radius,`rgba(130,190,255,${.04+.025*pulse})`,`rgba(160,210,255,${.28+.18*pulse})`,1.8);
  });
}
function trailStyle(p,time){
  const state=p.combatState||{};
  if(state.whirl)return {length:160,alpha:.45};
  if(state.thrust)return {length:200,alpha:.4};
  if(state.fast)return {length:230,alpha:.32};
  return {length:90,alpha:.16};
}
// Draw one blade (or orb) with its afterimage trail. `paint` draws it at the
// current rotation; poses are recorded per key so each blade keeps its trail.
// A separate current painter keeps ignite's glow off every afterimage.
function trailed(ctx,key,angle,radius,w,h,time,reduced,style,paint,paintCurrent=paint){
  if(!reduced){
    const trail=trails.get(key)||{poses:[]};
    trails.set(key,trail);trail.seen=time;
    trail.poses=trail.poses.filter(pose=>time-pose.t<style.length);
    if(trail.poses.length){
      let reach=Math.abs(radius)+Math.max(w,h);
      for(const pose of trail.poses)reach=Math.max(reach,Math.abs(pose.radius)+Math.max(pose.w,pose.h));
      paintPixelEffect(ctx,0,0,reach+12,pixels=>{
        let ghosts=0;
        for(let i=0;i<trail.poses.length&&ghosts<28;i++){
          const pose=trail.poses[i],next=trail.poses[i+1]||{angle,radius,w,h};
          const turn=Math.atan2(Math.sin(next.angle-pose.angle),Math.cos(next.angle-pose.angle));
          const steps=Math.min(style.maxSteps||4,Math.max(1,Math.ceil(Math.abs(turn)/.07),Math.ceil(Math.abs(next.radius-pose.radius)/14)));
          for(let k=0;k<steps;k++,ghosts++){
            const f=k/steps,age=(time-pose.t)/style.length;
            pixels.save();pixels.rotate(-(pose.angle+turn*f));pixels.globalAlpha*=style.alpha*(1-age)*(1-age);
            paint(pixels,pose.w,pose.h,pose.radius+(next.radius-pose.radius)*f);pixels.restore();
          }
        }
        if(style.skin)paintSkinTrail(pixels,style.skin,trail.poses,{t:time,angle,radius,w,h},time,style.length,style.serverNow);
      });
    }
    trail.poses.push({t:time,angle,radius,w,h});
  }
  ctx.save();ctx.rotate(-angle);paintCurrent(ctx,w,h,radius);ctx.restore();
}
const SKINNED_CUT_LOOKS=new Set(['iaido','iaidoTrail','crossScar','scarEcho','twinCross','wallNet','needleRain','needleFlight']);
const SWORDSAINT_SABRE_ROWS=[0,16,40,64];
const SWORDSAINT_RIBBON_MS=235;
const swordSaintRibbonLayers=[
  {offset:0,spread:1.65,color:'#423c46',alpha:.21},
  {offset:0,spread:1,color:'#171319',alpha:.84},
  {offset:-.65,spread:.15,color:'#736878',alpha:.58},
  {offset:.52,spread:.12,color:'#b38a57',alpha:.62},
];
function drawSwordSaintRibbon(ctx,key,{x,y},pose,radius,time){
  const reach=radius+pose.sw_h*.44;
  let points=swordSaintRibbons.get(key);
  const previous=points?.[points.length-1];
  if(!previous||time<previous.t||time-previous.t>SWORDSAINT_RIBBON_GAP_MS||Math.hypot(x-previous.ox,y-previous.oy)>100){
    points=[];
    swordSaintRibbons.set(key,points);
  }
  while(points.length&&(time-points[0].t>=SWORDSAINT_RIBBON_MS||points.length>=28)){
    points.shift();
  }
  const angle=pose.sw_angle;
  if(points[points.length-1]?.t!==time){
    points.push({t:time,ox:x,oy:y,x:x-Math.sin(angle)*reach,y:y-Math.cos(angle)*reach});
  }
  const width=Math.min(12,Math.max(5,pose.sw_w*.28));
  paintPixelEffect(ctx,0,0,reach+width*2,pixels=>{
    ghostTrailFx.draw(pixels,points,time,-x,-y,width,swordSaintRibbonLayers,'source-over');
    for(let i=0;i<points.length;i+=4){
      const point=points[i],age=(time-point.t)/SWORDSAINT_RIBBON_MS;
      pixels.fillStyle=`rgba(73,65,77,${age*(1-age)*1.5})`;
      const px=Math.round((point.x-x+age*14*Math.sin(point.t*.03))/2)*2;
      const py=Math.round((point.y-y-age*14)/2)*2;
      pixels.fillRect(px,py,age<.5?4:2,2);
    }
  });
}
function skinSabreSlices(width,height,sourceRows,sourceWidth,stretchBlade=false){
  const tip=sourceRows[1],hilt=sourceRows[3]-sourceRows[2];
  const minBlade=sourceWidth/24;
  const scale=Math.min(width/sourceWidth,height/(tip+hilt+minBlade));
  return {sourceRows,rows:[0,tip*scale,height-hilt*scale,height],stretchBlade};
}
function activeSabreSpriteKey(){
  const key=drawState.activeSkinId===SWORDSAINT_SKIN?'enemy-weapon:swordsaint':drawState.activeSkinId;
  return sprites[key]?.naturalWidth?key:'sabre';
}
function paintSabre(ctx,w,h,radius,splitPalette){
  const key=activeSabreSpriteKey();
  const art=swordSkinArt[key];
  const x=-w/2,y=-radius-h/2;
  if(key==='sabre'){
    sprite(ctx,key,x,y,w,h,0,1,sabreSlices(w,h),splitPalette);
    return;
  }
  const {naturalWidth,naturalHeight}=sprites[key];
  const sourceRows=art?[0,naturalHeight/8,art.guardRow,naturalHeight]:SWORDSAINT_SABRE_ROWS;
  const slices=skinSabreSlices(w,h,sourceRows,naturalWidth,Boolean(art));
  if(!splitPalette&&art?.hueShift&&drawState.activeSkinTime!==null&&(!ctx.filter||ctx.filter==='none')){
    const hue=Math.round(((drawState.activeSkinTime/10)%360)/15)*15%360;
    ctx.save();
    ctx.filter=`hue-rotate(${hue}deg)`;
    sprite(ctx,key,x,y,w,h,0,1,slices);
    ctx.restore();
    return;
  }
  sprite(ctx,key,x,y,w,h,0,1,slices,splitPalette);
}
function paintExtendedSabre(ctx,w,h){
  if(!sprites.sabre?.naturalWidth)return false;
  paintSabre(ctx,w,h,h/2);
  return true;
}
const IGNITE_EMBERS=['#ff2a1a','#ff4a22','#ff7a2a','#ffb347'];
// Ignite embers: square red pixels that leave the current blade and rise
// straight up on screen. Drawn in device space so the pixels stay axis-aligned.
function paintIgniteEmbers(ctx,w,h,radius,time,seed,skinIgnite){
  const m=ctx.getTransform?.();
  if(!m)return;
  const scale=Math.sqrt(Math.abs(m.a*m.d-m.b*m.c))||1,baseAlpha=ctx.globalAlpha??1;
  ctx.save();ctx.setTransform(1,0,0,1,0,0);ctx.shadowBlur=0;ctx.filter='none';
  const embers=skinIgnite?.embers||IGNITE_EMBERS;
  for(let i=0;i<12;i++){
    const r1=((i*73+seed*31)%97)/97,r2=((i*41+seed*17)%89)/89;
    const period=520+r2*380,life=((time/period)+r1*7.3)%1;
    const lx=(skinIgnite?skinIgnite.ignitionEdge+r2*.13:(r2-.5)*.8)*w;
    const ly=-radius+(r1-.5)*h*.9;
    const x=m.a*lx+m.c*ly+m.e+Math.sin(time/140+i*2.1)*2*scale;
    const y=m.b*lx+m.d*ly+m.f+(skinIgnite?.fall?1:-1)*life*26*scale;
    const size=Math.max(1,Math.round((life<.45?3:2)*scale));
    ctx.globalAlpha=baseAlpha*(1-life)*(life<.1?life*10:1)*.95;
    ctx.fillStyle=embers[Math.min(3,Math.floor(life*4+(i%2)*.5))];
    ctx.fillRect(Math.round(x-size/2),Math.round(y-size/2),size,size);
  }
  ctx.restore();
}
function currentSabre(p,paint,highlight=false,time=0,reduced=false,seed=0,skinIgnite,weaponType='sabre'){
  const ignite=!highlight&&!!p.combatState?.ignite;
  const bloodFuel=!highlight&&!!p.combatState?.bloodFuel;
  const orbitStacks=!highlight?Math.min(3,Math.max(0,p.orbitChargeStacks||0)):0;
  const casinoBlade=(p.combatState?.casinoRule==='gold'||p.combatState?.casinoRule==='jackpot777')?'#fff04a':p.combatState?.casinoRule==='blackjack'?'#2ef2c9':null;
  const color=highlight?'#9cecff':ignite?(skinIgnite?.glow||IGNITE_NEON):casinoBlade||(p.combatState?.aoeStore?AOE_NEON:null);
  if(!color&&!bloodFuel&&!orbitStacks)return paint;
  return (ctx,w,h,radius)=>{
    if(orbitStacks>0){
      const pulse=reduced?0:Math.sin(time*2*Math.PI/700);
      ctx.save();
      ctx.shadowColor='#3ef0ad';
      ctx.shadowBlur=10+orbitStacks*8+(orbitStacks===3?4*pulse:0);
      ctx.globalAlpha=(ctx.globalAlpha??1)*(0.35+orbitStacks*0.18);
      paint(ctx,w,h,radius);
      if(orbitStacks>=2){
        ctx.strokeStyle='#3ef0ad';
        ctx.lineWidth=1+orbitStacks*0.6;
        ctx.strokeRect(-w/2-2,-radius-h/2-2,w+4,h+4);
      }
      ctx.restore();
    }
    if(bloodFuel){
      let bw=w,bh=h,cacheId='';
      if(weaponType==='sabre'){
        const key=activeSabreSpriteKey();
        if(sprites[key]?.naturalWidth)cacheId=`sabre:${key}`;
      }else if(weaponType&&weaponType.startsWith('loot:')){
        bw=Math.max(w,h);cacheId=weaponType;
      }else if(weaponType){
        const frame=playerWeaponFrame(weaponType,w,h);
        bw=Math.max(w,frame.width);bh=Math.max(h,frame.height);
        cacheId=weaponType==='glassSword'?`glassSword:${p.combatState?.glassCrack??0}`:weaponType==='discoBall'?'':weaponType;
      }
      neonPaint(ctx,'bloodFuel',bw,bh,radius,time,reduced,cacheId,sctx=>paint(sctx,w,h,0));
      paint(ctx,w,h,radius);
      if(ignite&&!reduced)paintIgniteEmbers(ctx,w,h,radius,time,seed,skinIgnite);
      return;
    }
    if(!color){
      ctx.save();ctx.shadowColor='#3ef0ad';ctx.shadowBlur=8+orbitStacks*6;
      paint(ctx,w,h,radius);
      ctx.restore();
      return;
    }
    ctx.save();ctx.shadowColor=color;ctx.shadowBlur=20;
    if(highlight){
      const pulse=reduced?0:Math.sin(time*2*Math.PI/1400);
      ctx.filter='brightness(1.25)';
      ctx.shadowBlur=44+12*pulse;
    }
    paint(ctx,w,h,radius);
    ctx.shadowBlur=20;
    paint(ctx,w,h,radius);ctx.restore();
    if(ignite&&!reduced)paintIgniteEmbers(ctx,w,h,radius,time,seed,skinIgnite);
  };
}
function drawPlayerBladeBounds(ctx,player,x,y){
  const own=modifiers(player.augments).own;
  const includeHandle=!!(own.handleStrike||own.dualTip);
  const draw=(pose,type)=>{
    const weapon=preparePlayerWeapon(pose,player.pos,player.r,type,includeHandle);
    ctx.save();ctx.translate(x+weapon.x-player.pos.x,y+weapon.y-player.pos.y);ctx.rotate(-pose.sw_angle);
    const {rects}=weapon;
    for(let i=0;i<rects.length;i+=4)ctx.strokeRect(rects[i],rects[i+1],rects[i+2]-rects[i],rects[i+3]-rects[i+1]);
    ctx.restore();
  };
  ctx.save();
  ctx.strokeStyle='#a3f4ff';ctx.lineWidth=1.5;
  const main=player.iaidoLift?(player.blades||[]).find(b=>b.blade==='main')||player:player;
  if(!player.combatState?.mainHidden)draw(main,mainWeaponType(player.combatState?.rps,player.combatState?.glassCrack!=null,!!player.combatState?.discoBall));
  for(const pose of player.blades||[]){
    if(pose.blade==='main'||pose.visualOnly)continue;
    const type=playerWeaponType(pose.blade,pose,player.r,own);
    if(type)draw(pose,type);
  }
  ctx.restore();
}
function paintBladeArt(type,key,frame=0){
  return (ctx,w,h,radius)=>{
    const image=sprites[key],spec=effectArt[key];
    if(!image?.complete||!image.naturalWidth){paintSabre(ctx,w,h,radius);return;}
    const {width,height,slices}=playerWeaponFrame(type,w,h);
    sprite(ctx,key,-width/2,-radius-height/2,width,height,frame,spec.frames,slices);
  };
}
function paintGreatsword(ctx,w,h,radius){
  const {width,height}=playerWeaponFrame('greatsword',w,h);
  if(!paintProcessedEffect(ctx,'rpsGreatsword',0,-radius,width,0,{height})){
    sprite(ctx,'rpsWeapon',-h/2,-radius-h/2,h,h,1,effectArt.rpsWeapon.frames);
  }
}
function paintDiscoBall(frame=0,time=0,reduced=false){
  return (ctx,w,h,radius)=>{
    const key='discoBallWeapon',image=sprites[key],spec=effectArt[key];
    const {width,height}=playerWeaponFrame('discoBall',w,h);
    const r=Math.min(width,height)*0.44;
    if(!reduced){
      const hue=(time*0.06)%360,hue2=(hue+140)%360;
      ctx.save();
      const glow=ctx.createRadialGradient(0,-radius,r*0.3,0,-radius,r*1.65);
      glow.addColorStop(0,`hsla(${hue},78%,76%,0.32)`);
      glow.addColorStop(0.55,`hsla(${hue2},72%,65%,0.16)`);
      glow.addColorStop(1,`hsla(${hue},70%,60%,0)`);
      ctx.fillStyle=glow;
      ctx.beginPath();ctx.arc(0,-radius,r*1.65,0,TAU);ctx.fill();
      ctx.restore();
    }
    if(image?.complete&&image.naturalWidth&&spec){
      sprite(ctx,key,-width/2,-radius-height/2,width,height,frame,spec.frames);
    }else{
      ctx.save();
      ctx.fillStyle='#cbd5e1';ctx.strokeStyle='#1e293b';ctx.lineWidth=2;
      ctx.beginPath();ctx.arc(0,-radius,r,0,Math.PI*2);ctx.fill();ctx.stroke();
      ctx.fillStyle='#f472b6';ctx.fillRect(-r*0.4,-radius-r*0.3,r*0.3,r*0.3);
      ctx.fillStyle='#38bdf8';ctx.fillRect(r*0.1,-radius+r*0.1,r*0.3,r*0.3);
      ctx.restore();
    }
  };
}
const playerWeaponPainters={
  sabre:paintSabre,
  hammer:paintBladeArt('hammer','rpsWeapon'),
  greatsword:paintGreatsword,
  holySword:paintBladeArt('holySword','holyLightSword'),
  rearWing:paintBladeArt('rearWing','rearGuardWing'),
  spaceShield:paintBladeArt('spaceShield','spaceDefenseShield'),
  shieldSatellite:paintBladeArt('shieldSatellite','shieldSatellite'),
  shuriken:paintBladeArt('shuriken','shurikenBlade'),
  nunchuck:paintBladeArt('nunchuck','nunchuckBlade'),
};
const glassSwordPainters=Array.from({length:effectArt.glassSword.frames},(_,frame)=>paintBladeArt('glassSword','glassSword',frame));
function weaponAugments(augments){
  return {shurikenForm:augments.includes('shurikenForm'),shieldSatellite:augments.includes('shieldSatellite'),spaceDefense:augments.includes('spaceDefense')};
}
function smoothBladePose(key,pose,type,time){
  const {sw_w,sw_h,sw_r}=pose;
  if(!Number.isFinite(sw_w)||!Number.isFinite(sw_h)||!Number.isFinite(sw_r))return pose;
  const previous=bladeSizes.get(key),dt=time-(previous?.at??time);
  let w=sw_w,h=sw_h;
  if(previous?.type===type&&dt>=0&&dt<150){
    const remaining=Math.exp(-dt/25);
    w+=(previous.w-sw_w)*remaining;
    h+=(previous.h-sw_h)*remaining;
    if(Math.abs(w-sw_w)<.25)w=sw_w;
    if(Math.abs(h-sw_h)<.25)h=sw_h;
  }
  bladeSizes.set(key,{w,h,type,at:time});
  return resizeBladePose(pose,type,w,h);
}
function resizeBladePose(pose,type,w,h){
  const {sw_w,sw_h,sw_r}=pose;
  if(w===sw_w&&h===sw_h)return pose;
  // Keep the drawn hilt on its current path while the blade changes size.
  const hiltShift=playerWeaponFrame(type,w,h).hilt-playerWeaponFrame(type,sw_w,sw_h).hilt;
  return {...pose,sw_w:w,sw_h:h,sw_r:sw_r+hiltShift};
}
function crossScarBladeAngle(p,time,zones){
  if(!zones?.list?.length)return p.sw_angle;
  const elapsed=Math.max(0,time-zones.at);
  const owner=zones.bladeOwner??p.id;
  const windup=CROSS_SCAR_SWING.windupMs;
  let stroke,swingAge=Infinity;
  for(const z of zones.list){
    if(z.owner!==owner||!Number.isFinite(z.crossSwing)||z.left<=elapsed)continue;
    const age=elapsed-z.armIn+(z.look==='scarEcho'?z.every:0)+z.scarSweep/2;
    if(age<-windup||age>=z.crossStrokes*z.scarSweep+windup)continue;
    if(age<swingAge){stroke=z;swingAge=age;}
  }
  if(!stroke)return p.sw_angle;
  const sweep=stroke.scarSweep;
  const recover=swingAge-stroke.crossStrokes*sweep;
  const center=-Math.PI/2-stroke.crossSwing,side=Math.PI/3;
  const blend=(from,to,t)=>from+Math.atan2(Math.sin(to-from),Math.cos(to-from))*t;
  const ease=easeBladeTransition;
  if(swingAge<0)return blend(p.sw_angle,center-side,ease(1+swingAge/windup));
  if(recover<0){
    const direction=Math.floor(swingAge/sweep)%2===0?1:-1;
    return center+direction*side*(2*ease((swingAge%sweep)/sweep)-1);
  }
  return blend(center-side,p.sw_angle,ease(recover/windup));
}
function blade(ctx,p,time,reduced,paintOverride,currentOverride,own=false,zones){
  if(p.combatState?.mainHidden){
    if(own)swordSaintRibbons.delete(p.id);
    return;
  }
  const glassCrack=p.combatState?.glassCrack;
  const type=mainWeaponType(p.combatState?.rps,glassCrack!=null,!!p.combatState?.discoBall);
  const lift=own&&p.iaidoLift;
  const saintRibbon=own&&p.skills&&drawState.activeSkinId===SWORDSAINT_SKIN&&type==='sabre'&&!reduced&&!lift;
  const drawn=p.fixedFacing?p:smoothBladePose(p.id,p,type,time);
  let angle=reduced||(own&&p.iaidoSword)?drawn.sw_angle:crossScarBladeAngle(drawn,time,zones);
  let radius=p.r+drawn.sw_r,height=drawn.sw_h;
  if(lift){
    const {aim,pitch}=lift;
    const forward=-Math.cos(pitch);
    // Project the raised blade from its vertical plane onto the top-down camera.
    const x=-Math.sin(aim)*forward,y=-Math.cos(aim)*forward-Math.sin(pitch)*.62;
    const scale=Math.max(.03,Math.hypot(x,y));
    angle=Math.atan2(-x,-y);
    radius*=scale;height*=scale;
    trails.delete(p.id);
  }
  if(saintRibbon)drawSwordSaintRibbon(ctx,p.id,p.pos,{...drawn,sw_angle:angle,sw_h:height},radius,time);
  else if(own)swordSaintRibbons.delete(p.id);
  if(p.combatState?.rainbow){const hue=Math.round(((time/8)%360)/15)*15%360;ctx.save();ctx.filter=`hue-rotate(${hue}deg) saturate(2.2) brightness(1.2)`;}
  const discoFrame=type==='discoBall'&&!reduced&&effectArt.discoBallWeapon?Math.floor(time/120)%effectArt.discoBallWeapon.frames:0;
  const paint=paintOverride||(type==='discoBall'?paintDiscoBall(discoFrame,time,reduced):type==='glassSword'?(glassSwordPainters[glassCrack]||paintSabre):playerWeaponPainters[type]);
  const highlight=p.tutorialPhase==='intro'&&!!p.tutorialConfirm;
  const skinIgnite=own&&type==='sabre'?activeSwordEffects().ignite:undefined;
  const paintCurrent=currentOverride||currentSabre(p,paint,highlight,time,reduced,0,skinIgnite,type);
  const style=trailStyle(p,time);
  if(own&&type==='sabre'&&drawState.activeSkinId&&drawState.activeSkinId!==SWORDSAINT_SKIN)style.skin=drawState.activeSkinId;
  if(style.skin)style.serverNow=map.serverNow?map.serverNow():Date.now();
  trailed(ctx,p.id,angle,radius,drawn.sw_w,height,time,reduced||saintRibbon||!!lift,style,paint,paintCurrent);
  if(p.combatState?.rainbow)ctx.restore();
  if(p.combatState?.drill){
    ctx.save();
    ctx.rotate(-angle);
    paintProcessedEffect(ctx,'art462',0,-radius,height,time,
      {angle:-Math.PI/2,height:drawn.sw_w,reduced});
    ctx.restore();
  }
  if(p.combatState?.tipGlow)paintTip(ctx,angle,radius,drawn.sw_w,height,reduced,paint,type);
  if(p.combatState?.laserPointer&&!lift)paintLaserPointer(ctx,angle,radius,drawn.sw_w,height,type,time,reduced);
  if(own&&type==='sabre'&&!lift&&p.skinTrait?.skin===SWORDSAINT_SKIN)paintBellGauge(ctx,p,angle,radius,drawn.sw_w,height,reduced,paint,type,time);
  const springStacks=p.combatState?.springStacks||0,springActive=p.combatState?.springActive||0;
  if((springStacks>0||springActive>0)&&!lift)paintMainspringHilt(ctx,p.id,angle,radius,drawn.sw_w,height,type,springStacks,springActive,time,reduced);
  else if(springActive<=0)springUnwinds.delete(p.id);
  paintReverseSpark(ctx,p,angle,radius,drawn.sw_w,height,type,time,reduced||!!lift);
}
const reverseSparks=new Map();
const REVERSE_SPARK_MS=300;
// 역회전 베기 시작 직후 검 끝에서 튀는 픽셀 정사각형 불티.
function paintReverseSpark(ctx,p,angle,radius,w,h,type,time,reduced){
  const whirl=!!p.combatState?.whirl;
  let state=reverseSparks.get(p.id);
  if(whirl&&(!state||!state.active)){
    state={t:time,active:true,angle,radius,w,h,type,dir:p.skills?.direction??1};
    reverseSparks.set(p.id,state);
  }else if(!whirl&&state){
    state.active=false;
    if(time-state.t>=REVERSE_SPARK_MS)reverseSparks.delete(p.id);
  }
  if(reduced||!state)return;
  const elapsed=time-state.t;
  if(elapsed<0||elapsed>=REVERSE_SPARK_MS)return;
  const k=elapsed/REVERSE_SPARK_MS;
  const side=state.dir>=0?1:-1;
  const {tip}=playerWeaponFrame(state.type,state.w,state.h);
  const sparks=[
    {x:16,y:-26,s:9,col:'#ff6a1a'},
    {x:30,y:-8,s:8,col:'#ff3b14'},
    {x:22,y:18,s:9,col:'#ffb020'},
    {x:6,y:-36,s:7,col:'#fff4cc'},
    {x:-12,y:-20,s:8,col:'#ff6a1a'},
  ];
  ctx.save();
  ctx.rotate(-state.angle);
  ctx.translate(0,tip-state.radius);
  ctx.globalAlpha=1-k;
  for(const sp of sparks){
    const px=Math.round(side*sp.x*(.35+k*1.15));
    const py=Math.round(sp.y*(.35+k*1.15));
    ctx.fillStyle=sp.col;
    ctx.fillRect(px-sp.s/2,py-sp.s/2,sp.s,sp.s);
  }
  ctx.restore();
}
const springUnwinds=new Map();
function paintMainspringHilt(ctx,pid,angle,radius,w,h,type,stacks,active,time,reduced){
  const {hilt}=playerWeaponFrame(type,w,h),hy=hilt-radius;
  const unwinding=active>0;
  let burst=0,rot;
  if(unwinding){
    if(!springUnwinds.has(pid))springUnwinds.set(pid,time);
    const elapsed=Math.max(0,time-springUnwinds.get(pid));
    burst=elapsed<520?1-elapsed/520:0;
    rot=reduced?0:-elapsed*.022*(1+Math.min(8,active)*.2);
  }else{
    springUnwinds.delete(pid);
    rot=stacks*.9;
  }
  const count=unwinding?active:stacks;
  const turns=1.2+Math.min(6,count)*.3;
  const maxR=4.2+Math.min(6,count)*.55;
  ctx.save();
  ctx.rotate(-angle);
  ctx.translate(0,hy);
  if(!reduced&&unwinding){ctx.shadowColor='#5fe3ff';ctx.shadowBlur=7+burst*8;}
  // Crisp dark backing + ice-blue coil aligned with the player's sword hilt.
  for(let pass=0;pass<2;pass++){
    ctx.beginPath();
    const steps=Math.max(18,Math.round(turns*14));
    for(let i=0;i<=steps;i++){
      const f=i/steps,a=rot+f*turns*Math.PI*2,r=1.2+f*(maxR-1.2);
      const px=Math.cos(a)*r,py=Math.sin(a)*r;
      if(i===0)ctx.moveTo(px,py);else ctx.lineTo(px,py);
    }
    ctx.lineCap='round';ctx.lineJoin='round';
    ctx.lineWidth=pass===0?2.6:1.3;
    ctx.strokeStyle=pass===0?'#0b1220':unwinding?'#d8f8ff':'#7fe7ff';
    ctx.stroke();
  }
  ctx.fillStyle='#e8fbff';
  ctx.beginPath();ctx.arc(0,0,1.4,0,Math.PI*2);ctx.fill();
  const ticks=Math.min(8,count);
  if(!unwinding&&ticks>0){
    ctx.fillStyle='#c4f6ff';
    for(let i=0;i<ticks;i++){
      const ta=rot+i*(Math.PI*2/ticks),tr=maxR+2;
      ctx.fillRect(Math.cos(ta)*tr-1,Math.sin(ta)*tr-1,2,2);
    }
  }
  if(!reduced&&unwinding&&burst>0){
    ctx.strokeStyle=`rgba(158,242,255,${burst.toFixed(3)})`;
    ctx.lineWidth=1.4;
    for(let i=0;i<4;i++){
      const sa=rot+i*(Math.PI/2),r0=maxR+1,r1=maxR+4+(1-burst)*8;
      ctx.beginPath();ctx.moveTo(Math.cos(sa)*r0,Math.sin(sa)*r0);ctx.lineTo(Math.cos(sa)*r1,Math.sin(sa)*r1);ctx.stroke();
    }
  }
  ctx.restore();
}
function paintTip(ctx,angle,radius,w,h,reduced,paint=paintSabre,type='sabre'){
  const {tip,hilt}=playerWeaponFrame(type,w,h),glow=reduced?0:12;
  ctx.save();ctx.rotate(-angle);
  ctx.beginPath();ctx.rect(-w-glow,tip-radius-glow,w*2+glow*2,(hilt-tip)*.2+glow);ctx.clip();
  ctx.filter='sepia(1) saturate(4) hue-rotate(145deg) brightness(1.4)';
  if(glow){ctx.shadowColor='#32caff';ctx.shadowBlur=glow;}
  paint(ctx,w,h,radius);
  ctx.restore();
}
function laserHash(n){
  const x=Math.sin(n*127.1+311.7)*43758.5453;
  return x-Math.floor(x);
}
function laserNoise(t){
  const i=Math.floor(t),f=t-i,u=f*f*(3-2*f);
  return laserHash(i)*(1-u)+laserHash(i+1)*u;
}
function paintLaserPointer(ctx,angle,radius,w,h,type,time,reduced){
  const {len,width}=AUGMENT_VALS.laserPointer;
  const {tip}=playerWeaponFrame(type,w,h);
  const tipY=tip-radius,endY=tipY-len;
  let scale=1,alpha=1,crackle=0,sparkSeed=0;
  if(!reduced){
    // Non-periodic multi-scale noise: organic thinning/swelling + irregular crackling dips/spikes.
    const drift=laserNoise(time/185)*.62+laserNoise(time/67+19.3)*.38;
    const b=Math.floor(time/46),r=laserHash(b+7.1);
    const fine=laserHash(Math.floor(time/23)+41.7);
    scale=.45+drift*.72;
    if(r>.9){
      // Brief voltage dropout: beam thins sharply and flickers.
      scale=.22+fine*.18;
      alpha=.55+fine*.35;
      crackle=.75;
    }else if(r>.72){
      // Irregular crackle surge: jittery width + electric arc sparks.
      scale*=.85+fine*.42;
      crackle=.45+fine*.55;
    }
    sparkSeed=b;
  }
  ctx.save();
  ctx.rotate(-angle);
  ctx.globalCompositeOperation='lighter';
  ctx.lineCap='round';
  const outerGrad=ctx.createLinearGradient(0,tipY,0,endY);
  outerGrad.addColorStop(0,`rgba(255,48,92,${.36*alpha})`);
  outerGrad.addColorStop(.15,`rgba(255,56,104,${.24*alpha})`);
  outerGrad.addColorStop(.86,`rgba(255,48,92,${.14*alpha})`);
  outerGrad.addColorStop(1,'rgba(255,48,92,0)');
  ctx.strokeStyle=outerGrad;
  ctx.lineWidth=Math.max(3,width*.72*scale);
  ctx.beginPath();ctx.moveTo(0,tipY);ctx.lineTo(0,endY);ctx.stroke();
  const bodyGrad=ctx.createLinearGradient(0,tipY,0,endY);
  bodyGrad.addColorStop(0,`rgba(255,88,128,${.94*alpha})`);
  bodyGrad.addColorStop(.88,`rgba(255,68,110,${.82*alpha})`);
  bodyGrad.addColorStop(1,'rgba(255,68,110,0)');
  ctx.strokeStyle=bodyGrad;
  ctx.lineWidth=Math.max(1.5,width*.28*scale);
  ctx.beginPath();ctx.moveTo(0,tipY);ctx.lineTo(0,endY);ctx.stroke();
  const coreGrad=ctx.createLinearGradient(0,tipY,0,endY);
  coreGrad.addColorStop(0,`rgba(255,252,253,${.98*alpha})`);
  coreGrad.addColorStop(.9,`rgba(255,232,238,${.9*alpha})`);
  coreGrad.addColorStop(1,'rgba(255,232,238,0)');
  ctx.strokeStyle=coreGrad;
  ctx.lineWidth=Math.max(1.2,width*.11*Math.max(.55,scale));
  ctx.beginPath();ctx.moveTo(0,tipY);ctx.lineTo(0,endY);ctx.stroke();
  if(!reduced){
    ctx.lineWidth=Math.max(1.2,width*.085*Math.max(.6,scale));
    for(let i=0;i<3;i++){
      const spd=1.15+laserHash(i*13+3)*.45;
      const d=(time*spd+laserHash(i*29+5)*len)%len;
      const seg=Math.min(28+laserHash(sparkSeed+i*11)*26,len-d);
      const a=Math.sin((d/len)*Math.PI)*.72*alpha;
      if(a>.04&&seg>4){
        ctx.strokeStyle=`rgba(255,255,255,${a})`;
        ctx.beginPath();ctx.moveTo(0,tipY-d);ctx.lineTo(0,tipY-d-seg);ctx.stroke();
      }
    }
    if(crackle>0){
      // Jagged micro-crackle arcs snapping along random stretches of the beam.
      const arcs=crackle>.7?3:2;
      for(let k=0;k<arcs;k++){
        const start=14+laserHash(sparkSeed*7+k*17)*(len*.55);
        const span=38+laserHash(sparkSeed*11+k*23)*72;
        const knots=5;
        ctx.strokeStyle=`rgba(255,220,235,${.55+crackle*.38})`;
        ctx.lineWidth=1.1+crackle*.9;
        ctx.beginPath();
        ctx.moveTo(0,tipY-start);
        for(let j=1;j<knots;j++){
          const jy=tipY-start-span*(j/knots);
          const jx=(laserHash(sparkSeed*31+k*43+j*13)-.5)*(6+crackle*9);
          ctx.lineTo(jx,jy);
        }
        ctx.lineTo(0,tipY-start-span);
        ctx.stroke();
      }
      // Small emitter crackle sparks flicking out from the blade tip.
      for(let s=0;s<3;s++){
        const sa=-Math.PI/2+(laserHash(sparkSeed*19+s*37)-.5)*2.1;
        const sr=7+laserHash(sparkSeed*23+s*41)*(10+crackle*8);
        ctx.strokeStyle=`rgba(255,230,240,${.6+crackle*.35})`;
        ctx.lineWidth=1.2;
        ctx.beginPath();
        ctx.moveTo(0,tipY);
        ctx.lineTo(Math.cos(sa)*sr,tipY+Math.sin(sa)*sr);
        ctx.stroke();
      }
    }
  }
  const flareR=Math.max(5,(9.5+crackle*3.5)*Math.max(.55,scale));
  const flareGrad=ctx.createRadialGradient(0,tipY,0,0,tipY,flareR);
  flareGrad.addColorStop(0,`rgba(255,255,255,${.98*alpha})`);
  flareGrad.addColorStop(.35,`rgba(255,120,150,${.72*alpha})`);
  flareGrad.addColorStop(1,'rgba(255,48,92,0)');
  ctx.fillStyle=flareGrad;
  ctx.beginPath();ctx.arc(0,tipY,flareR,0,TAU);ctx.fill();
  const wing=(8.5+crackle*5)*Math.max(.5,scale);
  ctx.strokeStyle=`rgba(255,240,245,${.88*alpha})`;
  ctx.lineWidth=1.5;
  ctx.beginPath();ctx.moveTo(-wing,tipY);ctx.lineTo(wing,tipY);ctx.stroke();
  ctx.restore();
}
const EXTRA_BLADE_ENTER_MS=100;
// 전리품 무기(sk-loot<무기>-n): 정예가 쓰던 무기 그림을 그대로 쓴다. 망치는 기존 망치 그림.
const LOOT_WEAPON_ART={duelist:'duelist',bladedancer:'bladedancer',sabreSentinel:'sabreSentinel',clockJudge:'clockJudge',axe:'pendulum',spear:'lancer',clockhand:'clockhand',
  smith:'smith',scrapper:'scrapper',gateMarshal:'gateMarshal',plateStriker:'plateStriker',warden:'warden',slagWarden:'slagWarden',ventKeeper:'ventKeeper',bogroot:'bogroot',galeHunter:'galeHunter',echoDrummer:'echoDrummer',mortarHermit:'mortarHermit',
  gardener:'gardener',alchemist:'alchemist',sporeShepherd:'sporeShepherd',scrapCaptain:'scrapCaptain',valveKnight:'valveKnight',rootBinder:'rootBinder',windCaller:'windCaller',rubbleGuard:'rubbleGuard',railRavager:'railRavager'};
const lootPainters={};
function lootPainter(kind){
  const weapon=kind.charAt(0).toLowerCase()+kind.slice(1);
  if(weapon==='hammer')return playerWeaponPainters.hammer;
  if(lootPainters[weapon])return lootPainters[weapon];
  const art=LOOT_WEAPON_ART[weapon]||'lancer',key=`enemy-weapon:${art}`;
  lootPainters[weapon]=(ctx,w,h,radius)=>{
    const image=sprites[key];
    if(!image?.complete||!image.naturalWidth){paintSabre(ctx,w,h,radius);return;}
    const frames=enemyWeaponArt[art].frames||1,sw=image.naturalWidth/frames,sh=image.naturalHeight,width=h*sw/sh;
    ctx.save();ctx.imageSmoothingEnabled=false;
    ctx.drawImage(image,0,0,sw,sh,-width/2,-radius-h/2,width,h);
    ctx.restore();
  };
  return lootPainters[weapon];
}
// 바닥에 떨어진 전리품 무기: 얼음빛 고리 위에 비스듬히 누운 무기.
export function drawLootWeaponItem(ctx,weapon,x,y,time,reduced){
  const kind=weapon.charAt(0).toUpperCase()+weapon.slice(1),bob=reduced?0:Math.round(Math.sin(time/160+x)*2);
  const pulse=reduced?0:Math.sin(time/220)*.15;
  ctx.save();
  ctx.beginPath();ctx.arc(x,y,22,0,Math.PI*2);ctx.fillStyle=`rgba(156,236,255,${.16+pulse*.5})`;ctx.fill();
  ctx.lineWidth=2;ctx.strokeStyle=`rgba(156,236,255,${.6+pulse})`;ctx.stroke();
  ctx.translate(Math.round(x),Math.round(y)+bob);ctx.rotate(Math.PI/4);
  lootPainter(kind)(ctx,14,46,0);
  ctx.restore();
}
const EXTRA_BLADE_EXIT_MS=90;
const EXTRA_BLADE_SPACING_MS=125;
const easeBladeTransition=t=>t*t*(3-2*t);
function paintExtraBlade(ctx,p,b,type,time,reduced,progress=1,active=true){
  if(progress<=0)return;
  const orb=b.blade.startsWith('orb'),key=`${p.id}:${b.blade}`,loot=/(?:^|\/)sk-loot([A-Za-z]+)-/.exec(b.blade);
  const paint=orb?paintOrb:loot?lootPainter(loot[1]):playerWeaponPainters[type],index=(Number(b.blade.slice(-1))||0)+1;
  const paintCurrent=orb?(c,w,h,r)=>paintOrb(c,w,h,r,time,reduced)
    :active?currentSabre(p,paint,false,time,reduced,index,undefined,loot?`loot:${loot[1]}`:type):paint;
  const ease=easeBladeTransition(progress);
  const drawn=progress===1?b:resizeBladePose(b,type,b.sw_w*Math.max(.5,ease),b.sw_h*ease);
  ctx.save();
  ctx.globalAlpha*=ease;
  const radius=p.r+drawn.sw_r;
  const saintRibbon=active&&!orb&&!loot&&p.skills&&drawState.activeSkinId===SWORDSAINT_SKIN&&type==='sabre'&&!reduced;
  if(saintRibbon)drawSwordSaintRibbon(ctx,key,p.pos,drawn,radius,time);
  else swordSaintRibbons.delete(key);
  const gold=b.blade==='sk-scabbard-0',rainbow=b.rainbow||(p.combatState?.rainbow&&!orb);
  if(gold){
    ctx.save();ctx.filter=WILD_BOOMERANG_FILTER.gold;
  }else if(rainbow){
    const offset=(index-1)*120+120,hue=Math.round(((offset+time/8)%360)/15)*15%360;
    ctx.save();ctx.filter=`hue-rotate(${hue}deg) saturate(2.2) brightness(1.2)`;
  }
  if(active)trailed(ctx,key,drawn.sw_angle,radius,drawn.sw_w,drawn.sw_h,time,reduced||saintRibbon,{length:orb?160:110,alpha:orb?.35:.2},paint,paintCurrent);
  else {
    ctx.rotate(-drawn.sw_angle);
    paint(ctx,drawn.sw_w,drawn.sw_h,radius);
  }
  if(gold||rainbow)ctx.restore();
  if(b.blade==='sk-miniMe-0'){
    const anchor=Math.max(p.r*.8,radius-drawn.sw_h*.58);
    paintProcessedEffect(ctx,'art478',-Math.sin(drawn.sw_angle)*anchor,-Math.cos(drawn.sw_angle)*anchor,p.r*1.8,time,{reduced});
  }
  if(active&&!orb&&p.combatState?.tipGlow)paintTip(ctx,drawn.sw_angle,radius,drawn.sw_w,drawn.sw_h,reduced,paint,type);
  ctx.restore();
}

// Extra swords that travel with the player can briefly keep a visual pose
// after their live blade is gone. Only live poses go to the combat engine.
function extraBlades(ctx,p,time,reduced){
  const augments=weaponAugments(p.augments||[]);
  const live=p.blades||[];
  const attached=live.filter(b=>b.blade!=='main'&&b.x==null);
  const active=new Set(attached.filter(b=>!b.ghost&&!b.blade.startsWith('orb')&&!b.blade.startsWith('sk-heart-')).map(b=>b.blade));
  const previous=extraBladeTransitions.get(p.id),elapsed=time-(previous?.at??time);
  const continuous=previous&&elapsed>=0&&elapsed<150;
  const blades=continuous?previous.blades:new Map();
  const turn=continuous?p.sw_angle-previous.angle:0;
  const layoutChanged=continuous&&(active.size!==previous.active.size||[...active].some(id=>!previous.active.has(id)));
  extraBladeTransitions.set(p.id,{at:time,angle:p.sw_angle,active,blades});
  for(const b of attached){
    if(b.ghost){
      const left=Math.max(0,Math.min(1,(b.until-time)/Math.max(1,b.until-b.born)));
      ctx.save();ctx.globalAlpha*=.5*left;ctx.filter='hue-rotate(150deg) saturate(1.8) brightness(1.5)';
      ctx.rotate(-b.sw_angle);paintSabre(ctx,b.sw_w,b.sw_h,p.r+b.sw_r);ctx.restore();
      continue;
    }
    if(b.houndPhase)continue;
    const orb=b.blade.startsWith('orb');
    const doll=b.blade.startsWith('sk-heart-');
    if(doll){
      const age=Number.isFinite(b.born)?Math.max(0,time-b.born):400;
      const left=Number.isFinite(b.until)?Math.max(0,b.until-time):1000;
      const fade=Math.min(1,age/140)*Math.min(1,left/240);
      const anchor=p.r+b.sw_r-b.sw_h*.36;
      ctx.save();
      ctx.globalAlpha*=fade;
      ctx.save();
      ctx.filter='sepia(.75) saturate(2.5) hue-rotate(8deg) brightness(1.35)';
      if(!reduced){ctx.shadowColor='#ffd56a';ctx.shadowBlur=10;}
      trailed(ctx,`${p.id}:${b.blade}`,b.sw_angle,p.r+b.sw_r,b.sw_w,b.sw_h,time,reduced,{length:130,alpha:.32},paintSabre);
      ctx.restore();
      ctx.save();
      ctx.rotate(-b.sw_angle);
      ctx.translate(0,-anchor);
      ctx.rotate(b.sw_angle);
      circle(ctx,0,0,15,'rgba(255,212,110,.16)','rgba(255,222,130,.75)',1.5);
      if(!reduced){
        const spin=time/220;
        for(let i=0;i<6;i++){
          const a=spin+i*TAU/6;
          ctx.beginPath();ctx.moveTo(Math.cos(a)*14,Math.sin(a)*14);ctx.lineTo(Math.cos(a)*18,Math.sin(a)*18);
          ctx.strokeStyle='rgba(255,232,165,.75)';ctx.lineWidth=1.5;ctx.stroke();
        }
      }
      ctx.filter='sepia(.65) saturate(2.2) hue-rotate(8deg) brightness(1.3)';
      sprite(ctx,'knight',-13,-17,26,34);
      ctx.filter='none';
      ctx.restore();
      ctx.restore();
      continue;
    }
    const type=playerWeaponType(b.blade,b,p.r,augments)||'sabre';
    if(orb){paintExtraBlade(ctx,p,b,type,time,reduced);continue;}
    const old=blades.get(b.blade),size=smoothBladePose(`${p.id}:${b.blade}`,b,type,time);
    const progress=old?Math.min(1,old.progress+elapsed/EXTRA_BLADE_ENTER_MS):0;
    let angleOffset=old?.angleOffset??0,angleAt=old?.angleAt??time;
    if(old&&layoutChanged){
      // Preserve the drawn spacing in the rotating frame, then take the
      // shortest path to the new slot while the main sword keeps turning.
      const difference=old.pose.sw_angle+turn-b.sw_angle;
      angleOffset=Math.atan2(Math.sin(difference),Math.cos(difference));
      angleAt=time;
    }
    const spacing=easeBladeTransition(Math.min(1,(time-angleAt)/EXTRA_BLADE_SPACING_MS));
    const pose={...size,sw_angle:b.sw_angle+angleOffset*(1-spacing)};
    blades.set(b.blade,{pose,type,progress,angleOffset,angleAt});
    paintExtraBlade(ctx,p,pose,type,time,reduced,progress);
  }
  for(const [id,blade] of blades){
    if(active.has(id))continue;
    blade.progress=Math.max(0,blade.progress-elapsed/EXTRA_BLADE_EXIT_MS);
    if(blade.progress===0||live.some(b=>b.blade===id&&b.x!=null)){
      blades.delete(id);
      bladeSizes.delete(`${p.id}:${id}`);
      continue;
    }
    blade.pose.sw_angle+=turn;
    paintExtraBlade(ctx,p,blade.pose,blade.type,time,reduced,blade.progress,false);
  }
}
function drawSpectralKnight(ctx,{r=25,faceLeft=false,filter='none',glow=null,alpha=1,chroma=false,scanlines=false,sword=null,reduced=false}={}){
  const h=r*2+12,w=h*.75;
  ctx.save();
  ctx.globalAlpha*=alpha;
  const drawBody=(ox,f,a)=>{
    ctx.save();
    ctx.translate(ox,0);
    ctx.globalAlpha*=a;
    ctx.filter=f;
    if(faceLeft)ctx.scale(-1,1);
    sprite(ctx,'knight',-w/2,-h/2,w,h);
    ctx.restore();
  };
  if(chroma&&!reduced){
    drawBody(-2.5,'hue-rotate(190deg) saturate(2.2) brightness(1.55)',.34);
    drawBody(2.5,'hue-rotate(270deg) saturate(2.2) brightness(1.4)',.26);
  }
  ctx.save();
  ctx.filter=filter;
  if(glow&&!reduced){ctx.shadowColor=glow;ctx.shadowBlur=12;}
  if(faceLeft)ctx.scale(-1,1);
  sprite(ctx,'knight',-w/2,-h/2,w,h);
  ctx.restore();
  if(scanlines&&!reduced){
    ctx.fillStyle='rgba(205,248,255,.2)';
    for(let y=-h/2+4;y<h/2-2;y+=6)ctx.fillRect(-w/2+2,y,w-4,1.5);
  }
  if(sword){
    ctx.save();
    ctx.rotate(sword.angle||0);
    ctx.filter=sword.filter||filter;
    if((sword.glow||glow)&&!reduced){ctx.shadowColor=sword.glow||glow;ctx.shadowBlur=10;}
    paintSabre(ctx,sword.w||28,sword.h||85,sword.r??65);
    ctx.restore();
  }
  ctx.filter='none';ctx.shadowBlur=0;
  ctx.restore();
}
// Dash slash: show the crescent the blade sweeps during the lunge. A blade
// angle a points along world (-sin a, -cos a), i.e. canvas angle -PI/2-a.
function dashArc(ctx,p){
  const d=p.skills?.dash;
  if(!d||!p.combatState?.dash)return;
  // The main sword and every extra sword orbiting the player (back blade,
  // twin, storm, nebula…) sweep their own crescent, offset by their angle.
  const swords=[{off:0,sw_r:p.sw_r,sw_h:p.sw_h}];
  for(const b of p.blades||[]){
    if(b.blade==='main'||b.x!=null||b.blade.startsWith('orb')||b.blade.startsWith('sk-heart-')||b.ghost||!Number.isFinite(b.sw_angle))continue;
    swords.push({off:b.sw_angle-p.sw_angle,sw_r:b.sw_r,sw_h:b.sw_h});
  }
  const reach=p.r+Math.max(...swords.map(sw=>sw.sw_r+sw.sw_h/2))+5;
  paintPixelEffect(ctx,0,0,reach,pixels=>paintDashArcs(pixels,p,d,swords));
}
function paintDashArcs(ctx,p,d,swords){
  const dir=p.skills.direction||1,canvas=a=>-Math.PI/2-a;
  const sweep=SPELLS.find(s=>s.id==='blink').sweepHalfAngle;
  ctx.save();
  for(const sw of swords){
    const outer=p.r+sw.sw_r+sw.sw_h/2,inner=Math.max(p.r,p.r+sw.sw_r-sw.sw_h/2);
    const start=canvas(d.angle+sw.off+dir*sweep),end=canvas(d.angle+sw.off-dir*sweep),now=canvas(p.sw_angle+sw.off);
    const crescent=(from,to,fill,stroke)=>{
      const ccw=to<from;
      ctx.beginPath();ctx.arc(0,0,outer,from,to,ccw);ctx.arc(0,0,inner,to,from,!ccw);ctx.closePath();
      ctx.fillStyle=fill;ctx.fill();
      if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=2;ctx.stroke();}
    };
    crescent(start,end,'#ffe4a41f','#ffe4a466');
    crescent(start,now,'#fff6d855');
  }
  ctx.restore();
}
function drawDashAfterimages(ctx,p,x,y,time){
  const dashing=p.combatState?.dash;
  const poses=dashAfterimages.get(p.id)||[];
  while(poses.length&&time-poses[0].at>250)poses.shift();
  const last=poses[poses.length-1];
  if(last&&(time<last.at||Math.hypot(p.pos.x-last.x,p.pos.y-last.y)>180))poses.length=0;
  for(const pose of poses){
    const age=time-pose.at;
    if(age<16)continue;
    ctx.save();ctx.translate(x+pose.x-p.pos.x,y+pose.y-p.pos.y);
    ctx.globalAlpha*=.46*(1-age/250)**1.5;
    for(const sw of pose.blades){
      ctx.save();ctx.rotate(-sw.sw_angle);
      const radius=p.r+sw.sw_r;
      if(!spriteSilhouette(ctx,activeSabreSpriteKey(),-sw.sw_w/2,-radius-sw.sw_h/2,sw.sw_w,sw.sw_h,'#9fe8ff')){
        paintSabre(ctx,sw.sw_w,sw.sw_h,radius);
      }
      ctx.restore();
    }
    ctx.restore();
  }
  if(dashing&&(!poses.length||time-poses[poses.length-1].at>=33)){
    const blades=(p.blades||[]).filter(b=>b.x==null&&!b.ghost&&Number.isFinite(b.sw_angle)&&!b.blade.startsWith('orb')&&!b.blade.startsWith('sk-heart-'));
    if(!blades.some(b=>b.blade==='main'))blades.unshift(p);
    poses.push({at:time,x:p.pos.x,y:p.pos.y,blades:blades.map(({sw_angle,sw_r,sw_w,sw_h})=>({sw_angle,sw_r,sw_w,sw_h}))});
    dashAfterimages.set(p.id,poses);
  }
}
const KNIGHT_WALK_FRAME_COUNT = 6;
const KNIGHT_WALK_FRAME_MS = 130;
const KNIGHT_DIRECTION_FRAMES = KNIGHT_WALK_FRAME_COUNT + 1;
const KNIGHT_ACTION_VIEWS = {down:0, up:1, left:2, right:2};
const KNIGHT_CAST_DURATION = 350;
const KNIGHT_HURT_DURATION = 150;
function knightDirection(x, y) {
  return Math.abs(x) > Math.abs(y) ? (x < 0 ? 'left' : 'right') : (y < 0 ? 'up' : 'down');
}
function knightArtReady(key) {
  const image = sprites[key];
  return image.complete && image.naturalWidth > 0;
}
// Armour owns the knight's body. Only the swordsaint suit has its own sheet so far;
// the rest are placeholders that tint the base knight until their art lands.
function knightBodyKey(key, armorId) {
  if (!armorId || armorId === 'default') return key;
  const skinnedKey = `${armorId}:${key}`;
  return knightArtReady(skinnedKey) ? skinnedKey : key;
}
function knightArmorTint(armorId) {
  const armor = armorId && ARMOR_MAP[armorId];
  return armor && !armor.art ? armor.tint : null;
}
function knightActionPose(key, direction, phase, steps=3) {
  return {key, direction, frame:KNIGHT_ACTION_VIEWS[direction] * steps + phase, frames:steps * 3, flip:direction==='left'};
}
function knightHurtPose(direction, age, reduced) {
  return knightArtReady('knightHurt')
    ? knightActionPose('knightHurt', direction, reduced || age < 70 ? 0 : 1, 2) : null;
}
function knightDashPose(player, time, reduced) {
  const state = player.skills;
  if (!state || !knightArtReady('knightDash')) return null;
  const at = state.pauseAt ?? time;
  const dashStart = state.castAt?.blink ?? state.castAt?.dash;
  const dashEnd = state.spellUntil?.blink ?? state.until?.dash;
  const classic = state.dash && !player.combatState?.thrust && dashStart <= at && at < dashEnd;
  const move = classic ? {dir:state.dash.dir, start:dashStart, ms:dashEnd - dashStart} : state.book?.moves;
  if (!move || !(move.start <= at && at < move.start + move.ms)) return null;
  const progress = (at - move.start) / move.ms;
  const phase = reduced ? 1 : progress < 50 / 260 ? 0 : progress < 190 / 260 ? 1 : 2;
  return knightActionPose('knightDash', knightDirection(move.dir.x, move.dir.y), phase);
}
function recentPlayerHurt(id, time) {
  for (let i = drawState.effects.length - 1; i >= 0; i--) {
    const effect = drawState.effects[i];
    const age = time - effect.born;
    if (effect.type === 'hurt' && effect.targetId === id && age >= 0 && age < KNIGHT_HURT_DURATION) return age;
  }
  return null;
}
function knightCastPose(player, time, reduced, facing) {
  const state = player.skills;
  const cast = state?.bodyCast;
  if (!cast || !knightArtReady('knightCast')) return null;
  if ((cast.id === 'dash' || cast.id === 'blink') && knightArtReady('knightDash')) return null;
  const thrust = cast.id === 'thrust';
  const duration = thrust ? state.until.thrust - cast.at : KNIGHT_CAST_DURATION;
  const elapsed = (state.pauseAt ?? time) - cast.at;
  if (!(elapsed >= 0 && elapsed < duration)) return null;
  const direction = thrust ? knightDirection(-Math.sin(state.thrustAngle), -Math.cos(state.thrustAngle)) : facing;
  const progress = elapsed / duration;
  const phase = reduced ? 1 : progress < 80 / KNIGHT_CAST_DURATION ? 0 : progress < 250 / KNIGHT_CAST_DURATION ? 1 : 2;
  return knightActionPose('knightCast', direction, phase);
}
function knightPose(direction, time, walking) {
  const step = walking ? Math.floor(time / KNIGHT_WALK_FRAME_MS) % KNIGHT_WALK_FRAME_COUNT + 1 : 0;
  if (direction !== 'down' && sprites.knightDirections.complete && sprites.knightDirections.naturalWidth) {
    const offset = direction === 'up' ? 0 : KNIGHT_DIRECTION_FRAMES;
    return {key:'knightDirections', frame:offset + step, frames:KNIGHT_DIRECTION_FRAMES * 2, flip:direction === 'left'};
  }
  if (step && sprites.knightWalk.complete && sprites.knightWalk.naturalWidth) {
    return {key:'knightWalk', frame:step - 1, frames:KNIGHT_WALK_FRAME_COUNT};
  }
  return {key:'knight'};
}
const ghostTrails = new WeakMap();
function drawGhostTrail(ctx, player, active, x, y, time, reduced) {
  if (reduced) { ghostTrails.delete(player); return; }
  let trail = ghostTrails.get(player);
  if (active && !trail?.active) {
    trail = {active: true, points: [], palette: activeSwordEffects().ghost};
    ghostTrails.set(player, trail);
  }
  if (!trail) return;
  trail.active = active;
  const {points} = trail, pos = player.pos;
  while (points.length && time - points[0].t >= ghostTrailFx.lifetime) points.shift();
  if (active) {
    const last = points[points.length - 1];
    const distance = last ? Math.hypot(pos.x - last.x, pos.y - last.y) : Infinity;
    if (distance > 110) points.length = 0;
    if (distance >= 4) points.push({x: pos.x, y: pos.y, t: time});
  } else if (!points.length) {
    ghostTrails.delete(player);
  }
  ghostTrailFx.draw(ctx, points, time, x - pos.x, y - pos.y, player.r * .55, trail.palette);
}
const dashTrails = new WeakMap();
function drawPlayerDashTrail(ctx, player, active, x, y, time, reduced) {
  if (reduced) { dashTrails.delete(player); return; }
  let trail = dashTrails.get(player);
  if (active && !trail?.active) {
    trail = {active: true, points: []};
    dashTrails.set(player, trail);
  }
  if (!trail) return;
  trail.active = active;
  const {points} = trail, pos = player.pos;
  while (points.length && time - points[0].t >= ghostTrailFx.lifetime) points.shift();
  if (active) {
    const last = points[points.length - 1];
    if (last && time < last.t) points.length = 0;
    const distance = last ? Math.hypot(pos.x - last.x, pos.y - last.y) : Infinity;
    if (distance > 220) points.length = 0;
    if (distance >= 4) points.push({x: pos.x, y: pos.y, t: time});
  } else if (!points.length) {
    dashTrails.delete(player);
  }
  ghostTrailFx.draw(ctx, points, time, x - pos.x, y - pos.y, player.r * .55, ghostTrailFx.goldLayers);
}
function drawSummoningSprite(ctx,e,now,reduced,key,x,y,width,height,frame,frames){
  const progress=Math.max(0,(now-e.spawnAt)/(e.spawnUntil-e.spawnAt));
  const solid=Math.max(0,(progress-.68)/.32);
  const color=hasEnemyVariant(e)?variantHealthColor(e):'#ffffff';
  ctx.save();
  ctx.globalAlpha*=solid;
  if(solid>0)sprite(ctx,key,x,y,width,height,frame,frames);
  ctx.restore();
  ctx.save();
  ctx.filter='none';
  ctx.globalAlpha*=1-solid;
  ctx.save();
  ctx.globalAlpha*=reduced?.68:.32;
  spriteSilhouette(ctx,key,x,y,width,height,color,frame,frames);
  ctx.restore();
  if(!reduced){
    const fillHeight=Math.min(height,Math.round(height*Math.min(1,progress/.68)/2)*2);
    ctx.globalAlpha*=.86;
    ctx.beginPath();ctx.rect(x,y+height-fillHeight,width,fillHeight);ctx.clip();
    spriteSilhouette(ctx,key,x,y,width,height,color,frame,frames);
  }
  ctx.restore();
}
function drawActorProtection(ctx,p,own,time,reduced,{invulnLeft,shieldEnd,shieldNow}){
  const invuln=invulnLeft>0||!!p.invulnerable;
  if(!own&&!invuln&&!(shieldNow>0))return;
  const miniReach=(p.skills?.mini?.sz||1)*(AUGMENT_VALS.miniShield.orbit+AUGMENT_VALS.miniShield.radius);
  paintPixelEffect(ctx,0,0,p.r+Math.max(64,miniReach+4),pixels=>{
    paintActorProtection(pixels,p,own,time,reduced,{invuln,shieldEnd,shieldNow});
  });
}
function paintActorProtection(ctx,p,own,time,reduced,{invuln,shieldEnd,shieldNow}){
  if(invuln){
    const pulse=reduced?0:Math.sin(time/110)*.5+.5;
    const rad=p.r+14+pulse*2;
    ctx.save();
    ctx.beginPath();ctx.arc(0,0,rad,0,Math.PI*2);
    ctx.fillStyle=`rgba(255,238,160,${.16+pulse*.1})`;ctx.fill();
    ctx.strokeStyle=`rgba(255,244,186,${.75+pulse*.25})`;ctx.lineWidth=3;ctx.stroke();
    const spin=reduced?0:time/260;
    ctx.strokeStyle='#fffbe0';ctx.lineWidth=2.5;
    for(let k=0;k<4;k++){const a=spin+k*Math.PI/2;ctx.beginPath();ctx.arc(0,0,rad+4,a-.32,a+.32);ctx.stroke();}
    ctx.restore();
  }else if(own&&p.combatState?.dashInvulnerable)circle(ctx,0,0,p.r+10,'#d9f6ff33','#e2fbffcc',2);
  if(own&&p.combatState?.synWindWard){
    if(!paintProcessedEffect(ctx,'art698',0,0,(p.r+16)*2,time,{reduced,alpha:.92})){
      const a=reduced?0:time/260;
      ctx.strokeStyle='#fde68acc';ctx.lineWidth=2.2;
      for(let i=0;i<2;i++){ctx.beginPath();ctx.arc(0,0,p.r+12,a+i*Math.PI,a+i*Math.PI+1.1);ctx.stroke();}
    }
  }
  if(own&&p.combatState?.synChrono){
    const a=reduced?0:-time/380;
    ctx.strokeStyle='#60a5facc';ctx.lineWidth=2;
    for(let i=0;i<3;i++){ctx.beginPath();ctx.arc(0,0,p.r+16,a+i*TAU/3,a+i*TAU/3+0.7);ctx.stroke();}
  }
  if(own&&p.combatState?.galeResonance){
    const a=reduced?0:time/220;
    circle(ctx,0,0,p.r+14,'#22d3ee1f','#67e8f999',1.5);
    ctx.strokeStyle='#a5f3fcee';ctx.lineWidth=2.5;
    for(let i=0;i<3;i++){ctx.beginPath();ctx.arc(0,0,p.r+19,a+i*TAU/3,a+i*TAU/3+0.85);ctx.stroke();}
  }
  if(shieldNow>0)drawShieldBubble(ctx,p.r+13,time,reduced,{left:shieldEnd===undefined?Infinity:shieldEnd-time});
  if(own){
    skillZoneFx.isolated(ctx,pixels=>{
      drawDefenseFx(pixels,p,time,reduced,paintProcessedEffect);
    });
  }
}
function actor(ctx, p, own, x, y, time, reduced, {debuffs=p.debuffs, debuffNow, fieldSlow=p.hazardSlow<1, vulnerable=false, hasMark=false, enemyId, enemyBody, bladePaint, bladePaintCurrent, isVariant=false, variantEnemy, skinId, skillZones}={}) {
  const ghost=own&&p.combatState?.ghost;
  const bowling=p.combatState?.bowlingBall;
  const sNow=map.serverNow?map.serverNow():Date.now();
  const stealthed=own&&(p.stealthUntil||0)>sNow;
  if(own){
    drawGhostTrail(ctx,p,ghost,x,y,time,reduced);
    drawPlayerDashTrail(ctx,p,!!p.combatState?.dash,x,y,time,reduced);
    if(!stealthed&&!reduced)drawDashAfterimages(ctx,p,x,y,time);
  }
  ctx.save(); ctx.translate(x, y);
  const recoil=drawState.effects.find(fx=>fx.targetId===p.id&&['impact','kill'].includes(fx.type)&&time-fx.born<150);
  if(recoil&&!reduced&&!bowling){const kick=Math.sin((time-recoil.born)/150*Math.PI)*5;ctx.translate(recoil.nx*kick,recoil.ny*kick);}
  const moving = Math.hypot(p.speed.x, p.speed.y) > .5;
  const hurtAge = own ? recentPlayerHurt(p.id, time) : null;
  let body;
  if (own) {
    const facingKey = p.skills || p;
    const dash = knightDashPose(p, time, reduced);
    if (dash) knightFacing.set(facingKey, dash.direction);
    else if (moving && hurtAge === null) {
      const {x: vx, y: vy} = p.speed;
      knightFacing.set(facingKey, knightDirection(vx, vy));
    }
    const facing = knightFacing.get(facingKey) || 'down';
    const hurt = hurtAge !== null ? knightHurtPose(facing, hurtAge, reduced) : null;
    body = dash || hurt || knightCastPose(p, time, reduced, facing)
      || knightPose(facing, time, moving && !reduced && !p.combatState?.dash);
    body.key = knightBodyKey(body.key, drawState.activeArmorId);
  } else {
    let faceLeft = actorFacing.get(p.id) || false;
    if (p.fixedFacing) faceLeft = false;
    else if (p.speed.x < -25) faceLeft = true;
    else if (p.speed.x > 25) faceLeft = false;
    actorFacing.set(p.id, faceLeft);
    body = enemyBody || {key:'enemy', flip:faceLeft};
  }
  const step = own || reduced || !moving ? 0 : Math.sin(time / 130) * 1.5;
  const height = p.r * 2 + 12;
  const width = own ? height * .75 : height * .8125;
  const variantFrame=variantEnemy?drawVariantBack(ctx,variantEnemy,time,reduced):null;
  const flashed = !reduced && ((hurtAge !== null && hurtAge < 50) || drawState.effects.some(fx => ['impact','kill'].includes(fx.type) && time-fx.born<150 && (fx.targetId===p.id || Math.hypot(fx.x-p.pos.x,fx.y-p.pos.y)<p.r)));
  const statusTime=debuffNow??sNow;
  const bossBuff=own?(p.bossBuffUntil||0)>sNow:!!p.bossBuff;
  const poisoned=debuffs?.poison>statusTime||(!debuffs&&(p.poisonUntil>sNow||!!p.poisoned));
  const burning=debuffs?.burn>statusTime;
  const slowImmune=stealthed||ghost||(own&&(p.skills?.spellUntil?.ghost>time||p.skills?.synRunnersHighUntil>time));
  drawPixelGroundStatus(ctx,debuffs,statusTime,time,reduced,{feet:height/2-2,radius:width/2,fieldSlow:fieldSlow||(p.slowUntil>sNow&&p.slowFactor<1),ignoreSlow:slowImmune});
  if(stealthed)ctx.globalAlpha*=.42;
  else if(ghost)ctx.globalAlpha=.5;
  if(p.combatState?.top>0)paintPixelEffect(ctx,0,0,p.r*3+15,pixels=>{
    skillZoneFx.topAura(pixels,p.r,p.combatState.top,p.sw_angle,reduced);
  });
  if(flashed)ctx.filter='brightness(2.8) saturate(.3)';
  else if(poisoned)ctx.filter='sepia(.7) saturate(2.5) hue-rotate(235deg) brightness(1.05)';
  else if(VARIANT_FILTER[variantEnemy?.variant])ctx.filter=VARIANT_FILTER[variantEnemy.variant];
  else if(own&&knightArmorTint(drawState.activeArmorId))ctx.filter=knightArmorTint(drawState.activeArmorId);
  // One body glow at a time, most urgent state first.
  const casinoTone=own&&(p.combatState?.casinoRule==='gold'||p.combatState?.casinoRule==='jackpot777')?'casinoGold':own&&p.combatState?.casinoRule==='allIn'?'casinoAllIn':own&&p.combatState?.casinoRule==='bust'?'casinoBust':null;
  const tone=stealthed?'stealth':ghost?'ghost':poisoned?'poison':burning?'burn':own&&p.combatState?.bloodFuel?'bloodFuel':casinoTone||(bossBuff?'bossBuff':null);
  ctx.save();
  if(own&&!reduced&&p.combatState?.whirl&&p.augments?.includes('merryGoRound')){
    ctx.rotate(-(p.sw_angle-(p.skills?.reverseFrom??p.sw_angle)));
  }
  if(bowling){
    ctx.beginPath();ctx.arc(0,0,p.r,0,TAU);
    ctx.fillStyle='#414a56';ctx.fill();ctx.clip();
    // The boulder's 56px opaque diameter sits in a 64px frame.
    paintProcessedEffect(ctx,'giantBoulder',0,0,p.r*2*64/56,time,{reduced:reduced||!moving});
  }else{
    if (body.flip) ctx.scale(-1, 1);
    if(tone)neonBody(ctx,body.key,tone,-width / 2, -height / 2 - step, width, height,time,reduced,body.frame,body.frames);
    if(variantEnemy?.variant==='swift')drawSwiftGhosts(ctx,variantEnemy,body.key,-width/2,-height/2-step,width,height,body.frame,body.frames,reduced,variantFrame);
    if(variantEnemy?.variant==='split')drawSplitHalves(ctx,variantEnemy,body.key,-width/2,-height/2-step,width,height,body.frame,body.frames,time,reduced);
    if(variantEnemy?.hiddenLeft>0)ctx.globalAlpha*=.2;
    sprite(ctx, body.key, -width / 2, -height / 2 - step, width, height, body.frame, body.frames);
    if(variantEnemy?.variant==='split')drawSplitSeam(ctx,variantEnemy,body.key,-width/2,-height/2-step,width,height,body.frame,body.frames,time,reduced);
  }
  ctx.restore();
  if(flashed||poisoned||variantEnemy)ctx.filter='none';
  if(stealthed||ghost)ctx.globalAlpha=1;
  const invulnLeft=own?Math.max(0,(p.invulnerableUntil||0)-sNow):0;
  // Game records carry shieldEndsAt; the Lab keeps shieldUntil on the same performance clock.
  const shieldEnd=p.shieldEndsAt??p.shieldUntil;
  const shieldNow=shieldEnd===undefined||shieldEnd>time?p.shield||0:0;
  drawActorProtection(ctx,p,own,time,reduced,{invulnLeft,shieldEnd,shieldNow});
  if(own&&!stealthed&&p.skinTrait)drawSkinBody(ctx,p,-height/2+4,time,reduced);
  if(own&&!stealthed&&!p.lobby&&p.readyMarks)drawReadyMarks(ctx,p,time,reduced);
  // Ignite's glow and rising embers are scoped to each current blade; trails stay sharp.
  if(own&&!stealthed){dashArc(ctx,p);extraBlades(ctx,p,time,reduced);}
  if(stealthed){
    ctx.save();ctx.globalAlpha*=.25;blade(ctx,p,time,reduced,undefined,undefined,own,skillZones);ctx.restore();
    if(!p.lobby){
      const leftSec=((p.stealthUntil-sNow)/1000).toFixed(1);
      ctx.font='bold 11px monospace, sans-serif';ctx.fillStyle='#9ff3ff';ctx.textAlign='center';
      ctx.fillText(`은신 ${leftSec}s`,0,-height/2-12);
    }
  }
  else if(!own&&!bladePaint&&!p.tamed){ctx.save();ctx.filter='sepia(.9) saturate(3.5) hue-rotate(-38deg) brightness(.95)';blade(ctx,p,time,reduced,undefined,undefined,own,skillZones);ctx.restore();}
  else blade(ctx, p, time, reduced, bladePaint, bladePaintCurrent, own, skillZones);
  if(variantEnemy)drawVariantFront(ctx,variantEnemy,height/2,time,reduced);
  drawPixelDebuffs(ctx,debuffs,statusTime,time,reduced,{
    top:hasMark?Math.min(-height/2-12,-p.r-34):-height/2-12,feet:height/2-2,side:width/2+8,
    fieldSlow:fieldSlow||(p.slowUntil>sNow&&p.slowFactor<1),ignoreSlow:slowImmune,vulnerable,enemyId,burnRadius:width/2,
  });
  // 졸음 쿨타임: the 714 sheet loops z → Z → fade → dots, rising from just above the head's right side.
  if(p.sleepUntil>sNow||p.skills?.sleepUntil>time||debuffs?.sleep>statusTime){
    paintProcessedEffect(ctx,'playerSleepZzz',width*.35,-height/2-14,40,time,{reduced});
  }
  const zigzag=own?(p.augmentProgress?.zigzagRun||0):0;
  if(zigzag>0){
    ctx.lineWidth=2;ctx.strokeStyle='#9af0ff';ctx.lineJoin='round';
    for(let i=0;i<zigzag;i++){
      const yy=-5-i*6,xx=-width/2-12;
      ctx.beginPath();ctx.moveTo(xx-3,yy+2);ctx.lineTo(xx,yy-2);ctx.lineTo(xx+3,yy+2);ctx.stroke();
    }
  }
  ctx.shadowBlur=0;
  if(isVariant)ctx.translate(10,0);
  const health = Math.max(0, Math.min(1, p.hp / p.hpmax));
  if(!drawState.hideHealthBars){ctx.fillStyle = '#061018'; ctx.fillRect(-27, height / 2 + 10, 54, 7);}
  // 유리 대포: the locked part of the bar stays hatched and empty.
  const capRatio=p.hpCapRatio||1;
  if(capRatio<1){
    const x0=-24+capRatio*48,w=(1-capRatio)*48;
    ctx.fillStyle='#2a1a22';ctx.fillRect(x0,height/2+12,w,3);
    ctx.fillStyle='#5a3442';for(let i=0;i<w;i+=4)ctx.fillRect(x0+i,height/2+12,1.5,3);
  }
  const healthColor=own||p.tamed?PLAYER_HEALTH_COLOR:isVariant?variantHealthColor(p):HEALTH_COLOR;
  drawHealthFill(ctx,p.id,-24,height/2+12,48,3,p.hp,p.hpmax,healthColor,time,reduced,debuffs?.dotDamage,own);
  if(invulnLeft>500)drawCountdownBar(ctx,-24,height/2+19,48,invulnLeft/5000);
  if(variantEnemy?.goldLeft>0&&!p.tamed)drawCountdownBar(ctx,-24,height/2+17,48,variantEnemy.goldLeft/GOLDEN_LIFE_MS);
  // 피의 연료 폭주 burns health it pays back when the buff ends; show that refund ahead of the fill.
  const refundFrac=own?Math.max(0,Math.min(1-health,(p.overdriveRefund||0)/p.hpmax)):0;
  if(refundFrac>0){
    ctx.globalAlpha=reduced?.55:.4+.25*Math.sin(time/140);
    ctx.fillStyle='#ff8a7a';ctx.fillRect(-24+health*48,height/2+12,refundFrac*48,3);
    ctx.globalAlpha=1;
  }
  // 혈투의 회수: 회복 가능한 잔여 피해량 풀을 현재 HP 끝부분 오른쪽에 진홍색 게이지로 표시.
  const rallyFrac=own&&p.bloodRallyPool>0&&p.hpmax>0?Math.max(0,Math.min(1-health,p.bloodRallyPool/p.hpmax)):0;
  if(rallyFrac>0){
    ctx.globalAlpha=reduced?.7:.6+.2*Math.sin(time/180);
    ctx.fillStyle='#ff4d6d';ctx.fillRect(-24+health*48,height/2+12,rallyFrac*48,3);
    ctx.globalAlpha=1;
  }
  // Shield sits right after the health, pushed back inside the bar when full.
  const shieldFrac=Math.max(0,Math.min(1,shieldNow/p.hpmax));
  if(shieldFrac>0){
    const start=Math.min(health,1-shieldFrac);
    ctx.fillStyle='#eaf5ff';ctx.fillRect(-24+start*48,height/2+11,shieldFrac*48,5);
    ctx.fillStyle='#8fc2f5';ctx.fillRect(-24+start*48,height/2+15,shieldFrac*48,1);
  }
  if(vulnerable||debuffs?.vulnerable>statusTime)drawVulnerableBar(ctx,-27,height/2+10,54,7,time,reduced);
  if(isVariant)drawVariantHealthMark(ctx,-27,height/2+13.5,p);
  ctx.restore();
}
const PRISM_BOOMERANG_COLORS=[
  [255,90,74],[255,154,58],[255,225,74],[127,227,255],[91,120,255],[196,107,255],
];
function paintPrismBoomerangBlade(pair){
  const tip=PRISM_BOOMERANG_COLORS[pair[1]]||PRISM_BOOMERANG_COLORS[3];
  const hilt=PRISM_BOOMERANG_COLORS[pair[0]]||PRISM_BOOMERANG_COLORS[0];
  const splitPalette=[tip,hilt];
  return (ctx,w,h,radius)=>paintSabre(ctx,w,h,radius,splitPalette);
}
const WILD_BOOMERANG_FILTER={gold:'sepia(1) saturate(6) hue-rotate(-12deg) brightness(1.5)',giant:'hue-rotate(185deg) saturate(3.2) brightness(1.15)',dud:'grayscale(1) brightness(.6) contrast(.9)'};
const WILD_BOOMERANG_MARK={
  gold:(ctx,w,h,radius)=>{
    const r=Math.max(w,h*.3)*.9;
    ctx.beginPath();ctx.moveTo(0,-radius-r);ctx.lineTo(r*.3,-radius-r*.3);ctx.lineTo(r,-radius);ctx.lineTo(r*.3,-radius+r*.3);
    ctx.lineTo(0,-radius+r);ctx.lineTo(-r*.3,-radius+r*.3);ctx.lineTo(-r,-radius);ctx.lineTo(-r*.3,-radius-r*.3);ctx.closePath();
    ctx.fillStyle='rgba(255,226,110,.55)';ctx.strokeStyle='#fff3a8';ctx.lineWidth=1.5;ctx.fill();ctx.stroke();
  },
  giant:(ctx,w,h,radius)=>{
    ctx.strokeStyle='#7fe0ff';ctx.lineWidth=3;ctx.lineJoin='round';
    ctx.strokeRect(-w*.75,-radius-h/2-3,w*1.5,h+6);
    ctx.beginPath();ctx.moveTo(-w*.75,-radius-h/2-3);ctx.lineTo(0,-radius-h/2-w*.7);ctx.lineTo(w*.75,-radius-h/2-3);ctx.stroke();
  },
  dud:(ctx,w,h,radius)=>{
    ctx.strokeStyle='rgba(30,30,30,.9)';ctx.lineWidth=2;
    ctx.beginPath();ctx.moveTo(-w*.6,-radius-h*.3);ctx.lineTo(w*.1,-radius-h*.1);ctx.lineTo(-w*.1,-radius+h*.1);ctx.lineTo(w*.6,-radius+h*.3);ctx.stroke();
  },
};
function paintWildBoomerang(base,wild){
  return (ctx,w,h,radius)=>{
    base(ctx,w,h,radius);
    ctx.save();ctx.filter='none';WILD_BOOMERANG_MARK[wild](ctx,w,h,radius);ctx.restore();
  };
}
function houndRibbonWidth(p,nx,ny){
  const along=Math.abs(nx*p.sin+ny*p.cos),across=Math.abs(nx*p.cos-ny*p.sin);
  return along*p.halfLength+across*p.halfWidth;
}
function drawHoundBlade(ctx,owner,blade,time,reduced){
  const {sw_angle,sw_w,sw_h}=blade,radius=owner.r+blade.sw_r;
  const key=`${owner.id}:${blade.blade}:hound`;
  const count=reduced?2:7,sin=Math.sin(sw_angle),cos=Math.cos(sw_angle);
  if(reduced)trails.delete(key);
  else {
    const trail=trails.get(key)||{poses:[]};
    trails.set(key,trail);trail.seen=time;
    const {poses}=trail,ox=blade.x??owner.pos.x,oy=blade.y??owner.pos.y;
    while(poses.length&&time-poses[0].t>=240)poses.shift();
    const x=ox-sin*radius,y=oy-cos*radius,last=poses[poses.length-1];
    const gap=last?Math.hypot(x-last.x,y-last.y):Infinity;
    if(gap>100||last?.t>time)poses.length=0;
    if(!poses.length||gap>=4)poses.push({x,y,t:time,sin,cos,halfLength:sw_h/2,halfWidth:sw_w/2});
    ghostTrailFx.draw(ctx,poses,time,-ox,-oy,houndRibbonWidth,ghostTrailFx.smokeLayers,'source-over');
  }
  for(let i=0;i<count;i++){
    const life=reduced?0:(time/(420+(i%3)*85)+i/count)%1;
    const along=radius+sw_h*((i+.5)/count-.5);
    const across=(i%2===0?1:-1)*sw_w*(.17+.33*life)+Math.sin((life+i*.18)*TAU)*9*life;
    const x=-sin*along+cos*across,y=-cos*along-sin*across-24*life;
    const size=sw_w*(.24+.3*life),alpha=reduced?.43:.88*Math.sin(Math.PI*life)**.7;
    const smoke=ctx.createRadialGradient(x,y,0,x,y,size);
    smoke.addColorStop(0,`rgba(8,8,12,${alpha})`);
    smoke.addColorStop(.48,`rgba(14,13,18,${alpha*.7})`);
    smoke.addColorStop(1,'rgba(24,22,28,0)');
    circle(ctx,x,y,size,smoke);
  }
  ctx.save();
  ctx.filter='grayscale(1) brightness(.64) contrast(1.22)';
  ctx.rotate(-sw_angle);
  paintSabre(ctx,sw_w,sw_h,radius);
  ctx.restore();
}
function drawHoundBlades(ctx,owner,x,y,time,reduced){
  const stealthed=(owner.stealthUntil||0)>(map.serverNow?map.serverNow():Date.now());
  for(const blade of owner.blades||[]){
    if(!blade.houndPhase||(blade.x==null&&stealthed))continue;
    const dx=(blade.x??owner.pos.x)-owner.pos.x,dy=(blade.y??owner.pos.y)-owner.pos.y;
    ctx.save();
    ctx.translate(x+dx,y+dy);
    drawHoundBlade(ctx,owner,blade,time,reduced);
    ctx.restore();
  }
}
// Blades that stand apart from the player: mirror clones, turrets, the
// boomerang. `origin` is the world point at the centre of the view.
function drawDetachedBlades(ctx,me,origin,size,time,reduced){
  const augments=weaponAugments(me.augments||[]);
  const turretBond=(me.augments||[]).includes('turretBond');
  for(const c of me.blades||[]){
    if(c.x==null||c.houndPhase)continue;
    const x=size.width/2+c.x-origin.x,y=size.height/2+c.y-origin.y,kind=c.blade.includes('/')?c.blade.split('/')[1].split('-')[0]:c.blade.split('-')[0];
    ctx.save();ctx.translate(x,y);
    // 분신 달인(sk-cloneMaster-N)도 분신 몸을 그린다.
    if(kind==='clone'||/^sk-cloneMaster-/.test(c.blade)){
      const age=Number.isFinite(c.born)?Math.max(0,time-c.born):500;
      const dur=c.duration||2000;
      const left=Number.isFinite(c.until)?Math.max(0,c.until-time):dur;
      const life=Math.max(0,Math.min(1,left/dur));
      const fade=Math.min(1,age/120)*Math.min(1,left/260);
      ctx.globalAlpha*=fade;
      if(age<220&&!reduced){
        const k=age/220;
        circle(ctx,0,0,me.r*(1+k*1.5),null,`rgba(142,230,255,${.85*(1-k)})`,2.5*(1-k)+.5);
        ctx.strokeStyle=`rgba(220,250,255,${.85*(1-k)})`;ctx.lineWidth=2;
        ctx.beginPath();ctx.moveTo(0,-me.r*1.6);ctx.lineTo(0,me.r*1.6);ctx.stroke();
      }
      circle(ctx,0,0,me.r+6,'rgba(110,210,255,.14)','rgba(142,230,255,.28)',1.5);
      ctx.beginPath();ctx.arc(0,0,me.r+6,-Math.PI/2,-Math.PI/2+TAU*life);
      ctx.strokeStyle='rgba(165,240,255,.9)';ctx.lineWidth=2.5;ctx.stroke();
      drawSpectralKnight(ctx,{r:me.r,alpha:.82,filter:'hue-rotate(155deg) saturate(1.9) brightness(1.45)',glow:'#6ce2ff',chroma:true,scanlines:true,reduced});
      if(!reduced){
        const dir=c.spinDir||1,radius=me.r+c.sw_r+c.sw_h*.35,tip=-Math.PI/2-c.sw_angle,tail=tip+dir*1.05;
        ctx.beginPath();ctx.arc(0,0,radius,tail,tip,dir>0);
        ctx.strokeStyle='rgba(165,245,255,.6)';ctx.lineWidth=3;ctx.stroke();
      }
      ctx.save();
      ctx.filter='hue-rotate(155deg) saturate(2) brightness(1.45)';
      trailed(ctx,`${me.id}:${c.blade}`,c.sw_angle,me.r+c.sw_r,c.sw_w,c.sw_h,time,reduced,{length:190,alpha:.42},paintSabre);
      ctx.restore();
      ctx.restore();continue;
    }
    if(kind==='turret'){
      const dx=me.pos.x-c.x,dy=me.pos.y-c.y,distance=Math.hypot(dx,dy);
      if(turretBond&&distance<=AUGMENT_VALS.turretBond.radius){
        ctx.save();
        ctx.strokeStyle='#ffd27b';ctx.lineWidth=2;
        if(!reduced){ctx.setLineDash([6,5]);ctx.lineDashOffset=-Math.floor(time/80)%11;}
        ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(dx,dy);ctx.stroke();
        ctx.restore();
      }
      if(Number.isFinite(c.until)){
        const dur=c.duration||6000,life=Math.max(0,Math.min(1,(c.until-time)/dur));
        circle(ctx,0,0,24,'rgba(130,225,210,.12)','rgba(130,225,210,.25)',1.5);
        ctx.beginPath();ctx.arc(0,0,24,-Math.PI/2,-Math.PI/2+TAU*life);
        ctx.strokeStyle='rgba(235,218,145,.88)';ctx.lineWidth=2.2;ctx.stroke();
      }
      if(!paintProcessedEffect(ctx,'turretBaseAnimation',0,0,40,time,{reduced})){
        sprite(ctx,'turretBase',-20,-20,40,40);
      }
    }
    if(c.blade==='boomerang'&&c.phase==='back'){
      if((me.augments||[]).includes('boomerangMagnet'))paintProcessedEffect(ctx,'art664',0,0,180,time,{reduced});
    }
    const type=playerWeaponType(c.blade,c,me.r,augments);
    const key=`${me.id}:${c.blade}`,radius=me.r+c.sw_r;
    const saintRibbon=me.skills&&drawState.activeSkinId===SWORDSAINT_SKIN&&type==='sabre'&&!reduced;
    if(saintRibbon)drawSwordSaintRibbon(ctx,key,c,c,radius,time);
    else swordSaintRibbons.delete(key);
    const basePaint=playerWeaponPainters[type]||paintSabre;
    const prismActive=c.blade==='boomerang'&&(me.augments||[]).includes('prismBoomerang');
    const wildMark=c.wild&&WILD_BOOMERANG_MARK[c.wild];
    const paint=wildMark?paintWildBoomerang(basePaint,c.wild):basePaint;
    let paintCurrent=paint;
    if(prismActive){
      const prismPaint=paintPrismBoomerangBlade(prismBoomerangColors(c.turn));
      paintCurrent=wildMark?paintWildBoomerang(prismPaint,c.wild):prismPaint;
    }
    if(c.wild&&WILD_BOOMERANG_FILTER[c.wild])ctx.filter=WILD_BOOMERANG_FILTER[c.wild];
    if(me.skills?.returnCatchAt && time - me.skills.returnCatchAt < 300){
      paintProcessedEffect(ctx,'art665',0,0,72,time-me.skills.returnCatchAt,{reduced});
    }
    trailed(ctx,key,c.sw_angle,radius,c.sw_w,c.sw_h,time,reduced||saintRibbon,{length:kind==='boomerang'?90:120,alpha:.3},paint,paintCurrent);
    ctx.filter='none';
    if(kind==='turret'&&me.combatState?.tipGlow)paintTip(ctx,c.sw_angle,me.r+c.sw_r,c.sw_w,c.sw_h,reduced);
    ctx.restore();
  }
}
// Death plays in three beats: the hit lands (HP drains), the knight staggers
// ("ugh"), then collapses. Canvas waits for DEATH_ANIM_MS before the result or revive iris.
const DEATH_HIT_MS = 380;
const DEATH_STAGGER_MS = 560;
const DEATH_COLLAPSE_MS = 240;
const DEATH_DUST_MS = 420;
export const DEATH_ANIM_MS = DEATH_HIT_MS + DEATH_STAGGER_MS + DEATH_COLLAPSE_MS + DEATH_DUST_MS;
function drawPlayerDeath(ctx, player, x, y, time, elapsed, reduced, holdPose = false) {
  const t = holdPose || reduced ? DEATH_ANIM_MS : elapsed;
  const fallAt = DEATH_HIT_MS + DEATH_STAGGER_MS;
  const landAt = fallAt + DEATH_COLLAPSE_MS;
  const fallReady = knightArtReady('knightFall');
  const hurtReady = knightArtReady('knightHurt');
  if (!fallReady && t >= DEATH_ANIM_MS && !holdPose) return;
  const height = player.r * 2 + 12;
  const width = height * .75;
  const facing = knightFacing.get(player.skills || player) || 'down';
  const at = time - elapsed;
  const direction = (knightDashPose(player, at, reduced) || knightCastPose(player, at, reduced, facing))?.direction || facing;
  let body;
  let shakeX = 0;
  let shakeY = 0;
  let flash = 0;
  if (t < DEATH_HIT_MS) {
    // Beat 1: the blow lands. Hurt pose, knockback shake and a red-white flash.
    const k = t / DEATH_HIT_MS;
    body = hurtReady ? knightActionPose('knightHurt', direction, t < 90 ? 0 : 1, 2) : knightPose(direction, 0, false);
    const amp = 4 * (1 - k);
    shakeX = Math.round(Math.sin(t / 18) * amp);
    shakeY = Math.round(Math.cos(t / 23) * amp * .5);
    flash = t < 140 ? 1 - t / 140 : 0;
  } else if (t < fallAt) {
    // Beat 2: "ugh". The knight buckles, trembles, then sinks to a knee.
    const k = (t - DEATH_HIT_MS) / DEATH_STAGGER_MS;
    body = fallReady ? knightActionPose('knightFall', direction, k < .55 ? 0 : 1) : knightPose(direction, 0, false);
    shakeX = Math.round(Math.sin(t / 34) * 1.5);
    shakeY = Math.round(k * 2);
  } else {
    body = fallReady ? knightActionPose('knightFall', direction, 2) : knightPose(direction, 0, false);
  }
  ctx.save();
  ctx.translate(x, y);
  // Ground shadow so the collapse reads as hitting the floor.
  if (t >= fallAt) {
    const land = Math.min(1, (t - fallAt) / DEATH_COLLAPSE_MS);
    ctx.fillStyle = `rgba(0,0,0,${.25 * land})`;
    ctx.beginPath();ctx.ellipse(0, height * .38, width * (.45 + .25 * land), 5 + 2 * land, 0, 0, TAU);ctx.fill();
  }
  ctx.save();
  ctx.translate(shakeX, shakeY);
  if (body.flip) ctx.scale(-1, 1);
  if (!fallReady && !holdPose && t >= fallAt) ctx.globalAlpha = Math.max(0, 1 - (t - fallAt) / (DEATH_COLLAPSE_MS + DEATH_DUST_MS));
  if (flash > 0 && 'filter' in ctx) ctx.filter = `brightness(${1 + 1.6 * flash}) sepia(${flash}) saturate(${1 + 5 * flash}) hue-rotate(-40deg)`;
  else if (knightArmorTint(drawState.activeArmorId) && 'filter' in ctx) ctx.filter = knightArmorTint(drawState.activeArmorId);
  sprite(ctx, knightBodyKey(body.key, drawState.activeArmorId), -width / 2, -height / 2, width, height, body.frame, body.frames);
  ctx.filter = 'none';
  ctx.restore();
  if (!reduced && !holdPose) {
    if (t < DEATH_HIT_MS) {
      // Impact sparks burst outward from the hit.
      const k = t / DEATH_HIT_MS;
      ctx.globalAlpha = 1 - k;
      for (let i = 0; i < 10; i++) {
        const angle = i * TAU / 10 + .3;
        const d = player.r * (.5 + 1.4 * Math.sqrt(k)) * (.8 + .1 * (i % 3));
        ctx.fillStyle = i % 2 ? '#ffffff' : '#ff5a4f';
        const side = i % 3 ? 2 : 3;
        ctx.fillRect(Math.round(Math.cos(angle) * d), Math.round(Math.sin(angle) * d), side, side);
      }
      ctx.globalAlpha = 1;
      drawDeathHpBar(ctx, player, height, k);
    } else if (t < fallAt) {
      // Pain marks above the head while staggering.
      const k = (t - DEATH_HIT_MS) / DEATH_STAGGER_MS;
      ctx.globalAlpha = k < .15 ? k / .15 : 1 - Math.max(0, k - .7) / .3;
      ctx.fillStyle = '#ffd0c8';
      const top = -height / 2 - 6 - Math.round(k * 4);
      for (let i = 0; i < 3; i++) {
        const sx = (i - 1) * 7;
        const len = i === 1 ? 6 : 4;
        ctx.fillRect(sx, top - len + (i === 1 ? -2 : 0), 2, len);
      }
      ctx.fillStyle = '#9fd8ff';
      ctx.fillRect(width / 2 - 1, -height / 4 + Math.round(k * 8), 2, 3);
      ctx.globalAlpha = 1;
    } else if (t >= landAt && t < DEATH_ANIM_MS) {
      // Dust puffs when the body hits the floor.
      const k = (t - landAt) / DEATH_DUST_MS;
      ctx.globalAlpha = .85 * (1 - k);
      ctx.fillStyle = '#d9cbb0';
      for (let i = 0; i < 8; i++) {
        const side = i % 2 ? 1 : -1;
        const d = width * (.35 + .9 * k) * (.7 + .12 * (i % 4));
        const lift = 10 * k * (.6 + .2 * (i % 3));
        const s = i % 3 ? 2 : 3;
        ctx.fillRect(Math.round(side * d), Math.round(height * .36 - lift), s, s);
      }
      ctx.globalAlpha = 1;
    }
  }
  ctx.restore();
}
function drawDeathHpBar(ctx, player, height, k) {
  // The last sliver of HP visibly drains to empty during the hit beat.
  const w = 34;
  const y = -height / 2 - 10;
  const lost = Math.max(0, .22 * (1 - k * 1.6));
  ctx.save();
  ctx.globalAlpha = k < .8 ? 1 : (1 - k) / .2;
  ctx.fillStyle = '#09151d';
  ctx.fillRect(-w / 2 - 1, y - 1, w + 2, 6);
  ctx.fillStyle = '#3a1418';
  ctx.fillRect(-w / 2, y, w, 4);
  if (lost > 0) {
    ctx.fillStyle = k < .25 ? '#ffffff' : '#ff5a4f';
    ctx.fillRect(-w / 2, y, Math.round(w * lost), 4);
  }
  ctx.restore();
}

const REVIVE_IRIS_DELAY_MS = DEATH_ANIM_MS + 300;
const REVIVE_IRIS_DURATION_MS = 640;
export function drawReviveIris(ctx, frame, size, playerRadius, elapsed, reduced) {
  const {width, height} = size;
  const x = width / 2;
  const y = height / 2;
  const scale = Math.max(width / frame.width, height / frame.height);
  const frameWidth = frame.width * scale;
  const frameHeight = frame.height * scale;
  ctx.drawImage(frame, (width - frameWidth) / 2, (height - frameHeight) / 2, frameWidth, frameHeight);
  if (elapsed < REVIVE_IRIS_DELAY_MS) return false;

  const endRadius = (playerRadius * 2 + 56) * arenaZoom(size);
  const progress = reduced ? 1 : Math.min(1, (elapsed - REVIVE_IRIS_DELAY_MS) / REVIVE_IRIS_DURATION_MS);
  const radius = endRadius + (Math.hypot(x, y) - endRadius) * (1 - progress) ** 3;

  ctx.save();
  ctx.fillStyle = '#000';
  ctx.beginPath();
  ctx.rect(0, 0, width, height);
  ctx.moveTo(x + radius, y);
  ctx.arc(x, y, radius, 0, TAU);
  ctx.fill('evenodd');
  ctx.restore();
  return progress === 1;
}

export {
  drawChronoField, drawGravityField, trailed, SKINNED_CUT_LOOKS,
  activeSabreSpriteKey, paintSabre, paintExtendedSabre, drawPlayerBladeBounds,
  drawSpectralKnight, knightBodyKey, knightHurtPose, knightPose,
  drawSummoningSprite, actor, drawHoundBlades, drawDetachedBlades,
  drawSwordSaintRibbon, drawPlayerDeath,
};
